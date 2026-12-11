import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import fontData from '../app/harbor-font.json' with {type:'json'};
import {ferryClockTower,setFerryClockTime,instanceClockHands} from '../app/ferry-clock-tower.ts';
const font=new FontLoader().parse(fontData);
const kinds=['hour','minute'];

test('four independent dial pairs use two native draws with unchanged local pigment and depth',()=>{
  const tower=ferryClockTower(font);
  const parts=tower.hands.flatMap(h=>kinds.map(k=>h[k]));
  const hands=instanceClockHands(tower);
  const draws=tower.root.children.filter(m=>m.isInstancedMesh);
  assert.equal(draws.length,2);
  assert.equal(hands.length,4);
  for(const [j,k] of kinds.entries()){
    const draw=draws[j];
    assert.equal(draw.count,4);
    assert.ok(!draw.isBatchedMesh);
    assert.equal(draw.material,parts[0].material);
    assert.equal(draw.material.color.getHex(),0x504e48);
    assert.equal(draw.material.roughness,.83);
    assert.ok(draw.material.depthWrite&&draw.material.depthTest&&!draw.material.transparent);
    assert.equal(draw.castShadow,false);assert.equal(draw.receiveShadow,true);
    assert.equal(draw.renderOrder,parts[0].renderOrder);
    assert.equal(draw.geometry.attributes.position.count,96);
    for(const [i,h] of hands.entries()){
      const hand=h[k],source=parts[i*2+j];
      assert.equal(source.parent,null);
      assert.equal(h.angle,i*Math.PI/2);
      assert.equal(hand.parent.rotation.y,h.angle);
      assert.equal(hand.geometry,draw.geometry);
      assert.equal(hand.material,draw.material);
      assert.deepEqual(hand.position,source.position);
      for(const a of ['position','normal','uv'])assert.deepEqual(draw.geometry.attributes[a].array,source.geometry.attributes[a].array);
    }
  }
  assert.equal(new Set(hands.flatMap(h=>[h.hour,h.minute])).size,8);
});

function setup(){
  const old=ferryClockTower(font),next=ferryClockTower(font);
  const hands=instanceClockHands(next);
  const draws=next.root.children.filter(o=>o.isInstancedMesh);
  // An offset and a turn exercise the draw's tower-local coordinate system.
  for(const t of [old,next]){
    t.root.position.set(-.1185,0,-.91);t.root.rotation.y=.264;
    t.root.updateMatrixWorld(true);
  }
  function set(h,m){
    setFerryClockTime(old.hands,h,m);setFerryClockTime(hands,h,m);
    for(const o of [...old.hands,...hands])for(const k of kinds)o[k].updateMatrixWorld();
  }
  return {old,next,hands,draws,set};
}

function frustumAt(eye,focus,degrees){
  const c=new T.PerspectiveCamera(degrees,1,.01,1800);
  c.position.copy(eye);c.lookAt(focus);c.updateMatrixWorld();
  return new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse));
}

test('each minute of a twelve-hour sweep preserves all eight poses without repeating uploads',()=>{
  const {old,hands,draws,set}=setup();
  const full=frustumAt(new T.Vector3(0,2,-8),new T.Vector3(0,2,-1),40);
  const m=new T.Matrix4(),v=new T.Vector3(),p=new T.Vector3();
  let maxPosition=0,maxNormal=0;
  for(let t=0;t<720;t++){
    set(12+Math.floor(t/60),t%60);
    for(const [j,k] of kinds.entries()){
      const draw=draws[j];
      assert.ok(draw.intersectsFrustum(full));
      assert.equal(draw.count,4);
      for(let i=0;i<4;i++){
        const original=old.hands[i][k];
        assert.ok(hands[i][k].matrixWorld.equals(original.matrixWorld));
        draw.getMatrixAt(i,m);m.premultiply(draw.matrixWorld);
        const {position,normal}=original.geometry.attributes;
        for(let n=0;n<position.count;n++){
          v.fromBufferAttribute(position,n);p.copy(v);
          maxPosition=Math.max(maxPosition,v.applyMatrix4(m).distanceTo(p.applyMatrix4(original.matrixWorld)));
          v.fromBufferAttribute(normal,n);p.copy(v);
          maxNormal=Math.max(maxNormal,v.transformDirection(m).distanceTo(p.transformDirection(original.matrixWorld)));
        }
      }
      const version=draw.instanceMatrix.version;
      draw.intersectsFrustum(full);
      assert.equal(draw.instanceMatrix.version,version);
    }
  }
  assert.ok(maxPosition<2e-7&&maxNormal<1e-7);
  console.log({maxPosition,maxNormal});
});

