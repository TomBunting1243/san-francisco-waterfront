// World X/Z frame at Davis and Vallejo. W/N are west/inland metres.
// The two SFPUC standard-steel poles are 284290 (Vallejo) and 284301 (Davis).
// Use the municipal field's radial profile with a local, interpreted strength.
export const vallejoLightGLSL=`
float vallejoWeight(vec3 point){
  if(point.x<39.71 || point.x>40.91 || point.z< -7.19 || point.z> -6.12 ||
     point.y<-.09 || point.y>.012)return 0.;
  vec2 offset=point.xz-vec2(40.828,-6.234);
  vec2 wn=vec2(dot(offset,vec2(.45162579,-.89220746)),
               dot(offset,vec2(.89220746,.45162579)))/.06;
  return smoothstep(-3.45,-.35,wn.x)*(1.-smoothstep(4.,8.,wn.x))*
         smoothstep(-19.,-16.6,wn.y)*(1.-smoothstep(-5.7,-2.8,wn.y));
}
float vallejoPoleResponse(vec2 point){
  vec2 a=point-vec2(40.76112645,-6.41306827),b=point-vec2(39.61395031,-6.80599215);
  float d2=min(dot(a,a),dot(b,b));
  float reach=max(0.,1.-d2/5.06);
  return reach*reach/(1.+.85*d2);
}
vec3 vallejoSpill(vec3 point,vec3 albedo,float night){
  return (.035+.86*albedo)*vec3(1.,.73,.45)*(.24*night*vallejoPoleResponse(point.xz));
}
`;
