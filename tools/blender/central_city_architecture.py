"""Palace wings, ceremonial gates and shopfront modules for the royal capital."""

import math

from core import arch, arch_panel, box, lathe, mesh, transform_objects, tube
import generate_castles as castle
from generate_villages import generate_house
from central_city_layout import GROUND, MARKET, MARKET_Y, STREET, balustrade, paving, staircase


def remove_parts(parts, prefixes):
    import bpy
    keep = []
    for part in parts:
        if part.name.startswith(prefixes):
            bpy.data.objects.remove(part, do_unlink=True)
        else:
            keep.append(part)
    return keep


def crest(materials, x, y, z, size):
    """Three raised fleur-de-lis leaves and a gilt belt, facing the avenue."""
    contours = [
        [(0,-.31),(-.10,-.09),(-.14,.17),(0,.52),(.14,.17),(.10,-.09)],
        [(-.08,-.21),(-.21,-.15),(-.34,.01),(-.45,-.03),(-.40,.18),(-.25,.24),(-.13,.13)],
        [(.08,-.21),(.13,.13),(.25,.24),(.40,.18),(.45,-.03),(.34,.01),(.21,-.15)],
    ]
    objects = []
    for shape in contours:
        vertices = [(px*size, 0, pz*size) for px,pz in shape]
        # Orient each relief outward, independently of the contour order.
        area = sum(ax*bz-bx*az for (ax,az),(bx,bz) in zip(shape,shape[1:]+shape[:1]))
        face = tuple(range(len(shape)))
        objects.append(mesh('Raised fleur-de-lis', vertices, [face if area>0 else face[::-1]],
                            materials['gold'], (x,y,z)))
    objects.append(box('Crest belt', (x,y-.006,z-.17*size), (.38*size,.027,.067*size), materials['gold'], .007))
    return objects


def banner(materials, x, y, z):
    vertices = [(-.26,0,.67),(-.23,-.038,.14),(0,-.065,0),(.23,-.04,.14),(.26,0,.67)]
    objects = [
        mesh('Sapphire royal gonfalon', vertices, [(0,1,2,3,4)], materials['ribbon'], (x,y,z)),
        tube('Gilt banner hem', [(x+px,y+py-.012,z+pz) for px,py,pz in vertices], .018, materials['gold'], 4),
        box('Gilt banner crossbar', (x,y-.010,z+.66), (.68,.06,.07), materials['gold'], .013),
    ]
    return objects + crest(materials,x,y-.052,z+.34,.31)


def pilaster(materials, x, y, floor, height, tier):
    sides = {'low': 4, 'balanced': 6, 'high': 8}[tier]
    profile = [(.108,.115),(.072,.218),(.071,height-.15),(.116,height-.055)]
    if tier=='low':
        profile = [profile[0],profile[-2],profile[-1]]
    return [
        box('Pilaster dressed plinth', (x,y,floor+.065), (.265,.255,.13), materials['stone'], .02 if tier=='high' else 0),
        lathe('Ivory column with carved capital',profile,sides,materials['ivory'], (x,y,floor)),
        box('Gilt column necking', (x,y,floor+height-.055), (.222,.214,.048), materials['gold'], 0),
    ]


def lancet(materials, width, height, position, yaw=0, trim='stone'):
    """Thin moulding, recessed pane and an inset mullion on an existing wall."""
    steps = 6
    spring, r = height-width/2, width/2
    outlines = []
    for radius in (r,r+.033):
        outlines += [(-radius,0),(-radius,spring)]
        outlines += [(radius*math.cos(math.pi-i*math.pi/steps),spring+radius*math.sin(math.pi-i*math.pi/steps))
                     for i in range(1,steps+1)]
        outlines.append((radius,0))
    n = len(outlines)//2
    vertices = [(x,-.026,z) for x,z in outlines]
    faces = [(i,i+1,n+i+1,n+i) for i in range(n-1)]
    objects = [
        mesh('Dressed window frame', vertices, faces, materials[trim]),
        mesh('Recessed warm pane',[(x,-.004,z) for x,z in outlines[:n]],[tuple(reversed(range(n)))],materials['window']),
        box('Window cross mullion',(0,-.027,height*.41),(.021,.026,height*.78),materials['wood'],0),
        box('Dressed window sill',(0,-.045,-.024),(width+.116,.106,.055),materials[trim],0),
    ]
    return transform_objects(objects,position,rotation=yaw)


