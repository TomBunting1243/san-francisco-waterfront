import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createPeople} from '../app/people.ts';
import {fremontHallPassengerPose as pose,updateFremontHallPassenger} from '../app/fremont-hall-passenger.ts';
import {fremontPassengerPose} from '../app/fremont-plaza-passengers.ts';
import {fremontCrossingPhase} from '../app/fremont-pedestrian-crossing.ts';
import {plazaPoint,plazaPlan} from '../app/fremont-station-frame.ts';
import {addSalesforceTransitCenter} from '../app/salesforce-transit-center.ts';
import {fremontPlazaFixtures} from '../app/fremont-bus-plaza.ts';
import {createPromenadeTransit} from '../app/promenade-transit.ts';
import paving from '../public/data/fremont-bus-plaza.json' with {type:'json'};
import map from '../public/data/sf-waterfront.json' with {type:'json'};

const station=new T.Group();addSalesforceTransitCenter(map.buildings.find(b=>b.id===542375290),station);
const surface=new T.BufferGeometry();
surface.setAttribute('position',new T.Float32BufferAttribute(paving.vertices.flatMap(p=>plazaPoint(...p)),3));
surface.setIndex(Object.entries(paving.faces).filter(([k])=>!['curb','walkFace'].includes(k)).flatMap(([,ids])=>ids));
const floor=new T.Mesh(surface),fixtures=new T.Mesh(fremontPlazaFixtures());
const body=station.getObjectByName('Salesforce Transit Center elevated bus deck and street-level halls');
const down=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,.07);
function height(x,z){
  down.ray.origin.set(x,.08,z);return down.intersectObjects([floor,body],false)[0]?.point.y;
}
const local=p=>plazaPlan([p.x,p.z]);

test('the walker checks traffic, takes two WALK releases and returns through the same hall doorway',()=>{
  const people=createPeople(1),shoes=people.group.getObjectByName('Shoes'),matrix=new T.Matrix4();
  const visitor=pose(-18),sole=new T.Vector3(),attributes=shoes.geometry.attributes.position;
  people.setViewer(visitor.x+1,visitor.z);
  let previous=pose(-20),forward=0,reverse=0,glass=0;
  const headings=new Set();
  for(let time=-19.9;time<=110;time+=.12){
    const p=pose(time),[s,d]=local(p),[lastS]=local(previous);
    const speed=Math.hypot(p.x-previous.x,p.z-previous.z)/.06/.12;
    assert.ok(speed<1.49,'bounded walking speed '+speed);
    assert.ok(Math.abs(height(p.x,p.z)-p.y)<.00006,'route on true grade '+[time,s,d]);
    if(s>-9.6&&s<7.25){
      assert.ok(d>-.8&&d<2.4&&!p.standing);
      assert.notEqual(fremontCrossingPhase(time),'stop');
      if(lastS<=-9.6){assert.equal(fremontCrossingPhase(time),'walk');forward++;}
      if(lastS>=7.25){assert.equal(fremontCrossingPhase(time),'walk');reverse++;}
    }
    if(p.standing&&Math.abs(s+10.88)<.01)headings.add(Math.round(p.heading*10));
    const opening=updateFremontHallPassenger(people,0,time,undefined,visitor.x+1,visitor.z,-1);
    assert.equal(opening,p.doorOpen);
    if(Math.abs(s+15.5)<.6){assert.equal(opening,1);assert.ok(Math.abs(d-2.46)<.01);glass++;}
    for(let j=0;j<2;j++){
      shoes.getMatrixAt(j,matrix);
      let bottom=Infinity;
      for(let v=0;v<attributes.count;v++){
        sole.fromBufferAttribute(attributes,v).applyMatrix4(matrix);
        bottom=Math.min(bottom,sole.y);
      }
      sole.setFromMatrixPosition(matrix);
      const road=height(sole.x,sole.z);
      assert.ok(road!==undefined&&bottom>=road-.0008&&bottom<=road+.012,'shoe sole '+[time,s,j,bottom,road]);
    }
    for(const [postS,postD] of [[-10.30,-2.75],[10.35,-.77],[21.8,.44]])
      assert.ok(Math.hypot(postS-s,postD-d)>.75);
    if(s>15){
      const other=fremontPassengerPose(time);
      assert.ok(Math.hypot(other.x-p.x,other.z-p.z)>.06,'clear of the C–D passenger');
      const ray=new T.Raycaster(new T.Vector3(p.x,p.y+.08,p.z),new T.Vector3(1,0,0),0,.027);
      for(let a=0;a<6;a++){ray.ray.direction.set(Math.cos(a*Math.PI/3),0,Math.sin(a*Math.PI/3));
        assert.equal(ray.intersectObject(fixtures).length,0,'fixture clearance '+[time,s,d,a]);}
    }
    previous=p;
  }
  assert.equal(forward,1);assert.equal(reverse,1);assert.ok(glass>8&&headings.size>5);
  assert.ok(local(pose(110))[0]<-17&&pose(110).standing);
  assert.equal(updateFremontHallPassenger(people,0,-15,undefined,100,100,-1),0);
  assert.ok(people.isHidden(0));
  const future=pose(12.45,159.8);pose(103,3);assert.deepEqual(pose(12.45,159.8),future);
});
test('the protected journey clears the real front and articulated tail across service and signal offsets',()=>{
  const city=createPromenadeTransit(),coach=city.poses.getObjectByName('38 Geary at Transit Center Bay D');
  const front=coach.getObjectByName('38 Geary motorcoach'),rear=coach.getObjectByName('38 Geary articulated trailer');
  const point=new T.Vector3();
  city.update(0,720,false,'2026-11-29');
  for(let age=0;age<=222;age+=.37){
    city.update(age,720,false,'2026-11-29');city.poses.updateMatrixWorld(true);
    for(let shift=0;shift<225;shift+=1.83){
      const t=age+shift,p=pose(t,age),[s]=local(p);
      if(s>-9.6&&s<7.25)assert.notEqual(fremontCrossingPhase(t,age),'stop');
      for(const [section,lo,hi] of [[front,-6.0,6.16],[rear,-6.12,.18]]){
        point.set(p.x,p.y+.06,p.z);section.worldToLocal(point);
        assert.ok(point.x<lo-.43||point.x>hi+.43||Math.abs(point.z)>1.35+.43,
          'passenger clearance at '+[age,t,s,point.x,point.z]);
      }
    }
  }
});

test('a held WALK delays the whole crossing from either curb, including seeks and culling',()=>{
  const people=createPeople(1),m=new T.Matrix4(),shoe=people.group.getObjectByName('Shoes');
  for(const [zero,westRelease,eastRelease] of [[-150,75,150],[-75,0,150]]){
    const base=225*80000;
    const p=t=>pose(base+t,t-zero),s=t=>local(p(t))[0];
    assert.ok(s(westRelease-2)<-9.6&&s(westRelease+12)>0);
    assert.ok(s(eastRelease-2)>7.3&&s(eastRelease+13)<-3);
    assert.ok(s(eastRelease+27)<-17);
    for(const t of [westRelease-2,westRelease+9,eastRelease+10]){
      const sample=p(t);
      const render=()=>updateFremontHallPassenger(people,0,base+t,t-zero,sample.x+.5,sample.z,-1);
      render();shoe.getMatrixAt(0,m);const expected=m.clone();
      updateFremontHallPassenger(people,0,base+t+120,t-zero+120,120,120,-1);
      render();shoe.getMatrixAt(0,m);
      assert.deepEqual(m.elements,expected.elements);
    }
  }
});
