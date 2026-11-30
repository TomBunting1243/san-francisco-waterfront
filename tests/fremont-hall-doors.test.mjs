import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import map from '../public/data/sf-waterfront.json' with {type:'json'};
import {addSalesforceTransitCenter} from '../app/salesforce-transit-center.ts';
import {plazaPoint,plazaPlan} from '../app/fremont-station-frame.ts';
import {bayEGlassName} from '../app/fremont-plaza-hall.ts';
import {fremontHallPassengerPose} from '../app/fremont-hall-passenger.ts';

function build(){const r=new T.Group();addSalesforceTransitCenter(map.buildings.find(b=>b.id===542375290),r);return r;}
function probe(root,d,h,inside=false){
  const point=s=>new T.Vector3(...plazaPoint(s,d,h));
  const a=point(inside?-16:-14.98),b=point(inside?-14.98:-16);
  return new T.Raycaster(a,b.clone().sub(a).normalize(),0,a.distanceTo(b)).intersectObjects(root.children,false);
}

test('two glazed leaves and their metal rails clear the portal together while the sidelights remain in place',()=>{
  const root=build(),other=build(),glass=root.getObjectByName(bayEGlassName),update=root.userData.updateFremontDoor;
  assert.equal(root.children.length,3);
  const attr=glass.geometry.getAttribute('color'),position=glass.geometry.getAttribute('position');
  assert.equal(attr.itemSize,4);
  for(const inside of [false,true]){
    update(0);
    for(const d of [1.65,3.2]){
      const closed=probe(root,d,1.65,inside)[0];assert.equal(closed.object,glass);
      assert.equal(attr.getW(closed.face.a),.25);
      const rail=probe(root,d,.23,inside)[0];assert.equal(rail.object,glass);
      assert.equal(attr.getW(rail.face.a),1);
    }
    const still=probe(root,.7,1.4,inside)[0].point;
    const transom=probe(root,2.7,2.75,inside)[0].point;
    update(1);
    for(const h of [.16,.23,.9,1.65,2.34])for(const d of [1.39,1.83,2.46,3.09,3.53]){
      assert.equal(probe(root,d,h,inside).length,0,'clear opening at '+[d,h,inside]);
    }
    assert.ok(probe(root,.7,1.4,inside).some(hit=>hit.point.distanceTo(still)<.000001));
    assert.ok(probe(root,2.7,2.75,inside).some(hit=>hit.point.distanceTo(transom)<.000001));
    assert.ok(probe(other,2.3,1.65,inside).length>0);
    update(.5);
    assert.equal(probe(root,2.46,1.5,inside).length,0);
    assert.ok(probe(root,1.83,1.5,inside).length>0);
  }
  assert.equal(position.version,0,'door updates upload no changed position buffer');
  const second=other.getObjectByName(bayEGlassName);other.userData.updateFremontDoor(.75);
  assert.equal(glass.morphTargetInfluences[0],.5);assert.equal(second.morphTargetInfluences[0],.75);
});

test('both approaches trigger the leaves before the traveler, with shoulder and head clearance',()=>{
  const root=build();
  for(const start of [-19,74]){
    let advancing=false,entered=false,left=false;
    for(let t=start;t<start+33;t+=.08){
      const p=fremontHallPassengerPose(t);
      const [s,d]=plazaPlan([p.x,p.z]);
      root.userData.updateFremontDoor(p.doorOpen);
      if(!entered&&p.doorOpen>.01&&Math.abs(s+15.5)>1.4)advancing=true;
      if(Math.abs(s+15.5)<.6){
        entered=true;assert.ok(advancing);
        assert.equal(p.doorOpen,1);
        for(const h of [.19,1.1,1.93])for(const side of [-.31,.31]){
          assert.equal(probe(root,d+side,h,start>0).length,0);
        }
      }else if(entered&&p.doorOpen===0)left=true;
    }
    assert.ok(entered&&left);
  }
});
