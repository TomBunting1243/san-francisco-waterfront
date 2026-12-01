import * as THREE from 'three';
import type {createPeople} from './people.ts';
import {FacadePanels,type FacadePoint} from './facade-panels.ts';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import harborFont from './harbor-font.json' with {type:'json'};
import {sfMap} from './sf-map.ts';

type Point=[number,number];
type Pane={x:number;y:number;z:number;ry:number;w:number;h:number};
type Building={id:number;p:number[][]};
const base=288645263,wing=1550628439,tower=1550628438;
const paint=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.77});
const brick='#b48169',returnBrick='#aa775f',reveal='#805e50',seal='#544d47';
const glass=['#485960','#52626a','#53646c','#40535b'];
const family=sfMap.buildings.filter(b=>[base,wing,tower].includes(b.id));
// SF 2024 8-cm orthophoto and 2023 USGS 1.5-m DSM: terrace, roof and parapet
// are separate surfaces. The nominal mapped heights overstate the main slab
// and leave too large a jump from the upper south terrace to the main roof.
const lowerDeck=1.275,upperDeck=4.073,mainDeck=4.357,lobby=.335;
const lowerRim=1.328,upperRim=4.132,mainRim=4.423;
// The leasing floor plans preserve the individually angled glazing facets.
// https://www.201spear.info/availabilities.html
// https://cwg-p-001.sitecorecontenthub.cloud/api/public/content/201Spear_Bro?v=bebace48
// https://sfplanning.s3.amazonaws.com/sfmea/2011.1122E_DEIR1.pdf

function ring(points:number[][]):Point[]{
  const pts=points.slice(0,-1) as Point[];
  // Remove mapped intermediate vertices on a single plane, retaining the teeth.
  const out=pts.filter((b,i)=>{
    const a=pts[(i+pts.length-1)%pts.length],c=pts[(i+1)%pts.length];
    const area=Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]));
    return area/Math.hypot(c[0]-a[0],c[1]-a[1])>.006;
  });
  const area=out.reduce((v,a,i)=>{const b=out[(i+1)%out.length];return v+a[0]*b[1]-b[0]*a[1]},0);
  return area>0?out:out.reverse();
}
function inside(x:number,z:number,points:number[][]){
  let hit=false;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit;
  }
  return hit;
}
function cap(batch:FacadePanels,ps:Point[],y:number,tint:string,down=false){
  const path=ps.map(([x,z])=>new THREE.Vector2(x,z));
  for(const [i,j,k] of THREE.ShapeUtils.triangulateShape(path,[])){
    const pos=(n:number):FacadePoint=>[ps[n][0],y,ps[n][1]];
    batch.triangle(pos(i),pos(down?j:k),pos(down?k:j),tint);
  }
}
function prism(batch:FacadePanels,points:Point[],bottom:number,top:number,wall:string,roof:string,sides=batch){
  const poly=ring([...points,points[0]]);
  for(const [i,a] of poly.entries()){
    const b=poly[(i+1)%poly.length];
    sides.quad([a[0],bottom,a[1]],[a[0],top,a[1]],[b[0],top,b[1]],[b[0],bottom,b[1]],wall);
  }
  cap(batch,poly,top,roof);
}

