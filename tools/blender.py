"""From the project root, run node tools/export.mjs then blender -b -t 4 -P tools/blender.py."""
from pathlib import Path
import json, math
import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
data = json.loads((root / '.generated/house.json').read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.length_unit = 'METERS'
scene.render.engine = 'CYCLES'
scene.cycles.samples = 128
scene.cycles.use_denoising = False
scene.render.resolution_x = 1600
scene.render.resolution_y = 1000
scene.render.resolution_percentage = 100
scene.view_settings.exposure = 1.2

groups = {}
for name in ['01 Walls', '02 Floor', '03 Beams', '04 Windows', '05 Rails', '06 Services',
             '07 Ceiling', '08 Cameras', '09 Lighting', '10 Context']:
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    groups[int(name[:2])] = c

def assign(obj, group, name):
    for old in list(obj.users_collection):
        old.objects.unlink(obj)
    groups[group].objects.link(obj)
    obj.name = name
    return obj

colors = {'glass':(.71,.82,.9),'frost':(.9,.92,1),'ceil':(.43,.418,.395),
          'frame':(.025,.032,.040),'metal':(.085,.09,.11),'rail':(.022,.03,.044),
          'bolt':(.13,.14,.15),'trim':(.73,.71,.66),'gasket':(.008,.009,.011),
          'valve':(.36,.045,.02),'wrap_cap':(.007,.135,.28),'wrap_post':(.012,.19,.32),
          'wrap_panel':(.004,.28,.61),
          'utility':(.04,.23,.46),'cover':(.18,.4,.35),'pvc':(.64,.62,.57),
          'wet':(.15,.137,.12),'floor':(.407,.376,.32),'cast':(.39,.39,.38),
          'rough':(.29,.28,.26),'tile':(.61,.6,.56),'screed':(.51,.50,.49)}
textures = {'floor':'scuffed_cement','rough':'grey_plaster_02','cast':'concrete_wall_008',
            'wall':'concrete_layers_02','ceil':'concrete_wall_008','screed':'scuffed_cement',
            'wet':'grey_plaster_02'}
mats = {}
def material(tag):
    if tag in mats:
        return mats[tag]
    mat = bpy.data.materials.new('Shell / '+tag)
    mats[tag] = mat
    mat.use_nodes = True
    mat.diffuse_color = (*colors.get(tag,(.53,.52,.50)),1.)
    nt = mat.node_tree
    add = nt.nodes.new
    link = nt.links.new
    shader = nt.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = mat.diffuse_color
    shader.inputs['Roughness'].default_value = .8
    if tag == 'frost':
        shader.inputs['Roughness'].default_value = .56
        shader.inputs['Transmission Weight'].default_value = .72
        shader.inputs['IOR'].default_value = 1.44
    if tag == 'glass':
        mat.diffuse_color[3] = .16
        glass = add('ShaderNodeBsdfTransparent')
        glass.inputs[0].default_value = (.957,.977,.998,1)
        glass.location = (-40,-360)
        link(glass.outputs[0], nt.nodes.get('Material Output').inputs[0])
    if tag in ('metal','frame','rail','bolt'):
        shader.inputs['Metallic'].default_value = .62
        shader.inputs['Roughness'].default_value = .34
    if tag.startswith('wrap_'):
        # Film overlaps run across the uprights and along the wrapped cap.
        mat.diffuse_color[3] = .8
        shader.inputs['Roughness'].default_value = .31
        coord = add('ShaderNodeTexCoord')
        coord.location = (-1180,0)
        wave = add('ShaderNodeTexWave')
        wave.location = (-940,0)
        wave.bands_direction = 'X' if tag=='wrap_cap' else 'Y'
        wave.inputs['Scale'].default_value = 2.23 if tag=='wrap_cap' else 1.64
        wave.inputs['Distortion'].default_value = .9
        link(coord.outputs['UV'],wave.inputs[0])
        ramp = add('ShaderNodeValToRGB')
        ramp.location = (-670,0)
        low,high = ramp.color_ramp.elements
        low.position,high.position = .11,.19
        low.color = tuple(.55*c for c in mat.diffuse_color[:3])+(1.,)
        high.color = mat.diffuse_color
        link(wave.outputs['Fac'],ramp.inputs[0])
        link(ramp.outputs[0],shader.inputs['Base Color'])
        transparent = add('ShaderNodeBsdfTransparent')
        transparent.location = (30,-470)
        mix = add('ShaderNodeMixShader')
        mix.location = (350,0)
        mix.inputs[0].default_value = .2
        link(shader.outputs[0],mix.inputs[1])
        link(transparent.outputs[0],mix.inputs[2])
        output = nt.nodes.get('Material Output')
        output.location = (570,0)
        link(mix.outputs[0],output.inputs[0])
    if tag in textures:
        pos = add('ShaderNodeNewGeometry')
        pos.location = (-1170,0)
        scale = add('ShaderNodeVectorMath')
        scale.operation = 'SCALE'
        scale.inputs['Scale'].default_value = .34
        scale.location = (-930,0)
        link(pos.outputs['Position'],scale.inputs[0])
        tex = add('ShaderNodeTexImage')
        tex.image = bpy.data.images.load(str(root / 'src/assets' / (textures[tag]+'.webp')),check_existing=True)
        tex.location = (-690,0)
        tex.projection = 'BOX'
        link(scale.outputs[0], tex.inputs[0])
        mix = add('ShaderNodeMixRGB')
        mix.location = (-348,0)
        mix.inputs[0].default_value = .34 if tag!='screed' else .17
        mix.inputs[1].default_value = mat.diffuse_color
        link(tex.outputs['Color'],mix.inputs[2])
        link(mix.outputs[0],shader.inputs['Base Color'])
        bump = add('ShaderNodeBump')
        bump.location = (-330,-330)
        bump.inputs['Strength'].default_value = .18
        bump.inputs['Distance'].default_value = .015
        link(tex.outputs['Color'],bump.inputs['Height'])
        link(bump.outputs[0],shader.inputs['Normal'])
    return mat

for i,b in enumerate(data['boxes']):
    x,y,z,X,Y,Z = b['bounds']
    tag = b['mat']
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x+X)/2,-(z+Z)/2,(y+Y)/2))
    obj = bpy.context.object
    obj.dimensions = (X-x,Z-z,Y-y)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    group = 1
    if tag=='ceil':
        group=7
    elif Y<=0 and tag!='outside':
        group=2
    elif y>1.99 and tag in ('cast','wall'):
        group=3
    elif tag in ('rail','bolt') or (tag=='glass' and (z<-1 or (5.16<x<5.39 and z<.59) or x<.2)):
        group=5
    elif tag in ('frame','glass','frost','gasket','trim'):
        group=4
    elif tag in ('metal','utility','pvc','valve'):
        group=6
    elif tag=='outside':
        group=10
    assign(obj,group,f'{tag} {i:03d}')
    obj.data.materials.append(material(tag))
    if min(obj.dimensions)>.015:
        bevel=obj.modifiers.new('Edge relief','BEVEL')
        bevel.width=.0018
        bevel.segments=2
    obj['source_id']=i
