import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { createLandscape } from '../app/landscape.ts';
import { pacificLighting } from '../app/lighting.ts';
import { sfMap, mappedBuildings, center } from '../app/sf-map.ts';
import { streetPose } from '../app/streets.ts';
import {openingCamera,orbitOffset} from '../app/camera.ts';
import { bridgeLayout, bridgePoint } from '../app/bridge-layout.ts';

test('detailed geometry stays finite and uses batched rendering',()=>{
  const scene=createLandscape();let meshes=0,windows=0;
  scene.root.traverse(o=>{if(o instanceof THREE.Mesh||o instanceof THREE.Points){if(o instanceof THREE.Mesh)meshes++;for(const v of o.geometry.attributes.position.array)assert.ok(Number.isFinite(v));if(o instanceof THREE.InstancedMesh){windows+=o.count;for(const v of o.instanceMatrix.array)assert.ok(Number.isFinite(v));}}});
  let reliefMeshes=0;scene.relief.root.traverse(o=>{if(o instanceof THREE.Mesh)reliefMeshes++;});
  assert.ok(reliefMeshes>0 && reliefMeshes<110,'Regional terrain stays spatially batched');
  const extraVessels=scene.ferries.length-3;
  for(const boat of scene.ferries)assert.equal(boat.children.filter(child=>child.isMesh).length,1,boat.name+' hull and lettering share a draw');
  assert.ok(meshes-reliefMeshes-extraVessels<240,`Too many separately culled waterfront batches: ${meshes-reliefMeshes}`);assert.ok(scene.architectureChunks.length>20);assert.ok(windows>3000);
  assert.equal(scene.hitTargets.length,3);assert.equal(scene.clockHands.length,4);
  for(const name of ['Hi Dive',"Red's Java House",'Pier 24','Pier 26','Pier 28','Ferry Building hall',...['1181064591','1181064592','1181064594'].map(id=>'Pier 3 boarding shelter '+id)])assert.ok(scene.root.getObjectByName(name),name);
  // A low orbit now passes behind the bridge and offices at a visitor's
  // chosen pitch. The camera is free to pass through their geometry.
  scene.root.updateMatrixWorld(true);
  const target=new THREE.Vector3(...openingCamera.target),ray=new THREE.Raycaster(),offset=new THREE.Vector3();
  const chunks=scene.architectureChunks.map(mesh=>({mesh,box:mesh.geometry.boundingBox}));
  for(const lens of [openingCamera.desktop,openingCamera.mobile]){
    const radius=Math.hypot(lens.distance,lens.elevation);
    const pitch=Math.atan2(lens.elevation,lens.distance)-.095;
    let obstructed=false;
    for(let degrees=0;degrees<360;degrees+=3){
      orbitOffset(lens,degrees*Math.PI/180,-.095,offset);
      assert.ok(Math.abs(offset.y-radius*Math.sin(pitch))<1e-8);
      assert.ok(Math.abs(offset.length()-radius)<1e-8);
      if(!obstructed){
        const eye=target.clone().add(offset);ray.set(eye,offset.clone().normalize().negate());ray.far=radius-4.5;
        obstructed=ray.intersectObjects(chunks.filter(c=>ray.ray.intersectsBox(c.box)).map(c=>c.mesh),false).length>0;
      }
    }
    assert.ok(obstructed,'A building can pass through the sightline during a level orbit');
  }
});
test('Pacific daylight and standard time are independent of the visitor timezone',()=>{
  for(const [date,hour,phase] of [['2026-09-09T19:00:00Z',12,'day'],['2026-09-10T07:00:00Z',0,'night'],['2026-12-09T20:00:00Z',12,'day'],['2026-12-10T08:00:00Z',0,'night']]){
    const light=pacificLighting(new Date(date));assert.equal(light.hours,hour);assert.equal(light.phase,phase);
  }
});
test('Pacific clock handles both daylight-saving transitions',()=>{
  assert.equal(pacificLighting(new Date('2026-03-08T09:59:00Z')).hours,1);
  assert.equal(pacificLighting(new Date('2026-03-08T10:01:00Z')).hours,3);
  assert.equal(pacificLighting(new Date('2026-11-01T08:30:00Z')).hours,1);
  assert.equal(pacificLighting(new Date('2026-11-01T09:30:00Z')).hours,1);
});
test('sunset interpolates through warmer light into night',()=>{
  const day=pacificLighting(new Date('2026-09-09T22:00:00Z'));
  const evening=pacificLighting(new Date('2026-09-10T02:15:00Z'));
  const night=pacificLighting(new Date('2026-09-10T05:00:00Z'));
  assert.ok(day.night<evening.night);assert.ok(evening.night<night.night);
  assert.notEqual(day.sky,evening.sky);assert.notEqual(evening.sky,night.sky);
  assert.ok(day.sunIntensity>night.sunIntensity);
});

// A square bounding box fills the water inside the C-shaped Ferry Plaza apron.
// Triangulate its surveyed footprint and compare it to each rotated vessel.
function overlapConvex(a,b){
  for(const polygon of [a,b])for(const [i,point] of polygon.entries()){
    const next=polygon[(i+1)%polygon.length];
    const normal=new THREE.Vector2(point.y-next.y,next.x-point.x);
    const u=a.map(p=>p.dot(normal)),v=b.map(p=>p.dot(normal));
    if(Math.max(...u)<Math.min(...v)||Math.max(...v)<Math.min(...u))return false;
  }
  return true;
}
test('ferries clear the surveyed piers, bridge caissons and each other through the full service cycle',async()=>{
  const {ferryPose,ferryCycle}=await import('../app/motion.ts');
  const world=createLandscape();
  const shapes=sfMap.piers.filter(p=>p.closed).flatMap(p=>{
    const ring=p.p.map(([x,z])=>new THREE.Vector2(x,z));
    return THREE.ShapeUtils.triangulateShape(ring,[]).map(face=>{
      const vertices=face.map(i=>ring[i]);
      return {vertices,box:new THREE.Box2().setFromPoints(vertices)};
    });
  });
  const dimensions=world.ferries.map(vessel=>{
    const sample=vessel.clone();sample.position.set(0,0,0);sample.rotation.set(0,0,0);
    return new THREE.Box3().setFromObject(sample,true);
  });
  assert.equal(dimensions.length,8);
  for(let t=0;t<=ferryCycle;t+=.2){
    const hulls=[];
    for(const [i,box] of dimensions.entries()){
      const pose=ferryPose(t,i),s=Math.sin(pose.heading),c=Math.cos(pose.heading);
      const {min,max}=box;
      const hull=[[min.x,min.z],[min.x,max.z],[max.x,max.z],[max.x,min.z]].map(([x,z])=>
        new THREE.Vector2(pose.x+c*x+s*z,pose.z-s*x+c*z));
      const bounds=new THREE.Box2().setFromPoints(hull);
      assert.ok(max.y+pose.y<3.4,'Mast under the bridge deck');
      for(const pier of shapes)if(bounds.intersectsBox(pier.box)){
        assert.ok(!overlapConvex(hull,pier.vertices),world.ferries[i].name+' at '+t);
      }
      for(const tower of bridgeLayout.towers){
        const p=bridgePoint(0,tower);
        assert.ok(bounds.distanceToPoint(new THREE.Vector2(p.x,p.z))>1.5,'Bridge caisson clearance');
      }
      for(const other of hulls)assert.ok(!overlapConvex(other,hull),'Two vessels overlap at '+t);
      hulls.push(hull);
    }
  }
});
test('birds travel, bank and flap rather than translating a static flock',async()=>{
  const {birdPose}=await import('../app/motion.ts');
  for(let i=0;i<7;i++){
    const a=birdPose(0,i),b=birdPose(7,i);
    assert.ok(Math.hypot(b.x-a.x,b.z-a.z)>2);
    assert.notEqual(a.flap,b.flap);assert.notEqual(a.heading,b.heading);
    for(const value of Object.values(b))assert.ok(Number.isFinite(value));
  }
});

test('San Francisco footprint positions preserve the waterfront skyline order',()=>{
  assert.ok(mappedBuildings.length>700);
  const find=name=>mappedBuildings.find(b=>b.name===name);
  assert.ok(center(find('Salesforce Tower').p)[0]<center(find('San Francisco Ferry Building').p)[0]);
  assert.ok(center(find('Transamerica Pyramid').p)[0]>center(find('San Francisco Ferry Building').p)[0]);
  assert.ok(find('Salesforce Tower').h>find('Transamerica Pyramid').h);
});
test('street traffic follows both curved carriageways without lane jumps',()=>{
  for(const direction of [-1,1]){
    let last=streetPose(-65,direction);
    for(let x=-64.95;x<65;x+=.05){const p=streetPose(x,direction);assert.ok(Number.isFinite(p.heading));assert.ok(Math.abs(p.z-last.z)<.6,`Road discontinuity at ${x}`);last=p;}
  }
  assert.ok(Math.abs(streetPose(-60).z-streetPose(0).z)>2);
});

test('Bay Bridge follows the mapped crossing and has two full suspension spans',()=>{
  const end=bridgePoint(0,bridgeLayout.length);
  assert.ok(Math.hypot(end.x+14.3286,end.z-160.9848)<.001);
  assert.equal(bridgeLayout.towers.length,4);
  assert.ok(Math.abs((bridgeLayout.towers[1]-bridgeLayout.towers[0])/.06-704.1)<1);
  assert.ok(bridgePoint(0,36.85).x<-45);
  assert.ok(bridgePoint(0,36.85).z>10);
});


