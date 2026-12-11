import {upperPlazaY} from '../app/plaza-levels.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createFerryMarket,ferryMarketSchedule} from '../app/ferry-market.ts';
import {buildFerryTerminal,ferryConnections,fixedFerryApron} from '../app/ferry-terminal.ts';
import {routes,routeWidth} from '../app/waterfront-routes.ts';

const at=iso=>new Date(iso);
function scene(market,iso,still=false){
  const rev=market.update(+at(iso),still);
  const [boxes,roofs,people,flies]=market.root.children;
  const matrix=new THREE.Matrix4();
  function transforms(mesh){
    return Array.from({length:mesh.count},(_,i)=>{mesh.getMatrixAt(i,matrix);return matrix.elements.slice();});
  }
  return {rev,boxes:transforms(boxes),roofs:[...transforms(roofs),...transforms(flies)],people:transforms(people)};
}
const section=(array,where)=>array.filter(m=>where==='rear'?m[14]>1:where==='artist'?m[14]<-6:m[14]>-3&&m[14]<-1);
const position=(matrix)=>matrix.slice(12,15);
const width=(matrix)=>Math.hypot(...matrix.slice(0,3));
test('both plazas trade daily on the Pacific clock, including weekdays, holidays and both daylight-saving offsets',()=>{
  const market=createFerryMarket(),open=scene(market,'2026-11-21T20:00Z');
  for(const iso of ['2026-03-03T18:00Z','2026-03-10T17:00Z','2026-11-26T20:00Z','2026-12-24T20:00Z','2026-12-31T20:00Z']){
    const schedule=ferryMarketSchedule(at(iso));
    assert.equal(schedule.front,1);assert.equal(schedule.rear,1);
    const sample=scene(market,iso);
    for(const key of ['roofs','boxes','people']){
      assert.deepEqual(sample[key].filter(m=>m[14]>-3),open[key].filter(m=>m[14]>-3));
    }
  }
  assert.equal(ferryMarketSchedule(at('2026-11-21T08:00Z')).artist,0);
  assert.equal(ferryMarketSchedule(at('2026-11-21T20:00Z')).artist,1);
});
test('both market crews reverse setup at 2 pm and leave by 2:30 Pacific; artists keep trading',()=>{
  const market=createFerryMarket();
  for(const offset of ['-07:00','-08:00']){
    const day=offset==='-07:00'?'2026-07-06':'2026-12-25';
    for(const [clock,phase] of [['07:29',0],['07:30',0],['07:45',.5],['08:00',1],['14:00',1],['14:15',.5],['14:30',0],['23:59',0]]){
      const schedule=ferryMarketSchedule(at(day+'T'+clock+offset));
      assert.equal(schedule.front,phase);assert.equal(schedule.rear,phase);
    }
  }
  const during=scene(market,'2026-11-21T22:15Z'),setup=scene(market,'2026-11-21T15:45Z');
  for(const key of ['roofs','boxes','people']){
    assert.deepEqual(during[key].filter(m=>m[14]>-6),setup[key]);
    assert.ok(setup[key].some(m=>m[14]>1)&&section(setup[key],'front').length);
  }
  const packed=scene(market,'2026-11-21T22:27Z');
  assert.equal(packed.roofs.filter(m=>m[14]>-6).length,0);
  // At the flower pitch the outgoing cart carries four buckets, all twelve
  // blooms, a folded cloth and a flat placard. Check actual batch transforms.
  const tint=new THREE.Color();
  const deck=packed.boxes.find((m,i)=>{
    market.root.children[0].getColorAt(i,tint);
    return tint.getHexString()==='68726b'&&Math.abs(width(m)-.112)<1e-6&&
      m[12]>2.50&&m[12]<2.85&&m[14]>-1.84&&m[14]<-1.65;
  });
  assert.ok(deck);
  const onCart=m=>Math.abs(m[12]-deck[12])<.056&&Math.abs(m[14]-deck[14])<.029;
  function cartParts(batch,matrices,color){
    return matrices.filter((m,i)=>{market.root.children[batch].getColorAt(i,tint);return onCart(m)&&tint.getHexString()===color;});
  }
  assert.equal(cartParts(0,packed.boxes,'7f8881').length,4);
  assert.equal(cartParts(0,packed.boxes,'e7d7ad').length,1);
  assert.equal(['c46678','dbb350','b15c48','a684ac'].flatMap(color=>cartParts(2,packed.people,color)).length,12);
  const late=scene(market,'2026-11-21T22:29:59Z');
  assert.ok(late.boxes.some(m=>m[14]>-6)&&late.people.some(m=>m[14]>-6));
  for(const still of [false,true]){
    const clear=scene(market,'2026-11-21T22:30Z',still);
    for(const key of ['roofs','boxes','people'])assert.ok(clear[key].length&&clear[key].every(m=>m[14]<-6));
    assert.equal(clear.roofs.length,5);
  }
  const night=scene(market,'2026-11-21T08:00Z');
  assert.ok(market.root.children.every(m=>!m.visible));
  assert.deepEqual([night.boxes.length,night.roofs.length,night.people.length],[0,0,0]);
});
test('fixed-plaza pitches wrap around the south end without obstructing the ferry loop, kiosks or gate approaches',()=>{
  const market=createFerryMarket(),s=scene(market,'2026-11-21T20:00Z');
  const rear=s.roofs.filter(m=>m[14]>2),south=s.roofs.filter(m=>m[12]<-6.2&&m[14]>-1.2&&m[14]<1.8);
  assert.equal(rear.length,27);assert.equal(south.length,7);
  assert.equal(section(s.roofs,'front').length,15);assert.equal(section(s.roofs,'artist').length,5);
  const root=new THREE.Group(),terminal=buildFerryTerminal((g,c,x,y,z,parent)=>{
    const mesh=new THREE.Mesh(g);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  },root);
  root.updateMatrixWorld(true);
  const shelter=terminal.getObjectByName('Golden Gate Ferry Terminal waiting shelter');
  const shelterBounds=new THREE.Box3().setFromObject(shelter);
  const boundary=fixedFerryApron.p.map(p=>new THREE.Vector2(...p));
  const shape=new THREE.Shape(boundary),geometry=new THREE.ShapeGeometry(shape);
  const deck=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
  const ray=new THREE.Raycaster(),foot=routes.ferry.getSpacedPoints(250);
  for(const m of rear){
    const [x,,z]=position(m);
    const roofBox=new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(...position(m)),new THREE.Vector3(width(m),.054,.19));
    assert.ok(!roofBox.intersectsBox(shelterBounds),'shelter/kiosk overlap at '+[x,z]);
    assert.ok(ferryConnections.every(c=>Math.hypot(x-c.from[0],z-c.from[1])>c.width/2+.19));
    for(const dx of [-.1,.1])for(const dz of [-.1,.1]){
      ray.set(new THREE.Vector3(x+dx,z+dz,1),new THREE.Vector3(0,0,-1));assert.ok(ray.intersectObject(deck).length);
    }
    assert.ok(Math.min(...foot.map(p=>Math.hypot(x-p.x,z-p.z)))>routeWidth.ferry/2+.1);
  }
  assert.ok(market.root.children.every(m=>m.isInstancedMesh&&m.visible&&m.count<=m.instanceMatrix.count&&Number.isFinite(m.boundingSphere.radius)));
  assert.ok(section(s.boxes,'artist').length>section(s.boxes,'front').length/14);
});
test('the Embarcadero Plaza art row stands above the lower court and clears the Market crossings',async()=>{
  const {embarcaderoPlaza}=await import('../app/embarcadero-plaza.ts');
  const {marketAxis}=await import('../app/curb-survey.ts');
  const plaza=embarcaderoPlaza(),market=createFerryMarket();
  const paved=plaza.children.filter(o=>o.name==='Granite terraces, lawns and walks'||o.name==='Halprin brick court');
  const box=new THREE.Box3(),matrix=new THREE.Matrix4(),ray=new THREE.Raycaster();
  const down=new THREE.Vector3(0,-1,0),footprints=[];
  market.update(+at('2026-11-21T20:00Z'));
  const [parts,canopies]=market.root.children;
  canopies.geometry.computeBoundingBox();parts.geometry.computeBoundingBox();
  for(let i=0;i<canopies.count;i++){
    canopies.getMatrixAt(i,matrix);
    if(matrix.elements[14]>-6)continue;
    const footprint=canopies.geometry.boundingBox.clone().applyMatrix4(matrix);
    assert.ok(!footprints.some(other=>other.intersectsBox(footprint)),'art pitches overlap');
    footprints.push(footprint);
    for(const x of [footprint.min.x,footprint.max.x])for(const z of [footprint.min.z,footprint.max.z]){
      assert.ok(z>-10&&z< -8.25&&x>.15&&x<.85,'outside the row between the Hyatt and the plaza restroom');
      assert.ok(x-marketAxis(z)>.92,'pitch intrudes into the Market pedestrian approach');
      ray.set(new THREE.Vector3(x,1,z),down);
      const top=ray.intersectObjects(paved,false)[0];
      assert.equal(top?.object.name,'Granite terraces, lawns and walks');
      assert.ok(Math.abs(top.point.y-upperPlazaY)<.00001,'canopy corner crosses the terrace step');
    }
  }
  assert.equal(footprints.length,5);
  // Count counters independently of roofs: two artists use open displays.
  const open=scene(market,'2026-11-21T20:00Z');
  const counters=section(open.boxes,'artist').filter(m=>Math.abs(width(m)-.128)<1e-5&&Math.abs(m[5]-.007)<1e-5);
  assert.equal(counters.length,7);
  for(const m of counters){
    assert.ok(Math.abs((m[13]+m[5]/2-upperPlazaY)/.06-.925)<.001);
    ray.set(new THREE.Vector3(m[12],1,m[14]),down);
    assert.ok(Math.abs(ray.intersectObjects(paved,false)[0].point.y-upperPlazaY)<.00001);
  }
  const roofWidths=section(open.roofs,'artist').map(width).sort((a,b)=>a-b);
  for(const [i,expected] of [.156*.78,.156*.78,.156,.156,.18].entries())
    assert.ok(Math.abs(roofWidths[i]-expected)<1e-5,'artist shelter width');
  const feet=[];
  for(let i=0;i<parts.count;i++){
    parts.getMatrixAt(i,matrix);
    if(matrix.elements[14]>-6||Math.abs(matrix.elements[5]-.13)>.00001)continue;
    box.copy(parts.geometry.boundingBox).applyMatrix4(matrix);
    ray.set(new THREE.Vector3(matrix.elements[12],1,matrix.elements[14]),down);
    const floor=ray.intersectObjects(paved,false)[0];
    assert.ok(floor&&Math.abs(floor.point.y-box.min.y)<.00001,'canopy foot meets level paving');
    feet.push(box.min.y);
  }
  assert.equal(feet.length,14);
});
test('outdoor tables follow documented storefronts and leave the passenger routes and market aisles open',async()=>{
  const {ferryPatios}=await import('../app/ferry-patios.ts');
  const {ferryPassengerPose,ferryPassengerCount}=await import('../app/ferry-passengers.ts');
  const {ferryCycle}=await import('../app/ferry-service.ts');
  const {ferryPose}=await import('../app/motion.ts');
  const layout=ferryPatios();layout.updateMatrixWorld(true);
  const tables=layout.children.map(o=>new THREE.Box3().setFromObject(o)),counts=new Map();
  const mappedFrontages=new Map([['The Slanted Door',[4.17,5.88]],['Hog Island Oyster Co.',[1.63,3.27]],
    ['Red Bay Coffee',[-4.26,-3.61]],["Taylor's Automatic Refresher",[4.27,5.88]]]);
  for(const [i,table] of layout.children.entries()){
    const name=table.name.replace(' outdoor table',''),[lo,hi]=mappedFrontages.get(name);
    counts.set(name,(counts.get(name)??0)+1);
    assert.ok(tables[i].min.x>lo&&tables[i].max.x<hi);
    if(name==='The Slanted Door'){
      assert.ok(tables[i].min.z>1.48&&tables[i].min.z<1.51);
      assert.ok(tables[i].max.z<1.601,'furniture stays behind arcade columns');
      assert.ok(tables[i].min.x>4.58,'keep the entrance clear');
    }else assert.ok(name==="Taylor's Automatic Refresher"?tables[i].min.z> -1.568&&tables[i].max.z< -1.37:tables[i].min.z>1.64&&tables[i].max.z<2.17);
    assert.ok(tables.slice(0,i).every(t=>!t.intersectsBox(tables[i])));
    assert.ok(ferryConnections.every(c=>Math.hypot(table.position.x-c.from[0],table.position.z-c.from[1])>.42));
  }
  assert.deepEqual(Object.fromEntries(counts),{'The Slanted Door':6,'Hog Island Oyster Co.':5,'Red Bay Coffee':3,"Taylor's Automatic Refresher":6});
  const market=createFerryMarket(),s=scene(market,'2026-11-21T20:00Z');
  const stallBounds=s.roofs.filter(m=>m[14]>-3).map(m=>{
    const [x,,z]=position(m);
    return new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(x,.12,z),
      new THREE.Vector3(Math.abs(m[0])+Math.abs(m[8]),.25,Math.abs(m[2])+Math.abs(m[10])+.06));
  });
  for(const pitch of stallBounds)assert.ok(tables.every(t=>!t.intersectsBox(pitch)),'vendor canopy over dining table');
  const obstacles=[...tables,...stallBounds];
  for(let t=0;t<2*ferryCycle;t+=.5)for(let i=0;i<ferryPassengerCount;i++){
    const p=ferryPassengerPose(t,i,ferryPose(t,0));
    assert.ok(obstacles.every(b=>Math.hypot(Math.max(0,b.min.x-p.x,p.x-b.max.x),Math.max(0,b.min.z-p.z,p.z-b.max.z))>.026),
      'passenger meets an outdoor table or market at '+[p.x,p.z]);
  }
});

