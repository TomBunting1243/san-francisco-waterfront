import {folgerHowardPoint,folgerPullPoint} from './folger-building.ts';
import type {createPeople} from './people.ts';

// Along and out are metres from the Spear corner. The figure steps aside
// while pulling so the swinging leaf passes in front of their body.
type Key=[seconds:number,along:number,out:number,bearing:number];
const keys:Key[]=[
  [0,31.6,.88,180],[1.5,31.6,.88,180],[8,22.72,.88,196],
  [10,21.40,-.56,255],[10.5,21.40,-.56,255],[11.65,21.11,-.03,221],
  [12.15,21.07,-.29,270],[13.55,21.06,-1.95,270],[14.8,21.13,-2.76,272],
  [22,21.13,-2.76,272],[24,21.13,-2.76,447],[38,21.13,-2.76,447],
  [39.35,21.18,-1.58,453],[40.55,20.96,-.92,454],[41.28,21.04,-.37,452],
  [42.35,21.14,.71,433],[43.6,21.95,.95,360],[51.1,31.6,.88,360],
  [54,31.6,.88,360],[57,31.6,.88,181],[72,31.6,.88,180],
];
const origin=folgerHowardPoint(0,0),along=folgerHowardPoint(1,0);
const streetYaw=Math.atan2(along[2]-origin[2],along[0]-origin[0]);
const lobby=folgerHowardPoint(21,0);
const ease=(x:number)=>{const u=Math.min(1,Math.max(0,x));return u*u*(3-2*u);};
function positionAt(age:number){
  let i=1;
  while(i<keys.length-1&&age>keys[i][0])i++;
  const a=keys[i-1],b=keys[i],span=b[0]-a[0],t=(age-a[0])/span;
  // A short acceleration at each end keeps the longer pavement crossing at walking pace.
  const r=Math.min(.24,.30/span);
  const u=(t<r?t*t/(2*r):t>1-r?1-r-(1-t)*(1-t)/(2*r):t-r/2)/(1-r);
  const [x,y,z]=folgerHowardPoint(a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u);
  return {x,y,z,heading:streetYaw+(a[3]+(b[3]-a[3])*ease(t))*Math.PI/180,standing:a[1]===b[1]&&a[2]===b[2]};
}
const phase=(t:number)=>((t-279)%72+72)%72;
export function folgerLobbyPose(seconds:number){
  const t=phase(seconds);
  const swing=(a:number,b:number,c:number,d:number)=>ease((t-a)/(b-a))*(1-ease((t-c)/(d-c)));
  const enter=swing(10.5,11.65,13.8,15.45),exit=swing(39.35,40.55,42.15,43.9),open=enter+exit;
  const reach=swing(10.06,10.45,11.68,12.02)+swing(38.95,39.35,40.55,40.95);
  const handle=folgerPullPoint(open);
  if(exit>0||t>=38.95&&t<=39.35){
    // The same pull is through-bolted on the interior side. Reach the
    // inside face for the push, following the leaf normal as it swings.
    const angle=-open*78*Math.PI/180;
    const inside=folgerHowardPoint(-.085*Math.sin(angle),-.085*Math.cos(angle));
    handle[0]+=inside[0]-origin[0];handle[2]+=inside[2]-origin[2];
  }
  return {...positionAt(t),open,hand:{x:handle[0],y:handle[1],z:handle[2],amount:reach}};
}
export function updateFolgerVisitor(people:ReturnType<typeof createPeople>,slot:number,seconds:number,hour:number,x:number,z:number,hovered:number){
  if(hour<7||hour>=21||(x-lobby[0])**2+(z-lobby[2])**2>14**2){
    if(!people.isHidden(slot))people.hide(slot);
    return 0;
  }
  const p=folgerLobbyPose(seconds);
  people.update(slot,p.x,p.z,seconds,1,p.y,hovered===slot?1:0,p.standing,p.heading,
    p.standing?undefined:dt=>positionAt(phase(seconds+dt)),undefined,0,p.hand);
  return p.open;
}
