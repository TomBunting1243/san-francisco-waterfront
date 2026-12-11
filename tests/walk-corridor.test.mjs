import assert from 'node:assert/strict';
import test from 'node:test';
import turns from './walk-corridor.json' with {type:'json'};
import {moveWalk,readWalkGround,startWalk,walkEntryYaw} from '../app/waterfront-walk.ts';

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
  // The eye now sits partway along the original cross-aisle segment.
  // Retain every saved turn and replay the whole route both ways.
  const entry=path.findIndex(([x,z],i)=>i>0&&x===foot.x&&path[i-1][0]===foot.x&&
    foot.z>=Math.min(path[i-1][1],z)&&foot.z<=Math.max(path[i-1][1],z));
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

test('straight ahead from Walk passes the Ferry tree row without steering',async()=>{
  const ground=await readWalkGround();
  // The original starting line runs directly into the first tree. Keep
  // the tree and its exclusion intact even as the initial eye changes.
  assert.equal(ground(-5.78,-2.03),undefined);
  for(const dt of [1/30,1/60,1/120,.10,.12]){
    let foot=startWalk(ground);
    const distance=70*.06;
    for(let i=0;i<Math.ceil(distance/(dt*1.55*.06));i++){
      const next=moveWalk(ground,foot,walkEntryYaw,1,0,dt);
      assert.ok(Math.abs(next.x-foot.x-dt*1.55*.06)<1e-9,'unexpected stop '+JSON.stringify({foot,dt}));
      assert.equal(next.z,foot.z);
      assert.equal(next.y,ground(next.x,next.z));
      foot=next;
    }
  }
});

test('the Walk entrance leaves room beside the actual stalls during setup, trade and teardown',async()=>{
  const {createFerryMarket}=await import('../app/ferry-market.ts');
  const {Matrix4,Box3}=await import('three');
  const {x,z}=startWalk(await readWalkGround());
  const batch=createFerryMarket(),matrix=new Matrix4(),bounds=new Box3();
  // The same .022 body clearance as the market pedestrians. Keep the full
  // opening stretch clear, including setup carts, customer bags and drapes.
  const aisle=new Box3();
  aisle.min.set(x-.022,.044,z-.022);aisle.max.set(x+70*.06+.022,.155,z+.022);
  let samples=0;
  for(const minute of [0,5,10,15,20,25,27,28,29,30,60,210,390,391,392,393,395,400,410,418,420]){
    batch.update(Date.parse('2026-12-05T15:30:00Z')+minute*60000,false,minute);
    for(const mesh of batch.root.children){
      if(!mesh.visible)continue;
      mesh.geometry.computeBoundingBox();
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,matrix);bounds.copy(mesh.geometry.boundingBox).applyMatrix4(matrix);
        if(bounds.max.x<x||bounds.min.x>aisle.max.x||bounds.max.z< -2.1||bounds.min.z> -1.8)continue;
        samples++;
        assert.ok(!bounds.intersectsBox(aisle),'Walk intersects '+mesh.name+' '+i+' at minute '+minute);
      }
    }
  }
  assert.ok(samples>5000,'observed active market geometry');
});

test('a moving shopper never crosses the opening footpath between counters',async()=>{
  const {frontMarketShopperCount,frontMarketShopperPose}=await import('../app/market-shoppers.ts');
  const {x,z}=startWalk(await readWalkGround());
  const seen=new Set();
  for(let i=0;i<frontMarketShopperCount;i++)for(let tick=0;tick<=50*60;tick++){
    const shopper=frontMarketShopperPose(tick/60,i);
    if(shopper.x<x||shopper.x>x+70*.06)continue;
    seen.add(i);
    assert.ok(shopper.z-z>.033,'shopper '+i+' in the opening path at '+tick/60+' s');
  }
  assert.deepEqual([...seen],[0,1]);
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
