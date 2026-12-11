import * as THREE from 'three';
import type {Font} from 'three/addons/loaders/FontLoader.js';
import {floatingFirehouse} from './fireboat-house.ts';
import type {buildingCharacter} from './building-character.ts';
import {footprintGeometry,sfMap} from './sf-map.ts';
import {staticBoxes} from './static-boxes.ts';
import {collectTidalParts,markTidalPart} from './tidal-berths.ts';
import {harborDatum,waterSurface} from './water-surface.ts';

type Building=Parameters<typeof buildingCharacter>[0];
type Point=[number,number];
type MeshFactory=(g:THREE.BufferGeometry,c:string,x:number,y:number,z:number,parent:THREE.Group)=>THREE.Mesh;
const historic=sfMap.buildings.find(b=>b.id===104599984)!;
// The surveyed 173 × 96 ft float is a separate, anonymous pier polygon.
export const firehouseFloat=sfMap.piers.find(p=>p.closed&&p.p.some(([x,z])=>x===-44.787&&z===4.9))!;
const foot=.3048*.06,shore=harborDatum.pierDeck,floatTop=waterSurface.level+5*foot;
const steel='#909d9a',dark='#495c5c',timber='#796f5c';

// SKA project image 44 shows four paired pools on the vehicle gangway.
// Store incident light on its walking surface; the existing tidal vertex
// weights then keep each patch by its rail from low through high water.
function rampWithDeckLights(width:number,length:number,stations:number[]){
  const shell=new THREE.BoxGeometry(width,.021,length);
  const xyz=Array.from(shell.attributes.position.array),normal=Array.from(shell.attributes.normal.array);
  const indices=Array.from(shell.index!.array).filter((_,i)=>i<12||i>=18); // remove the +Y face
  const rgb=Array(xyz.length).fill(0);
  const xFractions=[-.5,-.44,-.36,-.24,0,.24,.36,.44,.5];
  const distances=[0,length,...stations.flatMap(l=>[-.18,-.095,-.035,0,.035,.095,.18].map(d=>l+d))]
    .filter(z=>z>=0&&z<=length).sort((a,b)=>a-b);
  for(let row=0;row<distances.length;row++)for(let col=0;col<xFractions.length;col++){
    const z=distances[row],x=xFractions[col]*width,i=xyz.length/3;
    xyz.push(x,.0105,z-length/2);normal.push(0,1,0);
    const dx=(Math.abs(x)-(width/2-.027))/.085;
    const dz=Math.min(...stations.map(s=>Math.abs(z-s)))/.146;
    const intensity=.83*Math.max(0,1-dx*dx-dz*dz)**2;
    rgb.push(Math.round(255*intensity),Math.round(206*intensity),Math.round(146*intensity));
    if(row&&col){const prev=i-xFractions.length;indices.push(prev-1,i-1,i,prev-1,i,prev);}
  }
  const geometry=new THREE.BufferGeometry();geometry.setIndex(indices);
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));
  geometry.setAttribute('signLight',new THREE.Uint8BufferAttribute(rgb,3,true));
  shell.dispose();return geometry;
}

