import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {createUrbanContext} from '../app/urban-context.ts';

test('the Pier 39 bridge and Franciscan marquee leave both sidewalks open below the overhead structure',()=>{
  const city=createUrbanContext(),camera=new THREE.OrthographicCamera(-12,12,14,-14,.1,45);
  camera.position.set(132,20,-29);camera.up.set(0,0,-1);camera.lookAt(132,0,-29);camera.updateMatrixWorld();
  city.prepareOrbitView(camera,Infinity);
  for(const [x,z,floor,dx,dz,soffit] of [
    [123.00823,-21.14202,.14487,1,-1.032,.47036],
    [138.99706,-37.26235,.117262,1,-1.256,.315],
  ]){
    const along=new THREE.Vector3(dx,0,dz).normalize();
    const across=new THREE.Vector3(-along.z,0,along.x);
    for(const offset of [-.027,0,.027]){
      const center=new THREE.Vector3(x,floor+.099,z).addScaledVector(across,offset);
      const approach=center.clone().addScaledVector(along,-.32);
      assert.equal(new THREE.Raycaster(approach,along,0,.64).intersectObjects(city.children).length,0);
    }
    const overhead=new THREE.Raycaster(new THREE.Vector3(x,floor+.099,z),new THREE.Vector3(0,1,0)).intersectObjects(city.children)[0];
    assert.ok(overhead&&Math.abs(overhead.point.y-soffit)<.003);
  }
});
