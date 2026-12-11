import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from 'three';
import {bakeRigidChunk} from '../app/city-blocks.ts';
import {installOrderedArchitecture} from '../app/ordered-architecture.ts';
import {markTidalPart,collectTidalParts,createTideUpdater} from '../app/tidal-berths.ts';
import {pier23RestaurantShell} from '../app/pier23-restaurant.ts';
import {compileIndex,openIndex,serializeIndex} from '../scripts/packed-geometry-index.mjs';

const box=new T.Box3(new T.Vector3(-2,-1,-2),new T.Vector3(2,1,2));
function part(id,x=0,geometry=new T.BoxGeometry()){
  const source=new T.Mesh(geometry,new T.MeshStandardMaterial({color:'#b57339'}));
  source.position.x=x;source.updateMatrixWorld();
  return {source,id,label:'Repeated label'};
}
function fixture(groups,options={}){
  const sources=new Map();
  const chunks=groups.map(parts=>{
    const m=bakeRigidChunk('Repeated batch',parts.map(p=>p.source),new T.MeshStandardMaterial({vertexColors:true}));
    sources.set(m,parts);
    if(options.ordered)installOrderedArchitecture(m);
    return m;
  });
  const data=serializeIndex(compileIndex(chunks,sources,options.box??box));
  return {sources,chunks,data,index:openIndex(data,chunks)};
}

test('batch ordinal disambiguates labels and preserves disjoint feature spans and crossing meshes',()=>{
  const build=()=>fixture([[part('outside',55)],[part('a'),part('b',1),part('a',-1)],[part('a',10,new T.BoxGeometry(20,1,1))]]);
  const {index,data,chunks}=build();
  assert.equal(data,build().data,'UUID and object allocation must be irrelevant');
  assert.deepEqual(index.ranges('outside'),[]);
  assert.deepEqual(index.ranges('a').map(({ordinal,start,count})=>[ordinal,start,count]),[[1,0,36],[1,72,36],[2,0,36]]);
  assert.equal(index.ranges('a')[2].mesh,chunks[2]);
  for(const [face,id] of [[-1,undefined],[0,'a'],[11,'a'],[12,'b'],[23,'b'],[24,'a'],[35,'a'],[36,undefined]]){
    assert.equal(index.owner(1,face)?.id,id);
  }
  assert.equal(index.owner(0,0),undefined);
});

test('mixed indexed and non-indexed sources retain original face order and exact Pier 23 pigment',()=>{
  const shell=part('building:91913151',0,pier23RestaurantShell());
  shell.source.material.color.set(0xffffff);
  const front=part('other',0,new T.BoxGeometry().toNonIndexed());
  const {index,chunks,data}=fixture([[front,shell]]);
  const [draw]=index.ranges(shell.id);
  const source=shell.source.geometry,offset=front.source.geometry.attributes.position.count;
  assert.ok(source.index&&source.index.count>0);
  assert.equal(draw.start,offset);
  assert.equal(draw.count,source.index.count);
  const g=chunks[0].geometry;
  assert.equal(draw.mesh.geometry,g);
  for(let k=0;k<draw.count;k++)assert.equal(g.index.getX(draw.start+k),offset+source.index.getX(k));
  assert.ok(g.getAttribute('normal').normalized&&g.getAttribute('color').normalized);
  const color=source.attributes.color.array;
  assert.deepEqual(g.attributes.color.array.slice(offset*3),Uint8Array.from(color,n=>Math.round(n*255)));
  assert.deepEqual(g.attributes.signLight.array.slice(offset*3),source.attributes.signLight.array);
  g.attributes.signLight.array[offset*3]^=1;
  assert.throws(()=>openIndex(data,chunks),/packed batch changed/);
});

test('rejects partial or misordered producers, damaged artifacts and stale buffer layouts',()=>{
  const {chunks,sources,data}=fixture([[part('a'),part('b',1,new T.PlaneGeometry())]]);
  const [mesh]=chunks,parts=sources.get(mesh);
  assert.throws(()=>compileIndex(chunks,new Map(),box),/missing producer/);
  assert.throws(()=>compileIndex(chunks,new Map([[mesh,parts.slice(0,1)]]),box),/incomplete face/);
  assert.throws(()=>compileIndex(chunks,new Map([[mesh,parts.toReversed()]]),box),/source position/);
  const original=parts[0].source.geometry.index.array;
  original[0]^=1;
  assert.throws(()=>compileIndex(chunks,sources,box),/source index/);
  original[0]^=1;
  assert.throws(()=>openIndex(data.slice(0,-1),chunks),/damaged/);
  assert.throws(()=>openIndex(data,[...chunks,mesh]),/membership/);
  mesh.geometry.attributes.normal.normalized=false;
  assert.throws(()=>openIndex(data,chunks),/packed batch changed/);
  mesh.geometry.attributes.normal.normalized=true;
  mesh.geometry.index.array[1]^=1;
  assert.throws(()=>openIndex(data,chunks),/packed batch changed/);
  mesh.geometry.index.array[1]^=1;
  mesh.geometry.setDrawRange(0,3);
  assert.throws(()=>openIndex(data,chunks),/whole indexed/);
});

