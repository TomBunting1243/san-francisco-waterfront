import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {createJudahLRV4, lrv4Dimensions as dim} from '../app/n-judah-lrv4.ts';

const close = (a,b) => assert.ok(Math.abs(a-b)<1e-6, a+' differs from '+b);
const point = o => o.getWorldPosition(new THREE.Vector3());
const scale = dim.sceneUnitsPerMetre;

test('straight car spans published envelope and twelve rail contacts',()=>{
  const {root,trucks,sections} = createJudahLRV4();
  const box = new THREE.Box3().setFromObject(root,true);
  close(box.max.z-box.min.z,22.87*scale);
  close(box.max.x-box.min.x,2.65*scale);
  close(box.min.y,0);
  for (const {wheels} of trucks) {
    assert.equal(wheels.length,4);
    close(point(wheels[0]).distanceTo(point(wheels[1])),1.435*scale);
    close(point(wheels[0]).distanceTo(point(wheels[2])),1.90*scale);
    for (const wheel of wheels) close(point(wheel).y,0);
  }
  for (const section of Object.values(sections)) {
    const ray=new THREE.Raycaster(new THREE.Vector3(0,.94*scale,section===sections.A?.13:-.13),
      new THREE.Vector3(0,-1,0));
    close(ray.intersectObject(section)[0].point.y,.864*scale);
  }
});

test('collector follows A as both sections pivot and accepts both height limits',()=>{
  const car=createJudahLRV4();
  car.setSectionYaw(.19,-.11);
  close(car.joint.rotation.y,.04);
  assert.equal(car.collector.parent,car.sections.A);
  for (const h of [3.505,4.9,5.791]) {
    car.setWireHeight(h);
    close(point(car.contact).y,h*scale);
    close(point(car.contact).x,Math.sin(.19)*(7.22-.14)*scale);
  }
  assert.throws(()=>car.setWireHeight(6),RangeError);
});

test('both operator eyes see through windshield while exterior sees painted glass',()=>{
  const car=createJudahLRV4();
  car.setSectionYaw(.12,-.09);
  car.root.updateMatrixWorld(true);
  for (const eye of Object.values(car.eyes)) {
    const origin=point(eye), orientation=eye.getWorldQuaternion(new THREE.Quaternion());
    for (const x of [-.4,0,.4]) for (const y of [-.20,0,.20]) {
      const direction=new THREE.Vector3(x,y,-1).normalize().applyQuaternion(orientation);
      const ray=new THREE.Raycaster(origin,direction);
      assert.equal(ray.intersectObject(car.root).length,0);
    }
    const direction=new THREE.Vector3(0,0,-1).applyQuaternion(orientation);
    const ray=new THREE.Raycaster(origin.clone().addScaledVector(direction,.30),direction.negate());
    assert.ok(ray.intersectObject(car.root)[0].distance<.30);
  }
});

test('geometry stays inside per-car opaque batch budget',()=>{
  const {root}=createJudahLRV4();
  let draws=0,triangles=0;
  root.traverse(o=>{
    if (!o.isMesh) return;
    draws++;
    triangles+=o.geometry.attributes.position.count/3;
    assert.equal(o.material.side,THREE.FrontSide);
  });
  assert.equal(draws,7);
  assert.ok(triangles<=2400);
  console.log({draws,triangles});
});

test('both low side screens are visible from each eye on a bend',()=>{
  const car=createJudahLRV4();
  car.setSectionYaw(.12,-.09);
  car.root.updateMatrixWorld(true);
  for (const [end,section] of Object.entries(car.sections)) {
    const eye=point(car.eyes[end]);
    for (const x of [-.46,.46]) {
      const target=section.localToWorld(new THREE.Vector3(x,1.67,10.327));
      const ray=new THREE.Raycaster(eye,target.clone().sub(eye).normalize());
      const hit=ray.intersectObject(car.root)[0];
      close(hit.point.distanceTo(target),0);
    }
  }
});
