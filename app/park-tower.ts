import * as THREE from 'three';
import {FacadePanels,type FacadePoint} from './facade-panels.ts';
import {appendParkTowerPlaza,parkTowerPlazaPoint} from './park-tower-plaza.ts';

type UV=[number,number];
type Pane={x:number;y:number;z:number;ry:number;w:number;h:number};
const meter=.06,angle=Math.atan2(-.1583,.9874),c=Math.cos(angle),s=Math.sin(angle);
export const parkPlazaPoint=parkTowerPlazaPoint;
const point=([u,v]:UV,h:number):FacadePoint=>parkPlazaPoint(u,v,h);
export const parkPlazaGlassName='Park Tower / Howard entrance glass';
type PlazaLamp={u:number;v:number;h:number;kind:'spot'|'downlight'};
export const parkPlazaLamps:readonly PlazaLamp[]=[
  ...[3.4,6.15].flatMap(u=>[8,13,18.2,23.4].map(v=>({u,v,h:10.30,kind:'spot' as const}))),
  ...[4.4,9.5,14.6,19.7,24.8,29.9].map(v=>({u:1.7,v,h:10.64,kind:'downlight' as const})),
];
const plazaGlass=new THREE.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.17,
  depthWrite:false,side:THREE.DoubleSide,roughness:.22,metalness:.04});
plazaGlass.forceSinglePass=true;
const rectangle=(u:number,v:number,width:number,depth:number):UV[]=>[[u,v],[u+width,v],[u+width,v+depth],[u,v+depth]];
const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.58});
const colors=['#8ca9b8','#95b0bc','#9ab7c1','#829ea9','#90acb8','#87a3b6'];
const edge='#abb9bc',silver='#bcc7c6',floor='#b5a897',soffit='#acb1ae';
const podiumId=611390934,middleId=693630048,highId=693630045;
// Local u runs from Howard toward Natoma, v from Beale toward Main.
// Plate widths and corner cut dimensions follow planning presentation sheet 16.
// A 2023 lidar transect places the high plate across v≈10–43, beyond its OSM outline.
const depth=43.6,end=42.1,upperStart=10.45,midCutU=38.85,midCutV=14.7,highCutU=7.55,highCutV=29.85;
const mid:UV[]=[[0,0],[midCutU,0],[midCutU,midCutV],[depth,midCutV],[depth,end],[0,end]];
const high:UV[]=[[0,upperStart],[depth,upperStart],[depth,end],[highCutU,end],[highCutU,highCutV],[0,highCutV]];
const level12=45.38,level13=49.22,level28=106.68;
const highSpacing=3.858,level43=level28+15*highSpacing;

