import {Vector3, type Mesh} from 'three';
import portalData from '../public/data/folsom-portal.json' with {type:'json'};
import {judahSurfacePaths} from './n-judah-surface.ts';
import {trackCenterlines} from './streets.ts';
import type {JudahPhysicalTrack} from './n-judah-placement.ts';
import type {JudahTracks} from './n-judah-operation.ts';

type Point = readonly number[];
type Pose = {track:keyof JudahTracks; x:number; z:number};
const scale = .06;
const cell = .5;

// Freeze the installed static steel into XZ cells once. Each candidate face
// supplies its barycentric footprint and a height plane. Upward faces receive
// treads and downward faces receive the shoe, including twisted wire facets.
function surface(parts:readonly Mesh[], underside:boolean,portal?:Mesh) {
  type Face = {a:Vector3; b:Vector3; c:Vector3; det:number};
  const rows = new Map<number,Map<number,Face[]>>();
  for (const mesh of portal?[...parts,portal]:parts) {
    mesh.updateWorldMatrix(true,false);
    const {index,attributes:{position}}=mesh.geometry;
    const vertices=Array.from({length:position.count},(_,i)=>
      new Vector3().fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld));
    const at=(i:number)=>vertices[index?index.getX(i):i];
    const spans:readonly [number,number,number][]|undefined=mesh===portal?mesh.geometry.userData.judahTrack:undefined;
    if(mesh===portal&&!spans?.length)throw new RangeError('Missing portal contact faces');
    let span=0;
    for(let i=0;i<(index?.count??position.count);i+=3){
      if(spans){
        while(span<spans.length&&i>=spans[span][2])span++;
        if(span===spans.length)break;
        const [start,wire]=spans[span];
        if(i<start||(i>=wire)!==underside)continue;
      }
      const a=at(i), v=at(i+1), w=at(i+2);
      const b=v.clone().sub(a), c=w.clone().sub(a);
      const det=b.x*c.z-b.z*c.x;
      if(underside ? det<=0 : det>=0) continue;
      const face={a,b,c,det};
      for(let x=Math.floor(Math.min(a.x,v.x,w.x)/cell);x<=Math.floor(Math.max(a.x,v.x,w.x)/cell);x++){
        let row=rows.get(x);
        if(!row)rows.set(x,row=new Map());
        for(let z=Math.floor(Math.min(a.z,v.z,w.z)/cell);z<=Math.floor(Math.max(a.z,v.z,w.z)/cell);z++){
          let faces=row.get(z);
          if(!faces)row.set(z,faces=[]);
          faces.push(face);
        }
      }
    }
  }
  return (x:number,z:number)=>{
    const faces=rows.get(Math.floor(x/cell))?.get(Math.floor(z/cell));
    if(!faces)return;
    let best:number|undefined;
    for(const {a,b,c,det} of faces){
      const dx=x-a.x,dz=z-a.z;
      const u=(dx*c.z-dz*c.x)/det, v=(b.x*dz-b.z*dx)/det;
      if(u<0||v<0||u+v>1)continue;
      const y=a.y+u*b.y+v*c.y;
      if(best===undefined||(underside?y<best:y>best))best=y;
    }
    return best;
  };
}

function axis(points:readonly Point[]){
  let end=0;
  const segments=points.slice(1).map(([x,z],i)=>{
    const [a,b]=points[i],len=Math.hypot(x-a,z-b),s=end;
    if(!(len>0)) throw new RangeError('Degenerate surface segment');
    end+=len;
    return {x:a,z:b,dx:(x-a)/len,dz:(z-b)/len,len,s};
  });
  const normals=points.map((_,i)=>{
    const a=segments[Math.max(0,i-1)],b=segments[Math.min(i,segments.length-1)];
    const k=1+a.dx*b.dx+a.dz*b.dz;
    return [(a.dz+b.dz)/k,-(a.dx+b.dx)/k];
  });
  return (pose:Pose)=>{
    let distance=Infinity,station=0;
    for(const p of segments){
      const t=Math.max(0,Math.min(p.len,(pose.x-p.x)*p.dx+(pose.z-p.z)*p.dz));
      const d=(pose.x-p.x-t*p.dx)**2+(pose.z-p.z-t*p.dz)**2;
      if(d<distance){distance=d;station=p.s+t;}
    }
    if(distance>(.01*scale)**2)return;
    return (offset:number)=>{
      const s=station+offset*scale;
      if(s<0||s>end)return;
      let lo=0,hi=segments.length;
      while(hi-lo>1){
        const mid=(lo+hi)>>>1;
        if(segments[mid].s<s)lo=mid;else hi=mid;
      }
      const p=segments[lo],t=s-p.s,f=t/p.len,a=normals[lo],b=normals[lo+1];
      return {x:p.x+t*p.dx,z:p.z+t*p.dz,nx:a[0]+f*(b[0]-a[0]),nz:a[1]+f*(b[1]-a[1])};
    };
  };
}

