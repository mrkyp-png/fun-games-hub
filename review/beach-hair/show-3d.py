# 사용자 확인용: 기본 두더지 + 새 파마머리(hair-src.glb)를 한 파일로 바탕화면에 저장(게임에는 안 씀)
import bpy, re, sys
out = sys.argv[sys.argv.index('--') + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=r'C:/Users/master/Desktop/fun-games-hub/mole/assets/characters-v1692/mole-clay-v47-smile.glb')
gone = [o.name for o in bpy.data.objects if o.type == 'MESH' and re.search(r'mohawk|spiky|curly|forelock', o.name, re.I)]
for n in gone: bpy.data.objects.remove(bpy.data.objects[n], do_unlink=True)
print('removed', gone)
import bmesh  # 사용자: 겨드랑이 털 없앰(게임 3번 두더지도 이미 숨김)
for o in [o for o in bpy.data.objects if o.type == 'MESH']:
    idx = [i for i, m in enumerate(o.data.materials) if m and m.name.startswith('Armpit cocoa fur')]
    if not idx: continue
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in idx], context='FACES'); bm.to_mesh(o.data); bm.free(); print('armpit removed', o.name)
bpy.ops.import_scene.gltf(filepath=r'C:/Users/master/Desktop/fun-games-hub/review/beach-hair/hair-src.glb')
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_animations=False)
