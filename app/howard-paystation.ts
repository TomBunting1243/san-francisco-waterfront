import type {FacadePoint} from './facade-panels.ts';

// SFMTA 470-03003, MacKay Tango. Move the inventory point 0.38 m onto
// the level surveyed sidewalk, clear of the driveway seam. The controls
// face the sidewalk; their individual sizes are fitted to SFMTA's photo.
export const howardPaystation={u:496,v:296.5,width:.315,depth:.349,height:1.359,grade:.045} as const;
export function howardPaymentPoint(u:number,v:number,height=0):FacadePoint{
  return [-27.00800104+.0012973094*u-.0084729829*v,.045+.06*height,
    -33.37263659+.0084728164*u+.001296584*v];
}
type PanelBatch={quad:(a:FacadePoint,b:FacadePoint,c:FacadePoint,d:FacadePoint,ink:string)=>void};
export function appendHowardPaystation(batch:PanelBatch){
  const {u,v,width,depth,height}=howardPaystation;
  const point=(across:number,h:number,out:number)=>howardPaymentPoint(u+7*across,v+7*out,h);
  const l=-width/2,r=width/2,front=depth/2,back=-front;
  function face(x0:number,x1:number,h0:number,h1:number,d:number,color:string){
    batch.quad(point(x0,h0,d),point(x1,h0,d),point(x1,h1,d),point(x0,h1,d),color);
  }
  // Two weatherproof access doors below the rounded control panel. The
  // manufacturer specifies the complete freestanding cabinet height.
  face(l,r,0,height,front,'#404645');
  face(r,l,0,height,back,'#535956');
  batch.quad(point(l,0,back),point(l,0,front),point(l,height,front),point(l,height,back),'#555b59');
  batch.quad(point(r,0,front),point(r,0,back),point(r,height,back),point(r,height,front),'#464c4b');
  batch.quad(point(l,height,front),point(r,height,front),point(r,height,back),point(l,height,back),'#737872');
  const fascia=front+.0010,keys=front+.0025;
  face(-.147,.147,.866,1.289,fascia,'#bfc3b9');
  batch.quad(point(-.147,1.289,fascia),point(.147,1.289,fascia),
    point(.102,1.324,fascia),point(-.102,1.324,fascia),'#bfc3b9');
  face(-.114,.114,1.262,1.29,keys,'#a0b57b');
  face(-.119,-.008,1.108,1.235,keys,'#384545');
  face(-.111,-.016,1.119,1.222,keys+.001,'#7a9194');
  face(.013,.117,1.036,1.235,keys,'#575d57');
  for(let y=0;y<6;y++)for(let x=0;x<4;x++){
    const left=.02+.024*x,bottom=1.043+.03*y;
    face(left,left+.019,bottom,bottom+.020,keys+.001,'#b5b6a7');
  }
  face(-.118,-.01,1.043,1.076,keys,'#405659');
  face(-.118,-.059,.916,1.006,keys,'#374762');
  face(-.043,.017,.931,1.001,keys,'#292f2d');
  face(.036,.119,.913,1.004,keys,'#2e3532');
  face(-.122,.126,.784,.843,keys,'#bac1bb');
  face(-.135,.135,.416,.422,keys,'#343a38');
  // Road-facing information decal: dark hours header, pale text field
  // and green payment band. No rate, period or location number is inferred.
  face(.121,-.121,.970,1.253,back-.001,'#dedfd4');
  face(.121,-.121,1.165,1.253,back-.002,'#343a38');
  face(.121,-.121,1.015,1.078,back-.002,'#8eae62');
}
