import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {bakeRigidChunk} from '../app/city-blocks.ts';
import {moveWalk,readWalkGround,walkingEyeHeight} from '../app/waterfront-walk.ts';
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
    // Glass-edge glint, recessed backing and low reflected strip are distinct.
    close(depth(cx-.42,1.5).distance/scale,6.25,.01);
    close(depth(cx,1.5).distance/scale,7.40,.01);
    close(depth(cx,.65).distance/scale,7.04,.01);
    for(const y of [.38,2.38])close(depth(cx+(i%2?-.47:.47),y).distance/scale,6.14,.01);
    close(depth(cx+.50,1.5).distance/scale,6.235,.01);
    close(depth(cx,3).distance/scale,6.19,.012);
  }
  for(const x of [-3.56,3.56])close(depth(x,1.5).distance/scale,6.32,.01);
});
test('recess follows the arch up to its glazed crown and returns to stucco on both sides',()=>{
  for(const x of [-2.6,.12,2.6])close(depth(x,5.5).distance/scale,6.32,.01);
  close(depth(.12,7.20).distance/scale,6.32,.01);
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

test('the July 2022 fanlight has eight panes across the spring, seven joints and one transverse rail',()=>{
  const pigments=new Set();
  for(let i=-3;i<=3;i++)close(depth(i,4.20).distance/scale,6.27,.01);
  for(let i=-4;i<4;i++){
    close(depth(Math.max(-3.3,Math.min(3.3,i+.5)),5.16).distance/scale,6.27,.01);
    const hit=depth(i+.5,4.2);
    close(hit.distance/scale,6.32,.01);
    const colors=hit.object.geometry.getAttribute('color');
    assert.ok(colors);
    pigments.add(new THREE.Color().fromBufferAttribute(colors,hit.face.a).getHex());
  }
  assert.ok(pigments.size>=6);
});

test('a connected public Walk passes the lobby, with clear sight through the closed leaves and no interior access',async()=>{
  const ground=await readWalkGround();
  let foot={x:axis-.54,z:-1.6,y:ground(axis-.54,-1.6)};
  for(const direction of [1,-1]){
    for(let i=0;i<120;i++){
      foot=moveWalk(ground,foot,-Math.PI/2,direction,0,.1);
      close(foot.y,.054,.00001);
    }
    close(foot.x,axis+(direction===1?.576:-.54),.00001);
  }
  for(let i=0;i<6;i++){
    const x=(i-2.5)*1.04;
    const eye=at(x,0,4.5);
    eye.y=ground(eye.x,eye.z)+walkingEyeHeight;
    close(eye.y,.153,.00001);
    const ray=new THREE.Raycaster(eye,new THREE.Vector3(0,0,-1).applyQuaternion(rotation));
    close(ray.intersectObject(result.root,true)[0].distance/scale,6.90,.01);
    const inside=at(x,0,-1.60);
    assert.equal(ground(inside.x,inside.z),undefined);
  }
});

test('sidelight circles sit ahead of both panes and the fanlight closes the recess without folded triangles',()=>{
  for(const sign of [-1,1]){
    close(depth(sign*3.57,1.31).distance/scale,6.32,.01);
    close(depth(sign*3.57,1.55).distance/scale,6.294,.003);
  }
  const panel=depth(.32,4.1).object;
  const {position,normal}=panel.geometry.attributes;
  for(let i=0;i<position.count;i++){
    close(position.getZ(i),-1.32,.00001);
    close(normal.getZ(i),1,.00001);
  }
  // Compare the actual infill to the same 24-chord crown as the reveal.
  const area=new THREE.Triangle(),index=panel.geometry.index;
  let total=0;
  for(let i=0;i<index.count;i+=3){
    area.setFromAttributeAndIndices(position,index.getX(i),index.getX(i+1),index.getX(i+2));
    assert.ok(area.getNormal(new THREE.Vector3()).z>.999);
    total+=area.getArea();
  }
  close(total,8.02*(3.31-3.19)+12*4.01**2*Math.sin(Math.PI/24),.00001);
});

test('street spill picks up the Pier 15 arch and fanlight pigment without lighting the lobby or walk',()=>{
  const material=new THREE.MeshStandardMaterial({vertexColors:true});
  const packed=bakeRigidChunk('Pier 15 entry',result.root.getObjectsByProperty('isMesh',true),material);
  const {signLight,position,color}=packed.geometry.attributes;
  assert.ok(signLight,'exterior reflection is present in the ordinary city bake');
  const inverse=rotation.clone().invert(),local=new THREE.Vector3(),origin=at(0,0,0);
  let trim=0,glass=0,shadow=0,ground=0;
  for(let i=0;i<position.count;i++){
    local.fromBufferAttribute(position,i).sub(origin).applyQuaternion(inverse).divideScalar(scale);
    const {x,y,z}=local;
    const light=[signLight.getX(i),signLight.getY(i),signLight.getZ(i)];
    const peak=Math.max(...light);
    // No channel can create white light over a dark or missing pigment.
    for(const [j,c] of [color.getX(i),color.getY(i),color.getZ(i)].entries())assert.ok(light[j]<=.151*c+1e-6);
    if(z< -1.40&&Math.abs(x)<3.15&&y>.25&&y<2.7){
      assert.equal(peak,0);shadow++;
    }
    if(Math.abs(y)<.001&&z>1){assert.equal(peak,0);ground++;}
    if(Math.abs(z-.16)<.001&&Math.abs(x)<5.1&&y>3&&peak>.035)trim++;
    if(Math.abs(z+1.32)<.001&&Math.abs(x)<2&&y>3.25&&y<6.3&&peak>.015)glass++;
  }
  // A lit corner on a long stucco triangle would smear up to the gable.
  const indices=packed.geometry.index.array;
  for(let i=0;i<indices.length;i+=3){
    const face=indices.subarray(i,i+3);
    if(face.some(j=>signLight.getX(j)>0)){
      for(const j of face)assert.ok(position.getY(j)<.054+9.1*scale&&Math.abs(position.getX(j)-axis)<5.1*scale,'spill remains on the arch');
    }
  }
  assert.ok(trim>10&&glass>30&&shadow>0&&ground>0,JSON.stringify({trim,glass,shadow,ground}));
});
