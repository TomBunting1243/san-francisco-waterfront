import {artistRackGround,upperPlazaY} from './plaza-levels.ts';
import * as THREE from 'three';
import {addMarketExchange,exchangePitch} from './market-exchange.ts';
import {marketFigure,marketPacker} from './market-figures.ts';
import {flowers,marketGoods,produce} from './market-goods.ts';
import {marketDrape,marketFly} from './market-fabric.ts';
import {ferryHallFloor} from './ferry-portico-access.ts';
import {ferryTreeWalkHeight} from './ferry-tree-walks.ts';

const pacific=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const clamp=(value:number)=>Math.max(0,Math.min(1,value));
function progress(minute:number,open:number,close:number){
  return clamp(Math.min((minute-open+30)/30,(close+30-minute)/30));
}

// The imagined city repeats the Saturday layout daily. The independent
// Market Street artists keep their own hours. All phases use Pacific time.
export function ferryMarketSchedule(at:Date){
  const parts=Object.fromEntries(pacific.formatToParts(at).map(p=>[p.type,p.value]));
  const minute=+parts.hour*60 + +parts.minute + +parts.second/60;
  const market=progress(minute,8*60,14*60);
  return {front:market,rear:market,artist:progress(minute,540,960)};
}

type Stall='produce'|'flowers'|'info'|'tasting';
type Site={x:number;z:number;floor:number;section:'front'|'rear'|'artist';art?:'shirts'|'frames'|'jewelry'|'miniatures'|'prints';shade?:'fly'|'umbrella'|'open';stall?:Stall;turn?:boolean};
// Tent colors and activities come from the operator. Pitch assignments rotate.
// https://foodwise.org/programs/seasonal-spotlight/
// https://foodwise.org/markets/group-visits/
// https://foodwise.org/articles/in-bluma-growing-organic-flowers-at-sunol-agpark/
const frontPitches:[number,Stall][]=[
  [-5.35,'produce'],[-4.88,'produce'],[-4.41,'flowers'],[-3.64,'produce'],[-3.17,'produce'],
  [-2.70,'tasting'],[-2.23,'produce'],[1.94,'info'],[2.41,'flowers'],[2.88,'produce'],
  [3.65,'produce'],[4.12,'flowers'],[4.59,'produce'],[5.06,'produce'],
];
// Port existing-conditions plate 12 (May 2021 aerial and November ground
// photos): tents turn along the south wall and fan onto the fixed rear plaza.
// Preserve the drive aisle, the central passage, the Golden Gate waiting room,
// its two detached kiosks and the loop used by the waterfront walkers.
// https://www.sfport.com/media/9504/download#page=12
const rearRows:[number,number[]][]=[
  [3.10,[-5.06,-3.65]],[3.52,[-5.06,-4.59,-4.12,-3.65]],
  [3.94,[-5.06,-4.59,-4.12,-3.65]],[4.36,[-5.06,-4.59,-4.12,-3.65]],
  [4.78,[-5.06,-4.59]],
];
const extensionRows:[number,number[]][]=[
  [2.22,[-5.53,-5.06,-2.94]],[4.78,[-4.12,-3.65]],
  [5.20,[-5.06,-4.59,-4.12]],[5.62,[-5.06,-4.59,-4.12]],
];
const sites:Site[]=[
  ...frontPitches.map(([x,stall])=>({x,z:-1.84,floor:.031,section:'front' as const,stall})),
  ...rearRows.flatMap(([z,row])=>row.map(x=>({x,z,floor:.096,section:'rear' as const,stall:'produce' as const}))),
  // SFAC Map 30 puts a row beside the lower plaza, between the Hyatt and the
  // restroom/palms. All seven counters face the level granite browsing aisle.
  // The shelter mix is illustrative. The SFAC conduct guide allows umbrellas.
  // https://media.api.sf.gov/documents/Revolution_by_MarcoCochrane_B180_SFAC.pdf#page=18
  ...([
    [.71,-9.87,'shirts','fly'],[.69,-9.63,'frames','umbrella'],[.66,-9.39,'jewelry','open'],
    [.63,-9.15,'shirts','fly'],[.57,-8.91,'miniatures','umbrella'],[.42,-8.67,'prints','fly'],
    [.30,-8.43,'shirts','open'],
  ] as const).map(([x,z,art,shade])=>({x,z,art,shade,floor:upperPlazaY,section:'artist' as const,turn:true})),
  ...[-.94,-.55,-.16,.62,1.02,1.42].map((z,i)=>({x:-6.89,z,floor:.106,section:'rear' as const,
    stall:i===2?'flowers' as const:'produce' as const,turn:true})),
  {x:-5.84,z:-1.84,floor:.031,section:'front',stall:'produce'},
  {x:-6.64,z:1.66,floor:.106,section:'rear',turn:true},
  ...extensionRows.flatMap(([z,row])=>row.map(x=>({x,z,floor:.096,section:'rear' as const}))),
];
function frontFloor(x:number,z:number){
  const sidewalk=ferryTreeWalkHeight(x,z)??.031;
  // The front strip of taylorTerrace() rises from its sidewalk toe to the
  // picnic terrace. The southwest quad folds on its south-high/north-low diagonal.
  if(x<3.34||x>5.848||z< -1.84||z> -1.568)return sidewalk;
  const along=Math.min(1,(x-3.34)/.96),across=(z+1.84)/.272;
  const approach=.030+.001*across+(ferryHallFloor-.031)*Math.max(0,along+across-1);
  return Math.max(sidewalk,approach);
}
// Rigid counters and canopies share a level reference. Their legs reach the
// individual contact points on the tapered ends of the sidewalk.
for(const site of sites)if(site.section==='front')site.floor=frontFloor(site.x,site.z);
const canvas=['#f2f1e9','#e8e7e2','#f4f0e2','#e9e5d7','#e2e4dd','#f1eae0'];
const tablecloth=['#647c73','#a35437','#63738a','#9f824b'];
const coats=['#566b77','#ae8268','#667969','#6f737f'];
const range=(v:number,start:number,end:number)=>clamp((v-start)/(end-start));
const legSin=Math.sin(.04),legCos=Math.cos(.04);