test('the plaza opening frames the clock, bay and eastern suspension towers on desktop and phone',async()=>{
  const {openingLens,openingYaw}=await import('../app/camera.ts');
  const {harryBridgesGround}=await import('../app/curb-survey.ts');
  const {waterSurface}=await import('../app/water-surface.ts');
  const city=createLandscape();
  city.root.updateMatrixWorld(true);
  const westDial=city.clockHands.map(h=>h.minute.getWorldPosition(new THREE.Vector3())).sort((a,b)=>a.z-b.z)[0];
  const flag=city.ferryFlag.getWorldPosition(new THREE.Vector3());
  const plazaHeight=harryBridgesGround(0,-5);assert.ok(Number.isFinite(plazaHeight));
  const landmarks=[
    ['clock',westDial],['flag',flag],['plaza',new THREE.Vector3(0,plazaHeight,-5)],
    ['bay',new THREE.Vector3(-13,waterSurface.level,50)],
    ...bridgeLayout.towers.slice(2).map((distance,i)=>{
      const {x,z}=bridgePoint(0,distance);
      return ['eastern tower '+i,new THREE.Vector3(x,9.55,z)];
    }),
  ];
  let widescreen;
  for(const [width,height] of [[1440,950],[1010,1031],[725,1030],[390,844],[1920,1080],[2560,1080],[3200,900]]){
    const lens=openingLens(width,height),target=new THREE.Vector3(...openingCamera.target);
    const camera=new THREE.PerspectiveCamera(20,width/height,.35,1800);
    orbitOffset(lens,openingYaw(width,height),0,camera.position);
    camera.position.add(target);camera.lookAt(target);
    camera.setFocalLength(lens.focalLength*openingCamera.zoom);camera.updateMatrixWorld();
    const screen={};
    for(const [name,point] of landmarks){
      const p=screen[name]=point.clone().project(camera);
      assert.ok(Math.abs(p.x)<.9&&Math.abs(p.y)<.92&&p.z>-1&&p.z<1,`${name} cropped at ${width}×${height}`);
      const toward=point.clone().sub(camera.position),distance=toward.length();
      const tower=name.startsWith('eastern tower');
      const ray=new THREE.Raycaster(camera.position,toward.normalize(),0,distance+(tower?.01:-.04));
      const nearby=city.architectureChunks.filter(m=>ray.ray.intersectsBox(m.geometry.boundingBox));
      const first=ray.intersectObjects(nearby,false)[0];
      if(tower){
        // The sightline now terminates inside the gallery's central upright.
        assert.ok(first,`${name} gallery missing at ${width}×${height}`);
        const local=first.point.clone().sub(point).applyAxisAngle(new THREE.Vector3(0,1,0),-bridgeLayout.angle);
        assert.ok(Math.abs(local.x)<.042&&Math.abs(local.z)<.086&&Math.abs(local.y)<.051,
          `${name} hidden before its gallery at ${width}×${height}`);
      }else assert.equal(first,undefined,`${name} hidden by architecture at ${width}×${height}`);
    }
    assert.ok(Math.abs(screen.clock.x)<.12&&screen.clock.y>0,'Clock centered above the plaza');
    assert.ok(screen.plaza.y<-.2&&screen.bay.y>screen.plaza.y,'Plaza foreground leads into the bay');
    assert.ok(screen.flag.y>screen.clock.y+.20,'Clock tower has a distinct silhouette');
    assert.ok(screen['eastern tower 0'].x>screen['eastern tower 1'].x&&screen['eastern tower 1'].x>screen.clock.x+.10*Math.min(1,(16/9)/(width/height)),
      'Both eastern bridge towers extend into the bay to the right of the clock');
    if(width/height===16/9)widescreen=screen;
    if(width/height>16/9){
      for(const [name,point] of Object.entries(screen))
        assert.ok(Math.abs(point.y-widescreen[name].y)<1e-6,`Ultrawide crop moved ${name} at ${width}×${height}`);
    }
  }
});


test('cut-paper walkers keep finite transforms while their arms and feet move',async()=>{
  const {createPeople}=await import('../app/people.ts');const crowd=createPeople();
  for(let i=0;i<22;i++)crowd.update(i,i*.3,0,0,i%2?1:-1);
  const before=crowd.group.children.map(mesh=>Array.from(mesh.instanceMatrix.array));
  for(let i=0;i<22;i++)crowd.update(i,i*.3,0,.3,i%2?1:-1);
  crowd.flush();
  crowd.group.children.forEach((mesh,index)=>{for(const v of mesh.instanceMatrix.array)assert.ok(Number.isFinite(v));assert.notDeepEqual(Array.from(mesh.instanceMatrix.array),before[index]);});
  assert.equal(crowd.heads.count,22);assert.ok(crowd.bodies.instanceColor);
});


