import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {addSurveyBlocks} from '../app/survey-blocks.ts';
import {addEastCutCrossing,eastCutPoint,eastCutNetName} from '../app/east-cut-crossing.ts';
import {addEastCutEdge,eastCutEdgeName,eastCutPerimeterPanels,eastCutEdgeVisitorPose,updateEastCutEdgeVisitor} from '../app/east-cut-edge.ts';

const city=[],root=new T.Group();addSurveyBlocks(g=>{const m=new T.Mesh(g);city.push(m);return m;});
addEastCutCrossing(root);addEastCutEdge(root);
const walk=root.getObjectByName(eastCutEdgeName),garden=root.getObjectByName('The Crossing · planted corner and fence posts');
const all=[...root.children,...city],down=new T.Vector3(0,-1,0);
const q=(s,d,h=0)=>new T.Vector3(...eastCutPoint(s,d,h));
function floor(s,d,objects=all){
  return new T.Raycaster(q(s,d,.15),down,0,.019).intersectObjects(objects).filter(h=>h.face.normal.y>.6&&h.point.y>.0314);
}
test('the exterior walk joins the Howard and Beale municipal curbs and the venue apron without overlaying either',()=>{
  for(const [s,d,ds,dd] of [[30,-3.6037,0,1],[25,.22593,0,1],[-2.32694,25,1,0],[-.35,25,1,0],
    [1.8,2.7,1,0]]){
    const l=floor(s-ds*.014,d-dd*.014),r=floor(s+ds*.014,d+dd*.014);
    assert.equal(l.length,1,'street side '+[s,d]);assert.equal(r.length,1,'parcel side '+[s,d]);
    assert.notEqual(l[0].object,r[0].object);
    assert.ok(Math.abs(l[0].point.y-r[0].point.y)<.00012);
  }
  assert.ok(walk.geometry.attributes.roadExposure.array.every(n=>n===1));
  for(const [s,d] of [[7.1,-1.0],[41,-1.25],[-1.1,44],[2.1,1.8]]){
    assert.equal(floor(s,d,[walk]).length,1);assert.equal(floor(s,d,[garden]).length,0);
  }
});

test('the street-facing curb remains closed along both long runs and at each transition to the ramp',()=>{
  for(const [s,d,S,D] of [[26,-6,26,1],[-6,20,0,20],[-5,6.9,1,6.9],[1,-5,1,0]]){
    const a=q(s,d,-.12),b=q(S,D,-.12),delta=b.clone().sub(a);
    const ray=new T.Raycaster(a,delta.clone().normalize(),0,delta.length());
    assert.equal(ray.intersectObjects(city).length,0);
    const h=ray.intersectObject(walk);
    assert.equal(h.length,1);assert.ok(h[0].face.normal.dot(delta.normalize())<-.75);
  }
});

test('the corner fence follows the permit curve continuously and shares the filtered stadium net material',()=>{
  const net=root.getObjectByName(eastCutNetName),m=net.material;
  const shader={vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader,uniforms:{}};
  m.onBeforeCompile(shader,{});
  assert.ok(shader.fragmentShader.includes('fwidth')&&m.transparent&&!m.depthWrite);
  for(let i=0;i<eastCutPerimeterPanels.length;i++){
    const {a,b,top,bottom}=eastCutPerimeterPanels[i];
    if(i>0)assert.deepEqual(a,eastCutPerimeterPanels[i-1].b);
    assert.equal(top,6*.3048);assert.ok(bottom<.05);
    const target=q((a[0]+b[0])/2,(a[1]+b[1])/2,.93);
    const ds=b[0]-a[0],dd=b[1]-a[1],len=Math.hypot(ds,dd),origin=q((a[0]+b[0])/2-ds*.8+dd/len*.75,
      (a[1]+b[1])/2-dd*.8-ds/len*.75,1.02);
    const d=target.clone().sub(origin),hits=new T.Raycaster(origin,d.clone().normalize(),0,d.length()+.0001).intersectObject(net);
    assert.ok(hits.some(h=>h.point.distanceTo(target)<.00002));
  }
  for(const [s,d] of [[-1,4],[2.2,1.1],[2,2.3],[4.1,1.1]])assert.equal(floor(s,d,[garden]).length,0);
  assert.ok(garden.geometry.index.count/3<900);
});

