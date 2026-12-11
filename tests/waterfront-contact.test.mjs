import {bakeRigidChunk} from '../app/city-blocks.ts';
import {PlaneStem,waterfrontTree,waterfrontSeasonMonth} from '../app/waterfront-trees.ts';
import {readWalkGround} from '../app/waterfront-walk.ts';
import {ferryTreeSites,ferryTreeWalkHeight,ferryWellWidth} from '../app/ferry-tree-walks.ts';
import {medianPalmBeds} from '../app/median-palm-sites.ts';
import {medianBedSoilHeight} from '../app/median-bed-surface.ts';
import {trackAt,trackCenterlines} from '../app/streets.ts';
import {pccDimensions} from '../app/pcc-layout.ts';
import inventory from '../public/data/waterfront-tree-survey.json' with {type:'json'};
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {addSurveyBlocks} from '../app/survey-blocks.ts';
import {streetVehicleMaterial} from '../app/street-vehicles.ts';
import {waterfrontCar} from '../app/waterfront-routes.ts';
import {createWaterfrontTraffic} from '../app/waterfront-traffic.ts';
import {waterfrontGardens} from '../app/waterfront-gardens.ts';

const pavement=[];
addSurveyBlocks((geometry)=>{
  geometry.computeBoundingBox();
  const mesh=new THREE.Mesh(geometry);
  pavement.push(mesh);
  return mesh;
});
const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
function firstSurface(x,y,z){
  ray.ray.origin.set(x,y,z);
  const candidates=pavement.filter(({geometry:{boundingBox:b}})=>
    x>=b.min.x&&x<=b.max.x&&z>=b.min.z&&z<=b.max.z&&y>=b.min.y);
  return ray.intersectObjects(candidates,false)[0]?.point.y;
}

test('both traffic directions place actual tread vertices on surveyed asphalt and pitch through the north quay grades',()=>{
  const field=createWaterfrontTraffic(streetVehicleMaterial()),mat=new THREE.Matrix4();
  const shapes=field.traffic.map(car=>{
    const pos=car.geometry.attributes.position;
    if(!car.geometry.boundingBox)car.geometry.computeBoundingBox();
    const points=[];
    for(let i=0;i<pos.count;i++)if(pos.getY(i)<car.geometry.boundingBox.min.y+1e-6)
      points.push(new THREE.Vector3().fromBufferAttribute(pos,i));
    return points;
  });
  const covered=new Set();
  for(let t=0;t<420;t+=3.71){
    field.update(t);
    for(let i=0;i<56;i++){
      const car=waterfrontCar(t,i);
      if(!car.active)continue;
      // Individual survey tiles cover the flat core and the graded quay.
      const site=[-74,-53,-36.8,-23.2,-18,16,21,71,76].find(x=>Math.abs(x-car.x)<.45);
      const key=[site,i%2,i%4].join('/');
      if(site===undefined||covered.has(key))continue;
      const batch=field.traffic[i%12];batch.getMatrixAt(Math.floor(i/12),mat);
      for(const p of shapes[i%12]){
        const wheel=p.clone().applyMatrix4(mat),road=firstSurface(wheel.x,wheel.y+.025,wheel.z);
        assert.ok(road!==undefined&&Math.abs(wheel.y-road)<.0031,'wheel/road '+[wheel.x,wheel.y,road]);
      }
      covered.add(key);
    }
  }
  assert.equal(covered.size,36);
});

test('northbound tires keep both axles on asphalt past the northern refuge flare',()=>{
  const field=createWaterfrontTraffic(streetVehicleMaterial()),matrix=new THREE.Matrix4(),visited=new Set();
  const treads=field.traffic.map(({geometry:g})=>{
    g.computeBoundingBox();
    const p=g.attributes.position,points=new Map();
    for(let i=0;i<p.count;i++)if(p.getY(i)<g.boundingBox.min.y+.000001){
      const v=new THREE.Vector3().fromBufferAttribute(p,i);points.set(v.toArray().join(','),v);
    }
    return [...points.values()];
  });
  for(let t=128;t<225;t+=.09){
    field.update(t);
    for(let i=1;i<56;i+=2){
      const car=waterfrontCar(t,i);
      if(!car.active||car.x<13.4||car.x>15.6)continue;
      visited.add(i%4);
      field.traffic[i%12].getMatrixAt(Math.floor(i/12),matrix);
      for(const pt of treads[i%12]){
        const v=pt.clone().applyMatrix4(matrix),road=firstSurface(v.x,v.y+.026,v.z);
        assert.ok(road!==undefined&&Math.abs(v.y-road)<.0031,'north refuge tire '+[v.x,v.z,road]);
      }
    }
  }
  assert.deepEqual([...visited].sort(),[1,3]);
});

