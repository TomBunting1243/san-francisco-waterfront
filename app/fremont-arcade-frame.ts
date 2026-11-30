import type {FacadePoint} from './facade-panels.ts';

export const grade=.045,pitch=6.10;
// Local metres from the Fremont/Howard street-wall intersection. The 2023
// returns put the Fremont wall at plate x 205–208, Howard at y 311. The
// city roof outline includes overhangs and cannot serve as the shopfront.
export function arcadePoint(s:number,t:number,h:number):FacadePoint{
  const x=206+7*t,y=311+7*s;
  return [-27.00800104+.0012973094*x-.0084729829*y,grade+h*.06,-33.37263659+.0084728164*x+.0012965840*y];
}

// The 2017 Colliers and 2026 JLL plans put a short stair along Fremont just
// south of the first internal pier. Street grade climbs toward the lobby.
// Express the porch's relative reveal over the city's level sidewalk datum.
export const stairStart=pitch,going=.33,risers=5,stairEnd=stairStart+going*risers;
const rise=.15;
export const lobbyLanding=6*pitch;
export function porchHeight(s:number){
  if(s<stairStart||s>=lobbyLanding)return 0;
  if(s<stairEnd)return rise*(1+Math.floor((s-stairStart)/going+1e-8));
  return rise*risers*(lobbyLanding-s)/(lobbyLanding-stairEnd);
}

// A walker's centre of mass travels smoothly between the tread elevations.
export function arcadeWalkingHeight(s:number){
  const step=(s-stairStart)/going+.5;
  if(step<=0||step>=risers)return porchHeight(s);
  const i=Math.floor(step),u=step-i;
  return rise*(i+u*u*(3-2*u));
}
