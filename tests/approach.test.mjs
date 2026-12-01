import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import fontData from '../app/harbor-font.json' with {type:'json'};
import data from '../public/data/approach-soma.json' with {type:'json'};
import {shuffleBillboardAds,anthropicCopy,buildApproachBillboards,spaceXCopy,palantirCopy,palantirLines} from '../app/approach-billboards.ts';
import {approachDistance,approachGround,approachLengths,approachPose,buildApproachRoad,fremontFork,fremontExitDistance,westboundExitPose,westboundPavementHeight} from '../app/approach-road.ts';
import sharp from 'sharp';
import {extraBillboardAds,renderBillboardEdition,billboardCaptions} from '../app/billboard-editions.ts';
import {waterfrontKioskSites} from '../app/waterfront-kiosk-sites.ts';
import {billboardSites} from '../app/billboard-sites.ts';
import {bayReliefPosition} from '../app/bay-relief.ts';
import {bakeBlocks} from '../app/city-blocks.ts';
import {bridgeLayout,westernSpanRoadElevation} from '../app/bridge-layout.ts';
import {driverPose} from '../app/driver-rides.ts';
import {placePassenger} from '../app/ride-interior.ts';

function addMesh(geometry,color,x,y,z,parent){
  const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color}));
  parent.add(mesh);mesh.position.set(x,y,z);return mesh;
}

test('the Skyway continues from both suspension decks past Sixth with supported flyovers',()=>{
  assert.equal(data.ramps.length,11);
  for(const [index,road] of [data.west,data.east].entries()){
    const east=index===1,span=westernSpanRoadElevation(0,east);
    const start=approachPose(east,0,0);
    assert.equal(start.x,bridgeLayout.origin[0]);assert.equal(start.z,bridgeLayout.origin[1]);
    assert.ok(Math.abs(start.y+.01375-span)<1e-6);
    const end=approachPose(east,approachLengths[index],0);
    assert.ok(end.z< -148&&end.y-approachGround(end.x,end.z)>.5);
    for(let distance=1;distance<approachLengths[index]-.5;distance+=.7){
      const a=approachPose(east,distance-.04,0),b=approachPose(east,distance+.04,0);
      assert.ok((Math.cos(a.heading)*(b.x-a.x)-Math.sin(a.heading)*(b.z-a.z))*(east?-1:1)>.04);
      assert.ok(Math.abs(a.y-b.y)<.02);
      assert.ok(approachDistance(a.x,a.z,road.points)<.13);
    }
  }
});

test('the Fremont exit has yellow on the driver’s left and white on the right through the bend',()=>{
  const root=new THREE.Group();
  buildApproachRoad(addMesh,root);root.updateMatrixWorld(true);
  const surfaces=root.children[0].children.filter(m=>m.isMesh&&!m.isInstancedMesh);
  const down=new THREE.Vector3(0,-1,0);
  // The right shoulder widens before the bend. At each probe the
  // surveyed lines diverge, about 0.59 m inboard of the lidar cap centres.
  const samples=[
    [fremontFork+205*.06,-.316,(4.68-.59)*.06],
    [fremontFork+475*.06,(-4.43+.59-1.8)*.06,(7.35-.59-1.8)*.06],
    [fremontFork+550*.06,(-6.53+.59-1.8)*.06,(12.33-.59-1.8)*.06],
  ];
  for(const [s,left,right] of samples){
    const p=westboundExitPose(s);
    const normal=new THREE.Vector3(Math.sin(p.heading),0,Math.cos(p.heading));
    for(const [offset,expected] of [[left,'c4ab72'],[right,'d8d8c3']]){
      const from=new THREE.Vector3(p.x,p.y+.14,p.z).addScaledVector(normal,offset);
      const [hit]=new THREE.Raycaster(from,down,0,.28).intersectObjects(surfaces,false);
      assert.ok(hit?.object.geometry.userData.roadPaint,'paint on the visible ramp surface at '+[s,offset]);
      assert.equal(hit.object.material.color.getHexString(),expected);
    }
  }
});

