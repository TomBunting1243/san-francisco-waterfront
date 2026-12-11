import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createLandscape,createStreetIllumination} from '../app/landscape.ts';
import {pavingPigment,promenadeGlaze} from '../app/promenade-pavement.ts';
import {ferryTreeWalkHeight} from '../app/ferry-tree-walks.ts';
import {readWalkGround,startWalk} from '../app/waterfront-walk.ts';
import {driverPose} from '../app/driver-rides.ts';
import {createRideInteriors,placePassenger} from '../app/ride-interior.ts';
import {waterfrontShotPose} from '../app/waterfront-shot.ts';

const world=createLandscape();
const walks=world.architectureChunks.filter(m=>m.geometry.hasAttribute('walkPanel'));
const material=walks[0].material;
function compile(mat){
  const {vertexShader,fragmentShader}=T.ShaderLib.standard;
  const shader={vertexShader,fragmentShader,uniforms:{}};
  mat.onBeforeCompile(shader,{});
  return shader;
}

test('only concrete receives the local glaze in the assembled street and cab shader',()=>{
  const lights=createStreetIllumination(world.root,world.streetGlobes,world.waterMaterial,true,world.trafficHeadlamps);
  try{
    for(const m of world.architectureChunks){
      assert.equal(m.material===material,m.geometry.hasAttribute('walkPanel'));
      assert.equal(m.material.customProgramCacheKey().includes('promenade-glaze'),m.material===material);
    }
    const {vertexShader,fragmentShader:f,uniforms}=compile(material);
    assert.equal(f.split(promenadeGlaze).length,2);
    assert.ok(f.includes('field.r*lampZ')&&uniforms.cabLampPosition);
    assert.ok(vertexShader.includes('harborPosition=(modelMatrix*harborWorld).xyz'));
    assert.ok(f.indexOf(promenadeGlaze)>f.indexOf('float sunlit=')&&f.indexOf(promenadeGlaze)<f.indexOf('float damp='));
    assert.match(promenadeGlaze,/if\(panelCoord.x<1024\. && cover>0\.\)/);
    assert.match(promenadeGlaze,/textureGrad\(pigmentSheet,stroke,strokeDx,strokeDy\)/);
    assert.ok(promenadeGlaze.indexOf('dFdx(stroke)')<promenadeGlaze.indexOf('if('));
    assert.ok(promenadeGlaze.includes(`1.-smoothstep(${pavingPigment.distance},distance(cameraPosition,harborPosition))`));
    assert.match(promenadeGlaze,/\(1\.-nightInk\)/);
    assert.doesNotMatch(promenadeGlaze,/gl_FragCoord|gl_FragDepth|discard|\btime\b|viewMatrix|gl_FragColor\.a/);
    const ordinary=world.architectureChunks.find(m=>!m.geometry.hasAttribute('walkPanel')&&m.geometry.hasAttribute('roadExposure'));
    assert.ok(!compile(ordinary.material).fragmentShader.includes(promenadeGlaze));
    assert.equal(uniforms.pigmentSheet.value,compile(ordinary.material).uniforms.pigmentSheet.value);
  }finally{lights.dispose();}
});

test('all 192 frames of both opening arcs stay outside the paving wash in both crops',()=>{
  const eye=new T.Vector3(),nearest=new T.Vector3(),triangle=new T.Triangle();
  const cutoff=pavingPigment.distance[1];
  for(const shot of ['bridge-to-city','city-to-bridge'])for(const [w,h] of [[1280,720],[720,1280]]){
    for(let frame=0;frame<192;frame++){
      eye.fromArray(waterfrontShotPose(shot,frame/191,w,h).eye);
      for(const {geometry:g} of walks){
        if(g.boundingBox.distanceToPoint(eye)>=cutoff)continue;
        for(let i=0;i<g.index.count;i+=3){
          const a=g.index.getX(i);
          if(g.attributes.walkPanel.getX(a)>=1024)continue;
          triangle.setFromAttributeAndIndices(g.attributes.position,a,g.index.getX(i+1),g.index.getX(i+2));
          const distance=triangle.closestPointToPoint(eye,nearest).distanceTo(eye);
          assert.ok(distance>=cutoff,`${shot} ${w} frame ${frame} at ${distance}`);
        }
      }
    }
  }
});

