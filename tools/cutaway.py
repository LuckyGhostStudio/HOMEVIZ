"""Render a roof-off review plate in a disposable Blender session."""
from mathutils import Vector
from pathlib import Path
import bpy
s = bpy.context.scene
scheme = next((name for name in ('oak', 'minimal')
               if f'12 {name.title()} ceiling' in bpy.data.collections), None)
if scheme:
    bpy.data.collections[f'12 {scheme.title()} ceiling'].hide_render = True
for tag in ('07 Ceiling','03 Beams','08 Cameras','10 Context'):
    bpy.data.collections[tag].hide_render = True
for o in s.objects:
    if o.type=="MESH" and o.location.z>2.50:
        o.hide_render=True
    if o.name.startswith('Conduit') and o.dimensions.z>4:
        o.hide_render = True

bpy.ops.object.camera_add()
cam = bpy.context.object
cam.data.type='ORTHO'
cam.data.ortho_scale=21.8
s.camera=cam
direction=Vector((.31,-.42,1))
cam.location=Vector((8,-4.2,.44))+direction*25
cam.rotation_euler=direction.to_track_quat('Z','Y').to_euler()

bpy.ops.mesh.primitive_plane_add(size=200, location=(8,-4,-.26))
mat=bpy.data.materials.new('Background')
mat.diffuse_color=(.56,.542,.509,1)
bpy.context.object.data.materials.append(mat)
world=s.world.node_tree
for link in list(world.links):
    if link.to_node==world.nodes['Background']:
        world.links.remove(link)
world.nodes['Background'].inputs[0].default_value=(.96,.972,1.,1.)
world.nodes['Background'].inputs[1].default_value=.81
for o in s.objects:
    if o.type=='LIGHT' and o.data.type=='SUN':
        o.data.energy=2.25
        o.data.angle=.22
        o.rotation_euler=Vector((.36,-.59,-1)).to_track_quat('-Z','Y').to_euler()
s.view_settings.exposure=.75
s.render.resolution_x=1800
s.render.resolution_y=1580
s.render.resolution_percentage=100
s.cycles.samples=16 if scheme else 28
s.cycles.max_bounces=4
s.render.filepath=str(Path(__file__).resolve().parents[1]/'.generated'/(f'{scheme}-cutaway.png' if scheme else 'cutaway.png'))
bpy.ops.render.render(write_still=True)
