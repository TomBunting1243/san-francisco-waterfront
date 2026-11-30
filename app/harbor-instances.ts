import * as THREE from 'three';
import {createInstancedMesh2From} from '@three.ez/instanced-mesh';

type Cell={ids:number[];bounds:THREE.Box3;firstRun:number;endRun:number;dynamic:boolean};

// Bound the full night aperture for rooms that can emit. Its bottom and top
// extend by different amounts; permanently dark rooms retain their unit quad.
function paneCells(windows:THREE.InstancedMesh){
  const data=windows.instanceMatrix.array,cells=new Map<string,Cell>();
  const owners:Cell[]=[];
  const glow=windows.geometry.getAttribute('windowGlow');
  // Unit XY plane winding after the instance transform. Keep the exact source
  // ID even for coincident panes. The model transform is handled by using a
  // batch-local camera; Three reverses frontFace for mirrored model matrices.
  const plane=new THREE.Vector4();
  function readPlane(id:number){
    const i=id*16;
    const nx=data[i+1]*data[i+6]-data[i+2]*data[i+5];
    const ny=data[i+2]*data[i+4]-data[i]*data[i+6];
    const nz=data[i]*data[i+5]-data[i+1]*data[i+4];
    const scale=1/(Math.hypot(nx,ny,nz)||1);
    plane.set(nx*scale,ny*scale,nz*scale,0);
    plane.w=plane.x*data[i+12]+plane.y*data[i+13]+plane.z*data[i+14];
  }
  function enclose(cell:Cell,id:number){
    const i=id*16,lit=glow.getX(id)>0;
    for(let axis=0;axis<3;axis++){
      const center=data[i+12+axis]-(lit?.016:0)*data[i+4+axis];
      const half=(lit?.533:.5)*Math.abs(data[i+axis])+(lit?.538:.5)*Math.abs(data[i+4+axis]);
      cell.bounds.min.setComponent(axis,Math.min(cell.bounds.min.getComponent(axis),center-half));
      cell.bounds.max.setComponent(axis,Math.max(cell.bounds.max.getComponent(axis),center+half));
    }
  }
  for(let id=0;id<windows.count;id++){
    const i=id*16,key=Math.floor(data[i+12]/5)+','+Math.floor(data[i+13]/4)+','+Math.floor(data[i+14]/5);
    let cell=cells.get(key);
    if(!cell){cell={ids:[],bounds:new THREE.Box3(),firstRun:0,endRun:0,dynamic:false};cells.set(key,cell);}
    cell.ids.push(id);owners[id]=cell;enclose(cell,id);
  }
  function samePlane(coefficients:ArrayLike<number>,j:number){
    return Math.abs(plane.x-coefficients[j])<=1e-7&&Math.abs(plane.y-coefficients[j+1])<=1e-7&&
      Math.abs(plane.z-coefficients[j+2])<=1e-7&&Math.abs(plane.w-coefficients[j+3])<=1e-5;
  }
  // Consecutive panes in a cell commonly share a facade. Group only
  // near-identical plane equations; the camera tolerance below exceeds
  // both the admitted angular and constant differences.
  function buildRuns(){
    const values:number[]=[],ends:number[]=[];
    for(const cell of cells.values()){
      cell.firstRun=ends.length;
      for(let k=0;k<cell.ids.length;k++){
        readPlane(cell.ids[k]);
        const j=values.length-4;
        if(!k||!samePlane(values,j)){
          values.push(plane.x,plane.y,plane.z,plane.w);ends.push(k+1);
        }else ends[ends.length-1]=k+1;
      }
      cell.endRun=ends.length;
    }
    return {faces:Float64Array.from(values),ends:Uint32Array.from(ends)};
  }
  const {faces,ends}=buildRuns();
  const matrix=new THREE.Matrix4(),previous=new THREE.Matrix4(),frustum=new THREE.Frustum();
  const view=new THREE.Matrix4(),eye=new THREE.Vector3();
  let dirty=true,previousFacing=false,previousCoordinates:THREE.CoordinateSystem=THREE.WebGLCoordinateSystem,previousReversed=false;
  function select(camera:THREE.Camera,world:THREE.Matrix4,ids:THREE.TypedArray,frontOnly:boolean){
    matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(world);
    const p=camera.projectionMatrix.elements;
    const perspective=p[11]===-1&&p[15]===0&&p[12]===0&&p[13]===0;
    const ortho=p[11]===0&&p[15]===1&&p[8]===0&&p[9]===0;
    // Custom projections and singular transforms retain the frustum-only path.
    const rejectBackfaces=frontOnly&&(perspective||ortho)&&p[0]>0&&p[5]>0&&p[1]===0&&p[4]===0&&p[3]===0&&p[7]===0&&world.determinant()!==0;

    if(!dirty&&previousFacing===rejectBackfaces&&previousCoordinates===camera.coordinateSystem&&previousReversed===camera.reversedDepth&&previous.equals(matrix))return;
    previous.copy(matrix);previousFacing=rejectBackfaces;previousCoordinates=camera.coordinateSystem;previousReversed=camera.reversedDepth;dirty=false;
    if(rejectBackfaces){
      view.multiplyMatrices(camera.matrixWorldInverse,world).invert();
      if(perspective)eye.setFromMatrixPosition(view);
      else eye.setFromMatrixColumn(view,2);
    }
    // Include grazing faces. The allowance covers floating-point differences
    // between CPU and GPU model/view transforms at city scale.
    const tolerance=1e-5*(1+Math.abs(eye.x)+Math.abs(eye.y)+Math.abs(eye.z));
    frustum.setFromProjectionMatrix(matrix,camera.coordinateSystem,camera.reversedDepth);
    let count=0;
    for(const cell of cells.values()){
      const {ids:rooms,bounds:{min,max}}=cell;
      let mask=0,outside=false;
      for(let j=0;j<6;j++){
        const {normal:{x,y,z},constant}=frustum.planes[j];
        if(x*(x>=0?max.x:min.x)+y*(y>=0?max.y:min.y)+z*(z>=0?max.z:min.z)+constant<0){outside=true;break;}
        if(x*(x>=0?min.x:max.x)+y*(y>=0?min.y:max.y)+z*(z>=0?min.z:max.z)+constant<0)mask|=1<<j;
      }
      if(outside)continue;
      if(!mask&&!rejectBackfaces){ids.set(rooms,count);count+=rooms.length;continue;}
      let cursor=0;
      for(let run=cell.firstRun;run<cell.endRun;run++){
        const end=ends[run];
        if(rejectBackfaces&&!cell.dynamic){
          const j=run*4,dot=eye.x*faces[j]+eye.y*faces[j+1]+eye.z*faces[j+2];
          if(dot-(perspective?faces[j+3]:0)<-tolerance){cursor=end;continue;}
        }
        for(;cursor<end;cursor++){
          const id=rooms[cursor];
          if(rejectBackfaces&&cell.dynamic){
            readPlane(id);
            if(eye.x*plane.x+eye.y*plane.y+eye.z*plane.z-(perspective?plane.w:0)<-tolerance)continue;
          }
          if(!mask){ids[count++]=id;continue;}
          const i=id*16,lit=glow.getX(id)>0;
          let visible=true;
          for(let j=0;j<6;j++)if(mask&(1<<j)){
            const {normal:{x,y,z},constant}=frustum.planes[j];
            const distance=x*data[i+12]+y*data[i+13]+z*data[i+14]+constant;
            const vertical=x*data[i+4]+y*data[i+5]+z*data[i+6];
            const extent=(lit?.533:.5)*Math.abs(x*data[i]+y*data[i+1]+z*data[i+2])+(lit?.538:.5)*Math.abs(vertical)-(lit?.016:0)*vertical;
            if(distance+extent<0){visible=false;break;}
          }
          if(visible)ids[count++]=id;
        }
      }
    }
    return count;
  }
  function move(id:number){
    const cell=owners[id];
    enclose(cell,id);
    // Vertical tides preserve all vertical facade planes. Other public
    // matrix edits may rotate/translate a pane out of its original run.
    if(!cell.dynamic){
      let lo=cell.firstRun,hi=cell.endRun-1;
      while(lo<hi){const mid=(lo+hi)>>>1;if(cell.ids[ends[mid]-1]<id)lo=mid+1;else hi=mid;}
      const j=lo*4;readPlane(id);
      cell.dynamic=!samePlane(faces,j);
    }
    dirty=true;
  }
  return {select,move};
}

