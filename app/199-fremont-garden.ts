import * as THREE from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import harborFont from './harbor-font.json' with {type:'json'};
import {waterfrontSeasonMonth} from './waterfront-trees.ts';
import {FacadePanels,type FacadePoint} from './facade-panels.ts';

// MFLA's completed 181 Fremont landscape plan. The former Town Hall footprint
// supplies the two perpendicular registration axes. s goes into the garden
// from Fremont; d goes toward the brick wall from the poetry strip.
const wall=13.945-72/7;
export function fremontGardenPoint(s:number,d:number,h=0){
  const v=13.945-d;
  const towardHoward=1-THREE.MathUtils.clamp((d-wall)/(15.23+.00186*s-wall),0,1);
  const grade=.045+.009*THREE.MathUtils.clamp((s-.3)/20,0,1)*towardHoward;
  return new THREE.Vector3(-27.880726+.00908125*s+.05931031*v,grade+.06*h,-31.426779+.05930954*s-.00907626*v);
}
const point=(s:number,d:number,h=0)=>fremontGardenPoint(s,d,h).toArray() as FacadePoint;
export const fremontGardenSeat={s:8.54,d:-1.85,h:.43};
const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.91});
type Plan=[number,number];
function face(f:FacadePanels,coords:Plan[],color:string,h=0){
  const ring=coords.map(([s,d])=>new THREE.Vector2(s,d));
  for(const [a,b,c] of THREE.ShapeUtils.triangulateShape(ring,[])){
    f.triangle(point(...coords[a],h),point(...coords[c],h),point(...coords[b],h),color);
  }
}
// Only the words legible in MFLA's bench photograph. Lettering replaces the
// stone inside the contours so the inlay cannot compete with a paving face.
function inscribedPanel(f:FacadePanels,a:number,b:number){
  const font=new FontLoader().parse(harborFont);
  const words='what? a neck oh! wan where are we',letters=[...words];
  const widths=letters.map(char=>(harborFont.glyphs[char as keyof typeof harborFont.glyphs]?.ha??350)/harborFont.resolution+.29);
  const scale=(b-a-.14)/widths.reduce((sum,width)=>sum+width,0);
  let s=a;
  function fill(outline:THREE.Vector2[],holes:THREE.Vector2[][],tint:string){
    const faces=THREE.ShapeUtils.triangulateShape(outline,holes),points=outline.concat(...holes);
    for(const [i,j,k] of faces){
      const tri=[points[i],points[j],points[k]];
      f.triangle(point(tri[0].x,tri[0].y),point(tri[2].x,tri[2].y),point(tri[1].x,tri[1].y),tint);
    }
  }
  letters.forEach((ch,index)=>{
    const end=index===letters.length-1?b:s+widths[index]*scale+(index===0?.07:0);
    const origin=s+(index===0?.07:0)+.008;
    const toPlan=(p:THREE.Vector2)=>new THREE.Vector2(origin+scale*(p.x+(index<5?.16*p.y:0)),.035-.085*p.y);
    const shapes=font.generateShapes(ch,1).map(shape=>shape.extractPoints(3)).map(({shape,holes})=>({
      shell:shape.map(toPlan),counters:holes.map(r=>r.map(toPlan))
    }));
    const box=[new THREE.Vector2(s,-.24),new THREE.Vector2(end,-.24),new THREE.Vector2(end,.24),new THREE.Vector2(s,.24)];
    fill(box,shapes.map(g=>g.shell),'#92938c');
    for(const {shell,counters} of shapes){
      fill(shell,counters,'#53534e');
      for(const counter of counters)fill(counter,[],'#92938c');
    }
    s=end;
  });
}
function slab(f:FacadePanels,s:number,outer:number,inner:number,depth:number){
  // Rough end on the planting side, accessible flat cap projecting into the aisle.
  const a=s-depth/2,b=s+depth/2;
  const ring:Plan[]=[[a,inner],[a+.08,outer],[b-.04,outer-.13],[b,inner+.18]];
  face(f,ring,'#92948e',.43);
  ring.forEach(([s,d],i)=>{
    const [t,e]=ring[(i+1)%4];
    f.quad(point(s,d),point(t,e),point(t,e,.43),point(s,d,.43),i===0?'#757671':'#6b706b');
  });
}
function gardenTree(parent:THREE.Object3D,s:number,d:number,h:number,seed:number,birch=true,month=waterfrontSeasonMonth){
  const wood=new FacadePanels(),leaves=new FacadePanels(),anchor={};
  const angle=seed*2.4;
  function twig(a:THREE.Vector3,b:THREE.Vector3,base:number,tip:number,fine=false){
    const axis=b.clone().sub(a).normalize(),across=axis.clone().cross(new THREE.Vector3(0,0,1)).normalize();
    const side=axis.clone().cross(across);
    const vertex=(p:THREE.Vector3,r:number,i:number)=>p.clone().addScaledVector(across,r*Math.cos(i*2*Math.PI/5))
      .addScaledVector(side,r*Math.sin(i*2*Math.PI/5)).toArray() as FacadePoint;
    for(let i=0;i<5;i++)wood.quad(vertex(a,base,i),vertex(a,base,i+1),vertex(b,tip,i+1),vertex(b,tip,i),
      fine?['#756756','#897b69','#726a5b','#998c78','#766959'][i]:['#b5ae9b','#9c998e','#aba999','#d0cabc','#b5b0a4'][i]);
  }
  if(birch){
    // Thin forked leaders and small pendant leaf sprays keep open sky between limbs.
    const winter=month===12||month<=2,autumn=month>=10&&month<=11;
    const palette=winter?['#93805f','#877853','#998865']:autumn?
      ['#afa063','#afa66f','#918b55','#baab73','#8f915f']:['#829560','#92a16c','#718454','#90a371','#748459'];
    function spray(t:number,e:number,z:number,az:number,length:number,tint:string){
      const x=Math.cos(az),y=Math.sin(az),width=length*.25;
      const start=point(t,e,z),nose=point(t+x*length,e+y*length,z-length*.48);
      const mid=point(t+x*length*.47,e+y*length*.47,z+.025);
      const left=point(t+x*length*.38-y*width,e+y*length*.38+x*width,z-length*.10);
      const right=point(t+x*length*.60+y*width,e+y*length*.60-x*width,z-length*.29);
      // A shallow, two-sided folded volume catches the sky and reads from below.
      const underside=point(t+x*length*.45,e+y*length*.45,z-length*.39);
      for(const [v,u] of [[start,left],[left,nose],[nose,right],[right,start]]){
        leaves.triangle(v,u,mid,tint);
        leaves.triangle(u,v,underside,tint);
      }
    }
    const stem=(n:number)=>fremontGardenPoint(s+.14*n*Math.cos(angle)+.07*n*n,d+.15*n*Math.sin(angle),h*n);
    const levels=[0,.26,.49,.71,.88,1];
    for(let i=1;i<levels.length;i++){
      const a=levels[i-1],b=levels[i];
      twig(stem(a),stem(b),.004*(1-a)+.00036,.004*(1-b)+.00036,b>.75);
    }
    for(let i=0;i<9;i++){
      const az=angle+i*2.40,level=.24+i*.063;
      const reach=(1.27-.073*i)*(.95+.17*Math.sin(2*i+seed));
      const rise=.98+.46*Math.sin(i*1.61+seed);
      const t=s+Math.cos(az)*reach,e=d+Math.sin(az)*reach,z=h*level+rise;
      const fork=fremontGardenPoint(t,e,z);
      twig(stem(level),fork,.0024-.00012*i,.00105,true);
      for(let j=0;j<3;j++){
        const yaw=az+(j-1)*.86+.14*Math.sin(i+seed),span=.36+.18*Math.sin(i*2.1+j+seed);
        const endS=t+span*Math.cos(yaw),endD=e+span*Math.sin(yaw),endH=z+.30+.23*Math.cos(i+j+seed);
        twig(fork,fremontGardenPoint(endS,endD,endH),.00099,.00027,true);
        for(let k=0;k<3;k++){
          const key=i*17+j*7+k*3+seed,frac=.32+k*.32;
          if(winter&&key%9!==0||autumn&&month===11&&key%4===0)continue;
          spray(t+(endS-t)*frac,e+(endD-e)*frac,z+(endH-z)*frac,
            yaw+(k%2?-.68:.61),(.37+.15*Math.sin(key))*(winter?.56:1),palette[key%palette.length]);
        }
      }
    }
  }else{
    const foot=fremontGardenPoint(s,d),joint=fremontGardenPoint(s+.08,d,h*.28);
    twig(foot,joint,.0041,.0032);
    for(let i=0;i<7;i++){
      const a=angle+i*2.40,distance=i===6?.12:1.24-i*.08;
      const t=s+Math.cos(a)*distance,e=d+Math.sin(a)*distance;
      const z=h*(.53+i*.055),end=fremontGardenPoint(t,e,z);
      twig(joint,end,.0023,.0009);
      const verts=(level:number,j:number):FacadePoint=>{
        const theta=a+j*Math.PI/3,width=[.04,.72,.83,.035][level]*(1+.17*Math.sin(j*3+seed));
        return point(t+width*Math.cos(theta),e+width*Math.sin(theta),z+[-.59,-.17,.51,1.08][level]+.11*Math.sin(theta));
      };
      for(let level=0;level<3;level++)for(let j=0;j<6;j++)
        leaves.quad(verts(level,j),verts(level+1,j),verts(level+1,j+1),verts(level,j+1),
          ['#60785c','#637d62','#728a66','#526e56'][(j+level+seed)%4]);
    }
  }
  for(const [builder,crown] of [[wood,false],[leaves,true]] as const){
    const m=builder.mesh(material);m.name='Poetry Garden '+(birch?'birch ':'Howard planting ')+(crown?'foliage':'stem');
    m.userData.plantAnchor=anchor;m.userData.waterfrontPlant='tree';m.userData.plantCrown=crown;
    parent.add(m);
  }
}

