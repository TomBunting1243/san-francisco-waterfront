import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {createLandscape} from '../app/landscape.ts';

const world=createLandscape();
world.root.updateMatrixWorld(true);
const solids=world.architectureChunks.flatMap(chunk=>{
  const meshes=[];
  chunk.traverse(mesh=>{
    if(!mesh.isMesh)return;
    mesh.geometry.computeBoundingBox();
    const bounds=mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
    if(bounds.max.x>=50&&bounds.min.x<=51.3&&bounds.min.z<0&&bounds.max.z>-.7)meshes.push(mesh);
  });
  return meshes;
});
const wallZ=x=>-.426+(x-49.022)*.044/2.597;
function frontDepth(x,y){
  const z=wallZ(x),ray=new THREE.Raycaster(new THREE.Vector3(x,y,z-.14),new THREE.Vector3(0,0,1),0,.24);
  return ray.intersectObjects(solids,false)[0]?.point.z-z;
}

test('the two Pier 17 sliders enclose a recessed rectangular shutter, with a closed head and raised gable',()=>{
  for(const x of [50.439,50.655,50.871])for(const y of [.065,.19,.333]){
    const depth=frontDepth(x,y);
    assert.ok(depth>.036&&depth<.047,`shutter depth at ${x}, ${y}: ${depth}`);
  }
  for(const x of [50.23,51.08])assert.ok(frontDepth(x,.19)<-.012);
  for(const y of [.35,.48,.53,.568,.66,.74])assert.ok(Math.abs(frontDepth(50.68,y))<.08);
});

test('both jambs and the center threshold meet the deck through the full portal recess',()=>{
  for(const x of [50.435,50.655,50.875])for(const dz of [-.03,-.01,.001,.025,.04]){
    const ray=new THREE.Raycaster(new THREE.Vector3(x,.11,wallZ(x)+dz),new THREE.Vector3(0,-1,0),0,.20);
    const hit=ray.intersectObjects(solids,false)[0];
    assert.ok(hit&&Math.abs(hit.point.y-.060)<1e-5);
  }
});
