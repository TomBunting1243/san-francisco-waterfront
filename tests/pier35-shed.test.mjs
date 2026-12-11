import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createUrbanContext} from '../app/urban-context.ts';
import {harborDatum} from '../app/water-surface.ts';

test('Pier 35 streamed roof follows three measured wing and monitor sections above the pier',()=>{
  const camera=new T.PerspectiveCamera(50,1,.013,170);
  camera.position.set(110,12,-4);camera.lookAt(110,0,-4);camera.updateMatrixWorld();
  const city=createUrbanContext();city.prepareOrbitView(camera,Infinity);
  function height([x,z]){
    const hit=new T.Raycaster(new T.Vector3(x,3,z),new T.Vector3(0,-1,0)).intersectObjects(city.children)[0];
    assert.ok(hit);
    return (hit.point.y-harborDatum.pierDeck)/.06;
  }
  const sections=[
    [[114.13355,-2.38797],[113.43184,-1.43261],[113.01082,-.85939],14,15.65,14.175],
    [[110.37054,-4.79243],[109.66883,-3.83707],[109.2478,-3.26385],14.165,15.67,14.17],
    [[106.60749,-7.19692],[105.90578,-6.24156],[105.48475,-5.66834],14.135,15.74,14.285],
  ];
  for(const [west,monitor,east,w,m,e] of sections){
    const centre=height(monitor);
    assert.ok(centre>=11.80&&centre<=11.94);
    for(const [p,expected] of [[west,w],[monitor,m],[east,e]]){
      assert.ok(Math.abs(height(p)-(expected-3.84))<.16);
    }
    for(const [p,expected] of [[west,w],[east,e]])assert.ok(Math.abs(centre-height(p)-(m-expected))<.18);
  }
  // Check front faces just above the paving and the separate roof skin where
  // it meets each outside wall. A reversed wall disappears for these rays.
  for(const [a,b,sign] of [
    [[105.27,-8.41],[119.42,.67],1],
    [[101.87,-7.07],[117.81,3.17],-1],
  ]){
    const outward=new T.Vector3(b[1]-a[1],0,a[0]-b[0]).normalize().multiplyScalar(sign);
    for(const fraction of [.15,.5,.85]){
      const x=a[0]+(b[0]-a[0])*fraction,z=a[1]+(b[1]-a[1])*fraction;
      const inside=new T.Vector3(x,0,z).addScaledVector(outward,-.001);
      const roof=harborDatum.pierDeck+height([inside.x,inside.z])*.06;
      for(const y of [harborDatum.pierDeck+.0001,roof-.001]){
        const origin=new T.Vector3(x,y,z).addScaledVector(outward,.02);
        const hit=new T.Raycaster(origin,outward.clone().negate(),0,.03).intersectObjects(city.children)[0];
        assert.ok(hit&&Math.abs(hit.distance-.02)<.0001);
        assert.ok(hit.uv.distanceTo(new T.Vector2(-1,-1))<.0001,'shed siding has no procedural room grid');
      }
    }
  }

  // The lidar wall band sits inboard of the old end line. Leave the apron
  // open and close all three gables along the same measured plane.
  const cap=new T.Vector3(119.32947,0,.95889);
  const tangent=new T.Vector3(-1.33770,0,2.08442).normalize();
  const bayward=new T.Vector3(tangent.z,0,-tangent.x);
  for(const station of [.12,.55,1.2,1.8,2.35,2.52]){
    const wall=cap.clone().addScaledVector(tangent,station).addScaledVector(bayward,-.170);
    wall.y=harborDatum.pierDeck+.15;
    const origin=wall.clone().addScaledVector(bayward,.03);
    const [face]=new T.Raycaster(origin,bayward.clone().negate(),0,.06).intersectObjects(city.children);
    assert.ok(face&&Math.abs(face.distance-.03)<.0001,'bay end wall follows the registered line');
    assert.ok(face.uv.distanceTo(new T.Vector2(-1,-1))<.0001,'bay end has no procedural room grid');
    origin.y=3;
    const apron=new T.Raycaster(origin,new T.Vector3(0,-1,0),0,2.8).intersectObjects(city.children);
    assert.equal(apron.length,0,'roof leaves the exposed apron clear');
  }
});
