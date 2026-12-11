// Historical Crossroads, 699 Delancey. The georeference is the 2024 City
// orthophoto. Furnishings and occupancy interpret the 2007 lunch photograph.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const scale=.06, metresPerPixel=.059;
const east=new T.Vector3(-.03552029735,0,.04836012986).normalize();

export function crossroadsGarden(y:number){
  // Plate origin at pixel (650,550), +x east, +z south. y is finished paving.
  const root=new T.Group();
  root.name='Crossroads Café garden';
  root.position.set(-82.55136,y,-29.328124);
  root.rotation.y=Math.atan2(-east.z,east.x);
  root.scale.setScalar(scale);
  const stone='#ae9c87',iron='#384643',treeBark='#64574e';
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.93});
  type V=[number,number,number];
  function at(u:number,v:number,h=0):V{return [(u-650)*metresPerPixel,h,(v-550)*metresPerPixel];}
  // Sparse 2023 class-2 medians in metre-radius bins. Interpolate between
  // them and keep each dining setting level around its measured station.
  const stations=[
    [450,592,3.635],[540,565,3.680],[811,430,3.480],[895,420,3.440],
    [765,574,3.840],[1050,476,3.400]
  ].map(([u,v,h])=>at(u,v,h-3.635));
  function interiorGrade(x:number,z:number){
    let total=0,weights=0;
    for(const [a,h,b] of stations){
      const d=Math.max(0,Math.hypot(x-a,z-b)-1.95);
      if(d===0)return h;
      const weight=1/(d*d);total+=weight*h;weights+=weight;
    }
    return total/weights;
  }
  function terraceGrade(x:number,z:number){
    const u=x/metresPerPixel+650;
    const interior=interiorGrade(x,z);
    if(u<570)return .04+(interior-.04)*Math.min(1,Math.max(0,(u-550)/20));
    if(u>930)return -.20+(interior+.20)*Math.min(1,Math.max(0,(950-u)/20));
    return interior;
  }
  const pieces:T.BufferGeometry[]=[];
  function add(geometry:T.BufferGeometry,color:string,grade=interiorGrade){
    const g=geometry.index?geometry.toNonIndexed():geometry;
    g.deleteAttribute('uv');
    const pos=g.getAttribute('position');
    for(let i=0;i<pos.count;i++)pos.setY(i,pos.getY(i)+grade(pos.getX(i),pos.getZ(i)));
    const tint=new T.Color(color),rgb=new Float32Array(g.getAttribute('position').count*3);
    for(let i=0;i<rgb.length;i+=3){rgb[i]=tint.r;rgb[i+1]=tint.g;rgb[i+2]=tint.b;}
    g.setAttribute('color',new T.BufferAttribute(rgb,3));pieces.push(g);
  }
  function finish(name:string){
    const mesh=new T.Mesh(mergeGeometries(pieces),material);pieces.length=0;
    mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);return mesh;
  }
  function box(p:V,w:number,h:number,d:number,c:string){add(new T.BoxGeometry(w,h,d).translate(...p),c);}
  function round(p:V,r:number,top:number,h:number,c:string,n=12){
    add(new T.CylinderGeometry(top,r,h,n).translate(...p),c);
  }
  function rod(a:V,b:V,r:number,c:string,r2=r){
    const dir=new T.Vector3(...b).sub(new T.Vector3(...a));
    const geo=new T.CylinderGeometry(r2,r,dir.length(),6);
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()));
    add(geo.translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2),c);
  }
  function paving(pts:number[][],color:string,h:number,grade=interiorGrade){
    const s=new T.Shape();
    pts.forEach(([u,v],i)=>{const [x,,z]=at(u,v);if(i)s.lineTo(x,-z);else s.moveTo(x,-z);});
    const base=new T.ShapeGeometry(s).rotateX(-Math.PI/2).translate(0,h,0);
    const pos=base.getAttribute('position'),ix=base.index!;
    const vertices:number[]=[];
    function split(a:T.Vector3,b:T.Vector3,c:T.Vector3){
      const ab=a.distanceToSquared(b),bc=b.distanceToSquared(c),ca=c.distanceToSquared(a);
      if(Math.max(ab,bc,ca)<2.25){
        vertices.push(...a.toArray(),...b.toArray(),...c.toArray());return;
      }
      if(bc>ab&&bc>=ca){split(b,c,a);return;}
      if(ca>ab&&ca>bc){split(c,a,b);return;}
      const m=a.clone().lerp(b,.5);split(a,m,c);split(m,b,c);
    }
    const vertex=(i:number)=>new T.Vector3().fromBufferAttribute(pos,ix.getX(i));
    for(let i=0;i<ix.count;i+=3)split(vertex(i),vertex(i+1),vertex(i+2));
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.computeVertexNormals();add(g,color,grade);
  }
  // Visible paved end apron, north terrace, central lawn. Retain open space
  // at the Delancey bulb and on the Embarcadero side of the wall.
  paving([[550,520+1/3],[562,526],[625,469],[646,455],[720,420],[796,406],[850,398],[864,346],[885,348],[880,395],[950,395-70*5/145],[950,438-17*14/91],[933,438],[867,448],[810,447],[714,465],[645,490],[597,544],[608,557],[586,603],[550,630]],stone,0,terraceGrade);
  paving([[607,552],[655,500],[718,477],[831,451],[923,463],[995,512],[975,670],[922,762],[782,765],[654,694],[576,633]],'#86945e',-.008);
  const trees:[number,number,number,string][]=[
    [690,458,3.8,'#86565c'],[745,381,4.4,'#66815b'],[736,515,3.7,'#7d925d'],
    [935,386,4.1,'#748657'],[993,483,4.8,'#698654'],[659,635,4.5,'#708451'],
    [912,661,5.1,'#668050']
  ];
  for(const [u,v,h,c] of trees){
    const [x,,z]=at(u,v);
    round([x,-.018,z],.64,.62,.04,'#665f48',7);
    rod([x,-.02,z],[x+.12,h*.62,z],.13,treeBark,.078);
    for(let k=0;k<3;k++){
      const a=k*2.1+u*.01,dx=1.05*Math.cos(a),dz=1.05*Math.sin(a);
      rod([x+.12,h*.43,z],[x+dx,h*.79,z+dz],.085,treeBark,.042);
      add(new T.IcosahedronGeometry(1,k===1?1:0).scale(1.46,h*.31,1.48).rotateY(a).translate(x+dx,h*.80,z+dz),c);
    }
  }
  // The 2013 view shows a low stone-edged flower bed in front of the
  // dark-leaved tree. Leave the stepping-stone line and terrace open.
  for(let i=0;i<15;i++){
    const u=652+i*3,v=496+Math.sin(i*.3)*3;
    const [x,,z]=at(u,v);
    box([x,.031,z],.18,.075,.13,'#98927e');
    const green=new T.IcosahedronGeometry(.16,0).scale(1.4,.80,1.2);
    add(green.translate(x,.10,z+.21),'#66784d');
    add(new T.IcosahedronGeometry(.052,0).translate(x,.218,z+.19),i%2?'#c2a34c':'#a77897');
  }
  // Fountain basin and stacked bowls in the lawn, as in Orozco's garden view.
  const [fx,,fz]=at(765,574);
  round([fx,.05,fz],.85,.85,.10,'#888479');
  round([fx,.28,fz],.22,.14,.38,stone);
  round([fx,.55,fz],.25,.54,.16,stone);
  round([fx,.78,fz],.11,.10,.32,stone);
  round([fx,.98,fz],.13,.29,.09,stone);
  for(let k=0;k<8;k++){
    const u=783+12*k, v=655-17*k;box(at(u,v,.004),.62,.022,.34,'#c1b4a0');
  }
  // Partial iron and masonry boundary along the east walk. End before gate.
  for(const [u,v,toU,toV] of [[1016,546,1005,667],[1005,667,995,766]]){
    const a=at(u,v),b=at(toU,toV);
    const len=Math.hypot(a[0]-b[0],a[2]-b[2]),yaw=Math.atan2(b[0]-a[0],b[2]-a[2]);
    add(new T.BoxGeometry(.23,.44,len).rotateY(yaw).translate((a[0]+b[0])/2,.22,(a[2]+b[2])/2),'#a66d61');
    for(const h of [.52,1.33,1.43])rod([a[0],h,a[2]],[b[0],h,b[2]],.026,iron);
    const bars=Math.ceil(len/.20);
    for(let i=0;i<=bars;i++){const f=i/bars;box([a[0]+(b[0]-a[0])*f,.965,a[2]+(b[2]-a[2])*f],.024,1.05,.024,iron);}
  }
  // Flat-capped rendered piers, as seen from the garden in Orozco
  // IMG_0456 and from the street in KartaView 1352479/311 (2019).
  // Interpret the rhythm at existing wall vertices. Keep the cap overhang
  // on the garden side and stop short of the unregistered gate.
  for(const [u,v] of [[1016,546],[1005,667],[995,766]]){
    const [x,,z]=at(u,v);
    box([x-.112,.79,z],.36,1.60,.37,'#a66d61');
    box([x-.112,1.637,z],.43,.094,.46,'#b6ad99');
  }
  // Low clusters behind the rail in Orozco's April 2013 garden view.
  // Keep their bases inside the lawn, clear of both paths and tree wells.
  for(const [u,v,h] of [[964,558,.92],[974,570,.68],[960,578,.72],
    [958,631,.62],[966,641,.86],[956,648,.65],[947,656,.5]]){
    const [x,,z]=at(u,v);
    add(new T.IcosahedronGeometry(1,0).scale(.72,h*.66,.68).rotateY(u*.27)
      .translate(x,h*.45,z),h>.75?'#668050':'#7d925d');
  }
  // Liz Hafalia / Chronicle, Crossroads lunch, July 2007. Turn each
  // setting as a unit on its level patch so the two pairs read in profile
  // from the public approaches. The bearings and poses are illustrative.
  const tables=[[811,430,Math.PI/6],[895,420,-Math.PI/6]];
  function setting(build:(x:number,z:number,t:number)=>void){
    tables.forEach(([u,v,yaw],t)=>{
      const [x,,z]=at(u,v),start=pieces.length;
      build(x,z,t);
      for(let i=start;i<pieces.length;i++)pieces[i].translate(-x,0,-z).rotateY(yaw).translate(x,0,z);
    });
  }
  const shirts=['#75899a','#a55f4f','#516f6d','#bc9f70'];
  setting((x,z)=>{
    box([x,.72,z],.82,.06,.78,'#a57b59');round([x,.36,z],.063,.063,.66,iron,8);
    round([x,.03,z],.31,.31,.06,iron);
    for(const side of [-1,1]){
      const cx=x+.69*side;
      box([cx,.426,z],.42,.048,.43,iron);
      for(const dx of [-.18,.18])for(const dz of [-.18,.18])
        box([cx+dx,.202,z+dz],.028,.404,.028,iron);
      for(const dz of [-.19,.19])box([cx+side*.2,.64,z+dz],.028,.42,.028,iron);
      for(const h of [.65,.81])box([cx+side*.2,h,z],.03,.06,.40,iron);
      for(const dz of [-.065,.065])box([cx+side*.2,.63,z+dz],.019,.36,.019,iron);
    }
  });
  finish('Garden paving, planting, fountain and café furniture');

  function surface(xyz:number[],color:string){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.computeVertexNormals();add(g,color);
  }
  // Tapered sections carry the shirt into the shoulders and the neck
  // into the jaw. Vary lean and hairline without a separate figure draw.
  function diner(cx:number,z:number,side:number,i:number,skin:string){
    const shirt=shirts[i],hair=['#554338','#3c3736','#766252','#483f39'][i];
    const lean=[.145,.04,.112,-.016][i],turn=[-.094,.042,.034,-.036][i];
    const section=(y:number,depth:number,width:number,f:number,hairline=false)=>{
      return Array.from({length:8},(_,j):V=>{
        const a=j*Math.PI/4,dx=Math.cos(a),dz=Math.sin(a);
        return [cx-side*lean*f+dx*depth,y-(hairline?.046*side*dx:0),z+turn*f+dz*width];
      });
    };
    let lower=section(.556,.102,.14,0);
    function band(upper:V[],color:string){
      const xyz:number[]=[];
      for(let k=0;k<8;k++){
        const n=(k+1)%8;
        xyz.push(...lower[k],...upper[k],...upper[n],...lower[k],...upper[n],...lower[n]);
      }
      surface(xyz,color);lower=upper;
    }
    band(section(.695,.128,.157,.18),shirt);
    if(i===2){
      for(const y of [.77,.87]){
        band(section(y,.134,.178,(y-.56)*1.6),shirt);
        band(section(y+.022,.134,.18,(y-.538)*1.6),'#d0c5a6');
      }
    }
    band(section(.945,.121,.195,.64),shirt);
    band(section(1.007,.091,.154,.76),shirt);
    band(section(1.024,.066,.067,.8),shirt);
    band(section(1.075,.063,.063,.89),skin);
    band(section(1.127,.107,.094,1),skin);
    band(section(1.181,.118,.104,1,true),skin);
    band(section(1.262,.105,.102,1),hair);
    band(section(1.315,.065,.068,1),hair);
    const crown:number[]=[];
    for(let k=0;k<8;k++)crown.push(...lower[k],cx-side*lean,1.334,z+turn,...lower[(k+1)%8]);
    surface(crown,hair);
    if(i===1)add(new T.IcosahedronGeometry(.067,0).translate(cx-side*lean+side*.107,1.245,z+turn),hair);
    if(i===0)add(new T.IcosahedronGeometry(.115,0).scale(.72,1.12,.92)
      .translate(cx-side*lean+side*.079,1.134,z+turn),hair);
    // Small profile accent and the sunglasses in the lunch photograph.
    add(new T.OctahedronGeometry(.026).scale(1,.92,.72).translate(cx-side*(lean+.105),1.157,z+turn),skin);
    const smile=(dz:number,h:number):V=>[cx-side*(lean+.106-.32*Math.abs(dz)),h,z+turn+dz];
    surface([...smile(-.026*side,1.131),...smile(0,1.123),...smile(.026*side,1.13)],'#805845');
    if(i===1)box([cx-side*(lean+.103),1.194,z+turn],.024,.033,.177,iron);
    else for(const eye of [-1,1]){
      const lid=(d:number,h:number):V=>[cx-side*(lean+.119-d*.43),h,z+turn+eye*d];
      const stroke=[lid(.023,1.192),lid(.05,1.191),lid(.026,1.184)];
      if(eye===side)stroke.reverse();
      surface(stroke.flat(),'#554338');
    }
  }

  // The Chronicle describes lending shelves and readers. This open
  // spread on the terrace is a vignette, not a photographed title.
  function book(x:number,z:number){
    box([x,.758,z],.192,.016,.244,'#526e70');
    for(const side of [-1,1]){
      add(new T.BoxGeometry(.182,.018,.116).rotateX(-side*.15).translate(x,.782,z+side*.059),'#e7d8bc');
      const lines:number[]=[];
      const mark=(dx:number,d:number):V=>[x+dx,.7925+d*.15,z+side*(.059+d)];
      for(const dx of [-.045,-.019,.007,.033]){
        const a=mark(dx,-.041),b=mark(dx,.041),c=mark(dx+.006,.041),d=mark(dx+.006,-.041);
        if(side>0)lines.push(...a,...b,...c,...a,...c,...d);
        else lines.push(...a,...c,...b,...a,...d,...c);
      }
      surface(lines,'#a99379');
    }
  }
  setting((x,z,t)=>{
    for(const side of [-1,1]){
      const cx=x+.69*side,i=t*2+(side>0?1:0);
      const skin=['#bb8e71','#806352','#b98e78','#a87659'][i];
      box([cx,.53,z],.25,.16,.30,'#51565c');
      diner(cx,z,side,i,skin);
      for(const offset of [-.105,.105]){
        const foot=cx-side*.28;
        rod([cx,.53,z+offset],[foot,.49,z+offset],.074,'#555b60');
        rod([foot,.49,z+offset],[foot,.085,z+offset],.062,'#555b60');
        box([foot-side*.065,.05,z+offset],.23,.10,.12,'#454747');
        const reading=i===0&&offset<0,eating=i===1&&offset>0,talking=i===2&&offset<0;
        const elbow:V=[cx-side*(i===3?.12:.204),.77,z+offset*1.93];
        rod([cx-side*(i===0?.095:.052),.956,z+offset*1.43],elbow,.062,shirts[i],.048);
        const hand:V=reading?[x-.302,.832,z-.31]:eating?[cx-side*.18,1.097,z+.081]:
          talking?[cx-side*.408,.923,z-.15]:[cx-side*.364,.799,z+offset];
        rod(elbow,hand,.044,skin,.032);
        add(new T.OctahedronGeometry(.051).scale(1.21,.81,.9).translate(...hand),skin);
        if(eating)box([hand[0],hand[1]+.035,hand[2]],.09,.04,.07,'#b79768');
      }
      const px=x+side*.21;
      round([px,.762,z],.10,.10,.024,'#e4d7bd',8);
      box([px,.797,z],.115,.046,.095,'#bb915d');
      box([px,.799,z],.122,.009,.099,'#78814e');
      round([px,.812,z+.20],.046,.049,.124,'#c6a06d',8);
      add(new T.CircleGeometry(.039,8).rotateX(-Math.PI/2).translate(px,.875,z+.20),'#815635');
      if(i===0){
        book(x-.266,z-.246);
        // A bag hung over the back rail stays inside the dining patch.
        box([cx-.273,.618,z],.115,.315,.29,'#4b5054');
        for(const dz of [-.082,.082])
          rod([cx-.285,.748,z+dz],[cx-.19,.839,z+dz],.016,iron);
      }
    }
  });
  const lunch=finish('Lunch on the Crossroads patio');
  function setHour(hour:number){lunch.visible=hour>=10&&hour<17;}
  setHour(12);
  return {root,lunch,setHour};
}
