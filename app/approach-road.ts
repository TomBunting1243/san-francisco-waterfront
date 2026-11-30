import * as THREE from 'three';
import {fremontTurnLane} from './fremont-turn-lane.ts';
import { approachLampStart, approachLampSpacing } from './authored-road-light.ts';
import data from '../public/data/approach-soma.json' with {type:'json'};
import { bayReliefGround } from './bay-relief.ts';
import { bridgeLayout } from './bridge-layout.ts';
import {roadPaintLift} from './bridge-deck.ts';
import { createStreetVehicle, streetVehicleMaterial, streetVehicleTreadHeight } from './street-vehicles.ts';

export type ApproachMesh = (shape:THREE.BufferGeometry,color:string,x:number,y:number,z:number,parent:THREE.Group) => THREE.Mesh;
type Knot = {x:number;z:number;s:number;lanes:number};
type Grade = (s:number,z:number) => number;
const {lerp,smoothstep}=THREE.MathUtils;
const laneWidth=.216;
const concrete='#a6aba1', beamPaint='#8c9a98', roadPaint='#738587';
export const approachGround=(x:number,z:number)=>Math.max(bayReliefGround(x,z),-.01-.51*smoothstep(-z,114,126));

export function approachDistance(x:number,z:number,points:number[][]) {
  let nearest=Infinity;
  for(let i=1;i<points.length;i++){
    const [ax,az]=points[i-1],[bx,bz]=points[i],dx=bx-ax,dz=bz-az;
    const u=THREE.MathUtils.clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1),0,1);
    nearest=Math.min(nearest,Math.hypot(x-ax-u*dx,z-az-u*dz));
  }
  return nearest;
}

function measured(points:number[][]) {
  let s=0;
  return points.map(([x,z,lanes],i):Knot=>{
    if(i)s+=Math.hypot(x-points[i-1][0],z-points[i-1][1]);
    return {x,z,lanes,s};
  });
}
function gradeAt(stations:number[][],z:number){
  const index=Math.min(stations.length-1,Math.max(1,stations.findIndex(([distance])=>-z<=distance)));
  const [from,y0]=stations[index-1],[to,y1]=stations[index];
  return lerp(y0,y1,smoothstep(-z,from,to));
}

function axis(knots:Knot[],grade:Grade,branch=false,firstHeading?:number){
  const length=knots.at(-1)!.s;
  const stations=knots.map((k,i)=>{
    const p=knots[Math.max(i-1,0)],q=knots[Math.min(i+1,knots.length-1)];
    const dx=q.x-p.x,dz=q.z-p.z,heading=-Math.atan2(dz,dx);
    return {...k,heading:i===0&&firstHeading!==undefined?firstHeading:heading};
  });
  function sample(s:number) {
    s=THREE.MathUtils.clamp(s,0,length);
    let lo=0,hi=stations.length-1;
    while(hi-lo>1){
      const at=(lo+hi)>>1;
      if(stations[at].s<s)lo=at;else hi=at;
    }
    const a=stations[lo],b=stations[hi],u=(s-a.s)/(b.s-a.s||1);
    const x=lerp(a.x,b.x,u),z=lerp(a.z,b.z,u);
    const heading=a.heading+Math.atan2(Math.sin(b.heading-a.heading),Math.cos(b.heading-a.heading))*u;
    const lanes=lerp(a.lanes,b.lanes,u),nominal=lanes*laneWidth*.5+.051;
    const width=branch?nominal:lerp(.607,nominal,smoothstep(s,0,4));
    return {x,y:grade(s,z),z,heading,width,lanes,bank:0,shift:0};
  }
  return {sample,knots,length};
}

