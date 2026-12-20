// 사용자(V2242 C): 타임 키퍼 망토 = 붉은색 + 등판 호랑이·시계판 자수 그림
// - 광장: mole-costume-hold-time-v2242.glb(붉은 망토, 리듬팡도 같이 씀) + mole-costume-hold-time-emblem-v2242.glb(등판 그림만, 광장 전용)
// - 상점·보관함: hold-time-v2242.glb / -worn.glb (붉은 망토 + 등판 그림)
// 실행: node review/timekeeper-cape/make-cape.cjs
const fs = require('node:fs'), path = require('node:path');
const R = require('../../mole/js/clay-rig-runtime.js');
const ROOT = path.resolve(__dirname, '../../mole/assets');
const EMBLEM = fs.readFileSync(path.join(__dirname, 'emblem-tiger-clock-pad.png'));
const PAD = .9;                                   // 그림 원 = 정사각 그림의 90%
const CX = 0, CY = 1.10, RAD = .38, S = RAD / PAD; // 등판 그림 가운데·반지름(뒤에서 볼 때)
const LIFT = .006;                                 // 천 위로 살짝 띄움
const OLD = {cloth: [.03, .04, .11], lining: [.14, .09, .19]};      // 보라 겉감·자두색 안감(선형 색)
const NEW = {cloth: [.37, .025, .03], lining: [.19, .02, .03]};     // 사용자: 붉은색 겉감·어두운 붉은 안감

function load(file) { const b = fs.readFileSync(file); return R.parseGLB(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); }
const near = (c, t) => Math.abs(c[0] - t[0]) < .02 && Math.abs(c[1] - t[1]) < .02 && Math.abs(c[2] - t[2]) < .02;

function writer(model) {
  const json = JSON.parse(JSON.stringify(model.json)); let bin = Buffer.from(model.bin);
  const add = (bytes) => { const off = (bin.length + 3) & ~3; bin = Buffer.concat([bin, Buffer.alloc(off - bin.length), bytes]); return json.bufferViews.push({buffer: 0, byteOffset: off, byteLength: bytes.length}) - 1; };
  const acc = (arr, type, ctype = 5126) => {
    const data = ctype === 5125 ? new Uint32Array(arr) : ctype === 5123 ? new Uint16Array(arr) : new Float32Array(arr);
    const a = {bufferView: add(Buffer.from(data.buffer)), componentType: ctype, count: arr.length / ({SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4})[type], type};
    if (type === 'VEC3') { a.min = [0, 1, 2].map(k => Math.min(...arr.filter((_, i) => i % 3 === k))); a.max = [0, 1, 2].map(k => Math.max(...arr.filter((_, i) => i % 3 === k))); }
    return json.accessors.push(a) - 1;
  };
  const material = () => {
    json.images = json.images || []; json.textures = json.textures || []; json.materials = json.materials || [];
    const source = json.images.push({bufferView: add(EMBLEM), mimeType: 'image/png'}) - 1, texture = json.textures.push({source}) - 1;
    return json.materials.push({name: 'Cape emblem', pbrMetallicRoughness: {baseColorTexture: {index: texture}, metallicFactor: 0, roughnessFactor: .85}, alphaMode: 'MASK', alphaCutoff: .5}) - 1;
  };
  const save = (file) => {
    json.buffers = [{byteLength: bin.length}];
    const body = Buffer.from(JSON.stringify(json)), jp = Buffer.alloc((body.length + 3) & ~3, 0x20); body.copy(jp);
    const bp = Buffer.alloc((bin.length + 3) & ~3); bin.copy(bp);
    const h = Buffer.alloc(20); h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(20 + jp.length + 8 + bp.length, 8); h.writeUInt32LE(jp.length, 12); h.write('JSON', 16);
    const bh = Buffer.alloc(8); bh.writeUInt32LE(bp.length); bh.write('BIN\0', 4);
    fs.writeFileSync(file, Buffer.concat([h, jp, bh, bp])); console.log('WROTE', path.relative(ROOT, file), fs.statSync(file).size);
  };
  return {json, get bin() { return bin; }, set bin(v) { bin = v; }, acc, material, save};
}

// 겉감 삼각형 중 뒤를 보는 것(법선 z<-.2)·그림 정사각 안의 것만 복사해 그림 판을 만듦 — 뒤에서 볼 때 오른쪽 = -x
function decal(P, N, I, keepVertex, extra) {
  const map = new Map(), pos = [], nor = [], uv = [], idx = [], ext = extra ? extra.map(() => []) : [];
  const inside = (v) => keepVertex(v) && N[v * 3 + 2] < -.2 && Math.abs(P[v * 3] - CX) <= S && Math.abs(P[v * 3 + 1] - CY) <= S;
  for (let t = 0; t < I.length; t += 3) {
    if (!(inside(I[t]) && inside(I[t + 1]) && inside(I[t + 2]))) continue;
    for (let k = 0; k < 3; k++) {
      const v = I[t + k];
      if (!map.has(v)) {
        map.set(v, pos.length / 3);
        for (let j = 0; j < 3; j++) { pos.push(P[v * 3 + j] + N[v * 3 + j] * LIFT); nor.push(N[v * 3 + j]); }
        uv.push(.5 - (P[v * 3] - CX) / (2 * S), .5 - (P[v * 3 + 1] - CY) / (2 * S));
        if (extra) extra.forEach((e, i) => { for (let j = 0; j < 4; j++) ext[i].push(e[v * 4 + j]); });
      }
      idx.push(map.get(v));
    }
  }
  return {pos, nor, uv, idx, ext, count: idx.length / 3};
}

