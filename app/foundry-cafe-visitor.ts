import {SplineCurve,Vector2} from 'three';
import type {createPeople} from './people.ts';
import {seatTravel,seatVisitMotion} from './pier14-visitors.ts';

// The west granite seat faces the grove. Leave between the two surveyed
// tree rows, pass east of the planting bowls and enter between both door leaves.
const route=new SplineCurve([
  [-550,359.5],[-540,359.5],[-523,359.5],[-512,363],[-507,377],[-507,413],
  [-508,436],[-514,446],[-529,454],[-532.4,466],[-532.4,478],[-532.4,487.35],[-532.4,496],
].map(([u,v])=>new Vector2(u,v)));
const pixel=.06/7,plateLength=route.getLength(),length=plateLength*pixel;
const visit={facing:0,distance:length-seatTravel-.004,rest:30,look:15,offset:9};
const point=new Vector2(),tangent=new Vector2();
const eastX=.0012973094,eastZ=.0084728164,southX=-.0084729829,southZ=.0012965840;
function worldX(u:number,v:number){return -27.00800104+eastX*u+southX*v;}
function worldZ(u:number,v:number){return -33.37263659+eastZ*u+southZ*v;}
const seat=route.points[0],seatX=worldX(seat.x,seat.y),seatZ=worldZ(seat.x,seat.y);
export function foundryCafeVisitorPose(time:number){
  const motion=seatVisitMotion(visit,time);
  const t=route.getUtoTmapping(0,Math.min(plateLength,motion.along/pixel));
  route.getPoint(t,point);route.getTangent(t,tangent);
  const {x:u,y:v}=point;
  const apron=Math.max(0,Math.min(1,(v-466)/(487.35-466)));
  return {x:worldX(u,v),z:worldZ(u,v),y:.045+.06*(.02+.003*apron),
    heading:Math.atan2(tangent.x*eastZ+tangent.y*southZ,tangent.x*eastX+tangent.y*southX)+motion.facing,
    seated:motion.seated,pace:motion.pace};
}
const staffX=worldX(-508.6,510.45),staffZ=worldZ(-508.6,510.45),counterHeading=Math.atan2(-southZ,-southX);
export function updateFoundryCafeVisitor(people:ReturnType<typeof createPeople>,slot:number,staff:number,time:number,hour:number,
  viewerX:number,viewerZ:number,hovered=-1){
  // A daytime visit, with the same distance cutoff as the other grove visitor.
  if(hour<9||hour>=16||(viewerX-seatX)**2+(viewerZ-seatZ)**2>16**2){
    if(!people.isHidden(slot))people.hide(slot);
    if(!people.isHidden(staff))people.hide(staff);
    return;
  }
  // Turn between the machine and the customer, keeping both feet on the floor.
  const reach=Math.max(0,Math.cos(time*.56)),bend=.003*reach;
  people.update(staff,staffX,staffZ,time,1,.045+.023*.06,hovered===staff?1:.38*reach,true,
    counterHeading-.24*reach,undefined,undefined,bend);
  const sample=(dt:number)=>foundryCafeVisitorPose(time+dt),p=sample(0);
  people.update(slot,p.x,p.z,time,1,p.y,hovered===slot?1:0,p.pace===0,p.heading,p.pace>0?sample:undefined,
    {amount:p.seated,height:(.41-.02)*.06,footReach:seatTravel*p.seated,pace:p.pace});
}
