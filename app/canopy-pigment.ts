import * as THREE from 'three';

// A tile of overlapping, folded leaflets. Red stores opacity-weighted pigment,
// green and blue its two local slopes. Mipmaps average the marks as the tree recedes.
function leafLayer(lobed:boolean){
  const size=128,paint=new Float32Array(size*size).fill(.46);
  const coverageMask=new Float32Array(size*size);
  let state=514923;
  function random(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;}
  function index(x:number,y:number){return ((y+size)%size)*size+(x+size)%size;}
  function leaflet(cx:number,cy:number,angle:number,length:number,width:number,light:number){
    const cos=Math.cos(angle),sin=Math.sin(angle),reach=Math.ceil(length+2);
    for(let y=Math.floor(cy)-reach;y<=cy+reach;y++)for(let x=Math.floor(cx)-reach;x<=cx+reach;x++){
      const dx=x-cx,dy=y-cy,along=(dx*cos+dy*sin)/length;
      if(Math.abs(along)>=1)continue;
      const cross=(-dx*sin+dy*cos)/width;
      // Three pointed lobes around a midrib, with a smaller basal pair.
      const lobes=Math.max(1-Math.abs(along+.21)*2.9,.80-Math.abs(along-.28)*2.5,.49-Math.abs(along+.65)*3.6,.32*(1-along*along));
      const edge=(lobed?lobes:1-along*along)-Math.abs(cross);
      if(edge<=0)continue;
      const coverage=Math.min(1,edge*width),fold=.085*(1-Math.abs(cross))+(cross>0?.055:-.045);
      const i=index(x,y);
      paint[i]+=(light+fold-paint[i])*coverage;
      coverageMask[i]=Math.max(coverageMask[i],coverage);
    }
  }
  for(let i=0;i<109;i++){
    const x=random()*size,y=random()*size,angle=random()*Math.PI*2,light=.16+random()*.43;
    for(let j=0;j<3;j++)for(const side of [-1,1]){
      const turn=angle+side*(.56+random()*.46);
      const along=j*2.7,dx=x+Math.cos(angle)*along,dy=y+Math.sin(angle)*along;
      leaflet(dx+Math.cos(turn)*2.5,dy+Math.sin(turn)*2.5,turn,(lobed?3.6:3)+random()*(lobed?2.6:2.8),(lobed?2.8:1.2)+random()*(lobed?1.6:1.1),light+j*.022);
    }
  }
  const bytes=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=index(x,y),j=i*4;
    bytes[j]=Math.round(255*paint[i]);
    bytes[j+1]=Math.round(128+120*(paint[index(x+1,y)]-paint[index(x-1,y)]));
    bytes[j+2]=Math.round(128+120*(paint[index(x,y+1)]-paint[index(x,y-1)]));bytes[j+3]=Math.round(255*coverageMask[i]);
  }
  return bytes;
}

export function leafReliefTile(){
  const regular=leafLayer(false),plane=leafLayer(true);
  const bytes=new Uint8Array(regular.length+plane.length);
  bytes.set(regular);bytes.set(plane,regular.length);
  const tile=new THREE.DataArrayTexture(bytes,128,128,2);
  tile.wrapS=tile.wrapT=THREE.RepeatWrapping;tile.generateMipmaps=true;
  tile.minFilter=THREE.LinearMipmapLinearFilter;tile.magFilter=THREE.LinearFilter;tile.anisotropy=4;tile.needsUpdate=true;
  return tile;
}