test('the actual mipmapped pigment sheet balances warm and cool strokes without lifting the mean',()=>{
  const sheet=compile(material).uniforms.pigmentSheet.value;
  assert.ok(sheet.generateMipmaps&&sheet.minFilter===T.LinearMipmapLinearFilter);
  assert.equal(sheet.wrapS,T.RepeatWrapping);assert.equal(sheet.wrapT,T.RepeatWrapping);
  const {data}=sheet.image,{wash,rim,mean}=pavingPigment;
  const sums=[0,0,0];let cool=0,warm=0;
  for(let i=0;i<data.length;i+=4){
    const delta=wash.map((k,c)=>k*(data[i]/255-mean[0])-rim[c]*(data[i+1]/255-mean[1]));
    delta.forEach((v,c)=>{sums[c]+=v;assert.ok(Math.abs(v)<.2);});
    const light=.2126*delta[0]+.7152*delta[1]+.0722*delta[2];
    assert.ok(Math.abs(light)<.06);
    if(delta[2]-delta[0]>.08)cool++;
    if(delta[0]-delta[2]>.08)warm++;
  }
  assert.ok(cool>data.length/40&&warm>data.length/40);
  for(const total of sums)assert.ok(Math.abs(total*4/data.length)<.0001);
});

test('the graded Ferry walks stay unscored after batching and the passenger windows see nearby paving',async()=>{
  const bands=new Set();
  for(const {geometry:g} of walks){
    const uv=g.attributes.walkPanel,band=i=>uv.getX(i)<-1024?'Ferry':uv.getX(i)<1024?'scored':uv.getX(i)<7680?'warning':'Spear';
    for(let i=0;i<g.index.count;i+=3){
      const a=g.index.getX(i),b=g.index.getX(i+1),c=g.index.getX(i+2);
      const kind=band(a);bands.add(kind);
      assert.equal(band(b),kind);assert.equal(band(c),kind);
      if(kind==='Ferry')for(const j of [a,b,c]){
        assert.equal(uv.getY(j),g.attributes.position.getY(j));
        assert.equal(g.attributes.roadExposure?.getX(j)??0,0);
      }
    }
  }
  assert.deepEqual(bands,new Set(['Ferry','scored','warning','Spear']));
  const start=startWalk(await readWalkGround());
  for(const [x,z] of [[start.x,start.z],[2.5,-1.84]]){
    const ray=new T.Raycaster(new T.Vector3(x,.15,z),new T.Vector3(0,-1,0),0,.14);
    const hit=ray.intersectObjects(walks,false)[0];
    assert.ok(hit.object.geometry.attributes.walkPanel.getX(hit.face.a)<-1024);
    assert.ok(Math.abs(hit.point.y-ferryTreeWalkHeight(x,z))<1e-6);
  }
  // Closed doors. Pixel centres in a 1280 x 720, 52 degree vertical view.
  const interiors=createRideInteriors();
  try{
    for(const [mode,t,yaw,pitch,zoom,x,y] of [
      ['streetcar',18,-1.49,-.09,2,808,344],['bridge',401,-1.48,-.14,1.5,536,280],
    ]){
      const camera=new T.PerspectiveCamera(52,1280/720,.013,1800),{eye,look}=driverPose(mode,t);
      const cab=mode==='streetcar'?'tram':'sedan';
      camera.position.set(eye.x,eye.y,eye.z);camera.lookAt(look.x,look.y,look.z);
      interiors.show(cab);interiors.root.position.copy(camera.position);interiors.root.quaternion.copy(camera.quaternion);
      interiors.root.updateMatrixWorld(true);
      placePassenger(camera,cab);camera.rotateY(yaw);camera.rotateX(pitch);camera.zoom=zoom;
      camera.updateProjectionMatrix();camera.updateMatrixWorld();
      const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2((x+.5)/640-1,1-(y+.5)/360),camera);
      ray.near=camera.near/ray.ray.direction.dot(camera.getWorldDirection(new T.Vector3()));ray.far=pavingPigment.distance[1];
      const first=ray.intersectObjects([...interiors.root.children.filter(o=>o.visible),...world.architectureChunks],true)[0];
      assert.equal(first?.object.material,material,mode);
      assert.ok(first.object.geometry.attributes.walkPanel.getX(first.face.a)<-1024);
    }
  }finally{interiors.dispose();}
});
