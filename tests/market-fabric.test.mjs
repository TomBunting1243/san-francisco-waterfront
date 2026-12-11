import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createFerryMarket} from '../app/ferry-market.ts';
import {ferryTreeWalkHeight} from '../app/ferry-tree-walks.ts';

const noon=Date.parse('2026-12-11T12:00:00-08:00');
const V=THREE.Vector3;
const near=(a,b)=>assert.ok(Math.abs(a-b)<.000001,a+' vs '+b);
function matrices(mesh,color){
  const values=[],tint=new THREE.Color();
  for(let i=0;i<mesh.count;i++){
    if(color){mesh.getColorAt(i,tint);if(tint.getHexString()!==color)continue;}
    const m=new THREE.Matrix4();mesh.getMatrixAt(i,m);values.push(m);
  }
  return values;
}
const exchange=m=>Math.abs(m.elements[12]+2.23)<.15&&Math.abs(m.elements[14]+1.84)<.15;
const down=new V(0,-1,0);

test('A1 south eye sees opaque fabric, bindings and scissor rails through three turns',()=>{
  const market=createFerryMarket(),flies=market.root.children[3];
  market.update(noon,true);
  assert.equal(flies.count,13);
  assert.equal(flies.material.transparent,false);
  assert.equal(flies.material.side,THREE.DoubleSide);
  const pose=matrices(flies).find(exchange);
  const eye=new V(-2.1985,.155,-1.756),g=flies.geometry;
  const vertex=i=>new V().fromBufferAttribute(g.attributes.position,i).applyMatrix4(pose);
  for(let i=0;i<g.attributes.position.count;i+=3){
    const tri=new THREE.Triangle(vertex(i),vertex(i+1),vertex(i+2));
    assert.ok(tri.getArea()>0);
    assert.ok(tri.closestPointToPoint(eye,new V()).distanceTo(eye)>.01,'near-plane clearance');
  }
  const color=new THREE.Color(),ray=new THREE.Raycaster();
  for(const turn of [0,.71,1.6]){
    const camera=new THREE.PerspectiveCamera(61,1.6,.01,1800);
    camera.position.copy(eye);camera.lookAt(-1.4335,.483,-1.475);
    camera.rotateOnWorldAxis(new V(0,1,0),turn);camera.updateMatrixWorld();
    let cloth=0,frame=0,edge=0,open=0;
    for(let i=0;i<17;i++)for(let j=0;j<11;j++){
      ray.setFromCamera(new THREE.Vector2(i/8-1,j/5-1),camera);
      const hit=ray.intersectObject(flies)[0];
      if(!hit){open++;continue;}
      const tone=color.fromBufferAttribute(g.attributes.color,hit.face.a).getHexString();
      if(tone==='d4d7d2')edge++;
      else if(color.r<.65)frame++;
      else cloth++;
    }
    assert.ok(cloth>60&&frame>=5&&edge>=2&&open>10,'cloth, hardware and open view at '+turn);
  }
  // A crown socket or corner clip must meet the canvas from underneath.
  const mesh=new THREE.Mesh(g,flies.material),seen=new Set();
  for(let i=0;i<g.attributes.position.count;i++){
    if(color.fromBufferAttribute(g.attributes.color,i).r>.65)continue;
    const v=new V().fromBufferAttribute(g.attributes.position,i),key=v.toArray().join();
    if(seen.has(key))continue;
    seen.add(key);
    ray.set(new V(v.x,1,v.z),down);
    const roof=ray.intersectObject(mesh).find(h=>color.fromBufferAttribute(g.attributes.color,h.face.a).r>.65);
    assert.ok(roof&&roof.point.y>=v.y-.00001,'no metal through the roof');
  }
  assert.ok(seen.size>100);
});

