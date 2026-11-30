# V1875 C 사용자: 형태 있는 양복(도복과 같은 방식) — 재킷(각진 어깨·여유 있는 몸통·퍼지는 밑단·두께 있는 가장자리·7부 소매) + 흰 셔츠 소매 끝 + 흰 장갑.
# 두더지 피부에서 모양을 떠서 부드럽게 다듬고 부풀린 뒤 두께를 줌. 뼈는 export-suit.cjs 가 가장 가까운 몸 점에서 옮김.
# 실행: blender -b -P build-suit.py -- <출력.glb>
import bpy, bmesh, math, sys
from mathutils import Vector
out = sys.argv[sys.argv.index('--') + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=r'C:/Users/master/Desktop/fun-games-hub/mole/assets/characters-v1692/mole-rhythm-dance-v2.glb')
skin = next(o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('Mole_Clay_Skin'))
vg = {g.index: g.name for g in skin.vertex_groups}
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
def jpos(n): b = arm.data.bones[n]; p = arm.matrix_world @ b.head_local; return (p.x, p.z, -p.y)
ELB = {s: jpos('Forearm.' + s) for s in 'LR'}; WR = {s: jpos('Hand.' + s) for s in 'LR'}
VTOP, VBOT, VW = 1.56, 1.00, .30
def g(co): return co.x, co.z, -co.y
def dom(v):
    best, bw = '', 0
    for gr in v.groups:
        if gr.weight > bw: best, bw = vg.get(gr.group, ''), gr.weight
    return best
def fore_t(s, x, y, z):
    e, h = ELB[s], WR[s]; ax = [h[i] - e[i] for i in range(3)]; L2 = sum(a * a for a in ax)
    return ((x - e[0]) * ax[0] + (y - e[1]) * ax[1] + (z - e[2]) * ax[2]) / L2
def piece(name, keep, smooth, offset_fn, thick, rgb, rough=.55):
    bm = bmesh.new(); bm.from_mesh(skin.data); bm.transform(skin.matrix_world); bm.verts.ensure_lookup_table()
    me0 = skin.data; bad = []
    for v in bm.verts:
        mv = me0.vertices[v.index]; x, y, z = g(v.co)
        if not keep(dom(mv), x, y, z): bad.append(v)
    bmesh.ops.delete(bm, geom=bad, context='VERTS')
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.005)
    for _ in range(smooth): bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.normal_update()
    for v in bm.verts: x, y, z = g(v.co); v.co += v.normal * offset_fn(x, y, z)
    for f in bm.faces: f.smooth = True
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough; me.materials.append(m)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    if thick: s = ob.modifiers.new('Solid', 'SOLIDIFY'); s.thickness = thick; s.offset = 1
    return ob
# 1) 재킷
def jacket_keep(d, x, y, z):
    if d in ('Body', 'Root'): return .34 <= y <= 1.62 and not (z > .05 and y > VBOT and abs(x) < VW * (y - VBOT) / (VTOP - VBOT) + .01)
    if d.startswith(('UpperArm', 'Armpit')): return True
    if d.startswith('Forearm'): return fore_t(d[-1], x, y, z) < .55
    return False
def jacket_off(x, y, z):
    o = .065
    if y > 1.28 and abs(x) > .42: o += .05 * min(1, (y - 1.28) / .2)        # 각진 어깨(패드)
    if y < .62: o += .22 * (.62 - y)                                             # 밑단으로 살짝 퍼짐
    return o
piece('Suit jacket', jacket_keep, 3, jacket_off, .035, (.02, .02, .025), .5)
# 2) 흰 셔츠 소매 끝(재킷 소매 바로 아래 띠)
def cuff_keep(d, x, y, z): return d.startswith('Forearm') and .50 <= fore_t(d[-1], x, y, z) < .70
piece('Shirt cuff', cuff_keep, 2, lambda x, y, z: .045, .015, (.94, .94, .93), .5)
# 3) 흰 장갑(손·손가락보다 조금 크게)
def glove_keep(d, x, y, z):
    if d.startswith(('Hand', 'Finger', 'Thumb')): return True
    return d.startswith('Forearm') and fore_t(d[-1], x, y, z) >= .66
piece('Glove', glove_keep, 1, lambda x, y, z: .028, .012, (.96, .96, .95), .45)
for o in list(bpy.data.objects):
    if o.name not in ('Suit jacket', 'Shirt cuff', 'Glove'): bpy.data.objects.remove(o, do_unlink=True)
for o in bpy.data.objects: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=True, export_texcoords=False, use_selection=True)
print('parts', [o.name for o in bpy.data.objects])