test('seeking, reload and quiet-mode tableaux reconstruct deterministic geometry',()=>{
  const market=createFerryMarket(),target='2026-11-21T16:44:53Z',fresh=scene(createFerryMarket(),target);
  scene(market,'2026-11-21T19:45Z');scene(market,'2026-11-17T08:01Z');
  const seek=scene(market,target);
  for(const key of ['boxes','roofs','people'])assert.deepEqual(seek[key],fresh[key]);
  const quiet=scene(market,target,true),hold=scene(market,'2026-11-21T16:44:59Z',true);
  assert.deepEqual(quiet,hold);
  assert.notDeepEqual(scene(market,'2026-11-21T16:50:00Z',true).roofs,hold.roofs);
  const open=scene(market,'2026-11-17T18:00Z',true);
  assert.equal(scene(market,'2026-11-17T19:00Z',true).rev,open.rev);
});

test('front plaza tables carry bouquets, produce bins and Foodwise program materials at separate pitches',()=>{
  const market=createFerryMarket();
  market.update(+at('2026-11-21T20:00Z'));
  const [boxes,roofs,rounds]=market.root.children;
  function items(mesh,centerX,z=-1.84){
    const matrix=new THREE.Matrix4(),color=new THREE.Color(),parts=[];
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);mesh.getColorAt(i,color);
      const {elements:m}=matrix;
      if(Math.abs(m[12]-centerX)<.18&&Math.abs(m[14]-z)<.16)
        parts.push({x:m[12],y:m[13],w:width(m),h:Math.hypot(...m.slice(4,7)),color:color.getHexString()});
    }
    return parts;
  }
  assert.equal(items(roofs,1.94)[0].color,'408456','green information canopy');
  assert.equal(items(roofs,-2.70)[0].color,'da7731','orange tasting canopy');
  for(const x of [-2.70,1.94])
    assert.equal(items(boxes,x).filter(p=>p.color==='8d9a78').length,3,'maps or recipe cards');
  assert.equal(items(rounds,2.41).filter(p=>['c46678','dbb350','b15c48','a684ac'].includes(p.color)).length,12);
  assert.equal(items(boxes,2.88).filter(p=>p.color==='bd9a6a').length,3,'three slatted produce bins');
  const bins=items(boxes,2.88);
  const base=bins.find(p=>p.color==='a18260'&&Math.abs(p.w-.064)<.00001);
  for(const rim of bins.filter(p=>['b99970','bd9a6a'].includes(p.color))){
    assert.ok(Math.abs((rim.y-rim.h/2)-(base.y+base.h/2))<.00001,'crate slats meet the top of the box');
  }
  assert.equal(items(boxes,.71,-9.87).filter(p=>p.color==='465d63').length,3,'screen-printed shirts on the back rail');
  for(const mesh of [boxes,roofs,rounds]){
    const m=new THREE.Matrix4();mesh.geometry.computeBoundingBox();
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m);
      if(m.elements[14]<-3||m.elements[14]>-1)continue;
      const b=mesh.geometry.boundingBox.clone().applyMatrix4(m);
      assert.ok(b.max.x< -1.7||b.min.x>1.7,'Clock tower approach remains clear');
    }
  }
});

