import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {downtownBuilding} from '../app/downtown-buildings.ts';
import {addSurveyBlocks} from '../app/survey-blocks.ts';
import {addRinconCenter,rinconGroundFloorFootprint} from '../app/rincon-center.ts';

const data=JSON.parse(readFileSync(new URL('../public/data/sf-waterfront.json',import.meta.url)));
const buildings=data.buildings,root=new THREE.Group(),windows=[];
const podium=buildings.find(b=>b.id===944891685);
assert.ok(addRinconCenter(podium,root,windows));
root.updateMatrixWorld(true);
const norm=Math.hypot(.158,.987);
function world(u,v,y=0){return new THREE.Vector3(-20.224+(-.158*u-.987*v)/norm,y,-7.707+(-.987*u+.158*v)/norm);}
function down(u,v){
  return new THREE.Raycaster(world(u,v,7),new THREE.Vector3(0,-1,0)).intersectObject(root)[0]?.point.y;
}
const metres=y=>(y-.045)/.06;
test('the mixed-use podium claims its mapped footprint and leaves the Annex and adjoining residential parts distinct',()=>{
  for(const id of [32862406,44106213,944891683,944891684,944891686,944891687,944891688])
    assert.equal(addRinconCenter(buildings.find(b=>b.id===id),root,windows),false);
  for(const u of [.55,4.50])assert.equal(down(u,2.67),undefined,'under separate residential tower');
  assert.equal(root.children.length,1);
  const mesh=root.children[0],geometry=mesh.geometry;
  assert.ok(geometry.index.count/3<12000);
  assert.equal(geometry.attributes.position.count,geometry.attributes.color.count);
  assert.ok(windows.length>130&&windows.length<420);
  for(const w of windows)assert.ok([w.x,w.y,w.z,w.ry,w.w,w.h].every(Number.isFinite)&&w.w>0&&w.h>0);
});
test('cross-sections reach the raised central barrel, two lower roofs and street setbacks',()=>{
  // 2023 USGS ground-normalized cells: ridge ~29.3 m, wings ~24.6 m,
  // low Steuart/Spear setbacks ~17 m. A single generic 21 m extrusion misses every class.
  for(const [u,v,h] of [[.40,.48,24.6],[4.40,.48,24.6],[.10,.52,17.1],[4.78,.33,17.1],[2.49,2.8,29.32]])
    assert.ok(Math.abs(metres(down(u,v))-h)<.1,JSON.stringify([u,v,h,down(u,v)]));
  assert.ok(metres(down(2.17,2.8))<metres(down(2.49,2.8))-1);
});
test('both covered approaches are open below the vaults and the central court stays open to the sky',()=>{
  for(const u of [.65,4.29]){
    const vaultStation=-.395+4*.457/8+.002;
    assert.ok(metres(down(u,vaultStation))>13.6);
    const soffit=new THREE.Raycaster(world(u,vaultStation,.15),new THREE.Vector3(0,1,0)).intersectObject(root)[0];
    assert.ok(soffit&&metres(soffit.point.y)>13.4,'visible soffit when looking up from the passage');
    const eye=world(u,-.19,.145),heading=world(2.48,-.19,.145).sub(eye);
    assert.equal(new THREE.Raycaster(eye,heading.clone().normalize(),0,heading.length()).intersectObject(root).length,0);
  }
  assert.equal(down(2.48,.70),undefined);
  assert.ok(Math.abs(metres(down(1.49,.87))-6.3)<.03);
  const faceRay=new THREE.Raycaster(world(2.48,1.55,1.55),world(2.48,2,1.55).sub(world(2.48,1.55,1.55)).normalize());
  const glass=faceRay.intersectObject(root)[0];
  assert.ok(glass&&glass.distance>.28&&glass.distance<.31);
});

const base=buildings.find(b=>b.id===32862406),cornerCap=buildings.find(b=>b.id===944891687);
const arcade=new THREE.Group();
function shell(group,b,hasParts){
  downtownBuilding((g,color,x,y,z)=>{
    const mesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color}));
    mesh.position.set(x,y,z);group.add(mesh);return mesh;
  },b,b.h,hasParts);
}
function b14(s,d,y){
  const length=Math.hypot(.166,1.223);
  return new THREE.Vector3(-24.799+.06*(.166*s+1.223*d)/length,y,
    -12.060+.06*(1.223*s-.166*d)/length);
}
function cast(group,a,b){
  const delta=b.clone().sub(a);
  return new THREE.Raycaster(a,delta.clone().normalize(),0,delta.length()).intersectObject(group);
}
shell(arcade,rinconGroundFloorFootprint(base),true);
shell(arcade,cornerCap,false);
addRinconCenter(podium,arcade,[]);
addSurveyBlocks(g=>{const mesh=new THREE.Mesh(g);arcade.add(mesh);return mesh;});
arcade.updateMatrixWorld(true);

