// USGS 2023 returns registered to DataSF 201006.0000093. Positions in
// the roof section are scene units, elevations are survey metres.
import {Earcut} from 'three/src/extras/Earcut.js';
import {pier33Floor} from './pier33-bulkhead.ts';

type Point=[number,number];
type Ink=readonly [number,number,number];
type Surface={
  vertex(x:number,y:number,z:number,ink:Ink):number;
  triangle(a:number,b:number,c:number):void;
  quad(a:number,b:number,c:number,d:number):void;
};
const length=Math.hypot(7.34,10.97),dx=7.34/length,dz=10.97/length;
const ridge=.915;
const elevation=(metres:number)=>pier33Floor+(metres-3.61)*.06;
const cross=(x:number,z:number)=>(x-95.83)*dz-(z+4.70)*dx;
const field=(t:number)=>elevation(13.04-.72*Math.abs(t-ridge));
export const pier33ShedDeck=elevation(3.76);
export const pier33ShedEdge=(x:number,z:number)=>field(cross(x,z));

export function addPier33ShedRoof(surface:Surface,points:number[],ink:Ink){
  const halves:Point[][]=[[],[]];
  const put=(p:Point,y:number)=>surface.vertex(p[0],y,p[1],ink);
  for(let i=0;i<points.length;i+=2){
    const j=(i+2)%points.length;
    const a:Point=[points[i],points[i+1]],b:Point=[points[j],points[j+1]];
    const u=cross(...a)-ridge,v=cross(...b)-ridge;
    halves[Number(u>0)].push(a);
    if(u*v<0){
      const f=u/(u-v),p:Point=[a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1])];
      for(const half of halves)half.push(p);
      // The original perimeter wall follows the chord. Close its gable.
      surface.triangle(put(b,pier33ShedEdge(...b)),put(a,pier33ShedEdge(...a)),put(p,field(ridge)));
    }
  }
  for(const ring of halves){
    const ids=ring.map(p=>put(p,pier33ShedEdge(...p)));
    const faces=Earcut.triangulate(ring.flat(),[]);
    for(let i=0;i<faces.length;i+=3)surface.triangle(ids[faces[i+2]],ids[faces[i+1]],ids[faces[i]]);
  }

  // Each station pair is an independent upper-return extent. The last
  // four continue beyond the retained street-end orthophoto crop.
  for(const [heel,toe,crest] of [
    [1.50,2.15,15.67],[3.16,3.81,15.65],[4.81,5.46,15.64],[6.46,7.11,15.63],
    [8.10,8.76,15.59],[9.75,10.41,15.62],[11.40,12.05,15.61],[13.05,13.71,15.63],
  ]){
    const row=(s:number,t:number,upper:boolean)=>{
      const p:Point=[95.83+dx*s+dz*t,-4.70+dz*s-dx*t];
      return put(p,upper?elevation(crest-.64*Math.abs(t-ridge)):field(t));
    };
    for(const [left,right] of [[.59,ridge],[ridge,1.24]]){
      surface.quad(row(heel,left,true),row(toe,left,true),row(toe,right,true),row(heel,right,true));
      surface.quad(row(heel,left,false),row(heel,left,true),row(heel,right,true),row(heel,right,false));
      surface.quad(row(toe,right,false),row(toe,right,true),row(toe,left,true),row(toe,left,false));
    }
    for(const [s,e,t] of [[heel,toe,.59],[toe,heel,1.24]]){
      surface.quad(row(s,t,false),row(e,t,false),row(e,t,true),row(s,t,true));
    }
  }
}
