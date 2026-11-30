import * as THREE from 'three';
import {bayReliefPosition} from './bay-relief.ts';
import {addFremontLanePaint} from './fremont-exit-lane-paint.ts';
import {fremontLandingSeam} from './approach-road.ts';
import {ferryWalkLens} from './ferry-walk-lights.ts';
import {StreetAssembly} from './street-amenities.ts';
import {roadPaintLift} from './bridge-deck.ts';

type Point=[number,number];
type Surface=(geometry:THREE.BufferGeometry,color:string,x:number,y:number,z:number)=>THREE.Mesh;

// City 2024 and 2025 8 cm orthophotos, confirmed in the 2025 NOAA 25 cm
// mosaic. Pixel origin is recorded relative to the city's 512 px XYZ tiles.
function position([u,v]:Point):Point{
  const longitude=(167788+(u+60)/512)/2**20*360-180;
  const latitude=Math.atan(Math.sinh(Math.PI*(1-2*(405246+(v-52)/512)/2**20)))*180/Math.PI;
  return bayReliefPosition(longitude,latitude);
}

function surface(points:Point[],height:number){
  const vertices=points.map(([x,z])=>new THREE.Vector2(x,-z));
  const shape=new THREE.ShapeGeometry(new THREE.Shape(vertices));
  return shape.rotateX(-Math.PI/2).translate(0,height,0);
}

function stripe(mesh:Surface,name:string,trace:Point[],width:number){
  const points=trace.map(position),left:Point[]=[],right:Point[]=[];
  for(let i=0;i<points.length;i++){
    const [x,z]=points[i],a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
    const dx=b[0]-a[0],dz=b[1]-a[1],scale=width*.5/Math.hypot(dx,dz);
    left.push([x-dz*scale,z+dx*scale]);right.push([x+dz*scale,z-dx*scale]);
  }
  const geometry=surface([...left,...right.reverse()],.031+roadPaintLift);
  geometry.userData.roadPaint='SoMa approaches';
  const part=mesh(geometry,'#dedbd0',0,0,0);
  part.name=name;part.userData.roadExposure=1;
}

export function addFremontExitLanding(mesh:Surface){
  // The municipal street polygon stops across the mouth; its final two
  // vertices give the far edge of the missing approach wearing surface.
  const {left,right}=fremontLandingSeam();
  const curb:Point[]=[[98,428],[120,398],[140,363],[156,329],[167.91919,328.41321],
    [427.87087,591.13486],[407,582],[376,588],[341,608],[304,637],
  ];
  const roadway=mesh(surface([[left[0],left[2]],...curb.map(position),[right[0],right[2]]],.031),'#899692',0,0,0);
  roadway.name='Fremont exit mouth asphalt';
  roadway.userData.roadExposure=1;
  addFremontLanePaint(mesh,position,roadway.geometry);
  const walk:Point[]=[[45,434],[80,396],[109,361],[123,325],[139,310],[156,329],
    [140,363],[120,398],[98,428]];
  const landing:Point[]=[...walk.map(position),[left[0],left[2]]];
  mesh(surface(landing,.045),'#cac6b3',0,0,0).name='Fremont exit signal landing';
  const curbFaces:number[]=[];
  for(let i=5;i<landing.length-1;i++){
    const [x,z]=landing[i],[u,w]=landing[i+1];
    curbFaces.push(x,.045,z,u,.045,w,u,.031,w,x,.045,z,u,.031,w,x,.031,z);
  }
  const fascia=new THREE.BufferGeometry();
  fascia.setAttribute('position',new THREE.Float32BufferAttribute(curbFaces,3));
  fascia.computeVertexNormals();
  mesh(fascia,'#b7b9ab',0,0,0).name='Fremont exit signal curb face';
  stripe(mesh,'Fremont exit stop bar',[[98,428],[304,637]],.023);
  stripe(mesh,'Fremont exit crosswalk near stripe',[[139,389],[348,600]],.012);
  stripe(mesh,'Fremont exit crosswalk far stripe',[[157,327],[405,575]],.012);
  stripe(mesh,'Fremont exit left-turn guide',[
    [260,107],[274,124],[288,148],[300,173],[310,200],[317,227],[320,256],
    [320,287],[316,319],[309,350],[299,382],[284,413],[270,440],
    [294,429],[318,420],[344,413],[371,408],[396,405],[426,404],
    [455,406],[483,410],[511,418],[536,427],[560,439],
  ],.009);

  for(const [top,bottom] of [
    [[346,204],[334,418]],[[403,268],[396,403]],[[460,334],[456,405]],[[520,405],[519,419]],
  ] as [Point,Point][])stripe(mesh,'Fremont exit painted splitter hatch',[top,bottom],.010);

  // CanadaD, KartaView 366261/2063. The ride takes the photographed green
  // movement. The post foot is estimated from the curb and shadow in the ortho.
  const [x,z]=position([84,402]),[aheadX,aheadZ]=position([99,428]),[backX,backZ]=position([54,473]);
  const yaw=Math.atan2(backX-aheadX,backZ-aheadZ),floor=.045;
  const post=mesh(new THREE.CylinderGeometry(.0039,.0053,.219,8),'#747b76',x,floor+.1095,z);
  post.name='Fremont exit left signal post';
  signalHead(mesh,x,z,floor+.233,yaw,false,'Fremont exit');
  addFarMast(mesh);
}

