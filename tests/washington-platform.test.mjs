import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createWashingtonPlatforms,washingtonRiderPose} from '../app/washington-platform.ts';
import {ambientStreetcarCall,ambientStreetcarPeriod,washingtonStopX,washingtonDoorOpening,washingtonDwell} from '../app/washington-call.ts';
import {driverPose,washingtonRideArrival} from '../app/driver-rides.ts';
import {createStreetcar,setPccFrontDoor} from '../app/streetcar.ts';
import {trackAt,trackCenterlines} from '../app/streets.ts';

const scene=createWashingtonPlatforms(),platforms=scene.root.children.slice(0,2);
scene.root.updateMatrixWorld(true);
function below(group,x,y,z){
  return new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(0,-1,0),0,.35)
    .intersectObjects(group,true).find(hit=>hit.face.normal.y>.8)?.point.y;
}
test('opposing Washington stops have raised accessible landings, lower boarding faces and arch roofs outside car clearance',()=>{
  for(const [i,dir,end,shelter,access] of [[0,1,16.105,14.825,13.73],[1,-1,8.76,10.09,11.08]]){
    const platform=platforms[i],along=(x,d,y)=>below([platform],x,y,trackAt(x,trackCenterlines[i]).z+d*dir);
    assert.ok(Math.abs(along(end-.15*dir,.13,.19)-.1146)<.0002);
    assert.ok(Math.abs(along(access+.14*dir,.18,.12)-.056)<.0002);
    assert.ok(Math.abs(along(shelter,.14,.09)-.067)<.0002);
    assert.ok(along(shelter,.226,.3)>along(shelter-.16,.226,.3)+.009);
    for(let x=Math.min(end,access);x<=Math.max(end,access);x+=.07){
      assert.equal(along(x,.076,.16),undefined,'track envelope stays open at '+x);
    }
  }
});
test('one waiting rider approaches from the crosswalk, boards 1051 through the open front door and uses all four real treads',()=>{
  const {group:car}=createStreetcar();
  const pose=driverPose('streetcar',washingtonRideArrival+2).body;
  car.position.set(pose.x,pose.y,pose.z);car.rotation.y=pose.heading;
  setPccFrontDoor(car,1);car.updateMatrixWorld(true);
  for(let t=-29.5;t<=2.5;t+=.24){
    const p=washingtonRiderPose(t),top=below(platforms,p.x,p.y+.004,p.z);
    assert.ok(Math.abs(top-p.y)<.0003,'on ramp or waiting island at '+t);
  }
  const surveyTimes=[2.98,3.52,4.10,4.68];
  for(const [i,t] of surveyTimes.entries()){
    const p=washingtonRiderPose(t);
    assert.equal(washingtonDoorOpening(t),1);
    assert.ok(Math.abs(below([car],p.x,p.y+.005,p.z)-p.y)<.0003,'real tread '+i+' at '+t);
    const local=car.worldToLocal(new T.Vector3(p.x,p.y,p.z));
    assert.ok(Math.abs(local.x-1.521)<.002,'on front entrance centerline');
    assert.ok(Math.abs(p.y-(.057+[.38,.61,.80,.96][i]*.06))<.0001);
  }
  const a=washingtonRiderPose(-12),b=washingtonRiderPose(-9);
  assert.deepEqual([a.x,a.z,a.walking],[b.x,b.z,false]);
  assert.equal(washingtonRiderPose(5.49).visible,true);
  scene.update(2.98);const expected=scene.root.children[2].position.clone();scene.update(2.98);
  assert.deepEqual(scene.root.children[2].position.toArray(),expected.toArray());
  scene.update(6);assert.equal(scene.root.children[2].visible,true);
});
test('ambient and POV streetcars use the same continuous seven-second Washington dwell and door timing',()=>{
  for(const plaza of [false,true]){
    const first=ambientStreetcarCall(0,plaza),arrival=-first.t;
    assert.ok(arrival>0);
    for(let t=-3;t<10;t+=.10){
      const v=ambientStreetcarCall(arrival+t,plaza),ride=driverPose('streetcar',washingtonRideArrival+t);
      if(t>=0&&t<=washingtonDwell){
        assert.ok(Math.abs(v.station-washingtonStopX)<1e-9);
        assert.ok(Math.abs(ride.station-v.station)<1e-9);
      }else{
        assert.equal(washingtonDoorOpening(t),0);
        assert.ok(Math.abs(ambientStreetcarCall(arrival+t+.02,plaza).station-v.station)<.018);
      }
    }
  }
});

