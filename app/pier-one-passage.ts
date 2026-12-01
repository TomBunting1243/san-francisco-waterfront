import * as THREE from 'three';
import {staticBoxes} from './static-boxes.ts';

type Factory=(geometry:THREE.BufferGeometry,color:string,x:number,y:number,z:number,parent:THREE.Group)=>THREE.Mesh;
type Pane=(x:number,y:number,z:number,w:number,h:number,parent:THREE.Group)=>void;

const centerX=13.72,half=.175;
const center=12.1-centerX,left=center-half,right=center+half;
const spring=.297,rise=.032,faceZ=.04;
const lightOffsets=[-.1215,-.0405,.0405,.1215];
const lightWidth=.044,lightSill=.400,lightHead=.515;

// The fitted recess crosses the intermediate collinear vertex on the OSM
// street face. Its hidden termination represents the limit of the photo fit.
export function pierOneShellPlan(plan:number[][]){
  const start=centerX-half,end=centerX+half,rear=-1.54;
  const out:number[][]=[plan[0]];
  for(let i=1;i<plan.length;i++){
    const [a,z0]=plan[i-1],[b,z1]=plan[i];
    if(z0< -1.7 && z1< -1.7 && b>a){
      const zAt=(x:number)=>z0+(z1-z0)*(x-a)/(b-a);
      if(a<start && b>=start)out.push([start,zAt(start)],[start,rear]);
      if(a<end && b>=end)out.push([end,rear],[end,zAt(end)]);
      if(b>start && b<end)continue;
    }
    out.push(plan[i]);
  }
  return out;
}

export function addPierOneBulkhead(front:THREE.Group,mesh:Factory,stone:string,ivory:string){
  const box=staticBoxes(mesh,front);
  const width=3.9,wall=new THREE.Shape();
  wall.moveTo(-width/2,0);wall.lineTo(left,0);wall.lineTo(left,spring);
  wall.quadraticCurveTo(center,spring+2*rise,right,spring);
  wall.lineTo(right,0);wall.lineTo(width/2,0);wall.lineTo(width/2,1);
  wall.lineTo(-width/2,1);wall.closePath();
  for(const offset of lightOffsets){
    const x=center+offset,w=lightWidth/2,p=new THREE.Path();
    p.moveTo(x-w,lightSill);p.lineTo(x-w,lightHead);p.lineTo(x+w,lightHead);
    p.lineTo(x+w,lightSill);p.closePath();wall.holes.push(p);
  }
  mesh(new THREE.ExtrudeGeometry(wall,{depth:.62,bevelEnabled:false,curveSegments:8}),stone,0,0,faceZ-.62,front);
  // The original full-width belts crossed the opening and four upper lights.
  // Retain their exact extents away from the smooth panel in the north bay.
  function belt(span:number,h:number,d:number,y:number,z:number,color:string){
    for(const [a,b] of [[-span/2,-1.887],[-1.35,span/2]])
      box(b-a,h,d,(a+b)/2,y,z,color);
  }
  belt(width+.10,.055,.14,.06,.07,ivory);
  belt(width+.10,.055,.14,.49,.07,ivory);
  for(const y of [.94,1.02])box(width+.10,.055,.14,0,y,.07,ivory);
  for(let y=.12;y<.91;y+=.10)belt(width,.009,.013,y,.049,'#b8aa92');
}