export function addFremontGarden(parent:THREE.Object3D,month=waterfrontSeasonMonth){
  const f=new FacadePanels(),floor='#bab8ac',north=-7.51;
  // Exact municipal walk 225 rear edge. Its old footprint steps into the
  // corner by the brick wall. This strip fills only the private side.
  const front=(d:number)=>.18192922-(d-2.81584125)*.00607456;
  face(f,[[front(north),north],[.30,north],[.30,wall],[-1.58572789-(wall-2.79809499)*.002119,wall],
    [-1.58572789,2.79809499],[.18192922,2.81584125]],floor);
  const cross=[1.96,4.70,7.49,10.25,13.02,15.78,18.53,21.30,24.05,26.81,29.55];
  const end=30.43,rows=[.30,...cross.flatMap((s,i)=>[s-.07,s+(i%2?.19:.07)]),end];
  rows.push(20.30);rows.sort((a,b)=>a-b);
  const gardenSide=(s:number)=>s>=2&&s<20?(-2.63+.39*Math.sin(s*1.13)):-4.03;
  function interval(a:number,b:number,left:number,right:number,lip:number,top:number,tint:string){
    face(f,[[a,left],[b,lip],[b,top],[a,right]],tint);
  }
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i],mid=(a+b)/2,dark=cross.some(v=>Math.abs(v-mid)<.20);
    const planted=mid>2&&mid<20,sa=gardenSide(a),sb=gardenSide(b);
    interval(a,b,north,-4.92,north,-4.92,floor);
    interval(a,b,-4.92,sa,-4.92,sb,planted?'#717f63':floor);
    interval(a,b,sa,-.24,sb,-.24,dark?'#60605b':floor);
    if(a>7.5&&b<10.2)inscribedPanel(f,a,b);
    else interval(a,b,-.24,.24,-.24,.24,'#92938c');
    interval(a,b,.24,wall,.24,wall,dark?'#60605b':floor);
  }
  // Seven irregular seat slabs and six birch trunks are traced along the
  // Fremont arm in the plan. Heights and muted granite tones are photo fits.
  const floorEnd=f.positions.length/3;
  for(const [s,back,tip,depth] of [[3.50,-5.46,-2.81,.62],[5.82,-5.46,-3.02,.60],[8.54,-4.36,-1.45,.66],
    [11.18,-5.48,-2.64,.66],[14.08,-4.10,-1.47,.65],[16.86,-5.14,-1.67,.65],[19.50,-5.43,-2.45,.62]])
    slab(f,s,tip,back,depth);
  const courtStart=f.positions.length/3,courtEnd=howardGarden(f,parent);
  const pavement=f.mesh(material);
  const exposure=new Uint8Array(f.positions.length/3);exposure.fill(1,0,floorEnd);exposure.fill(1,courtStart,courtEnd);
  pavement.geometry.setAttribute('roadExposure',new THREE.BufferAttribute(exposure,1));
  pavement.name='199 Fremont / Poetry Garden walk and seat stones';parent.add(pavement);
  for(const [i,s] of [4.35,6.77,9.57,12.55,15.53,18.31].entries())
    gardenTree(parent,s,-3.27+(i%2)*.12,[4.8,4.6,5.2,4.8,5.3,4.9][i],i,true,month);
}