test('the baked waterfront keeps populated farmers market batches in the opening camera frustum',async()=>{
  const {createLandscape}=await import('../app/landscape.ts');
  const {openingCamera,openingLens,openingYaw,orbitOffset}=await import('../app/camera.ts');
  const world=createLandscape(),market=world.ferryMarket;
  market.update(+at('2026-11-19T20:00Z'));
  world.root.updateMatrixWorld(true);
  assert.equal(world.root.getObjectByName(market.root.name),market.root);
  await checkFrontMarketContacts(world);
  const {frontMarketShopperPose,frontMarketShopperCount}=await import('../app/market-shoppers.ts');
  const down=new THREE.Vector3(0,-1,0),floorRay=new THREE.Raycaster();
  for(let i=0;i<frontMarketShopperCount;i++){
    for(let t=0;t<=44;t+=1.75){
      const pose=frontMarketShopperPose(t,i);
      floorRay.set(new THREE.Vector3(pose.x,.19,pose.z),down);
      const chunks=world.architectureChunks.filter(m=>floorRay.ray.intersectsBox(m.geometry.boundingBox));
      const top=floorRay.intersectObjects(chunks,false)[0];
      assert.ok(top&&Math.abs(top.point.y-pose.y)<.001,'shoes meet the finished bayfront apron');
    }
  }
  const {ferryPatios}=await import('../app/ferry-patios.ts');
  for(const table of ferryPatios().children){
    const {x,y,z}=table.position;
    floorRay.set(new THREE.Vector3(x+.018,y+.001,z+.018),down);
    const chunks=world.architectureChunks.filter(m=>floorRay.ray.intersectsBox(m.geometry.boundingBox));
    const ground=floorRay.intersectObjects(chunks,false)[0];
    assert.ok(ground&&Math.abs(ground.point.y-y)<.001,'table on finished paving at '+[x,y,z,ground?.point.y]);
    floorRay.set(new THREE.Vector3(x,y+.15,z),down);
    const top=floorRay.intersectObjects(chunks,false)[0];
    assert.ok(top&&Math.abs(top.point.y-y-.046)<.001,'exposed dining top at '+[x,y,z,top?.point.y]);
  }
  const frame=new THREE.Matrix4(),roofs=market.root.children[1];
  for(let i=0;i<roofs.count;i++){
    roofs.getMatrixAt(i,frame);
    const [x,,z]=position(frame.elements);
    if(z<=2&&!(x<-6.2&&z>-1.2))continue;
    const floor=z>2?.096:.106;
    for(const dx of [-.088,.088])for(const dz of [-.088,.088]){
      floorRay.set(new THREE.Vector3(x+dx,floor+.22,z+dz),down);
      const chunks=world.architectureChunks.filter(m=>floorRay.ray.intersectsBox(m.geometry.boundingBox));
      const ground=floorRay.intersectObjects(chunks,false)[0];
      assert.ok(ground&&Math.abs(ground.point.y-floor)<.006,'new pitch meets open paving at '+[x+dx,z+dz,ground?.point.y]);
    }
  }
  const target=new THREE.Vector3(...openingCamera.target),matrix=new THREE.Matrix4(),frustum=new THREE.Frustum();
  for(const [w,h] of [[1440,950],[1920,1080],[390,844]]){
    const camera=new THREE.PerspectiveCamera(20,w/h,.35,1800),lens=openingLens(w,h);
    orbitOffset(lens,openingYaw(w,h),0,camera.position);
    camera.position.add(target);camera.lookAt(target);camera.setFocalLength(lens.focalLength);
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    const [,,,flies,drapes]=market.root.children;
    let visibleCanopies=0;
    for(const batch of market.root.children){
      assert.ok(batch.visible&&batch.layers.test(camera.layers)&&frustum.intersectsObject(batch));
      batch.geometry.computeBoundingBox();
      let frontInView=0;
      for(let i=0;i<batch.count;i++){
        batch.getMatrixAt(i,matrix);
        if(matrix.elements[14]<-3||matrix.elements[14]>-1)continue;
        if(frustum.intersectsBox(batch.geometry.boundingBox.clone().applyMatrix4(matrix)))frontInView++;
      }
      if(batch===roofs||batch===flies)visibleCanopies+=frontInView;
      // The old eight-canopy portrait crop contains both program desks
      // and six white tents. Landscape includes all fifteen pitches.
      const minimum=batch===roofs?2:batch===flies||batch===drapes?(w<h?6:13):8;
      assert.ok(frontInView>=minimum,batch.name+' front instances inside the '+w+'px opening');
    }
    assert.equal(visibleCanopies,w<h?8:15,'both canopy batches in the opening');
    // A surveyed plaza furnishing can cover part of a tent. Rays must still
    // actually reach each program desk's canvas through the built architecture.
    for(const x of [-2.70,1.94]){
      const exposed=[-.065,0,.065].some(dx=>{
        const aim=new THREE.Vector3(x+dx,.162,-1.86),direction=aim.sub(camera.position).normalize();
        const ray=new THREE.Raycaster(camera.position,direction),hit=ray.intersectObject(roofs)[0];
        if(!hit||Math.abs(hit.point.x-x)>.11)return false;
        ray.far=hit.distance-.001;
        const obstacles=world.architectureChunks.filter(m=>ray.ray.intersectsBox(m.geometry.boundingBox));
        return !ray.intersectObjects(obstacles,false).length;
      });
      assert.ok(exposed,'Program canopy at '+x+' occluded at '+w+'px');
    }
  }
  // From the permitted row's customer aisle, the print remains visible below
  // the awning and between the two people at the counter.
  const boxes=market.root.children[0],paint=new THREE.Color(),prints=[];
  for(let i=0;i<boxes.count;i++){
    boxes.getColorAt(i,paint);if(paint.getHexString()==='5c8681')prints.push(i);
  }
  assert.equal(prints.length,1);
  boxes.getMatrixAt(prints[0],matrix);
  const aim=new THREE.Vector3().setFromMatrixPosition(matrix),eye=new THREE.Vector3(.28,upperPlazaY+.100,-8.74);
  const printRay=new THREE.Raycaster(eye,aim.clone().sub(eye).normalize());
  const hit=printRay.intersectObjects(market.root.children,false)[0];
  assert.ok(hit?.object===boxes&&hit.instanceId===prints[0],'open sightline to held print');
  printRay.far=hit.distance-.001;
  const blockers=world.architectureChunks.filter(m=>printRay.ray.intersectsBox(m.geometry.boundingBox));
  assert.equal(printRay.intersectObjects(blockers,false).length,0,'clear plaza aisle');
});

