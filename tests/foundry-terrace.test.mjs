import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {FacadePanels} from '../app/facade-panels.ts';
import {addFoundrySquare} from '../app/foundry-square.ts';
import {addFoundryTerrace,foundryBowls} from '../app/foundry-terrace.ts';
import {foundryCafeVisitorPose,updateFoundryCafeVisitor} from '../app/foundry-cafe-visitor.ts';
import {createPeople} from '../app/people.ts';

const plate=([u,v],h)=>[-27.00800104+.0012973094*u-.0084729829*v,.045+.06*h,-33.37263659+.0084728164*u+.001296584*v];
function top(mesh,x,z,from,to){
  return new T.Raycaster(new T.Vector3(x,from,z),new T.Vector3(0,-1,0),0,from-to).intersectObject(mesh)[0];
}
function model(){
  const root=new T.Group();
  addFoundrySquare({id:136104349},root,[]);
  assert.equal(root.children.length,1);
  return root.children[0];
}
test('the six freestanding bowls have a raised sitting rim, inset soil and foliage on the paved south terrace',()=>{
  const full=model(),panels=new FacadePanels();
  addFoundryTerrace(panels,plate);
  assert.equal(foundryBowls.length,6);
  assert.ok(panels.indices.length/3<=1260);
  for(const [u,v,r,h] of foundryBowls){
    const [x,,z]=plate([u+7*.77*r,v],0);
    const hit=top(full,x,z,.145,.044);
    assert.ok(hit?.face.normal.y>.97&&Math.abs(hit.point.y-plate([u,v],.452)[1])<.0004,'seat on broad rim '+u);
    const [sx,,sz]=plate([u+7*.48*r,v],0);
    const soil=top(full,sx,sz,plate([u,v],.39)[1],.045);
    assert.ok(soil&&soil.point.y<plate([u,v],.378)[1]&&soil.point.y>plate([u,v],.366)[1]);
    const [cx,,cz]=plate([u,v],0);let crest=0;
    for(let i=0;i<panels.positions.length;i+=3){
      const [vx,vy,vz]=panels.positions.slice(i,i+3);
      if(Math.hypot(vx-cx,vz-cz)<=r*.061)crest=Math.max(crest,(vy-.045)/.06);
    }
    assert.ok(crest<=h&&crest>h*.88);
  }
});

test('the café customer gets off the granite seat, walks between the bowls and door leaves, then comes back',()=>{
  const building=model(),people=createPeople(3,1),slot=2,staff=1,seat=foundryCafeVisitorPose(0);
  people.setViewer(seat.x,seat.z);
  const [doorX,,doorZ]=plate([-532.4,487.35],0),[endX,,endZ]=plate([-532.4,496],0);
  const down=plate([-550,359.5],.41)[1],matrix=new T.Matrix4(),shoes=people.group.getObjectByName('Shoes');
  let entered=false,restedInside=0,returned=false,crossedDoor=false,previous=seat;
  for(let n=0;n<=480;n++){
    const t=n/4,p=foundryCafeVisitorPose(t);
    assert.ok(Math.hypot(p.x-previous.x,p.z-previous.z)<.023,'no step jumps');
    const angle=p.heading-previous.heading;
    assert.ok(Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)))<.85,'no sudden turn');
    for(const [u,v,r] of foundryBowls){
      const [x,,z]=plate([u,v],0);
      assert.ok(Math.hypot(p.x-x,p.z-z)>(r+.27)*.06);
    }
    if(Math.hypot(p.x-doorX,p.z-doorZ)<.025)crossedDoor=true;
    if(Math.hypot(p.x-endX,p.z-endZ)<.0002){entered=true;if(!p.pace)restedInside++;}
    if(entered&&p.seated===1)returned=true;
    updateFoundryCafeVisitor(people,slot,staff,t,12,seat.x,seat.z);
    for(const j of [0,1]){
      shoes.getMatrixAt(slot*2+j,matrix);
      const foot=new T.Vector3().setFromMatrixPosition(matrix);
      const ground=top(building,foot.x,foot.z,.19,.043);
      assert.ok(ground&&Math.abs(ground.point.y-p.y)<.0004,JSON.stringify({t,foot,y:p.y,ground:ground?.point,normal:ground?.face.normal}));
      assert.ok(foot.y>=ground.point.y-.0002&&foot.y<ground.point.y+.016);
    }
    if(p.seated===1)assert.ok(Math.abs(top(building,p.x,p.z,.12,.044).point.y-down)<.00001);
    previous=p;
  }
  assert.ok(crossedDoor&&entered&&restedInside>=50&&returned);
  for(const [hour,x] of [[18,seat.x],[13,seat.x+30]]){
    updateFoundryCafeVisitor(people,slot,staff,5,hour,x,seat.z);
    assert.ok(people.isHidden(slot)&&people.isHidden(staff));
  }
  updateFoundryCafeVisitor(people,slot,staff,5,12,seat.x,seat.z);
  assert.ok(!people.isHidden(slot)&&!people.isHidden(staff));
  for(const j of [0,1]){
    shoes.getMatrixAt(staff*2+j,matrix);
    const foot=new T.Vector3().setFromMatrixPosition(matrix);
    const floor=top(building,foot.x,foot.z,.14,.043);
    assert.ok(floor&&Math.abs(floor.point.y-plate([-508.6,510.45],.023)[1])<.00001);
    assert.ok(foot.y>=floor.point.y&&foot.y<floor.point.y+.012);
  }
});
