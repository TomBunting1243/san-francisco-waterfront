import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {add199Fremont} from '../app/199-fremont.ts';
import {addFremontGarden,fremontGardenPoint as point,fremontGardenSeat} from '../app/199-fremont-garden.ts';
import {addSurveyBlocks} from '../app/survey-blocks.ts';
import {addTownHall} from '../app/town-hall.ts';
import {harborBuilding} from '../app/harbor-architecture.ts';
import {mappedBuildings} from '../app/sf-map.ts';
import {driverPose} from '../app/driver-rides.ts';

const world=new THREE.Group();
add199Fremont({id:192883913},world,[]);
addTownHall({id:192883914},world,[]);
world.add(harborBuilding(mappedBuildings.find(b=>b.id===445566153)).root);
const civic=[];
addSurveyBlocks((g,c,x,y,z)=>{
  const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial());m.position.set(x,y,z);civic.push(m);world.add(m);return m;
});
world.updateMatrixWorld(true);
const walk=world.getObjectByName('199 Fremont / Poetry Garden walk and seat stones');
const trees=world.getObjectsByProperty('name','Poetry Garden birch stem');
const down=new THREE.Vector3(0,-1,0);
function hits(s,d,h,parts=world.children){
  return new THREE.Raycaster(point(s,d,h),down,0,.06*(h+.6)).intersectObjects(parts,true);
}
test('both garden entrances join the municipal sidewalk and the visitor can pass the granite and reach the seat',()=>{
  // Stay inside the two entrances and trace the published aisle on both
  // sides of the walker. Overlapping municipal polygons at the joints would
  // appear as two distinct owners at nearly the same height.
  const path=[[42.9,17.3],[42.9,13],[42.8,1],[40.5,-4.1],[37.6,-7],[35.2,-5.5],
    [33,-1.4],[30.4,0],[20,0],[10,0],[7.75,0],[7.75,-1.75]];
  const paths=[path,[[-2,0],[3,0],[7.75,-1.75]]];
  for(const knots of paths)for(let i=1;i<knots.length;i++){
    const [s0,d0]=knots[i-1],[s1,d1]=knots[i],length=Math.hypot(s1-s0,d1-d0);
    const n=Math.ceil(length/.19);
    for(let j=0;j<=n;j++)for(const w of [-.28,0,.28]){
      const s=THREE.MathUtils.lerp(s0,s1,j/n)-w*(d1-d0)/length;
      const d=THREE.MathUtils.lerp(d0,d1,j/n)+w*(s1-s0)/length;
      const top=hits(s,d,1.2),grade=point(s,d).y;
      assert.ok(top[0]&&Math.abs(top[0].point.y-grade)<.0002,'aisle at '+[s,d]+' grade '+top[0]?.point.y);
      const owners=new Set(top.filter(v=>Math.abs(v.point.y-grade)<.0002).map(v=>v.object));
      assert.equal(owners.size,1,'duplicate floor '+[s,d]);
    }
  }
  const {s,d,h}=fremontGardenSeat;
  assert.ok(Math.abs(hits(s,d,1)[0].point.y-point(s,d,h).y)<.0001);
  assert.equal(trees.length,6);
  const pavement=hits(s,d,1,[walk]);assert.equal(pavement[0].object,walk);
});
test('survey crest stands above the court and the Howard entry is visible from the normal ride',()=>{
  const pavement=point(37.9,-11.66).y,stone=hits(37.988,13.945-26.073,6,[walk])[0];
  assert.ok(Math.abs((stone.point.y-pavement)/.06-4.9)<.04);
  for(const [s,d] of [[35.6,-11.66],[40.2,-13.9],[37.9,-14.0],[37.9,-9.46]])
    assert.ok(hits(s,d,6,[walk])[0].point.y<point(s,d,.55).y);
  const pose=driverPose('bridge',258),eye=new THREE.Vector3(pose.eye.x,pose.eye.y,pose.eye.z);
  const forward=new THREE.Vector3(pose.look.x,pose.look.y,pose.look.z).sub(eye).setY(0).normalize();
  for(const [s,d] of [[42.9,13.2],[42.9,10.75]]){
    const target=point(s,d),delta=target.clone().sub(eye);
    assert.ok(forward.angleTo(delta.clone().setY(0))<32*Math.PI/180);
    const visible=new THREE.Raycaster(eye,delta.normalize()).intersectObjects(world.children,true)[0];
    assert.ok(visible?.object===walk&&visible.point.distanceTo(target)<.0002,'obscured Howard paving '+[s,d]);
  }
});