test('four shoppers walk separate aisles and stop within reach of goods at both neighboring counters',async()=>{
  const {frontMarketShopperCount,frontMarketShopperPose:pose}=await import('../app/market-shoppers.ts');
  const pitches=new Map([[-4.88,'produce'],[-4.41,'flowers'],[-3.17,'produce'],[-2.70,'cards'],
    [1.94,'cards'],[2.41,'flowers'],[3.65,'produce'],[4.12,'flowers']]);
  const market=createFerryMarket(),matrix=new THREE.Matrix4(),obstacles=[];
  market.update(+at('2026-11-21T20:00Z'));
  for(const batch of market.root.children){
    batch.geometry.computeBoundingBox();
    for(let i=0;i<batch.count;i++){
      batch.getMatrixAt(i,matrix);
      if(matrix.elements[14]<-3||matrix.elements[14]>-1)continue;
      const b=batch.geometry.boundingBox.clone().applyMatrix4(matrix);
      if(b.min.y<.145&&b.max.y>.031)obstacles.push(b);
    }
  }
  assert.equal(frontMarketShopperCount,4);
  const checked=new Set();
  let movingAtStart=0;
  for(let i=0;i<frontMarketShopperCount;i++){
    if(!pose(0,i).standing)movingAtStart++;
    let moving=0,standing=0;
    for(let time=-1;time<=46;time+=.125){
      const p=pose(time,i),next=pose(time+.125,i);
      const stride=Math.hypot(next.x-p.x,next.z-p.z);
      assert.ok(stride<=.013,'walking speed and continuity through cycle boundaries');
      const turn=next.heading-p.heading;
      assert.ok(Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn)))<.4,'continuous turn toward counter');
      assert.ok(obstacles.every(b=>Math.hypot(Math.max(0,b.min.x-p.x,p.x-b.max.x),
        Math.max(0,b.min.z-p.z,p.z-b.max.z))>.022),'body clearance from frames, tables, customers and vendors');
      for(let j=0;j<i;j++){
        const other=pose(time,j);
        assert.ok(Math.hypot(p.x-other.x,p.z-other.z)>1,'separate browsing aisles');
      }
      if(!p.standing){moving++;continue;}
      standing++;
      if(next.standing)assert.equal(stride,0);
      assert.equal(p.heading,Math.PI/2,'facing the counter');
      if(checked.has(p.x))continue;
      checked.add(p.x);
      const kind=pitches.get(p.x);assert.ok(kind);
      const eye=new THREE.Vector3(p.x,p.y+.101,p.z);
      const goods=kind==='flowers'?[p.x+.028,p.y+.099,-1.867]:
        kind==='cards'?[p.x-.007,p.y+.061,-1.875]:[p.x,p.y+.076,-1.871];
      const ray=new THREE.Raycaster(eye,new THREE.Vector3(...goods).sub(eye).normalize(),0,.11);
      const hits=ray.intersectObjects(market.root.children,false),hit=hits[0];assert.ok(hit);
      const color=new THREE.Color();hit.object.getColorAt(hit.instanceId,color);
      // An open flower faces the shopper. Its seed disk must touch the
      // colored petals on the same sightline, without an intervening object.
      if(kind==='flowers'&&color.getHexString()==='68412b'){
        assert.equal(hit.object,market.root.children[2]);
        assert.equal(hits[1]?.object,hit.object);
        assert.ok(hits[1].distance-hit.distance<.003);
        hits[1].object.getColorAt(hits[1].instanceId,color);
      }
      const tones=kind==='flowers'?['c46678','dbb350','b15c48','a684ac']:
        kind==='cards'?['8d9a78']:['af5240','738852','cd9c53','9e6658'];
      assert.ok(tones.includes(color.getHexString()),'clear line of sight to '+kind+' at '+p.x);
    }
    assert.ok(standing>60&&moving>60);
  }
  assert.deepEqual(checked,new Set(pitches.keys()));
  assert.ok(movingAtStart>0&&movingAtStart<frontMarketShopperCount);
});

