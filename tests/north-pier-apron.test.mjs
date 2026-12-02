import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {createLandscape} from '../app/landscape.ts';

const world=createLandscape();
world.root.updateMatrixWorld(true);
const meshes=[];
for(const group of [...world.architectureChunks,world.relief.root]){
  group.traverse(m=>{
    if(!m.isMesh)return;
    m.geometry.computeBoundingBox();
    const bounds=m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld);
    if(bounds.max.x>=48&&bounds.min.x<=68&&bounds.max.z>=-1.6&&bounds.min.z<=1)meshes.push({m,bounds});
  });
}
function ground(x,z,start=.074){
  const ray=new THREE.Raycaster(new THREE.Vector3(x,start,z),new THREE.Vector3(0,-1,0),0,.2);
  return ray.intersectObjects(meshes.filter(m=>ray.ray.intersectsBox(m.bounds)).map(m=>m.m),false)[0]?.point.y;
}
function near(x,z,expected,tolerance=.001,start){
  const y=ground(x,z,start);
  assert.ok(Math.abs(y-expected)<tolerance,`(${x}, ${z}) expected ${expected}, got ${y}`);
}

test('the apron meets the promenade, Pier 17 deck, coping and working deck at their distinct levels',()=>{
  for(const [x,walk,end,finish] of [[50.655,-1.357882,-.450902,.060],[53.06,-1.30943,-.43114,.022],[55.34,-1.26349,-.24898,.040]]){
    for(const dz of [-.002,.002]){
      near(x,walk+dz,.054);
      near(x,end+dz,finish);
    }
    for(let i=1;i<=16;i++){
      const y=ground(x,walk+(end-walk)*i/17);
      assert.ok(y>=Math.min(.054,finish)-.0005&&y<=Math.max(.054,finish)+.0005);
    }
  }
  near(55.78,-.34,.05,.015);
  // Greenwich curb 3802059 to public walk, tied to the existing apron.
  near(63.655491,-1.337072,.0405);
  near(63.649,-1.198,.05067);
  near(63.657832,-1.172869,.0525);
  near(63.659293,-1.097142,.054);
});

test('the two closures have continuous ground support through their jambs, with the café approach connected',()=>{
  for(const [x,z,y] of [[56.93,-1.050506,.0615],[62.92,-1.030034,.060]]){
    for(const dx of [-.28,0,.28])for(const dz of [-.012,0,.008]){
      near(x+dx,z+dz,y,.003,y+.005);
    }
  }
  for(const [x,z] of [[64.58,-1.025],[65.32,-1],[66.12,-1],[67.437,-1.009]]){
    assert.ok(ground(x,z)>.05,`(${x}, ${z}): ${ground(x,z)}`);
  }
});
