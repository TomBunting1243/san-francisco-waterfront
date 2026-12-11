import * as THREE from 'three';
import {FacadePanels,type FacadePoint} from './facade-panels.ts';

// South Beach Marina Apartments, lot 3789/028. These are the painted doubles
// rectangles (OSM ways 1090573220 and 1107148547), not the fence footprint.
const courts=[
  [[-83.19287,-39.24230],[-82.98192,-37.83584],[-83.83980,-39.14574]],
  [[-82.10354,-38.42582],[-81.89290,-37.01893],[-82.75046,-38.32925]],
] as const;

export function createMarinaTennisDeck(roofY:number,material:THREE.MeshStandardMaterial){
  const panels=new FacadePanels();
  for(const [i,[a,b,c]] of courts.entries()){
    function p(along:number,across:number,height:number):FacadePoint{
      return [a[0]+(b[0]-a[0])*along+(c[0]-a[0])*across,roofY+height*.06,
        a[1]+(b[1]-a[1])*along+(c[1]-a[1])*across];
    }
    const paint=(u:number,v:number,s:number,t:number,h:number,tint:string)=>
      panels.quad(p(u,v,h),p(u,t,h),p(s,t,h),p(s,v,h),tint);
    // The mapped winding seen from above is clockwise for increasing along,
    // across. Lift line paint just enough to separate packed depth surfaces.
    // Median interior RGB in the registered 2013 City orthophoto.
    paint(0,0,1,1,.008,i===0?'#847e79':'#7b7573');
    const alongWidth=.05/23.77,acrossWidth=.05/10.97;
    for(const u of [0,1-alongWidth])paint(u,0,u+alongWidth,1,.018,'#e0dfcf');
    const alley=1.37/10.97;
    for(const v of [0,alley,1-alley,1-acrossWidth])paint(0,v,1,v+acrossWidth,.018,'#e0dfcf');
    const service=6.40/23.77;
    for(const u of [.5-service,.5+service])paint(u,alley,u+alongWidth,1-alley,.018,'#e0dfcf');
    paint(.5-service,.5,.5+service,.5+acrossWidth,.018,'#e0dfcf');
    for(const [left,right,h0,h1] of [[-.083,.5,1.07,.914],[.5,1.083,.914,1.07]]){
      const a=p(.5,left,h0),b=p(.5,right,h1),c=p(.5,right,h1-.06),d=p(.5,left,h0-.06);
      panels.quad(a,b,c,d,'#d3d0c0');
      panels.quad(d,c,b,a,'#d3d0c0');
    }
    for(const v of [-.083,1.083]){
      const left=v-.003,right=v+.003;
      panels.quad(p(.5,left,0),p(.5,right,0),p(.5,right,1.07),p(.5,left,1.07),'#617170');
      panels.quad(p(.5,left,1.07),p(.5,right,1.07),p(.5,right,0),p(.5,left,0),'#617170');
    }
  }
  const mesh=panels.mesh(material);
  mesh.name='Marina Apartments rooftop tennis courts';
  return mesh;
}
