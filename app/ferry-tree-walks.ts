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

export function addFerryTreeWalks(tileAt:(x:number,z:number)=>Tile){
  for(const {strips} of survey.panels){
    const sections=strips as Vertex[][];
    for(let i=1;i<sections.length;i++){
      const a=sections[i-1],b=sections[i];
      const tile=tileAt(a[0][0],a[0][2]);
      for(let j=1;j<a.length;j++)tile.quad(a[j-1],a[j],b[j],b[j-1],'#c4bdac');
    }
    for(const [index,outward] of [[0,-1],[sections.length-1,1]]){
      const [lip,walk]=sections[index],foot:Vertex=[lip[0],walk[1],lip[2]];
      const tile=tileAt(lip[0],lip[2]);
      const first=tile.vertices(outward<0?[lip,foot,walk]:[lip,walk,foot],'#b9b4a6');
      tile.indices.push(first,first+1,first+2);
    }
  }
}
