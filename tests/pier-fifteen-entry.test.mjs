import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import {pierFifteenShellPlan} from '../app/pier-fifteen-entry.ts';
import fontData from '../app/harbor-font.json' with {type:'json'};
import {mappedBuildings,footprintGeometry} from '../app/sf-map.ts';
import {referenceArchitecture,refineReferenceMassing} from '../app/reference-architecture.ts';

// Build the ordinary reference group and underlying mapped shell together.
const [pier]=refineReferenceMassing([mappedBuildings.find(b=>b.id===25478444)]);
const result=referenceArchitecture(pier,mappedBuildings,new FontLoader().parse(fontData));
const shell=new THREE.Mesh(footprintGeometry(pierFifteenShellPlan(pier.p),pier.h),new THREE.MeshStandardMaterial());
result.root.add(shell);result.root.updateMatrixWorld(true);
const axis=44.493,scale=.06,yaw=Math.PI-Math.atan(.025);
const rotation=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),yaw);
const at=(x,y,z)=>new THREE.Vector3(x,y,z).multiplyScalar(scale).applyQuaternion(rotation).add(new THREE.Vector3(axis,.054,-1.330));
const depth=(x,y)=>new THREE.Raycaster(at(x,y,5),new THREE.Vector3(0,0,-1).applyQuaternion(rotation)).intersectObject(result.root,true)[0];
const close=(actual,wanted,tol)=>assert.ok(Math.abs(actual-wanted)<tol,`expected ${wanted} ±${tol}, got ${actual}`);
test('six glazed leaves have distinct surrounding stiles and a common recessed door head',()=>{
  for(let i=0;i<6;i++){
    const cx=(i-2.5)*1.04;
    close(depth(cx,1.5).distance/scale,6.21,.035);
    close(depth(cx+.50,1.5).distance/scale,6.235,.01);
    close(depth(cx,3).distance/scale,6.19,.012);
  }
  for(const x of [-3.56,3.56])close(depth(x,1.5).distance/scale,6.32,.01);
});
test('recess follows the arch up to its glazed crown and returns to stucco on both sides',()=>{
  for(const x of [-2.6,0,2.6])close(depth(x,5.5).distance/scale,6.32,.01);
  close(depth(0,7.20).distance/scale,6.32,.01);
  for(const sign of [-1,1]){
    const reveal=depth(sign*4.12,2).distance/scale;
    assert.ok(reveal>5&&reveal<6.32);
    close(depth(sign*4.73,2).distance/scale,4.84,.01);
  }
  close(depth(0,9.42).distance/scale,5,.01);
  assert.ok(result.windows.every(p=>!p.w||p.z>-.9||Math.abs(p.x-axis)>.575));
});
test('the entrance slab supports every door from the mapped promenade edge to the sill',()=>{
  for(const x of [-3.5,-2.6,-1.56,-.52,.52,1.56,2.6,3.5]){
    for(const z of [-1.10,-.05,1.3,2.05]){
      const hit=new THREE.Raycaster(at(x,1,z),new THREE.Vector3(0,-1,0)).intersectObject(result.root,true)[0];
      close(hit?.point.y,.054,.00001);
    }
  }
});
test('both wing cornices meet the surveyed shoulder across the full return',()=>{
  for(const side of [-1,1])for(const step of [.001,.005,.009,.020,.045,.075,.105]){
    const x=44.493+side*(.576+step);
    // The whole cap retreats gently into the facade. Probe the center of its
    // physical depth from above to catch a missing piece at either shoulder.
    const z=-1.330+.025*(x-44.493)+.020-.18*step;
    const hits=new THREE.Raycaster(new THREE.Vector3(x,.70,z),new THREE.Vector3(0,-1,0),0,.10).intersectObject(result.root,true);
    close(hits[0]?.point.y,.6795,.0002);
  }
});
