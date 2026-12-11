import * as THREE from 'three';
import type {Paint} from './waterfront-trees.ts';
import {setPackedNormals} from './packed-normals.ts';

type Point=THREE.Vector3;
const tau=Math.PI*2;
const bole=['#776b53','#958365','#b7ad90','#c9c4a3','#d6caaa'].map(c=>new THREE.Color(c));
const woodTones=['#7a705d','#97876b','#b2a389'].map(c=>new THREE.Color(c));
const unit=(a:number)=>new THREE.Vector3(Math.cos(a),0,Math.sin(a));
const between=(from:Point,to:Point,t:number)=>from.clone().lerp(to,t);
function randomFor(id:number){
  let state=id>>>0;
  return ()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
}

// The 2023 returns locate the sprays, not individual limbs or leaves. Keep
// the same branching in winter and summer. Tree habit and flaking bark:
// https://plants.ces.ncsu.edu/plants/platanus-x-acerifolia/
export class PlaneStem {
  readonly radius:number;
  private fork=new THREE.Vector3();
  private leader=new THREE.Vector3();
  private geometry?:THREE.BufferGeometry;
  private readonly sides=12;
  private readonly rings=16;
  constructor(radius:number){this.radius=radius;}

  // One continuous mesh from the root collar through the first division.
  // An irregular band of pale flecks follows the lean, with darker feet.
  paint(wood:Paint,fork:Point,leader:Point,id:number){
    this.fork.copy(fork);this.leader.copy(leader);
    const random=randomFor(id),n=this.sides;
    let last=Array.from({length:n},()=>Math.floor(random()*bole.length));
    for(let j=0;j<this.rings;j++){
      const colors:number[]=[];
      for(let k=0;k<n;k++){
        const patch=random()<.42?last[(k+(j%3===0?1:0))%n]:Math.floor(random()*bole.length);
        colors.push(patch);
        const color=bole[patch].clone().multiplyScalar(j===0?.55:j<3?.82:.95+random()*.10);
        const b=wood.vertex(fork,color);
        if(j){
          const next=k+1===n?b+1-n:b+1;
          wood.quad(b-n,next-n,next,b);
        }
      }
      last=colors;
    }
    const cap=wood.vertex(leader,bole[1]);
    for(let k=0;k<n;k++)wood.indices.push(cap,cap-n+k,cap-n+(k+1)%n);
  }
  attach(geometry:THREE.BufferGeometry){
    this.geometry=geometry;this.fit(1,1);
  }
  fit(horizontal:number,vertical:number){
    const g=this.geometry;
    if(!g)return;
    const pos=g.getAttribute('position'),top=this.fork.y;
    const breast=4.5*.3048*.06/vertical;
    for(let j=0;j<this.rings;j++){
      const u=j/6,t=(j-6)/6,v=(j-12)/3;
      const y=j<=6?breast*u**1.35:j<=12?breast+(top-breast)*t:top+(this.leader.y-top)*v;
      const axis=j<=12?this.fork.clone().multiplyScalar(y/top):between(this.fork,this.leader,v);
      const width=j<6?1+.08*(1-u)+.52*(1-u)**5:j<=12?1-.18*t:.82-.58*v;
      for(let k=0;k<this.sides;k++){
        const a=tau*k/this.sides+.16+.11*Math.sin(j*.8);
        const flare=j<3?.29*(1-j/3)*Math.sin(a*5):0;
        const r=this.radius*(width+flare)/horizontal;
        const stagger=j===0||j===6||j>=12?0:.0022*Math.sin(3*a+j);
        pos.setXYZ(j*this.sides+k,axis.x+r*Math.cos(a),y+stagger,axis.z-r*Math.sin(a));
      }
    }
    setPackedNormals(g);
    if(g.boundingBox)g.computeBoundingBox();
    if(g.boundingSphere)g.computeBoundingSphere();
  }
}

