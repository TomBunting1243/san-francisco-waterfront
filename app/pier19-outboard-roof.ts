import * as THREE from 'three';
import surfaces from './pier19-outboard-surfaces.json' with {type:'json'};

type Factory=(g:THREE.BufferGeometry,color:string,x:number,y:number,z:number)=>THREE.Mesh;

// Survey strips and the complementary cap are a pair on the joined pier footprint.
export function addPier19OutboardRoof(shell:THREE.BufferGeometry,height:number,base:number,color:string,mesh:Factory){
  const p=shell.getAttribute('position'),keep:number[]=[];
  for(let i=0;i<p.count;i+=3){
    if([i,i+1,i+2].some(k=>Math.abs(p.getY(k)-height)>1e-5))keep.push(i,i+1,i+2);
  }
  shell.setIndex(keep);shell.clearGroups();
  mesh(shell,color,0,base,0);
  for(const surface of surfaces){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(surface.vertices,3));
    g.computeVertexNormals();
    mesh(g,surface.color||color,0,0,0);
  }
}
