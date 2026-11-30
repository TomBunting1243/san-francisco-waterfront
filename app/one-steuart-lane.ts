import * as THREE from 'three';
import {FacadePanels,type FacadePoint} from './facade-panels.ts';

type Window={x:number;y:number;z:number;ry:number;w:number;h:number};
type Rect=readonly [west:number,north:number,east:number,south:number];
export const oneSteuartGlassName='One Steuart Lane · Howard terrace guard';
const guardGlass=new THREE.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.18,roughness:.25,
  depthWrite:false,side:THREE.DoubleSide});
guardGlass.forceSinglePass=true;
const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.50});
const stone='#d7cbb5',cutStone='#b8ae9b',frame='#797970',ground=.045;
const scale=.06,unit=scale/7; // the Howard 2024 plate has seven pixels per metre
const point=(u:number,v:number,h:number):FacadePoint=>[
  -27.00800104+.0012973094*u-.0084729829*v,ground+h*scale,-33.37263659+.0084728164*u+.0012965840*v];
const glass=['#627c87','#708995','#849597','#60737e','#74868b'];
// 2023 LiDAR planes measured at several elevations, relative to 3.33 m street grade.
// Each band changes its actual plan. The 2010 survey instead contains the old garage.
function plan(floor:number):Rect{
  if(floor===0)return [2752,312,3086,598];
  if(floor<6)return [2763,312,3087,568];
  if(floor<10)return [2785,312,3068,568];
  if(floor<14)return [2785,312,3068,550];
  if(floor<18)return [2785,312,3060,550];
  return [2785,330,3059,549];
}
// A1.01 dimensions the upper Howard property line at 140 feet. Relative to
// its west end the parking, service and restaurant entries are about 4, 10
// and 37 m east. Nelson's 2021 photograph confirms the broad vehicle opening,
// covered drive and vertically ribbed stone between the ground-level bays.
function howardPodium(shell:FacadePanels){
  const west=2752,north=312,span=(3086-west)/7;
  const at=(s:number,h:number,inside=0)=>point(west+s*7,north+inside*7,h);
  const wall=(l:number,r:number,b:number,t:number,d:number,tint:string)=>
    shell.quad(at(l,b,d),at(l,t,d),at(r,t,d),at(r,b,d),tint);
  const head=4.17;
  wall(0,span,head,4.41,0,stone); // continues into the upper 24 cm slab edge
  // Back of the surveyed sidewalk cap, including its short turn at Steuart.
  // Clip the apron at that edge instead of laying another cap over the walk.
  const edgeWest=[2749.1955,303.2646],edgeEast=[3078.1510,301.5836];
  const westV=edgeWest[1]+(edgeEast[1]-edgeWest[1])*(west-edgeWest[0])/(edgeEast[0]-edgeWest[0]);
  const eastU=edgeEast[0]+(3078.3057-edgeEast[0])*(north-edgeEast[1])/(317.5403-edgeEast[1]);
  shell.quad(point(west,westV,0),point(west,north,0),point(eastU,north,0),point(edgeEast[0],edgeEast[1],0),'#afa99a');

  function pier(l:number,r:number){
    // The flutes have a real recessed back and two returns. Keep wide gaps
    // between ribs so the projected pattern resolves from across Howard.
    const count=Math.max(1,Math.round((r-l)/.32)),pitch=(r-l)/count;
    for(let i=0;i<count;i++){
      const a=l+i*pitch,b=a+pitch*.72,c=l+(i+1)*pitch,cut=.065;
      wall(a,b,-.25,head,0,stone);wall(b,c,-.25,head,cut,cutStone);
      shell.quad(at(b,-.25,0),at(b,head,0),at(b,head,cut),at(b,-.25,cut),cutStone);
      shell.quad(at(c,-.25,cut),at(c,head,cut),at(c,head,0),at(c,-.25,0),stone);
    }
  }
  const openings=[
    [.60,7.90,'drive'],[9.28,10.72,'service'],[12.20,14.45,'display'],[16.0,20.8,'display'],
    [21.68,23.95,'display'],[24.72,29.5,'display'],[30.4,35.25,'display'],
    [36.08,38.02,'restaurant'],[38.88,43.10,'display'],[44.0,46.46,'display']
  ] as const;
  let last=0;
  for(const [l,r,type] of openings){
    pier(last,l);last=r;
    const drive=type==='drive',service=type==='service',entry=service||type==='restaurant';
    const depth=drive?8:entry?.9:.50,backH=drive?-.16:0;
    // The photograph obscures the threshold. Match the level pavement seam,
    // then fit a shallow two percent fall into the covered vehicle opening.
    shell.quad(at(l,0),at(l,backH,depth),at(r,backH,depth),at(r,0),drive?'#87847b':'#aea798');
    shell.quad(at(l,0),at(l,head),at(l,head,depth),at(l,backH,depth),drive?'#a49f90':cutStone);
    shell.quad(at(r,backH,depth),at(r,head,depth),at(r,head),at(r,0),drive?'#a49f90':cutStone);
    wall(l,r,backH,head,depth,drive?'#3a3c39':service?'#736f64':'#53676b');
    shell.quad(at(l,head),at(r,head),at(r,head,depth),at(l,head,depth),drive?'#7c7971':cutStone);
    if(drive)continue;
    const mid=(l+r)/2;
    wall(l,r,2.43,2.50,depth-.04,frame);
    if(!service)wall(mid-.032,mid+.032,0,head,depth-.045,frame);
    if(entry){
      for(const center of service?[r-.15]:[mid-.10,mid+.10])
        wall(center-.014,center+.014,.91,1.22,depth-.085,'#b7b4a7');
      wall(l,r,0,.085,depth-.035,frame);
    }
  }
  pier(last,span);
}
export function addOneSteuartLane(b:{id:number},root:THREE.Group,windows:Window[]){
  if(b.id!==667097308)return false;
  const shell=new FacadePanels(),guard=new FacadePanels();
  howardPodium(shell);
  function corners([w,n,e,s]:Rect){return [[w,n],[e,n],[e,s],[w,s]];}
  function slab(r:Rect,y:number,thickness:number,top=stone,slot?:number){
    const [w,n,e,s]=r;
    let perimeter=corners(r),pieces:Rect[]=[r];
    if(slot!==undefined){
      const pitch=(s-n)/12,a=n+slot*pitch,b=a+pitch,inset=e-9.2;
      // The narrow vertical terrace seam opens through the bay-facing cornice.
      pieces=[[w,n,e,a],[w,a,inset,b],[w,b,e,s]];
      perimeter=[[w,n],[e,n],[e,a],[inset,a],[inset,b],[e,b],[e,s],[w,s]];
    }
    for(const section of pieces){
      const p=corners(section),up=p.map(([u,v])=>point(u,v,y)),down=p.map(([u,v])=>point(u,v,y-thickness));
      shell.quad(up[3],up[2],up[1],up[0],top);
      shell.quad(down[0],down[1],down[2],down[3],cutStone);
    }
    for(let i=0;i<perimeter.length;i++){
      const [u,v]=perimeter[i],[u1,v1]=perimeter[(i+1)%perimeter.length];
      shell.quad(point(u,v,y-thickness),point(u,v,y),point(u1,v1,y),point(u1,v1,y-thickness),stone);
    }
  }
  const levels=[0,...Array.from({length:21},(_,i)=>4.65+(67.25-4.65)*i/20)];
  for(let floor=0;floor<levels.length-1;floor++){
    const r=plan(floor),lo=levels[floor],hi=levels[floor+1],p=corners(r);
    const sky=[1,6,10,14,18].includes(floor);
    const thick=sky?.43:.24;
    const joint=floor<10?8:3;
    slab(r,hi,thick,stone,floor>1&&!sky?joint:undefined);
    // A setback exposes the last slab. At a terrace level its outer guard is an
    // open metal cap; the room wall and its night pane physically recede together.
    for(let face=0;face<4;face++){
      if(floor===0&&face===0)continue;
      const [u,v]=p[face],[u1,v1]=p[(face+1)%4],length=Math.hypot(u1-u,v1-v);
      const tu=(u1-u)/length,tv=(v1-v)/length;
      const at=(s:number,y:number,d=0)=>point(u+s*tu+d*tv,v+s*tv-d*tu,y);
      const wall=(a:number,b:number,l:number,h:number,d:number,t:string)=>
        shell.quad(at(a,l,d),at(a,h,d),at(b,h,d),at(b,l,d),t);
      const soffit=(a:number,b:number,y:number,front:number,back:number,t:string)=>
        shell.quad(at(a,y,front),at(b,y,front),at(b,y,back),at(a,y,back),t);
      function reveals(a:number,b:number,h:number,d:number){
        shell.quad(at(a,lo),at(a,h),at(a,h,d),at(a,lo,d),cutStone);
        shell.quad(at(b,lo,d),at(b,h,d),at(b,h),at(b,lo),cutStone);
      }
      const bays=face%2===0?14:12,pitch=length/bays;
      const head=hi-thick;
      for(let k=0;k<bays;k++){
        const a=k*pitch,end=a+pitch;
        if(floor===0){
          // The residential entrance fronts the Steuart Lane cul-de-sac.
          const door=face===1&&(k===5||k===6);
          const back=door?-10:-3.5;
          const start=door?5*pitch:a,finish=door?7*pitch:end;
          if(door&&a!==start)continue;
          const col=3.1,l=start+col,h=finish-col;
          wall(start,l,-.75,head,0,stone);wall(h,finish,-.75,head,0,stone);
          reveals(l,h,head,back);
          wall(l,h,-.75,head,back,door?'#784e40':'#4e6064');
          const mid=(l+h)/2;wall(mid-.37,mid+.37,0,head,back+.21,frame);
          if(door){
            for(let j=0;j<12;j++)for(let i=0;i<6;i++){
              const s=l+(h-l)*(.12+i*.15),y=.56+j*.29;
              wall(s,s+.85,y,y+.11,back+.26,'#b1a490');
            }
            // Open overhead metal grille, with a clear view through the bars.
            for(let j=0;j<21;j++){
              const s=start+(finish-start)*j/21;
              soffit(s,s+.55,head-.10,13,back,'#726e63');
              shell.quad(at(s,head-.09,back),at(s+.55,head-.09,back),at(s+.55,head-.09,13),at(s,head-.09,13),'#817e71');
            }
            wall(start,finish,head-.18,head-.07,13,frame);
          }else{
            for(let j=1;j<=2;j++)wall(start+j*.9,start+j*.9+.27,0,head,.13,'#918980');
          }
          continue;
        }
        const cove=face===1&&k===joint;
        const loadingTerrace=floor===1&&face===0&&k<7;
        const wrap=loadingTerrace||sky&&(face===1||face===0&&k>=bays-4||face===2&&k<4);
        const back=wrap?-14:cove?-10:-1.4;
        const pier=wrap||cove?.7:2.15;
        const l=a+pier,h=end-.5;
        wall(a,l,lo,head,back+1.15,wrap||cove?frame:stone);
        wall(l,end,lo,head,back,glass[(k*5+Math.floor(k/2)+floor*3+face)%glass.length]);
        if(wrap||cove){
          if(loadingTerrace){
            if(k===0)shell.quad(at(a,lo),at(a,head),at(a,head,back),at(a,lo,back),cutStone);
            if(k===6)shell.quad(at(end,lo,back),at(end,head,back),at(end,head),at(end,lo),cutStone);
            // Separate the clear guard from the room glass two metres back.
            wall(a,end,lo,lo+.085,-.35,'#9a9c91');
            const left=a+.38,right=end-.035;
            guard.quad(at(left,lo+.085,-.38),at(left,lo+.95,-.38),at(right,lo+.95,-.38),at(right,lo+.085,-.38),'#9eb7b6');
          }else if(k===0||cove||face===0&&k===bays-4)reveals(a,end,head,back);
          wall(a,end,lo+.95,lo+1.0,-.35,'#818e8e');
          wall(a,a+.35,lo,lo+1,-.35,'#788486');
        }
        if((floor*19+k*11+face*7)%13===2){
          const [x,y,z]=at((l+h)/2,(lo+head)/2,back+.14),outer=at(0,0,1),base=at(0,0);
          windows.push({x,y,z,ry:Math.atan2(outer[0]-base[0],outer[2]-base[2]),w:(h-l)*unit,h:(head-lo)*scale-.005});
        }
      }
    }
  }
  // Inboard lift/plant enclosure. Robust central 2023 roof returns are 70.9–72.1 m.
  const plant:Rect=[2859,369,3012,510],p=corners(plant);
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    const vertex=(k:number,y:number)=>point(p[k][0],p[k][1],y);
    shell.quad(vertex(i,67.25),vertex(i,70.75),vertex(j,70.75),vertex(j,67.25),'#aaa99c');
  }
  slab(plant,70.95,.20,'#c3c0b2');
  const mesh=shell.mesh(material);mesh.name='One Steuart Lane';root.add(mesh);
  const panels=guard.mesh(guardGlass);panels.name=oneSteuartGlassName;root.add(panels);return true;
}
