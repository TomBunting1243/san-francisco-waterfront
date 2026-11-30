import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {fremontDestination} from '../app/fremont-plaza-coach.ts';
import {createPromenadeTransit} from '../app/promenade-transit.ts';
import {plazaPlan} from '../app/fremont-station-frame.ts';
import {addSurveyBlocks} from '../app/survey-blocks.ts';

test('the representative Bay D headsign follows daytime and owl service within the GTFS edition',()=>{
  for(const date of ['2026-08-29','2026-11-29','2027-01-15']){
    for(const m of [0,179,301,1200,23*60+59])assert.equal(fremontDestination(date,m),'48TH AVE');
    for(const m of [360,720,1199])assert.equal(fremontDestination(date,m),'V.A. HOSPITAL');
  }
  assert.equal(fremontDestination(undefined,720),undefined);
  for(const date of ['2026-08-28','2027-01-16'])assert.equal(fremontDestination(date,720),'38 GEARY');
});

test('the Route 38 opens onto D, clears the crossing on departure and serves its next stop on Fremont',()=>{
  const city=createPromenadeTransit(),r=city.poses.getObjectByName('38 Geary at Transit Center Bay D');
  const front=r.getObjectByName('38 Geary motorcoach'),rear=r.getObjectByName('38 Geary articulated trailer');
  const firstDoor=front.getObjectsByProperty('name','Coach folding door leaf')[0].parent;
  const surfaces=[];
  addSurveyBlocks(g=>{const m=new T.Mesh(g);surfaces.push(m);return m;});
  const sample=(o,x,z,h=0)=>o.localToWorld(new T.Vector3(x,h,z));
  const ground=p=>new T.Raycaster(p.clone().setY(.05),new T.Vector3(0,-1,0),0,.028).intersectObjects(surfaces)[0]?.point.y;
  const at=t=>{city.update(t,720,false,'2026-11-29');city.poses.updateMatrixWorld(true);};
  assert.equal(r.visible,false);assert.equal(city.fremontCoachAge,undefined);
  const remote=new T.PerspectiveCamera();
  remote.position.set(0,2,0);
  for(const t of [-300,-2])city.update(t,720,false,'2026-11-29',undefined,undefined,undefined,undefined,t,false,remote);
  assert.ok(plazaPlan([r.position.x,r.position.z])[0]>48,'coach remains staged until the visitor approaches');
  assert.equal(city.fremontCoachAge,undefined);
  let last=Infinity;
  for(const t of [0,4,8,11,12,14,29,90]){
    at(t);assert.equal(r.visible,true);assert.equal(city.fremontCoachAge,t);
    const nose=sample(front,6.14,0),[s]=plazaPlan([nose.x,nose.z]);
    if(t<12)assert.ok(s<last);
    else assert.ok(Math.abs(s-last)<.0001);
    last=s;assert.ok(s>22.8,'nose clears far edge of s=17–19.8 marked crossing');
    for(const p of [sample(front,3.69,-1.24),sample(front,-3.59,1.24),sample(rear,-2.24,1.24)]){
      assert.ok(Math.abs(ground(p)-.031)<.00001,'wheel meets running surface');
    }
    if(t<=12)assert.equal(Math.abs(firstDoor.rotation.y),0);
    if(t>=14){
      assert.ok(Math.abs(firstDoor.rotation.y)>1.4);
      for(const [body,x] of [[front,4.59],[front,-1.93],[rear,-4.265]]){
        assert.ok(Math.abs(ground(sample(body,x,1.35))-.031)<.00001);
        assert.ok(Math.abs(ground(sample(body,x,1.64))-.040)<.00001,'door faces raised platform');
      }
    }
  }
  assert.equal(r.getObjectByName('V.A. HOSPITAL').visible,true);
  city.update(91,22*60+30,false,'2026-11-29');
  assert.equal(r.getObjectByName('48TH AVE').visible,true);
  assert.equal(r.getObjectByName('V.A. HOSPITAL').visible,false);
  at(140);assert.equal(Math.abs(firstDoor.rotation.y),0);
  for(let t=142;t<223;t+=.37){
    at(t);
    for(const p of [sample(front,3.69,-1.24),sample(front,-3.59,1.24),sample(rear,-2.24,1.24)]){
      const y=ground(p);
      assert.ok(y!==undefined&&Math.abs(y-p.y)<.005,'outbound wheel support at '+[t,p.x,p.z,y]);
    }
  }
  at(250);const atMarket=r.position.clone();
  assert.ok(plazaPlan([atMarket.x,atMarket.z])[1]<-270);
  assert.ok(Math.abs(firstDoor.rotation.y)>1.4);
  // With the second stop on camera the coach must remain there. Once both
  // endpoints leave the frame, the next scene call can use the same batch.
  const camera=new T.PerspectiveCamera(35,1,.03,200);
  const see=target=>{camera.position.copy(atMarket).add(new T.Vector3(0,2,3));camera.lookAt(target);camera.updateMatrixWorld();};
  const view=t=>city.update(t,720,false,'2026-11-29',undefined,undefined,undefined,undefined,t,false,camera);
  see(atMarket);view(400);assert.deepEqual(r.position.toArray(),atMarket.toArray());
  see(camera.position.clone().add(new T.Vector3(0,1,0)));view(401);
  assert.ok(plazaPlan([r.position.x,r.position.z])[0]>48);
  assert.equal(city.fremontCoachAge,undefined);
  city.update(402,720,false,'2027-01-16');assert.equal(r.visible,true);
  assert.equal(r.getObjectByName('V.A. HOSPITAL').visible,false);
  assert.equal(r.getObjectByName('48TH AVE').visible,false);
  assert.equal(city.root.children.length,1);assert.equal(city.root.children[0].isBatchedMesh,true);
});

