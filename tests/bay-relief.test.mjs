import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { bayReliefElevation, bayReliefGround, bayReliefPosition, bayReliefStages, createBayRelief } from '../app/bay-relief.ts';
import { reliefCover } from '../app/relief-cover.ts';
import survey from '../public/data/bay-relief.json' with {type:'json'};
import woodland from '../public/data/yerba-buena-woodland.json' with {type:'json'};
import {placePassenger} from '../app/ride-interior.ts';
import {driverPose} from '../app/driver-rides.ts';
import { bridgeLayout, bridgePoint } from '../app/bridge-layout.ts';
import { waterSurface } from '../app/water-surface.ts';

const relief = createBayRelief();
relief.root.updateMatrixWorld(true);

test('yielding each terrain checkpoint preserves every geometry buffer and scene transform',()=>{
  const stages=bayReliefStages(()=>true);
  let step=stages.next(),count=0;
  while(!step.done){assert.equal(step.value,undefined);count++;step=stages.next();}
  const gridStages=survey.grids.reduce((n,g)=>n+Math.ceil(g.cols*g.rows/1024)+Math.ceil((g.rows-1)/4),0);
  assert.equal(count,gridStages+Math.ceil(survey.buildings.length/64)+2*Math.ceil(survey.paths.length/32));
  const baseline=[],staged=[];
  relief.root.traverse(o=>baseline.push(o));
  step.value.root.traverse(o=>staged.push(o));
  assert.equal(staged.length,baseline.length);
  for(const [i,a] of baseline.entries()){
    const b=staged[i];
    assert.equal(b.name,a.name);
    assert.equal(b.children.length,a.children.length);
    assert.equal(b.type,a.type);
    assert.deepEqual(b.position.toArray(),a.position.toArray());
    assert.deepEqual(b.quaternion.toArray(),a.quaternion.toArray());
    assert.deepEqual(b.scale.toArray(),a.scale.toArray());
    if(!a.geometry)continue;
    assert.deepEqual(b.geometry.boundingBox,a.geometry.boundingBox);
    assert.deepEqual(b.geometry.boundingSphere,a.geometry.boundingSphere);
    assert.deepEqual(b.geometry.drawRange,a.geometry.drawRange);
    assert.deepEqual(b.geometry.groups,a.geometry.groups);
    assert.deepEqual(b.geometry.index?.array,a.geometry.index?.array);
    assert.deepEqual(Object.keys(b.geometry.attributes),Object.keys(a.geometry.attributes));
    for(const [name,attribute] of Object.entries(a.geometry.attributes)){
      const other=b.geometry.attributes[name];
      assert.equal(other.itemSize,attribute.itemSize);
      assert.equal(other.normalized,attribute.normalized);
      assert.deepEqual(other.array,attribute.array);
    }
  }
});

test('Bay relief shares the downtown and Bay Bridge survey scale', () => {
  assert.deepEqual(bayReliefPosition(-122.39348, 37.79554), [0, 0]);
  const coit = bayReliefPosition(-122.405833, 37.802397);
  const bernal = bayReliefPosition(-122.415804, 37.742986);
  const treasure = bayReliefPosition(-122.371, 37.825);
  const oakland = bayReliefPosition(-122.2727, 37.8044);
  assert.ok(coit[0] > 75 && coit[1] < -25, 'Coit Tower lies northwest of the Ferry Building');
  assert.ok(bernal[0] < -200 && bernal[1] < -300, 'Bernal Hill lies south of downtown');
  assert.ok(treasure[0] > 80 && treasure[1] > 200, 'Treasure Island lies northeast across the Bay');
  assert.ok(oakland[0] < -300 && oakland[1] > 500, 'Downtown Oakland lies east across the Bay');

  const base = bridgePoint(0, bridgeLayout.length);
  const approach = bridgePoint(0, bridgeLayout.length + 12);
  assert.ok(bayReliefGround(base.x, base.z) < bridgeLayout.lowerDeck, 'Bridge landfall needs an abutment');
  assert.ok(bayReliefGround(approach.x, approach.z) > bridgeLayout.upperDeck, 'The terrain rises above the road at the tunnel');
});

