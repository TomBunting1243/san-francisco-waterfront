import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {add215Fremont,fremontGuardGlassName} from '../app/215-fremont.ts';
function point(s,t,h){
  const u=206+t*7,v=311+s*7;
  return new T.Vector3(-27.00800104+.0012973094*u-.0084729829*v,.045+h*.06,-33.37263659+.0084728164*u+.0012965840*v);
}
function model(){
  const root=new T.Group(),panes=[];assert.equal(add215Fremont({id:192883909},root,panes),true);
  root.updateMatrixWorld(true);return {root,panes,mesh:root.children[0]};
}
const sample=(mesh,from,to)=>new T.Raycaster(from,to.clone().sub(from).normalize()).intersectObject(mesh)[0];
test('Fremont shop glass and lobby stand behind a seven-bay open colonnade on the surveyed outer wall',()=>{
  const {root,mesh}=model();
  for(const s of [3,9,15,21,27,33,39]){
    const o=point(s,-6,2.35),hit=sample(root,o,point(s,0,2.35));
    assert.ok(hit&&Math.abs(hit.distance-(s===39?8.88:8.7)*.06)<.0002,String(s));
  }
  for(const s of [6.61,12.71,18.81,24.91,31.01,37.11]){
    const o=point(s,-6,1.7),hit=sample(mesh,o,point(s,0,1.7));
    assert.ok(hit&&Math.abs(hit.distance-6.03*.06)<.0002);
  }
  const floor=sample(mesh,point(15,1,1.7),point(15,1,0));
  const soffit=sample(mesh,point(15,1,1.7),point(15,1,6));
  assert.ok(Math.abs(floor.point.y-point(15,1,.75*(36.6-15)/(36.6-7.75)).y)<.0001&&floor.face.normal.y>.99);
  assert.ok(Math.abs(soffit.point.y-point(15,1,4.12).y)<.0001&&soffit.face.normal.y<-.99);
});
test('public corner roof terrace steps up to the eighth floor with rear services outside the street frontage',()=>{
  const {mesh}=model();
  for(const [s,t,h] of [[1,5,29.18],[10,5,33.78],[42,28,37.7],[48,60,29.18]]){
    const hit=sample(mesh,point(s,t,45),point(s,t,0));
    assert.ok(hit&&hit.face.normal.y>.99&&Math.abs(hit.point.y-point(s,t,h).y)<.0001,[s,t,h]);
  }
  assert.equal(sample(mesh,point(-.5,1,45),point(-.5,1,0)),undefined);
  assert.equal(sample(mesh,point(10,-.5,45),point(10,-.5,0)),undefined);
});
test('one replacement owns the correct OSM parcel and registers emitting glass only on the street elevations',()=>{
  const {root,mesh,panes}=model();
  assert.equal(add215Fremont({id:192883917},root,panes),false);
  assert.equal(root.children.length,2);assert.equal(root.children[1].name,fremontGuardGlassName);assert.ok(mesh.geometry.index.count/3<3225&&panes.length>15);
  for(const p of panes){
    const n=new T.Vector3(Math.sin(p.ry),0,Math.cos(p.ry)),pt=new T.Vector3(p.x,p.y,p.z);
    const hit=sample(mesh,pt.clone().addScaledVector(n,.001),pt.clone().addScaledVector(n,-.005));
    assert.ok(hit&&hit.distance<.003);
  }
});

