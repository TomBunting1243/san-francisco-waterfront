import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createPromenadeTransit} from '../app/promenade-transit.ts';

test('coach tires meet the road with a rounded shoulder and enclose a recessed metal dish on both sides',()=>{
  const {poses}=createPromenadeTransit();
  for(const [name,x,radius,hubDepth] of [
    ['Silver and red Muni coach body',-3.59,.275,1.330],
    ['Silver and red Muni coach body',3.69,.275,1.3625],
    ['Articulated coach trailing body',-2.24,.25,1.330],
  ]){
    const source=poses.getObjectByName(name),mesh=new THREE.Mesh(source.geometry,source.material);
    for(const side of [-1,1]){
      const ray=new THREE.Raycaster();
      function surface(dx,dy){
        ray.set(new THREE.Vector3(x+dx,.495+dy,2*side),new THREE.Vector3(0,0,-side));
        const hit=ray.intersectObject(mesh)[0];
        assert.ok(hit,'wheel surface at '+[name,side,dx,dy]);
        return hit.point.z*side;
      }
      // The full-width red band crosses axle height. The outward tread must
      // stay in front of that panel around both edges of every wheel.
      for(const dx of [-.49,.49]){
        ray.set(new THREE.Vector3(x+dx,.495,2*side),new THREE.Vector3(0,0,-side));
        const hit=ray.intersectObject(mesh)[0];
        const ink=new THREE.Color().fromBufferAttribute(mesh.geometry.attributes.color,hit.face.a);
        const tire=new THREE.Color('#444c4a');
        assert.ok(Math.abs(ink.r-tire.r)+Math.abs(ink.g-tire.g)+Math.abs(ink.b-tire.b)<1.5/255,
          'bodywork in front of outward tread at '+[name,x,side,dx]);
      }
      const shoulder=surface(0,-.485),wall=surface(0,-.405);
      assert.ok(wall>shoulder+.008,'rounded exposed tire shoulder');
      assert.ok(Math.abs(surface(radius,0)-1.335)<.001);
      const dish=surface(radius*.54,0),hub=surface(0,0);
      assert.ok(dish>1.300&&dish<1.312&&hub>dish+.015);
      assert.ok(Math.abs(hub-hubDepth)<.001);
      for(const depth of [1.15,1.24,1.303]){
        ray.set(new THREE.Vector3(x,-.2,depth*side),new THREE.Vector3(0,1,0));
        assert.ok(Math.abs(ray.intersectObject(mesh)[0].point.y)<.00001,'tread contact plane');
      }
      // Inspect the baked rubber vertices independently of the intersection rays.
      const {color,position}=mesh.geometry.attributes,ink=new THREE.Color('#444c4a');
      const crown=new Set();
      for(let i=0;i<position.count;i++){
        if(Math.abs(color.getX(i)-ink.r)+Math.abs(color.getY(i)-ink.g)+Math.abs(color.getZ(i)-ink.b)>1.5/255)continue;
        const dx=position.getX(i)-x,dy=position.getY(i)-.495,z=position.getZ(i)*side;
        if(Math.abs(dx)>.51||z<0)continue;
        const r=Math.hypot(dx,dy);
        assert.ok(r<=.49501&&z>=1.14499&&z<=1.33501,'tire envelope');
        if(Math.abs(r-.495)<.00001&&Math.abs(z-1.305)<.00001)crown.add(Math.atan2(dy,dx).toFixed(4));
      }
      assert.equal(crown.size,24);
    }
  }
});
