/** OSM way 8921938 alignment; HAER CA-32 side/main spans at 0.06 units/metre. */
export const bridgeLayout={origin:[-58.2973, -22.6527],angle:0.2350078779018934,length:188.8279057394325,towers:[36.85,79.097,121.524,163.771],anchor:100.31,lowerDeck:3.6,upperDeck:4.24} as const;
// Interior hanger counts retained from the modeled suspension spans. The
// truss panels and sockets use these same station intervals (HAER CA-32 p.22).
const [w2,w3,w5,w6]=bridgeLayout.towers;
export const westSuspensionSpans=[
  [15.64,w2,38],[w2,w3,75],[w3,bridgeLayout.anchor,38],
  [bridgeLayout.anchor,w5,38],[w5,w6,75],[w6,bridgeLayout.length,44]
] as const;
export function bridgePoint(x:number,z:number){const a=bridgeLayout.angle;return {x:bridgeLayout.origin[0]+x*Math.cos(a)+z*Math.sin(a),z:bridgeLayout.origin[1]-x*Math.sin(a)+z*Math.cos(a)};}

export const bridgeApproaches=[[[-58.2973,-22.6527],[-58.8533,-25.2222],[-59.2948,-28.8197],[-59.349,-32.7842],[-59.3551,-32.9125],[-59.0893,-38.1116],[-59.0008,-39.4383],[-58.9546,-40.7639],[-58.9631,-42.1402],[-58.9829,-43.4514],[-59.0493,-44.7602],[-59.1682,-46.1757],[-60.702,-56.9011],[-60.9954,-58.9535],[-62.6288,-69.6145],[-62.8144,-71.5191],[-63.2818,-75.5723],[-63.5409,-77.853],[-64.5837,-85.0448],[-65.062,-88.8474],[-65.3482,-90.9739],[-65.6358,-93.0489],[-67.439,-105.0324]],[[-58.4986,-22.6054],[-59.0765,-25.1517],[-59.3204,-26.6871],[-59.4915,-28.1783],[-59.5466,-28.9372],[-59.5814,-29.7067],[-59.5753,-30.4992],[-59.5468,-31.2929],[-59.7555,-39.3292],[-59.852,-41.5776],[-59.9967,-43.4691],[-60.1808,-45.2665],[-60.3639,-46.4017],[-60.8026,-49.8608],[-61.5807,-55.2026],[-63.0798,-62.3588],[-64.184,-67.9021],[-66.3311,-78.9502],[-68.0715,-88.2929],[-68.5619,-90.919],[-68.9607,-92.8753],[-69.2724,-94.6591],[-69.5393,-96.5276],[-69.735,-98.2628],[-69.8622,-100.0158]]];

// USGS CA_SanFrancisco_1_B23. Metres east of the SF end of the modeled
// bridge and NAVD88 pavement elevation. The westbound surface is directly
// visible to lidar. Lower-deck estimates use the repeated band at 0–250 m;
// the middle of that deck is occluded and its profile there is interpolated.
const upperWesternSpan=[[0,46.22],[200,52.19],[400,58.03],[600,64.08],[750,68.61],[850,71.30],
  [950,73.44],[1050,75.31],[1150,76.73],[1250,77.73],[1350,78.43],[1500,79.10],[1650,79.30]];
const lowerWesternSpan=[[0,38.26],[100,41.21],[250,45.77],[600,56.11],[750,60.57],
  [900,62.33],[1100,66.0],[1250,67.62],[1400,68.52]];
export const rampDatum=(elevation:number)=>.031+.06*(elevation-8.145);
// Finish the short tie to the model's level central deck with zero slope.
export function westernSpanRoadElevation(station:number,eastbound=false){
  const rows=eastbound?lowerWesternSpan:upperWesternSpan;
  const finish=eastbound?bridgeLayout.lowerDeck+.058:bridgeLayout.upperDeck+.0755;
  const m=Math.max(0,station)/.06;
  for(let i=1;i<rows.length;i++)if(m<=rows[i][0]){
    const [a,h]=rows[i-1],[b,k]=rows[i];return rampDatum(h+(k-h)*(m-a)/(b-a));
  }
  const [last,h]=rows[rows.length-1],u=Math.min(1,(m-last)/150);
  // Use the same 15 m chords as the wearing surface, including between knots.
  const j=Math.min(9,Math.floor(u*10)),lo=(1-j/10)**2,hi=(1-(j+1)/10)**2;
  return finish+(rampDatum(h)-finish)*(lo+(hi-lo)*(10*u-j));
}
export function westernSpanDeckShift(station:number,eastbound=false){
  return westernSpanRoadElevation(station,eastbound)-(eastbound?bridgeLayout.lowerDeck+.058:bridgeLayout.upperDeck+.0755);
}

// Deck, paint and tread use identical station breaks. The short eased tie to
// the level center is tessellated every 15 m, below a millimetre at road scale.
export const westernSpanBreaks=[...new Set([upperWesternSpan,lowerWesternSpan].flatMap(rows=>[
  ...rows.map(([m])=>m*.06),...Array.from({length:10},(_,i)=>(rows.at(-1)![0]+(i+1)*15)*.06)]))].sort((a,b)=>a-b);
export function bridgeSupportHeight(z:number,y:number){
  const lo=bridgeLayout.lowerDeck,hi=bridgeLayout.upperDeck;
  const a=westernSpanDeckShift(z,true),b=westernSpanDeckShift(z);
  if(y>=hi-.14)return y+b;
  if(y>=lo+.15)return y+a+(b-a)*(y-lo-.15)/(hi-.14-lo-.15);
  if(y>=lo-.22)return y+a;
  // Keep the caisson/bearing base at the established water datum.
  return y+a*Math.max(0,(y-.73)/(lo-.22-.73));
}


// The night water shader samples the same upper deck as the physical LED
// strands. Only reflected rays reaching this small strip evaluate the curve.
export const westernSpanShiftGLSL=`float westDeckShift(float z){
  ${upperWesternSpan.slice(1).map(([m],i)=>{
    const a=upperWesternSpan[i][0]*.06,b=m*.06,lo=westernSpanDeckShift(a),hi=westernSpanDeckShift(b);
    return `if(z<${b.toFixed(5)})return ${lo.toFixed(7)}+(z-${a.toFixed(5)})*${((hi-lo)/(b-a)).toFixed(8)};`;
  }).join('\n')}
  float u=clamp((z-99.)/9.,0.,1.);
  float a=min(9.,floor(10.*u))*.1;
  return ${westernSpanDeckShift(99).toFixed(7)}*mix((1.-a)*(1.-a),(.9-a)*(.9-a),(u-a)*10.);
}`;
