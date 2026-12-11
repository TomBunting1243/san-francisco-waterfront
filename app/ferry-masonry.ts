// An illustrative ochre and slate wash for the Ferry Building's west stone.
// The two oblique projections cross the jambs and returns without restarting
// at a mesh boundary. Both use the existing sheet's red wash and green rim.
export const ferryPigment={
  broad:[[1.91,.39,1.74],[.23,2.79,-.27]],
  broken:[[-3.56,-.93,4.29],[.49,6.03,.65]],
  mean:[.540,.117],ochre:[.43,.28,.075],slate:[.09,.12,.17],rim:[.048,.04,.025],
  // Compress vertical reach so the F-line side window still sees the wash
  // while both opening arcs stay clear of it over the long west wing.
  vertical:1.85,distance:[1.6,3.15],footprint:[.028,.11],
} as const;

const {broad,broken,mean,ochre,slate,rim,vertical,distance,footprint}=ferryPigment;
function projection([u,v]:typeof broad|typeof broken){
  return `mat3x2(${u[0]},${v[0]},${u[1]},${v[1]},${u[2]},${v[2]})`;
}
export const ferryMasonryWash=`
  {
    // Gradients must be continuous across the material branch. Only the
    // marked triangles need projection, footprint and pigment samples.
    vec3 px=dFdx(harborPosition),py=dFdy(harborPosition);
    if(stoneWeight>0.){
      const mat3x2 pool=${projection(broad)},fleck=${projection(broken)};
      vec2 dx=pool*px,dy=pool*py;
      float span=max(length(dx),length(dy));
      vec3 offset=(cameraPosition-harborPosition)*vec3(1.,${vertical},1.);
      float reach=1.-smoothstep(${distance},length(offset));
      float amount=stoneWeight*reach*(1.-smoothstep(${footprint},span))*(1.-nightInk)*(1.-.65*rainOnStone);
      if(amount>0.){
        vec2 tide=textureGrad(pigmentSheet,pool*harborPosition,dx,dy).rg-vec2(${mean});
        float grain=textureGrad(pigmentSheet,fleck*harborPosition,fleck*px,fleck*py).r-${mean[0]};
        vec3 pigment=vec3(${ochre})*tide.r-vec3(${slate})*grain-vec3(${rim})*tide.g;
        gl_FragColor.rgb*=1.+amount*pigment*(1.-smoothstep(.68,.95,value));
      }
    }
  }
`;
