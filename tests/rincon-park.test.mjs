import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {cupidsSpan,knollHeight,rinconGrass,rinconKnoll,rinconPoint,rinconUplights} from '../app/rincon-park.ts';

const art=cupidsSpan(),hill=new THREE.Mesh(rinconKnoll());
art.updateMatrixWorld(true);
const byName=name=>art.getObjectByName(name);
const foot=(mesh,t)=>new THREE.Vector3(0,(t-.5)*mesh.geometry.parameters.height,0).applyMatrix4(mesh.matrixWorld);
const shaft=byName('Continuous stainless steel shaft'),buried=foot(shaft,0),tip=foot(shaft,1);
const axis=new THREE.Line3(buried,tip),bounds=m=>new THREE.Box3().setFromObject(m,true);

test('the slope-shaped knoll supports the same point heights used by planted pieces and people',()=>{
  for(const q of [[350,222],[376,213],[396,236],[424,221],[474,230],[502,219],[556,225],[457,190],[432,164],[438,246]]){
    const [x,z]=rinconPoint(...q),ground=knollHeight(x,z);
    const hit=new THREE.Raycaster(new THREE.Vector3(x,2,z),new THREE.Vector3(0,-1,0)).intersectObject(hill)[0];
    assert.ok(hit&&Math.abs(ground-hit.point.y)<.00002,'shared lawn surface '+q);
  }
  assert.ok(knollHeight(...rinconPoint(432,173))-knollHeight(...rinconPoint(432,245))>.066);
});
test('the diagonal steel shaft emerges from the turf and both cable ends seat on the same nock',()=>{
  assert.ok(buried.y<knollHeight(buried.x,buried.z)-.04);
  assert.ok(Math.hypot(tip.x-buried.x,tip.z-buried.z)>.46);
  const left=foot(byName('Low tension cable'),1),right=foot(byName('High tension cable'),1);
  assert.ok(left.distanceTo(right)<.00001);
  assert.ok(left.distanceTo(tip)<.006,'the steel core ends at the nock');
  assert.ok(axis.closestPointToPoint(left,true,new THREE.Vector3()).distanceTo(left)<.00001);
  for(const t of [.23,.42,.62]){
    const p=foot(shaft,t);assert.ok(p.y>knollHeight(p.x,p.z)+.14);
  }
});
test('four separated banks of ribbed red feathers sit above the unequal gold arcs',()=>{
  const low=bounds(byName('Low returning bow limb')),high=bounds(byName('High swept bow limb'));
  assert.ok(low.max.y-art.position.y<.36 && high.max.y-low.max.y>.55 && tip.y-high.max.y>.18);
  const vanes=art.getObjectsByProperty('name','Ribbed red fletching');
  assert.equal(vanes.length,4);
  const directions=[];
  for(const vane of vanes){
    const b=bounds(vane);
    assert.ok(b.min.y>art.position.y+.55&&b.min.y<art.position.y+.65&&b.max.y>art.position.y+1.06);
    const p=vane.geometry.getAttribute('position'),radial=new THREE.Vector3();
    let width=0,beyond=0;
    const direction=tip.clone().sub(buried).normalize();
    for(let i=0;i<p.count;i++){
      const q=new THREE.Vector3().fromBufferAttribute(p,i).applyMatrix4(vane.matrixWorld);
      const extension=q.clone().sub(tip).dot(direction);
      q.sub(axis.closestPointToPoint(q,false,new THREE.Vector3()));
      beyond=Math.max(beyond,extension);
      if(extension>.045)assert.ok(q.length()>.048,'open V above the wire');
      width=Math.max(width,q.length());radial.add(q);
    }
    assert.ok(width>.095&&width<.125);
    assert.ok(beyond>.058&&beyond<.094);
    directions.push(radial.normalize());
    const n=vane.geometry.getAttribute('normal');
    assert.ok(Array.from({length:n.count},(_,i)=>new THREE.Vector3().fromBufferAttribute(n,i).length()).every(x=>x>.97));
    const half=n.count/2;
    assert.ok(new THREE.Vector3().fromBufferAttribute(n,22).dot(new THREE.Vector3().fromBufferAttribute(n,22+half))<-.98);
  }
  for(const d of directions){
    assert.equal(directions.filter(v=>v.dot(d)<-.92).length,1,'opposed vane');
    assert.equal(directions.filter(v=>Math.abs(v.dot(d))<.2).length,2,'two transverse vanes');
  }
});