test('the assembled median supports the Washington approach and leaves its walking aisle open',async()=>{
  const {createLandscape}=await import('../app/landscape.ts'),world=createLandscape();
  const batch=world.transit.batch;
  const fixed=[...world.architectureChunks,batch];
  world.transit.update(0,720,false,undefined,-100);
  world.root.updateMatrixWorld(true);
  for(let t=-29.5;t<=2.5;t+=1.15){
    const p=washingtonRiderPose(t);
    const hit=below(fixed,p.x,p.y+.010,p.z);
    assert.ok(Math.abs(hit-p.y)<.0006,'assembled platform supports passenger at '+t);
    for(const dir of [[1,0],[-1,0],[0,1],[0,-1]]){
      const caster=new T.Raycaster(new T.Vector3(p.x,p.y+.068,p.z),new T.Vector3(dir[0],0,dir[1]),0,.011);
      const obstructions=caster.intersectObjects(fixed,false);
      assert.ok(!obstructions.length,'waiting aisle clearance at '+t);
    }
  }
});

function assertPassengerHit(transit,actor,hit){
  const meshes=[];
  transit.poses.traverse(p=>{if(p.isMesh)meshes.push(p);});
  assert.equal(hit?.object.name,transit.batch.name,'first ray hit is in transit draw');
  assert.ok(actor.getObjectById(meshes[hit.batchId].id),'first visible instance belongs to this passenger');
}

test('the same batched passenger clears the stairs and holds the actual stanchion through departure, bends and the final stop',async()=>{
  const {createRideInteriors,placePassenger}=await import('../app/ride-interior.ts');
  const {createPromenadeTransit}=await import('../app/promenade-transit.ts');
  const {rideDuration}=await import('../app/driver-rides.ts');
  const transit=createPromenadeTransit(),actor=transit.poses.getObjectByName('Washington front-door passenger');
  const arm=actor.children.at(-1),cab=createRideInteriors(),camera=new T.PerspectiveCamera();
  cab.show('tram');
  const boarding=driverPose('streetcar',washingtonRideArrival+3);
  transit.update(3,720,false,undefined,3,boarding.body);
  const parts=[];transit.poses.traverse(part=>{if(part.isMesh)parts.push(part);});
  for(const leg of actor.children.slice(1,3)){
    const matrix=new T.Matrix4();transit.batch.getMatrixAt(parts.indexOf(leg),matrix);
    assert.ok(matrix.elements.every((v,i)=>Math.abs(v-leg.matrixWorld.elements[i])<1e-6));
  }
  const down=new T.Vector3(0,-1,0),target=new T.Vector3(),head=new T.Vector3();
  let previous,travel=0;
  for(const t of [5.48,6.55,7.70,8.65,9,12,22,30,rideDuration('streetcar')-washingtonRideArrival]){
    const car=driverPose('streetcar',washingtonRideArrival+t);
    transit.update(t,720,false,undefined,t,car.body);
    assert.equal(actor.visible,true);assert.equal(transit.root.children.length,1);
    camera.position.set(car.eye.x,car.eye.y,car.eye.z);
    camera.lookAt(car.look.x,car.look.y,car.look.z);
    cab.root.position.copy(camera.position);cab.root.quaternion.copy(camera.quaternion);cab.root.updateMatrixWorld(true);
    placePassenger(camera,'tram');
    const feet=cab.root.worldToLocal(actor.position.clone()).divideScalar(.06);
    assert.ok(Math.abs(feet.y+1.19)<.001,'feet stay at saloon floor');
    const floorRay=new T.Raycaster(actor.position.clone().addScaledVector(down,-.001),down,0,.003);
    assert.ok(floorRay.intersectObject(cab.root,true).some(h=>Math.abs(h.point.y-actor.position.y)<.0001));
    if(t<9)continue;
    assert.ok(Math.abs(feet.x-.350)<.002&&Math.abs(feet.z-2.961)<.002);
    const hand=arm.localToWorld(new T.Vector3(-.125,-.05,.201));
    target.copy(cab.root.worldToLocal(hand.clone())).divideScalar(.06);
    assert.ok(Math.hypot(target.x-.67,target.z-2.76)<.002,'fingers meet the first right stanchion');
    const inward=cab.root.localToWorld(new T.Vector3(.67*.06,target.y*.06,2.76*.06));
    const side=new T.Vector3(1,0,0).applyQuaternion(cab.root.quaternion);
    const railRay=new T.Raycaster(inward.addScaledVector(side,.003),side.negate(),0,.006);
    assert.ok(railRay.intersectObject(cab.root,true).length,'physical stanchion present');
    head.copy(actor.localToWorld(new T.Vector3(0,1.53,0)));
    const glance=new T.Raycaster(camera.position,head.clone().sub(camera.position).normalize(),0,.5);
    assertPassengerHit(transit,actor,glance.intersectObjects([cab.root,transit.batch],true)[0]);
    if(previous)travel+=actor.position.distanceTo(previous);
    previous=actor.position.clone();
  }
  assert.ok(travel>12,'passenger travelled to Broadway inside the moving car');
  cab.dispose();
});

