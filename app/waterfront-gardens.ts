import {ferryTreeSites,ferryTreeWalkHeight,ferryWellSurface,ferryWellWidth} from './ferry-tree-walks.ts';
import {medianPalmBeds} from './median-palm-sites.ts';
import {medianBedSoilHeight} from './median-bed-surface.ts';
import * as THREE from 'three';
import {biermanGround,biermanParcel,sueBiermanPark} from './sue-bierman.ts';
import {staticBoxes} from './static-boxes.ts';
import {addSteuartHotelTrees} from './steuart-hotel-trees.ts';
import {addHowardTrees} from './howard-trees.ts';
import {addFremontGinkgos} from './fremont-ginkgos.ts';
import {addFoundryTrees} from './foundry-trees.ts';
import {treeWell} from './tree-wells.ts';
import type {Font} from 'three/addons/loaders/FontLoader.js';
import {createGatewayClub,gatewayClubGround} from './gateway-club.ts';
import treeSurvey from '../public/data/waterfront-tree-survey.json' with {type:'json'};
import landscapeData from '../public/data/waterfront-landscape.json' with {type:'json'};
import {sfMap,center,footprintGeometry} from './sf-map.ts';
import {insideBuilding} from './building-character.ts';
import {harryBridgesGround,marketAxis,westMarketGround} from './curb-survey.ts';
import {plazaTreeRecords,addSurveyedTree,treePavingHeight} from './plaza-survey.ts';
import {bayReliefGround} from './bay-relief.ts';
import {waterfrontPlazaTrees} from './north-quay-inland.ts';
import {northQuayPalms} from './north-quay-palms.ts';
import {northWaterfrontGrade} from './north-quay-grade.ts';
import {waterfrontPalm,waterfrontTree,PlaneStem} from './waterfront-trees.ts';

type Building={id:number;p:number[][];h:number;minH?:number};
type Area={id:number;name:string;kind:string;sport?:string|null;p:number[][]};
type Path={id:number;kind:string;p:number[][];layer:string;level?:string;bridge?:string;width?:string};
export const waterfrontLandscape=landscapeData as {areas:Area[];paths:Path[];trees:{id:number;p:number[];species:string;height:string|null;diameter:string|null}[]};
const surveyedTrees:Record<string,{sfId:number;species:string;dbhInches:number|null}>=treeSurvey.trees;
// Registered against the modeled pavement at the OSM stem and around its
// .038-unit basal ring. On battered or split-level curbs the lowest edge
// anchors the wood, allowing the uphill side to enter the soil.
const tramTreeFoot=new Map<number,number>();
for(const [y,ids] of [
  [.031,[10828325149,10828325156,10828325287]],
  [.0315,[10828325157,10828325161]],
  [.0316,[10828325280]],
  [.0406,[10828325159]],
  [.054,[13605283524,13605283526,13605283528]],
  [.068,[13605283521,13605283522,13605283523,13605283525,13605283527]],
] as const)for(const id of ids)tramTreeFoot.set(id,y);
const brickPlaza=sfMap.parks.find(park=>park.name==='Embarcadero Plaza')!;
const rinconPaving=sfMap.parks.find(park=>park.name==='Rincon Park')!;
const contains=(p:number[],area:Area)=>insideBuilding(p[0],p[1],area.p);
const walton=sfMap.parks.find(p=>p.name.includes('Walton'))!;
export const gardenAreas:Area[]=[...waterfrontLandscape.areas.filter(a=>['park','commercial','podium'].includes(a.kind)),{...walton,id:-1,kind:'park'}];
const ecAreas=gardenAreas.filter(a=>a.kind==='podium');
const plantedAreas=gardenAreas.filter(a=>a.kind!=='podium'&&a.id!==32946402);

// Sampled paths and planting beds query thousands of points against the same
// static buildings. Index every cell touched by each footprint's bounds.
function gardenObstructions(buildings:Building[]){
  const cells=new Map<string,Building[]>(),cell=(v:number)=>Math.floor(v/3);
  for(const b of buildings){
    let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
    for(const [x,z] of b.p){
      minX=Math.min(minX,x);maxX=Math.max(maxX,x);
      minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);
    }
    for(let ix=cell(minX);ix<=cell(maxX);ix++)for(let iz=cell(minZ);iz<=cell(maxZ);iz++){
      const key=ix+','+iz,nearby=cells.get(key);
      if(nearby)nearby.push(b);else cells.set(key,[b]);
    }
  }
  return (x:number,z:number,y:number)=>{
    const nearby=cells.get(cell(x)+','+cell(z));
    return nearby?.some(b=>b.h>y+.08&&(b.minH||0)<y+.08&&insideBuilding(x,z,b.p))??false;
  };
}

