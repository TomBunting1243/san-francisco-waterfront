import * as THREE from 'three';
import {staticBoxes} from './static-boxes.ts';

type MeshFactory=(geometry:THREE.BufferGeometry,color:string,x:number,y:number,z:number,parent?:THREE.Object3D)=>THREE.Mesh;
type Lettering=(value:string,size:number,x:number,y:number,z:number,parent:THREE.Object3D)=>THREE.Mesh;

const axis=44.493,halfWidth=.576;
const frameAngle=Math.PI-Math.atan(.025);
export function pierFifteenPavilion(x:number,halfSpan=0){
  return Math.abs(x-axis)<halfWidth+halfSpan;
}

// The mapped front bends near the north jamb. Back just the opening into the
// existing shed; the stucco spandrel closes the top of the pocket at the roof.
export function pierFifteenShellPlan(ring:number[][]){
  const south=axis-.282,north=axis+.282,back=-1.155;
  const plan:number[][]=[];
  for(let i=0;i<ring.length-1;i++){
    const [x,z]=ring[i],[endX,endZ]=ring[i+1];
    if(z> -1.28||endZ> -1.28){plan.push(ring[i]);continue;}
    plan.push(x>south&&x<north?[x,back]:ring[i]);
    const cuts=x>endX?[north,south]:[south,north];
    for(const cut of cuts){
      if(cut<=Math.min(x,endX)||cut>=Math.max(x,endX))continue;
      const edge=z+(endZ-z)*(cut-x)/(endX-x);
      const entering=x>endX?cut===north:cut===south;
      plan.push([cut,entering?edge:back],[cut,entering?back:edge]);
    }
  }
  return [...plan,plan[0]];
}

// The common band sampler leaves up to one whole sample between the end
// of a wing and the stucco shoulder. Carry its existing extrusion into the
// side plane, easing the deep stock cornice back to the surveyed street face.
export function pierFifteenWingCap(face:THREE.Group,left:number,right:number,y:number,height:number,depth:number,color:string,mesh:MeshFactory){
  const point=(u:number,v:number)=>face.localToWorld(new THREE.Vector3(u,0,v));
  const inner=Math.abs(point(left,.039).x-axis)<Math.abs(point(right,.039).x-axis)?left:right;
  const end=point(inner,.039),side=Math.sign(end.x-axis);
  if(Math.abs(Math.abs(end.x-axis)-halfWidth)>.18)return false;
  const far=inner===left?right:left,run=Math.min(.138,Math.abs(inner-far)/2);
  const bend=inner+Math.sign(far-inner)*run;
  const scale=Math.hypot(1,.025);
  const shoulderX=axis+side*halfWidth/scale,shoulderZ=-1.330+side*halfWidth*.025/scale;
  const front=.039+depth/2,back=.039-depth/2;
  const ring=[point(far,front),point(bend,front),new THREE.Vector3(shoulderX,0,shoulderZ),
    new THREE.Vector3(shoulderX-.025*depth/scale,0,shoulderZ+depth/scale),point(bend,back),point(far,back)];
  const shape=new THREE.Shape(ring.map(p=>new THREE.Vector2(p.x,-p.z)));
  const geo=new THREE.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false});
  geo.rotateX(-Math.PI/2);mesh(geo,color,0,y-height/2,0);
  return true;
}

