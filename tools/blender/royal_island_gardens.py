"""Rooted planting, orchard streams and baked contact light for V19 scenery."""

from collections import defaultdict
from math import cos, pi, sin, tau

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from core import box, lathe, mesh, tube
from royal_island_landscape import PONDS, empty, oval, tint


# Root positions and instance scales for the existing scenic Sakura model.
# An elevation of zero marks turf grade. Positive elevations mark terraces.
TREES = {
    'westgate': [(-6.86,.76,0,.72),(6.05,1.44,0,.66),(-3.84,-3.61,0,.51)],
    'eastcourt': [(-6.06,1.06,0,.72),(5.02,-2.93,0,.66),(-3.99,-4.64,0,.48)],
    'citadel': [(-5.79,.62,0,.66),(5.67,2.19,1.03,.62)],
    'windmill': [(-6.49,.48,0,.66),(3.90,2.83,0,.56)],
    'hamlet': [(-5.13,-.36,0,.56),(2.63,2.51,0,.44)],
    'sakura': [(-3.84,1.63,0,.86),(3.80,2.03,0,.70),(3.94,-2.93,0,.68)],
    'aqueduct': [(-4.55,2.70,0,.58),(3.53,2.90,0,.62)],
    'harbor': [(4.49,2.39,.49,.62),(-3.10,-2.95,0,.61)],
    'observatory': [(-4.62,1.85,0,.62),(4.90,.64,0,.53)],
}

# x, y, floor, radius. Rows and crescents follow each complex's sightlines.
BEDS = {
    'westgate': [(-5.24,-2.87,0,.56),(-4.33,-3.98,0,.80),(-2.18,-3.35,0,.82),(-1.63,-1.62,0,.45),
                 (1.16,-1.18,0,.47),(2.47,-1.11,0,.65),(3.86,-4.22,0,.80),(5.66,-3.17,0,.73),
                 (6.09,-.58,0,.74),(-4.62,.80,.77,.51),(4.32,1.04,.77,.55)],
    'eastcourt': [(-6.14,-1.59,0,.72),(-5.11,-2.63,0,.54),(-4.86,-3.94,0,.58),(-2.32,-4.02,0,.53),
                  (-1.33,-2.36,0,.51),(2.31,-4.71,0,.67),(3.57,-4.93,0,.65),(4.43,-1.53,0,.68),
                  (6.07,-1.65,0,.70),(-2.18,.88,.88,.39)],
    'citadel': [(-5.89,-1.57,0,.62),(-4.9,-3.73,0,.66),(-2.38,-1.98,0,.60),(.92,-2.74,0,.50),
                (3.39,-2.28,0,.72),(5.20,-2.10,0,.63),(6.78,.21,0,.60),(4.84,.11,1.03,.39)],
    'windmill': [(-6.51,-2.84,0,.47),(-5.47,-3.36,0,.60),(-3.56,-2.75,0,.51),(-.25,-2.31,0,.56),
                 (-.31,.11,.45,.43),(2.58,.21,.45,.44),(4.50,-3.61,0,.47),(6.18,-1.83,0,.51),(-1.45,2.64,0,.50)],
    'hamlet': [(-5.87,-1.32,0,.49),(-4.65,-1.92,0,.46),(-2.54,-2.29,0,.58),(-.76,.67,0,.41),
               (1.25,-2.73,0,.59),(4.90,-1.61,0,.51),(4.68,2.15,0,.44)],
    'sakura': [(-4.75,-1.68,0,.68),(-3.67,-3.29,0,.68),(-2.17,-3.83,0,.75),(.18,-4.23,0,.65),
               (1.86,-3.91,0,.82),(2.95,-3.25,0,.49),(4.81,-2.12,0,.72),(4.88,.59,0,.68),
               (3.51,2.21,.84,.47),(-2.82,2.25,.84,.55),(-1.34,1.10,.84,.47),(1.38,1.10,.84,.47)],
    'aqueduct': [(-4.79,-1.36,0,.60),(-4.04,-2.83,0,.52),(-2.61,-3.18,0,.72),(.37,-4.05,0,.62),
                  (3.36,-3.13,0,.60),(4.93,-1.79,0,.63),(-4.82,2.69,0,.64),(4.72,2.58,0,.54)],
    'harbor': [(-5.05,-1.47,0,.64),(-3.46,-2.59,0,.68),(-1.96,-2.89,0,.57),(-.63,-1.51,0,.64),
               (1.41,-2.71,0,.71),(4.57,-3.13,0,.77),(5.14,.17,0,.49),(-.24,2.91,0,.51)],
    'observatory': [(-4.91,-.73,0,.55),(-4.11,-2.95,0,.63),(-2.14,-3.56,0,.66),(-.55,-2.1,0,.51),
                    (.53,-3.59,0,.71),(3.34,-3.18,0,.74),(4.87,-.63,0,.58),(4.46,1.72,0,.53),(-.08,.13,.60,.55)],
}

