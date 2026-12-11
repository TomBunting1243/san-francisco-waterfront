import * as THREE from 'three';
import type {HarborModel} from './harbor-architecture.ts';
import {harborDatum,waterSurface} from './water-surface.ts';

// Pier 28½. Local metres in the frame of the first edge of OSM 104600008.
// U increases southward, T toward the Bay (local -Z). The roof and terrace
// use B23 and 2024 aerial controls, not the older footprint as an extrusion.
const scale=.06, floor=.033, datum=3.74;
const sea='#80a99b', light='#a2b9a3', boards='#71978d', shade='#41665e';
const wood='#674439', trim='#815345', ink='#26383a', cream='#f6e7c1', brass='#c29756';
const front=1.92,back=9.43,split=4.26;
type Point=[number,number];
type RGB=[number,number,number];

// Night ink is added only after the daytime pigment pass. A cut-off wash
// on a receiver leaves the adjacent plaster and the silhouette unlit.
function wash(x:number,y:number,rx:number,ry:number){
  return Math.max(0,1-(x/rx)**2-(y/ry)**2)**2;
}
function warm(level:number):RGB{return [level,level*.61,level*.29]}
function lit(part:THREE.Mesh,rgb:RGB,name=part.name){
  part.name=name;part.userData.signLight=rgb;
  return part;
}

