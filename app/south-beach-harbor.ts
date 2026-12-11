import * as THREE from 'three';
import type {Font} from 'three/addons/loaders/FontLoader.js';
import {FacadePanels,type FacadePoint} from './facade-panels.ts';

type Plan=[number,number];

// South Beach Harbor Services Building, Pier 40A. Tom Eliot Fisch plans and
// section in Architect, "The Light Aquatic" (2008), Tim Griffith's TEF views,
// Port 2019 View 3 and City 2024 orthophoto 20/167807/405277–8. Scale each
// plan to the long ends of OSM 149167938. B23 fixes the heights and checks
// the deck, canopies, screen and stair. Fine joinery and light are illustrative.
// t runs toward the ballpark, v toward the slips, h is local survey Z in m.
const ground=3.64,floor=7.38,wall=5.31,rim=7.31,west=-5.27;
const roof=(t:number,v:number)=>11.780860-.001682*t+.167730*(v+.0084*t);
function at([t,v]:Plan,h:number):FacadePoint{
  const u=v+.0084*t;
  return [-101.332665+.06*(-.842630*t-.538493*u),-.04+.06*(h-ground),
    -37.905399+.06*(-.538493*t+.842630*u)];
}

export function createHarborServicesBuilding(ring:number[][],material:THREE.MeshStandardMaterial,font:Font){
  const stations=ring.map(([x,z])=>(-.842630*(x+101.332665)-.538493*(z+37.905399))/.06);
  const north=Math.min(...stations),south=Math.max(...stations);
  const p=new FacadePanels(),lights:[number,number,number][]=[];
  const chalk='#d9d4c3',silver='#a2aba6',iron='#46545b',shade='#344852',cedar='#94705b';
  const boards=['#905339','#9e6042','#85503d','#a16b4c','#91583f'];
  // Each run follows its exterior from left to right. No transparent surfaces,
  // extra light objects or separate draws in the static city blocks.
  function panel(a:Plan,b:Plan,lo:number,hi:number,color:string,light=0){
    const start=p.positions.length;
    p.quad(at(a,lo),at(b,lo),at(b,hi),at(a,hi),color);
    if(light)lights.push([start,p.positions.length,light]);
  }
  function post([t,v]:Plan,lo:number,hi:number,w:number,color:string){
    const r=w/2,ends:Plan[]=[[t-r,v-r],[t+r,v-r],[t+r,v+r],[t-r,v+r]];
    for(let i=0;i<4;i++)panel(ends[i],ends[(i+1)%4],lo,hi,color);
  }
  function bar(a:Plan,b:Plan,h:number,width:number,depth:number,color:string,end=h){
    const dt=b[0]-a[0],dv=b[1]-a[1],r=width/(2*Math.hypot(dt,dv));
    const edge=([t,v]:Plan,s:number):Plan=>[t+s*dv*r,v-s*dt*r];
    const foot=[edge(a,1),edge(b,1),edge(b,-1),edge(a,-1)];
    const upper=foot.map((x,i)=>at(x,i===1||i===2?end:h));
    const lower=foot.map((x,i)=>at(x,(i===1||i===2?end:h)-depth));
    for(const i of [0,2])p.quad(lower[i],lower[i+1],upper[i+1],upper[i],color);
    p.quad(upper[0],upper[1],upper[2],upper[3],color);
    p.quad(lower[3],lower[2],lower[1],lower[0],color);
  }
  function slab(corners:[Plan,Plan,Plan,Plan],lo:number,hi:number,top:string,edge:string,below:string){
    const [a,b,c,d]=corners;
    p.quad(at(a,hi),at(b,hi),at(c,hi),at(d,hi),top);
    p.quad(at(d,lo),at(c,lo),at(b,lo),at(a,lo),below);
    for(let i=0;i<4;i++)panel(corners[i],corners[(i+1)%4],lo,hi,edge);
  }

  // The low wall is inside the screen. Retain the measured plane, 20 cm
  // skin and two metre water-side overhang. Nine forecourt ties set Y −.04.
  const eave=-5.54;
  const corners:Plan[]=[[north,eave],[south,eave],[south,rim],[north,rim]];
  const top=corners.map(a=>at(a,roof(...a))),soffit=corners.map(a=>at(a,roof(...a)-.20));
  // Keep the zinc joints in the plane itself, including at grazing angles.
  const zinc=(t:number,v:number)=>at([t,v],roof(t,v));
  for(let i=0;i<35;i++){
    const t=north+(south-north)*i/35,next=north+(south-north)*(i+1)/35,s=next-.039;
    p.quad(zinc(t,eave),zinc(s,eave),zinc(s,rim),zinc(t,rim),['#a5aea8','#a6afa9','#a3ada8'][i%3]);
    p.quad(zinc(s,eave),zinc(next,eave),zinc(next,rim),zinc(s,rim),'#899690');
  }
  p.quad(soffit[3],soffit[2],soffit[1],soffit[0],'#dedccc');
  const walls:Plan[]=[[north,west],[south,west],[south,wall],[north,wall]];
  for(let i=0;i<4;i++){
    const j=(i+1)%4,a=walls[i],b=walls[j];
    p.quad(soffit[i],soffit[j],top[j],top[i],'#657480');
    if(i===2){
      // Set the upper sightline back behind the glass frames. The cedar,
      // shadowed returns and soffit close the viewing pocket on all sides.
      panel(a,b,ground,floor,chalk);
      const inset=wall-.44;
      p.quad(at([south,inset],floor),at([north,inset],floor),
        at([north,inset],roof(north,inset)-.20),at([south,inset],roof(south,inset)-.20),shade);
      p.quad(at([north,inset],floor),at([south,inset],floor),at(a,floor),at(b,floor),cedar);
    }else p.quad(at(a,ground),at(b,ground),at(b,roof(...b)-.20),at(a,roof(...a)-.20),chalk);
  }

  // Glass, shadow bands and window heads sit behind the projecting steel.
  // The warm channels use the same night transition as the other pier fronts.
  function elevation(point:(s:number,d:number)=>Plan,reverse=false){
    function face(l:number,r:number,lo:number,hi:number,d:number,tint:string,light=0){
      panel(point(reverse?r:l,d),point(reverse?l:r,d),lo,hi,tint,light);
    }
    function glass(l:number,r:number,lo:number,hi:number,divisions:number|number[],transom:number,light:number,recess=0){
      const stops=typeof divisions==='number'
        ?Array.from({length:divisions+1},(_,i)=>l+(r-l)*i/divisions):[l,...divisions,r];
      const d=.012-recess;
      for(let i=1;i<stops.length;i++){
        const a=stops[i-1],b=stops[i],warm=Math.round(light*[.86,1,.72,1.08][i%4]);
        face(a,b,lo,transom,d,['#49626a','#55747a','#425d67','#58757a'][i%4],warm);
        face(a,b,transom,hi,d,i%3===1?'#819996':'#759094',warm*1.38);
        face(a,b,hi-.13,hi,d+.021,shade);
        face(a+.09,a+.15,lo+.13,transom-.07,d+.032,'#98a8a1',warm);
        if(recess){
          // Glints above the operable panes and a strip of warm ceiling,
          // separated from the sill and the outer mullions in depth.
          face(a+.10,b-.10,transom-.56,transom-.51,d+.084,'#a5b2aa',warm*1.6);
          face(a+.07,b-.08,lo+.12,lo+.38,d+.14,'#415661',warm*.4);
          if(i%2)face(a+.11,b-.19,hi-.34,hi-.28,d+.066,'#d4d2b5',warm*2.06);
        }
      }
      for(const s of stops)post(point(s,.068),lo,hi,.096,iron);
      for(const h of [lo+.072,transom+.034,hi])bar(point(l,.077),point(r,.077),h,.108,.075,silver);
    }
    function door(center:number,span:number){
      face(center-span/2,center+span/2,ground,6.16,.013,'#45545c');
      for(let j=0;j<4;j++)face(center-span/2,center+span/2,5.79+.10*j,5.83+.10*j,.053,iron);
      face(center-span*.38,center-span*.33,4.56,4.91,.084,silver);
    }
    function wood(l:number,r:number,lo:number,hi:number){
      face(l,r,lo,hi,.014,cedar);
      for(let h=lo+.16;h<hi-.04;h+=.26)face(l,r,h,h+.029,.028,'#795948');
    }
    function glazedDoor(t:number,width:number){
      const l=t-width/2,r=t+width/2;
      for(const s of [l,t,r])post(point(s,.124),ground,6.08,.076,silver);
      bar(point(l,.135),point(r,.135),6.08,.10,.12,iron);
      for(const s of [t-.105,t+.105])post(point(s,.19),4.48,4.97,.038,'#c6c3b0');
    }
    return {face,glass,door,wood,glazedDoor};
  }
  const bay=elevation((t,d)=>[t,wall+d],true);
  const inland=elevation((t,d)=>[t,west-d]);
  const pier=elevation((v,d)=>[north-d,v],true);
  const park=elevation((v,d)=>[south+d,v]);

  // The multipurpose room turns the north corner under the harbor offices.
  // The lobby and balcony fascia line up opposite Dock C.
  // N210 shows paired, unequal operable lights between the main columns.
  const northLights=[-25.62,-23.44,-21.32,-20.42,-18.33];
  bay.glass(north,-17.38,3.72,6.53,northLights,4.48,38);
  for(const [l,r] of [[-21.32,-20.42],[-18.33,-17.38]]){
    bay.face(l,r,5.92,6.01,.12,silver);
    bay.face(l,r,5.80,5.91,.084,iron);
  }
  // A narrow table edge and chair backs behind the multipurpose room
  // crossbar, as seen from outside at dusk. No accessible interior.
  bay.face(-25.82,-21.36,4.34,4.43,.042,'#91765a',9);
  for(const t of [-25.19,-24.29,-23.02,-22.07]){
    bay.face(t-.21,t+.21,4.23,4.66,.054,'#405055',5);
    bay.face(t-.21,t+.21,4.65,4.69,.061,'#a9a895',15);
  }
  bay.wood(north,-17.38,6.54,8.18);
  bay.glass(north,-17.38,8.19,12.31,northLights,10.93,62,.36);
  bay.glass(-17.34,-10.77,7.45,12.31,4,10.93,56,.36);
  bay.glass(-10.56,-5.42,3.68,12.31,4,6.13,42);
  bay.glazedDoor(-8.02,1.84);
  bay.face(-10.56,-5.42,10.84,10.94,.13,silver);
  bay.wood(-5.34,7.56,7.41,12.33);
  bay.glass(7.63,south,7.47,12.31,12,10.91,39,.36);
  bay.glass(13.75,18.71,4.56,6.1,4,5.74,14);
  for(const t of [-15.86,-13.28,-1.83,1.44,4.47,10.14,21.97,24.35])bay.door(t,1.04);
  pier.glass(-1.35,wall,3.72,6.53,4,4.48,36);
  pier.glazedDoor(4.21,1.91);
  pier.wood(-1.35,wall,6.54,8.18);
  pier.glass(-1.35,wall,8.19,10.92,4,10.25,56);
  park.glass(-.71,wall,7.46,10.92,4,10.22,36);
  for(const side of [north,south]){
    const stop=side===north?-1.35:-.71;
    const cap=(v:number,h:number)=>at([side+(side===north?-.014:.014),v],h);
    const a=side===north?wall:stop,b=side===north?stop:wall;
    const start=p.positions.length;
    p.quad(cap(a,10.93),cap(b,10.93),cap(b,roof(side,b)-.33),cap(a,roof(side,a)-.33),'#839d9e');
    lights.push([start,p.positions.length,46]);
    bar([side,stop],[side,wall],roof(side,stop)-.2,.20,.14,iron,roof(side,wall)-.2);
  }
  inland.glass(north,-17.37,3.72,6.53,5,4.48,23);
  inland.glass(-23.35,-17.45,8.10,10.3,4,9.72,32);
  inland.glass(3.86,8.17,8.10,10.21,3,9.62,22);
  inland.glass(16.86,22.93,8.10,10.21,4,9.62,24);
  inland.glass(12.9,16.68,ground+.05,6.05,4,5.44,5);
  for(const t of [20.29,23.25])inland.door(t,1.17);
  // Projecting west stair enclosure and high, glazed entrance behind the slats.
  const entry=elevation((t,d)=>[t,-6.98-d]);
  panel([-10.61,west],[-10.61,-6.98],ground,10.44,cedar);
  panel([.77,-6.98],[.77,west],ground,10.44,chalk);
  panel([-10.61,-6.98],[.77,-6.98],ground,10.44,chalk);
  entry.glass(-10.51,.68,3.69,10.38,6,6.29,30);
  entry.glazedDoor(-8,1.94);
  slab([[-9.99,-9.38],[-5.97,-9.38],[-5.97,-6.95],[-9.99,-6.95]],6.33,6.42,'#a0b5b1',iron,'#8ba6a2');
  slab([[-10.61,-6.99],[.77,-6.99],[.77,west],[-10.61,west]],10.44,10.55,silver,iron,chalk);

  // The continuous lifted ipe screen bows west. The thin courses across
  // the windows let the recesses show through. Its north tip floats past
  // the multipurpose room and the lower south tip screens the stair.
  const screen:[number,number,number][]=[
    [-29.01,-5.34,11.62],[north,-5.89,11.62],[-23.33,-6.35,11.62],[-17.35,-6.93,11.62],
    [-10.62,-7.22,12.26],[-5.36,-7.31,12.26],[.77,-7.24,12.26],[7.27,-7.08,12.26],
    [13.43,-6.79,12.26],[19.74,-6.42,12.06],[south,-5.92,12.00],[32.16,-5.43,9.45],
  ];
  for(let j=1;j<screen.length;j++){
    const [t,v]=screen[j-1],[end,outer,high]=screen[j],a:Plan=[t,v],b:Plan=[end,outer];
    const rows=high<10?16:high<12?27:30;
    for(let i=0;i<rows;i++){
      const step=(high-6.39)/rows,h=6.39+step*i;
      const open=((j===3||j>=6)&&h>8.18&&h<10.05)||(j===5&&h<10.05);
      const lo=h+(open?.12:j===1?.083:.031),color=open?'#8a6852':boards[(i+j)%boards.length];
      panel(a,b,lo,h+step,color);
      panel(b,a,lo,h+step,'#714d3c');
    }
    const divisions=Math.ceil((end-t)/1.55);
    for(let i=0;i<divisions;i++){
      const f=i/divisions;
      post([t+f*(end-t),v+f*(outer-v)+.093],6.42,high-.02,i===0?.105:.057,i===0?iron:'#757a71');
    }
    bar(a,b,high,.115,.04,cedar);
    if(t>=north&&t<south){
      bar([t,v],[t,west],6.56,.14,.16,iron);
      bar([t,v],[t,west],10.20,.14,.16,iron);
    }
  }

  // Exposed outriggers and two banks of suspended steel-and-glass shades.
  // 33 and 84 B23 returns give median tops 10.38 / 10.37 m respectively.
  const grid=[north,-23.44,-17.35,-11.09,-4.85,1.39,7.63,13.87,20.11,south];
  for(const t of grid){
    post([t,wall+.082],ground,roof(t,wall)-.20,.20,'#637178');
    bar([t,wall],[t,rim-.06],roof(t,wall)-.20,.14,.14,'#736c5f',roof(t,rim-.06)-.20);
  }
  for(const [a,b,n] of [[-23.38,-10.77,4],[-4.76,south-.09,10]]){
    slab([[a,wall],[b,wall],[b,7.26],[a,7.26]],10.30,10.38,'#9fb8b7',iron,'#789497');
    for(let i=0;i<=n;i++){
      const t=a+(b-a)*i/n;
      bar([t,wall],[t,7.32],10.36,.108,.15,iron);
      bar([t,7.19],[t,6.71],10.38,.035,.12,silver,roof(t,6.71)-.20);
    }
  }

  // Six timber fascia courses below the cable guard. The deck returns
  // around the south wall as a tapered landing above the open stair.
  const start=-17.35,tip=28.64,edge=8.68,base=6.40,rail=8.43;
  const landing=(v:number)=>tip+(edge-v)*.12;
  const balcony:[Plan,Plan,Plan,Plan]=[[start,wall],[south,wall],[south,edge],[start,edge]];
  const wing:[Plan,Plan,Plan,Plan]=[[south,-2],[landing(-2),-2],[tip,edge],[south,edge]];
  const turn:[Plan,Plan,Plan,Plan]=[[south,-5.31],[32.16,-5.31],[landing(-2)+1.57,-2],[south,-2]];
  for(const plan of [balcony,wing,turn])slab(plan,base,floor,'#97674d','#573e36','#a49b87');
  function fascia(a:Plan,b:Plan){
    for(let i=0;i<6;i++){
      const h=base+i*(floor-base)/6;
      panel(a,b,h+.014,h+.151,boards[i%boards.length]);
    }
  }
  fascia([tip,edge+.024],[start,edge+.024]);
  fascia([start-.024,edge],[start-.024,wall]);
  fascia([landing(-2)+.024,-2],[tip+.024,edge]);
  const railStart:Plan=[start+.052,8.64],railEnd:Plan=[tip-.035,8.64];
  function guard(a:Plan,b:Plan,n:number){
    bar(a,b,rail,.082,.075,iron);
    for(let i=0;i<=n;i++){
      const f=i/n;
      post([a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1])],floor,rail-.05,.069,iron);
    }
    for(const h of [7.64,7.91,8.18]){
      panel(a,b,h,h+.022,'#869697');
      panel(b,a,h,h+.022,'#869697');
    }
  }
  guard(railStart,railEnd,28);
  guard([start+.052,wall],railStart,2);
  guard(railEnd,[landing(-2)-.04,-2],7);
  guard([landing(-2)+1.52,-2],[32.08,-5.24],2);
  guard([32.08,-5.24],[south,-5.24],4);
  for(const t of grid.slice(2)){
    post([t,7.48],ground,base,.145,'#636f75');
    panel([t-.08,8.35],[t-.38,8.35],base-.11,base-.018,'#fae1ad',146);
    bar([t-.38,8.35],[t-.08,8.35],base,.096,.023,iron);
  }
  post([29.33,-4.7],ground,base,.17,'#636f75');

  // Approximate the photographed open treads between the measured grade
  // and upper landing. The public walking mask stops inland of this site.
  const stair=(v:number,d:number):Plan=>[landing(v)+d,v];
  for(let i=0;i<24;i++){
    const v=5.48-7.48*i/24,next=5.48-7.48*(i+1)/24;
    const h=ground+(floor-ground)*(i+1)/24;
    const a=stair(next,.018),b=stair(next,1.55),c=stair(v,1.55),d=stair(v,.018);
    p.quad(at(a,h),at(b,h),at(c,h),at(d,h),'#b2ada0');
    p.quad(at(d,h-.06),at(c,h-.06),at(b,h-.06),at(a,h-.06),'#677076');
    panel(c,d,h-.06,h,'#92928b');
  }
  for(const d of [.048,1.52]){
    const a=stair(5.48,d),b=stair(-2,d);
    bar(a,b,ground+.23,.096,.23,iron,floor+.08);
    bar(a,b,ground+1.15,.076,.085,iron,rail);
    bar(a,b,ground+.69,.032,.031,silver,floor+.60);
    for(let i=0;i<=6;i++){
      const h=ground+(floor-ground)*i/6;
      post(stair(5.48-7.48*i/6,d),h,h+1.12-.09*i/6,.066,iron);
    }
  }

  // Port View 3 and Griffith N202 show white capitals on the wood fascia.
  // The second name faces the city on the panel beside the glazed lobby
  // (Wing Lee SBHSB-5). Griffith N200 also shows the address beneath it.
  // The tree covers part of the A, confirmed by SBYC bylaws, Article II.
  function lettering(words:string,runs:[number,number,number,number,number,string][]){
    const letters=new THREE.ShapeGeometry(font.generateShapes(words,1),2);
    letters.computeBoundingBox();
    const {min,max}=letters.boundingBox!,pos=letters.attributes.position,index=letters.index!;
    for(const [t,v,h,width,height,color] of runs){
      const point=(i:number)=>at([t+width*(pos.getX(i)-min.x)/(max.x-min.x),v],
        h+height*(pos.getY(i)-min.y)/(max.y-min.y));
      for(let i=0;i<index.count;i+=3)
        p.triangle(point(index.getX(i)),point(index.getX(i+1)),point(index.getX(i+2)),color);
    }
    letters.dispose();
  }
  for(const t of [-14.55,-12.68])inland.face(t,t+.017,ground,6.41,.009,'#948f82');
  inland.face(-17.35,-10.61,5.73,5.747,.012,'#a19d91');
  lettering('SOUTH BEACH HARBOR',[
    [-6.25,edge+.061,6.62,-3.50,.215,'#fff7e3'],
    [-15.80,west-.035,5.38,3.55,.20,'#6a7376'],
  ]);
  lettering('PIER 40A',[[-15.80,west-.035,5.03,1.60,.20,'#737b7b']]);

  // Twin grass banks on the apron. The 2024 City ortho fixes the four
  // tapered ends. B23 cuts rise from 3.84 to 4.25–4.29 m before dropping
  // to the low seat walls. Stop landward of the shore and keep Dock C's
  // approach between the lawns open. No change to terrain or Walk support.
  function lawn(left:number,right:number,leftEnd:number,rightEnd:number){
    const lo=11.06,hi=19.86,lip=3.84;
    const section=(v:number,h:number)=>{
      const f=(v-lo)/(hi-lo),a=left+(leftEnd-left)*f,b=right+(rightEnd-right)*f;
      return [at([a,v],lip),at([a+1.36,v],h),at([b-1.36,v],h),at([b,v],lip)];
    };
    const cuts=[[lo,lip],[11.54,3.86],[12.05,4.04],[13.61,4.27],[15,4.22],[17,4.07],[hi,3.91]];
    const colors=['#929769','#959e6e','#99a373','#9da774','#9aa16c','#929962'];
    for(let i=1;i<cuts.length;i++){
      const a=section(cuts[i-1][0],cuts[i-1][1]),b=section(cuts[i][0],cuts[i][1]);
      for(let j=0;j<3;j++)p.quad(a[j],a[j+1],b[j+1],b[j],colors[i-1]);
    }
    panel([left,lo],[right,lo],ground,lip,'#ada793');
    panel([leftEnd,hi],[left,lo],ground,lip,'#bcb39b');
    panel([right,lo],[rightEnd,hi],ground,lip,'#bcb39b');
    slab([[leftEnd,hi],[rightEnd,hi],[rightEnd,20.62],[leftEnd,20.62]],
      ground,4.25,'#d1cbb6','#ada994','#8a887a');
  }
  lawn(-22.78,-12.85,-27.89,-13.10);
  lawn(-2.61,24.01,-2.63,18.37);

  // Short paired benches follow the ends of the lawns, clear of the path.
  function bench(t:number,v:number,slope:number,side:number){
    const unit=1/Math.hypot(slope,1);
    const end=(s:number,d:number):Plan=>[t+unit*(s*slope+d*side),v+unit*(s-d*side*slope)];
    for(const s of [-.69,.69])post(end(s,0),ground,4.09,.10,iron);
    for(const d of [-.18,0,.18])bar(end(-1,d),end(1,d),4.10,.165,.065,'#a36c4e');
    for(let j=0;j<3;j++){
      const d=-.23-j*.035;
      bar(end(-1,d),end(1,d),4.23+j*.13,.07,.113,boards[j+1]);
    }
    for(const s of [-.69,.69])bar(end(s,-.22),end(s,-.30),4.16,.052,.09,iron,4.48);
  }
  for(const v of [15.51,17.77]){
    bench(-12.51,v,0,1);
    bench(-3.26,v,0,-1);
  }
  for(const v of [15.14,17.44])bench(-25.61-(v-15.14)*.58,v,-.58,-1);
  for(const v of [15.43,17.76])bench(21.99-(v-15.43)*.64,v,-.64,1);

  // Circular shades on four measured posts. Only the undersides light up.
  for(const [t,v,h] of [[-30.87,12.74,9.37],[-12.58,12.74,9.36],[-3.38,12.69,9.38],[24.26,12.58,9.42]]){
    post([t,v],ground,h-.08,.116,silver);
    post([t,v],ground,ground+.17,.24,'#777f7c');
    const round=(i:number):Plan=>[t+.53*Math.cos(i*Math.PI/5),v+.53*Math.sin(i*Math.PI/5)];
    for(let i=0;i<10;i++){
      const a=round(i),b=round(i+1);
      p.triangle(at([t,v],h),at(a,h),at(b,h),'#d6d6cb');
      panel(a,b,h-.073,h,'#a9b2ad');
      const from=p.positions.length;
      p.triangle(at([t,v],h-.20),at(b,h-.073),at(a,h-.073),'#eee5cc');
      lights.push([from,p.positions.length,146]);
    }
  }

  const mesh=p.mesh(material),energy=new Uint8Array(p.positions.length);
  for(const [start,end,power] of lights){
    for(let i=start;i<end;i+=3)energy.set([power,Math.round(power*.73),Math.round(power*.42)],i);
  }
  mesh.geometry.setAttribute('signLight',new THREE.BufferAttribute(energy,3,true));
  mesh.name='South Beach Harbor Services Building and yacht club';
  mesh.castShadow=mesh.receiveShadow=true;
  return mesh;
}
