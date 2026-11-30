import {plazaPoint} from './fremont-station-frame.ts';

// Exhibit A (TJPA/SFMTA agreement, PDF p98) marks opposing city signal
// locations beside the central zebra. The west station is fitted behind the
// modeled curb on its Mission-side flare. Heights are the actual paved seats.
// Omit "side" to build each pole once in the existing pedestrian-housing batch.
const west=plazaPoint(-10.30,-2.75,.12906);
const island=plazaPoint(10.35,-.77,.15);

function head(from:typeof west,to:typeof west){
  const [x,y,z]=from;
  return {x,y,z,angle:Math.atan2(to[0]-x,to[2]-z),interiorCrossing:true as const};
}
export const fremontInteriorPedestrianHeads=[head(west,island),head(island,west)];

// Illustrative controller. SFMTA's 2018 pedestrian timing presentation uses
// 3 ft/s for clearance. Twenty seconds covers the ~17 m curb-to-island path.
// Reserve the whole walk and clearance before the Route 38 crosses the zebra.
export const fremontCrossingPeriod=75;
const walkEnd=8,clearanceEnd=28;
const coachApproach=143,coachClear=177;
export function fremontCrossingCycleStart(elapsed:number){
  return Math.floor(elapsed/fremontCrossingPeriod)*fremontCrossingPeriod;
}
export function fremontCrossingPhase(elapsed:number,coachAge?:number){
  const t=elapsed-fremontCrossingCycleStart(elapsed);
  if(t>=clearanceEnd)return 'stop';
  if(coachAge!==undefined&&coachAge>=0){
    const ageAtStart=coachAge-t;
    if(ageAtStart<coachClear&&ageAtStart+clearanceEnd>coachApproach)return 'stop';
  }
  return t<walkEnd?'walk':'clearance';
}

type Phase=ReturnType<typeof fremontCrossingPhase>;
function indication(phase:Phase,seconds:number,hand:boolean){
  return Object.freeze({phase,seconds,hand,key:2+seconds*4+Number(hand)*2+Number(phase==='walk')});
}
const walk=indication('walk',0,false),stop=indication('stop',0,true);
const flashing=Array.from({length:clearanceEnd-walkEnd},(_,i)=>
  [indication('clearance',i+1,false),indication('clearance',i+1,true)]);
export function fremontCrossingIndication(elapsed:number,coachAge?:number){
  const phase=fremontCrossingPhase(elapsed,coachAge);
  if(phase==='walk')return walk;
  if(phase==='stop')return stop;
  const t=elapsed-fremontCrossingCycleStart(elapsed);
  return flashing[Math.ceil(clearanceEnd-t)-1][Number(t%1<.5)];
}
