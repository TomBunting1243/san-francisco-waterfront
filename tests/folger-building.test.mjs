import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {sfMap} from '../app/sf-map.ts';
import {bakeBlocks} from '../app/city-blocks.ts';
import {addFolgerBuilding} from '../app/folger-building.ts';

test('the Folger factory and its lower warehouse occupy their adjacent parcels and expose their different elevations',()=>{
  const root=new THREE.Group(),lit=[];
  const factory=sfMap.buildings.find(b=>b.id===192305909),warehouse=sfMap.buildings.find(b=>b.id===192305907);
  assert.deepEqual(factory.p[1],warehouse.p[1]);
  assert.deepEqual(factory.p[2],warehouse.p[2]);
  assert.ok(addFolgerBuilding(factory,root,lit));
  assert.ok(addFolgerBuilding(warehouse,root,lit));
  assert.equal(addFolgerBuilding({...factory,id:0},root,lit),false);
  root.updateMatrixWorld(true);
  const howard=root.getObjectByName('Nine Howard Street bays'),spear=root.getObjectByName('Six Spear Street bays'),storage=root.getObjectByName('Spear Street warehouse front');
  assert.equal(howard.getObjectsByProperty('name','Paired mullion').length,36);
  assert.equal(spear.getObjectsByProperty('name','Paired mullion').length,24);
  assert.equal(storage.getObjectsByProperty('name','Paired mullion').length,4);
  assert.equal(howard.getObjectsByProperty('name','Historic iron fire balcony').length,4);
  assert.equal(lit.length,128);
  const meshes=[];root.traverse(o=>{if(o.isMesh&&!o.material.transparent)meshes.push(o);});
  const baked=bakeBlocks(meshes,new THREE.MeshStandardMaterial({vertexColors:true}));
  const ray=new THREE.Raycaster();
  function surface(face,x,y){
    const p=face.localToWorld(new THREE.Vector3(x,y,.17));
    const dir=new THREE.Vector3(0,0,-1).transformDirection(face.matrixWorld);
    ray.set(p,dir);ray.far=.24;
    const hit=ray.intersectObjects(baked,false)[0];
    assert.ok(hit,'No surface at '+face.name+' '+[x,y]);
    return {z:face.worldToLocal(hit.point.clone()).z,color:hit.object.geometry.getAttribute('color').getX(hit.face.a)};
  }
  const width=Math.hypot(factory.p[0][0]-factory.p[3][0],factory.p[0][1]-factory.p[3][1]);
  const step=width/9,bay=step*.5;
  const glazed=surface(howard,bay-.038,1.23),masonry=surface(howard,bay+step*.45,1.23);
  assert.ok(glazed.z<masonry.z-.019&&glazed.color<masonry.color*.5);
  const archCrown=surface(howard,bay-.017,1.324),archHaunch=surface(howard,bay+step*.30,1.324);
  assert.ok(archCrown.z<archHaunch.z-.012,'The arched head must admit glazing at its center');
  assert.ok(surface(howard,step*4.5-.0075,.106).z<-.06,'The lobby pull is inside the brick doorway');
  const factoryRoof=new THREE.Box3().setFromObject(root.children[0].getObjectByName('Flat roofing')).max.y;
  const lowerRoof=new THREE.Box3().setFromObject(root.children[1].getObjectByName('Flat roofing')).max.y;
  const raisedRoof=new THREE.Box3().setFromObject(storage.getObjectByName('Warehouse roof coping')).max.y;
  assert.ok(factoryRoof-lowerRoof>.34&&raisedRoof<factoryRoof&&raisedRoof>lowerRoof+.18);
});

