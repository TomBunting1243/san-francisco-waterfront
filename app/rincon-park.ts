import * as THREE from 'three';

// The 2022 NAIP ortho was rectified into the waterfront's rotated .06 unit/m grid.
// Pixel space on the 48 px/unit plate makes the traced planting edges repeatable.
export function rinconPoint(u:number,v:number):[number,number]{return [-42+u/48,-5+v/48];}
const outline=[[325,221],[337,205],[367,181],[400,168],[432,163],[464,165],[506,176],[549,193],
  [588,214],[626,241],[604,236],[579,235],[560,237],[550,244],[534,241],[522,247],[502,251],
  [486,249],[475,254],[459,261],[438,264],[415,260],[405,255],[384,252],[363,253],[348,246],[334,235]];
export const knollOutline=outline.map(([u,v])=>rinconPoint(u,v));
export const knollCenter=rinconPoint(457,190);
export const knollBase=.110;
// 2023 USGS San Francisco 3DEP bare-earth returns, metres. Three sampled
// contours across the traced lawn capture the long, off-center waterfront ridge.
const metres=[
  [4.7,4.7,4.9,4.9,5,5.1,5,4.8,4.6,4.3,4.4,4.6,4.6,4.6,4.6,4.7,4.5,4.6,4.6,4.5,4.4,4.5,4.5,4.5,4.5,4.5,4.6],
  [4.1,4.3,4.4,4.7,4.9,4.9,4.7,4.4,4,3.3,3.5,3.7,3.8,3.6,3.7,3.6,3.7,3.8,3.7,3.6,3.7,3.7,3.8,3.8,3.8,3.9,4.1],
  [3.7,3.9,4.2,4.5,4.7,4.8,4.5,4,3.4,3,3.1,3.2,2.9,2.9,3.2,3.2,3.2,3.1,3.1,3.2,3.2,3.2,3.2,3.3,3.3,3.3,3.6],
];
type Vertex=[number,number,number];
const grade=(m:number)=>knollBase+(m-2.9)*.06;
const summit:Vertex=[knollCenter[0],grade(5.1),knollCenter[1]];
const contours=[.33,.66,.955].map((r,k)=>knollOutline.map(([x,z],i):Vertex=>[
  knollCenter[0]+(x-knollCenter[0])*r,grade(metres[k][i]),knollCenter[1]+(z-knollCenter[1])*r,
]));
// The survey's outer samples lie inside the grass shoulder. OLIN's mounded
// landform eases back down into the surrounding promenade at the traced edge.
contours.push(knollOutline.map(([x,z]):Vertex=>[x,.108,z]));
const turf:Vertex[][]=[];
for(let i=0;i<knollOutline.length;i++){
  const j=(i+1)%knollOutline.length;
  turf.push([summit,contours[0][j],contours[0][i]]);
  for(let k=1;k<contours.length;k++){
    const a=contours[k-1][i],b=contours[k-1][j],c=contours[k][i],d=contours[k][j];
    turf.push([a,b,c],[b,d,c]);
  }
}
export function knollHeight(x:number,z:number){
  for(const [a,b,c] of turf){
    const ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2],det=ux*vz-uz*vx;
    const u=((x-a[0])*vz-(z-a[2])*vx)/det,v=(ux*(z-a[2])-uz*(x-a[0]))/det;
    if(u>=-1e-7&&v>=-1e-7&&u+v<=1.0000001)return a[1]+(b[1]-a[1])*u+(c[1]-a[1])*v;
  }
  return knollBase;
}
// The night photograph shows a bright grazing highlight on the near limb and
// separate warm pools in the grass. Fixture positions and throw are inferred.
// https://intentionallylost.com/photo-collections/cupids-span-at-night/
const [artX,artZ]=rinconPoint(458,190),artY=knollHeight(artX,artZ),azimuth=-.295;
function fromSculpture(x:number,y:number,z:number){
  return new THREE.Vector3(artX+x*Math.cos(azimuth)+z*Math.sin(azimuth),artY+y,
    artZ-x*Math.sin(azimuth)+z*Math.cos(azimuth));
}
function uplighter(x:number,z:number,target:Vertex,strength:number,radius:number){
  const origin=fromSculpture(x,0,z);origin.y=knollHeight(origin.x,origin.z)+.002;
  return {origin,aim:fromSculpture(...target).sub(origin).normalize(),strength,radius};
}
const parkLights=[
  uplighter(-.41,-.29,[-.49,.195,-.06],2.45,.19),
  uplighter(-.94,-.17,[-.91,.27,-.05],2.30,.22),
  uplighter(-.09,-.41,[-.11,1.03,.03],.62,.19),
];
function grassLight(x:number,z:number){
  let light=0;
  for(const {origin,radius} of parkLights){
    const d=((x-origin.x)/radius)**2+((z-origin.z)/(radius*.78))**2;
    if(d<1)light+=.85*(1-d)**2;
  }
  return light;
}
const incident=new THREE.Vector3();
function sculptureLight(point:THREE.Vector3,normal:THREE.Vector3){
  let light=0;
  for(const {origin,aim,strength} of parkLights){
    incident.subVectors(point,origin);
    const d=incident.length();if(d<.001)continue;
    incident.multiplyScalar(1/d);
    const beam=THREE.MathUtils.smoothstep(incident.dot(aim),.68,.985);
    const incidence=Math.max(0,-incident.dot(normal));
    light+=strength*beam*(.08+.92*incidence)/(1+.78*d*d);
  }
  return light;
}
export function rinconKnoll(){
  const positions:number[]=[],colors:number[]=[],night:number[]=[],indices:number[]=[];
  const turfTone=new THREE.Color('#829b61'),crestTone=new THREE.Color('#b9a877');
  for(const tri of turf){
    const pigments=tri.map(([x,,z])=>{
      const u=(x+42)*48-456,v=(z+5)*48-187-u*.22;
      const wear=1-THREE.MathUtils.smoothstep(Math.hypot(u/115,v/25),.48,1.1);
      return turfTone.clone().lerp(crestTone,wear);
    });
    const points=tri.map(([x,y,z])=>new THREE.Vector3(x,y,z));
    const local:number[]=[];
    function addVertex(point:THREE.Vector3,color:THREE.Color){
      const id=positions.length/3,light=grassLight(point.x,point.z);
      positions.push(point.x,point.y,point.z);colors.push(color.r,color.g,color.b);
      night.push(Math.round(255*color.r*light),Math.round(211*color.g*light),Math.round(133*color.b*light));
      return id;
    }
    for(let i=0;i<3;i++)local.push(addVertex(points[i],pigments[i]));
    // Split only where the original surveyed triangle meets a light's footprint.
    // The new vertices stay on that plane and interpolate its original day colors.
    function split(a:number,b:number,c:number){
      const pa=points[a],pb=points[b],pc=points[c];
      const xmin=Math.min(pa.x,pb.x,pc.x),xmax=Math.max(pa.x,pb.x,pc.x);
      const zmin=Math.min(pa.z,pb.z,pc.z),zmax=Math.max(pa.z,pb.z,pc.z);
      const near=parkLights.some(({origin,radius})=>origin.x+radius>xmin&&origin.x-radius<xmax&&origin.z+radius>zmin&&origin.z-radius<zmax);
      const ab=pa.distanceToSquared(pb),bc=pb.distanceToSquared(pc),ca=pc.distanceToSquared(pa);
      if(!near||Math.max(ab,bc,ca)<.084**2){indices.push(local[a],local[b],local[c]);return;}
      if(bc>=ab&&bc>=ca)[a,b,c]=[b,c,a];else if(ca>=ab)[a,b,c]=[c,a,b];
      const mid=points.length;
      points.push(points[a].clone().lerp(points[b],.5));pigments.push(pigments[a].clone().lerp(pigments[b],.5));
      local.push(addVertex(points[mid],pigments[mid]));
      split(a,mid,c);split(mid,b,c);
    }
    split(0,1,2);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(indices);
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.userData.paintVertices=true;
  geo.setAttribute('signLight',new THREE.Uint8BufferAttribute(night,3,true));
  geo.computeVertexNormals();return geo;
}

// The buff planting in OLIN’s view across the lawn follows a narrow bend.
// Along/across in the horizontal sculpture frame, then approximate height
// in metres from 2023 USGS B23 transects above the local turf.
const grassBorder=[
  [-1.48,.41,.43],[-1.28,.33,.48],[-1.08,.28,.37],[-.83,.27,.37],[-.60,.27,.47],
  [-.35,.294,.58],[-.09,.298,.65],[.18,.279,.66],[.39,.223,.50],[.61,.167,.57],
  [.80,.065,.49],[1.01,-.051,.43],[1.21,-.162,.58],[1.37,-.26,.46],
];
export function rinconGrass(){
  const pos:number[]=[],rgb:number[]=[],night:number[]=[],index:number[]=[];
  let seed=3521;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const olive=new THREE.Color('#687744'),straw=new THREE.Color('#c29d5c'),blade=new THREE.Color();
  function tuft(x:number,z:number,size:number,border:boolean){
    const h=knollHeight(x,z);
    if(h<knollBase+.06||parkLights.some(lamp=>Math.hypot(x-lamp.origin.x,z-lamp.origin.z)<.05))return;
    // Keep the whole fan on the turf, clear of the abrupt outer shoulder.
    if(Math.abs(knollHeight(x,z-size)-h)>.007||Math.abs(knollHeight(x,z+size)-h)>.007)return;
    const hue=random(),light=grassLight(x,z);
    for(let leaf=0;leaf<6;leaf++){
      const angle=2*Math.PI*(leaf+random()*.7)/6,dx=Math.cos(angle),dz=Math.sin(angle);
      const rise=size*(.64+.53*random()),spread=size*(.36+random()*(border?.42:.72));
      const width=size*(border?.091:.054)*(1+.83*random()),k=pos.length/3;
      const mx=x+dx*spread*.43,mz=z+dz*spread*.43;
      // Each stroke widens into a warm shoulder and tapers to a pale tip.
      pos.push(x-dz*width,h-.0018,z+dx*width,x+dz*width,h-.0018,z-dx*width,
        mx-dz*width*1.2,h+rise*.62,mz+dx*width*1.2,mx+dz*width,h+rise*.68,mz-dx*width,
        x+dx*spread+.003,h+rise,z+dz*spread);
      blade.copy(olive).lerp(straw,.08+.60*hue+.28*random());
      for(const value of [.55,.62,.97,1.12,1.46]){
        if(value>1.2)blade.lerp(straw,.48);
        rgb.push(blade.r*value,blade.g*value,blade.b*value);
        night.push(Math.round(255*blade.r*light*value),Math.round(214*blade.g*light*value),Math.round(136*blade.b*light*value));
      }
      index.push(k,k+2,k+3,k,k+3,k+1,k+2,k+4,k+3);
    }
  }
  const edge=new THREE.CatmullRomCurve3(grassBorder.map(([x,z,h])=>new THREE.Vector3(x,h*.06,z)));
  const clumps=184;
  for(let i=0;i<clumps;i++){
    const p=edge.getPointAt((i+random())/clumps);
    const {x,z}=fromSculpture(p.x,0,p.z+(i%2?1:-1)*(.009+.014*random()));
    tuft(x,z,p.y*(.91+.18*random()),true);
  }
  // Smaller isolated bunches along the near side pick up the grazing light.
  for(const {origin,radius} of parkLights){
    for(let i=0;i<27;i++){
      const a=random()*Math.PI*2,d=.053+random()*(radius-.053);
      tuft(origin.x+Math.cos(a)*d,origin.z+Math.sin(a)*d*.82,.014+.009*random(),false);
    }
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));g.userData.paintVertices=true;
  g.setAttribute('signLight',new THREE.Uint8BufferAttribute(night,3,true));g.setIndex(index);g.computeVertexNormals();return g;
}

