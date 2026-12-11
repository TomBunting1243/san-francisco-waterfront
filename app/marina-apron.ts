import type * as THREE from 'three';
import {FacadePanels,type FacadePoint} from './facade-panels.ts';

export type Plan=[number,number];
export const point=([u,v]:Plan,y:number):FacadePoint=>[
  -85.919636+.06*(.80595*u-.59199*v),y,-31.547404+.06*(.59199*u+.80595*v)];

// Local metres on the 2 Townsend axis. B23 class 2 near u=0 rises from
// ~3.42 at v=16 to ~3.66 at v=8. Use the sidewalk as the scene datum.
// Blend only the ends of this patch into the lower existing city relief.
const sidewalk=.045,road=.031,relief=-.041;
export function landing(u:number){
  return .057-(.057-relief)*Math.max(0,Math.min(1,(Math.abs(u)-12)/8));
}

export function createMarinaApron(material:THREE.MeshStandardMaterial){
  const p=new FacadePanels();
  // survey-blocks.json streets.sidewalk[33][0], vertices 2–3 and the
  // street edge of streets.curb[49][0], vertices 31–30,
  // projected into this frame. A narrow underlap avoids subpixel splits
  // at the long unsplit triangles. Leave both existing top faces intact.
  const behind=(u:number)=>11.18388+(u+53.02525)*6.40443/105.64176;
  const curb=(u:number)=>16.32426+(u+50.67641)*6.79824/107.35792;
  function row(u:number){
    const a=Math.abs(u),level=landing(u);
    const at=(v:number,y:number)=>point([u,v],y);
    const hinge=Math.min(8.65,14.5-a),rear=Math.min(3,10-a);
    return [
      at(curb(u)+.017,road-.0005),at(curb(u),.049),at(curb(u)-.015,.0483),
      at(behind(u)+.015,sidewalk-.0007),at(behind(u),sidewalk),
      at(hinge,level),at(hinge-.16,level),at(rear,level),at(rear-1.3,relief),
    ];
  }
  // The 2013 city ortho shows flanking lawns. The diagonal paving limits
  // under the trees and the far transitions are illustrative.
  const stations=[-20,-16,-12,-9,-6,-5.8,-2,2,5.8,6,9,12,16,20];
  for(let i=1;i<stations.length;i++){
    const l=stations[i-1],r=stations[i],a=row(l),b=row(r);
    function strip(j:number,c:string){p.quad(a[j],b[j],b[j+1],a[j+1],c);}
    strip(0,'#aba792');strip(1,'#aba792');
    strip(3,'#bfb5a1');
    const mid=Math.abs((l+r)/2);
    strip(4,mid>9?'#85906b':mid>5.8?'#b9ac9b':'#c6baaa');
    strip(5,'#ad9788');
    strip(6,mid<2?'#beaa9b':'#b29e91');
    // The rear edge lies inside the solid wings. Carry the center through
    // the opening and descend to the existing court under the roof.
    if(mid===0){
      const backL=point([l,-12],relief),backR=point([r,-12],relief);
      p.quad(a[7],b[7],backR,backL,'#aa9789');
    }else strip(7,'#a49182');
  }
  for(const side of [-1,1]){
    const a=row(side*20),toe=point([side*20,behind(side*20)],relief);
    if(side>0)p.triangle(a[5],a[4],toe,'#788564');
    else p.triangle(toe,a[4],a[5],'#788564');
  }
  const mesh=p.mesh(material);
  mesh.name='Building 4 entrance paving and Embarcadero curb';
  mesh.receiveShadow=true;
  return mesh;
}
