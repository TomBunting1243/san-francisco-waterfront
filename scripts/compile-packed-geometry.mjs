// Node-only producer capture. Based on the private rigid-packing attribution
// experiment. Hooks apply solely to two query-qualified modules, not the app.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import * as T from 'three';
import {compileIndex,openIndex,selectBatches,serializeIndex} from './packed-geometry-index.mjs';

// Same near box as pier23-restaurant.test.mjs. Keep each intersecting batch
// whole, even when only one corner of its bounding box enters this district.
export const pier23=new T.Box3(new T.Vector3(62,-.4,-1.6),new T.Vector3(67,2,1));
export const instant='2026-12-02T20:00:00Z',seed=777;
const landscape=new URL('../app/landscape.ts',import.meta.url).href;
const city=new URL('../app/city-blocks.ts',import.meta.url).href;
const suffix='?offline-architecture-inputs';

function once(text,from,to){
  assert.equal(text.split(from).length,2,'unexpected producer at '+from);
  return text.replace(from,to);
}

async function observe(){
  const hook=registerHooks({load(url,context,next){
    if(url!==city+suffix&&url!==landscape+suffix)return next(url,context);
    let source=readFileSync(new URL(url.slice(0,-suffix.length)),'utf8');
    if(url===city+suffix){
      source=once(source,'  return chunk;','  producers.set(chunk,{parts,material}); return chunk;');
      source+='\nexport const producers=new WeakMap();\n';
    }else{
      source=once(source,"from './city-blocks.ts'","from './city-blocks.ts"+suffix+"'");
      // Only credit new root children of the actual building invocation.
      // A model input ID is not necessarily an OSM way or a surveyed address.
      source=once(source,'    addBuilding(building);',`
    addBuilding(building);
    for(let i=firstBody;i<root.children.length;i++)buildings.set(root.children[i],building);`);
      source+='\nexport const buildings=new WeakMap();\n';
      source=once(source,'\n  yield 6;\n','\n  yield {root,architectureChunks};\n');
    }
    return {format:'module-typescript',source,shortCircuit:true};
  }});
  try{
    const api=await import(landscape+suffix);
    const {producers}=await import(city+suffix);
    return {...api,producers};
  }finally{hook.deregister();}
}

function capture(stage,api,box){
  const sources=new Map(),calls=[];
  const nodes=new WeakMap();
  let next=0;
  stage.root.traverse(o=>nodes.set(o,next++));
  function identify(source){
    let named;
    for(let node=source;node&&node!==stage.root;node=node.parent){
      if(!named&&node.name)named=node;
      const b=api.buildings.get(node);
      if(b)return {source,id:'building:'+b.id,label:b.name||named?.name||''};
    }
    const owner=named??source;
    assert.ok(nodes.has(owner),'source detached before attribution');
    return {source,id:'node:'+nodes.get(owner),label:owner.name};
  }
  for(const ordinal of selectBatches(stage.architectureChunks,box)){
    const mesh=stage.architectureChunks[ordinal],call=api.producers.get(mesh);
    assert.ok(call,'missing bake observation at '+ordinal);
    sources.set(mesh,call.parts.map(identify));
    calls.push({ordinal,mesh,...call});
  }
  return {sources,calls};
}

// Use this in a dedicated serial Node process. Finish the real generator so
// materials, ordering callbacks and tidal registrations all belong to it.
export async function landscapeBuilder(observed=false){
  const api=observed?await observe():await import(landscape);
  return (box=pier23,beforeRetire)=>{
    const random=Math.random,Clock=globalThis.Date;
    let state=seed;
    Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
    globalThis.Date=new Proxy(Clock,{construct(target,args,newTarget){
      return Reflect.construct(target,args.length?args:[instant],newTarget);
    }});
    try{
      const stages=api.landscapeStages();
      let sources;
      for(let step=stages.next();;step=stages.next()){
        if(step.done){
          assert.equal(!!sources,observed,'missing architecture stage');
          return {world:step.value,sources};
        }
        if(observed&&step.value?.architectureChunks){
          assert.ok(!sources,'duplicate architecture stage');
          const result=capture(step.value,api,box);
          sources=result.sources;
          beforeRetire?.(result.calls,()=>capture(step.value,api,box));
        }
      }
    }finally{Math.random=random;globalThis.Date=Clock;}
  };
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const output=process.argv[2];
  assert.ok(output,'usage: node scripts/compile-packed-geometry.mjs OUTPUT.index');
  const build=await landscapeBuilder(true);
  const {world,sources}=build();
  const index=compileIndex(world.architectureChunks,sources,pier23);
  const data=serializeIndex(index);
  const bound=openIndex(data,world.architectureChunks);
  writeFileSync(output,data,{flag:'wx'});
  console.log(JSON.stringify({output,sha256Body:data.slice(0,64),bytes:Buffer.byteLength(data),batches:index.batches.length,features:bound.features.size}));
}
