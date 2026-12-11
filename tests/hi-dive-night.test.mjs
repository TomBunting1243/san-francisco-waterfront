import assert from 'node:assert/strict';
import test from 'node:test';
import {MeshStandardMaterial,Raycaster,Triangle,Vector3} from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import font from '../app/harbor-font.json' with {type:'json'};
import {sfMap} from '../app/sf-map.ts';
import {harborBuilding} from '../app/harbor-architecture.ts';
import {bakeBlocks} from '../app/city-blocks.ts';

const {root}=harborBuilding(sfMap.buildings.find(b=>b.id===104600008),new FontLoader().parse(font));
root.updateMatrixWorld(true);
const parts=[];
root.traverse(o=>{if(o.isMesh)parts.push(o)});
const chunks=bakeBlocks(parts,new MeshStandardMaterial());
const origin=new Vector3(-61.178,.033,-5.8915);
const right=new Vector3(-.822,0,-.701).normalize(),inward=new Vector3(-.701,0,.822).normalize();
const at=(u,t,h)=>origin.clone().addScaledVector(right,u*.06).addScaledVector(inward,t*.06).setY(.033+.06*h);
const street=(x,h,z)=>at(x,1.76-z,h);
const corner=(x,h,z)=>at(9.905+(x+z)/Math.SQRT2,2.615+(x-z)/Math.SQRT2,h);
const walk=u=>at(u,-6,0).setY(.13);
const south=walk(15),front=walk(6.35),bay=at(.4,27,0).setY(.143);

// Test the visible triangle after static batching, including the effect of a
// mullion or a timber brace screening the requested point.
function sample(eye,target){
  const ray=new Raycaster(eye,target.clone().sub(eye).normalize());
  const hit=ray.intersectObjects(chunks,false)[0];
  assert.ok(hit,'missed the building');
  const {face:{a,b,c},barycoord,point,object}=hit;
  const read=key=>Triangle.getInterpolatedAttribute(object.geometry.attributes[key],a,b,c,barycoord,new Vector3());
  assert.ok(object.geometry.attributes.signLight,'night pigment missing from block');
  return {light:read('signLight'),paint:read('color'),error:point.distanceTo(target)/.06};
}

test('Hi Dive neon and clock survive the street oblique and both registered N Judah cab eyes',()=>{
  const rim=corner(0,3.94,.248),tube=street(7.95,3.59,.107);
  for(const eye of [south,front,new Vector3(-60.676322,.1848,-7.350250),new Vector3(-60.455780,.1848,-7.675059)]){
    const martini=sample(eye,tube),clock=sample(eye,rim);
    assert.ok(martini.error<.003&&clock.error<.003);
    assert.ok(martini.light.x>.85&&martini.light.z>martini.light.y&&martini.light.y<.25);
    assert.ok(clock.light.x>.8&&clock.light.z<.15);
    assert.ok(martini.paint.x>.5&&martini.paint.y<.2,'coral daylight tubing');
    assert.equal(sample(eye,corner(-.085,3.389,.2615)).light.length(),0);
  }
  assert.ok(root.getObjectByName('OPEN').userData.signLight[0]>.85);
  assert.ok(root.getObjectByName('Hi Dive clock BELFAST')&&root.getObjectByName('Hi Dive clock WATER'));
  const bright=sample(south,street(5.442,3.54,.013)).light;
  const edge=sample(south,street(7.13,3.51,.013)).light;
  assert.ok(bright.x>.35&&bright.y>.3&&bright.z>.21&&edge.x>.1&&edge.x<bright.x*.65);
  assert.ok(sample(south,street(4.35,3.53,.013)).light.length()<1/255,'below one byte at the edge of the wash');
  assert.equal(sample(south,corner(.25,.436,-.3095)).light.length(),0);
});

test('Hi Dive front shades and diners read in depth through the openings with darker northern sashes',()=>{
  for(const eye of [south,front]){
    for(const x of [5.676,6.777]){
      const {light,error}=sample(eye,street(x,1.91,-.317));
      assert.ok(error<.18&&light.x>.72&&light.y>.5&&light.z<.4);
    }
    const profile=sample(eye,street(5.86,1.56,-1.211));
    assert.ok(profile.error<.11&&profile.light.length()===0,'silhouette behind the counter');
  }
  const back=sample(front,street(6.54,1.88,-1.45));
  assert.ok(back.error<.001&&back.light.x>.28&&back.light.x>back.light.y&&back.light.y>back.light.z);
  const bar=[-6.04,-3.22,-.28,2.97].map(u=>sample(walk(u),at(u,3.16,1.88)).light.x);
  assert.ok(Math.max(...bar)<.17&&Math.max(...bar)>Math.min(...bar)*3);
  const shades=parts.filter(m=>m.name==='Hi Dive drum shade');
  const waterside=shades.map(m=>m.getWorldPosition(new Vector3())).filter(p=>p.y>.033+2.03*.06);
  const exposed=waterside.filter(p=>sample(bay,p).light.x>.65);
  assert.ok(exposed.length>=4&&exposed.length<=5,'a bay brace may cross one shade');
  for(const [u,h] of [[5.38,1.415],[4.58,1.356]]){
    const guest=sample(bay,at(u,8.89,h));
    assert.ok(guest.error<.11&&guest.light.length()===0);
  }
});

test('Hi Dive keeps the name, ATM, wharf, patio and roof dark in one static batch',()=>{
  assert.equal(chunks.length,1);
  assert.equal(chunks[0].geometry.groups.length,0);
  root.traverse(o=>assert.ok(!o.isLight));
  for(const name of ['Hi','HI DIVE','ATM','DRAAANKS!','Hi Dive north parasol','Hi Dive connecting wharf']){
    const found=parts.filter(o=>o.name===name);
    assert.ok(found.length>0,name);
    for(const mesh of found)assert.ok(!mesh.userData.signLight&&!mesh.geometry.hasAttribute('signLight'),name);
  }
  const {position,signLight}=chunks[0].geometry.attributes;
  assert.ok(signLight?.normalized&&signLight.array instanceof Uint8Array);
  const p=new Vector3();
  for(let i=0;i<position.count;i++){
    if(!(signLight.getX(i)||signLight.getY(i)||signLight.getZ(i)))continue;
    p.fromBufferAttribute(position,i).sub(origin).multiplyScalar(1/.06);
    const u=p.dot(right),t=p.dot(inward);
    assert.ok(u> -7.33&&u<11&&t>1.44&&t<8.83&&p.y>.6&&p.y<4.16,'lit vertex beyond the frontage');
  }
});

test('Hi Dive night colors are independent of daytime pigment and geometry',()=>{
  const dark=parts.map(mesh=>{
    const copy=mesh.clone(false);
    delete copy.userData.signLight;
    if(copy.geometry.hasAttribute('signLight'))copy.geometry=copy.geometry.clone().deleteAttribute('signLight');
    return copy;
  });
  const reference=bakeBlocks(dark,new MeshStandardMaterial())[0].geometry;
  const baked=chunks[0].geometry;
  assert.equal(reference.hasAttribute('signLight'),false);
  assert.ok(baked.hasAttribute('signLight'));
  assert.deepEqual(baked.index.array,reference.index.array);
  for(const key of ['color','position','normal'])assert.deepEqual(baked.attributes[key].array,reference.attributes[key].array);
});
