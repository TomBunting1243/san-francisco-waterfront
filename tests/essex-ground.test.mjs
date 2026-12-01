import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from 'three';
import {driverPose} from '../app/driver-rides.ts';
import {addSurveyBlocks} from '../app/survey-blocks.ts';
import {essexGroundLift,essexBuildingLift,groundEssexBuilding} from '../app/essex-ground.ts';
import {footprintGeometry,mappedBuildings} from '../app/sf-map.ts';
import data from '../public/data/essex-ground.json' with {type:'json'};

const mat=new T.MeshStandardMaterial({vertexColors:true}),parts=[];
addSurveyBlocks((g,ink,x,y,z)=>{
  const m=new T.Mesh(g,mat);m.position.set(x,y,z);m.updateMatrixWorld();parts.push(m);return m;
});
const down=new T.Vector3(0,-1,0);
function hits(x,z,height=4){
  return new T.Raycaster(new T.Vector3(x,height,z),down,0,8).intersectObjects(parts,false);
}
const color=h=>new T.Color().fromBufferAttribute(h.object.geometry.getAttribute('color'),h.face.a).getHexString();

test('the receiving Harrison road matches classified ground beneath the reported ride and two registered photographs',()=>{
  for(const [s,elevation,clearance] of [[199.09,22.59,8.68],[199.902,22.25,8.40],[202.375,20.31,8.32]]){
    const {eye,look}=driverPose('bridge',s),v=new T.Vector2(look.x-eye.x,look.z-eye.z).normalize();
    const x=eye.x-.54*v.y,z=eye.z+.54*v.x,road=hits(x,z);
    assert.equal(road.length,1,'no older flat pavement beneath '+s);
    assert.equal(color(road[0]),'899692');
    assert.ok(Math.abs(8.145+(road[0].point.y-.031)/.06-elevation)<.16);
    assert.ok(Math.abs((eye.y-.0708-road[0].point.y)/.06-clearance)<.20);
  }
});

test('the three 2025 yellow panels own their footprints and their curb openings meet the road',()=>{
  for(const [x,z] of [[-53.24842,-42.22552],[-53.13399,-42.99277],[-54.36622,-41.70729]]){
    const result=hits(x,z,2);
    assert.equal(result.length,1);assert.equal(color(result[0]),'d0ba79');
  }
  for(const [x,z] of data.cuts){
    const h=hits(x+.000043,z+.000019,2)[0];
    assert.ok(Math.abs(h.point.y-(.031+essexGroundLift(x,z)))<.00006);
  }
  const [ox,oz]=data.origin;
  const p=data.points.map(([x,y,z])=>new T.Vector3(ox+x/data.units,y/data.units,oz+z/data.units));
  let sideCount=0;
  for(let i=0;i<data.faces.face.length;i+=3){
    const [a,b,c]=data.faces.face.slice(i,i+3).map(id=>p[id]);
    const n=b.clone().sub(a).cross(c.clone().sub(a));
    if(n.length()<.00002||Math.abs(n.normalize().y)>.01)continue;
    const midpoint=a.clone().add(b).add(c).multiplyScalar(1/3);
    const r=new T.Raycaster(midpoint.clone().addScaledVector(n,.005),n.negate(),0,.0052);
    const hit=r.intersectObjects(parts,false)[0];
    if(hit&&Math.abs(hit.distance-.005)<.0001)sideCount++;
  }
  assert.ok(sideCount>300,'exposed curb and walk edges meet their lower adjoining surfaces');
});

test('the runout joins the flat survey and the residential base and window anchors follow its rising pavement',()=>{
  const [x,z]=data.origin,{cols,rows,step}=data.field;
  for(let i=0;i<cols;i++)for(const zz of [z,z+(rows-1)*step])assert.ok(Math.abs(essexGroundLift(x+i*step,zz))<.00001);
  for(let i=0;i<rows;i++)for(const xx of [x,x+(cols-1)*step])assert.ok(Math.abs(essexGroundLift(xx,z+i*step))<.00001);
  const id=288647264,b=mappedBuildings.find(b=>b.id===id);
  const root=new T.Group(),body=new T.Mesh(footprintGeometry(b.p,b.h),mat);
  root.add(body);const orig=body.geometry.attributes.position.array.slice();
  const foot={x:b.p[0][0],z:b.p[0][1],y:0},roof={...foot,y:b.h},upper=essexBuildingLift(id);
  groundEssexBuilding(root,0,[foot,roof],0,upper,b.h);root.updateMatrixWorld();
  const v=new T.Vector3(),positions=body.geometry.attributes.position;
  for(let i=0;i<positions.count;i++){
    v.fromBufferAttribute(positions,i).applyMatrix4(body.matrixWorld);
    const y=orig[3*i+1];
    assert.ok(Math.abs(v.y-(y<.00001?essexGroundLift(v.x,v.z):y+upper))<.00001);
  }
  assert.ok(Math.abs(foot.y-essexGroundLift(foot.x,foot.z))<1e-6);assert.equal(roof.y,b.h+upper);
});
