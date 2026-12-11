// CPU-only. Run with node --experimental-strip-types scripts/check-walk-ground.mjs
// [minX minZ maxX maxZ pitch]. For a wider screen, use --faces followed by
// four bounds. Coordinates, heights and grid pitch are in scene units.
// This compares contacts inside the public mask. It cannot certify the mask,
// body clearance, visible pixels or physical grades from the modeled triangles.
import {pathToFileURL} from 'node:url';
import {inflateSync} from 'node:zlib';
import * as THREE from 'three';
import {unpackWalkAtlas} from '../app/waterfront-walk.ts';
import {northWaterfrontGrade} from '../app/north-quay-grade.ts';
import survey from '../public/data/embarcadero-walk.json' with {type:'json'};

export const seam=[-76.235,-19.037,-76.08,-18.896];
export const connector=[-83.63,-24.73,-83.55,-24.61];
const soleRadius=.0015;
// The existing, independently restored Brannan promenade triangle. Match
// Float32 geometry, never a mutable chunk number or a whole class of steep
// faces. Its cross-slope exceeds the ordinary Walk bake limit of 0.5.
export const repairedFace=[
  -76.088812,.0382,-18.907672, -76.225920,.0367,-19.024783, -76.225175,.0400,-19.021004,
].map(Math.fround);

// The Walk bake omits precisely these two SF 2024 Battery/Lombard bars in
// survey-blocks.ts. Their 0.003 offset above the asphalt is visual only.
const paint=[
  [[74.781371,-2.790557],[75.132393,-2.852446],[75.138584,-2.817309],[74.787562,-2.755419]],
  [[74.841123,-2.490227],[75.212116,-2.547402],[75.217460,-2.512704],[74.846466,-2.455529]],
];
function isVisualPaint(p){
  return p[0]>=74.77&&p[0]<=75.23&&paint.some(bar=>[0,3,6].every(i=>
    bar.some(([x,z])=>Math.fround(x)===p[i]&&Math.fround(z)===p[i+2])&&
    Math.fround(northWaterfrontGrade(p[i])+.003)===p[i+1]));
}

export function walkBytes(){
  const raw=inflateSync(Buffer.from(survey.data,'base64'));
  return raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
}

export async function packedMeshes(bounds){
  const {createLandscape}=await import('../app/landscape.ts');
  const {createUrbanContext}=await import('../app/urban-context.ts');
  const [left,near,right,far]=bounds;
  const x=(left+right)/2,z=(near+far)/2;
  const camera=new THREE.OrthographicCamera(left-x,right-x,z-near,z-far,.1,30);
  camera.position.set(x,10,z);
  camera.up.set(0,0,-1);
  camera.lookAt(x,0,z);
  camera.updateMatrixWorld();
  const random=Math.random;
  let seed=101;
  try{
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const scene=createLandscape(),urban=createUrbanContext();
    if(!urban.prepareOrbitView(camera,Infinity))throw Error('Incomplete municipal tiles');
    scene.root.updateMatrixWorld(true);
    urban.updateMatrixWorld(true);
    const meshes=[...scene.architectureChunks,...urban.children,...scene.treeBatches.map(b=>b.mesh)];
    scene.relief.root.traverse(node=>{if(node.isMesh)meshes.push(node);});
    for(const name of ['Market granite and herringbone promenade','Halprin brick court']){
      const mesh=scene.root.getObjectByName(name);
      if(mesh?.isMesh)meshes.push(mesh);
    }
    return meshes;
  }finally{
    Math.random=random;
  }
}

// Use the same upward winding and grade test as contact.cpp and project.cpp.
// Keep rejected hits for diagnosis. An over-grade face alone is never evidence
// for inserting new support. Walls, undersides and out-of-span decks are not
// candidates even when their projected footprint contains the probe.
function projected(owner,face,points){
  const [x,y,z,bx,by,bz,cx,cy,cz]=points;
  const u=bx-x,v=bz-z,s=cx-x,t=cz-z,det=u*t-v*s;
  if(det>=-1e-12)return;
  const grade=Math.hypot((by-y)*t-(cy-y)*v,(cy-y)*u-(by-y)*s)/-det;
  const repaired=points.every((p,i)=>p===repairedFace[i]);
  return {owner,face,points,grade,repaired,height(px,pz){
    const a=((px-x)*t-(pz-z)*s)/det,b=(u*(pz-z)-v*(px-x))/det;
    if(a>=-1e-7&&b>=-1e-7&&a+b<=1.0000001)return y+a*(by-y)+b*(cy-y);
  }};
}

