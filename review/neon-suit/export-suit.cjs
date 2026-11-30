// V1875 C: 블렌더 양복(suit-src.glb: 재킷·셔츠 소매 끝·장갑)에 도복과 같은 방식으로 뼈 무게를 옮김 — 옷의 점마다 가장 가까운 두더지 몸 점의 뼈·무게.
// 사용: node review/neon-suit/export-suit.cjs (다시 만들면 출력 이름을 바꿀 것 — 휴대폰 그림 캐시)
const fs = require('node:fs'), path = require('node:path'), R = require('../../mole/js/clay-rig-runtime.js');
const load = f => { const b = fs.readFileSync(f); return R.parseGLB(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
const src = load(path.join(__dirname, 'suit-src.glb')), base = load(path.resolve(__dirname, '../../mole/assets/characters-v1692/mole-rhythm-dance-v2.glb'));
const sk = base.json.nodes.find(n => n.name === 'Mole_Clay_Skin'), body = { p: [], j: [], w: [] };
for (const prim of base.json.meshes[sk.mesh].primitives) {
  const mat = base.json.materials[prim.material]?.name || ''; if (/Eye|Teeth|Tongue|Smile interior|Armpit/i.test(mat)) continue;
  const P = R.accessor(base, prim.attributes.POSITION), J = R.accessor(base, prim.attributes.JOINTS_0), W = R.accessor(base, prim.attributes.WEIGHTS_0);
  for (let i = 0; i < P.length / 3; i++) { body.p.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); for (let k = 0; k < 4; k++) { body.j.push(J[i * 4 + k]); body.w.push(W[i * 4 + k]); } }
}
const CELL = .1, grid = new Map(), key = (x, y, z) => x + ',' + y + ',' + z;
for (let i = 0; i < body.p.length / 3; i++) { const k = key(Math.floor(body.p[i * 3] / CELL), Math.floor(body.p[i * 3 + 1] / CELL), Math.floor(body.p[i * 3 + 2] / CELL)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); }
function nearest(x, y, z) { const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL), cz = Math.floor(z / CELL); for (let r = 1; r < 8; r++) { let best = -1, bd = Infinity; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let c = -r; c <= r; c++) for (const i of grid.get(key(cx + a, cy + b, cz + c)) || []) { const d = (body.p[i * 3] - x) ** 2 + (body.p[i * 3 + 1] - y) ** 2 + (body.p[i * 3 + 2] - z) ** 2; if (d < bd) { bd = d; best = i; } } if (best >= 0) return best; } return 0; }
const P = [], N = [], C = [], J = [], W = [], I = [];
for (const node of src.json.nodes) { if (node.mesh === undefined) continue; for (const prim of src.json.meshes[node.mesh].primitives) {
  const pos = R.accessor(src, prim.attributes.POSITION), nor = R.accessor(src, prim.attributes.NORMAL), col = src.json.materials[prim.material].pbrMetallicRoughness.baseColorFactor, off = P.length / 3;
  for (let i = 0; i < pos.length / 3; i++) { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], n = nearest(x, y, z); P.push(x, y, z); N.push(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]); C.push(...col); for (let k = 0; k < 4; k++) { J.push(body.j[n * 4 + k]); W.push(body.w[n * 4 + k]); } }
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
const out = path.resolve(__dirname, '../../mole/assets/home3d/mole-costume-suit-v1875.glb');
fs.writeFileSync(out, Buffer.concat([head, jh, jp, bh, bp]));
console.log('saved', out, 'verts', P.length / 3);
