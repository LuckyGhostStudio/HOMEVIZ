"""Load the generated shell, add editable furniture and save a separate study."""
from pathlib import Path
import json
import sys
import math
import struct
import bpy
import numpy as np
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
out = root / '.generated'
scene = bpy.context.scene
scheme = sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else 'oak'
if scheme not in ('oak','minimal'):
    raise ValueError('Specify oak or minimal')
minimal = scheme == 'minimal'
title = scheme.title()
metadata = json.loads((out / f'{scheme}.json').read_text())
with open(out / f'{scheme}.bin', 'rb') as file:
    count, total, indices = struct.unpack('<III', file.read(12))
    verts = np.fromfile(file, dtype='<f4', count=10*total).reshape((-1, 10))
    tris = np.fromfile(file, dtype='<u4', count=indices)

def collection(name, parent, hidden=False):
    result = bpy.data.collections.new(name)
    parent.children.link(result)
    result.hide_viewport = hidden
    return result

design = collection('11 Minimal • 现代简约' if minimal else '11 Modern oak • 现代原木', scene.collection)
high = collection(f'12 {title} ceiling', scene.collection, True)
film = collection('13 Protection film • 毛坯保护膜', scene.collection, True)
film.hide_render = True
for ob in list(scene.objects):
    if ob.name.startswith('Protection /'):
        for c in list(ob.users_collection):
            c.objects.unlink(ob)
        film.objects.link(ob)

def artwork():
    # Same concentric arcs and hill profiles as the web shader, in UV coordinates.
    image = bpy.data.images.new('Landscape • 餐厅挂画', 768, 1024)
    y, u = np.mgrid[0:1:1024j, 0:1:768j]
    x = 1-u
    pixels = np.ones((1024, 768, 4), dtype=np.float32)
    rgb = pixels[:, :, :3]
    rgb[:] = (.91, .824, .715)
    rgb[np.hypot(x-.38, y-.72) < .152] = (.82, .356, .174)
    rgb[y < .34+x*.28+.085*np.sin(x*6.6)] = (.8, .575, .326)
    rgb[y < .365+.126*np.sin(x*4.44-1.6)] = (.386, .402, .286)
    rgb[y < .215+.125*np.sin(x*4+1.47)] = (.208, .245, .221)
    d = np.hypot(.9*(x-.12), y-.35)
    rgb[(d < .322) & (d > .235) & (y > .28) & (d % .011 < .0025)] += .21
    image.pixels.foreach_set(pixels.ravel())
    image.pack()
    return image

materials = {}
for name, spec in metadata['finishes'].items():
    rgb = tuple((c/255)**2.2 for c in bytes.fromhex(spec[0]))
    tag = spec[1] if len(spec)>1 else 0
    mat = bpy.data.materials.new(f'{title} / {name}')
    materials[name] = mat
    mat.diffuse_color = (*rgb, 1.)
    mat.use_nodes = True
    nt = mat.node_tree
    shader = nt.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = mat.diffuse_color
    shader.inputs['Roughness'].default_value = .19 if tag in (9,10,11,14,22) else .63
    if tag in (19,20,21):
        shader.inputs['Roughness'].default_value = .36
        noise = nt.nodes.new('ShaderNodeTexNoise')
        noise.location = (-650,200)
        noise.inputs['Scale'].default_value = 14 if tag==20 else 5
        noise.inputs['Detail'].default_value = 5
        ramp = nt.nodes.new('ShaderNodeValToRGB')
        ramp.location = (-370,200)
        for stop,scale in zip(ramp.color_ramp.elements,(.79,1.18)):
            stop.color = (*[v*scale for v in rgb],1.)
        nt.links.new(noise.outputs['Fac'],ramp.inputs['Fac'])
        nt.links.new(ramp.outputs[0],shader.inputs['Base Color'])
    if tag==10:
        shader.inputs['Metallic'].default_value = .81
    if tag==15:
        glass = nt.nodes.new('ShaderNodeBsdfTransparent')
        glass.inputs[0].default_value = (.84,.944,.955,1.)
        nt.links.new(glass.outputs[0],nt.nodes['Material Output'].inputs[0])
    if tag==16:
        shader.inputs['Metallic'].default_value = 1.
        shader.inputs['Roughness'].default_value = .053
    if len(spec)>2:
        shader.inputs['Emission Color'].default_value = (*rgb,1.)
        shader.inputs['Emission Strength'].default_value = spec[2]*1.8
    textures = {3:'laminate_floor_02',4:'white_oak_veneer',5:'rough_linen',6:'rough_linen'}
    if tag in textures or tag==8:
        tex = nt.nodes.new('ShaderNodeTexImage')
        tex.location = (-680,220)
        if tag==8:
            tex.image = artwork()
            nt.links.new(tex.outputs[0], shader.inputs['Base Color'])
        else:
            tex.image = bpy.data.images.load(str(root/'src/assets'/(textures[tag]+'.webp')), check_existing=True)
            tex.image.colorspace_settings.name = 'Non-Color'
            mix = nt.nodes.new('ShaderNodeMixRGB')
            mix.location = (-310,220)
            mix.blend_type = 'MULTIPLY'
            mix.inputs[0].default_value = 1.
            scale = 1.51 if tag in (5,6) else 1.96
            mix.inputs[1].default_value = (*[c*scale for c in rgb],1.)
            nt.links.new(tex.outputs[0],mix.inputs[2])
            nt.links.new(mix.outputs[0],shader.inputs['Base Color'])