test('the buried center stays under the crest and each cable seats inboard of a rolled gold end',()=>{
  const grip=byName('Buried bow grip'),g=grip.geometry.attributes.position;
  for(let i=0;i<g.count;i++){
    const p=new THREE.Vector3().fromBufferAttribute(g,i).applyMatrix4(grip.matrixWorld);
    assert.ok(p.y<knollHeight(p.x,p.z)-.025,'buried extrapolation stays below turf');
  }
  for(const [limb,cable,side] of [['Low returning bow limb','Low tension cable',-1],['High swept bow limb','High tension cable',1]]){
    const member=byName(limb),wire=byName(cable),end=foot(wire,0);
    const x=art.worldToLocal(end.clone()).x;
    const p=member.geometry.attributes.position;
    let beyond=0;
    for(let i=0;i<p.count;i++)beyond=Math.max(beyond,side*(p.getX(i)-x));
    assert.ok(beyond>.14&&beyond<.26,'projecting end beyond each cable');
    const along=foot(wire,1).sub(end).normalize();
    const surface=new THREE.Raycaster(end.clone().addScaledVector(along,.035),along.negate(),0,.035).intersectObject(member)[0];
    assert.ok(surface&&surface.distance>.017,'cable emerges through the top of the cast');
  }
  const pos=hill.geometry.attributes.position,col=hill.geometry.attributes.color;
  const low=new THREE.Color(),high=new THREE.Color();
  low.setRGB(1,1,1);high.setRGB(0,0,0);
  for(let i=0;i<pos.count;i++){low.r=Math.min(low.r,col.getX(i));high.r=Math.max(high.r,col.getX(i));}
  assert.ok(high.r-low.r>.15,'contrast between worn crest and outer grass');
});

test('each terminal rolls into a thin lip above the deeply scooped underside',()=>{
  for(const [name,start,inward] of [
    ['Low returning bow limb',[-1.30,.122,.009],[.12,.054,0]],
    ['High swept bow limb',[1.336,.83,-.070],[-.116,.008,0]],
  ]){
    const cast=byName(name),tip=new THREE.Vector3(...start),t=new THREE.Vector3(...inward).normalize();
    const up=new THREE.Vector3(-t.y,t.x,0).multiplyScalar(Math.sign(t.x));
    function probe(p,d){
      const direction=d.clone().transformDirection(art.matrixWorld);
      const ray=new THREE.Raycaster(art.localToWorld(p),direction,0,.4);
      const hit=ray.intersectObject(cast)[0];assert.ok(hit,'solid return at '+name);
      return hit;
    }
    function section(station){
      const p=tip.clone().addScaledVector(t,station);
      const top=probe(p.clone().addScaledVector(up,.2),up.clone().negate());
      const bottom=probe(p.clone().addScaledVector(up,-.2),up);
      const depth=.4-top.distance-bottom.distance;
      function radius(f){
        const start=art.worldToLocal(top.point.clone()).addScaledVector(up,-depth*f);
        start.z+=.2;
        return .2-probe(start,new THREE.Vector3(0,0,-1)).distance;
      }
      return {depth,radius};
    }
    const nose=section(.006),lip=section(.025),shoulder=section(.105);
    assert.ok(nose.depth<lip.depth&&lip.depth>.030&&lip.depth<.043);
    assert.ok(shoulder.depth>lip.depth*1.8);
    assert.ok(shoulder.radius(.20)>shoulder.radius(.70)+.009,'recess below the rounded edge');
  }
});

test('three grounded uplights produce separate lawn pools and a grazing highlight on the near bow',()=>{
  const turf=hill.geometry.getAttribute('signLight');
  assert.equal(turf.normalized,true);
  const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
  function lawnAt(x,z){
    ray.set(new THREE.Vector3(x,2,z),down);
    const hit=ray.intersectObject(hill)[0];assert.ok(hit,'fixture and spill stay inside surveyed lawn');
    const {a,b,c}=hit.face,w=hit.barycoord;
    return {y:hit.point.y,light:turf.getX(a)*w.x+turf.getX(b)*w.y+turf.getX(c)*w.z};
  }
  const lights=rinconUplights().getObjectsByProperty('name','Lawn uplight lens').map(m=>m.getWorldPosition(new THREE.Vector3()));
  assert.equal(lights.length,3);
  for(const p of lights){
    const grass=lawnAt(p.x,p.z);
    assert.ok(p.y>grass.y&&p.y-grass.y<.005&&grass.light>.13);
  }
  const gap=lights[0].clone().lerp(lights[1],.5);
  assert.ok(lawnAt(gap.x,gap.z).light<.015);
  function levels(m){
    const n=new THREE.Matrix3().getNormalMatrix(m.matrixWorld),g=m.geometry;
    return Array.from({length:g.attributes.position.count},(_,i)=>m.userData.uplight(
      new THREE.Vector3().fromBufferAttribute(g.attributes.position,i).applyMatrix4(m.matrixWorld),
      new THREE.Vector3().fromBufferAttribute(g.attributes.normal,i).applyNormalMatrix(n)));
  }
  const near=levels(byName('Low returning bow limb')),far=levels(byName('High swept bow limb'));
  assert.ok(Math.max(...near)>1.2&&Math.min(...near)<.04);
  assert.ok(Math.max(...near)>4*Math.max(...far));
  assert.ok(Math.max(...levels(shaft))>.1&&Math.max(...levels(byName('Ribbed red fletching')))>.12);
});

