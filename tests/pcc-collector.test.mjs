import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import * as streetcar from '../app/streetcar.ts';
const {createStreetcar,bakePccBody}=streetcar;
import * as streets from '../app/streets.ts';
const {buildStreetcarTrack,streetcarPose,streetcarTrack}=streets;
import {ambientStreetcarCall,ambientStreetcarPeriod} from '../app/washington-call.ts';

test('baked PCC shoe follows the underside of the rendered five-sided wire',()=>{
  const {group,glazing,lamp}=createStreetcar();
  const shoe=group.getObjectByName('Trolley contact shoe');
  const verts=shoe.geometry.attributes.position;
  // A symmetric pair on the flat top gives the same witness after any rigid rotation.
  let a=-1,b=-1;
  for(let i=0;i<verts.count;i++)if(Math.abs(verts.getY(i)-.0115)<1e-7){
    if(a<0)a=i;
    if(Math.abs(verts.getX(i)+verts.getX(a))+Math.abs(verts.getZ(i)+verts.getZ(a))<1e-7)b=i;
  }
  assert.ok(a>=0&&b>=0);
  const topVertex=Array.from({length:verts.count},(_,i)=>i).find(i=>shoe.geometry.attributes.normal.getY(i)>.999999);
  assert.ok(topVertex!==undefined);
  const nose=Array.from({length:verts.count},(_,i)=>i).find(i=>
    Math.abs(verts.getX(i)+verts.getX(a))+Math.abs(verts.getY(i)-verts.getY(a))+Math.abs(verts.getZ(i)-verts.getZ(a))<1e-7);
  assert.ok(nose!==undefined);
  const [pole,spring]=group.children.slice(-3,-1);
  const poleVerts=pole.geometry.attributes.position.count;
  const springVerts=spring.geometry.attributes.position.count;
  // The first two rings of the six-sided pole have diametrically opposite vertices.
  const midpoint=(attr,first,out)=>out.fromBufferAttribute(attr,first)
    .lerp(other.fromBufferAttribute(attr,first+3),.5);
  bakePccBody(group,glazing,lamp);
  const body=group.getObjectByName('PCC formed and painted body');
  const restRadius=body.geometry.boundingSphere.radius;
  const pos=body.geometry.attributes.position,start=pos.count-verts.count;
  const point=new T.Vector3(),other=new T.Vector3(),up=new T.Vector3(0,1,0);
  const ray=new T.Raycaster(),wires=[],paint=new T.MeshBasicMaterial();
  buildStreetcarTrack(()=>new T.Mesh(),(a,b,r)=>{
    const d=b.clone().sub(a),mesh=new T.Mesh(new T.CylinderGeometry(r,r,d.length(),5),paint);
    mesh.position.copy(a).lerp(b,.5);mesh.quaternion.setFromUnitVectors(up,d.normalize());
    mesh.updateMatrixWorld();wires.push({mesh,lo:a.x-.002,hi:b.x+.002});return mesh;
  });
  const contact=wires.filter(w=>w.mesh.name==='Contact wire');
  const poleStart=start-springVerts-poleVerts;
  const base=new T.Vector3(),tip=new T.Vector3(),attach=new T.Vector3(),topNormal=new T.Vector3();
  const pivot=new T.Vector3(.1,1.07,0).multiply(group.scale);
  const poleLength=Math.hypot(1.15*group.scale.x,streetcarTrack.wireRise-.018*group.scale.y-pivot.y);
  for(const plaza of [false,true]){
    let peak=0,worst=0,misses=0,pivotDrift=0,lengthDrift=0,socketGap=0,updates=0,edgeGap=0,edgeIntrusion=0,edgeMisses=0;
    const samples=Math.ceil(ambientStreetcarPeriod(plaza)*120);
    for(let i=0;i<samples;i++){
      const {station}=ambientStreetcarCall(i/120,plaza),p=streetcarPose(station);
      group.position.set(p.x,p.y,p.z);group.rotation.y=p.heading;
      const version=pos.version;
      streetcar.setStreetcarCollector?.(group);
      updates+=Number(version!==pos.version);
      group.updateMatrix();
      point.fromBufferAttribute(pos,start+a).lerp(other.fromBufferAttribute(pos,start+b),.5).applyMatrix4(group.matrix);
      midpoint(pos,poleStart,tip).multiply(group.scale);
      midpoint(pos,poleStart+7,base).multiply(group.scale);
      pivotDrift=Math.max(pivotDrift,base.distanceTo(pivot));
      lengthDrift=Math.max(lengthDrift,Math.abs(tip.distanceTo(base)-poleLength));
      // Rounded-box edge normals can be bevel normals, so use the rendered top plane.
      const n=body.geometry.attributes.normal;
      topNormal.fromBufferAttribute(n,start+topVertex).divide(group.scale).normalize();
      attach.fromBufferAttribute(pos,start+a).lerp(other.fromBufferAttribute(pos,start+b),.5).multiply(group.scale);
      attach.addScaledVector(topNormal,-.018*group.scale.y);
      socketGap=Math.max(socketGap,tip.distanceTo(attach));
      ray.ray.origin.copy(point);ray.ray.origin.y-=.04;ray.ray.direction.copy(up);
      const local=contact.filter(w=>w.lo<=point.x+.012&&w.hi>=point.x-.012).map(w=>w.mesh);
      const hits=ray.intersectObjects(local,false);
      if(!hits.length){misses++;continue;}
      const error=Math.abs(hits[0].point.y-point.y);
      if(!plaza&&(i===20611||i===20891))console.log({clock:i/120,station,centreResidual:hits[0].point.y-point.y});
      // Across the shoe length, the adjacent wire may change slope at a butt joint.
      const forward=other.fromBufferAttribute(pos,start+nose).sub(base.fromBufferAttribute(pos,start+a))
        .multiply(group.scale).normalize().applyAxisAngle(up,p.heading);
      for(const d of [-.007,.007]){
        ray.ray.origin.copy(point).addScaledVector(forward,d);ray.ray.origin.y-=.04;
        const edge=ray.intersectObjects(local,false)[0];
        if(edge){
          edgeGap=Math.max(edgeGap,edge.distance-.04);
          edgeIntrusion=Math.max(edgeIntrusion,.04-edge.distance);
        }else edgeMisses++;
      }
      if(error>peak){peak=error;worst=station;}
    }
    console.log({plaza,samples,misses,peak,worst,pivotDrift,lengthDrift,socketGap,updates,edgeGap,edgeIntrusion,edgeMisses});
    assert.ok(peak<1e-6,'shoe centre to rendered underside, scene units: '+peak);
    assert.equal(misses,0);
    assert.ok(pivotDrift<1e-7&&lengthDrift<1e-7);
    assert.ok(socketGap<.0001);
    assert.ok(edgeIntrusion<.0002&&edgeGap<.0011);
    assert.equal(edgeMisses,0);
    assert.equal(body.geometry.boundingSphere.radius,restRadius);
  }
  // Between 120 Hz frames the centre actually leaves the wire at Don Chee.
  // Sweep that seam at 0.00001 station intervals and probe the finite shoe.
  let uncovered=0,largestBearingError=0;
  for(let i=0;i<=4000;i++){
    const x=-6.17+i*.00001,p=streetcarPose(x);
    group.position.set(x,p.y,p.z);group.rotation.y=p.heading;
    streetcar.setStreetcarCollector(group);group.updateMatrix();
    const centre=point.fromBufferAttribute(pos,start+a).lerp(other.fromBufferAttribute(pos,start+b),.5)
      .applyMatrix4(group.matrix);
    const along=other.fromBufferAttribute(pos,start+nose).sub(base.fromBufferAttribute(pos,start+a))
      .multiply(group.scale).normalize().applyAxisAngle(up,p.heading);
    let closest=Infinity;
    const local=contact.filter(w=>w.lo<=centre.x+.012&&w.hi>=centre.x-.012).map(w=>w.mesh);
    for(const d of [0,-.007,.007]){
      ray.ray.origin.copy(centre).addScaledVector(along,d);ray.ray.origin.y-=.04;
      const hit=ray.intersectObjects(local,false)[0];
      if(!hit&&d===0)uncovered++;
      if(hit)closest=Math.min(closest,Math.abs(hit.distance-.04));
    }
    largestBearingError=Math.max(largestBearingError,closest);
  }
  console.log({seamSamples:4001,uncovered,largestBearingError});
  assert.ok(uncovered>0&&largestBearingError<1e-6);

});

