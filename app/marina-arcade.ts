import * as THREE from 'three';
import type {Font} from 'three/addons/loaders/FontLoader.js';
import {FacadePanels} from './facade-panels.ts';
import {landing,point,type Plan} from './marina-apron.ts';
import type {Pane} from './marina-residential-towers.ts';

// Building 4, OSM 288647983. Local metres across and out along the open
// gable. The two street walls turn 45 degrees from the entrance. B23 gives
// the outer wall and recess bands, not individual tenant jambs or sills.
const rose='#a47870',course='#845b56',ivory='#dacbc4',column='#ded9c9',tile='#495957';
const steel='#586d70',casing='#c4c4b7',glass='#738e98',trim='#a7b2ac';
// Match the packed terrain at Y -.04. These are scene ties, not a
// surveyed accessible grade. Lap the coping just below the existing deck.
const foot=-.041,soffit=.192,belt=.235,roof=.799;

export function createMarinaArcade(material:THREE.MeshStandardMaterial,font:Font,windows:Pane[]){
  const panels=new FacadePanels();
  const lightRanges:{start:number;end:number;rgb:number[]}[]=[];
  function glow(start:number,...rgb:number[]){
    lightRanges.push({start,end:panels.positions.length,rgb});
  }
  // Endpoints run from the viewer's left to right. Positive offset faces
  // the street, including on the chamfers and the inside of the portico.
  function wall(a:Plan,b:Plan){
    const dx=b[0]-a[0],dz=b[1]-a[1],w=Math.hypot(dx,dz),nx=-dz/w,nz=dx/w;
    const at=(s:number,y:number,d=0)=>point([a[0]+s*dx/w+d*nx,a[1]+s*dz/w+d*nz],y);
    function face(l:number,r:number,lo:number,hi:number,c:string,d=0){
      panels.quad(at(l,lo,d),at(r,lo,d),at(r,hi,d),at(l,hi,d),c);
    }
    function shelf(lo:number,back:number,front:number,c:string){
      panels.quad(at(0,lo,front),at(w,lo,front),at(w,lo,back),at(0,lo,back),c);
    }
    function end(s:number,back:number,front:number,lo:number,hi:number,c:string){
      panels.quad(at(s,lo,back),at(s,lo,front),at(s,hi,front),at(s,hi,back),c);
    }
    // Off-white divided retail lights over the charcoal plinth. The deep
    // blue-green shadow and amber pendants are painted room suggestions.
    function shop(lites:number,lamp=false,bakery=false){
      const grade=landing((a[0]+b[0])/2),sill=Math.max(.012,grade+.031);
      const top=.161,span=top-sill;
      const l=bakery?.23:0,r=bakery?3.15:w;
      const raised=sill>.012;
      face(0,w,foot,sill,tile);
      face(l,r,sill,top,'#405355',-.09);
      face(0,w,top,soffit,'#775c56');
      shelf(sill,-.09,.03,trim);
      end(l,-.09,0,sill,top,course);end(r,0,-.09,sill,top,course);
      if(bakery){
        // A four-by-four light flanked by rose wall and a narrow return.
        face(0,l,sill,top,rose);face(r,w,sill,top,rose);
        for(const y of [.113,.138])face(r,w,y,y+.0018,course,.01);
      }
      for(let i=0;i<lites;i++){
        const x=l+(r-l)*i/lites,to=l+(r-l)*(i+1)/lites;
        face(x,to,raised?sill+span*.61:.102,top-.002,i%2?'#647a7b':'#596d70',-.074);
        face(x,to,sill+.004,raised?sill+span*.19:.034,i%2?'#34494a':'#51605b',-.066);
      }
      if(lamp){
        for(const t of bakery?[.33,.71]:[.37]){
          const x=l+(r-l)*t,y=raised?sill+span*(t>.5?.50:.59):.098;
          face(x-.017,x+.017,y+.006,top,'#aa9680',-.056);
          const start=panels.positions.length;
          if(!raised)panels.quad(at(x-.17,.092,-.056),at(x+.17,.092,-.056),
            at(x+.09,.109,-.056),at(x-.09,.109,-.056),'#e4b882');
          else panels.quad(at(x-.13,y-.004,-.056),at(x+.13,y-.004,-.056),
            at(x+.067,y+.006,-.056),at(x-.067,y+.006,-.056),'#e4b882');
          if(grade>.05)glow(start,125,65,21);
        }
      }
      for(let i=0;i<=lites;i++){
        const x=l+(r-l)*i/lites;
        face(Math.max(l,x-.029),Math.min(r,x+.029),sill,top+.001,casing,.016);
      }
      for(let j=0;j<=4;j++){
        const y=sill+j*(span-.003)/4;
        face(l,r,y,y+(raised?.003:.0037),casing,.024);
      }
    }
    function upper(divisions:number,recess=false){
      face(0,w,belt,roof,ivory);
      for(let i=0;i<3;i++){
        const y=belt+i*.184,lo=y+.028,hi=y+(i===2?.125:.157);
        const inset=recess?.035:.13;
        face(inset,w-inset,lo,hi,steel,.022);
        face(inset+.055,w-inset-.055,lo+.004,hi-.004,i===1?'#6a838b':glass,.037);
        for(let j=1;j<divisions;j++){
          const x=inset+(w-2*inset)*j/divisions;
          face(x-.03,x+.03,lo,hi,steel,.06);
        }
        face(inset,w-inset,lo+.079,lo+.083,steel,.067);
      }
    }
    function label(text:string,width:number,height:number,y:number,color:string){
      const g=new THREE.ShapeGeometry(font.generateShapes(text,1),2);
      g.computeBoundingBox();
      const {min,max}=g.boundingBox!,p=g.attributes.position,index=g.index!;
      const vertex=(i:number)=>at(w/2+((p.getX(i)-min.x)/(max.x-min.x)-.5)*width,
        y+(p.getY(i)-min.y)*height/(max.y-min.y),.042);
      for(let j=0;j<index.count;j+=3)panels.triangle(vertex(index.getX(j)),vertex(index.getX(j+1)),vertex(index.getX(j+2)),color);
      g.dispose();
    }
    function band(depth:number){
      face(0,w,soffit,belt,rose);
      face(0,w,.222,.225,course,.02);
      shelf(soffit,0,-depth,'#a59586');
      shelf(belt,-depth,0,ivory);
    }
    // Reuse the shared occupancy pass on the actual three upper levels.
    function balcony(stacks:number,depth:number){
      face(0,w,belt,roof,ivory,-depth);
      for(let i=0;i<3;i++){
        const y=belt+i*.184;
        for(let j=0;j<stacks;j++){
          const mid=(j+.5)*w/stacks,half=Math.min(1.51,w/stacks*.38);
          face(mid-half,mid+half,y+.007,y+.158,steel,.02-depth);
          face(mid-half+.06,mid+half-.06,y+.012,y+.153,glass,.04-depth);
          face(mid-.034,mid+.034,y+.007,y+.158,steel,.068-depth);
          const [x,cy,z]=at(mid-half/2,y+.082,.059-depth);
          windows.push({x,y:cy,z,ry:Math.atan2(.80595*nx-.59199*nz,.59199*nx+.80595*nz),
            w:(half-.10)*.055,h:.125});
        }
        if(i>0){
          shelf(y,-depth,0,ivory);
          shelf(y-.011,0,-depth,'#a6998d');
          face(0,w,y-.011,y,ivory);
        }
        for(const r of [.023,.041,.061])face(0,w,y+r,y+r+.003,column,.016);
        for(let j=0;j<=4;j++){
          const s=(w-.05)*j/4;
          face(s,s+.05,y,y+.063,casing);
        }
      }
      face(0,w,.766,roof,ivory);
      shelf(.766,0,-depth,'#afa599');
      shelf(roof,-depth-.8,0,ivory);
      for(const s of [0,w])end(s,s===0?-depth:0,s===0?0:-depth,belt,.766,ivory);
    }
    return {at,w,face,shop,band,upper,balcony,shelf,label};
  }
  function roundPier([x,z]:Plan){
    for(let i=0;i<10;i++){
      const at=(j:number):Plan=>[x+.285*Math.cos(j*Math.PI/5),z-.285*Math.sin(j*Math.PI/5)];
      const p=wall(at(i),at(i+1));
      p.face(0,p.w,foot,soffit,column);
      for(const y of [landing(x)+.009,landing(x)+.036])p.face(0,p.w,y,y+.004,trim,.008);
    }
  }
  // Wikimapia 3181175 (24 March 2013), Gianluca Cogoli, Panoramio
  // 125212322 (24 October 2015), Blueground pa40427 and KartaView
  // 1352479/317 (youcefes, 2019). Retain the earlier rose, not later taupe.
  const center=wall([-1.54,5.21],[1.54,5.21]);
  center.upper(4,true);
  center.face(0,center.w,soffit,belt,steel);
  center.shelf(soffit,0,-2.1,'#a19588');
  center.shelf(roof,-2.1,0,ivory);
  for(const side of [-1,1]){
    const north=side===1,outer=north?9.76:9.34;
    const wing=(s:number,d:number):Plan=>[side*(s+d)*Math.SQRT1_2,(d-s)*Math.SQRT1_2];
    const oriented=(a:Plan,b:Plan)=>north?wall(a,b):wall(b,a);
    const corner=(x:number,z:number):Plan=>[side*x,z];
    const start=outer-8.38*Math.SQRT2;
    const turn=wing(start,outer);
    const outline=[corner(1.54,5.21),corner(1.54,7.12),corner(2.82,8.38),turn];
    for(let i=1;i<outline.length;i++){
      const bay=oriented(outline[i-1],outline[i]);
      bay.upper(i===3?3:2);bay.band(1.98);
      bay.shelf(roof,-2.3,0,ivory);
    }
    // Small square lights below the coping on either side of the circle.
    const light=oriented(outline[2],turn),m=light.w/2;
    light.face(m-.25,m+.25,.748,.778,steel,.035);
    light.face(m-.016,m+.016,.748,.778,trim,.052);
    light.face(m-.25,m+.25,.762,.764,trim,.052);
    // Six pale round supports flank the clear 2.60 m passage. The retail
    // grids fold behind them. No tenant doors or thresholds are implied.
    for(const [x,z] of [[1.73,6.79],[2.98,8.06],[4.82,8.06]])roundPier(corner(x,z));
    const retail=[corner(1.35,3.14),corner(1.35,5.76),corner(2.26,6.63),corner(4.55,6.63)];
    const back=north?8.88:8.39;
    retail.push(wing(0,back));
    for(let j=1;j<retail.length;j++){
      const shop=oriented(retail[j-1],retail[j]);
      shop.shop(Math.max(2,Math.round(shop.w/.64)),j===3);
    }
    // B23 horizontal strips at stored Z 6.45–7.50 m. Low clusters constrain
    // pier rhythm. Profiles and infill are photo interpretations, including
    // the two round supports on the bakery side of the turn.
    const piers=north?[4.65,7.45,11.55,15.2,18.95,23,25.55,29.55,33.35,37.1,41,44,48.8]:
      [4.65,7.18,11.5,14.95,18.9,21.3,25.95,29.7,33.6,36,40.85,44.35,48.4,52.1,54.8,58.9];
    const last=piers.at(-1)!+.44;
    const fascia=oriented(turn,wing(last,outer));
    fascia.band(1.64);
    oriented(wing(last,outer),wing(last,outer-1.64)).face(0,1.64,soffit,belt,rose);
    // 2014 and 2016 Breakfast at Epiphany's street photos, checked
    // against KartaView 1352479/313–315. Round at the corner and at
    // station −.43, then square at 4.65 and 7.45 on the north wing.
    if(north)roundPier(wing(-.43,outer-.26));
    let previous=0;
    for(const [i,s] of piers.entries()){
      const opening=oriented(wing(previous,back),wing(s,back));
      const bakery=north&&i===0;
      opening.shop(bakery?4:Math.round(opening.w/.82),i%4===0,bakery);
      previous=s;
      const l=s-.44,r=s+.44;
      for(const pier of [oriented(wing(l,back-.13),wing(l,outer)),oriented(wing(l,outer),wing(r,outer)),
        oriented(wing(r,outer),wing(r,back-.13))]){
        pier.face(0,pier.w,foot,soffit,rose);
        for(const y of [.013,.064,.115,.166])pier.face(0,pier.w,y,y+.0027,course,.012);
      }
    }
    // The gaps between the five surveyed cap centers carry recessed rooms.
    // Their fronts meet the faceted returns above the continuous belt.
    const gaps=north?[[0,11.65,1],[18.85,29.7,2],[36.92,last,1]]:
      [[0,11.55,2],[18.84,26.28,1],[33.42,40.88,1],[48.28,last,2]];
    for(const [l,r,count] of gaps)oriented(wing(l,outer),wing(r,outer)).balcony(count,north?.93:1.07);
    const shoulder=oriented(turn,wing(0,outer));
    shoulder.upper(2);shoulder.shelf(roof,-2.1,0,ivory);
    if(!north){
      // Stacked name on the south chamfer directly above its upper window.
      for(const [i,line] of ['SOUTH','BEACH','MARINA','APARTMENTS'].entries())
        shoulder.label(line,1.75,i===3?.009:.013,.78-i*.015,'#604747');
    }
  }
  // Open circular grille in the March 2013 view. B23 locates the plane
  // ahead of the recessed glass. Ring diameter and bar gauges are inferred.
  const grille=wall([-2.85,8.41],[2.85,8.41]);
  for(const y of [.610,.779])grille.face(0,grille.w,y,y+.004,trim);
  grille.face(2.81,2.89,.61,.878,trim,.01);
  function ring(i:number,r:number){
    const a=i*Math.PI/12;
    return grille.at(2.85+r*Math.cos(a),.696+.06*r*Math.sin(a),.023);
  }
  for(let i=0;i<24;i++)
    panels.quad(ring(i,1.31),ring(i,1.38),ring(i+1,1.38),ring(i+1,1.31),trim);
  // Separate glazed entrance canopy, under the tall open rooftop frame.
  // An opaque blue wash with steel ribs keeps it in the static city batch.
  const lintel=wall([-2.94,8.47],[2.94,8.47]);
  lintel.face(0,lintel.w,soffit,.211,trim);lintel.shelf(soffit-.0006,0,-.25,steel);
  const canopy=wall([-1.54,8.47],[1.54,8.47]);
  canopy.shelf(soffit,0,-3.27,'#849da0');
  for(const z of [5.85,6.53,7.21,7.89]){
    const rib=wall([-1.54,z],[1.54,z]);
    rib.face(0,rib.w,soffit-.004,soffit,trim);
    rib.shelf(soffit-.004,0,-.07,trim);
  }
  for(const side of [-1,1]){
    const edge=(x:number,y:number,z:number)=>point([side*x,z],y);
    function slope(a:number,b:number,lo:number,hi:number,z:number,c:string,back=5.21){
      const p=edge(a,lo,back),q=edge(b,hi,back),r=edge(b,hi,z),s=edge(a,lo,z);
      if(side===1)panels.quad(s,r,q,p,c);else panels.quad(p,q,r,s,c);
    }
    slope(0,1.49,.277,.211,8.51,'#719399');
    const apex=edge(0,.277,8.51),eave=edge(1.49,.211,8.51),base=edge(0,.211,8.51);
    if(side===1)panels.triangle(base,eave,apex,steel);else panels.triangle(apex,eave,base,steel);
    for(const z of [5.85,6.53,7.21,7.89,8.53]){
      slope(0,1.5,.279,.213,z,trim,z-.055);
      const a=edge(0,.279,z),b=edge(1.5,.213,z),c=edge(1.5,.208,z),d=edge(0,.274,z);
      if(side===1)panels.quad(d,c,b,a,trim);else panels.quad(a,b,c,d,trim);
    }
    slope(1.44,1.51,.215,.212,8.54,trim);
  }
  // Small recessed lenses either side of the glazed canopy (Blueground
  // pa40427). Subtle reflected warmth at the address, no point lights.
  for(const side of [-1,1]){
    const lens=(i:number)=>point([side*3.64+.105*Math.cos(i*Math.PI/4),7.55+.105*Math.sin(i*Math.PI/4)],soffit-.001);
    const start=panels.positions.length;
    for(let i=1;i<7;i++)panels.triangle(lens(0),lens(i),lens(i+1),'#e2d8bf');
    glow(start,83,63,37);
  }
  const lettering=panels.positions.length;
  const address=wall([-1.49,8.51],[1.49,8.51]);
  address.label('2',.29,.021,.242,column);
  address.label('TOWNSEND',1.58,.012,.219,column);
  glow(lettering,36,30,21);
  const mesh=panels.mesh(material);
  const energy=new Uint8Array(panels.positions.length);
  for(const {start,end,rgb} of lightRanges)
    for(let i=start;i<end;i+=3)energy.set(rgb,i);
  mesh.geometry.setAttribute('signLight',new THREE.BufferAttribute(energy,3,true));
  mesh.name='2 Townsend entrance and Marina Apartments street arcades';
  mesh.castShadow=mesh.receiveShadow=true;
  return mesh;
}
