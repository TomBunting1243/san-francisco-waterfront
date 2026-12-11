import * as THREE from 'three';
import {FacadePanels,type FacadePoint} from './facade-panels.ts';

// Centers, slopes and eave spans fitted to USGS B23. The 2013 and 2015
// waterfront views locate these opaque green caps over the projecting bays.
// They are distinct from the open metal frame at the northern street corner.
const rows=[
  [[-87.23878,-37.86136,8.03,8.07,17.64,19.99],[-87.10138,-36.98848,7.54,7.48,17.69,20.14]],
  [[-86.66700,-34.13907,8.08,7.84,17.63,20.03],[-86.53153,-33.26566,7.59,7.53,17.65,20.15],
   [-86.40059,-32.39627,8.04,7.74,17.60,20.09]],
  [[-84.96045,-31.33406,7.73,7.68,17.60,20.14],[-83.88973,-31.49266,7.65,7.60,17.62,20.14]],
];
const ink={wall:'#dacbc4',sash:'#506869',glass:'#758c92',frame:'#98a69a',
  roof:'#788c82',rail:'#abaea6'};

export function createMarinaPodiumBays(material:THREE.MeshStandardMaterial){
  const panels=new FacadePanels();
  // Tie the neighboring flat roof to its existing model deck. The measured
  // vertical differences survive without changing the area's ground datum.
  const level=(survey:number)=>.800+(survey-16.29)*.06;
  for(const [wing,row] of rows.entries()){
    const alongX=wing===2?Math.sqrt(1-.148**2):.148;
    const alongZ=wing===2?-.148:Math.sqrt(1-.148**2);
    for(const [i,[x,z,depth,width,eaveZ,peakZ]] of row.entries()){
      const p=(along:number,out:number,y:number):FacadePoint=>[
        x+.06*(along*alongX-out*alongZ),y,z+.06*(along*alongZ+out*alongX)];
      const eave=level(eaveZ),peak=level(peakZ),w=width/2,d=depth/2;
      const corners=[[-w,d],[w,d],[w,-d],[-w,-d]];
      for(let j=0;j<4;j++){
        const a=corners[j],b=corners[(j+1)%4];
        panels.triangle(p(a[0],a[1],eave),p(b[0],b[1],eave),p(0,0,peak),ink.roof);
        // Raised standing seams catch the light on the photographed caps.
        // End each run on the hip, leaving the surveyed apex untouched.
        if(j===0)for(let k=-5;k<=5;k++){
          const x=k*w/6,f=Math.max(.045,Math.abs(k)/6);
          const y=peak-f*(peak-eave);
          panels.quad(p(x-.026,d,eave+.001),p(x+.026,d,eave+.001),
            p(x+.026,d*f,y+.001),p(x-.026,d*f,y+.001),ink.frame);
        }
        panels.quad(p(a[0],a[1],.798),p(b[0],b[1],.798),
          p(b[0],b[1],eave),p(a[0],a[1],eave),ink.wall);
      }
      panels.quad(p(-w,-d,.798),p(w,-d,.798),p(w,d,.798),p(-w,d,.798),ink.wall);
      // Three occupied floors over the arcade. A chamfered window bay
      // turns into the flanking balcony; masonry carries the eaves above.
      const face=[[-w+.22,d-1.54],[-w+1.33,d-.28],[w-1.33,d-.28],[w-.22,d-1.54]];
      for(let j=1;j<face.length;j++){
        const [a,v]=face[j-1],[b,t]=face[j];
        const quad=(lo:number,hi:number,h:number,k:number,color:string,offset=0)=>{
          const at=(q:number,y:number)=>p(a+(b-a)*q,v+(t-v)*q+offset,y);
          panels.quad(at(lo,h),at(hi,h),at(hi,k),at(lo,k),color);
        };
        quad(0,1,.235,eave,ink.wall);
        for(let floor=0;floor<3;floor++){
          const base=.237+floor*.184;
          quad(.10,.90,base+.027,base+.161,ink.sash,.015);
          quad(.11,.89,base+.031,base+.157,ink.glass,.025);
          quad(.488,.512,base+.031,base+.157,ink.sash,.038);
          quad(.11,.89,base+.109,base+.113,ink.sash,.038);
        }
      }
      // Building 4 has full-depth balconies and occupied rooms in the
      // street arcade mesh. Only Building 3 needs the original short runs.
      if(wing!==0||i===row.length-1)continue;
      const next=row[i+1],span=((next[0]-x)*alongX+(next[1]-z)*alongZ)/.06;
      const from=w-.22,to=span-next[3]/2+.22;
      for(let floor=0;floor<3;floor++){
        const h=.235+floor*.184,edge=d-1.54,back=edge-1.70;
        panels.quad(p(from,edge,h),p(to,edge,h),p(to,back,h),p(from,back,h),ink.wall);
        panels.quad(p(from,edge,h-.010),p(to,edge,h-.010),p(to,edge,h),p(from,edge,h),ink.wall);
        for(const rise of [.025,.042,.061])
          panels.quad(p(from,edge,h+rise),p(to,edge,h+rise),p(to,edge,h+rise+.003),p(from,edge,h+rise+.003),ink.rail);
        for(const u of [from,(from+to)/2,to-.04])
          panels.quad(p(u,edge,h),p(u+.04,edge,h),p(u+.04,edge,h+.063),p(u,edge,h+.063),ink.rail);
      }
    }
  }
  addOpenRoofFrame(panels,level);
  const mesh=panels.mesh(material);
  mesh.name='Marina Apartments waterfront roof caps and balconies';
  mesh.castShadow=mesh.receiveShadow=true;
  return mesh;
}


// The 2013 roof photograph and the B23 return profile agree on an open gable
// along the east-west ridge. Its two eaves bridge the corner roof projections.
function addOpenRoofFrame(panels:FacadePanels,level:(metres:number)=>number){
  const start=[-85.57275,-32.02686],end=[-86.22560,-31.13801];
  function point(t:number,side:number,y:number){
    return new THREE.Vector3(start[0]+(end[0]-start[0])*t-.161*side,y,
      start[1]+(end[1]-start[1])*t-.118*side);
  }
  function member(a:THREE.Vector3,b:THREE.Vector3,r:number){
    const axis=b.clone().sub(a).normalize();
    const helper=Math.abs(axis.y)>.9?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0);
    const u=new THREE.Vector3().crossVectors(axis,helper).normalize().multiplyScalar(r);
    const v=new THREE.Vector3().crossVectors(axis,u).normalize().multiplyScalar(r);
    const corner=(q:THREE.Vector3,i:number):FacadePoint=>q.clone()
      .addScaledVector(u,i===0||i===3?-1:1).addScaledVector(v,i<2?-1:1).toArray();
    for(let j=0;j<4;j++){
      const k=(j+1)%4;
      panels.quad(corner(a,j),corner(a,k),corner(b,k),corner(b,j),'#93998c');
    }
  }
  const eave=level(17.67),ridge=level(20.82);
  for(const side of [-1,1])member(point(0,side,eave),point(1,side,eave),.004);
  member(point(0,0,ridge),point(1,0,ridge),.0035);
  for(let i=0;i<=12;i++){
    const t=i/12;
    for(const side of [-1,1])member(point(t,side,eave),point(t,0,ridge),.0027);
  }
  for(const t of [0,.5,.83])for(const side of [-1,1])
    member(point(t,side,.798),point(t,side,eave),.005);
}