for w in data['wraps']:
    name = f"Protection / {w['style']} {w['seed']:02d}"
    mesh = bpy.data.meshes.new(name)
    pts, idx = w['points'], w['triangles']
    vertices = [(x,-z,y) for x,y,z in zip(pts[::3],pts[1::3],pts[2::3])]
    faces = list(zip(idx[::3],idx[1::3],idx[2::3]))
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    uv = mesh.uv_layers.new(name='Film')
    for loop in mesh.loops:
        k = 2*loop.vertex_index
        uv.data[loop.index].uv = w['uv'][k:k+2]
    obj = assign(bpy.data.objects.new(name,mesh),5,name)
    obj.data.materials.append(material('wrap_'+w['style']))

for p in data['pipes']:
    h=p['top']-p['base']
    bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=p['r'],depth=h,
        location=(p['x'],-p['z'],p['base']+h/2))
    obj=assign(bpy.context.object,6 if h<4 else 10,'Conduit')
    obj.data.materials.append(material(p['mat']))

for i,c in enumerate(data['cameras']):
    bpy.ops.object.camera_add(location=(c['x'],-c['z'],c['height']),
                              rotation=(math.pi/2+math.radians(c['pitch']),0,-math.radians(c['yaw'])))
    cam=assign(bpy.context.object,8,f"{c['id']:02d} {c['name']}")
    cam.data.lens=16
    cam.data.clip_start=.025
    cam.data.display_size=.2
    if i==4:
        scene.camera=cam

world=bpy.data.worlds.new('Daylight')
scene.world=world
world.use_nodes=True
env=world.node_tree.nodes.new('ShaderNodeTexEnvironment')
env.image=bpy.data.images.load(str(root / 'src/assets/sky.webp'))
env.location=(-560,0)
background=world.node_tree.nodes['Background']
world.node_tree.links.new(env.outputs[0],background.inputs[0])
background.inputs['Strength'].default_value=2.5
bpy.ops.object.light_add(type='SUN', location=(0,0,6))
sun=assign(bpy.context.object,9,'Sunlight')
sun.rotation_euler=Vector((.36,.847,-.39)).to_track_quat('-Z','Y').to_euler()
sun.data.energy=0.85
sun.data.angle=.19

for i in (7,8,9,10):
    groups[i].hide_viewport=True
bpy.ops.object.select_all(action='DESELECT')
for area in bpy.context.screen.areas:
    if area.type!='VIEW_3D':
        continue
    space=area.spaces.active
    space.overlay.show_overlays=False
    space.shading.color_type='MATERIAL'
    space.shading.light='STUDIO'
    space.shading.show_cavity=True
    space.shading.cavity_type='BOTH'
    r=space.region_3d
    r.view_location=(8,-3.85,1.)
    r.view_distance=19.
    r.view_rotation=Vector((.37,-.53,1.)).to_track_quat('Z','Y')
    r.view_perspective='ORTHO'
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(root / '.generated/HOMEVIZ.blend'),compress=True)