test('finite wire endpoints and independently animated vignette copies',()=>{
  const {group,glazing,lamp}=createStreetcar();
  const face=new T.Vector3(),line=streets.trackCenterlines[0],radius=.32;
  for(const [x,z] of [line[0],line.at(-1)]){
    const p=new T.Vector3(x,streets.waterfrontRailTop(x)+streetcarTrack.wireRise,z);
    // Put the pivot one pole length ahead of the endpoint along the track.
    const {heading}=streetcarPose(x),ahead=new T.Vector3(Math.cos(heading),0,-Math.sin(heading));
    p.addScaledVector(ahead,radius);
    const sign=x<0?-1:1;
    p.addScaledVector(ahead,.01*sign);
    assert.equal(streets.collectorContact(p,radius,0,face),undefined);
    p.addScaledVector(ahead,-.02*sign);
    assert.ok(streets.collectorContact(p,radius,0,face));
  }
  bakePccBody(group,glazing,lamp);
  function visit(car,x){
    const pose=streetcarPose(x);
    car.position.set(x,pose.y,pose.z);car.rotation.y=pose.heading;
    streetcar.setStreetcarCollector(car);
    return car.getObjectByName('PCC formed and painted body');
  }
  const body=visit(group,-25.02542),positions=body.geometry.attributes.position;
  const snapshot=positions.array.slice(),copy=group.clone();
  copy.traverse(part=>{if(part.isMesh)part.userData.sharedGeometry=true;});
  const clonedBody=visit(copy,-23.04208);
  assert.equal(clonedBody.userData.sharedGeometry,false);
  assert.notDeepEqual(clonedBody.geometry.attributes.position.array,snapshot);
  assert.deepEqual(positions.array,snapshot);
  const version=positions.version;
  visit(group,-25.02542);
  assert.equal(positions.version,version);
});
