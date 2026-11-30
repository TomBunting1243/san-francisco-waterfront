"""Rebuild the Fremont approach curb profiles from municipal polygons and the
2024 SF 8 cm orthophoto. The Fremont/Howard plate is 7 px/m; (245,245)
is 37.78932357434, -122.39498414125. The surveyed first-floor wall belongs
to 215 Fremont. Its threshold meets the civic sidewalk at u206, v311.
"""
import argparse
import bisect
import json
import math
from pathlib import Path

from shapely import constrained_delaunay_triangles, get_parts
from shapely.affinity import rotate
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import polygonize, unary_union

BASE=Path(__file__).resolve().parents[1]/'public/data'
def read(name):
    return json.loads((BASE/(name+'.json')).read_text())

parcels=read('survey-blocks')['streets']
overrides=read('curb-survey')['overrides']
registered=read('fremont-corner-curbs')['stations']
source_parcels={}
for kind,index in [('sidewalk',224),('curb',350),('sidewalk',226),('curb',349),('sidewalk',223),('sidewalk',225),('curb',346),('curb',347)]:
    source=overrides.get(kind,{}).get(str(index),[parcels[kind][index]])
    (outline,*holes),*other=source
    stations=registered.get(kind,{}).get(str(index),{})
    source_parcels[kind+str(index)]=[[[p for i,pt in enumerate(outline) for p in stations.get(str(i),[pt])],*holes],*other]

# Each measured patch is bounded by the colored 2024 aerial pixels. Panel
# footprints and ramp slopes are fitted; the image does not resolve domes.
east_panels=unary_union([
    Polygon([(189.7,301.7),(194.55,301.95),(194.3,309.6),(189.45,309.35)]),
    Polygon([(201.35,288.0),(209.65,287.1),(210.2,291.65),(201.9,292.55)]),
])
a = 0.0012973094
b = -0.0084729829
c = 0.0084728164
d = 0.001296584
X = -27.00800104
Z = -33.37263659
def uv(q):
    x, z = (q[0] - X, q[1] - Z)
    return (round((d * x - b * z) / (a * d - b * c), 5), round((-c * x + a * z) / (a * d - b * c), 5))
def plate_ring(q):
    return [uv(p) for p in q]
def shape(poly):
    return Polygon(plate_ring(poly[0]), [plate_ring(r) for r in poly[1:]]).buffer(0)
