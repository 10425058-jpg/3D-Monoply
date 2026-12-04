"""Original architectural modules and nine authored island compositions."""

from math import atan2, cos, pi, sin, tau

from mathutils import Vector

from core import arch, box, lathe, mesh, transform_objects, tube
from royal_island_landscape import LANDFORMS, PONDS, connection, oval, pier, pool, section, strip


class Estate:
    def __init__(self, materials, tier, wet):
        self.m = materials
        self.tier = tier
        self.wet = wet
        self.sides = (8, 9, 12, 18)[tier]
        self.objects = []

    def block(self, name, location, dimensions, material='ivory', bevel=.025, turn=0):
        obj = box(name, location, dimensions, self.m[material], bevel if self.tier >= 2 else 0)
        obj.rotation_euler.z = turn
        self.objects.append(obj)

    def bead(self, name, points, radius, material='gold', sides=6):
        self.objects.append(tube(name, points, radius, self.m[material], min(sides, (4, 5, 5, 8)[self.tier])))

    def turn(self, name, profile, location, material, sides=None, stretch=1):
        segments = sides or self.sides
        if max(radius for radius, _ in profile) < .25:
            segments = min(segments, 8 if self.tier >= 2 else 6)
        obj = lathe(name, profile, segments, self.m[material], location)
        obj.scale.y = stretch
        self.objects.append(obj)
        return obj

    def paving(self, points, width, gold=False):
        self.objects.append(strip('Jointed limestone path', points, width, self.m['path']))
        for index in (0, 1):
            edge = [(*pair[index], points[i][2]+.012) for i, pair in enumerate(section(points,width))]
            self.bead('Paving edge inlay',edge,.023 if gold else .04,'gold' if gold else 'shadow',5)

    def terrace(self, x, y, rx, ry, z, start=-.14):
        self.turn('Terrace footing and projecting cornice',[(rx-.16,start),(rx+.015,.07),(rx-.045,z-.2),
                  (rx+.08,z-.12),(rx+.07,z-.035),(rx-.035,z)],(x,y,0),'ivory',self.sides*2,ry/rx)
        self.turn('Terrace string course',[(rx+.015,z-.11),(rx+.092,z-.103),(rx+.092,z-.065),(rx+.025,z-.055)],
                  (x,y,0),'gold',self.sides*2,ry/rx)

    def column(self, x, y, base, height, radius):
        self.turn('Flared capital and turned column',[(radius*1.40,0),(radius*1.40,.11),(radius,.15),
            (radius*.86,height-.18),(radius*1.38,height-.11),(radius*1.38,height)],(x,y,base),'ivory',max(8,self.sides-4))
        self.turn('Capital gilt band',[(radius*1.30,height-.12),(radius*1.42,height-.115),(radius*1.42,height-.065)],
                  (x,y,base),'gold',max(8,self.sides-4))

    def cloth(self, name, points, front, material):
        count = len(points)
        edges = set()
        for face in front:
            for a,b in zip(face,(*face[1:],face[0])):
                if (b,a) in edges:
                    edges.remove((b,a))
                else:
                    edges.add((a,b))
        faces = front + [tuple(count+i for i in reversed(face)) for face in front]
        faces += [(b,a,count+a,count+b) for a,b in sorted(edges)]
        points = [*points,*[(x,y+.018,z) for x,y,z in points]]
        self.objects.append(mesh(name,points,faces,self.m[material]))

    def window(self, x, y, z, width, height, angle=0, door=False):
        m = self.m
        segments = 8 if self.tier >= 2 else 5

        def pane(name, w, h, inset, sill, material):
            radius = w/2
            plan = [(-radius,inset,sill),(radius,inset,sill),(radius,inset,sill+h-radius)]
            plan.extend((radius*cos(i*pi/segments),inset,sill+h-radius+radius*sin(i*pi/segments))
                        for i in range(1,segments+1))
            return mesh(name,plan,[tuple(range(len(plan)))],m[material])

        details = [pane('Rosewood glazing surround',width+.11,height+.07,-.041,0,'wood'),
                   pane('Recessed glowing pane',width*.81,height*.87,-.061,.044,'glass')]
        if self.tier:
            details.extend([box('Gold window mullion',(0,-.079,height*.48),(.036,.038,height*.86),m['gold'],0),
                            box('Limestone sill',(0,0,-.017),(width+.22,.19,.073),m['ivory'],0)])
            if door or self.tier >= 3:
                details.append(arch('Carved stone archivolt',width+.10,height+.075,.13,(0,-.009,-.013),m['ivory'],.075,segments))
            if door or self.tier >= 2:
                details.append(box('Gold window transom',(0,-.076,height*.49),(width*.81,.035,.035),m['gold'],0))
        self.objects += transform_objects(details, (x,y,z), rotation=angle)

    def banner(self, x, y, top, width=.60, height=1.05):
        outline = [(-width/2,0),(-width/2,-height*.76),(0,-height),(width/2,-height*.76),(width/2,0)]
        self.cloth('Sapphire swallowtail pennant',[(x+a,y,top+b) for a,b in outline],[(0,1,2,3,4)],'blue')
        self.bead('Corded banner edge',[(x+a,y-.024,top+b) for a,b in [*outline,outline[0]]],.021,'gold',5)
        self.bead('Banner crossbar',[(x-width*.68,y,top+.025),(x+width*.68,y,top+.025)],.038,'gold',6)
        self.star(x,y-.034,top-height*.42,width*.28,vertical=True)

    def pennant(self, x, y, z, size=1):
        self.bead('Spire flagstaff',[(x,y,z),(x,y,z+.69*size)],.024*size,'gold',5)
        n = 7
        cloth = []
        for i in range(n):
            u = i/(n-1)
            fold = sin(u*tau*.85)*.14*size
            cloth.extend([(x+u*size,y+fold,z+(.63+sin(u*pi)*.099)*size),
                          (x+u*size,y+fold,z+(.34+.14*u+sin(u*pi)*.084)*size)])
        faces = [(i,i+1,i+3,i+2) for i in range(0,len(cloth)-2,2)]
        self.cloth('Folded royal spire flag',cloth,faces,'blue')

    def star(self, x, y, z, radius, vertical=False, material='gold'):
        points = []
        for i in range(16):
            angle = pi/2+i*tau/16
            r = radius * (1 if i % 4 == 0 else .67 if i % 2 == 0 else .24)
            points.append((x+r*cos(angle), y if vertical else y+r*sin(angle), z+r*sin(angle) if vertical else z))
        crown = (x,y-.053,z) if vertical else (x,y,z+.033)
        self.objects.append(mesh('Chased eight-point royal emblem',[*points,crown],[(i,(i+1)%16,16) for i in range(16)],self.m[material]))

    def lantern(self, x, y, z, scale=1):
        s = scale
        self.turn('Lantern glass body',[(.11*s,0),(.15*s,.25*s),(.114*s,.33*s)],(x,y,z),'glass',6)
        self.turn('Lantern canopy and point',[(.17*s,.31*s),(.17*s,.36*s),(.07*s,.44*s),(.015*s,.52*s)],
                  (x,y,z),'gold',8)
        self.turn('Lantern stone and brass foot',[(.23*s,-.19*s),(.24*s,-.10*s),(.13*s,-.05*s),(.14*s,.035*s)],
                  (x,y,z),'gold',8)
        if self.tier >= 2:
            for i in range(4):
                a = i*tau/4
                self.bead('Cage upright',[(x+.114*s*cos(a),y+.114*s*sin(a),z),
                                        (x+.15*s*cos(a),y+.15*s*sin(a),z+.33*s)],.019*s,'gold',5)

    def staircase(self, x, back, z, width, run, bottom=.04, carpet=False):
        steps = 5 if self.tier < 2 else 8
        front = back-run
        outline = [(back,bottom-.08),(front,bottom-.08),(front,bottom)]
        tread = [(front,bottom)]
        for i in range(steps):
            y = front+i*run/steps
            top = bottom+(i+1)*(z-bottom)/steps
            outline.extend(((y,top),(y+run/steps,top)))
            tread.extend(((y,top),(y+run/steps,top)))
        vertices = [(x+sign*width/2,y,h) for sign in (-1,1) for y,h in outline]
        n = len(outline)
        faces = [tuple(range(n)),tuple(reversed(range(n,2*n)))]
        faces += [(i,n+i,n+(i+1)%n,(i+1)%n) for i in range(n)]
        self.objects.append(mesh('Monolithic dressed staircase',vertices,faces,self.m['ivory']))
        if carpet:
            runner_width = width*.37
            cloth = [(x+sign*runner_width/2,y-.012,h+.019) for sign in (-1,1) for y,h in tread]
            n = len(tread)
            faces = [(i,n+i,n+i+1,i+1) for i in range(n-1)]
            self.objects.append(mesh('Sapphire stair runner', cloth, faces, self.m['blue']))
            for side in (-1,1):
                self.bead('Gilt stair runner edge',[(x+side*runner_width/2,y-.017,h+.026) for y,h in tread],.022,'gold',5)
        if self.tier:
            for side in (-1,1):
                r = x+side*(width/2+.025)
                self.bead('Stair balustrade',[(r,front-.06,bottom+.39),(r,(front+back)/2,(z+bottom)/2+.45),(r,back,z+.41)],.071,'ivory')
                self.objects += pier(self.m,r,front,bottom-.12,.49,.24,self.tier)
                self.objects += pier(self.m,r,back,z-.12,.47,.24,self.tier)

    def turret(self, x, y, base, radius, wall, roof, dome=False, windows=True):
        loc = (x,y,base)
        self.turn('Masonry tower with sill and crown',[(radius*1.18,0),(radius*1.18,.15),(radius,.27),
            (radius*.90,wall-.35),(radius*1.13,wall-.25),(radius*1.22,wall-.095),(radius*1.22,wall)],loc,'ivory')
        self.turn('Tower crown moulding',[(radius*1.12,wall-.22),(radius*1.235,wall-.19),(radius*1.235,wall-.125)],loc,'gold')
        self.roof(x,y,base+wall,radius*1.25,roof,dome,reeds=6 if dome else 3)
        if windows:
            for angle in ((0, pi) if self.tier == 0 else (0,pi/2,pi,3*pi/2)):
                self.window(x+sin(angle)*radius*.944,y-cos(angle)*radius*.944,base+wall*.42,radius*.45,wall*.30,angle)

    def roof(self, x, y, z, radius, rise, dome=False, reeds=6):
        if dome:
            contour = [(1,0),(1,.13),(.93,.41),(.76,.72),(.53,.90),(.29,.98),(.055,1)]
        else:
            contour = [(1,0),(.87,.095),(.67,.25),(.52,.44),(.36,.66),(.22,.84),(.055,1)]
        if self.tier <= 1:
            contour = contour[::2]
        profile = [(r*radius,h*rise) for r,h in contour]
        self.turn('Swept sapphire roof',profile,(x,y,z),'blue',self.sides+4)
        self.turn('Gilt rolled roof eave',[(radius*.98,-.045),(radius*1.025,0),(radius*1.027,.055),(radius*.975,.09)],
                  (x,y,z),'gold',self.sides+4)
        if self.tier >= 2:
            for i in range(reeds):
                angle = i*tau/reeds
                self.bead('Roof seam',[(x+(r+.014)*cos(angle),y+(r+.014)*sin(angle),z+h+.026) for r,h in profile],.025,'gold',5)
        self.turn('Roof crown finial',[(.16,0),(.19,.08),(.10,.14),(.103,.22),(.017,.42)],(x,y,z+rise-.055),'gold',8)

    def hall(self, x, y, base, width, depth, wall, rise, entrance=True, awning=False):
        w, d, z = width/2, depth/2, base+wall
        ridge = [(-1.13,-.045),(-.82,.275),(-.42,.63),(0,1),(.42,.63),(.82,.275),(1.13,-.045)]
        gable = [(x-w,y-d,base),(x+w,y-d,base),(x+w,y-d,z),
                 *[(x+u*w,y-d,z+v*rise-.047) for u,v in reversed(ridge[1:-1])],(x-w,y-d,z)]
        n = len(gable)
        faces = [tuple(range(n)),tuple(reversed(range(n,2*n)))]
        faces += [(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]
        self.objects.append(mesh('Gabled cut-stone hall',gable+[(a,b+depth,c) for a,b,c in gable],faces,self.m['ivory']))
        roof = [(x+u*w,y+sign*(d+.20),z+v*rise) for sign in (-1,1) for u,v in ridge]
        n = len(ridge)
        self.objects.append(mesh('Swept standing-seam gabled roof',roof,[(i,i+1,n+i+1,n+i) for i in range(n-1)],self.m['blue']))
        self.bead('Gilded street-facing verge',roof[:n],.053,'gold')
        if self.tier:
            self.bead('Gilded rear verge',roof[n:],.047,'gold')
            self.bead('Gilt ridge cap',[(x,y-d-.23,z+rise),(x,y+d+.23,z+rise)],.065,'gold')
        self.block('Cut-stone hall plinth',(x,y,base+.075),(width+.19,depth+.17,.15),'shadow')
        self.block('Gold cornice ribbon',(x,y,z-.14),(width+.09,depth+.09,.049),'gold',0)
        if self.tier:
            for sign in (-1,1):
                self.column(x+sign*w*.91,y-d,base+.10,wall*.85,.085 if width<3 else .135)
                self.window(x+sign*w*.59,y-d-.016,base+wall*.27,min(.58,width*.15),wall*.49)
                if self.tier >= 2:
                    self.window(x+sign*w,y-.26,base+wall*.29,min(.53,depth*.24),wall*.43,sign*pi/2)
            if rise > .59:
                self.window(x,y-d-.012,z+.09,min(.52,width*.18),rise*.58)
        if entrance:
            self.window(x,y-d-.018,base+.135,min(1.43,width*.31),wall*.76,door=True)
        if awning:
            self.awning(x,y-d,base+wall*.64,width*.72)

    def awning(self, x, y, top, width):
        stripes = 7 if self.tier >= 2 else 5
        for i in range(stripes):
            a = x-width/2+width*i/stripes
            b = a+width/stripes
            vertices = [(a,y,top),(a,y-.66,top-.19),(b,y-.66,top-.19),(b,y,top),
                        (a,y-.66,top-.30),(b,y-.66,top-.30)]
            self.objects.append(mesh('Gathered market canopy',vertices,[(0,1,2,3),(1,4,5,2)],self.m['blue' if i%2 else 'ivory']))
        self.bead('Awning support rod',[(x-width*.51,y-.66,top-.19),(x+width*.51,y-.66,top-.19)],.023,'gold',5)

    def pavilion(self, x, y, base, radius, height, swept=False, tiered=False):
        self.turn('Pavilion stair and marble deck',[(radius+.18,-.10),(radius+.18,.04),(radius+.07,.055),
                  (radius+.07,.12),(radius-.01,.145),(radius-.01,.21)],(x,y,base),'ivory')
        for i in range(6 if self.tier else 5):
            angle = i*tau/(6 if self.tier else 5)+pi/6
            self.column(x+radius*.75*cos(angle),y+radius*.75*sin(angle),base+.18,height-.18,radius*.108)
        self.turn('Open rotunda entablature',[(radius*.90,height-.09),(radius,height-.08),
                  (radius*1.06,height+.04),(radius,height+.09)],(x,y,base),'ivory')
        if swept:
            self.pagoda_roof(x,y,base+height+.06,radius*1.20,radius*.76,radius*(.40 if tiered else .57),not tiered)
        else:
            self.roof(x,y,base+height+.08,radius*1.05,radius*.59,True)
        if self.tier:
            self.lantern(x,y-radius*.22,base+height-.52,.78)

    def pagoda_roof(self, x, y, z, rx, ry, rise, finial=True):
        n = self.sides*2
        levels = ((1,0),(.80,.04),(.61,.19),(.41,.46),(.20,.80),(.055,1))
        vertices = []
        for radius, h in levels:
            for i in range(n):
                angle = tau*i/n
                a,b = cos(angle),sin(angle)
                lift = abs(sin(2*angle))**5 * radius**5 * rise*.42
                vertices.append((x+a*rx*radius,y+b*ry*radius,z+h*rise+lift))
        faces = [(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(len(levels)-1) for i in range(n)]
        faces.append(tuple(range(len(vertices)-n,len(vertices))))
        self.objects.append(mesh('Lifted sapphire pavilion eaves',vertices,faces,self.m['blue'],smooth=True))
        self.bead('Undulating gilt eave',vertices[:n]+[vertices[0]],.051,'gold')
        if self.tier >= 2:
            for i in range(n//8,n,n//4):
                self.bead('Pinned eave rib',[(a,b,c+.027) for a,b,c in vertices[i::n]],.035,'gold',5)
        if finial:
            self.turn('Gilded lotus roof finial',[(.18,0),(.27,.12),(.16,.20),(.09,.32),(.02,.48)],(x,y,z+rise-.03),'gold',10)

    def bridge(self, x, y, width, depth, height=.51, angle=0):
        m, n = self.m, 12 if self.tier >= 2 else 8
        start = len(self.objects)
        profile = [(-width/2+i*width/n, .17+height*sin(i*pi/n)) for i in range(n+1)]
        soffit = [(-width/2+i*width/n, -.13+height*.88*sin(i*pi/n)) for i in range(n+1)]
        contour = [*soffit,*reversed(profile)]
        vertices = [(u,v,h) for v in (-depth/2,depth/2) for u,h in contour]
        count = len(contour)
        faces = [tuple(range(count)),tuple(reversed(range(count,2*count)))]
        faces += [(i,i+count,(i+1)%count+count,(i+1)%count) for i in range(count)]
        self.objects.append(mesh('Open arched garden crossing',vertices,faces,m['ivory']))
        for side in (-1,1):
            py = side*depth/2
            self.bead('Arch crown gold edge',[(u,py+side*.031,h) for u,h in soffit],.033,'gold',5)
            if self.tier:
                self.bead('Swept bridge handrail',[(u,py,h+.30) for u,h in profile],.064,'ivory')
                for i in range(0,n+1,max(2,n//4)):
                    u,h = profile[i]
                    self.bead('Short bridge baluster',[(u,py,h),(u,py,h+.29)],.052,'ivory',6)
        transform_objects(self.objects[start:],(x,y,0),rotation=angle)

    def pond(self, id):
        x,y,rx,ry = PONDS[id]
        opening = connection(id)[1] if LANDFORMS[id].outlet else None
        self.objects += pool(self.m,x,y,.125,rx,ry,self.tier,self.wet,opening)

    def dial(self, x, y, z, radius):
        self.objects.append(oval(self.m,'Sapphire inset compass mosaic',x,y,radius,radius,z-.03,z,'blue',self.sides*2))
        self.star(x,y,z+.012,radius*.82)
        self.bead('Compass dial inlay',[(x+radius*.93*cos(i*tau/32),y+radius*.93*sin(i*tau/32),z+.013) for i in range(33)],.026)


def westgate(e):
    e.terrace(-.28,1.65,6.02,2.26,.77)
    e.turret(-.38,2.41,.77,1.05,4.61,2.05)
    e.pennant(-.38,2.41,7.72,.87)
    e.hall(-.34,1.12,.77,4.52,3.05,3.0,1.47)
    for x in (-3.05,2.48):
        e.hall(x,1.47,.77,2.63,2.56,1.98,.91,entrance=False)
        e.turret(x*1.32,2.65,.77,.79,3.18,1.43)
        if e.tier:
            e.turret(x*.78,.06,.77,.53,2.03,1.02,windows=False)
            e.banner(x,.10,2.29,.53,.93)
    e.staircase(-.34,-.49,.80,2.52,1.52,carpet=True)
    if e.tier:
        e.paving([(-5.47,-2.38,.046),(-2.64,-2.52,.046),(-.34,-2.37,.046),(2.19,-1.92,.046),(5.93,-1.47,.046)],1.25,True)
        e.pavilion(-5.77,-1.11,.015,1.02,1.35)
        e.pond('westgate')
        e.bridge(1.35,-3.62,2.27,.82,angle=1.09)
        for x in (-1.88,1.20):
            e.lantern(x,-2.01,.37)


def eastcourt(e):
    e.terrace(.25,2.09,5.60,2.42,.88)
    e.turret(2.65,2.82,.88,1.12,5.24,2.31)
    e.pennant(2.65,2.82,8.78,.83)
    e.hall(.60,1.74,.88,4.48,3.43,2.92,1.42)
    e.turret(-2.10,2.72,.88,1.06,3.18,1.09,True)
    e.turret(3.05,.69,.88,.71,2.64,1.59)
    if e.tier:
        e.hall(4.68,1.2,.79,2.52,2.15,1.57,.86,entrance=False)
        e.pavilion(-4.67,-.07,.34,1.32,1.70)
        e.banner(2.59,-.93,3.20,.62,1.13)
        e.banner(-1.58,.02,3.00,.59,1.06)
        e.paving([(-5.15,-1.59,.048),(-2.57,-1.93,.048),(-.1,-2.66,.048),(2.71,-2.45,.048),(4.93,-1.34,.048)],1.38,True)
        e.pond('eastcourt')
        e.objects.append(oval(e.m,'Courtyard compass plinth',2.98,-3.58,1.14,1.12,-.11,.11,'ivory',24))
        e.paving([(2.72,-2.43,.048),(2.89,-2.76,.106)],1.10,True)
        e.dial(2.98,-3.58,.132,.92)
        e.lantern(2.19,-1.96,.29,1.10)
    e.staircase(.60,-.10,.89,2.50,1.72,carpet=True)


def citadel(e):
    e.terrace(.63,1.76,6.12,2.20,1.03)
    e.terrace(3.26,.21,2.03,.58,1.03)
    e.turret(-.55,2.50,1.03,1.11,4.62,2.26)
    e.pennant(-.55,2.50,8.26,.95)
    e.turret(3.17,2.7,1.03,.88,3.89,1.83)
    e.turret(-3.99,2.28,1.03,.91,3.52,1.37)
    e.hall(-.44,1.29,1.03,4.21,2.74,3.18,1.36)
    for x in (2.49,4.12):
        e.objects.append(arch('Open citadel gallery',1.36,1.78,.36,(x,-.18,1.03),e.m['ivory'],.16,11))
        e.column(x-.8,-.19,1.03,1.77,.105)
    e.block('Continuous gallery cornice',(3.29,-.21,2.93),(3.62,.65,.20))
    e.block('Gilded gallery cornice',(3.29,-.28,3.07),(3.66,.69,.066),'gold')
    e.hall(3.50,1.16,1.03,3.35,1.86,1.66,.78,entrance=False)
    e.staircase(-.52,-.18,1.04,2.14,1.85,carpet=True)
    e.paving([(-5.80,-1.49,.044),(-3.41,-2.02,.044),(-.52,-2.31,.044),(2.61,-2.3,.044),(5.63,-1.42,.044)],1.0,True)
    e.pond('citadel')
    e.pavilion(5.64,-.79,.04,1.07,1.53)
    e.banner(-2.04,-.12,3.31,.64,1.16)


def sails(e, x, y, z, radius):
    e.bead('Mill spindle',[(x,y-.14,z),(x,y+.38,z)],.19,'gold',10)
    for i in range(4):
        angle = pi*.235+i*pi/2
        dx,dz = cos(angle),sin(angle)
        profile = [(.21,-.07),(.21,.064),(radius,.31),(radius,-.34)]
        points = [(x+dx*r-dz*s,y,z+dz*r+dx*s) for r,s in profile]
        e.cloth('Framed linen sail',points,[(3,2,1,0)],'ivory')
        e.bead('Gilded sail spar',[(a,b-.023,c) for a,b,c in [*points,points[0]]],.046,'gold',5)
        if e.tier >= 2:
            for fraction in (.40,.66,.86):
                p,q = Vector(points[0]).lerp(Vector(points[3]),fraction),Vector(points[1]).lerp(Vector(points[2]),fraction)
                p.y = q.y = y-.03
                e.bead('Sail lattice brace',[p,q],.020,'gold',5)


def windmill(e):
    e.terrace(1.12,1.42,2.34,1.61,.45)
    e.turret(1.12,1.30,.45,1.19,3.11,1.01,True,windows=False)
    e.pennant(1.12,1.30,4.92,.80)
    e.window(1.12,.09,.53,.71,1.24,door=True)
    sails(e,1.12,-.12,2.99,2.33)
    e.staircase(1.12,-.20,.46,1.17,.77)
    for x,y,width,depth,wall,rise,stall in [(-5.73,-1.28,2.35,1.64,1.55,.94,True),
         (-4.91,1.38,2.28,1.70,1.63,.91,False),(-2.42,2.38,2.10,1.56,1.53,.88,False),
         (4.94,1.04,2.37,1.75,1.58,1.01,False)]:
        e.hall(x,y,.01,width,depth,wall,rise,awning=stall)
        e.block('Stone cottage chimney',(x+width*.33,y+.31,wall+rise*.76),(.25,.26,.72),'ivory')
    e.paving([(-6.48,-2.22,.05),(-4.65,-2.23,.05),(-2.81,-1.84,.05),(-.48,-1.60,.05),(1.13,-1.32,.05),(4.9,-.43,.05)],.86)
    e.bridge(-1.58,-1.76,2.08,.83,angle=.27)
    e.pond('windmill')
    e.lantern(-4.52,-2.05,.40,.76)


def hamlet(e):
    e.hall(-3.20,.34,.03,2.83,2.01,1.73,1.01,awning=True)
    e.hall(-4.49,1.91,.025,1.94,1.46,1.48,.88)
    e.hall(3.92,1.60,.025,2.08,1.84,1.57,.83)
    e.hall(1.14,1.68,.025,1.93,1.57,1.37,.68)
    e.pond('hamlet')
    e.paving([(-5.45,-1.57,.048),(-2.99,-1.27,.048),(-.88,-1.47,.048),(1.36,-1.68,.048),(4.41,-.71,.048)],.79)
    e.bridge(.53,-1.5,1.94,.76,angle=-.22)
    h, x, y, radius = 1.01,-.82,-.12,.78
    e.bead('Waterwheel oak tire',[(x+radius*cos(i*tau/20),y,h+radius*sin(i*tau/20)) for i in range(21)],.089,'wood')
    for i in range(8):
        angle = i*tau/8
        e.bead('Braced waterwheel spoke',[(x,y,h),(x+radius*cos(angle),y,h+radius*sin(angle))],.034,'gold',5)
    e.block('Waterwheel inboard bearing pier',(x,y+.24,.56),(.28,.31,1.13),'ivory')


def sakura(e):
    e.terrace(0,2.37,3.74,2.12,.84)
    e.staircase(0,.31,.86,2.33,1.0,bottom=.16)
    e.objects.append(oval(e.m,'Pondside stair landing',0,-.62,1.30,.37,-.09,.16,'ivory',24))
    e.pavilion(0,2.24,.84,1.78,1.76,True,True)
    e.turn('Upper pavilion lantern drum',[(.89,0),(.93,.08),(.79,.125),(.82,.27)],(0,2.24,3.21),'ivory',16,.72)
    e.pagoda_roof(0,2.24,3.48,1.31,.91,.63)
    e.turn('Gilded lotus sanctuary altar',[(.52,0),(.56,.10),(.40,.165),(.40,.26),(.53,.31)],(0,2.23,1.02),'gold',18)
    for i in range(7):
        a = i*tau/7
        e.bead('Sculpted lotus petal',[(.12*cos(a),2.23+.12*sin(a),1.38),(.37*cos(a),2.23+.37*sin(a),1.44),
                                    (.53*cos(a),2.23+.53*sin(a),1.63)],[.090,.112,.018],'gold',7)
    e.lantern(0,2.23,1.35,.65)
    e.pavilion(-4.06,-.14,.035,1.14,1.48,True)
    e.pond('sakura')
    e.bridge(.11,-2.36,5.73,.95,height=.74,angle=.12)
    e.paving([(-4.51,-1.45,.050),(-3.58,-2.24,.050),(-2.82,-2.70,.145)],.80,True)
    e.paving([(2.91,-2.02,.145),(3.63,-2.05,.050),(4.51,-1.21,.050)],.80,True)
    e.paving([(2.73,-2.4,.05),(3.76,-1.50,.05),(4.00,.04,.05),(3.55,1.70,.05)],.83,True)
    moon = arch('Open moon gate',1.18,1.72,.38,(3.83,.25,.035),e.m['ivory'],.18,14)
    moon.rotation_euler.z = -.28
    e.objects.append(moon)
    e.pagoda_roof(3.83,.25,1.86,1.09,.45,.49)
    for x,y in [(-2.91,-2.10),(2.52,-2.52),(-1.28,.12),(1.28,.12)]:
        e.lantern(x,y,.26,.88)
    for x in (-1.2,1.2):
        e.banner(x,1.20,2.48,.36,.74)


def aqueduct(e):
    m = e.m
    for x in (-4.0,-2.0,0,2.0,4.0):
        e.objects.append(arch('Load-bearing aqueduct barrel vault',1.55,2.88,.90,(x,1.46,.10),m['ivory'],.23,14))
        e.objects.append(arch('Gilded aqueduct intrados',1.50,2.85,.06,(x,.985,.10),m['gold'],.065,14))
        for dx in (-.92,.92):
            e.block('Pier foot on the garden terrace',(x+dx,1.46,.11),(.40,1.09,.26),'shadow')
    e.block('Upper aqueduct plinth', (0,1.46,3.17),(10.01,1.14,.40))
    e.block('Cut-stone elevated channel bed',(0,1.40,3.44),(10.04,1.35,.16),'shadow')
    e.block('Continuous upper channel parapet',(0,2.04,3.61),(10.24,.22,.30))
    for sign in (-1,1):
        e.block('Outlet-cut upper parapet',(sign*2.83,.81,3.61),(4.62,.22,.30))
        e.bead('Gilded parapet lip',[(sign*.52,.81,3.77),(sign*5.14,.81,3.77)],.042)
    if e.wet:
        e.objects.append(strip('Elevated turquoise race',[(-4.96,1.40,3.62),(0,1.40,3.62),(4.96,1.40,3.62)],1.06,m['water']))
        e.objects.append(strip('Open aqueduct spill mouth',[(0,1.17,3.621),(0,.66,3.62)],1.10,m['water']))
    e.pond('aqueduct')
    e.bridge(1.80,-1.51,3.60,.85,angle=1.36)
    e.paving([(-4.78,-1.90,.049),(-3.31,-2.53,.049),(-2.23,-3.22,.049),(-.66,-3.72,.049),(1.38,-3.61,.049),(3.97,-2.7,.049),(4.90,-1.6,.049)],.79,True)
    e.pavilion(-4.46,-.47,.13,1.04,1.34)
    e.pavilion(4.47,-.27,.15,1.0,1.39)
    crest_x = 3.15
    e.objects.append(arch('Triumphal aqueduct gate',1.34,1.50,.36,(crest_x,1.74,3.61),m['ivory'],.19,11))
    e.objects.append(arch('Gate gilt archivolt',1.25,1.46,.079,(crest_x,1.53,3.63),m['gold'],.062,11))
    e.star(crest_x,1.48,4.74,.26,vertical=True)
    e.bead('Brass suspension for gate crest',[(crest_x,1.50,4.96),(crest_x,1.50,5.12)],.022,'gold',5)
    for dx in (-.94,.94):
        e.objects += pier(m,crest_x+dx,1.69,3.43,.51,.29,e.tier)
    for x in (-3.08,3.06):
        e.banner(x,.89,2.49,.58,1.07)
        e.lantern(x,-2.57,.29,.85)


def harbor(e):
    e.terrace(-3.78,1.83,2.65,2.11,.91)
    e.dial(-3.78,1.73,.947,1.92)
    e.staircase(-3.75,-.07,.93,1.7,1.03)
    e.terrace(2.03,1.38,3.68,1.83,.49)
    e.hall(2.30,1.17,.49,3.95,2.78,2.21,1.03)
    e.staircase(2.30,-.24,.51,2.02,1.23,carpet=True)
    e.turret(-.61,2.87,.47,.81,3.57,1.17,True)
    e.banner(-.64,2.03,3.08,.55,1.14)
    e.pavilion(4.45,-.16,.09,1.19,1.45)
    e.pond('harbor')
    e.paving([(-3.75,-1.11,.049),(-2.58,-1.92,.049),(-.48,-2.23,.049),(1.16,-1.79,.049),(2.30,-1.46,.049)],1.10,True)
    moorings = []
    for i in range(5):
        a = pi*.14+i*pi*.20
        x,y = -3.78+2.28*cos(a),1.75+1.96*sin(a)
        moorings.append((x,y,1.34))
        e.turn('Brass harbor mooring cleat',[(.13,0),(.16,.055),(.09,.14),(.09,.49),(.15,.50),(.13,.56)],(x,y,.92),'gold',8)
        if i in (0,2,4):
            e.lantern(x,y,1.44,.70)
    for p,q in zip(moorings,moorings[1:]):
        e.bead('Sagging harbor mooring rope',[p,((p[0]+q[0])*.5,(p[1]+q[1])*.5,1.17),q],.034,'wood',5)
    for i,(x,y) in enumerate([(-4.91,.10),(-4.71,.55),(-4.32,.37),(-2.09,2.72)]):
        e.block('Copper-bound freight crate',(x,y,1.15),(.36,.36,.45),'wood',.027,.21*i)
        e.block('Cargo crate gold lid band',(x,y,1.39),(.40,.38,.055),'gold',.012,.21*i)


def armillary(e, x, y, z, r):
    e.turn('Astronomical plinth',[(r*.59,0),(r*.63,.08),(r*.31,.135),(r*.24,.35),(r*.38,.45)],
           (x,y,z),'gold',12)
    h = z+.45+r
    for u,v in [((1,0,0),(0,0,1)),((0,.78,.63),(.88,-.30,.37)),((1,0,0),(0,.95,-.32))]:
        e.bead('Brass armillary orbit',[(x+r*(u[0]*cos(i*tau/26)+v[0]*sin(i*tau/26)),
               y+r*(u[1]*cos(i*tau/26)+v[1]*sin(i*tau/26)),
               h+r*(u[2]*cos(i*tau/26)+v[2]*sin(i*tau/26))) for i in range(27)],.037,'gold',6)
    e.turn('Sapphire armillary core',[(.017,-r*.28),(r*.23,-r*.20),(r*.28,0),(r*.23,r*.20),(.017,r*.28)],(x,y,h),'blue',10)


def telescope(e, x, y, z):
    e.turn('Telescope rotating stone pedestal',[(.71,0),(.77,.12),(.63,.23),(.38,.41),(.59,.58)],(x,y,z),'ivory',16)
    e.turn('Telescope graduated compass collar',[(.63,.20),(.66,.23),(.66,.30),(.63,.34)],(x,y,z),'gold',16)
    direction = Vector((.78,-.31,.52)).normalized()
    for offset, material, profile in [(-.53,'gold',[(.16,0),(.18,.11),(.21,.59),(.26,.74),(.32,1.25),(.37,1.27),(.37,1.40)]),
                                      (.86,'blue',[(.28,.00),(.29,.025),(.24,.053)]),
                                      (.53,'ivory',[(.36,0),(.36,.065),(.355,.09)])]:
        origin = Vector((x,y,z+.99)) + direction*offset
        part = e.turn('Barrel, focus collar and sapphire objective',profile,origin,material,16)
        part.rotation_euler = direction.to_track_quat('Z','Y').to_euler()
    for s in (-1,1):
        e.bead('Telescope brass trunnion',[(x,y+s*.26,z+.48),(x,y+s*.37,z+.76),(x,y+s*.285,z+1.0)],.095)


def observatory(e):
    e.terrace(-1.16,1.49,3.40,2.19,.60)
    e.turret(-1.43,1.37,.60,1.73,2.51,1.46,True)
    e.window(-1.43,-.40,.66,1.18,1.80,door=True)
    e.staircase(-1.43,-.41,.62,1.71,1.20,carpet=True)
    e.pavilion(-4.12,.48,.11,.95,1.53)
    e.terrace(2.72,-.59,2.14,2.08,.23)
    e.dial(2.72,-.59,.261,1.67)
    telescope(e,2.72,-.62,.274)
    armillary(e,-1.43,1.37,4.51,.67)
    armillary(e,3.49,2.55,.34,.50)
    e.pond('observatory')
    e.paving([(-4.91,-1.27,.049),(-3.37,-1.62,.049),(-1.43,-1.83,.049),(.35,-2.73,.049),(2.44,-2.62,.049),(4.10,-1.87,.049)],.83,True)
    e.block('Stargazer loggia continuous footing',(2.57,2.10,.048),(4.9,.68,.22),'shadow')
    for x in (.97,2.59,4.18):
        e.objects.append(arch('Curved stargazer loggia',1.27,1.72,.27,(x,2.03,.15),e.m['ivory'],.13,10))
    e.block('Stargazer loggia lintel',(2.57,2.035,1.96),(4.91,.33,.18))
    e.bead('Observatory loggia gilding',[(.08,1.86,2.02),(5.02,1.86,2.02)],.040)
    for x in (-.52,4.51):
        e.lantern(x,-1.91,.33,.85)


BUILDERS = {'westgate':westgate, 'eastcourt':eastcourt, 'citadel':citadel, 'windmill':windmill,
            'hamlet':hamlet, 'sakura':sakura, 'aqueduct':aqueduct, 'harbor':harbor, 'observatory':observatory}


def build_landmark(id, m, tier, stage):
    estate = Estate(m, tier, wet=stage >= 2)
    BUILDERS[id](estate)
    return estate.objects