test('ferry hulls and wakes share the waterfront mist bank and one weather-driven marine horizon',()=>{
  const world=createLandscape();
  const materials=new Set();
  for(const boat of world.ferries){
    const [skin]=boat.children;
    assert.equal(boat.children.length,1);
    assert.ok(skin.material.vertexColors);
    const paint=skin.geometry.getAttribute('color');
    assert.equal(paint.count,skin.geometry.getAttribute('position').count);
    const pigments=new Set();
    for(let i=0;i<paint.count;i++)pigments.add(`${paint.getX(i)},${paint.getY(i)},${paint.getZ(i)}`);
    assert.ok(pigments.size>12,'The complete ferry palette survives the batch');
    materials.add(skin.material);
  }
  materials.add(world.waterMaterial);
  for(const material of materials){
    const shader={uniforms:{},vertexShader:'#include <begin_vertex>\n#include <project_vertex>',fragmentShader:'#include <fog_fragment>'};
    material.onBeforeCompile(shader,{});
    assert.equal(shader.uniforms.edgeFogColor,world.edgeFogColor);
    assert.match(shader.vertexShader,/modelMatrix\*harborWorld/);
    assert.equal(shader.uniforms.bayHorizon,world.bayHorizon);
    assert.equal(shader.uniforms.seaMistBank,world.seaMist);
    assert.match(shader.fragmentShader,/seaMistBank.x\*below\*depth/);
    assert.match(shader.fragmentShader,/smoothstep\(95\.,465\.,fogFar\)/);
    assert.match(shader.fragmentShader,/mix\(gl_FragColor.rgb,bayHorizon,distanceMist\)/);
    assert.doesNotMatch(shader.fragmentShader,/#include <fog_fragment>|float edgeHaze/);
  }
  assert.equal(world.fremontPassengerSlot,world.walkerCount+world.residentPositions.length+4);
  assert.equal(world.fremontHallSlot,world.fremontPassengerSlot+1);
  assert.equal(world.arcadeVisitorSlot,world.fremontHallSlot+1);
  assert.ok(world.people.isHidden(world.arcadeVisitorSlot));
  assert.equal(world.cafeStaffSlot,world.arcadeVisitorSlot+1);
  assert.equal(world.seatStart,world.cafeStaffSlot+1);
  assert.ok(world.people.isHidden(world.fremontHallSlot));
  const hallGlass=world.root.getObjectByName('Fremont Muni plaza / Bay E shelter glass');
  world.updateFremontDoor(1);assert.equal(hallGlass.morphTargetInfluences[0],1);
  world.updateFremontDoor(0);assert.equal(hallGlass.morphTargetInfluences[0],0);
  assert.equal(world.courtyardSlot,world.seatStart+world.pier14Visitors.length);
  assert.equal(world.foundrySlot,world.courtyardSlot+1);
  assert.equal(world.poetryGardenSlot,world.foundrySlot+1);
  assert.equal(world.cafeVisitorSlot,world.poetryGardenSlot+1);
  assert.equal(world.fremontCrossingStart,world.cafeVisitorSlot+1);
  assert.equal(world.paystationSlot,world.fremontCrossingStart+2);
  assert.equal(world.parkTowerSlot,world.paystationSlot+1);
  assert.equal(world.spearLoungeSlot,world.folgerVisitorSlot+1);
  assert.equal(world.folgerOfficeSlot,world.spearLoungeSlot+1);
  assert.equal(world.walkerHeads.count,world.folgerOfficeSlot+1);
  assert.ok(world.root.getObjectByName('Folger · Howard lobby entrance leaf')?.children[0]);
  assert.ok(world.root.getObjectByName('The Crossing · woven sports nets')?.material.transparent);
  const parkDoorGlass=world.root.getObjectByName('Park Tower / Howard entrance glass');
  assert.ok(parkDoorGlass?.material.transparent && !parkDoorGlass.material.depthWrite);
  const pyxis=world.ferries[0],positions=pyxis.children[0].geometry.getAttribute('position');
  const version=positions.version;
  world.updatePyxisBoardingDoor(pyxis,1);
  assert.equal(positions.version,version+1,'Opening the ship moves the door in the final single-draw hull');
  const matrix=new THREE.Matrix4(),position=new THREE.Vector3();
  world.residentPositions.forEach((anchor,i)=>{
    world.walkerHeads.getMatrixAt(i+world.walkerCount,matrix);position.setFromMatrixPosition(matrix);
    assert.ok(Math.abs(position.x-anchor.x)<.05);
    assert.ok((position.y-anchor.y)/.06>1.38 && (position.y-anchor.y)/.06<1.73);
  });
});


test('regional city views reuse geometry and exclude most of the full city',async()=>{
  const {createCityVignette}=await import('../app/landscape.ts');
  const full=createLandscape();
  const fullWindows=full.root.children.find(o=>o instanceof THREE.InstancedMesh&&o.material===full.windowMaterial);
  const originalGlow=fullWindows.geometry.getAttribute('windowGlow').array.slice();
  const byTransform=new Map(),sourceMatrix=new THREE.Matrix4();
  for(let i=0;i<fullWindows.count;i++){fullWindows.getMatrixAt(i,sourceMatrix);byTransform.set(sourceMatrix.elements.join(','),originalGlow[i]);}
  for(const variant of ['street','plaza']){
    const view=createCityVignette(variant);
    for(const name of ['201 Spear / entrance glazing and canopy','One Steuart Lane · Howard terrace guard']){
      const original=full.root.getObjectByName(name),copy=view.root.getObjectByName(name);
      assert.ok(original?.isMesh && original.material.transparent && !original.material.depthWrite,name);
      if(variant==='street'){
        assert.ok(copy?.material.transparent && copy.material.forceSinglePass,name);
        assert.equal(copy.geometry,original.geometry);
        assert.notEqual(copy.material,original.material);
        original.updateWorldMatrix(true,false);copy.updateWorldMatrix(true,false);
        assert.deepEqual(copy.matrixWorld.elements,original.matrixWorld.elements);
      }else assert.equal(copy,undefined);
    }
    assert.ok(view.architectureChunks.length<full.architectureChunks.length/3);
    let tidalCopies=0;
    for(const chunk of view.architectureChunks){
      const source=full.architectureChunks.find(s=>s.geometry===chunk.geometry)??full.architectureChunks.find(s=>s.geometry.userData.tideBoundsMargin&&s.name===chunk.name&&s.geometry.attributes.position.count===chunk.geometry.attributes.position.count);
      assert.ok(source,chunk.name);assert.notEqual(chunk.material,source.material);
      if(source.geometry.userData.tideBoundsMargin){
        tidalCopies++;
        assert.ok(chunk.geometry!==source.geometry,'independent tidal geometry');
        assert.ok(chunk.geometry.attributes.position.array!==source.geometry.attributes.position.array,'independent tidal vertices');
        const original=source.geometry.attributes.position.array.slice();
        view.updateTide(.087);
        assert.ok(original.every((v,i)=>v===source.geometry.attributes.position.array[i]),'a regional tide cannot move the main harbor');
        assert.ok(original.some((v,i)=>v!==chunk.geometry.attributes.position.array[i]),'floating berth must rise within '+chunk.name);
        view.updateTide(0);
        assert.ok(original.every((v,i)=>v===chunk.geometry.attributes.position.array[i]),'berth returns to datum in '+chunk.name);
      }else{
        assert.ok(chunk.geometry===source.geometry,'fixed geometry must be shared');
        assert.equal(chunk.userData.sharedGeometry,true);
      }
    }
    assert.ok(tidalCopies<view.architectureChunks.length/3,'only floating infrastructure needs independent vertices');
    assert.ok(view.walkers.count<full.walkers.count);assert.equal(view.ferries.length,0);assert.ok(view.traffic.length>0);
    const windows=view.root.children.find(o=>o instanceof THREE.InstancedMesh&&o.material===view.windowMaterial);
    const glow=windows.geometry.getAttribute('windowGlow'),matrix=new THREE.Matrix4();
    assert.equal(glow.count,windows.count);
    for(let i=0;i<windows.count;i++){windows.getMatrixAt(i,matrix);assert.equal(glow.getX(i),byTransform.get(matrix.elements.join(',')),'Window occupancy changed in a regional view');}
    assert.deepEqual(fullWindows.geometry.getAttribute('windowGlow').array,originalGlow);
    assert.equal(view.windowMaterial.customProgramCacheKey(),full.windowMaterial.customProgramCacheKey());
    const spillways=view.root.getObjectByName('Fountain spillways');
    if(variant==='plaza'){
      const original=full.root.getObjectByName('Fountain spillways');
      view.root.updateMatrixWorld(true);
      assert.equal(spillways.geometry,original.geometry);
      assert.equal(spillways.userData.sharedGeometry,true);
      const originalCenter=new THREE.Box3().setFromObject(original).getCenter(new THREE.Vector3());
      assert.ok(new THREE.Box3().setFromObject(spillways).getCenter(new THREE.Vector3()).distanceTo(originalCenter)<.00001);
      assert.equal(spillways.material.uniforms.flowTime,view.waterTime);
      assert.notEqual(view.waterTime,full.waterTime);
    }else assert.equal(spillways,undefined);
  }
});

test('night windows retain dark rooms without changing daylight glazing or flickering',async()=>{
  const {windowGlow,applyWindowLighting}=await import('../app/window-lighting.ts');
  const panes=Array.from({length:1200},(_,i)=>({x:(i%30)*.24,y:Math.floor(i/30)*.24,z:-8}));
  const values=panes.map(windowGlow),dark=values.filter(v=>v===0).length;
  assert.ok(dark>panes.length*.5&&dark<panes.length*.75);
  assert.ok(values.every(v=>Number.isFinite(v)&&v>=0&&v<.86));
  assert.deepEqual(panes.slice().reverse().map(windowGlow).reverse(),values);
  const material=new THREE.MeshStandardMaterial({emissiveIntensity:0});applyWindowLighting(material);
  const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>\n#include <emissivemap_fragment>'};
  material.onBeforeCompile(shader,{});
  assert.ok(shader.fragmentShader.includes('#include <color_fragment>'));
  assert.match(shader.fragmentShader,/totalEmissiveRadiance\*=roomGlow/);
  assert.notEqual(material.customProgramCacheKey(),new THREE.MeshStandardMaterial().customProgramCacheKey());
});

test('adaptive quality backs off under sustained load and avoids rapid oscillation',async()=>{
  const {createQualityMonitor,edgeOrbit,walkingTime}=await import('../app/city-runtime.ts');
  const quality=createQualityMonitor(2);let level;
  for(let i=0;i<120;i++)level=quality.sample(35,1000+i*35);
  assert.equal(level,1);
  for(let i=0;i<120;i++)level=quality.sample(16,6000+i*16);
  assert.equal(level,1,'cooldown prevents immediate quality bounce');
  for(let i=0;i<120;i++)level=quality.sample(16,20000+i*16);
  assert.equal(level,2);
  const slow=createQualityMonitor(2),idle=createQualityMonitor(2);
  for(let i=0;i<120;i++)assert.equal(idle.sample(1000/30,1000+i*1000/30,true),2);
  for(let i=0;i<24;i++)level=slow.sample(140,1000+i*140,true);
  assert.equal(level,1,'repeated long frames in the stationary city lower its GPU load');
  const {drawingPixelRatio,compactDevice}=await import('../app/city-runtime.ts');
  assert.equal(compactDevice(true,4,8),true);
  assert.equal(compactDevice(true,8,4),true);
  assert.equal(compactDevice(true,8,undefined),false);
  assert.equal(compactDevice(false,4,4),false);
  const phoneQuality=createQualityMonitor(1,0);
  assert.equal(phoneQuality.sample(16,1),0);
  for(let i=0;i<120;i++)level=phoneQuality.sample(16,(i+1)*16);
  assert.equal(level,1);
  assert.equal(drawingPixelRatio(390,844,3,false,false,0),3);
  assert.ok(drawingPixelRatio(390,844,3,false,false,1)<2.5);
  assert.equal(drawingPixelRatio(1024,768,1,false,false,1),1);
  assert.equal(edgeOrbit(.99,.9),0);assert.equal(edgeOrbit(.5,.5),0);assert.ok(edgeOrbit(.99,.5)>0);
  for(let i=0;i<22;i++)for(let t=0;t<100;t+=.1){const delta=walkingTime(t+.01,i)-walkingTime(t,i);assert.ok(delta>=-1e-10&&delta<=.0100001,'no jumps or reverse steps around pauses');}
});


test('waterfront character windows avoid adjoining building volumes',async()=>{
  const {buildingCharacter,insideBuilding}=await import('../app/building-character.ts');
  const {FontLoader}=await import('three/addons/loaders/FontLoader.js');
  const {readFileSync}=await import('node:fs');
  const font=new FontLoader().parse(JSON.parse(readFileSync(new URL('../app/harbor-font.json',import.meta.url),'utf8')));
  for(const name of ['Hotel Griffon','Army and Navy Y.M.C.A. Building','1 Hotel San Francisco','Fireboat Station 35']){
    const parts=mappedBuildings.filter(b=>b.name===name);
    let panes=0;
    for(const b of parts){const detail=buildingCharacter(b,mappedBuildings,font);panes+=detail.windows.length;
      for(const p of detail.windows){assert.ok([p.x,p.y,p.z,p.w,p.h].every(Number.isFinite));assert.ok(p.w>0&&p.h>0);for(const neighbor of mappedBuildings.filter(n=>n.id!==b.id&&n.h>p.y&&p.y>(n.minH||0)))assert.ok(!insideBuilding(p.x,p.z,neighbor.p),`${name} has glazing buried inside ${neighbor.name}`);}
      detail.root.traverse(o=>{if(o instanceof THREE.Mesh)for(const value of o.geometry.attributes.position.array)assert.ok(Number.isFinite(value));});
    }
    assert.ok(panes>5,`${name} lost its exposed glazing`);
  }
});

test('fireboat departs, salutes and returns without crossing piers or ferry lanes',async()=>{
  const {fireboatPose,fireboatCycle,createFireboat}=await import('../app/fireboat.ts');
  const {waterHeight}=await import('../app/water-surface.ts');
  const {insideBuilding}=await import('../app/building-character.ts');
  const dock=fireboatPose(0),again=fireboatPose(fireboatCycle);
  assert.equal(dock.x,again.x);assert.equal(dock.z,again.z);assert.equal(dock.spray,0);
  assert.equal(fireboatPose(16).phase,'departing');assert.ok(fireboatPose(45).spray>.99);assert.equal(fireboatPose(87).phase,'returning');
  assert.ok(Math.hypot(fireboatPose(45).x-dock.x,fireboatPose(45).z-dock.z)>12);
  const boat=createFireboat();let previous=fireboatPose(0);
  const body=boat.root.getObjectByName('Fireboat hull, wheelhouse and monitors');
  assert.equal(body.parent.children.length,1);assert.equal(body.geometry.attributes.position.count/3,2212+6*12); // Six boxed marine-light lenses.
  const pigment=body.geometry.attributes.color,paint=new Set();
  for(let i=0;i<pigment.count;i++)paint.add(new THREE.Color().fromBufferAttribute(pigment,i).getHexString());
  const {vesselLens}=await import('../app/vessel-lighting.ts');
  for(const color of Object.values(vesselLens))assert.ok(paint.delete(color.slice(1)),color);
  assert.equal(paint.size,18);assert.ok(['b84f3c','eee7ce','385c64','304647'].every(hex=>paint.has(hex)));
  assert.ok(body.castShadow&&body.receiveShadow&&body.material.vertexColors);
  for(let t=0;t<=fireboatCycle*2;t+=.25){
    const pose=boat.update(t);assert.ok([pose.x,pose.y,pose.z,pose.heading,pose.spray].every(Number.isFinite));
    const surface=waterHeight(pose.x,pose.z,t);assert.ok(pose.y-.13<surface&&pose.y+.23>surface,'hull sits in the water with its deck above it');
    assert.ok(Math.hypot(pose.x-previous.x,pose.z-previous.z)<.3,'continuous speed at phase boundaries');previous=pose;
    assert.ok(pose.z+1.4<28,'stays shoreward of ferry lanes');
    for(const [x,z]of [[1.35,0],[-1.15,-.43],[-1.15,.43],[.72,-.43],[.72,.43]]){
      const wx=pose.x+x*Math.cos(pose.heading)+z*Math.sin(pose.heading),wz=pose.z-x*Math.sin(pose.heading)+z*Math.cos(pose.heading);
      for(const pier of sfMap.piers.filter(p=>p.closed))assert.ok(!insideBuilding(wx,wz,pier.p),'hull intersects a mapped pier');
    }
    boat.root.traverse(o=>{if(o instanceof THREE.InstancedMesh)for(const v of o.instanceMatrix.array)assert.ok(Number.isFinite(v),'finite cannon/splash instances');});
  }
  const before=boat.update(45);const matrices=[];boat.root.traverse(o=>{if(o instanceof THREE.InstancedMesh)matrices.push([...o.instanceMatrix.array]);});
  assert.deepEqual(boat.update(45),before);let index=0;boat.root.traverse(o=>{if(o instanceof THREE.InstancedMesh)assert.deepEqual([...o.instanceMatrix.array],matrices[index++]);});
});

test('fireboat water contact matches the actual animated surface triangles',async()=>{
  const {waterHeight,waterSurface,waveAmplitudes}=await import('../app/water-surface.ts');
  const {baySurfaceGeometry}=await import('../app/bay-water.ts');
  const geometry=baySurfaceGeometry(),verticesPerRow=waterSurface.columns+3;
  const corners=geometry.attributes.position;
  assert.equal(corners.getX(verticesPerRow+1),-waterSurface.size/2);
  assert.equal(corners.getY(verticesPerRow+1),waterSurface.size/2);
  assert.equal(corners.getX(verticesPerRow-2),waterSurface.size/2);
  assert.ok(corners.getX(0)<-1800&&corners.getY(0)>1800);
  const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide}),surface=new THREE.Mesh(geometry,material);
  surface.rotation.x=-Math.PI/2;surface.position.y=waterSurface.level;surface.updateMatrixWorld(true);
  const ray=new THREE.Raycaster(),direction=new THREE.Vector3(0,-1,0),vertices=geometry.attributes.position;
  for(const time of [0,37,68,95]){
    const phase=geometry.getAttribute('bayWavePhase');
    for(let i=0;i<vertices.count;i++)vertices.setZ(i,
      waveAmplitudes.x*(phase.getX(i)*Math.cos(time*.5)+phase.getY(i)*Math.sin(time*.5))+
      waveAmplitudes.z*(phase.getZ(i)*Math.cos(time*.65)+phase.getW(i)*Math.sin(time*.65)));
    vertices.needsUpdate=true;geometry.computeBoundingSphere();geometry.computeBoundingBox();
    for(let i=0;i<12;i++){const x=-45+i*1.37,z=5+i*1.61;ray.set(new THREE.Vector3(x,10,z),direction);const hit=ray.intersectObject(surface)[0];assert.ok(hit);assert.ok(Math.abs(hit.point.y-waterHeight(x,z,time))<1e-5);}
  }
  geometry.dispose();material.dispose();
});