def dome(materials, x, y, eave, radius, height, tier):
    sides = 24 if tier == 'high' else 16 if tier == 'balanced' else 12
    miniature = radius < .2
    if miniature:
        sides = 12 if tier == 'high' else 8
    profile = [(radius*r, height*z) for r,z in [
        (1.02,0),(1.04,.09),(.94,.32),(.74,.62),(.46,.83),(.15,.97),(.025,1),
    ]]
    if tier=='low':
        profile = profile[::2]
    finial = .48 if miniature else 1
    objects = [
        lathe('Sapphire dome', profile, sides, materials['blue'], (x,y,eave)),
        lathe('Dome gilt eave', [(radius*1.045,-.027),(radius*1.054,.026),(radius*1.037,.068)],
              sides, materials['gold'], (x,y,eave)),
        lathe('Dome gilded finial', [(r*finial,z*finial) for r,z in [(.085,0),(.105,.068),(.062,.136),(.019,.25),(.006,.31)]],
              6 if miniature else 8, materials['gold'], (x,y,eave+height-.02)),
    ]
    ribs = 4 if tier=='low' or miniature else 8
    if miniature and tier!='high':
        ribs = 0
    for i in range(ribs):
        a = i*math.tau/ribs
        points = [(x+math.cos(a)*(r+.009),y+math.sin(a)*(r+.009),eave+z+.016) for r,z in profile]
        objects.append(tube('Dome thin gilt rib', points, .014, materials['gold'], 4))
    return objects


def wing_tower(materials, side, tier):
    x, y, z = side*6.22, 1.93, .55
    objects = [
        lathe('Octagonal rotunda ashlar wall',
              [(.85,0),(.85,.15),(.738,.21),(.738,1.61),(.82,1.68),(.82,2.13),(.91,2.20)],
              8, materials['ivory'], (x,y,z), smooth=False),
        lathe('Rotunda gilt stringcourse', [(.855,1.65),(.86,1.69),(.855,1.725)],
              8, materials['gold'], (x,y,z), smooth=False),
        lathe('Rotunda moulded cornice', [(.855,2.10),(.927,2.15),(.927,2.22)],
              8, materials['stone'], (x,y,z), smooth=False),
    ]
    for i in ((0,1,2,6,7) if tier=='low' else (0,1,2,4,6,7)):
        angle = i*math.pi/4+math.pi/8
        dx, dy = math.sin(angle), -math.cos(angle)
        objects += lancet(materials,.245,.76,(x+.695*dx,y+.695*dy,z+.42),angle)
        if tier!='low' or i in (0,7):
            objects += lancet(materials,.16,.245,(x+.785*dx,y+.785*dy,z+1.81),angle,'gold')
    for i in range(8):
        angle = i*math.pi/4
        objects += pilaster(materials,x+.719*math.sin(angle),y-.719*math.cos(angle),z+.16,1.48,tier)
    objects += dome(materials, x,y,z+2.22,.875,.99,tier)
    return objects