// Transport a single ring along each bough. Independent open cylinders
// exposed bright wedges of sky where a limb changed direction. A shared
// elbow and short conical ends also keep forks closed under magnification.
function bough(wood:Paint,path:Point[],widths:number[],sides:number,r:number,random:()=>number){
  const first=wood.xyz.length/3,last=path.length-1;
  const axes=path.slice(1).map((p,i)=>p.clone().sub(path[i]).normalize());
  const u=new THREE.Vector3(0,0,1);
  if(Math.abs(axes[0].z)>.9)u.set(1,0,0);
  u.cross(axes[0]).normalize();
  const rotation=new THREE.Quaternion();
  let previous=axes[0];
  for(const [j,pt] of path.entries()){
    const axis=j===0?axes[0]:j===last?axes[j-1]:axes[j-1].clone().add(axes[j]).normalize();
    u.applyQuaternion(rotation.setFromUnitVectors(previous,axis));
    const v=axis.clone().cross(u),radius=widths[j]*r;
    for(let k=0;k<sides;k++){
      const a=tau*k/sides+.16;
      const pos=pt.clone().addScaledVector(u,Math.cos(a)*radius).addScaledVector(v,Math.sin(a)*radius);
      wood.vertex(pos,woodTones[Math.floor(random()*woodTones.length)]);
      if(j){
        const lo=first+(j-1)*sides+k,next=first+(j-1)*sides+(k+1)%sides;
        wood.quad(lo,next,next+sides,lo+sides);
      }
    }
    previous=axis;
  }
  const base=wood.vertex(path[0].clone().addScaledVector(axes[0],-.56*r*widths[0]),woodTones[0]);
  const tip=wood.vertex(path[last].clone().addScaledVector(axes[last-1],.7*r*widths[last]),woodTones[1]);
  for(let k=0;k<sides;k++){
    const next=(k+1)%sides;
    wood.indices.push(base,first+next,first+k,tip,base-sides+k,base-sides+next);
  }
}

// A fan of smaller overlapping lobes follows each branch end. Fold the rim
// down on its shaded side and break the silhouette with short leaf sprays.
function leaves(crown:Paint,stem:Point,tip:Point,r:number,phase:number,tones:THREE.Color[],random:()=>number){
  const mid=between(stem,tip,.76);
  const n=10,high=mid.clone(),low=mid.clone();
  high.addScaledVector(unit(phase),r*.28);
  low.addScaledVector(unit(phase),-r*.21);
  high.y+=r*.77;low.y-=r*.55;
  const tint=(t:number)=>t<.5?tones[0].clone().lerp(tones[1],t*2):tones[1].clone().lerp(tones[2],t*2-1);
  const first=crown.vertex(high,tint(.80+.16*random()));
  const bottom=crown.vertex(low,tint(.20+.13*random()));
  const rim:Point[]=[];
  for(let k=0;k<n;k++){
    const a=phase+tau*k/n,ray=unit(a);
    const edge=mid.clone().addScaledVector(ray,r*(k%2===0?.9+random()*.36:.72+random()*.24));
    edge.y+=r*(.34*Math.sin(a*2-phase)+.27*(random()-.5));
    rim.push(edge);
    crown.vertex(edge,tint(.29+.38*random()));
  }
  for(let k=0;k<n;k++){
    const a=bottom+1+k,b=bottom+1+(k+1)%n;
    crown.indices.push(first,b,a,bottom,a,b);
    if(k%3!==1)continue;
    const ray=unit(phase+tau*k/n),side=new THREE.Vector3(-ray.z,0,ray.x);
    const start=rim[k],l=r*(.18+.18*random());
    // Independent windings let the two sides retain opposite normals.
    const back=crown.vertex(start,tint(.23));
    let previous=-1;
    for(const [m,w] of [[.28,-.51],[.65,-.54],[.62,-.24],[1,.04],[.61,.20],[.67,.49],[.29,.51]]){
      const p=start.clone().addScaledVector(ray,l*m).addScaledVector(side,l*w);
      p.y+=l*(w*.48-m*.48+Math.abs(w)*.54+random()*.21);
      const j=crown.vertex(p,tint(.35+random()*.46));
      const below=crown.vertex(p,tint(.26+random()*.26));
      if(previous>=0)crown.indices.push(a,j,previous,back,previous+1,below);
      previous=j;
    }
  }
}

