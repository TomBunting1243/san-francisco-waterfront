import * as THREE from 'three';
import {FacadePanels,type FacadePoint} from './facade-panels.ts';

type Window={x:number;y:number;z:number;ry:number;w:number;h:number};
type Plan=readonly [number,number];

// SF Building Footprints, polygon 201006.0001520. The survey clips all four corners.
const outline:Plan[]=[
  [-25.85557,-18.35334],[-25.82810,-18.40610],[-23.47223,-18.75273],[-23.41582,-18.71281],
  [-23.05365,-16.37580],[-23.09730,-16.31536],[-25.45473,-15.96762],[-25.50377,-16.01041],
];
const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.63});
const brick='#975e52',reveal='#794b43',sand='#c6b9a5',glass='#404953',metal='#5a5c5a';
const parapet=49.66*.06,deck=49.0*.06,groundHead=.265;

// G-06, State Bar ground-floor plan (August 2020). The two doors are
// registered against the piers. Section and coffee counter are interpretations.
const walk=.045,doorHead=walk+2.15*.06,sash=-.046,leaf=-.076;
type Section=(s:number,y:number,d:number)=>FacadePoint;
const planOf=([x,,z]:FacadePoint):Plan=>[x,z];

function shopBay(p:FacadePanels,pt:Section,l:number,r:number,leaves:number):Plan[]{
  const face=(a:number,b:number,y:number,h:number,d:number,c:string)=>
    p.quad(pt(a,y,d),pt(a,h,d),pt(b,h,d),pt(b,y,d),c);
  const shelf=(a:number,b:number,y:number,front:number,back:number,c:string)=>
    p.quad(pt(a,y,front),pt(a,y,back),pt(b,y,back),pt(b,y,front),c);
  const frame='#495353',sill=walk+.012;
  face(l,r,doorHead+.007,groundHead,sash,'#4b5b60');
  face(l,r,doorHead,doorHead+.007,sash+.0015,frame);
  function fixed(a:number,b:number){
    face(a,b,walk,sill,sash+.003,'#7b807b');
    shelf(a,b,sill,sash+.003,sash-.008,'#95968c');
    if(b-a>.105){
      const mid=(a+b)/2;
      face(mid-.0025,mid+.0025,sill,groundHead,sash+.0025,frame);
    }
  }
  if(!leaves){fixed(l,r);return [];}
  // Howard runs toward the corner in survey order. Main runs away from it.
  const width=leaves*.055+.009;
  const a=leaves===2?l+.012:r-width-.018,b=a+width;
  fixed(l,a);fixed(b,r);
  for(const [j,k] of [[a,a+.0045],[b,b-.0045]]){
    face(Math.min(j,k),Math.max(j,k),walk,doorHead,sash,frame);
    const lo=pt(k,walk,sash),hi=pt(k,doorHead,sash);
    if(k>j)p.quad(lo,hi,pt(k,doorHead,leaf),pt(k,walk,leaf),frame);
    else p.quad(pt(k,walk,leaf),pt(k,doorHead,leaf),hi,lo,frame);
  }
  shelf(a+.0045,b-.0045,doorHead,leaf,sash,frame);
  shelf(a,b,walk,0,leaf,'#aaa496');
  // The surveyed sidewalk stops short of the parcel. Register each narrow
  // landing to its two measured edge intersections at the same grade.
  const [reachA,reachB]=leaves===1?[.117732,.117729]:[.075141,.076114];
  const outerA=pt(a,walk,reachA),outerB=pt(b,walk,reachB);
  p.quad(outerA,pt(a,walk,0),pt(b,walk,0),outerB,'#b4afa1');
  p.quad(pt(a,-.04,0),pt(a,walk,0),outerA,pt(a,-.04,reachA),'#787873');
  p.quad(pt(b,-.04,reachB),outerB,pt(b,walk,0),pt(b,-.04,0),'#787873');
  const left=a+.0045,right=b-.0045;
  for(let i=0;i<leaves;i++){
    const j=left+i*.055,k=j+.055;
    face(j,j+.003,walk,doorHead,leaf,frame);
    face(k-.003,k,walk,doorHead,leaf,frame);
    face(j+.003,k-.003,walk,walk+.011,leaf,'#656a66');
    face(j+.003,k-.003,doorHead-.005,doorHead,leaf,frame);
    // Understated push rail on the otherwise clear lower vision panel.
    face(j+.003,k-.003,walk+.056,walk+.060,leaf+.0018,'#838783');
  }
  return [pt(a,walk,0),pt(a,walk,leaf),pt(b,walk,leaf),pt(b,walk,0)].map(planOf);
}

