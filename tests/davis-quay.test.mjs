import assert from 'node:assert/strict';
import {before,test} from 'node:test';
import {controls,register,registered,elevation,compareSurvey,compareEnds,screenFit,trial,buildQuay,diagnose,coastalReceiver}
  from '../scripts/check-davis-quay.mjs';

const near=(a,b,t=1e-7)=>assert.ok(Math.abs(a-b)<t,[a,b].join(' vs '));
const at=name=>controls.find(p=>p.name===name);
let scene;
before(async()=>{scene=await buildQuay();});

test('Davis and quay frames retain the local datum and reject a displaced binding before comparison',()=>{
  assert.equal(controls.length,44);
  assert.ok(controls.every(registered));
  assert.equal(elevation(3.42),-.04);
  assert.throws(()=>elevation(null));
  const p=at('mapped axis'),q=at('generic profile');
  near(p.s,0);near(p.t,13);near(q.t,11.25);
  assert.equal(registered({...p,x:q.x,z:q.z}),false);
  assert.equal(compareSurvey(p,{...q,y:.054}).kind,'badBinding');
  assert.equal(diagnose(scene,{...p,s:p.t,t:p.s}).kind,'badBinding');
  assert.deepEqual(compareSurvey({...q,l:q.r,r:q.l},{y:.054}),{kind:'badBinding'});
  const separated=compareEnds({...q,y:.054},{...p,y:.054});
  assert.equal(separated.kind,'differentSite');
  near(separated.distanceM,1.75);
  assert.ok(!('deltaM' in separated));
  const oldSedan=register(-14,32.28835741772059),heldSedan=register(-14,29.204823962877015);
  near(compareEnds(oldSedan,heldSedan).distanceM,3.08353345484);
  assert.equal(compareEnds({...p,y:.054,finish:'asphalt'},{...p,y:.072,finish:'curb'}).kind,'unlikeOrUnknown');
});

test('survey residuals use the named road, curb and sidewalk independently of the relief and Walk',()=>{
  const generic=diagnose(scene,at('generic profile')),mapped=diagnose(scene,at('mapped axis'));
  assert.equal(mapped.surface.finish,'Davis road');
  near(generic.residualM,1.73666667);near(mapped.residualM,1.77666667);
  near(mapped.runtimeY,-.04);near(mapped.surface.y,.054);
  const curb=diagnose(scene,controls.find(p=>p.l===0&&p.r===0));
  assert.deepEqual(curb.layers.map(q=>q.finish),['curb','asphalt','relief']);
  assert.equal(curb.walk,'outside');assert.equal(curb.contactY,null);
  near(curb.residualM,2.29666667);
  const island=scene.sample(register(0,10));
  assert.deepEqual(island.layers.map(q=>q.finish),['curb','walk','relief']);
  const witness=diagnose(scene,at('registered bin'));
  assert.equal(witness.walk,'matched');near(witness.surface.y,witness.contactY);
  near(witness.residualM,2.16166667);
  const abc=diagnose(scene,at('ABC gutter'));
  assert.equal(abc.surface.finish,'ABC');
  near(abc.surface.y,abc.runtimeY);assert.ok(Math.abs(abc.residualM)<.001);
  assert.ok(scene.triangles<=3155+10*4+2*2+18*2);
});

test('palm openings keep their own soil and stone receivers above the relief',()=>{
  const south=scene.sample(register(8.625,10.625));
  assert.equal(south.surface.site,132073);
  assert.equal(south.surface.finish,'soil');
  near(south.surface.y,.0668);
  const north=scene.sample(register(8.625,22.625));
  assert.equal(north.surface.site,132116);
  assert.equal(north.surface.finish,'stone');
  near(north.surface.y,.068);
});

test('coastal acceptance requires exposed supported paving and sufficient samples in the correct window',()=>{
  const coast=controls.filter(q=>q.window==='Quay alongshore 44').map(q=>diagnose(scene,q));
  const accepted=coast.filter(coastalReceiver);
  assert.deepEqual(accepted.map(q=>q.control.l),Array.from({length:18},(_,i)=>-14+2*i));
  assert.ok(coast.find(q=>q.control.l===-16).top.y>.5);
  assert.equal(coast.find(q=>q.control.l===22).control.count,2);
  assert.deepEqual(controls.filter(p=>p.l===0&&p.r===44).map(p=>p.count),[6,9]);
  const clipped=scene.sample(register(16.125,39.625));
  assert.equal(clipped.runtime,'coastalClip');
  assert.equal(clipped.surface.finish,'asphalt');
  assert.ok(clipped.runtimeY<-.4);
});

test('empty exterior windows supply no height even when a contacted face exists',()=>{
  const empty=controls.filter(p=>!p.count).map(p=>diagnose(scene,p));
  assert.equal(empty.length,4);
  const [strip,center]=controls.filter(p=>p.name==='rail 0');
  assert.equal(strip.count,0);assert.equal(center.count,6);
  near(strip.x,center.x);near(strip.z,center.z);
  assert.equal(diagnose(scene,center).kind,'sampled');
  assert.ok(empty.some(q=>q.walk==='matched'));
  for(const q of empty){
    assert.equal(q.kind,'unmeasured');assert.equal(q.control.navd88,null);
    assert.ok(!('residualM' in q)&&!('surveyY' in q));
  }
  assert.throws(()=>compareSurvey({...empty[0].control,navd88:0},{y:0}));
  assert.equal(compareSurvey(at('mapped axis'),undefined).kind,'noReceiver');
});

test('a fitted height outside a real Walk span and an excluded cross-slope are separate from omitted faces',()=>{
  const hit=scene.sample(register(0,-4));
  assert.equal(hit.walk,'matched');
  assert.equal(screenFit(hit,hit.contactY,.5),'aligned');
  assert.equal(screenFit(hit,hit.contactY,.50000001),'gradeExcluded');
  assert.equal(screenFit(hit,hit.contactY+.00001,.1),'contactChange');
  assert.equal(screenFit(hit,-.0555407543765143,.1),'outsideEnvelope');
  assert.equal(screenFit(scene.sample(register(0,0)),-.04,.01),'outside');
  assert.throws(()=>screenFit(hit,NaN,0));
  assert.throws(()=>scene.sample(register(400,0)));
});

test('trial data cannot silently move a probe, borrow another layer or count a station twice',()=>{
  function row(r,y,grade=.01){
    const p=register(0,r);
    return [0,r,p.x,p.z,.054,y,grade];
  }
  const moved=row(-6,-.04);moved[2]+=.0001;
  const otherLayer=row(0,-.04);
  const changed=row(-4,-.0555407543765143);
  const q=trial(scene,[moved,otherLayer,changed,row(36,.054),row(38,.054,.50001),row(4,-.05)]);
  assert.deepEqual(q.counts,{badBinding:1,baseChanged:1,outsideEnvelope:1,aligned:1,gradeExcluded:1,outside:1});
  assert.equal(q.peak.r,-4);
  assert.throws(()=>trial(scene,[]));
  assert.throws(()=>trial(scene,[changed,changed]));
  assert.throws(()=>trial(scene,[row(45,.054)]));
  assert.throws(()=>trial(scene,[[0,0,null]]));
});
