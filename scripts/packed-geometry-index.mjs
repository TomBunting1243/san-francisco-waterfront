// Offline sidecar for the *existing* architecture buffers. Batch ordinals and
// face numbers are scoped to one exact build. No vertices are copied or sorted.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import * as T from 'three';

const format='packed-architecture/1';
const leafSize=64*3; // index elements, matching installOrderedArchitecture
const identity=new T.Matrix4();
const sha=value=>createHash('sha256').update(value).digest('hex');
const boxArray=box=>[...box.min.toArray(),...box.max.toArray()];
const readBox=a=>new T.Box3(new T.Vector3().fromArray(a),new T.Vector3().fromArray(a,3));
export function bytes(attribute){
  const a=attribute.array;
  return Buffer.from(a.buffer,a.byteOffset,a.byteLength);
}

// Hash the layout as well as the bytes. Exclude UUIDs, which change even
// between equivalent worlds, and keep the original material and render hooks.
export function describeBatch(mesh,ordinal){
  const g=mesh.geometry,m=mesh.material;
  assert.ok(mesh.matrixWorld.equals(identity)&&!mesh.isInstancedMesh&&!Array.isArray(m),'expected world-space rigid batch');
  assert.ok(g.index&&!g.groups.length&&g.drawRange.start===0&&g.drawRange.count===Infinity,'expected whole indexed batch');
  assert.ok(g.index.count%3===0&&g.index.itemSize===1&&!g.index.normalized);
  assert.ok(g.index.array instanceof Uint16Array||g.index.array instanceof Uint32Array);
  const p=g.attributes.position;
  assert.ok(p.itemSize===3&&!p.normalized&&p.array instanceof Float32Array);
  const buffers=Object.entries(g.attributes).concat([['index',g.index]]).map(([name,a])=>{
    assert.ok(a.isBufferAttribute&&!a.isInterleavedBufferAttribute&&(a===g.index||a.count===p.count));
    return [name,a.array.constructor.name,a.itemSize,a.normalized,a.count,a.array.byteLength,sha(bytes(a))];
  });
  const hooks=['onBeforeRender','onAfterRender','onBeforeShadow','onAfterShadow'].map(k=>mesh[k]!==T.Object3D.prototype[k]);
  assert.ok(hooks.every(v=>v===hooks[0]),'unsupported render callbacks');
  const {center,radius}=g.boundingSphere;
  return {
    ordinal,name:mesh.name,bounds:boxArray(g.boundingBox),sphere:[...center.toArray(),radius],
    vertices:p.count,indices:g.index.count,buffers,tide:g.userData.tideBoundsMargin??0,
    ordered:hooks[0],render:[mesh.visible,mesh.frustumCulled,mesh.layers.mask,mesh.renderOrder,mesh.castShadow,mesh.receiveShadow],
    material:[m.type,m.name,m.side,m.vertexColors,m.transparent,m.colorWrite,m.depthWrite,m.polygonOffset,m.polygonOffsetFactor,m.polygonOffsetUnits],
  };
}

// Confirm that the captured producers partition the output, including meshes
// which came in without an index. Compare every rebased corner, not just totals.
function featureRuns(mesh,parts){
  const {index,attributes}=mesh.geometry,runs=[];
  const point=new T.Vector3(),xyz=attributes.position.array;
  let start=0,vertex=0;
  for(const {source,id,label} of parts){
    const g=source.geometry,n=g.attributes.position.count,count=g.index?.count??n;
    assert.ok(typeof id==='string'&&id.length&&typeof label==='string');
    assert.ok(Number.isInteger(n)&&count%3===0,'partial source triangle');
    // A box and six planes have the same rebased index pattern. Check
    // transformed Float32 positions independently before crediting a feature.
    for(let j=0;j<n;j++){
      point.fromBufferAttribute(g.attributes.position,j).applyMatrix4(source.matrixWorld);
      const k=3*(vertex+j);
      if(xyz[k]!==Math.fround(point.x)||xyz[k+1]!==Math.fround(point.y)||xyz[k+2]!==Math.fround(point.z))
        throw new Error('source position mismatch at '+(vertex+j));
    }
    for(let j=0;j<count;j++){
      const local=g.index?g.index.array[j]:j;
      if(local>=n||index.array[start+j]!==vertex+local)throw new Error('source index mismatch at '+(start+j));
    }
    if(count)runs.push({id,label,start,count,vertex,vertices:n});
    start+=count;vertex+=n;
  }
  assert.equal(start,index.count,'incomplete face coverage');
  assert.equal(vertex,attributes.position.count,'incomplete vertex coverage');
  return runs;
}