// ---------- 광장(뼈에 붙는 한 덩어리, 색 = 꼭짓점 색) ----------
{
  const src = load(path.join(ROOT, 'home3d/mole-costume-hold-time.glb'));
  const p = src.json.meshes[0].primitives[0];
  const P = R.accessor(src, p.attributes.POSITION), N = R.accessor(src, p.attributes.NORMAL), I = R.accessor(src, p.indices);
  const C = R.accessor(src, p.attributes.COLOR_0), J = R.accessor(src, p.attributes.JOINTS_0), W = R.accessor(src, p.attributes.WEIGHTS_0);
  const isCloth = (v) => near([C[v * 4], C[v * 4 + 1], C[v * 4 + 2]], OLD.cloth);
  const d = decal(P, N, I, isCloth, [J, W]);
  // 붉은 망토(색만 바꿈)
  const red = writer(src), view = red.json.bufferViews[red.json.accessors[p.attributes.COLOR_0].bufferView];
  if (view.byteStride && view.byteStride !== 16) throw Error('interleaved color');
  const base = (view.byteOffset || 0) + (red.json.accessors[p.attributes.COLOR_0].byteOffset || 0);
  let n = {cloth: 0, lining: 0};
  for (let v = 0; v < C.length / 4; v++) for (const k of ['cloth', 'lining']) if (near([C[v * 4], C[v * 4 + 1], C[v * 4 + 2]], OLD[k])) { for (let j = 0; j < 3; j++) red.bin.writeFloatLE(NEW[k][j], base + (v * 4 + j) * 4); n[k]++; }
  console.log('plaza recolor', n);
  red.save(path.join(ROOT, 'home3d/mole-costume-hold-time-v2242.glb'));
  // 등판 그림만 담은 파일(광장 전용) — 같은 뼈 번호·무게(옛 두더지 v47 순서) 그대로
  const em = writer({json: {asset: {version: '2.0'}, bufferViews: [], accessors: [], meshes: [], nodes: [], scenes: [{nodes: [0]}], scene: 0}, bin: new Uint8Array(0)});
  const mat = em.material();
  em.json.meshes.push({primitives: [{attributes: {POSITION: em.acc(d.pos, 'VEC3'), NORMAL: em.acc(d.nor, 'VEC3'), TEXCOORD_0: em.acc(d.uv, 'VEC2'), JOINTS_0: em.acc(d.ext[0], 'VEC4', 5123), WEIGHTS_0: em.acc(d.ext[1], 'VEC4')}, indices: em.acc(d.idx, 'SCALAR', 5125), material: mat}]});
  em.json.nodes.push({name: 'Costume_Skinned', mesh: 0});
  console.log('plaza emblem tris', d.count);
  em.save(path.join(ROOT, 'home3d/mole-costume-hold-time-emblem-v2242.glb'));
}

// ---------- 상점·보관함(굳힌 모델, 색 = 재질) ----------
for (const [from, to] of [['hold-time.glb', 'hold-time-v2242.glb'], ['hold-time-worn.glb', 'hold-time-v2242-worn.glb']]) {
  const src = load(path.join(ROOT, 'costume-preview', from)), out = writer(src);
  for (const m of out.json.materials) {
    const f = m.pbrMetallicRoughness && m.pbrMetallicRoughness.baseColorFactor;
    if (/midnight violet cloth/.test(m.name)) f.splice(0, 3, ...NEW.cloth);
    if (/plum lining/.test(m.name)) f.splice(0, 3, ...NEW.lining);
  }
  const node = src.json.nodes.findIndex(nd => nd.mesh !== undefined && /cape display/.test(nd.name) && src.json.meshes[nd.mesh].primitives.some(pr => /midnight violet cloth/.test(src.json.materials[pr.material].name)));
  const nd = src.json.nodes[node];
  if (nd.matrix || nd.translation || nd.rotation || nd.scale) throw Error('cape node has transform');
  const pr = src.json.meshes[nd.mesh].primitives.find(x => /midnight violet cloth/.test(src.json.materials[x.material].name));
  const d = decal(R.accessor(src, pr.attributes.POSITION), R.accessor(src, pr.attributes.NORMAL), R.accessor(src, pr.indices), () => true);
  const mat = out.material();
  const mesh = out.json.meshes.push({name: 'Cape emblem', primitives: [{attributes: {POSITION: out.acc(d.pos, 'VEC3'), NORMAL: out.acc(d.nor, 'VEC3'), TEXCOORD_0: out.acc(d.uv, 'VEC2')}, indices: out.acc(d.idx, 'SCALAR', 5125), material: mat}]}) - 1;
  const ni = out.json.nodes.push({name: 'Cape emblem display', mesh}) - 1;
  out.json.scenes[out.json.scene || 0].nodes.push(ni);
  console.log(to, 'emblem tris', d.count);
  out.save(path.join(ROOT, 'costume-preview', to));
}