test('camera settling is smooth and independent of the display refresh rate',async()=>{
  const {dampCameraAxis}=await import('../app/camera.ts');
  const final=[];
  for(const hz of [30,60,120]){
    const axis={value:0,velocity:0};let previous=0;
    for(let frame=0;frame<hz;frame++){
      dampCameraAxis(axis,10,1/hz);
      assert.ok(axis.value>=previous&&axis.value<10,'Camera overshot or moved backward');previous=axis.value;
    }
    final.push(axis.value);
    dampCameraAxis(axis,4,1/hz,4,true);assert.deepEqual(axis,{value:4,velocity:0});
  }
  assert.ok(Math.max(...final)-Math.min(...final)<1e-10);
});

test('urban stars are sparse above the haze and weather suppresses them',async()=>{
  const {starfieldData,starVisibility,harborStars}=await import('../app/sky.ts');
  const {waterfrontShotPose}=await import('../app/waterfront-shot.ts');
  const {positions,colors}=starfieldData();
  assert.ok(positions.length/3>=12 && positions.length/3<=45);
  assert.equal(colors.length,positions.length/3*4);
  assert.deepEqual(positions,starfieldData().positions);
  for(let i=0;i<positions.length;i+=3){
    const v=new THREE.Vector3().fromArray(positions,i);
    assert.ok(Math.abs(v.length()-420)<.001 && v.y/v.length()>.04);
  }
  const material=harborStars(THREE).material;
  assert.ok(material.depthTest && !material.depthWrite && !material.sizeAttenuation);
  const shader={...THREE.ShaderLib.points};
  material.onBeforeCompile(shader);
  assert.match(shader.vertexShader,/gl_Position.z = gl_Position.w/);
  assert.match(shader.fragmentShader,/length\(gl_PointCoord - 0.5\)/);
  for(const [width,height] of [[1280,720],[390,844]]){
    const pose=waterfrontShotPose('bridge-to-city',1,width,height);
    const camera=new THREE.PerspectiveCamera(20,width/height,.35,1800);
    camera.position.fromArray(pose.eye);camera.lookAt(...pose.look);camera.setFocalLength(pose.focalLength);
    camera.setViewOffset(width,height,-pose.shiftX,-pose.shiftY,width,height);camera.updateMatrixWorld();
    let visible=0;
    for(let i=0;i<positions.length;i+=3){
      const p=new THREE.Vector3().fromArray(positions,i).add(camera.position).project(camera);
      if(p.z<1 && p.z>0 && Math.abs(p.x)<1 && Math.abs(p.y)<1)visible++;
    }
    assert.ok(visible<=6 && (width<500||visible>0), `Broadside sky has ${visible} stellar points at ${width}px`);
  }
  assert.equal(starVisibility(.55,0,0),0);
  assert.equal(starVisibility(1,0,0),1);
  assert.equal(starVisibility(1,1,0),0);
  assert.ok(starVisibility(1,.6,.5)<.03);
});

test('reference-based Gateway facades keep glazing outside all adjoining volumes',async()=>{
  const {neighborhoodDetail,refineNeighborhoodMassing}=await import('../app/neighborhood-detail.ts');
  const {insideBuilding}=await import('../app/building-character.ts');
  const buildings=refineNeighborhoodMassing(mappedBuildings),detail=neighborhoodDetail(buildings);
  assert.ok(detail.windows.length>200,'The low-rise facades lost their glazing');
  for(const p of detail.windows){
    assert.ok([p.x,p.y,p.z,p.w,p.h].every(Number.isFinite));
    for(const b of buildings.filter(b=>p.y>(b.minH||0)&&p.y<b.h))assert.ok(!insideBuilding(p.x,p.z,b.p),`Glazing buried in mapped building ${b.id}`);
  }
});

test('waterfront parks preserve mapped paths and keep tree trunks out of buildings',async()=>{
  const {waterfrontGardens,gardenAreas}=await import('../app/waterfront-gardens.ts');
  const {refineNeighborhoodMassing}=await import('../app/neighborhood-detail.ts');
  const {refineReferenceMassing}=await import('../app/reference-architecture.ts');
  const {insideBuilding}=await import('../app/building-character.ts');
  const buildings=refineReferenceMassing(refineNeighborhoodMassing(mappedBuildings)),gardens=waterfrontGardens(buildings);
  assert.ok(gardens.treeAnchors.length>350);
  for(const t of gardens.treeAnchors)for(const b of buildings.filter(b=>b.h>t.y+.08&&(b.minH||0)<t.y+.08))assert.ok(!insideBuilding(t.x,t.z,b.p),`Tree ${t.id} grows through building ${b.id}`);
  for(const p of gardens.pathSegments){const area=gardenAreas.find(a=>a.id===p.area);assert.ok(insideBuilding(p.x,p.z,area.p));}
  for(const id of [175516006,585983823,-1])assert.ok(gardens.treeAnchors.filter(t=>insideBuilding(t.x,t.z,gardenAreas.find(a=>a.id===id).p)).length>=8,`Park ${id} lacks its canopy`);
  assert.equal(gardenAreas.filter(a=>a.kind==='podium').length,4);
});

test('Embarcadero Center crowns preserve the mapped envelope and summit',async()=>{
  const {refineReferenceMassing}=await import('../app/reference-architecture.ts');
  const {polygonArea}=await import('../app/sf-map.ts');
  const buildings=refineReferenceMassing(mappedBuildings),tower=mappedBuildings.find(b=>b.id===616812910),parts=buildings.filter(b=>b.parent===tower.id);
  assert.equal(parts.length,3);assert.equal(Math.max(...parts.map(p=>p.h)),tower.h);
  const original=new THREE.Box2().setFromPoints(tower.p.map(p=>new THREE.Vector2(...p)));
  for(const part of parts){assert.ok(polygonArea(part.p)>0);for(const p of part.p)assert.ok(original.containsPoint(new THREE.Vector2(...p)));assert.ok(part.h>part.minH);}
});

