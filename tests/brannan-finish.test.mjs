import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {addBrannanFinish,brannanPavementRemainder} from '../app/brannan-finish.ts';

const wharf=new THREE.Group();
addBrannanFinish(wharf);
wharf.updateMatrixWorld(true);
function top(x,z){
  const ray=new THREE.Raycaster(new THREE.Vector3(x,.21,z),new THREE.Vector3(0,-1,0));
  return ray.intersectObject(wharf,true)[0];
}

test('both failed end brackets and the exterior ties share surveyed pavement',()=>{
  for(const [x,z,y] of [
    [-75.589304,-17.880892,.055],[-75.590067,-17.879967,.055],
    [-75.608768,-17.857281,.0556],[-76.687906,-18.898889,.0544],
    [-76.688664,-18.897959,.0544],[-76.735691,-18.840306,.0562],
  ]){
    const hit=top(x,z);
    assert.equal(hit?.object.name,'Brannan promenade');
    assert.ok(Math.abs(hit.point.y-y)<.00006);
  }
});

test('the upper plaza and raised Green have separate surfaces from the public walk',()=>{
  for(const [x,z,y,name] of [
    [-76.821021,-18.735694,.0802,'Brannan plaza'],
    [-79.867668,-20.848851,.0901,'Brannan Green'],
    [-80.395652,-20.130011,.0802,'Brannan promenade'],
  ]){
    const hit=top(x,z);
    assert.equal(hit?.object.name,name);
    assert.ok(Math.abs(hit.point.y-y)<.00012);
  }
});

test('only bordering street and curb records supply clipped municipal geometry',()=>{
  assert.ok(brannanPavementRemainder('curb',101).length);
  assert.ok(brannanPavementRemainder('street',32).length);
  assert.equal(brannanPavementRemainder('curb',100),undefined);
  assert.equal(brannanPavementRemainder('sidewalk',101),undefined);
});
