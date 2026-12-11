import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import data from '../app/harbor-font.json' with {type:'json'};
import {harborBuilding} from '../app/harbor-architecture.ts';
import {footprintGeometry,sfMap} from '../app/sf-map.ts';
import {harborDatum} from '../app/water-surface.ts';
import {readWalkGround,walkingEyeHeight} from '../app/waterfront-walk.ts';

const b=sfMap.buildings.find(b=>b.id===124659443);
const {root}=harborBuilding(b,new FontLoader().parse(data));
root.updateMatrixWorld(true);
const right=new T.Vector3(-.334,0,-.274).normalize();
const inward=new T.Vector3(-.274,0,.334).normalize();
const down=new T.Vector3(0,-1,0);
const at=(u,t,y)=>new T.Vector3(-63.681,y,-7.230).addScaledVector(right,u*.06).addScaledVector(inward,t*.06);
const hit=(point,direction=down,object=root)=>new T.Raycaster(point,direction,0,4).intersectObject(object,true)[0];
const close=(value,expected,tolerance=.00001)=>assert.ok(Math.abs(value-expected)<tolerance,value+' versus '+expected);

test("Red's entrance and both menu boards bear on the mapped Pier 30 deck",async()=>{
  const {pierDeck,pierSlabThickness}=harborDatum;
  const pier=sfMap.piers.find(p=>p.name==='Piers 30-32');
  const deck=new T.Mesh(footprintGeometry(pier.p,pierSlabThickness));
  deck.position.y=pierDeck-pierSlabThickness;
  deck.updateMatrixWorld(true);
  const ground=await readWalkGround();
  const boards=root.getObjectsByProperty('name',"Red's menu foot");
  assert.equal(boards.length,4);
  for(const board of boards){
    const vertices=board.geometry.attributes.position;
    const corners=Array.from({length:vertices.count},(_,i)=>
      new T.Vector3().fromBufferAttribute(vertices,i).applyMatrix4(board.matrixWorld));
    const low=Math.min(...corners.map(p=>p.y));
    close(low,pierDeck);
    for(const p of corners.filter(p=>p.y<low+.000001)){
      close(hit(p.clone().setY(.1),down,deck)?.point.y,p.y);
      assert.equal(ground(p.x,p.z),undefined);
    }
  }
  for(const u of [-.7,0,.7]){
    const p=at(u,1.2,.09);
    close(hit(p)?.point.y,.068);
    close(hit(p,down,deck)?.point.y,pierDeck);
    close(hit(at(u,1.2,.05),down.clone().negate())?.point.y,pierDeck);
    assert.equal(ground(p.x,p.z),undefined);
  }
  // No private geometry crossing the held public approach.
  for(const u of [-2,0,2])for(const t of [-4,-2,-.5])assert.equal(hit(at(u,t,1)),undefined);
});

test("Red's low roof tracks B23 sections and the three separate high clusters",()=>{
  // B23 medians in 0.85–1 m windows. The 3.84 m reference is conditional
  // on the existing sill. High clusters are bounded by their own returns.
  for(const [u,t,z] of [[0,2,6.91],[-1,8,6.84],[2.5,8,6.93],[-2,10,6.785],
    [2.5,12,7.00],[0,16,7.095],[0,20,6.87]]){
    const h=hit(at(u,t,1));
    close(h?.point.y,.068+.06*(z-3.84),.007);
    assert.ok(h.face.normal.y>.95);
  }
  for(const [u,t,lo,hi] of [[-.19,4.55,7.89,8.02],[1.29,11,8.27,8.43],[-1.27,13.36,8.11,8.22]]){
    const z=3.84+(hit(at(u,t,1)).point.y-.068)/.06;
    assert.ok(z>=lo&&z<=hi);
  }
  for(const u of [-3,0,3])close(hit(at(u,1.16,1)).point.y,.28148);
  assert.ok(hit(at(0,.85,1)).point.y<.23);
  assert.ok(hit(at(0,20,1)).point.y>hit(at(2,20,1)).point.y+.007);
});

test('two recessed counter windows and the doorway have depth and an opaque back',()=>{
  for(const u of [-2.54,0,2.45]){
    const h=hit(at(u,-12,.155),inward);
    close(h?.distance,.06*(12+3.33));
    const jamb=hit(at(u===0?-.82:u<0?-2.99:3.02,-12,.155),inward);
    assert.ok(h.distance-jamb.distance>.115);
  }
  // The folded door and chalkboard flank the sightline.
  for(const u of [-1.37,1.12])assert.ok(hit(at(u,-12,.103),inward).distance<.06*13);
});

test('Walk and two registered N Judah cab eyes see the roof board and doorway',async()=>{
  const ground=await readWalkGround();
  const eyes=[-4,0,4].map(u=>{
    const foot=at(u,-12,0);
    close(ground(foot.x,foot.z),.031);
    return foot.setY(ground(foot.x,foot.z)+walkingEyeHeight);
  });
  // Local geometry test. The physical LRV4 placement at 455 and 1069 seconds
  // supplies these cab eyes. Occlusion by other city blocks is checked separately.
  eyes.push(new T.Vector3(-62.434043,.1848,-8.705103),new T.Vector3(-62.159889,.1848,-9.053853));
  for(const eye of eyes)for(const aim of [at(0,1.106,.25778),at(0,3.33,.1568)]){
    const h=hit(eye,aim.clone().sub(eye).normalize());
    assert.ok(h&&h.point.distanceTo(aim)<.001);
  }
});
