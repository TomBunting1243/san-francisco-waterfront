// Suiren2022, Commons 119094007 (May 2022): layered jackets, bags, caps,
// shoppers turned to the counters. Foodwise Seasonal Spotlight shows a tray
// presentation, and its Bluma gallery supplies bouquet colors. These small
// figures and activities are illustrative, without lettering or portraiture.
// https://commons.wikimedia.org/wiki/File:Farmers_Market_at_the_Ferry_Building_20220528_-_1.jpg
// https://foodwise.org/programs/seasonal-spotlight/
// https://foodwise.org/articles/in-bluma-growing-organic-flowers-at-sunol-agpark/
import type {InstancedMesh} from 'three';

type Point=[number,number,number];
type Stamp=(mesh:InstancedMesh,x:number,y:number,z:number,w:number,h:number,d:number,
  color:string,roll?:number,pitch?:number,yaw?:number)=>void;
type Brush={boxes:InstancedMesh;rounds:InstancedMesh;shape:Stamp;rise:(x:number,z:number)=>number};
const jackets=['#405e69','#b57a59','#81937f','#7e5551','#c3ad82','#627894'];
const aprons=['#b59b68','#54655c','#9b6750','#576f7d'];
const skinTones=['#b77d5d','#d6a080','#915d47','#c78f6c','#a26a50'];
const hairTones=['#523b32','#393739','#795643','#59443c','#948779'];
const trousers=['#41515a','#55514c','#596572','#484b4c'];

