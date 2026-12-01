import * as THREE from 'three';
import data from '../public/data/essex-ground.json' with {type:'json'};

type Vertex=[number,number,number];
type Tile={vertices:(points:Vertex[],tint:string)=>number;indices:number[];roadClass:number};
const remaining:Record<string,Record<string,number[][][][]>>=data.remainder;
const buildingLift:Record<string,number>=data.buildings;
export const essexBuildingLift=(id:string|number)=>buildingLift[id];

export function essexGroundLift(x:number,z:number){
  const {cols,rows,step,y}=data.field;
  const u=(x-data.origin[0])/step,v=(z-data.origin[1])/step;
  if(u<0||v<0||u>cols-1||v>rows-1)return 0;
  const i=Math.min(Math.floor(u),cols-2),j=Math.min(Math.floor(v),rows-2);
  const a=u-i,b=v-j,k=j*cols+i;
  return (a+b<=1 ? (1-a-b)*y[k]+a*y[k+1]+b*y[k+cols] :
    (a+b-1)*y[k+cols+1]+(1-a)*y[k+cols]+(1-b)*y[k+1])/data.units;
}

// Follow the actual pavement at the sill. Upper stories and roofs use one
// rigid datum. The transition stays monotone even on a long downhill wall.
export function essexFacadeLift(x:number,y:number,z:number,upper:number,height:number){
  const ground=essexGroundLift(x,z),delta=upper-ground;
  const band=Math.max(.20,Math.min(height*.7,1.0),-delta*1.55);
  const t=THREE.MathUtils.clamp(y/band,0,1);
  return ground+delta*t*t*(3-2*t);
}

type Pane={x:number;y:number;z:number};
export function groundEssexBuilding(root:THREE.Group,first:number,panes:Pane[],firstPane:number,upper:number,height:number){
  const p=new THREE.Vector3(),inv=new THREE.Matrix4();
  for(let j=first;j<root.children.length;j++){
    const node=root.children[j];node.updateWorldMatrix(true,true);
    node.traverse(o=>{
      if(!(o instanceof THREE.Mesh))return;
      const geom=o.geometry as THREE.BufferGeometry;
      if(!geom.boundingBox)geom.computeBoundingBox();
      if(geom.boundingBox!.clone().applyMatrix4(o.matrixWorld).min.y>2.4){
        // High components share their original geometry and normals.
        return;
      }
      const g=geom.clone(),xyz=g.getAttribute('position');
      inv.copy(o.matrixWorld).invert();
      for(let i=0;i<xyz.count;i++){
        p.fromBufferAttribute(xyz,i).applyMatrix4(o.matrixWorld);
        p.y+=essexFacadeLift(p.x,p.y,p.z,upper,height)-upper;
        p.applyMatrix4(inv);xyz.setXYZ(i,p.x,p.y,p.z);
      }
      g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();o.geometry=g;
    });
    node.position.y+=upper;
  }
  for(let i=firstPane;i<panes.length;i++){
    const p=panes[i];p.y+=essexFacadeLift(p.x,p.y,p.z,upper,height);
  }
}

export const essexPavingRemainder=(kind:string,index:number)=>remaining[kind]?.[index];
const ink:Record<string,string>={street:'#899692',alley:'#a4a39a',curb:'#d1cbb6',sidewalk:'#cac6b3',
  land:'#999b82',face:'#ada99b',warning:'#d0ba79'};

export function addEssexGround(tile:Tile){
  const [x,z]=data.origin;
  const points:Vertex[]=data.points.map(([u,y,v])=>[x+u/data.units,y/data.units,z+v/data.units]);
  for(const [kind,indices] of Object.entries(data.faces)){
    tile.roadClass=kind==='street'?1:kind==='alley'?2:0;
    const local=new Map<number,number>(),vertices:Vertex[]=[];
    for(const id of indices){
      if(local.has(id))continue;
      local.set(id,vertices.length);vertices.push(points[id]);
    }
    const base=tile.vertices(vertices,ink[kind]);
    for(const id of indices)tile.indices.push(base+local.get(id)!);
  }
  tile.roadClass=0;
}
