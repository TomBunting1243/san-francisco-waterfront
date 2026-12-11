import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {createUrbanContext} from '../app/urban-context.ts';
import {moveWalk,readWalkGround} from '../app/waterfront-walk.ts';

// Native City 2024 registration. Survey Z 3.47 at the center approach
// corresponds to packed ground Y .100. s runs north, t toward the bay.
function xyz(s,h,t){
  return new T.Vector3(100.34056294+s*.054606921+t*.023069058,
    .100+(h-3.47)*.06,-7.97777943-s*.023078168+t*.054606043);
}
const city=createUrbanContext(),camera=new T.PerspectiveCamera(52,1.6,.013,150);
camera.position.set(103,7,-10);camera.lookAt(103,.4,-8);camera.updateMatrixWorld();
assert.ok(city.prepareOrbitView(camera,Infinity));
const down=new T.Vector3(0,-1,0),bay=xyz(0,0,1).sub(xyz(0,0,0)).normalize();
function hit(s,h,t,dir=down){
  return new T.Raycaster(xyz(s,h,t),dir,0,3).intersectObjects(city.children)[0];
}
function roof(s,t){
  const surface=hit(s,33,t);
  return surface ? (surface.point.y-.100)/.06+3.47 : -Infinity;
}

test('Pier 35 pediment returns to the low roof behind it, with separate shoulders and flagstaff',()=>{
  for(const [s,t,z] of [[26,11,17.49],[26,13,17.45],[29,13,17.46],[30,11,17.41],[33,11,18.50],[36.8,11,20.04],
    [36.8,12.75,14.71],[40,11,19.59],[44,11,17.95],[48,11,17.45],
    [14,11,14.27],[22,11,14.24],[64,13,14.40],[64,17,15.50],[80,17,15.55]]){
    assert.ok(Math.abs(roof(s,t)-z)<.18,`s=${s} t=${t}, expected ${z}, saw ${roof(s,t)}`);
  }
  assert.ok(Math.abs(roof(37.92,11.23)-29.25)<.06);
  for(const t of [14,16,18,20,22]){
    assert.ok(roof(86.6,t)>12);
    assert.ok(roof(88,t)<10,'North Point return leaves the five apron controls unroofed');
  }
});

test('the rectangular cruise entrance is separate from the arched gate and both have depth',()=>{
  function front(s,h){
    const face=hit(s,h,6,bay);
    assert.ok(face);
    assert.ok(face.uv.x<0,'no apartment shader on public signage or solid doors');
    return 6+face.distance/.05928;
  }
  const jamb=front(8,6.4),band=front(3.6,6.39);
  assert.ok(jamb>9.95&&jamb<10.4);
  assert.ok(front(3.6,5.3)>band+.16);
  assert.ok(front(3.6,9)>band+.16);
  assert.ok(front(37.92,6)<front(37,6)-.1,'center steel beam');
  assert.ok(front(37,6)>front(31,6)+.5,'recessed steel leaves');
  assert.ok(front(37.92,15.65)<front(37.92,13.8)-.6,'arched head');
});

test('only the recessed office panes carry room coordinates, leaving both inscriptions legible',()=>{
  // As viewed from the road. Probe the backing and the raised letter faces
  // separately so a filled-in transom or a reversed inscription fails.
  for(const [s,y,width] of [[3.6,6.39,4.35],[37.92,17.30,5.13]]){
    const depths=[];
    for(let i=0;i<=80;i++){
      const x=s+width*(i/80-.5);
      const face=hit(x,y,6,bay);
      assert.ok(face.uv.x<0);
      depths.push(face.distance/.05928-(s<5?.02538:.028)*x);
    }
    const spread=Math.max(...depths)-Math.min(...depths);
    assert.ok(spread>.03 && spread<.06,'glyphs over the sign field');
  }
  for(const h of [5.54,11.31]){
    const pane=hit(10.65,h,6,bay);
    assert.ok(pane.uv.x>=0&&pane.uv.y>=0);
  }
});

test('the arrival path remains supported and clear at the two doors and the North Point approach',async()=>{
  const ground=await readWalkGround();
  for(const s of [3.6,12,25,37.92,49,60,71,83]){
    const t=s===3.6?4:6;
    const {x,z}=xyz(s,0,t),y=ground(x,z);
    assert.ok(Number.isFinite(y),`Walk at s=${s}`);
    const h=(y-.10)/.06+3.47+1.65;
    const wall=hit(s,h,t,bay);
    assert.ok(wall&&wall.distance>.17&&wall.distance<.50);
  }
});

test('the Walk parallel to the doors remains continuous in both directions',async()=>{
  const ground=await readWalkGround();
  const yaw=Math.atan2(-.054606921,.023078168);
  for(const [start,direction] of [[12,1],[76,-1]]){
    const {x,z}=xyz(start,0,6);
    let foot={x,y:ground(x,z),z};
    assert.ok(Number.isFinite(foot.y));
    for(let i=0;i<410;i++)foot=moveWalk(ground,foot,yaw,direction,0,.1);
    assert.ok(Math.abs(Math.hypot(foot.x-x,foot.z-z)-410*.1*1.55*.06)<1e-6);
  }
});

test('Bay shelter name faces the platform and its bracing clears the existing beam underside',async()=>{
  const {addBayStopShelter}=await import('../app/bay-stop-shelter.ts');
  const meshes=[];
  addBayStopShelter((g,color)=>{
    const m=new T.Mesh(g,new T.MeshBasicMaterial({color}));
    meshes.push(m);
    return m;
  });
  const origin=xyz(20.45,0,-14.3);
  origin.y=.2712616;
  function sample(s,rise){
    const point=xyz(s,0,-14.3);point.y=origin.y+rise;
    return new T.Raycaster(point,bay,0,.03).intersectObjects(meshes)[0];
  }
  let text=0;
  for(let i=0;i<=120;i++){
    const s=19.5+i*.0158;
    assert.equal(sample(s,.13),undefined);
    const hit=sample(s,.138);
    assert.ok(hit);
    if(hit.distance<.0144)text++;
  }
  assert.ok(text>10 && text<95,'separate glyphs over the beam');
  assert.ok(sample(19.95,.168));
  assert.ok(sample(20.45,.168));
  assert.ok(!sample(20.7,.168));
});
