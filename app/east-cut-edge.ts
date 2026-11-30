import {BufferGeometry,Color,Mesh,CatmullRomCurve3,Float32BufferAttribute,Group,MathUtils,MeshStandardMaterial,ShapeUtils,Vector2,Vector3} from 'three';
import {FacadePanels,type FacadePoint} from './facade-panels.ts';
import {howardBealePlate,howardBealeRampBack} from './howard-beale-through.ts';
import type {createPeople} from './people.ts';

type SD=[number,number];
type P=[number,number,number]; // s, d, world elevation
const grade=.045;
function point(s:number,d:number,h=0):FacadePoint{
  const [x,z]=howardBealePlate(970+7*s,319+7*d);
  return [x,grade+.06*h,z];
}
// OCII permit A1-4 (p49), aligned to the 2025 Howard and Beale bays.
// The fence turns inward around the planted bed. The next frontage on
// each side is the glass-backed canopy, with a separate access aisle beyond.
const fromPlan=(x:number,y:number):SD=>[(889-y)/7.68+.65,(x-275)/7.68];
const fence:SD[]=[[275,730],[286,733],[286,826],[298,828],[310,832],[321,839],
  [330,847],[338,858],[343,869],[346,879],[347,889],[460,889]].map(([x,y])=>fromPlan(x,y));
const height=6*.3048,spacing=92.75*.0254;
export const eastCutPerimeterPanels:{a:SD;b:SD;bottom:number;top:number}[]=[];
for(let i=1;i<fence.length;i++)
  eastCutPerimeterPanels.push({a:fence[i-1],b:fence[i],bottom:.04,top:height});
const rear:SD[]=[[460,865],[446,864],[425,868],[405,872],[384,869],[365,862],
  [345,850],[330,835],[317,816],[315,798],[312,783],[305,760],[297,738]].map(([x,y])=>fromPlan(x,y));
const bed=[...fence,...rear];

// Coordinates come from the emitted rear edges of the existing surveyed
// curbs (3827191 / 3803448 / 3818110). Generic curb caps stand at .049;
// the detailed graded shoulder reaches .0451. Follow both without a step.
const edge:P[]=[
  [-2.62370,88,.049],[-2.24197,7.20184,.049],[-1.90430,6.72051,.0451],
  ...howardBealeRampBack.map(([s,d]):P=>[s,d,.0451]),
  [1.19109,-3.33289,.049],
  [5.87944,-3.34003,.049],[8.41221,-2.04179,.049],[9.70867,-1.80956,.049],
  [12.76368,-1.83074,.049],[15.78324,-1.84050,.049],[16.85759,-2.03007,.049],
  [18.92848,-3.11240,.049],[20.59074,-3.39744,.049],[20.59693,-3.54822,.049],
  [38.94099,-3.65638,.049],[38.94756,-3.36874,.049],[82.7,-3.27951,.049],
];
const ring:P[]=[],faces:number[][]=[];
function patch(points:P[]){
  const start=ring.length;
  ring.push(...points);
  for(const face of ShapeUtils.triangulateShape(points.map(([s,d])=>new Vector2(s,d)),[]))
    faces.push(face.map(i=>start+i));
}
function bealeInner(d:number):P{
  const s=MathUtils.lerp(0,-.35,MathUtils.clamp((d-6)/5,0,1));
  return [s,d,grade];
}
function howardInner(s:number):P{
  const station=Math.max(4.8,s);return [station,.2+.1*(station-4.8)/77.9,grade];
}
// Keep transverse grades local to each curb station, including where the
// original .049 generic cap changes to the .0451 back of the graded curb.
for(let i=1;i<=2;i++){
  const a=edge[i-1],b=edge[i];
  if(a[1]>11&&b[1]<11){
    const t=(11-b[1])/(a[1]-b[1]),mid:P=[MathUtils.lerp(b[0],a[0],t),11,MathUtils.lerp(b[2],a[2],t)];
    patch([a,mid,bealeInner(11),bealeInner(a[1])]);patch([mid,b,bealeInner(b[1]),bealeInner(11)]);
  }else patch([a,b,bealeInner(b[1]),bealeInner(a[1])]);
}
patch([...edge.slice(2,18),howardInner(4.8),[1.2,3.2,grade],[0,6,grade],bealeInner(edge[2][1])]);
for(let i=18;i<edge.length;i++){
  const a=edge[i-1],b=edge[i];patch([a,b,howardInner(b[0]),howardInner(a[0])]);
}
// Two sub-metre gaps between the municipal renderer's rounded clip caps
// and its last detailed curb sections. Keep the ramp lip's actual height.
patch([edge[1],[-2.27742,7.21326,.049],[-2.32938,7.22219,.049],[-2.36486,7.23361,.049],
  [-2.41681,7.24251,.049],[-2.56506,7.21981,.049],[-2.61197,7.19577,.049],[-2.64241,7.17426,.049],
  [-2.42101,6.71919,.040644],[-2.23765,6.71964,.040644],edge[2]]);
