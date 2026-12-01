import * as THREE from 'three';
import {staticBoxes} from './static-boxes.ts';

type MeshFactory=(g:THREE.BufferGeometry,color:string,x:number,y:number,z:number,parent?:THREE.Object3D)=>THREE.Mesh;
type Lettering=(s:string,size:number,x:number,y:number,z:number,parent:THREE.Object3D)=>THREE.Mesh;
const south=50.435,north=50.875,center=(south+north)/2,deck=.060;
const pocket=.060; // Model allowance behind the interpreted shutter plane, not a measured depth.

// Only the first, street-facing mapped edge receives this pocket.
export function pier17ShellPlan(plan:number[][]){
  const [a,b]=plan;
  const point=(x:number,d:number)=>[x,a[1]+(x-a[0])*(b[1]-a[1])/(b[0]-a[0])+d];
  return [a,point(north+.003,0),point(north+.003,pocket),point(south-.003,pocket),point(south-.003,0),...plan.slice(1)];
}

export function addPier17Portal(face:THREE.Group,mesh:MeshFactory,text:Lettering){
  const frame=new THREE.Group();
  // Local +X runs south. Keep the opening registered to the original shed,
  // independently of the later addition that shifts the mapped edge center.
  frame.position.set((center-face.position.x)/Math.cos(face.rotation.y),deck,0);
  face.add(frame);
  const box=staticBoxes(mesh,frame), half=(north-south)/2, head=.280;
  const outer=.489,stone='#d5d0bc',trim='#ded9c6',wood='#8f725a';
  const backing=-.042,front=.014;

  // Narrow top section over the mapped flat shell; the existing roof continues behind it.
  const gable=new THREE.Shape();
  gable.moveTo(-.925,.513);gable.lineTo(-.025,.704);gable.lineTo(.875,.513);gable.closePath();
  mesh(new THREE.ExtrudeGeometry(gable,{depth:.085,bevelEnabled:false}),stone,0,0,-.081,frame).name='Pier 17 west gable';
  box(.27,.066,.015,-.025,.559,.014,'#827e70');
  box(.259,.056,.008,-.025,.559,.024,trim);
  text('PIER 17',.041,-.025,.539,.030,frame);

  box(2*half+.007,.10,.064,0,.474,-.028,stone);
  box(2*outer,.151,.047,0,head+.0755,-.006,stone);
  box(2*outer+.027,.018,.059,0,.432,.010,trim);
  box(2*outer,.015,.045,0,head+.004,.018,trim);
  for(const side of [-1,1]){
    box(.022,.432,.050,side*(outer-.011),.216,.013,trim);
    const width=outer-half-.024,x=side*(half+width/2);
    box(width,head,.018,x,head/2,.010,wood).name='Pier 17 timber slider';
    for(const y of [.025,.140,.256])box(width,.012,.009,x,y,.023,'#695b50');
    for(let i=1;i<6;i++)box(.0025,head-.01,.005,side*(half+width*i/6),head/2,.021,'#796452');
    for(const [y,slope] of [[.082,-1],[.197,1]]){
      const brace=box(Math.hypot(width*.92,.095),.009,.007,x,y,.026,'#b49879');
      brace.rotation.z=side*slope*Math.atan2(.095,width*.92);
    }
    box(.006,head,front-backing,side*(half+.002),head/2,(front+backing)/2,'#857e6c');
  }
  box(2*half,.008,front-backing,0,head+.001,(front+backing)/2,'#888373');
  box(2*half,head,.009,0,head/2,backing-.0045,'#64685d').name='Pier 17 recessed shutter';
  for(let i=1;i<9;i++)box(2*half-.012,.002,.002,0,head*i/9,backing+.001,'#707367');
  // Existing deck continues underneath the shutter and both jambs.
  // The south addition has a separate pedestrian door beneath a dark high light.
  box(.099,.138,.014,.637,.069,.009,'#626960');
  box(.30,.077,.010,.693,.215,.009,'#576764');
  for(const x of [.641,.744])box(.006,.077,.008,x,.215,.018,'#959b8d');
}
