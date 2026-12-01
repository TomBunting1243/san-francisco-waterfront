import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {createLandscape,createStreetIllumination} from '../app/landscape.ts';
import {createUrbanContext} from '../app/urban-context.ts';
import {bayReliefGround} from '../app/bay-relief.ts';

// Native first hits in the assembled v91 street and a fully prepared downtown tile.
const origin=[40.828,-6.234],wAxis=[.4516257903,-.8922074565],nAxis=[-wAxis[1],wAxis[0]];
function site(w,n){return [origin[0]+.06*(wAxis[0]*w+nAxis[0]*n),origin[1]+.06*(wAxis[1]*w+nAxis[1]*n)];}
const city=createLandscape(),context=createUrbanContext(),camera=new THREE.PerspectiveCamera(52,16/9,.013,1800);
camera.position.set(34.92845395,.186,-3.04627778);camera.quaternion.set(0,-.71223451,0,.70194160);camera.updateMatrixWorld();
context.prepareRideView(camera,Infinity);context.updateMatrixWorld(true);city.root.updateMatrixWorld(true);
const area=new THREE.Box3(new THREE.Vector3(39,-.10,-9.3),new THREE.Vector3(43.2,.15,-4.7));
const objects=[];
for(const root of [...city.architectureChunks,city.relief.root,context])root.traverse(m=>{
  if(!m.isMesh)return;
  if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();
  const bounds=m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld);
  if(bounds.intersectsBox(area))objects.push({m,bounds});
});
const down=new THREE.Vector3(0,-1,0),ray=new THREE.Raycaster();
function sample(w,n){
  const [x,z]=site(w,n);ray.set(new THREE.Vector3(x,.13,z),down);ray.far=.23;
  const all=ray.intersectObjects(objects.filter(o=>ray.ray.intersectsBox(o.bounds)).map(o=>o.m),false);
  assert.ok(all.length,'missing surface at '+[w,n]);
  const h=all[0],attr=h.object.geometry.attributes.color;
  const pigment=attr?new THREE.Color().fromBufferAttribute(attr,h.face.a).getHexString():null;
  return {y:h.point.y,pigment,all,x,z};
}
const curb=w=>-4.233+(w-.332)*.440/82.527;
test('the seven assembled frontage first hits and common support query follow the local B23 ground',()=>{
  for(const [w,n,y] of [[4,-2,-.0355],[8,-2,-.0355],[12,-2,-.0418],[16,-2,-.0400],[20,-2,-.0349],[-1.33,8,-.0433],[-1.33,16,-.0442]]){
    const h=sample(w,n);
    assert.ok(Math.abs(h.y-y)<.00045,'surveyed walk at '+[w,n]+' returned '+h.y);
    assert.ok(Math.abs(bayReliefGround(h.x,h.z)-h.y)<.00001);
    assert.ok(h.all.every(x=>!x.object.parent.name.includes('elevation')&&!x.object.name.includes('coastal terrain')),'old relief beneath the cut');
  }
});
test('both detectable ramp surfaces meet a lowered curb and every recorded tree plot opens into soil',()=>{
  for(const [w,n] of [[-1.922,-1.383],[.099,-3.444]])assert.equal(sample(w,n).pigment,'cbb887');
  // Closest perpendicular to each inventory control on the municipal corner.
  for(const [w,n,dw,dn] of [[-3.223,-1.666,.970,.245],[.151,-4.245,-.066,.998]]){
    assert.ok(Math.abs(sample(w+dw*.025,n+dn*.025).y-sample(w-dw*.025,n-dn*.025).y)<.001);
  }
  for(const [w,n,width] of [[7.466,-3.027,1.2192],[22.155,-3.404,.9144],[30.773,-3.211,.9144],[38.332,-3.082,.9144]]){
    const left=sample(w-width/2+.012,n),right=sample(w+width/2-.012,n);
    // The static batch packs linear pigments into normalized bytes.
    assert.equal(left.pigment,'837c68');assert.equal(right.pigment,'837c68');
    const l=sample(w-width/2-.012,n),r=sample(w+width/2+.012,n);
    assert.ok(l.y-left.y>.001&&r.y-right.y>.001);
  }
});
test('the vehicle crossing meets the same asphalt grade and the retained Vallejo travel lane joins without a shelf',()=>{
  for(const [w,delta] of [[4,.15],[12,.015],[16,.025],[20,.035],[26,.16],[34,.17]]){
    const c=curb(w);
    assert.ok(Math.abs((sample(w,c+.10).y-sample(w,c-.15).y)/.06-delta)<.013,'curb rise at '+w);
    if(w>=12&&w<=20)assert.equal(sample(w,-2).pigment,'b3b0a4');
    // The previous streamed strip ended on this line above the old terrain.
    const oldStreetSide=-5.8011901072+.0087004974*w;
    assert.ok(Math.abs(sample(w,oldStreetSide-.01).y-sample(w,oldStreetSide+.01).y)<.00035,
      'old road shelf crosses the receiving lane at '+w);
    const inner=sample(w,c-7+.012),outer=sample(w,c-7-.012);
    assert.ok(Math.abs(inner.y-outer.y)<.00015,'asphalt seam at '+w);
    assert.ok(inner.all.every(h=>h.object.name!=='Surveyed neighborhood roofs, facades and streets'),'streamed asphalt overlaps the new lane');
    assert.equal(outer.all[0].object.name,'Surveyed neighborhood roofs, facades and streets');
  }
  for(const w of [12,16,20]){
    assert.equal(sample(w,1.40).pigment,'b3b0a4');
    assert.ok(Math.abs(sample(w,2.5).y+.0304)<.0003);
  }
});

