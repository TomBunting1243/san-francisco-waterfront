import {Color,ShapeUtils,Vector2} from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import lettering from './harbor-font.json' with {type:'json'};

type Ink=readonly [number,number,number];
type Point=[s:number,h:number,t:number];
type Surface={
  vertex(x:number,y:number,z:number,c:Ink,u?:number,v?:number):number;
  triangle(a:number,b:number,c:number):void;
  quad(a:number,b:number,c:number,d:number):void;
};

function paint(css:string):Ink{
  const c=new Color(css);
  return [Math.round(c.r*255),Math.round(c.g*255),Math.round(c.b*255)];
}
const stucco=paint('#dfdacd'),stone=paint('#d1ccbf'),lime=paint('#f3edda'),shade=paint('#9b9788');
const archStone=paint('#ece4cf'),reveal=paint('#938c7c'),iron=paint('#546269'),steel=paint('#768080');
const sash=paint('#abb1a8'),ink=paint('#343e42'),glass=paint('#506572'),deep=paint('#35434a');
const pitch=paint('#a6a298'),slate=paint('#898b86'),metal=paint('#c6ccbd');
const font=new FontLoader().parse(lettering);

// City 2024 ortho grid, 20/167751/405175 + (1958,1784). Nominal metres
// toward North Point (s) and the bay (t), B23 NAVD88 height (h). Tie the
// 3.47 m center approach to the existing .100 terrain, independent of the
// pier shed's higher deck and the streetcar island across the carriageway.
const left=-9.2682,right=86.8,axis=37.92;
const bay=(s:number)=>10.0122+.02538*s;
const pavilion=(s:number)=>9.93+.04337*(s-27.167);
const north=(s:number)=>11.16+.037*(s-50.6);

