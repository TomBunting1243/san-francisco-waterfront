import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import font from '../app/harbor-font.json' with {type:'json'};
import {createSouthBeach} from '../app/south-beach.ts';

const root=createSouthBeach(new FontLoader().parse(font)).root;
root.updateMatrixWorld(true);
const mesh=root.getObjectByName('Marina Apartments courtyard water and court pavilion');
function down(x,z){return new THREE.Raycaster(new THREE.Vector3(x,3,z),new THREE.Vector3(0,-1,0)).intersectObject(root,true);}
test('courtyard water sits below each coping and the spa rises above the lap pool',()=>{
  const [pool]=down(-85.041,-37.169),[spa]=down(-84.94824,-36.55573);
  assert.equal(pool.object,mesh);assert.equal(spa.object,mesh);
  assert.ok(Math.abs(spa.point.y-pool.point.y-.525*.06)<1e-5);
  const [rim]=down(-84.94824+.080,-36.55573);
  assert.equal(rim.object,mesh);assert.ok(Math.abs(rim.point.y-spa.point.y-.15*.06)<1e-5);
  assert.ok(mesh.geometry.index.count/3<=220);
});
test('the court pavilion has a separate hip and garage support at every eave corner',()=>{
  const [first]=down(-83.555,-37.294);
  assert.equal(first.object,mesh);assert.ok(Math.abs(first.point.y-(.95+(25.204-19.14)*.06))<.004);
  for(const u of [-2.87,2.87])for(const v of [-2.83,2.83]){
    const hits=down(-83.55644+.06*(.989*u+.148*v),-37.29480+.06*(-.148*u+.989*v));
    assert.equal(hits[0].object,mesh);
    assert.ok(hits.some(h=>h.object!==mesh&&Math.abs(h.point.y-.95)<1e-5));
  }
});
