"""Build Fremont approach and Howard east-block paint from 2024 SF 8 cm imagery.

Input units are pixels at 7 px/m with image right at 45 degrees from north.
(245,245) = 37.78932357434, -122.39498414125. Intersection paint has been
registered independently from the Beale crossing at the far end of the block.
Natoma's eight stripes and incoming stop line use the same plate coordinates.
The 2024 municipal tile 20/167784/405242 resolves their staggered ends; a
tree shadow obscures the northern tip of the fourth stripe. Its tip follows
the adjacent ends. The stop line ends at the limits of its visible paint.
"""
import json
from pathlib import Path

from shapely import LineString, Polygon, constrained_delaunay_triangles, union_all
from shapely.affinity import affine_transform
from shapely.geometry import box

from road_paint_surface import BASE, road_paint_surface

TRACES = Path(__file__).with_name('fremont-marking-traces.json')
# The six coefficients fit the city's local scene grid to the rectified photo.
PLATE_TO_SCENE = [.0012973094, -.0084729829, .0084728164, .0012965840,
                  -27.00800104, -33.37263659]

# Same local metre frame as the station mesh, aligned toward Beale / Howard.
EX=.15135
EZ=(1-EX**2)**.5
STATION_TO_SCENE=[.06*EX,-.06*EZ,.06*EZ,.06*EX,-22.938495,-32.902787]

def restored_markings():
    # TJPA June 2019, p7 (Apr 26). In the 920x615 crop, the line of short
    # separators converges near (474,284). The staggered tips near (350,592)
    # and (648,566) match Natoma bars 5/6. An eye of 1.62 m, focal length
    # ~775 px and far portal hem at d~-24 give this inverse road-plane fit.
    # This reprojects their measured center tips within ~15 image pixels.
    # Allow ~2 m along Fremont, ~0.8 m across it. The left word is clipped:
    # its remaining strokes repeat the two fully legible adjacent stencils.
    def station(x,y):
        return -.13+1.62*(x-474)/(y-284),34.2-1255.5/(y-284)
    top=station(0,375)[1]
    bottom=station(0,405)[1]
    K=[(0,0),(.18,0),(.18,.44),(.56,0),(.78,0),(.35,.5),(.79,1),(.56,1),(.18,.58),(.18,1),(0,1)]
    E=[(0,0),(.70,0),(.70,.10),(.18,.10),(.18,.44),(.62,.44),(.62,.54),(.18,.54),(.18,.90),(.70,.90),(.70,1),(0,1)]
    P=[(0,0),(.54,0),(.71,.07),(.71,.43),(.55,.51),(.18,.51),(.18,1),(0,1)]
    P_hole=[(.18,.10),(.48,.10),(.54,.13),(.54,.38),(.48,.41),(.18,.41)]
    for x in [-4,293,603]:
        center=station(x,390)[0]
        for glyph,start in zip([Polygon(K),Polygon(E),Polygon(E),Polygon(P,[P_hole])],[0,.86,1.66,2.46]):
            yield affine_transform(glyph,[.83,0,0,bottom-top,center+(start-1.585)*.83,top])
    # Short rectangular lane separators trace only the visible pale marks;
    # their lengths foreshorten sharply between the camera and the portal.
    for x,y in [(374,548),(407,465),(426,422),(439,392),(451,368),(457,352),(98,422),(166,392),(219,369)]:
        s,d=station(x,y)
        yield box(s-.065,d-.16,s+.065,d+.16)

def island_crossing():
    # Exhibit A, p98 (1314 x 1700), uses the same registered image-to-plaza
    # fit as import-fremont-bus-plaza.py. The bars narrow at the west curb.
    def point(x,y):
        return 5.9+(1334-y)/10.85,-25.130875576+(x-333)*(28+25.130875576)/596
    for y,right in [(1338,662),(1355,662),(1371,662),(1387,662),(1403,662),
                    (1420,662),(1436,661),(1452,657),(1468,636)]:
        yield Polygon([point(590,y-2.4),point(right,y-2.4),point(right,y+2.4),point(590,y+2.4)])

