import * as THREE from 'three';
import {FacadePanels,type FacadePoint} from './facade-panels.ts';

type Point=[number,number];
const pool:Point[]=[
  [-84.58080,-37.08972],[-84.62021,-37.34702],[-84.70848,-37.39428],
  [-85.44082,-37.28225],[-85.49413,-37.23358],[-85.51018,-37.13997],
  [-85.45472,-36.97628],[-85.32990,-36.95486],[-84.60594,-37.05548],
];

// The existing relief is continuous beneath these two small water surfaces.
// Set the pool water one depth step above it. Preserve the measured relative
// heights of the coping and raised spa without cutting the wider terrain.
const terrain=-.040,waterY=-.0393;
export function createMarinaCourtyard(material:THREE.MeshStandardMaterial){
  const panels=new FacadePanels();
  function basin(points:Point[],surface:number,rim:number,width:number,color:string){
    const plan=points.map(p=>new THREE.Vector2(...p));
    if(!THREE.ShapeUtils.isClockWise(plan))plan.reverse();
    const center=plan.reduce((p,q)=>p.add(q),new THREE.Vector2()).divideScalar(plan.length);
    // Offset each edge by the coping width; intersect the adjacent offset edges
    // to keep a constant border along the pool's long sides and chamfered ends.
    const outward=(a:THREE.Vector2,b:THREE.Vector2)=>new THREE.Vector2(a.y-b.y,b.x-a.x).normalize();
    const edge=plan.map((p,i)=>{
      const prev=plan[(i+plan.length-1)%plan.length],next=plan[(i+1)%plan.length];
      const normal=outward(p,next);
      const bisector=normal.clone().add(outward(prev,p)).normalize();
      return p.clone().addScaledVector(bisector,width/bisector.dot(normal));
    });
    const at=(p:THREE.Vector2,y:number):FacadePoint=>[p.x,y,p.y];
    for(const [i,a] of plan.entries()){
      const j=(i+1)%plan.length,b=plan[j],c=edge[j],d=edge[i];
      panels.triangle(at(center,surface),at(a,surface),at(b,surface),color);
      panels.quad(at(a,rim),at(d,rim),at(c,rim),at(b,rim),'#c1b9a8');
      panels.quad(at(d,terrain-.001),at(c,terrain-.001),at(c,rim),at(d,rim),'#aca693');
      panels.quad(at(b,surface),at(a,surface),at(a,rim),at(b,rim),'#a6b6ac');
    }
  }
  basin(pool,waterY,waterY+.06*.06,.013,'#9fbec0');
  const center=[-84.94824,-36.55573],radius=.0734;
  const spa:Point[]=Array.from({length:20},(_,i)=>{
    const a=i*Math.PI/10;
    return [center[0]+radius*Math.cos(a),center[1]+radius*Math.sin(a)];
  });
  basin(spa,waterY+(3.995-3.47)*.06,waterY+(4.145-3.47)*.06,.015,'#b2cac1');

  // The court garage's square roof pavilion is OSM building part 1090573222.
  // Its full eave has support on the existing tennis deck, outside either court.
  const x=-83.55644,z=-37.29480,deck=.950;
  const eave=deck+(22.835-19.14)*.06,peak=deck+(25.204-19.14)*.06;
  const corner=(u:number,v:number,y:number):FacadePoint=>[
    x+.06*(.989*u+.148*v),y,z+.06*(-.148*u+.989*v)];
  const w=5.746/2,d=5.680/2;
  const ends=[[-w,-d],[w,-d],[w,d],[-w,d]];
  for(const [i,[a,b]] of ends.entries()){
    const [c,f]=ends[(i+1)%ends.length];
    panels.triangle(corner(c,f,eave),corner(a,b,eave),[x,peak,z],'#8e998a');
    panels.quad(corner(a,b,eave),corner(c,f,eave),corner(c,f,deck),corner(a,b,deck),'#d3c5b9');
  }
  const mesh=panels.mesh(material);
  mesh.name='Marina Apartments courtyard water and court pavilion';
  mesh.castShadow=mesh.receiveShadow=true;
  return mesh;
}
