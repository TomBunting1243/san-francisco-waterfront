import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {addSurveyBlocks} from '../app/survey-blocks.ts';

const paving=[];
addSurveyBlocks(geometry=>{
  geometry.computeBoundingBox();
  const mesh=new T.Mesh(geometry);
  paving.push(mesh);
  return mesh;
});
function plate(u,v,y){
  return new T.Vector3(-27.00800104+.0012973094*u-.0084729829*v,y,-33.37263659+.0084728164*u+.001296584*v);
}
function ground(u,v){
  const p=plate(u,v,.08);
  const candidates=paving.filter(({geometry:{boundingBox:b}})=>b.min.x<=p.x&&b.max.x>=p.x&&b.min.z<=p.z&&b.max.z>=p.z);
  // Probe from below the elevated ramp so its deck cannot satisfy the road test.
  return new T.Raycaster(p,new T.Vector3(0,-1,0),0,.06).intersectObjects(candidates)
    .filter(h=>h.face.normal.y>.99);
}
const tone=h=>new T.Color().fromBufferAttribute(h.object.geometry.attributes.color,h.face.a).getHexString();

test('First Street carries southbound traffic continuously across the I-80 ROW from Tehama through Clementina',()=>{
  for(const u of [-695.3,-673.1,-649.3,-625.1,-590.3]){
    for(let v=735.21;v<1100;v+=.68){
      const road=ground(u,v);
      assert.equal(road.length,1,'one surface at '+[u,v]);
      assert.equal(tone(road[0]),'899692');
      assert.ok(Math.abs(road[0].point.y-.031)<1e-6);
    }
  }
});
test('active grade-level curb lines separate the two First Street sidewalks from the undercrossing',()=>{
  for(const [v,west,east] of [[770,-710.1,-575.4],[850,-710.6,-576.2],[970,-711.3,-577],[1065,-711.8,-577.1]]){
    for(const [u,sign] of [[west,-1],[east,1]]){
      const lip=ground(u,v)[0],walk=ground(u+sign*6,v),road=ground(u-sign*6,v);
      assert.equal(tone(lip),'d1cbb6');
      assert.ok(Math.abs(lip.point.y-.049)<1e-6);
      assert.equal(walk.length,1);
      assert.equal(tone(walk[0]),'cac6b3');
      assert.equal(road.length,1);
      assert.equal(tone(road[0]),'899692');
    }
  }
});

test('each road-facing curb closes from asphalt to cap, with open joins at Tehama and Clementina',()=>{
  for(const [v,west,east] of [[771.3,-710.1,-575.4],[866.2,-710.7,-576.3],[1026.7,-711.6,-577.1]]){
    for(const [u,inward] of [[west,1],[east,-1]]){
      for(const [startHeight,finishHeight] of [[.04,.04],[.125,.034]]){
        const start=plate(u+inward*20,v-2.3,startHeight);
        const end=plate(u-inward*.5,v,finishHeight),direction=end.clone().sub(start);
        const hits=new T.Raycaster(start,direction.clone().normalize(),0,direction.length()).intersectObjects(paving)
          .filter(h=>Math.abs(h.face.normal.y)<.001);
        assert.equal(hits.length,1,'one exposed curb face at '+[u,v,startHeight]);
        assert.equal(tone(hits[0]),'aeaa9f');
        assert.ok(hits[0].face.normal.dot(direction.normalize())<-.78);
        assert.ok(hits[0].point.y>.031&&hits[0].point.y<.049);
      }
    }
  }
  // Both cross-street seams bisect the cap, which continues beyond the
  // First Street parcel. Rays along that cap must not hit a transverse wall.
  for(const [u,v] of [[-711.96,744.9],[-574.98,744.0],[-711.98,1086.4],[-577.09,1086.7]]){
    const start=plate(u,v-1.3,.041),end=plate(u,v+1.3,.041),delta=end.clone().sub(start);
    const hits=new T.Raycaster(start,delta.clone().normalize(),0,delta.length()).intersectObjects(paving);
    assert.ok(hits.every(h=>Math.abs(h.face.normal.dot(delta.clone().normalize()))<.75));
  }
});