test('Mapzen height samples and OpenStreetMap coast produce the mapped landforms', () => {
  for (const [name, lon, lat, low, high] of [
    ['Telegraph Hill', -122.405833, 37.802397, 85, 94],
    ['Bernal Hill', -122.415804, 37.742986, 128, 145],
    ['Yerba Buena Island ridge', -122.365431, 37.809814, 92, 106],
    ['Treasure Island', -122.371, 37.825, 1, 6],
    ['East Bay hills', -122.23, 37.88, 425, 525],
  ]) {
    const elevation = bayReliefElevation(lon, lat);
    assert.ok(elevation >= low && elevation <= high, name + ' elevation: ' + elevation);
    const [x,z] = bayReliefPosition(lon,lat);
    const ray = new THREE.Raycaster(new THREE.Vector3(x, 100, z), new THREE.Vector3(0,-1,0));
    const surfaces = relief.root.children.filter(child => child.name.includes('elevation') || child.name === 'OpenStreetMap island shoreline');
    const top = ray.intersectObjects(surfaces, true)[0]?.point.y;
    assert.ok(Math.abs(top - bayReliefGround(x,z)) < .08, name + ' matches visible ground');
    assert.ok(top > waterSurface.level, name + ' remains above the water');
  }
  const [x,z] = bayReliefPosition(-122.383, 37.813);
  assert.ok(bayReliefGround(x,z) < waterSurface.level - .14, 'Open water stays under the lowest ripple');
  const tower = relief.root.getObjectByName('Coit Tower');
  const bounds = new THREE.Box3().setFromObject(tower);
  assert.ok(Math.abs(bounds.max.y - tower.position.y - 64 * .06) < .01);

  const skyline = new THREE.Box3().setFromObject(relief.root.getObjectByName('Downtown Oakland skyline'), true);
  assert.ok(skyline.min.z > 500, 'Oakland buildings stay across the Bay');
  assert.ok(skyline.max.y > 7 && skyline.max.y < 9, 'Oakland high rises retain their tagged scale');
});

test('hill footpaths meet the paved carriageways without sharing their colored road surface',()=>{
  const streets=relief.root.getObjectByName('Mapped hill streets and park paths');
  const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
  for(const [x,z] of [[94.3226157,189.6145768],[-.2810026,165.3579957],[57.5135372,180.1857826]]){
    ray.ray.origin.set(x,10,z);
    const hits=ray.intersectObject(streets,true);
    assert.ok(hits.length);
    const colors=hits.map(h=>new THREE.Color().fromBufferAttribute(h.object.geometry.attributes.color,h.face.a).getHexString());
    assert.deepEqual([...new Set(colors)],['838c88']);
  }
});

test('Pier 27 exposes the plaza pavement across the measured Mareas crossing',()=>{
  const start = new THREE.Vector2(...bayReliefPosition(-122.402083,37.804543));
  const end = new THREE.Vector2(...bayReliefPosition(-122.401996,37.804714));
  const along = end.sub(start).normalize(), across = new THREE.Vector2(-along.y,along.x);
  const ray = new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
  const paths = 'Mapped hill streets and park paths';
  for(const station of [6.04,6.08,8.6,11.18,11.23]){
    const outside = station < 6.057395 || station > 11.209395;
    for(const offset of [-.5,-.4,0,.4,.5]){
      const p = start.clone().addScaledVector(along,.06*station).addScaledVector(across,.06*offset);
      ray.ray.origin.set(p.x,4,p.y);
      const hits = ray.intersectObject(relief.root,true);
      const producers = hits.map(h=>h.object.name || h.object.parent.name);
      const raised = outside && Math.abs(offset)<.055/.06/2;
      assert.equal(producers[0],raised ? paths : 'city elevation',`station ${station}, offset ${offset}`);
      if(raised){
        assert.equal(producers[1],'city elevation');
        assert.ok(Math.abs((hits[0].point.y-hits[1].point.y)/.06-.25)<.01);
      }else{
        assert.ok(!producers.includes(paths));
        assert.ok(Math.abs(hits[0].point.y-bayReliefGround(p.x,p.y))<.0003);
      }
    }
  }
});

