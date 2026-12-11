import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import fontData from '../app/harbor-font.json' with {type:'json'};
import {addSurveyBlocks} from '../app/survey-blocks.ts';
import {createSouthBeach} from '../app/south-beach.ts';

const {root}=createSouthBeach(new FontLoader().parse(fontData));
root.updateMatrixWorld(true);
const building=root.getObjectByName('South Beach Harbor building');
const at=(t,v,h)=>new THREE.Vector3(-101.332665+.06*(-.842630*t-.538493*(v+.0084*t)),
  -.04+.06*(h-3.64),-37.905399+.06*(-.538493*t+.842630*(v+.0084*t)));
function first(a,b){
  const eye=at(...a),d=at(...b).sub(eye);
  return new THREE.Raycaster(eye,d.clone().normalize(),0,d.length()+.000001).intersectObject(building,true)[0];
}
function height(t,v,from=15){
  const hit=first([t,v,from],[t,v,3]);
  return hit&&(hit.point.y+.04)/.06+3.64;
}
function near(x,want,eps=.003){
  assert.ok(Math.abs(x-want)<eps,`expected ${want} ± ${eps}, received ${x}`);
}

test('Harbor Services keeps the surveyed zinc plane, water-side eave and clear forecourt',()=>{
  for(const t of [-22,-18,-13,-7,0,7,13,18,22]){
    for(const u of [-4.5,0,4.5])
      near(height(t,u-.0084*t),11.780860-.001682*t+.16773*u);
    assert.equal(height(t,9-.0084*t),undefined);
  }
  for(const t of [-22,-18,-7]){
    const probe=h=>first([t,9,h],[t,3,h]).distance/.06;
    near(probe(5.06)-probe(11.780860-.001682*t+.16773*(7.31+.0084*t)-.1),2,.035);
  }
});

test('Deck and rail turn south to the outside stair and stop before the glazed north corner',()=>{
  // Independent B23 returns. Shoot from below the canopy and through the rail.
  for(const [t,u] of [[-15.669,7.942],[-10.692,7.619],[-3.965,7.776],[4.121,7.155],[10.144,6.835],[15.889,7.975]])
    near(height(t,u-.0084*t,7.65),7.38);
  for(const t of [-16,-7.9,3,21.4,27.8]){
    near(height(t,8.64),8.43,.045);
    assert.equal(height(t,8.83),undefined);
  }
  assert.equal(height(-18,8.01),undefined);
  near(height(28,-3.92,7.55),7.38);
  for(const v of [-1.2,.7,2.3,4.9])near(height(30.35-.12*v,v,7.6),6.38-.50*v,.2);
  assert.equal(height(32.3,1.1),undefined);
});

test('The two cable-hung canopies leave a tall lobby opening above the lettered balcony',()=>{
  for(const t of [-21.1,-14.2,-2.7,10.3,24])near(height(t,6.72,11),10.38,.06);
  near(height(-8,6.72,11),7.38);
  const eye=[-8,14,6.76],hit=first(eye,[-8,4,6.76]);
  assert.ok(hit&&hit.distance/.06<5.4);
  const upper=first([-8,9,9.5],[-8,3,9.5]);
  assert.ok(upper&&upper.distance/.06>3.4);
});

test('The fascia and two rows on the city wall face out, with open space between the letters',()=>{
  for(const [left,right,v,h] of [[-9.75,-6.25,8.741,6.7275],[-15.80,-12.25,-5.305,5.48],[-15.80,-14.20,-5.305,5.13]]){
    const dir=Math.sign(v),hits=[];
    for(let i=1;i<50;i++){
      const t=left+(right-left)*i/50;
      const hit=first([t,v+dir*.45,h],[t,v-dir*.002,h]);
      if(!hit)continue;
      near(hit.distance/.06,.45);
      hits.push(i);
    }
    assert.ok(hits.length>=12&&hits.length<40&&hits[0]<5&&hits.at(-1)>45);
  }
  const glass=first([-20.03,8,9.04],[-20.03,4,9.04]);
  near(glass.distance/.06,8-(5.31-.36+.012));
});