test('the four exchange feet follow the paving and the drape meets the wooden table',()=>{
  const market=createFerryMarket(),[boxes,,,flies,drapes]=market.root.children;
  market.update(noon);
  const plates=matrices(boxes,'767e76'),posts=matrices(boxes,'68726b');
  assert.equal(plates.length,52);
  assert.equal(drapes.count,13);
  const fly=matrices(flies).find(exchange).elements;
  const feet=plates.filter(exchange);
  assert.equal(feet.length,4);
  for(const {elements:m} of feet){
    const x=m[12],z=m[14],sole=m[13]-m[5]/2;
    near(Math.abs(x-fly[12]),fly[0]*.47);
    near(Math.abs(z-fly[14]),fly[10]*.47);
    near(sole,Math.max(...[-.005,.005].flatMap(dx=>[-.004,.004].map(dz=>ferryTreeWalkHeight(x+dx,z+dz)))));
    const post=posts.find(({elements:p})=>p[12]===x&&p[14]===z).elements;
    near(post[13]-post[5]/2,sole);
    near(post[13]+post[5]/2,fly[13]-fly[5]/2);
  }
  const skirt=matrices(drapes).find(exchange),cloth=drapes.geometry.attributes.position;
  const board=matrices(boxes,'a18260').find(m=>exchange(m)&&m.elements[0]>.23).elements;
  const clothTop=board[13]+board[5]/2+.002;
  near(skirt.elements[13],clothTop);
  const hem=new Set();
  for(let i=0;i<cloth.count;i++){
    const p=new V().fromBufferAttribute(cloth,i).applyMatrix4(skirt);
    assert.ok(p.y>ferryTreeWalkHeight(p.x,p.z)&&p.y<=clothTop+.000001);
    if(p.y<.064)hem.add(p.y.toFixed(4));
  }
  assert.ok(hem.size>10,'uneven hanging edge');
  const versions=[flies,drapes].map(mesh=>mesh.instanceMatrix.version);
  market.update(noon,false,2);
  assert.deepEqual([flies,drapes].map(mesh=>mesh.instanceMatrix.version),versions);
  for(const offset of [2,7,13,23,30]){
    market.update(noon-(240+offset)*60000);
    const before=[flies,drapes].map(mesh=>matrices(mesh));
    market.update(noon+(120+offset)*60000);
    assert.deepEqual([flies,drapes].map(mesh=>matrices(mesh)),before);
  }
  for(const mesh of [flies,drapes])assert.ok(!mesh.visible&&mesh.count===0);
});

