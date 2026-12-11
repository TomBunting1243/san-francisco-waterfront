import * as THREE from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import fontData from './harbor-font.json' with {type:'json'};
import shell from './pier23-restaurant-surfaces.json' with {type:'json'};
import {FacadePanels,type FacadePoint as Point} from './facade-panels.ts';
import {setPackedNormals} from './packed-normals.ts';

// Way 91913151. The City 2024/25 aerials and USGS CA_SanFrancisco_1_B23
// separate the street hip and additions from the covered seating behind them.
const paint={
  shingle:'#696968', northRoof:'#c7c7c0', rearRoof:'#aaa69c', southReturn:'#868782',
  return:'#bbb9ab', eave:'#30618a', siding:'#e7e5db',
};

// Local v increases toward the bay, following the surveyed fascia in plan.
const at=(x:number,y:number,v:number):Point=>[x,y,v+.015*(x-65.1)];
type Ink=[number,number,number];
const blue=paint.eave,edge='#4982a4',shadow='#283d4b',iron='#41474a',cream='#f1ebda';
const honey:Ink=[74,43,20],lamp:Ink=[205,124,55],tube:Ink=[244,62,33];

class Cafe extends FacadePanels {
  lights:{start:number;end:number;ink:Ink}[]=[];
  tint(start:number,ink:Ink){
    this.lights.push({start,end:this.positions.length,ink});
  }
  // Warm light picked up from the adjacent glazing. Keep it well below
  // the sign and the bar, with the pigment and height modulating the wash.
  reflections:{start:number;end:number;strength:number}[]=[];
  reflected(start:number,strength:number){
    this.reflections.push({start,end:this.positions.length,strength});
  }
  wash(i:number,color:string){
    let c=this.palette.get(color);
    if(!c){c=new THREE.Color(color);this.palette.set(color,c);}
    c.toArray(this.colors,i);
  }
  // Four tapered sides between horizontal sections. The ends of the posts
  // disappear into their sockets, the paving or other solid faces.
  post(a:Point,b:Point,r:number,t:number,color:string){
    const corner=([x,y,v]:Point,w:number,i:number)=>at(x+(i<2?-w:w),y,v+(i===0||i===3?-w:w));
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      this.quad(corner(a,r,j),corner(b,t,j),corner(b,t,i),corner(a,r,i),color);
    }
  }
  face(a:Point,b:Point,c:Point,d:Point,color:string,ink?:Ink){
    const start=this.positions.length;
    this.quad(a,b,c,d,color);
    if(ink)this.tint(start,ink);
  }
  front(a:number,b:number,lo:number,hi:number,v:number,color:string,ink?:Ink){
    this.face(at(a,lo,v),at(a,hi,v),at(b,hi,v),at(b,lo,v),color,ink);
  }
  side(x:number,lo:number,hi:number,v:number,w:number,color:string){
    this.quad(at(x,lo,v),at(x,hi,v),at(x,hi,w),at(x,lo,w),color);
  }
  flat(a:number,b:number,y:number,v:number,w:number,color:string){
    this.quad(at(a,y,v),at(a,y,w),at(b,y,w),at(b,y,v),color);
  }
  box(a:number,b:number,lo:number,hi:number,v:number,w:number,color:string,top=color){
    this.front(a,b,lo,hi,v,color);this.front(b,a,lo,hi,w,color);
    this.side(a,lo,hi,w,v,color);this.side(b,lo,hi,v,w,color);
    this.flat(a,b,hi,v,w,top);this.flat(a,b,lo,w,v,color);
  }
}

