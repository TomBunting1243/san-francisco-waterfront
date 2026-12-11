import { Matrix4, Quaternion, Vector3 } from 'three';
import { lrv4Dimensions as dim, type createJudahLRV4 } from './n-judah-lrv4.ts';

type Car = ReturnType<typeof createJudahLRV4>;
/** XYZ in scene coordinates. left/right are rail-head centers facing A. */
export type RailSection = {left:Vector3; right:Vector3};
export type JudahPhysicalTrack = {
  // Offset in physical metres from the supplied joint chainage, positive toward A.
  rails(offset:number):RailSection | undefined;
  wireUnderside(offset:number):Vector3 | undefined;
  railTopAt(x:number,z:number):number | undefined;
};
type Pose = {x:number; z:number; chainageM:number; bodyForwardX:number; bodyForwardZ:number; activeCab:'A'|'B'};
const scale = dim.sceneUnitsPerMetre;
const center = (s:RailSection) => s.left.clone().lerp(s.right,.5);
const axisX = new Vector3(1,0,0), axisZ = new Vector3(0,0,1);
const reversed = new Quaternion().setFromAxisAngle(new Vector3(0,1,0),Math.PI);

function orientation(forward:Vector3, across:Vector3) {
  const z = forward.clone().normalize(), y = z.clone().cross(across).normalize();
  if (!(y.y>.9)) throw new RangeError('Invalid rail frame or reversed gauge');
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(y.clone().cross(z),y,z));
}

/** Evaluate before writing so an unsupported frame leaves the last valid pose intact.
 * root is in scene coordinates beneath an identity world parent. */
