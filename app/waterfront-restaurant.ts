import * as THREE from 'three';
import {footprintGeometry} from './sf-map.ts';
import {staticBoxes} from './static-boxes.ts';

type AddMesh=(geometry:THREE.BufferGeometry,color:string,x:number,y:number,z:number,parent:THREE.Object3D)=>THREE.Mesh;

// 2023 USGS B23 elevations relative to the modeled promenade. The raised
// rear wing falls outside the street-block survey.
const threshold=.031,scale=.06;
export const restaurantStreetRoof=threshold+10.81*scale;
export const restaurantCoping=threshold+11.10*scale;
const lip=threshold+5.18*scale;
const revealDepth=.026;
export const restaurantFasciaHeight=.036;

export function addWaterfrontRestaurantShell(root:THREE.Group,plan:number[][],rearRoof:number,mesh:AddMesh){
  const shell=footprintGeometry(plan,restaurantStreetRoof);
  const {position,normal}=shell.attributes;
  // Set back the backing triangles behind each registered elevation.
  // The original roof edge and the outer planes of the side walls stay put.
  for(let i=0;i<position.count;i++){
    const west=normal.getZ(i)<-.99&&position.getZ(i)<-1.6;
    const south=normal.getX(i)<-.99&&position.getX(i)<32;
    if(west||south){
      position.setXYZ(i,position.getX(i)-revealDepth*normal.getX(i),position.getY(i),position.getZ(i)-revealDepth*normal.getZ(i));
    }
  }
  mesh(shell,'#d6d2be',0,0,0,root);
  // The four consecutive corners between the two re-entrant shoulders of
  // the mapped T form the original rear wing (way 32016321).
  const wing=plan.slice(3,7);
  mesh(footprintGeometry(wing,rearRoof-restaurantStreetRoof),'#d6d2be',0,restaurantStreetRoof,0,root);
}

/** West frontage of way 32016321. Stations run left to right in the
 * Bentley-Raymond leasing photograph published in March 2026. The Rivera
 * photograph of 6 September 2012 confirms the two flanking groups. */
export function addWaterfrontRestaurantFront(face:THREE.Group,width:number,mesh:AddMesh){
  const box=staticBoxes(mesh,face);
  face.translateZ(-revealDepth);
  const wall=revealDepth,plaster='#d6d2be',trim='#dedbca';
  // Frontal crop: the promenade is row 407 and the soffit is row 174.
  // Scale the window controls against the measured street-block coping.
  const soffit=restaurantCoping-restaurantFasciaHeight;
  const level=(row:number)=>threshold+(407-row)/233*(soffit-threshold);
  const x=(station:number)=>(station-.5)*width;
  const panel=(left:number,right:number,bottom:number,top:number,back:number,front:number,color:string)=>
    box((right-left)*width,top-bottom,front-back,x((left+right)/2),(top+bottom)/2,(back+front)/2,color);
  const lower=[[.100,.161],[.211,.273],[.411,.469],[.526,.584],[.722,.784],[.835,.898]];
  const upper=[[.056,.178],[.194,.318],[.685,.810],[.823,.949]];
  function openings(spans:number[][],bottom:number,top:number,upstairs:boolean){
    let last=0;
    for(const [left,right] of spans){
      panel(last,left,bottom,top,0,wall,plaster);
      // Recessed opaque pigment and physical reveals. The shell at local
      // depth zero backs the glass. The door recesses are deeper than the sash.
      const front=upstairs?.013:.003;
      panel(left,right,bottom,top,0,front,upstairs?'#435758':'#384947');
      if(upstairs)panel(left,right,level(209),level(206),front,front+.004,'#576260');
      last=right;
    }
    panel(last,1,bottom,top,0,wall,plaster);
  }
  const doorHead=lip-.007,sill=level(247),head=level(193);
  panel(0,1,0,threshold,0,wall,plaster);
  openings(lower,threshold,doorHead,false);
  panel(0,1,doorHead,sill,0,wall,plaster);
  openings(upper,sill,head,true);
  panel(0,1,head,soffit,0,wall,plaster);
  box(width+.12,restaurantFasciaHeight,.060,0,soffit+restaurantFasciaHeight/2,wall+.030,trim);

  // These masonry piers carry the shallow courses on each side of the two
  // lateral window groups. The broad spandrel beneath each group stays plain.
  const joints:number[]=[];
  for(const [left,right] of [[0,.054],[.319,.367],[.635,.683],[.951,1]]){
    for(const row of [196,214,231,248,265,282,299,316,333,350,367,384]){
      const l=x(left),r=x(right),b=level(row+1),t=level(row),z=wall+.001;
      joints.push(l,b,z,r,b,z,r,t,z, l,b,z,r,t,z,l,t,z);
    }
  }

  const courseLines=new THREE.BufferGeometry();
  courseLines.setAttribute('position',new THREE.Float32BufferAttribute(joints,3));
  courseLines.computeVertexNormals();
  mesh(courseLines,'#c0bfb0',0,0,0,face);

  // Closed cloth wedge. The oblique establishes the triangular cheeks and
  // narrow valance. The ten low B23 returns lie 1.12–1.65 m outboard.
  const halfWidth=.133*width,fold=lip+.016,front=wall+1.4*scale;
  const vertices=[
    -halfWidth,head,wall, halfWidth,head,wall, -halfWidth,fold,front, halfWidth,fold,front,
    -halfWidth,lip,front, halfWidth,lip,front, -halfWidth,lip,wall, halfWidth,lip,wall,
  ];
  const cloth=new THREE.BufferGeometry();
  const triangles=[
    0,2,3, 0,3,1, 2,4,5, 2,5,3, // slope and valance
    4,6,7, 4,7,5, 6,0,1, 6,1,7, // underside and mounting face
    0,6,4, 0,4,2, 1,3,5, 1,5,7, // left and right cheeks
  ];
  // Per-face normals keep the folded edge crisp in the watercolor pass.
  cloth.setAttribute('position',new THREE.Float32BufferAttribute(triangles.flatMap(i=>vertices.slice(3*i,3*i+3)),3));
  cloth.computeVertexNormals();
  mesh(cloth,'#343c3a',0,0,0,face);
}

