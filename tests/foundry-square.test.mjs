import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {addFoundryTerrace} from '../app/foundry-terrace.ts';
import {addFoundryPlazaGardens} from '../app/foundry-plaza-gardens.ts';
import {FacadePanels} from '../app/facade-panels.ts';
import {addFoundrySquare} from '../app/foundry-square.ts';
function point(u,v,h){return new T.Vector3(-27.00800104+.0012973094*u-.0084729829*v,.045+h*.06,-33.37263659+.0084728164*u+.001296584*v);}
function model(id){
  const group=new T.Group(),windows=[];assert.equal(addFoundrySquare({id},group,windows),true);
  group.updateMatrixWorld(true);return {group,mesh:group.children[0],windows};
}
const ray=(m,a,b)=>new T.Raycaster(a,b.clone().sub(a).normalize()).intersectObject(m)[0];
test('400 and 405 Howard have measured Fremont street walls, with dark recessed bays and upper setbacks',()=>{
  for(const [id,v,edge,base,upper] of [[136104348,52,32.24,32.6,-33],[136104349,510,28.98,31.6,-35]]){
    const {mesh}=model(id);
    const depths=[];
    for(let i=0;i<70;i++){
      const start=point(80,v+i/2,2),hit=ray(mesh,start,point(-100,v+i/2,2));
      assert.ok(hit&&hit.face.normal.dot(point(80,v,2).sub(point(-100,v,2)).normalize())>.95);
      depths.push(hit.distance);
    }
    const min=Math.min(...depths),max=Math.max(...depths);
    assert.ok(Math.abs(min-(80-edge)*.06/7)<.005);
    assert.ok(max-min>.017&&max-min<.024);
    const upperHit=ray(mesh,point(80,v,base+3),point(-100,v,base+3));
    assert.ok(Math.abs(upperHit.distance-(80-upper)*.06/7)<.004);
  }
});
test('the two roofs rise behind real terrace edges and 405 retains its inside court',()=>{
  for(const [id,cases] of [[136104348,[[0,60,32.6],[-160,-125,48.1],[-160,116-1,46.21]]],
    [136104349,[[0,450,31.6],[-90,415,46.1],[-90,741,41.53],[-200,590,10.5]]]]){
    const {mesh}=model(id);
    for(const [u,v,h] of cases){
      const hit=ray(mesh,point(u,v,65),point(u,v,0));
      assert.ok(hit&&hit.face.normal.y>.965&&Math.abs(hit.point.y-point(u,v,h).y)<.006,[id,u,v,h,hit?.point.y]);
    }
  }
});
test('one opaque mesh per address replaces both the low north parent and its generic upper part',()=>{
  for(const id of [136104348,136104349]){
    const {group,mesh,windows}=model(id),count=windows.length;
    assert.equal(addFoundrySquare({id:1410037751},group,windows),true);
    assert.equal(addFoundrySquare({id:192883909},group,windows),false);
    assert.equal(group.children.length,1);assert.equal(windows.length,count);assert.ok(count>=20&&count<55);
    const garden=new FacadePanels(),terrace=new FacadePanels(),point=([u,v],h)=>[u,h,v];
    addFoundryPlazaGardens(garden,id===136104349,point);
    if(id===136104349)addFoundryTerrace(terrace,point);
    const buildingAndGarden=(mesh.geometry.index.count-terrace.indices.length)/3;
    assert.ok(buildingAndGarden-garden.indices.length/3<4000);
    assert.ok(buildingAndGarden<9400);assert.equal(mesh.material.transparent,false);
    for(const p of windows){
      const n=new T.Vector3(Math.sin(p.ry),0,Math.cos(p.ry)),q=new T.Vector3(p.x,p.y,p.z);
      const hit=ray(mesh,q.clone().addScaledVector(n,.001),q.clone().addScaledVector(n,-.01));
      assert.ok(hit&&hit.distance<.003);
    }
  }
});

test('the ten inventoried evergreen figs stand in four-foot sidewalk cutouts with a central gap',async()=>{
  const {addFoundryTrees}=await import('../app/foundry-trees.ts');
  const group=new T.Group();
  const anchors=addFoundryTrees((geometry,color,x,y,z)=>{
    const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color}));
    mesh.position.set(x,y,z);group.add(mesh);return mesh;
  });
  assert.deepEqual(anchors.map(t=>t.id),Array.from({length:10},(_,i)=>190300+i));
  const wells=group.children.filter(m=>m.userData.treeSite);
  assert.equal(wells.length,10);
  for(const t of anchors){
    const well=wells.find(w=>w.userData.treeSite===t.id);
    assert.equal(well.name,'Tree cutout');assert.ok(Math.abs(well.scale.x-.3048*4*.06)<.00001);
    assert.ok(well.position.distanceTo(new T.Vector3(t.x,t.y,t.z))<.00001);
    assert.ok(group.children.some(m=>m.userData.plantCrown&&m.position.distanceTo(well.position)<.0001));
  }
  assert.ok(Math.hypot(anchors[4].x-anchors[5].x,anchors[4].z-anchors[5].z)/.06>17.5);
});

