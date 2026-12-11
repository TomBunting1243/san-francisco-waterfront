import * as THREE from 'three';

// Axis from both pairs of tower legs in USGS CA_SanFrancisco_1_B23.
// Longitudinal dimensions follow the District's 1937 plan and elevation.
// A nautical mark used previously lay about 43 m west of the south pier.
export const gateSurvey={
  south:[-122.477877,37.814014], north:[-122.479210,37.825485],
  mainMetres:1280,sideMetres:343,topMetres:227,deckMetres:75,
} as const;

type Section=[station:number,east:number,height:number];
type V=THREE.Vector3;

export function distantGoldenGate(project:(lon:number,lat:number)=>[number,number],surface:number,material:THREE.Material){
  const [sx,sz]=project(...gateSurvey.south),[nx,nz]=project(...gateSurvey.north);
  const root=new THREE.Group();
  root.name='Golden Gate at the strait';root.position.set(sx,surface,sz);
  root.rotation.y=Math.atan2(nx-sx,nz-sz);root.scale.setScalar(.06);

  // One opaque draw. Emit the four flat sides of each cable segment directly,
  // without internal end caps or a temporary BoxGeometry for every member.
  const positions:number[]=[],normals:number[]=[],colors:number[]=[],indices:number[]=[];
  const steel=new THREE.Color('#ac7969'),concrete=new THREE.Color('#b3aea0');
  const stone=new THREE.Color('#928e80'),brick=new THREE.Color('#966e5a');
  const point=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
  const normal=new THREE.Vector3(),edge=new THREE.Vector3();
  function face(vertices:V[],tint:THREE.Color){
    const [a,b,c]=vertices;
    const i=positions.length/3;
    normal.subVectors(b,a).cross(edge.subVectors(c,a)).normalize();
    for(const p of vertices){
      positions.push(p.x,p.y,p.z);
      normals.push(Math.round(127*normal.x),Math.round(127*normal.y),Math.round(127*normal.z));
      colors.push(Math.round(255*tint.r),Math.round(255*tint.g),Math.round(255*tint.b));
    }
    indices.push(i,i+1,i+2);
    if(vertices.length===4)indices.push(i,i+2,i+3);
  }
  function join(a:V[],b:V[],tint:THREE.Color,cap=false){
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      face([a[i],a[j],b[j],b[i]],tint);
    }
    if(cap){
      face([a[3],a[2],a[1],a[0]],tint);
      face(b,tint);
    }
  }
  function beam(a:V,b:V,w:number,d=w,tint=steel,cap=false){
    const axis=b.clone().sub(a).normalize();
    const v=axis.clone().cross(Math.abs(axis.x)>.9?point(0,1,0):point(1,0,0)).normalize();
    const u=v.clone().cross(axis).multiplyScalar(w/2);
    v.multiplyScalar(d/2);
    const ring=(p:V)=>[p.clone().sub(u).sub(v),p.clone().add(u).sub(v),p.clone().add(u).add(v),p.clone().sub(u).add(v)];
    join(ring(a),ring(b),tint,cap);
  }
  function post(z:number,east:number,lo:number,hi:number,w:number,d:number,tint:THREE.Color){
    beam(point(-east,lo,z),point(-east,hi,z),w,d,tint,true);
  }
  const {mainMetres:main,sideMetres:side,topMetres:top}=gateSurvey;
  for(const z of [0,main]){
    post(z,0,-3,13.4,41,20,concrete);
    for(const flank of [-1,1]){
      const heights=[13.3,72,130,177,top],widths=[10,9,7.8,6.6];
      const spread=(y:number)=>flank*(15.5-y*.015);
      for(let i=0;i<4;i++){
        beam(point(spread(heights[i]),heights[i],z),point(spread(heights[i+1]),heights[i+1],z),widths[i],16-i*1.15,steel,true);
      }
    }
    for(const [h,w] of [[72,9],[115,7],[153,6],[190,5],[217,5]]){
      beam(point(-13,h,z),point(13,h,z),w,12);
    }
  }
  // Southern pier fender. Its long axis runs across the bridge.
  for(let i=0;i<12;i++){
    const rim=(j:number,y:number)=>point(45.7*Math.cos(j*Math.PI/6),y,23.6*Math.sin(j*Math.PI/6));
    face([rim(i,-2),rim(i,4.6),rim(i+1,4.6),rim(i+1,-2)],stone);
    face([point(0,4.6,0),rim(i+1,4.6),rim(i,4.6)],stone);
  }

  // Class 17 deck returns, in metres. Stations run north from the south
  // tower. The approaches turn in opposite directions at the two shores.
  const approach:Section[]=[
    [-665,51,57],[-640,41,57.7],[-600,24,58.9],[-560,11,60.2],[-500,1,62.3],[-455,0,63.3],
  ];
  const marin:Section[]=[
    [1660,0,65.9],[1720,0,66.8],[1795,0,68.2],[1864,0,69.7],
    [1930,-12,71],[1980,-26,72.1],[2040,-45,73.6],
  ];
  const road=(z:number)=>81.7-6.7*(2*z/main-1)**2;
  const deck:Section[]=[...approach,[-side,0,66.6],[-180,0,70.9]];
  for(let i=0;i<=10;i++)deck.push([main*i/10,0,road(main*i/10)]);
  deck.push([main+180,0,70.9],[main+side,0,66.8],...marin);
  function section([z,east,h]:Section){
    const d=z<=-600||z>=1980?5:8;
    return [point(-east-13.5,h-d,z),point(-east+13.5,h-d,z),point(-east+13.5,h,z),point(-east-13.5,h,z)];
  }
  const rings=deck.map(section);
  for(let i=1;i<rings.length;i++)join(rings[i-1],rings[i],steel);

  // The coarse relief is low under both abutments. Keep the returns buried
  // in it and leave the surrounding hills unchanged.
  post(-661,49,31,56.9,31,11,stone);
  post(2036,-44,32,73.3,31,12,stone);
  post(-507,0,-3,28,36,110,stone);
  post(1670,0,5,63,33,102,concrete);
  for(const [z,e,h] of [...approach.slice(1,-1),...marin.slice(2,-1)]){
    for(const flank of [-1,1])post(z,e+flank*9,z<0?14:7,h-3,4,6,steel);
  }
  for(const [z,h] of [[-455,63.3],[-side,66.6],[main+side,66.8],[1720,66.8]]){
    for(const flank of [-1,1])post(z,flank*14,z<0?-3:4,h+9,8,13,concrete);
    beam(point(-15,h-8,z),point(15,h-8,z),8,12,concrete);
  }
  // Two outer ribs describe the 320 ft arch above the brick Fort Point mass.
  // Retain the open gap between the fort roof and the crown of the arch.
  post(-396,29,-3,5,96,111,stone);
  post(-396,32,4.8,20.4,62,67,brick);
  for(const flank of [-1,1]){
    const rib=(t:number)=>point(flank*11,10+4*39*t*(1-t),-448+97.5*t);
    for(let i=0;i<10;i++){
      const p=rib(i/10);
      beam(p,rib((i+1)/10),4,5);
      if(i&&i%2===0)beam(p,point(p.x,58,p.z),2.5);
    }
  }

  // The side cables terminate just above the tie-down pylons. At midspan
  // the main cable passes only a few metres above the crowned roadway.
  for(const x of [-13.5,13.5])for(const [from,to,left,right,sag] of [
    [-side,0,70,top,10],[0,main,top,top,142.8],[main,main+side,top,70,10],
  ]){
    const n=from===0?40:12;
    const cable=(t:number)=>point(x,left+(right-left)*t-4*sag*t*(1-t),from+(to-from)*t);
    for(let i=1;i<=n;i++){
      const end=cable(i/n);beam(cable((i-1)/n),end,1.1);
      if(i<n&&i%2===0)beam(point(x,road(end.z)-.4,end.z),end,.53);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('normal',new THREE.Int8BufferAttribute(normals,3,true));
  geometry.setAttribute('color',new THREE.Uint8BufferAttribute(colors,3,true));
  geometry.setIndex(indices);
  const steelwork=new THREE.Mesh(geometry,material);
  steelwork.name='Golden Gate suspension silhouette';
  root.add(steelwork);
  return root;
}
