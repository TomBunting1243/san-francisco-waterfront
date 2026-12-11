import * as THREE from 'three';
import {setPackedNormals} from './packed-normals.ts';

// City and County of San Francisco, 2024 8 cm imagery, z20/167803/405278.
// Local pixel origin (17,205), u toward the northeast, v southeast. A
// pixel advances by (1,-1)/sqrt(2) or (1,1)/sqrt(2) in the original tile.
// The two partial stripes and broken edge stop where people obscure the paint.
const strips=[
  // u0, u1, v0, v1. Do not extend into the island, rails or plaza.
  [0,114,0,4], [54,110,21,25], [5,14,26,29],
  [0,113,48,56], [0,112,75,83], [0,55,101,104], [69,79,100,104],
  [0,4,4,12], [0,4,21,37], [0,4,56,68], [0,4,83,101],
  [110,114,4,10], [110,113,21,32], [110,113,56,64],
];

export function createSecondKingCrossing(){
  const positions:number[]=[],indices:number[]=[];
  for(const [a,b,c,d] of strips){
    const first=positions.length/3;
    for(const [u,v] of [[a,c],[a,d],[b,d],[b,c]]){
      // Local linearization of the waterfront survey projection over 7 m.
      // Stay on street polygon 8. The shared road material supplies depth bias.
      positions.push(-97.306377+.000535965*u-.00349899*v,.031,-44.754671+.00349888*u+.00053522*v);
    }
    indices.push(first,first+1,first+2,first,first+2,first+3);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  setPackedNormals(geometry);
  geometry.userData.roadPaint='SoMa approaches';
  const paint=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:'#ded9c7'}));
  paint.userData.roadExposure=1;
  paint.name='Second and King · ballpark crossing';
  return paint;
}
