import * as THREE from 'three';
import {fremontLandingDeckRows} from './approach-road.ts';
import {roadPaintLift} from './bridge-deck.ts';

type Point=[number,number];
type Vertex=[number,number,number];
type Surface=(geometry:THREE.BufferGeometry,color:string,x:number,y:number,z:number)=>THREE.Mesh;
const cross=(a:Point,b:Point,p:Point)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
function clip(poly:Point[],distance:(p:Point)=>number){
  const out:Point[]=[];
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],da=distance(a),db=distance(b);
    if(da>=0)out.push(a);
    if((da<0)!==(db<0)){
      const t=da/(da-db);out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);
    }
  }
  return out;
}

export function addFremontLanePaint(mesh:Surface,position:(p:Point)=>Point,mouth:THREE.BufferGeometry){
  // Rectified city 2025 aerial. v increases upstream and u increases toward
  // the passenger side. The left end of the stop bar is at (40,30).
  const norm=Math.hypot(.692,.722),sn=.692/norm,cs=.722/norm;
  const locate=([u,v]:Point)=>position([92+(u-40)*cs-(v-30)*sn,423+(u-40)*sn+(v-30)*cs]);
  const rows=fremontLandingDeckRows(),faces:Vertex[][]=[];
  const xz=(p:number[]):Point=>[p[0],p[2]];
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i];
    faces.push([a.left,b.left,a.right],[a.right,b.left,b.right]);
  }
  const mouthPts=mouth.getAttribute('position');
  for(let i=0;i<mouth.index!.count;i+=3)faces.push([0,1,2].map(k=>{
    const j=mouth.index!.getX(i+k);return [mouthPts.getX(j),mouthPts.getY(j),mouthPts.getZ(j)] as Vertex;
  }));
  // Generic longitudinal paint ends at this cross section. Preserve the two
  // original bank planes even where the handover falls between sampled rows.
  const end=rows.findIndex(row=>row.s>=630*.06),a=rows[end-1],b=rows[end];
  const t=(630*.06-a.s)/(b.s-a.s);
  const edge=(p:Vertex,q:Vertex):Point=>[THREE.MathUtils.lerp(p[0],q[0],t),THREE.MathUtils.lerp(p[2],q[2],t)];
  const l=edge(a.left,b.left),r=edge(a.right,b.right),side=Math.sign(cross(l,r,xz(b.left)));
  function patch(name:string,source:Point[],color='#dedbd0'){
    const points=source.map(locate),positions:number[]=[];
    // Triangulate concave arrow outlines before clipping to the pavement.
    const outline=THREE.ShapeUtils.triangulateShape(points.map(([x,z])=>new THREE.Vector2(x,z)),[]);
    for(const face of faces){
      const [a,b,c]=face.map(xz),area=cross(a,b,c);
      if(Math.abs(area)<1e-10)continue;
      const sign=Math.sign(area);
      for(const indices of outline){
        let polygon=clip(indices.map(i=>points[i]),p=>side*cross(l,r,p));
        for(const [from,to] of [[a,b],[b,c],[c,a]])polygon=clip(polygon,p=>sign*cross(from,to,p));
        const vertex=(p:Point)=>{
          const y=face[0][1]+(face[1][1]-face[0][1])*cross(c,a,p)/area+
            (face[2][1]-face[0][1])*cross(a,b,p)/area;
          positions.push(p[0],y+roadPaintLift,p[1]);
        };
        for(let j=1;j<polygon.length-1;j++){
          const [p,q,r]=[polygon[0],polygon[j],polygon[j+1]];
          const orient=cross(p,q,r);
          if(Math.abs(orient)<1e-10)continue;
          vertex(p);vertex(orient<0?q:r);vertex(orient<0?r:q);
        }
      }
    }
    if(!positions.length)return;
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.computeVertexNormals();geometry.userData.roadPaint='SoMa approaches';
    const part=mesh(geometry,color,0,0,0);part.name=name;part.userData.roadExposure=1;
  }
  function line(name:string,from:Point,to:Point,width:number,color?:string){
    const dx=to[0]-from[0],dy=to[1]-from[1],f=width/(2*Math.hypot(dx,dy));
    patch(name,[[from[0]-dy*f,from[1]+dx*f],[to[0]-dy*f,to[1]+dx*f],
      [to[0]+dy*f,to[1]-dx*f],[from[0]+dy*f,from[1]-dx*f]],color);
  }
  const leftArrow:Point[]=[[156,69],[156,92],[164,104],[168,117],[168,197],
    [162,197],[162,138],[159,126],[153,114],[156,142],[137,99]];
  // The left head is visible in 2024 and its stem in 2025. All three turn
  // arrows point to their respective destination as the driver approaches.
  patch('Fremont exit inner left arrow',leftArrow.map(([x,y])=>[x-64,y+2]));
  patch('Fremont exit outer left arrow',leftArrow);
  patch('Fremont exit right arrow',[[212,80],[233,106],[212,153],[217,123],[211,134],
    [205,150],[205,204],[199,204],[199,146],[201,129],[207,114],[214,107]]);
  for(const [u,v,x,y] of [[57,32,53,410],[53,410,58,680],[58,680,56,915],[56,915,50,1150],[50,1150,44,1330]])
    line('Fremont exit yellow edge',[u,v],[x,y],3,'#c4ab72');
  for(const [u,v,x,y] of [[183,35,183,480],[183,480,184,710],[184,710,183,910],
    [183,910,180,1070],[180,1070,170,1330]])
    line('Fremont exit right lane separator',[u,v],[x,y],3);
  for(const [u,v,x,y] of [[248,38,248,465],[248,465,247,685],[247,685,244,920],
    [244,920,242,1090],[242,1090,234,1330]])
    line('Fremont exit shoulder border',[u,v],[x,y],3.4);
  for(const [x,top,bottom,end] of [[248,38,167,344],[248,250,381,344],
    [248,465,597,343],[247,677,805,340],[244,891,1019,337],[242,1105,1233,334]])
    line('Fremont exit shoulder hatch',[x,top],[end,bottom],4);
  for(const [x,y,u,v] of [[121,37,121,106],[119,172,118,229],[117,285,116,351],
    [116,409,116,469],[121,531,122,592],[121,647,122,709],[122,763,122,824],
    [123,883,123,945],[121,1012,119,1075],[117,1132,114,1196],[112,1236,108,1304]])
    line('Fremont exit left lane dash',[x,y],[u,v],3.5);
}
