import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {fremontInteriorPedestrianHeads} from '../app/fremont-pedestrian-crossing.ts';
import {createSignalHousings,createStreetIllumination} from '../app/street-illumination.ts';

function visibleSymbols(mesh,head){
  const {index,attributes:{position,color}}=mesh.geometry;
  const symbols={walk:0,hand:0,digits:0};
  for(let i=0;i<index.count;i+=3){
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
    if(a===b||a===c||b===c)continue;
    const x=(position.getX(a)+position.getX(b)+position.getX(c))/3-head.x;
    const z=(position.getZ(a)+position.getZ(b)+position.getZ(c))/3-head.z;
    if(Math.hypot(x,z)>.043||Math.abs(position.getY(a)-head.y-.156)>.016)continue;
    // The countdown occupies the right side of the dark lens. The raised
    // hand and walking person have distinct amber and white vertex colors.
    const u=x*Math.cos(head.angle)-z*Math.sin(head.angle)+.015;
    if(color.getY(a)>.6)symbols.walk++;
    else if(u>0)symbols.digits++;
    else symbols.hand++;
  }
  return symbols;
}

test('both Fremont lenses display WALK, flash 20 down to 1, then hold; same-tick coach changes reach the batch',()=>{
  const root=new T.Group(),water=new T.MeshBasicMaterial();
  const lighting=createStreetIllumination(root,[],water);
  const sample=(elapsed,coachAge,enabled=true)=>{
    lighting.update(elapsed,.6,enabled,.2,coachAge);
    const [west,island]=fremontInteriorPedestrianHeads.map(h=>visibleSymbols(lighting.lenses,h));
    assert.deepEqual(west,island);
    return west;
  };
  try{
    const walk=sample(75.1),stop=sample(75.1,145);
    assert.ok(walk.walk>10&&walk.hand===0&&walk.digits===0);
    assert.ok(stop.hand>10&&stop.walk===0&&stop.digits===0);
    assert.deepEqual(sample(75.2,145.1),stop);
    const version=lighting.lenses.geometry.index.version;
    assert.deepEqual(sample(75.25,145.15),stop);
    assert.equal(lighting.lenses.geometry.index.version,version);
    assert.deepEqual(sample(75.25,undefined),walk);
    assert.deepEqual(sample(83),{walk:0,hand:stop.hand,digits:22});
    assert.deepEqual(sample(83.5),{walk:0,hand:0,digits:22});
    assert.deepEqual(sample(102.5),{walk:0,hand:0,digits:4});
    assert.deepEqual(sample(103),stop);
    // A 64-second jump preserves the waterfront tick but advances Fremont.
    assert.deepEqual(sample(139.1),stop);
    assert.deepEqual(sample(75.1),walk);
    assert.deepEqual(sample(75.1,undefined,false),{walk:0,hand:0,digits:0});
    assert.deepEqual(sample(75.1),walk);
  }finally{lighting.dispose();water.dispose();}
});

test('a viewer on each approach sees the illuminated figure in front of the corresponding housing',()=>{
  const housing=createSignalHousings(),water=new T.MeshBasicMaterial();
  const lighting=createStreetIllumination(new T.Group(),[],water);
  try{
    lighting.update(75,0);
    for(const h of fremontInteriorPedestrianHeads){
      const nx=Math.sin(h.angle),nz=Math.cos(h.angle);
      const eye=new T.Vector3(h.x+nz*(-.016)+nx*.35,h.y+.165,h.z-nx*(-.016)+nz*.35);
      const ray=new T.Raycaster(eye,new T.Vector3(-nx,0,-nz),0,.36);
      const lens=ray.intersectObject(lighting.lenses)[0],shell=ray.intersectObject(housing)[0];
      assert.ok(lens&&shell&&lens.distance<shell.distance&&shell.distance-lens.distance<.001);
    }
  }finally{lighting.dispose();water.dispose();housing.geometry.dispose();housing.material.dispose();}
});
