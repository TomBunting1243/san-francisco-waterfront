import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {fremontCrossTrafficModels as models,fremontCrossTrafficPose as pose} from '../app/fremont-cross-traffic.ts';
import {streetVehicleTreadHeight,streetVehicleNose,createStreetVehicle} from '../app/street-vehicles.ts';
import {fremontClockOffset,signalAspects} from '../app/waterfront-signals.ts';
import {fremontCrossingWalkerPose} from '../app/fremont-crossing-walkers.ts';
import {addSurveyBlocks} from '../app/survey-blocks.ts';
import {driverPose} from '../app/driver-rides.ts';

const scale=.06,cycle=256;
function plate(x,z){
  const dx=x+27.00800104,dz=z+33.37263659,det=.0012973094*.001296584+.0084729829*.0084728164;
  return [(dx*.001296584+dz*.0084729829)/det,(-dx*.0084728164+dz*.0012973094)/det];
}
function along(p,s,l=0){
  return [p.x+scale*(s*Math.cos(p.heading)+l*Math.sin(p.heading)),
    p.z+scale*(-s*Math.sin(p.heading)+l*Math.cos(p.heading))];
}

test('through cars approach on Howard, brake for the near bar, queue, and cross only on their displayed green',()=>{
  assert.deepEqual(models,[5,2]);
  for(const index of [0,1]){
    let entries=0;
    for(let n=0;n<=cycle*20;n++){
      const t=230+n/20,p=pose(t,index),[u,v]=plate(p.x,p.z);
      const [nose]=plate(...along(p,streetVehicleNose(models[index])/scale));
      const [tail]=plate(...along(p,-streetVehicleNose(models[index])/scale));
      if(v>230&&v<242&&nose<=243.3&&tail>=22&&p.speed>0){
        assert.equal(signalAspects(t+fremontClockOffset)[1],2);
        if(nose>=240)entries++;
      }
      if(u>213&&u<650&&v>225&&v<247&&p.speed>0){
        const next=pose(t+.02,index);
        assert.ok(plate(next.x,next.z)[0]<u);
        assert.ok(Math.abs(p.heading-Math.atan2(.0084728164,-.0012973094))<.18);
      }
      if(t>255&&t<279){
        assert.equal(p.speed,0);assert.equal(p.braking,true);
        assert.ok(nose>=246&&nose<309);
      }
    }
    assert.ok(entries>0);
  }
  assert.ok(pose(251,0).braking&&pose(251,0).speed>1&&pose(251,0).speed<4);
  assert.ok(pose(253,1).braking&&pose(253,1).speed>1&&pose(253,1).speed<4);
  assert.equal(pose(279.5,1).speed,0);
  assert.ok(pose(279.5,0).speed>0&&!pose(279.5,0).braking);
});

test('tires remain on supported asphalt throughout both continuous circuits and the shared clock can seek',()=>{
  const road=[];addSurveyBlocks(g=>{const m=new T.Mesh(g);g.computeBoundingBox();if(!g.userData.roadPaint)road.push(m);return m;});
  const ray=new T.Raycaster(undefined,new T.Vector3(0,-1,0),0,.11);
  const dims=[[2.77,1.85],[2.84,1.92]];
  for(const i of [0,1]){
    const car=createStreetVehicle(models[i],new T.MeshStandardMaterial());
    const body=car.children[0].geometry,vertices=body.attributes.position,marks=body.attributes.vehiclePaint;
    // Ignore the deliberately flattened contact-shadow receiver beneath the tires.
    let bottom=Infinity;
    for(let j=0;j<vertices.count;j++)if(marks.getZ(j)<1.5)bottom=Math.min(bottom,vertices.getY(j));
    assert.ok(Math.abs(bottom*.25-streetVehicleTreadHeight)<1e-7);
    for(let n=0;n<=cycle*8;n++){
      const t=n/8,p=pose(t,i),previous=pose(t-.125,i);
      assert.ok(Math.hypot(p.x-previous.x,p.z-previous.z)/scale<1.04);
      assert.ok(Math.abs(p.speed-previous.speed)<.23);
      if(n%2===0)for(const ds of [-1,1])for(const side of [-1,1]){
        const [x,z]=along(p,ds*dims[i][0]/2,side*(dims[i][1]/2-.12));
        ray.ray.origin.set(x,.105,z);
        const hits=ray.intersectObjects(road.filter(({geometry:{boundingBox:b}})=>x>=b.min.x&&x<=b.max.x&&z>=b.min.z&&z<=b.max.z));
        assert.ok(hits[0]&&Math.abs(hits[0].point.y-p.y)<.001,'tire support '+[i,t,plate(x,z),hits[0]?.point.y]);
      }
      assert.equal(p.y,.031);
    }
    for(const t of [-512,0,.01,23.25,64,251]){
      const p=pose(t,i),later=pose(t+cycle,i);
      assert.ok(Math.hypot(p.x-later.x,p.z-later.z)<1e-9);
      assert.deepEqual(p,pose(t,i));
    }
  }
});

