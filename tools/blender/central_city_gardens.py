"""Ceremonial paving, planted ponds and the capital's watercourses."""

import math
import random

from core import arch, box, lathe, mesh, transform_objects, tube
from generate_gardens import generate_pavilion
from central_city_architecture import crest, dome, pilaster
from central_city_layout import (
    FOUNTAIN, GROUND, MARKET_Y, OUTLET_X, PLAZA_RADIUS, POND_X, POND_Y, STREET,
    balustrade, paving, ring, shade_setts,
)

WATER_LEVEL = .301
POND_SEGMENTS = 32
INLET, OUTLET = 18, 21
POND_COPING = [(1.12,GROUND-.031),(1.095,.337),(1.025,.395),(.956,.391),(.920,WATER_LEVEL-.012)]
POND_WATER_EDGE = .974


def pond_edge(side, index, scale=1):
    a = index*math.tau/POND_SEGMENTS
    phase = .48 if side>0 else 0
    r = 1+.08*math.sin(2*a+phase)+.055*math.cos(3*a-phase)
    return (side*(POND_X+scale*1.43*r*math.cos(a)), POND_Y+scale*.84*r*math.sin(a))


def pond(materials, side, connected, tier):
    indices = list(range(POND_SEGMENTS))
    if tier=='low':
        indices = sorted(set(range(0,POND_SEGMENTS,2)) | {INLET-1,INLET+1,OUTLET,OUTLET+1})
    segments = len(indices)
    vertices = [(*pond_edge(side,i,s),z) for s,z in POND_COPING for i in indices]
    faces = []
    for row in range(4):
        for i, index in enumerate(indices):
            if connected and index in {INLET-1,INLET,OUTLET-1,OUTLET}:
                continue
            a,b = row*segments+i,row*segments+(i+1)%segments
            face = (a,b,b+segments,a+segments)
            faces.append(face if side>0 else face[::-1])
    surface = [(*pond_edge(side,i,POND_WATER_EDGE),WATER_LEVEL) for i in indices
               if not connected or i not in {INLET,OUTLET}]
    contour = tuple(range(len(surface)))
    objects = [mesh('Sculpted pond limestone coping',vertices,faces,materials['stone']),
               mesh('Sakura garden turquoise pond',surface,[contour if side>0 else contour[::-1]],materials['water'])]
    for a in [1,6,9,13,25,28]:
        x,y = pond_edge(side,a,.78)
        objects.append(lathe('Rounded pond lily leaf',[(.084,0),(.100,.013),(.075,.026)],7,
                             materials['leaf'],(x,y,WATER_LEVEL)))
        if a%3 != 0:
            objects.append(lathe('Water lily flower',[(.025,0),(.054,.026),(.078,.077),(.036,.058)],7,
                                 materials['cream' if a%2 else 'blossom'],(x,y,WATER_LEVEL+.022)))
    return objects


def bridge(materials, x, y, width, length, rise, base=STREET, tier='balanced', rail=True):
    """Stone voussoirs and stairs bear a curved footway with a clear span below."""
    half = length/2
    sections = {'low': 6, 'balanced': 8, 'high': 12}[tier] if rail else 4
    def deck(t):
        return base+rise*(1-t*t)
    points = [(-1+2*i/sections) for i in range(sections+1)]
    vertices = [(x+edge*width/2,y+t*half,deck(t)+offset)
                for t in points for edge,offset in [(-1,0),(1,0),(1,-.081),(-1,-.081)]]
    faces = [(i*4+j,(i+1)*4+j,(i+1)*4+(j+1)%4,i*4+(j+1)%4)
             for i in range(sections) for j in range(4)]
    # Outward winding on all four sides of the deck.
    faces = [face[::-1] for face in faces] + [(3,2,1,0),(sections*4,sections*4+1,sections*4+2,sections*4+3)]
    objects = [mesh('Arched limestone bridge deck',vertices,faces,materials['ivory'])]
    if not rail:
        return objects
    for edge in (-1,1):
        px = x+edge*width/2
        # A narrow coursed arch fascia, exposed on the outside of each parapet.
        ribs = [(px,y+t*half,deck(t)-.045) for t in points]
        if tier!='low':
            objects.append(tube('Bridge dressed stone arch bead',ribs,.04,materials['stone'],4))
        handrail = [(px,y+t*half,deck(t)+.205) for t in points]
        objects.append(tube('Bridge ivory handrail',handrail,.046,materials['ivory'],5))
        objects.append(tube('Bridge gilt coping',[(x,y,z+.042) for x,y,z in handrail],.018,materials['gold'],4))
        count = {'low': 4, 'balanced': 6, 'high': 8}[tier]
        for i in range(count+1):
            t = -1+2*i/count
            objects.append(lathe('Bridge carved baluster',
                [(.031,0),(.034,.053),(.021,.183)],5,materials['ivory'],(px,y+t*half,deck(t))))
        for t in (-1,1):
            objects.append(box('Bridge stone abutment',(px,y+t*half,base+.009),(.161,.173,.258),materials['stone'],.019))
    for t in points[1:-1]:
        objects.append(box('Bridge limestone tread',(x,y+t*half,deck(t)+.011),(width-.12,.045,.016),materials['stone'],.006))
    return objects