TOPIARY = {
    'westgate': [(-5.20,2.20,.77,.83),(-2.08,-1.37,0,.58),(1.44,-1.22,0,.58),(6.52,-.52,0,.79)],
    'eastcourt': [(-5.41,-.65,0,.83),(-2.64,-2.37,0,.70),(2.97,-2.29,0,.60),(6.14,.97,0,.75)],
    'citadel': [(-4.84,.88,1.03,.68),(-1.94,-1.57,0,.66),(1.50,-1.53,0,.68),(6.72,1.16,0,.74)],
    'windmill': [(-5.58,2.60,0,.66),(-2.88,3.05,0,.58),(6.24,.84,0,.71)],
    'hamlet': [(-6.11,.94,0,.61),(5.52,.83,0,.69)],
    'sakura': [(-1.65,1.39,.84,.68),(1.66,1.39,.84,.68),(-3.14,-1.38,0,.57),(4.73,1.13,0,.60)],
    'aqueduct': [(-4.54,.42,0,.61),(-4.58,-2.17,0,.67),(4.73,1.85,0,.66),(3.96,-2.5,0,.63)],
    'harbor': [(-4.78,-.64,0,.63),(-2.64,-.63,0,.63),(1.11,.04,.49,.65),(3.64,.11,.49,.63)],
    'observatory': [(-2.68,-.45,.60,.67),(-.13,-.45,.60,.67),(.64,-1.6,0,.63),(4.35,-2.31,0,.68)],
}

GOLDEN_RATIO = (1 + 5**.5) / 2
ICO_VERTICES = [Vector(v).normalized() for v in [(-1,GOLDEN_RATIO,0),(1,GOLDEN_RATIO,0),(-1,-GOLDEN_RATIO,0),
    (1,-GOLDEN_RATIO,0),(0,-1,GOLDEN_RATIO),(0,1,GOLDEN_RATIO),(0,-1,-GOLDEN_RATIO),(0,1,-GOLDEN_RATIO),
    (GOLDEN_RATIO,0,-1),(GOLDEN_RATIO,0,1),(-GOLDEN_RATIO,0,-1),(-GOLDEN_RATIO,0,1)]]
ICO_FACES = [(0,11,5),(0,5,1),(0,1,7),(0,7,10),(0,10,11),(1,5,9),(5,11,4),(11,10,2),(10,7,6),(7,1,8),
             (3,9,4),(3,4,2),(3,2,6),(3,6,8),(3,8,9),(4,9,5),(2,4,11),(6,2,10),(8,6,7),(9,8,1)]


def clusters(name, m, material, lobes, rng, smooth=False):
    if not lobes:
        return []
    vertices, faces, colors = [], [], []
    for x,y,z,rx,ry,rz in lobes:
        angle = rng.uniform(0,tau)
        a,b = cos(angle),sin(angle)
        offset = len(vertices)
        tone = rng.uniform(.78,.99)
        for px,py,pz in ICO_VERTICES:
            vertices.append((x+px*rx*a-py*ry*b,y+px*rx*b+py*ry*a,z+pz*rz))
            light = min(1,tone+.10*pz)
            colors.append((light,min(1,light*.97+.025),min(1,light*1.02)))
        faces.extend(tuple(offset+i for i in face) for face in ICO_FACES)
    return [tint(mesh(name,vertices,faces,m[material],smooth=smooth),colors)]