// One repeated 3D swatch supplies the hollows between sprays at every viewing angle.
// Each texel stores density and its gradient so lighting requires a single lookup.
function sprayVolume(){
  const size=32,count=size**3,field=new Float32Array(count),rgba=new Uint8Array(count*4);
  const index=(x:number,y:number,z:number)=>((z+size)%size*size+(y+size)%size)*size+(x+size)%size;
  let state=94271;
  const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  for(const [step,weight] of [[8,.57],[4,.31],[2,.12]]){
    const n=size/step,grid=Float32Array.from({length:n**3},random);
    const sample=(x:number,y:number,z:number)=>grid[(z%n*n+y%n)*n+x%n];
    const fade=(t:number)=>t*t*(3-2*t);
    for(let z=0;z<size;z++)for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const a=Math.floor(x/step),b=Math.floor(y/step),c=Math.floor(z/step);
      const u=fade(x%step/step),v=fade(y%step/step),w=fade(z%step/step);
      let density=0;
      for(let k=0;k<2;k++)for(let j=0;j<2;j++)for(let i=0;i<2;i++)
        density+=sample(a+i,b+j,c+k)*(i?u:1-u)*(j?v:1-v)*(k?w:1-w);
      field[index(x,y,z)]+=weight*density;
    }
  }
  for(let z=0;z<size;z++)for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=4*index(x,y,z);
    rgba[i]=field[i/4]*255;
    const slope=(v:number)=>Math.round(255*THREE.MathUtils.clamp(.5+v*1.7,0,1));
    rgba[i+1]=slope(field[index(x+1,y,z)]-field[index(x-1,y,z)]);
    rgba[i+2]=slope(field[index(x,y+1,z)]-field[index(x,y-1,z)]);
    rgba[i+3]=slope(field[index(x,y,z+1)]-field[index(x,y,z-1)]);
  }
  const texture=new THREE.Data3DTexture(rgba,size,size,size);
  texture.format=THREE.RGBAFormat;texture.wrapS=texture.wrapT=texture.wrapR=THREE.RepeatWrapping;
  texture.generateMipmaps=true;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.magFilter=THREE.LinearFilter;texture.needsUpdate=true;
  return texture;
}

