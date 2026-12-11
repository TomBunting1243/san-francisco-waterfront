import * as THREE from 'three';

// Suiren2022, May 28 2022, Commons 119094007 (white fly, return and
// table drape), 119094008 (scissor frame, collars and foot weights).
// https://commons.wikimedia.org/wiki/File:Farmers_Market_at_the_Ferry_Building_20220528_-_1.jpg
// https://commons.wikimedia.org/wiki/File:Farmers_Market_at_the_Ferry_Building_20220528_-_4.jpg
// Interpret the fabric and hardware inside the existing pitch envelope.
// Measures below are model units, not surveyed vendor dimensions.
const V=THREE.Vector3;
type Point=THREE.Vector3;

// Broad faces with small variations in value. The stands share the geometry
// and take their individual canvas/tablecloth wash from the instance color.
function panels(){
  const xyz:number[]=[],rgb:number[]=[],ink=new THREE.Color();
  function triangle(a:Point,b:Point,c:Point,color:string){
    ink.set(color);
    for(const p of [a,b,c]){
      xyz.push(p.x,p.y,p.z);
      rgb.push(ink.r,ink.g,ink.b);
    }
  }
  function quad(a:Point,b:Point,c:Point,d:Point,color:string){
    triangle(a,b,c,color);triangle(a,c,d,color);
  }
  function finish(){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    g.computeVertexNormals();
    return g;
  }
  return {triangle,quad,finish};
}

export function marketFly(){
  const {triangle,quad,finish}=panels();
  const width=.19*1.45,depth=.19,rise=.054;
  const peak=new V(0,rise,0);
  const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z])=>new V(x*width/2,0,z*depth/2));
  // Open underneath. There is no solid floor across the base of the fly.
  // Each seam runs from a taut corner to the crown. The middle of each
  // panel falls away from this line and bows between the corner clips.
  for(const [i,a] of corners.entries()){
    const b=corners[(i+1)%4],wide=i%2===0;
    const count=wide?10:8;
    function section(j:number){
      const t=j/count,bow=Math.sin(Math.PI*t);
      const ripple=bow*Math.sin(t*Math.PI*5+i*.9);
      const edge=a.clone().lerp(b,t);
      const eave=edge.clone().setY(-.0016*bow+.00055*ripple);
      const mid=edge.clone().multiplyScalar(.51).setY(.0225-.0037*bow+.00065*ripple);
      const fold=edge.clone().multiplyScalar(1-.009*bow+.008*ripple).setY(-.0062-.0017*bow);
      const hem=edge.clone().multiplyScalar(1-.003*bow-.009*ripple).setY(-.013-.0012*bow+.00085*ripple);
      return {eave,mid,fold,hem,binding:hem.clone().setY(hem.y+.0011)};
    }
    let p=section(0);
    for(let j=1;j<=count;j++){
      const q=section(j),seam=j===1||j===count;
      triangle(p.mid,peak,q.mid,seam?'#f5f4ee':'#fffefa');
      quad(p.eave,p.mid,q.mid,q.eave,seam?'#f4f4ef':'#fdfcf6');
      quad(p.eave,q.eave,q.fold,p.fold,'#faf9f5');
      quad(p.fold,q.fold,q.binding,p.binding,'#f0f1ec');
      quad(p.binding,q.binding,q.hem,p.hem,'#d4d7d2');
      p=q;
    }
  }

  // Square-section folding rails, with separate inner and outer leaves.
  // A short hub carries the crown above the four diagonal rafters.
  function rail(from:Point,to:Point,size:number,color:string,tip?:Point){
    const axis=to.clone().sub(from).normalize();
    const across=new V().crossVectors(axis,Math.abs(axis.y)>.99?new V(1,0,0):new V(0,1,0)).normalize();
    const normal=new V().crossVectors(axis,across);
    const ring=(p:Point)=>[[1,1],[-1,1],[-1,-1],[1,-1]].map(([a,b])=>
      p.clone().addScaledVector(across,a*size/2).addScaledVector(normal,b*size/2));
    const start=ring(from),end=ring(to);
    for(let j=0;j<4;j++){
      const k=(j+1)%4;
      quad(start[j],start[k],end[k],end[j],color);
    }
    quad(start[3],start[2],start[1],start[0],color);
    if(tip)for(let j=0;j<4;j++)triangle(end[j],end[(j+1)%4],tip,color);
    else quad(end[0],end[1],end[2],end[3],color);
  }
  const hub=new V(0,.034,0);
  rail(hub.clone().setY(.031),peak.clone().setY(.052),.0036,'#969b93',peak);
  for(const [i,corner] of corners.entries()){
    const a=corner.clone().multiplyScalar(.94),b=corners[(i+1)%4].clone().multiplyScalar(.94);
    // Seat the tapered cap on the corner seam without poking through it.
    const seat=a.clone().setY(.0225*(1-.94)/(1-.51));
    rail(a.clone().setY(-.017),a.clone().setY(.001),.005,'#858b82',seat);
    rail(a.clone().setY(-.001),hub,.0022,'#c4c6bd');
    const bays=i%2===0?3:2;
    for(let k=0;k<bays;k++){
      const left=a.clone().lerp(b,k/bays),right=a.clone().lerp(b,(k+1)/bays);
      // Seat the scissor joints behind the bound edge. The hollow
      // underside stays clear of the close walker's eye and near plane.
      const high=-.0016,low=-.0092;
      rail(left.clone().setY(low),right.clone().setY(high),.00165,'#b9bbb2');
      rail(left.clone().multiplyScalar(.988).setY(high),
        right.clone().multiplyScalar(.988).setY(low),.00165,'#a4aba3');
      if(k>0)for(const y of [high,low])
        rail(left.clone().multiplyScalar(.974).setY(y),left.clone().multiplyScalar(1.013).setY(y),.0026,'#888f88');
    }
  }
  // Match the original canopy's center and scale so its four post axes,
  // peak, unfolding and coarse footprint follow the same site transform.
  return finish().translate(0,-rise/2,0).scale(1/width,1/rise,1/depth);
}

