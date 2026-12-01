import {southApron,upperPlazaY} from './plaza-levels.ts';
import {addParkPadel} from './park-padel.ts';
import * as THREE from 'three';
import {westMarketGround,westParkPlans} from './curb-survey.ts';
import {fountainPavingCut} from './remembered-waterfront.ts';
import {cutPavingAtBasin,plazaBrickGrade} from './vaillancourt-plan.ts';
import {waterfrontTree} from './waterfront-trees.ts';
import landscape from '../public/data/waterfront-landscape.json' with {type:'json'};

type Plan=[number,number];
type Grade=(x:number,z:number)=>number;
const point=(u:number,v:number):Plan=>[-8+u/80,-12+v/80];
const trace=(pixels:number[][])=>pixels.map(([u,v])=>point(u,v));
const level=(y:number):Grade=>()=>y;
// The 2024 pre-removal SF aerial (p2024_rgb8cm), in scene coordinates at
// 80 px/unit. A 2023 USGS 1.5 m DSM/ground transect gives ~3.4 m along the
// upper allée and 2.9–3.1 m in the brick room. Grades are relative to the
// adjacent Market pedestrian crossing in the miniature's waterfront datum.
// https://embarcaderoplaza.com/history
// https://sfmea.sfplanning.org/Appendix%206%20-%20Cultural%20Resources%20Supporting%20Material.pdf
const brickGrade:Grade=plazaBrickGrade;
const stepFront=trace([[711,238],[731,198],[882,169],[895,134],[1006,114],[1162,184]]);
const brickBoundary=trace([[675,288],[711,238],[731,198],[882,169],[895,134],[1006,114],[1162,184],
  [1161,251],[1133,275],[1118,339],[1091,368],[973,385],[949,383],[851,357],
  [832,358],[816,368],[778,369],[761,354],[697,362],[680,359]]);
const sidewalk='#b5ac98',apron='#c0b6a0',granite='#bbad98',grass='#929f69',clay='#ad8273';
const sidewalkMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95});

class Paving{
  positions:number[]=[];colors:number[]=[];
  pigments=new Map<string,THREE.Color>();
  polygon(ring:number[][],height:Grade,color:string,cut=false){
    const shape=ring.map(([x,z])=>new THREE.Vector2(x,z));
    const triangles=THREE.ShapeUtils.triangulateShape(shape,[]);
    for(const ids of triangles){
      const face=ids.map(i=>ring[i]);
      const parts=cut?cutPavingAtBasin(face,fountainPavingCut):[face];
      for(const part of parts)for(let j=1;j<part.length-1;j++){
        const [a,b,c]=[part[0],part[j],part[j+1]];
        const area=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);
        if(Math.abs(area)<1e-10)continue;
        let paint=this.pigments.get(color);if(!paint){paint=new THREE.Color(color);this.pigments.set(color,paint);}
        for(const [x,z] of area>0?[a,c,b]:[a,b,c]){
          this.positions.push(x,height(x,z),z);this.colors.push(paint.r,paint.g,paint.b);
        }
      }
    }
  }
  mesh(name:string,material:THREE.MeshStandardMaterial=sidewalkMat){
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    geometry.userData.paintVertices=true;geometry.computeVertexNormals();
    const mesh=new THREE.Mesh(geometry,material);mesh.name=name;mesh.receiveShadow=true;return mesh;
  }
}