def plaza_surface():
    # Public street and plaza meshes own different portions of the road.
    # A municipal parcel can be cut back when the registered crossing is rebuilt.
    plaza=json.loads((BASE/'fremont-bus-plaza.json').read_text())
    faces=plaza['faces']
    drivable=[]
    for kind in ['street','apron']:
        ids=faces.get(kind,[])
        drivable.extend(Polygon([plaza['vertices'][j][:2] for j in ids[i:i+3]])
                        for i in range(0,len(ids),3))
    surface=affine_transform(union_all(drivable),STATION_TO_SCENE)
    replaced=[surface]
    originals=json.loads((BASE/'survey-blocks.json').read_text())['streets']
    overrides=json.loads((BASE/'curb-survey.json').read_text())['overrides']
    previous=json.loads((BASE/'natoma-landings.json').read_text())['remainder']
    previous.update(json.loads((BASE/'fremont-approach-curbs.json').read_text())['remainder'])
    for key,pieces in plaza.get('remainder',{}).items():
        kind=key.rstrip('0123456789')
        i=key[len(kind):]
        old=previous.get(key,overrides.get(kind,{}).get(i,[originals[kind][int(i)]]))
        original=union_all([Polygon(shell,holes) for shell,*holes in old])
        retained=union_all([Polygon(shell,holes) for shell,*holes in pieces])
        replaced.append(original.difference(retained))
    return surface,union_all(replaced)

def build():
    records = json.loads(TRACES.read_text())
    inks = {color: [] for color in ('white', 'green', 'yellow')}
    for record in records:
        points = record['points']
        width = record.get('width')
        plate = (LineString(points).buffer(width / 2, cap_style='flat', join_style='mitre')
                 if width else Polygon(points))
        inks[record['color']].append(affine_transform(plate, PLATE_TO_SCENE))
    passage=union_all([*restored_markings(),*island_crossing()])
    scene_passage=affine_transform(passage,STATION_TO_SCENE)
    inks['white'].append(scene_passage)
    inks = {color: union_all(shapes) for color, shapes in inks.items()}
    # Cut the white pocket edges out of the green before triangulation.
    inks['green'] = inks['green'].difference(inks['white'])
    inks['yellow'] = inks['yellow'].difference(inks['white'])
    bounds = box(*union_all(list(inks.values())).buffer(.06).bounds)
    clip = road_paint_surface(bounds, bounds)
    plaza,changed=plaza_surface()
    batches = []
    for color, surface in inks.items():
        vertices, index, faces = [], {}, []
        def vertex(p):
            key = tuple(p)
            if key not in index:
                index[key] = len(vertices)
                vertices.append([p[0], p[2], p[1]])
            return index[key]
        triangles=clip(surface.difference(changed))
        if color=='white':
            region=scene_passage.intersection(plaza)
            for t in constrained_delaunay_triangles(region).geoms:
                if t.area>1e-8:
                    triangles.append([[round(x,6),round(z,6),.03124] for x,z in list(t.exterior.coords)[:3]])
        for a, b, c in triangles:
            up = (b[1]-a[1])*(c[0]-a[0])-(b[0]-a[0])*(c[1]-a[1])
            if abs(up) > 1e-10:
                faces.extend(vertex(p) for p in ((a,b,c) if up > 0 else (a,c,b)))
        batches.append({'ink': color, 'vertices': vertices, 'indices': faces})
    data = {'batches': batches}
    (BASE/'fremont-markings.json').write_text(json.dumps(data, separators=(',',':'))+'\n')
    print(f"{len(records)} plate traces plus Natoma lettering, separators and island crossing, {sum(len(b['vertices']) for b in batches)} vertices, {sum(len(b['indices']) for b in batches)//3} triangles")

if __name__ == '__main__':
    build()
