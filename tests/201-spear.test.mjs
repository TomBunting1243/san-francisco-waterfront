import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {sfMap} from '../app/sf-map.ts';
import {addSurveyBlocks} from '../app/survey-blocks.ts';
import {createPeople} from '../app/people.ts';
import {add201Spear,spearLobbyGlassName,spearLoungeGuest} from '../app/201-spear.ts';

const root=new THREE.Group(),lights=[];
const [podium,wing,tower]=[288645263,1550628439,1550628438].map(id=>sfMap.buildings.find(b=>b.id===id));
for(const b of [podium,wing,tower])assert.ok(add201Spear(b,root,lights));
root.updateMatrixWorld(true);
const down=new THREE.Vector3(0,-1,0),ray=new THREE.Raycaster();
function top(x,z){ray.set(new THREE.Vector3(x,6,z),down);return ray.intersectObject(root)[0]?.point.y}
function near(actual,expected){assert.ok(Math.abs(actual-expected)<.002,'expected '+expected+', got '+actual)}

test('201 Spear steps from the south terrace to the wing, main deck and surveyed rooftop enclosure',()=>{
  near(top(-29.32,-10.54),1.275);
  near(top(-28.80,-10.70),4.073);
  near(top(-27.82,-10.03),4.357);
  near(top(-27.48,-10.72),4.69);
  // The framed panels sit inside the chamfered enclosure at opposite ends.
  for(const offset of [-.68,.69]){
    near(top(-27.47+offset*.992+.012,-10.74-offset*.126+.045),4.731);
  }
  assert.equal(top(-29.9,-10.6),undefined);
});

test('the long tooth faces have recessed glass and masonry spandrels; short returns are uninterrupted brick',()=>{
  function setback(edge,y){
    const a=tower.p[edge],b=tower.p[edge+1],dx=b[0]-a[0],dz=b[1]-a[1];
    // Tower OSM ring is clockwise in x/z.
    const normal=new THREE.Vector3(-dz,0,dx).normalize();
    const wall=new THREE.Vector3((a[0]+b[0])/2,y,(a[1]+b[1])/2);
    ray.set(wall.clone().addScaledVector(normal,.03),normal.clone().negate());
    const hit=ray.intersectObject(root.getObjectByName('201 Spear brick tower'))[0];assert.ok(hit);
    return wall.sub(hit.point).dot(normal);
  }
  const pitch=(4.357-1.275)/13;
  for(const row of [0,2,7,12]){
    near(setback(23,1.275+(row+.5)*pitch),.010);
    near(setback(23,1.275+(row+.97)*pitch),0);
    near(setback(22,1.275+(row+.5)*pitch),0);
  }
  assert.ok(lights.length>45);
  for(const w of lights){
    ray.set(new THREE.Vector3(w.x,w.y,w.z),new THREE.Vector3(-Math.sin(w.ry),0,-Math.cos(w.ry)));
    near(ray.intersectObject(root)[0]?.distance,.002);
  }
});

test('Spear Street has a recessed storefront behind freestanding brick columns',()=>{
  const a=podium.p[61],b=podium.p[102],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const normal=new THREE.Vector3((b[1]-a[1])/len,0,-(b[0]-a[0])/len);
  function depth(t){
    const p=new THREE.Vector3(a[0]+t*(b[0]-a[0]),.15,a[1]+t*(b[1]-a[1]));
    ray.set(p.clone().addScaledVector(normal,.22),normal.clone().negate());
    return p.sub(ray.intersectObject(root.children[0])[0].point).dot(normal);
  }
  const pier=depth((3+.28)/8),storefront=depth(.5);
  assert.ok(storefront-pier>.08);
});

test('the three shells, static lobby and one transparent glazing batch leave Rincon Center untouched',()=>{
  assert.equal(add201Spear({...podium,id:944891685},root,lights),false);
  assert.equal(root.children.length,4);
  let triangles=0;
  root.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const g=mesh.geometry;triangles+=g.index.count/3;
    assert.ok(g.attributes.position.array.every(Number.isFinite));
    assert.equal(g.attributes.position.count,g.attributes.color.count);
  });
  assert.ok(triangles<16800,triangles+' triangles across the three surveyed parts, lounge and canopy');
});

