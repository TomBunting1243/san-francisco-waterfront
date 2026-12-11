// CPU-only budget census. Select the date BEFORE importing waterfront-trees,
// whose Pacific month is a module constant. Use a fresh process for each date.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import * as T from 'three';
import {bytes,describeBatch,openIndex} from './packed-geometry-index.mjs';

const [date,root,indexFile]=process.argv.slice(2);
assert.match(date??'',/^\d{4}-\d\d-\d\d$/,'usage: measure-waterfront-batches.mjs YYYY-MM-DD SOURCE_DIR [INDEX_FILE]');
const file=name=>pathToFileURL(resolve(root,'app',name+'.ts')).href;
const instant=date+'T20:00:00Z';
const hash=data=>createHash('sha256').update(data).digest('hex');
const digest=obj=>hash(JSON.stringify(obj));
const originalDate=Date;
globalThis.Date=new Proxy(Date,{construct(target,args,newTarget){
  return Reflect.construct(target,args.length?args:[instant],newTarget);
}});
const seed=777;
let state=seed;
Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);

// Optional read-only comparison against a staged source. Apply just the two
// changed regions from this script's sibling landscape in memory, and reject
// different source blocks. No file in the target source is modified.
let overlay;
if(process.env.BATCH_ORIGINAL){
  const old=readFileSync(resolve(process.env.BATCH_ORIGINAL,'app/landscape.ts'),'utf8');
  const next=readFileSync(new URL('../app/landscape.ts',import.meta.url),'utf8');
  const region=(text,from,to)=>{
    const a=text.indexOf(from),b=text.indexOf(to,a);
    assert.ok(a>=0&&b>a);return text.slice(a,b);
  };
  let source=readFileSync(new URL(file('landscape')),'utf8');
  for(const [from,to] of [['import {harborDatum,','\nimport {steuartHotelPlan,'],['  // A swimming sea lion beside Pier 7.','  const walkerCount=']]){
    const before=region(old,from,to);
    assert.equal(source.split(before).length,2,'unexpected overlay source');
    source=source.replace(before,region(next,from,to));
  }
  const body=readFileSync(new URL('../app/sea-lion.ts',import.meta.url),'utf8');
  overlay={landscape:hash(source),seaLion:hash(body)};
  registerHooks({load(url,ctx,nextLoad){
    if(url===file('landscape'))return {format:'module-typescript',source,shortCircuit:true};
    return nextLoad(url,ctx);
  },resolve(specifier,ctx,nextResolve){
    if(specifier==='./sea-lion.ts'&&ctx.parentURL===file('landscape'))
      return {url:new URL('../app/sea-lion.ts',import.meta.url).href,shortCircuit:true};
    return nextResolve(specifier,ctx);
  }});
  assert.ok(readFileSync(new URL(file('water-surface'))).equals(readFileSync(new URL('../app/water-surface.ts',import.meta.url))));
}

const {createLandscape}=await import(file('landscape'));
const {waterfrontSeasonMonth}=await import(file('waterfront-trees'));
const {harborChristmasSnow}=await import(file('waterfront-weather'));
assert.equal(waterfrontSeasonMonth,Number(date.slice(5,7)));
state=seed;
const w=createLandscape();
const count=root=>{let n=0;root.traverse(o=>{if(o instanceof T.Mesh)n++;});return n;};
const total=count(w.root),relief=count(w.relief.root),extraVessels=w.ferries.length-3;
const raw=total-relief,adjusted=raw-extraVessels;
const layouts=w.architectureChunks.map(describeBatch);
const pane=w.windowMesh;
const paneBuffers=[pane.instanceMatrix,pane.instanceColor,...Object.values(pane.geometry.attributes),pane.geometry.index];
const paneLayout=paneBuffers.map(a=>[a.itemSize,a.normalized,a.count,a.array.constructor.name,hash(bytes(a))]);
const seal=w.seaLion.children[0];
const shader={uniforms:{},vertexShader:'#include <project_vertex>',fragmentShader:'#include <fog_fragment>'};
seal.material.onBeforeCompile(shader,{});
assert.ok(shader.vertexShader.includes('pigmentPosition=transformed;'));
assert.ok(shader.vertexShader.includes('harborWorld=batchingMatrix*harborWorld;'));
assert.equal(shader.uniforms.rainOnStone,w.rainOnStone);
const beforeMarket=count(w.root);
w.ferryMarket.update(new originalDate(instant).getTime());
assert.equal(count(w.root),beforeMarket,'market changed mesh inventory');
const detail={date,instant,seed,waterfrontSeasonMonth,christmasSnow:harborChristmasSnow(new originalDate(instant)),
  source:hash(readFileSync(new URL(file('landscape')))),overlay,
  total,relief,raw,extraVessels,adjusted,passes:adjusted<240,remaining:239-adjusted,
  flipperGeometryShared:w.sealFlippers[0].geometry===w.sealFlippers[1].geometry,
  washShader:digest([shader.vertexShader,shader.fragmentShader]),seaLion:count(w.seaLion),flippers:w.sealFlippers.length,rigidInstances:seal.instanceCount,
  batches:layouts.length,packedSha256:digest(layouts),panes:pane.count,panesSha256:digest([paneLayout,w.tidalPanes]),
  treeTiles:w.treeBatches.length,treeTriangles:w.treeBatches.reduce((s,t)=>s+t.high.index.count/3,0),
  treeBatches:w.treeDraw?.instanceCount?1:0,treesSha256:hash(bytes(w.treeDraw.geometry.attributes.position))};
if(indexFile){
  const text=readFileSync(indexFile,'utf8');
  const bound=openIndex(text,w.architectureChunks);
  detail.indexSha256=hash(text);
  detail.shell=bound.features.get('building:91913151');
  assert.equal(detail.shell[0].count,276);
}
console.log(JSON.stringify(detail,null,2));
