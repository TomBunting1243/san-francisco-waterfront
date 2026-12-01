import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createUrbanContext} from '../app/urban-context.ts';
import {addNorthQuayFront} from '../app/north-quay-bulkhead.ts';
import {northWaterfrontGrade,streetPose} from '../app/streets.ts';

test('Pier 31 has eight separate non-emissive monitor caps on the centre aisle',()=>{
  const camera=new T.PerspectiveCamera(51,16/9,.012,170);
  camera.position.set(103.4,1.65,12.7);camera.lookAt(94.57889,.36,6.13360);camera.updateMatrixWorld();
  const city=createUrbanContext();city.prepareOrbitView(camera,Infinity);
  const axis=new T.Vector2(-4.88,-12.85).normalize();
  function roof(station,inboard){
    const x=96.07+.06*(axis.x*station+axis.y*inboard),z=10.06+.06*(axis.y*station-axis.x*inboard);
    const ray=new T.Raycaster(new T.Vector3(x,2,z),new T.Vector3(0,-1,0));
    return ray.intersectObjects(city.children)[0];
  }
  for(const centre of [23.89,51.42,78.88,106.39,133.93,161.36,188.88,216.38]){
    const cap=roof(centre,18.75);
    assert.ok(cap&&cap.point.y>.743&&cap.point.y<.759,'lidar cap height at '+centre);
    assert.equal(cap.object.geometry.attributes.uv.getX(cap.face.a),-1);
    for(const [s,t] of [[centre-7,18.75],[centre,11.75],[centre,25.75]]){
      assert.ok(Math.abs(roof(s,t).point.y-.653647)<.001,'clear shed roof around each monitor');
    }
  }
});

test('Chestnut passenger sees two recessed pier entries, real window jambs and the former rail portals',()=>{
  const camera=new T.PerspectiveCamera(52,1.65,.012,170);
  camera.position.set(82.151604,.337971,-3.102951);camera.lookAt(89,.31,-4.59);camera.updateMatrixWorld(true);
  const city=createUrbanContext();assert.ok(city.prepareRideView(camera,Infinity));
  const ray=new T.Raycaster();
  for(const south of [true,false]){
    const lo=south?80.97:83.62,hi=south?83.64:91.94;
    const front=x=>(south?-2.19:-2.77)+(south?-.48:-1.59)*(x-lo)/(hi-lo);
    const floor=(northWaterfrontGrade(lo)+northWaterfrontGrade(hi))/2+.016;
    const samples=south?
      [[82.995,.49,.194],[82.45,.21,.098]]:
      [[90.205,.23,.189],[86.04,.21,.188],[86.63,.21,.190],[84.04,.21,.169],[84.41,.32,.150],[83.63,.32,.126]];
    for(const [x,h,dist] of samples){
      ray.set(new T.Vector3(x,floor+h,front(x)-.15),new T.Vector3(0,0,1));ray.far=.40;
      const top=ray.intersectObjects(city.children)[0];
      assert.ok(top&&Math.abs(top.distance-dist)<.003,'street-facing depth at '+[x,h]);
      assert.equal(top.object.geometry.attributes.uv.getX(top.face.a),-1,'generic facade shader would add false windows');
    }
    let corners=0,triangles=0;
    addNorthQuayFront({
      vertex(x,y,z){
        // Street-facing relief and both side returns stay behind the footway.
        assert.ok(z>=front(x)-.061,'stone projects beyond the measured wall allowance');
        assert.ok(z-streetPose(x,1).z>.59,'carriageway clearance at '+x);
        return corners++;
      },
      triangle(){triangles++;},quad(){triangles+=2;},
    },south);
    assert.ok(triangles<(south?1400:2500),'tile triangle budget');
  }
});

test('the pier promenade has one concrete surface from the inside of the surveyed curb to the street wall',async()=>{
  const {pier2931Walk}=await import('../app/north-quay-promenade.ts');
  const {addSurveyBlocks}=await import('../app/survey-blocks.ts');
  const group=new T.Group();addSurveyBlocks(geo=>{const m=new T.Mesh(geo);group.add(m);return m;});
  const street=group.getObjectByName('Northern Embarcadero street and pier approaches');
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  for(let x=81.013;x<91.94;x+=.0791){
    const {curbZ,wallZ,y}=pier2931Walk(x);
    assert.ok(wallZ-curbZ>.43);
    for(const t of [.006,.25,.75,.992]){
      ray.ray.origin.set(x,1,curbZ+(wallZ-curbZ)*t);
      const hits=ray.intersectObject(street);
      assert.equal(hits.length,1,'overlapping road or missing concrete at '+[x,t]);
      assert.ok(Math.abs(hits[0].point.y-y)<.00004);
      const tone=new T.Color().fromBufferAttribute(street.geometry.attributes.color,hits[0].face.a);
      assert.equal(tone.getHexString(),'c9c7b9');
    }
    ray.ray.origin.set(x,1,curbZ-.010);
    assert.ok(Math.abs(ray.intersectObject(street)[0].point.y-y)<.00004,'uncoupled curb top at '+x);
    ray.set(new T.Vector3(x,y-.009,curbZ-.13),new T.Vector3(0,0,1));
    const face=ray.intersectObject(street)[0];
    assert.ok(face&&Math.abs(face.distance-.105)<.002,'exposed road-side curb face at '+x);
    ray.ray.direction.set(0,-1,0);
  }
  assert.equal(pier2931Walk(80.9),undefined);assert.equal(pier2931Walk(92),undefined);
});

