import {ShapeUtils} from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import fontData from './harbor-font.json' with {type:'json'};
import type {FacadePanels,FacadePoint} from './facade-panels.ts';

type Wall=(s:number,h:number,d:number)=>FacadePoint;
type Light=Map<number,[number,number,number]>;
const font=new FontLoader().parse(fontData);
const silver='#9ca8a5',plaster='#d3c8ac';

// JLL p2, SFPD March 2019 p14 and the November 2026 doorway photo all show
// two outward-opening framed leaves, the number and a sign below a grille.
// Interior depth and fittings are fitted to the public view through the glass.
export function addFoundryCafe(f:FacadePanels,at:Wall,width:number,door:number,light:Light){
  const sill=.023,height=5.35,back=-8.4,left=door-.91,right=door+.91;
  function face(points:FacadePoint[],color:string,spill=0){
    const start=f.positions.length/3;
    f.quad(points[0],points[1],points[2],points[3],color);
    if(spill)for(let i=0;i<4;i++)light.set(start+i,[Math.round(spill*1.0),Math.round(spill*.76),Math.round(spill*.45)]);
  }
  const panel=(a:number,b:number,lo:number,hi:number,d:number,color:string,spill=0)=>
    face([at(a,lo,d),at(b,lo,d),at(b,hi,d),at(a,hi,d)],color,spill);
  const top=(a:number,b:number,y:number,near:number,far:number,color:string,spill=0)=>
    face([at(a,y,near),at(b,y,near),at(b,y,far),at(a,y,far)],color,spill);
  const side=(s:number,lo:number,hi:number,near:number,far:number,color:string,spill=0)=>
    face([at(s,lo,near),at(s,lo,far),at(s,hi,far),at(s,hi,near)],color,spill);
  function fixture(a:number,b:number,near:number,far:number,lo:number,hi:number,c:string,cap:string,spill=0){
    panel(a,b,lo,hi,near,c,spill);
    side(a,lo,hi,far,near,c,spill);side(b,lo,hi,near,far,c,spill);
    top(a,b,hi,near,far,cap,spill*1.3);
  }
  // Stay just inside the existing exterior stone end at First.
  const innerRight=width-.055;
  top(0,innerRight,sill,0,back,'#a9a293',8);
  top(0,innerRight,height,back,0,'#cdc4a9',18);
  side(0,sill,height,0,back,plaster,18);side(innerRight,sill,height,back,0,plaster,18);
  panel(0,innerRight,sill,height,back,plaster,25);
  panel(innerRight,width,sill,height,0,silver);
  for(const [a,b] of [[0,left],[right,width]]){
    const n=Math.max(1,Math.round((b-a)/1.65));
    panel(a,b,0,.11,0,silver);
    for(let i=0;i<n;i++)panel(a+(b-a)*i/n,a+(b-a)*i/n+.052,.11,height,.012,silver);
  }
  const head=2.47;
  panel(left-.065,left,sill,head,0,silver);panel(right,right+.065,sill,head,0,silver);
  panel(0,width,head,head+.075,0,silver);
  panel(0,width,3.58,3.65,0,silver);
  panel(0,width,height-.075,height,0,silver);
  for(const hinge of [left,right]){
    const inner=hinge+(hinge===left?.25:-.25),reach=.85;
    const leaf=(x:number,y:number,offset:number)=>at(hinge+(inner-hinge)*x+offset,y,reach*x);
    const bar=(a:number,b:number,lo:number,hi:number)=>{
      for(const front of [true,false]){
        const offset=(hinge===left?-.012:.012)*(front?1:-1),reverse=(hinge===right)===front;
        const corners=[leaf(a,lo,offset),leaf(b,lo,offset),leaf(b,hi,offset),leaf(a,hi,offset)];
        face(reverse?corners.reverse():corners,silver);
      }
    };
    bar(0,1,.045,.15);bar(0,1,head-.065,head);
    bar(0,.055,.15,head-.065);bar(.945,1,.15,head-.065);
  }
  panel(left,right,head+.075,2.75,0,'#9da29a');
  panel(door-1.30,door+1.30,2.80,3.53,.06,'#bfbfb4',7);
  panel(left,right,3.66,4.13,0,'#444d49');
  for(let y=3.72;y<4.13;y+=.105)panel(left,right,y,y+.027,.024,'#747d72');
  function label(text:string,size:number,baseline:number,depth:number){
    const glyphs=font.generateShapes(text,size).map(shape=>shape.extractPoints(1));
    const xs=glyphs.flatMap(g=>g.shape.map(p=>p.x)),origin=door-(Math.min(...xs)+Math.max(...xs))/2;
    for(const {shape,holes} of glyphs){
      const faces=ShapeUtils.triangulateShape(shape,holes),points=shape.concat(...holes);
      const vertex=(i:number)=>at(origin+points[i].x,baseline+points[i].y,depth);
      for(const [a,b,c] of faces)
        f.triangle(vertex(a),vertex(b),vertex(c),'#37423d');
    }
  }
  label('COFFEE',.37,2.96,.078);label('140',.13,2.59,.014);

  // Light service counter and espresso machine to the left, wall seating
  // to the right. Keep the central sightline behind the doorway open.
  const barEnd=left-.36,barStart=Math.max(.42,barEnd-3.45);
  fixture(barStart,barEnd,-1.50,-2.40,sill,1.03,'#a9aa9b','#ddd3b7',16);
  fixture(barStart+.20,barStart+1.25,-1.78,-2.15,1.03,1.42,'#657571','#c7cbc2',18);
  panel(barStart+.32,barStart+1.14,1.10,1.27,-1.77,'#354644');
  for(const x of [barStart+.55,barStart+.92])panel(x,x+.05,1.04,1.12,-1.74,'#ccd0bc');
  fixture(barEnd-.50,barEnd-.20,-1.75,-1.9,1.03,1.24,'#474f49','#667772');
  // Wong's service wall has a light wood backsplash and tightly spaced
  // product rows. Model the entire display behind the bar, with the warm
  // shelf light picked up most strongly near the top of the display.
  const shelfLeft=barStart-.61,shelfRight=barEnd+.32,shelfBack=-5.74,shelfFront=-5.40;
  function display(a:number,b:number,lo:number,hi:number,d:number,color:string,low:number,high:number){
    const n=f.positions.length/3;
    panel(a,b,lo,hi,d,color);
    for(let i=0;i<4;i++){
      const k=i<2?low:high;
      light.set(n+i,[k,Math.round(k*.73),Math.round(k*.38)]);
    }
  }
  display(shelfLeft,shelfRight,1.06,3.22,shelfBack,'#d6bf91',93,170);
  for(let row=0;row<3;row++){
    const y=1.06+row*.62,step=(shelfRight-shelfLeft-.18)/8;
    panel(shelfLeft,shelfRight,y,y+.066,shelfFront,'#b49a70',75);
    top(shelfLeft,shelfRight,y+.066,shelfFront,shelfBack,'#debd87',85);
    for(let i=0;i<8;i++){
      const x=shelfLeft+.09+i*step,up=y+.32+.025*((i+row)%3);
      const color=['#bf985f','#d0b584','#a69e78','#c3a17b'][(i+2*row)%4];
      display(x,x+step*.78,y+.066,up,shelfFront-.13,color,41,83);
    }
  }
  panel(shelfLeft,shelfRight,2.92,2.97,shelfFront,'#ffe2a4',160);
  fixture(width-.94,width-.15,-1.0,-5.9,sill,.48,'#737670','#b0a689',10);
  side(width-.18,.48,1.04,-5.9,-1.0,'#a99b80',13);
  for(const d of [-1.8,-3.7]){
    fixture(right+.13,width-.63,d,d-.66,.73,.79,'#8b8070','#c8b894',16);
    const mid=(right+width-.50)/2;
    fixture(mid-.055,mid+.055,d-.29,d-.36,sill,.73,'#5f635d','#73766b');
  }
  for(const x of [barStart+.64,(left+right)/2,width-.84]){
    panel(x-.016,x+.016,2.95,height,-3.20,'#7b8075');
    const rim=[at(x-.14,2.83,-3.06),at(x+.14,2.83,-3.06),at(x+.14,2.83,-3.34),at(x-.14,2.83,-3.34)];
    for(let i=0;i<4;i++){
      const start=f.positions.length/3;
      f.triangle(rim[i],rim[(i+1)%4],at(x,2.96,-3.20),'#d3b992');
      for(let j=0;j<3;j++)light.set(start+j,[58,44,25]);
    }
    top(x-.14,x+.14,2.83,-3.34,-3.06,'#fff1ce',165);
  }
}
