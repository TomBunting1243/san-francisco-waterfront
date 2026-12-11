import {belfryDetails,capSeams,clockFrieze,dialLeading,dialPanes,dialShadow,lanternCrest,metalWash,shaftLights} from './ferry-clock-relief.ts';
import {createFerryFlag} from './ferry-flag.ts';
import * as THREE from 'three';
import type {Font} from 'three/addons/loaders/FontLoader.js';
import {TextGeometry} from 'three/addons/geometries/TextGeometry.js';

type Hands={minute:THREE.Mesh;hour:THREE.Mesh;angle:number};
const foot=.3048*.06;
const radius=11*foot,dialY=2.035,wall=.324;

// The Port and preservation architect give 22-foot dials and a 235-foot tower.
// https://www.sfport.com/media/9505/download
// Dimensions of both hands: https://sfplanninggis.org/docs/landmarks_and_districts/LM90.pdf
// Shaft panels, raised dial and the four columned stages follow Highsmith's frontal
// and oblique records: https://www.loc.gov/item/2013630063/ and https://www.loc.gov/resource/highsm.20934/
// Tower paint: https://www.sherwin-williams.com/architects-specifiers-designers/inspiration/sw-choosing-best-colors
export function ferryClockTower(font:Font){
  const root=new THREE.Group(),hands:Hands[]=[],materials=new Map<string,THREE.MeshStandardMaterial>();
  root.name='Ferry Building clock tower';
  const stone='#d3cec1',light='#e2dbcd',shade='#b9b4a7',iron='#504e48',bronze='#82735b';
  const cube=new THREE.BoxGeometry(1,1,1);
  function mesh(geo:THREE.BufferGeometry,c:string,x:number,y:number,z:number,g=root,name=''){
    if(!materials.has(c))materials.set(c,new THREE.MeshStandardMaterial({color:c,roughness:.83}));
    const m=new THREE.Mesh(geo,materials.get(c));m.position.set(x,y,z);m.name=name;g.add(m);
    m.castShadow=true;m.receiveShadow=true;return m;
  }
  function box(w:number,h:number,d:number,x:number,y:number,z:number,c:string,g=root,name=''){
    const m=mesh(cube,c,x,y,z,g,name);m.scale.set(w,h,d);return m;
  }
  function round(r:number,top:number,h:number,x:number,y:number,z:number,c:string,g=root){
    return mesh(new THREE.CylinderGeometry(top,r,h,24),c,x,y,z,g);
  }
  function disk(r:number,c:string,z:number,g:THREE.Group,name=''){
    return mesh(new THREE.CircleGeometry(r,72),c,0,dialY,z,g,name);
  }
  function painted(geo:THREE.BufferGeometry,y:number,z:number,g:THREE.Group,name:string){
    const m=mesh(geo,'#ffffff',0,y,z,g,name);
    m.material.vertexColors=true;
    return m;
  }
  function turned(profile:number[][],segments=12){
    const geo=new THREE.LatheGeometry(profile.map(([r,h])=>new THREE.Vector2(r,h)),segments);
    // At the axis a turned profile ends in a fan, not a ring of quads.
    if(profile[profile.length-1][0]===0){
      const stride=6*(profile.length-1);
      geo.setIndex(Array.from(geo.index!.array).filter((_,i)=>i%stride<stride-3));
    }
    return geo;
  }
  function square(w:number,low:number,high:number,c:string){
    return box(w,high-low,w,0,(high+low)/2,0,c);
  }
  function column(x:number,z:number,low:number,high:number,r:number,g:THREE.Group,ionic=false){
    // Turn the base, taper and neck as one profile. No buried cylinder caps.
    const h=high-low;
    const form=turned([[1.35*r,0],[1.35*r,.006],[r,.012],[r*.82,h-.019],
      [r*1.08,h-.014],[r*1.32,h-.008],[r*1.32,h-.005]],ionic?14:10);
    mesh(form,light,x,low,z,g,ionic?'Ionic gallery shaft':'Lantern column');
    box(r*2.9,.008,r*2.9,x,high-.004,z,stone,g);
  }
  function hand(length:number,wide:number,z:number,g:THREE.Group){
    const s=new THREE.Shape();s.moveTo(-wide*.43,-.014);s.lineTo(-wide*.55,.022);
    s.lineTo(-wide*.34,length*.49);s.lineTo(-wide*.58,length*.65);s.lineTo(0,length);
    s.lineTo(wide*.58,length*.65);s.lineTo(wide*.34,length*.49);s.lineTo(wide*.55,.022);s.lineTo(wide*.43,-.014);s.closePath();
    return mesh(new THREE.ExtrudeGeometry(s,{depth:.002,bevelEnabled:false}),iron,0,dialY,z,g);
  }
  square(wall*2,.90,2.50,stone);
  // The external colonnades wrap successively narrower returns. The stair
  // enclosures are visible between the columns from the plaza and the Bay.
  square(.398,2.584,2.827,'#a5a194').name='Belfry inner return';
  square(.186,3.074,3.238,'#a8a597').name='Upper gallery inner return';
  const scroll=turned([[.006,0],[.006,.004],[.004,.006],[.002,.006],[.001,.004],[0,.004]],10);
  scroll.rotateX(Math.PI/2);
  const vent=new THREE.CircleGeometry(.019,16);
  const leading=dialLeading(radius),sashes=shaftLights();
  const rim=turned([[radius*1.008,0],[radius*1.008,.020],[radius,.022]],72).rotateX(Math.PI/2);
  const lining=turned([[radius*.732,.022],[radius*.721,.020],[radius*.721,.010]],72).rotateX(Math.PI/2);
  const seat=turned([[radius*.572,.010],[radius*.572,.019],[radius*.554,.021],[radius*.554,.017]],72).rotateX(Math.PI/2);
  const chapter=new THREE.RingGeometry(radius*.732,radius,72);
  const band=new THREE.RingGeometry(radius*.354,radius*.375,48);
  const glass=dialPanes(radius),bed=dialShadow(radius*1.008);
  const urn=turned([[.013,0],[.013,.005],[.007,.008],[.012,.013],[.015,.023],
    [.019,.026],[.019,.03],[.008,.035],[.003,.039],[.005,.043],[.004,.047],[0,.049]]);
  metalWash(urn,['#685c4d','#ab9069','#62584c','#8f7e65','#756550','#625746',
    '#b69b6d','#867454','#534c43','#72634c','#aa926e','#876c50']);
  // Broken-out head mouldings and shadow lines around the smaller pierced stories.
  for(const [w,lo,hi,c] of [
    [.666,2.332,2.346,shade],[.684,2.346,2.359,light],[.673,2.359,2.371,stone],
    [.678,2.486,2.498,shade],[.709,2.498,2.509,light],[.732,2.509,2.528,shade],[.742,2.528,2.54,light],
    [.658,2.54,2.574,stone],[.648,2.574,2.584,light],
    [.639,2.827,2.85,stone],[.661,2.85,2.867,shade],[.687,2.867,2.881,light],
    [.637,2.881,2.93,stone],[.647,2.93,2.945,light],[.545,2.945,2.996,stone],[.566,2.996,3.01,light],
    [.471,3.01,3.04,shade],[.477,3.04,3.055,light],[.377,3.055,3.074,stone],
    [.377,3.238,3.254,shade],[.397,3.254,3.271,light]
  ] as const)square(w,lo,hi,c);
  const digits=['XII','I','II','III','IIII','V','VI','VII','VIII','IX','X','XI'];
  // Fan the tall numerals between the inner lip and the projecting marks.
  // Use the same lettering as the hall, including the clockmaker's IIII.
  const textRadius=radius*.861;
  const labels=digits.map(d=>{
    const geo=new TextGeometry(d,{font,size:.043,depth:.002,curveSegments:2});geo.computeBoundingBox();
    const b=geo.boundingBox!,p=geo.attributes.position;
    const cx=(b.min.x+b.max.x)/2,cy=(b.min.y+b.max.y)/2;
    for(let i=0;i<p.count;i++){
      const angle=(p.getX(i)-cx)*.64/textRadius,distance=textRadius+p.getY(i)-cy;
      p.setXY(i,distance*Math.sin(angle),distance*Math.cos(angle)-textRadius);
    }
    geo.computeBoundingBox();geo.computeVertexNormals();return geo;
  });
  for(let side=0;side<4;side++){
    const g=new THREE.Group();g.rotation.y=side*Math.PI/2;root.add(g);
    // A recessed central channel and two longer outside panels lie below each dial.
    for(const x of [-.239,-.082,.082,.239]){
      box(.008,1.17,.008,x,1.6725,wall+.001,shade,g);
      box(.005,1.17,.010,x+.005,1.6725,wall+.004,light,g);
    }
    for(const x of [-.164,0,.164]){
      box(.137,.008,.010,x,2.257,wall+.004,light,g);
      box(.117,.006,.006,x,2.245,wall+.002,shade,g);
    }
    painted(sashes,0,wall,g,'Recessed shaft lights');
    const frieze=clockFrieze(side);
    painted(frieze.geometry,0,wall,g,'Rebated clock frieze');
    for(const x of frieze.vents)mesh(vent,'#474840',x,2.4235,wall+.002,g,'Circular frieze vent');

    // The pierced chapter ring is proud of the segmented central glazing.
    // Keep the bezel at the existing arrival-camera plane. The relief and
    // indexes stop below the swept hour hand at wall + .032.
    painted(bed,dialY,wall+.010,g,'Dial shadow');
    mesh(rim,iron,0,dialY,wall,g,'Dial skirt');
    mesh(lining,'#746555',0,dialY,wall,g,'Inner dial reveal');
    const chapterRing=mesh(chapter,'#eee8d5',0,dialY,wall+.022,g,'Twenty-two foot clock dial');
    chapterRing.userData.signLight=[.98,.77,.32];
    mesh(seat,'#e1d8be',0,dialY,wall,g,'Glass retaining ring');
    const dialGlass=painted(glass,dialY,wall+.017,g,'Inner illuminated clock dial');
    dialGlass.userData.signLight=[.83,.65,.29];
    mesh(band,'#e7dfc7',0,dialY,wall+.0205,g,'Central dial fillet');
    painted(leading,dialY,wall,g,'Dial bars and minute indexes');
    for(let i=0;i<12;i++){
      const t=i*Math.PI/6;
      const m=mesh(labels[i],'#403b34',Math.sin(t)*textRadius,dialY+Math.cos(t)*textRadius,wall+.022,g,'Roman hour');
      m.rotation.z=-t;
    }
    const hour=hand(7.5*foot,.019,wall+.032,g),minute=hand(11*foot,.012,wall+.037,g);
    hands.push({minute,hour,angle:g.rotation.y});
    disk(.009,bronze,wall+.041,g,'Clock spindle');

    // Two square colonnades. This stage has five clear openings between the corner piers.
    for(const sign of [-1,1]){
      box(.084,.245,.071,sign*.273,2.705,.267,stone,g);
      box(.014,.236,.013,sign*.285,2.705,.309,light,g);
      box(.059,.164,.052,sign*.148,3.156,.145,stone,g,'Upper gallery pier');
    }
    for(const x of [-.144,-.048,.048,.144]){
      column(x,.274,2.584,2.827,.012,g,true);
      for(const sign of [-1,1])mesh(scroll,light,x+sign*.012,2.816,.287,g,'Ionic volute');
    }
    for(const x of [-.033,.033])column(x,.153,3.074,3.238,.010,g);
    painted(belfryDetails(side===2).translate(0,-2.5,0),2.5,0,g,'Belfry braces and deep sash');
    // The two lower ball finials sit on plinths. The highest square
    // cornice carries lidded urns rather than another course of balls.
    for(const [x,y,r] of [[.287,2.945,.018],[.207,3.055,.014]]){
      box(2.6*r,.008,2.6*r,x,y+.004,x,stone,g);
      mesh(new THREE.SphereGeometry(r,10,6),bronze,x,y+.007+r,x,g,'Ball finial');
    }
    box(.039,.009,.039,.158,3.2755,.158,stone,g);
    painted(urn,3.28,.158,g,'Corner urn').position.x=.158;
  }
  // The lower rotunda encloses the stair. The top colonnade screens
  // a narrow central support under the ribbed metal cap.
  round(.067,.067,.176,0,3.381,0,'#b6b3a6').name='Lantern drum';
  round(.016,.016,.105,0,3.583,0,shade).name='Lantern spindle';
  for(const [low,high,r,n] of [[3.283,3.469,.104,10],[3.523,3.635,.063,10]]){
    round(r*1.26,r*1.17,.024,0,low,0,stone);
    for(let i=0;i<n;i++){
      const a=(i+.5)*Math.PI*2/n;
      column(Math.sin(a)*r,Math.cos(a)*r,low+.012,high,r*.096,root);
    }
    round(r*1.16,r*1.30,.021,0,high+.007,0,shade);
    round(r*1.30,r*1.33,.012,0,high+.023,0,light);
  }
  round(.138,.125,.019,0,3.507,0,light);
  painted(lanternCrest(),3.516,0,root,'Open lantern crest');
  // The standing seams follow the actual cap profile. A smaller ribbed
  // socket and two collars rise above the four projecting circular lights.
  const cap=[[.068,0],[.067,.013],[.060,.042],[.049,.058],[.032,.071],[.021,.074]];
  const dome=metalWash(turned([...cap,[0,.074]],32),
    ['#594f45','#786750','#94856d','#82745e','#62594f','#aa936e','#786957']);
  painted(dome,3.664,0,root,'Metal lantern cap');
  painted(capSeams(cap),3.664,0,root,'Folded cap seams');
  round(.075,.071,.009,0,3.668,0,'#6d604f');
  const eye=turned([[.025,0],[.025,.009],[.023,.013],[.021,.012],[.020,.015],
    [.017,.016],[.015,.014],[.015,.009]],20).rotateX(Math.PI/2);
  metalWash(eye,['#544f46','#71614d','#ab9872','#655845','#978363','#bfac82','#594b40','#3a3834']);
  const oculusGlass=new THREE.CircleGeometry(.015,20);
  for(let side=0;side<4;side++){
    const g=new THREE.Group();g.rotation.y=side*Math.PI/2;root.add(g);
    box(.017,.040,.005,0,3.376,.067,'#535b59',g,'Lantern slit');
    box(.023,.004,.010,0,3.354,.068,light,g);
    const pitch=.39;
    painted(eye,3.696,.054,g,'Oculus moulding').rotation.x=-pitch;
    mesh(oculusGlass,'#374247',0,3.696+.012*Math.sin(pitch),.054+.012*Math.cos(pitch),g,'Cap oculus').rotation.x=-pitch;
  }
  const socket=[[.023,.072],[.022,.085],[.020,.093],[.015,.102],[.008,.106]];
  mesh(turned(socket,16),'#9d8b69',0,3.664,0,root,'Ribbed flagstaff socket');
  painted(capSeams(socket),3.664,0,root,'Socket ribs');
  round(.023,.023,.003,0,3.75,0,'#554f42');
  mesh(turned([[.008,0],[.008,.003],[.005,.005],[.005,.009],[.006,.01],[.006,.013],[.003,.015]]),
    bronze,0,3.77,0,root,'Flagstaff collars');
  const top=235*foot;
  round(.0038,.002,(top-3.75),0,(top+3.75)/2,0,'#b6ae92');
  // Roof-mounted floods rake up the shaft; lights inside the upper stages
  // catch cornice soffits and the backs of the columns. HLB restoration design.
  // https://hlblighting.com/project/san-francisco-ferry-building/
  function towerUplight(p:THREE.Vector3,n:THREE.Vector3){
    if(p.y<.94||p.y>3.75)return 0;
    const dx=p.x-root.position.x,dz=p.z-root.position.z;
    const radius=Math.max(.001,Math.hypot(dx,dz));
    const outward=(dx*n.x+dz*n.z)/radius;
    const shaft=(.45+.45*Math.max(0,outward))*(.90-.27*THREE.MathUtils.smoothstep(p.y,1.06,2.42));
    const gallery=.45+1.45*Math.max(0,-outward)+.83*Math.max(0,-n.y);
    return THREE.MathUtils.lerp(shaft,gallery,THREE.MathUtils.smoothstep(p.y,2.48,2.58));
  }
  const shaftLight=[1.06,1.22],galleryLight=[.97,.84];
  root.traverse(o=>{
    if(!(o instanceof THREE.Mesh))return;
    o.userData.uplight=towerUplight;
    // In HLB's west elevation photograph the limestone shaft is cooler than
    // the lit upper galleries. The golden chapter ring is separately backlit.
    o.userData.uplightTint=o.position.y<2.50?shaftLight:galleryLight;
  });
  const flag=createFerryFlag();flag.position.y=top-.007;root.add(flag);
  return {root,hands,flag};
}

