import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import map from '../public/data/sf-waterfront.json' with {type:'json'};
import {addSalesforceTransitCenter} from '../app/salesforce-transit-center.ts';
import {fremontPassageLamps} from '../app/fremont-street-passage.ts';
import {transitScreenName} from '../app/transit-center-screen.ts';
import {createLandscape} from '../app/landscape.ts';

const station=map.buildings.find(b=>b.id===542375290);
const ex=.15135,ez=Math.sqrt(1-ex*ex);
function pt(s,d,h){
  return new T.Vector3(-22.938495+.06*(s*ex-d*ez),.031+.06*h,-32.902787+.06*(s*ez+d*ex));
}
function through(meshes,s,h){
  const a=pt(s,30,h),b=pt(s,-30,h);
  return new T.Raycaster(a,b.clone().sub(a).normalize(),0,a.distanceTo(b)).intersectObjects(meshes,false);
}
test('Fremont and First pass beneath the assembled transit hall at passenger and bus height',()=>{
  const city=createLandscape(),chunks=[...city.architectureChunks,city.root.getObjectByName(transitScreenName)];
  for(const mesh of chunks)if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
  for(const x of [0,-110])for(const lane of [-5,0,5]){
    const s=x+lane,box=new T.Box3().setFromPoints([pt(s,30,.4),pt(s,-30,16)]).expandByScalar(.05);
    const local=chunks.filter(m=>m.geometry.boundingBox.intersectsBox(box));
    for(const y of [1.7,4.5])assert.equal(through(local,s,y).length,0,'blocked lane '+[s,y]);
    const aperture=new T.Raycaster(pt(s,2,2),new T.Vector3(0,1,0),0,1).intersectObjects(local,false);
    const ceiling=(aperture[0].point.y-.031)/.06;
    if(x===0)assert.ok(ceiling>=9.939&&ceiling<=10.017,'Fremont wearing surface to metal ceiling '+ceiling);
    else assert.ok(Math.abs(ceiling-12.45)<.017);
  }
});
test('the terminal has a metal skirt, an upper garden and stationary soffit illumination',()=>{
  const root=new T.Group();assert.ok(addSalesforceTransitCenter(station,root));
  assert.equal(addSalesforceTransitCenter({...station,id:0},root),false);
  const screen=root.getObjectByName(transitScreenName),mesh=root.getObjectByName('Salesforce Transit Center elevated bus deck and street-level halls');assert.equal(root.children.length,3);
  const g=mesh.geometry;assert.ok(g.index.count/3<7750);
  const down=new T.Raycaster(pt(0,0,25),new T.Vector3(0,-1,0),0,.6).intersectObject(mesh);
  assert.ok(down.some(h=>Math.abs(h.point.y-pt(0,0,21.34).y)<.0001&&h.face.normal.y>.99));
  assert.ok(through([screen],0,17).length>=1);
  assert.ok(through([screen],0,9.2).length>=1);
  assert.equal(through([screen],0,8.35).length,0);
  assert.ok(screen.material.map.generateMipmaps);
  const tile=screen.material.map.image.data;
  const openings=tile.filter((value,i)=>i%4===0&&value<100).length/(tile.length/4);
  assert.ok(openings>.34&&openings<.40,'open fraction '+openings);
  assert.ok(g.index.count/3+screen.geometry.index.count/3<8700);
  assert.ok(g.getAttribute('signLight').array.some(v=>v>125));
});

test('Bay E glass and ground lighting follow the overhead fixtures at pedestrian height',()=>{
  const root=new T.Group();addSalesforceTransitCenter(station,root);
  const roof=root.getObjectByName('Fremont Muni plaza / Bay E shelter glass');
  assert.ok(roof.material.transparent&&!roof.material.depthWrite);
  const stationBody=root.getObjectByName('Salesforce Transit Center elevated bus deck and street-level halls');
  const lenses=stationBody.geometry.getAttribute('signLight');
  const energy=hit=>lenses.getX(hit.face.a);
  for(const lamp of root.userData.fremontShelterPools){
    const from=new T.Vector3(lamp.x,lamp.y-.012,lamp.z);
    const ray=new T.Raycaster(from,new T.Vector3(0,1,0),0,.013);
    const hits=ray.intersectObject(stationBody);
    assert.ok(hits.some(h=>energy(h)>.5),'lamp has a downward-facing luminous surface');
  }
  const ray=new T.Raycaster(pt(25,23.2,.20),new T.Vector3(0,1,0),0,1);
  assert.ok(ray.intersectObject(roof).some(hit=>Math.abs(hit.point.y-pt(25,23.2,3.095).y)<.00001));
  for(const d of [19.85,26.18]){
    ray.ray.origin.copy(pt(25,d,.15));
    assert.equal(ray.intersectObject(roof).length,0,'glass ends at the bus lanes');
  }
});

