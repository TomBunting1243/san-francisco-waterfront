import assert from 'node:assert/strict';
import {before,test} from 'node:test';
import * as THREE from 'three';
import {moveWalk,readWalkGround,unpackWalkAtlas} from '../app/waterfront-walk.ts';
import survey from '../public/data/embarcadero-walk.json' with {type:'json'};
import {connector,indexGround,inspectGround,packedMeshes,repairedFace,scanGround,screenFaces,seam,walkBytes}
  from '../scripts/check-walk-ground.mjs';

const bytes=walkBytes(),atlas=unpackWalkAtlas(bytes);
const turnFace=[
  -83.59444,.0478,-24.714749, -83.620385,.0496,-24.619627, -83.569744,.0484,-24.652695,
].map(Math.fround);
let index,ground;
before(async()=>{
  const bounds=[connector[0],connector[1],seam[2],seam[3]];
  index=indexGround(await packedMeshes(bounds),bounds);
  ground=await readWalkGround();
});

// Remove exactly one triangle by geometry in memory. Preserve every span and
// every unrelated triangle even if a subsequent bake changes the face order.
function without(points){
  const offsets=[];
  for(let i=0;i<atlas.faces.length;i+=9){
    if(points.every((n,k)=>atlas.faces[i+k]===n))offsets.push(survey.faceOffset+4*i);
  }
  assert.equal(offsets.length,1);
  const [offset]=offsets,copy=new Uint8Array(bytes.byteLength-36);
  copy.set(new Uint8Array(bytes,0,offset));
  copy.set(new Uint8Array(bytes,offset+36),offset);
  return unpackWalkAtlas(copy.buffer);
}

test('King–Powell southbound catches the omitted paving triangle at all three stalled steps',()=>{
  const omitted=without(repairedFace);
  // Archived southbound inputs, 1.55 m/s at .06 scene units/m.
  for(const [hz,x,z,yaw] of [[30,-76.11,-18.9224,0],[60,-76.09,-18.91,Math.PI/2],
    [120,-76.09077500000001,-18.91,Math.PI/2]]){
    const from={x,y:ground(x,z),z};
    assert.equal(omitted.ground(x,z),from.y);
    assert.deepEqual(moveWalk(omitted.ground,from,yaw,1,0,1/hz),from);
    const next=moveWalk(ground,from,yaw,1,0,1/hz);
    assert.ok(Math.abs(Math.hypot(next.x-x,next.z-z)-.093/hz)<1e-10);
    const miss=inspectGround(index,omitted,next.x,next.z);
    assert.equal(miss.kind,'missing');
    assert.deepEqual(miss.floor.f.points,repairedFace);
    assert.ok(miss.floor.f.grade>.5);
    assert.ok(Math.abs(miss.floor.y-next.y)<1e-7);
    assert.equal(inspectGround(index,atlas,next.x,next.z).kind,'repaired');
  }
  const prior=scanGround(index,omitted,.0005,seam);
  const current=scanGround(index,atlas,.0005,seam);
  assert.equal(Object.values(current.counts).reduce((a,b)=>a+b),88013);
  assert.equal(prior.counts.missing,861);
  assert.equal(current.counts.repaired,861);
  assert.equal(current.counts.missing,undefined);
  assert.ok(current.groups.every(g=>g.kind==='gradeExcluded'&&g.grade>.5));
  assert.ok(current.counts.gradeExcluded>0,'adjoining steep return stays excluded');
});

test('Brannan low promenade has direct support inside the B turn, with the original public limits',()=>{
  const omitted=without(turnFace);
  const before=screenFaces(index,omitted);
  assert.ok(before.mismatches.some(s=>s.kind==='missing'&&s.floor.f.points.every((n,i)=>n===turnFace[i])));
  assert.deepEqual(screenFaces(index,atlas).mismatches,[]);
  const old=inspectGround(index,omitted,-83.596,-24.703);
  assert.equal(old.kind,'missing');
  assert.ok(old.floor.f.grade<.021);
  assert.equal(inspectGround(index,omitted,-83.595,-24.7125).kind,'fallbackOnly');
  const check=scanGround(index,atlas,.0005,connector);
  assert.ok(check.counts.matched>10000);
  assert.deepEqual(check.groups,[]);
  for(const [x,z] of [[-83.59444,-24.714749],[-83.599,-24.703],[-83.575,-24.703]]){
    assert.equal(ground(x,z),omitted.ground(x,z));
  }
  assert.equal(ground(-83.594,-24.699),undefined,'the same triangle outside the mask');
  for(const hz of [30,60,120])for(const [start,end] of [[-83.599,-83.575],[-83.575,-83.599]]){
    function cross(query){
      let p={x:start,y:query(start,-24.703),z:-24.703};
      const yaw=Math.sign(start-end)*Math.PI/2;
      while(Math.abs(end-p.x)>1e-7){
        const q=moveWalk(query,p,yaw,1,0,Math.min(1/hz,Math.abs(end-p.x)/.093));
        if(Math.abs(q.x-p.x)<1e-9)return false;
        assert.equal(q.z,p.z);
        assert.ok(Math.abs(q.y-index.hit(q.x,q.z,atlas.envelope(q.x,q.z)).floor.y)<1e-7);
        p=q;
      }
      return true;
    }
    assert.equal(cross(omitted.ground),false);
    assert.equal(cross(ground),true);
  }
});

test('a masked-out point, steep face, reversed face, overhead deck and wrong contact remain distinct',()=>{
  // Indexed local positions transformed to world space. At (.25,.25) the
  // accepted grade is exactly .5 and the overlying deck is outside the span.
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute([
    0,0,0, 0,0,1, 1,.5,0, 0,2,0, 0,2,1, 1,2,0, 1,.5001,0,
  ],3));
  geo.setIndex([0,1,2,3,4,5,0,1,6,0,2,1]);
  const mesh=new THREE.Mesh(geo);
  mesh.position.set(4,0,8);
  mesh.updateMatrixWorld();
  const scene=indexGround([mesh],[4,8,5,9]);
  const sample=(y,span={min:0,max:1})=>inspectGround(scene,{
    envelope:()=>span,ground:()=>y,direct:()=>y,
  },4.25,8.25);
  assert.equal(sample(.125).kind,'matched');
  assert.ok(sample(.125).steep.f.grade>.5);
  assert.equal(sample(.126).kind,'height');
  assert.equal(sample(undefined).kind,'missing');
  assert.equal(sample(undefined,null).kind,'outside');
  assert.equal(sample(.3,{min:.2,max:1}).kind,'unsupported');
  assert.equal(sample(undefined,{min:.125001,max:1}).kind,'gradeExcluded');
  assert.equal(scene.faces.length,3);
  geo.dispose();
  mesh.material.dispose();
});