// JackPav, KartaView sequence 11605, frame 1542, 2 August 2016. The
// numbered pier faces Spear. A dark shop sits below a continuous brick head.
// https://kartaview.org/details/11605/1542/track-info
// SF Planning locates the shopfronts, Spear lobby and separate garage access:
// https://commissions.sfplanning.org/cpcpackets/75%20Howard%20Street%20Draft%20EIR.pdf
function cornerShop(batch:FacadePanels,masonry:FacadePanels,a:Point,b:Point,onSpear:boolean){
  const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),ux=dx/len,uz=dz/len;
  const width=onSpear?1.12:.77,top=.245,setback=-.043;
  const at=(s:number,y:number,d:number):FacadePoint=>[a[0]+ux*s+uz*d,y,a[1]+uz*s-ux*d];
  const face=(l:number,r:number,lo:number,hi:number,d:number,tint:string)=>
    (tint===brick?masonry:batch).quad(at(l,lo,d),at(l,hi,d),at(r,hi,d),at(r,lo,d),tint);
  const start=onSpear?len-width:0,end=start+width;
  const cornerPier=.173,outerPier=.076;
  const l=start+(onSpear?outerPier:cornerPier),r=end-(onSpear?cornerPier:outerPier);
  const faceDepth=0;
  face(start,l,.027,lobby,faceDepth,brick);face(r,end,.027,lobby,faceDepth,brick);
  face(l,r,top,lobby,faceDepth,brick);
  // End return where the thicker street wall meets the older open colonnade.
  const outer=onSpear?start:end;
  const edge=[at(outer,.027,0),at(outer,lobby,0),at(outer,lobby,-.075),at(outer,.027,-.075)] as const;
  if(onSpear)masonry.quad(edge[3],edge[2],edge[1],edge[0],returnBrick);
  else masonry.quad(...edge,returnBrick);
  // The brick jambs turn into the actual recessed shop opening, leaving all
  // components inside the surveyed facade line and the sidewalk clear.
  masonry.quad(at(l,.027,faceDepth),at(l,top,faceDepth),at(l,top,setback),at(l,.027,setback),returnBrick);
  masonry.quad(at(r,.027,setback),at(r,top,setback),at(r,top,faceDepth),at(r,.027,faceDepth),returnBrick);
  batch.quad(at(l,top,faceDepth),at(r,top,faceDepth),at(r,top,setback),at(l,top,setback),returnBrick);
  const panes=onSpear?6:4,step=(r-l)/panes,frame='#404748';
  for(let j=0;j<panes;j++){
    const s=l+j*step,t=s+step,door=onSpear&&j===3;
    face(s,t,.038,top,setback,door?'#3a4948':j%3===1?'#435352':'#3c4a4c');
    face(s,t,.183,top,setback+.0006,j%2?'#46555a':'#465354');
    face(s,s+.005,.038,top,setback+.0018,frame);
    face(s,t,.028,.039,setback+.002,'#77736b');
    if(door){
      face(s,t,.168,.174,setback+.0022,frame);
      face(s+.011,s+.014,.083,.112,setback+.0025,'#aaa897');
    }
  }
  face(l,r,.177,.183,setback+.0025,frame);
  // The shop head and large numbered pier share the coursed brick finish.
  for(const y of [top+.016,top+.039,top+.062])
    face(l,r,y,y+.0013,faceDepth+.0005,'#a5725d');
  const pierStart=onSpear?r:start,pierEnd=onSpear?end:l;
  for(let y=.045;y<lobby-.005;y+=.011)face(pierStart,pierEnd,y,y+.00065,.0004,'#ab7c65');
  if(onSpear){
    const text=new THREE.ShapeGeometry(new FontLoader().parse(harborFont).generateShapes('201',.035),3);
    text.computeBoundingBox();
    const positions=text.getAttribute('position'),index=text.index!,middle=(text.boundingBox!.max.x+text.boundingBox!.min.x)/2;
    const vertex=(i:number)=>at(end-cornerPier/2-(positions.getX(i)-middle),top+.006+positions.getY(i),.0008);
    for(let i=0;i<index.count;i+=3)
      batch.triangle(vertex(index.getX(i)),vertex(index.getX(i+1)),vertex(index.getX(i+2)),'#b1afa0');
    text.dispose();
  }
  return {start,end};
}

type LoungeSeat={x:number;y:number;z:number;seatHeight:number;bearing:number;armrest:{x:number;y:number;z:number;amount:number}};
export function spearLoungeGuest(people:ReturnType<typeof createPeople>,slot:number,seat:LoungeSeat){
  const pose={amount:1,height:seat.seatHeight,footReach:.037,pace:0};
  people.hide(slot);
  return (time:number,hour:number,eyeX:number,eyeZ:number,hovered:number)=>{
    if(hour<8||hour>=18||(eyeX-seat.x)**2+(eyeZ-seat.z)**2>14**2){
      if(!people.isHidden(slot))people.hide(slot);
      return;
    }
    const wave=hovered===slot?1:0;
    people.update(slot,seat.x,seat.z,time,1,seat.y,wave,true,seat.bearing,undefined,pose,0,wave?undefined:seat.armrest);
  };
}
export const spearLobbyGlassName='201 Spear / entrance glazing and canopy';
const entryGlass=new THREE.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.14,
  roughness:.24,metalness:.12,side:THREE.DoubleSide,depthWrite:false});
entryGlass.forceSinglePass=true;
const entryStart=.285,entryEnd=.651,entryCenter=.4725;