def parterre(materials, x, y, rx, ry, angle, seed, tier):
    """Low dressed-marble bed with clipped foliage and varied flowering tufts."""
    segments = {'low': 8, 'balanced': 12, 'high': 16}[tier]
    vertices = [(math.cos(i*math.tau/segments)*rx*r,math.sin(i*math.tau/segments)*ry*r,z)
                for r,z in [(1,GROUND), (1,.348), (.88,.389), (.76,.382)] for i in range(segments)]
    faces = [(row*segments+i,row*segments+(i+1)%segments,(row+1)*segments+(i+1)%segments,(row+1)*segments+i)
             for row in range(3) for i in range(segments)]
    objects = [mesh('Dressed stone parterre rim', vertices, faces, materials['ivory']),
               mesh('Planted parterre top',vertices[-segments:],[tuple(range(segments))],materials['leaf'])]
    rng = random.Random(seed)
    count = {'high': 12, 'balanced': 9, 'low': 4}[tier]
    for i in range(count):
        a = i*2.399963
        r = .72*math.sqrt((i+.5)/count)
        fx, fy = math.cos(a)*rx*r, math.sin(a)*ry*r
        size = .068 + rng.random() * .045
        h = .44 + rng.random() * .08
        peak = [(math.cos(j*math.tau/7)*size*1.32, math.sin(j*math.tau/7)*size*1.32, .395)
                for j in range(7)]
        objects.append(mesh('Parterre clipped leaves', [(0,0,h+.023)]+peak,
                            [(0,j+1,(j+1)%7+1) for j in range(7)],materials['grass'],(fx,fy,0),smooth=True))
        color = ['blossom','cream','purple','blossom','ribbon'][(seed+i)%5]
        center_z = h+.056
        offsets = [(math.cos(j*math.tau/10)*size*(.9 if j%2==0 else .52),
                    math.sin(j*math.tau/10)*size*(.9 if j%2==0 else .52), center_z+.02*(j%2==0))
                   for j in range(10)]
        objects.append(mesh('Five petal garden bloom',[(0,0,center_z)]+offsets,
                            [(0,j+1,(j+1)%10+1) for j in range(10)], materials[color], (fx,fy,0)))
    return transform_objects(objects,(x,y,0),rotation=angle)


def topiary(materials, x, y, scale, tier):
    sides = {'low': 5, 'balanced': 7, 'high': 9}[tier]
    objects = [lathe('Topiary carved stone pot',[(.18,0),(.20,.06),(.24,.21),(.261,.26)],sides,
                     materials['ivory'],(0,0,0))]
    for i in range(3):
        h, r = .16+i*.28, .39-i*.105
        profile = [(r*.72,h),(r,h+.10),(r*.78,h+.24),(.018,h+.56)]
        if tier=='low':
            profile.pop(2)
        objects.append(lathe('Conical clipped cypress',profile,sides,materials['leaf' if i<2 else 'grass']))
    return transform_objects(objects,(x,y,GROUND),scale)


