import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {createKingPaystation} from '../app/king-paystation.ts';
import {createLandscape} from '../app/landscape.ts';

const mesh=createKingPaystation(), {root}=createLandscape();
root.updateMatrixWorld(true);

test('the registered cabinet fits the manufacturer height with four corners on the existing walk',()=>{
  const positions=mesh.geometry.getAttribute('position'),bottom=new Map();
  for(let i=0;i<positions.count;i++){
    const p=new THREE.Vector3().fromBufferAttribute(positions,i);
    if(Math.abs(p.y-.045)<1e-7)bottom.set(p.toArray().join(),p);
  }
  assert.equal(bottom.size,4);
  for(const p of bottom.values()){
    const ray=new THREE.Raycaster(new THREE.Vector3(p.x,p.y+.0002,p.z),new THREE.Vector3(0,-1,0));
    const hit=ray.intersectObject(root,true)[0];
    assert.ok(hit&&hit.face.normal.y>.99&&Math.abs(hit.point.y-p.y)<1e-6);
  }
  const box=new THREE.Box3().setFromObject(mesh);
  assert.ok(Math.abs((box.max.y-box.min.y)/.06-1.359)<1e-5);
  assert.equal(mesh.geometry.index.count/3,22);
});

test('the cabinet is the first visible surface on both registered approach projections',()=>{
  const target=new THREE.Vector3(-96.411740,.045+.06*.99,-51.271806);
  for(const [x,z,dx,dz] of [
    [-98.134562,-53.437416,.15219545,.98835042], // west 480 m
    [-97.031908,-49.041251,-.14848507,-.98891465], // east 2260 m
  ]){
    const eye=new THREE.Vector3(x,.175,z);
    const camera=new THREE.PerspectiveCamera(55,1280/720,.01,200);
    camera.position.copy(eye);camera.lookAt(x+dx,eye.y,z+dz);camera.updateMatrixWorld();
    const point=target.clone().project(camera);
    assert.ok(Math.abs(point.x)<1&&Math.abs(point.y)<1&&Math.abs(point.z)<1);
    const ray=new THREE.Raycaster(eye,target.clone().sub(eye).normalize(),0,target.distanceTo(eye));
    const actual=ray.intersectObject(root,true)[0],expected=ray.intersectObject(mesh)[0];
    assert.equal(actual?.object.name,'City block -5,-3');
    assert.ok(expected&&actual.point.distanceTo(expected.point)<1e-6);
  }
});
