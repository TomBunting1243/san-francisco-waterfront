import * as THREE from 'three';
import type {Font} from 'three/examples/jsm/loaders/FontLoader.js';
import {FacadePanels,type FacadePoint} from './facade-panels.ts';

type Building={id:number;p:number[][]};
type NightWindow={x:number;y:number;z:number;ry:number;w:number;h:number};
type Wall=(u:number,h:number,out?:number)=>FacadePoint;
const feet=.3048*.06,ground=.045,roof=75,coping=83+4/12;
const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.78});
const plaster='#c5c4b7',limestone='#c1bfae',shadow='#97998f',steel='#516164',glass='#728589';

export function addPhillipsBuilding(b:Building,root:THREE.Group,windows:NightWindow[],font?:Font){
  if(b.id!==114709398)return false;
  const f=new FacadePanels(),[rearNorth,rearSouth,frontSouth,frontNorth]=b.p;
  // The east face on A09.03 abuts First Street. DataSF 01ST CNN 108000
  // lies 14.2 m off this short edge; Tehama runs along the opposite ramp side.
  function point(u:number,d:number,h:number):FacadePoint{
    const a=u/75,t=d/182;
    const coord=(k:number)=>(1-t)*(frontSouth[k]+a*(frontNorth[k]-frontSouth[k]))+
      t*(rearSouth[k]+a*(rearNorth[k]-rearSouth[k]));
    return [coord(0),ground+h*feet,coord(1)];
  }
  const first:Wall=(u,h,out=0)=>point(u,-out,h);
  const south:Wall=(u,h,out=0)=>point(-out,182-u,h);
  const north:Wall=(u,h,out=0)=>point(75+out,u,h);
  const rear:Wall=(u,h,out=0)=>point(75-u,182+out,h);
  function face(w:Wall,a:number,c:number,lo:number,hi:number,color:string,out=0){
    if(c>a&&hi>lo)f.quad(w(a,lo,out),w(c,lo,out),w(c,hi,out),w(a,hi,out),color);
  }
  function lid(a:number,c:number,d:number,e:number,h:number,color:string){
    f.quad(point(a,d,h),point(c,d,h),point(c,e,h),point(a,e,h),color);
  }
  function pane(w:Wall,a:number,c:number,lo:number,hi:number,out:number){
    const [x,y,z]=w((a+c)/2,(lo+hi)/2,out),p=w(0,0),n=w(0,0,1);
    windows.push({x,y,z,ry:Math.atan2(n[0]-p[0],n[2]-p[2]),w:(c-a)*feet,h:(hi-lo)*feet});
  }
  function sash(w:Wall,a:number,c:number,lo:number,hi:number,cols:number,rows:number,night:boolean,arch=0){
    const setback=-.36,edge=.17;
    const head=(u:number)=>hi+arch*(1-((2*u-a-c)/(c-a))**2);
    // Each pane lies behind the steel lattice. Horizontal strokes meet the
    // verticals at a second depth so the two never share a coplanar patch.
    const span=(c-a)/cols;
    const sections=arch?cols:1;
    for(let i=0;i<sections;i++){
      const x=a+i*(c-a)/sections,z=a+(i+1)*(c-a)/sections;
      f.quad(w(x,lo,setback),w(z,lo,setback),w(z,head(z),setback),w(x,head(x),setback),glass);
      f.quad(w(x,head(x)-edge,setback+.09),w(z,head(z)-edge,setback+.09),
        w(z,head(z),setback+.09),w(x,head(x),setback+.09),steel);
      if(arch)f.quad(w(x,head(x)),w(z,head(z)),w(z,hi+arch+.10),w(x,hi+arch+.10),limestone);
      f.quad(w(x,head(x),setback),w(z,head(z),setback),w(z,head(z)),w(x,head(x)),shadow);
    }
    for(let i=0;i<cols;i++){
      const x=a+i*span;
      face(w,x-(i===0?0:edge/2),x+edge/2,lo,head(x),steel,setback+.08);
    }
    face(w,c-edge/2,c,lo,hi,steel,setback+.08);
    for(let j=0;j<rows;j++){
      const y=lo+j*(hi-lo)/rows;
      face(w,a,c,y,y+edge,steel,setback+.12);
    }
    f.quad(w(a,lo,0),w(c,lo,0),w(c,lo,setback),w(a,lo,setback),shadow);
    f.quad(w(a,lo,setback),w(a,lo),w(a,hi),w(a,hi,setback),shadow);
    f.quad(w(c,lo),w(c,lo,setback),w(c,hi,setback),w(c,hi),shadow);
    if(night){
      const row=(hi-lo)/rows;
      // Select actual individual lights so the building's sash remains dark.
      for(const i of [1,2])pane(w,a+i*span+.13,a+(i+1)*span-.13,lo+row+.22,lo+2*row-.10,setback+.035);
    }
  }
  // Studio TMT A09.05. All opening positions come from the drawing's
  // 182-foot south elevation. The two wide unpierced ends remain stucco.
  const southX=(px:number)=>(px-90)/688*182,southY=(py:number)=>(553-py)/317*coping;
  const courses=[[523,547],[482,507],[429,462],[377,410],[328,361],[279,312]];
  let lower=0;
  for(let j=0;j<6;j++){
    const [top,bottom]=courses[j],sill=southY(bottom),head=southY(top);
    face(south,0,182,lower,sill,plaster);let end=0;
    for(const i of (j<4?[1,2,3,4]:[0,1,2,3,4,5])){
      const x=[233,302,370,439,507,575][i],a=southX(x),c=southX(x+57);
      face(south,end,a,sill,head,plaster);sash(south,a,c,sill,head,7,j<2?2:3,(i+2*j)%5===1);end=c;
    }
    face(south,end,182,sill,head,plaster);lower=head;
  }
  const lowCoping=79.2;
  face(south,0,182,lower,lowCoping,plaster);
  face(south,178.1,182,lowCoping,coping,plaster);
  face(south,16,20.2,lowCoping,81.8,plaster);

  // A09.03. The four bays share rusticated piers at grade and fluted
  // vertical piers above the incised name panel. The upper windows arch.
  const levels=[0,10.25,21,36,49,62,75];
  function octagon(w:Wall,u:number,h:number,r:number,out:number,color:string){
    for(let i=0;i<8;i++){
      const p=(k:number)=>w(u+r*Math.cos((k+.5)*Math.PI/4),h+r*Math.sin((k+.5)*Math.PI/4),out);
      f.triangle(w(u,h,out),p(i),p(i+1),color);
    }
  }
  function pier(w:Wall,u:number,half:number,lo:number,hi:number){
    face(w,u-half,u+half,lo,hi,limestone,.36);
    for(const dx of [-.56,0,.56])face(w,u+dx-.06,u+dx+.06,lo,hi-2.7,shadow,.39);
    face(w,u-half,u+half,hi-2.5,hi-2.22,'#d5d1bc',.42);
    for(const [y,r] of [[hi-1.25,.72],[hi-.88,.45]])octagon(w,u,y,r,.43,'#a9a798');
  }
  const starts=[3.9,21.65,39.40,57.15],bayWidth=13.85;
  let last=0;
  for(const [j,a] of starts.entries()){
    const c=a+bayWidth;
    face(first,last,a,0,coping,limestone);
    for(let y=1.5;y<18;y+=2.7)face(first,last,a,y,y+.12,shadow,.045);
    // Shop transoms, shorter side entries, and more open center windows.
    if(j===0||j===3){
      const doorA=j===0?a:c-6.50,doorB=doorA+6.50;
      const jamb:Wall=(u,h,out=0)=>first(u,h,out-1.58);
      const innerA=j===0?doorB:a,innerB=j===0?c:doorA;
      face(first,innerA,innerB,0,3.25,limestone);
      sash(first,innerA,innerB,3.25,18.15,3,2,false);
      face(jamb,doorA,doorB,0,.42,'#656c62');face(jamb,doorA,doorB,8.18,10.1,'#656c62');
      face(jamb,doorA,doorA+.28,.42,8.18,'#656c62');face(jamb,doorB-.28,doorB,.42,8.18,'#656c62');
      sash(jamb,doorA+.28,doorB-.28,.42,8.18,j===0?2:3,2,false);
      f.quad(first(doorA,0),jamb(doorA,0),jamb(doorA,10.1),first(doorA,10.1),shadow);
      f.quad(jamb(doorB,0),first(doorB,0),first(doorB,10.1),jamb(doorB,10.1),shadow);
      f.quad(first(doorA,10.1),first(doorB,10.1),jamb(doorB,10.1),jamb(doorA,10.1),shadow);
      lid(doorA,doorB,0,1.58,.06,limestone);
      face(first,doorA,doorB,10.1,11.46,'#b4b3a4');sash(first,doorA,doorB,11.46,18.15,3,1,false);
      if(j===3){
        face(first,doorA,doorA+.42,0,10.3,limestone,.22);face(first,doorB-.42,doorB,0,10.3,limestone,.22);
        f.triangle(first(doorA-.25,10.1,.25),first(doorB+.25,10.1,.25),first((doorA+doorB)/2,11.52,.25),limestone);
      }
    }else{
      face(first,a,c,0,3.25,limestone);sash(first,a,c,3.25,18.15,4,2,false);
    }
    face(first,a,c,18.15,23.4,limestone);
    for(let floor=2;floor<6;floor++){
      const sill=levels[floor]+(floor===2?2.7:2.5),head=levels[floor+1]-(floor===5?3.48:1.75),arc=floor===5?1.85:0;
      face(first,a,c,floor===2?23.4:levels[floor],sill,limestone);
      sash(first,a,c,sill,head,11,floor===2?6:5,(floor+j)%4===1,arc);
      face(first,a,c,head+(arc?arc+.1:0),levels[floor+1],limestone);
    }
    face(first,a,c,roof,coping,limestone);
    octagon(first,(a+c)/2,78.50,1.46,.06,shadow);octagon(first,(a+c)/2,78.50,1.22,.08,'#cac8b9');
    last=c;
  }
  face(first,last,75,0,coping,limestone);
  for(const x of [1.9,19.7,37.45,55.2,73.0])pier(first,x,1.37,23.4,coping);
  face(first,0,75,18.26,23.23,'#c9c7b8',.08);
  face(first,16.1,58.9,20.05,22.12,'#abae9e',.11);
  if(font){
    const label=new THREE.ShapeGeometry(font.generateShapes('PHILLIPS BUILDING',1),2);
    label.computeBoundingBox();const bounds=label.boundingBox!,p=label.getAttribute('position');
    const pt=(i:number)=>first(17.1+40.8*(p.getX(i)-bounds.min.x)/(bounds.max.x-bounds.min.x),
      20.38+1.36*(p.getY(i)-bounds.min.y)/(bounds.max.y-bounds.min.y),.14);
    const idx=label.index!;
    for(let i=0;i<idx.count;i+=3)f.triangle(pt(idx.getX(i)),pt(idx.getX(i+1)),pt(idx.getX(i+2)),'#73786e');
    label.dispose();
  }
  for(const x of [11.1,63.9]){
    octagon(first,x,21.2,1.38,.13,shadow);octagon(first,x,21.2,.9,.17,limestone);
  }
  // The Tehama frontage has nine restrained industrial bays; the western
  // party wall is largely concealed and has only the exposed high openings.
  for(let j=0;j<9;j++){
    const x=1+j*20,c=x+20,a=x+2.05,b=c-1.65;
    face(north,x,a,0,coping,limestone);face(north,b,c,0,coping,limestone);
    let low=0;
    for(let k=0;k<6;k++){
      const sill=levels[k]+(k<2?1.9:2.55),head=levels[k+1]-1.65;
      face(north,a,b,low,sill,limestone);sash(north,a,b,sill,head,7,k<2?2:3,(j+3*k)%13===0);
      low=head;
    }
    face(north,a,b,low,coping,limestone);
  }
  face(north,0,1,0,coping,limestone);face(north,181,182,0,coping,limestone);
  // A09.02 shows a narrow exposed strip beyond the adjacent building.
  let low=0;
  for(let k=2;k<6;k++){
    const sill=levels[k]+2.55,head=levels[k+1]-1.65;
    face(rear,0,75,low,sill,plaster);face(rear,0,55.5,sill,head,plaster);
    sash(rear,55.5,66.8,sill,head,6,3,false);face(rear,66.8,75,sill,head,plaster);low=head;
  }
  face(rear,0,75,low,lowCoping,plaster);
  function roofBox(a:number,b:number,d:number,e:number,lo:number,hi:number,color:string){
    face((u,h)=>point(u,d,h),a,b,lo,hi,color);
    face((u,h)=>point(b,u,h),d,e,lo,hi,color);
    face((u,h)=>point(a+b-u,e,h),a,b,lo,hi,color);
    face((u,h)=>point(a,e+d-u,h),d,e,lo,hi,color);
    lid(a,b,d,e,hi,'#b5b6ab');
  }
  lid(0,75,0,182,roof,'#a8aba2');
  for(const [w,len,hi] of [[first,75,coping],[south,182,lowCoping],[north,182,coping],[rear,75,lowCoping]] as const){
    f.quad(w(0,hi),w(len,hi),w(len,hi,-.65),w(0,hi,-.65),'#cfcebf');
    face((s,h)=>w(len-s,h,-.65),0,len,roof,hi,shadow);
  }
  // Proposed roof plan A02.07 locates the lift enclosure by the First Street end.
  roofBox(19.6,38.6,26,39,roof,roof+18+1/12,'#abb1ab');
  roofBox(5.5,19.1,19,37.4,roof,84.15,'#b2b5ab');
  roofBox(18.9,39,72.5,108.5,roof,84.4,'#9da39e');
  const m=f.mesh(material);m.name='Phillips Building / First Street, Tehama and Fremont exit';root.add(m);
  return true;
}