test('an upper Howard Street bay has a clear line of sight from the elevated waterfront viewpoint',async()=>{
  const {createLandscape}=await import('../app/landscape.ts');
  const world=createLandscape();world.root.updateMatrixWorld(true);
  const face=world.root.getObjectByName('Nine Howard Street bays');
  const target=face.localToWorld(new THREE.Vector3(.72,1.158,.003));
  // This elevation clears the surveyed roof of Rincon Center II on Spear.
  const eye=new THREE.Vector3(50.866087,7.504430,12.760722),home=new THREE.Vector3(0,2.4,0);
  const camera=new THREE.PerspectiveCamera(20,1440/940,.35,1800);
  camera.position.copy(eye);camera.setFocalLength(40*4.5);camera.lookAt(home);camera.updateMatrixWorld();
  const screen=target.clone().project(camera);
  assert.ok(Math.abs(screen.x)<.94&&Math.abs(screen.y)<.94&&screen.z<1);
  const delta=target.clone().sub(eye),ray=new THREE.Raycaster(eye,delta.clone().normalize(),0,delta.length()+.06);
  const chunks=world.architectureChunks.filter(o=>ray.ray.intersectsBox(new THREE.Box3().setFromObject(o)));
  const hit=ray.intersectObjects(chunks,false)[0];
  assert.ok(hit&&hit.point.distanceTo(target)<.075);
});

test('the three Howard entry leaves and the six displays sit within their own segmental arches, with visible solid rooms behind glass',async()=>{
  const {folgerGlassName,folgerHowardPoint}=await import('../app/folger-building.ts');
  const root=new THREE.Group(),factory=sfMap.buildings.find(b=>b.id===192305909);addFolgerBuilding(factory,root,[]);root.updateMatrixWorld(true);
  const face=root.getObjectByName('Nine Howard Street bays'),glass=root.getObjectByName(folgerGlassName),practical=face.getObjectByName('Folger · arched overlights and recessed lobby');
  const w=Math.hypot(factory.p[3][0]-factory.p[0][0],factory.p[3][1]-factory.p[0][1]),step=w/9;
  const at=(x,y,z)=>face.localToWorld(new THREE.Vector3(x,y,z));
  const ray=(a,b,object=root)=>new THREE.Raycaster(a,b.clone().sub(a).normalize()).intersectObject(object)[0];
  assert.ok(glass.material.transparent&&!glass.material.depthWrite);
  for(let i=0;i<9;i++){
    const x=(i+.5)*step,entry=i>=3&&i<=5,z=entry?-.070:-.032;
    const outside=at(x+.042,.12,.25),pane=at(x+.042,.12,z),first=ray(outside,pane);
    assert.ok(first.object===glass&&first.point.distanceTo(pane)<.00001);
    const inner=ray(at(x+.042,.12,z-.0005),at(x+.042,.12,-1));
    assert.ok(inner.object===practical&&inner.point.distanceTo(at(x+.042,.12,-.202))<.00001);
    const side=x-step*.346,front=entry?-.010:.003;
    const reveal=ray(at(side+.03,.15,(front+z)/2),at(side,.15,(front+z)/2));
    assert.ok(reveal.point.distanceTo(at(side,.15,(front+z)/2))<.00001);
    const sill=ray(at(x+step*.46,.11,.2),at(x+step*.46,.11,-.1));
    assert.ok(Math.abs(face.worldToLocal(sill.point.clone()).z-(front+.004))<.00001);
  }
  const upper=ray(at(step*.5-.02,1.292,.2),at(step*.5-.02,1.292,-.08)),grid=practical.geometry.attributes.facadeGrid;
  assert.ok(upper.object===practical&&grid.getZ(upper.face.a)===-12&&grid.getX(upper.face.a)>.18);
  const center=w/2,ceiling=ray(at(center,.22,-.136),at(center,.35,-.136));
  assert.ok(ceiling.object===practical&&ceiling.face.normal.y<-.99&&grid.getX(ceiling.face.a)>.50);
  // Sight through the outer recess toward the opposite jamb at an oblique
  // angle. The front face must actually turn into its recessed opening.
  const revealPoint=at(center+step*.346,.155,-.039);
  const jamb=ray(at(center,.155,.159),revealPoint);
  assert.ok(jamb.point.distanceTo(revealPoint)<.00001);
  assert.ok(at(center,.045,0).distanceTo(new THREE.Vector3(...folgerHowardPoint(center/.06,0)))<.000001);
});