// SF Port historic district nomination pp.97–98. The rectangular former
// rail doors are the third bays on either side of the monumental arch.
// March 2026, Pi.1415926535 (CC BY-SA 4.0) and SFMTA Jan 2020 slide 18
// locate the glazed cruise entrance on the Bay wing. MARELBU, June 2012
// (CC BY 3.0), shows the opposite wing. Openings are photographic fits.
export function addPier35Front(surface:Surface){
  function put([s,h,t]:Point,c:Ink,u=-1,v=-1){
    return surface.vertex(100.34056294+.054606921*s+.023069058*t,.100+.06*(h-3.47),
      -7.97777943-.023078168*s+.054606043*t,c,u,v);
  }
  function face(a:Point,b:Point,c:Point,d:Point,tint:Ink){
    surface.quad(put(a,tint),put(b,tint),put(c,tint),put(d,tint));
  }
  let line=bay;
  const pt=(s:number,h:number,d=0):Point=>[s,h,line(s)+d];
  function panel(a:number,b:number,lo:number,hi:number,d:number,c:Ink){
    face(pt(a,lo,d),pt(a,hi,d),pt(b,hi,d),pt(b,lo,d),c);
  }
  function flank(x:number,lo:number,hi:number,d:number,e:number,c:Ink){
    face(pt(x,lo,d),pt(x,hi,d),pt(x,hi,e),pt(x,lo,e),c);
  }
  function flat(a:number,b:number,h:number,d:number,e:number,c:Ink){
    face(pt(a,h,d),pt(a,h,e),pt(b,h,e),pt(b,h,d),c);
  }
  function band(a:number,b:number,lo:number,hi:number,d:number,c:Ink){
    panel(a,b,lo,hi,d,c);
    flat(a,b,hi,d,0,lime);flat(a,b,lo,0,d,shade);
    flank(a,lo,hi,0,d,c);flank(b,lo,hi,d,0,c);
  }
  function label(text:string,mid:number,y:number,w:number,h:number,d:number,bow=0){
    const contours=font.generateShapes(text,1).map(p=>p.extractPoints(2));
    const points=contours.flatMap(p=>p.shape);
    const width=Math.max(...points.map(p=>p.x)),height=Math.max(...points.map(p=>p.y));
    for(const {shape,holes} of contours){
      const faces=ShapeUtils.triangulateShape(shape,holes);
      const ids=[shape,...holes].flat().map(v=>{
        const x=.5-v.x/width;
        return put(pt(mid+w*x,y+h*v.y/height-bow*4*x*x,d),ink);
      });
      for(const [a,b,c] of faces)surface.triangle(ids[a],ids[b],ids[c]);
    }
  }
  function recess(a:number,b:number,lo:number,hi:number,depth:number){
    flank(a,lo,hi,0,depth,reveal);flank(b,lo,hi,depth,0,reveal);
    flat(a,b,lo,0,depth,stone);flat(a,b,hi,depth,0,shade);
  }
  // Keep the neighborhood shader's occupation inside individual punched
  // office windows. No procedural storeys on plaster, signage or gates.
  function window(a:number,b:number,lo:number,hi:number,upper:boolean){
    recess(a,b,lo,hi,.27);
    const u=Math.floor(a)+12,v=upper?1:0;
    surface.quad(put(pt(a,lo,.27),glass,u+.3,v+.27),put(pt(a,hi,.27),glass,u+.3,v+.73),
      put(pt(b,hi,.27),glass,u+.7,v+.73),put(pt(b,lo,.27),glass,u+.7,v+.27));
    const x=(a+b)/2;
    panel(x-.026,x+.026,lo,hi,.22,sash);
    panel(a,a+.058,lo,hi,.225,steel);panel(b-.058,b,lo,hi,.225,steel);
    panel(a,b,hi-.10,hi,.21,iron);
    for(let i=1;i<(upper?3:5);i++){
      const y=lo+(hi-lo)*i/(upper?3:5);
      panel(a,b,y-.023,y+.023,.205,i===3?metal:sash);
    }
    band(a,b,lo-.085,lo,-.055,stone);
  }
  function passage(a:number,b:number,cruise:boolean){
    const mid=(a+b)/2,l=mid-3.03,r=mid+3.03;
    panel(a,l,1,13.52,0,stucco);panel(r,b,1,13.52,0,stucco);
    panel(l,r,12.05,13.52,0,stucco);
    const base=cruise?3.61:4.18;
    panel(l,r,1,base,0,stone);recess(l,r,base,12.05,.54);
    if(!cruise){
      panel(l,r,base,12.05,.54,deep);
      for(let i=1;i<13;i++)panel(l,r,base+i*.55,base+i*.55+.034,.51,iron);
      return;
    }
    // Glazed leaves, door stiles, pull bars and a separate tall transom.
    for(let i=0;i<4;i++){
      const x=l+(r-l)*i/4,z=l+(r-l)*(i+1)/4;
      panel(x,z,base,6.15,.48,i%2?deep:glass);
      panel(x,z,6.61,12.05,.54,i%2?glass:deep);
      panel(x,x+.086,base,6.15,.40,metal);
      panel(x,x+.067,6.61,12.05,.46,sash);
      panel(x,z,base,base+.18,.41,steel);
      panel(x+.13,z-.13,4.65,4.73,.37,metal);
      flat(x+.13,z-.13,4.73,.37,.48,sash);
      flat(x+.13,z-.13,4.65,.48,.37,iron);
      for(const u of [x+.13,z-.19])panel(u,u+.06,4.58,4.80,.39,steel);
      if(i===0||i===3){
        panel(x+.44,z-.44,5.13,5.83,.42,lime);
        panel(x+.47,z-.47,5.69,5.79,.395,steel);
      }
      face(pt(x+.16,9,.51),pt(x+.16,11.95,.51),pt(x+.39,11.95,.51),pt(x+.23,9,.51),steel);
    }
    panel(r-.086,r,base,6.15,.40,metal);panel(r-.067,r,6.61,12.05,.46,sash);
    panel(l,r,8.59,8.68,.45,metal);
    panel(l,r,11.82,12.05,.425,iron);
    for(const x of [l,r-.125])panel(x,x+.125,base,12.05,.15,steel);
    panel(l,r,6.15,6.61,.17,metal);
    flat(l,r,6.15,.48,.17,steel);flat(l,r,6.61,.17,.54,stone);
    label('CRUISE TERMINAL',mid,6.24,4.35,.28,.135);
  }
  function wing(cuts:number[],cruise:boolean){
    line=cruise?bay:north;
    const a=cuts[0],b=cuts[4];
    for(let i=0;i<4;i++){
      const l=cuts[i],r=cuts[i+1];
      if(i===(cruise?1:2))passage(l,r,cruise);
      else{
        const n=i===(cruise?3:0)?2:4;
        const width=(r-l-.96)/n;
        panel(l,r,1,4.65,0,stone);panel(l,r,8.28,10.14,0,stucco);
        panel(l,r,12.24,13.52,0,stucco);
        for(const y of [4.35,8.51,9.13,9.75])panel(l,r,y,y+.022,-.014,stone);
        for(const [lo,hi] of [[4.65,8.28],[10.14,12.24]]){
          const upper=lo>9,half=width*(upper ? .29 : .34);
          let start=l;
          for(let j=0;j<n;j++){
            const x=l+.48+(j+.5)*width;
            panel(start,x-half,lo,hi,0,stucco);
            window(x-half,x+half,lo,hi,upper);start=x+half;
          }
          panel(start,r,lo,hi,0,stucco);
        }
      }
      if(i>0){
        band(l-.62,l+.62,3.45,12.54,-.075,stone);
        for(let k=0;k<14;k++)panel(l-.62,l+.62,3.91+k*.62,3.95+k*.62,-.094,shade);
      }
    }
    band(a,b,12.49,12.64,-.18,lime);
    band(a,b,13.24,13.52,-.48,stone);
    // Projecting upper lip folds back to the field, above Walk head height.
    panel(a,b,13.52,14.47,-.76,stucco);
    flat(a,b,13.52,0,-.76,shade);flat(a,b,14.47,-.76,0,lime);

    for(const s of [a,b])flank(s,13.52,14.47,s===a?0:-.76,s===a?-.76:0,stone);
  }
  wing([left,-1.5,8.7,19.62,25.2],true);
  wing([50.6,56.1,66.2,76.2,right],false);

  // Lower masonry stays on the safe side of the packed Walk boundary.
  // The relief and narrower roof follow the surveyed upper projection.
  const spring=9.12,radius=5.46,outer=7.12,turn=27.6;
  line=bay;
  panel(25.2,turn,1,16.37,0,stone);
  line=pavilion;
  flank(turn,1,16.37,bay(turn)-line(turn),0,shade);
  panel(turn,axis-outer,1,16.37,0,stucco);
  panel(axis+outer,50.6,1,16.37,0,stucco);
  flank(50.6,1,16.37,0,north(50.6)-line(50.6),stone);
  for(const [a,b] of [[axis-outer,axis-radius],[axis+radius,axis+outer]]){
    panel(a,b,1,spring,0,archStone);
    for(let j=0;j<9;j++)panel(a,b,3.88+j*.58,3.915+j*.58,-.022,shade);
  }
  // Shallow tapered piers beside the arch. Keep the bases behind the
  // original working frontage and step the capitals out above head level.
  for(const [a,b] of [[turn,30.15],[45.69,50.6]]){
    face(pt(a,4.24,-.04),pt(a+.24,15.44,-.04),pt(b-.24,15.44,-.04),pt(b,4.24,-.04),stone);
    band(a,b,3.4,4.24,-.056,stone);
    band(a,b,15.44,15.75,-.51,lime);
    band(a,b,15.75,16.37,-.3,stone);
    for(let i=0;i<8;i++)panel(a,b,5.1+i*1.27,5.13+i*1.27,-.055,shade);
  }
  const l=axis-radius,r=axis+radius;
  recess(l,r,3.45,spring,1.31);
  panel(l,r,1,3.45,0,stone);
  panel(l,axis,3.45,8.45,1.31,iron);panel(axis,r,3.45,8.45,1.31,steel);
  for(let j=1;j<17;j++)panel(l,r,3.45+j*.29,3.49+j*.29,1.255,ink);
  panel(axis-.115,axis+.115,3.45,8.45,1.01,metal);
  panel(l,r,8.45,spring,.97,steel);
  for(let i=0;i<14;i++){
    const x=l+.39+i*.78;
    panel(x-.049,x+.049,8.68,8.78,.945,iron);
  }
  flat(l,r,8.45,1.31,.97,iron);flat(l,r,spring,.97,1.31,metal);
  // Individual arch stones with radial mortar joints. The fanlight has
  // its own curved reveal, straight wood mullions and two levels of lights.
  const arc=(j:number,rad:number,d:number)=>pt(axis-rad*Math.cos(j*Math.PI/25),spring+rad*Math.sin(j*Math.PI/25),d);
  for(let j=0;j<25;j++){
    const a=arc(j,radius,0),b=arc(j+1,radius,0),c=arc(j,outer,0),d=arc(j+1,outer,0);
    face(c,pt(c[0],16.37),pt(d[0],16.37),d,stucco);
    face(a,c,d,b,reveal);
    const depth=j===12?-.37:-.21;
    const u=arc(j+.024,radius,depth),v=arc(j+.024,outer,depth);
    const w=arc(j+.976,outer,depth),z=arc(j+.976,radius,depth);
    face(u,v,w,z,j===12?lime:j%3?archStone:stone);
    face(u,z,b,a,shade);face(v,c,d,w,lime);
    const m=arc(j,radius,1.31),n=arc(j+1,radius,1.31);
    face(m,a,b,n,reveal);
    surface.triangle(put(pt(axis,spring,1.31),deep),put(m,deep),put(n,deep));
  }
  for(let i=-7;i<=7;i++){
    const x=i*.715,top=spring+Math.sqrt(radius*radius-(Math.abs(x)+.05)**2);
    panel(axis+x-.045,axis+x+.045,spring,top,1.2,steel);
  }
  for(const rise of [1.47,3.18]){
    const span=Math.sqrt(radius*radius-(rise+.07)**2);
    panel(axis-span,axis+span,spring+rise,spring+rise+.066,1.18,steel);
  }

  // The B23 section drops from 20.04 m to 14.71 m within 1.75 m
  // behind the pediment. The two shoulders have deeper, flat returns.
  const rim=(s:number)=>8.86+.028*(s-25.2);
  const end=(s:number)=>12.40+.027*(s-axis);
  const ridge=(s:number)=>14.62+.031*s;
  const field=(s:number,t:number)=>15.57-.306*(ridge(s)-t);
  const profile=[[25.2,17.49,14.12],[29.72,17.49,14.20],[30,17.41,12.66],
    [30.38,17.52,end(30.38)],[33,18.5,end(33)],
    [36.8,20.04,end(36.8)],[39,20.04,end(39)],[40,19.59,end(40)],
    [44,17.95,end(44)],[45.7,17.4,end(45.7)],[46.2,17.45,14.42],[50.6,17.45,14.62]];
  line=rim;
  for(let i=1;i<profile.length;i++){
    const [a,h,u]=profile[i-1],[b,k,v]=profile[i];
    face(pt(a,16.37),pt(a,h),pt(b,k),pt(b,16.37),stucco);
    face(pt(a,h),[a,h,u],[b,k,v],pt(b,k),stone);
    face([b,field(b,v),v],[b,k,v],[a,h,u],[a,field(a,u),u],reveal);
    for(const [y,z,d,c] of [[-.36,-.17,-.13,lime],[-.72,-.55,-.08,shade]] as const){
      face(pt(a,h+y,d),pt(a,h+z,d),pt(b,k+z,d),pt(b,k+y,d),c);
      face(pt(a,h+z,d),pt(a,h+z),pt(b,k+z),pt(b,k+z,d),lime);
      face(pt(a,h+y),pt(a,h+y,d),pt(b,k+y,d),pt(b,k+y),shade);
    }
    const teeth=Math.max(1,Math.round((b-a)/.31));
    for(let j=0;j<teeth;j++){
      const x=a+(b-a)*(j+.18)/teeth,y=h+(k-h)*(x-a)/(b-a);
      panel(x,x+.146,y-.72,y-.55,-.11,archStone);
    }
  }
  for(const [a,b,plane] of [[25.2,turn,bay],[turn,50.6,pavilion]] as const){
    face(pt(a,16.37),pt(b,16.37),[b,16.37,plane(b)],[a,16.37,plane(a)],reveal);
  }
  label('PIER 35',axis,16.98,5.13,.91,-.05,.33);
  for(const s of [axis-2.87,axis+2.87])face(pt(s-.12,16.94,-.05),pt(s,17.08,-.05),
    pt(s+.12,16.94,-.05),pt(s,16.8,-.05),ink);

  // 38 high returns centered on the staff. No flag state inferred.
  for(let j=0;j<8;j++){
    const pole=(k:number,h:number):Point=>[axis+.095*Math.cos(k*Math.PI/4),h,11.23+.095*Math.sin(k*Math.PI/4)];
    face(pole(j,20.04),pole(j,29.25),pole(j+1,29.25),pole(j+1,20.04),metal);
    surface.triangle(put([axis,29.25,11.23],lime),put(pole(j+1,29.25),lime),put(pole(j,29.25),lime));
  }

  // Carry one shallow pitched field along the wings. Each return meets
  // the original surveyed rear outline, including the two shed jogs.
  const crest=(s:number):Point=>[s,15.57,ridge(s)];
  function slope(a:number,b:number,u:number,v:number){
    face([a,field(a,u),u],crest(a),crest(b),[b,field(b,v),v],pitch);
  }
  for(let i=1;i<profile.length;i++){
    const [a,,u]=profile[i-1],[b,,v]=profile[i];slope(a,b,u,v);
  }
  for(const [a,b,plane] of [[left,25.2,bay],[50.6,right,north]] as const){
    slope(a,b,plane(a),plane(b));
    const h=field(a,plane(a)),k=field(b,plane(b));
    face([b,k,plane(b)],[b,14.47,plane(b)],[a,14.47,plane(a)],[a,h,plane(a)],reveal);
  }
  for(const [s,h,t] of [profile[0],profile[profile.length-1]]){
    const plane=s===25.2?bay:pavilion;
    const a:Point=[s,16.37,rim(s)],b:Point=[s,h,rim(s)],c:Point=[s,h,t],d:Point=[s,field(s,t),t];
    const e:Point=[s,field(s,plane(s)),plane(s)],f:Point=[s,16.37,plane(s)];
    if(s===25.2){face(f,c,b,a,stone);face(e,d,c,f,stone);}
    else{face(a,b,c,f,stone);face(f,c,d,e,stone);}
  }
  const rear=[[-9.8125,20.1685],[16.0178,21.0131],[17.806,24.1495],
    [79.4329,25.6555],[77.2268,23.075],[right,23.315]];
  const back=(s:number,t:number):Point=>[s,15.57-.29*(t-ridge(s)),t];
  // The shed connection doubles back at s=79.43. Triangulating this
  // concave outline keeps the roof out of the re-entrant corner.
  const slopeRing=[crest(left),...rear.map(([s,t])=>back(s,t)),crest(right)];
  const indices=slopeRing.map(p=>put(p,slate));
  for(const [a,b,c] of ShapeUtils.triangulateShape(slopeRing.map(([s,,t])=>new Vector2(s,-t)),[])){
    surface.triangle(indices[a],indices[b],indices[c]);
  }
  for(let i=1;i<rear.length;i++){
    const [a,u]=rear[i-1],[b,v]=rear[i],A=back(a,u),B=back(b,v);
    face([b,0,v],B,A,[a,0,u],stone);
  }
  for(const [s,plane,index] of [[left,bay,0],[right,north,5]] as const){
    const [b,v]=rear[index],t=plane(s);
    const a:Point=[s,0,t],u:Point=[s,field(s,t),t],w=back(b,v),z:Point=[b,0,v];
    if(s===left){face(z,w,u,a,stone);surface.triangle(put(w,stone),put(crest(s),stone),put(u,stone));}
    else{face(a,u,w,z,stone);surface.triangle(put(u,stone),put(crest(s),stone),put(w,stone));}
  }
}
