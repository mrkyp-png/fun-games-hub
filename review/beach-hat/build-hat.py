# V1854 C 사용자: 비치 4번(세이프찬스) 두더지 고글 → 밀짚모자. 좌표는 게임(glTF) 기준 y=위, z=앞으로 계산 후 블렌더 좌표로 바꿔 만듦.
# 실행: blender -b -P build-hat.py -- <출력.glb>
import bpy, bmesh, math, sys
out = sys.argv[sys.argv.index('--') + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(name, rgb):
    m = bpy.data.materials.new(name); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*rgb, 1); return m
M = [mat('Straw light', (0.93, 0.78, 0.45)), mat('Straw dark', (0.80, 0.62, 0.30)), mat('Hat band red', (0.85, 0.10, 0.10))]
CX, CZ, BASE = 0.0, -0.10, 2.40          # 모자 안쪽 가운데(머리 꼭대기 위)
RX, RZ = 0.86, 0.80                       # 정수리 아래 머리 둘레보다 약간 크게
BRX, BRZ = 1.25, 1.15                     # 챙(칸 안에 들어오게 — 1.5 는 화면 끝에서 잘림)
TILT = math.radians(-8)                   # 뒤로 살짝 젖힘(얼굴이 보이게)
SEG = 64
def g2b(x, y, z):                         # 기울이기 → 블렌더 좌표(x, -z, y)
    py, pz = y - BASE, z - CZ
    y2 = BASE + py * math.cos(TILT) - pz * math.sin(TILT); z2 = CZ + py * math.sin(TILT) + pz * math.cos(TILT)
    return (x, -z2, y2)
bm = bmesh.new(); rings = []
def ring(sx, sz, y, droop=0.0):
    r = []
    for i in range(SEG):
        a = 2 * math.pi * i / SEG
        r.append(bm.verts.new(g2b(CX + sx * math.sin(a), y - droop, CZ + sz * math.cos(a))))
    return r
def band(r0, r1, m):
    for i in range(SEG):
        f = bm.faces.new((r0[i], r0[(i + 1) % SEG], r1[(i + 1) % SEG], r1[i])); f.material_index = m; f.smooth = True
# 머리 부분(크라운): 아래 → 위, 위쪽 둥글게
prof = []
H = 0.50
for k in range(13):
    t = k / 12; s = 1 - 0.10 * t; prof.append((s, BASE + H * t))
for k in range(1, 7):
    t = k / 6; s = 0.90 * math.cos(t * math.pi / 2) ** 0.8; prof.append((max(s, 0.0), BASE + H + 0.16 * math.sin(t * math.pi / 2)))
crown = [ring(RX * s, RZ * s, y) for s, y in prof]
for k in range(len(crown) - 1):
    m = 2 if 1 <= k <= 3 else (k % 2)   # 아래쪽 빨간 띠, 나머지 짚 줄무늬
    band(crown[k], crown[k + 1], m)
# 챙: 크라운 밑에서 바깥으로, 끝은 살짝 처짐. 위면 + 아래면 + 끝 두께
N = 10; top = [crown[0]]; bot = []
for k in range(1, N + 1):
    t = k / N; top.append(ring(RX + (BRX - RX) * t, RZ + (BRZ - RZ) * t, BASE, 0.10 * t * t))
for k in range(N + 1):
    t = k / N; bot.append(ring(RX + (BRX - RX) * t, RZ + (BRZ - RZ) * t, BASE - 0.04, 0.10 * t * t))
for k in range(N):
    band(top[k + 1], top[k], k % 2)        # 위면(바깥쪽이 위를 봄)
    band(bot[k], bot[k + 1], (k + 1) % 2)  # 아랫면
band(bot[N], top[N], 0)                   # 챙 끝 두께
band(top[0], bot[0], 1)                   # 안쪽 이음
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
me = bpy.data.meshes.new('Straw hat'); bm.to_mesh(me); bm.free()
for m in M: me.materials.append(m)
ob = bpy.data.objects.new('Straw hat', me); bpy.context.scene.collection.objects.link(ob)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=True)
