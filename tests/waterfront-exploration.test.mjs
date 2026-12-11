import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
import {boundWaterfrontFocus,initialPierFocus,moveWaterfrontFocus,openingLens,openingYaw,orbitOffset} from '../app/camera.ts';
import {cinematicOrbit} from '../app/cinematic-camera.ts';
import {ferryPose,ferryCycle,ferryFleet} from '../app/motion.ts';
import {boardingStops,buildFerryTerminal,createBoardingBrows} from '../app/ferry-terminal.ts';
import {bayReliefPosition} from '../app/bay-relief.ts';
import {gateSurvey} from '../app/golden-gate.ts';

test('camera-relative travel stays within the two ends and can enter and leave the narrow wooden pier',()=>{
  function walk(from,yaw,forward,strafe,seconds){
    let point={onPier:initialPierFocus(from.x,from.z),...from};
    for(let i=0;i<seconds*30;i++){
      const next=moveWaterfrontFocus(point.x,point.z,yaw,forward,strafe,1/30,point.onPier);
      assert.ok(Math.hypot(next.x-point.x,next.z-point.z)<=5.2/30+.00001);
      point=next;
    }
    return point;
  }
  const home={x:0,z:0};
  const south=walk(home,Math.PI/2,1,0,25);
  assert.equal(south.x,-90.844);
  const north=walk(home,0,0,1,60);
  assert.deepEqual(north,{onPier:false,x:129.945,z:-28.649});
  const spur=walk({x:27.3,z:0},Math.PI,1,0,12);
  assert.ok(Math.abs(spur.x-27.3)<.001&&Math.abs(spur.z-14.45)<.001);
  assert.ok(walk(spur,0,1,0,8).z<0);
  assert.deepEqual(boundWaterfrontFocus(0,-100),{x:0,z:-10.891666666666666});
  const diagonal=walk(home,0,1,1,.5);
  assert.ok(Math.abs(Math.hypot(diagonal.x,diagonal.z)-2.6)<.00001);
});

test('Legacy static opening strafe reaches both waterfront ends',()=>{
  const southX=-90.844,northX=129.945;
  const viewports=[
    {width:1440,height:900,southZ:-30.9,northZ:-29.274},
    {width:768,height:1024,southZ:-32.6,northZ:-28.649},
    {width:390,height:844,southZ:-32.6,northZ:-28.649},
  ];

  for(const {width,height,southZ,northZ} of viewports){
    const yaw=openingYaw(width,height);
    for(const dt of [1/30,1/60,1/120,.09]){
      let point={x:0,z:0,onPier:false};
      function holdStrafe(strafe){
        for(let i=0;i<Math.ceil(100/dt);i++){
          const next=moveWaterfrontFocus(point.x,point.z,yaw,0,strafe,dt,point.onPier);
          assert.ok(Math.hypot(next.x-point.x,next.z-point.z)<=5.2*dt+1e-8);
          assert.ok((next.x-point.x)*strafe<=1e-8);
          assert.equal(next.onPier,false);
          if(next.x===point.x&&next.z===point.z)return next;
          point=next;
        }
        assert.fail(`No endpoint at ${width}x${height}, ${dt} seconds, strafe ${strafe}`);
      }

      assert.deepEqual(holdStrafe(1),{x:southX,z:southZ,onPier:false});
      assert.deepEqual(holdStrafe(-1),{x:northX,z:northZ,onPier:false});
      assert.deepEqual(holdStrafe(1),{x:southX,z:southZ,onPier:false});
    }
  }
});

test('normal Explore keys make the King–Jefferson–King trip from both live film landings',()=>{
  for(const [width,height] of [[1280,800],[768,1024],[390,844]]){
    for(const shot of ['bridge-to-city','city-to-bridge']){
      const {target:[x,,z],yaw}=cinematicOrbit(shot,1,width,height);
      const usesForwardKeys=shot==='bridge-to-city';
      const southZ=usesForwardKeys||width<height?-32.6:-30.9;
      const northZ=usesForwardKeys||width<height?-28.649:-29.274;
      for(const dt of [1/30,1/60,1/120,.09,.12]){
        let point={x,z,onPier:initialPierFocus(x,z)};
        const track=direction=>{
          const forward=usesForwardKeys?-direction:0;
          const strafe=usesForwardKeys?0:-direction;
          for(let i=0;i<Math.ceil(180/dt);i++){
            const {x,z,onPier}=point;
            point=moveWaterfrontFocus(x,z,yaw,forward,strafe,dt,onPier);
            assert.ok(Math.hypot(point.x-x,point.z-z)<=5.2*dt+1e-8);
            assert.ok((point.x-x)*direction>=-1e-8);
            assert.equal(point.onPier,false);
            if(point.x===x&&point.z===z)return point;
          }
          assert.fail(`No waterfront limit reached at ${width}×${height}, ${shot}, ${dt}s, direction ${direction}`);
        };
        assert.deepEqual(track(-1),{x:-90.844,z:southZ,onPier:false});
        assert.deepEqual(track(1),{x:129.945,z:northZ,onPier:false});
        assert.deepEqual(track(-1),{x:-90.844,z:southZ,onPier:false});
      }
    }
  }
});

