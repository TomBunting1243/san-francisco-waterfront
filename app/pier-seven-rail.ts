import * as THREE from 'three';
import {harborDatum} from './water-surface.ts';

// B23 returns above the timber deck, both long sides and the widened bay.
export const pierSevenRailTop=harborDatum.pierDeck+1.08*.06;

// Cast pickets below the midrail, with an open diamond frieze directly above.
// Make a single indexed panel strip for each straight section of the mapped rim.
export function pierSevenInfill(width:number,panels:number){
  const positions:number[]=[],indices:number[]=[];
  const panelWidth=width/panels;
  const gaps=Math.max(2,2*Math.round(panelWidth/.020));
  const pitch=panelWidth/gaps,mid=pierSevenRailTop-.010;
  const base=harborDatum.pierDeck+.005;
  const lastTip=[-1,-1];
  for(let panel=0;panel<panels;panel++){
    const left=panelWidth*panel-width/2;
    for(let j=1;j<gaps;j++){
      const x=left+j*pitch,first=positions.length/3;
      // The toe rail and midrail cap both ends of the three-sided bars.
      for(const y of [base,mid])
        positions.push(x-.00065,y,-.0005,x+.00065,y,-.0005,x,y,.00065);
      for(let k=0;k<3;k++){
        const a=first+k,b=first+(k+1)%3;
        indices.push(a,a+3,b,b,a+3,b+3);
      }
    }
    for(let j=1;j<gaps;j+=2){
      const x=left+j*pitch,y=(mid+pierSevenRailTop-.0028)/2;
      const ry=(pierSevenRailTop-.0028-mid)/2;
      // An open lozenge on each face of the panel, with no alpha sorting.
      for(const face of [-1,1]){
        const side=face<0?0:1,z=face*.00045;
        // Adjacent diamonds meet at the outer tip on this face. Preserve any
        // actual Float32 difference at a panel seam and keep both face normals.
        let leftTip=lastTip[side];
        if(leftTip<0||Math.fround(positions[leftTip*3])!==Math.fround(x-pitch)){
          leftTip=positions.length/3;positions.push(x-pitch,y,z);
        }
        const start=positions.length/3;
        positions.push(x,y-ry,z,x+pitch,y,z,x,y+ry,z);
        lastTip[side]=start+1;
        const outer=[leftTip,start,start+1,start+2];
        const inner=positions.length/3,inset=.0008;
        positions.push(x-pitch+inset,y,z,x,y-ry+inset,z,x+pitch-inset,y,z,x,y+ry-inset,z);
        for(let k=0;k<4;k++){
          const next=(k+1)%4,a=outer[k],b=outer[next];
          if(face>0)indices.push(a,b,inner+next,a,inner+next,inner+k);
          else indices.push(a,inner+next,b,a,inner+k,inner+next);
        }
      }
    }
  }
  const geometry=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();return geometry;
}
