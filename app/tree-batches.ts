import * as THREE from 'three';
import {bakeRigidChunk,sourceBounds} from './city-blocks.ts';

type PaintedMesh=THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
type Plant={parts:PaintedMesh[];bounds:THREE.Box3};
type PlantRange={bounds:THREE.Box3;fine:number;coarse:number};
export type TreeBatch={mesh:THREE.Mesh;high:THREE.BufferGeometry;low:THREE.BufferGeometry;height:number;ranges?:PlantRange[];draw?:{batch:THREE.BatchedMesh;instance:number;fine:number;coarse:number}};
const tileWidth=4.5;
const box=new THREE.Box3(),point=new THREE.Vector3();

// Keep vertices on the artist's original painted surface. Cluster a small crown
// in its own coordinate system so a tall, narrow crown retains its proportions.
// Opposing windings remain distinct on palms and other two-sided leaf surfaces.
function reducedCrown(high:THREE.BufferGeometry,part:PaintedMesh,start:number,indices:number[]){
  const xyz=high.getAttribute('position').array,count=part.geometry.getAttribute('position').count;
  box.copy(part.geometry.boundingBox!).applyMatrix4(part.matrixWorld);
  const scale=box.getSize(new THREE.Vector3());
  const divisions=part.geometry.userData.planeLeaf?4:5,last=divisions-1;
  scale.set(divisions/Math.max(.00001,scale.x),divisions/Math.max(.00001,scale.y),divisions/Math.max(.00001,scale.z));
  // A crown has at most 125 cells. Direct lookups retain the first vertex
  // on a tie, just like the original nearest-envelope selection.
  const remap=new Uint8Array(count),nearest=new Float64Array(125).fill(Infinity),representative=new Uint32Array(125);
  const target=(k:number)=>k===0?0:k===last?divisions:k+.5;
  for(let i=0,k=start*3;i<count;i++,k+=3){
    const px=(xyz[k]-box.min.x)*scale.x,py=(xyz[k+1]-box.min.y)*scale.y,pz=(xyz[k+2]-box.min.z)*scale.z;
    const x=Math.min(last,Math.max(0,Math.floor(px))),y=Math.min(last,Math.max(0,Math.floor(py))),z=Math.min(last,Math.max(0,Math.floor(pz)));
    const key=x+5*y+25*z;
    const distance=(px-target(x))**2+(py-target(y))**2+(pz-target(z))**2;
    if(distance<nearest[key]){nearest[key]=distance;representative[key]=start+i;}
    remap[i]=key;
  }
  const original=part.geometry.index?.array,n=original?.length??count,seen=new Set<number>();
  for(let i=0;i<n;i+=3){
    const a=remap[original?original[i]:i],b=remap[original?original[i+1]:i+1],c=remap[original?original[i+2]:i+2];
    if(a===b||b===c||c===a)continue;
    const key=a<=b&&a<=c?a+125*(b+125*c):b<=c?b+125*(c+125*a):c+125*(a+125*b);
    if(seen.has(key))continue;
    seen.add(key);indices.push(representative[a],representative[b],representative[c]);
  }
}

export function bakeTreeBatches(meshes:PaintedMesh[],material:THREE.MeshStandardMaterial){
  const plants=new Map<object,Plant>();
  for(const mesh of meshes){
    const anchor=mesh.userData.plantAnchor;
    if(!anchor)continue;
    let plant=plants.get(anchor);
    if(!plant)plants.set(anchor,plant={parts:[],bounds:new THREE.Box3()});
    plant.bounds.union(box.copy(sourceBounds(mesh.geometry)).applyMatrix4(mesh.matrixWorld));plant.parts.push(mesh);
  }
  const tiles=new Map<string,Plant[]>();
  for(const plant of plants.values()){
    plant.bounds.getCenter(point);
    const key=Math.floor(point.x/tileWidth)+','+Math.floor(point.z/tileWidth),tile=tiles.get(key);
    if(tile)tile.push(plant);else tiles.set(key,[plant]);
  }
  const batches:TreeBatch[]=[];
  for(const [key,trees] of tiles){
    const parts=trees.flatMap(tree=>tree.parts),mesh=bakeRigidChunk('Waterfront trees '+key,parts,material);
    const high=mesh.geometry,low=new THREE.BufferGeometry(),indices:number[]=[];
    const foliage=new Uint8Array(high.getAttribute('position').count);
    high.setAttribute('foliageMask',new THREE.BufferAttribute(foliage,1,true));
    for(const [name,attr] of Object.entries(high.attributes))low.setAttribute(name,attr);
    const ranges:PlantRange[]=[];
    let start=0,fineCount=0;
    for(const tree of trees){
      for(const part of tree.parts){
        const g=part.geometry,n=g.getAttribute('position').count,index=g.index;
        const isCrown=part.userData.plantCrown||g.userData.plantCrown;
        if(isCrown){
          // 228 stays in the plane family. Only Ferry sidewalk crowns use this sky wash.
          const plane=part.userData.ferryPlane?228:224;
          foliage.fill(part.userData.waterfrontPlant==='palm'?128:g.userData.planeLeaf?plane:255,start,start+n);
        }
        // Low nonzero masks select date-palm bark without classifying the shaft as foliage.
        else if(g.userData.datePalmAxis)foliage.fill(16,start,start+n);
        if(isCrown&&(index?.count??n)>300)reducedCrown(high,part,start,indices);
        else for(let i=0;i<(index?.count??n);i++)indices.push(start+(index?index.getX(i):i));
        start+=n;fineCount+=index?.count??n;
      }
      // Allow for Float32 positions when comparing the baked surface to
      // the original part bounds. Keep the tile's original LOD dimensions.
      ranges.push({bounds:tree.bounds.clone().expandByScalar(.0001),fine:fineCount,coarse:indices.length});
    }
    low.setIndex(indices);low.boundingBox=high.boundingBox;low.boundingSphere=high.boundingSphere;
    batches.push({mesh,high,ranges,low:indices.length<high.index!.count?low:high,height:Math.max(...trees.map(t=>t.bounds.max.y-t.bounds.min.y))});
  }
  return batches;
}