test('tram reservation stems enter the battered curb, sidewalk or asphalt at the full base ring',()=>{
  const gardens=waterfrontGardens([]);
  gardens.root.updateMatrixWorld(true);
  const soils=gardens.root.getObjectsByProperty('name','Tram median root soil');
  assert.equal(soils.length,2);
  const sites=[10828325280,10828325157,10828325159,10828325161,12793548823,12793548827,
    12793548824,12793548836,13605228874,13605228878,13605283525];
  for(const id of sites){
    const t=gardens.treeAnchors.find(a=>a.id===id);
    assert.ok(t,'missing tree '+id);
    const levels=Array.from({length:16},(_,i)=>{
      const angle=i*Math.PI/8;
      const pavementY=firstSurface(t.x+.019*Math.cos(angle),.12,t.z+.019*Math.sin(angle));
      const soilY=ray.intersectObjects(soils,false)[0]?.point.y;
      return Math.max(pavementY??-Infinity,soilY??-Infinity);
    });
    assert.ok(levels.every(Number.isFinite),'pavement around tree '+id);
    assert.ok(Math.abs(Math.min(...levels)-t.y)<.0012,'registered base '+id);
  }
});

test('33 median stems stand in individual physical openings with rail clearance and continuous stone rims',()=>{
  const gardens=waterfrontGardens([]),byId=new Map(gardens.treeAnchors.map(t=>[t.id,t]));
  assert.equal(medianPalmBeds.size,33);
  assert.equal(new Set([...medianPalmBeds.values()].map(b=>b.siteId)).size,33);
  assert.deepEqual([...medianPalmBeds.values()].filter(b=>b.raised).map(b=>b.siteId),[132117]);
  for(const [id,bed] of medianPalmBeds){
    const trunk=byId.get(id);
    assert.deepEqual([trunk.x,trunk.y,trunk.z],[bed.x,medianBedSoilHeight(bed),bed.z]);
    const cs=Math.cos(bed.angle),sn=Math.sin(bed.angle);
    for(const [u,v,rim] of [[.001,.002,false],...Array.from({length:16},(_,i)=>
      [.020*Math.cos(i*.39),.020*Math.sin(i*.39),false]),[bed.halfLength-.001,.004,true],
      [-bed.halfLength+.001,-.004,true],[.010,bed.halfWidth-.001,true],[-.012,-bed.halfWidth+.001,true]]){
      const x=bed.x+cs*u-sn*v,z=bed.z+sn*u+cs*v;
      const height=rim?bed.grade+(bed.raised?.009:0):trunk.y;
      assert.ok(Math.abs(firstSurface(x,.14,z)-height)<.00008,'exposed planting at '+bed.siteId+' '+[x,z]);
      const hits=ray.intersectObjects(pavement.filter(m=>m.geometry.boundingBox.containsPoint(new THREE.Vector3(x,m.geometry.boundingBox.min.y,z))),false);
      assert.equal(hits.filter(h=>Math.abs(h.point.y-height)<.0001).length,1,'competing planting surface at '+bed.siteId);
    }
    const clearance=Math.min(...trackCenterlines.map(line=>{
      const rail=trackAt(bed.x,line);return Math.abs(rail.z-bed.z)*Math.cos(rail.heading);
    }));
    const dbh=inventory.trees[id]?.dbhInches??20;
    const maxBasalRadius=1.70*dbh*.0254*.03;
    assert.ok(clearance>pccDimensions.width/2+maxBasalRadius,'PCC side clears lower stem at '+bed.siteId);
  }
});

test('independent stem fitting keeps the observed London plane foliage intact across seasons',()=>{
  const id=12633116641,radius=7*.0254*.03;
  for(const month of [1,7,11]){
    const stem=new PlaneStem(radius),parts=[];
    waterfrontTree((g,c)=>{
      const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:c}));
      parts.push(m);return m;
    },0,0,0,id,7.67*.06,'Platanus x hispanica',month,stem);
    const wood=parts.find(m=>m.name==='plane branches'),leaf=parts.find(m=>m.userData.plantCrown);
    assert.equal(!!leaf,month!==1);
    const snapshot=leaf?.geometry.attributes.position.array.slice();
    const before=wood.geometry.attributes.position.array.slice();
    stem.fit(1.52,.94);
    if(leaf)assert.deepEqual(leaf.geometry.attributes.position.array,snapshot);
    assert.notDeepEqual(wood.geometry.attributes.position.array,before);
    const p=wood.geometry.attributes.position;
    for(let k=0;k<p.count;k++){
      const n=new THREE.Vector3().fromBufferAttribute(wood.geometry.attributes.normal,k);
      assert.ok(Number.isFinite(n.lengthSq()));
    }
  }
});