test('Spear podium brick courses retain their physical scale around piers and along angled spandrels',()=>{
  const clay=root.getObjectByName('201 Spear / brick piers and spandrels').geometry;
  const p=clay.getAttribute('position'),uv=clay.getAttribute('facadeGrid'),unit=.06*.2032;
  assert.equal(p.count,uv.count);
  const levels=new Set();
  for(let i=0;i<p.count;i+=4){
    const j=i+2;
    const run=Math.hypot(p.getX(j)-p.getX(i),p.getZ(j)-p.getZ(i));
    assert.ok(run>0 && Math.abs(Math.abs(uv.getX(j)-uv.getX(i))*unit-run)<.000002);
    for(let k=i;k<i+4;k++){
      assert.ok(Math.abs(uv.getY(k)*unit/3+.045-p.getY(k))<.000002);
      assert.equal(uv.getZ(k),-2);assert.equal(uv.getW(k),-1);
      levels.add(p.getY(k)<.3?'pier':'upper');
    }
  }
  assert.equal(levels.size,2);
  assert.equal(root.getObjectByName(spearLobbyGlassName).geometry.hasAttribute('facadeGrid'),false);
});

test('the numbered Spear pier turns the Howard corner above recessed retail glass',()=>{
  const center=podium.p[102];
  function setback(edge,fromCorner,y){
    const [a,b]=edge.map(i=>podium.p[i]),length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const tx=(b[0]-a[0])/length,tz=(b[1]-a[1])/length,sign=edge[0]===102?1:-1;
    const normal=new THREE.Vector3(tz,0,-tx);
    const p=new THREE.Vector3(center[0]+sign*fromCorner*tx,y,center[1]+sign*fromCorner*tz);
    ray.set(p.clone().addScaledVector(normal,.15),normal.clone().negate());
    const hit=ray.intersectObject(root.children[0])[0];
    assert.ok(hit);return p.sub(hit.point).dot(normal);
  }
  for(const edge of [[61,102],[102,122]]){
    near(setback(edge,.06,.14),0);
    near(setback(edge,.34,.13),.043);
    near(setback(edge,.34,.28),0);
  }
  const g=root.children[0].geometry,colors=g.getAttribute('color'),p=g.getAttribute('position');
  const number=new THREE.Color('#b1afa0'),digits=new THREE.Box3();
  for(let i=0;i<p.count;i++)if(Math.abs(colors.getX(i)-number.r)<1e-6&&Math.abs(colors.getY(i)-number.g)<1e-6&&Math.abs(colors.getZ(i)-number.b)<1e-6)
    digits.expandByPoint(new THREE.Vector3().fromBufferAttribute(p,i));
  assert.ok(digits.min.y>.245&&digits.max.y<.30);
  assert.ok(digits.max.x-digits.min.x>.06&&digits.max.x<center[0]);
});

const front=podium.p[61],end=podium.p[102];
const rec=([x,z])=>[-27.82+(x+27.82)*.922,-10.61+(z+10.61)*.869];
const [c,d]=[rec(front),rec(end)],len=Math.hypot(d[0]-c[0],d[1]-c[1]);
const tx=(d[0]-c[0])/len,tz=(d[1]-c[1])/len;
function point(s,dep,h){
  return new THREE.Vector3(c[0]+.4725*(d[0]-c[0])+.06*(s*tx-dep*tz),
    .045+.06*h,c[1]+.4725*(d[1]-c[1])+.06*(s*tz+dep*tx));
}
const panes=root.getObjectByName(spearLobbyGlassName),room=root.getObjectByName('201 Spear / lounge and reception');
function cast(a,b,objects){
  const delta=b.clone().sub(a);return new THREE.Raycaster(a,delta.clone().normalize(),0,delta.length()).intersectObjects(objects,false);
}
test('the canopy spans only the central Spear bay and exposes its glass, steel and lobby beyond',()=>{
  assert.ok(panes.material.transparent&&!panes.material.depthWrite&&panes.material.side===THREE.DoubleSide);
  const half=len/(.06*16);
  for(const s of [-half*.76,half*.25,half*.68]){
    const p=point(s,-2.53,4.9),q=point(s,-2.53,3.85);
    const h=cast(p,q,[panes]);assert.equal(h.length,1);
    assert.ok(h[0].point.y>.30&&h[0].point.y<.314);
  }
  for(const s of [-1.32*half,1.32*half])assert.equal(cast(point(s,-2.53,4.9),point(s,-2.53,3.85),[panes]).length,0);
  for(const s of [.46,-.58,half*1.88,-half*1.88]){
    const a=point(s,-.25,1.38),b=point(s,9,1.38);
    const glazing=cast(a,b,[panes]);assert.equal(glazing.length,1);
    const opaque=cast(a,b,[room,root.children[0]])[0];assert.ok(opaque&&opaque.distance>glazing[0].distance+.14);
  }
  const g=room.geometry.getAttribute('facadeGrid');
  for(let i=0;i<g.count;i++){assert.equal(g.getZ(i),-12);assert.ok(g.getY(i)>0&&g.getY(i)<1);}
});
test('the recessed entrance and its inlaid paving meet Spear sidewalk at grade',()=>{
  const street=[];
  addSurveyBlocks((g,col,x,y,z)=>{const m=new THREE.Mesh(g);m.position.set(x,y,z);m.updateMatrixWorld();street.push(m);return m;});
  for(const s of [-6.3,-1.47,.53,4.46,7.2]){
    const a=point(s,0,0),slope=(-11.769+10.995)/(-26.480+31.699);
    const seam=(-10.995+slope*(a.x+31.699)-a.z)/(.06*(tx+slope*tz));
    for(const dep of [seam-.12,seam-.015,seam+.015,seam+.12,.02,.13,.35]){
      const h=cast(point(s,dep,.32),point(s,dep,-.01),[...street,room]);
      assert.equal(h.length,1,`one walking surface ${s} / ${dep}`);near(h[0].point.y,.045);
    }
  }
});

