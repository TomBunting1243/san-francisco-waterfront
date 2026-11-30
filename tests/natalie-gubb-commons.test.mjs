import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {addNatalieGubbCommons} from '../app/natalie-gubb-commons.ts';
import city from '../public/data/sf-waterfront.json' with {type:'json'};

const parcel=city.buildings.find(b=>b.id===939460954);
const origin=new T.Vector3(-34.25684555,.045,-30.49592933);
const s=new T.Vector3(-1.5633515,0,.2355697).normalize(),d=new T.Vector3(s.z,0,-s.x);
function point(along,deep,h){return origin.clone().addScaledVector(s,along*.06).addScaledVector(d,deep*.06).add(new T.Vector3(0,h*.06,0));}
function frontRay(mesh,along,h){return new T.Raycaster(point(along,-4,h),d,0,.5).intersectObject(mesh,false)[0];}
function roofAt(mesh,along,deep){return new T.Raycaster(point(along,deep,70),new T.Vector3(0,-1,0),0,6).intersectObject(mesh,false)[0];}
function model(){
  const root=new T.Group();assert.equal(addNatalieGubbCommons({id:-1,h:0},root),false);
  assert.ok(addNatalieGubbCommons(parcel,root));root.updateMatrixWorld(true);assert.equal(root.children.length,1);
  return root.children[0];
}
test('Fremont midrise, open courtyard, lower garden homes and retained Beale wing have distinct rooflines',()=>{
  const m=model();
  for(const [a,b,h] of [[4,6,25.2],[13,12,28.25],[18,8,27.85],[22,1,25.2],[19,40,13.1],[9,70,24.5]]){
    assert.ok(Math.abs(roofAt(m,a,b)?.point.y-point(a,b,h).y)<.001,[a,b,h].join(','));
  }
  assert.equal(roofAt(m,4,38),undefined);
  assert.equal(roofAt(m,14,22.6),undefined);
  assert.ok(m.geometry.index.count/3<2400);
});
test('the ramp faces the glazed projecting bay, translucent slot and recessed orange portal',()=>{
  const m=model(),illum=m.geometry.getAttribute('signLight');
  const dist=(x,h)=>frontRay(m,x,h)?.distance/.06;
  assert.ok(Math.abs(dist(7.22,11)-3.3)<.06);
  const slot=frontRay(m,18.25,12.36);
  assert.ok(slot&&illum.getX(slot.face.a)>.55&&illum.getY(slot.face.a)>.4);
  const wall=frontRay(m,16.9,12.36);assert.equal(illum.getX(wall.face.a),0);
  assert.ok(Math.abs(dist(18.0,1.5)-4.92)<.025);
  assert.ok(Math.abs(dist(18.0,3.66)-3.21)<.025);
  assert.ok(Math.abs(dist(22.44,20)-3.58)<.10);
});
test('the production landscape exposes the completed facade to the bridge driver',async()=>{
  const {createLandscape}=await import('../app/landscape.ts');
  const {driverPose}=await import('../app/driver-rides.ts');
  const {root}=createLandscape();root.updateMatrixWorld(true);
  const eye=new T.Vector3().copy(driverPose('bridge',235).eye),target=point(18.25,0,12.36);
  const ray=new T.Raycaster(eye,target.clone().sub(eye).normalize(),0,eye.distanceTo(target)+.025);
  const area=new T.Box3().setFromPoints([eye,target]).expandByScalar(.01),meshes=[];
  root.traverse(m=>{if(m.isMesh&&!m.isInstancedMesh&&new T.Box3().setFromObject(m).intersectsBox(area))meshes.push(m);});
  const hit=ray.intersectObjects(meshes,false)[0];
  assert.ok(hit&&hit.point.distanceTo(target)<.015,hit?.object.name);
  const light=hit.object.geometry.getAttribute('signLight');
  assert.ok(light?.getX(hit.face.a)>.55);
});
