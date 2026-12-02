import {howardBealePlate,howardBealeRampBack} from './howard-beale-through.ts';
import {howardWaterfrontCurb} from './howard-waterfront-corner.ts';
import {cutCurbPalmBed} from './median-palm-sites.ts';
import * as THREE from 'three';
import howard from '../public/data/howard-trees.json' with {type:'json'};
import portal from '../public/data/folsom-portal.json' with {type:'json'};
import {frostCurbRuns,frostPavement} from './california-sidewalk.ts';
import data from '../public/data/curb-survey.json' with {type:'json'};
import fremontCorners from '../public/data/fremont-corner-curbs.json' with {type:'json'};

export const curbFaceHeight=.1524*.06;
export const gutterTop=.0315;
export const medianTop=gutterTop+curbFaceHeight;
export const harryBridgesBoundary=data.median;
function inside(x:number,z:number,ring:number[][]){
  let result=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j];
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])result=!result;
  }
  return result;
}
type MeshFactory=(g:THREE.BufferGeometry,color:string,x:number,y:number,z:number)=>THREE.Mesh;
type Run=[number,number,number[][]];
type Vec=[number,number,number];
const howardCurbs:Record<string,number[][]>=howard.curbs;
const howardPaving:Record<string,Record<string,number[][][][]>>=howard.paving;
export const howardSidewalk=howard.walk;
export const howardStreet=howard.road;
const portalCurbs:Record<string,number[][][]>=portal.curbs;
export const curbRuns=frostCurbRuns(data.lines as Run[]).flatMap((run):Run[]=>{
  const [source,median,path]=run;
  if(data.westCityLanding.retiredCurbs.includes(source))return [];
  if(source===3800815){
    const landing=data.lines.find(([id])=>id===3800816)![2] as number[][];
    return [[source,median,harrisonApproach(path,landing)]];
  }
  if(source===3803775){
    // The first Bryant return and the long bay-side curb share the same lip.
    // Use one end section so their gutter and shoulder vertices meet too.
    const baySide=data.lines.find(([id])=>id===3800815)![2] as number[][];
    return [[source,median,[...path.slice(0,-1),baySide[0]]]];
  }
  const cut=portalCurbs[source+':'+path[0][0]+','+path[0][1]];
  if(howardCurbs[source])return [[source,median,howardCurbs[source]]];
  return cut?cut.map(points=>[source,median,points]):[run];
});
// Harrison's surveyed crossing straddles the split between two curb records.
// The importer's opening stops at the end of 3800816. Carry its remaining
// half-width and flare along 3800815, using the lowered section as the seam.
function harrisonApproach(path:number[][],landing:number[][]){
  const last=path.at(-1)!,previous=path.at(-2)!,mouth=landing[0];
  const [cx,cz]=data.ramps.find(([x,z])=>Math.hypot(x-mouth[0],z-mouth[1])<.098)!;
  const distance=Math.hypot(last[0]-previous[0],last[1]-previous[1]);
  const low=.098-Math.hypot(cx-mouth[0],cz-mouth[1]);
  const at=(offset:number,factor:number,back:number)=>{
    const t=offset/distance;
    return [last[0]+t*(previous[0]-last[0]),last[1]+t*(previous[1]-last[1]),
      last[2],last[3],factor,back];
  };
  return [...path.slice(0,-1),at(low+.058,1,.031),at(low,0,.157),[...mouth,.157]];
}
export const medianPaving=data.medianPaving;
export const medianSlab=data.medianSlab;
export const ferryRefugePaving=data.ferryRefugePaving;
// Sample the very same inclined stone facets that reach the renderer. This
// keeps feet on the two curb cuts when the surveyed paving is regenerated.
function facetHeight(facets:number[][][],x:number,z:number){
  for(const [a,b,c] of facets){
    const bx=b[0]-a[0],bz=b[2]-a[2],cx=c[0]-a[0],cz=c[2]-a[2];
    const dx=x-a[0],dz=z-a[2],area=bx*cz-bz*cx;
    if(Math.abs(area)<1e-10)continue;
    const u=(dx*cz-dz*cx)/area,v=(bx*dz-bz*dx)/area;
    if(u>=-1e-7&&v>=-1e-7&&u+v<=1.0000001)return a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]);
  }
}
export function ferryRefugeGround(x:number,z:number){
  return facetHeight(ferryRefugePaving,x,z)??gutterTop;
}
export const bealeSidewalk=data.bealeWalk;
export const bealeBeds=data.bealeBeds;
export const westGradeCut=data.westCut, westParkPlans=data.westPark;
export const westCityLanding=data.westCityLanding;
const westCityFacets=[...westCityLanding.border,...westCityLanding.inset,...westCityLanding.walk];
const westCityCurbFacets:number[][][]=[];
const westCityCurb=data.lines.find(([id])=>id===-202402)![2] as number[][];
for(let i=1;i<westCityCurb.length;i++){
  const a=curbSection(westCityCurb[i-1],0,.031),b=curbSection(westCityCurb[i],0,.031);
  for(let j=0;j<3;j++)westCityCurbFacets.push([a[j],b[j],b[j+1]],[a[j],b[j+1],a[j+1]]);
}
export function westCityLandingGround(x:number,z:number){
  if(x< -1.9||x>-.25||z> -6.0||z< -6.63)return undefined;
  return facetHeight(westCityFacets,x,z)??facetHeight(westCityCurbFacets,x,z);
}
export const marketAxis=(z:number)=>-.13+(z+1.813)*.177;
export function westMarketGround(x:number,z:number){
  const landing=westCityLandingGround(x,z);
  if(landing!==undefined)return landing;
  const run=Math.max(0,Math.min(-6.249-z,z+9.066));
  const grade=Math.min(.139,gutterTop+run/12);
  const flare=THREE.MathUtils.clamp((Math.abs(x-marketAxis(z))-.92)/.31,0,1);
  return THREE.MathUtils.lerp(grade,.139,flare);
}
function curbSection(v:number[],median:number,back:number):Vec[]{
  const [x,z,nx,nz,q]=v;
  const at=(offset:number,y:number):Vec=>[x+nx*offset,y,z+nz*offset];
  const top=gutterTop+q*curbFaceHeight;
  return [at(.037,.032),at(.0023,gutterTop),at(0,top),at(-.011,top),at(-(v[5]??back),median?medianTop:.0451)];
}

