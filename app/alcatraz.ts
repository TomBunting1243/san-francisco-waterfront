import * as THREE from 'three';

type Project = (lon:number, lat:number) => [number, number];
type Point = [number, number];
type V = THREE.Vector3;
type Row = [sill:number, head:number, bays:number, glass:number|'wash', tint?:THREE.Color];

// Pixel offsets in SF's 2024 z17 orthophoto, NW corner of tile 20962/50637.
// Each cross-section runs SW to NE. The station is (u+v)/2, offsets (u-v)/2.
// USGS B23 classified ground. The extra samples at the southeast end retain
// the parade ground, the steep break above China Alley and the low dock.
const sections = [
  [195, -87,-1, -81,-1, -74,-1, -65,-1, -59,-1],
  [240,-115,-1, -81,14, -55,14, -27,15,   9,-1],
  [320,-104,-1, -80,14, -25,27,  29,15,  64,-1],
  [400,-123,-1, -82,14,   1,29,  35,15, 103,-1],
  [425,-133,-1, -72,20, -23,32,  17,30, 116,-1],
  [475,-164,-1,-160,7,-148,15,-100,22, -13,33, 23,31, 125,-1],
  [550,-123,-1,-112,5, -99,19, -80,27, -10,38, 40,30, 122,-1],
  [620,-150,-1,-147,8,-130,22, -85,30, -22,40, 33,36,  71,23, 90,19,110, 9,130,4,144,-1],
  [685,-137,-1,-128,4,-106,20, -70,26, -25,42, 22,42,  75,21, 87,21, 91, 8,144,3,166,-1],
  [738,-119,-1,-114,7,-100,20, -60,23,  -9,39, 55,38,  75,20, 96,20,100, 8,155,3,182,-1],
  [760,-122,-1,-116,7, -95,20, -65,23,   8,39, 58,38,  75,20, 95,20,103, 8,149,3,182,-1],
  [780,-125,-1,-119,8, -91,19, -69,22, -10,27, 44,21,  76,20, 94,18,108, 4,157,3,182,-1],
  [830,-105,-1,-100,3, -82,18, -69,20, -35,21, 49,20,  90,19,110, 6,144,3,160,-1],
  [870,-105,-1, -98,4, -82,17, -78,19, -40,23, 10,20,  94,20,117,12,142,3,161,-1],
  [907, -91,-1, -85,7, -69,17, -60,19, -30,21,  7,20, 100,21,121,12,144,4,159,-1],
  [942, -58,-1, -52,3, -39,10, -30,16, -10,20, 30,21,  83,17,105,10,122,4,133,-1],
  [966, -27,-1, -22,1, -15, 3, -10, 6,   8,10, 31,13,  62,10, 79, 6, 91,4,105,-1],
  [990,  -3,-1,   8,-1,  16,-1,  28,-1,  41,-1, 52,-1, 61,-1,68,-1],
];

