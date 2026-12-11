import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import lettering from './harbor-font.json' with {type:'json'};
import {ShapeUtils,BufferGeometry, Float32BufferAttribute, type Group, type Mesh} from 'three';

type Point = [number, number, number];
type MakeMesh = (geometry: BufferGeometry, color: string, x: number, y: number, z: number, parent?: Group) => Mesh;

// April 2023 B23 roof stations in the local Pier 35 survey frame. Heights are
// relative to the low island floor proxy, registered to the packed receiver.
const stations = [17.041287,17.25,17.75,18.25,18.75,19.25,19.75,20.25,20.75,21.25,21.75,22.25,22.75,23.25,23.75,23.863864];
const rises = [.156,.1605,.1737,.1875,.1941,.2025,.2061,.2085,.2073,.2055,.2013,.1947,.1863,.1731,.1632,.16];
const railEdge = -16.253141, streetEdge = -13.704521;
const base = .2712616;
function point(s:number, t:number, rise:number):Point {
  return [100.8961904+(s-stations[0])*.05460695+(t-railEdge)*.02306906,
    base+rise, -9.2585809-(s-stations[0])*.02307816+(t-railEdge)*.05460605];
}
function roof(s:number){
  const i=stations.findIndex(value=>value>=s);
  if(i<=0)return i===0?rises[0]:rises[rises.length-1];
  return rises[i-1]+(rises[i]-rises[i-1])*(s-stations[i-1])/(stations[i]-stations[i-1]);
}

export function addBayStopShelter(mesh:MakeMesh){
  const parts=new Map<string,number[]>();
  // The four sides follow station and cross-island offsets. Heights can
  // differ at either end so the ribs share the slope of the panel underside.
  function solid(a:number,b:number,l:number,r:number,topA:number,topB:number,bottomA:number,bottomB:number,color:string){
    const top=[point(a,l,topA),point(a,r,topA),point(b,r,topB),point(b,l,topB)];
    const bottom=[point(a,l,bottomA),point(a,r,bottomA),point(b,r,bottomB),point(b,l,bottomB)];
    const positions=parts.get(color)??[];
    parts.set(color,positions);
    function quad(p:Point,q:Point,u:Point,v:Point){positions.push(...p,...q,...u,...p,...u,...v);}
    quad(top[0],top[1],top[2],top[3]);
    quad(bottom[3],bottom[2],bottom[1],bottom[0]);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      quad(bottom[i],bottom[j],top[j],top[i]);
    }
  }
  const steel='#888b81',panel='#b6c9c1';
  for(let i=1;i<stations.length;i++){
    const a=stations[i-1],b=stations[i],h=rises[i-1],k=rises[i];
    solid(a,b,railEdge,streetEdge,h,k,h-.0015,k-.0015,panel);
    for(const t of [-15.8,-14.0])solid(a,b,t-.045,t+.045,h-.0015,k-.0015,h-.008,k-.008,steel);
  }
  for(const s of [17.10,18.4,19.45,20.45,21.45,22.5,23.80]){
    const a=s-.037,b=s+.037;
    solid(a,b,railEdge,streetEdge,roof(a)-.0015,roof(b)-.0015,roof(a)-.005,roof(b)-.005,steel);
  }
  // These post centers are inferred. Keep the longitudinal aisle open until
  // the end display and its adjacent walking clearance are registered together.
  for(const s of [18.4,22.5])for(const t of [-15.8,-14.0]){
    solid(s-.065,s+.065,t-.065,t+.065,roof(s)-.006,roof(s)-.006,0,0,steel);
  }
  solid(18.4,22.5,-14.05,-13.95,.145,.145,.132,.132,'#74776d');
  // Pi.1415926535, March 2026, CC BY-SA 4.0. The rear V stays land
  // on the suspended name beam. Keep all new work above its lower edge.
  for(const [a,b,ha,hb] of [[19.45,20.45,roof(19.45)-.008,.145],[20.45,21.45,.145,roof(21.45)-.008]]){
    solid(a,b,-14.022,-13.978,ha,hb,ha-.0027,hb-.0027,steel);
  }
  for(const s of [19.45,20.45,21.45]){
    solid(s-.024,s+.024,-14.025,-13.975,roof(s-.024)-.008,roof(s+.024)-.008,.145,.145,steel);
  }
  const shapes=new FontLoader().parse(lettering).generateShapes('BAY & THE EMBARCADERO',1);
  const glyphs=shapes.map(g=>g.extractPoints(2)),points=glyphs.flatMap(g=>g.shape);
  const width=Math.max(...points.map(p=>p.x)),height=Math.max(...points.map(p=>p.y));
  const letters:number[]=[];
  for(const {shape,holes} of glyphs){
    const faces=ShapeUtils.triangulateShape(shape,holes);
    const vertices=[shape,...holes].flat().map(v=>point(21.41-1.92*v.x/width,-14.064,.135+.007*v.y/height));
    for(const [a,b,c] of faces)letters.push(...vertices[a],...vertices[b],...vertices[c]);
  }
  parts.set('#e2d5ab',letters);
  for(const [color,positions] of parts){
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
    geometry.computeVertexNormals();
    mesh(geometry,color,0,0,0).name='Bay streetcar shelter';
  }
}
