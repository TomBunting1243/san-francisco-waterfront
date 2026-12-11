import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {cupidsSpan,knollHeight,rinconKnoll,rinconPoint,rinconUplights} from '../app/rincon-park.ts';

const art=cupidsSpan(),hill=new THREE.Mesh(rinconKnoll());
art.updateMatrixWorld(true);
const byName=name=>art.getObjectByName(name);
const foot=(mesh,t)=>new THREE.Vector3(0,(t-.5)*mesh.geometry.parameters.height,0).applyMatrix4(mesh.matrixWorld);
const shaft=byName('Continuous stainless steel shaft'),buried=foot(shaft,0),tip=foot(shaft,1);
const axis=new THREE.Line3(buried,tip),bounds=m=>new THREE.Box3().setFromObject(m,true);

test('the slope-shaped knoll supports the same point heights used by planted pieces and people',()=>{
  for(const q of [[350,222],[376,213],[396,236],[424,221],[474,230],[502,219],[556,225],[457,190],[432,164],[438,246]]){
    const [x,z]=rinconPoint(...q),ground=knollHeight(x,z);
    const hit=new THREE.Raycaster(new THREE.Vector3(x,2,z),new THREE.Vector3(0,-1,0)).intersectObject(hill)[0];
    assert.ok(hit&&Math.abs(ground-hit.point.y)<.00002,'shared lawn surface '+q);
  }
  assert.ok(knollHeight(...rinconPoint(432,173))-knollHeight(...rinconPoint(432,245))>.066);
});
test('the diagonal steel shaft emerges from the turf and both cable ends seat on the same nock',()=>{
  assert.ok(buried.y<knollHeight(buried.x,buried.z)-.04);
  assert.ok(Math.hypot(tip.x-buried.x,tip.z-buried.z)>.46);
  const left=foot(byName('Low tension cable'),1),right=foot(byName('High tension cable'),1);
  assert.ok(left.distanceTo(right)<.00001);
  assert.ok(axis.closestPointToPoint(left,true,new THREE.Vector3()).distanceTo(left)<.00001);
  for(const t of [.23,.42,.62]){
    const p=foot(shaft,t);assert.ok(p.y>knollHeight(p.x,p.z)+.14);
  }
});
test('the wings have unequal visible arcs below the tall notched fletching and readable front and back faces',()=>{
  const low=bounds(byName('Low returning bow limb')),high=bounds(byName('High swept bow limb'));
  assert.ok(low.max.y-art.position.y<.36 && high.max.y-low.max.y>.55 && tip.y-high.max.y>.18);
  for(const vane of art.getObjectsByProperty('name','Ribbed red fletching')){
    const b=bounds(vane);assert.ok(b.min.y<art.position.y+.54 && b.max.y>art.position.y+1.06);
    const n=vane.geometry.getAttribute('normal');
    assert.ok(Array.from({length:n.count},(_,i)=>new THREE.Vector3().fromBufferAttribute(n,i).length()).every(x=>x>.97));
    const half=n.count/2;
    assert.ok(new THREE.Vector3().fromBufferAttribute(n,22).dot(new THREE.Vector3().fromBufferAttribute(n,22+half))<-.98);
  }
});

test('the bow grip is buried, the tension cables reach the tips, and all three members enter the recorded crest',()=>{
  const grip=byName('Buried bow grip'),g=grip.geometry.attributes.position;
  for(let i=0;i<g.count;i++){
    const p=new THREE.Vector3().fromBufferAttribute(g,i).applyMatrix4(grip.matrixWorld);
    assert.ok(p.y<knollHeight(p.x,p.z)-.025,'buried extrapolation stays below turf');
  }
  for(const [limb,cable] of [['Low returning bow limb','Low tension cable'],['High swept bow limb','High tension cable']]){
    const member=byName(limb),p=member.geometry.attributes.position,end=foot(byName(cable),0);
    const tipCenter=new THREE.Vector3();
    for(let j=p.count-8;j<p.count;j++)tipCenter.add(new THREE.Vector3().fromBufferAttribute(p,j));
    tipCenter.multiplyScalar(1/8).applyMatrix4(member.matrixWorld);
    assert.ok(tipCenter.distanceTo(end)<.04);
  }
  const pos=hill.geometry.attributes.position,col=hill.geometry.attributes.color;
  const low=new THREE.Color(),high=new THREE.Color();
  low.setRGB(1,1,1);high.setRGB(0,0,0);
  for(let i=0;i<pos.count;i++){low.r=Math.min(low.r,col.getX(i));high.r=Math.max(high.r,col.getX(i));}
  assert.ok(high.r-low.r>.15,'contrast between worn crest and outer grass');
});