test('Airplane descends southeast on the Oakland runway 12 approach', () => {
  const plane = relief.root.getObjectByName('Distant passenger airplane');
  const paint = plane.children[0].material;
  relief.update(0, 0, .25);
  assert.equal(plane.visible, false, 'The opening frame and still posters start clear');
  relief.update(18.5, 0, .25);
  assert.equal(plane.visible, true);
  assert.ok(paint.opacity > 0 && paint.opacity < .15, 'The start of the visible leg feathers in');

  relief.update(26, 0, .25);
  const first = plane.position.clone();
  assert.equal(paint.opacity, 1);
  assert.ok(first.x < -80 && first.x > -90 && first.z > 150 && first.z < 153, 'Crossing the Bay south of Yerba Buena');
  assert.ok(bayReliefGround(first.x, first.z) < waterSurface.level);
  relief.update(30, 0, .25);
  const second = plane.position.clone();
  const travel = second.clone().sub(first);
  const horizontal = Math.hypot(travel.x, travel.z);
  const east = -.592 * travel.x + .806 * travel.z;
  const north = .806 * travel.x + .592 * travel.z;
  assert.ok(Math.abs(THREE.MathUtils.radToDeg(Math.atan2(east, north)) - 130) < .1, 'True course follows the FAA runway bearing');
  assert.ok(Math.abs(-THREE.MathUtils.radToDeg(Math.atan2(travel.y, horizontal)) - 2.75) < .01, 'Aircraft follows a descending glide path');
  assert.ok(Math.abs(horizontal / .06 / 4 * 3600 / 1852 - 150) < .1, 'Travel speed is 150 knots');
  const nose = new THREE.Vector3(1,0,0).applyQuaternion(plane.quaternion);
  assert.ok(nose.dot(travel.normalize()) > .999, 'The nose faces along the direction of travel');

  relief.update(30, 1, .25);
  assert.deepEqual(plane.position.toArray(), second.toArray(), 'Lighting does not alter the scene clock');
  relief.update(65.5, 1, .25);
  assert.equal(plane.visible, true);
  assert.ok(paint.opacity > 0 && paint.opacity < .15, 'The end of the visible leg feathers out');
  relief.update(66, 1, .25);
  assert.equal(plane.visible, false);
  relief.update(240, 0, .25);
  assert.equal(plane.visible, true);
  assert.deepEqual(plane.position.toArray(), second.toArray(), 'The next simulated approach follows the same route');
});

test('the East Bay shoreline preserves its port peninsulas, tidal entrance and homes on Alameda',()=>{
  const wet=[[-122.338,37.816],[-122.323,37.7958],[-122.307,37.7935],[-122.333,37.785]];
  const dry=[[-122.309,37.786],[-122.312,37.803],[-122.332,37.784]];
  for(const p of wet)assert.ok(bayReliefGround(...bayReliefPosition(...p))<waterSurface.level,'chart water '+p);
  for(const p of dry)assert.ok(bayReliefGround(...bayReliefPosition(...p))>waterSurface.level,'chart land '+p);
});


function ringReference(points){
  const xs=points.map(p=>p[0]), ys=points.map(p=>p[1]);
  const west=Math.min(...xs),east=Math.max(...xs),south=Math.min(...ys),north=Math.max(...ys);
  return (x,y)=>{
    if(x<west||x>east||y<south||y>north)return false;
    let inside=false;
    for(let i=0,j=points.length-1;i<points.length;j=i++){
      const [ax,ay]=points[i],[bx,by]=points[j];
      if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;
    }
    return inside;
  };
}

