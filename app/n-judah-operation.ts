// Local operational clock in seconds. Chainage locates one car-body datum on
// each directional reference line, including when the driver changes ends.
type Track = 'west' | 'east' | 'kingApproach' | 'kingReturn';
type Cab = 'A' | 'B';
type Point = readonly [number, number];
export type JudahTracks = Readonly<Record<Track, readonly Point[]>>;

const west = [[0,0,15240], [163,581.38,15237], [351,1167.8,17145],
  [600,1904.78,14510], [780,2906.09,17217]] as const;
const east = [[0,0,16992], [180,1028.98,14509], [409,1748.24,14506],
  [585,2328.77,15234], [780,2866.01,15239]] as const;

// Synthetic dwell and equipment-move times. Passenger times above are
// departure offsets from two independent M11 trips.
const dwell = 12;
type Phase = {start: number; end: number; track: Track; from: number; to: number;
  stop: number | null; cab: Cab};
const phases: Phase[] = [];
function add(seconds: number, track: Track, from: number, to: number, stop: number | null = null) {
  const start = phases.at(-1)?.end ?? 0;
  phases.push({start, end: start + seconds, track, from, to, stop,
    cab: track === 'east' || track === 'kingApproach' ? 'B' : 'A'});
}
function service(track: 'east' | 'west', stops: typeof east | typeof west) {
  for (let i = 1; i < stops.length; i++) {
    const [departure, metres, code] = stops[i];
    const [previous, from] = stops[i-1];
    add(departure - previous - dwell, track, from, metres);
    add(dwell, track, metres, metres, code);
  }
}
service('west', west);
// Instantaneous simulated transfer across the platform while both cars stand.
add(dwell, 'east', 0, 0, 16992);
service('east', east);
const approach = 337.57398433291456;
const back = 388.783166380148;
add(120, 'kingApproach', 0, approach);
add(dwell, 'kingApproach', approach, approach);
add(dwell, 'kingReturn', 0, 0);
add(138, 'kingReturn', 0, back);
add(dwell, 'west', 0, 0, 15240);
export const judahCycleSeconds = phases[phases.length-1].end;

export function judahOperation(seconds: number) {
  if (!Number.isFinite(seconds)) throw new RangeError('Expected finite replay seconds');
  const remainder = seconds % judahCycleSeconds;
  const wrapped = remainder < 0 ? remainder + judahCycleSeconds : remainder;
  const time = wrapped === judahCycleSeconds ? 0 : Math.abs(wrapped);
  const phase = phases.find(p => time < p.end)!;
  const duration = phase.end - phase.start;
  const u = (time - phase.start) / duration;
  const distance = phase.to - phase.from;
  return {track: phase.track, activeCab: phase.cab, stopCode: phase.stop,
    chainageM: phase.from + distance * u*u*(3-2*u),
    speedMps: distance * 6*u*(1-u) / duration};
}

// Pass west/east trackXZ and the two kingSimulatedLeadCab arrays in replay
// order. Each equipment path shares its service line's terminal coordinate
// (the supplied registration rounds service points to six decimals).
export function createJudahPose(tracks: JudahTracks) {
  function line(first: readonly Point[], second: readonly Point[]) {
    if (first.length < 2 || second.length < 2) throw new RangeError('Incomplete Judah track');
    const last = first[first.length-1];
    if (Math.hypot(last[0]-second[0][0], last[1]-second[0][1]) > 0.000001)
      throw new RangeError('Disconnected Judah track');
    const points = [...first, ...second.slice(1)];
    const metres = [0];
    for (let i = 1; i < points.length; i++) {
      const length = Math.hypot(points[i][0]-points[i-1][0], points[i][1]-points[i-1][1]) / 0.06;
      if (!(length > 0 && Number.isFinite(length))) throw new RangeError('Invalid Judah segment');
      metres.push(metres[i-1] + length);
    }
    const seam = metres[first.length-1], end = metres[metres.length-1];
    function point(m: number): Point {
      const s = Math.min(end, Math.max(0, m));
      let lo = 0, hi = metres.length-1;
      while (hi-lo > 1) {
        const mid = (lo+hi) >>> 1;
        if (metres[mid] < s) lo = mid;
        else hi = mid;
      }
      const f = (s-metres[lo]) / (metres[hi]-metres[lo]);
      return [points[lo][0]+f*(points[hi][0]-points[lo][0]),
        points[lo][1]+f*(points[hi][1]-points[lo][1])];
    }
    return {point, seam, end};
  }
  const inbound = line(tracks.east, tracks.kingApproach);
  const outbound = line(tracks.kingReturn, tracks.west);
  const paths = {
    east: [inbound, 0, inbound.seam, east[4][1]],
    kingApproach: [inbound, inbound.seam, inbound.end, approach],
    kingReturn: [outbound, 0, outbound.seam, back],
    west: [outbound, outbound.seam, outbound.end, west[4][1]]
  } as const;
  return (seconds: number) => {
    const state = judahOperation(seconds);
    const [path, start, end, registeredLength] = paths[state.track];
    // Account for centimetre-rounded service lengths. Use the joined path
    // for the heading chord so changing track keys cannot rotate the body.
    const m = start + state.chainageM / registeredLength * (end-start);
    const [x,z] = path.point(m);
    const before = path.point(m-1), after = path.point(m+1);
    const sign = state.activeCab === 'A' ? 1 : -1;
    const dx = after[0]-before[0], dz = after[1]-before[1];
    const norm = Math.hypot(dx,dz);
    return {...state, x, z, bodyForwardX: sign*dx/norm, bodyForwardZ: sign*dz/norm};
  };
}
