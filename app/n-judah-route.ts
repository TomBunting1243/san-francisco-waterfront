import {createJudahPose, type JudahTracks} from './n-judah-operation.ts';
import {fitJudahSurfaceSeam} from './n-judah-surface-axis.ts';

/** Construct once from the two directional service lines and the equipment
 * paths. Sample with the shared accumulated ride time (simulation seconds).
 * x/z locate the body datum; bodyForward points to A even when B is active. */
export function createJudahRoutePose(tracks: JudahTracks) {
  return createJudahPose({
    west: fitJudahSurfaceSeam('west', tracks.west),
    east: fitJudahSurfaceSeam('east', tracks.east),
    kingApproach: tracks.kingApproach,
    kingReturn: tracks.kingReturn,
  });
}