export function createFerryMarket(){
  const root=new THREE.Group();root.name='Ferry Plaza farmers market and Market Street artists';
  const paint=new THREE.MeshStandardMaterial({roughness:.92});
  const pyramid=new THREE.ConeGeometry(Math.SQRT1_2,1,4,1,false,Math.PI/4);
  function batch(name:string,geometry:THREE.BufferGeometry,capacity:number,material=paint){
    const mesh=new THREE.InstancedMesh(geometry,material,capacity);
    mesh.name=name;mesh.count=0;mesh.visible=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    root.add(mesh);return mesh;
  }
  const boxes=batch('Market furniture, frames and clothing',new THREE.BoxGeometry(),2400);
  const roofs=batch('Raised and folded market canvas',pyramid,sites.length);
  const rounds=batch('Market people, produce and trolley wheels',new THREE.IcosahedronGeometry(.5,0),1200);
  const fabric=new THREE.MeshStandardMaterial({roughness:.96,vertexColors:true,side:THREE.DoubleSide});
  const pitches=sites.filter(s=>s.section==='front').length;
  const flies=batch('Front market canvas and folding frame',marketFly(),pitches,fabric);
  const drapes=batch('Front market counter cloth',marketDrape(),pitches,fabric);
  rounds.geometry.computeBoundingBox();
  const radius=rounds.geometry.boundingBox!.max.y,wheelRadius=.019*radius;
  const batches=[boxes,roofs,rounds,flies,drapes],dummy=new THREE.Object3D(),colors=new Map<string,THREE.Color>();
  let lastSample=NaN,lastState='',revision=0;
  let activity={front:0,rear:0,artist:0};
  let poseExchange:((seconds:number)=>void)|undefined,lastSeconds=0;
  function update(epoch:number,still=false,seconds=0){
    // Civil time controls attendance. Actor time also runs with a fixed
    // daylight selection and stops on pause or reduced motion.
    function animate(){
      if(poseExchange&&!still&&seconds!==lastSeconds){
        poseExchange(seconds);lastSeconds=seconds;revision++;
      }
      return revision;
    }
    // Quiet scenes hold a tableau; periodic time checks still catch trading
    // boundaries. Stable schedules reuse the same instance buffers.
    const quantum=still?300000:1000,sample=Math.floor(epoch/quantum)*quantum;
    if(sample===lastSample)return animate();
    lastSample=sample;
    const schedule=ferryMarketSchedule(new Date(sample));
    const key=[schedule.front,schedule.rear,schedule.artist].join(',');
    if(key===lastState)return animate();
    lastState=key;activity=schedule;revision++;
    poseExchange=undefined;
    if(schedule.front<1)lastSeconds=0;
    else if(!still)lastSeconds=seconds;
    for(const mesh of batches)mesh.count=0;
    for(const [i,site] of sites.entries()){
      const artist=site.section==='artist',printCounter=site.art==='prints';
      const phase=clamp((schedule[site.section]-(i%5)*.018)/(1-(i%5)*.018));
      if(phase<=0)continue;
      function shape(mesh:THREE.InstancedMesh,x:number,y:number,z:number,w:number,h:number,d:number,color:string,rz=0,rx=0,ry=0){
        dummy.position.set(site.x+(site.turn?z:x),site.floor+y,site.z+(site.turn?-x:z));
        dummy.scale.set(w,h,d);dummy.rotation.set(rx,site.turn?Math.PI/2:ry,rz,'YXZ');
        dummy.updateMatrix();mesh.setMatrixAt(mesh.count,dummy.matrix);
        let tint=colors.get(color);if(!tint)colors.set(color,tint=new THREE.Color(color));
        mesh.setColorAt(mesh.count++,tint);
      }
      const front=site.section==='front';
      function rise(x:number,z:number){
        return front?frontFloor(site.x+x,site.z+z)-site.floor:0;
      }
      // Seat a flat shoe or post on the high corner of its footprint.
      function contact(x:number,z:number,halfWidth:number,halfDepth:number,roll=0){
        if(!front)return 0;
        const left=Math.max(rise(x-halfWidth,z-halfDepth),rise(x-halfWidth,z+halfDepth));
        const right=Math.max(rise(x+halfWidth,z-halfDepth),rise(x+halfWidth,z+halfDepth));
        return Math.max(left+halfWidth*roll,right-halfWidth*roll);
      }
      function support(x:number,z:number,top:number){
        const bottom=contact(x,z,.0015,.0015);
        shape(boxes,x,(top+bottom)/2,z,.003,top-bottom,.003,steel);
      }
      const steel='#68726b',wood='#a18260';
      const fruitStand=front&&site.stall==='produce';
      const whiteTent=fruitStand||(front&&site.stall==='flowers');
      // Park clear of the scissor frame while its right posts spread.
      // The cart still follows the same paving line and departure clock.
      const arrival=range(phase,0,.24);
      const loadingX=.28*(1-arrival)+.09;
      const cartX=front?loadingX+.09*arrival:loadingX;
      // Roll the four northern carts beside their counter on the sidewalk.
      // The previous loading line climbs the café approach behind the canopies.
      const byCafe=front&&site.x>3.34,cartZ=byCafe ? .024 : front ? .096 : .12;
      // Keep the dolly and its cargo level, with all wheel crowns entering the
      // underside. Use the emitted wheel silhouette at its ground contact.
      const wheelBase=front&&phase<.88?[-.025,.025].flatMap(dx=>
        [-.021,.021].map(dz=>Math.max(rise(cartX+dx-.00447,cartZ+dz),rise(cartX+dx+.00447,cartZ+dz)))):undefined;
      const cartRise=artist?0:(wheelBase?Math.min(...wheelBase):0)+2*wheelRadius-.0175;
      const cartDeck=.0265+cartRise;
      const cargoBase=cartDeck+(phase<=.22?.010:0)+(phase<=.18?.011:0);
      if(phase<.88){
        shape(boxes,cartX+(site.section==='front'?.016:0),.022+cartRise,cartZ,site.section==='front'?.112:.071,.009,.058,steel);
        // Keep the handle on the outside edge. Each folded layer must
        // carry both rows of pails and leave room for the cloth alongside.
        const rear=site.section==='rear';
        const handle=front ? .070 : artist ? .031 : .0345;
        shape(boxes,cartX+handle,(rear ? .0405 : .043)+cartRise,cartZ,rear ? .002 : .004,rear ? .039 : .044,.044,steel);
        if(phase<=.22)shape(boxes,cartX,cartDeck+.005,cartZ,front ? .071 : rear ? .0665 : .083,.010,artist ? .035 : .055,wood);
        if(phase<=.18)shape(boxes,cartX,cartDeck+.0155,cartZ,front ? .070 : rear ? .0665 : .093,.011,artist ? .018 : .054,'#d7d6c5');
        let wheelIndex=0;
        for(const wheel of [-.025,.025])for(const axle of [-.021,.021]){
          const y=artist ? .010 : (wheelBase?wheelBase[wheelIndex++]:0)+wheelRadius;
          shape(rounds,cartX+wheel,y,cartZ+axle,.017,.019,.009,'#424945');
        }
      }
      // Keep the front approach independent of the load.
      const workerX=loadingX+.066-.13*range(phase,.42,.82);
      // Leave the waiting packer's cuffs clear of the second row of pails.
      const stepBack=whiteTent ? .010*(1-range(phase,.44,.65)) : 0;
      const loadingZ=byCafe ? .120 : cartZ+.046+stepBack;
      // A loaded rear trolley stays full until the table is level. Pass
      // its handle before crossing the post line, then return to the stall.
      const workerZ=front?THREE.MathUtils.lerp(loadingZ,.070,range(phase,.88,1)):
        artist?cartZ-.05*range(phase,.4,.88):
        cartZ-.075*range(phase,.30,.44)+.025*range(phase,.70,.82);
      function person(x:number,z:number,coat:string,reach=0){
        const ground=rise(x,z);
        for(const side of [-1,1]){
          const hip=ground+.042;
          // The splayed lower leg shifts its sole toward the outside.
          const soleX=x+side*(.007+.021*legSin);
          const foot=front?contact(soleX,z,.004*legCos,.0055,side*legSin)-.021*(1-legCos):0;
          shape(boxes,x+side*.007,(hip+foot)/2,z,.008,hip-foot,.011,'#465453',side*.04);
        }
        shape(rounds,x,ground+.059,z,.035,.050,.025,coat);
        shape(rounds,x,ground+.092,z,.022,.025,.022,'#b89175');
        for(const side of [-1,1]){
          if(reach&&side===reach){
            shape(boxes,x+side*.015,ground+.067,z+reach*.006,.009,.023,.010,coat,0,-reach*.52);
            shape(boxes,x+side*.015,ground+.060,z+reach*.020,.008,.022,.009,coat,0,reach*1.43);
            shape(rounds,x+side*.015,ground+.061,z+reach*.033,.010,.009,.013,'#b89175');
          }else shape(boxes,x+side*.016,ground+.058,z-.003,.008,.034,.009,coat,side*.18);
        }
      }
      // Only the existing stationary pair at the middle-entrance produce
      // pitch steps in. During packing they retrace the approach to the cart.
      const goods=whiteTent?marketGoods({boxes,rounds,shape},i):null;
      const exchange=fruitStand&&site.x===exchangePitch&&phase>=.88;
      const staffed=whiteTent&&!exchange&&phase>=.88;
      const counterShift=printCounter ? .05 : 0;
      if(printCounter&&phase>.87){
        person(.030,-.003+counterShift,'#536c70',-1);
        person(0,-.104+counterShift,'#a96550',1);
      }else if(staffed)marketFigure({boxes,rounds,shape,rise},i,workerX,workerZ,fruitStand?'produce':'flowers',loadingZ);
      else if(whiteTent&&!exchange)marketPacker({boxes,rounds,shape,rise},i,workerX,workerZ,cartX,cartZ,coats[i%4]);
      else if(!exchange)person(workerX,workerZ,coats[i%4]);
      const lift=range(phase,.23,.58),spread=range(phase,.33,.62);
      const frame=.035+.095*lift;
      const openSpan=artist?(printCounter ? .18 : .156):.19;
      const span=.021+(openSpan-.021)*spread;
      // Long farmers' tables fit beneath a rectangular fly. Keep the front-to-back
      // dimension and all four feet within the original strip of sidewalk.
      const depth=printCounter?span*.77:span;
      const width=site.stall==='produce'||site.stall==='flowers'?span*(site.section==='front'?1.45:1.18):span;
      // Most bayside canopies are pale. The Port's overhead photograph also
      // shows isolated burgundy, blue and ochre flies in the rear rows.
      const rearCloth=site.section==='rear'?['#a95760','#66839a','#c0a05f'][i%11]:undefined;
      const cloth=artist?'#f6f4e8':site.stall==='info'?'#408456':site.stall==='tasting'?'#da7731':rearCloth??canvas[i%canvas.length];
      if(phase>.18&&site.shade==='umbrella'){
        // A small square parasol on a weighted foot leaves the browsing side open.
        shape(boxes,-.034,.004,.022,.032,.008,.032,steel);
        shape(boxes,-.034,frame/2,.022,.003,frame,.003,steel);
        shape(roofs,-.034,frame+.016,.022,span*.78,.032,span*.78,'#ded9cb');
      }else if(phase>.18&&site.shade!=='open'){
        for(const dx of [-1,1])for(const dz of [-1,1]){
          const x=dx*width*.47,z=dz*depth*.47;
          support(x,z,frame);
          if(whiteTent&&phase>=.88){
            const foot=contact(x,z,.005,.004);
            shape(boxes,x,foot+.0008,z,.010,.0016,.008,'#767e76');
            shape(boxes,x,foot+.006,z,.0055,.010,.0055,'#abaea3');
            shape(boxes,x,frame-.064,z,.0044,.004,.0044,'#92978d');
          }
        }
        const height=.022+(artist ? .012 : .032)*spread;
        shape(whiteTent?flies:roofs,0,frame+height/2,0,width,height,depth,cloth);
        if(!whiteTent){
          for(const dz of [-1,1])shape(boxes,0,frame-.007,dz*depth*.49,width,.014,.002,cloth);
          for(const dx of [-1,1])shape(boxes,dx*width*.49,frame-.007,0,.002,.014,depth,cloth);
        }
      }
      const unfold=range(phase,.36,.65),tableY=.025+.027*unfold;
      if(phase>.22){
        const tableX=.05*(1-unfold),topWidth=site.stall?width*.87:.128;
        shape(boxes,tableX,tableY,-.031+counterShift,topWidth,.007,.047,wood,(1-unfold)*.29);
        for(const side of [-1,1])for(const dz of [-.016,.016]){
          const x=tableX+side*topWidth*.375,z=-.031+dz+counterShift;
          const top=front?tableY+side*topWidth*.375*Math.tan((1-unfold)*.29):tableY;
          support(x,z,top);
        }
      }
      // Subtracting minutes at opposite ends of the day can round a
      // threshold either way. Match the same civil second on both runs.
      const placed=(step:number)=>phase+1e-10>=.65+step;
      const displayed=placed(0);
      if(site.section==='front'&&displayed){
        const cover=site.stall==='info'||site.stall==='tasting'?cloth:tablecloth[i%4];
        const tableWidth=width*.87;
        if(whiteTent){
          shape(drapes,0,tableY+.0055,-.031,tableWidth,.048,.056,cover);
        }else{
          shape(boxes,0,tableY+.0045,-.031,tableWidth,.002,.056,cover);
          shape(boxes,0,tableY-.018,-.058,tableWidth,.041,.002,cover);
          for(const x of [-1,1])shape(boxes,x*tableWidth*.49,tableY-.018,-.031,.002,.041,.056,cover);
        }
        // Laminated seller cards hang on the posts. The program desks set out
        // market maps and recipes. No lettering or photo textures are needed.
        if(goods)goods.card(-width*.47,-span*.475,fruitStand);
        else{
          shape(boxes,-width*.47,.091,-span*.475,.025,.032,.002,'#e7d7ad');
          shape(boxes,-width*.47,.102,-span*.485,.022,.006,.001,'#5e7258');
        }
      }
      if(site.section==='front'&&!displayed){
        const cover=site.stall==='info'||site.stall==='tasting'?cloth:tablecloth[i%4];
        // Fold the cloth and lay the seller card flat beside the cargo.
        shape(boxes,cartX+.052,cartDeck+.002,cartZ,.031,.004,.041,cover);
        shape(boxes,cartX+.052,cartDeck+.0045,cartZ,.025,.001,.032,'#e7d7ad');
      }
      if(printCounter&&phase>.57){
        // Original city drawings are sold as prints as well as on shirts. A
        // shallow half-back keeps the shaded hanging work visible from the aisle.
        shape(boxes,0,frame-.036,.070,.174,.071,.003,'#e1d4b7');
        shape(boxes,0,tableY-.0225,-.055+counterShift,.128,.038,.003,'#56706e');
        for(const [j,x] of [-.054,0,.054].entries()){
          shape(boxes,x,.096,.067,.048,.051,.003,'#755b45');
          shape(boxes,x,.096,.064,.043,.047,.002,'#efe3c7');
          shape(boxes,x,.097,.062,.036,.032,.001,['#889aa4','#71938e','#bb8a70'][j]);
          shape(boxes,x,.091,.061,.031,.006,.001,'#4d6768');
        }
        // A box of sleeved prints sits beside the proof held over the counter.
        shape(boxes,-.039,.063,-.030+counterShift,.041,.016,.036,wood);
        for(let j=0;j<4;j++)shape(boxes,-.039,.072,-.044+j*.007+counterShift,.036,.026,.002,'#e6d8bd',0,-.13);
        if(phase>.87){
          shape(boxes,.015,.066,-.050+counterShift,.028,.002,.042,'#f1dfbf',0,.17);
          shape(boxes,.015,.0674,-.050+counterShift,.023,.001,.028,'#5c8681',0,.17);
        }
      }else if(site.art==='miniatures'&&displayed){
        // Commons 52432879, Kleinlercher, August 2016: decorated vehicles on a dark
        // countercloth, with an exhibition certificate facing the customer.
        shape(boxes,0,tableY+.0045,-.031,.128,.002,.048,'#48464a');
        shape(boxes,0,tableY-.011,-.054,.128,.032,.002,'#48464a');
        shape(boxes,0,tableY-.013,-.056,.018,.013,.001,'#e4dcc4');
        for(const [j,x] of [-.044,-.015,.015,.044].entries()){
          const color=['#a55d46','#9c793f','#497771','#b17550'][j];
          shape(boxes,x,tableY+.009,-.034,.013,.007,.008,color);
          shape(boxes,x,tableY+.014,-.034,.011,.003,.007,'#515c59');
          shape(boxes,x,tableY+.0165,-.034,.014,.002,.009,color);
        }
      }else if(site.art==='frames'&&phase>.57){
        for(let k=0;k<4;k++){
          const x=(k-1.5)*.029;
          shape(boxes,x,.082,-.036,.025,.047,.003,wood,-.04);
          shape(boxes,x,.082,-.039,.021,.042,.002,'#e8dec4');
          shape(boxes,x,.084,-.041,.017,.025,.001,['#6a8d90','#c69469','#878562','#586e81'][k]);
          shape(boxes,x,.079,-.042,.016,.006,.001,'#475c5e');
        }
      }else if(site.art==='jewelry'&&phase>.57){
        for(let k=0;k<3;k++){
          const x=(k-1)*.039;shape(boxes,x,.059,-.03,.035,.004,.029,'#595b58');
          shape(rounds,x,.078,-.018,.023,.033,.012,'#474848');
          for(const side of [-1,1])shape(boxes,x+side*.004,.081,-.024,.0017,.014,.0015,'#d0ae71',-side*.34);
          shape(rounds,x,.074,-.025,.005,.006,.003,'#c4a275');
        }
      }else if(site.art==='shirts'&&phase>.57){
        // The plaza sells original silk-screened city apparel as well as prints
        // and jewelry. Display the shirt fronts on the back rail.
        // https://www.cityartapparel.com/about
        const rack=.056+.068*range(phase,.57,.81);
        function upright(x:number,z:number){
          // The rack faces Market. Its local X points toward decreasing world Z.
          const bottom=artistRackGround(site.z-x-.0015)-site.floor;
          shape(boxes,x,(rack+bottom)/2,z,.003,rack-bottom,.003,steel);
        }
        for(const x of [-.067,.067])upright(x,.069);
        shape(boxes,0,rack,.069,.137,.003,.003,steel);
        for(const [x,color] of [[-.040,'#d4b584'],[0,'#7e9fa0'],[.040,'#ece2c9']] as const){
          shape(boxes,x,rack-.026,.066,.026,.039,.004,color);
          shape(boxes,x,rack-.015,.066,.038,.013,.004,color);
          shape(boxes,x,rack-.023,.062,.016,.008,.001,'#465d63');
        }
        for(const z of [-.04,.04])upright(-.078,z);
        shape(boxes,-.078,rack,0,.003,.003,.084,steel);
        for(let k=0;k<5;k++){
          const z=(k-2)*.014,cloth=['#ddd1ac','#797d95','#b56957','#7d9c99','#efe1c8'][k];
          shape(boxes,-.078,rack-.009,z,.022,.004,.002,steel);
          shape(boxes,-.078,rack-.028,z,.026,.037,.005,cloth);
          shape(boxes,-.078,rack-.016,z,.040,.012,.005,cloth);
        }
        for(const dx of [-.036,.007,.048]){
          shape(boxes,dx,.076,-.036,.032,.045,.003,wood);
          shape(boxes,dx,.076,-.038,.027,.039,.001,'#e9e0c6');
          shape(boxes,dx,.075,-.039,.018,.019,.001,coats[Math.round((dx+.04)*60)%4]);
        }
      }else if(site.stall==='flowers'){
        for(const [k,tableX] of [-.080,-.028,.028,.080].entries()){
          // The civil clock can hold any frame for minutes. Show one
          // completed placement per step after the table is level.
          const settled=placed(k*.06);
          const x=settled?tableX:cartX+(k%2-.5)*.034;
          const z=settled ? -.031 : cartZ+(Math.floor(k/2)-.5)*(goods ? .0302 : .028);
          const y=settled ? .067 : cargoBase+.0115;
          if(goods){
            goods.bouquet(x,y,z,k,settled);
            continue;
          }
          shape(boxes,x,y,z,.032,.023,.028,'#7f8881');
          for(let j=0;j<3;j++){
            const dx=(j-1)*.010,top=.099+((j+k)%3)*.006;
            shape(boxes,x+dx/2,y-.067+(.076+top)/2,z,.003,top-.076,.003,'#58774f',-.25*(j-1));
            shape(rounds,x+dx,y-.067+top,z+(j%2)*.004,.019,.016,.018,flowers[(k+j)%4]);
          }
        }
      }else if((site.stall==='info'||site.stall==='tasting')&&!displayed){
        // The program board, paper maps and bowl travel on the same cart.
        shape(boxes,cartX,cargoBase+.003,cartZ,.070,.006,.057,'#e9dcbc');
        shape(boxes,cartX-.016,cargoBase+.009,cartZ,.030,.006,.022,'#efe5c8');
        if(site.stall==='tasting')shape(rounds,cartX+.019,cargoBase+.006+.015*radius,cartZ,.041,.015,.034,'#d0b286');
      }else if(site.stall==='info'||site.stall==='tasting'){
        for(const x of [-.046,-.007,.034]){
          shape(boxes,x,.059,-.037,.030,.003,.022,'#efe5c8');
          shape(boxes,x,.061,-.035,.021,.001,.010,'#8d9a78');
        }
        // A board behind the counter and a sampling bowl are visible across
        // the plaza, without occupying the public aisle in front of the table.
        const boardFoot=contact(-.042,.041,.003,.002),boardTop=.1315;
        shape(boxes,-.042,(boardTop+boardFoot)/2,.041,.006,boardTop-boardFoot,.004,wood);
        shape(boxes,-.042,.094,.038,.079,.057,.003,'#e9dcbc');
        shape(boxes,-.042,.110,.035,.074,.009,.002,cloth);
        if(site.stall==='tasting'){
          shape(rounds,.054,.065,-.013,.041,.015,.034,'#d0b286');
          for(const dx of [-.011,0,.011])shape(rounds,.054+dx,.073,-.013,.012,.010,.012,'#bf754e');
        }
      }else if(!artist){
        for(let k=0;k<3;k++){
          // Unload top first. Reverse these same supported placements
          // at closing. No intermediate sample floats between two seats.
          const settled=placed(k*.085);
          const x=settled?(k-1)*(site.stall ? .071 : .040):cartX;
          const z=settled ? -.030 : cartZ;
          const pitch=fruitStand ? .024 : site.stall ? .027 : .023;
          const y=settled?tableY+.011:cargoBase+.0065+(2-k)*pitch;
          if(exchange&&k===1){
            // Seat the fruit on the back row of the settled center bin.
            // Both icosahedra have a horizontal ridge at their Y extremum.
            const rest=new THREE.Vector3(x,y+.012+(.016+.014)*rounds.geometry.boundingBox!.max.y,z+.006);
            const approach=phase<1?{progress:range(phase,.88,.98),sellerX:workerX,sellerZ:loadingZ}:undefined;
            const pose=addMarketExchange(boxes,rounds,{x:site.x,y:site.floor,z:site.z},rest,lastSeconds,approach);
            if(phase===1)poseExchange=pose;
          }
          if(goods){
            goods.caseOfFruit(x,y,z,k,settled);
            continue;
          }
          const binWidth=site.stall ? .064 : .037,binDepth=site.stall ? .044 : .034;
          // Rear counters have no cloth. Extend the existing tray down
          // to bare wood, keeping its fruit at the original display height.
          const bottom=settled?tableY+.0035:y-.0065;
          const seat=site.stall?y+.0065:y+.012-.009*radius;
          shape(boxes,x,(bottom+seat)/2,z,binWidth,seat-bottom,binDepth,wood);
          if(site.stall||!settled){
            const rim=settled?y+.0165:bottom+pitch;
            const rail=site.stall ? .003 : .002;
            for(const side of [-1,1])shape(boxes,x+side*binWidth*.47,(seat+rim)/2,z,rail,rim-seat,binDepth,'#b99970');
          }
          if(site.stall)shape(boxes,x,y+.0095,z-binDepth/2,binWidth,.006,.003,'#bd9a6a');
          const distant=site.section==='rear';
          for(let j=0;j<(distant?3:6);j++)
            shape(rounds,x+(j%3-1)*binWidth*.27,y+.012,z+(distant?(j%2-.5)*.007:j<3?-.006:.006),
              binWidth*(distant?.36:.29),site.stall ? .016 : .009,distant?.021:.013,produce[(i+k)%4]);
        }
      }
      if(!exchange&&phase>.87&&i%3===0){
        if(staffed)marketFigure({boxes,rounds,shape,rise},i,-.030,-.115,'shopper');
        else person(-.030,-.115,coats[(i+2)%4]);
      }
    }
    for(const mesh of batches){
      mesh.visible=mesh.count>0;
      if(mesh.visible){
        mesh.instanceMatrix.clearUpdateRanges();
        mesh.instanceMatrix.addUpdateRange(0,mesh.count*16);
        mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor!.needsUpdate=true;mesh.computeBoundingSphere();
      }
    }
    return revision;
  }
  return {root,update,get activity(){return activity;}};
}