test('the t251 passenger sees the office ceiling bands behind the sash and diagonal steel, above a muted corner arcade',async()=>{
  const {driverPose}=await import('../app/driver-rides.ts');
  const {root,mesh,panes}=model(),rooms=mesh.getObjectByName('215 Fremont / occupied office glazing');
  const eye=new T.Vector3().copy(driverPose('bridge',251).eye),hit=(s,t,h)=>sample(root,eye,point(s,t,h));
  assert.ok(rooms.geometry.hasAttribute('facadeGrid')&&!mesh.geometry.hasAttribute('facadeGrid'));
  const g=rooms.geometry,grid=g.attributes.facadeGrid;
  assert.ok(grid.count<2345&&grid.count===g.attributes.position.count);
  assert.ok(mesh.geometry.index.count/3+g.index.count/3<4380);
  const office=hit(2.85,.12,7.88);
  assert.equal(office.object,rooms);
  assert.ok(office.point.distanceTo(point(2.85,.12,7.88))<.00001);
  const fascia=hit(4.7,0,4.58);
  assert.equal(fascia.object,rooms);
  assert.ok(grid.getX(fascia.face.a)<.045);
  const pier=hit(.51,.16,1.6);assert.equal(pier.object,mesh);
  const straight=(s,h)=>sample(root,point(s,-1,h),point(s,1,h));
  const sill=4.70+.44,head=4.70+4.08-.12,mid=sill+(head-sill)*.70;
  // Positives on either side of the physical curtain-wall transom. The metal
  // remains in front, both here and on the exterior diagonal at midspan.
  assert.equal(straight(1.50,mid-.16).object,rooms);
  assert.equal(straight(1.50,mid+.0325).object,mesh);
  assert.equal(straight(1.50,mid+.15).object,rooms);
  assert.equal(straight(3.05,(head+sill)/2).object,mesh);
  assert.equal(straight(2.85,1.75).object,root.getObjectByName(fremontGuardGlassName));
  assert.equal(straight(2.10,4.55).object,rooms);
  assert.equal(straight(20,4.55).object,mesh);
  assert.equal(straight(3.05+3*6.10,26.8).object,mesh,'dark upper run');
  assert.equal(panes.length,25,'only the upper office panes get separate occupancy cards');
});

test('the photographed office receiver uses a dusk-to-late schedule in the existing façade shader',async()=>{
  const {createFacadeClock,applyDowntownGlazing}=await import('../app/downtown-buildings.ts');
  const {bakeRigidChunk}=await import('../app/city-blocks.ts');
  const {mesh}=model(),rooms=mesh.children[0],clock=createFacadeClock(),mat=new T.MeshStandardMaterial();
  applyDowntownGlazing(mat,clock);
  const g=bakeRigidChunk('occupied offices',[rooms],mat).geometry;
  const grid=g.attributes.facadeGrid;
  assert.deepEqual(grid.array,rooms.geometry.attributes.facadeGrid.array);
  const colors=new Set(),lateLevels=new Set();
  for(let i=0;i<grid.count;i++){
    assert.equal(grid.getZ(i),-3);
    if(grid.getX(i)>.095&&g.attributes.position.getY(i)>point(0,0,4.7).y){lateLevels.add(grid.getY(i).toFixed(3));colors.add(grid.getW(i).toFixed(2));}
  }
  assert.equal(colors.size,2);assert.equal(lateLevels.size,3);
  const shader={vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader,uniforms:{}};
  mat.onBeforeCompile(shader,{});
  const branch=shader.fragmentShader.split('if(buildingGrid.z== -3.){')[1].split('}else if(buildingGrid.z< -1.5)')[0];
  assert.ok(!branch.includes('diffuseColor')&&branch.includes('roomEmission=')&&branch.includes('smoothstep(.02,.58,roomNight)'));
  assert.ok(branch.includes('smoothstep(.045,.44,roomQuiet)')&&branch.includes('mix(1.,buildingGrid.y,late)*clamp(roomShare/.37,0.,1.)'));
  assert.equal(shader.uniforms.roomQuiet,clock.quiet);assert.equal(shader.uniforms.roomNight,clock.night);
  const scale=(h,m,night,share,retained)=>{
    clock.setFacadeClock(h,m,night,share);
    return T.MathUtils.lerp(1,retained,T.MathUtils.smoothstep(clock.quiet.value,.045,.44))*
      T.MathUtils.clamp(clock.litShare.value/.37,0,1)*T.MathUtils.smoothstep(clock.night.value,.02,.58);
  };
  assert.equal(scale(12,0,0,0,.55),0);
  assert.equal(scale(18,30,.75,.40,.55),1);
  assert.ok(scale(22,30,1,.30,.55)<.56&&scale(22,30,1,.30,.035)<.23);
  assert.ok(scale(0,15,1,.30,.035)<.04);
  mat.dispose();g.dispose();
});


