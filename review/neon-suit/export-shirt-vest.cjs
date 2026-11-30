// V1854 C: 블렌더 밀짚모자(shirt-vest-src.glb)를 비치용 "입는 옷" 형식(Costume_Skinned 하나, 정점색, 머리 뼈 1개 무게 1)으로 저장
// 사용: node review/neon-suit/export-shirt.cjs  (다시 만들면 출력 이름을 바꿀 것 — 휴대폰 그림 캐시)
const fs = require('node:fs'), path = require('node:path'), R = require('../../mole/js/clay-rig-runtime.js');
const load = f => { const b = fs.readFileSync(f); return R.parseGLB(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
const src = load(path.join(__dirname, 'shirt-vest-src.glb')), base = load(path.resolve(__dirname, '../../mole/assets/characters-v1692/mole-clay-v47-smile.glb'));
const HEAD = base.json.skins[0].joints.map(n => base.json.nodes[n].name).indexOf('Body'); if (HEAD < 0) throw Error('Head'); const SKIRT0 = base.json.skins[0].joints.length; // 네온 옷자락 뼈 0번(앞) = 몸 뼈 수
const P = [], N = [], C = [], J = [], W = [], I = [];
for (const node of src.json.nodes) { if (node.mesh === undefined) continue; if (node.translation || node.rotation || node.scale) throw Error('node transform'); for (const prim of src.json.meshes[node.mesh].primitives) {
  const pos = R.accessor(src, prim.attributes.POSITION), nor = R.accessor(src, prim.attributes.NORMAL), col = src.json.materials[prim.material].pbrMetallicRoughness.baseColorFactor, off = P.length / 3;
  for (let i = 0; i < pos.length / 3; i++) { P.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); N.push(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]); C.push(...col); { const y = pos[i * 3 + 1], w = .9 * Math.pow(Math.max(0, Math.min(1, (1.15 - y) / .76)), 1.4); J.push(HEAD, SKIRT0, 0, 0); W.push(1 - w, w, 0, 0); } /* V1900 C 사용자: 넥타이 흔들림 — 아래로 갈수록 네온 옷자락 앞쪽 뼈(48)를 따라 늦게 출렁임 */ }
  for (const k of R.accessor(src, prim.indices)) I.push(k + off); } }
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
json.meshes[0].primitives.push({ indices: add(I, 'SCALAR', 5125, 34963), attributes: { POSITION: add(P, 'VEC3', 5126, 34962, true), NORMAL: add(N, 'VEC3', 5126, 34962), COLOR_0: add(C, 'VEC4', 5126, 34962), JOINTS_0: add(J, 'VEC4', 5123, 34962), WEIGHTS_0: add(W, 'VEC4', 5126, 34962) } });
json.buffers.push({ byteLength: offset });
const desc = Buffer.from(JSON.stringify(json)), jp = Buffer.alloc((desc.length + 3) & ~3, 0x20); desc.copy(jp);
const bin = Buffer.concat(chunks), bp = Buffer.alloc((bin.length + 3) & ~3); bin.copy(bp);
const head = Buffer.alloc(12); head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + jp.length + 8 + bp.length, 8);
const jh = Buffer.alloc(8); jh.writeUInt32LE(jp.length); jh.write('JSON', 4); const bh = Buffer.alloc(8); bh.writeUInt32LE(bp.length); bh.write('BIN\0', 4);
const out = path.resolve(__dirname, '../../mole/assets/home3d/mole-costume-suit-tie-v1900.glb');
fs.writeFileSync(out, Buffer.concat([head, jh, jp, bh, bp]));
console.log('saved', out, 'vertices', P.length / 3, 'y', json.accessors[1].min[1].toFixed(2), json.accessors[1].max[1].toFixed(2), 'z', json.accessors[1].min[2].toFixed(2), json.accessors[1].max[2].toFixed(2));