// SF Legacy Business application, pp.16–17 (June 2016 exterior, circa
// 2014 bar), Resolution 780 p.33, Port Commission 23 Sep 2026 slide 2.
// The bar, reflections and incandescent string are shallow painted layers
// behind the sash. No transparent sorting, separate lights or enterable room.
function glazing(p:Cafe,a:number,b:number,i:number){
  const x=(a+b)/2,l=a+.008,r=b-.008,back=-.814;
  const reveal=p.positions.length;
  p.side(l,.127,.196,-.865,back,shadow);
  p.side(r,.127,.196,back,-.865,shadow);
  p.flat(l,r,.196,back,-.865,shadow);
  p.flat(l,r,.127,-.861,back,'#846e53');
  p.tint(reveal,[17,10,6]);
  p.front(l,r,.127,.196,back,i%2?'#405058':'#394851',i===5?[33,22,14]:[48,31,19]);
  p.front(l,r,.138,.141,-.826,'#a47148',honey);
  p.front(l,r,.151,.154,-.832,'#7f513e',[46,20,9]);
  p.flat(l,r,.151,-.857,-.832,'#a07a59');
  p.front(l,r,.148,.151,-.857,'#87614a',honey);
  for(let k=0;k<4;k++){
    const u=l+(k+.65)*(r-l)/4,top=.158+.002*((i+k)%3);
    p.front(u-.003,u+.003,.154,top,-.83,k%2?'#5c725d':'#916343',[16,10,4]);
    p.front(u-.0012,u+.0012,top,top+.003,-.83,'#5c6257',[11,8,4]);
  }
  // Reflected sky above a darker shelf and a sliver of light on the glass.
  p.face(at(l,.176,-.837),at(l,.196,-.837),at(r,.196,-.837),at(r,.185,-.837),
    i%2?'#66808a':'#597583',[23,16,11]);
  for(const u of [x-.016,x+.012]){
    p.front(u-.002,u+.002,.187,.191,-.841,'#f4c292',lamp);
  }
  p.face(at(l+.002,.134,-.855),at(l+.002,.158,-.855),at(l+.008,.158,-.855),
    at(l+.004,.134,-.855),'#789295',[14,12,11]);
  // Colored window devices above the four north sashes in the June view.
  // Preserve the arc and color rhythm without inventing brand lettering.
  if(i>=3){
    const tint:Ink=i===5?[33,117,176]:i===4?[220,142,35]:[191,46,26];
    const arc=(j:number,rad:number)=>at(x+rad*Math.sin(j*Math.PI/6),.179+rad*.71*Math.cos(j*Math.PI/6),-.854);
    for(let j=-4;j<=(i===5?7:3);j++){
      p.face(arc(j,.015),arc(j+1,.015),arc(j+1,.0125),arc(j,.0125),i===5?edge:'#d79557',tint);
    }
    if(i!==5)p.front(x-.012,x+.012,.175,.178,-.855,'#cb8153',tint);
  }
  p.box(l,r,.161,.165,-.861,-.856,blue);
  p.box(a-.002,b+.002,.121,.127,-.869,-.861,edge);
}

