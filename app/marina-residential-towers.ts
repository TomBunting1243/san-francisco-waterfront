import {createFerryFlag} from './ferry-flag.ts';
import * as THREE from 'three';
import {FacadePanels,type FacadePoint} from './facade-panels.ts';

type PlanPoint=number[];
export type Pane={x:number;y:number;z:number;ry:number;w:number;h:number};
type Clip=(plan:PlanPoint[],axis:PlanPoint,limit:number,greater:boolean)=>PlanPoint[];
type Tower={cutU:number;cutV:number;wing:number;upper:number;eave:number;peak:number;
  crown:PlanPoint;balcony:number;upperFloors:number;bladeTop:number;blades:PlanPoint[][]};

const towers:Record<number,Tower>={
  288647982:{cutU:-79.115,cutV:-45.817,wing:28.23,upper:38.86,eave:43.77,peak:46.36,
    crown:[-83.98619,-34.99301],balcony:31,upperFloors:4,bladeTop:43.54,
    blades:[[[-83.58453,-33.85092],[-83.87518,-33.81390],[-83.86361,-33.72301],[-83.57296,-33.76002]],
      [[-85.26771,-35.02637],[-85.22540,-34.70451],[-85.14738,-34.71477],[-85.18969,-35.03663]]]},
  288648571:{cutU:-79.898,cutV:-50.926,wing:27.91,upper:41.17,eave:46.12,peak:48.54,
    crown:[-85.53419,-39.94178],balcony:24,upperFloors:5,bladeTop:45.86,
    blades:[[[-85.44103,-38.66082],[-85.10233,-38.70502],[-85.11500,-38.80215],[-85.45370,-38.75795]],
      [[-86.66870,-39.65477],[-86.72655,-39.98944],[-86.82259,-39.97284],[-86.76474,-39.63817]]]},
};
const shell='#d9cdc3',sash='#626e70',glass='#82959a',rail='#a6a9a4',flatRoof='#b2aaa0';
const axisU:PlanPoint=[.989,-.148],axisV:PlanPoint=[.148,.989];
const surveyToY=(metres:number)=>(metres-3.88)*.06;

const flagstaffs:Record<number,{x:number;z:number;tip:number;drop:number}>={
  288647982:{x:-83.98842,z:-34.98478,tip:56.64,drop:.45},
  288648571:{x:-85.51744,z:-39.93456,tip:58.84,drop:.25},
};
const shaftRadius=.0048;

export function createMarinaFlags(){
  // Nominal one-metre hoist. The dated cloth is folded and partly occluded.
  const scale=1/(6*.3048);
  return Object.entries(flagstaffs).map(([id,{x,z,tip,drop}])=>{
    const flag=createFerryFlag(shaftRadius/scale);
    flag.name='Marina Apartments flag '+id;
    flag.scale.setScalar(scale);
    flag.position.set(x,surveyToY(tip)-drop*.06,z);
    return flag;
  });
}

