import * as THREE from 'three';
import {FacadePanels,type FacadePoint} from './facade-panels.ts';

type Station={w:number;n:number;davis:number;vallejo:number};
const metres=.06,origin=[40.828,-6.234];
const west=[.4516257903,-.8922074565],north=[-west[1],west[0]];
// Local v89 terrain at seven probes beside the B23 ground strip. Elevations
// below are metres NAVD88 on the 2023 Davis / Vallejo sections.
const grade=-.04,terrainDatum=3.42;
const elevation=(navd:number)=>grade+(navd-terrainDatum)*metres;
export const broadcastRoof=elevation(16.06);

// W of the Davis lower ribbon head, in 3 m station bins north of Vallejo.
// The last segment joins the original outline at N=56.1 m beyond the scan.
const davisW=[1.352,1.382,1.305,1.359,1.456,1.578,1.797,2.009,2.350,2.773,3.318,3.854,4.492,5.077,5.755];
function local([x,z]:number[]){
  return {w:((x-origin[0])*west[0]+(z-origin[1])*west[1])/metres,
    n:((x-origin[0])*north[0]+(z-origin[1])*north[1])/metres};
}
export function isBroadcastReturn(a:number[],b:number[]){
  const p=local(a),q=local(b);
  return Math.abs(p.n)<.02&&Math.abs(q.n)<.02 ||
    Math.max(p.n,q.n)<56.15&&Math.max(p.w,q.w)<7.75;
}
function station(w:number,n:number,davis:number,vallejo:number):Station{return {w,n,davis,vallejo};}
function point(s:Station,depthD:number,depthV:number,y:number):FacadePoint{
  const w=s.w+s.davis*depthD,n=s.n+s.vallejo*depthV;
  return [origin[0]+metres*(w*west[0]+n*north[0]),y,origin[1]+metres*(w*west[1]+n*north[1])];
}

const wall='#c4bbae',head='#c6bdac',glass='#485657',brick='#936e61',shadow='#776c60';
const roof='#aaa99a',terrace='#a8a397',frame='#66665e';
const mix=(a:FacadePoint,b:FacadePoint,t:number):FacadePoint=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),a[2]+t*(b[2]-a[2])];

// Right-way-up, solid glazing within each reveal. The restrained mullion
// widths and spacing follow the photographs; neither has a surveyed pitch.
type RibbonPane={x:number;y:number;z:number;ry:number;w:number;h:number};
function ribbon(panels:FacadePanels,rooms:RibbonPane[],a:FacadePoint,b:FacadePoint,c:FacadePoint,d:FacadePoint){
  const span=Math.hypot(d[0]-a[0],d[2]-a[2]),bays=Math.max(1,Math.round(span/(1.8*metres)));
  // Sparse room locations are an authored night choice in frontage metres.
  // The shared occupancy batch supplies the time, tint and emission.
  const start=local([a[0],a[2]]),finish=local([d[0],d[2]]);
  const davis=Math.abs(finish.n-start.n)>Math.abs(finish.w-start.w);
  const upper=a[1]>elevation(12.90);
  const targets=davis?(upper?[6,31.5]:[18,40.5]):(upper?[9.2]:[36]);
  const from=davis?start.n:start.w,to=davis?finish.n:finish.w;
  for(let i=0;i<bays;i++){
    const t=i/bays,end=(i+1)/bays,m=Math.min(end,t+.07*metres/span);
    panels.quad(mix(a,d,t),mix(b,c,t),mix(b,c,m),mix(a,d,m),frame);
    panels.quad(mix(a,d,m),mix(b,c,m),mix(b,c,end),mix(a,d,end),glass);
    const first=from+(to-from)*t,last=from+(to-from)*end;
    if(!targets.some(s=>s>=Math.min(first,last)&&s<Math.max(first,last)))continue;
    const center=mix(a,d,(m+end)/2);
    const nx=(d[2]-a[2])/span,nz=(a[0]-d[0])/span;
    rooms.push({x:center[0]+nx*.0006,y:(a[1]+b[1])/2,z:center[2]+nz*.0006,
      ry:Math.atan2(nx,nz),w:span*(end-m)*.80,h:(b[1]-a[1])*.78});
  }
}

