import {CatmullRomCurve3,MathUtils,Vector3} from 'three';
import type {createPeople} from './people.ts';
import {howardPaymentPoint,howardPaystation} from './howard-paystation.ts';

const {u,v,depth}=howardPaystation;
const screen=howardPaymentPoint(u+7*.054,v+7*(depth/2+.0055),1.174);
export const howardPaystationTouch={x:screen[0],y:screen[1],z:screen[2]};
const origin=[438.05,308.2],stop=[u-.65,v+4.65],returnDoor=[395.35,308.2];
const toMeter=[origin,[438.4,305.4],[442.6,303.2],[480,303.3],[491.8,304.6],
  [stop[0],303.4],stop];
const away=[stop,[stop[0],303.3],[492,305.3],[480,304.2],[403,303.1],
  [396.6,304.3],returnDoor];
const back=[returnDoor,[396.9,305.3],[404,304.2],[430,304.6],[436.4,305.7],origin];
const work=new Vector3(),tangent=new Vector3();
const pace=1.14*.06,ramp=.68;
function path(stations:number[][]){
  const curve=new CatmullRomCurve3(stations.map(([a,b])=>new Vector3(...howardPaymentPoint(a,b))));
  curve.arcLengthDivisions=640;
  const length=curve.getLength(),duration=length/pace+ramp;
  const bearing=(at:number)=>{
    curve.getTangentAt(at,tangent);
    return Math.atan2(tangent.z,tangent.x);
  };
  return {curve,length,duration,entry:bearing(0),exit:bearing(1)};
}
const arrival=path(toMeter),departure=path(away),home=path(back);
const pause=13,doorWait=13,originWait=23;
const period=arrival.duration+pause+departure.duration+doorWait+home.duration+originWait;
const clamp=(n:number)=>MathUtils.clamp(n,0,1);
function eased(n:number){const a=clamp(n);return a*a*(3-2*a);}
function turn(a:number,b:number,fraction:number){
  return a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*eased(fraction);
}
function walking(route:ReturnType<typeof path>,age:number){
  const left=route.duration-age;
  const distance=age<ramp?pace*age*age/(2*ramp):
    left<ramp?route.length-pace*left*left/(2*ramp):pace*(age-ramp/2);
  const t=clamp(distance/route.length);
  route.curve.getPointAt(t,work);route.curve.getTangentAt(t,tangent);
  return {x:work.x,z:work.z,y:work.y,heading:Math.atan2(tangent.z,tangent.x),standing:false,touch:0};
}
function waiting(site:number[],heading:number,touch=0){
  const [x,y,z]=howardPaymentPoint(site[0],site[1]);
  return {x,y,z,heading,standing:true,touch};
}
const userPoint=howardPaymentPoint(stop[0],stop[1]);
const keypadHeading=Math.atan2(screen[2]-userPoint[2],screen[0]-userPoint[0]);
// The visitor reaches the terminal at road second 258. Holds and motion use
// the same supplied seconds, so a paused drive retains the exact hand pose.
export function howardPaystationVisitorPose(seconds:number){
  let t=MathUtils.euclideanModulo(seconds-258+arrival.duration,period);
  if(t<arrival.duration)return walking(arrival,t);
  t-=arrival.duration;
  if(t<pause){
    const head=t<1.1?turn(arrival.exit,keypadHeading,t/1.1):
      turn(keypadHeading,departure.entry,(t-pause+1.35)/1.35);
    const tap=(on:number,off:number)=>eased((t-on)/.60)*eased((off-t)/.65);
    return waiting(stop,head,Math.max(tap(2.2,4.1),tap(7.2,9.15)));
  }
  t-=pause;
  if(t<departure.duration)return walking(departure,t);
  t-=departure.duration;
  if(t<doorWait)return waiting(returnDoor,turn(departure.exit,home.entry,(t-doorWait+1.5)/1.5));
  t-=doorWait;
  if(t<home.duration)return walking(home,t);
  return waiting(origin,turn(home.exit,arrival.entry,(t-home.duration-originWait+1.5)/1.5));
}
export function updateHowardPaystationVisitor(people:ReturnType<typeof createPeople>,slot:number,seconds:number,
  hour:number,viewerX:number,viewerZ:number,hovered:number,isSunday:boolean){
  if(isSunday||hour<7||hour>=18||(viewerX-screen[0])**2+(viewerZ-screen[2])**2>14**2){
    if(!people.isHidden(slot))people.hide(slot);
    return;
  }
  const p=howardPaystationVisitorPose(seconds);
  people.update(slot,p.x,p.z,seconds,1,p.y,hovered===slot?1:0,p.standing,p.heading,
    p.standing?undefined:dt=>howardPaystationVisitorPose(seconds+dt),undefined,0,
    p.touch>0?{...howardPaystationTouch,amount:p.touch}:undefined);
}
