from pathlib import Path
from math import cos, radians, sin

import bpy
from mathutils import Vector


ROOT = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, rgb, roughness):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*rgb, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*rgb, 1)
    shader.inputs['Roughness'].default_value = roughness
    return mat


def finish(obj, name, mat, bevel):
    obj.name = name
    obj.data.materials.append(mat)
    if bevel:
        rim = obj.modifiers.new('Soft clay edges', 'BEVEL')
        rim.width = bevel
        rim.segments = 2
        smooth = obj.modifiers.new('Weighted normals', 'WEIGHTED_NORMAL')
        smooth.keep_sharp = True
    for polygon in obj.data.polygons:
        polygon.use_smooth = True
    return obj


def cylinder(name, center, radius, depth, mat, direction=(0, 0, 1), bevel=.015):
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=radius, depth=depth, location=center)
    obj = bpy.context.object
    obj.rotation_mode = 'QUATERNION'
    obj.rotation_quaternion = Vector(direction).to_track_quat('Z', 'Y')
    return finish(obj, name, mat, bevel)


stone = material('Warm clay footing', (.72, .445, .231), .85)
brass = material('Muted bronze', (.56, .33, .12), .59)
blue = material('Midnight blue clay', (.045, .105, .20), .66)
rubber = material('Dark eyecup', (.028, .032, .045), .85)
glass = material('Blue objective glass', (.034, .17, .29), .18)

cylinder('Footing', (0, 0, .05), .31, .10, stone, bevel=.025)
cylinder('Mount base', (0, 0, .115), .23, .055, brass)
cylinder('Pedestal', (0, 0, .31), .11, .37, blue, bevel=.02)
cylinder('Pedestal collar', (0, 0, .48), .145, .06, brass)
cylinder('Rotation hinge', (0, 0, .61), .105, .24, brass, direction=(0, 1, 0))

angle = radians(32)
axis = Vector((cos(angle), 0, sin(angle)))
center = Vector((.04, 0, .72))


def barrel(name, along, radius, depth, mat, bevel=.013):
    return cylinder(name, center + along * axis, radius, depth, mat, axis, bevel)


barrel('Telescope tube', 0, .128, .94, blue)
barrel('Front collar', .43, .153, .13, brass)
barrel('Lens housing', .505, .15, .08, blue)
barrel('Objective lens', .538, .122, .015, glass, bevel=.003)
barrel('Rear collar', -.41, .137, .065, brass)
barrel('Focuser', -.50, .076, .16, brass)
barrel('Eyecup', -.595, .086, .075, rubber)

bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'review/home3d-src/observatory-telescope.blend'))
bpy.ops.export_scene.gltf(
    filepath=str(ROOT / 'mole/assets/home3d/observatory-telescope.glb'),
    export_format='GLB', export_apply=True, export_animations=False
)
