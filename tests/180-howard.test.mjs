import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {add180Howard} from '../app/180-howard.ts';
import {driverPose} from '../app/driver-rides.ts';

test('180 Howard claims its own parcel, with measured roof planes and real passenger-visible walls',()=>{
  const root=new THREE.Group(),windows=[];
  assert.equal(add180Howard({id:154217696},root,windows),false);
  assert.equal(root.children.length,0);
  assert.equal(add180Howard({id:192026934},root,windows),true);
  assert.equal(root.children.length,1);
  const ray=new THREE.Raycaster(),model=root.children[0];
  function hit(origin,direction){
    ray.set(origin,direction.normalize());return ray.intersectObject(model)[0];
  }
  for(const [x,z,y] of [[-24.4,-17.5,3.234],[-23.65,-18.48,2.94]]){
    const roof=hit(new THREE.Vector3(x,5,z),new THREE.Vector3(0,-1,0));
    assert.ok(Math.abs(roof.point.y-y)<.001);
    assert.ok(roof.face.normal.y>.99);
  }
  const {eye,look}=driverPose('bridge',280);
  const angle=Math.atan2(look.z-eye.z,look.x-eye.x)-35*Math.PI/180;
  const wall=hit(new THREE.Vector3(eye.x,eye.y,eye.z),new THREE.Vector3(Math.cos(angle),0,Math.sin(angle)));
  // This exact seat ray crosses the recessed Main door push rail.
  const start=new THREE.Vector3(-25.82810,eye.y,-18.40610);
  const edge=new THREE.Vector3(2.35587,0,-.34663),span=edge.length();
  const along=edge.normalize(),out=new THREE.Vector3(along.z,0,-along.x);
  const fromCorner=wall.point.clone().sub(start);
  assert.ok(fromCorner.dot(along)>0&&fromCorner.dot(along)<span);
  assert.ok(Math.abs(fromCorner.dot(out)+.0742)<.0001);
  assert.ok(wall.face.normal.dot(out)>.99);
  assert.equal(pigment(model,wall),'838783');
  for(const w of windows){
    // Each inset night pane sits just in front of its own outward-facing glass.
    const dir=new THREE.Vector3(Math.sin(w.ry),0,Math.cos(w.ry));
    const wall=hit(new THREE.Vector3(w.x,w.y,w.z).addScaledVector(dir,.012),dir.clone().negate());
    assert.ok(Math.abs(wall.distance-.0135)<.0001);
    assert.ok(w.w>.07&&w.w<.083);
  }
  assert.ok(windows.length>=80&&windows.length<=96);
});

function pigment(model,hit){
  assert.ok(hit,'expected the ray to hit architecture');
  return new THREE.Color().fromBufferAttribute(model.geometry.attributes.color,hit.face.a).getHexString();
}
function frontage(start,end){
  const tangent=new THREE.Vector3(end[0]-start[0],0,end[1]-start[1]);
  const pitch=tangent.length()/8;tangent.normalize();
  const out=new THREE.Vector3(tangent.z,0,-tangent.x);
  const pt=(s,y,d)=>new THREE.Vector3(start[0],y,start[1]).addScaledVector(tangent,s).addScaledVector(out,d);
  return {pitch,out,pt};
}
test('G-06 has flush thresholds, framed entries, a shared floor and enclosed counter',()=>{
  const root=new THREE.Group(),windows=[];
  add180Howard({id:192026934},root,windows);
  const model=root.children[0],geo=model.geometry;
  assert.equal(root.children.length,1);
  assert.ok(geo.index && geo.index.count/3<=3712+200);
  assert.equal(geo.groups.length,0);
  assert.equal(model.material.transparent,false);
  assert.equal(windows.length,88);
  const main=frontage([-25.82810,-18.40610],[-23.47223,-18.75273]);
  const howard=frontage([-25.50377,-16.01041],[-25.85557,-18.35334]);
  const ray=new THREE.Raycaster();
  const twoSided=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
  function check(origin,direction,color,distance){
    ray.set(origin,direction);
    const hit=ray.intersectObject(model)[0];
    assert.equal(pigment(model,hit),color);
    if(distance!==undefined)assert.ok(Math.abs(hit.distance-distance)<.00005,`distance ${hit.distance} vs ${distance}`);
    return hit;
  }
  const down=new THREE.Vector3(0,-1,0);
  for(const [street,bay,leaves,neighbor] of [[main,0,1,2],[howard,7,2,5]]){
    const {pt,out,pitch}=street,into=out.clone().negate();
    const l=bay*pitch+.024,r=(bay+1)*pitch-.024;
    const start=leaves===1?r-.082:l+.012;
    for(let i=0;i<leaves;i++){
      const center=start+.0045+(i+.5)*.055;
      const walkEdge=leaves===1?.11773:.07514+.000974*(center-start)/.119;
      for(const depth of [walkEdge-.0001,.035,.0001])check(pt(center,.062,depth),down,'b4afa1',.017);
      for(const depth of [-.001,-.044,-.0759,-.0761,-.12,-.19]){
        check(pt(center,.062,depth),down,depth>-.076?'aaa496':'817c6f',.017);
      }
      check(pt(center,.050,.1),into,'656a66',.176);
      check(pt(center,.103,.1),into,'838783',.1742);
      check(pt(center,.180,.1),into,'495353',.1445);
      check(pt(center,.20,.1),into,'4b5b60',.146);
      check(pt(center,.16,-.062),new THREE.Vector3(0,1,0),'495353',.014);
    }
    check(pt(start+.002,.12,.1),into,'495353',.146);
    check(pt(start+.01,.12,-.059),pt(0,0,0).sub(pt(1,0,0)).normalize(),'495353',.0055);
    const fixedBay=leaves===1?1:6;
    const along=(fixedBay+.43)*pitch;
    ray.set(pt(along,.233,-.021),new THREE.Vector3(0,1,0));
    const heads=ray.intersectObject(twoSided).filter(hit=>Math.abs(hit.point.y-.265)<.00005);
    assert.equal(heads.length,1,'one ceiling surface covers the recessed shopfront head');
    check(pt(along,.050,.1),into,'7b807b',.143);
    check(pt(along,.080,.1),into,'a48564');
    check(pt(along,.161,.1),into,street===main?'b0a492':'a39c8d');
    check(pt((neighbor+.48)*pitch,.12,.1),into,'465450',.146);
  }
  // Walk the inside diagonal between entrances; a second isolated floor
  // per bay would leave this route through the clipped corner unsupported.
  const insideMain=main.pt(main.pitch-.074,.062,-.09);
  const insideHoward=howard.pt(7*howard.pitch+.09,.062,-.09);
  for(let step=0;step<=12;step++)check(insideMain.clone().lerp(insideHoward,step/12),down,'817c6f',.017);
  const corner=frontage([-25.85557,-18.35334],[-25.82810,-18.40610]);
  check(corner.pt(corner.pitch*4,.12,.12),corner.out.negate(),'975e52',.12);

  // Dusk wash lives on the plaster only. Every positively weighted vertex
  // belongs to the same interior wall in the normalized-byte channel.
  const glow=geo.attributes.signLight;
  assert.equal(glow.normalized,true);
  let lit=0;
  for(let i=0;i<glow.count;i++){
    if(!glow.getX(i))continue;
    assert.equal(new THREE.Color().fromBufferAttribute(geo.attributes.color,i).getHexString(),'b0a492');
    assert.ok(glow.getX(i)<=18/255 && glow.getX(i)>glow.getY(i) && glow.getY(i)>glow.getZ(i));
    lit++;
  }
  assert.equal(lit,4);
});