export function createMarinaResidentialTower(id:number,footprint:PlanPoint[],clip:Clip,material:THREE.MeshStandardMaterial,panes:Pane[]){
  const tower=towers[id];
  if(!tower)return;
  const panels=new FacadePanels();
  const ring=footprint.slice(0,-1);
  const highSide=clip(ring,axisU,tower.cutU,true);
  const upper=clip(highSide,axisV,tower.cutV,false);
  const wingY=surveyToY(tower.wing),upperY=surveyToY(tower.upper);
  const balconyMid=ring[tower.balcony].map((v,i)=>(v+ring[tower.balcony+1][i])/2);

  function roof(plan:PlanPoint[],y:number){
    const points=plan.map(([x,z])=>new THREE.Vector2(x,z));
    for(const triangle of THREE.ShapeUtils.triangulateShape(points,[])){
      const [a,b,c]=triangle.map(i=>[plan[i][0],y,plan[i][1]] as FacadePoint);
      panels.triangle(c,b,a,flatRoof);
    }
  }

  function walls(plan:PlanPoint[],bottom:number,top:number,floors:number){
    const area=plan.reduce((total,[x,z],i)=>{
      const [u,v]=plan[(i+1)%plan.length];
      return total+x*v-z*u;
    },0);
    for(const [i,a] of plan.entries()){
      const b=plan[(i+1)%plan.length];
      const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
      if(length<.001)continue;
      const nx=Math.sign(area)*dz/length,nz=-Math.sign(area)*dx/length;
      function pt(t:number,y:number,out=0):FacadePoint{
        return [a[0]+dx*t+nx*out,y,a[1]+dz*t+nz*out];
      }
      function face(s:number,t:number,lo:number,hi:number,color:string,out=0){
        const corners=[pt(s,lo,out),pt(t,lo,out),pt(t,hi,out),pt(s,hi,out)] as const;
        if(area<0)panels.quad(...corners,color);
        else panels.quad(corners[3],corners[2],corners[1],corners[0],color);
      }
      face(0,1,bottom,top,shell);
      const isBalcony=Math.hypot((a[0]+b[0])/2-balconyMid[0],(a[1]+b[1])/2-balconyMid[1])<.012;
      // The eastern balcony stack sits between the two faceted glazed bays.
      // The mapped edge is its back wall. Leave the volume above each slab open.
      const storey=(top-bottom)/floors;
      if(length<.09)continue;
      // Fine mullion divisions are legible on the documented waterfront faces.
      // A single pane represents the other residential windows at this scale.
      const waterfront=nx*(-.592)+nz*.806>.2;
      const windows=Math.max(1,Math.round(length/.225));
      for(let f=0;f<floors;f++){
        const slab=bottom+f*storey;
        const sill=slab+.14*storey,head=slab+.83*storey;
        for(let j=0;j<windows;j++){
          const s=(j+.09)/windows,t=(j+.91)/windows,m=(s+t)/2;
          const divided=waterfront&&(t-s)*length>.14;
          const transom=sill+.64*(head-sill);
          // Keep the historic glass on most bays. In the residential rows above
          // the podium, replace one light in selected bays with real shared glass.
          if(slab>.90&&(i+j+f)%3===0){
            const end=divided?m-.0018/length:t;
            const top=divided?transom:head;
            if(divided){
              face(m,t,sill,head,glass,.0018);
              face(s,m,transom,head,glass,.0018);
            }
            const [x,y,z]=pt((s+end)/2,(sill+top)/2,.0018);
            // Allow for the shared shader's largest night aperture (.533 on
            // either side, .554 below). The shell shows in the narrow reveal.
            panes.push({x,y,z,ry:Math.atan2(nx,nz),w:(end-s)*length*.93,h:(top-sill)*.90});
          }else face(s,t,sill,head,glass,.0018);
          if(divided){
            face(m-.0018/length,m+.0018/length,sill,head,sash,.0024);
            face(s,t,sill+.64*(head-sill),sill+.66*(head-sill),sash,.0024);
          }
        }
        if(!isBalcony||slab<.03)continue;
        const depth=.073;
        const a=pt(0,slab),b=pt(1,slab),c=pt(1,slab,depth),d=pt(0,slab,depth);
        if(area<0)panels.quad(d,c,b,a,shell);
        else panels.quad(a,b,c,d,shell);
        face(0,1,slab-.011,slab,shell,depth);
        for(const h of [.024,.041,.060])face(0,1,slab+h,slab+h+.003,rail,depth);
        for(const t of [0,.33,.66,.99])face(t,t+.005,slab,slab+.063,rail,depth);
      }
    }
  }
  // Fit the two lower wings independently. Only the exposed terrace surfaces
  // receive roof polygons. The stepped upper footprint retains the mapped bays.
  roof(clip(ring,axisU,tower.cutU,false),wingY);
  roof(clip(highSide,axisV,tower.cutV,true),wingY);
  roof(upper,upperY);
  walls(ring,0,wingY,7);
  walls(upper,wingY,upperY,tower.upperFloors);

  // 2013 City ortho cap picks are aligned to east and north, independently
  // of the parcel axes. B23 separates the pitched crown from the flagstaff.
  const [cx,cz]=tower.crown;
  const eave=surveyToY(tower.eave),peak=surveyToY(tower.peak);
  const cap:PlanPoint[]=[[-10,-23],[10,-23],[23,-10],[23,10],[10,23],[-10,23],[-23,10],[-23,-10]];
  const crown=cap.map(([px,py]):PlanPoint=>[cx-.00839*px-.01142*py,cz+.01142*px-.00839*py]);
  for(const [i,[x,z]] of crown.entries()){
    const [u,v]=crown[(i+1)%crown.length];
    panels.quad([x,eave,z],[u,eave,v],[u,upperY,v],[x,upperY,z],shell);
    panels.triangle([u,eave,v],[x,eave,z],[cx,peak,cz],'#8e9590');
  }
  // The B23 returns locate both axes and tips. The October 2015 photo
  // constrains the apparent brace height. The hidden tripod layout is inferred.
  const northeast=id===288647982;
  const {x,z,tip}=flagstaffs[id];
  function hipY(x:number,z:number){
    // The octagonal hip is the lower envelope of its eight facet planes.
    return Math.min(...crown.map(([ax,az],i)=>{
      const [bx,bz]=crown[(i+1)%crown.length];
      const heightFraction=((bx-ax)*(z-az)-(bz-az)*(x-ax))/((bx-ax)*(cz-az)-(bz-az)*(cx-ax));
      return eave+(peak-eave)*heightFraction;
    }));
  }
  const top=surveyToY(tip),joint=hipY(x,z)+(northeast?1.08:1.18)*.06;
  const spread=(northeast?.65:.85)*.06;
  function tube(dx:number,dz:number,bottom:number,upper:number,r:number,color:string,onHip=false){
    // Horizontal sections give the inclined legs level joints. Cut every foot
    // to the local facet so the inner and outer edges both meet the roof.
    const ring=(atTop:boolean)=>Array.from({length:8},(_,i):FacadePoint=>{
      const px=x+(atTop?0:dx)+r*Math.cos(i*Math.PI/4);
      const pz=z+(atTop?0:dz)+r*Math.sin(i*Math.PI/4);
      return [px,atTop?upper:onHip?hipY(px,pz)-.0003:bottom,pz];
    });
    const lo=ring(false),hi=ring(true);
    for(let i=0;i<8;i++){
      const j=(i+1)%8;
      panels.quad(lo[i],hi[i],hi[j],lo[j],color);
    }
    for(let i=1;i<7;i++)panels.triangle(hi[0],hi[i+1],hi[i],color);
  }
  for(let i=0;i<3;i++){
    const angle=i*2*Math.PI/3;
    tube(spread*Math.cos(angle),spread*Math.sin(angle),0,joint,.0028,'#525657',true);
  }
  tube(0,0,joint-.001,top,shaftRadius,'#c5c9c7');
  // Four flat blade tops are distinct lidar clusters, independent of the hip.
  for(const blade of tower.blades){
    const top=surveyToY(tower.bladeTop);
    roof(blade,top);
    for(const [i,[x,z]] of blade.entries()){
      const [u,v]=blade[(i+1)%blade.length];
      panels.quad([x,wingY,z],[u,wingY,v],[u,top,v],[x,top,z],shell);
    }
  }
  const mesh=panels.mesh(material);
  mesh.name='Marina Apartments residential tower '+id;
  mesh.castShadow=mesh.receiveShadow=true;
  return mesh;
}
