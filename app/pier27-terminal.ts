// James R. Herman Cruise Terminal, City building 201006.0000169. One unit here
// is a ground metre. A runs from the plaza's landward eave towards the berth,
// B runs north along the building. Origin is (195,828) in the 2022
// NAIP plate after deskewing by 0.12. SF 2024 ortho 20/167768–9/405181–6 shows
// the light well, north shoulder and narrower covered passage.
import {Color} from 'three';
import {harborDatum} from './water-surface.ts';

type Ink=readonly [number,number,number];
type Surface={
  vertex(x:number,y:number,z:number,color:Ink):number;
  quad(a:number,b:number,c:number,d:number):void;
};
type Section=readonly [station:number,rise:number][];
function paint(hex:string):Ink{
  const c=new Color(hex);
  return [Math.round(c.r*255),Math.round(c.g*255),Math.round(c.b*255)];
}
const metal=paint('#c8c9c1'),chalk=paint('#e8e5d9'),zinc=paint('#a2aaaa'),seam=paint('#798786');
const sun=paint('#bfbcaf'),sky=paint('#b5b7ae'),shadow=paint('#535f63'),ink=paint('#354950');
const glass=[paint('#708d91'),paint('#759498'),paint('#62858a'),paint('#789192'),paint('#61818b')];
const deep=paint('#3c555d'),glint=paint('#a7c5c4'),dull=paint('#808e8e');

// B23 roof strips minus adjacent paving, not the offshore terrain sample.
// The bay and landward slopes change sign at different stations.
const land:Section=[[0,10.31],[40,11.49],[79.2,10.42],[119,11.25]];
const bay:Section=[[3.5,12.45],[56,10.92],[92,12.2],[133.5,10.97]];
const spine:Section=[[33.3,11.88],[56,12.15],[92,12.22],[106,11.78],[130,11.05],[159.4,11.74]];
function height(section:Section,b:number){
  for(let i=1;i<section.length;i++){
    const [end,h]=section[i];
    if(b<=end){
      const [start,k]=section[i-1];
      return k+(h-k)*(b-start)/(end-start);
    }
  }
  return section[section.length-1][1];
}
function spans(section:Section,from:number,to:number,draw:(b:number,d:number,h:number,k:number)=>void){
  for(let i=1;i<section.length;i++){
    const b=Math.max(section[i-1][0],from),d=Math.min(section[i][0],to);
    if(b<d)draw(b,d,height(section,b),height(section,d));
  }
}

