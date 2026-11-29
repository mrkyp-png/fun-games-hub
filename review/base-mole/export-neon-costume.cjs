// 기본 두더지 코스튬(청남색 치마 조끼·카라·단추·선글라스·금목걸이·음표·반지, 팔찌 없음)을
// 네온 춤 두더지용 "입는 옷" 파일(mole-costume-*.glb 형식: Costume_Skinned 하나, 정점색, 뼈 1개 무게 1)로 내보냄.
// 사용: node review/base-mole/export-neon-costume.cjs <Blender 제작본 GLB(base-build.py 결과)>
const fs = require('node:fs');
const path = require('node:path');
const R = require('../../mole/js/clay-rig-runtime.js');
const load = file => { const b = fs.readFileSync(file); return R.parseGLB(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
const src = load(process.argv[2]), s = src.json, srcRig = R.prepare(src);
const base = load(path.resolve(__dirname, '../../mole/assets/characters-v1692/mole-clay-v47-smile.glb'));
const names = base.json.skins[0].joints.map(n => base.json.nodes[n].name);
// V1848 C 사용자: 선글라스 2벌(노랑 별·초록 동그라미)을 게임에서 무작위로 → 옷 / 별 / 동그라미를 각각 다른 부품(primitive)으로, extras.glass 로 구분
const buckets = { '': mk(), star: mk(), round: mk(), starRim: mk(), roundRim: mk() }; // starRim = 비치 전용 별 노랑 테두리(네온은 glass 이름이 달라 자동으로 안 그림)
function mk() { return { P: [], N: [], C: [], J: [], W: [], H: [], I: [] }; }
// 옷자락 흔들림용(V1846 C 사용자): 허리 높이·밑단 높이(모델 좌표 y=위, z=앞), 8방향
const SKIRT_WAIST = 1.0, SECTORS = 8;
let SKIRT_HEM = Infinity;
for (const node of s.nodes) if (node.name === 'Short open work vest') { const p = R.accessor(src, s.meshes[node.mesh].primitives[0].attributes.POSITION); for (let i = 1; i < p.length; i += 3) SKIRT_HEM = Math.min(SKIRT_HEM, p[i]); }
console.log('skirt hem y', SKIRT_HEM.toFixed(3));
for (const node of s.nodes) {
  if (node.mesh === undefined || !/^(Short open work vest|Bound |Vest button|Buttonhole|Stand collar|Sunglass|Gold )/.test(node.name) || node.name === 'Gold bracelet') continue;
  const skin = srcRig.skins[node.skin];
  for (const prim of s.meshes[node.mesh].primitives) {
    const sj = R.accessor(src, prim.attributes.JOINTS_0), jointName = s.nodes[skin.joints[sj[0]]].name, neck = /^(Gold necklace|Note bail|Gold note)/.test(node.name), joint = neck ? names.length + SECTORS : names.indexOf(jointName); // 목걸이·음표 = 몸통 그대로 따르는 별도 뼈(조끼가 팔 따라 올라가도 목걸이는 제자리)
    if (joint < 0) throw Error('joint ' + node.name);
    const tag = /^Sunglass round rim/.test(node.name) ? 'roundRim' : /^Sunglass star rim/.test(node.name) ? 'starRim' : /^Sunglass star/.test(node.name) ? 'star' : /^Sunglass round/.test(node.name) ? 'round' : '', { P, N, C, J, W, H, I } = buckets[tag];
    const pos = R.accessor(src, prim.attributes.POSITION), nor = R.accessor(src, prim.attributes.NORMAL), col = s.materials[prim.material].pbrMetallicRoughness.baseColorFactor, off = P.length / 3;
    for (let i = 0; i < pos.length / 3; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      P.push(x, y, z); N.push(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]); C.push(...col); H.push(0);
      // 옷자락: 몸통에 붙은 점 중 허리(SKIRT_WAIST) 아래는 밑단으로 갈수록 옷자락 뼈(48+k, 8방향)를 따름 — 허리는 몸에 딱 붙고 끝자락만 흔들림
      const w = !neck && names[joint] === 'Body' ? Math.min(1, Math.max(0, (SKIRT_WAIST - y) / (SKIRT_WAIST - SKIRT_HEM))) ** 1.4 : 0;
      if (w > 0) {
        const a = ((Math.atan2(x, z + .04) / (2 * Math.PI)) * SECTORS + SECTORS) % SECTORS, k0 = Math.floor(a) % SECTORS, k1 = (k0 + 1) % SECTORS, f = a - Math.floor(a);
        J.push(joint, names.length + k0, names.length + k1, 0); W.push(1 - w, w * (1 - f), w * f, 0);
      } else { J.push(joint, 0, 0, 0); W.push(1, 0, 0, 0); }
    }
    for (const k of R.accessor(src, prim.indices)) I.push(k + off);
  }
}
const json = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: 'Costume_Skinned', mesh: 0 }], meshes: [{ primitives: [] }], accessors: [], bufferViews: [], buffers: [] };
const chunks = []; let offset = 0;
function add(arr, type, comp, target, minmax) {
  const data = comp === 5125 ? new Uint32Array(arr) : comp === 5123 ? new Uint16Array(arr) : new Float32Array(arr), bytes = Buffer.from(data.buffer), pad = (4 - offset % 4) % 4;
  if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad; }
  const view = json.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length, target }) - 1; chunks.push(bytes); offset += bytes.length;
  const w = { SCALAR: 1, VEC3: 3, VEC4: 4 }[type], acc = { bufferView: view, componentType: comp, count: arr.length / w, type };
  if (minmax) { acc.min = [0, 1, 2].map(k => Math.min(...arr.filter((_, i) => i % 3 === k))); acc.max = [0, 1, 2].map(k => Math.max(...arr.filter((_, i) => i % 3 === k))); }
  return json.accessors.push(acc) - 1;
}
let total = 0;
for (const [tag, { P, N, C, J, W, H, I }] of Object.entries(buckets)) {
  if (!I.length) continue; total += P.length / 3;
  const prim = { indices: add(I, 'SCALAR', 5125, 34963), attributes: { POSITION: add(P, 'VEC3', 5126, 34962, true), NORMAL: add(N, 'VEC3', 5126, 34962), COLOR_0: add(C, 'VEC4', 5126, 34962), JOINTS_0: add(J, 'VEC4', 5123, 34962), WEIGHTS_0: add(W, 'VEC4', 5126, 34962), _HAND: add(H, 'SCALAR', 5126, 34962) } };
  if (tag) prim.extras = { glass: tag };
  json.meshes[0].primitives.push(prim);
}
json.buffers.push({ byteLength: offset });
const desc = Buffer.from(JSON.stringify(json)), jp = Buffer.alloc((desc.length + 3) & ~3, 0x20); desc.copy(jp);
const bin = Buffer.concat(chunks), bp = Buffer.alloc((bin.length + 3) & ~3); bin.copy(bp);
const head = Buffer.alloc(12); head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + jp.length + 8 + bp.length, 8);
const jh = Buffer.alloc(8); jh.writeUInt32LE(jp.length); jh.write('JSON', 4); const bh = Buffer.alloc(8); bh.writeUInt32LE(bp.length); bh.write('BIN\0', 4);
const out = path.resolve(__dirname, '../../mole/assets/home3d/mole-costume-base-vest-v1852.glb'); // 다시 만들 때마다 이름 바꿀 것(휴대폰 그림 캐시)
fs.writeFileSync(out, Buffer.concat([head, jh, jp, bh, bp]));
console.log('saved', out, 'vertices', total, 'parts', json.meshes[0].primitives.length);
