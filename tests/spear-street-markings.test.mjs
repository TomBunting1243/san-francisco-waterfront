import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {addSurveyBlocks} from '../app/survey-blocks.ts';
import {addSpearStreetMarkings} from '../app/spear-street-markings.ts';

const street=[],mat=new THREE.MeshStandardMaterial({side:THREE.FrontSide});
const make=(g,_ink,x,y,z)=>{
  const m=new THREE.Mesh(g,mat);m.position.set(x,y,z);m.updateMatrixWorld();return m;
};
addSurveyBlocks((...args)=>{const m=make(...args);street.push(m);return m;});
const lines=addSpearStreetMarkings(make),down=new THREE.Vector3(0,-1,0);
const road=street.filter(m=>m.name!==lines.name);
function ray(x,z,objects){
  return new THREE.Raycaster(new THREE.Vector3(x,.070,z),down,0,.06).intersectObjects(objects,false);
}
function hits(u,v,objects=[lines]){
  const s=u/8,t=(v-120)/8;
  return ray(-25.894+.06*(-.988686*s+.150004*t),-12.65+.06*(.150004*s+.988686*t),objects);
}
test('the Spear divider, narrowing, Folsom limit line and parking-space ends follow visible paint and leave its gaps open',()=>{
  const marks=[[90,139.5],[157,139.5],[449,138.6],[507,138.3],[921,137],[1082,138.6],
    [1060+253,138.8],[917,81.2],[1363.1,153],[490,73.4],[1143,166.6],[1200.5,163]];
  for(const [u,v] of marks)assert.ok(hits(u,v).length,'expected paint at '+[u,v]);
  for(const [u,v] of [[127,139.5],[193,139.5],[474,139],[1050,137.4],[1367,152],
    [496,73.4],[1136,166.5],[1200.5,169],[930,86]])assert.equal(hits(u,v).length,0,'open asphalt at '+[u,v]);
  for(const y of [101,114.5,125.5,138.4,150.8,162.4,174.8])assert.ok(hits(1423,y).length);
  for(const y of [107,120,131.5,145,157,169.4])assert.equal(hits(1423,y).length,0);
});
test('one fine flush batch remains on asphalt and clear of preexisting crossings',()=>{
  assert.equal(lines.userData.roadExposure,1);assert.equal(lines.geometry.userData.roadPaint,'SoMa approaches');
  const p=lines.geometry.attributes.position,i=lines.geometry.index;
  assert.equal(i.count/3,76);
  for(let a=0;a<i.count;a+=3){
    const indices=[i.getX(a),i.getX(a+1),i.getX(a+2)];
    for(const weights of [[.33,.33,.34],[.98,.01,.01],[.01,.98,.01],[.01,.01,.98]]){
      const coord=k=>indices.reduce((v,id,n)=>v+p.array[id*3+k]*weights[n],0);
      const x=coord(0),z=coord(2),base=ray(x,z,road)[0];
      assert.ok(base&&Math.abs(base.point.y-.031)<.00002,'survey asphalt under triangle '+a/3+' '+base?.object.name+' '+base?.point.y);
      assert.ok(Math.abs(coord(1)-base.point.y-.00024)<.00002);
      assert.ok(ray(x,z,[lines]).length===1,'no overlapping paint layers');
    }
  }
});
