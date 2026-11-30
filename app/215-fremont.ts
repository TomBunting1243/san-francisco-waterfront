import * as THREE from 'three';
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
const dark='#405b62',glass='#60848a',roof='#b5b6ad',grade=.045;
const pitch=6.10,arcade=7*pitch;
// Local metres from the Fremont/Howard street-wall intersection. The 2023
// returns put the Fremont wall at plate x 205–208, Howard at y 311. The
// city roof outline includes overhangs and cannot serve as the shopfront.
function point(s:number,t:number,h:number):FacadePoint{
  const x=206+7*t,y=311+7*s;
  return [-27.00800104+.0012973094*x-.0084729829*y,grade+h*.06,-33.37263659+.0084728164*x+.0012965840*y];
}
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
// No tenant or shop window lighting can be identified in the arcade.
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
// The 2017 Colliers and 2026 JLL plans put a short stair along Fremont just
// south of the first internal pier. Street grade climbs toward the lobby.
// Express the porch's relative reveal over the city's level sidewalk datum.
const stairStart=pitch,going=.33,rise=.15,risers=5,stairEnd=stairStart+going*risers;
const lobbyLanding=6*pitch;
function porchHeight(s:number){
  if(s<stairStart||s>=lobbyLanding)return 0;
  if(s<stairEnd)return rise*(1+Math.floor((s-stairStart)/going+1e-8));
  return rise*risers*(lobbyLanding-s)/(lobbyLanding-stairEnd);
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
function arcadeGuard(f:FacadePanels,glazing:FacadePanels){
  // Two exterior views show the parapet across the corner span and the
  // separate clear panels between subsequent piers. Leave the lobby end open.
  for(let bay=0;bay<6;bay++){
    const a=bay*pitch+.30,b=(bay+1)*pitch-.30,west=.16,east=.36;
    const base=(s:number)=>bay===0?.72:porchHeight(Math.max(stairEnd,s))+.12;
    const front=(s:number,h:number)=>point(s,west,h),rear=(s:number,h:number)=>point(s,east,h);
    const l=base(a),r=base(b);
    f.quad(front(a,0),front(b,0),front(b,r),front(a,l),'#9c9f98');
    f.quad(front(a,l),front(b,r),rear(b,r),rear(a,l),'#b7bab1');
    f.quad(rear(b,0),rear(a,0),rear(a,l),rear(b,r),'#a4a69c');
    if(bay===0)continue;
    const top=(s:number)=>base(s)+.90;
    for(const s of [a+.08,(a+b)/2,b-.08])box(f,s-.024,.235,s+.024,.285,base(s),top(s)-.045,'#747e79');
    glazing.quad(point(a,.26,l+.025),point(b,.26,r+.025),point(b,.26,top(b)-.047),point(a,.26,top(a)-.047),'#85aaa6');
    f.quad(point(a,.22,top(a)-.045),point(b,.22,top(b)-.045),point(b,.22,top(b)),point(a,.22,top(a)),'#687470');
    f.quad(point(a,.22,top(a)),point(b,.22,top(b)),point(b,.30,top(b)),point(a,.30,top(a)),'#acb2aa');
    f.quad(point(b,.30,top(b)-.045),point(a,.30,top(a)-.045),point(a,.30,top(a)),point(b,.30,top(b)),'#77847e');
  }
}
function frontage(f:FacadePanels,w:Wall,width:number,bays:number,isFremont:boolean,windows:Pane[],rooms:OfficeGlass){
  const step=isFremont?pitch:width/bays;
  for(let i=0;i<bays;i++){
    const a=i*step,b=i===bays-1?width:(i+1)*step;
    const inArcade=isFremont&&i<7,cornerReturn=!isFremont&&i===bays-1;
    const recess=inArcade?2.70:.25;
    // The northeast end of the Howard facade meets the corner arcade; the
    // last part of its street wall is open below the upper office plate.
    const r=cornerReturn?b-2.70:b;
    if(r<=a)continue;
    const cell=(r-a)/3;
    for(let k=0;k<3;k++){
      const l=a+k*cell,t=l+cell,door=inArcade&&i===5&&k===1;
      const sill=inArcade?(door?porchHeight((l+t)/2)+.02:Math.max(.44,porchHeight(l)+.12,porchHeight(t)+.12)):.44;
      panel(f,w,l,t,0,sill,'#838c87',-recess);
      panel(f,w,l,l+.09,sill,4.12,metal,-recess);
      panel(f,w,l+.09,t,sill,3.36,dark,-recess);
      panel(f,w,l+.09,t,3.36,3.44,metal,-recess);
      panel(f,w,l+.09,t,3.44,4.12,glass,-recess);
      if(inArcade&&(i===0||i===3||i===5)&&k!==2)pane(w,l+.10,t,sill+.01,3.35,-recess,windows);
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
  frontage(f,fremont,68.5,11,true,windows,rooms);frontage(f,howard,41.1,7,false,windows,rooms);
  // Eleven structural bays span the Fremont wall; the first seven are the
  // open retail arcade. Use the actual arcade pitch on both levels.
  for(let i=0;i<=7;i++){
    const s=i*pitch,half=.30;
    box(f,Math.max(0,s-half),.03,s+half,.70,0,4.12,'#acafa7');
  }
  const guards=new FacadePanels();arcadeDeck(f);arcadeGuard(f,guards);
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
  exposure.fill(5,streetFrontStart,streetFrontEnd);exposure.fill(5,hydrantStart);
  mesh.geometry.setAttribute('roadExposure',new THREE.BufferAttribute(exposure,1));
  mesh.name='215 Fremont Street / recessed retail arcade';root.add(mesh);
  const lit=rooms.mesh(material);lit.name='215 Fremont / occupied office glazing';
  lit.geometry.setAttribute('facadeGrid',new THREE.Float32BufferAttribute(rooms.grid,4));
  mesh.add(lit);
  const glazing=guards.mesh(guardMaterial);glazing.name=fremontGuardGlassName;glazing.castShadow=false;root.add(glazing);
  return true;
}
