import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from 'three';
import {createSeaLion} from '../app/sea-lion.ts';
import {waterHeight} from '../app/water-surface.ts';

// The original eight independently painted spheres from landscapeStages.
// Negative control for the buried features in the original and D4 builds.
function original(){
  const group=new T.Group(),paints=new Map();
  function sphere(r,w,h,tint,x,y,z,sx=1,sy=1,sz=1){
    if(!paints.has(tint))paints.set(tint,new T.MeshStandardMaterial({color:tint,roughness:.86,metalness:.02}));
    const m=new T.Mesh(new T.SphereGeometry(r,w,h),paints.get(tint));
    m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.receiveShadow=true;group.add(m);return m;
  }
  sphere(.42,10,7,'#786148',0,.15,0,2.2,.75,.82);
  sphere(.3,9,6,'#786148',.7,.2,0,.9,.7,.8);
  sphere(.3,12,9,'#98704f',.94,.3,0);
  sphere(.04,5,4,'#345564',1.15,.27,0);
  for(const z of [-.17,.17])sphere(.025,5,4,'#345564',1.08,.37,z);
  for(const side of [-1,1])sphere(.2,7,5,'#786148',-.15,-.02,side*.4,1.5,.18,.55).rotation.y=side*.4;
  group.position.set(24,waterHeight(24,8,0)-.011,8);group.scale.setScalar(.073);group.rotation.y=-.35;
  group.updateMatrixWorld(true);return group;
}
function current(){
  const paint=new T.MeshStandardMaterial({color:'#786148',roughness:.86,metalness:.02});
  const {seaLion,sealFlippers}=createSeaLion(paint,'#345564');
  seaLion.updateMatrixWorld(true);
  assert.deepEqual(seaLion.children.slice(1),sealFlippers);
  return seaLion;
}
function geometryBytes(group){
  let n=0;
  for(const g of new Set(group.children.map(m=>m.geometry))){
    for(const a of [...Object.values(g.attributes),g.index])n+=a.array.byteLength;
  }
  return n;
}
const vector=(...p)=>new T.Vector3(...p);
const worldUnitsPerMetre=.06;
function pose(group,time,tide){
  const phase=time*.14,x=24+Math.sin(phase)*1.1,z=8+Math.cos(phase)*3;
  group.position.set(x,waterHeight(x,z,time,tide)-.011,z);
  group.rotation.set(Math.sin(time*2)*.06,Math.atan2(Math.sin(phase)*3,Math.cos(phase)*1.1),Math.sin(time*2)*.025);
  group.children.slice(-2).forEach((m,i)=>{m.rotation.x=Math.sin(time*2.5+i*Math.PI)*.38;});
  group.updateMatrixWorld(true);
}
function unpack(batch){
  // Reconstruct the six independent geometries to compare against Three's
  // packed bounding spheres, draw lists, matrices and ray-hit addresses.
  return Array.from({length:batch.instanceCount},(_,i)=>{
    const r=batch.getGeometryRangeAt(batch.getGeometryIdAt(i));
    const g=new T.BufferGeometry(),src=batch.geometry;
    for(const [name,a] of Object.entries(src.attributes)){
      const array=a.array.slice(r.vertexStart*a.itemSize,(r.vertexStart+r.vertexCount)*a.itemSize);
      g.setAttribute(name,new T.BufferAttribute(array,a.itemSize,a.normalized));
    }
    g.setIndex([...src.index.array.slice(r.start,r.start+r.count)].map(v=>v-r.vertexStart));
    const m=new T.Mesh(g,batch.material);
    batch.getMatrixAt(i,m.matrix);
    m.matrixAutoUpdate=false;
    return m;
  });
}
function address(group,from,to){
  const start=vector(...from).applyMatrix4(group.matrixWorld);
  const dir=vector(...to).applyMatrix4(group.matrixWorld).sub(start).normalize();
  const hit=new T.Raycaster(start,dir).intersectObject(group,true)[0];
  assert.ok(hit);
  return hit.batchId??group.children.indexOf(hit.object);
}

