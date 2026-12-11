import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createJudahPose, judahOperation, judahCycleSeconds} from '../app/n-judah-operation.ts';

const stops = [
  [0,0,15240], [163,581.38,15237], [351,1167.8,17145], [600,1904.78,14510],
  [780,2906.09,17217], [792,0,16992], [972,1028.98,14509],
  [1201,1748.24,14506], [1377,2328.77,15234], [1572,2866.01,15239]
];
test('both directional departure clocks include twelve stationary seconds at each registered stop', () => {
  for (const [departure,m,code] of stops) {
    const cab = departure <= 780 ? 'A' : 'B';
    for (const offset of [-12,-6,-0.001]) {
      const state = judahOperation(departure+offset);
      assert.deepEqual([state.chainageM,state.speedMps,state.stopCode,state.activeCab],[m,0,code,cab]);
    }
    assert.equal(judahOperation(departure).speedMps,0);
  }
  assert.throws(() => judahOperation(Infinity),RangeError);
});

test('service and equipment clocks join continuously, with repeatable position and velocity', () => {
  assert.equal(judahCycleSeconds,1866);
  for (let t = 0; t < judahCycleSeconds; t += 0.25) {
    const state = judahOperation(t);
    assert.deepEqual(state,judahOperation(t+judahCycleSeconds));
    assert.deepEqual(state,judahOperation(t-judahCycleSeconds));
    const next = judahOperation(t+0.25);
    assert.ok(state.speedMps >= 0 && Math.abs(next.speedMps-state.speedMps) < 0.1);
    if (state.track === next.track) {
      const delta = next.chainageM-state.chainageM;
      assert.ok(delta >= -1e-10 && Math.abs(delta/.25-state.speedMps) < 0.05);
    }
  }
});

// A portable straight-track fixture verifies the operation without external
// survey files. Set JUDAH_REGISTRATION to also verify the exact site replay.
function verifyPose(tracks) {
  const sample = createJudahPose(tracks);
  let previous = sample(0);
  for (let tick = 1; tick <= 1866*16; tick++) {
    const t = tick/16, pose = sample(t);
    assert.deepEqual(pose,sample(t+1866), 'periodicity at '+t);
    const metres = Math.hypot(pose.x-previous.x,pose.z-previous.z)/0.06;
    const alignment = pose.bodyForwardX*previous.bodyForwardX + pose.bodyForwardZ*previous.bodyForwardZ;
    if (t === 780) {
      assert.ok(metres > 1);
      assert.equal(previous.speedMps+pose.speedMps,0);
    } else {
      assert.ok(metres <= Math.max(previous.speedMps,pose.speedMps)/16+0.00001, 'position at '+t);
      assert.ok(alignment > 0.99, 'body heading at '+t);
    }
    if (pose.activeCab !== previous.activeCab) {
      assert.ok(t === 780 || t === 1704);
      assert.equal(previous.speedMps+pose.speedMps,0);
    }
    previous = pose;
  }
}
const approach = 337.57398433291456, back = 388.783166380148;
const x = m => [m*.06,0];
test('body datum stays put when the active cab changes at Sixth and King', () => {
  verifyPose({kingApproach:[x(approach),x(0)], kingReturn:[x(0),x(back)],
    east:[x(approach+2866.01),x(approach)], west:[x(back),x(back+2906.09)]});
});

if (process.env.JUDAH_REGISTRATION) {
  test('registered survey paths pass both full-cycle plan and heading sweeps', () => {
    const read = name => JSON.parse(readFileSync(join(process.env.JUDAH_REGISTRATION,name),'utf8'));
    const {west,east} = read('registered.json');
    const tail = read('replay.json').kingSimulatedLeadCab;
    verifyPose({west:west.trackXZ,east:east.trackXZ,kingApproach:tail.approachXZ,
      kingReturn:tail.oppositeCabBacktrackReferenceXZ});
  });
}

for (const rate of [2,4,8]) {
  test(rate+'× replay preserves every dwell, terminal cut and exact loop boundary', () => {
    const wallState = wallSeconds => judahOperation(wallSeconds * rate);
    const tick = 1/64;
    for (const [departure,metres,code] of stops) {
      const start = (departure-12)/rate, end = departure/rate;
      assert.equal(end-start,12/rate);
      assert.notEqual(wallState(start-tick).stopCode,code);
      for (let t=start; t<end; t+=tick) {
        const pose = wallState(t);
        assert.deepEqual([pose.stopCode,pose.chainageM,pose.speedMps],[code,metres,0]);
      }
      assert.notEqual(wallState(end).stopCode,code);
    }
    for (const [cut,before,after] of [[780,'A','B'],[1704,'B','A']]) {
      const wallCut = cut/rate;
      for (let t=wallCut-12/rate; t<wallCut+12/rate; t+=tick) {
        assert.equal(wallState(t).activeCab,t<wallCut ? before : after);
        assert.equal(wallState(t).speedMps,0);
      }
    }
    const end = judahCycleSeconds/rate;
    for (const t of [end-tick,end,end+tick]) assert.deepEqual(wallState(t),wallState(t-end));
    assert.equal(wallState(end-tick).stopCode,15240);
    assert.deepEqual(wallState(end),judahOperation(0));
    assert.ok(wallState(end+tick).chainageM > 0);
  });
}