test('Big Bertha has a projecting warm split and recessed gray shoulder facing the stone trail',()=>{
  const front=(x,n,h)=>point(37.9+.6*x+.8*n,-11.655-.8*x+.6*n,h);
  function exposure(x,h){
    const from=front(x,5,h),axis=front(x,0,h).sub(from).normalize();
    const hit=new THREE.Raycaster(from,axis,0,.38).intersectObject(walk)[0];
    assert.ok(hit,'missing granite face');
    const tint=new THREE.Color().fromBufferAttribute(walk.geometry.attributes.color,hit.face.a);
    return {depth:5-hit.distance/.06,tint};
  }
  for(const [height,lipX,cleftX] of [[3.35,.64,.8],[4.0,.70,.84]]){
    const lip=exposure(lipX,height),cleft=exposure(cleftX,height),cheek=exposure(1.12,height);
    assert.ok(lip.depth-cleft.depth>.34&&cheek.depth-cleft.depth>.11);
    assert.ok(cleft.tint.g<lip.tint.g*.6,'the shadowed break should read across the trail');
  }
  const warm=exposure(-.5,3.35).tint,gray=exposure(1.4,3.35).tint;
  assert.ok(warm.r/warm.b>1.9&&gray.r/gray.b<1.24);
  // Two distinct classified returns on the crest, 4.89–4.93 m above the terrace.
  for(const [u,v] of [[37.988,26.073],[38.195,25.709]]){
    const d=13.945-v;
    const crest=hits(u,d,6,[walk])[0];
    assert.ok(Math.abs((crest.point.y-point(u,d).y)/.06-4.91)<.07);
  }
});

test('the six birches retain their branches and thin to sparse leaf sprays in winter',()=>{
  const seasonal=[1,7,11].map(month=>{
    const group=new THREE.Group();
    addFremontGarden(group,month);
    return ['stem','foliage'].map(kind=>group.getObjectsByProperty('name','Poetry Garden birch '+kind)
      .map(mesh=>mesh.geometry.index.count));
  });
  const [winter,summer,autumn]=seasonal;
  assert.equal(winter[0].length,6);
  assert.deepEqual(winter[0],summer[0]);
  assert.deepEqual(autumn[0],summer[0]);
  for(let i=0;i<6;i++){
    assert.ok(winter[1][i]>0&&winter[1][i]<summer[1][i]/4);
    assert.ok(winter[1][i]<autumn[1][i]&&autumn[1][i]<summer[1][i]);
  }
});

test('lettering in the gray paving strip shares one ground surface with the stone',()=>{
  const ink=new THREE.Color('#53534e'),color=new THREE.Color();let marks=0;
  for(let s=7.581;s<10.15;s+=.0327)for(let d=-.0291;d<.041;d+=.0107){
    const faces=hits(s,d,.12,[walk]);
    assert.equal(faces.length,1,'floor surface at '+[s,d]);
    assert.ok(Math.abs(faces[0].point.y-point(s,d).y)<.0002);
    color.fromBufferAttribute(walk.geometry.attributes.color,faces[0].face.a);
    if(Math.abs(color.r-ink.r)<.0001)marks++;
  }
  assert.ok(marks>15,'inlaid letters should remain in the paving');
});
