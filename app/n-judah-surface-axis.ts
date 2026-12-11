import surface from '../public/data/n-judah-surface.json' with {type:'json'};
import waterfront from '../public/data/embarcadero-tracks.json' with {type:'json'};

type TrackPoint=readonly [number,number];
type Direction='west'|'east';

/** Replace only the King-to-waterfront seam in a directional service path.
 * Preserve all other service, subway and equipment coordinates and the clock.
 * Accept the registered path or an already fitted path, in service order. */
export function fitJudahSurfaceSeam(direction:Direction,service:readonly (readonly number[])[]):TrackPoint[]{
  const added=surface.paths[direction],common=waterfront.tracks[direction==='west'?0:1];
  const splice=[...added.slice(-3),common[1]];
  const step=direction==='west'?1:-1;
  const points:TrackPoint[]=service.map(([x,z])=>[x,z]);
  const near=(a:readonly number[],b:readonly number[])=>Math.hypot(a[0]-b[0],a[1]-b[1])<.0001;
  const first=points.findIndex(p=>near(p,splice[0]));
  const last=points.findIndex(p=>near(p,splice[3]));
  const span=(last-first)*step;
  if(first<0||last<0||(span!==2&&span!==3)||!near(points[last-step],common[0])||
      (span===3&&!near(points[first+step],splice[1])))
    throw new RangeError('King Street seam does not match the registered service direction');
  const fitted:TrackPoint[]=splice.map(([x,z])=>[x,z]);
  points.splice(Math.min(first,last),span+1,...(step===1?fitted:fitted.reverse()));
  return points;
}
