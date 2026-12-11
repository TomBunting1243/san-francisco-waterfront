import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {createLandscape} from '../app/landscape.ts';
import {smallHarborBuildings} from '../app/harbor-architecture.ts';
import {mappedBuildings} from '../app/sf-map.ts';
import {readWalkGround} from '../app/waterfront-walk.ts';

const world=createLandscape();
world.root.updateMatrixWorld(true);
const near=new THREE.Box3(new THREE.Vector3(62,-.4,-1.6),new THREE.Vector3(67,2,1));
const solids=world.architectureChunks.filter(m=>m.geometry.boundingBox.intersectsBox(near));
const down=new THREE.Vector3(0,-1,0),towardBay=new THREE.Vector3(0,0,1);
function first(x,y,z,direction=down,far=2){
  const ray=new THREE.Raycaster(new THREE.Vector3(x,y,z),direction,0,far);
  return ray.intersectObjects(solids.filter(m=>ray.ray.intersectsBox(m.geometry.boundingBox)),false)[0];
}

// Full B23 neighborhoods, referenced to the adjoining 3.54 m / scene .0555 forecourt.
const roof=[
  [64.794,-.497753,6.585],[64.964,-.496389,7.075],[65.134,-.363660,7.060],
  [65.304,-.359395,7.060],[65.474,-.652857,6.990],[65.644,-.648882,6.600],
  [65.814,-.644906,6.670],
];
test('the separate café shell receives all seven survey points on its street and addition roofs',()=>{
  assert.equal([...mappedBuildings,...smallHarborBuildings].filter(b=>b.id===91913151).length,1);
  for(const [x,z,metres] of roof){
    const h=first(x,1,z);
    assert.ok(h && Math.abs(h.point.y-(.0555+.06*(metres-3.54)))<.004,`roof at ${x}, ${z}`);
    assert.ok(h.face.normal.y>.7);
    for(const y of [.11,.15])assert.ok(first(x,y,-1,towardBay,.15),`café envelope at ${x}, ${y}`);
  }
});

test('the street hip drops on its front, back and both ends, beside the lower north roof',()=>{
  const y=(x,z)=>first(x,1,z)?.point.y;
  const crown=y(65.05,-.740);
  assert.ok(crown>.29&&crown<.302);
  for(const [x,z,drop] of [[65.05,-.892,.064],[65.05,-.58,.021],[64.69,-.74,.052],[65.53,-.74,.044],[65.70,-.59,.050]]){
    assert.ok(crown-y(x,z)>drop,`hip section at ${x}, ${z}`);
  }
});

test('Greenwich Walk and the pavement before the café meet their existing receivers',async()=>{
  const ground=await readWalkGround();
  for(const [x,z,y] of [[63.655491,-1.337072,.0405],[63.649,-1.198,.050676],
    [64.964,-1.0677965,.055299],[65.644,-1.050923,.056336]]){
    assert.ok(Math.abs(first(x,.50,z).point.y-y)<.00002);
    assert.ok(Math.abs(ground(x,z)-y)<.0002);
  }
  assert.ok(Math.abs(first(62.92,1,-.84).point.y-.60)<.00001);
  assert.ok((first(65.2,1,-.14)?.point.y??-.1)<.08);
});

const zAt=(x,v)=>v+.015*(x-65.1);
// Limit the denser section sweeps to the packed block containing the roof.
const block=first(65.05,1,-.74).object;
function local(x,y,z,dir=down,far=.38){
  return new THREE.Raycaster(new THREE.Vector3(x,y,z),dir,0,far).intersectObject(block,false)[0];
}
function street(x,y){
  const hit=local(x,y,zAt(x,-1.03),towardBay,.38);
  assert.ok(hit,`street ray at ${x}, ${y}`);
  return hit.point.z-zAt(x,0);
}
function light(hit){
  const {signLight}=hit.object.geometry.attributes;
  assert.ok(signLight?.normalized,'packed night pigments');
  return new THREE.Vector3().fromBufferAttribute(signLight,hit.face.a);
}

test('six board casings, double-hung sashes and recessed bar views follow the photo register',()=>{
  for(const [a,b] of [[64.687,64.762],[64.770,64.845],[65.021,65.095],
    [65.147,65.225],[65.282,65.362],[65.399,65.484]]){
    const x=(a+b)/2;
    for(const side of [a+.003,b-.003])assert.ok(Math.abs(street(side,.15)+.865)<.0001);
    assert.ok(Math.abs(street(x,.163)+.861)<.0001);
    assert.ok(street(x,.123)<-.867);
    for(const y of [.143,.18]){
      const v=street(x,y);
      assert.ok(v>-.855 && v<-.76,`depth at ${x}, ${y}: ${v}`);
      const ink=light(local(x,y,zAt(x,-1.03),towardBay,.38));
      assert.ok(ink.x>ink.z && ink.x<.5);
    }
    assert.ok(Math.abs(street(x,.21)+.92)<.0001);
  }
  assert.ok(Math.abs(street(65.11,.11)+.862)<.0001);
  assert.ok(street(64.925,.15)>street(64.925,.095));
  assert.ok(street(64.925,.19)<-.92);
});