// Faces are placed independently of their support so both ends of the arm
// can address the ramp. Green is the movement observed in frame 2063.
function signalHead(mesh:Surface,x:number,z:number,y:number,yaw:number,right:boolean,name:string){
  function face(geometry:THREE.BufferGeometry,tint:string,offsetY:number,depth:number,label:string){
    const part=mesh(geometry,tint,x+Math.sin(yaw)*depth,y+offsetY,z+Math.cos(yaw)*depth);
    part.rotation.y=yaw;part.name=name+' '+label;return part;
  }
  face(new THREE.BoxGeometry(.028,.077,.016),'#313b36',0,.006,'signal housing');
  const lens=new THREE.CircleGeometry(.009,12);
  const visor=new THREE.CylinderGeometry(.010,.010,.007,10,1,true,Math.PI/2,Math.PI).rotateX(Math.PI/2);
  for(const h of [-.023,0,.023]){
    face(lens,'#24332d',h,.0143,'signal lens');
    face(visor,'#374139',h,.018,'signal visor');
  }
  const arrow=new THREE.Shape([
    [-.008,0],[0,.0063],[0,.0023],[.007,.0023],[.007,-.0023],[0,-.0023],[0,-.0063],
  ].map(([u,v])=>new THREE.Vector2(right?-u:u,v)));
  const green=face(new THREE.ShapeGeometry(arrow),'#90eac2',-.023,.0147,'illuminated '+(right?'right':'left')+' arrow');
  green.userData.signLight=[.10,.92,.47];
}

