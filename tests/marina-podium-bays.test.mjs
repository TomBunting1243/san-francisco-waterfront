import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import survey from '../public/data/survey-blocks.json' with {type:'json'};
import font from '../app/harbor-font.json' with {type:'json'};
import {createSouthBeach} from '../app/south-beach.ts';

const {root,windows}=createSouthBeach(new FontLoader().parse(font));
root.updateMatrixWorld(true);
const bays=root.getObjectByName('Marina Apartments waterfront roof caps and balconies');
test('all five historic roof caps sit over a podium roof at their surveyed apex locations',()=>{
  for(const [x,z,peak] of [[-87.23878,-37.86136,19.99],[-87.10138,-36.98848,20.14],
    [-86.667,-34.13907,20.03],[-86.53153,-33.26566,20.15],[-86.40059,-32.39627,20.09]]){
    const hits=new THREE.Raycaster(new THREE.Vector3(x+.004,4,z),new THREE.Vector3(0,-1,0)).intersectObject(root,true);
    assert.equal(hits[0].object,bays);
    assert.ok(Math.abs(hits[0].point.y-(.80+(peak-16.29)*.06))<.005);
    assert.ok(hits.some(h=>h.object!==bays&&Math.abs(h.point.y-.8)<1e-5));
  }
});
test('the projecting second-floor glazing faces the waterfront',()=>{
  const sea=new THREE.Vector3(-Math.sqrt(1-.148**2),0,.148);
  for(const [x,z] of [[-87.23878,-37.86136],[-87.10138,-36.98848],[-86.667,-34.13907],[-86.53153,-33.26566],[-86.40059,-32.39627]]){
    const origin=new THREE.Vector3(x,.32,z).addScaledVector(sea,.6);
    const first=new THREE.Raycaster(origin,sea.clone().negate(),0,.65).intersectObject(root,true)[0];
    assert.equal(first?.object,bays);
  }
});
test('the two return-wing caps face the arcade and the corner gable admits sky between its ribs',()=>{
  for(const [x,z] of [[-84.96045,-31.33406],[-83.88973,-31.49266]]){
    const [hit]=new THREE.Raycaster(new THREE.Vector3(x+.003,3,z),new THREE.Vector3(0,-1,0)).intersectObject(root,true);
    assert.equal(hit.object,bays);assert.ok(hit.point.y>1.02);
  }
  function down(t,side){
    const x=-85.57275-.65285*t-.161*side,z=-32.02686+.88885*t-.118*side;
    return new THREE.Raycaster(new THREE.Vector3(x,3,z),new THREE.Vector3(0,-1,0)).intersectObject(root,true);
  }
  assert.ok(Math.abs(down(.44,0)[0].point.y-(.8+(20.82-16.29)*.06))<.005);
  assert.ok(Math.abs(down(.44,.55)[0].point.y-.8)<.0001);
  for(const t of [0,.5,.83])for(const side of [-1,1])
    assert.ok(down(t,side).some(h=>h.object!==bays&&Math.abs(h.point.y-.8)<.0001));
});
test('the principal entrance sightline passes under its roof between the two surveyed jamb lines',()=>{
  const dir=new THREE.Vector3(-.59199,0,.80595).normalize();
  const cross=new THREE.Vector3(-.80595,0,-.59199).normalize();
  const center=new THREE.Vector3(-85.919636,.09,-31.547404);
  const eye=center.clone().addScaledVector(dir,-1.05);
  function along(offset,y){
    const p=eye.clone().addScaledVector(cross,offset);p.y=y;
    return new THREE.Raycaster(p,dir,0,1.65).intersectObject(root,true);
  }
  assert.equal(along(0,.09).length,0);
  for(const offset of [-.10,.10])assert.ok(along(offset,.09).length>0);
  assert.ok(along(0,.23).length>0);
  const below=new THREE.Raycaster(center,new THREE.Vector3(0,1,0)).intersectObject(root,true)[0];
  assert.ok(Math.abs(below.point.y-.192)<1e-4);
});

const arcade=root.getObjectByName('2 Townsend entrance and Marina Apartments street arcades');
const portal=(u,v,y)=>new THREE.Vector3(-85.919636+.06*(.80595*u-.59199*v),y,
  -31.547404+.06*(.59199*u+.80595*v));
