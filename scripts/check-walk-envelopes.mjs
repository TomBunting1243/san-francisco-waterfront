// CPU only. Run node --experimental-strip-types scripts/check-walk-envelopes.mjs
// [--details | --encoded] [minX minZ maxX maxZ]. Bounds select intersecting
// cells, without truncating their geometry. The default reports the largest
// gaps and the two partial public aprons. --details includes every polygon,
// --encoded the complete result for the encoded public cells only.
// A hole in direct contact is a diagnostic. A controller crossing, the actual
// packed surface and body clearance are separate tests before any change.
import {pathToFileURL} from 'node:url';
import {unpackWalkAtlas} from '../app/waterfront-walk.ts';
import survey from '../public/data/embarcadero-walk.json' with {type:'json'};
import {walkBytes} from './check-walk-ground.mjs';

export function* walkSpans(bytes,grid=survey){
  const view=new DataView(bytes);
  let at=0;
  for(let row=0;row<grid.count;row++){
    const count=view.getUint16(at,true);
    at+=2;
    for(let j=0;j<count;j++,at+=8){
      const start=view.getInt16(at,true),length=view.getUint16(at+2,true);
      const low=view.getInt16(at+4,true),high=view.getInt16(at+6,true);
      if(!length||high<low)throw Error('Invalid Walk span at '+at);
      yield {row,start,length,low,high,at};
    }
  }
  if(at!==grid.faceOffset)throw Error('Walk span offset mismatch');
}

// Convex clipping in local XZ. Subtract an upward triangle's three edge
// inequalities and two height inequalities, retaining its outside pieces.
// Using the reader's barycentric expansion keeps a tiled joint on both faces.
const edgeTolerance=1e-7;
function faceAt(faces,i){
  const ax=faces[i],ay=faces[i+1],az=faces[i+2];
  const bx=faces[i+3]-ax,by=faces[i+4]-ay,bz=faces[i+5]-az;
  const cx=faces[i+6]-ax,cy=faces[i+7]-ay,cz=faces[i+8]-az;
  const det=bx*cz-bz*cx;
  if(!(det<0))throw Error('Unexpected Walk face winding at '+i/9);
  // The relaxed barycentric vertices are (-e,-e), (1+2e,-e), (-e,1+2e).
  const extents=(p,q,r)=>[p-edgeTolerance*(q+r),
    p+(1+2*edgeTolerance)*q-edgeTolerance*r,p-edgeTolerance*q+(1+2*edgeTolerance)*r];
  const X=extents(ax,bx,cx),Z=extents(az,bz,cz),Y=extents(ay,by,cy);
  return {id:i/9,left:Math.min(...X),right:Math.max(...X),near:Math.min(...Z),far:Math.max(...Z),
    bottom:Math.min(...Y),top:Math.max(...Y),grade:Math.hypot(by*cz-cy*bz,cy*bx-by*cx)/-det,
    signed(x,z,k,min,max){
      const u=((x-ax)*cz-(z-az)*cx)/det,v=(bx*(z-az)-bz*(x-ax))/det;
      if(k===0)return u+edgeTolerance;
      if(k===1)return v+edgeTolerance;
      if(k===2)return 1+edgeTolerance-u-v;
      const y=ay+u*by+v*cy;
      return k===3?y-min:max-y;
    },
    height(x,z){
      const u=((x-ax)*cz-(z-az)*cx)/det,v=(bx*(z-az)-bz*(x-ax))/det;
      if(u>=-edgeTolerance&&v>=-edgeTolerance&&u+v<=1+edgeTolerance)return ay+u*by+v*cy;
    }};
}
export function area(poly){
  let twice=0;
  const [x,z]=poly[0];
  for(let i=1;i+1<poly.length;i++){
    const p=poly[i],q=poly[i+1];
    twice+=(p[0]-x)*(q[1]-z)-(p[1]-z)*(q[0]-x);
  }
  return Math.abs(twice)/2;
}
function subtract(poly,f,min,max,output){
  const mark=output.length;
  let rest=poly;
  for(let k=0;k<5;k++){
    if((k===3&&f.bottom>=min)||(k===4&&f.top<=max))continue;
    let prev=rest.at(-1),p=f.signed(...prev,k,min,max);
    const inside=[],outside=[];
    let negative=false;
    for(const cur of rest){
      const q=f.signed(...cur,k,min,max);
      if((p<0&&q>0)||(p>0&&q<0)){
        const t=p/(p-q);
        const cross=[prev[0]+t*(cur[0]-prev[0]),prev[1]+t*(cur[1]-prev[1])];
        inside.push(cross);outside.push(cross);
      }
      if(q>=0)inside.push(cur);
      if(q<=0)outside.push(cur);
      if(q<0)negative=true;
      prev=cur;p=q;
    }
    if(inside.length<3||area(inside)===0){
      output.length=mark;
      output.push(poly);
      return;
    }
    // A coplanar face exactly at a limit belongs to the closed interval.
    if(negative&&outside.length>=3&&area(outside)>0)output.push(outside);
    rest=inside;
  }
}
function indexByRow(triangles,grid){
  const rows=Array.from({length:grid.count},()=>[]);
  for(let i=0;i<triangles.length;i+=9){
    const f=faceAt(triangles,i);
    const lo=Math.max(0,Math.floor((f.left-grid.first)/grid.step));
    const hi=Math.min(grid.count-1,Math.floor((f.right-grid.first)/grid.step));
    for(let row=lo;row<=hi;row++)rows[row].push(f);
  }
  return rows;
}
function center(poly){
  let x=0,z=0;
  for(const q of poly){x+=q[0]-poly[0][0];z+=q[1]-poly[0][1];}
  return [poly[0][0]+x/poly.length,poly[0][1]+z/poly.length];
}
function record(poly,nearby,atlas){
  const [x,z]=center(poly);
  const layers=[];
  for(const f of nearby){
    const y=f.height(x,z);
    if(y!==undefined)layers.push({id:f.id,y,grade:f.grade});
  }
  layers.sort((a,b)=>b.y-a.y);
  return {areaM2:area(poly)/.0036,x,z,sole:atlas.ground(x,z)??null,layers,poly};
}

