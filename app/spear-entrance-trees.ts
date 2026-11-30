import type * as THREE from 'three';
import survey from '../public/data/spear-entrance-trees.json' with {type:'json'};
import {waterfrontTree,waterfrontSeasonMonth} from './waterfront-trees.ts';
import {setPackedNormals} from './packed-normals.ts';

export const spearEntranceTrees=survey;
type Site=typeof survey[number];
type Factory=Parameters<typeof waterfrontTree>[0];
const metres=.06,cos=.988686,sin=.150004;

// The two curb rows share the waterfront tree draw and its seasonal foliage.
// USGS 2023 road-facing cross sections provide upper heights and outward
// canopy reaches. The overlapping crowns do not identify individual limbs.
function fitTree(parts:THREE.Mesh[],site:Site,ash:boolean){
  const h=site.height*metres,dir=ash?1:-1;
  const extent=[0,0,0];
  let top=0;
  for(const part of parts){
    const p=part.geometry.getAttribute('position');
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),along=cos*x-sin*z,inside=dir*(sin*x+cos*z);
      extent[0]=Math.max(extent[0],Math.abs(along));extent[1]=Math.max(extent[1],inside);extent[2]=Math.max(extent[2],-inside);
      top=Math.max(top,p.getY(i));
    }
  }
  // Constrain building-facing boughs independently of the road-facing
  // canopy. Rubio's photographs show a low fork below high windows.
  const alongScale=metres*Math.min(ash?5.25:3.9,site.height*(ash?.31:.48))/extent[0];
  const wallScale=metres*(ash?3.1:2.4)/extent[1],roadScale=metres*site.roadReach/extent[2];
  const fork=h*(ash?.40:.32),forkFit=metres*(ash?3.1:2.1);
  const breast=1.40*metres*fork/forkFit;
  for(const part of parts){
    const p=part.geometry.getAttribute('position');
    const leaves=!ash&&part.userData.plantCrown?part.geometry.getAttribute('color'):undefined;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const weight=Math.max(0,Math.min(1,(y-breast)/(fork-breast)));
      const s=(cos*x-sin*z)*(1+weight*(alongScale-1));
      const d=(sin*x+cos*z)*(1+weight*((dir*(sin*x+cos*z)>0?wallScale:roadScale)-1));
      const fitted=y<fork?y*forkFit/fork:forkFit+(h-forkFit)*(y-fork)/(top-fork);
      p.setXYZ(i,cos*s+sin*d,Math.max(0,fitted),-sin*s+cos*d);
      if(leaves)leaves.setXYZ(i,leaves.getX(i)*.77,leaves.getY(i)*.88,leaves.getZ(i)*.82);
    }
    p.needsUpdate=true;setPackedNormals(part.geometry);
    part.geometry.computeBoundingBox();
    part.userData.spearTreeId=site.id;
  }
}

export function addSpearEntranceTrees(mesh:Factory,month=waterfrontSeasonMonth){
  return spearEntranceTrees.map(site=>{
    const {id,x,z,dbh,height}=site,ash=id>=192176;
    // Spear's flush grate and cutout rims sit at .045. Their exposed soil
    // meets the stems slightly lower, at the two surveyed-walk mesh insets.
    const grade=ash?.0435:.0438,fork=ash?3.1:2.1;
    const baseRadius=dbh*.0254*metres*.5/(1-.28*(4.5*.3048)/fork);
    const parts:THREE.Mesh[]=[];
    waterfrontTree((g,c,px,py,pz)=>{
      const part=mesh(g,c,px,py,pz);parts.push(part);return part;
    },x,grade,z,id,height*metres,ash?'Fraxinus americana':"Ficus microcarpa nitida 'Green Gem'",month,baseRadius,true);
    fitTree(parts,site,ash);
    return {id,x,y:grade,z};
  });
}
