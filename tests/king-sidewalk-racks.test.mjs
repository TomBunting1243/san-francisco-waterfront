import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {createKingSidewalkRacks} from '../app/king-sidewalk-racks.ts';
import {createLandscape} from '../app/landscape.ts';

const rack=createKingSidewalkRacks();
const {root}=createLandscape();
root.updateMatrixWorld(true);
const ray=new THREE.Raycaster();
const vertices=rack.geometry.getAttribute('position');

test('all four mounting plates sit on the King sidewalk, at all sixteen corners',()=>{
  const feet=new Map();
  for(let i=0;i<vertices.count;i++){
    const point=new THREE.Vector3().fromBufferAttribute(vertices,i);
    if(Math.abs(point.y-.045)<1e-7)feet.set(point.toArray().join(),point);
  }
  assert.equal(feet.size,16);
  // Start below the flange top so it cannot count as its own pavement.
  for(const point of feet.values()){
    ray.set(point.clone().add(new THREE.Vector3(0,.0002,0)),new THREE.Vector3(0,-1,0));
    ray.far=2;
    const hit=ray.intersectObject(root,true)[0];
    assert.ok(hit&&hit.face.normal.y>.99&&Math.abs(hit.point.y-point.y)<1e-6);
  }
  const box=new THREE.Box3().setFromObject(rack);
  assert.ok(Math.abs((box.max.y-box.min.y)/.06-.873125)<.001);
  assert.ok(vertices.count/3<=300);
  assert.ok(!Array.isArray(rack.material));
});

test('both hoop crowns are exposed from the registered King approach in each direction',()=>{
  for(const [x,z,dx,dz] of [
    [-97.888005,-51.836288,.15219545,.98835042], // west 507 m
    [-96.898272,-48.151228,-.14848507,-.98891465], // east 2245 m
  ]){
    const eye=new THREE.Vector3(x,.175,z);
    const camera=new THREE.PerspectiveCamera(55,1280/720,.01,200);
    camera.position.copy(eye);
    camera.lookAt(x+dx,eye.y,z+dz);
    camera.updateMatrixWorld();
    for(const offset of [-1.25,1.25]){
      const crown=new THREE.Vector3(offset,.873125-.0254,0)
        .multiplyScalar(.06).applyAxisAngle(new THREE.Vector3(0,1,0),-1.416)
        .add(new THREE.Vector3(-96.055990,.045,-50.194505));
      const ndc=crown.clone().project(camera);
      assert.ok(Math.abs(ndc.x)<1&&Math.abs(ndc.y)<1&&Math.abs(ndc.z)<1);
      ray.set(eye,crown.clone().sub(eye).normalize());
      ray.far=eye.distanceTo(crown)+.001;
      const actual=ray.intersectObject(root,true)[0],expected=ray.intersectObject(rack)[0];
      assert.equal(actual?.object.name,'City block -5,-3');
      assert.ok(expected&&actual.point.distanceTo(expected.point)<1e-6);
    }
  }
});

test('no Walk span can reach or cross either King fixture, even at the maximum controller step',async()=>{
  const {inflateSync}=await import('node:zlib');
  const {default:survey}=await import('../public/data/embarcadero-walk.json',{with:{type:'json'}});
  const {createKingPaystation}=await import('../app/king-paystation.ts');
  const {readWalkGround,moveWalk}=await import('../app/waterfront-walk.ts');
  const ground=await readWalkGround();
  const bytes=inflateSync(Buffer.from(survey.data,'base64'));
  const bounds=[rack,createKingPaystation()].map(mesh=>new THREE.Box3().setFromObject(mesh));
  let cursor=0;
  const nearest=[Infinity,Infinity];
  for(let row=0;row<survey.count;row++){
    const x=survey.first+row*survey.step,count=bytes.readUInt16LE(cursor);
    cursor+=2;
    for(let i=0;i<count;i++,cursor+=8){
      const z=bytes.readInt16LE(cursor)*survey.step,end=z+bytes.readUInt16LE(cursor+2)*survey.step;
      for(const [j,{min,max}] of bounds.entries()){
        const gap=Math.hypot(Math.max(0,min.x-x-survey.step,x-max.x),Math.max(0,min.z-end,z-max.z));
        nearest[j]=Math.min(nearest[j],gap);
      }
    }
  }
  assert.equal(cursor,survey.faceOffset);
  // Fail on a future extension into the fixture area until it has a new clearance bake.
  const limit=moveWalk(()=>0,{x:0,y:0,z:0},0,-1,0,1).z;
  assert.ok(limit>0&&limit<.012);
  for(const [i,box] of bounds.entries()){
    assert.ok(nearest[i]>limit+.06,'insufficient fixture clearance');
    const center=box.getCenter(new THREE.Vector3());
    assert.equal(ground(center.x,center.z),undefined);
    let foot={x:-95.43,z:-45.19,y:ground(-95.43,-45.19)};
    assert.ok(Number.isFinite(foot.y));
    for(let n=0;n<150;n++){
      foot=moveWalk(ground,foot,Math.atan2(foot.x-center.x,foot.z-center.z),1,0,.12);
      assert.ok(Math.hypot(foot.x-center.x,foot.z-center.z)>=nearest[i]-1e-7);
    }
  }
});
