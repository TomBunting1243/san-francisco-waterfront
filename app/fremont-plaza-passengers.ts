import {CatmullRomCurve3,Vector3} from 'three';
import type {createPeople} from './people.ts';
import {pedestrianPace} from './waterfront-routes.ts';
import {plazaPoint} from './fremont-station-frame.ts';

// Walking from the central island across the two ramps, then around the
// D cabinet to its Beale-facing display. Distances are metres along/across
// the registered ground plan. The start and both rests are on platforms.
const knots=[
  [35,3.36],[23,3.36],[21,3.1],[19.2,2.7],[18.6,2.9],[18.4,3.4],
  [18.4,4],[18.4,14.7],[18.4,15.1],[18.6,15.5],[19.2,15.7],
  [21.8,15.7],[23.5,16.65],[25,16.94],[26.4,16.94],[27.3,16.7],[28,16.2],
];
const route=new CatmullRomCurve3(knots.map(([s,d])=>new Vector3(s,0,d)));
route.arcLengthDivisions=1600;
const seconds=route.getLength()*.06/pedestrianPace;
const wait=18,rest=5,cycle=2*seconds+wait+rest;
const [centerX,,centerZ]=plazaPoint(24,9,0);
const [ox,,oz]=plazaPoint(0,0,0),[bx,,bz]=plazaPoint(1,0,0);
const stationHeading=Math.atan2(bz-oz,bx-ox);
const bearing=(s:number,d:number)=>stationHeading+Math.atan2(d,s);
const screenHeading=bearing(26-28,15.813-16.2);

function turn(from:number,to:number,t:number){
  t=Math.min(1,Math.max(0,t));
  return from+Math.atan2(Math.sin(to-from),Math.cos(to-from))*t*t*(3-2*t);
}
export function fremontPassengerPose(time:number){
  const phase=((time%cycle)+cycle)%cycle;
  const walkingIn=phase<seconds,atScreen=phase>=seconds&&phase<seconds+wait;
  const walkingOut=phase>=seconds+wait&&phase<2*seconds+wait;
  const u=walkingIn?phase/seconds:atScreen?1:walkingOut?1-(phase-seconds-wait)/seconds:0;
  const p=route.getPointAt(u),v=route.getTangentAt(u);
  // The crossing follows the centre of the 2.8 m marked path at s=18.4.
  // At this section the C and D curb cuts rise 0.15 m over 1.8 m.
  const depth=Math.max(5.902-p.z,p.z-12.862,0);
  const [x,y,z]=plazaPoint(p.x,p.z,.15*Math.min(1,depth/1.8));
  const inward=bearing(v.x,v.z);
  let heading=walkingOut?inward+Math.PI:inward;
  if(atScreen){
    const dwell=phase-seconds;
    heading=dwell<wait-1?turn(inward,screenHeading,dwell):turn(screenHeading,inward+Math.PI,dwell-wait+1);
  }else if(!walkingIn&&!walkingOut){
    heading=turn(inward+Math.PI,inward,phase-2*seconds-wait-1);
  }
  return {x,y,z,heading,standing:!walkingIn&&!walkingOut};
}
export function updateFremontPassenger(people:ReturnType<typeof createPeople>,slot:number,time:number,
  viewerX:number,viewerZ:number,hovered:number){
  if((viewerX-centerX)**2+(viewerZ-centerZ)**2>16**2){
    if(!people.isHidden(slot))people.hide(slot);
    return;
  }
  const sample=(dt:number)=>fremontPassengerPose(time+dt),p=sample(0);
  people.update(slot,p.x,p.z,time,1,p.y,hovered===slot?1:0,p.standing,p.heading,p.standing?undefined:sample);
}
