import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from 'three';
import {bayReliefGround,bayReliefPosition,createBayRelief} from '../app/bay-relief.ts';
import {waterSurface} from '../app/water-surface.ts';

const relief=createBayRelief();
relief.root.updateMatrixWorld(true);
const gate=relief.root.getObjectByName('Golden Gate at the strait');
const mesh=gate.getObjectByName('Golden Gate suspension silhouette');
const sea=waterSurface.level;
const at=(s,e,h)=>gate.localToWorld(new T.Vector3(-e,h,s));
const down=(s,e)=>new T.Raycaster(at(s,e,250),new T.Vector3(0,-1,0))
  .intersectObject(mesh).map(hit=>(hit.point.y-sea)/.06);

test('the Golden Gate tower axes follow the B23 leg pairs in the right bridge window',()=>{
  const c=new T.PerspectiveCamera(T.MathUtils.radToDeg(2*Math.atan(1/2.909519646)),1.6,.013,1800);
  c.position.set(-20.30026414,4.3863,134.08808252);
  c.quaternion.set(.057812877,-.389439262,.024501442,.91890936);
  c.updateMatrixWorld();
  // Orthophoto tile offsets (86,-486) and (-163,-3193) at z17, 20943/50645.
  for(const [s,lon,lat,az,u,v] of [
    [0,-122.47787118,37.81401352,276.094,638.44,593.96],
    [1280,-122.47920692,37.82548467,283.443,807.60,594.67],
  ]){
    const [x,z]=bayReliefPosition(lon,lat),p=at(s,0,227);
    assert.ok(Math.hypot(p.x-x,p.z-z)<.06*3,'within 3 m of the observed tower at '+s);
    for(const east of [-12,12])assert.ok(Math.abs(down(s,east)[0]-227)<.4);
    const d=p.clone().sub(c.position),east=-.03552029735*d.x+.04836012986*d.z,north=.04836012986*d.x+.03552029735*d.z;
    assert.ok(Math.abs(360+Math.atan2(east,north)*180/Math.PI-az)<.005);
    const q=p.clone().project(c);
    assert.ok(Math.abs(q.z)<1&&Math.abs(720*(1+q.x)-u)<.1&&Math.abs(450*(1-q.y)-v)<.1);
  }
});

test('the suspended roadway and both curving approaches meet the measured deck profile',()=>{
  // B23 class 17 medians. Approach bends use east offsets from the tower axis.
  for(const [s,e,m] of [
    [-660,48,57.2],[-640,41,57.7],[-600,24,58.9],[-560,11,60.2],[-500,1,62.3],[-400,0,64.9],
    [-343,0,66.64],[-195,0,70.47],[-100,0,72.85],[128,0,77.24],[256,0,79.07],
    [384,0,80.5],[512,0,81.37],[640,0,81.66],[768,0,81.52],[896,0,80.73],
    [1024,0,79.41],[1152,0,77.49],[1380,0,73.06],[1480,0,70.54],[1623,0,66.85],
    [1660,0,65.9],[1720,0,66.8],[1800,0,68.3],[1860,0,69.5],[1920,-10,70.7],[2000,-33,72.6],[2039,-45,73.6],
  ]){
    assert.ok(Math.abs(down(s,e)[0]-m)<.45,'deck height at '+s);
  }
  for(const [s,e] of [[-661,49],[2036,-44]]){
    const p=at(s,e,0),floor=(bayReliefGround(p.x,p.z)-sea)/.06;
    const up=new T.Raycaster(at(s,e,-20),new T.Vector3(0,1,0)).intersectObject(mesh);
    assert.ok(up.length&&(up[0].point.y-sea)/.06<floor,'embedded return at '+s);
  }
});

test('the Fort Point arch admits a view above the masonry and below the ribs',()=>{
  const across=h=>new T.Raycaster(at(-396,110,h),at(-396,0,h).sub(at(-396,110,h)).normalize(),0,12)
    .intersectObject(mesh);
  assert.ok(across(15).length);
  assert.equal(across(32).length,0);
  assert.ok(across(49).length);
  assert.ok(across(62).length);
});

test('the Golden Gate uses one packed opaque draw and the existing visibility falloff',()=>{
  const {geometry:g,material:m}=mesh;
  assert.equal(gate.children.length,1);
  assert.equal(g.groups.length,0);
  assert.equal(m.vertexColors,true);
  assert.equal(m.transparent,false);
  assert.equal(m.emissive.getHex(),0);
  assert.equal(g.attributes.normal.normalized,true);
  assert.equal(g.attributes.color.normalized,true);
  assert.ok(g.index.count/3<=2700);
  assert.ok(Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,g.index.array.byteLength)<115000);
  const normal=new T.Vector3();
  for(let i=0;i<g.attributes.normal.count;i++)assert.ok(normal.fromBufferAttribute(g.attributes.normal,i).length()>.99);
  const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
  m.onBeforeCompile(shader,{});
  relief.update(32,1,.65,undefined,120,.3);
  assert.ok(shader.uniforms.reliefVisibilityFalloff.value>0);
  assert.ok(shader.fragmentShader.includes('reliefHorizon'));
});
