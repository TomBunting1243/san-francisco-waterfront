import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import mapped from '../public/data/urban-context.json' with {type:'json'};
import {createUrbanContext} from '../app/urban-context.ts';
import {bayReliefGround,bayReliefPosition} from '../app/bay-relief.ts';
import {approachLengths,approachPose} from '../app/approach-road.ts';

function above(group,x,z) {
  const camera=new THREE.PerspectiveCamera(35,1,.1,52);
  camera.position.set(x,24,z);camera.up.set(0,0,-1);camera.lookAt(x,0,z);camera.updateMatrixWorld();
  group.update(camera);
  group.updateMatrixWorld();
  return new THREE.Raycaster(new THREE.Vector3(x,30,z),new THREE.Vector3(0,-1,0)).intersectObjects(group.children,true)[0];
}

test('Mission Bay roofs preserve tagged heights and the stepped wings across McCovey Cove',()=>{
  const group=createUrbanContext();
  for(const name of ['Chase Center','Visa']){
    const [x,z,meters]=mapped.landmarks[name],hit=above(group,x,z);
    assert.ok(hit);
    assert.ok(Math.abs(hit.point.y-bayReliefGround(x,z)-meters*.06)<.14,name);
    assert.ok(hit.face.normal.y>.999);
  }
  const high=above(group,-119,-62),low=above(group,-119,-60);
  assert.ok(Math.abs(high.point.y-bayReliefGround(-119,-62)-73*.06)<.14);
  assert.ok(high.point.y-low.point.y>3);
  assert.equal(above(group,...bayReliefPosition(-122.3915,37.7757)),undefined);
  assert.equal(above(group,0,0),undefined);
});

test('both motorway carriageways continue at approach grade into the US-101 interchange',()=>{
  const group=createUrbanContext();
  for(const [i,key] of ['west','east'].entries()){
    const path=mapped.joins[key],existing=approachPose(i===1,approachLengths[i],0);
    const [ax,az]=path[0],[bx,bz]=path[1],len=Math.hypot(bx-ax,bz-az);
    const x=ax+(bx-ax)*.08/len,z=az+(bz-az)*.08/len;
    const hit=above(group,x,z);
    assert.ok(hit);
    assert.ok(Math.abs(hit.point.y-existing.y-.01375)<.025);
    assert.ok(hit.point.y-bayReliefGround(x,z)>.6);
    const [cx,cz]=path.at(-1),[px,pz]=path.at(-2);
    // Sample the surveyed section arriving at its next real road junction.
    assert.ok(above(group,cx*.93+px*.07,cz*.93+pz*.07).point.y-bayReliefGround(cx,cz)>.4);
  }
});

test('the downtown-facing waterfront orbit uses bounded, frustum-built spatial batches and indexed geometry',()=>{
  const group=createUrbanContext(),camera=new THREE.PerspectiveCamera(20,1.6,.35,1800);
  assert.ok(mapped.counts.survey>48000&&mapped.counts.osmParts>380);
  assert.equal(group.children.length,0);
  camera.position.set(49,10.9,16.9);camera.lookAt(0,2.4,0);camera.setFocalLength(40);camera.updateMatrixWorld();
  group.update(camera);
  const cells=group.children.slice();
  assert.ok(cells.length>10&&cells.length<55);
  assert.equal(new Set(cells.map(cell=>cell.material)).size,1);
  assert.ok(cells.reduce((sum,c)=>sum+c.geometry.index.count/3,0)<270000);
  for(const cell of cells){
    assert.ok(cell.geometry.boundingSphere.radius>0&&Number.isFinite(cell.geometry.boundingSphere.radius));
    assert.equal(cell.geometry.getAttribute('uv').count,cell.geometry.getAttribute('position').count);
  }
});


