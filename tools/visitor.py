"""Rebuild the clothed visitor from Microsoft Rocketbox Male_Adult_08 using Blender."""

import subprocess
import sys
import tempfile
from pathlib import Path

import bpy


def texture(tmp, nodes, kind, channel, size, ext="jpg"):
    key = kind + "_" + channel
    dest = Path(tmp) / (key + "." + ext)
    subprocess.run(
        [
            "convert",
            str(folder / ("m014_" + key + ".tga")),
            "-resize",
            str(size) + "x" + str(size),
            "-sampling-factor",
            "4:4:4",
            "-quality",
            "94",
            str(dest),
        ],
        check=True,
    )
    node = nodes.new("ShaderNodeTexImage")
    node.image = bpy.data.images.load(str(dest))
    if channel == "normal":
        node.image.colorspace_settings.name = "Non-Color"
    return node.outputs


folder = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
out = Path(__file__).resolve().parents[1] / "src/assets/visitor"
out.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(
    filepath=str(folder / "Male_Adult_08_facial.fbx"),
    use_image_search=False,
    use_anim=False,
)
obj = next(o for o in bpy.context.scene.objects if o.type == "MESH")
bpy.context.view_layer.objects.active = obj
bpy.ops.object.select_all(action="DESELECT")
obj.select_set(True)
obj.shape_key_clear()
obj.name = "Visitor"
obj.data.name = "Visitor"
# Rejoin UV seams before subdividing. Preserve material boundaries, UV islands
# and the interpolated bone weights on the fingers, cuffs and facial features.
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.remove_doubles(threshold=0.00001)
bpy.ops.mesh.tris_convert_to_quads(
    face_threshold=0.70, shape_threshold=1.2, uvs=True, materials=True
)
bpy.ops.object.mode_set(mode="OBJECT")
if obj.data.has_custom_normals:
    bpy.ops.mesh.customdata_custom_splitnormals_clear()
bpy.ops.object.shade_smooth()
mod = obj.modifiers.new("Surface", "SUBSURF")
mod.levels = 1
mod.uv_smooth = "PRESERVE_BOUNDARIES"
bpy.ops.object.modifier_move_to_index(modifier=mod.name, index=0)
bpy.ops.object.modifier_apply(modifier=mod.name)
with tempfile.TemporaryDirectory() as tmp:
    for i, (kind, res, normal_size) in enumerate(
        [("body", 2048, 1536), ("head", 1024, 1024), ("opacity", 512, 0)]
    ):
        mat = bpy.data.materials.new(kind)
        obj.data.materials[i] = mat
        mat.use_nodes = True
        mat.use_backface_culling = i != 2
        nodes = mat.node_tree.nodes
        wire = mat.node_tree.links.new
        inputs = nodes.get("Principled BSDF").inputs
        inputs["Roughness"].default_value = 0.79

        base = texture(tmp, nodes, kind, "color", res, "jpg" if normal_size else "png")
        wire(base["Color"], inputs["Base Color"])
        if normal_size:
            normal = nodes.new("ShaderNodeNormalMap")
            wire(
                texture(tmp, nodes, kind, "normal", normal_size)["Color"],
                normal.inputs["Color"],
            )
            wire(normal.outputs["Normal"], inputs["Normal"])
        else:
            wire(base["Alpha"], inputs["Alpha"])
    bpy.ops.export_scene.gltf(
        filepath=str(out / "visitor.glb"),
        export_format="GLB",
        export_animations=False,
        export_morph=False,
        export_cameras=False,
        export_lights=False,
        export_attributes=False,
        export_copyright="Copyright (c) 2020 Microsoft. MIT license, see LICENSE.md. Adapted for HOMEVIZ.",
    )
