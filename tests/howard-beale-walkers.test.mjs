import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {howardBealeAttendance,howardBealeWalkerCount,howardBealeWalkerPose} from '../app/howard-beale-walkers.ts';
import {driverPose} from '../app/driver-rides.ts';
import {waterfrontWalker,howardBealeWalkerStart,waterfrontCarCount,waterfrontCyclist,waterfrontCar} from '../app/waterfront-routes.ts';
import {addSurveyBlocks} from '../app/survey-blocks.ts';
import {howardOpenings} from '../app/301-howard-front.ts';
import curbs from '../public/data/curb-survey.json' with {type:'json'};
import trees from '../public/data/howard-trees.json' with {type:'json'};
import lamps from '../public/data/authored-street-lamps.json' with {type:'json'};

test('the Howard visitors and passersby keep both soles on rendered sidewalk and clear mapped obstacles',()=>{
  const root=new THREE.Group();
  addSurveyBlocks((g,c,x,y,z)=>{const m=new THREE.Mesh(g);m.position.set(x,y,z);root.add(m);return m;});
  root.updateMatrixWorld(true);
  const area=new THREE.Box3(new THREE.Vector3(-30,0,-30),new THREE.Vector3(-24,.2,-20));
  const local=root.children.filter(m=>new THREE.Box3().setFromObject(m).intersectsBox(area));
  const lightBuffer=Buffer.from(lamps.coordinates,'base64'),posts=[];
  for(let i=0;i<lightBuffer.length;i+=4)posts.push([lightBuffer.readInt16LE(i)/100,lightBuffer.readInt16LE(i+2)/100]);
  const obstacles=[...posts,...trees.trees.map(t=>t.slice(1,3))].filter(([x,z])=>x>-30&&x<-24&&z>-30&&z<-20);
  const bedEdges=curbs.bealeBeds.flatMap(([ring])=>ring.map(([x,z],i)=>{
    const [xx,zz]=ring[(i+1)%ring.length];
    return new THREE.Line3(new THREE.Vector3(x,0,z),new THREE.Vector3(xx,0,zz));
  }));
  const down=new THREE.Raycaster();down.ray.direction.set(0,-1,0);
  const walkerStart=howardBealeWalkerStart(),nearest=new THREE.Vector3();
  assert.equal(howardBealeWalkerStart('plaza'),-1);assert.equal(howardBealeWalkerStart('street'),-1);
  for(let i=0;i<howardBealeWalkerCount;i++)for(let t=-1;t<(i===0?128:78);t+=.31){
    const p=howardBealeWalkerPose(t,i);assert.deepEqual(waterfrontWalker(t,walkerStart+i),p);
    const prev=howardBealeWalkerPose(t-.02,i);
    assert.ok(Math.hypot(p.x-prev.x,p.z-prev.z)<.0017);
    for(const o of obstacles)assert.ok(Math.hypot(o[0]-p.x,o[1]-p.z)>.06);
    const center=new THREE.Vector3(p.x,0,p.z);
    for(const edge of bedEdges)assert.ok(edge.closestPointToPoint(center,true,nearest).distanceTo(center)>.053);
    if(i===0)continue; // The crossing has its own transformed sole checks below.
    for(const offset of [-.021,.021]){
      down.ray.origin.set(p.x-Math.sin(p.heading)*offset,.095,p.z+Math.cos(p.heading)*offset);
      const top=down.intersectObjects(local,false)[0];
      assert.ok(top&&Math.abs(top.point.y-p.y)<.0004,`slot ${i}, t ${t}: surface ${top?.point.y}`);
    }
  }
});
test('301 Howard visitor stays outside the actual lobby and turns to face its doors during the pause',()=>{
  const [[x,z],[xx,zz]]=howardOpenings[0].edge,len=Math.hypot(xx-x,zz-z),tx=(xx-x)/len,tz=(zz-z)/len;
  const p=howardBealeWalkerPose(10,2);
  assert.ok(p.standing);
  assert.ok(Math.abs((p.x-x)*tx+(p.z-z)*tz-1.068)<.001);
  assert.ok(Math.abs((p.x-x)*(-tz)+(p.z-z)*tx-.08)<.001);
  assert.ok(Math.cos(p.heading)*tz-Math.sin(p.heading)*tx>.999);
});
test('modeled office and shop visits yield to a solitary public-sidewalk walker at night',()=>{
  for(const [h,count] of [[0,0],[6,1],[7,3],[8,4],[17,4],[18,3],[20,1],[22,1],[23,0],[8,4]])
    assert.equal(howardBealeAttendance(h),count);
});

test('both Howard sidewalks clear the turning driver and the moving waterfront traffic independently of walker phase',()=>{
  const visitors=[];
  for(let i=1;i<howardBealeWalkerCount;i++){
    for(let t=0;t<77;t+=.5)visitors.push(howardBealeWalkerPose(t,i));
  }
  for(let t=250;t<282;t+=.2){
    const {eye}=driverPose('bridge',t);
    for(const p of visitors)assert.ok(Math.hypot(p.x-eye.x,p.z-eye.z)>.21);
  }
  for(let t=0;t<90;t+=.75){
    for(let i=0;i<waterfrontCarCount()+3;i++){
      const car=i<3?waterfrontCyclist(t,i):waterfrontCar(t,i-3);
      if('active' in car&&!car.active)continue;
      for(const p of visitors)assert.ok(Math.hypot(p.x-car.x,p.z-car.z)>.26);
    }
  }
});

