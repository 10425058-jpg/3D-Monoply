"""Original central royal district, authored offline with bpy.

Reuses the project's architectural construction modules, not background GLBs.
Blender Z-up/front -Y -> exported glTF Y-up/front +Z. All geometry stays
inside the existing 15.3m central lawn; the Monopoly ring is never authored here.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import random
import sys

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from core import reset_scene,make_materials,box,mesh,lathe,tube,arch,transform_objects
from generate_castles import generate_castle,_tower,_window,_gable_roof,_heraldry
from generate_villages import generate_house
from generate_lanterns import generate_lantern
from central_city_layout import FOUNTAIN, POND_X, POND_Y, podium, streets
from central_city_architecture import market_massing, merchant_row, palace_expansion, remove_parts
from central_city_gardens import courtyard, gardens, waterways
import generate_castles as castle_modules
import generate_villages as village_modules

OUT=HERE.parents[1]/'public/assets/models/central-city'
SEED=10425058
BUDGET={'high':100000,'balanced':68000,'low':38000}


def city_window(materials,position,width=.32,height=.76,rotation=0,detail='high',name='Lancet'):
    # Side reveals in the reusable authoring module point inward. Correct that
    # placement only in this district's offline invocation; source modules and
    # all shipped floating-world assets remain immutable.
    if 'side' in name.lower() and abs(abs(rotation)-math.pi/2)<.001:rotation=-rotation
    return _window(materials,position,width,height,rotation,detail,name)


castle_modules._window=city_window
village_modules._window=city_window


def city_materials(polished):
    m=make_materials()
    specs=[('ivory','eddfbd',.77,0),('stone','bcb49f',.88,0),('blue','234c91',.46,.06),
      ('gold','e3b657',.34,.48),('wood','754c32',.82,0),('window','ffd28c',.35,0),
      ('grass','599044',.96,0),('rock','726b7b',.96,0),('blossom','f19ac3',.92,0),
      ('leaf','2c6844',.95,0),('ribbon','17357c',.78,0),('paving','ddd2bd',.87,0),('water','43b7bc',.29,.04)]
    if polished:
        finish = {'ivory':'fff0d1','stone':'d4c3a6','blue':'244d9f','gold':'ffc363',
                  'grass':'579045','leaf':'307440','paving':'e9dfcb','water':'37a8b0','blossom':'f5a6c4'}
        specs = [(key,finish.get(key,color),roughness,metallic) for key,color,roughness,metallic in specs]
    atlas=bpy.data.images.new('Central_royal_surface_atlas_256',width=256,height=256)
    atlas.colorspace_settings.name='sRGB';pixels=[.5,.5,.5,1.]*(256*256)
    for index,(key,hexcolor,roughness,metallic) in enumerate(specs):
        if key not in m:
            label = 'Royal district ' + key
            m[key] = bpy.data.materials.get(label) or bpy.data.materials.new(label)
            m[key].use_nodes = True
        mat=m[key];mat['atlas_index']=index
        nodes=mat.node_tree.nodes;shader=nodes.get('Principled BSDF')
        shader.inputs['Roughness'].default_value=roughness;shader.inputs['Metallic'].default_value=metallic
        rgb=[int(hexcolor[i:i+2],16)/255 for i in (0,2,4)]
        mat.diffuse_color=(*rgb,1)
        texture=next((node for node in nodes if node.type=='TEX_IMAGE'),None) or nodes.new('ShaderNodeTexImage')
        for node in nodes:
            if node.type=='TEX_IMAGE':node.image=atlas
        if key not in {'grass','blossom','rock'}:mat.node_tree.links.new(texture.outputs['Color'],shader.inputs['Base Color'])
        if key=='window':
            shader.inputs['Emission Color'].default_value=(1,.52,.12,1)
            shader.inputs['Emission Strength'].default_value=1.65
        rng=random.Random(SEED+index*53)
        for y in range(64):
            for x in range(64):
                grain=(rng.random()-.5)*.026
                if key=='blue':
                    row=y//12;seam=(y%12<1 or (x+row%2*8)%16<1)
                    grain+=-.075 if seam else .012*math.sin((y%12)/12*math.pi)
                elif key in {'ivory','stone','paving'}:
                    row=y//16
                    grain+=-.035 if y%16==0 or (x+(row%2)*16)%32==0 else .006
                elif key=='wood':grain+=math.sin(y*.30+math.sin(x*.17))*.022
                elif key=='grass':grain+=math.sin(x*.11+y*.08)*.014
                offset=(((index//4)*64+y)*256+(index%4)*64+x)*4
                pixels[offset:offset+4]=[max(0,min(1,c+grain)) for c in rgb]+[1]
    # Reuse the masonry and glazed slate draws for secondary trims and pottery.
    m['cream'] = m['ivory']
    m['purple'] = m['blue']
    atlas.pixels.foreach_set(pixels);atlas.update();atlas.pack()
    return m


def hollow_moulding(name,profile,segments,material,location):
    # Closed cross-section swept around a ring, with an actual open centre.
    vertices=[(r*math.cos(i*math.tau/segments),r*math.sin(i*math.tau/segments),z) for r,z in profile for i in range(segments)]
    faces=[]
    for j in range(len(profile)):
        k=(j+1)%len(profile)
        for i in range(segments):
            n=(i+1)%segments;faces.append((j*segments+i,j*segments+n,k*segments+n,k*segments+i))
    return mesh(name,vertices,faces,material,location,smooth=True)


def castle(m,tier,expanded):
    base=generate_castle(m,'left',tier)
    if expanded:
        base=remove_parts(base,('Castle terrace plinth','Castle upper limestone terrace','Ceremonial stone stair',
                                'Terrace balustrade post','Terrace balustrade rail'))
    # A real inhabited rear gallery, rather than the unwindowed back of a box.
    rear=[box('Rear gallery limestone chamber',(0,1.63,1.52),(2.65,1.18,2.12),m['ivory'],.055)]
    rear+=_gable_roof(m,2.90,1.52,.95,(0,1.63,2.58),'Rear garden gallery slate gable')
    for x in [-.79,0,.79]:rear+=_window(m,(x,2.235,1.03),.35,.86,math.pi,tier,'Rear garden gallery lancet')
    rear+=[box('Rear gallery supported balcony',(0,2.41,.83),(3.12,.58,.15),m['stone'],.035)]
    for x in [-1.4,-1.05,-.7,-.35,0,.35,.7,1.05,1.4]:rear.append(lathe('Rear balcony carved baluster',[(.04,0),(.06,.12),(.028,.36)],5,m['ivory'],(x,2.66,.91)))
    rear.append(box('Rear gallery gilt handrail',(0,2.66,1.29),(3.11,.08,.065),m['gold'],.01))
    for side in [-1,1]:
        rear+=_window(m,(side*2.03,1.365,1.20),.38,.87,math.pi,tier,'Rear wing upper lancet')
        rear+=_window(m,(side*2.925,.1,1.15),.38,.84,side*math.pi/2,tier,'Outer wing carved window')
        rear+=_window(m,(side*2.45,1.58,2.13),.29,.66,math.pi,tier,'Flanking tower rear lancet')
    for z in [3.77,5.22]:rear+=_window(m,(-.20,1.635,z),.34,.72,math.pi,tier,'High keep rear carved lancet')
    rear+=_window(m,(-.20,.105,5.22),.34,.72,0,tier,'High keep front gilded lancet')
    for side in [-1,1]:rear+=_window(m,(-.20+side*.765,.87,5.22),.30,.69,side*math.pi/2,tier,'High keep lateral lancet')
    rear+=_window(m,(0,2.409,2.68),.30,.49,math.pi,tier,'Rear gallery gable window')
    # Distinctive portal gable, gold ornaments and deep stone voussoirs.
    rear+=_gable_roof(m,2.65,.64,1.16,(0,-1.03,3.94),'Great entrance pediment')
    for side in [-1,1]:
        for z in [.90,1.40,1.90,2.40,2.90,3.40]:rear.append(box('Portal dressed quoin',(side*1.38,-1.21,z),(.23,.16,.23),m['stone'],.018))
    if not expanded:
        for step in range(6):
            y=-1.90-step*.20;z=.31-step*.047
            rear.append(box('Grand entrance stair tread',(0,y,z),(2.3+step*.22,.27,.10),m['paving'],.018))
            rear.append(box('Ceremonial stair runner',(0,y,z+.053),(.86,.25,.009),m['ribbon'],0))
            for side in [-1,1]:
                rear.append(box('Runner gold woven edge',(side*.425,y,z+.06),(.023,.25,.01),m['gold'],0))
    for x in [-1.46,1.46]:rear+=_heraldry(m,(x,-1.33,2.58))
    objects=transform_objects(base+rear,(0,3.02,.32),1.05)
    if expanded:
        objects.append(arch('Grand portal gold outer bead',1.655,2.79,.069,(0,1.367,.72),m['gold'],.057,14))
        return objects
    # Broader supporting terrace, open side railings and a real rear access walk.
    objects.append(box('Castle dressed limestone garden foundation',(0,3.05,.37),(8.5,5.75,.26),m['stone'],.09))
    for side in [-1,1]:
        for i in range(8):objects.append(lathe('Terrace shaped baluster',[(.055,0),(.077,.14),(.037,.40)],6,m['ivory'],(side*4.02,.66+i*.63,.51)))
        objects.append(box('Terrace side coping',(side*4.02,2.88,.94),(.12,5.0,.10),m['ivory'],.02))
    return objects


def fountain(m,tier):
    objects=[];center=FOUNTAIN
    sides={'high': 48, 'balanced': 32, 'low': 16}[tier]
    for r,z in [(1.42,0),(1.33,.12),(1.23,.24)]:objects.append(lathe('Royal fountain stepped octagonal plinth',[(r,z),(r,z+.11)],sides,m['stone'],center))
    objects.append(lathe('Lower basin sculpted limestone wall',[(1.21,.31),(1.27,.36),(1.25,.50),(1.10,.53),(1.08,.41)],sides,m['ivory'],center))
    objects.append(lathe('Fountain turned pedestal',[(.28,.35),(.33,.46),(.19,.63),(.13,1.02),(.32,1.10)],sides//2,m['stone'],center))
    objects.append(lathe('Upper basin carved rim',[(.63,1.03),(.70,1.12),(.69,1.22),(.57,1.25),(.54,1.14)],sides,m['ivory'],center))
    objects.append(lathe('Crown fountain central column',[(.14,1.15),(.19,1.29),(.10,1.55),(.27,1.62)],sides//2,m['gold'],center))
    objects.append(lathe('Crown fountain top tazza',[(.38,1.59),(.44,1.69),(.43,1.77),(.34,1.79),(.30,1.66)],sides,m['ivory'],center))
    for r,z in [(1.27,.47),(.70,1.17),(.44,1.73)]:objects.append(hollow_moulding('Fountain open gilded basin lip',[(r-.012,z),(r+.014,z+.018),(r-.012,z+.04)],sides,m['gold'],center))
    return objects


def progression(m,tier,expanded):
    result={level:[] for level in range(2,6)}
    for side in [-1,1]:
        result[2]+=_tower(m,(side*2.8,5.60,.52),.43,4.05,1.58,tier,'Royal level two rear watchtower')
        position=(side*3.45,.73,.547) if expanded else (side*3.65,.68,.52)
        result[3]+=_tower(m,position,.27,1.75,.92,tier,'Royal level three terrace turret')
    for y,rotation in [(1.55,0),(4.78,math.pi)]:
        parts=[lathe('Royal clock ivory dial',[(.32,0),(.32,.045)],24,m['cream'])]
        # Clock face is a vertical XY circle after rotating from Blender Z-up.
        for o in parts:o.rotation_euler.x=math.pi/2
        parts.append(tube('Royal clock gilt minute hand',[(0,-.055,0),(0,-.055,.22)],.018,m['gold'],4))
        parts.append(tube('Royal clock gilt hour hand',[(0,-.055,0),(.14,-.055,.08)],.021,m['gold'],4))
        result[4]+=transform_objects(parts,(0,y,4.25),1,rotation)
    _, fountain_y, fountain_z = FOUNTAIN
    crown_z = fountain_z + 1.83
    result[5]+=[lathe('Level five sovereign crown rim',[(.22,0),(.28,.08),(.25,.15)],16,m['gold'],(0,fountain_y,crown_z))]
    for i in range(5):
        a=i*math.tau/5
        result[5].append(tube('Level five crown raised point',[(math.cos(a)*.23,fountain_y+math.sin(a)*.23,crown_z+.09),
          (math.cos(a)*.28,fountain_y+math.sin(a)*.28,crown_z+.35)],.035,m['gold'],5))
    return result


def lighting_and_flags(m,groups,tier,gardens_ready):
    anchors=[]
    for level,objects in groups.items():
        for obj in list(objects):
            if 'royal pennant' not in obj.name:continue
            anchor=bpy.data.objects.new(f'city_flag_level_{level}_{len(anchors)}',None);bpy.context.collection.objects.link(anchor)
            anchor.location=obj.location;anchor.rotation_euler=obj.rotation_euler;anchor.scale=obj.scale
            anchor['unlock_level']=level;anchor['role']='effect-anchor';anchor['city_effect']='flag'
            anchor['flag_scale']=float(obj.scale.x);anchor.scale=(1,1,1);anchors.append(anchor)
            objects.remove(obj);bpy.data.objects.remove(obj,do_unlink=True)
    if gardens_ready:
        lamps = [(1.52,-.15,.50),(2.52,-3.56,.52),(5.04,-4.25,.49),(6.83,-2.48,.46),(1.17,-6.91,.43)]
    else:
        lamps = [(1.8,0,.55),(2.1,-2.85,.55),(3.5,-5.7,.55),(5.5,1.4,.52),(1,-6.6,.46)]
    for i,(x,y,scale) in enumerate((side*x,y,scale) for side in (-1,1) for x,y,scale in lamps):
        groups[1]+=generate_lantern(m,tier,(x,y,.33),scale)
        anchor=bpy.data.objects.new(f'city_lantern_{i}',None);bpy.context.collection.objects.link(anchor)
        anchor.location=(x,y,.33+scale*1.51);anchor['role']='effect-anchor';anchor['city_effect']='lantern';anchor['radius']=scale*.33;anchors.append(anchor)
    for name,position in [('fountain',FOUNTAIN),('spire',(-.21,3.93,9.72))]:
        anchor=bpy.data.objects.new('city_'+name,None);bpy.context.collection.objects.link(anchor);anchor.location=position;anchor['role']='effect-anchor';anchor['city_effect']=name;anchors.append(anchor)
    return anchors


def bake_contacts(groups,m):
    # Tree lobes share authoring geometry. Bake each placed object independently.
    for objects in groups.values():
        for obj in objects:
            if obj.data.users>1:obj.data=obj.data.copy()
    bpy.context.view_layer.update();graph=bpy.context.evaluated_depsgraph_get()
    vertices=[];faces=[]
    for obj in groups[1]:
        evaluated=obj.evaluated_get(graph);data=evaluated.to_mesh();offset=len(vertices)
        vertices.extend(obj.matrix_world@v.co for v in data.vertices);faces.extend(tuple(offset+i for i in p.vertices) for p in data.polygons);evaluated.to_mesh_clear()
    tree=BVHTree.FromPolygons(vertices,faces);sun=Vector((-.48,-.56,.72)).normalized()
    for objects in groups.values():
        for obj in objects:
            data=obj.data;color=data.color_attributes.get('Color')
            if not color:color=data.color_attributes.new(name='Color',type='BYTE_COLOR',domain='CORNER');color.data.foreach_set('color',[1.,1.,1.,1.]*len(color.data))
            data.color_attributes.active_color=color;mat=data.materials[0]
            if mat==m['window']:continue
            normal_matrix=obj.matrix_world.to_3x3().inverted().transposed();factors=[]
            for v in data.vertices:
                normal=(normal_matrix@v.normal).normalized();p=obj.matrix_world@v.co+normal*.024
                blocked=tree.ray_cast(p+sun*.015,sun,20)[0] is not None
                ao=sum(tree.ray_cast(p,ray.normalized(),.95)[0] is not None for ray in [normal+Vector((.4,.3,.6)),normal+Vector((-.3,-.4,.6))])
                shade=(.10 if mat==m['blossom'] else .20 if mat==m['leaf'] else .35 if mat==m['grass'] else .18)
                factors.append((1-shade*blocked)*(1-ao*(.04 if mat==m['blossom'] else .075)))
            for loop in data.loops:
                old=color.data[loop.index].color;f=factors[loop.vertex_index]
                color.data[loop.index].color=tuple(max(0,min(1,c*f)) for c in old[:3])+(1,)


def apply_detail_budget(groups, tier):
    # Short bevels disappear at overview distance. Keep the architectural
    # silhouette and the wide mouldings in the lower-quality exports.
    limit = {'high': .004, 'balanced': .017, 'low': .049}[tier]
    for parts in groups.values():
        for part in parts:
            for modifier in list(part.modifiers):
                if modifier.type=='BEVEL' and modifier.width < limit:
                    part.modifiers.remove(modifier)


def export(groups,anchors,tier,output):
    bpy.context.view_layer.update();graph=bpy.context.evaluated_depsgraph_get();batches=[];triangles=0;points=[];level_counts={}
    for level,objects in groups.items():
        staging=[]
        for source in objects:
            evaluated=source.evaluated_get(graph);data=bpy.data.meshes.new_from_object(evaluated,preserve_all_data_layers=True,depsgraph=graph)
            data.transform(source.matrix_world)
            for layer in list(data.uv_layers):
                if layer.name!='SurfaceUV':data.uv_layers.remove(layer)
            color=data.color_attributes.get('Color');data.color_attributes.active_color=color
            obj=bpy.data.objects.new('City staging',data);bpy.context.collection.objects.link(obj);staging.append(obj)
        bpy.ops.object.select_all(action='DESELECT')
        for obj in staging:obj.select_set(True)
        bpy.context.view_layer.objects.active=staging[0];bpy.ops.object.join();batch=bpy.context.object
        batch.name=f'city_level_{level}';batch['unlock_level']=level;batch['role']='central-city';batch['seed']=SEED
        if batch.data.validate(verbose=True,clean_customdata=False):
            raise ValueError(f'{tier} landmark level {level} contains invalid mesh topology')
        batch.data.calc_loop_triangles();count=len(batch.data.loop_triangles);triangles+=count;level_counts[str(level)]=count
        points.extend(v.co.copy() for v in batch.data.vertices);batches.append(batch)
    assert triangles<=BUDGET[tier],f'{tier}: {triangles} exceeds {BUDGET[tier]}'
    bpy.ops.object.select_all(action='DESELECT')
    for obj in batches+anchors:obj.select_set(True)
    output.mkdir(parents=True,exist_ok=True);file='central-royal-district'+('' if tier=='high' else '-'+tier)+'.glb';path=output/file
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,export_yup=True,export_apply=False,export_extras=True,
      export_animations=False,export_cameras=False,export_lights=False,export_materials='EXPORT',export_image_format='AUTO',export_texcoords=True,
      export_normals=True,export_vertex_color='ACTIVE',export_all_vertex_colors=False)
    lo=[min(p[i] for p in points) for i in range(3)];hi=[max(p[i] for p in points) for i in range(3)]
    record={'id':'central-royal-district','file':file,'tier':tier,'triangles':triangles,'triangleBudget':BUDGET[tier],
      'bytes':path.stat().st_size,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'levelTriangles':level_counts,
      'bounds':{'min':[lo[0],lo[2],-hi[1]],'max':[hi[0],hi[2],-lo[1]]},'origin':[0,0,0],
      'anchors':{o.name:[round(o.location.x,6),round(o.location.z,6),round(-o.location.y,6)] for o in anchors}}
    print(json.dumps(record),flush=True);return record


def blockout(m,expanded):
    objects = []
    for side in (-1,1):
        if not expanded:
            objects.extend([
            box('Palace wing massing', (side*4.52,2.14,1.56), (2.85,1.13,2.11), m['ivory'], .025),
            lathe('Palace wing dome massing', [(.80,0),(.80,.22),(.65,.62),(.20,.94),(.02,1.02)],
                  12, m['blue'], (side*6.00,2.12,2.62)),
            box('Palace wing tower massing', (side*6.00,2.12,1.53), (1.42,1.42,2.17), m['ivory'], .025),
            ])
        objects.append(box('Sakura garden pond reservation',(side*POND_X,POND_Y,.29),(2.82,1.70,.04),m['blue'],.008))
    return objects


def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--tiers',default='high,balanced,low')
    parser.add_argument('--phase', choices=list('ABCDE'), default='E')
    parser.add_argument('--output', type=Path)
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []);records=[]
    if args.phase != 'E' and args.output is None:
        parser.error('--output is required for intermediate phase exports')
    output=args.output or OUT
    for tier in args.tiers.split(','):
        if tier not in BUDGET:raise ValueError('Unknown quality tier')
        reset_scene();m=city_materials(polished=args.phase == 'E')
        expanded=args.phase >= 'B'
        gardens_ready=args.phase >= 'C'
        connected=args.phase >= 'D'
        district=podium(m)+streets(m)+castle(m,tier,expanded)+fountain(m,tier)
        if expanded:
            district+=palace_expansion(m,tier)
        if gardens_ready:
            district+=courtyard(m,tier,connected)+gardens(m,tier,connected)
        else:
            district+=blockout(m,expanded)
        district+=merchant_row(m,tier)+waterways(m,tier) if connected else market_massing(m)
        groups={1:district,**progression(m,tier,expanded)}
        anchors=lighting_and_flags(m,groups,tier,gardens_ready)
        apply_detail_budget(groups,tier)
        bake_contacts(groups,m)
        records.append(export(groups,anchors,tier,output))
    path=output/'manifest.json'
    if path.is_file():
        existing={a['tier']:a for a in json.loads(path.read_text(encoding='utf-8'))['assets']};existing.update({a['tier']:a for a in records});records=list(existing.values())
    sources=['core.py','generate_castles.py','generate_villages.py','generate_gardens.py',
             'generate_lanterns.py','central_city_layout.py','central_city_architecture.py','central_city_gardens.py',
             'generate_central_city.py']
    path.write_text(json.dumps({'schemaVersion':1,'generator':'tools/blender/generate_central_city.py','blenderVersion':bpy.app.version_string,
      'seed':SEED,'license':'Original project assets; repository MIT license','units':'metres; glTF Y-up; front +Z',
      'sourceHashNormalization':'UTF-8 with LF line endings',
      'sourceHashes':{f:hashlib.sha256((HERE/f).read_text(encoding='utf-8').encode('utf-8')).hexdigest() for f in sources},'assets':records},indent=2)+'\n',encoding='utf-8')


if __name__=='__main__':main()