/** Supply the installed rail and contact-wire meshes before static packing.
 * A physical contact result alone confers no shelter or operating clearance. */
export function createJudahSurfaceSampler(tracks:JudahTracks, heads:readonly Mesh[], wires:readonly Mesh[], portal?:Mesh){
  const paths=judahSurfacePaths;
  const same=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.0001;
  function road(dir:'west'|'east'){
    const lane=dir==='west'?0:1,added=paths[dir],common=trackCenterlines[lane];
    const service=dir==='west'?tracks.west:tracks.east.slice().reverse();
    const start=service.findIndex(p=>same(p,common[0]));
    if(start<0)throw new RangeError('Missing waterfront seam');
    let n=1;
    while(n<common.length&&service[start+n]&&same(service[start+n],common[n]))n++;
    // Follow only the shared physical waterfront, ending at divergence.
    const onward=common.slice(1,n);
    if(portal){
      // Join the shared incoming road to the inside pair. Both sections of
      // open track and the short emitted lip run in A-forward order.
      for(const section of portalData.sections){
        if(!onward.length||!same(onward[onward.length-1],section[0][lane]))throw new RangeError('Disconnected Folsom branch');
        for(const pair of section.slice(1))onward.push(pair[lane]);
      }
    }
    if(dir==='east')return axis([...added,...onward]);
    const cross=paths['160312618'];
    const approach=paths.east.findIndex(p=>same(p,cross[0]));
    const exit=added.findIndex(p=>same(p,cross[cross.length-1]));
    if(approach<0||exit<0)throw new RangeError('Missing equipment crossover');
    return axis([...paths.east.slice(0,approach),...cross,...added.slice(exit+1),...onward]);
  }
  const west=road('west'),east=road('east');
  // At this divergence the two last shared spans end before either continuing
  // F-line span's midpoint. Exclude those continuing rails and wires entirely.
  const firstSwitch=Math.min(...portalData.sections[0][0].map(p=>p[0]));
  const shared=(mesh:Mesh)=>mesh.position.x<firstSwitch;
  return contactSampler(pose=>(pose.track==='west'||pose.track==='kingReturn'?west:east)(pose),
    portal?heads.filter(m=>m.name!=='Running rail'||shared(m)):heads,
    portal?wires.filter(m=>m.name!=='Contact wire'||shared(m)):wires,portal);
}

/** CPU fixture entry for one bounded, A-forward physical road in city coordinates. */
export function createBoundedJudahSampler(points:readonly Point[],heads:readonly Mesh[],wires:readonly Mesh[]){
  return contactSampler(axis(points),heads,wires);
}

function contactSampler(select:ReturnType<typeof axis>,heads:readonly Mesh[],wires:readonly Mesh[],portal?:Mesh){
  const railTopAt=surface(heads,false,portal),wireBottomAt=surface(wires,true,portal);
  return (pose:Pose):JudahPhysicalTrack|undefined=>{
    const cut=select(pose);
    if(!cut)return;
    return {
      railTopAt,
      rails(offset){
        const p=cut(offset);
        if(!p)return;
        const head=(side:number)=>{
          const x=p.x+p.nx*side*.7515*scale,z=p.z+p.nz*side*.7515*scale;
          let y=railTopAt(x,z);
          if(y===undefined){
            const dx=-p.nz*.025*scale,dz=p.nx*.025*scale;
            const a=railTopAt(x-dx,z-dz),b=railTopAt(x+dx,z+dz);
            if(a!==undefined&&b!==undefined)y=(a+b)/2;
          }
          if(y!==undefined)return new Vector3(x,y,z);
        };
        const left=head(-1),right=head(1);
        if(left&&right)return {left,right};
      },
      wireUnderside(offset){
        const p=cut(offset);
        if(!p)return;
        const y=wireBottomAt(p.x,p.z);
        if(y!==undefined)return new Vector3(p.x,y,p.z);
      },
    };
  };
}
