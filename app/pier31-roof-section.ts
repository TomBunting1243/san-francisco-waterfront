// USGS CA_SanFrancisco_1_B23: repeated class-1 roof returns between
// monitors. Scene y is relative to the accepted north loading apron at .04.
import {Earcut} from 'three/src/extras/Earcut.js';
type Ink=readonly [number,number,number];
type P=[number,number];
type Surface={
  vertex(x:number,y:number,z:number,color:Ink):number;
  triangle(a:number,b:number,c:number):void;
  quad(a:number,b:number,c:number,d:number):void;
};
export const pier31Eave=.04+.06*8.60;
export const pier31SideParapet=.04+.06*9.06;
const ridge=.04+.06*9.24;
const parapetInk:Ink=[126,124,113];
const mix=(a:P,b:P,t:number):P=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];

// Split the one municipal roof ring into the shed and two flat adjoining
// polygons. The street-side cut follows the actual oblique bulkhead join.
export function addPier31RoofSection(surface:Surface,points:number[],top:number,ink:Ink){
  const corner=(i:number):P=>[points[i*2],points[i*2+1]];
  const origin=corner(10),north=corner(9),south=corner(0),baySouth=corner(11);
  const dx=north[0]-origin[0],dz=north[1]-origin[1],length=Math.hypot(dx,dz);
  const station=(p:P)=>((p[0]-origin[0])*dx+(p[1]-origin[1])*dz)/length;
  // Extend the two surveyed long edges to meet the bulkhead (edge 7–6).
  function intersection(a:P,b:P,c:P,d:P){
    const ux=b[0]-a[0],uz=b[1]-a[1],vx=d[0]-c[0],vz=d[1]-c[1];
    return mix(a,b,((c[0]-a[0])*vz-(c[1]-a[1])*vx)/(ux*vz-uz*vx));
  }
  const heelN=intersection(origin,north,corner(7),corner(6));
  const heelS=intersection(baySouth,south,corner(7),corner(6));
  function flat(ring:P[]){
    const indices=Earcut.triangulate(ring.flat(),[]);
    const ids=ring.map(p=>surface.vertex(p[0],top,p[1],ink));
    for(let i=0;i<indices.length;i+=3)surface.triangle(ids[indices[i+2]],ids[indices[i+1]],ids[indices[i]]);
  }
  flat([north,corner(8),corner(7),heelN]);
  flat([south,...[1,2,3,4,5,6].map(corner),heelS]);
  const stations=[0,station(south),length];
  const rows=stations.map(s=>[mix(origin,north,s/length),mix(baySouth,south,(s-station(baySouth))/(station(south)-station(baySouth)))]);
  rows[0][1]=baySouth;rows.push([heelN,heelS]);
  const fractions=[0,.008,.008,.53,.992,.992,1]; // ~0.28 m parapet/coping; ridge over centre aisle.
  const put=(p:P,y:number,tone:Ink)=>surface.vertex(p[0],y,p[1],tone);
  for(let i=0;i<rows.length-1;i++){
    const northLip=i<2?pier31SideParapet:top,southLip=i===0?pier31SideParapet:top;
    const heights=[northLip,northLip,pier31Eave,ridge,pier31Eave,southLip,southLip];
    const row=(j:number,k:number)=>mix(rows[j][0],rows[j][1],fractions[k]);
    for(let k=0;k<fractions.length-1;k++){
      const c=k===2||k===3?ink:parapetInk;
      surface.quad(put(row(i,k),heights[k],c),put(row(i+1,k),heights[k],c),
        put(row(i+1,k+1),heights[k+1],c),put(row(i,k+1),heights[k+1],c));
      if(i===2&&fractions[k]!==fractions[k+1]&&(heights[k]!==top||heights[k+1]!==top)){
        const j=i+1;
        const a=put(row(j,k),heights[k],parapetInk),b=put(row(j,k+1),heights[k+1],parapetInk);
        const c=put(row(j,k+1),top,parapetInk),d=put(row(j,k),top,parapetInk);
        surface.quad(d,c,b,a);
      }
    }
    if(i<2){
      // Close the short return at the step where an outer wall meets the adjoining flat roof.
      const side=i===0?6:0,inside=i===0?5:1,p=row(i+1,side),q=row(i+1,inside);
      const a=put(p,pier31SideParapet,parapetInk),b=put(p,top,parapetInk);
      const c=put(q,top,parapetInk),d=put(q,pier31SideParapet,parapetInk);
      if(side===0)surface.quad(a,b,c,d);else surface.quad(d,c,b,a);
    }
  }
}