test('the same branching frame carries the Ferry tree row through winter and leaf',()=>{
  for(const [id] of ferryTreeSites){
    const record=inventory.trees[id];
    const frame=month=>{
      const parts=[];
      waterfrontTree((g,c)=>{
        const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:c}));
        parts.push(m);return m;
      },0,0,0,id,.46,record.species,month,new PlaneStem(record.dbhInches*.0254*.03));
      return parts.map(m=>m.geometry);
    };
    const [dormant]=frame(1),[wood,leaf]=frame(7);
    // The measured trunk, shoulder, limbs and twigs must be identical.
    assert.equal(dormant.attributes.position.count,wood.attributes.position.count,'winter branch count at '+id);
    assert.deepEqual(dormant.attributes.position.array,wood.attributes.position.array);
    assert.deepEqual(dormant.index.array,wood.index.array);
    assert.ok((wood.index.count+leaf.index.count)/3<5200,'local detail budget');
    // A pair of uncapped stems used to leave sky visible through each bend.
    // Every edge except the bottom ring must have a reverse-wound neighbor.
    const edges=new Map(),idx=wood.index.array;
    for(let i=0;i<idx.length;i+=3){
      for(let j=0;j<3;j++){
        const a=idx[i+j],b=idx[i+(j+1)%3];
        const key=a<b?a+','+b:b+','+a;
        const edge=edges.get(key)??{a,b,count:0,balance:0};
        edge.count++;edge.balance+=a<b?1:-1;
        edges.set(key,edge);
      }
    }
    const open=[...edges.values()].filter(e=>e.count!==2||e.balance!==0);
    assert.equal(open.length,12,'only the basal ring may be open at '+id);
    for(const {a,b,count} of open){
      assert.equal(count,1);
      assert.equal(wood.attributes.position.getY(a),0);
      assert.equal(wood.attributes.position.getY(b),0);
    }
    for(const g of [wood,leaf]){
      const p=g.getAttribute('position'),tri=new THREE.Triangle(),normal=new THREE.Vector3();
      for(let k=0;k<p.count;k++)assert.ok(normal.fromBufferAttribute(g.attributes.normal,k).lengthSq()>.999,
        'opposite sides must have distinct normals at '+[id,k]);
      for(let k=0;k<g.index.count;k+=3){
        tri.setFromAttributeAndIndices(p,...g.index.array.subarray(k,k+3));
        assert.ok(tri.getArea()>1e-15,'collapsed triangle at '+[id,k]);
      }
    }
  }
});