export function createCanopyMaterial(base:THREE.MeshStandardMaterial,sun:{value:THREE.Vector3}){
  const material=base.clone(),tile=leafReliefTile(),sprays=sprayVolume();
  material.alphaToCoverage=true;
  material.addEventListener('dispose',()=>{tile.dispose();sprays.dispose();});
  material.onBeforeCompile=shader=>{
    shader.uniforms.leafPigment={value:tile};shader.uniforms.sprayField={value:sprays};shader.uniforms.leafSun=sun;
    shader.vertexShader='attribute float foliageMask; varying float leafWeight; varying vec3 leafPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nleafPosition=position;leafWeight=foliageMask;');
    shader.fragmentShader='uniform highp sampler3D sprayField; uniform highp sampler2DArray leafPigment; uniform vec3 leafSun; varying float leafWeight; varying vec3 leafPosition;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 spraySlope=vec3(0.);
      vec3 skyWash=vec3(.13,.16,.095);
      float skyWeight=leafWeight;
      if(leafWeight>0.&&leafWeight<.1){
        // The same mipmapped 3-D density swatch describes pits and irregular
        // vertical strands. Their world-space axes follow this upright trunk.
        vec3 here=leafPosition;
        float footprint=max(length(dFdx(here)),length(dFdy(here)));
        float detail=1.-smoothstep(.0014,.005,footprint);
        if(detail>0.){
          vec4 pits=texture(sprayField,here*vec3(49.,65.,51.));
          float grain=texture(sprayField,vec3(213.*here.x+57.*here.y,48.*here.y,209.*here.z-40.*here.y)+vec3(.37*pits.r,0.,.4)).r;
          float cavity=smoothstep(.28,.63,pits.r);
          diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.66,.58,.53),vec3(1.22,1.17,1.06),cavity)*
            (.74+.52*smoothstep(.32,.67,grain)),detail);
          spraySlope=(pits.gba-.5)*detail*.38;
        }
      }else if(leafWeight>.1){
        // Shallow, ascending fans of leaves follow the boughs. The packed
        // gradient is transformed by the same chart as the density sample.
        vec3 sprayChart=vec3(leafPosition.x*2.9,leafPosition.y*6.4-leafPosition.x*1.1-leafPosition.z*.8,leafPosition.z*3.2);
        float plane=1.-step(.025,abs(leafWeight-224./255.));
        vec4 layer=texture(sprayField,mix(leafPosition*4.2,sprayChart,plane));
        float density=layer.r-.50;
        vec3 slope=layer.gba-.5;
        spraySlope=mix(slope,vec3(.69*slope.x-.26*slope.y,1.52*slope.y,.76*slope.z-.19*slope.y),plane)*step(.8,leafWeight);
        vec3 leafFacing=inverseTransformDirection(normalize(vNormal),viewMatrix);
        vec3 orientation=abs(leafFacing);
        vec2 chart=orientation.y>max(orientation.x,orientation.z)?leafPosition.xz:
          (orientation.x>orientation.z?leafPosition.zy:leafPosition.xy);
        float frequency=mix(8.7,7.2,plane);
        vec4 mark=texture(leafPigment,vec3(chart*frequency,plane));
        float fiber=mark.r-.46;
        float fold=dot(mark.gb-vec2(.5),leafSun.xz);
        float strength=leafWeight>.8?1.:.28;
        diffuseColor.rgb*=1.+(density*.98+fiber*.65+fold*.55)*strength;
        diffuseColor.rgb*=mix(vec3(.90,1.01,1.06),vec3(1.12,1.02,.94),smoothstep(-.19,.23,density)*strength);
        // Thin the contour only where the drawn leaflets remain at least a pixel across.
        // Coverage is fixed to the crown and filtered by MSAA. The distant skyline stays solid.
        float pixelSpan=max(length(dFdx(leafPosition)),length(dFdy(leafPosition)));
        float footprint=pixelSpan*frequency*128.;
        float visibleLeaves=1.-smoothstep(1.8,4.5,footprint);
        float edge=1.-smoothstep(.14,.67,abs(dot(normalize(vNormal),normalize(vViewPosition))));
        float resolvedSprays=1.-smoothstep(.013,.040,pixelSpan);
        float gap=density+(mark.a-.43)*.30*visibleLeaves;
        float cover=smoothstep(-.16,-.055,gap);
        diffuseColor.a=mix(1.,cover,edge*resolvedSprays*step(.8,leafWeight)*(1.-plane));
        if(diffuseColor.a<.30)discard;
        diffuseColor.rgb+=vec3(.018,.014,.002)*max(0.,fiber+fold)*strength;
        if(abs(leafWeight-228./255.)<.5/255.){
          // Keep the ordinary plane transmission outside close daylight.
          // The existing 3D relief and lobe normals shape warm edges over cool hollows.
          skyWeight=224./255.;
          // A gradual footprint falloff keeps nearly edge-on leaves from flashing.
          float reach=(1.-smoothstep(1.1,2.2,length(vViewPosition)))/(1.+128.*pixelSpan);
          float pool=smoothstep(-.14,.17,.45*density+dot(.16*leafFacing-.80*spraySlope,leafSun)+.12*leafSun.y);
          skyWash+=mix(vec3(-.042,-.028,.018),vec3(.210,.140,.015),pool)*reach*max(leafSun.y,0.);
        }
      }`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      normal=normalize(normal-mat3(viewMatrix)*spraySlope*.86);`).replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      #if NUM_HEMI_LIGHTS > 0
        if(leafWeight>.1){
          // Light also passes through a leaf. Let the hemisphere illuminate the undersides
          // of twig fans without spending another light or shadow sample on the crown.
          float lower=1.-smoothstep(-.48,.69,inverseTransformDirection(normal,viewMatrix).y);
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*hemisphereLights[0].skyColor*
            skyWash*lower*skyWeight;
        }
      #endif`);
  };
  material.customProgramCacheKey=()=>'waterfront-leaf-relief-v5|ferry-sky-wash-v1';
  return material;
}
