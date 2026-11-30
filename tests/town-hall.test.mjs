import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {collectFerryWalkPools} from '../app/ferry-walk-lights.ts';
import {fremontGardenPoint} from '../app/199-fremont-garden.ts';
import {bakeRigidChunk} from '../app/city-blocks.ts';
import {addTownHall} from '../app/town-hall.ts';

const at=(u,v,h)=>new T.Vector3(-27.880726+.00908125*u+.05931031*v,.054+.06*h,-31.426779+.05930954*u-.00907626*v);
function model(){
  const group=new T.Group(),windows=[];
  assert.equal(addTownHall({id:192883914},group,windows),true);
  group.updateMatrixWorld(true);
  return {group,mesh:group.children[0],windows};
}
const down=new T.Vector3(0,-1,0);
test('three-storey Marine Electric roof and localized rear equipment follow the city footprint and laser heights',()=>{
  const {mesh}=model();
  for(const [u,v,h] of [[1,3,14.97],[29,8,14.97],[12,8,17.17],[23,7,19.05],[8,0,15.39]]){
    const hit=new T.Raycaster(at(u,v,25),down).intersectObject(mesh)[0];
    assert.ok(hit&&Math.abs(hit.point.y-at(u,v,h).y)<.0001,[u,v,h]);
  }
  assert.equal(new T.Raycaster(at(-1.5,4,25),down).intersectObject(mesh).length,0);
});
test('seven Howard and two Fremont factory bays have recessed sash between structural piers on each upper floor',()=>{
  const {mesh}=model(),length=213/7,depth=72/7;
  for(const [start,end,count,width] of [[(s,h)=>at(s,-2,h),(s,h)=>at(s,0,h),7,length],[(s,h)=>at(-2,depth-s,h),(s,h)=>at(0,depth-s,h),2,depth]]){
    for(const h of [6.15,11.04]){
      const pitch=(width-1)/count;
      const distance=s=>new T.Raycaster(start(s,h),end(s,h).sub(start(s,h)).normalize()).intersectObject(mesh)[0]?.distance;
      for(let i=0;i<count;i++){
        assert.ok(Math.abs(distance(.5+(i+.4)*pitch)-.06*2.22)<.0002);
        assert.ok(Math.abs(distance(.94+i*pitch)-.06*2)<.0002);
      }
    }
  }
});
test('night panes meet recessed glazing on both street faces; adjacent buildings retain ownership',()=>{
  const {group,mesh,windows}=model();
  assert.ok(windows.length>=36&&windows.length<100);
  assert.equal(new Set(windows.map(p=>Math.round(p.ry*100))).size,2);
  for(const p of windows){
    const outward=new T.Vector3(Math.sin(p.ry),0,Math.cos(p.ry));
    const front=new T.Vector3(p.x,p.y,p.z).addScaledVector(outward,.003);
    const hit=new T.Raycaster(front,outward.negate(),0,.008).intersectObject(mesh)[0];
    assert.ok(hit&&Math.abs(hit.distance-.00408)<.0001);
  }
  for(const id of [192883913,445566153])assert.equal(addTownHall({id},group,windows),false);
  assert.equal(group.children.length,1);
  assert.ok(mesh.geometry.index.count/3<2400);
});
test('photographed pier washes stay on masonry between the recessed Howard bays',()=>{
  const {mesh}=model(),attribute=mesh.geometry.getAttribute('signLight');
  function light(s,height){
    const origin=at(s,-2,height),inward=at(s,0,height).sub(origin).normalize();
    const hit=new T.Raycaster(origin,inward).intersectObject(mesh)[0];
    const p=new T.Vector3(),geometry=mesh.geometry,triangle=new T.Triangle();
    for(const [corner,index] of [['a',hit.face.a],['b',hit.face.b],['c',hit.face.c]])
      triangle[corner].fromBufferAttribute(geometry.attributes.position,index);
    triangle.getBarycoord(hit.point,p);
    return p.x*attribute.getX(hit.face.a)+p.y*attribute.getX(hit.face.b)+p.z*attribute.getX(hit.face.c);
  }
  const mid=.5+(213/7-1)/7;
  assert.ok(light(mid,9.34)>.60);
  assert.ok(light(mid,7.5)<.15);
  assert.ok(light(mid+.43,9.34)<.25);
  assert.equal(light(mid+1.5,10.25),0);
});

