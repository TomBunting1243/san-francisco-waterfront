import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {mappedBuildings} from '../app/sf-map.ts';
import {addSpera} from '../app/spera.ts';
import {bakeBlocks} from '../app/city-blocks.ts';

const building=mappedBuildings.find(b=>b.id===441638842);
const group=new THREE.Group();
assert.equal(addSpera(building,group),true);
const mesh=group.children[0];
const origin=new THREE.Vector2(...building.p[0]);
const axis=i=>new THREE.Vector2(...building.p[i]).sub(origin).normalize();
const uAxis=axis(1),vAxis=axis(3);
function at(u,v,h){
  const p=origin.clone().addScaledVector(uAxis,u*.06).addScaledVector(vAxis,v*.06);
  return new THREE.Vector3(p.x,.045+h*.06,p.y);
}
function roof(u,v){
  const hits=new THREE.Raycaster(at(u,v,145),new THREE.Vector3(0,-1,0)).intersectObject(mesh);
  return hits.length?(hits[0].point.y-.045)/.06:undefined;
}
test('Spera occupies the LiDAR tower plate, stepped roof and low pavilion inside the mapped lot',()=>{
  assert.equal(addSpera({...building,id:1},group),false);
  assert.equal(group.children.length,1);
  for(const [u,v,h] of [[5,25,106.6],[18,25,116.68],[5,55,113.6],[18,55,109.9],[12,4,12.7]]){
    assert.ok(Math.abs(roof(u,v)-h)<.005,`roof at ${u},${v}`);
  }
  assert.equal(roof(10,71),undefined,'west end remains open');
  assert.equal(roof(30,32),undefined,'ramp is outside façades');
});
test('the Fremont approach sees the dark plinth, stepped metal frame and residential curtain wall',()=>{
  const ray=new THREE.Raycaster();
  const dir=new THREE.Vector3(-uAxis.x,0,-uAxis.y);
  const grid=mesh.geometry.getAttribute('facadeGrid');
  const color=mesh.geometry.getAttribute('color');
  function surface(s,h){
    ray.set(at(40,60.068-s,h),dir);
    const hit=ray.intersectObject(mesh)[0];
    assert.ok(hit,`ramp-facing wall at ${s},${h}`);
    const i=hit.face.a;
    return {normal:hit.face.normal.dot(dir),kind:grid.getZ(i),seed:grid.getW(i),r:color.getX(i)};
  }
  const base=surface(5,8),glass=surface(5,28),white=surface(5,13.4),upright=surface(48.768*.505,50);
  assert.ok([base,glass,white,upright].every(s=>s.normal<-.99));
  assert.equal(base.kind,-1);assert.equal(glass.kind,2);assert.equal(Math.floor(glass.seed/128),1);
  assert.equal(white.kind,-3);assert.equal(upright.kind,-3);
  assert.ok(white.r>base.r*4&&Math.abs(white.r-upright.r)<.001);
});
test('single-batch residential glazing survives city baking without per-window meshes',()=>{
  const g=mesh.geometry;
  assert.equal(mesh.children.length,0);
  assert.ok(g.index.count/3<2200);
  assert.equal(g.getAttribute('facadeGrid').count,g.getAttribute('position').count);
  const chunks=bakeBlocks([mesh],new THREE.MeshStandardMaterial());
  assert.equal(chunks.length,1);
  assert.equal(chunks[0].geometry.getAttribute('facadeGrid').count,g.getAttribute('position').count);
});
