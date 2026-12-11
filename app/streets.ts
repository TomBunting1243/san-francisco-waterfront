import * as THREE from 'three';
import map from '../public/data/sf-waterfront.json' with {type:'json'};
import {northQuayStations,northWaterfrontGrade} from './north-quay-grade.ts';
import extensions from '../public/data/sightline-streets.json' with {type:'json'};
export {northWaterfrontGrade};
import tracks from '../public/data/embarcadero-tracks.json' with {type:'json'};
import portal from '../public/data/folsom-portal.json' with {type:'json'};
const segments=map.roads.filter(r=>r.name==='The Embarcadero').flatMap(r=>r.p.slice(1).map((b,i)=>({a:r.p[i],b}))).filter(s=>Math.abs(s.b[0]-s.a[0])>.01);
// A station bucket retains the source order, including overlapping road
// segments at junctions. Both travel directions share the same lookup.
const stationSegments=new Map<number,typeof segments>();
for(const segment of segments){
  const first=Math.floor(Math.min(segment.a[0],segment.b[0]));
  const last=Math.floor(Math.max(segment.a[0],segment.b[0]));
  for(let station=first;station<=last;station++){
    const bucket=stationSegments.get(station);
    if(bucket)bucket.push(segment);
    else stationSegments.set(station,[segment]);
  }
}
export function streetPoses(x:number){
  const local=stationSegments.get(Math.floor(x));
  let choices=local?.filter(({a,b})=>x>=Math.min(a[0],b[0])&&x<=Math.max(a[0],b[0]));
  if(!choices?.length){
    const distance=({a,b}:typeof segments[number])=>Math.min(Math.abs(x-a[0]),Math.abs(x-b[0]));
    choices=[segments.reduce((best,s)=>distance(s)<distance(best)?s:best)];
  }
  const positions=choices.map(({a,b})=>{
    const t=Math.max(0,Math.min(1,(x-a[0])/(b[0]-a[0])));
    return {z:a[1]+(b[1]-a[1])*t,slope:(b[1]-a[1])/(b[0]-a[0])};
  }).sort((a,b)=>a.z-b.z);
  const pose=(p:typeof positions[number],rotation:number)=>({x,z:p.z,heading:-Math.atan(p.slope)+rotation});
  return [pose(positions[0],Math.PI),pose(positions[positions.length-1],0)] as const;
}

// The northbound lanes ease 33 cm bayward around the short rail-refuge flare.
export function northRefugeOffset(x:number){
  return .020*(1-THREE.MathUtils.smoothstep(Math.abs(x-14.63),.70,1.90));
}

/** Sample the actual curved carriageways, retaining their mapped separation. */
export function streetPose(x:number,direction=1){
  return streetPoses(x)[direction>0?1:0];
}

// Both directions follow mapped tram ways. Gauge is measured between the
// inside rail faces. The contact wire is 19 feet above the running surface.
export const streetcarTrack={
  gauge:1.435*.06, railHead:.068*.06, railTop:.057, wireRise:19*.3048*.06,
};
// At the Don Chee wye the rail heads are embedded in the surveyed .031 carriageway.
export const junctionRailTop=.0331;
export function waterfrontRailTop(x:number){
  const flat=Math.min(THREE.MathUtils.smoothstep(x,-9.85,-8.90),1-THREE.MathUtils.smoothstep(x,-6.40,-5.45));
  // The four rail heads also pass flush across the Howard Street roadway.
  const howard=Math.min(THREE.MathUtils.smoothstep(x,-25.50,-24.83),1-THREE.MathUtils.smoothstep(x,-23.52,-22.85));
  return THREE.MathUtils.lerp(streetcarTrack.railTop,junctionRailTop,Math.max(flat,howard))+(x>64?northWaterfrontGrade(x)-.054:0);
}
export function donCheeRailTop(z:number){
  return THREE.MathUtils.lerp(.062,junctionRailTop,THREE.MathUtils.smoothstep(z,-5.3,-4.65));
}
export const trackCenterlines=tracks.tracks.map((line,i)=>[...line,...extensions.outerTracks[i]]);
export function trackAt(x:number,line=trackCenterlines[0]){
  let lo=0,hi=line.length-1;
  while(hi-lo>1){
    const mid=(lo+hi)>>1;
    if(line[mid][0]<=x)lo=mid;else hi=mid;
  }
  const [ax,az]=line[lo],[bx,bz]=line[hi],slope=(bz-az)/(bx-ax);
  return {x,z:az+(x-ax)*slope,heading:-Math.atan(slope)};
}

