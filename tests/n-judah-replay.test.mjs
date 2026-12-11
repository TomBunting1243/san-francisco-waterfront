import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import * as T from 'three';
import {createJudahSurfaceStudy} from '../app/n-judah-replay.ts';
import {judahCycleSeconds} from '../app/n-judah-operation.ts';
import {createRideClock,rideRates} from '../app/ride-playback.ts';
import route from '../public/data/n-judah-route.json' with {type:'json'};

if(process.env.JUDAH_REGISTRATION){
  test('portable plan is the registered pair of ways and both unmodified King paths',()=>{
    const read=name=>JSON.parse(readFileSync(process.env.JUDAH_REGISTRATION+'/'+name));
    const {west,east}=read('registered.json'),tail=read('replay.json').kingSimulatedLeadCab;
    assert.deepEqual(route.west,west.trackXZ);
    assert.deepEqual(route.east,east.trackXZ);
    assert.deepEqual(route.kingApproach,tail.approachXZ);
    assert.deepEqual(route.kingReturn,tail.oppositeCabBacktrackReferenceXZ);
  });
}

const {sample,car,city}=createJudahSurfaceStudy();
function placed(t){
  const frame=sample(t);
  assert.equal(frame.status,'placed',t+' s '+frame.reason);
  assert.equal(car.root.visible,true);
  assert.equal(frame.fit.eye,car.eyes[frame.pose.activeCab]);
  return frame;
}

test('both cabs stay on the installed guideway between the King collector limits and Folsom closure at 120 Hz',()=>{
  for(const [from,to,cab] of [[197,646.5,'A'],[900,1309.75,'B']]){
    let last,maxSpeed=0,maxDegreesPerSecond=0,maxHeight=0,maxShoe=0;
    const shoe=new T.Vector3();
    for(let tick=from*120;tick<=to*120;tick++){
      const frame=placed(tick/120),{pose,fit,position,orientation}=frame;
      assert.equal(pose.activeCab,cab);
      assert.equal(fit.contacts.length,12);
      maxHeight=Math.max(maxHeight,fit.maxHeightErrorM);
      maxShoe=Math.max(maxShoe,car.contact.getWorldPosition(shoe).distanceTo(fit.wire)/.06);
      if(last){
        maxSpeed=Math.max(maxSpeed,last.position.distanceTo(position)*120/.06);
        maxDegreesPerSecond=Math.max(maxDegreesPerSecond,last.orientation.angleTo(orientation)*120*180/Math.PI);
      }
      last=frame;
    }
    console.log({from,to,cab,samples:(to-from)*120+1,maxSpeed,maxDegreesPerSecond,maxHeight,maxShoe});
    assert.ok(maxSpeed<9&&maxDegreesPerSecond<6&&maxHeight<.012&&maxShoe<.0003);
  }
});

test('packed steel and wire carry the actual wheels and shoe on both seams and through the switch',()=>{
  const ray=new T.Raycaster(),up=new T.Vector3(0,1,0),down=new T.Vector3(0,-1,0);
  // Cull whole triangles against the car footprint before the 13 direct
  // rays. Use the actual packed coordinates, indices and winding.
  function nearby(fit){
    const box=new T.Box3().setFromPoints([...fit.contacts,fit.wire]).expandByScalar(.003);
    const selected=[];
    for(const {geometry:g} of city.architectureChunks){
      if(!g.boundingBox.intersectsBox(box))continue;
      const {position}=g.attributes,indices=g.index.array,packed=position.array,ids=[];
      for(let j=0;j<indices.length;j+=3){
        const a=indices[j]*3,b=indices[j+1]*3,c=indices[j+2]*3;
        if(Math.max(packed[a],packed[b],packed[c])<box.min.x||Math.min(packed[a],packed[b],packed[c])>box.max.x||
          Math.max(packed[a+2],packed[b+2],packed[c+2])<box.min.z||Math.min(packed[a+2],packed[b+2],packed[c+2])>box.max.z)continue;
        ids.push(indices[j],indices[j+1],indices[j+2]);
      }
      if(ids.length){
        const view=new T.BufferGeometry().setAttribute('position',position).setIndex(ids);
        view.boundingSphere=g.boundingSphere;
        selected.push(new T.Mesh(view));
      }
    }
    return selected;
  }
  let maxResidual=0;
  function check(parts,p,direction,t){
    ray.set(p.clone().addScaledVector(direction,-.002),direction);
    ray.far=.004;
    const hit=ray.intersectObjects(parts,false)[0];
    assert.ok(hit,'no packed contact at '+t+' s '+p.toArray());
    return hit.point.distanceTo(p)/.06;
  }
  for(const t of [0,163,224,228+112/120,469.45,600,613.325,615.5,646.5,900,918.475,
    921+115/120,922+13/120,972,1055.825,1292,1377,1572,1704]){
    const {fit,position,orientation}=placed(t);
    const parts=nearby(fit);
    // Treads are on rigid axles. Their vertical residual must match the
    // pre-bake contact solver including on the grade, within Float32 error.
    const actual=Math.max(...fit.contacts.map(foot=>check(parts,foot,down,t)));
    maxResidual=Math.max(maxResidual,actual);
    assert.ok(actual<.012 && Math.abs(actual-fit.maxHeightErrorM)<.00001,
      'packed tread residual at '+t+' s '+actual+' vs '+fit.maxHeightErrorM);
    assert.ok(check(parts,fit.wire,up,t)<.00001,'packed shoe at '+t);
    for(const x of [-.4,0,.4]){
      ray.set(position,new T.Vector3(x,0,-1).normalize().applyQuaternion(orientation));
      ray.far=Infinity;
      assert.equal(ray.intersectObject(car.root).length,0,'cab aperture at '+t);
    }
  }
  console.log({packedTreadResidualM:maxResidual});
});