// The renderer culls these instances for both the main camera and the sun.
// A supported multi-draw extension submits all surviving tiles in one call.
export function createTreeDraw(tiles:TreeBatch[],material:THREE.Material){
  if(!tiles.length)return undefined;
  let vertices=0,indices=0;
  for(const tile of tiles){
    vertices+=tile.high.getAttribute('position').count;
    indices+=tile.high.index!.count;
    if(tile.low!==tile.high)indices+=tile.low.index!.count;
  }
  const batch=new THREE.BatchedMesh(tiles.length,vertices,indices,material);
  batch.name='Waterfront trees';batch.castShadow=batch.receiveShadow=true;batch.sortObjects=false;

  // Both LODs index the same original corners. BatchedMesh adds its current
  // vertex start to each incoming index. A zero-vertex first entry reserves
  // only the fine index range; the coarse entry fills that same vertex start.
  // Native bounds, draw ranges and geometry IDs stay distinct for each LOD.
  const fineIndices=new THREE.BufferGeometry(),coarseVertices=new THREE.BufferGeometry();
  for(const [name,attribute] of Object.entries(tiles[0].high.attributes)){
    fineIndices.setAttribute(name,new THREE.BufferAttribute(attribute.array.subarray(0,0),attribute.itemSize,attribute.normalized));
  }
  const spans=new Map<number,{plants:PlantRange[];end:'fine'|'coarse';instance:number}>();
  for(const tile of tiles){
    let fine:number,coarse:number;
    if(tile.high===tile.low){
      fine=coarse=batch.addGeometry(tile.high);
    }else{
      fineIndices.index=tile.high.index;
      fineIndices.boundingBox=tile.high.boundingBox;fineIndices.boundingSphere=tile.high.boundingSphere;
      fine=batch.addGeometry(fineIndices);
      coarseVertices.attributes=tile.high.attributes;coarseVertices.index=tile.low.index;
      coarseVertices.boundingBox=tile.high.boundingBox;coarseVertices.boundingSphere=tile.high.boundingSphere;
      coarse=batch.addGeometry(coarseVertices);
    }
    tile.draw={batch,instance:batch.addInstance(fine),fine,coarse};tile.mesh.geometry=tile.high;
    if(tile.ranges&&tile.ranges.length>1){
      for(const id of new Set([fine,coarse])){
        const range=batch.getGeometryRangeAt(id)!;
        if(range.count>=3072)spans.set(range.start,{plants:tile.ranges,end:id===fine?'fine':'coarse',instance:tile.draw.instance});
      }
    }
  }
  if(spans.size){
    // Native tile culling has already assembled the ordered multi-draw list.
    // Shorten its entries at whole-tree boundaries; preserve interior order,
    // geometry IDs, source ranges, raycasts and the active tile LOD.
    const clip=new THREE.Matrix4(),model=new THREE.Matrix4(),localClip=new THREE.Matrix4(),identity=new THREE.Matrix4();
    const frustum=new THREE.Frustum(),localFrustum=new THREE.Frustum();
    batch.sortObjects=true;
    batch.setCustomSort((list,camera)=>{
      if((camera as THREE.ArrayCamera).isArrayCamera||!batch.perObjectFrustumCulled)return;
      clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(batch.matrixWorld);
      frustum.setFromProjectionMatrix(clip,camera.coordinateSystem,camera.reversedDepth);
      for(const entry of list){
        const span=spans.get(entry.start);
        // Three supplies the instance index in its multi-draw list. If a
        // client reassigns this geometry to a different instance, keep it whole.
        if(!span||(entry as {index?:number}).index!==span.instance)continue;
        batch.getMatrixAt(span.instance,model);
        const f=model.equals(identity)?frustum:localFrustum.setFromProjectionMatrix(localClip.multiplyMatrices(clip,model),camera.coordinateSystem,camera.reversedDepth);
        const {plants,end}=span;
        let first=0,last=plants.length-1;
        while(first<=last&&!f.intersectsBox(plants[first].bounds))first++;
        while(first<=last&&!f.intersectsBox(plants[last].bounds))last--;
        if(first>last){entry.count=0;continue;}
        const skip=first===0?0:plants[first-1][end];
        entry.start+=skip;entry.count=plants[last][end]-skip;
      }
    });
  }
  batch.computeBoundingBox();batch.computeBoundingSphere();
  return batch;
}

export function updateTreeBatches(batches:TreeBatch[],camera:THREE.PerspectiveCamera,height:number){
  camera.updateMatrixWorld();
  const e=camera.matrixWorldInverse.elements,pixelsPerUnit=height*.5*camera.projectionMatrix.elements[5];
  let changed=false;
  for(const tile of batches){
    const sphere=tile.high.boundingSphere!,c=sphere.center;
    const depth=-(e[2]*c.x+e[6]*c.y+e[10]*c.z+e[14])-sphere.radius;
    const pixels=pixelsPerUnit*tile.height/Math.max(camera.near,depth);
    const wanted=pixels>(tile.mesh.geometry===tile.low?46:37)?tile.high:tile.low;
    if(tile.mesh.geometry!==wanted){
      tile.mesh.geometry=wanted;
      if(tile.draw)tile.draw.batch.setGeometryIdAt(tile.draw.instance,wanted===tile.high?tile.draw.fine:tile.draw.coarse);
      changed=true;
    }
  }
  return changed;
}