test('from both saved street cameras the walnut blades separate and the bronze table is visible',()=>{
  const eyes=[new THREE.Vector3(-27.26,.14,-11.90),new THREE.Vector3(-28.18,.145,-12.31)];
  const opaque=[room,root.children[0]];
  for(const eye of eyes){
    const samples=[];
    for(let s=2.73;s<8.48;s+=.035){
      const t=point(s,2.67,1.83),hit=cast(eye,t.clone().lerp(eye,-1),opaque)[0];
      if(hit?.object!==room)continue;
      const g=room.geometry.attributes;
      const wood=new THREE.Color().fromBufferAttribute(g.color,hit.face.a).getHexString()==='493428';
      const night=g.facadeGrid.getX(hit.face.a);
      if(wood)assert.ok(night<.07);
      else assert.ok(night>.15);
      samples.push(wood);
    }
    assert.ok(samples.filter((value,i)=>i&&value!==samples[i-1]).length>=7);
    const bowl=point(5.47,1.47,.39);
    const first=cast(eye,bowl.clone().lerp(eye,-.05),opaque)[0];
    assert.equal(first.object,room);assert.ok(first.point.distanceTo(bowl)<.0002);
  }
});

test('the chair anchor lands on its cushion and faces the table; the central hall reaches the inner doors',()=>{
  const seat=root.userData.spearLoungeSeat;
  const above=new THREE.Vector3(seat.x,seat.y+.13,seat.z);
  const hit=cast(above,new THREE.Vector3(seat.x,seat.y,seat.z),[room])[0];
  assert.ok(Math.abs(hit.point.y-seat.y-seat.seatHeight)<1e-6);
  const table=point(5.47,1.47,.39).sub(hit.point);table.y=0;table.normalize();
  assert.ok(table.dot(new THREE.Vector3(Math.cos(seat.bearing),0,Math.sin(seat.bearing)))>.97);
  for(const s of [-.65,.58]){
    const a=point(s,-.20,1.58),b=point(s,8.6,1.58);
    const inner=cast(a,b,[room,root.children[0]])[0];
    assert.equal(inner.object,room);near(inner.point.distanceTo(a),8.50*.06);
  }
});


test('the lounge guest sits on the upholstered chair with both feet on the floor and a hand on its arm',()=>{
  const seat=root.userData.spearLoungeSeat,people=createPeople(6,0,0,[],[5]);
  const update=spearLoungeGuest(people,5,seat),matrix=new THREE.Matrix4(),point=new THREE.Vector3();
  const hand=people.group.getObjectByName('Wave accents'),contacts=people.group.getObjectByName('Foot contact shadows');
  assert.ok(people.isHidden(5));
  for(const [x,z] of [[-28.18,-12.31],[-27.26,-11.90]]){
    people.setViewer(x,z);update(298,12,x,z,-1);assert.equal(people.isHidden(5),false);
    hand.getMatrixAt(5,matrix);point.setFromMatrixPosition(matrix);
    assert.ok(point.distanceTo(new THREE.Vector3(seat.armrest.x,seat.armrest.y,seat.armrest.z))<.00001);
    const armTop=cast(point.clone().addScaledVector(down,-.015),point.clone().addScaledVector(down,.01),[room])[0];
    assert.ok(armTop && Math.abs(armTop.point.y-point.y)<.001);
    for(const side of [0,1]){
      contacts.getMatrixAt(10+side,matrix);point.setFromMatrixPosition(matrix);
      const floor=cast(point.clone().addScaledVector(down,-.01),point.clone().addScaledVector(down,.01),[room])[0];
      assert.ok(floor && Math.abs(floor.point.y-point.y)<.0015);
    }
  }
  update(298,18,seat.x,seat.z,-1);assert.ok(people.isHidden(5));
  update(298,12,seat.x+30,seat.z,-1);assert.ok(people.isHidden(5));
  update(298,8,seat.x,seat.z,-1);assert.equal(people.isHidden(5),false);
});
