import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {mappedBuildings} from '../app/sf-map.ts';
import {addRinconRestaurant} from '../app/rincon-restaurants.ts';
import {bakeRigidChunk} from '../app/city-blocks.ts';
import {readWalkGround,positionWalkCamera} from '../app/waterfront-walk.ts';
import {addSurveyShore} from '../app/survey-shore.ts';

const models=new Map();
for (const id of [188401113,188401115]) {
  const root=new THREE.Group(),windows=[];
  assert.equal(addRinconRestaurant(mappedBuildings.find(b=>b.id===id),root,windows),true);
  root.updateMatrixWorld(true);
  models.set(id,{site:root.children[0],windows});
}
const epic=models.get(188401113),waterbar=models.get(188401115);
function roof(site,u,v) {
  const origin=site.localToWorld(new THREE.Vector3(u,2,v));
  return new THREE.Raycaster(origin,new THREE.Vector3(0,-1,0)).intersectObject(site)[0];
}
test('two separate restaurant footprints keep the public route to the bay clear',()=>{
  assert.equal(addRinconRestaurant({id:104599984},new THREE.Group(),[]),false);
  for(const {site} of [epic,waterbar]){
    assert.equal(roof(site,.14,-.20),undefined);
    assert.equal(roof(site,.14,.45),undefined);
    assert.equal(roof(site,.14,-.74),undefined);
  }
});
test('EPIC has a lower bay dining wing and a screened main roof; Waterbar opens onto its lower north terrace',()=>{
  function relative(hit){return (hit.point.y-.11)/.06;}
  assert.ok(Math.abs(relative(roof(epic.site,2,.25))-4.8)<.01);
  assert.ok(Math.abs(relative(roof(epic.site,1,-.66))-6.1)<.01);
  assert.ok(relative(roof(epic.site,1.87,-.54))>7.1);
  assert.ok(Math.abs(relative(roof(waterbar.site,-1.92,.20))-6)<.01);
  assert.ok(Math.abs(relative(roof(waterbar.site,-.16,-.57))-3.6)<.01);
  assert.ok(relative(roof(waterbar.site,-.26,-.25))>5.8);
});
test('street-side EPIC and courtyard-facing Waterbar lettering face the respective pedestrian approaches',()=>{
  const e=epic.site.getObjectByName('EPIC lettering'),w=waterbar.site.getObjectByName('Waterbar lettering');
  const normal=o=>new THREE.Vector3(0,0,1).transformDirection(o.matrixWorld);
  assert.ok(normal(e).z<-.94);
  assert.ok(normal(w).x>.94);
  for(const {site,windows} of [epic,waterbar]){
    assert.ok(site.getObjectByName('Dining entrance glazing'));
    assert.ok(windows.length>3);
    for(const p of windows){
      const n=new THREE.Vector3(Math.sin(p.ry),0,Math.cos(p.ry));
      const from=new THREE.Vector3(p.x,p.y,p.z).addScaledVector(n,.016);
      assert.ok(new THREE.Raycaster(from,n.negate(),0,.06).intersectObject(site).length);
    }
  }
});
test('Waterbar and EPIC trim receives only light from its own active glazing',()=>{
  const collect=(site,test)=>{const out=[];site.traverse(o=>{if(test(o))out.push(o)});return out;};
  const receivers=site=>collect(site,o=>typeof o.userData.uplight==='function');
  const trim=[...receivers(waterbar.site),...receivers(epic.site)];
  for(const model of [waterbar,epic])assert.ok(receivers(model.site).length>12);
  let lit=0;
  for(const surface of trim){
    const face=surface.parent;

    const panes=face.children.filter(o=>o.userData.signLight);
    assert.ok(panes.length>0);
    const positions=surface.geometry.attributes.position,normals=surface.geometry.attributes.normal;
    const norm=new THREE.Matrix3().getNormalMatrix(surface.matrixWorld);
    for(let i=0;i<positions.count;i++){
      const p=new THREE.Vector3().fromBufferAttribute(positions,i).applyMatrix4(surface.matrixWorld);
      const n=new THREE.Vector3().fromBufferAttribute(normals,i).applyNormalMatrix(norm);
      const value=surface.userData.uplight(p,n);
      if(value<=0)continue;
      lit++;
      assert.ok(face.worldToLocal(p.clone()).z>=.014);
      const behind=face.worldToLocal(p.clone());behind.z=-.002;
      assert.equal(surface.userData.uplight(face.localToWorld(behind),n),0);
      const levels=panes.map(o=>o.userData.signLight);
      try{
        for(const pane of panes)delete pane.userData.signLight;
        assert.equal(surface.userData.uplight(p,n),0);
      }finally{panes.forEach((o,i)=>o.userData.signLight=levels[i]);}
    }
  }
  assert.ok(lit>30);
});

// Survey frame from the two bay corners of OSM 188401115, looking inland.
const south=new THREE.Vector3(-42.388,0,-.744),north=new THREE.Vector3(-40.526,0,-.464);
const along=north.clone().sub(south).normalize(),out=new THREE.Vector3(-along.z,0,along.x);
const width=south.distanceTo(north),pitch=(width-.084)/7;
const station=i=>.042+i*pitch;
function at(i,y,depth){
  return south.clone().addScaledVector(along,station(i)).addScaledVector(out,depth).setY(y);
}
function first(i,y){
  return new THREE.Raycaster(at(i,y,.4),out.clone().negate()).intersectObject(waterbar.site)[0];
}