test('the neighborhood LOD reuses tiles when a camera returns and honors a transformed root on the first frame',()=>{
  const group=createUrbanContext(),camera=new THREE.PerspectiveCamera(35,1,.1,52);
  group.position.set(3,.4,-2);group.updateMatrixWorld();
  const look=(x,z)=>{
    camera.position.set(x+3,24,z-2);camera.up.set(0,0,-1);camera.lookAt(x+3,.4,z-2);camera.updateMatrixWorld();
    group.update(camera);
  };
  look(-119,-62);
  const first=group.children.slice();assert.ok(first.length);
  assert.ok(first.every(m=>m.matrixWorld.equals(group.matrixWorld)));
  look(-119,-62);assert.deepEqual(group.children,first);
  look(60,-80);const second=group.children.slice();assert.ok(second.length>first.length);
  look(-119,-62);assert.deepEqual(group.children,second);
});

test('a streamed orbit yields mid-tile and eventually matches the completed survey',()=>{
  const streamed=createUrbanContext(),complete=createUrbanContext();
  const camera=new THREE.PerspectiveCamera(43,1.2,.1,62);
  camera.position.set(-119,24,-62);camera.up.set(0,0,-1);
  camera.lookAt(-119,0,-62);camera.updateMatrixWorld();
  complete.update(camera);
  assert.ok(complete.children.length>1);
  assert.equal(streamed.prepareOrbitView(camera,0),false);
  assert.ok(streamed.children.length<complete.children.length);
  for(let i=0;!streamed.prepareOrbitView(camera,1);i++)assert.ok(i<1000);
  const sizes=root=>root.children.map(mesh=>mesh.geometry.index.count).sort((a,b)=>a-b);
  assert.deepEqual(sizes(streamed),sizes(complete));
  assert.ok(streamed.prepareOrbitView(camera,0));
});

test('boarding slices reuse the same urban tiles without renderer updates draining the queue',()=>{
  const orbit=createUrbanContext(),ride=createUrbanContext();
  const camera=new THREE.PerspectiveCamera(43,1.2,.1,62);
  function view(x,z){
    camera.position.set(x,22,z);camera.up.set(0,0,-1);camera.lookAt(x,0,z);camera.updateMatrixWorld();
  }
  const ids=g=>g.children.map(m=>m.geometry.boundingSphere.center.toArray().join(',')).sort();
  view(-119,-62);orbit.update(camera);
  assert.ok(orbit.children.length>1);
  assert.equal(ride.prepareRideView(camera,0),false);
  const partial=ride.children.length;
  for(let i=0;i<3;i++)ride.update(camera);
  assert.equal(ride.children.length,partial,'the automatic LOD cannot finish a pending boarding bake');
  for(let i=0;!ride.prepareRideView(camera,.5);i++)assert.ok(i<500);
  assert.deepEqual(ids(ride),ids(orbit));
  const same=ride.children.slice();assert.ok(ride.prepareRideView(camera,0));ride.update(camera);
  assert.deepEqual(ride.children,same);
  view(62,-86);orbit.update(camera);
  for(let i=0;ride.children.length<orbit.children.length;i++){ride.update(camera);assert.ok(i<500);}
  assert.deepEqual(ids(ride),ids(orbit));
});

test('switching or cancelling a partial boarding bake drops stale work and restores the synchronous waterfront',()=>{
  const ride=createUrbanContext(),waterfront=createUrbanContext(),camera=new THREE.PerspectiveCamera(30,1,.1,45);
  function view(x,z){camera.position.set(x,18,z);camera.up.set(0,0,-1);camera.lookAt(x,0,z);camera.updateMatrixWorld();}
  view(-119,-62);assert.equal(ride.prepareRideView(camera,0),false);
  view(60,-80);waterfront.update(camera);
  assert.ok(ride.prepareRideView(camera,Infinity));
  const bounds=g=>g.children.map(c=>c.geometry.boundingSphere.center.toArray().join(',')).sort();
  assert.deepEqual(bounds(ride),bounds(waterfront));
  view(-119,-62);assert.equal(ride.prepareRideView(camera,0),false);ride.endRideView();
  ride.update(camera);waterfront.update(camera);assert.deepEqual(bounds(ride),bounds(waterfront));
});

