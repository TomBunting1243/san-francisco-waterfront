import {CubicInterpolant} from 'three';

// Outer left-turn lane from the 2024/2025 city orthophotos. Station is in
// metres from the I-80 fork. The first two points match the upstream ride.
// At the intersection the centre follows the curved guide 1.87 m inboard.
const centers=[
  [600,-36.6310003,-38.2394355],[610,-36.5455407,-37.6455441],
  [620,-36.4081,-37.0594],[630,-36.3262,-36.4644],[640,-36.2421,-35.8700],
  [650,-36.1565,-35.2759],[660,-36.0531,-34.6844],[670,-35.9470,-34.0933],
  [680,-35.8350,-33.5031],[690,-35.7339,-32.9112],[695,-35.6855,-32.6150],
  [699,-35.6461,-32.3781],[702,-35.6186,-32.2231],[706,-35.5660,-31.9559],
  [710,-35.4736,-31.7205],[714,-35.3221,-31.5156],[718,-35.1131,-31.3536],
  [720,-34.9930,-31.3040],[722,-34.8680,-31.2738],[724,-34.7431,-31.2597],
  [726.29,-34.5774,-31.2789],[730,-34.3925,-31.3058],[740,-33.9176,-31.3763],
  [745,-33.6139,-31.4228],
];
const lane=new CubicInterpolant(Float64Array.from(centers,r=>r[0]),
  Float64Array.from(centers.flatMap(([,x,z])=>[x,z])),2);
export function fremontTurnLane(station:number){
  const [x,z]=lane.evaluate(station);
  const [ax,az]=lane.evaluate(station-.1),[bx,bz]=lane.evaluate(station+.1);
  return {x,z,heading:-Math.atan2(bz-az,bx-ax)};
}
