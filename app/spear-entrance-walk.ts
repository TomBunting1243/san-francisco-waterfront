import * as THREE from 'three';
import {setPackedNormals} from './packed-normals.ts';
import {spearEntranceTrees} from './spear-entrance-trees.ts';

type P=number[];
type Plan=P[][];
type Factory=(g:THREE.BufferGeometry,color:string,x:number,y:number,z:number)=>THREE.Mesh;
const scale=.06,grade=.045,baseX=-31.699,baseZ=-10.995;
const length=Math.hypot(5.219,-.774),tx=5.219/length,tz=-.774/length;
const along=([x,z]:P)=>((x-baseX)*tx+(z-baseZ)*tz)/scale;
const across=([x,z]:P)=>((x-baseX)*tz-(z-baseZ)*tx)/scale;
const streetPoint=(x:number,z:number,s:number,d:number)=>[x+scale*(s*tx+d*tz),z+scale*(s*tz-d*tx)];
const first=along([-29.587,-11.256]),last=along([-26.58,-11.998]);
const sites=spearEntranceTrees.map(t=>{
  const ash=t.feet===4,sides=ash?24:4,iron=t.feet*.3048/2,radius=ash?iron+.14:iron*Math.SQRT2;
  const ring=Array.from({length:sides},(_,i)=>{
    const angle=(i+(ash?0:.5))*Math.PI*2/sides;
    return streetPoint(t.x,t.z,radius*Math.cos(angle),radius*Math.sin(angle));
  });
  return {...t,ash,iron,radius,ring};
});

function limit(ring:P[],station:number,after:boolean){
  const result:P[]=[];
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],da=along(a)-station,db=along(b)-station;
    if(after?da>=0:da<=0)result.push(a);
    if(da*db<0){const f=da/(da-db);result.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]);}
  }
  return result;
}

// The lobby deck owns the pale inlay behind the surveyed back of walk. The
// dark field here occupies sidewalk 234 only between the Spear building ends.
export function addSpearEntranceWalk(index:number,plan:Plan,mesh:Factory,plain:(p:Plan)=>void){
  const ring=plan[0],ash=index===234;
  if(ash?!ring.some(([x,z])=>x===baseX&&z===baseZ):index!==229||!ring.some(([x,z])=>x===-28.118&&z===-13.016))return false;
  const row=sites.filter(s=>s.ash===ash);
  const p:number[]=[],colors:number[]=[],uv:number[]=[],indices:number[]=[];
  const pigment=new THREE.Color();
  function face(points:P[],heights:number[],coords:P[],tint:string){
    const start=p.length/3;pigment.set(tint);
    for(let i=0;i<points.length;i++){
      const [x,z]=points[i];p.push(x,heights[i],z);colors.push(pigment.r,pigment.g,pigment.b);uv.push(...coords[i]);
    }
    for(let j=1;j+1<points.length;j++)indices.push(start,start+j,start+j+1);
  }
  if(ash){
    const south=limit(ring,first,false),north=limit(ring,last,true),field=limit(limit(ring,first,true),last,false);
    const atSite=(t:typeof row[number])=>along([t.x,t.z]);
    plain([south,...row.filter(t=>atSite(t)<first).map(t=>t.ring)]);
    plain([north,...row.filter(t=>atSite(t)>last).map(t=>t.ring)]);
    const holes=row.filter(t=>atSite(t)>=first&&atSite(t)<=last).map(t=>t.ring);
    const loops=[field,...holes].map(r=>r.map(([x,z])=>new THREE.Vector2(x,-z)));
    const faces=THREE.ShapeUtils.triangulateShape(loops[0],loops.slice(1)),points=loops.flat();
    for(const tri of faces){
      const polygon=tri.map(i=>[points[i].x,-points[i].y]);
      face(polygon,[grade,grade,grade],polygon.map(q=>[8192+along(q),across(q)]),'#797b79');
    }
  }else plain([...plan,...row.map(t=>t.ring)]);

  for(const site of row){
    const {x,z,iron,ring,ash,dbh}=site;
    if(!ash){
      // No photograph resolves ironwork in the opposite row. The inventory
      // identifies rectangular three-foot curbside cutouts on this sidewalk.
      const inside=ring.map(q=>[x+(q[0]-x)*.94,z+(q[1]-z)*.94]);
      for(let i=0;i<ring.length;i++){
        const j=(i+1)%ring.length;
        face([ring[i],ring[j],inside[j],inside[i]],[grade,grade,.0438,.0438],Array(4).fill([12288,0]),'#776d5c');
      }
      face(inside,inside.map(()=>.0438),inside.map(()=>[12288,0]),'#625948');continue;
    }
    // Rubio frame 02 resolves a circular cast grate, slotted in sectors, a
    // small open soil throat and a jointed paver collar. The 4 ft inventory
    // dimension fixes the grate diameter. Collar and clearances are fitted.
    const throat=dbh*.0254/2+.065;
    const circle=(r:number,i:number)=>streetPoint(x,z,r*Math.cos(i*Math.PI/12),r*Math.sin(i*Math.PI/12));
    for(let i=0;i<24;i++){
      const j=(i+1)%24,a=circle(iron,i),b=circle(iron,j),c=circle(throat,i),d=circle(throat,j);
      face([ring[i],ring[j],b,a],[grade,grade,grade,grade],[[10240,0],[10241,0],[10241,1],[10240,1]],'#858581');
      const sector=Math.floor(i/6)*Math.PI/2+Math.PI/4;
      const slot=(q:P)=>[11264+((q[0]-x)*Math.cos(sector)+(q[1]-z)*Math.sin(sector))/(scale*.018),0];
      const metal=[a,b,d,c];
      face(metal,metal.map(()=>grade),metal.map(slot),'#393c39');
      face([c,d,d,c],[grade,grade,.0435,.0435],Array(4).fill([12288,0]),'#3f413c');
      face([c,d,[x,z]],[.0435,.0435,.0435],Array(3).fill([12288,0]),'#544d40');
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setAttribute('walkPanel',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);setPackedNormals(g);
  g.userData.paintVertices=true;
  mesh(g,'#ffffff',0,0,0).name=ash?'201 Spear brick sidewalk and iron tree grates':'Spear opposite tree beds';
  return true;
}
