import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {fremontCrossingWalkerCount,fremontCrossingWalkerPose as pose,updateFremontCrossingWalkers as update} from '../app/fremont-crossing-walkers.ts';
import {addSurveyBlocks} from '../app/survey-blocks.ts';
import {driverPose} from '../app/driver-rides.ts';
import {createPeople} from '../app/people.ts';
import {fremontPedestrianHeads,fremontPoles} from '../app/fremont-howard-signals.ts';
import {marketPedestrianPhase} from '../app/waterfront-signals.ts';

test('both trips start on WALK, traverse the marked envelope in either direction and wait behind each warning',()=>{
  for(const [i,leg] of [[0,[162,286,189,221]],[1,[53,188,285,317]]]){
    const seen=[],head=fremontPedestrianHeads[i===0?6:2];
    let last=pose(-.05,i);
    const initial=i===0?last.v:last.u;
    let inside=initial>leg[0]&&initial<leg[1];
    for(let n=0;n<2560;n++){
      const t=n*.05,p=pose(t,i),[along,across]=i===0?[p.v,p.u]:[p.u,p.v];
      const roadway=along>leg[0]&&along<leg[1],phase=marketPedestrianPhase(t+head.clockOffset);
      if(roadway){
        assert.ok(across>leg[2]+2&&across<leg[3]-2);
        assert.notEqual(phase,'stop');
        assert.equal(p.standing,false);
        if(!inside){assert.equal(phase,'walk');seen.push(Math.sign(i===0?p.v-last.v:p.u-last.u));}
      }
      if(last.standing&&!p.standing&&Math.abs(last.y-.04)<.004)assert.equal(phase,'walk');
      assert.ok(Math.hypot(last.x-p.x,last.z-p.z)<=.05*1.5*.06);
      assert.ok(Math.abs(Math.atan2(Math.sin(p.heading-last.heading),Math.cos(p.heading-last.heading)))<.16);
      for(const pole of Object.values(fremontPoles))assert.ok(Math.hypot(pole.x-p.x,pole.z-p.z)>.032);
      assert.ok(Math.hypot(p.u-210.2881,p.v-294.4979)>4.1,'clear of the 215 high-pressure hydrant');
      inside=roadway;last=p;
    }
    assert.deepEqual([...new Set(seen)].sort(),[-1,1]);
  }
});

test('both shoes follow the actual asphalt and both pairs of graded aprons through turns, seeks and culling',()=>{
  const meshes=[];
  addSurveyBlocks(g=>{
    const m=new T.Mesh(g);
    g.computeBoundingBox();
    if(!g.userData.roadPaint&&g.boundingBox.min.x<-27.6&&g.boundingBox.max.x>-30.0&&
      g.boundingBox.max.z>-33&&g.boundingBox.min.z<-31.0)meshes.push(m);
    return m;
  });
  const ray=new T.Raycaster(undefined,new T.Vector3(0,-1,0),0,.10);
  function floor(x,z){
    ray.ray.origin.set(x,.10,z);
    return ray.intersectObjects(meshes.filter(({geometry:{boundingBox:b}})=>x>=b.min.x&&x<=b.max.x&&z>=b.min.z&&z<=b.max.z))[0]?.point.y;
  }
  const people=createPeople(4,1),mat=new T.Matrix4(),foot=new T.Vector3();
  const shoes=people.group.getObjectByName('Shoes');
  people.setViewer(-30,-32);
  for(let n=0;n<=512;n++){
    const t=n*.25;
    update(people,1,t,-30,-32,2);
    for(let i=0;i<fremontCrossingWalkerCount;i++){
      const q=pose(t,i),support=floor(q.x,q.z);
      assert.ok(Math.abs(support-q.y)<.00105,'graded center '+[t,i,support,q.y]);
      for(let j=0;j<2;j++){
        shoes.getMatrixAt((1+i)*2+j,mat);foot.setFromMatrixPosition(mat);
        const h=floor(foot.x,foot.z);
        assert.ok(h!==undefined&&foot.y>=h-.0009&&foot.y<h+.018,'shoe '+[t,i,j,h,foot.y]);
      }
    }
  }
  update(people,1,254,40,40);
  assert.ok(people.isHidden(1)&&people.isHidden(2));
  update(people,1,253,-30,-32);
  assert.ok(!people.isHidden(1)&&!people.isHidden(2));
  shoes.getMatrixAt(2,mat);const a=mat.toArray();
  update(people,1,347,-30,-32);update(people,1,253,-30,-32);
  shoes.getMatrixAt(2,mat);assert.deepEqual(mat.toArray(),a);
});

test('the real passenger sees the far-lane walker before turning with clearance at both zebras',()=>{
  const minima=[Infinity,Infinity];
  for(let n=24500;n<=26300;n++){
    const t=n/100,{eye,look}=driverPose('bridge',t),dx=look.x-eye.x,dz=look.z-eye.z,L=Math.hypot(dx,dz);
    for(let i=0;i<2;i++){
      const p=pose(t,i),x=(p.x-eye.x)/.06,z=(p.z-eye.z)/.06;
      const along=(x*dx+z*dz)/L,across=(-x*dz+z*dx)/L;
      // Symmetrically expand around the passenger eye for its lateral offset
      // and the body overhangs of the city's 4.74 × 1.85 m passenger car.
      const gap=Math.hypot(Math.max(0,Math.abs(along)-2.70),Math.max(0,Math.abs(across)-1.34))-.35;
      minima[i]=Math.min(minima[i],gap);
      if(i===0&&n>=25100&&n<=25400)assert.ok(along>0&&Math.abs(Math.atan2(across,along))<.38&&p.v<224&&!p.standing);
    }
  }
  assert.ok(minima[0]>9.5&&minima[1]>4,minima.join(','));
});