test('the Fremont canopy spans its two bays and mitres into just the first Howard awning',()=>{
  const {mesh}=model(),reach=1.38,crest=4.29,hem=3.85;
  function cloth(u,v,expected){
    const hits=new T.Raycaster(at(u,v,8),down,0,.40).intersectObject(mesh);
    if(expected===null){assert.equal(hits.length,0,'open air at '+[u,v]);return;}
    assert.equal(hits.length,1,'one exposed upper surface at '+[u,v]);
    assert.ok(Math.abs(hits[0].point.y-at(u,v,expected).y)<.0012,[u,v,expected]);
  }
  for(const v of [.05,2.4,4.95,5.2,7.7,10.22]){
    for(const d of [.16,1.32])cloth(-d,v,crest+(hem-crest)*d/reach);
    cloth(-1.49,v,null);
  }
  for(const [u,v] of [[-.6,-.36],[-.36,-.6],[1.62,-1.31]])cloth(u,v,crest+(hem-crest)*Math.max(-u,-v)/reach);
  cloth(4.70,-.64,null);
});

test('Fremont has a slender capital over its center support and transom light on either side',()=>{
  const {mesh}=model(),middle=(72/7)/2;
  function front(v,h){
    const start=at(-2,v,h),dir=at(0,v,h).sub(start).normalize();
    return new T.Raycaster(start,dir).intersectObject(mesh)[0];
  }
  assert.ok(front(middle,3.45).distance+.004<front(middle,2).distance);
  for(const v of [middle-.32,middle+.32]){
    const transom=front(v,2.96),base=front(v,.42);
    assert.ok(Math.abs(transom.distance-.06*2.13)<.0003);
    const wash=mesh.geometry.getAttribute('signLight');
    assert.ok(wash.getX(transom.face.a)>.1);
    assert.equal(wash.getX(base.face.a),0);
  }
});

test('both Howard corner pier sconces project from wall-mounted dark housings with opposed lit lenses',()=>{
  const {group,mesh}=model(),mid=.5+(213/7-1)/7;
  const light=mesh.geometry.attributes.signLight,color=mesh.geometry.attributes.color;
  const ray=(start,target)=>new T.Raycaster(start,target.clone().sub(start).normalize(),0,start.distanceTo(target)).intersectObject(mesh)[0];
  const pigment=hit=>new T.Color().fromBufferAttribute(color,hit.face.a).getHexString();
  for(const h of [3.53,9.06]){
    const body=ray(at(mid,-.4,h),at(mid,.01,h));
    assert.equal(pigment(body),'45413c');
    assert.ok(Math.abs(body.distance/.06-(.4-.237))<.003);
    assert.equal(light.getX(body.face.a),0);
    for(const dir of [-1,1]){
      const lens=ray(at(mid+.012,-.15,h+dir*.45),at(mid+.012,-.15,h));
      assert.equal(pigment(lens),'c4ad8a');
      assert.ok(lens.face.normal.y*dir>.99);
      assert.ok(light.getX(lens.face.a)>.68&&light.getZ(lens.face.a)<.20);
    }
    // Side-on, just outside the wall, the mounting block fills the gap.
    assert.equal(pigment(ray(at(mid+.2,-.01,h),at(mid,-.01,h))),'45413c');
    for(const u of [mid+.12,mid+(213/7-1)/7]){
      const wall=ray(at(u,-.4,h),at(u,.01,h));
      assert.equal(pigment(wall),'a6634c');
    }
  }
  assert.equal(group.children.length,1);
});