test('exact ray stacks retain shared edge ties, layer masks, partial last leaf, UVs and clipping',()=>{
  const make=i=>{
    const p=part('face:'+i,i===0||i===67?0:1,new T.PlaneGeometry(.8,.8));
    p.source.geometry.setAttribute('billboardPrint',p.source.geometry.attributes.uv);
    return p;
  };
  const {chunks,index}=fixture([Array.from({length:68},(_,i)=>make(i)),[make(0)]]);
  const ray=new T.Raycaster(new T.Vector3(0,0,2),new T.Vector3(0,0,-1),0,3);
  function compare(){
    const actual=index.intersect(ray);
    assert.deepEqual(actual,ray.intersectObjects(chunks,false));
    for(const mesh of chunks)assert.deepEqual(mesh.geometry.drawRange,{start:0,count:Infinity});
    return actual;
  }
  const hits=compare();
  assert.deepEqual(hits.map(h=>h.faceIndex),[0,1,134,135,0,1]);
  assert.equal(index.owner(0,hits[2].faceIndex).id,'face:67');
  assert.ok(hits.every(h=>h.uv.equals(new T.Vector2(.5,.5))));
  ray.near=2.1;assert.equal(compare().length,0);
  ray.near=0;ray.far=1.9;assert.equal(compare().length,0);
  ray.far=3;ray.layers.set(2);assert.equal(compare().length,0);
  ray.layers.set(0);ray.ray.origin.x=1;
  assert.equal(compare().length,132);
});

test('live tidal buffers stay shared and conservative bounds admit both tide extremes',()=>{
  const floating=part('floating',0,new T.PlaneGeometry(1,.04));
  markTidalPart(floating.source,'fixture');collectTidalParts(floating.source);
  const {chunks,index,data}=fixture([[floating]]);
  const update=createTideUpdater(chunks);
  for(const offset of [.18,-.18,0]){
    update(offset);
    const ray=new T.Raycaster(new T.Vector3(.1,offset,1),new T.Vector3(0,0,-1));
    const hits=index.intersect(ray);
    assert.equal(hits.length,1);
    assert.deepEqual(hits,ray.intersectObjects(chunks,false));
  }
  assert.equal(openIndex(data,chunks).owner(0,1).id,'floating');
});

test('ordered draw ranges match production gap limits with identical mesh and unchanged buffers',()=>{
  const parts=[];
  for(const [x,n] of [[0,256],[17,16384],[0,512],[-15,12288],[0,512],[17,10240],[0,512],[-15,18432],[0,512],[15,9216],[0,59]]){
    const g=new T.PlaneGeometry(.5,.5);
    const indices=new Uint16Array(n*3);
    for(let i=0;i<indices.length;i++)indices[i]=i%3;
    g.setIndex(new T.BufferAttribute(indices,1));
    parts.push(part('at:'+x,x,g));
  }
  const {chunks,index}=fixture([parts],{ordered:true});
  const [mesh]=chunks,g=mesh.geometry,original=g.index.array.slice();
  for(const x of [0,17,-15,100]){
    const cam=new T.PerspectiveCamera(18,1,.01,50);
    cam.position.set(x,0,4);cam.lookAt(x,0,0);cam.updateMatrixWorld();
    const expected=[];
    const record=()=>{if(g.drawRange.count)expected.push({...g.drawRange});};
    const renderer={renderBufferDirect:record};
    mesh.onBeforeRender(renderer,null,cam,g,mesh.material,null);
    record();mesh.onAfterRender(renderer,null,cam,g,mesh.material,null);
    const actual=index.draws(cam);
    assert.ok(actual.every(d=>d.mesh===mesh));
    assert.deepEqual(actual.map(({start,count})=>({start,count})),expected);
    if(x===0)assert.equal(actual.length,4);
    assert.deepEqual(g.drawRange,{start:0,count:Infinity});
    assert.deepEqual(g.index.array,original);
  }
});
