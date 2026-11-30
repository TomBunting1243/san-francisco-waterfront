import {CatmullRomCurve3,MathUtils,Vector3} from 'three';
import {FacadePanels,type FacadePoint} from './facade-panels.ts';
import type {createPeople} from './people.ts';

type UV=[number,number];
const angle=Math.atan2(-.1583,.9874),c=Math.cos(angle),s=Math.sin(angle);
export function parkTowerPlazaPoint(u:number,v:number,height=0):FacadePoint{
  return [-26.848+.06*(u*c-v*s),.045+.06*height,-25.009+.06*(u*s+v*c)];
}

// Planning sheet 14 (PDF p51), clipped to the existing Beale and Howard
// public walks. The inset at v13.15 is the actual return beside the artwork.
const floor:UV[]=[[.1,40.2],[9,38],[9,29.95],[8.45,29.95],[8.45,13.15],[9.05,13.15],
  [9.05,2.8],[37.6,2.8],[37.6,-1.34003],[-2,-1.94961],[-2,5.50747],
  [-1.91930,5.50961],[-1.98355,40.2]];
// Jessica Christian photograph 21758823: three low square tubs and a taller
// container behind the row. Dimensions and separations are photographic fits.
const planters=[
  {u:2.05,v:4.70,w:1.08,d:1.08,h:.46},
  {u:2.05,v:7.85,w:1.08,d:1.08,h:.46},
  {u:2.05,v:11.0,w:1.08,d:1.08,h:.46},
  {u:4.55,v:14.35,w:1.35,d:1.85,h:.60},
];
type Lamp={u:number;v:number;h:number;kind:'spot'|'downlight'};
function reflectedLight(u:number,v:number,lamps:readonly Lamp[]){
  let power=0;
  for(const lamp of lamps){
    const spot=lamp.kind==='spot',radius=lamp.h*(spot?.25:.32);
    const d2=(u-lamp.u-(spot?.8:0))**2+(v-lamp.v)**2;
    power+=(spot?.030:.019)*Math.exp(-d2/(2*radius*radius));
  }
  // The dusk photograph also shows a warm threshold beyond the door bank.
  const dv=Math.max(0,6.45-v,v-12.68);
  return power+.055*Math.exp(-((u-9.05)**2+dv*dv)/8);
}
function appendFloor(lights:FacadePanels,grid:number[],lamps:readonly Lamp[]){
  // Slice at every surveyed change of direction; subdivisions interpolate
  // the downlight pools on the real floor, including its narrow Beale leg.
  const breaks=[...new Set(floor.map(q=>q[1]))].sort((a,b)=>a-b);
  const edges=floor.map((a,i)=>[a,floor[(i+1)%floor.length]]);
  const at=(edge:UV[],v:number)=>MathUtils.lerp(edge[0][0],edge[1][0],(v-edge[0][1])/(edge[1][1]-edge[0][1]));
  for(let i=1;i<breaks.length;i++){
    const low=breaks[i-1],high=breaks[i],mid=(low+high)/2;
    const across=edges.filter(([a,b])=>(a[1]<mid)!==(b[1]<mid)).sort((a,b)=>at(a,mid)-at(b,mid));
    for(let e=0;e<across.length;e+=2){
      const left=across[e],right=across[e+1],rows=Math.ceil((high-low)/1.65);
      const cols=Math.ceil(Math.max(at(right,high)-at(left,high),at(right,low)-at(left,low))/1.65);
      for(let j=0;j<rows;j++)for(let k=0;k<cols;k++){
        const uv=(x:number,y:number):UV=>{
          const v=MathUtils.lerp(low,high,(j+y)/rows);
          return [MathUtils.lerp(at(left,v),at(right,v),(k+x)/cols),v];
        };
        const a=uv(0,0),b=uv(0,1),c=uv(1,1),d=uv(1,0);
        lights.quad(parkTowerPlazaPoint(...a),parkTowerPlazaPoint(...b),parkTowerPlazaPoint(...c),
          parkTowerPlazaPoint(...d),'#bbb8ae');
        for(const [u,v] of [a,b,c,d])grid.push(reflectedLight(u,v,lamps),.71,-12,.18);
      }
    }
  }
}
export function appendParkTowerPlaza(f:FacadePanels,lights:FacadePanels,grid:number[],lamps:readonly Lamp[]){
  appendFloor(lights,grid,lamps);
  const p=parkTowerPlazaPoint;
  for(const {u,v,w,d,h} of planters){
    const corners:UV[]=[[-1,-1],[1,-1],[1,1],[-1,1]];
    const ring=(width:number,depth:number,height:number)=>corners.map(([du,dv])=>p(u+du*width/2,v+dv*depth/2,height));
    const base=ring(w-.045,d-.045,0),rim=ring(w,d,h),inside=ring(w-.10,d-.10,h);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      f.quad(base[i],rim[i],rim[j],base[j],'#a6a398');
      f.quad(rim[i],inside[i],inside[j],rim[j],'#c3c0b1');
    }
    f.quad(inside[3],inside[2],inside[1],inside[0],'#514f3f');
    // Overlapping clumps of arching strap leaves, with the outer leaves
    // returning below the rim as in the daylight photograph.
    for(let i=0;i<11;i++){
      const t=i*2.39996,r=Math.sqrt(i/11);
      const a=u+.36*w*r*Math.cos(t),b=v+.36*d*r*Math.sin(t);
      for(let k=0;k<8;k++){
        const az=t+k*Math.PI/4,dx=Math.cos(az),dz=Math.sin(az);
        const rise=.18+.11*((i+k)%4)/3+(h>.5?.10:0),reach=.22+.15*((i+3*k)%5)/4;
        const root=p(a,b,h+.006),tip=p(a+dx*reach,b+dz*reach,h+rise-(r>.72?.38:.13));
        const left=p(a+dx*reach*.46-dz*.048,b+dz*reach*.46+dx*.048,h+rise);
        const right=p(a+dx*reach*.46+dz*.048,b+dz*reach*.46-dx*.048,h+rise);
        const green=['#475b43','#526547','#68764d','#425541'][(i+k)%4];
        f.triangle(root,left,right,green);f.triangle(left,tip,right,green);
      }
    }
  }
}

