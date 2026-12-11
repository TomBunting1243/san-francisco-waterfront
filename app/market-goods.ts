import type {InstancedMesh} from 'three';

// Suiren2022, May 2022. A tomato on a sidewalk board, a woven basket at
// the end of a table and a clipped card at the information tent.
// https://commons.wikimedia.org/wiki/File:Farmers_Market_at_the_Ferry_Building_20220528_-_3.jpg
// https://commons.wikimedia.org/wiki/File:Farmers_Market_at_the_Ferry_Building_20220528_-_1.jpg
// https://commons.wikimedia.org/wiki/File:Farmers_Market_at_the_Ferry_Building_20220528_-_4.jpg
// Foodwise's bundled roots, dark flower buckets and Bluma bouquets inform
// the contents. The motifs, colors, sizes and pitch choices are illustrative.
// https://foodwise.org/programs/seasonal-spotlight/
// https://foodwise.org/articles/in-bluma-growing-organic-flowers-at-sunol-agpark/
type Brush={
  boxes:InstancedMesh;rounds:InstancedMesh;
  shape:(mesh:InstancedMesh,x:number,y:number,z:number,w:number,h:number,d:number,
    color:string,roll?:number,pitch?:number,yaw?:number)=>void;
};
export const flowers=['#c46678','#dbb350','#b15c48','#a684ac'];
export const produce=['#af5240','#738852','#cd9c53','#9e6658'];
const washes=['#c86846','#8b995e','#d89942','#944855'];
// Only four of the ten counters trade one outside case for a basket.
const basketBin=new Map([[4,2],[6,2],[10,2],[43,0]]);
const reeds=[[-.021,-.020],[.021,-.020],[.031,-.010],[.031,.010],
  [.021,.020],[-.021,.020],[-.031,.010],[-.031,-.010]];