function pierSevenGuard(){
  const map=JSON.parse(readFileSync(new URL('../public/data/sf-waterfront.json',import.meta.url)));
  const ring=map.piers.find(p=>p.name==='Pier 7').p.slice(0,-1);
  const edge=i=>ring[(i+1)%ring.length];
  const winding=Math.sign(ring.reduce((sum,[x,z],i)=>sum+x*edge(i)[1]-z*edge(i)[0],0));
  const normals=ring.map(([x,z],i)=>{
    const [u,v]=edge(i),length=Math.hypot(u-x,v-z);
    return [winding*(v-z)/length,winding*(x-u)/length];
  });
  // Miter to the inner edge of the modeled top rail.
  const guard=ring.map(([x,z],i)=>{
    const [a,b]=normals[(i+ring.length-1)%ring.length],[c,d]=normals[i];
    const inset=(.019+.0054/2)/(1+a*c+b*d);
    return [x-inset*(a+c),z-inset*(b+d)];
  });
  function assertAboard(x,z){
    if(z<.02)return;
    const hits=[];
    guard.forEach(([a,b],i)=>{
      const [c,d]=guard[(i+1)%guard.length];
      if((b>z)!==(d>z))hits.push(a+(c-a)*(z-b)/(d-b));
    });
    hits.sort((a,b)=>a-b);
    const right=hits.findIndex(hit=>hit>27.28);
    assert.ok(right%2===1 && hits[right-1]<=x && x<=hits[right],`outside center guard at ${x}, ${z}`);
  }
  return {guard,assertAboard};
}

test('Pier 7 focus clears the modeled timber guard through the shoulders and returns to shore',()=>{
  const {assertAboard}=pierSevenGuard();
  for(const dt of [1/30,1/60,1/144,.09]){
    function travel(x,z,yaw,forward,strafe,seconds=7){
      let onPier=initialPierFocus(x,z);
      for(let i=0;i<Math.ceil(seconds/dt);i++){
        const next=moveWaterfrontFocus(x,z,yaw,forward,strafe,dt,onPier);
        assert.ok(Math.hypot(next.x-x,next.z-z)<=5.2*dt+1e-8);
        for(const t of [.25,.5,.75,1]){
          const depth=z+(next.z-z)*t;
          if(depth>1.6||onPier||next.onPier)assertAboard(x+(next.x-x)*t,depth);
        }
        ({x,z,onPier}=next);
      }
      return {x,z};
    }
    for(const x of [26.91,27.28,27.66])assert.ok(travel(x,14.45,0,1,0).z<0);
    for(const sign of [-1,1])assert.ok(travel(27.28,14.45,.2*sign,1,sign).z<0);
    assert.ok(travel(27.28,14.45,0,0,1).x-travel(27.28,14.45,0,0,-1).x>.69);
    const head=travel(27.28,0,Math.PI,1,0);
    assert.equal(head.z,14.45);
    assert.ok(Math.abs(head.x-27.28)<1e-9);
    assert.equal(travel(0,0,Math.PI/2,1,0,60).x,-90.844);
    assert.deepEqual(travel(0,0,0,0,1,60),{x:129.945,z:-28.649});
    assert.deepEqual(travel(25,1,0,0,1,60),{x:129.945,z:-28.649});
  }
});