// Rubio's frames 01 and 02 (June 4, 2015) show three glazed structural bays,
// a canopy over the middle one, a walnut screen and a pale stone threshold.
// The OSM pier spacing fixes the horizontal scale. Depths, furniture and
// practical lighting are fitted to the two photographs.
// https://www.brereton.com/201-spear
function spearLobby(root:THREE.Group,shell:FacadePanels,lights:FacadePanels,grid:number[],glazing:FacadePanels,c:Point,d:Point){
  const length=Math.hypot(d[0]-c[0],d[1]-c[1]),tx=(d[0]-c[0])/length,tz=(d[1]-c[1])/length;
  const unit=.06,grade=.045,span=length/unit;
  const x=c[0]+entryCenter*(d[0]-c[0]),z=c[1]+entryCenter*(d[1]-c[1]);
  const p=(s:number,depth:number,h:number):FacadePoint=>[x+unit*(tx*s-tz*depth),grade+unit*h,z+unit*(tz*s+tx*depth)];
  const left=(entryStart-entryCenter)*span,right=(entryEnd-entryCenter)*span,half=span/16;
  function front(f:FacadePanels,s:number,t:number,dep:number,h:number,k:number,color:string){
    f.quad(p(s,dep,h),p(s,dep,k),p(t,dep,k),p(t,dep,h),color);
  }
  function horizontal(f:FacadePanels,s:number,t:number,a:number,b:number,h:number,color:string,down=false){
    const q=[p(s,a,h),p(s,b,h),p(t,b,h),p(t,a,h)] as const;
    if(down)f.quad(q[3],q[2],q[1],q[0],color);else f.quad(...q,color);
  }
  function block(f:FacadePanels,s:number,t:number,a:number,b:number,h:number,k:number,color:string,top=color){
    front(f,s,t,a,h,k,color);front(f,t,s,b,h,k,color);
    f.quad(p(s,b,h),p(s,b,k),p(s,a,k),p(s,a,h),color);
    f.quad(p(t,a,h),p(t,a,k),p(t,b,k),p(t,b,h),color);
    horizontal(f,s,t,a,b,k,top);
  }
  function lit(level:number,late:number,cool:number){
    while(grid.length/4<lights.positions.length/3)grid.push(level,late,-12,cool);
  }
  const rear=4.7,ceiling=4.06;
  const hall=1.48,endHall=8.3;
  // The paired street doors look through to the second pair in frame 01.
  // The continuous pale wall belongs to the flanking rooms only.
  function wall(s:number,t:number,depth:number){
    for(const [h,k,low,high] of [[0,2.9,.17,.36],[2.9,3.76,.36,.55],[3.76,ceiling,.55,.75]]){
      front(lights,s,t,depth,h,k,'#d6cfc1');
      for(const level of [low,high,high,low])grid.push(level,.63,-12,.16);
    }
  }
  wall(left,-hall,rear);wall(hall,right,rear);
  function side(s:number,a:number,b:number,towardPositive:boolean){
    const q=[p(s,a,0),p(s,b,0),p(s,b,ceiling),p(s,a,ceiling)] as const;
    if(towardPositive)lights.quad(q[3],q[2],q[1],q[0],'#cbc1af');else lights.quad(...q,'#cbc1af');
    lit(.28,.60,.22);
  }
  side(left,0,rear,true);side(right,0,rear,false);
  side(-hall,rear,endHall,true);side(hall,rear,endHall,false);
  horizontal(lights,-hall,hall,rear,endHall,0,'#b4afa2');lit(.11,.62,.21);
  horizontal(lights,-hall,hall,rear,endHall,ceiling,'#e0d8c7',true);lit(.46,.63,.17);
  front(lights,-hall,hall,endHall,0,ceiling,'#525c59');lit(.075,.50,.36);
  for(const s of [-1,0,1])block(lights,s-.03,s+.03,endHall-.08,endHall-.02,0,2.35,'#777c76');
  block(lights,-1.05,1.05,endHall-.08,endHall-.02,2.29,2.35,'#777c76');lit(.16,.58,.26);
  horizontal(lights,left,right,0,rear,ceiling,'#e5ddce',true);lit(.62,.68,.16);
  for(const s of [-hall,hall]){
    horizontal(lights,s-.065,s+.065,.52,endHall-.1,ceiling-.028,'#fff2cb',true);lit(1.46,.70,.10);
  }
  for(const [s,t] of [[left+.12,-hall-.14],[hall+.14,right-.12]]){
    horizontal(lights,s,t,rear-.34,rear-.16,ceiling-.026,'#fff2cf',true);lit(1.28,.66,.12);
  }
  // The municipal Spear-side walk ends at this straight inner edge. Fit the
  // two ends of the pale entry deck to it at sidewalk grade without overlap.
  const municipalDepth=(s:number)=>{
    const [xx,,zz]=p(s,0,0),slope=(-11.769+10.995)/(-26.480+31.699);
    return (-10.995+slope*(xx+31.699)-zz)/(unit*(tx+slope*tz));
  };
  lights.quad(p(left,municipalDepth(left),0),p(left,rear,0),p(right,rear,0),p(right,municipalDepth(right),0),'#d1c7b0');lit(.055,.58,.26);
  for(let s=left+.9;s<right-.4;s+=1.9)horizontal(shell,s,s+.30,-.75,-.17,.0025,'#807b70');
  // Rubio's oblique view places the conversation group between the glass
  // and the freestanding blades; the work counter is in the opposite bay.
  horizontal(lights,3.15,7.85,.48,2.44,.006,'#43434a');lit(.043,.61,.47);
  function chair(s:number,depth:number,facing:number){
    const back=s-facing*.43;
    block(lights,s-.38,s+.38,depth-.40,depth+.40,.008,.13,'#4d4943');lit(.047,.61,.20);
    block(lights,s-.47,s+.47,depth-.46,depth+.46,.13,.43,'#cdc4b6','#e4daca');lit(.32,.63,.27);
    block(lights,back-.07,back+.07,depth-.45,depth+.45,.43,.79,'#c1b7ab','#ddd3c7');
    for(const t of [depth-.46,depth+.35])block(lights,s-.40,s+.40,t,t+.11,.43,.64,'#c6bbaf','#ded4c5');
    lit(.24,.64,.21);
    const [x,y,z]=p(s,depth,0);
    const [ax,ay,az]=p(s+facing*.17,depth-.405,.65);
    return {x,y,z,seatHeight:.43*unit,bearing:Math.atan2(facing*tz,facing*tx),
      armrest:{x:ax,y:ay,z:az,amount:1}};

  }
  root.userData.spearLoungeSeat=chair(6.95,1.22,-1);
  chair(4.08,1.52,1);
  const bowlS=5.47,bowlD=1.47;
  const rim=(i:number,r:number,h:number)=>p(bowlS+r*Math.cos(i*Math.PI/6),bowlD+r*Math.sin(i*Math.PI/6),h);
  for(let i=0;i<12;i++){
    for(const [a,b,h,k,color,level] of [[.28,.50,.009,.20,'#786544',.11],[.50,.49,.20,.34,'#a08759',.23],[.49,.39,.34,.39,'#cfb67e',.36]] as const){
      lights.quad(rim(i,a,h),rim(i,b,k),rim(i+1,b,k),rim(i+1,a,h),color);lit(level,.61,.14);
    }
    lights.triangle(rim(i+1,.39,.39),rim(i,.39,.39),p(bowlS,bowlD,.39),'#a89873');lit(.17,.59,.19);
  }
  for(let i=0;i<12;i++){
    const s=2.73+i*.49;
    block(lights,s,s+.155,2.62,2.76,0,3.62,'#493428','#765d43');lit(.048,.61,.12);
  }
  const work=-half*2;
  block(lights,work-1.5,work+1.5,2.48,3.02,.85,.95,'#796655','#ab9580');lit(.20,.60,.19);
  for(const s of [work-1.32,work+1.32])block(lights,s-.06,s+.06,2.53,2.91,0,.85,'#625c53');
  lit(.09,.58,.21);
  // Dark transverse bar in the flanking windows; slimmer center rails at
  // the tops of the two leaves. All glass starts at the stone threshold.
  const metal='#4b5051',leaf=.90;
  for(const [s,t] of [[left,-half],[-half,half],[half,right]]){
    const center=s===-half;
    const cuts=center?[s,-leaf,0,leaf,t]:[s,(s+t)/2,t];
    for(let i=1;i<cuts.length;i++){
      const l=cuts[i-1],r=cuts[i],door=center&&l>=-leaf&&r<=leaf;
      front(glazing,l+.018,r-.018,door?.065:0,.02,ceiling,'#aabbb8');
      block(shell,l-.014,l+.025,-.038,.035,0,ceiling,metal);
      if(door){
        front(shell,l+.02,r-.02,.044,.025,.12,'#7b817e');
        front(shell,l+.02,r-.02,.041,2.15,2.23,metal);
        const grip=l===0?.11:-.11;
        block(shell,grip-.018,grip+.018,-.025,.042,.84,1.20,'#b0afa2');
      }
    }
    block(shell,s,t,-.060,.015,center?2.23:2.01,center?2.30:2.22,metal);
    block(shell,s,t,-.04,.025,0,.046,metal);
  }
  // Four glazed panels slope gently back to the building. Tubular hangers
  // connect the projecting steel edge to the masonry above it.
  const outer=-3.04,canopyH=4.47,inner=-.04,hAt=(d:number)=>canopyH+.024*(d-inner);
  const w=half+.19;
  for(let i=0;i<4;i++){
    const s=-w+i*w/2,t=s+w/2;
    glazing.quad(p(s+.012,outer,hAt(outer)),p(s+.012,inner,hAt(inner)),p(t-.012,inner,hAt(inner)),p(t-.012,outer,hAt(outer)),'#b7d6da');
  }
  function beam(s:number,a:number,h:number,b:number,k:number,r:number,color:string){
    const hlen=Math.hypot(b-a,k-h),oy=(b-a)*r/hlen,od=-(k-h)*r/hlen;
    const ends=[[a,h],[b,k]].map(([depth,y])=>[p(s-r,depth+od,y+oy),p(s+r,depth+od,y+oy),p(s+r,depth-od,y-oy),p(s-r,depth-od,y-oy)]);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;shell.quad(ends[0][i],ends[1][i],ends[1][j],ends[0][j],color);
    }
  }
  for(let i=0;i<=4;i++){
    const s=-w+i*w/2;
    beam(s,outer,hAt(outer)-.092,inner,hAt(inner)-.092,.067,'#858e8f');
    if(i===0||i===4)beam(s,outer+.08,hAt(outer)+.01,-.16,5.56,.022,'#8f9795');
  }
  block(shell,-w-.065,w+.065,outer-.06,outer+.01,hAt(outer)-.16,hAt(outer)+.015,'#8b9696');
}

