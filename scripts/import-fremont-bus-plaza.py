"""Trace the Fremont bus plaza from TJPA/SFMTA Exhibit A (May 2018, p98).
Drawing pixels refer to the 1314 x 1700 portrait plate. Public crosswalk and
warning widths are photo fits, not dimensions printed on this legal exhibit.
"""
import json
from math import sqrt
from pathlib import Path

from shapely import Polygon, Point, LineString, box, constrained_delaunay_triangles, get_parts, union_all
from shapely.affinity import affine_transform
from shapely.geometry.polygon import orient
from fremont_passage_paving import hall_floor, natoma_cut, passage_domain, street_passage

base = Path(__file__).resolve().parents[1] / 'public/data'
def read(name):
    return json.loads((base / (name + '.json')).read_text())
# Register the opening exhibit to the two long sides of the modeled plaza.
# At Fremont the city curb turns the corner at d=29.8, outside the tower.
# Inside the plaza the property line at x=929 is the north face of 181
# Fremont, d=27.96..28.07. Hold the Minna-side exhibit edge at its old fit.
minna = 29.8 + (333-929)/10.85
tower_edge = 28.0
def sd(x, y):
    return (5.9+(1334-y)/10.85, minna+(x-333)*(tower_edge-minna)/(929-333))
def outline(pixels):
    return Polygon([sd(x,y) for x,y in pixels])
# The central platform flares into the Beale-side elevator landing. The
# three projecting noses have different shapes. E ends at a square return.
rings = {
    'A':[(333,1267),(352,1267),(359,1262),(359,716),(358,699),(353,684),(352,665),(352,435),(333,435)],
    'B':[(433,1309),(435,1315),(440,1318),(462,1318),(468,1316),(471,1312),(494,1275),(496,1268),(498,709),(496,703),(490,699),(449,679),(443,677),(438,680),(435,685)],
    'C':[(575,1267),(576,1280),(580,1291),(585,1299),(593,1307),(604,1314),(617,1318),(631,1319),(645,1316),(657,1310),(668,1301),(675,1291),(679,1280),(681,1268),(682,655),(685,631),(696,613),(720,593),(750,567),(780,529),(799,488),(810,446),(815,403),(815,377),(475,377),(475,406),(480,451),(491,491),(508,532),(532,564),(563,596),(574,612),(578,634)],
    'D':[(759,1309),(761,1315),(766,1318),(779,1318),(785,1314),(802,1276),(814,1263),(818,1253),(819,689),(817,682),(811,678),(805,679),(768,698),(762,702),(760,708)],
    'E':[(857,1229),(889,1229),(891,737),(889,725),(882,716),(871,713),(864,716),(859,722),(858,731)],
}
islands = {k:outline(r) for k,r in rings.items()}
# Keep the Fremont road open between the adjoining municipal road parcels.
# Cut around every existing street/sidewalk/curb (including the v52 rebuild).
ex=.15135; ez=sqrt(1-ex**2); ox=-22.938495; oz=-32.902787
to_local=[ex/.06,ez/.06,-ez/.06,ex/.06,-(ex*ox+ez*oz)/.06,(ez*ox-ex*oz)/.06]
blocks=read('survey-blocks')['streets']
curbs=read('curb-survey')['overrides']; natoma=read('natoma-landings')
fremont=read('fremont-approach-curbs')['remainder']
boundary=box(-4.7,-28.4,104.7,30.15).union(passage_domain)
to_scene=[.06*ex,-.06*ez,.06*ez,.06*ex,ox,oz]
corner_parcels={('curb',345),('sidewalk',222),('street',78)}
remainder={}
tower=next(b for b in read('sf-waterfront')['buildings'] if b['id']==445566153)
existing=[affine_transform(Polygon(tower['p']),to_local)]
for kind,plans in blocks.items():
    for i,plan in enumerate(plans):
        retained=[]
        for rings_ in fremont.get(kind+str(i),natoma['remainder'].get(kind+str(i),curbs.get(kind,{}).get(str(i),[plan]))):
            poly=affine_transform(Polygon(rings_[0],rings_[1:]),to_local)
            if (kind,i) in corner_parcels:
                poly=poly.difference(natoma_cut)
                for piece in get_parts(affine_transform(poly,to_scene)):
                    if piece.geom_type=='Polygon':
                        retained.append([list(r.coords)[:-1] for r in [piece.exterior,*piece.interiors]])
            if poly.intersects(boundary):existing.append(poly.buffer(0))
        if (kind,i) in corner_parcels:remainder[kind+str(i)]=retained
for kind,ids in natoma['faces'].items():
    if kind=='face':continue
    for i in range(0,len(ids),3):
        pts=[natoma['vertices'][j] for j in ids[i:i+3]]
        existing.append(Polygon([((u-414)/24,(v+543)/24) for u,v,_ in pts]))
domain=boundary.difference(union_all(existing)).difference(hall_floor)
vertices=[];lookup={};faces={}
def vertex(s,d,h):
    pt=(round(s,8),round(d,8),round(h,6))
    if pt not in lookup:
        lookup[pt]=len(vertices);vertices.append(pt)
    return lookup[pt]
def tri(kind,pts):
    ids=[vertex(*pt) for pt in pts]
    if len(set(ids))==3:faces.setdefault(kind,[]).extend(ids)
def fill(poly,kind,grade):
    for component in get_parts(poly):
        if component.geom_type!='Polygon' or component.area<.00001:continue
        for t in get_parts(constrained_delaunay_triangles(component)):
            p=list(t.exterior.coords)[:3]
            if t.exterior.is_ccw:p.reverse()
            tri(kind,[(s,d,grade(s,d)) for s,d in p])
