import * as T from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import {FacadePanels,type FacadePoint} from './facade-panels.ts';
import fontData from './harbor-font.json' with {type:'json'};
import paving from '../public/data/fremont-bus-plaza.json' with {type:'json'};

import {plazaPoint} from './fremont-station-frame.ts';
export {plazaPoint};

type Tile={vertices(points:FacadePoint[],color:string):number;indices:number[];roadClass:number};
const remainders:Record<string,number[][][][]>=paving.remainder;
export function fremontPlazaRemainder(kind:string,index:number){return remainders[kind+index];}
const pigment:Record<string,string>={street:'#899692',walk:'#cac6b3',walkLip:'#d1cbb6',walkFace:'#aeaa9f',apron:'#a09f96',stripe:'#e4e2d7',platform:'#b7b4a9',warning:'#c8a24c',curb:'#aca99f'};

export function addFremontPlazaPaving(tile:Tile,warningTile:Tile){
  const uv:number[]=[],prior=tile.roadClass;tile.roadClass=1;warningTile.roadClass=1;
  for(const [kind,ids] of Object.entries(paving.faces)){
    const points:FacadePoint[]=[],local=new Map<number,number>(),warning=kind==='warning';
    for(const id of ids){
      if(local.has(id))continue;
      const [s,d,h]=paving.vertices[id];
      local.set(id,points.length);points.push(plazaPoint(s,d,h));
      if(warning)uv.push(2048+s/(1.66*.0254),d/(1.66*.0254));
    }
    const target=warning?warningTile:tile;
    const first=target.vertices(points,pigment[kind]);
    for(const id of ids)target.indices.push(first+local.get(id)!);
  }
  tile.roadClass=prior;
  return uv;
}

