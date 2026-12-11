import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import font from '../app/harbor-font.json' with {type:'json'};
import {createSouthBeach} from '../app/south-beach.ts';

test('both painted doubles courts have a continuous garage roof beneath them',()=>{
  const {root}=createSouthBeach(new FontLoader().parse(font));root.updateMatrixWorld(true);
  const courts=root.getObjectByName('Marina Apartments rooftop tennis courts');
  assert.ok(courts);
  for(const [x,z] of [[-83.19287,-39.24230],[-82.10354,-38.42582]]){
    for(const along of [.08,.46,.84])for(const across of [.08,.55,.92]){
      const pos=new THREE.Vector3(x+.211*along-.647*across,2,z+1.407*along+.097*across);
      const ray=new THREE.Raycaster(pos,new THREE.Vector3(0,-1,0));
      const hits=ray.intersectObject(root,true);
      assert.equal(hits[0]?.object,courts);
      const roof=hits.find(h=>h.object!==courts);
      assert.ok(roof&&Math.abs(roof.point.y-.95)<1e-5);
      assert.ok(hits[0].point.y-roof.point.y<.0012);
    }
  }
  assert.equal(courts.geometry.index.count/3,72);
});
