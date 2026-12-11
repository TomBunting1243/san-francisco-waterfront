import * as THREE from 'three';
import {staticBoxes} from './static-boxes.ts';

type MeshFactory=(geometry:THREE.BufferGeometry,color:string,x:number,y:number,z:number,parent?:THREE.Object3D)=>THREE.Mesh;
type Lettering=(value:string,size:number,x:number,y:number,z:number,parent:THREE.Object3D)=>THREE.Mesh;

const axis=44.493,halfWidth=.576;
const frameAngle=Math.PI-Math.atan(.025);
export function pierFifteenPavilion(x:number,halfSpan=0){
  return Math.abs(x-axis)<halfWidth+halfSpan;
}

// The mapped front bends near the north jamb. Back just the opening into the
// existing shed; the stucco spandrel closes the top of the pocket at the roof.
export function pierFifteenShellPlan(ring:number[][]){
  const south=axis-.282,north=axis+.282,back=-1.155;
  const plan:number[][]=[];
  for(let i=0;i<ring.length-1;i++){
    const [x,z]=ring[i],[endX,endZ]=ring[i+1];
    if(z> -1.28||endZ> -1.28){plan.push(ring[i]);continue;}
    plan.push(x>south&&x<north?[x,back]:ring[i]);
    const cuts=x>endX?[north,south]:[south,north];
    for(const cut of cuts){
      if(cut<=Math.min(x,endX)||cut>=Math.max(x,endX))continue;
      const edge=z+(endZ-z)*(cut-x)/(endX-x);
      const entering=x>endX?cut===north:cut===south;
      plan.push([cut,entering?edge:back],[cut,entering?back:edge]);
    }
  }
  return [...plan,plan[0]];
}

// The common band sampler leaves up to one whole sample between the end
// of a wing and the stucco shoulder. Carry its existing extrusion into the
// side plane, easing the deep stock cornice back to the surveyed street face.
export function pierFifteenWingCap(face:THREE.Group,left:number,right:number,y:number,height:number,depth:number,color:string,mesh:MeshFactory){
  const point=(u:number,v:number)=>face.localToWorld(new THREE.Vector3(u,0,v));
  const inner=Math.abs(point(left,.039).x-axis)<Math.abs(point(right,.039).x-axis)?left:right;
  const end=point(inner,.039),side=Math.sign(end.x-axis);
  if(Math.abs(Math.abs(end.x-axis)-halfWidth)>.18)return false;
  const far=inner===left?right:left,run=Math.min(.138,Math.abs(inner-far)/2);
  const bend=inner+Math.sign(far-inner)*run;
  const scale=Math.hypot(1,.025);
  const shoulderX=axis+side*halfWidth/scale,shoulderZ=-1.330+side*halfWidth*.025/scale;
  const front=.039+depth/2,back=.039-depth/2;
  const ring=[point(far,front),point(bend,front),new THREE.Vector3(shoulderX,0,shoulderZ),
    new THREE.Vector3(shoulderX-.025*depth/scale,0,shoulderZ+depth/scale),point(bend,back),point(far,back)];
  const shape=new THREE.Shape(ring.map(p=>new THREE.Vector2(p.x,-p.z)));
  const geo=new THREE.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false});
  geo.rotateX(-Math.PI/2);mesh(geo,color,0,y-height/2,0);
  return true;
}

// An original wash after Prieur's July 2022 view (Commons 121021241).
// For this dated interpretation, carry the amber, rose and blue movement
// across the eight lights without projecting a photo or adding a lit sign.
function fanlight(inner:number[][],sill:number){
  const low=['#527878','#a0b18e','#edd284','#72999c','#d5b36b','#efcb76','#73999c','#edbd70','#d98056','#778a91','#edbb65','#d99756','#ae6455','#648695','#67546b'];
  const high=['#554358','#8a5860','#c97957','#66536e','#eca25d','#b35455','#8a485d','#efad67','#ae585d','#644962','#d17a54','#9c4f62','#694861','#935169','#514560'];
  const colors=low.map((c,i)=>[new THREE.Color(c),new THREE.Color(high[i])]);
  const positions:number[]=[],pigments:number[]=[],indices:number[]=[];
  // Share the arch reveal's polygonal perimeter exactly. A common wave
  // displaces each row, tapering to zero on both fixed jambs.
  const rows=[[inner[0][0],sill]],stride=colors.length;
  const crown=(inner.length-1)/2;
  for(let j=0;j<crown;j++){
    const [x,y]=inner[j];
    rows.push([x,y]);
    const [nextX,nextY]=inner[j+1];
    if(nextY-y>.26)rows.push([(x+nextX)/2,(y+nextY)/2]);
  }
  for(const [row,[radius,y]] of rows.entries()){
    const t=(y-sill)/(inner[crown][1]-sill);
    for(const [i,[bottom,top]] of colors.entries()){
      const u=i/(stride-1)*2-1;
      const bend=.115*Math.sin(8*t+u*3)+.052*Math.sin(17*t-u*4);
      positions.push(radius*(u+(1-u*u)*bend),y,-1.32);
      const wash=bottom.clone().lerp(top,t*t);
      wash.multiplyScalar(.93+.14*Math.sin(12*t+5*u));
      pigments.push(...wash.toArray());
      if(row&&i){
        const k=row*stride+i;
        indices.push(k-stride-1,k-stride,k,k-stride-1,k,k-1);
      }
    }
  }
  positions.push(0,inner[crown][1],-1.32);
  pigments.push(...new THREE.Color('#794b5b').toArray());
  const peak=rows.length*stride;
  for(let k=peak-stride;k<peak-1;k++)indices.push(k,k+1,peak);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(pigments,3));
  g.setIndex(indices);g.computeVertexNormals();
  const panel=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.87}));
  panel.castShadow=panel.receiveShadow=true;
  return panel;
}