test('Pier 7 turns clear the inside rail between frames through both flares and the head',()=>{
  const {guard,assertAboard}=pierSevenGuard();
  // Check both limits of each linear rail segment, including horizontal
  // returns, instead of sampling only the endpoints of long frames.
  const cuts=[.02,...guard.flatMap(([,z])=>[z-1e-8,z+1e-8])];
  const step=(p,yaw,forward,strafe,dt)=>{
    const q=moveWaterfrontFocus(p.x,p.z,yaw,forward,strafe,dt,p.onPier);
    assert.ok(Math.hypot(q.x-p.x,q.z-p.z)<=5.2*dt+1e-8);
    if(q.onPier||p.onPier){
      assertAboard(q.x,q.z);
      for(const z of cuts){
        if(z<=Math.min(p.z,q.z)||z>=Math.max(p.z,q.z))continue;
        assertAboard(p.x+(q.x-p.x)*(z-p.z)/(q.z-p.z),z);
      }
    }
    return q;
  };
  const cadence=[1/144,.12,1/60,.09,1/30,1/120];
  for(const side of [-1,1]){
    for(const frames of [[.12],cadence,[...cadence].reverse()]){
      let n=0;
      const dt=()=>frames[n++%frames.length];
      let p={x:side<0?27.17:27.30,z:-.31,onPier:false};
      const approach=Math.PI+Math.asin(.338719005*side);
      for(let i=0;i<400&&p.z<14.45;i++)p=step(p,approach,1,0,dt());
      assert.equal(p.z,14.45);
      assert.equal(p.onPier,true);
      for(let i=0;i<24;i++)p=step(p,0,0,-side,dt());
      assert.ok((27.28-p.x)*side>.34);
      for(let i=0;i<400&&p.z>-.5;i++)p=step(p,-side*.2,1,i%3===0?side:0,dt());
      assert.ok(p.z<=-.5&&!p.onPier);
    }
    for(const corner of [5.45,6.88,13.58])for(const dir of [-1,1]){
      let p={x:27.28,z:corner-dir*.32,onPier:true};
      for(let i=0;i<6;i++)p=step(p,0,0,side,1/60);
      const q=step(p,(dir===1?Math.PI:0)+dir*side*.2,1,0,.12);
      assert.ok((q.z-corner)*dir>.2);
    }
  }
  // The very first long frame can also cross the low-X entrance rail.
  const entry=step({x:27.05042,z:-.27658,onPier:false},Math.PI+.09,1,0,.12);
  assert.ok(entry.onPier&&entry.z>.3);
});

test('Pier 7 enters from the mouth and holds the branch until the inland exit',()=>{
  const step=(x,z,onPier,yaw=Math.PI)=>moveWaterfrontFocus(x,z,yaw,1,0,.09,onPier);
  for(const x of [27.065,27.42])assert.equal(step(x,-.3,false).onPier,true);
  for(const x of [27.064,27.421])assert.equal(step(x,-.3,false).onPier,false);
  for(const depth of [0,1]){
    let focus={x:26.5,z:depth,onPier:false};
    while(focus.x<27.28-1e-9){
      focus=moveWaterfrontFocus(focus.x,focus.z,0,0,1,Math.min(1/60,(27.28-focus.x)/5.2),focus.onPier);
      assert.equal(focus.onPier,false);
    }
    for(let i=0;i<360;i++)focus=step(focus.x,focus.z,focus.onPier);
    assert.equal(focus.z,14.45);
    assert.equal(focus.onPier,true);
  }
  assert.equal(step(27.51,1,false).onPier,false);
  assert.equal(step(27.28,-.12,false,Math.PI*.6).onPier,false);
  assert.equal(step(27.28,.3,true,0).onPier,true);
  assert.equal(step(27.28,0,true,0).onPier,false);
});

test('outward orbit frames the actual Bay islands and East Bay on desktop and phone',()=>{
  for(const [width,height] of [[1440,900],[390,844]]){
    for(const [lon,lat,h] of [[-122.363,37.81,4],[-122.370,37.824,.3],[-122.27,37.81,4]]){
      const [x,z]=bayReliefPosition(lon,lat),yaw=Math.atan2(-x,-z);
      const lens=openingLens(width,height);
      const c=new THREE.PerspectiveCamera(35,width/height,.35,1800);c.setFocalLength(lens.focalLength);
      orbitOffset(lens,yaw,0,c.position);c.position.y+=2.4;
      c.lookAt(0,2.4,0);c.updateMatrixWorld();
      const image=new THREE.Vector3(x,h,z).project(c);
      assert.ok(Math.abs(image.x)<.99&&Math.abs(image.y)<.99&&image.z<1);
    }
  }
  const [x,z]=bayReliefPosition(...gateSurvey.south);
  assert.ok(x>0&&z<0&&Math.hypot(x,z)>440,'Golden Gate is in the distant northwestern view');
});