test('215 has a longitudinal stair inside the first pier, a raised porch and see-through framed guards',()=>{
  const {root,mesh}=model(),guard=root.getObjectByName(fremontGuardGlassName);
  assert.ok(guard.material.transparent&&!guard.material.depthWrite&&guard.material.opacity<.25);
  assert.equal(guard.geometry.index.count/3,220,'guard, shop windows and six Howard door leaves share one batch');
  const floor=s=>sample(mesh,point(s,1.35,2.5),point(s,1.35,-1));
  for(const [s,h] of [[5,0],[6.2,.15],[6.5,.30],[6.9,.45],[7.2,.60],[7.55,.75],[36.9,0]]){
    const hit=floor(s);assert.ok(hit&&Math.abs(hit.point.y-point(s,1.35,h).y)<1e-5,[s,h]);
  }
  const through=(subject,s,h)=>sample(subject,point(s,-1,h),point(s,3,h));
  for(const [s,h] of [[8,.50],[14,.45],[20,.25]]){
    const base=through(mesh,s,h);assert.ok(base.point.distanceTo(point(s,.16,h))<1e-4);
    assert.equal(through(root,s,h+.65).object,guard);
    assert.ok(through(mesh,s,h+.65).distance>3.7*.06);
  }
  assert.ok(through(guard,39,1).point.distanceTo(point(39,2.88,1))<1e-4);
  assert.ok(through(root,39,.3).point.distanceTo(point(39,2.88,.3))<1e-4);
  const threshold=34.4,h=(floor(threshold).point.y-.045)/.06;
  assert.ok(h>0&&h<.1);
  const door=sample(root,point(threshold,1.5,h+.36),point(threshold,3,h+.36));
  assert.ok(door.point.distanceTo(point(threshold,2.88,h+.36))<1e-4);
});

test('the photographed Howard hydrant stands clear of the ramp panel with its ports above the sidewalk',async()=>{
  const {addSurveyBlocks}=await import('../app/survey-blocks.ts');
  const {root,mesh}=model(),street=[];
  addSurveyBlocks((g,color)=>{
    const m=new T.Mesh(g,new T.MeshBasicMaterial({color}));street.push(m);return m;
  });
  const s=(294.497865-311)/7,t=(210.288114-206)/7;
  const center=point(s,t,0);center.y=.0394905;
  const axis=(ds,dt,h)=>point(s+ds,t+dt,(center.y-.045)/.06+h);
  const at=(ds,dt)=>new T.Raycaster(axis(ds,dt,1.1),new T.Vector3(0,-1,0),0,.1).intersectObjects(street)[0];
  for(const [ds,dt] of [[0,0],[.105,0],[-.105,0],[0,.105],[0,-.105]]){
    const walk=at(ds,dt);
    assert.ok(walk&&Math.abs(walk.point.y-center.y)<.0015);
    const color=new T.Color().fromBufferAttribute(walk.object.geometry.attributes.color,walk.face.a);
    assert.notEqual(color.getHexString(),'c0a16b');
    assert.ok(walk.point.y>=axis(ds,dt,-.035).y);
  }
  const exposure=mesh.geometry.getAttribute('roadExposure');
  assert.ok(exposure&&exposure.count===mesh.geometry.attributes.position.count);
  for(let i=0;i<exposure.count;i++)if(mesh.geometry.attributes.position.getY(i)>.34)assert.equal(exposure.getX(i),0);
  const top=sample(mesh,axis(.004,.004,1.2),axis(.004,.004,0));
  assert.ok(top&&Math.abs(top.point.y-center.y-.825*.06)<.00001);
  assert.equal(exposure.getX(top.face.a),5);
  for(const [ds,dt] of [[-1,0],[0,-1],[0,1]]){
    const cap=sample(mesh,axis(ds*.5,dt*.5,.483),axis(0,0,.483));
    assert.ok(cap&&Math.abs(cap.distance/.06-(.50-.218))<.001);
  }
  const eye=new T.Vector3(-30.637439855,.1018,-31.421926587);
  const target=axis(0,0,.72),ray=new T.Raycaster(eye,target.clone().sub(eye).normalize(),0,eye.distanceTo(target));
  const hit=ray.intersectObjects([...root.children,...street],true)[0];
  assert.equal(hit?.object,mesh);
  assert.ok(hit.point.distanceTo(target)<.012);
});

