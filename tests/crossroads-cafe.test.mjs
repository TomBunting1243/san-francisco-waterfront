import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {crossroadsGarden} from '../app/crossroads-cafe.ts';

const {root,lunch,setHour}=crossroadsGarden(.045);
const furniture=root.children[0];
root.updateMatrixWorld(true);
const plate=(u,v,h)=>new T.Vector3((u-650)*.059,h,(v-550)*.059);
const tables=[[811,430,-.155,Math.PI/6],[895,420,-.195,-Math.PI/6]];
const up=new T.Vector3(0,1,0),down=new T.Vector3(0,-1,0);
function local(i,dx,h,dz){
  const [u,v,grade,yaw]=tables[i];
  return new T.Vector3(dx,h,dz).applyAxisAngle(up,yaw).add(plate(u,v,grade));
}
function cast(p,dir,mesh){
  const ray=new T.Raycaster(root.localToWorld(p.clone()),dir.clone().transformDirection(root.matrixWorld));
  return ray.intersectObject(mesh)[0];
}
function pigment(hit){
  assert.ok(hit);
  return new T.Color().fromBufferAttribute(hit.object.geometry.attributes.color,hit.face.a).getHexString();
}
function contact(mesh,i,x,z,y,dir){
  const probe=local(i,x,y-dir.y*.005,z),hit=cast(probe,dir,mesh);
  assert.ok(hit&&Math.abs(hit.distance/.06-.005)<.00002,[mesh.name,i,x,z,y,dir.y,hit?.distance].join(' '));
}

test('the two angled lunch settings retain chair, shoe, plate and table contact on the measured terrace',()=>{
  for(const i of [0,1]){
    contact(furniture,i,0,0,.75,down);
    for(const s of [-1,1]){
      const cx=s*.69;
      for(const x of [-.18,.18])for(const z of [-.18,.18]){
        contact(furniture,i,cx+x,z,0,down);
        contact(furniture,i,cx+x,z,0,up);
      }
      contact(furniture,i,cx,0,.45,down);
      contact(lunch,i,cx,0,.45,up);
      for(const z of [-.105,.105]){
        contact(furniture,i,s*.345,z,0,down);
        contact(lunch,i,s*.345,z,0,up);
      }
      contact(furniture,i,s*.21,0,.75,down);
      contact(lunch,i,s*.21,0,.75,up);
    }
  }
});

test('the Embarcadero eye can see four distinct heads, with the book, bag and lunch off the walking stripe',()=>{
  const eye=plate(1063,419,1.39);
  const heads=[[0,-.545,-.094,'bb8e71'],[0,.65,.042,'3c3736'],[1,-.578,.034,'b98e78'],[1,.706,-.036,'483f39']];
  for(const [i,x,z,c] of heads){
    const target=local(i,x,1.165,z),hit=cast(eye,target.clone().sub(eye),root);
    assert.ok(hit?.object===lunch);
    assert.ok(Math.abs(hit.distance/.06-eye.distanceTo(target))<.16);
    assert.equal(pigment(hit),c);
  }
  for(const dz of [-.065,.065]){
    assert.equal(pigment(cast(local(0,-.266,.82,-.246+dz),down,lunch)),'e7d8bc');
    assert.equal(pigment(cast(local(0,-.28,.82,-.246+dz),down,lunch)),'a99379');
  }
  assert.equal(pigment(cast(local(0,-.963,.79,0),down,lunch)),'4b5054');
  const pos=lunch.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){
    const u=650+pos.getX(i)/.059,v=550+pos.getZ(i)/.059;
    assert.ok(u>790&&u<916&&v>405&&v<444);
  }
});

test('the flat caps and low planting stay behind the street edge and clear of the garden approach',()=>{
  for(const [u,v] of [[1016,546],[1005,667],[995,766]]){
    const top=cast(plate(u,v,2),down,furniture);
    assert.equal(pigment(top),'b6ad99');
    assert.equal(pigment(cast(plate(u+9,v,1.12),new T.Vector3(-1,0,0),furniture)),'a66d61');
    assert.equal(cast(plate(u+3,v,2),down,furniture),undefined);
  }
  for(const [u,v] of [[964,558],[966,641]])assert.equal(pigment(cast(plate(u,v,1.3),down,furniture)),'668050');
  for(const v of [398,405,414,422]){
    const p=plate(1107,v,.55),to=plate(943,v,.55);
    const hit=cast(p,to.clone().sub(p),root);
    assert.ok(!hit||hit.distance/.06>p.distanceTo(to));
  }
});

test('books and diners use the existing lunch batch and clock while the garden remains in place',()=>{
  assert.equal(root.children.length,2);
  assert.equal(lunch.material,furniture.material);
  assert.equal(lunch.material.transparent,false);
  let triangles=0;
  for(const m of root.children){
    const g=m.geometry;
    assert.equal(g.groups.length,0);
    triangles+=(g.index?.count??g.attributes.position.count)/3;
  }
  assert.ok(triangles<=8500);
  for(const hour of [0,9.999,10,12,16.999,17,21,10]){
    setHour(hour);
    assert.equal(lunch.visible,hour>=10&&hour<17);
    assert.ok(furniture.visible);
    const visible=[];root.traverseVisible(o=>{if(o.isMesh)visible.push(o);});
    assert.equal(visible.length,lunch.visible?2:1);
  }
});
