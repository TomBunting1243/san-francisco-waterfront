import * as THREE from 'three';
import {sfMap} from './sf-map.ts';

const units=.06;
const stageHeight=.060;
const artworkHeight=25*.3048*units;
const outerRadius=2.4*units;
const up=new THREE.Vector3(0,1,0);

/** The two C60 shells share one paintable static mesh and the city's night ink. */
export function exploratoriumBuckyball(){
  const phi=(1+Math.sqrt(5))/2;
  const ico:THREE.Vector3[]=[];
  for(const a of [-1,1])for(const b of [-phi,phi]){
    ico.push(new THREE.Vector3(0,a,b),new THREE.Vector3(b,0,a),new THREE.Vector3(a,b,0));
  }
  const attached=(a:number,b:number)=>ico[a].distanceToSquared(ico[b])<4.001;
  const face=[0,...ico.map((_,i)=>i).filter(i=>i!==0&&attached(0,i)).slice(0,1)];
  face.push(ico.findIndex((_,i)=>!face.includes(i)&&face.every(j=>attached(i,j))));
  const normal=face.reduce((sum,i)=>sum.add(ico[i]),new THREE.Vector3()).normalize();
  const orientation=new THREE.Quaternion().setFromUnitVectors(normal,up);
  const vertices=ico.flatMap((a,i)=>ico.flatMap((b,j)=>i!==j&&attached(i,j)?[
    {i,j,point:a.clone().lerp(b,1/3).normalize().applyQuaternion(orientation)},
  ]:[]));
  const centerY=artworkHeight-outerRadius*Math.max(...vertices.map(v=>v.point.y));
  const edgeY=Math.min(...vertices.map(v=>v.point.y));

  const positions:number[]=[],colors:number[]=[],signLight:number[]=[],indices:number[]=[];
  const frame=new THREE.Color('#8c8479'),inner=new THREE.Color('#aca1a4');
  const support=new THREE.Color('#777269'),rail=new THREE.Color('#565752');
  const warm=[224,71,23],cool=[62,129,212],dark=[0,0,0];

  function bar(a:THREE.Vector3,b:THREE.Vector3,width:number,depth:number,direction:THREE.Vector3,color:THREE.Color,light=dark){
    const axis=b.clone().sub(a).normalize();
    const radial=direction.clone().addScaledVector(axis,-direction.dot(axis)).normalize();
    const across=radial.clone().cross(axis).multiplyScalar(width/2);
    radial.multiplyScalar(depth/2);
    const corners=[radial.clone().sub(across),radial.clone().add(across),
      radial.clone().negate().add(across),radial.clone().negate().sub(across)];
    const ends=[...corners.map(v=>v.clone().add(a)),...corners.map(v=>v.clone().add(b))];
    const faces=[[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0],[0,1,2,3],[4,7,6,5]];
    for(let side=0;side<faces.length;side++){
      const start=positions.length/3;
      for(const i of faces[side]){
        positions.push(...ends[i].toArray());colors.push(color.r,color.g,color.b);
        signLight.push(...(side===0?light:dark));
      }
      indices.push(start,start+1,start+2,start,start+2,start+3);
    }
  }
  function onShell(v:THREE.Vector3,radius:number){
    return v.clone().multiplyScalar(radius).addScaledVector(up,centerY);
  }
  for(const [scale,width,color,light] of [[1,.0065,frame,warm],[.51,.0040,inner,cool]] as const){
    const radius=outerRadius*scale;
    for(const [n,a] of vertices.entries())for(const b of vertices.slice(n+1)){
      if(a.i===b.j&&a.j===b.i||a.i===b.i&&attached(a.j,b.j)){
        const inward=a.point.clone().add(b.point).negate();
        bar(onShell(a.point,radius),onShell(b.point,radius),width,width,inward,color,light);
      }
    }
  }

  const skirt=vertices.filter(v=>v.point.y<edgeY+1e-6)
    .sort((a,b)=>Math.atan2(a.point.z,a.point.x)-Math.atan2(b.point.z,b.point.x));
  for(const [index,{point}] of skirt.entries())if(index%2===0){
    const top=onShell(point,outerRadius);
    const foot=new THREE.Vector3(top.x,0,top.z).setLength(.131);
    const base=foot.clone().addScaledVector(up,.006);
    bar(foot,base,.032,.029,new THREE.Vector3(1,0,0),support);
    bar(base,top,.026,.020,new THREE.Vector3(-foot.z,0,foot.x),support);
  }
  const ringRadius=.158,segments=24;
  const ring=Array.from({length:segments},(_,i)=>{
    const angle=i*2*Math.PI/segments;
    return new THREE.Vector3(ringRadius*Math.cos(angle),0,ringRadius*Math.sin(angle));
  });
  for(const [i,point] of ring.entries()){
    const next=ring[(i+1)%segments];
    for(const y of [.004,.061]){
      bar(point.clone().addScaledVector(up,y),next.clone().addScaledVector(up,y),.005,.004,up,rail);
    }
    if(i%2===0)bar(point,point.clone().addScaledVector(up,.062),.0035,.0035,new THREE.Vector3(1,0,0),rail);
  }

  const geometry=new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setAttribute('signLight',new THREE.Uint8BufferAttribute(signLight,3,true));
  geometry.computeVertexNormals();
  geometry.userData.paintVertices=true;
  const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8}));
  mesh.name='Exploratorium Buckyball';
  const [x,z]=sfMap.art.find(art=>art.name==='Buckyball')!.p;
  mesh.position.set(x,stageHeight,z);
  mesh.castShadow=mesh.receiveShadow=true;
  return mesh;
}