test('the Howard corner sill meets a continuous threshold from the municipal walk to both shop faces',async()=>{
  const {addSurveyBlocks}=await import('../app/survey-blocks.ts');
  const {mesh,root}=model(),street=[];
  addSurveyBlocks(g=>{
    const surface=new T.Mesh(g,new T.MeshBasicMaterial());street.push(surface);return surface;
  });
  for(const t of [2.68,2.72,3.0,4.5,5.86,5.90]){
    const walk=new T.Raycaster(point(-.02,t,.8),new T.Vector3(0,-1,0)).intersectObjects(street)[0];
    assert.ok(walk&&Math.abs(walk.point.y-.045)<1e-6);
    for(const s of [.002,.11,.249]){
      const hit=sample(mesh,point(s,t,.8),point(s,t,-1));
      assert.ok(hit&&hit.face.normal.y>.99&&Math.abs(hit.point.y-walk.point.y)<1e-6,`s=${s} t=${t}`);
    }
    if(t>2.7){
      for(const h of [.015,.43,.46]){
        const hit=sample(root,point(-.4,t,h),point(1,t,h));
        assert.ok(hit&&hit.point.distanceTo(point(.25,t,h))<1e-5);
      }
    }
  }
});

test('the Howard café sill closes the reveal between the window and recessed stone',()=>{
  const {mesh}=model(),eye=new T.Vector3(-28.9171855754,.1018,-31.0350358056);
  for(const t of [6,9,12]){
    const cap=point(.256,t,.44),hit=sample(mesh,eye,cap);
    assert.ok(hit?.point.distanceTo(cap)<1e-5&&hit.face.normal.y>.99,`Howard sill at ${t} m`);
  }
});

test('a public sidewalk eye sees past clear glass to distinct café and counter-service interiors',()=>{
  const {root,mesh}=model(),clear=root.getObjectByName(fremontGuardGlassName);
  const pigment=hit=>new T.Color().fromBufferAttribute(hit.object.geometry.attributes.color,hit.face.a).getHexString();
  const tiles=point(3.38,11.30,1.38);
  for(const s of [2.9,3.88]){
    const eye=point(s,-3.3,1.6),window=sample(clear,eye,tiles),counter=sample(mesh,eye,tiles);
    assert.ok(counter.point.distanceTo(tiles)<1e-5,[s,pigment(counter),counter.distance/.06]);
    assert.equal(pigment(counter),'39464c');
    assert.equal(mesh.geometry.attributes.roadExposure.getX(counter.face.a),0);
    const plane=point(s+(3.38-s)*6/14.6,2.7,1.6+(1.38-1.6)*6/14.6);
    assert.ok(window.point.distanceTo(plane)<1e-5);
    assert.ok(counter.distance-window.distance>8.5*.06);
  }
  const howardEye=point(-3.6,11.6,1.7),end=point(.95,11.6,1.56);
  assert.equal(pigment(sample(mesh,howardEye,end)),'39464c','also visible through the Howard windows');
  const pier=sample(mesh,point(6.61,-3,1.6),point(6.61,12,1.6));
  assert.ok(pier.point.distanceTo(point(6.61,.03,1.6))<1e-5);
  const eye=point(28.35,-3,2.05),wood=sample(mesh,eye,point(28.56,6.36,1.04));
  assert.ok(['886246','8c6549','846048','896448'].includes(pigment(wood)));
  for(const [s,d] of [[9.8,2.88],[16.8,2.88],[22.0,2.88],[28.18,2.88],[34.6,2.88],[38.78,2.88],[3.4,2.7]]){
    const door=sample(clear,point(s,1.8,1.65),point(s,4,1.65));
    assert.ok(door.point.distanceTo(point(s,d,1.65))<1e-5,s);
  }
  const room=mesh.getObjectByName('215 Fremont / occupied office glazing');
  const pass=sample(mesh,point(3.38,-3,1.8),point(3.38,12.8,2.32));
  assert.equal(pass.object,room);
  assert.ok(pass.point.distanceTo(point(3.38,12.8,2.32))<1e-5);
  assert.ok(room.geometry.attributes.facadeGrid.getY(pass.face.a)<.2,'the pass dims late');
});

