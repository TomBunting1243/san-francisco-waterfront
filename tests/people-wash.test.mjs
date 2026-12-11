import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {createPeople} from '../app/people.ts';

test('one opaque sheet shades the existing cutouts and retains their value from a distance',()=>{
  const group=createPeople(6).group;
  const paper=group.getObjectByName('Coat silhouettes').material;
  const map=paper.map;
  assert.ok(map?.isDataTexture);
  assert.equal(map.minFilter,T.LinearMipmapLinearFilter);
  assert.equal(map.magFilter,T.LinearFilter);
  assert.equal(map.generateMipmaps,true);
  const {data,width,height}=map.image;
  assert.ok(data.byteLength<=128*1024);
  let tris=0;
  assert.equal(group.children.length,13);
  for(const part of group.children){
    tris+=part.count*part.geometry.index.count/3;
    if(part.name==='Foot contact shadows'){
      assert.equal(part.material.map,null);
      continue;
    }
    assert.equal(part.material,paper);
    const {uv}=part.geometry.attributes;
    for(let i=0;i<uv.count;i++){
      const x=uv.getX(i)*width,y=uv.getY(i)*height;
      assert.ok(x>=0&&x<width&&y>=0&&y<height);
      assert.ok(x%64>=4&&x%64<=60&&y%64>=4&&y%64<=60,'guard texels around '+part.name);
    }
  }
  assert.ok(tris<=128*6,'bounded inner profiles');
  const at=(x,y,channel)=>data[4*(x+y*width)+channel];
  for(let y=0;y<height;y+=64)for(let x=0;x<width;x+=64){
    const totals=[0,0,0];
    for(let j=y;j<y+64;j++)for(let i=x;i<x+64;i++){
      assert.equal(at(i,j,3),255);
      for(let c=0;c<3;c++)totals[c]+=at(i,j,c);
    }
    for(const total of totals)assert.ok(Math.abs(total/4096-220)<=3,'distant tile stays near unpainted value');
  }
  const cheek=(u,v,c)=>at(64+Math.floor(5+54*u),Math.floor(5+54*v),c);
  assert.ok(cheek(.71,.78,1)<cheek(.58,.61,1)*.65,'upper lid');
  assert.ok(cheek(.63,.63,0)>cheek(.63,.63,1),'warm cheek');
  let released=0;
  map.addEventListener('dispose',()=>released++);
  paper.dispose();
  assert.equal(released,1);
});

test('the painted neck and profile stay inside the outer head on both sides of a turn',()=>{
  const people=createPeople(6),face=people.group.getObjectByName('Small paper cheek');
  const {position}=face.geometry.attributes;
  const outer=people.heads.geometry,indices=outer.index.array;
  const vertex=(p,i)=>new T.Vector3().fromBufferAttribute(p,i);
  const triangles=[];
  for(let i=0;i<indices.length;i+=3){
    triangles.push(new T.Triangle(...[0,1,2].map(k=>vertex(outer.attributes.position,indices[i+k]))));
  }
  for(let i=0;i<position.count;i++){
    const a=vertex(position,i),b=vertex(position,(i+1)%position.count);
    for(let j=0;j<=20;j++){
      const q=a.clone().lerp(b,j/20);
      assert.ok(triangles.some(t=>t.containsPoint(q)),'ink within the silhouette at edge '+i);
    }
  }
  const matrix=(part,i)=>{const m=new T.Matrix4();part.getMatrixAt(i,m);return m;};
  const eye=new T.Vector3(),across=new T.Vector3();
  for(let i=0;i<6;i++)for(let j=0;j<16;j++){
    const yaw=j*Math.PI/8;
    eye.set(Math.sin(yaw),0,Math.cos(yaw));across.set(eye.z,0,-eye.x);
    people.setViewer(eye.x,eye.z);
    people.update(i,0,0,.3*j,1,.031);
    const head=matrix(people.heads,i),inner=matrix(face,i);
    for(const c of [0,1,2])assert.deepEqual(new T.Vector3().setFromMatrixColumn(head,c),new T.Vector3().setFromMatrixColumn(inner,c));
    const gap=new T.Vector3().setFromMatrixPosition(inner).sub(new T.Vector3().setFromMatrixPosition(head));
    assert.ok(Math.abs(gap.dot(across))<1e-7&&Math.abs(gap.y)<1e-7);
    assert.ok(gap.dot(eye)>.0005&&gap.dot(eye)<.0007,'face over hair');
    people.hide(i);
    assert.equal(matrix(face,i).determinant(),0);
  }
});
