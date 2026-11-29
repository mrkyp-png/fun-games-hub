"""Build the arcade repair costume on the approved Home mole.

Run from the repository root:
blender -b --python-exit-code 1 -P review/arcade-repair-costume/build.py
"""
from math import atan2, cos, hypot, pi, sin, sqrt
from pathlib import Path

import bpy
import os
from mathutils import Vector
from mathutils.bvhtree import BVHTree


ROOT = Path.cwd()
OUT = Path(r"C:\Users\master\AppData\Local\Temp\claude\b8c8e8f5fc6ed87e\06c44504-2184-4cda-8627-818fa7fd9c52\scratchpad\base-out")
BASE = ROOT / "mole/assets/characters-v1692/mole-clay-v47-smile.glb"

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(BASE))
scene = bpy.context.scene
rig = next(obj for obj in scene.objects if obj.type == "ARMATURE")
base_mesh = bpy.data.objects["Mole_Clay_Skin"]
wardrobe = bpy.data.collections.new("Arcade Repair Costume")
scene.collection.children.link(wardrobe)


def material(name, hex_code, roughness=.53, metallic=0):
    channels = [int(hex_code[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    rgba = tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4
                 for v in channels) + (1,)
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = rgba
    mat.use_nodes = True
    shader = mat.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = rgba
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metallic
    return mat


orange = material("Base · black glossy", "16161D", .28)  # 사용자: 네온과 어울리게 검정 광택(추천 1) — 이전 청남색 2E4A7D
binding = material("Base · neon cyan piping", "2FD8FF", .35)  # 형광 하늘색 테두리
piping_pink = material("Base · neon pink piping", "FF4FB8", .35)  # 형광 분홍 테두리(카라)
navy = material("Repair · petrol blue canvas", "274A55")
webbing = material("Repair · lagoon webbing", "346C74")
cream = material("Repair · name patch", "FCE3AC")
frame = material("Repair · warm enamel goggle rim", "F3A244", .34, .18)
rubber = material("Repair · goggle padding", "283846")
lens = material("Repair · smoke teal lens", "468D98", .23, .22)
metal = material("Repair · satin tool steel", "9CB6B7", .36, .36)


def bind(obj, joint, mat):
    for collection in list(obj.users_collection):
        collection.objects.unlink(obj)
    wardrobe.objects.link(obj)
    obj.data.materials.append(mat)
    group = obj.vertex_groups.new(name=joint)
    group.add([vertex.index for vertex in obj.data.vertices], 1, "REPLACE")
    mod = obj.modifiers.new("Follow " + joint, "ARMATURE")
    mod.object = rig
    obj.parent = rig
    obj.matrix_parent_inverse = rig.matrix_world.inverted()
    for polygon in obj.data.polygons:
        polygon.use_smooth = True
    return obj


def mesh(name, vertices, faces, joint, mat):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    return bind(obj, joint, mat)


def activate(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def rounded_box(name, center, dimensions, mat, joint="Body", bevel=.025, yaw=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center, rotation=(0, 0, yaw))
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = dimensions
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    edge = obj.modifiers.new("Rounded edges", "BEVEL")
    edge.width = bevel
    edge.segments = 3
    bpy.ops.object.modifier_apply(modifier=edge.name)
    normals = obj.modifiers.new("Flat panels", "WEIGHTED_NORMAL")
    bpy.ops.object.modifier_apply(modifier=normals.name)
    return bind(obj, joint, mat)


def tube(name, points, radius, mat, joint="Body", loop=False):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = radius
    curve.bevel_resolution = 3
    curve.use_fill_caps = True
    spline = curve.splines.new("POLY")
    spline.points.add(len(points) - 1)
    for control, point in zip(spline.points, points):
        control.co = (*point, 1)
    spline.use_cyclic_u = loop
    obj = bpy.data.objects.new(name, curve)
    scene.collection.objects.link(obj)
    activate(obj)
    bpy.ops.object.convert(target="MESH")
    return bind(obj, joint, mat)


def shell(material_name):
    vertices = [base_mesh.matrix_world @ vertex.co for vertex in base_mesh.data.vertices]
    faces = [tuple(polygon.vertices) for polygon in base_mesh.data.polygons
             if base_mesh.data.materials[polygon.material_index].name == material_name]
    return BVHTree.FromPolygons(vertices, faces, all_triangles=True)


def radius_at(surface, angle, z, clearance, center_y=.04):
    axis = Vector((sin(angle), -cos(angle), 0))
    origin = Vector((0, center_y, z))
    point, _, _, _ = surface.ray_cast(origin, axis, 1.45)
    if point is None:
        raise RuntimeError(f"No base surface at depth {z:.2f}, angle {angle:.2f}")
    return tuple(point + clearance * axis)


body = shell("Clay warm caramel")
_claw = base_mesh.data.materials.find("Ivory teeth and claws")
_cz = [(base_mesh.matrix_world @ base_mesh.data.vertices[i].co).z for p in base_mesh.data.polygons if p.material_index == _claw for i in p.vertices]
CLAW_TOP = max(z for z in _cz if z < min(_cz) + .15)  # 가장 아래 발톱(손톱 제외)
print("CLAW_TOP", round(CLAW_TOP, 3))
head = shell("Head smooth tone")
hole_center, hole_radius = 1.59, .52
hole_start, hole_end = 1.07, 2.11
vest_drop = .032
vest_shift = .093  # V1841 C 사용자: 조끼 모양 그대로 휴대폰 화면 기준 0.1cm 아래로 옮기기만(광장 두더지 키 약 180px = 3.0, 0.1cm ≈ 5.6px)
hole_angles = [hole_center + hole_radius * cos(pi * i / 52) for i in range(53)]
angles = sorted({round(angle, 10) for angle in
                 ([.22 + (2 * pi - .44) * i / 88 for i in range(89)] +
                  hole_angles + [2 * pi - angle for angle in hole_angles])})


legs_and_body = BVHTree.FromPolygons([base_mesh.matrix_world @ v.co for v in base_mesh.data.vertices], [tuple(p.vertices) for p in base_mesh.data.polygons if base_mesh.data.materials[p.material_index].name in ("Clay warm caramel", "Feet cocoa")], all_triangles=True)
SKIRT_TOP, FLARE = 1.10, .16  # 기본 두더지: 이 높이 아래로 치마처럼(마름모·A자) 넓어짐


def skirt_point(angle, z):
    # 허벅지처럼 몸 겉면보다 튀어나온 곳까지 감싸게 가장 바깥 면 기준(꼬리처럼 멀리 튀어나온 것은 제외)
    axis = Vector((sin(angle), -cos(angle), 0))
    origin = Vector((0, .04, z))
    first = far = None
    start = origin
    for _ in range(8):
        point, _, _, _ = legs_and_body.ray_cast(start, axis, 1.6)
        if point is None:
            break
        distance = (point - origin).length
        if first is None:
            first = distance
        if distance > 1.0 or (z > .8 and first is not None and far is not None):  # 몸·허벅지 바깥 면은 약 0.93, 꼬리만 1.04 넘게 / 허벅지보다 위(팔 옆)는 첫 몸 면만 — 팔 살을 몸으로 잡지 않게
            break
        far = distance
        start = point + axis * .002
    if far is None:
        raise RuntimeError(f"No base surface at depth {z:.2f}, angle {angle:.2f}")
    hem_z = CLAW_TOP + .04 + vest_shift
    t = max(0, min(1, (SKIRT_TOP - z) / (SKIRT_TOP - hem_z)))
    return tuple(origin + axis * (far + .055 + FLARE * t))


def neckline_height(angle):
    # The back and shoulder line is a single curve, with a lower front opening.
    front_blend = min(1, max(0, (angle - .22) / .70))
    height = 1.65 + .165 * sin(angle) ** 4
    return 1.30 + (height - 1.30) * front_blend ** 2 * (3 - 2 * front_blend)


def neckline_point(angle, height, clearance):
    radii = []
    for offset in (-.09, -.045, 0, .045, .09):
        x, y, _ = radius_at(body, angle + offset, height, clearance)
        radii.append(hypot(x, y - .04))
    radius = sum(weight * value for weight, value in zip((1, 4, 6, 4, 1), radii)) / 16
    return (radius * sin(angle), .04 - radius * cos(angle), height)

vest_points = []
lower_sections = []
upper_sections = []
for angle in angles:
    folded_angle = round(min(angle, 2 * pi - angle), 10)
    hem = CLAW_TOP + .04 + vest_shift + .045 * (1 + cos(angle)) / 2  # 기본 두더지: 조끼 밑단을 발톱 바로 위까지
    side_offset = (folded_angle - hole_center) / hole_radius
    inside_armhole = hole_start < folded_angle < hole_end
    opening_radius = .343 * sqrt(max(0, 1 - side_offset ** 2)) if inside_armhole else 0
    neckline = neckline_height(folded_angle) - vest_drop
    opening_center = min(1.37 - vest_drop, neckline - .075)
    lower_edge = opening_center - opening_radius
    shoulder_lift = (.060 * sin(pi * (folded_angle - hole_start) / (hole_end - hole_start)) ** 2
                     if inside_armhole else 0)
    upper_edge = opening_center + opening_radius + shoulder_lift
    lower = []
    for row in range(15):
        lower.append(len(vest_points))
        z = hem + (lower_edge - hem) * row / 14
        vest_points.append(skirt_point(angle, z))
    upper = []
    for row in range(5):
        if row == 0 and not inside_armhole:
            # Weld the upper and lower panels together at the ends of each armhole.
            upper.append(lower[-1])
        else:
            upper.append(len(vest_points))
            z = upper_edge + (neckline - upper_edge) * row / 4
            clearance = .055 - (.007 + .022 * sin(angle) ** 4) * (row / 4) ** 2
            point = neckline_point(angle, z, clearance) if row == 4 else radius_at(body, angle, z, clearance)
            vest_points.append(point)
    lower_sections.append(lower)
    upper_sections.append(upper)
vest_points = [(x, y, z - vest_shift) for x, y, z in vest_points]

vest_faces = []
for sections in (lower_sections, upper_sections):
    for first, second in zip(sections, sections[1:]):
        for row in range(len(first) - 1):
            vest_faces.append((first[row], second[row], second[row + 1], first[row + 1]))
vest = mesh("Short open work vest", vest_points, vest_faces, "Body", orange)
activate(vest)
thickness = vest.modifiers.new("Canvas thickness", "SOLIDIFY")
thickness.thickness = .022
bpy.ops.object.modifier_move_up(modifier=thickness.name)
bpy.ops.object.modifier_apply(modifier=thickness.name)
tube("Bound hem", [vest_points[section[0]] for section in lower_sections], .021, binding)
tube("Bound neckline", [vest_points[section[-1]] for section in upper_sections], .020, binding)
for side, index, near_side in (("L", 0, True), ("R", -1, False)):
    opening_rows = [i for i, angle in enumerate(angles) if (angle < pi) == near_side
                    and hole_start <= round(min(angle, 2 * pi - angle), 10) <= hole_end]
    edge = [lower_sections[i][-1] for i in opening_rows]
    edge.extend(upper_sections[i][0] for i in reversed(opening_rows[1:-1]))
    tube("Bound armhole " + side, [vest_points[j] for j in edge], .016, binding, loop=True)
    opening_edge = lower_sections[index] + upper_sections[index][1:]
    tube("Bound front opening " + side, [vest_points[j] for j in opening_edge], .022, binding)


# 기본 두더지: 세운 카라 — 목둘레선을 따라(앞쪽 곡선으로 파인 곳까지) 위로 세운 깃, 앞 끝으로 갈수록 살짝 낮아짐
neck = [Vector(vest_points[section[-1]]) for section in upper_sections]
collar_points, collar_faces = [], []
for k, p in enumerate(neck):
    out_dir = Vector((p.x, p.y - .04, 0)).normalized()
    end = min(k, len(neck) - 1 - k) / 6
    h = .14 * (.55 + .45 * min(1, end))
    collar_points += [tuple(p), tuple(p + Vector((0, 0, h)) + out_dir * .035)]
for k in range(len(neck) - 1):
    collar_faces.append((2 * k, 2 * k + 2, 2 * k + 3, 2 * k + 1))
collar = mesh("Stand collar", collar_points, collar_faces, "Body", orange)
activate(collar)
thick = collar.modifiers.new("Collar thickness", "SOLIDIFY")
thick.thickness = .022
bpy.ops.object.modifier_apply(modifier=thick.name)
tube("Stand collar edge", [collar_points[2 * k + 1] for k in range(len(neck))], .016, piping_pink)
for k in (0, len(neck) - 1):  # 카라 앞 끝단 마감(사용자 지시 — 중간 수정에서 빠졌던 것 복구)
    tube("Stand collar end " + str(k), [collar_points[2 * k], collar_points[2 * k + 1]], .016, piping_pink)


# 기본 두더지 액세서리 — 금(목걸이·음표·반지), 테 없는 반투명 선글라스(콧등에 걸침)
import os
gold = material("Base · gold", "F2BE4A", .28, .85)
star_rim_mat = material("Base · star rim yellow", "FFE14A", .3)
round_rim_mat = material("Base · round rim black", "141418", .3)
GLASS = os.environ.get("GLASS", "both")  # 사용자: 별(노랑, 1.2배)·큰 동그라미(초록) 두 가지 — both = 둘 다 만들어 게임에서 무작위로 씀


def tinted(name, hex_code):
    m = material(name, hex_code, .1, .1)
    m.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = .72  # 투명도 지금 그대로(사용자)
    m.diffuse_color = (*m.diffuse_color[:3], .72)
    if hasattr(m, "surface_render_method"): m.surface_render_method = "BLENDED"
    return m


for kind in (("star", "round2") if GLASS == "both" else (GLASS,)):
    shade = tinted("Base · star lens", os.environ.get("STAR_COLOR", "FF3DB8")) if kind == "star" else tinted("Base · round lens green", "3DDC84")  # 사용자: 별 = 추천대로 형광 분홍
    tag = "star" if kind == "star" else "round"
    R_out = .32 if kind == "star" else .28  # 사용자: 위쪽이 머리카락과 겹침 → 조금 줄임(별 .36→.32, 동그라미 .32→.28), 아래 끝은 그대로
    low = R_out * .81 if kind == "star" else R_out  # 렌즈 맨 아래까지 거리(별은 아래 두 꼭짓점)
    for side, sx in (("L", -1), ("R", 1)):
        # 코와 겹치지 않게 아래 끝 1.945 고정, 위로 키움 / 사용자: 별은 좌우 간격 조금 좁게(.36 → .33)
        center, normal = Vector(((.33 if kind == "star" else .36) * sx, -.80, 1.945 + low)), Vector((.32 * sx, -.94, -.10)).normalized()
        name = f"Sunglass {tag} lens {side}"
        if kind == "star":
            turn_s = sx * pi * 23 / 180  # 왼쪽 시계 반대·오른쪽 시계 방향 23도 → 안쪽 홈이 코 쪽
            pts2 = [((R_out if k % 2 == 0 else R_out * .45) * sin(pi * k / 5 + turn_s), (R_out if k % 2 == 0 else R_out * .45) * cos(pi * k / 5 + turn_s)) for k in range(10)]
            verts = [(x, -.015, z) for x, z in pts2] + [(x, .015, z) for x, z in pts2] + [(0, -.015, 0), (0, .015, 0)]
            faces = [(20, k, (k + 1) % 10) for k in range(10)] + [(21, 10 + (k + 1) % 10, 10 + k) for k in range(10)] + [(k, 10 + k, 10 + (k + 1) % 10, (k + 1) % 10) for k in range(10)]
            data = bpy.data.meshes.new(name)
            data.from_pydata(verts, [], faces)
            data.update()
            obj = bpy.data.objects.new(name, data)
            scene.collection.objects.link(obj)
            obj.rotation_euler = normal.to_track_quat("-Y", "Z").to_euler()
            obj.location = center
            activate(obj)
            bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
            # V1851 C 사용자: 별 테두리 = 밝은 노랑(비치에서만 씀 — 'Sunglass star rim' 은 내보낼 때 별도 부품 starRim)
            rim_pts = [tuple(obj.data.vertices[q].co) for q in range(10)]
            tube(f"Sunglass star rim {side}", rim_pts + [rim_pts[0]], .016, star_rim_mat, "Head")
        else:
            bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, location=center)
            obj = bpy.context.object
            obj.name = name
            obj.rotation_euler = normal.to_track_quat("-Y", "Z").to_euler()
            obj.scale = (R_out, .03, R_out)
            bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
            # V1851 C 사용자: 동그라미 테두리 = 검정(비치에서만 씀 — roundRim 부품)
            q_ = normal.to_track_quat("-Y", "Z")
            ring_pts = [tuple(center + q_ @ Vector((R_out * cos(2 * pi * k / 40), 0, R_out * sin(2 * pi * k / 40)))) for k in range(41)]
            tube(f"Sunglass round rim {side}", ring_pts, .018, round_rim_mat, "Head")
        bind(obj, "Head", shade)
    # 연결테: 두 렌즈 안쪽(코 쪽) 끝을 이음 — 별은 안쪽 홈, 동그라미는 안쪽 가장자리
    ends = []
    for side in ("L", "R"):
        lens_obj = bpy.data.objects[f"Sunglass {tag} lens {side}"]
        vs = [lens_obj.matrix_world @ v.co for v in lens_obj.data.vertices]
        ends.append(min(vs, key=lambda p: abs(p.x) + (abs(p.z - 2.2) * .3 if kind != "star" else 0)))
    a_, b_ = ends
    mid_z, mid_y = max(a_.z, b_.z) + .02, min(a_.y, b_.y) - .03
    tube(f"Sunglass {tag} bridge", [tuple(a_), (a_.x * .4, mid_y, mid_z), (b_.x * .4, mid_y, mid_z), tuple(b_)], .016, gold, "Head")

# 굵은 금목걸이: 목 둘레(뒤는 높게, 앞은 가슴으로 V자) — 몸통 겉면에서 조금 띄움
chain = []
for i in range(73):
    a = 2 * pi * i / 72
    front = (1 + cos(a)) / 2
    h = 1.62 - .26 * front ** 2
    open_front = max(0, min(1, (.3 - min(a, 2 * pi - a)) / .15))  # 사용자: 목걸이는 옷 앞으로 나오면 안 됨 → 가슴 가운데만 띄우고 양옆은 조끼 안쪽 면(.055)보다 안으로  # 앞 가슴(조끼가 열린 곳)만 띄우고, 나머지는 몸에 붙여 옷 뒤로
    cl = .005 + .045 * open_front
    try:
        chain.append(radius_at(body, a, h, cl))
    except RuntimeError:
        chain.append(radius_at(head, a, h, cl))
# 사용자: 옷에 비치고 팔 옆에도 보임 → 앞 가슴(조끼가 열린 곳) 구간만 남기고 옆·뒤는 없앰. 끝은 조끼 앞판 안쪽으로 들어감
front_chain = [p for i, p in enumerate(chain) if min(2 * pi * i / 72, 2 * pi - 2 * pi * i / 72) < .62]
front_chain.sort(key=lambda p: p[0])
tube("Gold necklace", front_chain, .042, gold)
low = min(chain, key=lambda p: p[2] - .001 * abs(p[0]))
px, py, pz = low[0], low[1] - .03, low[2] + .01  # 음표를 목걸이에 붙게 위로
tube("Note bail", [(px, py, pz + .05), (px, py - .01, pz), (px, py, pz - .03)], .016, gold)
# 음표(♪): 기울어진 둥근 머리 + 기둥 + 꼬리 깃발, 앞을 봄(-y)
bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, location=(px - .03, py - .01, pz - .24), rotation=(0, -.45, 0))
obj = bpy.context.object
obj.name = "Gold note head"
obj.scale = (.085, .04, .06)
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
bind(obj, "Body", gold)
tube("Gold note stem", [(px + .045, py - .01, pz - .23), (px + .045, py - .01, pz - .04)], .016, gold)
tube("Gold note flag", [(px + .045, py - .01, pz - .04), (px + .1, py - .01, pz - .08), (px + .12, py - .01, pz - .14), (px + .095, py - .01, pz - .19)], .016, gold)

# 금팔찌·금반지: 실제 살 굵기를 재서 맞춤
_pink = base_mesh.data.materials.find("Smooth peach paws")
_skin_mats = {base_mesh.data.materials.find(n) for n in ("Smooth peach paws", "Clay warm caramel")}
_pink_v, _skin_v, _claw_v = set(), set(), set()
_claw = base_mesh.data.materials.find("Ivory teeth and claws")
for _p in base_mesh.data.polygons:
    if _p.material_index == _pink: _pink_v.update(_p.vertices)
    if _p.material_index in _skin_mats: _skin_v.update(_p.vertices)
    if _p.material_index == _claw: _claw_v.update(_p.vertices)
_world = {i: base_mesh.matrix_world @ base_mesh.data.vertices[i].co for i in _skin_v}


def slice_fit(points, d, at):
    # points 를 d 방향으로 늘어놓고 at(0~1) 위치 단면의 중심·반지름(가장 바깥)
    al = [p.dot(d) for p in points]
    lo, hi = min(al), max(al)
    s = lo + (hi - lo) * at
    cut = [p for p, a in zip(points, al) if abs(a - s) < .025]
    c = sum(cut, Vector()) / len(cut)
    c = c - d * (c.dot(d) - s)
    r = max(((p - c) - d * (p - c).dot(d)).length for p in cut)
    return c, r


# 금팔찌: 화면 오른쪽 손목(팔과 분홍 손이 만나는 곳)에 꼭 맞게, 손등 쪽으로 기울여 걸침
fa = rig.data.bones["Forearm.R"]
wrist_h, wrist_t = rig.matrix_world @ fa.head_local, rig.matrix_world @ fa.tail_local
axis = (wrist_t - wrist_h).normalized()
_arm = {base_mesh.vertex_groups[n].index for n in ("Forearm.R", "Hand.R")}
near = [_world[v.index] for v in base_mesh.data.vertices if v.index in _world and any(g.group in _arm and g.weight > .5 for g in v.groups) and abs((_world[v.index] - wrist_t).dot(axis)) < .03 and ((_world[v.index] - wrist_t) - axis * (_world[v.index] - wrist_t).dot(axis)).length < .3]
center = sum(near, Vector()) / len(near)
radius = max(((p - center) - axis * (p - center).dot(axis)).length for p in near)
# 사용자: 납작한 팔찌, 손목 모양에 꼭 맞게 — 손목 단면을 각도별로 재서 살짝 띄운 띠
_arm_faces = [tuple(p.vertices) for p in base_mesh.data.polygons if all(v in _world for v in p.vertices) and any(any(g.group in _arm and g.weight > .3 for g in base_mesh.data.vertices[v].groups) for v in p.vertices)]
_arm_tree = BVHTree.FromPolygons([base_mesh.matrix_world @ v.co for v in base_mesh.data.vertices], [tuple(p.vertices) for p in base_mesh.data.polygons if p.material_index in _skin_mats], all_triangles=True)
# 사용자: 납작한 팔찌가 손목에 파묻힘 → 손목 단면의 가장 바깥 살보다 확실히 밖에 둥근 띠(원형)로
_u = axis.orthogonal().normalized()
_v = axis.cross(_u).normalized()
# 사용자: 팔찌는 손목에 차는 것 — 손목(팔과 분홍 손이 만나는 곳) 단면 모양을 각도별로 재서 바깥을 바짝 감쌈(기울기 없음)
_bodyg = base_mesh.vertex_groups["Body"].index
_slice = [p for v in base_mesh.data.vertices if v.index in _world for p in (_world[v.index],) if abs((p - wrist_t).dot(axis)) < .05 and not any(g.group == _bodyg and g.weight > .3 for g in v.groups) and ((p - wrist_t) - axis * (p - wrist_t).dot(axis)).length < .45]
center = sum(_slice, Vector()) / len(_slice)
center = center - axis * (center - wrist_t).dot(axis)
N_B = 64
_rad = [0.0] * N_B
for p in _slice:
    q = (p - center) - axis * (p - center).dot(axis)
    a = atan2(q.dot(_v), q.dot(_u)) % (2 * pi)
    for dk in (-1, 0, 1):
        k = (int(a / (2 * pi) * N_B) + dk) % N_B
        _rad[k] = max(_rad[k], q.length)
_rad = [max(r, max(_rad) * .5) for r in _rad]
_rad = [(_rad[k - 1] + 2 * _rad[k] + _rad[(k + 1) % N_B]) / 4 + .02 for k in range(N_B)]  # 살 바깥으로 조금 띄움
print("BRACELET_R", round(min(_rad), 3), round(max(_rad), 3), len(_slice))
band, band_faces = [], []
for k in range(N_B):
    a = 2 * pi * k / N_B
    out = (_u * cos(a) + _v * sin(a))
    for h in (-.04, .04):
        band.append(tuple(center + axis * h + out * _rad[k]))
for k in range(N_B):
    a0, a1 = 2 * k, 2 * ((k + 1) % N_B)
    band_faces.append((a0, a1, a1 + 1, a0 + 1))
obj = mesh("Gold bracelet", band, band_faces, "Forearm.R", gold)
activate(obj)
_th = obj.modifiers.new("Bracelet thickness", "SOLIDIFY")
_th.thickness = .025
_th.offset = 1
bpy.ops.object.modifier_apply(modifier=_th.name)
_bev = obj.modifiers.new("Bracelet round edge", "BEVEL")
_bev.width = .008
_bev.segments = 2
bpy.ops.object.modifier_apply(modifier=_bev.name)
print("BRACELET", round(radius, 3), len(near))

# 금반지: 양손 손가락 3개(엄지 제외)에 2개씩 — 발톱 위 손가락 단면에 맞춤
for side in ("L", "R"):
    for f in ("Finger1", "Finger2", "Finger3"):
        name = f"{f}.{side}"
        gi = base_mesh.vertex_groups[name].index
        claw = [base_mesh.matrix_world @ v.co for v in base_mesh.data.vertices if v.index in _claw_v and any(g.group == gi and g.weight > .5 for g in v.groups)]
        claw_c = sum(claw, Vector()) / len(claw)
        own = [base_mesh.matrix_world @ v.co for v in base_mesh.data.vertices if v.index in _pink_v and any(g.group == gi and g.weight > .8 for g in v.groups)]
        near_claw = [p for p in own if (p - claw_c).length < .28]
        mid = sum(near_claw, Vector()) / len(near_claw)
        d = (claw_c - mid).normalized()  # 손가락 실제 방향(살 → 발톱)
        for n_ring, back in enumerate((.13, .165)):  # 사용자: 위쪽 반지가 살에 묻힘 → 아래로(.2 → .165)
            c0 = claw_c - d * back
            pts = [p for p in own if abs((p - c0).dot(d)) < .025]
            c = sum(pts, Vector()) / len(pts)
            c = c - d * (c - c0).dot(d)
            lat = sorted(((p - c) - d * (p - c).dot(d)).length for p in pts)
            r = lat[int(len(lat) * .85)]
            bpy.ops.mesh.primitive_torus_add(major_radius=r - .012, minor_radius=.018, major_segments=32, minor_segments=10, location=c, rotation=d.to_track_quat("Z", "Y").to_euler())
            obj = bpy.context.object
            obj.name = f"Gold ring {name} {n_ring}"
            bind(obj, name, gold)
            print("RING", name, n_ring, round(r, 3), len(pts))


# 기본 두더지: 화면 왼쪽 앞판에 세로 단추 3개, 오른쪽 앞판 같은 높이에 가로 선 단추 구멍
button_mat = material("Base · neon pink button", "FF4FB8", .3)
hole_mat = material("Base · neon cyan buttonhole", "2FD8FF", .4)
for k, z_after in enumerate((1.00, .76, .52)):
    for angle, kind in ((2 * pi - .34, "button"), (.34, "hole")):
        x, y, z = skirt_point(angle, z_after + vest_shift)
        out_dir = Vector((sin(angle), -cos(angle), 0))
        center = Vector((x, y, z - vest_shift)) + out_dir * .03
        if kind == "button":
            bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, location=center, rotation=(0, 0, angle))
            obj = bpy.context.object
            obj.name = f"Vest button {k}"
            obj.scale = (.058, .022, .058)
            bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
            bind(obj, "Body", button_mat)
        else:
            rounded_box(f"Buttonhole {k}", tuple(center), (.10, .014, .02), hole_mat, bevel=.006, yaw=angle)