// The lowered center and the flares of the Market West ramp span several
// stations on the photographed arc. Sample its physical curb and apron below.
const westRampFacets:number[][][]=[];
for(const [source,median,path] of curbRuns){
  if(source!==3830759)continue;
  for(let i=1;i<path.length;i++){
    const start=path[i-1],end=path[i];
    if(start.length===5&&end.length===5)continue;
    const back=Math.min(start[4],end[4])<1?.157:.031;
    const a=curbSection(start,median,back),b=curbSection(end,median,back);
    for(let j=0;j<4;j++)westRampFacets.push([a[j],b[j],b[j+1]],[a[j],b[j+1],a[j+1]]);
  }
}
export function medianGrade(x:number,z:number){
  if(x> -1.55&&x<-.32&&z< -5.05)return facetHeight(westRampFacets,x,z)??medianTop;
  let factor=1;
  for(const g of data.medianGates){
    const across=Math.abs(x-g[0]),inward=Math.abs(z-g[1]);
    factor=Math.min(factor,Math.max(inward/.15,(across-.098)/.058,0));
  }
  return gutterTop+factor*curbFaceHeight;
}
export function harryBridgesGround(x:number,z:number):number|undefined{
  if(!inside(x,z,harryBridgesBoundary)&&!inside(x,z,data.plantingIsland))return undefined;
  return medianGrade(x,z);
}

