import {Vector3} from 'three';
import type {CabGeometry,CabPoint,RideInteriorMode} from './ride-interior.ts';

// The hairline is a shared edge of the scalp and face. Heights follow the
// forehead, temple, top of the ear and nape on each side of the head.
function sedanHead(g:CabGeometry){
  const cx=-.032;
  function contour(width:number,front:number,back:number,heights:number[]):CabPoint[]{
    return Array.from({length:12},(_,i)=>{
      const a=i*Math.PI/6,c=Math.cos(a);
      return [cx+Math.sin(a)*width,heights[Math.min(i,12-i)],-.017+c*(c>0?front:-back)];
    });
  }
  function join(lower:CabPoint[],upper:CabPoint[],paint:string[]){
    lower.forEach((p,i)=>{
      const j=(i+1)%lower.length;
      g.panel(p,lower[j],upper[j],upper[i],paint[Math.min(i,11-i)%paint.length]);
    });
  }
  const neck=contour(.060,-.057,.068,[-.175,-.175,-.175,-.175,-.175,-.175,-.175]);
  const jaw=contour(.077,-.102,.078,[-.123,-.126,-.118,-.103,-.099,-.095,-.094]);
  const cheek=contour(.097,-.116,.103,[-.066,-.067,-.049,-.043,-.040,-.067,-.080]);
  const orbit=contour(.096,-.109,.111,[-.008,-.011,-.014,-.009,-.017,-.054,-.069]);
  const hairline=contour(.098,-.110,.112,[.054,.051,.039,.010,-.008,-.043,-.058]);
  join(neck,jaw,['#ac775d']);
  // Split only the front of the jaw at the resting lip. Keep the far cheek broad.
  for(const sign of [-1,1]){
    const at=(i:number)=>(12+sign*i)%12;
    const j=jaw[at(2)],c=cheek[at(2)];
    const mouth:CabPoint[]=[[cx,-.085,-.136],[cx+sign*.035,-.084,-.121],
      [(j[0]+c[0])/2,(j[1]+c[1])/2,(j[2]+c[2])/2]];
    for(let i=0;i<2;i++){
      g.panel(jaw[at(i)],jaw[at(i+1)],mouth[i+1],mouth[i],'#b98568');
      g.panel(mouth[i],mouth[i+1],cheek[at(i+1)],cheek[at(i)],i===0?'#ad785f':'#b98466');
    }
    for(let i=2;i<6;i++)g.panel(jaw[at(i)],jaw[at(i+1)],cheek[at(i+1)],cheek[at(i)],'#b47f63');
  }
  join(cheek,orbit,['#bb876a','#bc896d','#bd8a6c','#b78265']);
  join(orbit,hairline,['#bd896b']);
  const ridge=contour(.091,-.095,.103,[.079,.086,.083,.074,.056,.046,.042]);
  const crown=contour(.059,-.061,.078,[.099,.107,.110,.107,.101,.096,.094]);
  join(hairline,ridge,['#53423a','#59473e','#514139','#4e4039','#53443d','#514239']);
  join(ridge,crown,['#625047','#67534a','#604d43','#5a493f']);
  for(let i=0;i<12;i+=2)g.panel([cx-.012,.116,.002],crown[i],crown[i+1],crown[(i+2)%12],'#655248');

  for(const sign of [-1,1]){
    const side=(x:number,y:number,z:number):CabPoint=>[cx+sign*x,y,z];
    // Sculpt the pinna against the temple, with a raised outer fold and lobe.
    const ear=[
      side(.097,.008,-.027),side(.096,.018,-.008),side(.093,.007,.010),
      side(.093,-.021,.011),side(.094,-.049,-.001),side(.095,-.043,-.018)
    ];
    const fold=side(.110,-.002,-.003),bowl=side(.103,-.023,-.012);
    g.panel(ear[0],ear[1],fold,bowl,'#c59272');
    g.panel(ear[1],ear[2],ear[3],fold,'#ca9979');
    g.panel(fold,ear[3],ear[4],bowl,'#b78265');
    g.panel(ear[4],ear[5],ear[0],bowl,'#c08b6b');
    g.panel(bowl,fold,side(.107,-.016,-.002),side(.104,-.030,-.009),'#9d6d57');

    // A recessed lid and brow taper onto the forward-facing temple plane.
    function temple(t:number,height:number,relief:number):CabPoint{
      // Interpolate on the two temple edges so the paint follows the face.
      const edge=(i:number):CabPoint=>{
        const a=orbit[i],b=hairline[i],f=(height-a[1])/(b[1]-a[1]);
        return [a[0]+f*(b[0]-a[0]),height,a[2]+f*(b[2]-a[2])];
      };
      const a=edge(1),b=edge(2);
      return side(a[0]-cx+t*(b[0]-a[0])+relief,height,a[2]+t*(b[2]-a[2])-relief);
    }
    g.panel(temple(.02,.009,.001),temple(.35,.014,.002),temple(.85,.008,.001),temple(.34,.006,.002),'#76574a');
    g.panel(temple(.04,-.006,.001),temple(.35,-.004,.0015),temple(.69,-.008,.001),temple(.33,-.009,.0015),'#876351');
    const root=side(.008,.008,-.120),tip=side(.009,-.043,-.155);
    const wing=side(.019,-.051,-.125),base=side(.005,-.058,-.131);
    g.panel(root,tip,wing,side(.016,-.021,-.119),'#c18d6e');
    g.panel(tip,base,side(0,-.056,-.135),side(0,-.045,-.158),'#a6755c');
    g.panel(tip,wing,base,base,'#ae7b61');
    g.panel(root,side(0,.012,-.125),side(0,-.045,-.158),tip,'#c79272');
  }
}