test('three grounded uplights produce separate lawn pools and a grazing highlight on the near bow',()=>{
  const turf=hill.geometry.getAttribute('signLight');
  assert.equal(turf.normalized,true);
  const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
  function lawnAt(x,z){
    ray.set(new THREE.Vector3(x,2,z),down);
    const hit=ray.intersectObject(hill)[0];assert.ok(hit,'fixture and spill stay inside surveyed lawn');
    const {a,b,c}=hit.face,w=hit.barycoord;
    return {y:hit.point.y,light:turf.getX(a)*w.x+turf.getX(b)*w.y+turf.getX(c)*w.z};
  }
  const lights=rinconUplights().getObjectsByProperty('name','Lawn uplight lens').map(m=>m.getWorldPosition(new THREE.Vector3()));
  assert.equal(lights.length,3);
  for(const p of lights){
    const grass=lawnAt(p.x,p.z);
    assert.ok(p.y>grass.y&&p.y-grass.y<.005&&grass.light>.13);
  }
  const gap=lights[0].clone().lerp(lights[1],.5);
  assert.ok(lawnAt(gap.x,gap.z).light<.015);
  function levels(m){
    const n=new THREE.Matrix3().getNormalMatrix(m.matrixWorld),g=m.geometry;
    return Array.from({length:g.attributes.position.count},(_,i)=>m.userData.uplight(
      new THREE.Vector3().fromBufferAttribute(g.attributes.position,i).applyMatrix4(m.matrixWorld),
      new THREE.Vector3().fromBufferAttribute(g.attributes.normal,i).applyNormalMatrix(n)));
  }
  const near=levels(byName('Low returning bow limb')),far=levels(byName('High swept bow limb'));
  assert.ok(Math.max(...near)>1.2&&Math.min(...near)<.04);
  assert.ok(Math.max(...near)>4*Math.max(...far));
  assert.ok(Math.max(...levels(shaft))>.1&&Math.max(...levels(byName('Ribbed red fletching')))>.12);
});

test('the Rincon seawall posts stand on the ledge and its vertical balusters leave openings',async()=>{
  const {rinconSeawall}=await import('../app/rincon-seawall.ts');
  const group=rinconSeawall();group.updateMatrixWorld(true);
  const rail=group.getObjectByName('Rincon concrete seawall railing');
  const ledge=group.getObjectByName('Rincon seawall footing ledge');
  const ray=new THREE.Raycaster(),p=new THREE.Vector3(),pos=rail.geometry.attributes.position;
  const feet=new Set();
  for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i).applyMatrix4(rail.matrixWorld);
    if(Math.abs(p.y-.110)>.00001)continue;
    const key=p.x.toFixed(5)+','+p.z.toFixed(5);
    if(feet.has(key))continue;
    feet.add(key);ray.set(p.clone().add(new THREE.Vector3(0,.03,0)),new THREE.Vector3(0,-1,0));
    const support=ray.intersectObject(ledge)[0];
    assert.ok(support&&Math.abs(support.point.y-p.y)<.00001);
  }
  assert.equal(feet.size,320);
  const d=new THREE.Vector3(0,0,1).transformDirection(rail.matrixWorld);
  function crosses(x,y){
    ray.set(rail.localToWorld(new THREE.Vector3(x,y,-.04)),d);
    return ray.intersectObject(rail).length>0;
  }
  assert.ok(crosses(.080,.060)&&crosses(.080,.014));
  let runs=0,last=false;
  for(let x=.017;x<.155;x+=.0005){
    const solid=crosses(x,.034);
    if(solid&&!last)runs++;
    last=solid;
  }
  assert.equal(runs,8);
});