// Use the contact shoe as the trailing end of the short chord on curves.
// This keeps the collector on the actual overhead even at the tightest bend.
export const shoeTrail=1.05*((48+5/12)*.3048*.06/3.629);
export function streetcarPose(x:number){
  const point=trackAt(x);
  let heading=point.heading;
  for(let i=0;i<3;i++){
    const trailing=trackAt(x-shoeTrail*Math.cos(heading));
    heading=-Math.atan2(point.z-trailing.z,point.x-trailing.x);
  }
  return {...point,y:waterfrontRailTop(x),heading};
}

// Use the same survey vertices and grade breaks for the rendered cylinders and collector.
const gradeCuts=[-25.50,-25.28,-25.06,-24.83,-23.52,-23.30,-23.08,-22.85,-9.85,-9.60,-9.37,-9.14,-8.90,-6.40,-6.16,-5.92,-5.69,-5.45,...northQuayStations];
const gradedTracks=trackCenterlines.map(original=>original.flatMap((p,i)=>{
  if(i===0)return [p];
  const a=original[i-1];
  return [...gradeCuts.filter(x=>a[0]<x&&x<p[0]).map(x=>[x,a[1]+(p[1]-a[1])*(x-a[0])/(p[0]-a[0])]),p];
}));
const contactRadius=.0012;
const up=new THREE.Vector3(0,1,0);
const collectorSpans=gradedTracks[0].slice(1).flatMap(([bx,bz],i)=>{
  const [ax,az]=gradedTracks[0][i];
  if(Math.hypot(bx-ax,bz-az)<.001)return [];
  const a=new THREE.Vector3(ax,waterfrontRailTop(ax)+streetcarTrack.wireRise,az);
  const tangent=new THREE.Vector3(bx-ax,waterfrontRailTop(bx)-waterfrontRailTop(ax),bz-az);
  const length=tangent.length();tangent.divideScalar(length);
  const side=new THREE.Vector3().crossVectors(tangent,up).normalize();
  const normal=new THREE.Vector3().crossVectors(side,tangent);
  // landscape.pole rotates a five-sided cylinder from +Y. Its lowest
  // longitudinal edge supports a flat shoe parallel to the span.
  const rotation=new THREE.Quaternion().setFromUnitVectors(up,tangent);
  let lowest=new THREE.Vector3(0,Infinity,0);
  for(let corner=0;corner<5;corner++){
    const angle=corner*2*Math.PI/5;
    const rim=new THREE.Vector3(Math.sin(angle),0,Math.cos(angle)).multiplyScalar(contactRadius).applyQuaternion(rotation);
    if(rim.y<lowest.y)lowest=rim;
  }
  return [{a:a.add(lowest),length,tangent,normal,side}];
});
const fromPivot=new THREE.Vector3();
/** Intersect the trailing wire with the fixed pole's reach sphere. The socket is
 * below the shoe face along its normal. At a butt joint the short shoe can bear on a span end while its centre crosses
 * the seam (the omitted Don Chee survey sliver is only .000505 units long). */
export function collectorContact(pivot:THREE.Vector3,length:number,socketDepth:number,face:THREE.Vector3){
  let lo=0,hi=collectorSpans.length;
  while(lo<hi){
    const mid=(lo+hi)>>>1;
    if(collectorSpans[mid].a.x<=pivot.x)lo=mid+1;else hi=mid;
  }
  let bestMiss=Infinity,best;
  for(let i=Math.min(lo,collectorSpans.length-1);i>=0;i--){
    const span=collectorSpans[i],{a,tangent,normal}=span;
    if(a.x+tangent.x*span.length<pivot.x-length-.001)break;
    fromPivot.subVectors(a,pivot).addScaledVector(normal,-socketDepth);
    const along=fromPivot.dot(tangent);
    const square=length*length-fromPivot.lengthSq()+along*along;
    if(square<0)continue;
    const t=-along-Math.sqrt(square);
    if((i===0&&t<0)||(i===collectorSpans.length-1&&t>span.length))continue;
    const clipped=THREE.MathUtils.clamp(t,1e-7,span.length-1e-7);
    const miss=Math.abs(clipped-t);
    if(miss<bestMiss&&miss<.001){
      best=span;bestMiss=miss;face.copy(a).addScaledVector(tangent,t);
      if(miss===0)break;
    }
  }
  return best;
}