test('the Rincon seawall posts stand on the ledge and its vertical balusters leave openings',async()=>{
  const {rinconSeawall}=await import('../app/rincon-seawall.ts');
  const group=rinconSeawall();group.updateMatrixWorld(true);
  const rail=group.getObjectByName('Rincon concrete seawall railing');
  const ledge=group.getObjectByName('Rincon seawall footing ledge');
  const ray=new THREE.Raycaster(),p=new THREE.Vector3(),pos=rail.geometry.attributes.position;
  const feet=new Set();
  for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i).applyMatrix4(rail.matrixWorld);
    if(Math.abs(p.y-.110)>.00001)continue;
    const key=p.x.toFixed(5)+','+p.z.toFixed(5);
    if(feet.has(key))continue;
    feet.add(key);ray.set(p.clone().add(new THREE.Vector3(0,.03,0)),new THREE.Vector3(0,-1,0));
    const support=ray.intersectObject(ledge)[0];
    assert.ok(support&&Math.abs(support.point.y-p.y)<.00001);
  }
  assert.equal(feet.size,320);
  const d=new THREE.Vector3(0,0,1).transformDirection(rail.matrixWorld);
  function crosses(x,y){
    ray.set(rail.localToWorld(new THREE.Vector3(x,y,-.04)),d);
    return ray.intersectObject(rail).length>0;
  }
  assert.ok(crosses(.080,.060)&&crosses(.080,.014));
  let runs=0,last=false;
  for(let x=.017;x<.155;x+=.0005){
    const solid=crosses(x,.034);
    if(solid&&!last)runs++;
    last=solid;
  }
  assert.equal(runs,8);
});

test('the river valley display faces the public walk and leaves the cantilever and bronze eye open',async()=>{
  const {rinconSeawall}=await import('../app/rincon-seawall.ts');
  const group=rinconSeawall();group.updateMatrixWorld(true);
  const podium=group.getObjectByName('20,000 Years Ago · Rincon Park');
  assert.ok(podium,'historic view podium');
  const bounds=new THREE.Box3().setFromObject(podium,true);
  assert.ok(Math.abs(bounds.min.y-.110)<1e-6);
  assert.ok(bounds.max.y>.189&&bounds.max.y<.196);
  assert.ok(Math.abs(podium.position.x+34.70334)<.001&&Math.abs(podium.position.z-.90413)<.001);
  const front=new THREE.Vector3(0,0,1).transformDirection(podium.matrixWorld);
  assert.ok(front.z<-.99&&front.x<-.11);
  const ray=(x,y)=>new THREE.Raycaster(podium.localToWorld(new THREE.Vector3(x,y,1)),front.clone().negate())
    .intersectObject(podium)[0];
  assert.ok(ray(-1.02,.08)&&ray(-.46,.31));
  assert.ok(!ray(.75,.31)&&!ray(-1.4,.09),'clear beneath the right span and overhanging left end');
  assert.ok(!ray(-1.14,1.275)&&ray(-1.14,1.20),'open socket above the jaw');
  const lower=ray(.12,.82),upper=ray(.12,1.07);
  assert.ok(upper.distance-lower.distance>.018&&upper.distance-lower.distance<.024);
  assert.ok(lower.face.normal.y>.75&&lower.face.normal.z>.5,'panel tilts up toward readers');
  const color=podium.geometry.getAttribute('color'),i=lower.face.a;
  assert.ok(color.getX(i)>.60&&color.getY(i)>.28&&color.getZ(i)<.15);
  for(const x of [-.8,1.22]){
    const margin=ray(x,.804);
    assert.ok(color.getX(margin.face.a)>.6,'ochre print reaches both ends of the recess');
  }
  assert.ok(!podium.geometry.hasAttribute('signLight'),'the panel is printed, never self-lit');
});