test('ambient streetcar carries the rider behind its window and both loop resets leave the platform entrance clear',async()=>{
  const {createPromenadeTransit}=await import('../app/promenade-transit.ts');
  const {streetcarPose}=await import('../app/streets.ts');
  const transit=createPromenadeTransit(),actor=transit.poses.getObjectByName('Washington front-door passenger'),car=createStreetcar().group;
  for(const plaza of [false,true]){
    const arrival=-ambientStreetcarCall(0,plaza).t,period=ambientStreetcarPeriod(plaza);
    const loop=period-(plaza?7:42)/.85;
    for(const time of [arrival+9,loop-.01,loop,loop+.10]){
      const call=ambientStreetcarCall(time,plaza),pose=streetcarPose(call.station);
      transit.update(time,720,false,undefined,call.t,pose);
      if(time>=loop){assert.equal(actor.visible,false,'no platform teleport on reset');continue;}
      assert.ok(actor.visible);
      car.position.set(pose.x,pose.y,pose.z);car.rotation.y=pose.heading;car.updateMatrixWorld(true);
      const target=actor.localToWorld(new T.Vector3(0,1.53,0));
      const outward=new T.Vector3(Math.sin(pose.heading),0,Math.cos(pose.heading));
      const eye=target.clone().addScaledVector(outward,.55);
      const ray=new T.Raycaster(eye,outward.negate(),0,.58);
      assertPassengerHit(transit,actor,ray.intersectObjects([car,transit.batch],true)[0]);
    }
    transit.update(loop+.1,720,false,undefined,-29,streetcarPose(-12));
    assert.ok(actor.visible&&actor.position.x<13.83,'next approach enters at the far crosswalk');
  }
});

