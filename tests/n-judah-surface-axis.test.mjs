import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {fitJudahSurfaceSeam} from '../app/n-judah-surface-axis.ts';
import {createNJudahSurface,judahSurfacePaths,judahSurfaceRailTop} from '../app/n-judah-surface.ts';
import {buildStreetcarTrack,streetcarTrack,trackCenterlines} from '../app/streets.ts';

const raw={west:[[-95.436697,-38.493713],[-95.152553,-37.843609],[-94.865398,-37.244995]],
  east:[[-94.879504,-37.970505],[-95.128276,-38.604452],[-95.346023,-39.261455]]};
const [ ,addedHeads,addedWires]=createNJudahSurface().children;
const common=[];
function part(g,x,y,z){
  const m=new T.Mesh(g,new T.MeshBasicMaterial());
  m.position.set(x,y,z);common.push(m);return m;
}
buildStreetcarTrack((w,h,d,x,y,z)=>part(new T.BoxGeometry(w,h,d),x,y,z),
  (a,b,r)=>{const d=b.clone().sub(a),p=a.clone().lerp(b,.5);
    const m=part(new T.CylinderGeometry(r,r,d.length(),5),p.x,p.y,p.z);
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return m;});
for(const m of common)m.updateMatrixWorld();
for(const [i,direction] of ['west','east'].entries()){
  const tip=trackCenterlines[i][0],pieces=common.filter(m=>Math.hypot(m.position.x-tip[0],m.position.z-tip[1])<2);
  const steel=[addedHeads,...pieces.filter(m=>m.name==='Running rail')];
  const wire=[addedWires,...pieces.filter(m=>m.name==='Contact wire')];
  test(direction+' seam adapter preserves topology and surrounding positions',()=>{
    const input=[[-123,-456],...raw[direction],[900,800]],saved=structuredClone(input);
    const fit=fitJudahSurfaceSeam(direction,input);
    assert.deepEqual(input,saved);
    assert.deepEqual([fit[0],fit.at(-1)],[input[0],input.at(-1)]);
    assert.deepEqual(fitJudahSurfaceSeam(direction,fit),fit);
    const expected=[...judahSurfacePaths[direction].slice(-3),trackCenterlines[i][1]];
    assert.deepEqual(fit.slice(1,-1),direction==='west'?expected:expected.reverse());
    assert.throws(()=>fitJudahSurfaceSeam(direction,[...input].reverse()),RangeError);
  });
  test(direction+' fitted wheel paths and contact axis meet physical triangles on both sides',()=>{
    const points=fitJudahSurfaceSeam(direction,raw[direction]);
    const downward=new T.Vector3(0,-1,0),upward=new T.Vector3(0,1,0);
    function hit(parts,x,y,z,direction){
      return new T.Raycaster(new T.Vector3(x,y,z),direction).intersectObjects(parts)[0]?.point.y;
    }
    for(let j=1;j<points.length;j++){
      const [a,b]=points[j-1],[c,d]=points[j],len=Math.hypot(c-a,d-b),nx=-(d-b)/len,nz=(c-a)/len;
      for(let k=0;k<40;k++){
        const u=(k+.41)/40,x=a+(c-a)*u,z=b+(d-b)*u;
        for(const s of [-1,1]){
          const delta=s*(streetcarTrack.gauge+streetcarTrack.railHead)/2;
          assert.ok(Math.abs(hit(steel,x+nx*delta,1,z+nz*delta,downward)-judahSurfaceRailTop(z+nz*delta))<1e-6);
        }
        const axis=judahSurfaceRailTop(z)+streetcarTrack.wireRise,lower=hit(wire,x,axis-.02,z,upward);
        // Cylinder pentagon's minimum apothem is r*cos(pi/5).
        assert.ok(axis-lower>.00094&&axis-lower<.00122);
      }
    }
  });
}
