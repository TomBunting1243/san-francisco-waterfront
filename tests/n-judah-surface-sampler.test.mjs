import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {createNJudahSurface} from '../app/n-judah-surface.ts';
import {createJudahSurfaceSampler} from '../app/n-judah-surface-sampler.ts';
import {createJudahRoutePose} from '../app/n-judah-route.ts';
import {createJudahLRV4} from '../app/n-judah-lrv4.ts';
import {placeJudahLRV4} from '../app/n-judah-placement.ts';
import {createJudahSeamSampler} from './n-judah-mesh-reference.mjs';
import {judahSurfacePaths as paths} from '../app/n-judah-surface.ts';
import {trackCenterlines,buildStreetcarTrack} from '../app/streets.ts';

test('registered steel, truck and collector replay', {skip:!process.env.JUDAH_REGISTRATION},()=>{
  const read=name=>JSON.parse(readFileSync(process.env.JUDAH_REGISTRATION+'/'+name));
  const {west,east}=read('registered.json'),tail=read('replay.json').kingSimulatedLeadCab;
  const tracks={west:west.trackXZ,east:east.trackXZ,kingApproach:tail.approachXZ,kingReturn:tail.oppositeCabBacktrackReferenceXZ};
  const poseAt=createJudahRoutePose(tracks),car=createJudahLRV4();
  const [,addedHead,addedWire]=createNJudahSurface().children;
  const legacy=[],mat=new T.MeshBasicMaterial();
  function part(g,x,y,z){
    const m=new T.Mesh(g,mat);m.position.set(x,y,z);legacy.push(m);return m;
  }
  buildStreetcarTrack((w,h,d,x,y,z)=>part(new T.BoxGeometry(w,h,d),x,y,z),
    (a,b,r)=>{const delta=b.clone().sub(a),mid=a.clone().lerp(b,.5);
      const m=part(new T.CylinderGeometry(r,r,delta.length(),5),...mid.toArray());
      m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return m;});
  const heads=[addedHead,...legacy.filter(m=>m.name==='Running rail')];
  const wires=[addedWire,...legacy.filter(m=>m.name==='Contact wire')];
  const start=performance.now(),physical=createJudahSurfaceSampler(tracks,heads,wires);
  const setupMs=performance.now()-start,holds={},counts={},times=[];
  let maxHeightMm=0,maxWireMm=0,maxFaceMm=0,witnesses=0,maxTangentDegrees=0;
  const ray=new T.Raycaster(),at=new T.Vector3(),down=new T.Vector3(0,-1,0),up=new T.Vector3(0,1,0);
  function hit(p,wire=false){
    ray.set(at.set(p.x,wire?.24:.16,p.z),wire?up:down);
    return ray.intersectObjects(wire?wires:heads,false)[0]?.point.y;
  }
  const referenceCar=createJudahLRV4(),failed=new Set(),controlCosts=[],analyticCosts=[];
  let maxTruckMm=0,maxTruckAngle=0,maxSeamMm=0;
  const reference={};
  const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.0001;
  for(const [i,dir] of ['west','east'].entries()){
    const line=i?tracks.east.slice().reverse():tracks.west;
    const common=trackCenterlines[i],start=line.findIndex(p=>near(p,common[0]));
    let n=1;while(line[start+n]&&common[n]&&near(line[start+n],common[n]))n++;
    const cross=paths['160312618'];
    const points=i?paths.east:[...paths.east.slice(0,paths.east.findIndex(p=>near(p,cross[0]))),
      ...cross,...paths.west.slice(paths.west.findIndex(p=>near(p,cross.at(-1)))+1)];
    reference[dir]=createJudahSeamSampler([...points,...common.slice(1,n)],heads,wires);
  }
  const oracle=pose=>reference[pose.track==='east'||pose.track==='kingApproach'?'east':'west'](pose);
  const repairedTimes=new Set([228.125, 232.375, 462.875, 501.5, 502.125, 503.875, 505.625, 509.125, 518.375, 522.125, 991.375, 995.625, 997.875, 999.25, 1001.75, 1004, 1006.875, 1009.75, 1011.625, 1013.125, 1018.375, 1024.375, 1024.875, 1278.75]);
  const verifiedRepairs=new Set();
  const seams=[1572,1704,1854,1866];
  for(const rate of [1,2,4,8]){
    const clock=new Set(Array.from({length:Math.ceil(1866*8/rate)},(_,i)=>i/8*rate));
    for(const t of seams){clock.add(t);clock.add(t-rate/1024);}
    for(const t of [212,221,224,1282,1292,1301])clock.add(t);
    for(const t of clock){
      const pose=poseAt(t),begin=performance.now(),track=physical(pose);
      if(!track){assert.ok(['east','west'].includes(pose.track));continue;}
      let result;
      try{result=placeJudahLRV4(car,pose,track);}catch(e){
        assert.ok(!seams.includes(t)&&![212,221,224,1282,1292,1301].includes(t),String(t)+': '+e);
        if(!failed.has(t)){
          assert.throws(()=>placeJudahLRV4(referenceCar,pose,oracle(pose)),{message:e.message},'mesh parity at '+t);
          failed.add(t);
        }
        const key=pose.track+' '+e.message;
        const group=holds[key]??={count:0,first:t,last:t};(group.simSeconds??=[]);if(!group.simSeconds.includes(t))group.simSeconds.push(t);group.count++;group.last=Math.max(group.last,t);
        continue;
      }
      times.push(performance.now()-begin);
      counts[rate+' '+pose.track]=(counts[rate+' '+pose.track]??0)+1;
      maxHeightMm=Math.max(maxHeightMm,result.maxHeightErrorM*1000);
      const shoe=car.contact.getWorldPosition(new T.Vector3());
      maxWireMm=Math.max(maxWireMm,shoe.distanceTo(result.wire)/.06*1000);
      if((rate===1&&(Number.isInteger(t/7)||repairedTimes.has(t)))||seams.some(s=>s===t||s-rate/1024===t)||[212,221,224,1282,1292,1301].includes(t)){
        const beforeMesh=performance.now();
        placeJudahLRV4(referenceCar,pose,oracle(pose));
        controlCosts.push(performance.now()-beforeMesh);
        analyticCosts.push(times.at(-1));
        for(let i=0;i<3;i++){
          const a=car.trucks[i].pivot,b=referenceCar.trucks[i].pivot;
          maxTruckMm=Math.max(maxTruckMm,a.getWorldPosition(new T.Vector3()).distanceTo(b.getWorldPosition(new T.Vector3()))/.06*1000);
          maxTruckAngle=Math.max(maxTruckAngle,a.getWorldQuaternion(new T.Quaternion()).angleTo(b.getWorldQuaternion(new T.Quaternion()))*180/Math.PI);
        }
        for(const p of result.contacts){
          const y=hit(p);assert.ok(y!==undefined);
          maxFaceMm=Math.max(maxFaceMm,Math.abs(track.railTopAt(p.x,p.z)-y)/.06*1000);
        }
        const wireY=hit(result.wire,true);assert.ok(wireY!==undefined);
        maxFaceMm=Math.max(maxFaceMm,Math.abs(result.wire.y-wireY)/.06*1000);
        for(const axle of [-7.45,0,7.45]){
          const actual=[],reference=[];
          for(const d of [-.95,.95]){
            const {left,right}=track.rails(axle+d);
            const l=hit(left),r=hit(right);
            if(l===undefined||r===undefined)continue;
            const p=left.clone().lerp(right,.5);actual.push(p);reference.push(p.clone().setY((l+r)/2));
          }
          if(actual.length===2)maxTangentDegrees=Math.max(maxTangentDegrees,
            actual[1].sub(actual[0]).angleTo(reference[1].sub(reference[0]))*180/Math.PI);
        }
        if(rate===1&&repairedTimes.has(t))verifiedRepairs.add(t);
        witnesses++;
      }
    }
  }
  for(const rate of [1,2,4,8])for(const t of seams){
    function landmarks(s){
      const pose=poseAt(s);
      placeJudahLRV4(car,pose,physical(pose));
      return [...car.trucks.flatMap(truck=>truck.wheels),car.contact].map(n=>n.getWorldPosition(new T.Vector3()));
    }
    const before=landmarks(t-rate/1024),after=landmarks(t);
    for(let i=0;i<before.length;i++)maxSeamMm=Math.max(maxSeamMm,before[i].distanceTo(after[i])/.06*1000);
    assert.equal(poseAt(t).speedMps,0);
  }
  assert.ok(maxSeamMm<.01&&maxTruckMm<.001&&maxTruckAngle<.00001);
  const median=arr=>arr.sort((a,b)=>a-b)[arr.length>>1];
  times.sort((a,b)=>a-b);
  console.log(JSON.stringify({counts,holds,distinctMeshConfirmedFailures:failed.size,witnesses,maxTruckMm,maxTruckAngle,maxSeamMm,matchedMeshMedianMs:median(controlCosts),matchedAnalyticMedianMs:median(analyticCosts),maxFaceMm,maxHeightMm,maxWireMm,maxTangentDegrees,setupMs,
    medianMs:times[Math.floor(times.length*.5)],p95Ms:times[Math.floor(times.length*.95)]},null,2));
  assert.deepEqual(verifiedRepairs,repairedTimes);
  assert.equal(failed.size,110);
  assert.ok(witnesses>100&&maxFaceMm<.001&&maxTangentDegrees<.00001);
  for(const rate of [1,2,4,8])for(const road of Object.keys(tracks))assert.ok(counts[rate+' '+road]>20);
  for(const t of [780,792])assert.equal(physical(poseAt(t)),undefined);
});