function entry(p:Cafe){
  const red='#9a4938',l=64.879,r=64.971;
  p.side(l,.065,.175,-.865,-.829,shadow);
  p.side(r,.065,.175,-.829,-.865,shadow);
  p.flat(l,r,.175,-.829,-.865,shadow);
  p.flat(l,r,.065,-.862,-.829,'#977f64');
  p.front(l,r,.065,.175,-.829,'#4f4941',honey);
  p.front(l,r,.065,.117,-.857,red,[18,6,3]);
  p.front(l,r,.168,.175,-.857,red);
  for(const a of [l,r-.007])p.front(a,a+.007,.117,.168,-.857,red);
  p.front(l+.007,r-.007,.117,.168,-.853,'#4b6064',[63,39,22]);
  p.front(l+.012,l+.021,.12,.163,-.854,'#899694',[39,30,21]);
  p.box(r-.013,r-.009,.107,.124,-.861,-.857,'#d4b378');
  // Reflected sky in the upper glass, a raised glazing bead and the
  // dark line behind the handle. Leave the bottom panel closed.
  p.face(at(l+.022,.144,-.854),at(l+.022,.168,-.854),at(r-.008,.168,-.854),
    at(r-.008,.161,-.854),'#60787f',[52,34,21]);
  p.box(l+.006,r-.006,.115,.118,-.859,-.855,'#753c31','#c77554');
  p.front(r-.015,r-.008,.105,.127,-.8574,'#5b4030',[12,6,2]);
  p.front(r-.013,r-.0118,.108,.123,-.8612,'#f0d79c',[34,22,11]);
  p.front(l+.012,r-.016,.156,.159,-.855,'#71644a',honey);
  for(const u of [l+.026,l+.048])p.front(u,u+.004,.159,.163,-.855,'#d9ac67',lamp);
  // Two slopes, an underside and a pale recessed gable between the blue rakes.
  const left=64.859,mid=64.925,right=64.991,lip=-.938;
  p.triangle(at(left,.181,lip+.005),at(mid,.201,lip+.005),at(right,.181,lip+.005),cream);
  p.flat(left,right,.181,-.862,lip,shadow);
  for(const [a,b,h,k] of [[left,mid,.185,.205],[mid,right,.205,.185]]){
    p.quad(at(a,h,lip),at(a,h,-.862),at(b,k,-.862),at(b,k,lip),blue);
    p.quad(at(a,h-.004,lip),at(a,h,lip),at(b,k,lip),at(b,k-.004,lip),edge);
    p.quad(at(a,h-.004,-.862),at(a,h-.004,lip),at(b,k-.004,lip),at(b,k-.004,-.862),shadow);
  }
  p.side(left,.181,.185,-.862,lip,blue);p.side(right,.181,.185,lip,-.862,blue);
  // Fold the hood trim back to the casing. A thin blue lower rail
  // catches the light on the underside of the pale recessed triangle.
  p.box(left+.002,right-.002,.180,.182,lip-.0005,lip+.007,blue,edge);
  p.front(left+.009,right-.009,.182,.183,lip+.0046,'#c1b69b',[11,8,4]);
  const under=p.positions.length;
  for(const a of [l-.005,r+.001]){
    p.box(a,a+.004,.174,.181,-.922,-.862,blue,edge);
    p.post([a+.002,.160,-.866],[a+.002,.175,-.901],.0017,.0017,blue);
  }
  p.reflected(under,13);
  // Framed menu at the north jamb.
  p.box(64.993,65.015,.123,.171,-.868,-.862,'#725845');
  p.front(64.996,65.012,.127,.167,-.869,'#d5cdb6',[22,16,7]);
  for(const h of [.135,.14,.145,.154,.159])p.front(64.998,65.009,h,h+.001,-.870,'#948676');
}

function streetWall(p:Cafe){
  // Port 1230 / 2004 Exhibit B, 48.42 ft. Casing stations transferred
  // between the two obliques. The casing depths and board pitch are fits.
  const openings=[
    [64.687,64.762],[64.770,64.845],[64.871,64.979],
    [65.021,65.095],[65.147,65.225],[65.282,65.362],[65.399,65.484],
  ];
  const boards=['#e7e5db','#ede9db','#e2e1d7','#e9e5d9'];
  function siding(a:number,b:number,lo:number,hi:number){
    let y=lo;
    for(let k=0;y<hi;k++){
      const next=Math.min(hi,.065+k*.010);
      if(next<=y)continue;
      p.front(a,b,y,next,-.862,boards[k%4]);
      y=next;
    }
  }
  let last=64.65;
  for(const [i,[a,b]] of openings.entries()){
    const door=i===2,base=door ? .065 : .121,head=door ? .181 : .202;
    siding(last,a,-.0513,.2061);siding(a,b,-.0513,base);siding(a,b,head,.2061);
    p.front(a,a+.008,base,head,-.865,blue);p.front(b-.008,b,base,head,-.865,blue);
    p.front(a+.008,b-.008,head-.006,head,-.865,blue);
    p.side(a,base,head,-.862,-.865,shadow);p.side(b,base,head,-.865,-.862,shadow);
    p.flat(a,b,head,-.865,-.862,edge);
    if(door)entry(p);else glazing(p,a,b,i);
    last=b;
  }
  siding(last,65.555,-.0513,.2061);
}

