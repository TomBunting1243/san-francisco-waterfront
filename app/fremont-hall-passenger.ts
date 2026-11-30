import type {createPeople} from './people.ts';
import {plazaPoint} from './fremont-station-frame.ts';
import {fremontCrossingCycleStart,fremontCrossingPeriod as period,fremontCrossingPhase} from './fremont-pedestrian-crossing.ts';

const hall=-19.1,westWait=-10.88,eastWait=9.44,bay=22.95;
const door=-15.5,roundTrip=3*period,startLead=19,ramp=.65;
const [x0,,z0]=plazaPoint(0,0,0),[x1,,z1]=plazaPoint(1,0,0);
const along=Math.atan2(z1-z0,x1-x0);
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const smooth=(v:number)=>{const u=clamp(v);return u*u*(3-2*u);};
const bend=(s:number,from:number,to:number)=>smooth((s-from)/(to-from));
const across=(s:number)=>2.46-1.04*bend(s,-14.6,-11.0)+.21*bend(s,-5,4)-.43*bend(s,21.4,22.9);
const heading=(s:number)=>along+Math.atan2(across(s+.01)-across(s-.01),.02);
const turn=(a:number,b:number,u:number)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*smooth(u);

// Along this path both shoes remain inside the flat width of the two curb cuts.
// Grade breaklines are shared with the surveyed paving and the island C nose.
function grade(s:number){
  if(s<-11.4)return .15-.02*clamp((-11.4-s)/3.6);
  if(s<-9.6)return .15*clamp((-9.6-s)/1.8);
  return .15*clamp((s-(5.9+20/10.85))/(23/10.85));
}

function walk(from:number,to:number,t:number,speed:number){
  const length=Math.abs(to-from),duration=length/speed+ramp;
  t=Math.max(0,Math.min(t,duration));
  const left=duration-t;
  const distance=t<ramp?speed*t*t/(2*ramp):left<ramp?length-speed*left*left/(2*ramp):speed*(t-ramp/2);
  const s=from+Math.sign(to-from)*distance;
  return {s,heading:heading(s)+(to<from?Math.PI:0),standing:false};
}
function wait(s:number,bearing:number){return {s,heading:bearing,standing:true};}

export function fremontHallPassengerPose(seconds:number,coachAge?:number){
  // Reserve the third signal cycle so a whole coach-protected interval may
  // pass without ever moving a waiting traveler to the opposite sidewalk.
  const block=Math.floor(fremontCrossingCycleStart(seconds+startLead)/roundTrip);
  const first=block*roundTrip;
  const permitted=(start:number)=>{
    const age=coachAge===undefined?undefined:coachAge+start-seconds;
    return fremontCrossingPhase(start,age!==undefined&&age>=0?age:undefined)==='walk';
  };
  const outCycle=permitted(first)?first:first+period;
  const backCycle=permitted(outCycle+period)?outCycle+period:outCycle+2*period;
  const variation=((block%5)+5)%5;
  const out=outCycle+1.0+.23*variation,back=backCycle+1.8+.16*variation;
  const approach=first-startLead+.25*variation,speed=1.34+.015*variation;
  const duration=(a:number,b:number,v:number)=>Math.abs(a-b)/v+ramp;
  const outEnd=out+duration(westWait,bay,speed),returnApproach=back-17;
  const atEast=returnApproach+duration(bay,eastWait,1.23);
  const atWest=approach+duration(hall,westWait,1.28);
  const home=back+duration(eastWait,hall,1.32);
  const screen=along+Math.atan2(.44-across(bay),21.8-bay);
  function watch(s:number,start:number,release:number,reverse:boolean){
    const ahead=heading(s)+(reverse?Math.PI:0);
    // Look toward approaching northbound traffic, return to the signal,
    // then check upstream again just before stepping into the road.
    const age=seconds-start,remaining=release-seconds;
    const glance=(time:number)=>smooth(time/.7)*(1-smooth((time-1.5)/.8));
    const angle=(reverse?-.88:.88)*Math.max(glance(age-.4),glance(3.0-remaining));
    return wait(s,ahead+angle);
  }
  let p;
  if(seconds<approach)p=wait(hall,heading(hall));
  else if(seconds<atWest)p=walk(hall,westWait,seconds-approach,1.28);
  else if(seconds<out)p=watch(westWait,atWest,out,false);
  else if(seconds<outEnd)p=walk(westWait,bay,seconds-out,speed);
  else if(seconds<returnApproach){
    const face=turn(heading(bay),screen,(seconds-outEnd)/1.2);
    p=wait(bay,turn(face,heading(bay)+Math.PI,(seconds-returnApproach+1.5)/1.5));
  }else if(seconds<atEast)p=walk(bay,eastWait,seconds-returnApproach,1.23);
  else if(seconds<back)p=watch(eastWait,atEast,back,true);
  else if(seconds<home)p=walk(eastWait,hall,seconds-back,1.32);
  else p=wait(hall,turn(heading(hall)+Math.PI,heading(hall),(seconds-home-2)/2));
  const d=across(p.s),[x,y,z]=plazaPoint(p.s,d,grade(p.s));
  const doorOpen=1-smooth((Math.abs(p.s-door)-1.05)/1.45);
  return {x,y,z,heading:p.heading,standing:p.standing,doorOpen};
}
export function updateFremontHallPassenger(people:ReturnType<typeof createPeople>,slot:number,seconds:number,
  coachAge:number|undefined,viewerX:number,viewerZ:number,hovered:number){
  if((viewerX-x0)**2+(viewerZ-z0)**2>16**2){
    if(!people.isHidden(slot))people.hide(slot);
    return 0;
  }
  const sample=(dt:number)=>fremontHallPassengerPose(seconds+dt,coachAge===undefined?undefined:coachAge+dt);
  const p=sample(0);
  people.update(slot,p.x,p.z,seconds,1,p.y,hovered===slot?1:0,p.standing,p.heading,p.standing?undefined:sample);
  return p.doorOpen;
}