test('only Route 38 lamp lenses and display letters receive the coach night emission tags',()=>{
  const scene=createPromenadeTransit(),batch=scene.batch;
  const mask=batch.geometry.attributes.cableLight;
  const source=[...new Set(scene.poses.getObjectsByProperty('isMesh',true).map(m=>m.geometry))];
  const coach=scene.poses.getObjectByName('38 Geary at Transit Center Bay D');
  const route=coach.getObjectByName('38 Geary route displays').geometry;
  const rear=coach.getObjectByName('Articulated coach trailing body').geometry;
  const branches=['V.A. HOSPITAL','48TH AVE'].map(n=>coach.getObjectByName(n).geometry);
  const counts={6:0,7:0,8:0,9:0};
  for(const [id,g] of source.entries()){
    const range=batch.getGeometryRangeAt(id),p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=Math.abs(p.getZ(i));
      let expected=0;
      if(branches.includes(g))expected=8;
      if(g===route){
        if(y<1.1){assert.ok(x>6.06&&x<6.10&&z>.80&&z<1.10);expected=6;}
        else if(y>2.85&&x<6.10){assert.ok(x>6.05&&z>.95&&z<1.08);expected=7;}
        else expected=8;
      }
      if(g===rear&&x< -6.04&&y>.83&&y<1.05&&z>.87&&z<1.05)expected=9;
      const tag=mask.getX(range.vertexStart+i);
      assert.equal(tag>5?tag:0,expected);
      if(expected)counts[expected]++;
    }
  }
  assert.deepEqual([counts[6],counts[7],counts[9]],[48,48,48]);
  assert.ok(counts[8]>100);
  const shader={vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader,uniforms:{}};
  batch.material.onBeforeCompile(shader,{});
  assert.ok(shader.fragmentShader.includes('totalEmissiveRadiance+=coachLamp*cableDusk;'));
  assert.equal(shader.uniforms.cableDusk.value,0);
  scene.setNight(.85);assert.equal(shader.uniforms.cableDusk.value,.85);
  assert.equal(scene.root.children.length,1);assert.deepEqual(scene.root.getObjectsByProperty('isLight',true),[]);
});
