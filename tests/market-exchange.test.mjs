import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createFerryMarket} from '../app/ferry-market.ts';
import {marketExchangePose,exchangePeriod,exchangePitch} from '../app/market-exchange.ts';
import {ferryTreeWalkHeight} from '../app/ferry-tree-walks.ts';

const noon=Date.parse('2026-12-11T12:00:00-08:00');
const base=new THREE.Vector3(exchangePitch,ferryTreeWalkHeight(exchangePitch,-1.84),-1.84);
function matrix(mesh,i){
  const m=new THREE.Matrix4();mesh.getMatrixAt(i,m);return m;
}
function find(mesh,color){
  const tint=new THREE.Color(),slots=[];
  for(let i=0;i<mesh.count;i++){
    mesh.getColorAt(i,tint);
    if(tint.getHexString()===color)slots.push(i);
  }
  return slots;
}
function contents(mesh){
  return mesh.instanceMatrix.array.slice(0,mesh.count*16);
}
const center=m=>new THREE.Vector3().setFromMatrixPosition(m);
const near=(a,b,eps=2e-7)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b);

test('one fruit leaves its stack, changes hands twice and settles back on the same ridge',()=>{
  const market=createFerryMarket(),[boxes,roofs,rounds]=market.root.children;
  market.update(noon,false,-3.4);
  const fruit=find(rounds,'ed9336');
  assert.equal(fruit.length,1);
  const rest=center(matrix(rounds,fruit[0])).sub(base);
  const stack=find(rounds,'9e6658').map(i=>matrix(rounds,i)).find(m=>
    Math.abs(m.elements[12]-exchangePitch)<1e-6&&Math.abs(m.elements[14]+1.864)<1e-6);
  assert.ok(stack);
  const bounds=m=>rounds.geometry.boundingBox.clone().applyMatrix4(m);
  near(bounds(stack).max.y,bounds(matrix(rounds,fruit[0])).min.y);
  const hands=['ac7353','d69d76'].map(c=>find(rounds,c).filter(i=>nearWidth(matrix(rounds,i),.011)));
  function nearWidth(m,w){return Math.abs(m.elements[0]-w)<1e-6;}
  assert.deepEqual(hands.map(h=>h.length),[2,2]);
  const shoeSlots=find(boxes,'394748'),shoes=shoeSlots.map(i=>matrix(boxes,i).elements);
  assert.equal(shoes.length,4);
  const initial=market.root.children.map(contents);
  boxes.geometry.computeBoundingBox();
  for(const mesh of market.root.children)mesh.instanceMatrix.clearUpdateRanges();
  const colors=market.root.children.map(mesh=>mesh.instanceColor.version),canvas=roofs.instanceMatrix.version;
  // At the palm centerline each unrotated icosahedron has a vertical edge
  // at maximum Z. The two edge intervals overlap at the hand's center Y.
  const ownership=[];
  let previous;
  for(let frame=0;frame<=60*exchangePeriod;frame++){
    const seconds=frame/60-3.4;
    market.update(noon,false,seconds);
    const pose=marketExchangePose(seconds,rest);
    const item=matrix(rounds,fruit[0]),p=center(item);
    assert.ok(p.distanceTo(pose.fruit.clone().add(base))<4e-7);
    const held=[];
    for(const [j,actor] of [pose.seller,pose.visitor].entries()){
      const palm=matrix(rounds,hands[j][0]);
      assert.ok(center(palm).distanceTo(actor.active.hand.clone().add(base))<4e-7);
      for(const limb of [actor.active,actor.other]){
        near(limb.shoulder.distanceTo(limb.elbow),.0205);
        near(limb.hand.distanceTo(limb.elbow),.0205);
      }
      if(actor.reach===1){
        near(palm.elements[12],p.x);
        near(palm.elements[13],p.y-.001);
        const overlap=j?bounds(palm).max.z-bounds(item).min.z:bounds(item).max.z-bounds(palm).min.z;
        assert.ok(overlap>0&&overlap<.0007,'palm touches without swallowing the fruit');
        held.push(j);
      }
      if(previous)for(const joint of ['hand','elbow']){
        assert.ok(actor.active[joint].distanceTo(previous[j].active[joint])<.002,'continuous reach');
      }
    }
    previous=[pose.seller,pose.visitor];
    if(held.length===0)assert.ok(p.distanceTo(rest.clone().add(base))<2e-7,'unsupported fruit');
    if(ownership.at(-1)!==held.join())ownership.push(held.join());
    for(const [i,slot] of shoeSlots.entries())assert.deepEqual(matrix(boxes,slot).elements,shoes[i]);
    for(const mesh of [boxes,rounds]){
      const [range]=mesh.instanceMatrix.updateRanges;
      if(!frame)continue;
      assert.equal(mesh.instanceMatrix.updateRanges.length,1);
      assert.ok(range.count<=20*16);
      for(let i=range.start/16;i<(range.start+range.count)/16;i++){
        const m=matrix(mesh,i);
        const box=mesh.geometry.boundingBox.clone().applyMatrix4(m);
        assert.ok(box.min.x>base.x-.055&&box.max.x<base.x+.055);
        assert.ok(box.min.z>base.z-.10&&box.max.z<base.z+.05);
        assert.ok(box.min.y>=base.y-1e-7&&box.max.y<base.y+.116,'inside the valance and above paving');
        assert.ok(mesh.boundingSphere.containsPoint(box.min)&&mesh.boundingSphere.containsPoint(box.max));
      }
    }
  }
  assert.deepEqual(ownership,['','0','0,1','1','0,1','0','']);
  assert.deepEqual(market.root.children.map(contents),initial);
  assert.deepEqual(market.root.children.map(mesh=>mesh.instanceColor.version),colors);
  assert.equal(roofs.instanceMatrix.version,canvas);
});