test('the descending Fremont pavement and two cap noses match the lidar cross sections',()=>{
  const root=new THREE.Group();
  buildApproachRoad(addMesh,root);root.updateMatrixWorld(true);
  const surfaces=root.children[0].children.filter(m=>m.isMesh&&!m.isInstancedMesh);
  const asphalt=surfaces.filter(m=>m.material.color.getHexString()==='738587');
  const concrete=surfaces.filter(m=>m.material.color.getHexString()==='a6aba1');
  const down=new THREE.Vector3(0,-1,0);
  // Probe in the frozen survey frame, independent of later lane corrections.
  for(const [s,left,right,lz,rz,x,z,h] of [
    [475,-4.43,7.35,21.730,21.005,-38.6776631,-45.1918133,-.7302563],
    [550,-6.53,12.33,19.471,18.893,-37.0571478,-41.2084437,-1.4220840],
    [640,-7.07,12.19,14.074,14.104,-36.2766434,-35.8649311,-1.4192481],
    [685,-7.16,11.97,9.304,9.381,-35.8814498,-33.1927991,-1.4081598],
  ]){
    const p=westboundExitPose(fremontFork+s*.06);
    const bank=(rz-lz)/(right-left);
    function hit(meshes,t){
      const off=(t-1.8)*.06;
      const from=new THREE.Vector3(x+Math.sin(h)*off,p.y+.16,z+Math.cos(h)*off);
      return new THREE.Raycaster(from,down,0,.35).intersectObjects(meshes,false)[0]?.point.y;
    }
    for(const [t,h] of [[left,lz],[right,rz]]){
      const expected=.031+(h-8.145)*.06;
      assert.ok(Math.abs(hit(asphalt,t)-expected)<.003,'road at '+[s,t]);
      assert.ok(Math.abs(hit(concrete,t)-expected-.80*.06)<.003,'cap at '+[s,t]);
    }
    const laneOffset=1.8+((p.x-x)*Math.sin(h)+(p.z-z)*Math.cos(h))/.06;
    assert.ok(Math.abs(p.y-(.031+(lz+bank*(laneOffset-left)-8.145)*.06))<.002);
  }
  for(const [station,offset,bank] of [[150,4.5,-.096],[205,4.68,-.084],[300,5.47,-.044]]){
    const p=westboundExitPose(fremontFork+station*.06);
    const right=new THREE.Vector3(Math.sin(p.heading),0,Math.cos(p.heading));
    const origin=new THREE.Vector3(p.x,p.y+1.18*.06,p.z);
    const hit=new THREE.Raycaster(origin,right,0,(offset+1)*.06).intersectObjects(concrete,false);
    assert.equal(hit.length,0,'clear seated sightline '+station);
    const upper=origin.clone().addScaledVector(right,offset*.06);
    const cap=new THREE.Raycaster(upper,down,0,.13).intersectObjects(concrete,false)[0];
    assert.ok(cap && Math.abs((cap.point.y-p.y)/.06-bank*offset-.84)<.10,'registered low cap '+station);
  }
  const faces=surfaces.filter(m=>m.name==='Fremont parapet end');
  assert.equal(faces.length,2);
  for(const [i,[x,z,h,t]] of [[-35.7795756,-32.5039831,-1.4053014,-7.16],
    [-35.7628892,-32.3911599,-1.4048333,11.86]].entries()){
    faces[i].geometry.computeBoundingBox();
    const center=faces[i].geometry.boundingBox.getCenter(new THREE.Vector3());
    assert.ok(Math.hypot(center.x-x-Math.sin(h)*(t-1.8)*.06,
      center.z-z-Math.cos(h)*(t-1.8)*.06)<.012);
  }
  for(let s=450;s<699;s+=.7){
    const p=westboundExitPose(fremontFork+s*.06);
    const ray=new THREE.Raycaster(new THREE.Vector3(p.x,p.y+.04,p.z),down,0,.08);
    const road=ray.intersectObjects(asphalt,false)[0];
    assert.ok(road&&Math.abs(p.y-road.point.y)<.003,'tire support at '+s);
  }
});

