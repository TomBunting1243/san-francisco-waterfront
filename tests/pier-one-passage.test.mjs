import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import fontData from '../app/harbor-font.json' with {type:'json'};
import {waterfrontLandmark} from '../app/waterfront-landmarks.ts';
import {mappedBuildings} from '../app/sf-map.ts';
import {createLandscape} from '../app/landscape.ts';

const world=createLandscape();world.root.updateMatrixWorld(true);
const scene=[...world.architectureChunks,world.relief.root],axis=13.72;
function ray(x,y,z,dx,dy,dz){
 const direction=new T.Vector3(dx,dy,dz).normalize();
 const hit=new T.Raycaster(new T.Vector3(x,y,z),direction,0,1.35).intersectObjects(scene,true)[0];
 assert.ok(hit,'expected a first surface');return hit.point;
}
const front=(x,y)=>ray(x,y,-2.30,0,0,1).z;
test('the north mouth has a real soffit, an angled masonry return, and inset wall glazing',()=>{
 const soffit=ray(axis,.20,-1.868,0,1,0),shoulder=ray(axis+.144,.20,-1.868,0,1,0);
 assert.ok(soffit.y>.325&&soffit.y<.332);
 assert.ok(soffit.y-shoulder.y>.017&&soffit.y-shoulder.y<.031);
 const inner=ray(axis,.18,-1.69,1,0,0),outer=ray(axis,.18,-1.855,1,0,0);
 assert.ok(outer.x-inner.x>.013&&outer.x-inner.x<.025);
 const northGlass=front(axis+.083,.18),back=front(axis,.18);
 assert.ok(northGlass> -1.69&&northGlass< -1.61&&back-northGlass>.008);
 assert.ok(front(axis,.292)< -1.83,'separate iron at the head');
});
test('four upper lights occupy the wall above the segmental opening',()=>{
 for(const offset of [-.1215,-.0405,.0405,.1215]){
  assert.ok(front(axis+offset,.444)> -1.865,'glass behind the front wall');
 }
 for(const offset of [-.081,0,.081])assert.ok(front(axis+offset,.444)< -1.875,'opaque pier between lights');
 const building=mappedBuildings.find(b=>b.name==='Pier 1');
 const {windows}=waterfrontLandmark(building,new FontLoader().parse(fontData));
 const north=windows.filter(p=>p.x>13.39&&p.x<13.98&&p.z< -1.80);
 assert.equal(north.length,2);
 for(const p of north)assert.ok(p.y>.40&&p.h<.12,'only the upper glazing participates in city occupancy');
});
test('the footprint cut preserves threshold support, the central arch, and the north joint',()=>{
 for(const x of [axis-.125,axis,axis+.125]){
  for(const z of [-1.89,-1.876,-1.858,-1.845,-1.825,-1.81,-1.70]){
   const h=ray(x,.12,z,0,-1,0).y;assert.ok(h>.028&&h<.063,`supported near field at ${x},${z}: ${h}`);
  }
 }
 assert.ok(front(12.10,.26)< -1.905,'central pavilion remains intact');
 assert.ok(front(13.98,.26)< -1.90,'solid end pier at the mapped north joint');
});

test('the rail mouth joins the surveyed curb-side approach to the pier deck without a transverse ledge',()=>{
 for(const x of [axis-.145,axis,axis+.145]){
  let previous=ray(x,.13,-2.25,0,-1,0).y;
  for(let i=1;i<=90;i++){
   const z=-2.25+i*.005,h=ray(x,.13,z,0,-1,0).y;
   // Isolate the passage join from the public curb ramp farther streetward.
   if(z> -2.09)assert.ok(Math.abs(h-previous)<.0016,`ledge at ${x},${z}: ${previous} to ${h}`);
   previous=h;
  }
  assert.ok(Math.abs(previous-.060)<.0001);
 }
 for(const x of [13.385,14.045])assert.ok(Math.abs(ray(x,.13,-2.02,0,-1,0).y-.031)<.0001);
});
