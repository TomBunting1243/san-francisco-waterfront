import {Vector3, Raycaster} from 'three';
const scale = .06;
// Mesh-backed reference sampler for the two physical seam windows. Build once
// per track. Project the operation datum before sampling offsets toward A.
export function createJudahSeamSampler(path, heads, wires, wireRayOrigin=.24){
  const segments=[];
  let end=0;
  for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],dx=path[i][0]-x,dz=path[i][1]-z,len=Math.hypot(dx,dz);
    if(!len) continue;
    segments.push({s:end,x,z,dx:dx/len,dz:dz/len,len});
    end+=len;
  }
  const ray=new Raycaster();
  function height(parts,x,z,wire=false){
    ray.set(new Vector3(x,wire ? wireRayOrigin : .16,z),new Vector3(0,wire?1:-1,0));
    return ray.intersectObjects(parts,false)[0]?.point.y;
  }
  return (pose)=>{
    let closest=Infinity,station=0;
    for(const p of segments){
      const d=Math.max(0,Math.min(p.len,(pose.x-p.x)*p.dx+(pose.z-p.z)*p.dz));
      const distance=Math.hypot(p.x+d*p.dx-pose.x,p.z+d*p.dz-pose.z);
      if(distance<closest){closest=distance;station=p.s+d;}
    }
    function cut(m){
      const s=station+m*scale,p=segments.find(p=>p.s<=s&&s<=p.s+p.len);
      if(!p)return;
      const index=segments.indexOf(p), frac=(s-p.s)/p.len;
      // Miter neighboring head centerlines at each corner so axle/rail
      // intersections remain continuous through polyline knots.
      const miter=(other)=>{
        const factor=1+p.dx*other.dx+p.dz*other.dz;
        return [(p.dz+other.dz)/factor,-(p.dx+other.dx)/factor];
      };
      const n0=miter(segments[index-1]??p),n1=miter(segments[index+1]??p);
      return {x:p.x+(s-p.s)*p.dx,z:p.z+(s-p.s)*p.dz,nx:n0[0]+frac*(n1[0]-n0[0]),nz:n0[1]+frac*(n1[1]-n0[1])};
    }
    return {
      rails(m){
        const p=cut(m); if(!p)return;
        const head=(side)=>{
          const x=p.x+p.nx*side*.7515*scale,z=p.z+p.nz*side*.7515*scale;
          // The square-ended legacy heads leave small open wedges at a bend.
          // Estimate only the reference frame across a wedge using bracketing
          // steel. The final tread witness still requires a direct triangle hit.
          let y=height(heads,x,z);
          if(y===undefined){
            const alongX=-p.nz*.025*scale,alongZ=p.nx*.025*scale;
            const before=height(heads,x-alongX,z-alongZ),after=height(heads,x+alongX,z+alongZ);
            if(before!==undefined && after!==undefined)y=(before+after)/2;
          }
          return y===undefined?undefined:new Vector3(x,y,z);
        };
        const left=head(-1),right=head(1);
        if(left&&right)return {left,right};
      },
      railTopAt:(x,z)=>height(heads,x,z),
      wireUnderside(m){
        const p=cut(m); if(!p)return;
        const y=height(wires,p.x,p.z,true);
        if(y!==undefined)return new Vector3(p.x,y,p.z);
      },
    };
  };
}
