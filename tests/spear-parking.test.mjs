import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {addSurveyBlocks} from '../app/survey-blocks.ts';
import {addSpearParking,spearParkedSpaces,spearPaystations,spearParkingContactName} from '../app/spear-parking.ts';
import {spearEntranceTrees} from '../app/spear-entrance-trees.ts';

const root=new THREE.Group(),material=new THREE.MeshStandardMaterial({vertexColors:true});
const parking=addSpearParking(root,material),ground=[];
addSurveyBlocks((g,_c,x,y,z)=>{
  const m=new THREE.Mesh(g,material);m.position.set(x,y,z);m.updateMatrixWorld();ground.push(m);return m;
});
const point=(s,t,y)=>new THREE.Vector3(-25.894+.06*(-.988686*s+.150004*t),y,-12.65+.06*(.150004*s+.988686*t));
const down=new THREE.Vector3(0,-1,0);
function at(s,t,y,targets){
  return new THREE.Raycaster(point(s,t,y),down,0,.18).intersectObjects(targets)[0]?.point.y;
}
const geom=parking.geometry,index=geom.index,p=geom.attributes.position;
const used=[...new Set(index.array)].map(i=>{
  const x=(p.getX(i)+25.894)/.06,z=(p.getZ(i)+12.65)/.06;
  return {s:-.988686*x+.150004*z,t:.150004*x+.988686*z,y:p.getY(i)};
});

test('seven distinct parked bodies share one static mesh and all 28 tread chords touch surveyed asphalt',()=>{
  assert.equal(root.children.length,2);assert.equal(parking.material,material);
  assert.equal(spearParkedSpaces.length,7);
  assert.ok(index.count/3<14000);
  for(const space of spearParkedSpaces){
    const verts=used.filter(v=>Math.abs(v.s-space.s)<2.63&&Math.abs(v.t-space.t)<1.14);
    assert.ok(verts.length>100);
    assert.ok(Math.min(...verts.map(v=>v.y))>.03099);
    const tread=verts.filter(v=>Math.abs(v.y-.031)<.000005);
    const corners=new Set();
    for(const v of tread){
      assert.ok(Math.abs(v.s-space.s)>1.1&&Math.abs(v.t-space.t)>.65,'four tires, no flat underbody');
      assert.ok(Math.abs(at(v.s,v.t,.050,ground)-v.y)<.00002,'actual loaded tread contacts '+space.post);
      corners.add(Math.sign(v.s-space.s)+','+Math.sign(v.t-space.t));
    }
    assert.equal(corners.size,4);
    assert.ok(at(space.s,space.t,.2,[parking])>.112,'actual roof');
    for(const v of verts){
      assert.ok(Math.abs(v.t)>4.6&&Math.abs(v.t)<8,'no intrusion into through lanes or sidewalk');
      assert.ok(v.s>18&&v.s<168);
      if(v.t<0)assert.ok(v.s<104,'western taper and transit approach clear');
    }
  }
});
test('all three inventoried Tango cabinets sit level and face the footway clear of tree openings',()=>{
  assert.deepEqual(spearPaystations.map(p=>p.post),['658-02003','658-02004','658-02007']);
  for(const {s,t} of spearPaystations){
    const sign=Math.sign(t);
    for(const ds of [-.157,.157])for(const dt of [-.174,.174]){
      const x=point(s+ds,t+dt,.045);
      assert.ok(Math.abs(at(s+ds,t+dt,.06,ground)-.045)<.00001,'cabinet fully supported');
      for(const tree of spearEntranceTrees)assert.ok(Math.hypot(x.x-tree.x,x.z-tree.z)>.06*(tree.feet*.3048/2+.14));
    }
    const screenY=.045+.06*1.17;
    const origin=point(s,t+sign*.55,screenY),face=point(s,t,screenY).sub(origin).normalize();
    const hit=new THREE.Raycaster(origin,face,0,.05).intersectObject(parking)[0];
    assert.ok(hit&&hit.distance<(.55-.175)*.06,'raised face visible from landward side');
    assert.ok(Math.abs(at(s,t,.15,[parking])-(.045+1.359*.06))<.00001);
  }
});


test('one filtered contact batch darkens the lit road under all actual tires and fades completely at its rim',()=>{
  const stamps=root.getObjectByName(spearParkingContactName);
  assert.ok(stamps.isInstancedMesh);assert.equal(stamps.count,35);
  const mat=stamps.material,tex=mat.alphaMap;
  assert.equal(mat.color.getHex(),0);assert.equal(mat.blending,THREE.NormalBlending);
  assert.equal(mat.fog,false);assert.equal(mat.depthWrite,false);
  assert.equal(mat.polygonOffset,true);assert.ok(mat.polygonOffsetUnits<0);
  assert.equal(tex.magFilter,THREE.LinearFilter);assert.equal(tex.minFilter,THREE.LinearMipmapLinearFilter);
  assert.equal(tex.generateMipmaps,true);
  const {width,data}=tex.image;
  function alpha(x,y){return mat.opacity*data[(y*width+x)*4+1]/255;}
  const center=alpha(24,24),middle=alpha(39,24),edge=alpha(47,24);
  for(const asphalt of [.64,.06]){
    assert.ok(asphalt*(1-center)<asphalt*.55);
    assert.ok(asphalt*(1-middle)>asphalt*.8);
    assert.equal(asphalt*(1-edge),asphalt);
  }
  const m=new THREE.Matrix4(),v=new THREE.Vector3();
  for(let i=0;i<stamps.count;i++){
    stamps.getMatrixAt(i,m);v.setFromMatrixPosition(m);
    const h=new THREE.Raycaster(v.clone().addScaledVector(down,-.02),down,0,.04).intersectObjects(ground)[0];
    assert.ok(Math.abs((v.y-h.point.y)-.00006)<.00001,'contact centre on asphalt');
    for(let a=0;a<12;a++){
      const angle=a*Math.PI/6;
      const rim=new THREE.Vector3(.499*Math.cos(angle),0,.499*Math.sin(angle)).applyMatrix4(m);
      const base=new THREE.Raycaster(rim.clone().addScaledVector(down,-.02),down,0,.04).intersectObjects(ground)[0];
      assert.ok(base&&Math.abs(base.point.y-.031)<.00002,'footprint stays over asphalt '+i+' '+a+' '+base?.point.y);
    }
    if(i%5){
      const box=new THREE.Box3();
      for(const q of used.filter(q=>Math.abs(q.y-.031)<.000005)){
        const w=point(q.s,q.t,q.y);
        if(Math.hypot(w.x-v.x,w.z-v.z)<.013)box.expandByPoint(w);
      }
      assert.ok(!box.isEmpty());const center=box.getCenter(new THREE.Vector3());
      assert.ok(Math.hypot(center.x-v.x,center.z-v.z)<.00003,'stamp centered on actual rubber contact chord');
    }
  }
});
