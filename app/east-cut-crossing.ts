import * as THREE from 'three';
import {FacadePanels,type FacadePoint} from './facade-panels.ts';
import {eastCutPerimeterPanels} from './east-cut-edge.ts';
import {waterfrontPalm} from './waterfront-trees.ts';
import {howardBealePlate} from './howard-beale-through.ts';

type SD=[number,number];
type SitePoint=[number,number,number];
export const eastCutNetName='The Crossing · woven sports nets';
export function eastCutPoint(s:number,d:number,h=0):FacadePoint{
  const [x,z]=howardBealePlate(970+7*s,319+7*d);
  return [x,.045+.06*h,z];
}
const surface=.045;
export function eastCutPlayingPoint(l:number,b:number,h=0):FacadePoint{
  return eastCutPoint(12.2+l,55.36+b,surface+h);
}
// The 2025 SF 8 cm site plate has x=84+7s, y=84+7d. These coordinates
// follow visible painted lines and roof edges. The superseded 2021 proposal
// placed its sports in different parts of the parcel. June 2026 East Cut
// photographs 139/178 establish the fabric, frames, boards and court finishes.
const plate=(x:number,y:number):SD=>[(x-84)/7,(y-84)/7];
const courts:SD[]=[[12.2,55.36],plate(169,531),plate(173,593),plate(165.5,649),plate(161.5,707)];
// Long axes parallel to the streets, with small variations in court width
// and length visible in the aerial. Field axes on that plate run toward Folsom.
const fields=[[595,257.5,101,158],[578.5,501.5,115,159]];
// Centerline ends and width of each independently visible run; north apron
// roof tips project above the sidewalk while stems stand inside the site.
const roofs=[
  [231,84,359,84,35],[400,84,524,84,35],[96,242,96,370,36],
  [267,260,355,260,36],[413,249,499,265,36],[260,293,252,378,35],
  [523,275,496,359,37],[388,380,372,438,40],[668,248,668,378,35],
  [96,430,96,562,36],[271,448,251,533,36],[493,438,471,522,35],
  [668,449,668,580,35],[264,594,241,683,36],[493,575,485,661,36],
  [668,620,668,751,35],[266,693,352,706,35],[398,696,483,706,35],
];
// One filtered material serves playing nets, chain link and ball netting.
// The close view resolves each strand. At a distance the coverage tends to
// the average fiber area instead of retaining a flickering subpixel grid.
const practicals=roofs.flatMap(([x0,y0,x1,y1])=>{
  const a=plate(x0,y0),b=plate(x1,y1),n=Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/6.4);
  return Array.from({length:n},(_,i):SD=>[a[0]+(b[0]-a[0])*(i+.46)/n,a[1]+(b[1]-a[1])*(i+.46)/n]);
});
function meshMaterial(){
  const m=new THREE.MeshStandardMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,roughness:1});
  m.forceSinglePass=true;
  m.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec2 fiber; varying vec2 widthFrac; varying vec2 weave;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nweave=uv; widthFrac=fiber;');
    shader.fragmentShader='varying vec2 widthFrac; varying vec2 weave;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 fw=max(fwidth(weave),vec2(.001));
      vec2 strand=mix(1.-smoothstep(widthFrac*.5-.5*fw,widthFrac*.5+.5*fw,abs(fract(weave+.5)-.5)),widthFrac,smoothstep(.35,1.,fw));
      diffuseColor=weave.x< -900.?vec4(.39,.53,.53,.12):vec4(.035,.049,.047,1.-(1.-strand.x)*(1.-strand.y));`);
  };
  m.customProgramCacheKey=()=>'east-cut-sports-weave-1';return m;
}

export function addEastCutCrossing(root:THREE.Group){
  const f=new FacadePanels(),net=new FacadePanels(),lights=new FacadePanels(),uv:number[]=[],grid:number[]=[],gauges:number[]=[];
  const metal='#9da5a1',post='#536362',paint='#e4e4d5';
  const quad=(a:SitePoint,b:SitePoint,c:SitePoint,d:SitePoint,color:string)=>
    f.quad(eastCutPoint(...a),eastCutPoint(...b),eastCutPoint(...c),eastCutPoint(...d),color);
  function illuminated(a:SitePoint,b:SitePoint,c:SitePoint,d:SitePoint,color:string,gain=1){
    lights.quad(eastCutPoint(...a),eastCutPoint(...b),eastCutPoint(...c),eastCutPoint(...d),color);
    for(const [s,z,h] of [a,b,c,d]){
      let power=0;
      for(const [x,y] of practicals){
        const squared=(s-x)**2+(z-y)**2;
        if(squared<100)power+=.16*(1-squared/100)**2/(1+squared/(h>3?2.5:8));
      }
      grid.push(Math.min(.28,power)*gain,.30,-12,.22);
    }
  }
  function slab(l:number,t:number,r:number,b:number,h:number,color:string){
    illuminated([l,t,h],[l,b,h],[r,b,h],[r,t,h],color);
  }
  function top(points:SD[],h:number,color:string){
    const vs=points.map(p=>new THREE.Vector2(...p));
    for(const [a,b,c] of THREE.ShapeUtils.triangulateShape(vs,[]))
      f.triangle(eastCutPoint(...points[c],h),eastCutPoint(...points[b],h),eastCutPoint(...points[a],h),color);
  }
  function beam(a:SitePoint,b:SitePoint,width:number,depth:number,color:string,sides=4){
    const start=new THREE.Vector3(...eastCutPoint(...a)),end=new THREE.Vector3(...eastCutPoint(...b));
    const axis=end.clone().sub(start).normalize(),across=new THREE.Vector3().crossVectors(axis,
      Math.abs(axis.y)>.95?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0)).normalize();
    const normal=new THREE.Vector3().crossVectors(axis,across);
    function ring(p:THREE.Vector3){
      return Array.from({length:sides},(_,i)=>{
        const angle=(i+.5)*Math.PI*2/sides,radius=.03/Math.cos(Math.PI/sides);
        return p.clone().addScaledVector(across,radius*width*Math.cos(angle))
          .addScaledVector(normal,radius*depth*Math.sin(angle)).toArray() as FacadePoint;
      });
    }
    const lo=ring(start),hi=ring(end);
    for(let i=0;i<sides;i++){const j=(i+1)%sides;f.quad(lo[i],lo[j],hi[j],hi[i],color);}
    for(let i=1;i<sides-1;i++)f.triangle(hi[0],hi[i],hi[i+1],color);
  }
  function screen(a:SD,b:SD,lo:number,hi:number,endHi=hi,spacing=.11,diamond=false,verticalSpacing=spacing,wire=spacing*.048){
    net.quad(eastCutPoint(...a,lo),eastCutPoint(...b,lo),eastCutPoint(...b,endHi),eastCutPoint(...a,hi),'#ffffff');
    const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    for(const [x,y] of [[0,lo],[length,lo],[length,endHi],[0,hi]]){
      uv.push((diamond?x+y:x)/spacing,(diamond?y-x:y)/verticalSpacing);gauges.push(wire/spacing,wire/verticalSpacing);
    }
  }
  for(const {a,b,bottom,top} of eastCutPerimeterPanels)screen(a,b,bottom,top,top,.0508,false,.1524,.004);
  // The site has colored paving and exposed former terminal concrete, not
  // a raised grass block. The Folsom-side work area is outside this floor.
  const apron:SD[]=[[0,6],[1.2,3.2],[4.8,.2],[82.7,.3],[81.5,96.5],[10,96.5],[2,98],[-.35,99],[-.35,11]];
  // Partition a single wearing surface at its outline bends and between
  // light centers, so illumination follows the physical paving.
  const rows=[...new Set([...apron.map(v=>v[1]),...Array.from({length:24},(_,i)=>(i+1)*4)])].sort((a,b)=>a-b);
  for(let i=1;i<rows.length;i++){
    const lo=rows[i-1],hi=rows[i],mid=(lo+hi)/2;
    const edges=apron.flatMap((a,j)=>{
      const b=apron[(j+1)%apron.length];
      if((a[1]>mid)===(b[1]>mid))return [];
      const at=(d:number)=>a[0]+(d-a[1])*(b[0]-a[0])/(b[1]-a[1]);
      return [[at(lo),at(hi)]];
    }).sort((a,b)=>a[0]+a[1]-b[0]-b[1]);
    if(edges.length!==2)continue;
    const at=(ix:number,k:number):SitePoint=>[THREE.MathUtils.lerp(edges[0][ix],edges[1][ix],k/24),ix?hi:lo,0];
    for(let k=0;k<24;k++)illuminated(at(0,k),at(1,k),at(1,k+1),at(0,k+1),'#bab3a0');
  }
  // Court surround, following the receding, offset western boundary.
  top([plate(119,439),plate(228,439),plate(227,747),plate(95,747)],.028,'#718080');
  for(const [s,d] of courts){
    const l=s-6.705,r=s+6.705,t=d-3.05,b=d+3.05,half=.025;
    for(const [a,z,color] of [[l,s-2.134,'#637682'],[s-2.134,s+2.134,'#779798'],[s+2.134,r,'#637682']] as const)
      slab(a,t,z,b,surface,color);
    const h=surface+.002;
    for(const x of [l,s-2.134,s+2.134,r])slab(x-half,t,x+half,b,h,paint);
    for(const y of [t,b])slab(l+half,y-half,r-half,y+half,h+.0002,paint);
    for(const [a,z] of [[l+half,s-2.134-half],[s+2.134+half,r-half]])slab(a,d-half,z,d+half,h,paint);
    const netH=(b:number)=>surface+.864+.050*(b/3.35)**2;
    for(const b of [-3.35,3.35])beam([s,d+b,surface],[s,d+b,surface+.935],.060,.060,post);
    for(let i=0;i<4;i++){
      const a=-3.35+i*6.7/4,b=a+6.7/4;
      screen([s,d+a],[s,d+b],surface+.06,netH(a),netH(b),.046);
      beam([s,d+a,netH(a)-.018],[s,d+b,netH(b)-.018],.024,.038,paint);
    }
  }
  function enclosure(poly:SD[],lo:number,hi:number,solid:boolean){
    for(const [i,a] of poly.entries()){
      const b=poly[(i+1)%poly.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.ceil(len/3.8);
      for(let j=0;j<n;j++){
        const lerp=(t:number):SD=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
        const p=lerp(j/n),q=lerp((j+1)/n);
        beam([...p,surface],[...p,hi+.04],solid?.065:.048,solid?.065:.048,post);
        if(solid){
          const tone=['#dde1d9','#bbd1cd','#dde0d6','#b8c9d5'][(i+j)%4];
          // Board faces enclose a 7 cm rail. The outside is plain; the
          // colored abstract panels face play, as in photograph 178.
          const dx=(b[1]-a[1])/len*.065,dy=(a[0]-b[0])/len*.065;
          quad([...p,lo],[...p,surface],[...q,surface],[...q,lo],tone);
          quad([q[0]+dx,q[1]+dy,lo],[q[0]+dx,q[1]+dy,surface],[p[0]+dx,p[1]+dy,surface],[p[0]+dx,p[1]+dy,lo],'#ced1c7');
          quad([...p,lo],[...q,lo],[q[0]+dx,q[1]+dy,lo],[p[0]+dx,p[1]+dy,lo],'#778483');
        }
      }
      screen(a,b,lo,hi,hi,solid?.14:.082,!solid);
      beam([...a,hi],[...b,hi],.031,.032,post);
    }
  }
  enclosure([plate(119,438),plate(230,438),plate(227,749),plate(94,749)],.035,1.20,false);
  for(const [x,y,w,len] of fields){
    const [s,d]=plate(x,y),t=d-len/14,b=d+len/14,l=s-w/14,r=s+w/14,h=surface+.002;
    for(let i=0;i<8;i++)slab(l,t+i*(b-t)/8,r,t+(i+1)*(b-t)/8,surface,i%2?'#648651':'#688b55');
    for(const along of [l+.12,r-.12])slab(along-.035,t+.10,along+.035,b-.10,h,paint);
    for(const cross of [t+.12,d,b-.12])slab(l+.15,cross-.035,r-.15,cross+.035,h,paint);
    for(const [cy,dir] of [[t+.12,1],[b-.12,-1]]){
      for(let i=0;i<16;i++){
        const arc=(k:number,r:number):SitePoint=>[s+Math.cos(Math.PI*k/16)*r,cy+dir*Math.sin(Math.PI*k/16)*r,h];
        const verts=[arc(i,3.8),arc(i+1,3.8),arc(i+1,3.73),arc(i,3.73)];
        if(dir===1)verts.reverse();
        quad(verts[0],verts[1],verts[2],verts[3],paint);
      }
      const near=cy+dir*.34,back=cy+dir*.03;
      for(const side of [s-1.45,s+1.45])beam([side,near,surface],[side,near,surface+1.25],.065,.065,paint);
      beam([s-1.45,near,surface+1.25],[s+1.45,near,surface+1.25],.065,.065,paint);
      screen([s-1.45,back],[s+1.45,back],surface,surface+1.18,surface+1.18,.10);
    }
    enclosure([[l,t],[r,t],[r,b],[l,b]],surface+1.067,surface+3.2004,true);
  }
  // Original tensile islands: a dipped cable between raised end arms on
  // each bay, with a curved transverse section. The 2023 USGS Howard row
  // returns rise from about 4.2 m at its street edge to 5.2 m at the lip.
  // The June operator photos show pale skin, tubular Y supports and small
  // down-facing lamps underneath; colors and exact stem stations are fits.
  for(const [x0,y0,x1,y1,width] of roofs){
    const a=plate(x0,y0),b=plate(x1,y1),len=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const dx=(b[0]-a[0])/len,dy=(b[1]-a[1])/len,half=width/14;
    const toward=(a[0]<3&&dy>0)||(a[0]>60&&dy<0)?-1:1;
    const pt=(l:number,w:number,h:number):SitePoint=>[a[0]+dx*l-dy*w,a[1]+dy*l+dx*w,h];
    const count=Math.round(len/6.4),step=len/count;
    const ceiling=(v:number,t:number)=>4.84+.50*v*toward-.17*v*v-.15*Math.sin(Math.PI*t)*(1+.35*v*toward);
    for(let i=0;i<=count;i++){
      const station=i*step,base=Math.max(.22,Math.min(len-.22,station));
      // Keep the perimeter posts just inside the original curb-side canopy.
      const stem=pt(base,0,0);
      const fork:SitePoint=[stem[0],Math.max(.15,stem[1]),3.82];
      beam([fork[0],fork[1],0],fork,.235,.235,'#aeb4ae',8);
      for(const side of [-1,1]){
        const knee=pt(base,side*half*.50,4.00+.18*side*toward);
        const tip=pt(station,side*half,ceiling(side,0)-.045);
        beam(fork,knee,.115,.115,metal,6);beam(knee,tip,.105,.105,metal,6);
      }
      // Long diagonals resolve the fork seen broadside behind the net in
      // photo 139. Each reaches the high lip of the adjoining half bay.
      for(const direction of [-1,1]){
        if(i+direction<0||i+direction>count)continue;
        const tip=pt(station+direction*step*.5,toward*half*.915,ceiling(toward,.5)-.055);
        beam(fork,tip,.073,.073,metal,6);
      }
      if(i===count)break;
      // The tensioned edge pulls inward between successive tips. Model the
      // underside and upper surface separately; there is just one edge hem.
      const skin=(u:number,v:number,h:number)=>{
        const contracted=v*half*(1-.085*Math.sin(Math.PI*u)*v*v);
        return pt(station+step*u,contracted,ceiling(v,u)+h);
      };
      for(let k=0;k<4;k++)for(let j=0;j<4;j++){
        const u=k/4,z=(k+1)/4,v=-1+j/2,w=v+.5;
        quad(skin(u,v,.04),skin(u,w,.04),skin(z,w,.04),skin(z,v,.04),'#deddd1');
        illuminated(skin(u,v,0),skin(z,v,0),skin(z,w,0),skin(u,w,0),j===1?'#cfcec2':'#d4d2c5',.66);
        if(j===0)quad(skin(u,v,0),skin(u,v,.04),skin(z,v,.04),skin(z,v,0),metal);
        if(j===3)quad(skin(z,w,0),skin(z,w,.04),skin(u,w,.04),skin(u,w,0),metal);
        if(i===0&&k===0)quad(skin(u,v,0),skin(u,w,0),skin(u,w,.04),skin(u,v,.04),metal);
        if(i===count-1&&k===3)quad(skin(z,w,0),skin(z,v,0),skin(z,v,.04),skin(z,w,.04),metal);
      }
      // A straight ridge tube and cable rods are distinct from the skin.
      beam(pt(station,0,4.12),pt(station+step,0,4.12),.094,.094,metal,6);
      const l=station+step*.46;
      beam(pt(l,0,3.93),pt(l,0,4.10),.085,.085,'#67716e');
      const corners=[pt(l-.17,-.12,3.91),pt(l+.17,-.12,3.91),pt(l+.17,.12,3.91),pt(l-.17,.12,3.91)];
      lights.quad(eastCutPoint(...corners[0]),eastCutPoint(...corners[1]),eastCutPoint(...corners[2]),eastCutPoint(...corners[3]),'#c6c4ae');
      for(let k=0;k<4;k++)grid.push(.53,.30,-12,.28);
      // Reused glass panels mark the perimeter (permit detail A1-4).
      // Their lower rail stays clear of the former terminal paving.
      if(y0===84||x0===96||x0===668){
        const offset=y0===84?.23:.18;
        const left=pt(station+.22,offset,0),right=pt(station+step-.22,offset,0);
        for(const h of [.32,2.08])beam([left[0],left[1],h],[right[0],right[1],h],.052,.052,metal);
        net.quad(eastCutPoint(left[0],left[1],.34),eastCutPoint(right[0],right[1],.34),
          eastCutPoint(right[0],right[1],2.06),eastCutPoint(left[0],left[1],2.06),'#ffffff');
        uv.push(-1000,0,-1000,0,-1000,0,-1000,0);gauges.push(0,0,0,0,0,0,0,0);
      }
    }
  }
  // Outdoor picnic benches in the interior seating bays, well clear of
  // the perimeter sidewalk, sports netting and buildings. Photo 139 shows
  // timber tops and small metal frames; individual locations are fitted.
  for(const [s,d] of [[29,26],[32,26],[48,25],[51,25],[28,46],[27.4,49.2],[58,55],[57,58]]){
    for(const ds of [-.66,.66]){
      beam([s+ds,d-.68,.04],[s+ds,d-.22,.72],.075,.075,post);
      beam([s+ds,d+.68,.04],[s+ds,d+.22,.72],.075,.075,post);
      beam([s+ds,d-.67,.39],[s+ds,d+.67,.39],.074,.074,post);
    }
    for(const [offset,height,depth] of [[0,.74,.60],[-.60,.425,.23],[.60,.425,.23]]){
      const a=s-.91,b=s+.91,left=d+offset-depth/2,right=d+offset+depth/2;
      slab(a,left,b,right,height,'#ad8960');
      quad([a,left,height],[b,left,height],[b,left,height-.055],[a,left,height-.055],'#937450');
      quad([b,right,height],[a,right,height],[a,right,height-.055],[b,right,height-.055],'#917352');
    }
  }
  // The city street-tree inventory has no stems in this grove. The June
  // photograph shows slender fan palms with dry lower fans. Eight local
  // maxima in the 2023 USGS canopy returns register crown centers and tops.
  const tints=new Map<string,THREE.MeshStandardMaterial>();
  const plant=(g:THREE.BufferGeometry,color:string,x:number,y:number,z:number)=>{
    if(!tints.has(color))tints.set(color,new THREE.MeshStandardMaterial({color,roughness:.90,vertexColors:!!g.getAttribute('color')}));
    const member=new THREE.Mesh(g,tints.get(color));member.position.set(x,y,z);
    member.castShadow=member.receiveShadow=true;root.add(member);return member;
  };
  const crowns=[[49,46.5,14.5],[38.5,52,16.7],[44,54,16.3],[36.5,57,16.2],
    [47,59,16.3],[37,63,18.9],[45,64,16.1],[32.5,71.5,15.5]];
  for(const [id,[s,d,height]] of crowns.entries()){
    const [x,y,z]=eastCutPoint(s,d);
    waterfrontPalm(plant,x,y,z,6500+id,(height-1.3)*.06,2.6*.06,.16*.06,'Washingtonia');
  }
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.87});
  const mesh=f.mesh(material);mesh.name='The Crossing · pavement, sports and tensile shelters';root.add(mesh);
  const lens=lights.mesh(material);lens.name='The Crossing · shelter downlights';
  lens.geometry.setAttribute('facadeGrid',new THREE.Float32BufferAttribute(grid,4));root.add(lens);
  const weave=net.mesh(meshMaterial());weave.name=eastCutNetName;weave.geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));weave.geometry.setAttribute('fiber',new THREE.Float32BufferAttribute(gauges,2));root.add(weave);
}
