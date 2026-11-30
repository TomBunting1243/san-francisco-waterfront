import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {addParkTower} from '../app/park-tower.ts';
import city from '../public/data/sf-waterfront.json' with {type:'json'};
const root=new THREE.Group(),windows=[];
for(const id of [611390934,693630048,693630045])assert.equal(addParkTower(city.buildings.find(b=>b.id===id),root,windows),true);
const angle=Math.atan2(-.1583,.9874),c=Math.cos(angle),s=Math.sin(angle);
const p=(u,v,h)=>new THREE.Vector3(-26.848+.06*(u*c-v*s),.045+.06*h,-25.009+.06*(u*s+v*c));
function ray(u,v,h,du,dv,dy,max=250){
  return new THREE.Raycaster(p(u,v,h),new THREE.Vector3(c*du-s*dv,dy,s*du+c*dv).normalize(),0,max*.06).intersectObject(root)[0]?.distance/.06;
}
function near(value,want,tol=.06){assert.ok(Math.abs(value-want)<tol,'expected '+want+' within '+tol+', measured '+value);}
test('the corrected upper plate extends beyond OSM and the two roof terraces step down at surveyed heights',()=>{
  near(200-ray(50,27,200,0,0,-1),45.38);
  near(200-ray(22,5,200,0,0,-1),106.68);
  near(200-ray(17,20,200,0,0,-1),179.26);
  near(200-ray(20,26,200,0,0,-1),182.45);
  near(200-ray(22,39,200,0,0,-1),176.9);
  near(ray(20,49,153,0,-1,0),49-42.1,.65);
  assert.ok(Number.isNaN(ray(-2,7,186,1,0,0)));
  near(ray(-2,13,182.6,1,0,0),2);
  assert.ok(Number.isNaN(ray(-2,40,182.6,1,0,0)));
});
test('five lower and six upper L-shaped cuts have deep open sides, solid floors and clear air above',()=>{
  const mid=49.22,upper=106.68;
  for(let i=0;i<5;i++){
    const h=mid+i*(upper-mid)/5;
    near(ray(41,5,h+2.0,0,0,-1),2);
    // In the Natoma/Beale cut, stand beyond Natoma and look toward Howard.
    near(ray(50,5,h+4,-1,0,0),50-38.85,.65);
    near(ray(50,18,h+4,-1,0,0),50-43.6,.65);
  }
  for(let i=0;i<6;i++){
    const h=upper+i*3*3.858;
    near(ray(3,36,h+2.0,0,0,-1),2);
    near(ray(-6,36,h+3,1,0,0),6+7.55,.65);
    near(ray(-6,22,h+3,1,0,0),6,.65);
  }
});
test('35-foot plaza, projecting staggered fins and shared glazing lights are physical',()=>{
  near(ray(3,10,2,0,0,1),8.67);
  near(ray(-3,10,2,1,0,0),12,.25);
  near(ray(-3,48,2,1,0,0),3.1,.2);
  // Probe from beyond the fin tips and look toward the ordinary glass.
  const exposed=[];
  for(const h of [114,126]){
    const hits=[];
    for(let u=9;u<25;u+=.03)if(ray(u,42.8,h,0,-1,0,1.0)<.3)hits.push(Math.round(u*100));
    exposed.push(hits);
  }
  for(const hits of exposed)assert.ok(hits.length>3);
  assert.ok(exposed[0].every(x=>!exposed[1].includes(x)));
  assert.equal(root.children.length,3);assert.equal(addParkTower({id:693630046,p:[]},root,[]),false);
  const triangles=root.children.reduce((n,m)=>n+m.geometry.index.count/3,0);
  assert.ok(triangles<18000);assert.ok(windows.length>100&&windows.length<430);
  for(const w of windows){
    const n=new THREE.Vector3(Math.sin(w.ry),0,Math.cos(w.ry));
    assert.ok(new THREE.Raycaster(new THREE.Vector3(w.x,w.y,w.z),n.negate(),0,.005).intersectObject(root)[0]);
  }
  console.log('Park Tower geometry',triangles,'triangles',windows.length,'night panes',root.children.map(m=>m.geometry.index.count/3));
});

test('Howard doors and high sidelights have a separate glass plane and a furnished volume behind them',async()=>{
  const {parkPlazaGlassName}=await import('../app/park-tower.ts');
  const glass=root.getObjectByName(parkPlazaGlassName),room=root.getObjectByName('Park Tower / plaza practicals and lobby');
  assert.ok(glass.material.transparent&&glass.material.depthWrite===false);
  function shoot(from,to,subject=root){
    return new THREE.Raycaster(from,to.clone().sub(from).normalize()).intersectObject(subject)[0];
  }
  for(const [v,y,u] of [[7.02,1.7,9.21],[7.91,1.65,9.21],[5.3,1.7,9.05],[8.15,7.18,9.05]]){
    const eye=p(-2,v,y),target=p(u,v,y),hit=shoot(eye,target);
    assert.equal(hit.object,glass);assert.ok(hit.point.distanceTo(target)<.00001);
    const inside=shoot(eye,target,room);
    assert.ok(inside.distance-hit.distance>.06*20);
  }
  const reception=shoot(p(9.4,3.8,.9),p(14,3.8,.9));
  assert.ok(reception.point.distanceTo(p(11.65,3.8,.9))<.00001);
  const floor=shoot(p(10,7,1.7),p(10,7,0));
  assert.ok(floor.point.distanceTo(p(10,7,0))<.00001&&floor.face.normal.y>.99);
  const ceiling=shoot(p(12,6,6),p(12,6,10));
  assert.equal(ceiling.object,room);assert.ok(ceiling.face.normal.y<-.99);
  assert.ok(ceiling.point.distanceTo(p(12,6,9.82))<.00001);
  const from=p(-11,-4,1.2),to=p(9.05,7.35,6.2),oblique=shoot(from,to);
  assert.equal(oblique.object,glass);assert.ok(oblique.point.distanceTo(to)<.00002);
});

