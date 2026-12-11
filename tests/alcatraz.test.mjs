import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from 'three';
import {bayReliefPosition, createBayRelief} from '../app/bay-relief.ts';
import {waterSurface} from '../app/water-surface.ts';

const {root,update}=createBayRelief();
root.updateMatrixWorld(true);
const island=root.getObjectByName('Alcatraz ridge and prison');
const sea=waterSurface.level;
// Independent WGS84 controls from SF 2024 imagery and USGS B23 returns.
const controls=[
  [-122.42381930,37.82754818,61.7], // water tower
  [-122.42282152,37.82664143,52.4], // main roof
  [-122.42212951,37.82623042,69.3], // lighthouse
  [-122.42322385,37.82698040,50.7], // NW wing
  [-122.42171645,37.82674312,28.6],
  [-122.42466688,37.82747615,23],
];
function hits([lon,lat]){
  const [x,z]=bayReliefPosition(lon,lat);
  return new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObject(root,true);
}

test('the island carries the measured stepped roofs, raised tank and light',()=>{
  for(const control of controls){
    const [first]=hits(control);
    assert.ok(first&&Math.abs((first.point.y-sea)/.06-control[2])<.05,'elevation at '+control);
    assert.equal(first.object,island);
  }
  const underTank=hits(controls[0]).map(h=>(h.point.y-sea)/.06).filter(m=>m<48);
  assert.ok(underTank[0]>28&&underTank[0]<33);
});

// A1 westbound right-window cameras, 1440 × 900, 32.00 and 139.20 s.
// Record projection independently of the current ride clock and controls.
const frames=[
  [[-20.30026414,4.3863,134.08808252],[.057812877,-.389439262,.024501442,.91890936],2.909519646,
   [[1165.45,618.70,298.284],[1152.17,621.28,297.761],[1148.51,616.73,297.625]]],
  [[-47.75801264,3.68017214,19.40940677],[-.052679743,-.475018205,-.012322524,.87831128],2.050303842,
   [[1239.36,368.23,319.723],[1239.59,370.18,319.742],[1243.97,366.76,319.933]]],
];

test('the two bridge bearings retain parallax and clear the regional foreground',()=>{
  for(const [eye,q,fy,expected] of frames){
    const camera=new T.PerspectiveCamera(T.MathUtils.radToDeg(2*Math.atan(1/fy)),1.6,.013,1800);
    camera.position.fromArray(eye);
    camera.quaternion.fromArray(q);
    camera.updateMatrixWorld();
    for(const [i,[u,v,bearing]] of expected.entries()){
      const target=hits(controls[i])[0].point;
      const ndc=target.clone().project(camera);
      assert.ok(Math.abs(ndc.z)<1&&Math.abs((1+ndc.x)*720-u)<.06&&Math.abs((1-ndc.y)*450-v)<.06);
      const d=target.clone().sub(camera.position);
      const east=-.03552029735*d.x+.04836012986*d.z,north=.04836012986*d.x+.03552029735*d.z;
      assert.ok(Math.abs(360+Math.atan2(east,north)*180/Math.PI-bearing)<.002);
      d.y-=.06;
      const [hit]=new T.Raycaster(camera.position,d.normalize()).intersectObject(root,true);
      assert.equal(hit.object,island);
      assert.ok(hit.point.distanceTo(target)<(i===1?4:.25));
    }
  }
});

test('one static coastal mesh shares haze and stays within the island budget',()=>{
  assert.ok(island?.isMesh);
  const {geometry:g,material}=island;
  assert.equal(material,root.getObjectByName('OpenStreetMap island shoreline').material);
  assert.equal(material.emissive.getHex(),0);
  assert.equal(g.groups.length,0);
  assert.ok(g.boundingSphere.radius<17);
  assert.ok(g.attributes.position.count<=360*3);
  assert.ok(Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0)<39000);
  const normal=g.attributes.normal;
  for(let i=0;i<normal.count;i+=3)assert.ok(new T.Vector3().fromBufferAttribute(normal,i).length()>.99);
  const before=g.attributes.position.array.slice();
  update(0,1,.54,undefined,90,.30);
  update(139.2,0,.74,undefined,465,0);
  assert.deepEqual(g.attributes.position.array,before);
});
