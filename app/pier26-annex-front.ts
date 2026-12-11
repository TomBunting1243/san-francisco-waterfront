import {Vector3} from 'three';
import type {HarborModel} from './harbor-architecture.ts';

// Connecting wharf between Piers 26 and 28, way 104599977. The Port
// nomination §7 pp. 161–162 describes the steel sash, ties, paired cornice
// and shutters. Vahey's 2002 plate 17 resolves nine upper bays. Their exact
// divisions and the shutter relief are illustrated, not measured joinery.
export function pier26AnnexFront(m:HarborModel,origin:number[],end:number[],canopy:number){
  const [ox,oz]=origin,dx=end[0]-ox,dz=end[1]-oz,length=Math.hypot(dx,dz);
  const face=m.facade({x:ox,z:oz,w:length,nx:dz/length,nz:-dx/length});
  face.name='Pier 26 Annex street front';
  // Work in metres in the roof survey frame. Local X points south, Z inland.
  face.position.y=canopy-.06*8.135;
  face.scale.setScalar(.06);
  const width=length/.06,step=(width-.70)/9;
  const steel='#3f5050',edge='#697870',stucco='#e1d7bd',sun='#f0e5cc',soot='#394847';
  const box=(u:number,t:number,z:number,w:number,d:number,h:number,color:string)=>
    m.box(w,h,d,-u,z,-t,color,face);
  // Keep shallow glazing and the folds of the curtains as painted surfaces
  // in the same rigid block. Only the surrounding profiles need solid ends.
  const strips=new Map<string,number[][][]>();
  function strip(u:number,w:number,t:number,z:number,t2:number,z2:number,color:string){
    const panels=strips.get(color)??[],left=-u+w/2,right=-u-w/2;
    panels.push([[left,z,-t],[left,z2,-t2],[right,z2,-t2],[right,z,-t]]);
    strips.set(color,panels);
  }
  const tie=(u:number,t:number,z:number,toT:number,toZ:number,size:number,color:string)=>
    m.beam(new Vector3(-u,z,-t),new Vector3(-u,toZ,-toT),size,color,face);

  // B23 high returns at T 1 cluster near stored Z 10.5. Back the short
  // parapet into the retained pitched wall at T 1.6. Leave the roof alone.
  box(width/2,1.36,10.16,width-.12,.56,.52,stucco);
  box(width/2,1.31,10.31,width-.05,.68,.057,edge);
  box(width/2,1.29,10.365,width,.72,.078,sun);
  box(width/2,1.29,10.465,width,.82,.092,stucco);
  box(width/2,1.35,8.30,width-.12,.54,.33,stucco);
  // The thin projecting edge and painted timber under the existing slab
  // retain its fitted roof level and clearance between the steel members.
  box(width/2,-.99,8.015,width,.054,.135,steel);
  box(width/2,-1.012,8.095,width,.029,.041,edge);
  box(width/2,-.935,7.94,width,.115,.059,'#927458');

  for(let i=0;i<=9;i++){
    const u=.35+i*step;
    box(u,1.295,9.22,.61,.626,2.17,stucco);
    box(u,1.04,9.22,.51,.196,2.17,sun);
    box(u,.923,9.85,.20,.055,.26,edge);
    tie(u,.92,9.86,-.898,8.118,.044,steel);
    box(u,-.893,8.136,.134,.131,.056,steel);
    // Exposed framing returns to the existing wall. No posts on the apron.
    box(u,-.463,7.867,.088,.94,.14,steel);
    box(u,-.46,7.807,.154,.948,.04,edge);
    box(u,.004,6.542,.49,.30,2.785,stucco);
    box(u,-.147,6.545,.366,.063,2.78,sun);
    if(i===9)continue;
    const mid=u+step/2;
    // A pocket in front of the old opaque wall. Cool upper reflections
    // and warmer lower shadow planes sit behind the projecting steel grid.
    const opening=step-1.78;
    for(const s of [-1,1]){
      box(mid+s*(step/2-.575),1.35,9.19,.634,.54,2.11,stucco);
      box(mid+s*opening/2,1.32,9.19,.092,.53,1.535,steel);
    }
    box(mid,1.587,9.177,opening,.048,1.481,soot);
    for(const y of [8.456,9.91])box(mid,1.31,y,opening+.097,.535,.092,steel);
    box(mid,1.136,8.40,opening+.235,.362,.07,sun);
    for(let j=0;j<6;j++){
      const x=mid+opening*((j+.5)/6-.5);
      strip(x,opening/6,1.504,9.18,1.504,9.898,['#618085','#708d90','#627e80'][(i+j)%3]);
      strip(x,opening/6,1.504,8.482,1.504,9.18,['#425a5b','#536665','#455856'][(2*i+j)%3]);
      if(j)box(x-opening/12,1.133,9.18,j%2?.036:.072,.082,1.44,steel);
    }
    box(mid,1.13,9.18,opening,.096,.055,steel);

    // Only the upper shutter faces are expressed. The private loading
    // platform, sill, lower footprint and fixed public surfaces stay as-is.
    const curtain=step-1.04;
    const wash=['#858e84','#919489','#84918c','#939889'][i%4];
    box(mid,-.018,6.527,curtain+.13,.044,2.752,soot);
    box(mid,-.045,6.49,curtain,.042,2.657,wash);
    box(mid,-.089,7.73,curtain+.14,.181,.228,steel);
    box(mid,-.182,7.78,curtain+.21,.055,.075,edge);
    for(const s of [-1,1]){
      box(mid+s*(curtain/2+.046),-.072,6.475,.094,.156,2.645,edge);
      box(mid+s*(curtain/2+.181),-.031,6.54,.186,.077,2.777,stucco);
    }
    for(let j=0;j<13;j++){
      const z=5.321+j*.175;
      strip(mid,curtain-.04,-.065,z-.019,-.087,z,j>9?'#596963':'#6d7973');
      strip(mid,curtain-.04,-.087,z,-.065,z+.013,'#a4a797');
    }
  }
  for(const [color,panels] of strips)face.add(m.quads(panels,color));
}