test('the print and clothing racks meet plaza grade and every display clears both crossing parties',async()=>{
  const {plazaCrossingCount,plazaCrossingPose}=await import('../app/plaza-walkers.ts');
  const {signalPeriod}=await import('../app/waterfront-signals.ts');
  const {embarcaderoPlaza,plazaStandingHeight}=await import('../app/embarcadero-plaza.ts');
  const plaza=embarcaderoPlaza();
  const market=createFerryMarket(),matrix=new THREE.Matrix4(),objects=[];
  market.update(+at('2026-11-21T20:00Z'));
  let frameFeet=0;
  for(const batch of market.root.children){
    batch.geometry.computeBoundingBox();
    for(let i=0;i<batch.count;i++){
      batch.getMatrixAt(i,matrix);const {elements:m}=matrix;
      if(m[14]>-6)continue;
      const b=batch.geometry.boundingBox.clone().applyMatrix4(matrix);
      objects.push(b);
      if(m[14]>-8.78&&m[14]<-8.32&&Math.abs(width(m)-.003)<1e-6&&m[5]>.1){
        const support=Math.max(...[b.min.x,b.max.x].flatMap(x=>
          [b.min.z,b.max.z].map(z=>plazaStandingHeight(plaza,x,z))));
        assert.ok(Math.abs(b.min.y-support)<.00001,'rack or canopy upright misses paving at '+m[12]+','+m[14]);
        frameFeet++;
      }
    }
  }
  assert.equal(frameFeet,8,'four awning posts and four clothes-rail uprights');
  for(let t=0;t<signalPeriod*2;t+=.125)for(let i=0;i<plazaCrossingCount;i++){
    const p=plazaCrossingPose(t,i);
    assert.ok(objects.every(b=>Math.hypot(Math.max(0,b.min.x-p.x,p.x-b.max.x),
      Math.max(0,b.min.z-p.z,p.z-b.max.z))>.025),'crossing shoulder clearance');
  }
});