function brickMaterial(){
  // Centimetre-scale joints fade below a pixel instead of turning into a distant checkerboard.
  const material=new THREE.MeshStandardMaterial({color:clay,roughness:.91});
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 plazaPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nplazaPosition=position.xz;');
    shader.fragmentShader='varying vec2 plazaPosition;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      // Public Works field photograph 126 shows running bond separated by
      // double red-brick courses radiating from the Vaillancourt basin.
      vec2 q=mat2(.985,.172,-.172,.985)*plazaPosition/vec2(.0122,.0061);
      vec2 p=fract(q+vec2(.5*mod(floor(q.y),2.),0.));
      float lod=1.-smoothstep(.18,.85,max(fwidth(q.x),fwidth(q.y)));
      vec2 edges=min(p,1.-p)*vec2(2.,1.);
      float joint=(1.-smoothstep(.014,.07,min(edges.x,edges.y)))*lod;
      // Fold the field into 22.5-degree sectors around the fountain. The
      // crossing distance stays in scene units, so courses keep their width.
      vec2 d=abs(plazaPosition-vec2(5.26,-8.22));
      d=vec2(max(d.x,d.y),min(d.x,d.y));
      float radiusLine=min(d.y,abs(.707107*(d.x-d.y)));
      radiusLine=min(radiusLine,abs(.382683*d.x-.923880*d.y));
      float pixel=max(fwidth(plazaPosition.x)+fwidth(plazaPosition.y),.0001);
      float course=(1.-smoothstep(.006,.006+.5*pixel,radiusLine))*min(1.,.012/pixel);
      float centerJoint=(1.-smoothstep(.0003,.0007+.5*pixel,radiusLine))*lod;
      float endDistance=abs(fract(length(d)/.0122+.5)-.5)*.0122;
      float headJoint=(1.-smoothstep(.00025,.00065,endDistance))*lod;
      diffuseColor.rgb=mix(diffuseColor.rgb*(1.+.13*joint),
        diffuseColor.rgb*vec3(1.02,.88,.85)*(1.+.14*max(centerJoint,headJoint)),course);
      diffuseColor.rgb*=.975+.025*sin(plazaPosition.x*.97+plazaPosition.y*1.91);
    `);
  };
  return material;
}
function strip(field:Paving,a:Plan,b:Plan,width:number,height:Grade,paint:string){
  const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),nx=-dz/len*width/2,nz=dx/len*width/2;
  field.polygon([[a[0]+nx,a[1]+nz],[b[0]+nx,b[1]+nz],[b[0]-nx,b[1]-nz],[a[0]-nx,a[1]-nz]],height,paint);
}
function circle(field:Paving,u:number,v:number,r:number,height:Grade,paint:string){
  field.polygon(Array.from({length:48},(_,i)=>point(u+r*Math.cos(i*Math.PI/24),v+r*Math.sin(i*Math.PI/24))),height,paint);
}
// HALS CA-164 sheet 2.1 locates the sawtooth edge. B23 cross sections
// locate the crest and toe under the Hyatt shadow, where the aerial loses them.
// From the south opening toward the existing Osha-facing flight.
type ReturnSection={toe:Plan;crest:Plan;brick:Plan;low:number;high:number};
const returnSections:ReturnSection[]=[
  {toe:[.60,southApron.walkZ],crest:[.50,southApron.walkZ],brick:point(697,362),low:brickGrade(.60,southApron.walkZ),high:southApron.walkY},
  {toe:[.47,-8.36],crest:[.394,southApron.topZ],brick:[1.62,-8.24],low:.145,high:upperPlazaY},
  {toe:[.88,-9.025],crest:[.798,-9.055],brick:[1.90,-8.80],low:.144,high:upperPlazaY},
  {toe:[1.225,-9.51],crest:[1.10,-9.56],brick:[2.12,-9.25],low:.144,high:upperPlazaY},
  {toe:stepFront[2],crest:point(876,163),brick:stepFront[2],low:brickGrade(...stepFront[2]),high:upperPlazaY},
];
type P3=[number,number,number];
const at=(p:Plan,y:number):P3=>[p[0],y,p[1]];
function face(field:Paving,a:P3,b:P3,c:P3,d:P3,color:string,up=false){
  let tint=field.pigments.get(color);
  if(!tint){tint=new THREE.Color(color);field.pigments.set(color,tint);}
  for(const [v,w] of [[b,c],[c,d]]){
    const normal=(v[2]-a[2])*(w[0]-a[0])-(v[0]-a[0])*(w[2]-a[2]);
    if(up&&Math.abs(normal)<1e-10)continue;
    for(const p of up&&normal<0?[a,w,v]:[a,v,w]){
      field.positions.push(...p);field.colors.push(tint.r,tint.g,tint.b);
    }
  }
}
const mixPlan=(a:Plan,b:Plan,t:number):Plan=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];

function artistReturn(field:Paving,bricks:Paving){
  // Two intermediate treads and three noses are visible in P0027024.
  // The fourth band meets the previously modeled flight at the next bend.
  const westStations=[0,.25,.5,1,1],eastStations=[0,.25,.5,.75,1];
  const levels=[1/3,1/3,2/3,1,1];
  function slice(s:ReturnSection,j:number){
    const east=s===returnSections.at(-1);
    const p=mixPlan(s.toe,s.crest,(east?eastStations:westStations)[j]);
    const heights=east?[.134,.1435,.153,.1625,s.high]:levels.map(k=>s.low+(s.high-s.low)*k);
    return {p,next:heights[j],prev:j===0?s.low:heights[j-1]};
  }
  for(let i=1;i<returnSections.length;i++){
    const a=returnSections[i-1],b=returnSections[i];
    face(bricks,at(a.toe,a.low),at(b.toe,b.low),at(b.brick,brickGrade(...b.brick)),at(a.brick,brickGrade(...a.brick)),'#ffffff',true);
    for(let j=0;j<5;j++){
      const l=slice(a,j),r=slice(b,j);
      face(field,at(r.p,r.prev),at(r.p,r.next),at(l.p,l.next),at(l.p,l.prev),'#a79884');
      if(j<4){
        const lb=slice(a,j+1),rb=slice(b,j+1);
        face(field,at(l.p,l.next),at(r.p,r.next),at(rb.p,r.next),at(lb.p,l.next),granite,true);
      }
    }
  }
  // Replace the former diagonal cut across the public upper apron with the
  // photographed paved field. The Market-side boundary keeps the existing
  // promenade seam. The southern join ends before the landscaped island.
  const [south,bend,middle,corner]=returnSections;
  const parkEdge=(z:number)=>-.184+(z+9.066)*.446/2.518;
  const row=(p:Plan,west:number,flat:number,outer:number,high:number)=>
    [at([west,p[1]],outer),at([flat,p[1]],high),at(p,high)];
  const join=point(733,96);
  const rows=[
    [at(join,.116),at(join,upperPlazaY),at(join,upperPlazaY)],
    row(mixPlan(join,corner.crest,(-10.48-join[1])/(corner.crest[1]-join[1])),-.27,.25,.116,upperPlazaY),
    row(corner.crest,-.137,.27,.116,upperPlazaY),
    row([middle.crest[0]+.009,-9.066],parkEdge(-9.066),.19,.116,upperPlazaY),
    row(middle.crest,parkEdge(middle.crest[1]),.18,.117,upperPlazaY),
    row(mixPlan(middle.crest,bend.crest,(-8.78-middle.crest[1])/(bend.crest[1]-middle.crest[1])),parkEdge(-8.78),.135,.139,upperPlazaY),
    row(bend.crest,parkEdge(bend.crest[1]),.11,.139,upperPlazaY),
    row(south.crest,parkEdge(south.crest[1]),.37,.139,south.high),
    row([.50,-7.37],parkEdge(-7.37),parkEdge(-7.37)+.20,.139,.116),
  ];
  for(let i=1;i<rows.length;i++)for(let j=1;j<3;j++)
    face(field,rows[i-1][j-1],rows[i-1][j],rows[i][j],rows[i][j-1],sidewalk,true);
}
function upperTerrace(field:Paving){
  // The photographed flight turns twice near the restaurant. Continuous mitered
  // step bands connect the upper granite terrace to the open brick court.
  const end=trace([[703,236],[724,192],[876,163],[890,128],[1007,108],[1165,178]]);
  const back=trace([[1180,136],[1009,55],[818,78],[733,96]]);
  field.polygon([returnSections[3].crest,...end.slice(2),...back],level(upperPlazaY),sidewalk);
  for(let i=3;i<end.length;i++){
    const lerp=(a:Plan,b:Plan,t:number):Plan=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
    for(let j=0;j<4;j++){
      const l=lerp(stepFront[i-1],end[i-1],j/4),r=lerp(stepFront[i],end[i],j/4);
      const lb=lerp(stepFront[i-1],end[i-1],(j+1)/4),rb=lerp(stepFront[i],end[i],(j+1)/4);
      const h=.134+j*.0095;field.polygon([l,r,rb,lb],level(h),j%2?apron:granite);
      // Vertical nose explicitly joins each tread to the one below.
      const paint=new THREE.Color('#a79884');
      for(const [p,y] of [[l,h],[r,h-.010],[r,h],[l,h],[l,h-.010],[r,h-.010]] as const){
        field.positions.push(p[0],y,p[1]);field.colors.push(paint.r,paint.g,paint.b);
      }
    }
  }
}

// Crown centers and group spacing are read from the same orthophoto. Heights
// (metres) sample nearby above-ground returns; individual species are uncertain.
const allee=[
  [772,138,5.1],[802,132,3.4],[832,127,4.8],[862,123,3.7],[891,119,4.9],[918,114,4.9],[949,109,4.6],[978,104,4.1],
  [780,116,4.4],[811,112,3.7],[840,107,4.9],[867,102,4.9],[898,96,4.6],[925,91,4.2],[951,86,4.6],[978,82,6.1],
];
const hyattRow=[[112,308,6.2],[145,302,6.0],[166,298,6.3],[197,292,9.9],[224,286,7.7],[254,281,9.9],[285,274,7.7],[323,269,6.0],[358,262,7.5]];
const crescentTrees=[[1180,239,20.9,7.1],[1155,291,19.8,6.4],[1120,369,13.1,6.2],[1092,403,6.1,5.1],[1062,411,5.5,4.3]];
function fountainWalk(field:Paving){
  // Long curved promenade wraps the sculpture's straight galleries. The thin
  // outside curb, inner planting beds and two access paths break at the lawn.
  const outer=trace([[1172,223],[1187,251],[1196,281],[1199,308],[1196,337],[1188,362],[1174,388],
    [1153,409],[1128,427],[1098,439],[1066,446],[1035,446],[997,437],[978,422],[961,394]]);
  const inner=trace([[1158,230],[1172,257],[1182,284],[1185,308],[1182,334],[1174,357],[1162,378],
    [1144,398],[1121,415],[1093,427],[1063,433],[1036,433],[1005,425],[990,415],[976,388]]);
  field.polygon([...outer,...[...inner].reverse()],level(.147),'#a6a193');
  for(let i=1;i<outer.length;i++)strip(field,outer[i-1],outer[i],.016,level(.151),'#c8c3ae');
  field.polygon([...inner,...trace([[972,371],[1105,360],[1149,249]])],level(.142),'#a5a48b',true);
}
function plantRows(root:THREE.Group,field:Paving){
  const materials=new Map<string,THREE.MeshStandardMaterial>();
  const rows=new THREE.Group();rows.name='Surveyed plaza tree rows';root.add(rows);
  for(const [i,[u,v,h]] of [...allee,...hyattRow,...crescentTrees].entries()){
    const [x,z]=point(u,v),edge=i-allee.length-hyattRow.length,top=i<allee.length?.163:edge<0?.139:.142;
    circle(field,u,v,2.2,level(top+.001),'#807b64');
    const group=new THREE.Group();group.position.set(x,top,z);rows.add(group);
    waterfrontTree((g,color,px,py,pz)=>{
      let mat=materials.get(color);if(!mat){mat=new THREE.MeshStandardMaterial({color,roughness:.95});materials.set(color,mat);}
      const mesh=new THREE.Mesh(g,mat);mesh.position.set(px,py,pz);group.add(mesh);return mesh;
    },0,0,0,-917100-i,h*.06,'');
    if(edge>=0){
      const size=new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3());
      const scale=crescentTrees[edge][3]*.06/Math.sqrt(size.x*size.z);
      group.scale.set(scale,1,scale);
    }
  }
}

// Sample the final paving, including the north terrace's separate sloped brick layer.
export function plazaStandingHeight(plaza:THREE.Group,x:number,z:number){
  const floor=plaza.children.filter(o=>o.name==='Granite terraces, lawns and walks'||o.name==='Halprin brick court');
  const ray=new THREE.Raycaster(new THREE.Vector3(x,1,z),new THREE.Vector3(0,-1,0));
  return ray.intersectObjects(floor,false)[0]?.point.y??westMarketGround(x,z)+.00035;
}

export function embarcaderoPlaza(){
  const root=new THREE.Group();root.name='Embarcadero Plaza before fountain removal';
  const field=new Paving(),bricks=new Paving();
  // The promenade occupies the cut between these two surveyed park polygons.
  // Its own sloped granite bands meet this surface at the cut boundary.
  for(const [outer] of westParkPlans)field.polygon(outer,level(outer.some(([x])=>x>0)?.116:.139),sidewalk,true);
  const marketEdge:Plan[]=[[.262,-6.548],[-.184,-9.066]];
  const [a,b]=marketEdge;
  const ramp=[a,b,[b[0]+.20,b[1]],[a[0]+.20,a[1]]];
  field.polygon(ramp,(x,z)=>.139-.023*Math.min(1,Math.max(0,(x-(a[0]+(z-a[1])*(b[0]-a[0])/(b[1]-a[1])))/.20)),sidewalk);
  bricks.polygon([...returnSections.map(s=>s.brick),...brickBoundary.slice(4,-2)],brickGrade,'#ffffff',true);
  artistReturn(field,bricks);
  upperTerrace(field);
  // The two green lawns flank the round stone landing, visible between Market
  // and the fountain. Their mapped edges preserve the diagonal access walks.
  for(const area of landscape.areas.filter(a=>[196670573,196670574,196670576].includes(a.id))){
    field.polygon(area.p,level(.140),grass);
    for(let i=1;i<area.p.length;i++)strip(field,area.p[i-1] as Plan,area.p[i] as Plan,.016,level(.142),apron);
  }
  circle(field,798,344,34,level(.143),apron);
  circle(field,798,344,27,level(.144),'#aaa592');
  // Rectangular lawn and long recessed rectangle beside the hotel, separate
  // from the clay plaza; pale walk encloses the grass on all four sides.
  field.polygon(trace([[143,319],[377,282],[395,387],[158,423]]),level(.141),apron);
  field.polygon(trace([[159,324],[373,294],[387,383],[169,414]]),level(.144),grass);
  field.polygon(trace([[221,330],[367,308],[377,361],[229,383]]),level(.146),'#c5c1b2');
  field.polygon(trace([[229,334],[363,314],[369,338],[234,359]]),level(.147),'#aaa99c');
  fountainWalk(field);
  plantRows(root,field);
  root.add(field.mesh('Granite terraces, lawns and walks'),bricks.mesh('Halprin brick court',brickMaterial()));
  addParkPadel(root,(x,z)=>plazaStandingHeight(root,x,z));
  return root;
}