test('the corner and crossing keep the v93 road class within the two tagged ABC paving receivers',()=>{
  function exposure(w,n){
    const hit=sample(w,n).all[0];
    assert.equal(hit.object.name,'City block 1,-1');
    const attr=hit.object.geometry.getAttribute('roadExposure');
    return [hit.face.a,hit.face.b,hit.face.c].map(i=>attr.getX(i));
  }
  for(const w of [4,12,16,20,26,34]){
    const previousEdge=-5.8011901072+.0087004974*w;
    assert.deepEqual(exposure(w,previousEdge-.10),[7,7,7]);
    assert.deepEqual(exposure(w,previousEdge+.10),[6,6,6]);
  }
  assert.deepEqual(exposure(-4,8),[6,6,6]);
});

test('the Vallejo pole response attaches to local paving, the clipped city terrain and its one streamed road tile',()=>{
  const illumination=createStreetIllumination(city.root,city.streetGlobes,city.waterMaterial,true,city.trafficHeadlamps);
  try {
    const materialSource=mesh=>{
      const library=THREE.ShaderLib[mesh.material.isMeshLambertMaterial?'lambert':'standard'];
      const shader={uniforms:{},vertexShader:library.vertexShader,fragmentShader:library.fragmentShader};
      mesh.material.onBeforeCompile(shader,{});
      return shader.fragmentShader;
    };
    const marked=[];
    city.root.traverse(mesh=>{
      const field=mesh.geometry?.getAttribute('roadExposure');
      if(field?.array.some(v=>v===6||v===7))marked.push(mesh);
    });
    assert.equal(marked.length,1);
    assert.equal(marked[0].name,'City block 1,-1');
    assert.match(materialSource(marked[0]),/if\(civilRoadCode<0\.\)/);
    const ground=city.relief.root.getObjectByName('city elevation');
    assert.match(materialSource(ground.getObjectByName('Survey-clipped coastal terrain')),/vallejoSpill/);
    const regularGround=ground.children.find(m=>m.name!=='Survey-clipped coastal terrain');
    assert.doesNotMatch(materialSource(regularGround),/vallejoSpill/);
    const local=context.children.filter(o=>o.isMesh&&o.material.customProgramCacheKey()==='urban-vallejo-v1');
    assert.equal(local.length,1);
    assert.match(materialSource(local[0]),/civilNight>\.12 && facadeUV\.x< -1\.5/);
    const other=context.children.find(o=>o.isMesh&&o.material!==local[0].material);
    assert.doesNotMatch(materialSource(other),/vallejoSpill/);
  }finally{illumination.dispose();}
});
