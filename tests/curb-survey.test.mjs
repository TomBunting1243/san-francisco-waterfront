import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import curb from '../public/data/curb-survey.json' with {type:'json'};
import plaza from '../public/data/plaza-survey.json' with {type:'json'};
import {addSurveyCurbs,curbFaceHeight,curbRuns,gutterTop,harryBridgesGround,marketAxis,medianTop,westMarketGround} from '../app/curb-survey.ts';
import {addSurveyBlocks} from '../app/survey-blocks.ts';
import {createMarketPaving} from '../app/market-paving.ts';
import {createLandscape} from '../app/landscape.ts';
import {trackCenterlines} from '../app/streets.ts';

const edges=new THREE.Group(),material=new THREE.MeshStandardMaterial({vertexColors:true});
addSurveyCurbs((g)=>{const mesh=new THREE.Mesh(g,material);edges.add(mesh);return mesh;});
edges.updateMatrixWorld(true);
function down(objects,x,z,top=.16){
  const ray=new THREE.Raycaster(new THREE.Vector3(x,top,z),new THREE.Vector3(0,-1,0));
  return ray.intersectObjects(objects,false)[0]?.point.y;
}
test('Rincon, Ferry and Steuart expose six-inch battered roadway faces and distinct caps',()=>{
  const ids=[3827353,3801397,3798175];
  for(const id of ids){
    const paths=curbRuns.filter(row=>row[0]===id).map(row=>row[2]);
    assert.ok(paths.length);
    const stations=paths.flatMap(path=>path.slice(1).map((b,i)=>[path[i],b])).filter(([a,b])=>a[4]===1&&b[4]===1&&Math.hypot(a[0]-b[0],a[1]-b[1])>.15);
    assert.ok(stations.some(([a,b])=>{
      const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,nx=(a[2]+b[2])/2,nz=(a[3]+b[3])/2;
      const low=down(edges.children,x+nx*.0026,z+nz*.0026),high=down(edges.children,x-nx*.005,z-nz*.005);
      return Math.abs((high-low)-curbFaceHeight)<.0004;
    }),String(id));
  }
  assert.ok(curbFaceHeight===.1524*.06&&edges.children.length<70);
});
test('Harrison crossing stays lowered across the joint between the two bay-side curb records',()=>{
  const [, , approach]=curbRuns.find(([id])=>id===3800815);
  const [, , landing]=curbRuns.find(([id])=>id===3800816);
  const [x,z,nx,nz]=landing[0];
  for(const along of [-.012,-.002,.002,.012]){
    for(const [back,y] of [[.005,gutterTop],[.084,(gutterTop+.0451)/2]]){
      const height=down(edges.children,x+along*(-nz)-nx*back,z+along*nx-nz*back);
      assert.ok(Math.abs(height-y)<.00015,`Harrison contact at ${along}, ${back}: ${height}`);
    }
  }
  assert.deepEqual(approach.at(-1).slice(0,5),landing[0]);
  const [, , bryantReturn]=curbRuns.find(([id])=>id===3803775);
  assert.deepEqual(bryantReturn.at(-1),approach[0]);
});
test('surveyed median, separate planting island, and curved grade preserve all tree supports and rail clearances',()=>{
  for(const tree of plaza.trees.filter(v=>v.supplemental))assert.ok(Math.abs(harryBridgesGround(...tree.p)-medianTop)<.0001);
  const pavement=createMarketPaving();
  for(const path of trackCenterlines){
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i];if(a[0]*b[0]>0)continue;
      const z=a[1]+(b[1]-a[1])*(-a[0])/(b[0]-a[0]);
      assert.equal(harryBridgesGround(0,z),undefined);
      assert.equal(down([pavement],0,z),undefined);
    }
  }
  assert.ok(curb.medianGates.length>=4);
  assert.ok(curb.ramps.some(([x,z])=>Math.hypot(x+2.2,z+10.49)<.15));
});
test('granite covers each surveyed island facet once and turns through the Ferry refuge',()=>{
  const paving=createMarketPaving(),downward=new THREE.Vector3(0,-1,0);
  const hitAt=(x,z)=>new THREE.Raycaster(new THREE.Vector3(x,.16,z),downward).intersectObject(paving)[0];
  for(const tri of curb.medianSlab){
    const x=tri.reduce((sum,v)=>sum+v[0]/3,0),z=tri.reduce((sum,v)=>sum+v[1]/3,0);
    const hit=hitAt(x,z);
    assert.ok(hit,'missing island facet at '+[x,z]);
    assert.ok(Math.abs(hit.uv.x-x)<.00001&&Math.abs(hit.uv.y-z)<.00001);
    if(down(edges.children,x,z)!==undefined){
      const nearest=Math.min(...[curb.median,curb.plantingIsland].flatMap(ring=>ring.map(([ax,az],i)=>{
        const [bx,bz]=ring[(i+1)%ring.length],dx=bx-ax,dz=bz-az;
        const t=THREE.MathUtils.clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1),0,1);
        return Math.hypot(x-ax-t*dx,z-az-t*dz);
      })));
      assert.ok(nearest<.0311,'second curb fill beyond the physical cap at '+[x,z]);
    }
  }
  const refuge=hitAt(-.2013,-3.245);
  assert.ok(Math.abs(refuge.uv.x+.2013)<.00001&&Math.abs(refuge.uv.y+11.245)<.00001);
  const west=hitAt(marketAxis(-7),-7);
  assert.ok(Math.abs(west.uv.x)<.00001&&Math.abs(west.uv.y-7)<.00001);
});