# Position the chest details from the actual vest surface.
# V1841 C 사용자: 이름표·주머니·공구 원상복구 — 조끼와 같이 vest_shift 만큼 내려 조끼 위 같은 자리
patch_x, patch_y, patch_z = radius_at(body, -.59, 1.26 - vest_drop, .076)
patch_z -= vest_shift
rounded_box("Canvas name badge", (patch_x, patch_y, patch_z), (.28, .035, .125),
            cream, bevel=.018, yaw=-.55)
for i, length in enumerate((.13, .092)):
    rounded_box("Name badge stitch " + str(i), (patch_x, patch_y - .021, patch_z + .023 - .044 * i),
                (length, .013, .016), navy, bevel=.006, yaw=-.55)

pouch_x, pouch_y, pouch_z = radius_at(body, .63, .99 - vest_drop, .100)
pouch_z -= vest_shift
pouch_yaw = .50
rounded_box("Canvas tool pouch", (pouch_x, pouch_y, pouch_z), (.355, .16, .32), navy, bevel=.052, yaw=pouch_yaw)
rounded_box("Tool pouch top binding", (pouch_x + .009, pouch_y - .020, pouch_z + .105),
            (.36, .16, .065), webbing, bevel=.027, yaw=pouch_yaw)
rounded_box("Tool pouch seam", (pouch_x + .024, pouch_y - .079, pouch_z - .088),
            (.21, .030, .025), webbing, bevel=.010, yaw=pouch_yaw)