/** The south oblique published in March 2026 and the 2025 legacy filing
 * (pp. 10–11) show two three-light ribbons in a shallow continuous recess. */
export function addWaterfrontRestaurantSouthEnd(face:THREE.Group,width:number,mesh:AddMesh){
  const box=staticBoxes(mesh,face),field=-.003,glass=-.007;
  const outer='#d6d2be',stone='#cdc5ae',sash='#536267';
  const height=(metres:number)=>threshold+metres*scale;
  const panel=(left:number,right:number,bottom:number,top:number,depth:number,color:string)=>{
    const back=-revealDepth;
    box((right-left)*width,top-bottom,depth-back,((left+right)/2-.5)*width,(bottom+top)/2,(back+depth)/2,color);
  };
  const soffit=restaurantCoping-restaurantFasciaHeight;
  const left=.093,right=.907,fieldHead=height(9.10);
  panel(0,left,0,soffit,0,outer);
  panel(right,1,0,soffit,0,outer);
  panel(left,right,fieldHead,soffit,0,outer);
  box(width,restaurantFasciaHeight,.06,0,restaurantCoping-restaurantFasciaHeight/2,.03,'#dedbca');

  let lastHead=0;
  for(const [fraction,sillMetres,headMetres] of [[.46,3.35,5.10],[.53,6.60,8.76]]){
    const start=(1-fraction)/2,end=1-start,sill=height(sillMetres),head=height(headMetres);
    panel(left,right,lastHead,sill,field,stone);
    panel(left,start,sill,head,field,stone);
    panel(end,right,sill,head,field,stone);
    panel(start,end,sill,head,glass,'#43585e');
    const clearWidth=width*fraction;
    for(const side of [-1,1])box(.006,head-sill,.003,side*clearWidth/4,(sill+head)/2,glass+.0015,sash);

    // B23 resolves an upper projection of 0.33–0.43 m; the lower scan
    // mixes lip and wall. Both photo views show a single hood per ribbon.
    const tip=.37*scale,hoodWidth=clearWidth+.022;
    const section=new THREE.Shape();
    section.moveTo(field,0);
    section.lineTo(tip,-.002);
    section.lineTo(tip,.002);
    section.lineTo(field,.016);
    section.closePath();
    const hood=new THREE.ExtrudeGeometry(section,{depth:hoodWidth,bevelEnabled:false});
    hood.rotateY(-Math.PI/2);
    mesh(hood,'#414746',hoodWidth/2,head,0,face);
    lastHead=head;
  }
  panel(left,right,lastHead,fieldHead,field,stone);
}
