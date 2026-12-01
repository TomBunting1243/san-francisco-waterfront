import {pier31Eave,pier31SideParapet} from './pier31-roof-section.ts';
import {addPier31RoofMonitors} from './pier31-roof-monitors.ts';
import {ShapeUtils} from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import fontData from './harbor-font.json' with {type:'json'};
import {harborDatum} from './water-surface.ts';

// Pier 31 from the water, Steven Lek, 24 June 2019 (Commons file 86442520).
// Fractions along the measured end wall and reveal depths are photographic fits.
type Paint = readonly [number, number, number];
type Surface = {
  vertex(x:number, y:number, z:number, color:Paint):number;
  triangle(a:number,b:number,c:number):void;
  quad(a:number,b:number,c:number,d:number):void;
};
type Point = [station:number, height:number, outward:number];

// Linear vertex colors in the district tile's existing byte palette.
const stucco:Paint=[158,152,133], coping:Paint=[114,111,100], lavender:Paint=[89,98,128];
const blue:Paint=[39,69,103], glass:Paint=[32,49,50], mullion:Paint=[66,76,72];
const concrete:Paint=[108,103,88], timber:Paint=[45,44,37];

export function addPier31ShedEnd(s:Surface,roof:number){
  addPier31RoofMonitors(s);
  const left=[94.13,10.79], right=[96.07,10.06];
  const dx=right[0]-left[0],dz=right[1]-left[1],span=Math.hypot(dx,dz);
  function vertex([u,y,d]:Point,c:Paint){
    return s.vertex(left[0]+u*dx-d*dz/span,y,left[1]+u*dz+d*dx/span,c);
  }
  function face(a:Point,b:Point,c:Point,d:Point,tone:Paint){
    s.quad(vertex(a,tone),vertex(b,tone),vertex(c,tone),vertex(d,tone));
  }
  function panel(a:number,b:number,lo:number,hi:number,d:number,tone:Paint){
    face([a,lo,d],[b,lo,d],[b,hi,d],[a,hi,d],tone);
  }
  // A continuous concrete lip rests on weathered piles behind its fascia.
  const deck=harborDatum.pierDeck,lip=.155;
  face([0,deck,lip],[1,deck,lip],[1,deck,0],[0,deck,0],concrete);
  panel(0,1,deck-.046,deck,lip,timber);
  for(const u of [0,1]){
    const a:Point=[u,deck,0],b:Point=[u,deck,lip],c:Point=[u,deck-.046,lip],d:Point=[u,deck-.046,0];
    if(u===0)face(a,b,c,d,timber);else face(d,c,b,a,timber);
  }
  for(let j=0;j<13;j++){
    const a=(j+.2)/13,b=(j+.60)/13;
    panel(a,b,-.48,deck-.046,lip-.012,timber);
    face([b,-.48,lip-.012],[b,-.48,.066],[b,deck-.046,.066],[b,deck-.046,lip-.012],timber);
    face([a,-.48,.066],[a,-.48,lip-.012],[a,deck-.046,lip-.012],[a,deck-.046,.066],timber);
  }
  // Three recessed glazed fields. Only the larger centre opening has a curved head.
  for(const [a,b,l,r,central] of [[0,.343,.129,.244,false],[.343,.657,.399,.601,true],[.657,1,.756,.871,false]] as const){
    const sill=deck+(central?.087:.15),spring=roof-(central?.171:.217),depth=-.019;
    const wall=(a:number,b:number)=>{
      panel(a,b,deck,deck+.136,0,blue);
      panel(a,b,deck+.136,roof-.13,0,central?stucco:lavender);
      panel(a,b,roof-.13,roof-.067,0,central?stucco:blue);
      panel(a,b,roof-.067,roof,0,stucco);
    };
    wall(a,l);wall(r,b);panel(l,r,deck,sill,0,blue);
    face([l,sill,0],[r,sill,0],[r,sill,depth],[l,sill,depth],coping);
    for(const u of [l,r]){
      const q:Point=[u,sill,0],v:Point=[u,spring,0],w:Point=[u,spring,depth],z:Point=[u,sill,depth];
      if(u===l)face(q,z,w,v,coping);else face(v,w,z,q,coping);
    }
    const head=(t:number)=>spring+(central?.047*4*t*(1-t):0);
    const count=central?8:4;
    for(let j=0;j<count;j++){
      const u=l+(r-l)*j/count,v=l+(r-l)*(j+1)/count,h=head(j/count),k=head((j+1)/count);
      if(central)face([u,h,0],[v,k,0],[v,roof,0],[u,roof,0],stucco);
      else{
        panel(u,v,h,roof-.13,0,lavender);
        panel(u,v,roof-.13,roof-.067,0,blue);
        panel(u,v,roof-.067,roof,0,stucco);
      }
      face([u,h,depth],[v,k,depth],[v,k,0],[u,h,0],coping);
      face([u,sill,depth],[v,sill,depth],[v,k,depth],[u,h,depth],glass);
      if(j)panel(u-.001,u+.001,sill,h,depth+.002,mullion);
    }
    for(let i=1;i<=3;i++){
      const y=sill+(spring-sill)*i/4;panel(l,r,y,y+.005,depth+.003,mullion);
    }
  }
  const font=new FontLoader().parse(fontData);
  function inscription(text:string,center:number,y:number,size:number,tone:Paint){
    const outlines=font.generateShapes(text,size).map(shape=>shape.extractPoints(2));
    const width=Math.max(...outlines.flatMap(({shape})=>shape.map(p=>p.x)));
    for(const {shape,holes} of outlines){
      const triangles=ShapeUtils.triangulateShape(shape,holes);
      const ids=[shape,...holes].flat().map(p=>vertex([center+(p.x-width/2)/span,y+p.y,.002],tone));
      for(const [a,b,c] of triangles)s.triangle(ids[a],ids[b],ids[c]);
    }
  }
  inscription('WELCOME',.173,roof-.121,.046,stucco);
  inscription('HOME',.829,roof-.121,.046,stucco);
  inscription('31',.5,roof-.077,.040,glass);
  // The gable wall has a shore-facing back below its cap. Its masonry
  // continues into the pitched skin and returns to both side parapets.
  const back=-.061,nose=.009,soffit=roof-.014;
  function endFace(u:number,lo:number,hi:number,front:number,toNorth:boolean){
    const a:Point=[u,lo,front],b:Point=[u,lo,back],c:Point=[u,hi,back],d:Point=[u,hi,front];
    if(toNorth)face(a,b,c,d,coping);else face(d,c,b,a,coping);
  }
  for(const [a,b,h,k] of [[0,.343,0,0],[.343,.5,.016,.055],[.5,.657,.055,.016],[.657,1,0,0]]){
    const y=roof+h+.01,z=roof+k+.01;
    face([a,roof-.014,.009],[b,roof-.014,.009],[b,z,.009],[a,y,.009],coping);
    face([a,y,.009],[b,z,.009],[b,z,-.061],[a,y,-.061],stucco);
    face([b,pier31Eave,back],[a,pier31Eave,back],[a,y,back],[b,z,back],coping);
    face([a,soffit,0],[b,soffit,0],[b,soffit,nose],[a,soffit,nose],coping);
  }
  for(const u of [0,1]){
    endFace(u,pier31SideParapet,soffit,0,u===1);
    endFace(u,soffit,roof+.01,nose,u===1);
  }
  endFace(.343,roof+.01,roof+.026,nose,false);
  endFace(.657,roof+.01,roof+.026,nose,true);
}