test('the podium stays clear of both Rincon routes and its panel is exposed at ordinary walking height',async()=>{
  const {rinconSeawall}=await import('../app/rincon-seawall.ts');
  const {readWalkGround,positionWalkCamera}=await import('../app/waterfront-walk.ts');
  const {rinconApproach,routes,routeWidth}=await import('../app/waterfront-routes.ts');
  const group=rinconSeawall();group.updateMatrixWorld(true);
  const podium=group.getObjectByName('20,000 Years Ago · Rincon Park');
  assert.ok(podium);
  const ground=await readWalkGround(),bounds=new THREE.Box3().setFromObject(podium,true);
  for(const x of [bounds.min.x,podium.position.x,bounds.max.x])
    for(const z of [bounds.min.z,podium.position.z,bounds.max.z])assert.equal(ground(x,z),undefined);
  for(const [curve,width] of [[routes.rincon,routeWidth.rincon],[rinconApproach,.24]]){
    for(const p of curve.getSpacedPoints(1024)){
      p.y=.13;assert.ok(bounds.distanceToPoint(p)>width/2+.10);
    }
  }
  const foot={x:-34.70,z:.49,y:ground(-34.70,.49)};
  assert.ok(Number.isFinite(foot.y));
  for(const aspect of [16/9,390/844]){
    const camera=new THREE.PerspectiveCamera(68,aspect,.01,1800);
    camera.setFocalLength(positionWalkCamera(camera,foot,Math.PI,-.19,1));
    camera.updateMatrixWorld(true);
    for(const x of [-.81,.2,1.21]){
      const target=podium.localToWorld(new THREE.Vector3(x,.95,.025));
      assert.ok(target.clone().project(camera).toArray().every(n=>Math.abs(n)<1));
      const first=new THREE.Raycaster(camera.position,target.clone().sub(camera.position).normalize()).intersectObject(group)[0];
      assert.ok(first?.object===podium);
      assert.ok(first.face.normal.y>.7);
    }
  }
});

// B23 sections are expressed about the ground control at the center of the
// mound, with the mapped azimuth removed. Retain the measured transverse lean.
test('Cupid’s Span follows the low crest, high sweep and tilted steel axis in the registered park frame',()=>{
  const frame=new THREE.Matrix4().makeRotationY(.295).multiply(new THREE.Matrix4().makeTranslation(...art.position.clone().negate().toArray()));
  const toWorld=frame.clone().invert();
  function crown(name,x,z){
    const p=new THREE.Vector3(x,1.4,z).applyMatrix4(toWorld);
    const hit=new THREE.Raycaster(p,new THREE.Vector3(0,-1,0)).intersectObject(byName(name))[0];
    assert.ok(hit,'missing crown at '+x);
    return hit.point.applyMatrix4(frame).y;
  }
  for(const [x,y,z] of [[-.50,.085,-.022],[-.70,.19,.013],[-.94,.24,.035],[-1.18,.17,.035],
    [.50,.12,-.057],[.70,.39,-.018],[.90,.71,.04],[1.20,.84,.057]]){
    const actual=crown(x<0?'Low returning bow limb':'High swept bow limb',x,z);
    assert.ok(Math.abs(actual-y)<.025,'crown section '+x+' at '+actual);
  }
  const top=foot(byName('Low tension cable'),1).applyMatrix4(frame);
  assert.ok(top.distanceTo(new THREE.Vector3(-.108,1.064,.18))<.014,'surveyed junction');
  const line=new THREE.Line3(buried.clone().applyMatrix4(frame),tip.clone().applyMatrix4(frame));
  for(const y of [.08,.29,.53]){
    const target=new THREE.Vector3(.2406-.328*y,y,-.1461+.3093*y);
    assert.ok(line.closestPointToPoint(target,true,new THREE.Vector3()).distanceTo(target)<.007);
  }
});