test('the silver ceiling carries grouped directional heads and the artwork projects in front of the glazed wall',async()=>{
  const {parkPlazaLamps}=await import('../app/park-tower.ts');
  const room=root.getObjectByName('Park Tower / plaza practicals and lobby'),g=room.geometry.attributes;
  assert.equal(g.facadeGrid.count,g.position.count);
  const up=new THREE.Vector3(0,1,0);
  const dots=parkPlazaLamps.filter(l=>l.kind==='downlight'),spots=parkPlazaLamps.filter(l=>l.kind==='spot');
  assert.equal(dots.length,6);assert.equal(spots.length,8);
  for(const lamp of parkPlazaLamps){
    const offsets=lamp.kind==='spot'?[-.15,.15]:[0];
    for(const offset of offsets){
      const origin=p(lamp.u,lamp.v+offset,9.6),hits=new THREE.Raycaster(origin,up).intersectObject(root);
      assert.equal(hits[0].object,room);const i=hits[0].face.a;
      assert.ok(hits[0].face.normal.y<-.96);
      near((hits[0].point.y-.045)/.06,lamp.h,.035);
      assert.equal(g.facadeGrid.getZ(i),-12);assert.ok(g.facadeGrid.getX(i)>.6&&g.facadeGrid.getY(i)>.8);
    }
  }
  near(ray(3,6,2,0,0,1),8.67);
  for(const v of [14.1,19.7,28.8]){
    near(ray(2,v,6,1,0,0),6.45,.01);
  }
  // Every art panel shares its edge positions and pigment/lighting field
  // with its neighbour. The municipal curb and stairs stay outside the core.
  const eye=p(5,19.7,6),to=p(8.45,19.7,6);
  const hit=new THREE.Raycaster(eye,to.sub(eye).normalize()).intersectObject(root)[0];
  assert.equal(hit.object,room);
  assert.ok(g.color.getZ(hit.face.a)>g.color.getX(hit.face.a)*2);
  const totals=[];root.traverse(m=>{if(m.isMesh)totals.push([m.name,m.geometry.index.count/3]);});
  console.log('Park Tower source geometry including lobby, plaza and glass',totals);
});

test('the Howard soffit warms toward the entrance, silver piers receive spill, and the timber bays have solid reveals',()=>{
  const practical=root.getObjectByName('Park Tower / plaza practicals and lobby');
  function sample(from,to){
    const hit=new THREE.Raycaster(from,to.clone().sub(from).normalize()).intersectObject(root)[0];
    assert.ok(hit.object===practical);
    const g=practical.geometry.attributes,ids=[hit.face.a,hit.face.b,hit.face.c];
    const bary=THREE.Triangle.getBarycoord(hit.point,...ids.map(i=>new THREE.Vector3().fromBufferAttribute(g.position,i)),new THREE.Vector3()).toArray();
    return {hit,field:['getX','getY','getZ','getW'].map(fn=>ids.reduce((sum,id,i)=>sum+bary[i]*g.facadeGrid[fn](id),0))};
  }
  const entrance=sample(p(5.6,8.71,6),p(5.6,8.71,11)),art=sample(p(5.6,26.2,6),p(5.6,26.2,11));
  for(const {hit,field} of [entrance,art]){
    near(hit.point.y,p(0,0,10.67).y,.00001);assert.ok(hit.face.normal.y<-.99);near(field[2],-12,.0001);
  }
  assert.ok(entrance.field[0]>.35&&entrance.field[3]<-.35);
  assert.ok(art.field[0]<.14&&art.field[3]>.5);
  const pier=sample(p(-1,17.2,6),p(1,17.2,6));
  assert.ok(pier.hit.point.distanceTo(p(.49,17.2,6))<.00001);
  assert.ok(pier.field[0]>.04&&pier.field[0]<.15);
  for(const [from,to] of [[p(14.9,10,2),p(14.9,13.4,2)],[p(14.9,13.28,5),p(14.9,13.28,6.35)],
    [p(14.9,13.28,2),p(9.41,13.28,2)],[p(14.9,13.28,2),p(16.64,13.28,2)]]){
    const wall=sample(from,to);assert.ok(wall.hit.point.distanceTo(to)<.00001);assert.ok(wall.field[3]<0);
  }
  const mural=sample(p(6,21,4),p(8.45,21,4)),width=(54+10/12)*.3048,height=(36+3/12)*.3048;
  near(mural.field[0],(21-13.15)/width,.0001);near(mural.field[1],(4-.055)/height,.0001);near(mural.field[2],-13,.0001);
  const grid=practical.geometry.attributes.facadeGrid;
  assert.equal(Array.from({length:grid.count},(_,i)=>grid.getZ(i)).filter(x=>x===-13).length,4);
});
