import * as THREE from 'three';
import survey from '../public/data/yerba-buena-woodland.json' with {type:'json'};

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