export function addPier27Terminal(surface:Surface){
  const put=(a:number,b:number,h:number,c:Ink)=>surface.vertex(
     74.304808-.04102635*a+.04378054*b,harborDatum.pierDeck+.06*h,2.552654+.04378174*a+.04102765*b,c);
  // Viewed from outside, trace the lower edge from left to right. Independent
  // edge heights keep wall heads and soffits on the same folded section.
  function wall(a:number,b:number,c:number,d:number,low:number,high:number,color:Ink,top=color,endHigh=high,endLow=low){
    surface.quad(put(a,b,low,color),put(c,d,endLow,color),put(c,d,endHigh,top),put(a,b,high,top));
  }
  function plane(a:number,c:number,b:number,d:number,h:number,k:number,color:Ink,far=color){
    surface.quad(put(a,b,h,color),put(c,b,h,color),put(c,d,k,far),put(a,d,k,far));
  }
  const lip=.56;
  function roof(field:Section,a:number,c:number,from:number,to:number){
    spans(field,from,to,(b,d,h,k)=>{
      const edge=field===land?a+.58:c-.58;
      plane(a,edge,b,d,h,k,field===land?chalk:(h>k?sky:sun));
      plane(edge,c,b,d,h,k,field===land?(h>k?sky:sun):chalk);
      plane(c,a,b,d,h-lip,k-lip,shadow,ink);
      // Folded edge facing the long colonnade or the berth.
      if(field===land)wall(a,d,a,b,k-lip,k,metal,chalk,h,h-lip);
      else wall(c,b,c,d,h-lip,h,metal,chalk,k,k-lip);
    });
  }
  roof(land,0,15.8,0,33.3);
  roof(land,0,9.2,33.3,55.9);
  roof(land,0,6.3,55.9,92.2);
  roof(land,0,9.2,92.2,119);
  roof(bay,19.2,39.3,3.5,33.3);
  roof(bay,20.3,39.3,33.3,133.5);
  // Separate plaza noses, with continuous returns around the slot between them.
  for(const [field,a,c,b,d,backLeft,backRight] of [[land,0,15.8,0,119,0,9.2],[bay,19.2,39.3,3.5,133.5,20.3,39.3]] as const){
    const h=height(field,b),k=height(field,d);
    wall(a,b,c,b,h-lip,h-.1,zinc,chalk);
    wall(a,b,c,b,h-.1,h,chalk);
    wall(backRight,d,backLeft,d,k-lip,k,zinc,metal);
    const u=field===land?c:a;
    const t=height(field,33.3);
    if(field===land)wall(u,b,u,33.3,h-lip,h,metal,chalk,t,t-lip);
    else wall(u,33.3,u,b,t-lip,t,metal,chalk,h,h-lip);
  }
  // The blue-grey rooflight sits below the two exposed lips. The clear gap
  // continues to the recessed closure behind the front glass returns.
  const light=(b:number)=>height(land,b)-.54;
  plane(15.8,19.2,11,33.3,light(11),light(33.3),glass[0],glint);
  for(let b=12;b<33;b+=3.6)plane(15.8,19.2,b,b+.12,light(b)+.025,light(b+.12)+.025,metal);
  wall(15.8,11,19.2,11,0,light(11),zinc,metal);
  wall(15.8,2.4,15.8,11,0,light(2.4),deep,shadow,light(11));
  wall(19.2,11,19.2,6.7,0,height(bay,11)-lip,zinc,dull,height(bay,6.7)-lip);
  wall(19.2,33.3,19.2,11,light(33.3),height(bay,33.3)-lip,dull,shadow,height(bay,11)-lip,light(11));

  // The centre changes from a rooflight to a higher service strip. It alone
  // continues beyond both shoulders. A sunken court cuts the west field.
  spans(spine,33.3,159.4,(b,d,h,k)=>plane(9.2,20.3,b,d,h,k,sky,sun));
  wall(9.2,33.3,20.3,33.3,10.48,height(spine,33.3),seam,metal);
  for(const [from,to,floor] of [[33.3,55.9,10.2],[55.9,92.2,4.72],[92.2,117.6,10.2],[117.6,159.4,0]]){
    spans(spine,from,to,(b,d,h,k)=>wall(9.2,d,9.2,b,floor,k,floor?shadow:zinc,metal,h));
  }
  for(const [from,to,floor] of [[33.3,132.6,10.5],[132.6,159.4,0]]){
    spans(spine,from,to,(b,d,h,k)=>wall(20.3,b,20.3,d,floor,h,floor?seam:zinc,metal,k));
  }
  wall(20.3,159.4,9.2,159.4,0,height(spine,159.4),zinc,metal);
  plane(6.3,9.2,55.9,92.2,4.72,4.72,shadow);
  spans(land,55.9,92.2,(b,d,h,k)=>wall(6.3,b,6.3,d,4.72,h,ink,seam,k));
  wall(9.2,55.9,6.3,55.9,4.72,height(land,55.9),shadow,dull);
  wall(6.3,92.2,9.2,92.2,4.72,height(land,92.2),shadow,dull);
  for(const b of [63,70,77,84]){
    const h=height(land,b)-.3;
    plane(6.3,9.2,b,b+.2,h,h,metal);
  }
  // Pale plant covers on the two transverse service bays in the ortho.
  for(const [b,d] of [[42.8,47.6],[100.6,104.4]]){
    const h=height(spine,b),k=height(spine,d);
    plane(10.25,19.2,b,d,h+.64,k+.64,chalk,metal);
    wall(10.25,b,19.2,b,h,h+.64,seam);
    wall(19.2,d,10.25,d,k,k+.64,dull);
    wall(10.25,d,10.25,b,k,k+.64,zinc,zinc,h+.64,h);
    wall(19.2,b,19.2,d,h,h+.64,dull,dull,k+.64,k);
  }

  // Steven Lek (2019, CC BY-SA 4.0), SF Public Works / KMD (portfolio
  // pp.24–25) and Metro Events V.3 sheet 2. The return lead is about 4.3 m.
  // The two actual roof-to-glass setbacks and post spacing are optical fits.
  // The opaque gradient sits behind a foreground grid in the existing batch.
  function curtain(a:number,b:number,c:number,d:number,lo:number,hi:number,n:number,endHi=hi){
    const da=(c-a)/n,db=(d-b)/n,dh=(endHi-hi)/n;
    const inset=.05/Math.hypot(da,db),x=db*inset,z=-da*inset;
    for(let i=0;i<n;i++){
      const u=a+i*da,v=b+i*db,t=hi+i*dh;
      wall(u,v,u+da,v+db,lo,t,glass[i%glass.length],deep,t+dh);
      if(i)wall(u+x-da*inset,v+z-db*inset,u+x+da*inset,v+z+db*inset,lo,t,ink,shadow);
    }
  }
  function doors(a:number,c:number,b:number,count:number){
    const back=b+.38;
    wall(a,b,a,back,0,3.38,shadow);
    wall(c,back,c,b,0,3.38,shadow);
    plane(c,a,b,back,3.38,3.38,ink);
    wall(a,back,c,back,0,3.38,ink,deep);
    for(let i=0;i<=count;i++){
      const x=a+.07+(c-a-.14)*i/count;
      wall(x-.064,back-.06,x+.064,back-.06,0,2.5,zinc);
    }
    wall(a,back-.06,c,back-.06,2.5,2.61,zinc);
    wall(a-.1,b-.055,c+.1,b-.055,3.38,3.57,shadow,metal);
  }
  // The landward entrance is a full-height glazed corner, with a return
  // under the colonnade. Keep the door reveals behind the wall line.
  const lobby=height(land,2.4)-lip;
  curtain(3.65,2.4,15.8,2.4,3.38,lobby,5);
  curtain(3.65,2.4,5.5,2.4,0,3.38,1);
  curtain(9.2,2.4,15.8,2.4,0,3.38,3);
  doors(5.5,9.2,2.4,3);
  for(const y of [3.38,5.03,6.68,8.33])wall(3.65,2.33,15.8,2.33,y,y+.066,shadow);
  const sideHead=height(land,27.6)-lip;
  curtain(3.65,27.6,3.65,2.4,0,sideHead,10,lobby);
  for(const y of [3.38,5.03,6.68,8.33])wall(3.58,27.6,3.58,2.4,y,y+.066,shadow);
  for(const b of [4.1,5.8,13.8,19.65]){
    wall(3.615,b+.3,3.615,b,0,height(land,b)-lip,glass[3],dull);
  }
  wall(3.55,12.1,3.55,7.25,0,3.3,ink,deep);
  for(const b of [7.4,9.7,11.95])wall(3.49,b+.065,3.49,b-.065,0,3.3,metal);
  wall(3.49,12.25,3.49,7.1,3.3,3.52,metal);
  spans(land,27.6,117.6,(b,d,h,k)=>wall(3.65,d,3.65,b,0,k-lip,metal,dull,h-lip));
  // Shaded joints along the metal siding under the outer canopy.
  wall(3.6,117.6,3.6,27.6,4.48,4.58,dull);
  for(const b of [31,36.8,74.6,110.6]){
    wall(3.57,b+1.65,3.57,b,0,2.91,seam,dull);
    wall(3.53,b+1.72,3.53,b-.07,2.91,3.08,shadow,metal);
  }
  wall(9.2,117.6,3.65,117.6,0,height(land,117.6)-lip,zinc,shadow);
  for(const [front,back] of [[46,68],[81,102]]){
    curtain(3.59,back,3.59,front,5.15,8.72,6);
    wall(3.52,back,3.52,front,4.98,5.15,chalk);
  }
  // Slender square columns meet the pitched soffit at both ends. Leave
  // the colonnade open between the outer posts and the wall behind them.
  function post(a:number,b:number,width:number,h:number,k:number){
    const c=a+width,d=b+width;
    wall(a,b,c,b,0,h,seam,metal);
    wall(c,b,c,d,0,h,seam,shadow,k);
    wall(c,d,a,d,0,k,dull);
    wall(a,d,a,b,0,k,dull,chalk,h);
  }
  for(let i=0;i<19;i++){
    const b=1.37+6.4*i;
    post(.76,b,.25,height(land,b)-lip,height(land,b+.25)-lip);
  }

  // The other upper glass bank projects over a pale, recessed door bank.
  // The shelf has an underside and end returns visible from below.
  const upper=height(bay,6.7)-lip;
  curtain(19.2,6.7,38.55,6.7,5.45,upper,13);
  // The outer panes in the 2019 view catch long, broken sky reflections
  // behind the transom. Keep these in the existing opaque painted surface.
  for(const [a,w] of [[28.34,.18],[31.6,.36],[32.05,.12],[35.26,.23],[37.66,.29]]){
    wall(a,6.665,a+w,6.665,5.45,upper,glint,deep);
  }
  wall(19.2,6.63,38.55,6.63,8.65,8.74,seam);
  wall(19.12,6.46,38.63,6.46,4.86,5.45,seam,metal);
  plane(38.63,19.12,6.46,7.25,4.86,4.86,shadow);
  plane(19.12,38.63,6.46,6.7,5.45,5.45,chalk);
  wall(19.12,7.25,19.12,6.46,4.86,5.45,zinc);
  wall(38.63,6.46,38.63,7.25,4.86,5.45,zinc);
  wall(19.2,7.25,24.7,7.25,0,4.86,metal,zinc);
  wall(24.7,7.25,35.5,7.25,3.38,4.86,metal,zinc);
  wall(35.5,7.25,38.55,7.25,0,4.86,metal,zinc);
  doors(24.7,35.5,7.25,8);
  curtain(38.55,6.7,38.55,22,5.45,upper,7,height(bay,22)-lip);
  wall(38.55,7.25,38.55,22,0,5.45,metal,zinc);
  spans(bay,22,132.6,(b,d,h,k)=>wall(38.55,b,38.55,d,0,h-lip,zinc,metal,k-lip));
  wall(38.55,132.6,20.3,132.6,0,height(bay,132.6)-lip,zinc,shadow);
  curtain(38.61,22,38.61,85.5,5.45,9.15,15);
  wall(38.68,22,38.68,85.5,5.15,5.45,metal);

  // The lower covered berth passage follows the narrow elevated return
  // band. Stop before the north apron and the separate 201006.0011936 roof.
  const start=85.5,end=182.5;
  plane(38.55,42.05,start,end,9.43,9.43,chalk,metal);
  plane(42.05,38.55,start,end,5.85,5.85,shadow);
  for(const [a,b,c,d,n] of [
    [38.55,start,42.05,start,1],[42.05,start,42.05,end,21],
    [42.05,end,38.55,end,1],[38.55,end,38.55,132.6,11],
  ]){
    wall(a,b,c,d,5.85,6.3,seam,metal);
    curtain(a,b,c,d,6.3,9.04,n);
    wall(a,b,c,d,9.04,9.43,zinc,chalk);
  }
  for(let i=0;i<9;i++)post(40.15,88+i*11.4,.36,5.85,5.85);
}