// North loading elevation. Bay photograph by xiquinhosilva, 6 May 2017:
// https://commons.wikimedia.org/wiki/File:36051-San-Francisco_(31282583058).jpg
// Jamb stations (metres from the mural corner) fit the 2024 orthophoto's
// square monitor corners. Only the visible 107 m establishes opening positions.
const loadingDoors=[
  [14.9,19.9],[30.9,35.6],[44.6,49.5],[60.4,64.9],[73.8,78.5],[89,93.5],[102.4,106.8],
];
const loadingSash=[
  [11.1,13.9],[21.3,24.6],[26.7,29.5],[36.9,40],[41,43.8],[51,54.1],[56,58.9],
  [66.1,69.3],[70.2,73.1],[80,83],[84.9,87.7],[94.4,97.4],[98.2,101.2],
];
const loadingWall:Paint=[137,136,123],loadingTrim:Paint=[116,115,105];
const shutter:Paint=[61,65,62],shutterSlat:Paint=[74,78,74],sashGlass:Paint=[65,77,77];

export function addPier31NorthWall(s:Surface,bayBottom:number,shoreBottom:number){
  const x=96.07,z=10.06,dx=91.19-x,dz=-2.79-z;
  const length=Math.hypot(dx,dz),metres=length/.06;
  function v(station:number,y:number,depth:number,color:Paint){
    return s.vertex(x+station/metres*dx-depth*dz/length,y,z+station/metres*dz+depth*dx/length,color);
  }
  function panel(a:number,b:number,lo:number,hi:number,d:number,color:Paint){
    s.quad(v(a,lo,d,color),v(b,lo,d,color),v(b,hi,d,color),v(a,hi,d,color));
  }
  function shelf(a:number,b:number,y:number,front:number,back:number,c:Paint){
    s.quad(v(a,y,front,c),v(b,y,front,c),v(b,y,back,c),v(a,y,back,c));
  }
  function jamb(u:number,lo:number,hi:number,front:number,back:number){
    s.quad(v(u,lo,front,loadingTrim),v(u,hi,front,loadingTrim),v(u,hi,back,loadingTrim),v(u,lo,back,loadingTrim));
  }
  // The surveyed quay slab under this long apron finishes at y=.04 (survey-shore.ts).
  const deck=.04,wallHeight=pier31SideParapet-deck;
  s.quad(v(0,bayBottom,0,loadingWall),v(metres,shoreBottom,0,loadingWall),
    v(metres,deck,0,loadingWall),v(0,deck,0,loadingWall));
  // Partition each elevation strip so no underlying generic window or room
  // lighting shows through the recess. Past the image boundary use plain massing.
  function row(openings:number[][],lo:number,hi:number,door:boolean){
    let last=0;
    for(const [a,b] of openings){
      panel(last,a,lo,hi,0,loadingWall);
      const depth=door?-.014:-.009;
      panel(a,b,lo,hi,depth,door?shutter:sashGlass);
      jamb(a,lo,hi,depth,0);jamb(b,lo,hi,0,depth);
      shelf(a,b,lo,0,depth,loadingTrim);shelf(a,b,hi,depth,0,loadingTrim);
      if(door){
        for(const h of [.22,.45,.68,.89]){
          const y=lo+(hi-lo)*h;panel(a,b,y,y+.002,depth+.001,shutterSlat);
        }
      }else{
        const mid=(a+b)/2;
        panel(mid-.042,mid+.042,lo,hi,depth+.001,mullion);
        panel(a,b,(lo+hi)/2,(lo+hi)/2+.004,depth+.002,mullion);
        shelf(a,b,lo,.006,0,coping);
      }
      last=b;
    }
    panel(last,metres,lo,hi,0,loadingWall);
  }
  const doorHead=deck+wallHeight*.57,sill=deck+wallHeight*.66,head=deck+wallHeight*.86;
  row(loadingDoors,deck,doorHead,true);
  panel(0,metres,doorHead,sill,0,loadingWall);
  row(loadingSash,sill,head,false);
  panel(0,metres,head,pier31SideParapet-.015,0,loadingWall);
  shelf(0,metres,pier31SideParapet-.015,0,.008,loadingTrim);
  panel(0,metres,pier31SideParapet-.015,pier31SideParapet,.008,loadingTrim);
  shelf(0,metres,pier31SideParapet,.008,0,coping);
}
