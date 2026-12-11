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

  // Street details from Michael Rivera (2012, Commons 21471431) and
  // Benoît Prieur (2022, Commons 121021947). The later shutter stays shut.
  // Follow the measured shed pitches. The mast sits behind the gable peak.
  const crest=-.043;
  for(const [x,y] of [[-.895,.389],[.823,.390]]){
    const cap=box(Math.hypot(x-crest,y-.695),.011,.019,(x+crest)/2,(y+.695)/2,.004,trim);
    cap.rotation.z=Math.atan((y-.695)/(x-crest));
  }
  box(.011,.412,.011,-.035,.897,-.080,'#aba796');
  box(.017,.012,.017,-.035,1.103,-.080,'#bdb295');
  box(.27,.066,.015,-.025,.559,.014,'#827e70');
  box(.259,.056,.008,-.025,.559,.024,trim);
  text('PIER 17',.041,-.025,.539,.030,frame);

  box(2*half+.007,.10,.064,0,.474,-.028,stone);
  for(const [x,y] of [[-.75,.32],[-.207,.315],[.205,.315],[.75,.32],[-.025,.636]]){
    box(.005,.005,.036,x,y,.018,'#777766');
    const shade=mesh(new THREE.CylinderGeometry(.004,.012,.016,7),trim,x,y-.009,.036,frame);
    shade.name='Pier 17 hooded lamp';
  }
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
  // North service door and its shallow hood. Two doorways beneath the
  // three-part high light lead into the lower wing on the opposite side.
  box(.058,.145,.012,-.835,.0725,.008,'#98978a');
  box(.058,.022,.014,-.835,.145,.009,'#505851');
  box(.175,.017,.067,-.784,.211,.032,trim);
  box(.092,.14,.014,.806,.07,.009,'#484e47');
  box(.099,.138,.014,.637,.069,.009,'#626960');
  box(.30,.077,.010,.693,.215,.009,'#576764');
  for(const x of [.541,.641,.744,.844])box(.006,.077,.008,x,.215,.018,'#959b8d');

  // Steel ribbon windows in the annex. Keep the fascia free of the former
  // tenant lettering seen only in the earlier image.
  box(.66,.097,.008,1.238,.216,.006,'#41534f');
  for(let i=0;i<17;i++){
    const x=.925+i*.039;
    box(.035,.072,.004,x,.215,.010,i<9?'#546968':'#758886');
  }
  for(const y of [.17,.264])box(.679,.012,.024,1.238,y,.010,'#4b5650');
  box(.327,.15,.010,1.047,.075,.007,'#465650');
  for(const x of [.906,.996,1.086,1.176])box(.007,.15,.014,x,.075,.016,'#857f6c');
  box(.152,.135,.011,1.356,.0675,.008,'#6b6252');
  for(const x of [1.273,1.439])box(.018,.146,.018,x,.073,.014,'#af8864');
  box(.183,.018,.018,1.356,.14,.014,'#af8864');
}