test('both outside displays seat each high fruit between two inclined shoulders',()=>{
  const market=createFerryMarket(),rounds=market.root.children[2];
  market.update(noon);
  const pieces=matrices(rounds).filter(exchange).filter(m=>{
    const scale=new V().setFromMatrixScale(m);
    return Math.min(...scale.toArray())>.011;
  });
  const sample=new THREE.Mesh(rounds.geometry,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
  function surface(matrix,x,z,upper){
    sample.matrixWorld.copy(matrix);
    const ray=new THREE.Raycaster(new V(x,upper?1:0,z),new V(0,upper?-1:1,0));
    const hit=ray.intersectObject(sample)[0];
    assert.ok(hit,'ray reaches fruit surface');
    return hit.point.y;
  }
  for(const x of [-2.301,-2.159]){
    const bin=pieces.filter(({elements:p})=>Math.abs(p[12]-x)<.03&&Math.abs(p[14]+1.87)<.014);
    assert.equal(bin.length,7);
    assert.ok(new Set(bin.map(m=>m.elements[5])).size>=3);
    const [top,...lower]=bin.sort((a,b)=>b.elements[13]-a.elements[13]);
    const [cx,,cz]=top.elements.slice(12,15);
    const seats=lower.filter(({elements:p})=>p[14]===cz&&Math.abs(p[12]-cx)<.009);
    assert.equal(seats.length,2);
    assert.ok((seats[0].elements[12]-cx)*(seats[1].elements[12]-cx)<0);
    for(const support of seats){
      // Two points along each sloping face must touch. Equal bounding
      // heights alone would allow the tomato to balance on narrow edges.
      const heights=[.38,.62].map(t=>{
        const xx=THREE.MathUtils.lerp(cx,support.elements[12],t);
        const shoulder=surface(support,xx,cz,true);
        near(shoulder,surface(top,xx,cz,false));
        return shoulder;
      });
      assert.ok(heights[1]>heights[0]+.0003);
    }
  }
});

test('front cases and pails sit on the cloth, with each stem reaching its own flower',()=>{
  const market=createFerryMarket(),[boxes,,rounds,,drapes]=market.root.children;
  market.update(noon);
  const center=m=>new V().setFromMatrixPosition(m);
  const front=m=>Math.abs(m.elements[14]+1.87)<.05;
  const cloth=matrices(drapes);
  const baskets=matrices(boxes,'956a42').filter(front);
  const cases=matrices(boxes,'a18260').filter(m=>front(m)&&Math.abs(m.elements[0]-.064)<1e-6);
  const pails=matrices(boxes,'7f8881').filter(front);
  assert.deepEqual([baskets.length,cases.length,pails.length],[4,26,12]);
  for(const {elements:p} of [...baskets,...cases,...pails]){
    const support=cloth.find(({elements:m})=>Math.abs(m[12]-p[12])<.12);
    assert.ok(support);
    near(p[13]-p[5]/2,support.elements[13]);
    assert.ok(Math.abs(p[14]-support.elements[14])<.002);
  }
  const stems=matrices(boxes,'58774f').filter(front);
  const blooms=['c46678','dbb350','b15c48','a684ac'].flatMap(tone=>matrices(rounds,tone).filter(front));
  assert.equal(stems.length,36);
  assert.equal(blooms.length,36);
  const touched=new Set();
  for(const pail of pails){
    const pos=center(pail);
    const bunch=stems.filter(m=>{
      const foot=new V(0,-.5,0).applyMatrix4(m);
      return Math.hypot(foot.x-pos.x,foot.z-pos.z)<1e-6&&Math.abs(foot.y-pos.y)<pail.elements[5]/2;
    });
    assert.equal(bunch.length,3);
    for(const stem of bunch){
      const head=new V(0,.5,0).applyMatrix4(stem);
      const flower=blooms.find(b=>center(b).distanceTo(head)<1e-6);
      assert.ok(flower,'blossom centered on stem');
      touched.add(flower);
    }
  }
  assert.equal(touched.size,blooms.length);
});

test('D4 aisle eyes see the tomato card, exposed greens, basket and exchange without moving the stall',()=>{
  const market=createFerryMarket(),[boxes,,rounds]=market.root.children;
  market.update(noon,true);
  const tint=new THREE.Color(),m=new THREE.Matrix4();
  function exposed(eyeX,mesh,hex){
    const camera=new THREE.PerspectiveCamera(30,1.6,.01,10);
    camera.position.set(eyeX,.1441,-2.108);
    camera.lookAt(-2.23,.14,-1.872);
    camera.updateMatrixWorld();
    for(let i=0;i<mesh.count;i++){
      mesh.getColorAt(i,tint);
      if(tint.getHexString()!==hex)continue;
      mesh.getMatrixAt(i,m);
      if(!exchange(m))continue;
      const target=new V().setFromMatrixPosition(m),ndc=target.clone().project(camera);
      if(Math.max(Math.abs(ndc.x),Math.abs(ndc.y),Math.abs(ndc.z))>=1)continue;
      const ray=new THREE.Raycaster(camera.position,target.sub(camera.position).normalize());
      const hit=ray.intersectObjects(market.root.children,false)[0];
      if(hit?.object===mesh&&hit.instanceId===i)return true;
    }
    return false;
  }
  for(const x of [-2.51,-2.05])assert.ok(exposed(x,rounds,'ed9336'),'fruit in hand');
  assert.ok(exposed(-2.51,rounds,'b84932'),'painted tomato');
  assert.ok(exposed(-2.51,rounds,'587342'),'greens clear the top of the card');
  assert.ok(exposed(-2.05,boxes,'d6ad74'),'upper basket cane');
  assert.ok(exposed(-2.05,boxes,'956941'),'front binding');
  assert.ok(exposed(-2.05,rounds,'566f3b'),'calyx above the seated fruit');
});

test('white pitch cases unload from the top onto the level counter and restack in reverse',()=>{
  const market=createFerryMarket(),[boxes,,rounds,flies]=market.root.children;
  const close=noon+2*3600000,open=noon-4*3600000;
  const here=({elements:m})=>Math.abs(m[12]+2.23)<.23&&Math.abs(m[14]+1.84)<.15;
  const cases=()=>[...matrices(boxes,'a18260').filter(m=>Math.abs(m.elements[0]-.064)<1e-6),
    ...matrices(boxes,'956a42')].filter(here);
  for(const offset of [955,866,840,839,810,750,720,710,694,600,507,498,420,380,330,300]){
    market.update(close+offset*1000);
    const load=cases(),[first,middle,last]=load.map(m=>m.elements);
    assert.equal(load.length,3);
    if(offset===955){
      near(first[13]-middle[13],.024);
      near(middle[13]-last[13],.024);
      const deck=matrices(boxes,'68726b').find(m=>here(m)&&Math.abs(m.elements[0]-.112)<1e-6);
      near(last[13]-last[5]/2,deck.elements[13]+deck.elements[5]/2);
      // The fruit below each packed case must fit under its base.
      const cargo=matrices(rounds).filter(m=>here(m)&&Math.abs(m.elements[12]-last[12])<.03
        &&Math.abs(m.elements[14]-last[14])<.015);
      assert.equal(cargo.length,18);
      for(const p of [first,middle]){
        const floor=p[13]-p[5]/2;
        const row=cargo.filter(m=>m.elements[13]<floor&&m.elements[13]>floor-.024);
        assert.equal(row.length,6);
        for(const m of row)assert.ok(rounds.geometry.boundingBox.clone().applyMatrix4(m).max.y<floor);
      }
    }
    const onTable=load.filter(m=>Math.abs(m.elements[14]+1.870)<.000001);
    const packed=load.filter(m=>Math.abs(m.elements[14]+1.744)<.000001);
    assert.equal(onTable.length+packed.length,3,'every case has a landing at '+offset);
    assert.deepEqual(onTable,load.slice(0,onTable.length),'top case goes first');
    if(offset===840||offset===720)assert.equal(onTable.length,0,'no load on the folding board');
    if(offset===600)assert.equal(onTable.length,1);
    if(offset===420)assert.equal(onTable.length,2);
    if(offset===300)assert.equal(onTable.length,3);
    for(const m of onTable)near(m.elements[13]-m.elements[5]/2,matrices(market.root.children[4]).find(exchange).elements[13]);
    for(let i=1;i<packed.length;i++)near(packed[i-1].elements[13]-packed[i].elements[13],.024);
    const fly=matrices(flies).find(exchange).elements;
    for(const m of load){
      const box=new THREE.Box3(new V(-.033,-.005,-.025),new V(.033,.023,.022))
        .translate(new V().setFromMatrixPosition(m));
      for(const side of [-1,1]){
        const post=new V(fly[12]+fly[0]*.47,m.elements[13],fly[14]+side*fly[10]*.47);
        assert.ok(box.distanceToPoint(post)>.002,'case clears moving posts at '+offset);
      }
    }
    market.update(open-offset*1000);
    assert.deepEqual(cases(),load);
  }
});

test('every market case and pail has a level seat on both clocks, including paused 14:12 and 14:14',()=>{
  const market=createFerryMarket(),[boxes,,,,drapes]=market.root.children;
  const m=new THREE.Matrix4(),tint=new THREE.Color(),equals=(a,b)=>Math.abs(a-b)<1e-6;
  const close=noon+2*3600000,open=noon-4*3600000;
  function seats(epoch,still){
    market.update(epoch,still);
    const cargo=[],surfaces=[];
    for(const mesh of [boxes,drapes])for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m);const e=m.elements;
      const [x,y,z]=e.slice(12,15);
      if(z< -6)continue;
      mesh.getColorAt(i,tint);const tone=tint.getHexString();
      const w=Math.hypot(e[0],e[1],e[2]),d=Math.hypot(e[8],e[9],e[10]),h=e[5];
      const turn=Math.abs(e[2])>Math.abs(e[0]);
      if(tone==='956a42'||tone==='7f8881'||(tone==='a18260'&&
          ((equals(w,.064)&&equals(d,.044))||(equals(w,.037)&&equals(d,.034))))){
        cargo.push({x,z,base:y-h/2,turn,w:tone==='956a42' ? .063 : w,d});
      }else if(mesh===drapes||equals(e[1],0)&&(
        (tone==='68726b'&&equals(h,.009))||(tone==='a18260'&&(equals(d,.047)||equals(h,.010)))||
        tone==='d7d6c5'||tone==='b99970'||tone==='c99c60'||tone==='d6ad74')){
        surfaces.push({x,z,top:mesh===drapes?y:y+h/2,hw:(Math.abs(e[0])+Math.abs(e[8]))/2,
          hd:(Math.abs(e[2])+Math.abs(e[10]))/2,rail:['b99970','c99c60','d6ad74'].includes(tone)});
      }
    }
    // 30 front cases, 12 front pails, 99 rear cases and 4 rear pails.
    assert.equal(cargo.length,145);
    for(const p of cargo){
      let flat=false,left=false,right=false;
      for(const seat of surfaces){
        if(!equals(seat.top,p.base))continue;
        const dx=p.x-seat.x,dz=p.z-seat.z;
        if(!seat.rail){
          if(Math.abs(dx)<=seat.hw&&Math.abs(dz)<=seat.hd){flat=true;break;}
        }else{
          const along=p.turn?dz:dx,across=p.turn?dx:dz;
          if(Math.abs(across)>.021||Math.abs(along)>p.w/2+.001)continue;
          if(along<-.008)left=true;
          if(along>.008)right=true;
        }
      }
      assert.ok(flat||left&&right,'unsupported load '+[p.x,p.base,p.z]+' at '+new Date(epoch).toISOString()+' still='+still);
    }
    return cargo;
  }
  for(const seconds of [720,840,0,216,280,310,370,420,456,477,500,522,539,580,600,625,630,900,1310,1420,1500,1620]){
    const outbound=seats(close+seconds*1000,false);
    assert.deepEqual(seats(open-seconds*1000,false),outbound);
  }
  for(const seconds of [360,720,840,960]){
    const still=seats(close+seconds*1000,true);
    assert.deepEqual(still,seats(close+Math.floor(seconds/300)*300000,false));
    const incoming=seats(open-seconds*1000,true);
    assert.deepEqual(incoming,seats(open-Math.ceil(seconds/300)*300000,false));
  }
});

