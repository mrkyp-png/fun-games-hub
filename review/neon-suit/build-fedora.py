# V1870 C 사용자: 네온 두더지용 검정 중절모(일반적인 1980년대 무대 모자 — 특정 인물 재현 아님). 게임 좌표(y 위, z 앞) 기준.
# 실행: blender -b -P build-fedora.py -- <출력.glb>
import bpy, bmesh, math, sys
out = sys.argv[sys.argv.index('--') + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(name, rgb, rough=.6):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough; return m
M = [mat('Fedora felt', (0.008, 0.008, 0.012)), mat('Fedora band', (0.92, 0.92, 0.90), .4), mat('Fedora felt dark', (0.008, 0.008, 0.012))]
CX, CZ, BASE = 0.0, -0.08, 2.50
RX, RZ = 0.84, 0.80
BRX, BRZ = 1.32, 1.22
TILT = math.radians(3)            # 앞으로 아주 살짝(선글라스를 가리지 않게)
SEG = 72
def g2b(x, y, z):
    py, pz = y - BASE, z - CZ
    y2 = BASE + py * math.cos(TILT) - pz * math.sin(TILT); z2 = CZ + py * math.sin(TILT) + pz * math.cos(TILT)
    return (x, -z2, y2)
bm = bmesh.new()
def ring(sx, sz, yf, droop=None):
    r = []
    for i in range(SEG):
        a = 2 * math.pi * i / SEG; s, c = math.sin(a), math.cos(a)
        y = yf(s, c) if callable(yf) else yf
        r.append(bm.verts.new(g2b(CX + sx * s, y, CZ + sz * c)))
    return r
def band(r0, r1, m):
    for i in range(SEG):
        f = bm.faces.new((r0[i], r0[(i + 1) % SEG], r1[(i + 1) % SEG], r1[i])); f.material_index = m; f.smooth = True
# 크라운: 위로 갈수록 살짝 좁아지고, 꼭대기는 앞뒤로 길게 파인 홈(중절모 특유)
H = 0.62; crown = []
for k in range(15):
    t = k / 14; s = 1 - 0.14 * t
    crown.append(ring(RX * s, RZ * s, BASE + H * t))
# 꼭대기 홈: 가운데가 0.12 내려간 덮개(앞뒤 방향 골), 좌우 꼬집음
for k in range(1, 7):
    t = k / 6; s = 0.86 * (1 - t) ** 0.9
    crown.append(ring(RX * max(s, .02), RZ * max(s, .02) * (1 - .25 * t), lambda sn, cs, t=t: BASE + H + .04 * math.sin(t * math.pi) - .14 * t * (1 - .5 * cs * cs) + .03 * abs(sn) * t))
for k in range(len(crown) - 1):
    band(crown[k], crown[k + 1], 1 if 1 <= k <= 3 else 0)
# 챙: 옆은 위로 말리고 앞·뒤는 아래로 살짝(스냅 브림)
N = 8; top = [crown[0]]; bot = []
def brimY(t, off):
    return lambda s, c: BASE + off + (0.16 * s * s - 0.06 * max(0, c) - 0.03 * max(0, -c)) * t ** 1.6
for k in range(1, N + 1):
    t = k / N; top.append(ring(RX + (BRX - RX) * t, RZ + (BRZ - RZ) * t, brimY(t, 0)))
for k in range(N + 1):
    t = k / N; bot.append(ring(RX + (BRX - RX) * t, RZ + (BRZ - RZ) * t, brimY(t, -0.035)))
for k in range(N):
    band(top[k + 1], top[k], 0); band(bot[k], bot[k + 1], 2)
band(bot[N], top[N], 0); band(top[0], bot[0], 2)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
me = bpy.data.meshes.new('Fedora'); bm.to_mesh(me); bm.free()
for m in M: me.materials.append(m)
ob = bpy.data.objects.new('Fedora', me); bpy.context.scene.collection.objects.link(ob)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=True, export_texcoords=False)
