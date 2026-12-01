import * as THREE from 'three';

// NPS National Register, Coit Memorial Tower, section 7 and lantern-level photo key.
// https://npgallery.nps.gov/NRHP/GetAsset/5b02a09a-bc9f-404c-b635-da88f5a1cd8b#page=42
// https://www.loc.gov/item/2011632122/
// Eight repeated faces. Heights and setbacks within the 64 m mapped envelope
// are photographic fits to the Highsmith exterior (Library of Congress 13928).
export function coitTowerGeometry(footprint: THREE.Vector2[], height: number, northBearing: number) {
  const positions:number[]=[], indices:number[]=[];
  type Point=[number,number,number];
  function point(angle:number,radius:number,y:number):Point {
    return [Math.sin(angle)*radius,y,Math.cos(angle)*radius];
  }
  function quad(a:Point,b:Point,c:Point,d:Point){
    const start=positions.length/3;
    positions.push(...a,...b,...c,...d);
    indices.push(start,start+1,start+2,start,start+2,start+3);
  }
  const section=Math.PI/4;
  for(let bay=0;bay<8;bay++){
    const center=northBearing+bay*section;
    // The belvedere has an inset core behind its walkway. The narrower
    // lantern above it admits a sightline to the sky through the opposite bay.
    const lower=height-1.12, upper=height-.42;
    const halfWidth=.22;
    const offsets=[-section/2,-halfWidth,-halfWidth*.707,0,halfWidth*.707,halfWidth,section/2];
    const arch=[0,0,.707,1,.707,0,0];
    for(let i=0;i<offsets.length-1;i++){
      const a=center+offsets[i], b=center+offsets[i+1];
      const flute=(offset:number)=>.034*Math.cos(offset*Math.PI/section);
      const ra=.409-flute(offsets[i]),rb=.409-flute(offsets[i+1]);
      quad(point(a,.44-flute(offsets[i]),.43),point(b,.44-flute(offsets[i+1]),.43),
        point(b,rb,lower),point(a,ra,lower));
      quad(point(a,ra,lower),point(b,rb,lower),point(b,.409,lower),point(a,.409,lower));
      function band(r:number,base:number,top:number){
        quad(point(a,r,base),point(b,r,base),point(b,r,top),point(a,r,top));
      }
      band(.30,lower,upper);
      function arcade(radius:number,inner:number,base:number,top:number,sill:number,spring:number,rise:number,open:boolean){
        if(i===0||i===offsets.length-2){
          band(radius,base,top);
          if(open)band(inner,top,base);
          return;
        }
        const h1=spring+rise*arch[i],h2=spring+rise*arch[i+1];
        band(radius,base,sill);
        quad(point(a,radius,h1),point(b,radius,h2),point(b,radius,top),point(a,radius,top));
        if(open){
          band(inner,sill,base);
          quad(point(a,inner,top),point(b,inner,top),point(b,inner,h2),point(a,inner,h1));
        }
        quad(point(a,inner,h1),point(b,inner,h2),point(b,radius,h2),point(a,radius,h1));
        quad(point(a,radius,sill),point(b,radius,sill),point(b,inner,sill),point(a,inner,sill));
        if(i===1)quad(point(a,radius,sill),point(a,inner,sill),point(a,inner,h1),point(a,radius,h1));
        if(i===offsets.length-3)quad(point(b,inner,sill),point(b,radius,sill),point(b,radius,h2),point(b,inner,h2));
      }
      arcade(.409,.33,lower,upper,lower+.08,upper-.22,.104,false);
      arcade(.365,.318,upper,height,upper+.045,height-.16,.09,true);
      const start=positions.length/3;
      positions.push(...point(a,.409,upper),...point(b,.409,upper),0,upper,0);
      indices.push(start,start+1,start+2);
      quad(point(a,.365,height),point(b,.365,height),point(b,.318,height),point(a,.318,height));
    }
  }
  const shell=new THREE.BufferGeometry();
  const apron=new THREE.ExtrudeGeometry(new THREE.Shape(footprint),{depth:.48,bevelEnabled:false});
  apron.rotateX(-Math.PI/2);
  apron.translate(0,-.04,0);
  // Include the existing mapped base in the same indexed draw.
  const base=apron.getAttribute('position'),offset=positions.length/3;
  positions.push(...base.array);
  for(let i=0;i<base.count;i++)indices.push(offset+i);
  shell.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  shell.setIndex(indices);
  shell.computeVertexNormals();
  // The distant masonry uses faceted lighting; signed normalized bytes retain
  // those directions without carrying three more floats at every corner.
  const normals=shell.getAttribute('normal');
  const packed=Int8Array.from(normals.array,n=>Math.round(127*n));
  shell.setAttribute('normal',new THREE.Int8BufferAttribute(packed,3,true));
  apron.dispose();
  return shell;
}