const door:UV=[8.76,9.2],view:UV=[4.8,20];
function route(points:UV[]){
  const curve=new CatmullRomCurve3(points.map(q=>new Vector3(...parkTowerPlazaPoint(...q))));
  const length=curve.getLength(),ramp=.72,pace=.06*1.15;
  return {curve,length,ramp,pace,duration:length/pace+ramp};
}
const arrival=route([door,[6.6,9.25],[5.9,11.2],[6.2,14.8],[5.8,17.2],view]);
const departure=route([view,[3.9,21.9],[2.8,22.6],[2.35,21.5],[2.85,18.1],
  [3.0,14.6],[3.9,12.4],[5.7,10.0],door]);
const point=new Vector3(),tangent=new Vector3();
function bearing(r:ReturnType<typeof route>,t:number){
  r.curve.getTangentAt(t,tangent);return Math.atan2(tangent.z,tangent.x);
}
const artDirection=angle;
const lookSeconds=10,doorSeconds=12;
const cycle=arrival.duration+lookSeconds+departure.duration+doorSeconds;
function walk(r:ReturnType<typeof route>,age:number){
  const left=r.duration-age,e=r.ramp;
  const d=age<e?r.pace*age*age/(2*e):left<e?r.length-r.pace*left*left/(2*e):r.pace*(age-e/2);
  const f=MathUtils.clamp(d/r.length,0,1);
  r.curve.getPointAt(f,point);
  return {x:point.x,y:point.y,z:point.z,heading:bearing(r,f),standing:false};
}
function turn(a:number,b:number,t:number){
  return a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*MathUtils.smoothstep(t,0,1);
}
function stop(q:UV,heading:number){
  const [x,y,z]=parkTowerPlazaPoint(...q);return {x,y,z,heading,standing:true};
}
export function parkTowerPlazaVisitorPose(seconds:number){
  let t=MathUtils.euclideanModulo(seconds-297+arrival.duration,cycle);
  if(t<arrival.duration)return walk(arrival,t);
  t-=arrival.duration;
  if(t<lookSeconds)return stop(view,t<1.2?turn(bearing(arrival,1),artDirection,t/1.2):
    turn(artDirection,bearing(departure,0),(t-lookSeconds+1.2)/1.2));
  t-=lookSeconds;
  if(t<departure.duration)return walk(departure,t);
  t-=departure.duration;
  return stop(door,turn(bearing(departure,1),bearing(arrival,0),(t-doorSeconds+1.4)/1.4));
}
const [anchorX,,anchorZ]=parkTowerPlazaPoint(...view);
export function updateParkTowerPlazaVisitor(people:ReturnType<typeof createPeople>,slot:number,seconds:number,
  hour:number,viewerX:number,viewerZ:number,hovered:number){
  if(hour<7||hour>=20||(viewerX-anchorX)**2+(viewerZ-anchorZ)**2>14**2){
    if(!people.isHidden(slot))people.hide(slot);
    return;
  }
  const p=parkTowerPlazaVisitorPose(seconds);
  people.update(slot,p.x,p.z,seconds,1,p.y,hovered===slot?1:0,p.standing,p.heading,
    p.standing?undefined:dt=>parkTowerPlazaVisitorPose(seconds+dt));
}
