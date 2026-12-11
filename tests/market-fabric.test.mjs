import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createFerryMarket} from '../app/ferry-market.ts';
import {ferryTreeWalkHeight} from '../app/ferry-tree-walks.ts';

const noon=Date.parse('2026-12-11T12:00:00-08:00');
const V=THREE.Vector3;
const near=(a,b)=>assert.ok(Math.abs(a-b)<.000001,a+' vs '+b);
function matrices(mesh,color){
  const values=[],tint=new THREE.Color();
  for(let i=0;i<mesh.count;i++){
    if(color){mesh.getColorAt(i,tint);if(tint.getHexString()!==color)continue;}
    const m=new THREE.Matrix4();mesh.getMatrixAt(i,m);values.push(m);
  }
  return values;
}
const exchange=m=>Math.abs(m.elements[12]+2.23)<.15&&Math.abs(m.elements[14]+1.84)<.15;
const down=new V(0,-1,0);

test('A1 south eye sees opaque fabric, bindings and scissor rails through three turns',()=>{
  const market=createFerryMarket(),flies=market.root.children[3];
  market.update(noon,true);
  assert.equal(flies.count,13);
  assert.equal(flies.material.transparent,false);
  assert.equal(flies.material.side,THREE.DoubleSide);
  const pose=matrices(flies).find(exchange);
  const eye=new V(-2.1985,.155,-1.756),g=flies.geometry;
  const vertex=i=>new V().fromBufferAttribute(g.attributes.position,i).applyMatrix4(pose);
  for(let i=0;i<g.attributes.position.count;i+=3){
    const tri=new THREE.Triangle(vertex(i),vertex(i+1),vertex(i+2));
    assert.ok(tri.getArea()>0);
    assert.ok(tri.closestPointToPoint(eye,new V()).distanceTo(eye)>.01,'near-plane clearance');
  }
  const color=new THREE.Color(),ray=new THREE.Raycaster();
  for(const turn of [0,.71,1.6]){
    const camera=new THREE.PerspectiveCamera(61,1.6,.01,1800);
    camera.position.copy(eye);camera.lookAt(-1.4335,.483,-1.475);
    camera.rotateOnWorldAxis(new V(0,1,0),turn);camera.updateMatrixWorld();
    let cloth=0,frame=0,edge=0,open=0;
    for(let i=0;i<17;i++)for(let j=0;j<11;j++){
      ray.setFromCamera(new THREE.Vector2(i/8-1,j/5-1),camera);
      const hit=ray.intersectObject(flies)[0];
      if(!hit){open++;continue;}
      const tone=color.fromBufferAttribute(g.attributes.color,hit.face.a).getHexString();
      if(tone==='d4d7d2')edge++;
      else if(color.r<.65)frame++;
      else cloth++;
    }
    assert.ok(cloth>60&&frame>=5&&edge>=2&&open>10,'cloth, hardware and open view at '+turn);
  }
  // A crown socket or corner clip must meet the canvas from underneath.
  const mesh=new THREE.Mesh(g,flies.material),seen=new Set();
  for(let i=0;i<g.attributes.position.count;i++){
    if(color.fromBufferAttribute(g.attributes.color,i).r>.65)continue;
    const v=new V().fromBufferAttribute(g.attributes.position,i),key=v.toArray().join();
    if(seen.has(key))continue;
    seen.add(key);
    ray.set(new V(v.x,1,v.z),down);
    const roof=ray.intersectObject(mesh).find(h=>color.fromBufferAttribute(g.attributes.color,h.face.a).r>.65);
    assert.ok(roof&&roof.point.y>=v.y-.00001,'no metal through the roof');
  }
  assert.ok(seen.size>100);
});

test('the four exchange feet follow the paving and the drape meets the wooden table',()=>{
  const market=createFerryMarket(),[boxes,,,flies,drapes]=market.root.children;
  market.update(noon);
  const plates=matrices(boxes,'767e76'),posts=matrices(boxes,'68726b');
  assert.equal(plates.length,52);
  assert.equal(drapes.count,13);
  const fly=matrices(flies).find(exchange).elements;
  const feet=plates.filter(exchange);
  assert.equal(feet.length,4);
  for(const {elements:m} of feet){
    const x=m[12],z=m[14],sole=m[13]-m[5]/2;
    near(Math.abs(x-fly[12]),fly[0]*.47);
    near(Math.abs(z-fly[14]),fly[10]*.47);
    near(sole,Math.max(...[-.005,.005].flatMap(dx=>[-.004,.004].map(dz=>ferryTreeWalkHeight(x+dx,z+dz)))));
    const post=posts.find(({elements:p})=>p[12]===x&&p[14]===z).elements;
    near(post[13]-post[5]/2,sole);
    near(post[13]+post[5]/2,fly[13]-fly[5]/2);
  }
  const skirt=matrices(drapes).find(exchange),cloth=drapes.geometry.attributes.position;
  const board=matrices(boxes,'a18260').find(m=>exchange(m)&&m.elements[0]>.23).elements;
  const clothTop=board[13]+board[5]/2+.002;
  near(skirt.elements[13],clothTop);
  const hem=new Set();
  for(let i=0;i<cloth.count;i++){
    const p=new V().fromBufferAttribute(cloth,i).applyMatrix4(skirt);
    assert.ok(p.y>ferryTreeWalkHeight(p.x,p.z)&&p.y<=clothTop+.000001);
    if(p.y<.064)hem.add(p.y.toFixed(4));
  }
  assert.ok(hem.size>10,'uneven hanging edge');
  const versions=[flies,drapes].map(mesh=>mesh.instanceMatrix.version);
  market.update(noon,false,2);
  assert.deepEqual([flies,drapes].map(mesh=>mesh.instanceMatrix.version),versions);
  for(const offset of [2,7,13,23,30]){
    market.update(noon-(240+offset)*60000);
    const before=[flies,drapes].map(mesh=>matrices(mesh));
    market.update(noon+(120+offset)*60000);
    assert.deepEqual([flies,drapes].map(mesh=>matrices(mesh)),before);
  }
  for(const mesh of [flies,drapes])assert.ok(!mesh.visible&&mesh.count===0);
});

test('the two outer crates have varied stock with each raised fruit seated on two lower ones',()=>{
  const market=createFerryMarket(),rounds=market.root.children[2];
  market.update(noon);
  const pieces=matrices(rounds).filter(exchange).map(m=>m.elements);
  const extent=rounds.geometry.boundingBox.max.y;
  for(const x of [-2.301,-2.159]){
    const bin=pieces.filter(p=>Math.abs(p[12]-x)<.03&&Math.abs(p[14]+1.87)<.014&&p[5]>.01);
    assert.equal(bin.length,7);
    assert.ok(new Set(bin.map(p=>p[5])).size>=3);
    const [top,...lower]=bin.sort((a,b)=>b[13]-a[13]);
    const seats=lower.filter(p=>p[14]===top[14]&&Math.abs(p[12]-top[12])<.009);
    assert.equal(seats.length,2);
    for(const support of seats){
      near(support[13]+support[5]*extent,top[13]-top[5]*extent);
      // Horizontal half-length of the bounding ridge on these icosahedra.
      assert.ok(Math.abs(support[12]-top[12])<.26286554*(support[0]+top[0]));
    }
  }
});
