import data from '../public/data/abc-sidewalk.json' with {type:'json'};

type Point=[number,number,number];
type RoadPoint=[number,number,number,number];
type SectionTile={vertices(points:Point[],color:string):number;indices:number[];roadClass:number};
type Cell=[number,number[][][][],number[][][][]];
export const abcTerrainRemainders=new Map((data.cells as Cell[]).map(([id,a,b])=>[id,[a,b]]));

// ABC-side Davis / Vallejo. SFMTA curb faces 4831103, 4883387, 4847334,
// DPW ramp controls 26375 / 26373 and four Vallejo tree plots. Local road,
// curb and walk heights fit the 2023 USGS sections. Only plot widths are recorded.
const points=data.points as Point[];
const paint={
  street:'#9b9e96',originalLane:'#9b9e96',roadEdge:'#8d9089',curbFace:'#9d978b',curbTop:'#b9b3a4',
  walk:'#bdb7a8',apron:'#b3b0a4',warning:'#cbb887',soil:'#837b67',soilEdge:'#928a77',
};
const faces=Object.entries(data.faces) as [keyof typeof paint,number[]][];
export function addAbcSidewalk(tile:SectionTile){
  const roadClass=tile.roadClass;
  for(const [kind,indices] of faces){
    // Six and seven mark exposed ABC paving. Subtracting six recovers the
    // original ambient / road receiver even when the local dusk blend is off.
    const paving=kind==='street'||kind==='walk'||kind==='curbTop'||kind==='warning'||kind==='apron';
    tile.roadClass=kind==='originalLane'?7:paving?6:0;
    const local=new Map<number,number>();
    const vertices:Point[]=[],ordered:number[]=[];
    for(const index of indices){
      let i=local.get(index);
      if(i===undefined){i=vertices.length;local.set(index,i);vertices.push(points[index]);}
      ordered.push(i);
    }
    const start=tile.vertices(vertices,paint[kind]);
    for(const i of ordered)tile.indices.push(start+i);
  }
  tile.roadClass=roadClass;
}

// Four streamed road triangles cross the receiving lane. Their precomputed
// remainders retain the original interpolation of height and road shading.
const roads=data.roadRemainders as [number[][],number[][][]][];
export function abcRoadRemainder(face:RoadPoint[]){
  const [x,,z]=face[0];
  if(x<40||x>44||z< -11||z> -5)return;
  const source=roads.find(([plan])=>plan.every(([px,pz],i)=>
    Math.abs(face[i][0]-px)<.00001&&Math.abs(face[i][2]-pz)<.00001));
  if(!source)return;
  return source[1].map(tri=>tri.map(([a,b,c])=>face[0].map((v,i)=>
    a*v+b*face[1][i]+c*face[2][i]) as RoadPoint));
}

export function abcGroundHeight(x:number,z:number){
  if(x<40.21||x>42.68||z< -9||z> -5.03)return;
  let top:number|undefined;
  for(const [kind,indices] of faces){
    if(kind==='curbFace'||kind==='roadEdge'||kind==='soilEdge')continue;
    for(let i=0;i<indices.length;i+=3){
      const a=points[indices[i]],b=points[indices[i+1]],c=points[indices[i+2]];
      if(x<Math.min(a[0],b[0],c[0])||x>Math.max(a[0],b[0],c[0])||
        z<Math.min(a[2],b[2],c[2])||z>Math.max(a[2],b[2],c[2]))continue;
      const bx=b[0]-a[0],bz=b[2]-a[2],cx=c[0]-a[0],cz=c[2]-a[2],det=bx*cz-bz*cx;
      if(Math.abs(det)<1e-15)continue;
      const u=((x-a[0])*cz-(z-a[2])*cx)/det,v=(bx*(z-a[2])-bz*(x-a[0]))/det;
      if(u< -1e-7||v< -1e-7||u+v>1.0000001)continue;
      const y=a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]);
      top=top===undefined?y:Math.max(y,top);
    }
  }
  return top;
}
