import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import fontData from '../app/harbor-font.json' with {type:'json'};
import {ferryHall} from '../app/ferry-architecture.ts';
import {ferryPigment,ferryMasonryWash} from '../app/ferry-masonry.ts';
import {createLandscape,createStreetIllumination} from '../app/landscape.ts';
import {waterfrontShotPose} from '../app/waterfront-shot.ts';

const world=createLandscape(),blocks=world.architectureChunks;
const marked=blocks.filter(m=>m.geometry.hasAttribute('ferryStone'));
const compile=mat=>{
  const {vertexShader,fragmentShader}=T.ShaderLib.standard;
  const shader={vertexShader,fragmentShader,uniforms:{}};
  mat.onBeforeCompile(shader,{});
  return shader;
};

test('west arcade stone and lighter trim retain their exact triangle boundaries after baking',()=>{
  const {root}=ferryHall(new FontLoader().parse(fontData),true);
  const west=root.getObjectByName('Embarcadero arcade and portico');
  const expected=new Map(),got=new Map();
  const receivers=new Set();
  west.traverse(o=>{if(o.isMesh)receivers.add(o);});
  root.traverse(o=>{
    if(!o.isMesh)return;
    const color=o.material.color.getHexString();
    const weight=receivers.has(o)?({cbc6b7:255,dfd8c8:184}[color]??0):0;
    assert.equal(o.userData.ferryStone??0,weight,o.name);
    if(!weight)return;
    assert.ok(o.userData.uplight&&!o.userData.signLight&&!o.geometry.hasAttribute('signLight'));
    const triangles=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
    expected.set(weight,(expected.get(weight)??0)+triangles);
  });
  assert.equal(root.getObjectByName('Portico engaged column').userData.ferryStone,184);
  for(const name of ['Portico landing','Breezeway paving','Recessed arcade paving','Recessed west glazing and shop interiors','Ferry hall joined roof and portico']){
    assert.equal(root.getObjectByName(name).userData.ferryStone,undefined,name);
  }
  assert.equal(marked.length,2);
  for(const {geometry:g} of marked){
    const w=g.attributes.ferryStone,indices=g.index.array;
    assert.ok(w.normalized&&w.array instanceof Uint8Array&&w.count===g.attributes.position.count);
    assert.ok(g.hasAttribute('signLight')&&!g.hasAttribute('walkPanel'));
    assert.ok(w.array.includes(0));
    for(let i=0;i<indices.length;i+=3){
      const weight=w.array[indices[i]];
      assert.equal(w.array[indices[i+1]],weight);
      assert.equal(w.array[indices[i+2]],weight);
      if(weight)got.set(weight,(got.get(weight)??0)+1);
    }
  }
  assert.deepEqual(got,expected);
});

