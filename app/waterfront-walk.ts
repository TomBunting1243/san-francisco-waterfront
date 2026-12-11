import type {PerspectiveCamera} from 'three';
import survey from '../public/data/embarcadero-walk.json' with {type:'json'};

export type WalkPoint={x:number;y:number;z:number};
export const walkingEyeHeight=1.65*.06;
const speed=1.55*.06;
const step=survey.step;
const tileSize=1;
export const walkEntryYaw=-Math.PI/2;

// The mask selects the connected public walking area. Height comes from the
// actual rendered floor triangles, including both levels at a curb or step.
export async function readWalkGround(){
  const compressed=Uint8Array.from(atob(survey.data),char=>char.charCodeAt(0));
  const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate'));
  return unpackWalkAtlas(await new Response(stream).arrayBuffer()).ground;
}

// Offline checks can inspect the same public spans and replay an isolated
// face stream without modifying the bundled survey or the movement controller.
export function unpackWalkAtlas(bytes:ArrayBuffer){
  const view=new DataView(bytes);
  const rows=new Uint32Array(survey.count+1);
  let cursor=0;
  for(let i=0;i<survey.count;i++){
    rows[i]=cursor+2;
    cursor+=2+8*view.getUint16(cursor,true);
  }
  rows[survey.count]=cursor+2;
  if(cursor!==survey.faceOffset||(bytes.byteLength-cursor)%36)throw Error('Incomplete walking survey');
  const faces=new Float32Array((bytes.byteLength-cursor)/4);
  for(let i=0;i<faces.length;i++)faces[i]=view.getFloat32(cursor+i*4,true);
  const tiles=new Map<number,number[]>();
  const tileKey=(x:number,z:number)=>x*512+z;
  for(let i=0;i<faces.length;i+=9){
    const x0=Math.min(faces[i],faces[i+3],faces[i+6]),x1=Math.max(faces[i],faces[i+3],faces[i+6]);
    const z0=Math.min(faces[i+2],faces[i+5],faces[i+8]),z1=Math.max(faces[i+2],faces[i+5],faces[i+8]);
    for(let x=Math.floor(Math.max(survey.first,x0)/tileSize);x<=Math.floor(Math.min(survey.last,x1)/tileSize);x++){
      for(let z=Math.floor(Math.max(-55,z0)/tileSize);z<=Math.floor(Math.min(9,z1)/tileSize);z++){
        const key=tileKey(x,z),bucket=tiles.get(key);
        if(bucket)bucket.push(i);else tiles.set(key,[i]);
      }
    }
  }
  function envelope(x:number,z:number){
    const row=Math.floor((x-survey.first)/step),station=Math.floor(z/step);
    if(row<0||row>=survey.count)return;
    const end=rows[row+1]-2;
    let at=rows[row];
    // Each span has one altitude envelope. Binary-search its starting Z.
    let lo=0,hi=(end-at)/8;
    while(lo<hi){
      const mid=(lo+hi)>>>1;
      if(view.getInt16(at+8*mid,true)<=station)lo=mid+1;else hi=mid;
    }
    let min:number,max:number;
    at+=8*(lo-1);
    if(lo && station<view.getInt16(at,true)+view.getUint16(at+2,true)){
      min=view.getInt16(at+4,true)*.0001-.004;
      max=view.getInt16(at+6,true)*.0001+.004;
    }else if(x>=63.64 && x<=63.66 && z>=-1.10 && z<=-1.09){
      // Greenwich apron. The wall clips the far corners of the full cell.
      min=.053;max=.055;
    }else if(x>=67.42 && x<=67.437 && z>=-1.02 && z<=-.98){
      // The surveyed public apron ends inside the two masked cells.
      min=.059;max=.064;
    }else return;
    return {min,max};
  }
  function contact(x:number,z:number,allowSole:boolean):number|undefined{
    const span=envelope(x,z);
    if(!span)return;
    const {min,max}=span;
    const bucket=tiles.get(tileKey(Math.floor(x/tileSize),Math.floor(z/tileSize)));
    if(!bucket)return;
    function support(px:number,pz:number){
      let top:number|undefined;
      for(const i of bucket!){
        const ax=faces[i],az=faces[i+2],bx=faces[i+3]-ax,bz=faces[i+5]-az,cx=faces[i+6]-ax,cz=faces[i+8]-az;
        const det=bx*cz-bz*cx,u=((px-ax)*cz-(pz-az)*cx)/det,v=(bx*(pz-az)-bz*(px-ax))/det;
        if(u< -1e-7||v< -1e-7||u+v>1.0000001)continue;
        const y=faces[i+1]+u*(faces[i+4]-faces[i+1])+v*(faces[i+7]-faces[i+1]);
        if(y>=min&&y<=max&&(top===undefined||top<y))top=y;
      }
      return top;
    }
    const center=support(x,z);
    if(center!==undefined||!allowSole)return center;
    // Where independently tiled slabs leave a fine joint, both sides of
    // a five-centimetre sole patch must contact nearly coplanar pavement.
    for(const [dx,dz] of [[.0015,0],[0,.0015]]){
      const a=support(x-dx,z-dz),b=support(x+dx,z+dz);
      if(a!==undefined&&b!==undefined&&Math.abs(a-b)<.001)return Math.max(a,b);
    }
  }
  const ground=(x:number,z:number)=>contact(x,z,true);
  const direct=(x:number,z:number)=>contact(x,z,false);
  return {ground,direct,envelope,faces};
}

export type WalkGround=Awaited<ReturnType<typeof readWalkGround>>;

export function startWalk(ground:WalkGround):WalkPoint{
  // The saved public route passes down the aisle between the tree wells
  // and the market. Starting level with the first trunk blocks forward travel.
  const x=-5.99,z=-1.997,y=ground(x,z);
  if(y===undefined)throw Error('The Ferry Building walk entrance is unavailable');
  return {x,y,z};
}

export function positionWalkCamera(camera:PerspectiveCamera,foot:WalkPoint,yaw:number,pitch:number,zoom:number){
  camera.position.set(foot.x,foot.y+walkingEyeHeight,foot.z);
  camera.rotation.set(pitch,yaw,0,'YXZ');
  return zoom*camera.getFilmHeight()/(2*Math.tan(68*Math.PI/360));
}

export function moveWalk(ground:WalkGround,from:WalkPoint,yaw:number,forward:number,strafe:number,seconds:number):WalkPoint{
  const length=Math.hypot(forward,strafe);
  if(!length)return from;
  const distance=Math.min(.12,Math.max(0,seconds))*speed/Math.max(1,length);
  const dx=(strafe*Math.cos(yaw)-forward*Math.sin(yaw))*distance;
  const dz=(-strafe*Math.sin(yaw)-forward*Math.cos(yaw))*distance;
  // Check the intervening orthogonal cell at a diagonal corner. Body clearance
  // and the time-step limit keep a single input from tunnelling across a hole.
  const tryStep=(x:number,z:number)=>{
    const y=ground(x,z);
    if(y!==undefined&&Math.abs(y-from.y)<=.021)return {x,y,z};
  };
  const alongX=tryStep(from.x+dx,from.z),alongZ=tryStep(from.x,from.z+dz);
  if(alongX||alongZ){
    const next=tryStep(from.x+dx,from.z+dz);
    if(next)return next;
  }
  return (Math.abs(dx)>=Math.abs(dz)?alongX??alongZ:alongZ??alongX)??from;
}
