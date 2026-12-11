import * as THREE from 'three';

type Project = (lon:number, lat:number) => [number, number];
type Point = [number, number];
type Surface = {vertex(x:number,y:number,z:number,color:THREE.Color):void};

// Pixel offsets in SF's 2024 z17 orthophoto, NW corner of tile 20962/50637.
// Each cross-section runs SW to NE. The station is (u+v)/2, offsets (u-v)/2.
// USGS B23 classified ground, rounded and interpolated under the cellhouse.
// Bury the edge inside the shore so the regional mesh still meets the water.
const sections = [
  [195, -87,-1, -81,-1, -74,-1, -65,-1, -59,-1],
  [240,-115,-1, -81,14, -55,14, -27,15,   9,-1],
  [320,-104,-1, -80,14, -25,27,  29,15,  64,-1],
  [400,-123,-1, -82,14,   1,29,  35,15, 103,-1],
  [425,-133,-1, -72,20, -23,32,  17,30, 116,-1],
  [475,-164,-1,-100,22, -13,33,  23,31, 125,-1],
  [550,-135,-1, -80,27, -10,38,  40,30, 122,-1],
  [620,-150,-1, -85,30, -22,40,  33,36, 144,-1],
  [685,-137,-1, -70,26, -25,42,  22,42, 166,-1],
  [738,-115,-1, -60,23,  -9,39,  21,41, 167,-1],
  [780,-115,-1, -69,22, -10,27,  44,30, 159,-1],
  [830,-105,-1, -69,20, -35,21,  49,20, 103,-1],
  [907, -87,-1, -60,19, -30,21,   7,20,  46,-1],
  [966, -43,-1, -34,-1, -23,-1, -10,-1,   2,-1],
];

export function addAlcatraz(mesh:Surface, project:Project, sea:number) {
  const grass=new THREE.Color('#949974'), rock=new THREE.Color('#999183');
  const lime=new THREE.Color('#d1c2aa'), roof=new THREE.Color('#b2ada0');
  const tank=new THREE.Color('#bdbeb0'), iron=new THREE.Color('#706f66');
  function point(u:number,v:number,h:number) {
    const lon=(20962+u/512)/2**17*360-180;
    const lat=Math.atan(Math.sinh(Math.PI*(1-2*(50637+v/512)/2**17)))*180/Math.PI;
    const [x,z]=project(lon,lat);
    return new THREE.Vector3(x,sea+h*.06,z);
  }
  function face(a:THREE.Vector3,b:THREE.Vector3,c:THREE.Vector3,color:THREE.Color){
    for(const p of [a,b,c])mesh.vertex(p.x,p.y,p.z,color);
  }
  const rows=sections.map(([s,...pairs])=>Array.from({length:pairs.length/2},(_,i)=>{
    const t=pairs[2*i];
    return point(s+t,s-t,pairs[2*i+1]);
  }));
  for(let i=1;i<rows.length;i++){
    const prev=rows[i-1],next=rows[i];
    for(let j=1;j<next.length;j++){
      const tint=j===1||j===next.length-1?rock:grass;
      face(prev[j-1],next[j-1],prev[j],tint);
      face(prev[j],next[j-1],next[j],tint);
    }
  }

  // Positive signed area in image coordinates. The masonry penetrates the
  // sloping crest. Only the roof breaks visible from the waterfront survive.
  function mass(plan:Point[],lo:number,hi:number,wall:THREE.Color,cap:THREE.Color,ratio=1,raised=false){
    const center=plan.reduce<Point>(([x,y],[u,v])=>[x+u/plan.length,y+v/plan.length],[0,0]);
    const base=plan.map(([u,v])=>point(u,v,lo));
    const top=plan.map(([u,v])=>point(center[0]+ratio*(u-center[0]),center[1]+ratio*(v-center[1]),hi));
    for(let i=0;i<plan.length;i++){
      const j=(i+1)%plan.length;
      face(base[i],top[i],base[j],wall);
      face(base[j],top[i],top[j],wall);
    }
    for(const [a,b,c] of THREE.ShapeUtils.triangulateShape(plan.map(p=>new THREE.Vector2(...p)),[])){
      face(top[a],top[c],top[b],cap);
      if(raised)face(base[a],base[b],base[c],iron);
    }
  }
  mass([[491,541],[529,502],[601,574],[562,612]],29,50.7,lime,roof);
  mass([[542,630],[605,568],[626,591],[643,576],[739,674],[681,730],[664,710],
        [655,719],[631,695],[615,705]],32,52.4,lime,roof);
  mass([[223,358],[263,338],[358,517],[315,538]],6,23,roof,rock);
  mass([[748,575],[778,531],[907,633],[895,687],[853,680],[856,652]],-1,28.6,lime,roof);

  function ring(u:number,v:number,r:number,n=8):Point[]{
    return Array.from({length:n},(_,i)=>[u+r*Math.cos(i*2*Math.PI/n),v+r*Math.sin(i*2*Math.PI/n)]);
  }
  // Keep daylight below the drum. The supports are a distant simplification.
  for(const [u,v] of ring(434,416,12,4))mass(ring(u,v,1.8,4),18,49,iron,iron);
  mass(ring(434,416,15,10),48,59,tank,tank,1,true);
  mass(ring(434,416,15,10),59,61.7,tank,tank,.12);
  mass(ring(749,727,5.8),37,64.9,lime,lime,.67);
  mass(ring(749,727,5.1),64.9,65.6,iron,iron);
  mass(ring(749,727,2.8),65.6,69.3,iron,roof,.75);
}
