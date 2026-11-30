// V1888 C 사용자: 양복 두더지용 각진 선글라스(위 일자·아래 살짝 둥근 사다리꼴, 검정 테, 진회색 반투명 렌즈, 금색 연결테).
// 별 안경 자리(extras.glass 'star' 렌즈 / 'starRim' 테)를 대신함. 머리 뼈(5). 실행: node review/neon-suit/build-square-glasses.cjs
const fs = require('node:fs'), path = require('node:path');
const HEAD = 5, CY = 2.155, TOPY = 2.295, BOTY = 2.025 /* V1896 C: 모자 챙에 가려 0.06 내림 → V1898 C 사용자: 코에 묻혀 0.025 올림 */, TOPW = .25, BOTW = .25 /* V1895 C 사용자: 옆선이 꺾여 보임 → 옆선 세로(위·아래 폭 같게) */, RIM = .035, CX = .30;
const zc = x => .905 - .95 * x * x;                       // 얼굴 곡면
// V1893 C 사용자: 직선 구간은 직선으로 — 렌즈마다 평평한 판(안쪽 끝·바깥 끝 두 점의 얼굴 깊이를 직선으로 이음). 곡면을 따르면 위·아래 선이 휘어 보였음
const XI = CX - TOPW - RIM, XO = CX + TOPW + RIM, zf = x => { const ax = Math.abs(x), t = (ax - XI) / (XO - XI); return zc(XI) + (zc(XO) - zc(XI)) * t + .06; }; // V1894 C 사용자: 코(주둥이)에 파묻힘 → 0.06 앞으로
const lens = { P: [], N: [], C: [], I: [] }, rim = { P: [], N: [], C: [], I: [] };
// 사다리꼴 윤곽(아래 모서리 둥글게) — 각 안경 기준 점 목록(시계 반대)
function outline(s, grow) {
  const pts = [], tw = TOPW + grow, bw = BOTW + grow, ty = TOPY + grow, by = BOTY - grow, r = .09 + grow;
  // V1892 C 사용자: 바깥쪽 위 모서리(왼쪽 안경 왼위·오른쪽 안경 오른위)만 둥글게
  const rt = .075 + grow;
  if (s < 0) { for (let i = 0; i <= 6; i++) { const a = Math.PI - i / 6 * Math.PI / 2; pts.push([-tw + rt + rt * Math.cos(a), ty - rt + rt * Math.sin(a)]); } pts.push([tw, ty]); }
  else { pts.push([-tw, ty]); for (let i = 0; i <= 6; i++) { const a = Math.PI / 2 - i / 6 * Math.PI / 2; pts.push([tw - rt + rt * Math.cos(a), ty - rt + rt * Math.sin(a)]); } }
  for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; pts.push([bw - r + r * Math.cos(a) * 1, by + r - r * Math.sin(a)]); }
  for (let i = 0; i <= 8; i++) { const a = Math.PI / 2 + i / 8 * Math.PI / 2; pts.push([-bw + r + r * Math.cos(a), by + r - r * Math.sin(a)]); }
  // 오른쪽 모서리 점들을 시계 반대로 정렬: 위왼 → 위오 → 아래오(둥근) → 아래왼(둥근)
  return pts.map(([x, y]) => [CX * s + x, y]);
}
function vtx(o, x, y, dz, col, n) { o.P.push(x, y, zf(x) + dz); o.N.push(...(n || [-1.9 * x * .5, 0, 1])); o.C.push(...col); return o.P.length / 3 - 1; }
for (const s of [-1, 1]) {
  // 렌즈: 가운데 점 + 윤곽 부채꼴
  const ol = outline(s, 0), c = vtx(lens, CX * s, CY, .012, [.16, .16, .18, .72]);
  const ids = ol.map(([x, y]) => vtx(lens, x, y, .012, [.16, .16, .18, .72]));
  for (let i = 0; i < ids.length; i++) { const a = ids[i], b = ids[(i + 1) % ids.length]; lens.I.push(c, b, a); }
  // 테: 안쪽 윤곽 ~ 바깥 윤곽 띠(앞면) + 바깥 옆면
  const inn = outline(s, 0), out = outline(s, RIM), K = [.012, .012, .015, 1];
  const fi = inn.map(([x, y]) => vtx(rim, x, y, .035, K)), fo = out.map(([x, y]) => vtx(rim, x, y, .035, K)), bo = out.map(([x, y]) => vtx(rim, x, y, -.005, K));
  for (let i = 0; i < fi.length; i++) { const j = (i + 1) % fi.length; rim.I.push(fi[i], fo[i], fo[j], fi[i], fo[j], fi[j]); rim.I.push(fo[i], bo[i], bo[j], fo[i], bo[j], fo[j]); }
}
// V1895 C 사용자: 연결테가 위로 튀어나와 보임 → 위 테두리와 같은 높이·두께로 두 안경 위 테두리를 한 줄로 이음
{ const K = [.012, .012, .015, 1], x0 = CX - TOPW, y0 = TOPY, y1 = TOPY + RIM;
  const f = [vtx(rim, -x0, y0, .035, K), vtx(rim, x0, y0, .035, K), vtx(rim, x0, y1, .035, K), vtx(rim, -x0, y1, .035, K)], b = [vtx(rim, -x0, y0, -.005, K), vtx(rim, x0, y0, -.005, K), vtx(rim, x0, y1, -.005, K), vtx(rim, -x0, y1, -.005, K)];
  rim.I.push(f[0], f[1], f[2], f[0], f[2], f[3], b[0], b[1], f[1], b[0], f[1], f[0], f[3], f[2], b[2], f[3], b[2], b[3]); }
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
for (const [o, tag] of [[lens, 'star'], [rim, 'starRim']]) {
  const n = o.P.length / 3, J = [], W = []; for (let i = 0; i < n; i++) { J.push(HEAD, 0, 0, 0); W.push(1, 0, 0, 0); }
  for (let i = 0; i < n; i++) { const l = Math.hypot(o.N[i * 3], o.N[i * 3 + 1], o.N[i * 3 + 2]); for (let k = 0; k < 3; k++) o.N[i * 3 + k] /= l; }
  json.meshes[0].primitives.push({ indices: add(o.I, 'SCALAR', 5125, 34963), attributes: { POSITION: add(o.P, 'VEC3', 5126, 34962, true), NORMAL: add(o.N, 'VEC3', 5126, 34962), COLOR_0: add(o.C, 'VEC4', 5126, 34962), JOINTS_0: add(J, 'VEC4', 5123, 34962), WEIGHTS_0: add(W, 'VEC4', 5126, 34962) }, extras: { glass: tag, square: true } });
}
json.buffers.push({ byteLength: offset });
const desc = Buffer.from(JSON.stringify(json)), jp = Buffer.alloc((desc.length + 3) & ~3, 0x20); desc.copy(jp);
const bin = Buffer.concat(chunks), bp = Buffer.alloc((bin.length + 3) & ~3); bin.copy(bp);
const head = Buffer.alloc(12); head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + jp.length + 8 + bp.length, 8);
const jh = Buffer.alloc(8); jh.writeUInt32LE(jp.length); jh.write('JSON', 4); const bh = Buffer.alloc(8); bh.writeUInt32LE(bp.length); bh.write('BIN\0', 4);
const out = path.resolve(__dirname, '../../mole/assets/home3d/mole-costume-suit-glasses-v1898.glb');
fs.writeFileSync(out, Buffer.concat([head, jh, jp, bh, bp])); console.log('saved', out);
