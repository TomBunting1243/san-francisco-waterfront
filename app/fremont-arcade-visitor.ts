import type {createPeople} from './people.ts';
import {arcadePoint,porchHeight,arcadeWalkingHeight,grade,stairStart,stairEnd} from './fremont-arcade-frame.ts';

// One visitor walks from the lobby to the corner window and back along the
// covered public passage. The clock is illustrative. The units need no tenant.
const cafe=3.4,lobby=38.6,aisle=1.72;
const stops=[cafe,stairStart-.35,stairEnd+.35,lobby];
const speeds=[1.05,.63,1.24];
const durations=speeds.map((v,i)=>(stops[i+1]-stops[i])/v);
const easing=.8,walkTime=durations.reduce((sum,v)=>sum+v,0),crossing=walkTime+easing;
const cafePause=8,lobbyPause=5,period=2*crossing+cafePause+lobbyPause;
const [x0,,z0]=arcadePoint(cafe,aisle,0),[x1,,z1]=arcadePoint(lobby,aisle,0);
const along=Math.atan2(z1-z0,x1-x0);
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
function smooth(t:number){const u=clamp(t);return u*u*(3-2*u);}

export function arcadeVisitorPose(time:number){
  const t=(time%period+period)%period;
  const atCafe=t<cafePause,atLobby=t>=cafePause+crossing&&t<cafePause+crossing+lobbyPause;
  const returning=t>=cafePause+crossing+lobbyPause;
  let s=cafe,heading=along;
  if(atCafe||atLobby){
    s=atCafe?cafe:lobby;
    const elapsed=atCafe?t:t-cafePause-crossing,pause=atCafe?cafePause:lobbyPause;
    const turn=(smooth(elapsed/1.1)+smooth((elapsed-pause+1.1)/1.1))*Math.PI/2;
    // +t, into the corner glass and the lobby doors, is clockwise from +s.
    heading=along+(atCafe?-Math.PI+turn:-turn);
  }else{
    const elapsed=returning?period-t:t-cafePause,remaining=crossing-elapsed;
    let travel=elapsed<easing?elapsed*elapsed/(2*easing):
      remaining<easing?walkTime-remaining*remaining/(2*easing):elapsed-easing/2;
    for(let i=0;i<speeds.length;i++){
      if(travel<=durations[i]||i===speeds.length-1){s=stops[i]+Math.max(0,travel)*speeds[i];break;}
      travel-=durations[i];
    }
    if(returning)heading=along-Math.PI;
  }
  const [x,sole,z]=arcadePoint(s,aisle,porchHeight(s));
  return {s,x,z,y:sole,bodyY:grade+.06*arcadeWalkingHeight(s),heading,standing:atCafe||atLobby};
}
export function updateArcadeVisitor(people:ReturnType<typeof createPeople>,slot:number,time:number,hour:number,
  viewerX:number,viewerZ:number,hovered:number){
  if(hour<8||hour>=21||(viewerX-x0)**2+(viewerZ-z0)**2>14**2){
    if(!people.isHidden(slot))people.hide(slot);
    return;
  }
  const p=arcadeVisitorPose(time);
  people.update(slot,p.x,p.z,time,1,p.bodyY,hovered===slot?1:0,p.standing,p.heading,
    p.standing?undefined:dt=>arcadeVisitorPose(time+dt));
}
