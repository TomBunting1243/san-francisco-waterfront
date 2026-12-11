import * as THREE from 'three';

// Foodwise's Group Visits and Seasonal Spotlight photographs document the
// market setting. The pair, fruit and gesture are illustrative. All distances
// here are scene units relative to the middle crate, on a level front pitch.
const V=THREE.Vector3;
const ease=THREE.MathUtils.smoothstep;
export const exchangePeriod=12;
export const exchangePitch=-2.23;
const exchangeFeet={seller:[.016,.042],visitor:[-.016,-.058]} as const;

// Reverse the same short walk when the cart comes back. One sole stays
// planted while the other passes it and settles at the next contact.
type Approach={progress:number;sellerX:number;sellerZ:number};
function stance(target:THREE.Vector3,seller:boolean,approach?:Approach){
  const start=seller?new V(approach?.sellerX,0,approach?.sellerZ):new V(-.030,0,-.115);
  const steps=seller?5:2;
  const at=(approach?.progress??1)*(steps+1);
  const soles=[-1,1].map((side,i)=>{
    const stride=Math.min(steps,i+2*Math.max(0,Math.floor((at-i)/2)));
    const u=ease(at,stride,stride+1);
    const along=THREE.MathUtils.lerp(Math.max(0,stride-1),Math.min(steps,stride+1),u)/steps;
    return start.clone().lerp(target,along).add(new V(side*.007,.004*Math.sin(Math.PI*u),side*.003));
  });
  const hip=soles[0].clone().lerp(soles[1],.5).setY(.041);
  return {soles,hip};
}

function arm(shoulder:THREE.Vector3,hand:THREE.Vector3,side:number,back:number){
  // A two-link solve keeps the palm on its target through both transfers.
  // Bend out of the body and back from the crate, including at the low rest.
  const axis=hand.clone().sub(shoulder),distance=axis.length();
  axis.normalize();
  const bend=new V(side,-.54,back*.8);
  bend.addScaledVector(axis,-bend.dot(axis)).normalize();
  const elbow=shoulder.clone().lerp(hand,.5)
    .addScaledVector(bend,Math.sqrt(Math.max(0,.0205**2-(distance/2)**2)));
  return {shoulder,elbow,hand};
}

export function marketExchangePose(seconds:number,rest:THREE.Vector3,approach?:Approach){
  // Start at the offer so a quiet first frame also tells the story.
  const t=approach?0:((seconds+3.4)%exchangePeriod+exchangePeriod)%exchangePeriod;
  const pulse=(a:number,b:number,c:number,d:number)=>ease(t,a,b)-ease(t,c,d);
  const offer=pulse(1.55,2.95,8.1,9.7),inspect=pulse(3.95,5.28,6.1,7.35);
  const turn=pulse(5.05,5.78,6.05,6.85);
  const fruit=rest.clone();
  fruit.x+=-.006*inspect+.005*turn;
  fruit.y+=.007*offer+.003*inspect+.0008*turn;
  fruit.z-=.008*pulse(1.95,2.95,8.1,9.2)+.010*inspect;
  function figure(seller:boolean){
    const sign=seller?1:-1,side=-sign;
    const [x,z]=seller?exchangeFeet.seller:exchangeFeet.visitor;
    const reach=seller?pulse(.35,1.45,3.7,4.75)+pulse(6.45,7.48,9.85,10.95):pulse(2.1,3.18,7.8,8.95);
    const lean=seller?pulse(.05,1.25,3.6,5)+pulse(6.1,7.4,9.95,11.55):pulse(1.66,3.05,8.15,9.5);
    const nod=seller?pulse(5.2,5.56,5.65,6.05):pulse(9.1,9.49,9.52,10.1);
    const {soles,hip}=stance(new V(rest.x+x,0,rest.z+z),seller,approach);
    const neck=hip.clone().add(new V(-sign*.002*lean,.037-.001*lean,-sign*(.002+.005*lean)));
    const head=neck.clone().add(new V(-sign*.001,.014-.002*nod,-sign*(.001+.002*nod)));
    const watch=.06+.35*(1-offer)+.29*nod-.26*inspect;
    const shoulder=neck.clone().add(new V(side*.0105,-.005,0));
    const idle=shoulder.clone().add(new V(side*.012,-.019,-sign*.006));
    const palm=fruit.clone().add(new V(0,-.001,sign*.010));
    const free=neck.clone().add(new V(-side*.0105,-.005,0));
    const reply=seller?pulse(4.48,5.2,5.88,6.78):pulse(.3,1.18,1.49,2.64);
    const relaxed=free.clone().add(new V(-side*.004,-.038+.009*reply,-sign*(.004+.003*reply)));
    // Lift the hand before crossing the near rim, then settle onto the fruit.
    const hand=idle.clone().lerp(palm,reach);
    hand.z=THREE.MathUtils.lerp(idle.z,palm.z,reach*(.22+.78*reach));
    hand.y+=.013*Math.sin(Math.PI*reach);
    return {soles,hip,neck,head,watch,reach,active:arm(shoulder,hand,side,sign),
      other:arm(free,relaxed,-side,sign)};
  }
  return {fruit,seller:figure(true),visitor:figure(false)};
}

