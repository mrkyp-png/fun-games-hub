# V1870 C 사용자: 네온 양복 두더지 와이셔츠 앞판·깃·넥타이(몸 표면에 맞춰 붙임). 게임 좌표 y 위, z 앞.
# 실행: blender -b -P build-shirt.py -- <출력.glb>
import bpy, bmesh, math, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree
out = sys.argv[sys.argv.index('--') + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=r'C:/Users/master/Desktop/fun-games-hub/mole/assets/characters-v1692/mole-rhythm-dance-v2.glb')
skin = next(o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('Mole_Clay_Skin'))
bm0 = bmesh.new(); bm0.from_mesh(skin.data); bm0.transform(skin.matrix_world); tree = BVHTree.FromBMesh(bm0)
G = lambda x, y, z: Vector((x, -z, y))          # 게임 → 블렌더
def surf(x, y, off):
    hit = tree.ray_cast(G(x, y, 3.0), Vector((0, 1, 0)))   # 앞(+z 게임 = -y 블렌더)에서 뒤로 쏨
    if not hit[0]: return None
    return hit[0] + hit[1].normalized() * off
def mat(name, rgb, rough):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough; return m
M = [mat('Shirt white', (0.95, 0.95, 0.94), .5), mat('Tie black', (0.008, 0.008, 0.012), .25), mat('Shirt shade', (0.80, 0.80, 0.82), .5)]
bm = bmesh.new()
def grid(x0, x1, y0, y1, nx, ny, off, m, width_at=None):
    rows = []
    for j in range(ny + 1):
        y = y0 + (y1 - y0) * j / ny; row = []
        for i in range(nx + 1):
            t = i / nx; hw = width_at(y) if width_at else None
            x = (-hw + 2 * hw * t) if hw is not None else x0 + (x1 - x0) * t
            p = surf(x, y, off); row.append(bm.verts.new(p) if p else None)
        rows.append(row)
    for j in range(ny):
        for i in range(nx):
            q = [rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]]
            if all(q): f = bm.faces.new(q); f.material_index = m; f.smooth = True
    return rows
# V1872 C 사용자: 시안처럼 — 셔츠는 옷깃 사이 V자만 보이고, 가는 검정 넥타이, 반짝이는 검정 새틴 옷깃, 그 아래 재킷 단추 3개(몸 앞은 검정 칠 = 닫힌 재킷)
M.append(mat('Lapel satin', (0.06, 0.06, 0.07), .15)); M.append(mat('Button', (0.16, 0.16, 0.17), .3))
VTOP, VBOT, VW = 1.56, 1.00, .30          # V 위·아래 높이, 위쪽 반폭
def vw(y): return max(.004, VW * (y - VBOT) / (VTOP - VBOT))
import os
VEST = os.environ.get('SHIRT_VEST') == '1'   # V1876 C: 네온 조끼용 — 옷깃 없이 조끼 사이 가슴 전체 셔츠
if VEST: pass   # V1883 C: 셔츠 몸판은 build-inner-shirt.cjs(몸통 전체 감쌈) — 여기선 깃·넥타이만
else: grid(0, 0, VBOT, VTOP, 10, 14, .016, 0, vw)                    # 셔츠 V
if not VEST:
    # 셔츠 깃(뾰족, 넥타이 매듭 양옆으로 내려옴)
    for sx in (-1, 1):
        pts = [(sx * .03, 1.55), (sx * .22, 1.56), (sx * .09, 1.37)]
        top = [bm.verts.new(surf(x, y, .042)) for x, y in pts]; bot = [bm.verts.new(surf(x, y, .024)) for x, y in pts]
        f = bm.faces.new(top if sx > 0 else top[::-1]); f.material_index = 0
        f = bm.faces.new(bot[::-1] if sx > 0 else bot); f.material_index = 2
        for i in range(3):
            j = (i + 1) % 3; f = bm.faces.new((top[i], top[j], bot[j], bot[i]) if sx > 0 else (top[j], top[i], bot[i], bot[j])); f.material_index = 2
# 새틴 옷깃: V 가장자리를 따라 바깥으로 넓은 띠(위는 어깨 쪽으로 벌어짐)
for sx in (() if VEST else (-1, 1)):
    inner, outer = [], []
    for k in range(13):
        y = VBOT + (VTOP - VBOT) * k / 12; xi = vw(y) - .01; wdt = .09 + .13 * (k / 12) ** 1.2
        pi = surf(sx * xi, y, .125); po = surf(sx * (xi + wdt), y + .02 * k / 12, .112)
        inner.append(bm.verts.new(pi)); outer.append(bm.verts.new(po))
    for k in range(12):
        q = (inner[k], outer[k], outer[k + 1], inner[k + 1]); f = bm.faces.new(q if sx > 0 else q[::-1]); f.material_index = 3; f.smooth = True
# 가는 넥타이: 작은 매듭 + 거의 일자인 몸(끝 뾰족), V 안에서 끝남
def ridge_grid(y0, y1, ny, width, base_off, bulge, m):
    rows = []
    for j in range(ny + 1):
        y = y0 + (y1 - y0) * j / ny; hw = width(y); row = []
        for i in range(5):
            t = i / 4; row.append(bm.verts.new(surf(-hw + 2 * hw * t, y, base_off + bulge * (1 - abs(2 * t - 1)))))
        rows.append(row)
    for j in range(ny):
        for i in range(4):
            f = bm.faces.new((rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i])); f.material_index = m; f.smooth = True
if VEST:   # V1878 C 사용자: 넥타이 더 크게(매듭·폭·길이)
    D = .08   # V1890 C 사용자: 넥타이가 입과 만남 → 통째로 0.08 아래로
    ridge_grid(1.42 - D, 1.57 - D, 4, lambda y: .065 + .02 * (y - (1.42 - D)) / .15, .085, .026, 1)
    ridge_grid(.47 - D, 1.42 - D, 24, lambda y: max(.006, .12 * (y - (.47 - D)) / .11) if y < .58 - D else .06 + .06 * ((1.42 - D) - y) / .84, .078, .014, 1)
else:
    ridge_grid(1.46, 1.55, 3, lambda y: .032 + .012 * (y - 1.46) / .09, .05, .016, 1)
    ridge_grid(1.04, 1.46, 14, lambda y: max(.004, .042 * (y - 1.04) / .06) if y < 1.10 else .028 + .014 * (1.46 - y) / .36, .042, .008, 1)
# 재킷 단추 3개(V 아래)
for yb in (() if VEST else (.92, .77, .62)):
    c = surf(0 if VEST else -.11, yb, .03 if VEST else .112); r = .025 if VEST else .035
    ring = [bm.verts.new(c + Vector((r * math.cos(t), 0, r * math.sin(t)))) for t in [i * math.pi / 5 for i in range(10)]]
    f = bm.faces.new(ring); f.material_index = 4
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
me = bpy.data.meshes.new('Shirt'); bm.to_mesh(me); bm.free()
for m in M: me.materials.append(m)
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
ob = bpy.data.objects.new('Shirt', me); bpy.context.scene.collection.objects.link(ob)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=True, export_texcoords=False)