// Planning sheet 14 (p51) locates four pairs of doors and the projecting
// service core. The architect's p2 dusk/p3 lobby photos establish the tall
// overlights and warm returns. Fixture positions, finishes and levels are fits.
function plazaEntrance(f:FacadePanels,lights:FacadePanels,glass:FacadePanels,grid:number[]){
  const at=parkPlazaPoint;
  function lit(a:FacadePoint,b:FacadePoint,c:FacadePoint,d:FacadePoint,color:string,power:number[],cool=.24,late=.60){
    lights.quad(a,b,c,d,color);
    for(const value of power)grid.push(value,late,-12,cool);
  }
  const front=(mesh:FacadePanels,u:number,l:number,r:number,lo:number,hi:number,tint:string)=>
    mesh.quad(at(u,r,lo),at(u,r,hi),at(u,l,hi),at(u,l,lo),tint);
  const floorPatch=(u:number,v:number,x:number,z:number,h:number)=>
    [at(u,v,h),at(u,z,h),at(x,z,h),at(x,v,h)] as const;
  const silver='#a5acad',dark='#66747b',glazed='#a4bdc5',lip=9.05,leaf=9.21,l=2.8,r=13.15;
  // The door leaves sit behind the shallower sidelights and sign head.
  const frames=[l,4.68,6.44,8.00,9.56,11.12,12.68,r];
  for(let i=0;i<frames.length-1;i++){
    const a=frames[i],b=frames[i+1],door=i>=2&&i<=5;
    const u=door?leaf:lip,stile=door?.052:.065,base=door?.095:.14;
    front(f,u,a,b,0,base,silver);
    front(f,u,a,a+stile,base,2.54,dark);
    front(f,u,b-stile,b,base,2.54,dark);
    if(door){
      const x=(a+b)/2;
      front(glass,u,a+stile,x-.026,base,2.54,glazed);
      front(f,u,x-.026,x+.026,base,2.54,silver);
      front(glass,u,x+.026,b-stile,base,2.54,glazed);
      for(const v of [x-.11,x+.11])front(f,u-.055,v-.016,v+.016,.91,1.29,'#bdc3bb');
    }else front(glass,u,a+stile,b-stile,base,2.54,glazed);
    front(f,lip,a,b,2.54,door?2.72:2.62,silver);
    front(glass,lip,a+.034,b,door?2.72:2.62,5.26,glazed);
    front(f,lip,a,a+.034,door?2.72:2.62,5.26,dark);
  }
  // The architect's street photograph resolves the white 250 above the
  // entrance. Place the narrow sign behind the transom glazing.
  front(f,lip+.09,8.82,10.30,2.76,3.20,'#424849');
  const numerals=[[[0,.23],[.04,.28],[.15,.28],[.19,.23],[.18,.16],[.01,0],[.20,0]],
    [[.19,.28],[.025,.28],[.015,.155],[.13,.165],[.19,.12],[.18,.045],[.13,0],[.025,.01]],
    [[.045,0],[0,.045],[0,.235],[.045,.28],[.145,.28],[.19,.235],[.19,.045],[.145,0],[.045,0]]];
  for(const [j,line] of numerals.entries())for(let i=1;i<line.length;i++){
    const [x,y]=line[i-1],[z,h]=line[i],d=.014/Math.hypot(z-x,h-y);
    const nx=-(h-y)*d,ny=(z-x)*d;
    const q=(v:number,h:number)=>at(lip+.075,9.20+j*.28+v,2.84+h);
    lit(q(x-nx,y-ny),q(z-nx,h-ny),q(z+nx,h+ny),q(x+nx,y+ny),'#e0dfd4',[.22,.22,.22,.22],.42,.60);
  }
  // Continuous transoms and vertical mullions divide the upper glass.
  for(const [low,high] of [[5.26,7.78],[7.78,10.67]]){
    front(f,lip,l,r,low,low+.06,dark);
    for(const [a,b] of [[l,6.44],[6.44,9.56],[9.56,r]]){
      front(f,lip,a,a+.055,low+.06,high,dark);
      front(glass,lip,a+.055,b,low+.06,high,glazed);
    }
  }
  for(const v of [6.44,12.68]){
    const u=v===6.44?lip:leaf,x=v===6.44?leaf:lip;
    f.quad(at(u,v,0),at(x,v,0),at(x,v,2.54),at(u,v,2.54),dark);
  }
  f.quad(at(lip,6.44,2.54),at(leaf,6.44,2.54),at(leaf,12.68,2.54),at(lip,12.68,2.54),silver);
  // Photo p3 shows a pale lobby floor, timber ceiling/return and reception.
  // A freestanding bench-sized reception unit follows the sheet 14 symbol.
  lit(...floorPatch(lip,l,37.55,r,0),'#d2c0a1',[.30,.36,.13,.09],-.24,.72);
  // The interior photograph shows a white ceiling beside a broad strip of
  // honey-colored timber that turns down the core wall. Recessed ivory
  // panels interrupt that wall below the slats; their reveals are visible
  // obliquely through the Howard entrance.
  const split=7.0,backWall=37.55;
  lit(at(lip,l,9.82),at(backWall,l,9.82),at(backWall,split,9.82),at(lip,split,9.82),
    '#e4dbca',[.43,.17,.19,.54],-.30,.78);
  lit(at(lip,split,9.82),at(backWall,split,9.82),at(backWall,r,9.82),at(lip,r,9.82),
    '#bb884e',[.56,.22,.26,.67],-.70,.78);
  lit(at(backWall,r,0),at(backWall,r,9.82),at(backWall,l,9.82),at(backWall,l,0),
    '#9a8772',[.055,.23,.15,.06],-.36,.70);
  lit(at(lip,l,0),at(backWall,l,0),at(backWall,l,9.82),at(lip,l,9.82),
    '#bcb9aa',[.12,.055,.21,.30],-.15,.75);
  const sidePanel=(a:number,b:number,v:number,lo:number,hi:number,tint:string,power:number[],cool:number)=>
    lit(at(b,v,lo),at(a,v,lo),at(a,v,hi),at(b,v,hi),tint,power,cool,.77);
  const inset=r+.25;
  for(const [a,b] of [[lip,17],[17,26],[26,backWall]]){
    const head=6.35;
    sidePanel(a,b,r,head,9.82,'#b27c42',[.36,.44,.58,.50],-.73);
    const left=a+.36,right=b-.36;
    sidePanel(a,left,r,0,head,'#bc8c54',[.22,.24,.45,.43],-.65);
    sidePanel(right,b,r,0,head,'#a77542',[.18,.20,.41,.37],-.65);
    sidePanel(left,right,inset,0,head,'#dfd1b5',[.20,.19,.55,.45],-.37);
    lit(at(left,inset,0),at(left,r,0),at(left,r,head),at(left,inset,head),
      '#ad865d',[.09,.07,.30,.35],-.52);
    lit(at(right,r,0),at(right,inset,0),at(right,inset,head),at(right,r,head),
      '#ad865d',[.07,.09,.35,.30],-.52);
    lit(at(left,r,head),at(right,r,head),at(right,inset,head),at(left,inset,head),
      '#b6926b',[.35,.31,.30,.34],-.48);
  }
  // A few representative timber ribs provide real profile at oblique angles.
  // Each sits proud of its larger ceiling and connects to the upper wall.
  for(let u=10.5;u<29;u+=1.15){
    lit(at(u,split,9.76),at(u+.065,split,9.76),at(u+.065,r-.045,9.76),at(u,r-.045,9.76),
      '#9a632f',[.25,.25,.34,.34],-.66);
    sidePanel(u,u+.065,r-.045,6.35,9.76,'#8d5c31',[.20,.21,.30,.30],-.65);
  }
  const top=floorPatch(11.65,3.4,14.4,4.25,1.03);
  lit(...top,'#e0c7a2',[.33,.30,.19,.18],-.36,.74);
  front(f,11.65,3.4,4.25,0,1.03,'#89725c');
  f.quad(at(11.65,4.25,0),at(11.65,4.25,1.03),at(14.4,4.25,1.03),at(14.4,4.25,0),'#978168');

  // Interpret Teresita Fernández's Night Writing by its dark glazed ceramic
  // and blue/violet reflected color field. Do not trace the artist's image.
  const side=8.45,end=29.95,artWidth=(54+10/12)*.3048,artHeight=(36+3/12)*.3048;
  // Mosaika gives the fabricated size. Its total height exceeds the
  // architectural 35ft clearance. Clip to the visible floor/soffit opening
  // without stretching the tiles or inferring the concealed mounting edge.
  const foot=.055,topArt=10.64,artEnd=r+artWidth;
  front(lights,side,r,artEnd,foot,topArt,'#1c253d');
  // Stable wall-local normalized coordinates for the filtered pigment and
  // pinprick field. One physical face covers the exposed ceramic.
  for(const [x,y] of [[1,0],[1,1],[0,1],[0,0]])grid.push(x,y*(topArt-foot)/artHeight,-13,1);
  front(f,side,r,end,0,foot,'#515661');front(f,side,r,end,topArt,10.67,'#47505b');
  front(f,side,artEnd,end,foot,topArt,'#36404b');
  f.quad(at(side,r,0),at(side,r,10.67),at(lip,r,10.67),at(lip,r,0),dark);
  f.quad(at(lip,end,0),at(lip,end,10.67),at(side,end,10.67),at(side,end,0),dark);
  // Projecting heads in short groups against a ribbed silver soffit. Lens
  // quads and housing sides meet at their edges; only lenses emit at dusk.
  for(const {u,v,h,kind} of parkPlazaLamps){
    const down=kind==='downlight';
    const base=(u:number,v:number,halfU:number,halfV:number,y:number)=>floorPatch(u-halfU,v-halfV,u+halfU,v+halfV,y);
    function housing(corners:readonly FacadePoint[],top:number,color:string){
      for(let i=0;i<4;i++){
        const p=corners[i],q=corners[(i+1)%4];
        f.quad(p,q,[q[0],.045+top*meter,q[2]],[p[0],.045+top*meter,p[2]],color);
      }
    }
    if(!down){
      const yoke=base(u,v,.12,.28,10.54);
      housing(yoke,10.67,dark);
      f.quad(yoke[3],yoke[2],yoke[1],yoke[0],'#545959');
    }
    for(const shift of down?[0]:[-.15,.15]){
      const corners=base(u,v+shift,down?.105:.125,down?.105:.105,h);
      if(!down){
        // Slight aim toward the back wall. Both physical heads hang
        // from a common dark crossbar above the plaque and artwork.
        corners[2][1]+=.052*meter;corners[3][1]+=.052*meter;
      }
      housing(corners,down?10.67:10.54,down?silver:'#555b5f');
      lit(corners[3],corners[2],corners[1],corners[0],down?'#dddac7':'#c5c5b7',
        down?[.72,.72,.72,.72]:[.63,.63,.63,.63],.27,.87);
    }
  }
}