test('the cantilevered sign has a lit face on each approach and clears the fascia',()=>{
  const crown=local(64.934,.5,zAt(64.934,-.939));
  assert.ok(Math.abs(crown.point.y-(.0555+.06*(8.81-3.54)))<.003);
  for(const dir of [-1,1]){
    let illuminated=0;
    for(let k=-20;k<=20;k++){
      const h=local(64.934-dir*.10,.319,zAt(64.934,-.939+k*.0014),new THREE.Vector3(dir,0,0),.15);
      assert.ok(h && h.face.normal.x*dir<-.99);
      if(light(h).x>.6)illuminated++;
    }
    assert.ok(illuminated>=4,'numeral strokes face the incoming passenger');
  }
});

test('the private frontage meets the apron and both door jambs without extending Walk',async()=>{
  const ground=await readWalkGround();
  for(const x of [64.871,64.925,64.979]){
    const edge=-.954+(x-64.714)*.01504/.606;
    let last;
    for(let i=-1;i<=40;i++){
      const z=edge+(zAt(x,-.862)-edge)*(i+.5)/41;
      const y=local(x,.085,z)?.point.y;
      assert.ok(y>.058 && y<.067 && (last===undefined||Math.abs(last-y)<.0005));
      assert.equal(ground(x,z),undefined);
      last=y;
    }
    assert.ok(Math.abs(last-.065)<.0006);
  }
});

test('the bench and front tables stay on the café side of the public path',async()=>{
  const ground=await readWalkGround();
  for(const [x,v,y] of [[64.735,-.875,.092],[65.365,-.900,.108],[65.504,-.900,.108],
    [65.656,-.908,.108],[65.787,-.908,.108]]){
    const z=zAt(x,v);
    assert.ok(Math.abs(local(x,.119,z).point.y-y)<.0001);
    assert.equal(ground(x,z),undefined);
    const path=ground(x,-1.04);
    assert.ok(path>.05 && Math.abs(local(x,.3,-1.04).point.y-path)<.0002);
  }
});

test('the planters have inset earth, raised lips and individually colored leaves above the stems',()=>{
  for(const x of [64.67,64.851,65.065,65.195,65.278]){
    const v=x<65?-.884:-.895;
    const earth=local(x+.009,.0901,zAt(x+.009,v-.007));
    const lip=local(x+.014,.0901,zAt(x+.014,v));
    assert.ok(earth&&lip&&earth.point.y<lip.point.y-.0025,'soil below the rim at '+x);
    const greens=new Set(),depths=[];
    for(let k=-12;k<=12;k++){
      const h=local(x+k*.0015,.105,zAt(x+k*.0015,v-.05),towardBay,.073);
      if(!h)continue;
      // Account for the root-to-tip wash instead of sampling just the root.
      const {a,b,c}=h.face;
      const rgb=THREE.Triangle.getInterpolatedAttribute(h.object.geometry.attributes.color,a,b,c,h.barycoord,new THREE.Vector3());
      greens.add(new THREE.Color(rgb.x,rgb.y,rgb.z).getHex());
      depths.push(h.point.z);
    }
    assert.ok(greens.size>=4&&Math.max(...depths)-Math.min(...depths)>.004,'broken foliage silhouette at '+x);
  }
});

test('bench brackets, table feet, chair rails and painted reflections survive the city bake',()=>{
  assert.equal(block.geometry.groups.length,0);
  for(const x of [64.701,64.743,64.789,64.824]){
    const h=local(x,.077,zAt(x,-.91),towardBay);
    assert.ok(h.point.z>zAt(x,-.881)&&h.point.z<zAt(x,-.863),'sloping wall bracket');
  }
  for(const x of [65.365,65.504,65.656,65.787]){
    const v=x<65.555?-.900:-.908;
    const foot=local(x+.009,.08,zAt(x+.009,v));
    assert.ok(foot.point.y>.064&&foot.point.y<.071,'pedestal has a broad foot');
    for(const sign of [-1,1]){
      const seat=x+sign*.035;
      const mid=local(seat,.097,zAt(seat,v));
      const reflected=light(mid);
      assert.ok(reflected.x>reflected.y&&reflected.x>.025&&reflected.x<.16);
      const rail=local(seat,.109,zAt(seat,v),new THREE.Vector3(sign,0,0),.025);
      assert.ok(rail&&rail.distance>.012,'back rail bows away from seat');
    }
  }
});
