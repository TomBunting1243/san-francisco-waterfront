import * as THREE from 'three';
import type {Font} from 'three/addons/loaders/FontLoader.js';
import {FacadePanels} from './facade-panels.ts';
import {point} from './marina-apron.ts';

// Original Town's End. Breakfast at Epiphany's, February 2014 and August
// 2016. KartaView 1352479/313–315 (youcefes, March 2019) ties this fascia
// to the north turn before the first hip. No lease or doorway inferred.
export function createTownsEnd(material:THREE.MeshStandardMaterial,font:Font){
  const p=new FacadePanels();
  const at=(s:number,y:number,d:number)=>point([(s+d)*Math.SQRT1_2,(d-s)*Math.SQRT1_2],y);
  const lo=.193,hi=.202,left=-2.04,right=6.59;
  const a=at(left,lo,9.96),b=at(right,lo,9.96),c=at(right,hi,9.96),d=at(left,hi,9.96);
  p.quad(a,b,c,d,'#e8e4dc');
  p.quad(d,c,at(right,hi,9.76),at(left,hi,9.76),'#f5eee1');
  p.quad(b,a,at(left,lo,9.76),at(right,lo,9.76),'#a69284');
  for(const s of [left,right]){
    const front=s===left?9.96:9.76,back=19.72-front;
    p.quad(at(s,lo,back),at(s,lo,front),at(s,hi,front),at(s,hi,back),'#c7bbad');
  }
  // Short overlapping ribbons in metre coordinates. A dark enamel channel
  // leaves a narrow rim around the blue line even in the daytime.
  function stroke(path:number[][],radius:number,depth:number,color:string){
    for(let i=1;i<path.length;i++){
      const [x,y]=path[i-1],[u,v]=path[i],dx=u-x,dy=v-y;
      const r=radius/Math.hypot(dx,dy);
      const corner=(t:number,side:number)=>at(x+t*dx-side*dy*r,(y+t*dy+side*dx*r)*.06,depth);
      p.quad(corner(-r*.42,-1),corner(1+r*.42,-1),corner(1+r*.42,1),corner(-r*.42,1),color);
    }
  }
  // The yellow bicycle behind the rail appears in both dated views.
  for(const x of [2.62,3.70]){
    const wheel=Array.from({length:17},(_,j)=>[x+.34*Math.cos(j*Math.PI/8),4.27+.34*Math.sin(j*Math.PI/8)]);
    stroke(wheel,.024,9.38,'#3c4145');
    stroke([[x-.2,4.03],[x+.2,4.51]],.008,9.39,'#818b88');
    stroke([[x-.2,4.51],[x+.2,4.03]],.008,9.39,'#818b88');
  }
  stroke([[2.62,4.27],[3.08,4.21],[3.52,4.83],[2.91,4.76],[2.62,4.27]],.023,9.41,'#ce9f39');
  stroke([[3.08,4.21],[2.86,4.94]],.024,9.42,'#ce9f39');
  stroke([[2.73,4.94],[2.98,4.94]],.035,9.44,'#424749');
  stroke([[3.70,4.27],[3.47,4.98],[3.64,5.03]],.021,9.43,'#434c52');

  // Local drawing grid for the slanting script. Its ends fit between
  // stations −2.03 and +3.0, independent of the span of the rooms below.
  const paths=[
    [[0,22],[8,19],[44,14],[89,9],[111,4],[122,0],[119,5],[104,10],[68,15],[44,18]],
    [[64,15],[54,26],[47,40],[41,60]],
    [[90,36],[82,40],[76,48],[76,54],[82,56],[90,52],[97,40],[105,42],[113,41],[120,37],
      [118,44],[120,49],[126,48],[135,39],[133,48],[137,52],[146,42],[159,44],[174,40],
      [180,41],[178,51],[187,44],[197,42],[204,43],[205,48],[201,54]],
    [[237,24],[231,28],[231,35]],[[239,41],[230,40],[221,44],[221,48],[233,52],[235,55],[229,60],[221,62]],
    [[324,16],[311,17],[299,21],[293,27],[297,30],[318,27],[303,35],[289,47],[283,56],[285,60],
      [297,61],[316,55],[339,47],[345,47],[344,54],[361,46],[372,45],[375,48],[372,54],[392,49],
      [413,49],[407,46],[399,48],[396,55],[401,61],[411,61],[424,53],[447,5],[428,51],[427,58],[440,53]],
  ].map(path=>path.map(([x,y])=>[-2.025+x*.01124,3.868-y*.0087]));
  for(const path of paths)stroke(path,.049,9.987,'#245666');
  const tube=p.positions.length;
  for(const path of paths)stroke(path,.018,10.004,'#7cdeee');
  const caps=p.positions.length;
  const shapes=new THREE.ShapeGeometry(font.generateShapes('RESTAURANT  BAKERY',1),2);
  shapes.computeBoundingBox();
  const {min,max}=shapes.boundingBox!,pos=shapes.attributes.position,index=shapes.index!;
  const letter=(i:number)=>at(3.24+(pos.getX(i)-min.x)*3.30/(max.x-min.x),
    .202+(pos.getY(i)-min.y)*.016/(max.y-min.y),9.927);
  for(let i=0;i<index.count;i+=3)
    p.triangle(letter(index.getX(i)),letter(index.getX(i+1)),letter(index.getX(i+2)),'#fff3df');
  shapes.dispose();
  const mesh=p.mesh(material),energy=new Uint8Array(p.positions.length);
  for(let i=tube;i<caps;i+=3)energy.set([20,126,205],i);
  for(let i=caps;i<energy.length;i+=3)energy.set([55,46,34],i);
  mesh.geometry.setAttribute('signLight',new THREE.BufferAttribute(energy,3,true));
  mesh.name="Town's End original restaurant and bakery fascia";
  mesh.castShadow=mesh.receiveShadow=true;
  return mesh;
}
