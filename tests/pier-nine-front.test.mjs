import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import fontData from '../app/harbor-font.json' with {type:'json'};
import {referenceArchitecture} from '../app/reference-architecture.ts';
import {mappedBuildings} from '../app/sf-map.ts';

const building=mappedBuildings.find(b=>b.id===25478417);
const {root}=referenceArchitecture(building,mappedBuildings,new FontLoader().parse(fontData));
root.updateMatrixWorld(true);
const south=[36.615,-1.441],dir=new THREE.Vector2(2.926,.062).normalize();
const point=(s,d,h)=>new THREE.Vector3(south[0]+.06*(s*dir.x-d*dir.y),.054+.06*h,south[1]+.06*(s*dir.y+d*dir.x));
const first=(s,d,h,direction)=>new THREE.Raycaster(point(s,d,h),direction).intersectObject(root,true)[0];
const down=new THREE.Vector3(0,-1,0),towardBay=new THREE.Vector3(-dir.y,0,dir.x);
const roof=(s,d)=>(first(s,d,25,down).point.y-.054)/.06;
const depth=(s,h)=>first(s,-3,h,towardBay).distance/.06-3;

test('Pier 9 street wings, monumental shoulders and crown follow the three B23 height bands',()=>{
 for(const station of [4,40])assert.ok(Math.abs(roof(station,.7)-7.95)<.22);
 for(const station of [13.7,30.7])assert.ok(Math.abs(roof(station,-.45)-11.65)<.22);
 assert.ok(Math.abs(roof(22.48,-.46)-14.02)<.25);
 assert.ok(Math.abs((new THREE.Box3().setFromObject(root,true).max.y-.054)/.06-20.52)<.3);
});
test('Pier 9 arch has a recessed center and solid spandrel, with forward plaster at both spring returns',()=>{
 assert.ok(depth(22.2,3)>.60&&depth(22.2,3)<.90);
 assert.ok(depth(22.2,8.45)>.60&&depth(22.2,8.45)<.90);
 assert.ok(depth(22.2,9.7)<-.70);
 for(const s of [17.62,26.78])assert.ok(depth(s,4.55)<-.95);
});
test('Pier 9 shed has continuous high center and lower outer roof between the former monitor bays',()=>{
 for(const d of [7,14,29,42,55])assert.ok(Math.abs(roof(22.2,d)-9.90)<.20);
 for(const d of [16,34,56])assert.ok(Math.abs(roof(9,d)-7.57)<.15);
});

test('the photographed office canopy covers only the south door and clears the approach',()=>{
 const office=9.912,northDoor=35.1884;
 for(const s of [office-.92,office,office+.92]){
  assert.ok(depth(s,2.94)<-1.1);
  assert.ok(depth(s,2.34)>-.17);
  assert.ok(depth(s,3.60)>-.17);
  const soffit=first(s,-.85,0,new THREE.Vector3(0,1,0));
  assert.ok(Math.abs(soffit.distance/.06-2.50)<.001);
 }
 assert.ok(depth(northDoor,2.94)>-.17);
 for(const label of ['LAW OFFICES','PIER 9']){
  const print=root.getObjectByName('Pier 9 canopy '+label);
  assert.ok(print);
  const bounds=new THREE.Box3().setFromObject(print,true);
  assert.ok(bounds.min.y>.054+.06*2.5&&bounds.max.y<.054+.06*3.45);
  assert.ok(bounds.min.x>point(office-1.08,-1.12,0).x&&bounds.max.x<point(office+1.08,-1.12,0).x);
 }
});

test('Pier 9 has divided steel lights, paired entrance leaves and a recessed rolling shutter above the dark gate',()=>{
 for(const [s,w] of [[2.242,1.77],[5.192,1.77],[41.65946,2.42664],[45.70387,2.42664]]){
  for(const f of [-.3,-.1,.1,.3]){
   assert.ok(depth(s+w*f,3.24)<depth(s+w*(f+.07),3.24)-.02);
  }
  assert.ok(depth(s,4.14)<depth(s,4.30)-.02);
 }
 for(const s of [9.912,35.1884]){
  assert.ok(depth(s,1.60)<depth(s+.35,1.60)-.04);
  assert.ok(depth(s+.35,.15)<depth(s+.35,1.60)-.04);
 }
 for(const s of [19,22.2,25.4]){
  assert.ok(depth(s,5.36)>.45&&depth(s,5.36)<.69);
  assert.ok(Math.abs(depth(s,3)-.73)<.005);
 }
});

test('coursed blades step forward of the continuous center recess on both monumental piers',()=>{
 for(const center of [22.2-8.55,22.2+8.55]){
  // Sample just inside each inner edge so the three south directory
  // plaques do not mask the masonry joints behind them.
  for(const offset of [-.23,.23]){
   const pitch=(10.32-1.69)/11;
   for(let i=0;i<11;i++){
    assert.ok(depth(center+offset,1.69+(i+.5)*pitch)<-1.065);
    if(i)assert.ok(depth(center+offset,1.69+i*pitch)>-1.035);
   }
  }
  assert.ok(Math.abs(depth(center,6.3)+1)<.005);
 }
});