// A crowned top rolls over both sides into a narrow waist. Kreysler's
// underside view and OLIN's street views show a thin projecting lip as
// the thicker underside curls up behind it, beyond each cable.
// https://www.kreysler.com/projects/all/sculpture/cupid-span
// https://theolinstudio.com/rincon-park/
function castBow(crown:THREE.CatmullRomCurve3,side:-1|1){
  const points:number[]=[],indices:number[]=[],colors:number[]=[];
  const upper=new THREE.Color('#dda751'),middle=new THREE.Color('#d69842'),lower=new THREE.Color('#bb7834');
  // Two half sections, each as (depth, width). The upper shoulder
  // stays round as the deep return tapers into a shallow projecting lip.
  type Section=[number,number,number,number,THREE.Color];
  const flank:Section[]=[
    [.041,.78,.08,.78,upper],[.108,.96,.20,.94,upper],[.205,1,.39,1,upper],[.31,.97,.58,.995,middle],
    [.44,.80,.72,.98,middle],[.68,.71,.84,.96,middle],[.87,.77,.92,.90,lower],[.958,.73,.97,.76,lower],
  ];
  const profile:Section[]=[[0,0,0,0,upper],...flank,[1,0,1,0,lower]];
  for(const [q,w,endQ,endW,ink] of [...flank].reverse())profile.push([q,-w,endQ,-endW,ink]);
  const width=profile.length,length=crown.getLength(),steps=side<0?24:30;
  // More rings in the final bend keep the rounded end continuous at Walk scale.
  const stops=Array.from({length:steps},(_,i)=>(length-.112)*i/steps);
  for(const d of [.112,.086,.074,.066,.055,.041,.027,.018,.012,.006,.002,.0001])stops.push(length-d);
  const face=(a:number,b:number,c:number)=>side>0?indices.push(a,b,c):indices.push(a,c,b);
  for(const [i,distance] of stops.entries()){
    const t=distance/length,remain=length-distance;
    const p=crown.getPointAt(t),tangent=crown.getTangentAt(t);
    const up=new THREE.Vector3(-tangent.y*side,tangent.x*side,0).normalize();
    const radius=THREE.MathUtils.lerp(side<0?.068:.075,.045,t);
    const depth=THREE.MathUtils.lerp(side<0?.119:.14,.073,t);
    const roll=Math.max(0,1-remain/.018);
    const edge=.018*(1-Math.sqrt(1-roll*roll));
    const cove=THREE.MathUtils.smoothstep(remain,.020,.080);
    for(const [j,[q,w,endQ,endW,ink]] of profile.entries()){
      const drop=THREE.MathUtils.lerp(edge+endQ*(.036-2*edge),q*depth,cove);
      const span=THREE.MathUtils.lerp(endW,w,cove)*radius*(1-.048*roll**2);
      points.push(p.x-up.x*drop,p.y-up.y*drop,p.z+span);
      colors.push(ink.r,ink.g,ink.b);
      if(i){
        const a=(i-1)*width+j,b=(i-1)*width+(j+1)%width;
        face(a,b,a+width);face(b,b+width,a+width);
      }
    }
  }
  const end=(stops.length-1)*width;
  const pivot=points.length/3;
  for(let k=0;k<3;k++)points.push((points[3*end+k]+points[3*(end+width/2)+k])*.5);
  colors.push(middle.r,middle.g,middle.b);
  for(let j=0;j<width;j++)face(pivot,end+j,end+(j+1)%width);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.userData.paintVertices=true;g.setIndex(indices);g.computeVertexNormals();return g;
}

