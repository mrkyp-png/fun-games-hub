// 광장 두더지(기본 두더지) = v47 몸 + 모히칸 머리·몸색 + 정비공 코스튬(머리·몸통 뼈 고정 부품)을 GLB 하나로
const fs = require('fs'), vm = require('vm');
const repo = 'C:/Users/master/Desktop/fun-games-hub';
const R = require(repo + '/mole/js/clay-rig-runtime.js');
const read = p => fs.readFileSync(repo + '/mole/' + p.split('?')[0]);
const fetch = async p => { const b = read(String(p)); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };
const win = { StudioRig: R, MoleGame: {} };
vm.runInNewContext(fs.readFileSync(repo + '/mole/js/mole-appearances.js', 'utf8'), { window: win, fetch, console, Float32Array, Uint8Array, Uint32Array, Map, WeakMap, Promise, Math, JSON });
const AP = win.MoleGame.MoleAppearances;
const load = p => { const b = read(p); return R.parseGLB(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
(async () => {
  let model = await AP.prepare(load('assets/characters-v1692/mole-clay-v47-smile.glb'), ['mohawk']);
  model = AP.paint(model, 'mohawk');
  const g = model.json; let bin = new Uint8Array(model.bin);
  // 광장은 Mole_Clay_Skin + 모히칸 머리만 그림 → 다른 메시(폭탄 든 손 등)는 장면에서 뺌
  g.nodes.forEach(n => { if (n.mesh !== undefined && n.name !== 'Mole_Clay_Skin' && AP.hairStyle(n) !== 'mohawk') delete n.mesh; });
  // 코스튬: 조끼만(사용자: 이름표·오른쪽 주머니·공구·머리 고글 삭제). 제작본 GLB의 조끼·테두리 부품을 몸통 뼈 기준 좌표로 바꿔 몸통 뼈 자식으로 붙임
  const src = (()=>{const b=fs.readFileSync(String.raw`C:\Users\master\AppData\Local\Temp\claude\b8c8e8f5fc6ed87e\06c44504-2184-4cda-8627-818fa7fd9c52\scratchpad\base-out\arcade-repair-mole.glb`);return R.parseGLB(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));})(), s = src.json, srcRig = R.prepare(src);
  // 부품을 (붙은 뼈, 재질)별로 모음 — 조끼·카라·단추(몸통), 선글라스(머리), 금목걸이·음표(몸통), 금팔찌(팔뚝)
  const groups = new Map();
  for (const node of s.nodes) {
    if (node.mesh === undefined || !/^(Short open work vest|Bound |Vest button|Buttonhole|Stand collar|Sunglass|Gold )/.test(node.name) || node.name === 'Gold bracelet' || /^Sunglass round|^Sunglass star rim/.test(node.name)) continue; // 사용자: 팔찌 삭제 / 바탕화면 기본 두더지는 별 선글라스만
    const skin = srcRig.skins[node.skin];
    for (const prim of s.meshes[node.mesh].primitives) {
      const J = R.accessor(src, prim.attributes.JOINTS_0), joint = J[0], jname = s.nodes[skin.joints[joint]].name, key = jname + '|' + prim.material;
      if (!groups.has(key)) groups.set(key, { jname, material: s.materials[prim.material], P: [], N: [], C: [], I: [] });
      const gr = groups.get(key), bind = skin.inverseBind.subarray(joint * 16, joint * 16 + 16), nm = R.normals(bind);
      const pos = R.accessor(src, prim.attributes.POSITION), nor = R.accessor(src, prim.attributes.NORMAL), col = gr.material.pbrMetallicRoughness.baseColorFactor, base = gr.P.length / 3;
      for (let i = 0; i < pos.length; i += 3) { gr.P.push(...R.point(bind, pos.subarray(i, i + 3))); const [x, y, z] = nor.subarray(i, i + 3); gr.N.push(nm[0] * x + nm[3] * y + nm[6] * z, nm[1] * x + nm[4] * y + nm[7] * z, nm[2] * x + nm[5] * y + nm[8] * z); gr.C.push(...col); }
      for (const k of R.accessor(src, prim.indices)) gr.I.push(k + base);
    }
  }
  const put = (arr, type, comp, target, minmax) => { const data = comp === 5125 ? new Uint32Array(arr) : new Float32Array(arr), bytes = new Uint8Array(data.buffer), off = (bin.length + 3) & ~3, next = new Uint8Array(off + bytes.length); next.set(bin); next.set(bytes, off); bin = next; const view = g.bufferViews.push({ buffer: 0, byteOffset: off, byteLength: bytes.length, target }) - 1, w = { SCALAR: 1, VEC3: 3, VEC4: 4 }[type], acc = { bufferView: view, componentType: comp, count: arr.length / w, type }; if (minmax) { acc.min = [0, 1, 2].map(k => Math.min(...arr.filter((_, i) => i % 3 === k))); acc.max = [0, 1, 2].map(k => Math.max(...arr.filter((_, i) => i % 3 === k))); } return g.accessors.push(acc) - 1; };
  for (const gr of groups.values()) {
    const joint = g.nodes.findIndex(n => n.name === gr.jname); if (joint < 0) throw Error('joint ' + gr.jname);
    const pbr = gr.material.pbrMetallicRoughness;
    const mat = g.materials.push({ name: 'Costume · ' + gr.material.name, pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, pbr.baseColorFactor?.[3] ?? 1], metallicFactor: pbr.metallicFactor ?? 0, roughnessFactor: pbr.roughnessFactor ?? .55 }, ...(gr.material.alphaMode ? { alphaMode: gr.material.alphaMode } : {}) }) - 1; // 반투명 렌즈 유지
    const mesh = g.meshes.push({ name: 'Costume ' + gr.material.name, primitives: [{ attributes: { POSITION: put(gr.P, 'VEC3', 5126, 34962, true), NORMAL: put(gr.N, 'VEC3', 5126, 34962), COLOR_0: put(gr.C, 'VEC4', 5126, 34962) }, indices: put(gr.I, 'SCALAR', 5125, 34963), material: mat }] }) - 1;
    const child = g.nodes.push({ name: 'Costume_' + gr.jname + '_' + gr.material.name, mesh }) - 1;
    (g.nodes[joint].children = g.nodes[joint].children || []).push(child);
  }  // 사용자: 옷이 내려오니 꼬리 없앰 — 꼬리 뼈(Tail)가 가장 큰 무게인 점이 하나라도 있는 삼각형을 몸에서 뺌
  { const names = g.skins[0].joints.map(n => g.nodes[n].name), tail = names.indexOf('Tail'), skinNode = g.nodes.find(n => n.name === 'Mole_Clay_Skin');
    for (const p of g.meshes[skinNode.mesh].primitives) {
      const J = R.accessor({ json: g, bin }, p.attributes.JOINTS_0), W = R.accessor({ json: g, bin }, p.attributes.WEIGHTS_0), idx = R.accessor({ json: g, bin }, p.indices);
      const isTail = v => { let b = 0; for (let k = 1; k < 4; k++) if (W[v * 4 + k] > W[v * 4 + b]) b = k; return J[v * 4 + b] === tail; };
      const keep = []; for (let i = 0; i < idx.length; i += 3) if (!isTail(idx[i]) && !isTail(idx[i + 1]) && !isTail(idx[i + 2])) keep.push(idx[i], idx[i + 1], idx[i + 2]);
      if (keep.length === idx.length) continue;
      const data = new Uint8Array(new Uint32Array(keep).buffer), off = (bin.length + 3) & ~3, next = new Uint8Array(off + data.length); next.set(bin); next.set(data, off); bin = next;
      const view = g.bufferViews.push({ buffer: 0, byteOffset: off, byteLength: data.length, target: 34963 }) - 1;
      p.indices = g.accessors.push({ bufferView: view, componentType: 5125, count: keep.length, type: 'SCALAR' }) - 1;
      console.log('꼬리 삼각형 삭제', g.materials[p.material].name, (idx.length - keep.length) / 3);
    } }  g.buffers = [{ byteLength: bin.length }];
  const json = Buffer.from(JSON.stringify(g)), jpad = Buffer.alloc((json.length + 3) & ~3, 0x20); json.copy(jpad);
  const bpadLen = (bin.length + 3) & ~3, bbuf = Buffer.alloc(bpadLen); Buffer.from(bin.buffer, bin.byteOffset, bin.length).copy(bbuf);
  const head = Buffer.alloc(12); head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + jpad.length + 8 + bbuf.length, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(jpad.length); jh.write('JSON', 4);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(bbuf.length); bh.write('BIN\0', 4);
  const out = process.argv[2];
  fs.writeFileSync(out, Buffer.concat([head, jh, jpad, bh, bbuf]));
  const check = R.parseGLB(fs.readFileSync(out).buffer.slice(0)), rig = R.prepare(check);
  console.log('저장', out, '노드', check.json.nodes.length, '동작', rig.animations.map(a => a.name).filter(n => !n.startsWith('HairWind')).join(','));
})().catch(e => { console.error(e); process.exitCode = 1; });
