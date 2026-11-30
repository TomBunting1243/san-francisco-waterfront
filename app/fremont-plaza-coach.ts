import * as THREE from 'three';
import {StreetAssembly} from './street-amenities.ts';
import {plazaPoint} from './fremont-station-frame.ts';

// Values 1–5 belong to the California car and the two waterfront riders.
const headlamp=6,clearance=7,lettering=8;
export const coachTailLamp=9;

export function addCoachFrontLights(parts:StreetAssembly){
  for(const side of [-1,1]){
    parts.box(6.078,.96,side*.95,.021,.15,.27,'#e8d7ab').userData.coachLamp=headlamp;
    parts.box(6.075,2.89,side*1.01,.026,.047,.115,'#dda652').userData.coachLamp=clearance;
  }
}
export function coachLightRanges(parts:StreetAssembly,baked:THREE.Mesh,defaultTag=0){
  const ranges=[];
  let start=0;
  for(const part of parts.parts){
    const count=part.geometry.attributes.position.count,tag=part.userData.coachLamp??defaultTag;
    if(tag)ranges.push({geometry:baked.geometry,start,count,tag});
    start+=count;
  }
  return ranges;
}

type ArticulatedCoach={
  front:THREE.Group;
  rear:THREE.Group;
  tailLights:ReturnType<typeof coachLightRanges>;
  leaves:{pivot:THREE.Group;side:number}[];
};

// SFMTA GTFS dated 2026-08-29 through 2027-01-15, route 38, stop 7916.
// All four service calendars have westbound calls in every civil hour.
// These destination bands are common to all four. The scene depicts a
// representative terminal layover, independent of individual trip times.
export function fremontDestination(date:string|undefined,localMinutes:number){
  if(!date||!Number.isFinite(localMinutes))return;
  if(date<'2026-08-29'||date>'2027-01-15')return '38 GEARY';
  const hour=THREE.MathUtils.euclideanModulo(localMinutes,1440)/60;
  return hour>=6&&hour<20?'V.A. HOSPITAL':'48TH AVE';
}

// Distance is measured from the Bay D berth. The observed island noses set
// the radius of the right turn. SFMTA outbound shape 3801 then runs straight
// up Fremont to stop 4725 at Market. Do not use its initial GTFS coordinate
// for the internal lane: the feed places that point inside the adjacent tower.
const radius=12,turnStart=18,arc=radius*Math.PI/2;
const endOfTurn=turnStart+arc;
const endDistance=endOfTurn+7.59+272;
const point=(s:number,d:number)=>new THREE.Vector3(...plazaPoint(s,d,0));
function track(distance:number){
  if(distance<=turnStart)return point(29-distance,19.59);
  if(distance<endOfTurn){
    const angle=(distance-turnStart)/radius;
    return point(11-radius*Math.sin(angle),19.59-radius*(1-Math.cos(angle)));
  }
  const d=7.59-(distance-endOfTurn);
  const s=-1+4.2*THREE.MathUtils.smoothstep(-d,0,70)+4.7*THREE.MathUtils.smoothstep(-d,230,267);
  return point(s,d);
}
const release=142;
// The model eases across the public exit, accelerates on Fremont and brakes
// for the published onward stop. Its timing is illustrative.
const acceleration=.65,turnSpeed=3.2,cruiseSpeed=7;
const startTime=turnSpeed/acceleration,straightStart=endOfTurn+12;
const turnTime=(straightStart-.5*turnSpeed*startTime)/turnSpeed;
const accelerationTime=(cruiseSpeed-turnSpeed)/acceleration;
const accelerationDistance=accelerationTime*(turnSpeed+cruiseSpeed)/2;
const brakeTime=cruiseSpeed/acceleration,brakeDistance=cruiseSpeed*brakeTime/2;
const cruiseTime=(endDistance-straightStart-accelerationDistance-brakeDistance)/cruiseSpeed;
const arrival=release+startTime+turnTime+accelerationTime+cruiseTime+brakeTime;
function outboundDistance(t:number){
  if(t<=startTime)return .5*acceleration*t*t;
  if(t<=startTime+turnTime)return turnSpeed*(t-startTime/2);
  const streetTime=t-startTime-turnTime;
  if(streetTime<accelerationTime)return straightStart+turnSpeed*streetTime+.5*acceleration*streetTime*streetTime;
  if(streetTime<accelerationTime+cruiseTime)return straightStart+accelerationDistance+(streetTime-accelerationTime)*cruiseSpeed;
  const remaining=Math.max(0,arrival-release-t);
  return endDistance-.5*acceleration*remaining*remaining;
}

