import * as THREE from 'three';
import {riverValleyPodium} from './rincon-podium.ts';
import {StreetAssembly} from './street-amenities.ts';
import {footprintGeometry} from './sf-map.ts';

// HPC June 2018 existing-condition sheets 20 and 24 show a top and bottom
// beam with close vertical balusters. The 2023 USGS return ridge locates
// this straight run, its ~2.58 m post pitch and its 1.06 m rise above the ledge.
export function rinconSeawall(){
  const x0=-37.70,z0=1.6525,x1=-25.60,z1=.16845;
  const length=Math.hypot(x1-x0,z1-z0),yaw=-Math.atan2(z1-z0,x1-x0);
  const root=new THREE.Group();
  // Join the existing terrace's straight bay boundary at its current finish.
  const top=.110,toe=-.040,outer=.013;
  const shelf=footprintGeometry([[x0,1.59611676],[x1,.11443206],[x1,z1+outer],[x0,z0+outer]],top-toe);
  const ledge=new THREE.Mesh(shelf,new THREE.MeshStandardMaterial({color:'#b6b2a1'}));
  ledge.name='Rincon seawall footing ledge';ledge.position.y=toe;root.add(ledge);

  const panel=new StreetAssembly(),stone='#bbb7a6',recess='#a8a596';
  const count=79,post=.014,pitch=(length-post-.004)/count,cap=.0636;
  // The horizontal beams conceal the end faces of each vertical slat.
  const slat=new THREE.BoxGeometry();
  const index=Array.from(slat.index!.array);
  slat.setIndex(slat.groups.filter(g=>g.materialIndex!==2&&g.materialIndex!==3)
    .flatMap(g=>index.slice(g.start,g.start+g.count)));
  slat.clearGroups();
  for(let i=0;i<=count;i++){
    const x=.002+post/2+i*pitch;
    panel.box(x,cap/2+.001,0,post,cap+.002,.016,stone);
    if(i===count)break;
    const clear=pitch-post;
    panel.box(x+pitch/2,cap-.004,0,clear,.008,.012,stone);
    panel.box(x+pitch/2,.014,0,clear,.012,.012,stone);
    for(let j=0;j<8;j++){
      const bar=panel.add(slat,recess,x+post/2+clear*(j+.5)/8,(.020+cap-.008)/2,0);
      bar.scale.set(.0084,cap-.028,.0078);
    }
  }
  const rail=panel.bake('Rincon concrete seawall railing');
  rail.rotation.y=yaw;rail.position.set(x0,top,z0);root.add(rail);
  root.add(riverValleyPodium());
  return root;
}
