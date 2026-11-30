# V1873 C 사용자: 시안처럼 짧은 검정 양복 재킷(엉덩이까지, 앞 V 트임, 팔 구멍) — 두더지 몸통 표면을 0.05 띄워 감쌈. 소매는 팔 색칠.
# 실행: blender -b -P build-jacket.py -- <출력.glb>
import bpy, bmesh, sys
from mathutils import Vector
out = sys.argv[sys.argv.index('--') + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=r'C:/Users/master/Desktop/fun-games-hub/mole/assets/characters-v1692/mole-rhythm-dance-v2.glb')
skin = next(o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('Mole_Clay_Skin'))
vg = {g.index: g.name for g in skin.vertex_groups}
me0 = skin.data
def dom(v):
    best, bw = None, 0
    for g in v.groups:
        if g.weight > bw: best, bw = vg.get(g.group), g.weight
    return best or ''
keep_v = set()
VTOP, VBOT, VW = 1.56, 1.00, .30
for v in me0.vertices:
    co = skin.matrix_world @ v.co; x, y, z = co.x, co.z, -co.y          # 블렌더 → 게임
    d = dom(v)
    if d not in ('Body', 'Root'): continue          # 몸통 뼈만(팔·얼굴·턱 제외)
    if y < .36 or y > 1.62: continue
    if z > .05 and y > VBOT and abs(x) < VW * (y - VBOT) / (VTOP - VBOT) + .01: continue      # 앞 V 트임
    keep_v.add(v.index)
bm = bmesh.new(); bm.from_mesh(me0); bm.transform(skin.matrix_world); bm.verts.ensure_lookup_table()
kill = [v for v in bm.verts if v.index not in keep_v]
bmesh.ops.delete(bm, geom=kill, context='VERTS')
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.004)   # 재질별로 갈라진 몸 조각을 이어 붙여 이음선 없앰
# 재질 하나로(검정 재킷), 바깥으로 0.05 띄움
bm.normal_update()
for v in bm.verts: v.co += v.normal * .05
for f in bm.faces: f.material_index = 0; f.smooth = True
me = bpy.data.meshes.new('Jacket'); bm.to_mesh(me); bm.free()
m = bpy.data.materials.new('Jacket black'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.018, .018, .022, 1); me.materials.append(m)
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
ob = bpy.data.objects.new('Jacket', me); bpy.context.scene.collection.objects.link(ob)
dm = ob.modifiers.new('Dec', 'DECIMATE'); dm.ratio = .5
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=True, export_texcoords=False)
print('jacket verts', len(me.vertices))
