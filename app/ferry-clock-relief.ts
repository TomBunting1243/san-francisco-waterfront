import * as THREE from 'three';

type P=[number,number,number];
const ivory='#ded8c9',stone='#c9c3b5',shadow='#868478',metal='#736653';

// In the Market photographs the upper edge recedes into cool shadow. The
// bottom of the narrow channel receives warmer light from the masonry.
export function dialShadow(r:number){
  const plate=new THREE.CircleGeometry(r,72),p=plate.attributes.position;
  const rgb:number[]=[],above=new THREE.Color('#41464a'),below=new THREE.Color('#97856d');
  const ink=new THREE.Color();
  for(let i=0;i<p.count;i++){
    ink.lerpColors(above,below,.5-.5*p.getY(i)/r);
    rgb.push(ink.r,ink.g,ink.b);
  }
  plate.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  return plate;
}

// Turned metal shows a brighter edge along the rolled lips and a darker
// wash where two rings meet. Each meridian follows the same profile.
export function metalWash(geo:THREE.LatheGeometry,tones:string[]){
  const palette=tones.map(tone=>new THREE.Color(tone)),rgb:number[]=[];
  for(let i=0;i<geo.attributes.position.count;i++){
    const ink=palette[i%palette.length];
    rgb.push(ink.r,ink.g,ink.b);
  }
  geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  return geo;
}

