import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {FontLoader} from 'three/examples/jsm/loaders/FontLoader.js';
import fontData from '../app/harbor-font.json' with {type:'json'};
import {addPhillipsBuilding} from '../app/phillips-building.ts';
import data from '../public/data/sf-waterfront.json' with {type:'json'};

const lot=data.buildings.find(b=>b.id===114709398),foot=.3048*.06;
const root=new T.Group(),windows=[];
assert.equal(addPhillipsBuilding({id:0,p:[]},root,windows),false);
const font=new FontLoader().parse(fontData);
assert.equal(addPhillipsBuilding(lot,root,windows,font),true);
assert.equal(root.children.length,1);
const mesh=root.children[0],tint=(hit)=>new T.Color().fromBufferAttribute(mesh.geometry.getAttribute('color'),hit.face.a).getHexString();
function xyz(s,d,h){
  const a=s/75,b=d/182,[NW,SW,SE,NE]=lot.p;
  const value=(k)=>(SE[k]*(1-a)+NE[k]*a)*(1-b)+(SW[k]*(1-a)+NW[k]*a)*b;
  return new T.Vector3(value(0),.045+h*foot,value(1));
}
function ray(a,b){return new T.Raycaster(a,b.clone().sub(a).normalize(),0,5).intersectObject(mesh,false)[0];}
const south=(px,py)=>ray(xyz(-5,182-(px-90)/688*182,(553-py)/317*(83+4/12)),xyz(0,182-(px-90)/688*182,(553-py)/317*(83+4/12)));
const front=(x,h)=>ray(xyz(x,-6,h),xyz(x,0,h));
test('A09.05 south face has unpierced ends and the 4/4/4/4/6/6 steel-sash schedule',()=>{
  for(const [row,y] of [540,500,455,403,354,305].entries()){
    for(const x of [125,200,666,750])assert.equal(tint(south(x,y)),'c5c4b7');
    const left=[233,302,370,439,507,575];
    assert.deepEqual(left.map(x=>tint(south(x+4,y))==='728589'),row<4?[false,true,true,true,true,false]:Array(6).fill(true));
    for(let i=0;i<7;i++)assert.equal(tint(south(302+(i+.5)*57/7,y)),'728589');
    for(let i=1;i<7;i++)assert.equal(tint(south(302+i*57/7,y)),'516164');
  }
  for(const [a,b,rows] of [[523,547,2],[279,312,3]]){
    for(let j=1;j<rows;j++)assert.equal(tint(south(306,b-(b-a)*j/rows-.2)),'516164');
  }
});
test('the east frontage by First Street carries arches, fluted piers, cast ornaments and inset end entries',()=>{
  for(const a of [3.9,21.65,39.4,57.15]){
    assert.equal(tint(front(a+6.78,72.36)),'728589');
    assert.equal(tint(front(a+.24,72.36)),'c1bfae');
    assert.equal(tint(front(a+6.925,78.50)),'cac8b9');
  }
  assert.equal(tint(front(19.7,40)),'97998f');
  const x=57.15+13.85-3.25;
  assert.ok(front(x+.34,6.3).distance>7.5*foot);
  assert.ok(front(7.2,4.4).distance>7.5*foot);
  assert.ok(front(30,15).distance<6.6*foot);
});
test('A02.07 roof, 83 ft 4 in coping and tall lift enclosure sit on the registered parcel; night panes stay within sash',()=>{
  function height(s,d){return (ray(xyz(s,d,100),xyz(s,d,0)).point.y-.045)/foot;}
  assert.ok(Math.abs(height(5,52)-75)<.001);
  assert.ok(Math.abs(height(31,31)-(75+18+1/12))<.001);
  assert.ok(Math.abs(height(34,.3)-(83+4/12))<.001);
  assert.equal(windows.length,26);
  for(const p of windows){
    const n=new T.Vector3(Math.sin(p.ry),0,Math.cos(p.ry)),c=new T.Vector3(p.x,p.y,p.z);
    const hit=ray(c.clone().addScaledVector(n,.003),c.clone().addScaledVector(n,-.003));
    assert.ok(hit&&tint(hit)==='728589','only selected glass lights have night receivers');
  }
  assert.ok(mesh.geometry.index.count/3<5900);
});
