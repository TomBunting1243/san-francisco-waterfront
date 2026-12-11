import * as THREE from 'three';
import {FacadePanels,type FacadePoint} from './facade-panels.ts';

type Lettering=(s:string,size:number,x:number,y:number,z:number,parent:THREE.Object3D)=>THREE.Mesh;

// OSM 25489458 only. Leave the shell solid below the valley, including the
// recessed west portal. U is across the shed and V follows its long walls.
// USGS CA_SanFrancisco_1_B23 tied to the 3.66 m north apron at scene Y .060.
// SF p2024_rgb8cm and p2025_rgb8cm locate the roof change and outboard step.
export const pier17CoreHeight=.40;
// Hold the existing portal threshold. The B23 outer walls stand about
// half a metre beyond both stepped ends of the inset mapped core.
const west=-.40,change=5.36,annexEnd=13.577,east=13.923,deck=.060;
const south=48.825,valley=49.677,lo=50.35,ridge=50.543,hi=50.735,north=51.469;
const boards='#d6d1be',shadow='#787767',trim='#e4dfcc',rail='#53584f';

export function addPier17Shed(root:THREE.Group,plan:number[][],text:Lettering){
  const [nw,sw,se]=plan;
  const panels=new FacadePanels();
  function point(u:number,y:number,v:number):FacadePoint{
    // Use the mapped edge directions. The two transverse coordinates
    // here are the mapped west corners in the atlas shear frame.
    const t=(u-48.86667)/2.59777,f=(v-west)/13.944;
    return [sw[0]+t*(nw[0]-sw[0])+f*(se[0]-sw[0]),y,sw[1]+t*(nw[1]-sw[1])+f*(se[1]-sw[1])];
  }
  // Winding follows the ordered extents. Swap the U limits for west faces
  // or the V limits for south faces and undersides.
  function end(v:number,a:number,b:number,bottom:number,top:number,c:string,other=top,base=bottom){
    panels.quad(point(a,bottom,v),point(b,base,v),point(b,other,v),point(a,top,v),c);
  }
  function side(u:number,a:number,b:number,bottom:number,top:number,c:string){
    panels.quad(point(u,bottom,a),point(u,top,a),point(u,top,b),point(u,bottom,b),c);
  }
  function slope(a:number,y:number,b:number,h:number,start:number,stop:number,c:string){
    panels.quad(point(a,y,start),point(a,y,stop),point(b,h,stop),point(b,h,start),c);
  }
  function sign(u:number,y:number,v:number,words:string,size:number){
    const group=new THREE.Group();
    group.position.set(...point(u,y,v));
    group.rotation.y=-Math.atan2(nw[1]-sw[1],nw[0]-sw[0]);
    root.add(group);
    text(words,size,0,0,0,group);
  }

  // A short ordinary gable behind the stucco front. The continuous monitor
  // starts one bay back, on the original shed rather than the enlarged plan.
  slope(lo,.689,ridge,.755,west,0,'#ddd9c9');
  slope(ridge,.755,hi,.683,west,0,'#e7e1cf');
  slope(south,.483,valley,.435,west,change,'#afa78f');
  slope(south,.493,valley,.445,change,annexEnd,'#dcd7c6');
  end(change,valley,south,.435,.445,'#a49d87',.493,.483);
  slope(valley,.45,lo,.689,west,change,'#969585');
  slope(valley,.445,lo,.683,change,east,'#cdc9ba');
  end(change,valley,lo,.445,.450,'#908e80',.689,.683);
  side(valley,change,west,.435,.450,shadow);
  side(valley,east,annexEnd,deck,.445,boards);
  slope(hi,.683,51.396,.445,west,east,'#e3dece');
  slope(51.396,.445,51.417,.466,west,east,'#ada891');
  slope(51.417,.466,north,.466,west,east,trim);
  slope(lo,.795,ridge,.863,0,east,'#d6d1bf');
  slope(ridge,.863,hi,.793,0,east,'#ebe6d4');
  slope(ridge-.011,.859,ridge,.865,0,east,'#a79e87');
  slope(ridge,.865,ridge+.011,.859,0,east,'#b2aa95');

  // The west corner of the addition extends slightly beyond the mapped core.
  end(west,48.86667,south,deck,pier17CoreHeight,boards);
  end(west,north,51.46444,deck,pier17CoreHeight,boards);
  end(west,valley,south,pier17CoreHeight,.463,boards,.528);
  slope(south,.528,valley,.463,west,west+.014,trim);
  end(west+.014,south,valley,.483,.528,shadow,.463,.435);
  side(south,west+.014,west,.483,.528,trim);
  side(valley,west,west+.014,.45,.463,trim);
  end(west,lo,valley,pier17CoreHeight,.689,boards,.45);
  end(west,ridge,lo,pier17CoreHeight,.755,boards,.689);
  end(west,hi,ridge,pier17CoreHeight,.683,boards,.755);
  end(west,51.396,hi,pier17CoreHeight,.445,boards,.683);
  end(west,51.417,51.396,pier17CoreHeight,.466,boards,.445);
  end(west,north,51.417,pier17CoreHeight,.466,boards);
  end(0,ridge,lo,.683,.863,boards,.795);
  end(0,hi,ridge,.683,.793,boards,.863);

  // Port of SF, Embarcadero Historic District nomination, section 7, Pier 17.
  // Wood lights, each third bay louvered. Bay spacing is an interpretation
  // of the repeating structure, not a census of individual surviving panes.
  for(const [u,dir] of [[lo,-1],[hi,1]]){
    const first=dir>0?0:east,last=east-first;
    side(u,first,last,.682,.795,rail);
    side(u+dir*.005,first,last,.784,.798,trim);
    side(u+dir*.005,first,last,.68,.697,shadow);
    for(let i=0;i<38;i++){
      const step=east/38,v0=first+dir*i*step,v1=v0+dir*step;
      const louver=i%3===(dir>0?2:1);
      side(u+dir*.002,v0+dir*.006,v1-dir*.006,.697,.784,louver?'#6d7267':i%2?'#788e89':'#819591');
      if(louver){
        for(let j=1;j<5;j++)side(u+dir*.006,v0,v1,.693+j*.018,.699+j*.018,'#b0ac96');
      }else{
        for(let j=1;j<5;j++){
          const v=v0+dir*step*j/5;
          side(u+dir*.005,v-dir*.0025,v+dir*.0025,.697,.784,'#d2ccb7');
        }
      }
    }
  }

  // North cargo tracks and pale panelled timber pairs. See Brian Vahey,
  // Feb 2002, SF Port nomination photo 11 (BRV-5/10), viewed from the bay.
  side(north,west,east,deck,.466,boards);
  side(north+.003,west,east,.423,.435,'#b3ac97');
  side(north+.004,west,east,.441,.462,trim);
  for(let i=0;i<19;i++){
    const v=.19+i*.733;
    side(north+.009,v-.195,v+.195,deck,.369,rail);
    end(v-.195,north+.016,north,deck,.358,shadow);
    end(v+.195,north,north+.016,deck,.358,shadow);
    end(v-.35,north+.034,north,.36,.384,rail);
    end(v+.35,north,north+.034,.36,.384,rail);
    side(north+.034,v-.35,v+.35,.36,.384,rail);
    slope(north,.384,north+.034,.384,v-.35,v+.35,shadow);
    slope(north,.36,north+.034,.36,v+.35,v-.35,'#4d5149');
    for(const a of [v-.185,v+.005]){
      side(north+.016,a,a+.18,deck,.358,i%3?'#beb9a6':'#c7c0ab');
      for(const y of [.073,.166,.257,.345])side(north+.020,a,a+.18,y,y+.011,boards);
      side(north+.020,a+.085,a+.095,.08,.35,boards);
    }
  }

  // The addition is stepped back at the head. Felicia Kieselhorst's 2023
  // Swissnex views show dark reveals below the cantilever, then a separate
  // five-light bay beyond it. Return the glass into the actual gap between
  // the measured wall and the inset opaque core. No through passage.
  const lip=48.545,start=-.365,stop=12.24;
  function boarding(left:number,right:number){
    side(south,right,left,deck,.318,boards);
    side(south-.003,right,left,deck,.10,'#b6a992');
    for(let i=0;i<6;i++){
      const y=.127+i*.034;
      side(south-.002,right,left,y,y+.0028,'#bfb7a1');
    }
  }
  function recess(left:number,right:number,top:number){
    const back=south+.032;
    side(back,right,left,deck,top,'#374c4c');
    end(left,south,back,deck,top,shadow);
    end(right,back,south,deck,top,shadow);
    slope(south,top,back,top,right,left,'#625f52');
    // The existing deck is the sill. Leave its surface exposed.
  }
  side(south,change,west,.318,.483,boards);
  side(south,annexEnd,change,.328,.493,boards);
  side(south,12.89,change,.318,.328,boards);
  side(south,annexEnd,13.39,.318,.328,boards);
  for(const y of [.331,.365,.399,.433,.467]){
    side(south-.002,annexEnd,west,y,y+.0028,'#bfb7a1');
  }
  let cursor=west;
  for(let i=0;i<17;i++){
    const v=.075+i*.733,left=v-.088,right=v+.088;
    boarding(cursor,left);
    recess(left,right,.318);
    // Recessed glass, reflected upper band and separate steel sightlines.
    side(south+.025,right-.006,left+.006,.069,.239,i%2?'#456061':'#3b5255');
    side(south+.025,right-.006,left+.006,.246,.31,i%2?'#698080':'#607775');
    side(south+.014,v+.004,v-.004,deck,.314,rail);
    side(south+.014,right,left,.239,.246,rail);
    cursor=right;
  }
  boarding(cursor,12.89);
  boarding(13.39,annexEnd);
  recess(12.89,13.39,.328);
  const bronze='#98846a';
  for(let i=0;i<5;i++){
    const a=12.89+i*.1;
    side(south+.030,a+.10,a,.068,.322,i<3?'#324b56':'#3c5862');
    side(south+.021,a+.10,a,.233,.321,i<3?'#465e6d':'#56717d');
    if(i>0)side(south+.008,a+.0025,a-.0025,.064,.328,'#7e8580');
  }
  // A low reflected rail and two deeper bands visible through the end
  // panes. Keep the view shallow and closed behind the paired door pulls.
  side(south+.023,13.38,12.99,.122,.128,'#6e8984');
  for(const v of [13.20,13.29]){
    side(south+.027,v+.077,v+.018,.154,.211,'#4d6869');
    side(south+.025,v+.081,v+.014,.151,.156,'#779088');
  }
  side(south+.007,13.39,12.89,.226,.232,rail);
  for(const v of [12.896,12.94,12.984])side(south+.002,v+.005,v-.005,deck,.229,bronze);
  for(const y of [.065,.221])side(south+.001,12.99,12.89,y,y+.009,bronze);
  for(const v of [12.932,12.948])side(south-.004,v+.002,v-.002,.102,.13,trim);

  // The fascia and the ends of each rafter remain visible at grazing angles.
  function beam(a:number,y:number,b:number,h:number,v:number,half:number,depth:number,color:string){
    for(const dir of [-1,1]){
      const z=v+dir*half;
      const p=point(a,y-depth,z),q=point(b,h-depth,z),r=point(b,h,z),s=point(a,y,z);
      if(dir>0)panels.quad(p,q,r,s,color);
      else panels.quad(q,p,s,r,color);
    }
    slope(a,y-depth,b,h-depth,v+half,v-half,'#bdb69f');
    if(y>.38)slope(a,y,b,h,v-half,v+half,color); // joist tops sit inside the soffit
  }
  slope(lip,.387,south,.368,start,stop,'#b3ac98');
  slope(lip,.373,south,.354,stop,start,'#696a5e');
  side(lip,stop,start,.365,.388,shadow);
  beam(lip,.388,south,.37,start+.004,.004,.024,trim);
  beam(lip,.388,south,.37,stop-.004,.004,.024,trim);
  for(let i=0;i<69;i++)beam(lip,.374,south,.355,start+.02+i*.183,.004,.012,'#8b8574');
  for(let i=0;i<17;i++){
    const v=.075+i*.733;
    beam(lip+.036,.386,south,.469,v,.003,.006,'#777565');
    // Pendant shades beneath the joists, without light sources.
    const x=south-.046;
    side(x,v+.003,v-.003,.326,.361,rail);
    slope(x-.012,.322,x+.012,.322,v+.012,v-.012,'#d6ba80');
    for(const dir of [-1,1]){
      const z=v+dir*.012;
      panels.quad(point(x-dir*.012,.322,z),point(x+dir*.012,.322,z),point(x+dir*.004,.332,z),point(x-dir*.004,.332,z),rail);
    }
  }
  // Brass shades flanking the last glazed bay. The two arms and the
  // transom are visible together in Kieselhorst's photo 4.
  for(const v of [13.115,13.41]){
    const x=south-.035;
    beam(x,.395,south,.395,v,.002,.004,shadow);
    side(x,v+.002,v-.002,.379,.395,shadow);
    const corners=[point(x-.011,.37,v-.011),point(x-.011,.37,v+.011),point(x+.011,.37,v+.011),point(x+.011,.37,v-.011)];
    for(let i=0;i<4;i++)panels.triangle(corners[i],corners[(i+1)%4],point(x,.386,v),i%2?'#ae804a':'#c49b68');
    slope(x-.011,.37,x+.011,.37,v+.011,v-.011,'#e1c189');
  }
  // Small suspended wayfinding blade on the south side, after the Swissnex
  // photographs. Its station and the simplified red motif are illustrative.
  const blade=10.71;
  for(const x of [48.642,48.754])side(x,blade+.003,blade-.003,.314,.371,rail);
  for(const dir of [1,-1]){
    const z=blade+dir*.003;
    end(z,48.70-dir*.064,48.70+dir*.064,.278,.318,shadow);
    end(z+dir*.001,48.70-dir*.061,48.70+dir*.061,.281,.315,trim);
    for(const [dx,dy] of [[0,.006],[.006,0],[0,-.006],[-.006,0]]){
      const x=48.7+dir*(dx-.035);
      end(z+dir*.002,x-dir*.003,x+dir*.003,.295+dy,.301+dy,'#ad5745');
    }
  }

  // Bay gable, timber sign and paired doors. The original lettering belongs
  // only at this end. The separately photographed folding glass on the
  // addition (Bruce Damonte, Swissnex) is shown shut.
  end(east,valley,lo,deck,.445,boards,.683);
  end(east,lo,ridge,deck,.795,boards,.863);
  end(east,ridge,hi,deck,.863,boards,.793);
  end(east,hi,51.396,deck,.683,boards,.445);
  end(east,51.396,51.417,deck,.445,boards,.466);
  end(east,51.417,north,deck,.466,boards);
  end(annexEnd,south,valley,.329,.493,boards,.445);
  end(annexEnd,south,49.036,deck,.329,boards);
  end(annexEnd,49.47,valley,deck,.329,boards);
  for(let i=0;i<12;i++){
    const y=.09+i*.031;
    end(east+.001,valley,north,y,y+.0025,'#bdb6a2');
    if(y>.329)end(annexEnd+.001,south,valley,y,y+.0025,'#bdb6a2');
    else{
      end(annexEnd+.001,south,49.036,y,y+.0025,'#bdb6a2');
      end(annexEnd+.001,49.47,valley,y,y+.0025,'#bdb6a2');
    }
  }
  end(east+.004,ridge-.203,ridge+.203,deck,.37,rail);
  for(const a of [ridge-.19,ridge+.009]){
    end(east+.016,a,a+.181,deck,.357,'#bbb49e');
    for(const y of [.076,.163,.255,.344])end(east+.021,a,a+.181,y,y+.01,boards);
    for(const x of [a+.006,a+.087,a+.168])end(east+.021,x,x+.008,.076,.354,boards);
  }
  side(ridge-.37,east+.043,east,.36,.384,rail);
  side(ridge+.37,east,east+.043,.36,.384,rail);
  end(east+.043,ridge-.37,ridge+.37,.36,.384,rail);
  slope(ridge-.37,.384,ridge+.37,.384,east,east+.043,shadow);
  slope(ridge-.37,.36,ridge+.37,.36,east+.043,east,rail);
  side(ridge-.337,east+.012,east,.424,.555,shadow);
  side(ridge+.337,east,east+.012,.424,.555,shadow);
  slope(ridge-.337,.555,ridge+.337,.555,east,east+.012,shadow);
  slope(ridge-.337,.424,ridge+.337,.424,east+.012,east,shadow);
  end(east+.012,ridge-.337,ridge+.337,.424,.555,shadow);
  end(east+.018,ridge-.325,ridge+.325,.436,.543,'#b7aa8b');
  sign(ridge,.453,east+.021,'PIER NO. 17.',.067);

  // Outboard folding wall. The lower survey returns stop near U 49.02
  // and resume at U 49.47. The recessed glass stays in front of the core.
  const back=annexEnd-.022;
  side(49.036,back,annexEnd,deck,.329,shadow);
  side(49.47,annexEnd,back,deck,.329,shadow);
  slope(49.036,.329,49.47,.329,annexEnd,back,rail);
  end(back,49.036,49.47,deck,.329,'#384948');
  for(let i=0;i<5;i++){
    const x=49.041+i*.086;
    end(back+.004,x,x+.079,.068,.324,i%2?'#486263':'#546d70');
    end(back+.009,x,x+.079,.213,.321,i%2?'#698481':'#768d89');
  }
  for(const y of [.123,.206,.272])end(annexEnd-.006,49.036,49.47,y,y+.007,rail);
  end(annexEnd+.022,49.021,49.485,.329,.354,rail);
  slope(49.021,.354,49.485,.354,annexEnd,annexEnd+.022,shadow);
  slope(49.021,.329,49.485,.329,annexEnd+.022,annexEnd,rail);

  // Small roofed vent at the bay end. The B23 top returns crest at 19.34 m.
  const a=ridge-.06,b=ridge+.06,c=13.78,d=13.89;
  end(c,b,a,.837,.971,rail);end(d,a,b,.837,.971,rail);
  side(a,d,c,.837,.971,rail);side(b,c,d,.837,.971,rail);
  for(const x of [a,b]){
    end(c-.002,x+.006,x-.006,.838,.969,trim);
    end(d+.002,x-.006,x+.006,.838,.969,trim);
  }
  for(const u of [a-.002,b+.002])for(const v of [c,d]){
    const dz=u<a?-.006:.006;
    side(u,v-dz,v+dz,.838,.969,trim);
  }
  const corners=[point(a-.018,.965,c-.018),point(a-.018,.965,d+.018),point(b+.018,.965,d+.018),point(b+.018,.965,c-.018)];
  for(let i=0;i<4;i++)panels.triangle(corners[i],corners[(i+1)%4],point(ridge,1,13.835),i%2?shadow:'#a29982');

  const shed=panels.mesh(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9}));
  shed.name='Pier 17 timber shed and south addition';
  shed.castShadow=shed.receiveShadow=true;
  root.add(shed);
}
