import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {bakeRigidChunk} from '../app/city-blocks.ts';
import {sfMap,footprintGeometry} from '../app/sf-map.ts';

test('Pier 9 south return leads to three tall recessed openings and a finer row of high sash',async()=>{
  const {addPierNineSouth,pierNineSouthEndZ}=await import('../app/pier-nine-south.ts');
  const root=new THREE.Group(),material=new THREE.MeshStandardMaterial();
  const mesh=(g,c,x,y,z,p=root)=>{const part=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:c}));part.position.set(x,y,z);p.add(part);return part;};
  const b=sfMap.buildings.find(b=>b.id===25478417);
  mesh(footprintGeometry(b.p,b.h),'#d6d2be',0,0,0);
  addPierNineSouth(root,mesh);
  root.updateMatrixWorld(true);
  const block=bakeRigidChunk('Pier 9 study',root.getObjectsByProperty('isMesh',true),material);
  const ring=b.p.slice(2,7),tangent=new THREE.Vector2(2.926,.062).normalize();
  const station=([x,z])=>((z+1.441)*tangent.x-(x-36.615)*tangent.y)/.06;
  function hit(t,h){
    const i=ring.findIndex(p=>station(p)>t),a=ring[i-1],q=ring[i];
    const u=(t-station(a))/(station(q)-station(a));
    const mark=new THREE.Vector3(a[0]+u*(q[0]-a[0]),.054+h*.06,a[1]+u*(q[1]-a[1]));
    const out=new THREE.Vector3(a[1]-q[1],0,q[0]-a[0]).normalize();
    const ray=new THREE.Raycaster(mark.clone().addScaledVector(out,.4),out.clone().negate());
    const first=ray.intersectObject(block)[0];
    assert.ok(first,'solid first hit at '+[t,h]);
    return first.point.sub(mark).dot(out);
  }
  // With the stock footprint underneath, wall must still stand proud of the
  // shutter fields. The same reveals survive the normal static district bake.
  for(const [inside,outside] of [[27.1,25],[40.6,38.8],[54.4,52]]){
    assert.ok(hit(outside,2)-hit(inside,2)>.006,'recessed shed opening at '+inside);
    assert.ok(hit(inside,4.55)<hit(outside,4.55)-.006);
    assert.ok(hit(inside,5.04)>=hit(outside,2)-.001,'solid lintel above tall opening');
  }
  for(const [inside,outside] of [[23.1,24.7],[35.3,36],[55.4,56.25],[59.25,60.53]]){
    assert.ok(hit(inside,5.9)<hit(outside,5.9)-.004,'clerestory opening at '+inside);
  }
  assert.ok(hit(3.1,3)<hit(.8,3)-.005,'opening in white return');
  assert.ok(hit(12.1,4)<hit(10.68,4)-.005,'larger upper sash in the tan transition');
  const fromAbove=(t,z)=>new THREE.Raycaster(new THREE.Vector3(t,1,z),new THREE.Vector3(0,-1,0)).intersectObject(block)[0]?.point.y;
  assert.ok(Math.abs(fromAbove(36.625,-1.16)-.531)<.003,'flat white return coping');
  assert.ok(Math.abs(fromAbove(36.8825,1.1)-.5082)<.003,'south shed eave');
  assert.ok(pierNineSouthEndZ>2.203&&pierNineSouthEndZ<2.206);
  assert.ok(Math.abs(hit(61.5,2))<.0001,'far shed left to generic architecture');
});