// Draw only when the packing state changes. All shapes use the market's
// existing solids and the same post/sidewalk contact query as the stall.
export function marketFigure({boxes,rounds,shape,rise}:Brush,index:number,x:number,z:number,
  role:'produce'|'flowers'|'shopper',approachZ=z){
  const shopper=role==='shopper',seed=index+(shopper?7:0);
  const side=(seed+Math.floor(seed/4))%2?1:-1,style=seed%4;
  const coat=jackets[seed%jackets.length],cloth=aprons[style];
  const skin=skinTones[seed%5],hair=hairTones[(seed*3)%5],pants=trousers[style];
  const base=rise(x,z);
  // Keep stature fixed as the worker crosses the sloped café approach.
  const scale=Math.min(.94+(seed%6)*.018,(.1135-rise(x,approachZ))/.107);
  const yaw=(shopper?0:Math.PI)+side*(shopper ? .22+.082*style : .14+.075*style);
  const cos=Math.cos(yaw),sin=Math.sin(yaw);
  const lateral=side*.0025,lean=shopper ? .004+.001*style : .005+.0009*style;
  function world(p:Point):Point{
    return [x+scale*(p[0]*cos+p[2]*sin),base+scale*p[1],z+scale*(p[2]*cos-p[0]*sin)];
  }
  function paint(mesh:InstancedMesh,p:Point,w:number,h:number,d:number,color:string,
    roll=0,pitch=0,turn=0){
    shape(mesh,...world(p),scale*w,scale*h,scale*d,color,roll,pitch,yaw+turn);
  }
  function link(a:Point,b:Point,w:number,d:number,color:string){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],length=Math.hypot(dx,dy,dz);
    paint(boxes,[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],w,length+.001,d,color,
      -Math.atan2(dx,Math.hypot(dy,dz)),Math.atan2(dz,dy));
  }

  // One planted foot leads. Evaluate the actual turned rectangle rather
  // than assuming that both shoes are on the centerline's elevation.
  for(const s of [-1,1]){
    const leading=s===side,footX=s*(leading ? .008 : .0095),footZ=leading ? .005 : -.004;
    const turn=s*(leading ? .08 : .19);
    const [fx,,fz]=world([footX,0,footZ]);
    let high=-Infinity;
    for(const u of [-.0047,.0047])for(const v of [-.0075,.0075]){
      const angle=yaw+turn;
      high=Math.max(high,rise(fx+scale*(u*Math.cos(angle)+v*Math.sin(angle)),
        fz+scale*(v*Math.cos(angle)-u*Math.sin(angle))));
    }
    const sole=(high-base)/scale;
    paint(boxes,[footX,sole+.0024,footZ],.0094,.0048,.015,'#393f41',0,0,turn);
    const knee:Point=[s*.0075+lateral*.5,.023,footZ+(leading ? .002 : .004)];
    link([footX,sole+.0035,footZ-.002],knee,.0085,.009,pants);
    link(knee,[s*.006+lateral,.044,0],.010,.011,pants);
  }

  // Overlapping hip, jacket and yoke leave a waist and rounded shoulders.
  paint(rounds,[lateral,.044,0],.034,.024,.025,shopper?coat:pants);
  paint(rounds,[lateral*.6,.058,lean*.5],shopper ? .039 : .036,.049,.029,coat,side*.07,lean*22);
  paint(rounds,[0,.071,lean],.041,.021,.026,coat,side*.065,.10);
  link([0,.073,lean],[0,.087,lean+.002],.010,.010,skin);
  if(shopper){
    paint(rounds,[0,.077,lean],.029,.012,.027,cloth,-side*.16,.19);
    link([side*.008,.076,lean+.008],[side*.005,.052,lean+.011],.007,.003,cloth);
  }else{
    link([0,.041,.011],[0,.070,lean+.010],.022,.003,cloth);
    paint(boxes,[0,.047,.014],.016,.008,.002,coat,0,.12);
    for(const s of [-1,1])link([s*.009,.067,lean+.010],[s*.008,.077,lean],.003,.002,cloth);
  }

  // A chin, a brow shadow under the hairline and a small profile plane.
  // No painted eyes or mouths. The gaze follows the hands or the counter.
  const bow=shopper ? .26 : style===1 ? .35 : .13,headZ=lean+.003;
  paint(rounds,[0,.091,headZ],.022,.026,.022,skin,side*.07,bow);
  paint(rounds,[0,.086,headZ+.003],.016,.015,.015,skin,0,bow);
  paint(rounds,[side*.0015,.091-bow*.008,headZ+.0085],.005,.005,.0055,skin);
  paint(rounds,[0,.095,headZ-.003],.025,.019,.024,hair,-side*.12,bow);
  if(style===0||style===3){
    const cap=style===0?'#a8895b':'#455967';
    paint(rounds,[0,.099,headZ-.001],.026,.014,.025,cap,side*.08,bow);
    paint(rounds,[0,.096,headZ+.006],.028,.004,.026,cap,side*.08,bow);
  }else if(style===1){
    paint(rounds,[0,.092,headZ-.011],.017,.017,.018,hair);
  }else{
    paint(rounds,[-.002,.086,headZ-.007],.025,.027,.016,hair,side*.15,-.14);
  }

  const arm=(s:number,hand:Point)=>{
    const shoulder:Point=[s*.012,.071+side*s*.001,lean];
    const dx=hand[0]-shoulder[0],dy=hand[1]-shoulder[1],dz=hand[2]-shoulder[2];
    const length=Math.hypot(dx,dy,dz),bend=Math.sqrt(Math.max(0,.020**2-length**2/4));
    // Project the outward/downward elbow direction perpendicular to the reach.
    const dot=(s*.62*dx-dy-.35*dz)/(length*length);
    const u=s*.62-dx*dot,v=-1-dy*dot,w=-.35-dz*dot,k=bend/Math.hypot(u,v,w);
    const elbow:Point=[shoulder[0]+dx/2+k*u,shoulder[1]+dy/2+k*v,shoulder[2]+dz/2+k*w];
    link(shoulder,elbow,.0095,.010,coat);
    link(elbow,hand,.007,.007,shopper?coat:skin);
    if(!shopper)paint(rounds,elbow,.012,.012,.012,coat);
    paint(rounds,hand,.010,.010,.011,skin);
  };
  if(shopper){
    // The bag hangs from the low hand, to the outside of the leading leg.
    const grip:Point=[side*.024,.036,.009];
    arm(side,grip);
    if(style===3){
      arm(-side,[-side*.012,.062,.031]);
    }else{
      // Pinch the scarf near the collar while looking down at the crates.
      arm(-side,[-side*.006,.074,.020]);
    }
    paint(boxes,[grip[0],.017,.009],.011,.023,.022,style===0?'#aa7756':'#cfb78d');
    for(const s of [-1,1])link(grip,[grip[0],.028,.009+s*.008],.002,.002,'#87684a');
  }else if(role==='flowers'){
    const grip:Point=[side*.005,.065,.028];
    arm(side,grip);arm(-side,[side*.002,.058,.026]);
    for(const s of [-1,0,1]){
      const flower:Point=[grip[0]+s*.008,.087-Math.abs(s)*.005,.033+s*.003];
      link([0,.051,.025],flower,.0015,.0015,'#617952');
      paint(rounds,flower,.014,.014,.014,['#b96b67','#d5a54a','#bd7991'][s+1]);
    }
  }else if(style===0){
    // An offered tray, with both palms under the short edges.
    for(const s of [-1,1])arm(s,[s*.017,.073,.036]);
    paint(boxes,[0,.078,.036],.043,.003,.021,'#b18a60');
    for(const s of [-1,0,1])paint(rounds,[s*.012,.084,.036],.013,.011,.012,
      ['#a9573e','#d69a4b','#819054'][s+1]);
  }else if(style===3){
    // Rest one hand at the apron and show a piece of fruit in the other.
    arm(side,[side*.021,.076,.037]);arm(-side,[-side*.013,.048,.012]);
    paint(rounds,[side*.021,.085,.037],.015,.014,.014,'#d0984d');
  }else{
    // One hand braces the open paper bag as the other sorts a piece above it.
    arm(side,[side*.014,.073,.031]);
    arm(-side,[-side*.009,.059,.027]);
    paint(rounds,[side*.011,.080,.031],.014,.014,.014,style===1?'#c57044':'#94a260');
    paint(boxes,[0,.056,.028],.017,.021,.012,'#b89160');
    paint(boxes,[0,.066,.028],.019,.003,.014,'#d1b382');
    paint(boxes,[0,.0676,.028],.015,.0005,.010,'#84613f');
  }
}

