import {wharfPassage} from './wharf-passages.ts';
import {vallejoLightGLSL} from './vallejo-light.ts';
import {jeffersonRoadFits} from './jefferson-curb.ts';
import {abcRoadRemainder} from './abc-sidewalk.ts';
import {addPier27Terminal} from './pier27-terminal.ts';
import {addPier31RoofSection,pier31SideParapet} from './pier31-roof-section.ts';
import {addPier31NorthWall,addPier31ShedEnd} from './pier31-shed-end.ts';
import {addPier35Front} from './pier35-front.ts';
import {addPier35Shed} from './pier35-shed.ts';
import {addPier33ShedRoof,pier33ShedDeck,pier33ShedEdge} from './pier33-shed.ts';
import {addPier33Bulkhead,pier33SurveyPart} from './pier33-bulkhead.ts';
import {addNorthQuayFront,northQuayFront} from './north-quay-bulkhead.ts';
import {distantRoomsGLSL} from './distant-rooms.ts';
import {urbanStreamBytes} from './urban-stream.ts';
import {installOrderedArchitecture} from './ordered-architecture.ts';
import {indexedNormals} from './packed-normals.ts';
import * as THREE from 'three';
import {Earcut} from 'three/src/extras/Earcut.js';
import mapped from '../public/data/urban-context.json' with {type:'json'};
import approach from '../public/data/approach-soma.json' with {type:'json'};
import {approachLengths,approachPose} from './approach-road.ts';
import {streetVehicleTreadHeight} from './street-vehicles.ts';
import {bayReliefGround,bayReliefBankHeight,drapePavement,type PavementPoint} from './bay-relief.ts';

type Tile = [number, number, string, string, number[]];
type XZ = [number, number];
const tileData = mapped.tiles as Tile[];
const scale = .06;
type Paint=readonly [number,number,number];
function paint(hex:string):Paint{
  const c=new THREE.Color(hex);
  return [Math.round(c.r*255),Math.round(c.g*255),Math.round(c.b*255)];
}
const walls = ['#c2b6a1','#9cadae','#b3917f','#c4c1ae','#9daaaa','#bda98d','#b1aca3','#c9c3af'].map(paint);
const roofs = ['#bdb8ab','#a9afb0','#aaa49a','#c4c2b5','#adb4ae','#b9afa0'].map(paint);
const taggedColors=mapped.colors.map(paint);
const streetPaint=paint('#9b9e96'), alleyPaint=paint('#b8b5a8');
const deckPaint=paint('#849493'), beamPaint=paint('#929e98');
const joins=[mapped.joins.west[0],mapped.joins.east[0]];
const approachDecks=approachLengths.map((length,i)=>approachPose(i===1,length,0).y+streetVehicleTreadHeight);

class Reader {
  view: DataView;
  offset=0;
  constructor(encoded:string){
    const bytes=urbanStreamBytes(encoded);
    this.view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  }
  u8(){return this.view.getUint8(this.offset++);}
  u16(){const n=this.view.getUint16(this.offset,true);this.offset+=2;return n;}
  i16(){const n=this.view.getInt16(this.offset,true);this.offset+=2;return n;}
  path(x:number,z:number):XZ[]{
    const points:XZ[]=new Array(this.u16());
    for(let i=0;i<points.length;i++)points[i]=[x+this.i16()/100,z+this.i16()/100];
    return points;
  }
}