test('the Fremont fork and running lane descend through the USGS 2023 upper roadway strips',()=>{
  const root=new THREE.Group();buildApproachRoad(addMesh,root);root.updateMatrixWorld(true);
  const asphalt=root.children[0].children.filter(m=>m.isMesh&&!m.isInstancedMesh&&m.material.color.getHexString()==='738587');
  const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
  for(const [m,elevation] of [[0,40.84],[50,39.56],[100,37.35],[150,34.39],[180,32.63],[195,31.83],
    [205.1,31.27],[215,30.80],[230,30.09],[250,29.22],[275,28.29],[300,27.37],[350,25.48],[400,23.71],[430,22.72],[475,21.36]]){
    const distance=fremontFork+.06*m,p=westboundExitPose(distance);
    assert.ok(Math.abs((p.y-.031)/.06+8.145-elevation)<.04,'upper roadway elevation at '+m);
  }
  let prior=westboundExitPose(fremontFork-1);
  for(let d=fremontFork-.994;d<fremontFork+475*.06;d+=.006){
    const p=westboundExitPose(d),grade=(p.y-prior.y)/Math.hypot(p.x-prior.x,p.z-prior.z);
    assert.ok(grade<=.001&&grade>-.07,'continuous downhill grade at '+d+' '+grade);
    prior=p;
  }
  for(let m=-15;m<475;m+=1.39){
    const d=fremontFork+.06*m,p=westboundExitPose(d);
    for(const offset of [-.054,0,.054]){
      const x=p.x+Math.sin(p.heading)*offset,z=p.z+Math.cos(p.heading)*offset;
      ray.set(new THREE.Vector3(x,p.y+.06,z),down);ray.far=.12;
      const hit=ray.intersectObjects(asphalt,false)[0];
      assert.ok(hit&&Math.abs(hit.point.y-westboundPavementHeight(d,x,z))<.00035,'wheel on poured pavement at '+[m,offset]);
    }
  }
});

test('four approach traffic batches seat both axles on the supported freeway slabs',()=>{
  const root=new THREE.Group();
  const update=buildApproachRoad(addMesh,root);
  const traffic=root.children[0].children.filter(o=>o instanceof THREE.InstancedMesh);
  assert.equal(traffic.length,4);
  const matrix=new THREE.Matrix4();
  traffic[0].getMatrixAt(0,matrix);
  const before=matrix.clone();
  update(3.71);
  traffic[0].getMatrixAt(0,matrix);
  assert.ok(!before.equals(matrix));
  assert.ok(traffic.every(o=>o.count===15&&o.instanceMatrix.array.every(Number.isFinite)));
  root.updateMatrixWorld(true);
  const road=root.children[0].children.filter(m=>m.geometry?.hasAttribute('roadExposure')&&!m.geometry.userData.roadPaint);
  const down=new THREE.Vector3(0,-1,0);
  for(const batch of traffic){
    const pos=batch.geometry.attributes.position;
    batch.geometry.computeBoundingBox();
    const treads=new Map();
    for(let i=0;i<pos.count;i++)if(pos.getY(i)<batch.geometry.boundingBox.min.y+1e-6){
      const tread=new THREE.Vector3().fromBufferAttribute(pos,i);
      treads.set(tread.toArray().join(','),tread);
    }
    for(let i=0;i<batch.count;i++){
      batch.getMatrixAt(i,matrix);
      for(const tread of treads.values()){
        const wheel=tread.clone().applyMatrix4(matrix);
        const ray=new THREE.Raycaster(wheel.clone().addScaledVector(down,-.02),down,0,.04);
        assert.ok(ray.intersectObjects(road,false).some(hit=>Math.abs(hit.point.y-wheel.y)<.001),
          'both axles follow the approach slab at '+wheel.toArray());
      }
    }
  }
  const piers=root.children[0].children.filter(o=>o.name==='Concrete pier');
  assert.ok(piers.length>100);
  assert.ok(piers.every(o=>o.scale.y>.09&&Number.isFinite(o.position.y)));
});