def pouch_points(points):
    # Fit tool shafts in the rotated pouch opening in the pouch's own coordinates.
    return [(pouch_x + x * cos(pouch_yaw) - y * sin(pouch_yaw),
             pouch_y + x * sin(pouch_yaw) + y * cos(pouch_yaw), pouch_z + z)
            for x, y, z in points]


tube("Screwdriver shaft", pouch_points([(-.043, -.021, .035), (-.080, -.021, .220)]), .017, metal)
tube("Screwdriver grip", pouch_points([(-.077, -.021, .209), (-.112, -.021, .345)]), .035, frame)
tube("Small wrench", pouch_points([(.060, -.009, .025), (.091, -.009, .272)]), .026, metal)
tube("Wrench jaws", pouch_points([(.063, -.009, .324), (.061, -.009, .279),
                                 (.092, -.009, .256), (.129, -.009, .271),
                                 (.150, -.009, .311)]), .019, metal)


def goggle_ring(name, center, normal, width, height, radius, mat):
    across = Vector((1, 0, 0))
    across = (across - normal * across.dot(normal)).normalized()
    up = normal.cross(across).normalized()
    vertices = []
    faces = []
    for i in range(48):
        angle = 2 * pi * i / 48
        offset = across * (width * cos(angle)) + up * (height * sin(angle))
        outward = (across * (cos(angle) / width) + up * (sin(angle) / height)).normalized()
        for j in range(10):
            phase = 2 * pi * j / 10
            vertices.append(center + offset + radius * (outward * cos(phase) + normal * sin(phase)))
        for j in range(10):
            faces.append((10 * i + j, 10 * ((i + 1) % 48) + j,
                          10 * ((i + 1) % 48) + (j + 1) % 10, 10 * i + (j + 1) % 10))
    return mesh(name, vertices, faces, "Head", mat)