class Surface {
  private xyz=new Float32Array(8192*3);
  private rgb=new Uint8Array(8192*3);
  private uv=new Float32Array(8192*2);
  private indices=new Uint32Array(16384);
  vertexCount=0;
  private indexCount=0;
  hasVallejoRoad=false;
  reset(){this.vertexCount=0;this.indexCount=0;this.hasVallejoRoad=false;}
  vertex(x:number,y:number,z:number,color:Paint,u=-1,v=-1){
    const n=this.vertexCount++,p=n*3;
    if(p===this.xyz.length){
      const xyz=new Float32Array(p*2),rgb=new Uint8Array(p*2),uv=new Float32Array(n*4);
      xyz.set(this.xyz);rgb.set(this.rgb);uv.set(this.uv);
      this.xyz=xyz;this.rgb=rgb;this.uv=uv;
    }
    this.xyz[p]=x;this.xyz[p+1]=y;this.xyz[p+2]=z;
    this.rgb[p]=color[0];this.rgb[p+1]=color[1];this.rgb[p+2]=color[2];
    this.uv[n*2]=u;this.uv[n*2+1]=v;
    return n;
  }
  triangle(a:number,b:number,c:number){
    const i=this.indexCount;
    if(i+3>this.indices.length){
      const indices=new Uint32Array(this.indices.length*2);indices.set(this.indices);this.indices=indices;
    }
    this.indices[i]=a;this.indices[i+1]=b;this.indices[i+2]=c;this.indexCount+=3;
  }
  jeffersonRoadTriangle(a:number,b:number,c:number,color:Paint,roadCode:number){
    const xyz=this.xyz,uv=this.uv;
    const fit=jeffersonRoadFits.find(([plan])=>plan[0]===xyz[3*a]&&plan[1]===xyz[3*a+2]
      &&plan[2]===xyz[3*b]&&plan[3]===xyz[3*b+2]&&plan[4]===xyz[3*c]&&plan[5]===xyz[3*c+2]);
    if(!fit){this.triangle(a,b,c);return;}
    const [,cuts,triangles]=fit,ids=[a,b,c];
    for(const [u,v] of cuts){
      const mix=(x:number,y:number,z:number)=>x+u*(y-x)+v*(z-x);
      const axis=(k:number)=>mix(xyz[3*a+k],xyz[3*b+k],xyz[3*c+k]);
      ids.push(this.vertex(axis(0),axis(1),axis(2),color,roadCode,mix(uv[2*a+1],uv[2*b+1],uv[2*c+1])));
    }
    for(let i=0;i<triangles.length;i+=3)this.triangle(ids[triangles[i]],ids[triangles[i+1]],ids[triangles[i+2]]);
  }
  quad(a:number,b:number,c:number,d:number){this.triangle(a,b,c);this.triangle(a,c,d);}
  geometry(){
    const g=new THREE.BufferGeometry(),n=this.vertexCount;
    // Retain exactly the finished tile's data. Every tile can then reuse the same
    // staging arrays without touching geometry that's already on the screen.
    const xyz=this.xyz.slice(0,n*3);
    g.setAttribute('position',new THREE.BufferAttribute(xyz,3));
    g.setAttribute('color',new THREE.BufferAttribute(this.rgb.slice(0,n*3),3,true));
    g.setAttribute('uv',new THREE.BufferAttribute(this.uv.slice(0,n*2),2));
    const used=this.indices.subarray(0,this.indexCount);
    const index=n>65535?new Uint32Array(used):new Uint16Array(used);
    g.setIndex(new THREE.BufferAttribute(index,1));
    g.setAttribute('normal',new THREE.BufferAttribute(indexedNormals(xyz,index),3));
    g.computeBoundingSphere();
    return g;
  }
}

// Keep one scratch footprint per in-flight tile. Roof triangulation, grade
// sampling and facade construction use the same decoded coordinate stream.
class Footprint {
  private points:number[]=[];
  private ends:number[]=[];
  private holes:number[]=[];
  private ground:number[]=[];