// Reserve a contiguous slice of the existing two batches. Reposing must not
// rewrite the rest of the market, touch its colors or add another draw.
export function addMarketExchange(boxes:THREE.InstancedMesh,rounds:THREE.InstancedMesh,
  site:{x:number;y:number;z:number},rest:THREE.Vector3,seconds:number,approach?:Approach){
  const firstBox=boxes.count,firstRound=rounds.count;
  const dummy=new THREE.Object3D(),up=new V(0,1,0),direction=new V(),tint=new THREE.Color();
  let box=firstBox,round=firstRound,initial=true;
  function piece(mesh:THREE.InstancedMesh,p:THREE.Vector3,w:number,h:number,d:number,color:string,
    axis?:THREE.Vector3){
    const index=mesh===boxes?box++:round++;
    dummy.position.copy(p).add(site);
    dummy.scale.set(w,h,d);
    if(axis)dummy.quaternion.setFromUnitVectors(up,axis);
    else dummy.quaternion.identity();
    dummy.updateMatrix();
    mesh.setMatrixAt(index,dummy.matrix);
    if(initial)mesh.setColorAt(index,tint.set(color));
  }
  function stroke(a:THREE.Vector3,b:THREE.Vector3,w:number,d:number,color:string,mesh=boxes){
    direction.subVectors(b,a);
    const length=direction.length();
    piece(mesh,a.clone().lerp(b,.5),w,mesh===rounds?length*1.36:length+.001,d,color,direction.normalize());
  }
  function draw(time:number){
    box=firstBox;round=firstRound;
    const {seller,visitor,fruit}=marketExchangePose(time,rest,approach);
    for(const actor of [seller,visitor]){
      const {soles,hip,neck,head,watch,active,other}=actor;
      const vendor=actor===seller,sign=vendor?1:-1;
      const coat=vendor?'#587567':'#b65f45',skin=vendor?'#ac7353':'#d69d76';
      for(const [i,sole] of soles.entries()){
        const side=i*2-1;
        piece(boxes,sole.clone().add(new V(0,.002,-sign*.002)),.009,.004,.014,'#394748');
        stroke(sole.clone().setY(sole.y+.003),hip.clone().add(new V(side*.007,.002,side*.003)),.008,.009,'#485764');
      }
      stroke(hip,neck,.036,.028,coat,rounds);
      stroke(neck,head,.010,.010,skin);
      piece(rounds,head,.022,.026,.022,skin);
      piece(rounds,head.clone().add(new V(0,.006,sign*.002)),.024,.016,.023,vendor?'#bd945c':'#664635');
      // Inclined brim, swept fringe and nose make the direction of each
      // glance readable from the aisle, even without painted facial detail.
      const tilt=new V(0,Math.cos(watch),-sign*Math.sin(watch));
      piece(rounds,head.clone().addScaledVector(tilt,.006),vendor ? .033 : .024,.006,vendor ? .037 : .025,
        vendor?'#d8b679':'#664635',tilt);
      piece(rounds,head.clone().add(new V(-sign*.003,-.009*Math.sin(watch),-sign*.008)),.005,.005,.006,skin);
      for(const {shoulder,elbow,hand} of [active,other]){
        stroke(shoulder,elbow,.009,.010,coat);
        stroke(elbow,hand,.007,.007,vendor?'#cbac7d':coat);
        piece(rounds,hand,.011,.009,.011,skin);
      }
    }
    piece(rounds,fruit,.016,.014,.014,'#ed9336');
    piece(rounds,fruit.clone().add(new V(.003,.0065,0)),.010,.003,.006,'#506a3e');
  }
  draw(seconds);initial=false;
  boxes.count=box;rounds.count=round;
  return (time:number)=>{
    draw(time);
    for(const mesh of [boxes,rounds]){
      const start=mesh===boxes?firstBox:firstRound,end=mesh===boxes?box:round;
      const matrix=mesh.instanceMatrix;
      // Preserve a pending full upload if the market has been off camera.
      if(!matrix.updateRanges.length)matrix.addUpdateRange(start*16,(end-start)*16);
      matrix.needsUpdate=true;
    }
  };
}
