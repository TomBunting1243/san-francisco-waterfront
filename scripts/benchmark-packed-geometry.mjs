// Usage after compilation: node --expose-gc --experimental-strip-types
// scripts/benchmark-packed-geometry.mjs OUTPUT.index > receipt.json
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {cpus} from 'node:os';
import {brotliCompressSync,brotliDecompressSync,constants} from 'node:zlib';
import * as T from 'three';
import {bytes,compileIndex,describeBatch,openIndex,selectBatches,serializeIndex} from './packed-geometry-index.mjs';
import {instant,landscapeBuilder,pier23,seed} from './compile-packed-geometry.mjs';
import {bakeRigidChunk} from '../app/city-blocks.ts';
import {driverPose} from '../app/driver-rides.ts';
import {placePassenger} from '../app/ride-interior.ts';

assert.ok(global.gc&&process.argv[2],'supply --expose-gc and the compiled Pier 23 index');
const data=readFileSync(process.argv[2],'utf8'),raw=Buffer.from(data);
const sha=a=>createHash('sha256').update(a).digest('hex');
const digest=a=>sha(JSON.stringify(a));
const repetitions=5;
const cpu=process.threadCpuUsage??process.cpuUsage;
const timings={};
function timed(name,run){
  const start=cpu(),begin=performance.now();
  const result=run();
  const ms=performance.now()-begin,used=cpu(start);
  (timings[name]??=[]).push({cpuMs:(used.user+used.system)/1000,wallMs:ms});
  return result;
}
function repeat(name,run,check=()=>{}){
  check(run());
  for(let i=0;i<repetitions;i++){
    global.gc();
    check(timed(name,run));
  }
}
function pair(a,left,b,right){
  left();right();
  for(let i=0;i<repetitions;i++){
    global.gc();
    if(i%2){timed(b,right);timed(a,left);}
    else{timed(a,left);timed(b,right);}
  }
}
function summary(samples){
  const stats=key=>{
    const a=samples.map(s=>s[key]).sort((a,b)=>a-b);
    return {median:a[a.length>>1],min:a[0],max:a.at(-1)};
  };
  return {cpuMs:stats('cpuMs'),wallMs:stats('wallMs'),samples};
}

function fingerprint(world){
  const layouts=world.architectureChunks.map(describeBatch);
  const pane=world.windowMesh;
  const buffers=[pane.instanceMatrix,pane.instanceColor,...Object.values(pane.geometry.attributes),pane.geometry.index];
  const paneLayout=buffers.map(a=>[a.itemSize,a.normalized,a.count,a.array.constructor.name,sha(bytes(a))]);
  return {
    batches:layouts.length,triangles:layouts.reduce((s,b)=>s+b.indices/3,0),
    packedSha256:digest(layouts),panes:pane.count,tidalPanes:world.tidalPanes.length,
    panesSha256:digest([paneLayout,world.tidalPanes]),
  };
}

// Seven B23 stations, two wall heights and adjacent controls from the
// existing Pier 23 test. Add finite cross-rays, an upward miss and a clipped ray.
function witnesses(){
  const rays=[];
  function add(tag,eye,direction,far,near=0){
    rays.push({tag,ray:new T.Raycaster(new T.Vector3(...eye),new T.Vector3(...direction).normalize(),near,far)});
  }
  for(const [x,z] of [[64.794,-.497753],[64.964,-.496389],[65.134,-.363660],[65.304,-.359395],[65.474,-.652857],[65.644,-.648882],[65.814,-.644906]]){
    add('roof',[x,1,z],[0,-1,0],1.4);
    for(const y of [.11,.15])add('wall',[x,y,-1],[0,0,1],.15);
  }
  for(const [x,z] of [[63.655491,-1.337072],[63.649,-1.198],[64.964,-1.0677965],[65.644,-1.050923],[62.92,-.84],[65.2,-.14]]){
    add('receiver',[x,1,z],[0,-1,0],1.4);
  }
  for(const x of [62.2,63.655491,64.79,65.32,65.71,66.61]){
    add('oblique',[x,.16,-1.55],[.04,-.06,1],2.4);
    add('reverse',[x,.12,.8],[0,0,-1],2.3);
  }
  add('miss',[65.25,1,-.6],[0,1,0],.5);
  add('near clip',[65.25,1,-.6],[0,-1,0],1.4,.85);
  return rays;
}

