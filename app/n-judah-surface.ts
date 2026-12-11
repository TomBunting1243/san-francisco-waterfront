import * as THREE from 'three';
import data from '../public/data/n-judah-surface.json' with {type:'json'};
import {bayReliefGround} from './bay-relief.ts';
import {streetcarTrack} from './streets.ts';

export const judahSurfacePaths:Readonly<Record<string,readonly (readonly number[])[]>> = data.paths;

/** Pinned model rail-head datum, valid on the added King Street tracks only. */
export function judahSurfaceRailTop(z:number){
  const grade=data.grade;
  if(z<=grade[0][0])return grade[0][1];
  let lo=0,hi=grade.length-1;
  if(z>=grade[hi][0])return grade[hi][1];
  while(hi-lo>1){
    const mid=(lo+hi)>>1;
    if(grade[mid][0]>z)hi=mid;else lo=mid;
  }
  const [a,y]=grade[lo],[b,v]=grade[hi];
  return y+(v-y)*(z-a)/(b-a);
}

type Point=[number,number,number];
class StripMesh {
  positions:number[]=[];
  indices:number[]=[];
  quad(a:Point,b:Point,c:Point,d:Point){
    const base=this.positions.length/3;
    this.positions.push(...a,...b,...c,...d);
    this.indices.push(base,base+1,base+2,base,base+2,base+3);
  }
  mesh(name:string,color:string){
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color,roughness:.86}));
    mesh.name=name;
    mesh.receiveShadow=true;
    mesh.castShadow=true;
    return mesh;
  }
}

// The registered plan rings are the union of both main lines and four mapped
// diagonals. Sweep them together so a switch heel has one receiving surface.
function pavement(rings:number[][][],head:boolean){
  const result=new StripMesh();
  const edges=rings.flatMap(ring=>ring.map(([x,z],i)=>{
    const [endX,endZ]=ring[(i+1)%ring.length];
    return {x,z,endZ,slope:(endX-x)/(endZ-z)};
  })).filter(edge=>edge.z!==edge.endZ);
  const cuts=[...new Set([...rings.flat().map(p=>p[1]),...data.grade.map(p=>p[0])])].sort((a,b)=>a-b);
  type Edge=typeof edges[number];
  type Band={l:Edge;r:Edge;start:number;end:number};
  const gradeBreaks=new Set(data.grade.map(p=>p[0]));
  const bands:Band[]=[];
  let previous=new Map<Edge,Band>();
  const xAt=(e:Edge,z:number)=>e.x+(z-e.z)*e.slope;
  for(let i=1;i<cuts.length;i++){
    const z=cuts[i-1],end=cuts[i],mid=(z+end)/2;
    const row=edges.filter(e=>mid>Math.min(e.z,e.endZ)&&mid<Math.max(e.z,e.endZ))
      .sort((a,b)=>xAt(a,mid)-xAt(b,mid));
    const current=new Map<Edge,Band>();
    for(let j=0;j<row.length;j+=2){
      const l=row[j],r=row[j+1],prior=previous.get(l);
      // A bend on the other track does not subdivide this surface.
      if(prior?.r===r&&!gradeBreaks.has(z)){
        prior.end=end;
        current.set(l,prior);
      }else{
        const band={l,r,start:z,end};
        bands.push(band);
        current.set(l,band);
      }
    }
    previous=current;
  }
  const foot=([x,top,z]:Point):Point=>[x,head?top-.009:bayReliefGround(x,z)-.005,z];
  for(const {l,r,start:z,end} of bands){
    const y=judahSurfaceRailTop(z)-(head?0:.0014),v=judahSurfaceRailTop(end)-(head?0:.0014);
    const a:Point=[xAt(l,z),y,z],b:Point=[xAt(l,end),v,end];
    const c:Point=[xAt(r,end),v,end],d:Point=[xAt(r,z),y,z];
    result.quad(a,b,c,d);
    result.quad(b,a,foot(a),foot(b));
    result.quad(d,c,foot(c),foot(d));
  }
  return result.mesh(head?'King Street running rails':'King Street embedded track slab',head?'#909991':'#a6a498');
}

function contactWire(){
  const result=new StripMesh(),up=new THREE.Vector3(0,1,0);
  for(const line of Object.values(data.paths)){
    const points:THREE.Vector3[]=[];
    function append(x:number,z:number){
      points.push(new THREE.Vector3(x,judahSurfaceRailTop(z)+streetcarTrack.wireRise,z));
    }
    append(...line[0] as [number,number]);
    for(let i=1;i<line.length;i++){
      const [a,b]=line[i-1],[x,z]=line[i];
      const cuts=data.grade.filter(([cut])=>cut>Math.min(b,z)&&cut<Math.max(b,z));
      if(z<b)cuts.reverse();
      for(const [cut] of cuts)append(a+(x-a)*(cut-b)/(z-b),cut);
      append(x,z);
    }
    let prev:Point[]=[];
    for(let i=0;i<points.length;i++){
      // Equal weight keeps the miter independent of grade sample density.
      const p=points[i],dir=new THREE.Vector3();
      if(i)dir.add(p.clone().sub(points[i-1]).normalize());
      if(i+1<points.length)dir.add(points[i+1].clone().sub(p).normalize());
      const rotation=new THREE.Quaternion().setFromUnitVectors(up,dir.normalize());
      const ring:Point[]=[];
      for(let j=0;j<5;j++){
        const angle=j*2*Math.PI/5;
        ring.push(new THREE.Vector3(Math.sin(angle)*.0012,0,Math.cos(angle)*.0012)
          .applyQuaternion(rotation).add(p).toArray());
      }
      if(i)for(let j=0;j<5;j++){
        const k=(j+1)%5;
        result.quad(prev[j],prev[k],ring[k],ring[j]);
      }
      prev=ring;
    }
  }
  return result.mesh('King Street contact wires','#53645e');
}

/** Add once beside the existing waterfront track batch. All coordinates are city-local. */
export function createNJudahSurface(){
  const group=new THREE.Group();
  group.name='N Judah King Street surface tracks';
  group.add(pavement(data.bedRings,false),pavement(data.headRings,true),contactWire());
  return group;
}

// The original outsideSurveyRoads uses level 0.054-topped boxes. One ends
// across the lower Fourth Street asphalt; another overlaps the 0.031 survey
// edge at Third. Return a local replacement for just those three box spans.
// The caller retains the original mesh material, lighting, placement and yaw.
export function kingCrossingRoadGeometry(a:number[],b:number[],width:number){
  const at=(p:number[],x:number,z:number)=>p[0]===x&&p[1]===z;
  const king=at(a,-100.169,-74.532)&&at(b,-100.743,-77.224);
  const third=(at(a,-99.088,-62)&&at(b,-98.989,-62.015))||
    (at(a,-98.989,-62.015)&&at(b,-98.266,-62.122));
  if(!king&&!third)return;
  const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const geo=new THREE.BoxGeometry(width,.028,length,1,1,Math.ceil(length/.09));
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++){
    const along=pos.getZ(i)+length/2;
    const blend=king?THREE.MathUtils.smoothstep(length-along,.32,2.3):
      THREE.MathUtils.smoothstep(a[0]+(b[0]-a[0])*along/length,-98.89,-98.266);
    const y=THREE.MathUtils.lerp(king?-.004:.031,.054,blend);
    pos.setY(i,pos.getY(i)+y-.054);
  }
  geo.computeVertexNormals();
  return geo;
}