function arcade(root:THREE.Group,batch:FacadePanels,masonry:FacadePanels,b:Building,lights:FacadePanels,grid:number[],glazing:FacadePanels){
  const corners=[41,61,102,122].map(i=>b.p[i]) as Point[];
  const recess:Point[]=corners.map(([x,z])=>[-27.82+(x+27.82)*.922,-10.61+(z+10.61)*.869]);
  cap(batch,recess,lobby,'#7e6556');
  // Spear is the inland long side. The lobby sightline passes between the
  // square brick columns to clear glass and a divided pair of doors.
  for(const [i,a] of corners.entries()){
    const b=corners[(i+1)%4],c=recess[i],d=recess[(i+1)%4];
    const len=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/len,uz=(b[1]-a[1])/len;
    const shop=i===1||i===2?cornerShop(batch,masonry,a,b,i===1):undefined;
    const cols=i%2?8:4;
    for(let n=0;n<cols;n++){
      const f=(n+.28)/cols,px=a[0]+(b[0]-a[0])*f,pz=a[1]+(b[1]-a[1])*f;
      if(shop&&f*len>shop.start&&f*len<shop.end)continue;
      const cx=c[0]+(d[0]-c[0])*f,cz=c[1]+(d[1]-c[1])*f;
      const centerX=px*.67+cx*.33,centerZ=pz*.67+cz*.33;
      const footprint:Point[]=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>
        [centerX+.04*(u*ux-v*uz),centerZ+.04*(u*uz+v*ux)]);
      prism(batch,footprint,.025,lobby,brick,brick,masonry);
    }
    const frame=(t:number,y:number,offset=.002):FacadePoint=>[c[0]+(d[0]-c[0])*t+offset*uz,y,c[1]+(d[1]-c[1])*t-offset*ux];
    const spans=i===1?[[0,entryStart],[entryEnd,1]]:[[0,1]];
    for(const [l,r] of spans){
      batch.quad(frame(l,.025,0),frame(l,lobby,0),frame(r,lobby,0),frame(r,.025,0),'#46595c');
      batch.quad(frame(l,.202),frame(l,.209),frame(r,.209),frame(r,.202),seal);
    }
    for(let k=1;k<cols*3;k++){
      const t=k/(cols*3),w=.002/len;
      if(i===1&&t>entryStart&&t<entryEnd)continue;
      batch.quad(frame(t-w,.03),frame(t-w,lobby),frame(t+w,lobby),frame(t+w,.03),seal);
    }
    if(i===1)spearLobby(root,batch,lights,grid,glazing,c,d);
  }
}