def lens_dome(name, center, normal):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=20, location=center)
    obj = bpy.context.object
    obj.name = name
    obj.rotation_euler = normal.to_track_quat("-Y", "Z").to_euler()
    obj.scale = (.150, .038, .102)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bind(obj, "Head", lens)


strap_points = []
for i in range(96):
    angle = 2 * pi * i / 96
    # The plaza's mohawk reaches the back of the skull. Route the elastic below its last locks.
    back_drop = .455 * ((1 - cos(angle)) / 2) ** 1.6
    for height in (2.473, 2.545):
        strap_points.append(radius_at(head, angle, height - back_drop, .021))
strap_quads = [(2 * i, 2 * ((i + 1) % 96), 2 * ((i + 1) % 96) + 1, 2 * i + 1) for i in range(96)]
strap = mesh("Goggle elastic strap", strap_points, strap_quads, "Head", rubber)
activate(strap)
thickness = strap.modifiers.new("Elastic thickness", "SOLIDIFY")
thickness.thickness = .018
bpy.ops.object.modifier_move_up(modifier=thickness.name)
bpy.ops.object.modifier_apply(modifier=thickness.name)

for side, sign in (("L", -1), ("R", 1)):
    normal = Vector((.15 * sign, -.97, .23)).normalized()
    center = Vector((.209 * sign, -.647, 2.545))
    goggle_ring("Soft goggle gasket " + side, center - normal * .020, normal, .178, .121, .042, rubber)
    goggle_ring("Enamel goggle frame " + side, center + normal * .039, normal, .164, .112, .029, frame)
    lens_dome("Colored lens " + side, center + normal * .037, normal)