export function marketDrape(){
  const {quad,finish}=panels();
  // Keep the top flat beneath all three crates. Folds deepen below the
  // counter edge, gathering at the two returns and lifting at the corners.
  const front=[-.50,-.474,-.458,-.419,-.35,-.26,-.20,-.11,.04,.14,.22,.32,.388,.43,.452,.48,.50];
  const path=[[-.5,.5],[-.5,.2],[-.5,.02],[-.5,-.35],...front.map(x=>[x,-.5]),
    [.5,-.28],[.5,-.07],[.5,.33],[.5,.5]];
  const top=(x:number,z:number)=>new V(x,0,z);
  quad(top(-.5,-.5),top(-.5,.5),top(.5,.5),top(.5,-.5),'#ffffff');
  // Turn the back edge down to the tabletop and tuck the overhang
  // underneath. The wood already closes the center of the underside.
  const bottom=(x:number,z:number)=>new V(x,-.002/.048,z);
  quad(top(.5,.5),top(-.5,.5),bottom(-.5,.5),bottom(.5,.5),'#ecece7');
  for(const side of [-1,1]){
    const z=side*.5,edge=side*.0235/.056;
    quad(bottom(-.5,z),bottom(.5,z),bottom(.5,edge),bottom(-.5,edge),'#dedfdc');
  }
  const folds=path.map(([x,z],i)=>{
    const corner=Math.abs(x)===.5&&z===-.5;
    const wave=Math.sin(i*2.52+.67),lift=corner ? .13 : .051+.029*Math.sin(i*1.93);
    const drop=(t:number)=>{
      const p=new V(x,-t*(1-lift),z);
      if(z===-.5)p.z-=t*(.026+.042*wave);
      if(Math.abs(x)===.5)p.x+=Math.sign(x)*t*(.010+.009*wave);
      return p;
    };
    return [drop(0),drop(.13),drop(.94),drop(1)];
  });
  for(let i=1;i<folds.length;i++){
    const a=folds[i-1],b=folds[i];
    quad(a[0],b[0],b[1],a[1],'#f8f7f3');
    quad(a[1],b[1],b[2],a[2],i%3===1?'#f1f0ec':'#fbfbf9');
    quad(a[2],b[2],b[3],a[3],'#dedfdc');
  }
  return finish();
}