function cameras(){
  const views=[];
  // Saved Dec 7 candidate Explore poses at 1280 x 800. Keep the distinct
  // projection coefficients even though the two views share one eye.
  for(const [name,sx,sy] of [['noon',5.535629658215143,8.857007453144227],['night',5.53566953462727,8.857071255403634]]){
    const cam=new T.PerspectiveCamera(20,1.6,.35,1800);
    cam.position.set(65.29041917219926,1.96,-11.218252259969315);
    cam.quaternion.set(.00009975186626147867,.9982829648476205,.058550999952715704,-.0017007495837989275);
    cam.projectionMatrix.elements[0]=sx;cam.projectionMatrix.elements[5]=sy;
    cam.updateMatrixWorld();views.push({name,cam});
  }
  for(const aspect of [1.6,390/844]){
    for(const mode of ['bridge','streetcar']){
      for(const t of mode==='bridge'?[538,541,543.5,546,549]:[100,120]){
        const {eye,look}=driverPose(mode,t);
        for(const yaw of [-Math.PI/2,0,Math.PI/2]){
          const angle=T.MathUtils.lerp(71,52,T.MathUtils.smoothstep(aspect,.65,1.45));
          const cam=new T.PerspectiveCamera(20,aspect,.013,1800);
          cam.setFocalLength(cam.getFilmHeight()/(2*Math.tan(T.MathUtils.degToRad(angle*.5))));
          cam.position.copy(eye);cam.lookAt(look.x,look.y,look.z);
          placePassenger(cam,mode==='bridge'?'sedan':'tram');
          cam.rotateY(yaw);cam.updateMatrixWorld();
          views.push({name:[mode,t,yaw,aspect].join('/'),cam});
        }
      }
    }
    for(const height of [3,12,24]){
      const cam=new T.PerspectiveCamera(45,aspect,.35,1800);
      cam.position.set(65.25,height,-.61);cam.lookAt(65.25,0,-.6);cam.updateMatrixWorld();
      views.push({name:'diagnostic overhead/'+height+'/'+aspect,cam});
    }
  }
  return views;
}

// Collect the real ordered-architecture callbacks, including supplemental
// opaque submissions. There is no renderer or GPU in this measurement.
function existingDraws(chunks,ordinals,cam){
  const f=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse),cam.coordinateSystem,cam.reversedDepth);
  const draws=[];
  for(const ordinal of ordinals){
    const mesh=chunks[ordinal],g=mesh.geometry;
    if(!mesh.visible||!mesh.material.visible||!mesh.layers.test(cam.layers)||(mesh.frustumCulled&&!f.intersectsObject(mesh)))continue;
    function record(){
      const {start,count}=g.drawRange;
      if(count)draws.push({ordinal,start,count:Math.min(count,g.index.count-start),mesh});
    }
    const renderer={renderBufferDirect:record};
    mesh.onBeforeRender(renderer,null,cam,g,mesh.material,null);
    try{record();}finally{mesh.onAfterRender(renderer,null,cam,g,mesh.material,null);}
  }
  return draws;
}

