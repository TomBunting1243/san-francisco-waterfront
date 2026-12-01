import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {referenceArchitecture} from '../app/reference-architecture.ts';
import {windowGlow} from '../app/window-lighting.ts';
import {mappedBuildings} from '../app/sf-map.ts';

const abc=mappedBuildings.find(b=>b.id===288481830);
const {root,windows}=referenceArchitecture(abc,mappedBuildings,null);
root.updateMatrixWorld(true);
const west=new T.Vector3(.4516257903,0,-.8922074565),north=new T.Vector3(-west.z,0,west.x);
const datum=-.04,unit=.06;
function point(w,n,navd){
  return new T.Vector3(40.828,datum+(navd-3.42)*unit,-6.234).addScaledVector(west,w*unit).addScaledVector(north,n*unit);
}
function section(w,n,h,axis){
  const hit=new T.Raycaster(point(w,n,h),axis,0,1).intersectObject(root,true)[0];
  assert.ok(hit,'missing surface at '+[w,n,h]);return hit;
}
function color(hit){
  const g=hit.object.geometry;
  return g.attributes.color?new T.Color().fromBufferAttribute(g.attributes.color,hit.face.a).getHexString():hit.object.material.color.getHexString();
}
const distance=(hit)=>hit.distance/unit;

test('the Vallejo return has two recessed glass planes and an exposed terrace behind the lip',()=>{
  for(const w of [6,8,12,16,20]){
    const head=distance(section(w,-3,11.4,north))-3;
    const lower=distance(section(w,-3,10.2,north))-3;
    const upper=distance(section(w,-3,14.4,north))-3;
    assert.ok(head>-.25&&head<.1,'outer head wraps at the registered street face');
    assert.ok(lower>.45&&lower<1.0,'lower glass behind head');
    assert.ok(upper>2.1&&upper<2.9,'upper glass on inset wall');
    assert.ok(distance(section(w,-3,6,north))>distance(section(w,-3,8.5,north))+1.0,'recessed brick base');
    assert.ok(['485657','66665e'].includes(color(section(w,-3,10.2,north))));
    assert.ok(['485657','66665e'].includes(color(section(w,-3,14.4,north))));
    assert.equal(color(section(w,-3,6,north)),'936e61');
    const down=new T.Vector3(0,-1,0);
    for(const [n,e] of [[.05,12.90],[1.4,12.34],[5.3,16.06]])
      assert.ok(Math.abs(18-distance(section(w,n,18,down))-e)<.08,'upper surface at '+[w,n]);
  }
});

test('the Davis head follows the independent curved stations and the measured inset at the turn',()=>{
  for(const [n,w] of [[3.5,1.35],[12.5,1.36],[21.5,1.80],[30.5,2.77],[39.5,4.49],[45.5,5.76]]){
    assert.ok(Math.abs(distance(section(-2,n,11.4,west))-2-w)<.12,'lower head at '+n);
    if(n>=6&&n<=18)assert.ok(Math.abs(distance(section(-2,n,14.4,west))-2-w-3.5)<.22);
  }
  const shell=root.getObjectByName('ABC Davis and Vallejo ribbon facade');
  assert.ok(shell);assert.equal(shell.material.side,T.FrontSide);
  const p=shell.geometry.attributes.position,ix=shell.geometry.index;
  const t=new T.Triangle();
  for(let i=0;i<ix.count;i+=3){
    [t.a,t.b,t.c].forEach((v,k)=>v.fromBufferAttribute(p,ix.getX(i+k)));
    assert.ok(t.getArea()>1e-11,'collapsed triangle '+i/3);
  }
  const dishes=root.children.filter(m=>m.geometry?.type==='SphereGeometry');
  assert.equal(dishes.length,4);
  for(const m of dishes)assert.ok(Math.abs(m.position.y-(datum+.06*(16.06-3.42))-.23)<1e-7);
});

test('the replacement retires the generic frontage panes while preserving subsequent pane pigment indices',()=>{
  assert.equal(windows.length,213);
  assert.equal(windows.filter(p=>p.w===0&&p.h===0).length,84);
});

test('six ordinary room panes and their night spill fit inside the two recessed glass ribbons',()=>{
  const levels=[[9.33,11.14],[13.05,14.92]].map(([sill,head])=>datum+((sill+head)/2-3.42)*unit);
  for(const level of levels){
    const rooms=windows.filter(p=>p.w>0&&Math.abs(p.y-level)<1e-7);
    assert.equal(rooms.length,3);
    for(const p of rooms){
      assert.equal(p.nightMinimum,undefined);
      assert.ok(windowGlow(p)>.2&&windowGlow(p)<.45);
      const normal=new T.Vector3(Math.sin(p.ry),0,Math.cos(p.ry));
      const right=new T.Vector3(normal.z,0,-normal.x);
      for(const u of [-.533,0,.533])for(const v of [-.554,0,.522]){
        const eye=new T.Vector3(p.x,p.y+v*p.h,p.z).addScaledVector(right,u*p.w).addScaledVector(normal,.006);
        const hit=new T.Raycaster(eye,normal.clone().negate(),0,.015).intersectObject(root,true)[0];
        assert.ok(hit,'missing backing glass');
        assert.equal(color(hit),'485657','expanded pane stays solely over glass');
        assert.ok(Math.abs(hit.distance-.0066)<.00001,'pane follows the surveyed face');
      }
    }
  }
});