test('boarding batches preserve Three’s full-precision indexed facade, roof and road shading',()=>{
  const group=createUrbanContext(),camera=new THREE.PerspectiveCamera(35,1,.1,52);
  camera.position.set(-119,24,-62);camera.up.set(0,0,-1);camera.lookAt(-119,0,-62);camera.updateMatrixWorld();
  assert.ok(group.prepareRideView(camera,Infinity));
  assert.ok(group.children.length>=2);
  for(const mesh of group.children){
    const geometry=mesh.geometry,normal=geometry.getAttribute('normal');
    geometry.deleteAttribute('normal');
    geometry.computeVertexNormals();
    assert.deepEqual(normal.array,geometry.getAttribute('normal').array);
  }
});

test('a completed background slice cannot report a different camera skyline ready',()=>{
  const streamed=createUrbanContext(),reference=createUrbanContext();
  const camera=new THREE.PerspectiveCamera(35,1,.1,52);
  camera.up.set(0,0,-1);
  const look=(x,z)=>{
    camera.position.set(x,24,z);camera.lookAt(x,0,z);camera.updateMatrixWorld();
  };
  look(-119,-62);
  assert.equal(streamed.prepareOrbitView(camera,Infinity),true);
  const previous=streamed.children.length;
  look(60,-80);
  assert.equal(streamed.prepareOrbitView(camera,0),false);
  assert.equal(streamed.prepareOrbitView(camera,Infinity),true);
  reference.update(camera);
  const fresh=streamed.children.slice(previous);
  assert.equal(fresh.length,reference.children.length);
  assert.ok(fresh.length>0);
  for(const [i,tile] of fresh.entries()){
    assert.deepEqual(tile.geometry.index.array,reference.children[i].geometry.index.array);
    assert.deepEqual(tile.geometry.attributes.position.array,reference.children[i].geometry.attributes.position.array);
  }
});

test('the municipal approach to Coit follows the ridge and carries only a road-surface night treatment',()=>{
  const group=createUrbanContext(),cam=new THREE.PerspectiveCamera(30,1.5,.35,1800);
  cam.position.set(77,15,-18);cam.lookAt(77,4,-24);cam.updateMatrixWorld();group.update(cam);group.updateMatrixWorld(true);
  const corners=[[76.862152,-22.454052],[77.481178,-24.085947],[76.684517,-22.545948]];
  const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
  for(const [a,b] of [[.3,.3],[.06,.47],[.47,.47],[.12,.75]]){
    const x=a*corners[0][0]+b*corners[1][0]+(1-a-b)*corners[2][0];
    const z=a*corners[0][1]+b*corners[1][1]+(1-a-b)*corners[2][1];
    ray.ray.origin.set(x,22,z);
    const hits=ray.intersectObject(group,true);
    const path=hits.find(h=>h.uv?.x===-1);
    assert.ok(path);assert.ok(path.point.y>bayReliefGround(x,z)+.003);
    if(b===.75){
      const street=hits.find(h=>h.uv?.x< -1.5);
      assert.ok(street);assert.ok(street.point.y>path.point.y+.010);
    }
  }
  const shader={uniforms:{},vertexShader:THREE.ShaderLib.lambert.vertexShader,fragmentShader:THREE.ShaderLib.lambert.fragmentShader};
  group.children[0].material.onBeforeCompile(shader,{});
  group.setNight(1);assert.equal(shader.uniforms.civilNight.value,1);
  group.setNight(0);assert.equal(shader.uniforms.civilNight.value,0);
  assert.match(shader.fragmentShader,/if\(facadeUV.x< -1.5\)/);
});

