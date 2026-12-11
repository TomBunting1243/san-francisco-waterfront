import {addMissionMarketBikeway} from './mission-market-bikeway.ts';
import {addHowardMissionBikeway} from './howard-mission-bikeway.ts';
import {addHowardWaterfrontPaint} from './howard-waterfront-corner.ts';
import * as THREE from 'three';
import paint from '../public/data/promenade-crossings.json' with {type:'json'};
import {streetPose} from './streets.ts';

export const promenadeCrossings=paint.crossings;
type Surface=(g:THREE.BufferGeometry,color:string,x:number,y:number,z:number)=>THREE.Mesh;
export function addPromenadeCrossings(mesh:Surface){
  addHowardWaterfrontPaint(mesh);
  addHowardMissionBikeway(mesh);
  addMissionMarketBikeway(mesh);
  const tiles=new Map<number,number[]>();
  const tones=new Map<number,number[]>();
  for(const [leg,crossing] of [...promenadeCrossings,paint.howardJunction].entries())for(const triangle of crossing){
    const [a,b,c]=triangle,tile=Math.floor(a[0]/12);
    let vertices=tiles.get(tile);if(!vertices)tiles.set(tile,vertices=[]);
    const up=(b[1]-a[1])*(c[0]-a[0])-(b[0]-a[0])*(c[1]-a[1]);
    let colors=tones.get(tile);if(!colors)tones.set(tile,colors=[]);
    for(const [x,z,y] of up>=0?[a,b,c]:[a,c,b]){
      vertices.push(x,y,z);
      // Faded off-white thermoplastic. Broad variation survives minification;
      // the two interruptions visible in the aerial are cuts in the paint itself.
      const fade=leg<paint.marketStart?1:.943+.038*Math.sin(7*z+1.4*x)+.016*Math.sin(4*x-11*z);
      colors.push(fade,fade,fade);
    }
  }
  for(const [tile,vertices] of tiles){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.computeVertexNormals();
    g.setAttribute('color',new THREE.Float32BufferAttribute(tones.get(tile)!,3));g.userData.paintVertices=true;
    g.userData.roadPaint='Waterfront crossings';
    const mark=mesh(g,'#e1ddcd',0,0,0);mark.userData.roadExposure=1;mark.name='Embarcadero crosswalk paint '+tile;
  }
}