# Paint the exposed lintel faces above the finished door casings.
for ob in bpy.data.collections['03 Beams'].objects:
    if ob.type == 'MESH' and ob.name.startswith(('cast ', 'wall ')):
        ob.data.materials[0] = materials['chalk']

for group in metadata['groups']:
    group_collection = collection(group['name'], design)
    for i, (name, start, size, index, length) in enumerate(group['items']):
        data = verts[start:start+size]
        xyz = data[:,[0,2,1]].copy()
        xyz[:,1] *= -1
        center = (xyz.max(axis=0)+xyz.min(axis=0))/2
        parent = high if xyz[:,2].min()>2.29 else group_collection
        mesh = bpy.data.meshes.new(name)
        faces = (tris[index:index+length].reshape((-1,3))-start).tolist()
        mesh.from_pydata((xyz-center).tolist(), [], faces)
        mesh.materials.append(materials[name])
        mesh.update()
        obj = bpy.data.objects.new(group['name'][:2]+' / '+name, mesh)
        obj.location = center
        if group['actions'][i]:
            obj['homeviz_action'] = group['actions'][i]
        parent.objects.link(obj)
        normals = data[:,[3,5,4]].copy()
        normals[:,1] *= -1
        mesh.normals_split_custom_set_from_vertices(normals.tolist())
        mesh.polygons.foreach_set('use_smooth',np.ones(len(faces),dtype=bool))
        tag = metadata['finishes'][name][1:2]
        if tag and tag[0] in (3,4,5,6,8):
            uv = np.stack((np.where(abs(data[:,3]) > abs(data[:,5]),data[:,2],data[:,0]),data[:,1]),axis=1)
            up = abs(data[:,4])>.68
            uv[up] = data[up][:,[0,2]]
            if tag[0]==8:
                uv = (uv-(2.337,.7725))/(1.056,1.371)
            else:
                uv *= {3:.45,4:.76,5:2.18,6:1.34}[tag[0]]
            coords = uv[tris[index:index+length]-start].astype(np.float32)
            mesh.uv_layers.new().data.foreach_set('uv',coords.ravel())
# Optional balcony glazing is independent of the original guard and structure.
windows = collection('14 Balcony • 阳台封窗', scene.collection, not minimal)
windows.hide_render = not minimal
finish = {'frame':'graphite', 'sash':'charcoal' if minimal else 'graphite',
          'seal':'black', 'glass':'splash'}
for part in metadata['enclosure']:
    x,y,z,X,Y,Z = part['bounds']
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x+X)/2, -(z+Z)/2, (y+Y)/2))
    obj = bpy.context.object
    obj.dimensions = (X-x, Z-z, Y-y)
    obj.name = 'Balcony / ' + part['mat']
    if part.get('action'):
        obj['homeviz_action'] = part['action']
    obj.data.materials.append(materials[finish[part['mat']]])
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    windows.objects.link(obj)

labels = ('Landing','Entry','Living','Balcony','Kitchen','Guest','Single','Platform',
          'Hall','Study','Bath','Main','Ensuite')
views = list(zip(labels, metadata['views'], strict=True))
views.append(('Dining', (5.047,4.141,228,-10,0)))
for label, (x,z,angle,pitch,level) in views:
    camera = bpy.data.cameras.new(f'{title} • {label}')
    camera.lens = 16
    camera.clip_start = .025
    ob = bpy.data.objects.new(camera.name,camera)
    ob.location = (x,-z,1.6+level)
    ob.rotation_euler = (math.pi/2+math.radians(pitch),0,-math.radians(angle))
    bpy.data.collections['08 Cameras'].objects.link(ob)
    if label=='Living':
        scene.camera = ob

for x,z,h,energy in [(3.43,5.33,1.55,36),(5.3,4,2.53,30),(7.56,5.41,2.57,55),
                     (1.12,5.62,2.39,44),(6.62,6.887,1.24,14),
                     (4.74,1.8,2.33,24),(6.39,2.07,2.28,34),(10.6,3.641,2.29,27),
                     (14.02,5.31,2.53,49),(14.68,2.3,2.23,18),(14.64,.78,2.32,34),
                     (11.44,2.03,2.53,37),(9.03,1.72,2.53,31),(10.48,5.81,2.53,44)]:
    light = bpy.data.lights.new(f'{title} fill',type='AREA')
    light.energy = energy
    light.color = (1,.89,.752) if minimal else (1,.816,.624)
    light.size = .6
    lamp = bpy.data.objects.new(f'{title} fill',light)
    high.objects.link(lamp)
    lamp.location = (x,-z,h)
for node in scene.world.node_tree.nodes:
    if node.type == 'TEX_ENVIRONMENT':
        node.image = bpy.data.images.load(str(root / 'src/assets/city.webp'), check_existing=True)
scene.view_settings.exposure = .53
scene.cycles.samples = 48
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(out/f'HOMEVIZ-{scheme}.blend'),compress=True)
