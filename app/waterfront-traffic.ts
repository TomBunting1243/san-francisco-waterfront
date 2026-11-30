import * as THREE from 'three';
import {loadingCarIndex,loadingDoor,loadingVehicle} from './mission-loading.ts';
import {createStreetVehicle,streetVehicleMaterial,streetVehicleNose,streetVehicleTreadHeight} from './street-vehicles.ts';
import {fremontCrossTrafficModels,fremontCrossTrafficPose} from './fremont-cross-traffic.ts';
import {waterfrontCar,waterfrontCarCount,waterfrontRoadRange} from './waterfront-routes.ts';

export function createWaterfrontTraffic(paint:THREE.MeshStandardMaterial,region?:'street'|'plaza',shared?:THREE.InstancedMesh[]){
  const count=waterfrontCarCount(region),types=12;
  const root=new THREE.Group();root.name='Moving Embarcadero traffic';
  const doorType=loadingCarIndex%types;
  let doorControl:THREE.Mesh|undefined,lastDoor=0;
  const traffic=Array.from({length:types},(_,i)=>{
    const source=shared?.[i]??createStreetVehicle(i,paint,false,i===doorType&&!region).children[0] as THREE.Mesh;
    const n=Math.ceil((count-i)/types);
    const batch=new THREE.InstancedMesh(source.geometry,paint,n);
    batch.name='Embarcadero road traffic '+(i+1);
    if(source.geometry.morphAttributes.position){
      const rest=new THREE.Mesh(source.geometry,paint);
      for(let n=0;n<batch.count;n++)batch.setMorphAt(n,rest);
      batch.morphTexture!.needsUpdate=true;
      if(!region)doorControl=rest;
    }
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if(shared)batch.userData.sharedGeometry=true;
    // Every batch circulates throughout this view's road. Constant bounds
    // prevent cars disappearing when their initial positions leave the frustum.
    const [first,last]=waterfrontRoadRange(region);
    batch.boundingSphere=new THREE.Sphere(new THREE.Vector3((first+last)/2,.1,-8),(last-first)/2+15);
    batch.receiveShadow=true;root.add(batch);
    return batch;
  });
  const crossTraffic: {body:THREE.Mesh;brake:{value:number};nose:number}[]=[];
  const headlamps=region?undefined:{cars:[new THREE.Vector4(),new THREE.Vector4()],reach:new THREE.Vector2()};
  if(!region){
    const howard=new THREE.Group();howard.name='Howard cross traffic';
    for(const type of fremontCrossTrafficModels){
      const brake={value:0};
      const body=new THREE.Mesh(traffic[type].geometry,streetVehicleMaterial(paint,brake));
      body.name=type%4===2?'Howard station wagon':'Howard sedan';
      body.scale.setScalar(.25);body.receiveShadow=true;
      howard.add(body);crossTraffic.push({body,brake,nose:streetVehicleNose(type)});
    }
    root.add(howard);
  }
  const pose=new THREE.Object3D();
  function update(elapsed:number,loading=false){
    for(let i=0;i<count;i++){
      const p=loading&&!region&&i===loadingCarIndex?loadingVehicle(elapsed):waterfrontCar(elapsed,i,region);
      pose.scale.setScalar(p.active ? .25 : 0);
      pose.position.set(p.x,p.y,p.z);pose.rotation.set(0,p.heading,p.grade,'ZYX');pose.updateMatrix();
      traffic[i%types].setMatrixAt(Math.floor(i/types),pose.matrix);
    }
    for(let i=0;i<crossTraffic.length;i++){
      const {body,brake,nose}=crossTraffic[i],p=fremontCrossTrafficPose(elapsed,i);
      body.visible=p.active;
      body.position.set(p.x,p.y-streetVehicleTreadHeight,p.z);
      body.rotation.set(0,p.heading,p.grade,'YXZ');
      brake.value=Number(p.braking);
      const dx=Math.cos(p.heading),dz=-Math.sin(p.heading);
      headlamps!.cars[i].set(p.x+nose*dx,p.z+nose*dz,dx,dz);
    }
    if(headlamps){
      // Limit the following car's dipped beams at the bumper of a car in its lane.
      for(let i=0;i<2;i++){
        const lamp=headlamps.cars[i],other=crossTraffic[1-i];
        const x=other.body.position.x-lamp.x,z=other.body.position.z-lamp.y;
        const ahead=x*lamp.z+z*lamp.w,across=Math.abs(z*lamp.z-x*lamp.w);
        const reach=other.body.visible&&ahead>0&&across<.075?Math.min(1.5,Math.max(.035,ahead-other.nose)):1.5;
        headlamps.reach.setComponent(i,crossTraffic[i].body.visible?reach:0);
      }
    }
    const door=loading?loadingDoor(elapsed):0;
    if(doorControl&&door!==lastDoor){
      doorControl.morphTargetInfluences![0]=door;
      traffic[doorType].setMorphAt(Math.floor(loadingCarIndex/types),doorControl);
      traffic[doorType].morphTexture!.needsUpdate=true;lastDoor=door;
    }
    for(const batch of traffic)batch.instanceMatrix.needsUpdate=true;
  }
  update(0);
  return {traffic,root,update,headlamps};
}
