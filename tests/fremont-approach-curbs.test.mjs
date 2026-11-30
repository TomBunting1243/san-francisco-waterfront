import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync,spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import * as T from 'three';
import {addSurveyBlocks} from '../app/survey-blocks.ts';
import natoma from '../public/data/natoma-landings.json' with {type:'json'};
import survey from '../public/data/fremont-approach-curbs.json' with {type:'json'};
import {plazaPoint} from '../app/fremont-station-frame.ts';
import {addFoundrySquare} from '../app/foundry-square.ts';
import {driverPose} from '../app/driver-rides.ts';

const meshes=[];
addSurveyBlocks(g=>{
  g.computeBoundingBox();const m=new T.Mesh(g);meshes.push(m);return m;
});
function point(u,v,y){
  return new T.Vector3(-27.00800104+.0012973094*u-.0084729829*v,y,-33.37263659+.0084728164*u+.0012965840*v);
}
const down=new T.Vector3(0,-1,0);
function sample(u,v){
  const p=point(u,v,.10),r=new T.Raycaster(p,down,0,.08);
  const hits=r.intersectObjects(meshes.filter(({geometry:{boundingBox:b}})=>b.min.x<=p.x&&b.max.x>=p.x&&b.min.z<=p.z&&b.max.z>=p.z));
  return hits;
}
const tone=h=>new T.Color().fromBufferAttribute(h.object.geometry.attributes.color,h.face.a).getHexString();

test('Fremont has inward-visible stone faces between the asphalt and two continuous, light-receiving sidewalks',()=>{
  for(const v of [359.3,400.7,448.1,512.5,598.8]){
    for(const [road,side] of [[90,51],[161,198]]){
      const asphalt=sample(road,v)[0],walk=sample(side,v)[0];
      assert.ok(Math.abs(asphalt.point.y-.031)<.00001);
      assert.ok(Math.abs(walk.point.y-.045)<.00001);
      assert.equal(walk.object.geometry.attributes.roadExposure.getX(walk.face.a),1);
      const origin=point(road,v,.036),to=point(side,v,.036),d=to.clone().sub(origin);
      const probe=new T.Raycaster(origin,d.clone().normalize(),0,d.length()),face=probe.intersectObjects(meshes)[0];
      assert.ok(face&&tone(face)==='aeaa9f'&&face.face.normal.dot(d.normalize())<-.94,'roadward visible curb face');
      const eye=driverPose('bridge',251).eye;
      const target=face.point.clone(),from=new T.Vector3(eye.x,eye.y,eye.z);
      if(v<430)assert.ok(target.clone().sub(from).dot(face.face.normal)<0);
    }
    // The street-facing arcade begins at surveyed u=206. Its sill meets the
    // deck, which owns the preceding municipal sidewalk.
    const westWall=30-3*(v-311)/(893-311);
    for(const u of [westWall+.10,205.85])assert.ok(Math.abs(sample(u,v)[0].point.y-.045)<.00001);
    assert.ok(Math.abs(sample(32.15,44.75)[0].point.y-.045)<.00001);
  }
});

test('each southern crossing entrance has a sloped warning strip with one operative upper surface',()=>{
  const groups=new Set();
  for(let i=0;i<survey.faces.warning.length;i+=3){
    const pts=survey.faces.warning.slice(i,i+3).map(j=>survey.vertices[j]);
    const sum=pts.reduce((s,p)=>s.map((n,i)=>n+p[i]),[0,0,0]).map(n=>n/3);
    const [u,v,y]=sum,at=sample(u,v);
    if(!at.length||Math.abs(at[0].point.y-y)>.00003)continue;
    assert.equal(tone(at[0]),'c0a16b');
    assert.ok(y>.031&&y<.045&&at[0].face.normal.y>.9&&at[0].face.normal.y<.9999);
    assert.equal(at.filter(h=>Math.abs(h.point.y-y)<.00003).length,1);
    groups.add((u<100?'west':'east')+((u>100?u>198:v<303)?'Howard':'Fremont'));
  }
  assert.deepEqual([...groups].sort(),['eastFremont','eastHoward','westFremont','westHoward']);
});

