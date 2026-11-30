import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {spearEntranceTrees} from '../app/spear-entrance-trees.ts';
import {addSurveyBlocks} from '../app/survey-blocks.ts';
import {createLandscape} from '../app/landscape.ts';

const base=new THREE.Group(),material=new THREE.MeshStandardMaterial(),down=new THREE.Vector3(0,-1,0);
addSurveyBlocks(geometry=>{const mesh=new THREE.Mesh(geometry,material);base.add(mesh);return mesh;});
const length=Math.hypot(5.219,-.774),tx=5.219/length,tz=-.774/length;
const point=(x,z,s,d)=>new THREE.Vector3(x+.06*(tx*s+tz*d),.063,z+.06*(tz*s-tx*d));
const hits=(objects,p)=>new THREE.Raycaster(p,down,0,.035).intersectObjects(objects,false);
const near=(a,b,tol=.00001)=>assert.ok(Math.abs(a-b)<tol,`${a} versus ${b}`);
function one(objects,p){
  const h=hits(objects,p);assert.equal(h.length,1,`double or missing surface at ${p.x},${p.z}`);return h[0];
}
function coord(hit){
  const g=hit.object.geometry;if(!g.hasAttribute('walkPanel'))return;
  const {a,b,c}=hit.face,p=g.attributes.position,uv=g.attributes.walkPanel;
  const v=i=>new THREE.Vector3().fromBufferAttribute(p,i);
  const weights=THREE.Triangle.getBarycoord(hit.object.worldToLocal(hit.point.clone()),v(a),v(b),v(c),new THREE.Vector3());
  return [a,b,c].reduce((n,i,j)=>n+weights.getComponent(j)*uv.getX(i),0);
}

test('all 19 surveyed openings replace the original pavement and meet the registered stem bases',()=>{
  const ash=base.getObjectByName('201 Spear brick sidewalk and iron tree grates'),fig=base.getObjectByName('Spear opposite tree beds');
  assert.ok(ash.geometry.index.count/3<2300&&fig.geometry.index.count/3<80);
  assert.equal(spearEntranceTrees.length,19);
  for(const {x,z,feet} of spearEntranceTrees){
    const isAsh=feet===4;
    const surface=(s,d)=>one(base.children,point(x,z,s,d));
    const center=surface(.05,.03);
    assert.equal(center.object,isAsh?ash:fig);near(center.point.y,isAsh?.0435:.0438);
    if(isAsh){
      const slats=surface(.37,.03),collar=surface(.67,.03);
      assert.ok(coord(slats)>11200&&coord(slats)<11328);
      assert.ok(coord(collar)>=10240&&coord(collar)<=10241);
      near(slats.point.y,.045);near(collar.point.y,.045);
      near(surface(.01,.765).point.y,.045); // collar still clears the municipal curb shoulder
    }else near(surface(.50,.03).point.y,.045);
  }
});

test('the production brick surface meets the pale entry floor and stops before the surveyed curb',()=>{
  const world=createLandscape();world.root.updateMatrixWorld(true);
  const bounds=new THREE.Box3(new THREE.Vector3(-29.1,.032,-12),new THREE.Vector3(-27.5,.054,-11.2));
  const chunks=world.architectureChunks.filter(m=>bounds.intersectsBox(new THREE.Box3().setFromObject(m)));
  for(const s of [53.4,58.2,64.3,68.1]){
    const at=d=>one(chunks,point(-31.699,-10.995,s,d));
    const lobby=at(-.035),edge=at(.035),walk=at(.77);
    near(lobby.point.y,.045);near(edge.point.y,.045);near(walk.point.y,.045);
    assert.equal(coord(lobby),undefined);
    near(coord(walk),8192+s,.001);near(coord(edge),8192+s,.001);
    const paint=walk.object.geometry.getAttribute('color'),r=paint.getX(walk.face.a);
    assert.ok(r>.14&&r<.23,`baked brick pigment: ${r}`);
  }
});
