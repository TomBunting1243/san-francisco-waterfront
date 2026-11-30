import type {FacadePoint} from './facade-panels.ts';

// Local metres along the Transit Center toward Beale and across it toward Howard.
const ex=.15135,ez=Math.sqrt(1-ex*ex),scale=.06,grade=.031;
const ox=-22.938495,oz=-32.902787;
export function plazaPoint(s:number,d:number,h:number):FacadePoint{
  return [ox+scale*(s*ex-d*ez),grade+scale*h,oz+scale*(s*ez+d*ex)];
}
export function plazaPlan([x,z]:number[]):[number,number]{
  return [((x-ox)*ex+(z-oz)*ez)/scale,((z-oz)*ex-(x-ox)*ez)/scale];
}