def arcade(materials, side, tier):
    """A walkable loggia with open arches and a deep covered corridor."""
    x, y, floor = side*4.13, 1.97, .55
    length, depth, head = 2.85, 1.46, 2.28
    objects = []
    for front,face_y in [(True,y-depth/2),(False,y+depth/2)]:
        for i in range(3):
            center = x+(i-1)*.90
            steps = 8 if tier!='low' else 6
            objects.append(arch('Open limestone arcade bay',.69,1.52,.18,(center,face_y,floor),
                                materials['ivory'],.106,steps))
            if front:
                inner = [(center-.34,face_y-.101,floor),
                         (center-.34,face_y-.101,floor+1.174)]
                inner += [(center+.34*math.cos(math.pi-j*math.pi/steps),face_y-.101,
                           floor+1.174+.34*math.sin(math.pi-j*math.pi/steps)) for j in range(1,steps+1)]
                inner.append((center+.34,face_y-.101,floor))
                objects.append(tube('Gilt inner archivolt',inner,.018,materials['gold'],3))
                objects.append(box('Arcade carved keystone',(center,face_y-.102,floor+1.58),
                                   (.155,.083,.17),materials['stone'],.021 if tier=='high' else 0))
            # Solid spandrels fill the wedge between each arch and the entablature.
            radius, spring = .451, floor+1.52-.345
            curve = [(center-radius*math.cos(i*math.pi/steps), face_y-.087,
                      spring+radius*math.sin(i*math.pi/steps)) for i in range(steps+1)]
            contour = curve + [(center+radius,face_y-.087,head),(center-radius,face_y-.087,head)]
            # Both faces are visible through the covered corridor.
            for facing in (-1,1):
                surface = [(px,face_y+facing*.088,pz) for px,_,pz in contour]
                order = tuple(range(len(surface)))
                objects.append(mesh('Arcade ashlar spandrel',surface,[order if facing<0 else order[::-1]],materials['ivory']))
        if front:
            for i in range(4):
                objects += pilaster(materials,x+(i-1.5)*.90,face_y-.12,floor+.02,1.13,tier)
    objects.extend([
        box('Covered arcade coffer soffit',(x,y,head+.025),(length,depth+.20,.105),materials['stone'],.024),
        box('Gallery ivory frieze',(x,y,head+.145),(length+.06,depth+.23,.19),materials['ivory'],.018),
        box('Gallery gilt cornice',(x,y,head+.235),(length+.095,depth+.28,.055),materials['gold'],.012),
    ])
    objects += castle._hip_roof(materials,length+.15,depth+.31,.53,(x,y,head+.26),'Sapphire gallery roof')
    for px in (x-.49,x+.49):
        objects += castle._gable_roof(materials,.48,.44,.29,(px,y-.67,head+.31),'Gallery dormer')
        objects += lancet(materials,.134,.233,(px,y-.909,head+.332),trim='gold')
    return objects


def palace_expansion(materials, tier):
    objects = [box('Keep dressed limestone platform',(0,3.76,.502),(6.88,4.92,.434),materials['stone'],.038)]
    objects += paving(materials,'Raised palace court',0,3.76,6.90,4.92,.737,.52)
    objects += paving(materials,'Palace arrival landing',0,-.04,2.46,.69,STREET,.42)
    objects += staircase(materials,0,1.31,2.05,8,.755,STREET+.022,.132,runner=True)
    objects += transform_objects(staircase(materials,0,0,.86,5,.736,STREET+.016,.108),
                                 (0,6.22,0),rotation=math.pi)
    for side in (-1,1):
        # Stone cheek and rail meet the first tread and the keep landing.
        inner = side*1.265
        outer = side*1.36
        points = [(inner,1.30,.87),(outer,.27,.49)]
        objects.append(tube('Sculpted stair handrail',points,.055,materials['ivory'],6))
        objects.append(tube('Gilded handrail cap',[(x,y,z+.045) for x,y,z in points],.024,materials['gold'],5))
        for i in range(5):
            r = i/4
            x, y, top = inner+(outer-inner)*r, 1.30-1.03*r, .86-.38*r
            objects.append(box('Ceremonial stair baluster',(x,y,top-.125),(.064,.065,.25),materials['ivory'],.012))
        objects.append(box('Wing court limestone foundation',(side*5.07,2.03,.399),(4.13,2.91,.249),materials['stone'],.022))
        objects.append(box('Wing return terrace',(side*3.45,.66,.414),(.73,.60,.27),materials['stone'],.018))
        objects += paving(materials,'Wing court terrace',side*5.07,2.03,4.13,2.91,.55,.47)
        objects += staircase(materials,side*4.53,.608,.83,4,.555,STREET+.018,.112)
        objects += balustrade(materials,(side*5.11,.475),(side*6.87,.475),.55,.235,.29,tier)
        objects += balustrade(materials,(side*6.87,.475),(side*6.87,1.13),.55,.235,.30,tier)
        objects += balustrade(materials,(side*3.56,3.46),(side*6.55,3.46),.55,.225,.29,tier)
        objects += paving(materials,'Rear terrace ascent',side*4.06,4.26,.80,1.60,STREET+.016,.4)
        rear_stairs = staircase(materials,0,0,.87,4,.555,STREET+.02,.122)
        objects += transform_objects(rear_stairs,(side*4.06,3.22,0),rotation=math.pi)
        objects += arcade(materials,side,tier)
        objects += wing_tower(materials,side,tier)
        objects += banner(materials,side*2.55,1.716,2.35)
    return objects