test('the opening ferry is on final approach, all scheduled gates receive service and deployed brows reach their vessels',()=>{
  assert.equal(ferryFleet.length,8);
  const first=ferryPose(0,0);
  assert.equal(first.phase,'arriving');assert.ok(ferryPose(2,0).z<first.z);
  assert.ok(first.z-boardingStops.E[1]<6&&first.z-boardingStops.E[1]>3);
  const service=new Set(),root=new THREE.Group(),brows=createBoardingBrows(ferryFleet.length);
  const terminal=buildFerryTerminal((geometry,color,x,y,z,parent)=>{
    const mesh=new THREE.Mesh(geometry);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  },root);
  for(let i=0;i<ferryFleet.length;i++){
    const pose=ferryPose(0,i);let previous=pose;
    for(let t=.25;t<2*ferryCycle;t+=.25){
      const p=ferryPose(t,i);
      assert.ok(Math.hypot(p.x-previous.x,p.z-previous.z)<.78+.012*Math.hypot(p.x,p.z));
      if(Math.hypot(p.x,p.z)<60)assert.ok(Math.abs(Math.atan2(Math.sin(p.heading-previous.heading),Math.cos(p.heading-previous.heading)))<.45);
      if(p.phase==='alongside'){
        service.add(p.gate);assert.equal(p.wake,0);
        assert.equal(p.x,previous.x);
        if(p.brow===1){
          const x=p.stopX,z=p.stopZ,side=Math.sign(p.x-x);
          const mat=new THREE.Matrix4();brows.update(i,p);brows.mesh.getMatrixAt(i,mat);
          const extent=new THREE.Box3().setFromBufferAttribute(brows.mesh.geometry.attributes.position).applyMatrix4(mat);
          assert.ok(extent.min.z<z&&extent.max.z>z);
          const shipDoor=p.x-side*(p.hullHalfBeam-.006);
          assert.ok(extent.min.x<shipDoor&&extent.max.x>shipDoor,'Deployed plate meets the passenger ledge');
          const landing=terminal.getObjectByName('Gate '+p.gate+' floating pontoon');
          for(const pile of (landing?.children||[]).filter(c=>c.name==='Independent guide pile')){
            assert.ok(Math.abs(p.x-pile.position.x)>p.hullHalfBeam+.055,'Hull clears the pile and its collar');
          }
        }
      }else assert.equal(p.brow,0);
      previous=p;
    }
  }
  assert.deepEqual([...service].sort(),['B','C','E','F','G']);
});

test('walking starts on Ferry Building pavement and turns or zooms about a stationary eye',async()=>{
  const {readWalkGround,startWalk,moveWalk,positionWalkCamera,walkingEyeHeight,walkEntryYaw}=await import('../app/waterfront-walk.ts');
  const ground=await readWalkGround(),start=startWalk(ground),camera=new THREE.PerspectiveCamera();
  const {ferryTreeWalkHeight}=await import('../app/ferry-tree-walks.ts');
  assert.ok(Math.abs(ground(-5.99,-2.03)-.0451)<.00001);
  assert.ok(Math.abs(start.y-ferryTreeWalkHeight(start.x,start.z))<1e-6);
  const lens=positionWalkCamera(camera,start,walkEntryYaw,0,1),eye=camera.position.clone();
  assert.equal(eye.y,start.y+1.65*.06);
  assert.ok(camera.getWorldDirection(new THREE.Vector3()).x>.9999);
  assert.equal(positionWalkCamera(camera,start,walkEntryYaw+.4,.2,2),2*lens);
  assert.deepEqual(camera.position,eye);
  assert.ok(Math.abs(walkingEyeHeight-.099)<1e-12);
  const next=moveWalk(ground,start,walkEntryYaw,1,0,.1);
  assert.ok(next.x>start.x);
  assert.ok(Math.abs(Math.hypot(next.x-start.x,next.z-start.z)-.0093)<1e-8);
  const diagonal=moveWalk(ground,start,walkEntryYaw,1,1,.1);
  assert.ok(Math.abs(Math.hypot(diagonal.x-start.x,diagonal.z-start.z)-.0093)<1e-8);
  assert.equal(next.y,ground(next.x,next.z));
  assert.deepEqual(moveWalk(ground,next,walkEntryYaw,-1,0,.1),start);
});