test('the flagged t266 forward view contains visitors on both sides of Howard',()=>{
  const t=266,{eye,look}=driverPose('bridge',t),forward=Math.atan2(look.z-eye.z,look.x-eye.x);
  const angles=Array.from({length:howardBealeWalkerCount},(_,i)=>{
    const p=waterfrontWalker(t,howardBealeWalkerStart()+i);
    const delta=Math.atan2(p.z-eye.z,p.x-eye.x)-forward;
    return Math.atan2(Math.sin(delta),Math.cos(delta))*180/Math.PI;
  });
  assert.ok(angles.some(a=>a>-25&&a<-5));
  assert.ok(angles.some(a=>a>5&&a<25));
});

test('the north crossing plants both existing shoes on the road, aprons and public walks',async context=>{
  const {createPeople}=await import('../app/people.ts');
  const slot=howardBealeWalkerStart(),people=createPeople(slot+1);
  const shoes=people.group.getObjectByName('Shoes'),matrix=new THREE.Matrix4(),foot=new THREE.Vector3();
  const vertices=shoes.geometry.attributes.position;
  const sole=Array.from({length:vertices.count},(_,i)=>i).filter(i=>vertices.getY(i)<-.016);
  assert.ok(sole.length>=2);
  const surfaces=[];
  addSurveyBlocks((g,c,x,y,z)=>{
    const m=new THREE.Mesh(g);m.position.set(x,y,z);m.updateMatrixWorld();g.computeBoundingBox();
    const box=g.boundingBox.clone().applyMatrix4(m.matrixWorld);
    if(box.min.x<-24&&box.max.x>-29&&box.min.z<-24&&box.max.z>-29)surfaces.push({m,box});
    return m;
  });
  const {FacadePanels}=await import('../app/facade-panels.ts');
  const {appendParkTowerPlaza}=await import('../app/park-tower-plaza.ts');
  const tubs=new FacadePanels(),deck=new FacadePanels();
  appendParkTowerPlaza(tubs,deck,[],[]);
  for(const panels of [tubs,deck]){
    const m=panels.mesh(new THREE.MeshStandardMaterial());
    m.geometry.computeBoundingBox();surfaces.push({m,box:m.geometry.boundingBox});
  }
  const ray=new THREE.Raycaster(undefined,new THREE.Vector3(0,-1,0),0,.095);
  let low=Infinity,high=-Infinity;
  for(let frame=0;frame<=128*16;frame++){
    const t=frame/16,sample=dt=>waterfrontWalker(t+dt,slot),p=sample(0);
    const {eye}=driverPose('bridge',256+t);
    people.setViewer(eye.x,eye.z);
    people.update(slot,p.x,p.z,t,1,p.y,0,p.standing,p.heading,sample);
    for(const side of [0,1]){
      const phase=t*(5.55+(slot%4)*.23)+slot*2.1;
      if(!p.standing&&(phase/(2*Math.PI)+side*.5)%1<.44)continue;
      shoes.getMatrixAt(2*slot+side,matrix);
      for(const vertex of sole){
        foot.fromBufferAttribute(vertices,vertex).applyMatrix4(matrix);
        ray.ray.origin.set(foot.x,.095,foot.z);
        const local=surfaces.filter(({box:b})=>foot.x>=b.min.x&&foot.x<=b.max.x&&foot.z>=b.min.z&&foot.z<=b.max.z);
        const top=ray.intersectObjects(local.map(q=>q.m),false)[0];
        assert.ok(top,'no shoe support '+[t,foot.x,foot.z]);
        const gap=(foot.y-top.point.y)/.06;
        low=Math.min(low,gap);high=Math.max(high,gap);
        assert.ok(gap>-.01&&gap<.032,'shoe gap in metres '+[t,side,gap]);
      }
    }
  }
  context.diagnostic('planted sole vertex range (metres) '+[low,high].map(n=>n.toFixed(4)).join(' to '));
});