  read(surface:Surface,reader:Reader,x:number,z:number){
    const height=reader.u16()/100*scale,bottom=reader.u16()/100*scale;
    const tag=reader.u8(),wallTone=reader.u8(),roofTone=reader.u8(),levels=reader.u8();
    const rings=reader.u8(),{points,ends,holes,ground}=this;
    let count=0,sum=0,closed=false;
    for(let r=0;r<rings;r++){
      const start=count,n=reader.u16();
      for(let i=0;i<n;i++,count++){
        const px=x+reader.i16()/100,pz=z+reader.i16()/100;
        points[count*2]=px;points[count*2+1]=pz;
        const y=bayReliefGround(px,pz);ground[count]=y;sum+=y;
      }
      ends[r]=count;
      if(r)holes[r-1]=start;
      if(n>2&&points[2*start]===points[2*count-2]&&points[2*start+1]===points[2*count-1])closed=true;
    }
    points.length=count*2;holes.length=rings-1;
    if(x===72&&z===0&&rings===1&&count===20&&Math.abs(points[0]-82.14)<.001&&Math.abs(points[1]-13.17)<.001){
      addPier27Terminal(surface);
      return;
    }
    if(x===72&&z===-36){
      if(count===10&&rings===1&&Math.abs(points[0]-105.70)<.001&&Math.abs(points[1]+8.74)<.001){
        addPier35Front(surface);
        return;
      }
      const part=pier33SurveyPart(points[0],points[1]);
      if(part){
        if(part==='south')addPier33Bulkhead(surface);
        return;
      }
    }
    const hash=Math.abs(Math.round(points[0]*137+points[1]*91));
    const wall=wallTone?taggedColors[wallTone-1]:walls[tag||hash%walls.length];
    const roof=roofTone?taggedColors[roofTone-1]:roofs[hash%roofs.length];
    if(x===108&&z===-36&&count===4&&(
      (points[0]===117.81&&Math.abs(points[1]-3.17)<.001)||
      (points[0]===118.83&&Math.abs(points[1]-1.58)<.001)||
      (points[0]===103.13&&Math.abs(points[1]+7.57)<.001))){
      addPier35Shed(surface,points,wall,roof);
      return;
    }
    const bays=.155+(hash%5)*.022;
    const storeys=levels||Math.max(1,Math.round(height/(height>1.65?.218:.186)));
    const pier33=x===72&&z===0&&count===18&&Math.abs(points[0]-103.17)<.001&&Math.abs(points[1]-6.74)<.001;
    const floor=height/storeys,base=pier33?pier33ShedDeck:sum/count,top=base+height;
    // ShapeUtils strips duplicate closing corners for Earcut only. Keep the
    // original emitted roof/wall vertices, including those rare survey rings.
    let facePoints=points,faceHoles=holes;
    if(closed){
      facePoints=[];faceHoles=[];
      for(let r=0;r<rings;r++){
        const first=r?ends[r-1]:0,end=ends[r];
        const duplicate=end-first>2&&points[first*2]===points[end*2-2]&&points[first*2+1]===points[end*2-1];
        if(r)faceHoles.push(facePoints.length/2);
        for(let j=first*2;j<(end-Number(duplicate))*2;j++)facePoints.push(points[j]);
      }
    }
    const pier31=x===72&&count===12&&Math.abs(points[0]-89.85)<.001&&Math.abs(points[1]+.6)<.001;
    const passage=x===108?wharfPassage(surface,points,ground,top,wall,roof):undefined;
    if(pier33)addPier33ShedRoof(surface,points,roof);
    else if(pier31)addPier31RoofSection(surface,points,top,roof);
    else if(!passage?.roofBuilt){
      const roofStart=surface.vertexCount;
      const faces=Earcut.triangulate(facePoints,faceHoles);
      for(let i=0;i<count;i++)surface.vertex(points[i*2],top,points[i*2+1],roof);
      for(let i=0;i<faces.length;i+=3)surface.triangle(roofStart+faces[i+2],roofStart+faces[i+1],roofStart+faces[i]);
    }
    const bulkhead=x===72?northQuayFront(points[0],points[1]):undefined;
    if(bulkhead)addNorthQuayFront(surface,bulkhead.south);
    for(let r=0;r<rings;r++){
      const first=r?ends[r-1]:0,end=ends[r];
      for(let i=first;i<end;i++){
        if(passage&&((i>=passage.first&&i<=passage.last)||(i>=passage.alsoFirst&&i<=passage.alsoLast)))continue;
        if(bulkhead&&i>=bulkhead.first&&i<=bulkhead.last)continue;
        const j=i+1===end?first:i+1,ax=points[i*2],az=points[i*2+1],bx=points[j*2],bz=points[j*2+1];
        if(x===72&&i===9&&Math.abs(ax-91.19)<.001&&Math.abs(az+2.79)<.001&&Math.abs(bx-96.07)<.001&&Math.abs(bz-10.06)<.001){
          addPier31NorthWall(surface,ground[j]-.05,ground[i]-.05);
          continue;
        }
        // Only the seaward edge of the surveyed Pier 31 shed receives the mural elevation.
        if(x===72&&i===10&&Math.abs(ax-96.07)<.001&&Math.abs(az-10.06)<.001&&Math.abs(bx-94.13)<.001&&Math.abs(bz-10.79)<.001){
          addPier31ShedEnd(surface,top);
          continue;
        }
        const width=Math.max(1,Math.round(Math.hypot(bx-ax,bz-az)/bays));
        const lowA=bottom?base+bottom:ground[i]-.05,lowB=bottom?base+bottom:ground[j]-.05;
        // The two shed sides have one upper sash register above apron doors.
        // Keep generic storeys off this ring while the apron grade is unresolved.
        if(pier33){
          const a=surface.vertex(ax,lowA,az,wall),b=surface.vertex(bx,lowB,bz,wall);
          const c=surface.vertex(bx,pier33ShedEdge(bx,bz),bz,wall);
          const d=surface.vertex(ax,pier33ShedEdge(ax,az),az,wall);
          surface.quad(b,a,d,c);
          continue;
        }
        const a=surface.vertex(ax,lowA,az,wall,0,(lowA-base)/floor);
        const b=surface.vertex(bx,lowB,bz,wall,width,(lowB-base)/floor);
        const wallTop=pier31&&i===11?pier31SideParapet:top;
        const c=surface.vertex(bx,wallTop,bz,wall,width,storeys);
        const d=surface.vertex(ax,wallTop,az,wall,0,storeys);
        surface.quad(b,a,d,c);
      }
    }
  }
}