def market_massing(materials):
    objects = []
    for x,y,scale,yaw,_,_ in MARKET:
        body = box('Merchant court plot massing', (x,y,STREET+.87*scale), (1.65*scale,1.5*scale,1.74*scale), materials['ivory'])
        body.rotation_euler.z = yaw
        objects.append(body)
    return objects


def striped_awning(materials, width, back_y, front_y, high, low, tint):
    vertices, faces = [], {tint: [], 'cream': []}
    count = 9
    for i in range(count):
        x0, x1 = width*(i/count-.5), width*((i+1)/count-.5)
        a = len(vertices)
        vertices.extend([(x0,front_y,low),(x1,front_y,low),(x1,back_y,high),(x0,back_y,high),
                         (x0,front_y,low-.10),(x1,front_y,low-.10)])
        faces[tint if i%2==0 else 'cream'].extend([(a,a+1,a+2,a+3),(a+4,a+5,a+1,a)])
    return [mesh('Tailored striped shop canvas', vertices, polygons, materials[key]) for key,polygons in faces.items()] + [
        box('Shop awning brass braid',(0,front_y-.012,low-.095),(width+.018,.035,.028),materials['gold'],.005)
    ]


def mansard(materials):
    profiles = [(1.00,.837,2.174),(.88,.738,2.285),(.63,.515,2.77),(.42,.37,3.05)]
    vertices = [(sx*w,sy*d,height) for w,d,height in profiles for sx,sy in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    faces = [(i+j*4,(i+1)%4+j*4,(i+1)%4+(j+1)*4,i+(j+1)*4) for i in range(4) for j in range(len(profiles)-1)]
    objects = [
        mesh('Shaped sapphire mansard roof',vertices,faces+[(12,13,14,15)],materials['blue']),
        box('Mansard gilt ridge',(0,0,3.065),(.86,.054,.054),materials['gold'],.01),
        box('Mansard projecting ivory eave',(0,0,2.166),(2.06,1.705,.086),materials['ivory'],.02),
        box('Mansard dormer chamber',(0,-.665,2.45),(.56,.40,.53),materials['ivory'],.017),
    ]
    objects += castle._gable_roof(materials,.62,.50,.31,(0,-.657,2.69),'Mansard dormer')
    objects += lancet(materials,.25,.414,(0,-.871,2.305),trim='gold')
    for sx in (-1,1):
        for sy in (-1,1):
            points = [(sx*(w+.011),sy*(d+.011),z+.017) for w,d,z in profiles]
            objects.append(tube('Gilt mansard hip',points,.017,materials['gold'],4))
    return objects


def merchant_building(materials, tier, variant, trim):
    parts = generate_house(materials,variant,'low' if tier!='high' else tier)
    parts = remove_parts(parts,('Cafe sweeping awning','Cafe gold awning edge'))
    if trim == 'mansard':
        parts = remove_parts(parts,('Cottage pitched slate roof','Cottage gold ridge cap',
                                   'Timber gable bargeboard','Raised roof tile seam','Gable attic window'))
        parts += mansard(materials)
    if trim in ('mansard','bookshop','florist'):
        parts += striped_awning(materials,1.52,-.709,-1.12,1.51,1.24,'blossom' if trim=='florist' else 'blue')
        parts += [
            box('Merchant gilt sign edge',(0,-.74,1.72),(.59,.053,.19),materials['gold'],.025),
            box('Merchant enamel sign',(0,-.777,1.72),(.52,.041,.142),materials['ribbon'],.022),
        ]
        parts += crest(materials,0,-.803,1.723,.148)
    if trim=='florist':
        for i in range(3):
            x = -.56+i*.56
            parts.append(lathe('Florist terra-cotta pot',[(.082,0),(.116,.162),(.127,.18)],8,materials['wood'],(x,-1.12,.07)))
            parts.append(lathe('Florist flowers',[(.095,.04),(.14,.12),(.108,.22),(.035,.23)],7,
                               materials['blossom'],(x,-1.12,.19)))
    if trim in ('clockmaker','potter'):
        tint = 'leaf' if trim=='potter' else 'ribbon'
        parts += striped_awning(materials,.78,-.736,-1.00,1.34,1.17,tint)
        for x in (-.61,.61):
            parts.append(box('Artisan projecting sill',(x,-.752,.66),(.35,.23,.064),materials['cream'],.013))
        if trim == 'clockmaker':
            parts.append(arch_panel('Watchmaker gilt trade sign',.27,.33,.058,(.535,-.797,1.25),materials['gold'],8))
        else:
            for x in (-.58,.58):
                parts.append(lathe('Glazed potter wares',[(.085,0),(.128,.15),(.064,.26),(.087,.285)],8,materials['purple'],
                                   (x,-.95,.12)))
    if trim == 'balcony':
        parts += lancet(materials,.29,.55,(0,-.726,1.02))
        if tier!='high':
            parts.append(box('Boutique balcony ledge',(.15,-.925,1.181),(1.04,.47,.105),materials['stone'],.012))
            parts += balustrade(materials,(-.38,-1.151),(.68,-1.151),1.218,.23,.23,tier)
    back = .682 if variant in ('cafe','townhouse') else .696
    parts += lancet(materials,.34,.66,(0,back,.81),math.pi)
    tall = variant in ('cafe','townhouse')
    width = 1.65 if tall else 1.5
    for side in (-1,1):
        parts += lancet(materials,.24,.53,(side*(width/2+.006),-.18,.62),side*math.pi/2)
        parts.append(box('Market dressed side belt',(side*(width/2+.015),0,1.28),
                         (.060,1.34,.075),materials['cream'],0))
        if tall and tier!='low':
            parts += lancet(materials,.27,.51,(side*(width/2+.006),.14,1.48),side*math.pi/2)
    if tier=='high':
        for x in (-.46,.46):
            parts += lancet(materials,.23,.44,(x,back,1.49),math.pi)
    return parts


def merchant_row(materials, tier):
    objects = []
    for x,y,scale,rotation,variant,trim in MARKET:
        platform = STREET+.055
        objects += paving(materials,'Dressed shop doorstep court',x,y,1.94*scale,2.03*scale,platform,.39,rotation)
        objects += transform_objects(merchant_building(materials,tier,variant,trim),(x,y,platform),scale,rotation)
    for side in (-1,1):
        # Exposed paving at the junction leaves room around the shops and canals.
        objects += paving(materials,'Merchant square apron',side*4.78,MARKET_Y+.63,2.54,.39,STREET+.012,.38)
        objects += paving(materials,'Artisan forecourt',side*5.23,-5.87,.72,1.28,STREET,.33,.15*side)
        objects += paving(materials,'Townhouse door walk',side*3.39,-5.74,.54,1.32,STREET+.003,.35)
        for x,y in [(5.14,MARKET_Y-.51),(6.87,MARKET_Y+.37)]:
            objects.extend([
                lathe('Public square urn pedestal',[(.14,0),(.136,.055),(.076,.135),(.117,.19)],8,
                      materials['stone'],(side*x,y,STREET)),
                lathe('Public square gilt urn',[(.09,0),(.121,.055),(.095,.13),(.124,.18)],8,
                      materials['gold'],(side*x,y,STREET+.19)),
            ])
    if tier!='low':
        for x,y in [(-5.42,-4.28),(-5.64,-4.76)]:
            objects += [
                lathe('Cafe turned table leg',[(.085,0),(.085,.055),(.034,.102),(.037,.28)],
                      8,materials['gold'],(x,y,STREET)),
                lathe('Cafe round walnut top',[(.18,.27),(.19,.282),(.19,.317),(.166,.319)],
                      12,materials['wood'],(x,y,STREET)),
                lathe('Cup and saucer',[(.046,.318),(.049,.326),(.025,.33),(.033,.372)],
                      8,materials['cream'],(x+.05,y-.04,STREET)),
            ]
    return objects
