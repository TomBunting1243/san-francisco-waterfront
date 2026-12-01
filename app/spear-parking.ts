import * as THREE from 'three';
import {bakeRigidChunk} from './city-blocks.ts';
import {FacadePanels,type FacadePoint} from './facade-panels.ts';
import {appendHowardPaystation,howardPaymentPoint,howardPaystation} from './howard-paystation.ts';
import {createStreetVehicle,streetVehicleTreadHeight} from './street-vehicles.ts';

// Distance along the two city orthophotos' registered Spear plate, from Howard.
// Positive transverse offsets are on the 201 Spear side.
function point(s:number,t:number,y:number):FacadePoint{
  return [-25.894+.06*(-.988686*s+.150004*t),y,-12.650+.06*(.150004*s+.988686*t)];
}

// Representative occupancy of regular/short-stay active spaces. The 2016
// corner photo shows the light van. The 2015 entrance photo shows a second
// light vehicle under the ashes. Exact stopping positions and colors are fitted.
export const spearParkedSpaces=[
  {post:'658-02030',s:22.1,t:6.73,model:11},
  {post:'658-02060',s:29.3,t:-5.70,model:2},
  {post:'658-02070',s:34.0,t:6.8,model:5},
  {post:'658-02090',s:40.1,t:6.65,model:4},
  {post:'658-02210',s:75.7,t:6.69,model:8},
  {post:'658-02240',s:87.7,t:-5.78,model:9},
  {post:'658-02490',s:162.3,t:6.64,model:17},
] as const;

// The inventory points fall on the curb bevel. Keep their measured stations
// and move cabinets landward onto the level walk at the nearest clear band.
export const spearPaystations=[
  {post:'658-02003',s:46.14,t:9.24},
  {post:'658-02004',s:67.71,t:-8.52},
  {post:'658-02007',s:156.54,t:9.14},
] as const;

function appendStations(faces:FacadePanels){
  const {u,v}=howardPaystation;
  const origin=howardPaymentPoint(u,v),a=howardPaymentPoint(u+7,v),b=howardPaymentPoint(u,v+7);
  const ax=a[0]-origin[0],az=a[2]-origin[2],bx=b[0]-origin[0],bz=b[2]-origin[2];
  const det=ax*bz-az*bx;
  for(const {s,t} of spearPaystations){
    const side=Math.sign(t);
    function pose(p:FacadePoint):FacadePoint{
      const x=p[0]-origin[0],z=p[2]-origin[2];
      const across=(x*bz-z*bx)/det,out=(ax*z-az*x)/det;
      return point(s-side*across,t+side*out,p[1]);
    }
    appendHowardPaystation({quad:(a,b,c,d,ink)=>faces.quad(pose(a),pose(b),pose(c),pose(d),ink)});
  }
}

export const spearParkingContactName='Spear parked vehicle contact shadows';

function parkingContacts(){
  // Same filtered alpha stamp as pedestrian foot contacts. Black alpha
  // multiplies the actual road lighting, including wet or illuminated paint.
  const size=48,texels=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const r=Math.hypot((2*x+1)/size-1,(2*y+1)/size-1);
    const f=THREE.MathUtils.clamp((1-r)/.82,0,1);
    texels[(y*size+x)*4+1]=Math.round(255*f*f*(3-2*f));
  }
  const alphaMap=new THREE.DataTexture(texels,size,size);
  alphaMap.generateMipmaps=true;alphaMap.minFilter=THREE.LinearMipmapLinearFilter;
  alphaMap.magFilter=THREE.LinearFilter;alphaMap.needsUpdate=true;
  const material=new THREE.MeshBasicMaterial({color:0x000000,alphaMap,opacity:.47,transparent:true,
    fog:false,toneMapped:false,depthWrite:false,polygonOffset:true,polygonOffsetUnits:-2});
  const mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),material,spearParkedSpaces.length*5);
  mesh.name=spearParkingContactName;
  return mesh;
}

function writeContacts(stamps:THREE.InstancedMesh,body:THREE.Mesh,start:number,curbSide:number){
  const p=body.geometry.getAttribute('position'),corners=Array.from({length:4},()=>new THREE.Box3());
  const v=new THREE.Vector3();
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i);
    if(Math.abs(v.y*body.scale.y-streetVehicleTreadHeight)>.000001)continue;
    corners[Number(v.x>0)*2+Number(v.z>0)].expandByPoint(v);
  }
  const wheels=corners.map(b=>b.getCenter(new THREE.Vector3()));
  const wheelbase=wheels[2].x-wheels[0].x,track=wheels[1].z-wheels[0].z;
  // The centre stamp fades into four stronger tread patches. Their centres
  // come from the loaded contact chords of the same body as the visible rims.
  const footprint=new THREE.Object3D();
  function place(index:number,x:number,z:number,length:number,width:number){
    footprint.position.set(x,streetVehicleTreadHeight/body.scale.y,z).applyMatrix4(body.matrixWorld);
    footprint.position.y+=.00006; // One millimetre above the flat asphalt.
    footprint.quaternion.copy(body.quaternion);footprint.scale.set(length*.25,1,width*.25);
    footprint.updateMatrix();stamps.setMatrixAt(start+index,footprint.matrix);
  }
  // The gutter rises just outside the curbside tires. Feather the outer
  // wash further onto the level carriageway while retaining the curb limit.
  place(0,0,.24*.26*curbSide,wheelbase*1.65,track*1.14+.24*.52);
  wheels.forEach((w,i)=>{
    const laneSide=Math.sign(w.z)===curbSide;
    place(i+1,w.x,w.z,.24*.96,.24*(laneSide?.68:.29));
  });
}

export function addSpearParking(root:THREE.Group,material:THREE.MeshStandardMaterial){
  const panels=new FacadePanels();
  appendStations(panels);
  const stations=panels.mesh(material);
  const parts=[stations],contacts=parkingContacts();
  for(const {s,t,model} of spearParkedSpaces){
    const body=createStreetVehicle(model,material).children[0] as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
    const geometry=body.geometry, marks=geometry.getAttribute('vehiclePaint');
    // Static cars have their lights off. The moving fleet's shader-only
    // shadow receiver has no opaque surface on a parked car.
    const indices=[];
    for(let i=0;i<marks.count;i++)if(marks.getZ(i)!==2)indices.push(i);
    geometry.setIndex(indices);
    body.position.set(...point(s,t,.031-streetVehicleTreadHeight));
    body.scale.setScalar(.25);
    body.rotation.y=Math.atan2(-.150004,-.988686);
    body.updateMatrixWorld();
    writeContacts(contacts,body,(parts.length-1)*5,Math.sign(t));
    parts.push(body);
  }
  for(const part of parts)part.geometry.userData.paintVertices=true;
  const chunk=bakeRigidChunk('Spear Street · parked vehicles and payment stations',parts,material);
  for(const part of parts)part.geometry.dispose();
  chunk.geometry.userData.paintVertices=true;
  contacts.computeBoundingSphere();root.add(chunk,contacts);
  return chunk;
}
