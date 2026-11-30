import {crossStreetGreenStart,fremontClockOffset,signalPeriod} from './waterfront-signals.ts';
import type {createPeople} from './people.ts';

type Pair=readonly [number,number];
const eastX=.0012973094,eastZ=.0084728164,southX=-.0084729829,southZ=.001296584;
const bend=.75,wait=.82,extent=5.6;
const clamp=(t:number)=>Math.max(0,Math.min(1,t));
const mod=(n:number,d:number)=>((n%d)+d)%d;

// Seven plate pixels per metre. Both lines join the actual warning panels.
// Each sidewalk continuation curves parallel to its frontage, clear of the wall.
function lane(a:Pair,b:Pair,offset:number,delay:number,duration:number,parity:number,profile:Pair[]){
  const du=b[0]-a[0],dv=b[1]-a[1],pixels=Math.hypot(du,dv),length=pixels/7;
  const ux=du/pixels,uy=dv/pixels;
  function trace(s:number){
    const beyond=s<0?-s:Math.max(0,s-length),out=s<0?-1:1;
    const angle=Math.min(Math.PI/2,Math.max(0,beyond-wait)/bend);
    const along=out*(Math.min(beyond,wait)+bend*Math.sin(angle))+Math.max(0,Math.min(length,s));
    const side=bend*(1-Math.cos(angle))+Math.max(0,beyond-wait-bend*Math.PI/2);
    const u=a[0]+7*(ux*along-uy*side),v=a[1]+7*(uy*along+ux*side);
    const tx=ux*Math.cos(angle)-out*uy*Math.sin(angle),ty=uy*Math.cos(angle)+out*ux*Math.sin(angle);
    return {u,v,heading:Math.atan2(tx*eastZ+ty*southZ,tx*eastX+ty*southX)};
  }

  function ground(s:number){
    const i=profile.findIndex(([station])=>station>=s);
    if(i<=0)return .045;
    const [a,lo]=profile[i-1],[b,hi]=profile[i];
    return lo+(hi-lo)*(s-a)/(b-a);
  }
  return {trace,length,ground,offset,delay,duration,parity};
}
// Longitudinal sections through the final street, curb and ramp meshes.
// Stations are metres from the first warning; elevations are scene units.
const lanes=[
  lane([205.775,289.825],[204,156.5],crossStreetGreenStart,1.15,17.8,0,[
    [-2.11,.045],[-1.61,.04430],[-1.41,.04336],[-1.01,.04077],[.29,.03154],[.49,.03145],[.59,.031],
    [18.36,.031],[18.46,.03179],[18.66,.03198],[18.76,.03235],[19.96,.03893],[20.26,.04050],
    [20.46,.04138],[20.76,.04255],[21.05,.04341],[21.25,.04471],[21.36,.045],
  ]),
  // Favor the Folsom side of the southeast panel by 17 cm to clear its signal pole.
  lane([48.8771,310.5492],[192,306.85],0,.85,18.6,1,[
    [-1.71,.045],[-1.50,.04449],[-1.31,.04444],[-1.11,.04300],[-.81,.03969],[-.71,.03882],
    [.29,.03167],[.39,.03145],[.49,.03145],[.59,.031],[19.87,.031],[19.97,.03145],
    [20.07,.03145],[20.17,.03178],[21.36,.04035],[21.66,.04230],[21.96,.04349],
    [22.26,.04421],[23.06,.04449],[23.16,.04460],[23.26,.045],
  ]),
];
export const fremontCrossingWalkerCount=lanes.length;
function progress(time:number,duration:number){
  const t=Math.min(duration,Math.max(0,time)),ease=.65;
  if(t<ease)return t*t/(2*ease*(duration-ease));
  if(t>duration-ease)return 1-(duration-t)**2/(2*ease*(duration-ease));
  return (t-ease/2)/(duration-ease);
}
export function fremontCrossingWalkerPose(time:number,index:number){
  const l=lanes[index],phase=time+fremontClockOffset+l.offset-crossStreetGreenStart;
  const clock=mod(phase,signalPeriod),forward=mod(Math.floor(phase/signalPeriod),2)===l.parity;
  let s=-wait,sign=1,standing=true,turn=0;
  const arrival=l.delay+l.duration;
  if(clock>=l.delay&&clock<arrival){
    s+=progress(clock-l.delay,l.duration)*(l.length+2*wait);standing=false;
  }else if(clock>=arrival){
    const t=clock-arrival,walk=4.5;
    if(t<walk){s=l.length+wait+(extent-wait)*progress(t,walk);standing=false;}
    else if(t<walk+5){s=l.length+extent;turn=Math.PI*clamp((t-walk-1)/2);}
    else if(t<2*walk+5){s=l.length+extent-(extent-wait)*progress(t-walk-5,walk);sign=-1;standing=false;}
    else{s=l.length+wait;sign=-1;}
  }
  if(!forward){s=l.length-s;sign=-sign;}
  const {u,v,heading}=l.trace(s);
  // A small look to the traffic side while waiting; settle before stepping off.
  const glance=standing&&turn===0?.20*Math.sin(Math.PI*clamp((clock-43)/3))+.23*Math.sin(Math.PI*clamp((clock-60)/3)):0;
  return {x:-27.00800104+eastX*u+southX*v,z:-33.37263659+eastZ*u+southZ*v,
    y:l.ground(s),heading:heading+(sign<0?Math.PI:0)+turn+glance,standing,u,v};
}
export function updateFremontCrossingWalkers(people:ReturnType<typeof createPeople>,start:number,time:number,
  viewerX:number,viewerZ:number,hovered=-1){
  for(let i=0;i<lanes.length;i++){
    const slot=start+i;
    if((viewerX+28.7)**2+(viewerZ+32)**2>16**2){
      if(!people.isHidden(slot))people.hide(slot);
      continue;
    }
    const sample=(dt:number)=>fremontCrossingWalkerPose(time+dt,i),p=sample(0);
    people.update(slot,p.x,p.z,time,1,p.y,hovered===slot?1:0,p.standing,p.heading,p.standing?undefined:sample);
  }
}