// Sidewalk 337 was clipped against a simplified round-corner buffer. Its
// straight chords part from the actual back of curb 3818976 near the junction.
// Use the same section vertices as addSurveyCurbs and intersect the final
// segment with the surviving hotel-side boundary.
const museumReturn=curbRuns.find(([id])=>id===3818976)![2];
const curbBack=museumReturn.map(([x,z,nx,nz])=>[x-.031*nx,z-.031*nz]);
const backA=curbBack[curbBack.length-2],backB=curbBack[curbBack.length-1];
const backDx=backB[0]-backA[0],backDz=backB[1]-backA[1],wallSlope=.340/-2.297;
const backT=(-7.844+(backA[0]+8.554)*wallSlope-backA[1])/(backDz-wallSlope*backDx);
export const museumWalkSeam=[backA[0]+backDx*backT,backA[1]+backDz*backT];
// Re-register the two curb returns across the road, walk and curb-strip
// polygons together. The map contains only changed outer-boundary stations.
const fremontStations:Record<string,Record<string,Record<string,number[][]>>>=fremontCorners.stations;
// Registered profile across the two 155 Steuart tree sites. U increases from
// the road to the door. The 2023 lidar ground rises from ~3.05 to 3.26 m
// between u3238 and u3244 at the northern site, and u3241–3246 at the south.
const steuartPlate=(u:number,v:number)=>[-27.00800104+.0012973094*u-.0084729829*v,-33.37263659+.0084728164*u+.0012965840*v];
const steuartV=(x:number,z:number)=>(.0012973094*(z+33.37263659)-.0084728164*(x+27.00800104))/
  (.0012973094*.0012965840+.0084729829*.0084728164);
const steuartStations=[[-570,0],[-555,3239],[-536,3239],[-472,3243],[-459,3243],[-445,0]];
function steuartFraction(a:number[],b:number[],v:number){
  const av=steuartV(a[0],a[1]),bv=steuartV(b[0],b[1]);return (v-av)/(bv-av);
}
function steuartRoadEdge(ring:number[][]){
  const a=ring[39],b=ring[40];
  const stations=steuartStations.flatMap(([v,u])=>{
    if(u)return [steuartPlate(u-3.1,v)];
    const t=steuartFraction(a,b,v);
    return [[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]];
  });
  return [...ring.slice(0,40),...stations,...ring.slice(40)];
}
// Planning case 2011.1122XVCUA p8 specifies a 26 ft curb cut to the 24 ft
// two-way door. The municipal curb 3792668 and the registered sidewalk 234
// locate the two edges; the lip height and 0.6 m end flares are fitted.
const steuartU=(x:number,z:number)=>(.0012965840*(x+27.00800104)+.0084729829*(z+33.37263659))/
  (.0012973094*.0012965840+.0084729829*.0084728164);