export function indexGround(meshes,bounds){
  // Include both sides of a sole contact even at the scan boundary.
  const [left,near,right,far]=bounds.map((n,i)=>n+(i<2?-soleRadius:soleRadius));
  const box=new THREE.Box3(new THREE.Vector3(left,-Infinity,near),new THREE.Vector3(right,Infinity,far));
  const faces=[],bins=new Map(),p=new THREE.Vector3(),xyz=new Float32Array(9);
  const bin=x=>Math.floor(x*10);
  const width=bin(right)-bin(left)+1;
  const key=(i,j)=>j*width+i;
  for(const mesh of meshes){
    if(!new THREE.Box3().setFromObject(mesh).intersectsBox(box))continue;
    const {index,attributes:{position}}=mesh.geometry;
    for(let i=0;i<(index??position).count;i+=3){
      for(let j=0;j<3;j++){
        p.fromBufferAttribute(position,index?index.getX(i+j):i+j).applyMatrix4(mesh.matrixWorld).toArray(xyz,3*j);
      }
      const x0=Math.max(left,Math.min(xyz[0],xyz[3],xyz[6])),x1=Math.min(right,Math.max(xyz[0],xyz[3],xyz[6]));
      const z0=Math.max(near,Math.min(xyz[2],xyz[5],xyz[8])),z1=Math.min(far,Math.max(xyz[2],xyz[5],xyz[8]));
      if(x0>x1||z0>z1||isVisualPaint(xyz))continue;
      const f=projected(mesh.name,i/3,Array.from(xyz));
      if(!f)continue;
      faces.push(f);
      for(let a=bin(x0);a<=bin(x1);a++)for(let b=bin(z0);b<=bin(z1);b++){
        const k=key(a,b);
        if(!bins.has(k))bins.set(k,[]);
        bins.get(k).push(f);
      }
    }
  }
  function hit(x,z,{min,max}){
    let floor,steep;
    for(const f of bins.get(key(bin(x),bin(z)))??[]){
      const y=f.height(x,z);
      if(y===undefined||y<min||y>max)continue;
      if(f.grade>.5&&!f.repaired){
        if(!steep||y>steep.y)steep={f,y};
      }else if(!floor||y>floor.y)floor={f,y};
    }
    return {floor,steep};
  }
  return {faces,hit,bounds};
}

export function inspectGround(index,atlas,x,z){
  const span=atlas.envelope(x,z);
  if(!span)return {kind:'outside'};
  const {floor,steep}=index.hit(x,z,span);
  const direct=atlas.direct(x,z);
  const contact=direct??atlas.ground(x,z);
  const result={x,z,span,contact,floor,steep};
  if(floor){
    if(contact===undefined)return {...result,kind:'missing'};
    if(direct===undefined)return {...result,kind:'fallbackOnly'};
    if(Math.abs(contact-floor.y)>1e-7)return {...result,kind:'height'};
    return {...result,kind:floor.f.repaired?'repaired':'matched'};
  }
  if(contact===undefined)return {...result,kind:steep?'gradeExcluded':'noFloor'};
  if(direct!==undefined)return {...result,kind:'unsupported'};
  // Walk may legitimately bridge a hairline joint. Test both sides against
  // the original cell's envelope, in the same axis order as the controller.
  for(const [dx,dz] of [[soleRadius,0],[0,soleRadius]]){
    const a=index.hit(x-dx,z-dz,span).floor,b=index.hit(x+dx,z+dz,span).floor;
    if(a&&b&&Math.abs(a.y-b.y)<.001){
      if(Math.abs(contact-Math.max(a.y,b.y))<=1e-7)return {...result,kind:'sole'};
      break;
    }
  }
  return {...result,kind:'unsupported'};
}