test('edge changes, hidden pivots and offscreen rays keep individual hand identity',()=>{
  const {old,next,hands,draws,set}=setup();
  const m=new T.Matrix4(),saved=new T.Vector3(),eye=new T.Vector3(),look=new T.Vector3();
  let partial=0,empty=0,hits=0,occluded=0,views=0;
  for(const [h,min] of [[0,0],[3,15],[17,32],[23,59]]){
    set(h,min);
    for(const [i,pair] of hands.entries()){
      for(const dx of [-1,-.4,-.15,0,.07,.23,.41,1]){
        pair.minute.parent.localToWorld(eye.set(0,2.035,1.3));
        pair.minute.parent.localToWorld(look.set(dx,2.035,.36));
        const frustum=frustumAt(eye,look,10);
        let total=0;views++;
        for(const [j,k] of kinds.entries()){
          const draw=draws[j];
          const expected=old.hands.map(o=>o[k]).filter(o=>o.intersectsFrustum(frustum));
          assert.equal(draw.intersectsFrustum(frustum),expected.length>0);
          assert.equal(draw.count,expected.length);total+=draw.count;
          for(const [slot,source] of expected.entries()){
            draw.getMatrixAt(slot,m);m.premultiply(draw.matrixWorld);
            for(let q=0;q<16;q++)assert.ok(Math.abs(m.elements[q]-source.matrixWorld.elements[q])<2e-7);
          }
        }
        if(!total)empty++;else if(total<8)partial++;
      }
      // Immediately after culling everything, verify direct and recursive
      // picks on both the front and back of each dial, including its spindle.
      for(const k of kinds){
        const front=pair[k].parent;
        for(const y of [0,.025,.07,.119]){
          const at=old.hands[i][k].localToWorld(saved.set(0,y,.001));
          front.localToWorld(eye.set(0,2.035,1.3));
          const ray=new T.Raycaster(eye,at.clone().sub(eye).normalize());
          const before=ray.intersectObject(old.root),after=ray.intersectObject(next.root);
          assert.equal(before.length,after.length);
          for(const [index,hit] of before.entries()){
            const b=after[index];assert.ok(Math.abs(hit.distance-b.distance)<1e-10);
            const face=old.hands.findIndex(o=>o.hour===hit.object||o.minute===hit.object);
            if(face===-1){assert.equal(b.object.name,hit.object.name);continue;}
            const kind=old.hands[face].hour===hit.object?'hour':'minute';
            assert.equal(b.object,hands[face][kind]);hits++;
            if(index&&before[0].distance+1e-6<hit.distance)occluded++;
          }
          assert.equal(ray.intersectObject(pair[k]).length,ray.intersectObject(old.hands[i][k]).length);
        }
      }
    }
  }
  assert.ok(partial>0&&empty>0&&hits>100&&occluded>0);
  const full=frustumAt(new T.Vector3(0,2,-8),new T.Vector3(0,2,-1),40);
  hands[1].minute.visible=false;hands[3].hour.parent.visible=false;
  for(const draw of draws)draw.intersectsFrustum(full);
  assert.deepEqual(draws.map(m=>m.count),[3,2]);
  let disposed=0;
  for(const draw of draws){draw.addEventListener('dispose',()=>disposed++);draw.geometry.dispose();}
  assert.equal(disposed,2);
  console.log({views,partial,empty,hits,occluded});
});