test('scanline cover matches the original eastward ray at every park and coast grid vertex',()=>{
  for(const grid of survey.grids){
    for(const [name,rings] of [['parks',survey.cover],['coasts',survey.coasts]]){
      const contains=rings.map(ringReference),expected=new Uint8Array(grid.cols*grid.rows);
      for(let row=0;row<grid.rows;row++)for(let col=0;col<grid.cols;col++){
        const x=grid.west+col*grid.step,y=grid.south+row*grid.step;
        expected[row*grid.cols+col]=Number(contains.some(inside=>inside(x,y)));
      }
      assert.deepEqual(reliefCover(grid,rings),expected,grid.name+' '+name);
    }
  }
});

test('mask unions overlapping rings and clips half-open edges at exact grid coordinates',()=>{
  const grid={west:0,south:0,step:1,cols:5,rows:5};
  const left=[[-1,0],[3,0],[3,3],[-1,3],[-1,0]];
  const right=[[2,1],[2,4],[5,4],[5,1]];
  const expected=['11100','11111','11111','00111','00000'].join('');
  assert.equal(reliefCover(grid,[[],left,right,left]).join(''),expected);
  const diamond=[[2,0],[4,2],[2,4],[0,2]];
  assert.equal(reliefCover(grid,[diamond]).join(''),['00000','01100','11110','01100','00000'].join(''));
});

test('the mapped Telegraph Hill carriageways stay above the ridge and the walking paths stay unlit',()=>{
  const roads=relief.root.getObjectByName('Mapped hill streets and park paths');
  const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
  for(const [x,z] of [[74.4931256,-24.2406235],[74.18846733,-24.26053021],[74.71181224,-24.25833835]]){
    ray.ray.origin.set(x,20,z);
    const hit=ray.intersectObject(roads,true)[0];
    assert.ok(hit);assert.ok(hit.point.y>bayReliefGround(x,z)+.003);
  }
  const levels=new Set();
  roads.traverse(o=>{if(o.isMesh)for(const v of o.geometry.getAttribute('roadLight').array)levels.add(v);});
  assert.deepEqual([...levels].sort((a,b)=>a-b),[0,70,130,185]);
  const ground=relief.root.getObjectByName('city elevation').children[0];
  assert.equal(ground.geometry.hasAttribute('roadLight'),false);
  assert.notEqual(ground.material,roads.children[0].material);
});

test('regional occupied rooms use only generic vertical housing faces and follow the actual lit share',()=>{
  for(const name of ['North Beach, Bernal Heights and island buildings','Downtown Oakland skyline']){
    const housing=relief.root.getObjectByName(name);let walls=0,roofs=0;
    housing.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const g=mesh.geometry,grid=g.getAttribute('surveyRoomGrid'),normal=g.getAttribute('normal');
      assert.equal(grid.count,normal.count);
      for(let i=0;i<grid.count;i++){
        if(grid.getX(i)>0){assert.ok(Math.abs(normal.getY(i))<.03);walls++;}
        if(normal.getY(i)>.95){assert.equal(grid.getX(i),0);roofs++;}
      }
    });
    assert.ok(walls>30&&roofs>10);
    const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
    housing.children[0].material.onBeforeCompile(shader,{});
    relief.update(0,1,.4,undefined,465,.11);assert.equal(shader.uniforms.surveyRoomShare.value,.11);
    relief.update(0,0,.4,undefined,465,0);assert.equal(shader.uniforms.surveyRoomShare.value,0);
  }
  const roads=relief.root.getObjectByName('Mapped hill streets and park paths');
  assert.equal(roads.children[0].geometry.hasAttribute('surveyRoomGrid'),false);
});

