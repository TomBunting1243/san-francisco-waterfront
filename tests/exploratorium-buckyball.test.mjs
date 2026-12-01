import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {exploratoriumBuckyball} from '../app/exploratorium-buckyball.ts';
import {createLandscape} from '../app/landscape.ts';

test('the nested open sculpture meets Pier 15 paving at the published scale',()=>{
  const mesh=exploratoriumBuckyball();
  const geometry=mesh.geometry;
  geometry.computeBoundingBox();
  const {min,max}=geometry.boundingBox;
  assert.equal(min.y,0);
  assert.ok(Math.abs(max.y/.06-7.62)<.07);
  const light=geometry.attributes.signLight.array;
  let warm=0,cool=0;
  for(let i=0;i<light.length;i+=3){
    if(light[i]>light[i+2])warm++;
    if(light[i+2]>light[i])cool++;
  }
  // Each open shell has 90 illuminated edges, one four-vertex face per edge.
  assert.equal(warm,360);
  assert.equal(cool,360);

  const world=createLandscape();
  world.root.updateMatrixWorld(true);
  const position=geometry.attributes.position;
  const contacts=new Set();
  const meshes=world.architectureChunks.filter(chunk=>{
    chunk.geometry.computeBoundingBox();
    return chunk.geometry.boundingBox.clone().applyMatrix4(chunk.matrixWorld).intersectsBox(
      geometry.boundingBox.clone().translate(mesh.position));
  });
  for(let i=0;i<position.count;i++){
    if(position.getY(i)>1e-6)continue;
    const x=position.getX(i)+mesh.position.x,z=position.getZ(i)+mesh.position.z;
    const key=`${x.toFixed(5)},${z.toFixed(5)}`;
    if(contacts.has(key))continue;
    contacts.add(key);
    const ray=new THREE.Raycaster(new THREE.Vector3(x,mesh.position.y+.001,z),new THREE.Vector3(0,-1,0),0,.004);
    assert.ok(ray.intersectObjects(meshes,false).some(hit=>Math.abs(hit.point.y-mesh.position.y)<.00001),key);
  }
  assert.ok(contacts.size>=60);
});