test('both First Street plazas have a recessed lobby below a suspended glass wall on each return',()=>{
  for(const [id,corner,runs] of [
    [136104348,[-394,31],[[[-542,31],[-394,31]],[[-394,31],[-394,132]]]],
    [136104349,[-394,466],[[[-393,311],[-394,466]],[[-394,466],[-552,466]]]],
  ]){
    const {mesh}=model(id);
    for(const [a,b] of runs){
      const du=b[0]-a[0],dv=b[1]-a[1],len=Math.hypot(du,dv),u=du/len,v=dv/len;
      const front=(s,h,d)=>point(a[0]+u*s-v*d*7,a[1]+v*s+u*d*7,h);
      let open=0,structure=0;
      for(let i=1;i<80;i++){
        const s=len*i/80;
        const hit=ray(mesh,front(s,2,2),front(s,2,-8));
        assert.ok(hit,JSON.stringify([id,corner,s]));
        if(hit.distance/.06>3.5)open++;
        else if(hit.distance/.06<2.5)structure++;
      }
      assert.ok(open>55&&structure>=3,[id,corner,open,structure]);
      const upper=ray(mesh,front(len*.44,18,2),front(len*.44,18,-8));
      assert.ok(upper&&upper.distance<.19);
    }
  }
});

test('the seven 405 column stations match the laser returns and the entrance steps back behind the arcade',()=>{
  const {mesh}=model(136104349);
  const depth=(v,h)=>ray(mesh,point(-470,v,h),point(-345,v,h)).distance/.06;
  for(const v of [316,338,359,381,402,423,444]){
    const u=-393-(v-311)/155;
    const closest=Math.min(...[-.7,0,.7].map(delta=>depth(v+delta,2)));
    assert.ok(Math.abs(closest-(u+470)/7)<.2);
  }
  const storefront=depth(374,1.35),door=depth(388,1.35);
  assert.ok(door-storefront>.56&&door-storefront<.84);
});

test('dusk spill falls off across the stone toward First Street, within the existing opaque mesh',()=>{
  const {mesh}=model(136104349),irradiance=mesh.geometry.getAttribute('signLight');
  function reflected(u,v){
    const hit=ray(mesh,point(u,v,.24),point(u,v,-2));
    assert.ok(hit&&hit.face.normal.y>.99);
    const {a,b,c}=hit.face,weights=hit.barycoord;
    return ['getX','getY','getZ'].map(get=>weights.x*irradiance[get](a)+weights.y*irradiance[get](b)+weights.z*irradiance[get](c));
  }
  const near=reflected(-400,405),far=reflected(-534,336);
  assert.ok(near[0]>5*far[0]&&near[0]>.11);
  assert.ok(near[0]>near[1]&&near[1]>near[2]&&far[0]>0);
});

test('400 Howard’s two street faces meet the surveyed walk with separate plinth, pier foot and green banded glazing',async()=>{
  const {mesh}=model(136104348),{addSurveyBlocks}=await import('../app/survey-blocks.ts');
  const ground=new T.Group();
  addSurveyBlocks(g=>{const m=new T.Mesh(g,new T.MeshBasicMaterial());ground.add(m);return m;});
  const color=hit=>new T.Color().fromBufferAttribute(hit.object.geometry.attributes.color,hit.face.a).getHexString();
  const energy=hit=>hit.object.geometry.attributes.signLight.getX(hit.face.a);
  for(const [a,b,dist,foot,window] of [[[32,134],[33,-205],0,.7,2.15],[[-394,132],[32,134],1,.70,2.18]]){
    const length=Math.hypot(b[0]-a[0],b[1]-a[1]),u=(b[0]-a[0])/length,v=(b[1]-a[1])/length;
    const p=(s,d,h)=>point(a[0]+u*s*7-v*d*7,a[1]+v*s*7+u*d*7,h);
    const along=s=>dist?length/7-s:s;
    const face=(s,h)=>ray(mesh,p(along(s),1.8,h),p(along(s),-2,h));
    const walk=ray(ground,p(along(foot),.07,2),p(along(foot),.07,-2));
    assert.ok(walk&&Math.abs(walk.point.y-.045)<1e-5);
    for(const [h,tint] of [[.006,'504f49'],[.68,'504f49'],[.72,'c4a165']])
      assert.equal(color(face(foot,h)),tint);
    const plinth=face(window,.72),room=face(window,1.45),shade=face(window,3.02),rail=face(window,3.60);
    assert.equal(color(plinth),'c4c4b9');assert.equal(color(room),'42544c');
    assert.equal(color(shade),'546e5e');assert.equal(color(rail),'344b43');
    assert.ok(Math.abs((room.distance-shade.distance)/.06-.92)<.002);
    assert.ok(energy(room)>0&&energy(room)<.075&&energy(plinth)===0&&energy(shade)===0);
    const s=p(along(window),-.16,1.8);
    const top=ray(mesh,s,p(along(window),-.16,.3));
    assert.ok(top.face.normal.y>.99&&Math.abs(top.point.y-point(0,0,.77).y)<1e-5);
  }
});