test('municipal rooms share the measured daytime aperture, clock occupancy and subpixel filter',()=>{
  const group=createUrbanContext(),cam=new THREE.PerspectiveCamera(40,1.6,.013,1800);
  cam.position.set(-12.15,4.39,168.33);cam.lookAt(-12.76,4.39,165.80);cam.updateMatrixWorld();
  assert.ok(group.prepareRideView(cam,Infinity));
  const shader={uniforms:{},vertexShader:THREE.ShaderLib.lambert.vertexShader,fragmentShader:THREE.ShaderLib.lambert.fragmentShader};
  group.children[0].material.onBeforeCompile(shader,{});
  assert.match(shader.fragmentShader,/surveyRoomLight\(cell,fw,coverage,surveyWallSeed,surveyRoomShare\)/);
  assert.match(shader.fragmentShader,/if\(facadeUV.x>=0.0\)/);
  group.setNight(1,.17);assert.equal(shader.uniforms.surveyRoomShare.value,.17);
  group.setNight(0,0);assert.equal(shader.uniforms.surveyRoomShare.value,0);
});

test('large streamed tiles trim indices outside a passenger view and recover their full raycast range',()=>{
  const city=createUrbanContext(),cam=new THREE.PerspectiveCamera(52,1.7,.012,1800);
  // First look toward downtown, then turn the passenger's head toward shore.
  cam.position.set(2.222987,.186,-3.602675);
  for(const target of [[-25,2,-26],[24,4,6],[3.579357,.186,-5.205879]]){
    cam.lookAt(...target);cam.updateMatrixWorld();city.prepareRideView(cam,Infinity);
  }
  city.updateMatrixWorld(true);
  const frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  const vertex=new THREE.Vector3(),triangle=new THREE.Triangle(),box=new THREE.Box3();
  let skipped=0;
  for(const mesh of city.children){
    const g=mesh.geometry;if(!frustum.intersectsObject(mesh))continue;
    mesh.onBeforeRender(null,null,cam,g,mesh.material,null);
    const {start,count}=g.drawRange;
    for(let i=0;i<g.index.count;i+=3){
      if(i>=start&&i<start+count)continue;
      const points=[triangle.a,triangle.b,triangle.c];
      for(let k=0;k<3;k++)points[k].copy(vertex.fromBufferAttribute(g.attributes.position,g.index.getX(i+k))).applyMatrix4(mesh.matrixWorld);
      assert.equal(frustum.intersectsBox(box.setFromPoints(points)),false);
      skipped++;
    }
    mesh.onAfterRender(null,null,cam,g,mesh.material,null);
    assert.deepEqual(g.drawRange,{start:0,count:Infinity});
  }
  assert.ok(skipped>4096,'substantial geometry outside the view: '+skipped);
});

test('Jefferson asphalt ends at the City curb and follows the Powell return',()=>{
  const group=createUrbanContext();
  above(group,129,-28);
  const roadAt=(x,z)=>new THREE.Raycaster(new THREE.Vector3(x,2,z),new THREE.Vector3(0,-1,0))
    .intersectObjects(group.children,true).find(hit=>hit.uv?.x===-3&&Math.abs(hit.point.y-.2132616)<.00001);
  // Each point lies in the removed portion of a distinct draped asphalt triangle.
  const sidewalk=[
    [127.1759858,-26.2980166],[127.1814144,-26.1654397],[127.1281159,-26.2296194],
    [128.0095369,-26.9878083],[127.3745610,-26.4646606],[129.2628585,-28.1604145],
    [128.6323594,-27.6474482],[129.8306932,-28.6359412],[129.7593169,-28.6061730],
  ];
  for(const [x,z] of sidewalk)assert.ok(!roadAt(x,z),`asphalt over sidewalk at ${x}, ${z}`);
  // Check both sides of the straight curb and the curved return, 5 cm from the surveyed line.
  for(const [[x,z],[dx,dz]] of [
    [[129.26326,-28.28443],[.686,.728]],
    [[129.8192387,-28.7518109],[.104,.995]],
  ]){
    assert.ok(roadAt(x-.003*dx,z-.003*dz));
    assert.ok(!roadAt(x+.003*dx,z+.003*dz));
  }
});