test('the river valley display faces the public walk and leaves the cantilever and bronze eye open',async()=>{
  const {rinconSeawall}=await import('../app/rincon-seawall.ts');
  const group=rinconSeawall();group.updateMatrixWorld(true);
  const podium=group.getObjectByName('20,000 Years Ago · Rincon Park');
  assert.ok(podium,'historic view podium');
  const bounds=new THREE.Box3().setFromObject(podium,true);
  assert.ok(Math.abs(bounds.min.y-.110)<1e-6);
  assert.ok(bounds.max.y>.189&&bounds.max.y<.196);
  assert.ok(Math.abs(podium.position.x+34.70334)<.001&&Math.abs(podium.position.z-.90413)<.001);
  const front=new THREE.Vector3(0,0,1).transformDirection(podium.matrixWorld);
  assert.ok(front.z<-.99&&front.x<-.11);
  const ray=(x,y)=>new THREE.Raycaster(podium.localToWorld(new THREE.Vector3(x,y,1)),front.clone().negate())
    .intersectObject(podium)[0];
  assert.ok(ray(-1.02,.08)&&ray(-.46,.31));
  assert.ok(!ray(.75,.31)&&!ray(-1.4,.09),'clear beneath the right span and overhanging left end');
  assert.ok(!ray(-1.14,1.275)&&ray(-1.14,1.20),'open socket above the jaw');
  const lower=ray(.12,.82),upper=ray(.12,1.07);
  assert.ok(upper.distance-lower.distance>.018&&upper.distance-lower.distance<.024);
  assert.ok(lower.face.normal.y>.75&&lower.face.normal.z>.5,'panel tilts up toward readers');
  const color=podium.geometry.getAttribute('color'),i=lower.face.a;
  assert.ok(color.getX(i)>.60&&color.getY(i)>.28&&color.getZ(i)<.15);
  for(const x of [-.8,1.22]){
    const margin=ray(x,.804);
    assert.ok(color.getX(margin.face.a)>.6,'ochre print reaches both ends of the recess');
  }
  assert.ok(!podium.geometry.hasAttribute('signLight'),'the panel is printed, never self-lit');
});

test('the podium stays clear of both Rincon routes and its panel is exposed at ordinary walking height',async()=>{
  const {rinconSeawall}=await import('../app/rincon-seawall.ts');
  const {readWalkGround,positionWalkCamera}=await import('../app/waterfront-walk.ts');
  const {rinconApproach,routes,routeWidth}=await import('../app/waterfront-routes.ts');
  const group=rinconSeawall();group.updateMatrixWorld(true);
  const podium=group.getObjectByName('20,000 Years Ago · Rincon Park');
  assert.ok(podium);
  const ground=await readWalkGround(),bounds=new THREE.Box3().setFromObject(podium,true);
  for(const x of [bounds.min.x,podium.position.x,bounds.max.x])
    for(const z of [bounds.min.z,podium.position.z,bounds.max.z])assert.equal(ground(x,z),undefined);
  for(const [curve,width] of [[routes.rincon,routeWidth.rincon],[rinconApproach,.24]]){
    for(const p of curve.getSpacedPoints(1024)){
      p.y=.13;assert.ok(bounds.distanceToPoint(p)>width/2+.10);
    }
  }
  const foot={x:-34.70,z:.49,y:ground(-34.70,.49)};
  assert.ok(Number.isFinite(foot.y));
  for(const aspect of [16/9,390/844]){
    const camera=new THREE.PerspectiveCamera(68,aspect,.01,1800);
    camera.setFocalLength(positionWalkCamera(camera,foot,Math.PI,-.19,1));
    camera.updateMatrixWorld(true);
    for(const x of [-.81,.2,1.21]){
      const target=podium.localToWorld(new THREE.Vector3(x,.95,.025));
      assert.ok(target.clone().project(camera).toArray().every(n=>Math.abs(n)<1));
      const first=new THREE.Raycaster(camera.position,target.clone().sub(camera.position).normalize()).intersectObject(group)[0];
      assert.ok(first?.object===podium);
      assert.ok(first.face.normal.y>.7);
    }
  }
});
