import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {addFremontMarkings} from '../app/fremont-markings.ts';
import {addSurveyBlocks} from '../app/survey-blocks.ts';
import {buildApproachRoad,fremontExitDistance,fremontFork,fremontLandingSeam,westboundExitPose} from '../app/approach-road.ts';
import {bayReliefPosition} from '../app/bay-relief.ts';
import {cityDrivePoint} from '../app/bridge-city-drive.ts';
import {collectFerryWalkPools} from '../app/ferry-walk-lights.ts';
import {createStreetField} from '../app/street-illumination.ts';
import {roadPaintLift} from '../app/bridge-deck.ts';

function makeWorld(build){
  const root=new THREE.Group(),material=new THREE.MeshBasicMaterial();
  const mesh=(geometry,color,x,y,z,parent=root)=>{
    const part=new THREE.Mesh(geometry,material);part.position.set(x,y,z);parent.add(part);return part;
  };
  build(mesh,root);root.updateMatrixWorld(true);return root;
}
function registered(u,v){
  const lon=(167788+(60+u)/512)/1048576*360-180;
  const lat=Math.atan(Math.sinh(Math.PI*(1-2*(405246+(v-52)/512)/1048576)))*180/Math.PI;
  return bayReliefPosition(lon,lat);
}
function downward(parts,x,z){
  return new THREE.Raycaster(new THREE.Vector3(x,.4,z),new THREE.Vector3(0,-1,0),0,.41)
    .intersectObjects(parts,false);
}

test('all four registered markings lie on uninterrupted road and face the windshield',()=>{
  const root=makeWorld((mesh,g)=>{addSurveyBlocks(mesh);buildApproachRoad(mesh,g);});
  const parts=root.getObjectsByProperty('isMesh',true).filter(m=>!m.isInstancedMesh);
  const paint=parts.filter(m=>['Fremont exit stop bar','Fremont exit crosswalk near stripe','Fremont exit crosswalk far stripe','Fremont exit left-turn guide'].includes(m.name));
  assert.equal(paint.length,4);
  for(const part of paint){
    const geom=part.geometry,points=geom.getAttribute('position');
    for(let i=0;i<geom.index.count;i+=3){
      const p=new THREE.Vector3();
      for(let j=0;j<3;j++)p.add(new THREE.Vector3().fromBufferAttribute(points,geom.index.getX(i+j)));
      p.multiplyScalar(1/3);
      const hits=downward(parts,p.x,p.z);
      assert.ok(hits[0]?.object===part,part.name+' is occluded by '+hits[0]?.object.name);
      const below=hits.find(h=>h.point.y<p.y-roadPaintLift/2);
      assert.ok(below&&Math.abs(below.point.y-.031)<.00001,part.name+' lacks asphalt');
    }
  }
  // Driver at local station 672 m, about 32 m short of the signal.
  const driver=westboundExitPose(fremontFork+672*.06);
  const eye=new THREE.Vector3(driver.x,driver.y+.078,driver.z);
  const arrow=root.getObjectByName('Fremont exit illuminated left arrow');
  const delta=arrow.position.clone().sub(eye);
  const right=delta.x*Math.sin(driver.heading)+delta.z*Math.cos(driver.heading);
  assert.ok(right<0);
  const ray=new THREE.Raycaster(eye,delta.normalize());
  const visible=ray.intersectObjects(parts,false)[0];
  assert.ok(visible?.object===arrow,'driver sees '+visible?.object.name);
  const bar=root.getObjectByName('Fremont exit stop bar');
  const a=registered(98,428),b=registered(304,637);
  for(const [target,spot] of [[bar,registered(200,532.5)],
    [root.getObjectByName('Fremont exit left-turn guide'),registered(316,319)],
    [root.getObjectByName('Fremont exit left-turn guide'),registered(396,405)]]){
    const at=new THREE.Vector3(spot[0],.031+roadPaintLift,spot[1]);
    const sight=new THREE.Raycaster(eye,at.sub(eye).normalize());
    const hit=sight.intersectObjects(parts,false)[0];
    assert.ok(hit?.object===target,target.name+' hidden from the driver by '+hit?.object.name);
  }
  for(const t of [.02,.25,.5,.75,.98]){
    const hits=downward(parts,THREE.MathUtils.lerp(a[0],b[0],t),THREE.MathUtils.lerp(a[1],b[1],t));
    assert.ok(hits[0]?.object===bar,'stop bar is occluded by '+hits[0]?.object.name);
  }
  const mouth=root.getObjectByName('Fremont exit mouth asphalt'),p=mouth.geometry.getAttribute('position');
  const seam=fremontLandingSeam();
  for(const v of [seam.left,seam.right])assert.ok(Array.from({length:p.count},(_,i)=>
    Math.hypot(p.getX(i)-v[0],p.getY(i)-v[1],p.getZ(i)-v[2])).some(d=>d<.00001));
});