// The four separate banks of ridges are visible in oblique photographs
// and in the 2023 USGS sections around the inclined steel core. A short
// return along the serrated edge closes each fin when seen edge-on.
// SFMOMA also identifies four lobes on the model at https://fisher.access.sfmoma.org/301/
function redFeather(nock:THREE.Vector3,axis:THREE.Vector3,radial:THREE.Vector3){
  const tangent=axis.clone().cross(radial),pts:number[]=[],cols:number[]=[],idx:number[]=[];
  const red=new THREE.Color('#c5483b'),shadow=new THREE.Color('#972d2b'),edge=new THREE.Color('#d85d49');
  const ridges=11,rows=ridges*4,rim=(rows+1)*3,back=rim+5*ridges;
  for(const sign of [1,-1]){
    for(let j=0;j<=rows;j++){
      const f=j/rows,band=j%4;
      const radius=.106+.010*THREE.MathUtils.smoothstep(f,.64,1);
      const split=band===0&&j>0&&j<rows;
      const notch=split?(j%12===0?.74:.89):band===3?.98:1;
      const width=radius*Math.min(1,.245+f*3.55)*notch;
      const ridge=band===0?.001:band===1?.006:.009;
      const ink=band===0?shadow:band===1?edge:red;
      for(const u of [0,.54,1]){
        const r=THREE.MathUtils.lerp(.016,width,u);
        // The ends lift clear of the metal cap. The upper returns fan
        // out from the nock and leave a distinct V in the silhouette.
        const curl=1.19*Math.min(.065,r-.016)-.15*Math.max(0,r-.081);
        const lift=THREE.MathUtils.lerp(.70*(r-.016),curl,THREE.MathUtils.smoothstep(f,.80,1));
        const p=nock.clone().addScaledVector(axis,-.501+.493*f+lift)
          .addScaledVector(radial,r).addScaledVector(tangent,sign*.0055+(ridge-.004)*u);
        pts.push(p.x,p.y,p.z);cols.push(ink.r,ink.g,ink.b);
      }
      if(j&&sign===1)for(let k=0;k<2;k++){
        const a=(j-1)*3+k,b=a+3;
        idx.push(a,b,a+1,a+1,b,b+1,back+a,back+a+1,back+b,back+a+1,back+b+1,back+b);
      }
    }
    // A separate edge strip keeps the rim normals out of the broad faces.
    // Split the strip at the notches so each small cut can hold its shadow.
    for(let rib=0;rib<ridges;rib++)for(let j=0;j<=4;j++){
      const k=((sign>0?0:back)+3*(rib*4+j)+2)*3;
      pts.push(pts[k],pts[k+1],pts[k+2]);cols.push(cols[k],cols[k+1],cols[k+2]);
      if(j&&sign>0){
        const b=rim+rib*5+j,a=b-1;
        idx.push(a,b,back+a,b,back+b,back+a);
      }
    }
  }
  for(const a of [0,1]){
    const b=rows*3+a;
    idx.push(a,a+1,a+back,a+1,a+1+back,a+back,b,b+back,b+1,b+1,b+back,b+back+1);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));g.userData.paintVertices=true;
  g.setIndex(idx);g.computeVertexNormals();return g;
}