test('Ferry Plaza roof glazing remains visible after merging into front-sided batches',async()=>{
  const {readFileSync}=await import('node:fs');
  const {FontLoader}=await import('three/addons/loaders/FontLoader.js');
  const {mergeGeometries}=await import('three/addons/utils/BufferGeometryUtils.js');
  const {refineReferenceMassing,referenceArchitecture}=await import('../app/reference-architecture.ts');
  const font=new FontLoader().parse(JSON.parse(readFileSync(new URL('../app/harbor-font.json',import.meta.url),'utf8')));
  const buildings=refineReferenceMassing(mappedBuildings);
  for(const id of [123559872,123559869]){
    const detail=referenceArchitecture(buildings.find(b=>b.id===id),buildings,font);
    const roof=detail.root.getObjectByName('Ferry Plaza glazed roof').geometry;
    assert.ok(roof.attributes.position.count>=12);
    assert.equal(roof.attributes.uv.count,roof.attributes.position.count);
    for(let i=0;i<roof.attributes.normal.count;i++)assert.ok(roof.attributes.normal.getY(i)>0,'Roof faces away from an elevated camera');
    assert.ok(mergeGeometries([new THREE.BoxGeometry().toNonIndexed(),roof]),'Roof cannot merge with the static architecture');
    const [u0,v0]=[-5.472,6.777],c=.99263,t=.12123;
    detail.root.updateMatrixWorld(true);
    const cast=(u,v,part)=>new THREE.Raycaster(new THREE.Vector3(u0+u*c-v*t,2,v0+u*t+v*c),new THREE.Vector3(0,-1,0)).intersectObject(part,false)[0]?.point.y;
    const skin=detail.root.getObjectByName('Ferry Plaza glazed roof');
    const bounds=new THREE.Box3().setFromObject(skin);
    assert.ok(bounds.min.y>=buildings.find(b=>b.id===id).h-1e-5);
    if(id===123559869){
      const head=detail.root.getObjectByName('Glazed entrance roof upstand');
      for(const v of [.80,.89]){
        assert.ok(Math.abs(cast(.865,v,head)-.876)<.001);
        assert.ok(Math.abs(cast(.865,v,skin)-.75)<.001);
      }
      for(const u of [.1,.3,.5])assert.ok(Math.abs(cast(u,.64,skin)-cast(u,.91,skin))<.001,'parallel west roof courses');
    }else{
      assert.ok(Math.abs(cast(1.8,.8,skin)-.795)<.001);
      assert.equal(cast(2.88,.55,skin),undefined,'single-storey service wing');
    }
  }
});

test('sailboats remain afloat, clear the piers and keep to their own water',async()=>{
  const {sailingPose}=await import('../app/motion.ts');
  const {waterHeight}=await import('../app/water-surface.ts');
  const {createDaySailer,daySailerContact}=await import('../app/sailing.ts');
  const boat=createDaySailer('#386676'),bounds=new THREE.Box3().setFromObject(boat,true);
  const size=bounds.getSize(new THREE.Vector3());
  assert.ok(Math.abs(size.x/.06-6.86)<.001&&Math.abs(size.z/.06-2.44)<.001);
  assert.ok(Math.abs(bounds.min.y/.06+1.16)<.001);
  assert.ok(Math.abs(bounds.max.y/.06-(1.14+7.96+.10))<.001);
  assert.equal(daySailerContact.halfLength,5.79*.06/2);
  assert.equal(daySailerContact.halfBeam,2.44*.06/2);
  const piers=sfMap.piers.filter(p=>p.closed).map(p=>new THREE.Box2().setFromPoints(p.p.map(v=>new THREE.Vector2(...v))));
  for(let t=0;t<360;t++){
    const boats=[sailingPose(t,0),sailingPose(t,1)];
    for(const boat of boats){
      assert.equal(boat.y,waterHeight(boat.x,boat.z,t));
      assert.ok(boat.z+1.4<27);
      assert.ok(piers.every(pier=>pier.distanceToPoint(new THREE.Vector2(boat.x,boat.z))>1.4));
    }
    assert.ok(Math.hypot(boats[0].x-boats[1].x,boats[0].z-boats[1].z)>2.8);
  }
});

test('light studies are deterministic and local time still tracks the Pacific sun',async()=>{
  const {sceneLighting}=await import('../app/lighting.ts');
  const date=new Date('2026-12-16T06:25Z');
  assert.deepEqual(sceneLighting('live',date),pacificLighting(date));
  for(const [preset,phase] of [['day','day'],['sunset','golden-hour'],['night','night']]){
    assert.equal(sceneLighting(preset,date).phase,phase);
    assert.deepEqual(sceneLighting(preset,date),sceneLighting(preset,new Date(0)));
  }
});


test('waterfront signs face the appropriate façades at the mapped sites',async()=>{
  const {FontLoader}=await import('three/addons/loaders/FontLoader.js');
  const {default:fontData}=await import('../app/harbor-font.json',{with:{type:'json'}});
  const {harborBuilding,smallHarborBuildings}=await import('../app/harbor-architecture.ts');
  const font=new FontLoader().parse(fontData);
  const position=new THREE.Vector3(),normal=new THREE.Vector3();
  assert.deepEqual(smallHarborBuildings.map(b=>b.id).sort((a,b)=>a-b),[91913151,104600008,124659443,1181064591,1181064592,1181064594]);
  for(const [id,label] of [[104600008,'HI DIVE'],[124659443,"RED'S JAVA HOUSE"],[186071977,'PIER 24'],[104599978,'PIER 26'],[104599994,'PIER 28']]){
    const b=sfMap.buildings.find(b=>b.id===id);
    const {root}=harborBuilding(b,font);
    root.updateMatrixWorld(true);
    const directions=[];
    root.traverse(o=>{
      if(o.name!==label)return;
      o.getWorldPosition(position);
      const nearest=Math.min(...b.p.slice(1).map(([x,z],i)=>new THREE.Line3(
        new THREE.Vector3(b.p[i][0],position.y,b.p[i][1]),new THREE.Vector3(x,position.y,z),
      ).closestPointToPoint(position,true,new THREE.Vector3()).distanceTo(position)));
      assert.ok(nearest<.16,`${label} sign escaped its mapped façade`);
      directions.push(normal.set(0,0,1).transformDirection(o.matrixWorld).z);
    });
    assert.ok(directions.some(z=>z<-.52)&&directions.some(z=>z>.52),label);
  }
});

test('Ferry Building retains the five-bay portico, 23 east arches and open central breezeway',async()=>{
  const {FontLoader}=await import('three/addons/loaders/FontLoader.js');
  const {default:fontData}=await import('../app/harbor-font.json',{with:{type:'json'}});
  const {ferryHall}=await import('../app/ferry-architecture.ts');
  const {root,towerX,towerZ}=ferryHall(new FontLoader().parse(fontData));
  root.updateMatrixWorld(true);
  const centerPortal=root.getObjectByName('Central five-bay entrance');
  const east=root.getObjectByName('Ferry Plaza elevation');
  assert.equal(centerPortal.getObjectsByProperty('name','Pierced arcade panel').length,5);
  assert.equal(east.getObjectsByProperty('name','East round-headed sash').length,23);
  assert.equal(east.getObjectsByProperty('name','Reused cast-iron arcade column').length,24);
  assert.equal(root.getObjectsByProperty('name','Ferry Hall end gable').length,6);
  const through=new THREE.Raycaster(new THREE.Vector3(towerX,.266,-3),new THREE.Vector3(0,0,1),0,5);
  assert.equal(through.intersectObject(root,true).length,0,'A wall or rail closed the central breezeway');
  const pier=new THREE.Raycaster(new THREE.Vector3(towerX+.30,.32,-3),new THREE.Vector3(0,0,1));
  assert.ok(pier.intersectObject(centerPortal,true)[0].point.z<-1.73,'The portico pillars separate the tall arches');
  const bayRay=new THREE.Raycaster(new THREE.Vector3(1.58,.24,3),new THREE.Vector3(0,0,-1));
  assert.ok(bayRay.intersectObject(east,true)[0].point.z<1.50,'The rear storefront must sit back under the cantilever');
  const coastSign=root.getObjectByName('PORT OF SAN FRANCISCO');
  assert.ok(coastSign.position.z>.12&&coastSign.position.z<.31&&coastSign.position.y>1.16&&coastSign.getObjectByName('PORT OF').position.x<0);
  assert.ok(coastSign.getObjectByName('SAN FRANCISCO').position.x>0);
  assert.ok(towerZ> -1.01&&towerZ<-.82);
});

test('west portico visitors pass under patterned fanlights, alongside the recessed market doors and the main stair',async()=>{
  const {FontLoader}=await import('three/addons/loaders/FontLoader.js');
  const {default:fontData}=await import('../app/harbor-font.json',{with:{type:'json'}});
  const {ferryHall}=await import('../app/ferry-architecture.ts');
  const {ferryEntryX,ferryPorticoGround,ferryTreads}=await import('../app/ferry-portico-access.ts');
  const {root}=ferryHall(new FontLoader().parse(fontData));
  root.updateMatrixWorld(true);
  const ray=new THREE.Raycaster(),east=new THREE.Vector3(0,0,1),down=new THREE.Vector3(0,-1,0);
  function first(offset,y){
    ray.set(new THREE.Vector3(ferryEntryX+offset,y,-3),east);
    return ray.intersectObject(root,true)[0];
  }
  for(const eye of [.175,.210,.260])for(const offset of [-.075,0,.075]){
    assert.equal(first(offset,eye),undefined,'paired doors leave the public passage open');
  }
  assert.ok(first(.155,.190).point.z>-1.24&&first(.155,.190).point.z<-1.19,'glazed sidelight at column line A');
  assert.ok(first(1.06,.19).point.z>-.76&&first(1.06,.19).point.z<-.49,'outer market door at column line B');
  assert.equal(first(-.57,.19).object.material.color.getHexString(),'a79d87','historic stair beyond right-hand arch');
  assert.ok(first(2.03,.19).point.z>-.83,'north arcade opens toward its recessed merchant window');
  const fan=new Set();
  for(let offset=-.15;offset<=.15;offset+=.005){
    const h=first(offset,.59);
    if(h?.object.name==='Recessed west glazing and shop interiors'){
      fan.add(new THREE.Color().fromBufferAttribute(h.object.geometry.attributes.color,h.face.a).getHexString());
    }
  }
  assert.ok(fan.size>=4,'clear distinction between glazing and the metal lattice in the half-round fanlight');
  for(const offset of [-.05,0,.05])for(const z of [...ferryTreads.map(p=>p.z),-1.745,-1.60,-1.225,-.90,.05,1.41]){
    ray.set(new THREE.Vector3(ferryEntryX+offset,.17,z),down);
    const h=ray.intersectObject(root,true)[0];
    assert.ok(h&&Math.abs(h.point.y-ferryPorticoGround(z))<.00005,'foot height follows finished entrance floor');
  }
  // First-hit depth must also have exactly one owning surface across the
  // three finish joints, including the first tread and both arcade wings.
  for(const dx of [-2.05,-.073,.082,2.05])for(const z of [-1.775,-1.749,-1.35,-1.209,-1.17,-.94,-.685,-.65,.065]){
    if(Math.abs(dx)>1.315&&z<-1.24)continue;
    ray.set(new THREE.Vector3(ferryEntryX+dx,.13,z),down);
    const hits=ray.intersectObject(root,true).filter(hit=>Math.abs(hit.point.y-.103)<.000002);
    assert.equal(new Set(hits.map(h=>h.object)).size,1,'single floor surface at '+[dx,z]);
  }
  assert.ok(ferryTreads.every((t,i)=>i===0||Math.abs(ferryTreads[i-1].top-t.top)/.06<.18));
});