export function addBroadcastShell(plan:number[][],root:THREE.Group){
  const panels=new FacadePanels(),rooms:RibbonPane[]=[];
  const davisEnd=local(plan[10]),vallejoEnd=local(plan[14]);
  const path=[station(davisEnd.w,davisEnd.n,0,0),
    ...davisW.map((w,i)=>station(w,3.5+3*i,1,0)).reverse(),
    station(1.35,-.08,1,1),station(8,-.08,0,1),station(22,-.08,0,1),
    station(vallejoEnd.w-5,0,0,1),station(vallejoEnd.w,vallejoEnd.n,0,0)];
  // Plane depths are separate on the two street faces. The base recess
  // (1.5 m), soffit and upper sill are photographic estimates. The sill
  // sits low behind the surveyed lip and is obscured in the ground views.
  const layers=[
    [1.5,1.5,-.08],[1.5,1.5,elevation(7.65)],[0,0,elevation(7.65)],
    [0,0,elevation(9.33)],[.68,.78,elevation(9.33)],[.68,.78,elevation(11.14)],
    [0,0,elevation(11.14)],[0,0,elevation(12.90)],[.22,.22,elevation(12.90)],
    [.22,.22,elevation(12.34)],[3.50,2.48,elevation(12.34)],
    [3.50,2.48,elevation(13.05)],[3.60,2.58,elevation(13.05)],
    [3.60,2.58,elevation(14.92)],[3.50,2.48,elevation(14.92)],[3.50,2.48,broadcastRoof],
  ];
  const tints=[brick,shadow,wall,head,glass,shadow,head,head,shadow,terrace,wall,head,glass,shadow,wall];
  const sections=path.map(s=>layers.map(([d,v,y])=>point(s,d,v,y)));
  for(let i=1;i<sections.length;i++){
    const a=sections[i-1],b=sections[i];
    for(let j=0;j<tints.length;j++){
      if(tints[j]===glass)ribbon(panels,rooms,a[j],a[j+1],b[j+1],b[j]);
      else if(a[j].every((v,k)=>v===a[j+1][k]))panels.triangle(a[j],b[j+1],b[j],tints[j]);
      else if(b[j].every((v,k)=>v===b[j+1][k]))panels.triangle(a[j],a[j+1],b[j],tints[j]);
      else panels.quad(a[j],a[j+1],b[j+1],b[j],tints[j]);
    }
  }
  // The original OSM rear/service edges retain their plan and existing
  // facade treatment. Join them to the new continuous roof at both ends.
  const rear=[...plan.slice(14,-1),...plan.slice(0,11)];
  const at=([x,z]:number[],y:number):FacadePoint=>[x,y,z];
  for(let i=1;i<rear.length;i++)
    panels.quad(at(rear[i-1],-.08),at(rear[i-1],broadcastRoof),at(rear[i],broadcastRoof),at(rear[i],-.08),'#d4cbb0');
  const crown=[...sections.map(s=>s[s.length-1]),...rear.slice(1,-1).map(p=>at(p,broadcastRoof))];
  const outline=crown.map(([x,,z])=>new THREE.Vector2(x,-z));
  for(const [i,j,k] of THREE.ShapeUtils.triangulateShape(outline,[]))panels.triangle(crown[i],crown[j],crown[k],roof);
  const shell=panels.mesh(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.87}));
  shell.name='ABC Davis and Vallejo ribbon facade';shell.geometry.userData.paintVertices=true;
  shell.castShadow=shell.receiveShadow=true;root.add(shell);
  return rooms;
}
