import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {addOneSteuartLane,oneSteuartGlassName} from '../app/one-steuart-lane.ts';
import {driverPose} from '../app/driver-rides.ts';

const xyz=(u,v,h)=>new THREE.Vector3(-27.00800104+.0012973094*u-.0084729829*v,.045+h*.06,-33.37263659+.0084728164*u+.0012965840*v);
const root=new THREE.Group(),panes=[];
assert.equal(addOneSteuartLane({id:193054135},root,panes),false);
assert.equal(addOneSteuartLane({id:667097308},root,panes),true);
const mesh=root.children[0];
function cast(from,to){return new THREE.Raycaster(from,to.clone().sub(from).normalize()).intersectObject(mesh)[0];}
test('2023 setback planes and lift enclosure replace the uniform OSM extrusion',()=>{
  assert.equal(root.children.length,2);
  assert.equal(root.children[1].name,oneSteuartGlassName);
  assert.equal(mesh.name,'One Steuart Lane');
  const roof=(u,v)=>(cast(xyz(u,v,87),xyz(u,v,0)).point.y-.045)/.06;
  assert.ok(Math.abs(roof(2900,410)-70.95)<.001);
  assert.ok(Math.abs(roof(2840,355)-67.25)<.001);
  assert.ok(roof(2775,435)<22);
  assert.ok(roof(2900,560)<35);
  assert.ok(roof(2900,320)>55&&roof(2900,320)<60);
  assert.equal(cast(xyz(2900,298,80),xyz(2900,298,0)),undefined);
});
test('Howard has an inland recessed garage; the waterfront-facing door and terrace glazing recede behind their stone frame',()=>{
  const fromHoward=(u)=>cast(xyz(u,280,2),xyz(u,350,2)).distance;
  const fromLane=(v,h)=>cast(xyz(3130,v,h),xyz(3000,v,h)).distance;
  assert.ok(fromHoward(2773)>fromHoward(2905)+.12);
  assert.ok(fromLane(453,2)>fromLane(420,2)+.035);
  assert.ok(fromLane(352,5.8)>fromLane(352,10)+.096);
});
test('all occupied room rectangles sit on physical glass, including recessed terrace floors',()=>{
  assert.ok(panes.length>60&&panes.length<100);
  for(const p of panes){
    assert.ok(p.w>.03&&p.h>.10);
    const n=new THREE.Vector3(Math.sin(p.ry),0,Math.cos(p.ry));
    const pos=new THREE.Vector3(p.x,p.y,p.z);
    const hit=cast(pos.clone().addScaledVector(n,.006),pos.clone().sub(n));
    assert.ok(Math.abs(hit.distance-.00720)<.00005);
  }
});
test('the eastbound windshield sees the near Howard frontage before the waterfront turn',()=>{
  for(const [t,degrees,min,max] of [[300,20,3,3.25],[306,40,.70,.84]]){
    const {eye,look}=driverPose('bridge',t),a=Math.atan2(look.z-eye.z,look.x-eye.x)+degrees*Math.PI/180;
    const hit=new THREE.Raycaster(new THREE.Vector3(eye.x,eye.y,eye.z),new THREE.Vector3(Math.cos(a),0,Math.sin(a))).intersectObject(mesh)[0];
    assert.ok(hit.distance>min&&hit.distance<max);
  }
});

test('the loading opening is flanked by ribbed stone; service and restaurant doors remain independently recessed',()=>{
  const at=(s,d,h)=>xyz(2752+s*7,312+d*7,h);
  const normal=at(0,1,0).sub(at(0,0,0)).normalize();
  const depth=(s,h)=>cast(at(s,-2,h),at(s,12,h)).point.clone().sub(at(s,0,h)).dot(normal)/.06;
  for(const s of [.61,4.25,7.89])assert.ok(Math.abs(depth(s,1.5)-8)<.001);
  for(const s of [.58,7.92])assert.ok(depth(s,1.5)<.07);
  assert.ok(Math.abs(depth(8.20,1.5)-.065)<.001&&depth(8.12,1.5)<.001);
  for(const s of [9.8,36.6])assert.ok(Math.abs(depth(s,1.5)-.9)<.001);
  assert.ok(Math.abs(depth(16.29,1.5)-.5)<.001);
  const ceiling=cast(at(3,2,3),at(3,2,5));
  assert.ok(Math.abs(ceiling.point.y-(.045+4.17*.06))<1e-6&&ceiling.face.normal.y<-.99);
});

test('the clear Howard guard is in front of the first-floor glazing above the vehicle opening',()=>{
  const origin=xyz(2780,285,5.26),inward=xyz(2780,320,5.26).sub(origin).normalize();
  const hits=new THREE.Raycaster(origin,inward,0,.6).intersectObject(root);
  assert.equal(hits[0].object.name,oneSteuartGlassName);
  assert.ok(hits[0].object.material.transparent&&!hits[0].object.material.depthWrite);
  assert.equal(hits[1].object,mesh);
  assert.ok(Math.abs((hits[1].distance-hits[0].distance)/.06-(14-.38)/7)<.0003);
  assert.equal(hits[0].object.geometry.index.count/3,14);
});

test('the installed sidewalk cap adjoins one walkable surface at the driveway, both entrances and the waterfront end of the apron',async()=>{
  const {createLandscape}=await import('../app/landscape.ts');
  const world=createLandscape();world.root.updateMatrixWorld(true);
  const chunks=world.architectureChunks.map(mesh=>({mesh,box:new THREE.Box3().setFromObject(mesh)}));
  function surfaces(u,v){
    const ray=new THREE.Raycaster(xyz(u,v,.7),new THREE.Vector3(0,-1,0),0,.06);
    return ray.intersectObjects(chunks.filter(({box})=>ray.ray.intersectsBox(box)).map(({mesh})=>mesh),false);
  }
  // Across the existing cap and our new apron the seam has a single top at
  // each side. Sample away from the exact common edge of the two triangles.
  for(const u of [2757,2781,2806,2821.2,3010.2,3075.7]){
    const seam=303.2646+(301.5836-303.2646)*(u-2749.1955)/(3078.151-2749.1955);
    for(const v of [seam-.03,seam+.03,307.2,311.7]){
      const hits=surfaces(u,v);
      assert.equal(hits.filter(h=>Math.abs(h.point.y-.045)<.00001).length,1,`sidewalk at ${u},${v}`);
      assert.ok(hits[0].face.normal.y>.999);
    }
  }
  for(const u of [2760.7,2780,2802.3]){
    for(const v of [312.08,316,320,332,335,367]){
      const hits=surfaces(u,v),expected=.045-.02*(v-312)/7*.06;
      assert.equal(hits.length,1,`driveway at ${u},${v}`);
      assert.ok(Math.abs(hits[0].point.y-expected)<1e-5);
      assert.ok(Math.abs(hits[0].face.normal.y-1/Math.hypot(1,.02))<1e-5);
    }
  }
  // Also check that the shoreward end stops at the perpendicular cap, which
  // is already publicly paved into the setback.
  for(const u of [3078.15,3078.6,3081.7])assert.equal(surfaces(u,309).filter(h=>Math.abs(h.point.y-.045)<1e-5).length,1);
  const street=surfaces(2780,289)[0],curb=surfaces(2780,297)[0],walk=surfaces(2780,300)[0];
  assert.ok(Math.abs(street.point.y-.031)<1e-5&&street.point.y<curb.point.y&&curb.point.y<walk.point.y);
});