test('the cloned center lobby leaf opens away from the room, with the pull attached and the threshold unobstructed',async()=>{
  const {folgerDoorName,folgerPullPoint,setFolgerDoorOpen}=await import('../app/folger-building.ts');
  const root=new THREE.Group(),b=sfMap.buildings.find(b=>b.id===192305909);addFolgerBuilding(b,root,[]);root.updateMatrixWorld(true);
  const face=root.getObjectByName('Nine Howard Street bays'),door=root.getObjectByName(folgerDoorName),clone=root.clone(),copy=clone.getObjectByName(folgerDoorName);
  const x=Math.hypot(b.p[0][0]-b.p[3][0],b.p[0][1]-b.p[3][1])/2-.025;
  const local=(y,z)=>face.localToWorld(new THREE.Vector3(x,y,z));
  const direction=local(.12,-1).sub(local(.12,0)).normalize();
  const ray=new THREE.Raycaster(local(.12,.1),direction,0,.31);
  for(const f of [0,.23,.67,1,.5,0]){
    setFolgerDoorOpen(copy,f);clone.updateMatrixWorld(true);
    const pull=copy.getObjectByName('Howard door pull').getWorldPosition(new THREE.Vector3());
    assert.ok(pull.distanceTo(new THREE.Vector3(...folgerPullPoint(f)))<.00001);
    assert.equal(door.children[0].rotation.y,0);
    const hit=ray.intersectObject(clone)[0];
    if(f===0)assert.equal(hit.object.name,'Lobby door glass');
    if(f===1)assert.equal(hit.object.name,'Folger · arched overlights and recessed lobby');
  }
  const floor=new THREE.Raycaster(local(.11,-.083),new THREE.Vector3(0,-1,0),0,.08).intersectObject(root)[0];
  assert.ok(Math.abs(floor.point.y-.045)<.00001&&floor.face.normal.y>.99);
});

test('the raised corner courses meet at their miter and the fifth-floor inner arch stands in front of the overlight on both streets',()=>{
  const root=new THREE.Group(),b=sfMap.buildings.find(q=>q.id===192305909);
  addFolgerBuilding(b,root,[]);root.updateMatrixWorld(true);
  const howard=root.getObjectByName('Nine Howard Street bays'),spear=root.getObjectByName('Six Spear Street bays');
  const width=(a,c)=>Math.hypot(b.p[a][0]-b.p[c][0],b.p[a][1]-b.p[c][1]);
  const hits=[];
  for(const [face,w,n,sign] of [[howard,width(0,3),9,1],[spear,width(1,0),6,-1]]){
    const step=w/n,end=sign===1?0:w;
    const p=(x,y,z)=>face.localToWorld(new THREE.Vector3(x,y,z));
    const inward=new THREE.Vector3(0,0,-1).transformDirection(face.matrixWorld);
    const sample=(x,y)=>new THREE.Raycaster(p(x,y,.10),inward,0,.15).intersectObject(face)[0];
    const depth=hit=>face.worldToLocal(hit.point.clone()).z;
    for(const i of [1,13,26]){
      const lo=.377+i*.0345;
      assert.ok(Math.abs(depth(sample(end+sign*.016,lo+.018))-.0075)<1e-6);
      assert.ok(Math.abs(depth(sample(end+sign*.016,lo+.032))-.003)<1e-6);
    }
    const mesh=face.getObjectByName('Brick arches, spandrels and opening reveals');
    const pos=mesh.geometry.attributes.position,lo=.377+13*.0345;
    const point=new THREE.Vector3();
    for(let i=0;i<pos.count;i++){
      point.fromBufferAttribute(pos,i);
      if(Math.abs(point.y-lo)<1e-6&&Math.abs(point.z-.0075)<1e-6&&(point.x-end)*sign<0){
        hits.push(face.localToWorld(point.clone()));break;
      }
    }
    const center=end+sign*step*.5,r=step*.346*.59,a=Math.PI/3;
    const sash=sample(center+r*Math.cos(a),1.259+r*Math.sin(a));
    assert.ok(Math.abs(depth(sash)-(-.011))<1e-6);
    const pane=sample(center+r*Math.cos(a),1.259+r*Math.sin(a)+.008);
    assert.equal(pane.object.name,'Folger · arched overlights and recessed lobby');
    assert.ok(depth(sash)>depth(pane)+.008);
  }
  assert.equal(hits.length,2);
  assert.ok(hits[0].distanceTo(hits[1])<1e-6);
});