function uncovered(nearby,x,z,r,t,min,max){
  let parts=[[[x,z],[r,z],[r,t],[x,t]]];
  for(const f of nearby){
    if(f.bottom>max||f.top<min)continue;
    const next=[];
    for(const polygon of parts)subtract(polygon,f,min,max,next);
    parts=next;
    if(!parts.length)break;
  }
  return parts;
}

export function checkEnvelopes(bytes=walkBytes(),{bounds,include,atlas=unpackWalkAtlas(bytes),grid=survey}={}){

  const rows=indexByRow(atlas.faces,grid);
  const result={spans:0,cells:0,covered:0,unresolved:0,unresolvedAreaM2:0,gapAreaM2:0,gaps:[]};
  for(const span of walkSpans(bytes,grid)){
    const {row,start,length,low,high}=span,x=grid.first+row*grid.step,r=grid.first+(row+1)*grid.step;
    if(bounds&&(r<bounds[0]||x>bounds[2]))continue;
    let counted=false;
    for(let station=start;station<start+length;station++){
      const z=station*grid.step,t=(station+1)*grid.step;
      if(bounds&&(t<bounds[1]||z>bounds[3]))continue;
      if(include&&!include(row,station))continue;
      if(!counted){counted=true;result.spans++;}
      result.cells++;
      const {min,max}=atlas.envelope((x+r)/2,(z+t)/2);
      if(min!==low*.0001-.004||max!==high*.0001+.004)throw Error('Walk reader envelope changed');
      const nearby=rows[row].filter(f=>f.near<=t&&f.far>=z);
      const parts=uncovered(nearby,x,z,r,t,min,max);
      const gaps=[];
      for(const polygon of parts){
        const q=center(polygon);
        // Report numerical slivers separately when the generated witness
        // rounds onto a supported edge or a different runtime cell.
        if(atlas.direct(...q)!==undefined||Math.floor((q[0]-grid.first)/grid.step)!==row||Math.floor(q[1]/grid.step)!==station){
          result.unresolved++;result.unresolvedAreaM2+=area(polygon)/.0036;
        }else gaps.push(record(polygon,nearby,atlas));
      }
      if(!gaps.length){result.covered++;continue;}
      const areaM2=gaps.reduce((sum,g)=>sum+g.areaM2,0);
      result.gaps.push({...span,station,areaM2,parts:gaps});result.gapAreaM2+=areaM2;
    }
  }
  result.gaps.sort((a,b)=>b.areaM2-a.areaM2||a.row-b.row||a.station-b.station);
  return result;
}

