import * as THREE from 'three';

// Brush coordinates on each piece of cut paper. The origin is its lower
// left corner, and the tip can taper independently of the heel. The scales
// are linear-light multipliers on the person's existing coat and skin ink.
const cell=64,rim=5,span=cell-2*rim,columns=4,rows=2,paper=220;
const tiles={hair:0,profile:1,jacket:2,sleeve:3,bag:4,trouser:5,scarf:6,plain:7};
export type FigureInk=keyof typeof tiles;
type Stroke=[number,number,number,number,number,number,number,number?];
const marks:Record<FigureInk,Stroke[]>={
  hair:[
    [.18,.86,.68,.81,.23,.07,.13],[.10,.60,.34,.58,.07,.13,-.18],
    [.32,.91,.57,.86,.01,.036,.14],[.66,.81,.83,.71,.06,.02,-.28],
    [.48,.56,.26,.37,.02,.11,.10],[.40,.38,.34,.12,.10,.08,-.29],
    [.17,.67,.24,.46,.014,.05,-.21],[.67,.27,.59,.27,.10,.05,-.27],
  ],
  profile:[
    // Brow, upper lid and nose. No white eye or pupil at distance.
    [.36,.85,.88,.97,.08,.05,-.32],[.59,.84,.80,.855,.023,.014,-.55],
    [.65,.78,.815,.78,.028,.012,-.74],[.66,.77,.76,.76,.019,.009,-.34],
    [.82,.84,.92,.71,.044,.029,.16],[.94,.692,.865,.655,.018,.047,-.29],
    [.95,.69,.855,.66,.016,.013,-.44],[.64,.625,.57,.68,.13,.071,-.104,.24],
    [.84,.541,.68,.54,.023,.009,-.46,.21],[.77,.508,.70,.513,.016,.011,.16],
    [.85,.38,.44,.48,.053,.040,-.25],[.28,.43,.12,.11,.11,.045,-.35],
    [.24,.275,.25,.075,.14,.04,.11],[.44,.70,.31,.52,.04,.07,-.19],
    [.171,.661,.218,.69,.029,.015,-.31,.19],[.24,.43,.34,.32,.09,.16,-.42],
  ],
  jacket:[
    [.14,.83,.18,.14,.19,.09,-.25],[.70,.91,.77,.64,.14,.074,.15],
    [.41,.88,.61,.72,.10,.041,-.31],[.70,.36,.30,.22,.013,.14,-.18],
    [.61,.71,.59,.04,.011,.017,-.23],[.64,.66,.62,.09,.012,.009,.11],
    [.65,.36,.86,.39,.007,.012,-.26],[.69,.35,.82,.36,.015,.017,.12],
    [.26,.28,.09,.05,.03,.015,-.25],[.78,.31,.90,.10,.014,.04,.11],
  ],
  sleeve:[
    [.14,.89,.23,.06,.19,.16,-.30],[.80,.95,.69,.58,.22,.10,.14],
    [.02,.47,.80,.40,.08,.005,-.27],[.31,.39,.66,.38,.034,.008,.16],
    [.22,.15,.79,.13,.016,.008,-.32],[.18,.11,.74,.09,.012,.012,.14],
  ],
  bag:[
    [.10,.91,.71,.88,.07,.04,-.31],[.21,.88,.21,.07,.038,.07,-.26],
    [.32,.69,.37,.07,.09,.048,.14],[.07,.14,.63,.06,.13,.03,-.26],
    [.28,.77,.74,.76,.013,.013,-.18],[.71,.78,.82,.24,.041,.02,-.17],
    [.33,.72,.69,.71,.018,.012,.14],[.81,.84,.88,.15,.035,.09,.13],
  ],
  trouser:[
    [.28,.79,.36,.09,.18,.12,-.22],[.78,.58,.62,.18,.13,.06,.13],
    [.29,.54,.76,.46,.06,.02,-.20],[.19,.14,.68,.11,.027,.008,-.30],
  ],
  scarf:[
    [.08,.83,.73,.66,.045,.10,-.27],[.40,.79,.83,.94,.087,.021,.16],
    [.46,.62,.59,.04,.09,.06,-.35],[.71,.65,.78,.10,.025,.011,.13],
  ],
  plain:[],
};