test('Coit Tower has eight open lantern arches above the recessed belvedere',()=>{
  const tower=relief.root.getObjectByName('Coit Tower');
  const height=survey.features.coitHeight*.06;
  function cast(angle,belowTop){
    const radial=new THREE.Vector3(Math.sin(angle),0,Math.cos(angle));
    const eye=tower.position.clone().addScaledVector(radial,1);
    eye.y+=height-belowTop;
    return new THREE.Raycaster(eye,radial.negate()).intersectObject(tower,true)[0]?.distance;
  }
  for(let bay=0;bay<8;bay++){
    const angle=Math.atan2(.04836012986,.03552029735)+bay*Math.PI/4+.001;
    assert.equal(cast(angle,.23),undefined,'lantern opens through opposite arch');
    assert.ok(cast(angle+Math.PI/8,.23)<.67,'solid pier between adjacent openings');
    assert.ok(cast(angle,.76)>.68 && cast(angle,.76)<.73,'lower arch shows inset concrete core');
    assert.ok(cast(angle,.045)<.67,'continuous coping');
  }
  assert.equal(tower.children.length,1);
});

test('Telegraph Hill masonry follows the regional day and night visibility field',()=>{
  const tower=relief.root.getObjectByName('Coit Tower');
  const {geometry,material}=tower.children[0];
  const bytes=Object.values(geometry.attributes).reduce((sum,a)=>sum+a.array.byteLength,geometry.index.array.byteLength);
  assert.ok(bytes<=59904,'tower stays within v77 attribute and index storage');
  assert.equal(material.emissive.getHex(),0);
  const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
  material.onBeforeCompile(shader,{});
  for(const [night,mist,horizon] of [[0,.74,0xdbe9ea],[1,.54,0x1c2a40]]){
    const tint=new THREE.Color(horizon);
    relief.update(0,night,mist,tint,465);
    assert.equal(shader.uniforms.reliefNight.value,night);
    assert.equal(shader.uniforms.reliefMist.value,mist);
    assert.ok(shader.uniforms.reliefHorizon.value.equals(tint));
    assert.equal(shader.uniforms.reliefVisibilityFalloff.value,0);
    relief.update(0,night,mist,tint,90);
    assert.ok(shader.uniforms.reliefVisibilityFalloff.value>0);
  }
});

test('the west slope woodland rises above the bank and leaves island ground support intact',()=>{
  const woods=relief.root.getObjectByName('Yerba Buena west slope canopy');
  assert.ok(woods?.isMesh);
  assert.equal(woods.material,relief.root.getObjectByName('OpenStreetMap island shoreline').material);
  const geometry=woods.geometry,pos=geometry.attributes.position,n=woodland.samples.length;
  let tallest=0;
  for(let i=0;i<n;i++){
    const x=pos.getX(i),z=pos.getZ(i),bank=bayReliefGround(x,z);
    assert.ok(pos.getY(i)>bank+.2);
    assert.ok(pos.getY(i+n)>pos.getY(i));
    assert.equal(x,pos.getX(i+n));
    assert.equal(z,pos.getZ(i+n));
    tallest=Math.max(tallest,(pos.getY(i+n)-bank)/.06);
  }
  assert.ok(tallest>=32 && tallest<=36);
  const rayAt=(lon,lat)=>{
    const [x,z]=bayReliefPosition(lon,lat);
    return new THREE.Raycaster(new THREE.Vector3(x,100,z),new THREE.Vector3(0,-1,0)).intersectObject(woods);
  };
  assert.ok(rayAt(-122.37142,37.81141).length>0,'crown faces visible from above');
  assert.equal(rayAt(-122.3722,37.8114).length,0,'western bank outside sample');
  assert.equal(rayAt(-122.3708,37.8114).length,0,'eastern edge outside stand');
});

test('the exposed west bank follows measured inland grade and carries a localized ochre wash',()=>{
  const grid=survey.grids.find(grid=>grid.name==='islands');
  const attributes=relief.root.getObjectByName('islands elevation').children[0].geometry.attributes;
  const pigment=(row,col)=>new THREE.Color().fromBufferAttribute(attributes.color,row*grid.cols+col);
  assert.ok(Math.abs(bayReliefElevation(-122.37025,37.80925)-37)<.01);
  for(const [row,col] of [[29,39],[25,46],[30,36]]){
    const {r,g,b}=pigment(row,col);
    assert.ok(r>g && g>b,'exposure is warmer than the neighboring vegetation');
  }
  const inland=pigment(28,40);
  assert.ok(inland.g>inland.r,'unmapped exposure does not extend uphill');
});

