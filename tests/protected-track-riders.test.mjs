import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {protectedTrackRider,trackRidePeriod} from '../app/protected-track-riders.ts';
import {howardMissionCyclePoint} from '../app/howard-mission-bikeway.ts';
import {waterfrontCyclist,waterfrontCyclistCount,bicycleScale,bicycleWheelBottom} from '../app/waterfront-routes.ts';
import {bicycleContacts,createWaterfrontBicycle,pedalBicycle} from '../app/waterfront-bicycle.ts';

test('both new riders stay in the directional lanes, turn inside the ends, and return without a jump',()=>{
  assert.equal(waterfrontCyclistCount,5);
  let minimum=Infinity,maxSpeed=0,slowTurn=0;
  for(let i=0;i<2;i++){
    const seen=new Set();
    for(let t=0;t<trackRidePeriod;t+=.021){
      const p=waterfrontCyclist(t,i+3),q=protectedTrackRider(t+.001,i),other=protectedTrackRider(t,1-i);
      const u=(p.x+56)*132,n=howardMissionCyclePoint(u,1),s=howardMissionCyclePoint(u,-1);
      const speed=Math.hypot(q.x-p.x,q.z-p.z)*1000;
      minimum=Math.min(minimum,Math.hypot(other.x-p.x,other.z-p.z));maxSpeed=Math.max(maxSpeed,speed);
      assert.ok(u>=4369.499&&u<=5597.501);
      assert.ok(p.z>=s.z-1e-7&&p.z<=n.z+1e-7);
      assert.equal(p.y,.031);
      assert.ok(Math.cos(p.heading)*(q.x-p.x)+Math.sin(p.heading)*(q.z-p.z)>.000045);
      assert.ok(Math.abs(Math.atan2(Math.sin(q.heading-p.heading), Math.cos(q.heading-p.heading)))<.003);
      if(u>4377&&u<5590){
        const forward=Math.cos(p.heading)>0;
        assert.ok(Math.abs(p.z-(forward?n:s).z)<1e-7);seen.add(forward);
      }else slowTurn=Math.max(slowTurn,speed);
    }
    assert.equal(seen.size,2);
    const first=protectedTrackRider(0,i),last=protectedTrackRider(trackRidePeriod,i);
    assert.ok(Math.hypot(first.x-last.x,first.z-last.z)<1e-9);
  }
  assert.ok(minimum>.110,'riders must pass with at least 1.83 m between centres: '+minimum);
  assert.ok(maxSpeed<.301&&maxSpeed>.29);assert.ok(slowTurn<.068);
});
test('the tire contact patch meets asphalt and pedaling moves both legs with both spoke sets in two opaque meshes',()=>{
  const m=new T.MeshStandardMaterial({vertexColors:true}),bike=createWaterfrontBicycle(3,m);
  const [frame,legs]=bike.children;
  assert.equal(bike.children.length,2);assert.equal(frame.material,legs.material);
  frame.geometry.computeBoundingBox();
  assert.ok(Math.abs((frame.geometry.boundingBox.min.y-bicycleWheelBottom)*bicycleScale)<1e-7);
  const a=new T.Vector3(),b=new T.Vector3();let moving=0;
  pedalBicycle(bike,0);
  for(let i=0;i<legs.geometry.attributes.position.count;i+=8){
    pedalBicycle(bike,0);legs.getVertexPosition(i,a);pedalBicycle(bike,Math.PI);legs.getVertexPosition(i,b);
    if(a.distanceTo(b)>.06)moving++;
  }
  assert.ok(moving>15);
  assert.equal(legs.geometry,createWaterfrontBicycle(1,m).children[1].geometry);
  assert.equal(legs.geometry.morphTargetsRelative,true);
  frame.geometry.dispose();legs.geometry.dispose();m.dispose();
});

