import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// OSM node 11041008189, four bicycle spaces on King's inland sidewalk.
// Local X follows the curb toward Second. Individual anchor spacing is fitted.
export function createKingSidewalkRacks(){
  const pieces:THREE.BufferGeometry[]=[];
  const inch=.0254, width=24*inch, height=34.375*inch, tube=2*inch;
  const half=(width-tube)/2, radius=.12, top=height-tube/2;
  const flange=3/8*inch;
  for(const center of [-1.25,1.25]){
    const shape=new THREE.Shape();
    shape.moveTo(center-half-tube/2,flange);
    shape.lineTo(center-half-tube/2,top-radius);
    shape.absarc(center-half+radius,top-radius,radius+tube/2,Math.PI,Math.PI/2,true);
    shape.lineTo(center+half-radius,top+tube/2);
    shape.absarc(center+half-radius,top-radius,radius+tube/2,Math.PI/2,0,true);
    shape.lineTo(center+half+tube/2,flange);
    shape.lineTo(center+half-tube/2,flange);
    shape.lineTo(center+half-tube/2,top-radius);
    shape.absarc(center+half-radius,top-radius,radius-tube/2,0,Math.PI/2,false);
    shape.lineTo(center-half+radius,top-tube/2);
    shape.absarc(center-half+radius,top-radius,radius-tube/2,Math.PI/2,Math.PI,false);
    shape.lineTo(center-half+tube/2,flange);
    shape.closePath();
    pieces.push(new THREE.ExtrudeGeometry(shape,{depth:tube,curveSegments:3,bevelEnabled:false}).translate(0,0,-tube/2));
    for(const foot of [-half,half]){
      const plate=new THREE.BoxGeometry(5*inch,flange,6*inch);
      pieces.push(plate.toNonIndexed().translate(center+foot,flange/2,0));
      plate.dispose();
    }
  }
  const geometry=mergeGeometries(pieces);
  for(const piece of pieces)piece.dispose();
  // Bake static world vertices for the city block packer.
  geometry.scale(.06,.06,.06).rotateY(-1.416).translate(-96.055990,.045,-50.194505);
  const rack=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:'#969e99',roughness:.79}));
  rack.name='King Street sidewalk bicycle stands';
  return rack;
}
