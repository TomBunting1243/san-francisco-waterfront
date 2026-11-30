import {ShapeUtils} from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import fontData from './harbor-font.json' with {type:'json'};
import {FacadePanels,type FacadePoint} from './facade-panels.ts';

type Wall=(s:number,h:number,d?:number)=>FacadePoint;
type Bay={f:FacadePanels;at:Wall;s:number;t:number;l:number;r:number;height:number;
  alongHoward:boolean;index:number;count:number;light:Map<number,[number,number,number]>};
const stone='#959d96',jamb='#444e46',fascia='#254636';
const letters=new FontLoader().parse(fontData).generateShapes('BANK',.28).flatMap(shape=>{
  const {shape:outline,holes}=shape.extractPoints(1);
  const faces=ShapeUtils.triangulateShape(outline,holes),points=[...outline,...holes.flat()];
  return faces.map(face=>face.map(i=>points[i]));
});
const labelWidth=Math.max(...letters.flat().map(p=>p.x));

// The 2016 leasing plan puts both pairs of doors in the Howard recess.
// Green fascia, stone piers and the Fremont corner plaque follow the street photos.
export function add405BankBay({f,at,s,t,l,r,height,alongHoward,index,count,light}:Bay){
  if(alongHoward?index>=5:index<count-3)return false;
  const corner=alongHoward?index===0:index===count-1;
  if(corner){if(alongHoward)l=s+1.36;else r=t-1.36;}
  const opening=alongHoward&&index===2;
  const recess=alongHoward&&index>=1&&index<=3?-.88:-.26;
  const glass=recess-.04,back=glass-1.12,head=3.34;
  function face(a:number,b:number,lo:number,hi:number,tint:string,d=0){
    f.quad(at(a,lo,d),at(b,lo,d),at(b,hi,d),at(a,hi,d),tint);
  }
  function side(x:number,from:number,to:number,lo:number,hi:number,tint:string){
    f.quad(at(x,lo,from),at(x,lo,to),at(x,hi,to),at(x,hi,from),tint);
  }
  function shelf(a:number,b:number,y:number,from:number,to:number,tint:string){
    f.quad(at(a,y,from),at(b,y,from),at(b,y,to),at(a,y,to),tint);
  }
  face(s,l,-.02,height,stone);face(r,t,-.02,height,stone);
  const firstJamb=f.colors.length;
  side(l,0,back,0,head,stone);side(r,back,0,0,head,stone);
  for(const vertex of [1,2,4,7])for(let c=0;c<3;c++)f.colors[firstJamb+vertex*3+c]*=.46;
  shelf(l,r,head,back,0,'#67776d');
  face(l,r,head,height,stone);
  const fasciaStart=corner&&alongHoward?l:s,fasciaEnd=corner&&!alongHoward?r:t;
  face(fasciaStart,fasciaEnd,head,head+.54,fascia,.075);
  shelf(fasciaStart,fasciaEnd,head,0,.075,'#35423a');
  shelf(fasciaStart,fasciaEnd,head+.54,.075,0,'#728077');
  if(corner){
    const offset=(l+r-labelWidth)/2;
    for(const [a,b,c] of letters)f.triangle(at(offset+a.x,head+.13+a.y,.088),
      at(offset+b.x,head+.13+b.y,.088),at(offset+c.x,head+.13+c.y,.088),'#e0dfcd');
    if(!alongHoward){
      const x=(t+r)/2;
      face(x-.24,x+.24,1.46,1.76,'#886d43',.018);
      face(x-.215,x+.215,1.484,1.736,'#584b38',.028);
    }
  }
  const sill=opening?.035:.42;
  face(l,r,-.015,sill,opening?'#969b90':'#b5b8ac',recess+.035);
  shelf(l,r,sill,recess+.035,back,'#9ca294');
  const n=f.positions.length/3;
  face(l,r,sill,head,'#485c52',back);
  // Night light falls across the rear wall; the stone reveals and the
  // frames remain in shadow. The paired entrance reads from the sidewalk.
  const leftWarm=alongHoward?index<3:index===count-1;
  const strength=opening?1:corner?.80:.53;
  for(let i=0;i<4;i++){
    const left=i===0||i===3,weight=strength*((left===leftWarm)?.95:.36)*(i<2?.55:1);
    light.set(n+i,[Math.round(29*weight),Math.round(24*weight),Math.round(17*weight)]);
  }
  face(l,r,sill,.89,'#354a42',back+.023);
  // Low counters are an interior interpretation. Their return and top
  // show parallax against the room and the nearer street mullions.
  if(corner||alongHoward&&index===4){
    const x0=l+.28,x1=l+(r-l)*(alongHoward?.70:.55),front=back+.63,top=1.01;
    face(x0,x1,sill,top,'#605e4e',front);
    side(x0,back,front,sill,top,'#524f44');side(x1,front,back,sill,top,'#554f41');
    shelf(x0,x1,top,front,back,'#a29b85');
  }
  face(l,r,2.58,head,'#50665a',glass);
  face(l,r,2.49,2.58,jamb,recess);
  if(opening){
    for(const center of [l+1.06,r-1.06]){
      for(const delta of [-.93,0,.93])face(center+delta-.038,center+delta+.038,sill,2.49,jamb,recess);
      face(center-.93,center+.93,2.26,2.34,jamb,recess);
      face(center-.93,center+.93,.04,.20,'#647066',glass);
      for(const delta of [-.12,.12])face(center+delta-.023,center+delta+.023,.88,1.19,'#a6a79a',recess+.035);
    }
  }else{
    const panes=alongHoward?3:2;
    for(let j=1;j<panes;j++){
      const x=l+(r-l)*j/panes;
      face(x-.046,x+.046,sill,head,jamb,recess);
      side(x-.046,recess-.12,recess,sill,head,'#59695b');
      side(x+.046,recess,recess-.12,sill,head,'#59695b');
    }
  }
  return true;
}
