import {CatmullRomCurve3,Vector3} from 'three';
import {fremontGardenPoint,fremontGardenSeat} from './199-fremont-garden.ts';
import type {createPeople} from './people.ts';
import {seatTravel,seatVisitMotion} from './pier14-visitors.ts';

const seat=fremontGardenSeat;
// Start perpendicular to the seat so the feet stay on the walk as the hips
// settle onto the slab. The connected aisle leads around the granite outcrop
// to Howard Street, as drawn in MFLA’s completed landscape plan.
const aisle=new CatmullRomCurve3([
  [seat.s,seat.d],[7.75,seat.d],[7.22,-1.35],[7.34,-.65],[8.48,-.08],[10,0],
  [20,0],[30.4,0],[33,-1.4],[35.2,-5.5],[37.6,-7],[40.5,-4.1],
  [42.8,1],[42.9,13],[42.9,17.3],
].map(([s,d])=>new Vector3(s,0,d)));
// Closely spaced bench turns and long straight pavement bands share this curve.
aisle.arcLengthDivisions=1600;
const length=aisle.getLength();
const anchor=fremontGardenPoint(seat.s,seat.d);
const seatTop=fremontGardenPoint(seat.s,seat.d,seat.h).y;
const visit={facing:0,distance:length*.06-seatTravel-.004,rest:28,look:5,offset:13};

export function poetryGardenVisitorPose(time:number){
  const motion=seatVisitMotion(visit,time);
  const u=Math.min(1,motion.along/(length*.06));
  const local=aisle.getPointAt(u),tangent=aisle.getTangentAt(u);
  const p=fremontGardenPoint(local.x,local.z);
  const ahead=fremontGardenPoint(local.x+tangent.x,local.z+tangent.z);
  return {x:p.x,y:p.y,z:p.z,heading:Math.atan2(ahead.z-p.z,ahead.x-p.x)+motion.facing,
    seated:motion.seated,pace:motion.pace};
}

export function updatePoetryGardenVisitor(people:ReturnType<typeof createPeople>,slot:number,time:number,
  hour:number,viewerX:number,viewerZ:number,hovered:number){
  // Attendance is illustrative. The garden itself stays open in the scene.
  if(hour<7||hour>=21||(viewerX-anchor.x)**2+(viewerZ-anchor.z)**2>16**2){
    if(!people.isHidden(slot))people.hide(slot);
    return;
  }
  const sample=(dt:number)=>poetryGardenVisitorPose(time+dt);
  const p=sample(0);
  people.update(slot,p.x,p.z,time,1,p.y,hovered===slot?1:0,p.pace===0,p.heading,p.pace>0?sample:undefined,
    {amount:p.seated,height:seatTop-p.y,footReach:seatTravel*p.seated,pace:p.pace});
}
