import {Color,ShapeUtils,Vector2} from 'three';

type Location=readonly [number,number];
type Batch={
  vertex(x:number,y:number,z:number,color:Color):void;
  wallVertex(x:number,y:number,z:number,color:Color,bay:number,floor:number):void;
};

// First vertex of the original Treasure Island C2.4 outline in bay-relief.json.
export function isIsleHouse(lon:number,lat:number){
  return lon===-122.372774&&lat===37.819248;
}

const porcelain=new Color('#d5d4c7'),shadow=new Color('#a9b5b5'),pane=new Color('#788e99');
const bronze=new Color('#877f73'),stone=new Color('#bdb5a4'),roof=new Color('#bbbcb1');

// David Baker Architects, Isle House, tower plan and Jeff Durkin's park views.
// https://www.dbarchitect.com/projects/isle-house
// The plan crop is 1000 × 579. Register its Garden Walk edge to the mapped
// north edge. Local U runs toward the ferry, V toward the west waterfront.
export function addIsleHouse(mesh:Batch,outline:readonly Location[],ground:number,project:(lon:number,lat:number)=>[number,number]){
  const parcel=outline.slice(0,-1).map(ll=>new Vector2(...project(...ll)));
  const start=parcel[0],d=parcel[1].clone().sub(start).divideScalar(467-91);
  const plan=(u:number,v:number)=>new Vector2(start.x+d.x*(467-v)-d.y*(u-114),start.y+d.y*(467-v)+d.x*(u-114));
  const tower=[
    plan(485,165),plan(545,116),plan(574,161),plan(584,99),plan(671,108),
    plan(700,196),plan(695,199),plan(724,283),plan(720,287),plan(747,375),
    plan(754,379),plan(791,434),plan(723,453),plan(687,414),plan(680,451),
    plan(613,464),plan(575,464),plan(574,434),plan(559,397),plan(591,380),
    plan(589,356),plan(550,363),plan(531,303),plan(500,231),
  ];
  const level=(m:number)=>ground+.06*m;
  const lobby=level(4.4),terrace=level(16.1),neck=level(19.4),top=level(220*.3048);
  function lid(points:Vector2[],y:number,color:Color,underside=false){
    for(const [a,b,c] of ShapeUtils.triangulateShape(points,[])){
      for(const k of underside?[a,b,c]:[a,c,b])mesh.vertex(points[k].x,y,points[k].y,color);
    }
  }
  // Each vertical strip owns its entire wall area. Only glazing receives
  // surveyRoomGrid coordinates, so ribs, returns and roofs stay dark at night.
  function band(points:Vector2[],bottom:number,high:number,body:Color,floors=0,pitch=3.5){
    if(!ShapeUtils.isClockWise(points))points.reverse();
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length],width=a.distanceTo(b)/.06;
      const count=Math.max(1,Math.round(width/pitch));
      function panel(l:number,r:number,paint:Color,bay?:number,bays=1){
        const left=a.clone().lerp(b,l),right=a.clone().lerp(b,r);
        const emit=(p:Vector2,y:number)=>{
          if(bay===undefined)mesh.vertex(p.x,y,p.y,paint);
          else mesh.wallVertex(p.x,y,p.y,paint,bay+(p===right?bays:0),y===high?floors:0);
        };
        emit(left,bottom);emit(right,bottom);emit(right,high);
        emit(left,bottom);emit(right,high);emit(left,high);
      }
      if(!floors||width<2.4){panel(0,1,body);continue;}
      // Use a continuous window grid for the two low glazed bands.
      if(floors===1){panel(0,1,body,0,count);continue;}
      for(let j=0;j<count;j++){
        const split=(j+.38)/count;
        panel(j/count,split,body);
        panel(split,(j+1)/count,pane,j);
      }
    }
  }
  // Broad low wings, a darker transition story, then sixteen residential
  // levels. Heights within the 220 ft envelope are photographic estimates.
  band(parcel,ground-.09,ground,stone);
  band(parcel,ground,lobby,bronze,1,4.6);
  band(parcel,lobby,terrace,stone,4,4.6);
  lid(parcel,terrace,roof);
  const inset=[
    plan(494,169),plan(542,130),plan(577,175),plan(590,111),plan(661,117),
    plan(773,428),plan(726,440),plan(682,398),plan(671,444),plan(589,449),
    plan(603,351),plan(559,351),
  ];
  band(inset,terrace,neck,shadow,1);
  lid(tower,neck,shadow,true);
  band(tower,neck,top,porcelain,16,3.6);
  lid(tower,top,roof);
  // Low, stepped service enclosure visible above the parapet in the bay view.
  const plant=[plan(579,202),plan(648,177),plan(705,331),plan(622,361),plan(604,302),plan(615,299)];
  band(plant,top,top+.133,shadow);
  lid(plant,top+.133,porcelain);
}
