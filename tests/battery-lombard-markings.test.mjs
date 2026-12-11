import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {addSurveyBlocks} from '../app/survey-blocks.ts';
import {createLandscape} from '../app/landscape.ts';

const controls = [
  // Native 2024 aerial picks on the northern pedestrian axis, then gaps
  // between bars, the separate Lombard leg and both vehicle openings.
  [74.989777,-2.809391,'d6d0b9'], [75.044512,-2.501311,'d6d0b9'],
  [74.998686,-2.767716,'899692'], [75.051325,-2.456783,'899692'],
  [74.905694,-3.292728,'d6d0b9'], [75.139950,-1.943762,'d6d0b9'],
  [74.156092,-3.790610,'d6d0b9'], [74.106618,-3.783034,'899692'],
  [74.094370,-2.522904,'899692'], [72.054869,-2.400467,'899692'],
];

function verify(meshes){
  const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0),0,.3);
  for(const [x,z,color] of controls){
    ray.ray.origin.set(x,.33,z);
    const hits=ray.intersectObjects(meshes,false);
    const {object,face,point}=hits[0];
    const actual=new THREE.Color().fromBufferAttribute(object.geometry.attributes.color,face.a).getHexString();
    assert.equal(actual,color,'first surface at '+[x,z]);
    if(color==='d6d0b9' && z>-2.82 && z<-2.49){
      const asphalt=hits.find(h=>new THREE.Color().fromBufferAttribute(h.object.geometry.attributes.color,h.face.a).getHexString()==='899692');
      assert.ok(asphalt && Math.abs(point.y-asphalt.point.y-.003)<.00005,'match existing paint clearance');
    }
  }
}
test('Battery and Lombard survey paint occupies the two exposed stripe witnesses',()=>{
  const group=new THREE.Group();
  addSurveyBlocks(geometry=>{const mesh=new THREE.Mesh(geometry);group.add(mesh);return mesh;});
  verify([group.getObjectByName('Northern Embarcadero street and pier approaches')]);
});
test('Battery and Lombard packed street preserves stripe gaps and vehicle openings',()=>{
  const {architectureChunks}=createLandscape();
  verify(architectureChunks.filter(m=>m.geometry.boundingBox.intersectsBox(
    new THREE.Box3(new THREE.Vector3(72,0,-4),new THREE.Vector3(75.3,.33,-1.8)))));
});