// A grid alone can skip a narrow omitted face. Compare the two Float32
// inventories in both directions and probe unmatched interiors, including
// near each corner and each edge. Coincident re-triangulation can still
// provide the right support. These samples are a screen, not an area proof.
export function screenFaces(index,atlas){
  const [left,near,right,far]=index.bounds;
  const remaining=new Map();
  for(let i=0;i<atlas.faces.length;i+=9){
    const points=atlas.faces.subarray(i,i+9);
    remaining.set(points.join(','),points);
  }
  const mismatches=[],excluded=[];
  let shared=0,probes=0;
  function check(points){
    const [x,y,z,bx,by,bz,cx,cy,cz]=points;
    for(const [u,v] of [[1/3,1/3],[.08,.08],[.84,.08],[.08,.84],[.49,.49],[.02,.49],[.49,.02]]){
      const px=x+u*(bx-x)+v*(cx-x),pz=z+u*(bz-z)+v*(cz-z);
      if(px<left||px>right||pz<near||pz>far)continue;
      const span=atlas.envelope(px,pz),py=y+u*(by-y)+v*(cy-y);
      if(!span||py<span.min||py>span.max)continue;
      probes++;
      const sample=inspectGround(index,atlas,px,pz);
      if(sample.kind==='gradeExcluded'){excluded.push(sample);break;}
      if(isMismatch(sample.kind)){mismatches.push({...sample,triangle:Array.from(points)});break;}
    }
  }
  for(const f of index.faces){
    if(remaining.delete(f.points.join(',')))shared++;
    else check(f.points);
  }
  for(const points of remaining.values())check(points);
  return {bounds:index.bounds,shared,probes,gradeExcluded:excluded.length,mismatches};
}

function isMismatch(kind){
  return ['missing','height','unsupported','fallbackOnly'].includes(kind);
}

export function scanGround(index,atlas,pitch=.0005,bounds=index.bounds){
  const [left,near,right,far]=bounds;
  if(!Number.isFinite(pitch)||pitch<=0)throw Error('Expected a positive finite grid pitch');
  const counts={},groups=new Map();
  for(let i=0;i<=Math.round((right-left)/pitch);i++)for(let j=0;j<=Math.round((far-near)/pitch);j++){
    const x=left+i*pitch,z=near+j*pitch;
    if(x>right+1e-12||z>far+1e-12)continue;
    const {kind,span,contact,floor,steep}=inspectGround(index,atlas,x,z);
    counts[kind]=(counts[kind]??0)+1;
    if(['matched','outside','repaired','sole'].includes(kind))continue;
    const {f,y}=floor??steep??{};
    const id=[kind,f?.owner,f?.face].join('/');
    if(!groups.has(id))groups.set(id,{kind,owner:f?.owner,face:f?.face,grade:f?.grade,points:f?.points,
      witness:{x,z,span,contact:contact??null,y},count:0});
    groups.get(id).count++;
  }
  return {bounds,pitch,counts,groups:[...groups.values()].sort((a,b)=>b.count-a.count)};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const facesOnly=process.argv[2]==='--faces';
  const args=process.argv.slice(facesOnly?3:2).map(Number);
  const bounds=args.length?args.slice(0,4):[connector[0],connector[1],seam[2],seam[3]];
  const pitch=args[4]??.0005;
  if(!(facesOnly?[4]:[0,4,5]).includes(args.length)||!args.every(Number.isFinite)||
     bounds[0]>=bounds[2]||bounds[1]>=bounds[3]||pitch<=0)
    throw Error('Expected [minX minZ maxX maxZ pitch] or --faces minX minZ maxX maxZ');
  const index=indexGround(await packedMeshes(bounds),bounds);
  const atlas=unpackWalkAtlas(walkBytes());
  const screen=screenFaces(index,atlas);
  const grids=facesOnly?[]:(args.length?[bounds]:[seam,connector]).map(b=>scanGround(index,atlas,pitch,b));
  console.log(JSON.stringify({screen,grids},null,2));
  if(screen.mismatches.length||(!screen.shared&&!screen.probes)||
    grids.some(({counts})=>!(counts.matched||counts.repaired)||Object.keys(counts).some(isMismatch))||
    (!args.length&&!grids[0].counts.repaired))process.exitCode=1;
}