test('garden wall meets the sloped passage and has one running-bond surface fading away from Fremont',()=>{
  const {mesh}=model(),wall=mesh.getObjectByName('Town Hall / weathered garden brick');
  const g=bakeRigidChunk('garden wall',[wall],new T.MeshStandardMaterial()).geometry;
  assert.ok(g.index.count/3<80);
  const grid=g.attributes.facadeGrid,pos=g.attributes.position;
  for(let i=0;i<pos.count;i++){
    assert.equal(grid.getZ(i),-2);
    const u=grid.getX(i)*.213,h=grid.getY(i)*.070;
    assert.ok(at(u,72/7,h).distanceTo(new T.Vector3().fromBufferAttribute(pos,i))<.00001);
    if(u>12.6||h>6.8)assert.equal(grid.getW(i),0);
    if(u<4.1&&h<3.2)assert.equal(grid.getW(i),1);
  }
  for(const u of [.2,5,14,25]){
    const sidewalk=fremontGardenPoint(u,13.945-72/7);
    for(const offset of [.0004,-.0004]){
      const start=at(u,72/7+.9,0).setY(sidewalk.y+offset),target=at(u,72/7,0).setY(start.y);
      const hits=new T.Raycaster(start,target.sub(start).normalize(),0,.058).intersectObject(mesh);
      assert.equal(hits.length,offset>0?1:0,'joint at '+[u,offset]);
      if(hits.length)assert.equal(hits[0].object,wall);
    }
  }
});
test('one gooseneck projects over the garden with a shielded downward emitter and a local pavement pool',()=>{
  const {mesh}=model(),fixture=mesh.getObjectByName('Town Hall / garden gooseneck'),v=72/7,u=2.7;
  assert.equal(mesh.getObjectsByProperty('name',fixture.name).length,1);
  const cast=(a,b)=>new T.Raycaster(a,b.clone().sub(a).normalize(),0,a.distanceTo(b)).intersectObject(fixture)[0];
  const body=cast(at(u,v+.9,2.805),at(u,v,2.805));
  assert.ok(body&&body.point.distanceTo(at(u,v+.512,2.805))<.0007);
  const lens=cast(at(u+.003,v+.50,1.6),at(u+.003,v+.50,2.70));
  assert.ok(lens&&lens.face.normal.y<-.95);
  const light=fixture.geometry.attributes.signLight;
  assert.ok(light.getX(lens.face.a)>.20&&light.getX(lens.face.a)<.30);
  assert.equal(light.getX(body.face.a),0);
  const above=cast(at(u+.09,v+.50,2.84),at(u+.09,v+.50,2.54));
  assert.ok(above&&above.face.normal.y>0&&light.getX(above.face.a)===0);
  const [pool]=collectFerryWalkPools(mesh);
  const paving=fremontGardenPoint(u,13.945-v-.50);
  assert.ok(Math.hypot(pool.x-paving.x,pool.z-paving.z)<.00001);
  assert.ok(pool.radius<.15&&pool.strength<.2);
});

test('the two Fremont garden plaques sit against the brick and the address arrow points inward',()=>{
  const {mesh}=model(),plaques=mesh.getObjectByName('Town Hall / Fremont garden entrance plaques');
  const u=.90,v=72/7,grade=fremontGardenPoint(u,13.945-v).y;
  function ray(offset,height){
    const origin=at(u+offset,v+.12,0).setY(grade+height*.06);
    const dir=at(u,v,0).sub(at(u,v+1,0)).normalize();
    return new T.Raycaster(origin,dir,0,.008).intersectObject(mesh)[0];
  }
  const pigment=hit=>new T.Color().fromBufferAttribute(hit.object.geometry.attributes.color,hit.face.a);
  for(const [h,distance] of [[1.34,.104],[.93,.108]]){
    const hit=ray(.085,h);
    assert.equal(hit.object,plaques);
    assert.ok(Math.abs(hit.distance/.06-distance)<.0001);
  }
  assert.ok(pigment(ray(.085,.93)).r>pigment(ray(.085,1.34)).r*1.9);
  const tip=ray(.019,1.228);
  assert.ok(tip.object===plaques&&tip.distance<ray(-.019,1.228).distance-.00003);
  assert.ok(pigment(ray(0,1.126)).r<pigment(ray(.043,1.126)).r*.4);
  for(const h of [.83,1.163,1.45])assert.equal(ray(.01,h).object.name,'Town Hall / weathered garden brick');
  assert.equal(plaques.geometry.hasAttribute('signLight'),false);
});