test('the southern Howard mouths retain continuous RX-6 rows at 1.66 inch pitch, with all original facets and lamp receivers',async()=>{
  const {bakeRigidChunk}=await import('../app/city-blocks.ts');
  const warnings=meshes.find(m=>m.name==='Fremont and Howard detectable warnings');
  const g=warnings.geometry,uv=g.attributes.walkPanel,position=g.attributes.position;
  assert.equal(position.count,new Set(survey.faces.warning).size+new Set(survey.faces.northWarning).size+new Set(natoma.faces.warning).size);
  assert.equal(g.index.count,survey.faces.warning.length+survey.faces.northWarning.length+natoma.faces.warning.length);
  assert.ok(g.attributes.roadExposure.array.every(code=>code===1));
  // Each material batch stays in a single UV band, even after interpolation.
  // Only tactile panels enter the relief branch; Spear uses higher tags.
  const bands=new Set();
  for(const m of meshes.filter(m=>m.geometry.hasAttribute('walkPanel'))){
    const coord=m.geometry.attributes.walkPanel;
    const expected=m.name.includes('detectable warnings')?'warning':
      ['201 Spear brick sidewalk and iron tree grates','Spear opposite tree beds'].includes(m.name)?'Spear':'scored';
    bands.add(expected);
    for(let j=0;j<coord.count;j++){
      const x=coord.getX(j);
      assert.ok(expected==='scored'?x<1024:expected==='warning'?x>1024&&x<7680:x>7680,m.name+' UV '+x);
    }
  }
  assert.deepEqual([...bands].sort(),['Spear','scored','warning']);
  const basis=[[31.89,297.03,-.178244,.983986],[48.88,310.55,-.994267,.106926],
    [205.775,289.825,.1078,.9942],[192.0,305.65,.9995,.0327]];
  const inchPitch=1.66*.0254*7;
  for(let i=0;i<survey.faces.warning.length;i+=3){
    for(let j=0;j<3;j++){
      const k=i+j,l=i+(j+1)%3,a=g.index.getX(k),b=g.index.getX(l);
      const p=survey.vertices[survey.faces.warning[k]],q=survey.vertices[survey.faces.warning[l]];
      const measured=point(...p),actual=new T.Vector3().fromBufferAttribute(position,a);
      assert.ok(measured.distanceTo(actual)<.000003);
      const [, ,dx,dy]=basis[p[0]>100?(p[0]<198?3:2):(p[1]>303?1:0)];
      assert.ok(uv.getX(a)>1024);
      const du=q[0]-p[0],dv=q[1]-p[1];
      assert.ok(Math.abs(uv.getX(b)-uv.getX(a)-(du*dx+dv*dy)/inchPitch)<.0004);
      assert.ok(Math.abs(uv.getY(b)-uv.getY(a)-(dv*dx-du*dy)/inchPitch)<.00005);
    }
  }
  const mat=new T.MeshStandardMaterial(),baked=bakeRigidChunk('four mouths',[warnings],mat).geometry;
  assert.deepEqual(baked.attributes.walkPanel.array,uv.array);
  assert.deepEqual(baked.attributes.roadExposure.array,g.attributes.roadExposure.array);
  mat.dispose();baked.dispose();
});