test('Pier 31 bay-end recesses, gable and open piled apron survive neighborhood tile baking',()=>{
  const camera=new T.PerspectiveCamera(42,760/460,.013,145);
  camera.position.set(97.65,.48,13.45);camera.lookAt(95.10,.37,10.43);camera.updateMatrixWorld();
  const city=createUrbanContext();city.prepareRideView(camera,Infinity);
  const left=new T.Vector3(94.13,0,10.79),along=new T.Vector3(1.94,0,-.73);
  const outward=new T.Vector3(.73,0,1.94).normalize();
  function hit(u,y){
    const origin=left.clone().addScaledVector(along,u).addScaledVector(outward,.25);origin.y=y;
    return new T.Raycaster(origin,outward.clone().negate(),0,.28).intersectObjects(city.children)[0];
  }
  for(const u of [.18,.47,.82]){
    const pane=hit(u,.311);
    assert.ok(pane&&Math.abs(pane.distance-.269)<.001,'glass recessed at '+u);
    assert.equal(pane.object.geometry.attributes.uv.getX(pane.face.a),-1);
  }
  assert.ok(Math.abs(hit(.3,.31).distance-.25)<.001);
  assert.ok(hit(.50,.69));assert.equal(hit(.22,.69),undefined);
  assert.ok(hit(.4/13,-.02));assert.equal(hit(.8/13,-.02),undefined);
  assert.ok(Math.abs(hit(.5,.04).distance-.095)<.001);
});

test('Pier 31 north apron has seven registered freight shutters below a separate steel sash row',()=>{
  const camera=new T.PerspectiveCamera(51,1280/720,.012,170);
  camera.position.set(103.4,1.65,12.7);camera.lookAt(94.57889,.36,6.13360);camera.updateMatrixWorld();
  const city=createUrbanContext();city.prepareOrbitView(camera,Infinity);
  const end=new T.Vector3(96.07,0,10.06);
  const along=new T.Vector3(-4.88,0,-12.85).normalize();
  const outward=new T.Vector3(-along.z,0,along.x);
  function sample(station,y){
    const p=end.clone().addScaledVector(along,station*.06).addScaledVector(outward,.12);
    p.y=y;
    const hit=new T.Raycaster(p,outward.clone().negate(),0,.18).intersectObjects(city.children)[0];
    assert.ok(hit,'missing north wall at '+[station,y]);
    assert.equal(hit.object.geometry.attributes.uv.getX(hit.face.a),-1,'passive surface at '+[station,y]);
    return hit.distance-.12;
  }
  for(const [left,right] of [[14.9,19.9],[30.9,35.6],[44.6,49.5],[60.4,64.9],[73.8,78.5],[89,93.5],[102.4,106.8]]){
    assert.ok(sample((left+right)/2,.042)>.010,'shutter must meet surveyed apron');
    for(const station of [left+.2,(left+right)/2,right-.2]){
      assert.ok(sample(station,.25)>.010,'missing shutter reveal at '+station);
    }
    for(const station of [left-.2,right+.2])assert.ok(Math.abs(sample(station,.25))<.0001);
    assert.ok(Math.abs(sample((left+right)/2,.441))<.0001,'clear spandrel above door');
  }
  for(const station of [12,22,28,38,42,52,57,67,71,81,86,95,99]){
    assert.ok(sample(station,.52)>.005,'missing upper sash at '+station);
  }
  for(const station of [8,110,170])assert.ok(Math.abs(sample(station,.30))<.0001);
});

test('north loading elevation fits its streamed tile geometry allowance',async()=>{
  const {addPier31NorthWall}=await import('../app/pier31-shed-end.ts');
  let vertices=0,triangles=0;
  addPier31NorthWall({
    vertex(){return vertices++;},
    triangle(){triangles++;},
    quad(){triangles+=2;},
  },.653647,-.4727,-.09);
  assert.ok(vertices<=800&&triangles<=400,'north wall exceeds its tile allowance');
});
