import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {addSurveyBlocks} from '../app/survey-blocks.ts';
import {build181Fremont} from '../app/181-fremont.ts';
import {plazaPoint} from '../app/fremont-bus-plaza.ts';
import map from '../public/data/sf-waterfront.json' with {type:'json'};
import paving from '../public/data/fremont-bus-plaza.json' with {type:'json'};

const at=(s,d,h)=>new T.Vector3(...plazaPoint(s,d,h));
const meshes=[];
addSurveyBlocks(g=>{
  const mesh=new T.Mesh(g);
  g.computeBoundingBox();
  if(g.boundingBox.intersectsBox(new T.Box3().setFromPoints([at(-6,32,0),at(107,-30,13)]).expandByScalar(1)))meshes.push(mesh);
  return mesh;
});
const fixtures=meshes.find(m=>m.name.startsWith('Fremont passenger islands'));
const warnings=meshes.find(m=>m.name==='Fremont bus plaza detectable warnings');
const tower=build181Fremont(map.buildings.find(b=>b.id===445566153).p);
const ground=meshes.filter(m=>m!==fixtures);
const ray=(from,to,items)=>new T.Raycaster(from,to.clone().sub(from).normalize(),0,from.distanceTo(to)).intersectObjects(items);
const down=(s,d)=>ray(at(s,d,.22),at(s,d,-.02),ground);
const tone=hit=>new T.Color().fromBufferAttribute(hit.object.geometry.attributes.color,hit.face.a).getHexString();

test('five passenger lanes have room for a coach between the curbs and the modeled tower',()=>{
  const scene=[...meshes,tower];
  for(const s of [18.67,22.31,30.41,38.71,45.9,50.81]){
    for(const d of [-19.5,-7.0,9.4,19.88,26.18]){
      for(const offset of [-1.43,0,1.43]){
        const hits=down(s,d+offset);
        assert.equal(hits.length,1,'one running surface at '+[s,d+offset]);
        assert.ok(Math.abs(hits[0].point.y-.031)<.00001);
      }
      for(const sign of [-1,1])for(const h of [.08,.5,1.7,3.5]){
        assert.equal(ray(at(s,d,h),at(s,d+sign*1.43,h),scene).length,0,'clear vehicle width at '+[s,d,h]);
      }
    }
    const wall=ray(at(s,26.18,1.7),at(s,29.8,1.7),[tower])[0];
    assert.ok(wall&&wall.distance/.06>1.55&&wall.distance/.06<2.0);
  }
});

test('the tapered D nose precedes square-ended E, and nine warning pads meet the crosswalk at road grade',()=>{
  assert.equal(tone(down(8.51,14.4)[0]),'b7b4a9');
  assert.equal(tone(down(14.9,22.99)[0]),'a09f96');
  assert.equal(tone(down(16,22.99)[0]),'b7b4a9');
  const crossings=[[-22.81,-1],[-16.18,1],[-10.58,-1],[-3.53,1],[5.9,-1],[12.86,1],[18.11,-1],[21.59,1],[24.45,-1]];
  for(const [edge,sign] of crossings){
    const s=18.41;
    const [outer,inner]=[.09,.51].map(distance=>{
      const hits=down(s,edge+distance*sign);
      assert.equal(hits.length,1);
      assert.equal(hits[0].object,warnings);
      return hits[0].point.y;
    });
    assert.ok(outer>.031&&outer<.0323&&inner>outer);
    const platform=down(24.23,edge+.71*sign);
    assert.equal(platform.length,1);
    assert.ok(Math.abs(platform[0].point.y-.040)<.00001);
    const outside=down(s,edge-.08*sign);
    assert.equal(outside.length,1);
    assert.ok(Math.abs(outside[0].point.y-.031)<.00001);
    const curb=ray(at(24.23,edge-.45*sign,.075),at(24.23,edge+.3*sign,.075),ground);
    assert.ok(curb.some(hit=>tone(hit)==='aca99f'),'outward-facing curb at '+[edge,sign,curb.map(tone)]);
  }
  const g=warnings.geometry;
  assert.equal(g.index.count,paving.faces.warning.length);
  assert.equal(g.attributes.walkPanel.count,g.attributes.position.count);
  assert.ok(g.attributes.roadExposure.array.every(value=>value===1));
  for(let i=0;i<g.attributes.walkPanel.count;i++)assert.ok(g.attributes.walkPanel.getX(i)>1024);
});

