import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import fontData from '../app/harbor-font.json' with {type:'json'};
import {bayReliefPosition,bayReliefGround} from '../app/bay-relief.ts';
import {createSouthBeach,southBeach} from '../app/south-beach.ts';
import {createLandscape} from '../app/landscape.ts';
import {javaHouseOutline as ring,javaHouseWay} from '../app/java-house.ts';

test('Port layout edges match the projected municipal corners at the Pier 40½ way',()=>{
  const city=[
    [-122.387834847,37.781449492],[-122.387715632,37.781428086],
    [-122.387704653,37.781305744],[-122.387775717,37.781300877],[-122.387782455,37.781367720],
  ];
  const plan=[10.74,13.79,6.08,7.72,9.93];
  assert.equal(ring.length,5);
  ring.forEach(([x,z],i)=>{
    const [cx,cz]=bayReliefPosition(...city[i]),[nx,nz]=ring[(i+1)%5];
    assert.ok(Math.hypot(x-cx,z-cz)<.000008);
    assert.ok(Math.abs(Math.hypot(x-nx,z-nz)/.06-plan[i])<.34);
  });
  assert.deepEqual(southBeach.buildings.filter(b=>b.id===javaHouseWay).map(b=>[b.h,b.measured]),[[.54,false]]);
});

test('the blue belt, opening trim and lettering belong to the two photographed elevations',()=>{
  const {root}=createSouthBeach(new FontLoader().parse(fontData));
  const house=root.getObjectByName('Historic Java House · Pier 40½');
  assert.equal(house.getObjectsByProperty('name','Java House').length,2);
  const frontages=house.children.filter(child=>child.isGroup);
  assert.equal(frontages.length,2);
  for(const [i,front] of frontages.entries()){
    const [x,z]=ring[2+i],[u,v]=ring[3+i];
    assert.ok(Math.hypot(front.position.x-(x+u)/2,front.position.z-(z+v)/2)<1e-6);
    assert.ok(front.getWorldDirection(new THREE.Vector3()).dot(new THREE.Vector3(v-z,0,x-u).normalize())>.999);
    assert.equal(front.getObjectByName('Java House').material.color.getHexString(),'236499');
    assert.equal(front.children[0].material.color.getHexString(),'236499');
  }
  const slabs=house.children.filter(child=>child.isMesh);
  assert.deepEqual(slabs.map(m=>m.material.color.getHexString()),['aca99c','e5e1d4','b8b7ae']);
  const bounds=new THREE.Box3().setFromObject(house);
  assert.ok(bounds.min.y<=bayReliefGround(-94.45,-31.98));
});

test('packed roof ends at all five registered edges and the former shell and glazing are gone',()=>{
  const world=createLandscape();
  world.root.updateMatrixWorld(true);
  const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
  const top=(x,z)=>{
    ray.ray.origin.set(x,1,z);
    return ray.intersectObjects(world.architectureChunks,false)[0]?.point.y??-Infinity;
  };
  ring.forEach(([x,z],i)=>{
    const [u,v]=ring[(i+1)%5],w=Math.hypot(u-x,v-z),nx=(v-z)/w,nz=(x-u)/w;
    const cx=(x+u)/2,cz=(z+v)/2;
    assert.ok(Math.abs(top(cx-.015*nx,cz-.015*nz)-3.23*.06)<.0001);
    assert.ok(top(cx+.055*nx,cz+.055*nz)<.10);
  });
  // Use the displayed, packed pigments at the blank wall and the historic
  // lower belt. Unphotographed sides retain plain siding down to grade.
  const pigment=new THREE.Color();
  for(let i=0;i<ring.length;i++){
    const [x,z]=ring[i],[u,v]=ring[(i+1)%5],w=Math.hypot(u-x,v-z);
    const nx=(v-z)/w,nz=(x-u)/w;
    for(const y of [.0045,.040]){
      ray.ray.origin.set(x+.06*(u-x)+.025*nx,y,z+.06*(v-z)+.025*nz);
      ray.ray.direction.set(-nx,0,-nz);
      const hit=ray.intersectObjects(world.architectureChunks,false)[0];
      assert.ok(hit?.distance<.026);
      const paint=hit.object.geometry.getAttribute('color'),vertex=hit.face.a;
      pigment.set((i===2||i===3)&&y<.009?'#236499':'#e5e1d4');
      assert.deepEqual([paint.getX(vertex),paint.getY(vertex),paint.getZ(vertex)].map(n=>Math.round(255*n)),
        pigment.toArray().map(n=>Math.round(255*n)));
    }
  }
  ray.ray.direction.set(0,-1,0);
  assert.ok(top(-94.28,-32.10)<.10);
  const matrix=new THREE.Matrix4(),point=new THREE.Vector3();
  const old=southBeach.buildings.find(b=>b.id===javaHouseWay).p;
  for(let i=0;i<world.windowMesh.count;i++){
    world.windowMesh.getMatrixAt(i,matrix);
    point.setFromMatrixPosition(matrix);
    if(point.y<.25||Math.abs(point.x+94)>1||Math.abs(point.z+32)>1)continue;
    for(let j=1;j<old.length;j++){
      const edge=new THREE.Line3(new THREE.Vector3(old[j-1][0],point.y,old[j-1][1]),
        new THREE.Vector3(old[j][0],point.y,old[j][1]));
      assert.ok(edge.closestPointToPoint(point,true,new THREE.Vector3()).distanceTo(point)>.032);
    }
  }
});
