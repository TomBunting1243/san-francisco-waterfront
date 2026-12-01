import {BufferGeometry,Float32BufferAttribute,type Mesh} from 'three';

type Surface=(g:BufferGeometry,color:string,x:number,y:number,z:number)=>Mesh;
type Pixel=[number,number];
// Rectified SF 2024/2025 RGB 8 cm imagery on an 8 px/m street plate.
// The horizontal axis follows Spear from Howard toward Folsom, with 201
// Spear below the road at y>120. SF's later two-way plan is a proposal.
const strokes:readonly [number,number,number][]=[
  [85,100,139.5],[141,161,139.5],[201,221,139.5],[261,281,139.4],
  [320,341,139.2],[381,401,138.8],[441,461,138.7],[500,520,138.3],
  [558,578,138.5],[617,636,138],[674,693,138],[732,751,138],
  [793,812,137.7],[852,871,137.3],[910,929,137],[966,985,137.2],
  [1022,1041,137.7],[1077,1096,138.6],[1133,1152,138.7],[1191,1210,138.8],
  [1248,1267,138.8],[1303,1322,138.8],[1345,1361,138.8],
];

export function addSpearStreetMarkings(mesh:Surface){
  const xyz:number[]=[],indices:number[]=[];
  function quad(a:Pixel,b:Pixel,c:Pixel,d:Pixel){
    const n=xyz.length/3;
    for(const [px,py] of [a,b,c,d]){
      const s=px/8,t=(py-120)/8;
      xyz.push(-25.894+.06*(-.988686*s+.150004*t),.03124,-12.650+.06*(.150004*s+.988686*t));
    }
    indices.push(n,n+1,n+2,n,n+2,n+3);
  }
  function rect(l:number,t:number,r:number,b:number){
    quad([l,t],[r,t],[r,b],[l,b]);
  }
  // Ends are individually traced. The first dash starts beyond the existing
  // Howard crossing. The last meets the near face of Folsom's limit line.
  for(const [l,r,y] of strokes)rect(l,y-.52,r,y+.52);
  // The solid white taper meets the built-out western sidewalk. Its curb
  // takes over the edge beyond the tangent; that run has no paint overlay.
  quad([841,74.0],[1055,92.9],[1055,94.0],[841,75.1]);
  quad([1361.0,96.7],[1363.5,96.7],[1364.5,164.3],[1362,164.3]);
  // Seven long bars across the northern leg of Folsom. The parked vehicle
  // hides the near tip of the last bar in 2024; the 2025 image resolves it.
  for(const [l,y,thickness] of [[1388,101,4],[1388,114.5,3.9],[1389,125.5,4.3],
      [1389,138.4,4.5],[1389,150.8,4.4],[1389,162.4,4.8],[1392,174.8,4.5]]){
    quad([l,y-thickness/2],[1452,y-thickness/2+.4],[1452,y+thickness/2+.4],[l,y+thickness/2]);
  }
  // Three exposed parking-space ends, distinguished from meter locations.
  // Build the two legs against the stem without layering paint at the join.
  for(const [x,y,arm] of [[487.5,73.5,4.0],[1140,166.5,5.0]]){
    rect(x-.55,y-4.6,x+.55,y+4.6);
    rect(x+.55,y-.55,x+.55+arm,y+.55);
  }
  rect(1195.2,165.8,1203.6,166.9);
  rect(1200,161.8,1201,165.8);
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(xyz,3));g.setIndex(indices);g.computeVertexNormals();
  g.userData.roadPaint='SoMa approaches';const paint=mesh(g,'#dedbd0',0,0,0);
  paint.userData.roadExposure=1;paint.name='Spear Street · Howard to Folsom markings';
  return paint;
}