export function hiDive(plan:number[][],m:HarborModel){
  const [a,b]=plan,dx=a[0]-b[0],dz=a[1]-b[1],w=Math.hypot(dx,dz);
  const site=m.facade({x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,w,nx:-dz/w,nz:dx/w});
  site.position.y=floor;
  site.scale.setScalar(scale);
  const box=(w:number,h:number,d:number,x:number,y:number,z:number,color:string,parent=site)=>
    m.box(w,h,d,x,y,z,color,parent);
  function face(x:number,t:number,angle:number){
    const f=new THREE.Group();site.add(f);
    f.position.set(x,0,-t);f.rotation.y=angle;return f;
  }
  function slab(points:Point[],lo:number,hi:number,color:string){
    const outline=new THREE.Shape(points.map(([x,t])=>new THREE.Vector2(x,t)));
    const g=new THREE.ExtrudeGeometry(outline,{depth:hi-lo,bevelEnabled:false});
    g.rotateX(-Math.PI/2);
    return m.mesh(g,color,0,lo,0,site);
  }
  function text(f:THREE.Group,label:string,x:number,y:number,z:number,width:number,height:number,color:string){
    const g=new THREE.ShapeGeometry(m.font.generateShapes(label,1),3);
    g.computeBoundingBox();
    const {min,max}=g.boundingBox!;
    g.translate(-(max.x+min.x)/2,-min.y,0);
    const letters=m.mesh(g,color,x,y,z,f);
    letters.scale.set(width/(max.x-min.x),height/(max.y-min.y),1);
    letters.name=label;
    return letters;
  }
  function disc(f:THREE.Group,x:number,y:number,z:number,r:number,d:number,color:string){
    const obj=m.mesh(new THREE.CylinderGeometry(r,r,d,32),color,x,y,z,f);
    obj.rotation.x=Math.PI/2;return obj;
  }
  function line(f:THREE.Group,p:Point,q:Point,z:number,size:number,color:string){
    return m.beam(new THREE.Vector3(...p,z),new THREE.Vector3(...q,z),size,color,f);
  }
  function receiver(f:THREE.Group,name:string,x:number,y:number,z:number,w:number,h:number,
    nx:number,ny:number,paint:string,read:(x:number,y:number)=>RGB){
    const g=new THREE.PlaneGeometry(w,h,nx,ny),p=g.attributes.position;
    const rgb=new THREE.Uint8BufferAttribute(new Uint8Array(p.count*3),3,true);
    for(let i=0;i<p.count;i++)rgb.setXYZ(i,...read(x+p.getX(i),y+p.getY(i)));
    g.setAttribute('signLight',rgb);
    m.mesh(g,paint,x,y,z,f).name=name;
  }
  // Stepped ivory drum shades in Zimmerman's 2021 interior. The front
  // pair is what Hafalia saw through the timber opening at blue hour.
  const drumForm=new THREE.CylinderGeometry(1,1,1,12);
  function pendant(f:THREE.Group,x:number,y:number,z:number){
    box(.015,2.64-y-.08,.015,x,(2.64+y+.08)/2,z,ink,f);
    for(const [r,h,dy,level] of [[.173,.118,.031,.79],[.129,.061,-.058,.89],[.095,.035,-.106,.97]]){
      const drum=m.mesh(drumForm,cream,x,y+dy,z,f);
      drum.scale.set(r,h,r);
      lit(drum,[level,level*.74,level*.43],'Hi Dive drum shade');
    }
  }
  // A few soft profiles between the glass and the painted recess.
  const profileForm=new THREE.SphereGeometry(1,8,5);
  function diner(f:THREE.Group,x:number,y:number,z:number,direction:number,coat:string){
    const oval=(dx:number,dy:number,w:number,h:number,d:number,color:string)=>{
      const part=m.mesh(profileForm,color,x+direction*dx,y+dy,z,f);
      part.scale.set(w,h,d);part.name='Hi Dive diner';
      return part;
    };
    oval(-.042,-.348,.225,.251,.143,coat).rotation.z=-direction*.2;
    oval(-.014,-.106,.067,.089,.066,'#684b38');
    oval(0,0,.103,.128,.093,'#986744').rotation.z=-direction*.14;
    oval(-.033,.048,.113,.104,.102,'#3a3630');
    oval(.091,-.016,.028,.035,.024,'#986744');
  }
  // The nearshore street mesh ends under the building. Add the missing
  // private wharf and its bearing bents without extending the public mask.
  const toe=(waterSurface.level-.38-floor)/scale;
  const base:Point[]=[[-8.46,.6],[10.98,.6],[10.98,10.05],[-8.46,10.05]];
  slab(base,-.48,0,'#a29e8b').name='Hi Dive connecting wharf';
  // Street 49 turns away from the fence at U -11. Its mapped edge runs
  // from T -.952 to .912 over this span. Continue the lower wharf to the
  // fence along that taper, leaving the raised terrace and Walk intact.
  slab([[-17.68,-.97],[-10.955,.91],[-17.68,.91]],-.48,0,'#a29e8b');
  function bent(x:number,t:number,top:number){
    const h=top-.35-toe;
    box(.46,.35,.48,x,top-.175,-t,'#64594d');
    m.mesh(new THREE.CylinderGeometry(.167,.195,h,9),'#514f43',x,toe+h/2,-t,site);
    box(.345,.18,.345,x,(waterSurface.level-floor)/scale,-t,'#465d53');
  }
  for(const t of [3.5,6.45,9.6]){
    box(19.42,.29,.3,1.26,-.625,-t,wood);
    for(const x of [-8.04,-4.36,-.68,3,6.68,10.36])bent(x,t,-.77);
  }

  // Four timber-framed windows in the northern addition. The recesses
  // stop at a painted back wall with bottles on the shelf in front of it.
  const north=-7.32;
  const gable=face(0,front,0);
  function wall(f:THREE.Group,l:number,r:number,lo:number,hi:number,color:string){
    box(r-l,hi-lo,.16,(l+r)/2,(lo+hi)/2,-.08,color,f);
  }
  function panes(f:THREE.Group,l:number,r:number,count:number,sill:number,head:number,bay=false){
    const step=(r-l)/count,width=bay?step-.145:1.27,height=head-sill;
    wall(f,l,r,0,sill,bay?boards:sea);
    wall(f,l,r,head,2.63,bay?shade:sea);
    // The back of each recess is still opaque. Keep the northern sashes
    // much dimmer than the five table settings on the water side.
    box(r-l,2.64,.13,(l+r)/2,1.32,-1.315,ink,f);
    const lamps=bay?[1,3,5,7,9].map((i,j)=>l+(i+.5)*step+(j%2?.21:-.19)):[];
    for(const x of lamps)pendant(f,x,2.016,-.79);
    const low=sill-.25,high=head+.2;
    receiver(f,bay?'Hi Dive dining recess':'Hi Dive bar recess',(l+r)/2,(low+high)/2,-1.24,r-l,high-low,
      count*4,6,ink,(px,py)=>{
        if(!bay)return warm(.016+.102*wash(px+2.4,py-1.61,4.2,1.36)+.137*wash(px-3.1,py-1.75,2.6,1.25));
        let level=.024;
        for(const lamp of lamps)level+=.315*wash(px-lamp,py-1.84,2.45,1.66);
        return warm(level);
      });
    box(r-l,.083,.42,(l+r)/2,sill+.045,-.73,'#9a6747',f);
    box(r-l,.102,.19,(l+r)/2,sill-.044,.048,wood,f);
    for(let i=0;i<count;i++){
      const x=l+(i+.5)*step,u=x-width/2,v=x+width/2;
      wall(f,x-step/2,u,sill,head,sea);
      wall(f,v,x+step/2,sill,head,sea);
      for(const edge of [u,v])box(.095,height+.16,.224,edge,(sill+head)/2,-.043,wood,f);
      box(width,.10,.24,x,head,-.035,trim,f);
      box(width+.16,.095,.28,x,sill,-.01,trim,f);
      box(width-.08,.106,.045,x,head-.10,-.073,'#638b90',f);
      if(!bay){
        box(.047,height,.055,x,(sill+head)/2,-.036,wood,f);
        box(width,.05,.053,x,head-.38,-.034,wood,f);
      }
      if(bay){
        // Vary the shaded interior bays, keeping a clear sightline between
        // the glass edge, tabletop and lights at standing eye height.
        const stain=['#6e4937','#495c57','#a2704e'][i%3];
        const bounce=lamps.reduce((sum,lamp)=>sum+.077*wash(x-lamp,0,2.45,1),.012);
        lit(box(step-.16,.088,.36,x,1.03,-.99,stain,f),warm(bounce),'Hi Dive table edge');
        if(i%3!==0)box(.61,.53,.055,x-.09,1.54,-1.208,stain,f);
        if(i%3===1)lit(box(.47,.384,.032,x-.09,1.54,-1.17,'#909577',f),warm(bounce),'Hi Dive picture');
      }
      for(let j=0;j<(bay?1+i%3:3);j++){
        const px=x+(bay&&i%2===0?.048:-.36)+j*.135,h=.18+((i+j)%3)*.056;
        box(.083,h,.095,px,sill+.085+h/2,-.72,[shade,'#ab623b','#c9ab71'][(i+j)%3],f);
        box(.044,.08,.056,px,sill+.125+h,-.72,cream,f);
      }
    }
  }
  panes(gable,north,split,4,1.23,2.43);
  for(let i=0;i<55;i++)box(.017,.96,.018,north+.12+i*.21,.49,.004,boards,gable);
  box(split-north,.104,.095,(split+north)/2,1,.037,wood,gable);
  box(.16,2.64,back-front-.32,north+.08,1.32,-(front+back)/2,boards);
  box(1.14,2.32,3.57,-7.89,1.16,-3.92,boards);
  box(1.16,.13,3.7,-7.9,2.36,-3.92,wood);

  // Bicycle hoops seen along the timber wall in Highsmith's street view.
  // The later bench sits under the last sash beside the stucco room.
  for(const x of [-5.55,-3.09]){
    for(const dx of [-.345,.345])box(.047,.56,.047,x+dx,.28,-1.34,ink);
    const arch=new THREE.TorusGeometry(.345,.024,5,12,Math.PI);
    m.mesh(arch,ink,x,.56,-1.34,site);
  }
  for(const x of [2.01,3.44]){
    for(const t of [1.27,1.68])box(.064,.438,.065,x,.219,-t,ink);
    box(.071,.055,.575,x,.418,-1.47,ink);
    box(.062,.487,.059,x,.676,-1.71,ink);
  }
  for(let i=0;i<4;i++)box(1.824,.044,.119,2.725,.467,-1.25-i*.138,trim);
  for(const y of [.713,.856])box(1.824,.11,.052,2.725,y,-1.673,wood);

  // B23 ridge runs across the wharf from street to bay. The two eaves
  // terminate at different heights where the older room cuts the slope.
  const ridge=-.79,high=8.24-datum,left=6.60-datum,right=6.94-datum;
  const profile=new THREE.Shape([new THREE.Vector2(north,2.63),new THREE.Vector2(split,2.63),
    new THREE.Vector2(split,right-.15),new THREE.Vector2(ridge,high-.15),new THREE.Vector2(north,left-.15)]);
  m.mesh(new THREE.ExtrudeGeometry(profile,{bevelEnabled:false,depth:back-front}),sea,0,0,-back,site);
  for(const [x,y] of [[north,left],[split,right]]){
    const length=Math.hypot(x-ridge,y-high),angle=Math.atan((y-high)/(x-ridge));
    const roof=box(length+.06,.19,8.31,(x+ridge)/2,(y+high)/2-.095,-5.72,'#9d9889');
    roof.rotation.z=angle;roof.name='Hi Dive pitched addition';
    for(const t of [1.58,9.86]){
      const rake=box(length+.1,.224,.13,(x+ridge)/2,(y+high)/2-.108,-t,wood);
      rake.rotation.z=angle;
    }
  }
  box(.145,.093,8.28,ridge,high-.021,-5.72,'#bbafa0');
  box(.63,.58,.063,ridge,3.82,.017,wood,gable);
  for(let j=0;j<4;j++)box(.51,.065,.073,ridge,3.63+j*.124,.046,ink,gable);
  // Two concentrations above the roof and the duct visible in the 2012 view.
  box(1.06,1.17,1.99,-2.6,4.17,-3.52,'#756e62');
  box(1.15,.10,2.09,-2.6,4.76,-3.52,'#afa994');
  box(.89,1.72,.87,-1.07,4.87,-5.62,'#777a70');
  box(1.03,.12,1.01,-1.07,5.68,-5.62,'#b6b5a4');
  box(3.73,.33,.49,-.32,4.35,-3.26,'#64655d');
  box(.34,.58,.45,1.37,4.065,-3.26,'#615e58');
  for(const x of [-1.68,-.42,.82])box(.05,.37,.53,x,4.35,-3.26,'#bdb39d');

  // The older stucco room wraps the clipped southwest corner. Street
  // window and doorway are separate openings, on different planes.
  const street=face(0,1.76,0),side=face(10.76,3.47,Math.PI/2);
  const corner=face(9.905,2.615,Math.PI/4),half=1.71/Math.SQRT2;
  const south:Point[]=[[split,1.76],[9.05,1.76],[10.76,3.47],[10.76,back],[split,back]];
  slab(south,2.6,3.93,light);
  wall(street,split,5.23,0,2.6,sea);wall(street,7.38,9.05,0,2.6,sea);
  wall(street,5.23,7.38,0,1.07,sea);wall(street,5.23,7.38,2.14,2.6,sea);
  wall(side,0,back-3.47,0,2.6,sea);
  wall(corner,-half,-.725,0,2.6,sea);wall(corner,.725,half,0,2.6,sea);
  wall(corner,-.725,.725,2.21,2.6,sea);
  box(.18,2.61,1.58,split+.09,1.305,-2.55,boards);
  box(4.71,2.61,.11,6.615,1.305,-3.275,ink);
  receiver(street,'Hi Dive counter recess',6.615,1.605,-1.45,4.71,1.68,16,6,'#46514e',(x,y)=>
    warm(.055+.325*wash(x-5.4,y-1.74,1.76,1.38)+.357*wash(x-7.02,y-1.78,1.52,1.32)));
  // Carry the shadow around the north return visible from the southern
  // promenade. Standing eye rays still see the wall 1.45 m behind the sash.
  const jamb=face(split+.18,2.55,Math.PI/2);
  receiver(jamb,'Hi Dive counter return',0,1.54,.008,1.46,1.68,4,5,ink,(x,y)=>
    warm(.018+.139*wash(x-.44,y-1.58,1.12,1.13)));
  for(const x of [5.676,6.777])pendant(street,x,1.88,-.317);
  diner(street,5.86,1.559,-1.211,1,'#354342');
  for(const x of [5.23,6.305,7.38])box(.073,1.19,.195,x,1.605,-.025,wood,street);
  for(const y of [1.07,2.14])box(2.26,.08,.225,6.305,y,-.028,trim,street);
  lit(box(2.22,.086,.59,6.305,1.09,-.76,'#bb814f',street),warm(.109),'Hi Dive counter edge');
  for(const [x,h,color] of [[5.45,.205,shade],[5.984,.166,'#b56041'],[6.45,.27,'#706239'],[6.679,.19,brass]] as const){
    box(.095,h,.098,x,1.133+h/2,-.75,color,street);
    box(.052,.09,.06,x,1.178+h,-.75,cream,street);
  }
  // The 2021 fascia board, four sheets in a white case and a small
  // downturned shade. Keep changing notices and menu copy out of the scene.
  const board=box(1.53,.241,.067,6.305,.902,.026,'#874c3c',street);
  board.name='DRAAANKS!';
  for(const [i,letter] of [...board.name].entries()){
    const lean=[.066,-.035,.04,-.033,-.062,.046,-.073,.031,-.04][i];
    text(street,letter,5.666+i*.165,.814+lean*.073,.064,letter==='!'?.057:.148,.174+lean*.125,cream).rotation.z=lean;
  }
  lit(box(.706,1.031,.078,8.23,1.542,.035,'#e6dbca',street),warm(.112),'Hi Dive menu frame');
  box(.622,.935,.034,8.23,1.542,.084,ink,street);
  for(const x of [8.088,8.372])for(const y of [1.29,1.646]){
    const sheet=box(.249,.315,.014,x,y,.111,'#e9e2cf',street);
    lit(sheet,warm(y>1.5?.245:.121),'Hi Dive menu paper');
    for(let i=0;i<4;i++)box(i%2?.15:.19,.011,.006,x,y+.078-i*.054,.121,'#8e8172',street);
  }
  disc(street,8.23,2.283,.031,.069,.056,trim);
  box(.032,.032,.21,8.23,2.287,.131,trim,street);
  m.mesh(new THREE.CylinderGeometry(.046,.105,.116,12),trim,8.23,2.236,.225,street);
  lit(m.mesh(new THREE.CircleGeometry(.084,12),cream,8.23,2.175,.225,street),
    [.72,.52,.31],'Hi Dive menu lens').rotation.x=Math.PI/2;
  for(const x of [-.73,.73])box(.127,2.29,.43,x,1.145,-.151,wood,corner);
  box(1.54,.126,.46,0,2.21,-.157,wood,corner);
  box(1.43,2.21,.095,0,1.105,-.357,'#344252',corner);
  box(1.37,.059,.39,0,.03,-.161,brass,corner);
  box(.042,.425,.069,-.54,1.03,-.27,brass,corner);
  disc(corner,0,1.59,-.287,.328,.046,'#263141');
  disc(corner,0,1.59,-.25,.28,.038,'#26383f');
  const reflection=new THREE.Shape([new THREE.Vector2(-.273,-.012),new THREE.Vector2(.262,-.06),
    new THREE.Vector2(.224,-.136),new THREE.Vector2(-.248,-.104)]);
  lit(m.mesh(new THREE.ShapeGeometry(reflection),'#677c7e',0,1.59,-.225,corner),
    [.086,.081,.064],'Hi Dive porthole reflection');
  // Suggest the seven gilt rows visible on the navy door. No hours claim.
  text(corner,'KITCHEN HOURS',0,1.028,-.302,.574,.049,brass);
  for(let i=0;i<7;i++){
    box(.044,.021,.008,-.144,.977-i*.066,-.302,brass,corner);
    box(i===0||i===6?.193:.236,.018,.008,.038,.977-i*.066,-.302,brass,corner);
  }
  box(.174,.177,.037,-.856,.936,.012,'#c7b89d',corner);
  const blue='#40637c';
  m.mesh(new THREE.RingGeometry(.033,.045,14,1,2.11,3.61),blue,-.87,.922,.034,corner);
  m.mesh(new THREE.CircleGeometry(.016,10),blue,-.882,.99,.034,corner);
  line(corner,[-.882,.971],[-.871,.931],.034,.011,blue);
  line(corner,[-.871,.931],[-.824,.931],.034,.011,blue);
  line(corner,[-.824,.931],[-.802,.89],.034,.011,blue);
  box(.441,.241,.132,.467,1.04,.059,'#38485a',side);
  box(.445,.105,.136,.467,1.21,.061,'#a24437',side);
  for(const [f,x,y,width] of [[corner,0,2.49,2.32],[street,6.305,2.39,2.32]] as const){
    const canopy=box(width,.095,.843,x,y,.33,'#794839',f);
    canopy.rotation.x=.42;
    box(width,.134,.066,x,y-.195,.706,wood,f);
    const gusset=new THREE.Shape([new THREE.Vector2(.008,.151),new THREE.Vector2(.73,-.161),
      new THREE.Vector2(.73,-.259),new THREE.Vector2(.008,-.21)]);
    for(const edge of [-1,1]){
      const canvas=new THREE.ExtrudeGeometry(gusset,{depth:.026,bevelEnabled:false});
      m.mesh(canvas,'#6e4136',x+edge*(width/2-.015)+.013,y,0,f).rotation.y=-Math.PI/2;
    }
  }
  const lengths:[THREE.Group,number,number][]=[[street,6.655,4.79],[corner,0,2*half],[side,2.98,5.96]];
  for(const [f,x,width] of lengths){
    box(width,.103,.108,x,2.73,.024,wood,f);
    box(width+.28,.21,.46,x,4.255,.029,wood,f);
    box(width+.24,.063,.47,x,4.34,.029,trim,f);
  }
  // Wilson's late-night oblique shows dark lettering picked out by small
  // fittings under the cornice. The light belongs on the plaster behind it.
  for(const [f,x,fixtures] of [[street,6.26,[5.48]],[side,2.03,[.79,3.26]]] as const){
    const isStreet=f===street;
    for(const u of fixtures){
      box(.033,.124,.038,u,4.106,.222,ink,f);
      box(.157,.09,.117,u,4.019,.22,ink,f).rotation.x=.56;
      lit(box(.113,.012,.077,u,3.977,.193,cream,f),[.91,.78,.57],'Hi Dive cornice lens').rotation.x=.56;
    }
    receiver(f,'Hi Dive sign plaster',isStreet?6.655:2.23,3.464,.013,isStreet?4.79:4.46,1.38,26,10,light,(u,v)=>{
      const drop=Math.max(0,4.02-v);
      let pool=.156*wash(u-x,v-3.36,2.09,1.07);
      for(const lamp of fixtures){
        const aim=lamp+(x-lamp)*drop;
        pool+=.395*wash(u-aim,v-3.56,.62+drop*1.91,1.02);
      }
      const edge=isStreet?Math.min(u-split,9.05-u):Math.min(u,4.46-u);
      pool*=THREE.MathUtils.smoothstep(edge,0,.59);
      const red=isStreet?.229*wash(u-8.09,v-3.31,.89,.864):0;
      return [pool+red,pool*.895+red*.17,pool*.69+red*.23];
    });
    text(f,'Hi',x-.82,2.96,.039,.632,.827,ink);
    text(f,'DIVE',x+.356,2.96,.039,1.54,.474,ink).name='HI DIVE';
  }

  // The City photograph shows Belfast Water lit while OPEN is off. Here
  // night ink depicts an open evening. The dial stays dark within the rim.
  receiver(corner,'Hi Dive clock plaster',0,3.464,.012,2*half,1.38,16,10,light,(x,y)=>{
    const red=.185*wash(Math.hypot(x,y-3.46)-.47,0,.465,1);
    return [red,.145*red,.178*red];
  });
  disc(corner,0,3.46,.111,.544,.208,ink);
  lit(disc(corner,0,3.46,.227,.489,.038,cream),[.415,.171,.128],'Hi Dive clock enamel');
  lit(m.mesh(new THREE.RingGeometry(.474,.488,48),'#d57859',0,3.46,.248,corner),
    [.94,.134,.103],'Hi Dive clock rim');
  disc(corner,0,3.46,.251,.338,.021,'#39454a');
  for(const [label,dir,step] of [['BELFAST',1,.366],['WATER',-1,.43]] as const){
    for(const [i,letter] of [...label].entries()){
      const a=(i-(label.length-1)/2)*step,r=.406-dir*.053;
      const glyph=text(corner,letter,r*Math.sin(a),3.46+dir*r*Math.cos(a),.253,.097,.106,'#b84935');
      glyph.rotation.z=-dir*a;
      lit(glyph,[.91,.205,.139],'Hi Dive clock '+label);
    }
  }
  for(let i=1;i<=12;i++){
    const a=i*Math.PI/6;
    const numeral=text(corner,String(i),.262*Math.sin(a),3.429+.262*Math.cos(a),.265,i>9?.075:.046,.062,cream);
    lit(numeral,[.255,.187,.126],'Hi Dive clock hour');
  }
  lit(line(corner,[0,3.46],[-.163,3.587],.28,.031,cream),[.282,.205,.146],'Hi Dive hour hand');
  lit(line(corner,[0,3.46],[.088,3.73],.28,.025,cream),[.282,.205,.146],'Hi Dive minute hand');
  disc(corner,0,3.46,.29,.038,.025,brass);

  // Suspended pink tubing, open olive ring and unpainted mounting wire.
  const neon='#d55f58',rose:RGB=[.972,.191,.278];
  box(.427,.178,.254,7.124,4.018,.117,'#798572',street);
  for(const x of [7.536,8.644])box(.012,1.25,.012,x,3.511,.054,shade,street);
  for(const y of [2.891,3.821])box(1.114,.012,.012,8.09,y,.054,shade,street);
  for(const [p,q] of [[[7.61,3.59],[8.58,3.59]],[[8.58,3.59],[8.095,3.20]],
    [[8.095,3.20],[7.61,3.59]],[[8.095,3.20],[8.095,3.046]],[[7.88,3.046],[8.31,3.046]],
    [[8.217,3.508],[8.44,3.84]]] as [Point,Point][]){
    lit(line(street,p,q,.096,.022,neon),rose,'Hi Dive martini');
  }
  const olive=m.mesh(new THREE.RingGeometry(.089,.11,20),neon,8.178,3.451,.113,street);
  lit(olive,rose,'Hi Dive olive').scale.y=.654;
  lit(text(street,'OPEN',8.095,2.807,.097,1.02,.187,neon),rose);
  // A two-sided projecting blade beside the addition. No evidence for a
  // backlit cabinet in the night photograph.
  box(.064,.434,.793,3.983,2.801,.429,cream,gable);
  box(.091,.162,.089,3.983,2.804,.037,wood,gable);
  for(const dir of [-1,1]){
    const blade=face(3.983+dir*.035,front-.429,dir*Math.PI/2);
    text(blade,'ATM',0,2.733,0,.628,.237,'#a74e38');
    box(.586,.025,.006,0,2.675,0,'#a74e38',blade);
  }
  // The service wall has twin round meters, not another bank of windows.
  box(1.53,1.72,.34,4.63,1.03,.143,boards,side);
  for(const x of [4.31,4.95]){
    disc(side,x,1.36,.336,.148,.055,trim);
    disc(side,x,1.36,.372,.113,.03,'#adb9ad');
  }
  box(1.77,.067,.51,4.63,1.91,.177,light,side);
  box(.041,1.23,.05,2.08,.798,.024,shade,side);
  box(1.92,.041,.05,3.025,.181,.024,shade,side);
  // The original roof has a recessed field behind higher edges.
  slab(south,3.93,3.95,'#938b79');
  slab([[split,1.76],[9.05,1.76],[10.76,3.47],[10.76,3.66],[split,3.66]],3.95,4.36,'#9a917f');
  box(.358,.39,7.69,4.438,4.125,-5.605,'#a9a08b');
  box(6.18,.296,.458,7.37,4.078,-9.18,'#aaa28e');
  box(.35,.43,6.01,10.59,4.146,-6.46,'#978879');
  box(2.42,.43,.352,0,4.146,-.176,'#978879',corner);

  // The Port describes a nearly continuous strip of windows facing the
  // water. Keep the bay name from the illustration, under the gable.
  const bay=face(0,back,Math.PI);
  panes(bay,-10.76,7.32,11,.86,2.38,true);
  diner(bay,-5.38,1.415,-.537,1,'#42565d');
  diner(bay,-4.58,1.356,-.565,-1,'#7d5141');
  box(3.21,.648,.097,.79,3.256,.043,boards,bay);
  text(bay,'Hi Dive',.79,3.004,.102,2.81,.471,cream).name='HI DIVE';
  for(const x of [-10.4,-7.76,-5.12,-2.48,.16,2.8,5.44,7.13]){
    box(.077,1.09,.077,x,.545,.538,ink,bay);
    box(.23,.075,.245,x,.043,.54,wood,bay);
  }
  for(const y of [.39,.745,1.08])box(17.61,.045,.053,-1.635,y,.538,ink,bay);
  // B23 returns fall from ~6.4 to ~6.1 m behind the main roofs. A low
  // projecting cover leaves open water beyond T 11.6, clear of the old patio.
  box(15.81,.104,2.14,-2.23,2.55,1.06,'#67847d',bay).rotation.x=.152;
  for(const x of [-10.05,-6.2,-2.31,1.64,5.54]){
    m.beam(new THREE.Vector3(x,1.88,.062),new THREE.Vector3(x,2.39,2.04),.055,wood,bay);
  }

  // Five canopy centres from City tile 20/167808/405249, on the north
  // terrace abutting Pier 28. Its top clears the fixed slab by one centimetre.
  const deck=(harborDatum.pierDeck+.0006-floor)/scale;
  slab([[-17.68,.91],[-8.46,.91],[-8.46,9.46],[-11.18,9.46],[-17.68,6.32]],deck-.52,deck,'#9a876d');
  for(const x of [-16.55,-13.6,-9.11])for(const t of [2.63,5.91])bent(x,t,deck-.52);
  const terrace=face(0,0,0);terrace.position.y=deck;
  for(const [i,[x,t]] of [[-16.05,4.92],[-14.01,2.17],[-10.41,3.08],[-10.89,5.59],[-11.96,8.12]].entries()){
    box(1.53,.092,.83,x,.762,-t,trim,terrace);
    for(const side of [-1,1]){
      box(.101,.718,.64,x+side*.56,.359,-t,wood,terrace);
      box(1.53,.078,.304,x,.456,-t+side*.763,trim,terrace);
      box(.083,.101,1.77,x+side*.56,.38,-t,wood,terrace);
    }
    box(.052,2.53,.052,x,1.265,-t,ink,terrace);
    const canopy=m.mesh(new THREE.ConeGeometry(i===3?1.04:1.226,.476,8),i===3?'#e9b851':'#eee1c4',x,2.408,-t,terrace);
    canopy.name='Hi Dive north parasol';
    m.mesh(new THREE.CylinderGeometry(.066,.05,.16,8),i%2?'#ddac5a':cream,x+.43,.888,-t+.11,terrace);
  }
  for(let i=0;i<5;i++){
    const x=-16.73+i*1.796;
    for(const s of [-1,1])line(terrace,[x-.88*s,.086],[x+.88*s,.987],-1.06,.065,wood);
    box(1.814,.085,.08,x,1.01,-1.06,wood,terrace);
    box(.076,1.03,.076,x-.898,.515,-1.06,wood,terrace);
  }
  box(.076,1.03,.076,-8.648,.515,-1.06,wood,terrace);
}
