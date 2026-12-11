import * as THREE from 'three';

// SFAC design pp. 4, 7–10. The two registered plate centres define the
// long axis. Positive cross-axis points toward the street and the taller rib.
const cx=75.7579256, cz=-.61326697, axis=Math.atan2(-.08856557,.41298604);
const along=Math.cos(axis), across=Math.sin(axis), scale=.06;
const palette=['#357aa4','#627eb1','#439bb0','#399fb9','#55b4b4'];
const matrix='AAABBCDDDEEAECCCEEDDCDDBBBEEAABBEBBABABBEEDDAABDDBBABAABCAEECAACBEEAACBBBAAA';

export function mareasGeometry(){
  const positions:number[]=[],colors:number[]=[],indices:number[]=[];
  const panelPositions:number[]=[],panelColors:number[]=[],panelIndices:number[]=[];
  const steel=new THREE.Color('#b5c3bf'), resin=palette.map(color=>new THREE.Color(color));
  function point(s:number,t:number,h:number){
    const x=cx+scale*(along*s+across*t),z=cz+scale*(across*s-along*t);
    // Plane through the packed centre, north plate and east walk probe.
    const ground=.145006157+.02244759*(x-cx)+.01648769*(z-cz);
    return new THREE.Vector3(x,ground+scale*h,z);
  }
  function vertex(p:THREE.Vector3,c:THREE.Color){
    const index=positions.length/3;
    positions.push(p.x,p.y,p.z);colors.push(c.r,c.g,c.b);return index;
  }
  function tube(path:THREE.Vector3[],radius:number){
    const start=positions.length/3,sides=6;
    // A transported cross section keeps the thin steel rails connected at bends.
    const normal=new THREE.Vector3(0,0,1);
    for(let i=0;i<path.length;i++){
      const tangent=path[Math.min(path.length-1,i+1)].clone().sub(path[Math.max(0,i-1)]).normalize();
      normal.addScaledVector(tangent,-normal.dot(tangent)).normalize();
      const other=tangent.clone().cross(normal);
      for(let j=0;j<sides;j++){
        const a=j*2*Math.PI/sides;
        vertex(path[i].clone().addScaledVector(normal,scale*radius*Math.cos(a)).addScaledVector(other,scale*radius*Math.sin(a)),steel);
        if(i>0){
          const p=start+(i-1)*sides+j,q=start+(i-1)*sides+(j+1)%sides;
          indices.push(p,q,p+sides,q,q+sides,p+sides);
        }
      }
    }
  }
  // Rows splay toward the crown. Their different radii and height follow
  // the front and side elevations, scaled to the artist's revised dimensions.
  function arch(a:number,row:number,inset=0){
    const radius=3.891756-(1-row)*.29-inset;
    const height=3.91795-(1-row)*.385-inset;
    const rise=Math.sin(a),s=radius*Math.cos(a);
    const p=point(s,row*(.63+.432831*rise),0);
    // Level the crown across the local crossfall while seating each rib on its plate.
    p.y+=rise*(point(0,0,0).y-p.y)+scale*(.029+(height-.029)*rise);
    return p;
  }
  for(const row of [-2/3,0,2/3]){
    tube(Array.from({length:39},(_,i)=>arch(Math.PI*i/38,row,.082)),.044);
    const inner=row<0?-1:row-.32,outer=row>0?1:row+.32;
    for(let i=0;i<76;i++){
      const lo=(i+.17)*Math.PI/76,hi=(i+.83)*Math.PI/76;
      const color=resin[matrix.charCodeAt(i)-65],k=panelPositions.length/3;
      for(const [a,r] of [[lo,inner],[lo,outer],[hi,outer],[hi,inner]]){
        const p=arch(a,r);
        panelPositions.push(p.x,p.y,p.z);panelColors.push(color.r,color.g,color.b);
      }
      panelIndices.push(k,k+1,k+2,k,k+2,k+3);
      const mid=(lo+hi)/2;
      tube([arch(mid,row,.085),arch(mid,row,-.006)],.021);
    }
  }
  for(const angle of [Math.PI/4,Math.PI/2,3*Math.PI/4]){
    tube([arch(angle,-2/3,.082),arch(angle,2/3,.082)],.019);
  }
  for(const end of [-1,1]){
    // The approved 53-7/8 by 16 inch plate follows the oblique line of feet.
    const center=3.891756-.29-.082,slant=Math.atan2(.29,.63),u=Math.sin(slant),v=Math.cos(slant);
    const plate=(l:number,d:number,h:number)=>point(end*(center+l*u+d*v),l*v-d*u,h);
    const cap=vertex(plate(0,0,.029),steel),rim:number[]=[];
    for(const side of [1,-1])for(let i=0;i<=8;i++){
      const a=Math.PI*(i/8-.5);
      const l=side*(.481+.203*Math.cos(a)),d=side*.203*Math.sin(a);
      rim.push(vertex(plate(l,d,.029),steel));vertex(plate(l,d,-.003),steel);
    }
    for(let i=0;i<rim.length;i++){
      const p=rim[i],q=rim[(i+1)%rim.length];
      if(end===1)indices.push(cap,q,p,p,q,q+1,p,q+1,p+1);
      else indices.push(cap,p,q,p,q+1,q,p,p+1,q+1);
    }
    // Low three-sided cane rail, open at the outer end in the design.
    const bay=end===1?[3.187,-.930]:[3.329,-.799];
    const street=end===1?[4.167,.661]:[4.215,.894];
    function rail(f:number,inward:number,h:number){
      return point(end*(bay[0]+(street[0]-bay[0])*f-inward),bay[1]+(street[1]-bay[1])*f,h);
    }
    tube([rail(0,0,0),rail(0,0,.14),rail(0,.04,.18),
      rail(0,.80,.18),rail(.03,.85,.18),rail(.97,.85,.18),
      rail(1,.80,.18),rail(1,.04,.18),rail(1,0,.14),rail(1,0,0)],.0165);
    for(const f of [.15,.85])tube([rail(f,.85,0),rail(f,.85,.18)],.0165);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();g.userData.paintVertices=true;
  const panels=new THREE.BufferGeometry();
  panels.setAttribute('position',new THREE.Float32BufferAttribute(panelPositions,3));
  panels.setAttribute('color',new THREE.Float32BufferAttribute(panelColors,3));
  panels.setIndex(panelIndices);panels.computeVertexNormals();
  const material=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,
    transparent:true,opacity:.78,roughness:.55,depthWrite:false});
  material.forceSinglePass=true;
  const resinMesh=new THREE.Mesh(panels,material);
  resinMesh.name='Mareas · tinted resin';resinMesh.receiveShadow=true;
  return {steel:g,resin:resinMesh};
}