test('the brass pull is reachable from the inside of the moving glass at each visitor touch',async()=>{
  const {folgerDoorName,setFolgerDoorOpen}=await import('../app/folger-building.ts');
  const scene=new THREE.Group(),b=sfMap.buildings.find(q=>q.id===192305909);addFolgerBuilding(b,scene,[]);
  const door=scene.getObjectByName(folgerDoorName),hinge=door.children[0],outer=door.getObjectByName('Howard door pull');
  for(const f of [0,.4,1]){
    setFolgerDoorOpen(door,f);scene.updateMatrixWorld(true);
    const inner=outer.position.clone();inner.z-=.0051;
    const start=inner.clone();start.z-=.02;
    const ray=new THREE.Raycaster(hinge.localToWorld(start),new THREE.Vector3(0,0,1).transformDirection(hinge.matrixWorld));
    const hit=ray.intersectObject(hinge)[0];
    assert.equal(hit.object.name,'Lobby door frame');
    assert.ok(Math.abs(hit.point.distanceTo(hinge.localToWorld(inner))-.001)<1e-6);
  }
});

test('the three Spear service portals close at street level and the three office windows share the retained Howard glass',()=>{
  const root=new THREE.Group(),factory=sfMap.buildings.find(b=>b.id===192305909);
  addFolgerBuilding(factory,root,[]);root.updateMatrixWorld(true);
  const face=root.getObjectByName('Six Spear Street bays'),glass=root.getObjectByName('Folger · Howard entrance and display glazing');
  const step=Math.hypot(factory.p[1][0]-factory.p[0][0],factory.p[1][1]-factory.p[0][1])/6;
  const at=(x,y,z)=>face.localToWorld(new THREE.Vector3(x,y,z));
  const ray=(a,b)=>new THREE.Raycaster(a,b.clone().sub(a).normalize()).intersectObject(root)[0];
  const depth=hit=>face.worldToLocal(hit.point.clone()).z;
  for(let i=0;i<6;i++){
    const x=(i+.63)*step,service=i<3,front=service?-.010:.003,leaf=front-(service?.043:.035);
    const first=ray(at(x,.136,.18),at(x,.136,-.3));
    assert.ok(Math.abs(depth(first)-leaf)<1e-5,JSON.stringify([i,first.object.name,depth(first),leaf]));
    assert.equal(first.object===glass,!service);
    assert.ok(ray(at(x,.265,.18),at(x,.265,-.3)).object===glass,'transom '+i);
    if(i===3||i===4){
      const rear=ray(at(x,.254,leaf-.001),at(x,.254,-.28));
      assert.ok(Math.abs(depth(rear)+.202)<1e-5);
      const field=rear.object.geometry.attributes.facadeGrid;
      assert.equal(field.getZ(rear.face.a),-12);
      const top=ray(at(x,.141,-.13),at(x,0,-.13));
      assert.ok(Math.abs(top.point.y-.095)<1e-5);
    }
  }
  const howard=root.getObjectByName('Nine Howard Street bays');
  const cornerFrom=at(step*5.64,.153,-.034);
  const cornerTo=howard.localToWorld(new THREE.Vector3(.103,.153,-.032));
  const across=ray(cornerFrom,cornerTo);
  assert.ok(across.object===glass&&across.point.distanceTo(cornerTo)<1e-5,'The two corner windows share an open office');
  const floor=new THREE.Raycaster(cornerFrom.clone().lerp(cornerTo,.5),new THREE.Vector3(0,-1,0)).intersectObject(root)[0];
  assert.ok(Math.abs(floor.point.y-.045)<1e-5&&floor.face.normal.y>.99);
  // The adjacent fig sidewalk looks across the last two shop windows at an
  // angle. Through the penultimate aperture, glass precedes the actual jamb.
  const x=step*4.60,first=ray(at(x+.11,.145,.25),at(x,.145,-.03));
  assert.ok(first.object===glass,first.object.name);
  const later=ray(first.point.clone().lerp(at(x-.05,.145,-.2),.01),at(x-.05,.145,-.2));
  assert.ok(depth(later)<depth(first)-.05);
});

