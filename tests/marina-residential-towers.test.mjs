import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import font from '../app/harbor-font.json' with {type:'json'};
import {createSouthBeach,southBeach} from '../app/south-beach.ts';

const {root}=createSouthBeach(new FontLoader().parse(font));
root.updateMatrixWorld(true);
for(const [id,wing,terrace,peak,balcony,points] of [
  [288647982,28.23,38.86,46.36,31,[[-83.6218,-33.3415],[-85.3253,-34.8764],[-84.579,-34.831],[-83.98619,-34.99301]]],
  [288648571,27.91,41.17,48.54,24,[[-85.1711,-38.4032],[-87.1956,-39.8016],[-86.133,-39.82],[-85.53419,-39.94178]]],
]){
  const tower=root.getObjectByName('Marina Apartments residential tower '+id);
  test(id+' has two lower roofs, an upper terrace and a separate pitched crown',()=>{
    for(const [i,[x,z]] of points.entries()){
      const hit=new THREE.Raycaster(new THREE.Vector3(x+.001,4,z),new THREE.Vector3(0,-1,0)).intersectObject(root,true)[0];
      assert.equal(hit?.object,tower,i+' first surface');
      assert.ok(Math.abs(hit.point.y-([wing,wing,terrace,peak][i]-3.88)*.06)<.006);
    }
  });
  test(id+' balcony rail fronts an open volume with a solid back and floor',()=>{
    const p=southBeach.buildings.find(b=>b.id===id).p,a=p[balcony],b=p[balcony+1];
    const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const area=p.slice(1).reduce((sum,q,i)=>sum+p[i][0]*q[1]-q[0]*p[i][1],0);
    const normal=new THREE.Vector3((b[1]-a[1])/length,0,(a[0]-b[0])/length).multiplyScalar(Math.sign(area));
    const mid=new THREE.Vector3(a[0]*.58+b[0]*.42,0,a[1]*.58+b[1]*.42);
    const h=(wing-3.88)*.06*4/7;
    function first(y){
      const origin=mid.clone().addScaledVector(normal,.18);origin.y=y;
      return new THREE.Raycaster(origin,normal.clone().negate(),0,.4).intersectObject(root,true)[0];
    }
    assert.equal(first(h+.061)?.object,tower);
    assert.ok(Math.abs(first(h+.061).distance-(.18-.073))<.002);
    assert.ok(first(h+.085).distance>.17);
    const eye=mid.clone().addScaledVector(normal,.04);eye.y=h+.09;
    const floor=new THREE.Raycaster(eye,new THREE.Vector3(0,-1,0)).intersectObject(root,true)[0];
    assert.equal(floor.object,tower);assert.ok(Math.abs(floor.point.y-h)<.001);
  });
}
test('each upper tower has its measured pair of narrow blades',()=>{
  for(const [id,z,centers] of [[288647982,43.54,[[-83.72407,-33.78696],[-85.20755,-34.87057]]],
    [288648571,45.86,[[-85.27802,-38.73149],[-86.74564,-39.81381]]]]){
    for(const [x,v] of centers){
      const [hit]=new THREE.Raycaster(new THREE.Vector3(x,4,v),new THREE.Vector3(0,-1,0)).intersectObject(root,true);
      assert.equal(hit.object,root.getObjectByName('Marina Apartments residential tower '+id));
      assert.ok(Math.abs(hit.point.y-(z-3.88)*.06)<.001);
    }
  }
});
