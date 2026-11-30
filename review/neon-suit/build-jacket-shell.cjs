// V1874 C 사용자: 기존 재킷에 팔(소매) 연장 — 두더지 피부를 본떠 0.05 띄운 한 덩어리 재킷. 점마다 원래 피부의 뼈·무게를 그대로 물려받아
// 어깨·팔꿈치가 피부처럼 굽음(이음매 없음). 몸통(앞 V 트임) + 윗팔 + 아랫팔 절반(7부). 실행: node review/neon-suit/build-jacket-shell.cjs
const fs = require('node:fs'), path = require('node:path'), R = require('../../mole/js/clay-rig-runtime.js');
const load = f => { const b = fs.readFileSync(f); return R.parseGLB(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
const src = load(path.resolve(__dirname, '../../mole/assets/characters-v1692/mole-rhythm-dance-v2.glb')), g = src.json;
const skinNode = g.nodes.find(n => n.name === 'Mole_Clay_Skin'), jn = g.skins[skinNode.skin].joints.map(i => g.nodes[i].name);
const rig = R.prepare(src), rest = R.pose(rig, null, 0, false), jp = name => { const i = g.nodes.findIndex(n => n.name === name); return [rest[i][12], rest[i][13], rest[i][14]]; };
const ELB = { L: jp('Forearm.L'), R: jp('Forearm.R') }, WR = { L: jp('Hand.L'), R: jp('Hand.R') };
const VTOP = 1.56, VBOT = 1.00, VW = .30, OFF = .05, SLEEVE = .55;   // 아랫팔은 팔꿈치→손목 55% 까지
const P = [], N = [], J = [], W = [], I = [], key = new Map();
for (const prim of g.meshes[skinNode.mesh].primitives) {
  const mat = g.materials[prim.material]?.name || ''; if (/Eye|Teeth|Tongue|Smile interior|Nose|Muzzle|Cheek|Eyebrow|squeezed|Armpit|Feet|paws/i.test(mat)) continue;
  const pos = R.accessor(src, prim.attributes.POSITION), nor = R.accessor(src, prim.attributes.NORMAL), jj = R.accessor(src, prim.attributes.JOINTS_0), ww = R.accessor(src, prim.attributes.WEIGHTS_0), idx = R.accessor(src, prim.indices);
  const map = new Int32Array(pos.length / 3).fill(-1);
  for (let v = 0; v < pos.length / 3; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2]; let b = 0; for (let k = 1; k < 4; k++) if (ww[v * 4 + k] > ww[v * 4 + b]) b = k; const d = jn[jj[v * 4 + b]] || '';
    let ok = false;
    if (d === 'Body' || d === 'Root') ok = y >= .36 && y <= 1.62 && !(z > .05 && y > VBOT && Math.abs(x) < VW * (y - VBOT) / (VTOP - VBOT) + .01);
    else if (/^(UpperArm|Armpit)/.test(d)) ok = true;
    else if (/^Forearm/.test(d)) { const s = d.slice(-1), e = ELB[s], h = WR[s], ax = [h[0] - e[0], h[1] - e[1], h[2] - e[2]], L2 = ax[0] ** 2 + ax[1] ** 2 + ax[2] ** 2, t = ((x - e[0]) * ax[0] + (y - e[1]) * ax[1] + (z - e[2]) * ax[2]) / L2; ok = t < SLEEVE; }
    if (!ok) continue;
    const k = [x, y, z].map(c => Math.round(c * 400)).join(',');        // 재질 경계에서 갈라진 같은 점을 하나로
    if (key.has(k)) { map[v] = key.get(k); const o = key.get(k); N[o * 3] += nor[v * 3]; N[o * 3 + 1] += nor[v * 3 + 1]; N[o * 3 + 2] += nor[v * 3 + 2]; continue; }
    const o = P.length / 3; key.set(k, o); map[v] = o; P.push(x, y, z); N.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]); J.push(jj[v * 4], jj[v * 4 + 1], jj[v * 4 + 2], jj[v * 4 + 3]); W.push(ww[v * 4], ww[v * 4 + 1], ww[v * 4 + 2], ww[v * 4 + 3]);
  }
  for (let t = 0; t < idx.length; t += 3) { const a = map[idx[t]], b = map[idx[t + 1]], c = map[idx[t + 2]]; if (a >= 0 && b >= 0 && c >= 0 && a !== b && b !== c && a !== c) I.push(a, b, c); }
}
for (let v = 0; v < P.length / 3; v++) { const l = Math.hypot(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]) || 1; for (let k = 0; k < 3; k++) { N[v * 3 + k] /= l; P[v * 3 + k] += N[v * 3 + k] * OFF; } }
const C = []; for (let v = 0; v < P.length / 3; v++) C.push(.018, .018, .022, 1);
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
json.meshes[0].primitives.push({ indices: add(I, 'SCALAR', 5125, 34963), attributes: { POSITION: add(P, 'VEC3', 5126, 34962, true), NORMAL: add(N, 'VEC3', 5126, 34962), COLOR_0: add(C, 'VEC4', 5126, 34962), JOINTS_0: add(J, 'VEC4', 5123, 34962), WEIGHTS_0: add(W, 'VEC4', 5126, 34962) }, extras: { skinShell: true } });
json.buffers.push({ byteLength: offset });
const desc = Buffer.from(JSON.stringify(json)), jp2 = Buffer.alloc((desc.length + 3) & ~3, 0x20); desc.copy(jp2);
const bin = Buffer.concat(chunks), bp = Buffer.alloc((bin.length + 3) & ~3); bin.copy(bp);
const head = Buffer.alloc(12); head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + jp2.length + 8 + bp.length, 8);
const jh = Buffer.alloc(8); jh.writeUInt32LE(jp2.length); jh.write('JSON', 4); const bh = Buffer.alloc(8); bh.writeUInt32LE(bp.length); bh.write('BIN\0', 4);
const out = path.resolve(__dirname, '../../mole/assets/home3d/mole-costume-suit-jacket-v1874.glb');
fs.writeFileSync(out, Buffer.concat([head, jh, jp2, bh, bp]));
console.log('saved', out, 'verts', P.length / 3, 'tris', I.length / 3);