async function checkFrontMarketContacts(world){
  const {addSurveyBlocks}=await import('../app/survey-blocks.ts');
  const pavement=new THREE.Group(),material=new THREE.MeshBasicMaterial();
  addSurveyBlocks((g,c,x,y,z)=>{
    const mesh=new THREE.Mesh(g,material);mesh.position.set(x,y,z);pavement.add(mesh);return mesh;
  });
  const {taylorTerrace}=await import('../app/taylors-refresher.ts');
  pavement.add(new THREE.Mesh(taylorTerrace(),material));
  pavement.updateMatrixWorld(true);
  const market=createFerryMarket(),m=new THREE.Matrix4(),color=new THREE.Color();
  const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
  const contacts=new Set(),heights=new Map();
  const point=new THREE.Vector3();
  function supportHeight(x,z){
    const key=x.toFixed(6)+','+z.toFixed(6);
    if(heights.has(key))return heights.get(key);
    ray.ray.origin.set(x,.08,z);
    const hit=ray.intersectObjects(pavement.children,false)[0]??
      ray.intersectObjects(world.architectureChunks.filter(chunk=>ray.ray.intersectsBox(chunk.geometry.boundingBox)),false)[0];
    assert.ok(hit,'missing foot support');
    heights.set(key,hit.point.y);
    return hit.point.y;
  }
  for(const clock of ['15:32','15:42','15:47','15:54','20:00','22:09','22:24']){
    market.update(+at('2026-11-21T'+clock+'Z'));
    for(const batch of market.root.children){
      for(let i=0;i<batch.count;i++){
        batch.getMatrixAt(i,m);const [x,,z]=position(m.elements);
        if(z> -1.6||z< -2.1)continue;
        batch.getColorAt(i,color);const c=color.getHexString(),w=width(m.elements);
        const steel=c==='68726b'&&Math.abs(w-.003)<.00001;
        const board=c==='a18260'&&Math.abs(w-.006)<.00001;
        if(!steel&&!board&&c!=='424945'&&c!=='465453'&&c!=='393f41')continue;
        let gap=Infinity;
        const points=batch.geometry.attributes.position;
        for(let j=0;j<points.count;j++){
          point.fromBufferAttribute(points,j).applyMatrix4(m);
          if(point.y>m.elements[13])continue;
          gap=Math.min(gap,point.y-supportHeight(point.x,point.z));
        }
        assert.ok(Math.abs(gap)<.00035,'contact '+[clock,c,x,z,gap]);
        contacts.add(board?'board':steel?'support':c);
      }
    }
  }
  assert.deepEqual(contacts,new Set(['support','board','424945','465453','393f41']));
}