test('the Skyway traffic bounds survive lane wraps and cull all four batches from the Fremont windshield',()=>{
  const root=new THREE.Group(),update=buildApproachRoad(addMesh,root);
  root.updateMatrixWorld(true);
  const batches=root.getObjectsByProperty('isInstancedMesh',true);
  assert.equal(batches.length,4);
  const matrix=new THREE.Matrix4(),car=new THREE.Sphere();
  for(const t of [0,3.71,113.7,251,409,10303.24]){
    update(t);
    for(const batch of batches){
      assert.equal(batch.frustumCulled,true);
      for(let i=0;i<batch.count;i++){
        batch.getMatrixAt(i,matrix);car.copy(batch.geometry.boundingSphere).applyMatrix4(matrix);
        assert.ok(car.center.distanceTo(batch.boundingSphere.center)+car.radius<=batch.boundingSphere.radius);
      }
    }
  }
  const frustum=c=>{
    c.updateMatrixWorld();
    return new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse));
  };
  const camera=new THREE.PerspectiveCamera(52,1200/704,.013,1800);
  const {eye,look}=driverPose('bridge',251);
  camera.position.set(eye.x,eye.y,eye.z);camera.lookAt(look.x,look.y,look.z);placePassenger(camera,'sedan');
  camera.rotateY(-8*Math.PI/180);camera.rotateX(-.035);
  const windshield=frustum(camera);
  assert.ok(batches.every(batch=>!windshield.intersectsObject(batch)));
  update(251);
  const lightCamera=new THREE.OrthographicCamera(-.4,.4,.4,-.4,.01,100);
  for(const batch of batches){
    batch.getMatrixAt(0,matrix);car.copy(batch.geometry.boundingSphere).applyMatrix4(matrix);
    for(const c of [camera,lightCamera]){
      c.position.copy(car.center).add(new THREE.Vector3(0,3,1));c.lookAt(car.center);
      const visible=frustum(c);
      assert.ok(visible.intersectsSphere(car)&&visible.intersectsObject(batch));
    }
  }
});

test('offscreen Skyway traffic skips matrix writes and catches up on paused reentry, raycasts and shadow requests',()=>{
  const root=new THREE.Group(),update=buildApproachRoad(addMesh,root);
  root.updateMatrixWorld(true);
  const streams=root.getObjectsByProperty('isInstancedMesh',true);
  const matrices=()=>streams.map(m=>m.instanceMatrix.array.slice());
  const versions=()=>streams.map(m=>m.instanceMatrix.version);
  update(27.25);const expected=matrices();
  const marker=new THREE.Matrix4();
  streams[0].getMatrixAt(0,marker);
  const target=streams[0].geometry.boundingSphere.center.clone().applyMatrix4(marker);
  update(0);const initial=matrices(),unchanged=versions();
  const camera=new THREE.PerspectiveCamera(52,1200/704,.013,1800);
  const {eye,look}=driverPose('bridge',251);
  camera.position.set(eye.x,eye.y,eye.z);camera.lookAt(look.x,look.y,look.z);
  placePassenger(camera,'sedan');camera.rotateY(-8*Math.PI/180);camera.rotateX(-.035);
  const hidden=camera.clone();
  for(const t of [251,14000,0,27.25])update(t,camera);
  assert.deepEqual(versions(),unchanged);assert.deepEqual(matrices(),initial);
  camera.lookAt(target);update(27.25,camera);
  assert.deepEqual(matrices(),expected);
  const resumed=versions();assert.deepEqual(resumed,unchanged.map(v=>v+1));
  update(27.25,camera);assert.deepEqual(versions(),resumed);
  update(0);update(27.25,hidden);
  const beforeRay=versions();
  const ray=new THREE.Raycaster(target.clone().add(new THREE.Vector3(0,1,0)),new THREE.Vector3(0,-1,0),0,2);
  assert.ok(ray.intersectObject(streams[0]).some(hit=>hit.instanceId===0));
  assert.deepEqual(matrices(),expected);
  assert.deepEqual(versions(),beforeRay.map(v=>v+1));
  update(0);streams[0].castShadow=true;update(27.25,hidden);
  assert.deepEqual(matrices(),expected);
});