patch([edge[16],[.73330,-3.37407,.034335],[.71956,-3.55681,.034335],[1.22252,-3.64841,.049],
  [1.23142,-3.59646,.049],[1.24036,-3.54450,.049],[1.21767,-3.39625,.049],
  [1.19361,-3.34935,.049],edge[17]]);
function ground(s:number,d:number){
  for(const [i,j,k] of faces){
    const [a,b,y]=ring[i],[c,e,h]=ring[j],[f,g,z]=ring[k];
    const det=(c-a)*(g-b)-(f-a)*(e-b),u=((s-a)*(g-b)-(d-b)*(f-a))/det,v=((c-a)*(d-b)-(e-b)*(s-a))/det;
    if(u>=-1e-7&&v>=-1e-7&&u+v<=1.0000001)return y+u*(h-y)+v*(z-y);
  }
  return grade;
}
const paint=new MeshStandardMaterial({vertexColors:true,roughness:.90});
export const eastCutEdgeName='The Crossing · Howard and Beale public footway';
// The four crown centers separate independently above 16 m in the 2023
// USGS returns. Each tier records the 83rd percentile radius on both street
// axes in its height band. Tree species and stem diameter are unconfirmed.
const crowns=[
  {s:11.5,d:2,top:18.3,last:18.1,widths:[[2.3,2],[2.5,2.5],[2.6,1.8],[3,1.8],[1.7,1.6],[1.5,1.7]]},
  {s:18.1,d:2.2,top:19.9,last:18.3,widths:[[2.7,2.3],[2.7,2.8],[2.7,2.4],[2.7,2.3],[2.6,1.8],[1.9,1.4]]},
  {s:2.3,d:12.8,top:20.5,last:19.5,widths:[[2,2.7],[2.3,2.4],[2.5,2.1],[2.2,2.7],[2.1,2.9],[1.7,2]]},
  {s:1.9,d:18.8,top:20.6,last:19.4,widths:[[2.2,2.5],[3.1,2.4],[3.1,2.5],[2.6,2.2],[2.2,1.6],[1.2,1.4]]},
];
// Use indexed vertices across the measured sections so position, pigment
// and normals interpolate continuously through the six lidar height bands.
function crownMesh(tree:typeof crowns[number],id:number){
  const {s,d,top,last,widths}=tree,xyz:number[]=[],rgb:number[]=[],indices:number[]=[];
  const heights=[2.25,4,7,10,13,16,last,top],profile=[[0,0],...widths,[0,0]];
  const shade=new Color('#516b50'),sun=new Color('#829267'),pigment=new Color();
  function radius(h:number){
    const i=MathUtils.clamp(heights.findIndex(y=>y>=h),1,heights.length-1);
    const t=MathUtils.clamp((h-heights[i-1])/(heights[i]-heights[i-1]),0,1);
    return [0,1].map(k=>MathUtils.lerp(profile[i-1][k],profile[i][k],t));
  }
  function vertex(x:number,z:number,h:number){
    const i=xyz.length/3;xyz.push(...point(s+x,d+z,h));
    // The broadleaf palette varies with exposure and overlapping sprays.
    // The shared canopy shader supplies smaller leaf texture and rim gaps.
    const value=.25+.34*h/top+.13*Math.sin(.94*x+.41*z+.28*h+id)+.075*Math.cos(.81*h-.54*z);
    pigment.copy(shade).lerp(sun,value);rgb.push(pigment.r,pigment.g,pigment.b);return i;
  }
  function join(lower:number[],upper:number[]){
    for(let k=0;k<lower.length;k++){
      const j=(k+1)%lower.length;
      indices.push(lower[k],upper[k],upper[j],lower[k],upper[j],lower[j]);
    }
  }
  const count=18,bands=12,base=vertex(0,0,2.22);let previous:number[]=[];
  for(let j=0;j<bands;j++){
    const ring:number[]=[];
    for(let k=0;k<count;k++){
      const a=k*2*Math.PI/count+.105*Math.sin(j*.91+id);
      const t=(j+.60)/(bands+.22);
      const h=2.25+(top-2.25)*t+.42*Math.sin(k*1.7+j*1.1+id)*Math.sin(t*Math.PI);
      const [rx,rz]=radius(h);
      const shape=.88+.077*Math.sin(3*a+.33*h)+.07*Math.cos(5*a-.47*h+id)+.045*Math.sin(7*a+.65*h);
      ring.push(vertex(rx*shape*Math.cos(a),rz*shape*Math.sin(a),h));
    }
    if(j===0)for(let k=0;k<count;k++)indices.push(base,ring[k],ring[(k+1)%count]);
    else join(previous,ring);
    previous=ring;
  }
  const peak=vertex(0,0,top);
  for(let k=0;k<count;k++)indices.push(previous[k],peak,previous[(k+1)%count]);

  // Short oval sprays follow a loose spiral, tucked into the outside of
  // the crown. Their taper separates a few leaf tips against the sky.
  for(let k=0;k<10;k++){
    const a=k*2.39996+id*.87,h=3.75+(top-5.2)*(k+.35)/10;
    const [rx,rz]=radius(h),dx=Math.cos(a),dz=Math.sin(a);
    const length=1.12+.27*Math.sin(k*1.76),breadth=.35+.09*Math.cos(k);
    const foot=vertex(.69*rx*dx,.69*rz*dz,h-length);
    let ring:number[]=[];
    for(let j=0;j<2;j++){
      const rows:number[]=[],r=j?.99:.75;
      for(let n=0;n<6;n++){
        const t=n*Math.PI/3+.17*k+.14*j;
        const radial=(j?.94:.82)+.16*Math.cos(t)*r,side=breadth*Math.sin(t)*r;
        rows.push(vertex(rx*dx*radial-dz*side,rz*dz*radial+dx*side,h+length*(j?.26:-.38)+.13*Math.cos(2*t+a)));
      }
      if(j===0)for(let n=0;n<6;n++)indices.push(foot,rows[n],rows[(n+1)%6]);
      else join(ring,rows);
      ring=rows;
    }
    const tip=vertex(rx*dx*1.04,rz*dz*1.04,h+length);
    for(let n=0;n<6;n++)indices.push(ring[n],tip,ring[(n+1)%6]);
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new Float32BufferAttribute(rgb,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  return new Mesh(geometry,paint);
}
function addMeasuredTrees(root:Group){
  crowns.forEach((tree,id)=>{
    const {s,d}=tree,wood=new FacadePanels(),anchor={};
    const at=(x:number,z:number,h:number)=>point(s+x,d+z,h);
    // The center stem is seated on the actual soil face.
    for(let k=0;k<7;k++){
      const a=k*2*Math.PI/7,b=(k+1)*2*Math.PI/7;
      wood.quad(at(.19*Math.cos(a),.19*Math.sin(a),.038),at(.08*Math.cos(a),.08*Math.sin(a),8),
        at(.08*Math.cos(b),.08*Math.sin(b),8),at(.19*Math.cos(b),.19*Math.sin(b),.038),'#776e5d');
    }
    for(const [mesh,isCrown] of [[wood.mesh(paint),false],[crownMesh(tree,id),true]] as const){
      mesh.userData.waterfrontPlant='tree';mesh.userData.plantAnchor=anchor;
      mesh.geometry.userData.paintVertices=true;mesh.geometry.userData.plantCrown=isCrown;
      mesh.name='The Crossing · surveyed '+(isCrown?'crown ':'stem ')+(id+1);root.add(mesh);
    }
  });
}
export function addEastCutEdge(root:Group){
  const walk=new FacadePanels(),garden=new FacadePanels();
  const vertex=([s,d,y]:P):FacadePoint=>{const [x,,z]=point(s,d);return [x,y,z];};
  for(const [i,j,k] of faces)walk.triangle(vertex(ring[i]),vertex(ring[k]),vertex(ring[j]),'#c4c1b6');
  // The generic curb polygons have only upper faces. Close their exposed
  // roadward edges from the existing asphalt to the actual cap vertices.
  const howardFront:P[]=[[.71956,-3.55681,.034335],[1.22252,-3.64841,.049],[5.32536,-3.79578,.049],
    [6.55338,-3.55720,.049],[8.03411,-2.65606,.049],[9.12163,-2.27036,.049],
    [12.82419,-2.22612,.049],[16.41261,-2.31739,.049],[18.78371,-3.48863,.049],
    [20.31670,-3.81032,.049],[82.7,-3.68494,.049]];
  const bealeFront:P[]=[[-3.02427,88,.049],[-2.64241,7.17426,.049],[-2.42101,6.71919,.040644]];
  for(const road of [howardFront,bealeFront])for(let i=1;i<road.length;i++){
    const a=road[i-1],b=road[i];
    walk.quad(vertex([a[0],a[1],.031]),vertex(a),vertex(b),vertex([b[0],b[1],.031]),'#a7a494');
  }
  function triangle(a:SD,b:SD,c:SD,h:number,color:string){
    garden.triangle(point(...a,h),point(...c,h),point(...b,h),color);
  }
  for(const [i,j,k] of ShapeUtils.triangulateShape(bed.map(([s,d])=>new Vector2(s,d)),[]))
    triangle(bed[i],bed[j],bed[k],.038,'#665e4c');
  for(let i=0;i<bed.length;i++){
    const a=bed[i],b=bed[(i+1)%bed.length];
    const p=point(...a),q=point(...b),r=point(...b,.038),t=point(...a,.038);
    garden.quad(p,q,r,t,'#777465');garden.quad(q,p,t,r,'#777465');
  }
  // The permit mesh module is shared by the sports draw. Its physical
  // posts and bases use the opaque city batch. Place posts at panel pitch
  // along the arc, not at every short facet used to approximate its shape.
  const distances=[0];
  for(let i=1;i<fence.length;i++)distances.push(distances[i-1]+Math.hypot(fence[i][0]-fence[i-1][0],fence[i][1]-fence[i-1][1]));
  for(const [start,end] of [[0,1],[1,2],[2,10],[10,11]]){
    const length=distances[end]-distances[start],n=Math.max(1,Math.round(length/spacing));
    for(let j=start===0?0:1;j<=n;j++){
      const station=distances[start]+length*j/n;
      let k=start+1;while(k<end&&distances[k]<station)k++;
      const f=(station-distances[k-1])/(distances[k]-distances[k-1]),a=fence[k-1],b=fence[k];
      const s=MathUtils.lerp(a[0],b[0],f),d=MathUtils.lerp(a[1],b[1],f);
      const r=.029,base:SD[]=[[s-r,d-r],[s+r,d-r],[s+r,d+r],[s-r,d+r]];
      for(let m=0;m<4;m++){
        const p=base[m],q=base[(m+1)%4];
        garden.quad(point(...p),point(...p,height+.018),point(...q,height+.018),point(...q),'#423f38');
      }
      garden.quad(point(...base[3],height+.018),point(...base[2],height+.018),point(...base[1],height+.018),point(...base[0],height+.018),'#555449');
    }
  }
  // Low clumps stay within the planted outline beneath the surveyed crowns.
  for(let i=0;i<83;i++){
    const s=.95+20*(i*.61803398875%1),d=.32+23.5*(i*.754877666%1);
    let inside=false,nearest=Infinity;
    for(let j=0;j<bed.length;j++){
      const [x,z]=bed[j],[y,w]=bed[(j+1)%bed.length],dx=y-x,dz=w-z;
      const f=MathUtils.clamp(((s-x)*dx+(d-z)*dz)/(dx*dx+dz*dz),0,1);
      nearest=Math.min(nearest,Math.hypot(s-x-f*dx,d-z-f*dz));
      if((z>d)!==(w>d)&&s<x+(d-z)*dx/dz)inside=!inside;
    }
    if(!inside||nearest<.18)continue;
    const reach=Math.min(nearest-.04,.46),peak=.26+.18*(i%5)/4;
    for(let j=0;j<9;j++){
      const t=j*2.39996+i,dx=Math.cos(t),dz=Math.sin(t);
      const tip=point(s+dx*reach,d+dz*reach,.09),left=point(s-dz*.10+dx*.1,d+dx*.10+dz*.1,peak);
      const right=point(s+dz*.10+dx*.1,d-dx*.10+dz*.1,peak);
      const color=['#6e7858','#626f4e','#87906c'][j%3];
      garden.triangle(left,tip,right,color);garden.triangle(point(s,d,.04),left,right,color);
    }
  }
  const paving=walk.mesh(paint);paving.name=eastCutEdgeName;
  paving.geometry.setAttribute('roadExposure',new Float32BufferAttribute(new Float32Array(walk.positions.length/3).fill(1),1));
  const trim=garden.mesh(paint);trim.name='The Crossing · planted corner and fence posts';
  trim.geometry.userData.paintVertices=paving.geometry.userData.paintVertices=true;
  root.add(paving,trim);addMeasuredTrees(root);
}

const beale:SD=[-1.06,27],look:SD=[6.55,4.85],howard:SD=[28,-1.38];
function route(q:SD[]){
  const curve=new CatmullRomCurve3(q.map(([s,d])=>new Vector3(s,0,d)));
  curve.arcLengthDivisions=460;
  const length=curve.getLength(),pace=1.17,ramp=.70;
  return {curve,length,pace,ramp,time:length/pace+ramp};
}
const toward=route([beale,[-1.16,17.4],[-1.02,11.4],[-.62,9.15],[.80,7.2],[3.34,5.13],look]);
const onward=route([look,[6.96,3.38],[7.42,1.20],[8.72,-.15],[10.51,-.50],[15.53,-.56],[22,-1.36],howard]);
const home=route([howard,[19.4,-1.34],[13.1,-.87],[8.3,-.26],[5.1,1.64],[2.75,3.38],
  [.26,6.78],[-1.18,12.63],[-1.37,20.68],beale]);
const dwell=8,wait=9,rest=10,period=toward.time+dwell+onward.time+wait+home.time+rest;
const tangent=new Vector3(),travel=new Vector3();
function heading(ds:number,dd:number){
  return Math.atan2(.0084728164*ds+.001296584*dd,.0012973094*ds-.0084729829*dd);
}
function direction(r:ReturnType<typeof route>,at:number){
  r.curve.getTangentAt(at,tangent);return heading(tangent.x,tangent.z);
}
function pose(s:number,d:number,bearing:number,standing:boolean){
  const [x,,z]=point(s,d);
  return {x,y:ground(s,d),z,heading:bearing,standing};
}
function walk(r:ReturnType<typeof route>,t:number){
  const remain=r.time-t,dist=t<r.ramp?r.pace*t*t/(2*r.ramp):
    remain<r.ramp?r.length-r.pace*remain*remain/(2*r.ramp):r.pace*(t-r.ramp/2);
  const u=MathUtils.clamp(dist/r.length,0,1);r.curve.getPointAt(u,travel);
  return pose(travel.x,travel.z,direction(r,u),false);
}
function turn(a:number,b:number,t:number){
  return a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*MathUtils.smoothstep(t,0,1);
}
const facing=heading(4,4.8);
export function eastCutEdgeVisitorPose(seconds:number){
  let t=MathUtils.euclideanModulo(seconds-272+toward.time,period);
  if(t<toward.time)return walk(toward,t);
  t-=toward.time;
  if(t<dwell)return pose(...look,t<1.1?turn(direction(toward,1),facing,t/1.1):
    turn(facing,direction(onward,0),(t-dwell+1.1)/1.1),true);
  t-=dwell;
  if(t<onward.time)return walk(onward,t);
  t-=onward.time;
  if(t<wait)return pose(...howard,turn(direction(onward,1),direction(home,0),(t-wait+1.2)/1.2),true);
  t-=wait;
  if(t<home.time)return walk(home,t);
  return pose(...beale,turn(direction(home,1),direction(toward,0),(t-home.time-rest+1.2)/1.2),true);
}
const [anchorX,,anchorZ]=point(...look);
export function updateEastCutEdgeVisitor(people:ReturnType<typeof createPeople>,slot:number,
  seconds:number,hour:number,viewerX:number,viewerZ:number,hovered:number){
  if(hour<7||hour>=20||(viewerX-anchorX)**2+(viewerZ-anchorZ)**2>14**2){
    if(!people.isHidden(slot))people.hide(slot);return;
  }
  const p=eastCutEdgeVisitorPose(seconds);
  people.update(slot,p.x,p.z,seconds,1,p.y,hovered===slot?1:0,p.standing,p.heading,
    p.standing?undefined:dt=>eastCutEdgeVisitorPose(seconds+dt));
}