// Sections run across the back of the hand, then curve inward around the rim.
// Mirroring the radial offsets gives each wrist the same relaxed steering grip.
function sedanHand(g:CabGeometry,sign:number){
  const gripX=-.027+sign*.156;
  function section(out:number,y:number,z:number,width:number,height:number):CabPoint[]{
    return Array.from({length:8},(_,i)=>{
      const a=i*Math.PI/4;
      return [gripX+sign*(out+width*Math.cos(a)),y+height*Math.sin(a),z];
    });
  }
  const rings=[
    section(.018,-.350,-.526,.036,.029),section(.014,-.346,-.550,.033,.027),
    section(.011,-.341,-.572,.027,.021),section(.012,-.328,-.605,.027,.034),
    section(.007,-.328,-.629,.023,.031),section(-.009,-.330,-.638,.013,.024)
  ];
  const paints=['#bb795b','#ba8666','#c08c6d','#c59272','#ae7b61'];
  for(let k=0;k<paints.length;k++)for(let i=0;i<8;i++){
    const j=(i+1)%8;
    g.panel(rings[k][i],rings[k][j],rings[k+1][j],rings[k+1][i],paints[k]);
  }
  const end=rings[5];
  for(let i=1;i<7;i+=2)g.panel(end[0],end[i],end[i+1],end[Math.min(i+2,7)],'#b58265');
  const thumb=(out:number,y:number,z:number):CabPoint=>[gripX+sign*out,y,z];
  const root=thumb(-.006,-.313,-.579),joint=thumb(-.031,-.306,-.598);
  const pad=thumb(-.035,-.316,-.617),web=thumb(-.010,-.339,-.605);
  const lower=thumb(-.026,-.327,-.613);
  g.panel(root,joint,pad,web,'#c18e6e');
  g.panel(root,lower,pad,joint,'#b38062');
  g.panel(web,pad,lower,root,'#aa795f');
}