test('only marked blocks use the stone program and retain elevation, shared paper, lamps and night uplight',()=>{
  const light=createStreetIllumination(world.root,world.streetGlobes,world.waterMaterial,true,world.trafficHeadlamps);
  try{
    const mat=marked[0].material;
    for(const m of blocks){
      const tagged=m.geometry.hasAttribute('ferryStone');
      assert.equal(m.material===mat,tagged);
      assert.equal(m.material.customProgramCacheKey().includes('ferry-masonry'),tagged);
    }
    const {vertexShader:v,fragmentShader:f,uniforms}=compile(mat);
    assert.ok(v.includes('stoneWeight=ferryStone;')&&v.includes('nightSignLight=signLight;'));
    assert.ok(v.includes('harborPosition=(modelMatrix*harborWorld).xyz'));
    assert.equal(f.split(ferryMasonryWash).length,2);
    assert.ok(f.includes('field.r*lampZ')&&uniforms.cabLampPosition&&f.includes('clamp(harborPosition.y/13.'));
    assert.ok(f.indexOf(ferryMasonryWash)>f.indexOf('float damp='));
    assert.ok(f.indexOf(ferryMasonryWash)<f.indexOf('gl_FragColor.rgb+=nightSignLight'));
    const other=compile(blocks.find(m=>m.geometry.hasAttribute('signLight')&&m.material!==mat).material);
    assert.ok(!other.fragmentShader.includes('stoneWeight'));
    assert.equal(uniforms.pigmentSheet.value,other.uniforms.pigmentSheet.value);
    assert.equal(uniforms.nightInk,world.nightInk);
    assert.equal(uniforms.rainOnStone,world.rainOnStone);
    assert.ok(ferryMasonryWash.indexOf('dFdx(harborPosition)')<ferryMasonryWash.indexOf('if(stoneWeight>0.)'));
    assert.equal(ferryMasonryWash.split('textureGrad(pigmentSheet,').length,3);
    assert.ok(ferryMasonryWash.includes('pool*harborPosition,dx,dy'));
    assert.ok(ferryMasonryWash.includes('fleck*harborPosition,fleck*px,fleck*py'));
    assert.ok(ferryMasonryWash.includes('*(1.-nightInk)'));
    assert.doesNotMatch(ferryMasonryWash,/gl_FragCoord|gl_FragDepth|discard|\btime\b|viewMatrix|gl_FragColor\.a|fract\(/);
  }finally{light.dispose();}
});

test('the Walk approach reaches both piers, with clear fanlight, open central passage and unpainted steps',()=>{
  const cam=new T.PerspectiveCamera(68,1440/900,.01,1800);
  cam.position.set(-.12356,.13,-2.1323);
  cam.rotation.set(.08*Math.PI,-Math.PI,0,'YXZ');cam.updateMatrixWorld();
  const ray=new T.Raycaster();
  function sample(x,y){
    ray.setFromCamera(new T.Vector2((x+.5)/720-1,1-(y+.5)/450),cam);
    ray.near=cam.near;ray.far=1.35;
    const hit=ray.intersectObjects(blocks.filter(m=>ray.ray.intersectsBox(m.geometry.boundingBox)),false)[0];
    return hit&&{weight:hit.object.geometry.attributes.ferryStone?.array[hit.face.a]??0,distance:hit.distance};
  }
  for(const x of [255,1280]){
    const pier=sample(x,520);
    assert.equal(pier.weight,255);
    assert.ok(pier.distance<ferryPigment.distance[0]);
  }
  assert.equal(sample(720,100).weight,0);
  assert.equal(sample(720,810).weight,0);
  assert.equal(sample(720,590)?.weight??0,0);
});

test('the mipped red wash and drying edge balance over the sheet, with no reach into either opening arc',()=>{
  const tex=compile(marked[0].material).uniforms.pigmentSheet.value;
  assert.ok(tex.generateMipmaps&&tex.minFilter===T.LinearMipmapLinearFilter&&tex.magFilter===T.LinearFilter);
  assert.equal(tex.wrapS,T.RepeatWrapping);assert.equal(tex.wrapT,T.RepeatWrapping);
  const {mean,ochre,slate,rim,broad,broken,vertical,distance}=ferryPigment;
  const {data}=tex.image,sums=[0,0,0];
  let dark=0,light=0;
  for(let i=0;i<data.length;i+=4){
    const r=data[i]/255-mean[0],g=data[i+1]/255-mean[1];
    for(let c=0;c<3;c++){
      const base=ochre[c]*r-rim[c]*g;
      sums[c]+=base-slate[c]*r;
      // The second lookup can have any phase. Bound both extrema.
      for(const b of [-mean[0],1-mean[0]])assert.ok(Math.abs(base-slate[c]*b)<.29);
      if(c===1){if(base<-.03)dark++;if(base>.03)light++;}
    }
  }
  assert.ok(dark>data.length/24&&light>data.length/24);
  for(const s of sums)assert.ok(Math.abs(4*s/data.length)<.0001);
  for(const [u,v] of [broad,broken])for(const axis of [0,2]){
    assert.ok(Math.abs(u[axis]*v[1]-u[1]*v[axis])>4,'both planes retain two-dimensional brushwork');
  }
  const bounds=new T.Box3(),p=new T.Vector3();
  for(const {geometry:g} of marked){
    const mask=g.attributes.ferryStone;
    for(let i=0;i<mask.count;i++)if(mask.array[i])bounds.expandByPoint(p.fromBufferAttribute(g.attributes.position,i));
  }
  bounds.min.y*=vertical;bounds.max.y*=vertical;
  assert.ok(ferryMasonryWash.includes('(cameraPosition-harborPosition)*vec3(1.,'+vertical+',1.)'));
  assert.ok(ferryMasonryWash.includes('1.-smoothstep('+distance+',length(offset))'));
  for(const shot of ['bridge-to-city','city-to-bridge'])for(const [w,h] of [[1280,720],[720,1280]]){
    for(let frame=0;frame<192;frame++){
      p.fromArray(waterfrontShotPose(shot,frame/191,w,h).eye);p.y*=vertical;
      assert.ok(bounds.distanceToPoint(p)>=distance[1],shot+' frame '+frame);
    }
  }
});
