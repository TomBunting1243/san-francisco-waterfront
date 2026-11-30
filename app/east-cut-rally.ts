import * as THREE from 'three';
import {FacadePanels} from './facade-panels.ts';
import {eastCutPlayingPoint} from './east-cut-crossing.ts';
import type {createPeople} from './people.ts';

// Court coordinates are metres. Each entry is a racket contact, alternating
// ends. The first ballistic arc lands inside the opposite court; the shorter
// rebound reaches the following paddle at waist height.
const contacts=[[-4.8,-.8],[4.85,.90],[-4.35,.85],[4.55,-1.20],
  [-5.05,-1.05],[4.95,-.10],[-4.55,1.15],[4.50,1.05]] as const;
const interval=1.48,bounceAt=1.06,radius=.037,impact=1.02,gravity=9.81,scale=.06;
export const rallyPeriod=contacts.length*interval;
function phase(seconds:number){
  const q=THREE.MathUtils.euclideanModulo(seconds,rallyPeriod)/interval;
  return {index:Math.floor(q),age:(q-Math.floor(q))*interval};
}
function arc(from:number,to:number,t:number,duration:number){
  return THREE.MathUtils.lerp(from,to,t/duration)+gravity*t*(duration-t)/2;
}
export function eastCutBall(seconds:number){
  const {index,age}=phase(seconds),a=contacts[index],b=contacts[(index+1)%contacts.length];
  const t=age/interval;
  return eastCutPlayingPoint(THREE.MathUtils.lerp(a[0],b[0],t),THREE.MathUtils.lerp(a[1],b[1],t),
    age<bounceAt?arc(impact,radius,age,bounceAt):arc(radius,impact,age-bounceAt,interval-bounceAt));
}
function stance(seconds:number,side:number){
  const {index,age}=phase(seconds);
  const onStroke=index%2===side;
  const last=onStroke?index:(index+contacts.length-1)%contacts.length;
  const a=contacts[last],b=contacts[(last+2)%contacts.length],t=age+(onStroke?0:interval);
  const move=THREE.MathUtils.smoothstep(t,.24,2*interval-.36);
  const l=THREE.MathUtils.lerp(a[0],b[0],move),across=THREE.MathUtils.lerp(a[1],b[1],move);
  const sign=side===0?-1:1;
  const pos=eastCutPlayingPoint(l+sign*.49,across-sign*.32);
  return {x:pos[0],y:pos[1],z:pos[2],heading:bearing+(side===0?0:Math.PI),l,across,sign,t};
}
const center=eastCutPlayingPoint(0,0),along=eastCutPlayingPoint(1,0);
const lengthAxis=new THREE.Vector3(along[0]-center[0],0,along[2]-center[2]).normalize();
const upright=new THREE.Vector3(0,1,0);
const bearing=Math.atan2(lengthAxis.z,lengthAxis.x);
export function eastCutStroke(seconds:number,side:number){
  const p=stance(seconds,side),near=p.t<interval?p.t:p.t-2*interval;
  const sweep=Math.sin(near*5.2)*Math.exp(-6*near*near);
  const strokeHeight=impact+.23*sweep-.15*(1-Math.exp(-8*near*near));
  const sweet=eastCutPlayingPoint(p.l+p.sign*(radius+.012-.43*sweep),p.across+.16*sweep,strokeHeight);
  const yaw=new THREE.Quaternion().setFromAxisAngle(upright,Math.atan2(lengthAxis.x,lengthAxis.z)+p.sign*(.60*sweep));
  const tilt=new THREE.Quaternion().setFromAxisAngle(lengthAxis,p.sign*(.60+.32*sweep));
  const rotation=tilt.multiply(yaw);
  const grip=new THREE.Vector3(0,-.265*scale,0).applyQuaternion(rotation).add(new THREE.Vector3(...sweet));
  return {body:p,grip,rotation,sweet};
}
function paddleGeometry(){
  const f=new FacadePanels();
  // A bevel-edged graphite blade, tapered neck and wrapped grip. The axis
  // origin is the gripping hand and the sweet spot lies 26.5 cm above it.
  const profile=[[-.018,-.061],[.018,-.061],[.018,.064],[.036,.10],[.074,.14],
    [.092,.19],[.092,.307],[.081,.337],[.060,.353],[-.060,.353],[-.081,.337],
    [-.092,.307],[-.092,.19],[-.074,.14],[-.036,.10],[-.018,.064]];
  const point=(x:number,y:number,z:number):[number,number,number]=>[scale*x,scale*y,scale*z];
  const thick=.008;
  for(let i=0;i<profile.length;i++){
    const [x,y]=profile[i],[u,v]=profile[(i+1)%profile.length];
    f.quad(point(x,y,thick),point(x,y,-thick),point(u,v,-thick),point(u,v,thick),'#b4bbb0');
  }
  const points=profile.map(([x,y])=>new THREE.Vector2(x,y));
  for(const [i,j,k] of THREE.ShapeUtils.triangulateShape(points,[])){
    const at=(n:number,z:number)=>point(points[n].x,points[n].y,z);
    const color=Math.max(points[i].y,points[j].y,points[k].y)<.112?'#4b4945':'#45645f';
    f.triangle(at(i,thick),at(j,thick),at(k,thick),color);
    f.triangle(at(k,-thick),at(j,-thick),at(i,-thick),color);
  }
  return f.mesh(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.83}));
}
export function createEastCutRally(){
  const group=new THREE.Group();group.name='The Crossing / pickleball rally';group.visible=false;
  const blade=paddleGeometry(),paddles=new THREE.InstancedMesh(blade.geometry,blade.material,2);
  paddles.name='The Crossing / pickleball paddles';paddles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // Both instances always remain on this court, including after a seek.
  paddles.boundingSphere=new THREE.Sphere(new THREE.Vector3(...center),.56);
  const ball=new THREE.Mesh(new THREE.IcosahedronGeometry(radius*scale,1),new THREE.MeshStandardMaterial({color:'#cbd85b',roughness:.8}));
  ball.name='The Crossing / pickleball';group.add(paddles,ball);
  const matrix=new THREE.Matrix4(),unit=new THREE.Vector3(1,1,1);
  function update(people:ReturnType<typeof createPeople>,first:number,seconds:number,hour:number,wet:boolean,viewerX:number,viewerZ:number,hovered:number){
    const visible=hour>=10&&hour<21&&!wet&&(viewerX-center[0])**2+(viewerZ-center[2])**2<12**2;
    group.visible=visible;
    if(!visible){
      for(let i=first;i<first+2;i++)if(!people.isHidden(i))people.hide(i);
      return;
    }
    ball.position.fromArray(eastCutBall(seconds));
    for(let side=0;side<2;side++){
      const slot=first+side,p=eastCutStroke(seconds,side),b=p.body;
      const still=b.t<.24||b.t>2*interval-.36;
      people.update(slot,b.x,b.z,seconds,1,b.y,hovered===slot?1:0,still,b.heading,
        still?undefined:dt=>stance(seconds+dt,side),undefined,.004,{x:p.grip.x,y:p.grip.y,z:p.grip.z,amount:1});
      paddles.setMatrixAt(side,matrix.compose(p.grip,p.rotation,unit));
    }
    paddles.instanceMatrix.needsUpdate=true;
  }
  return {group,update};
}