test('pendants transmit amber sideways and both counters receive local reflections on their original surfaces',async()=>{
  const {createFacadeClock}=await import('../app/downtown-buildings.ts');
  const {mesh}=model(),lights=mesh.children[0],clock=createFacadeClock();
  function receiver(from,to){
    const hit=sample(mesh,from,to);
    assert.equal(hit?.object,lights);
    const g=lights.geometry,{a,b,c,normal}=hit.face;
    const vertices=[a,b,c].map(i=>new T.Vector3().fromBufferAttribute(g.attributes.position,i));
    const bary=T.Triangle.getBarycoord(hit.point,...vertices,new T.Vector3()),grid=g.attributes.facadeGrid;
    const value=(channel)=>[a,b,c].reduce((sum,index,j)=>sum+bary.getComponent(j)*grid.getComponent(index,channel),0);
    return {normal,power:value(0),late:value(1),tint:value(3)};
  }
  const shade=h=>receiver(point(29.62,6.55,h),point(29.62,6.9,h));
  const amber=shade(3.20);
  assert.ok(amber.power>.5&&amber.tint< -1&&amber.normal.y<.4&&amber.power>shade(3.34).power*1.6);
  const bottom=receiver(point(29.61,6.9,3.0),point(29.61,6.9,3.3));
  assert.ok(bottom.normal.y<-.99&&bottom.power>amber.power);
  const cap=(s,t)=>receiver(point(s,t,1.6),point(s,t,1));
  const warmStone=cap(29.7,7.2),endStone=cap(28,8.46);
  assert.ok(warmStone.normal.y>.99&&warmStone.power>endStone.power*1.6);
  const oak=h=>receiver(point(28.43,6.1,h),point(28.43,6.6,h));
  assert.ok(oak(1.16).power>oak(.36).power*2&&oak(1.16).normal.y<.01);
  const floor=.75*(36.6-9.80)/(36.6-7.75);
  const lip=(s,h)=>receiver(point(s,10.5,floor+h),point(s,11.5,floor+h));
  const glow=lip(4.64,2.14);
  assert.ok(glow.power>lip(3.4,2.14).power*2&&glow.power>lip(4.64,2.62).power*3);
  const steel=s=>receiver(point(s,11.45,floor+1.41),point(s,11.45,floor+1.05));
  assert.ok(steel(4.6).normal.y>.99&&steel(4.6).power>steel(3.4).power*2);
  const radiance=(hour,minute,night,share,face)=>{
    clock.setFacadeClock(hour,minute,night,share);
    return face.power*T.MathUtils.lerp(1,face.late,T.MathUtils.smoothstep(clock.quiet.value,.045,.44))*
      T.MathUtils.clamp(clock.litShare.value/.37,0,1)*T.MathUtils.smoothstep(clock.night.value,.02,.58);
  };
  for(const face of [amber,warmStone,glow]){
    assert.equal(radiance(12,0,0,0,face),0);
    assert.ok(radiance(18,30,.75,.40,face)>.99*face.power);
    assert.ok(radiance(0,15,1,.30,face)<.11*face.power);
  }
});

test('5B timber courses continue around the nose above a recessed kick; the supported straight guard clears both ends',()=>{
  const {root,mesh}=model(),clear=root.getObjectByName(fremontGuardGlassName);
  const tint=hit=>new T.Color().fromBufferAttribute(hit.object.geometry.attributes.color,hit.face.a).getHexString();
  const bar=(s,h)=>sample(mesh,point(s,6.1,h),point(s,7,h));
  const kick=bar(28.4,.27),grain=bar(28.4,.45);
  assert.equal(tint(kick),'403b34');
  assert.ok(kick.distance-grain.distance>.025*.06);
  const colors=new Set();
  for(let h=.345;h<1.18;h+=.005){
    const a=tint(bar(28.4,h));
    assert.equal(a,tint(bar(28.1,h)));
    colors.add(a);
  }
  assert.equal(colors.size,5);
  const glass=sample(clear,point(29.765,6.43,1.57),point(29.765,7.5,1.57));
  assert.ok(glass.point.distanceTo(point(29.765,7.10,1.57))<1e-5);
  for(const s of [29.12,30.41]){
    const t=6.72+(s-29.06)*.76/1.41;
    const post=sample(mesh,point(s,t-.25,1.32),point(s,t+.3,1.32));
    assert.ok(post&&post.distance<.25*.06);
  }
  const overNose=sample(clear,point(28.4,6.1,1.56),point(28.4,7,1.56));
  assert.ok(!overNose||overNose.distance>.2);
});

test('corner café floor edge has an opaque rim and the Howard soffit meets a single interior ceiling',()=>{
  const {mesh}=model(),base=.75*(36.6-9.8)/(36.6-7.75);
  for(const s of [.48,2.31,4.22]){
    const rim=sample(mesh,point(s,1.8,base-.035),point(s,3,base-.035));
    assert.ok(rim.point.distanceTo(point(s,2.712,base-.035))<1e-5);
    const above=sample(mesh,point(s,1.8,base+.06),point(s,3,base+.06));
    assert.ok(above.distance>1*.06);
  }
  for(const s of [.12,.26,.58]){
    const ray=new T.Raycaster(point(s,5.2,3.8),new T.Vector3(0,1,0),0,.03);
    const faces=ray.intersectObject(mesh);
    assert.equal(faces.length,1,s);
    assert.ok(faces[0].face.normal.y<-.99);
  }
});

