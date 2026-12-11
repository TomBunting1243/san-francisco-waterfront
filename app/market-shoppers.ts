import {ferryTreeWalkHeight} from './ferry-tree-walks.ts';

// Adjacent front-plaza counters. Each visitor stays on one stretch of the
// apron, clear of the entrance and vendors standing behind the tables.
const visits=[
  {left:-4.88,right:-4.41,firstLook:8,secondLook:12,walk:9,offset:2},
  {left:-3.17,right:-2.70,firstLook:13,secondLook:9,walk:10,offset:17},
  {left:1.94,right:2.41,firstLook:11,secondLook:14,walk:8.8,offset:26},
  {left:3.65,right:4.12,firstLook:10,secondLook:8,walk:9.5,offset:5},
] as const;

const stopZ=-1.944;
const floorAt=(x:number,z:number)=>ferryTreeWalkHeight(x,z)??.031;
// Clear the front canopy posts early, then follow the market side of
// the aisle. The old broad arc crossed the opening Walk line twice.
const aisleBow=(returning:boolean)=>returning ? .0175 : .019;
const aisleOffset=(u:number,bow:number)=>bow*(1-Math.cos(Math.PI*u)**8);
// Sample the two curved tracks once. No panel search runs in the actor loop.
const intervals=128;
const grades=visits.map(({left,right})=>[false,true].map(returning=>{
  const samples=Array.from({length:intervals+1},(_,i)=>{
    const u=i/intervals;
    return floorAt(left+(right-left)*u,stopZ-aisleOffset(u,aisleBow(returning)));
  });
  return samples.every(y=>y===samples[0])?[samples[0]]:samples;
}));

export const frontMarketShopperCount=visits.length;

// Stagger visits once tables and merchandise are in place. The same reversible
// thresholds empty each aisle before the stalls are packed away.
function shopperCount(progress:number,capacity:number){
  return Math.max(0,Math.min(capacity,Math.floor((progress-.80)/.17*capacity)));
}

export function marketShopperAttendance(frontStart:number,rearSlots:readonly number[]){
  const frontSlots=frontStart<0?[]:visits.map((_,i)=>frontStart+i);
  const absent=new Set<number>();
  let lastFront=-1,lastRear=-1;
  return {
    absent,
    update({front,rear}:{front:number;rear:number}){
      const frontCount=shopperCount(front,frontSlots.length),rearCount=shopperCount(rear,rearSlots.length);
      if(frontCount===lastFront&&rearCount===lastRear)return false;
      lastFront=frontCount;lastRear=rearCount;
      absent.clear();
      for(let i=frontCount;i<frontSlots.length;i++)absent.add(frontSlots[i]);
      for(let i=rearCount;i<rearSlots.length;i++)absent.add(rearSlots[i]);
      return true;
    },
  };
}

export function frontMarketShopperPose(time:number,index:number){
  const {left,right,firstLook,secondLook,walk,offset}=visits[index];
  const period=firstLook+secondLook+walk*2;
  const phase=((time+offset)%period+period)%period;
  const faceCounter=Math.PI/2,forwardGrade=grades[index][0];
  if(phase<firstLook)return {x:left,y:forwardGrade[0],z:stopZ,heading:faceCounter,standing:true};
  const returning=phase>=firstLook+walk;
  if(returning&&phase<firstLook+walk+secondLook)
    return {x:right,y:forwardGrade[forwardGrade.length-1],z:stopZ,heading:faceCounter,standing:true};

  const t=(phase-(returning?firstLook+walk+secondLook:firstLook))/walk;
  // Ease to a stop, stepping out into the aisle between adjacent counters.
  const u=(1-Math.cos(Math.PI*t))/2,dx=returning?left-right:right-left;
  const bow=aisleBow(returning);
  const x=(returning?right:left)+dx*u,z=stopZ-aisleOffset(u,bow);
  const tangent=Math.atan2(-8*bow*Math.PI*Math.cos(Math.PI*u)**7*Math.sin(Math.PI*u),dx);
  const turn=Math.min(t/.16,(1-t)/.16,1);
  const angle=tangent-faceCounter;
  const heading=faceCounter+Math.atan2(Math.sin(angle),Math.cos(angle))*turn*turn*(3-2*turn);
  const grade=grades[index][Number(returning)];
  const at=(returning?1-u:u)*(grade.length-1),i=Math.floor(at);
  const y=grade[i]+((grade[i+1]??grade[i])-grade[i])*(at-i);
  return {x,y,z,heading,standing:false};
}