def zero(s,d):return 0
def top(s,d):return .15
# From the 2018 field photograph the inboard white path crosses the outgoing
# lanes just behind the noses. Each lowered island side receives a brass-yellow
# warning; keep vehicle lanes disjoint from boarding surfaces.
walk_lo,walk_hi=17.0,19.8
west_walk=street_passage(domain,fill,tri)
road=domain.difference(union_all([west_walk,*islands.values()]))
# Full-width white rectangles stop on the concrete road surface, clear of curb.
stripes=[]
for lower,upper in zip('ABCDE','BCDE '):
    span=islands[lower].intersection(box(walk_lo,-100,walk_hi,100)).bounds
    if not span:continue
    d0=span[3]
    d1=islands[upper].intersection(box(walk_lo,-100,walk_hi,100)).bounds[1] if upper!=' ' else tower_edge
    width=d1-d0
    if width<1:continue
    count=max(2,round(width/.93)); step=width/count
    for j in range(count):
        d=d0+(j+.5)*step
        stripes.append(box(walk_lo,d-.23,walk_hi,d+.23))
stripe=road.intersection(union_all(stripes))
paved=road.difference(stripe)
fremont_road=box(-20,-30,5.9,31)
fill(paved.intersection(fremont_road),'street',zero)
fill(paved.difference(fremont_road),'apron',zero)
fill(stripe,'stripe',zero)

for key,island in islands.items():
    island=orient(island.intersection(domain),sign=1)
    # At the walkway take the elevation from each boarding edge towards the
    # middle. A 1.8 m run rises to the 15 cm boarding deck (1:12), bounded by
    # short flares on either side. Split along slope break lines before meshing.
    walk_strip=island.intersection(box(walk_lo,-100,walk_hi,100))
    _,low,_,high=walk_strip.bounds
    field=island
    ramps=[]
    for sign in [1,-1]:
        # Omit the back face of A, which borders the Minna-side walkway.
        if key=='A' and sign==1:continue
        length=min(1.80,(high-low)/2)
        for a,b,h0,h1 in [(walk_lo-1.8,walk_lo,.15,0),(walk_lo,walk_hi,0,0),(walk_hi,walk_hi+1.8,0,.15)]:
            # The inner line stays at .15; each flare is a pair of planar triangles.
            def edge_at(s):
                limits=island.intersection(LineString([(s,-100),(s,100)])).bounds
                return limits[1 if sign==1 else 3]
            a=max(a,island.bounds[0]+.00001)
            ea,eb=edge_at(a),edge_at(b)
            for corners in [[(a,ea,h0),(b,eb,h1),(b,eb+sign*length,.15)],
                            [(a,ea,h0),(b,eb+sign*length,.15),(a,ea+sign*length,.15)]]:
                (x,y,z),(X,Y,Z),(u,v,w)=corners
                det=(X-x)*(v-y)-(Y-y)*(u-x)
                dx=((Z-z)*(v-y)-(w-z)*(Y-y))/det
                dy=((X-x)*(w-z)-(u-x)*(Z-z))/det
                def height(s,d,x=x,y=y,z=z,dx=dx,dy=dy):return min(.15,max(0,z+(s-x)*dx+(d-y)*dy))
                region=Polygon([(u,v) for u,v,h in corners]).intersection(field)
                if region.area<.00001:continue
                wa,wb=edge_at(walk_lo),edge_at(walk_hi)
                warn=Polygon([(walk_lo,wa),(walk_hi,wb),(walk_hi,wb+sign*.61),(walk_lo,wa+sign*.61)])
                fill(region.intersection(warn),'warning',height)
                fill(region.difference(warn),'platform',height)
                ramps.append((region,height))
                field=field.difference(region)
    if key=='C':
        from fremont_island_landing import central_landing
        nose=central_landing(field,sd)
        for region,height in nose:
            fill(region,'platform',height)
        ramps.extend(nose)
        field=field.difference(union_all([region for region,_ in nose]))
    fill(field,'platform',top)
    # Reconcile vertical edge heights with the exact ramps just triangulated.
    for a,b in zip(island.exterior.coords,list(island.exterior.coords)[1:]):
        segment=LineString([a,b]); cuts={0.,segment.length}
        # GEOS can offset coincident clipped lines by a floating-point ULP.
        # Insert the four explicit ramp stations on long straight curbs too.
        for station in [walk_lo-1.8,walk_lo,walk_hi,walk_hi+1.8]:
            if min(a[0],b[0]) < station < max(a[0],b[0]):
                cuts.add(segment.length*(station-a[0])/(b[0]-a[0]))
        for r,_ in ramps:
            path=segment.intersection(r)
            for item in get_parts(path):
                if item.geom_type in ['LineString','Point']:
                    cuts.update(segment.project(Point(p)) for p in item.coords)
        def h(pt):
            for poly,fn in ramps:
                if poly.distance(pt)<.00001:return fn(pt.x,pt.y)
            return .15
        values=sorted(cuts)
        for l,r in zip(values,values[1:]):
            if r-l<.0001:continue
            A=segment.interpolate(l);B=segment.interpolate(r)
            for t in [[(*A.coords[0],0),(*B.coords[0],h(B)),(*B.coords[0],0)],
                      [(*A.coords[0],0),(*A.coords[0],h(A)),(*B.coords[0],h(B))]]:
                tri('curb',t)
# Fixtures use the same exhibit registration as their platforms.
out={'vertices':vertices,'faces':faces,'remainder':remainder, 'fixtureFit':{'origin':minna,'scale':(tower_edge-minna)/(29.8-minna)}}
(base/'fremont-bus-plaza.json').write_text(json.dumps(out,separators=(',',':'))+'\n')
print('surfaces', {k:len(v)//3 for k,v in faces.items()})
