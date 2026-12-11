import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {bakeRigidChunk} from '../app/city-blocks.ts';
import {buildStreetcarTrack,trackCenterlines,streetcarTrack} from '../app/streets.ts';

test('registered waterfront head edges coincide through packing and other ends retain their box footprint',()=>{
  const mat=new T.MeshStandardMaterial(),pieces=[];
  buildStreetcarTrack((w,h,d,x,y,z)=>{
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);
    mesh.position.set(x,y,z);
    pieces.push({mesh,depth:Math.fround(d/2)});
    return mesh;
  },()=>new T.Object3D());
  const matched=new Map();
  for(const [road,indices] of [
    [0,[1,2,3,4,5,6,7,8,9,23,24,26,28,32,33,34,35,36,38,39,40]],
    [1,[1,2,3,4,5,6,8,10,24,25,27,29,30,32,34,35,37,38,40,41,42,43]],
  ]){
    for(const i of indices){
      const line=trackCenterlines[road];
      for(const [j,forward] of [[i,true],[i+1,false]]){
        const [a,b]=line.slice(j-1,j+1),dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
        for(const sign of [-1,1]){
          const offset=sign*(streetcarTrack.gauge+streetcarTrack.railHead)/2;
          const x=(a[0]+b[0])/2-offset*dz/len,z=(a[1]+b[1])/2+offset*dx/len;
          const part=pieces.find(({mesh})=>Math.hypot(mesh.position.x-x,mesh.position.z-z)<1e-9);
          assert.ok(part);
          (part.ends??=new Set()).add(forward);
          part.mesh.updateMatrixWorld();
          const packed=bakeRigidChunk('rail',[part.mesh],mat);
          const pos=part.mesh.geometry.attributes.position,world=packed.geometry.attributes.position;
          for(let k=0;k<pos.count;k++){
            if((pos.getZ(k)>0)!==forward)continue;
            const key=[road,i,sign,Math.sign(pos.getX(k)),Math.sign(pos.getY(k))].join(',');
            const point=new T.Vector3().fromBufferAttribute(world,k);
            (matched.get(key)??matched.set(key,[]).get(key)).push(point);
          }
        }
      }
    }
  }
  assert.equal(matched.size,43*2*4);
  for(const corners of matched.values()){
    assert.equal(corners.length,6);
    for(const corner of corners)assert.ok(corner.distanceTo(corners[0])<1e-5);
  }
  for(const {mesh,ends,depth} of pieces){
    const pos=mesh.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      if(!ends?.has(pos.getZ(i)>0))assert.equal(Math.abs(pos.getZ(i)),depth);
    }
  }
});
