import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {bayReliefGround,bayReliefPosition,createBayRelief} from '../app/bay-relief.ts';
import {cinematicOrbit} from '../app/cinematic-camera.ts';
import {boundWaterfrontFocus,orbitOffset} from '../app/camera.ts';
import {isIsleHouse,addIsleHouse} from '../app/isle-house.ts';
import survey from '../public/data/bay-relief.json' with {type:'json'};

const relief=createBayRelief();
relief.root.updateMatrixWorld(true);
const islands=relief.root.getObjectByName('North Beach, Bernal Heights and island buildings');
const [x,z]=bayReliefPosition(-122.372201,37.818859),grade=bayReliefGround(x,z);
const at=m=>new T.Vector3(x,grade+.06*m,z);
const down=(u,v)=>new T.Raycaster(new T.Vector3(u,8,v),new T.Vector3(0,-1,0)).intersectObject(islands,true);

test('Isle House replaces the whole C2.4 block with a south tower and a lower north wing',()=>{
  const roofs=[[59.1,182.01,67.056],[59.7,183.3,67.056],[x,z,69.273],[62.2,182.4,16.1],[61,183,16.1]];
  for(const [u,v,m] of roofs){
    const hits=down(u,v);
    assert.ok(Math.abs((hits[0].point.y-grade)/.06-m)<.005,'roof height at '+[u,v]);
    assert.ok(hits.every(h=>Math.abs((h.point.y-grade)/.06-32)>1),'old extrusion removed');
    assert.equal(hits[0].object,down(x,z)[0].object);
    assert.equal(hits[0].object.geometry.attributes.surveyRoomGrid.getX(hits[0].face.a),0);
  }
});

test('the folded tower breaks the island skyline at the mapped King and Ferry bearings',()=>{
  const roof=down(59.1,182.01)[0].point;
  for(const [u,v,azimuth,desktop,portrait] of [[-90.844,-32.6,18.86,9.18,5.13],[-.7,-.45,35.64,12.2,6.84]]){
    assert.deepEqual(boundWaterfrontFocus(u,v),{x:u,z:v});
    const dx=x-u,dz=z-v;
    const east=-.03552029735*dx+.04836012986*dz,north=.04836012986*dx+.03552029735*dz;
    assert.ok(Math.abs(Math.atan2(east,north)*180/Math.PI-azimuth)<.01);
    for(const [w,h,height] of [[1280,720,desktop],[390,844,portrait]]){
      const lens=cinematicOrbit('bridge-to-city',1,w,h);
      const camera=new T.PerspectiveCamera(20,w/h,.35,1800);
      orbitOffset(lens,Math.atan2(-dx,-dz),0,camera.position);
      camera.position.add(new T.Vector3(u,lens.target[1],v));camera.lookAt(u,lens.target[1],v);
      camera.setFocalLength(lens.focalLength);camera.setViewOffset(w,h,-lens.shiftX,-lens.shiftY,w,h);
      camera.updateMatrixWorld();
      const ndc=roof.clone().project(camera);
      assert.ok(Math.abs(ndc.x)<1&&Math.abs(ndc.y)<1&&Math.abs(ndc.z)<1);
      const bottom=roof.clone().setY(grade).project(camera);
      assert.ok(Math.abs((ndc.y-bottom.y)*h/2-height)<.08);
      const ray=new T.Raycaster(camera.position,at(65).sub(camera.position).normalize());
      const first=ray.intersectObject(relief.root,true)[0];
      assert.equal(first.object.parent,islands);
      assert.ok(first.point.distanceTo(at(65))<2,'hits C2.4, not the eastern hills');
    }
  }
});

test('only the glazing joins the regional occupancy field and the replacement fits one existing batch',()=>{
  const matches=survey.buildings.filter(([,p])=>isIsleHouse(...p[0]));
  assert.equal(matches.length,1);
  let corners=0,lit=0;
  const levels=new Set();
  addIsleHouse({
    vertex(){corners++;},
    wallVertex(u,y,v,color,bay,floor){
      assert.ok(bay>=0&&bay<255&&floor>=0&&floor<=16);
      assert.ok(y>=grade&&y<=at(67.056).y);
      corners++;lit++;levels.add(floor);
    },
  },matches[0][1],grade,bayReliefPosition);
  assert.deepEqual([...levels].sort((a,b)=>a-b),[0,1,4,16]);
  assert.ok(lit>0&&lit<corners*.60);
  const batch=down(x,z)[0].object;
  const bytes=Object.values(batch.geometry.attributes).reduce((n,a)=>n+a.array.BYTES_PER_ELEMENT*a.itemSize,0);
  assert.ok(corners/3<=480&&bytes*corners<55000);
  assert.equal(batch.geometry.groups.length,0);
  assert.equal(batch.material.emissive.getHex(),0);
  const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
  batch.material.onBeforeCompile(shader,{});
  assert.ok(shader.fragmentShader.includes('surveyRoomLight(surveyUV'));
  relief.update(0,1,.54,undefined,90,.30);
  assert.equal(shader.uniforms.surveyRoomShare.value,.30);
  assert.ok(shader.uniforms.reliefVisibilityFalloff.value>0);
  relief.update(0,0,.74,undefined,465,0);
  assert.equal(shader.uniforms.surveyRoomShare.value,0);
});
