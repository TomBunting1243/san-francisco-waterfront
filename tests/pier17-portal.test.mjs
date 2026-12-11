import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {createLandscape} from '../app/landscape.ts';

const world=createLandscape();
world.root.updateMatrixWorld(true);
const solids=world.architectureChunks.flatMap(chunk=>{
  const meshes=[];
  chunk.traverse(mesh=>{
    if(!mesh.isMesh)return;
    mesh.geometry.computeBoundingBox();
    const bounds=mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
    if(bounds.max.x>=48&&bounds.min.x<=52&&bounds.min.z<14.5&&bounds.max.z>-.7)meshes.push(mesh);
  });
  return meshes;
});
const wallZ=x=>-.426+(x-49.022)*.044/2.597;
function frontDepth(x,y){
  const z=wallZ(x),ray=new THREE.Raycaster(new THREE.Vector3(x,y,z-.14),new THREE.Vector3(0,0,1),0,.24);
  return ray.intersectObjects(solids,false)[0]?.point.z-z;
}

test('the two Pier 17 sliders enclose a recessed rectangular shutter, with a closed head and raised gable',()=>{
  for(const x of [50.439,50.655,50.871])for(const y of [.065,.19,.333]){
    const depth=frontDepth(x,y);
    assert.ok(depth>.036&&depth<.047,`shutter depth at ${x}, ${y}: ${depth}`);
  }
  for(const x of [50.23,51.08])assert.ok(frontDepth(x,.19)<-.012);
  for(const y of [.35,.48,.53,.568,.66,.74])assert.ok(Math.abs(frontDepth(50.68,y))<.08);
});

test('both jambs and the center threshold meet the deck through the full portal recess',()=>{
  for(const x of [50.435,50.655,50.875])for(const dz of [-.03,-.01,.001,.025,.04]){
    const ray=new THREE.Raycaster(new THREE.Vector3(x,.11,wallZ(x)+dz),new THREE.Vector3(0,-1,0),0,.20);
    const hit=ray.intersectObjects(solids,false)[0];
    assert.ok(hit&&Math.abs(hit.point.y-.060)<1e-5);
  }
});

// Local cross-section U increases north, V toward the bay. These are independent
// survey stations in the original atlas coordinate system.
const station=(u,y,v)=>new THREE.Vector3(u-.0175*(v-8.45),y,v+.0175*(u-50.53));
const cast=(u,y,v,dx,dy,dz,far=1.6)=>new THREE.Raycaster(
  station(u,y,v),new THREE.Vector3(dx-.0175*dz,dy,dz+.0175*dx).normalize(),0,far
).intersectObjects(solids,false)[0];
const top=(u,v)=>cast(u,1.4,v,0,-1,0)?.point.y;
function near(actual,wanted,tol){
  assert.ok(Math.abs(actual-wanted)<tol,`expected ${wanted} ±${tol}, got ${actual}`);
}

test('Pier 17 folds down into the addition and back up to the measured monitor across the entire shed',()=>{
  // USGS CA_SanFrancisco_1_B23, apron at 3.66 m NAVD88. Allow ~20 cm
  // for local roof variation and the survey registration.
  for(const v of [.15,2.7,5.1,5.8,6.5,7.2,7.9,8.45,9.2,9.9,10.6,11.35,11.7,13.32]){
    for(const [u,height] of [[49.1,v<5.36?.468:.477],[49.635,.441],[50,.557],
      [50.54,.863],[51.1,.551],[51.43,.466]])near(top(u,v),height,.012);
  }
  near(top(50.54,-.18),.755,.012);
  near(top(50.54,13.645),.863,.012);
  assert.ok(top(50.54,13.84)>.95);
  assert.ok(top(49.10,13.7)<.10);
  assert.ok(top(50.54,14.05)<.10);
});

test('the low strip shelters an open south apron and stops short of the stepped head',()=>{
  for(const v of [-.15,1.2,5.1,8.45,11.7,12.1]){
    near(top(48.66,v),.381,.01);
    near(cast(48.66,.24,v,0,-1,0)?.point.y,.06,.00001);
    const soffit=cast(48.66,.24,v,0,1,0);
    assert.ok(soffit&&soffit.point.y>.327&&soffit.point.y<.38);
    for(const y of [.14,.245])near(cast(48.62,y,v,1,0,0)?.distance,.205,.039);
  }
  assert.ok(top(48.66,12.7)<.15);
  assert.equal(cast(48.66,.17,-.28,0,0,1,12.52),undefined);
});

test('the bay doors, their rail, the glazed return and the north sliders stand clear of the core',()=>{
  for(const u of [50.43,50.65]){
    const leaf=cast(u,.20,14.25,0,0,-1),rail=cast(u,.37,14.25,0,0,-1);
    near(leaf?.distance,.311,.012);
    assert.ok(rail&&rail.distance<leaf.distance-.012);
  }
  near(cast(49.1,.23,14.25,0,0,-1)?.distance,.686,.009);
  near(cast(48.95,.23,14.25,0,0,-1)?.distance,.673,.005);
  near(cast(50,.23,14.25,0,0,-1)?.distance,.327,.005);
  near(cast(49.48,.27,13.715,1,0,0)?.distance,.197,.007);
  for(const v of [.25,4.66,8.3,13.43]){
    near(cast(51.8,.23,v,-1,0,0)?.distance,.316,.021);
    near(cast(51.8,.373,v,-1,0,0)?.distance,.295,.019);
    near(cast(51.8,.74,v,-1,0,0)?.distance,1.065,.015);
    near(cast(49.9,.74,v,1,0,0)?.distance,.45,.015);
  }
});

test('the west high lights sit behind their frames and the mast rises from the street gable',()=>{
  for(const x of [49.26,49.56,49.68]){
    near(frontDepth(x,.284),-.009,.006);
    assert.ok(frontDepth(x,.326)<-.015);
  }
  assert.ok(top(50.535,-.32)>1.11);
});

test('Pier 17 south return has a recessed five-light bay between measured solid shoulders',()=>{
  const wall=v=>cast(48.61,.155,v,1,0,0)?.distance;
  for(const v of [12.42,12.78,13.44,13.52])near(wall(v),.215,.005);
  for(const v of [12.916,12.968,13.04,13.14,13.24,13.34])near(wall(v),.245,.005);
  for(const v of [12.94,13.09,13.19,13.29])assert.ok(wall(v)<.229);
  for(const v of [12.94,13.14,13.34]){
    near(cast(48.61,.34,v,1,0,0)?.distance,.215,.005);
    near(cast(48.61,.282,v,1,0,0)?.distance,.236,.006);
  }
});
