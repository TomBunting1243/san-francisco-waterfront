import {pavementCutter} from './pavement-openings.ts';

type Vertex=[number,number,number];
type Tile={
  quad:(a:Vertex,b:Vertex,c:Vertex,d:Vertex,color:string)=>void;
  triangle:(a:Vertex,b:Vertex,c:Vertex,color:string)=>void;
  roadClass:number;
};

// The survey curb runs parallel to the ladder's short axis across this span.
const center=63.657;
const along=(x:number)=>(x-center)*(.236/11.416);
const curbEdge=-1.34+(center-64)*(.236/11.416);
const road=-1.459, apron=-1.0972;
const xs=[63.568,63.595,63.719,63.742];
const outline=[[xs[0],road],[xs[3],road],[xs[3],apron],[xs[0],apron]].map(([x,z])=>[x,z+along(x)]);
export const cutGreenwich=pavementCutter([{outline,xmin:xs[0],xmax:xs[3],
  zmin:road+along(xs[0]),zmax:apron+along(xs[3])}],{preserveDisjointTriangles:true});

export function addGreenwichJoin(tile:Tile){
  // Relative class-2 medians are 3.18, 3.38 and 3.405 m. Anchor the last
  // at the existing paved apron. Use the registered curb/walk pair between
  // them, preserving the original curb lip at the two lateral seams.
  const curbPick=-1.337072-along(63.655491);
  const walkPick=-1.172869-along(63.657832);
  const inner=(z:number)=>.0405+(z-curbPick)*.012/(walkPick-curbPick);
  const back=curbEdge+.024;
  const rows=[
    [road,.054,.054], [curbEdge,.054,inner(curbEdge)], [curbEdge,.072,inner(curbEdge)],
    [back,.072,inner(back)], [back,.054,inner(back)],
    [walkPick,.054,.0525], [apron,.054,.054],
  ];
  function vertex(i:number,row:number[]):Vertex{
    const [z,outer,inner]=row,x=xs[i];
    return [x,i===0||i===3?outer:inner,z+along(x)];
  }
  const previous=tile.roadClass;
  for(let j=0;j<rows.length-1;j++){
    tile.roadClass=j===0?1:0;
    // The lowered join meets the existing wearing surface on both sides.
    const color=j>=1&&j<=3?'#d1cbb6':'#899692';
    const near=rows[j],far=rows[j+1];
    if(near[0]===far[0]){
      // Each vertical curb face tapers to zero at the lowered opening.
      tile.triangle(vertex(0,near),vertex(0,far),vertex(1,far),color);
      tile.triangle(vertex(2,near),vertex(3,far),vertex(3,near),color);
      continue;
    }
    for(let i=0;i<xs.length-1;i++)
      tile.quad(vertex(i,near),vertex(i,far),vertex(i+1,far),vertex(i+1,near),color);
  }
  tile.roadClass=previous;
}

// Move the two existing bars that miss the documented stripe centres.
// Retain their registered extent and orientation and all other bars.
export function greenwichBar(plan:number[][][]){
  const [x,z]=plan[0][0];
  const dz=x===63.744&&z===-1.575?-.026:x===63.016&&z===-3.066?.023:0;
  return dz?plan.map(ring=>ring.map(([a,b])=>[a,b+dz])):plan;
}