test('suite B14 has two paired doors behind the Howard colonnade and one on Spear',()=>{
  const old=new THREE.Group();shell(old,base,true);old.updateMatrixWorld(true);
  const h=.045+.065*.06; // metal kick plates locate the clear leaves and glazing
  for(const s of [4.20,13.35]){
    const from=b14(s,-1,h),to=b14(s,7,h);
    assert.ok(cast(old,from,to)[0].distance<.065,'old footprint closed off the entire arcade');
    const hit=cast(arcade,from,to)[0];
    assert.ok(Math.abs(hit.distance/.06-7.11)<.006,'inset door behind column line');
  }
  assert.ok(Math.abs(cast(arcade,b14(-1,18.12,h),b14(2,18.12,h))[0].distance/.06-1.54)<.006);
  assert.ok(Math.abs(cast(arcade,b14(6.73,-1,h),b14(6.73,7,h))[0].distance/.06-6.334)<.006);
  for(const s of [.86,9.0,17.65]){
    const hit=cast(arcade,b14(s,-1,h),b14(s,5,h))[0];
    assert.ok(Math.abs(hit.distance/.06-1)<.006,'outboard column in plane of upper part');
  }
  const beam=cast(arcade,b14(5,3,.10),b14(5,3,.5))[0];
  assert.ok(beam&&Math.abs(beam.point.y-.1784)<.0001,'covered passage under original surveyed part');
  assert.equal(rinconGroundFloorFootprint(cornerCap),cornerCap);
  assert.equal(rinconGroundFloorFootprint(podium),podium);
});

test('pavement joins the measured street walks once and stays open along the colonnade',()=>{
  for(const s of [2.96,6.14,10.93,14.09,19.63,23.41]){
    for(const d of [-4.14,-3.39,-3.12,-2.81,-2.62,-1.27,.41,2.32,4.57,5.25]){
      const hits=cast(arcade,b14(s,d,.075),b14(s,d,.015)).filter(hit=>hit.face.normal.y>.98);
      assert.equal(hits.length,1,`one walking surface at ${s}, ${d}`);
      assert.ok(Math.abs(hits[0].point.y-.045)<.00001);
    }
  }
  for(const d of [7.4,12.22,14.61,17.97,22.51])
    for(const s of [-1.13,-.04,.04,.32]){
      const hits=cast(arcade,b14(s,d,.075),b14(s,d,.015)).filter(hit=>hit.face.normal.y>.98);
      assert.equal(hits.length,1,`Spear threshold at ${s},${d}`);
      assert.ok(Math.abs(hits[0].point.y-.045)<.00001);
    }
  const h=.045+.06*1.65;
  for(const d of [2.13,3.12,4.73])assert.equal(cast(arcade,b14(.3,d,h),b14(23.5,d,h)).length,0);
});

test('clear storefronts reveal the fitted interior beyond the actual door planes',()=>{
  for(const [s,d] of [[4.2,6.11],[13.35,6.11],[6.73,5.37]]){
    const eye=b14(s,-1,.132),hit=cast(arcade,eye,b14(s,10,.132))[0];
    assert.ok(hit&&hit.distance/.06>1+d+2.0,'rear contents visible well behind the glass');
  }
  const spear=cast(arcade,b14(-1,18.12,.132),b14(4.4,18.12,.132))[0];
  assert.ok(spear&&spear.distance/.06>3.9);
});

test('arcade lights follow the shared city clock with downward soffits and graded floor and pier receivers',()=>{
  const mesh=arcade.getObjectByName('Rincon Center / Howard and Spear arcade');
  const grid=mesh.geometry.getAttribute('facadeGrid');
  assert.equal(grid.count,mesh.geometry.getAttribute('position').count);
  assert.ok(mesh.geometry.index.count/3<2000);
  function lightAt(a,b,n){
    const delta=b.clone().sub(a),hit=new THREE.Raycaster(a,delta.clone().normalize(),0,delta.length()).intersectObject(mesh)[0];
    assert.ok(hit&&hit.face.normal.dot(n)>.97,'face points into public space');
    const {a:i,b:j,c:k}=hit.face;
    const f=hit.barycoord;
    assert.equal(grid.getZ(i),-12);
    const result=[0,1,3].map(t=>f.x*grid.getComponent(i,t)+f.y*grid.getComponent(j,t)+f.z*grid.getComponent(k,t));
    return result;
  }
  const up=new THREE.Vector3(0,1,0),down=up.clone().negate();
  const floorAt=(s,d)=>lightAt(b14(s,d,.12),b14(s,d,.02),up);
  const lit=floorAt(4.55,2.65),edge=floorAt(4.55,-2.6),cool=floorAt(9.65,2.65);
  assert.ok(lit[0]>edge[0]*2&&cool[2]>lit[2]+.1);
  assert.ok(lit[1]>.8,'public thresholds retain light after hours');
  const ceiling=lightAt(b14(4.2,2.1,.13),b14(4.2,2.1,.20),down);
  const source=lightAt(b14(4.55,2.65,.13),b14(4.55,2.65,.20),down);
  assert.ok(ceiling[0]>.04&&source[0]>1.5);
  const intoBuilding=b14(0,1,0).sub(b14(0,0,0)).normalize();
  const rear=lightAt(b14(8.65,3,.115),b14(8.65,.6,.115),intoBuilding);
  const front=lightAt(b14(8.65,-1,.115),b14(8.65,.6,.115),intoBuilding.clone().negate());
  assert.ok(rear[0]>front[0]*1.7);
});
