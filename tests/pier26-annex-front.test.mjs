import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3,MeshStandardMaterial,Raycaster,Vector3} from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import font from '../app/harbor-font.json' with {type:'json'};
import {bakeBlocks} from '../app/city-blocks.ts';
import {harborBuilding} from '../app/harbor-architecture.ts';
import {sfMap} from '../app/sf-map.ts';
import {moveWalk,readWalkGround,walkingEyeHeight} from '../app/waterfront-walk.ts';

const b=sfMap.buildings.find(b=>b.id===104599977);
const {root,windows}=harborBuilding(b,new FontLoader().parse(font));
root.updateMatrixWorld(true);
const parts=[];
root.traverse(m=>{if(m.isMesh)parts.push(m)});
const blocks=bakeBlocks(parts,new MeshStandardMaterial());
const origin=new Vector3(-58.521,0,-4.048);
const along=new Vector3(3.025,0,1.417).normalize(),inside=new Vector3(-1.417,0,3.025).normalize();
const at=(u,t,y)=>origin.clone().addScaledVector(along,u*.06).addScaledVector(inside,t*.06).setY(y);
const height=z=>.031+.06*(z-3.77);
const hit=(p,d)=>new Raycaster(p,d,0,4).intersectObjects(blocks,false)[0];
const close=(x,y,epsilon=.00001)=>assert.ok(Math.abs(x-y)<epsilon,x+' versus '+y);
const station=i=>.35+i*(55.67393665-.70)/9;
const down=new Vector3(0,-1,0),up=new Vector3(0,1,0);

test('Pier 26 Annex keeps the existing static tile, loading base and canopy clearances',()=>{
  assert.deepEqual(blocks.map(m=>m.name),['City block -3,-1']);
  assert.equal(windows.length,0);
  const front=root.getObjectByName('Pier 26 Annex street front');
  const bounds=new Box3().setFromObject(front,true);
  assert.ok(bounds.min.y>.11);
  // The seven B23 canopy medians are independent of the held dock datum.
  for(const [i,z] of [8.14,8.145,8.15,8.115,8.12,8.125,8.14].entries()){
    const u=7.5*(i+1);
    close(hit(at(u,-.75,1),down)?.point.y,height(z),.021*.06);
    close(hit(at(u,-.75,.20),up)?.point.y,.2809);
    assert.equal(hit(at(u,-.75,.10),down),undefined);
    close(hit(at(u,-8,.09),inside)?.distance,8*.06);
    close(hit(at(u,4.5,1),down)?.point.y,.41665);
    if(i)close(hit(at(u,22,1),down)?.point.y,.595);
  }
  // Upper deciles from mixed class 1/6 returns at T 1, outside the roof.
  for(const [u,z] of [[5,10.51],[10,10.548],[15,10.56],[30,10.532],[35,10.548],[45,10.566]]){
    close(hit(at(u,1,1),down)?.point.y,height(z),.06*.06);
  }
});

test('Pier 26 Annex has nine closed curtains, recessed steel windows and attached canopy ties',()=>{
  const depth=(u,z)=>hit(at(u,-6,height(z)),inside)?.distance/.06-6;
  for(let i=0;i<9;i++){
    const u=station(i+.5);
    close(depth(u+.24,9.6),1.504,.001);
    close(depth(u,9.6),1.092,.001);
    close(depth(u,6.46),-.066,.001);
    close(depth(u,5.321),-.087,.001);
    assert.ok(depth(station(i),6.46)<-.17);
  }
  for(let i=0;i<=9;i++){
    const u=station(i);
    // A section through the diagonal midway between the anchor plates.
    close(depth(u,8.989),.011-.022*Math.hypot(1,1.818/1.742),.001);
    close(depth(u+.062,9.85),.8955,.001);
    close(hit(at(u+.05,-.893,.35),down)?.point.y,height(8.164));
  }
});

test('Pier 26 Annex reads from the promenade and both registered N Judah cab eyes',async()=>{
  const ground=await readWalkGround();
  function visible(eye,u){
    for(const aim of [at(u+.24,1.504,height(9.60)),at(u,-.066,height(6.46))]){
      const h=hit(eye,aim.clone().sub(eye).normalize());
      close(h?.point.distanceTo(aim),0,.0001);
    }
  }
  for(let i=0;i<9;i++){
    const u=station(i+.5),eye=at(u,-8,0);
    close(ground(eye.x,eye.z),.031);
    visible(eye.setY(.031+walkingEyeHeight),u);
  }
  // Local sightlines with LRV4 placement at 481 and 1043.5 seconds.
  for(const eye of [new Vector3(-56.290745,.1848,-4.912746),new Vector3(-56.149481,.1848,-5.158043)]){
    visible(eye,station(4.5));
  }
  for(const t of [-8,-7.5])for(const sign of [-1,1]){
    const start=sign===1?7.5:52.5,yaw=Math.atan2(-along.x*sign,-along.z*sign);
    let foot=at(start,t,.031);
    for(let i=1;i<=900;i++){
      foot=moveWalk(ground,foot,yaw,1,0,.05/1.55);
      close(at(start+i*.05*sign,t,.031).distanceTo(foot),0);
    }
  }
  for(let u=7.5;u<=52.5;u+=7.5){
    const p=at(u,.5,0);
    assert.equal(ground(p.x,p.z),undefined);
  }
});