test('the near-left head stands on its landing and its green arrow points to driver left',()=>{
  const root=makeWorld(addFremontMarkings);
  const arrow=root.getObjectByName('Fremont exit illuminated left arrow');
  const post=root.getObjectByName('Fremont exit left signal post');
  const landing=root.getObjectByName('Fremont exit signal landing');
  const hit=downward([landing],post.position.x,post.position.z)[0];
  assert.ok(hit);post.geometry.computeBoundingBox();
  assert.ok(Math.abs(post.position.y+post.geometry.boundingBox.min.y-hit.point.y)<1e-6);
  const [x,z]=registered(-22,645),eye=new THREE.Vector3(x,.104,z);
  const facing=new THREE.Vector3(0,0,1).applyQuaternion(arrow.quaternion);
  assert.ok(facing.dot(eye.clone().sub(arrow.position).normalize())>.8);
  const ray=new THREE.Raycaster(eye,arrow.position.clone().sub(eye).normalize());
  assert.ok(ray.intersectObjects(root.children,false)[0]?.object===arrow);
  const [r,g,b]=arrow.userData.signLight;assert.ok(g>b&&b>r);
  assert.ok(arrow.geometry.parameters.shapes.getPoints().some(p=>p.x<-.0079&&p.y===0));
});


test('three arrows, lane dividers and both hatched areas meet the measured wearing surface',()=>{
  const root=makeWorld((mesh,g)=>{addSurveyBlocks(mesh);buildApproachRoad(mesh,g);});
  const all=root.getObjectsByProperty('isMesh',true).filter(m=>!m.isInstancedMesh);
  const paint=all.filter(m=>m.name.startsWith('Fremont exit')&&m.geometry.userData.roadPaint);
  for(const name of ['inner left arrow','outer left arrow','right arrow','right lane separator',
    'shoulder border','shoulder hatch','left lane dash','yellow edge','painted splitter hatch'])
    assert.ok(paint.some(m=>m.name==='Fremont exit '+name),name);
  assert.equal(paint.filter(m=>m.name==='Fremont exit painted splitter hatch').length,4);
  const near=all.map(m=>[m,new THREE.Box3().setFromObject(m)])
    .filter(([,b])=>b.max.x>-39&&b.min.x<-33&&b.max.z>-37&&b.min.z<-30);
  let checked=0;
  for(const m of paint){
    const pos=m.geometry.getAttribute('position'),idx=m.geometry.index;
    for(let j=0;j<(idx?.count??pos.count);j+=3){
      const p=new THREE.Vector3();
      for(let i=0;i<3;i++)p.add(new THREE.Vector3().fromBufferAttribute(pos,idx?idx.getX(j+i):j+i));
      p.multiplyScalar(1/3);
      const local=near.filter(([,b])=>p.x>=b.min.x&&p.x<=b.max.x&&p.z>=b.min.z&&p.z<=b.max.z).map(([m])=>m);
      const ray=new THREE.Raycaster(p.clone().add(new THREE.Vector3(0,.02,0)),new THREE.Vector3(0,-1,0),0,.05);
      const hits=ray.intersectObjects(local,false);
      assert.ok(hits.some(h=>h.object===m),m.name+' faces away from above');
      const pavement=hits.find(h=>!h.object.geometry.userData.roadPaint);
      assert.ok(pavement&&Math.abs(p.y-pavement.point.y-roadPaintLift)<.000014,
        m.name+' misses wearing surface at '+p.toArray()+' deck '+pavement?.point.y);
      checked++;
    }
  }
  assert.ok(checked>200);
});


