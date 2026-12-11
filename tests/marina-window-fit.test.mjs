import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createLandscape} from '../app/landscape.ts';
import {southBeach} from '../app/south-beach.ts';
import {pacificLighting} from '../app/lighting.ts';
import {windowGlow} from '../app/window-lighting.ts';

const city=createLandscape();
const batch=city.windowMesh;
const noon=pacificLighting(new Date('2026-12-02T20:00:00Z'));
const evening=pacificLighting(new Date('2026-12-03T05:00:00Z'));
const matrix=new THREE.Matrix4();
const center=new THREE.Vector3();

// CPU reference for the suite-priority term in applyWindowLighting.
// Count only fully scheduled rooms, outside the shader's transition band.
function fullyScheduled(p,share){
  const suite=[Math.floor(p.x/.42),Math.floor(p.y/.25),Math.floor(p.z/.42)];
  const hash=Math.sin(suite[0]*12.9898+suite[1]*17.76+suite[2]*31.75)*43758.5453;
  return share>0 && share/.38-(hash-Math.floor(hash))>.012;
}

for(const [id,balcony,terrace] of [[288647982,31,38.86],[288648571,24,41.17]]){
  test(id+' has scheduled shared panes on the faceted bay and behind the balcony rail',t=>{
    const p=southBeach.buildings.find(b=>b.id===id).p;
    const area=p.slice(1).reduce((a,q,i)=>a+p[i][0]*q[1]-q[0]*p[i][1],0);
    const edges=p.slice(1).map(([x,z],i)=>{
      const dx=x-p[i][0],dz=z-p[i][1],len=Math.hypot(dx,dz);
      return {a:p[i],dx,dz,len,n:new THREE.Vector3(dz,0,-dx).normalize().multiplyScalar(Math.sign(area))};
    });
    const samples=[],counts={lit:0,dark:0};
    for(let i=0;i<batch.count;i++){
      batch.getMatrixAt(i,matrix);center.setFromMatrixPosition(matrix);
      if(center.y<.90||center.y>(terrace-3.88)*.06)continue;
      const edge=edges.findIndex(({a,dx,dz,len,n})=>{
        const x=center.x-a[0],z=center.z-a[1],along=x*dx+z*dz;
        return along>0&&along<len*len&&Math.abs(x*n.x+z*n.z-.0018)<.00002
          &&Math.abs(matrix.elements[8]-n.x)<.00001&&Math.abs(matrix.elements[10]-n.z)<.00001;
      });
      if(edge<0)continue;
      const glow=batch.geometry.getAttribute('windowGlow').getX(i);
      assert.ok(Math.abs(glow-windowGlow(center))<1e-6);
      if(glow===0)counts.dark++;
      if(glow>0&&fullyScheduled(center,evening.litShare))counts.lit++;
      assert.equal(fullyScheduled(center,noon.litShare),false);
      assert.ok(!city.tidalPanes.some(pane=>pane.i===i));
      samples.push({i,edge,c:center.clone(),n:edges[edge].n});
    }
    t.diagnostic(JSON.stringify({matchedExterior:samples.length,...counts}));
    assert.ok(counts.lit>=8&&counts.dark>=12);
    for(const edge of [balcony,balcony-2]){
      const sample=samples.find(pane=>pane.edge===edge);
      assert.ok(sample,'registered opening on edge '+edge);
      const {i,c,n}=sample;
      const ray=new THREE.Raycaster(c.clone().addScaledVector(n,.18),n.clone().negate(),0,.20);
      const [hit]=ray.intersectObjects([...city.architectureChunks,batch],false);
      assert.equal(hit?.instanceId,i,'matched first surface on edge '+edge);
      const [back]=ray.intersectObjects(city.architectureChunks,false);
      assert.ok(Math.abs(back.distance-hit.distance-.0018)<.00003,'solid wall behind the aperture');
    }
  });
}
