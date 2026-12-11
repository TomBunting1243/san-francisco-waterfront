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
  // stop at a painted back wall, with a shelf and pendants in front of it.
  const north=-7.32;
  const gable=face(0,front,0);
  function wall(f:THREE.Group,l:number,r:number,lo:number,hi:number,color:string){
    box(r-l,hi-lo,.16,(l+r)/2,(lo+hi)/2,-.08,color,f);
  }
  function panes(f:THREE.Group,l:number,r:number,count:number,sill:number,head:number,bay=false){
    const step=(r-l)/count,width=bay?step-.145:1.27,height=head-sill;
    wall(f,l,r,0,sill,bay?boards:sea);
    wall(f,l,r,head,2.63,bay?shade:sea);
    box(r-l,2.64,.14,(l+r)/2,1.32,-1.31,ink,f);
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
      const offset=i%2?.24:-.25;
      box(.018,.55,.018,x+offset,2.36,-.87,brass,f);
      m.mesh(new THREE.ConeGeometry(.18,.13,9),i%3?brass:'#bc633a',x+offset,2.09,-.87,f);
      m.mesh(new THREE.SphereGeometry(.073,8,5),'#ffe5a3',x+offset,2.01,-.87,f);
      if(bay){
        // Vary the shaded interior bays, keeping a clear sightline between
        // the glass edge, tabletop and lights at standing eye height.
        const stain=['#6e4937','#495c57','#a2704e'][i%3];
        box(step-.16,.088,.36,x,1.03,-.99,stain,f);
        if(i%3!==0)box(.61,.53,.055,x-.09,1.54,-1.208,stain,f);
        if(i%3===1)box(.47,.384,.032,x-.09,1.54,-1.17,'#909577',f);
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
  box(4.71,2.61,.12,6.615,1.305,-3.27,ink);
  for(const x of [5.23,6.305,7.38])box(.073,1.19,.195,x,1.605,-.025,wood,street);
  for(const y of [1.07,2.14])box(2.26,.08,.225,6.305,y,-.028,trim,street);
  box(2.22,.086,.59,6.305,1.09,-.76,'#bb814f',street);
  for(const x of [5.65,6.06,6.56,6.72]){
    box(.095,.25,.098,x,1.258,-.75,'#aa7045',street);
    box(.052,.09,.06,x,1.428,-.75,cream,street);
  }
  box(.56,.94,.075,8.23,1.55,.03,wood,street);
  box(.49,.84,.05,8.23,1.55,.078,cream,street);
  for(let i=0;i<6;i++)box(.34-i%2*.1,.021,.02,8.23,1.82-i*.108,.107,shade,street);
  box(.46,.147,.23,8.23,2.11,.102,wood,street);
  for(const x of [-.73,.73])box(.127,2.29,.43,x,1.145,-.151,wood,corner);
  box(1.54,.126,.46,0,2.21,-.157,wood,corner);
  box(1.43,2.21,.095,0,1.105,-.357,'#344252',corner);
  box(1.37,.059,.39,0,.03,-.161,brass,corner);
  box(.042,.425,.069,-.54,1.03,-.27,brass,corner);
  disc(corner,0,1.59,-.287,.328,.046,brass);
  disc(corner,0,1.59,-.25,.28,.038,'#26383f');
  disc(corner,-.056,1.672,-.226,.127,.014,'#667f80');
  for(const [f,x,y,width] of [[corner,0,2.49,2.32],[street,6.305,2.39,2.32]] as const){
    const canopy=box(width,.095,.843,x,y,.33,'#794839',f);
    canopy.rotation.x=.42;
    box(width,.134,.066,x,y-.195,.706,wood,f);
  }
  const lengths:[THREE.Group,number,number][]=[[street,6.655,4.79],[corner,0,2*half],[side,2.98,5.96]];
  for(const [f,x,width] of lengths){
    box(width,.103,.108,x,2.73,.024,wood,f);
    box(width+.28,.21,.46,x,4.255,.029,wood,f);
    box(width+.24,.063,.47,x,4.34,.029,trim,f);
  }
  for(const [f,x] of [[street,6.26],[side,2.03]] as const){
    text(f,'Hi',x-.82,2.96,.028,.632,.827,ink);
    text(f,'DIVE',x+.356,2.96,.028,1.54,.474,ink).name='HI DIVE';
  }
  // Clock rim, twelve enamel hour marks, martini tubing and menu.
  disc(corner,0,3.46,.111,.544,.208,ink);
  disc(corner,0,3.46,.227,.489,.038,cream);
  disc(corner,0,3.46,.251,.338,.021,'#39454a');
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    box(.041,.075,.022,.425*Math.sin(a),3.46+.425*Math.cos(a),.251,'#b84f31',corner).rotation.z=-a;
  }
  line(corner,[0,3.46],[-.163,3.587],.277,.035,cream);
  line(corner,[0,3.46],[.088,3.73],.277,.027,cream);
  disc(corner,0,3.46,.29,.038,.025,brass);
  const neon='#ec8b67';
  for(const [p,q] of [[[7.61,3.59],[8.58,3.59]],[[8.58,3.59],[8.095,3.20]],
    [[8.095,3.20],[7.61,3.59]],[[8.095,3.20],[8.095,3.046]],[[7.88,3.046],[8.31,3.046]],
    [[8.17,3.41],[8.44,3.84]]] as [Point,Point][])line(street,p,q,.096,.026,neon);
  disc(street,8.17,3.42,.1,.067,.045,'#b4ac62');
  text(street,'OPEN',8.095,2.807,.097,1.02,.196,cream);
  box(.91,.44,.16,3.72,2.84,.083,cream,gable);
  text(gable,'ATM',3.72,2.72,.17,.73,.249,'#a74e38');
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
  box(2.42,.43,.402,0,4.146,-.15,'#978879',corner);

  // The Port describes a nearly continuous strip of windows facing the
  // water. Keep the bay name from the illustration, under the gable.
  const bay=face(0,back,Math.PI);
  panes(bay,-10.76,7.32,11,.86,2.38,true);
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