// 2007 SF Planning DPR 3717/020 and Coolcaesar's 2017 Main Street elevation.
export function add180Howard(b:{id:number},root:THREE.Group,windows:Window[]){
  if(b.id!==192026934)return false;
  const panels=new FacadePanels();
  function cap(ring:Plan[],y:number,color:string){
    for(let i=1;i<ring.length-1;i++)
      panels.triangle([ring[0][0],y,ring[0][1]],[ring[i+1][0],y,ring[i+1][1]],[ring[i][0],y,ring[i][1]],color);
  }
  const mainNotch:Plan[]=[],howardNotch:Plan[]=[];
  const pierBacks:Plan[]=[];
  outline.forEach(([x,z],edge)=>{
    const [x2,z2]=outline[(edge+1)%outline.length],len=Math.hypot(x2-x,z2-z);
    const tx=(x2-x)/len,tz=(z2-z)/len;
    const pt=(s:number,y:number,d:number):FacadePoint=>[x+tx*s+tz*d,y,z+tz*s-tx*d];
    const face=(s:number,t:number,lo:number,hi:number,d:number,color:string)=>
      panels.quad(pt(s,lo,d),pt(s,hi,d),pt(t,hi,d),pt(t,lo,d),color);
    if(edge%2===0){face(0,len,0,parapet,0,brick);return;}
    const pitch=len/8,jamb=.024,top=parapet-.064,rise=(top-groundHead)/12;
    face(0,len,top,parapet,0,sand);
    for(let bay=0;bay<8;bay++){
      const start=pitch*bay,end=pitch*(bay+1),l=start+jamb,r=end-jamb;
      face(start,l,0,top,0,brick);face(r,end,0,top,0,brick);
      const recessed=-.046;
      for(const [s,sign] of [[l,1],[r,-1]]){
        const a=pt(s,0,0),c=pt(s,groundHead,recessed);
        if(sign===1)panels.quad(a,pt(s,groundHead,0),c,pt(s,0,recessed),reveal);
        else panels.quad(pt(s,0,recessed),c,pt(s,groundHead,0),a,reveal);
      }
      if((edge===1&&bay<2)||(edge===7&&bay>=6)){
        // Close the backs of the masonry piers at sash depth for diagonal
        // sightlines from the opposite street, including the clipped corner.
        pierBacks.push(planOf(pt(l,walk,sash)),planOf(pt(r,walk,sash)));
        const leaves=edge===1&&bay===0?1:edge===7&&bay===7?2:0;
        (edge===1?mainNotch:howardNotch).push(...shopBay(panels,pt,l,r,leaves));
      }else{
        panels.quad(pt(l,groundHead,0),pt(l,groundHead,recessed),pt(r,groundHead,recessed),pt(r,groundHead,0),sand);
        face(l,r,0,groundHead,recessed,edge===1||edge===7?'#465450':glass);
        face(l,r,.171,.178,recessed+.0015,metal);
        for(let n=1;n<3;n++){
          const s=l+(r-l)*n/3;face(s-.002,s+.002,0,groundHead,recessed+.0015,metal);
        }
      }
      for(let floor=0;floor<12;floor++){
        const lo=groundHead+floor*rise,sill=lo+rise*.30,hi=lo+rise;
        face(l,r,lo,sill,-.002,sand);
        face(l,r,sill,hi,-.006,glass);
        for(let pane=0;pane<3;pane++){
          const w=(r-l)/3,startPane=l+pane*w;
          if(pane)face(startPane-.0016,startPane+.0016,sill,hi,-.003,metal);
          if((bay*17+floor*7+pane*3+edge)%13===0){
            const [wx,wy,wz]=pt(startPane+w/2,(sill+hi)/2,-.0045);
            windows.push({x:wx,y:wy,z:wz,ry:Math.atan2(tz,-tx),w:w-.007,h:hi-sill-.006});
          }
        }
      }
    }
  });
  // Both shopfronts look into the same room. End its two full-height
  // partitions at the second pier station on each street.
  const main=outline[1],howard=outline[0];
  const dx=(outline[2][0]-main[0])/4,dz=(outline[2][1]-main[1])/4;
  const hx=(outline[7][0]-howard[0])/4,hz=(outline[7][1]-howard[1])/4;
  const rear:Plan=[main[0]+dx+hx,main[1]+dz+hz];
  const m:Plan=[main[0]+dx,main[1]+dz],h:Plan=[howard[0]+hx,howard[1]+hz];
  const floor=[howard,main,...mainNotch,m,rear,h,...howardNotch];
  const at=(q:Plan,y:number):FacadePoint=>[q[0],y,q[1]];
  for(const [a,b,c] of THREE.ShapeUtils.triangulateShape(floor.map(([x,z])=>new THREE.Vector2(x,z)),[]))
    panels.triangle(at(floor[c],walk),at(floor[b],walk),at(floor[a],walk),'#817c6f');
  function inside(a:Plan,b:Plan,lo:number,hi:number,color:string){
    panels.quad(at(a,lo),at(b,lo),at(b,hi),at(a,hi),color);
  }
  // A low, oak-faced service counter turns the corner below a plaster wall.
  // Its end closes against each partition, so oblique views see a real return.
  const q=(u:number,v:number):Plan=>[main[0]+u*dx+v*(hx+(1-u)*(howard[0]-main[0])),
    main[1]+u*dz+v*(hz+(1-u)*(howard[1]-main[1]))];
  // Survey iteration records Main 0/1 then Howard 6/7.
  inside(pierBacks[1],pierBacks[2],walk,groundHead,reveal);
  inside(pierBacks[5],pierBacks[6],walk,groundHead,reveal);
  inside(pierBacks[7],pierBacks[0],walk,groundHead,reveal);
  inside(m,rear,walk,groundHead,'#a39c8d');
  const washStart=panels.positions.length/3;
  const wallMid=q(.53,1);
  inside(rear,wallMid,walk,groundHead,'#b0a492');
  inside(wallMid,h,walk,groundHead,'#b0a492');
  function counterCourse(u:number,v:number,lo:number,hi:number,color:string){
    const nose=q(u,v);
    inside(q(1,v),nose,lo,hi,color);
    inside(nose,q(u,1),lo,hi,color);
  }
  counterCourse(.54,.56,walk,walk+.014,'#514e47');
  counterCourse(.53,.55,walk+.014,walk+.061,'#a48564');
  counterCourse(.523,.543,walk+.061,walk+.067,'#baad94');
  function counterUnderside(u:number,v:number,inU:number,inV:number,y:number){
    cap([q(u,v),q(u,1),q(inU,1),q(inU,inV)],y,'#57534a');
    cap([q(u,v),q(inU,inV),q(1,inV),q(1,v)],y,'#57534a');
  }
  counterUnderside(.53,.55,.54,.56,walk+.014);
  counterUnderside(.523,.543,.53,.55,walk+.061);
  cap([q(.523,.543),q(1,.543),rear,q(.523,1)],walk+.067,'#b7ad99');
  // Drip tray below an overhanging machine head; the open working recess
  // distinguishes the equipment silhouette through the lower sashes.
  function equipment(u:number,v:number,farU:number,farV:number,lo:number,hi:number,color:string,top:string){
    const base=[q(u,v),q(farU,v),q(farU,farV),q(u,farV)];
    base.forEach((a,i)=>inside(base[(i+1)%4],a,lo,hi,color));
    cap(base,hi,top);
  }
  equipment(.69,.61,.85,.71,walk+.067,walk+.071,'#4d504b','#91968c');
  equipment(.69,.666,.85,.71,walk+.071,walk+.090,'#656b65','#656b65');
  equipment(.684,.61,.856,.715,walk+.090,walk+.102,'#747c78','#b4b5a7');
  cap([q(.684,.61),q(.684,.666),q(.856,.666),q(.856,.61)],walk+.090,'#535956');
  // One ceiling covers both shopfront heads and the room behind them.
  const ceiling=[howard,main,m,rear,h];
  cap(ceiling.slice().reverse(),groundHead,'#79776c');
  const cx=outline.reduce((sum,p)=>sum+p[0],0)/outline.length;
  const cz=outline.reduce((sum,p)=>sum+p[1],0)/outline.length;
  const inner:Plan[]=outline.map(([x,z])=>[cx+(x-cx)*.985,cz+(z-cz)*.985]);
  const level=(p:Plan,y:number):FacadePoint=>[p[0],y,p[1]];
  outline.forEach((p,i)=>{
    const j=(i+1)%outline.length;
    panels.quad(level(p,parapet),level(inner[i],parapet),level(inner[j],parapet),level(outline[j],parapet),sand);
    panels.quad(level(inner[j],deck),level(inner[j],parapet),level(inner[i],parapet),level(inner[i],deck),reveal);
  });
  cap(inner,deck,'#b4b7b3');
  // Central roof plant, around 53.9 m above grade in the 2023 LiDAR.
  const plant:Plan[]=[[-24.97779,-18.18763],[-23.96951,-18.34192],[-23.75415,-16.93544],[-24.76244,-16.78114]];
  plant.forEach(([x,z],i)=>{
    const [xx,zz]=plant[(i+1)%4];
    panels.quad([x,deck,z],[x,3.234,z],[xx,3.234,zz],[xx,deck,zz],'#aaa9a0');
  });
  cap(plant,3.234,'#b5b5ac');
  const model=panels.mesh(material);
  // The ordinary architecture batch already accepts normalized dusk radiance.
  // Only the four vertices at the shared wall station carry the warm wash.
  const energy=new Uint8Array(panels.positions.length);
  for(const [index,level] of [[1,6],[2,18],[4,6],[7,18]]){
    energy.set([level,Math.round(level*.64),Math.round(level*.35)],(washStart+index)*3);
  }
  model.geometry.setAttribute('signLight',new THREE.BufferAttribute(energy,3,true));
  model.name='180 Howard Street';root.add(model);return true;
}