export function createFremontPlazaCoach({front,rear,leaves,tailLights}:ArticulatedCoach){
  const root=new THREE.Group();root.name='38 Geary at Transit Center Bay D';
  front.name='38 Geary motorcoach';rear.name='38 Geary articulated trailer';
  root.scale.setScalar(.06);root.add(front,rear);rear.position.x=-5.97;
  const route=new StreetAssembly();
  route.label('38 GEARY',6.104,2.70,0,.142,'#e3b367',Math.PI/2);
  route.label('38 GEARY',2.93,2.32,1.34,.15,'#dfae61');
  // The shared front shell is also used by the 2 Sutter. These lenses
  // belong to the Route 38 display mesh so its night mask is independent.
  addCoachFrontLights(route);
  const routeDisplay=route.bake('38 Geary route displays');
  front.add(routeDisplay);
  const lightRanges=[...tailLights,...coachLightRanges(route,routeDisplay,lettering)];
  function destination(text:string){
    const sign=new StreetAssembly();
    sign.label(text,6.104,2.54,0,.117,'#e3b367',Math.PI/2);
    const mesh=sign.bake(text);front.add(mesh);
    lightRanges.push(...coachLightRanges(sign,mesh,lettering));return mesh;
  }
  const hospital=destination('V.A. HOSPITAL'),ocean=destination('48TH AVE');
  const frustum=new THREE.Frustum(),projection=new THREE.Matrix4();
  const plaza=track(0);
  const approachBounds=new THREE.Sphere(track(-23),.95),exitBounds=new THREE.Sphere(track(endDistance-3),.95);
  let entered:number|undefined,lastDistance=Infinity,lastDoors=-1;
  let serviceAge:number|undefined;
  function update(elapsed:number,localMinutes:number,date?:string,camera?:THREE.Camera){
    const sign=fremontDestination(date,localMinutes);
    root.visible=sign!==undefined;
    if(!sign){entered=undefined;serviceAge=undefined;return;}
    hospital.visible=sign==='V.A. HOSPITAL';ocean.visible=sign==='48TH AVE';
    // Start the first approach as the viewer reaches the station. The bridge
    // ride spends several minutes out on the water before reaching downtown.
    if(entered===undefined&&(!camera||camera.position.distanceToSquared(plaza)<8.5**2))entered=elapsed;
    let phase=entered===undefined?0:Math.max(0,elapsed-entered);
    const nextCall=localMinutes>=360&&localMinutes<1200?360:900;
    if(phase>=nextCall&&camera){
      // Both ends must be outside the actual view to reuse this single coach.
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      if(!frustum.intersectsSphere(approachBounds)&&!frustum.intersectsSphere(exitBounds)){
        entered=undefined;phase=0;
      }
    }
    serviceAge=entered===undefined?undefined:phase;
    const coast=1-Math.min(phase/11,1);
    const distance=phase>release?outboundDistance(phase-release):-20*coast*coast;
    const doors=distance>=endDistance
      ?THREE.MathUtils.smoothstep(phase,arrival+.5,arrival+2)
      :THREE.MathUtils.smoothstep(phase,12,14)*(1-THREE.MathUtils.smoothstep(phase,release-4,release-2));
    if(distance!==lastDistance){
      const position=track(distance),ahead=track(distance+.02),behind=track(distance-12);
      root.position.copy(position);root.rotation.y=Math.atan2(position.z-ahead.z,ahead.x-position.x);
      const joint=new THREE.Vector3(-5.97*.06,0,0).applyQuaternion(root.quaternion).add(position);
      rear.rotation.y=Math.atan2(behind.z-joint.z,joint.x-behind.x)-root.rotation.y;
      lastDistance=distance;
    }
    if(doors!==lastDoors){
      for(const {pivot,side} of leaves)pivot.rotation.y=-side*doors*1.46;
      lastDoors=doors;
    }
  }
  return {root,update,lightRanges,get serviceAge(){return serviceAge;}};
}