def garden_bench(materials, x, y, yaw):
    objects = [
        box('Bench shaped timber seat',(0,0,.235),(.85,.29,.052),materials['wood'],.012),
        box('Bench timber back',(0,.143,.41),(.87,.071,.145),materials['wood'],.019),
    ]
    for px in (-.313,.313):
        objects.append(tube('Bench scrolled gilt support',[(px,-.10,.022),(px,-.08,.24),(px,.15,.31),
                            (px,.16,.52)],.028,materials['gold'],5))
    return transform_objects(objects,(x,y,STREET),rotation=yaw)


def gilded_heron(materials, x, y, yaw, tier):
    sides = 7 if tier=='low' else 12
    objects = [lathe('Heron statue stepped stone pedestal',
                     [(.206,0),(.208,.055),(.16,.088),(.129,.23),(.184,.269),(.184,.315)],sides,materials['ivory']),
               lathe('Heron statue gilt pedestal ring',[(.177,.255),(.185,.28),(.177,.298)],sides,materials['gold']),
               lathe('Heron sculpted torso',[(.035,.47),(.106,.55),(.13,.64),(.092,.74),(.037,.78)],
                     7 if tier=='low' else 10,materials['gold'])]
    objects.append(tube('Heron curved neck',[(0,-.01,.629),(.014,-.115,.735),(.017,-.086,.854),
                        (0,-.025,.925),(0,-.086,.974),(0,-.179,.961)], [.064,.053,.048,.042,.048,.019],
                        materials['gold'],7))
    objects.append(tube('Heron sharp beak',[(0,-.16,.965),(0,-.278,.916)],[.038,.004],materials['gold'],5))
    for side in (-1,1):
        objects.append(tube('Heron raised leg',[(side*.033,.044,.32),(side*.039,.04,.48),(side*.04,.01,.55)],
                            .024,materials['gold'],5))
        contour = [(side*.062,-.061,.647),(side*.16,.062,.74),(side*.29,.21,.85),
                   (side*.193,.205,.65),(side*.115,.16,.537),(side*.07,.09,.551)]
        n = len(contour)
        front = tuple(range(n))
        facets = [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
        solids = contour+[(x,y+.027,z) for x,y,z in contour]
        faces = [front[::-1],tuple(range(n,n*2))]+facets
        objects.append(mesh('Heron raised wing relief',solids,faces if side>0 else [face[::-1] for face in faces],materials['gold']))
    return transform_objects(objects,(x,y,STREET),.76,yaw)


def radial_marble(materials, tier, connected):
    x,y,_ = FOUNTAIN
    objects = []
    bands = [(1.37,1.56),(1.56,1.91),(1.91,PLAZA_RADIUS)]
    segments = 28 if tier=='low' else 48
    gap = .077 if connected else 0
    for start in (0,math.pi):
        arc = [start+gap+(math.pi-gap*2)*i/(segments//2) for i in range(segments//2+1)]
        for name,inner,outer,height in [('stone',1.355,PLAZA_RADIUS+.052,STREET-.008),
                                       ('gold',2.197,2.229,STREET+.018),
                                       ('gold',1.553,1.575,STREET+.018)]:
            vertices = [(x+r*math.cos(a),y+r*math.sin(a),height) for r in (inner,outer) for a in arc]
            row = len(arc)
            faces = [(i,i+row,i+row+1,i+1) for i in range(row-1)]
            objects.append(mesh('Ceremonial court '+name,vertices,faces,materials[name]))
        vertices,faces = [],[]
        for inner,outer in bands:
            for a,b in zip(arc,arc[1:]):
                i=len(vertices)
                vertices.extend((x+r*math.cos(theta),y+r*math.sin(theta),STREET+.011)
                                for r,theta in [(inner+.012,a+.006),(outer-.012,a+.006),
                                                (outer-.012,b-.006),(inner+.012,b-.006)])
                faces.append(tuple(range(i,i+4)))
        tile = mesh('Radial marble pavers',vertices,faces,materials['paving'])
        shade_setts(tile)
        objects.append(tile)
    return objects


def entrance_gate(materials, tier):
    y = -6.70
    objects = [
        arch('Open gilded ceremonial gate',1.22,1.28,.25,(0,y,STREET),materials['ivory'],.151,10),
        arch('Gate sculpted gold archivolt',1.15,1.24,.068,(0,y-.146,STREET),materials['gold'],.053,10),
        arch('Gate sapphire inner reveal',1.11,1.208,.10,(0,y-.019,STREET),materials['ribbon'],.032,10),
    ]
    objects += crest(materials,0,y-.136,STREET+1.50,.36)
    for side in (-1,1):
        x = side*.845
        objects += pilaster(materials,x,y-.125,STREET,.80,tier)
        objects.append(lathe('Gate finial pedestal',[(.128,0),(.131,.07),(.093,.16)],8,materials['stone'],(x,y,1.145)))
        objects += dome(materials,x,y,1.292,.112,.155,tier)
        objects += balustrade(materials,(x,y),(side*2.60,y),GROUND+.042,.255,.28,tier)
    return objects


def courtyard(materials, tier, connected):
    objects = radial_marble(materials,tier,connected) + entrance_gate(materials,tier)
    y, radius = -5.65,.54
    objects.append(ring('Entrance compass outer inlay',0,y,STREET+.016,radius-.025,radius,materials['gold'],36))
    objects.append(ring('Entrance inner gold inlay',0,y,STREET+.017,.134,.156,materials['gold'],28))
    vertices, faces = [], []
    for i in range(8):
        a = i*math.pi/4
        start = len(vertices)
        vertices.extend((r*math.cos(a+t),y+r*math.sin(a+t),STREET+.019)
                        for r,t in [(.15,-.27),(.47 if i%2==0 else .33,0),(.15,.27)])
        faces.append(tuple(range(start,start+3)))
    objects.append(mesh('Gilded eight-point court compass',vertices,faces,materials['gold']))
    for side in (-1,1):
        objects += gilded_heron(materials,side*1.72,-.99,-side*.36,tier)
        for x,y,rx,ry,angle,seed in [
            (2.07,-1.33,.43,.81,.58,3),
            (2.08,-4.10,.47,.76,-.57,14),
            (1.58,-6.27,.59,.43,0,39),
        ]:
            objects += parterre(materials,side*x,y,rx,ry,side*angle,seed,tier)
        objects += topiary(materials,side*1.84,-5.82,.75,tier)
        objects += garden_bench(materials,side*1.77,-5.18,side*.16)
    return objects


def gardens(materials, tier, connected):
    objects = []
    for side in (-1,1):
        objects += pond(materials,side,connected,tier)
        objects += bridge(materials,side*POND_X,POND_Y,.83,2.13,.32,tier=tier)
        x,y = side*6.57,-.48
        objects.append(lathe('Pavilion dressed stone dais',[(.633,GROUND),(.633,.372),(.599,.39)],16,materials['ivory'],(x,y,0)))
        objects += generate_pavilion(materials,tier,(x,y,.388),.53,side*.17)
        objects.append(ring('Pavilion gilt terrace inlay',x,y,.394,.593,.606,materials['gold'],24))
        for x,y,rx,ry,angle,seed in [
            (5.89,-1.97,.42,.52,-.50,12),
            (5.53,.17,.64,.319,-.36,28),
            (3.10,-.06,.33,.38,.20,41),
            (6.47,-3.98,.37,.41,0,7),
            (4.75,4.36,.54,.86,.18,33),
        ]:
            objects += parterre(materials,side*x,y,rx,ry,angle*side,seed+(4 if side>0 else 0),tier)
        for x,y,scale in [(3.37,.19,.65),(5.63,.12,.48),(6.37,3.92,.78),(5.47,5.79,.73)]:
            if tier=='low' and y>3:
                continue
            objects += topiary(materials,side*x,y,scale,tier)
        objects += garden_bench(materials,side*5.46,-2.16,math.pi+side*.21)
        objects += paving(materials,'Belvedere connecting walk',side*6.47,-1.12,.72,.62,STREET+.004,.33,.23*side)
    return objects


def canal(materials, name, points, width, pond_mouth=None):
    """Wetted strip and two dressed banks. The water is below pedestrian grade."""
    cross_sections = []
    for i,(x,y) in enumerate(points):
        a,b = points[max(0,i-1)], points[min(len(points)-1,i+1)]
        dx,dy = b[0]-a[0], b[1]-a[1]
        length = math.hypot(dx,dy)
        cross_sections.append((x,y,-dy/length,dx/length))
    # The portal shares the pond coping's exact cross-section and its wetted
    # chord. Match left and right to the canal's direction on either bank.
    mouth_section, mouth_side, mouth_indices = None, None, {}
    if pond_mouth is not None:
        end, mouth_side, index = pond_mouth
        mouth_section = 0 if end=='start' else len(points)-1
        x,y,nx,ny = cross_sections[mouth_section]
        px,py = pond_edge(mouth_side,index-1,POND_WATER_EDGE)
        left = (px-x)*nx+(py-y)*ny > 0
        mouth_indices = {-1: index+1 if left else index-1, 1: index-1 if left else index+1}

    vertices = []
    for i,(x,y,nx,ny) in enumerate(cross_sections):
        for edge in (-1,1):
            point = (x+nx*edge*width/2,y+ny*edge*width/2)
            if i==mouth_section:
                point = pond_edge(mouth_side,mouth_indices[edge],POND_WATER_EDGE)
            vertices.append((*point,WATER_LEVEL))
    faces = [(2*i,2*i+2,2*i+3,2*i+1) for i in range(len(points)-1)]
    objects = [mesh(name+' water',vertices,faces,materials['water'])]
    for side in (-1,1):
        rows = [(.49,.292),(.50,.323),(.72,.351),(.94,.345),(.99,GROUND-.009)]
        vertices = []
        for i,(x,y,nx,ny) in enumerate(cross_sections):
            if i==mouth_section:
                vertices.extend((*pond_edge(mouth_side,mouth_indices[side],s),z) for s,z in reversed(POND_COPING))
            else:
                vertices.extend((x+side*nx*w*width,y+side*ny*w*width,z) for w,z in rows)
        stride = len(rows)
        faces = [(i*stride+j,i*stride+j+1,(i+1)*stride+j+1,(i+1)*stride+j)
                 for i in range(len(points)-1) for j in range(stride-1)]
        objects.append(mesh(name+' cut limestone bank',vertices,[f[::-1] for f in faces] if side>0 else faces,materials['stone']))
    return objects


def waterways(materials, tier):
    objects = []
    for side in (-1,1):
        def mirror(points):
            return [(side*x,y) for x,y in points]
        feed = mirror([(1.24,FOUNTAIN[1]),(2.44,FOUNTAIN[1]),(2.65,-2.59),(2.76,-2.26),(2.83,-1.71),(3.02,-1.29)])
        objects += canal(materials,'Fountain to garden rill',feed+[pond_edge(side,INLET,POND_WATER_EDGE)],.235,
                         pond_mouth=('end',side,INLET))
        outlet = mirror([(3.61,-1.87),(3.22,-2.27),(3.01,-2.86),(2.98,-3.41),(2.98,-6.68),
                         (3.04,-6.91),(3.29,-7.07),(5.72,-7.07),(5.91,-7.13),(OUTLET_X,-7.33)])
        objects += canal(materials,'Garden to foundation aqueduct',[pond_edge(side,OUTLET,POND_WATER_EDGE)]+outlet,.234,
                         pond_mouth=('start',side,OUTLET))
        # Recessed transverse spans keep both pedestrian routes continuous.
        objects += transform_objects(bridge(materials,0,0,.60,.66,.072,base=STREET+.014,tier=tier,rail=False),
                                     (side*2.98,MARKET_Y,0),rotation=math.pi/2)
        objects += bridge(materials,side*1.88,FOUNTAIN[1],.55,.55,.041,base=STREET+.025,tier=tier,rail=False)
        x,y = side*OUTLET_X,-7.29
        objects.extend([
            arch('Dressed aqueduct mouth',.268,.211,.23,(x,y,GROUND-.018),materials['ivory'],.070,8),
            arch('Aqueduct brass trim',.244,.190,.048,(x,y-.12,GROUND-.012),materials['gold'],.020,8),
            box('Aqueduct lintel',(x,y,.507),(.478,.186,.067),materials['stone'],.015),
        ])
        for dx in (-.201,.201):
            objects.append(box('Aqueduct dressed cheek',(x+dx,y,.372),(.104,.239,.22),materials['stone'],.015))
        for dx in (-.075,0,.075):
            objects.append(box('Aqueduct brass grille',(x+dx,y-.137,.35),(.017,.028,.156),materials['gold'],.004))
    return objects