export function setFerryClockTime(hands:readonly {minute:THREE.Object3D;hour:THREE.Object3D}[],hours:number,minutes:number){
  for(const {minute,hour} of hands){
    minute.rotation.z=-minutes*Math.PI/30;
    hour.rotation.z=-(hours%12+minutes/60)*Math.PI/6;
  }
}

// Retain the four dial frames and each hand's own live pivot and pick address.
// Only the two shared extrusions draw. Their untransformed positions still feed
// the paper shader, and each face keeps its original depth from the spindle.
function handPivots(sources:THREE.Mesh[]){
  const probe=sources[0];
  return sources.map(source=>{
    const face=source.parent!;
    const pivot=Object.assign(new THREE.Object3D().copy(source,false),{
      geometry:probe.geometry,material:source.material,userData:source.userData,
    });
    pivot.castShadow=false;
    pivot.raycast=(ray,hits)=>{
      const first=hits.length;
      probe.matrixWorld.copy(pivot.matrixWorld);
      probe.raycast(ray,hits);
      for(let i=first;i<hits.length;i++)hits[i].object=pivot;
    };
    face.remove(source);face.add(pivot);
    if(source.geometry!==probe.geometry)source.geometry.dispose();
    return pivot;
  });
}

class ClockHandDraw extends THREE.InstancedMesh {
  readonly pivots:ReturnType<typeof handPivots>;
  private readonly previous:THREE.Matrix4[];
  private readonly local=new THREE.Matrix4();

