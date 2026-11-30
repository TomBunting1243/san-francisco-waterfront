import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createPeople} from '../app/people.ts';
import {FacadePanels} from '../app/facade-panels.ts';
import {addFremontPlazaHall} from '../app/fremont-plaza-hall.ts';
import {fremontPlazaFixtures} from '../app/fremont-bus-plaza.ts';
import {plazaPoint,plazaPlan} from '../app/fremont-station-frame.ts';
import {fremontPassengerPose,updateFremontPassenger} from '../app/fremont-plaza-passengers.ts';
import paving from '../public/data/fremont-bus-plaza.json' with {type:'json'};

const ground=new T.BufferGeometry();
ground.setAttribute('position',new T.Float32BufferAttribute(paving.vertices.flatMap(p=>plazaPoint(...p)),3));
ground.setIndex(Object.entries(paving.faces).filter(([k])=>k!=='curb').flatMap(([,ids])=>ids));
const double=new T.MeshBasicMaterial({side:T.DoubleSide});
const floor=new T.Mesh(ground,double),fixtures=new T.Mesh(fremontPlazaFixtures(),double);
const down=new T.Vector3(0,-1,0),ray=new T.Raycaster();
function groundAt(x,z){
  ray.set(new T.Vector3(x,.16,z),down);ray.far=.2;
  return ray.intersectObject(floor)[0]?.point.y;
}
test('a passenger crosses the marked C–D walkway, reads the D display, waits and walks back',()=>{
  const people=createPeople(1);
  const shoe=people.group.getObjectByName('Shoes'),m=new T.Matrix4(),foot=new T.Vector3();
  const start=fremontPassengerPose(0),seen=new Set();
  people.setViewer(start.x+1,start.z);
  let previous=start,reading=0,returned=false;
  for(let i=0;i<=800;i++){
    const t=i/8,p=fremontPassengerPose(t);
    updateFremontPassenger(people,0,t,start.x+1,start.z,-1);
    const h=groundAt(p.x,p.z);
    assert.ok(h!==undefined&&Math.abs(p.y-h)<.00015,'grade at '+t);
    const dist=Math.hypot(p.x-previous.x,p.z-previous.z);
    assert.ok(dist<.011,'continuous walk at human speed');
    if(Math.abs(h-.031)<.00001){
      const [s]=plazaPlan([p.x,p.z]);
      assert.ok(s>17.5&&s<19.3&&!p.standing&&dist>.009,'moving inside the marked crosswalk');
      seen.add('crosswalk');
    }
    for(const j of [0,1]){
      shoe.getMatrixAt(j,m);foot.setFromMatrixPosition(m);
      const y=groundAt(foot.x,foot.z);
      assert.ok(y!==undefined&&foot.y>=y-.0002&&foot.y<y+.018,'shoe supported at '+t);
    }
    for(const h of [.5,1.45])for(const angle of [0,Math.PI/2,Math.PI,3*Math.PI/2]){
      ray.set(new T.Vector3(p.x,p.y+.06*h,p.z),new T.Vector3(Math.cos(angle),0,Math.sin(angle)));
      ray.far=.021;
      assert.equal(ray.intersectObject(fixtures).length,0,'body clearance at '+t);
    }
    if(p.standing&&Math.hypot(p.x-start.x,p.z-start.z)>.2){
      ray.set(new T.Vector3(p.x,p.y+.09,p.z),new T.Vector3(Math.cos(p.heading),0,Math.sin(p.heading)));
      ray.far=.15;
      const hit=ray.intersectObject(fixtures)[0];
      if(hit&&new T.Color().fromBufferAttribute(fixtures.geometry.attributes.color,hit.face.a).getHexString()==='394a4d')reading++;
      seen.add('platform');
    }
    if(reading>0&&Math.hypot(p.x-start.x,p.z-start.z)<.015)returned=true;
    previous=p;
  }
  assert.deepEqual(seen,new Set(['crosswalk','platform']));
  assert.ok(reading>=8*12&&returned,'faces the screen for twelve seconds or more, then returns');
  updateFremontPassenger(people,0,0,start.x+25,start.z,-1);
  assert.ok(people.isHidden(0));
  updateFremontPassenger(people,0,0,start.x,start.z,-1);
  assert.equal(people.isHidden(0),false);
});

test('the whole shoe clears the C stair, cabinet and column by 45 cm from eight viewing angles',t=>{
  const people=createPeople(1),shoes=people.group.getObjectByName('Shoes');
  const vertices=shoes.geometry.attributes.position,matrix=new T.Matrix4(),vertex=new T.Vector3();
  const start=fremontPassengerPose(0);
  // Exhibit A stair footprint and cabinet dimensions. Include the outside
  // column's full radius as well as the shoe's camera-dependent silhouette.
  const rectangle=(s,d,left,right,near,far)=>Math.hypot(Math.max(left-s,s-right,0),Math.max(near-d,d-far,0));
  const panels=new FacadePanels();
  addFremontPlazaHall(panels,new Map(),new T.Group());
  const hall=panels.mesh(double);
  const from=new T.Vector3(...plazaPoint(25,3.36,.55)),to=new T.Vector3(...plazaPoint(25,0,.55));
  const sideHit=new T.Raycaster(from,to.sub(from).normalize()).intersectObject(hall)[0];
  assert.ok(sideHit,'the rendered stair enclosure borders this aisle');
  const [,stairSide]=plazaPlan([sideHit.point.x,sideHit.point.z]);
  assert.ok(Math.abs(stairSide-1.442)<.002,'outside of the raised side enclosure');
  let stair=Infinity,cabinet=Infinity,column=Infinity;
  const {origin,scale}=paving.fixtureFit;
  const offset=d=>origin+(d-origin)*scale;
  for(let view=0;view<8;view++){
    const x=start.x+5*Math.cos(view*Math.PI/4),z=start.z+5*Math.sin(view*Math.PI/4);
    people.setViewer(x,z);
    for(let i=0;i<=1600;i++){
      updateFremontPassenger(people,0,i/16,x,z,-1);
      for(let j=0;j<2;j++){
        shoes.getMatrixAt(j,matrix);
        for(let k=0;k<vertices.count;k++){
          vertex.fromBufferAttribute(vertices,k).applyMatrix4(matrix);
          const [s,d]=plazaPlan([vertex.x,vertex.z]);
          stair=Math.min(stair,rectangle(s,d,23.4,36.4,-1.372,stairSide));
          cabinet=Math.min(cabinet,rectangle(s,d,21.8-.1778,21.8+.1778,offset(1.3)-.3556,offset(1.3)+.3556));
          column=Math.min(column,Math.hypot(s-25.7,d-offset(5.7))-.46);
        }
      }
    }
  }
  t.diagnostic('Minimum shoe clearances in metres: '+JSON.stringify({stair,cabinet,column}));
  assert.ok(Math.min(stair,cabinet,column)>=.45);
});
