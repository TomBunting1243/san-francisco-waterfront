// Port district nomination, pp. 106–107: eight separate square clerestories.
// USGS 2023 B23 upper returns, checked against the 2024 City orthophoto.
// Bounds in metres: station inland / offset inboard from the north bay corner.
// Cap elevation is relative to the nearby loading apron in the same point cloud.
const caps=[
  [18.52,29.27,13.54,24.21,11.87],[46.02,56.81,13.49,24.15,11.83],
  [73.50,84.25,13.52,24.17,11.84],[101.00,111.78,13.47,24.08,11.84],
  [128.53,139.32,13.43,24.07,11.87],[155.97,166.74,13.35,24.03,11.87],
  [183.55,194.21,13.32,24.01,11.85],[211.02,221.75,13.28,23.94,11.86],
];
type Ink=readonly [number,number,number];
type Surface={
  vertex(x:number,y:number,z:number,color:Ink):number;
  quad(a:number,b:number,c:number,d:number):void;
};
const glass:Ink=[75,86,84],frame:Ink=[143,140,127],cap:Ink=[155,152,138];
const span=Math.hypot(4.88,12.85),ux=-4.88/span,uz=-12.85/span;
export function addPier31RoofMonitors(surface:Surface){
  function vertex(s:number,t:number,y:number,tone:Ink){
    return surface.vertex(96.07+.06*(ux*s+uz*t),y,10.06+.06*(uz*s-ux*t),tone);
  }
  for(const [a,b,l,r,height] of caps){
    // Seat the curb below the pitched roof on all four sides.
    const shellRoof=.571,top=.04+.06*height,head=top-.013,sill=.606;
    const corners=[[a,l],[b,l],[b,r],[a,r]];
    const ids=corners.map(([s,t])=>vertex(s,t,top,cap));
    surface.quad(ids[0],ids[1],ids[2],ids[3]);
    for(let i=0;i<4;i++){
      const [s,t]=corners[i],[nextS,nextT]=corners[(i+1)%4];
      const at=(u:number,y:number,tone:Ink)=>vertex(s+(nextS-s)*u,t+(nextT-t)*u,y,tone);
      const panel=(lo:number,hi:number,y:number,h:number,tone:Ink)=>
        surface.quad(at(lo,y,tone),at(hi,y,tone),at(hi,h,tone),at(lo,h,tone));
      panel(0,1,shellRoof,sill,frame);
      panel(0,1,head,top,frame);
      // Two broad glazed fields, separated by a central upright in the bay photograph.
      panel(0,.06,sill,head,frame);panel(.06,.48,sill,head,glass);
      panel(.48,.52,sill,head,frame);panel(.52,.94,sill,head,glass);
      panel(.94,1,sill,head,frame);
    }
  }
}