test('the bay-side planting follows the surveyed bend and leaves the light lenses and open lawn clear',async()=>{
  const {readWalkGround}=await import('../app/waterfront-walk.ts');
  const ground=await readWalkGround();
  const grass=rinconGrass(),p=grass.getAttribute('position');
  const lights=rinconUplights().getObjectsByProperty('name','Lawn uplight lens').map(m=>m.getWorldPosition(new THREE.Vector3()));
  const band=[[-1.39,.36],[-.9,.27],[-.29,.29],[.11,.28],[.61,.16],[1.01,-.05],[1.31,-.23]];
  const rises=band.map(()=>[]),open=[];
  for(let i=0;i<p.count;i++){
    const point=new THREE.Vector3().fromBufferAttribute(p,i),rise=point.y-knollHeight(point.x,point.z);
    assert.ok(rise>-.004&&rise<.060,'grass hugs the fixed knoll');
    assert.equal(ground(point.x,point.z),undefined,'clear Walk');
    assert.ok(lights.every(v=>Math.hypot(point.x-v.x,point.z-v.z)>.012),'clear optic');
    if(rise<.015)continue;
    point.sub(art.position).applyAxisAngle(new THREE.Vector3(0,1,0),.295);
    for(const [j,[x,z]] of band.entries()){
      if(Math.abs(x-point.x)<.06&&Math.abs(z-point.z)<.055)rises[j].push(rise);
    }
    if(Math.abs(point.x)<.7&&point.z>.38)open.push(rise);
  }
  assert.ok(rises.every(section=>section.length>=16&&Math.max(...section)>.025));
  assert.ok(open.length<50,'retain open lawn outside the band');
  const triangles=art.children.reduce((n,m)=>n+m.geometry.index.count/3,grass.index.count/3);
  assert.ok(triangles<=10278,'stay inside the previous sculpture and grass budget');
});

test('the packed gold and red contours stay visible from the two Rincon walks',async()=>{
  const {bakeRigidChunk}=await import('../app/city-blocks.ts');
  const {readWalkGround,positionWalkCamera}=await import('../app/waterfront-walk.ts');
  const ground=await readWalkGround(),lights=rinconUplights();lights.updateMatrixWorld(true);
  const grass=new THREE.Mesh(rinconGrass());
  const packed=bakeRigidChunk('Rincon',[...art.children,hill,grass,...lights.children],new THREE.MeshStandardMaterial());
  const light=packed.geometry.attributes.signLight;
  assert.ok(light.normalized);
  const targets={
    near:art.localToWorld(new THREE.Vector3(-1.270,.117,.009)),
    far:art.localToWorld(new THREE.Vector3(1.309,.816,-.07)),
    crown:art.localToWorld(new THREE.Vector3(-.94,.202,-.001)),
    feathers:new THREE.Vector3(-32.5105,1.0992,-.8788),
  };
  for(const [x,z,yaw,pitch,aspect,aim] of [
    [-32.45,.65,.0060605,.3080475,16/9,['near','far','feathers']],
    [-35.33,-.37,-1.257020,.1929169,390/844,['near','far','feathers']],
    [-33.59,-1.72,-3.1145722,.3965786,16/9,['near','crown']],
  ]){
    const stance={x,z,y:ground(x,z)};assert.ok(Number.isFinite(stance.y));
    const camera=new THREE.PerspectiveCamera(68,aspect,.01,1800);
    camera.setFocalLength(positionWalkCamera(camera,stance,yaw,pitch,1));camera.updateMatrixWorld(true);
    if(aim.includes('far'))for(const m of art.children){
      const p=m.geometry.attributes.position,q=new THREE.Vector3();
      for(let i=0;i<p.count;i++){
        q.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);
        if(q.y<knollHeight(q.x,q.z))continue;
        q.project(camera);
        assert.ok(Math.abs(q.x)<.97&&Math.abs(q.y)<.97&&Math.abs(q.z)<1,'frame the full silhouette');
      }
    }
    for(const key of aim){
      const p=targets[key],d=p.clone().sub(camera.position);
      assert.ok(p.clone().project(camera).toArray().every(n=>Math.abs(n)<1));
      const ray=new THREE.Raycaster(camera.position,d.normalize(),camera.near,5);
      const source=ray.intersectObject(art)[0],hit=ray.intersectObject(packed)[0];
      assert.ok(hit&&source&&Math.abs(hit.distance-source.distance)<.00005);
      if(key==='feathers')assert.equal(source.object.name,'Ribbed red fletching');
      else assert.equal(source.object.name,key==='far'?'High swept bow limb':'Low returning bow limb');
      const {a,b,c}=hit.face,w=hit.barycoord;
      const red=light.getX(a)*w.x+light.getX(b)*w.y+light.getX(c)*w.z;
      if(key==='far')assert.ok(red<.02,'far end remains in shade');
      if(key==='crown')assert.ok(red>.40,'warm light grazes the near arc');
      if(key==='feathers')assert.ok(red>.04,'the red fins hold the evening wash');
    }
  }
});