test('the Folger worker sits at the near office desk, writes on the sheet and leaves the batch when closed or distant',async()=>{
  const {createPeople}=await import('../app/people.ts'),{folgerOfficeWorker}=await import('../app/folger-building.ts');
  const root=new THREE.Group(),factory=sfMap.buildings.find(b=>b.id===192305909);
  addFolgerBuilding(factory,root,[]);root.updateMatrixWorld(true);
  const slot=3,people=createPeople(4,0,0,[],[slot]),update=folgerOfficeWorker(people,slot);
  const face=root.getObjectByName('Six Spear Street bays'),eye=new THREE.Vector3(-27.06,.145,-12.59);
  people.setViewer(eye.x,eye.z);
  const instance=(name,index)=>{
    const m=new THREE.Matrix4();people.group.getObjectByName(name).getMatrixAt(index,m);
    return new THREE.Vector3().setFromMatrixPosition(m);
  };
  const down=new THREE.Vector3(0,-1,0),under=(point,height)=>new THREE.Raycaster(
    point.clone().setY(height),down,0,.12).intersectObject(face)[0]?.point.y;
  const hands=[];
  assert.ok(people.isHidden(slot));
  for(const t of [298,310,298]){
    update(t,12,eye.x,eye.z);assert.ok(!people.isHidden(slot));
    const hand=instance('Wave accents',slot);hands.push(hand);
    assert.ok(Math.abs(under(hand,.107)-hand.y)<1e-5,'hand touches the paper on the desk');
    for(const j of [0,1]){
      const foot=instance('Foot contact shadows',slot*2+j);
      assert.ok(Math.abs(under(foot,.065)-.045)<1e-5&&Math.abs(foot.y-.045)<.0015);
    }
    const head=new THREE.Vector3();
    const mat=new THREE.Matrix4();people.heads.getMatrixAt(slot,mat);head.setFromMatrixPosition(mat);
    assert.ok(Math.abs(under(head,.079)-.072)<1e-5,'head and torso remain over the physical seat cushion');
    const toward=head.clone().sub(eye),ray=new THREE.Raycaster(eye,toward.clone().normalize(),0,toward.length());
    const hits=ray.intersectObject(root);
    assert.ok(hits.length&&hits.every(h=>h.object.material.transparent),'the desk worker is visible through the office glazing');
  }
  assert.ok(hands[0].distanceTo(hands[1])>.0005&&hands[0].distanceTo(hands[2])<1e-8);
  for(const [hour,away] of [[8.499,false],[17.5,false],[12,true]]){
    update(298,hour,eye.x+(away?30:0),eye.z);assert.ok(people.isHidden(slot));
    update(298,8.5,eye.x,eye.z);assert.ok(!people.isHidden(slot));
  }
});
