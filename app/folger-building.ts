import * as THREE from 'three';
import type {createPeople} from './people.ts';
import {footprintGeometry,sfMap} from './sf-map.ts';

type Building={id:number;p:number[][]};
type Pane={x:number;y:number;z:number;ry:number;w:number;h:number};
type P=[number,number,number];
const main=192305909,warehouse=192305907;
export const folgerGlassName='Folger · Howard entrance and display glazing';
const threshold=.045,graniteTop=threshold+4*.3048*.06;
const howardFace=sfMap.buildings.find(b=>b.id===main)!.p;
const hx=howardFace[3][0]-howardFace[0][0],hz=howardFace[3][1]-howardFace[0][1],length=Math.hypot(hx,hz);
export function folgerHowardPoint(along:number,out:number,h=0):P{
  return [howardFace[0][0]+.06*(along*hx-out*hz)/length,threshold+.06*h,
    howardFace[0][1]+.06*(along*hz+out*hx)/length];
}
const officeBay=4,chairTop=.072,chairDepth=-.175,deskTop=.095,deskRear=-.151;
const spearStart=howardFace[1],spearDx=howardFace[0][0]-spearStart[0],spearDz=howardFace[0][1]-spearStart[1];
const spearWidth=Math.hypot(spearDx,spearDz),ux=spearDx/spearWidth,uz=spearDz/spearWidth;
const chairAlong=(officeBay+.63)*spearWidth/6;
export function folgerOfficeWorker(people:ReturnType<typeof createPeople>,slot:number){
  const x=spearStart[0]+chairAlong*ux-chairDepth*uz,z=spearStart[1]+chairAlong*uz+chairDepth*ux;
  const bearing=Math.atan2(ux,-uz),seat={amount:1,height:chairTop-threshold,footReach:.029,pace:0};
  const hand={x:0,y:deskTop+.00045,z:0,amount:1};
  people.hide(slot);
  return (time:number,hour:number,eyeX:number,eyeZ:number)=>{
    if(hour<8.5||hour>=17.5||(eyeX-x)**2+(eyeZ-z)**2>14**2){
      if(!people.isHidden(slot))people.hide(slot);
      return;
    }
    // Trace a short line along the sheet, then pause to look up toward
    // the street. The chair faces the window; the soles stay under the desk.
    const glance=THREE.MathUtils.smoothstep(Math.cos(time*.18),.36,.93);
    const along=chairAlong+.007+(1-glance)*.004*Math.sin(time*1.8);
    const d=deskRear+.010;
    hand.x=spearStart[0]+along*ux-d*uz;hand.z=spearStart[1]+along*uz+d*ux;
    people.update(slot,x,z,time,1,threshold,0,true,bearing-.43+.53*glance,undefined,seat,0,hand);
  };
}
export const folgerDoorName='Folger · Howard lobby entrance leaf';
const leafAngle=(fraction:number)=>-THREE.MathUtils.clamp(fraction,0,1)*78*Math.PI/180;
const leafWidth=.054,leafDepth=-.070,pullX=leafWidth-.0075,pullZ=.0028;
export function setFolgerDoorOpen(holder:THREE.Object3D,fraction:number){
  holder.children[0].rotation.y=leafAngle(fraction);
}
export function folgerPullPoint(fraction:number):P{
  const angle=leafAngle(fraction);
  return folgerHowardPoint((length/2-leafWidth+pullX*Math.cos(angle)+pullZ*Math.sin(angle))/.06,
    (leafDepth-pullX*Math.sin(angle)+pullZ*Math.cos(angle))/.06,.061/.06);
}
const entranceGlass=new THREE.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.19,roughness:.27,depthWrite:false,side:THREE.DoubleSide});
entranceGlass.forceSinglePass=true;
const brick='#a26957',rust='#915b4d',lightBrick='#bb8167',granite='#c6bda9',glass='#405653',iron='#3e4948';
const materials=new Map<string,THREE.MeshStandardMaterial>();
function material(color:string){
  if(!materials.has(color))materials.set(color,new THREE.MeshStandardMaterial({color,roughness:.9}));
  return materials.get(color)!;
}
const cube=new THREE.BoxGeometry(1,1,1);
const masonryMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.89});
function box(g:THREE.Group,name:string,c:string,x:number,y:number,z:number,w:number,h:number,d:number){
  const m=new THREE.Mesh(cube,material(c));m.name=name;m.position.set(x,y,z);m.scale.set(w,h,d);g.add(m);return m;
}
function slab(g:THREE.Group,name:string,p:number[][],base:number,top:number,color:string){
  const m=new THREE.Mesh(footprintGeometry(p,top-base),material(color));m.name=name;m.position.y=base;g.add(m);
}
class Masonry{
  positions:number[]=[];colors:number[]=[];indices:number[]=[];
  quad(a:P,b:P,c:P,d:P,color:string){
    const i=this.positions.length/3,tone=material(color).color;
    for(const p of [a,b,c,d]){this.positions.push(...p);this.colors.push(tone.r,tone.g,tone.b);}
    this.indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  rect(l:number,r:number,b:number,t:number,z:number,c:string){
    this.quad([l,b,z],[r,b,z],[r,t,z],[l,t,z],c);
  }
  cuboid(l:number,r:number,b:number,t:number,rear:number,front:number,tint:string){
    const corners:P[]=[[l,b,front],[r,b,front],[r,t,front],[l,t,front]];
    this.rect(l,r,b,t,front,tint);
    this.quad([r,b,rear],[l,b,rear],[l,t,rear],[r,t,rear],tint);
    for(const [i,a] of corners.entries()){
      const q=corners[(i+1)%4];
      this.quad(a,[a[0],a[1],rear],[q[0],q[1],rear],q,tint);
    }
  }
  build(g:THREE.Group,paint=masonryMaterial){
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    geometry.setIndex(this.indices);geometry.computeVertexNormals();
    const m=new THREE.Mesh(geometry,paint);
    m.name='Brick arches, spandrels and opening reveals';g.add(m);return m;
  }
}
class Practical extends Masonry{
  grid:number[]=[];
  panel(a:P,b:P,c:P,d:P,color:string,low:number,high=low,late=.48){
    this.quad(a,b,c,d,color);
    for(const power of [low,low,high,high])this.grid.push(power,late,-12,-.13);
  }
  finish(g:THREE.Group){
    const m=this.build(g);m.name='Folger · arched overlights and recessed lobby';
    m.geometry.setAttribute('facadeGrid',new THREE.Float32BufferAttribute(this.grid,4));
  }
}
function street(root:THREE.Group,name:string,a:number[],b:number[]){
  const g=new THREE.Group(),dx=b[0]-a[0],dz=b[1]-a[1];
  g.name=name;g.position.set(a[0],0,a[1]);g.rotation.y=Math.atan2(-dz,dx);root.add(g);g.updateWorldMatrix(true,false);
  return {g,width:Math.hypot(dx,dz)};
}
function light(out:Pane[],g:THREE.Group,x:number,y:number,z:number,w:number,h:number){
  const p=g.localToWorld(new THREE.Vector3(x,y,z));out.push({x:p.x,y:p.y,z:p.z,ry:g.rotation.y,w,h});
}
function balcony(g:THREE.Group,x:number,y:number,w:number){
  box(g,'Historic iron fire balcony',iron,x,y,.056,w,.008,.083);
  for(const h of [.024,.053])box(g,'Balcony rail',iron,x,y+h,.095,w,.004,.004);
  for(let k=0;k<7;k++)box(g,'Baluster',iron,x+w*(k/6-.5),y+.027,.095,.0035,.052,.0035);
  for(const side of [-1,1]){
    box(g,'Balcony return',iron,x+side*w/2,y+.052,.055,.004,.004,.082);
    const brace=box(g,'Balcony bracket',iron,x+side*w*.36,y-.021,.048,.004,Math.hypot(.041,.073),.005);
    brace.rotation.x=Math.atan2(.073,.041);
  }
}

// The opening is real: glass sits behind a reveal. Wedge-shaped brick voussoirs
// follow the segmental lower heads and the semicircular fifth-floor heads.
function opening(wall:Masonry,g:THREE.Group,out:Pane[],x:number,bottom:number,spring:number,rise:number,half:number,
  l:number,r:number,top:number,z:number,door:boolean,archedLight?:Practical,sideBottom=bottom){
  const paneZ=z-.023,glazing=door?'#414e49':glass;
  wall.rect(l,x-half,sideBottom,top,z,brick);wall.rect(x+half,r,sideBottom,top,z,brick);
  const count=rise>.001?12:1;
  for(let j=0;j<count;j++){
    const u=-1+2*j/count,v=-1+2*(j+1)/count;
    const a=x+u*half,b=x+v*half;
    const ya=spring+rise*Math.sqrt(Math.max(0,1-u*u)),yb=spring+rise*Math.sqrt(Math.max(0,1-v*v));
    wall.quad([a,ya,z],[b,yb,z],[b,top,z],[a,top,z],brick);
    if(archedLight){
      wall.rect(a,b,bottom,spring,paneZ,glazing);
      archedLight.panel([a,spring,paneZ],[b,spring,paneZ],[b,yb,paneZ],[a,ya,paneZ],'#858270',.19,.43,.62);
    }else wall.quad([a,bottom,paneZ],[b,bottom,paneZ],[b,yb,paneZ],[a,ya,paneZ],glazing);
    wall.quad([a,ya,z],[a,ya,paneZ],[b,yb,paneZ],[b,yb,z],rust);
    if(rise>.001){
      const thickness=rise>.055?.042:.029;
      const q=x+u*(half+.015),s=x+v*(half+.015);
      wall.quad([a,ya,z+.001],[b,yb,z+.001],[s,yb+thickness,z+.001],[q,ya+thickness,z+.001],j%3===1?lightBrick:'#ad725c');
      wall.quad([a,ya,z+.002],[a+.0018,ya,z+.002],[q+.0018,ya+thickness,z+.002],[q,ya+thickness,z+.002],rust);
    }
  }
  for(const side of [-1,1]){
    const sx=x+side*half;
    const corners:P[]=[[sx,bottom,z],[sx,spring,z],[sx,spring,paneZ],[sx,bottom,paneZ]];
    if(side<0)corners.reverse();
    wall.quad(corners[0],corners[1],corners[2],corners[3],rust);
  }
  if(archedLight){
    // The JLL corner photograph shows a narrower round sash rising out of
    // the horizontal rail, with its two stiles continuing to the sill.
    const radius=half*.59,bar=.0035,front=paneZ+.009;
    for(const side of [-1,1]){
      const cx=x+side*radius;
      wall.rect(cx-bar/2,cx+bar/2,bottom,spring,front,iron);
    }
    const onArc=(angle:number,r:number):P=>[x+Math.cos(angle)*r,spring+Math.sin(angle)*r,front];
    for(let k=0;k<12;k++){
      const a=k*Math.PI/12,b=(k+1)*Math.PI/12;
      wall.quad(onArc(a,radius-bar/2),onArc(a,radius+bar/2),onArc(b,radius+bar/2),onArc(b,radius-bar/2),iron);
    }
  }
  const centerHead=archedLight?spring:spring+rise;
  box(g,'Paired mullion',iron,x,(bottom+centerHead)/2,paneZ+.003,.005,centerHead-bottom,.004);
  box(g,'Transom',iron,x,archedLight?spring:spring-(door?.032:.042),archedLight?paneZ+.009:paneZ+.004,half*2,.005,.005);
  box(g,'Terra-cotta window sill','#ac785e',x,bottom-.002,z+.002,half*2+.009,.010,.014);
  for(const side of [-1,1])light(out,g,x+side*half*.47,(bottom+spring)/2,paneZ+.007,half*.78,(spring-bottom)*.76);
}

function lobbyLeaf(g:THREE.Group,x:number,h:number){
  const holder=new THREE.Group(),hinge=new THREE.Group();holder.name=folgerDoorName;
  holder.position.set(x-leafWidth,threshold,leafDepth);holder.add(hinge);g.add(holder);
  const z=0,stile=.0017,frame=new Masonry(),glassPane=new Masonry(),tint='#41443b';
  for(const [l,r] of [[0,stile],[leafWidth-stile,leafWidth]])frame.cuboid(l,r,.004,h,-.0015,.0015,tint);
  frame.cuboid(0,leafWidth,0,.004,-.0015,.0015,tint);frame.cuboid(0,leafWidth,h,h+.003,-.0015,.0015,tint);
  for(const y of [.052,.070])frame.cuboid(pullX-.0009,pullX+.0009,y-.0009,y+.0009,0,pullZ-.001,'#968873');
  frame.cuboid(pullX-.001,pullX+.001,.0505,.0715,pullZ-.001,pullZ+.001,'#968873');
  const inner=pullZ-.0051;
  for(const y of [.052,.070])frame.cuboid(pullX-.0009,pullX+.0009,y-.0009,y+.0009,inner+.001,0,'#968873');
  frame.cuboid(pullX-.001,pullX+.001,.0505,.0715,inner-.001,inner+.001,'#968873');
  glassPane.rect(stile,leafWidth-stile,.004,h,z,'#97a6a0');
  const glassMesh=glassPane.build(hinge,entranceGlass);glassMesh.name='Lobby door glass';
  const opaque=frame.build(hinge);opaque.name='Lobby door frame';
  const pull=new THREE.Object3D();pull.name='Howard door pull';pull.position.set(pullX,.061,pullZ);hinge.add(pull);
}
// Section 7 of the National Register nomination locates the three central
// Howard entries and gives a four-foot granite base with six brick courses
// per band. The USF photograph shows display glass down to the sidewalk
// between those bases; the reveal and vestibule depths are photographic fits.
function streetOpening(wall:Masonry,clear:Masonry,lit:Practical,g:THREE.Group,i:number,step:number,z:number,howard:boolean){
  const x=(i+.5)*step,l=i*step,r=l+step,half=.346*step,a=x-half,b=x+half;
  const entry=howard&&i>=3&&i<=5,service=!howard&&i<3;
  const door=z-(entry?.060:service?.043:.035);
  const back=-.202;
  const base=graniteTop,head=.298,rise=.030,top=.377,frame='#41443b';
  for(const [left,right,jamb] of [[l,a,1],[b,r,-1]]){
    // Polished granite has a projecting foot and two shallow courses at
    // its upper edge. Continue all three surfaces down the opening return.
    for(const [lo,hi,front,tone] of [[.029,base-.012,z+.002,'#c3bba8'],
      [base-.012,base-.006,z+.004,'#d1c9b7'],[base-.006,base,z+.006,'#c6bda8']] as const){
      wall.rect(left,right,lo,hi,front,tone);
      const edge=jamb===1?right:left;
      const side:P[]=[[edge,lo,front],[edge,hi,front],[edge,hi,door],[edge,lo,door]];
      if(jamb===1)side.reverse();
      wall.quad(side[0],side[1],side[2],side[3],tone);
      if(hi===base)wall.quad([left,hi,front],[right,hi,front],[right,hi,z],[left,hi,z],tone);
      else wall.quad([left,hi,front],[left,hi,front+.002],[right,hi,front+.002],[right,hi,front],tone);
    }
    // The cut brick between each band is inset rather than a dark decal.
    for(let lo=base;lo<top;lo+=.028){
      const hi=Math.min(top,lo+.026),end=Math.min(top,lo+.028);
      wall.rect(left,right,lo,hi,z,brick);
      if(hi<end){
        wall.rect(left,right,hi,end,z-.0012,rust);
        wall.quad([left,hi,z],[right,hi,z],[right,hi,z-.0012],[left,hi,z-.0012],lightBrick);
        wall.quad([left,end,z-.0012],[right,end,z-.0012],[right,end,z],[left,end,z],rust);
      }
    }
    const edge=jamb===1?right:left;
    const side:P[]=[[edge,base,z],[edge,head,z],[edge,head,door],[edge,base,door]];
    if(jamb===1)side.reverse();
    wall.quad(side[0],side[1],side[2],side[3],rust);
  }
  const transom=threshold+.06*2.42,glassBottom=threshold+.004;
  const leaves=service?[a,x,b]:entry?[a,x-.054,x,x+.054,b]:[a,x,b];
  for(let k=1;k<leaves.length;k++){
    const left=leaves[k-1],right=leaves[k],stile=.0017;
    if(howard&&i===4&&k===2){lobbyLeaf(g,x,transom-threshold-.003);continue;}
    if(service){
      // The southerly three former freight bays now serve the building.
      // Closed dark door leaves retain the separate glazed arched overlight.
      wall.rect(left+stile,right-stile,glassBottom,transom,door,'#515653');
      if(k===2)wall.cuboid(left+.006,left+.009,.103,.120,door,door+.003,'#82857a');
    }else clear.rect(left+stile,right-stile,glassBottom,transom,door,'#97a6a0');
    wall.rect(left,left+stile,glassBottom,transom,door,frame);
    wall.rect(right-stile,right,glassBottom,transom,door,frame);
    wall.rect(left,right,threshold,glassBottom,door,frame);
  }
  wall.rect(a,b,transom,transom+.004,door,frame);
  for(const [left,right] of [[a,x-.0017],[x+.0017,b]])clear.rect(left,right,transom+.004,head,door,'#95a29a');
  wall.rect(x-.0017,x+.0017,transom+.004,head,door,frame);
  if(entry){
    for(const side of (i===4?[1]:[-1,1])){
      const u=x+side*.0075;
      for(const h of [.052,.070])wall.cuboid(u-.0009,u+.0009,threshold+h-.0009,threshold+h+.0009,door,door+.0018,'#968873');
      wall.cuboid(u-.001,u+.001,threshold+.0505,threshold+.0715,door+.0018,door+.0038,'#968873');
    }
  }
  // Construct the segmental head as a band of individual radial blocks.
  // Each block replaces its patch of wall, including the reveal underneath.
  const lifts=(t:number)=>head+rise*Math.sqrt(Math.max(0,1-t*t));
  for(let j=0;j<14;j++){
    const u=-1+2*j/14,v=-1+2*(j+1)/14,px=x+u*half,qx=x+v*half;
    const h=lifts(u),k=lifts(v),outer=.022;
    const outside=(t:number)=>x+t*half+.012*t*Math.sqrt(Math.max(0,1-t*t));
    const left=outside(u),right=outside(v),joint=.045;
    wall.quad([left,h+outer,z],[right,k+outer,z],[right,top,z],[left,top,z],brick);
    const q=THREE.MathUtils.lerp(px,qx,joint),w=THREE.MathUtils.lerp(left,right,joint),jh=THREE.MathUtils.lerp(h,k,joint);
    wall.quad([px,h,z],[q,jh,z],[w,jh+outer,z],[left,h+outer,z],'#895e50');
    wall.quad([q,jh,z],[qx,k,z],[right,k+outer,z],[w,jh+outer,z],['#ab7158','#b17a61','#a77059'][j%3]);
    wall.quad([px,h,door],[qx,k,door],[qx,k,z],[px,h,z],rust);
    clear.quad([px,head,door],[qx,head,door],[qx,k,door],[px,h,door],'#9aa69d');
  }
  if((howard&&i===0)||(!howard&&i===5))return; // The two near-corner windows share one room.
  // Continuous reveals stop at the sheet glass. Beyond it, depth and the
  // warm ceiling reflected in the USF photo come from the room itself.
  // The registered municipal sidewalk reaches exactly 0.25 m behind the
  // wall line. Join its back edge at the same elevation.
  wall.quad([a,threshold,-.015],[b,threshold,-.015],[b,threshold,back],[a,threshold,back],'#a59c86');
  const ceil=.335;
  lit.panel([a,ceil,back],[b,ceil,back],[b,ceil,door],[a,ceil,door],'#c8b99b',entry?.18:.09,entry?.37:.19);
  lit.panel([a,threshold,back],[b,threshold,back],[b,ceil,back],[a,ceil,back],'#9e9580',.035,entry?.23:.13);
  for(const [edge,other] of [[a,b],[b,a]]){
    const side:P[]=[[edge,threshold,door],[edge,ceil,door],[edge,ceil,back],[edge,threshold,back]];
    if(edge<other)side.reverse();
    lit.panel(side[0],side[1],side[2],side[3],'#aa9c82',.047,entry?.15:.105);
  }
  if(!howard&&!service&&i!==5){
    // Neutral office fit-out set behind the front glass. The clear strip
    // over the worktop preserves the sightline through to the room wall.
    const desk=deskRear;
    wall.cuboid(a+.015,b-.019,deskTop-.004,deskTop,desk,desk+.033,'#a59478');
    for(const leg of [a+.020,b-.029])wall.cuboid(leg,leg+.004,threshold,deskTop-.004,desk+.006,desk+.029,'#6b6d61');
    if(i===officeBay){
      const c=chairAlong,z=chairDepth;
      wall.cuboid(c-.015,c+.015,chairTop-.004,chairTop,z-.015,z+.015,'#66726a');
      wall.cuboid(c-.015,c+.015,chairTop-.002,chairTop+.032,z-.016,z-.013,'#627067');
      for(const t of [-.011,.011])for(const d of [-.010,.010])
        wall.cuboid(c+t-.001,c+t+.001,threshold,chairTop-.004,z+d-.001,z+d+.001,'#535a57');
      wall.cuboid(c-.004,c+.019,deskTop,deskTop+.00045,deskRear+.003,deskRear+.018,'#e3d9be');
    }
    lit.panel([a+.014,.133,back+.001],[b-.018,.133,back+.001],[b-.018,.234,back+.001],[a+.014,.234,back+.001],'#b0a895',.07,.17,.25);
  }
  if(entry){
    const dz=(back+door)/2;
    lit.panel([x-.035,ceil-.002,dz-.005],[x+.035,ceil-.002,dz-.005],
      [x+.035,ceil-.002,dz+.005],[x-.035,ceil-.002,dz+.005],'#d6c8a9',.57,.57,.40);
  }
}

// One continuous floor and ceiling connect the two corner windows. Each
// threshold ends at the back of its sidewalk. The solid shell follows a
// stepped plan between them, leaving both glazing planes unobstructed.
function cornerOffice(room:Practical,howard:THREE.Group,spear:THREE.Group,hStep:number,sStep:number){
  const convert=howard.matrixWorld.clone().invert().multiply(spear.matrixWorld);
  const fromSpear=(x:number,z:number)=>{
    const p=new THREE.Vector3(x,0,z).applyMatrix4(convert);return new THREE.Vector2(p.x,p.z);
  };
  const a=hStep*.154,b=hStep*.846,sx=sStep*6;
  const near=sx-sStep*.154,far=sx-sStep*.846;
  const hd=-.202,depth=-.176;
  const sRear=fromSpear(far,depth),sRearNear=fromSpear(near,depth);
  const onSpear=(p:THREE.Vector2,q:THREE.Vector2,z:number)=>p.clone().lerp(q,(z-p.y)/(q.y-p.y));
  const stem=onSpear(sRear,sRearNear,hd);
  const corner=fromSpear(near,-.015),end=fromSpear(near,depth);
  const bend=corner.clone().lerp(end,(a-corner.x)/(end.x-corner.x));
  const plan=[new THREE.Vector2(a,-.015),new THREE.Vector2(b,-.015),new THREE.Vector2(b,hd),stem,
    sRear,fromSpear(far,-.015),corner,bend];
  const floor=threshold,ceil=.335;
  const p=(i:number,h:number):P=>[plan[i].x,h,plan[i].y];
  for(const tri of THREE.ShapeUtils.triangulateShape(plan,[])){
    const [i,j,k]=tri;
    // Earcut returns counterclockwise x/z winding, downward in the city.
    for(const [indices,h,color,light] of [[[k,j,i],floor,'#a59c86',.025],[[i,j,k],ceil,'#c8b99b',.17]] as const){
      const [l,m,n]=indices;
      const start=room.positions.length/3,tint=material(color).color;
      for(const index of [l,m,n]){
        room.positions.push(...p(index,h));room.colors.push(tint.r,tint.g,tint.b);room.grid.push(light,.38,-12,-.13);
      }
      room.indices.push(start,start+1,start+2);
    }
  }
  // Omit the two window faces. Inner jambs begin at the glass to leave
  // the brick/stone reveals the only surface facing the outer threshold.
  for(const i of [1,2,3,4,6,7]){
    const j=(i+1)%plan.length;
    const pa=p(i,floor),pb=p(j,floor);
    if(i===1)pa[2]=-.032;
    if(i===7)pb[2]=-.032;
    if(i===4||i===6){
      const limit=fromSpear(i===4?far:near,-.032);
      const point=i===4?pb:pa;point[0]=limit.x;point[2]=limit.y;
    }
    room.panel(pb,pa,[pa[0],ceil,pa[2]],[pb[0],ceil,pb[2]],'#9e9580',.035,.13);
  }
}
// Both public walls share a miter at each change of depth. The JLL photo
// locates the courses; projection and clay tones are fitted to its relief.
function cornerCourses(wall:Masonry,end:number,inward:number,span:number,miter:number){
  const base=.003,top=1.421;
  const point=(offset:number,y:number,z:number):P=>[end+inward*offset,y,z];
  const line=(y:number,z:number,width:number):[P,P]=>[point(-miter*z,y,z),point(width,y,z)];
  const quad=(a:P,b:P,c:P,d:P,color:string)=>{
    if(inward>0)wall.quad(a,b,c,d,color);else wall.quad(b,a,d,c,color);
  };
  for(let i=0,lo=.377;lo<top;i++,lo=.377+i*.0345){
    const hi=Math.min(top,lo+.030),next=Math.min(top,lo+.0345);
    const width=i%2?span:span*.76,front=base+.0045;
    const [a,b]=line(lo,front,width),[d,c]=line(hi,front,width);
    quad(a,b,c,d,['#b37a69','#b07765','#ac7262'][i%3]);
    quad(b,point(width,lo,base),point(width,hi,base),c,rust);
    const [al,bl]=line(lo,base,width),[dt,ct]=line(hi,base,width);
    quad(al,bl,b,a,rust);quad(d,c,ct,dt,lightBrick);
    if(width<span)quad(bl,point(span,lo,base),point(span,hi,base),ct,brick);
    if(hi<next){
      const [gl,gr]=line(hi,base,span),[gt,gu]=line(next,base,span);
      quad(gl,gr,gu,gt,rust);
    }
  }
}
function factoryElevation(g:THREE.Group,out:Pane[],width:number,howard:boolean,miter:number){
  const bays=howard?9:6,step=width/bays,wall=new Masonry(),clear=new Masonry(),lit=new Practical();
  for(let i=0;i<bays;i++){
    const x=(i+.5)*step,l=i*step,r=(i+1)*step,half=step*.346;
    const recessed=howard?i>=3&&i<=5:i<3,z=recessed?-.010:.003;
    const entry=howard?i>=3&&i<=5:i<3;
    streetOpening(wall,clear,lit,g,i,step,z,howard);
    // Close the perpendicular brick face where the group of three bays
    // steps back. The contrast at this return is visible along the street.
    if(howard&&(i===3||i===6)){
      const sides:P[]=[[l,.029,.003],[l,1.44,.003],[l,1.44,-.010],[l,.029,-.010]];
      if(i===3)sides.reverse();
      wall.quad(sides[0],sides[1],sides[2],sides[3],brick);
    }
    const levels=[[.095,.298,.030,.377],[.405,.567,.014,.614],[.637,.804,0,.862],[.882,1.048,0,1.095],[1.109,1.259,half,1.44]];
    const corner=howard?i===0:i===bays-1,span=step*.145;
    if(corner)cornerCourses(wall,howard?l:r,howard?1:-1,span,miter);
    let last=entry?.03:.095;
    for(const [floor,[base,spring,rise,top]] of levels.entries()){
      if(floor===0){last=top;continue;}
      const threshold=floor===0&&entry?.03:base;
      const trim=corner&&floor>0,cl=trim&&howard?l+span:l,cr=trim&&!howard?r-span:r;
      wall.rect(cl,cr,last,threshold,z,brick);
      opening(wall,g,out,x,threshold,spring,rise,half,cl,cr,top,z,entry&&floor===0,floor===4?lit:undefined,!howard&&floor===0?graniteTop:threshold);last=top;
    }
    // Rusticated banding returns at corners and around the three recessed bays.
    for(let y=.390;y<1.38;y+=.0345){
      const q=step*(Math.round(y/.0345)%2?.16:.115);
      if(!corner||!howard||y<.377)wall.rect(l,l+q,y,y+.0024,z+.0025,rust);
      if(!corner||howard||y<.377)wall.rect(r-q,r,y,y+.0024,z+.0025,rust);
    }
    if(i===(howard?4:2))for(const y of [.395,.622,.873,1.104])balcony(g,x,y,step*1.01);
  }
  wall.rect(0,width,1.439,1.501,0,brick);
  wall.build(g);


  for(const [y,h,d,c] of [[.374,.020,.031,'#b67e60'],[.618,.014,.027,'#af765c'],[1.421,.016,.032,rust],[1.470,.020,.050,lightBrick],[1.501,.020,.060,'#b98067']] as const)
    box(g,'Terra-cotta stringcourse',c,width/2,y,.002,width+.018,h,d);
  for(let i=0;i<bays*4;i++)box(g,'Corbelled cornice tooth',rust,(i+.5)*width/(bays*4),1.447,.007,.023,.041,.032);
  return {clear,lit};
}

// National Register nomination, section 7 and photographs 1–2 (1996):
// https://npgallery.nps.gov/GetAsset/ad9fd586-32ec-4a65-929b-1aabb60e8143
// Both public elevations photographed from the street corner:
// https://commons.wikimedia.org/wiki/File:Folger_Coffee_Company_Building_(San_Francisco).JPG
// The 2023 USGS cloud resolves the 28 m factory roof, 29 m street parapet,
// raised service strip, and the warehouse's 22–23 m front and 26 m setback roof.
export function addFolgerBuilding(b:Building,root:THREE.Group,windows:Pane[]){
  if(b.id!==main&&b.id!==warehouse)return false;
  const factory=b.id===main,part=new THREE.Group();
  part.name=factory?'Folger office and coffee manufactory':'Folger adjoining warehouse';root.add(part);
  const p=b.p.slice(0,-1),top=factory?1.467:1.075;
  // Move the street backing inward so the glass and the main entries can recess.
  const core=p.map(q=>q.slice());
  for(const edge of factory?[[0,3],[1,0]]:[[0,1]]){
    const [a,c]=edge,dx=p[c][0]-p[a][0],dz=p[c][1]-p[a][1],len=Math.hypot(dx,dz);
    for(const k of edge){core[k][0]+=dz/len*.042;core[k][1]-=dx/len*.042;}
  }
  if(factory){
    const lower=core.map(q=>q.slice());
    for(const k of [0,3]){lower[k][0]+=hz/length*.183;lower[k][1]-=hx/length*.183;}
    const dx=p[0][0]-p[1][0],dz=p[0][1]-p[1][1],len=Math.hypot(dx,dz);
    for(const k of [1,0]){lower[k][0]+=dz/len*.183;lower[k][1]-=dx/len*.183;}
    slab(part,'Recessed ground-floor core',lower,.029,.374,brick);
    slab(part,'Brick party walls',core,.374,top-.012,brick);
  }else slab(part,'Brick party walls',core,.029,top-.012,brick);
  slab(part,'Flat roofing',p,top-.012,top,'#9a9890');
  if(factory){
    const howard=street(part,'Nine Howard Street bays',p[0],p[3]),spear=street(part,'Six Spear Street bays',p[1],p[0]);
    const cornerAngle=howard.g.rotation.y-spear.g.rotation.y;
    const miter=Math.abs(Math.tan(cornerAngle/2));
    const {clear:panes,lit:howardLit}=factoryElevation(howard.g,windows,howard.width,true,miter);
    const {clear:sidePanes,lit:spearLit}=factoryElevation(spear.g,windows,spear.width,false,miter);
    cornerOffice(howardLit,howard.g,spear.g,howard.width/9,spear.width/6);
    howardLit.finish(howard.g);spearLit.finish(spear.g);
    const toHoward=howard.g.matrixWorld.clone().invert().multiply(spear.g.matrixWorld);
    const vertex=new THREE.Vector3(),offset=panes.positions.length/3;
    for(let i=0;i<sidePanes.positions.length;i+=3){
      vertex.fromArray(sidePanes.positions,i).applyMatrix4(toHoward);
      panes.positions.push(vertex.x,vertex.y,vertex.z);
    }
    panes.colors.push(...sidePanes.colors);panes.indices.push(...sidePanes.indices.map(i=>offset+i));
    panes.build(howard.g,entranceGlass).name=folgerGlassName;
    for(const side of [[p[2],p[1]],[p[3],p[2]]]){
      const rear=street(part,'Rear roof perimeter',side[0],side[1]);
      box(rear.g,'Brick parapet',rust,rear.width/2,1.480,0,rear.width,.045,.026);
    }
    // Roof service volumes follow the party wall shared with the warehouse.
    box(spear.g,'Setback smoke tower','#8e8173',.105,1.606,-.46,.17,.278,.68);
    box(spear.g,'Smoke tower coping','#b3a697',.105,1.749,-.46,.183,.014,.697);
    box(spear.g,'Rear service roof','#aaa49a',.068,1.547,-1.64,.12,.16,1.34);
    box(howard.g,'Corner flagstaff','#a7a799',.18,1.697,-.12,.007,.402,.007);
  }else{
    const {g,width}=street(part,'Spear Street warehouse front',p[0],p[1]),wall=new Masonry(),x=width/2;
    const levels=[[.096,.289,.023,.374],[.403,.528,.015,.608],[.627,.752,0,.817],[.837,.955,.020,1.045]];
    let previous=.03;
    for(const [floor,[base,spring,rise,cap]] of levels.entries()){
      const half=floor===0?.094:.060;
      if(floor)wall.rect(0,width,previous,base,.006,brick);
      else{
        wall.rect(0,x-half,.03,base,.006,granite);
        wall.rect(x+half,width,.03,base,.006,granite);
      }
      opening(wall,g,windows,x,floor?base:.03,spring,rise,half,0,width,cap,-.013,floor===0);previous=cap;
      if(floor)balcony(g,x,base-.007,.152);
    }
    wall.build(g);
    for(const side of [-1,1])box(g,'Warehouse rusticated end pier',brick,x+side*width*.385,.538,.006,width*.217,1.015,.028);
    for(const y of [.375,.816,1.046,1.088])box(g,'Warehouse cornice and belt',lightBrick,x,y,.008,width+.009,.014,.036);
    for(let i=0;i<15;i++)box(g,'Warehouse dentil',rust,(i+.5)*width/15,1.063,.015,.022,.024,.030);
    const depth=Math.hypot(p[2][0]-p[1][0],p[2][1]-p[1][1]);
    box(g,'Setback warehouse rooftop','#aa9d8d',x,1.183,-depth*.62,width-.068,.215,depth*.68);
    box(g,'Warehouse roof coping','#aca69b',x,1.303,-depth*.62,width-.056,.025,depth*.68+.01);
  }
  return true;
}
