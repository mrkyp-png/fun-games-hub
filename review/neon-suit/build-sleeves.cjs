// V1876 C 사용자: 네온 조끼는 그대로, 팔 쪽만 옷(소매)을 붙임 — 두더지 팔 피부를 본떠 원래 팔 뼈·무게를 그대로 물려받음(찢어지지 않음).
// 윗팔 + 아랫팔 55%(7부) 검정 소매, 끝에 흰 셔츠 소매. 두께(안쪽 면 + 가장자리 띠). 실행: node review/neon-suit/build-sleeves.cjs
const fs = require('node:fs'), path = require('node:path'), R = require('../../mole/js/clay-rig-runtime.js');
const load = f => { const b = fs.readFileSync(f); return R.parseGLB(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
const src = load(path.resolve(__dirname, '../../mole/assets/characters-v1692/mole-rhythm-dance-v2.glb')), g = src.json;
const skinNode = g.nodes.find(n => n.name === 'Mole_Clay_Skin'), jn = g.skins[skinNode.skin].joints.map(i => g.nodes[i].name);
const rig = R.prepare(src), rest = R.pose(rig, null, 0, false), jp = name => { const i = g.nodes.findIndex(n => n.name === name); return [rest[i][12], rest[i][13], rest[i][14]]; };
const ELB = { L: jp('Forearm.L'), R: jp('Forearm.R') }, WR = { L: jp('Hand.L'), R: jp('Hand.R') };
const foreT = (s, x, y, z) => { const e = ELB[s], h = WR[s], ax = [h[0] - e[0], h[1] - e[1], h[2] - e[2]], L2 = ax[0] ** 2 + ax[1] ** 2 + ax[2] ** 2; return ((x - e[0]) * ax[0] + (y - e[1]) * ax[1] + (z - e[2]) * ax[2]) / L2; };
const out = { P: [], N: [], C: [], J: [], W: [], I: [] };
function piece(keep, smooth, off, thick, rgb) {
  const P = [], N = [], J = [], W = [], T = [], key = new Map();
  for (const prim of g.meshes[skinNode.mesh].primitives) {
    const mat = g.materials[prim.material]?.name || ''; if (!/Clay warm caramel|Head smooth|Smooth peach paws/i.test(mat)) continue;
    const pos = R.accessor(src, prim.attributes.POSITION), nor = R.accessor(src, prim.attributes.NORMAL), jj = R.accessor(src, prim.attributes.JOINTS_0), ww = R.accessor(src, prim.attributes.WEIGHTS_0), idx = R.accessor(src, prim.indices), map = new Int32Array(pos.length / 3).fill(-1);
    for (let v = 0; v < pos.length / 3; v++) {
      const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2]; let b = 0; for (let k = 1; k < 4; k++) if (ww[v * 4 + k] > ww[v * 4 + b]) b = k;
      if (!keep(jn[jj[v * 4 + b]] || '', x, y, z)) continue;
      const k = [x, y, z].map(c => Math.round(c * 300)).join(',');
      if (key.has(k)) { const o = key.get(k); map[v] = o; for (let q = 0; q < 3; q++) N[o * 3 + q] += nor[v * 3 + q]; continue; }
      const o = P.length / 3; key.set(k, o); map[v] = o; P.push(x, y, z); N.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]); for (let q = 0; q < 4; q++) { J.push(jj[v * 4 + q]); W.push(ww[v * 4 + q]); }
    }
    for (let t = 0; t < idx.length; t += 3) { const a = map[idx[t]], b = map[idx[t + 1]], c = map[idx[t + 2]]; if (a >= 0 && b >= 0 && c >= 0 && a !== b && b !== c && a !== c) T.push(a, b, c); }
  }
  const n = P.length / 3, nb = Array.from({ length: n }, () => new Set());
  for (let t = 0; t < T.length; t += 3) for (let e = 0; e < 3; e++) { nb[T[t + e]].add(T[t + (e + 1) % 3]); nb[T[t + e]].add(T[t + (e + 2) % 3]); }
  for (let it = 0; it < smooth; it++) { const Q = P.slice(); for (let v = 0; v < n; v++) { if (!nb[v].size) continue; const c = [0, 0, 0]; for (const u of nb[v]) for (let q = 0; q < 3; q++) c[q] += Q[u * 3 + q]; for (let q = 0; q < 3; q++) P[v * 3 + q] = Q[v * 3 + q] * .5 + c[q] / nb[v].size * .5; } }
  for (let v = 0; v < n; v++) { const l = Math.hypot(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]) || 1; for (let q = 0; q < 3; q++) N[v * 3 + q] /= l; }
  const base = out.P.length / 3, push = (d, sign) => { for (let v = 0; v < n; v++) { const dd = typeof d === 'function' ? d(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]) : d; for (let q = 0; q < 3; q++) out.P.push(P[v * 3 + q] + N[v * 3 + q] * dd); out.N.push(N[v * 3] * sign, N[v * 3 + 1] * sign, N[v * 3 + 2] * sign); out.C.push(...rgb, 1); for (let q = 0; q < 4; q++) { out.J.push(J[v * 4 + q]); out.W.push(W[v * 4 + q]); } } };
  push(off, 1); push(typeof off === 'function' ? (x, y, z) => off(x, y, z) - thick : off - thick, -1);
  for (let t = 0; t < T.length; t += 3) { out.I.push(base + T[t], base + T[t + 1], base + T[t + 2]); out.I.push(base + n + T[t], base + n + T[t + 2], base + n + T[t + 1]); }
  const edge = new Map(); for (let t = 0; t < T.length; t += 3) for (let e = 0; e < 3; e++) { const a = T[t + e], b = T[t + (e + 1) % 3], k = a < b ? a + ',' + b : b + ',' + a; edge.set(k, edge.has(k) ? null : [a, b]); }
  for (const ab of edge.values()) if (ab) { const [a, b] = ab; out.I.push(base + a, base + n + a, base + n + b, base + a, base + n + b, base + b); }
}
// V1880 C 사용자: 반팔 티처럼 — 어깨·윗팔만(팔꿈치 위에서 끝남), 소매 끝으로 갈수록 넓게 벌어짐, 셔츠 소매 끝 없음
const SH = { L: jp('UpperArm.L'), R: jp('UpperArm.R') };
const upT = (s, x, y, z) => { const a = SH[s], e = ELB[s], ax = [e[0] - a[0], e[1] - a[1], e[2] - a[2]], L2 = ax[0] ** 2 + ax[1] ** 2 + ax[2] ** 2; return ((x - a[0]) * ax[0] + (y - a[1]) * ax[1] + (z - a[2]) * ax[2]) / L2; };
piece((d, x, y, z) => /^Armpit/.test(d) || (/^UpperArm/.test(d) && upT(d.slice(-1), x, y, z) < .78) || ((d === 'Body' || d === 'Root') && Math.abs(x) > .45 && y > .95 && y < 1.62), 2,
  (x, y, z) => { const s = x < 0 ? 'L' : 'R', t = Math.max(0, Math.min(1, upT(s, x, y, z))); return .05 + .07 * t * t; }, .03, [.008, .008, .012]); // V1881 C 사용자: 조끼와 같은 검정