test('walking crosses the detailed-to-regional pavement seam on the actual triangles and stops at unsupported cells',async()=>{
  const {readWalkGround,moveWalk}=await import('../app/waterfront-walk.ts');
  const {quayWalkJoin}=await import('../app/quay-walk-join.ts');
  const ground=await readWalkGround(),geometry=quayWalkJoin(),join=new THREE.Mesh(geometry);
  const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
  for(let x=96.01;x<97.70;x+=.03){
    const z=-6.01026-(x-96)*.3711;
    ray.ray.origin.set(x,.5,z);
    const hit=ray.intersectObject(join)[0];
    assert.ok(hit&&Math.abs(ground(x,z)-hit.point.y)<.00001,'graded foot contact at '+x);
  }
  geometry.dispose();join.material.dispose();
  assert.ok(Number.isFinite(ground(-97.57,-43.65)),'Second and King');
  assert.ok(Number.isFinite(ground(122.83,-21.01)),'Pier 39 approach');
  for(const [x,z] of [[0,13],[-100,-44]])assert.equal(ground(x,z),undefined);
  const point={x:0,y:0,z:0};
  const walls=(x,z)=>x<=0&&z<=0?0:undefined;
  assert.deepEqual(moveWalk(walls,point,0,0,1,1),point);
  assert.ok(moveWalk(walls,point,0,1,1,.1).z<0,'slide along the wall');
  assert.deepEqual(moveWalk(()=>.1,point,0,1,0,.1),point,'no climbing an unsupported ledge');
});

test('the walking controller crosses both covered sidewalks in both directions',async()=>{
  const {readWalkGround,moveWalk}=await import('../app/waterfront-walk.ts');
  const ground=await readWalkGround();
  for(const [x,z,slope] of [[123.00823,-21.14202,-1.032],[138.99706,-37.26235,-1.256]]){
    const dx=1/Math.hypot(1,slope),dz=slope*dx;
    const start={x:x-.30*dx,z:z-.30*dz};
    let p={...start,y:ground(start.x,start.z)};
    assert.ok(Number.isFinite(p.y));
    const yaw=Math.atan2(-dx,-dz);
    for(const direction of [1,-1]){
      for(let i=0;i<100;i++)p=moveWalk(ground,p,yaw,direction,0,.006/.093);
      const offset=direction===1?.30:-.30;
      assert.ok(Math.hypot(p.x-x-offset*dx,p.z-z-offset*dz)<1e-7);
      assert.equal(p.y,ground(p.x,p.z));
    }
  }
});

test('Walk pad owns one thumb independently of scene contacts and clears stale motion',async t=>{
  const {attachWalkPad}=await import('../app/walk-pad.ts');
  const pad=new EventTarget(),scene=new EventTarget();
  const previous={window:globalThis.window,document:globalThis.document};
  globalThis.window=new EventTarget();
  globalThis.document=new EventTarget();
  t.after(()=>{
    for(const [key,value] of Object.entries(previous)){
      if(value===undefined)delete globalThis[key];else globalThis[key]=value;
    }
  });
  let captured=null,motion;
  Object.assign(pad,{
    firstElementChild:{style:{}},
    getBoundingClientRect:()=>({left:0,top:0,width:104,height:104}),
    setPointerCapture:id=>{captured=id;},
    hasPointerCapture:id=>id===captured,
    releasePointerCapture:()=>{captured=null;},
  });
  function send(target,type,id,x=52,y=10){
    target.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{pointerId:id,button:0,clientX:x,clientY:y}));
  }
  for(const stop of ['pointerup','pointercancel','lostpointercapture','blur','hidden','unmount']){
    const detach=attachWalkPad(pad,(forward,strafe)=>{motion=[forward,strafe];});
    send(pad,'pointerdown',2);
    send(scene,'pointerdown',1);
    send(scene,'pointermove',1,99,90);
    send(pad,'pointerdown',3);
    send(pad,'pointermove',3,1,90);
    send(pad,'pointercancel',3);
    assert.deepEqual(motion,[1,0]);
    assert.equal(captured,2);
    send(pad,'pointermove',2,52,55);
    assert.deepEqual(motion,[0,0]);
    send(pad,'pointermove',2,96,90);
    assert.deepEqual(motion,[-1,1]);
    if(stop==='hidden'){
      document.hidden=true;
      document.dispatchEvent(new Event('visibilitychange'));
      document.hidden=false;
    }else if(stop==='blur')window.dispatchEvent(new Event('blur'));
    else if(stop==='unmount')detach();
    else send(pad,stop,2);
    send(pad,'pointermove',2);
    assert.deepEqual(motion,[0,0],stop);
    assert.equal(captured,null);
    assert.equal(pad.firstElementChild.style.transform,'');
    detach();
    send(pad,'pointerdown',4);
    assert.equal(captured,null);
  }
});