test('the Fremont arcade has two opposing outer braces and a clear passage behind both',()=>{
  const {mesh}=model();
  const pigment=hit=>new T.Color().fromBufferAttribute(hit.object.geometry.attributes.color,hit.face.a).getHexString();
  for(const [s,h] of [[7.625,3.29],[10.675,1.58],[19.825,1.48],[22.875,3.24]]){
    const face=sample(mesh,point(s,.37,h),point(s,.70,h));
    assert.ok(face.point.distanceTo(point(s,.39,h))<1e-5,[s,h]);
    assert.equal(pigment(face),'a4afae');
    assert.equal(mesh.geometry.attributes.roadExposure.getX(face.face.a),5);
    const back=sample(mesh,point(s,.80,h),point(s,.40,h));
    assert.ok(back.point.distanceTo(point(s,.60,h))<1e-5);
  }
  // From the matched street eye the former cut end pierced the Howard-facing
  // skin near the first interior pier head.
  const eye=point(-3.9,-6.15,1.55),skin=point(6.1,.41,3.99),direction=skin.clone().sub(eye);
  const hits=new T.Raycaster(eye,direction.clone().normalize(),0,direction.length()+.00002).intersectObject(mesh);
  assert.equal(hits.length,1);
  assert.equal(pigment(hits[0]),'acafa7');
  assert.ok(hits[0].point.distanceTo(skin)<1e-5);
  const mid=sample(mesh,point(15,.37,2.4),point(15,3,2.4));
  assert.ok(mid.distance>2*.06);
  const start=point(7,1.25,2),end=point(24,1.25,2);
  const passage=new T.Raycaster(start,end.clone().sub(start).normalize(),0,start.distanceTo(end));
  assert.equal(passage.intersectObject(mesh).length,0);
});

test('the generic café plaque spans the first interior pier in the passenger sightline',async()=>{
  const {driverPose}=await import('../app/driver-rides.ts');
  const {mesh}=model(),eye=new T.Vector3().copy(driverPose('bridge',251).eye);
  const faceAt=(s,h)=>sample(mesh,eye,point(s,-.018,h));
  const pigment=hit=>new T.Color().fromBufferAttribute(hit.object.geometry.attributes.color,hit.face.a).getHexString();
  for(const s of [4.68,7.14]){
    const plaque=faceAt(s,4.39);
    assert.equal(pigment(plaque),'343f42');
    assert.ok(plaque.point.distanceTo(point(s,-.018,4.39))<1e-5);
  }
  // Sample across both words so a font change can move individual strokes.
  for(const [left,right] of [[5.1,5.8],[6.1,6.7]]){
    let visible=false;
    for(let s=left;s<right;s+=.012){
      const target=point(s,-.029,4.39),ink=sample(mesh,eye,target);
      if(pigment(ink)==='c9ccc1'&&ink.point.distanceTo(target)<1e-5){visible=true;break;}
    }
    assert.ok(visible,`lettering visible between ${left} and ${right} m`);
  }
});

test('seven Fremont arcade pier casings follow the plan width depth and common pitch down to the walk',()=>{
  const {mesh}=model(),color=hit=>new T.Color().fromBufferAttribute(mesh.geometry.attributes.color,hit.face.a).getHexString();
  for(let i=0;i<7;i++){
    const s=i*6.10,front=i===0?.16:.03;
    for(const ds of [.03,.49,.99]){
      const hit=sample(mesh,point(s+ds,-1,2.1),point(s+ds,2,2.1));
      assert.ok(hit.point.distanceTo(point(s+ds,front,2.1))<1e-5,'full casing '+[i,ds]);
      const back=sample(mesh,point(s+ds,1.30,2.1),point(s+ds,0,2.1));
      assert.ok(back.point.distanceTo(point(s+ds,front+.89,2.1))<1e-5);
    }
    assert.ok(sample(mesh,point(s+1.08,-1,2.15),point(s+1.08,3,2.15)).distance>2*.06);
    const foot=sample(mesh,point(s+.58,-1,.015),point(s+.58,2,.015));
    assert.ok(foot.point.distanceTo(point(s+.58,front,.015))<1e-5);
  }
  for(const h of [.63,1.045,1.6]){
    const f=sample(mesh,point(.26,-1,h),point(.26,1,h));
    const side=sample(mesh,point(-1,.55,h),point(.6,.55,h));
    assert.equal(color(f)==='858d89',h===1.045);
    assert.equal(color(side)==='858d89',h===1.045);
    assert.equal(mesh.geometry.attributes.roadExposure.getX(f.face.a),5);
  }
});