  constructor(kind:string,pivots:ReturnType<typeof handPivots>){
    super(pivots[0].geometry,pivots[0].material,pivots.length);
    this.name='Ferry clock '+kind+' hands';
    this.receiveShadow=true;this.matrixAutoUpdate=false;
    this.pivots=pivots;
    this.previous=pivots.map((p,i)=>{
      p.parent!.updateMatrix();p.updateMatrix();
      const m=new THREE.Matrix4().multiplyMatrices(p.parent!.matrix,p.matrix);
      this.setMatrixAt(i,m);
      return m;
    });
    // Program warm-up queries the aggregate sphere directly. Enclose the
    // entire sweep even when the last camera saw just one face.
    this.geometry.computeBoundingSphere();
    const bounds=this.geometry.boundingSphere!;
    this.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,dialY,0),
      pivots[0].position.z+bounds.center.length()+bounds.radius);
    this.raycast=()=>{}; // The individual pivots own picking, even offscreen.
    this.geometry.addEventListener('dispose',()=>this.dispose());
  }

  // Three r186 asks this before WebGLObjects uploads instanceMatrix. Compact
  // only for this view, in dial order. A fixed time and view need no uploads.
  intersectsFrustum(frustum:THREE.Frustum){
    if(!frustum.intersectsObject(this)){this.count=0;return false;}
    let n=0,changed=false;
    for(const p of this.pivots){
      const face=p.parent;
      if(!face?.visible||!p.visible||!frustum.intersectsObject(p))continue;
      this.local.multiplyMatrices(face.matrix,p.matrix);
      if(!this.previous[n].equals(this.local)){
        this.previous[n].copy(this.local);this.setMatrixAt(n,this.local);changed=true;
      }
      n++;
    }
    if(changed)this.instanceMatrix.needsUpdate=true;
    this.count=n;
    return n>0;
  }
}

export function instanceClockHands(tower:ReturnType<typeof ferryClockTower>){
  const hour=handPivots(tower.hands.map(h=>h.hour));
  const minute=handPivots(tower.hands.map(h=>h.minute));
  tower.root.add(new ClockHandDraw('hour',hour),new ClockHandDraw('minute',minute));
  return tower.hands.map(({angle},i)=>({hour:hour[i],minute:minute[i],angle}));
}