test('production paving descends to the actual roadway at each end, without a concealed raised slab',()=>{
  const world=createLandscape();world.root.updateMatrixWorld(true);
  const pavement=world.root.getObjectByName('Market granite and herringbone promenade');
  const all=[...world.architectureChunks,pavement,world.root.getObjectByName('Halprin brick court')];
  for(let z=-9.04;z<-6.27;z+=.06){
    const x=marketAxis(z),height=down(all,x,z);
    assert.ok(Math.abs(height-westMarketGround(x,z))<.0025,`grade at ${z} = ${height}`);
  }
  for(const [x,z] of curb.medianGates){
    const height=down(all,x,z);
    assert.ok(Math.abs(height-gutterTop)<.005,`raised obstacle at ${x},${z}: ${height}`);
  }
  assert.ok(Math.abs(down(all,marketAxis(-5.75),-5.75)-.031)<.001);
  for(const [x,z,ground] of [[-5.35,-1.84,.0451],[-5.35,-2.32,.031],[-4.48,3.96,.096],[.33,-9.52,.116],[2.22,-8.74,.12614]]){
    assert.ok(Math.abs(down(all,x,z)-ground)<.001,`surface at (${x}, ${z})`);
  }
});

test('Howard and Beale meets the actual painted landing, then widens past six planted beds to the driveway',async()=>{
  const {addSurveyBlocks}=await import('../app/survey-blocks.ts');
  const surface=new THREE.Group();
  addSurveyBlocks(g=>{const mesh=new THREE.Mesh(g,material);surface.add(mesh);return mesh;});
  function at(px,py){
    const x=(px-300)/200,z=(py-300)/200;
    const ray=new THREE.Raycaster(new THREE.Vector3(-27.825250+.988686*x+.150004*z,.16,-25.574915-.150004*x+.988686*z),new THREE.Vector3(0,-1,0));
    return ray.intersectObjects(surface.children);
  }
  assert.equal(curb.bealeBeds.length,6);
  for(const [x,z] of [[446,353],[414,415]]){
    const [pad,next]=at(x,z);
    assert.equal(new THREE.Color().fromBufferAttribute(pad.object.geometry.attributes.color,pad.face.a).getHexString(),'bd9c55');
    assert.ok(pad.point.y>.0315&&pad.point.y<.045&&pad.point.y-next.point.y>.004);
  }
  assert.ok(Math.abs(at(446,335)[0].point.y-gutterTop)<.001);
  assert.ok(Math.abs(at(690,419)[0].point.y-.045)<.0001,'no old curb running through the widened footway');
  assert.ok(Math.abs(at(990,400)[0].point.y-.061)<.0001,'low planting occupies the widening');
});

