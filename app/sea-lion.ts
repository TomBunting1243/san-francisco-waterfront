import * as THREE from 'three';
import {waterHeight} from './water-surface.ts';

// California sea lion, adult female proportions. NOAA's side and frontal
// photographs show the small pinnae, low brow and the two pale whisker pads.
// https://www.fisheries.noaa.gov/species/california-sea-lion
// https://www.nps.gov/chis/learn/nature/sea-lion.htm
// https://www.marinemammalcenter.org/animal-care/learn-about-marine-mammals/pinnipeds/california-sea-lion
// The profile, markings and paddle sweep are drawn by eye, not surveyed.
type Section=[x:number,back:number,belly:number,halfWidth:number,tint:string,z?:number];
type Point=[number,number,number];

function paintedShape(){
  const position:number[]=[],color:number[]=[],index:number[]=[];
  function point(x:number,y:number,z:number,c:THREE.Color){
    position.push(x,y,z);color.push(c.r,c.g,c.b);
    return position.length/3-1;
  }
  // Profile stations run from tail to nose. The upper and lower arcs are
  // independent, so the spine can dip as the throat rises out of the bay.
  function loft(rows:Section[],steps:number,openStart=false,openEnd=false){
    const first=position.length/3;
    for(const [j,[x,hi,lo,width,tint,z=0]] of rows.entries()){
      const paint=new THREE.Color(tint),start=position.length/3;
      for(let k=0;k<steps;k++){
        const a=k*Math.PI*2/steps,c=Math.cos(a);
        const wash=paint.clone().multiplyScalar(.89+.21*c+.09*Math.sin(7*x+3*a));
        point(x,(hi+lo+c*(hi-lo))*.5,z+Math.sin(a)*width,wash);
        if(j){
          const i=start+k,n=start+(k+1)%steps;
          index.push(i-steps,n-steps,i,n-steps,n,i);
        }
      }
    }
    const last=first+(rows.length-1)*steps;
    for(let i=1;i<steps-1;i++){
      if(!openStart)index.push(first,first+i+1,first+i);
      if(!openEnd)index.push(last,last+i,last+i+1);
    }
  }
  function spot(x:number,y:number,z:number,rx:number,ry:number,rz:number,tint:string,steps=8){
    loft([-.94,-.53,.25,.91].map(u=>{
      const r=Math.sqrt(1-u*u);
      return [x+rx*u,y+ry*r,y-ry*r,rz*r,tint,z];
    }),steps);
  }
  // Tapered strokes have thickness so they read both in profile and above.
  function stroke(path:Point[],width:number,tint:string){
    const paint=new THREE.Color(tint);
    for(const [i,[x,y,z]] of path.entries()){
      const tangent=new THREE.Vector3(...path[Math.min(path.length-1,i+1)]).sub(new THREE.Vector3(...path[Math.max(0,i-1)])).normalize();
      const side=new THREE.Vector3(tangent.z,0,-tangent.x).normalize();
      const up=new THREE.Vector3().crossVectors(tangent,side);
      const r=width*(1-.87*i/(path.length-1)),start=position.length/3;
      for(let k=0;k<3;k++){
        const a=k*Math.PI*2/3;
        const p=new THREE.Vector3(x,y,z).addScaledVector(side,r*Math.cos(a)).addScaledVector(up,r*Math.sin(a));
        point(p.x,p.y,p.z,paint);
        if(i){
          const j=start+k,n=start+(k+1)%3;
          index.push(j-3,n-3,j,n-3,n,j);
        }
      }
    }
  }
  function finish(){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
    g.setAttribute('color',new THREE.Uint8BufferAttribute(color.map(v=>Math.min(255,Math.round(255*v))),3,true));
    g.setIndex(index);g.computeVertexNormals();
    return g;
  }
  return {loft,spot,stroke,finish};
}