test('cycle includes eight stationary surface calls and withholds unsafe or unsupported views',()=>{
  const counts={},calls=new Set();
  for(let tick=0;tick<judahCycleSeconds*8;tick++){
    const frame=sample(tick/8);
    if(frame.status==='placed'){
      if(frame.pose.stopCode)calls.add(frame.pose.stopCode);
      continue;
    }
    assert.equal(car.root.visible,false);
    assert.equal('position' in frame,false);
    counts[frame.reason]=(counts[frame.reason]??0)+1;
  }
  assert.deepEqual(calls,new Set([15240,15237,17145,14510,14509,14506,15234,15239]));
  console.log({cycleSamples:judahCycleSeconds*8,holds:counts});
  assert.deepEqual(counts,{
    'Wire height outside collector range':75,'Fourth and King shelters':174,
    'Folsom rear closure':6,'Rail section outside sampled range':18,'Outside authored track':2003,
  });
  for(const [t,reason] of [[32.625,'Wire height outside collector range'],[646.625,'Folsom rear closure'],
    [647,'Rail section outside sampled range'],[779,'Outside authored track'],[780,'Outside authored track'],
    [899.875,'Folsom rear closure'],[1820,'Fourth and King shelters']]){
    const clear=placed(600);
    assert.equal(sample(t).reason,reason);
    assert.equal(car.root.visible,false);
    assert.deepEqual(placed(600).position,clear.position);
  }
  const before=placed(1703.999),after=placed(1704);
  assert.notEqual(before.pose.activeCab,after.pose.activeCab);
  assert.deepEqual(before.fit.contacts,after.fit.contacts);
  assert.deepEqual(before.fit.wire,after.fit.wire);
  assert.deepEqual(placed(1866).position,placed(0).position);
});

test('shared clock settles speed changes and pause without moving the cab during a dwell',()=>{
  const clock=createRideClock(judahCycleSeconds);
  let ms=0;
  clock.sample(ms,1);
  for(const rate of rideRates){
    clock.sample(ms,rate);
    for(let i=0;i<256;i++)clock.sample(ms+=100,rate);
  }
  const paused=clock.sample(ms,0);
  assert.ok(Math.abs(paused-384)<1e-8);
  const a=placed(paused),b=placed(clock.sample(ms+=5000,8));
  assert.deepEqual(a.position,b.position);
  assert.deepEqual(a.orientation,b.orientation);
  assert.ok(placed(clock.sample(ms+100,1)).position.distanceTo(a.position)>.01);
  for(const t of [151,339,588,960,1189,1365,1560,1854]){
    const arrival=placed(t),departure=placed(t+11.999);
    assert.ok(arrival.pose.stopCode);
    assert.deepEqual(arrival.position,departure.position);
    assert.deepEqual(arrival.orientation,departure.orientation);
  }
});