// B23 high returns over the door, X median 64.934, crest 8.81 m NAVD88.
// The round cabinet, trailing fins and two braces follow the street photos.
// Neon and lettering are drawn directly into the same packed city block.
function signs(p:Cafe){
  const x=64.934,y=.332,v=-.939,r=.0397,half=.006;
  const font=new FontLoader().parse(fontData);
  function letters(text:string,width:number,height:number,place:(u:number,h:number)=>Point,color:string,ink:Ink){
    const g=new THREE.ShapeGeometry(font.generateShapes(text,1),2);
    g.computeBoundingBox();
    const {min,max}=g.boundingBox!,pos=g.attributes.position,index=g.index!;
    const vertex=(i:number)=>{
      const j=index.getX(i);
      return place(width*((pos.getX(j)-min.x)/(max.x-min.x)-.5),height*(pos.getY(j)-min.y)/(max.y-min.y));
    };
    const start=p.positions.length;
    for(let i=0;i<index.count;i+=3)p.triangle(vertex(i),vertex(i+1),vertex(i+2),color);
    p.tint(start,ink);g.dispose();
  }
  const rim=(s:number,i:number,radius=r,raise=0)=>at(x+s*(half+raise),
    y+radius*Math.cos(i*Math.PI/12),v+radius*Math.sin(i*Math.PI/12));
  for(let i=0;i<24;i++){
    const sky=Math.cos((i+.5)*Math.PI/12);
    p.quad(rim(-1,i),rim(-1,i+1),rim(1,i+1),rim(1,i),sky>.3?'#608b88':'#315256');
    for(const s of [-1,1]){
      const j=i+s,start=p.positions.length;
      p.triangle(at(x+s*half,y,v),rim(s,i,.036),rim(s,j,.036),'#387c7c');
      p.wash(start,'#286265');
      p.tint(start,[2,6,6]);
      p.face(rim(s,i,.036),rim(s,i,.0374,.00075),rim(s,j,.0374,.00075),rim(s,j,.036),
        '#214853',[1,3,3]);
      p.face(rim(s,i,.0374,.00075),rim(s,i,r),rim(s,j,r),rim(s,j,.0374,.00075),
        sky>0?'#97b4a7':'#477977',sky>0?[6,11,10]:[3,6,6]);
    }
  }
  for(const s of [-1,1]){
    const label=(bottom:number,depth=.001)=>(u:number,h:number)=>at(x+s*(half+depth),bottom+h,v-s*u);
    // Recessed backing shadows under the raised lettering and neon.
    letters('PIER',.0415,.0127,label(.3438,.00035),'#204547',[1,2,2]);
    letters('23',.044,.0388,label(.3005,.00035),'#713f36',[22,6,3]);
    letters('PIER',.041,.012,label(.345),cream,[204,174,132]);
    letters('23',.043,.038,label(.302),'#ffd1ae',tube);
  }
  for(const h of [.320,.330,.340]){
    p.box(x-.005,x+.005,h,h+.006,-.997,-.976,'#ded6b9');
    p.front(x-.005,x+.005,h+.0015,h+.0045,-.998,'#e48a68',tube);
    const start=p.positions.length;
    p.side(x+.0055,h+.0015,h+.0045,-.998,-.977,'#e48a68');
    p.side(x-.0055,h+.0015,h+.0045,-.977,-.998,'#e48a68');
    p.tint(start,tube);
  }
  p.box(x-.0025,x+.0025,.257,.358,-.882,-.877,iron);
  for(const h of [.306,.351])p.box(x-.002,x+.002,h,h+.003,-.914,-.879,iron);
  function stay(a:number,b:number){
    const from=new THREE.Vector3(...at(x,.314,-.879)),to=new THREE.Vector3(...at(a,.248,b));
    const path=to.clone().sub(from).normalize();
    const u=path.clone().cross(new THREE.Vector3(0,1,0)).normalize().multiplyScalar(.0017);
    const w=path.clone().cross(u);
    const corners=[u,w,u.clone().negate(),w.clone().negate()];
    for(let i=0;i<4;i++){
      const l=corners[i],k=corners[(i+1)%4];
      p.quad(from.clone().add(l).toArray(),from.clone().add(k).toArray(),
        to.clone().add(k).toArray(),to.clone().add(l).toArray(),iron);
    }
  }
  stay(x-.056,-.838);stay(x+.056,-.838);
  p.box(x-.067,x+.067,.226,.257,-.883,-.864,'#393d41');
  p.front(x-.065,x+.065,.2545,.256,-.8835,'#8b8880',[11,9,7]);
  p.front(x-.065,x+.065,.2275,.229,-.8835,'#5f605b',[5,5,4]);
  letters('Waterfront Dining',.123,.017,(u,h)=>at(x-u-.003*h/.017,.233+h,-.884),cream,[128,151,165]);

  // Changeable music board on the addition. No invented schedule.
  p.box(65.57,65.816,.178,.239,-.896,-.886,'#a37252');
  p.front(65.575,65.811,.183,.234,-.897,cream);
  for(const h of [.196,.208,.22])p.front(65.58,65.806,h,h+.0015,-.898,'#97866b');
  p.front(65.584,65.646,.184,.233,-.899,'#44756c');
  letters('23',.039,.03,(u,h)=>at(65.615-u,.193+h,-.900),cream,[42,33,18]);
}

