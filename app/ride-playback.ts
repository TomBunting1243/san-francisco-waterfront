import type {RideMode} from './driver-rides';

export const rideRates=[1,2,4,8] as const;
export type RideRate=typeof rideRates[number];
export type Ride={mode:RideMode;paused:boolean;rate:RideRate};

// Frame timestamps and control changes use the same monotonic clock. Settle
// the old rate before applying the new one, including changes between frames.
export function createRideClock(duration:number){
  let seconds=0,lastMs=0,rate:RideRate|0=0;
  return {
    sample(nowMs:number,nextRate:RideRate|0){
      // Keep the renderer's 120 ms stall cap and never count an interval twice
      // when an animation frame timestamp precedes a just-committed UI change.
      const delta=Math.min(Math.max(0,nowMs-lastMs)/1000,.12);
      seconds=Math.min(duration,seconds+delta*rate);
      lastMs=Math.max(lastMs,nowMs);
      rate=nextRate;
      return seconds;
    }
  };
}