export function fireboatStation(b:Building,font:Font,mesh:MeshFactory){
  const root=new THREE.Group(),floating=new THREE.Group();
  root.name='Pier 22½ firehouses and access';floating.name='Station 35 steel float';
  root.add(floating);markTidalPart(floating,'Pier 22½');
  const box=staticBoxes(mesh,root);
  const slab=mesh(footprintGeometry(firehouseFloat.p,9*foot-.006),'#46515a',0,floatTop-9*foot,0,floating);
  slab.name='Station 35 floating hull';
  mesh(footprintGeometry(firehouseFloat.p,.006),'#a6aaa1',0,floatTop-.006,0,floating);
  const windows=floatingFirehouse(b.p,floatTop,floating,mesh,font);

  // Four fixed 48-inch guide piles; the steel deck and collars travel vertically.
  const corners=firehouseFloat.p.slice(0,4);
  const cx=corners.reduce((s,p)=>s+p[0]/4,0),cz=corners.reduce((s,p)=>s+p[1]/4,0);
  for(const [px,pz] of corners){
    const x=cx+(px-cx)*.948,z=cz+(pz-cz)*.948;
    const radius=2*foot;
    mesh(new THREE.CylinderGeometry(radius,radius,1,12),dark,x,-.20,z,root).name='Fixed firehouse guide pile';
    mesh(new THREE.ConeGeometry(radius,.039,12),'#b5c0b8',x,.3195,z,root);
    const collar=mesh(new THREE.TorusGeometry(radius+.008,.008,4,12),steel,x,floatTop+.022,z,floating);
    collar.rotation.x=Math.PI/2;
  }

  // Pin and roller centers traced on the 2024 municipal orthophoto. Both decks
  // overlie their landings; the historic timber pier stays at promenade level.
  function gangway(name:string,land:Point,bay:Point,width:number){
    const group=new THREE.Group();group.name=name;root.add(group);
    const dx=bay[0]-land[0],dz=bay[1]-land[1],run=Math.hypot(dx,dz);
    group.position.set(land[0],shore,land[1]);group.rotation.y=Math.atan2(dx,dz);
    const dy=floatTop-shore,length=Math.hypot(run,dy);
    const posts=Math.ceil(run/.18),lampStations:number[]=[];
    if(width>.3)for(let i=1;i<=posts;i+=3)lampStations.push(length*i/posts);
    const deck=lampStations.length?mesh(rampWithDeckLights(width,length,lampStations),'#b6b8aa',0,dy/2-.008,run/2,group)
      :box(width,.021,length,0,dy/2-.008,run/2,'#b6b8aa',group);
    deck.rotation.x=-Math.atan2(dy,run);deck.name=name+' deck';
    for(const side of [-1,1]){
      const x=side*(width/2-.006);
      for(let i=0;i<=posts;i++){
        const t=i/posts;box(.008,.068,.008,x,dy*t+.035,run*t,steel,group);
        if(width>.3&&i%3===1){
          box(.014,.011,.025,x-side*.005,dy*t+.055,run*t,dark,group);
          const lens=box(.009,.003,.019,x-side*.009,dy*t+.048,run*t,'#d7dad0',group);
          lens.name='Station 35 ramp guardrail downlight';lens.userData.signLight=[1,.84,.64];
        }
      }
      for(const y of [.036,.069]){
        const rail=box(.009,.009,length,x,dy/2+y,run/2,steel,group);
        rail.rotation.x=deck.rotation.x;
      }
    }
    markTidalPart(group,'Pier 22½',land,bay);
  }
  gangway('Station 35 broad access ramp',[-45.77,-.24],[-45.60,1.76],.335);
  gangway('Station 35 aluminum gangway',[-44.65,.755],[-44.85,1.83],.082);

  // The open overlook occupies the point southwest of the vehicle ramp.
  const edge:Point[]=[[-46.35,-.79],[-46.32,-.13],[-45.99,-.17]];
  for(let i=1;i<edge.length;i++){
    const [x,z]=edge[i-1],[bx,bz]=edge[i],dx=bx-x,dz=bz-z,l=Math.hypot(dx,dz);
    const rail=box(.011,.011,l,(x+bx)/2,shore+.066,(z+bz)/2,steel);
    rail.rotation.y=Math.atan2(dx,dz);
    const n=Math.ceil(l/.19);
    for(let j=0;j<=n;j++)box(.008,.064,.008,x+dx*j/n,shore+.032,z+dz*j/n,steel);
  }
  const bench=box(.20,.02,.065,-46.19,shore+.029,-.40,timber);
  bench.rotation.y=-.24;
  const marker=box(.10,.055,.018,-46.23,shore+.082,-.29,'#768a88');marker.rotation.x=-.28;
  box(.018,.067,.018,-46.23,shore+.033,-.29,steel);

  // OSM way 104599984 is smaller than the district's background-building cutoff.
  // The front mapped edge defines both the orientation and width of the 1915 house.
  const [right,,left]=historic.p;
  const w=Math.hypot(right[0]-left[0],right[1]-left[1]);
  const depth=Math.hypot(historic.p[4][0]-left[0],historic.p[4][1]-left[1]);
  const house=new THREE.Group();house.name='Historic Engine 35 firehouse';root.add(house);
  house.position.set((right[0]+left[0])/2,shore,(right[1]+left[1])/2);
  house.rotation.y=-Math.atan2(right[1]-left[1],right[0]-left[0]);
  const plaster='#e5e1d4',trim='#c7c6b7',frame='#596661',glass='#667c7c';
  const recess=.084;
  box(w,.42,depth-recess,0,.21,(depth+recess)/2,plaster,house);
  historicFront(house,w,recess,font,mesh);
  box(w+.045,.022,depth+.045,0,.427,depth/2,'#806c59',house);
  // Shallow clay-tile hips surround the light central flat roof seen in the ortho.
  const lower=[[-w/2-.026,-.025],[w/2+.026,-.025],[w/2+.026,depth+.025],[-w/2-.026,depth+.025]];
  const top=lower.map(([x,z])=>[x*.83,depth/2+(z-depth/2)*.70]);
  const roof:number[]=[];
  for(let i=0;i<4;i++){
    const next=(i+1)%4;
    for(const [ring,k,h] of [[lower,i,.438],[top,i,.50],[lower,next,.438],[lower,next,.438],[top,i,.50],[top,next,.50]] as const)
      roof.push(ring[k][0],h,ring[k][1]);
  }
  const hips=new THREE.BufferGeometry();hips.setAttribute('position',new THREE.Float32BufferAttribute(roof,3));hips.computeVertexNormals();
  mesh(hips,'#a3694b',0,0,0,house);
  box(top[1][0]-top[0][0],.009,top[2][1]-top[1][1],0,.497,depth/2,'#c4c5b8',house);

  function rearWindow(x:number,y:number){
    box(.13,.105,.014,x,y,depth,trim,house);
    box(.115,.09,.012,x,y,depth+.008,glass,house);
    box(.009,.09,.006,x,y,depth+.016,frame,house);
    box(.115,.006,.006,x,y+.009,depth+.016,frame,house);
  }
  for(const x of [-.40,-.20,0,.20,.40])rearWindow(x,.336);
  for(const x of [-.40,.40])rearWindow(x,.146);
  box(.083,.165,.020,0,.084,depth,frame,house);
  box(.060,.048,.026,0,.124,depth,glass,house);
  for(const side of [-1,1])for(const z of [depth*.26,depth*.74])for(const y of [.15,.33])
    box(.014,.089,.104,side*(w/2+.001),y,z,glass,house);
  collectTidalParts(root);
  return {root,windows};
}