test('Harry Bridges northbound refuge has one finished surface through both sloped approaches and the waiting area',()=>{
  const world=createLandscape();world.root.updateMatrixWorld(true);
  const paving=world.root.getObjectByName('Market granite and herringbone promenade');
  const limits=new THREE.Box3(new THREE.Vector3(-.361,.028,-3.46),new THREE.Vector3(-.062,.046,-3.025));
  const floor=new THREE.Group(),box=new THREE.Box3();
  for(const mesh of [...world.architectureChunks,paving]){
    if(!box.setFromObject(mesh).intersectsBox(limits))continue;
    const geo=mesh.geometry,pos=geo.attributes.position,tri=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()],points=[];
    for(let i=0;i<geo.index.count;i+=3){
      for(let n=0;n<3;n++)tri[n].fromBufferAttribute(pos,geo.index.getX(i+n)).applyMatrix4(mesh.matrixWorld);
      if(!box.setFromPoints(tri).intersectsBox(limits))continue;
      for(const p of tri)points.push(p.x,p.y,p.z);
    }
    if(points.length){
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
      const part=new THREE.Mesh(g,material);part.name=mesh.name;floor.add(part);
    }
  }
  floor.updateMatrixWorld(true);
  const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0),0,.019);
  for(const x of [-.3505,-.3107,-.2653,-.2013,-.1357,-.0973,-.0691]){
    for(let i=0;i<155;i++){
      const z=-3.4193+i*.00230;ray.ray.origin.set(x,.047,z);
      const hits=ray.intersectObjects(floor.children).filter(h=>h.face.normal.y>.8);
      assert.ok(hits.length,'no hole at '+[x,z]);
      assert.ok(hits.length===1||hits[0].distance+.003<hits[1].distance,'competing surface at '+[x,z]);
      if(z> -3.260&&z< -3.226){
        assert.equal(hits[0].object.name,paving.name);
        assert.ok(Math.abs(hits[0].point.y-medianTop)<.00001,'level central landing');
      }
    }
  }
  for(const [z,y] of [[-3.412,.03150],[-3.339,.03607],[-3.266,.040644],[-3.245,.040644],[-3.215,.040644],[-3.142,.03607],[-3.069,.03150]]){
    assert.ok(Math.abs(down(floor.children,-.2001,z,.047)-y)<.00011,'physical curb profile at '+z);
  }
  for(const part of floor.children)part.geometry.dispose();
});

test('the two median shoulders beside the streetcar have only one exposed stone surface',()=>{
  const paving=createMarketPaving(),ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
  let sections=0;
  for(const [,island,path] of curbRuns){
    if(!island)continue;
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i];
      if(a[4]<1||b[4]<1)continue;
      for(const offset of [.006,.022]){
        const at=(j,n)=>.63*(a[j]-offset*a[n])+.37*(b[j]-offset*b[n]);
        const x=at(0,2),z=at(1,3);
        ray.ray.origin.set(x,.13,z);
        const hits=ray.intersectObjects([...edges.children,paving],false);
        const caps=hits.filter(h=>Math.abs(h.point.y-medianTop)<.00005);
        assert.equal(caps.length,1,'overlapping or missing stone cap at '+[x,z]);
        sections++;
      }
    }
  }
  assert.ok(sections>=65);
});

test('the palm at Don Chee and trees on the graded Market entrance meet the finished street',async()=>{
  const {waterfrontGardens}=await import('../app/waterfront-gardens.ts');
  const {sfMap}=await import('../app/sf-map.ts');
  const world=createLandscape(),garden=waterfrontGardens(sfMap.buildings);
  world.root.updateMatrixWorld(true);
  const ground=[...world.architectureChunks,world.root.getObjectByName('Market granite and herringbone promenade')];
  const found=garden.treeAnchors.filter(t=>t.id===13605369993||
    (t.z>=-9.066&&t.z<=-6.249&&Math.abs(t.x-marketAxis(t.z))<.92&&t.id>0));
  assert.equal(found.length,8);
  for(const tree of found){
    const trunk=garden.root.getObjectByName('Surveyed tree '+tree.id);
    const base=trunk?new THREE.Box3().setFromObject(trunk,true).min.y:tree.y;
    assert.ok(Math.abs(down(ground,tree.x,tree.z,.15)-base)<.0012,'trunk base '+tree.id);
    if(tree.id===13605369993){
      for(let i=0;i<24;i++){
        const angle=i*Math.PI/12,r=.014;
        assert.ok(Math.abs(down(ground,tree.x+r*Math.cos(angle),tree.z+r*Math.sin(angle),.15)-base)<.0012,'full palm trunk on planting side');
      }
    }
  }
});