export function ferryPlaneSprays(points:Point[],groups:number[][],phase:number,id:number,h:number,r:number,
  tones:THREE.Color[],wood:Paint,crown:Paint,fork:Point,leader:Point,winter:boolean){
  const random=randomFor(id+321),leafRandom=randomFor(id+10007);
  const arms=Array.from({length:5},()=>[] as {center:Point;tips:Point[]}[]);
  for(const group of groups){
    if(!group.length)continue;
    const samples=group.map(i=>points[i]);
    const center=samples.reduce((s,p)=>s.add(p),new THREE.Vector3()).divideScalar(samples.length);
    const az=Math.atan2(center.z,center.x);
    // Four separated tips, each chosen from a distinct part of this spray.
    const tips:Point[]=[];
    const separation=samples.map(p=>p.distanceToSquared(center));
    for(let j=0;j<4;j++){
      const k=separation.indexOf(Math.max(...separation));
      tips.push(samples[k]);
      for(let t=0;t<samples.length;t++)separation[t]=Math.min(separation[t],samples[t].distanceToSquared(samples[k]));
    }
    arms[Math.floor(((az-phase+tau*2)%tau)/tau*arms.length)].push({center,tips});
  }
  const bark=randomFor(id+9281);
  const limb=(path:Point[],widths:number[],sides:number)=>{
    // Keep the placement stream independent of the number of painted faces.
    for(let j=1;j<path.length;j++)random();
    bough(wood,path,widths,sides,r,bark);
  };
  for(const [i,arm] of arms.entries()){
    if(!arm.length)continue;
    const side=unit(phase+(i+.5)*tau/arms.length+Math.PI/2);
    const origin=between(fork,leader,.08+.71*random());
    const mean=arm.reduce((sum,b)=>sum.add(b.center),new THREE.Vector3()).divideScalar(arm.length);
    const shoulder=between(origin,mean,.3).addScaledVector(side,h*(random()-.5)*.085);
    shoulder.y+=.028*h;
    const elbow=between(origin,mean,.55).addScaledVector(side,h*(random()-.5)*.072);
    limb([origin,shoulder,elbow],[.51,.40,.32],6);
    for(const {center,tips} of arm){
      const bend=between(elbow,center,.54).addScaledVector(side,h*(random()-.5)*.085);
      bend.y-=.028*h;
      const node=between(bend,center,.71);
      limb([elbow,bend,node],[.28,.17,.115],5);
      for(const [j,tip] of tips.entries()){
        const joint=between(node,tip,.48).addScaledVector(side,h*.037*(random()-.5));
        joint.y-=h*.018;
        limb([node,joint,tip],[.112,.08,.026],4);
        const twig=between(joint,tip,.68).addScaledVector(side,h*(j%2?-.043:.043));
        twig.y+=h*.031;
        limb([joint,twig],[.064,.022],3);
        const spur=between(node,joint,.68);
        const bud=between(joint,tip,.22).addScaledVector(side,h*(j%2?.029:-.029));
        bud.y+=h*(.024+.032*random());
        limb([spur,bud],[.063,.02],3);
        if(!winter){
          const width=THREE.MathUtils.clamp(node.distanceTo(tip)*.455,.055*h,.113*h);
          leaves(crown,node,tip,width,phase+tau*leafRandom(),tones,leafRandom);
        }
      }
    }
  }
  if(winter)return;
  // Keep the foliage inside the observed envelope. Fit one axis at a time
  // so the asymmetric projection into the curb lane survives.
  const limits=new THREE.Box3().setFromPoints(points),out=new THREE.Box3(),v=new THREE.Vector3();
  for(let i=0;i<crown.xyz.length;i+=3)out.expandByPoint(v.fromArray(crown.xyz,i));
  const scale=limits.getSize(new THREE.Vector3()).divide(out.getSize(new THREE.Vector3()));
  for(let i=0;i<crown.xyz.length;i+=3)v.fromArray(crown.xyz,i).sub(out.min).multiply(scale).add(limits.min).toArray(crown.xyz,i);
}
