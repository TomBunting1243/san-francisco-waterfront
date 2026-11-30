import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {addEastCutCrossing,eastCutNetName,eastCutPlayingPoint,eastCutPoint} from '../app/east-cut-crossing.ts';
import {howardBealePlate} from '../app/howard-beale-through.ts';

const root=new THREE.Group();addEastCutCrossing(root);root.updateMatrixWorld(true);
const fabric=root.children.find(o=>o.name.includes('tensile')),light=root.children.find(o=>o.name.includes('downlights')),net=root.getObjectByName(eastCutNetName);
const site=(s,d,h)=>new THREE.Vector3(...eastCutPoint(s,d,h));
const hits=(a,b,object=root)=>new THREE.Raycaster(a,b.clone().sub(a).normalize()).intersectObject(object);
const close=(a,b,tol=.003)=>assert.ok(Math.abs(a-b)<tol,`expected ${b}, found ${a}`);
const height=hit=>(hit.point.y-.045)/.06;
const down=(s,d,h=2)=>hits(site(s,d,h),site(s,d,-1))[0];
function field(hit){
  const g=hit.object.geometry.attributes,ids=[hit.face.a,hit.face.b,hit.face.c];
  const bary=THREE.Triangle.getBarycoord(hit.point,...ids.map(i=>new THREE.Vector3().fromBufferAttribute(g.position,i)),new THREE.Vector3()).toArray();
  return ids.reduce((sum,id,i)=>sum+bary[i]*g.facadeGrid.getX(id),0);
}
test('site origin and the public rally frame follow the Howard plate and actual nearest court paint',()=>{
  const origin=howardBealePlate(970,319);assert.deepEqual(eastCutPoint(0,0),[origin[0],.045,origin[1]]);
  for(const [s,d] of [[12.2,55.36],[(169-84)/7,(531-84)/7],[(173-84)/7,(593-84)/7],
    [(165.5-84)/7,(649-84)/7],[(161.5-84)/7,(707-84)/7]]){
    close(height(down(s-5,d+.9)),.045);
    for(const line of [-6.705,-2.134,2.134,6.705])close(height(down(s+line,d+.9)),.047,.0005);
    for(const y of [-3.05,3.05])close(height(down(s+1,d+y)),.0472,.0005);
    close(height(down(s-4,d)),.047,.0005);
    // No central longitudinal stripe inside the kitchen.
    close(height(down(s-1,d)),.045,.0005);
  }
  for(const [l,b] of [[-5,-1],[5,1]])assert.ok(down(12.2+l,55.36+b).point.distanceTo(new THREE.Vector3(...eastCutPlayingPoint(l,b)))<.00001);
  close(height(down(12.2,55.36)),.045+.864,.003);
  close(height(down(12.2,55.36+3.2)),.045+.91,.005);
});
test('soccer board and net enclosures surround both pitches with supported paint, goals and open sightlines above the boards',()=>{
  for(const [x,y,w,len] of [[595,257.5,101,158],[578.5,501.5,115,159]]){
    const s=(x-84)/7,d=(y-84)/7,side=s+w/14,end=d-len/14;
    close(height(down(s-2,d+1)),.045);close(height(down(s-2,d)),.047,.0005);
    const a=site(s,d+.43,.72),b=site(side,d+.43,.72);
    assert.ok(hits(a,b,fabric)[0].point.distanceTo(b)<.00003);
    const top=hits(site(s,d+.43,2),site(side,d+.43,2),net)[0];
    assert.ok(top.point.distanceTo(site(side,d+.43,2))<.00003);
    const goal=hits(site(s,end+3,1.29),site(s,end,1.29),fabric)[0];assert.ok(goal.distance<3*.06);
    const beyond=hits(site(s,d+.43,3.5),site(side,d+.43,3.5),net)[0];
    assert.ok(!beyond||beyond.distance>(side-s)*.06+.001);
  }
  const {uv,fiber,position}=net.geometry.attributes;assert.equal(uv.count,position.count);assert.equal(fiber.count,position.count);
  assert.equal(net.material.side,THREE.DoubleSide);assert.equal(net.material.depthWrite,false);
});
test('street-side tensile runs incline above the branching posts and receive light on the physical fabric and paving',()=>{
  const u=(231-84)/7+4;
  const up=(s,d)=>hits(site(s,d,2),site(s,d,9),light).find(hit=>hit.face.normal.y<-.7);
  const lower=up(u,-1.9),higher=up(u,1.9);assert.ok(lower&&higher);
  assert.ok(height(lower)>4.0&&height(higher)>height(lower)+.58&&height(higher)<5.38);
  const {facadeGrid,position}=light.geometry.attributes;assert.equal(facadeGrid.count,position.count);
  assert.ok(field(higher)>0);
  const station=(231-84)/7+(359-231)/7/3*.46;
  const lens=up(station,0);close(height(lens),3.91);
  assert.ok(field(lens)>.50);
  const under=down(station,1.1),open=down(22,13);
  assert.equal(under.object,light);assert.equal(open.object,light);assert.ok(field(under)>.08&&field(open)<.022);
  close(height(down(8,10)),0);
});
test('eight interior palm crowns each have their own grounded stem and foliage in the tree batch',()=>{
  const anchors=new Set(root.children.map(o=>o.userData.plantAnchor).filter(Boolean));assert.equal(anchors.size,8);
  for(const anchor of anchors){
    const parts=root.children.filter(o=>o.userData.plantAnchor===anchor);
    const box=new THREE.Box3();for(const member of parts)box.expandByObject(member);
    assert.ok(Math.abs(box.min.y-.045)<.001);assert.ok(box.max.y>.045+13*.06);
    assert.ok(parts.some(o=>o.userData.plantCrown));
  }
});

test('one filtered mesh contains the permit corner panels with separate vertical and horizontal wire pitches',async()=>{
  const {eastCutPerimeterPanels}=await import('../app/east-cut-edge.ts');
  assert.equal(root.children.filter(o=>o.name===eastCutNetName).length,1);
  const {fiber}=net.geometry.attributes;
  for(const {a,b,bottom,top} of eastCutPerimeterPanels){
    const s=(a[0]+b[0])/2,d=(a[1]+b[1])/2,len=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const ds=(b[1]-a[1])/len*.08,dd=(a[0]-b[0])/len*.08;
    const shot=h=>hits(site(s+ds,d+dd,h),site(s,d,h),net).filter(hit=>hit.distance<.12*.06);
    const [hit]=shot((bottom+top)/2);assert.ok(hit);close(fiber.getX(hit.face.a),.004/.0508,.00001);close(fiber.getY(hit.face.a),.004/.1524,.00001);
    assert.equal(shot(bottom-.01).length,0);assert.equal(shot(top+.01).length,0);
  }
});