// Scoring runs with each block's waterfront edge. The texture uses derivatives
// to let joints disappear smoothly before they become smaller than a pixel.
export function walkPanelCoordinates(g:THREE.BufferGeometry,scoredCount=g.attributes.position.count){
  const points=g.attributes.position,uv=[];
  const roadEdge=new Map<number,number>();
  for(let i=0;i<points.count;i++){
    // Below the entire scored station range. Carry the original grade so
    // these faces retain the architecture material's elevation multiplier.
    if(i>=scoredCount){uv.push(-2048,points.getY(i));continue;}
    const x=points.getX(i),z=points.getZ(i),station=Math.round(x*1000)/1000;
    let edge=roadEdge.get(station);
    if(edge===undefined){edge=streetPose(station,1).z;roadEdge.set(station,edge);}
    uv.push(x/.128,(z-edge)/.105);
  }
  g.setAttribute('walkPanel',new THREE.Float32BufferAttribute(uv,2));
}
export function applyWalkPanelJoints(mat:THREE.MeshStandardMaterial){
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec2 walkPanel; varying vec2 panelCoord;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npanelCoord=walkPanel;');
    shader.fragmentShader='varying vec2 panelCoord;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      if(panelCoord.x< -1024.){
        diffuseColor.rgb*=mix(.90,1.10,clamp(panelCoord.y/13.,0.,1.));
      }else if(panelCoord.x>7680.){
        if(panelCoord.x<9728.){
          vec2 metres=vec2(panelCoord.x-8192.,panelCoord.y);
          // The narrow charcoal course follows only the three pale entry bays.
          float edgeAA=clamp(fwidth(metres.y)*.5,.001,.09);
          float border=(1.-smoothstep(.15-edgeAA,.15+edgeAA,metres.y))
            *smoothstep(51.63,51.67,metres.x)*(1.-smoothstep(69.69,69.73,metres.x));
          vec2 cell=metres/vec2(.20,.10);
          vec2 pix=max(fwidth(cell),vec2(.0001));
          cell.x+=.5*mod(floor(cell.y),2.);
          vec2 seam=abs(fract(cell+.5)-.5);
          vec2 joint=(1.-smoothstep(vec2(.011,.020),vec2(.02,.04)+pix*.5,seam))*clamp(vec2(.04,.08)/pix,0.,1.);
          float tone=fract(sin(dot(floor(cell),vec2(61.73,27.17)))*1359.72);
          diffuseColor.rgb*=mix(1.+(1.-smoothstep(.13,.68,max(pix.x,pix.y)))*((tone-.5)*.12-.35*max(joint.x,joint.y)),.53,border);
        }else if(panelCoord.x<10752.){
          float edge=abs(fract(panelCoord.x+.5)-.5),fw=max(fwidth(panelCoord.x),.0001);
          diffuseColor.rgb*=1.-.32*(1.-smoothstep(.012,.027+fw*.5,edge))*clamp(.07/fw,0.,1.);
        }else if(panelCoord.x<11776.){
          float fw=fwidth(panelCoord.x);
          diffuseColor.rgb*=1.+.23*cos(6.2831853*panelCoord.x)*(1.-smoothstep(.12,.50,fw));
        }
      }else if(panelCoord.x<1024.){
        vec2 pix=max(fwidth(panelCoord),vec2(.0001));
        vec2 distanceToJoint=abs(fract(panelCoord+.5)-.5);
        vec2 joint=(1.-smoothstep(vec2(.004),vec2(.008)+pix*.58,distanceToJoint))*clamp(.012/pix,0.,1.);
        float nearView=1.-smoothstep(.12,.56,max(pix.x,pix.y));
        vec2 cell=floor(panelCoord);
        float aggregate=fract(sin(dot(cell,vec2(61.73,27.17)))*1359.72);
        diffuseColor.rgb*=1.+nearView*((aggregate-.5)*.055-.44*max(joint.x,joint.y));
      }else{
        // Match the low-elevation pigment multiplier of the opaque street
        // chunk from which these four faces were taken.
        diffuseColor.rgb*=.90052;
      }`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      if(panelCoord.x>1024.&&panelCoord.x<7680.){
        // RX-6 truncated cone: 0.91 in base, 0.46 in flat crown, 0.20 in
        // rise. Derive the shading normal without raising the walk surface.
        vec2 dx=dFdx(panelCoord),dy=dFdy(panelCoord);
        float footprint=max(length(dx),length(dy));
        float detail=1.-smoothstep(.11,.47,footprint);
        vec2 cell=fract(panelCoord+.5)-.5;
        float r=length(cell),crown=.23/1.66,base=.455/1.66;
        float aa=clamp(footprint*.5,.006,.14);
        float flank=smoothstep(crown-aa,crown+aa,r)*(1.-smoothstep(base-aa,base+aa,r));
        vec2 slope=(-.0003048/(base-crown))*cell/max(r,.0001)*flank*detail;
        vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);
        vec3 a=cross(py,normal),b=cross(normal,px);
        float det=dot(px,a);
        if(abs(det)>1.e-15)normal=normalize(normal-(a*dot(slope,dx)+b*dot(slope,dy))/det);
      }`);
  };
  mat.customProgramCacheKey=()=>'scored-promenade-and-spear-paving-v4';
}

// The seeded sheet's red wash and green drying edge average .540 and .117.
// Trade ochre for slate along a nearly constant luminance axis. A little
// pigment settles on the cool rim, lifted from the interior of the stroke.
export const pavingPigment={
  mean:[.540,.117],wash:[.20,-.02,-.39],rim:[.085,.062,.026],
  // Full strength to 25 m, gone by 40 m, inside both opening arcs.
  distance:[1.5,2.4],footprint:[.024,.095],
} as const;

// Inside landscape's existing pigment pass, before rain, night and haze.
// The bend uses only the ground position. A change of mip level must not
// shift the edge. Take gradients before the coverage and material branches.
export const promenadeGlaze=`
  vec2 quay=harborPosition.xz;
  vec2 stroke=vec2(dot(quay,vec2(1.09,.23)),dot(quay,vec2(-.37,1.73)));
  stroke+=vec2(.070,-.055)*sin(dot(quay,vec2(1.37,2.17)));
  vec2 strokeDx=dFdx(stroke),strokeDy=dFdy(stroke);
  float span=max(length(strokeDx),length(strokeDy));
  float cover=(1.-smoothstep(${pavingPigment.footprint},span))*(1.-smoothstep(${pavingPigment.distance},distance(cameraPosition,harborPosition)));
  // Skip tactile relief, Spear brick and tree grates in this shared draw.
  if(panelCoord.x<1024. && cover>0.){
    vec2 wash=textureGrad(pigmentSheet,stroke,strokeDx,strokeDy).rg-vec2(${pavingPigment.mean});
    vec3 tint=vec3(${pavingPigment.wash})*wash.r-vec3(${pavingPigment.rim})*wash.g;
    float neutral=min(gl_FragColor.r,min(gl_FragColor.g,gl_FragColor.b));
    gl_FragColor.rgb+=tint*neutral*cover*(1.-nightInk)*(1.-.75*rainOnStone)*(1.-smoothstep(.68,.94,value));
  }
`;
