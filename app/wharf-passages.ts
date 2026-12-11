// SF16 201006.0000037 combines the Pier 39 entrance, overpass and garage.
// SF16 201006.0003475 includes the Franciscan's elevated entrance marquee.
import {Earcut} from 'three/src/extras/Earcut.js';

type Point=[number,number];
type Paint=readonly [number,number,number];
type Surface={
  vertex(x:number,y:number,z:number,color:Paint):number;
  triangle(a:number,b:number,c:number):void;
  quad(a:number,b:number,c:number,d:number):void;
};
const mix=(a:Point,b:Point,t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
function opposite(a:Point,b:Point,p:Point){
  const dx=b[0]-a[0],dz=b[1]-a[1];
  return mix(a,b,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz));
}

export function wharfPassage(s:Surface,points:number[],ground:number[],top:number,wall:Paint,roof:Paint){
  const p=(i:number):Point=>[points[i*2],points[i*2+1]];
  const vertex=(q:Point,y:number,ink:Paint)=>s.vertex(q[0],y,q[1],ink);
  function panel(a:Point,b:Point,loA:number,loB:number,hiA:number,hiB:number,ink=wall){
    s.quad(vertex(b,loB,ink),vertex(a,loA,ink),vertex(a,hiA,ink),vertex(b,hiB,ink));
  }
  function cap(ring:Point[],y:number,down=false){
    const faces=Earcut.triangulate(ring.flat(),[]);
    const ids=ring.map(q=>vertex(q,y,roof));
    for(let i=0;i<faces.length;i+=3){
      const [a,b,c]=faces.slice(i,i+3);
      if(down)s.triangle(ids[a],ids[b],ids[c]);else s.triangle(ids[c],ids[b],ids[a]);
    }
  }
  function range(start:number,end:number){
    return Array.from({length:end-start+1},(_,k)=>p(start+k));
  }
  if(points.length===272&&Math.abs(points[0]-129.24)<.001&&Math.abs(points[1]+15.78)<.001){
    const landing=opposite(p(109),p(110),p(86)),garage=opposite(p(87),p(88),p(108));
    cap([...range(0,86),landing,...range(110,135)],top);
    cap([garage,...range(88,108)],top);
    panel(p(86),landing,ground[86]-.05,ground[86]-.05,top,top);
    panel(p(108),garage,ground[108]-.05,ground[108]-.05,top,top);
    panel(landing,p(110),ground[86]-.05,ground[110]-.05,top,top);
    panel(garage,p(88),ground[108]-.05,ground[88]-.05,top,top);
    // B23 deck rises away from the pier then levels over the carriageway.
    const sections:[Point,Point,number][]=[[p(86),landing,.459],[p(87),p(109),.614],[garage,p(108),.614]];
    const rail:Paint=[31,41,58];
    for(let i=1;i<sections.length;i++){
      const [a,b,y]=sections[i-1],[c,d,h]=sections[i];
      s.quad(vertex(a,y,roof),vertex(b,y,roof),vertex(d,h,roof),vertex(c,h,roof));
      s.quad(vertex(a,y-.033,roof),vertex(c,h-.033,roof),vertex(d,h-.033,roof),vertex(b,y-.033,roof));
      panel(a,c,y-.033,h-.033,y,h);panel(d,b,h-.033,y-.033,h,y);
      for(const [u,v] of [[a,c],[b,d]]){
        // Thin rails are visible from the bridge and the street.
        const n=Math.ceil(Math.hypot(v[0]-u[0],v[1]-u[1])/.15);
        for(let j=0;j<n;j++){
          const f=j/n,q=mix(u,v,f),r=mix(u,v,(j+.04)/n),base=y+(h-y)*f;
          panel(q,r,base,base,base+.062,base+.062,rail);panel(r,q,base,base,base+.062,base+.062,rail);
        }
        panel(u,v,y+.054,h+.054,y+.064,h+.064,rail);panel(v,u,h+.054,y+.054,h+.064,y+.064,rail);
      }
    }
    const elbow=mix(p(87),p(109),.5);
    const support:Point[]=[[-.027,-.027],[.027,-.027],[.027,.027],[-.027,.027]].map(([x,z])=>[elbow[0]+x,elbow[1]+z]);
    support.forEach((a,i)=>panel(a,support[(i+1)%4],ground[87]-.05,ground[87]-.05,.581,.581));
    return {first:86,last:87,alsoFirst:108,alsoLast:109,roofBuilt:true};
  }
  if(points.length===36&&Math.abs(points[0]-138.59)<.001&&Math.abs(points[1]+35.24)<.001){
    const ring=range(8,12),soffit=.315;
    cap(ring,soffit,true);
    for(let i=8;i<12;i++)panel(p(i),p(i+1),soffit,soffit,top,top);
    panel(p(8),p(12),ground[8]-.05,ground[12]-.05,soffit,soffit);
    // Curbside enclosed pylon under the marquee, inset from its rounded rim.
    const backA=mix(p(8),p(9),.64),backB=mix(p(12),p(11),.64);
    const frontA=mix(p(8),p(9),.92),frontB=mix(p(12),p(11),.92);
    const pier=[mix(backA,backB,.22),mix(frontA,frontB,.22),mix(frontA,frontB,.78),mix(backA,backB,.78)];
    pier.forEach((a,i)=>panel(a,pier[(i+1)%4],ground[9]-.05,ground[9]-.05,soffit,soffit));
    return {first:8,last:11,alsoFirst:-1,alsoLast:-1,roofBuilt:false};
  }
}