// The two nearest active SFPUC poles in authored-street-lamps.json flank
// the street arch. Estimate their spill at bake time, using the promenade's
// single-lantern height. The plaza photographs document a different entry.
// Keep this a dim reflection of local pigment, with no lamp inside the glass.
const streetPoles=[[43.98,-1.75],[45.17,-1.73]] as const;
function streetSpill(p:THREE.Vector3,n:THREE.Vector3){
  const depth=p.z+1.330-.025*(p.x-axis);
  if(depth>.0825||Math.abs(p.x-axis)>5.1*.06||p.y>.054+9.1*.06)return 0;
  let light=0;
  for(const [x,z] of streetPoles){
    const dx=x-p.x,dy=.054+5.15*.06-p.y,dz=z-p.z;
    const facing=dx*n.x+dy*n.y+dz*n.z;
    if(facing<=0)continue;
    // A recessed vertex receives only poles visible through the arch mouth.
    if(depth>0){
      const t=depth/(.025*dx-dz);
      const u=(p.x-axis+t*dx)*Math.hypot(1,.025);
      const v=Math.max(0,p.y+t*dy-.054-3.53*.06);
      if(u*u+v*v>(4.27*.06)**2)continue;
    }
    const d2=dx*dx+dy*dy+dz*dz;
    light+=.23*facing/(Math.sqrt(d2)*(1+d2/.36));
  }
  return Math.min(.15,light);
}