const json = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: 'Costume_Skinned', mesh: 0 }], meshes: [{ primitives: [] }], accessors: [], bufferViews: [], buffers: [] };
const chunks = []; let offset = 0;
function add(arr, type, comp, target, minmax) {
  const data = comp === 5125 ? new Uint32Array(arr) : comp === 5123 ? new Uint16Array(arr) : new Float32Array(arr), bytes = Buffer.from(data.buffer), pad = (4 - offset % 4) % 4;
  if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad; }
  const view = json.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length, target }) - 1; chunks.push(bytes); offset += bytes.length;
  const w = { SCALAR: 1, VEC3: 3, VEC4: 4 }[type], acc = { bufferView: view, componentType: comp, count: arr.length / w, type };
  if (minmax) { const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let i = 0; i < arr.length; i++) { mn[i % 3] = Math.min(mn[i % 3], arr[i]); mx[i % 3] = Math.max(mx[i % 3], arr[i]); } acc.min = mn; acc.max = mx; }
  return json.accessors.push(acc) - 1;
}
json.meshes[0].primitives.push({ indices: add(out.I, 'SCALAR', 5125, 34963), attributes: { POSITION: add(out.P, 'VEC3', 5126, 34962, true), NORMAL: add(out.N, 'VEC3', 5126, 34962), COLOR_0: add(out.C, 'VEC4', 5126, 34962), JOINTS_0: add(out.J, 'VEC4', 5123, 34962), WEIGHTS_0: add(out.W, 'VEC4', 5126, 34962) }, extras: { skinShell: true } });
json.buffers.push({ byteLength: offset });
const desc = Buffer.from(JSON.stringify(json)), jp2 = Buffer.alloc((desc.length + 3) & ~3, 0x20); desc.copy(jp2);
const bin = Buffer.concat(chunks), bp = Buffer.alloc((bin.length + 3) & ~3); bin.copy(bp);
const head = Buffer.alloc(12); head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + jp2.length + 8 + bp.length, 8);
const jh = Buffer.alloc(8); jh.writeUInt32LE(jp2.length); jh.write('JSON', 4); const bh = Buffer.alloc(8); bh.writeUInt32LE(bp.length); bh.write('BIN\0', 4);
const file = path.resolve(__dirname, '../../mole/assets/home3d/mole-costume-suit-sleeves-v1881.glb');
fs.writeFileSync(file, Buffer.concat([head, jh, jp2, bh, bp]));
console.log('saved', file, 'verts', out.P.length / 3, 'tris', out.I.length / 3);
