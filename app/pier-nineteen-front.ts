import * as THREE from 'three';
import {staticBoxes} from './static-boxes.ts';

type Factory=(geometry:THREE.BufferGeometry,color:string,x:number,y:number,z:number,parent?:THREE.Object3D)=>THREE.Mesh;
type Lettering=(s:string,size:number,x:number,y:number,z:number,parent:THREE.Object3D)=>THREE.Mesh;
type Pane={x:number;y:number;z:number;ry:number;w:number;h:number};

// Published 2025 roof-axis readings; door and sash dimensions are photo fits.
// The port describes two gabled portals with unequal flat wings and a 1961 link.
export function addJoinedPierFront(face:THREE.Group,len:number,mesh:Factory,text:Lettering){
  const box=staticBoxes(mesh,face),panes:Pane[]=[];
  const axis=(worldX:number)=>(worldX-face.position.x)/Math.cos(face.rotation.y);
  const south=axis(56.93),north=axis(62.92);
  const stone='#d1ccba',trim='#dfd9ca',steel='#52605f';
  const base=-.04,wallTop=.605,faceZ=.022;
  function panel(x:number,outline:number[][],z:number,depth:number,tint:string){
    const shape=new THREE.Shape(outline.map(([u,y])=>new THREE.Vector2(u,y)));
    return mesh(new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false}),tint,x,0,z,face);
  }
  // Both doors have a dark recessed steel closure. Its opening state is illustrative.
  function pavilion(x:number,label:string){
    const radius=.274,spring=.253,shoulder=.67,apex=.81;
    const arc=(r:number)=>Array.from({length:21},(_,i)=>{
      const angle=i*Math.PI/20;return [r*Math.cos(angle),spring+r*Math.sin(angle)];
    });
    panel(x,[[-.625,base],[-.625,shoulder],[-.395,shoulder],[0,apex],[.395,shoulder],[.625,shoulder],[.625,base],[radius,base],...arc(radius),[-radius,base]],-.115,.195,stone);
    const pier23=label==='PIER 23';
    panel(x,[[-radius,base],[radius,base],...arc(radius)],.005,.007,pier23?'#333c3b':steel);
    if(pier23){
      // Greenwich, May 2019: a broad shutter over a darker framed lower
      // entrance. Its height is a photo fit, independent of current operation.
      box(.496,.150,.010,x,.293,.022,'#535751');
      box(.501,.015,.013,x,.214,.030,'#696d63');
      box(.484,.239,.008,x,.083,.019,'#37413f');
      for(const offset of [-.222,-.075,.081,.222])
        box(.012,.239,.012,x+offset,.083,.030,'#60685f');
      box(.484,.012,.012,x,.080,.034,'#60685f');
    }
    panel(x,[[radius,base],...arc(radius),[-radius,base],[-radius-.025,base],...arc(radius+.025).reverse(),[radius+.025,base]],.080,.016,trim);
    panel(x,[[-.395,shoulder-.027],[0,apex-.027],[.395,shoulder-.027],[.395,shoulder],[0,apex],[-.395,shoulder]],.080,.026,trim);
    box(.057,.047,.027,x,spring+radius+.013,.098,trim);
    for(const side of [-1,1]){
      const px=x+side*.51;
      box(.207,shoulder-base,.044,px,(shoulder+base)/2,.091,stone);
      for(const y of [.063,.625,.665])box(.219,.026,.058,px,y,.101,trim);
      // Wide plaster courses on either side of a continuous vertical strip.
      // Relief is cut into the shaft by spacing the raised blocks.
      const bottom=.087,top=.611,count=8,step=(top-bottom)/count;
      for(let row=0;row<count;row++){
        for(const dx of [-.060,.060])
          box(.081,step-.007,.015,px+dx,bottom+(row+.5)*step,.120,stone);
      }
      box(.027,top-bottom,.020,px,(bottom+top)/2,.121,trim);
    }
    text(label,.048,x,.600,.082,face);
    box(.008,.337,.008,x,apex+.1685,-.018,'#9d9b8c');
  }
  function wing(center:number,to:number){
    const span=Math.abs(to-center)-.625,side=Math.sign(to-center);
    const along=(f:number)=>center+side*(.625+f*span);
    for(const [f,w,sill] of [[.14,.17,.022],[.55,.16,.124],[.83,.16,.124]]){
      const width=w*span,head=.37,x=along(f);
      box(width+.018,head-sill+.018,.014,x,(head+sill)/2,.033,trim);
      box(width,head-sill,.012,x,(head+sill)/2,.044,steel);
      if(sill>.1){
        const p=face.localToWorld(new THREE.Vector3(x,(head+sill)/2,.052));
        panes.push({x:p.x,y:p.y,z:p.z,ry:face.rotation.y,w:width-.012,h:head-sill-.012});
        box(.009,head-sill,.012,x,(head+sill)/2,.061,steel);
        box(width,.010,.014,x,head-.08,.061,steel);
      }
    }
    box(.055,.47,.027,along(.345),.267,.042,trim);
  }
  const southJoin=axis(58.4),northJoin=axis(61.45);
  for(const [left,right] of [[-len/2,north-.625],[north+.625,south-.625],[south+.625,len/2]]){
    const width=right-left,center=(right+left)/2;
    box(width,wallTop-base,.028,center,(wallTop+base)/2,faceZ-.014,stone);
    box(width,.024,.044,center,wallTop,.026,trim);
  }
  // The oblique shows a broad roll-up bay just north of the Pier 19 wing.
  const opening=southJoin-.27;
  box(.54,.41,.018,opening,.205,.032,'#6c6d64');
  for(let y=.07;y<.4;y+=.052)box(.53,.004,.010,opening,y,.046,'#74766e');
  wing(south,len/2);wing(south,southJoin);wing(north,northJoin);wing(north,-len/2);
  pavilion(south,'PIER 19');pavilion(north,'PIER 23');
  return panes;
}