function seaLionShapes(){
  const body=paintedShape(),neck=paintedShape(),head=paintedShape(),nose=paintedShape(),eye=paintedShape();
  const shoulder:Section=[.154,.258,-.049,.17,'#805b42'];
  const cheek:Section=[.423,.449,.184,.128,'#966f4c'];
  body.loft([
    [-.683,.125,.065,.048,'#483c36'],[-.594,.159,.031,.081,'#58483c'],
    [-.47,.208,-.008,.117,'#684c3d'],[-.31,.251,-.058,.158,'#70513e'],
    [-.12,.275,-.089,.182,'#775641'],[.045,.263,-.084,.186,'#80593d'],shoulder,
  ],12,false,true);
  neck.loft([shoulder,[.234,.263,-.005,.151,'#896447'],[.304,.315,.033,.14,'#80593e'],
    [.361,.397,.089,.134,'#896146'],cheek],12,true,true);
  head.loft([cheek,[.483,.462,.253,.128,'#a47f59'],[.54,.441,.286,.112,'#a88360'],
    [.582,.409,.302,.092,'#b99067'],[.633,.417,.317,.073,'#cca67c'],
    [.683,.419,.34,.055,'#dcb58a'],[.695,.412,.359,.028,'#ce9d74']],12,true);
  for(const side of [-1,1]){
    // Splayed, tapered hind paddles trail the haunches beneath the surface.
    body.loft([[-.86,.121,.11,.009,'#3b3534',side*.091],[-.805,.138,.101,.048,'#51443f',side*.068],
      [-.733,.143,.088,.045,'#51423a',side*.044],[-.64,.128,.062,.024,'#65503e',side*.033]],6);
    head.spot(.399,.346,side*.122,.029,.016,.016,'#79513d',6);
    head.spot(.394,.348,side*.135,.017,.01,.006,'#452f2d',5);
    head.spot(.652,.383,side*.049,.047,.031,.033,'#dfbb8d');
    head.stroke([[.699,.36,side*.016],[.662,.348,side*.067],[.612,.342,side*.086],[.573,.351,side*.094]],.0067,'#4e3029');
    for(let i=0;i<4;i++){
      const x=.63+i*.014;
      head.stroke([[x,.382-i*.003,side*.073],[x-.017+i*.009,.355,side*(.108+i*.005)],
        [x-.066+i*.024,.302-i*.008,side*(.146+i*.004)]],.004,i%2?'#efd9b7':'#73523e');
    }
    // A pin of reflected sky on the outer edge of each shared eye.
    eye.spot(.008,.008,side*.014,.005,.005,.003,'#fff0cd',5);
  }
  eye.spot(0,0,0,.025,.022,.017,'#251f23');
  nose.spot(.694,.413,0,.022,.018,.041,'#372932');
  nose.spot(.706,.414,0,.011,.008,.023,'#201d23',6);
  const torso=body.finish(),throat=neck.finish(),skull=head.finish();
  // Share normals across the two profile joins without losing the three
  // separate culling ranges or moving the pigmentation off the skin.
  function join(a:THREE.BufferGeometry,last:number,b:THREE.BufferGeometry){
    const left=a.attributes.normal,right=b.attributes.normal;
    for(let k=0;k<12;k++){
      const n=new THREE.Vector3().fromBufferAttribute(left,last+k).add(new THREE.Vector3().fromBufferAttribute(right,k)).normalize();
      left.setXYZ(last+k,n.x,n.y,n.z);right.setXYZ(k,n.x,n.y,n.z);
    }
  }
  join(torso,6*12,throat);join(throat,4*12,skull);
  return [torso,throat,skull,nose.finish(),eye.finish()];
}

/** Six cullable rigid parts and two mirrored, independently stroked paddles.
 * Keep the group scale, water offset, path and CityWorld stroke timing. */
export function createSeaLion(coat:THREE.MeshStandardMaterial,dark:string){
  const seaLion=new THREE.Group();
  seaLion.position.set(24,waterHeight(24,8,0)-.011,8);
  seaLion.scale.setScalar(.073);seaLion.rotation.y=-.35;
  const shapes=seaLionShapes();
  const paint=coat.clone();paint.color.set(0xffffff);paint.vertexColors=true;
  const rigid=new THREE.BatchedMesh(6,
    shapes.reduce((n,g)=>n+g.attributes.position.count,0),
    shapes.reduce((n,g)=>n+g.index!.count,0),paint);
  rigid.name='Pier 7 sea lion';rigid.sortObjects=false;rigid.receiveShadow=true;
  const ids=shapes.map(g=>rigid.addGeometry(g));
  const m=new THREE.Matrix4();
  for(const id of ids.slice(0,4))rigid.addInstance(id);
  for(const side of [-1,1]){
    const id=rigid.addInstance(ids[4]);
    rigid.setMatrixAt(id,m.makeTranslation(.54,.4,side*.098));
  }
  for(const g of shapes)g.dispose();
  seaLion.add(rigid);
  const fin=paintedShape();
  fin.loft([[-.383,-.018,-.026,.008,'#3f3b39'],[-.34,.002,-.03,.045,'#504440'],
    [-.249,.021,-.022,.078,'#56473e'],[-.143,.04,-.019,.067,'#634b40'],
    [-.064,.048,-.032,.064,'#77533e'],[.027,.032,-.045,.038,'#77573f']],8);
  const flipperGeometry=fin.finish(),paddlePaint=paint.clone();
  paddlePaint.color.lerp(new THREE.Color(dark),.12);
  const sealFlippers=[-1,1].map(side=>{
    const flipper=new THREE.Mesh(flipperGeometry,paddlePaint);
    flipper.position.set(.124,.157,side*.122);flipper.rotation.y=side*.79;
    flipper.receiveShadow=true;seaLion.add(flipper);return flipper;
  });
  return {seaLion,sealFlippers};
}