function leafBounds(mesh){
  const g=mesh.geometry,xyz=g.attributes.position.array,indices=g.index.array;
  const margin=g.userData.tideBoundsMargin??0;
  const leaves=[];
  for(let first=0;first<indices.length;first+=leafSize){
    const end=Math.min(first+leafSize,indices.length);
    let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
    for(let i=first;i<end;i++){
      const k=3*indices[i],x=xyz[k],y=xyz[k+1],z=xyz[k+2];
      x0=Math.min(x0,x);y0=Math.min(y0,y);z0=Math.min(z0,z);
      x1=Math.max(x1,x);y1=Math.max(y1,y);z1=Math.max(z1,z);
    }
    const bounds=[x0,y0-margin,z0,x1,y1+margin,z1];
    assert.ok(bounds.every(Number.isFinite),'non-finite packed bounds');
    leaves.push(bounds);
  }
  return leaves;
}

export function selectBatches(chunks,box){
  // Never infer coverage from a tile name. Sparse tiles coalesce, material
  // families can repeat names, and long surfaces can cross several districts.
  return chunks.flatMap((mesh,i)=>mesh.geometry.boundingBox.intersectsBox(box)?[i]:[]);
}

export function compileIndex(chunks,sources,box){
  const batches=selectBatches(chunks,box).map(ordinal=>{
    const mesh=chunks[ordinal],parts=sources.get(mesh);
    assert.ok(parts,'missing producer list for '+ordinal);
    return {layout:describeBatch(mesh,ordinal),runs:featureRuns(mesh,parts),leaves:leafBounds(mesh)};
  });
  assert.ok(batches.length,'empty district');
  return {format,three:T.REVISION,leafSize,box:boxArray(box),batches};
}

export function serializeIndex(index){
  const body=JSON.stringify(index);
  return sha(body)+'\n'+body;
}

function hierarchy(leaves,count,lo=0,hi=leaves.length){
  if(hi-lo===1)return {bounds:readBox(leaves[lo]),start:lo*leafSize,end:Math.min(hi*leafSize,count)};
  const mid=(lo+hi)>>1,left=hierarchy(leaves,count,lo,mid),right=hierarchy(leaves,count,mid,hi);
  return {bounds:left.bounds.clone().union(right.bounds),left,right};
}

function visit(node,intersects,admit){
  if(!intersects(node.bounds))return;
  if(!node.left)return admit(node.start,node.end);
  visit(node.left,intersects,admit);
  visit(node.right,intersects,admit);
}

function lookup(runs,face){
  if(!Number.isSafeInteger(face)||face<0)return;
  const i=face*3;
  let lo=0,hi=runs.length;
  while(lo<hi){
    const mid=(lo+hi)>>1,r=runs[mid];
    if(i<r.start)hi=mid;
    else if(i>=r.start+r.count)lo=mid+1;
    else return r;
  }
}

// Independent CPU draw planner for the normal opaque pass. Keep the first
// and last admitted leaves and at most three large holes, in index order.
// No material override, transparent pass or shadow splitting.
function opaqueRanges(batch,frustum,emit){
  const {mesh,tree}=batch,g=mesh.geometry,m=mesh.material;
  if(!batch.layout.ordered)return emit(0,g.index.count);
  const gap=8192*3,split=g.index.count>=8*gap&&!m.transparent&&m.colorWrite&&m.depthWrite;
  let first=-1,end=0;
  const breaks=[];
  visit(tree,b=>frustum.intersectsBox(b),(start,stop)=>{
    if(first<0)first=start;
    else if(split&&start-end>=gap){
      const size=start-end;
      if(breaks.length===3){
        const smallest=breaks.reduce((a,b)=>a.size<=b.size?a:b);
        if(size>smallest.size)breaks.splice(breaks.indexOf(smallest),1);
      }
      if(breaks.length<3)breaks.push({end,start,size});
    }
    end=stop;
  });
  if(first<0)return;
  for(const hole of breaks){emit(first,hole.end-first);first=hole.start;}
  emit(first,end-first);
}