test('the thirteen Ferry Building trunks and their six-foot wells stand behind the bikeway curb on sidewalk',()=>{
  const gardens=waterfrontGardens([]),ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
  const citySites=[
    [135622,5.2914,-2.0927],[135621,4.7773,-2.1036],[135620,4.2430,-2.1096],
    [135619,3.7150,-2.1242],[135618,3.2085,-2.1229],[135617,2.6702,-2.1122],
    [135616,2.1624,-2.1316],[195482,-3.1104,-2.1405],[195481,-3.6393,-2.1426],
    [195480,-4.1713,-2.1400],[195479,-4.6826,-2.1099],[195478,-5.1869,-2.1004],
    [195477,-5.7269,-2.0648],
  ];
  gardens.root.updateMatrixWorld(true);
  for(const [i,[siteId,cityX,cityZ]] of citySites.entries()){
    const id=12633116640+i,dbh=[8,7,6,8,8,7,8,7,8,7,6,8,9][i];
    assert.deepEqual(inventory.trees[id],{sfId:siteId,species:'Platanus x hispanica',dbhInches:dbh});
    const stems=gardens.treeAnchors.filter(t=>t.id===id);
    assert.equal(stems.length,1);
    const {x,y,z}=stems[0];
    assert.ok(Math.hypot(x-cityX,z-cityZ)<.062,'public sidewalk registration '+siteId);
    // Check the actual ring 4½ ft above grade after the canopy fit. A wide
    // crown must not multiply the diameter of the stem beneath it.
    const tree=gardens.root.getObjectByName('Surveyed tree '+id)??gardens.root;
    const anchored=tree.children.filter(m=>m.userData.waterfrontPlant==='tree'&&
      m.getWorldPosition(new THREE.Vector3()).distanceTo(new THREE.Vector3(x,y,z))<1e-6);
    const wood=anchored.find(m=>m.name==='plane branches');
    assert.ok(wood,'London plane at '+siteId);
    assert.equal(anchored.some(m=>m.userData.plantCrown),waterfrontSeasonMonth>2&&waterfrontSeasonMonth<12);
    const branch=wood.geometry.getAttribute('position'),ring=[];
    for(let k=0;k<branch.count;k++){
      const pt=new THREE.Vector3().fromBufferAttribute(branch,k).applyMatrix4(wood.matrixWorld);
      if(Math.abs(pt.y-y-4.5*.3048*.06)<1e-7)ring.push(pt);
    }
    assert.ok(ring.length>=8,'registered stem cross-section at '+siteId);
    const center=ring.reduce((p,q)=>p.add(q),new THREE.Vector3()).divideScalar(ring.length);
    for(const pt of ring)assert.ok(Math.abs(pt.distanceTo(center)-dbh*.0254*.03)<2e-7,'inventory diameter at '+siteId);
    const wells=gardens.root.children.filter(o=>o.userData.treeSite===siteId);
    assert.equal(wells.length,1,'one cutout at '+siteId);
    assert.deepEqual([wells[0].position.x,wells[0].position.z],[x,z]);
    assert.ok(Math.abs(wells[0].scale.x-6*.3048*.06)<1e-9);
    // The soil and edging tile the full square as a single, upward-facing surface.
    const soil=wells[0].geometry,coords=soil.getAttribute('position'),color=soil.getAttribute('color');
    let area=0,near=0,far=0,n=0,f=0;
    const triangle=new THREE.Triangle();
    for(let k=0;k<coords.count;k+=3){
      triangle.setFromAttributeAndIndices(coords,k,k+1,k+2);
      assert.ok(triangle.getNormal(new THREE.Vector3()).y>.999);
      area+=triangle.getArea();
    }
    for(let k=0;k<coords.count;k++){
      const r=Math.hypot(coords.getX(k),coords.getZ(k));
      if(r<.10){near+=color.getY(k);n++;}
      if(r>.30&&r<.43){far+=color.getY(k);f++;}
    }
    assert.ok(Math.abs(area-1)<1e-6&&near/n<.72*far/f,'soil softens away from the trunk');
    // Quantize the transformed edge to the same Float32 world coordinates
    // as the block mesh, including probes exactly on shared corners.
    const inset=bakeRigidChunk('Ferry soil',wells,new THREE.MeshStandardMaterial());
    const width=wells[0].scale.x/2;
    // Survey-block pavement stops at the inventory cutout. Sample the
    // assembled soil, its edge and the concrete immediately around it.
    const offsets=[-width-.001,-width,-width+.001,-.017,0,.012,width-.001,width,width+.001];
    for(const dx of offsets)for(const dz of offsets){
      const qx=Math.fround(x+dx),qz=Math.fround(z+dz);
      ray.set(new THREE.Vector3(qx,.12,qz),down);
      const panels=pavement.filter(m=>m.geometry.boundingBox.containsPoint(new THREE.Vector3(qx,m.geometry.boundingBox.min.y,qz)));
      const hits=ray.intersectObjects([...panels,inset],false);
      assert.ok(hits.length&&Math.abs(hits[0].point.y-y)<.000001,'flush contact at '+[siteId,dx,dz]);
      const edge=Math.max(Math.abs(dx),Math.abs(dz));
      if(edge!==width){
        const surface=hits.filter(h=>Math.abs(h.point.y-y)<.002);
        assert.equal(new Set(surface.map(h=>h.object)).size,1,'competing finishes at '+[siteId,dx,dz]);
        assert.equal(hits[0].object===inset,edge<width,'soil footprint at '+[siteId,dx,dz]);
      }
      assert.ok(hits.every(h=>!h.object.geometry.attributes.roadExposure?.getX(h.face.a)),'no ROW asphalt in replacement panel '+siteId);
    }
    assert.ok(Math.abs(firstSurface(x,.12,z-.22)-.031)<.001,'adjoining bikeway remains at road grade '+siteId);
  }
});