export function addPierFifteenEntry(root:THREE.Group,mesh:MeshFactory,text:Lettering){
  // Local metres. +Z faces the street; B23 registers the flagstaff axis, crest,
  // shoulders, stucco and inset plane. The 2022 photo supplies the leaf layout.
  const frame=new THREE.Group();
  frame.position.set(axis,.054,-1.330);frame.rotation.y=frameAngle;frame.scale.setScalar(.06);
  root.add(frame);
  const box=staticBoxes(mesh,frame);
  const solid=(polygon:number[][],rear:number,front:number,color:string)=>{
    const shape=new THREE.Shape(polygon.map(([x,y])=>new THREE.Vector2(x,y)));
    return mesh(new THREE.ExtrudeGeometry(shape,{depth:front-rear,bevelEnabled:false}),color,0,0,rear,frame);
  };
  const arc=(radius:number,spring:number)=>Array.from({length:25},(_,i)=>{
    const a=i*Math.PI/24;return [radius*Math.cos(a),spring+radius*Math.sin(a)];
  });
  const plaster='#d4cfc1',trim='#e2ddcc',metal='#555956';
  const outer=arc(4.27,3.53),inner=arc(4.01,3.31);
  const gable=[[-9.60,0],[-9.60,11.12],[-6.24,11.12],[-.77,12.70],[-.77,12.86],
    [.77,12.86],[.77,12.70],[6.24,11.12],[9.60,11.12],[9.60,0]];
  solid([...gable,[4.27,0],...outer,[-4.27,0]],-3.03,0,plaster);
  solid([[-9.60,10.76],[-6.24,10.76],[0,12.54],[6.24,10.76],[9.60,10.76],
    [9.60,11.12],[6.24,11.12],[.77,12.7],[.77,12.86],[-.77,12.86],[-.77,12.7],[-6.24,11.12],[-9.60,11.12]],0,.27,trim);
  const trimArc=arc(5.02,3.53);
  solid([[4.27,0],...outer,[-4.27,0],[-5.02,0],...trimArc.reverse(),[5.02,0]],0,.16,trim);
  solid([[-.39,7.99],[.39,7.99],[.51,9.01],[-.51,9.01]],.16,.37,trim);

  // Continuous splayed reveal from the stone mouth to the recessed glazing.
  const mouth=[[4.27,0],...outer,[-4.27,0]],inset=[[4.01,0],...inner,[-4.01,0]];
  const reveal:number[]=[];
  for(let i=1;i<mouth.length;i++){
    const a=[...mouth[i-1],0],b=[...mouth[i],0],c=[...inset[i],-1.32],d=[...inset[i-1],-1.32];
    reveal.push(...a,...b,...c,...a,...c,...d);
  }
  const surface=new THREE.BufferGeometry();
  surface.setAttribute('position',new THREE.Float32BufferAttribute(reveal,3));
  surface.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(reveal.length/3*2),2));
  surface.computeVertexNormals();mesh(surface,'#9b998c',0,0,0,frame);

  // A subdued panel field follows the photographed divisions. Artwork rotated
  // over the years; the 2022 image and any exhibition lighting are not baked in.
  solid([[4.01,0],...inner,[-4.01,0]],-1.49,-1.32,'#5f7374');
  const head=2.77,railTop=3.19,pairWidth=2.08;
  const leafGlass=['#425556','#4b5b58','#47595b','#485954','#465655','#425557'];
  for(let i=0;i<6;i++){
    const cx=(i-2.5)*pairWidth/2;
    box(pairWidth/2,head,.08,cx,head/2,-1.275,metal);
    box(pairWidth/2-.12,head-.39,.024,cx,(head+.19)/2,-1.222,leafGlass[i]);
    box(.049,.32,.047,cx+(i%2?-.35:.35),1.09,-1.19,'#83857b');
  }
  for(const sign of [-1,1]){
    box(.075,head,.085,sign*3.18,head/2,-1.27,metal);
    box(.075,head,.085,sign*3.96,head/2,-1.27,metal);
    box(.73,.15,.08,sign*3.57,.075,-1.27,metal);
    box(.36,10.48,.24,sign*6.24,5.24,.08,trim);
  }
  box(8.02,railTop-head,.12,0,(railTop+head)/2,-1.25,metal);
  for(const x of [-3.04,-1.02,1.02,3.04]){
    // Keep every end inside the polygonal glass boundary.
    const top=3.31+Math.sqrt(4.01**2-(Math.abs(x)+.024)**2)-.017;
    box(.046,top-railTop,.045,x,(top+railTop)/2,-1.29,'#495e60');
  }
  const barHeight=5.16;
  box(2*Math.sqrt(4.01**2-(barHeight+.025-3.31)**2)-.045,.050,.045,0,barHeight,-1.29,'#495e60');
  text('PIER 15',.68,0,9.66,.035,frame);
  mesh(new THREE.CylinderGeometry(.051,.083,7.55,8),'#a5a59a',0,16.635,-2.22,frame);

  // The inset sill meets the existing paved walk at its measured back edge.
  const south=axis-halfWidth,north=axis+halfWidth;
  const seam=(x:number)=>-1.46744277+.0133597*(x-44.5);
  const rear=(x:number)=>-1.330+.025*(x-axis)+.085;
  const points=[[south,seam(south)],[north,seam(north)],[north,rear(north)],[south,rear(south)]];
  const paving=new THREE.Shape(points.map(([x,z])=>new THREE.Vector2(x,-z)));
  const apron=new THREE.ExtrudeGeometry(paving,{depth:.094,bevelEnabled:false});
  apron.rotateX(-Math.PI/2);mesh(apron,'#aba99c',0,-.040,0,root);
}
