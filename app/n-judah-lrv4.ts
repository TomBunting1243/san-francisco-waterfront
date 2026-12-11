import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Parts are built in metres. The root converts once to the waterfront scene scale.
// Railhead is Y=0, articulation is Z=0, the A cab looks along +Z.
export const lrv4Dimensions = {
  lengthOverCouplers: 22.87, width: 2.65, floor: .864, gauge: 1.435,
  axleSpacing: 1.9, lockedCollector: 3.505, maxCollector: 5.791,
  truckStation: 7.45, wheelRadius: .33, cabEyeHeight: 2.13,
  cabEyeStation: 9.48, roof: 3.16, sceneUnitsPerMetre: .06,
} as const;

type Point = [number, number, number];
const up = new THREE.Vector3(0, 1, 0);
const silver = 0xbcbfc1, red = 0xb13936, charcoal = 0x343b40, glass = 0x405760;

// Bake paint into vertices so each moving assembly submits one opaque batch.
class Panels {
  parts: THREE.BufferGeometry[] = [];
  add(g: THREE.BufferGeometry, color: number) {
    const flat = g.index ? g.toNonIndexed() : g;
    if (flat !== g) g.dispose();
    flat.deleteAttribute('uv');
    const count = flat.getAttribute('position').count;
    const colors = new Float32Array(count * 3), pigment = new THREE.Color(color);
    for (let i = 0; i < count; i++) pigment.toArray(colors, i * 3);
    flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.parts.push(flat);
  }
  box(x: number, y: number, z: number, w: number, h: number, l: number, color: number) {
    this.add(new THREE.BoxGeometry(w, h, l).translate(x,y,z), color);
  }
  quad(a: Point, b: Point, c: Point, d: Point, color: number) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a,...b,...c,...a,...c,...d],3));
    g.computeVertexNormals();
    this.add(g,color);
  }
  rod(a: Point, b: Point, radius: number, color: number) {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
    const delta = end.clone().sub(start);
    const g = new THREE.CylinderGeometry(radius,radius,delta.length(),8);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up,delta.normalize()));
    this.add(g.translate(...start.lerp(end,.5).toArray()),color);
  }
  finish(parent: THREE.Object3D, material: THREE.Material, name: string) {
    const merged = mergeGeometries(this.parts)!;
    for (const g of this.parts) g.dispose();
    const mesh = new THREE.Mesh(merged,material);
    mesh.name = name;
    parent.add(mesh);
    return mesh;
  }
}

function anchor(parent: THREE.Object3D, name: string, x: number, y: number, z: number) {
  const node = new THREE.Group();
  node.name = name;
  node.position.set(x,y,z);
  parent.add(node);
  return node;
}

function body(parent: THREE.Group, material: THREE.Material) {
  const skin = new Panels();
  const halfWidth = lrv4Dimensions.width / 2;
  const inner = .46, cab = 9.16;
  skin.box(0,.73,(inner+cab)/2,2.56,.268,cab-inner,charcoal);
  skin.box(0,3.05,(inner+cab)/2,2.58,.22,cab-inner,silver);
  skin.box(0,3.28,4.4,1.76,.24,3.32,0x84898a);
  for (const side of [-1,1]) {
    // Paint transitions share edges. Glazed door leaves read full-height at platforms.
    const band = (a: number,b: number,lo: number,hi: number,color: number) => {
      const x = side*halfWidth;
      const corners: Point[] = [[x,lo,a],[x,hi,a],[x,hi,b],[x,lo,b]];
      if (side < 0) corners.reverse();
      skin.quad(corners[0],corners[1],corners[2],corners[3],color);
    };
    const opening = (a: number,b: number,door: boolean) => {
      const trim = door ? charcoal : silver;
      band(a,b,.68,.864,door ? charcoal : red);
      band(a,b,.864,1.66,door ? 0xa9acad : silver);
      band(a+.035,b-.035,1.66,2.78,glass);
      band(a,b,2.78,3.1,trim);
      band(a,a+.035,1.66,2.78,charcoal);
      band(b-.035,b,1.66,2.78,charcoal);
    };
    // Two inner door leaves, one outer leaf per side of each section.
    for (const [a,b] of [[inner,1.75],[1.75,2.52],[2.52,3.29],[3.29,4.85],
      [4.85,6.42],[6.42,8.02],[8.02,8.91],[8.91,cab]]) {
      opening(a,b,(a>=1.75 && b<=3.29) || a===8.02);
    }

    // Cab cheeks narrow toward the nose. The side glazing and windshield are
    // exterior-facing surfaces, so a camera inside sees the street through them.
    const cheek = (lo:number,hi:number,x0:number,x1:number,z0:number,z1:number,color:number) => {
      const pts: Point[] = [[side*halfWidth,lo,cab],[side*halfWidth,hi,cab],
        [side*x1,hi,z1],[side*x0,lo,z0]];
      if (side<0) pts.reverse();
      skin.quad(pts[0],pts[1],pts[2],pts[3],color);
    };
    cheek(.68,1.61,.99,1.10,10.88,11.06,silver);
    cheek(1.61,2.79,1.10,.99,11.06,10.62,glass);
    cheek(2.79,3.10,.99,.89,10.62,10.48,red);
    skin.rod([side*1.10,1.61,11.06],[side*.99,2.79,10.62],.055,red);
    skin.box(side*.82,1.36,11.017,.30,.13,.06,0xe7ddbf);
  }
  const face = (lo:number,hi:number,w0:number,w1:number,z0:number,z1:number,color:number) =>
    skin.quad([-w0,lo,z0],[w0,lo,z0],[w1,hi,z1],[-w1,hi,z1],color);
  face(.68,1.61,.99,1.10,10.88,11.06,silver);
  face(1.61,2.79,1.10,.99,11.06,10.62,glass);
  face(2.79,2.99,.99,.93,10.62,10.53,charcoal);
  face(2.99,3.10,.93,.89,10.53,10.48,red);
  skin.quad([-1.325,3.10,cab],[-.89,3.10,10.48],[.89,3.10,10.48],[1.325,3.10,cab],silver);
  skin.box(0,.78,9.97,1.88,.168,1.63,charcoal);
  skin.box(0,.57,11.12,.42,.23,.63,charcoal);
  skin.box(0,1.48,10.28,1.77,.20,.49,charcoal);
  // SFMTA 2025 annual report, p. 6: two low screens flank a central instrument.
  // The outer pods turn inward and the faces lean back from the operator.
  for (const side of [-1,1]) {
    const panel = (inset:number, advance:number, color:number) => {
      const corner = (u:number,v:number): Point => [
        side*(.46+u),1.67+v,10.33-.21*u+.45*v-advance,
      ];
      const pts = [corner(-.22+inset,-.14+inset),corner(-.22+inset,.14-inset),
        corner(.22-inset,.14-inset),corner(.22-inset,-.14+inset)];
      if (side<0) pts.reverse();
      skin.quad(pts[0],pts[1],pts[2],pts[3],color);
    };
    panel(0,0,charcoal);
    panel(.035,.003,0x46728b);
  }
  skin.box(0,1.63,10.32,.36,.20,.12,0x44494b);
  skin.box(0,1.65,10.254,.22,.10,.012,0x81938b);
  skin.finish(parent,material,'Carbody and cab');
  const eye = anchor(parent,'Operator eye',0,lrv4Dimensions.cabEyeHeight,lrv4Dimensions.cabEyeStation);
  eye.rotation.y = Math.PI; // THREE.Camera looks along its local -Z.
  return eye;
}

