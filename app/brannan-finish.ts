import * as THREE from 'three';
import finish from '../public/data/brannan-finish.json' with {type:'json'};

// Local datum at the two street crossings. The footprint retains the existing
// rail/pile alignment. SM-303 gives a variable slab and 4–7 in topping.
export const brannanSoffitDepth=(4+16)*.0254*.06;
export function brannanRimHeight(x:number,z:number){
  let best=Infinity,height=0;
  for(const [a,b] of finish.rim){
    const [ax,ay,az]=finish.vertices[a],[bx,by,bz]=finish.vertices[b];
    const dx=bx-ax,dz=bz-az;
    const t=THREE.MathUtils.clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1);
    const d=(ax+t*dx-x)**2+(az+t*dz-z)**2;
    if(d<best){best=d;height=ay+t*(by-ay);}
  }
  return height;
}

export function addBrannanFinish(parent:THREE.Group){
  function surface(indices:number[],color:string,name:string,offset=0,adjust:Record<number,number>={}){
    const positions:number[]=[];
    for(const i of indices){
      const [x,y,z]=finish.vertices[i];
      positions.push(x,y-offset-(adjust[i]??0),z);
    }
    return add(positions,color,name);
  }
  function add(positions:number[],color:string,name:string){
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.computeVertexNormals();
    const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color,roughness:.86}));
    mesh.name=name;mesh.receiveShadow=mesh.castShadow=true;parent.add(mesh);return mesh;
  }
  const asphalt=surface(finish.asphalt,'#899692','Brannan street ties');
  const exposure=new Uint8Array(finish.asphalt.length).fill(1);
  asphalt.geometry.setAttribute('roadExposure',new THREE.Uint8BufferAttribute(exposure,1));
  surface(finish.layers.paving,'#cac6b3','Brannan promenade');
  surface(finish.layers.plaza,'#cac6b3','Brannan plaza');
  surface(finish.layers.rise,'#cbbfa9','Brannan plaza rise');
  surface(finish.layers.grass,'#89a66c','Brannan Green');
  surface([...finish.structure].reverse(),'#a69f91','Wharf soffit',brannanSoffitDepth,finish.soffitAdjust);
  const curbFace:number[]=[];
  for(const [a,b] of finish.curbFace){
    const [x,y,z]=finish.vertices[a],[u,v,w]=finish.vertices[b];
    const foot=finish.curbBottom as Record<number,number>;
    curbFace.push(x,y,z,u,foot[b],w,u,v,w,x,y,z,x,foot[a],z,u,foot[b],w);
  }
  add(curbFace,'#b9b29d','Brannan curb return');
  // Only the exposed perimeter is faced. Interior triangle edges are not joints.
  for(const [top,bottom,color] of [[0,4*.0254*.06,'#cac6b3'],[4*.0254*.06,brannanSoffitDepth,'#aca596']] as const){
    const positions:number[]=[];
    for(const [a,b] of finish.rim){
      const [x,y,z]=finish.vertices[a],[u,v,w]=finish.vertices[b];
      positions.push(x,y-top,z,u,v-bottom,w,u,v-top,w,x,y-top,z,x,y-bottom,z,u,v-bottom,w);
    }
    add(positions,color,'Brannan deck edge');
  }
}

export function brannanPavementRemainder(kind:string,i:number){
  const cuts=finish.cuts as Record<string,Record<number,number[][][][]>>;
  return cuts[kind]?.[i];
}
