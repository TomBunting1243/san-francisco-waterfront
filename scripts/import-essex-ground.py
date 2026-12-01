#!/usr/bin/env python3
"""Build the bounded Harrison/Essex receiving surface from the offline class-2 survey.
Usage: survey-env/bin/python scripts/import-essex-ground.py <reference-lower> [output.json]
"""
import json, math, sys
from functools import lru_cache
from heapq import heapify, heappop, heappush
from pathlib import Path
import numpy as np
from scipy.ndimage import distance_transform_edt
from shapely import constrained_delaunay_triangles, intersects_xy
from shapely.geometry import LineString, Polygon, Point, box
from shapely.geometry.polygon import orient
from shapely.ops import nearest_points, unary_union

ref=Path(sys.argv[1]);data=Path(__file__).resolve().parents[1]/'public/data'
dest=Path(sys.argv[2]) if len(sys.argv)>2 else data/'essex-ground.json'
def read(path):return json.loads(path.read_text())
def polygons(g):
    if g.geom_type=='Polygon' and g.area>1e-10:yield orient(g,sign=1)
    elif hasattr(g,'geoms'):
        for q in g.geoms:yield from polygons(q)
def pack(p):
    return [[[round(x,6),round(z,6)] for x,z in r.coords[:-1]] for r in [p.exterior,*p.interiors]]
G=read(ref/'ground-grid.json');x0,z0=G['origin'];dx=G['spacing'];nx,nz=G['columns'],G['rows']
x1,z1=x0+(nx-1)*dx,z0+(nz-1)*dx;window=box(x0,z0,x1,z1)
grid=np.array(G['z'],float).reshape(nz,nx)
# Unsupported cells lie mainly inside buildings and below the opaque ramp.
# The nearest supported surface extends only to close these masked interiors.
bad=~np.isfinite(grid);near=distance_transform_edt(bad,return_distances=False,return_indices=True);grid[bad]=grid[tuple(near[:,bad])]
def smooth(v):
    v=max(0,min(v,1));return v*v*(3-2*v)
def raw(x,z):
    u=max(0,min((x-x0)/dx,nx-1));v=max(0,min((z-z0)/dx,nz-1))
    i=min(int(u),nx-2);j=min(int(v),nz-2);a=u-i;b=v-j
    h=(1-b)*((1-a)*grid[j,i]+a*grid[j,i+1])+b*((1-a)*grid[j+1,i]+a*grid[j+1,i+1])
    return float(max(0,(h-8.145)*.06))

survey=read(data/'survey-blocks.json')
blocks=read(data/'sf-waterfront.json')['buildings']
houses=[]
def add_house(key,p):
    if not p.is_valid:p=p.buffer(0)
    if not p.intersects(window):return
    # Keep retained buildings crossing the patch margin on their original
    # foundations. Inside the patch, tie the threshold into the adjoining walk.
    edge=p.boundary.segmentize(.12)
    coords=list(edge.coords) if edge.geom_type=='LineString' else [v for line in edge.geoms for v in line.coords]
    offset=round(float(np.median([raw(x,z) for x,z in coords])),5) if window.covers(p) else 0.
    houses.append((key,p,offset))
for b in blocks:
    if b.get('part') or b.get('parent') or b['id'] in [1486849221,1486849222]:continue
    add_house(str(b['id']),Polygon(b['p']))
for i,(_,p) in enumerate(survey['buildings']):
    add_house('survey-'+str(i),Polygon(p[0],p[1:]))
