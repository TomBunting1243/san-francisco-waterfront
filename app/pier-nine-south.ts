import * as THREE from 'three';
import {FacadePanels,type FacadePoint} from './facade-panels.ts';
import {setPackedNormals} from './packed-normals.ts';

type AddMesh=(g:THREE.BufferGeometry,c:string,x:number,y:number,z:number,parent?:THREE.Object3D)=>THREE.Mesh;
type Interval=readonly [number,number];
type Plan=readonly [number,number];

// USGS B23 stations are perpendicular to the mapped street face, in metres.
// End in solid wall between the last complete Welsh clerestory sash and the next.
const metres=.06,walk=.054,lastStation=60.65;
const streetLength=Math.hypot(2.926,.062),ux=2.926/streetLength,uz=.062/streetLength;
const ring:Plan[]=[[36.615,-1.441],[36.638,-.815],[36.903,-.190],[36.897,.078],[36.718,13.823]];
const stations=ring.map(([x,z])=>((z+1.441)*ux-(x-36.615)*uz)/metres);
const normals=ring.slice(1).map(([x,z],i)=>new THREE.Vector2(ring[i][1]-z,x-ring[i][0]).normalize());
// Bisectors keep each stepped plaster face closed across the two changes of
// direction. At the street corner the return stops in the plane of the front.
const corners=ring.map((_,i)=>{
  if(i===0){const edge=new THREE.Vector2(-ux,-uz);return edge.divideScalar(edge.dot(normals[0]));}
  if(i===normals.length)return normals[i-1];
  const n=normals[i-1].clone().add(normals[i]);return n.divideScalar(n.dot(normals[i]));
});
function point(t:number,h:number,depth:number):FacadePoint{
  const i=t<=stations[1]?0:t<=stations[2]?1:t<=stations[3]?2:3;
  const f=(t-stations[i])/(stations[i+1]-stations[i]);
  const x=THREE.MathUtils.lerp(ring[i][0],ring[i+1][0],f),z=THREE.MathUtils.lerp(ring[i][1],ring[i+1][1],f);
  return [x+depth*metres*THREE.MathUtils.lerp(corners[i].x,corners[i+1].x,f),walk+h*metres,
    z+depth*metres*THREE.MathUtils.lerp(corners[i].y,corners[i+1].y,f)];
}
export const pierNineSouthEndZ=point(lastStation,0,0)[2];

// Welsh, 27 Nov 2024, from the Klamath. The three low-return strips in B23
// constrain door stations; the sash intervals are a photographic fit.
const doors:Interval[]=[[25.83,30.77],[39.28,44.08],[52.61,57.52]];
const clerestory:Interval[]=[[22.66,24.24],[25.20,26.90],[27.43,28.96],[29.66,31.17],[31.84,33.50],[34,35.62],
  [36.38,37.83],[38.59,40.30],[40.85,42.44],[43.05,44.70],[45.42,46.98],[47.57,49.23],[49.85,51.47],
  [52.06,53.64],[54.30,55.93],[56.50,58.10],[58.79,60.34]];

