import * as THREE from 'three';
import {FacadePanels,type FacadePoint} from './facade-panels.ts';

type Plan=[number,number];
type Building={id:number;p:number[][]};
const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.55});
const metre=.06,grade=.045;
const plain=[0,0,-1,0];
// The completed Hines dusk photograph shows the outlines illuminated as well as the rooms.
const outlineLight=[.055,1,-3,.72];
const glass='#667f88',shadowGlass='#4a616c',aluminium='#c8cbc4',spandrel='#455760';

// The OSM ring encloses the plaza as well as the tower. Register the
// architect's 75 × 160 ft typical plate within it using the 2023 roof returns.
export function addSpera(b:Building,root:THREE.Group){
  if(b.id!==441638842)return false;
  const [origin,short,,long]=b.p;
  const direction=(to:number[])=>{
    const x=to[0]-origin[0],z=to[1]-origin[1],length=Math.hypot(x,z);
    return [x/length,z/length];
  };
  const [ux,uz]=direction(short),[vx,vz]=direction(long);
  const point=(u:number,v:number,h:number):FacadePoint=>
    [origin[0]+metre*(ux*u+vx*v),grade+metre*h,origin[1]+metre*(uz*u+vz*v)];
  const f=new FacadePanels(),grid:number[]=[];
  const quad=(a:FacadePoint,b:FacadePoint,c:FacadePoint,d:FacadePoint,color:string,uv?:number[][])=>{
    f.quad(a,b,c,d,color);
    const flat=color===aluminium?outlineLight:plain;
    for(const q of uv??[flat,flat,flat,flat])grid.push(...q);
  };
  const width=22.86,length=48.768,u0=1.8,u1=u0+width,v0=11.3,v1=v0+length;
  // Facing each side from the street, s increases left to right. Positive
  // depth is towards the viewer. All dimensions below are in metres.
  function wall(a:Plan,b:Plan){
    const len=Math.hypot(b[0]-a[0],b[1]-a[1]),du=(b[0]-a[0])/len,dv=(b[1]-a[1])/len;
    return (s:number,h:number,depth=0)=>point(a[0]+du*s-dv*depth,a[1]+dv*s+du*depth,h);
  }
  const south=wall([u1,v1],[u1,v0]),north=wall([u0,v0],[u0,v1]);
  const east=wall([u1,v0],[u0,v0]),west=wall([u0,v1],[u1,v1]);
  type Wall=typeof south;
  function panel(w:Wall,l:number,r:number,lo:number,hi:number,color:string,depth=0,seed?:number){
    const uv=(s:number,h:number)=>[s/1.60,(h-4.9)/3.12,2,128+(seed??0)];
    quad(w(l,lo,depth),w(r,lo,depth),w(r,hi,depth),w(l,hi,depth),color,
      seed===undefined?undefined:[uv(l,lo),uv(r,lo),uv(r,hi),uv(l,hi)]);
  }
  // No detached panes. The city's existing filtered curtain-wall shader
  // supplies mullions, spandrels and the residential day/night room pattern.
  function glazing(w:Wall,l:number,r:number,lo:number,hi:number,color:string,seed:number){
    panel(w,l,r,lo,hi,color,0,seed);
  }
  const roofLow=106.6,roofWestNorth=113.6,roofWestSouth=109.9,roofHigh=116.68;
  const vStep=44.4,splitEast=9.1,splitWest=14.3;
  // Each end has two narrow balcony stacks in the architect's floor plans.
  function end(w:Wall,boundary:number,first:number,last:number,seed:number){
    for(const [l,r,top] of [[0,boundary,first],[boundary,width,last]]){
      glazing(w,l,r,0,4.9,'#526366',seed);
      glazing(w,l,r,4.9,top,'#607783',seed);
    }
    for(const along of [3.0,width-5.45]){
      const l=along,r=l+2.45;
      for(let level=3;level<=32;level++){
        const h=4.9+(level-2)*3.12;
        quad(w(l,h,1.55),w(r,h,1.55),w(r,h+.18,1.55),w(l,h+.18,1.55),'#c0c5bf');
        quad(w(l,h+.18,1.55),w(r,h+.18,1.55),w(r,h+.18),w(l,h+.18),'#a9b4b4');
        for(const [a,b,d,e] of [[l,l,0,1.55],[l,r,1.55,1.55],[r,r,1.55,0]]){
          quad(w(a,h+.18,d),w(b,h+.18,e),w(b,h+1.12,e),w(a,h+1.12,d),'#859da2');
        }
      }
    }
  }
  end(east,u1-splitEast,roofHigh,roofLow,12);
  end(west,splitWest-u0,roofWestNorth,roofWestSouth,36);

  // Arquitectonica sheet 12: the two stepped white outlines never cross.
  // The narrow, dark inset rises from ramp level between paired glass fields.
  function longFace(w:Wall,isSouth:boolean){
    const map=(x:number)=>isSouth?length*x:length*(1-x);
    const span=(l:number,r:number)=>[Math.min(map(l),map(r)),Math.max(map(l),map(r))] as const;
    const major=isSouth?roofHigh:roofLow,minor=isSouth?roofWestSouth:roofWestNorth;
    const t=(v1-vStep)/length;
    const stops=[0,.245,t,.505,.67,1];
    const tones=[glass,shadowGlass,'#6e8590',shadowGlass,'#6e8990'];
    for(let i=0;i<stops.length-1;i++){
      const [l,r]=span(stops[i],stops[i+1]),top=stops[i]<t?minor:major;
      const base=isSouth?(i===4?6.6:i===3?4.9:13.5):4.9;
      if(isSouth)panel(w,l,r,0,base,'#38494e');
      else glazing(w,l,r,0,base,glass,22);
      if(i===1||i===3){
        // Recessed smoked-glass ribbons run between taller clear fields.
        // Their opaque spandrels hold their dark value against a bright sky.
        for(let h=base;h<top;){
          const next=Math.min(top,h+3.12),sill=h+(next-h)*.42;
          panel(w,l,r,h,sill,'#40535b');
          glazing(w,l,r,sill,next,tones[i],isSouth?7:52);
          h=next;
        }
      }else glazing(w,l,r,base,top,tones[i],isSouth?7:52);
    }
    // Macroscopic returns and reveals stay visible at car height. Minor
    // glazing bars use continuous shader coordinates across all five bays.
    const rail=.52;
    const hbar=(from:number,to:number,y:number)=>{
      const [l,r]=span(from,to);panel(w,l,r,y-rail,y,aluminium,.10);
    };
    const upright=(at:number,lo:number,hi:number)=>{
      const x=map(at);panel(w,x-rail/2,x+rail/2,lo,hi,aluminium,.12);
    };
    upright(.245,22.6,minor);upright(t,22.6,major);hbar(.245,t,22.9);
    hbar(0,.245,minor);hbar(t,1,major);
    upright(.505,13.2,major-14.0);upright(.67,6.4,major-14.0);
    hbar(0,.505,13.6);hbar(.505,.67,major-14);hbar(.67,1,6.7);
    if(isSouth){
      for(let h=1.2;h<11.9;h+=3.1){
        const [l,r]=span(0,.505);panel(w,l,r,h,h+.09,spandrel,.06);
      }
    }
  }
  longFace(south,true);longFace(north,false);
  function cap(a:number,b:number,c:number,d:number,h:number,tone:string){
    quad(point(a,c,h),point(a,d,h),point(b,d,h),point(b,c,h),tone);
  }
  function step(a:Plan,b:Plan,lo:number,hi:number){
    panel(wall(a,b),0,Math.hypot(a[0]-b[0],a[1]-b[1]),lo,hi,'#74828a');
  }
  cap(u0,splitEast,v0,vStep,roofLow,'#9a9d98');
  cap(splitEast,u1,v0,vStep,roofHigh,'#acb0ac');
  cap(u0,splitWest,vStep,v1,roofWestNorth,'#949b98');
  cap(splitWest,u1,vStep,v1,roofWestSouth,'#8c9593');
  step([splitEast,v0],[splitEast,vStep],roofLow,roofHigh);
  step([splitWest,v1],[splitWest,vStep],roofWestSouth,roofWestNorth);
  step([splitEast,vStep],[u0,vStep],roofLow,roofWestNorth);
  step([splitEast,vStep],[splitWest,vStep],roofWestNorth,roofHigh);
  step([splitWest,vStep],[u1,vStep],roofWestSouth,roofHigh);

  // The low east-end pavilion occupies only the short end of the parcel.
  // The opposite end remains the open approach plaza in the survey.
  const pavilionEnd=1.0,pavilionNear=2.8,pavilionFar=21.8,pavilionTop=12.7;
  const pavilion:Plan[]=[[pavilionNear,pavilionEnd],[pavilionFar,pavilionEnd],[pavilionFar,v0],[pavilionNear,v0]];
  for(let i=0;i<3;i++){
    const a=pavilion[(i+3)%4],b=pavilion[i];
    const face=wall(b,a),len=Math.hypot(a[0]-b[0],a[1]-b[1]);
    glazing(face,0,len,0,4.9,'#576d71',27);
    panel(face,0,len,4.9,pavilionTop,'#475b62');
    panel(face,0,len,pavilionTop-.45,pavilionTop,aluminium,.07);
  }
  cap(pavilionNear,pavilionFar,pavilionEnd,v0,pavilionTop,'#929b96');
  const mesh=f.mesh(material);
  mesh.name='Spera, 39 Tehama / stepped glass tower and Fremont ramp façade';
  mesh.geometry.setAttribute('facadeGrid',new THREE.Float32BufferAttribute(grid,4));
  mesh.geometry.userData.paintVertices=true;
  mesh.castShadow=mesh.receiveShadow=true;
  root.add(mesh);
  return true;
}
