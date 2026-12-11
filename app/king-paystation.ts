import * as THREE from 'three';
import {FacadePanels,type FacadePoint} from './facade-panels.ts';

// SFMTA 524-01004. Manufacturer dimensions in metres; fitted controls face
// inland. The registered municipal point already falls on the level sidewalk.
export function createKingPaystation(){
  const panels=new FacadePanels();
  const width=.315,depth=.349,height=1.359;
  const point=(across:number,up:number,out:number):FacadePoint=>[
    -96.411740+.06*(-.152*across+.98838*out),
    .045+.06*up,
    -51.271806+.06*(-.98838*across-.152*out),
  ];
  const left=-width/2,right=width/2,front=depth/2,back=-front;
  function face(l:number,r:number,b:number,t:number,z:number,tint:string){
    panels.quad(point(l,b,z),point(r,b,z),point(r,t,z),point(l,t,z),tint);
  }
  face(left,right,0,height,front,'#454b48');
  face(right,left,0,height,back,'#535a56');
  for(const [x,a,b] of [[left,back,front],[right,front,back]]){
    panels.quad(point(x,0,a),point(x,0,b),point(x,height,b),point(x,height,a),'#4e5551');
  }
  panels.quad(point(left,height,front),point(right,height,front),
    point(right,height,back),point(left,height,back),'#747972');
  face(-.145,.145,.86,1.30,front+.001,'#b9c0b6');
  face(-.115,-.008,1.11,1.24,front+.002,'#627a7d');
  face(.015,.115,1.04,1.24,front+.002,'#535c58');
  face(-.112,.105,.92,1.01,front+.002,'#353e3a');
  face(.12,-.12,.97,1.25,back-.001,'#d4d8cc');
  face(.12,-.12,1.02,1.08,back-.002,'#91a975');
  const mesh=panels.mesh(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85}));
  mesh.name='King Street parking paystation';
  return mesh;
}
