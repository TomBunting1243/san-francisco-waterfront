import {ferryEntryX,ferryTowerZ} from './ferry-portico-access.ts';

/** From the plaza, the clock lines up with the bay and the eastern suspension towers. */
export const openingCamera = {
  yaw: 3.145,
  zoom: 1,
  target: [0, .83, 0] as const,
  desktop: { focalLength: 21.5, elevation: 1.13, distance: 9.6 },
  portrait: { focalLength: 19.5, elevation: 1.13, distance: 9.6 },
  mobile: { focalLength: 18, elevation: 1.13, distance: 9.6 },
};

export function openingLens(width: number, height: number) {
  const lens = width < 650 ? openingCamera.mobile
    : width < 950 && height > width * 1.2 ? openingCamera.portrait
    : openingCamera.desktop;
  // A wider window reveals more of the waterfront on either side. Keep the
  // vertical angle wide enough for both the flag and the paving below it.
  const aspect = width / Math.max(1, height);
  return aspect > 16 / 9 ? { ...lens, focalLength: lens.focalLength * (16 / 9) / aspect } : lens;
}

export function openingYaw(width: number, height: number) {
  if(width<650)return 3.10;
  return width < 950 && height > width * 1.2 ? 3.125 : openingCamera.yaw;
}

/** Rotate about the visitor's focus with a fixed radius and the chosen pitch. */
export function orbitOffset(lens:{elevation:number;distance:number},yaw:number,tilt:number,out:{set(x:number,y:number,z:number):unknown}){
  const pitch=Math.atan2(lens.elevation,lens.distance)+tilt;
  const radius=Math.hypot(lens.elevation,lens.distance),run=radius*Math.cos(pitch);
  out.set(Math.sin(yaw)*run,Math.sin(pitch)*radius,Math.cos(yaw)*run);
}

export type CameraAxis = { value: number; velocity: number };

/** Critically damped motion settles without a spring bounce, regardless of frame rate. */
export function dampCameraAxis(axis: CameraAxis, destination: number, dt: number, response = 4, immediate = false) {
  if (immediate) { axis.value = destination; axis.velocity = 0; return axis.value; }
  const change = axis.value - destination;
  const step = (axis.velocity + response * change) * dt;
  const decay = Math.exp(-response * dt);
  axis.value = destination + (change + step) * decay;
  axis.velocity = (axis.velocity - response * step) * decay;
  return axis.value;
}