// In each face's local axes +Z points out of the tower. Keep the fine
// mouldings and metalwork in the same vertex-painted opaque architecture.
function relief(){
  const xyz:number[]=[],rgb:number[]=[],indices:number[]=[],ink=new THREE.Color();
  function quad(a:P,b:P,c:P,d:P,tone:string){
    const i=xyz.length/3;
    ink.set(tone);
    for(const point of [a,b,c,d]){xyz.push(...point);rgb.push(ink.r,ink.g,ink.b);}
    indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  function panel(l:number,b:number,r:number,t:number,z:number,tone:string){
    quad([l,b,z],[r,b,z],[r,t,z],[l,t,z],tone);
  }
  function block(x:number,y:number,w:number,h:number,back:number,z:number,tone:string){
    const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2;
    panel(l,b,r,t,z,tone);
    quad([l,b,back],[l,b,z],[l,t,z],[l,t,back],tone);
    quad([r,b,z],[r,b,back],[r,t,back],[r,t,z],tone);
    quad([l,b,back],[r,b,back],[r,b,z],[l,b,z],tone);
    quad([l,t,z],[r,t,z],[r,t,back],[l,t,back],tone);
  }
  function strip(ax:number,ay:number,bx:number,by:number,z:number,w:number,tone:string){
    const s=.5*w/Math.hypot(bx-ax,by-ay),x=(by-ay)*s,y=(ax-bx)*s;
    quad([ax+x,ay+y,z],[bx+x,by+y,z],[bx-x,by-y,z],[ax-x,ay-y,z],tone);
  }
  function bar(a:P,b:P,width:number,tone:string){
    const delta=new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
    const normal=new THREE.Vector3(delta.y,-delta.x,0).setLength(width/2);
    const back=new THREE.Vector3().crossVectors(normal,delta).setLength(width/2);
    const edge=(p:P)=>[[1,1],[-1,1],[-1,-1],[1,-1]].map(([u,v]):P=>
      new THREE.Vector3(...p).addScaledVector(normal,u).addScaledVector(back,v).toArray());
    const start=edge(a),end=edge(b);
    for(let j=0;j<4;j++){
      const k=(j+1)%4;
      quad(start[j],end[j],end[k],start[k],tone);
    }
  }
  function finish(){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    g.setIndex(indices);g.computeVertexNormals();
    return g;
  }
  return {quad,panel,block,strip,bar,finish};
}

// Highsmith 20635 and Daniel Lu's 2026 Market-axis view. Four inner
// divisions meet the smaller brass ring, six outer bars meet the bezel.
export function dialLeading(r:number){
  const {quad,bar,finish}=relief();
  function radial(angle:number,low:number,high:number,width:number,z:number,tone:string){
    const s=Math.sin(angle),c=Math.cos(angle);
    bar([low*s,low*c,z],[high*s,high*c,z],width,tone);
  }
  for(let i=0;i<4;i++)radial(i*Math.PI/2,0,.367*r,.0032,.0186,'#d5cbb3');
  for(let i=0;i<6;i++)radial((i+.5)*Math.PI/3,.366*r,.561*r,.0037,.0188,'#e6dcc5');
  // The minute marks sit on the rim. The five-minute indexes reach
  // slightly beyond it and taper at the tips.
  for(let i=0;i<60;i++){
    const angle=i*Math.PI/30,s=Math.sin(angle),c=Math.cos(angle);
    const hour=i%5===0,w=hour?.0035:.00245,reach=r+(hour?.009:.005);
    const p=(side:number,d:number,z:number):P=>[s*d+c*side,c*d-s*side,z];
    const left=p(-w,r-.003,.025),right=p(w,r-.003,.025);
    const a=p(-w,reach,.025),b=p(w,reach,.025),ar=p(-w,reach,.022),br=p(w,reach,.022);
    const tone=hour?'#443e34':'#5b5247';
    quad(left,right,b,a,tone);
    quad(p(-w,r-.003,.022),left,a,ar,tone);
    quad(right,p(w,r-.003,.022),br,b,tone);
    quad(ar,br,p(w,r,.022),p(-w,r,.022),tone);
    if(hour){
      // A short, chamfered point on the twelve larger marks.
      const l=p(-w*.28,reach+.003,.025),h=p(w*.28,reach+.003,.025);
      const lr=p(-w*.28,reach+.003,.022),hr=p(w*.28,reach+.003,.022);
      quad(a,l,lr,ar,tone);quad(l,h,hr,lr,tone);quad(h,b,br,hr,tone);
      quad(a,b,h,l,tone);quad(br,ar,lr,hr,tone);
    }else quad(a,b,br,ar,tone);
  }
  return finish();
}

// Glass lies behind the outer ring. Divide it on the leading lines so
// the subtle shifts from grey-green to warm putty stop at the metal.
export function dialPanes(r:number){
  const {quad,finish}=relief();
  const point=(j:number,radius:number):P=>{
    const a=j*Math.PI/36;
    return [radius*Math.cos(a),radius*Math.sin(a),0];
  };
  const glass=['#b2bdb0','#a8b8af','#a0b0ab','#a9b6ae','#b9b6a4','#acb9b3'];
  for(let i=0;i<72;i++){
    quad(point(i,.365*r),point(i,.554*r),point(i+1,.554*r),point(i+1,.365*r),glass[Math.floor(i/12)]);
  }
  for(let i=0;i<72;i+=2){
    quad([0,0,0],point(i,.365*r),point(i+1,.365*r),point(i+2,.365*r),
      ['#b5beaf','#acb8ab','#bcb3a2','#acbbb7'][Math.floor(i/18)]);
  }
  return finish();
}

export function shaftLights(){
  const {block,panel,finish}=relief();
  for(const [x,y] of [[0,1.675],[-.175,1.415],[.175,1.415],[0,1.164]]){
    panel(x-.016,y-.051,x+.016,y,.001,'#3f4c4c');
    panel(x-.016,y,x+.016,y+.051,.001,'#536264');
    for(const sign of [-1,1]){
      block(x+sign*.019,y,.006,.106,0,.011,stone);
      block(x,y+sign*.055,.044,.006,0,.012,ivory);
    }
    block(x,y,.032,.004,.001,.006,'#aba898');
    block(x,y-.060,.049,.005,0,.016,shadow);
  }
  return finish();
}

// East, north, Market, south. The side friezes have six recesses, and
// the circular vents are handed. The two long faces have seven each.
const patterns=['wwvvwww','vwvwwv','wwvvvww','vwwvwv'];
export function clockFrieze(side:number){
  const {quad,panel,block,finish}=relief();
  const bays=patterns[side],pitch=.49/bays.length,half=pitch*.371;
  const lo=2.389,hi=2.458,front=.016,back=.001;
  const vents:number[]=[];
  for(let i=0;i<bays.length;i++){
    const x=(i-(bays.length-1)/2)*pitch,l=x-half,r=x+half,vent=bays[i]==='v';
    // Bevel the two jambs, soffit and sill back onto the inset panel.
    const dl=l+.003,dr=r-.003,b=lo+.003,t=hi-.003;
    panel(dl,b,dr,t,back,vent?'#b6b09f':'#45545a');
    quad([l,lo,front],[dl,b,back],[dl,t,back],[l,hi,front],shadow);
    quad([dr,b,back],[r,lo,front],[r,hi,front],[dr,t,back],'#9c998b');
    quad([l,hi,front],[dl,t,back],[dr,t,back],[r,hi,front],'#837f72');
    quad([l,lo,front],[r,lo,front],[dr,b,back],[dl,b,back],ivory);
    if(vent)vents.push(x);
    if(i>0)panel(l+2*half-pitch,lo,l,hi,front,stone);
  }
  const edge=.245-pitch/2+half;
  for(const sign of [-1,1]){
    panel(sign<0?-.34:edge,lo,sign<0?-edge:.34,hi,front,stone);
  }
  panel(-.34,2.359,.34,lo,front,stone);
  panel(-.34,hi,.34,2.467,front,stone);
  // Bracketed cornice. Keep a dark bed between the projecting dentils.
  block(0,2.4765,.68,.019,0,.017,'#827d70');
  for(let i=-21;i<=21;i++)block(i*.0156,2.477,.009,.015,.017,.028,i%3?stone:ivory);
  return {geometry:finish(),vents};
}

export function belfryDetails(west:boolean){
  const {bar,block,quad,panel,strip,finish}=relief();
  // The west speaker was a bank of round horns in 2012. The Hyatt view
  // after restoration shows one square flare between the central columns.
  for(const x of [-.094,0,.094]){
    block(x,2.714,.039,.130,.199,.204,shadow);
    panel(x-.015,2.654,x+.015,2.773,.205,'#3c4e54');
    block(x,2.695,.032,.003,.204,.208,'#797968');
    block(x,2.65,.044,.005,.204,.212,stone);
  }
  block(0,2.605,.41,.042,.199,.21,'#aca898');
  block(0,2.63,.42,.009,.199,.218,stone);
  // Tension rods in the outer gallery, behind the projecting Ionic order.
  for(const sign of [-1,1]){
    bar([sign*.236,2.794,.245],[-sign*.142,2.584,.213+sign*.003],.0028,'#928977');
    bar([sign*.237,2.739,.253],[sign*.108,2.584,.218],.0026,'#ada895');
    block(sign*.282,2.705,.051,.238,.297,.31,stone);
    block(sign*.303,2.705,.009,.238,.310,.314,ivory);
  }
  if(west){
    const y=2.699;
    const throat:P[]=[[-.008,y-.008,.211],[.008,y-.008,.211],[.008,y+.008,.211],[-.008,y+.008,.211]];
    const lip:P[]=[[-.021,y-.021,.276],[.021,y-.021,.276],[.021,y+.021,.276],[-.021,y+.021,.276]];
    block(0,y,.019,.019,.204,.212,metal);
    panel(-.014,y-.014,.014,y+.014,.239,'#413e34');
    for(let j=0;j<4;j++){
      const k=(j+1)%4;
      quad(lip[j],lip[k],throat[k],throat[j],j===0?'#82745c':'#574c3c');
      quad(lip[k],lip[j],throat[j],throat[k],'#b29e79');
      strip(lip[j][0],lip[j][1],lip[k][0],lip[k][1],.2765,.004,'#d9cba9');
    }
  }
  // The lamps are small physical fittings on the sill, no light objects.
  for(let i=-2;i<=2;i++){
    block(i*.096,2.591,.011,.014,.241,.256,shadow);
    block(i*.096,2.600,.016,.010,.238,.258,ivory);
  }
  // The upper square stage sits back behind the stepped attic.
  block(0,3.156,.04,.067,.093,.098,'#9f9b8a');
  panel(-.015,3.13,.015,3.181,.099,'#3f5056');
  block(0,3.125,.043,.006,.097,.105,ivory);
  for(const s of [-1,1])strip(s*.014,3.13,-s*.014,3.163,.100+s*.0004,.0024,metal);
  for(let i=-1;i<=1;i++){
    block(i*.064,3.080,.009,.012,.138,.149,shadow);
    block(i*.064,3.088,.014,.009,.136,.151,ivory);
  }
  for(const sign of [-1,1]){
    block(sign*.148,3.228,.066,.012,.162,.178,ivory);
    block(sign*.148,3.236,.071,.004,.167,.183,shadow);
  }
  for(let i=-9;i<=9;i++)block(.020*i,3.246,.011,.016,.175,.194,i%2?stone:ivory);
  // Fine shadow course under the upper belfry coping.
  block(0,2.855,.636,.014,.319,.332,'#958d7f');
  for(let i=-23;i<=23;i++)block(i*.0134,2.856,.007,.012,.332,.339,i%3?stone:ivory);
  return finish();
}

// The open crest between the two round stages has a curling leaf silhouette.
// Fold each side of a leaf around a seam and leave daylight inside the loop.
export function lanternCrest(){
  const {quad,finish}=relief();
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12,c=Math.cos(a),s=Math.sin(a);
    const pt=(x:number,y:number,r:number):P=>[c*x+s*r,y,c*r-s*x];
    for(const sign of [-1,1]){
      const rib:P[]=[[.003,0,.119],[.009,.009,.122],[.007,.018,.126],[0,.027,.130]];
      for(let j=1;j<rib.length;j++){
        const [x,y,r]=rib[j-1],[u,v,t]=rib[j];
        const a=pt(sign*x,y,r),b=pt(sign*u,v,t);
        const d=pt(sign*(x+.003),y,r-.003),e=pt(sign*(u+.003),v,t-.003);
        quad(a,b,e,d,i%3?stone:ivory);
        quad(d,e,b,a,shadow);
      }
      // A smaller fold curls back inside the open leaf at its foot.
      const a=pt(0,.004,.123),b=pt(sign*.004,.009,.125);
      const c=pt(sign*.006,.009,.124),d=pt(sign*.004,.003,.122);
      quad(a,b,c,d,ivory);quad(d,c,b,a,stone);
    }
    quad(pt(-.011,0,.122),pt(.011,0,.122),pt(.007,.005,.122),pt(-.007,.005,.122),stone);
  }
  return finish();
}

export function capSeams(section:number[][]){
  const {quad,finish}=relief();
  for(let i=0;i<8;i++){
    const angle=(i+.5)*Math.PI/4;
    const point=(j:number,side:number):P=>{
      const [r,y]=section[j],a=angle+side*Math.min(.0018/r,.12);
      const radius=r+(side===0?Math.min(.0025,r*.085):0);
      return [radius*Math.sin(a),y,radius*Math.cos(a)];
    };
    for(let j=1;j<section.length;j++){
      quad(point(j-1,-1),point(j-1,0),point(j,0),point(j,-1),'#aa916b');
      quad(point(j-1,0),point(j-1,1),point(j,1),point(j,0),'#665745');
    }
  }
  return finish();
}
