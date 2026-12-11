import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import font from '../app/harbor-font.json' with {type:'json'};
import {createSouthBeach} from '../app/south-beach.ts';
import {secondGatePoint as p} from '../app/second-street-gate.ts';

const park=createSouthBeach(new FontLoader().parse(font)).root.getObjectByName('Oracle Park');
park.updateMatrixWorld(true);
function hits(a,b){
  const from=new THREE.Vector3(...a),dir=new THREE.Vector3(...b).sub(from);
  return new THREE.Raycaster(from,dir.clone().normalize(),0,dir.length()).intersectObject(park,true);
}
test('the mapped entrance opens through the generic bands to the recessed grille',()=>{
  for(const u of [-.053,.048])
    assert.equal(hits(p(u,-.25,.12),p(u,.31,.12)).length,0);
  for(const [u,v] of [[-.28,.139],[.28,.139],[-.13,.251],[.13,.251],[0,.251]]){
    const first=hits(p(u,-.25,.12),p(u,.31,.12))[0];
    assert.equal(first?.object.name,'Second Street Gate');
    assert.ok(first.point.distanceTo(new THREE.Vector3(...p(u,v,.12)))<1e-5);
  }
});
test('the bed bears both jambs and stays open at the gate and Perry plan positions',()=>{
  for(const u of [-.13,0,.13]){
    for(const v of [-.015,.05,.138,.248]){
      const first=hits(p(u,v,.14),p(u,v,-.04))[0];
      assert.equal(first?.object.name,'Second Street Gate');
      assert.ok(Math.abs(first.point.y-.031)<1e-6);
    }
  }
  // Perry stands on the roadway-side paving outside the added threshold.
  assert.equal(hits([-98.136148,2,-45.560428],[-98.136148,.032,-45.560428]).length,0);
});

test('the two threshold courses and plinth cap preserve the original sill and clear opening',()=>{
  function color(hit){
    return new THREE.Color().fromBufferAttribute(hit.object.geometry.attributes.color,hit.face.a).getHexString();
  }
  for(const u of [-.18,-.071,.027,.16]){
    for(const [v,tint] of [[.09,'c4bdac'],[.121,'a36d5c'],[.131,'d0c7b4'],[.141,'985f50'],[.17,'c4bdac']]){
      const floor=hits(p(u,v,.06),p(u,v,.02)).filter(h=>h.face.normal.y>.99);
      assert.equal(floor.length,1);
      assert.ok(Math.abs(floor[0].point.y-.031)<1e-6);
      assert.equal(color(floor[0]),tint);
    }
  }
  for(const u of [-.27,.27])for(const [y,tint] of [[.085,'cbbfa8'],[.092,'654f48'],[.102,'ac7661']]){
    const hit=hits(p(u,-.25,y),p(u,.21,y))[0];
    assert.equal(color(hit),tint);
    assert.ok(hit.point.distanceTo(new THREE.Vector3(...p(u,.139,y)))<1e-5);
  }
});

test('Second and King crossing sits on the street and leaves the worn gaps, rail and curb clear',async()=>{
  const {createSecondKingCrossing}=await import('../app/second-king-crossing.ts');
  const {addSurveyBlocks}=await import('../app/survey-blocks.ts');
  const {createNJudahSurface}=await import('../app/n-judah-surface.ts');
  const group=new THREE.Group(),paint=createSecondKingCrossing();
  addSurveyBlocks((geometry,color,x,y,z)=>{
    const mesh=new THREE.Mesh(geometry);
    mesh.position.set(x,y,z);
    group.add(mesh);
    return mesh;
  });
  const tracks=createNJudahSurface();
  group.add(tracks);group.updateMatrixWorld(true);
  assert.equal(paint.geometry.userData.roadPaint,'SoMa approaches');
  assert.equal(paint.userData.roadExposure,1);
  const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0),0,.25);
  const points=paint.geometry.attributes.position;
  assert.equal(points.count,56);
  for(let i=0;i<points.count;i+=4){
    const a=new THREE.Vector3().fromBufferAttribute(points,i);
    const b=new THREE.Vector3().fromBufferAttribute(points,i+1);
    const c=new THREE.Vector3().fromBufferAttribute(points,i+3);
    for(const s of [0,.5,1])for(const t of [0,.5,1]){
      const sample=a.clone().lerp(b,s).addScaledVector(c.clone().sub(a),t);
      ray.ray.origin.set(sample.x,.21,sample.z);
      const hit=ray.intersectObject(group,true)[0];
      assert.equal(hit.object.name,'Surveyed streets and buildings -9,-4');
      assert.equal(new THREE.Color().fromBufferAttribute(hit.object.geometry.attributes.color,hit.face.a).getHexString(),'899692');
      assert.ok(Math.abs(hit.point.y-sample.y)<1e-7);
      if(s===.5&&t===.5)assert.ok(ray.intersectObject(paint)[0]?.face.normal.y>.99);
    }
  }
  // Independent picks from City 2024 tile 20/167803/405278.
  for(const [x,z,marked] of [[-97.286891,-44.577876,true],[-97.469979,-44.549870,true],[-97.564756,-44.540437,true],
    [-97.342925,-44.447766,true],
    [-97.372529,-44.574905,false],[-97.509566,-44.543815,false],[-97.323939,-44.670959,false]]){
    ray.ray.origin.set(x,.21,z);
    assert.equal(ray.intersectObject(paint).length>0,marked,'marking at '+[x,z]);
  }
});