function addFarMast(mesh:Surface){
  // The post stands in the sidewalk opening between the two planting strips.
  // 2025 8 cm ortho in the same crop as the paint; 2023 city lidar constrains
  // both arms. s points northwest along Fremont, t southwest over the roadway.
  const [x,z]=position([624,260]),[ax,az]=position([624-70.4,260-71.1]);
  const along=new THREE.Vector3(ax-x,0,az-z).normalize();
  const toward=new THREE.Vector3(along.z,0,-along.x);
  const yaw=Math.atan2(toward.x,toward.z),base=new THREE.Vector3(x,.045,z);
  const at=(s:number,t:number,h:number)=>base.clone().addScaledVector(along,s*.06)
    .addScaledVector(toward,t*.06).addScaledVector(up,h*.06);
  const up=new THREE.Vector3(0,1,0);
  function rod(a:THREE.Vector3,b:THREE.Vector3,lower:number,upper:number,name:string){
    const delta=b.clone().sub(a),mid=a.clone().lerp(b,.5);
    const part=mesh(new THREE.CylinderGeometry(upper*.06,lower*.06,delta.length(),8),'#989e95',mid.x,mid.y,mid.z);
    part.quaternion.setFromUnitVectors(up,delta.normalize());part.name='Fremont far '+name;
  }
  function plate(s:number,t:number,h:number,w:number,height:number,thick:number,tint:string,name:string){
    const p=at(s,t,h),part=mesh(new THREE.BoxGeometry(w*.06,height*.06,thick*.06),tint,p.x,p.y,p.z);
    part.rotation.y=yaw;part.name='Fremont far '+name;return part;
  }
  rod(at(0,0,0),at(0,0,9.40),.16,.088,'combination pole');
  const headArm=[[0,5.15],[2.4,5.88],[4.3,6.48],[6.2,6.85],[8.7,7.08],[10.75,7.08]];
  for(let i=1;i<headArm.length;i++){
    const [a,y]=headArm[i-1],[b,h]=headArm[i];
    rod(at(a,0,y),at(b,0,h),.094-.004*i,.090-.004*i,'signal arm');
  }
  const lampArm=[[0,9.32],[1.35,9.96],[2.65,10.42],[3.68,10.63],[4.72,10.64]];
  for(let i=1;i<lampArm.length;i++){
    const [a,y]=lampArm[i-1],[b,h]=lampArm[i];
    rod(at(0,a,y),at(0,b,h),.076-.006*i,.070-.006*i,'streetlight arm');
  }
  const crown=at(0,4.95,10.62),body=mesh(new THREE.SphereGeometry(1,12,5,0,Math.PI*2,0,Math.PI/2),'#87938d',crown.x,crown.y,crown.z);
  body.scale.set(.0135,.007,.029);body.rotation.y=yaw;body.name='Fremont far streetlight housing';
  const rim=mesh(new THREE.CircleGeometry(1,12).rotateX(Math.PI/2),'#6d7770',crown.x,crown.y,crown.z);
  rim.rotation.y=yaw;rim.scale.set(.0135,1,.029);rim.name='Fremont far streetlight underside';
  const lamp=mesh(new THREE.CircleGeometry(1,12).rotateX(Math.PI/2),'#f5dfae',crown.x,crown.y-.0003,crown.z);
  lamp.rotation.y=yaw;lamp.scale.set(.0118,1,.0245);
  ferryWalkLens(lamp,'Fremont far streetlight lens',.66,.72,true);
  // Photographic left-to-right order: left arrow at the outer tip, then a
  // right arrow near the middle and a second right arrow beside the pole.
  for(const [s,h,right,label] of [[10.65,7.04,false,'outer'],[5.95,6.70,true,'middle'],[-.38,3.80,true,'post']] as const){
    rod(at(s===-.38?0:s,0,h),at(s,.19,h),.05,.045,'signal mount');
    const p=at(s,.19,h);signalHead(mesh,p.x,p.z,p.y,yaw,right,'Fremont far '+label);
  }
  // The blade hangs below the arm, parallel to Fremont. Its lettering faces
  // traffic approaching the turn, above the orange entry in the dusk photo.
  for(const [s,h] of [[1.7,5.67],[3.7,6.28]])rod(at(s,0,h),at(s,0,5.12),.022,.022,'blade hanger');
  plate(2.70,0,4.95,2.58,.43,.052,'#37634e','Fremont Street blade');
  const label=at(2.70,.032,4.85),assembly=new StreetAssembly();
  assembly.label('Fremont Street',0,0,0,.012,'#f4f0da');
  const lettering=mesh(assembly.parts[0].geometry,'#f4f0da',label.x,label.y,label.z);
  lettering.rotation.y=yaw;lettering.name='Fremont far street blade lettering';
}
