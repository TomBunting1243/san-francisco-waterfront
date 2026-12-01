import * as THREE from 'three';
import {FacadePanels,type FacadePoint} from './facade-panels.ts';

type Plan=[number,number];
type Wall=(s:number,h:number,out?:number)=>FacadePoint;
type Light=[number,number,number];
const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.78,metalness:.04});
const width=26.35,depth=20.55,roof=25.20,parapet=26.30,grade=.045;
const neutral='#a09a97',sideMetal='#888a8b',rib='#9b9892',shadow='#696d6c';
const trim='#b3b4af',sash='#798684',glass='#637b7b',blue='#72858b';
// 2023 city lidar, local frame from the mapped Fremont frontage. S increases
// toward Clementina. D increases into the property, away from the ramp.
const axisX=-1.591/Math.hypot(1.591,.180),axisZ=.180/Math.hypot(1.591,.180);
const angle=.0369,cs=Math.cos(angle),sn=Math.sin(angle);
function point(s:number,d:number,h:number):FacadePoint{
  const a=1+cs*s-sn*d,t=-.33+sn*s+cs*d;
  return [-34.195+.06*(axisX*a+axisZ*t),grade+.06*h,-30.483+.06*(axisZ*a-axisX*t)];
}
export function addNatalieGubbCommons(b:{id:number;h:number},root:THREE.Group){
  if(b.id!==939460954)return false;
  const f=new FacadePanels(),lights:{from:number;to:number;color:Light}[]=[];
  const front:Wall=(s,h,out=0)=>point(s,-out,h);
  const flank:Wall=(s,h,out=0)=>point(width+out,s,h);
  const back:Wall=(s,h,out=0)=>point(width-s,depth+out,h);
  const north:Wall=(s,h,out=0)=>point(-out,depth-s,h);
  function panel(w:Wall,a:number,b:number,lo:number,hi:number,c:string,out=0,light?:Light){
    const from=f.positions.length;f.quad(w(a,lo,out),w(b,lo,out),w(b,hi,out),w(a,hi,out),c);
    if(light)lights.push({from,to:f.positions.length,color:light});
  }
  function cap(plan:Plan[],h:number,c:string){
    const indices=THREE.ShapeUtils.triangulateShape(plan.map(([s,d])=>new THREE.Vector2(s,d)),[]);
    for(const [a,b,c1] of indices)f.triangle(point(...plan[a],h),point(...plan[b],h),point(...plan[c1],h),c);
  }
  function solid(plan:Plan[],lo:number,hi:number,c:string,top:string){
    plan.forEach(([s,d],i)=>{const [x,z]=plan[(i+1)%plan.length];
      f.quad(point(s,d,lo),point(x,z,lo),point(x,z,hi),point(s,d,hi),c);});
    cap(plan,hi,top);
  }
  const rectangle=(a:number,d:number,b:number,e:number):Plan[]=>[[a,d],[b,d],[b,e],[a,e]];
  // A narrower projecting bay and the corner box cast real shadows. Keep the
  // rear of each opening grounded in the mass, including its soffit and jambs.
  function band(w:Wall,a:number,b:number,lo:number,hi:number,out:number,c:string){
    panel(w,a,b,lo,hi,c,out);
    f.quad(w(a,lo,0),w(a,lo,out),w(a,hi,out),w(a,hi,0),shadow);
    f.quad(w(b,lo,out),w(b,lo,0),w(b,hi,0),w(b,hi,out),shadow);
    f.quad(w(a,lo,0),w(b,lo,0),w(b,lo,out),w(a,lo,out),shadow);
    f.quad(w(a,hi,out),w(b,hi,out),w(b,hi,0),w(a,hi,0),c);
  }
  function window(w:Wall,a:number,b:number,lo:number,hi:number,out:number,tint:string,columns=2,light?:Light){
    panel(w,a,b,lo,hi,sash,out+.015);
    panel(w,a+.065,b-.065,lo+.075,hi-.075,tint,out+.023,light);
    for(let i=1;i<columns;i++){
      const x=a+(b-a)*i/columns;panel(w,x-.023,x+.023,lo,hi,trim,out+.030);
    }
    panel(w,a,b,hi-.50,hi-.454,trim,out+.033);
  }
  // Painted corrugated fields photographed between the paired apartment
  // openings. A few paired bright/shaded courses retain the pattern at ride scale.
  function ribbed(w:Wall,a:number,b:number,lo:number,hi:number,out:number){
    panel(w,a,b,lo,hi,rib,out+.018);
    for(let y=lo+.12;y<hi-.05;y+=.19)
      panel(w,a,b,y,y+.048,'#7c7e78',out+.030);
  }
  const entryLeft=15.07,entryRight=21.32,entryHead=3.57,entryDepth=.92;
  panel(front,0,width,entryHead,parapet,neutral);
  panel(front,0,entryLeft,0,entryHead,neutral);panel(front,entryRight,width,0,entryHead,neutral);
  panel(flank,0,depth,0,parapet,sideMetal);
  panel(back,0,width,0,parapet,neutral);panel(north,0,depth,0,parapet,'#aaa69f');
  // Roof deck lies inside the surveyed coping rather than on top of it.
  cap(rectangle(0,0,width,depth),roof,'#a5a9a4');
  for(const w of [front,flank,back,north]){
    const length=w===front||w===back?width:depth;
    f.quad(w(0,parapet),w(length,parapet),w(length,parapet,-.17),w(0,parapet,-.17),trim);
    panel((s,h)=>w(length-s,h,-.17),0,length,roof,parapet,'#898f88');
  }
  solid(rectangle(8.8,8.2,15.5,15.6),roof,28.25,'#969d99','#a5aaa5');
  solid(rectangle(16.4,3.4,20.0,13.8),roof,27.85,'#959c97','#afb1aa');

  // Santos Prescott completed Fremont photograph 8417. Seven residential
  // courses above the base: gray ribbed fields, staggered punches, narrow
  // projecting glass bay and a warm translucent slot just right of centre.
  const bayLeft=5.80,bayRight=9.27,slotLeft=17.46,slotRight=18.87,topBox=16.30;
  band(front,bayLeft,bayRight,3.65,parapet,.67,sideMetal);
  band(front,slotRight,width,topBox,parapet,.42,neutral);
  for(let storey=0;storey<7;storey++){
    const y=4.17+3.07*storey,lo=y+.43,hi=y+2.17;
    const doubled=storey===1||storey===5;
    for(const [a,b] of [[1.38,5.17],[11.63,15.04]])
      ribbed(front,a,b,lo,hi+(doubled?1.25:0),.004);
    for(const [a,b] of [[.23,1.36],[5.17,5.65],[9.36,11.61],[15.06,16.52]])
      window(front,a,b,lo,hi,0,glass,b-a>1.5?3:2);
    window(front,bayLeft+.18,bayRight-.18,y-.38,y+2.35,.67,storey===3?blue:glass,3,
      storey===3?[.10,.10,.058]:undefined);
    const corn=y>=topBox?.42:0;
    if(storey===3){
      window(front,21.0,width-.13,y-.27,y+2.18,corn,glass,5);
    }else{
      window(front,19.23,20.92,lo,hi,corn,blue,2);
      ribbed(front,20.98,24.1,lo,hi+(doubled?1.25:0),corn);
      window(front,24.16,width-.11,lo,hi,corn,blue,2);
    }
    // Three bays along Clementina, the upper three floors slightly oversailing
    // the lower street wall. The intervening recessed strips stay continuous.
    for(const [a,b] of [[0,4.65],[6.52,12.18],[14.32,20.0]]){
      const projected=storey>=4?.52:0;
      const left=a+.14,right=b-.22;
      window(flank,left,right,y-.16,y+2.05,projected,storey%3===0?glass:blue,3);
    }
    // The courtyard side is visible through the gap beside the lower garden
    // homes. Use the photograph's punched openings and a vertical glass bay.
    for(const [a,b] of [[1.2,3.3],[5.2,7.3],[9.05,11.1],[13.4,16.2],[19.3,21.5],[23.2,25.4]])
      window(back,a,b,lo,hi,0,glass,2);
  }
  for(const [a,b] of [[0,4.65],[6.52,12.18],[14.32,20.0]])band(flank,a,b,topBox,parapet,.50,sideMetal);
  panel(front,slotLeft,slotRight,3.68,parapet,'#d9cdb5',.01,[.58,.43,.25]);
  panel(front,slotLeft+.46,slotLeft+.49,3.68,parapet,'#aaa591',.022);
  for(let y=3.82;y<parapet;y+=1.52)panel(front,slotLeft,slotRight,y,y+.05,'#868980',.025);
  // Ground-floor offices, opaque ventilation screens and the orange portal.
  ribbed(front,.30,4.70,.28,3.40,0);ribbed(front,10.76,14.93,.28,3.40,0);
  panel(front,4.92,10.97,.16,3.43,'#bdb8a7',.012);
  for(let column=0;column<5;column++){
    const a=5.04+column*1.17;
    for(const [lo,hi] of [[.32,1.74],[1.89,3.23]]){
      panel(front,a,a+1.04,lo,hi,'#929585',.025);
      for(let y=lo+.16;y<hi;y+=.22)panel(front,a,a+1.04,y,y+.045,'#b9b7a5',.033);
    }
  }
  // Cut the entrance into the foreground plane; the ordinary podium wall
  // ends around this opening so the recessed door remains visible.
  const entrance:Wall=(s,h,out=0)=>front(s,h,out-entryDepth);
  // Built photograph 8417: pale service equipment occupies the left side of
  // the recess. The orange wall ends at the metal-framed door on the right.
  const serviceEnd=17.35;
  panel(entrance,entryLeft,serviceEnd,0,entryHead,'#b9af99');
  panel(entrance,serviceEnd,entryRight,0,entryHead,'#a45d36');
  panel(entrance,15.62,16.92,1.17,1.74,'#6e7166',.012);
  for(const y of [1.22,1.39,1.56])
    panel(entrance,15.68,16.86,y,y+.052,'#aaa893',.025);
  f.quad(entrance(entryLeft,0),front(entryLeft,0),front(entryLeft,entryHead),entrance(entryLeft,entryHead),'#afaa98');
  f.quad(front(entryRight,0),entrance(entryRight,0),entrance(entryRight,entryHead),front(entryRight,entryHead),'#a46239');
  f.quad(front(entryLeft,entryHead),front(entryRight,entryHead),entrance(entryRight,entryHead),entrance(entryLeft,entryHead),'#b2a48a');
  cap(rectangle(entryLeft,0,entryRight,entryDepth),.013,'#b9b7aa');
  const doorLeft=20.03,doorRight=21.18;
  panel(entrance,doorLeft,doorRight,.013,3.12,'#b5ac95',.019);
  panel(entrance,doorLeft+.072,doorRight-.072,.105,3.04,'#928a68',.033,[.15,.095,.040]);
  panel(entrance,doorLeft+.052,doorRight-.052,2.35,2.41,'#bab29e',.044);
  panel(entrance,doorLeft+.072,doorRight-.072,.91,1.04,'#a79f88',.049);
  band(front,14.93,24.44,3.49,3.84,.79,'#bcb8aa');
  ribbed(front,21.38,25.16,.20,3.37,0);window(front,25.3,width-.10,.18,3.36,0,glass,2);
  window(flank,.20,4.70,.22,3.40,0,blue,3);

  // The back edge of city sidewalk 226 crosses the Fremont wall, then
  // turns back across it near Clementina. Fill only their triangular gap.
  // Local metre stations are the intersections with this building's face.
  cap([[8.92943,0],[25.680521,-.617817],[25.69328,0]],0,'#c4bfae');

  // Photograph 8417 shows low planting at the foot of the corner window.
  // Start the planting on the supported lip of the public walk. The private
  // Clementina passage beyond this lip has a separate ground surface gap.
  const soil:Plan[]=[[26.36,.025],[27.86,.048],[27.84,.238],[26.36,.258]];
  solid(soil,0,.036,'#958d75','#857e64');
  // Photo 8417 shows a low, spreading bank beneath the window. Offset the
  // two shoulders of each section so their highlights follow different contours.
  const foliage=[
    [26.39,.060,.205,.079,.063], [26.48,.032,.217,.125,.089],
    [26.61,.034,.248,.135,.145], [26.82,.061,.235,.114,.139],
    [26.96,.050,.205,.087,.097], [27.07,.051,.228,.107,.082],
    [27.24,.042,.230,.154,.118], [27.42,.053,.208,.136,.124],
    [27.51,.079,.209,.091,.105], [27.69,.061,.226,.100,.112],
    [27.80,.077,.205,.075,.068],
  ].map(([s,near,far,frontHigh,backHigh])=>[
    point(s,near,.036),point(s+.018,near+.032,frontHigh),
    point(s-.011,far-.034,backHigh),point(s,far,.036),
  ]);
  const leafTops=['#788364','#818966','#727e5e','#798365'];
  for(let i=1;i<foliage.length;i++){
    const a=foliage[i-1],b=foliage[i];
    f.quad(a[0],b[0],b[1],a[1],'#627253');
    f.quad(a[1],b[1],b[2],a[2],leafTops[(i-1)%leafTops.length]);
    f.quad(a[2],b[2],b[3],a[3],'#6b7958');
  }
  const start=point(26.36,.133,.036),end=point(27.84,.144,.036);
  const first=foliage[0],last=foliage[foliage.length-1];
  for(let j=0;j<3;j++){
    f.triangle(start,first[j],first[j+1],'#707c5d');
    f.triangle(last[j],end,last[j+1],'#738061');
  }

  // The OSM outline joins both midrises across the open courtyard. Retain
  // the Beale mass behind the four-story garden homes without filling the sky
  // between the Fremont and Beale roofs (2023 lidar; architect's ground plan).
  solid(rectangle(12.45,24.0,26.0,59.7),0,13.1,'#b8b2a2','#a8aba1');
  for(let i=0;i<6;i++){
    const a=24.5+i*5.85,w:Wall=(s,h,out=0)=>point(26+out,s,h);
    for(let j=0;j<4;j++)window(w,a+.32,a+3.95,.52+j*3.12,2.3+j*3.12,.01,glass,3);
  }
  const beale:Plan[]=[[-5.58,62.5],[26.4,62.5],[26.1,83.4],[-10.01,83.24]];
  solid(beale,0,b.h/.06,'#b9b4a5','#a9ada6');
  const building=f.mesh(material),attr=new Uint8Array(f.positions.length);
  for(const l of lights)for(let k=l.from;k<l.to;k++)attr[k]=Math.round(255*l.color[(k-l.from)%3]);
  building.geometry.setAttribute('signLight',new THREE.Uint8BufferAttribute(attr,3,true));
  building.name='Natalie Gubb Commons / Fremont and Clementina';
  root.add(building);return true;
}
