import * as THREE from 'three';

type Point=[number,number,number];
type XY=[number,number];

// Suiren2022's May 2022 Ferry Building market views 1 and 4. Three tall
// sashes, recessed spandrels and six divisions of crossed fanlight metalwork.
// Local +Z faces Market Street. Keep all finishes in the opaque hall bake.
export function westOfficeWindow(pitch:number,r:number,top:number,end:-1|0|1){
  const positions:number[]=[],colors:number[]=[],indices:number[]=[],paint=new THREE.Color();
  const half=pitch/2;
  function face(points:Point[],tint:string,shade=1){
    const first=positions.length/3;
    paint.set(tint);
    for(const [i,p] of points.entries()){
      positions.push(...p);
      const value=i>=2?shade:1;
      colors.push(paint.r*value,paint.g*value,paint.b*value);
    }
    for(let i=2;i<points.length;i++)indices.push(first,first+i-1,first+i);
  }
  function panel(l:number,b:number,h:number,t:number,z:number,tint:string,shade=1){
    face([[l,b,z],[h,b,z],[h,t,z],[l,t,z]],tint,shade);
  }
  // Open-backed trim. A warm edge over a cooler underside keeps the
  // projecting ledges and the sheltered streak under each rail legible.
  function ledge(l:number,h:number,b:number,t:number,back:number,z:number,tint:string){
    panel(l,b,h,t,z,tint);
    face([[l,t,z],[h,t,z],[h,t,back],[l,t,back]],'#dedaca');
    face([[l,b,back],[h,b,back],[h,b,z],[l,b,z]],'#8f9084');
    // Adjacent pieces meet at the pier center. Cap only exposed ends.
    if(l!==-half||end===-1)face([[l,b,back],[l,b,z],[l,t,z],[l,t,back]],'#abae9f');
    if(h!==half||end===1)face([[h,b,z],[h,b,back],[h,t,back],[h,t,z]],'#b9b9aa');
  }

  const spring=top-r,sill=.431,glass=-.038,inner=r-.011;
  const rail=spring-inner/3,band=rail-.061,meeting=sill+(band-sill)*.65;
  // The masonry uses ExtrudeGeometry's 10 curve segments per quadrant.
  // Carry those very same 20 chords down both jambs through each rebate.
  const arc=Array.from({length:21},(_,i)=>[Math.cos(i*Math.PI/20),Math.sin(i*Math.PI/20)]);
  function contour(radius:number,z:number):Point[]{
    return [[radius,sill,z],...arc.map(([c,s]):Point=>[radius*c,spring+radius*s,z]),[-radius,sill,z]];
  }
  const pier=.002;
  let outer=contour(r+.016,pier);
  // The arch dies back into the wall above the two projecting imposts.
  for(let j=2;j<outer.length-2;j++)outer[j][2]=0;
  function moulding(rad:number,z:number,tint:string,course=false){
    const inside=contour(rad,z);
    for(let j=1;j<inside.length;j++){
      const stone=course&&j>1&&j<inside.length-1;
      // Faint differences between the short stones, without drawn black joints.
      const finish=stone&&j%4===1?'#c9c4b6':stone&&j%4===3?'#d6d1c0':tint;
      face([outer[j-1],outer[j],inside[j],inside[j-1]],finish);
    }
    outer=inside;
  }
  moulding(r+.014,.006,'#b0ae9f');
  moulding(r+.001,.006,'#d1cbbc',true);
  moulding(r-.004,-.002,'#e0daca');
  moulding(r-.004,-.018,'#b0ad9d');
  moulding(inner,-.023,'#c6c2b3');
  moulding(inner,glass,'#868979');

  // Narrow joints in the outer jamb course, and a subdued wash below
  // the projecting impost, as seen between the market tents in view 4.
  for(const sign of [-1,1]){
    const l=sign<0?-half:r+.016,h=sign<0?-r-.016:half;
    if(sign===end){
      const edge=sign*half;
      face([[edge,sill,sign<0?0:pier],[edge,sill,sign<0?pier:0],
        [edge,spring-.013,sign<0?pier:0],[edge,spring-.013,sign<0?0:pier]],'#bcb8aa');
    }
    const height=(spring-.013-sill)/8;
    for(let i=0;i<8;i++){
      const y=sill+i*height;
      panel(l,y,h,y+.001,pier,'#ada99a');
      panel(l,y+.001,h,y+height,pier,i%3===0?'#cdc8ba':'#c9c5b8',i===7?.83:1);
    }
  }

  // Continuous sill and drip over the lower arcade. The impost wraps the
  // intervening pier at the spring, rather than running through the light.
  ledge(-half,half,.400,.414,-.062,.016,'#b7b3a6');
  ledge(-half,half,.414,sill,-.062,.026,'#d6d1bf');
  for(const sign of [-1,1]){
    const l=sign<0?-half:r-.002,h=sign<0?-r+.002:half;
    ledge(l,h,spring-.013,spring-.004,0,.011,'#b8b5a5');
    ledge(l,h,spring-.004,spring+.004,0,.017,'#e1dbca');
  }

  const step=inner/3;
  for(let i=0;i<3;i++){
    const l=(2*i-3)*step,h=(2*i-1)*step;
    panel(l,sill,h,meeting,glass,['#42575c','#4e6368','#3e5358'][i],1.18);
    panel(l,meeting,h,band,glass,['#6c8081','#748482','#67797a'][i]);
    panel(l,band,h,rail,glass,'#c2bfb0',.79);
  }
  ledge(-inner,inner,meeting-.002,meeting+.002,glass,-.032,'#858f89');
  ledge(-inner,inner,band-.005,band+.004,glass,-.027,'#aaa99a');
  ledge(-inner,inner,rail-.005,rail+.004,glass,-.019,'#d0cbb9');
  for(const x of [-step,step]){
    ledge(x-.005,x+.005,sill,rail-.005,glass,-.021,'#c3c2b2');
    ledge(x-.002,x+.002,sill,rail-.005,-.021,-.019,'#dad6c5');
    for(const y of [band,rail-.010]){
      ledge(x-.007,x+.007,y-.004,y+.004,-.027,-.016,'#d4d0bc');
    }
  }

  // Clip the full strip widths, including the sloping ends of the crosses,
  // to the convex glass polygon. No bars emerge through the stepped arch.
  const head:XY[]=[[inner,rail],...arc.map(([c,s]):XY=>[inner*c,spring+inner*s]),[-inner,rail]];
  face(head.map(([x,y])=>[x,y,glass]),'#465c60');
  function strip(nx:number,ny:number,offset:number,width:number,z:number,tint:string){
    let polygon=head;
    for(const side of [1,-1]){
      const clipped:XY[]=[];
      const distance=([x,y]:XY)=>width/2+side*(nx*x+ny*(y-rail)-offset);
      let p=polygon[polygon.length-1],a=distance(p);
      for(const q of polygon){
        const b=distance(q);
        if((a<0)!==(b<0)){
          const f=a/(a-b);
          clipped.push([p[0]+f*(q[0]-p[0]),p[1]+f*(q[1]-p[1])]);
        }
        if(b>=0)clipped.push(q);
        p=q;a=b;
      }
      if(clipped.length<3)return;
      polygon=clipped;
    }
    face(polygon.map(([x,y])=>[x,y,z]),tint);
  }
  for(const sign of [-1,1]){
    for(let i=-2;i<=5;i++)strip(sign,1,i*step,.003,glass+.005+sign*.0007,'#87948d');
  }
  for(let i=-2;i<=2;i++)strip(1,0,i*step,.0038,-.029,'#b2b6a8');
  for(let i=1;i<=3;i++)strip(0,1,i*step,.0036,-.027,'#a5ac9f');

  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
