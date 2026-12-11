import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import test from 'node:test';
import {createJudahRoutePose} from '../app/n-judah-route.ts';
import {createJudahPose, judahCycleSeconds} from '../app/n-judah-operation.ts';
import {fitJudahSurfaceSeam} from '../app/n-judah-surface-axis.ts';
import surface from '../public/data/n-judah-surface.json' with {type:'json'};
import waterfront from '../public/data/embarcadero-tracks.json' with {type:'json'};

function checkBinding(tracks) {
  const fitted = createJudahRoutePose(tracks);
  const reference = createJudahPose({...tracks,
    west:fitJudahSurfaceSeam('west',tracks.west), east:fitJudahSurfaceSeam('east',tracks.east)});
  const raw = createJudahPose(tracks);
  let different = {west:false,east:false};
  for (let t=0; t<judahCycleSeconds; t+=0.125) {
    const pose = fitted(t);
    assert.deepEqual(pose,reference(t));
    const old = raw(t);
    if (pose.track in different && Math.hypot(pose.x-old.x,pose.z-old.z)>0.000001)
      different[pose.track] = true;
    for (const field of ['track','activeCab','stopCode','chainageM','speedMps'])
      assert.equal(pose[field],old[field]);
  }
  assert.deepEqual(different,{west:true,east:true});
  return fitted;
}

test('construction fits both directional approaches before sampling', () => {
  const service = direction => {
    const added = surface.paths[direction], common = waterfront.tracks[direction==='west'?0:1];
    const raw = [...added.slice(0,-2),common[0], common[1]];
    return direction==='west'?raw:raw.reverse();
  };
  const west=service('west'), east=service('east'), tail=[-110,-111];
  checkBinding({west,east,kingApproach:[east.at(-1),tail],kingReturn:[tail,west[0]]});
});

if (process.env.JUDAH_REGISTRATION) {
  test('registered service, shuttle and loop preserve their state at all four rates', () => {
    const read = file => JSON.parse(readFileSync(join(process.env.JUDAH_REGISTRATION,file),'utf8'));
    const {west,east}=read('registered.json'), tail=read('replay.json').kingSimulatedLeadCab;
    const pose=checkBinding({west:west.trackXZ,east:east.trackXZ,
      kingApproach:tail.approachXZ,kingReturn:tail.oppositeCabBacktrackReferenceXZ});
    for (const rate of [1,2,4,8]) {
      const sample = wall => pose(wall*rate);
      for (const cut of [780,1572,1704,1854,1866]) {
        const t=cut/rate, a=sample(t-1/1024), b=sample(t);
        const separation=Math.hypot(a.x-b.x,a.z-b.z)/.06;
        if (cut===780) assert.ok(separation>64 && separation<65);
        else assert.ok(separation<0.00001);
        assert.equal(b.speedMps,0);
        assert.deepEqual(b,sample(t+1866/rate));
      }
      for (const departure of [0,163,351,600,780,792,972,1201,1377,1572]) {
        const arrival=(departure-12)/rate, last=departure/rate-1/1024;
        assert.ok(sample(arrival).stopCode);
        assert.deepEqual(sample(arrival),sample(last));
        assert.notEqual(sample(last).stopCode,sample(departure/rate).stopCode);
      }
    }
  });
}