test('pedestrians stay in architectural scale, plant their feet and keep shadows on the plaza',async()=>{
  const {createPeople}=await import('../app/people.ts');
  const {pedestrianPace}=await import('../app/waterfront-routes.ts');
  const people=createPeople(4), shoes=people.group.getObjectByName('Shoes'), contacts=people.group.getObjectByName('Foot contact shadows');
  const matrix=new THREE.Matrix4(), p=new THREE.Vector3(), ground=.15;
  const heads=people.heads;
  heads.geometry.computeBoundingBox();
  for(let i=0;i<4;i++){
    people.update(i,1,3,0,1,ground,0,true);
    heads.getMatrixAt(i,matrix);
    const headTop=heads.geometry.boundingBox.clone().applyMatrix4(matrix).max.y;
    assert.ok(headTop-ground>.094 && headTop-ground<.115,'adult height should stay close to building scale');
  }
  for(const [direction,speed] of [[1,pedestrianPace],[-1,pedestrianPace*.87]]){
    const previous=[null,null];
    for(let t=0;t<4;t+=.017){
      people.update(0,1+t*speed*direction,3,t,direction,ground);
      let planted=0;
      for(const foot of [0,1]){
        shoes.getMatrixAt(foot,matrix);
        const shoe=p.setFromMatrixPosition(matrix).clone();
        const scale=Math.hypot(matrix.elements[0],matrix.elements[1],matrix.elements[2]);
        const touching=Math.abs(shoe.y-ground-.020*scale)<.000008;
        if(touching){
          planted++;
          if(previous[foot]!==null)assert.ok(Math.abs(shoe.x-previous[foot])<.000008,'stance foot slid through the plaza');
        }
        previous[foot]=touching?shoe.x:null;
        contacts.getMatrixAt(foot,matrix);
        const shadow=p.setFromMatrixPosition(matrix);
        assert.ok(Math.abs(shadow.y-ground-.0009)<.00001);
        assert.ok(Math.hypot(shadow.x-shoe.x,shadow.z-shoe.z)<.00001);
        assert.ok(Math.hypot(matrix.elements[0],matrix.elements[2])<.059);
      }
      assert.ok(planted>=1);
    }
  }
});


test('drawn pedestrian contours face an orbiting camera with the same world foot contacts',async()=>{
  const {createPeople}=await import('../app/people.ts');
  const people=createPeople(2), ground=.14, t=.32;
  const matrix=new THREE.Matrix4(), p=new THREE.Vector3(), normal=new THREE.Vector3();
  const shoes=people.group.getObjectByName('Shoes');
  const position=(mesh,index)=>{mesh.getMatrixAt(index,matrix);return p.setFromMatrixPosition(matrix).clone();};
  people.update(0,1,3,t,1,ground);
  const original=[position(shoes,0),position(shoes,1)];
  for(const [x,z] of [[9,2],[-5,-1],[1,12],[1,-4]]){
    people.setViewer(x,z);
    people.update(0,1,3,t,1,ground);
    const head=position(people.heads,0);
    normal.set(0,0,1).transformDirection(matrix);
    const sight=new THREE.Vector3(x-head.x,0,z-head.z).normalize();
    assert.ok(Math.abs(normal.dot(sight))>.995);
    assert.ok((head.y-ground)/.06>1.38 && (head.y-ground)/.06<1.6);
    for(const i of [0,1])assert.ok(position(shoes,i).distanceTo(original[i])<.000003);
  }
  people.group.children.forEach(mesh=>assert.equal(mesh.geometry.type,mesh.name==='Foot contact shadows'?'PlaneGeometry':'ShapeGeometry'));
});


test("Cupid's Span matches the published above-ground envelope at architectural scale",async()=>{
  const {cupidsSpan}=await import('../app/rincon-park.ts');
  const sculpture=cupidsSpan();
  sculpture.position.set(0,0,0);sculpture.rotation.set(0,0,0);
  const bounds=new THREE.Box3().setFromObject(sculpture,true),size=bounds.getSize(new THREE.Vector3());
  const feetToScene=.3048*.06;
  assert.ok(Math.abs(size.x/feetToScene-143.75)<1);
  assert.ok(Math.abs(bounds.max.y/feetToScene-64)<.5);
  assert.ok(Math.abs(size.z/feetToScene-17)<1);
  assert.ok(bounds.min.y<0,'the shaft and stave must penetrate the knoll');
});

test('Rincon Park and ferry routes stay continuous and meet the built walking surfaces',async()=>{
  const {walkingRouteLength,cyclingRouteLength,pedestrianPace,cyclingPace,waterfrontWalker,waterfrontCyclist}=await import('../app/waterfront-routes.ts');
  const scene=createLandscape();
  scene.root.updateMatrixWorld(true);
  const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0),0,.25);
  const paving=scene.root.getObjectByName('Market granite and herringbone promenade');
  assert.ok(paving);
  paving.geometry.computeBoundingBox();
  const court=scene.root.getObjectByName('Halprin brick court');
  assert.ok(court);court.geometry.computeBoundingBox();
  const walkable=[...scene.architectureChunks,paving,court];
  const assertGround=p=>{
    ray.ray.origin.set(p.x,p.y+.223,p.z);
    const chunks=walkable.filter(mesh=>{
      const b=mesh.geometry.boundingBox;
      return p.x>=b.min.x&&p.x<=b.max.x&&p.z>=b.min.z&&p.z<=b.max.z;
    });
    const y=ray.intersectObjects(chunks,false)[0]?.point.y;
    assert.ok(Math.abs(y-p.y)<.009,`Blocked or unsupported at (${p.x.toFixed(3)}, ${p.z.toFixed(3)}) with y=${y}`);
  };
  const periods=[
    [walkingRouteLength.rincon/pedestrianPace,t=>waterfrontWalker(t,0,'street')],
    [walkingRouteLength.ferry/pedestrianPace,t=>waterfrontWalker(t,0,'plaza')],
    [cyclingRouteLength/cyclingPace,t=>waterfrontCyclist(t,0)],
  ];
  for(const [duration,poseAt] of periods){
    const a=poseAt(0), b=poseAt(duration);
    assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.00001,'cycle should join without a reset jump');
    for(let i=0;i<67;i++){
      const t=duration*i/67, p=poseAt(t), q=poseAt(t+.033);
      assertGround(p);
      const tangent=(q.x-p.x)*Math.cos(p.heading)+(q.z-p.z)*Math.sin(p.heading);
      assert.ok(tangent>0&&tangent<.016,'route poses should move forward in the facing direction');
    }
  }
  scene.residentPositions.forEach(assertGround);
});


test('Vaillancourt uses square precast courses and fourteen spillways above a lower basin',async()=>{
  const {FontLoader}=await import('three/addons/loaders/FontLoader.js');
  const {default:fontData}=await import('../app/harbor-font.json',{with:{type:'json'}});
  const {createRememberedWaterfront,vaillancourtPoolContains}=await import('../app/remembered-waterfront.ts');
  const root=createRememberedWaterfront(new FontLoader().parse(fontData));
  const fountain=root.getObjectByName('Vaillancourt Fountain');
  const {fountainCourses,basinOutline,tubeWidth}=await import('../app/vaillancourt-plan.ts');
  assert.equal(basinOutline.length,5);
  assert.ok(Math.abs(tubeWidth-4.5*.3048*.06)<.00001);
  const ej=fountainCourses.find(c=>c.id==='EJ').path;
  assert.ok(ej[2][1]>.60 && ej.at(-1)[1]<.07,'The tall diagonal must return to the pool');
  const footprintRises=fountainCourses.filter(c=>c.path[0][1]<0).map(c=>c.path[0]);
  assert.ok(Math.max(...footprintRises.map(p=>p[2]))-Math.min(...footprintRises.map(p=>p[2]))>.9,'Northern and eastern roots must wrap around the basin');
  assert.equal(fountain.getObjectsByProperty('name','Fountain overlook').length,2);
  const spillways=fountain.getObjectByName('Fountain spillways');
  assert.equal(spillways.userData.outlets.length,14);
  assert.equal(spillways.parent.children.length,2,'All falls and turbulence share two water materials');
  assert.equal(spillways.material.forceSinglePass,true);
  const pool=fountain.getObjectByName('Sunken fountain pool');
  assert.ok(new THREE.Box3().setFromObject(pool).max.y<.139);
  assert.ok(vaillancourtPoolContains(4.65,-8.12));
  assert.ok(!vaillancourtPoolContains(4.65,-10));
  assert.equal(fountain.getObjectsByProperty('name','Overlook access stair').length,2);
  assert.equal(fountain.getObjectsByProperty('name','Concrete lily pad').length,31);
  fountain.updateWorldMatrix(true,true);
  const localWater=new THREE.Box3().setFromObject(pool).max.y-fountain.position.y;
  const fallPositions=spillways.geometry.getAttribute('position');
  for(const {start,count} of spillways.userData.outlets){
    const heights=Array.from({length:count},(_,i)=>fallPositions.getY(start+i));
    assert.ok(Math.abs(Math.min(...heights)-localWater)<.0001 && Math.max(...heights)>localWater+.006,
      'Each falling sheet must reach the surface from its own outlet');
  }
  const weathered=fountain.getObjectsByProperty('name','Architectural cast concrete');
  assert.ok(weathered.every(panel=>{
    const paint=panel.geometry.getAttribute('color');
    return panel.geometry.userData.paintVertices&&paint.count===panel.geometry.getAttribute('position').count&&
      paint.array.some(v=>v<.93)&&paint.array.some(v=>v>1.04);
  }));
  const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),d=new THREE.Vector3(),normal=new THREE.Vector3();
  for(const panel of fountain.getObjectsByProperty('name','Hollow core concrete ducts')){
    const vertices=panel.geometry.attributes.position;
    for(let i=0;i<vertices.count;i+=6){
      a.fromBufferAttribute(vertices,i);b.fromBufferAttribute(vertices,i+1);c.fromBufferAttribute(vertices,i+2);d.fromBufferAttribute(vertices,i+5);
      normal.subVectors(b,a).cross(c.sub(a)).normalize();
      assert.ok(Math.abs(normal.dot(d.sub(a)))<.000002,'A straight precast panel must remain planar');
    }
  }
});

