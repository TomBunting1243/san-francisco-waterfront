import * as THREE from 'three';
import {type addFremontDoorLeaves,setUpFremontDoor} from './fremont-hall-doors.ts';
import {FacadePanels} from './facade-panels.ts';
import type {FerryWalkPool} from './ferry-walk-lights.ts';
import {plazaPoint as pt} from './fremont-station-frame.ts';

export const bayEGlassName='Fremont Muni plaza / Bay E shelter glass';
const glassMaterial=new THREE.MeshStandardMaterial({vertexColors:true,transparent:true,
  depthWrite:false,side:THREE.DoubleSide,roughness:.30,metalness:.03});
glassMaterial.forceSinglePass=true;

// TJPA July 2018 construction update, p7, and Mishalov's Fremont view:
// glazed mezzanine behind the raking columns, white shelter with a level glass
// roof at E, overhead lamps under both. Heights and spacing are photo fits.
export function addFremontPlazaHall(f:FacadePanels,lights:Map<number,number>,root:THREE.Group,glass=new FacadePanels(),
  leaves:ReturnType<typeof addFremontDoorLeaves>=[]){
  const pools:FerryWalkPool[]=[];
  const metal='#adbbb5',trim='#758984';
  const level=(s:number,t:number,d:number,e:number,h:number,ink:string,down=false)=>{
    const a=pt(s,d,h),b=pt(t,d,h),c=pt(t,e,h),v=pt(s,e,h);
    if(down)f.quad(a,b,c,v,ink);else f.quad(v,c,b,a,ink);
  };
  function sides(s:number,t:number,d:number,e:number,lo:number,hi:number,ink:string){
    for(const [x,z,u,v] of [[s,d,s,e],[s,e,t,e],[t,e,t,d],[t,d,s,d]]){
      f.quad(pt(x,z,lo),pt(u,v,lo),pt(u,v,hi),pt(x,z,hi),ink);
    }
  }
  const emit=(first:number,strength:number)=>{
    for(let i=first;i<f.positions.length/3;i++)lights.set(i,strength);
  };
  function pool(s:number,d:number,h:number,r:number,strength:number){
    const [x,y,z]=pt(s,d,h);pools.push({x,y,z,radius:r*.06,strength});
  }
  // The front underside is visible from Fremont. Leave the bus lanes and both
  // street crossings clear. The service band and windows tuck behind the piers.
  const front=14.2,back=69.5,north=-12.0,south=14.7,under=6.35,top=12.42;
  sides(front,back,north,south,under,under+.22,trim);
  sides(front,back,north,south,under+.22,8.10,'#75958e');
  sides(front,back,north,south,8.10,11.60,'#476464');
  sides(front,back,north,south,11.60,top,'#687b77');
  // Exhibit A's central stair begins behind the projecting middle island.
  // Cut its head opening out of the underside before drawing the flight.
  const foot=23.4,landing=36.4,left=-1.30,right=1.37,opening=31.30;
  for(const [s,t,d,e] of [[front,opening,north,south],[landing,back,north,south],
    [opening,landing,north,left],[opening,landing,right,south]]){
    level(s,t,d,e,under,'#abafa7',true);
  }
  const steps=39,run=(landing-foot)/steps,rise=(under+.18-.15)/steps;
  const sideColors=['#a65129','#ab572c','#a6542a','#b05a2b'];
  for(let i=0;i<steps;i++){
    const s=foot+i*run,t=foot+(i+1)*run,lo=.15+i*rise,hi=.15+(i+1)*rise;
    f.quad(pt(s,left,lo),pt(s,right,lo),pt(s,right,hi),pt(s,left,hi),'#777d75');
    level(s,t,left,right,hi,'#9da39a');
  }
  for(const d of [left,right]){
    const edge=d===left?-.072:.072;
    for(let i=0;i<8;i++){
      const s=foot+(landing-foot)*i/8,t=foot+(landing-foot)*(i+1)/8;
      const a=.15+(under+.18-.15)*i/8+.93,b=.15+(under+.18-.15)*(i+1)/8+.93;
      const ink=sideColors[i%sideColors.length];
      if(d===right)f.quad(pt(s,d+edge,.15),pt(t,d+edge,.15),pt(t,d+edge,b),pt(s,d+edge,a),ink);
      else f.quad(pt(t,d+edge,.15),pt(s,d+edge,.15),pt(s,d+edge,a),pt(t,d+edge,b),ink);
      // The inside face ends below the string of tread nosings; the first
      // return closes the short vertical end visible from the approach.
      const I=pt(s,d,a-.93),J=pt(t,d,b-.93),K=pt(t,d,b),L=pt(s,d,a);
      if(d===right)f.quad(J,I,L,K,trim);else f.quad(I,J,K,L,trim);
      if(i===0){
        const v0=pt(s,Math.min(d,d+edge),.15),v1=pt(s,Math.max(d,d+edge),.15);
        f.quad(v0,v1,pt(s,Math.max(d,d+edge),a),pt(s,Math.min(d,d+edge),a),ink);
      }
      const A=pt(s,d,a),B=pt(t,d,b),C=pt(t,d+edge,b),D=pt(s,d+edge,a);
      if(d===right)f.quad(D,C,B,A,'#787d76');else f.quad(A,B,C,D,'#787d76');
    }
  }
  for(const h of [8.10,10.35,11.60])sides(front-.025,back+.025,north-.025,south+.025,h,h+.08,metal);
  for(let d=north+2.82;d<south;d+=2.98)sides(front-.08,front-.018,d,d+.075,8.16,11.6,metal);
  for(let s=front+3;s<back;s+=3.08){
    for(const d of [north-.07,south+.02])sides(s,s+.075,d,d+.05,8.16,11.6,metal);
  }
  // Diffusers have a downward-facing lens. The surrounding socket stays dark.
  // Their positions also seed the shared baked ground-light map.
  function pendant(s:number,d:number,ceiling:number,drop:number){
    const bottom=ceiling-drop,r=.18,at=(angle:number,h:number,rad:number)=>pt(s+rad*Math.cos(angle),d+rad*Math.sin(angle),h);
    sides(s-.027,s+.027,d-.027,d+.027,bottom+.20,ceiling,'#778382');
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,b=(i+1)*Math.PI/4;
      f.quad(at(a,bottom,r),at(a,bottom+.20,.09),at(b,bottom+.20,.09),at(b,bottom,r),metal);
      const first=f.positions.length/3;
      f.triangle(pt(s,d,bottom),at(a,bottom,r),at(b,bottom,r),'#e4e4cd');emit(first,.94);
    }
    pool(s,d,bottom,8.6,.88);
  }
  for(const s of [16.7,29.3,42.2,55.1,67.0])for(const d of [-8.5,2.6,10.8])pendant(s,d,under,.50);
  for(const s of [16.7,29.3,42.2,55.1])for(const d of [-15.4,18.2])pendant(s,d,12.45,.16);

  // Open curbside cantilever. One row of supports leaves the platform route
  // continuous beside the bench and pylon. Roof glass has no depth-writing
  // duplicate underside, even when viewed from a moving car.
  const start=20.9,bays=4,pitch=3.30,d0=21.77,d1=24.38,h=3.08;
  for(let i=0;i<=bays;i++){
    const s=start+i*pitch;
    sides(s-.06,s+.06,d0+.03,d0+.16,.15,h,metal);
    sides(s-.065,s+.065,d0,d1,h-.14,h,metal);
    const first=f.positions.length/3;
    level(s-.040,s+.040,d0+.27,d1-.14,h-.145,'#ece8d2',true);emit(first,.94);
    pool(s,(d0+d1)/2,h-.145,3.25,.63);
    if(i<bays){
      const a=s+.07,b=s+pitch-.07;
      glass.quad(pt(a,d0,h+.015),pt(a,d1,h+.015),pt(b,d1,h+.015),pt(b,d0,h+.015),'#a9d2cf');
    }
  }
  for(const d of [d0,d1])sides(start-.07,start+bays*pitch+.07,d-.028,d+.028,h-.075,h+.03,trim);
  // Small steel-slat bench on the same edge as the posts, behind the pylon.
  for(const s of [28.5,30.4])sides(s-.07,s+.07,d0+.23,d0+.62,.15,.57,trim);
  for(let i=0;i<5;i++){
    const d=d0+.20+i*.10;
    sides(28.2,30.7,d,d+.074,.57,.61,metal);level(28.2,30.7,d,d+.074,.61,metal);
  }
  const canopy=glass.mesh(glassMaterial);canopy.name=bayEGlassName;
  const updateDoor=setUpFremontDoor(canopy,leaves);
  if(updateDoor)root.userData.updateFremontDoor=updateDoor;
  root.add(canopy);
  root.userData.fremontShelterPools=pools;
}