export function addPierNineSouth(root:THREE.Group,mesh:AddMesh):void{
  const panels=new FacadePanels(),plaster=.20,glazing=.028;
  const white='#dfdccd',cream='#d5c5a7',concrete='#d8c9ac',trim='#c8c3af',glass='#48585a',iron='#626966';
  function strip(a:number,b:number,low:number,d0:number,high:number,d1:number,ink:string){
    let start=a;
    for(const end of [...stations.filter(t=>t>a&&t<b),b]){
      panels.quad(point(start,low,d0),point(end,low,d0),point(end,high,d1),point(start,high,d1),ink);
      start=end;
    }
  }
  const face=(a:number,b:number,low:number,high:number,d:number,ink:string)=>strip(a,b,low,d,high,d,ink);
  function jamb(t:number,low:number,high:number,d0:number,d1:number,ink:string){
    panels.quad(point(t,low,d0),point(t,low,d1),point(t,high,d1),point(t,high,d0),ink);
  }
  // A continuous masonry row with real heads, sills and jambs. Glazing is
  // opaque pigment; no pane instances or occupancy lights are generated.
  function row(a:number,b:number,lo:number,hi:number,spans:Interval[],wall:string,pane:string,
    verticals:number[],horizontals:number[],frame:string){
    let left=a;
    for(const [l,r] of spans){
      face(left,l,lo,hi,plaster,wall);
      face(l,r,lo,hi,glazing,pane);
      strip(l,r,lo,plaster,lo,glazing,trim);strip(l,r,hi,glazing,hi,plaster,trim);
      jamb(l,lo,hi,plaster,glazing,trim);jamb(r,lo,hi,glazing,plaster,trim);
      for(const u of verticals){const t=l+(r-l)*u;face(t-.024,t+.024,lo,hi,.057,frame);}
      for(const f of horizontals){const y=lo+(hi-lo)*f;face(l,r,y-.030,y+.030,.065,frame);}
      left=r;
    }
    face(left,b,lo,hi,plaster,wall);
  }
  // Tops bridge back to the existing core. Close the inner parapet and each
  // stepped end above the .48 scene-unit common shell.
  function coping(a:number,b:number,h:number,d:number,ink:string){
    const foot=h-.18,back=-.30;
    strip(a,b,foot,plaster,foot,d,ink);
    face(a,b,foot,h,d,ink);strip(a,b,h,d,h,back,ink);
    face(a,b,h,(.48-walk)/metres,back,ink);
    jamb(a,(.48-walk)/metres,h,back,d,ink);
    jamb(b,(.48-walk)/metres,h,d,back,ink);
  }
  const whiteEnd=stations[1],tanEnd=22.15;
  const whiteLights:Interval[]=[[2.05,3.57],[5.21,7.51]];
  face(0,whiteEnd,0,.92,plaster,white);
  row(0,whiteEnd,.92,4.72,whiteLights,white,glass,[.5],[.50,.76],trim);
  face(0,whiteEnd,4.72,5.18,plaster,white);
  row(0,whiteEnd,5.18,6.24,whiteLights,white,'#778481',[.33,.67],[],trim);
  face(0,whiteEnd,6.24,7.77,plaster,white);
  for(const [a,b] of [[0,1.18],[8.42,whiteEnd]]){
    for(const y of [1.24,2.08,2.92,3.76,4.6,5.44,6.28])face(a,b,y,y+.045,.217,'#b9b7a9');
  }
  coping(0,whiteEnd,7.95,.38,white);

  const lower:Interval[]=[[11.01,12.54],[13.18,14.79]];
  const upper:Interval[]=[[10.99,12.32],[13.34,14.68],[15.99,17.37],[18.49,20.81]];
  face(whiteEnd,tanEnd,0,.60,plaster,cream);
  row(whiteEnd,tanEnd,.60,1.79,lower,cream,'#82908a',[.25,.5,.75],[.5],iron);
  face(whiteEnd,tanEnd,1.79,2.90,plaster,cream);
  row(whiteEnd,tanEnd,2.90,5.74,upper,cream,glass,[],[.63],iron);
  face(19.62,19.68,2.90,5.74,.057,iron);
  face(whiteEnd,tanEnd,5.74,7.39,plaster,cream);

  face(tanEnd,lastStation,0,.08,plaster,concrete);
  row(tanEnd,lastStation,.08,4.86,doors,concrete,'#3c4747',[.25,.5,.75],[.32,.64,.88],iron);
  face(tanEnd,lastStation,4.86,5.28,plaster,concrete);
  row(tanEnd,lastStation,5.28,6.40,clerestory,concrete,glass,[.25,.50,.75],[.52],iron);
  face(tanEnd,lastStation,6.40,7.39,plaster,concrete);
  // Horizontal forming joints remain on the solid concrete between doors.
  let start=tanEnd;
  for(const [end,next] of [...doors,[lastStation,lastStation]]){
    for(const y of [1.37,3.24])face(start,end,y,y+.025,.207,'#c7b89d');
    start=next;
  }
  coping(whiteEnd,lastStation,7.57,.24,concrete);
  jamb(lastStation,0,7.39,plaster,0,concrete);

  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(panels.positions,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(panels.colors,3));
  g.setIndex(panels.indices);setPackedNormals(g);g.userData.paintVertices=true;
  mesh(g,'#ffffff',0,0,0,root).name='Pier 9 south bulkhead return and three shed openings';
}
