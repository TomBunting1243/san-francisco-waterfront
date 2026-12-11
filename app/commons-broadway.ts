import * as THREE from 'three';
import {FacadePanels,type FacadePoint} from './facade-panels.ts';

// Broadway stop, Golden Gateway Commons II. Hornberger + Worstell, existing
// buildings, 21 Dec 2018, sheet 5, middle right (undated exposure).
// https://commissions.sfplanning.org/cpcpackets/2015-016326CUA.pdf#page=63
// B23 returns locate two parallel walls and their diagonal link. Stations
// are metres south (negative) of the east end of the mapped chamfer.
// Retain the existing podium height. Reveals and screens are photo fits.
export function commonsBroadway(length:number,height:number){
  const panels=new FacadePanels(),brick='#a15f4c',shade='#71453c',glass='#30474a',bronze='#453f39';
  const south=-length/.06,top=height/.06,soffit=3.95,sill=4.69;
  // Behind the raised public slab, the existing relief is at Y −.04.
  // Carry only the vertical faces down to it. No new threshold or walk.
  const foot=-.04/.06;
  const point=(s:number,h:number,t:number):FacadePoint=>[s,h,t];
  const wall=(a:number,b:number,ta:number,tb:number)=>{
    const at=(s:number,h:number,recess=0)=>point(s,h,ta+(tb-ta)*(s-a)/(b-a)-recess);
    const rect=(l:number,r:number,low:number,high:number,color:string,d=0)=>
      panels.quad(at(l,low,d),at(r,low,d),at(r,high,d),at(l,high,d),color);
    const ledge=(l:number,r:number,y:number,from:number,to:number,color:string)=>
      panels.quad(at(l,y,from),at(r,y,from),at(r,y,to),at(l,y,to),color);
    const jamb=(s:number,low:number,high:number,from:number,to:number)=>
      panels.quad(at(s,low,from),at(s,high,from),at(s,high,to),at(s,low,to),shade);
    // Close the folded parapet back to the existing roof and return the
    // shaded underside to a continuous recessed ground-floor face.
    panels.quad(at(a,top),at(b,top),point(b,top,0),point(a,top,0),'#967262');
    return {rect,ledge,jamb,at};
  };

  function arcade(a:number,b:number,ta:number,tb:number,depth:number,entry:boolean){
    const {at,rect,ledge,jamb}=wall(a,b,ta,tb);
    const mid=(a+b)/2,w=b-a,edge=.115*w,bar=.04*w;
    rect(a,b,soffit,sill,brick);
    rect(a,b,soffit,soffit+.09,'#bb9469',-.015);
    ledge(a,b,soffit,depth,0,'#6b5744');
    rect(a,b,foot,soffit,'#253739',depth);
    // Reflected light low on the dark frontage, under the deep lintel.
    rect(a,b,foot,.42,'#484337',depth-.018);
    rect(a,b,.42,1.43,'#374847',depth-.018);
    rect(a,b,3.36,soffit,bronze,depth-.025);
    // Two shallow halves share a crown but have a vertical brick divider.
    for(const [l,r] of [[a,a+edge],[mid-bar,mid+bar],[b-edge,b]])rect(l,r,sill,top,brick);
    for(const [l,r,sign] of [[a+edge,mid-bar,-1],[mid+bar,b-edge,1]]){
      const head=(s:number)=>6.38-.59*((s-mid)/(.5*w-edge))**2;
      const d=entry?.52:.35;
      jamb(l,sill,head(l),d,0);jamb(r,sill,head(r),0,d);
      ledge(l,r,sill,0,d,'#c28b6e');
      for(let j=0;j<6;j++){
        const u=l+(r-l)*j/6,v=l+(r-l)*(j+1)/6;
        panels.quad(at(u,head(u)),at(v,head(v)),at(v,top),at(u,top),brick);
        panels.quad(at(u,head(u),d),at(v,head(v),d),at(v,head(v)),at(u,head(u)),shade);
        panels.quad(at(u,sill,d),at(v,sill,d),at(v,head(v),d),at(u,head(u),d),glass);
      }
      if(!entry)rect(l,r,sign<0?5.07:5.32,5.77,'#b49d72',d-.028);
      rect(l,r,sill,sill+.07,bronze,d-.045);
    }
    // A thin dark railing follows the two visible terrace edges.
    rect(a,b,top+.26,top+.31,bronze,.10);
    for(let j=0;j<4;j++){
      const x=a+.08+(w-.16)*j/3;
      rect(x-.021,x+.021,top,top+.26,bronze,.10);
    }
    if(entry){
      // The pole obscures part of the dark entrance. Leave the address unread.
      rect(mid-.69,mid+.69,foot,3.22,bronze,depth-.05);
      rect(mid-.61,mid+.61,-.36,2.63,'#496262',depth-.09);
      rect(mid-.60,mid+.60,2.75,3.13,'#998e74',depth-.09);
      rect(mid-.60,mid-.54,-.36,2.63,'#738981',depth-.116);
    }else{
      for(const x of [a+.33,b-.33]){
        rect(x-.19,x+.19,foot,soffit,'#555d42',.14);
        // Broken green washes on the two narrow piers in the arcade shade.
        for(let i=0;i<9;i++){
          const y=.12+i*.39,u=x+.072*Math.cos(8*i+x);
          panels.triangle(at(u-.11,y,.12),at(u+.105,y+.04,.12),at(u+.04,y+.29,.12),i%2?'#738054':'#626f49');
        }
        jamb(x-.19,foot,soffit,.14,depth);jamb(x+.19,foot,soffit,depth,.14);
      }
    }
  }
  arcade(south,-11.8,6,6,1.03,false);
  arcade(-11.8,-8.05,6,1.65,.72,true);
  // The return ends in solid brick over the ribbed screen behind the stop.
  const {rect,ledge,jamb}=wall(-8.05,-.78,1.65,1.65);
  rect(-8.05,-.78,soffit,top,brick);
  rect(-8.05,-7.74,foot,soffit,shade);rect(-1.12,-.78,foot,soffit,shade);
  jamb(-7.74,foot,soffit,.31,0);jamb(-1.12,foot,soffit,0,.31);
  ledge(-7.74,-1.12,soffit,.31,0,bronze);
  rect(-7.74,-1.12,foot,soffit,'#63675f',.31);
  for(let i=-7;i<16;i++)rect(-7.74,-1.12,1+i*.18,1.04+i*.18,'#92917c',.25);
  rect(-7.64,-6.45,5.19,6.39,'#c19c81',-.05);
  rect(-7.56,-6.53,5.27,6.31,'#846965',-.085);
  // Close the two ends and the ground-level depth changes.
  panels.quad(point(south,foot,0),point(south,foot,4.97),point(south,soffit,4.97),point(south,soffit,0),shade);
  panels.quad(point(south,soffit,0),point(south,soffit,6),point(south,top,6),point(south,top,0),brick);
  panels.quad(point(-11.8,foot,4.97),point(-11.8,foot,5.28),point(-11.8,soffit,5.28),point(-11.8,soffit,4.97),shade);
  jamb(-8.05,foot,soffit,0,.72);
  panels.quad(point(-.78,foot,1.65),point(0,foot,0),point(0,top,0),point(-.78,top,1.65),shade);
  panels.triangle(point(-.78,top,1.65),point(0,top,0),point(-.78,top,0),'#967262');
  const mesh=panels.mesh(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9}));
  mesh.scale.setScalar(.06);mesh.position.x=length/2;
  mesh.castShadow=mesh.receiveShadow=true;
  mesh.name='Commons II • Broadway return';
  return mesh;
}
