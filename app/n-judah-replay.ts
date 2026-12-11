import {Quaternion,Vector3,type Mesh} from 'three';
import route from '../public/data/n-judah-route.json' with {type:'json'};
import portal from '../public/data/folsom-portal.json' with {type:'json'};
import {landscapeStages} from './landscape.ts';
import {createNJudahSurface,kingCrossingRoadGeometry} from './n-judah-surface.ts';
import {createJudahSurfaceSampler} from './n-judah-surface-sampler.ts';
import {createJudahRoutePose} from './n-judah-route.ts';
import {createJudahLRV4,lrv4Dimensions} from './n-judah-lrv4.ts';
import {placeJudahLRV4} from './n-judah-placement.ts';
import type {JudahTracks} from './n-judah-operation.ts';

// Plan registration only. Never derive underground track height from these XZs.
const tracks:JudahTracks={west:points(route.west),east:points(route.east),
  kingApproach:points(route.kingApproach),kingReturn:points(route.kingReturn)};
function points(path:number[][]):[number,number][]{
  return path.map(([x,z])=>[x,z]);
}

function bind(parts:readonly Mesh[]){
  function single(name:string){
    const matches=parts.filter(m=>m.name===name);
    if(matches.length!==1)throw new RangeError('Expected exactly one '+name);
    return matches[0];
  }
  return createJudahSurfaceSampler(tracks,
    [single('King Street running rails'),...parts.filter(m=>m.name==='Running rail')],
    [single('King Street contact wires'),...parts.filter(m=>m.name==='Contact wire')],
    single('Folsom Portal ramp and tracks'));
}

// The cap closes at a skewed face. A supported leading axle alone does not
// keep the cab and coupler in front of it. Bound the whole A half-car in
// the face normal, using the actual pitched section orientation.
const [a,b]=portal.sections[2].at(-1)!;
const normal=new Vector3(a[1]-b[1],0,b[0]-a[0]).normalize();
const rear=new Vector3(a[0],0,a[1]);
function reachesClosure(car:ReturnType<typeof createJudahLRV4>){
  const local=normal.clone().applyQuaternion(car.sections.A.quaternion.clone().invert());
  const extent=Math.abs(local.x)*lrv4Dimensions.width/2+
    Math.max(0,local.z)*lrv4Dimensions.lengthOverCouplers/2+
    Math.max(0,local.y)*lrv4Dimensions.maxCollector;
  return rear.clone().sub(car.root.position).dot(normal)<=extent*lrv4Dimensions.sceneUnitsPerMetre;
}

/** Offline, opt-in city assembly. Pass accumulated simulation seconds. A hold
 * has no eye and hides the car, including after seeking from a valid frame.
 * The normal city and its cached vignettes never instantiate this study. */
export function createJudahSurfaceStudy(){
  const poseAt=createJudahRoutePose(tracks),car=createJudahLRV4();
  let physical:ReturnType<typeof bind>|undefined;
  const stages=landscapeStages(undefined,{
    surface:createNJudahSurface(),crossing:kingCrossingRoadGeometry,
    bind(parts){physical=bind(parts);},
  });
  let step=stages.next();
  while(!step.done)step=stages.next();
  if(!physical)throw new Error('Missing pre-bake Judah surfaces');
  const city=step.value,trackAt=physical;
  car.root.visible=false;
  city.root.add(car.root);
  function sample(seconds:number){
    car.root.visible=false;
    const pose=poseAt(seconds),track=trackAt(pose);
    const hold=(reason:string)=>({status:'held' as const,pose,reason});
    if(!track)return hold('Outside authored track');
    // Conservative union of the registered full-body overlaps with solid
    // shelter records 90 and 91, rounded out to whole metres from reversal.
    if(pose.track==='kingReturn'&&pose.chainageM>=317&&pose.chainageM<=374)
      return hold('Fourth and King shelters');
    let fit;
    try{fit=placeJudahLRV4(car,pose,track);}
    catch(error){
      if(error instanceof RangeError)return hold(error.message);
      throw error;
    }
    if(reachesClosure(car))return hold('Folsom rear closure');
    car.root.visible=true;
    // Do not parent a camera under the car's 0.06 scene scale.
    return {status:'placed' as const,pose,fit,
      position:fit.eye.getWorldPosition(new Vector3()),
      orientation:fit.eye.getWorldQuaternion(new Quaternion())};
  }
  return {city,car,sample};
}
