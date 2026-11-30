import {addFremontDoorLeaves} from './fremont-hall-doors.ts';
import {plazaPoint as p} from './fremont-station-frame.ts';
import type {FacadePanels} from './facade-panels.ts';

type Plan=[number,number];
const pitch=.3048,depth=.0762;
export const passageHalfSpan=40*pitch;
const ribEnd=19.5,low=9.94,edgeHeight=10.9;
export const fremontPassageLamps=Object.freeze([-4.65,4.65].flatMap(s=>
  [-16,0,16].map(d=>Object.freeze({s,d,h:9.86}))));
export function fremontHemHeight(s:number,ordinary:number){
  const blend=Math.min(1,Math.max(0,(22-Math.abs(s))/(22-passageHalfSpan)));
  return ordinary+(8.8-ordinary)*blend;
}
export function outsidePassage(ring:Plan[],side:number){
  const result:Plan[]=[];
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],inside=side*a[0]>=passageHalfSpan;
    if(inside)result.push(a);
    if(inside!==(side*b[0]>=passageHalfSpan)){
      const s=side*passageHalfSpan;
      result.push([s,a[1]+(s-a[0])/(b[0]-a[0])*(b[1]-a[1])]);
    }
  }
  return result;
}
export function splitPassageEdges(ring:Plan[]){
  return ring.flatMap((a,i)=>{
    const b=ring[(i+1)%ring.length];
    const cuts=[-22,-passageHalfSpan,passageHalfSpan,22].filter(s=>(s-a[0])*(s-b[0])<0)
      .sort((s,t)=>(s-t)*Math.sign(b[0]-a[0]));
    return [a,...cuts.map((s):Plan=>[s,a[1]+(s-a[0])/(b[0]-a[0])*(b[1]-a[1])])];
  });
}
// The kick down to the screen rises away from the middle of the passage.
// The W-14 metal ceiling section gives the pitch and fold depth.
export function addFremontPassage(f:FacadePanels,lights:Map<number,number>,inner:Plan[],oldHeight:number){
  for(let n=-40;n<40;n++){
    const start=n*pitch;
    for(const [a,b,ha,hb,tint] of [
      [0,.29,0,0,'#c1c6bf'],[.29,.45,0,depth,'#aeb8b3'],
      [.45,.82,depth,depth,'#b8bfba'],[.82,1,depth,0,'#c0c6c0'],
    ] as const){
      const x=start+a*pitch,y=start+b*pitch;
      const first=f.positions.length/3;
      f.quad(p(x,-ribEnd,low+ha),p(y,-ribEnd,low+hb),p(y,ribEnd,low+hb),p(x,ribEnd,low+ha),tint);
      // Diffuse return from the lit pavement makes the folds readable from
      // below. The recessed diffusers remain the bright points at night.
      const openWidth=1-Math.abs((x+y)*.5)/passageHalfSpan;
      const foldLight=ha===hb?.034:.017;
      const reflected=.041+foldLight+.055*openWidth;
      for(let k=first;k<first+4;k++)lights.set(k,reflected);
    }
  }
  for(let i=0;i<inner.length;i++){
    const a=inner[i],b=inner[(i+1)%inner.length];
    if(Math.abs((a[0]+b[0])/2)>passageHalfSpan)continue;
    const sign=Math.sign(a[1]),near=sign*ribEnd;
    // Clockwise perimeter: the underside winding runs opposite its outline.
    f.quad(p(...b,edgeHeight),p(...a,edgeHeight),p(a[0],near,low-.015),p(b[0],near,low-.015),'#aeb9b6');
    f.quad(p(b[0],near,low-.015),p(a[0],near,low-.015),p(a[0],near,low+depth),p(b[0],near,low+depth),'#8e9c9a');
    for(const end of [a,b]){
      if(Math.abs(Math.abs(end[0])-passageHalfSpan)>1e-5)continue;
      const s=end[0],hem=end[1]/.90*.96;
      const panel=[p(s,near,low),p(s,end[1],edgeHeight),p(s,end[1],oldHeight),p(s,near,oldHeight)];
      const tip=p(s,hem,8.8);
      if(s*sign>0){
        f.quad(panel[3],panel[2],panel[1],panel[0],'#98a6a2');
        f.triangle(panel[1],panel[2],tip,'#98a6a2');
      }else{
        f.quad(panel[0],panel[1],panel[2],panel[3],'#98a6a2');
        f.triangle(tip,panel[2],panel[1],'#98a6a2');
      }
    }
  }
  for(const sign of [-1,1]){
    const s=sign*passageHalfSpan,a=sign*ribEnd,b=-a;
    f.quad(p(s,a,low),p(s,b,low),p(s,b,oldHeight),p(s,a,oldHeight),'#95a29f');
  }
  // Shallow spun bezel, dark return and a recessed luminous diffuser. All
  // six share the same packed night channel as the existing station panels.
  for(const {s,d,h} of fremontPassageLamps){
    const rim=(i:number,r:number,y:number)=>p(s+r*Math.cos(i*Math.PI/4),d+r*Math.sin(i*Math.PI/4),y);
    for(let i=0;i<8;i++){
      const j=i+1;
      f.quad(rim(i,.20,low+depth),rim(j,.20,low+depth),rim(j,.20,h-.005),rim(i,.20,h-.005),'#717c7b');
      f.quad(rim(i,.20,h-.005),rim(j,.20,h-.005),rim(j,.145,h-.005),rim(i,.145,h-.005),'#8a9290');
      f.quad(rim(i,.145,h-.005),rim(j,.145,h-.005),rim(j,.13,h),rim(i,.13,h),'#4d5a5a');
      const first=f.positions.length/3;
      f.triangle(p(s,d,h),rim(i,.13,h),rim(j,.13,h),'#f1eee2');
      for(let k=first;k<first+3;k++)lights.set(k,.96);
    }
  }
}
export const passageEdgeHeight=edgeHeight;

