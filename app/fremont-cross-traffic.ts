import {Path,Vector2} from 'three';
import {howardBealePlate} from './howard-beale-through.ts';
import {crossStreetGreenStart,fremontClockOffset,signalPeriod} from './waterfront-signals.ts';

export const fremontCrossTrafficModels=[5,2] as const;
const period=4*signalPeriod,green=crossStreetGreenStart-fremontClockOffset;
const departure=green+1.25,queueGap=7.25,reaction=1.45;
const path=new Path(),cruise=8.15,turn=3.9,acceleration=1.4,deceleration=1.75;
type Motion={start:number;end:number;station:number;speed:number;a:number};
const motion:Motion[]=[];
let seconds=0,station=0,speed=0;
function phase(dt:number,a:number){
  if(dt<=1e-8)return;
  motion.push({start:seconds,end:seconds+dt,station,speed,a});
  station+=speed*dt+.5*a*dt*dt;speed+=a*dt;seconds+=dt;
}
function drive(final:number,limit:number){
  const distance=path.getLength()/7-station;
  const peak=Math.min(limit,Math.sqrt((2*acceleration*deceleration*distance+
    deceleration*speed*speed+acceleration*final*final)/(acceleration+deceleration)));
  const up=Math.max(0,(peak-speed)/acceleration),down=Math.max(0,(peak-final)/deceleration);
  const steady=Math.max(0,(distance-.5*up*(speed+peak)-.5*down*(peak+final))/peak);
  phase(up,acceleration);phase(steady,0);phase(down,-deceleration);
  speed=final;
}
function line(u:number,v:number,final=cruise,max=cruise){path.lineTo(u,v);drive(final,max);}
function corner(u:number,v:number,x:number,y:number){path.quadraticCurveTo(u,v,x,y);drive(turn,turn);}
function waitUntil(t:number){if(t>seconds)phase(t-seconds,0);}

// SF Public Works active centerlines register the public street junctions.
// Howard is westbound-only west of Fremont and two-way east. Its stop bar at
// v237 lies at u243.24; the sedan nose waits about half a metre behind it.
// The return continues west to Second, north to Mission, east to Beale,
// then south on Beale. Each car remains on its route through the cycle wrap.
const stopU=264,westboundV=236.8;
path.moveTo(stopU,westboundV);
line(15,westboundV);
// First has two westbound left-only lanes. Shift right after Fremont
// and finish in the northern through lane before reaching First.
path.bezierCurveTo(-80,westboundV,-180,205,-330,205);drive(cruise,cruise);
line(-2470,205,turn);
corner(-2540,205,-2540,135);
line(-2540,-1037,turn);
corner(-2540,-1101,-2476,-1101);
line(802,-1101,turn);
corner(874,-1101,874,-1029);
line(872,-315);
path.bezierCurveTo(872,-223,850,-168,850,-70);drive(cruise,cruise);
line(850,110,0);
// SFMTA directive 6734 prohibits a Beale right on red. Depart on the
// actual displayed Beale green (global axis 1), with room for both cars.
waitUntil(3*signalPeriod+crossStreetGreenStart+.95-departure);
line(848,151,turn,turn);
corner(848,216,783,216);
line(690,216,5.6,5.6);
path.bezierCurveTo(620,216,575,westboundV,503,westboundV);drive(5.6,5.6);
line(stopU,westboundV,0,5.6);
waitUntil(period);
const length=path.getLength()/7,point=new Vector2(),ahead=new Vector2();
function wrap(n:number,total:number){return ((n%total)+total)%total;}
function location(s:number,v:Vector2){return path.getPoint(wrap(s,length)/length,v);}

export function fremontCrossTrafficPose(roadSeconds:number,index:number){
  const t=wrap(roadSeconds-departure-index*reaction,period);
  const leg=motion.find(l=>t<l.end)!;
  const dt=t-leg.start,s=leg.station+leg.speed*dt+.5*leg.a*dt*dt-index*queueGap;
  const velocity=leg.speed+leg.a*dt;
  location(s,point);location(s+.04,ahead);
  const [x,z]=howardBealePlate(point.x,point.y),[tx,tz]=howardBealePlate(ahead.x,ahead.y);
  return {x,y:.031,z,heading:Math.atan2(z-tz,tx-x),grade:0,speed:velocity,
    braking:leg.a<0||velocity<.001,active:true};
}
