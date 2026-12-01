import * as THREE from 'three';
import {staticBoxes} from './static-boxes.ts';

type MeshFactory=(g:THREE.BufferGeometry,color:string,x:number,y:number,z:number,parent?:THREE.Object3D)=>THREE.Mesh;
type Lettering=(value:string,size:number,x:number,y:number,z:number,parent:THREE.Object3D)=>THREE.Mesh;
const scale=.06,walk=.054;
const south=[36.615,-1.441],north=[39.541,-1.379];
const length=Math.hypot(north[0]-south[0],north[1]-south[1]);
const tx=(north[0]-south[0])/length,tz=(north[1]-south[1])/length;
export function pierNineDepth(x:number,z:number){return (-(x-south[0])*tz+(z-south[1])*tx)/scale;}

// Insert the gate pocket in the common mapped extrusion. The wall still backs
// the outer sash and the original side edges meet their mapped street corners.
export function pierNineShellPlan(plan:number[][]){
  const station=(p:number[])=>(tx*(p[0]-south[0])+tz*(p[1]-south[1]))/scale;
  const point=(s:number,d:number)=>[south[0]+scale*(s*tx-d*tz),south[1]+scale*(s*tz+d*tx)];
  const out:number[][]=[];
  for(let i=0;i<plan.length-1;i++){
    const a=plan[i],b=plan[i+1];out.push(a);
    if(Math.abs(pierNineDepth(a[0],a[1]))>.01||Math.abs(pierNineDepth(b[0],b[1]))>.01)continue;
    const sa=station(a),sb=station(b);
    // The mapped intermediate vertex is inside the pocket.
    if(sa>17.2&&sa<27.2)out[out.length-1]=point(sa,1.02);
    const cuts=sa>sb?[27.2,17.2]:[17.2,27.2];
    for(const c of cuts)if(c>Math.min(sa,sb)&&c<Math.max(sa,sb)){
      const entering=sa>sb?c===27.2:c===17.2;
      out.push(point(c,entering?0:1.02),point(c,entering?1.02:0));
    }
  }
  return [...out,out[0]];
}

export function addPierNineFront(face:THREE.Group,width:number,mesh:MeshFactory,text:Lettering){
  // Work in meters, centered on the laser pole at station 22.2 from the south.
  // Local +X faces south and local +Z faces the street.
  const frame=new THREE.Group();frame.position.set(width/2-22.2*scale,walk,0);
  frame.scale.setScalar(scale);face.add(frame);
  const box=staticBoxes(mesh,frame);
  const stone='#d4d0c1',light='#e2ddcd',glass='#526165',sash='#798080';
  function solid(points:number[][],from:number,to:number,color:string){
    const shape=new THREE.Shape(points.map(([x,y])=>new THREE.Vector2(x,y)));
    return mesh(new THREE.ExtrudeGeometry(shape,{depth:to-from,bevelEnabled:false}),color,0,0,from,frame);
  }
  const arc=(r:number,reverse=false)=>Array.from({length:17},(_,i)=>{
    const a=Math.PI*(reverse?16-i:i)/16;return [r*Math.cos(a),4.55+r*Math.sin(a)];
  });
  // The entrance is inset behind a plaster arch. The street photograph shows
  // a horizontal head in the recessed opening and a dark lower closure.
  const radius=4.38,arch=arc(radius);
  solid([[-10.4,0],[-10.4,11.65],[-6.6,11.65],[0,14.02],[6.6,11.65],[10.4,11.65],[10.4,0],[radius,0],...arch,[-radius,0]],-.9,.78,stone);
  solid([[-radius,0],[radius,0],...arch],-.94,-.73,'#344749');
  box(2*radius,.28,.12,0,6.18,-.64,sash,frame);
  solid([[radius,0],...arc(radius),[-radius,0],[-radius-.43,0],...arc(radius+.43,true),[radius+.43,0]],.78,1.02,light);
  solid([[-6.6,10.7],[0,13.12],[6.6,10.7],[6.6,11.23],[0,13.65],[-6.6,11.23]],.78,1.02,light);
  box(1.08,.56,.35,0,9.14,1.00,light,frame);
  for(const sign of [-1,1]){
    const x=sign*8.55;
    box(3.65,11.45,1.4,x,5.725,.30,stone,frame);
    box(3.9,.40,1.73,x,10.52,.39,light,frame);
    box(3.86,.42,1.64,x,1.48,.37,light,frame);
    for(let j=0;j<2;j++)box(.46,8.35,.20,x+(j?1:-1)*1.46,5.94,.99,light,frame);
  }
  const letters=text('PIER 9',.76,0,10.66,.85,frame);
  // The common lettering helper measures bevel depth in scene units.
  letters.scale.z=14;
  const pole=mesh(new THREE.CylinderGeometry(.061,.105,6.50,8),'#aaa999',0,17.27,-.04,frame);
  pole.name='Pier 9 flagpole';
  // Rivera: each flat wing has a wider outer bay of two tall lights and a
  // narrower door bay against the monumental pier. Preserve the mapped ends.
  for(const side of [-1,1]){
    const end=side>0?22.2:width/scale-22.2,inner=10.40,span=end-inner;
    const apertures=[[.16,.17,0],[.56,.15,1.12],[.81,.15,1.12]];
    const head=5.15;let edge=inner;
    for(const [fraction,relativeWidth,sill] of apertures){
      const center=inner+fraction*span,w=span*relativeWidth,start=center-w/2,stop=center+w/2;
      box(start-edge,7.95,.58,side*(start+edge)/2,7.95/2,-.16,stone,frame);
      if(sill)box(w,sill,.58,side*center,sill/2,-.16,stone,frame);
      box(w,7.95-head,.58,side*center,(7.95+head)/2,-.16,stone,frame);
      box(w,head-sill,.054,side*center,(head+sill)/2,.032,glass,frame);
      box(.055,head-sill,.055,side*center,(head+sill)/2,.080,sash,frame);
      for(const f of [.31,.63])box(w,.065,.055,side*center,sill+(head-sill)*f,.080,sash,frame);
      edge=stop;
    }
    box(end-edge,7.95,.58,side*(end+edge)/2,7.95/2,-.16,stone,frame);
    box(span,.30,.79,side*(end+inner)/2,7.52,-.12,light,frame);
    box(.78,6.65,.24,side*(inner+span*.38),3.42,.16,stone,frame);
  }
  box(2*radius,.15,3.25,0,-.075,.51,'#a9a89b',frame);
}