function onSteuartSection(a:number[],b:number[],u:number){
  const left=steuartU(a[0],a[1]),right=steuartU(b[0],b[1]);
  const t=(u-left)/(right-left);
  return [a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];
}
const garageCurb=curbRuns.find(([id])=>id===3792668)![2];
const garageSidewalk=howardPaving.sidewalk[234][0][0];
const garageStreet=portal.pavement.street[81][0][0];
const curbStart=curbSection(garageCurb[0],0,.031),curbEnd=curbSection(garageCurb[1],0,.031);
const garageCenter=2752+4.25*7,halfCut=26*.3048*7/2,flare=.6*7;
function existingGarageSection(u:number){
  return curbStart.map(([x,y,z],j):Vec=>{
    const end=curbEnd[j],p=onSteuartSection([x,z],[end[0],end[2]],u);
    return [p[0],y,p[1]];
  });
}
const garageSections=[-halfCut-flare,-halfCut,halfCut,halfCut+flare].map((offset,i)=>{
  const u=garageCenter+offset,low=i===1||i===2;
  const profile=existingGarageSection(u);
  // Folsom's surveyed replacement of street 81 reaches this block too.
  // Begin exactly at its edge; a gutter extension would overlap the asphalt.
  const asphalt=onSteuartSection(garageStreet[30],garageStreet[31],u),lip=profile[2];
  profile[0]=[asphalt[0],.031,asphalt[1]];
  profile[1]=[asphalt[0]+(lip[0]-asphalt[0])*.30,gutterTop,asphalt[1]+(lip[2]-asphalt[1])*.30];
  const cap=onSteuartSection(garageSidewalk[187],garageSidewalk[188],u);
  const back=onSteuartSection(garageSidewalk[0],garageSidewalk[1],u);
  // Keep the last 6 cm level where the separate level garage forecourt joins.
  const rear=steuartPlate(u,steuartV(back[0],back[1])-.42);
  profile[4]=[cap[0],.045,cap[1]];profile.push([rear[0],.045,rear[1]]);
  if(low){
    profile[2][1]=.0321;
    const lip=profile[2],run=Math.hypot(rear[0]-lip[0],rear[1]-lip[2]);
    for(const j of [3,4])profile[j][1]=lip[1]+(.045-lip[1])*Math.hypot(profile[j][0]-lip[0],profile[j][2]-lip[2])/run;
  }
  return profile;
});
function garageWalkRemainder(registered:number[][][][]){
  const [first,...other]=registered,[ring,...holes]=first;
  const west=garageSections[0],east=garageSections[3];
  const flat=(v:Vec)=>[v[0],v[2]];
  return [[[...ring.slice(0,188),flat(east[4]),flat(east[5]),flat(west[5]),flat(west[4]),...ring.slice(188)],...holes],...other];
};
export function replacementPavement(kind:string,index:number,original:number[][][]):number[][][][]{
  const landingCuts=westCityLanding.cuts as Record<string,Record<string,number[][][][]>>;
  if(landingCuts[kind]?.[index])return landingCuts[kind][index];
  if(kind==='street'&&index===91){
    const [ring,...holes]=original;return [[steuartRoadEdge(ring),...holes]];
  }
  const registered=howardPaving[kind]?.[index];
  if(kind==='sidewalk'&&index===234)return garageWalkRemainder(registered);
  if(registered)return registered;
  const overrides=data.overrides as Record<string,Record<string,number[][][][]>>;
  const adjusted=fremontStations[kind]?.[index];
  if(adjusted){
    const [first,...unchanged]=overrides[kind]?.[index]??[original];
    const [ring,...holes]=first;
    return [[ring.flatMap((point,i)=>adjusted[i]??[point]),...holes],...unchanged];
  }
  if(kind==='sidewalk'&&index===337){
    const ring=overrides.sidewalk[index][0][0];
    return [[[...ring.slice(0,6),...curbBack.slice(0,-1),museumWalkSeam]]];
  }
  return frostPavement(kind,index,overrides[kind]?.[index]??[original]);
}

