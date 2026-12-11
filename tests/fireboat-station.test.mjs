import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {createLandscape} from '../app/landscape.ts';
import {firehouseFloat} from '../app/fireboat-station.ts';
import {fireboatCycle,fireboatPose} from '../app/fireboat.ts';
import {harborDatum,waterSurface} from '../app/water-surface.ts';

test('the surveyed historic firehouse, overlook, ramps and floating station meet the rendered shore at each tide',()=>{
  const world=createLandscape();
  world.root.updateMatrixWorld(true);
  const local=world.architectureChunks.filter(mesh=>{
    const b=mesh.geometry.boundingBox;
    return b.max.x>=-47&&b.min.x<=-43&&b.max.z>=-.8&&b.min.z<=5;
  });
  const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
  function top(x,z,above=1.5){
    ray.ray.origin.set(x,above,z);
    return ray.intersectObjects(local,false)[0]?.point.y??-Infinity;
  }
  const foot=.3048*.06,deck=waterSurface.level+5*foot;
  const corners=firehouseFloat.p;
  assert.ok(Math.abs(Math.hypot(corners[0][0]-corners[1][0],corners[0][1]-corners[1][1])/foot-173)<1);
  assert.ok(Math.abs(Math.hypot(corners[1][0]-corners[2][0],corners[1][1]-corners[2][1])/foot-96)<1);
  const historicRoof=top(-44.45,.20),roof=top(-45.36,3.50),pile=top(-44.813,4.811);
  assert.ok(historicRoof>.54&&historicRoof<.60,'landmark roof over the registered 1915 footprint');
  assert.ok(roof>.6&&roof<.95,'two-storey mapped floating house');
  assert.ok(pile>.30&&pile<.35,'top of the fixed guide');
  const panes=world.tidalPanes.filter(({i})=>{
    const a=world.windowMesh.instanceMatrix.array;
    return a[i*16+12]<-44&&a[i*16+12]>-46.5&&a[i*16+14]>1.8;
  });
  assert.ok(panes.length>5);
  for(const tide of [-.075,0,.085,0]){
    world.updateTide(tide);
    assert.ok(Math.abs(top(-44.45,.20)-historicRoof)<.0001);
    assert.ok(Math.abs(top(-45.36,3.50)-roof-tide)<.0001);
    assert.ok(Math.abs(top(-45.81,2.08)-deck-tide)<.0003,'exposed deck travels with the shell');
    assert.ok(Math.abs(top(-46.12,-.50)-harborDatum.pierDeck)<.001,'fixed public overlook');
    assert.ok(Math.abs(top(-44.813,4.811)-pile)<.0001,'guide pile stays fixed');
    for(const p of panes)assert.ok(Math.abs(world.windowMesh.instanceMatrix.array[p.i*16+13]-p.y-tide)<.0001);
    // Probe walking height at both hinges and along the middle of each span.
    for(const [ax,az,bx,bz] of [[-45.77,-.24,-45.60,1.76],[-44.65,.755,-44.85,1.83]]){
      for(const t of [.006,.06,.18,.36,.53,.75,.94,.994]){
        const expected=harborDatum.pierDeck*(1-t)+(deck+tide)*t;
        const x=ax+(bx-ax)*t,z=az+(bz-az)*t;
        assert.ok(Math.abs(top(x,z,expected+.025)-expected)<.005,'continuous ramp at '+[t,tide,x,z]);
      }
    }
  }
});

test('the floating footprint stays clear of the harbor boat through its entire visible cycle',()=>{
  for(let t=0;t<fireboatCycle;t+=.25){
    const p=fireboatPose(t);
    for(let i=0;i<4;i++){
      const [x,z]=firehouseFloat.p[i],[bx,bz]=firehouseFloat.p[i+1],dx=bx-x,dz=bz-z;
      const a=Math.max(0,Math.min(1,((p.x-x)*dx+(p.z-z)*dz)/(dx*dx+dz*dz)));
      assert.ok(Math.hypot(p.x-x-a*dx,p.z-z-a*dz)>1.35,'boat hull clears the float');
    }
  }
});