// Interpolate the packed north-pier-apron edge exactly. Only the private
// strip behind that cut is new. Wall-side grades use class 2 B23 sections,
// with the concealed south jamb interpolated to the same sill as the north.
const apron=[
  [64.58,-.970,.0583648],[64.714,-.954,.0603415],
  [65.32,-.93896,.0587406],[65.923,-.924,.059811],
];
function apronAt(x:number):Point{
  const i=apron.findIndex(s=>x<=s[0]),[a,v,y]=apron[i-1],[b,w,h]=apron[i],t=(x-a)/(b-a);
  return [x,y+(h-y)*t,v+(w-v)*t];
}
function terrace(p:Cafe){
  const stations=[
    [64.65,.060],[64.714,.061],[64.871,.065],[64.979,.065],
    [65.18,.063],[65.32,.0627],[65.555,.063],[65.855,.0615],
  ];
  for(let i=1;i<stations.length;i++){
    const [a,lo]=stations[i-1],[b,hi]=stations[i],wall=a>=65.555?-.886:-.862;
    const start=p.positions.length;
    p.quad(apronAt(a),at(a,lo,wall),at(b,hi,wall),apronAt(b),i%2?'#b5ada1':'#b9b0a1');
    // Let the doorway wash fade at the edge of the apron.
    if(a===64.871||a===64.979)p.lights.push({start:start+3,end:start+6,ink:[24,14,6]});
    if(b===64.871||b===64.979)p.lights.push({start:start+6,end:start+9,ink:[24,14,6]});
    if(i===1)p.quad(apronAt(a),[a,-.05,apronAt(a)[2]],at(a,-.05,wall),at(a,lo,wall),'#908978');
    if(i===stations.length-1)p.quad(at(b,hi,wall),at(b,-.05,wall),[b,-.05,apronAt(b)[2]],apronAt(b),'#908978');
  }
  // A graded contact wash follows the two real paving triangles, never
  // the public apron. It keeps the feet readable under the shaded eaves.
  function contact(x:number,v:number,rx:number,rv:number,core='#534842'){
    function floor(u:number,w:number){
      const i=stations.findIndex(q=>u<=q[0]);
      const [a,lo]=stations[i-1],[b,hi]=stations[i],t=(u-a)/(b-a);
      const [,ay,az]=apronAt(a),[,by,bz]=apronAt(b);
      const z=at(u,0,w)[2],wall=a>=65.555?-.886:-.862;
      const za=at(a,lo,wall)[2],zb=at(b,hi,wall)[2],diagonal=az+t*(zb-az);
      const offset=z-diagonal;
      const left=Math.max(0,offset)/(za-az),right=t+Math.min(0,offset)/(zb-bz);
      const height=ay*(1-t)+by*t+left*(lo-ay)+right*(hi-by);
      const point:Point=[u,height+.00024,z];
      const spill=(a===64.871||a===64.979?left:0)+(b===64.871||b===64.979?right:0);
      return {point,spill,color:i%2?'#b5ada1':'#b9b0a1'};
    }
    const edge=(i:number)=>floor(x+rx*Math.cos(i*Math.PI/5),v+rv*Math.sin(i*Math.PI/5));
    const center=floor(x,v);
    for(let i=0;i<10;i++){
      const k=p.positions.length,a=edge(i+1),b=edge(i);
      p.triangle(center.point,a.point,b.point,core);
      p.wash(k+3,a.color);p.wash(k+6,b.color);
      for(const [start,t] of [[k+3,a.spill],[k+6,b.spill]]){
        if(t>0)p.lights.push({start,end:start+3,ink:[Math.round(24*t),Math.round(14*t),Math.round(6*t)]});
      }
    }
  }
  bench(p);
  // The Port view supplies the red finish. Counts, spacing and joinery
  // are illustrated fits within the existing furniture positions.
  for(const [i,x] of [65.365,65.504,65.656,65.787].entries()){
    const v=x<65.555?-.9:-.908;
    contact(x,v,.016,.015);
    for(const side of [-1,1]){
      const seat=x+side*.035;
      contact(seat,v,.012,.010,'#97897c');
      for(const offset of [-.011,.012])for(const d of [-1,1]){
        contact(seat+side*offset,v+d*.0118,.0044,.0041);
      }
    }
    bistro(p,x,v,i);
  }
  const pots=[[64.67,.115],[64.851,.118],[65.065,.131],[65.195,.12],[65.278,.125]];
  for(const [i,[x,top]] of pots.entries()){
    const v=x<65?-.884:-.895;
    contact(x,v,.019,.019);
    planter(p,x,v,top,i);
  }
}

