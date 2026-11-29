# V1857 C 사용자: 비치볼 보너스용 비치볼 그림(블렌더 렌더, 배경 투명 256px). 실행: blender -b -P render-ball.py -- <출력.png>
import bpy, math, sys
out = sys.argv[sys.argv.index('--') + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'BLENDER_EEVEE_NEXT' if 'BLENDER_EEVEE_NEXT' in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE'
sc.render.resolution_x = sc.render.resolution_y = 256; sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'
bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=1)
ball = bpy.context.object; bpy.ops.object.shade_smooth()
cols = [(0.95, 0.12, 0.12), (1, 1, 1), (0.10, 0.45, 0.95), (1, 0.85, 0.10), (1, 1, 1), (0.15, 0.75, 0.35)]
mats = []
for i, c in enumerate(cols + [(1, 1, 1)]):
    m = bpy.data.materials.new('m%d' % i); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = 0.35; ball.data.materials.append(m)
for p in ball.data.polygons:
    c = p.center
    if abs(c.z) > 0.93: p.material_index = 6; continue      # 위·아래 흰 뚜껑
    a = (math.atan2(c.y, c.x) + math.pi) / (2 * math.pi); p.material_index = int(a * 6) % 6
ball.rotation_euler = (math.radians(62), math.radians(-18), math.radians(20))
bpy.ops.object.camera_add(location=(0, -6, 0), rotation=(math.radians(90), 0, 0)); cam = bpy.context.object; cam.data.type = 'ORTHO'; cam.data.ortho_scale = 2.15; sc.camera = cam
bpy.ops.object.light_add(type='SUN', location=(3, -4, 5)); bpy.context.object.data.energy = 4; bpy.context.object.rotation_euler = (math.radians(40), math.radians(25), 0)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.9
sc.render.filepath = out; bpy.ops.render.render(write_still=True)
