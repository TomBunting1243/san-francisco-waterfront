import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {FacadePanels} from '../app/facade-panels.ts';
import {appendParkTowerPlaza,parkTowerPlazaPoint as pt,parkTowerPlazaVisitorPose as pose,
  updateParkTowerPlazaVisitor} from '../app/park-tower-plaza.ts';
import {parkPlazaLamps} from '../app/park-tower.ts';
import {addSurveyBlocks} from '../app/survey-blocks.ts';

const f=new FacadePanels(),lit=new FacadePanels(),grid=[];appendParkTowerPlaza(f,lit,grid,parkPlazaLamps);
const plaza=f.mesh(new T.MeshStandardMaterial()),city=[];
addSurveyBlocks(g=>{const mesh=new T.Mesh(g);city.push(mesh);return mesh;});
const paving=lit.mesh(new T.MeshStandardMaterial());plaza.add(paving);
const down=new T.Vector3(0,-1,0);
function hits(u,v,h,objects){
  return new T.Raycaster(new T.Vector3(...pt(u,v,h)),down,0,.12).intersectObjects(objects);
}

test('the covered floor meets the municipal walks at Beale and Howard and stops at the recessed walls',()=>{
  for(const [u,v] of [[4,3.15],[7.5,8.2],[7.9,19],[6.5,33],[23,2.2]]){
    assert.equal(hits(u,v,.4,city).length,0);
    const h=hits(u,v,.4,[plaza]);assert.equal(h.length,1);assert.ok(Math.abs(h[0].point.y-.045)<1e-6);
  }
  for(const [u,v] of [[9.1,8],[8.51,20],[9.1,33],[24,2.85]])assert.equal(hits(u,v,.5,[plaza]).length,0);
  for(const v of [8.1,15.2,32.3]){
    const edge=-1.91930-(v-5.50961)*.06425/(40.2-5.50961);
    for(const du of [-.006,.006]){
      const h=hits(edge+du,v,.4,[plaza,...city]).filter(hit=>hit.point.y>.04495);
      assert.equal(h.length,1);assert.ok(Math.abs(h[0].point.y-.045)<.00013);
    }
  }
  for(const u of [3.7,15.2,29.1]){
    const edge=-1.94961+(u+2)*.60958/39.6;
    for(const dv of [-.006,.006])assert.equal(hits(u,edge+dv,.4,[plaza,...city]).filter(hit=>hit.point.y>.04495).length,1);
  }
});

test('the three planted square tubs and taller rear container share one batch and rest directly on the floor',()=>{
  for(const [u,v,height,width] of [[2.05,4.7,.46,1.08],[2.05,7.85,.46,1.08],
    [2.05,11,.46,1.08],[4.55,14.35,.60,1.35]]){
    const crown=hits(u+.02,v+.035,1.5,[plaza])[0];
    assert.ok(crown&&crown.point.y>pt(u,v,height)[1]+.0001);
    const start=new T.Vector3(...pt(u-width,v,.016)),end=new T.Vector3(...pt(u,v,.016)),dir=end.clone().sub(start);
    const face=new T.Raycaster(start,dir.normalize(),0,width*.06).intersectObject(plaza)[0];
    assert.ok(face&&face.face.normal.y<.15);
    assert.ok(Math.abs(face.distance/.06-width*.5)<.03);
  }
  assert.ok(plaza.geometry.index.count/3<800);
});

test('the visitor walks on the plaza, clears the planting and piers, turns toward the artwork and leaves without a jump',()=>{
  const angle=Math.atan2(-.1583,.9874),c=Math.cos(angle),s=Math.sin(angle);
  const [x,,z]=pt(4.8,20);
  for(const t of [299,301,304]){
    const p=pose(t);assert.ok(p.standing&&Math.hypot(p.x-x,p.z-z)<1e-8);
    assert.ok(Math.abs(p.heading-angle)<1e-5);
  }
  assert.ok(!pose(295).standing&&!pose(309).standing);
  let previous=pose(245),walking=0;
  for(let n=1;n<=800;n++){
    const p=pose(245+n/10),dx=(p.x+26.848)/.06,dz=(p.z+25.009)/.06,u=dx*c+dz*s,v=-dx*s+dz*c;
    assert.ok(Math.hypot(p.x-previous.x,p.z-previous.z)<.0071);
    if(!p.standing)walking++;
    const ground=hits(u,v,.10,[plaza])[0];
    assert.ok(ground&&Math.abs(ground.point.y-p.y)<1e-7);
    for(const [a,b,w,d] of [[2.05,4.7,1.08,1.08],[2.05,7.85,1.08,1.08],[2.05,11,1.08,1.08],
      [4.55,14.35,1.35,1.85],[1,1,1.02,1.02],[1,17.3,1.02,1.02],[1,28.4,1.02,1.02]]){
      assert.ok(Math.hypot(Math.max(0,Math.abs(u-a)-w/2),Math.max(0,Math.abs(v-b)-d/2))>.42);
    }
    previous=p;
  }
  assert.ok(walking>400);
  const calls=[],people={isHidden:()=>false,hide:i=>calls.push(i),update:(...args)=>calls.push(args)};
  updateParkTowerPlazaVisitor(people,5,300,12,x,z,-1);
  assert.equal(calls[0][7],true);assert.equal(calls[0][1],x);
  updateParkTowerPlazaVisitor(people,5,300,23,x,z,-1);
  updateParkTowerPlazaVisitor(people,5,300,12,x+20,z,-1);
  assert.deepEqual(calls.slice(1),[5,5]);
});

test('the floor carries continuous warm light from the actual plaza fixtures into the shared practical batch',()=>{
  assert.equal(grid.length,lit.positions.length/3*4);
  const rayPower=(u,v)=>{
    const hit=hits(u,v,.20,[paving])[0],indices=[hit.face.a,hit.face.b,hit.face.c];
    return indices.reduce((sum,j,k)=>sum+grid[j*4]*hit.barycoord.getComponent(k),0);
  };
  assert.ok(rayPower(4.4,18.2)>.055);
  assert.ok(rayPower(8.7,9.4)>.055);
  assert.ok(rayPower(25,1.2)<.0001);
  for(let j=0;j<grid.length;j+=4){
    assert.ok(grid[j]>=0&&grid[j]<.18);
    assert.deepEqual(grid.slice(j+1,j+4),[.71,-12,.18]);
  }
  assert.ok(paving.geometry.index.count/3<650);
});