function bench(p:Cafe){
  const start=p.positions.length;
  p.box(64.69,64.832,.0875,.091,-.890,-.862,blue,edge);
  for(const [i,v] of [-.8898,-.8805,-.8712].entries()){
    p.box(64.69,64.832,.091,.092,v,v+.0089,'#b2a894',i===1?'#e0d9c4':cream);
  }
  p.front(64.691,64.831,.0899,.0906,-.8902,edge);
  for(const x of [64.701,64.743,64.789,64.824]){
    p.box(x-.0022,x+.0022,.066,.0875,-.865,-.862,'#b6b3a5');
    p.box(x-.0022,x+.0022,.085,.0875,-.888,-.864,'#e2dccf');
    p.post([x,.067,-.864],[x,.086,-.885],.0018,.0021,'#cecabc');
    p.front(x-.0007,x+.0007,.0884,.0898,-.8903,'#a0b0ad');
  }
  p.reflected(start,19);
}

function bistro(p:Cafe,x:number,v:number,index:number){
  const start=p.positions.length;
  p.post([x,.058,v],[x,.065,v],.011,.010,iron);
  p.post([x,.065,v],[x,.068,v],.010,.0025,'#5f605b');
  p.post([x,.068,v],[x,.103,v],.0025,.0025,iron);
  p.post([x,.103,v],[x,.105,v],.0025,.011,'#534941');
  p.box(x-.019,x+.019,.105,.1072,v-.016,v+.016,'#865945','#745642');
  for(let j=0;j<3;j++){
    const d=v-.0158+j*.0106;
    p.box(x-.0189,x+.0189,.1072,.108,d,d+.0102,'#9a7251',
      ['#c59b72','#bc9266','#d2aa7a'][(index+j)%3]);
  }
  p.front(x-.0188,x+.0188,.1066,.1071,v-.01615,'#c49a71');
  for(const s of [-1,1]){
    const seat=x+s*.035,back=seat+s*.012;
    const red=index%2?'#b94539':'#c0473c',dark='#87322e',highlight='#ed7961';
    p.box(seat-.012,seat+.012,.087,.090,v-.012,v+.012,dark,red);
    p.front(seat-.0115,seat+.0115,.089,.0898,v-.0121,highlight);
    for(const d of [-1,1]){
      const end=v+.010*d;
      for(const offset of [-.009,.010]){
        const foot=seat+s*(offset+.002*Math.sign(offset));
        p.post([foot,.058,v+d*.0118],[seat+s*offset,.087,end],.00082,.0013,red);
      }
      p.post([seat+s*.010,.09,end],[back+s*.001,.114,end],.00115,.001,red);
      p.box(seat-.010,seat+.010,.083,.085,end-.0008,end+.0008,dark);
    }
    // A slight curve along the back, with gaps between the pressed bars.
    for(const [y,h] of [[.101,.003],[.107,.004],[.113,.0025]]){
      for(const d of [-1,1]){
        const part=(i:number,side:number,up:number)=>at(back+s*(.003-.002*Math.abs(i)+side*.0009),
          y+up*h-.0009*Math.abs(i),v+i*.0115);
        const a=Math.min(0,d),b=Math.max(0,d);
        for(const side of [-1,1]){
          const u=side*s>0?a:b,w=u===a?b:a;
          p.quad(part(u,side,0),part(u,side,1),part(w,side,1),part(w,side,0),red);
        }
        p.quad(part(a,-s,1),part(b,-s,1),part(b,s,1),part(a,s,1),highlight);
        p.quad(part(a,s,0),part(b,s,0),part(b,-s,0),part(a,-s,0),dark);
        p.quad(part(d,-s*d,0),part(d,s*d,0),part(d,s*d,1),part(d,-s*d,1),dark);
      }
    }
  }
  p.reflected(start,index<2?26:21);
}