// Between completed loads, the packer looks toward the parked trolley,
// one forearm across the apron. Keep the two existing round instances.
// The hands stay with the worker throughout the reversible packing stages.
export function marketPacker({boxes,rounds,shape,rise}:Brush,index:number,x:number,z:number,
  cartX:number,cartZ:number,coat:string){
  const side=index%2?1:-1,skin=skinTones[index%skinTones.length],base=rise(x,z);
  const yaw=Math.PI-Math.atan2(cartX-x,z-cartZ)*.73,cos=Math.cos(yaw),sin=Math.sin(yaw);
  function point(u:number,v:number):[number,number]{
    return [x+u*cos+v*sin,z+v*cos-u*sin];
  }
  function box(u:number,y:number,v:number,w:number,h:number,d:number,color:string,roll=0,pitch=0){
    const [a,b]=point(u,v);
    shape(boxes,a,base+y,b,w,h,d,color,roll,pitch,yaw);
  }
  function sleeve([u,y,v]:Point,[a,b,c]:Point,w:number,color:string){
    const dx=a-u,dy=b-y,dz=c-v;
    box((u+a)/2,(y+b)/2,(v+c)/2,w,Math.hypot(dx,dy,dz)+.001,w,color,
      -Math.atan2(dx,Math.hypot(dy,dz)),Math.atan2(dz,dy));
  }
  for(const s of [-1,1]){
    const u=.009*s,v=.003*s*side;
    let sole=-Infinity;
    for(const a of [-.0045,.0045])for(const b of [-.007,.007])
      sole=Math.max(sole,rise(...point(u+a,v+b))-base);
    box(u,sole+.0024,v,.009,.0048,.014,'#374246');
    sleeve([u,sole+.0035,v-.002],[s*.006,.044,0],.0105,trousers[index%4]);
    const elbow:Point=[s*.017,.052,.004],hand:Point=[s*.003,s===side ? .061 : .051,.015];
    sleeve([s*.012,.071,.003],elbow,.0095,coat);
    sleeve(elbow,hand,.0075,coat);
    box(...hand,.008,.007,.007,skin);
  }
  box(0,.042,0,.029,.011,.018,coat);
  let [a,b]=point(0,.002);
  shape(rounds,a,base+.06,b,.039,.051,.029,coat,side*.045,.14,yaw);
  box(0,.055,.013,.022,.030,.002,aprons[index%4],0,.10);
  box(0,.081,.005,.011,.014,.011,skin,0,.25);
  [a,b]=point(0,.008);
  shape(rounds,a,base+.091,b,.022,.026,.024,skin,0,.31,yaw);
  const hat=index%3?'#425462':'#957654';
  box(0,.099,.006,.020,.009,.019,hat,side*.06,.19);
  box(0,.097,.014,.022,.002,.013,hat,side*.06,.19);
}
