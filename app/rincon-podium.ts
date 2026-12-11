import * as THREE from 'three';
import {StreetAssembly} from './street-amenities.ts';

type Point=[number,number];
const bronze='#47534a',ink='#4e4538',stone='#b9af9d',gold='#efb849';

// Michael Manwaring's view podium, SF Arts Commission 1995.17. The cast
// and the opening below the counter are also visible in Tony Webster's
// 2011 street photograph (Commons 46134141). Local metres, facing the reader.
export function riverValleyPodium(){
  const stand=new StreetAssembly();
  // The left block steps twice down to a narrow toe. The far end floats
  // clear of the paving, with the panel supported along its entire width.
  stand.box(-1.04,.085,0,.32,.17,.72,stone);
  stand.box(-.45,.085,-.073,.86,.17,.574,'#958b7b');
  stand.box(-.76,.33,0,1.48,.32,.72,stone);
  stand.box(0,.615,0,3,.25,.72,stone);
  stand.box(-1.17,.945,0,.66,.41,.72,stone);
  stand.box(1.38,.945,0,.24,.41,.72,stone);

  // Section through the long recess. Extrude the inclined back and rear
  // lip together so there is no daylight under the illustrated panel.
  const section=new THREE.Shape();
  section.moveTo(-.29,.74);section.lineTo(.22,1.12);section.lineTo(.22,1.15);
  section.lineTo(.36,1.15);section.lineTo(.36,.74);section.closePath();
  stand.add(new THREE.ExtrudeGeometry(section,{depth:2.1,bevelEnabled:false}),stone,-.84,0,0).rotation.y=Math.PI/2;
  stand.box(.21,.744,.314,2.08,.008,.092,ink);
  stand.box(.21,.749,.315,2.05,.004,.075,gold);

  // Hand-drawn ink shapes on the sloping ochre strip. Small picture fields
  // flank an open center of mammoths, grazing animals and a browsing camel.
  const panel=new StreetAssembly(),slate='#616864',mist='#dfd6bd',shade='#878b80';
  function patch(x:number,y:number,w:number,h:number,points:Point[],color:string,z=.006){
    const shape=new THREE.Shape(points.map(([u,v])=>new THREE.Vector2(u*w,v*h)));
    panel.add(new THREE.ShapeGeometry(shape),color,x,y,z);
  }
  function field(x:number,y:number,w:number,h:number,color:string,z:number){
    panel.add(new THREE.PlaneGeometry(w,h),color,x,y,z);
  }
  field(0,.317,2.095,.632,'#5b5141',.001);
  field(0,.317,2.065,.61,gold,.003);
  for(const x of [-.897,-.638,.638,.897])field(x,.39,.244,.444,x<0?mist:'#c5c9be',.005);
  for(const [x,flip] of [[-.897,1],[-.638,-1],[.638,1],[.897,-1]]){
    const left=x-flip*.122;
    patch(left,.168,.244*flip,.444,[[0,0],[1,0],[1,.45],[.8,.4],[.63,.61],[.42,.30],[.25,.46],[0,.32]],shade,.007);
    patch(left,.168,.244*flip,.444,[[0,0],[1,0],[1,.18],[.71,.24],[.58,.19],[.33,.33],[.24,.26],[0,.37]],slate,.009);
    for(const [u,v] of [[.08,.73],[.39,.82],[.28,.11]])
      patch(left+.244*flip*u,.168+.444*v,.114*flip,.024,[[0,0],[.46,1],[1,.54]],v<.2?mist:shade,.011);
  }
  patch(-1.019,.168,.244,.444,[[0,0],[.3,.29],[.38,.12],[.63,.47],[.93,.08],[1,0]],'#494f4b',.013);
  patch(.516,.168,.244,.444,[[.2,1],[.41,.68],[.79,.47],[.37,.33],[.12,0],[.26,0],[.48,.26],[.95,.46],[.53,.73],[.27,1]],'#f7e4bd',.013);
  const mammoth:Point[]=[[0,.28],[.08,.64],[.29,.85],[.57,.90],[.78,.82],[.87,.60],[.94,.19],[1,.14],
    [.96,.05],[.88,.10],[.78,.43],[.68,.4],[.7,.02],[.56,0],[.47,.30],[.25,.30],[.18,0],[.06,0],[.08,.29]];
  for(const [x,y,w,h] of [[-.49,.35,.18,.17],[-.14,.37,-.15,.22],[.43,.43,-.19,.16]]){
    patch(x,y,w,h,mammoth,slate);
    patch(x,y,w,h,[[.44,.75],[.68,.83],[.78,.56],[.60,.36]],shade,.008);
    patch(x,y,w,h,[[.7,.48],[1,.31],[1.14,.39],[1.04,.24],[.81,.29]],'#fff0c7',.010);
  }
  const grazer:Point[]=[[0,.22],[.12,.6],[.38,.66],[.60,.57],[.80,.61],[.94,.38],[1,.10],[.85,.12],[.70,.27],
    [.68,0],[.59,0],[.54,.32],[.27,.32],[.2,.01],[.10,0],[.15,.35]];
  for(const [x,y,w] of [[-.43,.18,.185],[.25,.15,-.16],[.46,.22,-.166]])patch(x,y,w,.174,grazer,slate);
  patch(-.074,.265,.222,.308,[[0,.28],[.16,.51],[.30,.66],[.45,.65],[.59,.53],[.69,.56],[.77,.86],[.76,1],[1,.90],
    [.99,.83],[.83,.83],[.77,.48],[.69,.34],[.72,0],[.64,.02],[.57,.32],[.28,.34],[.19,0],[.12,.02],[.2,.36]],slate);
  for(const [i,char] of [...'20,000YEARSAGO'].entries())
    panel.label(char,(i-6.5)*.151,.056,.008,.046,ink);
  const slope=Math.atan2(.51,.38);
  for(const part of panel.parts){
    part.position.applyAxisAngle(new THREE.Vector3(1,0,0),-slope);
    part.position.x+=.21;part.position.y+=.74;part.position.z+=.29;
    part.rotation.x=-slope;stand.parts.push(part);
  }

  // Letter the large initial and first phrase. Broken ink strokes stand
  // in for the finer incised lines in the close photograph.
  stand.label('S',-1.285,.615,.363,.19,ink);
  stand.label('AN FRANCISCO WAS AN ANCIENT RIVER VALLEY',-.255,.603,.363,.058,ink);
  for(const [x,w] of [[.84,.26],[1.225,.405]])stand.box(x,.63,.361,w,.012,.002,'#847a68');
  for(const [row,words] of [[.13,.26,.14,.32,.14,.12],[.27,.165,.22,.16,.285]].entries()){
    let x=-1.35;
    for(const width of words){
      stand.box(x+width/2,.463-.12*row,.361,width,.012,.002,'#847a68');
      x+=width+.033;
    }
  }

  // Hollow patinated skull on the broad shoulder. The cheek and brow
  // enclose an open socket, with two curved teeth separated in depth.
  const skull=new THREE.Shape();
  skull.moveTo(-.18,.042);skull.lineTo(-.086,.144);skull.quadraticCurveTo(.014,.22,.121,.161);
  skull.lineTo(.154,.14);skull.lineTo(.082,.096);skull.lineTo(.02,.083);
  skull.lineTo(-.025,.033);skull.lineTo(-.121,.014);skull.closePath();
  const eye=new THREE.Path();eye.absellipse(-.025,.123,.045,.029,.14,Math.PI*2+.14,false,-.38);
  skull.holes.push(eye);
  stand.add(new THREE.ExtrudeGeometry(skull,{depth:.117,bevelEnabled:true,bevelSize:.008,bevelThickness:.012,bevelSegments:1,curveSegments:5}),
    bronze,-1.115,1.15,-.055);
  stand.box(-1.098,1.167,.003,.27,.034,.11,'#41463b');
  for(const z of [-.045,.054]){
    const tooth=new THREE.QuadraticBezierCurve3(new THREE.Vector3(-1.03,1.30,z),new THREE.Vector3(-.962,1.26,z),new THREE.Vector3(-.959,1.17,z));
    stand.add(new THREE.TubeGeometry(tooth,6,.014,6,false),'#726247',0,0,0);
  }
  const podium=stand.bake('20,000 Years Ago · Rincon Park');
  // 2023 USGS B23 returns in the seawall frame. Center .378 units inland
  // from the cap, 1.15 m above local paving. Keep the fixed terrace datum.
  podium.position.set(-34.70334,.110,.90413);
  podium.rotation.y=Math.PI+Math.atan2(1.48405,12.10);
  podium.scale.setScalar(.06);
  return podium;
}