test('both bodies clear the turning passenger, the two crosswalks and one another',context=>{
  // Separating axes of the actual oriented car footprints, dimensions plus mirrors.
  function carGap(a,b){
    const axes=p=>[[Math.cos(p.heading),-Math.sin(p.heading)],[Math.sin(p.heading),Math.cos(p.heading)]];
    const A=axes(a),B=axes(b),delta=[(a.x-b.x)/scale,(a.z-b.z)/scale],dot=(x,y)=>x[0]*y[0]+x[1]*y[1];
    const extent=(p,dim,n)=>Math.abs(dot(dim[0],n))*p.length/2+Math.abs(dot(dim[1],n))*p.width/2;
    return Math.max(...[...A,...B].map(n=>Math.abs(dot(delta,n))-extent(a,A,n)-extent(b,B,n)));
  }
  const margins=[Infinity,Infinity,Infinity];
  for(let n=0;n<=410*20;n++){
    const t=n/20,cars=models.map((_,i)=>({...pose(t,i),length:i?4.84:4.77,width:i?2.06:1.99}));
    margins[0]=Math.min(margins[0],carGap(...cars));
    const {eye,look}=driverPose('bridge',t),dx=look.x-eye.x,dz=look.z-eye.z,L=Math.hypot(dx,dz);
    const ride={x:eye.x-.38*scale*dz/L,z:eye.z+.38*scale*dx/L,heading:Math.atan2(-dz,dx),length:5.35,width:2.04};
    for(const car of cars){
      margins[1]=Math.min(margins[1],carGap(car,ride));
      for(const j of [0,1]){
        const walker=fremontCrossingWalkerPose(t,j),x=(walker.x-car.x)/scale,z=(walker.z-car.z)/scale;
        margins[2]=Math.min(margins[2],Math.hypot(Math.max(0,Math.abs(x*Math.cos(car.heading)-z*Math.sin(car.heading))-car.length/2),
          Math.max(0,Math.abs(x*Math.sin(car.heading)+z*Math.cos(car.heading))-car.width/2))-.35);
      }
    }
  }
  assert.ok(margins[0]>2&&margins[1]>.7&&margins[2]>5,margins.join(','));
  context.diagnostic('minimum gaps in metres, queue / ride / walkers: '+margins.map(n=>n.toFixed(2)).join(' / '));
});


test('southbound Beale right turns wait through red and clear before the signal changes',()=>{
  for(const i of [0,1]){
    const waiting=pose(229,i);
    assert.equal(waiting.speed,0);assert.equal(waiting.braking,true);
    let samples=0;
    for(let n=0;n<300;n++){
      const t=228+n/20,p=pose(t,i),[u,v]=plate(p.x,p.z);
      if(u>783&&v>129){
        assert.equal(signalAspects(t)[1],2);
        samples++;
      }
    }
    assert.ok(samples>40);
  }
});