test('the central canopy tapers at the passenger window and the registered photo station',()=>{
  const mesh=relief.root.getObjectByName('Yerba Buena west slope canopy');
  const {position}=mesh.geometry.attributes;
  const indices=mesh.geometry.index.array;
  const controls=[
    {eye:[-17.2266356007,4.3863,146.9252476164],rotation:[-.0105595882,-.7960657923,-.0138953801,.6049584017],fov:52,minX:820},
    {eye:[-16.3575917574,4.3975,149.8764267888],rotation:[0,-.6513884106,0,.7587444488],fov:42.9840800667,minX:1200},
  ];
  for(const {eye,rotation,fov,minX} of controls){
    const camera=new THREE.PerspectiveCamera(fov,1280/720,.013,1800);
    camera.position.fromArray(eye);
    camera.quaternion.fromArray(rotation);
    camera.updateMatrixWorld();
    const projected=Array.from({length:position.count},(_,i)=>{
      const p=new THREE.Vector3().fromBufferAttribute(position,i).project(camera);
      return new THREE.Vector2((1+p.x)*640,(1-p.y)*360);
    });
    const right=Math.floor(Math.max(...projected.map(p=>p.x))-.5)+.5;
    assert.ok(right>minX,'measured foliage extends past the foreground pillar in the side view');
    function thickness(x){
      const heights=[];
      for(let i=0;i<indices.length;i+=3){
        for(let side=0;side<3;side++){
          const a=projected[indices[i+side]],b=projected[indices[i+(side+1)%3]];
          if((a.x<=x && x<b.x)||(b.x<=x && x<a.x)){
            heights.push(a.y+(b.y-a.y)*(x-a.x)/(b.x-a.x));
          }
        }
      }
      assert.ok(heights.length>0);
      return Math.max(...heights)-Math.min(...heights);
    }
    assert.ok(thickness(right)<8,'terminal column tapers to a rounded end');
    assert.ok(thickness(right-8)>20,'crown thickens back toward the stand');
  }
});

test('central crown geometry clears the mapped service road and culls on the forward ride',()=>{
  const mesh=relief.root.getObjectByName('Yerba Buena west slope canopy');
  const [x,z]=bayReliefPosition(-122.370384,37.810019);
  const roadRay=new THREE.Raycaster(new THREE.Vector3(x,100,z),new THREE.Vector3(0,-1,0));
  assert.equal(roadRay.intersectObject(mesh).length,0);
  for(const [aspect,fov] of [[1280/720,52],[780/1688,71]]){
    const camera=new THREE.PerspectiveCamera(fov,aspect,.013,1800);
    for(const t of [0,5,10,20,40]){
      const {eye,look}=driverPose('bridge',t);
      camera.position.set(eye.x,eye.y,eye.z);
      camera.lookAt(look.x,look.y,look.z);
      camera.updateMatrixWorld();
      const frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      assert.equal(frustum.intersectsObject(mesh),false);
    }
  }
});

