import * as THREE from 'three';
import {FacadePanels,type FacadePoint} from './facade-panels.ts';

type Point=number[];
// Positive u follows King toward Second. Positive v heads into the park.
// The center is the mapped entrance node, not the shadow of the aerial roof.
const origin=[-98.290,-45.797],length=Math.hypot(.594,3.760);
const ux=.594/length,uz=3.760/length;
export function secondGatePoint(u:number,v:number,y:number):FacadePoint{
  return [origin[0]+ux*u-uz*v,y,origin[1]+uz*u+ux*v];
}
const xz=(u:number,v:number)=>{
  const [x,,z]=secondGatePoint(u,v,0);
  return [x,z];
};
const start=-length/10, end=Math.hypot(.033,.207)+Math.hypot(.158,.991)/3;
const mouth=.139, grille=.251, rear=.314;
const paving=.031, top=.885;

// Replace one bay either side of the short gate segment. Preserve the
// spacing and centers of the remaining generic bays.
export function secondGatePlans(envelope:Point[]){
  const entry=envelope.findIndex(p=>p[0]===origin[0]&&p[1]===origin[1]);
  if(entry<1)throw new Error('Missing Second Street stadium entrance vertex');
  const foundation=[...envelope.slice(0,entry),xz(start,0),xz(start,rear),
    xz(end,rear),xz(end,0),...envelope.slice(entry+2)];
  return {foundation,entry,start:xz(start,0),end:xz(end,0)};
}

export function createSecondStreetGate(){
  const batch=new FacadePanels();
  const brick='#ac7661',base='#cbbfa8',iron='#425552';
  function wall(u0:number,v0:number,u1:number,v1:number,b:number,t:number,paint:string){
    batch.quad(secondGatePoint(u0,v0,b),secondGatePoint(u0,v0,t),
      secondGatePoint(u1,v1,t),secondGatePoint(u1,v1,b),paint);
  }
  function pier(u0:number,v0:number,u1:number,v1:number){
    wall(u0,v0,u1,v1,paving,.089,base);
    // Dark soldier course above the pale plinth, turning into the reveal.
    wall(u0,v0,u1,v1,.089,.095,'#654f48');
    wall(u0,v0,u1,v1,.095,top,brick);
  }
  // Following the perimeter from the southwestern remnant toward Second
  // gives all exposed faces an outward normal.
  pier(start,-.043,start,mouth);
  pier(start,mouth,-.201,mouth);
  pier(-.201,mouth,-.153,grille);
  pier(-.153,grille,-.096,grille);
  pier(.096,grille,.153,grille);
  pier(.153,grille,.201,mouth);
  pier(.201,mouth,end,mouth);
  pier(end,mouth,end,-.043);
  wall(-.096,grille,.096,grille,paving+.20,paving+.247,iron);
  wall(-.096,grille,.096,grille,paving+.247,paving+.346,'#627e82');
  wall(-.096,grille,.096,grille,paving+.346,top,brick);
  for(const u of [-.05,0,.05])
    wall(u-.0012,grille-.001,u+.0012,grille-.001,paving+.247,paving+.346,iron);
  // The narrow ochre entrance band survives the change of naming rights.
  wall(-.079,grille-.004,.079,grille-.004,paving+.209,paving+.223,'#ab7758');
  // The field side sees the back of the raised wall and short end returns.
  wall(end,rear,start,rear,paving+.20,top,brick);
  wall(start,rear,start,mouth,paving+.20,top,brick);
  wall(end,mouth,end,rear,paving+.20,top,brick);
  // Two leaves with open air between the bars; no opaque backing panel.
  for(let i=0;i<=16;i++){
    const u=-.094+i*.188/16;
    wall(u-.0009,grille,u+.0009,grille,paving,paving+.20,iron);
  }
  for(const h of [.009,.058,.185])
    wall(-.095,grille-.001,.095,grille-.001,paving+h,paving+h+.004,iron);
  // Exposed top return, tied into the existing stadium wall height.
  const profile=[[start,0],[start,mouth],[-.201,mouth],[-.153,grille],
    [.153,grille],[.201,mouth],[end,mouth],[end,0]];
  for(let i=1;i<profile.length;i++){
    const [a,v]=profile[i-1],[b,w]=profile[i];
    if(a===b)continue;
    batch.quad(secondGatePoint(a,v,top),secondGatePoint(a,rear,top),
      secondGatePoint(b,rear,top),secondGatePoint(b,w,top),'#a88772');
  }
  // Meet survey-blocks street polygon 8 at its actual inland edge and carry
  // its existing grade through the public threshold. The recessed foundation
  // starts behind the grille. No pedestal or physical grade is inferred.
  function outerV(u:number){
    const [x,z]=xz(u,0),slope=.542/3.537;
    return (x+98.055-slope*(z+44.463))/(uz+slope*ux);
  }
  // Will Buckner's 2018 frontal view (Commons 101767395) shows two
  // transverse brick courses separated by a pale joint at the outer reveal.
  // Fit them within the existing bed, retaining its perimeter and elevation.
  const apron=[outerV(start),.116,.128,.134,.146,rear];
  const finishes=['#c4bdac','#a36d5c','#d0c7b4','#985f50','#c4bdac'];
  for(const [i,finish] of finishes.entries()){
    batch.quad(secondGatePoint(start,apron[i],paving),secondGatePoint(start,apron[i+1],paving),
      secondGatePoint(end,apron[i+1],paving),secondGatePoint(end,i===0?outerV(end):apron[i],paving),finish);
  }
  const mesh=batch.mesh(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.86}));
  mesh.name='Second Street Gate';mesh.castShadow=mesh.receiveShadow=true;
  return mesh;
}