function roadHeight(x:number,z:number,elevated:boolean,clearance:number){
  if(!elevated)return bayReliefBankHeight(x,z)+clearance;
  const interchange=bayReliefGround(x,z)+.72;
  // Use a single elevation field for all connecting roads. Each join owns its
  // full deck width, so the adjacent carriageway cannot pull its edge down.
  const distance=(i:number)=>Math.max(0,Math.hypot(x-joins[i][0],z-joins[i][1])-.5);
  const west=distance(0),east=distance(1),nearest=Math.min(west,east);
  if(nearest>=6.5)return interchange;
  const eastWeight=THREE.MathUtils.smoothstep(west/(west+east),0,1);
  const joined=THREE.MathUtils.lerp(approachDecks[0],approachDecks[1],eastWeight);
  return THREE.MathUtils.lerp(joined,interchange,THREE.MathUtils.smoothstep(nearest,0,6.5));
}

function addRoad(surface:Surface,path:XZ[],kind:number,jefferson:boolean){
  const elevated=[1,6,7,8].includes(kind);
  const half=({1:.483,2:.58,3:.51,4:.44,5:.32,6:.17,7:.483,8:.483,9:.10,10:.18} as Record<number,number>)[kind];
  const points:XZ[]=[path[0]];
  for(let i=1;i<path.length;i++){
    const [ax,az]=path[i-1],[bx,bz]=path[i],n=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)/2));
    for(let j=1;j<=n;j++)points.push([ax+(bx-ax)*j/n,az+(bz-az)*j/n]);
  }
  const color=elevated?deckPaint:kind>=9?alleyPaint:streetPaint;
  let previous:number[]=[],previousPoints:PavementPoint[]=[],station=0,nextPier=3.4;
  // Negative U keeps roads distinct from roofs (-1) and measured facade bays.
  // The pedestrian and private-road centerlines can cross the public surface.
  // Give their coincident pavement a consistent depth order at intersections.
  const clearance=kind===9?.009:kind===10?.022:.036;
  const roadCode=kind===9?-1:kind===10?-2:elevated?-5:kind<=3?-4:-3;
  const existing=kind===7?approach.west.points:kind===8?approach.east.points:undefined;
  for(let i=0;i<points.length;i++){
    const [x,z]=points[i],[ax,az]=!i&&existing?existing[existing.length-2]:points[Math.max(0,i-1)];
    const [bx,bz]=!i&&existing?points[0]:points[Math.min(points.length-1,i+1)];
    if(i)station+=Math.hypot(x-points[i-1][0],z-points[i-1][1]);
    const len=Math.hypot(bx-ax,bz-az)||1,dx=-(bz-az)/len*half,dz=(bx-ax)/len*half;
    const ly=roadHeight(x+dx,z+dz,elevated,clearance),ry=roadHeight(x-dx,z-dz,elevated,clearance);
    const left:PavementPoint=[x+dx,ly,z+dz,-1],right:PavementPoint=[x-dx,ry,z-dz,1];
    const l=surface.vertex(left[0],ly,left[2],color,roadCode,-1),r=surface.vertex(right[0],ry,right[2],color,roadCode,1);
    const current=[l,r];
    if(elevated){
      current.push(surface.vertex(x+dx,ly-.14,z+dz,beamPaint),surface.vertex(x-dx,ry-.14,z-dz,beamPaint));
      // Continuous concrete edge parapets read at skyline scale.
      current.push(surface.vertex(x+dx,ly+.04,z+dz,beamPaint),surface.vertex(x-dx,ry+.04,z-dz,beamPaint));
      if(station>=nextPier){
        nextPier=station+3.8;
        const ground=bayReliefGround(x,z)-.03,head=(ly+ry)*.5-.13;
        const corners=[[x-.09,z-.12],[x+.09,z-.12],[x+.09,z+.12],[x-.09,z+.12]];
        for(let j=0;j<4;j++){
          const [px,pz]=corners[j],[qx,qz]=corners[(j+1)%4];
          surface.quad(surface.vertex(qx,ground,qz,beamPaint),surface.vertex(px,ground,pz,beamPaint),
            surface.vertex(px,head,pz,beamPaint),surface.vertex(qx,head,qz,beamPaint));
        }
      }
    }
    if(i){
      if(elevated)surface.quad(previous[0],l,r,previous[1]);
      else{
        function roadFace(indices:number[],points:PavementPoint[]){
          const vallejo=abcRoadRemainder(points);
          if(vallejo)surface.hasVallejoRoad=true;
          const split=vallejo??drapePavement(points[0],points[1],points[2],clearance);
          function emit(a:number,b:number,c:number){
            if(jefferson)surface.jeffersonRoadTriangle(a,b,c,color,roadCode);
            else surface.triangle(a,b,c);
          }
          if(!split){emit(indices[0],indices[1],indices[2]);return;}
          for(const polygon of split){
            const ids=polygon.map(([px,py,pz,across])=>surface.vertex(px,py,pz,color,roadCode,across));
            for(let j=1;j+1<ids.length;j++)emit(ids[0],ids[j],ids[j+1]);
          }
        }
        roadFace([previous[0],l,r],[previousPoints[0],left,right]);
        roadFace([previous[0],r,previous[1]],[previousPoints[0],right,previousPoints[1]]);
      }
      if(elevated){
        surface.quad(previous[2],current[2],current[4],previous[4]);
        surface.quad(previous[5],current[5],current[3],previous[3]);
      }
    }
    previous=current;previousPoints=[left,right];
  }
}

