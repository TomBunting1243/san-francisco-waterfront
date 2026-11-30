import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {addFoundrySquare} from '../app/foundry-square.ts';

const plate=(u,v,h)=>new T.Vector3(-27.00800104+.0012973094*u-.0084729829*v,.045+.06*h,-33.37263659+.0084728164*u+.001296584*v);
// Photo fit one structural bay in from the First Street end. Positive x goes
// to the customer's right and positive d toward the exterior terrace.
const p=(x,d,h)=>plate(-532.4-x*7,487.35-d*7,h);
function model(){
  const root=new T.Group();addFoundrySquare({id:136104349},root,[]);
  assert.equal(root.children.length,1);
  return root.children[0];
}
function ray(mesh,from,to,extra=.003){
  return new T.Raycaster(from,to.clone().sub(from).normalize(),0,from.distanceTo(to)+extra).intersectObject(mesh)[0];
}
const tint=(mesh,hit)=>new T.Color().fromBufferAttribute(mesh.geometry.attributes.color,hit.face.a).getHexString();

test('the two open leaves clear the real 140 entrance and the sill meets the plaza apron',()=>{
  const mesh=model();
  for(const x of [-.48,0,.48])for(const h of [.24,1.26,2.05])
    assert.equal(ray(mesh,p(x,2.9,h),p(x,-3,h)),undefined);
  for(const x of [-.678,.678]){
    const leaf=ray(mesh,p(x,2.3,1.49),p(x,-.6,1.49));
    assert.ok(leaf&&leaf.point.distanceTo(p(x,.85,1.49))<.003);
  }
  for(const d of [-.72,-.007,.007,.80]){
    const floor=ray(mesh,p(.18,d,1.7),p(.18,d,-.10));
    assert.ok(floor?.face.normal.y>.99&&Math.abs(floor.point.y-p(.18,d,.023).y)<.00002+Math.max(0,d)*.00065,[d,floor?.distance,floor?.face.normal.y,floor?.point.y]);
  }
  const sign=ray(mesh,p(1.10,2.2,3.41),p(1.10,-.3,3.41));
  assert.equal(tint(mesh,sign),'bfbfb4');
  const grille=ray(mesh,p(.2,2.2,3.86),p(.2,-.3,3.86));
  assert.equal(tint(mesh,grille),'444d49');
});

test('service equipment and wall seating appear through opposite shop windows with depth and localized light',()=>{
  const mesh=model(),energy=mesh.geometry.attributes.signLight;
  const worktop=ray(mesh,p(-2.8,2.2,1.7),p(-2.8,-1.78,1.03));
  assert.ok(worktop&&worktop.face.normal.y>.99&&tint(mesh,worktop)==='ddd3b7');
  const machine=ray(mesh,p(-4.08,2.35,1.45),p(-4.08,-1.80,1.19));
  assert.equal(tint(mesh,machine),'354644');
  const banquette=ray(mesh,p(2.4,2,1.61),p(2.4,-1.5,.48));
  assert.ok(banquette&&banquette.face.normal.y>.99&&tint(mesh,banquette)==='b0a689');
  const backing=ray(mesh,p(-3.2,1.8,1.63),p(-3.2,-5.74,2.77));
  assert.equal(tint(mesh,backing),'d6bf91');
  assert.ok(backing.point.distanceTo(p(-3.2,-5.74,2.77))<.001);
  const room=ray(mesh,p(.08,1.8,1.64),p(.08,-8.4,1.64));
  assert.equal(tint(mesh,room),'d3c8ac');
  assert.ok(room.distance>.60&&energy.getX(room.face.a)<.12);
});

test('COFFEE has a solid O stroke enclosing an open counter from both sides of the terrace',()=>{
  const mesh=model();
  for(const [x,h] of [[-.46,3.08],[-.35,3.08],[-.39,3.15],[-.46,3.21],[-.35,3.21]]){
    for(const dx of [-.12,.12]){
      const hit=ray(mesh,p(x+dx,1.9,h),p(x,.06,h));
      assert.equal(tint(mesh,hit),'bfbfb4',[x,h,dx]);
    }
  }
  for(const x of [-.544,-.246]){
    const hit=ray(mesh,p(x,1.9,3.146),p(x,.06,3.146));
    assert.equal(tint(mesh,hit),'37423d');
  }
});


test('three stocked shelves stand forward of a warm backlit display',()=>{
  const mesh=model(),light=mesh.geometry.attributes.signLight;
  const palette=['bf985f','d0b584','a69e78','c3a17b'];
  for(let row=0;row<3;row++)for(let i=0;i<8;i++){
    const x=-5.33+.09+(i+.4)*.525,h=1.06+.62*row+.18;
    const hit=ray(mesh,p(x,-4.6,h),p(x,-5.74,h));
    assert.equal(tint(mesh,hit),palette[(i+2*row)%4]);
    assert.ok(hit.point.distanceTo(p(x,-5.53,h))<.001);
    const vertices=[hit.face.a,hit.face.b,hit.face.c];
    for(const v of vertices)assert.ok(light.getX(v)>light.getY(v)&&light.getY(v)>light.getZ(v));
    assert.ok(Math.max(...vertices.map(v=>light.getX(v)))-Math.min(...vertices.map(v=>light.getX(v)))>.12);
  }
});