rounded_box("Goggle bridge", (0, -.683, 2.552), (.13, .093, .063), rubber, "Head", bevel=.023)

# Export the fitted model with the base rig before adding preview lighting.
outfit_model = OUT / "arcade-repair-mole.glb"
if not bpy.ops.export_scene.gltf.poll():
    raise RuntimeError("glTF export unavailable")
bpy.ops.export_scene.gltf(filepath=str(outfit_model), export_format="GLB",
                         export_animations=True, export_animation_mode="NLA_TRACKS",
                         export_skins=True, export_apply=False, export_yup=True)

scene.render.engine = "CYCLES"
scene.cycles.samples = 22
scene.cycles.use_denoising = True
scene.render.resolution_x = 550
scene.render.resolution_y = 620
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.view_settings.view_transform = "AgX"
scene.world = bpy.data.worlds.new("Arcade studio")
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs[0].default_value = (.24, .31, .37, 1)
scene.world.node_tree.nodes["Background"].inputs[1].default_value = .50


def aim(obj, at):
    obj.rotation_euler = (Vector(at) - obj.location).to_track_quat("-Z", "Y").to_euler()


for name, location, power, size in (
    ("Softbox", (-3.9, -5, 6.8), 720, 5),
    ("Fill", (4, -3, 4.0), 360, 5),
    ("Rim", (1, 4, 5.5), 720, 4.5),
):
    light = bpy.data.lights.new(name, "AREA")
    light.energy = power
    light.shape = "DISK"
    light.size = size
    obj = bpy.data.objects.new(name, light)
    scene.collection.objects.link(obj)
    obj.location = location
    aim(obj, (0, 0, 1.25))