# Limit the runout into the surrounding flat city. Each ground node is linked
# to its eight neighbours, limiting the transition to the surrounding flat city.
stride=4;step=dx*stride
xs=x0+np.arange(0,nx,stride)*dx;zs=z0+np.arange(0,nz,stride)*dx
X,Z=np.meshgrid(xs,zs);N=X.size;cols=len(xs);rows=len(zs)
h=np.maximum(0,(grid[::stride,::stride]-8.145)*.06)
h[0,:]=0;h[-1,:]=0;h[:,0]=0;h[:,-1]=0
H=list(h.ravel())
q=[(a,i) for i,a in enumerate(H)];heapify(q)
while q:
    d,k=heappop(q)
    if d!=H[k]:continue
    iz,ix=divmod(k,cols)
    for dj in [-1,0,1]:
        for di in [-1,0,1]:
            if not 0<=ix+di<cols or not 0<=iz+dj<rows or not (di or dj):continue
            v=k+di+dj*cols;candidate=d+step*.19*math.hypot(di,dj)
            if H[v]>candidate+1e-9:H[v]=candidate;heappush(q,(candidate,v))
field=np.array(H).reshape(rows,cols)
@lru_cache(None)
def lift(x,z):
    u=np.clip((x-x0)/step,0,cols-1);v=np.clip((z-z0)/step,0,rows-1)
    i=min(int(u),cols-2);j=min(int(v),rows-2);a,b=u-i,v-j
    if a+b<=1:return (1-a-b)*field[j,i]+a*field[j,i+1]+b*field[j+1,i]
    return (a+b-1)*field[j+1,i+1]+(1-a)*field[j+1,i]+(1-b)*field[j,i+1]
# Derive the rigid upper-storey datum from actual supported perimeter points.
# The terrain-following lower wall handles sloping streets without a floating
# sill. The envelope returns exactly to the original grade at the survey edge.
building_anchors={}
for key,p,_ in houses:
    ring=p.boundary.segmentize(.12)
    coords=list(ring.coords) if ring.geom_type=='LineString' else [v for r in ring.geoms for v in r.coords]
    hs=[lift(x,z) if window.covers(Point(x,z)) else 0 for x,z in coords]
    if max(hs)>.0001:building_anchors[key]=round(float(np.median(hs)),5)
masks={};remainder={}
for kind,plans in survey['streets'].items():
    items=[]
    for i,r in enumerate(plans):
        p=Polygon(r[0],r[1:])
        if not p.is_valid:p=p.buffer(0)
        clipped=p.intersection(window)
        if clipped.area<=1e-9:continue
        remainder.setdefault(kind,{})[i]=[pack(q) for q in polygons(p.difference(window))]
        items.append(clipped)
    if items:masks[kind]=unary_union(items)
# 2025 orthophoto: the completed Public Works corner extends beyond the
# older blockface. Retain the original alignment where the study ends.
corrected_walk=[];new_curbs=[]
for row in read(ref/'curb-returns.json'):
    curve=row['edge']
    for end in [0,-1]:
        source=Point(curve[end]);q=nearest_points(source,masks['curb'])[1]
        if q.distance(source)<.36:curve[end]=list(q.coords[0])
    corrected_walk.append(Polygon(curve+row['back']).buffer(0))
    new_curbs.append(LineString(curve).buffer(.009,cap_style=2,join_style=2))
bulbs=unary_union(corrected_walk);caps=unary_union(new_curbs)
masks['curb']=masks['curb'].difference(bulbs.buffer(.016)).union(caps)
masks['sidewalk']=masks['sidewalk'].union(bulbs)
warnings=[Polygon(q['sceneXZ']) for q in read(ref/'warning-panels.json')]
masks['warning']=unary_union(warnings)
cuts=[]
for p in warnings:
    q=nearest_points(p.centroid,caps)[1]
    cuts.append((q.x,q.y))
def ramp(x,z):
    if not cuts:return 1.
    # Fit the 1.4 m opening and shoulders around the three resolved curb mouths.
    return np.clip((min(max(abs(x-a),abs(z-b)) for a,b in cuts)-.043)/.095,0,1)
base={'street':.031,'alley':.032,'sidewalk':.045,'curb':.049,'warning':.045,'land':-.040}
def surface(x,z,kind):
    h=base[kind];fade=smooth(min(x-x0,x1-x,z-z0,z1-z)/.30)
    if kind=='land':h+=.062*smooth(min(x-x0,x1-x,z-z0,z1-z)/1.6)
    if kind in ['sidewalk','curb','warning']:
        h+=fade*(.031+.009*ramp(x,z)-h)
    return lift(round(x,7),round(z,7))+h