test('each display is installed at the recorded land site with its own bearing and grounded maintenance rack',()=>{
  const root=new THREE.Group(),font=new FontLoader().parse(fontData);
  const ads=shuffleBillboardAds(billboardSites.length,()=>.5);
  ads.splice(0,5,'yahoo','coke','anthropic','spacex','palantir');
  const group=buildApproachBillboards(addMesh,root,font,ads);
  assert.equal(group.children.length,billboardSites.length+waterfrontKioskSites.length);
  assert.equal(group.children.filter(s=>s.userData.location.corridor==='I-80').length,4);
  for(const [i,billboard] of group.children.slice(0,billboardSites.length).entries()){
    const site=billboardSites[i];
    assert.equal(billboard.name,site.name);
    assert.deepEqual(billboard.position.toArray(),[site.x,site.y,site.z]);
    assert.equal(billboard.rotation.y,site.yaw);
    assert.equal(billboard.userData.artwork,ads[i]);
    assert.ok(site.z<0&&site.y>site.footY);
    assert.ok(site.source.startsWith('https://'));
    if(site.corridor==='I-80'){
      assert.deepEqual([site.x,site.z],bayReliefPosition(site.longitude,site.latitude));
      assert.ok(site.z < -90);
    }else{
      assert.ok(site.x>-54&&site.x<28&&site.z<0);
    }
    if(site.mounting==='wall')assert.ok(billboard.getObjectByName('Wall mounting plate'));
    else assert.ok(billboard.getObjectByName('Maintenance catwalk'));
    assert.equal(billboard.getObjectByName('Chord mounting shoe'),undefined);
  }
  const [yahoo,coke,anthropic,spacex,palantir]=['yahoo','coke','anthropic','spacex','palantir'].map(ad=>group.children.find(s=>s.userData.artwork===ad).getObjectByName('Printed artwork'));
  const vacancy=yahoo.getObjectByName('VACANCY');
  assert.ok(vacancy.userData.signLight[0]>vacancy.userData.signLight[1]);
  assert.ok(yahoo.children.some(mesh=>mesh.userData.signLight?.[1]>.8),'Yahoo chase bulbs include a bright green arrow');
  const cokeFaces=coke.children.filter(o=>o.type==='Group');
  assert.equal(cokeFaces.length,2);
  for(const face of cokeFaces)assert.ok(face.getObjectByName('Coca-Cola script').userData.signLight[0]>.8);
  assert.ok(anthropic.children.some(mesh=>mesh.userData.signLight?.[0]===.29));
  assert.equal(Math.abs(cokeFaces[0].rotation.y-cokeFaces[1].rotation.y),Math.PI);
  assert.equal(anthropicCopy,'Building an equitable future, one multi-trillion dollar IPO at a time');
  assert.ok(anthropic.getObjectByName('Building an equitable future,'));
  assert.ok(anthropic.getObjectByName('one multi-trillion dollar IPO at a time'));
  assert.ok(spacex.getObjectByName(spaceXCopy));
  assert.equal(palantirCopy,"Reliable. Dependable. You're Experiencing Compassionate Data Monitoring");
  for(const line of palantirLines)assert.ok(palantir.getObjectByName(line));
  const portrait=palantir.getObjectByName('Alex Karp portrait');
  assert.match(portrait.userData.credit,/Benamischarfstein.*CC BY-SA 4.0/);
  root.updateMatrixWorld(true);
  const baked=bakeBlocks([portrait],new THREE.MeshStandardMaterial({vertexColors:true}))[0];
  const pigments=baked.geometry.getAttribute('color');
  assert.ok(new Set(pigments.array).size>150);
  assert.ok(pigments.count>=48*48);
});

test('a page shares one set of posters and reshuffles each ordinary deck without replacement',()=>{
  const deckSize=5+extraBillboardAds.filter(ad=>ad!=='apple'&&ad!=='all-in').length;
  const first=shuffleBillboardAds(2*deckSize,()=>.5);
  assert.equal(new Set(first.slice(0,deckSize)).size,deckSize);
  assert.equal(new Set(first.slice(deckSize)).size,deckSize);
  assert.equal(first.slice(0,deckSize).filter(ad=>ad==='waymo').length,1);
  const next=shuffleBillboardAds(2*deckSize,()=>.5,first);
  assert.ok(next.every((ad,i)=>ad!==first[i]));
  const font=new FontLoader().parse(fontData);
  const layouts=Array.from({length:2},()=>buildApproachBillboards(addMesh,new THREE.Group(),font).children.map(site=>site.userData.artwork));
  assert.deepEqual(layouts[0],layouts[1]);
});

