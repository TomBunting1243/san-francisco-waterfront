import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {FacadePanels} from '../app/facade-panels.ts';
import {plazaPlan,plazaPoint} from '../app/fremont-station-frame.ts';
import {addFremontPlazaWires} from '../app/fremont-plaza-wires.ts';
import {addSalesforceTransitCenter} from '../app/salesforce-transit-center.ts';
import map from '../public/data/sf-waterfront.json' with {type:'json'};

const f=new FacadePanels();addFremontPlazaWires(f);
const wire=f.mesh(new T.MeshStandardMaterial());
const root=new T.Group();addSalesforceTransitCenter(map.buildings.find(b=>b.id===542375290),root);
const point=(s,d,h)=>new T.Vector3(...plazaPoint(s,d,h));
function hits(meshes,a,b){
  const ray=new T.Raycaster(a,b.clone().sub(a).normalize(),0,a.distanceTo(b));
  return ray.intersectObjects(meshes,false).filter((hit,i,all)=>!i||hit.distance-all[i-1].distance>.00001);
}
function cross(from,to){
  return hits([wire],point(...from,5.365),point(...to,5.365)).map(hit=>plazaPlan([hit.point.x,hit.point.z]));
}

test('two-foot pairs share the Fremont and Beale stems and divide over the recorded plaza lanes',()=>{
  for(const d of [-34,4]){
    const x=cross([-2,d],[1,d]).map(([s])=>s);
    assert.equal(x.length,2);assert.ok(Math.abs(x[1]-x[0]-.6096)<.002);
    assert.ok(Math.abs((x[0]+x[1])/2+.55)<.03);
  }
  const x=cross([103,-35],[107,-35]).map(([s])=>s);
  assert.equal(x.length,2);assert.ok(Math.abs(x[1]-x[0]-.6096)<.002);
  const lanes=cross([40,-12],[40,27]).map(([,d])=>d);
  assert.equal(lanes.length,6);
  for(const [i,center] of [-8.8,-6,25.35].entries()){
    assert.ok(Math.abs(lanes[2*i+1]-lanes[2*i]-.6096)<.002);
    assert.ok(Math.abs((lanes[2*i]+lanes[2*i+1])/2-center)<.03);
  }
  // Both Bay E conductors lie outside the canopy, inside the tower face.
  assert.ok(lanes[4]>24.38&&lanes[5]<27.96);
  assert.equal(cross([72,-16],[72,-8]).length,2,'the bypass rejoins before Beale');
});

test('the built station keeps trolley wires above traffic and under its soffit in one architecture mesh',()=>{
  assert.equal(root.children.length,3);
  assert.ok(f.indices.length/3<=1200);
  for(const [s,d] of [[-.55+.6096/2,4],[40,-8.8+.6096/2],[40,-6+.6096/2]]){
    const found=hits(root.children,point(s,d,4.5),point(s,d,15));
    const heights=found.map(h=>(h.point.y-.031)/.06);
    assert.ok(heights[0]>5.32&&heights[0]<5.37);
    assert.ok(heights.some(h=>s===40?Math.abs(h-6.35)<.01:h>=9.93&&h<10.03));
    assert.equal(found[0].object.name,'Salesforce Transit Center elevated bus deck and street-level halls');
    assert.equal(found[0].object.geometry.getAttribute('signLight').getX(found[0].face.a),0);
  }
  for(const d of [3.0,17.0]){
    assert.equal(hits([wire],point(-9,d,4.50),point(9,d,4.50)).length,0);
  }
});
