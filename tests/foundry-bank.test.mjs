import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {addFoundrySquare} from '../app/foundry-square.ts';

const bank=new T.Group();
addFoundrySquare({id:136104349},bank,[]);
bank.updateMatrixWorld(true);
// Registered ends of the two street walls in the 2024 city orthophoto.
function surveyFace(a,b){
  const du=b[0]-a[0],dv=b[1]-a[1],pixels=Math.hypot(du,dv);
  const point=(s,h,d)=>{
    const u=a[0]+7*(du*s-dv*d)/pixels,v=a[1]+7*(dv*s+du*d)/pixels;
    return new T.Vector3(-27.00800104+.0012973094*u-.0084729829*v,
      .045+h*.06,-33.37263659+.0084728164*u+.0012965840*v);
  };
  return {length:pixels/7,read(s,h){
    const eye=point(s,h,3),aim=point(s,h,-4);
    const hit=new T.Raycaster(eye,aim.sub(eye).normalize()).intersectObject(bank)[0];
    assert.ok(hit,'missing street face at '+[s,h]);
    const attrs=hit.object.geometry.attributes;
    return {tint:new T.Color().fromBufferAttribute(attrs.color,hit.face.a).getHexString(),
      inset:hit.distance/.06-3,light:attrs.signLight.getX(hit.face.a)};
  }};
}
const howard=surveyFace([30,312],[-393,311]),fremont=surveyFace([27,893],[30,312]);
test('the historical bank turns the Fremont corner and ends at the bays registered to its leasing plan',()=>{
  for(const [wall,inside,outside] of [[howard,36,40],[fremont,fremont.length-17,fremont.length-20]]){
    assert.equal(wall.read(inside,3.84).tint,'254636');
    assert.notEqual(wall.read(outside,3.84).tint,'254636');
  }
  const plaque=fremont.read(fremont.length-.68,1.62);
  assert.equal(plaque.tint,'584b38');
  assert.ok(plaque.inset<0);
});
test('both pairs of doors sit behind the Howard piers with a low threshold and separate pulls',()=>{
  const pitch=howard.length/8,l=2*pitch+.8,r=3*pitch-.8;
  for(const c of [l+1.06,r-1.06]){
    assert.equal(howard.read(c,1.32).tint,'444e46');
    assert.equal(howard.read(c,2.31).tint,'444e46');
    const handle=howard.read(c+.12,1.10),pane=howard.read(c+.42,1.48);
    assert.equal(handle.tint,'a6a79a');assert.ok(Math.abs(handle.inset-.845)<.01);
    assert.ok(pane.inset-handle.inset>1.1&&pane.light>0&&handle.light===0);
    assert.equal(howard.read(c+.42,.15).tint,'647066');
  }
  const window=fremont.read(fremont.length-3.5,.15);
  assert.equal(window.tint,'b5b8ac');
});
