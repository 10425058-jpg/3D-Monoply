"""V19 landforms, masonry and watercourses. Blender Z-up, front -Y."""

from dataclasses import dataclass
from math import asin, atan2, cos, hypot, pi, sin, tau
from random import Random

import bpy

from core import arch, arch_panel, box, lathe, mesh, tube


# Each outline uses a different section, shoulder and offset keel. The outlet
# angle is on the same outline so the stream, terrace and crest share a datum.
@dataclass(frozen=True)
class Landform:
    width: float
    length: float
    depth: float
    exponent: float
    lobes: float
    phase: float
    keel: float
    terraces: tuple
    outlet: tuple | None = None

    def edge(self, angle, radius=1):
        x, y = cos(angle), sin(angle)
        bulge = 1 + self.lobes * sin(3 * angle + self.phase) + .037 * cos(5 * angle - self.phase)
        return (radius * self.width * bulge * abs(x) ** self.exponent * (1 if x >= 0 else -1),
                radius * self.length * bulge * abs(y) ** self.exponent * (1 if y >= 0 else -1))


LANDFORMS = {
    'westgate': Landform(8.85, 5.65, 6.65, .83, .095, .4, -.87, ((-3.29, -1.98), (-1.38, .12)), (-1.68, 1.45)),
    'eastcourt': Landform(8.05, 6.58, 7.2, .71, .105, 1.4, .78, ((-3.03, -1.65), (-1.30, .15)), (-1.48, 1.55)),
    'citadel': Landform(8.4, 5.25, 5.6, .9, .105, 2.25, 1.22, ((-3.3, -1.87), (-1.46, -.24)), (-1.66, 1.3)),
    'windmill': Landform(8.22, 4.63, 6.7, .92, .083, .25, -.57, ((-2.98, -2.12), (-1.66, -.36)), (-1.89, 1.2)),
    'hamlet': Landform(7.15, 4.18, 6.1, 1.08, .105, 2.75, .57, ((-2.82, -1.78), (-1.29, -.35)), (-1.53, 1.1)),
    'sakura': Landform(6.45, 5.28, 6.15, .99, .115, 4.2, -.48, ((-3.22, -2.12), (-1.67, .01)), (-1.9, 1.4)),
    'aqueduct': Landform(6.15, 4.8, 6.2, .72, .077, 3.5, .68, ((-3.08, -1.96), (-1.51, -.18)), (-1.73, 1.4)),
    'harbor': Landform(6.85, 5.4, 6.33, .84, .095, 2.76, -.78, ((-3.35, -1.36), (-1.0, .03)), (-1.18, 1.3)),
    'observatory': Landform(5.8, 4.98, 5.95, .91, .088, .5, .54, ((-3.01, -.15),)),
}

PONDS = {
    'westgate': (3.82,-2.90,1.44,1.15), 'eastcourt': (-3.68,-3.40,1.35,1.04),
    'citadel': (-4.64,-2.62,1.41,1.03), 'windmill': (.04,-.09,.99,.73),
    'hamlet': (.25,.58,.92,.71), 'sakura': (.10,-2.05,2.70,1.71),
    'aqueduct': (-.06,-1.54,3.25,1.83), 'harbor': (3.84,-1.87,1.27,.89),
    'observatory': (-2.94,-2.34,1.72,1.08),
}

COURSES = {
    'westgate': ((2.65,-3.15,.102),(1.55,-3.55,.102),(.35,-4,.102)),
    'eastcourt': ((-2.45,-3.2,.102),(-1.25,-3.6,.102),(-.4,-4.3,.102)),
    'citadel': ((-3.8,-2.65,.102),(-2.6,-3.2,.102),(-1.6,-3.7,.102)),
    'windmill': ((-.6,-.6,.102),(-1.4,-1.8,.102),(-1.8,-2.6,.102)),
    'hamlet': ((.2,.4,.102),(.8,-.75,.102),(.3,-2.3,.102)),
    'sakura': ((-.62,-.8,.102),(-1.2,-2,.102),(-1.72,-3.05,.102)),
    'aqueduct': ((-.1,-1.55,.102),(-.35,-2.65,.102)),
    'harbor': ((3.55,-1.7,.102),(3.20,-2.65,.102)),
}