test('Fremont street has six recessed lenses, rated corrugation and clear sight from either entrance',()=>{
  const root=new T.Group();addSalesforceTransitCenter(station,root);
  const body=root.children.at(-1),night=body.geometry.getAttribute('signLight');
  const firstHit=(from,to)=>new T.Raycaster(from,to.clone().sub(from).normalize(),0,from.distanceTo(to)+.0001)
    .intersectObjects(root.children,false)[0];
  for(const {s,d,h} of fremontPassageLamps){
    const hit=firstHit(pt(s,d,1.65),pt(s,d,h));
    assert.ok(hit?.object===body&&Math.abs(hit.point.y-pt(s,d,h).y)<.0001);
    assert.ok(night.getX(hit.face.a)>.65&&body.geometry.getAttribute('color').getX(hit.face.a)>.80);
    const bezel=firstHit(pt(s+.17,d,1.65),pt(s+.17,d,h));
    assert.equal(night.getX(bezel.face.a),0);
  }
  const heights=[.07,.60,1.07].map(u=>{
    const hit=firstHit(pt(.3048*u,3,1.65),pt(.3048*u,3,11));
    assert.ok(night.getX(hit.face.a)>.04&&night.getX(hit.face.a)<.13,'subtle diffuse return on the folds');
    return (hit.point.y-.031)/.06;
  });
  assert.ok(Math.abs((heights[1]-heights[0])-.0762)<.001);
  assert.ok(Math.abs(heights[2]-heights[0])<.001);
  for(const [s,d,h] of [[4.20,128.43,1.18],[-8.2,14,1.60],[0,-29,1.65]]){
    const eye=pt(s,d,h);
    const clear=fremontPassageLamps.filter(l=>{
      const target=pt(l.s,l.d,l.h);
      const hit=firstHit(eye,target);
      return hit?.object===body&&night.getX(hit.face.a)>.65;
    });
    assert.equal(clear.length,h===1.18?4:6,'visible diffusers from '+[s,d]);
  }
});

test('the Grand Hall Fremont entrance has glazed door banks, a recessed lit interior and full-height piers',()=>{
  const root=new T.Group();addSalesforceTransitCenter(station,root);
  const glass=root.getObjectByName('Fremont Muni plaza / Bay E shelter glass');
  const body=root.children.at(-1),night=body.geometry.getAttribute('signLight');
  const eye=pt(-8.2,14,1.60);
  const toward=(from,to)=>new T.Raycaster(from,to.clone().sub(from).normalize(),0,2).intersectObjects([glass,body]);
  for(const [d,h] of [[1.6,1.6],[-1.6,1.6],[1.6,4.4]]){
    const pane=pt(-15.5,d,h),hits=toward(eye,pane);
    assert.equal(hits[0].object,glass);
    assert.ok(hits[0].point.distanceTo(pane)<.00001);
    assert.ok(hits[1].object===body&&hits[1].distance-hits[0].distance>.15);
  }
  for(const [s,d,h] of [[-14.1,5,2],[-15.25,-2.3,2.51],[-15.25,2.3,2.51]]){
    const to=pt(s,d,h),hit=toward(pt(-8.2,d,h),to)[0];
    assert.ok(hit.object===body&&hit.point.distanceTo(to)<.00001);
    assert.ok(s===-14.1?night.getX(hit.face.a)===0:night.getX(hit.face.a)>.25);
  }
  assert.equal(root.userData.fremontPassagePools.length,6);
  for(const [i,lamp] of fremontPassageLamps.entries()){
    const pool=root.userData.fremontPassagePools[i];
    assert.ok(pt(lamp.s,lamp.d,lamp.h).distanceTo(new T.Vector3(pool.x,pool.y,pool.z))<.000001);
    assert.equal(pool.radius,.78);assert.equal(pool.strength,.73);
  }
});