const westGrade=[[22.65,bridgeLayout.upperDeck+.0755],[35,4.13],[56,3.22],[84,2.06],[102,1.65],[123,1.45],[151,1.07],[160,.94]];
const eastGrade=[[22.65,bridgeLayout.lowerDeck+.058],[36,3.48],[55,2.94],[85,2.01],[104,1.62],[128,1.41],[151,1.04],[160,.93]];
const main=[axis(measured(data.west.points),(_,z)=>gradeAt(westGrade,z)),axis(measured(data.east.points),(_,z)=>gradeAt(eastGrade,z))];
const exits=new Set(['Harrison Street exit','Fremont Street exit','Fifth Street exit','Fourth Street exit','Seventh Street exit','Ninth Street exit']);
const westConnect=new Set(['Harrison Street exit','Fremont Street exit','Fifth Street exit','Fifth Street entrance','Ninth Street exit']);
// The OSM Fremont ramp and the five-lane mainline share a graph node
// (ways 8921938 / 1343738800). It is a topology node at road center, not
// the center of an exit lane. Register the two-lane ramp between lanes 4/5.
const fremontRoad=data.ramps.find(r=>r.name==='Fremont Street exit')!;
const rampNode=fremontRoad.points[0];
export const fremontFork=main[0].knots.find(k=>k.x===rampNode[0]&&k.z===rampNode[1])!.s;
function fremontKnots(points:number[][]){
  const m=main[0].sample(fremontFork),end=points[2],next=points[3];
  const d=Math.hypot(next[0]-end[0],next[1]-end[1]);
  const start=new THREE.Vector2(m.x+Math.sin(m.heading)*1.5*laneWidth,m.z+Math.cos(m.heading)*1.5*laneWidth);
  const finish=new THREE.Vector2(end[0],end[1]);
  const curve=new THREE.CubicBezierCurve(start,start.clone().add(new THREE.Vector2(Math.cos(m.heading),-Math.sin(m.heading)).multiplyScalar(1.63)),
    finish.clone().add(new THREE.Vector2(end[0]-next[0],end[1]-next[1]).multiplyScalar(1.65/d)),finish);
  return measured([...curve.getPoints(12).map(p=>[p.x,p.y,2]),...points.slice(3)]);
}
const ramps=data.ramps.map(road=>{
  const highwayStart=exits.has(road.name);
  const [,sz]=road.points[highwayStart?0:road.points.length-1];
  const [tx,tz]=road.points[highwayStart?road.points.length-1:0];
  const mainGrade=westConnect.has(road.name)?westGrade:eastGrade;
  const y0=gradeAt(mainGrade,sz)-.026;
  // The Fremont slip joins the surveyed street surface inside the core.
  const fremont=road===fremontRoad;
  const y1=fremont ? .031 : approachGround(tx,tz)+.09;
  const knots=fremont?fremontKnots(road.points):measured(road.points),length=knots.at(-1)!.s;
  const ramp=axis(knots,(s,z)=>{
    const t=highwayStart?s/length:1-s/length;
    // Leave enough height for the two loop ramps to cross their own feeder roads.
    const roadY=lerp(y0,y1,smoothstep(t,.04,.91));
    return fremont?lerp(gradeAt(westGrade,z),roadY,smoothstep(s,3.8,7.0)):roadY;
  },true,fremont?main[0].sample(fremontFork).heading:undefined);
  return {ramp,joinDistance:highwayStart?0:length};
});

