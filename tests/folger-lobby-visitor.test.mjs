import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createPeople} from '../app/people.ts';
import {folgerHowardPoint,folgerPullPoint,folgerDoorName} from '../app/folger-building.ts';
import {folgerLobbyPose,updateFolgerVisitor} from '../app/folger-lobby-visitor.ts';
import {createLandscape,createCityVignette} from '../app/landscape.ts';

const v=p=>new T.Vector3(...p);
const body=p=>new T.Vector3(p.x,p.y,p.z);
const doorway=v(folgerHowardPoint(21.0,-1.16667)),hinge=v(folgerHowardPoint(20.51168,-1.16667));
const towardStreet=v(folgerHowardPoint(21.0,-.16667)).sub(doorway).normalize();
test('the visitor clears the leaf on both passages and grips the pull from the appropriate side',()=>{
  let last=folgerLobbyPose(279),crossings=0;
  for(let i=1;i<=1800;i++){
    const t=279+i/25,p=folgerLobbyPose(t),a=body(last),b=body(p),angle=-78*p.open*Math.PI/180;
    const tip=v(folgerHowardPoint(20.51168+.90*Math.cos(angle),-1.16667-.90*Math.sin(angle)));
    assert.ok(new T.Line3(hinge,tip).closestPointToPoint(b,true,new T.Vector3()).distanceTo(b)>.25*.06);
    if(a.clone().sub(doorway).dot(towardStreet)*b.clone().sub(doorway).dot(towardStreet)<0){
      crossings++;
      // A person pushing from inside can cross the threshold before the
      // leaf reaches its stop. Check clearance to both fixed jambs too.
      const aperture=v(folgerHowardPoint(21.41168,-1.16667)).sub(hinge);
      const span=b.clone().sub(hinge).dot(aperture.clone().normalize());
      assert.ok(p.open>.6&&span>.23*.06&&span<aperture.length()-.23*.06);
    }
    if(p.hand.amount>=.999){
      const hand=body(p.hand),pull=v(folgerPullPoint(p.open));
      const delta=(t<300?0:.085)*.06;
      assert.ok(Math.abs(hand.distanceTo(pull)-delta)<1e-7);
      assert.ok(hand.distanceTo(b.add(new T.Vector3(0,.081,0)))<.73*.06);
    }
    last=p;
  }
  assert.equal(crossings,2);
  assert.deepEqual(last,folgerLobbyPose(279));
});
test('a paused ride seeks back to the same wrist position and closes the empty door after hours',()=>{
  const people=createPeople(2,0,2),x=doorway.x,z=doorway.z,t=290.35;
  people.setViewer(x+.4,z+.2);const update=(time,h=12,view=x)=>updateFolgerVisitor(people,1,time,h,view,z,-1);
  const open=update(t),hand=people.group.getObjectByName('Wave accents'),m=new T.Matrix4();hand.getMatrixAt(1,m);
  assert.ok(open>0&&open<1);
  assert.ok(new T.Vector3().setFromMatrixPosition(m).distanceTo(v(folgerPullPoint(open)))<.00001);
  update(t+4);const replay=update(t),after=new T.Matrix4();hand.getMatrixAt(1,after);
  assert.equal(replay,open);assert.ok(m.equals(after));
  for(const args of [[t,21,x],[t,12,x+16]]){assert.equal(update(...args),0);assert.ok(people.isHidden(1));}
});
test('the built street supports the soles from the municipal paving into the vestibule',()=>{
  const world=createLandscape();world.root.updateMatrixWorld(true);
  const path=Array.from({length:181},(_,i)=>folgerLobbyPose(279+i*.4));
  const bounds=new T.Box3().setFromPoints(path.map(body)).expandByScalar(.015);
  const chunks=world.architectureChunks.filter(m=>{m.geometry.computeBoundingBox();return m.geometry.boundingBox.intersectsBox(bounds);});
  const caster=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,.025);
  for(const p of path){
    caster.ray.origin.set(p.x,p.y+.012,p.z);
    const hit=caster.intersectObjects(chunks,false).find(h=>h.face.normal.y>.84);
    assert.ok(hit&&Math.abs(hit.point.y-p.y)<.0012,`unsupported at ${p.x},${p.z}: ${hit?.point.y}`);
  }
  const leaf=world.root.getObjectByName(folgerDoorName);
  world.updateFolgerLobby(290.35,12,doorway.x,doorway.z,-1);
  assert.ok(leaf.children[0].rotation.y<-.2);
  const street=createCityVignette('street'),copy=street.root.getObjectByName(folgerDoorName);
  assert.ok(Math.abs(copy.children[0].rotation.y)<1e-9);
  assert.ok(leaf.children[0].rotation.y<-.2);
});