function cast(a,b){
  const d=b.clone().sub(a);
  return new THREE.Raycaster(a,d.clone().normalize(),0,d.length()).intersectObject(root,true)[0];
}
function first(u,y){
  return cast(portal(u,10,y),portal(u,2,y));
}
function pigment(hit){
  assert.ok(arcade&&hit?.object===arcade,hit?.object.name);
  return new THREE.Color().fromBufferAttribute(arcade.geometry.attributes.color,hit.face.a).getHexString();
}
test('the dated corner has six banded round columns and a clear approach under the separate address canopy',()=>{
  assert.ok(arcade);
  for(const s of [-1,1]){
    for(const [x,d] of [[1.73,6.79],[2.98,8.06],[4.82,8.06]]){
      const hit=first(s*x,.087);
      assert.equal(pigment(hit),'ded9c9');
      assert.ok(Math.abs(hit.distance/.06-(10-d-.27))<.02);
      for(const collar of [.068,.095])assert.equal(pigment(first(s*x,collar)),'a7b2ac');
      assert.equal(pigment(first(s*x,.059)),'ded9c9');
      assert.equal(pigment(first(s*x,-.039)),'ded9c9');
    }
    for(const y of [.059,.115,.175])assert.equal(first(s*1.27,y),undefined);
  }
  const face=first(.35,.235);
  assert.ok(Math.abs(face.distance/.06-1.49)<.01);
  assert.equal(pigment(face),'586d70');
  assert.equal(pigment(first(.02,.251)),'ded9c9');
  assert.ok(arcade.geometry.index.count/3<5400);
});
test('the projecting bays and open grille stand in front of the recessed central glazing',()=>{
  for(const s of [-1,1]){
    assert.equal(pigment(first(s*3.71,.205)),'a47870');
    assert.equal(pigment(first(s*3.71,.243)),'dacbc4');
    assert.equal(pigment(first(s*3.9,.321)),'738e98');
    const ring=first(s*1.345,.696),back=first(s*.42,.696);
    assert.equal(pigment(ring),'a7b2ac');
    assert.equal(pigment(back),'738e98');
    assert.ok((back.distance-ring.distance)/.06>3);
    const casing=first(s*3.55,.107),room=first(s*3.55,.116);
    assert.equal(pigment(casing),'c4c4b7');
    assert.equal(pigment(room),'405355');
    assert.ok((room.distance-casing.distance)/.06>.10);
  }
});
test('both street walls have a recessed shopfront, coursed piers and a single balcony rail ahead of the rooms',()=>{
  for(const [side,outer,pier,opening] of [[-1,9.34,18.9,22.3],[1,9.76,18.95,21.6]]){
    function along(t,y){
      const at=d=>portal(side*(d+t)*Math.SQRT1_2,(d-t)*Math.SQRT1_2,y);
      return cast(at(11),at(6));
    }
    const post=along(pier,.091),light=along(opening,.07),rail=along(opening,.297),room=along(opening,.336);
    assert.equal(pigment(post),'a47870');
    assert.ok(Math.abs((11-post.distance/.06)-outer)<.01);
    assert.equal(pigment(along(pier,.116)),'845b56');
    assert.ok(light.distance-post.distance>.048);
    assert.equal(pigment(rail),'ded9c9');
    assert.ok(room.distance-rail.distance>.048);
  }
});
test('Building 4 retains ten occupied stacks with three upper lights each and no generic ground panes',()=>{
  const lights=windows.filter(({x,z})=>{
    const u=((x+85.919636)*.80595+(z+31.547404)*.59199)/.06;
    const v=((z+31.547404)*.80595-(x+85.919636)*.59199)/.06;
    const t=(Math.abs(u)-v)*Math.SQRT1_2,d=(Math.abs(u)+v)*Math.SQRT1_2;
    return t>0&&t<(u<0?59.4:49.25)&&d>8.2&&d<9.3;
  });
  assert.equal(lights.length,30);
  for(const y of [.317,.501,.685])assert.equal(lights.filter(p=>Math.abs(p.y-y)<1e-5).length,10);
  for(const p of lights){
    const n=new THREE.Vector3(Math.sin(p.ry),0,Math.cos(p.ry));
    const c=new THREE.Vector3(p.x,p.y,p.z),eye=c.clone().addScaledVector(n,.16);
    const hit=cast(eye,c.clone().addScaledVector(n,-.01));
    assert.equal(pigment(hit),'738e98');
    assert.ok(Math.abs(hit.distance-.16-.019*.06)<.00002);
  }
});

