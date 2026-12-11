// Transverse section through retained B23 roof returns. Coordinates run from
// the west long wall toward the east. The measured interior roof profile
// continues to the end walls pending a fitted terminal roof section.
import {harborDatum} from './water-surface.ts';

type Ink=readonly [number,number,number];
type Point=readonly [number,number];
type Surface={
  vertex(x:number,y:number,z:number,color:Ink):number;
  quad(a:number,b:number,c:number,d:number):void;
};
const section:Point[]=[
  [-.02,12.32],[.30,14.15],[.63,15.89],[1.16,12.90],[1.16,14.21],
  [1.55,16.09],[1.92,14.26],[1.92,12.90],[2.18,14.19],[2.46,15.86],[3,12.91],
];
const across=([x,z]:Point)=>((z+8.41)*15.94-(x-105.27)*10.24)/Math.hypot(15.94,10.24);
const deck=harborDatum.pierDeck;
const elevation=(h:number)=>deck+(h-3.84)*.06;

// The survey wall band sits 2.83 m inboard of the NOAA apron cap.
// Use its common plan line across the three roof strips.
const capOrigin:Point=[119.32947,.95889];
const capNormalLength=Math.hypot(2.08442,1.33770);
const capDistance=([x,z]:Point)=>((x-capOrigin[0])*2.08442+(z-capOrigin[1])*1.33770)/capNormalLength;
function farWallPoint(near:Point,far:Point):Point{
  const nearDistance=capDistance(near);
  const ratio=(-.170-nearDistance)/(capDistance(far)-nearDistance);
  return [near[0]+(far[0]-near[0])*ratio,near[1]+(far[1]-near[1])*ratio];
}

export function addPier35Shed(surface:Surface,p:number[],wall:Ink,roof:Ink){
  // Each pair lists the shore and bay corners of the existing packed strip.
  const west=p[0]===118.83,east=p[0]===117.81;
  const order=west||east?[2,3,1,0]:[1,2,0,3];
  const [nearW,oldFarW,nearE,oldFarE]=order.map(i=>[p[i*2],p[i*2+1]] as Point);
  const farW=farWallPoint(nearW,oldFarW),farE=farWallPoint(nearE,oldFarE);
  function cut(a:Point,b:Point,t:number):Point{
    const f=Math.max(0,Math.min(1,(t-across(a))/(across(b)-across(a))));
    return [a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1])];
  }
  const vertex=(a:Point,y:number,ink:Ink)=>surface.vertex(a[0],y,a[1],ink);
  function facade(a:Point,b:Point,ya:number,yb:number){
    // The surviving warehouse openings need their own measured placement.
    surface.quad(vertex(b,deck,wall),vertex(a,deck,wall),vertex(a,ya,wall),vertex(b,yb,wall));
  }
  for(let i=1;i<section.length;i++){
    const [t0,h0]=section[i-1],[t1,h1]=section[i];
    if(t1<Math.min(across(nearW),across(farW))||t0>Math.max(across(nearE),across(farE)))continue;
    const a=cut(nearW,nearE,t0),b=cut(farW,farE,t0),c=cut(farW,farE,t1),d=cut(nearW,nearE,t1);
    const height=(p:Point)=>elevation(h0+(h1-h0)*(across(p)-t0)/(t1-t0));
    const step=t0===t1,ya=step?elevation(h0):height(a),yb=step?ya:height(b);
    const yc=step?elevation(h1):height(c),yd=step?yc:height(d);
    const ink=step?wall:roof;
    surface.quad(vertex(a,ya,ink),vertex(d,yd,ink),vertex(c,yc,ink),vertex(b,yb,ink));
    if(step)continue;
    facade(d,a,yd,ya);facade(b,c,yb,yc);
    if(west&&i===1)facade(a,b,ya,yb);
    if(east&&i===section.length-1)facade(c,d,yc,yd);
  }
}