export function openIndex(serialized,chunks){
  // A checksum detects accidental damage. This is a local build artifact,
  // not a format for receiving untrusted geometry over the network.
  const body=serialized.slice(65);
  assert.equal(serialized.slice(0,65),sha(body)+'\n','damaged geometry index');
  const index=JSON.parse(body);
  assert.ok(index.format===format&&index.three===T.REVISION&&index.leafSize===leafSize,'incompatible geometry index');
  const ordinals=selectBatches(chunks,readBox(index.box));
  assert.deepEqual(index.batches.map(b=>b.layout.ordinal),ordinals,'district membership changed');
  const batches=new Map(),features=new Map();
  for(const {layout,runs,leaves} of index.batches){
    const {ordinal,indices}=layout,mesh=chunks[ordinal];
    assert.equal(JSON.stringify(describeBatch(mesh,ordinal)),JSON.stringify(layout),'packed batch changed at '+ordinal);
    assert.equal(leaves.length,Math.ceil(indices/leafSize));
    let offset=0;
    for(const run of runs){
      assert.ok(run.start===offset&&run.count>0&&run.count%3===0,'invalid feature partition');
      offset+=run.count;
      if(!features.has(run.id))features.set(run.id,[]);
      features.get(run.id).push({ordinal,...run});
    }
    assert.equal(offset,indices);
    // A private drawRange on a CPU-only proxy keeps the shared renderer
    // geometry untouched, even if raycast throws. All buffers alias the live ones.
    const g=mesh.geometry,view=new T.BufferGeometry();
    view.index=g.index;view.attributes=g.attributes;
    view.boundingBox=g.boundingBox;view.boundingSphere=g.boundingSphere;
    const proxy=new T.Mesh(view,mesh.material);
    batches.set(ordinal,{mesh,proxy,layout,runs,tree:indices?hierarchy(leaves,indices):null});
  }
  return {
    features,
    owner(ordinal,face){const b=batches.get(ordinal);return b&&lookup(b.runs,face);},
    // Return exact offsets into the original index, suitable for a feature
    // inspection pass. A feature can own many disjoint spans in many batches.
    ranges(id){
      return (features.get(id)??[]).map(({ordinal,start,count})=>({ordinal,start,count,mesh:chunks[ordinal]}));
    },
    draws(camera){
      const f=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem,camera.reversedDepth);
      const draws=[];
      for(const [ordinal,b] of batches){
        const mesh=b.mesh;
        if(!b.tree||!mesh.visible||!mesh.material.visible||!mesh.layers.test(camera.layers))continue;
        if(mesh.frustumCulled&&!f.intersectsObject(mesh))continue;
        opaqueRanges(b,f,(start,count)=>draws.push({ordinal,start,count,mesh}));
      }
      return draws;
    },
    // Broad-phase only. Three still computes every actual triangle hit, with
    // its original winding, material side, faceIndex, normal, UV and near/far.
    intersect(raycaster){
      const hits=[];
      for(const {mesh,proxy,tree} of batches.values()){
        if(!tree||!mesh.layers.test(raycaster.layers))continue;
        const before=hits.length;
        visit(tree,b=>raycaster.ray.intersectsBox(b),(first,end)=>{
          proxy.geometry.setDrawRange(first,end-first);
          proxy.raycast(raycaster,hits);
        });
        for(let i=before;i<hits.length;i++)hits[i].object=mesh;
      }
      return hits.sort((a,b)=>a.distance-b.distance);
    },
  };
}
