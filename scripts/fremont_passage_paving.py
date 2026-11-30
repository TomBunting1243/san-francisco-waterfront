"""Fremont roadway and Grand Hall sidewalk beneath the transit center.

Local coordinates are metres. Planning's 2010 street section gives a 51-foot
road and a roughly 14-foot west walk. The middle tangent is a section fit.
The two end returns meet the adjoining surveyed Minna and Natoma pavements.
"""
from math import cos, sin, pi
from shapely import Polygon, LineString, Point, box, get_parts, union_all

# Replace the municipal corner only on the station side of Natoma. Its old
# west curb followed the edge of the unsurveyed area under the elevated deck.
natoma_cut = box(-12.1, 23.45, -4.30, 30.56)
passage_domain = union_all([box(-17.58,-27,-4.65,30.56), natoma_cut])
# First floor of the recessed Grand Hall meets the sidewalk at its front.
hall_floor = box(-25,-13,-15,13)

def street_passage(domain, fill, tri):
    # (s, d), running toward Natoma. The road is east of the long tangent.
    edge = [(-4.71,-27),(-4.71,-25.16),(-4.94,-24.05),(-5.62,-22.75),
            (-8.52,-19.65),(-9.31,-18.48),(-9.60,-17)]
    edge += [(-9.60,d) for d in [-5,-3.4,-2.17,4.37,5.6,7,17,23,28.1]]
    # Fit the turn into the existing north side of Natoma. The actual radius
    # is unidentified. The two ends match the installed street dishes.
    edge += [(-11.98+2.38*cos(i*pi/16),28.1+2.38*sin(i*pi/16)) for i in range(1,9)]
    edge.append((-12.1,30.482))
    path = LineString(edge)
    walk = Polygon([(-17.58,-27),*edge,(-17.58,30.482)]).intersection(domain).difference(hall_floor)
    # A narrow concrete lip belongs to the sidewalk surface. Tessellate its
    # top separately to retain the junction after the street tile is batched.
    lip = path.buffer(.22,cap_style='flat',join_style='round').intersection(walk)
    def curb_height(d):
        if -2.17 <= d <= 4.37: return 0.
        if -3.4 < d < -2.17: return .15*(-2.17-d)/1.23
        if 4.37 < d < 5.6: return .15*(d-4.37)/1.23
        blend = max(0., min(1., (-18.-d)/7.16), min(1.,(d-24.)/6.48))
        return .15+.15*blend

    # Use planar facets for the crossing throat and side flares. This keeps
    # wheels, feet, paint and shadows on a single physical surface.
    rest=walk
    for a,b in zip(edge,edge[1:]):
        d0,d1=a[1],b[1]
        if not (-3.4 <= d0 < d1 <= 5.6): continue
        for corners in [
            [(a[0],d0,curb_height(d0)),(b[0],d1,curb_height(d1)),(b[0]-1.8,d1,.15)],
            [(a[0],d0,curb_height(d0)),(b[0]-1.8,d1,.15),(a[0]-1.8,d0,.15)]]:
            (x,y,z),(X,Y,Z),(u,v,w)=corners
            det=(X-x)*(v-y)-(Y-y)*(u-x)
            dx=((Z-z)*(v-y)-(w-z)*(Y-y))/det
            dy=((X-x)*(w-z)-(u-x)*(Z-z))/det
            grade=lambda s,d: z+(s-x)*dx+(d-y)*dy
            area=Polygon([(s,d) for s,d,h in corners]).intersection(rest)
            fill(area.intersection(lip),'walkLip',grade)
            fill(area.difference(lip),'walk',grade)
            rest=rest.difference(area)

    def walk_height(s,d):
        # Match the doorway slab (13cm) and the municipal sidewalk (23cm).
        near_hall=max(0.,min(1.,(-11.4-s)/3.6))
        transition=max(0.,min(1.,(-17-d)/8),min(1.,(d-17)/8))
        return .15-.02*near_hall+(.233333-.15+.02*near_hall)*transition

    # Section breaks preserve a level curb through the underpass and an
    # even slope back to the doorway. Ramp slope breaklines are already cut.
    def lip_height(s,d):
        t=min(1.,path.distance(Point(s,d))/.22)
        return curb_height(d)*(1.-t)+walk_height(s,d)*t

    stations=sorted({-28.,-25.,-18.,17.,24.,25.,31.,*(d for _,d in edge)})
    for d0,d1 in zip(stations,stations[1:]):
        strip=rest.intersection(box(-20,d0,0,d1))
        for s0,s1 in [(-20,-15),(-15,-11.4),(-11.4,0)]:
            surface=strip.intersection(box(s0,d0,s1,d1))
            fill(surface.difference(lip),'walk',walk_height)
            fill(surface.intersection(lip),'walkLip',lip_height)

    for a,b in zip(edge,edge[1:]):
        visible=LineString([a,b]).intersection(domain)
        for piece in get_parts(visible):
            if piece.geom_type!='LineString' or piece.length<.001: continue
            A,B=piece.coords[0],piece.coords[-1]
            lo,hi=curb_height(A[1]),curb_height(B[1])
            if max(lo,hi)<=0: continue
            # Outward (+s on the long tangent) visible from the carriageway.
            tri('walkFace',[(*A,0),(*A,lo),(*B,hi)])
            tri('walkFace',[(*A,0),(*B,hi),(*B,0)])
    return walk