test('loading crews stand clear of the flower pails and each folded layer fits inside its cart handle',()=>{
  const market=createFerryMarket(),[boxes,,rounds]=market.root.children;
  const close=noon+2*3600000;
  boxes.geometry.computeBoundingBox();
  const bounds=m=>boxes.geometry.boundingBox.clone().applyMatrix4(m);
  for(const s of [720,840,1030,1180,1350,1440,1480,1520,1590]){
    market.update(close+s*1000);
    assert.ok(boxes.count<=2342&&rounds.count<=1140);
    const packers=matrices(boxes,'374246');
    assert.equal(packers.length,26);
    // Left of the café ramp, check the high corner of the actual rotated sole.
    for(const shoe of packers)if(shoe.elements[12]<3.34){
      const corners=[-.5,.5].flatMap(x=>[-.5,.5].map(z=>new V(x,-.5,z).applyMatrix4(shoe)));
      near(corners[0].y,Math.max(...corners.map(p=>ferryTreeWalkHeight(p.x,p.z)??.031)));
    }
    const layers=['a18260','d7d6c5'].flatMap(tone=>matrices(boxes,tone)).filter(({elements:m})=>
      m[14]>-6&&[.054,.055].some(d=>Math.abs(Math.hypot(m[8],m[10])-d)<1e-6)).map(bounds);
    if(s>=1480)assert.equal(layers.length,98);
    const handles=matrices(boxes,'68726b').filter(({elements:m})=>m[14]>-6&&
      Math.abs(Math.hypot(m[8],m[10])-.044)<1e-6).map(bounds);
    assert.equal(handles.length,49);
    for(const layer of layers)assert.ok(handles.every(handle=>!handle.intersectsBox(layer)));
    const pails=['7f8881','626f6b','55645c','838775','9da39a'].flatMap(tone=>matrices(boxes,tone))
      .filter(({elements:m})=>m[14]< -1.6&&m[14]>-1.85).map(bounds);
    assert.equal(pails.length,72);
    const hands=['b77d5d','d6a080','915d47','c78f6c','a26a50'].flatMap(tone=>matrices(boxes,tone))
      .filter(({elements:m})=>Math.abs(m[5]-.007)<1e-6).map(bounds);
    assert.equal(hands.length,26);
    for(const hand of hands)assert.ok(pails.every(pail=>!hand.intersectsBox(pail)));
  }
});