function roofPlant(batch:FacadePanels){
  // Rectified aerial shows a chamfered service enclosure, including two
  // framed gray roof panels at opposite ends. Their glazing is unconfirmed.
  const ox=-27.47,oz=-10.74,ux=.992,uz=-.126;
  const point=(x:number,z:number):Point=>[ox+x*ux-z*uz,oz+x*uz+z*ux];
  const poly:Point[]=[[-.92,-.20],[-.83,-.31],[.79,-.31],[.91,-.21],[.91,.17],[.79,.29],[-.80,.29],[-.92,.18]];
  prism(batch,poly.map(([x,z])=>point(x,z)),mainDeck,4.69,'#998c7e','#aea99a');
  const rect=(x:number,z:number,w:number,d:number):Point[]=>
    [[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>point(x+a*w/2,z+b*d/2));
  for(const [center,count] of [[-.68,1],[.69,2]]){
    prism(batch,rect(center,0,.235,.34),4.69,4.728,'#7a786d','#686e69');
    for(let i=0;i<count;i++)for(let j=0;j<3;j++){
      const yy=-.15+(i+.5)*.30/count;
      cap(batch,rect(center-.102+(j+.5)*.204/3,yy,.062,.30/count-.012),4.731,'#98a4a0');
    }
  }
  for(const [x,z,w,d,h] of [[-.29,.12,.10,.09,.052],[.30,-.12,.19,.115,.047],[.14,.11,.11,.065,.064],[-.18,-.14,.19,.09,.07]])
    prism(batch,rect(x,z,w,d),4.69,4.69+h,'#9b978a','#bdb8aa');
}

export function add201Spear(b:Building,root:THREE.Group,windows:Pane[]){
  if(b.id!==base&&b.id!==wing&&b.id!==tower)return false;
  const podium=b.id===base,high=b.id===tower,ps=ring(b.p),batch=new FacadePanels();
  const deck=podium?lowerDeck:high?mainDeck:upperDeck,rim=podium?lowerRim:high?mainRim:upperRim;
  const bottom=podium?lobby:lowerDeck,floors=podium?4:high?13:12;
  const pitch=(deck-bottom)/floors;
  const rooms=new FacadePanels(),glazing=new FacadePanels(),grid:number[]=[];
  const masonry=podium?new FacadePanels():batch;
  if(podium){arcade(root,batch,masonry,b,rooms,grid,glazing);cap(batch,ps,lobby,'#92705d',true);}
  const upper=family.filter(p=>p.id!==base&&p.id!==b.id);
  for(const [i,a] of ps.entries()){
    const c=ps[(i+1)%ps.length],dx=c[0]-a[0],dz=c[1]-a[1],len=Math.hypot(dx,dz);
    const nx=dz/len,nz=-dx/len;
    const at=(s:number,y:number,d=0):FacadePoint=>[a[0]+dx*s/len+nx*d,y,a[1]+dz*s/len+nz*d];
    const face=(l:number,r:number,lo:number,hi:number,d:number,color:string)=>
      (color===brick||color===returnBrick?masonry:batch).quad(at(l,lo,d),at(l,hi,d),at(r,hi,d),at(r,lo,d),color);
    const [mx,,mz]=at(len/2,0,.014),[ix,,iz]=at(len/2,0,-.014);
    const abuts=upper.some(p=>inside(mx,mz,p.p));
    if(!podium&&!high&&abuts)continue;
    const startsAt=high&&abuts?upperDeck:bottom;
    if(len<.115){
      face(0,len,startsAt,deck,0,returnBrick);
    }else{
      const jamb=.012,back=-.010;
      face(0,jamb,startsAt,deck,0,brick);face(len-jamb,len,startsAt,deck,0,brick);
      for(let row=0;row<floors;row++){
        const y=bottom+row*pitch,end=y+pitch;
        if(end<=startsAt)continue;
        const lo=Math.max(startsAt,y),sill=Math.max(lo,y+pitch*.13),head=end-pitch*.15;
        if(head<=lo){face(jamb,len-jamb,lo,end,0,brick);continue;}
        if(sill>lo)face(jamb,len-jamb,lo,sill,0,brick);
        face(jamb,len-jamb,head,end,0,brick);
        batch.quad(at(jamb,sill),at(jamb,head),at(jamb,head,back),at(jamb,sill,back),reveal);
        batch.quad(at(len-jamb,sill,back),at(len-jamb,head,back),at(len-jamb,head),at(len-jamb,sill),reveal);
        batch.quad(at(jamb,sill,back),at(len-jamb,sill,back),at(len-jamb,sill),at(jamb,sill),brick);
        batch.quad(at(jamb,head),at(len-jamb,head),at(len-jamb,head,back),at(jamb,head,back),reveal);
        face(jamb,len-jamb,sill,head,back,glass[(row+i)%glass.length]);
        if((i+3*row)%8===0){
          const [x,wy,z]=at(len/2,(sill+head)/2,back+.002);
          windows.push({x,y:wy,z,ry:Math.atan2(nx,nz),w:(len-2*jamb)*.93,h:(head-sill)*.93});
        }
      }
    }
    if(podium&&upper.some(p=>inside(ix,iz,p.p)))continue;
    face(0,len,deck,rim,0,brick);
    if(!high&&len>.115){
      const bed=(s:number,d:number):Point=>{const [x,,z]=at(s,deck,d);return [x,z];};
      const footprint=[bed(.010,-.024),bed(len-.014,-.024),bed(len-.030,-.057),bed(.023,-.055)];
      // Green strips inside the two south terrace parapets in the aerial and
      // the penthouse architect's photos. Preserve the clear paved center.
      prism(batch,footprint,deck,deck+.020,'#958671',i%3?'#87906c':'#979574');
    }
    // Narrow coping and inside face keep the outdoor terraces visibly open.
    batch.quad(at(0,rim,-.019),at(len,rim,-.019),at(len,rim),at(0,rim),'#bd9279');
    batch.quad(at(len,deck,-.019),at(len,rim,-.019),at(0,rim,-.019),at(0,deck,-.019),returnBrick);
  }
  cap(batch,ps,deck,high?'#c5bdad':'#c4baaa');
  if(high)roofPlant(batch);
  const mesh=batch.mesh(paint);mesh.name='201 Spear '+(podium?'arcade and south terrace':high?'brick tower':'upper south terrace');
  root.add(mesh);
  if(podium){
    const clay=masonry.mesh(paint);
    clay.name='201 Spear / brick piers and spandrels';
    const p=clay.geometry.getAttribute('position'),course=new Float32Array(p.count*4);
    // Rubio's oblique shows half-lapped brick turning the square piers.
    // Three nominal courses per 8 inches. Phase follows both axes so the
    // four faces of each street pier meet at the same course and brick end.
    const a=b.p[61],c=b.p[102],span=Math.hypot(c[0]-a[0],c[1]-a[1]);
    const tx=(c[0]-a[0])/span,tz=(c[1]-a[1])/span,unit=.06*.2032;
    for(let i=0;i<p.count;i+=4){
      const x=p.getX(i),z=p.getZ(i);
      const phase=((x-a[0])*(tx-tz)+(z-a[1])*(tz+tx))/unit;
      const dx=p.getX(i+2)-x,dz=p.getZ(i+2)-z,length=Math.hypot(dx,dz);
      const sign=dx*(tx-tz)+dz*(tz+tx)>=0?1:-1;
      for(let j=i;j<i+4;j++){
        const along=((p.getX(j)-x)*dx+(p.getZ(j)-z)*dz)/length;
        course[j*4]=phase+sign*along/unit;
        course[j*4+1]=(p.getY(j)-.045)*3/unit;
        course[j*4+2]=-2;
        course[j*4+3]=-1;
      }
    }
    clay.geometry.setAttribute('facadeGrid',new THREE.BufferAttribute(course,4));
    mesh.add(clay);
    const room=rooms.mesh(paint);room.name='201 Spear / lounge and reception';
    room.geometry.setAttribute('facadeGrid',new THREE.Float32BufferAttribute(grid,4));mesh.add(room);
    const panes=glazing.mesh(entryGlass);panes.name=spearLobbyGlassName;panes.castShadow=false;root.add(panes);
  }
  return true;
}
