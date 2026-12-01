import * as THREE from 'three';
import survey from '../public/data/yerba-buena-woodland.json' with {type:'json'};

// Exposed west bank below the service roads. Grid nodes are selected against
// the ortho, local lidar grade and ground returns, then tinted on the original
// island triangles. These offsets do not apply to roads or the shore polygon.
export function tintYerbaBuenaBank(colors:Float32Array,cols:number){
  const ochre=new THREE.Color('#af946e'),color=new THREE.Color();
  const rows=[
    [25,[46]], [26,[43,44]], [27,[39,40]], [28,[39]], [29,[37,38,39,40]],
    [30,[34,36,37]], [33,[33]], [34,[32]], [35,[30]], [36,[30]],
  ] as const;
  for(const [row,columns] of rows)for(const col of columns){
    const offset=(row*cols+col)*3;
    color.fromArray(colors,offset).lerp(ochre,.78).toArray(colors,offset);
  }
}

// USGS CA_SanFrancisco_1_B23 multi-return lidar, registered to SF's 2024
// orthophoto. Each sample is a 5 m cell in the west slope's northern stand.
// Coordinates are microdegrees relative to (-122, 37); the lower and upper
// foliage heights are in decimetres above classified local ground.
// https://s3-us-west-2.amazonaws.com/usgs-lidar-public/CA_SanFrancisco_1_B23/ept.json
// https://tile.sf.gov/api/tiles/p2024_rgb8cm/18/41963/101289
export function yerbaBuenaWoodland(
  project:(longitude:number,latitude:number)=>[number,number],
  ground:(x:number,z:number)=>number,
  material:THREE.Material,
){
  const positions:number[]=[], colors:number[]=[], indices:number[]=[];
  const shade=new THREE.Color('#526d60'), foliage=new THREE.Color('#718771');
  const upper=survey.samples.length;
  for(const layer of [0,1]){
    for(const [lon,lat,lowerDm,upperDm] of survey.samples){
      const [x,z]=project(-122+lon/1e6,37+lat/1e6);
      const height=layer===0?lowerDm:upperDm;
      positions.push(x,ground(x,z)+height*.006,z);
      const pigment=layer===0?shade:foliage;
      colors.push(pigment.r,pigment.g,pigment.b);
    }
  }
  // Close only the perimeter of the measured crown envelope. The road and
  // bank below still use their own ground mesh and height sampler.
  const perimeter=new Map<number,[number,number]>();
  for(const [a,b,c] of survey.faces){
    indices.push(upper+a,upper+b,upper+c,c,b,a);
    for(const [i,j] of [[a,b],[b,c],[c,a]]){
      const key=Math.min(i,j)*upper+Math.max(i,j);
      if(perimeter.has(key))perimeter.delete(key);
      else perimeter.set(key,[i,j]);
    }
  }
  for(const [a,b] of perimeter.values())indices.push(upper+b,upper+a,a,upper+b,a,b);
  // The central crowns follow a closed 3D contour of the registered multiple
  // echoes. A rim and underside can therefore turn back into the crown.
  const centralStart=positions.length/3;
  const pigment=new THREE.Color();
  for(const [lon,lat,heightDm,localRank] of survey.central.samples){
    const [x,z]=project(-122+lon/1e6,37+lat/1e6);
    positions.push(x,ground(x,z)+heightDm*.006,z);
    pigment.copy(shade).lerp(foliage,localRank/255);
    colors.push(pigment.r,pigment.g,pigment.b);
  }
  for(const [a,b,c] of survey.central.faces)indices.push(centralStart+a,centralStart+b,centralStart+c);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const woods=new THREE.Mesh(geometry,material);
  woods.name='Yerba Buena west slope canopy';
  return woods;
}