// Keep both stream cursors and the staging surface between boarding frames.
// A complete building (including its courtyard rings) is the smallest bake.
const jeffersonPath=[[11632,-1653],[11734,-1675],[12206,-2179],[12957,-2876],[12995,-2927]];
function tileReader(tile:Tile){
  const [x,z,buildings,roads]=tile;
  const b=new Reader(buildings),r=new Reader(roads),footprint=new Footprint();
  return (surface:Surface,deadline:number)=>{
    while(b.offset<b.view.byteLength){
      footprint.read(surface,b,x,z);
      if(deadline!==Infinity&&performance.now()>=deadline)return false;
    }
    while(r.offset<r.view.byteLength){
      const kind=r.u8(),path=r.path(x,z);
      const jefferson=x===108&&z===-36&&kind===5&&path.length===5&&path.every(([px,pz],i)=>
        Math.round(px*100)===jeffersonPath[i][0]&&Math.round(pz*100)===jeffersonPath[i][1]);
      addRoad(surface,path,kind,jefferson);
      if(deadline!==Infinity&&performance.now()>=deadline)return false;
    }
    return true;
  };
}

function neighborhoodMaterial(night:{value:number},share:{value:number},vallejo=false){
  const material=new THREE.MeshLambertMaterial({vertexColors:true});
  material.onBeforeCompile=shader=>{
    shader.uniforms.civilNight=night;shader.uniforms.surveyRoomShare=share;
    shader.vertexShader='varying vec2 facadeUV; varying float surveyWallSeed;\n'+shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
      facadeUV=uv;
      surveyWallSeed=floor(dot(position.xz,normal.xz)*2.+.5)+floor(dot(normal.xz,vec2(33.,67.))+.5);
    `);
    if(vallejo){
      shader.vertexShader='varying vec3 vallejoPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvallejoPosition=(modelMatrix*vec4(transformed,1.)).xyz;');
      shader.fragmentShader='varying vec3 vallejoPosition;\n'+vallejoLightGLSL+shader.fragmentShader;
    }
    // Fade individual bays below pixel resolution. UVs run along each measured facade.
    shader.fragmentShader='uniform float civilNight,surveyRoomShare; varying vec2 facadeUV; varying float surveyWallSeed;\n'+distantRoomsGLSL+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 occupiedRooms=vec3(0.);
      if(facadeUV.x>=0.0){
        vec2 cell=facadeUV;
        vec2 fw=max(fwidth(cell),vec2(.002));
        vec2 edge=abs(fract(cell)-.5);
        vec2 aperture=1.-smoothstep(vec2(.23,.28)-fw*.5,vec2(.23,.28)+fw*.5,edge);
        float coverage=aperture.x*aperture.y;
        coverage=mix(coverage,.258,smoothstep(.23,.85,max(fw.x,fw.y)));
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.58,.71,.77),coverage*.80);
        if(civilNight>.001&&surveyRoomShare>.001&&cell.y>=0.)
          occupiedRooms=surveyRoomLight(cell,fw,coverage,surveyWallSeed,surveyRoomShare)*smoothstep(.03,.80,civilNight);
      }`).replace('#include <fog_fragment>',`
        gl_FragColor.rgb+=occupiedRooms;
        if(facadeUV.x< -1.5){
          float roadClass=-facadeUV.x;
          float strength=roadClass<2.5?.36:roadClass<3.5?.65:.88;
          float across=clamp(abs(facadeUV.y),0.,1.);
          float widthInPixels=1./max(.001,fwidth(facadeUV.y));
          float wash=mix(.48,.92+.08*(1.-across),smoothstep(.25,1.8,widthInPixels));
          gl_FragColor.rgb+=vec3(.143,.108,.068)*strength*wash*smoothstep(.12,.91,civilNight)${vallejo?'*(1.-vallejoBlend)':''};
        }
        #include <fog_fragment>`);
    if(vallejo)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float vallejoBlend=0.;
      if(civilNight>.12 && facadeUV.x< -1.5){
        vallejoBlend=vallejoWeight(vallejoPosition);
        if(vallejoBlend>0.)outgoingLight+=vallejoBlend*
          vallejoSpill(vallejoPosition,diffuseColor.rgb,smoothstep(.12,.92,civilNight));
      }
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey=()=>vallejo?'urban-vallejo-v1':'urban-neighborhood';
  return material;
}

