// node --experimental-strip-types scripts/check-davis-quay.mjs [--fit file.json]
// Optional rows are [l, r, x, z, baseY, fittedY, rise/run]. l,r are metres.
// Use independent archived x,z. baseY and fittedY are scene heights. The
// pilot checks the same support at the same coordinate before scoring a fit.
// The public mask, .5 grade limit, sole fallback and contact tolerance all belong
// to check-walk-ground. A survey discrepancy cannot change any of those rules.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import * as THREE from 'three';
import {addSurveyBlocks,outsideSurveyRoads} from '../app/survey-blocks.ts';
import {addMedianBedSurface,medianBedSoilHeight} from '../app/median-bed-surface.ts';
import {medianPalmBeds} from '../app/median-palm-sites.ts';
import {abcGroundHeight} from '../app/abc-sidewalk.ts';
import {waterSurface} from '../app/water-surface.ts';
import {bayReliefGround} from '../app/bay-relief.ts';
import {unpackWalkAtlas} from '../app/waterfront-walk.ts';
import {indexGround,inspectGround,packedMeshes,walkBytes} from './check-walk-ground.mjs';
import evidence from '../references/davis-quay/controls.json' with {type:'json'};

export const controls=evidence.controls;
export const bounds=[36,-9,43,-.8];
const scale=.06,axis=Math.hypot(2.243,1.157),direction=Math.hypot(1,.4822);
export function register(l,r){
  const s=75.391+(l+.4822*r)/direction,t=39.091+(r-.4822*l)/direction;
  return {l,r,s,t,x:37.590+scale*(2.243*s-1.157*t)/axis,z:-8.145+scale*(1.157*s+2.243*t)/axis};
}
export function elevation(navd88){
  if(!Number.isFinite(navd88))throw Error('NAVD88 metres required');
  return -.040+scale*(navd88-3.42);
}
// Check independent station/offset and scene coordinates before taking any
// difference. This tolerance is for decimal serialization of the transform,
// not survey accuracy or a relaxation of any scene or contact threshold.
export function registered(p){
  const expected=register(p.l,p.r);
  return Object.keys(expected).every(k=>Number.isFinite(p[k])&&Math.abs(p[k]-expected[k])<1e-8);
}
export function compareEnds(a,b){
  if(!registered(a)||!registered(b))return {kind:'badBinding'};
  const distanceM=Math.hypot(a.l-b.l,a.r-b.r);
  if(distanceM>1e-8)return {kind:'differentSite',distanceM};
  if(!Number.isFinite(a.y)||!Number.isFinite(b.y))return {kind:'unmeasured'};
  return {kind:a.finish&&a.finish===b.finish?'sameFinish':'unlikeOrUnknown',deltaM:(b.y-a.y)/scale};
}
export function compareSurvey(p,receiver){
  if(!registered(p)||receiver&&('x' in receiver||'z' in receiver)&&
    !(Math.hypot(p.x-receiver.x,p.z-receiver.z)<1e-8))return {kind:'badBinding'};
  if(p.count===0&&p.navd88===null)return {kind:'unmeasured'};
  if(!Number.isInteger(p.count)||p.count<1||!Number.isFinite(p.navd88))throw Error('Invalid survey control');
  const y=elevation(p.navd88);
  if(!receiver)return {kind:'noReceiver',surveyY:y};
  if(!Number.isFinite(receiver.y))throw Error('Invalid receiver');
  return {kind:'sampled',surveyY:y,residualM:(receiver.y-y)/scale};
}

const quay='Northern Embarcadero street and pier approaches';
const finishes={'899692':'asphalt',cac6b3:'walk',d1cbb6:'curb',c9c7b9:'promenade',d6d0b9:'paint'};
function producer(){
  const group=new THREE.Group();
  addSurveyBlocks(geo=>{
    const mesh=new THREE.Mesh(geo);
    group.add(mesh);
    return mesh;
  });
  const mesh=group.getObjectByName(quay);
  const {index,attributes:{color}}=mesh.geometry;
  const pigments=new Map();
  for(const f of indexGround([mesh],bounds).faces){
    const hex=new THREE.Color().fromBufferAttribute(color,index.getX(f.face*3)).getHexString();
    pigments.set(f.points.join(','),{finish:finishes[hex]??hex,hex});
  }
  // The two palm openings have their own producer. Preserve both soil seats
  // and stone rims even though the parent sidewalk has no face there.
  for(const bed of medianPalmBeds.values()){
    if(bed.x<bounds[0]||bed.x>bounds[2])continue;
    addMedianBedSurface({quad(a,b,c,d,paint){
      const finish=a[1]===medianBedSoilHeight(bed)?'soil':'stone';
      for(const tri of [[a,b,c],[a,c,d]]){
        pigments.set(tri.flat().map(Math.fround).join(','),{site:bed.siteId,finish,hex:paint.slice(1)});
      }
    }},bed);
  }
  // Reconstruct the generic Davis boxes from landscape.linePath and check
  // exact packed vertices too. The older road axis and mapped axis differ.
  for(const road of outsideSurveyRoads.filter(q=>q.name==='Davis Street')){
    for(let i=1;i<road.p.length;i++){
      const [x,z]=road.p[i-1],[bx,bz]=road.p[i],length=Math.hypot(bx-x,bz-z);
      if(length<.02)continue;
      const box=new THREE.Mesh(new THREE.BoxGeometry(.48,.028,length));
      box.position.set((x+bx)/2,.04,(z+bz)/2);
      box.rotation.y=Math.atan2(bx-x,bz-z);
      box.updateMatrixWorld();
      for(const f of indexGround([box],bounds).faces)
        pigments.set(f.points.join(','),{finish:'Davis road',hex:'889b9a'});
    }
  }
  return {pigments,triangles:index.count/3};
}

