import * as THREE from 'three';

// Footprint centroid fitted to SF's 2025 orthophoto, checked against NOAA STR.
// SGH S1.0 and key plans S2.1–5 in SF Planning 2014.1377DC1, pp.112,118–122.
// Dimensions in feet. Each row gives a crossbeam's center height and leg spacing.
// The two middle key plans follow their own labels (4th and 5th are transposed
// relative to the sheet titles). North is along B–C on the east side.
const levels=[[0,150],[179.5,118.95],[374.5,86.56],[549.5,60],[649.5,79.51],[754.5,100]] as const;
const foot=.3048*.06;
type Project=(longitude:number,latitude:number)=>[number,number];

export function sutroTower(project:Project,ground:(x:number,z:number)=>number,sea:number,material:THREE.Material){
  const lon=-122.4528435,lat=37.7552357;
  const [x,z]=project(lon,lat),[nx,nz]=project(lon,lat+.001);
  const north=new THREE.Vector3(nx-x,0,nz-z).normalize();
  const east=new THREE.Vector3(-north.z,0,north.x);
  const datum=sea+834*foot;
  const rust=new THREE.Color('#b16a54'),chalk=new THREE.Color('#dad6c7');
  const iron=new THREE.Color('#756863'),slate=new THREE.Color('#757d84');
  const positions:number[]=[],colors:number[]=[],normals:number[]=[],index:number[]=[];
  const box=new THREE.BoxGeometry();
  const axis=new THREE.Vector3(),u=new THREE.Vector3(),v=new THREE.Vector3(),p=new THREE.Vector3();
  // Bake the painted members into one opaque draw. The open spaces between
  // them survive oblique views without an alpha cutout or camera-facing lines.
  function beam(a:THREE.Vector3,b:THREE.Vector3,width:number,depth:number,paint:THREE.Color,endInset=0){
    const start=positions.length/3;
    axis.subVectors(b,a);
    const length=axis.length();
    axis.normalize();
    u.crossVectors(axis,Math.abs(axis.y)>.9?north:THREE.Object3D.DEFAULT_UP).normalize();
    v.crossVectors(u,axis);
    const basis=new THREE.Matrix4().makeBasis(u,axis,v);
    const center=a.clone().lerp(b,.5);
    for(let i=0;i<box.attributes.position.count;i++){
      p.fromBufferAttribute(box.attributes.position,i);
      // The two ends of each outrigger run back under the top chord.
      const span=length-(p.z<0?2*endInset:0);
      p.set(p.x*width,p.y*span,p.z*depth).applyMatrix4(basis).add(center).multiplyScalar(foot);
      positions.push(p.x,p.y,p.z);
      p.fromBufferAttribute(box.attributes.normal,i);
      if(endInset&&p.y)p.set(0,p.y,-endInset/depth).normalize();
      p.applyMatrix4(basis);
      normals.push(Math.round(127*p.x),Math.round(127*p.y),Math.round(127*p.z));
      colors.push(Math.round(255*paint.r),Math.round(255*paint.g),Math.round(255*paint.b));
    }
    for(const i of box.index!.array)index.push(start+i);
  }
  const corners=levels.map(([h,span])=>{
    const r=span/Math.sqrt(3);
    return [[-r,0],[r/2,-span/2],[r/2,span/2]].map(([e,n])=>
      new THREE.Vector3(0,h,0).addScaledVector(east,e).addScaledVector(north,n));
  });
  for(let leg=0;leg<3;leg++){
    const base=corners[0][leg];
    // Bridge the coarse Terrarium sample at each foot without moving the skyline.
    const toe=base.clone();
    toe.y=Math.min(-1,(ground(x+base.x*foot,z+base.z*foot)-datum)/foot-3);
    beam(toe,base.clone().setY(3),11,11,slate);
    for(let i=1;i<levels.length;i++){
      const a=corners[i-1][leg],b=corners[i][leg],c=corners[i][(leg+1)%3];
      // Broad washes stand in for latticework, guy wires and the antenna racks.
      const split=a.clone().lerp(b,i<4?.45:.52);
      beam(a,split,8,8,i===5?chalk:rust);
      beam(split,b,8,8,i===5?rust:chalk);
      if(i===5){
        const along=c.clone().sub(b).normalize();
        const left=b.clone().addScaledVector(along,-50),right=c.clone().addScaledVector(along,50);
        beam(left,right,8,15,rust,9);
        const top=b.clone().setY(910);
        beam(b,top,7,7,iron);
        // Operator's 977 ft maximum. Individual tip heights and widths are
        // simplified from the July 2024 fog photograph, not a current inventory.
        beam(top,b.clone().setY(977),4,4,leg===1?chalk:rust);
      }else{
        beam(b,c,8,15,i===4?slate:rust);
      }
    }
  }
  box.dispose();
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('normal',new THREE.Int8BufferAttribute(normals,3,true));
  geometry.setAttribute('color',new THREE.Uint8BufferAttribute(colors,3,true));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  const tower=new THREE.Mesh(geometry,material);
  tower.position.set(x,datum,z);
  tower.name='Sutro Tower';
  return tower;
}
