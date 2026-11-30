import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {howardPaymentPoint,howardPaystation} from '../app/howard-paystation.ts';
import {howardPaystationVisitorPose,howardPaystationTouch,updateHowardPaystationVisitor} from '../app/howard-paystation-visitor.ts';
import {addSurveyBlocks} from '../app/survey-blocks.ts';
import {add215Fremont} from '../app/215-fremont.ts';

const {u,v,width,depth,height}=howardPaystation;
const p=(a,b,h=0)=>new T.Vector3(...howardPaymentPoint(a,b,h));
const meshes=[];
addSurveyBlocks(g=>{const m=new T.Mesh(g);meshes.push(m);return m;});
const building=new T.Group();add215Fremont({id:192883909},building,[]);building.updateMatrixWorld(true);
const ray=(a,b,items=meshes)=>new T.Raycaster(a,b.clone().sub(a).normalize(),0,a.distanceTo(b)).intersectObjects(items,true);
const tint=h=>new T.Color().fromBufferAttribute(h.object.geometry.attributes.color,h.face.a).getHexString();
const user=howardPaystationVisitorPose(261),target=new T.Vector3().copy(howardPaystationTouch);

test('the Tango base sits on one sidewalk and its two different faces share the local street-light batch',()=>{
  for(const du of [-width/2,width/2])for(const dv of [-depth/2,depth/2]){
    const hits=ray(p(u+7*du,v+7*dv,-.02),p(u+7*du,v+7*dv,.02));
    // The sidewalk is single-sided. Cast down through the open base.
    assert.equal(hits.length,0);
    const floor=ray(p(u+7*du,v+7*dv,.02),p(u+7*du,v+7*dv,-.02));
    const walk=floor.filter(h=>h.face.normal.y>.99&&Math.abs(h.point.y-.045)<1e-6);
    assert.equal(walk.length,1);
  }
  const cap=ray(p(u,v,1.50),p(u,v,1.20))[0];
  assert.ok(cap.point.distanceTo(p(u,v,height))<1e-6);
  const eye=new T.Vector3(user.x,target.y,user.z);
  const payment=ray(eye,target.clone().lerp(eye,-.025))[0];
  assert.equal(tint(payment),'b5b6a7');
  assert.equal(payment.object.geometry.attributes.roadExposure.getX(payment.face.a),5);
  assert.ok(payment.point.distanceTo(target)<.00018);
  const decal=ray(p(u,v-7,1.05),p(u,v,1.05))[0];
  assert.equal(tint(decal),'8eae62');
  assert.equal(payment.object,decal.object);
});

test('the visitor stays on the walk, eases to two taps, then leaves toward the Howard doors',()=>{
  const touchdown=new T.Vector3(user.x,user.y,user.z);
  assert.ok(Math.abs(user.heading-Math.atan2(target.z-user.z,target.x-user.x))<1e-6);
  const dir=target.clone().sub(touchdown);dir.y=0;
  assert.ok(dir.length()/.06>.47&&dir.length()/.06<.53);
  for(const [time,amount] of [[258.2,0],[261,1],[263,0],[266,1],[269,0]]){
    const at=howardPaystationVisitorPose(time);assert.ok(at.standing);
    assert.equal(at.x,user.x);assert.equal(at.z,user.z);assert.equal(at.touch,amount);
  }
  let previous=null;
  for(let t=216;t<303;t+=.14){
    const pos=howardPaystationVisitorPose(t),here=new T.Vector3(pos.x,pos.y,pos.z);
    const surface=ray(here.clone().add(new T.Vector3(0,.04,0)),here.clone().sub(new T.Vector3(0,.02,0)),[...meshes,building])[0];
    assert.ok(surface&&Math.abs(surface.point.y-pos.y)<1e-5,t);
    if(previous)assert.ok(previous.distanceTo(here)<=1.18*.14*.06,t);
    previous=here;
  }
  const calls=[],people={update:(...a)=>calls.push(a),isHidden:()=>false,hide:()=>calls.push('hide')};
  updateHowardPaystationVisitor(people,3,261,17,user.x,user.z,-1,false);
  assert.equal(calls[0][0],3);assert.equal(calls[0].at(-1).amount,1);
  updateHowardPaystationVisitor(people,3,262,18,user.x,user.z,-1,false);
  assert.equal(calls[1],'hide');
  updateHowardPaystationVisitor(people,3,262,12,user.x,user.z,-1,true);
  assert.equal(calls[2],'hide');
});

test('the rendered hand covers the physical key and the sleeve reaches the wrist from four viewer headings',async()=>{
  const {createPeople}=await import('../app/people.ts');
  const people=createPeople(4),slot=3;
  const sleeve=people.group.getObjectByName('Painted sleeves'),hand=people.group.getObjectByName('Wave accents');
  const matrix=new T.Matrix4();
  const vertex=(mesh,i)=>new T.Vector3().fromBufferAttribute(mesh.geometry.attributes.position,i).applyMatrix4(matrix);
  function nearestTriangle(mesh,point){
    const index=mesh.geometry.index,positions=mesh.geometry.attributes.position;
    const indexAt=i=>index?index.getX(i):i;
    let nearest=Infinity;
    for(let i=0;i<(index?.count??positions.count);i+=3){
      const face=new T.Triangle(vertex(mesh,indexAt(i)),vertex(mesh,indexAt(i+1)),vertex(mesh,indexAt(i+2)));
      nearest=Math.min(nearest,face.closestPointToPoint(point,new T.Vector3()).distanceTo(point));
    }
    return nearest;
  }
  const eye=new T.Vector3(user.x,target.y,user.z),key=ray(eye,target.clone().lerp(eye,-.025))[0];
  assert.equal(tint(key),'b5b6a7');
  for(const [dx,dz] of [[2,0],[0,2],[-2,0],[0,-2]]){
    const x=user.x+dx,z=user.z+dz;
    people.setViewer(x,z);
    const draw=time=>{updateHowardPaystationVisitor(people,slot,time,15,x,z,-1,false);people.flush();};
    draw(261);
    hand.getMatrixAt(slot,matrix);
    assert.ok(new T.Vector3().setFromMatrixScale(matrix).x>.05);
    assert.ok(nearestTriangle(hand,key.point)<.00018,'hand surface within 3 mm of the fitted key');
    sleeve.getMatrixAt(slot*2+1,matrix);
    const wrist=new T.Vector3(0,-.5,0).applyMatrix4(matrix),shoulder=new T.Vector3(0,.5,0).applyMatrix4(matrix);
    assert.ok(wrist.distanceTo(target)<.00001);
    assert.ok(nearestTriangle(sleeve,wrist)<.002,'painted cuff meets the hand');
    assert.ok(shoulder.distanceTo(wrist)>.02&&shoulder.distanceTo(wrist)<.045);
    draw(263);
    sleeve.getMatrixAt(slot*2+1,matrix);
    assert.ok(nearestTriangle(sleeve,key.point)>.012,'sleeve retracts at least 20 cm from keypad');
    assert.ok(new T.Vector3(0,.5,0).applyMatrix4(matrix).distanceTo(shoulder)<.001,'sleeve stays at shoulder');
    hand.getMatrixAt(slot,matrix);
    assert.equal(new T.Vector3().setFromMatrixScale(matrix).x,0,'reach-only hand retracts between taps');
    draw(266);
    hand.getMatrixAt(slot,matrix);
    assert.ok(nearestTriangle(hand,key.point)<.00018,'second tap returns to key');
  }
});
