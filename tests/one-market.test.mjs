import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import fontData from '../app/harbor-font.json' with {type:'json'};
import survey from '../public/data/survey-blocks.json' with {type:'json'};
import {replacementPavement} from '../app/curb-survey.ts';
import {mappedBuildings} from '../app/sf-map.ts';
import {waterfrontLandmark} from '../app/waterfront-landmarks.ts';

const font=new FontLoader().parse(fontData);
function model(id){
  const b=mappedBuildings.find(b=>b.id===id);
  const result=waterfrontLandmark(b,font);result.root.updateMatrixWorld(true);return result;
}

test('The Southern Pacific entrance faces Market and only the three street sides have arcades',()=>{
  const {root,windows}=model(132238425);
  const market=root.getObjectByName('Market Street elevation');
  const normal=new THREE.Vector3(0,0,1).transformDirection(market.matrixWorld);
  assert.ok(normal.x>.98&&normal.z<-.14);
  assert.equal(market.children.filter(o=>o.name==='Market entrance arch').length,3);
  assert.equal(market.children.filter(o=>o.name==='Retail arcade opening').length,12);
  for(const street of ['Steuart','Spear']){
    const face=root.getObjectByName(street+' Street elevation');
    assert.equal(face.children.filter(o=>o.name==='Retail arcade opening').length,12);
  }
  assert.equal(root.getObjectByName('Market entrance clock').parent,market);
  assert.ok(windows.length>600);
});

test('One Market has three deep entry vaults, two side roundels and an open clock balustrade',()=>{
  const {root}=model(132238425),market=root.getObjectByName('Market Street elevation');
  const step=Math.hypot(4.891,.725)/15;
  function firstHit(point,direction){
    const start=market.localToWorld(new THREE.Vector3(...point));
    const dir=new THREE.Vector3(...direction).transformDirection(market.matrixWorld);
    const hit=new THREE.Raycaster(start,dir).intersectObject(root,true)[0];
    assert.ok(hit,'missing surface from '+point);
    return market.worldToLocal(hit.point);
  }
  for(const bay of [-1,0,1]){
    for(const angle of [-.13,.13]){
      const z=firstHit([bay*step,.19,.16],[angle,0,-1]).z;
      assert.ok(z<-.12&&z>-.15,'door must be set behind the street wall at bay '+bay);
    }
    const crown=firstHit([bay*step,.2,-.07],[0,1,0]).y;
    assert.ok(crown>.45&&crown<.48,'a curved soffit spans each portal');
    assert.ok(Math.abs(firstHit([bay*step,.13,-.07],[0,-1,0]).y-.047)<.00001);
  }
  const roundels=market.getObjectsByProperty('name','Vestibule roundel');
  assert.deepEqual(roundels.map(m=>Math.round(m.position.x/step)),[-1,1]);
  const columns=market.getObjectsByProperty('name','Market vestibule column');
  assert.equal(columns.length,4);
  const halfTablet=step*.58,railRun=step*(3.55-1.16)/2;
  for(const side of [-1,1]){
    const spindleX=side*(halfTablet+railRun*1.5/12);
    assert.ok(firstHit([spindleX,.59,.14],[0,0,-1]).z>.1);
    assert.ok(firstHit([spindleX+side*railRun/24,.59,.14],[0,0,-1]).z<.06);
  }
});

test('Rays from above resolve the low open court, raised atrium and isolated service tower',()=>{
  const {root}=model(132238425),axis=root.children[0];
  function heightAt(u,v){
    const start=axis.localToWorld(new THREE.Vector3(u,15,v));
    return new THREE.Raycaster(start,new THREE.Vector3(0,-1,0)).intersectObject(root,true)[0].point.y;
  }
  assert.ok(Math.abs(heightAt(1.5,2.9)-1.642)<.005);
  assert.ok(Math.abs(heightAt(.5,3.0)-2.625)<.005);
  const glass=root.getObjectsByProperty('name','Six-sided atrium skylight');
  assert.equal(glass.length,6);
  assert.ok(glass.every(g=>g.geometry.attributes.normal.getY(0)>.9));
  assert.ok(heightAt(3.03,2.93)>2.78);
  assert.ok(heightAt(2.49,1.385)>3.80);
});

test('The two roof gardens sit on the six-story tower podium',()=>{
  const {root}=model(132238424);
  const gardens=root.getObjectsByProperty('name','Circular roof garden');
  assert.equal(gardens.length,2);
  const podium=root.getObjectByName('One Market Plaza podium');
  const roof=new THREE.Box3().setFromObject(podium).max.y;
  assert.ok(Math.abs(roof-1.642)<.001);
  for(const garden of gardens){
    const start=garden.getWorldPosition(new THREE.Vector3());start.y=5;
    const hit=new THREE.Raycaster(start,new THREE.Vector3(0,-1,0)).intersectObject(podium)[0];
    assert.ok(hit&&Math.abs(hit.point.y-roof)<.001);
  }
});