// Registered to the existing 2024 orthophoto and the 2023 B23 returns.
// The transverse slope of the low cable supplies the .159 rad bank.
// Crown stations below are in that tilted frame. The rounded terminals
// retain the published 143 ft 9 in span beyond the last dense returns.
export function cupidsSpan(){
  const sculpture=new THREE.Group();sculpture.name="Cupid's Span";
  const palette=new Map<string,THREE.MeshStandardMaterial>();
  const v=(x:number,y:number,z=0)=>new THREE.Vector3(x,y,z);
  function solid(name:string,g:THREE.BufferGeometry,color:string){
    let m=palette.get(color);
    if(!m){m=new THREE.MeshStandardMaterial({color,roughness:.60});palette.set(color,m);}
    const mesh=new THREE.Mesh(g,m);mesh.name=name;sculpture.add(mesh);return mesh;
  }
  function rod(name:string,a:THREE.Vector3,b:THREE.Vector3,r:number,color:string,segments=1){
    const d=b.clone().sub(a),m=solid(name,new THREE.CylinderGeometry(r,r,d.length(),14,segments),color);
    m.position.copy(a).lerp(b,.5);m.quaternion.setFromUnitVectors(v(0,1),d.normalize());return m;
  }
  function limb(name:string,side:-1|1,stations:THREE.Vector3[]){
    const crown=new THREE.CatmullRomCurve3(stations);
    const cast=solid(name,castBow(crown,side),'#ffffff');
    cast.material.vertexColors=true;cast.userData.uplight=sculptureLight;cast.userData.uplightTint=[1.15,.82];
    return crown;
  }
  const low=limb('Low returning bow limb',-1,[
    v(-.18,-.068,-.057),v(-.34,.009,-.047),v(-.50,.080,-.027),v(-.70,.188,-.012),
    v(-.82,.231,-.007),v(-.94,.243,-.001),v(-1.08,.219,.008),v(-1.18,.176,.010),
    v(-1.300,.122,.009),
  ]);
  const high=limb('High swept bow limb',1,[
    v(.22,-.085,-.089),v(.38,.017,-.077),v(.50,.114,-.069),v(.62,.256,-.070),
    v(.74,.468,-.068),v(.84,.640,-.068),v(.94,.740,-.069),v(1.02,.789,-.071),
    v(1.11,.821,-.070),v(1.22,.838,-.071),v(1.336,.830,-.070),
  ]);
  const grip=new THREE.CatmullRomCurve3([v(-.18,-.13,-.057),v(-.04,-.17,-.075),v(.1,-.17,-.08),v(.22,-.14,-.089)]);
  solid('Buried bow grip',new THREE.TubeGeometry(grip,12,.046,8,false),'#d6a04d');
  const base=v(.270,-.116,-.158),nock=v(-.108,1.077,.0117);
  const axis=nock.clone().sub(base).normalize();
  const shaft=rod('Continuous stainless steel shaft',base,nock.clone().addScaledVector(axis,.003),.0215,'#a7b2b2',10);
  shaft.userData.uplight=sculptureLight;
  for(const [name,crown] of [['Low tension cable',low],['High tension cable',high]] as const){
    const at=crown.points[crown.points.length-3].clone();
    at.addScaledVector(at.clone().sub(nock).normalize(),.009);
    rod(name,at,nock,.0058,'#667076');
  }
  const normal=v(0,0,1).addScaledVector(axis,-axis.z).normalize();
  for(let i=0;i<4;i++){
    const radial=normal.clone().applyAxisAngle(axis,i*Math.PI/2+.61);
    const feather=solid('Ribbed red fletching',redFeather(nock,axis,radial),'#ffffff');
    feather.material.vertexColors=true;feather.userData.uplight=sculptureLight;
  }
  sculpture.position.set(artX,artY,artZ);sculpture.rotation.set(.159,azimuth,0,'YXZ');
  return sculpture;
}

export function rinconUplights(){
  const fixtures=new THREE.Group();fixtures.name='Rincon lawn uplights';
  const bezel=new THREE.CylinderGeometry(.010,.011,.002,10),metal=new THREE.MeshStandardMaterial({color:'#5b5b4e'});
  const optic=new THREE.SphereGeometry(.0076,10,4,0,2*Math.PI,0,Math.PI/2).scale(1,.35,1);
  const glass=new THREE.MeshStandardMaterial({color:'#b5b2a0'}),up=new THREE.Vector3(0,1,0);
  for(const {origin,aim} of parkLights){
    const axis=aim.clone().lerp(up,.55).normalize();
    const housing=new THREE.Mesh(bezel,metal);housing.name='Lawn uplight bezel';housing.position.copy(origin);
    housing.quaternion.setFromUnitVectors(up,axis);
    const lens=new THREE.Mesh(optic,glass);lens.name='Lawn uplight lens';lens.position.copy(origin).addScaledVector(axis,.0011);
    lens.quaternion.copy(housing.quaternion);lens.userData.signLight=[.96,.82,.54];
    fixtures.add(housing,lens);
  }
  return fixtures;
}
