import * as THREE from 'three';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import fontData from './harbor-font.json' with {type:'json'};
import {footprintGeometry} from './sf-map.ts';

type Building={id:number;p:number[][]};
type Point=[number,number];
type Window={x:number;y:number;z:number;ry:number;w:number;h:number};

const epicId=188401113, waterbarId=188401115;
const angle=Math.atan2(-.153,.988),cos=Math.cos(angle),sin=Math.sin(angle);
const grade=.11,m=.06;
const font=new FontLoader().parse(fontData);
const materials=new Map<string,THREE.MeshStandardMaterial>();
const local=([x,z]:number[]):Point=>[cos*(x+40)-sin*(z+1),sin*(x+40)+cos*(z+1)];
const metal='#4e5957',glass='#588186',timber='#937862',terracotta='#a6674b';

// Both buildings were completed in 2008, with a public piazza between them.
// https://www.sfport.com/media/9230/download (Port history, H5)
// https://www.epicsteak.com/  https://www.waterbarsf.com/
// https://www.sfpdv.com/waterbar (published view looking south from EPIC)
// In this orthogonal frame u increases toward Cupid's Span, v toward the bay.
// Heights below are metres above the promenade, checked on USGS 2023 first
// returns. OSM supplies the walls; SF 2024 orthophotography locates roof plant.
export function addRinconRestaurant(b:Building,root:THREE.Group,windows:Window[]){
  if(b.id!==epicId&&b.id!==waterbarId)return false;
  const epic=b.id===epicId,outline=b.p.slice(0,-1).map(local);
  const site=new THREE.Group();site.name=epic?'EPIC Steak · Rincon Park':'Waterbar · Rincon Park';
  site.position.set(-40,0,-1);site.rotation.y=angle;root.add(site);
  const cube=new THREE.BoxGeometry();
  function part(g:THREE.BufferGeometry,color:string,parent:THREE.Object3D=site){
    let mat=materials.get(color);
    if(!mat){mat=new THREE.MeshStandardMaterial({color,roughness:.8});materials.set(color,mat);}
    const mesh=new THREE.Mesh(g,mat);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh;
  }
  function box(w:number,h:number,d:number,x:number,y:number,z:number,c:string,parent:THREE.Object3D=site){
    const o=part(cube,c,parent);o.position.set(x,y,z);o.scale.set(w,h,d);return o;
  }
  function slab(ring:Point[],y:number,depth:number,color:string,name:string){
    const o=part(footprintGeometry(ring,depth),color);o.position.y=y;o.name=name;return o;
  }
  // Clip roof plates at real changes of level without spanning the notches in
  // either mapped facade or building a large continuous box across the piazza.
  function clip(ring:Point[],axis:0|1,cut:number,greater:boolean){
    const out:Point[]=[];
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length];
      const keep=(p:Point)=>greater?p[axis]>=cut:p[axis]<=cut;
      if(keep(a))out.push(a);
      if(keep(a)!==keep(b)){const t=(cut-a[axis])/(b[axis]-a[axis]);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}
    }
    return out;
  }
  function nameplate(label:string,width:number,y:number,out:number,g:THREE.Object3D,ink:string){
    const geo=new THREE.ShapeGeometry(font.generateShapes(label,1),4);geo.computeBoundingBox();
    const bb=geo.boundingBox!,scale=width/(bb.max.x-bb.min.x);
    geo.translate(-(bb.max.x+bb.min.x)/2,-(bb.max.y+bb.min.y)/2,0);geo.scale(scale,scale,scale);
    const letters=part(geo,ink,g);letters.position.set(0,y,out);letters.name=label+' lettering';
  }
  const signed=outline.reduce((sum,p,i)=>{const q=outline[(i+1)%outline.length];return sum+p[0]*q[1]-q[0]*p[1];},0);
  const trim=epic?'#6e746d':'#aaa68c',stone=epic?'#c9b397':terracotta;
  const floor=grade+.012;
  // Low Waterbar deck faces its sister restaurant; EPIC's bay wing has a
  // lower white membrane roof than its street-facing block.
  const topAt=(u:number,v:number)=>grade+m*(epic?(v>-.15?4.8:6.1):(u>-.445?3.6:6.0));
  function face(a:Point,b:Point){
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
    const nx=(signed>0?dz:-dz)/len,nz=(signed>0?-dx:dx)/len;
    const g=new THREE.Group();g.position.set((a[0]+b[0])/2,0,(a[1]+b[1])/2);g.rotation.y=Math.atan2(nx,nz);site.add(g);
    return {len,nx,nz,g};
  }
  function facade(a:Point,b:Point,edge:number){
    const {len,nx,nz,g}=face(a,b),u=g.position.x,v=g.position.z;
    const roof=topAt(u-nx*.008,v-nz*.008),height=roof-floor;
    const door=epic?edge===12:edge===2,service=epic?edge===10:edge===9;
    const brickWall=!epic&&(edge===0||edge===7||edge===9);
    const podium=brickWall?height:epic?(v<-.70?.14:.055):.044;
    // On illuminated dining frontages each jamb, glazing bar and
    // soffit samples the apertures in its own wall, so a corner is an occluder.
    const bounce=!brickWall&&!service&&(nz>.3||(epic?nx<-.5:nx>.5));
    const panes:THREE.Mesh[]=[];
    const inverse=new THREE.Matrix4(),localPoint=new THREE.Vector3(),localNormal=new THREE.Vector3();
    let haveFrame=false;
    function incident(point:THREE.Vector3,normal:THREE.Vector3){
      if(!haveFrame){inverse.copy(g.matrixWorld).invert();haveFrame=true;}
      localPoint.copy(point).applyMatrix4(inverse);
      localNormal.copy(normal).transformDirection(inverse);
      let sum=0;
      for(const pane of panes){
        const level=pane.userData.signLight?.[0];
        if(!level)continue;
        const {position,scale}=pane;
        const depth=localPoint.z-(position.z+scale.z/2);
        // The opaque facade blocks rays to the rear. Its projecting receivers
        // also see the first strip of promenade lit by this same pane.
        if(localPoint.z<.014||depth>.065)continue;
        const halfW=scale.x*.46,halfH=scale.y*.46;
        const x=THREE.MathUtils.clamp(localPoint.x-position.x,-halfW,halfW);
        const y=THREE.MathUtils.clamp(localPoint.y-position.y,-halfH,halfH);
        const dx=position.x+x-localPoint.x;
        if(Math.abs(dx)>.12)continue;
        if(depth>0){
          // Average across the local part of the pane. A thin mullion can
          // receive light from the left or right even right over the glass.
          for(const shift of [-.018,.018]){
            const sx=position.x+THREE.MathUtils.clamp(x+shift,-halfW,halfW)-localPoint.x;
            const sy=position.y+THREE.MathUtils.clamp(y+shift,-halfH,halfH)-localPoint.y;
            const d2=sx*sx+sy*sy+depth*depth;
            const facing=sx*localNormal.x+sy*localNormal.y-depth*localNormal.z;
            sum+=.5*level*depth*Math.max(0,facing)/d2/(1+d2/.0016);
          }
        }
        // A short, diffuse second bounce from the paving in front of the
        // opening reaches the lower stonework and outer faces of the jambs.
        // Keep the receiver above and in front of the base of this wall.
        const down=grade-localPoint.y,out=.115-localPoint.z;
        const d2=dx*dx+down*down+out*out;
        const facing=dx*localNormal.x+down*localNormal.y+out*localNormal.z;
        const baseLight=1/(1+Math.max(0,position.y-scale.y/2-grade)*7);
        sum+=level*baseLight*Math.max(0,facing)/Math.sqrt(d2)/(1+d2/.018)*.80;
      }
      return sum*1.5;
    }
    function receiver(mesh:THREE.Mesh){
      if(bounce){mesh.userData.uplight=incident;mesh.userData.uplightTint=[.63,.29];}
    }
    box(len,height,.024,0,floor+height/2,-.009,brickWall?stone:metal,g);
    receiver(box(len,podium,.030,0,floor+podium/2,0,stone,g));
    if(!brickWall){
      const bays=Math.max(1,Math.round(len/(epic?.20:.23))),bw=len/bays;
      for(let j=0;j<bays;j++){
        const x=(j+.5)*bw-len/2,isDoor=(door||service)&&j===Math.floor(bays/2);
        const bottom=isDoor?floor:floor+podium,head=roof-.027;
        const bg=isDoor?(service?'#777d73':'#4d635f'):glass;
        const diningPane=box(bw-.014,head-bottom,.016,x,(bottom+head)/2,.011,bg,g);
        diningPane.name=isDoor?(service?'Service door':'Dining entrance glazing'):'Dining room glass';
        // Bay-facing dining windows cast warm light across the waterfront terrace.
        // https://doc.epicsteak.com/pdf/EpicRoasthouse_PrivateDining.pdf
        // https://www.waterbarsf.com/about/
        if(bounce){
          const level=(j+edge)%5===1?.46:.70;
          diningPane.userData.signLight=[level,level*(epic?.57:.63),level*.29];
          panes.push(diningPane);
          if(j%2===0)diningPane.userData.ferryWalkPool={radius:.64,strength:.52};
        }
        if(isDoor){
          box(.007,.031,.009,x+bw*.25,floor+.063,.025,'#c3b295',g);
          receiver(box(bw,.012,.062,x,floor+.146,.029,epic?'#617e7b':metal,g));
        }else if(head-bottom>.085){
          const frame=epic?metal:'#5e5547';
          receiver(box(bw,.009,.021,x,bottom+(head-bottom)*.63,.020,frame,g));
          receiver(box(.009,head-bottom,.021,x,(bottom+head)/2,.020,frame,g));
          // Opening quads on the bay and park elevations, inside each jamb.
          if((nz>.3||nx>.5)&&j%2===1){
            const x0=u+nz*(x-bw*.23)+nx*.023,z0=v-nx*(x-bw*.23)+nz*.023;
            const wx=cos*nx+sin*nz,wz=-sin*nx+cos*nz;
            windows.push({x:-40+cos*x0+sin*z0,z:-1-sin*x0+cos*z0,y:bottom+(head-bottom)*.32,
              ry:Math.atan2(wx,wz),w:bw*.38,h:(head-bottom)*.52});
          }
        }
        receiver(box(epic?.018:.038,height,.041,x-bw/2+.006,floor+height/2,.012,epic?trim:stone,g));
      }
    }
    receiver(box(len+.012,.022,.060,0,roof-.009,.006,metal,g));
    if(epic&&edge===12){
      // The street entry sits beneath the grey-clad sign block and shallow
      // projecting canopy. The facade photograph shows raised red initials.
      const w=.27;
      box(w,.15,.032,0,roof-.077,.032,'#9c9d92',g);
      nameplate('EPIC',.16,roof-.078,.050,g,'#923e3c');
      box(w+.025,.012,.11,0,floor+.15,.055,'#687e78',g);
    }
    if(!epic&&edge===0){
      nameplate('Waterbar',Math.min(.23,len*.63),floor+height*.55,.019,g,'#536eaf');
      for(let j=1;j<5;j++)box(len-.014,.003,.005,0,floor+j*height/5,.018,'#a87759',g);
    }
  }
  // Waterbar About gallery (gallery credit to Hardy Wilson, individual photos unsigned).
  // 19729Waterbar_About_19 and 6128Waterbar_1378 show seven split windows,
  // paired brick piers and three distinct uplight washes on the bay elevation.
  // Fit the continuous window rhythm to the chord of OSM edges 3 and 4.
  // The intermediate node departs by <.007 scene units. The roof keeps it.
  function waterbarBay(){
    const {g,len}=face(outline[3],outline[5]);
    g.name='Waterbar promenade windows';
    const pier=.084,pitch=(len-pier)/7,clear=pitch-pier;
    const head=grade+6*m-.025,sill=floor+.022,rail=.35;
    const iron='#403e3c',reveal='#844d3c';
    // Close the recess behind the lower panes. Set the three existing
    // window reflections behind the table silhouettes.
    box(len,.034,.176,0,sill-.017,-.068,'#b8aba0',g);
    box(len,.012,.171,0,head-.004,-.071,'#745744',g);
    box(len,.026,.034,0,head+.011,.021,'#b59773',g);
    box(len+.008,.006,.060,0,head+.025,.012,metal,g);
    box(len,head-sill,.012,0,(head+sill)/2,-.156,'#38494c',g);
    for(const side of [-1,1])box(.025,head-sill,.168,side*(len-.025)/2,(head+sill)/2,-.069,reveal,g);

    // Bake the warm wash into the exposed brick only. The center joint and
    // inner returns stay dark. No dynamic lights or new ground light field.
    const brick=new THREE.BoxGeometry(.038,head-grade,.056);
    const washed=new THREE.BoxGeometry(.038,head-grade,.056,1,5,1),pos=washed.attributes.position;
    const light=new Uint8Array(pos.count*3);
    for(let k=0;k<pos.count;k++){
      if(washed.attributes.normal.getZ(k)<.9)continue;
      const h=pos.getY(k)+(head-grade)/2;
      const gain=.78/(1+(h/.095)**2);
      light.set([255*gain,147*gain,48*gain],3*k);
    }
    washed.setAttribute('signLight',new THREE.BufferAttribute(light,3,true));
    const globe=new THREE.IcosahedronGeometry(1,0);
    const toWorld=new THREE.Matrix4().makeRotationY(angle+g.rotation.y)
      .setPosition(g.position.clone().applyQuaternion(site.quaternion).add(site.position));
    const top=new THREE.CylinderGeometry(.032,.032,.004,10);
    for(let i=0;i<=7;i++){
      const post=(i-3.5)*pitch,lit=i===1||i===3||i===7;
      box(pier-.004,head-grade,.061,post,(head+grade)/2,-.015,reveal,g);
      for(const side of [-1,1]){
        const rib=part(lit?washed:brick,side<0?'#aa654d':'#b16b50',g);
        rib.position.set(post+side*.023,(head+grade)/2,.002);
        rib.name='Waterbar brick pier';
      }
      if(lit){
        box(.031,.005,.017,post,grade+.0025,.042,iron,g);
        const lens=box(.024,.0015,.011,post,grade+.0055,.042,'#ebcb8b',g);
        lens.name='Waterbar grazer';lens.userData.signLight=[.96,.70,.32];
      }
      if(i===7)break;
      const x=post+pitch/2;
      const transom=box(clear,head-rail,.01,x,(head+rail)/2,.001,i%2?'#628187':'#55757d',g);
      transom.name='Dining room glass';
      transom.userData.signLight=[.073,.059,.046];
      if(i%2===0)transom.userData.ferryWalkPool={radius:.64,strength:.52};
      for(const y of [rail,.38,.41])
        box(clear,y===rail?.012:.005,.019,x,y,.008,iron,g).name='Waterbar transom bar';
      box(.008,head-sill,.023,x,(head+sill)/2,.009,iron,g).name='Waterbar central mullion';
      box(clear,.006,.034,x,sill+.003,.001,iron,g);
      for(const side of [-1,1])box(.006,head-sill,.026,x+side*(clear/2-.003),(head+sill)/2,.002,iron,g);
      const back=box(pitch-.003,head-sill,.006,x,(head+sill)/2,-.147,i%2?'#455a5c':'#506469',g);
      back.name='Waterbar dining backdrop';
      back.userData.signLight=i%2?[.16,.092,.055]:[.096,.076,.069];
      if(i%2===1){
        const point=new THREE.Vector3(x-clear*.24,.262,-.141).applyMatrix4(toWorld);
        windows.push({...point,ry:angle+g.rotation.y,w:clear*.39,h:.122});
      }
      // About 05, 10, 11 and 17 show teal seats, round tables and colored
      // glass over the bar. Furniture spacing and pendant positions are inferred.
      if(i===1){
        box(clear,.056,.054,x,sill+.028,-.089,timber,g);
        box(clear+.004,.006,.065,x,sill+.059,-.089,'#dec3a3',g).userData.signLight=[.34,.21,.10];
        for(const [dx,y,r] of [[-.057,.295,.011],[-.037,.267,.014],[-.016,.314,.01],[.007,.279,.012],[.032,.254,.01],[.053,.305,.015]]){
          const z=dx<0?-.078:-.099;
          box(.0014,head-y,.0014,x+dx,(head+y)/2,z,iron,g);
          const bead=part(globe,r>.011?'#da8b47':'#d6b474',g);
          bead.position.set(x+dx,y,z);bead.scale.setScalar(r);
          bead.name='Waterbar pendant';bead.userData.signLight=r>.011?[.95,.39,.09]:[.84,.64,.28];
        }
      }else{
        const z=i%2?-.087:-.069;
        const table=part(top,'#b88056',g);
        table.position.set(x,sill+.044,z);table.name='Waterbar table';
        table.userData.signLight=[.29,.14,.06];
        box(.009,.042,.009,x,sill+.021,z,iron,g);
        for(const side of [-1,1]){
          const cx=x+side*.047;
          box(.029,.006,.032,cx,sill+.026,z,'#326268',g);
          box(.006,.029,.032,cx+side*.012,sill+.043,z,'#3a7779',g).userData.signLight=[.018,.052,.052];
          for(const leg of [-1,1])box(.005,.023,.024,cx+leg*.011,sill+.0115,z,timber,g);
        }
      }
    }
  }
  for(let i=0;i<outline.length;i++){
    if(!epic&&i===3){waterbarBay();continue;}
    if(!epic&&i===4)continue;
    const a=outline[i],b=outline[(i+1)%outline.length];
    const axis=epic?1:0,cut=epic?-.15:-.445;
    if((a[axis]-cut)*(b[axis]-cut)<0){
      const t=(cut-a[axis])/(b[axis]-a[axis]),mid:Point=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];
      facade(a,mid,i);facade(mid,b,i);
    }else facade(a,b,i);
  }
  const roofAxis=epic?1:0,cut=epic?-.15:-.445;
  const high=clip(outline,roofAxis,cut,false),low=clip(outline,roofAxis,cut,true);
  const highY=grade+(epic?6.1:6.0)*m,lowY=grade+(epic?4.8:3.6)*m;
  slab(high,highY-.025,.025,epic?'#cdc9b9':'#bdb9aa','Main flat roof');
  slab(low,lowY-.020,.020,epic?'#dad6c5':'#a59077',epic?'Bay dining wing roof':'North dining deck');
  const seam=high.filter(p=>Math.abs(p[roofAxis]-cut)<.00001).sort((a,b)=>a[1-roofAxis]-b[1-roofAxis]);
  if(seam.length>=2){
    const {g,len}=face(seam[0],seam.at(-1)!);
    box(len,highY-lowY,.025,0,(highY+lowY)/2,0,epic?'#acaaa0':stone,g);
  }
  const plantU=epic?1.84:-1.36,plantV=epic?-.55:.15;
  box(epic?.71:.79,.065,.32,plantU,highY+.032,plantV,'#91928a').name='Screened roof plant';
  for(let j=0;j<4;j++){
    const u=plantU-.25+j*.16;
    box(.119,.045+(j%2)*.020,.134,u,highY+.085,plantV,'#aaa99e');
    const vent=part(new THREE.CylinderGeometry(.032,.032,.008,10),'#646e6a');
    vent.position.set(u,highY+.111+(j%2)*.02,plantV);
  }
  if(!epic){
    // Two dark square parasols and horizontal steel rails on Waterbar's raised
    // north deck are visible from the public dining piazza.
    for(const edge of [0,1]){
      const a=outline[edge],b=outline[edge+1],{g,len}=face(a,b);
      for(let k=0;k<=4;k++)box(len,.004,.006,0,lowY+.018+k*.012,.004,metal,g);
      for(const t of [-.45,0,.45])box(.008,.071,.008,t*len,lowY+.035,.004,metal,g);
    }
    for(const v of [-.47,-.25]){
      const canopy=part(new THREE.ConeGeometry(.111,.034,4),'#615f56');
      canopy.position.set(-.26,lowY+.139,v);canopy.rotation.y=Math.PI/4;
      box(.006,.134,.006,-.26,lowY+.066,v,timber);
    }
  }
  return true;
}