test('two separate Steuart service recesses close at both jambs, head, sill and ribbed backing',()=>{
  const {root,windows}=model(132238424);
  const screens=root.getObjectsByProperty('name','Steuart recessed service screen');
  assert.equal(screens.length,2);
  for(const [i,[x,z]] of [[-6.96537,-9.69419],[-8.9485,-9.4033]].entries()){
    const face=screens[i].parent,mid=face.worldToLocal(new THREE.Vector3(x,0,z)).x;
    function hit(offset,y,depth,direction){
      const origin=face.localToWorld(new THREE.Vector3(mid+offset,y,depth));
      const dir=new THREE.Vector3(...direction).transformDirection(face.matrixWorld);
      const h=new THREE.Raycaster(origin,dir,0,.5).intersectObject(root,true)[0];
      assert.ok(h);return face.worldToLocal(h.point);
    }
    for(const sign of [-1,1]){
      assert.ok(Math.abs(hit(0,.16,-.025,[sign,0,0]).x-mid-sign*.192)<.00001);
      assert.ok(hit(sign*.207,.16,.12,[0,0,-1]).z>.020);
    }
    assert.ok(Math.abs(hit(0,.16,-.025,[0,1,0]).y-.267)<.00001);
    assert.ok(Math.abs(hit(0,.16,-.025,[0,-1,0]).y-.054)<.00001);
    const straight=[0,0,-1],flat=hit(0,.16,.12,straight),fold=hit(.192/76,.16,.12,straight);
    assert.ok(flat.z<-.029&&fold.z-flat.z>.0015);
    const lattice=windows.filter(w=>{
      const a=face.worldToLocal(new THREE.Vector3(w.x,w.y,w.z));
      return Math.abs(a.z-.029)<.0001&&Math.abs(a.y-.21)<.0001;
    });
    assert.ok(lattice.length>0);
    for(const w of lattice){
      const a=face.worldToLocal(new THREE.Vector3(w.x,w.y,w.z));
      assert.ok(Math.abs(a.x-mid)-w.w/2>=.192);
    }
    const glass=hit(i===0?-.38:.38,.16,.12,straight);
    assert.ok(glass.z>.02,'retained glazing between the two bays');
  }
});

test('Steuart jambs bear on the apron and the level paving meets sidewalk 344 along its full closing edge',()=>{
  const [plan]=replacementPavement('sidewalk',344,survey.streets.sidewalk[344]);
  const ring=plan[0],walkGeometry=new THREE.ShapeGeometry(new THREE.Shape(ring.map(([x,z])=>new THREE.Vector2(x,-z))));
  walkGeometry.rotateX(-Math.PI/2);
  const walk=new THREE.Mesh(walkGeometry);walk.position.y=.045;walk.updateMatrixWorld();
  const {root}=model(132238424),apron=root.getObjectByName('Steuart podium brick apron');
  assert.ok(apron);
  const down=new THREE.Vector3(0,-1,0);
  function first(x,y,z){
    return new THREE.Raycaster(new THREE.Vector3(x,y,z),down,0,.3).intersectObjects([root,walk],true)[0];
  }
  const a=ring.at(-1),b=ring[0],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const nx=(a[1]-b[1])/length,nz=(b[0]-a[0])/length;
  for(const t of [.001,.02,.09,.16,.33,.50,.65,.82,.92,.98,.999]){
    const x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;
    for(const [delta,expected] of [[-.0001,apron],[.0001,walk]]){
      const hit=first(x+nx*delta,.10,z+nz*delta);
      assert.equal(hit?.object.uuid,expected.uuid);
      assert.ok(Math.abs(hit.point.y-.045)<.000002);
    }
  }
  for(const screen of root.getObjectsByProperty('name','Steuart recessed service screen')){
    const face=screen.parent,pos=screen.geometry.attributes.position,mid=(pos.getX(1)+pos.getX(4))/2;
    for(const x of [-.211,.211]){
      // Shoot from within the jamb just above its toe. The apron must directly underlie it.
      const toe=face.localToWorld(new THREE.Vector3(mid+x,.0452,.018));
      assert.equal(first(toe.x,toe.y,toe.z)?.object.uuid,apron.uuid);
      const upward=new THREE.Raycaster(toe.clone().addScaledVector(down,.0004),down.clone().negate(),0,.02)
        .intersectObject(root,true)[0];
      assert.ok(upward&&Math.abs(upward.point.y-.045)<.000002);
    }
    for(const x of [-.211,0,.211])for(const depth of [.0231,.08,.14]){
      const outside=face.localToWorld(new THREE.Vector3(mid+x,.09,depth));
      assert.equal(first(outside.x,outside.y,outside.z)?.object.uuid,apron.uuid);
    }
  }
});
