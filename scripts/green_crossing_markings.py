"""Green Street continental paint, City 2024 8 cm orthophoto.
Rectified plate coordinates use 300 pixels per scene unit. Each tuple gives
left, right, top and bottom of a visible paint remnant. Interruptions from
wear and unmeasured ends behind tree crowns and vehicles stay open.
"""

# OSM centerlines used by the generalized importer, keyed by crossing.
green_crossing_ways = {196831106, 774711635}

bands = {
    'south-bay': [
        (126, 133, 67, 79),
        (228, 243, 67, 75),
        (126, 244, 97, 105),
        (126, 150, 126, 131),
        (159, 189, 126, 129),
        (201, 245, 128, 133),
        (126, 245, 154, 166),
        (126, 245, 182, 191),
        (127, 245, 211, 221),
    ],
    'north-bay': [
        (545, 660, 69, 81),
        (545, 660, 97, 107),
        (546, 660, 126, 134),
        (625, 649, 154, 167),
    ],
    'south-inland': [
        (131, 252, 479, 484),
        (132, 251, 508, 516),
        (131, 236, 535, 540),
        (240, 252, 536, 543),
        (136, 156, 565, 573),
        (188, 194, 564, 570),
        (218, 227, 570, 574),
        (247, 252, 566, 569),
        (134, 143, 600, 606),
        (139, 163, 629, 636),
        (175, 188, 630, 635),
        (209, 213, 628, 632),
    ],
    'north-inland': [
        (548, 660, 445, 457),
        (548, 662, 475, 488),
        (549, 662, 505, 518),
        (549, 619, 535, 548),
        (550, 615, 565, 578),
        (550, 622, 596, 609),
        (551, 615, 626, 638),
        # The next visible bar meets raised model curb. Hold it for the curb fit.
    ],
}


def green_crossing_bars():
    def point(u, v):
        x = 45.32 + u / 300
        return [round(x, 5), round(-1.72 - v / 300 + .022 * (x - 46), 5)]

    return [[[point(left, top), point(right, top), point(right, bottom), point(left, bottom)]]
            for pieces in bands.values() for left, right, top, bottom in pieces]
