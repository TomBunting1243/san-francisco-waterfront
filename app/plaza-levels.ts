// The B23 3.40 m upper walk is the local datum used by the Four Center dining floor.
export const upperPlazaY=.163;

// World-Z profile beneath the artist racks at the south end of the upper apron.
export const southApron={topZ:-8.38,walkZ:-7.5125,walkY:.139};
export function artistRackGround(z:number){
  const t=Math.max(0,Math.min(1,(z-southApron.topZ)/(southApron.walkZ-southApron.topZ)));
  return upperPlazaY+t*(southApron.walkY-upperPlazaY);
}