test('stance anchors stay in place through a turn on the actual Rincon route',async()=>{
  const {createPeople}=await import('../app/people.ts');
  const {waterfrontWalker,walkingRouteLength,pedestrianPace}=await import('../app/waterfront-routes.ts');
  const crowd=createPeople(1), feet=crowd.group.getObjectByName('Shoes'), contact=crowd.group.getObjectByName('Foot contact shadows');
  const matrix=new THREE.Matrix4(), position=new THREE.Vector3();
  const shoeAt=(m,i)=>{m.getMatrixAt(i,matrix);return position.setFromMatrixPosition(matrix).clone();};
  let compared=0;
  const duration=walkingRouteLength.rincon/pedestrianPace;
  for(let segment=0;segment<8;segment++){
    const baseline=duration*segment/8, tracked=[null,null];
    for(let i=0;i<67;i++){
      const elapsed=baseline+i*.018, poseAt=(offset)=>waterfrontWalker(elapsed+offset,0,'street');
      const p=poseAt(0);
      crowd.update(0,p.x,p.z,elapsed,1,p.y,0,false,p.heading,poseAt);
      for(let foot=0;foot<2;foot++){
        const shoe=shoeAt(feet,foot), mark=shoeAt(contact,foot);
        const grounded=Math.abs(shoe.y-p.y-.020*(1.65*.06/.548))<.000001;
        if(grounded&&tracked[foot]){
          assert.ok(shoe.distanceTo(tracked[foot])<.000008);
          compared++;
        }
        tracked[foot]=grounded?shoe:null;
        assert.ok(Math.hypot(mark.x-shoe.x,mark.z-shoe.z)<.00001);
      }
    }
  }
  assert.ok(compared>300);
});

test('cut-paper coats retain their pigment as the viewer turns, with local fill and directional sole marks',async()=>{
  const {createPeople}=await import('../app/people.ts');
  const people=createPeople(24),shade=people.group.getObjectByName('Foot contact shadows').material;
  const shader={vertexShader:THREE.ShaderLib.basic.vertexShader,fragmentShader:THREE.ShaderLib.basic.fragmentShader,uniforms:{}};
  shade.onBeforeCompile(shader,{});
  const sky=new THREE.Color('#42517e'),white=new THREE.Color(0xffffff),pigment=new THREE.Color();
  people.setPaintLight(sky,[.6,.2,-.8],1,0);
  assert.equal(people.bodies.material.color.getHex(),sky.clone().lerp(white,.82).getHex());
  assert.deepEqual(shader.uniforms.paperCast.value.toArray(),[-.6,.8,5]);
  for(let i=0;i<24;i+=6){
    people.bodies.getColorAt(i,pigment);
    assert.equal(pigment.getHex(),[0xc0362c,0xe8a13a,0xe9d24a,0xecebe4][i/6]);
  }
  people.setViewer(20,8);people.update(0,1,2,30,1,.045);
  people.setPaintLight(sky,[.6,-.2,-.8],0,1);
  assert.equal(shader.uniforms.paperCast.value.z,0);
  assert.equal(people.bodies.material.color.getHex(),sky.clone().lerp(white,.25).getHex());
  assert.equal(shade.color.getHex(),0x2a2740);
});

test('harbor pane draw IDs follow each clipped quad, preserving room data, tides and the vignette source',async()=>{
  const {cullHarborInstances}=await import('../app/harbor-instances.ts');
  let uploads=0;
  const gl={createBuffer(){return{};},bindBuffer(){},bufferData(){},bufferSubData(){uploads++;}};
  const root=new THREE.Group(),parent=new THREE.Group();root.add(parent);
  parent.position.set(2,.2,-.7);parent.rotation.y=.32;
  const n=1400,mat=new THREE.MeshStandardMaterial(),geo=new THREE.PlaneGeometry();
  const source=new THREE.InstancedMesh(geo,mat,n),o=new THREE.Object3D(),color=new THREE.Color();
  const glow=Float32Array.from({length:n},(_,i)=>(i%17)/17);
  geo.setAttribute('windowGlow',new THREE.InstancedBufferAttribute(glow,1));
  parent.add(source);source.position.x=.17;
  for(let i=0;i<n;i++){
    o.position.set((i%41)-20,(i%11)*.71,Math.floor(i/41)-17);
    o.rotation.set(i%13*.03,i*.07,0);o.scale.set(.1+i%3*.16,.2+i%4*.23,1.3);o.updateMatrix();
    source.setMatrixAt(i,o.matrix);source.setColorAt(i,color.setRGB((i%5)/5,(i%11)/11,(i%7)/7));
  }
  // Distinct occupancy and colour IDs can share exactly the same glass plane.
  o.position.set(0,2,0);o.rotation.set(0,0,0);o.scale.set(.4,.5,1);o.updateMatrix();
  source.setMatrixAt(0,o.matrix);source.setMatrixAt(1,o.matrix);
  const original=source.instanceMatrix.array.slice(),hook=cullHarborInstances({getContext:()=>gl},root,source);
  const draw=root.getObjectByName('Visible waterfront windows');
  root.updateMatrixWorld(true);
  assert.equal(draw.parent,parent);assert.equal(source.visible,false);
  assert.deepEqual(draw.matricesTexture.image.data.slice(0,n*16),original);
  assert.deepEqual(draw.uniformsTexture.image.data.slice(0,n),glow);
  for(let i=0;i<n;i++)for(let c=0;c<3;c++)assert.equal(draw.colorsTexture.image.data[i*4+c],source.instanceColor.array[i*3+c]);
  let camera=new THREE.PerspectiveCamera(42,1.5,.2,32);
  const frustum=new THREE.Frustum(),matrix=new THREE.Matrix4();
  const corners=(halfWidth,bottom,top)=>[[-halfWidth,bottom],[halfWidth,bottom],[-halfWidth,top],[halfWidth,top]].map(([x,y])=>new THREE.Vector3(x,y,0));
  const unlitCorners=corners(.5,-.5,.5),litCorners=corners(.533,-.554,.522);
  const worldCorners=unlitCorners.map(c=>c.clone());
  const cellOrder=new Map();
  for(let i=0;i<n;i++){
    source.getMatrixAt(i,matrix);const m=matrix.elements;
    const key=[Math.floor(m[12]/5),Math.floor(m[13]/4),Math.floor(m[14]/5)].join();
    if(!cellOrder.has(key))cellOrder.set(key,[]);
    cellOrder.get(key).push(i);
  }
  const ids=[...cellOrder.values()].flat();
  function verify(frontOnly=true){
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const expected=[];
    for(const i of ids){
      source.getMatrixAt(i,matrix);matrix.premultiply(source.matrixWorld);
      (glow[i]>0?litCorners:unlitCorners).forEach((c,j)=>worldCorners[j].copy(c).applyMatrix4(matrix));
      if(frontOnly){
        const a=worldCorners[0],ab=worldCorners[1].clone().sub(a),ac=worldCorners[2].clone().sub(a);
        const toward=camera.isPerspectiveCamera?camera.position.clone().sub(a):camera.getWorldDirection(new THREE.Vector3()).negate();
        if(ab.cross(ac).dot(toward)*Math.sign(source.matrixWorld.determinant())<0)continue;
      }
      if(frustum.planes.every(p=>worldCorners.some(c=>p.distanceToPoint(c)>=0)))expected.push(i);
    }
    draw.performFrustumCulling(camera);
    assert.deepEqual([...draw.instanceIndex.array.slice(0,draw.count)],expected);
    const before=uploads;draw.performFrustumCulling(camera);assert.equal(uploads,before);
    return expected;
  }
  camera.position.set(2,3,12);camera.lookAt(2,2,0);
  const tied=verify();assert.ok(tied.includes(0)&&tied.indexOf(1)===tied.indexOf(0)+1);
  for(let i=0;i<10;i++){camera.position.set(Math.cos(i)*12,2+i*.35,Math.sin(i)*13);camera.lookAt(1,1,0);verify();}
  const moving=verify().find(id=>id>1);source.getMatrixAt(moving,matrix);matrix.elements[13]+=14;source.setMatrixAt(moving,matrix);
  hook.updateTidalPane(moving);
  assert.ok(!verify().includes(moving));
  assert.equal(draw.matricesTexture.image.data[moving*16+13],source.instanceMatrix.array[moving*16+13]);
  // A matrix edit can split a previously coplanar run. The unchanged
  // coincident neighbour must remain visible while its reversed mate drops.
  camera.position.set(2,3,12);camera.lookAt(2,2,0);
  o.position.set(0,2,0);o.rotation.set(0,Math.PI,0);o.scale.set(.4,.5,1);o.updateMatrix();
  source.setMatrixAt(1,o.matrix);hook.updateTidalPane(1);
  const split=verify();assert.ok(split.includes(0)&&!split.includes(1));
  camera=new THREE.OrthographicCamera(-9,9,7,-7,.1,55);
  camera.position.set(13,8,9);camera.lookAt(0,1,0);
  parent.scale.set(-1.5,.6,1.1);root.updateMatrixWorld(true);
  const front=verify();
  draw.material.side=THREE.DoubleSide;
  const all=verify(false);
  assert.ok(front.length>100&&all.length>front.length*1.5);
  assert.deepEqual(all.filter(id=>front.includes(id)),front,'same order for coincident depth ties');
  draw.material.side=THREE.BackSide;verify(false);
  draw.material.side=THREE.FrontSide;draw.material.wireframe=true;verify(false);
  draw.material.wireframe=false;draw.material=[mat];verify(false);
  draw.material=mat;verify();
  // Exercise the actual pre-draw hook with the same renderer frame number:
  // the library caches by camera/frame, even if the scene override changes.
  const scene=new THREE.Scene(),renderer={info:{render:{frame:7}}};
  for(const method of ['patchMaterial','updateTextures','bindTextures'])draw[method]=()=>{};
  draw.instanceIndex.update=()=>{};
  scene.overrideMaterial=new THREE.MeshStandardMaterial({side:THREE.DoubleSide});
  draw.onBeforeRender(renderer,scene,camera,draw.geometry,scene.overrideMaterial,null);
  assert.deepEqual([...draw.instanceIndex.array.slice(0,draw.count)],all);
  scene.overrideMaterial=null;
  draw.onBeforeRender(renderer,scene,camera,draw.geometry,mat,null);
  assert.deepEqual([...draw.instanceIndex.array.slice(0,draw.count)],front);
  hook.dispose();assert.equal(source.visible,true);assert.equal(source.parent,parent);assert.equal(draw.parent,null);
  assert.equal(source.geometry.getAttribute('windowGlow').array,glow);
});