export function alcatrazGeometry(project:Project,sea:number){
  const grass=new THREE.Color('#90926b'),rock=new THREE.Color('#ae9e88');
  const scrub=new THREE.Color('#637656'),shade=new THREE.Color('#55685b');
  const lime=new THREE.Color('#dac7a8'),roof=new THREE.Color('#b2ada0');
  const tank=new THREE.Color('#bdbeb0'),iron=new THREE.Color('#706f66');
  const chalk=new THREE.Color('#dad5bc'),sash=new THREE.Color('#586562'),sill=new THREE.Color('#998f7d');
  const positions:number[]=[],normals:number[]=[],colors:number[]=[],indices:number[]=[];
  function point(u:number,v:number,h:number){
    const lon=(20962+u/512)/2**17*360-180;
    const lat=Math.atan(Math.sinh(Math.PI*(1-2*(50637+v/512)/2**17)))*180/Math.PI;
    const [x,z]=project(lon,lat);
    return new THREE.Vector3(x,sea+h*.06,z);
  }
  const normal=new THREE.Vector3(),edge=new THREE.Vector3();
  function vertex(p:V,tint:THREE.Color){
    positions.push(p.x,p.y,p.z);
    normals.push(Math.round(127*normal.x),Math.round(127*normal.y),Math.round(127*normal.z));
    colors.push(Math.round(255*tint.r),Math.round(255*tint.g),Math.round(255*tint.b));
  }
  function panel(vertices:V[],tint:THREE.Color){
    const [a,b,c]=vertices,i=positions.length/3;
    normal.subVectors(b,a).cross(edge.subVectors(c,a)).normalize();
    for(const p of vertices)vertex(p,tint);
    indices.push(i,i+1,i+2);
    if(vertices.length===4)indices.push(i,i+2,i+3);
  }
  // Repeat the neighbouring vertex where a ledge or terrace ends. The
  // strip below skips collapsed edges and keeps one continuous surface.
  const rows=sections.map(([s,...pairs])=>{
    const row=Array.from({length:pairs.length/2},(_,i)=>{
      const t=pairs[2*i];
      return point(s+t,s-t,pairs[2*i+1]);
    });
    if(s<475||s>966)row.splice(1,0,row[0],row[0]); // southwest ledges
    if(s<620||s>780)row.splice(6,0,row[5]); // shelf above China Alley
    while(row.length<11)row.push(row[row.length-1]);
    return row;
  });
  const tide=new THREE.Color('#726f62'),bluff=new THREE.Color('#a6977f'),court=new THREE.Color('#bdb098');
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i];
    const station=sections[i][0],terrace=station>=830&&station<=942?court:grass;
    const tints=[tide,rock,station<475?rock:grass,station<550?grass:scrub,
      terrace,terrace,station<620?rock:terrace,grass,grass,rock];
    for(let j=0;j<tints.length;j++){
      if(a[j]!==a[j+1])panel([a[j],b[j],a[j+1]],tints[j]);
      if(b[j]!==b[j+1])panel([a[j+1],b[j],b[j+1]],j===1?bluff:tints[j]);
    }
  }

  // Split the wall itself at the sills and piers. Offset decals flicker
  // against the masonry from the bridge, where a whole bay can be subpixel.
  function wall(a:Point,b:Point,lo:number,hi:number,tint:THREE.Color,bands:Row[]){
    const left=point(...a,0),right=point(...b,0);
    const p=(t:number,y:number)=>left.clone().lerp(right,t).setY(sea+.06*y);
    function strip(u:number,v:number,y:number,top:number,color:THREE.Color){
      if(top>y)panel([p(u,y),p(u,top),p(v,top),p(v,y)],color);
    }
    let bottom=lo;
    for(const [y,top,count,share,color=sash] of bands){
      strip(0,1,bottom,y,tint);
      if(share==='wash'){
        // Narrow side lights run to less than a pixel on the ride. Let the
        // pigment fade to each pier, sharing both edges of every opening.
        normal.set(0,1,0).cross(edge.subVectors(right,left)).normalize();
        for(let i=0;i<=2*count;i++){
          const t=i/(2*count),shade=i%2?color:tint,k=positions.length/3;
          vertex(p(t,y),shade);
          vertex(p(t,top),shade);
          if(i)indices.push(k-2,k-1,k+1,k-2,k+1,k);
        }
      }else if(count===0)strip(0,1,y,top,color);
      else{
        let start=0;
        for(let i=0;i<count;i++){
          const l=(i+.5-share/2)/count,r=(i+.5+share/2)/count;
          strip(start,l,y,top,tint);
          strip(l,r,y,top,color);
          start=r;
        }
        strip(start,1,y,top,tint);
      }
      bottom=top;
    }
    strip(0,1,bottom,hi,tint);
  }
  function mass(plan:Point[],lo:number,hi:number,tint:THREE.Color,cap:THREE.Color,
                ratio=1,raised=false,windows:Record<number,Row[]>={}){
    const center=plan.reduce<Point>(([x,y],[u,v])=>[x+u/plan.length,y+v/plan.length],[0,0]);
    const base=plan.map(([u,v])=>point(u,v,lo));
    const top=plan.map(([u,v])=>point(center[0]+ratio*(u-center[0]),center[1]+ratio*(v-center[1]),hi));
    for(let i=0;i<plan.length;i++){
      const j=(i+1)%plan.length;
      if(windows[i])wall(plan[i],plan[j],lo,hi,tint,windows[i]);
      else panel([base[i],top[i],top[j],base[j]],tint);
    }
    // Share the ring of a flat cap. The side faces keep their hard edges.
    const start=positions.length/3;
    normal.set(0,1,0);
    for(const p of top)vertex(p,cap);
    const underside=positions.length/3;
    if(raised){
      normal.set(0,-1,0);
      for(const p of base)vertex(p,iron);
    }
    for(const [a,b,c] of THREE.ShapeUtils.triangulateShape(plan.map(p=>new THREE.Vector2(...p)),[])){
      indices.push(start+a,start+c,start+b);
      if(raised)indices.push(underside+a,underside+b,underside+c);
    }
  }

  // Jet Lowe's October 1986 HABS CA-1792-A views 1, 3, 14, 15 and 30.
  // Nine broad bays across the front. Narrower side openings are grouped.
  const paired=(n:number):Row[]=>[[42,45.1,n,'wash'],[46.6,49.9,n,'wash']];
  mass([[491,541],[529,502],[601,574],[562,612]],29,50.7,lime,roof,1,false,{
    1:paired(7),2:paired(4),3:paired(9),
  });
  mass([[542,630],[605,568],[626,591],[643,576],[739,674],[681,730],[664,710],
        [655,719],[631,695],[615,705]],32,52.4,lime,roof,1,false,{
    3:paired(11),4:[[42.2,45.1,9,.61,sill],[46.8,49.7,9,.61],[50.4,51,0,0,sill]],
    6:paired(2),8:paired(2),9:paired(10),
  });
  mass([[223,358],[263,338],[358,517],[315,538]],6,23,roof,rock);

  // Building 64. The 2003 NPS section and elevations (sheet 06) put
  // three residential rows above the dock level. B23 resolves the hip
  // at about 30 m and the eaves at 27 m, including the turned south end.
  const barracks=(a:number,b:number):Point=>[778+.823*a-.568*b,531+.568*a+.823*b];
  const plan=[[2,9.2],[163.5,13.3],[184.4,61.9],[147.3,78.2],[136.5,53],[1,49.3]].map(([a,b])=>barracks(a,b));
  const end:Row[]=[[3.3,12,0,0,sill],[13,15.6,6,.38],[17,18.2,0,0,roof],[18.4,21,6,.38],[23,25.7,6,.38]];
  const back:Row[]=[[3.3,12,0,0,sill],[13,15.6,3,.42],[18.4,21,3,.42],[23,25.7,3,.42]];
  const west:Row[]=[[18.4,21,10,.44],[23,25.7,10,.44]];
  const east:Row[]=[[3.3,12,0,0,sill],[13,14,0,0,iron],[17,18.2,0,0,sill],...west];
  const bands:Row[][]=[east,end,back,[],west,[]];
  plan.forEach((p,i)=>wall(p,plan[(i+1)%plan.length],2.8,26.8,chalk,bands[i]));
  const [a,b,c,d,e,f]=plan.map(p=>point(...p,26.8));
  const r=point(...barracks(21.5,29.8),30),s=point(...barracks(150,33.2),30),t=point(...barracks(157.5,51),30);
  const metal=new THREE.Color('#d0caba');
  for(const face of [[a,r,s,b],[b,s,t,c],[c,t,d],[d,t,s,e],[e,s,r,f],[f,r,a]])panel(face,metal);
  mass([[767,515],[823,539],[940,628],[908,691],[850,684],[737,577]],-1,3.5,rock,sill);

  function ring(u:number,v:number,r:number,n=8):Point[]{
    return Array.from({length:n},(_,i)=>[u+r*Math.cos(i*2*Math.PI/n),v+r*Math.sin(i*2*Math.PI/n)]);
  }
  // Cluster the high multi-return samples around the parade ground.
  // The broad pale terrace between stands stays open.
  for(const [u,v,radius,top] of [[817,698,15,41],[929,742,23,21.6],[957,766,30,22.3],[988,809,26,21.8],
    [994,846,36,25.2],[1030,840,21,22.7],[976,879,32,25.4],[825,878,26,27.4],[806,906,25,26.2]]){
    const outline=ring(u,v,radius,6),peak=point(u-3,v+1,top);
    const low=outline.map(p=>point(...p,2));
    const rim=outline.map(([x,y],i)=>point(x+(u-x)*.23,y+(v-y)*.23,top-[2.7,4,1.3,3.4,1.5,2][i]));
    for(let i=0;i<6;i++){
      const j=(i+1)%6;
      panel([low[i],rim[i],rim[j],low[j]],shade);
      panel([rim[j],rim[i],peak],scrub);
    }
  }
  // Warden’s House. The 2024 roofless outline and B23 high returns
  // leave breaks in the southwest wall, two peaks and a lower return.
  function ruin(a:number,b:number,w:number,d:number,h:number){
    const at=(x:number,y:number):Point=>[769+.625*x+.781*y,700+.781*x-.625*y];
    mass([at(a,b),at(a,b+d),at(a+w,b+d),at(a+w,b)],28,h,sill,roof);
  }
  ruin(0,-1,4,26,47);
  ruin(4,-1,7,2,49.5);
  ruin(13,-1,11,2,46.8);
  ruin(27,-1,5,2,49.8);
  ruin(36,-1,4,4,47);
  ruin(38,6,3,4,44.5);
  ruin(37,13,4,4,49.3);
  ruin(36,21,4,4,46.5);
  ruin(4,22,32,3,44.5);
  for(const [u,v] of ring(434,416,12,4))mass(ring(u,v,1.8,4),18,49,iron,iron);
  mass(ring(434,416,15,10),48,59,tank,tank,1,true);
  mass(ring(434,416,15,10),59,61.7,tank,tank,.12);
  mass(ring(749,727,5.8),37,64.9,lime,lime,.67);
  mass(ring(749,727,5.1),64.9,65.6,iron,iron);
  mass(ring(749,727,2.8),65.6,69.3,iron,roof,.75);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('normal',new THREE.Int8BufferAttribute(normals,3,true));
  geometry.setAttribute('color',new THREE.Uint8BufferAttribute(colors,3,true));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}
