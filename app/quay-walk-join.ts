import * as THREE from 'three';
import {bayReliefBankHeight} from './bay-relief.ts';
import {northWaterfrontGrade} from './north-quay-grade.ts';

// The detailed SFMTA quay pavement ends at x=96. The adjoining regional
// surface is about two metres lower. Carry the mapped bay-side footway
// (OSM 659132373) down to that surface over the next 42 metres.
export function quayWalkJoin(){
  const xyz:number[]=[];
  const section=(x:number)=>{
    const middle=-6.01026-(x-96)*.3711,outer=middle+.079,inner=middle-.079;
    const blend=THREE.MathUtils.clamp((x-96)/2.5,0,1);
    return [inner,outer].map(z=>{
      const base=bayReliefBankHeight(x,z)-.003;
      const top=THREE.MathUtils.lerp(northWaterfrontGrade(96),base,blend);
      return {top:[x,top,z],bottom:[x,base-.002,z]};
    });
  };
  const quad=(a:number[],b:number[],c:number[],d:number[])=>xyz.push(...a,...b,...c,...c,...b,...d);
  let previous=section(96);
  for(let i=1;i<=50;i++){
    const next=section(96+i*.05);
    quad(previous[0].top,previous[1].top,next[0].top,next[1].top);
    quad(previous[1].top,previous[1].bottom,next[1].top,next[1].bottom);
    quad(previous[0].bottom,previous[0].top,next[0].bottom,next[0].top);
    previous=next;
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geometry.computeVertexNormals();
  return geometry;
}
