"""Plan and shared masonry for the capital. Front is -Y in Blender."""

import math

from core import box, lathe, mesh


GROUND = .28
STREET = .36
FOUNTAIN = (0, -2.73, .30)
PLAZA_RADIUS = 2.34
POND_X = 4.53
POND_Y = -.86
MARKET_Y = -4.82
OUTLET_X = 5.96  # The matching aqueduct bays on the unchanged front foundation.

# (x, y, scale, yaw, module, shop trim)
MARKET = [
    (-5.66, -3.17, .86, .16, 'cafe', 'mansard'),
    (5.69, -3.27, .95, -.16, 'boutique', 'balcony'),
    (-4.30, -5.87, .74, 1.17, 'townhouse', 'bookshop'),
    (4.31, -5.93, .76, -1.20, 'townhouse', 'florist'),
    (-6.23, -5.98, .63, 2.19, 'cottage', 'clockmaker'),
    (6.26, -6.00, .65, -2.16, 'cottage', 'potter'),
]


def paving(materials, name, x, y, width, depth, top=STREET, spacing=.44, rotation=0):
    """One dressed slab and one mesh of slightly variegated stone setts."""
    slab = box(name + ' dressed edge', (x, y, top-.033), (width, depth, .066), materials['stone'], .017)
    slab.rotation_euler.z = rotation
    columns, rows = max(1, round(width / spacing)), max(1, round(depth / spacing))
    dx, dy = width / columns, depth / rows
    vertices, faces = [], []
    for row in range(rows):
        for col in range(columns):
            a, b = -width/2 + col*dx + .012, -depth/2 + row*dy + .012
            c, d = a + dx - .024, b + dy - .024
            index = len(vertices)
            vertices.extend([(a,b,.006),(c,b,.006),(c,d,.006),(a,d,.006)])
            faces.append(tuple(range(index, index+4)))
    tiles = mesh(name + ' hand-set surface', vertices, faces, materials['paving'], (x, y, top))
    tiles.rotation_euler.z = rotation
    shade_setts(tiles)
    return [slab, tiles]


def shade_setts(obj):
    color = obj.data.color_attributes.new(name='Color', type='BYTE_COLOR', domain='CORNER')
    for face in obj.data.polygons:
        index = face.index
        shade = [.85, .91, .96, 1, .93, .99, .88][(index * 13 + index // 5) % 7]
        for loop in face.loop_indices:
            color.data[loop].color = (shade, shade*.984, shade*.963, 1)


def ring(name, x, y, height, inner, outer, material, segments=48):
    vertices = [(x + math.cos(i*math.tau/segments)*r, y + math.sin(i*math.tau/segments)*r, height)
                for r in (inner, outer) for i in range(segments)]
    faces = [(i, i+segments, (i+1)%segments+segments, (i+1)%segments) for i in range(segments)]
    return mesh(name, vertices, faces, material)


def balustrade(materials, a, b, base, rise=.28, pitch=.22, tier='balanced'):
    ax, ay = a
    bx, by = b
    length = math.hypot(bx-ax, by-ay)
    angle = math.atan2(by-ay, bx-ax)
    center = ((ax+bx)/2, (ay+by)/2)
    objects = []
    rails = [
        ('stone', base+.025, .15, .05),
        ('ivory', base+rise, .135, .05),
        ('gold', base+rise+.031, .112, .014),
    ]
    for key, z, width, height in rails:
        part = box('Balustrade '+key, (*center,z), (length,width,height), materials[key], .008 if tier=='high' else 0)
        part.rotation_euler.z = angle
        objects.append(part)
    count = max(2, round(length / (pitch*(1.36 if tier=='low' else 1))))
    for index in range(count+1):
        u = index/count
        x,y = ax+(bx-ax)*u, ay+(by-ay)*u
        if tier=='low':
            objects.append(box('Square stone baluster',(x,y,base+rise*.49),(.061,.074,rise),materials['ivory'],0))
        else:
            objects.append(lathe('Turned stone baluster',
                [(.036,.02),(.043,.075),(.026,rise-.031)], 5, materials['ivory'], (x,y,base)))
    return objects


def staircase(materials, x, y, width, runs, top, bottom, tread, runner=False):
    """Treads descend toward the south, from threshold to street grade."""
    objects = []
    for i in range(runs):
        z = top - (top-bottom)*i/(runs-1)
        landing_y = y - (i+.5)*tread
        objects.append(box('Limestone stair tread', (x, landing_y, (z+GROUND)/2),
                           (width+i*.045, tread+.014, z-GROUND), materials['ivory'], .012))
        if runner:
            objects.append(box('Sapphire ceremonial carpet', (x,landing_y,z+.007),
                               (.82,tread+.013,.013), materials['ribbon'], .003))
            for offset in (-.395,.395):
                objects.append(box('Woven gold carpet selvedge', (x+offset,landing_y,z+.015),
                                   (.021,tread+.012,.007), materials['gold'], 0))
            if i < runs-1:
                next_z = top - (top-bottom)*(i+1)/(runs-1)
                objects.append(box('Sapphire runner riser', (x,landing_y-tread/2-.009,(z+next_z)/2+.004),
                                   (.82,.013,z-next_z), materials['ribbon'], 0))
    return objects


def podium(materials):
    """Continuous slab under garden terraces and streets, inside the original rim."""
    objects = [
        box('Central district stone plinth', (0,0,-.10), (15.3,15.3,.54), materials['rock'], .085),
        box('Central district green terraces', (0,0,.223), (15.04,15.04,.114), materials['grass'], .07),
    ]
    for side in (-1,1):
        objects += [
            box('Inset retaining wall limestone cap', (side*7.48,0,GROUND), (.14,14.88,.11), materials['stone'], .022),
            box('Inset retaining wall limestone cap', (0,side*7.48,GROUND), (14.88,.14,.11), materials['stone'], .022),
        ]
    return objects


def streets(materials):
    objects = paving(materials, 'Royal entrance avenue', 0,-5.77,1.54,2.93)
    # Side streets meet the avenue at the fountain court and run across the lower ward.
    for side in (-1,1):
        objects += paving(materials, 'Merchant row', side*3.84,MARKET_Y,6.78,1.18, STREET+.011)
        objects += paving(materials, 'Outer garden promenade', side*6.94,-1.86,.60,4.87)
        objects += paving(materials, 'Palace outer walk', side*6.94,3.37,.62,4.45)
        objects += paving(materials, 'Palace rear walk', side*3.48,6.48,6.46,.62)
        for x, y, width, depth, angle in [
            (POND_X, .19, .91, .64, 0),
            (POND_X, -1.71, .91, .86, 0),
            (POND_X-.21, -2.58, .84, 1.1, -.39*side),
            (3.90, -3.63, .83, 1.44, -.32*side),
            (3.66, -4.24, .96, .62, 0),
            (6.44, -.80, .76, 1.12, math.pi/2),
        ]:
            objects += paving(materials, 'Garden limestone path', side*x,y,width,depth,
                              STREET+.003, rotation=angle)
    return objects