// USGS 3DEP CA_SanFrancisco_1_B23. Metres along the original ramp axis,
// lateral cap centres (left/right), then adjacent pavement elevations (NAVD88).
const rampSections=[
  [475,-4.43,7.35,21.730,21.005],[490,-4.43,7.54,21.290,20.521],
  [505,-4.70,8.30,20.790,20.076],[520,-6.05,10.45,20.384,19.630],
  [535,-6.55,11.64,19.877,19.186],[550,-6.53,12.33,19.471,18.893],
  [565,-6.56,12.55,19.033,18.644],[580,-6.67,12.54,18.552,18.331],
  [595,-6.87,12.37,17.947,17.918],[610,-6.96,12.27,16.969,16.997],
  [625,-7.00,12.20,15.718,15.718],[640,-7.07,12.19,14.074,14.104],
  [655,-7.16,12.21,12.483,12.502],[670,-7.16,12.09,10.844,10.951],
  [685,-7.16,11.97,9.304,9.381],[695,-7.16,11.89,8.305,8.472],
  [699,-7.16,11.86,8.145,8.145],
];
const metres=.06, measuredStart=475*metres, deckEnd=699*metres, parapetWidth=.047;
const fremontRoute=ramps[data.ramps.indexOf(fremontRoad)];
const originalFremont=fremontRoute.ramp;
const landingGrade=.031,landingDatum=8.145;
function measuredFremont(s:number){
  const raw=originalFremont.sample(s);
  if(s<=430*metres)return raw;
  const station=Math.min(s,deckEnd)/metres;
  const i=rampSections.findIndex(r=>r[0]>=station-1e-8);
  const a=rampSections[Math.max(0,i-1)],b=rampSections[i];
  const u=a===b?0:(station-a[0])/(b[0]-a[0]);
  const left=lerp(a[1],b[1],u),right=lerp(a[2],b[2],u);
  const leftY=lerp(a[3],b[3],u),rightY=lerp(a[4],b[4],u);
  const mix=smoothstep(s,430*metres,measuredStart),shift=mix*(left+right)*metres/2;
  // Extend the first measured three-percent grade into the upstream blend,
  // avoiding a level shelf before the first surveyed cross section.
  const approachRise=Math.max(0,475-station)*.0308;
  const y=landingGrade+((leftY+rightY)/2+approachRise-landingDatum)*metres;
  return {...raw,x:raw.x+Math.sin(raw.heading)*shift,z:raw.z+Math.cos(raw.heading)*shift,
    y:lerp(raw.y,y,mix),bank:mix*(rightY-leftY)/(right-left),shift,
    width:lerp(raw.width,(right-left)*metres/2+parapetWidth/2,mix)};
}
const fremont={...originalFremont,sample:measuredFremont,knots:[...originalFremont.knots,
  ...[430, ...rampSections.map(r=>r[0]),696.6,698.5].map(m=>{
    const s=m*metres,{x,z,lanes}=measuredFremont(s);return {s,x,z,lanes};
  })]};
fremontRoute.ramp=fremont;
export const fremontExitDistance=fremontFork+fremont.length;
function section(at:ReturnType<typeof main[number]['sample']>,offset:number,height:number):[number,number,number] {
  return [at.x+Math.sin(at.heading)*offset,at.y+height+at.bank*offset,at.z+Math.cos(at.heading)*offset];
}
export function fremontLandingSeam(){
  const at=fremont.sample(deckEnd);
  return {left:section(at,-at.width,0),right:section(at,at.width,0)};
}
export function westboundExitPose(distance:number){
  const onRamp=distance>=fremontFork;
  const s=Math.min(distance-fremontFork,fremont.length);
  if(s>=600*metres){
    const lane=fremontTurnLane(s/metres);
    return {...lane,y:s<deckEnd?fremontDeckHeight(s,lane.x,lane.z):landingGrade};
  }
  const at=onRamp?fremont.sample(s):main[0].sample(distance);
  const offset=onRamp ? .5*laneWidth-at.shift:2*laneWidth;
  const [x,y,z]=section(at,offset,0);
  return {x,y:s>430*metres&&s<deckEnd?fremontDeckHeight(s,x,z):y,z,heading:at.heading};
}
function fremontCapHeight(s:number){
  return lerp(.103,.80*metres,smoothstep(s,430*metres,measuredStart));
}
// Register ramp cross-sections to the piecewise-linear outer edge of the
// actual mainline triangles (including the mesh chunk boundary at s=12).
const mainEdgeRows=[...new Set([...intervals(main[0].length,main[0].knots),12])].sort((a,b)=>a-b)
  .filter(s=>s>fremontFork-2&&s<fremontFork+7).map(s=>{
    const at=main[0].sample(s);return {s,p:section(at,at.width,0)};
  });