function plate(x,z){
  const dx=x+27.00800104,dz=z+33.37263659,det=.0012973094*.001296584+.0084729829*.0084728164;
  return [(dx*.001296584+dz*.0084729829)/det,(-dx*.0084728164+dz*.0012973094)/det];
}
function bodyGap(p,car,heading,halfLength,halfWidth){
  const x=(p.x-car.x)/.06,z=(p.z-car.z)/.06;
  return Math.hypot(Math.max(0,Math.abs(x*Math.cos(heading)+z*Math.sin(heading))-halfLength),
    Math.max(0,Math.abs(z*Math.cos(heading)-x*Math.sin(heading))-halfWidth))-.35;
}
test('both Beale turns and the Howard through sedan clear the north walker at their real clock phases',async context=>{
  const {fremontCrossTrafficPose}=await import('../app/fremont-cross-traffic.ts');
  const {bealePedestrianHeads,bealePoles}=await import('../app/howard-beale-signals.ts');
  const {marketPedestrianPhase,signalAspects}=await import('../app/waterfront-signals.ts');
  const entries=[],exits=[],turnWindows=[[],[]],gaps=[Infinity,Infinity,Infinity];
  const head=bealePedestrianHeads[0],slot=howardBealeWalkerStart(),hz=32;
  let waterfrontMargin=Infinity;
  let inRoad=false,previous=waterfrontWalker(-1/hz,slot),speed=0;
  for(let frame=0;frame<=256*hz;frame++){
    const t=frame/hz,p=waterfrontWalker(t,slot),[u,v]=plate(p.x,p.z);
    const later=waterfrontWalker(t+256,slot);
    assert.ok(Math.hypot(p.x-later.x,p.z-later.z)<1e-9);
    const nextSpeed=Math.hypot(p.x-previous.x,p.z-previous.z)*hz/.06;
    assert.ok(nextSpeed<1.33&&Math.abs(nextSpeed-speed)*hz<1.7);
    assert.ok(Math.abs(Math.sin((p.heading-previous.heading)/2))<.025);
    for(const pole of Object.values(bealePoles))assert.ok(Math.hypot(p.x-pole.x,p.z-pole.z)>.03);
    const occupies=u>820-.35*7&&u<906+.35*7;
    if(occupies){
      assert.ok(v>147&&v<151&&!p.standing);
      assert.equal(signalAspects(t)[1],0);
      const phase=marketPedestrianPhase(t+head.clockOffset);
      assert.notEqual(phase,'stop');
      if(!inRoad){assert.equal(phase,'walk');entries.push(t);}
    }else if(inRoad)exits.push(t);
    previous=p;speed=nextSpeed;inRoad=occupies;
    for(const i of [0,1]){
      const car=fremontCrossTrafficPose(t,i),h=-car.heading,L=i?2.42:2.385,W=i?1.03:.995;
      gaps[i]=Math.min(gaps[i],bodyGap(p,car,h,L,W));
      const corners=[-L,L].flatMap(l=>[-W,W].map(w=>plate(
        car.x+.06*(l*Math.cos(h)-w*Math.sin(h)),car.z+.06*(l*Math.sin(h)+w*Math.cos(h)))));
      const us=corners.map(q=>q[0]),vs=corners.map(q=>q[1]);
      if(Math.max(...us)>822&&Math.min(...us)<902&&Math.max(...vs)>130&&Math.min(...vs)<162){
        assert.equal(signalAspects(t)[1],2);
        assert.ok(!occupies);
        turnWindows[i].push(t);
      }
    }
    if(frame%8===0){
      for(let i=0;i<waterfrontCarCount()+3;i++){
        const actor=i<3?waterfrontCyclist(t,i):waterfrontCar(t,i-3);
        if('active' in actor&&!actor.active)continue;
        waterfrontMargin=Math.min(waterfrontMargin,Math.hypot(p.x-actor.x,p.z-actor.z)/.06);
      }
    }
    // The ride passes Beale on the following lap of the traffic clock.
    const {eye,look}=driverPose('bridge',t+256),h=Math.atan2(look.z-eye.z,look.x-eye.x);
    gaps[2]=Math.min(gaps[2],bodyGap(p,eye,h,2.70,1.34));
  }
  assert.ok(waterfrontMargin>5);
  assert.equal(entries.length,4);assert.equal(exits.length,4);
  assert.ok(gaps.every(n=>n>1.5),String(gaps));
  assert.ok(turnWindows.every(times=>times.length>0));
  context.diagnostic('waterfront fleet minimum center distance (metres) '+waterfrontMargin.toFixed(2));
  context.diagnostic('north walker entries / tail clear by road seconds '+JSON.stringify([entries,exits]));
  context.diagnostic('lead / follower nose to tail at north stripes '+JSON.stringify(turnWindows.map(w=>[w[0],w.at(-1)])));
  context.diagnostic('lead / follower / through sedan gaps in metres '+gaps.map(n=>n.toFixed(2)));
  for(const t of [262,266,268,271.3]){
    const p=waterfrontWalker(t,slot),{eye,look}=driverPose('bridge',t);
    const bearing=Math.atan2(p.z-eye.z,p.x-eye.x)-Math.atan2(look.z-eye.z,look.x-eye.x);
    const angle=Math.atan2(Math.sin(bearing),Math.cos(bearing))*180/Math.PI;
    context.diagnostic('bridge '+t+' s, distance '+(Math.hypot(p.x-eye.x,p.z-eye.z)/.06).toFixed(2)+' m, bearing '+angle.toFixed(1)+' degrees');
    assert.ok(!p.standing);
    if(t<=266)assert.ok(angle>-35&&angle<-10);
    if(t===268)assert.ok(angle>-70&&angle<-55);
  }
});