type TrackBox=(w:number,h:number,d:number,x:number,y:number,z:number,color:string)=>THREE.Mesh;
type TrackPole=(a:THREE.Vector3,b:THREE.Vector3,r:number,color:string)=>THREE.Mesh;
// The flat shared approach uses 0.0005 scene units of square-end overlap
// on each span. Fit every bend where the outside edge would leave a wedge,
// including gaps shorter than a single simulation step. Leave the turnout,
// the continuing F line and all graded segments on their original ends.
const fittedJoinTurns=new Map<number[],number>();
export const folsomSwitchIndices=portal.sections[0][0].map(([x,z],road)=>{
  const line=trackCenterlines[road];
  const joint=line.findIndex(p=>Math.hypot(p[0]-x,p[1]-z)<.0001);
  if(joint<1)throw new RangeError('Missing Folsom turnout');
  return joint;
});
for(const [road,joint] of folsomSwitchIndices.entries()){
  const line=trackCenterlines[road];
  for(let i=1;i<joint;i++){
    const [a,p,b]=line.slice(i-1,i+2);
    const dx=p[0]-a[0],dz=p[1]-a[1],ex=b[0]-p[0],ez=b[1]-p[1];
    // Signed tan(turn/2) at the intersection of the two parallel offsets.
    const turn=(dx*ez-dz*ex)/(Math.hypot(dx,dz)*Math.hypot(ex,ez)+dx*ex+dz*ez);
    if(Math.abs(turn)*(streetcarTrack.gauge/2+streetcarTrack.railHead)>.0005)fittedJoinTurns.set(p,turn);
  }
}

function fitRailEnds(rail:THREE.Mesh,length:number,offset:number,start?:number,end?:number){
  if(start===undefined&&end===undefined)return;
  const positions=rail.geometry?.getAttribute('position');
  if(!positions)return;
  for(let j=0;j<positions.count;j++){
    const forward=positions.getZ(j)>0,turn=forward?end:start;
    if(turn===undefined)continue;
    // Local +X points against the builder's offset normal. Fit each head
    // edge separately and retain the square-end overlap at every other end.
    const along=(offset-positions.getX(j))*turn;
    positions.setZ(j,forward?length/2-along:-length/2+along);
  }
  rail.geometry.computeVertexNormals();
}

export function buildStreetcarTrack(box:TrackBox,pole:TrackPole){
  const {gauge,railHead,wireRise}=streetcarTrack;
  for(let line=0;line<gradedTracks.length;line++){
    const original=trackCenterlines[line],track=gradedTracks[line];
    let nextSupport=0;
    for(let i=1;i<track.length;i++){
      const [x,z]=track[i],[a,b]=track[i-1],dx=x-a,dz=z-b,len=Math.hypot(dx,dz);
      if(len<.001)continue;
      const nx=-dz/len,nz=dx/len,y0=waterfrontRailTop(a),y1=waterfrontRailTop(x),wireY=y1+wireRise;
      for(const sign of [-1,1]){
        const offset=sign*(gauge+railHead)/2;
        const rail=box(railHead,.009,Math.hypot(len,y1-y0)+(x>-10&&a< -5?.004:.001),(a+x)/2+offset*nx,(y0+y1)/2-.0045,(b+z)/2+offset*nz,'#909991');
        fitRailEnds(rail,len,offset,fittedJoinTurns.get(track[i-1]),fittedJoinTurns.get(track[i]));
        rail.name='Running rail';rail.rotation.order='YXZ';rail.rotation.y=Math.atan2(dx,dz);rail.rotation.x=-Math.atan2(y1-y0,len);
      }
      pole(new THREE.Vector3(a,y0+wireRise,b),new THREE.Vector3(x,wireY,z),contactRadius,'#53645e').name='Contact wire';
      nextSupport-=len;
      if(nextSupport<=0){
        nextSupport=1.8;
        // The two stop_position nodes sit under the Ferry Terminal roofs;
        // the intervening rail-crossing nodes are in the pedestrian crossing.
        // The contact wire continues across them on the span-wire system.
        if(Math.abs(x+.228)<.012||(original===trackCenterlines[0]&&x>.70&&x<3.1)||(original===trackCenterlines[1]&&x> -3.57&&x< -1.22))continue;
        // One cantilever per track, on the outside of the pair.
        const side=original===trackCenterlines[0]?1:-1;
        const sx=x+nx*side*.25,sz=z+nz*side*.25;
        // ET-14.0 and the 2024 aerial put the Howard rail opening between
        // the existing median standards (plate u=4068 and 4351). Keep the
        // turn and its crosswalk clear of procedural cantilever feet.
        const howardU=(sx+56)*132;
        if(howardU>4068&&howardU<4351)continue;
        pole(new THREE.Vector3(sx,.032+(sx>64?northWaterfrontGrade(sx)-.054:0),sz),new THREE.Vector3(sx,wireY+.04,sz),.0055,'#345564');
        pole(new THREE.Vector3(sx,wireY+.035,sz),new THREE.Vector3(x,wireY,z),.0028,'#345564');
      }
    }
  }
}
