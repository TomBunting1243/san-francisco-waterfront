import * as T from 'three';
import type {FacadePanels} from './facade-panels.ts';
import {plazaPoint as p} from './fremont-station-frame.ts';

const track=-15.5,middle=2.46,leafWidth=1.17,travel=1.11;
type Leaf={start:number;frame:number;end:number;direction:number};

// The two center leaves slide in front of the fixed glass panels. The opening
// proportions are fitted to the paired four-panel entrances in TJPA's 2020
// wayfinding photograph. The bottom rail travels with each pane.
export function addFremontDoorLeaves(glass:FacadePanels){
  const ranges:Leaf[]=[];
  const pane=(a:number,b:number,lo:number,hi:number,ink:string,s=track)=>
    glass.quad(p(s,b,lo),p(s,a,lo),p(s,a,hi),p(s,b,hi),ink);
  function frame(a:number,b:number,lo:number,hi:number,ink:string){
    const back=track-.024,front=track+.024;
    pane(a,b,lo,hi,ink,front);
    pane(a,b,lo,hi,ink,back);
    for(const d of [a,b])glass.quad(p(back,d,lo),p(front,d,lo),p(front,d,hi),p(back,d,hi),ink);
    for(const h of [lo,hi])glass.quad(p(back,a,h),p(front,a,h),p(front,b,h),p(back,b,h),ink);
  }
  for(const direction of [-1,1]){
    const a=direction<0?middle-leafWidth:middle+.004,b=direction<0?middle-.004:middle+leafWidth;
    const start=glass.positions.length/3,edge=.044;
    pane(a+edge,b-edge,.30,2.37,'#b7c8c2');
    const frameStart=glass.positions.length/3;
    frame(a,a+edge,.15,2.46,'#a4b0a9');
    frame(b-edge,b,.15,2.46,'#a4b0a9');
    frame(a+edge,b-edge,.15,.30,'#96a09b');
    frame(a+edge,b-edge,2.37,2.46,'#a4b0a9');
    ranges.push({start,frame:frameStart,end:glass.positions.length/3,direction});
  }
  return ranges;
}

export function setUpFremontDoor(mesh:T.Mesh,leaves:Leaf[]){
  const g=mesh.geometry,color=g.getAttribute('color'),rgba=new Float32Array(color.count*4);
  const delta=new Float32Array(color.count*3);
  const [x,,z]=p(0,travel,0),[ox,,oz]=p(0,0,0);
  for(let i=0;i<color.count;i++)rgba.set([color.getX(i),color.getY(i),color.getZ(i),.25],i*4);
  for(const {start,frame,end,direction} of leaves){
    for(let i=start;i<end;i++){
      delta[i*3]=direction*(x-ox);delta[i*3+2]=direction*(z-oz);
      if(i>=frame)rgba[i*4+3]=1;
    }
  }
  g.setAttribute('color',new T.BufferAttribute(rgba,4));
  if(!leaves.length)return;
  g.morphTargetsRelative=true;g.morphAttributes.position=[new T.BufferAttribute(delta,3)];
  mesh.updateMorphTargets();
  return (open:number)=>{mesh.morphTargetInfluences![0]=Math.max(0,Math.min(1,open));};
}