function verify(build){
  global.gc();
  const {world}=timed('onePlainLandscape',build);
  const baseline=fingerprint(world);
  const chunks=world.architectureChunks,ordinals=selectBatches(chunks,pier23),solids=ordinals.map(i=>chunks[i]);
  const index=openIndex(data,chunks);
  const shell=index.ranges('building:91913151');
  assert.equal(shell.length,1);
  assert.equal(shell[0].count,92*3);
  for(const {ordinal,mesh,start,count} of shell){
    assert.equal(mesh,chunks[ordinal]);
    for(let i=start;i<start+count;i+=3)assert.equal(index.owner(ordinal,i/3).id,'building:91913151');
  }
  const rays=witnesses(),views=cameras();
  const baselineRay=ray=>ray.intersectObjects(solids.filter(m=>ray.ray.intersectsBox(m.geometry.boundingBox)),false);
  const hitData=hit=>{
    const {object,...values}=hit;
    return {ordinal:chunks.indexOf(object),...values};
  };
  const rayReceipts=rays.map(({tag,ray})=>{
    const all=ray.intersectObjects(chunks,false).map(hitData);
    const existing=baselineRay(ray).map(hitData),candidate=index.intersect(ray).map(hitData);
    assert.deepEqual(existing,all,tag+' district omitted geometry');
    assert.deepEqual(candidate,existing,tag+' stack');
    const first=candidate[0],owner=first&&index.owner(first.ordinal,first.faceIndex);
    if(tag==='roof'||tag==='wall')assert.equal(owner?.id,'building:91913151');
    if(tag==='miss')assert.equal(candidate.length,0);
    return {tag,origin:ray.ray.origin.toArray(),direction:ray.ray.direction.toArray(),near:ray.near,far:ray.far,
      stackSha256:digest(candidate),hits:candidate.length,first:first&&[first.ordinal,first.faceIndex,owner.id,owner.label,first.point.toArray()]};
  });
  const drawReceipts=views.map(({name,cam})=>{
    const strip=draws=>draws.map(({ordinal,start,count,mesh})=>{
      assert.equal(mesh,chunks[ordinal]);return [ordinal,start,count];
    });
    const existing=strip(existingDraws(chunks,ordinals,cam)),indexed=strip(index.draws(cam));
    assert.deepEqual(indexed,existing,'draws at '+name);
    return {name,draws:indexed};
  });
  pair('ordinaryRayStacks',()=>rays.map(({ray})=>baselineRay(ray)),
    'indexedRayStacks',()=>rays.map(({ray})=>index.intersect(ray)));
  pair('ordinaryDrawPlans',()=>views.map(({cam})=>existingDraws(chunks,ordinals,cam)),
    'indexedDrawPlans',()=>views.map(({cam})=>index.draws(cam)));
  repeat('parseVerifyBind',()=>openIndex(data,chunks));
  assert.deepEqual(fingerprint(world),baseline,'query changed scene geometry');
  return {baseline,rayReceipts,drawReceipts};
}

function compile(build,baseline){
  // As in the earlier rigid-packing profile, isolate just the existing
  // production packer with its real source objects and material bindings.
  function beforeRetire(calls,collect){
    repeat('identifyProducers',collect,again=>assert.equal(again.sources.size,calls.length));
    const expected=calls.map(({mesh,ordinal})=>describeBatch(mesh,ordinal));
    repeat('existingRigidPacking',()=>calls.map(({mesh,parts,material})=>bakeRigidChunk(mesh.name,parts,material)),
      replay=>replay.forEach((mesh,i)=>{
        assert.equal(mesh.material,calls[i].material);
        assert.deepEqual(describeBatch(mesh,calls[i].ordinal),expected[i]);
      }));
  }
  global.gc();
  const {world,sources}=build(pier23,beforeRetire);
  const observed=fingerprint(world);
  assert.deepEqual(observed,baseline,'capture changed scene geometry');
  const make=()=>serializeIndex(compileIndex(world.architectureChunks,sources,pier23));
  repeat('addIndexAndSerialize',make,value=>assert.ok(value===data,'non-deterministic index'));
  const {batches}=compileIndex(world.architectureChunks,sources,pier23);
  const pilot=batches.map(({layout:l,runs,leaves})=>({
    ordinal:l.ordinal,name:l.name,vertices:l.vertices,triangles:l.indices/3,
    bytes:l.buffers.reduce((sum,b)=>sum+b[5],0),layoutSha256:digest(l),parts:runs.length,leaves:leaves.length,
  }));
  const byId=openIndex(data,world.architectureChunks).features;
  const br=brotliCompressSync(raw,{params:{[constants.BROTLI_PARAM_QUALITY]:6}});
  repeat('brotliDecode',()=>brotliDecompressSync(br),decoded=>assert.ok(raw.equals(decoded)));
  const features=[...byId.values()];
  return {observed,pilot,features:features.length,anonymous:features.filter(f=>f.every(r=>!r.label)).length,
    buildings:[...byId.keys()].filter(k=>k.startsWith('building:')).length,
    crossBatch:features.filter(f=>new Set(f.map(r=>r.ordinal)).size>1).length,
    shell:byId.get('building:91913151'),indexBytes:raw.length,brotliQ6Bytes:br.length,indexSha256:sha(raw)};
}

const checks=verify(await landscapeBuilder());
const compilation=compile(await landscapeBuilder(true),checks.baseline);
console.log(JSON.stringify({
  node:process.version,three:T.REVISION,cpu:cpus()[0].model,platform:process.platform,arch:process.arch,
  timer:process.threadCpuUsage?'thread':'process',seed,instant,repetitions,
  ...compilation,baseline:checks.baseline,
  timings:Object.fromEntries(Object.entries(timings).map(([k,v])=>[k,summary(v)])),
  rays:checks.rayReceipts,views:checks.drawReceipts,
},null,2));