// Associate a batched face with the named producer by its entire Float32
// triangle. Keep curb, asphalt, relief and unrelated overhangs distinct. An
// arbitrary high object in the same city chunk is never a surveyed receiver.
export async function buildQuay(){
  const meshes=await packedMeshes(bounds);
  // Anonymous relief tiles inherit the named elevation group. Assign this
  // only on the offline scene so unrelated unnamed geometry cannot qualify.
  for(const mesh of meshes)if(!mesh.name&&mesh.parent?.name==='city elevation')mesh.name=mesh.parent.name;
  const index=indexGround(meshes,bounds),atlas=unpackWalkAtlas(walkBytes());
  const {pigments,triangles}=producer();
  const local=index.faces.map(f=>({f,material:pigments.get(f.points.join(','))}));
  function sample(p){
    if(!registered(p))return {kind:'badBinding'};
    const {x,z}=p;
    if(x<bounds[0]||x>bounds[2]||z<bounds[1]||z>bounds[3])throw Error('Outside Davis audit bounds');
    const walk=inspectGround(index,atlas,x,z),abc=abcGroundHeight(x,z),runtimeY=bayReliefGround(x,z);
    const layers=[];
    let top;
    for(const {f,material} of local){
      const y=f.height(x,z);
      if(y===undefined||y>.6)continue;
      const hit={owner:f.owner,face:f.face,y,grade:f.grade};
      if(!top||y>top.y)top=hit;
      if(material)layers.push({...hit,...material});
      else if(f.owner==='Survey-clipped coastal terrain'||f.owner==='city elevation')
        layers.push({...hit,finish:f.owner==='city elevation'?'relief':'coast'});
      else if(abc!==undefined&&Math.abs(y-abc)<1e-7)layers.push({...hit,finish:'ABC'});
    }
    layers.sort((a,b)=>b.y-a.y);
    const surface=layers.find(q=>q.finish!=='paint');
    return {walk:walk.kind,span:walk.span,contactY:walk.contact??null,top,layers,surface,runtimeY,
      runtime:runtimeY===waterSurface.level-.36?'coastalClip':abc!==undefined?'ABC':'relief'};
  }
  return {sample,triangles};
}
// A hypothetical grade fit must also fit the existing height envelope. Never
// treat a cross-slope over .5 as an omitted face, even when inside the span.
export function screenFit(hit,y,grade){
  if(!Number.isFinite(y)||!Number.isFinite(grade)||grade<0)throw Error('Expected a finite height and grade');
  if(hit.walk==='outside')return 'outside';
  if(!hit.span)throw Error('Missing Walk envelope');
  if(grade>.5)return 'gradeExcluded';
  if(y<hit.span.min||y>hit.span.max)return 'outsideEnvelope';
  return hit.contactY!=null&&Math.abs(hit.contactY-y)<=1e-7?'aligned':'contactChange';
}
// Each fit row has an independently bound location and reference height.
// A moved point or changed ground owner needs review before a fit comparison.
export function trial(scene,rows){
  const seen=new Set(),counts={};
  let peak;
  for(const row of rows){
    if(!Array.isArray(row)||row.length!==7||!row.every(Number.isFinite)||row[6]<0)
      throw Error('Expected [l,r,x,z,baseY,fittedY,grade]');
    const [l,r,x,z,baseY,y,grade]=row;
    if(l< -14||l>20||r< -9||r>44||seen.has(l+','+r))throw Error('Outside or duplicate pilot station');
    seen.add(l+','+r);
    const p={...register(l,r),x,z};
    const hit=scene.sample(p);
    let kind;
    if(!registered(p))kind='badBinding';
    else if(!hit.surface||Math.abs(hit.surface.y-baseY)>1e-7)kind='baseChanged';
    else{
      kind=screenFit(hit,y,grade);
      if(hit.contactY!=null&&grade<=.5){
        const deltaM=(y-hit.contactY)/scale;
        if(!peak||Math.abs(deltaM)>Math.abs(peak.deltaM))peak={l,r,x,z,deltaM,kind};
      }
    }
    counts[kind]=(counts[kind]??0)+1;
  }
  if(!seen.size)throw Error('Empty pilot');
  return {n:seen.size,counts,peak};
}
// The coastal screen is valid only for the measured alongshore windows.
export function coastalReceiver(q){
  return q.control.window==='Quay alongshore 44'&&q.control.r===44&&q.kind==='sampled'&&
    q.control.count>=3&&q.surface.finish==='coast'&&Math.abs(q.top.y-q.surface.y)<=1e-7&&Math.abs(q.residualM)<=.10;
}
export function diagnose(scene,p){
  const hit=scene.sample(p);
  return {control:p,...hit,...compareSurvey(p,hit.surface)};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2);
  if(args.length&&(args.length!==2||args[0]!=='--fit'))throw Error('Expected [--fit file.json]');
  const scene=await buildQuay();
  const fit=args.length?trial(scene,JSON.parse(readFileSync(args[1],'utf8'))):undefined;
  const samples=controls.map(p=>diagnose(scene,p));
  console.log(JSON.stringify({source:evidence.source,triangles:scene.triangles,fit,
    coastalStationsM:samples.filter(coastalReceiver).map(q=>q.control.l),samples},null,2));
}
