import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {createJudahLRV4} from '../app/n-judah-lrv4.ts';
import {placeJudahLRV4} from '../app/n-judah-placement.ts';
import {createJudahRoutePose} from '../app/n-judah-route.ts';
import {createNJudahSurface,judahSurfacePaths} from '../app/n-judah-surface.ts';
import {buildStreetcarTrack,trackCenterlines} from '../app/streets.ts';

import {createJudahSeamSampler} from './n-judah-mesh-reference.mjs';

const scale=.06;
const grade=.025;
function straight(){
  const pt=(x,m,h=0)=>new T.Vector3(x*scale,(grade*m+h)*scale,m*scale);
  return {
    rails:m=>({left:pt(-.7515,m),right:pt(.7515,m)}),
    wireUnderside:m=>pt(.21,m,5.1),
    railTopAt:(_x,z)=>grade*z,
  };
}
const pose={x:0,z:0,bodyForwardX:0,bodyForwardZ:1,chainageM:11,activeCab:'A'};
test('both cabs share the rail grade and rigid running gear',()=>{
  const car=createJudahLRV4();
  for(const activeCab of ['A','B']){
    const r=placeJudahLRV4(car,{...pose,activeCab},straight());
    assert.equal(r.eye,car.eyes[activeCab]);
    assert.ok(r.maxHeightErrorM<1e-8);
    for(const truck of car.trucks){
      const forward=new T.Vector3(0,0,1).applyQuaternion(truck.pivot.getWorldQuaternion(new T.Quaternion()));
      assert.ok(Math.abs(forward.y/forward.z-grade)<1e-6);
    }
    assert.ok(car.contact.getWorldPosition(new T.Vector3()).distanceTo(r.wire)<.00002);
  }
});
test('range, gauge, head and wire failures preserve the prior pose',()=>{
  const car=createJudahLRV4(),track=straight();
  placeJudahLRV4(car,pose,track);
  const before=car.root.toJSON();
  for(const [override,message] of [
    [{rails:m=>m>4?undefined:track.rails(m)},/outside sampled range/],
    [{rails:m=>({...track.rails(m),left:new T.Vector3(0,0,0)})},/gauge/],
    [{railTopAt:()=>undefined},/running surface/],
    [{wireUnderside:()=>undefined},/Missing physical wire/],
    [{wireUnderside:m=>new T.Vector3(.06,.30,m*.06)},/laterally/],
    [{wireUnderside:m=>new T.Vector3(0,.39,m*.06)},/height/],
  ]) assert.throws(()=>placeJudahLRV4(car,pose,{...track,...override}),message);
  assert.deepEqual(car.root.toJSON(),before);
});

test('matched moving car on installed King and waterfront seams',{skip:!process.env.JUDAH_REGISTRATION},()=>{
  const read=f=>JSON.parse(readFileSync(process.env.JUDAH_REGISTRATION+'/'+f,'utf8'));
  const {west,east}=read('registered.json'),tail=read('replay.json').kingSimulatedLeadCab;
  const poseAt=createJudahRoutePose({west:west.trackXZ,east:east.trackXZ,kingApproach:tail.approachXZ,
    kingReturn:tail.oppositeCabBacktrackReferenceXZ});
  const [,addedHeads,addedWire]=createNJudahSurface().children,legacy=[],mat=new T.MeshBasicMaterial();
  function part(g,x,y,z){
    const m=new T.Mesh(g,mat);m.position.set(x,y,z);legacy.push(m);return m;
  }
  buildStreetcarTrack((w,h,d,x,y,z)=>part(new T.BoxGeometry(w,h,d),x,y,z),
    (a,b,r)=>{const delta=b.clone().sub(a),mid=a.clone().lerp(b,.5);
      const m=part(new T.CylinderGeometry(r,r,delta.length(),5),...mid.toArray());
      m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return m;});
  for(const m of legacy)m.updateMatrixWorld();
  const car=createJudahLRV4();
  for(const [i,track] of ['west','east'].entries()){
    const tip=trackCenterlines[i][0], nearby=legacy.filter(m=>Math.hypot(m.position.x-tip[0],m.position.z-tip[1])<8);
    const physical=createJudahSeamSampler([...judahSurfacePaths[track].slice(-18),...trackCenterlines[i].slice(1,16)],
      [addedHeads,...nearby.filter(m=>m.name==='Running rail')],[addedWire,...nearby.filter(m=>m.name==='Contact wire')]);
    const controlTimes=i?[1282,1292,1301]:[212,221,224];
    let samples=0,maxWheelM=0,maxWireM=0,maxGaugeM=0;
    for(let t=controlTimes[0];t<=controlTimes[2];t+=.125){
      const pose=poseAt(t),r=placeJudahLRV4(car,pose,physical(pose));
      assert.ok(pose.speedMps>0);
      assert.equal(r.contacts.length,12);
      const wheels=car.trucks.flatMap(truck=>truck.wheels);
      wheels.forEach((w,i)=>assert.ok(w.getWorldPosition(new T.Vector3()).distanceTo(r.contacts[i])<1e-8));
      maxGaugeM=Math.max(maxGaugeM,r.maxGaugeResidualM);
      const wireResidual=car.contact.getWorldPosition(new T.Vector3()).distanceTo(r.wire)/scale;
      assert.ok(wireResidual<.0003);
      samples++;maxWheelM=Math.max(maxWheelM,r.maxHeightErrorM);maxWireM=Math.max(maxWireM,wireResidual);
      if(controlTimes.includes(t))console.log(JSON.stringify({t,track,cab:pose.activeCab,chainage:pose.chainageM,contacts:r.contacts.length,
        maxHeightErrorM:r.maxHeightErrorM,maxTreadOffsetM:r.maxTreadOffsetM,wireResidualM:wireResidual,
        gaugeResidualM:r.maxGaugeResidualM,
        sectionAnglesYXZ:Object.values(car.sections).map(s=>new T.Euler().setFromQuaternion(s.quaternion,'YXZ').toArray().slice(0,3)),
        joint:car.root.position.toArray(),eye:r.eye.getWorldPosition(new T.Vector3()).toArray(),
        orientation:r.eye.getWorldQuaternion(new T.Quaternion()).toArray()}));
    }
    console.log(JSON.stringify({track,samples,maxWheelM,maxWireM,maxGaugeM}));
  }
});