export function addSurveyCurbs(mesh:MeshFactory){
  type Tile={p:number[];c:number[]};
  const tiles=new Map<string,Tile>(),palette=new Map<string,THREE.Color>();
  function triangle(a:number[],b:number[],c:number[],color:string,nx=0,ny=1,nz=0){
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
    const dot=nx*(uy*vz-uz*vy)+ny*(uz*vx-ux*vz)+nz*(ux*vy-uy*vx);
    if(Math.abs(dot)<1e-10)return;
    const key=Math.floor(a[0]/16)+','+Math.floor(a[2]/16);
    let tile=tiles.get(key);if(!tile)tiles.set(key,tile={p:[],c:[]});
    let pigment=palette.get(color);if(!pigment)palette.set(color,pigment=new THREE.Color(color));
    const cut=cutCurbPalmBed(a,b,c);
    if(cut){
      for(const [p,q,r] of cut){
        tile.p.push(...p,...(dot<0?r:q),...(dot<0?q:r));
        for(let k=0;k<3;k++)tile.c.push(pigment.r,pigment.g,pigment.b);
      }
    }else{
      tile.p.push(...a,...(dot<0?c:b),...(dot<0?b:c));
      for(let k=0;k<3;k++)tile.c.push(pigment.r,pigment.g,pigment.b);
    }
  }
  const apronCuts:Record<string,{warning:boolean;points:number[][]}[]>=data.bealeAprons;
  for(const [source,median,path] of curbRuns){
    if(source===3821228){
      // The Howard/Spear ramp widens behind the first flare and narrows
      // again on Spear. At these stations a per-segment offset opened a
      // slit when viewed along the grade; offsets also missed both walks.
      // Use the rear edges of the same two polygons the city renderer draws.
      const howardWalk=howardPaving.sidewalk[233][0][0];
      const spearWalk=data.overrides.sidewalk[230][0][0];
      const rear=[...howardWalk.slice(12,18).reverse(),...spearWalk.slice(3,20)]
        .map(([x,z]):Vec=>[x,.045,z]);
      const lip=path.map(p=>curbSection(p,median,.031)[3]);
      const rearAtStation=[0,1,6,7,8,9,10,11,12,14,15,20,20,21,22];
      for(let i=1;i<lip.length;i++){
        const from=rearAtStation[i-1],to=rearAtStation[i];
        if(i===2||i===11){
          // Fan the transverse edge into the adjacent low ramp section.
          // Anchoring it to the lip at the very same station would create
          // a nearly vertical facet along the full width of the flare.
          const anchor=i===2?lip[i]:lip[i-1];
          const cross=i===2?from:to-1;
          triangle(anchor,rear[cross],rear[cross+1],'#c9c5b3');
          triangle(lip[i-1],lip[i],rear[i===2?from:to],'#c9c5b3');
          // The short surveyed notches on the Spear edge are concave.
          const inside=[anchor,...(i===2?rear.slice(from+1,to+1):rear.slice(from,to))];
          for(const [a,b,c] of THREE.ShapeUtils.triangulateShape(inside.map(p=>new THREE.Vector2(p[0],p[2])),[]))
            triangle(inside[a],inside[b],inside[c],'#c9c5b3');
          continue;
        }
        const back=rear.slice(from,to+1).reverse();
        const section=[lip[i-1],lip[i],...back];
        for(const [a,b,c] of THREE.ShapeUtils.triangulateShape(section.map(p=>new THREE.Vector2(p[0],p[2])),[]))
          triangle(section[a],section[b],section[c],'#c9c5b3');
      }
    }
    if(source===3827191){
      // Keep the measured curb, gutter and lip. Partition the shoulder
      // at its flares and share its back edge with the public footway.
      // Offsetting each segment separately left an open vertical seam
      // when the shoulder depth changed from 0.031 to 0.157 world units.
      const lip=path.map(p=>curbSection(p,median,.031)[3]);
      const rear=howardBealeRampBack.map(([s,d]):Vec=>{
        const [x,z]=howardBealePlate(970+7*s,319+7*d);return [x,.0451,z];
      });
      const stations=[[0,0],[1,1],[2,2],[4,3],[5,4],[8,7],[12,11],[14,13]];
      for(let i=1;i<stations.length;i++){
        const [p,a]=stations[i-1],[q,b]=stations[i];
        if(p===1){
          // The rear widens along the old transverse station here. Its
          // two rear vertices must connect to the next lip station.
          triangle(lip[p],rear[a],lip[q],'#c9c5b3');
          triangle(lip[q],rear[a],rear[b],'#c9c5b3');continue;
        }
        const ring=[...lip.slice(p,q+1),...rear.slice(a,b+1).reverse()];
        for(const [j,k,l] of THREE.ShapeUtils.triangulateShape(ring.map(v=>new THREE.Vector2(v[0],v[2])),[]))
          triangle(ring[j],ring[k],ring[l],'#c9c5b3');
      }
    }
    for(let i=1;i<path.length;i++){
      const start=path[i-1],end=path[i];
      const back=Math.min(start[4],end[4])<1?.157:.031;
      const a=curbSection(start,median,back),b=curbSection(end,median,back);
      if(source===3792668&&i===1){
        const outside=halfCut+flare+.65;
        const sections=[a,existingGarageSection(garageCenter+outside),...[...garageSections].reverse(),
          existingGarageSection(garageCenter-outside),b];
        for(let k=1;k<sections.length;k++){
          const p=sections[k-1],q=sections[k],count=Math.min(p.length,q.length)-1;
          for(let j=0;j<count;j++){
            const tint=['#92928a','#a39f90','#d1cbb9','#c9c5b3','#c4bdac'][j];
            const nx=j===1?start[2]:0,ny=j===1?.02:1,nz=j===1?start[3]:0;
            triangle(p[j],q[j],q[j+1],tint,nx,ny,nz);
            triangle(p[j],q[j+1],p[j+1],tint,nx,ny,nz);
          }
        }
        continue;
      }
      if(source===3796715&&i===15){
        // Replace the four original curb faces, retaining both end profiles
        // and their old sidewalk-side boundary. The leveled strip, tree wells
        // and existing sidewalk meet at the same height.
        const sections=[a,...steuartStations.map(([v,u])=>{
          const t=steuartFraction(start,end,v);
          const old=a.map((p,j)=>p.map((n,k)=>n+(b[j][k]-n)*t) as Vec);
          if(!u)return old;
          const at=(along:number,h:number):Vec=>{const [x,z]=steuartPlate(along,v);return [x,h,z];};
          return [at(u-3.1,.032),at(u-.19,gutterTop),at(u,.045),at(u+.65,.045),[old[4][0],.045,old[4][2]] as Vec];
        }),b];
        for(let k=1;k<sections.length;k++)for(let j=0;j<4;j++){
          const p=sections[k-1],q=sections[k],face=j===1;
          const color=['#92928a','#a39f90','#d1cbb9','#c9c5b3'][j];
          const nx=face?start[2]:0,ny=face?.02:1,nz=face?start[3]:0;
          triangle(p[j],q[j],q[j+1],color,nx,ny,nz);
          triangle(p[j],q[j+1],p[j+1],color,nx,ny,nz);
        }
        continue;
      }
      for(let j=0;j<4;j++){
        if((source===-202402||source===3827191||source===3821228)&&j===3)continue;
        if((source===3803776||source===3800838)&&howardWaterfrontCurb(source,j,a[j],b[j],b[j+1],a[j+1],triangle))continue;
        if(source===3833285&&j===3){
          const outside=(data.ferryRefugeAprons as Record<string,number[][][]>)[i-1];
          if(outside){for(const [p,q,r] of outside)triangle(p,q,r,'#c4b8a3');continue;}
        }
        const cut=source===-202401&&j===3?apronCuts[i-1]:undefined;
        if(cut){
          for(const {warning,points:[p,q,r]} of cut)triangle(p,q,r,warning?'#bd9c55':'#c9c5b3');
          continue;
        }
        const face=j===1,color=['#92928a','#a39f90','#d1cbb9',median?'#c4b8a3':'#c9c5b3'][j];
        const nx=face?start[2]:0,ny=face?.02:1,nz=face?start[3]:0;
        triangle(a[j],b[j],b[j+1],color,nx,ny,nz);triangle(a[j],b[j+1],a[j+1],color,nx,ny,nz);
      }
    }
  }
  function surface(tris:number[][][],y:(x:number,z:number)=>number,color:string){
    for(const t of tris){
      const v=t.map(([x,z]):Vec=>[x,y(x,z),z]);triangle(v[0],v[1],v[2],color);
    }
  }
  for(const [triangles,color] of [[westCityLanding.border,'#aeaa9e'],[westCityLanding.inset,'#c7c4b7'],[westCityLanding.road,'#899692']] as const){
    for(const [a,b,c] of triangles)triangle(a,b,c,color);
  }
  surface(data.westFlanks,westMarketGround,'#b58a73');
  for(const [id,t] of tiles){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(t.p,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(t.c,3));g.userData.paintVertices=true;
    g.computeVertexNormals();mesh(g,'#ffffff',0,0,0).name='Surveyed curb faces '+id;
  }
}
