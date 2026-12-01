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
