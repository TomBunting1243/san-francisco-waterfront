import assert from 'node:assert/strict';
import test from 'node:test';
import {moveWalk,readWalkGround,unpackWalkAtlas} from '../app/waterfront-walk.ts';
import {walkBytes} from '../scripts/check-walk-ground.mjs';
import {checkEnvelopes,checkPartialAprons,walkSpans} from '../scripts/check-walk-envelopes.mjs';
import registration from '../references/walk-envelopes.json' with {type:'json'};

const {contacts}=registration;
const bytes=walkBytes(),atlas=unpackWalkAtlas(bytes);
const key=(row,station)=>row*8192+station;
const selected=new Map(contacts.map(c=>[key(c.row,c.station),c]));
const include=(row,station)=>selected.has(key(row,station));

// Isolate the old four-corner envelope with the current geometry, retaining
// the split run and every other station. This also exercises the true reader.
function cornerOnly(){
  const copy=bytes.slice(0),view=new DataView(copy);
  const found=new Set();
  for(const {row,start,length,at} of walkSpans(bytes))for(let s=start;s<start+length;s++){
    const q=selected.get(key(row,s));
    if(!q)continue;
    found.add(q);
    view.setInt16(at+4,q.from,true);
  }
  assert.equal(found.size,contacts.length);
  return copy;
}
const priorBytes=cornerOnly(),prior=unpackWalkAtlas(priorBytes);

function cross(query,[x,z],[u,v],hz){
  const yaw=Math.atan2(x-u,z-v);
  let foot={x,z,y:query(x,z)};
  assert.ok(Number.isFinite(foot.y));
  for(let i=0;i<=Math.ceil(Math.hypot(x-u,z-v)*hz/.093);i++){
    const remaining=Math.hypot(foot.x-u,foot.z-v);
    if(remaining<1e-9)return true;
    const step=Math.min(.093/hz,remaining);
    const p=moveWalk(query,foot,yaw,1,0,step/.093);
    if(Math.hypot(p.x-foot.x,p.z-foot.z)<1e-10)return false;
    assert.ok(Math.abs(Math.hypot(p.x-foot.x,p.z-foot.z)-step)<1e-9);
    assert.ok(Math.abs(p.y-foot.y)<=.021);
    assert.equal(query(p.x,p.z),p.y);
    foot=p;
  }
  assert.fail('Walk did not follow the registered straight line');
}

test('Walk crosses the registered street, curb and apron gaps at each frame rate',async t=>{
  const ground=await readWalkGround();
  let runs=0;
  for(const {row,station,a,b,floor:[x,y,z]} of contacts){
    for(const hz of [30,60,120])for(const [from,to] of [[a,b],[b,a]]){
      assert.equal(cross(prior.ground,from,to,hz),false,'old span must reproduce the stall');
      assert.ok(cross(ground,from,to,hz),`Walk stalled in row ${row}, station ${station} at ${hz} Hz`);
      runs++;
    }
    assert.equal(prior.ground(x,z),undefined);
    assert.ok(Math.abs(atlas.direct(x,z)-y)<1e-7,'same packed height as the contact witness');
    assert.equal(ground(x,z),atlas.direct(x,z));
  }
  assert.equal(runs,270);
  t.diagnostic(runs+' two-way movement trials, each with a failing control');
});

test('polygon subtraction catches the corner-only holes and certifies direct coverage after import',()=>{
  assert.equal(selected.size,45);
  assert.deepEqual(prior.faces,atlas.faces);
  const pre=checkEnvelopes(priorBytes,{include}),current=checkEnvelopes(bytes,{include});
  assert.equal(pre.cells,selected.size);
  assert.equal(pre.gaps.length,selected.size);
  assert.ok(pre.gaps.every(q=>q.parts.some(p=>p.layers.some(f=>f.grade<=.5))));
  assert.equal(current.cells,selected.size);
  assert.equal(current.unresolved,0);
  assert.equal(current.gapAreaM2,0);
  assert.deepEqual(current.gaps,[]);
  for(const q of contacts){
    const [x,,z]=q.floor;
    assert.deepEqual(atlas.envelope(x,z),{min:q.to*.0001-.004,max:q.high*.0001+.004});
    assert.ok(q.to<q.from&&q.high-q.to<205);
  }
  // The two stations shared a single low corner value before import.
  for(const z of [-3.87,-3.85])assert.deepEqual(prior.envelope(-6.45,z),{min:404*.0001-.004,max:450*.0001+.004});
  assert.deepEqual(atlas.envelope(-6.45,-3.87),{min:316*.0001-.004,max:450*.0001+.004});
  assert.deepEqual(atlas.envelope(-6.45,-3.85),{min:317*.0001-.004,max:450*.0001+.004});
  assert.equal(atlas.ground(-63.681,-7.230),undefined,"Red's frontage stays excluded");
});

test('the independent Bryant fixture catches a false sole and a stall inside a single cell',()=>{
  const copy=bytes.slice(0),view=new DataView(copy);
  const span=Array.from(walkSpans(bytes)).find(q=>q.row===1698&&q.start===-418);
  assert.equal(span.length,1);
  assert.equal(span.low,310);
  view.setInt16(span.at+4,406,true);
  const old=unpackWalkAtlas(copy);
  const report=checkEnvelopes(copy,{bounds:[-63.619,-8.359,-63.601,-8.341]});
  assert.equal(report.cells,1);assert.equal(report.gaps.length,1);
  assert.equal(old.ground(-63.609,-8.3405),undefined);
  assert.equal(old.direct(-63.609,-8.341),undefined);
  assert.ok(old.ground(-63.609,-8.341)>.045);
  assert.equal(atlas.direct(-63.609,-8.341),Math.fround(.031));
  // A normal narrow joint in the clipped Greenwich apron still uses the sole.
  const partial=checkPartialAprons(atlas);
  assert.equal(partial.length,3);
  for(const {gaps} of partial)for(const p of gaps){
    assert.equal(p.layers.length,0);
    assert.ok(Number.isFinite(p.sole));
  }
});