test('the Howard/Spear ramp meets both walks across the low passenger sightline',()=>{
  const objects=[];
  addSurveyBlocks((g,c,x,y,z)=>{
    const m=new THREE.Mesh(g,material);m.position.set(x,y,z);m.updateMatrixWorld();objects.push(m);return m;
  });
  const camera=new THREE.PerspectiveCamera(52,1200/704,.013,1800);
  camera.position.set(-25.46,.143,-11.99);camera.lookAt(-24.41,.150,-11.38);camera.updateMatrixWorld();
  const ray=new THREE.Raycaster();
  function surfaceAtPixel(x,y){
    ray.setFromCamera(new THREE.Vector2((x+.5)/600-1,1-(y+.5)/352),camera);
    const hits=ray.intersectObjects(objects,false).filter(h=>h.point.y>.03&&h.point.y<.05);
    assert.equal(hits.length,1,`one contiguous surface at pixel ${x},${y}`);
    return hits[0];
  }
  // The inner edge of sidewalk 233 and its ramp used to separate here.
  for(const [x,y] of [[266,594],[270,598],[285,613],[301,630],[323,652],[343,673],[361,692]]){
    const hit=surfaceAtPixel(x,y);
    assert.match(hit.object.name,/Surveyed curb faces/);
    assert.ok(hit.point.y>.04&&hit.point.y<.045&&hit.face.normal.y>.95);
  }
  // The two charcoal lines themselves are existing score lines at V=-102
  // and V=-101. Each pixel stays on exactly one full-height slab.
  for(const [x,y,v] of [[320,511,-102],[350,593,-102],[387,694,-102],[472,492,-101],[533,530,-101],[564,551,-101]]){
    const hit=surfaceAtPixel(x,y),uv=hit.object.geometry.getAttribute('walkPanel');
    assert.ok(uv&&Math.abs(hit.point.y-.045)<1e-6);
    const coord=[hit.face.a,hit.face.b,hit.face.c].reduce((sum,index,i)=>sum+uv.getY(index)*hit.barycoord.getComponent(i),0);
    assert.ok(Math.abs(coord-v)<.012);
  }
  // Source 3821228 wraps the corner into Spear. Probe the shared edge at
  // both flares in plan, moving from sidewalk onto the newly graded shoulder.
  for(const [x,z,dx,dz] of [[-25.1885,-11.95,-.145,-.989],[-25.135,-12.111,-.93,.37]]){
    for(const offset of [-.001,-.0001,.0001,.001]){
      const y=down(objects,x+dx*offset,z+dz*offset);
      assert.ok(y!==undefined&&Math.abs(y-.045)<.00035,JSON.stringify([x,z,offset,y]));
    }
  }
});

test('both wheel tracks cross the 26-foot Howard curb cut on a single continuous surface, between two flares',()=>{
  const world=createLandscape();world.root.updateMatrixWorld(true);
  const point=(u,v)=>new THREE.Vector3(-27.00800104+.0012973094*u-.0084729829*v,.066,-33.37263659+.0084728164*u+.001296584*v);
  const down=new THREE.Vector3(0,-1,0),bounds=new THREE.Box3();
  for(const u of [2746,2817])for(const v of [288,361])bounds.expandByPoint(point(u,v));
  bounds.min.y=.02;
  const blocks=world.architectureChunks.filter(m=>bounds.intersectsBox(new THREE.Box3().setFromObject(m)));
  const hits=(u,v)=>new THREE.Raycaster(point(u,v),down,0,.046).intersectObjects(blocks,false);
  const center=2752+4.25*7,half=26*.3048*7/2;
  for(const tire of [center-.85*7,center+.85*7]){
    const samples=[289.1,291.7,294.13,...Array.from({length:15},(_,i)=>294.73+i*.093),
      296.29,296.91,297.86,298.97,300.28,301.47,302.69,303.01,303.37,304.8,309.23,311.97,312.08,312.87,319.1,335.4,360.7];
    let prior;
    for(const v of samples){
      const faces=hits(tire,v);
      assert.equal(faces.length,1,`wheel contact at ${tire},${v}`);
      const y=faces[0].point.y;
      if(prior){
        const run=(v-prior.v)*.06/7;
        assert.ok(Math.abs(y-prior.y)<.6*run+.00005,`discontinuous wheel step at ${v}`);
        if(v<311.9)assert.ok(y>=prior.y-.000003,`reverse grade at ${v}`);
      }
      prior={v,y};
    }
    assert.ok(Math.abs(hits(tire,291.7)[0].point.y-.031)<1e-6);
    assert.ok(Math.abs(hits(tire,304.7)[0].point.y-.045)<1e-6);
    assert.ok(Math.abs(hits(tire,339.7)[0].point.y-(.045-.02*(339.7-312)/7*.06))<1e-5);
  }
  for(const side of [-1,1]){
    const h=(meters)=>hits(center+side*(half+meters*7),295.8)[0].point.y;
    assert.ok(h(-.15)<.034);
    assert.ok(h(.30)>h(-.15)+.002&&h(.30)<h(.80)-.002);
    assert.ok(Math.abs(h(.80)-(gutterTop+curbFaceHeight))<.00001);
    // Both transition wings share the original street edge as well.
    for(const v of [293.6,295.1,296.7,298.7,301.2])assert.equal(hits(center+side*(half+.30*7),v).length,1);
  }
});
