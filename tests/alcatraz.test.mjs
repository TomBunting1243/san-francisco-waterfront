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
  [-122.42171645,37.82674312,29.6,.35], // B23 median on the hipped roof
  [-122.42466688,37.82747615,23],
];
function hits([lon,lat]){
  const [x,z]=bayReliefPosition(lon,lat);
  return new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObject(root,true);
}

test('the island carries the measured stepped roofs, raised tank and light',()=>{
  for(const control of controls){
    const [first]=hits(control);
    assert.ok(first&&Math.abs((first.point.y-sea)/.06-control[2])<(control[3]??.05),'elevation at '+control);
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

// A cross-section through Building 64 from the 2024 ortho, with B23 heights.
// Upper roof, exposed alley and terrace are separate surfaces in the NPS section.
test('Building 64 has two lower eaves, a hip, a narrow alley and a low wharf',()=>{
  for(const [lon,lat,metres,tolerance] of [
    [-122.42160601,37.82678827,27.1,.45],
    [-122.42165781,37.82672898,30,.25],
    [-122.42171266,37.82666621,27.1,.45],
    [-122.42172485,37.82665226,8.2,1],
    [-122.42174922,37.82662437,20.3,.6],
    [-122.42189983,37.82660865,20.3,.6],
    // Both ends of the short ridge, including the turn over the dock.
    [-122.42131494,37.82661415,27.35,.35],
    [-122.42136618,37.82643615,27.48,.35],
    [-122.42143399,37.82650400,30.08,.3],
    [-122.42153047,37.82647937,27.39,.35],
    [-122.42115855,37.82664567,3.5,.45],
    [-122.42131948,37.82558212,20.5,1],
  ]){
    const [hit]=hits([lon,lat]);
    assert.equal(hit?.object,island);
    assert.ok(Math.abs((hit.point.y-sea)/.06-metres)<tolerance,'height at '+[lon,lat]);
  }
});

function luminance(hit){
  const {a,b,c}=hit.face;
  const rgb=T.Triangle.getInterpolatedAttribute(hit.object.geometry.attributes.color,a,b,c,hit.barycoord,new T.Vector3());
  return rgb.x*.2126+rgb.y*.7152+rgb.z*.0722;
}

// Sample each wall from one metre outside, independently of the views in
// which the light or the upper terrace hides some of the openings.
function elevation(left,right,n,levels){
  const point=ll=>{
    const [x,z]=bayReliefPosition(...ll);
    return new T.Vector3(x,sea,z);
  };
  const a=point(left),b=point(right);
  const dir=b.clone().sub(a).cross(new T.Vector3(0,1,0)).normalize();
  for(const [h,limit] of levels){
    for(let i=1;i<2*n;i++){
      const p=a.clone().lerp(b,i/(2*n)).setY(sea+.06*h);
      const ray=new T.Raycaster(p.addScaledVector(dir,-.06),dir,0,.12);
      const [hit]=ray.intersectObject(island);
      assert.ok(hit&&Math.abs(hit.distance-.06)<.001,'continuous wall at '+[h,i]);
      assert.ok(i%2?luminance(hit)<limit:luminance(hit)>.48,'bay or pier at '+[h,i]);
    }
  }
}

test('the cellhouse front retains nine bays and the turned barracks end has three rows',()=>{
  elevation([-122.42218316,37.82645499],[-122.42249429,37.82621771],9,[[43.6,.34],[48.2,.16]]);
  elevation([-122.42129263,37.82662103],[-122.42134844,37.82640125],6,[[14,.16],[20,.16],[24,.16]]);
});

// HABS view 14 shows paired rows above the east retaining wall. These
// narrow bays are grouped on both wings for the distant passenger view.
test('the east cellhouse wings carry both window rows facing the bridge',()=>{
  elevation([-122.42269814,37.82687024],[-122.42218316,37.82645499],11,[[43.5,.16],[48.2,.16]]);
  elevation([-122.42330968,37.82718379],[-122.42292345,37.82687871],7,[[43.5,.16],[48.2,.16]]);
});

test('the exposed return beside the light has a break between two high points',()=>{
  const heights=[[-122.42199540,37.82631835],[-122.42193505,37.82625878],[-122.42192164,37.82624555]]
    .map(p=>(hits(p)[0].point.y-sea)/.06);
  assert.ok(heights[0]>48&&heights[0]<51&&heights[2]>48&&heights[2]<51);
  assert.ok(heights[1]>37&&heights[1]<42);
});

test('the 4× promenade sees the upper windows above the terrace and the bridge sees the lower end',()=>{
  function sample([eye,q,fy],height){
    const cam=new T.PerspectiveCamera(T.MathUtils.radToDeg(2*Math.atan(1/fy)),1440/height,.01,1800);
    cam.position.fromArray(eye);
    cam.quaternion.fromArray(q);
    cam.updateMatrixWorld();
    return (x,y)=>{
      const ray=new T.Raycaster();
      ray.setFromCamera(new T.Vector2(x/720-1,1-2*y/height),cam);
      const [hit]=ray.intersectObject(root,true);
      assert.equal(hit?.object,island);
      return hit;
    };
  }
  // E2 north-138-zoom-day, 1440 × 810. Test the separation as well as the ink.
  const close=sample([[138,.2162616035,-35.04],[.0069167814,-.7950484858,.009067985,.606438649],5.930243874],810);
  assert.ok(luminance(close(752.3,408.7))<.16);
  assert.ok(luminance(close(752.3,411.1))>.48);
  assert.ok(luminance(close(752.3,414.1))<.34);
  // The left return is screened by the bank. To its right the same row
  // emerges above the nearer slope, which still hides the middle storey.
  const bank=close(817,437.2),west=close(820.5,437.2);
  assert.ok(bank.face.normal.y>.1&&bank.distance<west.distance-1.5&&luminance(west)<.16);
  const upper=close(842.6,437.2),terrace=close(842.6,441.9);
  assert.ok(luminance(upper)<.16);
  assert.ok(terrace.distance<upper.distance-6);
  const ride=sample(frames[0],900);
  for(const y of [629.2,630.3,632]){
    const opening=ride(1166.1,y);
    assert.ok(luminance(opening)<.16&&luminance(ride(1165.6,y))>.48);
  }
});

test('one static coastal mesh shares haze and stays within the island budget',()=>{
  assert.ok(island?.isMesh);
  const {geometry:g,material}=island;
  assert.equal(material,root.getObjectByName('OpenStreetMap island shoreline').material);
  assert.equal(material.emissive.getHex(),0);
  assert.equal(g.groups.length,0);
  assert.ok(g.boundingSphere.radius<17);
  const {position,normal,color}=g.attributes;
  assert.ok(g.index?.array instanceof Uint16Array&&g.index.count<=1600*3);
  assert.ok(color.normalized&&normal.normalized);
  const bytes=Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,g.index.array.byteLength);
  assert.ok(bytes<=64*1024);
  // Test the winding of both triangles in each packed quad.
  for(let i=0;i<g.index.count;i+=3){
    const [a,b,c]=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(position,g.index.getX(i+j)));
    const face=b.sub(a).cross(c.sub(a));
    const n=new T.Vector3().fromBufferAttribute(normal,g.index.getX(i));
    assert.ok(face.length()>1e-5&&Math.abs(n.length()-1)<.01&&face.normalize().dot(n)>.99);
  }
  const before=g.attributes.position.array.slice();
  update(0,1,.54,undefined,90,.30);
  update(139.2,0,.74,undefined,465,0);
  assert.deepEqual(g.attributes.position.array,before);
});