// The Port photo shows weathered tubs at the bench. The 2016 view also
// has taller rust-colored planting toward the tables. Preserve the five
// existing locations, varying the foliage without assuming a species.
function planter(p:Cafe,x:number,v:number,top:number,index:number){
  const start=p.positions.length;
  const pot=['#93817b','#a18776','#ad6e50','#71665d','#9c6147'][index];
  const lip=['#c4a99a','#bda08a','#cb8d66','#998677','#c28260'][index];
  const corners=[[-1,-.78],[-1,.78],[-.78,1],[.78,1],[1,.78],[1,-.78],[.78,-1],[-.78,-1]];
  function ring(i:number,r:number,y:number){
    const [a,b]=corners[i%8];
    return at(x+a*r,y,v+b*r);
  }
  for(let i=0;i<8;i++){
    const j=i+1,k=p.positions.length;
    p.quad(ring(j,.0108,.058),ring(j,.0137,.086),ring(i,.0137,.086),ring(i,.0108,.058),pot);
    p.wash(k,'#605049');p.wash(k+9,'#786057');
    p.quad(ring(j,.0137,.085),ring(j,.015,.0865),ring(i,.015,.0865),ring(i,.0137,.085),'#724e40');
    p.quad(ring(j,.015,.0865),ring(j,.015,.090),ring(i,.015,.090),ring(i,.015,.0865),lip);
    p.quad(ring(i,.015,.09),ring(j,.015,.09),ring(j,.012,.09),ring(i,.012,.09),'#d1ab89');
    p.quad(ring(i,.012,.085),ring(i,.012,.09),ring(j,.012,.09),ring(j,.012,.085),'#69483b');
    p.triangle(at(x,.085,v),ring(i,.012,.085),ring(j,.012,.085),i%3?'#48372c':'#574235');
  }
  for(let i=0;i<9;i++){
    const a=i*2.4+index,d=.006+.003*Math.cos(i*1.7),u=x+d*Math.cos(a),w=v+d*Math.sin(a);
    p.triangle(at(u-.001,.0851,w),at(u,.08542,w+.0007),at(u+.0012,.0851,w),
      i%2?'#7d5941':'#2e2925');
  }
  const leaves=index===4?['#634234','#8e5038','#b86942','#c98b50']:
    index===2?['#34584a','#537455','#769256','#acae68']:
    ['#415a37','#648042','#8c9e46','#c7c96b'];
  // Each spray grows from the soil and carries several folded leaves.
  // Vertex washes keep the roots deep while the exposed tips catch light.
  for(let j=0;j<17;j++){
    const theta=j*2.4+index*.93,u=Math.cos(theta),w=Math.sin(theta);
    const f=(j+.5)/17,reach=(index===2||index===4 ? .014 : .016)*Math.sqrt(f),span=top-.09;
    const h=.09+span*(.77-.41*f+.08*Math.sin(j*7+index));
    const sx=x+reach*u,sv=v+reach*w*.85;
    p.post([x+.002*u,.084,v+.002*w],[sx,h,sv],.0009,.00045,j%2?'#636039':'#74573a');
    for(let n=0;n<5;n++){
      const t=.48+n*.125,angle=theta+(n%2?1:-1)*(n===4 ? .13 : 1.12);
      const a=Math.cos(angle),b=Math.sin(angle),length=.007+.004*Math.sin(j*4+n+index)**2;
      const rise=n===4?span*.27:.005+.006*Math.cos(j+n*2+index);
      const px=x+u*(.002+t*(reach-.002)),pz=v+w*(.002+t*(reach*.85-.002)),py=.084+t*(h-.084);
      const base=at(px,py,pz),tip=at(px+length*a,py+rise,pz+.81*length*b);
      const width=(index===4 ? .0024 : .0041)*(.89+.21*Math.cos(theta+n));
      const fold=(d:number)=>at(px+.53*length*a+d*width*b,py+.63*rise+.0018,
        pz+.43*length*b-d*width*a);
      const shade=leaves[n<2?0:1],color=leaves[1+(n+j)%2];
      for(const side of [-1,1]){
        const k=p.positions.length;
        p.quad(base,fold(side),tip,fold(-side),color);
        p.wash(k,shade);p.wash(k+6,leaves[n>=3?3:2]);
        p.wash(k+3,leaves[(j+n)%3]);
      }
    }
  }
  p.reflected(start,index===1||index===2?24:19);
}