test('white pitch staff and shoppers have paired shoes, varied stances and supported market props',()=>{
  const market=createFerryMarket(),[boxes,,rounds]=market.root.children;
  const noon=Date.parse('2026-12-11T12:00:00-08:00');
  market.update(noon,false,0);
  const color=new THREE.Color();
  function parts(mesh,hex){
    const rows=[];
    for(let i=0;i<mesh.count;i++){
      mesh.getColorAt(i,color);
      if(color.getHexString()!==hex)continue;
      const m=new THREE.Matrix4();mesh.getMatrixAt(i,m);rows.push(m);
    }
    return rows;
  }
  const shoes=parts(boxes,'393f41');
  assert.equal(shoes.length,32,'12 sellers and four shoppers beyond the exchange');
  const stands=parts(boxes,'767e76').map(m=>m.elements[12]);
  const angles=new Set();
  for(let i=0;i<shoes.length;i+=2){
    const a=shoes[i].elements,b=shoes[i+1].elements;
    const spacing=Math.hypot(a[12]-b[12],a[14]-b[14]);
    assert.ok(spacing>.016&&spacing<.023);
    assert.ok(stands.some(x=>Math.abs(x-a[12])<.13));
    assert.ok(Math.abs(a[12]+2.23)>.2,'exchange pitch unchanged');
    angles.add(Math.atan2(a[8],a[10]).toFixed(2));
  }
  assert.ok(angles.size>=7);
  assert.equal(parts(boxes,'87684a').length,8,'two handles at each shopper bag');
  assert.equal(parts(boxes,'617952').length,9,'three stems in each florist bunch');
  assert.equal(parts(boxes,'b18a60').length,3,'three tasting trays');
  assert.equal(parts(rounds,'d0984d').length,2,'two single fruit offers');
  assert.equal(parts(boxes,'d1b382').length,4,'four open paper bags');
  const capacity=market.root.children.map(mesh=>mesh.instanceMatrix.count);
  assert.deepEqual(capacity,[2400,56,1200,15,15]);
  const state=()=>market.root.children.map(mesh=>{
    assert.ok(mesh.count<=mesh.instanceMatrix.count);
    return [mesh.instanceMatrix.array.slice(0,mesh.count*16),mesh.instanceColor.array.slice(0,mesh.count*3)];
  });
  const open=state();
  // The last café vendor passes under the rear scissor rail while climbing
  // the approach. Keep the same stature all the way to the loading position.
  const hair=()=>parts(rounds,'948779').filter(m=>m.elements[12]>5&&m.elements[14]<-1.65);
  const atCounter=hair();
  assert.equal(atCounter.length,2);
  market.update(noon+123*60000);
  const onSlope=hair();
  assert.equal(onSlope.length,2);
  const fly=market.root.children[3],points=fly.geometry.attributes.position;
  const pitch=parts(fly,'e8e7e2').find(m=>Math.abs(m.elements[12]-5.06)<.001);
  const vertex=i=>new THREE.Vector3().fromBufferAttribute(points,i).applyMatrix4(pitch);
  rounds.geometry.computeBoundingBox();
  for(const [j,m] of onSlope.entries()){
    assert.deepEqual(m.elements.slice(0,12),atCounter[j].elements.slice(0,12));
    assert.ok(m.elements[13]>atCounter[j].elements[13]+.008);
    const box=rounds.geometry.boundingBox.clone().applyMatrix4(m);
    for(let i=0;i<points.count;i+=3){
      assert.ok(!box.intersectsTriangle(new THREE.Triangle(vertex(i),vertex(i+1),vertex(i+2))),'head clears rear frame');
    }
  }
  for(const offset of [1,2,3,4,6,10,20,30]){
    market.update(noon-(240+offset)*60000,false,1);
    const before=parts(boxes,'393f41');
    state();
    market.update(noon+(120+offset)*60000,false,9);
    assert.deepEqual(parts(boxes,'393f41'),before);
    if(offset>=4)assert.equal(before.length,0,'clear when carts return');
  }
  market.update(noon,true,0);
  assert.deepEqual(state(),open,'quiet reopen restores the same tableau');
});
