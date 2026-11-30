import {Vector3} from 'three';
import type {FacadePanels} from './facade-panels.ts';
import {plazaPoint} from './fremont-station-frame.ts';

type Plan=readonly [number,number];
type Position=[number,number,number];
// Exhibit A, p98 (1314 x 1700), registered with the paving importer's
// Fremont/tower transform. A1-4306 resolves the junction at the west end.
// The site-specific design criteria put contact centers two feet apart.
const gauge=.6096,contact=5.36,spacer=18*.3048;
const junction:Plan=[-.55,-29.5],fork:Plan=[13.5,-8.8],join:Plan=[69,-9.1];
const bealeSouth:Plan=[105,12],bealeNorth:Plan=[105,-27];
const outer:Plan[]=[junction,[-.55,-16],[-.55,1],[-.55,9.8],[.6,15.0],
  [3.5,19.7],[7.5,23.1],[13.5,25.2],[32,25.35],[62.2,25.35],[87.4,25.35],
  [92,24.8],[97.1,23.3],[101.7,20.8],[104.4,17.1],bealeSouth];
const entry:Plan[]=[junction,[.43,-25.8],[2.7,-20],[5.9,-13.3],[9,-9.9],fork];
const inner:Plan[]=[fork,[26,-8.8],[52,-8.8],[64,-8.8],join];
const bypass:Plan[]=[fork,[18.3,-7.6],[26,-6],[52,-6],[59,-6],[64,-6.9],join];
const bealeTurn:Plan[]=[join,[73.5,-11.8],[78.2,-14.7],[82.8,-16.7],[92,-18.3],
  [97.1,-19.4],[101.7,-22.9],[104.4,-25.4],bealeNorth];

function tangent(a:Plan,b:Plan):Plan{
  const ds=b[0]-a[0],dd=b[1]-a[1],l=Math.hypot(ds,dd);
  return [ds/l,dd/l];
}
function tube(f:FacadePanels,points:Position[],radius:number,ink:string,sides=3){
  // Conductors use four radial faces and smaller fittings use three.
  // Each joint shares a section, avoiding overlapping independent wire rods.
  const centers=points.map(q=>new Vector3(...plazaPoint(...q)));
  const rings=centers.map((q,i)=>{
    const axis=centers[Math.min(i+1,centers.length-1)].clone().sub(centers[Math.max(i-1,0)]).normalize();
    const ref=Math.abs(axis.y)>.9?new Vector3(1,0,0):new Vector3(0,1,0);
    const u=axis.clone().cross(ref).normalize().multiplyScalar(radius*.06);
    const v=axis.clone().cross(u);
    return Array.from({length:sides},(_,j)=>{
      const angle=2*Math.PI*j/sides;
      return q.clone().addScaledVector(u,Math.cos(angle)).addScaledVector(v,Math.sin(angle)).toArray() as Position;
    });
  });
  for(let i=1;i<rings.length;i++)for(let j=0;j<sides;j++){
    const k=(j+1)%sides;
    f.quad(rings[i-1][j],rings[i-1][k],rings[i][k],rings[i][j],ink);
  }
}
function pair(f:FacadePanels,path:Plan[],startDirection?:Plan,endDirection?:Plan){
  for(const side of [-1,1]){
    const points=path.map(([s,d],i):Position=>{
      const [u,v]=i===0&&startDirection?startDirection:i===path.length-1&&endDirection?endDirection:
        tangent(path[Math.max(0,i-1)],path[Math.min(path.length-1,i+1)]);
      return [s-v*side*gauge/2,d+u*side*gauge/2,contact];
    });
    // Modest display thickness keeps the silhouette spatial at grazing angles.
    tube(f,points,.027,'#494c47',4);
  }
}
function hanger(f:FacadePanels,at:Plan,along:Plan,ceiling:number,anchor:Plan=at){
  const [s,d]=at,[u,v]=along,n=(offset:number,h:number):Position=>[s-v*offset,d+u*offset,h];
  tube(f,[n(-gauge/2,contact),n(-gauge/2,spacer),n(gauge/2,spacer),n(gauge/2,contact)],.033,'#77817b');
  tube(f,[n(0,spacer),[...anchor,ceiling]],.030,'#6b7570');
  const onDrop=(rise:number):Position=>[s+(anchor[0]-s)*rise/(ceiling-spacer),
    d+(anchor[1]-d)*rise/(ceiling-spacer),spacer+rise];
  tube(f,[onDrop(.20),onDrop(.36)],.065,'#535955');
}

export function addFremontPlazaWires(f:FacadePanels){
  pair(f,[[junction[0],-37.1],junction],[0,1],[0,1]);
  pair(f,outer,[0,1],[0,-1]);
  pair(f,entry,[0,1],[1,0]);
  pair(f,inner,[1,0],[1,0]);
  pair(f,bypass,[1,0],[1,0]);
  pair(f,bealeTurn,[1,0],[0,-1]);
  pair(f,[bealeSouth,bealeNorth,[105,-42]],[0,-1],[0,-1]);
  // Short drops inside the plaza; long drops from the Fremont soffit. The
  // ring isolators and their locations are fitted to the W-14 support detail.
  for(const [path,index,top] of [[outer,1,10.05],[outer,2,10.05],[outer,3,10.05],
    [outer,5,10.00],[outer,6,10.15],[entry,2,10.12],[entry,3,10.05],[entry,4,10.05],
    [inner,1,6.36],[inner,2,6.36],[bypass,2,6.36],[bypass,3,6.36],
    [bealeTurn,1,12.47],[bealeTurn,4,12.47]] as const){
    hanger(f,path[index],tangent(path[index-1],path[index+1]),top);
  }
  // The eastern curve leaves the projecting deck: its nearest soffit
  // attachment is inset from the conductor, across the lip.
  hanger(f,[87.4,25.35],[1,0],12.46,[87.4,20.0]);
  // The two separately keyed OCS poles on the outer island carry the
  // exposed contact pair past the shelter. Keep the first just beside its
  // glazing and on the paved island within the registration tolerance.
  for(const [s,d] of [[32,21.68],[62.2,23.33]]){
    tube(f,[[s,d,.15],[s,d,6.45]],.096,'#848e88');
    tube(f,[[s,d,6.37],[s,25.35,spacer+.45]],.043,'#7c8680');
    hanger(f,[s,25.35],[1,0],spacer+.45);
  }
}