def flowerbeds(m, sites, tier, rng):
    result, leaves, groups = [], [], defaultdict(list)
    for i,(x,y,floor,r) in enumerate(sites):
        if tier == 1 and i % 4 == 3:
            continue
        result.append(oval(m,'Low oval planted berm',x,y,r,r*.54,floor-.105,floor+.05,'grass',12))
        count = (0,2,5,8)[tier]
        for j in range(count):
            theta = j*tau/count+rng.uniform(-.23,.23)
            dx,dy = cos(theta)*r*.70,sin(theta)*r*.33
            height = rng.uniform(.12,.22)
            s = rng.uniform(.15,.23)
            leaves.append((x+dx,y+dy,floor+height*.56,s*1.35,s,s*.57))
            color = ['pink','ivory','lilac','rose'][(i*3+j//2)%4]
            groups[color].append((x+dx,y+dy,floor+height,s*.66,s*.64,s*.46))
            if tier >= 2 and j % 2 == 0:
                groups[color].append((x+dx+s*.55,y+dy-s*.38,floor+height*.83,s*.45,s*.41,s*.32))
    result += clusters('Perennial garden foliage',m,'dark_leaf',leaves,rng,True)
    for key,lobes in groups.items():
        result += clusters('Hydrangeas and rose clusters',m,key,lobes,rng,True)
    return result


def topiary(m, x, y, z, size, tier):
    return [lathe('Rooted clipped cypress',[(size*r,size*h) for r,h in [(.318,-.09),(.42,.12),(.38,.49),(.28,.68),
            (.25,.97),(.12,1.34),(.025,1.62)]],8 if tier >= 2 else 6,m['dark_leaf'],(x,y,z))]


def leaf(vertices, faces, position, radius, angle, droop):
    x,y,z = position
    dx,dy = cos(angle)*radius,sin(angle)*radius
    n = len(vertices)
    vertices.extend([(x-dx,y-dy,z+droop),(x+dy*.59,y-dx*.59,z+.012),
                     (x+dx,y+dy,z-droop),(x-dy*.59,y+dx*.59,z),(x,y,z+.048)])
    faces.extend((n+i,n+(i+1)%4,n+4) for i in range(4))


def ivy(m, land, tier, rng):
    result, vertices, faces = [], [], []
    for start,end in land.terraces:
        for i,fraction in enumerate((.28,.71) if tier >= 2 else (.58,)):
            angle = start+(end-start)*fraction
            points = [(*land.edge(angle,.924),.19),(*land.edge(angle,1.044),.105)]
            for j,(radius,z) in enumerate(((1.067,-.39),(1.061,-.92),(1.033,-1.37),(.981,-1.83),(.938,-2.35),(.907,-2.62))):
                a = angle+sin(j*1.25+i)*.020
                points.append((*land.edge(a,radius),z))
            result.append(tube('Rooted ivy descending the masonry',points,.024,m['dark_leaf'],5))
            for j, p in enumerate(points):
                for k in range(2 if tier == 1 else 4):
                    theta = angle+rng.uniform(-1.26,1.26)+k*pi
                    leaf(vertices,faces,(p[0]+cos(theta)*.13,p[1]+sin(theta)*.13,p[2]+rng.uniform(-.16,.17)),
                         rng.uniform(.13,.24)*(1-j*.046),theta,-.057)
    if faces:
        result.append(mesh('Layered trailing ivy leaves',vertices,faces,m['leaf'],smooth=True))
    return result


def lotus(m, pond, tier, rng):
    x,y,rx,ry = pond
    result = []
    for i in range(5 if tier >= 2 else 3):
        a = (.21+i*.41)*tau
        px,py = x+rx*cos(a)*rng.uniform(.44,.77),y+ry*sin(a)*rng.uniform(.32,.72)
        radius = rng.uniform(.15,.27)
        fan = [(px,py,.142)]+[(px+radius*cos(a+(tau-.57)*j/9),py+radius*sin(a+(tau-.57)*j/9),.142) for j in range(10)]
        result.append(mesh('Notched lily pad',fan,[(0,j,j+1) for j in range(1,10)],m['leaf']))
        if i % 2 == 0:
            verts, faces = [], []
            for j in range(6):
                leaf(verts,faces,(px+.06*cos(j*tau/6),py+.06*sin(j*tau/6),.19),.095,j*tau/6,-.052)
            result.append(mesh('Open lotus petals',verts,faces,m['pink']))
            result.append(lathe('Lotus pollen center',[(.026,0),(.039,.045),(.017,.076)],7,m['crop'],(px,py,.18)))
    return result


def harvest(m, x, y, width, depth, tier, rng):
    result, leaves, grain = [], [], []
    for row in range(4):
        py = y+(row-1.5)*depth/4
        result.append(box('Furrowed raised soil bed',(x,py,.004),(width,depth*.21,.17),m['wood'],.034))
        count = 12 if tier >= 2 else 6
        for i in range(count):
            px = x + width*((i+.5)/count-.5)
            height = rng.uniform(.13,.23)
            if row % 2:
                for j in range(3 if tier >= 2 else 1):
                    dx,dy = rng.uniform(-.105,.105),rng.uniform(-.092,.092)
                    result.append(tube('Wheat stem',[(px,py,.046),(px+dx,py+dy,height+.15)],.012,m['crop'],4))
                    grain.append((px+dx,py+dy,height+.16,.039,.04,.076))
            else:
                leaves.append((px,py,.146,.111,.12,.105))
    result += clusters('Kitchen garden greens',m,'leaf',leaves,rng,True)
    result += clusters('Ripe grain heads',m,'crop',grain,rng)
    for sign in (-1,1):
        py = y+sign*(depth/2+.09)
        for i in range(5):
            px = x+width*(i/4-.5)
            result.append(box('Hedgerow fence post',(px,py,.16),(.099,.105,.51),m['wood'],.014))
        for height in (.13,.29):
            result.append(box('Farm fence crosspiece',(x,py,height),(width+.10,.07,.068),m['wood'],0))
    return result


def bench(m, x, y, angle):
    result = [box('Timber garden bench seat', (x,y,.25),(1.02,.35,.095),m['wood'],.02),
              box('Timber garden bench back',(x,y+.13,.44),(1.02,.091,.30),m['wood'],.024)]
    for side in (-1,1):
        result.append(box('Stone bench foot',(x+side*.35,y,.11),(.092,.36,.29),m['shadow'],.024))
    for obj in result:
        px,py,pz = obj.location
        obj.location = (x+(px-x)*cos(angle)-(py-y)*sin(angle),y+(px-x)*sin(angle)+(py-y)*cos(angle),pz)
        obj.rotation_euler.z = angle
    return result


def plant_landmark(id, m, land, tier, rng):
    count = (1,2,3,3)[tier]
    if tier == 1 and id in ('citadel','windmill','hamlet','observatory'):
        count = 1
    sites = TREES[id][:count]
    result = [empty(f'sakura_root_{i}', (x,y,floor if floor else -.075), treeScale=scale)
              for i,(x,y,floor,scale) in enumerate(sites)]
    if tier == 0:
        return [*result, *topiary(m,*TOPIARY[id][-1],0)]
    result += flowerbeds(m,BEDS[id],tier,rng)
    for site in TOPIARY[id]:
        result += topiary(m,*site,tier)
    result += lotus(m,PONDS[id],tier,rng)
    result += ivy(m,land,tier,rng)
    if id == 'windmill':
        result += harvest(m,3.43,-1.98,3.45,1.88,tier,rng)
    elif id == 'hamlet':
        result += harvest(m,3.39,-1.95,2.68,1.51,tier,rng)
    elif id in ('westgate','eastcourt','sakura','observatory'):
        x,y,angle = {'westgate':(-3.62,-2.96,.19),'eastcourt':(5.17,-1.88,-.22),
                     'sakura':(4.48,-1.20,-.52),'observatory':(.27,-3.21,.13)}[id]
        result += bench(m,x,y,angle)
    return result


def bake_contact_tints(objects, materials):
    """Bake soft contact and cast shadow tint into the exported vertex colors."""
    bpy.context.view_layer.update()
    graph = bpy.context.evaluated_depsgraph_get()
    vertices, faces = [], []
    meshes = [obj for obj in objects if obj.type == 'MESH']
    for obj in meshes:
        evaluated = obj.evaluated_get(graph)
        data = evaluated.to_mesh()
        offset = len(vertices)
        vertices.extend(obj.matrix_world @ vertex.co for vertex in data.vertices)
        faces.extend(tuple(offset+i for i in face.vertices) for face in data.polygons)
        evaluated.to_mesh_clear()
    tree = BVHTree.FromPolygons(vertices,faces)
    sun = [Vector(direction).normalized() for direction in ((-.60,-.59,.74),(-.41,-.52,.76),(-.48,-.62,.78))]
    ambient = [Vector(direction).normalized() for direction in ((.8,0,1),(-.8,0,1),(0,.8,1),(0,-.8,1))]
    strength = {materials[k]: amount for k,amount in [('grass',.42),('ivory',.23),('path',.33),('shadow',.26),('leaf',.15),('dark_leaf',.12)]}
    for obj in meshes:
        data = obj.data
        material = data.materials[0]
        if material not in strength:
            continue
        normal_transform = obj.matrix_world.to_3x3().inverted().transposed()
        shades = []
        for vertex in data.vertices:
            normal = (normal_transform @ vertex.normal).normalized()
            point = obj.matrix_world @ vertex.co + normal * .037
            blocked = sum(tree.ray_cast(point+ray*.023,ray,18)[0] is not None for ray in sun)
            local = [ray for ray in ambient if ray.dot(normal) > .20]
            crevice = sum(tree.ray_cast(point,ray,.69)[0] is not None for ray in local)
            shades.append((1-strength[material]*blocked/3)*(1-.13*crevice/max(1,len(local))))
        colors = data.color_attributes.get('Color')
        if colors is None:
            tint(obj,[(value,value,value) for value in shades])
        else:
            for loop in data.loops:
                old = colors.data[loop.index].color
                shade = shades[loop.vertex_index]
                colors.data[loop.index].color = (old[0]*shade,old[1]*shade,old[2]*shade,1)