test('the six-part coat and two shoulder paddles stay inside the draw and size budgets',t=>{
  const base=original(),group=current(),[batch,left,right]=group.children;
  assert.equal(group.children.length,3);assert.ok(batch.isBatchedMesh);
  assert.equal(batch.instanceCount,6);assert.equal(batch.getGeometryIdAt(4),batch.getGeometryIdAt(5));
  assert.equal(batch.sortObjects,false);assert.ok(batch.perObjectFrustumCulled&&batch.frustumCulled);
  assert.ok(group.matrixWorld.equals(base.matrixWorld));
  assert.notEqual(left,right);assert.equal(left.geometry,right.geometry);
  assert.ok(group.children.every(m=>m.receiveShadow&&!m.castShadow&&m.material.vertexColors));
  assert.equal(batch.material.color.getHex(),0xffffff);
  const parts=[...unpack(batch),left,right],box=new T.Box3(),point=vector();
  let triangles=0;
  for(const part of parts){
    const g=part.geometry,{position,normal,color}=g.attributes;
    assert.equal(color.normalized,true);assert.equal(color.count,position.count);
    assert.equal(normal.count,position.count);assert.ok(g.index.count%3===0);
    for(const key of ['roughness','metalness','side','transparent','opacity','depthWrite'])assert.equal(part.material[key],base.children[0].material[key]);
    for(let i=0;i<position.count;i++){
      point.fromBufferAttribute(normal,i);assert.ok(Math.abs(point.length()-1)<1e-5);
      point.fromBufferAttribute(position,i).applyMatrix4(part.matrix);
      assert.ok(point.toArray().every(Number.isFinite));box.expandByPoint(point);
    }
    for(const i of g.index.array)assert.ok(i<position.count);
    triangles+=g.index.count/3;
  }
  const metres=box.getSize(vector()).multiplyScalar(group.scale.x/worldUnitsPerMetre);
  // NOAA describes a roughly six-foot adult female. This horizontal range
  // includes her trailing hind flippers and is an art guard, not a field survey.
  assert.ok(metres.x>1.75&&metres.x<2.03);
  assert.ok(metres.y>.52&&metres.y<.78&&metres.z>.8&&metres.z<1.17);
  for(const [a,b,offset] of [[0,1,72],[1,2,48]])for(const attr of ['position','normal','color']){
    const u=parts[a].geometry.attributes[attr],v=parts[b].geometry.attributes[attr];
    assert.deepEqual(u.array.slice(offset*3,(offset+12)*3),v.array.slice(0,36),'continuous '+attr);
  }
  const tables=[batch._matricesTexture,batch._indirectTexture].reduce((sum,tex)=>sum+tex.image.data.byteLength,0)
    +(batch._colorsTexture?.image.data.byteLength??0)+batch._multiDrawStarts.byteLength+batch._multiDrawCounts.byteLength;
  const retainedBytes=geometryBytes(group)+tables;
  assert.ok(retainedBytes<28*1024);assert.ok(triangles<=1500);
  t.diagnostic(JSON.stringify({metres,triangles,retainedBytes,tables}));
  batch.dispose();
});

test('nose and both eyes are the first surface from the appropriate side, above and ahead',()=>{
  const group=current(),base=original();
  assert.equal(address(base,[1.5,.27,0],[1.15,.27,0]),2,'old nose was buried');
  assert.equal(address(group,[1,.413,0],[.694,.413,0]),3);
  for(const side of [-1,1]){
    const id=side<0?4:5;
    assert.equal(address(base,[1.08,.37,side],[1.08,.37,side*.17]),2,'old eye was buried');
    for(const eye of [[.54,.4,side],[.54,1,side*.16],[1,.45,side*.34]]){
      assert.equal(address(group,eye,[.54,.4,side*.098]),id);
    }
    assert.equal(address(group,[.694,.413,side],[.694,.413,0]),3);
  }
});

