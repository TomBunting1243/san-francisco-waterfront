import {openingCamera,openingLens,openingYaw} from './camera.ts';
import {ferryEntryX,ferryTowerZ} from './ferry-portico-access.ts';

export type WaterfrontShot='city-to-bridge'|'bridge-to-city';
export const openingSeconds=8;
type Point=[number,number,number];
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const smooth=(t:number)=>t*t*(3-2*t);
const beat=(t:number,start:number,end:number)=>smooth(Math.max(0,Math.min(1,(t-start)/(end-start))));

function ferrySignOpening(t:number,width:number,height:number){
  const portrait=height>width;
  // Centre of the positive-Z red caps on the SAN FRANCISCO rack in ferryHall.
  const sign:Point=[1.6515,1.33,.214];
  const rise=beat(t,.17,.63);
  const pull=beat(t,.46,1);
  const startZ=sign[2]+(portrait?3.47:3.35);
  const startX=sign[0]-.48;
  const radius=Math.hypot(startX-ferryEntryX,startZ-ferryTowerZ);
  const startYaw=Math.atan2(startX-ferryEntryX,startZ-ferryTowerZ);
  const yaw=mix(startYaw,1.225,.07*smooth(t)+.93*rise);
  const distance=mix(radius,portrait?14.6:17.9,pull);
  const eye:Point=[
    mix(ferryEntryX,-.7,pull)+distance*Math.sin(yaw),
    mix(1.83+.16*smooth(t)+1.45*rise,portrait?4.85:5.35,pull),
    mix(ferryTowerZ,-.45,pull)+distance*Math.cos(yaw),
  ];
  const look:Point=[
    mix(mix(sign[0],ferryEntryX,rise),-.7,pull),
    mix(mix(sign[1],2.31,rise),3.30,pull),
    mix(mix(sign[2],ferryTowerZ,rise),-.45,pull),
  ];
  const focalLength=Math.exp(mix(Math.log(portrait?18:28),Math.log(portrait?14.5:17.3),pull));
  // Fade the extra phone crop offset to zero at the original landing.
  const phoneOffset=portrait?-.038*(1-pull):0;
  const shiftX=(mix(portrait?-.048:0,portrait?.005:.045,pull)+phoneOffset)*width;
  return {eye,look,focalLength,shiftX,shiftY:0};
}

export function waterfrontShotPose(shot:WaterfrontShot,progress:number,width:number,height:number){
  const t=Math.max(0,Math.min(1,progress));
  if(shot==='bridge-to-city')return ferrySignOpening(t,width,height);
  const portrait=height>width;
  const normal=openingLens(width,height);
  const turn=1-(1-t)**2*(1+.7*t);
  const yaw=mix(-.36,openingYaw(width,height),turn);
  const retreat=.10*t*(2-t)+.90*smooth(t*t);
  const radius=mix(mix(2.82,3.35,turn),normal.distance,retreat);
  const centerX=mix(ferryEntryX,openingCamera.target[0],retreat);
  const centerZ=mix(ferryTowerZ,openingCamera.target[2],retreat);
  const targetY=mix(2.73,openingCamera.target[1],retreat);
  const eyeY=mix(2.90+.42*turn,openingCamera.target[1]+normal.elevation,retreat);
  const eye:Point=[centerX+radius*Math.sin(yaw),eyeY,centerZ+radius*Math.cos(yaw)];
  const look:Point=[centerX,targetY,centerZ];
  const lensTurn=.24*t*(2-t)+.76*smooth(t);
  const focalLength=Math.exp(mix(Math.log(portrait?26:23.3),Math.log(normal.focalLength),lensTurn));
  const shiftX=mix(portrait?-.075:-.15,0,retreat)*width;
  return {eye,look,focalLength,shiftX,shiftY:0};
}
