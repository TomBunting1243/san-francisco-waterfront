import * as THREE from 'three';
import survey from '../public/data/ferry-tree-walks.json' with {type:'json'};

// SF Public Works 401/403 The Embarcadero, September 2026 inventory. The
// 2024 orthophoto places these two rows on the Ferry side of the bikeway.
// Fit the six-foot cutouts behind SFMTA curb backs 3801397 and 3801398.
export const ferryTreeSites=new Map(survey.sites.map(([id,siteId,x,z])=>[id,{siteId,x,z}]));
/** Finished Y of the two sidewalk panels. Interpolate the same diagonal as Tile.quad. */
export function ferryTreeWalkHeight(x:number,z:number):number|undefined{
  for(const {strips} of survey.panels){
    if(x<strips[0][0][0]||x>strips[strips.length-1][0][0])continue;
    const i=strips.findIndex((s,j)=>j>0&&x<=s[0][0]);
    const a=strips[i-1],b=strips[i],t=(x-a[0][0])/(b[0][0]-a[0][0]);
    for(let j=1;j<a.length;j++){
      const low=a[j-1],high=a[j],otherLow=b[j-1],otherHigh=b[j];
      const lowZ=low[2]+t*(otherLow[2]-low[2]),highZ=high[2]+t*(otherHigh[2]-high[2]);
      if(z<lowZ||z>highZ)continue;
      const diagonal=low[2]+t*(otherHigh[2]-low[2]);
      const diagonalY=low[1]+t*(otherHigh[1]-low[1]);
      return diagonalY+(z-diagonal)*(z>diagonal?(high[1]-low[1])/(high[2]-low[2]):
        (otherHigh[1]-otherLow[1])/(otherHigh[2]-otherLow[2]));
    }
  }
}

type Vertex=[number,number,number];
type Tile={vertices:(p:Vertex[],c:string)=>number;indices:number[];quad:(a:Vertex,b:Vertex,c:Vertex,d:Vertex,color:string)=>void};
// Remove each panel from its original ROW polygon at the existing seam
// with the Ferry forecourt. Retain every other edge and interior ring.
export function trimFerryTreeWalk(street:number,plan:number[][][]){
  const panel=survey.panels.find(p=>p.street===street);
  if(!panel)return plan;
  const [outer,...holes]=plan,start=street===110?-11.572:1.181,end=street===110?-1.536:11.570;
  const cut=outer.findIndex((v,i)=>{
    const next=outer[(i+1)%outer.length];
    return (v[0]===start&&next[0]===end)||(v[0]===end&&next[0]===start);
  });
  if(cut<0)return plan;
  const sections=panel.strips,flat=([x,,z]:number[])=>[x,z];
  const detour=[flat(sections[0][3]),...sections.map(s=>flat(s[0])),flat(sections[sections.length-1][3])];
  if(outer[cut][0]===end)detour.reverse();
  return [[...outer.slice(0,cut+1),...detour,...outer.slice(cut+1)],...holes];
}

// Public Works IDs 195477–82 and 135616–22 record six-foot cutouts.
// Keep the registered square plan. Inset the finish into the flat curb
// strip so the rooted soil and the concrete share a single grade.
export const ferryWellWidth=6*.3048*.06;
const half=ferryWellWidth/2;
const wells=[...ferryTreeSites.values()].sort((a,b)=>a.x-b.x);
function curbStrip(tile:Tile,a:Vertex[],b:Vertex[]){
  const left=a[0][0],right=b[0][0];
  const edge=(x:number,j:number):Vertex=>{
    const t=(x-left)/(right-left),p=a[j],q=b[j];
    return [x,p[1]+t*(q[1]-p[1]),p[2]+t*(q[2]-p[2])];
  };
  const slab=(l:number,r:number)=>{
    if(r>l)tile.quad(edge(l,0),edge(l,1),edge(r,1),edge(r,0),'#c4bdac');
  };
  // Several panel seams pass through a trunk axis. Clip each half
  // independently, keeping the slant of the surveyed back of curb.
  let cursor=left;
  for(const {x,z} of wells){
    const l=Math.max(left,x-half),r=Math.min(right,x+half);
    if(r<=l)continue;
    slab(cursor,l);
    const y=a[0][1];
    tile.quad(edge(l,0),[l,y,z-half],[r,y,z-half],edge(r,0),'#c4bdac');
    tile.quad([l,y,z+half],edge(l,1),edge(r,1),[r,y,z+half],'#c4bdac');
    cursor=r;
  }
  slab(cursor,right);
}

// The inventory records the width, not the mulch pattern. Break up the
// earth wash around a darker root collar without adding a raised cover.
export function ferryWellSurface(site:number){
  const vertices:number[]=[],colors:number[]=[];
  let state=site;
  const grain=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)-.5;
  type Sample={x:number;z:number;tone:THREE.Color};
  const vertex=({x,z,tone}:Sample)=>{vertices.push(x,0,z);colors.push(tone.r,tone.g,tone.b);};
  // Follow a root-darkened center out to the square rim. Shared vertex
  // colors grade into the next stroke, with no overlay or diagonal seam.
  const n=16,phase=grain()*Math.PI*2;
  const center={x:0,z:0,tone:new THREE.Color('#3f392f')};
  let inner=Array<Sample>(n).fill(center);
  const washes=['#4e4436','#69563e','#887356','#998563','#847355','#645b47','#ad9d80'];
  const radii=[.065,.13,.219,.3,.391,.478,.5];
  for(const [j,r] of radii.entries()){
    const ring=Array.from({length:n},(_,i)=>{
      const a=2*Math.PI*i/n,dx=Math.cos(a),dz=Math.sin(a);
      const toEdge=1/Math.max(Math.abs(dx),Math.abs(dz)),t=j<3?0:j===3?.4:1;
      const distance=(r+(j<5?grain()*.05:0))*(1+t*(toEdge-1));
      const shade=1+(j<5?.64:.18)*grain()+.08*Math.cos(3*a+phase+j*.48);
      return {x:dx*distance,z:dz*distance,tone:new THREE.Color(washes[j]).multiplyScalar(shade)};
    });
    for(let i=0;i<n;i++){
      const next=(i+1)%n;
      if(j){vertex(inner[i]);vertex(inner[next]);vertex(ring[next]);}
      vertex(inner[i]);vertex(ring[next]);vertex(ring[i]);
    }
    inner=ring;
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.userData.paintVertices=true;g.computeVertexNormals();
  return g;
}

export function addFerryTreeWalks(tileAt:(x:number,z:number)=>Tile){
  for(const {strips} of survey.panels){
    const sections=strips as Vertex[][];
    for(let i=1;i<sections.length;i++){
      const a=sections[i-1],b=sections[i];
      const tile=tileAt(a[0][0],a[0][2]);
      curbStrip(tile,a,b);
      for(let j=2;j<a.length;j++)tile.quad(a[j-1],a[j],b[j],b[j-1],'#c4bdac');
    }
    for(const [index,outward] of [[0,-1],[sections.length-1,1]]){
      const [lip,walk]=sections[index],foot:Vertex=[lip[0],walk[1],lip[2]];
      const tile=tileAt(lip[0],lip[2]);
      const first=tile.vertices(outward<0?[lip,foot,walk]:[lip,walk,foot],'#b9b4a6');
      tile.indices.push(first,first+1,first+2);
    }
  }
}
