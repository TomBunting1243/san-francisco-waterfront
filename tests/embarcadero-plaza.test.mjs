import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import fontData from '../app/harbor-font.json' with {type:'json'};
import {embarcaderoPlaza} from '../app/embarcadero-plaza.ts';
import {createRememberedWaterfront,fountainPavingCut} from '../app/remembered-waterfront.ts';
import {screenRuns,planPoint} from '../app/vaillancourt-plan.ts';

const plaza=embarcaderoPlaza(),fountain=createRememberedWaterfront(new FontLoader().parse(fontData)).getObjectByName('Vaillancourt Fountain');
const stone=plaza.getObjectByName('Granite terraces, lawns and walks'),brick=plaza.getObjectByName('Halprin brick court');
const down=new THREE.Vector3(0,-1,0);
function hit(mesh,u,v){
  return new THREE.Raycaster(new THREE.Vector3(-8+u/80,3,-12+v/80),down).intersectObject(mesh,false)[0]?.point.y;
}
test('the lower brick terrace is one flush clay field with a cutout continuous with the sunken basin',()=>{
  assert.equal(brick.geometry.attributes.position.count%3,0);
  assert.ok(brick.geometry.attributes.position.count<1100);
  for(const [u,v] of [[741,241],[828,222],[875,264],[821,312],[953,174]]){
    assert.ok(hit(brick,u,v)>.12 && hit(brick,u,v)<.139);
    assert.ok(hit(brick,u,v)>hit(stone,u,v));
  }
  assert.equal(hit(brick,1055,297),undefined);
  assert.equal(hit(stone,1055,297),undefined);
  assert.equal(hit(brick,538,337),undefined);
  assert.ok(hit(stone,797,344)>hit(brick,797,344));
});
test('the allée terrace sits above four brick-facing treads and carries two planted rows',()=>{
  assert.ok(Math.abs(hit(stone,867,111)-.163)<.002);
  const n=plaza.getObjectByName('Surveyed plaza tree rows');
  assert.equal(n.children.length,30);
  const stems=n.children.filter(m=>m.position.y===.163);
  assert.ok(new Set(stems.map(m=>m.position.x+','+m.position.z)).size===16);
  const heights=[190,189,188,187,186,185,184,183,182,181,180,179,178,177,176,175].map(v=>hit(stone,770,v));
  assert.ok(new Set(heights.filter(h=>h>.13)).size>=3);
});
test('the original drawing registers at the three observed concrete screen ends; the coping closes at all corners',()=>{
  fountain.updateMatrixWorld(true);
  const target=[[1140,243],[1100,353],[967,362]];
  for(const [i,p] of [screenRuns[0][0],screenRuns[0][1],screenRuns[1][1]].entries()){
    const [x,z]=planPoint(...p),actual=fountain.localToWorld(new THREE.Vector3(x,0,z));
    assert.ok(Math.hypot(actual.x+8-target[i][0]/80,actual.z+12-target[i][1]/80)<.06);
  }
  const steps=fountain.getObjectsByProperty('name','Mitred fountain basin coping');
  assert.equal(steps.length,3);
  const inside=new THREE.Vector3(5.26,0,-8.22);
  for(const [x,z] of fountainPavingCut){
    const edge=new THREE.Vector3(x,0,z).lerp(inside,.008);
    const hits=new THREE.Raycaster(new THREE.Vector3(edge.x,1,edge.z),down).intersectObjects(steps);
    assert.ok(hits.length,'the joined coping covers each corner of the surveyed outline');
  }
  assert.equal(fountain.getObjectByName('Fountain spillways').userData.outlets.length,14);
});

test('La Chiffonnière has the 22-foot cut silhouette and two feet on its plinth',async()=>{
  const {laChiffonniere}=await import('../app/la-chiffonniere.ts');
  const figure=laChiffonniere(),sheet=figure.getObjectByName('Cut steel figure');
  const plinth=new THREE.Box3().setFromObject(figure.getObjectByName('Circular stone plinth'));
  const bounds=new THREE.Box3().setFromObject(sheet),size=bounds.getSize(new THREE.Vector3());
  assert.ok(Math.abs(size.y/.06-22*.3048)<.001);
  assert.ok(size.x>.20&&size.x<.22&&size.z>.065&&size.z<.085);
  assert.ok(Math.abs(bounds.min.y-plinth.max.y)<1e-6);
  const scale=size.y/(934-175);
  for(const side of [-1,1]){
    // Rays through both boots, the two shoulder extremes, head and top tab.
    const seen=(u,v)=>new THREE.Raycaster(new THREE.Vector3((415-u)*scale,(934-v)*scale+plinth.max.y,side),
      new THREE.Vector3(0,0,-side)).intersectObject(sheet,false).length>0;
    for(const [u,v] of [[379,913],[465,906],[246,476],[608,508],[421,370],[452,193]])assert.ok(seen(u,v));
    for(const [u,v] of [[422,910],[318,193],[486,197],[245,316],[610,558]])assert.ok(!seen(u,v));
  }
});

test('Osha terrace and the seven artist pitches share the surveyed upper paving above the bent brick-facing stair',async()=>{
  const {fourCenterDiningFloor}=await import('../app/four-center-retail.ts');
  const floor=(x,z)=>hit(stone,80*(x+8),80*(z+12));
  for(const [x,z] of [[.71,-9.87],[.69,-9.63],[.66,-9.39],[.63,-9.15],[.57,-8.91],[.42,-8.67],[.30,-8.43]]){
    const rise=(fourCenterDiningFloor-floor(x,z))/.06;
    assert.ok(rise>.25&&rise<.36,'patio-to-pitch fall at '+x+','+z+' was '+rise);
  }
  for(const [z,crest,toe] of [[-8.12,.40,.53],[-8.75,.60,.76],[-9.2,.86,1.10]]){
    const approach=Array.from({length:81},(_,i)=>{
      const x=crest+(toe-crest)*i/80;
      return Math.max(floor(x,z)??0,hit(brick,80*(x+8),80*(z+12))??0);
    });
    const drops=approach.slice(1).map((h,i)=>approach[i]-h).filter(d=>d>.003);
    assert.equal(drops.length,3,'three noses on the western return at '+z);
    for(const d of drops)assert.ok(d/.06>.08&&d/.06<.20,'riser height at '+z);
  }
});