// Partition the real roof underside at its surveyed outline vertices and at
// a few lamp stations. Each interval spans between two exterior edges of the
// v-monotone podium. No receiver overlaps a second copy of the roof.
function plazaSoffit(ring:UV[],lights:FacadePanels,grid:number[]){
  const vs=[...new Set([...ring.map(p=>p[1]),4,8,12,15,19,24,29,34,39])].sort((a,b)=>a-b);
  const us=[0,.065,.15,.27,1];
  const power=(u:number,v:number)=>.018+.42*Math.exp(-((u-6)**2/39+(v-8.6)**2/57))
    +.085*Math.exp(-((u-4.7)**2/42+(v-24)**2/77));
  for(let i=1;i<vs.length;i++){
    const v0=vs[i-1],v1=vs[i],mid=(v0+v1)/2;
    const edges=ring.flatMap((a,j)=>{
      const b=ring[(j+1)%ring.length];
      if((a[1]>mid)===(b[1]>mid))return [];
      const uAt=(v:number)=>a[0]+(b[0]-a[0])*(v-a[1])/(b[1]-a[1]);
      return [[uAt(v0),uAt(v1)]];
    }).sort((a,b)=>a[0]+a[1]-b[0]-b[1]);
    if(edges.length!==2)continue;
    const station=(t:number,j:number):UV=>[THREE.MathUtils.lerp(edges[0][j],edges[1][j],t),j?v1:v0];
    for(let j=1;j<us.length;j++){
      const pts=[station(us[j-1],0),station(us[j],0),station(us[j],1),station(us[j-1],1)];
      const q=pts.map(([u,v])=>parkPlazaPoint(u,v,10.67));
      lights.quad(q[0],q[1],q[2],q[3],'#b9bab2');
      for(const [u,v] of pts){
        const warmth=Math.exp(-((u-6)**2/80+(v-9)**2/90));
        grid.push(power(u,v),.80,-12,.75-1.32*warmth);
      }
    }
  }
}

