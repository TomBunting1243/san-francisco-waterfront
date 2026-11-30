import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {addSpearEntranceTrees,spearEntranceTrees} from '../app/spear-entrance-trees.ts';
import {howardTrees} from '../app/howard-trees.ts';
import {waterfrontLandscape} from '../app/waterfront-gardens.ts';
import {addSurveyBlocks} from '../app/survey-blocks.ts';
import {add201Spear,spearLobbyGlassName} from '../app/201-spear.ts';
import {sfMap} from '../app/sf-map.ts';
import {bakeTreeBatches} from '../app/tree-batches.ts';

const mat=new THREE.MeshStandardMaterial({vertexColors:true});
const factory=root=>(g,c,x,y,z)=>{
  const m=new THREE.Mesh(g,mat);m.position.set(x,y,z);root.add(m);return m;
};
const trees=new THREE.Group(),walk=new THREE.Group(),building=new THREE.Group();
addSpearEntranceTrees(factory(trees),6);addSurveyBlocks(factory(walk));
for(const b of sfMap.buildings)add201Spear(b,building,[]);
for(const g of [trees,walk,building])g.updateMatrixWorld(true);
const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);

test('nineteen additional municipal stems have actual public sidewalk under their full cutouts',()=>{
  const ids=new Set(howardTrees.map(t=>t[0]));
  for(const t of spearEntranceTrees){
    assert.ok(!ids.has(t.id));ids.add(t.id);
    assert.ok(waterfrontLandscape.trees.every(q=>Math.hypot(q.p[0]-t.x,q.p[1]-t.z)>.14));
    const r=t.feet*.3048*.03;
    for(const [s,d] of [[0,0],[-r,-r],[r,-r],[-r,r],[r,r]]){
      ray.set(new THREE.Vector3(t.x+.988686*s+.150004*d,.067,t.z-.150004*s+.988686*d),down);ray.far=.046;
      const hit=ray.intersectObjects(walk.children)[0];
      const support=s===0&&d===0?(t.id>=192176?.0435:.0438):.045;
      assert.ok(hit&&Math.abs(hit.point.y-support)<.0001,t.id+' well support '+hit?.point.y);
    }
  }
  for(let i=192176;i<=192189;i++)assert.ok(ids.has(i));
  for(let i=190289;i<=190296;i++)assert.ok(ids.has(i));
  assert.equal(spearEntranceTrees.length,19);
});

test('summer crowns and grounded trunks fit their measured row heights; winter figs retain foliage',()=>{
  for(const t of spearEntranceTrees){
    const parts=trees.children.filter(m=>m.userData.spearTreeId===t.id);
    assert.equal(parts.length,2);
    const bounds=new THREE.Box3();
    for(const part of parts)bounds.union(part.geometry.boundingBox);
    assert.equal(bounds.min.y,0);
    assert.equal(parts[0].position.y,t.id>=192176?.0435:.0438);
    assert.ok(Math.abs(bounds.max.y-.06*t.height)<.0001);
    assert.equal(parts[0].userData.plantAnchor,parts[1].userData.plantAnchor);
  }
  const winter=new THREE.Group();addSpearEntranceTrees(factory(winter),1);
  assert.equal(winter.children.filter(p=>p.userData.plantCrown).length,7);
  assert.ok(winter.children.filter(p=>p.userData.plantCrown).every(p=>p.userData.spearTreeId<192176));
  const bins=bakeTreeBatches(trees.children,mat);
  const triangles=bins.reduce((n,b)=>n+b.high.index.count/3,0);
  assert.ok(triangles<=35000,triangles);
  assert.ok(bins.reduce((n,b)=>n+b.low.index.count/3,0)<triangles*.58);
});

test('lounge glazing, canopy, threshold approach and the tooth-shaped upper wall stay clear of ash limbs',()=>{
  const panes=building.getObjectByName(spearLobbyGlassName);
  const glass=panes.geometry,idx=glass.index,xyz=glass.attributes.position;
  const envelope=new THREE.Box3().setFromObject(panes);
  const tri=new THREE.Triangle(),v=new THREE.Vector3();
  const podium=sfMap.buildings.find(b=>b.id===288645263);
  function inside(x,z){
    let hit=false;
    for(let i=1;i<podium.p.length;i++){
      const [ax,az]=podium.p[i-1],[bx,bz]=podium.p[i];
      if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;
    }
    return hit;
  }
  // Tight oriented boxes per two-triangle pane, plus the area below the
  // horizontal canopy. This includes the door and the approach to it.
  const boxes=[];
  for(let i=0;i<idx.count;i+=6){
    const box=new THREE.Box3();
    for(let j=0;j<6;j++)box.expandByPoint(v.fromBufferAttribute(xyz,idx.getX(i+j)));
    if(box.min.y>.29)box.min.y=.045;
    boxes.push(box.expandByScalar(.003));
  }
  for(const m of trees.children.filter(m=>m.userData.spearTreeId>=192176)){
    const p=m.geometry.attributes.position,indices=m.geometry.index;
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).add(m.position);
      if(v.y>.335)assert.ok(!inside(v.x,v.z),'upper brick wall '+m.userData.spearTreeId);
    }
    if(!envelope.intersectsBox(new THREE.Box3().setFromObject(m)))continue;
    for(let i=0;i<indices.count;i+=3){
      for(const [j,vertex] of [tri.a,tri.b,tri.c].entries())vertex.fromBufferAttribute(p,indices.getX(i+j)).add(m.position);
      assert.ok(boxes.every(b=>!b.intersectsTriangle(tri)),'canopy or walking approach '+m.userData.spearTreeId);
    }
  }
});