test('Waterbar has seven two-light bays, deep dining recesses and paired brick piers along the mapped bay face',()=>{
  for(let i=0;i<=7;i++){
    const left=first(i-.08,.26),right=first(i+.08,.26);
    for(const hit of [left,right]){
      assert.equal(hit.object.name,'Waterbar brick pier');
      assert.ok(hit.distance>.36&&hit.distance<.38);
    }
    assert.ok(first(i,.26).distance>left.distance+.006,'recessed brick joint');
    if(i===7)continue;
    assert.equal(first(i+.5,.28).object.name,'Waterbar central mullion');
    for(const half of [.34,.66]){
      for(const y of [.38,.41])assert.equal(first(i+half,y).object.name,'Waterbar transom bar');
      assert.equal(first(i+half,.395).object.name,'Dining room glass');
      const inside=first(i+half,.234);
      assert.equal(inside.object.name,'Waterbar dining backdrop');
      assert.ok(Math.abs(inside.distance-.544)<.0001);
    }
  }
  assert.equal(waterbar.windows.length,4,'preserve downstream instance shading order');
});

test('Waterbar brick washes survive static baking only at the three photographed piers and decay up the wall',()=>{
  for(let i=0;i<=7;i++){
    const pier=first(i+.08,.25).object;
    const geo=bakeRigidChunk('pier',[pier],new THREE.MeshStandardMaterial()).geometry;
    const light=geo.getAttribute('signLight'),pos=geo.getAttribute('position');
    let low=0,high=0;
    for(let j=0;j<pos.count;j++){
      const r=light?.getX(j)??0;
      if(pos.getY(j)<.18)low=Math.max(low,r);
      if(pos.getY(j)>.42)high=Math.max(high,r);
      if(r>.1)assert.ok(r>light.getY(j)&&light.getY(j)>light.getZ(j));
    }
    if([1,3,7].includes(i))assert.ok(low>.45&&high<low*.2,'warm falloff on pier '+i);
    else assert.equal(low+high,0);
  }
});

test('Waterbar grazers sit on the existing terrace, clear of the walking ribbon',async()=>{
  const ground=await readWalkGround(),shore=new THREE.Group();
  addSurveyShore((geo,_,x,y,z)=>{
    const mesh=new THREE.Mesh(geo);mesh.position.set(x,y,z);shore.add(mesh);return mesh;
  },()=>0);
  shore.updateMatrixWorld(true);
  const terrace=shore.getObjectsByProperty('name','Rincon Park terrace');
  const lamps=waterbar.site.getObjectsByProperty('name','Waterbar grazer');
  assert.equal(waterbar.site.getObjectsByProperty('isLight',true).length,0);
  assert.equal(lamps.length,3);
  for(const [j,lamp] of lamps.entries()){
    const p=lamp.getWorldPosition(new THREE.Vector3());
    assert.ok(lamp.userData.signLight[0]>.9);
    assert.ok(p.distanceTo(at([1,3,7][j],.1155,.042))<.00001);
    const hit=new THREE.Raycaster(p,new THREE.Vector3(0,-1,0)).intersectObjects(terrace)[0];
    assert.ok(hit&&Math.abs(hit.point.y-.11)<.00001);
    assert.equal(ground(p.x,p.z),undefined);
  }
});

test('walking eyes see the suspended glass and table tops behind the Waterbar sash in both aspects',async()=>{
  const ground=await readWalkGround();
  const parts=waterbar.site.getObjectsByProperty('isMesh',true);
  const baked=bakeRigidChunk('Waterbar',parts,new THREE.MeshStandardMaterial());
  for(const [index,target,name] of [[1,at(1.5-.037/pitch,.267,-.078),'Waterbar pendant'],
    [3,at(3.5+.018/pitch,.19,-.087),'Waterbar table']]){
    const {x,z}=at(index+.5,.0,.55),y=ground(x,z);
    assert.ok(y!==undefined);
    for(const aspect of [16/9,390/844]){
      const camera=new THREE.PerspectiveCamera(68,aspect,.01,1800);
      camera.setFocalLength(positionWalkCamera(camera,{x,y,z},Math.atan2(out.x,out.z),0,1));
      camera.updateMatrixWorld(true);
      const ndc=target.clone().project(camera);
      assert.ok(Math.abs(ndc.x)<1&&Math.abs(ndc.y)<1&&Math.abs(ndc.z)<1);
      const ray=new THREE.Raycaster();ray.setFromCamera(ndc,camera);
      const hit=ray.intersectObject(waterbar.site)[0];
      assert.equal(hit.object.name,name);
      const packed=ray.intersectObject(baked)[0];
      assert.ok(packed.point.distanceTo(hit.point)<.00001);
      assert.ok(baked.geometry.getAttribute('signLight').getX(packed.face.a)>.25);
      assert.ok(hit.point.clone().sub(south).dot(out)<-.05);
    }
  }
});
