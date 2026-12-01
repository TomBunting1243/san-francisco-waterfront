import {howardBealePlate} from './howard-beale-through.ts';
import {signalPeriod} from './waterfront-signals.ts';

// JackPav, KartaView 10052/1849 (2016-07-20), shows pedestrians here
// while the southbound face is red. Crossing times below are simulated.
// Longitudinal section of the rendered north zebra at primary plate v149.
// The two warning aprons belong to curb runs 3827193 and -202401.
// Ordinates are scene elevations; stations here are plate pixels (7 per metre).
const section=[
  [797,.045],[801,.04337],[802,.04323],[803,.04278],[805,.04097],
  [816,.03354],[818.65,.0315],[820,.0315],[822,.03171],[824.25,.0322],[824.4,.03124],
  [827,.031],[901.25,.031],[901.6,.032],[906,.0315],[907.4,.0315],[919,.04037],
  [921,.0428],[923,.0436],[925,.04476],[927,.045],
];
function elevation(u:number){
  if(u<=section[0][0]||u>=section[section.length-1][0])return .045;
  const i=section.findIndex(([station])=>station>=u);
  const [a,lo]=section[i-1],[b,hi]=section[i];
  return lo+(hi-lo)*(u-a)/(b-a);
}

const westWait=793,eastWait=930,span=(eastWait-westWait)/7;
const pace=1.32,ease=.8,excursion=24,turnSeconds=3;
const duration=(meters:number)=>meters/pace+ease;
function traveled(t:number,length:number){
  const left=duration(length)-t;
  if(t<ease)return pace*t*t/(2*ease);
  if(left<ease)return length-pace*left*left/(2*ease);
  return pace*(t-ease/2);
}

export function bealeNorthCrossing(time:number){
  // WALK begins at phase zero on the Park Tower head. Alternate directions
  // each cycle, returning on foot to the waiting position before the next WALK.
  const local=time-3.75,trip=Math.floor(local/signalPeriod);
  const age=local-trip*signalPeriod,eastward=trip%2===0;
  const outbound=duration(span+excursion),home=age-outbound-turnSeconds;
  let distance:number,turn=0,standing=false;
  if(age<outbound)distance=traveled(age,span+excursion);
  else if(home<0){
    distance=span+excursion;standing=true;
    turn=Math.PI*(age-outbound)/turnSeconds;
  }else{
    distance=span+excursion-traveled(Math.min(home,duration(excursion)),excursion);
    turn=Math.PI;standing=home>=duration(excursion);
  }
  const station=eastward?distance:span-distance;
  // Continue around Park Tower onto its eastern Beale sidewalk. The straight
  // northbound section stays east of the planted beds and the signal pole.
  const bendStart=(929-westWait)/7,radius=4.4,after=Math.max(0,station-bendStart);
  const angle=Math.min(Math.PI/2,after/radius);
  const u=westWait+7*(Math.min(station,bendStart)+radius*Math.sin(angle));
  const v=149-7*(radius*(1-Math.cos(angle))+Math.max(0,after-radius*Math.PI/2));
  const [x,z]=howardBealePlate(u,v);
  const [aheadX,aheadZ]=howardBealePlate(u+Math.cos(angle),v-Math.sin(angle));
  return {x,z,y:elevation(u),heading:Math.atan2(aheadZ-z,aheadX-x)+(eastward?0:Math.PI)+turn,standing};
}