ground_mat = material("Preview only · graphite blue", "394E60", .85)
bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, -.123))
ground = bpy.context.object
ground.data.materials.append(ground_mat)
camera = bpy.data.cameras.new("Costume preview")
cam = bpy.data.objects.new("Costume preview", camera)
scene.collection.objects.link(cam)
scene.camera = cam
camera.type = "ORTHO"
camera.ortho_scale = 3.54


def pose(action, frame_number):
    rig.animation_data.action = None
    for track in rig.animation_data.nla_tracks:
        track.mute = not (track.name == action or track.name.startswith(action + "."))
    scene.frame_set(frame_number)


def view(direction, target=(0, 0, 1.38)):
    cam.location = direction
    aim(cam, target)


def check_foot_clearance():
    foot_indices = {index for polygon in base_mesh.data.polygons
                    if base_mesh.data.materials[polygon.material_index].name == "Feet cocoa"
                    for index in polygon.vertices}
    min_gap = float("inf")
    for action, frames in (("Idle", (1,)), ("WalkFwd", (1, 5, 9, 13, 17, 20)),
                           ("Jump", (1, 4, 7, 10, 13, 15)), ("Flap", (1, 4, 7, 10, 13))):
        for frame_number in frames:
            pose(action, frame_number)
            depsgraph = bpy.context.evaluated_depsgraph_get()
            foot_mesh = base_mesh.evaluated_get(depsgraph)
            # The short vest and tools move with the torso. Compare them against the animated feet.
            foot_top = max((foot_mesh.matrix_world @ foot_mesh.data.vertices[i].co).z for i in foot_indices)
            costume_bottom = min((part.matrix_world @ vertex.co).z
                                 for obj in wardrobe.objects
                                 for part in (obj.evaluated_get(depsgraph),)
                                 for vertex in part.data.vertices)
            min_gap = min(min_gap, costume_bottom - foot_top)
    if min_gap <= 0:
        # V1841 C 사용자 지시로 조끼를 내려 발 여유가 0 아래 — 멈추지 않고 알리기만(광장 걷기 캡처로 확인)
        print(f"WARN costume enters the animated feet region: {min_gap:.3f}")
    print(f"COSTUME_FOOT_CLEARANCE {min_gap:.3f}")


check_foot_clearance()
pose("Idle", 1)
view((2.25, -8.0, 3.25))
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        area.spaces.active.region_3d.view_perspective = "CAMERA"
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "arcade-repair-mole.blend"))

for filename, action, frame_number, direction, target in [
    ("arcade-repair-side.png", "Idle", 1, (8.0, -.25, 2.22), (0, 0, 1.38)),
    ("arcade-repair-front.png", "Idle", 1, (2.25, -8, 3.25), (0, 0, 1.38)),
    ("arcade-repair-back.png", "Idle", 1, (-4.7, 7.0, 3.3), (0, 0, 1.38)),
    ("arcade-repair-flight.png", "Flap", 8, (3.5, -8, 2.15), (0, 0, 1.25)),
]:
    pose(action, frame_number)
    if action == "Flap":
        # Home lifts the whole actor after the skeletal pose is sampled.
        # Lower the studio floor to compose the same airborne silhouette.
        ground.location.z = -.83
        camera.ortho_scale = 3.92
    view(direction, target)
    scene.render.filepath = str(OUT / filename)
    bpy.ops.render.render(write_still=True)
