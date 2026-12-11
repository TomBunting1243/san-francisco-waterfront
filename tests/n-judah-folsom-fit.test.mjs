import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import route from '../public/data/n-judah-route.json' with {type:'json'};
import portal from '../public/data/folsom-portal.json' with {type:'json'};
import {addFolsomPortal} from '../app/folsom-portal.ts';
import {buildStreetcarTrack,trackCenterlines} from '../app/streets.ts';
import {createBoundedJudahSampler} from '../app/n-judah-surface-sampler.ts';
import {createJudahRoutePose} from '../app/n-judah-route.ts';
import {createJudahLRV4} from '../app/n-judah-lrv4.ts';
import {placeJudahLRV4} from '../app/n-judah-placement.ts';
import {createJudahSeamSampler} from './n-judah-mesh-reference.mjs';
import {createLandscape} from '../app/landscape.ts';

const root=process.env.JUDAH_REGISTRATION,scale=.06;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const length=line=>line.slice(1).reduce((v,p,i)=>v+distance(p,line[i])/scale,0);

function distanceToLine(x,z,line){
  let best=Infinity;
  for(let i=1;i<line.length;i++){
    const [a,b]=line[i-1],dx=line[i][0]-a,dz=line[i][1]-b;
    const f=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
    best=Math.min(best,Math.hypot(x-a-f*dx,z-b-f*dz));
  }
  return best;
}

// Separating axes for a triangle against the convex hull of its moving
// counterpart's six endpoint vertices (linear vertex-motion approximation).
function hullHits(points,tri){
  const fixed=[tri.a,tri.b,tri.c];
  function separates(axis){
    if(axis.lengthSq()<1e-24)return false;
    const a=points.map(p=>p.dot(axis)),b=fixed.map(p=>p.dot(axis));
    return Math.max(...a)<Math.min(...b)||Math.max(...b)<Math.min(...a);
  }
  if(separates(tri.getNormal(new T.Vector3())))return false;
  for(let i=0;i<6;i++)for(let j=i+1;j<6;j++){
    const edge=points[j].clone().sub(points[i]);
    for(let k=j+1;k<6;k++)
      if(separates(edge.clone().cross(points[k].clone().sub(points[i]))))return false;
    for(let k=0;k<3;k++)
      if(separates(edge.clone().cross(fixed[(k+1)%3].clone().sub(fixed[k]))))return false;
  }
  return true;
}

function authoredParts(lane,upstream,includeLip=false){
  const material=new T.MeshBasicMaterial(),legacy=[];
  function part(g,x,y,z){
    const m=new T.Mesh(g,material);
    m.position.set(x,y,z);legacy.push(m);return m;
  }
  buildStreetcarTrack((w,h,d,x,y,z)=>part(new T.BoxGeometry(w,h,d),x,y,z),
    (a,b,r)=>{const delta=b.clone().sub(a),mid=a.clone().lerp(b,.5);
      const m=part(new T.CylinderGeometry(r,r,delta.length(),5),...mid.toArray());
      m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return m;});
  let geometry;
  addFolsomPortal(g=>{geometry=g;return new T.Mesh(g,material);});
  const {position,color}=geometry.attributes;
  const paint=new Map([['#abb2ae','head'],['#495953','wire'],['#797974','floor']].map(
    ([hex,role])=>[new T.Color(hex).getHex(),role]));
  const obstacles=[],groups={head:[],wire:[]};
  for(let i=0;i<geometry.index.count;i+=3){
    const ids=[0,1,2].map(k=>geometry.index.getX(i+k));
    const role=paint.get(new T.Color().fromBufferAttribute(color,ids[0]).getHex());
    if(role==='floor')continue;
    if(role){
      const x=ids.reduce((sum,j)=>sum+position.getX(j)/3,0);
      const z=ids.reduce((sum,j)=>sum+position.getZ(j)/3,0);
      // Independent selection by color and position, with a bounded control at first cover.
      const distances=[0,1].map(k=>Math.min(...portal.sections.slice(0,includeLip?3:2).map(
        section=>distanceToLine(x,z,section.map(pair=>pair[k])))));
      if(distances[lane]<distances[1-lane] && (includeLip||x<portal.sections[2][0][lane][0]))groups[role].push(...ids);
      continue;
    }
    obstacles.push(new T.Triangle(...ids.map(j=>new T.Vector3().fromBufferAttribute(position,j))));
  }
  function view(indices){
    const g=new T.BufferGeometry().setAttribute('position',position).setIndex(indices);
    return new T.Mesh(g,material);
  }
  const approach=legacy.filter(m=>m.position.x<upstream.at(-1)[0]&&
    distanceToLine(m.position.x,m.position.z,upstream)<.05);
  return {heads:[view(groups.head),...approach.filter(m=>m.name==='Running rail')],
    wires:[view(groups.wire),...approach.filter(m=>m.name==='Contact wire')],obstacles};
}