verts=[];index={};faces={}
def vertex(x,y,z):
    code=(round((x-x0)*100000),round(y*100000),round((z-z0)*100000))
    if code not in index:index[code]=len(verts);verts.append(code)
    return index[code]
def triangle(points,kind):
    ids=[vertex(*q) for q in points]
    if len(set(ids))==3:faces.setdefault(kind,[]).extend(ids)
# The flat source curb overlay straddled both adjacent surfaces. Carve it from
# both to provide one top and an exposed road-side vertical face only.
covered=Polygon()
regions={}
for k in ['warning','curb','sidewalk','alley','street']:
    if k in masks:
        regions[k]=masks[k].difference(covered)
        covered=unary_union([covered,masks[k]])
regions['land']=window.difference(covered)
# Clip the original material polygons to each triangular grade plane. Every
# new intersection lies on that plane, even when a thin curb creates a sliver.
# Add short local rings only where the inventory identifies a ramp mouth.
rings=[]
for a,b in cuts:
    rings.extend(box(a-r,b-r,a+r,b+r) for r in [.043,.138])
    for sx,sz in [(-1,-1),(-1,1),(1,-1),(1,1)]:
        rings.append(Polygon([(a,b),(a+.138*sx,b),(a+.138*sx,b+.138*sz)]))
        rings.append(Polygon([(a,b),(a,b+.138*sz),(a+.138*sx,b+.138*sz)]))
seams={}
for x,xx in zip(xs,xs[1:]):
    for z,zz in zip(zs,zs[1:]):
        square=box(x,z,xx,zz)
        near=[r for r in rings if r.boundary.intersects(square)]
        for r in [Polygon([(x,z),(xx,z),(x,zz)]),Polygon([(xx,z),(xx,zz),(x,zz)])]:
            slices=[r]
            for ring in near:
                slices=[g for part in slices for g in (part.intersection(ring),part.difference(ring)) if g.area>1e-10]
            for cell in slices:
                for k,region in regions.items():
                    if not region.intersects(cell):continue
                    for p in polygons(region.intersection(cell)):
                        for tri in constrained_delaunay_triangles(p).geoms:
                            ring=orient(tri,sign=-1).exterior.coords
                            triangle([(a,surface(a,b,k),b) for a,b in list(ring)[:3]],k)
                        for ring in [p.exterior,*p.interiors]:
                            for aa,bb in zip(ring.coords,list(ring.coords)[1:]):
                                a=tuple(round(v,7) for v in aa);b=tuple(round(v,7) for v in bb)
                                if a==b:continue
                                key=tuple(sorted([a,b]))
                                prev=seams.pop(key,None)
                                if prev is None:seams[key]=k;continue
                                if prev==k:continue
                                high,low=k,prev
                                if surface(*a,high)+surface(*b,high)<surface(*a,low)+surface(*b,low):
                                    high,low=low,high;a,b=b,a
                                def edge(q,kind):return (q[0],surface(*q,kind),q[1])
                                al,bl,ah,bh=edge(a,low),edge(b,low),edge(a,high),edge(b,high)
                                if max(ah[1]-al[1],bh[1]-bl[1])>.00001:
                                    triangle([al,ah,bh],'face');triangle([al,bh,bl],'face')
payload=dict(origin=[round(x0,5),round(z0,5)],units=100000,points=verts,faces=faces,remainder=remainder,
             buildings=building_anchors,field=dict(step=round(step,5),cols=cols,rows=rows,y=[round(float(y)*100000) for y in H]),cuts=[[round(x,6),round(z,6)] for x,z in cuts])
dest.write_text(json.dumps(payload,separators=(',',':'))+'\n')
print(dest,len(verts),'points',sum(map(len,faces.values()))//3,'triangles',payload['buildings'])