world = {k: [shape(o) for o in v] for k, v in source_parcels.items()}
def polygons(g):
    return [p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon' and p.area > 1e-06]
def scene(u, v):
    return [round(X + a * u + b * v, 6), round(Z + c * u + d * v, 6)]
def pack(poly):
    return [[scene(u, v) for u, v in list(r.coords)[:-1]] for r in [poly.exterior, *poly.interiors]]
over = {}
vertices = []
indices = {}
index = {}
shoulder_elevations = {}
def emit(points, color, face=None):
    ids = []
    if face is None and Polygon([(u, v) for u, h, v in points]).exterior.is_ccw:
        points = points[::-1]
    for u, y, v in points:
        key = (round(u, 3), round(v, 3), round(y, 6))
        if color == 'shoulder':
            # Inward normals can meet behind a convex curb. At a junction the
            # earlier strip owns the surface, including the grade at its edge.
            # Keep sub-millimetre variations at real curb-cap transitions.
            xy = key[:2]
            previous = shoulder_elevations.setdefault(xy, key[2])
            if previous - key[2] > .00001:
                key = (*xy, previous)
        if key not in index:
            index[key] = len(vertices)
            vertices.append(key)
        ids.append(index[key])
    if len(set(ids)) == 3:
        indices.setdefault(color, []).extend(ids)
def fill(poly, height, color):
    for part in polygons(poly):
        for tri in get_parts(constrained_delaunay_triangles(part)):
            if tri.area < 1e-05:
                continue
            pts = list(tri.exterior.coords)[:3]
            emit([(u, height(u, v), v) for u, v in pts], color)
def const(h):
    return lambda u, v: h
# Municipal tree positions are independent of the curb. A single inventory
# width is known; fit a square wherever it fits behind the intact stone cap.
# By partitioning the original polygons the earth inherits the actual slope.
ginkgos = read('fremont-ginkgos')
stem_points = [Point(uv(row[1:3])) for row in ginkgos]
beds = unary_union([box(pt.x-half, pt.y-half, pt.x+half, pt.y+half)
                    for row, pt in zip(ginkgos, stem_points)
                    for half in [row[4]*.3048*7/2]])
stem_grades = [None]*len(stem_points)
def plant_cutouts(poly, height):
    if not poly.intersects(beds):
        return poly
    soil = poly.intersection(beds)
    fill(soil, height, 'soil')
    for i, pt in enumerate(stem_points):
        if soil.covers(pt):
            stem_grades[i] = round(height(pt.x, pt.y), 7)
    return poly.difference(beds)

# Ground-wall lines on the registered Foundry plate: the street corners are
# (32,134) and (30,312). The First Street ends of the Howard walls are
# (-394,132) and (-393,311), and the far corner on Fremont is (27,893).
def north_howard_wall(u):
    return 134 + (u - 32) * 2 / 426

def south_howard_wall(u):
    return 312 + (u - 30) / 423

def south_fremont_wall(v):
    return 30 - 3 * (v - 312) / 581

# End the corner's own straight profile just before it meets municipal
# face 3812709, leaving space to match the actual cut section of that face.
# Its buffered back edge is a sidewalk boundary, not another curb.
howard_join_u = 445
def interpolate_u(a, b, u):
    fraction = (u-a[0])/(b[0]-a[0])
    return (u, a[1]+fraction*(b[1]-a[1]), a[2]+fraction*(b[2]-a[2]))

def finish_howard_walk(start, end, limit, sidewalk):
    # Mirror the road, face, stone cap and apron from curb-survey.ts at
    # the packed end station. All offsets are normal to the municipal line.
    path = next(path for source, _, path in read('curb-survey')['lines'] if source == 3812709)
    def municipal_section(row):
        x, z, nx, nz, raised = row
        top = .0315+raised*.1524*.06
        return [(u, h, v) for offset,h in [( .037,.032),(.0023,.0315),(0,top),(-.011,top),(-.031,.0451)]
                for u,v in [uv([x+offset*nx,z+offset*nz])]]
    city = municipal_section(path[-1])
    city_next = municipal_section(path[-2])
    # First section is the cross-section the corner actually emitted at
    # its clip, including the slight angle of its sidewalk-side boundary.
    corner = [interpolate_u(a,b,howard_join_u) for a,b in zip(start,end)]
    corner = [corner[0], *corner]
    for i,material in enumerate(['gutter','face','cap','shoulder']):
        a,b = corner[i:i+2]
        c,d = city[i:i+2]
        emit([a,b,d],material,True if material=='face' else None)
        emit([a,d,c],material,True if material=='face' else None)
    # The municipal strip owns the remainder through the paystation. Only
    # pave behind it; ease the 1.7 mm shoulder-to-sidewalk offset inward.
    last = interpolate_u(city[-1],city_next[-1],limit)
    for a,b in zip([corner[-1],city[-1]],[city[-1],last]):
        left,right = a,b
        for y in [max(a[2],b[2])+7,311]:
            upper_left,upper_right=(a[0],.045,y),(b[0],.045,y)
            emit([left,right,upper_right],'walk')
            emit([left,upper_right,upper_left],'walk')
            left,right=upper_left,upper_right
    # Immediately beyond the packed seam the original rounded sidewalk
    # misses the municipal apron by 6–8 mm. Bridge up to the next actual
    # curb station; the existing level slab owns the rest of the sidewalk.
    seam = []
    for u,h,v in [last,city_next[-1]]:
        section = LineString([(u,v-.25),(u,v+.25)])
        edge = sidewalk.boundary.intersection(section)
        seam.append(((u,h,v), (edge.x,.045,edge.y)))
    (a,b),(c,d) = seam
    emit([a,c,d],'walk')
    emit([a,d,b],'walk')

for side, wi, ci, lo, hi in [('west', 224, 350, -16, 90), ('east', 226, 349, 165, 494)]:
    clip = box(lo, 285, hi, 790.5)
    for k in ['sidewalk' + str(wi), 'curb' + str(ci)]:
        # Preserve untouched components in their original order.
        over[k] = [pack(poly) for p in world[k] for poly in polygons(p.difference(clip))]
    patch = unary_union(world['sidewalk' + str(wi)] + world['curb' + str(ci)]).intersection(clip)
    if side == 'east':
        patch = patch.union(unary_union([box(198, 311, 206, 790.5), box(199, 305.5, 494, 311)]))
    else:
        fremont_walk = Polygon([(30,312),(40,312),(40,790.5),(south_fremont_wall(790.5),790.5)])
        corner_walk = Polygon([(lo,308.7),(40,308.7),(40,312),(30,312),(lo,south_howard_wall(lo))])
        patch = patch.union(unary_union([fremont_walk,corner_walk]))
    outer = max(polygons(patch), key=lambda p: p.area)
    ring = list(outer.exterior.coords)[:-1]
    # Find outer street-facing path between its two clipped ends.
    ends = [i for i, (u, v) in enumerate(ring) if abs(u - (lo if side == 'west' else hi)) < 0.0001]
    start = min(ends, key=lambda i: ring[i][1])
    ends = [i for i, (u, v) in enumerate(ring) if abs(v - 790.5) < 0.0001]
    end = (max if side == 'west' else min)(ends, key=lambda i: ring[i][0])
    n = len(ring)
    paths = []
    for direction in [-1, 1]:
        p = [ring[start]]
        j = start
        while j != end:
            j = (j + direction) % n
            p.append(ring[j])
        paths.append(p)
    path = next((p for p in paths if all((v < 790.49 for u, v in p[1:-1])) and all((abs(u - (lo if side == 'west' else hi)) > 0.001 for u, v in p[1:-1]))))
    if side == 'east':
        # The first four controls follow the Howard-side lip, the last four tie
        # back into the straight Fremont curb. The corner behind the car is fitted
        # between the visible yellow rectangles and the adjoining straight edges.
        old = LineString(path)
        near = old.interpolate(old.project(Point(258, 291))).coords[0]
        far = old.interpolate(old.project(Point(189.4, 365))).coords[0]
        n0 = next((i for i, p in enumerate(path) if p[0] < 258))
        n1 = next((i for i, p in enumerate(path) if p[1] > 365))
        middle=[near,(240,287.6),(222,286.4),(212,285.65),(206,286.10),
                                        (200,286.85),(196,288.45),(192.5,291.4),(189.6,295.3),
                                        (188.25,299.4),(188.05,304.1),(188.15,309.6),(187.9,317.4),
                                        (188.5,336),far]
        delta = Polygon([near, *path[n0:n1], far, *reversed(middle[1:-1])]).buffer(0)
        outer = outer.union(delta)
        path = [*path[:n0], *middle, *path[n1:]]
        # Clip only the local street face. Start with Natoma's municipal
        # remainder so the separated crossing on the same road parcel is preserved.
        road = read('natoma-landings')['remainder']['street78']
        road_cut = outer.intersection(box(164, 280, 259, 365))
        over['street78'] = [pack(r) for part in road for r in polygons(shape(part).difference(road_cut))]
    axis = LineString(path)
    original = [axis.project(Point(pt)) for pt in path]
    centers = [axis.project(Point(pt)) for pt in ([(33.3, 293.2), (52.5, 309.7)] if side == 'west' else [(205.8, 289.8), (192.0, 305.65)])]
    half_mouth = 6.8 if side == 'east' else 4.2
    flare = 5.8 if side == 'east' else 4.8
    stations = sorted(set(original + [q + delta for q in centers for delta in [-half_mouth - flare, -half_mouth, half_mouth, half_mouth + flare]]))
    def normal(i):
        x0, y0 = path[i]
        x1, y1 = path[i + 1]
        dx, dy = (x1 - x0, y1 - y0)
        length = math.hypot(dx, dy)
        sign = 1 if side == 'west' else -1
        return (-dy / length * sign, dx / length * sign)
    def section(s):
        i = min(len(path) - 2, bisect.bisect_right(original, s) - 1)
        u, v = axis.interpolate(s).coords[0]
        nx, ny = normal(i)
        if i > 0 and abs(s - original[i]) < 1e-06:
            ax, ay = normal(i - 1)
            factor = 1 + ax * nx + ay * ny
            nx, ny = ((nx + ax) / factor, (ny + ay) / factor)
        q = min(1, max(0, (min((abs(s - p) for p in centers)) - half_mouth) / flare))
        top = 0.03145 + q * 0.00925
        rear = 2.8 + (1 - q) * 12.0
        return [(u, 0.031, v), (u, top, v), (u + 1.55 * nx, top, v + 1.55 * ny), (u + rear * nx, 0.045, v + rear * ny)]
    # A single grade field for the convex 215 corner keeps the two ramps
    # continuous where their inward station normals converge.
    cap_back = [section(s)[2] for s in stations]
    gutter_axis = LineString([(u, v) for u, h, v in cap_back])
    gutter_stations = [gutter_axis.project(Point(u, v)) for u, h, v in cap_back]
    def corner_grade(u, v):
        pt = Point(u, v)
        at = gutter_axis.project(pt)
        i = max(0, min(len(stations) - 2, bisect.bisect_right(gutter_stations, at) - 1))
        length = gutter_stations[i + 1] - gutter_stations[i]
        t = (at - gutter_stations[i]) / length if length > 1e-06 else 0
        h = cap_back[i][1] + t * (cap_back[i + 1][1] - cap_back[i][1])
        raised = max(0, min(1, (h - 0.03145) / 0.00925))
        run = 1.25 + (1 - raised) * 12
        return h + (0.045 - h) * min(1, gutter_axis.distance(pt) / run)
    repaired = []
    first_station = axis.project(Point(240, 287.6))
    last_station = axis.project(Point(188.5, 336))
    covered = []
    level_joins = []
    profile_stations = stations
    if side == 'east':
        join = axis.intersection(LineString([(howard_join_u,285),(howard_join_u,301)]))
        seat = axis.project(join)
        profile_stations = [seat, *[station for station in stations if station > seat]]
        finish_howard_walk(section(seat),section(profile_stations[1]),hi,unary_union(world["sidewalk"+str(wi)]))
    for start, end in zip(profile_stations, profile_stations[1:]):
        first_section, last_section = (section(start), section(end))
        # Winding gives outward-facing vertical road side for each side's travel.
        for tri in [[first_section[0], last_section[1], last_section[0]], [first_section[0], first_section[1], last_section[1]]]:
            emit(tri if side == 'west' else tri[::-1], 'face', True)
        in_repair = side == 'east' and first_station - 0.0001 <= start and (end <= last_station + 0.0001)
        if in_repair:
            if not repaired:
                repaired.append(first_section)
            repaired.append(last_section)
        for j in [1, 2]:
            if j == 2 and in_repair:
                continue
            pts = [first_section[j], last_section[j], last_section[j + 1], first_section[j + 1]]
            for ids in [(0, 1, 2), (0, 2, 3)]:
                facet = [pts[k] for k in ids]
                foot = Polygon([(u, v) for u, h, v in facet])
                if foot.area < 1e-05:
                    continue
                r = foot.intersection(outer)
                if side == 'east' and start == profile_stations[0]:
                    r = r.intersection(box(lo,285,howard_join_u,790.5))
                # A later normal can fold back across several short stations.
                # Clip against every previously owned footprint on this curb.
                if covered:
                    r = r.difference(unary_union(covered))
                triCoords = [(u, v) for u, h, v in facet]
                h0 = facet[0][1]
                u0, v0 = triCoords[0]
                du1, dv1 = (triCoords[1][0] - u0, triCoords[1][1] - v0)
                du2, dv2 = (triCoords[2][0] - u0, triCoords[2][1] - v0)
                denom = du1 * dv2 - du2 * dv1
                # Where two inset curb profiles fold together, the clipped
                # shoulder can acquire a new vertex midway along an earlier
                # level rear edge. Carry that edge's grade through the T
                # junction so the adjacent walk and shoulder meet flush.
                joins = [line for line in level_joins if j == 2 and line.distance(r) < 1e-7]
                def grade(u, v):
                    if joins and any(line.distance(Point(u, v)) < 1e-7 for line in joins):
                        return .045
                    return h0 + ((u - u0) * dv2 - (v - v0) * du2) / denom * (facet[1][1] - h0) + (du1 * (v - v0) - dv1 * (u - u0)) / denom * (facet[2][1] - h0)
                if not r.is_empty:
                    apron = 'warning' if j == 2 and min((abs((start + end) / 2 - p) for p in centers)) <= 4.2 else 'shoulder'
                    if apron == 'warning' and side == 'west':
                        # Short ochre detectable strip just behind the curb, not a yellow full ramp.
                        band = axis.buffer(5.7).difference(axis.buffer(1.7))
                        fill(r.intersection(band), grade, apron)
                        fill(r.difference(band), grade, 'shoulder')
                    else:
                        if j == 1:
                            fill(r, grade, 'cap')
                        else:
                            fill(plant_cutouts(r, grade), grade, 'shoulder')
                    if side == 'west' and j == 2:
                        rear = LineString([(pts[k][0], pts[k][2]) for k in (2, 3)])
                        join = r.buffer(1e-8).intersection(rear)
                        if join.length > 1e-6:
                            level_joins.append(join)
                    covered.append(r)
    if repaired:
        back = [(row[2][0], row[2][2]) for row in repaired]
        tail = repaired[-1][3]
        head = repaired[0][3]
        boundary = Polygon([*back, (tail[0], tail[2]), (222, 336), (240, 315), (head[0], head[2])])
        interior = boundary.intersection(outer).difference(unary_union(covered))
        # At a tight convex corner the two ramps meet inside the radius of the
        # turn. Triangulate the shared apron once, with a continuous grade field.
        # The grid samples the slope, not individual detectable domes.
        spacing = 4
        for u in range(184, 244, spacing):
            for v in range(280, 340, spacing):
                cell = interior.intersection(box(u, v, u + spacing, v + spacing))
                if cell.is_empty:
                    continue
                for tri in get_parts(constrained_delaunay_triangles(cell)):
                    if tri.area < 1e-05:
                        continue
                    (x0, y0), (x1, y1), (x2, y2) = list(tri.exterior.coords)[:3]
                    h0, h1, h2 = (corner_grade(x, y) for x, y in [(x0, y0), (x1, y1), (x2, y2)])
                    det = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
                    dx = ((h1 - h0) * (y2 - y0) - (h2 - h0) * (y1 - y0)) / det
                    dy = ((h2 - h0) * (x1 - x0) - (h1 - h0) * (x2 - x0)) / det
                    def plane(x, y):
                        return h0 + (x - x0) * dx + (y - y0) * dy
                    fill(tri.intersection(east_panels), plane, 'warning')
                    fill(tri.difference(east_panels), plane, 'shoulder')
        covered.append(interior)
    flat = outer.difference(unary_union(covered))
    if side == 'east':
        flat = flat.intersection(box(lo,285,howard_join_u,790.5))
    # A narrow scored joint separates real concrete panels across the approach sidewalk.
    joints = unary_union([box(lo, v - 0.1, hi, v + 0.1) for v in range(334, 791, 22)])
    # Remove paving scores within the planting plots.
    flat = plant_cutouts(flat, const(0.045))
    fill(flat.intersection(joints), const(0.045), 'joint')
    fill(flat.difference(joints), const(0.045), 'walk')
# The Foundry I ground returns also identify a slim missing strip behind the
# opposite sidewalk. Add only the actual gap outside that municipal plan.
nw = unary_union([box(32, -200, 45, 140),
                  Polygon([(-16,north_howard_wall(-16)),(32,134),(45,134),(45,146),(-16,146)])]).difference(unary_union(world['sidewalk223']))
fill(nw, const(0.045), 'walk')
# The Howard frontages meet the First Street plaza aprons at their eastern
# edges. Cut the infill against BOTH adjoining municipal sidewalk parcels.
# Use the registered wall plane as the other boundary; the rendered portals
# own all paving inside the wall. Coordinates match foundry-plaza-apron.ts.
def foundry_wall_walk(outline, city_indices, apron_end=None):
    uncovered = Polygon(outline)
    for wi in city_indices:
        original = overrides.get('sidewalk', {}).get(str(wi), [parcels['sidewalk'][wi]])
        for part in original:
            uncovered = uncovered.difference(shape(part))
    if apron_end:
        # The plaza sill is 23 mm higher than its sidewalk edge. Match the
        # existing apron at the seam, easing back to level within one metre.
        u, sill, street = apron_end
        transition = uncovered.intersection(box(u, 100, u + 7, 330))
        def apron_grade(x, v):
            fraction = min(1, max(0, (v - street) / (sill - street)))
            return .045 + .023 * .06 * fraction * max(0, 1 - (x - u) / 7)
        fill(transition, apron_grade, 'walk')
        uncovered = uncovered.difference(transition)
    fill(uncovered, const(.045), 'walk')

# Toward First, the prior corner strips end at u=-16. The north wall
# runs from (32,134) to (-394,132); the south from (30,312) to (-393,311).
foundry_wall_walk([(-372.65, north_howard_wall(-372.65)), (-16, north_howard_wall(-16)),
                   (-16, 149), (-372.65, 149)], [220, 223], (-372.65, 132, 143.02141))
foundry_wall_walk([(-371.65044, south_howard_wall(-371.65044)), (-16, south_howard_wall(-16)),
                   (-16, 302), (-371.65044, 302)], [221, 224], (-371.65044, 311.13774, 306.66099))
# Along Fremont, the previously graded strip stops short of the southern
# corner of 405. Its measured street wall terminates at (27,893).
foundry_wall_walk([(south_fremont_wall(790.5), 790.5), (41, 790.5), (41, 893), (27, 893)], [224])

# Northern returns. CRIS 25027/25028 and 25024/49290 establish both
# crossings per corner. Three warnings register in both city orthophotos.
# The fourth (Town Hall toward Howard) is fitted to the crossing and curb.
# Keep their civic streetward outlines.
# Heights and flares are fits. Work only in the two bounded corner patches.
north_sites=[
    ('west',223,347,(16,112,85,179),[(60.0,141.5,4.8,8.4,-3),(40.0,157.0,8.2,4.6,-6)]),
    ('east',225,346,(155,108,255,175),[(174.0,143.0,5.6,8.2,-28),(204.0,156.5,8.0,4.2,0)]),
]
for side,wi,ci,extent,panels in north_sites:
    clip=box(*extent)
    walk=world['sidewalk'+str(wi)][0]
    curb=world['curb'+str(ci)][0]
    for kind,idx in [('sidewalk',wi),('curb',ci)]:
        key=kind+str(idx)
        # Only the local component changes. The Beale end of 346 stays exact.
        original=read('natoma-landings')['remainder'][key]
        over[key]=[]
        for part in original:
            plan=shape(part)
            if plan.disjoint(clip):
                over[key].append(part)
            else:
                over[key].extend(pack(p) for p in polygons(plan.difference(clip)))
    outer=walk.union(curb).intersection(clip)
    ring=list(outer.exterior.coords)[:-1]
    start=max((i for i,p in enumerate(ring) if abs(p[1]-extent[1])<.001),
              key=lambda i:ring[i][0]*(1 if side=='west' else -1))
    bound=extent[0] if side=='west' else extent[2]
    end=max((i for i,p in enumerate(ring) if abs(p[0]-bound)<.001),key=lambda i:ring[i][1])
    for direction in [1,-1]:
        path=[ring[start]];i=start
        while i!=end:
            i=(i+direction)%len(ring);path.append(ring[i])
        if all(abs(p[0]-bound)>.001 and abs(p[1]-extent[1])>.001 for p in path[1:-1]):
            break
    axis=LineString(path)
    centers=[axis.project(Point(u,v)) for u,v,_,_,_ in panels]
    pads=unary_union([rotate(box(u-w/2,v-h/2,u+w/2,v+h/2),angle,origin=(u,v))
                      for u,v,w,h,angle in panels])
    # Crosswalk-grade lip (~7.5 mm) and exposed stone (~16 cm) use the
    # southern fit. Each apron spreads longitudinally into two flared wings.
    def grade(u,v):
        pt=Point(u,v);along=axis.project(pt);across=axis.distance(pt)
        q=min(1,max(0,(min(abs(along-c) for c in centers)-4.65)/6))
        height=.03145+.00925*q
        run=2.8+(1-q)*16
        lift=min(1,max(0,(across-1.55)/(run-1.55)))
        surface=height+(.045-height)*lift
        # Return to the pre-existing flat cap at the longitudinal cut ends.
        tie=max(0,1-min(along,axis.length-along)/5)
        if tie:
            if curb.distance(pt)<.001:return (1-tie)*surface+tie*.049
            return (1-tie)*surface+tie*.045
        return surface
    # Node all paint/stone boundaries with the sampling grid. This makes
    # the warning fields part of the same pavement, including their edges.
    boundaries=[outer.boundary,curb.boundary.intersection(outer),pads.boundary.intersection(outer)]
    u0,v0,u1,v1=extent
    for u in range(u0+3,u1,3):boundaries.append(LineString([(u,v0),(u,v1)]).intersection(outer))
    for v in range(v0+3,v1,3):boundaries.append(LineString([(u0,v),(u1,v)]).intersection(outer))
    # Flat back landings beyond the slope do not need an interior grid.
    detail=axis.buffer(21,quad_segs=6)
    boundaries=[*boundaries[:3],detail.boundary.intersection(outer),*(g.intersection(detail) for g in boundaries[3:])]
    offsets={k:len(indices.get(k,[])) for k in ['northWarning','cap','shoulder']}
    for cell in polygonize(unary_union(boundaries)):
        inside=cell.representative_point()
        if not outer.covers(inside):continue
        warning=pads.covers(inside)
        fill(cell,grade,'northWarning' if warning else 'cap' if curb.covers(inside) else 'shoulder')
    # Extrude each streetward boundary edge of the finished triangular
    # mesh itself: reconstructed line intersections lose short nearly
    # collinear edges on the municipal curve after coordinate rounding.
    edge_count={}
    for kind,offset in offsets.items():
        tris=indices[kind][offset:]
        for i in range(0,len(tris),3):
            ia,ib,ic=tris[i:i+3]
            for edge in [(ia,ib),(ib,ic),(ic,ia)]:
                key=tuple(sorted(edge));edge_count[key]=edge_count.get(key,0)+1
    for (ia,ib),count in edge_count.items():
        if count!=1:continue
        x,v,h=vertices[ia];u,w,j=vertices[ib]
        p,q=Point(x,v),Point(u,w)
        if max(axis.distance(pt) for pt in [p,q,Point((x+u)/2,(v+w)/2)])>.0012:continue
        if axis.project(p)>axis.project(q):x,u,v,w,h,j=u,x,w,v,j,h
        lo=(x,.031,v);hi=(x,h,v);end_lo=(u,.031,w);end_hi=(u,j,w)
        for t in [[lo,end_hi,end_lo],[lo,hi,end_hi]]:
            emit(t if side=='west' else t[::-1],'face',True)
    # Retain the southern arc, Natoma mouth, and all unrelated street pieces.
    road=over['street78']
    over['street78']=[pack(r) for part in road for r in polygons(shape(part).difference(outer))]
payload = {'source': '2024 SF 8 cm orthophoto and city survey; Fremont/Howard corner returns. Local coordinates are seven pixels/metre.', 'remainder': over, 'vertices': vertices, 'faces': indices}
assert all(h is not None for h in stem_grades)
payload['ginkgoGrades'] = stem_grades
# The existing north signal shafts remain vertical. Generate their nine
# sole elevations against these very triangles, including the cylinder's
# center and its eight rim vertices. The fixtures retain their plan seats.
def sole_height(x,z):
    u,v=uv((x,z))
    for kind in ['shoulder','cap','northWarning']:
        ids=indices[kind]
        for i in range(0,len(ids),3):
            p,q,r=[vertices[j] for j in ids[i:i+3]]
            if not min(p[0],q[0],r[0])<=u<=max(p[0],q[0],r[0]):continue
            if not min(p[1],q[1],r[1])<=v<=max(p[1],q[1],r[1]):continue
            tri=Polygon([p[:2],q[:2],r[:2]])
            if not tri.covers(Point(u,v)):continue
            dx,dy=q[0]-p[0],q[1]-p[1];ex,ey=r[0]-p[0],r[1]-p[1]
            denom=dx*ey-dy*ex
            return round(p[2]+((u-p[0])*ey-(v-p[1])*ex)/denom*(q[2]-p[2])
                          +(dx*(v-p[1])-dy*(u-p[0]))/denom*(r[2]-p[2]),8)
    raise ValueError(('unseated pole',u,v))
soles={}
for site,u,v in [('ne',391,140),('nw',266,135)]:
    x=-28.766041+.001297019*(u-455)-.008473203*(v-245)
    z=-30.979132+.008473203*(u-455)+.001297019*(v-245)
    soles[site]=[sole_height(x,z)]+[sole_height(x+.0075*math.sin(i*math.pi/4),z+.0075*math.cos(i*math.pi/4)) for i in range(8)]
payload['northPoleSoles']=soles
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--output', type=Path, default=BASE / 'fremont-approach-curbs.json')
dst = parser.parse_args().output
dst.write_text(json.dumps(payload, separators=(',', ':')) + '\n')
print('verts/triangles', len(vertices), sum(map(len, indices.values())) // 3, 'bytes', dst.stat().st_size)