test('Folsom physical branch replay ends at the first cover', {skip:!root},()=>{
  const read=name=>JSON.parse(readFileSync(root+'/'+name));
  const {west,east}=read('registered.json'),tail=read('replay.json').kingSimulatedLeadCab;
  const tracks={west:west.trackXZ,east:east.trackXZ,kingApproach:tail.approachXZ,kingReturn:tail.oppositeCabBacktrackReferenceXZ};
  const poseAt=createJudahRoutePose(tracks),car=createJudahLRV4(),reference=createJudahLRV4();
  const piers=createLandscape().pierSupports;
  assert.ok(piers.length>0);
  const lines=readFileSync(root+'/../surface-clearance-register/positions.csv','utf8').trim().split(/\r?\n/);
  const fields=lines.shift().split(',');
  const rows=lines.map(line=>Object.fromEntries(line.split(',').map((v,i)=>[fields[i],v])))
    .filter(r=>r.defect_or_boundary.endsWith('portal axis cutoff'));
  assert.equal(rows.length,35);
  for(const [i,dir] of ['west','east'].entries()){
    const axes=portal.sections.map(s=>s.map(pair=>pair[i]));
    const common=trackCenterlines[i],end=common.findIndex(p=>distance(p,axes[0][0])<.0001);
    assert.ok(end>0);
    const path=[...common.slice(0,end+1),...axes[0].slice(1),...axes[1].slice(1)];
    const parts=authoredParts(i,common.slice(0,end+1));
    const physical=createBoundedJudahSampler(path,parts.heads,parts.wires);
    const oracle=createJudahSeamSampler(path,parts.heads,parts.wires,-1);
    function headAtLipDistance(m){
      let remaining=m*scale;
      for(let j=axes[1].length-1;j>0;j--){
        const a=axes[1][j],b=axes[1][j-1],d=distance(a,b);
        if(remaining>d){remaining-=d;continue;}
        const f=remaining/d,track=physical({x:a[0]+f*(b[0]-a[0]),z:a[1]+f*(b[1]-a[1])});
        const r=track.rails(0);
        assert.ok(r);
        return (r.left.y+r.right.y)/2;
      }
    }
    const modeledGrade=(headAtLipDistance(5)-headAtLipDistance(55))/(50*scale);
    assert.ok(Math.abs(modeledGrade+.065)<.004);
    const registered=new Map(rows.filter(r=>r.track===dir).map(r=>[+r.simulation_s,r]));
    const lead=length(axes[0]),ramp=length(axes[1]),summary={},counts={},seen=[];
    let previousMatrices,previous,previousTime,previousRegistered,minimumPier=Infinity,overlap=0,fineBody=0,fineCollector=0,intervals=0;
    const meshes=[];
    car.root.traverse(o=>{if(o.isMesh){o.geometry.computeBoundingBox();meshes.push(o);}});
    for(let t=i?845:612;t<=(i?924:700);t+=.125){
      const pose=poseAt(t),track=physical(pose),row=registered.get(t);
      if(!track){assert.ok(!row);continue;}
      let outcome='placed',fit;
      try{fit=placeJudahLRV4(car,pose,track);}catch(e){outcome=e.message;}
      counts[outcome]=(counts[outcome]??0)+1;
      const switchProbe=dir==='west' && (t===615.5 || t===616.125);
      if(switchProbe){
        assert.ok(fit);
        const offset=t===615.5?.9760587069609994:-.9245975834174526;
        const head=track.rails(offset).left;
        const ray=new T.Raycaster(new T.Vector3(head.x,.16,head.z),new T.Vector3(0,-1,0));
        // Only the repaired outside branch head may carry these two witnesses.
        const hit=ray.intersectObject(parts.heads[0],false)[0];
        assert.ok(hit && [24,25,26,27].includes(hit.face.a));
        assert.ok(Math.abs(head.y-hit.point.y)<1e-7);
      }
      if(row || switchProbe || (fit && Number.isInteger(t))){
        const ref=oracle(pose);
        if(!fit){
          const original=ref.rails;
          ref.rails=m=>{const pair=original(m);if(!pair)console.log('MISSING',dir,t,m);return pair;};
        }
        if(!fit)assert.throws(()=>placeJudahLRV4(reference,pose,ref),{message:outcome});
        else {
          const witness=placeJudahLRV4(reference,pose,ref);
          for(const [k,p] of fit.contacts.entries())assert.ok(p.distanceTo(witness.contacts[k])<1e-7);
          assert.ok(fit.wire.distanceTo(witness.wire)<1e-7);
        }
      }
      if(row){
        summary[outcome]=(summary[outcome]??0)+1;
        const beyond=+row.outside_axis_m;
        console.log('ROW',dir,t,beyond,(beyond-lead-ramp).toFixed(5),outcome);
        seen.push(t);
      }
      if(!fit)continue;
      const boxes=meshes.map(o=>o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
      if(previousTime===t-.125){
        let hits=0;
        for(const [k,b] of boxes.entries()){
          const sweep=b.clone().union(previous[k]);
          const candidates=parts.obstacles.filter(tri=>sweep.intersectsTriangle(tri));
          if(candidates.length){
            hits++;
            const o=meshes[k],g=o.geometry,pos=g.attributes.position;
            const before=new T.Vector3(),after=new T.Vector3(),bounds=new T.Box3();
            let pending=false;
            for(let j=0;j<(g.index?.count??pos.count)&&!pending;j+=3){
              bounds.makeEmpty();
              const hull=[];
              for(let n=0;n<3;n++){
                const id=g.index?g.index.getX(j+n):j+n;
                before.fromBufferAttribute(pos,id);after.copy(before);
                bounds.expandByPoint(before.applyMatrix4(previousMatrices[k]));
                bounds.expandByPoint(after.applyMatrix4(o.matrixWorld));
                hull.push(before.clone(),after.clone());
              }
              pending=candidates.some(tri=>bounds.intersectsTriangle(tri)&&hullHits(hull,tri));
            }
            if(pending){
              if(o.parent===car.collector)fineCollector++;else fineBody++;
            }
          }
          for(const {x,z} of piers){
            const dx=Math.max(sweep.min.x-x,0,x-sweep.max.x),dz=Math.max(sweep.min.z-z,0,z-sweep.max.z);
            minimumPier=Math.min(minimumPier,(Math.hypot(dx,dz)-.075)/scale);
          }
        }
        intervals++;if(hits)overlap++;
        if(row || previousRegistered)assert.equal(hits,0);
      }
      previousMatrices=meshes.map(o=>o.matrixWorld.clone());previous=boxes;previousTime=t;previousRegistered=!!row;
    }
    assert.equal(seen.length,registered.size);
    assert.equal(summary.placed,i?11:24);
    assert.equal(counts.placed,i?191:275);
    assert.equal(counts['Rail section outside sampled range'],i?8:9);
    assert.ok(minimumPier>90);
    assert.equal(fineBody+fineCollector,0);
    assert.equal(physical({x:axes[2].at(-1)[0],z:axes[2].at(-1)[1]}),undefined);
    console.log('RESULT',JSON.stringify({dir,lead,ramp,modeledGrade,summary,counts,minimumPier,intervals,overlap,fineBody,fineCollector}));
  }
});

test('first-cover axle witnesses distinguish finite steel, cab and collector from the solid rear face',()=>{
  const poseAt=createJudahRoutePose(route),car=createJudahLRV4();
  const [a,b]=portal.sections[2].at(-1);
  const axis=new T.Vector3(a[1]-b[1],0,b[0]-a[0]).normalize();
  const end=new T.Vector3(a[0],0,a[1]).dot(axis);
  const gap=p=>(end-p.dot(axis))/scale;
  const meshes=[];
  car.root.traverse(o=>{if(o.isMesh)meshes.push(o);});
  // Original first missing offset on each 125 ms sample, in metres.
  for(const [lane,first,offsets] of [
    [0,646.375,[8.4,8.4,6.5,6.5,6.5,6.5,6.5,6.5,.95]],
    [1,899.25,[.95,6.5,6.5,6.5,6.5,6.5,8.4,8.4]],
  ]){
    const sections=portal.sections.map(s=>s.map(pair=>pair[lane]));
    const common=trackCenterlines[lane],joint=common.findIndex(p=>distance(p,sections[0][0])<.0001);
    const upstream=common.slice(0,joint+1);
    const path=[...upstream,...sections.flatMap(s=>s.slice(1))];
    const {heads,wires,obstacles}=authoredParts(lane,upstream,true);
    const reference=createJudahSeamSampler(path,heads,wires,-1);
    const rear=obstacles.filter(tri=>[tri.a,tri.b,tri.c].every(p=>Math.abs(gap(p))<.0001));
    assert.equal(rear.length,2);
    const results=[];
    for(const [tick,offset] of offsets.entries()){
      const t=first+tick/8,pose=poseAt(t),track=reference(pose);
      const pair=track.rails(offset);
      assert.ok(pair&&track.wireUnderside(offset),'original axle query '+t);
      for(const head of [pair.left,pair.right])assert.equal(head.y,track.railTopAt(head.x,head.z));
      if(lane?t<899.625:t>=647){
        assert.throws(()=>placeJudahLRV4(car,pose,track),/Rail section outside sampled range/);
        continue;
      }
      placeJudahLRV4(car,pose,track);
      let nearest=Infinity;
      const hits=new Set();
      for(const m of meshes){
        const g=m.geometry,pos=g.attributes.position;
        const vertices=Array.from({length:pos.count},(_,i)=>
          new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld));
        for(const p of vertices)nearest=Math.min(nearest,gap(p));
        const box=new T.Box3().setFromPoints(vertices);
        const candidates=obstacles.filter(tri=>box.intersectsTriangle(tri));
        for(let i=0;i<(g.index?.count??pos.count)&&candidates.length;i+=3){
          const tri=[i,i+1,i+2].map(j=>vertices[g.index?g.index.getX(j):j]);
          for(const o of candidates)if(hullHits([...tri,...tri],o)){
            assert.ok(rear.includes(o),'roof or wall intersection at '+t);
            assert.equal(m.parent,car.sections.A,'only A cab body at rear face');
            hits.add(m.name);
          }
        }
      }
      assert.equal(hits.size>0,nearest<0);
      results.push({t,nearest,eye:gap(car.eyes.A.getWorldPosition(new T.Vector3())),hits:[...hits]});
    }
    assert.equal(results.length,5);
    assert.deepEqual(results.filter(r=>r.hits.length).map(r=>r.t),
      lane?[899.625,899.75,899.875]:[646.625,646.75,646.875]);
    assert.deepEqual(results.filter(r=>r.eye<0).map(r=>r.t),lane?[899.625]:[646.875]);
    console.log('REAR',JSON.stringify(results));
  }
});
