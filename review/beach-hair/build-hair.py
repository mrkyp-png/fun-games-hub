# V1855 C 사용자: 비치 3번 파마머리 새로 만들기(기존 = 작은 알갱이 반구 → 털모자 같음).
# 두더지 머리 표면을 그대로 따라 감싸는 바탕(진한 금발) + 굵은 곱슬 가닥(밝기 3가지, 크기·방향 제각각),
# 위는 짧게 바깥으로, 아래 테두리는 길게 흘러내려 모자 테두리 같은 일자 선을 없앰. 이마 쪽 앞머리 몇 가닥.
# 실행: blender -b -P build-hair.py -- <출력.glb>
import bpy, bmesh, math, random, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree
out = sys.argv[sys.argv.index('--') + 1]
random.seed(1855)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=r'C:/Users/master/Desktop/fun-games-hub/mole/assets/characters-v1692/mole-clay-v47-smile.glb')
skin = next(o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('Mole_Clay_Skin'))
mw = skin.matrix_world.copy()
bm0 = bmesh.new(); bm0.from_mesh(skin.data); bm0.transform(mw); bm0.verts.ensure_lookup_table()
tree = BVHTree.FromBMesh(bm0)
# 게임 좌표(g: y 위, z 앞) ↔ 블렌더(b: x, -z, y)
G = lambda x, y, z: Vector((x, -z, y))
CEN = G(0, 2.25, -0.10)
def hairline(p):           # 머리카락이 덮는 아래 경계(게임 y). 앞 = 이마 위(안경 위), 옆 = 귀 높이, 뒤 = 더 아래
    gx, gy, gz = p.x, p.z, -p.y
    az = abs(math.degrees(math.atan2(gx, gz + 0.10)))
    if az < 35: return 2.66
    if az < 95: t = (az - 35) / 60; return 2.66 + (2.05 - 2.66) * t
    t = (az - 95) / 85; return 2.05 + (1.90 - 2.05) * min(1, t)
def top(z):               # V1855 C 사용자: 정수리 더 풍성·높게 — 게임 y 2.45~2.80 사이 0→1
    t = max(0.0, min(1.0, (z - 2.45) / 0.35)); return t * t * (3 - 2 * t)
def surf(d):
    hit = tree.ray_cast(CEN, d)
    return (hit[0], hit[1]) if hit[0] else (None, None)
mats = {}
def mat(name, rgb):
    if name in mats: return mats[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*rgb, 1); mats[name] = m; return m
import os
if os.environ.get('HAIR') == 'black':   # V1855 C 사용자: 검은 파마 비교 — 완전 검정은 곱슬 모양이 안 보여 아주 진한 흑갈색 3단계
    BASE = mat('Perm base', (0.045, 0.035, 0.03)); SHADES = [mat('Perm light', (0.17, 0.13, 0.11)), mat('Perm mid', (0.10, 0.08, 0.07)), mat('Perm deep', (0.055, 0.045, 0.04))]
else:
    BASE = mat('Perm base', (0.90, 0.70, 0.30))  # V1855 C 사용자: 두피 보이면 안 됨 → 바탕도 금발(중간 톤)
    SHADES = [mat('Perm light', (0.99, 0.86, 0.45)), mat('Perm mid', (0.95, 0.76, 0.33)), mat('Perm deep', (0.86, 0.62, 0.25))]
# 1) 바탕: 머리 표면 중 머리카락 구역만 복사해 바깥으로 0.035 띄움(빈틈 없이)
bm = bm0.copy(); bm.verts.ensure_lookup_table()
kill = [v for v in bm.verts if v.co.z < hairline(v.co) - 0.04 or (v.co - CEN).length > 1.4 or v.co.z < 1.85]
bmesh.ops.delete(bm, geom=kill, context='VERTS')
bm.normal_update()
for v in bm.verts: c = v.co; v.co += v.normal * (0.09 + 0.12 * top(c.z) + 0.025 * math.sin(13 * c.x) * math.sin(11 * c.y) * math.sin(17 * c.z))  # 풍성하게 + 울퉁불퉁
me = bpy.data.meshes.new('Perm base'); bm.to_mesh(me); bm.free()
base = bpy.data.objects.new('Perm base', me); bpy.context.scene.collection.objects.link(base); me.materials.append(BASE)
for poly in me.polygons: poly.use_smooth = True
dm = base.modifiers.new('Decimate', 'DECIMATE'); dm.ratio = 0.25  # 바탕은 곱슬에 거의 가려짐 → 면 줄여 파일 가볍게
# 2) 곱슬 가닥: 머리 표면 위 고른 점(피보나치) + 흔들림
curls = []
N = 2400
for i in range(N):
    yy = 1 - 2 * (i + 0.5) / N; r = math.sqrt(1 - yy * yy); th = math.pi * (3 - math.sqrt(5)) * i
    d = Vector((r * math.cos(th), r * math.sin(th), yy))      # 블렌더 방향
    p, n = surf(d)
    if p is None or p.z < hairline(p) - 0.02 or p.z < 1.85: continue
    curls.append((p, n))