PALETTE = {
    'ivory': 'f9e7cc', 'shadow': 'c8a896', 'path': 'f8dac6', 'rock': 'a39ab4',
    'grass': '80ad57', 'leaf': '579451', 'dark_leaf': '327349', 'wood': '995f43',
    'pink': 'ffabd0', 'rose': 'e476b2', 'lilac': 'bf9cde', 'crop': 'f1c15b',
    'blue': '2952a6', 'water': '24becf', 'gold': 'f4bd60', 'glass': 'ffd693',
}


def finishes(size):
    """Authoring swatches map to four exported primitives on one shared atlas."""
    atlas = bpy.data.images.new(f'V19 Royal surfaces {size}', width=size, height=size)
    atlas.colorspace_settings.name = 'sRGB'
    pixels = [0.0] * (size * size * 4)
    cell = size // 4
    batches = {}
    for finish, roughness, metallic in [('Masonry and gardens', .80, 0), ('Glazed tile and water', .36, .08),
                                       ('Gilded details', .35, .62), ('Lantern glass', .46, 0)]:
        material = bpy.data.materials.new(f'V19 {finish}')
        material.use_nodes = True
        shader = material.node_tree.nodes.get('Principled BSDF')
        shader.inputs['Roughness'].default_value = roughness
        shader.inputs['Metallic'].default_value = metallic
        texture = material.node_tree.nodes.new('ShaderNodeTexImage')
        texture.image = atlas
        material.node_tree.links.new(texture.outputs['Color'], shader.inputs['Base Color'])
        batches[finish] = material
    glass = batches['Lantern glass'].node_tree.nodes.get('Principled BSDF')
    glass.inputs['Emission Color'].default_value = (.70, .26, .043, 1)
    glass.inputs['Emission Strength'].default_value = .65

    materials, remap = {}, {}
    for index, (key, color) in enumerate(PALETTE.items()):
        swatch = bpy.data.materials.new(f'V19 swatch {key}')
        swatch['atlas_index'] = index
        materials[key] = swatch
        batch = {'blue': 'Glazed tile and water', 'water': 'Glazed tile and water',
                 'gold': 'Gilded details', 'glass': 'Lantern glass'}.get(key, 'Masonry and gardens')
        remap[swatch] = batches[batch]
        color = tuple(int(color[i:i+2], 16) / 255 for i in (0, 2, 4))
        rng = Random(139 + index)
        flowers = [(rng.uniform(0,1),rng.uniform(0,1),rng.uniform(.025,.054)) for _ in range(42)] if key in ('pink','rose') else []
        for v in range(cell):
            for u in range(cell):
                x, y = u / cell, v / cell
                noise = rng.uniform(-.014, .014) + sin(tau * (2 * x + y)) * .017
                if key == 'blue':
                    row = y * 5
                    tile = x * 5 + (int(row) % 2) * .5
                    seam = row % 1 < .085 or tile % 1 < .055
                    noise += -.075 if seam else .030 * sin(pi * (tile % 1))
                elif key == 'water':
                    ripple = (sin(tau * (8*y + .45*sin(x*tau*2) + .26*cos((x+y)*tau))) + 1) * .5
                    noise += .095 * ripple ** 9 - .033 * (1 - ripple)
                elif key == 'rock':
                    noise += .056 * sin(tau * (y * 3 + .17 * sin(x * tau)))
                elif key in ('ivory', 'path', 'shadow'):
                    noise += .015 * sin(tau * (4 * x + 2 * y + .13 * sin(y * tau)))
                    row = y * 5
                    joint = row % 1 < .061 or (x*4 + .5*(int(row)%2)) % 1 < .040
                    noise -= (.042 if key == 'path' else .025) if joint else 0
                elif flowers:
                    for fx,fy,rad in flowers:
                        dx,dy = x-fx,y-fy
                        if dx*dx+dy*dy <= rad*rad:
                            outline = rad*(.73+.24*cos(atan2(dy,dx)*5))
                            if dx*dx+dy*dy < outline*outline:
                                noise += .095 if hypot(dx,dy) > rad*.24 else -.049
                                break
                pixel = ((index // 4 * cell + v) * size + index % 4 * cell + u) * 4
                pixels[pixel:pixel+4] = [max(0, min(1, channel + noise)) for channel in color] + [1]
    atlas.pixels.foreach_set(pixels)
    atlas.update()
    atlas.pack()
    return materials, remap


def tint(obj, values, by_face=False):
    data = obj.data
    layer = data.color_attributes.get('Color') or data.color_attributes.new(name='Color', type='BYTE_COLOR', domain='CORNER')
    for face in data.polygons:
        for index in face.loop_indices:
            rgb = values[face.index if by_face else data.loops[index].vertex_index]
            layer.data[index].color = (*rgb, 1)
    data.color_attributes.active_color = layer
    return obj


def prism(name, plan, bottom, top, material):
    """Extrude a closed, counterclockwise planar outline."""
    count = len(plan)
    vertices = [(x, y, z) for z in (bottom, top) for x, y in plan]
    faces = [tuple(reversed(range(count))), tuple(range(count, 2 * count))]
    faces += [(i, (i+1) % count, (i+1) % count + count, i + count) for i in range(count)]
    return mesh(name, vertices, faces, material)


def strip(name, points, width, material):
    """A curved top ribbon for paving, beds, water and coping."""
    vertices, faces = [], []
    for index, (left, right) in enumerate(section(points, width)):
        vertices.extend([(*left, points[index][2]), (*right, points[index][2])])
        if index:
            faces.append((2*index-2, 2*index-1, 2*index+1, 2*index))
    return mesh(name, vertices, faces, material)


def section(points, width):
    sides = []
    for index, (x, y, _) in enumerate(points):
        a, b = points[max(0, index-1)], points[min(len(points)-1, index+1)]
        length = hypot(b[0] - a[0], b[1] - a[1])
        dx, dy = (a[1] - b[1]) / length, (b[0] - a[0]) / length
        half = (width[index] if isinstance(width, (list, tuple)) else width) * .5
        sides.append(((x + dx*half, y + dy*half), (x - dx*half, y - dy*half)))
    return sides


def ground(materials, land, sides, rng):
    layers = ((.995, -.42, .01), (1.012, -.77, .05), (.94, -1.35, .08), (.95, -1.66, .105),
              (.82, -2.34, .09), (.80, -2.67, .12), (.66, -3.26, .14), (.48, -4.22, .15),
              (.29, -5.25, .15), (.14, -5.59, .10))
    vertices, faces, colors = [], [], []
    for row, (radius, height, roughness) in enumerate(layers):
        for side in range(sides):
            angle = side * tau / sides + (row % 2) * .20 * tau / sides
            perturbation = roughness * (.6 * cos(angle*7 + row) + rng.uniform(-.5,.5))
            footprint = radius * (1 + perturbation)
            if row in (1, 2, 3) and any((angle-start) % tau < end-start for start, end in land.terraces):
                footprint = min(footprint, .963)
            x, y = land.edge(angle, 1.002 if row == 0 else footprint)
            shift = (1 - radius) * land.keel
            z = height * (land.depth / 5.75) + roughness * (sin(angle*3+land.phase)*1.5 + rng.uniform(-.7,.7))
            if row == 0:
                z = -.48 - .07 * sin(angle*7 + land.phase)
            vertices.append((x + shift, y + shift * .27, z))
            if row == 0:
                continue
            a = (row - 1) * sides + side
            b = (row - 1) * sides + (side + 1) % sides
            if side % 2:
                faces.extend([(a, a+sides, b), (b, a+sides, b+sides)])
            else:
                faces.extend([(a, a+sides, b+sides), (a, b+sides, b)])
            base = (.9, .75, .82, .64, .78, .72, .63, .57, .49)[row-1]
            for _ in range(2):
                shade = base + .095 * cos(angle*4 + land.phase) + rng.uniform(-.08, .075)
                colors.append((shade, shade*.88, min(1, shade*1.105)))
    faces.append(tuple(reversed(range(len(vertices)-sides, len(vertices)))))
    colors.append((.48, .43, .56))
    rock = tint(mesh('Continuous fractured rock strata', vertices, faces, materials['rock']), colors, by_face=True)

    verts, faces, colors = [], [], []
    for row, radius in enumerate((1.002, 1.018, .967, .68, .34)):
        for side in range(sides):
            angle = side * tau / sides
            x, y = land.edge(angle, radius)
            z = -.48 - .07 * sin(angle*7 + land.phase) if row == 0 else -.15 if row == 1 else -.075
            if row == 1:
                z += .035 * sin(angle * 11)
            verts.append((x, y, z))
            light = (.62, .84, .96, .89, .93)[row] + .07 * sin(angle*6 + row*.85)
            colors.append((light*.92, light, light*.82))
            if row:
                a = (row - 1) * sides + side
                b = (row - 1) * sides + (side + 1) % sides
                faces.append((a, b, b+sides, a+sides))
    faces.append(tuple(range(len(verts)-sides, len(verts))))
    turf = tint(mesh('Folded meadow crown', verts, faces, materials['grass'], smooth=True), colors)
    return [rock, turf]


def edge_wall(materials, land, ends, tier):
    count = max(4, round((ends[1] - ends[0]) * (9 if tier >= 2 else 6)))
    angles = [ends[0] + (ends[1] - ends[0]) * i / count for i in range(count+1)]
    m = materials
    rim = [(*land.edge(a, .987), .19) for a in angles]
    stages = ((.925, -1.55), (.996, -1.36), (1.021, -1.22), (1.021, .10), (.983, .17))
    vertices = [(*land.edge(a, radius), z) for radius, z in stages for a in angles]
    rows = len(angles)
    faces = [(j*rows+i, j*rows+i+1, (j+1)*rows+i+1, (j+1)*rows+i)
             for j in range(len(stages)-1) for i in range(count)]
    result = [mesh('Curved retaining wall and battered plinth', vertices, faces, m['ivory']),
              strip('Ivory terrace coping', rim, .53, m['ivory']),
              tube('Gilded terrace course', [(*land.edge(a, 1.037), .12) for a in angles], .043, m['gold'], 5),
              tube('Plinth string course', [(*land.edge(a, 1.022), -1.22) for a in angles], .057, m['gold'], 5)]
    slots = max(1, round((ends[1] - ends[0]) * (2.4 if tier else 1.65)))
    for i in range(slots):
        angle = ends[0] + (ends[1] - ends[0]) * (i + .5) / slots
        x, y = land.edge(angle, 1.024)
        before, after = land.edge(angle-.018, 1.024), land.edge(angle+.018, 1.024)
        across = atan2(after[1] - before[1], after[0] - before[0])
        opening = 2 * hypot(x-before[0], y-before[1]) / .036 * (ends[1]-ends[0]) / slots * .58
        opening = min(1.22, opening)
        recess = arch_panel('Engraved relief field', opening, .96, .16, (x, y, -1.205), m['shadow'], 8)
        surround = arch('Carved blind arcade', opening, .96, .19, (x, y, -1.205), m['ivory'], .105, 8)
        for part in (recess, surround):
            part.rotation_euler.z = across
        result.extend((recess, surround))
        if tier >= 2:
            crest_x,crest_y = land.edge(angle,1.048)
            detail = box('Chased gilded limestone keystone',(crest_x,crest_y,-.225),(.125,.078,.125),m['gold'],.016)
            detail.rotation_euler = (0,pi/4,across)
            result.append(detail)
    if tier:
        rail = [(*land.edge(a, .976), .53) for a in angles]
        result.append(tube('Turning parapet', rail, .052, m['ivory'], 6))
        for i in range(0, count+1, 2):
            x, y = land.edge(angles[i], .976)
            result.append(lathe('Parapet baluster', [(.095,.17),(.075,.23),(.049,.38),(.078,.49),(.074,.55)],
                                6, m['ivory'], (x,y,0)))
        for angle in ends:
            x, y = land.edge(angle, .981)
            result.extend(pier(m, x, y, -1.35, 1.9, .37, tier))
    return result


def pier(m, x, y, base, height, width, tier):
    result = [box('Buttress shaft', (x,y,base+height*.46),(width,width,height*.94),m['ivory'],.035),
              box('Pilaster capital', (x,y,base+height), (width*1.24,width*1.24,.14),m['ivory'],.03),
              box('Capital gilding', (x,y,base+height+.08),(width*1.10,width*1.10,.037),m['gold'],0)]
    if tier:
        result.append(lathe('Finial', [(.09,0),(.11,.05),(.065,.12),(.005,.21)], 7, m['gold'], (x,y,base+height+.10)))
    return result


def empty(name, location, **metadata):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    for key, value in metadata.items():
        obj[key] = value
    return obj


def cascade(variant, source, end, width, scale=1):
    return [empty(f'waterfall_origin_{variant}', source, width=width, bakedChannel=True, cascadeScale=scale),
            empty(f'waterfall_end_{variant}', end)]


def connection(id):
    """One shoreline intersection drives the watercourse and its coping gap."""
    land = LANDFORMS[id]
    angle, width = land.outlet
    route = [*COURSES[id], (*land.edge(angle,.83),.102), (*land.edge(angle,1.027),.102)]
    x,y,rx,ry = PONDS[id]

    def radius(point):
        return hypot((point[0]-x)/rx,(point[1]-y)/ry)

    for i,(a,b) in enumerate(zip(route,route[1:])):
        if radius(a) <= 1 < radius(b):
            lo,hi = 0.0,1.0
            for _ in range(16):
                mid = (lo+hi)*.5
                point = tuple(p+(q-p)*mid for p,q in zip(a,b))
                if radius(point) < 1:
                    lo = mid
                else:
                    hi = mid
            direction = atan2((point[1]-y)/ry,(point[0]-x)/rx)
            clearance = asin(min(.76,(width+.28)*.5 / hypot(rx*sin(direction),ry*cos(direction))))
            overlap = tuple(p-(q-p)*.07 for p,q in zip(point,b))
            return [overlap,*route[i+1:]], (direction+clearance,direction+tau-clearance)
    raise ValueError(f'{id} authored race does not cross its basin rim')


def stone_watercourse(m, id, variant, tier, wet):
    land = LANDFORMS[id]
    angle, width = land.outlet
    x, y = land.edge(angle, 1.027)
    dx, dy = x / hypot(x,y), y / hypot(x,y)
    source = (x, y, .102)
    end = (x+dx*1.70, y+dy*1.70, -land.depth-.62)
    route, _ = connection(id)
    trough = width+.24
    banks = section(route, trough)
    result = [strip('Carved channel bed', [(x,y,z-.055) for x,y,z in route], trough+.13, m['shadow'])]
    if wet:
        result.append(strip('Turquoise race to the spillway', route, width, m['water']))
    for side in (0, 1):
        points = [(banks[i][side][0], banks[i][side][1], route[i][2]+.026) for i in range(len(route))]
        result.append(tube('Curved limestone channel curb', points, .083, m['ivory'], 6))
        if tier:
            result.append(tube('Spillway rim gilt', [(x,y,z+.065) for x,y,z in points], .023, m['gold'], 5))
    lip = box('Stone spillway projecting over the cliff', (x-dx*.22,y-dy*.22,-.115), (trough+.22,.64,.30),m['ivory'],.045)
    lip.rotation_euler.z = atan2(-dx,dy)
    result.append(lip)
    for side in (-1,1):
        result.extend(pier(m,x+dy*side*(width*.5+.19)-dx*.15,y-dx*side*(width*.5+.19)-dy*.15,-.93,1.21,.30,tier))
    return [*result, *cascade(variant, source, end, width)]


def oval(m, name, x, y, rx, ry, bottom, top, material='ivory', steps=28):
    points = [(x+rx*cos(i*tau/steps), y+ry*sin(i*tau/steps)) for i in range(steps)]
    return prism(name, points, bottom, top, m[material])


def pool(m, x, y, z, rx, ry, tier, wet, opening=None, rim=.15):
    count = (18, 24, 28, 36)[tier]
    result = [oval(m,'Dressed basin and submerged bed',x,y,rx+rim,ry+rim,z-.26,z-.052,'shadow',count)]
    if wet:
        result.append(oval(m,'Turquoise pool',x,y,rx,ry,z-.05,z,'water',count))
    start,end = opening or (0,tau)
    ring = [(x+(rx+rim*.36)*cos(a),y+(ry+rim*.36)*sin(a),z+.045)
            for a in (start+(end-start)*i/count for i in range(count+1))]
    result.append(tube('Rolled stone basin coping',ring,rim*.58,m['ivory'],7))
    if tier >= 2:
        result.append(tube('Basin gold inlay',[(x,y,z+.074) for x,y,z in ring],.02,m['gold'],5))
    return result
