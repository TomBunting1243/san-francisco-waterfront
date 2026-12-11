import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {createNJudahSurface,judahSurfacePaths,judahSurfaceRailTop} from '../app/n-judah-surface.ts';
import {streetcarTrack,trackCenterlines,waterfrontRailTop} from '../app/streets.ts';

const group=createNJudahSurface(),[slab,heads,wires]=group.children;
const down=new T.Vector3(0,-1,0);
function hits(mesh,x,z){
  return new T.Raycaster(new T.Vector3(x,2,z),down).intersectObject(mesh,false);
}
function near(a,b,tolerance=1e-5){assert.ok(Math.abs(a-b)<tolerance,`${a} differs from ${b}`);}
function normalized(a,b){const v=new T.Vector2(b[0]-a[0],b[1]-a[1]);return v.normalize();}

test('both meshes butt into the existing rails and wire on their outgoing tangents',()=>{
  for(const [i,key] of ['west','east'].entries()){
    const path=judahSurfacePaths[key],tip=path.at(-1),prev=path.at(-2),next=trackCenterlines[i][1];
    assert.deepEqual(tip,trackCenterlines[i][0]);
    const t=normalized(prev,tip);
    near(t.dot(normalized(tip,next)),1);
    near(judahSurfaceRailTop(tip[1]),waterfrontRailTop(tip[0]));
    for(const sign of [-1,1]){
      const off=sign*(streetcarTrack.gauge+streetcarTrack.railHead)/2;
      const x=tip[0]-t.y*off,z=tip[1]+t.x*off;
      near(hits(heads,x-t.x*.00062,z-t.y*.00062)[0].point.y,.057);
      assert.equal(hits(heads,x-t.x*.00033,z-t.y*.00033).length,0);
    }
    const wire=hits(wires,tip[0]-.005*t.x,tip[1]-.005*t.y)[0];
    near(wire.point.y,.057+streetcarTrack.wireRise,.00125);
    assert.equal(hits(wires,tip[0]+.004*t.x,tip[1]+.004*t.y).length,0);
  }
});

test('registered Sixth and eastern crossovers join both physical roads, including the modeled reversal lead',()=>{
  for(const id of ['160312618','160312622','556413441','556413442']){
    const line=judahSurfacePaths[id];
    const ends=[line[0],line.at(-1)];
    for(const name of ['east','west']){
      assert.equal(ends.filter(([x,z])=>judahSurfacePaths[name].some(p=>p[0]===x&&p[1]===z)).length,1);
    }
  }
  const arrival=judahSurfacePaths.east,turnout=[-105.264142,-103.227767];
  const j=arrival.findIndex(p=>p[0]===turnout[0]&&p[1]===turnout[1]);
  assert.ok(j>1);
  assert.deepEqual(judahSurfacePaths['160312618'][0],turnout);
  let remaining=30*.06;
  for(let i=j;i>0;i--){
    const a=arrival[i],b=arrival[i-1],v=normalized(a,b);
    const run=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(run>=remaining){
      near(a[0]+v.x*remaining,-105.655418);near(a[1]+v.y*remaining,-104.981025);
      return;
    }
    remaining-=run;
  }
  assert.fail('tail too short');
});

test('rail tops, inside gauge, wire and embedded slab follow both curves and every turnout',()=>{
  for(const path of Object.values(judahSurfacePaths)){
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],t=normalized(a,b);
      const x=a[0]*.57+b[0]*.43,z=a[1]*.57+b[1]*.43;
      for(const sign of [-1,1]){
        const lateral=sign*(streetcarTrack.gauge+streetcarTrack.railHead)/2;
        const px=x-t.y*lateral,pz=z+t.x*lateral;
        const hit=hits(heads,px,pz).filter(h=>h.face.normal.y>.9);
        assert.equal(hit.length,1,'one steel head at each branch / mainline sample');
        near(hit[0].point.y,judahSurfaceRailTop(pz));
      }
      const wire=hits(wires,x,z)[0],bed=hits(slab,x,z)[0];
      near(wire.point.y,judahSurfaceRailTop(z)+streetcarTrack.wireRise,.00125);
      near(bed.point.y,judahSurfaceRailTop(z)-.0014);
    }
  }
  // Inner and outer edges on the straight approach away from any turnout.
  const path=judahSurfacePaths.west,j=path.findIndex(p=>p[0]===-97.208797);
  const a=path[j-1],b=path[j],t=normalized(a,b),x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
  for(const sign of [-1,1])for(const [offset,inside] of [
    [streetcarTrack.gauge/2-.0002,false],[streetcarTrack.gauge/2+.0002,true],
    [streetcarTrack.gauge/2+streetcarTrack.railHead-.0002,true],
    [streetcarTrack.gauge/2+streetcarTrack.railHead+.0002,false]]){
    assert.equal(hits(heads,x-t.y*sign*offset,z+t.x*sign*offset).length>0,inside);
  }
});

test('three matched legacy road spans ease to embedded crossing level and return to the adjoining grade',async()=>{
  const {kingCrossingRoadGeometry}=await import('../app/n-judah-surface.ts');
  const pin=[[-99.088,-62],[-98.989,-62.015],[-98.266,-62.122]];
  for(const [a,b,start,end] of [
    [pin[0],pin[1],.031,.031],[pin[1],pin[2],.031,.054],
    [[-100.169,-74.532],[-100.743,-77.224],.054,-.004]]){
    const m=new T.Mesh(kingCrossingRoadGeometry(a,b,.8),new T.MeshBasicMaterial());
    m.position.set((a[0]+b[0])/2,.04,(a[1]+b[1])/2);m.rotation.y=Math.atan2(b[0]-a[0],b[1]-a[1]);m.updateMatrixWorld();
    for(const [t,y] of [[.0001,start],[.9999,end]]){
      near(hits(m,a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t)[0].point.y,y);
    }
  }
  assert.equal(kingCrossingRoadGeometry(pin[0],pin[2],.8),undefined);
  for(const [z,asphalt] of [[-78.788907,-.004],[-77.733037,-.004],[-62.015132,.031],[-61.978803,.031],[-45.446315,.031],[-45.503471,.031]]){
    const exposure=judahSurfaceRailTop(z)-asphalt;
    assert.ok(exposure>.0019&&exposure<.0022,`crossing at z=${z}`);
  }
});