const font=new FontLoader().parse(fontData);
function cabinet(f:FacadePanels,s:number,d:number,w:number,depth:number,lo:number,hi:number,ink:string){
  const p=(i:number,j:number,h:number)=>plazaPoint(s+i*depth/2,d+j*w/2,h);
  for(const [a,b,c,e] of [[-1,-1,-1,1],[-1,1,1,1],[1,1,1,-1],[1,-1,-1,-1]]){
    f.quad(p(a,b,lo),p(c,e,lo),p(c,e,hi),p(a,b,hi),ink);
  }
  f.quad(p(-1,-1,hi),p(-1,1,hi),p(1,1,hi),p(1,-1,hi),ink);
}
function label(f:FacadePanels,text:string,px:number,d:number,h:number,size:number,side:number,ink:string){
  for(const shape of font.generateShapes(text,size)){
    const {shape:outer,holes}=shape.extractPoints(2),faces=T.ShapeUtils.triangulateShape(outer,holes);
    const pts=[...outer,...holes.flat()];
    for(const [a,b,c] of faces){
      const p=(k:number)=>plazaPoint(px,d-side*pts[k].x,h+pts[k].y);
      f.triangle(p(a),p(b),p(c),ink);
    }
  }
}
// PD2 street-level passenger pylons; broad cabinets face the Fremont
// approach. The public contract gives cabinet dimensions. Keep display faces
// dark and avoid assigning a destination to an unscheduled vehicle.
type Bay='A'|'B'|'C'|'D'|'E';
const bayRoutes:Record<Bay,string>={A:'101 / 120',B:'5 / 5R',C:'38R / 714',D:'38',E:'7 / 25'};
function pylon(f:FacadePanels,s:number,d:number,bay:Bay){
  const base=.15,w=.7112,depth=.3556,top=base+2.64;
  cabinet(f,s,d,w,depth,base,top-.305,'#343738');
  cabinet(f,s,d,w,depth,top-.305,top,'#e0e0d4');
  for(const side of [-1,1]){
    const at=s+side*(depth/2+.001);
    const face=(left:number,right:number,lo:number,hi:number,color:string)=>{
      const point=(x:number,y:number)=>plazaPoint(at,d-side*x,y);
      f.quad(point(left,lo),point(right,lo),point(right,hi),point(left,hi),color);
    };
    if(side>0){
      face(-.28,.28,base+.75,base+.99,'#394a4d');
      face(-.28,.28,base+.99,base+1.00,'#82918d');
      face(-.28,.28,base+1.00,base+1.81,'#394a4d');
    }else{
      face(-.16,.16,base+1.46,base+1.81,'#c7c8bd');
      const route=bayRoutes[bay],size=route.length>2?.043:.082;
      label(f,route,at+side*.004,d+side*(route.length*size*.31),base+1.58,size,side,'#374543');
    }
    const ix=at+side*.001;
    label(f,'Bay',ix,d-side*.120,top-.111,.060,side,'#262c2d');
    label(f,bay,ix,d-side*.140,top-.272,.132,side,'#202627');
    label(f,bay==='A'?'GGT':'MUNI',ix,d+side*.299,top-.130,.068,side,bay==='A'?'#687c64':'#a44847');
  }
}
function rail(f:FacadePanels,s:number,d:number,length:number){
  const ink='#8a9090',r=.027;
  function tube(a:T.Vector3,b:T.Vector3){
    const axis=b.clone().sub(a).normalize(),u=new T.Vector3(1,0,0),v=new T.Vector3().crossVectors(axis,u);
    const ring=(p:T.Vector3,i:number)=>{
      const ang=i*Math.PI/3;
      const q=p.clone().addScaledVector(u,Math.cos(ang)*r).addScaledVector(v,Math.sin(ang)*r);
      return plazaPoint(q.x,q.z,q.y);
    };
    for(let i=0;i<6;i++)f.quad(ring(a,i),ring(a,i+1),ring(b,i+1),ring(b,i),ink);
  }
  const y=.15,top=y+.94;
  const p=(d0:number,h:number)=>new T.Vector3(s,h,d+d0);
  tube(p(0,y),p(0,top));tube(p(0,top),p(length,top));tube(p(length,top),p(length,y));
}
// A1-4306 column grids. The uprights share the measured islands with the
// steep V-shaped street-edge struts. Height meets the existing soffit. The
// diameters and slope of the rakes are fitted to Mishalov’s Fremont photograph.
function column(f:FacadePanels,s:number,d:number,ds:number,dd:number,r:number){
  const rings=(t:number,i:number)=>plazaPoint(s+t*ds+r*Math.cos(i*Math.PI/5),d+t*dd+r*Math.sin(i*Math.PI/5),.15+t*(12.45-.15));
  for(let i=0;i<10;i++)f.quad(rings(0,i),rings(1,i),rings(1,i+1),rings(0,i+1),'#c6c8be');
}
function fixtureOffset(d:number){
  const {origin,scale}=paving.fixtureFit;
  return origin+(d-origin)*scale;
}
export function fremontPlazaFixtures(){
  const f=new FacadePanels();
  for(const [bay,d] of [['A',-23.8],['B',-13],['C',1.3],['D',17.2],['E',24.7]] as const)pylon(f,bay==='C'?21.8:26,fixtureOffset(d),bay);
  rail(f,10.7,fixtureOffset(14.8),1.8);rail(f,10.6,fixtureOffset(.1),2.1);
  for(const s of [13.5,25.7,38.7,51.6,64.6]){
    for(const d of [-11.2,-1.3,5.7,15.6])column(f,s,fixtureOffset(d),0,0,.46);
  }
  // The west pair on each outside island is visible in the field photographs.
  for(const [d,out] of [[18.5,5.4],[-14.9,-5.4]]){
    for(const ds of [-1.8,1.8])column(f,13.5,fixtureOffset(d),ds,out,.39);
  }
  const material=new T.MeshStandardMaterial({vertexColors:true}),g=f.mesh(material).geometry;
  material.dispose();g.userData.paintVertices=true;
  return g;
}