export function addPierOnePassage(front:THREE.Group,mesh:Factory,pane:Pane,ivory:string){
  const box=staticBoxes(mesh,front);
  // Rivera (2012) and Sanfranman59 (2008) show four narrow lights above
  // the segmental head. Reuse the two window-batch slots from this bay.
  for(const [index,offset] of lightOffsets.entries()){
    const x=center+offset,y=(lightSill+lightHead)/2,h=lightHead-lightSill;
    if(index===1||index===2)pane(x,y,.005,lightWidth,h,front);
    else box(lightWidth,h,.018,x,y,.005,'#35545b');
    box(lightWidth,.005,.007,x,lightHead-.043,.018,'#4a5450');
  }
  const rim=new THREE.Shape(),trim=.011;
  rim.moveTo(left-trim,.031);rim.lineTo(left-trim,spring+.005);
  rim.quadraticCurveTo(center,spring+2*rise+trim,right+trim,spring+.005);
  rim.lineTo(right+trim,.031);rim.lineTo(right,.031);rim.lineTo(right,spring);
  rim.quadraticCurveTo(center,spring+2*rise,left,spring);rim.lineTo(left,.031);rim.closePath();
  mesh(new THREE.ExtrudeGeometry(rim,{depth:.012,bevelEnabled:false,curveSegments:8}),ivory,0,0,faceZ,front);

  // One angled masonry reveal per side. The projected edge is distinct from
  // the overhead ironwork and the inset wall seen in both street photographs.
  const back=-.197,inset=.025;
  for(const sign of [-1,1]){
    const x=center+sign*half;
    const shape=new THREE.Shape();
    shape.moveTo(x,-faceZ);shape.lineTo(x-sign*inset,-back);shape.lineTo(x,-back);shape.closePath();
    const geometry=new THREE.ExtrudeGeometry(shape,{depth:spring-.031,bevelEnabled:false});
    geometry.rotateX(-Math.PI/2);
    mesh(geometry,'#aea58f',0,.031,0,front);
  }

  // Dark iron follows the shallow head, above the clear street-level view.
  const transom=new THREE.Shape();transom.moveTo(left+.009,spring-.004);
  transom.lineTo(right-.009,spring-.004);
  transom.quadraticCurveTo(center,spring+2*rise-.011,left+.009,spring-.004);transom.closePath();
  mesh(new THREE.ExtrudeGeometry(transom,{depth:.009,bevelEnabled:false,curveSegments:8}),'#464b43',0,0,-.009,front);
  box(2*half-.018,.009,.015,center,spring-.005,-.004,'#55584e');
  addPassageApproach(front,mesh);
  // The rear view is unresolved. A shaded inset wall and two dark glazed
  // sections reproduce the documented near field without an axial sky slit.
  box(2*half,.32,.025,center,.212,back-.028,'#686454');
  for(const dx of [-.083,.062]){
    box(.062,.171,.012,center+dx,.166,back-.009,'#33413f');
    box(.005,.171,.009,center+dx,.166,back+.001,'#50574f');
  }
}

// B23 records rising ground from the public approach to the old rail bay.
// Sections start inside the existing curb receivers. The two flanks feather
// back into the shared street mesh, and the center meets the mapped pier slab.
function addPassageApproach(front:THREE.Group,mesh:Factory){
  const stations=[
    [13.405,-2.105,0],[13.545,-2.165,1],[13.72,-2.245,1],
    [13.817,-2.135,1],[13.895,-2.105,1],[14.032,-2.060,0],
  ];
  const positions:number[]=[],indices:number[]=[];
  for(const [x,start,weight] of stations){
    // Pier 1 mapped front edge turns slightly at X13.817.
    const deck=x<=13.817
      ? -1.851+(x-12.262)*.028/(13.817-12.262)
      : -1.823+(x-13.817)*.008/(14.047-13.817);
    for(const [z,y] of [[start,.031],[-1.935,.050],[deck-.0275,.0565],[deck,.060]]){
      positions.push(12.1-x,.031+(y-.031)*weight,-1.84-z);
    }
  }
  for(let i=0;i<stations.length-1;i++){
    for(let j=0;j<3;j++){
      const k=i*4+j;
      indices.push(k,k+1,k+5);
      // The outermost companion triangle lies entirely on the existing walk.
      if(i!==stations.length-2 || j!==0)indices.push(k,k+5,k+4);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  mesh(geometry,'#aea999',0,0,0,front);
}
