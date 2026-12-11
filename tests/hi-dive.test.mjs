import assert from 'node:assert/strict';
import test from 'node:test';
import {Raycaster,Vector3} from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import data from '../app/harbor-font.json' with {type:'json'};
import {harborBuilding} from '../app/harbor-architecture.ts';
import {sfMap} from '../app/sf-map.ts';
import {harborDatum,waterSurface} from '../app/water-surface.ts';
import {moveWalk,readWalkGround} from '../app/waterfront-walk.ts';
import {createLandscape} from '../app/landscape.ts';

const {root}=harborBuilding(sfMap.buildings.find(b=>b.id===104600008),new FontLoader().parse(data));
root.updateMatrixWorld(true);
const right=new Vector3(-.822,0,-.701).normalize(),inward=new Vector3(-.701,0,.822).normalize();
const down=new Vector3(0,-1,0),up=new Vector3(0,1,0),outward=inward.clone().negate();
const at=(u,t,y)=>new Vector3(-61.178,y,-5.8915).addScaledVector(right,u*.06).addScaledVector(inward,t*.06);
const height=m=>.033+m*.06;
const hit=(p,d=down)=>new Raycaster(p,d,0,4).intersectObject(root,true)[0];
const close=(a,b,tolerance=.00001)=>assert.ok(Math.abs(a-b)<tolerance,a+' versus '+b);

test('Hi Dive gable, recessed flat roof, two stacks and bay hood follow B23 sections',()=>{
  // Stored heights from 0.53–1 m radius windows. 3.74 m is a conditional
  // local reference, not an independently levelled floor.
  for(const [u,t,z] of [[-6,7.5,6.94],[-4,7.5,7.51],[-2,7.5,7.85],[-.8,7.6,8.175],
    [.5,7.5,7.8],[2.5,7.5,7.38],[3.5,7.5,7.18],[6.2,2.5,8.075],[8.5,2.5,8.115],
    [6.2,5.6,7.68],[8.5,6.1,7.655],[-1.17,5.62,9.435],[-2.6,3.7,8.48],[8,10.9,6.21]]){
    close(hit(at(u,t,1))?.point.y,height(z-3.74),.12*.06);
  }
  // Both ends of the gable close above the window heads.
  close(hit(at(-.25,-6,height(3.45)),inward)?.distance,(6+1.92)*.06);
  close(hit(at(1.7,21,height(3.19)),outward)?.distance,(21-9.43)*.06);
  for(const t of [13,15])assert.equal(hit(at(0,t,1)),undefined);
});

test('Hi Dive has four recessed street sashes, a clipped door and a continuous bay window band',()=>{
  const streetT=(u,h)=>hit(at(u,-6,height(h)),inward)?.distance/.06-6;
  for(const u of [-6.04,-3.22,-.28,2.97]){
    close(streetT(u,1.88),3.16);
    close(streetT(u,.34),1.92);
  }
  close(streetT(6.54,1.88),3.21);
  close(streetT(9.905,.64),2.615+.3095*Math.SQRT2);
  assert.ok(streetT(9.905,1.59)<streetT(9.905,.64)-.09);
  for(let i=0;i<11;i++){
    const u=-7.32+(i+.5)*18.08/11;
    const t=20-hit(at(u,20,height(1.47)),outward)?.distance/.06;
    assert.ok(t>8.1&&t<8.4,'bay '+i+' depth '+t);
  }
});

test('Hi Dive private wharf carries the building, bents and five aerial canopy centres',()=>{
  const terrace=harborDatum.pierDeck+.0006;
  const parasols=root.getObjectsByProperty('name','Hi Dive north parasol');
  const centres=[[-16.05,4.92],[-14.01,2.17],[-10.41,3.08],[-10.89,5.59],[-11.96,8.12]];
  assert.equal(parasols.length,centres.length);
  for(const [i,[u,t]] of centres.entries()){
    close(parasols[i].getWorldPosition(new Vector3()).distanceTo(at(u,t,terrace+.06*2.408)),0);
    close(hit(at(u+.25,t,terrace+.01))?.point.y,terrace);
  }
  for(const [u,t] of [[-7,1],[0,1.8],[9.905,2.48],[4,9.88]]){
    close(hit(at(u,t,.04))?.point.y,.033);
    close(hit(at(u,t,-.02),up)?.point.y,height(-.48));
  }
  // Follow a bay bent from pile toe up through cap, beam and slab.
  for(const [from,to] of [[waterSurface.level-.39,waterSurface.level-.38],
    [height(-1.18),height(-1.12)],[height(-.81),height(-.77)],[height(-.55),height(-.48)]]){
    close(hit(at(3,9.6,from),up)?.point.y,to);
  }
});

test('Hi Dive keeps the 33 m public strip level in both directions and the door off Walk',async()=>{
  const ground=await readWalkGround();
  for(const sign of [-1,1]){
    const start=sign===1?-18:15,p=at(start,-6,.031);
    close(ground(p.x,p.z),p.y);
    const yaw=Math.atan2(-right.x*sign,-right.z*sign);
    let foot=p;
    for(let i=1;i<=660;i++){
      foot=moveWalk(ground,foot,yaw,1,0,.05/1.55);
      const expected=at(start+sign*i*.05,-6,.031);
      close(expected.distanceTo(foot),0);
    }
  }
  for(const [u,t] of [[-12,.91],[0,1.92],[9.905,2.615]]){
    const p=at(u,t,0);assert.equal(ground(p.x,p.z),undefined);
  }
});

test("Pier 30 cap stays behind Red's beam and Hi Dive reads from Walk, N Judah and the bay",()=>{
  const world=createLandscape();
  world.root.updateMatrixWorld(true);
  const first=(eye,dir)=>{
    const ray=new Raycaster(eye,dir,0,3);
    const blocks=world.architectureChunks.filter(m=>ray.ray.intersectsBox(m.geometry.boundingBox));
    return ray.intersectObjects(blocks,false)[0];
  };
  const edge=new Vector3(-.334,0,-.274).normalize(),normal=new Vector3(-.274,0,.334).normalize();
  assert.ok(world.pierSupports.some(p=>Math.hypot(p.x+63.770619434,p.z+7.221732168)<.00001));
  for(const u of [.46,.859,1.25]){
    const p=new Vector3(-63.681,.012,-7.23).addScaledVector(edge,u*.06).addScaledVector(normal,-.12);
    close(first(p,normal)?.distance,.12-.055/2);
  }
  // The street edge recedes from the north terrace. Check both interfaces
  // from below the benches, with a clear discontinuity at the terrace.
  for(const [u,t] of [[-17.6,-.93],[-16,-.4834],[-14,.0749],[-12,.6333]]){
    for(const [sample,y] of [[t-.04,.031],[t+.04,.033],[.89,.033],[.94,.0606]]){
      close(first(at(u,sample,.0679),down)?.point.y,y);
    }
  }
  const offset=.3025/Math.SQRT2,clock=at(9.905+offset,2.615-offset,height(3.46));
  // Registered LRV4 cab eyes at 463 and 1061.5 s. Static architecture only.
  for(const eye of [at(15,-6,.13),new Vector3(-60.676322,.1848,-7.350250),new Vector3(-60.455780,.1848,-7.675059)]){
    close(first(eye,clock.clone().sub(eye).normalize())?.point.distanceTo(clock),0,.001);
  }
  const bay=at(-.79,9.5215,height(3.256)),eye=at(.4,27,.143);
  close(first(eye,bay.clone().sub(eye).normalize())?.point.distanceTo(bay),0,.001);
});
