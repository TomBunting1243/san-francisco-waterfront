import * as THREE from 'three';
import {bayReliefPosition} from './bay-relief.ts';
import {addFremontLanePaint} from './fremont-exit-lane-paint.ts';
import {fremontLandingSeam} from './approach-road.ts';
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
  function face(geometry:THREE.BufferGeometry,tint:string,height:number,depth:number,name:string){
    const part=mesh(geometry,tint,x+Math.sin(yaw)*depth,floor+height,z+Math.cos(yaw)*depth);
    part.rotation.y=yaw;part.name=name;return part;
  }
  face(new THREE.BoxGeometry(.028,.077,.016),'#313b36',.233,.006,'Fremont exit signal housing');
  const lens=new THREE.CircleGeometry(.009,12);
  const visor=new THREE.CylinderGeometry(.010,.010,.007,10,1,true,Math.PI/2,Math.PI)
    .rotateX(Math.PI/2);
  for(const h of [.210,.233,.256]){
    face(lens,'#24332d',h,.0143,'Fremont exit signal lens');
    face(visor,'#374139',h,.018,'Fremont exit signal visor');
  }
  const arrow=new THREE.Shape([
    [-.008,0],[0,.0063],[0,.0023],[.007,.0023],[.007,-.0023],[0,-.0023],[0,-.0063],
  ].map(([u,v])=>new THREE.Vector2(u,v)));
  const green=face(new THREE.ShapeGeometry(arrow),'#90eac2',.210,.0147,'Fremont exit illuminated left arrow');
  green.userData.signLight=[.10,.92,.47];
}
