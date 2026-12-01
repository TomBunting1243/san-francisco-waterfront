import * as THREE from 'three';
import {FacadePanels,type FacadePoint} from './facade-panels.ts';

// The 2019 Don Chee view ties the southern opening to the Steuart Tower end
// pier. The 2017 wide view locates the second before the historic junction.
// Evan0512's 2023 Muni 776 photograph resolves the two backing tones and ribs.
const centers=[[-6.96537,-9.69419],[-8.9485,-9.4033]];
export const serviceHalfWidth=.192;
const depth=.030;
export const serviceHead=.267; // 3.70 m above the .045 sidewalk.
const sill=.054;
// The extrusion has two side triangles on each mapped edge. Retain its caps
// and all other walls. The two replacement faces below contain the reveals.
export function cutServiceWalls(shell:THREE.BufferGeometry,plan:number[][]){
  const stations=new Map<number,number>(),removed=new Set<number>();
  const pos=shell.getAttribute('position');
  for(let i=1;i<plan.length;i++){
    const [x,z]=plan[i-1],[ex,ez]=plan[i],length=Math.hypot(ex-x,ez-z);
    if(!length)continue;
    const dx=(ex-x)/length,dz=(ez-z)/length;
    const along=(px:number,pz:number)=>(px-x)*dx+(pz-z)*dz;
    const offset=(px:number,pz:number)=>(pz-z)*dx-(px-x)*dz;
    for(const [cx,cz] of centers){
      const s=along(cx,cz);
      if(Math.abs(offset(cx,cz))>.012||s<serviceHalfWidth||s>length-serviceHalfWidth)continue;
      stations.set(i,length/2-s); // +face X runs back toward Market
      for(let k=0;k<pos.count;k+=3){
        if([k,k+1,k+2].every(j=>{
          const px=pos.getX(j),pz=pos.getZ(j),u=along(px,pz);
          return Math.abs(offset(px,pz))<.00001&&u>=-.00001&&u<=length+.00001;
        }))for(const j of [k,k+1,k+2])removed.add(j);
      }
    }
  }
  shell.setIndex(Array.from({length:pos.count},(_,i)=>i).filter(i=>!removed.has(i)));
  // The extrusion's original cap/side groups refer to the old vertex offsets.
  shell.clearGroups();
  return stations;
}

const finish=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.86});
export function addServiceScreen(face:THREE.Group,mid:number,length:number,roof:number){
  const p=new FacadePanels(),l=mid-serviceHalfWidth,r=mid+serviceHalfWidth;
  const back=-depth+.0002;
  function panel(left:number,right:number,low:number,high:number,z:number,color:string){
    p.quad([left,low,z],[right,low,z],[right,high,z],[left,high,z],color);
  }
  const stone='#bbbaac',end=length/2;
  panel(-end,l,0,roof,0,stone);
  panel(r,end,0,roof,0,stone);
  panel(l,r,serviceHead,roof,0,stone);
  p.quad([l,sill,0],[l,sill,back],[l,serviceHead,back],[l,serviceHead,0],stone);
  p.quad([r,sill,back],[r,sill,0],[r,serviceHead,0],[r,serviceHead,back],stone);
  p.quad([l,serviceHead,back],[r,serviceHead,back],[r,serviceHead,0],[l,serviceHead,0],stone);
  panel(l,r,sill,.135,back,'#a4a69d');
  panel(l,r,.135,serviceHead,back,'#59605c');
  // Repeated narrow folds give the screen a grazing silhouette without
  // creating separate objects, transparent surfaces or animated windows.
  const pitch=(r-l)/76;
  for(let i=0;i<76;i++){
    const x=l+(i+.5)*pitch,z=back+.0018;
    p.quad([x-.0008,sill,back],[x,sill,z],[x,serviceHead,z],[x-.0008,serviceHead,back],'#838880');
    p.quad([x,sill,z],[x+.0008,sill,back],[x+.0008,serviceHead,back],[x,serviceHead,z],'#858982');
  }
  panel(l,r,.221,.228,back+.0021,'#91958c');
  p.quad([l,sill,.023],[r,sill,.023],[r,sill,back],[l,sill,back],'#b1ab9e');
  panel(l,r,0,sill,.023,'#ada89b');
  p.quad([l,0,0],[l,0,.023],[l,sill,.023],[l,sill,0],stone);
  p.quad([r,0,.023],[r,0,0],[r,sill,0],[r,sill,.023],stone);
  const m=p.mesh(finish);m.name='Steuart recessed service screen';m.castShadow=m.receiveShadow=true;face.add(m);
}

// Sidewalk 344, component 0, closes from the tower end to the historic return.
// The 2019 and 2023 street photographs resolve brick against the service face.
// The level tie uses the public walk datum; the private crossfall is unknown.
export const serviceWalkY=.045;
export function addSteuartApron(root:THREE.Group,plan:number[][]){
  const streetNorth=new THREE.Vector2(-6.652,-9.571),streetSouth=new THREE.Vector2(-9.184,-9.200);
  const axis=streetSouth.clone().sub(streetNorth);
  const wallBreak=new THREE.Vector2(...plan[1]).sub(streetNorth);
  const streetBreak=streetNorth.clone().addScaledVector(axis,wallBreak.dot(axis)/axis.lengthSq());
  const street=[streetNorth,streetBreak,streetSouth];
  const p=new FacadePanels(),brick='#92796e';
  for(let i=0;i<2;i++){
    const wallA=new THREE.Vector2(...plan[i]),wallB=new THREE.Vector2(...plan[i+1]);
    const length=wallA.distanceTo(wallB);
    const along=wallB.clone().sub(wallA).normalize();
    const station=new THREE.Vector2(...centers[i]).sub(wallA).dot(along);
    function point(s:number,t:number):FacadePoint{
      const wall=wallA.clone().lerp(wallB,s/length);
      const edge=street[i].clone().lerp(street[i+1],s/length);
      wall.lerp(edge,t);return [wall.x,serviceWalkY,wall.y];
    }
    function span(a:number,b:number,near:number,far:number,paint:string){
      p.quad(point(a,near),point(b,near),point(b,far),point(a,far),paint);
    }
    // Occasional brick-sized pigment changes share the paving plane. There
    // is no raised trim or invented continuous joint across the walkway.
    let previous=0;
    for(const start of [.18,.51]){
      span(0,length,previous,start,brick);
      let cursor=0;
      for(let k=0;k<6;k++){
        const s=station-.160+k*.058+(start>.5 ? .018 : 0);
        span(cursor,s,start,start+.075,brick);
        span(s,s+.0065,start,start+.075,i===1?'#9d8070':'#977e72');
        cursor=s+.0065;
      }
      span(cursor,length,start,start+.075,brick);
      previous=start+.075;
    }
    span(0,length,previous,1,brick);
  }
  const m=p.mesh(finish);m.name='Steuart podium brick apron';m.receiveShadow=true;root.add(m);
}