// Grand Hall entrance opposite the Muni plaza. TJPA's 2020 wayfinding survey
// photographs both four-panel door banks from inside the hall. The west curb
// and 2010 street section constrain the portal setback; bay widths are fitted.
export function addGrandHallFremontFront(f:FacadePanels,glass:FacadePanels,lights:Map<number,number>){
  const front=-15.0,door=-15.5,back=-24,top=12.45;
  function face(batch:FacadePanels,s:number,a:number,b:number,lo:number,hi:number,tint:string,light=0){
    const start=batch.positions.length/3;
    batch.quad(p(s,b,lo),p(s,a,lo),p(s,a,hi),p(s,b,hi),tint);
    if(light)for(let k=start;k<start+4;k++)lights.set(k,light);
  }
  function pier(s:number,t:number,a:number,b:number,lo:number,hi:number,ink:string){
    face(f,t,a,b,lo,hi,ink);
    f.quad(p(s,b,lo),p(t,b,lo),p(t,b,hi),p(s,b,hi),ink);
    f.quad(p(t,a,lo),p(s,a,lo),p(s,a,hi),p(t,a,hi),ink);
    f.quad(p(s,a,lo),p(t,a,lo),p(t,b,lo),p(s,b,lo),ink);
  }
  // The set-back interior and continuous floor are seen through real glass.
  face(f,back,-13,13,0,top,'#74807a',.11);
  for(const side of [-1,1]){
    const d=side*12.97,a=side>0?door:back,b=side>0?back:door;
    f.quad(p(a,d,.13),p(b,d,.13),p(b,d,top),p(a,d,top),'#8c9a93');
  }
  for(let d=-12;d<13;d+=3){
    face(f,back+.015,d,d+1.8,1,6.6,d===-12?'#9f663e':'#828d86',.12);
    face(f,back+.03,d+.15,d+1.65,5.8,5.87,'#e4e3d7',.55);
  }
  f.quad(p(back,13,.13),p(front,13,.13),p(front,-13,.13),p(back,-13,.13),'#c5c1b0');
  f.quad(p(back,-13,7.1),p(door,-13,7.1),p(door,13,7.1),p(back,13,7.1),'#b7bfb7');
  for(const d of [-12.8,-5,5,12.8])pier(door-.15,-14.1,d-.20,d+.20,.13,top,'#cad0c7');
  // End sidelights and the full-height clerestory use the existing plaza glass batch.
  for(const [a,b] of [[-12.6,-5.2],[5.2,12.6]]){
    face(glass,door,a,b,.25,9.9,'#a6bdb8');
    for(let i=0;i<=4;i++){
      const d=a+(b-a)*i/4;
      pier(door-.02,door+.10,d-.04,d+.04,.13,9.92,'#7d9391');
    }
    for(const h of [.23,2.6,5.3,7.65])face(f,door+.11,a,b,h,h+.087,'#95a5a0');
  }
  for(const [a,b] of [[-4.8,-.12],[.12,4.8]]){
    const w=(b-a)/4;
    const sliding=a>0;
    if(sliding){
      face(glass,door,a,b,2.46,9.9,'#b7c8c2');
      for(const [lo,hi] of [[a,a+w],[b-w,b]]){
        face(glass,door-.12,lo,hi,.15,2.46,'#b7c8c2');
        face(f,door-.08,lo,hi,.15,.30,'#96a09b');
      }
    }else face(glass,door,a,b,.15,9.9,'#b7c8c2');
    for(let i=0;i<=4;i++){
      const d=a+i*w;
      if(!sliding||i!==2){
        const s=sliding?door-.15:door+.01;
        pier(s,s+.10,d-.032,d+.032,.15,2.46,'#a4b0a9');
      }
      if(i%2===0)pier(door+.01,door+.13,d-.05,d+.05,3.0,9.92,'#aab8b1');
    }
    if(!sliding)face(f,door+.12,a,b,.15,.30,'#96a09b');
    pier(door-.04,door+.24,a,b,2.46,3.03,'#a9b0a8');
    face(f,door+.25,a+.18,b-.18,2.48,2.53,'#e3e7db',.40);
    for(const h of [3.06,4.15,6.65,8.3])face(f,door+.15,a,b,h,h+.09,'#95a5a0');
  }
  pier(door-.05,door+.19,-.12,.12,.13,top,'#b8c2b9');
  face(f,door,-13,13,9.9,top,'#95a49e');
  return addFremontDoorLeaves(glass);
}