test('The curved city screen clears the ground and steps up around the stair and lobby',()=>{
  for(const [t,v,high] of [[-25,-6.1,11.62],[-16,-6.98,12.26],[1,-7.12,12.26],[21,-6.24,12.02]]){
    const r=first([t,-11,7.23],[t,-4,7.23]);
    assert.ok(r);
    near(r.distance/.06-11,v,.24);
    const cut=first([t,-11,high-.10],[t,-4,high-.10]);
    assert.ok(cut&&cut.distance/.06<6);
  }
  const lower=first([-23,-11,4.85],[-23,-4,4.85]);
  near(lower.distance/.06-11,-5.27,.1);
  assert.equal(first([-28,-9,5.9],[-28,-1,5.9]),undefined);
});

test('The harbor exterior bakes as a single bounded static mesh with local warm glazing',()=>{
  const meshes=[];building.traverse(o=>{if(o.isMesh)meshes.push(o)});
  assert.equal(meshes.length,1);
  const {geometry:g,material}=meshes[0],{position,normal,signLight}=g.attributes;
  assert.equal(material.vertexColors,true);
  assert.equal(material.transparent,false);
  assert.equal(signLight.count,position.count);
  assert.ok(signLight.normalized);
  assert.ok(g.index.count/3<7500);
  const bounds=new THREE.Box3().setFromObject(building);
  near(bounds.min.y,-.04,.0001);
  assert.ok(bounds.max.y<.54);
  const n=new THREE.Vector3();
  for(let i=0;i<position.count;i++){
    n.fromBufferAttribute(normal,i);
    near(n.length(),1,.0001);
    if(signLight.getX(i))assert.ok(signLight.getX(i)>signLight.getZ(i));
  }
  const lobby=first([-8.55,11,9.8],[-8.55,4,9.8]);
  assert.ok(lobby&&signLight.getX(lobby.face.a)>0);
});

test('The clipped Berry Street tip leaves the forecourt clear and keeps the inland road and curb',()=>{
  const survey=new THREE.Group();
  addSurveyBlocks(geometry=>{
    const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({vertexColors:true}));
    survey.add(mesh);
    return mesh;
  });
  survey.updateMatrixWorld(true);
  function paving(t,v){
    const eye=at(t,v,groundProbe);
    return new THREE.Raycaster(eye,new THREE.Vector3(0,-1,0),0,.14).intersectObjects(survey.children,false)[0]?.point.y;
  }
  const groundProbe=5.81;
  // Centroids of the detached asphalt, walk and curb outlines, then two
  // adjoining clear areas. The existing terrain supplies this surface.
  for(const [t,v] of [[-5.485,9.722],[-4.911,8.442],[-5.123,8.933],[-8,9.1],[0,9.1]])
    assert.equal(paving(t,v),undefined);
  near(paving(0,-12),.031,.00001);
  near(paving(0,-9.66),.049,.00001);
  near(paving(8,-9.7),.049,.00001);
});

test('The surveyed lawn crests frame an open approach, with seats and four disk lights on the apron',()=>{
  for(const t of [-19,8]){
    assert.equal(height(t,11.02),undefined);
    near(height(t,11.10),3.84,.02);
    near(height(t,13.68),4.27,.025);
    near(height(t,17),4.07,.015);
    near(height(t,20.26),4.25);
    assert.equal(height(t,21.25),undefined);
  }
  for(const t of [-11.25,-8.02,-4.58])for(const v of [9.31,12,15,17.68,20.4,27.13])
    assert.equal(height(t,v),undefined);
  for(const [t,v] of [[-12.51,15.51],[-3.26,17.77],[-25.61,15.14],[21.99,15.43]])near(height(t,v),4.10);
  for(const [t,v,h] of [[-30.87,12.74,9.37],[-12.58,12.74,9.36],[-3.38,12.69,9.38],[24.26,12.58,9.42]]){
    near(height(t+.18,v),h);
    const under=first([t+.23,v,8.2],[t+.23,v,10]);
    assert.ok(under&&under.object.geometry.attributes.signLight.getX(under.face.a)>.5);
  }
  const {position}=building.children[0].geometry.attributes;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i)+101.332665,z=position.getZ(i)+37.905399;
    const t=(-.842630*x-.538493*z)/.06;
    assert.ok((-.538493*x+.842630*z)/.06-.0084*t<=20.621);
  }
});
