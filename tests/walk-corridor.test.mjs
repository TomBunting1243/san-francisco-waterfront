import assert from 'node:assert/strict';
import test from 'node:test';
import turns from './walk-corridor.json' with {type:'json'};
import {moveWalk,readWalkGround,startWalk} from '../app/waterfront-walk.ts';

// Fixed inputs from the Brannan Wharf and Jefferson public walkway replay.
// Keep this independent of the current Walk mask. Finding a fresh path could
// silently detour around a missing face. Each pair is an X run followed by a
// Z run, in 0.02 scene-unit cells. Integer hundredths preserve the cell centers.
function corridor(){
  let x=-9757,z=-4365; // Second and King
  const path=[[x/100,z/100]];
  for(const [dx,dz] of turns){
    x+=2*dx;
    path.push([x/100,z/100]);
    z+=2*dz;
    path.push([x/100,z/100]);
  }
  assert.deepEqual(path.at(-1),[127.27,-26.03]);
  // The final stretch follows the surveyed oblique sidewalk, ending on the
  // approach to Powell, short of the crossing itself.
  return path.concat([
    [127.22336260408811,-26.072060323184598],
    [128.96621130605422,-27.722053778339816],
    [129.96068077539607,-28.663540043851384],
  ]);
}

test('Walk stays connected from the Ferry Building to King, up to Jefferson/Powell and back',async t=>{
  const ground=await readWalkGround();
  const path=corridor();
  let foot=startWalk(ground);
  const entry=path.findIndex(([x,z])=>x===foot.x&&z===foot.z);
  assert.ok(entry>0,'Ferry Building entry on the saved route');
  let steps=0;
  function walk(points){
    for(const [x,z] of points){
      let remaining=Math.hypot(x-foot.x,z-foot.z);
      while(remaining>1e-7){
        // 90 ms steps once jumped a narrow southbound gap. Reproduce the
        // smaller frame interval at which the controller actually stalled.
        const dt=Math.min(1/30,remaining/(1.55*.06));
        const yaw=Math.atan2(foot.x-x,foot.z-z);
        const next=moveWalk(ground,foot,yaw,1,0,dt);
        const distance=Math.hypot(x-next.x,z-next.z);
        if(distance>=remaining-1e-9)assert.fail(`Walk stalled at ${foot.x}, ${foot.z} toward ${x}, ${z}`);
        assert.equal(next.y,ground(next.x,next.z));
        assert.ok(Math.hypot(next.x-foot.x,next.z-foot.z)<=dt*1.55*.06+1e-8);
        foot=next;
        remaining=distance;
        steps++;
      }
    }
    const [x,z]=points.at(-1);
    assert.ok(Math.hypot(foot.x-x,foot.z-z)<1e-7);
  }
  walk(path.slice(0,entry).reverse());
  walk(path);
  walk(path.toReversed());
  t.diagnostic(`${steps} grounded movement updates at 30 Hz`);
});

test('Walk crosses the exposed street between the two Bryant curb shoulders in both directions',async()=>{
  // The four corners of this one public cell touch raised concrete. Its
  // interior also exposes street 49, which continues into the next cell.
  const ground=await readWalkGround(),z=-8.3405,street=Math.fround(.031);
  for(const hz of [30,60,120])for(const [start,end] of [[-63.615,-63.603],[-63.603,-63.615]]){
    const yaw=Math.sign(start-end)*Math.PI/2;
    let foot={x:start,y:ground(start,z),z},road=false;
    assert.ok(foot.y>.044);
    for(let i=0;i<Math.ceil(.012*hz/.093);i++){
      const distance=Math.min(.093/hz,Math.abs(end-foot.x));
      const next=moveWalk(ground,foot,yaw,1,0,distance/.093);
      assert.ok(Math.abs(next.x-foot.x+Math.sign(start-end)*distance)<1e-9,
        `Bryant stall at ${foot.x}, ${z} toward ${end} at ${hz} Hz`);
      assert.equal(next.z,z);
      assert.equal(next.y,ground(next.x,z));
      if(next.y===street)road=true;
      foot=next;
    }
    assert.ok(road&&foot.y>.044&&Math.abs(end-foot.x)<1e-9);
  }
  assert.equal(ground(-63.609,z),street);
  assert.equal(ground(-63.609,-8.341),street); // formerly sole-only
  assert.equal(ground(-63.609,-8.3395),street);
  assert.equal(ground(-63.681,-7.230),undefined,'pier frontage remains outside Walk');
});