function mouthSlice(s:number){
  const at=fremont.sample(s),cos=Math.cos(at.heading),sin=Math.sin(at.heading);
  const along=(p:number[])=>cos*(p[0]-at.x)-sin*(p[2]-at.z);
  const j=mainEdgeRows.findIndex(row=>along(row.p)>=0);
  const a=mainEdgeRows[j-1],b=mainEdgeRows[j],u=-along(a.p)/(along(b.p)-along(a.p));
  const inner=a.p.map((n,k)=>lerp(n,b.p[k],u));
  return {inner,outer:section(at,at.width,0),main:lerp(a.s,b.s,u),
    overlap:at.width+sin*(inner[0]-at.x)+cos*(inner[2]-at.z)};
}
function bisect(hi:number,before:(s:number)=>boolean){
  let lo=0;
  for(let i=0;i<22;i++){
    const s=(lo+hi)/2;
    if(before(s))lo=s;else hi=s;
  }
  return (lo+hi)/2;
}
const goreRamp=bisect(5,s=>mouthSlice(s).overlap>0);
const gore={ramp:goreRamp,main:mouthSlice(goreRamp).main};
function intervals(length:number,knots:Knot[]) {
  const positions=[...knots.map(k=>k.s),...Array.from({length:Math.ceil(length/.8)},(_,i)=>i*.8)].sort((a,b)=>a-b);
  return positions.filter((s,i)=>i===0||s-positions[i-1]>1e-8);
}

function slabGeometry(axis:typeof main[number],from:number,to:number,offsetA:number|((w:number)=>number),offsetB:number|((w:number)=>number),heightA:number|((s:number)=>number),heightB:number|((s:number)=>number)) {
  const ease=(offset:number|((w:number)=>number),width:number)=>typeof offset==='number'?offset:offset(width);
  const distances=[from,...intervals(axis.length,axis.knots).filter(s=>s>from+1e-8&&s<to-1e-8),to];
  const vertices:number[]=[],station:number[]=[];
  const wearing=heightA===0&&heightB===0;
  for(let i=1;i<distances.length;i++){
    const a=axis.sample(distances[i-1]),b=axis.sample(distances[i]);
    const c=section(a,ease(offsetA,a.width),ease(heightA,distances[i-1])),d=section(b,ease(offsetA,b.width),ease(heightA,distances[i]));
    const e=section(b,ease(offsetB,b.width),ease(heightB,distances[i])),f=section(a,ease(offsetB,a.width),ease(heightB,distances[i-1]));
    vertices.push(...c,...d,...e,...c,...e,...f);
    if(wearing){const lo=distances[i-1],hi=distances[i];station.push(lo,hi,hi,lo,hi,lo); }
  }
  const geometry=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  if(wearing)geometry.setAttribute('roadExposure',new THREE.Uint16BufferAttribute(station.map(s=>100+Math.round(s*50)),1));
  geometry.computeVertexNormals();
  return geometry;
}

