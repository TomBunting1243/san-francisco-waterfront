import {Color} from 'three';
import type {FacadePanels,FacadePoint} from './facade-panels.ts';

type Point=(uv:[number,number],metres:number)=>FacadePoint;
// 2024 ortho, seven pixels/m. The last bowl is partly under the east screen.
// Heights are sparse 2023 vegetation returns; the last uses its neighbor.
export const foundryBowls=[
  [-531.5,414.5,.96,1.42],[-525,435.5,.90,1.32],[-440.5,447.5,.94,1.07],
  [-415,440,.91,1.07],[-430,464,.93,1.07],[-387.5,439,.87,1.07],
] as const;
const sides=12;
const profile=[[.33,.019,0],[.33,.135,0],[.93,.342,1],[1,.420,2],[.96,.455,3],[.57,.449,2],[.56,.377,4]];
const bowlPigments=['#545853','#6c706b','#a7aaa1','#babbb0','#7b8073','#524f40'].map(c=>new Color(c));
const foliage=['#68784b','#869556','#526746','#9ba768','#778c53'].map(c=>new Color(c));
export function addFoundryTerrace(f:FacadePanels,point:Point){
  function vertex(u:number,v:number,h:number,color:Color){
    const index=f.positions.length/3;
    f.positions.push(...point([u,v],h));f.colors.push(color.r,color.g,color.b);
    return index;
  }
  foundryBowls.forEach(([u,v,radius,height],bowl)=>{
    // The recessed foot supports the flared shell and the broad sitting rim.
    const start=f.positions.length/3;
    profile.forEach(([r,h,pigment],k)=>{
      for(let j=0;j<sides;j++){
        const a=j*2*Math.PI/sides;
        vertex(u+7*r*radius*Math.cos(a),v+7*r*radius*Math.sin(a),h,bowlPigments[pigment]);
        if(!k)continue;
        const lo=start+(k-1)*sides+j,next=start+(k-1)*sides+(j+1)%sides;
        f.indices.push(lo,lo+sides,next+sides,lo,next+sides,next);
      }
    });
    const soil=vertex(u,v,.367,bowlPigments[5]),inner=start+(profile.length-1)*sides;
    for(let j=0;j<sides;j++)f.indices.push(inner+j,soil,inner+(j+1)%sides);
    // Folded blades have a dark face and a lighter face. Slightly pitched tips
    // show the direction of growth along the silhouette, even at seat height.
    for(let j=0;j<17;j++){
      const a=j*2.39996+bowl*.83,spread=Math.sqrt((j+.5)/17),dx=Math.cos(a),dz=Math.sin(a);
      const root=.34*spread,reach=root+(.14+.13*spread)*radius,half=.038+.018*(j%3);
      const crest=.37+(height-.37)*(1-.53*spread*spread)*(1-.08*((j+bowl)%3));
      const x=u+7*root*dx,z=v+7*root*dz;
      const l=vertex(x-7*half*dz,z+7*half*dx,.376,foliage[(j+2)%5]);
      const r=vertex(x+7*half*dz,z-7*half*dx,.376,foliage[j%5]);
      const fold=vertex(x+7*.065*dx,z+7*.065*dz,(.38+crest)*.52,foliage[(j+1)%5]);
      const tip=vertex(u+7*reach*dx,v+7*reach*dz,crest,foliage[(j+3)%5]);
      f.indices.push(fold,l,tip,r,fold,tip,l,r,tip);
    }
  });
}