test('the 400 Howard hydrant sits on the flat walk behind the curb, clear of the corner signal',async()=>{
  const {addSurveyBlocks}=await import('../app/survey-blocks.ts');
  const {addFremontStandards,fremontPoles}=await import('../app/fremont-howard-signals.ts');
  const {StreetAssembly}=await import('../app/street-amenities.ts');
  const {driverPose}=await import('../app/driver-rides.ts');
  const {mesh}=model(136104348),foot=point(18,164,0),ground=new T.Group();
  addSurveyBlocks(g=>{const m=new T.Mesh(g);ground.add(m);return m;});
  const shell=new T.Box3(),sole=new Set(),p=new T.Vector3(),pos=mesh.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i);
    if(Math.hypot(p.x-foot.x,p.z-foot.z)>.06)continue;
    shell.expandByPoint(p);
    if(Math.abs(p.y-foot.y)>.00001)continue;
    const hit=ray(ground,p.clone().add(new T.Vector3(0,.03,0)),p);
    assert.ok(hit&&p.distanceTo(hit.point)<.00001&&hit.face.normal.y>.9999);
    sole.add(p.x+','+p.z);
  }
  assert.equal(sole.size,8);
  assert.ok(Math.abs(shell.min.y-foot.y)<.00001);
  assert.ok((shell.max.y-foot.y)/.06>.68&&(shell.max.y-foot.y)/.06<.78);
  const curb=ray(ground,point(18,183,-.12),point(18,150,-.12));
  assert.ok(curb&&Math.abs(curb.face.normal.y)<.01);
  const setback=Math.hypot(curb.point.x-foot.x,curb.point.z-foot.z)/.06;
  assert.ok(setback>.85&&setback<1.15,'one metre behind the street-facing curb');
  const east=point(1,0,0).sub(point(0,0,0)).normalize();
  assert.ok(fremontPoles.nw.clone().sub(foot).dot(east)>.18);
  const signals=new StreetAssembly();addFremontStandards(signals);
  for(const part of signals.parts)assert.ok(!shell.intersectsBox(new T.Box3().setFromObject(part)));
  const eye=new T.Vector3().copy(driverPose('bridge',251).eye);
  const body=ray(mesh,eye,point(18,164,.48));
  assert.ok(body&&shell.containsPoint(body.point));
});

test('the t251 passenger sees the 400 Howard pale plinth against the ochre corner and a deeper lower window',async()=>{
  const {driverPose}=await import('../app/driver-rides.ts');
  const {mesh}=model(136104348),eye=new T.Vector3().copy(driverPose('bridge',251).eye);
  const seen=(u,v,h)=>{
    const hit=ray(mesh,eye,point(u,v,h));
    return new T.Color().fromBufferAttribute(mesh.geometry.attributes.color,hit.face.a).getHexString();
  };
  assert.equal(seen(32,131,.38),'504f49');
  assert.equal(seen(32,131,1.16),'c4a165');
  assert.equal(seen(31.7,115.3,.49),'c4c4b9');
  assert.equal(seen(23.4,100,1.45),'42544c');
});

test('no sky is visible through upper spandrels or rails along either street at either Foundry building',()=>{
  const camera=new T.Vector3(-28.5127025742,.1668,-30.7404179672);
  const cases=[[136104348,[32,134],[33,-205],32.6], [136104348,[-394,132],[32,134],32.6],
    [136104349,[30,312],[-393,311],31.6],[136104349,[27,893],[30,312],31.6]];
  for(const [id,a,b,base] of cases){
    const {mesh}=model(id),du=b[0]-a[0],dv=b[1]-a[1],length=Math.hypot(du,dv);
    const at=(f,h,d=0)=>point(a[0]+du*f-7*d*dv/length,a[1]+dv*f+7*d*du/length,h);
    if(id===136104348&&a[0]===32){
      const formerlyOpen=at(.045,12.51);
      const hit=new T.Raycaster(camera,formerlyOpen.clone().sub(camera).normalize(),0,camera.distanceTo(formerlyOpen)*1.28).intersectObject(mesh)[0];
      assert.ok(hit,'westbound photo eye through the third-storey rail');
    }
    const missed=[];
    for(const [fraction,eye] of [[.045,camera],[.065,camera],[.115,at(.215,1.62,5.5)],[.895,at(.84,1.4,6.25)]]){
      for(let h=6.1;h<base;h+=.061){
        const dest=at(fraction,h),max=eye.distanceTo(dest)*1.33+.012;
        const hit=new T.Raycaster(eye,dest.clone().sub(eye).normalize(),0,max).intersectObject(mesh)[0];
        if(!hit)missed.push([fraction,+h.toFixed(3)]);
      }
    }
    assert.equal(missed.length,0,JSON.stringify({id,a,misses:missed.length,first:missed.slice(0,4)}));
  }
});