// These two surveyed parts of a grid cell bypass the run table in the
// existing reader. The second spans two stations. Check each independently.
export function checkPartialAprons(atlas,bounds){
  const rows=indexByRow(atlas.faces,survey),report=[];
  for(const [x,z,r,t,min,max] of [[63.64,-1.10,63.66,-1.09,.053,.055],
    [67.42,-1.02,67.437,-1,.059,.064],[67.42,-1,67.437,-.98,.059,.064]]){
    if(bounds&&(r<bounds[0]||x>bounds[2]||t<bounds[1]||z>bounds[3]))continue;
    const range=atlas.envelope((x+r)/2,(z+t)/2);
    if(range?.min!==min||range?.max!==max)throw Error('Recheck partial apron geometry');
    const nearby=rows[Math.floor(((x+r)/2-survey.first)/survey.step)].filter(f=>f.near<=t&&f.far>=z);
    const gaps=uncovered(nearby,x,z,r,t,min,max).map(p=>record(p,nearby,atlas));
    report.push({bounds:[x,z,r,t],gaps});
  }
  return report;
}

export function summarize(result){
  const {gaps,...totals}=result;
  let possibleLayer=0,soleWitness=0,missingWitness=0;
  const largest=gaps.slice(0,12).map(({row,station,areaM2,parts})=>{
    const {x,z,sole,layers}=parts.reduce((a,b)=>a.areaM2>b.areaM2?a:b);
    return {row,station,areaM2,x,z,sole,layers};
  });
  // Classifications can overlap. A layer at a polygon centroid does not
  // establish support over the whole cell or permission to change its span.
  for(const q of gaps){
    if(q.parts.some(p=>p.layers.some(f=>f.grade<=.5&&
      Math.max(q.high*.0001,f.y)-Math.min(q.low*.0001,f.y)<.0205)))possibleLayer++;
    if(q.parts.some(p=>p.sole!==null))soleWitness++;
    if(q.parts.some(p=>p.sole===null))missingWitness++;
  }
  return {...totals,gapCells:gaps.length,possibleLayer,soleWitness,missingWitness,largest};
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const args=process.argv.slice(2),flag=['--details','--encoded'].includes(args[0])?args.shift():null;
  const bounds=args.length?args.map(Number):null;
  if(bounds&&(bounds.length!==4||!bounds.every(Number.isFinite)||bounds[0]>=bounds[2]||bounds[1]>=bounds[3]))
    throw Error('Expected minX minZ maxX maxZ or no bounds');
  const bytes=walkBytes(),atlas=unpackWalkAtlas(bytes);
  const result=checkEnvelopes(bytes,{bounds,atlas});
  const out=flag?result:summarize(result);
  if(flag!=='--encoded')out.partialAprons=checkPartialAprons(atlas,bounds);
  console.log(JSON.stringify(out,null,flag?0:2));
}