export function addParkTower(b:{id:number;p:number[][]},root:THREE.Group,windows:Pane[]){
  if(b.id!==podiumId&&b.id!==middleId&&b.id!==highId)return false;
  const f=new FacadePanels(),isPodium=b.id===podiumId;
  function cap(p:UV[],height:number,color:string,below=false){
    for(const [i,j,k] of THREE.ShapeUtils.triangulateShape(p.map(v=>new THREE.Vector2(...v)),[]))
      f.triangle(point(p[i],height),point(p[below?j:k],height),point(p[below?k:j],height),color);
  }
  function wall(a:UV,b:UV,lo:number,hi:number,color:string){
    f.quad(point(a,lo),point(a,hi),point(b,hi),point(b,lo),color);
  }
  function block(p:UV[],lo:number,hi:number,color:string,top=color){
    p.forEach((a,i)=>wall(a,p[(i+1)%p.length],lo,hi,color));
    cap(p,hi,top);cap(p,lo,soffit,true);
  }
  // Each three-story curtain-wall module shares glass columns. Individual
  // floor divisions and the alternating fritted fins are physical surfaces.
  function face(a:UV,b:UV,lo:number,hi:number,stories:number,phase:number,blade:number){
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),n=Math.max(1,Math.round(len/1.58));
    const at=(p:number,out=0):UV=>[a[0]+(dx*p+dz*out)/len,a[1]+(dz*p-dx*out)/len];
    const step=(hi-lo)/stories;
    for(let j=0;j<n;j++){
      const l=j*len/n,r=(j+1)*len/n;
      wall(at(l),at(r),lo,hi,colors[(phase+Math.floor(j/3))%colors.length]);
      wall(at(l,.015),at(l+.050,.015),lo,hi,'#778e9c');
      const finSections=isPodium?stories:1;
      for(let k=0;k<finSections;k++)if(blade>0&&(j+phase+k)%2===0){
        const y=lo+k*(hi-lo)/finSections+.13,head=lo+(k+1)*(hi-lo)/finSections-.16,d=blade;
        wall(at(l),at(l,d),y,head,'#627f90');
        wall(at(l,d),at(l+.065,d),y,head,'#b4c6cd');
        wall(at(l+.065,d),at(l+.065),y,head,'#8faab4');
      }
      for(let k=0;k<stories;k++)if((j*7+k+phase*5)%17===1){
        const [x,y,z]=point(at((l+r)/2,.035),lo+(k+.51)*step),p=point(a,0),q=point(b,0);
        windows.push({x,y,z,ry:Math.atan2(q[2]-p[2],p[0]-q[0]),w:(r-l)*meter*.79,h:step*meter*.68});
      }
    }
    for(let k=0;k<stories;k++){
      const h=lo+k*step;
      wall(at(0,.02),at(len,.02),h,h+.28,'#8da4b0');
      wall(at(0,.036),at(len,.036),h+.27,h+.36,silver);
    }
  }
  function storeys(outline:UV[],lo:number,hi:number,stories:number,phase:number,blade:number){
    outline.forEach((a,i)=>face(a,outline[(i+1)%outline.length],lo,hi,stories,phase+i,blade));
  }
  function rail(a:UV,b:UV,h:number){
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
    // Light steel uprights and top cap preserve the view through the glazing.
    const along=(p:number):UV=>[a[0]+dx*p/len,a[1]+dz*p/len];
    for(let p=0;p<len-.07;p+=1.75){
      const left=along(p),right=along(p+.09);
      wall(left,right,h,h+1.19,edge);wall(right,left,h,h+1.19,edge);
    }
    const side:UV=[dz/len*.065,-dx/len*.065];
    const ring:UV[]=[a,[a[0]+side[0],a[1]+side[1]],[b[0]+side[0],b[1]+side[1]],b];
    block(ring,h+1.15,h+1.22,silver);
    wall(a,b,h+.04,h+.22,'#9eb5bb');
  }
  function terrace(p:UV[],h:number,rails:number[]){
    block(p,h-.39,h,edge,floor);
    for(const i of rails)rail(p[i],p[(i+1)%p.length],h);
  }
  function planting(u:number,v:number,w:number,d:number,h:number){
    block(rectangle(u,v,w,d),h,h+.72,'#bbb9ac','#7f8b70');
    block(rectangle(u+.18,v+.16,w-.36,d-.32),h+.72,h+1.02,'#829076');
  }
  const lights=new FacadePanels(),glass=new FacadePanels(),grid:number[]=[];
  if(b.id===podiumId){
    // Rounded diagonal frontage of the recorded podium, retaining the open
    // Howard plaza under the 35-foot silver soffit (ground plan, sheet 14).
    const ring:UV[]=b.p.slice(0,-1).map(([x,z])=>[((x+26.848)*c+(z+25.009)*s)/meter,(-(x+26.848)*s+(z+25.009)*c)/meter]);
    if(THREE.ShapeUtils.isClockWise(ring.map(q=>new THREE.Vector2(...q))))ring.reverse();
    const ground:UV[]=[[9.0,2.8],[37.6,2.8],[37.6,.45],[54.35,.45],[54.35,41.85],[30.0,51.45],[14.8,54.5],[.1,56.25],[.1,40.2],[9.0,38.0]];
    // The final Howard face contains the glazed entrance and projecting
    // artwork core, so the generic dark ground-level window wall ends here.
    for(let i=0;i<ground.length-1;i++)face(ground[i],ground[i+1],.10,10.67,2,1+i,0);
    face([9.0,38.0],[9.0,29.95],.10,10.67,2,10,0);
    for(const [u,v] of [[1,1],[1,17.3],[1,28.4],[10.2,1],[19.5,1],[29,1]]){
      const rim=rectangle(u-.51,v-.51,1.02,1.02);
      for(const [i,a] of rim.entries()){
        const b=rim[(i+1)%rim.length],toward=i===1||i===2;
        for(const [lo,hi,bot,top] of [[.04,2.9,.10,.055],[2.9,8.2,.055,.105],[8.2,10.67,.105,.19]]){
          lights.quad(point(a,lo),point(a,hi),point(b,hi),point(b,lo),silver);
          const gain=(toward?1.15:.76)*(u<5?1:.72);
          for(const p of [bot,top,top,bot])grid.push(p*gain,.75,-12,toward?.18:.67);
        }
      }
    }
    plazaSoffit(ring,lights,grid);
    plazaEntrance(f,lights,glass,grid);
    appendParkTowerPlaza(f,lights,grid,parkPlazaLamps);
    storeys(ring,10.67,level12,9,0,.25);
    cap(ring,level12,floor);
    // Outer exposed edges only. The lower roof continues around the tower
    // toward both Natoma and the linear park as a connected outdoor terrace.
    for(let i=0;i<ring.length;i++){
      const a=ring[i],q=ring[(i+1)%ring.length];
      if((a[0]+q[0])/2>49||(a[1]+q[1])/2>43)rail(a,q,level12);
    }
    planting(46.6,17,1.95,13,level12);planting(13.0,46.75,12,1.55,level12);
  }
  if(b.id===middleId){
    storeys(rectangle(0,0,depth,end),level12,level13,1,2,.31);
    const pocket=rectangle(midCutU,0,depth-midCutU,midCutV);
    for(let i=0;i<5;i++){
      const lo=level13+i*(level28-level13)/5,hi=level13+(i+1)*(level28-level13)/5;
      storeys(mid,lo,hi,3,2+i,.48);terrace(pocket,lo,[0,1]);
      planting(depth-1.36,.65,.93,2.85,lo);
    }
    const setback=rectangle(0,0,depth,upperStart);terrace(setback,level28,[0,1,3]);
    planting(3.0,1.3,13.6,1.6,level28);planting(32.4,1.25,7.5,1.65,level28);
    cap(rectangle(0,upperStart,depth,end-upperStart),level28,soffit,true);
  }
  if(b.id===highId){
    const pocket=rectangle(0,highCutV,highCutU,end-highCutV);
    for(let i=0;i<6;i++){
      const lo=level28+i*3*highSpacing,hi=i===5?level43+highSpacing:lo+3*highSpacing;
      storeys(high,lo,hi,i===5?1:3,3+i,.53);
      terrace(pocket,lo,[2,3]);planting(.65,end-1.45,3.45,.87,lo);
    }
    // The top corner remains open above L43. A raked screen around the two
    // mechanical floors crests at the Beale side, 605 feet above grade.
    const base=level43+highSpacing;
    const screenHeight=(v:number)=>184.45-(v-upperStart)*.235;
    high.forEach((a,i)=>{
      const q=high[(i+1)%high.length],n=Math.max(1,Math.round(Math.hypot(q[0]-a[0],q[1]-a[1])/1.54));
      const interp=(t:number):UV=>[a[0]+(q[0]-a[0])*t,a[1]+(q[1]-a[1])*t];
      for(let j=0;j<n;j++){
        const l=interp(j/n),r=interp((j+1)/n),seam=interp((j+.09)/n);
        const draw=(p:UV,q:UV,color:string)=>f.quad(point(p,base),point(p,screenHeight(p[1])),point(q,screenHeight(q[1])),point(q,base),color);
        draw(l,seam,'#7f939f');draw(seam,r,colors[(i+Math.floor(j/4))%colors.length]);
      }
    });
    // Enclosed roof and recessed mechanical areas follow the stepped DSM.
    cap(high,176.9,'#a0abae');
    block(rectangle(2.05,12.0,39.5,17.6),176.9,179.26,'#98a5a9');
    block(rectangle(16.8,24.1,17.6,4.1),179.26,182.45,'#9ca8aa');
  }
  const mesh=f.mesh(material);mesh.geometry.userData.paintVertices=true;
  mesh.name='Park Tower at Transbay '+b.id;root.add(mesh);
  if(isPodium){
    const practical=lights.mesh(material);practical.name='Park Tower / plaza practicals and lobby';
    practical.geometry.userData.paintVertices=true;
    practical.geometry.setAttribute('facadeGrid',new THREE.Float32BufferAttribute(grid,4));mesh.add(practical);
    const glazing=glass.mesh(plazaGlass);glazing.name=parkPlazaGlassName;glazing.castShadow=false;mesh.add(glazing);
  }
  return true;
}
