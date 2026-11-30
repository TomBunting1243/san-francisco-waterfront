import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {createEastCutRally,eastCutBall,eastCutStroke,rallyPeriod} from '../app/east-cut-rally.ts';
import {eastCutPlayingPoint} from '../app/east-cut-crossing.ts';
import {createPeople} from '../app/people.ts';

const vec=p=>new THREE.Vector3(...p);
const floor=vec(eastCutPlayingPoint(0,0));
const length=vec(eastCutPlayingPoint(1,0)).sub(floor).normalize();
const width=vec(eastCutPlayingPoint(0,1)).sub(floor).normalize();
const stroke=rallyPeriod/8,eps=1e-6;
test('the rally bounces once in the opposite court, clears the net and returns to the paddle',()=>{
  for(let i=0;i<8;i++){
    const t=i*stroke,player=eastCutStroke(t,i%2),contact=vec(eastCutBall(t));
    assert.ok(Math.abs(contact.distanceTo(vec(player.sweet))-.06*(.037+.012))<.00001);
    assert.ok(player.grip.distanceTo(vec([player.body.x,player.body.y+.078,player.body.z]))<.054);
    const bounce=vec(eastCutBall(t+1.06)).sub(floor);
    assert.ok(Math.abs(bounce.y/.06-.037)<eps);
    assert.ok((i%2?-1:1)*bounce.dot(length)>0 && Math.abs(bounce.dot(length))<6.705*.06);
    assert.ok(Math.abs(bounce.dot(width))<3.05*.06);
    let clearance=0;
    for(let j=0;j<=240;j++){
      const rel=vec(eastCutBall(t+stroke*j/240)).sub(floor);
      assert.ok(rel.y>=.037*.06-eps);
      if(Math.abs(rel.dot(length))<.025*.06)clearance=Math.max(clearance,rel.y/.06);
    }
    assert.ok(clearance>1.0,`stroke ${i}: ${clearance}`);
  }
  assert.ok(vec(eastCutBall(0)).distanceTo(vec(eastCutBall(rallyPeriod-1e-7)))<.000001);
});

test('court shoes, hands and paddles retain their positions on pause, vanish in rain, and restore on seek',()=>{
  const game=createEastCutRally(),people=createPeople(4,0,4,[2,3]);
  const mats=()=>Array.from(game.group.children[0].instanceMatrix.array);
  const state=(t,h=12,wet=false,x=floor.x)=>game.update(people,2,t,h,wet,x,floor.z,-1);
  const first=3.42;
  state(first);assert.equal(game.group.visible,true);
  const snapshot=mats(),ball=game.group.children[1].position.clone(),hand=new THREE.Matrix4(),blade=new THREE.Matrix4();
  for(let side=0;side<2;side++){
    people.group.getObjectByName('Wave accents').getMatrixAt(side+2,hand);
    game.group.children[0].getMatrixAt(side,blade);
    assert.ok(new THREE.Vector3().setFromMatrixPosition(hand).distanceTo(new THREE.Vector3().setFromMatrixPosition(blade))<.00001);
    // A visible gap between the neck and short jacket showed up from the baseline.
    const bounds=name=>{
      const part=people.group.getObjectByName(name),matrix=new THREE.Matrix4();
      part.getMatrixAt(side+2,matrix);part.geometry.computeBoundingBox();
      return part.geometry.boundingBox.clone().applyMatrix4(matrix);
    };
    assert.ok(bounds('Coat silhouettes').max.y>bounds('Head silhouettes').min.y);
    const bag=people.group.getObjectByName('Canvas bags');
    bag.getMatrixAt(side+2,hand);assert.ok(Math.abs(hand.determinant())<eps);
  }
  state(first+1);assert.notDeepEqual(mats(),snapshot);state(first);assert.deepEqual(mats(),snapshot);assert.ok(ball.equals(game.group.children[1].position));
  for(const args of [[first,9],[first,21],[first,12,true],[first,12,false,floor.x+13]]){
    state(...args);assert.equal(game.group.visible,false);assert.ok(people.isHidden(2)&&people.isHidden(3));
    state(first);assert.deepEqual(mats(),snapshot);assert.ok(!people.isHidden(2)&&!people.isHidden(3));
  }
});
