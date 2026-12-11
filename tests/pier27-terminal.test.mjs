import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createUrbanContext} from '../app/urban-context.ts';
import {harborDatum} from '../app/water-surface.ts';

// Deskew by 0.12 column per native EPSG:3857 row. Measurements along the
// perpendicular axes below are ground metres from the west plaza roof tip.
const deck=harborDatum.pierDeck;
const at=(a,b,h=0)=>new T.Vector3(74.304808-.04102635*a+.04378054*b,deck+.06*h,2.552654+.04378174*a+.04102765*b);
const city=createUrbanContext(),camera=new T.PerspectiveCamera(35,1,.013,55);
camera.position.set(77,24,8);camera.up.set(0,0,-1);camera.lookAt(77,0,8);camera.updateMatrixWorld();
assert.ok(city.prepareOrbitView(camera,Infinity));
const first=(p,d,far=3)=>new T.Raycaster(p,d,0,far).intersectObjects(city.children)[0];
const down=(x,z)=>first(new T.Vector3(x,2,z),new T.Vector3(0,-1,0),2-deck+.0001);
const roof=(a,b)=>{const {x,z}=at(a,b);return down(x,z);};
const elevation=hit=>(hit.point.y-deck)/.06;
const near=(value,expected,epsilon,message)=>assert.ok(Math.abs(value-expected)<epsilon,
  (message??'section')+' expected '+expected+', got '+value);

test('Pier 27 folds reverse at the middle section and follow paired B23 dock heights',()=>{
  let tile;
  for(const [land,bay,paving] of [
    [[78.024,6.41219,10.53],[77.40649,7.25290,12.17],[76.48024,8.51398]],
    [[76.06282,4.67756,11.33],[75.30498,5.70935,11.17],[74.63133,6.62650]],
    [[74.86040,3.91204,10.965],[74.24289,4.75276,11.855],[73.62539,5.59348]],
  ]){
    const pair=[land,bay].map(([x,z,rise])=>{
      const hit=down(x,z);
      assert.ok(hit&&hit.face.normal.y>.998);
      tile??=hit.object;assert.equal(hit.object,tile);
      near(elevation(hit),rise,.13,'B23 at '+[x,z]);
      assert.ok(hit.uv.distanceTo(new T.Vector2(-1,-1))<1e-5);
      return elevation(hit);
    });
    near(pair[1]-pair[0],bay[2]-land[2],.14,'change across the roof');
    assert.ok(!down(...paving),'paired paving must remain uncovered');
  }
  assert.equal(tile.material.type,'MeshLambertMaterial');
  assert.equal(tile.geometry.groups.length,0);
  assert.ok(tile.geometry.index.array instanceof Uint16Array);
});

test('Pier 27 keeps the two surveyed apron points open and separates the shoulder, neck and passage',()=>{
  for(const [x,z] of [[80.26221,12.17429],[81.89270,13.07772],[78.32913,10.40146],
    [76.42410,8.59041],[74.51906,6.77935],[72.62415,5.03457]]){
    assert.ok(!down(x,z),'paving at '+[x,z]);
  }
  for(const [a,b] of [[8,-.25],[30,2.9],[2,120],[27,135],[27,150],[13,161],[40.5,185]]){
    assert.ok(!roof(a,b),'outboard clearance at '+[a,b]);
  }
  for(const [a,b,h] of [[8,.35,10.31],[30,4,12.42],[2,118.6,11.25],[26,132.7,10.99],
    [14,155,11.65],[41,148,9.4],[41,175,9.4],[7.4,71,4.7]]){
    near(elevation(roof(a,b)),h,.16,'terminal roof at '+[a,b]);
  }
});

test('the two front glass returns, sheltered doors, open colonnade and raised passage face the visitor',()=>{
  const north=at(0,1).sub(at(0,0)).normalize(),up=new T.Vector3(0,1,0);
  for(const [a,h,b] of [[10.5,7.4,2.4],[27.4,8.2,6.7],[6.18,2,2.78],[30.65,1.9,7.63],[17,6,11]]){
    const hit=first(at(a,-1,h),north);
    assert.ok(hit&&hit.face.normal.dot(north)<-.99,'front facing at '+[a,h]);
    near(hit.distance/.06,b+1,.015,'setback from the plaza at '+a);
    assert.ok(hit.uv.distanceTo(new T.Vector2(-1,-1))<1e-5);
  }
  for(const [a,b] of [[5,1],[24,4.75],[2,17]]){
    const ceiling=first(at(a,b,1),up);
    assert.ok(ceiling&&ceiling.face.normal.y<-.99);
    near(elevation(roof(a,b))-elevation(ceiling),.56,.001,'roof thickness');
  }
  for(const [a,b,h] of [[2,20,1.5],[41,150,3],[41,178,4]]){
    near(elevation(first(at(a,b,h),up)),a===2?10.34:5.85,.01,'open below');
  }
  const across=at(1,0).sub(at(0,0)).normalize();
  for(const [b,expected] of [[7.89,.76],[6.5,3.65]]){
    for(const y of [.01,8.8])near(first(at(-1,b,y),across).distance/.06,expected+1,.01,'post or glass');
  }
});

test('the terminal stays in the existing indexed surface without degenerate or submerged faces',async()=>{
  const {addPier27Terminal}=await import('../app/pier27-terminal.ts');
  const vertices=[];
  let triangles=0;
  addPier27Terminal({
    vertex(x,y,z,color){
      assert.ok(x>72.8&&x<81&&z>2.5&&z<11.9&&y>=deck&&y<deck+.06*13);
      assert.ok(color.every(v=>Number.isInteger(v)&&v>=0&&v<=255));
      return vertices.push(new T.Vector3(x,y,z))-1;
    },
    quad(a,b,c,d){
      const first=new T.Triangle(vertices[a],vertices[b],vertices[c]);
      const second=new T.Triangle(vertices[c],vertices[d],vertices[a]);
      assert.ok(first.getArea()>1e-7&&second.getArea()>1e-7);
      assert.ok(first.getNormal(new T.Vector3()).dot(second.getNormal(new T.Vector3()))>.999);
      triangles+=2;
    },
  });
  assert.ok(vertices.length<=2000&&triangles<=1000);
});