test('the passerby stops outside the planted edge and stays grounded through the continuous return trip',()=>{
  const p=eastCutEdgeVisitorPose(276);
  assert.ok(p.standing&&eastCutEdgeVisitorPose(278).standing);
  assert.ok(!eastCutEdgeVisitorPose(270).standing&&!eastCutEdgeVisitorPose(281).standing);
  const at=q(6.55,4.85);
  assert.ok(Math.hypot(at.x-p.x,at.z-p.z)<.000001);
  let last=eastCutEdgeVisitorPose(190),minGap=Infinity;
  for(let n=1;n<1400;n++){
    const p=eastCutEdgeVisitorPose(190+n*.12);
    assert.ok(Math.hypot(p.x-last.x,p.z-last.z)<.009);
    const origin=new T.Vector3(p.x,p.y+.009,p.z);
    const hit=new T.Raycaster(origin,down,0,.017).intersectObjects(all)[0];
    assert.ok(hit&&Math.abs(hit.point.y-p.y)<.00006,'foot contact '+(190+n*.12));
    for(const {a,b} of eastCutPerimeterPanels){
      const p0=q(...a),p1=q(...b),d=p1.sub(p0);const t=T.MathUtils.clamp(((p.x-p0.x)*d.x+(p.z-p0.z)*d.z)/(d.x*d.x+d.z*d.z),0,1);
      minGap=Math.min(minGap,Math.hypot(p.x-p0.x-t*d.x,p.z-p0.z-t*d.z)/.06);
    }
    last=p;
  }
  assert.ok(minGap>.75,'minimum separation from fence '+minGap);
  const calls=[],people={update:(...v)=>calls.push(v),isHidden:()=>false,hide:i=>calls.push(i)};
  updateEastCutEdgeVisitor(people,6,276,12,p.x,p.z,-1);
  updateEastCutEdgeVisitor(people,6,276,21,p.x,p.z,-1);
  updateEastCutEdgeVisitor(people,6,276,12,p.x+20,p.z,-1);
  assert.equal(calls[0][7],true);assert.deepEqual(calls.slice(1),[6,6]);
});

test('the four independently resolved lidar crowns sit in the planted bed and use the municipal tree LOD batch',async()=>{
  const {bakeTreeBatches}=await import('../app/tree-batches.ts');
  const treeParts=root.children.filter(m=>m.userData.waterfrontPlant==='tree');
  assert.equal(treeParts.length,8);
  for(const [i,[s,d,height]] of [[11.5,2,18.3],[18.1,2.2,19.9],[2.3,12.8,20.5],[1.9,18.8,20.6]].entries()){
    const bark=root.getObjectByName('The Crossing · surveyed stem '+(i+1)),leaves=root.getObjectByName('The Crossing · surveyed crown '+(i+1));
    bark.geometry.computeBoundingBox();leaves.geometry.computeBoundingBox();
    const soil=floor(s+.015,d-.02,[garden])[0];
    assert.ok(soil&&Math.abs(soil.point.y-bark.geometry.boundingBox.min.y)<.00005);
    assert.ok(Math.abs(leaves.geometry.boundingBox.max.y-q(s,d,height).y)<.000008);
    assert.ok(leaves.geometry.boundingBox.getSize(new T.Vector3()).x<.48);
    // Every measured section belongs to one continuously indexed shell.
    // Outer sprays share normals and color between adjacent triangles too.
    const {normal,position,color}=leaves.geometry.attributes,index=leaves.geometry.index;
    assert.ok(position.count<index.count/4);
    const neighbors=Array.from({length:position.count},()=>new Set());
    let blended=0;
    for(let j=0;j<index.count;j+=3){
      const face=[0,1,2].map(n=>index.getX(j+n));
      for(let k=0;k<3;k++){neighbors[face[k]].add(face[(k+1)%3]);neighbors[face[(k+1)%3]].add(face[k]);}
      if(face.some(k=>Math.abs(color.getX(k)-color.getX(face[0]))>.0003))blended++;
    }
    const reached=new Set([0]),queue=[0];
    for(let j=0;j<queue.length;j++)for(const k of neighbors[queue[j]])if(!reached.has(k)){reached.add(k);queue.push(k);}
    assert.ok(reached.size>200&&blended>index.count/3*.84);
    const v=new T.Vector3(),w=new T.Vector3();let similar=0,pairs=0;
    for(const j of reached)for(const k of neighbors[j]){
      pairs++;if(v.fromBufferAttribute(normal,j).dot(w.fromBufferAttribute(normal,k))>.82)similar++;
    }
    assert.ok(similar/pairs>.75);
    assert.equal(leaves.userData.plantAnchor,bark.userData.plantAnchor);
  }
  const batches=bakeTreeBatches(treeParts,new T.MeshStandardMaterial());
  const sum=(k)=>batches.reduce((n,t)=>n+t[k].index.count/3,0);
  assert.ok(sum('high')<2800);assert.ok(sum('low')<1100);
});