export function addPierFifteenEntry(root:THREE.Group,mesh:MeshFactory,text:Lettering){
  // Local metres. +Z faces the street; B23 registers the flagstaff axis, crest,
  // shoulders, stucco and inset plane. The 2022 photo supplies the leaf layout.
  const frame=new THREE.Group();
  frame.position.set(axis,.054,-1.330);frame.rotation.y=frameAngle;frame.scale.setScalar(.06);
  root.add(frame);
  const box=staticBoxes(mesh,frame);
  const solid=(polygon:number[][],rear:number,front:number,color:string)=>{
    const shape=new THREE.Shape(polygon.map(([x,y])=>new THREE.Vector2(x,y)));
    return mesh(new THREE.ExtrudeGeometry(shape,{depth:front-rear,bevelEnabled:false}),color,0,0,rear,frame);
  };
  const arc=(radius:number,spring:number)=>Array.from({length:25},(_,i)=>{
    const a=i*Math.PI/24;return [radius*Math.cos(a),spring+radius*Math.sin(a)];
  });
  const plaster='#d4cfc1',trim='#e2ddcc',metal='#555956';
  const outer=arc(4.27,3.53),inner=arc(4.01,3.31);
  const gable=[[-9.60,0],[-9.60,11.12],[-6.24,11.12],[-.77,12.70],[-.77,12.86],
    [.77,12.86],[.77,12.70],[6.24,11.12],[9.60,11.12],[9.60,0]];
  solid([...gable,[4.27,0],...outer,[-4.27,0]],-3.03,0,plaster);
  solid([[-9.60,10.76],[-6.24,10.76],[0,12.54],[6.24,10.76],[9.60,10.76],
    [9.60,11.12],[6.24,11.12],[.77,12.7],[.77,12.86],[-.77,12.86],[-.77,12.7],[-6.24,11.12],[-9.60,11.12]],0,.27,trim);
  // Leave the broad stucco triangles out of the spill to avoid streaks up to the roof.
  const archStart=frame.children.length;
  const trimArc=arc(5.02,3.53);
  solid([[4.27,0],...outer,[-4.27,0],[-5.02,0],...trimArc.reverse(),[5.02,0]],0,.16,trim);
  solid([[-.39,7.99],[.39,7.99],[.51,9.01],[-.51,9.01]],.16,.37,trim);

  // Continuous splayed reveal from the stone mouth to the recessed glazing.
  const mouth=[[4.27,0],...outer,[-4.27,0]],inset=[[4.01,0],...inner,[-4.01,0]];
  const reveal:number[]=[];
  for(let i=1;i<mouth.length;i++){
    const a=[...mouth[i-1],0],b=[...mouth[i],0],c=[...inset[i],-1.32],d=[...inset[i-1],-1.32];
    reveal.push(...a,...b,...c,...a,...c,...d);
  }
  const surface=new THREE.BufferGeometry();
  surface.setAttribute('position',new THREE.Float32BufferAttribute(reveal,3));
  surface.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(reveal.length/3*2),2));
  surface.computeVertexNormals();mesh(surface,'#9b998c',0,0,0,frame);

  const head=2.77,railTop=3.19,pairWidth=2.08,bank=3*pairWidth;
  frame.add(fanlight(inner,railTop));
  for(let x=-3;x<=3;x++){
    const top=3.31+Math.sqrt(4.01**2-(Math.abs(x)+.014)**2)-.017;
    box(.028,top-railTop,.05,x,(top+railTop)/2,-1.295,'#4b4648');
  }
  const barHeight=5.16;
  box(2*Math.sqrt(4.01**2-(barHeight+.018-3.31)**2)-.045,.036,.042,0,barHeight,-1.286,'#4b4648');
  box(8.02,railTop-head,.12,0,(railTop+head)/2,-1.25,metal);

  // The dark glass has a reflected lower field and lighter marks on the
  // outside. Close this shallow optical pocket inside the existing shell.
  // Its depth is interpreted. There is no accessible lobby or new floor.
  const kick=.29,lintel=head-.10;
  box(bank,lintel-kick,.04,0,(lintel+kick)/2,-2.42,'#30454a');
  box(bank,.66,.04,0,kick+.33,-2.06,'#526661');
  box(bank,.055,.04,0,1.02,-1.95,'#72817b');
  for(const y of [kick-.025,lintel+.025])box(bank-.10,.05,1.12,0,y,-1.87,'#484f4b');
  for(const side of [-1,1])box(.05,head,1.12,side*(bank/2-.025),head/2,-1.87,'#414f4e');
  box(bank,kick,.08,0,kick/2,-1.275,metal);
  box(bank,head-lintel,.08,0,(head+lintel)/2,-1.275,metal);
  for(let i=1;i<6;i++){
    const x=(i-3)*pairWidth/2;
    box(i%2?.12:.16,lintel-kick,.08,x,(kick+lintel)/2,-1.275,metal);
  }
  for(let i=0;i<6;i++){
    const cx=(i-2.5)*pairWidth/2,sign=i%2?-1:1;
    // Paired long bronze pulls at the meeting stiles, a sliver of sky
    // along the glass edge and short strokes for the dated vinyl notices.
    box(.034,2.38,.10,cx+sign*.47,1.46,-1.19,'#827869');
    box(.038,lintel-kick,.012,cx-.420,(kick+lintel)/2,-1.256,'#718887');
    const y=i%2?1.19:1.81;
    box(.35,.032,.012,cx-.10,y,-1.256,'#bbc5b6');
    box(.24,.026,.012,cx-.155,y-.062,-1.256,'#96aba2');
  }
  for(const sign of [-1,1]){
    box(.89,head,.04,sign*3.565,head/2,-1.34,'#415c59');
    box(.15,head,.085,sign*3.145,head/2,-1.27,metal);
    box(.075,head,.085,sign*3.96,head/2,-1.27,metal);
    box(.73,.29,.08,sign*3.57,.145,-1.27,metal);
    mesh(new THREE.RingGeometry(.227,.26,24),'#a2c3b2',sign*3.57,1.31,-1.294,frame);
    box(.36,10.48,.24,sign*6.24,5.24,.08,trim);
  }
  for(const part of frame.children.slice(archStart))part.userData.uplight=streetSpill;
  text('PIER 15',.68,0,9.66,.035,frame);
  mesh(new THREE.CylinderGeometry(.051,.083,7.55,8),'#a5a59a',0,16.635,-2.22,frame);

  // The inset sill meets the existing paved walk at its measured back edge.
  const south=axis-halfWidth,north=axis+halfWidth;
  const seam=(x:number)=>-1.46744277+.0133597*(x-44.5);
  const rear=(x:number)=>-1.330+.025*(x-axis)+.085;
  const points=[[south,seam(south)],[north,seam(north)],[north,rear(north)],[south,rear(south)]];
  const paving=new THREE.Shape(points.map(([x,z])=>new THREE.Vector2(x,-z)));
  const apron=new THREE.ExtrudeGeometry(paving,{depth:.094,bevelEnabled:false});
  apron.rotateX(-Math.PI/2);mesh(apron,'#aba99c',0,-.040,0,root);
}
