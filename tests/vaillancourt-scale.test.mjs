import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import fontData from '../app/harbor-font.json' with {type:'json'};
import {createRememberedWaterfront} from '../app/remembered-waterfront.ts';
import {embarcaderoPlaza} from '../app/embarcadero-plaza.ts';
import {fountainCourses,planPoint} from '../app/vaillancourt-plan.ts';

const art=createRememberedWaterfront(new FontLoader().parse(fontData)).getObjectByName('Vaillancourt Fountain');
const plaza=embarcaderoPlaza();art.updateMatrixWorld(true);plaza.updateMatrixWorld(true);
const down=new T.Vector3(0,-1,0);
const ground=(x,z,surfaces)=>new T.Raycaster(new T.Vector3(x,.8,z),down).intersectObjects(surfaces,true)[0]?.point.y;
test('the court-facing border stands seven inches above the brick and drops onto a distinct lower walk',()=>{
 const walls=art.getObjectsByProperty('name','Mitred fountain basin coping'),brick=plaza.getObjectByName('Halprin brick court'),pool=art.getObjectByName('Sunken fountain pool');
 for(const [x,z] of [[4.53907,-8.82526],[4.80508,-9.05811]]){
  const sample=(d,surfaces)=>ground(x+d*.06*.65865,z+d*.06*.75245,surfaces);
  const walk=sample(1.50,walls),lip=sample(.25,walls),outside=sample(-.55,[brick]);
  assert.ok((lip-outside)/.06>.15&&(lip-outside)/.06<.205);
  assert.ok((lip-walk)/.06>.4&&(lip-walk)/.06<.53);
  assert.ok((walk-sample(5,[pool]))/.06>.11&&(walk-sample(5,[pool]))/.06<.24);
 }
});
test('the stepping pads follow both screen runs and the three offset groups in the original coping plan',()=>{
 const pads=art.getObjectsByProperty('name','Concrete lily pad');
 assert.equal(pads.length,31);
 for(const [u,v] of [[466,764.5],[762.3,303.7],[882,275.2],[1150.2,260.6],[1498,324.4]]){
  const [x,z]=planPoint(u,v);assert.ok(pads.some(p=>Math.hypot(p.position.x-x,p.position.z-z)<.004));
 }
 const top=new T.Box3().setFromObject(pads[3],true).max.y,water=new T.Box3().setFromObject(art.getObjectByName('Sunken fountain pool'),true).max.y;
 assert.ok(Math.abs((top-water)/.06-.1524)<.01);
});
test('both open-riser stairs ascend at human scale from the rear walk to separate landings',()=>{
 const galleries=art.getObjectsByProperty('name','Fountain overlook');assert.equal(galleries.length,2);
 for(const g of galleries){
  const treads=g.getObjectsByProperty('name','Open steel stair tread');assert.equal(treads.length,16);
  const a=new T.Box3().setFromObject(treads[0],true),b=new T.Box3().setFromObject(treads.at(-1),true);
  assert.ok((b.max.y-a.max.y)/15/.06>.18&&(b.max.y-a.max.y)/15/.06<.21);
  assert.ok(Math.hypot(treads.at(-1).position.z-treads[0].position.z)/15/.06>.22);
 }
});
test('the EJ side mouth is horizontal and joins the in-plane brace above the floor',()=>{
 const brace=fountainCourses.find(c=>c.id==='EJ brace').path;
 const [a,b,c]=brace.slice(-3);assert.ok(a[1]<b[1]&&Math.abs(b[1]-c[1])<.00001);
 assert.ok(Math.abs(b[0]-c[0])>.18);
});
test('rear stair feet meet the plaza and the upper grates bear on their concrete screens',()=>{
 const brick=plaza.getObjectByName('Halprin brick court');
 const columns=art.getObjectsByProperty('name','Precast screen column');
 for(const g of art.getObjectsByProperty('name','Fountain overlook')){
  const low=g.getObjectByName('Lower overlook grate'),high=g.getObjectByName('Upper overlook grate');
  const sole=low.getWorldPosition(new T.Vector3());
  assert.ok(Math.abs(sole.y-ground(sole.x,sole.z,[brick]))<.003,'lower landing must touch assembled brick');
  const half=high.geometry.parameters.width/2;
  const bearing=high.localToWorld(new T.Vector3(Math.sign(high.position.x)*(half-.002),0,0));
  const support=ground(bearing.x,bearing.z,columns);
  assert.ok(Math.abs((bearing.y-.0025)-support)<.002,'upper landing must bear on a real screen wall');
 }
});