test('the right and left tires clear the turn-only separator and splitter all the way onto Fremont',()=>{
  const root=makeWorld(addFremontMarkings);
  const lines=root.children.filter(m=>['Fremont exit right lane separator','Fremont exit left lane dash',
    'Fremont exit left-turn guide'].includes(m.name));
  assert.ok(lines.length>=5);
  const faces=[];
  for(const m of lines){
    const g=m.geometry,p=g.attributes.position;
    for(let i=0;i<(g.index?.count??p.count);i+=3){
      faces.push([0,1,2].map(k=>{
        const j=g.index?g.index.getX(i+k):i+k;
        return new THREE.Vector2(p.getX(j),p.getZ(j));
      }));
    }
  }
  function center(s){
    const station=fremontFork+s*.06;
    const p=station<=fremontExitDistance?westboundExitPose(station):cityDrivePoint(station-fremontExitDistance);
    return new THREE.Vector2(p.x,p.z);
  }
  // Outside edges of the four tires; wheelbase 2.77 m, overall tread width 1.85 m.
  let minimum=Infinity;
  const probe=new THREE.Vector2(),edge=new THREE.Vector2(),off=new THREE.Vector2();
  for(let s=630;s<=745;s+=.25){
    const car=center(s),forward=center(s+.02).sub(center(s-.02)).normalize();
    const side=new THREE.Vector2(-forward.y,forward.x);
    for(const x of [-.925,.925])for(const y of [-1.385,1.385]){
      probe.copy(car).addScaledVector(side,x*.06).addScaledVector(forward,y*.06);
      for(const tri of faces)for(let k=0;k<3;k++){
        const a=tri[k],b=tri[(k+1)%3];
        edge.subVectors(b,a);off.subVectors(probe,a);
        const u=THREE.MathUtils.clamp(off.dot(edge)/(edge.lengthSq()||1),0,1);
        minimum=Math.min(minimum,off.addScaledVector(edge,-u).lengthSq());
      }
    }
  }
  const clearance=Math.sqrt(minimum)/.06;
  assert.ok(clearance>.55,'minimum wheel clearance '+clearance+' m');
});

test('the registered far-side mast faces the driver and lights Fremont pavement',()=>{
  const root=makeWorld((mesh,g)=>{addSurveyBlocks(mesh);buildApproachRoad(mesh,g);});
  const parts=root.getObjectsByProperty('isMesh',true).filter(m=>!m.isInstancedMesh);
  const pole=root.getObjectByName('Fremont far combination pole');
  const lamp=root.getObjectByName('Fremont far streetlight lens');
  const [x,z]=registered(626,261);
  assert.ok(Math.hypot(pole.position.x-x,pole.position.z-z)<.25*.06);
  assert.ok(Math.abs((lamp.position.y-.045)/.06-10.62)<.02);
  assert.ok(Math.abs(pole.position.clone().setY(0).distanceTo(lamp.position.clone().setY(0))/.06-4.95)<.02);
  const paving=parts.filter(m=>!m.name.startsWith('Fremont far'));
  for(const [part,grade] of [[pole,.045],[lamp,.031]]){
    const hit=downward(paving,part.position.x,part.position.z)[0];
    assert.ok(hit&&Math.abs(hit.point.y-grade)<.001,part.name+' grade '+hit?.point.y);
  }
  const car=westboundExitPose(fremontFork+672*.06),eye=new THREE.Vector3(car.x,car.y+.078,car.z);
  for(const name of ['outer illuminated left arrow','middle illuminated right arrow','post illuminated right arrow','streetlight lens','Fremont Street blade']){
    const m=root.getObjectByName('Fremont far '+name);
    const ray=new THREE.Raycaster(eye,m.position.clone().sub(eye).normalize());
    const first=ray.intersectObjects(parts,false)[0]?.object;
    assert.ok(first===m||(name==='Fremont Street blade'&&first.name==='Fremont far street blade lettering'),name+' obscured by '+first?.name);
  }
  const pool=collectFerryWalkPools(root).find(p=>p.x===lamp.position.x&&p.z===lamp.position.z);
  assert.ok(pool&&lamp.userData.signLight);
  const field=createStreetField([], [pool]);
  const {data,width}=field.image;
  const sample=(offset)=>data[(Math.floor((pool.z+64)/.12)*width+Math.floor((pool.x+offset+56)/.12))*4];
  assert.ok(sample(0)>125);
  assert.equal(sample(1),0);
  field.dispose();
});