// Baked into the vehicle so turning the viewer's head leaves the operator at the controls.
export function addSeatedDriver(g:CabGeometry,mode:RideInteriorMode){
  const tram=mode==='tram';
  const shirt=tram?'#495e69':'#a15943',cuff=tram?'#a2adb0':'#be8061';
  const skin=tram?'#a97852':'#b88465',hair=tram?'#413c37':'#51413a';
  const light=tram?.62:0;
  function ring(x:number,y:number,z:number,w:number,d:number):CabPoint[]{
    return Array.from({length:10},(_,i)=>{
      const a=2*Math.PI*i/10;
      return [x+Math.cos(a)*w,y,z+Math.sin(a)*d];
    });
  }
  function band(a:CabPoint[],b:CabPoint[],color:string){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;
      g.panel(a[i],b[i],b[j],a[j],color,light);
    }
  }
  function lid(points:CabPoint[],color:string){
    for(let i=1;i<points.length-1;i+=2)g.panel(points[0],points[i],points[i+1],points[Math.min(i+2,points.length-1)],color,light);
  }
  function limb(a:CabPoint,b:CabPoint,r:number,end:number,color:string){
    const axis=new Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
    const u=new Vector3().crossVectors(axis,Math.abs(axis.x)<.85?new Vector3(1,0,0):new Vector3(0,1,0)).normalize();
    const v=new Vector3().crossVectors(axis,u);
    function rim(at:CabPoint,radius:number):CabPoint[]{
      return Array.from({length:7},(_,i)=>{
        const theta=i*2*Math.PI/7,p=radius*Math.cos(theta),q=radius*Math.sin(theta);
        return [at[0]+p*u.x+q*v.x,at[1]+p*u.y+q*v.y,at[2]+p*u.z+q*v.z];
      });
    }
    const tip=rim(b,end);band(rim(a,r),tip,color);lid(tip,color);
  }
  if(tram){
    g.seat(-.31,.26,.27,-.69,-.27,'#62574a');
    // The PCC is pedal-controlled. Its operator has an instrument shelf and a side console.
    g.level(-.52,-.51,-.28,-.55,-.10,'#52605c');
    g.side(-.28,-1.15,-.52,-.55,-.10,'#485550');
  }
  const hips=ring(-.03,-.68,.025,.165,.15),waist=ring(-.025,-.51,.052,.165,.126);
  const shoulders=ring(-.033,-.236,.029,.218,.128),collar=ring(-.03,-.172,.012,.084,.085);
  band(hips,waist,shirt);band(waist,shoulders,shirt);band(shoulders,collar,shirt);
  if(!tram){
    lid(collar,shirt);
    sedanHead(g);
  }else{
    const jaw=ring(-.031,-.134,-.027,.071,.087),cheeks=ring(-.032,-.050,-.029,.098,.111);
    const brow=ring(-.031,.037,-.019,.100,.107),crown=ring(-.029,.103,.001,.076,.089);
    band(collar,jaw,skin);band(jaw,cheeks,skin);
    for(let i=0;i<cheeks.length;i++){
      const j=(i+1)%cheeks.length;
      g.panel(cheeks[i],brow[i],brow[j],cheeks[j],i<5?hair:skin,light);
    }
    band(brow,crown,hair);lid(crown,hair);
    g.panel([-.048,.005,-.131],[-.031,-.059,-.159],[-.015,-.049,-.131],[-.021,.015,-.127],skin,light);
    for(const side of [-1,1]){
      const x=-.032+side*.095;
      g.panel([x,.016,-.026],[x,-.064,-.037],[x+side*.011,-.051,-.006],[x+side*.009,.004,.006],skin,light);
    }
    const hat=ring(-.031,.058,-.019,.112,.120),top=ring(-.033,.126,-.005,.102,.101);
    band(hat,top,'#303f48');lid(top,'#3f5058');
    g.panel([-.127,.064,-.076],[.061,.064,-.076],[.046,.054,-.196],[-.106,.054,-.196],'#344047',light);
  }
  for(const side of [-1,1]){
    const shoulder:CabPoint=[-.032+side*.173,-.268,.003];
    const elbow:CabPoint=[-.030+side*.224,-.45,-.150];
    limb(shoulder,elbow,.083,.061,shirt);
    if(tram){
      const grip:CabPoint=side<0?[-.36,-.503,-.365]:[.124,-.531,-.346];
      const wrist:CabPoint=[grip[0]+side*.014,grip[1]-.016,grip[2]+.065];
      limb(elbow,wrist,.065,.040,shirt);
      limb(wrist,[wrist[0],wrist[1],wrist[2]-.026],.044,.042,cuff);
      limb([wrist[0],wrist[1],wrist[2]-.019],grip,.041,.036,skin);
    }else{
      limb(elbow,[-.027+side*(.156+.018),-.350,-.533],.065,.035,shirt);
      sedanHand(g,side);
    }
    const knee:CabPoint=[-.02+side*.116,-.675,-.358];
    const ankle:CabPoint=[knee[0]+side*.019,tram?-1.05:-.943,-.47];
    limb([-.025+side*.087,-.656,.00],knee,.099,.082,'#4a5355');
    limb(knee,ankle,.077,.049,'#444e51');
    limb(ankle,[ankle[0],ankle[1]-.050,ankle[2]-.132],.055,.045,'#45413d');
  }
}
