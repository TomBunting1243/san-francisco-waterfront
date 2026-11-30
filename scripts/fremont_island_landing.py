"""Fremont-facing pedestrian landing on the nose of the central Muni island."""
from shapely import Polygon, box


def central_landing(island, sd):
    # TJPA/SFMTA Exhibit A, p98, 1314 x 1700. The curved curb, opening and
    # paired flares are drawn; their elevations are fitted to the adjacent
    # crossing and the existing 15 cm boarding deck. The rear remains level.
    front, left = sd(605, 1314)
    back, right = sd(642, 1291)
    start = island.bounds[0] - .1
    run = back - front

    def slope(s, d):
        return .15 * min(1., max(0., (s-front)/run))

    patches = [(box(start,left,front,right), lambda s,d: 0.),
               (box(front,left,back,right), slope)]
    for inner, outer in [(left,sd(592,1291)[1]), (right,sd(665,1291)[1])]:
        # The diagonal separates the plane of the flare from the ramp plane.
        patches.append((Polygon([(start,inner),(front,inner),(back,outer),(start,outer)]),
                        lambda s,d,a=inner,b=outer: .15 * min(1.,max(0.,(d-a)/(b-a)))))
        patches.append((Polygon([(front,inner),(back,inner),(back,outer)]), slope))
    return [(island.intersection(poly), height) for poly,height in patches]
