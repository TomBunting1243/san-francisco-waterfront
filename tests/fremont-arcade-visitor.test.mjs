import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {add215Fremont} from '../app/215-fremont.ts';
import {arcadePoint} from '../app/fremont-arcade-frame.ts';
import {arcadeVisitorPose,updateArcadeVisitor} from '../app/fremont-arcade-visitor.ts';
import {createPeople} from '../app/people.ts';

test('the arcade visitor looks through both shopfronts and plants each shoe on the five treads',()=>{
  const place=new T.Group();add215Fremont({id:192883909},place,[]);place.updateMatrixWorld(true);
  const people=createPeople(1),shoes=people.group.getObjectByName('Shoes'),m=new T.Matrix4();
  const eye=arcadePoint(5,-3,1.6),ground=new T.Raycaster(undefined,new T.Vector3(0,-1,0),0,.16);
  const waiting=new Set(),steps=new Set();
  let previous=arcadeVisitorPose(-.1),returned=false;
  people.setViewer(eye[0],eye[2]);
  for(let i=0;i<830;i++){
    const t=i*.1,v=arcadeVisitorPose(t);
    assert.ok(Math.hypot(v.x-previous.x,v.z-previous.z)<.0076);
    assert.ok(Math.abs(v.bodyY-previous.bodyY)<.0035);
    if(v.standing){
      const look=arcadePoint(v.s,4,1.6);
      const facing=Math.cos(v.heading)*(look[0]-v.x)+Math.sin(v.heading)*(look[2]-v.z);
      if(facing>.13)waiting.add(v.s.toFixed(1));
      if(waiting.size===2&&v.s<4)returned=true;
    }
    if(v.s>6.10&&v.s<7.75)steps.add(Math.round((v.y-.045)/.009));
    updateArcadeVisitor(people,0,t,12,eye[0],eye[2],-1);
    for(const j of [0,1]){
      shoes.getMatrixAt(j,m);const x=m.elements[12],y=m.elements[13],z=m.elements[14];
      ground.ray.origin.set(x,.146,z);
      const support=ground.intersectObject(place.children[0],false)[0];
      assert.ok(support?.face.normal.y>.98,'both feet stay over the walkway');
      assert.ok(y>=support.point.y-1e-5&&y<support.point.y+.021,'shoe to tread at '+t);
    }
    previous=v;
  }
  assert.deepEqual([...steps].sort(),[1,2,3,4,5]);assert.ok(returned);
  updateArcadeVisitor(people,0,1,22,eye[0],eye[2],-1);assert.ok(people.isHidden(0));
  updateArcadeVisitor(people,0,1,12,10,10,-1);assert.ok(people.isHidden(0));
  updateArcadeVisitor(people,0,1,12,eye[0],eye[2],-1);assert.ok(!people.isHidden(0));
});