async function fixedStation(){
  const {fireboatStation}=await import('../app/fireboat-station.ts');
  const {sfMap}=await import('../app/sf-map.ts');
  const {FontLoader}=await import('three/addons/loaders/FontLoader.js');
  const {default:data}=await import('../app/harbor-font.json',{with:{type:'json'}});
  const mesh=(g,color,x,y,z,parent)=>{
    const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color}));
    m.position.set(x,y,z);parent.add(m);return m;
  };
  const {root}=fireboatStation(sfMap.buildings.find(b=>b.name==='Fireboat Station 35'),new FontLoader().parse(data),mesh);
  root.updateMatrixWorld(true);
  const house=root.getObjectByName('Historic Engine 35 firehouse');
  // Street observer facing the bay. The observer's left is local positive X.
  const origin=(x,y,d=.32)=>house.localToWorld(new THREE.Vector3(-x,y,-d));
  const into=new THREE.Vector3(0,0,1).transformDirection(house.matrixWorld);
  const first=(x,y)=>new THREE.Raycaster(origin(x,y),into).intersectObject(root)[0];
  return {root,house,first,origin};
}

test('the historic street entrance has two divided wood doors, recessed casements and the correct company order',async()=>{
  const {house,first}=await fixedStation();
  for(const [label,left] of [['ENGINE 35',true],['FIRE BOAT-1',false]]){
    const sign=house.getObjectByName(label);
    assert.ok(sign,label);
    const p=house.worldToLocal(sign.getWorldPosition(new THREE.Vector3()));
    assert.equal(p.x>0,left);
    assert.ok(p.z<-.01&&p.y>.22&&p.y<.27);
    assert.ok(new THREE.Vector3(0,0,1).transformDirection(sign.matrixWorld).z<-.96);
  }
  for(const side of [-1,1]){
    for(const y of [.10,.132,.164])for(const x of [.038,.082]){
      const hit=first(x*side,y);
      if(x===.038&&y<.15){
        assert.equal(hit.object.name,'Parked apparatus windshield');
        assert.ok(hit.distance>.36&&hit.distance<.37,'cab between door and illuminated wall');
      }else{
        assert.equal(hit.object.name,'Engine bay warm interior');
        assert.ok(hit.distance>.39,'view terminates behind door glass');
      }
    }
    assert.equal(first(side*.06,.13).object.name,'Engine bay muntin');
    assert.equal(first(side*.034,.045).object.name,'Engine bay recessed wood panel');
    assert.equal(first(side*.06,.011).object.name,'Engine bay kick plate');
    assert.equal(first(side*.282,.13).object.name,'Firehouse lower divided sash');
    assert.equal(first(side*.075+.01,.347).object.name,'Firehouse upper casement');
  }
  assert.equal(first(0,.13).object.name,'Engine bay meeting stile');
});

test('the pilot lamp washes only the tablet face and the historical entrance stays fixed through a full tide reversal',async()=>{
  const {bakeRigidChunk}=await import('../app/city-blocks.ts');
  const {createTideUpdater}=await import('../app/tidal-berths.ts');
  const {house,root}=await fixedStation();
  const tablet=house.getObjectByName('SFFD stone tablet');
  const {position,normal}=tablet.geometry.attributes;
  const baked=bakeRigidChunk('tablet',[tablet],new THREE.MeshStandardMaterial()).geometry;
  const light=baked.getAttribute('signLight');
  let center=0,edge=0;
  for(let j=0;j<position.count;j++){
    const r=light.getX(j);
    if(normal.getZ(j)<.9){assert.equal(r+light.getY(j)+light.getZ(j),0);continue;}
    if(Math.abs(position.getX(j))>.04)edge=Math.max(edge,r);
    if(position.getY(j)>.018)center=Math.max(center,r);
  }
  assert.ok(center>.70&&edge<.08);
  assert.equal(house.getObjectsByProperty('isLight',true).length,0);
  for(const name of ['ENGINE 35','FIRE BOAT-1','SFFD pilot lens']){
    const [r,g,b]=house.getObjectByName(name).userData.signLight;
    assert.ok(r>g&&g>b&&r>.9);
  }
  for(const name of ['Engine bay bollard','Firehouse tree planter']){
    const feet=house.getObjectsByProperty('name',name);
    assert.equal(feet.length,2);
    for(const foot of feet)assert.ok(Math.abs(new THREE.Box3().setFromObject(foot).min.y-harborDatum.pierDeck)<1e-6);
  }
  const fixed=house.getObjectsByProperty('isMesh',true);
  const moving=root.getObjectByName('Station 35 floating hull');
  const chunk=bakeRigidChunk('fixed and floating',[...fixed,moving],new THREE.MeshStandardMaterial());
  const update=createTideUpdater([chunk]),pos=chunk.geometry.attributes.position;
  const start=pos.count-moving.geometry.attributes.position.count,rest=pos.array.slice();
  for(const tide of [-.075,.085,0]){
    update(tide);
    assert.deepEqual(pos.array.subarray(0,start*3),rest.subarray(0,start*3));
    assert.ok(Math.abs(pos.getY(start)-rest[start*3+1]-tide)<1e-6);
  }
});