// Explore's orbit focus follows the mapped waterfront street from the King
// Street junction to Jefferson. Its wider central sections include the
// promenade and Market plaza, with a separate spur onto the timber pier.
const promenadeSlices = [
  [-90.844,-32.6,-30.9],[-85,-29.5,-26.3],[-80,-25.3,-22],[-75,-21.1,-17.8],
  [-70,-16.9,-13.5],[-65,-12.8,-9.4],[-60,-8.7,-5.5],[-55,-6,-2.7],
  [-53.7,-5.8,.15],[-48,-5.1,.5],[-39,-5.6,.8],[-31,-6.1,1.2],[-20,-4.8,1.3],
  [-12,-5.6,1.5],[-7,-10.6,2.2],[5,-11.1,2.2],[10,-6.3,1.7],[18,-5.7,1.5],[27.7,-5.1,1.6],
  [30,-5,-1.5],[36,-4.8,-1.25],[49,-4.55,-1],[62,-4.2,-.85],
  [74,-4.2,-.8],[80,-5.4,-1.9],[86,-6.65,-3.1],[92,-7.85,-4.5],
  [98,-10,-6.6],[104,-12.4,-9.7],[105.623,-12.9,-10.4],
  // Registered City centerlines and public sidewalk sections to Jefferson/Powell.
  [106.000, -12.122, -10.168],
  [106.930, -11.992, -10.727],
  [108.200, -12.930, -11.467],
  [109.000, -13.266, -11.934],
  [110.000, -13.686, -12.436],
  [111.000, -14.105, -12.929],
  [112.000, -14.525, -13.421],
  [113.000, -14.945, -13.914],
  [114.000, -15.364, -14.406],
  [115.000, -15.784, -14.899],
  [116.000, -16.320, -15.392],
  [117.000, -17.514, -15.942],
  [118.000, -18.514, -16.249],
  [119.000, -19.514, -17.022],
  [120.000, -20.515, -18.049],
  [121.000, -21.515, -19.074],
  [122.000, -22.487, -20.102],
  [123.000, -23.400, -21.134],
  [124.000, -24.313, -21.720],
  [125.000, -25.227, -23.982],
  [126.000, -26.140, -24.920],
  [127.000, -27.053, -25.861],
  [128.000, -27.966, -26.807],
  [129.000, -28.879, -27.754],
  [129.945, -29.274, -28.649],
];
const clampTo=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
function boundPromenade(x:number,z:number){
  const u=clampTo(x,promenadeSlices[0][0],promenadeSlices[promenadeSlices.length-1][0]);
  const i=promenadeSlices.findIndex(p=>p[0]>=u);
  const [ax,az,aq]=promenadeSlices[Math.max(0,i-1)],[bx,bz,bq]=promenadeSlices[i];
  const t=bx===ax?0:(u-ax)/(bx-ax);
  const mainZ=clampTo(z,az+(bz-az)*t,aq+(bq-aq)*t);
  return {x:u,z:mainZ};
}

const pierEntryZ=-.115,pierExitZ=-.24;
// Center-connected slices of the modeled Pier 7 guard, with .025 clearance
// and a .20 maximum side grade across its concave shoulders. Store the
// fitted stations here so the opening camera does not load the city map.
const pierFocusSlices = [
  [.02,27.104786,27.466258],
  [5.450518,27.106702,27.465301],
  [5.461710,27.104464,27.465299],
  [6.16,26.964806,27.604957],
  [6.17,26.966703,27.605139],
  [6.880014,27.108706,27.463136],
  [6.884154,27.108702,27.462308],
  [13.580224,27.101678,27.453286],
  [13.592368,27.099249,27.453270],
  [14.45,26.927722,27.624796],
] as const;
function pierFocusX(x:number,z:number){
  for(let i=1;i<pierFocusSlices.length;i++){
    const [end,left,right]=pierFocusSlices[i];
    if(z>end)continue;
    const [start,prevLeft,prevRight]=pierFocusSlices[i-1];
    const t=Math.max(0,(z-start)/(end-start));
    return clampTo(x,prevLeft+t*(left-prevLeft),prevRight+t*(right-prevRight));
  }
  const [,left,right]=pierFocusSlices[pierFocusSlices.length-1];
  return clampTo(x,left,right);
}
function boundPier(x:number,z:number){
  return {x:pierFocusX(x,z),z:clampTo(z,-.94,14.45)};
}
export function boundWaterfrontFocus(x:number,z:number){
  const main=boundPromenade(x,z),pier=boundPier(x,z);
  return Math.hypot(x-main.x,z-main.z)<=Math.hypot(x-pier.x,z-pier.z)?main:pier;
}

// A replacement focus has no travel history. Recognize points on the fitted
// stem and legacy lateral head positions when initializing the branch.
export function initialPierFocus(x:number,z:number){
  return z>=pierEntryZ && z<=14.45 && (pierFocusX(x,z)===x ||
    (z>boundPromenade(x,z).z && x>=26.91 && x<=27.66));
}