test('Walk has one flush surface at all public points on the Ferry tree wells',async()=>{
  const walk=await readWalkGround();
  let open=0,masked=0;
  for(const {x,z,siteId} of ferryTreeSites.values()){
    // Offset the probes from coincident mesh edges and the trunk centers.
    for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){
      const u=x+(i+.07)*ferryWellWidth/11.8,v=z+(j-.06)*ferryWellWidth/11.8;
      const height=walk(u,v);
      if(height===undefined){masked++;continue;}
      const paving=ferryTreeWalkHeight(u,v);
      assert.ok(Math.abs(height-paving)<1e-7,'stale Walk level at '+[siteId,u,v]);
      open++;
    }
  }
  assert.deepEqual({open,masked},{open:855,masked:1342});
});

test('Foodwise pitch contacts sample both triangles at the ends and back of each sidewalk panel',()=>{
  for(const [x,z] of [[-6.12,-2.03],[-6.08,-1.65],[-5.35,-1.84],[-1.73,-1.84],
    [1.805,-1.84],[1.85,-1.7],[2.5,-1.84],[5.51,-2.04],[5.55,-1.86]]){
    const y=ferryTreeWalkHeight(x,z);
    assert.ok(y!==undefined&&Math.abs(firstSurface(x,.12,z)-y)<1e-6,'walk triangle at '+[x,z]);
  }
  for(const [x,z] of [[0,-1.84],[-5.35,-2.32],[2.5,-2.35],[-7,-1.84],[2.5,-1.4]])
    assert.equal(ferryTreeWalkHeight(x,z),undefined);
});

test('the north shore walkers pass the Gateway pool enclosure with both shoes on the flat sidewalk',async()=>{
  const {createGatewayClub}=await import('../app/gateway-club.ts');
  const {waterfrontLandscape}=await import('../app/waterfront-gardens.ts');
  const {createPeople}=await import('../app/people.ts');
  const {waterfrontWalker,waterfrontWalkerCount}=await import('../app/waterfront-routes.ts');
  const {driverPose}=await import('../app/driver-rides.ts');
  const {placePassenger}=await import('../app/ride-interior.ts');
  const club=createGatewayClub(waterfrontLandscape.areas,waterfrontLandscape.paths).root;
  club.updateMatrixWorld(true);
  const deck=club.getObjectByName('Pool deck with cutouts'),people=createPeople(waterfrontWalkerCount());
  const deckBounds=new THREE.Box3().setFromObject(deck);
  const camera=new THREE.PerspectiveCamera(),v=new THREE.Vector3(),m=new THREE.Matrix4();
  // The forward windshield catches the northbound walker at the corner post.
  // The opposite lane then returns past the two flares of the driveway.
  // The rerouted walkers keep a walking pace as they skirt the corner.
  let last=waterfrontWalker(91,39);
  for(let frame=1;frame<=300;frame++){
    const next=waterfrontWalker(91+frame/60,39);
    const metresPerSecond=Math.hypot(next.x-last.x,next.z-last.z)*60/.06;
    assert.ok(metresPerSecond>1.2&&metresPerSecond<1.55,'walking speed through the turn');
    last=next;
  }
  for(const [i,t] of [[39,91.875],[39,92.10],[32,58.70],[36,2.03],[35,41.27],[39,173.8]]){
    const route=dt=>waterfrontWalker(t+dt,i),p=route(0),car=driverPose('streetcar',t);
    assert.ok(p.x>21.5&&p.x<22.75,'registered Gateway crossing');
    camera.position.copy(car.eye);camera.lookAt(car.look.x,car.look.y,car.look.z);
    placePassenger(camera,'tram');people.setViewer(camera.position.x,camera.position.z);
    people.update(i,p.x,p.z,t,1,p.y,0,p.standing,p.heading,route);
    people.bodies.getMatrixAt(i,m);
    const coat=people.bodies.geometry.attributes.position;
    for(let j=0;j<coat.count;j++){
      v.fromBufferAttribute(coat,j).applyMatrix4(m);
      if(v.y<deckBounds.min.y||v.y>deckBounds.max.y)continue;
      ray.ray.origin.set(v.x,.20,v.z);
      assert.equal(ray.intersectObject(deck,false).length,0,'coat inside solid pool deck at '+t);
    }
    const shoes=people.group.getObjectByName('Shoes'),pos=shoes.geometry.attributes.position;
    for(const side of [0,1]){
      shoes.getMatrixAt(i*2+side,m);
      for(let j=0;j<pos.count;j++){
        v.fromBufferAttribute(pos,j).applyMatrix4(m);
        const y=firstSurface(v.x,.055,v.z);
        assert.ok(y!==undefined&&Math.abs(y-p.y)<.00003,'shoe leaves level paving at '+t);
      }
    }
  }
});
