import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {addFremontGarden,fremontGardenPoint,fremontGardenSeat} from '../app/199-fremont-garden.ts';
import {createPeople} from '../app/people.ts';
import {addSurveyBlocks} from '../app/survey-blocks.ts';
import {poetryGardenVisitorPose,updatePoetryGardenVisitor} from '../app/poetry-garden-visitor.ts';

test('a visitor sits on the Fremont slab, walks past the outcrop to the Howard sidewalk and returns',()=>{
  const garden=new THREE.Group();
  addFremontGarden(garden);
  const parts=[...garden.children.filter(o=>!o.userData.waterfrontPlant)];
  const entrance=fremontGardenPoint(42.9,17.3);
  addSurveyBlocks(geometry=>{
    geometry.computeBoundingBox();
    const mesh=new THREE.Mesh(geometry);
    const box=geometry.boundingBox;
    if(entrance.x>=box.min.x-.25&&entrance.x<=box.max.x+.25&&entrance.z>=box.min.z-.25&&entrance.z<=box.max.z+.25)
      parts.push(mesh);
    return mesh;
  });
  const ray=new THREE.Raycaster(undefined,new THREE.Vector3(0,-1,0),0,.12);
  function support(x,z){
    ray.ray.origin.set(x,.14,z);
    return ray.intersectObjects(parts).find(hit=>hit.face.normal.y>.8)?.point.y;
  }
  const people=createPeople(1,1);
  const seat=fremontGardenPoint(fremontGardenSeat.s,fremontGardenSeat.d,fremontGardenSeat.h);
  const rockPass=fremontGardenPoint(37.6,-7),viewer=[seat.x+1,seat.z+2];
  people.setViewer(...viewer);
  const matrix=new THREE.Matrix4();
  function part(name,index){
    people.group.getObjectByName(name).getMatrixAt(index,matrix);
    return new THREE.Vector3().setFromMatrixPosition(matrix);
  }
  let prev=poetryGardenVisitorPose(0),visitedRock=false,reachedHoward=false,returned=false;
  for(let frame=0;frame<=640;frame++){
    const t=frame/4,p=poetryGardenVisitorPose(t);
    assert.ok(Math.hypot(p.x-prev.x,p.z-prev.z)<.023,'continuous pace at '+t);
    assert.ok(Math.abs(Math.atan2(Math.sin(p.heading-prev.heading),Math.cos(p.heading-prev.heading)))<.86,'continuous turn at '+t);
    updatePoetryGardenVisitor(people,0,t,12,...viewer,-1);
    if(p.seated===1){
      assert.ok(Math.abs(support(p.x,p.z)-seat.y)<.001,'seated on the slab');
      assert.ok(Math.abs(part('Contour trousers',2).y-seat.y)<.004,'thigh at slab height');
      if(reachedHoward)returned=true;
    }
    for(let j=0;j<2;j++){
      const shoe=part('Shoes',j),ground=support(shoe.x,shoe.z);
      assert.ok(ground!==undefined&&shoe.y>=ground-.001&&shoe.y<ground+.015,'shoe over paving at '+t+': '+[shoe.x,shoe.y,shoe.z,ground]);
    }
    if(Math.hypot(p.x-rockPass.x,p.z-rockPass.z)<.035)visitedRock=true;
    if(visitedRock&&Math.hypot(p.x-entrance.x,p.z-entrance.z)<.025&&p.pace===0)reachedHoward=true;
    prev=p;
  }
  assert.ok(visitedRock&&reachedHoward&&returned);
  for(const [hour,x,z] of [[23,...viewer],[12,viewer[0]+30,viewer[1]]]){
    updatePoetryGardenVisitor(people,0,35,hour,x,z,-1);assert.ok(people.isHidden(0));
  }
  updatePoetryGardenVisitor(people,0,35,12,...viewer,-1);assert.equal(people.isHidden(0),false);
});