test('the five bay cabinets stand on raised boarding surfaces with the electronic display toward Beale',()=>{
  for(const [s,d] of [[26,-23.84],[26,-13.40],[21.8,.44],[26,15.81],[26,23.07]]){
    const hits=down(s+.01,d);
    assert.equal(hits.length,1);
    assert.equal(tone(hits[0]),'b7b4a9');
    for(const [side,color] of [[1,'394a4d'],[-1,'c7c8bd']]){
      // Sample the plate above its route lettering and inside the opposite screen.
      const hit=ray(at(s+side*.7,d,1.90),at(s,d,1.90),[fixtures])[0];
      assert.ok(hit);
      assert.equal(tone(hit),color);
    }
  }
});

test('apron, paint, boarding decks and warning pads each own their horizontal surface',()=>{
  const triangles=[];
  for(const [kind,ids] of Object.entries(paving.faces)){
    if(kind==='curb')continue;
    for(let i=0;i<ids.length;i+=3)triangles.push(ids.slice(i,i+3).map(id=>paving.vertices[id]));
  }
  const stations=[...new Set(triangles.flat().map(p=>p[0]))].sort((a,b)=>a-b);
  for(let i=1;i<stations.length;i++){
    // Inside each station interval a triangle edge varies linearly. Check
    // both ends so a crossing close to a platform corner is covered too.
    for(const t of [.00001,.5,.99999]){
      const s=stations[i-1]+t*(stations[i]-stations[i-1]),intervals=[];
      for(const tri of triangles){
        const cuts=[];
        for(let j=0;j<3;j++){
          const [a,b]=[tri[j],tri[(j+1)%3]];
          if(s>Math.min(a[0],b[0])&&s<Math.max(a[0],b[0])){
            cuts.push(a[1]+(b[1]-a[1])*(s-a[0])/(b[0]-a[0]));
          }
        }
        if(cuts.length===2)intervals.push(cuts.sort((a,b)=>a-b));
      }
      intervals.sort((a,b)=>a[0]-b[0]);
      let previous=-Infinity;
      for(const [low,high] of intervals){
        assert.ok(Math.min(previous,high)-low<.00001,'overlapping pavement at '+[s,low]);
        previous=Math.max(previous,high);
      }
    }
  }
});

test('the central Fremont zebra reaches a flush island C throat and rises continuously to the boarding deck',()=>{
  const height=(s,d)=>{
    const hits=down(s,d).filter(h=>!h.object.geometry.userData.roadPaint);
    assert.equal(hits.length,1,'one landing surface at '+[s,d]);
    return (hits[0].point.y-.031)/.06;
  };
  for(const d of [-.58,.58,2.12]){
    let previous=height(7.03,d);
    for(let s=7.09;s<10.18;s+=.057){
      const h=height(s,d);
      assert.ok(h>=previous-.00005&&h-previous<.057/12+.00005,'continuous grade at '+[s,d,h,previous]);
      if(s<7.74)assert.ok(Math.abs(h)<.00005);
      if(s>9.87)assert.ok(Math.abs(h-.15)<.00005);
      previous=h;
    }
    assert.equal(ray(at(7,d,.015),at(7.75,d,.015),ground).filter(h=>tone(h)==='aca99f').length,0,'no curb across throat');
    assert.notEqual(down(8.31,d)[0].object,warnings);
  }
  for(const d of [-1.45,3.45]){
    const h=height(8.40,d);
    assert.ok(h>.035&&h<.15,'side flare transitions at '+d);
  }
  assert.ok(Math.abs(height(11,1.43)-.15)<.00005);
});
