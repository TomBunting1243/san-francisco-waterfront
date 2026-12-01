import * as THREE from 'three';
import {arcadePoint as point,grade,pitch,stairStart,going,risers,stairEnd,lobbyLanding,porchHeight} from './fremont-arcade-frame.ts';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import harborFont from './harbor-font.json' with {type:'json'};
import {FacadePanels,type FacadePoint} from './facade-panels.ts';

type Plan=[number,number];
type Pane={x:number;y:number;z:number;ry:number;w:number;h:number};
type Wall=(s:number,h:number,out?:number)=>FacadePoint;
export const fremontGuardGlassName='215 Fremont / arcade guard glass';
const guardMaterial=new THREE.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.18,
  depthWrite:false,side:THREE.DoubleSide,roughness:.24,metalness:.03});
guardMaterial.forceSinglePass=true;
const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.69,metalness:.06});
const stone='#c4c2b4',edge='#d1cfc3',metal='#929e9b',steel='#788984';
const dark='#405b62',glass='#60848a',roof='#b5b6ad';
const arcade=7*pitch,pierWidth=1.02,pierDepth=.89;
function wall(s:number,t:number,ds:number,dt:number):Wall{
  return (x,h,d=0)=>point(s+ds*x+dt*d,t+dt*x-ds*d,h);
}
function panel(f:FacadePanels,w:Wall,l:number,r:number,b:number,h:number,c:string,d=0){
  f.quad(w(l,b,d),w(r,b,d),w(r,h,d),w(l,h,d),c);
}
function lid(f:FacadePanels,ring:Plan[],h:number,c:string){
  const tris=THREE.ShapeUtils.triangulateShape(ring.map(([s,t])=>new THREE.Vector2(s,t)),[]);
  for(const [a,b,d] of tris)f.triangle(point(...ring[a],h),point(...ring[b],h),point(...ring[d],h),c);
}
function sides(f:FacadePanels,ring:Plan[],lo:number,hi:number,tint:string,skipStreet=false){
  ring.forEach(([s,t],i)=>{
    const [x,z]=ring[(i+1)%ring.length],ds=x-s,dt=z-t,len=Math.hypot(ds,dt);
    if(skipStreet&&((t===0&&z===0)||(s===0&&x===0)))return;
    panel(f,wall(s,t,ds/len,dt/len),0,len,lo,hi,tint);
  });
}
function box(f:FacadePanels,s:number,t:number,x:number,z:number,lo:number,hi:number,c:string){
  const ring:Plan[]=[[s,t],[x,t],[x,z],[s,z]];
  sides(f,ring,lo,hi,c);lid(f,ring,hi,c);
}
function pane(w:Wall,l:number,r:number,b:number,h:number,d:number,out:Pane[]){
  const [x,y,z]=w((l+r)/2,(b+h)/2,d+.018),a=w(0,0),n=w(0,0,1);
  out.push({x,y,z,w:(r-l)*.06,h:(h-b)*.06,ry:Math.atan2(n[0]-a[0],n[2]-a[2])});
}
function diagonal(f:FacadePanels,w:Wall,x:number,y:number,toX:number,toY:number,d:number){
  const dx=toX-x,dy=toY-y,half=.095/Math.hypot(dx,dy),nx=-dy*half,ny=dx*half;
  f.quad(w(x-nx,y-ny,d),w(toX-nx,toY-ny,d),w(toX+nx,toY+ny,d),w(x+nx,y+ny,d),steel);
}
// Clarion Partners, portfolio presentation p.17 (pre-2021 dusk photograph).
// Joined office suites read through the Fremont curtain wall. Its lighter
// ceiling reflections end at the real sash and pass behind the steel braces.
// The retail lighting below instead follows the separate JLL interior photos.
class OfficeGlass extends FacadePanels {
  grid:number[]=[];
  surface(points:FacadePoint[],color:string,levels:number[],late:number,cool:number){
    this.quad(points[0],points[1],points[2],points[3],color);
    for(const value of levels)this.grid.push(value,late,-3,cool);
  }
}
// Model the photo's groups at structural-bay resolution; these are not
// tenant schedules. The uppermost Fremont course has the long dark run.
const fremontRooms=[
  [0,1,2,4,5,6],[0,1,2,3,5,6],[0,1,3,4,5,6],
  [1,2,3,5],[0,1,2,5,6],[0,6],
];
const howardRooms=[[3,5,6],[2,3,4,5,6],[1,2,4,5,6],[1,3,4,6],[2,3,5],[4]];
function officeWindow(rooms:OfficeGlass,w:Wall,l:number,r:number,sill:number,head:number,depth:number,
  color:string,bay:number,floor:number,glazed:boolean){
  const tint=((Math.floor(bay/2)+floor)%3===0)?.15:.84;
  const late=(bay<=1&&(floor===0||floor===2))?.55:(bay+floor)%4===0?.29:.035;
  const strength=glazed?.52:.41;
  const bands=[[0,.19],[.60,.26],[.79,1],[1,.62]];
  for(let i=1;i<bands.length;i++){
    const [a,low]=bands[i-1],[b,high]=bands[i],y=sill+(head-sill)*a,h=sill+(head-sill)*b;
    rooms.surface([w(l,y,depth),w(r,y,depth),w(r,h,depth),w(l,h,depth)],color,
      [low*strength,low*strength,high*strength,high*strength],late,tint);
  }
}
function offices(f:FacadePanels,w:Wall,width:number,bays:number,step:number,curtain:(i:number)=>boolean,panes:Pane[],rooms:OfficeGlass,groups:number[][]){
  for(let i=0;i<bays;i++){
    const a=i*step,b=i===bays-1?width:(i+1)*step,glazed=curtain(i),inset=glazed?-.12:-.22;
    const left=a+(glazed?.05:.46),right=b-(glazed?.05:.46);
    panel(f,w,a,left,4.70,29.18,glazed?metal:stone);
    panel(f,w,right,b,4.70,29.18,glazed?metal:stone);
    for(let j=0;j<6;j++){
      const bottom=4.70+j*4.08,top=bottom+4.08;
      const sill=bottom+(glazed?.44:.76),head=top-(glazed?.12:.70);
      panel(f,w,left,right,bottom,sill,glazed?'#9daaaa':stone);
      panel(f,w,left,right,head,top,glazed?metal:stone);
      const count=glazed?3:2,cell=(right-left)/count;
      for(let k=0;k<count;k++){
        const l=left+k*cell,r=l+cell-.075;
        // Existing intermittent instanced rooms retain their occupancy and
        // daylight tint. Never place a second emitter on the same window.
        const registered=(i*3+j*5)%11===1;
        if(!registered&&groups[j].includes(i))
          officeWindow(rooms,w,l,r,sill,head,inset,glazed?glass:dark,i,j,glazed);
        else panel(f,w,l,r,sill,head,glazed?glass:dark,inset);
        panel(f,w,r,l+cell,sill,head,metal,inset+.04);
        if(registered)pane(w,l,r,sill,head,inset,panes);
      }
      if(glazed){
        const mid=sill+(head-sill)*.70;
        panel(f,w,left,right,mid,mid+.065,metal,inset+.04);
        if((i+j)%3===0)diagonal(f,w,left,sill+.08,right,head-.08,inset+.026);
        if((i+j)%3===1)diagonal(f,w,left,head-.08,right,sill+.08,inset+.026);
      }
    }
  }
}
function arcadeDeck(f:FacadePanels){
  const stations=[0,...Array.from({length:risers+1},(_,i)=>stairStart+i*going),lobbyLanding,arcade];
  for(let i=1;i<stations.length;i++){
    const a=stations[i-1],b=stations[i],lo=porchHeight(a),hi=b<=stairEnd?lo:porchHeight(b);
    f.quad(point(a,.16,lo),point(b,.16,hi),point(b,2.7,hi),point(a,2.7,lo),'#b8b6aa');
    if(b<=stairEnd&&porchHeight(b)>hi+.001)
      f.quad(point(b,.16,hi),point(b,2.7,hi),point(b,2.7,porchHeight(b)),point(b,.16,porchHeight(b)),'#8e918b');
  }
  f.quad(point(0,0,0),point(arcade,0,0),point(arcade,.16,0),point(0,.16,0),'#bcb9a9');
}
// The JLL p.10 street photograph resolves two pale diagonal members
// between the outer piers. Their section and setback are fitted to the guard
// and column faces. The occupied walkway runs behind this structural line.
function arcadeBraces(f:FacadePanels){
  for(const [bay,rising] of [[1,false],[3,true]] as const){
    const a=bay*pitch,b=a+pitch;
    const lo=porchHeight(rising?a:b)+.12;
    const h0=rising?lo:4.12,h1=rising?4.12:lo;
    // Intersect the two original parallel edges with each casing side.
    // A square cut perpendicular to the diagonal protrudes beyond the pier.
    const slope=(h1-h0)/pitch,halfHeight=.115*Math.hypot(1,slope);
    const start=a+pierWidth,startHeight=h0+pierWidth*slope;
    const section=(t:number)=>[point(start,t,startHeight-halfHeight),point(b,t,h1-halfHeight),
      point(b,t,h1+halfHeight),point(start,t,startHeight+halfHeight)];
    const front=section(.39),back=section(.60);
    f.quad(front[0],front[1],front[2],front[3],'#a4afae');
    f.quad(back[3],back[2],back[1],back[0],'#858f8f');
    f.quad(front[2],back[2],back[3],front[3],'#b3b9b3');
    f.quad(front[0],back[0],back[1],front[1],'#737f80');
  }
}
// JLL p4 and the 2017 Colliers plan show seven equally sized metal-clad
// piers. The 6.10 m grid scales their casing to about 1.02 × .89 m.
// On the corner pier the p10 photo resolves a waist joint and a seam down
// the Fremont face. The widths, reveal height and tints are visual fits.
function arcadePiers(f:FacadePanels){
  for(let i=0;i<7;i++){
    const a=i*pitch,b=a+pierWidth,t=i===0?.16:.03,rear=t+pierDepth;
    if(i>0){sides(f,[[a,t],[b,t],[b,rear],[a,rear]],0,4.12,'#acafa7');continue;}
    const front=wall(a,t,1,0),howard=wall(a,rear,0,-1);
    for(const face of [front,howard]){
      const width=face===front?pierWidth:pierDepth;
      panel(f,face,0,width,0,1.035,'#a1a8a4');
      panel(f,face,0,width,1.035,1.055,'#858d89');
      if(face===front){
        panel(f,face,0,.48,1.055,4.12,'#b0b4ad');
        panel(f,face,.48,.495,1.055,4.12,'#979f9a');
        panel(f,face,.495,width,1.055,4.12,'#abb1ab');
      }else panel(f,face,0,width,1.055,4.12,'#acafa7');
    }
    panel(f,wall(b,t,0,1),0,pierDepth,0,4.12,'#acafa7');
    panel(f,wall(b,rear,-1,0),0,pierWidth,0,4.12,'#acafa7');
  }
  // At the south end the open span abuts the existing solid return.
  sides(f,[[arcade-.30,.03],[arcade+.30,.03],[arcade+.30,.70],[arcade-.30,.70]],0,4.12,'#acafa7');
}
function arcadeGuard(f:FacadePanels,glazing:FacadePanels){
  // Two exterior views show the parapet across the corner span and the
  // separate clear panels between subsequent piers. Leave the lobby end open.
  for(let bay=0;bay<6;bay++){
    const a=bay*pitch+pierWidth,b=(bay+1)*pitch,west=.16,east=.36;
    const base=(s:number)=>bay===0?.72:porchHeight(Math.max(stairEnd,s))+.12;
    const front=(s:number,h:number)=>point(s,west,h),rear=(s:number,h:number)=>point(s,east,h);
    const l=base(a),r=base(b);
    f.quad(front(a,0),front(b,0),front(b,r),front(a,l),'#9c9f98');
    f.quad(front(a,l),front(b,r),rear(b,r),rear(a,l),'#b7bab1');
    f.quad(rear(b,0),rear(a,0),rear(a,l),rear(b,r),'#a4a69c');
    if(bay===0)continue;
    const top=(s:number)=>base(s)+.90;
    // Each post terminates inside the continuous cap rail.
    for(const s of [a+.08,(a+b)/2,b-.08]){
      const ring:Plan[]=[[s-.024,.235],[s+.024,.235],[s+.024,.285],[s-.024,.285]];
      sides(f,ring,base(s),top(s)-.045,'#747e79');
    }
    glazing.quad(point(a,.26,l+.025),point(b,.26,r+.025),point(b,.26,top(b)-.047),point(a,.26,top(a)-.047),'#85aaa6');
    f.quad(point(a,.22,top(a)-.045),point(b,.22,top(b)-.045),point(b,.22,top(b)),point(a,.22,top(a)),'#687470');
    f.quad(point(a,.22,top(a)),point(b,.22,top(b)),point(b,.30,top(b)),point(a,.30,top(a)),'#acb2aa');
    f.quad(point(b,.30,top(b)-.045),point(a,.30,top(a)-.045),point(a,.30,top(a)),point(b,.30,top(b)),'#77847e');
  }
}
// JLL retail plan p4. Paired swing symbols at y352, 288 and 223 (1050px
// plate), registered to the Fremont exterior pier row and 6.10m column grid.
// Heights and leaf finish are fitted to the p10 oblique exterior view.
function howardShopDoors(f:FacadePanels,g:FacadePanels,w:Wall,rooms:OfficeGlass){
  const face=-.25,leaf=-.74,head=2.32,ceiling=4.12;
  function window(l:number,r:number){
    panel(f,w,l,r,0,.44,'#838c87',face);
    const panes=Math.ceil((r-l)/2.1);
    for(let i=0;i<panes;i++){
      const a=l+(r-l)*i/panes,b=l+(r-l)*(i+1)/panes;
      panel(f,w,a,a+.065,.44,ceiling,metal,face);
      panel(g,w,a+.065,b,.44,3.36,'#91aba8',face);
      panel(f,w,a+.065,b,3.36,3.44,metal,face);
      panel(g,w,a+.065,b,3.44,ceiling,'#91aba8',face);
    }
  }
  // JLL p4 shows the three separate suites, through the full depth of
  // Suite 1 and through the front rooms of 2A/2B to their first partition.
  // Only Suite 1 has interior photos (p5): bare concrete, white walls,
  // a short stair and exposed ceiling with broad suspended linear lamps.
  // The food-service counters and evening levels in 2A/2B are generic fits.
  for(const [unit,t,minT,maxT,depth] of [[1,33.15,29.85,41.1,25.8],[2,27.05,23.75,29.85,12.3],[3,20.95,16.4,23.75,6.65]]){
    const x=41.1-t,l=x-.98,r=x+.98,a=41.1-maxT,b=41.1-minT;
    window(a,l);window(r,b);
    panel(f,w,l,r,head,head+.085,metal,face);
    panel(g,w,l,r,head+.085,ceiling,'#91aba8',face);
    for(const [u,v] of [[l,l+.065],[x-.038,x+.038],[r-.065,r]])panel(f,w,u,v,.13,head,metal,leaf);
    panel(f,w,l,r,0,.13,steel,leaf);
    for(const [u,v] of [[l+.065,x-.038],[x+.038,r-.065]])panel(g,w,u,v,.13,head,'#a1b6b2',leaf);
    // Two projecting metal pulls: broad enough to see against the room.
    for(const q of [x-.17,x+.17]){
      panel(f,w,q-.022,q+.022,.82,1.29,'#b9bfba',leaf+.065);
      f.quad(w(q-.022,1.29,leaf+.065),w(q+.022,1.29,leaf+.065),w(q+.022,1.29,leaf),w(q-.022,1.29,leaf),steel);
    }
    f.quad(w(l,head,leaf),w(r,head,leaf),w(r,head,face),w(l,head,face),'#b6bbb5');
    f.quad(w(l,0,face),w(l,0,leaf),w(l,head,leaf),w(l,head,face),metal);
    f.quad(w(r,0,leaf),w(r,0,face),w(r,head,face),w(r,head,leaf),metal);
    const late=unit===1?.04:.16;
    rooms.surface([w(a,0,face),w(b,0,face),w(b,0,-depth),w(a,0,-depth)],
      unit===1?'#898984':'#a59d8c',[.023,.035,.008,.006],late,.30);
    rooms.surface([w(a,ceiling,-depth),w(b,ceiling,-depth),w(b,ceiling,face),w(a,ceiling,face)],
      unit===1?'#6f7370':'#b5b5a9',[.012,.015,.055,.032],late,.30);
    rooms.surface([w(a,0,-depth),w(b,0,-depth),w(b,ceiling,-depth),w(a,ceiling,-depth)],
      '#c5c0b3',[.015,.012,.070,.032],late,.25);
    // The two street-visible faces of each shared partition are separated
    // by wall thickness. End the caps on their own side of the room.
    for(const [q,near,far] of [[a+.015,face,-depth],[b-.015,-depth,face]]){
      rooms.surface([w(q,0,near),w(q,0,far),w(q,ceiling,far),w(q,ceiling,near)],
        '#c3beb2',[.045,.020,.055,.14],late,.30);
    }
    if(unit===1){
      for(let i=0;i<6;i++){
        const front=-4.55-i*.30,back=front-.30,height=(i+1)*.155;
        panel(f,w,x-.89,x+.93,i*.155,height,'#767976',front);
        f.quad(w(x-.89,height,front),w(x+.93,height,front),w(x+.93,height,back),w(x-.89,height,back),'#a3a399');
      }
    }else{
      const u=a+.55,v=x-.36,d=unit===2?-3.55:-2.65,h=1.02;
      rooms.surface([w(u,0,d),w(v,0,d),w(v,h,d),w(u,h,d)],'#898875',[.018,.021,.085,.095],late,.25);
      rooms.surface([w(u,h,d),w(v,h,d),w(v,h,d-.72),w(u,h,d-.72)],'#c4beb0',[.13,.10,.05,.06],late,.22);
      f.quad(w(v,0,d),w(v,0,d-.72),w(v,h,d-.72),w(v,h,d),'#8b8979');
      f.quad(w(u,0,d-.72),w(u,0,d),w(u,h,d),w(u,h,d-.72),'#8b8979');
    }
    for(const d of (unit===1?[-3,-5.7,-8.4]:[-2.8])){
      const y=3.55,u=x-1.18,v=x+1.18;
      panel(f,w,u,v,y,y+.08,'#858781',d);
      rooms.surface([w(u,y,d-.19),w(v,y,d-.19),w(v,y,d),w(u,y,d)],
        '#e1ddd0',[.26,.24,.24,.26],late,.24);
    }
  }
}
function frontage(f:FacadePanels,w:Wall,width:number,bays:number,isFremont:boolean,rooms:OfficeGlass){
  const step=isFremont?pitch:width/bays;
  for(let i=0;i<bays;i++){
    const a=i*step,b=i===bays-1?width:(i+1)*step;
    const inArcade=isFremont&&i<7,cornerReturn=!isFremont&&i===bays-1;
    const recess=inArcade?2.70:.25;
    // The northeast end of the Howard facade meets the corner arcade; the
    // last part of its street wall is open below the upper office plate.
    const r=cornerReturn?b-2.70:b;
    if(r<=a)continue;
    // The wraparound corner suite and the Fremont arcade have real interiors.
    const opaqueEnd=isFremont&&!inArcade?r:a;
    const cell=(opaqueEnd-a)/3;
    for(let k=0;k<3&&cell>0;k++){
      const l=a+k*cell,t=l+cell,sill=.44;
      panel(f,w,l,t,0,sill,'#838c87',-recess);
      panel(f,w,l,l+.09,sill,4.12,metal,-recess);
      panel(f,w,l+.09,t,sill,3.36,dark,-recess);
      panel(f,w,l+.09,t,3.36,3.44,metal,-recess);
      panel(f,w,l+.09,t,3.44,4.12,glass,-recess);
    }
    // The soffit faces down. Its own private floor meets the municipal
    // sidewalk on the surveyed outer column plane.
    const soffit=[w(a,4.12,-recess),w(r,4.12,-recess),w(r,4.12),w(a,4.12)];
    const corner=inArcade&&i<3;
    if(corner)rooms.surface(soffit,'#abaea3',[0,0,.018,.018],.34,.68);
    else f.quad(soffit[0],soffit[1],soffit[2],soffit[3],'#abaea3');
    // The last Howard bay still has a recessed sill from the arcade return
    // to the next bay. Its threshold meets the public walk at the parcel edge.
    if(!inArcade)
      f.quad(w(a,0),w(r,0),w(r,0,-recess),w(a,0,-recess),'#bcb9a9');
    if(corner)rooms.surface([w(a,4.12),w(b,4.12),w(b,4.70),w(a,4.70)],edge,
      [.017,.017,.044,.044],.34,.68);
    else panel(f,w,a,b,4.12,4.70,edge);
  }
}
// JLL pp4,6,8. Door stations follow the plan; interior finishes are taken
// from the two photographed suites. Counter depths and lighting are fits.
function retailArcade(f:FacadePanels,g:FacadePanels,light:OfficeGlass){
  const floor=porchHeight;
  const floorStrip=(l:number,r:number,a:number,b:number,h:number,c:string)=>
    f.quad(point(l,a,h),point(r,a,h),point(r,b,h),point(l,b,h),c);
  const glazing=(w:Wall,l:number,r:number,b:number,h:number,d=0)=>
    panel(g,w,l,r,b,h,'#97acaa',d);
  // Shop frames share the clear guard material; doors sit behind real jamb
  // returns. Each threshold lands on the adjoining private deck.
  function shop(w:Wall,l:number,r:number,entry:number|undefined,double:boolean,base:(x:number)=>number,insideFloor?:number){
    const opening=double?1.74:.98;
    const spans=entry===undefined?[[l,r]]:[[l,entry-opening/2],[entry-opening/2,entry+opening/2],[entry+opening/2,r]];
    spans.forEach(([a,b],i)=>{
      if(b<=a)return;
      const door=i===1,depth=door?-.18:0,panels=door?(double?2:1):Math.ceil((b-a)/1.95);
      if(door){
        f.quad(w(a,base(a)),w(a,base(a),depth),w(a,3.32,depth),w(a,3.32),metal);
        f.quad(w(b,base(b),depth),w(b,base(b)),w(b,3.32),w(b,3.32,depth),metal);
        f.quad(w(a,3.32,depth),w(b,3.32,depth),w(b,3.32),w(a,3.32),metal);
        f.quad(w(a,base(a)),w(b,base(b)),w(b,base(b),depth),w(a,base(a),depth),'#aaa99e');
      }
      for(let k=0;k<panels;k++){
        const x=a+(b-a)*k/panels,y=a+(b-a)*(k+1)/panels;
        const sill=door?base((x+y)/2)+.045:Math.max(.44,base(x)+.12,base(y)+.12);
        panel(f,w,x,y,Math.min(base(x),base(y)),sill,door?steel:'#838c87',depth);
        panel(f,w,x,x+.065,sill,3.32,metal,depth);
        glazing(w,x+.065,y,sill,door?2.48:3.32,depth);
        if(!door&&insideFloor!==undefined&&sill<insideFloor)
          panel(f,w,Math.max(.25,x),y,sill,insideFloor,'#8f9088',-.012);
        if(door){
          // A shallow aluminium transom panel caps the shop entrance.
          panel(f,w,x+.065,y,2.48,2.69,metal,depth);glazing(w,x+.065,y,2.69,3.32,depth);
          const handle=k===0?y-.14:x+.12;
          panel(f,w,handle,handle+.031,sill+.74,sill+1.12,steel,depth+.045);
        }
      }
      panel(f,w,a,b,3.32,3.40,metal);
      glazing(w,a,b,3.40,4.12);
    });
  }
  const fw=wall(0,2.7,1,0),hw=wall(.25,16.4,0,-1);
  const suites=[[0,10.7,9.80],[10.7,21.4,16.60],[21.4,27.5,21.95],[27.5,31.2,28.18],
    [31.2,36.6,34.4],[36.6,arcade,38.6]];
  for(const [i,[l,r,door]] of suites.entries()){
    shop(fw,l,r,door,i===1||i>=4,floor,i===0?floor(door):undefined);
  }
  shop(hw,0,13.7,undefined,false,()=>0);
  panel(f,hw,0,13.7,.44,floor(9.80),'#8f9088',-.012);
  // Close the 12 mm reveal from the window sill to the raised floor facing.
  f.quad(hw(0,.44),hw(13.7,.44),hw(13.7,.44,-.012),hw(0,.44,-.012),'#838c87');
  // JLL p.10 places the fascia plaque over the first interior pier.
  const sign=wall(0,0,1,0),font=new FontLoader().parse(harborFont);
  panel(f,sign,4.55,7.25,4.23,4.57,'#343f42',.018);
  for(const shape of font.generateShapes('CITY CAFE',.23)){
    const {shape:outline,holes}=shape.extractPoints(2),vertices=outline.concat(...holes);
    const at=(i:number)=>sign(5.125+vertices[i].x,4.28+vertices[i].y,.029);
    for(const [a,b,c] of THREE.ShapeUtils.triangulateShape(outline,holes))f.triangle(at(a),at(b),at(c),'#c9ccc1');
  }
  const interiorStart=f.positions.length/3;
  for(const [i,[l,r,door]] of suites.entries()){
    const depth=i===0?16.4:i===3?14.7:12;
    const first=i===0?.25:l,roomGrade=floor(door),half=(i===1||i>=4)? .87:.49;
    // The suite floor meets the door recess. The outside strip in front
    // belongs to the door threshold and is omitted from the inside floor.
    const finish=i===3?'#55524d':'#a8a295';
    floorStrip(first,door-half,2.7,depth,roomGrade,finish);
    floorStrip(door-half,door+half,2.88,depth,roomGrade,finish);
    floorStrip(door+half,r,2.7,depth,roomGrade,finish);
    panel(f,wall(first,depth,1,0),0,r-first,0,4.12,i===3?'#a3aaa2':'#b9b6ab');
    if(i>0&&i<5){
      const end=i===1?16.4:i>=3?14.7:depth;
      // Two separate plaster faces, with the plan's direct 5B/lobby entry.
      for(const [a,b] of (i===4?[[2.7,6.7],[8.4,end]]:[[2.7,end]])){
        panel(f,wall(l-.04,b,0,-1),0,b-a,0,4.12,'#bab7ad');
        panel(f,wall(l+.04,a,0,1),0,b-a,0,4.12,'#aaa99e');
      }
    }
    f.quad(point(first,depth,4.12),point(r,depth,4.12),point(r,2.7,4.12),point(first,2.7,4.12),i===0?'#78756c':'#b9b9ae');
  }
  panel(f,wall(arcade,12,0,-1),0,9.3,0,4.12,stone);
  // Broad diagonal behind the corner glass, visible in JLL's café photograph.
  diagonal(f,hw,4.6,.45,8.7,3.95,-.16);
  // Dark small-tile service front, stainless pass and suspended pale hood.
  const cafeFloor=floor(9.80),h=(above:number)=>cafeFloor+above;
  box(f,.95,11.3,8.85,12.2,cafeFloor,h(1.12),'#39464c');
  // Short strips under the hood reflect in the stainless edge and the
  // lower pale return. Each strip has a local peak with a dark gap between.
  const stainless:Plan[]=[[.91,11.25],[8.89,11.25],[8.89,12.25],[.91,12.25]];
  const hood:Plan[]=[[.9,11],[8.92,11],[8.92,12.85],[.9,12.85]];
  function taskReflection(ring:Plan[],lo:number,hi:number,color:string,hoodFace:boolean){
    const [[l,front],[r],[,back]]=ring,stations=[l,2.15,3.4,4.65,5.9,7.15,r];
    const level=(s:number)=>.025+.23*Math.exp(-1.25*Math.min(...[2.15,4.65,7.15].map(x=>(s-x)**2)));
    for(let i=1;i<stations.length;i++){
      const a=stations[i-1],b=stations[i],p=level(a),q=level(b);
      light.surface([point(a,front,lo),point(b,front,lo),point(b,front,hi),point(a,front,hi)],color,
        hoodFace?[p,q,q*.12,p*.12]:[p*.48,q*.48,q,p],.075,-.24);
      if(!hoodFace)light.surface([point(a,front,hi),point(b,front,hi),point(b,back,hi),point(a,back,hi)],
        color,[p,q,q*.45,p*.45],.075,-.24);
    }
    for(let i=1;i<4;i++){
      const [a,b]=ring[i],[x,y]=ring[(i+1)%4];
      f.quad(point(a,b,lo),point(x,y,lo),point(x,y,hi),point(a,b,hi),color);
    }
    if(hoodFace)lid(f,ring,hi,color);
  }
  taskReflection(stainless,h(1.12),h(1.18),'#9daba9',false);
  const counter=wall(.95,11.30,1,0);
  for(let i=1;i<16;i++)panel(f,counter,i*.49,i*.49+.015,h(.1),h(1.11),'#617077',.006);
  for(const y of [.38,.75])panel(f,counter,0,7.9,h(y),h(y+.014),'#617077',.008);
  taskReflection(hood,h(2.12),h(2.68),'#d6d0bf',true);
  f.quad(point(.9,12.85,h(2.12)),point(8.92,12.85,h(2.12)),point(8.92,11,h(2.12)),point(.9,11,h(2.12)),'#c7c2b5');
  // The glass food guard is set forward of the stainless pass.
  glazing(wall(1.02,11.75,1,0),0,5.25,h(1.18),h(1.52));
  const screen=wall(1.02,11.75,1,0);
  for(const x of [.03,2.63,5.18])panel(f,screen,x,x+.035,h(1.18),h(1.52),steel,.020);
  const pass=wall(.95,12.8,1,0);
  light.surface([pass(0,h(1.18)),pass(7.9,h(1.18)),pass(7.9,h(2.12)),pass(0,h(2.12))],
    '#879795',[.045,.045,.20,.20],.12,.14);
  const lamp=(s:number,t:number,l:number,w:number,h:number,pigment:string,power:number)=>{
    const pts=[point(s,t+w,h),point(s+l,t+w,h),point(s+l,t,h),point(s,t,h)];
    light.surface(pts,pigment,[power,power,power,power],.16,.12);
  };
  for(const s of [1.6,4.1,6.6]){
    lamp(s,11.16,1.1,.14,h(2.11),'#e9d9b8',.76);
    lamp(s,7.9,1.12,.17,3.72,'#e5dfce',.64);
  }
  // Concrete interior columns line up with the two circles in the café plan.
  for(const t of [4.6,10.65]){
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5,b=(i+1)*Math.PI/5;
      const p=(ang:number,h:number)=>point(6.1+.36*Math.cos(ang),t+.36*Math.sin(ang),h);
      f.quad(p(a,.0),p(b,.0),p(b,4.12),p(a,4.12),'#ada99b');
    }
  }
  // Adjacent counter-service premises. The plan locates the front bars;
  // 5B's curved woodwork and white cap are visible in both interior photos.
  box(f,12.2,6.5,14.6,10.1,.2,1.47,'#9d9789');
  box(f,22.8,7.6,26.2,8.45,.2,1.32,'#989187');
  const form:Plan[]=[[27.82,8.7],[27.82,6.9],[27.92,6.56],[28.17,6.36],
    [28.53,6.34],[29.1,6.53],[30.55,7.31],[30.55,8.18],[28.68,7.39],[28.68,8.7]];
  const pendantPositions=[5.3,6.9,8.5];
  const spill=([s,t]:Plan)=>.034+.26*Math.exp(-(.78*(s-29.61)**2+
    .66*Math.min(...pendantPositions.map(d=>(t-d)**2))));
  const topTriangles=THREE.ShapeUtils.triangulateShape(form.map(([s,t])=>new THREE.Vector2(s,t)),[]);
  for(const [a,b,c] of topTriangles){
    const corners=[form[a],form[b],form[c]];
    light.triangle(...corners.map(p=>point(...p,1.28)) as [FacadePoint,FacadePoint,FacadePoint],'#e0daca');
    for(const p of corners)light.grid.push(spill(p),.09,-3,-.48);
  }
  // JLL p8 shows a dark recessed kick and horizontal timber around the
  // rounded end. Group fine laminations into low-contrast courses.
  const base=floor(28.18),toe=base+.11,tones=['#886246','#8c6549','#846048','#896448'];
  const inset=form.map(([s,t]):Plan=>[29.05+(s-29.05)*.966,7.52+(t-7.52)*.966]);
  for(let i=0;i<form.length;i++){
    const a=form[i],b=form[(i+1)%form.length],p=spill(a),q=spill(b);
    const rim=(lo:number,hi:number)=>[point(...a,lo),point(...b,lo),point(...b,hi),point(...a,hi)];
    const ai=inset[i],bi=inset[(i+1)%inset.length];
    f.quad(point(...ai,base),point(...bi,base),point(...bi,toe),point(...ai,toe),'#403b34');
    f.quad(point(...ai,toe),point(...bi,toe),point(...b,toe),point(...a,toe),'#615044');
    const gain=(y:number)=>.11+.43*(y-base)/(1.20-base);
    const band=(lo:number,hi:number,color:string,dim:number)=>{
      light.surface(rim(lo,hi),color,[p*gain(lo)*dim,q*gain(lo)*dim,q*gain(hi)*dim,p*gain(hi)*dim],.09,-.85);
    };
    const courses=i<=5?10:1;
    for(let j=0;j<courses;j++){
      const lo=toe+(1.20-toe)*j/courses,hi=toe+(1.20-toe)*(j+1)/courses;
      const joint=j===0?lo:lo+.008;
      if(joint>lo)band(lo,joint,'#745641',.79);
      band(joint,hi,tones[j%tones.length],1);
    }
    light.surface(rim(1.20,1.28),'#c8c2b0',[p*.54,q*.54,q,p],.09,-.48);
  }
  // The straight service run carries a clear upright guard. Two slender
  // steel supports leave the short curved nose and the white cap visible.
  const guardLength=Math.hypot(1.41,.76),guardWall=wall(29.06,6.72,1.41/guardLength,.76/guardLength);
  glazing(guardWall,0,guardLength,1.39,1.77);
  for(const x of [.07,guardLength-.07]){
    panel(f,guardWall,x-.016,x+.016,1.28,1.78,steel,.022);
    panel(f,guardWall,x+.016,x-.016,1.28,1.78,metal,-.016);
    f.quad(guardWall(x+.016,1.28,.022),guardWall(x+.016,1.28,-.016),
      guardWall(x+.016,1.78,-.016),guardWall(x+.016,1.78,.022),metal);
    f.quad(guardWall(x-.016,1.28,-.016),guardWall(x-.016,1.28,.022),
      guardWall(x-.016,1.78,.022),guardWall(x-.016,1.78,-.016),metal);
    f.quad(guardWall(x-.016,1.78,.022),guardWall(x+.016,1.78,.022),
      guardWall(x+.016,1.78,-.016),guardWall(x-.016,1.78,-.016),metal);
  }
  for(const t of pendantPositions){
    box(f,29.59,t-.02,29.63,t+.02,3.38,4.12,'#65605a');
    // Amber shades taper towards the suspension; the lower band transmits
    // more of the warm bulb. The six side faces replace the opaque box.
    const shade=(i:number,r:number,h:number)=>point(29.61+r*Math.cos(i*Math.PI/3),t+r*Math.sin(i*Math.PI/3),h);
    for(let i=0;i<6;i++){
      light.surface([shade(i,.134,3.18),shade(i+1,.134,3.18),shade(i+1,.077,3.38),shade(i,.077,3.38)],
        '#bd8450',[.66,.66,.21,.21],.12,-1.55);
      light.triangle(point(29.61,t,3.18),shade(i+1,.134,3.18),shade(i,.134,3.18),'#f4d293');
      for(let k=0;k<3;k++)light.grid.push(.86,.12,-3,-.7);
      f.triangle(point(29.61,t,3.38),shade(i,.077,3.38),shade(i+1,.077,3.38),'#936e45');
    }
  }
  return [interiorStart,f.positions.length/3];
}
// SFFD high-pressure hydrant 1363, at the Howard end of the arcade. JLL's
// street photograph (p10, far left) shows a pale casting, paired side caps
// and a domed head about half the height of the pedestrian beside the pier.
// The city point locates the base. Port directions and profile are photo fits.
function cornerHydrant(f:FacadePanels){
  const s=(294.497865-311)/7,t=(210.288114-206)/7;
  const base=(.0394905-grade)/.06,cast='#d4d1c6',rim='#bcb9ad',bonnet='#d9d6cd';
  const p=(ds:number,dt:number,h:number)=>point(s+ds,t+dt,base+h);
  const shell=(i:number,r:number,h:number)=>p(r*Math.cos(i*Math.PI/4),r*Math.sin(i*Math.PI/4),h);
  const profile=[
    [-.035,.106],[.40,.106],[.49,.136],[.59,.135],[.615,.153],
    [.65,.153],[.72,.11],[.785,.055],[.785,.037],[.825,.037],
  ];
  for(let i=0;i<8;i++){
    for(let j=1;j<profile.length;j++){
      const [h,r]=profile[j-1],[k,q]=profile[j];
      f.quad(shell(i,r,h),shell(i+1,r,h),shell(i+1,q,k),shell(i,q,k),j<4?cast:j<6?rim:bonnet);
    }
    f.triangle(p(0,0,.825),shell(i,.037,.825),shell(i+1,.037,.825),bonnet);
  }
  // One capped boss faces the Howard curb. The two side bosses form the
  // short transverse silhouette visible above the barrel in the street photo.
  for(const [ds,dt] of [[-1,0],[0,-1],[0,1]]){
    const ring=(i:number,length:number,r:number)=>{
      const angle=i*Math.PI/3;
      return p(ds*length-dt*r*Math.cos(angle),dt*length+ds*r*Math.cos(angle),.483+r*Math.sin(angle));
    };
    for(let i=0;i<6;i++){
      f.quad(ring(i,.087,.067),ring(i+1,.087,.067),ring(i+1,.193,.070),ring(i,.193,.070),cast);
      f.quad(ring(i,.193,.070),ring(i+1,.193,.070),ring(i+1,.218,.055),ring(i,.218,.055),bonnet);
      f.triangle(p(ds*.218,dt*.218,.483),ring(i,.218,.055),ring(i+1,.218,.055),bonnet);
    }
  }
}
const lower:Plan[]=[[0,0],[68.5,0],[68.5,82.6],[41.4,82.6],[41.4,54.8],[38.8,54.8],[38.8,49.8],[35.2,49.8],[35.2,46.2],[31.3,46.2],[31.3,41.1],[0,41.1]];
// LiDAR resolves a 29 m terrace below the eighth floor and a taller rear
// service block. The oblique northern terrace edge is visible in the ortho.
const top:Plan[]=[[2.9,2.7],[66.2,2.7],[66.2,66.8],[60.5,66.8],[46.2,52.9],[43.7,44.1],[34.1,40.0],[16.4,40.0],[6.0,16.4],[2.9,7.8]];
export function add215Fremont(building:{id:number},root:THREE.Group,windows:Pane[]){
  if(building.id!==192883909)return false;
  const rooms=new OfficeGlass(),f=new FacadePanels(),fremont=wall(0,0,1,0),howard=wall(0,41.1,0,-1);
  sides(f,lower,0,29.18,'#aead9f',true);lid(f,lower,29.18,roof);
  const streetFrontStart=f.positions.length/3;
  frontage(f,fremont,68.5,11,true,rooms);frontage(f,howard,41.1,7,false,rooms);
  // Eleven structural bays span the Fremont wall; the first seven are the
  // open retail arcade. Use the actual arcade pitch on both levels.
  arcadePiers(f);
  const guards=new FacadePanels();
  howardShopDoors(f,guards,howard,rooms);
  arcadeDeck(f);
  const [insideStart,insideEnd]=retailArcade(f,guards,rooms);
  arcadeGuard(f,guards);
  arcadeBraces(f);
  // Closed side of the arcade where the southern flush frontage begins.
  panel(f,wall(arcade,2.7,0,-1),0,2.7,0,4.12,stone);
  const streetFrontEnd=f.positions.length/3;
  offices(f,fremont,68.5,11,pitch,i=>i<7,windows,rooms,fremontRooms);
  offices(f,howard,41.1,7,41.1/7,i=>i===6,windows,rooms,howardRooms);
  sides(f,top,29.18,33.78,'#879b9c');lid(f,top,33.78,roof);
  for(let s=pitch;s<65;s+=pitch)panel(f,wall(2.9,2.7,1,0),s-2.9,s-2.76,29.18,33.78,metal,.018);
  box(f,31.6,23.3,53.6,40.0,33.78,37.70,'#929690');
  const hydrantStart=f.positions.length/3;
  cornerHydrant(f);
  const mesh=f.mesh(material);
  const exposure=new Uint8Array(mesh.geometry.attributes.position.count);
  exposure.fill(5,streetFrontStart,streetFrontEnd);exposure.fill(0,insideStart,insideEnd);exposure.fill(5,hydrantStart);
  mesh.geometry.setAttribute('roadExposure',new THREE.BufferAttribute(exposure,1));
  mesh.name='215 Fremont Street / recessed retail arcade';root.add(mesh);
  const lit=rooms.mesh(material);lit.name='215 Fremont / occupied office glazing';
  lit.geometry.setAttribute('facadeGrid',new THREE.Float32BufferAttribute(rooms.grid,4));
  mesh.add(lit);
  const glazing=guards.mesh(guardMaterial);glazing.name=fremontGuardGlassName;glazing.castShadow=false;root.add(glazing);
  return true;
}