// Restrict roof work to the surveyed approach. The far monitor remains in the
// existing shed model. A single longitudinal ridge spans the sampled section.
export function addPierNineRoof(face:THREE.Group,width:number,plan:number[][],base:number,mesh:MeshFactory){
  const frame=new THREE.Group();face.add(frame);
  frame.position.set(width/2,walk,0);frame.scale.setScalar(scale);
  const local=plan.slice(0,-1).map(([x,z])=>[(tx*(x-south[0])+tz*(z-south[1]))/scale,pierNineDepth(x,z)]);
  function cut(points:number[][],axis:number,value:number,below:boolean){
    const result:number[][]=[];
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length],da=a[axis]-value,db=b[axis]-value;
      if(below?da<=0:da>=0)result.push(a);
      if(da*db<0)result.push(a.map((v,j)=>v+(b[j]-v)*da/(da-db)));
    }
    return result;
  }
  function slab(points:number[][],height:number){
    const shape=new THREE.Shape(points.map(([s,d])=>new THREE.Vector2(-s,d)));
    const geometry=new THREE.ExtrudeGeometry(shape,{depth:height-(base-walk)/scale,bevelEnabled:false});
    geometry.rotateX(-Math.PI/2);mesh(geometry,'#c9c6b7',0,(base-walk)/scale,0,frame);
  }
  // Leave a pocket through the core behind the arch. The solid wing roofs
  // terminate against the central pavilion and the sill of the raised monitor.
  const wings=cut(cut(local,1,.45,false),1,9,true);
  slab(cut(wings,0,16.7,true),7.95);slab(cut(wings,0,27.7,false),7.95);
  slab(cut(cut(cut(local,1,9,false),1,60,true),0,17,true),7.57);
  const roof=new THREE.Shape();
  roof.moveTo(-16.4,(base-walk)/scale);roof.lineTo(-16.4,9.42);
  roof.lineTo(-22.2,9.96);roof.lineTo(-27.65,9.42);
  roof.lineTo(-27.65,(base-walk)/scale);roof.closePath();
  const monitor=mesh(new THREE.ExtrudeGeometry(roof,{depth:58.8,bevelEnabled:false}),'#abb2a8',0,0,-60,frame);
  monitor.name='Pier 9 near shed monitor';
}