// The exposure in MFLA 181-14 faces the trail of small stones. In this
// sculpture frame x goes right in that photograph; n points out toward it.
// The two crest returns at (38.0,26.1) and (38.3,25.7) in the survey frame
// constrain the high slab. The front cleft and rusty split are photo fits.
type RockPoint=[x:number,n:number,h:number];
function bigBertha(f:FacadePanels){
  const vertex=([x,n,h]:RockPoint)=>point(37.90+.60*x+.80*n,-11.655-.80*x+.60*n,h);
  const tri=(a:RockPoint,b:RockPoint,c:RockPoint,tint:string)=>f.triangle(vertex(a),vertex(b),vertex(c),tint);
  const blend=(a:RockPoint,b:RockPoint,t:number):RockPoint=>[
    a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
  // From left to right: broken outside edge, the smaller forked fracture,
  // main warm face, protruding lip, shaded cleft, and right gray shoulder.
  const foot:RockPoint[]=[[-1.65,.32,0],[-1.34,.90,0],[-.73,1.05,0],[.29,1.10,0],[.36,1.06,0],[1.11,1.10,0],[1.40,.40,0]];
  const breakLine:RockPoint[]=[[-1.99,.37,.94],[-1.55,1.09,1.16],[-.78,1.32,1.62],[.46,1.34,2.34],[.57,1.21,2.36],[1.28,1.27,2.39],[1.82,.15,2.50]];
  const mid:RockPoint[]=[[-2.20,.31,1.90],[-1.70,1.15,2.66],[-.94,1.48,2.73],[.61,1.40,2.84],[.78,.96,2.86],[1.21,1.28,2.90],[1.82,.15,3.15]];
  const upper:RockPoint[]=[[-1.96,.39,3.09],[-1.48,1.14,3.85],[-1.08,1.35,3.57],[.72,1.26,4.05],[.84,.83,3.94],[1.15,1.04,4.11],[1.74,.42,3.55]];
  const brow:RockPoint[]=[[-1.59,.22,3.84],[-1.12,1.34,4.34],[-.55,1.35,4.62],[.84,.79,4.68],[.91,.55,4.50],[1.19,.62,4.49],[1.48,.26,4.16]];
  const crease=breakLine.map(([x,n,h],i):RockPoint=>[x,n-(i<4?.052:.006),h+(i<4?.037:.012)]);
  const rows=[foot,breakLine,crease,mid,upper,brow];
  const warm=['#a3816b','#aa8a72','#b39b84','#ac8f79','#ba9e86'];
  const salt=['#b4ada0','#b9b1a2','#ad9f8a','#b4a692','#b6ad9d'];
  for(let j=1;j<rows.length;j++)for(let i=0;i<6;i++){
    const a=rows[j-1][i],e=rows[j][i];
    let b=rows[j-1][i+1],c=rows[j][i+1];
    if(i===1&&(j===3||j===4)){
      // Narrow fork climbs out of the diagonal fracture toward the left shoulder.
      const low=blend(b,a,.028),high=blend(c,e,j===4?.008:.037);
      tri(low,b,c,'#786e60');tri(low,c,high,'#766859');b=low;c=high;
    }
    if(i===3||j===2){
      const tint=i===3?(j>=4?'#655f56':'#8e8274'):(i<3?'#746353':'#999184');
      tri(a,b,c,tint);tri(a,c,e,tint);continue;
    }
    const id=(i+2*j)%5,base=i===5?'#96948d':i===4&&j>3?'#a4a298':warm[id];
    // The split has broad irregular patches of unweathered gray granite.
    // Share all four patch edges with the surrounding face; no surface decal.
    const lo=blend(a,b,.26+.10*Math.sin(i+j)),hi=blend(e,c,.38+.13*Math.cos(i*2+j));
    const vein=blend(blend(a,e,.65),blend(b,c,.37),.59);
    tri(a,lo,vein,base);tri(lo,b,vein,base);tri(b,c,vein,i===5?'#a3a198':base);
    tri(c,hi,vein,salt[id]);tri(hi,e,vein,(i===5||j===5)?salt[(id+1)%5]:base);tri(e,a,vein,base);
  }
  // Angular, shallow crown and the steep reverse face measured by the lidar;
  // the highest returns sit on the main plate, behind its broken brow.
  const crest:RockPoint[]=[[-1.67,.21,3.80],[-1.27,-.15,3.44],[-.64,-.04,4.43],
    [.27,.17,4.91],[.43,-.21,4.93],[.73,-.30,4.89],[1.23,-.29,4.35]];
  const rear:RockPoint[]=[[-2.33,-.49,1.16],[-1.50,-.54,2.78],[-.51,-.50,3.93],
    [.17,-.55,4.13],[.80,-.97,2.29],[1.38,-.96,2.53],[1.57,-.92,1.93]];
  const base=rear.map(([x,n],i):RockPoint=>[x*.94,n+(i%2?.04:.07),0]);
  const outer=[brow,crest,rear,base];
  for(let j=1;j<outer.length;j++)for(let i=0;i<6;i++){
    const a=outer[j-1][i],b=outer[j-1][i+1],c=outer[j][i+1],e=outer[j][i];
    const ring=[a,b,c,e];
    // Some crown panels are concave in plan where the lip overhang ends.
    // Choose the interior diagonal before lifting them to the lidar heights.
    const faces=THREE.ShapeUtils.triangulateShape(ring.map(([x,n])=>new THREE.Vector2(x,n)),[]);
    for(const [l,m,r] of faces)tri(ring[l],ring[r],ring[m],j===1?'#b9b6aa':salt[(i+2*j)%5]);
  }
  for(const i of [0,6]){
    const ring=[...rows.map(row=>row[i]),crest[i],rear[i],base[i]].reverse();
    if(i===0)ring.reverse();
    const center:RockPoint=i===0?[-2.24,-.13,1.99]:[1.76,-.31,2.47];
    for(let j=0;j<ring.length;j++)tri(ring[j],ring[(j+1)%ring.length],center,salt[(j+i)%5]);
  }
}
function gardenStone(f:FacadePanels,s:number,d:number,length:number,width:number,height:number,phase:number){
  const palette=['#888980','#a29885','#979386','#777d78','#9b998e','#a2a094','#878780'];
  const vertex=(level:number,i:number):FacadePoint=>{
    const a=(i%7)*Math.PI*2/7+phase;
    const radius=(.96+.08*Math.sin(phase+(i%7)*2.13))*[.84,1,.88,.56][level];
    const h=[0,.29,.74,.98][level]+(level===3?.02*Math.sin(a):0);
    return point(s+length*(.5*radius*Math.cos(a)+.055*level-.07),d+width*.5*radius*Math.sin(a),height*h);
  };
  for(let i=0;i<7;i++){
    for(let j=0;j<3;j++){
      const a=vertex(j,i),b=vertex(j,i+1),c=vertex(j+1,i+1),e=vertex(j+1,i);
      f.triangle(a,e,c,palette[(i+2*j)%7]);f.triangle(a,c,b,palette[(i+2*j+(i%3===0?1:0))%7]);
    }
    f.triangle(vertex(3,i+1),vertex(3,i),point(s+length*.07,d,height),'#a6a398');
  }
}
function howardGarden(f:FacadePanels,parent:THREE.Object3D){
  const end=30.43,north=-18.01,sidewalk=(s:number)=>15.23247+.001861*(s-.11960);
  // Continue behind the Town Hall wall, meeting the 181 Fremont notch. The
  // Howard arm uses the same MFLA plate. Its long paving bands run parallel
  // to the Howard sidewalk, across the entry aisle, ending at the garden.
  face(f,[[26.06,-7.51],[end,-7.51],[end,north],[26.06,north]],'#bbb9b0');
  const strips=(lo:number,hi:number,centres:number[],w:number)=>[lo,...centres.flatMap(v=>[v-w,v+w]),hi];
  const rows=strips(end,48.75,[32.08,34.86,37.63,40.40,43.18,45.95],.105);
  const cols=strips(north,15.4,[-15.55,-12.5,-9.4,-6.3,-3.2,-.1,3.0,6.1,9.2,12.3],.105);
  cols.push(wall);cols.sort((a,b)=>a-b);
  // The public garden and 199 lobby share the floor; the lobby's little stepped
  // returns face Howard at the eastern end. Fit those instead of capping the plaza.
  const lobby=(d:number)=>48.761+.428*(d+18.479)/28.613;
  for(let i=1;i<rows.length;i++)for(let j=1;j<cols.length;j++){
    const a=rows[i-1],b=rows[i],l=cols[j-1],r=cols[j],s=(a+b)/2,d=(l+r)/2;
    const edge=(s:number)=>j===cols.length-1?sidewalk(s):r;
    const east=(d:number)=>i===rows.length-1?lobby(Math.min(10.134,d)):b;
    const inScatter=d<-.5&&s>35&&s<46;
    const dark=(b-a<.22||r-l<.22)&&(!inScatter||(i+j)%3===0);
    const garden=s>=35&&s<40.5&&d>2.8&&d<12.4;
    const tint=garden?'#718063':dark?'#7a7b75':(i+j)%4===0?'#b7b8af':'#c1c1b7';
    face(f,[[a,l],[east(l),l],[east(r),edge(east(r))],[a,edge(a)]],tint);
  }
  // Carry the small apron to the stepped 199 Fremont jambs and the city
  // sidewalk. These corners belong to the built tower in the same model.
  face(f,[[49.189,10.134],[51.022,10.107],[51.056,12.357],[58.855,12.241],
    [58.883,14.124],[58.883,sidewalk(58.883)],[49.189,sidewalk(49.189)]],'#c1c1b7');
  const courtEnd=f.positions.length/3;
  // USGS 2023 returns put the crest of the main granite 4.9 m above the
  // terrace. Its split warm/gray faces and associated low stones appear
  // in MFLA's two as-built photographs. The small stones are grouped by the
  // plan; their individual heights, outlines and surface tones are estimates.
  bigBertha(f);
  const stones=[[39.1,-10],[39.7,-11.3],[40.1,-12.5],[40.1,-9.0],[40.8,-10.1],[41,-11.4],
    [41.3,-8.0],[41.8,-9.1],[42,-10.7],[42.6,-7.4],[42.7,-8.5],[43.0,-9.7],
    [43.5,-6.6],[43.8,-7.7],[44.0,-9.0],[44.5,-5.8],[44.9,-7.3],[45.4,-5.0],
    [45.8,-6.4],[46.3,-4.2],[46.6,-5.4],[47.2,-3.3],[47.7,-2.5]];
  stones.forEach(([s,d],i)=>gardenStone(f,s,d,1.1+.28*Math.cos(i),.85+.25*Math.sin(i),.18+.28*(1+Math.sin(i*2.4))*.5,i));
  for(const [i,d] of [3.5,7.2,11.0].entries())gardenTree(parent,38.1+(i===1?-.8:0),d,4.8,i+7,false);
  return courtEnd;
}