export function cullHarborInstances(renderer:THREE.WebGLRenderer,root:THREE.Group,windows:THREE.InstancedMesh){
  // Supply the library's bulk copier with the original arrays. Its native
  // geometry clone should only contain vertex attributes; room occupancy is
  // addressed by stable source ID in the per-instance texture below.
  const attributes=new THREE.BufferGeometry();
  attributes.index=windows.geometry.index;
  for(const [name,attribute] of Object.entries(windows.geometry.attributes)){
    if(name!=='windowGlow')attributes.setAttribute(name,attribute);
  }
  const source=new THREE.InstancedMesh(attributes,windows.material,0);
  source.count=windows.count;source.instanceMatrix=windows.instanceMatrix;source.instanceColor=windows.instanceColor;
  const panes=createInstancedMesh2From(source,{capacity:windows.count,renderer});
  panes.name='Visible waterfront windows';
  panes.initUniformsPerInstance({vertex:{windowGlow:'float'}});
  panes.uniformsTexture.image.data!.set(windows.geometry.getAttribute('windowGlow').array);
  const cells=paneCells(windows);
  panes.frustumCulled=false;
  // Unsupported materials, scene overrides, and shadow passes use the full
  // frustum selection. Catch same-frame material swaps before the library's
  // camera/frame cache; a camera alone cannot identify the active draw pass.
  const geometry=windows.geometry,position=geometry.getAttribute('position');
  const plane=geometry instanceof THREE.PlaneGeometry&&!!geometry.index&&(()=>{
    for(let i=0;i<position.count;i++)if(position.getZ(i)!==0)return false;
    const index=geometry.index!;
    for(let i=0;i<index.count;i+=3){
      const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
      const winding=(position.getX(b)-position.getX(a))*(position.getY(c)-position.getY(a))
        -(position.getY(b)-position.getY(a))*(position.getX(c)-position.getX(a));
      if(!(winding>0))return false;
    }
    return true;
  })();
  let override=false,lastFrontOnly:boolean|undefined;
  const frontOnly=()=>plane&&!override&&!panes.castShadow&&panes.material instanceof THREE.MeshStandardMaterial&&!panes.material.wireframe&&!panes.material.displacementMap&&panes.material.side===THREE.FrontSide;
  const before=panes.onBeforeRender;
  panes.onBeforeRender=function(renderer,scene,camera,geometry,material,group){
    override=!!scene.overrideMaterial||material!==panes.material;
    if(this.instanceIndex&&this.autoUpdate&&lastFrontOnly!==frontOnly())this.performFrustumCulling(camera);
    before.call(this,renderer,scene,camera,geometry,material,group);
  };
  panes.performFrustumCulling=(camera,shadowPass)=>{
    const attribute=panes.instanceIndex;
    lastFrontOnly=!shadowPass&&frontOnly();
    const count=cells.select(camera,panes.matrixWorld,attribute.array,lastFrontOnly);
    if(count===undefined)return;
    panes.count=count;
    if(count){
      // InstancedMesh2's public GL buffer is read on this same draw. The
      // ordinary Three attribute upload has already happened by onBeforeRender.
      const gl=renderer.getContext();
      gl.bindBuffer(gl.ARRAY_BUFFER,attribute.buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,attribute.array,0,count);
    }
  };
  const sourceVisible=windows.visible;
  panes.position.copy(windows.position);panes.quaternion.copy(windows.quaternion);panes.scale.copy(windows.scale);
  panes.matrix.copy(windows.matrix);panes.matrixAutoUpdate=windows.matrixAutoUpdate;
  windows.visible=false;(windows.parent??root).add(panes);
  const cranes=root.getObjectByName('Port of Oakland ship-to-shore cranes');
  let port:ReturnType<typeof createInstancedMesh2From>|undefined;
  const craneVisible=cranes?.visible;
  if(cranes instanceof THREE.InstancedMesh&&cranes.parent){
    port=createInstancedMesh2From(cranes,{renderer,capacity:cranes.count});
    port.name='Visible port crane steelwork';port.computeBVH();
    cranes.parent.add(port);cranes.visible=false;
  }
  const matrix=new THREE.Matrix4();
  return {
    updateTidalPane(i:number){windows.getMatrixAt(i,matrix);panes.setMatrixAt(i,matrix);cells.move(i);},
    dispose(){
      panes.removeFromParent();panes.dispose();panes.geometry.dispose();windows.visible=sourceVisible;
      if(port){port.removeFromParent();port.dispose();port.geometry.dispose();}
      if(cranes&&craneVisible!==undefined)cranes.visible=craneVisible;
    },
  };
}