random.shuffle(curls); curls = curls[:480]
def helix(p, n, axis, L, R, th, m):
    axis = axis.normalized(); u = axis.cross(Vector((0.3, 0.2, 1)) if abs(axis.z) < 0.9 else Vector((1, 0, 0))).normalized(); w = axis.cross(u)
    turns = L / 0.11 + 0.8; pts = int(turns * 7) + 2; ph = random.uniform(0, 6.28)
    cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = th; cu.bevel_resolution = 0; cu.resolution_u = 1; cu.use_fill_caps = True
    sp = cu.splines.new('POLY'); sp.points.add(pts - 1)
    for k in range(pts):
        t = k / (pts - 1); a = ph + turns * 2 * math.pi * t; rr = R * (0.55 + 0.45 * math.sin(math.pi * min(1, t * 1.6)))
        q = p + n * 0.075 + axis * (L * t) + (u * math.cos(a) + w * math.sin(a)) * rr
        sp.points[k].co = (q.x, q.y, q.z, 1)
    ob = bpy.data.objects.new('Curl', cu); bpy.context.scene.collection.objects.link(ob); cu.materials.append(m); return ob
objs = []
for p, n in curls:
    gy = p.z; low = max(0.0, min(1.0, (hairline(p) + 0.45 - gy) / 0.45))   # 아래 테두리 가까울수록 1
    down = Vector((0, 0, -1)); tang = (down - n * down.dot(n)).normalized() if (down - n * down.dot(n)).length > 1e-4 else n
    axis = (n * (1 - low) * 1.0 + tang * low * 1.3 + n * 0.25).normalized()
    L = random.uniform(0.16, 0.26) + low * random.uniform(0.12, 0.22)
    R = random.uniform(0.055, 0.08); th = random.uniform(0.03, 0.04)
    tp = top(p.z); L += 0.08 * tp
    objs.append(helix(p + n * 0.12 * tp, n, axis, L, R, th, random.choice(SHADES)))
# 2-2) V1855 C 사용자: 정수리 꼭대기가 들어가 보임 → 꼭대기에 위로 솟는 곱슬을 더 심음
for k in range(90):
    a = random.uniform(0, 2 * math.pi); c = math.radians(random.uniform(0, 38))
    d = Vector((math.sin(c) * math.cos(a), math.sin(c) * math.sin(a), math.cos(c)))
    p, n = surf(d)
    if p is None: continue
    objs.append(helix(p + n * random.uniform(0.15, 0.22), n, (n + Vector((0, 0, 0.4))).normalized(), random.uniform(0.18, 0.28), random.uniform(0.06, 0.08), random.uniform(0.032, 0.04), random.choice(SHADES)))
# 3) 앞머리: 이마 위 가운데 몇 가닥이 앞으로 살짝 늘어짐(안경 위에서 멈춤)
for gx in (-0.30, -0.08, 0.14, 0.34):
    d = (G(gx, 2.70, 0.70) - CEN).normalized(); p, n = surf(d)
    if p is None: continue
    objs.append(helix(p, n, (n * 0.6 + Vector((0, 0, -1)) * 0.5).normalized(), random.uniform(0.07, 0.10), 0.05, 0.03, random.choice(SHADES)))
# 메시로 바꾸고 합치기, 두더지 원본은 지움
bpy.ops.object.select_all(action='DESELECT')
for o in objs: o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.convert(target='MESH'); bpy.ops.object.shade_smooth()  # 매끈 음영 = 점 공유(파일 가볍게)
for o in bpy.data.objects:
    if o not in objs and o != base: bpy.data.objects.remove(o, do_unlink=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=True, use_selection=True, export_texcoords=False)
print('curls', len(objs))