test('the approach reverses before cart loading with a planted shoe on each side',()=>{
  const market=createFerryMarket(),[boxes,,rounds]=market.root.children;
  const open=noon-4*3600000,close=noon+2*3600000;
  const shoeFrames=[];
  for(let offset=210;offset>=1;offset-=2){
    market.update(open-offset*1000,false,4);
    const soles=find(boxes,'394748').map(i=>matrix(boxes,i));
    assert.equal(soles.length,4);
    for(const pair of [soles.slice(0,2),soles.slice(2)]){
      const gaps=pair.map(m=>{
        const p=center(m);
        const corners=[-.0045,.0045].flatMap(dx=>[-.007,.007].map(dz=>ferryTreeWalkHeight(p.x+dx,p.z+dz)));
        return p.y-.002-Math.max(...corners);
      });
      near(Math.min(...gaps),0);
      assert.ok(Math.max(...gaps)<.004001);
    }
    const [slot]=find(rounds,'ed9336'),roundBefore=matrix(rounds,slot);
    market.update(close+offset*1000,false,9);
    assert.deepEqual(find(boxes,'394748').map(i=>matrix(boxes,i)),soles);
    const item=find(rounds,'ed9336');
    assert.equal(item.length,1);
    assert.deepEqual(matrix(rounds,item[0]),roundBefore);
    shoeFrames.push(soles);
  }
  for(let n=1;n<shoeFrames.length;n++)for(const i of [0,2]){
    for(const j of [i,i+1]){
      const a=shoeFrames[n-1][j],b=shoeFrames[n][j];
      if([a,b].every(m=>Math.abs(m.elements[13]-.002-base.y)<1e-7))
        assert.ok(a.equals(b),'planted shoe does not slide');
    }
  }
  for(const time of [open-220000,close+220000,close+1800000,noon+10*3600000]){
    market.update(time,false,0);
    assert.deepEqual(find(rounds,'ed9336'),[]);
    assert.deepEqual(find(boxes,'394748'),[]);
    const rev=market.update(time,false,3);
    assert.equal(market.update(time,false,5),rev);
  }
});

test('fixed civil time permits motion, a pause holds it, and quiet seeks respect closure',()=>{
  const market=createFerryMarket(),rounds=market.root.children[2];
  const revision=market.update(noon,false,0),offer=contents(rounds);
  assert.ok(market.update(noon,false,2)>revision);
  const inspecting=contents(rounds);
  assert.notDeepEqual(offer,inspecting);
  const frozen=market.update(noon,true,5);
  assert.equal(market.update(noon+300000,true,10),frozen);
  assert.deepEqual(contents(rounds),inspecting);
  market.update(noon+3*3600000,true,11);
  assert.deepEqual(find(rounds,'ed9336'),[]);
  market.update(noon,true,11);
  assert.deepEqual(contents(rounds),offer);
  market.update(noon,false,2);
  assert.deepEqual(contents(rounds),inspecting);
  market.update(noon+10*3600000,false,4);
  market.update(noon,true,7);
  assert.deepEqual(contents(rounds),offer);
});

test('the fruit stays visible between the pair from both oblique aisle views',()=>{
  const market=createFerryMarket(),rounds=market.root.children[2];
  for(const seconds of [-3.4,-1,0,1.94,4.2,6]){
    market.update(noon,false,seconds);
    const [slot]=find(rounds,'ed9336'),target=center(matrix(rounds,slot));
    for(const x of [-.28,.18]){
      const eye=new THREE.Vector3(x,.105,-.268).add(base);
      const ray=new THREE.Raycaster(eye,target.clone().sub(eye).normalize());
      const hit=ray.intersectObjects(market.root.children,false)[0];
      assert.ok(hit?.object===rounds&&hit.instanceId===slot,'unobstructed fruit at '+[seconds,x]);
    }
  }
});
