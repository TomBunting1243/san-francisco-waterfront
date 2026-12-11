import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import fontData from '../app/harbor-font.json' with {type:'json'};
import {ferryHall} from '../app/ferry-architecture.ts';
import {ferryEntryX,ferryPorticoZ,ferryHallFloor} from '../app/ferry-portico-access.ts';
import {bakeRigidChunk} from '../app/city-blocks.ts';

const {root}=ferryHall(new FontLoader().parse(fontData),true);
root.updateMatrixWorld(true);
const portico=root.getObjectByName('Central five-bay entrance');
const packed=bakeRigidChunk('Entrance',portico.getObjectsByProperty('isMesh',true),new T.MeshStandardMaterial());
const close=(value,target)=>assert.ok(Math.abs(value-target)<.00002,`${value} expected near ${target}`);
const at=(x,y,depth)=>new T.Vector3(ferryEntryX+x,y,ferryPorticoZ+depth);
function cast(origin,direction,far=5,object=packed){
  return new T.Raycaster(origin,direction,0,far).intersectObject(object,true);
}

test('both end portals admit the sightline along the sheltered walk and retain deep stone jambs',()=>{
  for(const sign of [-1,1]){
    const across=new T.Vector3(-sign,0,0);
    for(const depth of [.17,.273,.375])for(const y of [.117,.202,.313]){
      const from=at(sign*1.55,y,depth);
      assert.equal(cast(from,across,3.1,root).length,0,'blocked cross-portico view at '+[sign,depth,y]);
    }
    for(const depth of [.12,.424]){
      close(cast(at(sign*1.55,.20,depth),across)[0]?.distance,.235);
      close(cast(at(sign*1.1,.20,depth),across.clone().negate())[0]?.distance,.133);
    }
    const slab=cast(at(sign*1.31,.2,.273),new T.Vector3(0,-1,0),.12,root);
    close(slab[0]?.point.y,ferryHallFloor);
    for(const depth of [.184,.273,.362]){
      close(cast(at(sign*1.55,.70,depth),across)[0]?.distance,.235+.062);
    }
    for(const depth of [.223,.323])close(cast(at(sign*1.55,.70,depth),across)[0]?.distance,.235);
  }
});

test('three beams cross the landing under a low soffit without masking the central passage',()=>{
  for(const x of [-1.015,-.62,.019,.613,1.031]){
    for(const depth of [.13,.235,.35,.465]){
      close(cast(at(x,.201,depth),new T.Vector3(0,1,0))[0]?.point.y,.384);
    }
    for(const depth of [.19,.30,.41]){
      close(cast(at(x,.201,depth),new T.Vector3(0,1,0))[0]?.point.y,.354);
    }
  }
  for(const x of [-.075,0,.075])for(const y of [.17,.208,.266]){
    assert.equal(cast(at(x,y,-1.25),new T.Vector3(0,0,1),5,root).length,0);
  }
});

test('oblique forecourt views resolve recessed fanlights below three separate upper sashes on each return',()=>{
  for(const sign of [-1,1]){
    const eye=at(sign*3.1,.14,-.64);
    const distance=(depth,y,back)=>{
      const target=at(sign*(1.315-back),y,depth);
      const hit=cast(eye,target.clone().sub(eye).normalize(),5,root)[0];
      assert.ok(hit);
      return hit.point.distanceTo(target);
    };
    assert.ok(distance(.256,.391,.070)<.009,'fanlight or metal grille');
    // Parallax hides the near part of each pane behind its stone reveal.
    for(const depth of [.184,.273,.362]){
      assert.ok(distance(depth-.018,.694,.062)>.05,'missing near jamb');
      close(distance(depth+.018,.694,.062),0);
    }
  }
});

test('the packed side fanlights meet every chord of the stone arch and stop at the lintel',()=>{
  const r=.523*28.5/120,axis=.523*62.5/120;
  for(const sign of [-1,1]){
    const toward=new T.Vector3(-sign,0,0);
    for(let i=0;i<20;i++){
      const mid=Math.PI*(i+.5)/20,edge=r*Math.cos(Math.PI/40);
      for(const delta of [-.00004,.00004]){
        const y=.537-r+(edge+delta)*Math.sin(mid);
        const depth=axis+(edge+delta)*Math.cos(mid);
        const hits=cast(at(sign*1.45,y,depth),toward,.21);
        // Trim projects in front of the reveal. Check the surface behind it.
        const plane=.135+(delta<0?.070:0);
        assert.ok(hits.some(hit=>Math.abs(hit.distance-plane)<.00001),'open arch chord '+[sign,i,delta]);
      }
    }
    close(cast(at(sign*1.45,.343,axis),toward)[0]?.distance,.1375);
  }
});