// National Register, Embarcadero district §7 pp. 151–152, and Amy Vosters'
// January 2024 publication (Unsplash GwBoTvcpvug). The signs face the street.
// The asymmetric text, dark paired doors and light on the plaque follow the photo.
function historicFront(house:THREE.Group,w:number,depth:number,font:Font,mesh:MeshFactory){
  const front=new THREE.Group();front.name='Engine 35 street entrance';
  front.rotation.y=Math.PI;house.add(front);
  const box=staticBoxes(mesh,front),wood='#49443a',iron='#424542',ivory='#eee7d9',stone='#b9b2a4';
  const wall=new THREE.Shape();
  // The continuous cut through the bottom of the wall is the apparatus opening.
  wall.moveTo(-w/2,0);wall.lineTo(-.12,0);wall.lineTo(-.12,.202);wall.lineTo(.12,.202);
  wall.lineTo(.12,0);wall.lineTo(w/2,0);wall.lineTo(w/2,.42);wall.lineTo(-w/2,.42);wall.closePath();
  function sash(x:number,y:number,width:number,height:number,upper:boolean){
    const cut=new THREE.Path(),l=x-width/2,r=x+width/2;
    cut.moveTo(l,y);cut.lineTo(r,y);cut.lineTo(r,y+height);cut.lineTo(l,y+height);cut.closePath();
    wall.holes.push(cut);
    const glass=box(width,height,.006,x,y+height/2,-.023,upper?'#516566':'#687773');
    glass.name=upper?'Firehouse upper casement':'Firehouse lower divided sash';
    if(upper&&Math.abs(x)<=.075)glass.userData.signLight=[.125,.089,.047];
    const columns=width<.06?2:4,rows=upper?4:6;
    for(let i=0;i<=columns;i++)
      box((i===0||i===columns)?.005:.0025,height,.011,l+i*width/columns,y+height/2,-.015,iron);
    for(let i=0;i<=rows;i++)
      box(width,!upper&&i===4?.006:.0025,.012,x,y+height*i/rows,-.014,iron);
    box(width+.016,.006,.034,x,y-.003,-.004,ivory);
  }
  for(const x of [-.49,-.27,.27,.49]){
    sash(x,.063,.094,.141,false);
    sash(x,.291,.083,.083,true);
  }
  for(const x of [-.075,0,.075])sash(x,.291,.042,.083,true);
  mesh(new THREE.ExtrudeGeometry(wall,{depth,bevelEnabled:false}),'#e5e1d4',0,0,-depth,front).name='Firehouse cut stucco';
  for(const side of [-1,1]){
    box(w/2-.143,.009,.015,side*(w/2+.143)/2,.058,.005,stone);
    box(.021,.221,.023,side*.1305,.1105,.009,stone);
    box(.009,.207,.030,side*.123,.1035,.012,ivory);
  }
  box(.282,.019,.024,0,.2115,.009,stone);
  box(.254,.008,.030,0,.206,.012,ivory);

  // Closed shallow recess. The cross rails sit in front of the interior light
  // and ceiling band so they shift relative to one another in a passing view.
  const back=box(.24,.202,.006,0,.101,.003-depth,'#7b6954');
  back.name='Engine bay warm interior';back.userData.signLight=[.43,.266,.119];
  box(.24,.009,.022,0,.186,-.053,wood).userData.signLight=[.76,.54,.285];
  // Only the silhouette visible through the doors in the Vosters photograph.
  // The paired dark windscreens stand clear of both the door and the back wall.
  box(.151,.137,.025,0,.0685,-.062,'#7d3932');
  box(.157,.010,.030,0,.141,-.061,'#dfd3ab').userData.signLight=[.29,.172,.073];
  for(const side of [-1,1]){
    const pane=box(.067,.049,.005,side*.036,.1105,-.048,'#354544');
    pane.name='Parked apparatus windshield';
    pane.userData.signLight=[.039,.035,.024];
    box(.013,.005,.004,side*.047,.141,-.045,'#9a492f');
    box(.018,.003,.003,side*.070,.114,-.050,iron);
    box(.008,.017,.007,side*.078,.117,-.049,iron);
  }
  box(.24,.084,.015,0,.042,-.012,wood);
  box(.24,.020,.015,0,.192,-.012,wood);
  box(.009,.20,.018,0,.10,-.010,iron).name='Engine bay meeting stile';
  for(const side of [-1,1]){
    const x=side*.06;
    box(.012,.202,.016,side*.114,.101,-.011,wood);
    box(.007,.098,.017,x,.133,-.011,wood).name='Engine bay muntin';
    for(const y of [.116,.149])box(.108,.005,.017,x,y,-.011,wood).name='Engine bay muntin';
    for(const dx of [-.026,.026]){
      box(.046,.055,.003,x+dx,.049,-.003,'#5d5141').name='Engine bay recessed wood panel';
      for(const sign of [-1,1]){
        box(.003,.055,.005,x+dx+sign*.022,.049,-.001,'#393730');
        box(.042,.003,.005,x+dx,.049+sign*.026,-.001,'#393730');
      }
    }
    box(.110,.016,.006,x,.010,-.002,'#bea06b').name='Engine bay kick plate';
    box(.031,.007,.004,x-side*.031,.082,-.001,ivory);
    const bollard=mesh(new THREE.CylinderGeometry(.006,.007,.04,8),iron,side*.122,.020,.035,front);
    bollard.name='Engine bay bollard';
  }

  function letters(label:string,x:number,y:number,z:number,width:number,height:number,color:string){
    const g=new THREE.ShapeGeometry(font.generateShapes(label,1),3);
    g.computeBoundingBox();const {min,max}=g.boundingBox!;
    g.translate(-(max.x+min.x)/2,-(max.y+min.y)/2,0);
    g.scale(width/(max.x-min.x),height/(max.y-min.y),1);
    const text=mesh(g,color,x,y,z,front);text.name=label;return text;
  }
  for(const [label,x,width] of [['ENGINE 35',-.106,.105],['FIRE BOAT-1',.117,.127]] as const){
    box(width,.036,.016,x,.248,.008,'#813b32');
    box(width-.008,.028,.005,x,.248,.017,'#b04a37').userData.signLight=[.20,.033,.009];
    letters(label,x,.248,.0205,width-.016,.015,'#f6deae').userData.signLight=[1,.72,.32];
  }
  // The red pilot lens lights the carved tablet below the flagstaff. Sample
  // just its front in the common night channel, with a dark return at the ends.
  const plaque=new THREE.BoxGeometry(.098,.038,.012,12,5,1);
  const {position,normal}=plaque.attributes,light=new Uint8Array(position.count*3);
  for(let i=0;i<position.count;i++){
    if(normal.getZ(i)<.9)continue;
    const r=Math.hypot(position.getX(i),position.getY(i)-.019);
    const power=1/(1+(r/.014)**2);
    light.set([185*power,28*power,9*power],3*i);
  }
  plaque.setAttribute('signLight',new THREE.BufferAttribute(light,3,true));
  mesh(plaque,'#b99778',0,.248,.006,front).name='SFFD stone tablet';
  letters('S F F D',0,.247,.013,.076,.017,'#654a3b');
  for(const side of [-1,1]){
    const scroll=mesh(new THREE.TorusGeometry(.009,.0025,4,10,Math.PI*1.65),'#ac8666',side*.018,.270,.008,front);
    scroll.rotation.z=side>0?-.55:1.65;
  }
  box(.013,.015,.029,0,.269,.014,iron);
  const lens=box(.007,.009,.007,0,.268,.030,'#c64531');
  lens.name='SFFD pilot lens';lens.userData.signLight=[1,.075,.018];
  const staff=mesh(new THREE.CylinderGeometry(.002,.003,.32,7),'#c6b89e',0,.371,.148,front);
  staff.rotation.x=Math.atan2(.25,.20);
  mesh(new THREE.SphereGeometry(.0055,7,5),'#937c52',0,.471,.273,front);

  // A narrow fold hangs nearly still in Vosters' view. Use the staff edge
  // as the attachment, and carry the same folds across all thirteen stripes.
  const cloth:number[]=[],pigment:number[]=[];
  function fold(t:number,v:number){
    const x=v*(.008*Math.sin(9*t)-.013*v);
    return [x,.462-.05*t-.130*v,.26175-.0625*t+.009*v*Math.sin(5*v+t)];
  }
  for(let row=0;row<13;row++)for(let j=0;j<4;j++){
    const a=row/13,b=(row+1)/13,u=j/4,v=(j+1)/4;
    const color=new THREE.Color(row<7&&j===0?'#3e526c':row%2?'#eee5cf':'#a34741');
    for(const p of [fold(a,u),fold(b,u),fold(a,v),fold(a,v),fold(b,u),fold(b,v)]){
      cloth.push(...p);pigment.push(color.r,color.g,color.b);
    }
  }
  const flag=new THREE.BufferGeometry();
  flag.setAttribute('position',new THREE.Float32BufferAttribute(cloth,3));
  flag.setAttribute('color',new THREE.Float32BufferAttribute(pigment,3));
  flag.userData.paintVertices=true;flag.computeVertexNormals();
  // Opposite winding keeps the narrow folded cloth visible on either approach.
  const index=Array.from({length:cloth.length/3},(_,i)=>i);
  flag.setIndex([...index,...index.reverse()]);
  mesh(flag,'#ffffff',0,0,0,front).name='Station 35 folded flag';

  // Both January street photographs show planters flanking the portal.
  // Their feet stay on the existing fixed apron, inside the public walk.
  const twig=new THREE.CylinderGeometry(.5,1,1,5),up=new THREE.Vector3(0,1,0);
  function branch(a:THREE.Vector3,b:THREE.Vector3,r:number){
    const mid=a.clone().lerp(b,.5),delta=b.clone().sub(a);
    const stem=mesh(twig,'#785e48',mid.x,mid.y,mid.z,front);
    stem.scale.set(r,delta.length(),r);stem.quaternion.setFromUnitVectors(up,delta.normalize());
  }
  for(const side of [-1,1]){
    const x=side*.194,z=.060;
    box(.079,.053,.079,x,.0265,z,'#ab7a59').name='Firehouse tree planter';
    box(.070,.003,.070,x,.054,z,'#514536');
    const fork=new THREE.Vector3(x+side*.006,.186,z);
    branch(new THREE.Vector3(x,.054,z),fork,.006);
    for(const [dx,y,dz] of [[-.028,.31,.008],[.013,.338,-.013],[.046,.29,.011]]){
      const tip=new THREE.Vector3(x+side*dx,y,z+dz);
      branch(fork,tip,.0028);
      branch(tip.clone().lerp(fork,.36),new THREE.Vector3(tip.x+side*.018,y-.008,z+dz*.4),.0016);
    }
    for(let i=-2;i<=2;i++){
      const blade=box(.006,.033,.014,x+i*.01,.069,z+.014,'#777550');
      blade.rotation.z=-i*.22;
    }
  }
}