const width=columns*cell;
function stroke(dye:Float32Array,blush:Float32Array,mark:Stroke){
  const [x0,y0,x1,y1,r0,r1,value,heat=0]=mark;
  const dx=x1-x0,dy=y1-y0,length2=dx*dx+dy*dy;
  const r=Math.max(r0,r1);
  const left=Math.max(0,Math.floor(rim+span*(Math.min(x0,x1)-r)));
  const right=Math.min(cell,Math.ceil(rim+span*(Math.max(x0,x1)+r)));
  const bottom=Math.max(0,Math.floor(rim+span*(Math.min(y0,y1)-r)));
  const top=Math.min(cell,Math.ceil(rim+span*(Math.max(y0,y1)+r)));
  for(let y=bottom;y<top;y++)for(let x=left;x<right;x++){
    const u=(x+.5-rim)/span-x0,v=(y+.5-rim)/span-y0;
    const t=Math.max(0,Math.min(1,(u*dx+v*dy)/length2));
    const a=u-t*dx,b=v-t*dy,brush=r0+(r1-r0)*t;
    const edge=1-(a*a+b*b)/(brush*brush);
    if(edge<=0)continue;
    const s=edge*edge*(3-2*edge);
    dye[y*cell+x]+=value*s;blush[y*cell+x]+=heat*s;
  }
}

function paint(rgba:Uint8ClampedArray,tile:number,dye:Float32Array,blush:Float32Array){
  const ox=(tile%columns)*cell,oy=Math.floor(tile/columns)*cell;
  // Balance the wash so the coarsest mip levels approach plain paper.
  let mean=0;
  for(let y=rim;y<cell-rim;y++)for(let x=rim;x<cell-rim;x++)mean+=dye[y*cell+x];
  mean/=span*span;
  for(let y=0;y<cell;y++)for(let x=0;x<cell;x++){
    const i=y*cell+x,k=((oy+y)*width+ox+x)*4;
    const fade=Math.min(rim,x,cell-1-x,y,cell-1-y)/rim;
    const raw=(dye[i]-mean)*fade*(1+Math.imul(k,0x9e3779b9)*2.79e-11);
    const tone=1+raw,rose=blush[i],cool=Math.min(0,raw)*.11;
    rgba[k]=paper*(tone+cool+rose*.54);
    rgba[k+1]=paper*(tone-rose*.40);
    rgba[k+2]=paper*(tone-cool-rose*.20);rgba[k+3]=255;
  }
}

let sheet:Uint8Array<ArrayBuffer>|undefined;
function pigment(){
  if(sheet)return sheet;
  const rgba=new Uint8ClampedArray(width*cell*rows*4);
  const dye=new Float32Array(cell*cell),blush=new Float32Array(cell*cell);
  for(const name of Object.keys(tiles) as FigureInk[]){
    dye.fill(0);blush.fill(0);
    for(const mark of marks[name])stroke(dye,blush,mark);
    paint(rgba,tiles[name],dye,blush);
  }
  sheet=new Uint8Array(rgba.buffer);
  return sheet;
}

export function figurePigment(){
  const texture=new THREE.DataTexture(pigment(),columns*cell,rows*cell,THREE.RGBAFormat);
  texture.name='Watercolor on cut paper';
  texture.generateMipmaps=true;
  texture.magFilter=THREE.LinearFilter;
  texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.needsUpdate=true;
  return texture;
}

export function registerFigureWash(g:THREE.BufferGeometry,part:FigureInk){
  const {position:p,color:c,uv}=g.attributes;
  const tile=tiles[part],ox=tile%columns,oy=Math.floor(tile/columns);
  g.computeBoundingBox();
  const {min,max}=g.boundingBox!;
  const f=255/paper;
  for(let i=0;i<p.count;i++){
    const u=(p.getX(i)-min.x)/(max.x-min.x),v=(p.getY(i)-min.y)/(max.y-min.y);
    uv.setXY(i,(ox+(rim+u*span)/cell)/columns,(oy+(rim+v*span)/cell)/rows);
    c.setXYZ(i,f*c.getX(i),f*c.getY(i),f*c.getZ(i));
  }
}