export function pier23RestaurantShell(){
  const p=new Cafe();
  for(const name of Object.keys(paint) as (keyof typeof paint)[]){
    for(const [a,b,c] of shell.faces[name]){
      p.triangle(shell.vertices[a] as Point,shell.vertices[b] as Point,shell.vertices[c] as Point,paint[name]);
    }
  }
  streetWall(p);signs(p);terrace(p);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(p.positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(p.colors,3));
  const lights=new Uint8Array(p.positions.length);
  for(const {start,end,ink} of p.lights)for(let i=start;i<end;i+=3)lights.set(ink,i);
  for(const {start,end,strength} of p.reflections){
    for(let i=start;i<end;i+=3){
      const level=strength*THREE.MathUtils.clamp((p.positions[i+1]-.058)/.05,.19,1);
      lights[i]=Math.round(level*Math.sqrt(p.colors[i]));
      lights[i+1]=Math.round(.83*level*Math.sqrt(p.colors[i+1]));
      lights[i+2]=Math.round(.66*level*Math.sqrt(p.colors[i+2]));
    }
  }
  geometry.setAttribute('signLight',new THREE.BufferAttribute(lights,3,true));
  geometry.setIndex(p.indices);
  geometry.userData.paintVertices=true;
  setPackedNormals(geometry);
  return geometry;
}