test('the two rare editions are independent one-percent draws and each occupies at most one site',()=>{
  for(const [apple,allIn] of [[.009,.009],[.009,.01],[.01,.009],[.01,.01]]){
    const draws=[apple,allIn];
    const layout=shuffleBillboardAds(26,()=>draws.shift()??.5);
    assert.equal(layout.filter(ad=>ad==='apple').length,Number(apple<.01));
    assert.equal(layout.filter(ad=>ad==='all-in').length,Number(allIn<.01));
  }
});

test('reloading the module in the same tab keeps mounts fixed and changes every creative',async()=>{
  const saved=new Map(),font=new FontLoader().parse(fontData);
  const priorWindow=globalThis.window,priorRandom=Math.random;
  globalThis.window={sessionStorage:{getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)}};
  Math.random=()=>.5;
  try{
    const pages=[];
    for(const page of [1,2]){
      const fresh=await import('../app/approach-billboards.ts?reload='+page);
      pages.push(fresh.buildApproachBillboards(addMesh,new THREE.Group(),font).children);
    }
    assert.deepEqual(pages[0].map(s=>s.position.toArray()),pages[1].map(s=>s.position.toArray()));
    assert.ok(pages[0].every((s,i)=>s.userData.artwork!==pages[1][i].userData.artwork));
  }finally{
    Math.random=priorRandom;
    if(priorWindow===undefined)delete globalThis.window;else globalThis.window=priorWindow;
  }
});

test('road and kiosk layouts select different complete prints for every illustrated edition',async()=>{
  const texture=sharp(new URL('../public/billboard-editions.webp',import.meta.url).pathname.replaceAll('%20',' '));
  const meta=await texture.metadata();assert.deepEqual([meta.width,meta.height],[2120,2848]);
  const regions=new Set();
  for(const ad of extraBillboardAds)for(const portrait of [false,true]){
    const front=renderBillboardEdition(ad,portrait?.048:1.2,portrait?.121:.42,new THREE.Group(),addMesh,portrait);
    assert.equal(front.name,billboardCaptions[ad]);
    const uv=front.geometry.getAttribute('billboardPrint');
    const box=new THREE.Box2().setFromPoints(Array.from({length:4},(_,i)=>new THREE.Vector2(uv.getX(i),uv.getY(i))));
    const left=Math.round(box.min.x*meta.width),top=Math.round((1-box.max.y)*meta.height);
    const width=Math.round((box.max.x-box.min.x)*meta.width),height=Math.round((box.max.y-box.min.y)*meta.height);
    assert.deepEqual([width,height],[portrait?132:896,340]);
    const region=[left,top,width,height].join(',');assert.ok(!regions.has(region));regions.add(region);
    if(ad==='waymo'){
      // Each physical paper has its own queue composition. Sample the dark
      // outlines in all six road heads or the four staggered kiosk heads.
      const heads=portrait?[[37.6,126.8],[65.6,157.5],[36.0,190.5],[82.2,224.8]]:
        [[85.7,199],[167.1,212.8],[271.8,201],[364.4,208.5],[457.8,199.5],[567.8,205]];
      const radius=portrait?7:12;
      for(const [x,y] of heads){
        const pixels=await texture.clone().extract({left:left+Math.round(x)-radius,top:top+Math.round(y)-radius,
          width:radius*2,height:radius*2}).removeAlpha().raw().toBuffer();
        let ink=0;
        for(let px=0;px<pixels.length;px+=3)if(pixels[px]<100&&pixels[px+1]<115)ink++;
        assert.ok(ink>(portrait?12:55),'driver silhouette at '+[x,y]);
      }
    }
    const swatch=await texture.clone().extract({left,top,width,height}).resize(40,32).raw().toBuffer();
    assert.ok(new Set(swatch).size>32,ad+' print must contain readable light/dark separation');
  }
});