test('both boarding legs clear each nosing across their complete mesh and transfer support on the physical steps',()=>{
  const station=createWashingtonPlatforms(),{group:car}=createStreetcar();
  const pose=driverPose('streetcar',washingtonRideArrival+3).body;
  car.position.set(pose.x,pose.y,pose.z);car.rotation.set(0,pose.heading,pose.pitch,'YXZ');
  setPccFrontDoor(car,1);car.updateMatrixWorld(true);
  const legs=station.rider.children.slice(1,3),scale=.06,tolerance=.005;
  const profile=[.067,pose.y+.38*scale,pose.y+.61*scale,pose.y+.80*scale,pose.y+.96*scale];
  const edges=[0,.21,.42,.63];
  // Measure height above the real car at the middle of each horizontal strip.
  for(const [i,edge] of edges.entries()){
    const center=car.localToWorld(new T.Vector3(1.521,0,.42-(edge+.105)*scale/car.scale.z));
    assert.ok(Math.abs(below([car],center.x,.13,center.z)-profile[i+1])<1e-6);
  }
  const origin=car.localToWorld(new T.Vector3(1.521,0,.42));
  const inward=new T.Vector3(-Math.sin(pose.heading),0,-Math.cos(pose.heading));
  const depth=p=>p.clone().sub(origin).dot(inward)/scale;
  const heightAt=z=>profile[edges.filter(edge=>z>=edge).length];
  const times=new Set(Array.from({length:999},(_,i)=>1.45+i/240));
  for(const t of [1.55,1.85,2.12,2.43,2.5,2.70,2.97,2.98,3.44,3.52,3.97,4.10,4.47,4.68,4.80,5.08,5.48,10*Math.PI/5.6]){
    for(const dt of [-1e-6,0,1e-6])times.add(t+dt);
  }
  let lastFeet,previousTime,maximumTravel=0;
  const contacts=new Set();
  for(const t of [...times].sort((a,b)=>a-b)){
    station.update(t,pose);station.root.updateMatrixWorld(true);
    const feet=[];let planted=false;
    for(const leg of legs){
      const g=leg.geometry,pos=g.attributes.position;
      const vertices=Array.from({length:pos.count},(_,i)=>{
        const world=leg.localToWorld(new T.Vector3().fromBufferAttribute(pos,i));
        const z=depth(world);
        assert.ok(world.y>=heightAt(z)-tolerance*scale,'leg vertex buried at '+t);
        return {z,y:world.y};
      });
      // Clipping a triangle against a horizontal strip creates extrema only
      // at original vertices or intersections of triangle edges with its noses.
      // Check the HIGH side at every cut, including the heel and the shin.
      for(let j=0;j<g.index.count;j+=3)for(let k=0;k<3;k++){
        const a=vertices[g.index.getX(j+k)],b=vertices[g.index.getX(j+(k+1)%3)];
        for(const [n,z] of edges.entries())if(z>Math.min(a.z,b.z)&&z<Math.max(a.z,b.z)){
          const y=T.MathUtils.lerp(a.y,b.y,(z-a.z)/(b.z-a.z));
          assert.ok(y>=profile[n+1]-tolerance*scale,'leg face cuts riser '+n+' at '+t);
        }
      }
      const sole=leg.localToWorld(new T.Vector3(0,-.8145,0));
      feet.push(sole);
      if(t>=1.55&&t<=5.08){
        const y=below([car,station.root.children[0]],sole.x,sole.y+.0004,sole.z);
        if(Math.abs(sole.y-y)<.001*scale){
          planted=true;contacts.add(profile.findIndex(h=>Math.abs(h-y)<1e-6));
        }
      }
    }
    if(t>=1.55&&t<=5.08)assert.ok(planted,'missing support at '+t);
    if(lastFeet){
      const motion=feet.map((p,i)=>p.distanceTo(lastFeet[i])/scale);
      maximumTravel=Math.max(maximumTravel,...motion.map(v=>v/(t-previousTime)));
      if(previousTime>=1.55&&t<=5.08)assert.ok(Math.min(...motion)<.001,'both support feet slid at '+t);
    }
    lastFeet=feet;previousTime=t;
  }
  assert.deepEqual([...contacts].sort(),[0,1,2,3,4]);assert.ok(maximumTravel<7,'discontinuous step or seek '+maximumTravel);
  // Seek straight from the stair to the later handhold, then back to boarding.
  station.update(3,pose);station.root.updateMatrixWorld(true);
  const expected=legs.map(l=>l.matrixWorld.clone());
  station.update(9,pose);station.root.updateMatrixWorld(true);assert.ok(legs.every(l=>l.matrixAutoUpdate));
  station.update(3,pose);station.root.updateMatrixWorld(true);
  assert.ok(legs.every((l,i)=>l.matrixWorld.equals(expected[i])));
});

test('the approaching passenger clears both trackside shelter columns on the low platform',()=>{
  const platform=platforms[0],positions=platform.geometry.attributes.position;
  const point=new T.Vector3(),triangle=new T.Triangle();
  for(const station of [14.677,14.973]){
    const centerZ=trackAt(station,trackCenterlines[0]).z+.159;
    // Recover the actual square column footprint from its four base vertices.
    const column=new T.Box3();
    for(let i=0;i<positions.count;i++){
      point.fromBufferAttribute(positions,i).applyMatrix4(platform.matrixWorld);
      if(Math.abs(point.y-.067)<.0001&&Math.abs(point.x-station)<.004&&Math.abs(point.z-centerZ)<.004)
        column.expandByPoint(point);
    }
    assert.ok(column.max.x-column.min.x>.0056&&column.max.z-column.min.z>.0056);
    column.max.y=.22;
    for(let frame=-30*120;frame<=-1.5*120;frame++){
      const t=frame/120,p=washingtonRiderPose(t);
      if(Math.abs(p.x-station)>.04)continue;
      scene.update(t);scene.root.updateMatrixWorld(true);
      for(const part of scene.rider.children){
        const g=part.geometry,vertices=g.attributes.position,index=g.index;
        for(let i=0;i<index.count;i+=3){
          for(const [j,corner] of [triangle.a,triangle.b,triangle.c].entries())
            corner.fromBufferAttribute(vertices,index.getX(i+j)).applyMatrix4(part.matrixWorld);
          assert.ok(!column.intersectsTriangle(triangle),part.name+' intersects shelter column at '+t);
        }
      }
      for(const leg of scene.rider.children.slice(1,3)){
        const vertices=leg.geometry.attributes.position;
        for(let i=0;i<vertices.count;i++){
          point.fromBufferAttribute(vertices,i);
          if(point.y>-.80)continue;
          point.applyMatrix4(leg.matrixWorld);
          assert.ok(Math.abs(below([platform],point.x,.075,point.z)-.067)<.0001,'shoe stays over the low platform');
        }
      }
    }
  }
});
