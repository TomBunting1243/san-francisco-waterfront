import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from 'three';
import {addUpperParapet,addBridgeMarkings} from '../app/bridge-deck.ts';
import {bridgeLayout,westernSpanRoadElevation} from '../app/bridge-layout.ts';
import {westTowerCableX,westMainCableRadius} from '../app/west-span-towers.ts';
import {bakeBlocks} from '../app/city-blocks.ts';

const root=new T.Group(),asphalt=bridgeLayout.upperDeck+.0755;
function mesh(g,c,x,y,z,p){const m=new T.Mesh(g,new T.MeshStandardMaterial({color:c}));m.position.set(x,y,z);p.add(m);return m;}
for(const [a,b] of [[0,bridgeLayout.length],[bridgeLayout.length,bridgeLayout.length+10.1]])addUpperParapet(root,mesh,a,b,asphalt);
root.updateMatrixWorld(true);
const guards=[...root.children];
function top(x,z){const r=new T.Raycaster(new T.Vector3(x,asphalt+.3,z),new T.Vector3(0,-1,0));return r.intersectObjects(guards,false)[0]?.point.y;}

test('both raised shoulder treads receive all four suspender legs and continue through the island joint',()=>{
  for(const z of [.1,15.64,36.85,100.31,163.771,bridgeLayout.length-.0001,bridgeLayout.length+.0001,bridgeLayout.length+10]){
    const asphalt=westernSpanRoadElevation(z);
    for(const side of [-1,1]){
      assert.equal(top(side*.5535,z),undefined,'outer edge of painted shoulder stripe stays exposed');
      for(const dx of [-westMainCableRadius,westMainCableRadius])for(const dz of [-.008,.008]){
        const y=top(side*westTowerCableX+dx,z+dz);
        assert.ok(y>=asphalt+.014&&y<=asphalt+.018,'hanger lands on raised tread');
      }
      const ray=new T.Raycaster(new T.Vector3(0,asphalt+.051,z),new T.Vector3(side,0,0));
      const wall=ray.intersectObjects(guards,false)[0];
      assert.ok(wall&&Math.abs(wall.point.x)>.625404);
      assert.ok(top(side*.639,z)<asphalt+.065,'clear seated view above the guard');
    }
  }
});

test('fasteners and tread joints carry pigment through the geographic architecture batch',()=>{
  assert.ok(guards.length<50);
  for(const g of guards){assert.ok(g.geometry.userData.paintVertices);assert.ok(g.geometry.attributes.color.count===g.geometry.attributes.position.count);}
  const chunks=bakeBlocks(guards,new T.MeshStandardMaterial());
  const tones=new Set(chunks.flatMap(c=>Array.from(c.geometry.attributes.color.array)));
  assert.ok(tones.size>10);
  const marks=new T.Group();
  addBridgeMarkings(marks,mesh,0,1,asphalt,true);
  for(const shoulder of marks.children.filter(m=>m.name.includes('shoulder')))assert.equal(Math.abs(shoulder.position.x),.548);
});

test('the two wearing surfaces, shoulder paint and treads follow the sampled SF profile through the joint',async()=>{
  const {addBridgeDeck,roadPaintLift}=await import('../app/bridge-deck.ts');
  const group=new T.Group(),length=bridgeLayout.length;
  const deck=addBridgeDeck(group,mesh,length,bridgeLayout.lowerDeck,bridgeLayout.upperDeck);group.updateMatrixWorld(true);
  const roads=deck.children.filter(m=>m.userData.roadExposure&&!m.geometry.userData.roadPaint);
  const edgePaint=deck.children.filter(m=>m.name==='Left shoulder'||m.name==='Right shoulder');
  const down=new T.Vector3(0,-1,0);
  for(let z=.007;z<length;z+=.369){
    for(const east of [false,true]){
      const expected=westernSpanRoadElevation(z,east),ray=new T.Raycaster(new T.Vector3(.548,expected+.02,z),down,0,.04);
      const asphalt=ray.intersectObjects(roads,false)[0],paint=ray.intersectObjects(edgePaint,false)[0];
      assert.ok(asphalt&&Math.abs(asphalt.point.y-expected)<.00001,'asphalt at '+z);
      assert.ok(paint&&Math.abs(paint.point.y-asphalt.point.y-roadPaintLift)<.000012,'paint film at '+z);
    }
  }
  // Four continuous box walls have triangles parallel to the route. Only
  // the two actual ends can contribute a transverse cap normal.
  for(const road of roads){
    const position=road.geometry.attributes.position,normal=road.geometry.attributes.normal;
    for(let i=0;i<position.count;i++)if(Math.abs(normal.getZ(i))>.99){
      const z=road.localToWorld(new T.Vector3().fromBufferAttribute(position,i)).z;
      assert.ok(Math.min(Math.abs(z),Math.abs(z-length))<.0001);
    }
  }
});

test('each suspender station has a truss upright beneath each shoulder',async()=>{
  const {addBridgeDeck}=await import('../app/bridge-deck.ts');
  const deck=addBridgeDeck(new T.Group(),mesh,bridgeLayout.length,bridgeLayout.lowerDeck,bridgeLayout.upperDeck);
  const posts=deck.children.filter(o=>o.name==='Vertical stiffener');
  const anchors=[15.64,...bridgeLayout.towers.slice(0,2),bridgeLayout.anchor,...bridgeLayout.towers.slice(2),bridgeLayout.length];
  for(const [k,count] of [38,75,38,38,75,44].entries()){
    for(let j=1;j<=count;j++){
      const z=anchors[k]+(anchors[k+1]-anchors[k])*j/(count+1);
      for(const side of [-1,1])assert.ok(posts.some(o=>Math.sign(o.position.x)===side&&Math.abs(o.position.z-z)<1e-7),
        'missing truss upright at '+z+' on side '+side);
    }
  }
});

test('both surveyed steel approach bents carry the roadway east of the SF anchorage',async()=>{
  const {createLandscape}=await import('../app/landscape.ts');
  const {bridgePoint,westernSpanDeckShift}=await import('../app/bridge-layout.ts');
  const city=createLandscape();
  city.root.updateMatrixWorld(true);
  for(const metres of [117,147])for(const side of [-1,1]){
    const station=metres*.06;
    const outside=bridgePoint(side*1.01,station),inside=bridgePoint(side*.85,station);
    const origin=new T.Vector3(outside.x,2+westernSpanDeckShift(station,true),outside.z);
    const direction=new T.Vector3(inside.x-outside.x,0,inside.z-outside.z).normalize();
    const hits=new T.Raycaster(origin,direction,0,.17).intersectObjects(city.architectureChunks);
    assert.ok(hits.some(h=>Math.abs(h.distance-.05)<.006),'outer steel face at '+metres+' m, side '+side);
  }
});
