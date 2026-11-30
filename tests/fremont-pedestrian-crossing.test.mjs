import test from 'node:test';
import assert from 'node:assert/strict';
import {fremontCrossingCycleStart,fremontCrossingIndication as display,
  fremontCrossingPhase as phase,fremontInteriorPedestrianHeads} from '../app/fremont-pedestrian-crossing.ts';

test('central crossing heads look at each other and share one deterministic indication',()=>{
  const [west,island]=fremontInteriorPedestrianHeads;
  assert.ok(Math.abs(Math.abs(west.angle-island.angle)-Math.PI)<1e-10);
  for(const start of [-75,0,75,225]){
    assert.equal(fremontCrossingCycleStart(start+74),start);
    assert.equal(phase(start),'walk');
    assert.equal(phase(start+7.99),'walk');
    assert.equal(display(start+8).seconds,20);
    assert.equal(display(start+8).hand,true);
    assert.equal(display(start+8.5).hand,false);
    assert.equal(display(start+27.9).seconds,1);
    assert.equal(phase(start+28),'stop');
    assert.equal(display(start+60),display(start+28));
  }
});

test('a coach conflict holds the entire interval, including walk before it reaches the zebra',()=>{
  for(let age=0;age<260;age+=.5){
    const protectedWindow=age<177&&age+28>143;
    for(const t of [0,7.99,8,25,27.99])
      assert.equal(phase(225+t,age+t),protectedWindow?'stop':phase(225+t));
  }
});
