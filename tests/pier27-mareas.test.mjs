import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {createLandscape} from '../app/landscape.ts';

test('Pier 27 installed arch has three open resin rows and two steel plates seated on relief',()=>{
  const world=createLandscape(), panels=world.root.getObjectByName('Mareas · tinted resin');
  assert.ok(panels?.material.transparent&&panels.material.vertexColors);
  assert.equal(panels.geometry.index.count,228*6);
  const pigment=panels.geometry.attributes.color,counts=new Map();
  const pos=panels.geometry.attributes.position,along=[],depth=[],height=[];
  const dx=.97777,dz=-.20969;
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i)-75.7579256,z=pos.getZ(i)+.61326697;
    along.push((x*dx+z*dz)/.06);depth.push((x*dz-z*dx)/.06);
    height.push(pos.getY(i));
    if(i%4===0){
      const key=[pigment.getX(i),pigment.getY(i),pigment.getZ(i)].join(',');
      counts.set(key,(counts.get(key)??0)+1);
    }
  }
  assert.deepEqual([...counts.values()].sort((a,b)=>a-b),[27,33,42,63,63]);
  assert.ok(Math.max(...along)-Math.min(...along)>7.74&&Math.max(...along)-Math.min(...along)<7.79);
  assert.ok(Math.max(...depth)-Math.min(...depth)>2.09&&Math.max(...depth)-Math.min(...depth)<2.13);
  ray.set(new T.Vector3(75.7579256,1,-.61326697),down);
  const ground=ray.intersectObject(world.relief.root)[0].point.y;
  console.log("crest and ground",Math.max(...height),ground);
  assert.ok(Math.abs((Math.max(...height)-ground)/.06-3.918)<.025);
  for(const [x,z] of [[75.9644186,-.6575498],[75.5514326,-.5689842]]){
    for(const offset of [-.003,0,.003]){
      ray.set(new T.Vector3(x+offset,.17,z),down);
      const surface=ray.intersectObject(world.relief.root)[0];
      ray.ray.origin.y=surface.point.y+.0022;
      const plate=ray.intersectObjects(world.architectureChunks)[0];
      const rise=(plate.point.y-surface.point.y)/.06;
      assert.ok(rise>.025&&rise<.033,'plate rise in metres: '+rise);
    }
  }
});