test('all tire receivers share one transparent draw just above pavement and follow each bike',()=>{
  const bikes=[new T.Group(),new T.Group()];
  const {mesh,update}=bicycleContacts(bikes);
  bikes.forEach((b,i)=>{
    const p=protectedTrackRider(18,i);
    b.position.set(p.x,p.y-bicycleWheelBottom*bicycleScale,p.z);b.scale.setScalar(bicycleScale);b.rotation.y=-p.heading;
  });
  update();assert.equal(mesh.count,bikes.length);assert.equal(mesh.material.depthWrite,false);
  const color=mesh.geometry.attributes.color;assert.equal(color.itemSize,4);assert.equal(color.getW(13),0);
  for(const [i,b] of bikes.entries()){
    const mat=new T.Matrix4();mesh.getMatrixAt(i,mat);
    for(const x of [-.4,.4]){
      const mark=new T.Vector3(x,.033,0).applyMatrix4(mat);
      const tire=new T.Vector3(x,bicycleWheelBottom,0).applyMatrix4(b.matrix);
      assert.ok(Math.hypot(mark.x-tire.x,mark.z-tire.z)<1e-5);
      assert.ok(mark.y>tire.y+.00024&&mark.y<tire.y+.001);
    }
  }
  mesh.geometry.dispose();mesh.material.dispose();mesh.dispose();
});

test('five riders drive the crank forward and roll both spoke sets by distance, through lap seams and seeks',()=>{
  const bike=createWaterfrontBicycle(0,new T.MeshStandardMaterial()),copy=bike.clone();
  const moving=copy.children[1],base=moving.geometry.attributes.position;
  const colors=moving.geometry.attributes.color,spoke=new T.Color('#77847e'),v=new T.Vector3();
  const tips=[-.4,.4].map(axle=>{
    for(let i=0;i<base.count;i++){
      if(Math.abs(colors.getX(i)-spoke.r)<1e-6 && base.getX(i)-axle>.21 && base.getX(i)-axle<.23)return i;
    }
    assert.fail('missing spoke at bearing '+axle);
  });
  function directions(t,i){
    pedalBicycle(copy,waterfrontCyclist(t,i).crank);
    return tips.map((tip,w)=>{
      const bearing=w===0?-.4:.4;
      moving.getVertexPosition(tip,v);
      const x=v.x-bearing,y=v.y-.3;
      assert.ok(Math.abs(Math.hypot(x,y)-Math.hypot(base.getX(tip)-bearing,base.getY(tip)-.3))<1e-6);
      assert.ok(Math.abs(v.z-base.getZ(tip))<1e-6);
      return Math.atan2(y,x);
    });
  }
  for(let i=0;i<5;i++)for(let t=-trackRidePeriod;t<trackRidePeriod;t+=.119){
    const dt=.016,p=waterfrontCyclist(t,i),q=waterfrontCyclist(t+dt,i);
    const distance=Math.hypot(q.x-p.x,q.z-p.z);
    assert.ok(q.crank<p.crank);
    const before=directions(t,i),after=directions(t+dt,i);
    for(let w=0;w<2;w++){
      const d=before[w]-after[w],rolled=Math.atan2(Math.sin(d),Math.cos(d))*.275*bicycleScale;
      assert.ok(Math.abs(rolled-distance)<.005*.06,'wheel travel differs from road at '+[i,t,rolled,distance]);
    }
  }
  assert.deepEqual(bike.children[1].morphTargetInfluences,[0,0,0,0,0,0,0,0,0]);
  assert.notDeepEqual(bike.children[1].morphTargetInfluences,moving.morphTargetInfluences);
});

test('each shoe rests on a level pedal throughout forward crank travel',()=>{
  const bike=createWaterfrontBicycle(0,new T.MeshStandardMaterial()),legs=bike.children[1];
  const vertices=legs.geometry.attributes.position,colors=legs.geometry.attributes.color;
  const point=new T.Vector3(),shoe=new T.Color('#413e35'),pedal=new T.Color('#565951');
  for(let step=0;step<=32;step++){
    pedalBicycle(bike,-step*Math.PI/16);
    for(const side of [-1,1]){
      const sole=new T.Vector3(),deck=new T.Box3();
      sole.y=Infinity;
      for(let i=0;i<vertices.count;i++){
        legs.getVertexPosition(i,point);
        if(Math.sign(point.z)!==side)continue;
        if(Math.abs(colors.getX(i)-pedal.r)<1e-7)deck.expandByPoint(point);
        if(Math.abs(colors.getX(i)-shoe.r)<1e-7 && point.y<sole.y)sole.copy(point);
      }
      assert.ok(Math.abs(sole.y-deck.max.y)<1e-6);
      assert.ok(sole.x>=deck.min.x && sole.x<=deck.max.x && sole.z>=deck.min.z && sole.z<=deck.max.z);
    }
  }
});