function truck(parent: THREE.Group, material: THREE.Material, name: string, station: number) {
  const pivot = anchor(parent,name,0,0,station);
  const paint = new Panels();
  paint.box(0,.41,0,1.30,.24,2.29,charcoal);
  const wheels = [];
  for (const z of [-.95,.95]) for (const side of [-1,1]) {
    const x = side*lrv4Dimensions.gauge/2, r = lrv4Dimensions.wheelRadius;
    paint.add(new THREE.CylinderGeometry(r,r,.105,16).rotateZ(Math.PI/2).translate(x,r,z),0x505458);
    wheels.push(anchor(pivot,'Rail contact',x,0,z));
  }
  paint.finish(pivot,material,'Truck frame and wheels');
  return {pivot,wheels};
}

export function createJudahLRV4() {
  const root = new THREE.Group();
  root.name = 'Siemens LRV4';
  root.scale.setScalar(lrv4Dimensions.sceneUnitsPerMetre);
  const material = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.86});
  const a = anchor(root,'A section',0,0,0), b = anchor(root,'B section',0,0,0);
  b.rotation.y = Math.PI;
  const eyes = {A:body(a,material),B:body(b,material)};
  const trucks = [truck(a,material,'A truck',7.45),truck(root,material,'Joint truck',0),
    truck(b,material,'B truck',7.45)];
  const joint = anchor(root,'Articulation',0,0,0);
  const bellows = new Panels();
  for (let i=-5;i<=5;i++) {
    const width = i%2===0 ? 2.46 : 2.35;
    bellows.box(0,1.91,i*.117,width,2.26,.117,i%2===0 ? charcoal : 0x545756);
  }
  bellows.finish(joint,material,'Articulation folds');
  const collector = anchor(a,'Collector base',0,3.42,7.22);
  const frame = new Panels();
  for (const side of [-1,1]) {
    frame.rod([side*.32,0,0],[side*.32,.50,-1.10],.035,charcoal);
    frame.rod([side*.32,.50,-1.10],[side*.32,.98,-.14],.026,charcoal);
  }
  frame.box(0,.99,-.14,1.68,.02,.12,charcoal);
  frame.finish(collector,material,'Single-arm collector');
  const contact = anchor(collector,'Wire contact',0,1,-.14);
  function setWireHeight(metres:number) {
    if (!Number.isFinite(metres) || metres<lrv4Dimensions.lockedCollector || metres>lrv4Dimensions.maxCollector)
      throw new RangeError('Wire height outside the modeled LRV4 envelope');
    collector.scale.y = metres-collector.position.y;
  }
  setWireHeight(4.9);
  // Headings are absolute yaw offsets from the root's +Z axis toward +X.
  // B heading describes track direction toward A, like A heading. For each end
  // truck, its parent section supplies the default heading; adjust pivot yaw to fit rails.
  function setSectionYaw(aYaw:number,bYaw:number) {
    a.rotation.y = aYaw;
    b.rotation.y = Math.PI+bYaw;
    joint.rotation.y = aYaw+Math.atan2(Math.sin(bYaw-aYaw),Math.cos(bYaw-aYaw))/2;
    trucks[1].pivot.rotation.y = joint.rotation.y;
  }
  return {root, sections:{A:a,B:b}, eyes, trucks, joint, collector, contact, setWireHeight, setSectionYaw};
}