type Cell={data:Tile;box:THREE.Box3;priority:number};
type UrbanContext=THREE.LOD & {
  prepareRideView:(camera:THREE.Camera,budgetMs:number)=>boolean;
  prepareOrbitView:(camera:THREE.Camera,budgetMs:number)=>boolean;
  endRideView:()=>void;
  setNight:(night:number,share?:number)=>void;
};

/** Orbit and ride views assemble visible survey tiles in bounded slices.
 * A tile enters the scene only after its geometry is complete. */
export function createUrbanContext():UrbanContext{
  const root=new THREE.LOD() as UrbanContext;root.name='San Francisco municipal neighborhood survey';
  const night={value:0},share={value:0};root.setNight=(value,occupied=value*.30)=>{night.value=value;share.value=occupied;};
  const material=neighborhoodMaterial(night,share),frustum=new THREE.Frustum();
  let vallejoMaterial:THREE.MeshLambertMaterial|undefined;
  const projection=new THREE.Matrix4(),last=new THREE.Matrix4(),inverseRoot=new THREE.Matrix4();
  const eye=new THREE.Vector3(),center=new THREE.Vector3(),forward=new THREE.Vector3();
  const pending=new Set(tileData.map(data=>{
    const [xmin,zmin,xmax,zmax]=data[4];
    const box=new THREE.Box3(new THREE.Vector3(xmin-1,-4,zmin-1),new THREE.Vector3(xmax+1,32,zmax+1));
    return {data,box,priority:0};
  }));
  let queue:Cell[]=[],next=0,valid=false,surface:Surface|undefined;
  let current:{tile:Cell;read:ReturnType<typeof tileReader>}|undefined;
  let rideCamera:THREE.Camera|undefined,boarding=false;
  function advance(camera:THREE.Camera,deadline:number){
    if(!pending.size)return true;
    projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(root.matrixWorld);
    if(!valid||!projection.equals(last)){
      valid=true;last.copy(projection);frustum.setFromProjectionMatrix(projection);
      queue=[];next=0;
      inverseRoot.copy(root.matrixWorld).invert();
      eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inverseRoot);
      forward.set(0,0,-1).transformDirection(camera.matrixWorld).transformDirection(inverseRoot);
      for(const tile of pending){
        if(!frustum.intersectsBox(tile.box))continue;
        if(rideCamera){
          tile.box.getCenter(center).sub(eye);
          const depth=center.dot(forward);
          // Nearby blocks and those directly along the driver's line of sight first.
          tile.priority=tile.box.distanceToPoint(eye)+.35*Math.sqrt(Math.max(0,center.lengthSq()-depth*depth));
        }
        queue.push(tile);
      }
      if(rideCamera)queue.sort((a,b)=>a.priority-b.priority);
      if(current){
        const i=queue.indexOf(current.tile);
        if(i<0)current=undefined;
        else queue.splice(i,1);
      }
    }
    while(current||next<queue.length){
      surface??=new Surface();
      if(!current){
        const tile=queue[next++];surface.reset();current={tile,read:tileReader(tile.data)};
      }
      if(!current.read(surface,deadline))return false;
      const tileMaterial=surface.hasVallejoRoad?(vallejoMaterial??=neighborhoodMaterial(night,share,true)):material;
      const mesh=new THREE.Mesh(surface.geometry(),tileMaterial);
      mesh.name='Surveyed neighborhood roofs, facades and streets';mesh.matrixAutoUpdate=false;
      // Survey tiles own static, opaque indices in source order. Coarse ranges
      // discard offscreen streets and roofs in the passenger view.
      installOrderedArchitecture(mesh,4096,1024);
      mesh.matrixWorld.copy(root.matrixWorld);root.add(mesh);
      pending.delete(current.tile);current=undefined;
      if(deadline!==Infinity&&performance.now()>=deadline)break;
    }
    if(!pending.size)surface=undefined;
    return !current&&next===queue.length;
  }
  root.prepareOrbitView=(camera,budgetMs)=>advance(camera,performance.now()+budgetMs);
  root.prepareRideView=(camera,budgetMs)=>{
    rideCamera=camera;boarding=true;
    const ready=advance(camera,performance.now()+Math.max(0,budgetMs));
    if(ready)boarding=false;
    return ready;
  };
  root.endRideView=()=>{
    if(!rideCamera)return;
    rideCamera=undefined;boarding=false;current=undefined;queue=[];next=0;valid=false;
  };
  root.update=camera=>{
    if(rideCamera&&(boarding||camera!==rideCamera))return;
    advance(camera,rideCamera?performance.now()+3:Infinity);
  };
  return root;
}