// Local coordinates in the existing front pitch. One placement per stage keeps each
// container, its contents and its stems together on the counter or trolley.
export function marketGoods({boxes,rounds,shape}:Brush,index:number){
  const radius=rounds.geometry.boundingBox!.max.y;
  const shoulder=Math.sqrt(.5**2-radius**2);
  const slope=.75*(radius-shoulder)/radius;
  function leaf(x:number,y:number,z:number,dx:number,dy:number,dz:number,w:number,color:string){
    // The two extreme ridges of an icosahedron lie short of its unit box.
    // Overlap the stem a little at the base of each blade.
    shape(rounds,x+dx*.45,y+dy*.45,z+dz*.45,w,Math.hypot(dx,dy,dz)/radius*.55,.0034,color,
      -Math.atan2(dx,Math.hypot(dy,dz)),Math.atan2(dz,dy));
  }

  function card(x:number,z:number,fruit:boolean){
    const tomato=fruit&&index%2===0;
    const face=z-.0011;
    // Hang the shorter tomato card lower on its post so the leafy tops
    // read above it from the west. No invented vendor or price.
    shape(boxes,x,tomato ? .094 : .106,z,.005,.006,.006,'#837660');
    if(tomato){
      shape(boxes,x,.083,z,.022,.024,.002,'#ece1c4');
      shape(rounds,x-.0027,.081,face,.013,.0126,.0008,'#b84932',.09);
      shape(rounds,x+.0027,.081,face-.00008,.013,.0124,.0008,'#c55436',-.09);
      for(const side of [-1,1])
        shape(rounds,x+side*.0025,.086,face-.00021,.010,.0027,.0008,'#536c40',side*.18);
      shape(boxes,x-.0004,.0874,face,.001,.0045,.0006,'#52613c',.22);
    }else{
      shape(boxes,x,.091,z,.025,.032,.002,fruit?'#40584e':'#ece1c4');
      const ink=fruit?'#e2d7ad':'#687644';
      shape(boxes,x,.100,face,.018,.002,.0006,ink);
      shape(boxes,x-.003,.084,face,.011,.0012,.0006,ink,-.38);
      shape(rounds,x-.004,.090,face,.007,.014,.0008,ink,.63);
      shape(rounds,x+.004,.091,face,.008,.018,.0008,fruit?'#b3bb80':'#aa565c',-.54);
    }
  }

  function basket(x:number,y:number,z:number,base:number,seat:number,lip:number){
    // A recessed bed and eight angled sides. The top cane projects past
    // the darker walls. Three short bindings turn over the front edge.
    shape(boxes,x,(base+seat)/2,z,.049,seat-base,.030,'#956a42');
    shape(boxes,x,(base+seat)/2,z,.037,seat-base-.00015,.037,'#97734c');
    shape(boxes,x,(base+seat)/2,z,.057,seat-base-.0003,.020,'#966e43');
    for(const [j,[u,v]] of reeds.entries()){
      const [a,b]=reeds[(j+1)%reeds.length],turn=-Math.atan2(b-v,a-u);
      const w=Math.hypot(a-u,b-v),dx=(u+a)/2,dz=(v+b)/2;
      shape(boxes,x+dx*.95,(base+lip)/2,z+dz*.95,w*.95+.001,lip-base,.0036,
        j%2?'#ab7946':'#b38550',0,0,turn);
      shape(boxes,x+dx,lip,z+dz,w+.0015,.003,.0035,j%2?'#c99c60':'#d6ad74',0,0,turn);
    }
    shape(boxes,x,y+.0002,z-.0204,.042,.002,.0016,'#c9985e');
    for(const u of [-.018,0,.018])
      shape(boxes,x+u,(base+lip)/2+.00075,z-.021,.0023,lip-base+.0012,.0026,'#956941',-.12);
  }

  function caseOfFruit(x:number,y:number,z:number,k:number,settled:boolean){
    const tone=(index+k)%4;
    const woven=basketBin.get(index)===k;
    // Pack the bed below the stacking rails. At the counter the liner
    // rises to the original middle fruit that supports the handoff.
    const seat=y+.012-.016*radius-(settled?0:.005);
    const base=y-.0065+(settled ? .001 : 0);
    const rim=y+.0175-(settled ? .005 : 0);
    if(woven){
      basket(x,y,z,base,seat,rim-.0015);
    }else{
      shape(boxes,x,(base+seat)/2,z,.064,seat-base,.044,'#a18260');
      for(const side of [-1,1]){
        shape(boxes,x+side*.0305,(seat+rim)/2,z,.003,rim-seat,.044,'#b99970');
        shape(boxes,x+side*.029,(base+rim)/2,z-.0235,.0038,rim-base,.002,'#c09e71');
      }
      shape(boxes,x,seat+.00245,z-.022,.064,.0049,.003,'#bd9a6a');
      // A narrow shadow below the front slat and the end handhold.
      shape(boxes,x,seat-.0009,z-.0221,.055,.0014,.0005,'#785638');
      if(k!==1)shape(boxes,x+Math.sign(k-1)*.032,y+.002,z,.0006,.0036,.017,'#674b35');
    }
    if(k!==1&&settled){
      const tagX=x+((index+2*k)%5-2)*.005,tagZ=z-(woven ? .0225 : .024);
      shape(boxes,tagX,y+.011,tagZ,.015,.008,.0013,'#ede1bf',0,-.17);
      shape(boxes,tagX,y+.0125,tagZ-.0011,.009,.0012,.0008,'#897e5e',0,-.17);
      shape(boxes,tagX,y+.008,tagZ-.0005,.003,.0045,.0024,'#736e59');
    }
    const side=(index+k*3)%4<2?-1:1;
    for(let j=0;j<6;j++){
      const key=(index*5+k*3+j*7)%11,center=k===1&&j===4;
      const pair=k!==1&&(j===4||j===4+side);
      const dx=(j%3-1)*.017+(center||pair?0:(key%3-1)*.0013);
      const dz=(j<3?-.006:.006)+(center||pair?0:(key%5-2)*.0006);
      const h=center ? .016 : pair ? .014 : .013+(key%5)*.00145;
      const cx=x+dx,cy=seat+h*radius,cz=z+dz;
      const color=center||key%3?produce[tone]:washes[tone];
      // A few pale, purple-shouldered turnips among the darker roots.
      if(tone===3&&k!==1&&(j===0||j===2)){
        shape(rounds,cx,cy,cz,.015,h,.013,'#dfc4a0');
        shape(rounds,cx,cy+.24*h,cz,.0145,.55*h,.0127,'#a35770');
      }else if(pair)shape(rounds,cx,cy,cz,.013,h,h/.75,color,0,0,Math.PI/2);
      else shape(rounds,cx,cy,cz,center ? .01856 : .015+(key%4)*.0014,h,.013,color);
      if(!settled||k===1)continue;
      if(pair&&j===4){
        // Turn the ridges across the row. Equal height/width ratios give
        // matching inclined faces, so the upper piece settles into the V.
        const top=cy+(h+.013)*radius-.0085*slope,tx=x+side*.0085;
        shape(rounds,tx,top,cz,.014,.013,.013/.75,washes[tone],0,0,Math.PI/2);
        if(tone===0){
          for(const s of [-1,1])
            leaf(tx,top+.0046,cz,s*.008,.0025,s*.002,.0048,'#566f3b');
          shape(boxes,tx,top+.007,cz,.0016,.005,.0016,'#58643a',-.24);
        }else{
          // Bunched beet and turnip tops bend out from the crown. Leave
          // the middle aisle of the case clear for the moving fruit.
          const tilt=k===0?1:-1;
          leaf(tx,top+.004,cz,-tilt*.010,.005+.002*tone,-.003,.009,'#859447');
          leaf(tx,top+.004,cz,tilt*.004,tone===2 ? .016 : .011,.002,.010,'#587342');
          leaf(tx,top+.004,cz,tilt*.012,tone===1 ? .004 : .008,-.003,.007,'#738747');
        }
      }else if(j===1-side){
        leaf(cx,cy+h*radius-.001,cz,-side*.009,tone===0 ? .002 : .007,-.003,.007,'#6b803d');
      }
    }
  }

  function bouquet(x:number,y:number,z:number,k:number,settled:boolean){
    // Three crossed planks fill a hexagonal pail. Stagger the tops by
    // a fraction of the rim thickness to avoid coplanar faces.
    const small=(index+k)%3===0,diameter=small ? .021 : .024;
    const mid=y+(settled ? .002 : 0)-(small ? .0015 : 0);
    const half=small ? .010 : .0115;
    for(const j of [-1,0,1]){
      const turn=j*Math.PI/3;
      shape(boxes,x,mid,z,diameter,half*2-Math.abs(j)*.0002,diameter/Math.sqrt(3),
        j===0?'#7f8881':small?'#838775':k%2?'#55645c':'#626f6b',0,0,turn);
      shape(boxes,x,mid+half-.0015+j*.0001,z,diameter+.002,.002,(diameter+.002)/Math.sqrt(3),'#9da39a',0,0,turn);
    }
    shape(rounds,x,mid+half-.0001,z,diameter+.003,.002,diameter+.003,'#394f40');
    for(const j of [-1,0,1]){
      const seed=index+2*k+j+1;
      const dx=j*(.009+.0016*(seed%4)),dz=j===0 ? .004 : -.003+.001*(seed%4);
      const rise=.027+((j+1+k)%3)*.005+.0009*(seed%3);
      const cx=x+dx,cy=mid+rise,cz=z+dz,dy=rise-.008;
      shape(boxes,x+dx/2,mid+.008+dy/2,z+dz/2,.0016,Math.hypot(dx,dy,dz),.0016,
        '#58774f',-Math.atan2(dx,Math.hypot(dy,dz)),Math.atan2(dz,dy));
      if(j!==0){
        const t=.24+.08*(seed%4),stem=mid+.008+dy*t;
        leaf(x+dx*t,stem,z+dz*t,j*.011,.004+.002*(seed%3),-.004,.0065,'#6c8345');
        if(seed%2===0)leaf(x+dx*t,stem,z+dz*t,-j*.006,.011,-.005,.005,'#819248');
      }
      const roll=(seed%5-2)*.23,turn=j*.42;
      const tint=flowers[(index+k+j+1)%4];
      // Tilt the open heads toward the aisle. Other blooms stay cupped.
      const open=seed%3===1||tint==='#dbb350';
      shape(rounds,cx,cy,cz,open ? .020 : .014,open ? .010 : .016,open ? .005 : .013,tint,roll,.34,turn);
      if(open){
        const edge=['#d98287','#eac157','#d17e5c','#c6a7be'][(index+k+j+1)%4];
        for(const s of [-1,1])
          shape(rounds,cx,cy,cz,.019,.009,.0044,edge,roll+s*Math.PI/3,.34,turn);
        shape(rounds,cx-.0024*Math.sin(turn),cy+.00085,cz-.0024*Math.cos(turn),
          .0058,.0058,.0034,'#68412b',0,.34,turn);
      }
    }
  }
  return {card,caseOfFruit,bouquet};
}