test('the arrival lens widens about the west clock without moving the orbit camera',async()=>{
  const {clockArrivalFraming,clockArrivalFrame,openingLens,openingYaw}=await import('../app/camera.ts');
  const clock=new THREE.Vector3(-.1185,2.035,-1.256),bay=new THREE.Vector3(-13,0,50);
  for(const [w,h] of [[1440,940],[390,844],[820,1180],[3456,1080]]){
    const lens=openingLens(w,h),f=clockArrivalFraming(w,h);
    const camera=new THREE.PerspectiveCamera(20,w/h,.35,1800),target=new THREE.Vector3(...openingCamera.target);
    orbitOffset(lens,openingYaw(w,h),0,camera.position);
    camera.position.add(target);camera.lookAt(target);camera.updateMatrixWorld();camera.setFocalLength(lens.focalLength);
    const normal=camera.projectionMatrix.clone(),eye=camera.matrixWorld.clone(),wide=bay.clone().project(camera);
    let previous=Infinity;
    for(const t of [0,.15,.33,.5,.75,1]){
      const {gain,shiftX,shiftY}=clockArrivalFrame(f,t);
      assert.ok(gain<previous);previous=gain;
      camera.setFocalLength(lens.focalLength*gain);
      if(t===1)camera.clearViewOffset();else camera.setViewOffset(w,h,-shiftX,-shiftY,w,h);
      const dial=clock.clone().project(camera),background=bay.clone().project(camera);
      if(t===0){
        assert.ok(Math.abs(dial.x)<1e-8&&Math.abs(dial.y)<1e-8);
        const rim=clock.clone();rim.x+=11*.3048*.06;
        assert.ok(Math.abs(Math.abs(rim.project(camera).x-dial.x)*w/Math.min(w,h)-.56)<.005);
      }
      assert.ok(Math.abs(background.x-(gain*wide.x+2*shiftX/w))<1e-8);
      assert.ok(Math.abs(background.y-(gain*wide.y-2*shiftY/h))<1e-8);
      assert.deepEqual(camera.matrixWorld.elements,eye.elements);
    }
    assert.deepEqual(camera.projectionMatrix.elements,normal.elements);
  }
});

test('Pier 7 street face has paired recessed entrances below one steep fabric canopy',async()=>{
  const {referenceArchitecture}=await import('../app/reference-architecture.ts');
  const building=mappedBuildings.find(b=>b.id===32016321);
  const {root,windows}=referenceArchitecture(building,mappedBuildings,null);
  const a=new THREE.Vector3(33.684,0,-1.623),b=new THREE.Vector3(31.722,0,-1.628);
  const right=b.clone().sub(a).normalize(),out=new THREE.Vector3(-right.z,0,right.x);
  const at=(u,y,d)=>a.clone().lerp(b,u).setY(y).addScaledVector(out,d);
  const project=p=>p.clone().sub(a).dot(out);
  const first=(u,y)=>new THREE.Raycaster(at(u,y,1),out.clone().negate()).intersectObject(root,true)[0];
  root.updateMatrixWorld(true);
  const hit=(u,y)=>{
    const h=first(u,y);assert.ok(h,`missing west face at ${u}, ${y}`);return project(h.point);
  };
  // Front photo has six individual openings through the lower wall. Both door
  // heads and the masonry between them remain visible below the canopy.
  for(const u of [.125,.24,.445,.555,.75,.865]){
    assert.ok(hit(u,.28)<hit(u+.043,.28)-.018,'distinct recessed opening at '+u);
  }
  for(const u of [.11,.255,.745,.885]){
    assert.ok(hit(u,.54)<hit(.33,.54)-.010,'upper glazing behind pilaster');
  }
  for(const u of [.44,.55]){
    assert.ok(hit(u,.032)<-.016&&hit(u,.030)>-.001,'threshold meets promenade');
  }
  const profile=[.37,.42,.47,.52,.57].map(y=>hit(.5,y));
  for(let i=1;i<profile.length;i++)assert.ok(profile[i-1]>profile[i]+.009,'cloth slopes out as it drops');
  assert.ok(hit(.5,.348)>hit(.5,.33)+.071,'valance clears doorway');
  for(const u of [.375,.625])assert.ok(hit(u,.395)>.060,'canopy covers inner station');
  for(const u of [.355,.645])assert.ok(hit(u,.395)<.005,'canopy ends before flanking windows');
  const down=(u,d)=>new THREE.Raycaster(at(u,1,d),new THREE.Vector3(0,-1,0)).intersectObject(root,true)[0].point.y;
  assert.ok(Math.abs(down(.5,.015)-(.031+11.10*.06))<.001,'coping elevation');
  assert.ok(Math.abs(down(.5,-.35)-(.031+10.81*.06))<.001,'street-block roof');
  assert.ok(Math.abs(down(.5,-.98)-.84)<.001,'mapped rear wing elevation');
  assert.ok(Math.abs(hit(.5,.348)-.084)<.001,'valance projection from mapped wall');
  // Verify the public landscape assembly does not leave the old solid roof
  // above the measured street volume, and that the lip clears the sidewalk.
  const city=createLandscape();
  city.root.updateMatrixWorld(true);
  const cityDown=(u,d)=>new THREE.Raycaster(at(u,1,d),new THREE.Vector3(0,-1,0)).intersectObjects(city.architectureChunks,false)[0].point.y;
  assert.ok(Math.abs(cityDown(.5,-.35)-down(.5,-.35))<.001);
  assert.ok(Math.abs(cityDown(.5,.16)-.031)<.001);
  const cheek=new THREE.Raycaster(at(.25,.39,.044),right).intersectObject(root,true)[0];
  assert.ok(cheek?.face,'near cheek is front-sided');
  assert.ok(Math.abs(cheek.point.clone().sub(a).dot(right)/a.distanceTo(b)-.367)<.004,'solid triangular side');
  assert.equal(windows.filter(w=>new THREE.Vector3(Math.sin(w.ry),0,Math.cos(w.ry)).dot(out)>.99).length,0);
});

test('Pier 7 south short end has two unequal three-light ribbons with shallow hoods',async()=>{
  const {referenceArchitecture}=await import('../app/reference-architecture.ts');
  const building=mappedBuildings.find(b=>b.id===32016321);
  const {root,windows}=referenceArchitecture(building,mappedBuildings,null);
  root.updateMatrixWorld(true);
  const street=new THREE.Vector3(31.722,0,-1.628),bay=new THREE.Vector3(31.720,0,-.852);
  const along=bay.clone().sub(street).normalize(),out=new THREE.Vector3(-along.z,0,along.x);
  const y=m=>.031+.06*m;
  function depth(u,height){
    const point=street.clone().lerp(bay,u).setY(y(height));
    const ray=new THREE.Raycaster(point.clone().addScaledVector(out,.3),out.clone().negate());
    const hit=ray.intersectObject(root,true)[0];
    assert.ok(hit,'end wall must close behind each sample');
    return hit.point.sub(point).dot(out);
  }
  // The upper opening is wider than the lower. Three lights have a broad
  // middle pane; both mullions sit between the glass and the outer surround.
  for(const [level,width] of [[7.6,.53],[4.25,.46]]){
    const glass=depth(.5,level),wall=depth(.04,level),field=depth(.16,level);
    assert.ok(glass<field-.001&&field<wall-.001,'two physical recesses');
    for(const u of [.5-width*.25,.5+width*.25]){
      assert.ok(depth(u,level)>glass+.001&&depth(u+.018,level)<field-.001);
    }
  }
  assert.ok(depth(.248,7.6)<depth(.248,4.25)-.001,'upper jamb outboard of lower jamb');
  for(const h of [5.10,8.76]){
    const section=Array.from({length:32},(_,i)=>depth(.50,h-.16+i*.025));
    assert.ok(Math.max(...section)>.019&&Math.max(...section)<.026,'hood tip in measured depth range');
    assert.ok(Math.min(...section)<-.003,'recess below hood');
    assert.ok(depth(.08,h)<.001&&depth(.92,h)<.001,'hood stops before end piers');
  }
  assert.equal(windows.filter(w=>new THREE.Vector3(Math.sin(w.ry),0,Math.cos(w.ry)).dot(out)>.99&&w.x<32).length,0);
});