const apron=root.getObjectByName('Building 4 entrance paving and Embarcadero curb');
test('entrance paving meets all six feet and the surveyed sidewalk, leaving the road and passage open',()=>{
  assert.ok(apron);
  function height(u,v){
    const ray=new THREE.Raycaster(portal(u,v,.18),new THREE.Vector3(0,-1,0));
    return ray.intersectObject(apron)[0]?.point.y;
  }
  for(const s of [-1,1]){
    for(const [u,v] of [[1.73,6.79],[2.98,8.06],[4.82,8.06]])
      assert.ok(Math.abs(height(s*u,v+.31)-.057)<1e-5);
    assert.equal(height(s*20.1,10),undefined);
    assert.equal(height(s*6,22),undefined);
  }
  for(const u of [-9,-4,0,4,9]){
    const [a,b]=survey.streets.sidewalk[33][0].slice(2,4);
    const local=([x,z])=>((x+85.919636)*.80595+(z+31.547404)*.59199)/.06;
    const t=(u-local(a))/(local(b)-local(a));
    const x=a[0]+t*(b[0]-a[0]),z=a[1]+t*(b[1]-a[1]);
    const v=((z+31.547404)*.80595-(x+85.919636)*.59199)/.06;
    assert.ok(Math.abs(height(u,v-.005)-.045)<.00005);
    assert.equal(height(u,v+.05),undefined);
    assert.ok(height(u,10)>.045&&height(u,10)<.058);
  }
  for(const v of [-11,-5,0,4,7,10,12,14])assert.ok(height(0,v)<.059);
});
test('the supported Walk eye and low close-up meet the curb instead of seeing column feet under it',()=>{
  const curb=survey.streets.curb[49][0],a=curb[31],b=curb[30];
  const edge=new THREE.Vector3(b[0]-a[0],0,b[1]-a[1]).normalize();
  const normal=new THREE.Vector3(-edge.z,0,edge.x);
  for(const [eye,target,fov,py] of [[portal(0,54,.130),portal(0,8.4,.178),22,585],
    [portal(0,54,.130),portal(0,8.4,.045),19.2,480],[portal(0,22,.061),portal(0,5,.24),43,780]]){
    const camera=new THREE.PerspectiveCamera(fov,1.6,.01,1800);
    camera.position.copy(eye);camera.lookAt(target);camera.updateMatrixWorld();
    for(const px of [470,970]){
      const ray=new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(px/720-1,1-py/450),camera);
      const hit=ray.intersectObject(root,true)[0];
      assert.ok(apron&&hit?.object===apron);
      assert.ok(hit.point.y>=.031&&hit.point.y<=.049);
      assert.ok(Math.abs(hit.point.clone().sub(new THREE.Vector3(a[0],0,a[1])).dot(normal))<.0011);
    }
  }
});
const bakery=root.getObjectByName("Town's End original restaurant and bakery fascia");
const north=(s,y,d)=>portal((s+d)*Math.SQRT1_2,(d-s)*Math.SQRT1_2,y);
const fromStreet=(s,y)=>cast(north(s,y,11),north(s,y,7));
test('original bakery ledge stops before the second square support and fronts a divided four-light window',()=>{
  assert.ok(bakery);
  for(const s of [-1.92,.44,3.1,6.5]){
    const h=fromStreet(s,.197);
    assert.ok(h?.object===bakery);
    assert.ok(Math.abs(h.distance/.06-1.04)<.002);
  }
  assert.equal(pigment(fromStreet(6.7,.197)),'a47870');
  assert.equal(pigment(fromStreet(-.43,.126)),'ded9c9');
  for(const s of [4.65,7.45])assert.equal(pigment(fromStreet(s,.126)),'a47870');
  for(let i=0;i<=4;i++)assert.equal(pigment(fromStreet(.23+i*.73,.116)),'c4c4b7');
  for(let i=0;i<4;i++)assert.equal(pigment(fromStreet(.595+i*.73,.116)),'405355');
  assert.equal(pigment(fromStreet(1.19,.131)),'e4b882');
  assert.equal(pigment(fromStreet(3.3,.116)),'a47870');
});
test('blue tubing, warm lettering, address, downlights and pendants have selective night light',()=>{
  function light(hit){
    const g=hit.object.geometry,energy=g.getAttribute('signLight');
    assert.ok(energy?.normalized);
    return Array.from(energy.array.slice(hit.face.a*3,hit.face.a*3+3));
  }
  assert.deepEqual(light(first(.02,.251)),[36,30,21]);
  assert.deepEqual(light(first(2.98,.12)),[0,0,0]);
  for(const side of [-1,1])
    assert.deepEqual(light(cast(portal(3.64*side,7.55,.14),portal(3.64*side,7.55,.20))),[83,63,37]);
  assert.deepEqual(light(fromStreet(1.19,.131)),[125,65,21]);
  assert.deepEqual(light(fromStreet(-2.025+44*.01124,(3.868-14*.0087)*.06)),[20,126,205]);
  assert.deepEqual(light(fromStreet(4.2,.197)),[0,0,0]);
  const energy=bakery.geometry.attributes.signLight;
  assert.ok(energy.array.some((n,i)=>i%3===0&&n===55&&energy.array[i+1]===46&&energy.array[i+2]===34));
});
