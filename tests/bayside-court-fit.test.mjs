import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {addSurveyBlocks} from '../app/survey-blocks.ts';

test('E1 approach partitions the ground between court pavers, concrete and tree beds',()=>{
  const scene=new THREE.Group();
  const material=new THREE.MeshBasicMaterial();
  addSurveyBlocks(geometry=>{
    const part=new THREE.Mesh(geometry,material);
    scene.add(part);
    return part;
  });
  scene.updateMatrixWorld(true);
  const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
  // Independent probe sites from the E1 normal, the A21 tree row and outside the bounded fit.
  for(const [x,z,paint] of [
    [-72.950211,-21.340556,'b89c87'],[-72.937437,-21.248437,'b89c87'],
    [-72.896233,-20.95128,'b89c87'],[-72.918,-21.133,'cbc1b0'],
    [-72.866,-21.142,'806f59'],[-73.126,-21.102,'806f59'],[-72.887,-20.89,'91a480'],
  ]){
    ray.ray.origin.set(x,.3,z);
    const hits=ray.intersectObjects(scene.children).filter(h=>Math.abs(h.point.y-.011)<1e-6);
    assert.equal(hits.length,1,`receiver count at ${x}, ${z}`);
    const [h]=hits;
    assert.equal(new THREE.Color().fromBufferAttribute(h.object.geometry.attributes.color,h.face.a).getHexString(),paint);
  }
});
