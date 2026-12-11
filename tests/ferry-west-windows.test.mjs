import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {FontLoader} from 'three/addons/loaders/FontLoader.js';
import fontData from '../app/harbor-font.json' with {type:'json'};
import {ferryHall} from '../app/ferry-architecture.ts';
import {bakeRigidChunk} from '../app/city-blocks.ts';

const {root}=ferryHall(new FontLoader().parse(fontData),true);
root.updateMatrixWorld(true);
const west=root.getObjectByName('Embarcadero arcade and portico');
const windows=west.children.filter(m=>m.name==='West office arch');
const panels=west.children.filter(m=>{
  if(!m.isMesh)return false;
  m.geometry.computeBoundingBox();
  const {min,max}=m.geometry.boundingBox;
  return Math.abs(min.y-.413)<1e-6&&Math.abs(max.y-.944)<1e-6;
});
const bays=panels.map(m=>{
  const r=m.geometry.boundingBox.max.x*2*.362,inner=r-.011;
  return {x:m.getWorldPosition(new T.Vector3()).x,r,inner,spring:.766-r,rail:.766-r-inner/3};
});
const material=new T.MeshStandardMaterial();
const ray=new T.Raycaster(),front=west.position.z;
const near=(a,b)=>assert.ok(Math.abs(a-b)<.00001,`${a} expected near ${b}`);
function hit(target,x,y,dx=0){
  ray.set(new T.Vector3(x-dx*.25,y,front-.25),new T.Vector3(dx,0,1).normalize());
  const first=ray.intersectObject(target,true)[0];
  assert.ok(first,'uncovered aperture at '+[x,y]);
  return first;
}
function depth(target,x,y,dx=0){
  return hit(target,x,y,dx).point.z-front;
}

test('both west wings have three deep lights, projecting rails and a continuous stone sill',()=>{
  assert.equal(bays.length,36);
  const packed=bakeRigidChunk('West arcade',west.children.filter(m=>m.isMesh),material);
  assert.equal(packed.geometry.groups.length,0);
  for(const {x,inner,rail} of bays){
    for(const f of [-.66,.02,.66]){
      near(depth(packed,x+f*inner,.478),.038);
      near(depth(packed,x+f*inner,rail-.031),.038);
    }
    for(const sign of [-1,1]){
      near(depth(packed,x+sign*inner/3,.478),.019);
      near(depth(packed,x+sign*inner/3,rail-.061),.016);
    }
    near(depth(packed,x,rail),.019);
    near(depth(packed,x,.407),-.016);
    near(depth(packed,x,.421),-.026);
  }
});

test('the rolled edge, deep rebate and clipped fanlight meet every masonry chord',()=>{
  assert.equal(windows.length,36);
  for(const [i,{x,r,inner,spring}] of bays.entries()){
    const packed=bakeRigidChunk('Head',[panels[i],windows[i]],material);
    for(let j=0;j<20;j++){
      const a=(j+.5)*Math.PI/20;
      const radial=(radius,dx=0)=>{
        const d=radius*Math.cos(Math.PI/40);
        return depth(packed,x+d*Math.cos(a),spring+d*Math.sin(a),dx);
      };
      near(radial(r+.008),-.006);
      near(radial(r-.0075),.0205);
      const z=radial(inner-.0002);
      assert.ok(z>=.0269&&z<=.03801,'gap or projecting metal at '+[i,j,z]);
      for(const slope of [-.42,.42])assert.ok(radial(inner-.001,slope)<.039);
    }
  }
});

test('metal crosses, six divisions and the stone bed joints remain distinct after the night bake',()=>{
  assert.equal(windows.length,36);
  for(const [i,{x,r,inner,rail,spring}] of bays.entries()){
    const packed=bakeRigidChunk('Sash',[windows[i]],material),g=packed.geometry;
    assert.equal(g.groups.length,0);
    const step=inner/3;
    for(let j=-2;j<=2;j++)near(depth(packed,x+step*j,rail+.36*step),.029);
    for(let j=-3;j<3;j++){
      near(depth(packed,x+step*(j+.31),rail+.31*step),.0323);
      near(depth(packed,x+step*(j+.31),rail+.69*step),.0337);
      near(depth(packed,x+step*(j+.31),rail+.5*step),.038);
    }
    const sample=(u,y)=>hit(packed,u,y).face.a;
    const light=g.attributes.signLight,color=g.attributes.color;
    const at=x+r+.021,course=(spring-.013-.431)/8;
    const joint=sample(at,.431+4*course+.0005),stone=sample(at,.431+4.5*course);
    assert.ok(color.getX(stone)>color.getX(joint));
    assert.ok(light.getX(stone)>light.getX(sample(x+.31*step,rail+.5*step)));
    assert.ok(color.getX(sample(x,rail-.031))>color.getX(sample(x,.478)));
  }
});

test('oblique eyes at both ends see the near reveal occlude the recessed pane',()=>{
  assert.equal(windows.length,36);
  for(const [i,{x,inner}] of bays.entries()){
    const packed=bakeRigidChunk('Visible reveal',[windows[i]],material);
    for(const dir of [-1,1]){
      const through=(f)=>depth(packed,x+dir*(inner*f-.038),.479,dir);
      near(through(.75),.038);
      assert.ok(through(1.14)<.033);
    }
  }
});
