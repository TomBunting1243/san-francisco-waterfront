import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import fontData from '../app/harbor-font.json' with {type:'json'};
import {referenceArchitecture} from '../app/reference-architecture.ts';
import {mappedBuildings,footprintGeometry} from '../app/sf-map.ts';

const b=mappedBuildings.find(v=>v.id===91913152);
const {root}=referenceArchitecture(b,mappedBuildings,new FontLoader().parse(fontData));
root.add(new T.Mesh(footprintGeometry(b.p,b.h),new T.MeshBasicMaterial()));
root.updateMatrixWorld(true);
const wall=x=>-1.045+(x-55.694)*.046/8.755;
function first(x,y,above=false){
 const p=new T.Vector3(x,above?1.5:y,wall(x)-(above?.06:.6));
 return new T.Raycaster(p,above?new T.Vector3(0,-1,0):new T.Vector3(0,0,1),0,above?2:.8).intersectObject(root,true)[0];
}
test('both surveyed axes have gabled pavilions with recessed closures and masonry jambs',()=>{
 for(const x of [56.93,62.92]){
  const peak=first(x,0,true);assert.ok(peak&&peak.point.y>.79&&peak.point.y<.83);
  for(const sign of [-1,1]){
   const shoulder=first(x+sign*.51,0,true);assert.ok(shoulder&&shoulder.point.y>.65&&shoulder.point.y<.7);
   const jamb=first(x+sign*.30,.20),door=first(x,.20);
   assert.ok(jamb&&door&&door.distance-jamb.distance>.05);
   assert.equal(door.object.material.color.getHexString(),x===56.93?'52605f':'37413f');
  }
 }
});
test('the former center portal is a low continuous connector',()=>{
 assert.ok(first(60.0715,.42));
 const roof=new T.Raycaster(new T.Vector3(60.07,1.6,-.55),new T.Vector3(0,-1,0)).intersectObject(root,true)[0];
 assert.ok(Math.abs(roof.point.y-b.h)<1e-6);
 assert.ok(!first(60.0715,.72));
});

test('both shafts have physical course joints and only Pier 23 has the lower framed entry',()=>{
 const tint=(x,y)=>first(x,y).object.material.color.getHexString();
 for(const axis of [56.93,62.92]){
   const x=axis+.51+.06;
   const bed=first(x,.087+4*(.611-.087)/8);
   const block=first(x,.087+4.5*(.611-.087)/8);
   assert.ok(bed.distance-block.distance>.01,'masonry joint recessed behind the block face');
 }
 assert.equal(tint(62.92,.29),'535751');
 assert.equal(tint(62.92,.214),'696d63');
 assert.equal(tint(62.92,.080),'60685f');
 const crossing=first(62.92+.075,.080),upright=first(62.92+.075,.12);
 assert.ok(upright.distance-crossing.distance>.003,'crossbar projects in front of the uprights');
 assert.equal(tint(56.93,.29),'52605f');
});