test('the Ferry Loop rack presents one clear print surface above the hotel terrace from the published camera',async()=>{
  const {mappedBuildings}=await import('../app/sf-map.ts');
  const {buildingCharacter}=await import('../app/building-character.ts');
  const font=new FontLoader().parse(fontData),scene=new THREE.Group(),hotel=new THREE.Group();
  let roof;
  for(const b of mappedBuildings.filter(b=>b.name==='1 Hotel San Francisco')){
    const detail=buildingCharacter(b,mappedBuildings,font).root;
    if(b.id===1487225647)roof=detail.getObjectByName('Surveyed hotel roof');
    hotel.add(detail);
  }
  assert.ok(roof);
  scene.add(hotel);
  const boards=buildApproachBillboards(addMesh,scene,font,billboardSites.map(()=> 'a16z'));
  const rack=boards.getObjectByName('Market · Ferry Loop long roof face'),art=rack.getObjectByName('Printed artwork');
  const sheet=art.children.find(m=>m.geometry?.hasAttribute('billboardPrint'));
  scene.updateMatrixWorld(true);
  const origin=new THREE.Vector3(-1.2680929023,19.5749526702,45.7328221830);
  const ray=new THREE.Raycaster();
  for(let i=0;i<13;i++)for(let j=0;j<9;j++){
    const target=sheet.localToWorld(new THREE.Vector3(-.598+1.196*i/12,-.208+.416*j/8,0));
    const depth=target.distanceTo(origin);ray.set(origin,target.sub(origin).normalize());ray.far=depth+.022;
    const hits=ray.intersectObjects([hotel,rack],true);
    assert.equal(hits[0]?.object,sheet,`corner or terrace obstructs sample ${i}/${j}`);
    assert.ok(hits.every(h=>h.object===sheet),'no competing front-facing metal under the print');
  }
  let feet=0;
  rack.traverse(o=>{
    if(o.name!=='Rack bearing foot')return;
    feet++;const sole=o.getWorldPosition(new THREE.Vector3());sole.y-=.008;
    for(const corner of [[-.021,-.021],[-.021,.021],[.021,-.021],[.021,.021]]){
      const pt=new THREE.Vector3(corner[0],0,corner[1]).applyAxisAngle(new THREE.Vector3(0,1,0),rack.rotation.y).add(sole);
      ray.set(new THREE.Vector3(pt.x,sole.y+.5,pt.z),new THREE.Vector3(0,-1,0));ray.far=1;
      const hit=ray.intersectObject(hotel,true)[0];
      assert.ok(hit?.object===roof&&Math.abs(hit.point.y-sole.y)<.0001,'bearing lands on the roof clear of plants and railings');
    }
  });
  assert.equal(feet,8);
});


test('the neighboring Ferry Loop rack bears on solid concrete beside the ventilation grille',async()=>{
  const {addSurveyBlocks}=await import('../app/survey-blocks.ts');
  const root=new THREE.Group();
  addSurveyBlocks((g,c,x,y,z)=>addMesh(g,c,x,y,z,root));
  const vent=root.getObjectByName('Don Chee Way Muni vent structure');
  assert.ok(vent);
  const font=new FontLoader().parse(fontData);
  const boards=buildApproachBillboards(addMesh,root,font,billboardSites.map(()=> 'a16z'));
  const rack=boards.getObjectByName('Market · Ferry Loop neighboring face');
  root.updateMatrixWorld(true);
  const feet=rack.getObjectsByProperty('name','Rack bearing foot');
  assert.equal(feet.length,8);
  for(const foot of feet)for(const u of [-.021,.021])for(const v of [-.021,.021]){
    const sole=foot.getWorldPosition(new THREE.Vector3());
    sole.add(new THREE.Vector3(u,-.008,v).applyAxisAngle(new THREE.Vector3(0,1,0),rack.rotation.y));
    const ray=new THREE.Raycaster(sole.clone().add(new THREE.Vector3(0,.03,0)),new THREE.Vector3(0,-1,0),0,.04);
    const hit=ray.intersectObject(vent)[0];
    assert.ok(hit&&Math.abs(hit.point.y-sole.y)<.0001);
  }
});