test('three Howard retail units have paired glazed doors with flush thresholds behind the public walk',async()=>{
  const {mesh,root}=model(),glazing=root.getObjectByName(fremontGuardGlassName);
  for(const t of [20.95,27.05,33.15]){
    for(const offset of [-.45,.45]){
      const o=point(-4,t+offset,1.55),hit=sample(root,o,point(1,t+offset,1.55));
      assert.equal(hit?.object===glazing,true,'glazed leaf at '+(t+offset));
      assert.ok(hit.point.distanceTo(point(.74,t+offset,1.55))<.00005);
      const back=sample(mesh,o,point(4,t+offset,1.55));
      const depth=t<22?6.65:t<30?12.3:25.8;
      assert.ok(back.point.distanceTo(point(depth,t+offset,1.55))<.00005);
    }
    for(const s of [.15,.48,.70]){
      const floor=sample(mesh,point(s,t,1),point(s,t,-1));
      assert.ok(floor.face.normal.y>.99&&Math.abs(floor.point.y-.045)<.00001);
    }
    const stile=sample(mesh,point(-3,t,1.6),point(2,t,1.6));
    assert.ok(stile.point.distanceTo(point(.74,t,1.6))<.00005);
    const sill=sample(mesh,point(-3,t+1.3,.2),point(2,t+1.3,.2));
    assert.ok(sill.point.distanceTo(point(.25,t+1.3,.2))<.00005);
  }
  const {driverPose}=await import('../app/driver-rides.ts');
  const eye=new T.Vector3().copy(driverPose('bridge',258).eye),target=point(.74,21.4,1.55);
  const passenger=sample(root,eye,target);
  assert.equal(passenger?.object===glazing,true);
  assert.ok(passenger.point.distanceTo(target)<.00001);
});

test('the Howard suite study eye sees through the leaves to a separate lit wall and service counter',()=>{
  const {mesh,root}=model(),rooms=mesh.getObjectByName('215 Fremont / occupied office glazing');
  const glass=root.getObjectByName(fremontGuardGlassName),eye=point(-6,18,1.55);
  const doorway=point(.74,21.4,1.55),pane=sample(root,eye,doorway),wall=sample(mesh,eye,doorway);
  assert.equal(pane.object,glass);assert.equal(wall.object,rooms);
  assert.ok(wall.distance-pane.distance>3*.06,'the oblique study ray enters the room');
  const grid=rooms.geometry.getAttribute('facadeGrid');
  assert.ok(grid.getX(wall.face.a)>.01&&grid.getY(wall.face.a)<.2);
  const counter=point(2.65,22.45,.83);
  const front=sample(mesh,eye,counter);
  assert.ok(front.point.distanceTo(counter)<.00005&&front.object===rooms);
  // Side windows also give a view into each room. The pull stands proud
  // of the closed glass where a hand reaches it from the threshold.
  for(const t of [20.95,27.05,33.15]){
    const o=point(-4,t+1.3,1.48);
    assert.equal(sample(root,o,point(0,t+1.3,1.48)).object,glass);
    assert.ok(sample(mesh,o,point(1,t+1.3,1.48)).distance>6*.06);
    const pull=sample(root,point(-2,t+.17,1.05),point(1,t+.17,1.05));
    assert.equal(pull.object,mesh);
    assert.ok(pull.point.distanceTo(point(.675,t+.17,1.05))<.00005);
  }
  // The photographed empty Suite 1 retains its stair at the plan position.
  const step=sample(mesh,point(5.31,33.15,2.7),point(5.31,33.15,0));
  assert.ok(step.point.distanceTo(point(5.31,33.15,.465))<.00005&&step.face.normal.y>.99);
  const strip=sample(rooms,point(3.08,33.15,2.0),point(3.08,33.15,4.2));
  assert.ok(strip.face.normal.y<-.99&&grid.getX(strip.face.a)>.2&&grid.getY(strip.face.a)<.05);
});