export function placeJudahLRV4(car:Car, pose:Pose, track:JudahPhysicalTrack) {
  let maxGaugeResidualM=0;
  function rails(offset:number) {
    const s=track.rails(offset);
    if (!s) throw new RangeError('Rail section outside sampled range');
    // 1.435 m between inside faces plus one 68 mm rail-head width.
    const gaugeResidual=Math.abs(s.left.distanceTo(s.right)/scale-1.503);
    if (!(gaugeResidual<.012))
      throw new RangeError('Running-head gauge outside tolerance');
    maxGaugeResidualM=Math.max(maxGaugeResidualM,gaugeResidual);
    return s;
  }
  const datum=center(rails(0));
  if (!(Math.hypot(pose.x-datum.x,pose.z-datum.z)<.01*scale && Number.isFinite(pose.chainageM)))
    throw new RangeError('Rail sample does not match pose chainage');

  let maxHeightErrorM=0, maxTreadOffsetM=0;
  function bogie(station:number) {
    const contacts:Vector3[]=[];
    const rear=rails(station-dim.axleSpacing/2), front=rails(station+dim.axleSpacing/2);
    const back=center(rear), nose=center(front), origin=back.clone().lerp(nose,.5);
    const across=front.right.clone().sub(front.left).add(rear.right).sub(rear.left);
    const rotation=orientation(nose.sub(back),across);
    const xAxis=axisX.clone().applyQuaternion(rotation), zAxis=axisZ.clone().applyQuaternion(rotation);
    for (const sign of [-1,1]) for (const side of [-1,1]) {
      const axle=origin.clone().addScaledVector(zAxis,sign*dim.axleSpacing/2*scale);
      // Intersect the running-head centerline with the rigid axle plane.
      let offset=station+sign*dim.axleSpacing/2,previousOffset=offset,previousDz=0;
      let head:Vector3;
      for(let i=0;;i++){
        const s=rails(offset);
        head=side===1?s.right:s.left;
        const dz=head.clone().sub(axle).dot(zAxis)/scale;
        if(Math.abs(dz)<.0002) break;
        if(i===8) throw new RangeError('Axle plane misses sampled running head');
        // Adjacent paired portal cuts can be just 36 mm apart. Along a
        // miter the head's rate of advance differs from the axis. If the
        // unit-slope correction oscillates, solve inside the sign bracket.
        const next=dz*previousDz<0 ? offset-dz*(offset-previousOffset)/(dz-previousDz) : offset-dz;
        previousOffset=offset;
        previousDz=dz;
        offset=next;
      }
      const lateral=head.clone().sub(axle).dot(xAxis)/scale;
      const delta=lateral-side*dim.gauge/2;
      // Choose a point in the intersection of the 105 mm tread and the 68 mm
      // head. Nominal wheel centers sit at the inside rail faces on straight track.
      const low=Math.max(-.0525,delta-.034), high=Math.min(.0525,delta+.034);
      if (!(low<high)) throw new RangeError('Wheel tread clears running head laterally');
      const shift=(low+high)/2;
      const foot=axle.addScaledVector(xAxis,(side*dim.gauge/2+shift)*scale);
      const y=track.railTopAt(foot.x,foot.z);
      if (y===undefined || !(Math.abs(y-foot.y)<.012*scale))
        throw new RangeError('Wheel tread misses physical running surface');
      maxHeightErrorM=Math.max(maxHeightErrorM,Math.abs(y-foot.y)/scale);
      maxTreadOffsetM=Math.max(maxTreadOffsetM,Math.abs(shift));
      contacts.push(foot);
    }
    return {origin,rotation,across,contacts};
  }
  const mid=bogie(0), a=bogie(dim.truckStation), b=bogie(-dim.truckStation);
  const qa=orientation(a.origin.clone().sub(mid.origin),a.across.clone().add(mid.across));
  const qb=orientation(mid.origin.clone().sub(b.origin),b.across.clone().add(mid.across)).multiply(reversed);
  if (!(axisZ.clone().applyQuaternion(mid.rotation).dot(new Vector3(pose.bodyForwardX,0,pose.bodyForwardZ))>.94))
    throw new RangeError('Physical track faces the opposite cab');
  // Find the wire point in the transverse plane of the shoe, including grade
  // and pantograph extension. The wire may touch anywhere across the strip.
  const base=car.collector.position, inverseA=qa.clone().invert();
  const shoeZ=base.z+car.contact.position.z;
  let offset=shoeZ, wire:Vector3, local:Vector3;
  for(let i=0;;i++){
    const hit=track.wireUnderside(offset);
    if(!hit) throw new RangeError('Missing physical wire underside');
    wire=hit;
    local=wire.clone().sub(mid.origin).multiplyScalar(1/scale).applyQuaternion(inverseA);
    const dz=local.z-shoeZ;
    if(Math.abs(dz)<.0002) break;
    if(i===5) throw new RangeError('Wire misses collector plane');
    offset-=dz;
  }
  if(!(Math.abs(local.x-base.x)<=.84)) throw new RangeError('Wire clears collector strip laterally');
  if(!(local.y>=dim.lockedCollector && local.y<=dim.maxCollector))
    throw new RangeError('Wire height outside collector range');

  car.root.position.copy(mid.origin);
  car.root.quaternion.identity();
  car.sections.A.quaternion.copy(qa);
  car.sections.B.quaternion.copy(qb);
  car.joint.quaternion.copy(mid.rotation);
  // Wheelsets remain rigid. Rotate/translate bogies relative to the section
  // pivot, including the tiny chord shortening on a curve.
  for(const [index,frame,parent] of [[0,a,qa],[2,b,qb]] as const){
    const inv=parent.clone().invert(), pivot=car.trucks[index].pivot;
    pivot.position.copy(frame.origin).sub(mid.origin).multiplyScalar(1/scale).applyQuaternion(inv);
    pivot.quaternion.copy(inv).multiply(frame.rotation);
    if(index===2) pivot.quaternion.multiply(reversed);
  }
  car.trucks[1].pivot.quaternion.copy(mid.rotation);
  car.setWireHeight(local.y);
  car.contact.position.x=local.x-base.x;
  car.root.updateMatrixWorld(true);
  const contacts=[...a.contacts,...mid.contacts,...b.contacts.slice().reverse()];
  // The attachment marks the supported part of each rigid tread. The B truck's
  // axle and side order are both reversed relative to the common track frame.
  for(let i=0;i<car.trucks.length;i++){
    const {wheels,pivot}=car.trucks[i];
    for(let j=0;j<wheels.length;j++)
      wheels[j].position.x=pivot.worldToLocal(contacts[4*i+j].clone()).x;
  }
  return {eye:car.eyes[pose.activeCab], contacts, wire, maxHeightErrorM, maxTreadOffsetM, maxGaugeResidualM};
}