test('the warning shader perturbs only resolved relief, preserves the far ochre field and leaves ordinary walks scored',async()=>{
  const {applyWalkPanelJoints}=await import('../app/promenade-pavement.ts');
  const m=new T.MeshStandardMaterial();applyWalkPanelJoints(m);
  const s={vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader,uniforms:{}};
  m.onBeforeCompile(s,{});
  const code=s.fragmentShader;
  const normalHook=code.split('#include <normal_fragment_maps>')[1].split('#include <clearcoat_normal_fragment_begin>')[0];
  const guard=/if\s*\(\s*panelCoord\.x\s*>\s*1024\.\s*&&\s*panelCoord\.x\s*<\s*7680\.\s*\)\s*\{/.exec(normalHook);
  assert.ok(guard,'normal relief must be restricted to the warning UV band');
  const relief=normalHook.slice(guard.index+guard[0].length,normalHook.indexOf('}',guard.index));
  assert.ok(code.includes('if(panelCoord.x<1024.){')&&code.includes('diffuseColor.rgb*=.90052;'));
  assert.ok(relief.includes('smoothstep(.11,.47,footprint)')&&relief.includes('flank*detail'));
  assert.ok(relief.includes('normal=normalize(')&&!s.vertexShader.includes('displacement='));
  assert.ok(relief.includes('crown=.23/1.66,base=.455/1.66')&&relief.includes('-.0003048'));
  m.dispose();
});

test('the 215 Fremont mouths and their road edge land on the two 2024 warning marks',()=>{
  // Pixel centers in the city 8 cm aerial resampled to the 7 px/m plate.
  // In v52 both of these points were unmarked, flat asphalt.
  for(const [u,v,road,cap] of [
    [192.0,305.65,[186.8,305.65],[188.8,305.65]],
    [205.8,289.8,[205.8,284.9],[205.8,286.85]],
  ]){
    const center=sample(u,v),threshold=sample(...cap),street=sample(...road);
    assert.equal(center.length,1);
    assert.equal(tone(center[0]),'c0a16b');
    assert.ok(center[0].point.y>.03145&&center[0].point.y<.045);
    assert.ok(center[0].face.normal.y>.98);
    assert.equal(street.length,1);
    assert.ok(Math.abs(street[0].point.y-.031)<.00002);
    assert.equal(threshold.length,1);
    assert.ok(Math.abs(threshold[0].point.y-.03145)<.00003);
    const from=point(...road,.03124),direction=point(...cap,.03124).sub(from);
    const hit=new T.Raycaster(from,direction.clone().normalize(),0,direction.length()).intersectObjects(meshes)[0];
    assert.ok(hit&&tone(hit)==='aeaa9f'&&hit.face.normal.dot(direction.normalize())<-.8);
  }
  for(const [u,v] of [[200.9,308.5],[200.83,307.3],[200.94,310.4],[205.8,311.7]]){
    const hits=sample(u,v);
    assert.equal(hits.length,1,'closed former seam at '+[u,v]);
    assert.ok(hits[0].point.y>=.03145&&hits[0].point.y<.0451);
  }
  // Check the whole patch against the survey, including the actual warning
  // polygons on either side of grid boundaries and the arc between them.
  for(let u=187.17;u<220;u+=1.77)for(let v=284.21;v<320;v+=1.39){
    if(u>=206&&v>=311)continue; // The private arcade starts here.
    const ground=sample(u,v).filter(h=>!h.object.geometry.userData.roadPaint);
    assert.equal(ground.length,1,'one continuous ground face at '+[u,v]);
  }
});

test('both northern returns have a continuous roadward face and a sloping entrance for each crossing',()=>{
  // CRIS 25027, 25028, 25024 and 49290. The last panel is fitted to the
  // Howard crosswalk; the first three are visible in both aerial editions.
  for(const [u,v,dx,dy] of [[60,141.5,1,0],[40,157,0,1],[174,143,-1,0],[204,156.5,0,1]]){
    const warning=sample(u,v)[0],from=point(u+dx*22,v+dy*22,.03118);
    assert.equal(tone(warning),'c0a16b');
    assert.ok(warning.point.y>.03145&&warning.point.y<.045);
    const toward=point(u,v,.03118).sub(from);
    const hit=new T.Raycaster(from,toward.clone().normalize(),0,toward.length()).intersectObjects(meshes)[0];
    assert.ok(hit&&tone(hit)==='aeaa9f'&&hit.face.normal.dot(toward.clone().normalize())<-.67,[u,v,hit&&tone(hit),hit?.face.normal.dot(toward.clone().normalize())].join(','));
    let last=-Infinity;
    for(let i=20;i>=(u===204?-16:-23);i-=.52){
      const ground=sample(u+dx*i,v+dy*i).filter(h=>!h.object.geometry.userData.roadPaint);
      assert.equal(ground.length,1,'merged road, cap and walk at '+[u+dx*i,v+dy*i]);
      assert.ok(ground[0].point.y>=last-.00003,'uphill from crossing');
      last=ground[0].point.y;
      if(i===20)assert.ok(Math.abs(last-.031)<.00001);
    }
    assert.ok(Math.abs(last-.045)<.00001);
  }
  // The older Natoma connecting face previously masked this warning from
  // the low Fremont observer even when the top-down grade was correct.
  const eye=point(79,146,.031+.50*.06);
  for(const [u,v] of [[60,142],[59,138.5],[61,144.5],[58.4,143],[61.5,140],[62.21,138.55]]){
    const target=sample(u,v)[0].point;
    const hit=new T.Raycaster(eye,target.clone().sub(eye).normalize()).intersectObjects(meshes)[0];
    assert.ok(hit&&tone(hit)==='c0a16b'&&hit.point.distanceTo(target)<.00001);
  }
  let topCount=0,faceCount=0;
  for(const [name,ids] of Object.entries(survey.faces))for(let i=0;i<ids.length;i+=3){
    const corners=ids.slice(i,i+3).map(j=>survey.vertices[j]);
    if(corners.some(([,v])=>v<108||v>179))continue;
    const [u,v,y]=corners[0].map((_,j)=>corners.reduce((sum,p)=>sum+p[j],0)/3);
    if(name==='face'){
      // A ray toward the centroid from immediately outside must see the
      // actual face from road level, including around the curved tangent.
      const [a,b,c]=corners.map(([x,z,h])=>point(x,z,h));
      const normal=new T.Triangle(a,b,c).getNormal(new T.Vector3());
      const p=point(u,v,y),from=p.clone().addScaledVector(normal,.0008);
      assert.ok(Math.abs(normal.y)<.0001);
      const hit=new T.Raycaster(from,normal.clone().negate(),0,.0016).intersectObjects(meshes)[0];
      assert.ok(hit&&tone(hit)==='aeaa9f'&&hit.point.distanceTo(p)<.00002);faceCount++;
    }else{
      const hits=sample(u,v).filter(h=>!h.object.geometry.userData.roadPaint);
      assert.equal(hits.length,1,'one operative surface at '+[u,v]);
      assert.ok(Math.abs(hits[0].point.y-y)<.00005);topCount++;
    }
  }
  assert.ok(faceCount>90&&topCount>500);
});


test('the west half of Fremont has continuous road, curb and sidewalk below the transit deck',()=>{
  const at=(s,d,h)=>new T.Vector3(...plazaPoint(s,d,h));
  const ground=(s,d)=>{
    const r=new T.Raycaster(at(s,d,.38),down,0,.029);
    const hits=r.intersectObjects(meshes).filter(h=>!h.object.geometry.userData.roadPaint && h.face.normal.y>.75);
    assert.equal(hits.length,1,'single supporting surface at '+[s,d]);
    return (hits[0].point.y-.031)/.06;
  };
  for(const d of [-15.17,-8.27,8.19,13.63,17.71]){
    for(const s of [-9.44,-7.22,-4.79,-4.61,-1.13,3.79])assert.ok(Math.abs(ground(s,d))<.0001,'road at grade');
    assert.ok(Math.abs(ground(-10.15,d)-.15)<.012,'sidewalk above street');
    const start=at(-7.27,d,.08),end=at(-10.20,d,.08),delta=end.clone().sub(start);
    const curb=new T.Raycaster(start,delta.clone().normalize(),0,delta.length()).intersectObjects(meshes)[0];
    assert.ok(curb&&tone(curb)==='aeaa9f'&&curb.face.normal.dot(delta.normalize())<-.90,'curb visible from approaching traffic');
  }
  assert.ok(Math.abs(ground(-14.96,.38)-.13)<.001,'Grand Hall sill meets the municipal walk');
  for(const d of [-1.24,1.45,3.15]){
    let previous=ground(-9.54,d);
    for(let s=-9.66;s>-11.4;s-=.11){
      const h=ground(s,d);
      assert.ok(h>=previous-.0001&&h-previous<.011,'uninterrupted curb ramp to the hall at '+[s,d,h,previous]);
      previous=h;
    }
    assert.ok(Math.abs(ground(-11.406,d)-.15)<.001,'level top behind the ramp');
  }
  assert.ok(Math.abs(ground(-4.55,25.10))<.0001,'obsolete west curb removed at the Natoma return');
});

test('both Howard frontages carry the sidewalk from the Fremont corner to the First Street aprons',()=>{
  const foundry=new T.Group();
  for(const id of [136104348,136104349])addFoundrySquare({id},foundry,[]);
  foundry.updateMatrixWorld(true);
  function ground(u,v){
    const ray=new T.Raycaster(point(u,v,.059),down,0,.025);
    return ray.intersectObjects([...meshes,foundry],true).filter(hit=>hit.face.normal.y>.9);
  }
  function walk(u,v){
    const hits=ground(u,v);
    assert.equal(hits.length,1,'one supporting surface at '+[u,v]);
    assert.ok(hits[0].point.y>=.04499&&hits[0].point.y<=.0464);
    return hits[0].point.y;
  }
  // Independent angles through the new rear strip, municipal sidewalk and
  // older corner and plaza meshes. Include both sides of each ownership seam.
  for(const u of [-373.2,-372.7,-372.59,-371.71,-371.59,-361.2,-350.2,-296.7,-100.3,-17.6,-15.8]){
    for(const v of [138.73,149.41,303.31,310.06])walk(u,v);
  }
  for(const [edge,v] of [[-372.65,137.3],[-371.65044,308.9]]){
    assert.ok(Math.abs(walk(edge-.05,v)-walk(edge+.05,v))<.00004);
  }
  for(const u of [-330.2,-147.8,-20.7]){
    const north=134+(u-32)*2/426,south=312+(u-30)/423;
    walk(u,north+.11);walk(u,south-.11);
    assert.equal(sample(u,north-.11).length,0,'public paving ends at 400 wall');
    assert.equal(sample(u,south+.11).length,0,'public paving ends at 405 wall');
  }
  for(const v of [789.8,790.61,796.3,839.4,891.7]){
    const wall=30-3*(v-312)/581;
    walk(wall+.17,v);walk(32.13,v);walk(40.43,v);
    assert.equal(sample(wall-.17,v).length,0,'Fremont paving ends at 405 wall');
  }
});


test('the 405 ramp has a single shoulder over its former fold',()=>{
  // These heights are the previous *upper* surfaces. Some probes also
  // intersect the intentionally lower municipal road below its stone cap.
  const shoulder='c7c1b1',cap='d2cdc0';
  function top(u,v){
    const hits=sample(u,v).filter(h=>[shoulder,cap].includes(tone(h)));
    assert.equal(hits.length,1,'single curb surface at '+[u,v]);
    return hits[0];
  }
  assert.ok(Math.abs(top(43,310.55).point.y-.040346)<.00001);
  // Either side of the join behind the 405 ramp, about 2.3 mm apart.
  // The faulty join had a 6.6 mm jump here and a 12.5 mm jump at its end.
  const a=top(41.525,311.779),b=top(41.533,311.793);
  assert.ok(Math.abs(a.point.y-b.point.y)<.000035);
});

test('the south Howard paystation has one road-facing curb and continuous sidewalk behind it',()=>{
  for(const u of [445.03,452.1,459.7,460.37,461.2,475.3,488.1,493.98,494.02,496.3]){
    const origin=point(u,270,.0355),direction=point(u,306,.0355).sub(origin);
    const faces=new T.Raycaster(origin,direction.clone().normalize(),0,direction.length())
      .intersectObjects(meshes).filter(h=>Math.abs(h.face.normal.y)<.55);
    assert.equal(faces.length,1,'one exposed vertical curb at '+u);
  }
  // Five former fold probes straddle the cap and its road-side gutter.
  for(const [u,v,color] of [[454.1,290.31,'d2cdc0'],[454.3,289.85,'d2cdc0'],
    [454.27,289.14,'92928a'],[455.55,289.32,'92928a'],[454.8,289.78,'d2cdc0']]){
    const hits=sample(u,v).filter(h=>tone(h)!=='899692');
    assert.equal(hits.length,1);
    assert.equal(tone(hits[0]),color);
  }
  // Cross the original municipal profile from the driving lane to the kiosk.
  for(const [v,y] of [[285,.031],[288,.031705],[290.5,.040644],[292.3,.04272],[295.1,.045079]]){
    assert.ok(Math.abs(sample(475.3,v)[0].point.y-y)<.000025);
  }
  for(const [u,v] of [[475,293.6],[493.98,293.47],[494.02,293.47],[496.3,293.30]]){
    const hit=sample(u,v)[0];
    assert.ok(hit&&Math.abs(hit.point.y-.045)<.00012,'continuous back of walk at '+[u,v]);
  }
});

test('the 405 walk and shoulder close the oblique camera rays behind the warning strip',async()=>{
  const eye=point(29,318,.0864);
  // Direction samples from the passenger close-up. Before the fix
  // each of these reached the terrain 1.4m below the flat sidewalk.
  for(const direction of [
    [.60411291965,-.34754441975,.71711955532],
    [.58523840274,-.35860118643,.72725593917],
    [.59552382962,-.34935974531,.72339417796],
    [.59681375012,-.35295476500,.72058051704],
    [.57833226291,-.36146227373,.73135273183],
    [.57406119754,-.36170540644,.73459032149],
    [.57458910750,-.36412149162,.73298219411],
    [.60716843742,-.35221820072,.71224211310],
  ]){
    const hit=new T.Raycaster(eye,new T.Vector3(...direction),0,.18).intersectObjects(meshes)[0];
    assert.ok(hit&&hit.point.y>.04498&&hit.face.normal.y>.999);
  }
  const {fremontPoles}=await import('../app/fremont-howard-signals.ts');
  for(let i=0;i<=8;i++){
    const p=fremontPoles.sw.clone();
    if(i<8){p.x+=.0075*Math.sin(i*Math.PI/4);p.z+=.0075*Math.cos(i*Math.PI/4);}
    p.y+=.01;
    const hit=new T.Raycaster(p,down,0,.02).intersectObjects(meshes)[0];
    assert.ok(hit&&Math.abs(hit.point.y-fremontPoles.sw.y)<.00001);
  }
});

test('the survey importer rebuilds the committed paving byte for byte',t=>{
  const python=process.env.PYTHON??'python3';
  if(spawnSync(python,['-c','from shapely import constrained_delaunay_triangles']).status!==0){
    t.skip('Requires the survey importer’s Python and Shapely environment');
    return;
  }
  const script=fileURLToPath(new URL('../scripts/import-fremont-approach-curbs.py',import.meta.url));
  const expected=readFileSync(new URL('../public/data/fremont-approach-curbs.json',import.meta.url));
  const work=mkdtempSync(join(tmpdir(),'fremont-paving-'));
  t.after(()=>rmSync(work,{recursive:true,force:true}));
  const generated=join(work,'paving.json');
  for(let i=0;i<2;i++){
    execFileSync(python,[script,'--output',generated]);
    assert.deepEqual(readFileSync(generated),expected);
  }
});