export function moveWaterfrontFocus(x:number,z:number,yaw:number,forward:number,strafe:number,dt:number,onPier:boolean){
  const distance=5.2*dt/Math.max(1,Math.hypot(forward,strafe));
  const dx=distance*(strafe*Math.cos(yaw)-forward*Math.sin(yaw));
  const dz=-distance*(forward*Math.cos(yaw)+strafe*Math.sin(yaw));
  const limit=Math.hypot(dx,dz);
  let usePier=onPier;
  if(!onPier && z+dz>=pierEntryZ && dz>Math.abs(dx)){
    if(z>pierEntryZ){
      // Alongshore travel can reach the aligned mouth before the turn.
      usePier=z<=14.45 && pierFocusX(x,z)===x;
    }else{
      const crossingX=x+dx*(pierEntryZ-z)/dz;
      usePier=crossingX>=27.065 && crossingX<=27.42;
    }
  }
  const fit=(t:number)=>{
    if(!usePier)return boundPromenade(x+dx*t,z+dz*t);
    const end=boundPier(x+dx*t,z+dz*t);
    // A 120 ms turn can cut across the inside rail even with both ends
    // on timber. Project each crossed shoulder back to the endpoint, using
    // .023 of the fitted .025 inset and retaining .002 at the rail.
    for(const [station,left,right] of pierFocusSlices){
      if(station<=Math.min(z,end.z)||station>=Math.max(z,end.z))continue;
      const scale=(end.z-z)/(station-z);
      end.x=clampTo(end.x,x+(left-.023-x)*scale,x+(right+.023-x)*scale);
    }
    return end;
  };
  const finish=(point:{x:number;z:number})=>({...point,onPier:onPier ? point.z>pierExitZ : usePier && point.z>=pierEntryZ});
  const next=fit(1);
  if(Math.hypot(next.x-x,next.z-z)<=limit+1e-9)return finish(next);
  // Following a diagonal boundary must not make a step faster than free travel.
  let lo=0,hi=1;
  for(let i=0;i<20;i++){
    const mid=(lo+hi)/2,point=fit(mid);
    if(Math.hypot(point.x-x,point.z-z)<=limit)lo=mid;else hi=mid;
  }
  const point=fit(lo);
  // An old outer-head focus can start outside the fitted lane. Recover
  // over multiple frames if its sideways correction exceeds one step.
  if(lo===0){
    const gap=Math.hypot(point.x-x,point.z-z);
    if(gap>limit)return finish({x:x+(point.x-x)*limit/gap,z:z+(point.z-z)*limit/gap});
  }
  return finish(point);
}

// The point is the centre of the street dial, at the outside of its bronze bezel.
const westDial=[ferryEntryX,2.035,ferryTowerZ-.324-.022] as const;
export const clockArrivalDuration=2800;
export function clockArrivalFraming(width:number,height:number){
  const lens=openingLens(width,height),yaw=openingYaw(width,height);
  const sin=Math.sin(yaw),cos=Math.cos(yaw);
  const pitch=Math.atan2(lens.elevation,lens.distance),up=Math.sin(pitch),forward=Math.cos(pitch);
  const dx=westDial[0]-lens.distance*sin,dy=westDial[1]-openingCamera.target[1]-lens.elevation,dz=westDial[2]-lens.distance*cos;
  const along=dx*sin+dz*cos,depth=-along*forward-dy*up;
  const pixels=lens.focalLength*Math.max(width,height)/35;
  return {x:pixels*(dx*cos-dz*sin)/depth,y:-pixels*(dy*forward-along*up)/depth,
    gain:.56*Math.min(width,height)*depth/(22*.3048*.06*pixels)};
}
// Interpolate focal length in log space. A film offset recentres the clock
// without rotating or translating the camera. At t=1 the original frustum is exact.
export function clockArrivalFrame(framing:ReturnType<typeof clockArrivalFraming>,t:number){
  const p=Math.max(0,Math.min(1,t)),smooth=p*p*(3-2*p);
  const gain=framing.gain**(1-smooth);
  const fraction=(gain-1)/(framing.gain-1);
  return {gain,shiftX:-framing.x*framing.gain*fraction,shiftY:-framing.y*framing.gain*fraction};
}