test('Sutro stands on three terrain-fitted feet and narrows before the projecting crown',()=>{
  const tower=relief.root.getObjectByName('Sutro Tower');
  assert.ok(tower?.isMesh);
  const ft=.3048*.06,datum=waterSurface.level+834*ft;
  const [x,z]=bayReliefPosition(-122.4528435,37.7552357);
  const north=new THREE.Vector3(.04836012986,0,.03552029735).normalize();
  const east=new THREE.Vector3(-north.z,0,north.x);
  const point=(e,n,h)=>new THREE.Vector3(x,datum+h*ft,z).addScaledVector(east,e*ft).addScaledVector(north,n*ft);
  const box=new THREE.Box3().setFromObject(tower);
  assert.ok(Math.abs(box.max.y-(waterSurface.level+1811*ft))<.00002);
  // The angular separation of the two east legs is fixed by the plan's north arrow.
  const cast=(p,dir,reach)=>new THREE.Raycaster(p,dir,0,reach*ft).intersectObject(tower).length>0;
  for(const [e,n] of [[-150/Math.sqrt(3),0],[75/Math.sqrt(3),75],[75/Math.sqrt(3),-75]]){
    const p=point(e,n,0);
    p.y=bayReliefGround(p.x,p.z)+ft;
    assert.ok(cast(p.addScaledVector(east,12*ft),east.clone().negate(),24),'leg meets hillside');
  }
  for(const [h,span] of [[180,119],[375,86.56],[550,60],[650,79.51],[754,100],[930,100]]){
    const west=east.clone().negate();
    const hits=n=>cast(point(130,n,h),west,260);
    for(const side of [-1,1]){
      assert.ok(hits(side*span/2),'both east legs at '+h);
      assert.equal(hits(side*(span/2+(h===754?54:8))),false,'outside steel at '+h);
    }
  }
  assert.ok(cast(point(130,94,754),east.clone().negate(),260),'50 ft arm projects beyond north leg');
  assert.equal(cast(point(130,30,900),east.clone().negate(),260),false,'sky between masts');
  assert.equal(cast(point(130,-17,480),east.clone().negate(),260),false,'open waist');
});

test('Sutro is a bounded opaque regional draw under the same marine haze as the cranes',()=>{
  const tower=relief.root.getObjectByName('Sutro Tower');
  assert.ok(tower?.isMesh);
  const {geometry,material}=tower;
  assert.equal(tower.children.length,0);
  assert.equal(geometry.groups.length,0);
  assert.equal(material.depthTest&&material.depthWrite&&tower.frustumCulled,true);
  assert.equal(material.transparent,false);
  assert.equal(material.emissive.getHex(),0);
  assert.equal(material.customProgramCacheKey(),'bay-relief-105-false');
  const bytes=Object.values(geometry.attributes).reduce((sum,a)=>sum+a.array.byteLength,geometry.index.array.byteLength);
  assert.ok(bytes<=32768 && geometry.index.count/3<=840);
  const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
  material.onBeforeCompile(shader,{});
  relief.update(0,1,.54,undefined,90);
  assert.equal(shader.uniforms.reliefNight.value,1);
  assert.ok(shader.uniforms.reliefVisibilityFalloff.value>0);
  relief.update(0,0,.74,undefined,465);
  assert.equal(shader.uniforms.reliefVisibilityFalloff.value,0);
});

test('the bridge passenger sees Sutro above the ridge while Telegraph Hill can mask it',()=>{
  const tower=relief.root.getObjectByName('Sutro Tower');
  const north=new THREE.Vector3(.04836012986,0,.03552029735).normalize();
  const crown=tower.position.clone().addScaledVector(new THREE.Vector3(-north.z,0,north.x),50/Math.sqrt(3)*.3048*.06);
  crown.y+=754*.3048*.06;
  const {eye,look}=driverPose('bridge',72);
  const camera=new THREE.PerspectiveCamera(52,16/9,.013,1800);
  camera.position.copy(eye);camera.lookAt(look.x,look.y,look.z);
  placePassenger(camera,'sedan');camera.updateMatrixWorld();
  const ndc=crown.clone().project(camera);
  assert.ok(ndc.x>.25&&ndc.x<.3&&ndc.y>0&&ndc.y<.2&&ndc.z<1);
  const first=p=>new THREE.Raycaster(p,crown.clone().sub(p).normalize()).intersectObject(relief.root,true)[0];
  assert.equal(first(camera.position).object,tower);
  // Orbit focus at x=80, z=-1.9, pointed inland at the crest at minimum tilt.
  const hill=first(new THREE.Vector3(82.53581834,1.04427589,7.42526735));
  assert.equal(hill.object.parent.name,'city elevation');
  assert.ok(hill.distance<30);
});