// One asphalt surface between the two carriageways. OSM uses one shared
// node at the split; drawing both full-width ribbons there would stack two
// slightly different decks. Cut the ramp to the actual main-deck edge.
function fremontMouthGeometry(){
  const cuts=new Set([0,gore.ramp,...intervals(fremont.length,fremont.knots).filter(s=>s<gore.ramp)]);
  for(const row of mainEdgeRows)if(row.s>fremontFork&&row.s<gore.main)
    cuts.add(bisect(gore.ramp,s=>mouthSlice(s).main<row.s));
  const stations=[...cuts].sort((a,b)=>a-b),bounds=stations.map(mouthSlice),positions:number[]=[],code:number[]=[];
  for(let i=1;i<bounds.length;i++){
    const a=bounds[i-1],b=bounds[i];
    positions.push(...a.outer,...b.outer,...b.inner,...a.outer,...b.inner,...a.inner);
    const lo=100+Math.round(stations[i-1]*50),hi=100+Math.round(stations[i]*50);code.push(lo,hi,hi,lo,hi,lo);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('roadExposure',new THREE.Uint16BufferAttribute(code,1));
  geometry.computeVertexNormals();return geometry;
}

// Use the same two planes per road section as slabGeometry. A dash starting in
// the middle of a curved grade must lie on the rendered slab, not on a fresh
// evaluation of the road profile at its endpoints.
function pavementRows(axis:typeof main[number]){
  const stations=[...new Set([0,...intervals(axis.length,axis.knots),axis.length])].sort((a,b)=>a-b);
  return stations.map(s=>{
    const a=axis.sample(s);
    return {s,w:a.width,left:section(a,-a.width,0),right:section(a,a.width,0)};
  });
}
const mainPavement=main.map(pavementRows);
const fremontPavement=pavementRows(fremont);
// The car follows its registered horizontal path. Its tire height comes
// from the actual triangle below that path, including between survey rows.
function fremontDeckHeight(s:number,x:number,z:number){
  let lo=0,hi=fremontPavement.length-1;
  while(hi-lo>1){
    const mid=(lo+hi)>>1;
    if(fremontPavement[mid].s<s)lo=mid;else hi=mid;
  }
  const a=fremontPavement[lo],b=fremontPavement[hi];
  const r=a.right,l=b.left;
  const dx=l[0]-r[0],dz=l[2]-r[2];
  const side=dx*(z-r[2])-dz*(x-r[0]);
  const first=dx*(a.left[2]-r[2])-dz*(a.left[0]-r[0]);
  const third=side*first>=0?a.left:b.right;
  const tx=third[0]-r[0],tz=third[2]-r[2],det=dx*tz-dz*tx;
  const u=((x-r[0])*tz-(z-r[2])*tx)/det,v=side/det;
  return r[1]+u*(l[1]-r[1])+v*(third[1]-r[1]);
}
export function fremontLandingDeckRows(){
  // Include the row preceding 620 m so paint crossing the boundary can clip
  // against the same two triangles as the constructed road.
  const first=fremontPavement.findIndex(row=>row.s>=620*metres)-1;
  return fremontPavement.slice(first).filter(row=>row.s<=deckEnd);
}

function pavementMarkings(rows:ReturnType<typeof pavementRows>){
  type UV=[number,number];
  return (from:number,to:number,center:(w:number)=>number,width:number)=>{
    const vertices:number[]=[],code:number[]=[];
    for(let j=1;j<rows.length;j++){
      const a=rows[j-1],b=rows[j];
      if(b.s<=from)continue;
      if(a.s>=to)break;
      const lo=(Math.max(a.s,from)-a.s)/(b.s-a.s),hi=(Math.min(b.s,to)-a.s)/(b.s-a.s);
      const point=(v:number,edge:number):UV=>{
        const w=lerp(a.w,b.w,v);return [.5+(center(w)+edge*width/2)/(2*w),v];
      };
      const quad=[point(lo,1),point(hi,1),point(hi,-1),point(lo,-1)];
      for(const first of [true,false]){
        const poly:UV[]=[];
        for(let i=0;i<4;i++){
          const p=quad[i],q=quad[(i+1)%4],d=p[0]+p[1]-1,e=q[0]+q[1]-1;
          if(first?d<=0:d>=0)poly.push(p);
          if(d*e<0)poly.push([lerp(p[0],q[0],d/(d-e)),lerp(p[1],q[1],d/(d-e))]);
        }
        const vertex=([u,v]:UV)=>{
          code.push(100+Math.round(lerp(a.s,b.s,v)*50));
          for(let k=0;k<3;k++){
            const value=first?a.left[k]+u*(a.right[k]-a.left[k])+v*(b.left[k]-a.left[k]):
              b.right[k]+(1-u)*(b.left[k]-b.right[k])+(1-v)*(a.right[k]-b.right[k]);
            vertices.push(value+(k===1?roadPaintLift:0));
          }
        };
        for(let i=1;i+1<poly.length;i++){vertex(poly[0]);vertex(poly[i]);vertex(poly[i+1]);}
      }
    }
    const g=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    g.setAttribute('roadExposure',new THREE.Uint16BufferAttribute(code,1));
    g.computeVertexNormals();g.userData.roadPaint='SoMa approaches';return g;
  };
}

export function approachPose(eastbound:boolean,distance:number,lane:number){
  const axis=main[eastbound?1:0],at=axis.sample(distance);
  const laneLimit=Math.max(0,Math.floor((at.lanes-1)/2));
  const laneAlignment=Math.abs(at.lanes%2-1)*.5;
  const offset=(THREE.MathUtils.clamp(lane,-laneLimit,laneLimit)+laneAlignment)*laneWidth;
  // Place the wheels on the two triangles supporting the lane paint. Both
  // edges of a cross-section share elevation, including at the curve apex.
  const rows=mainPavement[eastbound?1:0];
  let lo=0,hi=rows.length-1;
  while(hi-lo>1){
    const middle=(lo+hi)>>1;
    if(rows[middle].s<distance)lo=middle;else hi=middle;
  }
  const a=rows[lo],b=rows[hi],v=THREE.MathUtils.clamp((distance-a.s)/(b.s-a.s),0,1);
  const u=.5+offset/(2*lerp(a.w,b.w,v)),first=u+v<=1;
  const base=first?a.left:b.right,across=first?a.right:b.left,along=first?b.left:a.right;
  const acrossWeight=first?u:1-u,alongWeight=first?v:1-v;
  const x=base[0]+acrossWeight*(across[0]-base[0])+alongWeight*(along[0]-base[0]);
  const z=base[2]+acrossWeight*(across[2]-base[2])+alongWeight*(along[2]-base[2]);
  const pitch=Math.atan2(b.left[1]-a.left[1],b.s-a.s)*(eastbound?-1:1);
  return {x,y:lerp(a.left[1],b.left[1],v)-streetVehicleTreadHeight,z,heading:at.heading+(eastbound?Math.PI:0),pitch};
}
export const approachLengths=main.map(road=>road.length);

export function buildApproachRoad(mesh:ApproachMesh,root:THREE.Group,paint=streetVehicleMaterial()) {
  const group=new THREE.Group();
  group.name='Mapped I-80 west approach and SoMa ramps';
  root.add(group);
  const unit=new THREE.BoxGeometry(1,1,1);
  function box(name:string,w:number,h:number,d:number,color:string,x:number,y:number,z:number,heading=0){
    const m=mesh(unit,color,x,y,z,group);
    m.name=name;m.scale.set(w,h,d);m.rotation.y=heading;return m;
  }
  for(const [routeIndex,axis] of [...main,...ramps.map(r=>r.ramp)].entries()){
    const branch=routeIndex>1,westbound=routeIndex===0;
    // CanadaD, KartaView track 366261 frame 2052 (CC BY-SA 4.0): the
    // Fremont exit keeps the yellow stripe against the driver's left parapet.
    // https://kartaview.org/details/366261/2052/track-info
    const yellowEdge=westbound||axis===fremont?-1:1;
    const bridgeFoot=!branch,length=axis===fremont?deckEnd:axis.length;
    const marking=pavementMarkings(mainPavement[routeIndex]??(axis===fremont?fremontPavement:pavementRows(axis)));
    const right=(w:number)=>w,left=(w:number)=>-w;
    // Continuous extruded top and side surfaces, with joints between consecutive
    // spans placed in the darker concrete beam and a low cast parapet.
    for(let from=0;from<length;from+=12){
      const to=Math.min(from+12,length);
      const add=(geo:THREE.BufferGeometry,color:string)=>mesh(geo,color,0,0,0,group);
      if(axis===fremont&&from===0){
        add(fremontMouthGeometry(),roadPaint);
        add(slabGeometry(axis,gore.ramp,to,right,left,0,0),roadPaint);
      }else add(slabGeometry(axis,from,to,right,left,0,0),roadPaint);
      add(slabGeometry(axis,from,to,left,right,-.142,-.142),beamPaint);
      add(slabGeometry(axis,from,to,right,right,-.142,0),concrete);
      add(slabGeometry(axis,from,to,left,left,0,-.142),concrete);
      for(const side of [-1,1]){
        const inner=(w:number)=>side*(w-parapetWidth),outer=(w:number)=>side*w;
        let start=bridgeFoot&&from===0?.14:from;
        // Leave the physically common paved mouth open. Its outer barrier is
        // carried by the exit; the mainline and ramp inner rails start at the gore.
        if(axis===fremont&&side===-1)start=Math.max(start,gore.ramp);
        if(westbound&&side===1&&from<gore.main&&to>fremontFork){
          if(from<fremontFork){
            add(slabGeometry(axis,start,fremontFork,outer,outer,-.072,.103),concrete);
            add(slabGeometry(axis,start,fremontFork,inner,inner,.103,0),concrete);
            add(slabGeometry(axis,start,fremontFork,outer,inner,.103,.103),concrete);
            add(marking(from,fremontFork,w=>w-.059,.011),'#d8d8c3');
          }
          start=Math.max(start,gore.main);
        }
        const end=axis===fremont?Math.min(to,(side===-1?696.6:698.5)*metres):to;
        if(start>=end)continue;
        const cap=axis===fremont?fremontCapHeight:.103;
        // The surveyed ramp extrusion supplies the outer face below the asphalt.
        const bottom=axis===fremont?0:-.072;
        if(axis!==fremont)add(slabGeometry(axis,start,end,side>0?inner:outer,side>0?outer:inner,bottom,bottom),beamPaint);
        add(slabGeometry(axis,start,end,outer,outer,side>0?bottom:cap,side>0?cap:bottom),concrete);
        add(slabGeometry(axis,start,end,inner,inner,side>0?cap:0,side>0?0:cap),concrete);
        add(slabGeometry(axis,start,end,side>0?outer:inner,side>0?inner:outer,cap,cap),concrete);
        if(end<to){
          const at=axis.sample(end),a=section(at,inner(at.width),0),b=section(at,outer(at.width),0);
          const c=section(at,outer(at.width),fremontCapHeight(end)),d=section(at,inner(at.width),fremontCapHeight(end));
          const verts=side>0?[a,d,c,a,c,b]:[a,b,c,a,c,d];
          const g=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(verts.flat(),3));
          g.computeVertexNormals();add(g,concrete).name='Fremont parapet end';
        }
        const edge=(w:number)=>side*(w-.059);
        const paintEnd=axis===fremont?Math.min(end,630*metres):end;
        if(start<paintEnd)add(marking(start,paintEnd,edge,.011),side===yellowEdge?'#c4ab72':'#d8d8c3');
      }
    }
    const dividerEnd=axis===fremont?630*metres:length;
    for(let s=bridgeFoot?.115:1.4;s<length-.6&&s<dividerEnd;s+=.86){
      const p=axis.sample(s);
      if(axis===fremont&&s<gore.ramp)continue;
      const lanes=Math.round(p.lanes);
      for(let lane=1;lane<lanes;lane++){
        const x=(lane-lanes/2)*laneWidth;
        mesh(marking(s,Math.min(s+.25,dividerEnd),()=>x,.008),'#cbcbbb',0,0,0,group);
      }
    }
    // KartaView 366261/2052 shows an overhanging arm at the exit. Positions
    // and spacing are modeled along each parapet; do not place posts in forks.
    for(let s=approachLampStart;s<length-.35;s+=approachLampSpacing){
      if(westbound&&s>fremontFork-.35&&s<gore.main+.35)continue;
      if(branch&&Math.abs(s-ramps[routeIndex-2].joinDistance)<2.2)continue;
      const p=axis.sample(s),side=routeIndex===1?-1:1;
      const at=(offset:number)=>section(p,side*(p.width+offset),0);
      const [x,baseY,z]=at(-.014),[ax,,az]=at(-.105),[lx,,lz]=at(-.197);
      const lampBase=baseY+(axis===fremont?fremontCapHeight(s)-.103:0);
      box('Skyway light standard',.017,.62,.017,'#899899',x,lampBase+.395,z,p.heading);
      box('Skyway light arm',.017,.018,.19,'#a6b0ab',ax,lampBase+.695,az,p.heading);
      const lens=box('Skyway roadway lens',.060,.018,.047,'#b9bbe0',lx,lampBase+.684,lz,p.heading);
      lens.userData.signLight=[.82,.65,.44];
    }
    for(let s=branch?1.8:2.6;s<length-1.5;s+=branch?2.8:3.1){
      const p=axis.sample(s),ground=approachGround(p.x,p.z)-.06;
      if(p.y<ground+.46)continue;
      const runway=ramps[routeIndex-2];
      const closeToMain=branch&&Math.abs(s-runway.joinDistance)<1.9;
      if(closeToMain)continue;
      box('Concrete transverse cap',.19,.145,p.width*1.8,concrete,p.x,p.y-.166,p.z,p.heading);
      const feet=branch?[0]:[-.34,.34];
      for(const footprint of feet){
        const [x,,z]=section(p,p.width*footprint,0);
        const base=approachGround(x,z)-.10;
        const girder=p.y-.18,postH=girder-base;
        box('Pier foundation',.29,.14,.29,'#b0afa0',x,base+.043,z,p.heading);
        box('Concrete pier',.139,postH,.151,'#abae9f',x,(girder+base)/2,z,p.heading);
      }
    }
  }
  const matrix=new THREE.Object3D();
  const count=15,vehicleScale=.25;
  // approachPose interpolates inside these pavement triangles. Enclose all
  // their corners so lane changes, grades and route wraps share one bound.
  const roadBox=new THREE.Box3(),corner=new THREE.Vector3();
  for(const rows of mainPavement)for(const row of rows){
    for(const edge of [row.left,row.right])
      roadBox.expandByPoint(corner.set(edge[0],edge[1]-streetVehicleTreadHeight,edge[2]));
  }
  const roadSphere=roadBox.getBoundingSphere(new THREE.Sphere());
  const streams=Array.from({length:4},(_,body)=>{
    const car=createStreetVehicle(body,paint,true);
    const geometry=(car.children[0] as THREE.Mesh).geometry;
    const instances=new THREE.InstancedMesh(geometry,paint,count);
    instances.name='Skyway traffic';
    instances.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    instances.receiveShadow=true;
    geometry.computeBoundingSphere();
    const bodySphere=geometry.boundingSphere!;
    instances.boundingSphere=roadSphere.clone();
    instances.boundingSphere.radius+=vehicleScale*(bodySphere.center.length()+bodySphere.radius);
    group.add(instances);
    return instances;
  });
  matrix.scale.setScalar(vehicleScale);
  let requestedTime=0,appliedTime=NaN;
  function applyPoses(elapsed:number){
    if(elapsed===appliedTime)return;
    for(const [body,instances] of streams.entries()){
      for(let i=0;i<count;i++){
        const index=i*streams.length+body;
        const eastbound=(i+body)%2===1,roadIndex=eastbound?1:0;
        const road=main[roadIndex],speed=eastbound?1.21:-1.10;
        const lane=(Math.floor(index/2)%3)-1;
        const seed=(Math.floor(index/6)*16.73+lane*.91+(i%3)*2.73+body*3.01)%road.length;
        const s=THREE.MathUtils.euclideanModulo(seed-elapsed*speed,road.length);
        const pose=approachPose(eastbound,s,lane);
        matrix.position.set(pose.x,pose.y,pose.z);
        matrix.rotation.set(0,pose.heading,pose.pitch,'YXZ');matrix.updateMatrix();instances.setMatrixAt(i,matrix.matrix);
      }
      instances.instanceMatrix.needsUpdate=true;
    }
    appliedTime=elapsed;
  }
  const frustum=new THREE.Frustum(),clip=new THREE.Matrix4(),rayBounds=new THREE.Sphere();
  // The four identity-transform streams share this group's local road frame.
  const fleetBounds=roadSphere.clone();
  for(const stream of streams){
    fleetBounds.radius=Math.max(fleetBounds.radius,stream.boundingSphere!.radius);
    const raycast=stream.raycast;
    stream.raycast=function(ray,hits){
      if(requestedTime!==appliedTime){
        if(!ray.ray.intersectsSphere(rayBounds.copy(this.boundingSphere!).applyMatrix4(this.matrixWorld)))return;
        applyPoses(requestedTime);
      }
      raycast.call(this,ray,hits);
    };
  }
  const needsIndependentView=(stream:THREE.InstancedMesh)=>stream.castShadow||!stream.frustumCulled;
  function update(elapsed:number,camera?:THREE.Camera){
    requestedTime=elapsed;
    if(elapsed===appliedTime)return;
    if(camera&&!streams.some(needsIndependentView)){
      camera.updateWorldMatrix(true,false);group.updateWorldMatrix(true,false);
      clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(group.matrixWorld);
      frustum.setFromProjectionMatrix(clip,camera.coordinateSystem,camera.reversedDepth);
      if(!frustum.intersectsSphere(fleetBounds))return;
    }
    applyPoses(elapsed);
  }
  update(0);
  return update;
}