test('shoulder strokes recover together, enter the sea and stay attached across the tide and route',t=>{
  const group=current(),base=original(),[batch,left,right]=group.children;
  const parts=unpack(batch),point=vector();
  let submerged=0,raised=0,samples=0,lowestEye=Infinity,lowestNose=Infinity;
  const period=2*Math.PI/2.5;
  for(const tide of [-.035,0,.035])for(const start of [0,11,25,39]){
    for(let step=0;step<32;step++){
      const seconds=start+period*step/32;
      pose(group,seconds,tide);pose(base,seconds,tide);
      assert.ok(group.matrixWorld.equals(base.matrixWorld));
      const clearance=p=>p.y-waterHeight(p.x,p.z,seconds,tide);
      assert.ok(Math.abs(clearance(group.position)+.011)<1e-10);
      assert.ok(Math.abs(left.rotation.x+right.rotation.x)<1e-12);
      for(const [i,m] of parts.entries()){
        let lo=Infinity,hi=-Infinity;
        const attr=m.geometry.attributes.position;
        for(let j=0;j<attr.count;j++){
          const h=clearance(point.fromBufferAttribute(attr,j).applyMatrix4(m.matrix).applyMatrix4(group.matrixWorld));
          lo=Math.min(lo,h);hi=Math.max(hi,h);
        }
        if(i===0)assert.ok(lo<-.011&&hi>.005,'torso crosses the actual sea surface');
        if(i===3)lowestNose=Math.min(lowestNose,lo);
        if(i>=4)lowestEye=Math.min(lowestEye,lo);
      }
      for(const [j,fin] of [left,right].entries()){
        const tip=clearance(point.set(-.383,-.022,0).applyMatrix4(fin.matrixWorld));
        if(tip<-.003)submerged++;if(tip>.003)raised++;
        // The stroke rotates about an embedded shoulder, never the middle of the blade.
        const anchor=fin.position.clone(),side=j===0?-1:1;
        const from=anchor.clone();from.z=side*.5;
        const ray=new T.Raycaster(from,vector(0,0,-side));
        parts[0].matrixWorld.copy(parts[0].matrix);
        const socket=ray.intersectObject(parts[0])[0];
        assert.ok(socket&&Math.abs(socket.point.z)>Math.abs(anchor.z));
        assert.ok(Math.abs(anchor.z)>.10&&anchor.x>.10);
        samples++;
      }
    }
  }
  assert.ok(lowestNose>.013&&lowestEye>.012);
  assert.ok(raised>samples*.15&&submerged>samples*.3);
  t.diagnostic(JSON.stringify({samples,raised,submerged,lowestEye,lowestNose}));
});

test('the moving coat still culls each part and matches the unpacked ray hits at the view edge',t=>{
  const group=current(),[batch]=group.children,refs=unpack(batch);
  let checks=0,partial=0,offscreen=0,all=0,hits=0,maxDistanceError=0;
  for(const [seconds,tide] of [[0,0],[.7,.035],[5,-.035],[11,.01],[25,0],[39,-.0125]]){
    pose(group,seconds,tide);
    for(const m of refs)m.matrixWorld.multiplyMatrices(group.matrixWorld,m.matrix);
    for(let i=0;i<24;i++){
      const angle=i*Math.PI/12;
      const origin=vector(Math.cos(angle),.25,Math.sin(angle)).add(group.position);
      const focus=vector(0,.15,0).applyMatrix4(group.matrixWorld);
      const ray=new T.Raycaster(origin,focus.clone().sub(origin).normalize());
      const a=ray.intersectObjects(refs,false),b=ray.intersectObject(batch,false);
      assert.ok(a.length&&a.length===b.length);
      for(const [j,h] of a.entries()){
        assert.equal(refs.indexOf(h.object),b[j].batchId);
        maxDistanceError=Math.max(maxDistanceError,Math.abs(h.distance-b[j].distance));hits++;
      }
      for(const shift of [-.25,-.09,-.025,0,.03,.1,.25]){
        const cam=new T.OrthographicCamera(-.045+shift,.045+shift,.12,-.12,.01,4);
        cam.position.copy(origin);cam.lookAt(group.position);cam.updateMatrixWorld();
        const f=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
        const expected=refs.flatMap((m,k)=>f.intersectsObject(m)?[k]:[]);
        let actual=[];
        if(f.intersectsObject(batch)){
          batch.onBeforeRender(null,null,cam,batch.geometry,batch.material);
          actual=Array.from(batch._indirectTexture.image.data.subarray(0,batch._multiDrawCount));
        }
        assert.deepEqual(actual,expected);
        if(!actual.length)offscreen++;
        else if(actual.length===refs.length)all++;
        else partial++;
        checks++;
      }
    }
  }
  assert.ok(all&&partial&&offscreen&&hits&&maxDistanceError<1e-7);
  t.diagnostic(JSON.stringify({checks,partial,offscreen,all,hits,maxDistanceError}));
  batch.dispose();
});