/** Mapped lawns and paths, with lidar crown dimensions where survey returns resolve an individual tree. */
export function waterfrontGardens(buildings:Building[],font?:Font){
  const root=new THREE.Group();root.name='Referenced waterfront parks and gardens';
  const materials=new Map<string,THREE.MeshStandardMaterial>(),treeAnchors:{id:number;x:number;y:number;z:number}[]=[],pathSegments:{x:number;z:number;area:number}[]=[];
  const mat=(c:string)=>{if(!materials.has(c))materials.set(c,new THREE.MeshStandardMaterial({color:c,roughness:.95}));return materials.get(c)!;};
  const mesh=(g:THREE.BufferGeometry,c:string,x=0,y=0,z=0,parent:THREE.Object3D=root)=>{const m=new THREE.Mesh(g,mat(c));m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;parent.add(m);return m;};
  const box=staticBoxes(mesh,root);
  const height=(area:Area)=>area.kind==='commercial'?.46:.12;
  const solidAt=gardenObstructions(buildings);
  const areaAt=(p:number[])=>plantedAreas.find(a=>contains(p,a));
  function strip(a:number[],b:number[],w:number,y:number,color:string){const len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.001)return;const m=box(w,.022,len,(a[0]+b[0])/2,y,(a[1]+b[1])/2,color);m.rotation.y=Math.atan2(b[0]-a[0],b[1]-a[1]);return m;}
  function tree(x:number,z:number,y:number,id:number,species='',heightTag:string|null=null,site:'street'|'garden'|'rincon'='garden',stem?:PlaneStem){
    const seed=Math.abs(Math.sin(id*1.618)),tag=parseFloat(heightTag||'');
    const metres=Number.isFinite(tag)&&tag>0?tag:site==='street'?5.8+seed*3.8:site==='rincon'?3.2+seed*2.5:7.8+seed*5.6;
    const h=metres*.06;
    waterfrontTree(mesh,x,y,z,id,h,species,undefined,stem);
    treeAnchors.push({id,x,y,z});
  }
  function shrub(x:number,z:number,y:number,s=.12){const crown=mesh(new THREE.IcosahedronGeometry(s,1),'#617f55',x,y+s*.55,z);crown.scale.set(1,.65,1);}
  root.add(sueBiermanPark());
  for(const area of plantedAreas){
    if(biermanParcel(area.id))continue;
    const y=height(area);
    if(area.id!==-1){
      mesh(footprintGeometry(area.p,.06),area.kind==='commercial'?'#b8b5a0':'#8d9f70',0,y-.06,0);
    }
  }
  // Other gardens retain their individually mapped lawn patches.
  for(const area of waterfrontLandscape.areas.filter(a=>a.kind==='grass'||a.kind==='scrub')){
    const p=center(area.p),garden=areaAt(p);if(!garden||biermanParcel(garden.id)||solidAt(p[0],p[1],height(garden)))continue;
    mesh(footprintGeometry(area.p,.018),area.kind==='scrub'?'#658563':'#99aa78',0,height(garden)+.006,0);
  }
  for(const path of waterfrontLandscape.paths){
    if(parseFloat(path.layer)<0||path.level?.startsWith('-'))continue;
    const elevated=path.bridge==='yes'||parseFloat(path.layer)>0;
    if(elevated)continue;
    for(let i=1;i<path.p.length;i++){
      const a=path.p[i-1],b=path.p[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]),steps=Math.max(1,Math.ceil(len/.12));
      for(let j=0;j<steps;j++){
        const t=(j+.5)/steps,p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],area=areaAt(p);if(!area||solidAt(p[0],p[1],height(area)))continue;
        const at=(u:number)=>[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u];
        if(!biermanParcel(area.id))strip(at(j/steps),at((j+1)/steps),THREE.MathUtils.clamp(parseFloat(path.width||'2.4')*.06,.08,.25),height(area)+.029,'#d2c8ae');pathSegments.push({x:p[0],z:p[1],area:area.id});
      }
    }
  }
  root.add(createGatewayClub(waterfrontLandscape.areas,waterfrontLandscape.paths,font).root);
  // Public Works 132074 fills a gap in the inland Green Street OSM row.
  const green=medianPalmBeds.get(132074)!;
  const greenStem={id:132074,p:[green.x,green.z],species:'Phoenix canariensis',height:null,diameter:null};
  for(const node of [...waterfrontLandscape.trees,greenStem]){
    const walk=ferryTreeSites.get(node.id),bed=medianPalmBeds.get(node.id);
    const x=walk?.x??bed?.x??node.p[0],z=walk?.z??bed?.z??node.p[1],area=areaAt(node.p),inPark=insideBuilding(x,z,rinconPaving.p),y=area?(biermanParcel(area.id)?biermanGround(x,z):height(area)):inPark?.11:-.01;
    // Preserve street trees too, but never plant through a roof or traffic carriageway.
    if(solidAt(x,z,y)||gatewayClubGround(x,z)||ecAreas.some(a=>contains(node.p,a))||!area&&(z< -31||x< -45||x>56))continue;
    // Two 20-inch dates at Green are absent from the older OSM-to-DPW join.
    const record=surveyedTrees[node.id]??(bed&&(bed.siteId===132114||bed.siteId===132074)?
      {sfId:bed.siteId,species:'Phoenix canariensis',dbhInches:20}:undefined);
    const canopy=node.id===greenStem.id?{id:node.id,p:node.p,palm:true,supplemental:false,heightM:12.4,crownM:1.7}:plazaTreeRecords.get(node.id);
    const palms=canopy?.palm||record?.species==='Phoenix canariensis'||
      (node.id>=10828325148&&node.id<=10828325152)||(node.id>=10828325274&&node.id<=10828325286);
    const trunkRadius=record?.dbhInches ? record.dbhInches*.0254*.06/2 : undefined;
    // The former Market street descends through the plaza; its seven trunks
    // follow this strip's grade, including the two ends below the terrace.
    const onMarketRamp=z>=-9.066&&z<=-6.249&&Math.abs(x-marketAxis(z))<.92;
    const localGrade=walk?ferryTreeWalkHeight(x,z):bed?medianBedSoilHeight(bed):onMarketRamp?westMarketGround(x,z)+.00035:tramTreeFoot.get(node.id);
    const support=localGrade??harryBridgesGround(x,z)??(area?(biermanParcel(area.id)?y:y+.024):inPark?.11:insideBuilding(x,z,brickPlaza.p)?.11:canopy?treePavingHeight(canopy):y);
    // At these two stems the surveyed curb back stops just short of the
    // sidewalk. Fill the narrow open joint beneath the roots with earth.
    if(node.id===10828325157||node.id===10828325159){
      const bed=mesh(new THREE.CylinderGeometry(.032,.032,.035,12),'#655947',x,support-.0175,z);
      bed.name='Tram median root soil';bed.castShadow=false;
    }
    const stem=walk&&trunkRadius?new PlaneStem(trunkRadius):undefined;
    if(walk){
      const well=mesh(ferryWellSurface(walk.siteId),'#ffffff',x,support,z);
      well.name='Tree cutout';well.userData.treeSite=walk.siteId;
      well.scale.set(ferryWellWidth,1,ferryWellWidth);well.castShadow=false;
    }else if(record&&!bed)treeWell(mesh,record.sfId,x,support,z,-Math.atan(.15));
    if(canopy&&addSurveyedTree(mesh,root,canopy,x,support,z,palms,record?.species??node.species,trunkRadius,stem)){
      treeAnchors.push({id:node.id,x,y:support,z});
    }else if(palms){
      const seed=Math.abs(Math.sin(node.id));
      waterfrontPalm(mesh,x,localGrade??y,z,node.id,.52+.13*seed,.20+.04*seed,trunkRadius);
      treeAnchors.push({id:node.id,x,y:localGrade??y,z});
    }else{
      const atRincon=x> -43&&x< -24.8&&z> -3;
      tree(x,z,localGrade??y,node.id,record?.species??node.species,node.height,atRincon?'rincon':area?'garden':'street',stem);
    }
  }
  treeAnchors.push(...addHowardTrees(mesh),...addFoundryTrees(mesh),...addFremontGinkgos(mesh),...addSteuartHotelTrees(mesh));
  for(const [id,x,z,heightM,crownM,dbh] of northQuayPalms){
    const y=northWaterfrontGrade(x)+.014;
    addSurveyedTree(mesh,root,{id,p:[x,z],heightM,crownM,palm:true,supplemental:false},
      x,y,z,true,'Phoenix canariensis',dbh*.0254*.03);
    treeAnchors.push({id,x,y,z});
  }
  for(const [id,x,z,heightM,crownM] of waterfrontPlazaTrees){
    const lawn=id<0,y=lawn?bayReliefGround(x,z)+.017:northWaterfrontGrade(x)+.014;
    addSurveyedTree(mesh,root,{id,p:[x,z],heightM,crownM,palm:false,supplemental:false},
      x,y,z,false,lawn?'':'Platanus x hispanica');
    treeAnchors.push({id,x,y,z});
  }
  // Two broadleaf rows on Harry Bridges Plaza are absent from the OSM extract.
  // 2024 imagery locates every well. Two unresolved heights use their measured row neighbors.
  for(const record of plazaTreeRecords.values()){
    if(!record.supplemental)continue;
    const [x,z]=record.p,y=harryBridgesGround(x,z)??treePavingHeight(record);
    const tree=!solidAt(x,z,y)&&addSurveyedTree(mesh,root,record,x,y,z,false,'Platanus x hispanica');
    if(tree){
      const wellZ=tree.position.z;
      treeAnchors.push({id:record.id,x,y,z:wellZ});
      treeWell(mesh,record.id,x,y,wellZ,0,true);
    }
  }
  // OSM records the eastern Sue Bierman trees, but not its dense western grove,
  // or all of Walton's perimeter groves. These supplemental
  // placements follow the photographed planting zones, rather than pretending
  // missing tree nodes mean bare paving. Negative IDs distinguish interpretation.
  for(const area of plantedAreas){
    if(area.id===175516006)continue;
    const [cx,cz]=center(area.p),xs=area.p.map(p=>p[0]),zs=area.p.map(p=>p[1]),spacing=.76,y=height(area);
    let index=0;
    for(let x=Math.min(...xs)+.3;x<Math.max(...xs)-.25;x+=spacing)for(let z=Math.min(...zs)+.3;z<Math.max(...zs)-.25;z+=spacing){
      index++;
      if(![-.20,.20].every(dx=>[-.20,.20].every(dz=>contains([x+dx,z+dz],area)&&!solidAt(x+dx,z+dz,y))))continue;
      if(area.id===-1&&Math.hypot((x-cx)/2.6,(z-cz)/2.3)<.63)continue;
      if(pathSegments.some(p=>p.area===area.id&&Math.hypot(p.x-x,p.z-z)<.24)||treeAnchors.some(p=>Math.hypot(p.x-x,p.z-z)<.54))continue;
      const id=-Math.abs(area.id*1000+index);tree(x,z,biermanParcel(area.id)?biermanGround(x,z):y,id,area.id===585983823?'Populus':'');
      if(area.kind==='commercial'){box(.52,.025,.50,x,y+.018,z,'#8e9e70');}
    }
  }
  // Photographed planted roof courts of the Commons; no invented rooftop furniture.
  for(const b of buildings.filter(b=>[941869554,941869555,941869556].includes(b.id))){
    const xs=b.p.map(p=>p[0]),zs=b.p.map(p=>p[1]);
    for(let x=Math.min(...xs)+.4;x<Math.max(...xs)-.3;x+=.45)for(let z=Math.min(...zs)+.4;z<Math.max(...zs)-.3;z+=.45){
      if(![-.16,.16].every(dx=>[-.16,.16].every(dz=>insideBuilding(x+dx,z+dz,b.p)&&!solidAt(x+dx,z+dz,b.h))))continue;
      box(.453,.025,.453,x,b.h+.023,z,'#82916a');
      if(Math.sin(x*23+z*31)>.50)shrub(x+.045,z-.03,b.h+.05,.105);
    }
  }
  return {root,treeAnchors,pathSegments};
}
