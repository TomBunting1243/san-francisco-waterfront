import * as THREE from 'three';
import type {HarborModel} from './harbor-architecture.ts';
import {harborDatum} from './water-surface.ts';

// OSM 124659443. Metres from the centre of the first (pier-edge) segment.
// +X is right in the operator's entrance photo, +Z toward the Embarcadero.
// The B23 eave and ground bands overlap in plan. Keep the wall behind the
// drip line and the menu boards entirely on the existing Pier 30 deck.
const scale=.06, floor=.068, deck=(harborDatum.pierDeck-floor)/scale;
const cream='#eadcbb',paper='#f3e9d5',red='#9c302b',oxblood='#73282b',ink='#293c40';
const wall=1.35, eave=2.41;
type Point=number[];

export function redsJavaHouse(plan:Point[],m:HarborModel){
  const [a,b]=plan,dx=a[0]-b[0],dz=a[1]-b[1],width=Math.hypot(dx,dz);
  const frame=m.facade({x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,w:width,nx:-dz/width,nz:dx/width});
  frame.scale.setScalar(scale);
  frame.position.y=floor;
  frame.updateMatrixWorld(true);
  const p=plan.slice(0,-1).map(([x,z])=>{
    const v=frame.worldToLocal(new THREE.Vector3(x,floor,z));
    return [v.x,-v.z];
  });
  const box=(w:number,h:number,d:number,x:number,y:number,z:number,color:string,parent=frame)=>
    m.box(w,h,d,x,y,z,color,parent);
  // Painted letters need only an outward face, including on the return.
  function lettering(text:string,h:number,x:number,y:number,z:number,color:string,parent:THREE.Group,w:number){
    const shapes=m.font.generateShapes(text,1);
    // Thicken the paint on the large fascia. Each stroke edge moves out,
    // each counter moves in. Keep the smaller hand lettering light.
    if(h>.5)for(const shape of shapes){
      const xs=shape.getPoints(4).map(p=>p.x);
      const center=(Math.min(...xs)+Math.max(...xs))/2;
      for(const ring of [shape,...shape.holes]){
        const points=ring.getPoints(4);
        if(points[0].equals(points.at(-1)!))points.pop();
        const sign=THREE.ShapeUtils.isClockWise(points)===(ring===shape)?1:-1;
        const edges=points.map((p,i)=>{
          const v=points[(i+1)%points.length].clone().sub(p).normalize();
          return new THREE.Vector2(-v.y,v.x).multiplyScalar(sign);
        });
        const expanded=points.map((p,i)=>{
          const normal=edges[i],last=edges[(i+edges.length-1)%edges.length];
          p.addScaledVector(normal.clone().add(last),.042/Math.max(.62,1+normal.dot(last)));
          p.x=center+(p.x-center)*.917;
          return p;
        });
        ring.curves=[];
        ring.setFromPoints(expanded);
        ring.closePath();
      }
    }
    const g=new THREE.ShapeGeometry(shapes,3);
    if(text==="Red's")g.applyMatrix4(new THREE.Matrix4().makeShear(0,0,.27,0,0,0));
    g.computeBoundingBox();
    const {min,max}=g.boundingBox!;
    g.translate(-(max.x+min.x)/2,-min.y,0);
    const letters=m.mesh(g,color,x,y,z,parent);
    letters.scale.set(w/(max.x-min.x),h/(max.y-min.y),1);
    letters.name=text;
    return letters;
  }
  function cut(i:number,j:number,t:number){
    return [THREE.MathUtils.lerp(p[i][0],p[j][0],(t-p[i][1])/(p[j][1]-p[i][1])),t];
  }
  const outline=(t:number)=>[cut(0,9,t),cut(1,2,t),...p.slice(2)];
  function slab(ring:Point[],low:number,high:number,color:string){
    const shape=new THREE.Shape(ring.map(([x,t])=>new THREE.Vector2(x,t)));
    const g=new THREE.ExtrudeGeometry(shape,{depth:high-low,bevelEnabled:false});
    g.rotateX(-Math.PI/2);
    return m.mesh(g,color,0,low,0,frame);
  }
  const shell=outline(wall);
  slab(shell,deck,0,'#948673').name="Red's deck sill";
  slab(outline(3.4),0,eave,cream);

  // Close the two side returns alongside the display recess. The attached
  // counter is a shallow stage with a dark backing, outside the Walk mask.
  for(const [i,j] of [[1,2],[0,9]]){
    const [x]=shell[i],[end]=cut(i,j,3.4),inset=i===1?.14:-.14;
    slab([[x,wall],[end,3.4],[end+inset,3.4],[x+inset,wall]],0,eave,cream);
  }
  box(6.95,2.4,.06,.061,1.2,-3.36,ink).name="Red's counter back";
  box(6.88,.012,1.965,0,.006,-2.34,'#645b51');
  for(const side of [-1,1]){
    const x=side*2.16;
    box(2.46,.81,.47,x,.405,-2.47,'#895442');
    box(2.51,.092,.63,x,.856,-2.47,'#ca9663');
    box(2.45,.05,.042,x,.78,-2.231,'#a06849');
  }
  for(const x of [-2.34,1.68]){
    box(1.12,.48,.044,x,1.73,-3.304,'#516163');
    for(let i=0;i<4;i++)box(.83-i*.07,.02,.025,x-.04,1.87-i*.09,-3.276,'#e5d0a0');
  }
  // A strip of reflected daylight within the dark reveal, behind the leaf.
  box(.91,.48,.026,-.74,1.56,-3.307,'#759294');
  box(.043,.48,.041,-.68,1.56,-3.284,ink);
  box(.92,.058,.062,-.74,1.335,-3.273,'#88785d');
  for(const x of [-2.54,-2.42,1.63,1.76,2.46]){
    const color=x===-2.54||x===1.76?'#c05035':'#e6b451';
    box(.082,.19,.08,x,.997,-2.31,color);
    box(.04,.054,.05,x,1.119,-2.31,paper);
  }
  for(const x of [-1.93,2.18]){
    box(.017,.64,.017,x,2.09,-2.69,ink);
    m.mesh(new THREE.ConeGeometry(.17,.14,10),'#c17c47',x,1.78,-2.69,frame);
    m.mesh(new THREE.SphereGeometry(.078,8,5),'#ffe1a0',x,1.7,-2.69,frame);
  }
  // Photo proportions, not surveyed joinery. Cut both single-light windows
  // and the door out of the wall, including the visible window returns.
  const right=shell[0][0],left=shell[1][0];
  function panel(lo:number,hi:number,bottom:number,top:number){
    box(hi-lo,top-bottom,.18,(hi+lo)/2,(bottom+top)/2,-wall-.09,cream);
    for(let y=.165;y<top;y+=.165)if(y>bottom+.008)
      box(hi-lo,.012,.014,(hi+lo)/2,y,-wall,'#c9b897');
  }
  panel(left,-2.99,0,eave);panel(-1.28,-.82,0,eave);
  panel(.82,1.18,0,eave);panel(3.02,right,0,eave);
  panel(-.82,.82,2.23,eave);
  for(const [l,r] of [[-2.99,-1.28],[1.18,3.02]]){
    const x=(l+r)/2,w=r-l;
    panel(l,r,0,.88);panel(l,r,2.12,eave);
    for(const u of [l,r])box(.143,1.43,.247,u,1.50,-wall-.035,red);
    box(w,.14,.247,x,2.12,-wall-.035,red);
    box(w+.26,.097,.32,x,.876,-wall+.003,oxblood);
    box(w+.19,.048,.318,x,.948,-wall+.003,red);
    box(w,.05,.045,x,.982,-wall-.08,'#557072');
    box(w,.074,.034,x,2.023,-wall-.062,'#7a9694');
    box(.042,1.05,.029,l+.092,1.51,-wall-.062,'#a6bbc0');
    if(l>0)lettering('OPEN',.143,x+.26,1.788,-wall-.09,'#98b9b2',frame,.61);
    // Handbills against the lower glass, with clear sight above the counter.
    for(let i=0;i<3;i++){
      const u=x+(i-1)*.32,h=[.28,.22,.36][i];
      box(.284,h,.025,u,1+h/2,-wall-.082,['#b6c4af','#ca8f51','#75959c'][i]);
      box(.22,.042,.012,u,.95+h,-wall-.063,paper);
    }
  }
  for(const x of [-.82,.82])box(.122,2.29,.24,x,1.145,-wall-.035,paper);
  box(1.53,.116,.24,0,2.23,-wall-.035,paper);
  box(1.56,-deck,.21,0,deck/2,-wall+.105,'#afa390');
  // A glazed leaf swung back against the right jamb, as in the gallery.
  const leaf=new THREE.Group();
  frame.add(leaf);leaf.position.set(.82,.018,-wall+.09);leaf.rotation.y=-.51;
  for(const x of [0,.74])box(.077,2.12,.062,x,1.06,0,paper,leaf);
  box(.666,.94,.06,.37,.47,0,cream,leaf);
  box(.25,.38,.025,.172,1.22,.012,'#f0dfbb',leaf);
  for(const y of [.94,2.07])box(.72,.088,.066,.37,y,0,paper,leaf);
  box(.043,.218,.079,.702,1.03,.067,'#766447',leaf);

  // The two freestanding boards are supported by their own feet. They must
  // not become a floor or spill out onto the unregistered public approach.
  function menu(x:number,t:number,h:number,paint:string){
    const w=.63,angle=.208,d=.042;
    const length=(h-d*Math.sin(angle))/Math.cos(angle);
    for(const side of [-1,1]){
      const board=new THREE.Group();
      frame.add(board);
      board.position.set(x,deck+h/2,-t+side*length*Math.sin(angle)/2);
      board.rotation.x=-side*angle;
      box(w,length,d,0,0,0,paint,board).name="Red's menu foot";
      if(side<0)continue;
      box(.53,.19,.014,0,length/2-.146,.026,paint===ink?'#793f39':paper,board);
      lettering("Red's",.126,0,length/2-.204,.037,paint===ink?paper:red,board,.46);
      for(let i=0;i<6;i++)box(i%2?.36:.46,.025,.012,0,.18-i*.096,.024,paper,board);
    }
  }
  menu(-1.37,.71,1.29,'#cb8633');menu(1.12,.48,1.07,ink);

  // Board returns, sill courses and side windows follow each mapped bend.
  for(let i=1;i<shell.length;i++){
    const [x,t]=shell[i],[xx,tt]=shell[(i+1)%shell.length];
    const length=Math.hypot(xx-x,tt-t),face=new THREE.Group();
    frame.add(face);
    face.position.set((x+xx)/2,0,-(t+tt)/2);
    face.rotation.y=Math.atan2(t-tt,x-xx);
    for(let k=1;k<=13;k++)box(length,.014,.016,0,k*.165,0,'#c7b89c',face);
    const count=Math.floor(length/2.24);
    for(let j=0;j<count;j++){
      const u=length*((j+.5)/count-.5);
      box(1.75,1.31,.07,u,1.47,.033,red,face);
      box(1.53,1.1,.04,u,1.47,.082,'#41626a',face);
      box(.06,1.10,.048,u,1.47,.112,'#d9c6a8',face);
      box(1.84,.07,.19,u,.84,.078,oxblood,face);
    }
    if(i===5){
      // Retain the scene's bay-facing identifier as an interpretation.
      box(length-.19,.57,.09,0,2.78,0,paper,face);
      lettering("Red's JAVA HOUSE",.375,0,2.59,.046,red,face,length-.43).name="RED'S JAVA HOUSE";
    }
  }

  // 2023 USGS B23, stored Z relative to the 3.84 m entrance neighborhood.
  // A low front eave, shallow raised middle and narrower rear extension.
  // Triangulate between matching sections so the plane turns with the walls.
  const roof:number[][]=[];
  function section(l:Point,r:Point,low:number,crown:number,high:number){
    roof.push([l[0]-.11,low-3.84,-l[1],(l[0]+r[0])/2,crown-3.84,-(l[1]+r[1])/2,r[0]+.11,high-3.84,-r[1]]);
  }
  section(cut(1,2,.74),cut(0,9,.74),6.32,6.37,6.36);
  section(shell[1],shell[0],6.77,6.88,6.85);
  section(p[2],cut(0,9,p[2][1]),6.77,7.03,6.89);
  section(cut(2,3,p[9][1]),p[9],6.68,6.97,6.89);
  section(p[3],p[8],6.71,7.12,6.92);
  section(p[4],p[7],6.70,7.10,6.98);
  section(p[5],p[6],6.56,6.95,6.61);
  const pitch=new THREE.BufferGeometry();
  pitch.setAttribute('position',new THREE.Float32BufferAttribute(roof.flat(),3));
  const indices:number[]=[];
  for(let j=0;j<roof.length-1;j++)for(const k of [3*j,3*j+1])indices.push(k,k+1,k+3,k+1,k+4,k+3);
  pitch.setIndex(indices);pitch.computeVertexNormals();
  m.mesh(pitch,'#887d71',0,0,0,frame).name="Red's low roof";
  // Join the eaves down to the soffit along the entire roof perimeter.
  const rim:number[]=[];
  for(let j=0;j<roof.length;j++)rim.push(j*3);
  rim.push(roof.length*3-2);
  for(let j=roof.length-1;j>=0;j--)rim.push(j*3+2);
  rim.push(1);
  const border:number[]=[],points=roof.flat();
  slab(rim.map(i=>[points[i*3],-points[i*3+2]]),eave,eave+.035,'#9a8a74');
  for(const [i,index] of rim.entries()){
    const a=points.slice(index*3,index*3+3),other=rim[(i+1)%rim.length];
    const b=points.slice(other*3,other*3+3);
    const c=[a[0],eave,a[2]],d=[b[0],eave,b[2]];
    border.push(...a,...b,...c,...b,...d,...c);
  }
  const strip=new THREE.BufferGeometry();
  strip.setAttribute('position',new THREE.Float32BufferAttribute(border,3));
  strip.computeVertexNormals();
  m.mesh(strip,'#8b7564',0,0,0,frame);
  box(7.49,.102,.67,.04,eave-.003,-1.066,'#c8bca8');
  box(7.51,.17,.099,.04,eave+.042,-.736,paper);
  box(7.52,.041,.114,.04,eave+.139,-.736,ink);
  // Three isolated high clusters. Their actual equipment types are unknown.
  for(const [x,t,w,d,z] of [[-.19,4.55,1.84,2.42,7.95],[1.29,10.97,1.02,.96,8.35],[-1.27,13.36,1.09,1.48,8.19]]){
    const h=z-3.84;
    box(w+.21,.74,d+.22,x,3.07,-t,'#887567');
    box(w,h-3.4,d,x,(h+3.4)/2,-t,'#9c9a89');
    box(w+.12,.095,d+.12,x,h-.0475,-t,'#b8b6a4');
    for(let j=0;j<3;j++)box(w*.84,.043,.03,x,h-.18-j*.081,-t+d/2,'#656762');
  }
  // A slim white roof board standing on the fascia with a painted return.
  box(7.10,.79,.12,0,3.163,-1.166,paper).name="Red's roof board";
  for(const x of [-3.32,-1.2,1.2,3.32])box(.065,.41,.07,x,2.617,-1.105,ink);
  lettering("Red's",.544,-2.469,2.888,-1.096,red,frame,1.69);
  lettering('JAVA HOUSE',.548,.95,2.888,-1.096,red,frame,4.68).name="RED'S JAVA HOUSE";
  const side=new THREE.Group();frame.add(side);
  side.position.set(3.55,3.163,-1.996);side.rotation.y=Math.PI/2;
  box(1.58,.79,.095,0,0,-.048,paper,side);
  lettering("Red's",.42,0,-.207,.002,red,side,1.26);

  // Keep the original patio footprint and four picnic sets. Bring their
  // seating, railing and parasols down to human scale alongside the new roof.
  const patio=new THREE.Group();
  patio.position.set((plan[5][0]+plan[6][0])/2-.57,.067,(plan[5][1]+plan[6][1])/2-.12);
  patio.scale.setScalar(scale);patio.rotation.y=-.59;m.root.add(patio);
  const w=.79/scale,d=.78/scale,thickness=(.067-harborDatum.pierDeck)/scale;
  box(w,thickness,d,0,-thickness/2,0,'#afa998',patio);
  for(const x of [-6.36,6.36]){
    // Stop the inside rail where the rear extension opens onto the patio.
    const start=x>0?-2.06:-6.18;
    box(.062,.066,6.24-start,x,1.015,(start+6.24)/2,ink,patio);
    for(let i=start;i<=6.19;i+=2.06)box(.058,1,.058,x,.5,i,ink,patio);
  }
  box(12.75,.066,.062,0,1.015,6.21,ink,patio);
  for(let i=-2;i<=2;i++)box(.058,1,.058,i*2.12,.5,6.21,ink,patio);
  for(const x of [-3.11,3.11])for(const z of [-2.81,2.81]){
    box(2.19,.086,.83,x,.744,z,'#ae5844',patio);
    for(const s of [-1,1]){
      box(.119,.722,.59,x+s*.79,.361,z,'#875f47',patio);
      box(.122,.116,1.92,x+s*.79,.362,z,'#825d48',patio);
      box(2.19,.074,.32,x,.448,z+s*.84,'#b05e48',patio);
    }
    if(z>0){
      box(.048,2.52,.048,x,1.26,z,'#665844',patio);
      m.mesh(new THREE.ConeGeometry(1.48,.53,10),'#c06650',x,2.51,z,patio);
    }
  }
}
