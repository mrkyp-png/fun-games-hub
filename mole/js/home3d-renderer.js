/* 3D 홈 렌더러(WebGL2). 초안 round-entry-preview.js 의 그리기 코드를 옮겨 온 것.
   입력·이동은 home3d.js, 조작 UI 는 home3d-ui.js. */
(function (root) {
  'use strict';
  const R = root.StudioRig;
  const EMPTY_PLAYER_MASK = new Float32Array(4);

  function stepClothLag(state, body, now) {
    const position = [body[12], body[13], body[14]];
    const dt = Math.min(.1, Math.max(.001, now - (state.time ?? now - .016)));
    const speed = position.map((value, axis) => state.position ? (value - state.position[axis]) / dt : 0);
    state.time = now;
    state.position = position;
    state.speed = (state.speed || [0, 0, 0]).map((value, axis) =>
      value + (speed[axis] - value) * Math.min(1, dt * 3));
    const target = speed.map((value, axis) => Math.max(-.12, Math.min(.12,
      -(value - state.speed[axis]) * (axis === 1 ? .08 : .1))));
    state.lag = (state.lag || [0, 0, 0]).map((value, axis) =>
      value + (target[axis] - value) * Math.min(1, dt * 6));
    const scaleSquared = Math.max(1e-6, body[0] ** 2 + body[1] ** 2 + body[2] ** 2);
    return [0, 4, 8].map(column =>
      (state.lag[0] * body[column] + state.lag[1] * body[column + 1] + state.lag[2] * body[column + 2]) / scaleSquared);
  }

  // ---------- 순수 계산(검사 가능) ----------
  const DISCO_SEAT_RADIUS = 0.14;
  const DISCO_OUTSIDE_RADIUS = 0.50;
  function plazaCameraObstacles(layout) {
    // Include the full shell, rooftop details and the feet at/below the checker floor.
    const bounds = { rhythm: [3.05, 1.85, 5.37, -.16], shop: [2.58, 1.8, 5.3, -.16], mole: [2.44, 3.3, 5.55, -.16] };
    return layout.SITES.filter(site => Object.hasOwn(bounds, site.id)).map(site => ({
      id: site.id, x: site.x, z: site.z, bounds: bounds[site.id].map((v, k) => k > 1 ? v + (site.groundY || 0) : v),
      forward: [Math.sin(site.faceYaw), Math.cos(site.faceYaw)]
    })).concat({
      id: 'disco', x: layout.DISCO.x, z: layout.DISCO.z, bounds: [2.48, 2.48, 4.2, -.16], forward: [0, 1]
    });
  }
  function nearestCameraObstacle(eye, obstacles, nearClearance) {
    const fadeWidth = .55;
    let selected = null, nearest = nearClearance + fadeWidth;
    for (const obstacle of obstacles) {
      const [fx, fz] = obstacle.forward, [wide, depth, top, bottom] = obstacle.bounds;
      const dx = eye[0] - obstacle.x, dz = eye[2] - obstacle.z;
      const gap = Math.max(Math.abs(dx * fz - dz * fx) - wide,
        Math.abs(dx * fx + dz * fz) - depth, eye[1] - top, bottom - eye[1]);
      if (gap >= nearest) continue;
      nearest = gap;
      selected = obstacle;
    }
    if (!selected) return null;
    const t = Math.max(0, (nearest - nearClearance) / fadeWidth);
    return { obstacle: selected, opacity: .46 + .54 * t * t * (3 - 2 * t) };
  }
  function camera(view, w, h) {
    if (view.rideCamera) {
      const { eyeY, pitch, lean = 0 } = view.rideCamera;
      const x = Math.sin(view.heading), z = Math.cos(view.heading);
      const edge = (DISCO_OUTSIDE_RADIUS - DISCO_SEAT_RADIUS) * root.MoleGame.Home3DLayout.DISCO.topS;
      const lead = 0.15 + (edge - 0.15) * lean;
      const eye = [view.x + x * lead, eyeY, view.z + z * lead];
      const focus = [eye[0] + x * Math.cos(pitch), eye[1] - Math.sin(pitch), eye[2] + z * Math.cos(pitch)];
      const projection = R.perspective(Math.PI / 3, w / h, .12, 170);
      return { eye, focus, vp: R.multiply(projection, R.lookAt(eye, focus)) };
    }
    const fieldOfView = view.fieldOfView || Math.PI / 3;
    const dist = (view.dist || 7.5) * (w < h ? 1 : 6.5 / 7.5), focus = [view.cx ?? view.x, view.fy || 1.35, view.cz ?? view.z]; /* cx·cz = 카메라만(두더지 위치와 따로) */ // dist·fy = 게임기 화면용(없으면 기본)
    const eye = [focus[0] + Math.sin(view.yaw) * Math.cos(view.pitch) * dist, focus[1] + Math.sin(view.pitch) * dist,
      focus[2] + Math.cos(view.yaw) * Math.cos(view.pitch) * dist];
    return { eye, focus, fieldOfView, pitch: view.pitch, vp: R.multiply(R.perspective(fieldOfView, w / h, 0.15, Math.max(170, view.far || 0)), R.lookAt(eye, focus)) };
  }
  function plazaLens(fieldOfView, aspect) {
    const blend = Math.max(0, Math.min(1, (fieldOfView - Math.PI / 3) / .55));
    const strength = .32 * blend * blend * (3 - 2 * blend);
    const vertical = Math.tan(fieldOfView / 2), horizontal = vertical * aspect;
    const edgeStrength = tangent => Math.min(.18, strength * tangent * tangent / (1 + tangent * tangent));
    return [edgeStrength(horizontal), edgeStrength(vertical)];
  }
  // Map the displayed pixel back to the existing perspective image. The screen
  // edges and the scale at the center stay fixed.
  function lensSource(value, strength) {
    const square = value * value;
    return value - strength * value * square * (1 - square);
  }
  function lensDisplay(source, strength) {
    if (Math.abs(source) >= 1 || !strength) return source;
    let value = source;
    for (let i = 0; i < 3; i++) {
      const square = value * value;
      value -= (lensSource(value, strength) - source) / (1 - strength * square * (3 - 5 * square));
    }
    return value;
  }
  function project(m, p, lens) {
    const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    if (w <= 0) return null;
    const x = (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w;
    const y = (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w;
    return lens ? [lensDisplay(x, lens[0]), lensDisplay(y, lens[1])] : [x, y];
  }
  function playerOutlineBounds(vp, view, pose, size) {
    const scale = pose.s ?? 1;
    const radius = 2.15 * scale, y = pose.y || 0;
    let left = 1, bottom = 1, right = 0, top = 0;
    for (const x of [view.x - radius, view.x + radius]) {
      for (const z of [view.z - radius, view.z + radius]) {
        for (const height of [y - .35 * scale, y + 3.6 * scale]) {
          const point = project(vp, [x, height, z]);
          if (!point) return [0, 0, 1, 1];
          const u = point[0] * .5 + .5, v = point[1] * .5 + .5;
          left = Math.min(left, u); bottom = Math.min(bottom, v);
          right = Math.max(right, u); top = Math.max(top, v);
        }
      }
    }
    return [left - 3 / size.cw, bottom - 3 / size.ch, right + 3 / size.cw, top + 3 / size.ch];
  }
  function observatoryProjection(vp, site, fieldOfView) {
    const wide = Math.max(0, Math.min(1, (fieldOfView - Math.PI / 3) / .55));
    if (!wide) return null;
    const base = project(vp, [site.x, site.groundY, site.z]);
    if (!base) return null;
    const edge = Math.abs(base[0]);
    const fade = Math.min(1, Math.max(0, (edge - .12) / .57), Math.max(0, (1.48 - edge) / .40));
    return [site.x, site.z, base[0], .90 * wide * fade];
  }
  // 화면 점(NDC) → 바닥(y=0) 위 점
  function rayFloor(inverse, x, y, lens) { return rayPlane(inverse, x, y, 0, lens); }
  // 화면 점(NDC) → 높이 h 수평면 위 점(게임기 구멍판 터치용)
  function rayPlane(inverse, x, y, h, lens) {
    if (lens) { x = lensSource(x, lens[0]); y = lensSource(y, lens[1]); }
    function at(z) { const p = [x, y, z, 1], r = [0, 0, 0, 0]; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) r[i] += inverse[j * 4 + i] * p[j]; return r.slice(0, 3).map((v) => v / r[3]); }
    const a = at(-1), b = at(1), dy = b[1] - a[1];
    if (Math.abs(dy) < 1e-7) return null;
    const t = (h - a[1]) / dy;
    return t < 0 || t > 1 ? null : { x: a[0] + t * (b[0] - a[0]), z: a[2] + t * (b[2] - a[2]) };
  }
  // 화면 픽셀 → 가장 가까운 건물/사물(건물 56px, 사물 40px 이내)
  function pickSite(vp, sites, px, py, w, h, lens) {
    let best = null, bd = Infinity;
    for (const s of sites) {
      const p = project(vp, [s.x, (s.kind === 'building' ? 1.5 : 0.6)+(s.groundY||0), s.z], lens);
      if (!p) continue;
      const d = Math.hypot((p[0] + 1) / 2 * w - px, (1 - p[1]) / 2 * h - py);
      if (d < (s.kind === 'building' ? 56 : 40) && d < bd) { best = s; bd = d; }
    }
    return best;
  }

  // 바다 물결 높이(셰이더 SEA_H 와 같은 식) — 잔잔하게, 진폭 ≤ 0.075
  /* 바다 배 변환: 물결 높이에 맞춰 출렁이고 앞뒤·좌우로 천천히 기우뚱(home3d-layout BOAT) */
  function boatMatrix(t) {
    const B = root.MoleGame.Home3DLayout.BOAT, y = -0.62 + seaHeight(B.x, B.z, t) - B.DRAFT, /* V1657 C: 노 저을 때 좌우로 한 번 더 기울기(kick) */ /* V1636 C: 수면(-0.62) 빠뜨려 배가 떠 있던 것 → 배 밑 DRAFT 만큼 물에 잠김 */ roll = 0.07 * Math.sin(t * 0.9) + (B.kick || 0), pitch = 0.045 * Math.sin(t * 0.7 + 1);
    const qx = [Math.sin(roll / 2), 0, 0, Math.cos(roll / 2)], qz = [0, 0, Math.sin(pitch / 2), Math.cos(pitch / 2)];
    const q = [qx[3] * qz[0] + qx[0] * qz[3] + qx[1] * qz[2] - qx[2] * qz[1], qx[3] * qz[1] - qx[0] * qz[2] + qx[1] * qz[3] + qx[2] * qz[0], qx[3] * qz[2] + qx[0] * qz[1] - qx[1] * qz[0] + qx[2] * qz[3], qx[3] * qz[3] - qx[0] * qz[0] - qx[1] * qz[1] - qx[2] * qz[2]];
    const yw = B.yaw || 0, qy = [0, Math.sin(yw / 2), 0, Math.cos(yw / 2)], qq = [qy[3] * q[0] + qy[1] * q[2], qy[3] * q[1] + qy[1] * q[3], qy[3] * q[2] - qy[1] * q[0], qy[3] * q[3] - qy[1] * q[1]]; /* 배 방향(섬 둘레 접선) */
    return R.transform({ translation: [B.x, y, B.z], rotation: qq, scale: [B.S, B.S, B.S] });
  }
  function seaHeight(x, z, t) {
    return 0.06 * Math.sin(0.55 * x + 1.1 * t) + 0.04 * Math.sin(0.8 * z - 0.9 * t + 1.3) + 0.02 * Math.sin(0.37 * (x + z) + 1.7 * t);
  }
  // V2331 C 사용자(거북 등에 파란 물이 올라옴): 화면의 바다는 굵은 칸(seaCell)으로 나뉘어 실제 물결보다 높게 그려지는 곳이 있음 → 눈에 보이는 물 높이(같은 칸·같은 대각선)
  let seaCell = 5;
  function seaShown(x, z, t) {
    const i = Math.floor(x / seaCell), j = Math.floor(z / seaCell), u = x / seaCell - i, v = z / seaCell - j, h = (a, b) => seaHeight((i + a) * seaCell, (j + b) * seaCell, t), b = h(1, 0), c = h(0, 1);
    if (u + v <= 1) { const a = h(0, 0); return a + u * (b - a) + v * (c - a); }
    const d = h(1, 1); return d + (1 - u) * (c - d) + (1 - v) * (b - d);
  }
  function shopDoorTarget(view, height) {
    const L=root.MoleGame.Home3DLayout,site=L.SITES.find(s=>s.action==='shop');
    const p=L.doorCoordinates(site,view.x,view.z);
    return (height||0)<1 && Math.abs(p.side)<1.25 && p.along>-.5 && p.along<3.7 ? 1 : 0;
  }
  function shopDoorStep(open, target, dt) {
    return open + Math.max(-dt/0.8,Math.min(dt/0.55,target-open));
  }
  function shopDoorMatrix(world, open) {
    const angle=Math.PI*.53*open; /* V1875 C 사용자: 문이 바깥으로 열리며 옆에 선 두더지를 통과 → 안쪽으로 열림 */
    return R.multiply(world,R.transform({rotation:[0,Math.sin(angle/2),0,Math.cos(angle/2)]}));
  }
  function gateBarHeight(index,time) { return .68+.27*Math.sin(time*(2*Math.PI/9)+index*.9); }
  // 바다 판: n×n 칸 격자(한 번에 그리는 판 1장), 반지름 R
  function seaGrid(n, R) {
    const positions = [], indices = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) positions.push(-R + 2 * R * i / n, -0.62, -R + 2 * R * j / n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; indices.push(a, c, b, b, c, d); }
    return { positions: new Float32Array(positions), indices: new Uint32Array(indices) };
  }

  const SUN_PERIOD = 3600; // 1시간에 한 바퀴(사용자: 아주 천천히)
  function sunDir(t) {
    const a = (t % SUN_PERIOD) / SUN_PERIOD * 2 * Math.PI, el = (35 + 10 * Math.sin(a * 2)) * Math.PI / 180; // 25~45°: 그림자가 길게 보이게
    return [Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)];
  }
  const PLAZA_CYCLE_MS = 8 * 3600000;
  function plazaLightAt(now) {
    // Dawn at 06:00, 14:00 and 22:00 Korea time.
    const phase = ((now + 3 * 3600000) % PLAZA_CYCLE_MS) / PLAZA_CYCLE_MS;
    const orbit = phase * 2 * Math.PI;
    const elevation = Math.sin(orbit) * .92;
    const x = Math.cos(.72 + orbit), z = Math.sin(.72 + orbit);
    const direction = angle => [x * Math.cos(angle), Math.sin(angle), z * Math.cos(angle)];
    const sun = direction(elevation);
    const moonElevation = .105 + .415 * plazaNightForSun(sun[1]);
    return { sun, shadowSun: direction(Math.max(moonElevation, elevation)) };
  }
  function plazaNightForSun(height) {
    const dark = Math.max(0, Math.min(1, (-height - .065) / .23));
    return dark * dark * (3 - 2 * dark);
  }
  function plazaNightAt(now) { return plazaNightForSun(plazaLightAt(now).sun[1]); }
  function observatoryLights(site) {
    const corner = 2.45;
    return [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([sx, sz]) => {
      const base = [site.x + sx * corner, site.groundY, site.z + sz * corner];
      const head = [base[0], base[1] + .19, base[2]];
      const dx = -sx * corner, dy = site.scale * .48 - .19, dz = -sz * corner;
      const length = Math.hypot(dx, dy, dz);
      const direction = [dx / length, dy / length, dz / length];
      const [x, y, z] = direction;
      const half = Math.sqrt(2 * (1 + y));
      const rotation = [z / half, 0, -x / half, half / 2];
      const origin = head.map((value, axis) => value + .108 * direction[axis]);
      return { base, head, direction, rotation, origin };
    });
  }
  function skyRayBasis(cam, aspect) {
    const forward = cam.focus.map((v,i)=>v-cam.eye[i]);
    const length = Math.hypot(...forward);
    const [x,y,z] = forward.map(v=>v/length);
    const horizontal = Math.hypot(x,z) || 1;
    const rx = -z/horizontal, rz = x/horizontal;
    const spread = Math.tan((cam.fieldOfView || Math.PI / 3) / 2);
    return [rx*spread*aspect,0,rz*spread*aspect,-rz*y*spread,horizontal*spread,rx*y*spread,x,y,z];
  }
  function ortho(l, rt, b, t, n, fa) {
    return new Float32Array([2 / (rt - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (fa - n), 0, -(rt + l) / (rt - l), -(t + b) / (t - b), -(fa + n) / (fa - n), 1]);
  }
  // 구름: 공 여러 개를 뭉친 입체 덩어리(정점 위치·법선). 서로 다른 모양 5개
  function cloudPuffs(seed) { // 구름 한 덩이를 이루는 공들(그림과 착지 높이가 같은 모양을 씀)
    const out = []; let rnd = seed * 9301 + 49297;
    const rand = () => { rnd = (rnd * 9301 + 49297) % 233280; return rnd / 233280; };
    const puffs = 5 + Math.floor(rand() * 3);
    for (let p = 0; p < puffs; p++) {
      const cx = (p - (puffs - 1) / 2) * 1.5 + (rand() - 0.5) * 0.6, cy = (rand() - 0.2) * 0.7, cz = (rand() - 0.5) * 1.4;
      const rad = 1.2 + rand() * 0.9 - Math.abs(p - (puffs - 1) / 2) * 0.18; out.push({ cx, cy, cz, rad });
    }
    return out;
  }
  function cloudMesh(seed) {
    const pos = [], nor = [], idx = [];
    for (const { cx, cy, cz, rad } of cloudPuffs(seed)) {
      const base = pos.length / 3, SEG = 12, RING = 8;
      for (let i = 0; i <= RING; i++) for (let j = 0; j <= SEG; j++) {
        const th = Math.PI * i / RING, ph = 2 * Math.PI * j / SEG, nx = Math.sin(th) * Math.cos(ph), ny = Math.cos(th), nz = Math.sin(th) * Math.sin(ph);
        pos.push(cx + nx * rad, cy + ny * rad * (ny < 0 ? 0.55 : 0.85), cz + nz * rad); nor.push(nx, ny, nz);
      }
      for (let i = 0; i < RING; i++) for (let j = 0; j < SEG; j++) { const a = base + i * (SEG + 1) + j, b = a + SEG + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    return { positions: new Float32Array(pos), normals: new Float32Array(nor), indices: new Uint32Array(idx) };
  }
  // 구름 위치: 아주 천천히 한쪽으로 흘러가고(초당 0.06) 섬 너머로 가면 반대편에서 다시
  const CLOUDS = [[-22, 12, -46, 2.2], [10, 13, -50, 1.9], [26, 11.5, 44, 2.1], [-24, 12.5, 48, 1.9], [8, 13, -58, 2.3]]; /* V1679 C 사용자: 구름이 카메라를 가려 화면이 하얗게 — 섬(16)·배(25.6)·카메라 길 밖(z 40 이상)·높이 11~13 으로(가로로 흘러도 섬 위를 안 지남) */ // 섬 둘레 하늘(수평선 위로 보이게)
  function cloudPos(i, t) {
    const c = CLOUDS[i], span = 64, x = ((c[0] + t * 0.06 + span / 2) % span + span) % span - span / 2;
    return [x, c[1] + Math.sin(t * 0.2 + i) * 0.25, c[2], c[3]];
  }

  // V2316 C 사용자: 구름 위에 내려앉기 — (x, z) 아래 구름 윗면 높이. 구름 밖이면 null
  let puffCache = null;
  function cloudTop(x, z, t) {
    puffCache = puffCache || CLOUDS.map((_, i) => cloudPuffs(i + 1));
    let best = null;
    CLOUDS.forEach((_, i) => { const c = cloudPos(i, t), lx = (x - c[0]) / c[3], lz = (z - c[2]) / c[3];
      for (const p of puffCache[i]) { const h = p.rad * p.rad - (lx - p.cx) ** 2 - (lz - p.cz) ** 2; if (h <= .12) continue; const y = c[1] + (p.cy + .85 * Math.sqrt(h)) * c[3] - .22; if (!best || y > best.y) best = { i, y, x: c[0], z: c[2] }; } });
    return best;
  }
  // 색 있는 도형 묶음(위치·법선·색·인덱스). 놀이기구 임시 형태용
  function Geo() { this.p = []; this.n = []; this.c = []; this.i = []; }
  Geo.prototype.add = function (pts, nors, col, idx) { const b = this.p.length / 3; this.p.push(...pts); this.n.push(...nors); for (let k = 0; k < pts.length / 3; k++) this.c.push(...col); this.i.push(...idx.map((v) => v + b)); return this; };
  Geo.prototype.cyl = function (cx, cy, cz, rad, h, col, seg, axis, sy) { // axis 'y'(기본) 또는 'x', sy=단면 세로 비율
    seg = seg || 24; sy = sy || 1; const P = [], N = [], I = [];
    const put = (u, v, w, nu, nv, nw) => { if (axis === 'x') { P.push(cx + w, cy + v, cz + u); N.push(nw, nv, nu); } else { P.push(cx + u, cy + w, cz + v); N.push(nu, nw, nv); } };
    for (let k = 0; k <= seg; k++) { const a = 2 * Math.PI * k / seg, u = Math.cos(a) * rad, v = Math.sin(a) * rad * sy; put(u, v, -h / 2, Math.cos(a), Math.sin(a), 0); put(u, v, h / 2, Math.cos(a), Math.sin(a), 0); }
    for (let k = 0; k < seg; k++) I.push(2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 1, 2 * k + 3, 2 * k + 2);
    for (const sgn of [-1, 1]) { const c0 = P.length / 3; put(0, 0, sgn * h / 2, 0, 0, sgn); for (let k = 0; k <= seg; k++) { const a = 2 * Math.PI * k / seg; put(Math.cos(a) * rad, Math.sin(a) * rad * sy, sgn * h / 2, 0, 0, sgn); } for (let k = 0; k < seg; k++) I.push(c0, c0 + 1 + k, c0 + 2 + k); }
    return this.add(P, N, col, I);
  };
  Geo.prototype.box = function (cx, cy, cz, w, h, d, col, rz) { // rz: z축 기울기
    const P = [], N = [], I = [], cr = Math.cos(rz || 0), sr = Math.sin(rz || 0), rot = (x, y) => [x * cr - y * sr, x * sr + y * cr];
    const F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (const [nx, ny, nz] of F) {
      const b = P.length / 3, ax = nx ? [0, 1, 0] : [1, 0, 0], ay = nz ? [0, 1, 0] : [0, 0, 1];
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const lx = (nx + ax[0] * u + ay[0] * v) * w / 2, ly = (ny + ax[1] * u + ay[1] * v) * h / 2, lz = (nz + ax[2] * u + ay[2] * v) * d / 2, [qx, qy] = rot(lx, ly), [mx, my] = rot(nx, ny);
        P.push(cx + qx, cy + qy, cz + lz); N.push(mx, my, nz);
      }
      I.push(b, b + 1, b + 2, b, b + 2, b + 3, b, b + 2, b + 1, b, b + 3, b + 2); // 양면(감기 방향 무관)
    }
    return this.add(P, N, col, I);
  };
  // 회전체: profile = [[반지름, 높이], …] 아래→위
  Geo.prototype.lathe = function (profile, col, seg) {
    seg = seg || 32; const P = [], N = [], I = [], n = profile.length;
    for (let i = 0; i < n; i++) {
      const [rr, y] = profile[i], a = profile[Math.max(0, i - 1)], b = profile[Math.min(n - 1, i + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1;
      for (let k = 0; k <= seg; k++) { const t = 2 * Math.PI * k / seg, c = Math.cos(t), sn = Math.sin(t); P.push(rr * c, y, rr * sn); N.push(dy / l * c, -dr / l, dy / l * sn); }
    }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = i * (seg + 1) + k, b = a + seg + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
    return this.add(P, N, col, I);
  };
  function arcadeButtonBrightness(button, time=0) {
    return !button.unlocked ? .45 : button.active ? .92 + .65 * (.5 + .5 * Math.sin(time * Math.PI * 1.4)) : .92;
  }
  function arcadeSelectionRingGeometry() {
    const g=new Geo();
    g.lathe([[1.22,.21],[1.25,.27],[1.31,.29],[1.37,.27],[1.40,.21],[1.37,.18],[1.25,.18],[1.22,.21]],[1,.86,.2,1],48);
    const halo=new Geo(),p=[],n=[],colors=[],indices=[];
    for(let k=0;k<=48;k++){const a=k*Math.PI/24;for(const [r,alpha] of [[1.16,0],[1.31,.42],[1.57,0]]){p.push(Math.cos(a)*r,.20,Math.sin(a)*r);n.push(0,1,0);colors.push(1,.8,.08,alpha);}if(k<48){const b=k*3;indices.push(b,b+3,b+1,b+1,b+3,b+4,b+1,b+4,b+2,b+2,b+4,b+5);}}
    return {core:{positions:new Float32Array(g.p),normals:new Float32Array(g.n),indices:new Uint32Array(g.i),colors:new Float32Array(g.c)},halo:{positions:new Float32Array(p),normals:new Float32Array(n),indices:new Uint32Array(indices),colors:new Float32Array(colors)}};
  }
  // Rounded solid strokes sit on each hole floor in world space.
  function roundNumberGeometry(number) {
    const paths={
      1:[[[-.18,-.32],[0,-.5],[0,.5]],[[-.2,.5],[.2,.5]]],
      2:[[[-.3,-.32],[-.22,-.46],[0,-.5],[.23,-.42],[.3,-.25],[.22,-.06],[-.28,.4],[-.3,.5],[.3,.5]]],
      3:[[[-.29,-.43],[0,-.5],[.25,-.4],[.29,-.22],[.16,-.06],[0,0],[.19,.04],[.3,.23],[.24,.42],[0,.5],[-.29,.42]]],
      4:[[[.18,.5],[.18,-.5],[-.3,.17],[.32,.17]]],
      5:[[[.29,-.5],[-.25,-.5],[-.29,-.02],[.08,-.07],[.27,.08],[.3,.28],[.18,.45],[-.03,.5],[-.29,.42]]],
      6:[[[.23,-.46],[0,-.5],[-.23,-.3],[-.3,.05],[-.27,.32],[-.08,.5],[.16,.46],[.3,.26],[.25,.04],[.06,-.06],[-.15,0],[-.29,.16]]],
      7:[[[-.31,-.5],[.31,-.5],[.04,0],[-.12,.5]]],
      8:[[[0,0],[-.23,-.13],[-.28,-.32],[-.15,-.48],[.1,-.5],[.27,-.35],[.23,-.14],[0,0],[-.26,.15],[-.29,.33],[-.13,.49],[.13,.49],[.29,.33],[.26,.15],[0,0]]]
    };
    const g=new Geo(),color=[1,.9,.65,1],radius=.07;
    for(const path of paths[number]||[]) {
      for(let i=0;i<path.length-1;i++) {
        const a=path[i],b=path[i+1],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz),p=[],n=[],idx=[];
        for(const q of [a,b])for(let k=0;k<=10;k++){const angle=k*Math.PI/5,c=Math.cos(angle),s=Math.sin(angle),nx=-dz/length*c,nz=dx/length*c;p.push(q[0]+radius*nx,.08+radius*s,q[1]+radius*nz);n.push(nx,s,nz);}
        for(let k=0;k<10;k++){idx.push(k,k+1,k+11,k+1,k+12,k+11,k,k+11,k+1,k+1,k+11,k+12);}
        g.add(p,n,color,idx);
      }
      for(const [x,z] of path)g.ball(x,.08,z,radius,color);
    }
    return {positions:new Float32Array(g.p),normals:new Float32Array(g.n),indices:new Uint32Array(g.i),colors:new Float32Array(g.c)};
  }
  // 파이널 보스 말(사용자 승인 시안: 크림 몸통·연분홍 띠·금 왕관). 높이 약 1.2, 원점 = 바닥 가운데. 반투명(알파 0.55)
  function bossPiece() {
    const A = 0.55, cream = [0.95, 0.9, 0.82, A], rose = [0.8, 0.48, 0.5, A], gold = [0.86, 0.67, 0.3, A], g = new Geo();
    g.lathe([[0, 0], [0.5, 0], [0.53, 0.05], [0.5, 0.12], [0.42, 0.14], [0.42, 0.2], [0.34, 0.23], [0.28, 0.28], [0.21, 0.5], [0.17, 0.72], [0.3, 0.74], [0.31, 0.79], [0.17, 0.81], [0, 0.81]], cream);
    g.lathe([[0.19, 0.64], [0.215, 0.66], [0.215, 0.7], [0.19, 0.72]], rose);
    g.ball(0, 0.94, 0, 0.17, cream);
    g.lathe([[0, 1.04], [0.15, 1.04], [0.17, 1.08], [0.17, 1.14], [0.13, 1.14], [0, 1.1]], gold);
    for (let k = 0; k < 5; k++) { const t = 2 * Math.PI * k / 5; g.ball(Math.cos(t) * 0.15, 1.19, Math.sin(t) * 0.15, 0.045, gold); }
    return g;
  }
  Geo.prototype.ball = function (cx, cy, cz, rad, col) {
    const P = [], N = [], I = [], S = 14, Rg = 8;
    for (let i = 0; i <= Rg; i++) for (let j = 0; j <= S; j++) { const th = Math.PI * i / Rg, ph = 2 * Math.PI * j / S, x = Math.sin(th) * Math.cos(ph), y = Math.cos(th), z = Math.sin(th) * Math.sin(ph); P.push(cx + x * rad, cy + y * rad, cz + z * rad); N.push(x, y, z); }
    for (let i = 0; i < Rg; i++) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j, b = a + S + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
    return this.add(P, N, col, I);
  };
  const C = { coral: [0.95, 0.52, 0.45, 1], yellow: [0.99, 0.84, 0.40, 1], sky: [0.50, 0.74, 0.92, 1], mint: [0.55, 0.84, 0.72, 1], cream: [0.97, 0.91, 0.80, 1] };
  // 부품: static(고정) / moving(움직이는 부분, 원점 = 회전 중심)
  function rideParts(id) {
    if (id === 'disco') {
      const base = new Geo().cyl(0, 0.25, 0, 2.05, 0.5, C.coral).cyl(0, 0.53, 0, 1.15, 0.08, C.cream);
      const mov = new Geo().cyl(0, 0, 0, 1.85, 0.26, C.yellow).cyl(0, 0.17, 0, 1.55, 0.06, C.cream).cyl(0, 0.75, 0, 0.18, 1.3, C.cream).ball(0, 1.5, 0, 0.32, C.coral);
      for (let k = 0; k < 10; k++) { const a = 2 * Math.PI * k / 10; mov.box(Math.cos(a) * 1.55, 0.36, Math.sin(a) * 1.55, 0.5, 0.42, 0.5, k % 2 ? C.sky : C.mint); }
      return { base, mov, pivot: [0, 0.78, 0] };
    }
    // 바이킹: A자 지지대 2개 + 꼭대기 축, 배(길이 x축)가 축에 매달려 좌우로 흔들림
    const base = new Geo();
    const cream = [1, .9, .72, 1], gold = [.87, .62, .23, 1], violet = [.59, .29, .77, 1], blue = [.22, .44, .76, 1];
    for (const z of [-1.15, 1.15]) for (const sx of [-1, 1]) base.box(sx * 1.05, 2.1, z, 0.22, 4.5, 0.22, cream, -sx * 0.45);
    base.cyl(0, 4.15, 0, 0.16, 2.6, gold, 12, 'x').box(0, 0.08, 0, 4.8, 0.16, 3.0, blue);
    // 배: 원점 = 축(위 4.15), 배는 축 아래 3.0
    const mov = new Geo().cyl(0, -3.0, 0, 0.95, 3.8, violet, 24, 'x', 0.62).box(0, -2.55, 0, 3.6, 0.12, 1.5, cream).ball(2.05, -2.5, 0, 0.36, gold).ball(-2.05, -2.5, 0, 0.32, gold);
    for (const z of [-0.55, 0.55]) mov.box(0, -1.5, z, 0.14, 3.0, 0.14, cream);
    return { base, mov, pivot: [0, 4.15, 0] };
  }
  // 움직임(아주 천천히가 아닌 놀이기구다운 속도): 디스코 = 빙글 돌며 들썩, 바이킹 = 좌우로 크게
  /* V1660 C: 디스코 팡팡 상판 자리(회전·기울기·튀기) — 받침 기둥 위 */
  /* V1776 C: 홈 팡팡캐논 — 북쪽(바다)을 보다가 14초 주기로 왼쪽·오른쪽 약 25° 천천히 살핌(끝에서 잠깐 머묾) */
function cannonLookMatrix(L) { const t = performance.now() / 1000, s = Math.sin(t * Math.PI * 2 / 14), y = L.yaw + 0.44 * Math.sign(s) * Math.pow(Math.abs(s), 0.6);
  return R.transform({ translation: [L.x, L.y, L.z], rotation: [0, Math.sin(y / 2), 0, Math.cos(y / 2)] }); }
function discoTopMatrix() { const D = root.MoleGame.Home3DLayout.DISCO, s = D.topS, h = D.tilt || 0, a = D.tiltDir || 0, y = D.yaw || 0;
    const ax = [Math.cos(a), 0, Math.sin(a)], qt = [ax[0] * Math.sin(h / 2), 0, ax[2] * Math.sin(h / 2), Math.cos(h / 2)], qy = [0, Math.sin(y / 2), 0, Math.cos(y / 2)];
    const q = [qt[3] * qy[0] + qt[0] * qy[3] + qt[1] * qy[2] - qt[2] * qy[1], qt[3] * qy[1] - qt[0] * qy[2] + qt[1] * qy[3] + qt[2] * qy[0], qt[3] * qy[2] + qt[0] * qy[1] - qt[1] * qy[0] + qt[2] * qy[3], qt[3] * qy[3] - qt[0] * qy[0] - qt[1] * qy[1] - qt[2] * qy[2]];
    return R.transform({ translation: [D.x, D.topY + (D.lift || 0), D.z], rotation: q, scale: [s, s, s] }); }
  function rideMotion(id, t) {
    if (id === 'disco') return { yaw: t * 0.9, lift: 0.14 * Math.abs(Math.sin(t * 2.4)), tilt: 0.06 * Math.sin(t * 1.3) };
    return { swing: 0.8 * Math.sin(t * 0.9) };
  }

  // ---------- WebGL ----------
  function labelWorld(model,item){
    if(!/^Sign_(shop|rhythm)$/.test(item.name))return item.world;
    const metrics=root.MoleGame.Home3DSigns.metrics(item.name.slice(5)),box=R.bounds(model,[item]);
    return R.multiply(item.world,R.transform({scale:[1,metrics.height/Math.max(.001,box.high[1]-box.low[1]),1]}));
  }
  const VS = `#version 300 es
uniform vec4 uObservatoryAxis;
precision highp float;
in vec3 aPosition;in vec3 aNormal;in vec4 aColor;in vec4 aJoints;in vec4 aWeights;in vec2 aUV;
uniform mat4 uVP,uModel;uniform mat3x4 uBones[56]; /* V2296 C: 뼈마다 4칸 → 3칸(마지막 줄은 늘 0,0,0,1) — 휴대폰 한도 256칸을 넘어 광장이 안 열리던 것 */uniform mat3 uNormal;uniform bool uSkin,uSea,uRhythmBars;uniform float uTime,uBarBase;uniform bool uNotes,uGlass;uniform float uGlassOpen;uniform vec4 uNoteGate,uCloth,uHem;uniform float uHairWind,uInflate,uHideTop;uniform bool uShrink;uniform float uLift,uHatShade;
uniform bool uSkyPass;uniform mat3 uSkyRay;uniform float uOutline;
uniform highp int uPlayerMaskPart;uniform highp uvec2 uFaceJoints;
out vec3 vWorld,vNormal;out vec4 vColor;out vec2 vUV;out float vRestY,vFaceDetail;
float seaH(vec2 p,float t){return .06*sin(.55*p.x+1.1*t)+.04*sin(.8*p.y-.9*t+1.3)+.02*sin(.37*(p.x+p.y)+1.7*t);}
void main(){
vFaceDetail=0.;
if(uSkyPass){
 vec2 corner=gl_VertexID==0?vec2(-1.,-1.):gl_VertexID==1?vec2(3.,-1.):vec2(-1.,3.);
 vWorld=uSkyRay*vec3(corner,1.);
 gl_Position=vec4(corner,1.,1.);
 return;
}
vRestY=aPosition.y;mat4 skin=mat4(1.);if(uSkin){mat3x4 b=uBones[int(aJoints.x)]*aWeights.x+uBones[int(aJoints.y)]*aWeights.y+uBones[int(aJoints.z)]*aWeights.z+uBones[int(aJoints.w)]*aWeights.w;skin=transpose(mat4(b[0],b[1],b[2],vec4(0.,0.,0.,aWeights.x+aWeights.y+aWeights.z+aWeights.w)));}vec3 P0=aPosition;
if(uPlayerMaskPart==1&&uSkin){
 for(int i=0;i<4;i++){
  uint joint=uint(aJoints[i]);
  vFaceDetail+=float((uFaceJoints[int(joint>>5u)]>>(joint&31u))&1u)*aWeights[i];
 }
}
if(uHatShade>.65){
 // Clear the narrow rear overlap under the band while the hat is seated.
 float rear=1.-smoothstep(-.86,-.74,P0.z);
 float centre=1.-smoothstep(.29,.52,abs(P0.x));
 float band=smoothstep(2.04,2.15,P0.y)*(1.-smoothstep(2.36,2.49,P0.y));
 P0.z+=.032*rear*centre*band*smoothstep(.65,.90,uHatShade);
}
if(uShrink){vec3 d=P0-vec3(0.,2.25,-.10);float r=length(d);vec3 q=d/vec3(.86,.53,.76);float rs=r/max(length(q),1e-4);float keep=mix(.243,.81,uLift);if(aPosition.y<2.55)keep=min(keep,.22);/* V1874 C 사용자: 뒤통수 대머리 대신 짧게(챙 높이까지만) *//* V1871·V1872 C 사용자: 뒤통수로 삐져나옴 → 모히칸 길이 전체 10%씩 두 번 줄임 *//* V1864 C 사용자: 가운데서 길이가 뚝 줄던 것 — 모자 뜨면 모히칸 전체가 같이 솟음 */P0=vec3(0.,2.25,-.10)+d/max(r,1e-4)*(rs+max(0.,r-rs)*keep*.9);}/* V1862 C 사용자: 모자 쓰면 모히칸 모두 짧게(모자 밖으로 안 나옴), 점프로 모자가 뜨면 이마·정수리만 원래 길이로 솟음(uLift 0→1), 뒤통수는 늘 짧게 *//* V1861 C 사용자: 밀짚모자 쓴 광장 두더지 모히칸 = 모자 밖으로 안 나오게 짧게(머리 위 털 길이 30%) */if(uHairWind>0.){float hw=smoothstep(.95,1.22,length(P0-vec3(0.,2.25,-.10)));P0+=vec3(sin(uTime*1.6+P0.y*2.2+P0.z*1.4),.35*sin(uTime*2.+P0.x*1.8),.6*sin(uTime*1.2+P0.x*1.5+P0.y))*.04*hw*uHairWind;}/* V2247 C 사용자: 파마가 징그럽게 꿀렁임 → 머리 중심에서 먼 가장자리만, 이웃 곱슬끼리 같이 천천히 살짝(바람에 휘날리듯) *//* V2241 C 사용자: 광장 두더지 모히칸·파마 머리가 바람에 조금 흩날림(머리 위쪽일수록 많이) */if(uInflate>5.){vec2 dI=P0.xz-vec2(0.,-.02);P0.xz+=dI/max(length(dI),.05)*(uInflate-10.)*smoothstep(1.15,1.45,P0.y)*(1.-smoothstep(1.85,1.95,P0.y));}/* V2251 C 사용자: 어른 두더지 걸을 때 팔 흔들면 조끼가 어깨에 파묻힘 → 조끼·도복 어깨 높이만 몸 바깥으로(밑단은 그대로). 10+값으로 망토 부풀리기와 구분(새 값 칸 안 늘림) */else if(uInflate>0.){vec2 dI=P0.xz-vec2(0.,-.02);P0.xz+=dI/max(length(dI),.05)*uInflate;}else if(uInflate<0.)P0.z+=uInflate;if(uHideTop>0.&&P0.y>uHideTop)P0=vec3(0.,1.4,0.);/* V2247 C: 이 높이 위(세이프 찬스 고글·끈)를 몸 안 한 점으로 모아 숨김 *//* V2246 C 사용자: 금테가 굵어짐 → 면 방향(안·밖 양쪽으로 벌어져 두꺼워짐) 대신 몸 중심에서 바깥으로 밀어 두께는 그대로·둘레만 길게. 등판 시계 그림(음수)은 크기 그대로 뒤로만 *//* V2242 C 사용자: 레벨이 오를 때마다 코스튬 옷(망토) 크기 키움 — 몸이 커져 옷을 뚫고 나오지 않게 */if(uCloth.w>0.){float w=pow(clamp((uHem.x-P0.y)/(uHem.x-uHem.y),0.,1.),1.3);vec2 rad=normalize(P0.xz-uHem.zw+vec2(1e-4)),L=uCloth.xz;float inw=dot(L,rad);if(inw<0.)L-=rad*inw;P0+=(vec3(L.x,uCloth.y,L.y)+vec3(rad.x,0.,rad.y)*max(0.,uCloth.y)*.8)*w;}/* V1860 C 사용자: 광장 주황 조끼 밑단 — 걷기·점프보다 늦게 따라옴 */vec4 p=uModel*skin*vec4(P0,1.);if(uOutline>0.&&!(aPosition.y>.54&&aPosition.y<.64&&aPosition.z>.15&&abs(aPosition.x)>.085))p.xyz+=normalize(uNormal*mat3(skin)*aNormal)*uOutline;/* 사용자: 수염(코 양옆)은 테두리 없음 *//* V2071 C: 목도리 두더지 NPC 분홍 테두리 껍데기(조금 부풀려 뒤에 그림) */if(uRhythmBars){float h=.68+.27*sin(uTime*.6981317008+aUV.x*4.*.9);p.y=uBarBase+(p.y-uBarBase)*h;}if(uGlass){float opened=clamp(uGlassOpen,0.,1.);opened=opened*opened*(3.-2.*opened);p.y-=2.40*opened;}
vec4 animatedColor=aColor;
if(uNotes){float side=dot(p.xz-uNoteGate.xy,uNoteGate.zw);if(abs(side)>1.25&&p.y>1.85){
 float phase=uTime*3.4+(side>0.?1.25:0.);
 float pulse=.5*(1.+.16*sin(phase)+.035*sin(phase*2.));
 float centre=sign(side)*1.664;
 p.xz+=uNoteGate.zw*(side-centre)*(pulse-1.);p.y=2.51+(p.y-2.51)*pulse;
 vec3 mint=vec3(.45,1.,.82),pink=vec3(1.,.56,.77),yellow=vec3(1.,.91,.45);
 float hue=mod(uTime/2.8+(side>0.?1.:0.),3.);float blend=smoothstep(0.,1.,fract(hue));
 animatedColor.rgb=hue<1.?mix(mint,pink,blend):(hue<2.?mix(pink,yellow,blend):mix(yellow,mint,blend));
}}
vWorld=p.xyz;vNormal=normalize(uNormal*mat3(skin)*aNormal);if(uSea){float e=.2;p.y+=seaH(p.xz,uTime);float hx=seaH(p.xz+vec2(e,0.),uTime)-seaH(p.xz-vec2(e,0.),uTime),hz=seaH(p.xz+vec2(0.,e),uTime)-seaH(p.xz-vec2(0.,e),uTime);vNormal=normalize(vec3(-hx/(2.*e),1.,-hz/(2.*e)));vWorld=p.xyz;}vColor=animatedColor;vUV=aUV;
 vec4 clip=uVP*p;
 if(uObservatoryAxis.w>0.0&&clip.w>0.15){
  // Align the projected centerline to its foot, preserving the tower's height and depth.
  vec4 axisAtHeight=uVP*vec4(uObservatoryAxis.x,p.y,uObservatoryAxis.y,1.0);
  if(axisAtHeight.w>0.15){
   float width=1.0-.13*smoothstep(.35,.95,abs(uObservatoryAxis.z));
   float lateral=clip.x/clip.w-axisAtHeight.x/axisAtHeight.w;
   float upright=(uObservatoryAxis.z+lateral*width)*clip.w;
   clip.x=mix(clip.x,upright,uObservatoryAxis.w);
  }
 }
 gl_Position=clip;}`;
  const FS = `#version 300 es
precision highp float;
uniform float uRhythmWaveOpacityLoss;
uniform bool uCandySign,uGlintOnly;uniform vec2 uCandyBand;uniform bool uEnergy,uRhythmSign,uTunnel,uGlass,uExtraNote;uniform vec3 uExtraNoteColor;uniform float uGateAge,uGlassOpen,uGateBase;
vec3 doorTint(float layer,float time){
 float phase=mod(layer+time/3.,3.);
 vec3 red=vec3(.98,.34,.30),orange=vec3(1.,.61,.23),yellow=vec3(1.,.88,.36);
 float blend=smoothstep(.75,1.,fract(phase));
 return phase<1.?mix(red,orange,blend):(phase<2.?mix(orange,yellow,blend):mix(yellow,red,blend));
}
vec4 portalColor(vec2 uv,float t){
  // Narrow physical guide lights: one slow inward pulse, with a front-to-back entry response.
  float travel=fract(t/5.5)*1.5-.25;
  float flow=exp(-pow((uv.x-travel)/.17,2.));
  float entry=uGateAge>=0.?exp(-pow((uv.x-(uGateAge*.95-.15))/.23,2.)):0.;
  float strength=clamp(.42+flow*.33+entry*.48,0.,1.);
  vec3 mint=vec3(.53,.96,.85),ivory=vec3(.94,1.,.97);
  return vec4(mix(mint,ivory,max(flow,entry)*.78),strength);
}
in vec3 vWorld,vNormal;in vec4 vColor;in vec2 vUV;in float vRestY,vFaceDetail;uniform float uHatShade,uLift;uniform bool uShrink;uniform vec4 uColor;uniform bool uIsland,uFloor,uSign,uSea,uShadowPass,uSkyPass,uCloud,uActor,uGlow,uTexBase;uniform float uTime;uniform vec3 uSun;uniform mat4 uShadowVP[5],uShadowVPM,uShadowVPN;uniform highp sampler2DArrayShadow uShadowS;uniform highp sampler2DShadow uShadowM,uShadowN;uniform vec4 uClouds[5];uniform sampler2D uTex;uniform vec3 uEye;uniform vec2 uPlayer;uniform float uFogK;layout(location=0) out vec4 frag;
uniform highp int uPlayerMaskPart;layout(location=1) out vec4 playerMask;
float vis(highp sampler2DShadow m,vec3 q,float px){float v=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)v+=texture(m,vec3(q.xy+vec2(i,j)*px,q.z-.004));return v/9.;}
float visZone(float zone,vec3 q,float px){float v=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)v+=texture(uShadowS,vec4(q.xy+vec2(i,j)*px,zone,q.z-.004));return v/9.;}
vec3 lproj(mat4 M,vec3 p){vec4 sp=M*vec4(p,1.);return sp.xyz/sp.w*.5+.5;}
bool inside(vec3 q){return q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.&&q.z<1.;}
float cloudVis(vec3 p){float v=1.;for(int i=0;i<5;i++){vec4 c=uClouds[i];float t=(c.y-p.y)/max(uSun.y,.2);vec2 q=p.xz+uSun.xz*t;float d=length((q-c.xz)/vec2(4.8,3.2))/c.w;v*=mix(.72,1.,smoothstep(.55,1.05,d));}return v;}
// Roughly the angular radius of the sun disc used by plazaSky.
float visibleSun(){
 return smoothstep(-.045,.045,uSun.y);
}
float redSunReflection(){
 return visibleSun()*(1.-smoothstep(.045,.20,uSun.y));
}
// Keep the mesh waves intact and raise the distant projection gradually.
vec2 plazaWaterPoint(vec3 ray){
 float down=max(.002,-ray.y);
 float distance=max(.05,uEye.y)/down;
 float rise=.12*smoothstep(42.,110.,distance*length(ray.xz)/uFogK);
 return uEye.xz+ray.xz*(max(.05,uEye.y-rise)/down);
}
vec2 plazaWaveSlope(vec2 surface,bool distant){
 const vec3 waves[6]=vec3[6](vec3(.90,.42,.45),vec3(-.55,.83,.62),
  vec3(.20,-.98,.85),vec3(-.94,-.33,1.4),vec3(.70,.71,2.1),vec3(-.15,.99,3.0));
 vec2 slope=vec2(0.);
 for(int i=0;i<6;i++){
  vec2 direction=normalize(waves[i].xy);
  float frequency=waves[i].z;
  float phase=dot(direction,surface)*frequency*1.3+uTime*sqrt(9.8*frequency)*.55+float(i)*1.7;
  float coverage=distant?1.-smoothstep(.75,3.14,fwidth(phase)):1.;
  slope+=direction*cos(phase)*(.117*coverage);
 }
 return slope;
}
vec3 plazaWaveNormal(vec2 slope){
 return normalize(vec3(-slope.x,1.,-slope.y));
}
vec3 plazaWaveLight(vec3 ray,vec3 normal,vec3 body){
 float skyHeight=clamp(reflect(ray,normal).y,0.,1.);
 vec3 sky=mix(vec3(.65,.83,.98),vec3(.36,.66,.94),skyHeight);
 float fresnel=.06+.94*pow(1.-max(0.,dot(normal,-ray)),5.);
 return mix(body,sky,fresnel);
}
uniform bool uEastTerrace;
uniform float uNpcRim; /* V2071 C 사용자: 목도리 두더지 NPC 윤곽 밝은 분홍 빛(숨쉬듯) */
uniform vec2 uTerraceCenter;
vec3 eastTerraceColor(vec3 ground) {
 float radius=length(vWorld.xz-uTerraceCenter);
 float edge=max(.004,.5*fwidth(radius));
 vec3 beige=vec3(.896,.768,.479), brown=vec3(.485,.361,.195), grass=vec3(.114,.423,.076);
 vec3 top=mix(beige,brown,smoothstep(3.05-edge,3.05+edge,radius));
 vec3 outside=mix(grass,ground,smoothstep(3.65,4.1,radius));
 return mix(top,outside,smoothstep(3.5-edge,3.5+edge,radius));
}
void plazaColor(){if(uShrink&&(uLift<.06||vRestY<2.42))discard;/* V1874 C 사용자: 뒤통수는 짧게 보이되(대머리 X) 모자 챙 아래로 내려가는 맨 아래 부분(높이 2.42 아래)만 뺌 — 모자 쓴 높이에서 밖으로 나오는 점 5개 이하 *//* V1873 C 사용자: 모자가 높이 떴다 내려올 때 뒤통수로 삐져나옴 → 머리 아래쪽(뒤통수) 모히칸은 모자가 거의 다 떴을 때만 *//* V1867 C 사용자: 그래도 뒤에 조금 나옴 → 모자가 충분히 뜨기 전엔 모히칸을 아예 안 그림 *//* V1867 C: 모자가 덜 떴을 때 모자 아랫선(+뜬 높이) 아래 머리카락은 안 그림 *//* V1866 C 사용자: 걸을 때 모자가 살짝 들썩이면 뒤통수 모히칸이 챙 밖으로 나오던 것 — 모자가 충분히 떠야(70%) 아래쪽을 보임 *//* V1862 C 사용자: 모자 아래 뒤통수로 삐져나오던 모히칸 덩어리만 지움(이마 쪽은 남김) */if(uGlass){
 if(vWorld.y<.144+uGateBase)discard;
 vec3 normal=normalize(vNormal),eye=normalize(uEye-vWorld);
 float fresnel=pow(1.-abs(dot(normal,eye)),4.);
 float trim=step(1.5,vColor.a),edge=min(vColor.a,1.);
 float daylight=.65+.25*abs(dot(normal,uSun));
 float reflection=pow(max(0.,dot(reflect(-uSun,normal),eye)),48.);
 vec3 tint=doorTint(vColor.b*2.,uTime);
 vec3 glass=tint*mix(1.,.72,edge)*daylight;
 glass=mix(glass,mix(tint,vec3(1.),.40),fresnel*.4)+vec3(.07)*reflection;
 vec3 frameBase=vec3(.94,.86,.69);
 vec3 frame=frameBase*(.60+.35*max(0.,dot(normal,uSun)))+vec3(.06)*reflection;
 frag=vec4(mix(glass,frame,trim),mix(mix(.085+fresnel*.18,.48,edge),1.,trim));return;
}if(uTunnel){float daylight=.65+.30*abs(dot(normalize(vNormal),uSun));vec3 frameBase=vec3(.94,.86,.69);frag=vec4(frameBase*daylight,.85);return;}if(uEnergy){frag=portalColor(vUV,uTime);return;}if(uShadowPass){frag=vec4(1.);return;}if(uNpcRim>0.)return;/* V2071 C: NPC 분홍 테두리 껍데기 색(밝기 숨쉬듯) */if(uGlow){frag=vec4(uExtraNote?uExtraNoteColor:vColor.rgb,vColor.a*(1.-uRhythmWaveOpacityLoss));return;}if(uCloud){vec3 cn=normalize(vNormal);float k=dot(cn,uSun)*.5+.5;vec3 c=mix(vec3(.82,.89,.98),vec3(1.,.99,.96),k)*mix(.9,1.,cn.y*.5+.5);float fog=smoothstep(40.,80.,length(uEye-vWorld)/uFogK);frag=vec4(mix(c,vec3(.45,.72,.94),fog*.6),1.);return;}if(uTexBase&&texture(uTex,vUV).a<.5)discard;/* V2240 C 사용자: 도복 마크 그림 — 투명한 곳 비움(소품 그림은 전부 불투명이라 영향 없음) */vec3 n=normalize(vNormal),base=uTexBase?pow(texture(uTex,vUV).rgb,vec3(1.35)):uColor.rgb*vColor.rgb;if(uEastTerrace)base=eastTerraceColor(base);float shadow=1.;
if(uSea){vec2 p=vWorld.xz;float t=uTime;vec3 V=normalize(uEye-vWorld),Ls=uSun;vec2 g=plazaWaveSlope(p,false);vec3 n=plazaWaveNormal(g);float d=min(length(p)-12.,length(p-vec2(0.,3.2))-13.6);vec3 deep=vec3(.05,.34,.64),shallow=vec3(.18,.69,.78),body=mix(shallow,deep,smoothstep(.5,9.,d));vec3 c=plazaWaveLight(-V,n,body);float sunSize=visibleSun(),warmth=redSunReflection();
float warmSpread=mix(230.,65.,sunSize);
float reflection=sunSize*pow(max(0.,dot(reflect(-Ls,n),V)),mix(180.,warmSpread,warmth));
c+=mix(vec3(1.,.97,.9),vec3(1.,.37,.16),warmth)*reflection*1.6;float foam=smoothstep(.9,0.,d)*(.6+.4*sin(d*6.-t*1.8+g.x*8.));c=mix(c,vec3(.96,.98,1.),clamp(foam,0.,1.)*.7);frag=vec4(clamp(c,0.,1.),1.);return;}
if(uSign){if(dot(n,uEye-vWorld)<0.)discard;vec4 signPixel=texture(uTex,vUV);if(signPixel.a<.5)discard;vec3 c=signPixel.rgb;
if(uRhythmSign){float mask=1.;
vec3 rainbow=.65+.35*cos(vec3(0.,2.1,4.2)+uTime*2.6+vUV.x*7.);float pulse=.85+.15*sin(uTime*4.+vUV.x*12.);
float shimmer=pow(max(0.,1.-abs(fract(vUV.x-uTime*.45)*2.-1.)),14.);c=mix(c,clamp(rainbow*pulse+shimmer*.22,0.,1.),mask*.9);}
if(uCandySign&&vUV.y>uCandyBand.x&&vUV.y<uCandyBand.y){float mx=max(c.r,max(c.g,c.b)),sat=mx-min(c.r,min(c.g,c.b));float mask=smoothstep(.22,.38,sat)*smoothstep(.5,.65,mx);/* V1731 C 사용자: 상점·두더지팡 = 리듬팡처럼 무지개 반짝, 게시판 제목 = 하얀 빛줄기가 지나감. 갈색 외곽선·흰 안선(채도 낮음)은 그대로 */
if(uGlintOnly){float gx=fract(uTime*.3)*1.8-.4,gl=smoothstep(.1,0.,abs(vUV.x+(vUV.y-uCandyBand.x)*.5-gx));c=mix(c,vec3(1.),mask*gl*.8);}else{
vec3 rainbow=.65+.35*cos(vec3(0.,2.1,4.2)+uTime*2.6+vUV.x*7.);float pulse=.85+.15*sin(uTime*4.+vUV.x*12.);float shimmer=pow(max(0.,1.-abs(fract(vUV.x-uTime*.45)*2.-1.)),14.);c=mix(c,clamp(rainbow*pulse+shimmer*.22,0.,1.),mask*.9);}}
float k=max(0.,(dot(n,uSun)+.4)/1.4);frag=vec4(c*(.86+.14*k),1.);return;}if(uFloor){/* V2302 C: 타일 경계를 화면 크기에 맞춰 매끈하게 + 얇은 줄눈 */vec2 tp=vWorld.xz/1.5,tw=max(fwidth(tp),vec2(1e-4)),tq=2.*(abs(fract((tp-.5*tw)*.5)-.5)-abs(fract((tp+.5*tw)*.5)-.5))/tw;float tile=.5-.5*tq.x*tq.y;base=mix(vec3(.99,.83,.56),vec3(.17,.23,.36),clamp(tile,0.,1.));vec2 te=abs(fract(tp+.5)-.5);float near=1.-smoothstep(.02,.09,max(tw.x,tw.y));vec2 gl2=1.-smoothstep(vec2(.010),vec2(.010)+tw*1.2,te),hl=(1.-smoothstep(vec2(.030),vec2(.030)+tw*1.2,te))-gl2;base*=1.-.34*near*max(gl2.x,gl2.y);base*=1.+.16*near*clamp(max(hl.x,hl.y),0.,1.);}else if(!uActor&&!uIsland&&!uSea&&!uCloud&&!uSign&&max(abs(vWorld.x),abs(vWorld.z))<15.2)base*=mix(.66,1.,smoothstep(-.05,.75,vWorld.y));/* V2302 C: 건물 아랫부분이 바닥과 닿는 곳을 살짝 어둡게 */float key=max(0.,(dot(n,uSun)+.4)/1.4);float fill=max(0.,dot(n,normalize(vec3(.8,.4,-.5))));vec3 lit=base*(vec3(.39,.40,.43)+key*.62+fill*vec3(.08,.10,.13));vec3 h=normalize(normalize(uEye-vWorld)+uSun);lit+=vec3(.04)*pow(max(0.,dot(n,h)),14.);vec3 pw=vWorld+n*(uIsland?.2:.14);/* V1811 C 사용자: 시작 구멍 안쪽 물결(자기 그림자 줄무늬) 제거 .06→.14 *//* 광장 0 · 동 1 · 서 2 · 남 3 · 북 4 (섬마다 제 그림자) */int zone=abs(pw.x)>24.?(pw.x>0.?1:2):abs(pw.z)>24.?(pw.z>0.?3:4):0;vec3 q=lproj(uShadowVP[zone],pw);if(inside(q))shadow=visZone(float(zone),q,1./1024.);if(!uActor){vec3 qm=lproj(uShadowVPM,pw);if(inside(qm))shadow=min(shadow,vis(uShadowM,qm,1./512.));vec3 qn=lproj(uShadowVPN,pw);if(inside(qn))shadow=min(shadow,vis(uShadowN,qn,1./512.));}
float daylight=smoothstep(0.,.13,uSun.y);
float moonlight=1.-smoothstep(-.18,.035,uSun.y);
lit*=mix(1.,mix(.62,1.,shadow)*cloudVis(vWorld),daylight);
lit*=mix(1.,mix(.48,1.,shadow),.7*moonlight);
vec3 displayColor=pow(clamp(lit,0.,1.),vec3(1./2.2));
if(!uActor&&!uFloor&&!uTexBase){
  // Score palette: clearer accent colors and warm cream in the highlights.
  float luminance=dot(displayColor,vec3(.2126,.7152,.0722));
  float warmth=smoothstep(.32,.82,luminance);
  vec3 accents=mix(vec3(luminance),displayColor,1.27);
  displayColor=clamp(accents+vec3(.10,.067,.018)*warmth,0.,1.);
}
displayColor*=1.-.45*uHatShade*smoothstep(2.30-.28*uHatShade,2.30,vRestY);/* V1864 C 사용자: 모자가 뜰수록 그림자가 위로 줄고 옅어짐(uHatShade 1=얹힘) *//* V1860 C 사용자: 밀짚모자 챙 아래 얼굴 그림자 */float fog=smoothstep(30.,150.,length(uEye-vWorld)/uFogK)*.3;frag=vec4(mix(displayColor,vec3(.45,.72,.94),fog),uColor.a*vColor.a);}
float plazaNight(){return 1.-smoothstep(-.14,.06,uSun.y);}
float plazaDusk(){return smoothstep(-.16,-.025,uSun.y)*(1.-smoothstep(.025,.23,uSun.y));}
float starHash(vec2 p){p.x=mod(p.x,264.);return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 skyGradient(vec3 ray){
 float y=clamp(ray.y,0.,1.);
 vec3 day=mix(vec3(.71,.85,.98),vec3(.29,.57,.88),smoothstep(0.,.72,y));
 vec3 night=mix(vec3(.059,.083,.165),vec3(.022,.037,.11),smoothstep(0.,.52,y));
 vec3 amber=mix(vec3(1.,.53,.28),vec3(.61,.36,.60),smoothstep(0.,.31,y));
 float toward=.35+.65*pow(max(0.,dot(normalize(vec3(ray.x,.001,ray.z)),normalize(vec3(uSun.x,.001,uSun.z)))),2.);
 return mix(mix(day,night,plazaNight()),amber,plazaDusk()*toward*(1.-smoothstep(.03,.48,y)));
}
// The sky pass and the outer edge of the sea mesh share this moving surface.
vec3 plazaFarSea(vec3 ray){
 float down=max(0.,-ray.y);
 vec3 horizon=skyGradient(normalize(vec3(ray.x,.001,ray.z)));
 float night=plazaNight();
 // Preserve the water silhouette while the sky above it keeps its smooth gradient.
 vec3 waterHorizon=horizon-vec3(.021,.014,.020)*night;
 vec3 deep=mix(vec3(.055,.31,.57),vec3(.027,.070,.145),night);
 float haze=1.-smoothstep(0.,.19,down);
 float atmosphere=mix(.12,mix(.90,1.,night),haze);
 vec3 water=mix(deep,waterHorizon,atmosphere);

 vec2 surface=plazaWaterPoint(ray);
 vec2 heading=normalize(ray.xz+vec2(.00001));
 vec2 slope=plazaWaveSlope(surface,true);
 vec3 normal=plazaWaveNormal(slope);
 vec3 flatWater=plazaWaveLight(ray,vec3(0.,1.,0.),deep);
 vec3 waveDetail=plazaWaveLight(ray,normal,deep)-flatWater;
 float detailFade=smoothstep(.002,.032,down);
 water+=waveDetail*mix(.24,.13,night)*detailFade;

 vec2 towardSun=normalize(uSun.xz+vec2(.00001));
 float sunSize=visibleSun();
 float spread=mix(230.,105.,sunSize)*mix(1.,.27,smoothstep(.004,.19,down));
 float reflection=pow(max(0.,dot(towardSun,heading)),spread);
 float reach=mix(.025,.28,sunSize);
 float lengthFade=1.-smoothstep(reach*.45,reach,down);
 float glints=smoothstep(-.35,.7,dot(slope,heading)*3.);
 water+=vec3(1.,.32,.13)*reflection*redSunReflection()*(.033+.105*glints)
  *smoothstep(.001,.011,down)*lengthFade;
 return clamp(water,0.,1.);
}
uniform vec2 uSkyViewport;
uniform vec2 uSkyLens;
uniform vec3 uSunDisc;
vec2 skyLensSource(vec2 displayed) {
 vec2 square=displayed*displayed;
 return displayed-uSkyLens*displayed*square*max(vec2(0.),1.-square);
}
float sunDiscAtPixel(){
 if(uSunDisc.z<=0.) return 0.;
 vec2 halfViewport=uSkyViewport*.5;
 vec2 source=gl_FragCoord.xy/halfViewport-1.;
 vec2 center=uSunDisc.xy;
 float radius=uSunDisc.z;
 if(any(greaterThan(abs((source-skyLensSource(center))*halfViewport),vec2(radius*1.5)))) return 0.;
 vec2 displayed=source;
 for(int i=0;i<3;i++){
  vec2 square=displayed*displayed;
  displayed-=(skyLensSource(displayed)-source)/(1.-uSkyLens*square*(3.-5.*square));
 }
 float distancePx=length((displayed-center)*halfViewport);
 return 1.-smoothstep(radius*.945,radius*1.055,distancePx);
}
vec3 plazaSky(vec3 ray){
 vec3 sky=skyGradient(ray);
 float night=plazaNight();
 float y=clamp(ray.y,0.,1.);
 vec2 grid=vec2((atan(ray.z,ray.x)/6.2831853+.5)*264.,asin(y)/1.5707963*150.);
 float pixelAngle=max(length(dFdx(ray)),length(dFdy(ray)));
 if(night>.03&&ray.y>0.){
  vec2 cell=floor(grid);
  float key=starHash(cell);
  vec2 center=.18+.64*vec2(starHash(cell+5.34),starHash(cell+13.82));
  float lon=((cell.x+center.x)/264.-.5)*6.2831853;
  float lat=((cell.y+center.y)/150.)*1.5707963;
  vec3 starDirection=vec3(cos(lat)*cos(lon),sin(lat),cos(lat)*sin(lon));
  float screenRadius=length(normalize(ray)-starDirection)/max(pixelAngle,1e-6);
  vec2 edge=min(gl_FragCoord.xy,uSkyViewport-gl_FragCoord.xy);
  float frameFade=smoothstep(.5,max(10.,uSkyViewport.y*.013),min(edge.x,edge.y));
  float fade=smoothstep(0.,.086,y)*smoothstep(.015,.58,night)*frameFade;
  float visible=step(.3625,starHash(cell+vec2(45.71,28.31)));
  float pulse=.5+.5*sin(uTime*mix(.37,.69,key)+key*91.4);
  float brightStar=step(.97,key);
  float glint=brightStar*pulse*pulse;
  float radius=mix(.47,.65,key)+.55*glint;
  float star=1.-smoothstep(radius-.32,radius+.27,screenRadius);
  float brightness=mix(mix(.31,.81,pow(key,1.6))*(.86+.14*pulse),.42+.68*glint,brightStar);
  float halo=(1.-smoothstep(.55,2.65,screenRadius))*.22*glint;
  vec3 color=mix(vec3(.81,.90,1.),vec3(1.,.96,.88),key);
  sky+=color*(star*brightness+halo)*fade*visible;
 }
 float dotSun=dot(ray,uSun);
 float disc=sunDiscAtPixel()*smoothstep(-.002,.002,ray.y);
 float halo=smoothstep(.977,.999,dotSun)*smoothstep(-.055,.04,uSun.y);
 vec3 light=mix(vec3(1.,.63,.30),vec3(1.,.965,.81),smoothstep(.03,.26,uSun.y));
 sky=clamp(mix(sky,light,disc)+light*halo*(.1+.19*plazaDusk()),0.,1.);
 return mix(plazaFarSea(ray),sky,smoothstep(-.001,.001,ray.y));
}
uniform int uObservatoryMaterial;
float lavaLight(vec3 q){
 float side=min(length(vec2(abs(q.z)-1.15,max(0.,abs(q.x-.2)-2.1))),length(q.xz-vec2(-1.9,0.)));
 return exp(-side*1.15)*exp(-max(0.,q.y)*.42)*(.90+.10*sin(uTime*2.3+q.x)*sin(uTime*3.7));
}
//LAVA{
/* V2342 C 사용자 '안쪽에 용암 흐르는 효과', '허접하게 만드네' → 게임기 뒤 넓은 폭포 + 양옆에 파인 용암 강 + 가운데 돌길 + 둘레에 비치는 빛 */
uniform highp sampler2D uNoise; /* 미리 만든 잡음 그림 256×256(R = 한 층, G = 다음 층) — 휴대폰 속도를 위해 계산 대신 읽음 */
vec2 lavaHash2(vec2 p){return texelFetch(uNoise,ivec2(p)&255,0).rg;}
float lavaNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return textureLod(uNoise,(i+f+.5)/256.,0.).r;}
float lavaCrack(vec2 p){vec2 g=floor(p),f=fract(p);float a=8.,b=8.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=vec2(x,y),h=lavaHash2(g+c);float d=length(c+.15+.7*h-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return b-a;}
vec3 lavaHeat(float h){vec3 c=mix(vec3(.10,.018,.012),vec3(.62,.05,.01),smoothstep(0.,.30,h));c=mix(c,vec3(1.,.33,.03),smoothstep(.25,.58,h));c=mix(c,vec3(1.,.70,.16),smoothstep(.55,.82,h));return mix(c,vec3(1.,.95,.66),smoothstep(.85,1.1,h));}
/* 바닥에서 용암 안쪽까지 거리(+ = 용암) */
float lavaBed(vec2 p){
 float z=abs(p.y),k=clamp((p.x+2.6)/5.2,0.,1.);
 float lane=mix(.72,.46,k)-length(vec2(p.x-mix(-2.6,2.6,k),z-mix(1.30,1.16,k)));
 lane=max(lane,min(p.x+3.2,-.95-p.x));
 vec2 d=abs(p-vec2(-.1,0.))-vec2(.84,1.0);float plinth=length(max(d,0.))+min(max(d.x,d.y),0.);
 float path=p.x>-.1?z-.60:9.;
 return min(lane,min(plinth,path))+(lavaNoise(p*2.7+5.)-.5)*.17;
}
float rockNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 v=textureLod(uNoise,(i.xy+vec2(37.,239.)*i.z+f.xy+.5)/256.,0.).rg;return mix(v.x,v.y,f.z);}
/* 사용자 '선명도도 올리고': 뭉개진 바위 그림 위에 결·패임을 그 자리에서 계산해 그림(가까이서도 선명), 얼룩진 색은 현무암 색으로 */
vec3 basalt(vec3 shaded,vec3 raw,vec3 n){
 vec3 w=vWorld;float away=length(uEye-w),near=1.-smoothstep(14.,34.,away),fine=1.-smoothstep(6.,15.,away);
 float big=rockNoise(w*1.7),mid=rockNoise(w*4.6+7.),h=big*.55+mid*.30;
 if(fine>.01)h+=rockNoise(w*13.+3.)*.15*fine;
 float ridge=1.-abs(rockNoise(w*vec3(1.5,1.1,1.5)+big*.9+31.)*2.-1.),cut=smoothstep(.955,.992,ridge)*smoothstep(.46,.62,rockNoise(w*.9+11.))*near;h-=cut*.14;
 vec3 dx=dFdx(w),dy=dFdy(w),c1=cross(dy,n),c2=cross(n,dx);float det=dot(dx,c1);
 vec3 grad=sign(det)*(dFdx(h)*c1+dFdy(h)*c2),bump=normalize(abs(det)*n-grad*.11*near);
 float lum=dot(shaded,vec3(.32,.50,.18));vec3 c=mix(shaded,lum*vec3(1.12,.97,.95),.72);
 c*=mix(1.,.80+.40*h,near)*(1.-.30*cut);
 c*=1.+clamp((dot(bump,uSun)-dot(n,uSun))*1.25,-.5,.7);
 c+=lum*.35*pow(max(0.,dot(bump,normalize(normalize(uEye-w)+uSun))),22.)*near;
 float vein=smoothstep(.20,.30,raw.r-raw.b)*step(.28,raw.r);if(w.x<-46.2&&abs(w.z)<2.6&&w.y<8.)vein=0.;
 if(vein>0.){float flow=rockNoise(vec3(w.xz*2.4,w.y*2.4+mod(uTime,900.)*.35));c=mix(c,lavaHeat(.30+.62*smoothstep(.25,.75,raw.r-raw.b)+.34*(flow-.4)),vein);}
 return c;
}
/* 사용자 '신비감을 줘야지': 돌길에 새긴 뱀 빛줄기(입구 → 게임기로 흐름)와 수정 빛 */
vec3 snakeRune(vec2 p){
 if(p.x<.75||p.x>5.3||abs(p.y)>.5)return vec3(0.);
 float amp=.22*smoothstep(5.3,4.6,p.x)*smoothstep(.7,1.2,p.x),y=p.y-amp*sin(p.x*3.1),slope=amp*3.1*cos(p.x*3.1),d=abs(y)/sqrt(1.+slope*slope);
 float head=length((p-vec2(5.12,amp*sin(5.12*3.1)))*vec2(.75,1.25))-.10;d=min(d+step(5.1,p.x),max(0.,head));
 float pulse=pow(.5+.5*sin(p.x*1.9+uTime*2.1),5.),scale=.72+.28*step(.35,fract(p.x*5.2));
 vec3 hue=mix(vec3(.30,.95,1.),vec3(.62,.38,1.),.5+.5*sin(p.x*1.3-uTime*.5));
 float core=1.-smoothstep(.016,.030,d),halo=exp(-d*15.);
 return hue*(core*scale*(.55+1.1*pulse)+halo*(.16+.42*pulse))+vec3(.8)*core*pulse*scale;
}
vec3 crystalLight(vec3 q){
 float a=length(q-vec3(3.5,.5,1.85)),b=length(q-vec3(3.5,.5,-1.85));
 return vec3(.34,.42,1.)*exp(-a*1.25)*(.8+.2*sin(uTime*1.3))+vec3(.55,.26,1.)*exp(-b*1.25)*(.8+.2*sin(uTime*1.3+2.));
}
vec3 lavaFlow(vec3 shaded){
 vec3 q=vWorld-vec3(-48.,1.98,0.),clean=texture(uTex,vUV).rgb,n=normalize(vNormal);
 /* V2343 C 사용자 '밖은 왜 해, 기존으로 복귀': 화산 겉면은 원래 그림 그대로 — 안쪽 벽(x > -2.9)과 뒤쪽 겉면(x < -3.26) 사이에서 자름 */
 if(q.x<-3.05||q.x>5.4||abs(q.z)>3.2||q.y>5.9||(q.x<1.6&&abs(q.z)>2.7))return shaded;
 float in3=(1.-smoothstep(2.5,3.6,q.x))*(1.-smoothstep(2.3,2.7,abs(q.z)))*(1.-smoothstep(4.9,5.9,q.y));
 vec3 rocky=mix(shaded,basalt(shaded,clean,n),in3);
 float t=mod(uTime,900.),floorK=step(q.y,.20)*step(.5,n.y),inner=floorK*(1.-smoothstep(3.0,3.7,q.x));
 /* 용암으로 덮이는 곳은 바위를 계산하지 않음(속도) */
 float bed=floorK>.5&&q.x<3.4?lavaBed(q.xz):-9.;
 if(bed>0.){
  vec3 view=normalize(vWorld-uEye);vec2 p=q.xz;
  /* 바닥보다 0.16 낮은 곳을 흐름 → 가장자리에 파인 벽이 보임 */
  vec2 deep=p+view.xz/max(.25,-view.y)*.16;float in2=lavaBed(deep);
  vec3 bank=vec3(.16,.075,.05)+vec3(.85,.20,.02)*smoothstep(-.20,0.,in2);
  float speed=mix(.50,.26,smoothstep(-2.,2.6,deep.x));
  vec2 f=vec2(deep.x-t*speed*.8,deep.y)*vec2(1.9,2.5);f+=(vec2(lavaNoise(deep*2.2+t*.10),lavaNoise(deep*2.2+vec2(8.,-t*.12)))-.5)*.9;
  float crack=lavaCrack(f),cool=lavaNoise(f*.55+3.),warm=smoothstep(2.9,-2.2,deep.x);
  float heat=(1.-smoothstep(.02,.34,crack))*.62+(1.-cool)*.34+warm*.22+(1.-smoothstep(.0,.16,in2))*.25;
  return mix(bank,lavaHeat(heat),smoothstep(-.015,.02,in2));
 }
 /* 폭포: 게임기 뒤로 넓게 한 줄기 — 식은 껍질이 갈라지며 묵직하게 내려옴 */
 float fall=-9.;vec3 melt=vec3(0.);
 if(floorK<.5&&q.x<1.35&&abs(q.z)<2.2){
  float ang=atan(q.z,1.4-q.x),w=1.-clamp(q.y/5.,0.,1.),wob=(lavaNoise(vec2(q.y*.9,q.z>0.?3.:13.))-.5)*.22;
 fall=min(mix(.50,.80,w)+wob-abs(ang),min((1.3-q.x)*.6,(4.9-q.y)*.5));
 if(fall>0.){
 vec2 g=vec2(ang*5.2,q.y*.95+t*.52);g+=(vec2(lavaNoise(g*1.3+t*.06),lavaNoise(g*1.3+9.))-.5)*.8;
 float crack=lavaCrack(g),streak=lavaNoise(vec2(ang*26.,q.y*.9+t*.8));
 float heat=(1.-smoothstep(.02,.42,crack))*.60+streak*.24+(1.-lavaNoise(g*.5+4.))*.26+(1.-smoothstep(0.,1.1,q.y))*.24+(1.-smoothstep(0.,.07,fall))*.20;
  melt=lavaHeat(heat);if(fall>.035)return melt;
 }}
 shaded=rocky;
 /* 그림에 찍혀 있던 용암 얼룩을 지우고 판석으로 */
 vec2 tile=q.xz*vec2(1.15,1.35)+2.3;float joint=lavaCrack(tile);
 vec3 slab=vec3(.235,.185,.175)*(.66+.50*lavaNoise(q.xz*7.)+.22*lavaNoise(q.xz*21.))*mix(.42,1.,smoothstep(.015,.07,joint));
 float red=smoothstep(.08,.20,clean.r-clean.b)*(1.-floorK)*in3;
 vec3 rock=mix(mix(shaded,slab,inner),vec3(.085,.055,.055)*(.6+.9*rockNoise(vWorld*4.)),red);
 vec3 lit=rock+(rock*1.1+.035)*vec3(1.75,.46,.10)*lavaLight(q)*max(in3,inner)+(rock*1.5+.03)*crystalLight(q)*1.1*step(1.6,q.x);
 if(bed>-9.||floorK>.5)lit+=step(bed,-.02)*snakeRune(q.xz)+vec3(.95,.24,.03)*exp(bed*9.)*.55;
 else if(q.x<1.6&&fall<=0.)lit+=in3*vec3(.95,.22,.03)*exp(max(fall,-3.)*20.)*.40;
 return fall>0.?mix(lit,melt,smoothstep(0.,.035,fall)):lit;
}
//}LAVA
uniform vec3 uCameraObstacle;
uniform vec4 uCameraObstacleBounds;
uniform vec2 uCameraObstacleForward;
uniform bool uNearbySurfacePass;
bool isNearbySurface(){
 if(uShadowPass||uCameraObstacle.z>=1.||uActor||uFloor||uSea||uCloud)return false;
 vec2 p=vWorld.xz-uCameraObstacle.xy, f=uCameraObstacleForward;
 vec2 local=vec2(dot(p,vec2(f.y,-f.x)),dot(p,f))/uCameraObstacleBounds.xy;
 return abs(local.x)<=1.&&abs(local.y)<=1.&&vWorld.y<=uCameraObstacleBounds.z&&vWorld.y>=uCameraObstacleBounds.w;
}
uniform vec3 uObservatoryOrigins[4], uObservatoryDirections[4];
float observatoryLight(vec3 normal) {
 float light=0.;
 for(int i=0;i<4;i++){
  vec3 ray=vWorld-uObservatoryOrigins[i];
  float distanceSquared=max(dot(ray,ray),.01);
  vec3 direction=ray*inversesqrt(distanceSquared);
  float cone=smoothstep(.78,.96,dot(direction,uObservatoryDirections[i]));
  float facing=max(0.,dot(normal,-direction));
  light+=cone*facing*2.7/(1.+.14*distanceSquared);
 }
 return min(light,1.);
}
void paintScene(){
 if(uSkyPass){frag=vec4(plazaSky(normalize(vWorld)),1.);return;}
 if(isNearbySurface()!=uNearbySurfacePass)discard;
 if(uNearbySurfacePass&&!gl_FrontFacing)discard;
 plazaColor();
 if(uNearbySurfacePass)frag.a*=uCameraObstacle.z;
 if(uShadowPass||uGlow||uEnergy)return;
 float night=plazaNight();
 if(uSign){frag.rgb=mix(frag.rgb,min(vec3(1.),frag.rgb*1.19+vec3(.035)),night);return;}
 vec3 color=frag.rgb;
 vec3 dark=color*vec3(.34,.44,.68)+vec3(.018,.028,.056);
 frag.rgb=mix(color,dark,night);
 frag.rgb=mix(frag.rgb,frag.rgb*vec3(1.12,.98,.89),plazaDusk()*(1.-night*.45));
 if(uCloud&&night>.001){
  vec3 ray=normalize(vWorld-uEye);
  float heightFade=smoothstep(.035,.28,ray.y);
  float cloudLight=smoothstep(.45,.95,color.r);
  vec3 cloudNight=skyGradient(ray)+vec3(.013,.017,.028)*cloudLight*mix(.25,1.,heightFade);
  frag.rgb=mix(frag.rgb,cloudNight,night*mix(1.,.80,heightFade));
 }
 if(uObservatoryMaterial==1&&night>.001){
  float light=observatoryLight(normalize(vNormal))*night;
  frag.rgb=clamp(frag.rgb+vec3(1.,.82,.56)*(.10+.56*color)*light,0.,1.);
 }
 //LAVA{
 if(uObservatoryMaterial==3) frag.rgb=lavaFlow(frag.rgb);
 //}LAVA
 if((uActor||uObservatoryMaterial==4)&&distance(vWorld.xz,vec2(-47.,0.))<4.&&vWorld.y<6.5){ /* 용암 빛이 두더지·게임기에 비침 */
  vec3 q=vWorld-vec3(-48.,1.98,0.),nn=normalize(vNormal);float k=lavaLight(q)*(.45+.55*abs(nn.z)+.35*max(0.,-nn.y)+.35*max(0.,-nn.x));
  frag.rgb+=(frag.rgb*.8+.06)*vec3(1.35,.36,.05)*k;
 }
 if(uObservatoryMaterial==2) frag.rgb=mix(frag.rgb,vec3(1.,.84,.56),night*.94);
 if(uSea){
  vec3 ray=normalize(vWorld-uEye);
  float fog=smoothstep(29.,48.,length((vWorld-uEye).xz)/uFogK);
  frag.rgb=mix(frag.rgb,plazaFarSea(ray),fog);
 }
}
void main(){
 paintScene();
 if(uNpcRim>0.)frag=vec4(mix(vec3(.93,.20,.58),vec3(1.,.46,.76),(uNpcRim-.7)/.3),1.); /* V2324 C 사용자: 목도리 두더지 빛은 늘 분홍 — 밤 색(파랑)을 안 입힘 */
 bool protectedPixel=uPlayerMaskPart!=0||uNpcRim>0.;
 bool castsOutline=uPlayerMaskPart==1&&vFaceDetail<.5;
 playerMask=vec4(float(castsOutline),float(protectedPixel),0.,clamp(frag.a,0.,1.));
}
`;

  const SHADOW_ZONES = [{ x: 0, z: 0, island: null }, { x: 48, z: 0, island: 'east' }, { x: -48, z: 0, island: 'west' }, { x: 0, z: 48, island: 'south' }, { x: 0, z: -48, island: 'north' }];
  function create(canvas) {
    const rhythmSite = root.MoleGame.Home3DLayout.SITES.find(s => s.id === 'rhythm');
    const rhythmDistance = Math.hypot(rhythmSite.x, rhythmSite.z);
    const rhythmFrontX = -rhythmSite.x / rhythmDistance, rhythmFrontZ = -rhythmSite.z / rhythmDistance;
    const cameraObstacles = plazaCameraObstacles(root.MoleGame.Home3DLayout);
    let rhythmWaveEmitters = [];
    const rhythmRingColors = [[.34, .76, 1], [1, .44, .78]];
    let boardPanels = [], boardTex = {}, props = [], boat = [], smoke = [], smokeBall = null, arcade = null, boss = null, modeBtn = [], roundNumbers = [], glowDisc = [], glowHalo = [], waveRings = [], contactShades = [], ember = null, crystals = null, noiseTex = null, lavaProgram = null, lavaKept = null, LU = null, screenTex = null, screenCanvas = null; // 두더지팡 게임기: 구멍 빛·구멍 두더지·화면 글자
    let bossRipple = null;
    const HAT_SEAT = R.transform({ translation: [0, -0.07, 0] }); // 첫 시작 화면 전용: 모자 0.07 아래
    let gl, program, U, A, hatState = {}, hairState = {}, hatLiftN = 0, wornInflate = 0, vestPuff = 0, portraitAdj = 0, gogglesOff = false,hatShadeK = 1, clothState = null, environment = [], actor = [], growMole = null, arcadeRig = null, portraitFB = null, portraitAt = -1, rig = null, smileFace = null, vp = null, signs = null, size = null, seaMesh = null, shadowS = null, shadowM = null, clouds = [], rides = [], staticAt = -9, staticVP = null, staticZone = -1, staticRush = 5, staticLoaded = 0, doorOpen = 0, doorAt = null, rhythmTunnel = null, rhythmField = null, extraNotes = null, gateEntryAt = -Infinity, gateNear = false, glassOpen = 0, glassAt = null, vestLift = null, npc = null, shadowN = null;
    /* V2062 C 사용자: 목도리 두더지(어른) NPC — 광장 두더지(청소년)보다 1.2배, 3분 걷기·1분 쉬기 반복. 광장 둘레 원을 따라 걸음 */
    let undressed = null, dressId = 0;
    const NPC_GLB = 'assets/home3d/npc-muffler-mole-v2062.glb', NPC_S = 2.7 /* 모델 키 1.0 × 2.7 = 광장 두더지(2.88 × 0.65) × 1.44 (V2063 C 사용자: 1.2배 더 크게) */, NPC_WALK = 180, NPC_REST = 60, NPC_SPEED = 0.8, NPC_BLOCK = 1.3 /* 두 두더지 몸 반지름 합(커진 몸에 맞춤) */, NPC_CAM = 6.5 /* 카메라와 이 거리보다 가까워지지 않음(화면에 일정 크기 이하) */;
    let npcEye = null; /* 지난 프레임 카메라 위치 */
    function npcRadius() { const L = root.MoleGame.Home3DLayout; for (let r = 12; r >= 3; r -= 0.5) { let ok = true; for (let k = 0; k < 90 && ok; k++) { const a = k / 90 * Math.PI * 2; ok = L.allowed(Math.sin(a) * r, Math.cos(a) * r) && L.allowed(Math.sin(a) * (r + 0.6), Math.cos(a) * (r + 0.6)) && L.allowed(Math.sin(a) * (r - 0.6), Math.cos(a) * (r - 0.6)); } if (ok) return r; } return 3; }
    /* V2062 C 사용자: 랜덤으로 걷기 — 갈 수 있는 곳 중 아무 지점을 골라 곧게 걸어가고, 닿으면 다음 지점 */
    function npcTarget(x, z) {
      const L = root.MoleGame.Home3DLayout;
      for (let k = 0; k < 40; k++) {
        const a = Math.random() * Math.PI * 2, r = 2.5 + Math.random() * 11, tx = Math.sin(a) * r, tz = Math.cos(a) * r, d = Math.hypot(tx - x, tz - z);
        if (d < 3 || !L.allowed(tx, tz)) continue;
        let ok = true; for (let s = 1; s <= 20 && ok; s++) { const u = s / 20, px = x + (tx - x) * u, pz = z + (tz - z) * u; ok = L.allowed(px, pz) && (!npcEye || Math.hypot(px - npcEye[0], pz - npcEye[2]) > NPC_CAM || Math.hypot(px - npcEye[0], pz - npcEye[2]) > Math.hypot(x - npcEye[0], z - npcEye[2])); } /* 카메라 쪽으로 다가가는 길은 고르지 않음 */
        if (ok) return { x: tx, z: tz };
      }
      return null;
    }
    function updateNpc() {
      if (!npc) return;
      const now = performance.now() / 1000, cyc = NPC_WALK + NPC_REST, dt = Math.min(0.1, Math.max(0, now - (npc.at || now))); npc.at = now;
      if (npc.x === undefined) { const t = npcTarget(0, npc.r) || { x: 0, z: npc.r }; npc.x = t.x; npc.z = t.z; npc.h = 0; npc.goal = null; }
      let moving = false;
      if (now % cyc < NPC_WALK) {
        if (!npc.goal) npc.goal = npcTarget(npc.x, npc.z);
        if (npc.goal) {
          const dx = npc.goal.x - npc.x, dz = npc.goal.z - npc.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz);
          let turn = ((want - npc.h + Math.PI * 3) % (Math.PI * 2)) - Math.PI; npc.h += Math.max(-2.5 * dt, Math.min(2.5 * dt, turn)); /* 천천히 돌아섬 */
          if (Math.abs(turn) < 0.6) { const st = Math.min(d, NPC_SPEED * dt), nx = npc.x + dx / d * st, nz = npc.z + dz / d * st;
            /* 사용자: 두더지끼리 통과 금지 — 주인공이 앞을 막으면 멈춰 기다리고, 오래 막히면 다른 곳으로 */
            const pv = lastView, blocked = pv && Math.hypot(nx - pv.x, nz - pv.z) < NPC_BLOCK && Math.hypot(nx - pv.x, nz - pv.z) < Math.hypot(npc.x - pv.x, npc.z - pv.z);
            /* 사용자: 카메라 정면으로 와서 화면에 너무 크게 보이면 방향 바꾸기 — 카메라에서 NPC_CAM 안으로 다가오면 다른 곳으로 */
            const ce = npcEye, nearCam = ce && Math.hypot(nx - ce[0], nz - ce[2]) < NPC_CAM && Math.hypot(nx - ce[0], nz - ce[2]) < Math.hypot(npc.x - ce[0], npc.z - ce[2]);
            if (nearCam) { npc.goal = null; npc.wait = 0; }
            else if (!blocked) { npc.x = nx; npc.z = nz; npc.wait = 0; } else if ((npc.wait = (npc.wait || 0) + dt) > 1.5) { npc.goal = null; npc.wait = 0; } }
          moving = true;
          if (d < 0.3) npc.goal = null;
        }
      }
      const y = root.MoleGame.Home3DLayout.groundHeight(npc.x, npc.z);
      npc.worlds = R.pose(npc.rig, moving ? 'Walk' : 'Idle', now, true);
      npc.inst = R.transform({ translation: [npc.x, y, npc.z], rotation: [0, Math.sin(npc.h / 2), 0, Math.cos(npc.h / 2)], scale: [NPC_S, NPC_S, NPC_S] });
      npc.y = y;
    }
    /* 그림자 칸에도, 화면에도 같은 모습으로 그림(주인공 두더지와 같은 방식) */
    let loadingView = false; /* V2104 C 사용자: 첫 로딩 화면 동안 목도리 두더지·구름 안 그림 */
    function drawNpc(shadowDrawing = false) {
      if (loadingView) return;
      if (!npc || !npc.worlds) return;
      const parts = npc.parts.filter((m) => m.texBase).map((m) => [m, R.multiply(npc.inst, npc.worlds[m.node]), R.palette(npc.rig, npc.worlds, m.node)]);
      if (!shadowDrawing) { /* V2071 C 사용자: 특별 NPC = 밝은 분홍 테두리 — 조금 부풀린 뒷면만 먼저 그려 몸 밖 윤곽에만 보임, 2초 주기로 밝아졌다 어두워짐 */
        { const pulse = .5 + .5 * Math.sin(performance.now() / 1000 * Math.PI); gl.uniform1f(U.NpcRim, .7 + .3 * pulse); gl.uniform1f(U.Outline, .055 + .045 * pulse); } /* V2076 C 사용자: 빛나는 효과 약함 → 밝기(진분홍↔밝은 분홍)·두께 함께 숨쉬듯 */
        gl.depthMask(false); /* 깊이 기록 안 함 → 뒤에 그리는 몸이 안쪽(머리카락 홈 등)을 전부 덮고 몸 밖 윤곽만 남음 */
        for (const [m, w, b] of parts) draw(m, w, b, true);
        gl.depthMask(true); gl.uniform1f(U.NpcRim, 0); gl.uniform1f(U.Outline, 0);
      }
      for (const [m, w, b] of parts) draw(m, w, b, true);
    }
    let retired = false, lastView, plazaStars = null, volcanoSmoke = null;
    let lens = null, lensTarget = null, lensUnavailable = false;
    let lastObservatoryFrame = null, viewWipe = null;
    const observatorySite = root.MoleGame.Home3DLayout.SITES.find((site) => site.id === 'cheomseongdae');
    const cornerLights = observatoryLights(observatorySite);
    const lightPlacements = cornerLights.map((light) => ({
      base: R.transform({ translation: light.base }),
      head: R.transform({ translation: light.head, rotation: light.rotation })
    }));
    let lightBase, lightHead, lightLens;
    const resetSize = () => { size = null; };
    /* V1877 C 사용자: 광장이 흐림(1.25배 고정) → 2배부터 그리고 fps 가 50 아래면 0.25씩 낮춤, 여유(57+)가 길게 이어지면 다시 올림. 낮춘 단계 위로는 30초 동안 안 올림 */
    /* V2302 C 사용자 '선명도는 팡팡캐논 기준' → 팡팡캐논과 같은 단계(2.5배로 시작, 여유 있으면 휴대폰 화면 그대로 3배, 느리면 한 칸씩 내림) */
    const LEVELS = [1.25, 1.5, 1.75, 2, 2.5, 3], tight = !!root.MoleGame?.Home3DRenderer?.gpuTight, RES = { cap: tight ? 2 : 2.5, min: 1.25, max: tight ? 2 : 3, last: 0, frames: 0, time: 0, good: 0, blockAbove: 9, blockUntil: 0 };
    function adaptRes() {
      const t = performance.now(), dt = RES.last ? t - RES.last : 0; RES.last = t;
      if (!dt || dt > 120) return; /* 멈췄다 다시 그릴 때는 재지 않음 */
      RES.frames++; RES.time += dt; if (RES.time < 2000) return;
      const fps = RES.frames * 1000 / RES.time; RES.frames = 0; RES.time = 0;
      if (fps < 50 && RES.cap > RES.min) { RES.blockAbove = RES.cap; RES.blockUntil = t + 30000; RES.cap = LEVELS[Math.max(0, LEVELS.indexOf(RES.cap) - 1)]; RES.good = 0; size = null; }
      else if (fps >= 57) { const up = LEVELS[LEVELS.indexOf(RES.cap) + 1]; if (++RES.good >= 3 && up && RES.cap < (root.devicePixelRatio || 1) && (up < RES.blockAbove || t > RES.blockUntil)) { RES.cap = up; RES.good = 0; size = null; } }
      else RES.good = 0;
    }
    const observer = root.ResizeObserver ? new root.ResizeObserver(resetSize) : null;
    if (observer) observer.observe(canvas); else root.addEventListener('resize', resetSize);
    function active() { return !retired && !!gl && !gl.isContextLost(); }
    function shader(type, src) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
      return s;
    }
    function setup() {
      gl = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'low-power' });
      if (!gl) throw Error('WebGL2 unavailable');
      program = gl.createProgram();
      gl.attachShader(program, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FS.replace(/\/\/LAVA\{[\s\S]*?\/\/\}LAVA/g, ''))); // 용암 계산은 화산만 그리는 lavaProgram 에만(광장 속도)
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      U = {}; for (const k of ['HatShade', 'HairWind', 'Inflate', 'HideTop','Cloth', 'Hem', 'Shrink', 'Lift', 'CandySign', 'CandyBand', 'GlintOnly', 'VP', 'Model', 'Bones', 'Normal', 'Skin', 'Color', 'Floor', 'Sign', 'Tex', 'Eye', 'Player', 'Sea', 'Time', 'Sun', 'ShadowVP', 'ShadowS', 'ShadowM', 'ShadowPass', 'SkyPass', 'SkyRay', 'Cloud', 'Actor', 'ShadowVPM', 'ShadowVPN', 'ShadowN', 'Clouds', 'FogK', 'Glow', 'RhythmWaveOpacityLoss', 'TexBase', 'Energy', 'RhythmBars', 'BarBase', 'RhythmSign', 'Tunnel', 'Glass', 'GlassOpen', 'GateBase', 'GateAge', 'Notes', 'NoteGate', 'ExtraNote', 'ExtraNoteColor', 'Island', 'CameraObstacle', 'CameraObstacleBounds', 'CameraObstacleForward']) U[k] = gl.getUniformLocation(program, 'u' + k);
      A = {}; for (const k of ['Position', 'Normal', 'Color', 'Joints', 'Weights', 'UV']) A[k] = gl.getAttribLocation(program, 'a' + k);
      U.ObservatoryMaterial = gl.getUniformLocation(program, 'uObservatoryMaterial');
      U.ObservatoryAxis = gl.getUniformLocation(program, 'uObservatoryAxis');
      U.SkyViewport = gl.getUniformLocation(program, 'uSkyViewport');
      U.NearbySurfacePass = gl.getUniformLocation(program, 'uNearbySurfacePass');
      U.EastTerrace = gl.getUniformLocation(program, 'uEastTerrace');
      U.NpcRim = gl.getUniformLocation(program, 'uNpcRim');
      U.Outline = gl.getUniformLocation(program, 'uOutline');
      U.PlayerMaskPart = gl.getUniformLocation(program, 'uPlayerMaskPart');
      U.FaceJoints = gl.getUniformLocation(program, 'uFaceJoints');
      /* V2342 C: 화산 전용 프로그램 — 같은 셰이더 + 용암. 장면 값은 본 프로그램에 넣은 마지막 값을 그대로 옮겨 씀 */
      lavaKept = new Map(); LU = null;
      for (const k in U) if (U[k]) U[k].k = k;
      for (const m of ['uniform1i', 'uniform1f', 'uniform2f', 'uniform3f', 'uniform4f', 'uniform2fv', 'uniform3fv', 'uniform4fv', 'uniformMatrix3fv', 'uniformMatrix4fv']) { const raw = WebGL2RenderingContext.prototype[m], kept = lavaKept; gl[m] = function (l, ...a) { if (l && l.k) kept.set(l.k, [raw, a]); raw.call(gl, l, ...a); }; }
      lavaProgram = gl.createProgram(); gl.attachShader(lavaProgram, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(lavaProgram, shader(gl.FRAGMENT_SHADER, FS));
      for (const k in A) if (A[k] >= 0) gl.bindAttribLocation(lavaProgram, A[k], 'a' + k);
      gl.linkProgram(lavaProgram);
      gl.useProgram(program); gl.uniform1i(U.ShadowS, 1); gl.uniform1i(U.ShadowM, 2); gl.uniform1i(U.ShadowN, 3); /* V2148 C 사용자: 그림자 그림 연결 번호를 처음부터 정해 둠 — 켜진 직후 하늘 그리기에서 평면·그림자 그림이 같은 0번에 꽂혀 브라우저가 건너뛰던 오류(GL_INVALID_OPERATION) 없앰 */
      U.TerraceCenter = gl.getUniformLocation(program, 'uTerraceCenter');
      gl.uniform2f(U.TerraceCenter, observatorySite.x, observatorySite.z);
      U.SkyLens = gl.getUniformLocation(program, 'uSkyLens');
      U.SunDisc = gl.getUniformLocation(program, 'uSunDisc');
      gl.uniform3fv(gl.getUniformLocation(program, 'uObservatoryOrigins[0]'), new Float32Array(cornerLights.flatMap((light) => light.origin)));
      gl.uniform3fv(gl.getUniformLocation(program, 'uObservatoryDirections[0]'), new Float32Array(cornerLights.flatMap((light) => light.direction)));
      gl.enable(gl.DEPTH_TEST);
      // 해 쪽에서 본 깊이 지도: 섬·건물(1초마다 1024) / 두더지·구름(매 프레임 512) — 저사양 대비
      const depthMap = (n, layers = 0) => {
        const kind = layers ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, tex = gl.createTexture(); gl.bindTexture(kind, tex);
        if (layers) gl.texImage3D(kind, 0, gl.DEPTH_COMPONENT24, n, n, layers, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
        else gl.texImage2D(kind, 0, gl.DEPTH_COMPONENT24, n, n, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(kind, k, v);
        const fbs = Array.from({ length: layers || 1 }, (_, layer) => {
          const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
          if (layers) gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, tex, 0, layer);
          else gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
          gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); if (layers) gl.clear(gl.DEPTH_BUFFER_BIT);
          return fb;
        });
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        return { tex, fb: fbs[0], fbs, n };
      };
      shadowS = depthMap(1024, 5); shadowM = depthMap(512); shadowN = depthMap(512); /* V2062 C: 목도리 두더지 그림자(주인공과 같은 방식) */
    }
    function releaseLensTarget() {
      if (!lensTarget) return;
      gl.deleteFramebuffer(lensTarget.framebuffer);
      gl.deleteTexture(lensTarget.color);
      gl.deleteTexture(lensTarget.mask);
      gl.deleteTexture(lensTarget.depth);
      gl.deleteProgram(lensTarget.program);
      lensTarget = null;
    }
    function prepareLensTarget(width, height) {
      if (lensUnavailable) return null;
      if (lensTarget?.width === width && lensTarget.height === height) return lensTarget;
      try {
        if (!lensTarget) {
          const program = gl.createProgram();
          lensTarget = { program, framebuffer: gl.createFramebuffer(), color: gl.createTexture(), mask: gl.createTexture(), depth: gl.createTexture() };
          const vertex = shader(gl.VERTEX_SHADER, `#version 300 es
            out vec2 screenPosition;
            void main() {
              screenPosition = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2.0 - 1.0;
              gl_Position = vec4(screenPosition, 0.0, 1.0);
            }`);
          const fragment = shader(gl.FRAGMENT_SHADER, `#version 300 es
            precision highp float;
            in vec2 screenPosition;
            uniform sampler2D uScene;
            uniform sampler2D uMask;
            uniform highp sampler2D uDepth;
            uniform sampler2D uOutgoing;
            uniform vec2 uStrength;
            uniform vec4 uOutlineBounds,uArcadeOutlineBounds;
            uniform vec2 uOutlineStep,uDepthPlane;
            uniform bool uOutlinePlayer;
            uniform float uWipeProgress;
            out vec4 color;
            float viewDepth(vec2 uv) {
              return uDepthPlane.x / (1.0 - texture(uDepth, uv).r * (1.0 - uDepthPlane.y));
            }
            float outlineSample(vec2 uv, float depth) {
              if (any(lessThan(uv, vec2(0.))) || any(greaterThan(uv, vec2(1.)))) return 0.;
              float silhouette = texture(uMask, uv).r;
              if (silhouette <= 0.) return 0.;
              return silhouette * (1. - smoothstep(.035, .10, viewDepth(uv) - depth));
            }
            bool inBounds(vec2 uv, vec4 bounds) {
              return all(greaterThanEqual(uv,bounds.xy)) && all(lessThanEqual(uv,bounds.zw));
            }
            void main() {
              vec2 displayUV = screenPosition * .5 + .5;
              // Same diagonal as the outgoing Rhythm Pang clip path, in screen coordinates.
              if (uWipeProgress >= 0.0 && displayUV.x + 1.0 - displayUV.y >= 2.01 * uWipeProgress) {
                color = texture(uOutgoing, displayUV);
                return;
              }
              vec2 square = screenPosition * screenPosition;
              vec2 source = screenPosition - uStrength * screenPosition * square * (1.0 - square);
              vec2 uv = source * 0.5 + 0.5;
              vec3 scene = texture(uScene, uv).rgb;
              bool nearArcade = inBounds(uv, uArcadeOutlineBounds);
              if (uOutlinePlayer && (inBounds(uv, uOutlineBounds) || nearArcade)) {
                // The visible player coverage protects facial details even though they never seed an outline.
                float coverage = texture(uMask, uv).g;
                if (coverage < .995) {
                  float depth = viewDepth(uv), edge = 0.;
                  vec2 stepSize = uOutlineStep * (nearArcade ? .72 : 1.);
                  vec2 x = vec2(stepSize.x, 0.), y = vec2(0., stepSize.y);
                  vec2 d = stepSize * .70710678;
                  edge = max(max(outlineSample(uv+x, depth), outlineSample(uv-x, depth)),
                    max(outlineSample(uv+y, depth), outlineSample(uv-y, depth)));
                  edge = max(edge, max(max(outlineSample(uv+d, depth), outlineSample(uv-d, depth)),
                    max(outlineSample(uv+vec2(d.x,-d.y), depth), outlineSample(uv+vec2(-d.x,d.y), depth))));
                  scene = mix(scene, vec3(.085,.053,.037), edge * (1. - coverage) * .94);
                }
              }
              color = vec4(scene, 1.0);
            }`);
          gl.attachShader(program, vertex);
          gl.attachShader(program, fragment);
          gl.linkProgram(program);
          gl.deleteShader(vertex);
          gl.deleteShader(fragment);
          if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
          lensTarget.scene = gl.getUniformLocation(program, 'uScene');
          lensTarget.strength = gl.getUniformLocation(program, 'uStrength');
          lensTarget.playerMask = gl.getUniformLocation(program, 'uMask');
          lensTarget.sceneDepth = gl.getUniformLocation(program, 'uDepth');
          lensTarget.outlinePlayer = gl.getUniformLocation(program, 'uOutlinePlayer');
          lensTarget.outlineBounds = gl.getUniformLocation(program, 'uOutlineBounds');
          lensTarget.arcadeOutlineBounds = gl.getUniformLocation(program, 'uArcadeOutlineBounds');
          lensTarget.outlineStep = gl.getUniformLocation(program, 'uOutlineStep');
          lensTarget.depthPlane = gl.getUniformLocation(program, 'uDepthPlane');
          lensTarget.outgoing = gl.getUniformLocation(program, 'uOutgoing');
          lensTarget.wipeProgress = gl.getUniformLocation(program, 'uWipeProgress');
        }
        const { framebuffer, color, mask, depth } = lensTarget;
        if (!framebuffer || !color || !mask || !depth) throw Error('Lens buffer allocation failed');
        gl.activeTexture(gl.TEXTURE0);
        const allocate = (texture, internal, format, type, filter) => {
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.texImage2D(gl.TEXTURE_2D, 0, internal, width, height, 0, format, type, null);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        };
        allocate(color, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR);
        allocate(mask, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, gl.LINEAR);
        allocate(depth, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST);
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, mask, 0);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
        gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('Incomplete lens framebuffer');
        Object.assign(lensTarget, { width, height });
        return lensTarget;
      } catch (error) {
        lensUnavailable = true;
        releaseLensTarget();
        console.warn('Plaza wide-angle correction', error);
        return null;
      } finally {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.bindTexture(gl.TEXTURE_2D, null);
      }
    }
    const emptyOutlineBounds = [1,1,0,0];
    function presentLens(target, outlineBounds, arcadeBounds, far, destination = null, progress = -1) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, destination);
      gl.viewport(0, 0, target.width, target.height);
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(target.program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, target.color);
      gl.uniform1i(target.scene, 0);
      gl.uniform2fv(target.strength, lens);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, target.mask);
      gl.uniform1i(target.playerMask, 1);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, target.depth);
      gl.uniform1i(target.sceneDepth, 2);
      gl.uniform1f(target.wipeProgress, progress);
      if (progress >= 0) {
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, viewWipe.color);
      }
      gl.uniform1i(target.outgoing, progress >= 0 ? 3 : 0);
      gl.uniform1i(target.outlinePlayer, !!(outlineBounds || arcadeBounds));
      if (outlineBounds || arcadeBounds) {
        gl.uniform4fv(target.outlineBounds, outlineBounds || emptyOutlineBounds);
        gl.uniform4fv(target.arcadeOutlineBounds, arcadeBounds || emptyOutlineBounds);
        gl.uniform2f(target.outlineStep, 1.65 / size.cw, 1.65 / size.ch);
        gl.uniform2f(target.depthPlane, .15, .15 / far);
      }
      gl.bindVertexArray(null);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      for (const unit of progress >= 0 ? [3, 2, 1, 0] : [2, 1, 0]) {
        gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, null);
      }
      gl.enable(gl.DEPTH_TEST);
    }
    function finishViewWipe() {
      if (!viewWipe) return;
      const {color, framebuffer, clock, done} = viewWipe;
      viewWipe = null;
      clock?.cancel();
      gl.deleteFramebuffer(framebuffer);
      gl.deleteTexture(color);
      done();
    }
    function beginViewWipe(done) {
      const previous = lastObservatoryFrame;
      if (!active() || viewWipe || !previous || !root.Animation || !root.KeyframeEffect ||
          !root.FGH.startPlazaWipeClock || root.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
      const {target, outlineBounds, arcadeBounds, far} = previous;
      const color = gl.createTexture(), framebuffer = gl.createFramebuffer();
      viewWipe = {color,framebuffer,width:target.width,height:target.height,clock:null,done};
      try {
        if (!color || !framebuffer) {
          finishViewWipe();
          return false;
        }
        // Present the outgoing render target at the canvas's current GPU resolution.
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, color);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, target.width, target.height);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
          finishViewWipe();
          return false;
        }
        presentLens(target, outlineBounds, arcadeBounds, far, framebuffer);
        return true;
      } catch (error) {
        finishViewWipe();
        console.warn('Observatory view transition', error);
        return false;
      } finally {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.bindTexture(gl.TEXTURE_2D, null);
      }
    }
    function shadowPass(map, lvp, draws, sceneFramebuffer, layer = 0) {
      // 그리는 중인 깊이 지도를 동시에 읽으면(피드백) 브라우저가 그리기를 무시 → 먼저 연결 해제
      for (const u of [1, 2, 3]) { gl.activeTexture(gl.TEXTURE0 + u); /* 3 = 목도리 두더지 그림자(V2062 C) */ gl.bindTexture(u === 1 ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, null); } gl.activeTexture(gl.TEXTURE0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, map.fbs[layer]); gl.viewport(0, 0, map.n, map.n); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(U.VP, false, lvp); gl.uniform1i(U.ShadowPass, 1); draws(); gl.uniform1i(U.ShadowPass, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFramebuffer);
    }
    // 놀이기구 움직이는 부분의 월드 행렬(그리기·탄 두더지 자리 공용)
    function rideMatrix(rd, t) {
      const mo = rideMotion(rd.id, t), q = rd.id === 'disco' ? [Math.sin(mo.tilt / 2), Math.sin(mo.yaw / 2) * Math.cos(mo.tilt / 2), 0, Math.cos(mo.yaw / 2) * Math.cos(mo.tilt / 2)] : [0, 0, Math.sin(mo.swing / 2), Math.cos(mo.swing / 2)];
      return R.multiply(rd.world, R.transform({ translation: [rd.pivot[0], rd.pivot[1] + (mo.lift || 0), rd.pivot[2]], rotation: q }));
    }
    // 위치·법선만 있는 메시(구름 등)
    function rawMesh(positions, normals, indices, extra, colors, uvs) {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const pb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(A.Position); gl.vertexAttribPointer(A.Position, 3, gl.FLOAT, false, 0, 0);
      const nb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, nb); gl.bufferData(gl.ARRAY_BUFFER, normals, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(A.Normal); gl.vertexAttribPointer(A.Normal, 3, gl.FLOAT, false, 0, 0);
      if (colors) { const cb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, cb); gl.bufferData(gl.ARRAY_BUFFER, colors, gl.STATIC_DRAW); gl.enableVertexAttribArray(A.Color); gl.vertexAttribPointer(A.Color, 4, gl.FLOAT, false, 0, 0); }
      if (uvs) { const ub = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ub); gl.bufferData(gl.ARRAY_BUFFER, uvs, gl.STATIC_DRAW); gl.enableVertexAttribArray(A.UV); gl.vertexAttribPointer(A.UV, 2, gl.FLOAT, false, 0, 0); }
      for (const [k, v] of [['Color', [1, 1, 1, 1]], ['Joints', [0, 0, 0, 0]], ['Weights', [0, 0, 0, 0]], ['UV', [0, 0, 0, 0]]]) if (A[k] >= 0 && !(k === 'Color' && colors) && !(k === 'UV' && uvs)) { gl.disableVertexAttribArray(A[k]); gl.vertexAttrib4f(A[k], ...v); }
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
      return Object.assign({ vao, count: indices.length, indexed: true, color: [1, 1, 1, 1], floor: false, sign: null, sea: false }, extra);
    }
    function mesh(model, p) {
      const vao = gl.createVertexArray(), buffers = []; gl.bindVertexArray(vao);
      for (const [key, attribute, width] of [['Position', 'POSITION', 3], ['Normal', 'NORMAL', 3], ['Color', 'COLOR_0', 4], ['Joints', 'JOINTS_0', 4], ['Weights', 'WEIGHTS_0', 4], ['UV', 'TEXCOORD_0', 2]]) {
        const index = p.attributes[attribute], loc = A[key];
        if (loc < 0) continue;
        if (index === undefined) { gl.disableVertexAttribArray(loc); gl.vertexAttrib4f(loc, ...(key === 'Color' ? [1, 1, 1, 1] : key === 'Normal' ? [0, 1, 0, 0] : [0, 0, 0, 0])); continue; }
        // COLOR_0 VEC3(RGB)/VEC4(RGBA) 실제 폭 구분 — 3요소를 4개씩 읽으면 검은 줄 오류
        const data = R.accessor(model, index), size = model.json.accessors[index].type === 'VEC3' ? 3 : width, b = gl.createBuffer(); buffers.push(b);
        gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
      }
      let count = model.json.accessors[p.attributes.POSITION].count; const indexed = p.indices !== undefined;
      if (indexed) { const a = R.accessor(model, p.indices), b = gl.createBuffer(); buffers.push(b); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(a), gl.STATIC_DRAW); count = a.length; }
      const material = (model.json.materials && model.json.materials[p.material]) || {};
      const color = (material.pbrMetallicRoughness && material.pbrMetallicRoughness.baseColorFactor) || [1, 1, 1, 1];
      return { vao, buffers, count, indexed, color, matName: material.name || '', floor: material.name === 'Hub checker floor', sea: material.name === 'Home sea' };
    }
    function drawPortrait(pc, view, pose, drawMole) {
      const S = 2 /* 사용자: 조끼 가장자리 계단 → 계단 방지(4배 겹쳐 그림), 해상도는 그대로 2배 */, cw = Math.max(1, Math.round(pc.clientWidth * S)), ch = Math.max(1, Math.round(pc.clientHeight * S));
      let P = portraitFB;
      if (!P || P.w !== cw || P.h !== ch) {
        if (P) { gl.deleteFramebuffer(P.fb); gl.deleteTexture(P.tex); gl.deleteRenderbuffer(P.depth); gl.deleteFramebuffer(P.msFb); gl.deleteRenderbuffer(P.msColor); gl.deleteRenderbuffer(P.msDepth); }
        const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, cw, ch, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        const depth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, cw, ch);
        const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
        const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 0), msColor = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, msColor); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA8, cw, ch);
        const msDepth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, msDepth); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, cw, ch);
        const msFb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, msFb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, msColor); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, msDepth);
        P = portraitFB = { msFb, msColor, msDepth, fb, tex, depth, w: cw, h: ch, px: new Uint8Array(cw * ch * 4), img: new ImageData(cw, ch) };
        gl.bindTexture(gl.TEXTURE_2D, null); /* 그리는 곳 그림을 바로 읽으면 안 됨(GL 경고) */
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, P.msFb); gl.viewport(0, 0, cw, ch); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(program); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
      /* 키·가운데 = 레벨 사진 만들 때와 같은 비율(review/plaza-mole-growth-viewer.html ?portrait) */
      /* 사용자: 사진 틀은 Lv100 크기로 고정 → 레벨 낮을수록 작게 보임, 크기와 상관없이 몸 가운데를 틀 정중앙에 */
      let st = root.MoleGame.Growth.current().stage, hf = st <= 5 ? .62 + .38 * (st - 1) / 4 : 1 + .28 * (st - 5) / 5, k = .65 * (pose.s ?? 1), span = 3.75 * 1.28 * k * 1.25 /* 사용자: 두더지 20% 작게 */ * (1 + .15 * Math.max(0, st - 5) / 5) /* V2245 C 사용자: Lv100 액자 안 선에 너무 가깝지 않게(Lv50→100 사이 덜 커짐) */, cy = (pose.y || 0) + 1.72 * hf * k, hd = view.heading, c = Math.cos(hd), s = Math.sin(hd);
      const proj = new Float32Array([2 / (span * cw / ch), 0, 0, 0, 0, 2 / span, 0, 0, 0, 0, -2 / 60, 0, 0, 0, -1, 1]);
      cy -= span * (st <= 5 ? .019 + .022 * (st - 1) / 4 : .041 + .004 * (st - 5) / 5) + span * portraitAdj; /* V2245 C 사용자: 위아래도 액자 정중앙 — 재 보니 Lv1 1.9%·Lv50 4.1%·Lv100 4.5% 아래였음. V2246 C: 옷·머리(파마 등)마다 달라 portraitAdj 로 매번 맞춤 */
      { const v = [.6 * s + .3 * c, .75, .6 * c - .3 * s], l = Math.hypot(...v); gl.uniform3fv(U.Sun, v.map((x) => x / l)); } /* 사용자: 레벨 창 두더지 = 낮 조명 고정(해는 앞 위쪽, 다음 화면에서 진짜 해로 돌아감) */
      gl.uniformMatrix4fv(U.VP, false, R.multiply(proj, R.lookAt([view.x + 10 * s, cy, view.z + 10 * c], [view.x, cy, view.z]) /* 사용자: 정면샷 */));
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, shadowS.tex); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, shadowM.tex); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, shadowN.tex); gl.activeTexture(gl.TEXTURE0);
      drawMole();
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, P.msFb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, P.fb); gl.blitFramebuffer(0, 0, cw, ch, 0, 0, cw, ch, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, P.fb);
      gl.readPixels(0, 0, cw, ch, gl.RGBA, gl.UNSIGNED_BYTE, P.px); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const row = cw * 4, d = P.img.data; for (let r = 0; r < ch; r++) d.set(P.px.subarray((ch - 1 - r) * row, (ch - r) * row), r * row);
      /* 사용자: 레벨 창 두더지 테두리 = 광장 두더지와 같은 진갈색 외곽선(바깥쪽 3칸) */
      const al = P.al || (P.al = new Uint8Array(cw * ch)); for (let i = 0; i < al.length; i++) al[i] = d[i * 4 + 3];
      /* V2246 C 사용자: 위아래 가운데 = 액자 안쪽 선 가운데(위 장식 때문에 그림판 가운데보다 3% 아래, 사진으로 위·아래 여백 비교해 정함). 그린 두더지 위·아래 끝을 재서 다음 그림부터 맞춤 */
      { let y0 = -1, y1 = -1; for (let y = 0; y < ch && y0 < 0; y++) for (let x = 0; x < cw; x++) if (al[y * cw + x] > 40) { y0 = y; break; } for (let y = ch - 1; y >= 0 && y1 < 0; y--) for (let x = 0; x < cw; x++) if (al[y * cw + x] > 40) { y1 = y; break; }
        if (y0 >= 0) portraitAdj = Math.max(-.15, Math.min(.15, portraitAdj + .35 * ((y0 + y1) / 2 / ch - .5 - .03))); }
      const OR = 3, OD = [[OR, 0], [-OR, 0], [0, OR], [0, -OR], [2, 2], [-2, 2], [2, -2], [-2, -2], [1, 0], [-1, 0], [0, 1], [0, -1]];
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
        const i = y * cw + x, a = al[i]; if (a >= 255) continue; let e = 0;
        for (const [ox, oy] of OD) { const xx = x + ox, yy = y + oy; if (xx >= 0 && yy >= 0 && xx < cw && yy < ch) { const v = al[yy * cw + xx]; if (v > e) e = v; } }
        if (e <= a) continue; const A = a / 255, E = e / 255 * .94 * (1 - A), oa = A + E, j = i * 4;
        d[j] = (d[j] + 22 * E) / oa; d[j + 1] = (d[j + 1] + 14 * E) / oa; d[j + 2] = (d[j + 2] + 9 * E) / oa; d[j + 3] = oa * 255;
      }
      if (pc.width !== cw || pc.height !== ch) { pc.width = cw; pc.height = ch; } pc.getContext('2d').putImageData(P.img, 0, 0);
    }
    const boneRows = new Float32Array(56 * 12);
    function packBones(b) { const n = Math.min(56, b.length >> 4); for (let i = 0; i < n; i++) for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) boneRows[i * 12 + r * 4 + c] = b[i * 16 + c * 4 + r]; return boneRows.subarray(0, n * 12); }
    function draw(m, world, bones, isActor = !!bones, clothLag = null) {
      gl.bindVertexArray(m.vao);
      gl.uniformMatrix4fv(U.Model, false, world); gl.uniformMatrix3fv(U.Normal, false, R.normals(world));
      gl.uniform1i(U.Skin, !!bones); gl.uniform1i(U.Actor, isActor); gl.uniform1f(U.HatShade, m.hatShade ? hatShadeK : 0); gl.uniform1f(U.HairWind, m.hairWind ? 1 : 0); gl.uniform1f(U.Inflate, m.inflate ? (m.emblem ? -wornInflate : wornInflate) : (m.vest || m.worn) && vestPuff > 0 ? 10 + vestPuff : 0); gl.uniform1f(U.HideTop, m.goggles && gogglesOff ? 1.9 : 0); gl.uniform1i(U.Shrink, !!m.shrink); gl.uniform1f(U.Lift, m.shrink ? hatLiftN : 0); if (m.hem && clothLag) { gl.uniform4fv(U.Hem, m.hem); gl.uniform4f(U.Cloth, clothLag[0], clothLag[1], clothLag[2], 1); } else gl.uniform4f(U.Cloth, 0, 0, 0, 0); if (bones) gl.uniformMatrix3x4fv(U.Bones, false, packBones(bones));
      gl.uniform1i(U.RhythmSign,false);gl.uniform1i(U.CandySign,m.sign==='shop'||m.sign==='lightMode'||m.sign==='rhythm'||!!m.candyBand); /* V1731 C: 리듬팡도 테두리 있는 사탕 글씨 → 무지개는 글자 안쪽에만(테두리 유지) */gl.uniform2f(U.CandyBand,...(m.candyBand||[0,1]));gl.uniform1i(U.GlintOnly,!!m.candyBand);
      gl.uniform1i(U.Floor, m.floor); gl.uniform1i(U.Sea, !!m.sea); gl.uniform4fv(U.Color, m.color);
      if (m.texBase) { gl.uniform1i(U.TexBase, 1); gl.uniform1i(U.Sign, 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, m.texBase); gl.uniform1i(U.Tex, 0); if (m.indexed) gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0); else gl.drawArrays(gl.TRIANGLES, 0, m.count); gl.uniform1i(U.TexBase, 0); return; } /* 그림 질감 + 보통 조명(Tripo 배) */
      const st = (m.sign && signs && signs.get(m.sign)) || m.tex || (m.screen && screenTex) || null;
      gl.uniform1i(U.Sign, !!st);
      if (st) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, st); gl.uniform1i(U.Tex, 0); }
      if (m.indexed) gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0); else gl.drawArrays(gl.TRIANGLES, 0, m.count);
    }
    function drawLava(m, world) {
      if (!LU) { if (!gl.getProgramParameter(lavaProgram, gl.LINK_STATUS)) { lavaProgram = null; console.warn('lava program'); } LU = {}; if (lavaProgram) { for (const k in U) LU[k] = gl.getUniformLocation(lavaProgram, 'u' + k); LU.Noise = gl.getUniformLocation(lavaProgram, 'uNoise'); } }
      if (!lavaProgram) return draw(m, world, null);
      const main = U; gl.useProgram(lavaProgram);
      for (const [k, [set, a]] of lavaKept) if (LU[k]) set.call(gl, LU[k], ...a);
      gl.uniform1i(LU.Noise, 6); gl.uniform1i(LU.ObservatoryMaterial, 3);
      U = LU; draw(m, world, null); U = main; gl.useProgram(program);
    }
    async function glbTexture(model, prim) {
      const g = model.json, mt = g.materials && g.materials[prim.material], ti = mt && mt.pbrMetallicRoughness && mt.pbrMetallicRoughness.baseColorTexture;
      const img = ti && g.images[g.textures[ti.index].source], bv = img && g.bufferViews[img.bufferView];
      if (!bv) throw Error('no texture');
      const bytes = model.bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength);
      const bmp = await createImageBitmap(new Blob([bytes], { type: img.mimeType || 'image/png' }));
      try {
        if (!active()) throw Error('Plaza renderer unavailable');
        const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bmp); gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        return t;
      } finally { bmp.close(); }
    }
    async function load(url) {
      /* V1729 C 사용자: 느려도 끝까지 받음 — 15초 동안 데이터가 하나도 안 올 때만 중단(전체 15초 제한 → 배포 직후 느린 망에서 'signal is aborted' 실패) */
      const ctl = new AbortController(); let timer = 0; const touch = () => { clearTimeout(timer); timer = setTimeout(() => ctl.abort(), 15000); };
      try {
        touch(); const r = await fetch(url, { signal: ctl.signal }); if (!r.ok) throw Error(r.status + ' ' + url);
        if (!r.body || !r.body.getReader) return R.parseGLB(await r.arrayBuffer());
        const reader = r.body.getReader(), parts = []; let size = 0;
        for (;;) { touch(); const { done, value } = await reader.read(); if (done) break; parts.push(value); size += value.length; }
        const all = new Uint8Array(size); let at = 0; for (const p of parts) { all.set(p, at); at += p.length; }
        return R.parseGLB(all.buffer);
      } finally { clearTimeout(timer); }
    }
    /* V2321 C 사용자: 옷 바꿀 때 광장은 그대로 두고 두더지만 갈아입힘 — 입힌 모델 만들기(dress) / 그림 자료로 바꾸기(wear) */
    async function dress() {
      let { mole, playerCostume } = undressed;
      const appearance = root.MoleGame.MoleAppearances;
      const CT = root.MoleGame.CostumeTeams, outfitTeam = CT && CT.equippedId() ? CT.teamById(CT.equippedId()) : null; /* 사용자(V2236 C): 코스튬 착용 시 밀짚모자는 벗김 */
      const bald = outfitTeam && outfitTeam.preview === 'safe-chance'; /* V2321 C 사용자: 세이프 찬스 = 대머리에 문어 모자(옛 가시머리) */
      mole = await appearance.prepare(mole, ['mohawk']);
      if (!active()) throw Error('Plaza renderer unavailable');
      mole = appearance.paint(mole, 'mohawk');
      if (outfitTeam && outfitTeam.preview !== 'double-hit') mole = appearance.strawHat(mole, await appearance.wornCostume('hat-' + outfitTeam.preview + '-v2321').catch(() => null)); /* V2321 C 사용자: 타임 키퍼 = 토끼 모자, 세이프 찬스 = 문어 모자(보관함과 같음, review/costume-hair/release.py) */
      if (!outfitTeam) mole = appearance.strawHat(mole, await appearance.wornCostume('straw-hat-v1854').catch(() => null)); /* V1860 C 사용자: 광장 두더지 = 밀짚모자(모히칸·이마 고글 숨김) */
      for (const [k, id] of [['round', 'glasses-round-v2223'], ['star', 'glasses-star-v2223'], ['square', 'suit-glasses-v1898']]) mole = appearance.glassesOn(mole, await appearance.wornCostume(id).catch(() => null), k); /* 사용자: 레벨 안경 Lv50 동그라미·Lv75 별·Lv100 각진(남녀 모두, 항상 씀) */
      const dojo = outfitTeam && outfitTeam.preview === 'double-hit'; /* 사용자: 연타 도장 = 파마머리 + 파란 도복(상점 그림과 같은 색) */
      if (dojo) playerCostume = await load('assets/home3d/mole-plaza-dobok-vest-v2240.glb').catch(() => playerCostume); /* V2240 C 사용자: 도복 = 소매 없는 조끼형(주황 조끼처럼 몸통 고정 + 이마띠), review/plaza-dobok-vest */
      const cape = outfitTeam && outfitTeam.preview === 'hold-time'; /* V2242 C 사용자: 타임 키퍼 망토 = 몸통 뼈에 통째로(Lv100 시계 늘어남·찢어짐) */
      if (outfitTeam && !dojo) mole = appearance.outfitOn(mole, await appearance.wornCostume(outfitTeam.preview).catch(() => null), bald, cape || outfitTeam.preview === 'safe-chance'); /* V2246 C 사용자: 세이프 찬스가 팔에 붙음 → 주황 조끼처럼 몸통 뼈에 통째로 */
      if (cape) mole = appearance.outfitOn(mole, await appearance.wornCostume('hold-time-emblem-v2242').catch(() => null), false, true); /* V2242 C 사용자: 타임 키퍼 망토 등판 호랑이·시계판 그림(광장만, review/timekeeper-cape) */
      if (dojo) mole = appearance.permHair(mole, await appearance.wornCostume('perm-hair-v1855').catch(() => null));
      const hasPerm = mole.json.nodes.some((n) => n.name === 'Perm_Hair'); /* 사용자(V2236 C): 장착 코스튬을 광장 두더지가 입음(기본 작업 조끼 대신) */
      const hasHat = mole.json.nodes.some((n) => n.name === 'Straw_Hat'), hasOutfit = mole.json.nodes.some((n) => n.name === 'Costume_Worn');
      const HATS = root.MoleGame.RoundHats, hatId = { 'hold-time': 5, 'safe-chance': 4 }[outfitTeam && outfitTeam.preview]; /* V2324 C 사용자: 광장 모자도 두더지팡처럼 움직임(토끼·문어) — 못 받으면 가만히 */
      const hatParts = hatId ? await HATS.load().then((b) => b && HATS.read(b, hatId)).catch(() => null) : null;
      return { mole, playerCostume, outfitTeam, bald, dojo, hasPerm, hasHat, hasOutfit, hatParts };
    }
    function wear({ mole, playerCostume, outfitTeam, bald, dojo, hasPerm, hasHat, hasOutfit, hatParts }) {
      const old = actor;
      vestLift = null; hatState = {}; hairState = {}; clothState = null;
      rig = R.prepare(mole); actor = [];
      /* V2240 C 사용자: 도복을 입으면 손가락이 도복에 묻히지 않게 팔을 조금만 벌림(위팔을 몸 앞뒤 축으로 0.17 = 블렌더 review/plaza-dobok-vest ARM_SPREAD 와 같은 값) */
      if (dojo) { const arms = ['UpperArm.L', 'UpperArm.R'].map((n) => mole.json.nodes.findIndex((x) => x.name === n)).filter((i) => i >= 0 && rig.parents[i] >= 0), qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]; let turn = null;
        rig.afterPose = (local) => { if (!turn) { const keep = rig.afterPose; rig.afterPose = null; const rest = R.pose(rig, null, 0, false); rig.afterPose = keep; turn = arms.map((i) => { const m = rest[rig.parents[i]], l = Math.hypot(m[2], m[6], m[10]) || 1, h = Math.sign(rest[i][12]) * 0.17 / 2, k = Math.sin(h) / l; return [i, [m[2] * k, m[6] * k, m[10] * k, Math.cos(h)]]; }); } for (const [i, r] of turn) local[i].rotation = qm(r, local[i].rotation); }; }
      /* V2218 C 사용자: 광장 두더지 다마고치 — 레벨에 따라 뼈 크기·길이(mole-growth.js). 10레벨 연출 때 이전 몸 → 새 몸으로 쑥 */
      growMole = (stage) => { const G = root.MoleGame.Growth; if (!G) return; const c = G.current(); G.shape(mole, rig, stage == null ? c.stage : stage, c.sex === 'f'); wornInflate = .08 * Math.max(0, (stage == null ? c.stage : stage) - 1) / 9; { const st = stage == null ? c.stage : stage; vestPuff = st >= 5 ? .03 + .03 * Math.min(1, (st - 5) / 5) : 0; } /* V2251 C 사용자: 어른(Lv50~) 조끼 어깨 띄움 0.03 → Lv100 0.06 */ gogglesOff = (stage == null ? c.stage : stage) >= 5; /* V2247 C 사용자: 세이프 찬스 고글은 Lv49 까지만(Lv50 부터 안경을 씀) */ /* V2242 C 사용자: 레벨이 오를 때마다 망토 크기 키움(Lv1 그대로 → Lv100 몸 바깥으로 0.08) */ if (vestLift) { const rest = R.pose(rig, null, 0, false), ids = vestLift.ids; vestLift.base = (rest[ids[1]][13] + rest[ids[2]][13]) / 2 - rest[ids[0]][13]; } };
      arcadeRig = R.prepare({ json: JSON.parse(JSON.stringify(mole.json)), bin: mole.bin }); /* 사용자: 두더지 게임기 안 두더지 크기는 기존 그대로 — 성장 안 한 원래 뼈로 따로 */
      growMole(); root.__moleGrow = growMole; /* V2261 C 사용자: 게임에 다녀와 광장이 새로 만들어지면 레벨 변화가 옛 두더지에만 적용되던 것(초기화해도 100레벨 몸) → 항상 지금 두더지에 */
      if (!root.__moleGrowHooked) { root.__moleGrowHooked = true;
        root.addEventListener('mole-growth', () => { const G = root.MoleGame.Growth; if (root.__moleGrow && G && !G.state().pending) root.__moleGrow(); });
        root.addEventListener('mole-growth-fx', (e) => { const G = root.MoleGame.Growth; if (!root.__moleGrow || !G) return; const to = G.current().stage, from = G.stageOf(Math.max(1, e.detail.lv - 10)), t0 = performance.now();
          const step = () => { const k = Math.min(1, (performance.now() - t0) / 900), s = from + (to - from) * (1 - Math.pow(1 - k, 3)) + Math.sin(k * Math.PI) * .15; root.__moleGrow(s); if (k < 1) requestAnimationFrame(step); else root.__moleGrow(); }; requestAnimationFrame(step); }); }
      const faceJoints = new Uint32Array(2);
      mole.json.skins[0].joints.forEach((node, index) => {
        if (/^(Brow|Eye|HappyEye|PainEye|Whisker\d*|Nose|Jaw|Tongue|MouthCorner)(?:\.|$)/.test(mole.json.nodes[node].name)) {
          faceJoints[index >> 5] |= 1 << (index & 31);
        }
      });
      gl.useProgram(program);
      gl.uniform2uiv(U.FaceJoints, faceJoints);
      const smile = rig.animations.find((clip) => clip.name === 'Smile');
      smileFace = smile?.tracks.filter((track) => {
        const name = rig.model.json.nodes[track.node].name;
        return name === 'Jaw' || /^(Brow|MouthCorner|HappyEye)\.[LR]$/.test(name)
          || (track.path === 'scale' && /^(Eye|PainEye)\.[LR]$/.test(name));
      });
      let wornHem = null; /* V2242 C: 망토 등판 그림도 망토와 같은 휘날림 값(따로 재면 그림이 천에서 떨어짐) */
      mole.json.nodes.forEach((n, node) => { // 일반 홈 = Mole_Clay_Skin 만(Carrier/CarryBomb 렌더 금지)
        if ((n.name !== 'Mole_Clay_Skin' && n.name !== 'Straw_Hat' && n.name !== 'Costume_Worn' && n.name !== 'Perm_Hair' && !/^Glasses_/.test(n.name) && root.MoleGame.MoleAppearances.hairStyle(n)!=='mohawk') || n.mesh === undefined) return;
        if (hasPerm && n.name !== 'Perm_Hair' && root.MoleGame.MoleAppearances.hairStyle(n) === 'mohawk') return; /* 파마 쓰면 모히칸 숨김 */
        if (bald && root.MoleGame.MoleAppearances.hairStyle(n) === 'mohawk') return; /* 대머리 */
        const shrink = hasHat && root.MoleGame.MoleAppearances.hairStyle(n) === 'mohawk';
        for (const p of mole.json.meshes[n.mesh].primitives) {
          const m = Object.assign(mesh(mole, p), { node, hatShade: hasHat && n.name === 'Mole_Clay_Skin', hat: n.name === 'Straw_Hat', shrink, hairWind: n.name === 'Perm_Hair' || (!shrink && root.MoleGame.MoleAppearances.hairStyle(n) === 'mohawk') });
          if (n.name === 'Costume_Worn') { m.worn = true; m.emblem = m.matName === 'Cape emblem'; m.inflate = !!(outfitTeam && outfitTeam.preview === 'hold-time'); m.goggles = !!(outfitTeam && outfitTeam.preview === 'safe-chance'); /* V2246 C 사용자: 세이프 찬스(=주황 조끼와 같은 옷)·도복은 키우지 않음 — 망토만 */const P = R.accessor(mole, p.attributes.POSITION); let mn = 1e9, mx = -1e9; for (let i = 1; i < P.length; i += 3) { mn = Math.min(mn, P[i]); mx = Math.max(mx, P[i]); } const top = outfitTeam && outfitTeam.preview === 'hold-time' ? Math.min(mx, 1.75) : mn + .4; let cx = 0, cz = 0, c = 0; for (let i = 0; i < P.length; i += 3) if (P[i + 1] < mn + .4) { cx += P[i]; cz += P[i + 2]; c++; } m.hem = wornHem = wornHem || new Float32Array([top, mn, c ? cx / c : 0, c ? cz / c : 0]); } /* 사용자(V2238 C): 코스튬 옷도 기본 조끼처럼 걷기·점프 때 늦게 따라 흔들림 — 망토(타임 키퍼)는 어깨 아래 전체가 휘날림, 조끼·도복은 밑단 */
          m.skipOutline = /^(Eyebrow|Eye espresso|Clay squeezed eyes|Nose red|Tongue pink|Smile interior|Cheek rose|Armpit cocoa fur|Cape emblem)$/.test(m.matName);
          if (m.hat && hatParts) {
            const base = Float32Array.from(R.accessor(mole, p.attributes.POSITION)), q = hatParts.positions, wide = (a, k) => { let lo = 1e9, hi = -1e9; for (let i = k; i < a.length; i += 3) { lo = Math.min(lo, a[i]); hi = Math.max(hi, a[i]); } return hi - lo; };
            if (base.length === q.length) m.sway = { base, scale: [0, 1].map((k) => wide(base, k) / wide(q, k)), out: new Float32Array(base.length), parts: hatParts };
          }
          actor.push(m);
          glbTexture(mole, p).then((t) => { if (m.gone) gl.deleteTexture(t); else m.texBase = t; }).catch(() => {});
        }
      });
      for (const m of actor) { m.armpit = m.matName === 'Armpit cocoa fur'; m.covered = m.armpit && hasOutfit; m.underHat = hasHat && m.matName === 'Eyebrow'; /* 첫 화면은 모자를 깊이 씌워 눈썹이 챙을 뚫음 → 그때만 숨김 */ /* V2240 C 사용자: 코스튬 입으면 겨드랑이털은 옷 속 — 팔 들 때 옷 뚫고 나오지 않게 */ m.glasses = /^Glasses (\w+)$/.exec(m.matName || '')?.[1] || null; } /* V2218 C 사용자: 겨드랑이털은 Lv50부터 */
      if (!actor.length) throw Error('Mole skin missing');
      let vestHem = null; /* V2240 C: 그림 마크도 조끼와 같은 밑단 흔들림(따로 계산하면 마크만 따로 놂) */
      for (const { joint, primitive } of hasOutfit ? [] : root.MoleGame.MoleAppearances.costumeParts(mole, playerCostume)) {
        if (hasHat && mole.json.nodes[joint].name === 'Head') continue;
        if (primitive.attributes.TEXCOORD_0 !== undefined) { const m = Object.assign(mesh(playerCostume, primitive), { node: joint, vest: mole.json.nodes[joint].name === 'Body' }); actor.push(m); glbTexture(playerCostume, primitive).then((t) => { if (m.gone) gl.deleteTexture(t); else m.texBase = t; m.hem = vestHem; }).catch(() => {}); continue; } /* V2240 C 사용자: 도복 마크(하트 패치·쌍용) 그림 */
        actor.push(Object.assign(mesh(playerCostume, primitive), { node: joint, vest: mole.json.nodes[joint].name === 'Body' })); if (mole.json.nodes[joint].name === 'Body') { const P = R.accessor(playerCostume, primitive.attributes.POSITION); let mn = 1e9; for (let i = 1; i < P.length; i += 3) mn = Math.min(mn, P[i]); let cx = 0, cz = 0, c = 0; for (let i = 0; i < P.length; i += 3) if (P[i + 1] < mn + .4) { cx += P[i]; cz += P[i + 2]; c++; } actor[actor.length - 1].hem = new Float32Array([mn + .4, mn, c ? cx / c : 0, c ? cz / c : 0]); vestHem = vestHem || actor[actor.length - 1].hem; } /* V1860 C: 밑단 = 가장 낮은 점부터 위로 0.4 */
      }
      /* V1841 C 사용자: 팔을 올리면 팔꿈치가 올라간 만큼 조끼(몸통 부품)를 모양 그대로 위로 — 휴식 자세 대비 몸통 기준 팔꿈치 높이 */
      { const at = (name) => mole.json.nodes.findIndex((n) => n.name === name), rest = R.pose(rig, null, 0, false), ids = [at('Body'), at('Forearm.L'), at('Forearm.R')];
        if (ids.every((i) => i >= 0)) vestLift = { ids, base: (rest[ids[1]][13] + rest[ids[2]][13]) / 2 - rest[ids[0]][13] }; }
      gl.bindVertexArray(null);
      for (const m of old) { m.gone = true; gl.deleteVertexArray(m.vao); for (const b of m.buffers) gl.deleteBuffer(b); if (m.texBase) gl.deleteTexture(m.texBase); }
    }
    return {
      npcPos: () => (npc && npc.x !== undefined ? { x: npc.x, z: npc.z, r: NPC_BLOCK } : null), /* V2062 C: 주인공이 목도리 두더지를 통과하지 못하게(home3d.js 이동에서 사용) */
      async boot(plazaUrl, moleUrl, boatUrl, propList, playerCostumeUrl, waitForNeonIsland = false) {
        setup();
        const neonAssets = [];
        let [plaza, mole, boatModel, playerCostume] = await Promise.all([
          load(plazaUrl), load(moleUrl), boatUrl ? load(boatUrl).catch(() => null) : null,
          playerCostumeUrl ? load(playerCostumeUrl).catch(() => null) : null,
        ]);
        undressed = { mole, playerCostume };
        const look = await dress();
        mole = look.mole;
        /* 고정 소품(Tripo, 그림 질감): [{url, world}] — 디스코 팡팡 상판·받침 */
        for (const pr of propList || []) {
          const loaded = load(pr.url).then((mdl) => {
            if (!active()) return;
            return Promise.all(R.instances(mdl).map((i) => {
              const m = Object.assign(mesh(mdl, i.primitive), { world: R.multiply(pr.world, i.world), local: i.world, dyn: pr.dyn, decor: pr.decor, look: pr.look, sign: pr.signNode === i.name ? pr.action : null, observatoryStone: pr.observatoryStone, lava: pr.lava, observatoryFixture: pr.observatoryFixture, texBase: null });
              props.push(m);
              return glbTexture(mdl, i.primitive).then((t) => { m.texBase = t; }).catch(() => { m.plain = true; });
            }));
          }).catch(() => {});
          if (waitForNeonIsland && (pr.action === 'neonSnake' || /volcano/.test(pr.url))) neonAssets.push(loaded);
        }
        root.MoleGame.StarObservatory?.createPlazaStars(gl).then((layer) => {
          if (active()) plazaStars = layer;
          else layer?.dispose();
        }).catch((error) => console.warn('Plaza sky catalog', error));
        if (boatModel) { boat = R.instances(boatModel).map((i) => Object.assign(mesh(boatModel, i.primitive), { world: i.world, texBase: null })); for (const b of boat) glbTexture(boatModel, R.instances(boatModel)[0].primitive).then((t) => { b.texBase = t; }).catch(() => {}); }
        // Sign_<action> 판 = 간판 글자 텍스처 자리
        rhythmWaveEmitters = [];
        environment = R.instances(plaza).map((i) => {
          const world = labelWorld(plaza,i);
          if (i.name.startsWith('RhythmSpeaker')) {
            const positions = R.accessor(plaza, i.primitive.attributes.POSITION);
            const center = [world[12], world[13], world[14]];
            let face = 0, halfWidth = 0, halfHeight = 0;
            for (let p = 0; p < positions.length; p += 3) {
              const vertex = R.point(world, [positions[p], positions[p + 1], positions[p + 2]]);
              const dx = vertex[0] - center[0], dz = vertex[2] - center[2];
              face = Math.max(face, dx * rhythmFrontX + dz * rhythmFrontZ);
              halfWidth = Math.max(halfWidth, Math.abs(dx * rhythmFrontZ - dz * rhythmFrontX));
              halfHeight = Math.max(halfHeight, Math.abs(vertex[1] - center[1]));
            }
            const radius = .72 * Math.min(halfWidth, halfHeight);
            if (radius > 0) rhythmWaveEmitters.push({ center, face, radius });
          }
          return Object.assign(mesh(plaza, i.primitive), { world, zone: /rhythm/i.test(i.name) ? rhythmSite.island : null /* V2341 C: 리듬팡 = 남쪽 섬(안개·그림자도 그 섬과 같이) */, gateGlow: i.name.startsWith('GateGlow') || i.name === 'RhythmBars batch', rhythmBars: i.name === 'RhythmBars batch', speaker: i.name.startsWith('RhythmSpeaker'), energy: i.name === 'Energy_rhythm', shopDoor: i.name === 'Door_shop', sign: i.name.startsWith('Sign_') ? i.name.slice(5) : null, screen: i.name.startsWith('Screen_'), tex: null, texPrim: i.name.startsWith('Tex_') ? i.primitive : null });
        });
        {const tunnel=root.MoleGame.RhythmTunnel.geometry();rhythmTunnel=rawMesh(tunnel.positions,tunnel.normals,tunnel.indices,{},tunnel.colors,tunnel.uvs);rhythmField=rawMesh(tunnel.field.positions,tunnel.field.normals,tunnel.field.indices,{},tunnel.field.colors,tunnel.field.uvs);const ng=root.MoleGame.RhythmTunnel.noteGeometry();extraNotes=rawMesh(ng.positions,ng.normals,ng.indices,{});gateEntryAt=-Infinity;gateNear=false;glassOpen=0;glassAt=null;const site=root.MoleGame.Home3DLayout.SITES.find(s=>s.id==='rhythm'),d=Math.hypot(site.x,site.z);for(const m of environment)if(m.rhythmBars)m.world=R.multiply(R.transform({translation:[-site.x/d*.30,0,-site.z/d*.30]}),m.world);}
        // Tex_* = GLB 안 그림을 입힌 부품(뿅망치 야구공). 그림이 준비되면 입힘(그 전엔 정점색)
        for (const m of environment) if (m.texPrim) glbTexture(plaza, m.texPrim).then((t) => { m.tex = t; }).catch(() => {});
        signs = root.MoleGame.Home3DSigns.create(gl);
        modeBtn = root.MoleGame.Home3DLayout.ARCADE_BUTTONS.map((b) => {
          const c = [1, 3, 5].map((i) => parseInt(b.color.slice(i, i + 2), 16) / 255).concat([1]), g = new Geo(), h = new Geo();
          h.lathe([[0, 0], [1.32, 0], [1.34, 0.12], [1.26, 0.2], [1.1, 0.2], [0, 0.2]], [0.95, 0.91, 0.82, 1], 28); // 오락실 버튼 받침(크림 테, 고정)
          g.lathe([[0, 0.05], [1, 0.05], [1, 0.36], [0.94, 0.48], [0.74, 0.57], [0.4, 0.62], [0, 0.63]], c, 28); // 둥글게 솟은 색 버튼(사용자: 게임기 버튼 형태)
          const mk = (q) => rawMesh(new Float32Array(q.p), new Float32Array(q.n), new Uint32Array(q.i), {}, new Float32Array(q.c));
          return { cap: mk(g), base: mk(h) };
        });
        { const sb = new Geo().ball(0, 0, 0, 1, [0.93, 0.92, 0.9, 1]); smokeBall = rawMesh(new Float32Array(sb.p), new Float32Array(sb.n), new Uint32Array(sb.i), {}, new Float32Array(sb.c)); }
        { const bp = bossPiece(); boss = rawMesh(new Float32Array(bp.p), new Float32Array(bp.n), new Uint32Array(bp.i), {}, new Float32Array(bp.c)); }        roundNumbers = Array.from({length:8},(_,i)=>{const g=roundNumberGeometry(i+1);return rawMesh(g.positions,g.normals,g.indices,{},g.colors);});
        glowDisc = root.MoleGame.Home3DLayout.ROUND_COLORS.concat(['#f2d27a']).map((hex) => {
          const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), hi = c.map((v) => v + (1 - v) * .85), N = 28, P = [0, 0, 0], Nn = [0, 1, 0], C = [...hi, 1], I = []; // 사용자: 아주 밝게
          for (let k = 0; k <= N; k++) { const a = 2 * Math.PI * k / N; P.push(Math.cos(a), 0, Math.sin(a)); Nn.push(0, 1, 0); C.push(...c.map((v) => Math.min(1, v * 1.35)), 1); if (k < N) I.push(0, k + 1, k + 2); }
          return rawMesh(new Float32Array(P), new Float32Array(Nn), new Uint32Array(I), {}, new Float32Array(C));
        });
        // 구멍 위로 은은하게 퍼지는 빛(사용자: 판에 퍼지지 말고 구멍 위로, 색 = 구멍과 같은 라운드 색). 아래 반지름 1 → 위 1.4, 위로 갈수록 투명
        glowHalo = root.MoleGame.Home3DLayout.ROUND_COLORS.concat(['#f2d27a']).map((hex) => {
          const c = [1, 3, 5].map((i) => Math.min(1, parseInt(hex.slice(i, i + 2), 16) / 255 * 1.25)), N = 36, P = [], Nn = [], C = [], I = [];
          for (let k = 0; k <= N; k++) { const a = 2 * Math.PI * k / N; for (const [rr, y, al] of [[0.96, 0, 0.6], [1.12, 0.35, 0.28], [1.4, 1, 0]]) /* 위로 넓게 퍼지며 은은하게 사라짐(사용자) */ { P.push(Math.cos(a) * rr, y, Math.sin(a) * rr); Nn.push(0, 1, 0); C.push(...c, al); } if (k < N) { const b = k * 3; I.push(b, b + 3, b + 1, b + 1, b + 3, b + 4, b + 1, b + 4, b + 2, b + 2, b + 4, b + 5); } }
          return rawMesh(new Float32Array(P), new Float32Array(Nn), new Uint32Array(I), {}, new Float32Array(C));
        });
        /* V1732 C 사용자: 리듬팡 스피커 음파 — 납작한 고리(바깥 반지름 1, 앞 = +Z), 옅기 8단계 */
        function makeWaveRing(innerRadius, alpha) {
          const N = 40, P = [], Nn = [], C = [], I = [];
          for (let k = 0; k <= N; k++) { const a = 2 * Math.PI * k / N; for (const rr of [innerRadius, 1]) { P.push(Math.cos(a) * rr, Math.sin(a) * rr, 0); Nn.push(0, 0, 1); C.push(0.8, 1, 0.93, alpha); } if (k < N) { const b = k * 2; I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3, b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
          return rawMesh(new Float32Array(P), new Float32Array(Nn), new Uint32Array(I), {}, new Float32Array(C));
        }
        /* V2341 C 사용자: 그림자 디테일 — 옮긴 건물과 바닥이 맞닿는 곳에 은은한 그늘(둥근 네모, 바깥으로 갈수록 옅음) */
        contactShades = [['rhythm', 2.85, 1.2, .9, .035], ['shop', 2.35, 1.0, .8, .02], ['neonSnake', .86, .56, .6, .02]].map(([id, hw, hd, soft, lift]) => {
          const s = root.MoleGame.Home3DLayout.SITES.find((x) => x.id === id), P = [], Nn = [], C = [], I = [], N = 48, steps = [[0, .46], [.25, .30], [.55, .11], [1, 0]];
          P.push(0, 0, 0); Nn.push(0, 1, 0); C.push(.04, .03, .07, .46);
          for (const [f, a] of steps) for (let k = 0; k < N; k++) { const t = 2 * Math.PI * k / N, c = Math.cos(t), q = Math.sin(t), r = .12 + soft * f; P.push(Math.sign(c) * (hw - .12) + c * r, 0, Math.sign(q) * (hd - .12) + q * r); Nn.push(0, 1, 0); C.push(.04, .03, .07, a); }
          for (let k = 0; k < N; k++) { const n = (k + 1) % N; I.push(0, 1 + n, 1 + k); for (let j = 0; j < steps.length - 1; j++) { const a = 1 + j * N + k, b = 1 + j * N + n; I.push(a, b, a + N, b, b + N, a + N); } }
          return { mesh: rawMesh(new Float32Array(P), new Float32Array(Nn), new Uint32Array(I), {}, new Float32Array(C)), world: R.transform({ translation: [s.x, (s.groundY || 0) + lift, s.z], rotation: [0, Math.sin(s.faceYaw / 2), 0, Math.cos(s.faceYaw / 2)] }) };
        });
        /* V2342 C 사용자 '신비감': 동굴 양옆 빛나는 수정(여섯모 기둥 + 뾰족한 끝) */
        { const P = [], Nn = [], C = [], I = [];
          const prism = (x, y, z, h, r, lx, lz, warm) => {
            const len = Math.hypot(lx, 1, lz), ax = [lx / len, 1 / len, lz / len], u = [ax[1], -ax[0], 0], ul = Math.hypot(...u); u.forEach((v, k) => { u[k] = v / ul; });
            const v = [ax[1] * u[2] - ax[2] * u[1], ax[2] * u[0] - ax[0] * u[2], ax[0] * u[1] - ax[1] * u[0]];
            const at = (k, f, q) => { const a = Math.PI / 3 * k + x * 7; return [0, 1, 2].map((d) => [x, y, z][d] + ax[d] * h * f + (u[d] * Math.cos(a) + v[d] * Math.sin(a)) * r * q); };
            const low = warm ? [.20, .07, .42] : [.08, .12, .46], mid = warm ? [.58, .30, .96] : [.24, .52, 1], top = warm ? [.98, .80, 1] : [.74, .98, 1];
            for (let k = 0; k < 6; k++) { const s = [1.12, .74, .92, .60, .84, 1.0][k], face = [[at(k, 0, 1), low], [at(k + 1, 0, 1), low], [at(k + 1, .72, .86), mid], [at(k, .72, .86), mid]], tip = [[at(k, .72, .86), mid], [at(k + 1, .72, .86), mid], [at(k, 1, 0), top]];
              for (const poly of [face, tip]) { const b = P.length / 3, g = poly === tip ? s * 1.16 : s; for (const [p, c] of poly) { P.push(...p); Nn.push(0, 1, 0); C.push(...c.map((e) => Math.min(1, e * g)), 1); } for (let n = 1; n < poly.length - 1; n++) I.push(b, b + n, b + n + 1, b, b + n + 1, b + n); } }
          };
          for (const side of [1, -1]) { const X = -44.55, Z = side * 1.80, Y = 1.80, w = side < 0;
            for (const [dx, dz, h, r, lx, lz] of [[0, 0, 1.25, .17, .10, -.10], [.24, -.16, .78, .12, .34, -.34], [-.18, -.22, .92, .13, -.10, -.36], [.20, .14, .60, .10, .30, .06], [.02, -.34, .46, .085, .06, -.50]]) prism(X + dx, Y, Z + side * dz, h, r, lx, side * lz, w); }
          crystals = rawMesh(new Float32Array(P), new Float32Array(Nn), new Uint32Array(I), {}, new Float32Array(C)); }
        { const N = 256, V = new Float32Array(N * N), D = new Float32Array(N * N * 2); let q = 7; for (let i = 0; i < V.length; i++) { q = (q * 16807) % 2147483647; V[i] = q / 2147483647; }
          for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { D[(y * N + x) * 2] = V[y * N + x]; D[(y * N + x) * 2 + 1] = V[((y + 239) % N) * N + (x + 37) % N]; }
          noiseTex = gl.createTexture(); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, noiseTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, N, N, 0, gl.RG, gl.FLOAT, D);
          for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.activeTexture(gl.TEXTURE0); }
        ember = rawMesh(new Float32Array([1,0,0,-1,0,0,0,1,0,0,-1,0,0,0,1,0,0,-1]), new Float32Array([1,0,0,-1,0,0,0,1,0,0,-1,0,0,0,1,0,0,-1]), new Uint32Array([0,2,4,4,2,1,1,2,5,5,2,0,4,3,0,1,3,4,5,3,1,0,3,5]), {}, new Float32Array(Array(24).fill(1)));
        waveRings = Array.from({ length: 8 }, (_, lv) => makeWaveRing(.9, .35 * (1 - lv / 8)));
        bossRipple = makeWaveRing(.79, .86);
        environment = environment.filter((m) => !m.sea); // GLB 의 평평한 바다 판 대신 움직이는 격자
        { const sg = seaGrid(48, 60), vao = gl.createVertexArray(); gl.bindVertexArray(vao);
          const pb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferData(gl.ARRAY_BUFFER, sg.positions, gl.STATIC_DRAW);
          gl.enableVertexAttribArray(A.Position); gl.vertexAttribPointer(A.Position, 3, gl.FLOAT, false, 0, 0);
          for (const [k, v] of [['Normal', [0, 1, 0, 0]], ['Color', [1, 1, 1, 1]], ['Joints', [0, 0, 0, 0]], ['Weights', [0, 0, 0, 0]], ['UV', [0, 0, 0, 0]]]) if (A[k] >= 0) { gl.disableVertexAttribArray(A[k]); gl.vertexAttrib4f(A[k], ...v); }
          const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, sg.indices, gl.STATIC_DRAW);
          seaMesh = { vao, count: sg.indices.length, indexed: true, color: [1, 1, 1, 1], floor: false, sign: null, sea: true }; }
        // V1704 C: 동서남북 섬(배경). 홈 준비를 막지 않게 뒤에서 불러와 붙임. 실패해도 홈은 그대로.
        for (const k of ['east', 'west', 'south', 'north']) {
          const loaded = load('assets/home3d/islands/island_' + k + (k === 'south' || k === 'west' ? '-v2341.glb' /* 리듬팡 앞 나무 뺌 · 동굴 바닥 평평하게 */ : '.glb?v=1784')).then((mdl) => {
            if (!active()) return;
            for (const i of R.instances(mdl)) environment.push(Object.assign(mesh(mdl, i.primitive), { world: i.world, tex: null, texPrim: null, island: k }));
          }).catch(() => {});
          if (waitForNeonIsland && k === 'west') neonAssets.push(loaded);
        }
          /* V1706 C 사용자: 화산 연기 움직임 — 연기 한 덩이를 6번 그림(분화구에서 올라가며 커졌다 사라짐) */
        load('assets/home3d/islands/smoke_puff.glb').then((model) => {
          if (!active()) return;
          const instance = R.instances(model)[0];
          volcanoSmoke = mesh(model, instance.primitive);
          volcanoSmoke.color = [...volcanoSmoke.color.slice(0, 3), .5];
        }).catch(() => {});
        clouds = CLOUDS.map((_, i) => { const c = cloudMesh(i + 1); return rawMesh(c.positions, c.normals, c.indices, { cloud: true }); });
        const mk = (g) => rawMesh(new Float32Array(g.p), new Float32Array(g.n), new Uint32Array(g.i), {}, new Float32Array(g.c));
        lightBase = mk(new Geo()
          .lathe([[0, 0], [.19, 0], [.19, .045], [.16, .075], [.08, .075]], [.30, .32, .35, 1], 16)
          .cyl(0, .105, 0, .066, .10, [.26, .29, .33, 1], 12));
        lightHead = mk(new Geo().lathe([[0, -.08], [.095, -.08], [.145, -.035], [.145, .085],
          [.132, .108], [.111, .108], [.111, .090]], [.31, .33, .36, 1], 20));
        lightLens = mk(new Geo().cyl(0, .096, 0, .11, .012, [.64, .57, .44, 1], 20));
        rides = root.MoleGame.Home3DLayout.RIDES.map((rd) => { const pr = rideParts(rd.id), yaw = Math.atan2(-rd.x, -rd.z); return { id: rd.id, base: mk(pr.base), mov: mk(pr.mov), pivot: pr.pivot, world: R.transform({ translation: [rd.x, 0, rd.z], rotation: [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)] }) }; });
        wear(look);
        /* V2062 C: 목도리 두더지 NPC — 홈 준비를 막지 않게 뒤에서 불러옴(실패해도 홈은 그대로) */
        load(NPC_GLB).then((mdl) => { if (!active()) return; const parts = []; mdl.json.nodes.forEach((n, node) => { if (n.mesh === undefined || n.skin === undefined) return; for (const p of mdl.json.meshes[n.mesh].primitives) { const m = Object.assign(mesh(mdl, p), { node }); parts.push(m); glbTexture(mdl, p).then((t) => { m.texBase = t; }).catch(() => {}); } }); npc = { rig: R.prepare(mdl), parts, r: npcRadius() }; }).catch((e) => console.warn('NPC', e));
        if (waitForNeonIsland) await Promise.all(neonAssets);
      },
      async redress() { // 지금 착용한 옷으로 두더지만 바꿈(여러 번 누르면 마지막 것만)
        const id = ++dressId, look = await dress();
        if (id === dressId && active()) wear(look);
      },
      // 한 프레임 그리기. view={x,z,heading,yaw,pitch}, pose={clip, t, loop, y}(y=두더지 높이)
      render(view, pose) {
        if (!active()) return;
        loadingView = !!pose.loading;
        lastView = view;
        // 화면 크기는 바뀔 때만 읽음(매 프레임 배치 계산 방지), 해상도는 fps 따라 1.25~2배(adaptRes)
        if (!viewWipe) adaptRes();
        if (!size) { const b = canvas.getBoundingClientRect(), dpr = Math.min(root.devicePixelRatio || 1, RES.cap); size = { cw: b.width, ch: b.height, w: Math.max(1, Math.round(b.width * dpr)), h: Math.max(1, Math.round(b.height * dpr)) }; }
        const w = size.w, h = size.h;
        if (viewWipe && (viewWipe.width !== w || viewWipe.height !== h)) finishViewWipe();
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
        gl.viewport(0, 0, w, h);
        const cam = camera(view, w, h); vp = cam.vp;
        const observatoryAxis = observatoryProjection(vp, observatorySite, cam.fieldOfView || Math.PI / 3);
        const correction = plazaLens(cam.fieldOfView || Math.PI / 3, w / h);
        const outlineVisible = size.cw > 0 && size.ch > 0 && !pose.loading;
        const outlined = outlineVisible && pose.s !== 0 && !view.rideCamera;
        const arcadeMole = arcade?.moleOn ? arcade.mole : null;
        const arcadePose = arcadeMole?.pose;
        const arcadeScale = arcadeMole?.stand?.s ?? .31;
        const arcadeJump = arcadePose?.clip === 'Appear' ? 1.1 * Math.sin(Math.PI * Math.min(1, arcadePose.t / .8)) : 0;
        const arcadeAnchor = arcadeMole ? arcadeMole.stand || { x:arcadeMole.x, y:arcadeMole.y + (arcadeJump - 1.1) * arcadeScale, z:arcadeMole.z } : null; /* V2333 C 사용자: 안쪽 손가락이 금색 테두리에 파묻힘 → 1.2 → 1.1 */
        const target = viewWipe || outlined || outlineVisible && arcadeMole || correction.some(strength => strength > .001) ? prepareLensTarget(w, h) : null;
        if (!target) finishViewWipe();
        const outlineBounds = target && outlined ? playerOutlineBounds(vp, view, pose, size) : null;
        const arcadeBounds = target && outlineVisible && arcadeAnchor ?
          playerOutlineBounds(vp, arcadeAnchor, {y:arcadeAnchor.y,s:arcadeScale/.65}, size) : null;
        lens = target ? correction : null;
        const sceneFramebuffer = target?.framebuffer || null;
        gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFramebuffer);
        gl.clearColor(0.45, 0.72, 0.94, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.useProgram(program); gl.uniformMatrix4fv(U.VP, false, vp); gl.uniform3fv(U.Eye, cam.eye); gl.uniform2f(U.Player, view.x, view.z);
        const nearClearance = .15 * Math.hypot(1, Math.tan((cam.fieldOfView || Math.PI / 3) / 2) * Math.hypot(w / h, 1)) + .04;
        const occlusion = view.fadeNearObstacles && nearestCameraObstacle(cam.eye, cameraObstacles, nearClearance);
        if (occlusion) {
          const { obstacle, opacity } = occlusion;
          gl.uniform3f(U.CameraObstacle, obstacle.x, obstacle.z, opacity);
          gl.uniform4f(U.CameraObstacleBounds, ...obstacle.bounds);
          gl.uniform2f(U.CameraObstacleForward, ...obstacle.forward);
        } else gl.uniform3f(U.CameraObstacle, 0, 0, 1);
        const now = performance.now() / 1000, epoch = Date.now();
        const { sun, shadowSun } = plazaLightAt(epoch);
        gl.uniform1f(U.Time, now % 10000);
        gl.uniform3fv(U.Sun, sun);
        gl.uniform2f(U.SkyViewport, w, h);
        gl.uniform2f(U.SkyLens, lens?.[0] ?? 0, lens?.[1] ?? 0);
        const sunScreen = project(vp, cam.eye.map((position, axis) => position + sun[axis]), lens);
        const sunRadius = .0437 * h / (2 * Math.tan((cam.fieldOfView || Math.PI / 3) / 2));
        gl.uniform3f(U.SunDisc, sunScreen?.[0] ?? 0, sunScreen?.[1] ?? 0, sunScreen ? sunRadius : 0);
        gl.uniformMatrix3fv(U.SkyRay, false, skyRayBasis(cam, w / h));
        gl.uniform1i(U.SkyPass, 1);
        gl.bindVertexArray(null);
        gl.disable(gl.DEPTH_TEST);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (plazaStars && sun[1] < -.065) {
          const skyProjection = R.multiply(vp, R.transform({ translation: cam.eye }));
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
          /* V2215 C 사용자: 광장 밤하늘 도감 별자리(별·선)가 안 보임 — V2194 G 외곽선용 2장 그리기(색+외곽선 표시) 화면에 별 프로그램(1장 출력)이 그리면 그래픽 오류(1282)로 통째로 버려짐 → 별 그릴 때만 색 1장으로 */
          if (target) gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
          plazaStars.draw(skyProjection, epoch, plazaNightForSun(sun[1]), w / Math.max(1, size.cw), now);
          if (target) gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
          gl.disable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          gl.useProgram(program);
        }
        gl.enable(gl.DEPTH_TEST);
        gl.uniform1i(U.SkyPass, 0);
        if (target) gl.clearBufferfv(gl.COLOR, 1, EMPTY_PLAYER_MASK);
        doorOpen=shopDoorStep(doorOpen,shopDoorTarget(view,pose.y),doorAt===null ? 0 : Math.min(.1,now-doorAt));doorAt=now;
        gl.uniform1f(U.FogK, Math.max(1, (view.far || 80) / 80)); /* 높이 날면 안개 거리도 멀리(V1635 C) */
        const worlds = root.MoleGame.MoleAppearances.pose(rig, pose.clip, pose.t, pose.loop, smileFace, now);
        for (const m of actor) if (m.sway && pose.s !== 0) { const w = m.sway; gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, m.buffers[0]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, root.MoleGame.RoundHats.sway(w.parts, w.base, w.scale, now, w.out)); } /* buffers[0] = 위치 */
        const inst = R.transform({ translation: [view.x, pose.y || 0, view.z], rotation: [0, Math.sin(view.heading / 2), 0, Math.cos(view.heading / 2)], scale: [0.65 * (pose.s ?? 1), 0.65 * (pose.s ?? 1), 0.65 * (pose.s ?? 1)] }); // pose.s = 크기(동전 구멍으로 빨려 듦)
        let playerClothLag = null;
        if ((pose.s ?? 1) < 1) {
          // The plaza actor shrinks into the coin slot. The arcade actor has its own pose and scale.
          clothState = null;
        } else {
          const body = rig.model.json.nodes.findIndex(n => n.name === 'Body');
          if (body >= 0) playerClothLag = stepClothLag(clothState ||= {}, R.multiply(inst, worlds[body]), now);
        }
        const drawMole = (visibleSurfaceOnly = false, writeOutline = false) => { if (pose.s === 0) return; if (pose.fade) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); for (const m of actor) { m.color0 = m.color0 || m.color; m.color = [m.color0[0], m.color0[1], m.color0[2], m.color0[3] * (1 - pose.fade * 0.85)]; } } const lift = vestLift ? (pose.clip === 'Flap' ? 0.7 : 0.5) /* V1841 C 사용자: 너무 올라감 → 팔꿈치 높이의 절반 / V1842 C 사용자: 날갯짓은 점프보다 약간 더(0.65 → 아주 조금 더 0.7) */ * Math.max(0, (worlds[vestLift.ids[1]][13] + worlds[vestLift.ids[2]][13]) / 2 - worlds[vestLift.ids[0]][13] - vestLift.base) : 0, vestInst = lift ? R.multiply(inst, R.transform({ translation: [0, lift, 0] })) : inst; const sc = 0.65 * (pose.s ?? 1), hn = rig.model.json.nodes.findIndex((n) => n.name === 'Head'), hatOff = hn >= 0 && pose.s !== 0 && !pose.intro ? root.MoleGame.MoleAppearances.hatHop(hatState, (pose.y || 0) + sc * worlds[hn][13], now, sc * 1.8) : 0, hatInst = R.multiply(R.transform({ translation: [0, hatOff, 0] }), pose.intro ? R.multiply(inst, HAT_SEAT) : inst); /* V1868 C 사용자: 첫 시작 화면(구멍에서 올라옴)에서만 모자를 더 깊이, 이후엔 원래대로(눈썹·뒤 챙 뚫림 없음) */ hatShadeK = 1 - Math.min(1, hatOff / (sc * 1.8 * .5)); hatLiftN = root.MoleGame.MoleAppearances.hairSpring(hairState, Math.min(1, hatOff / (sc * 1.8 * .35)), now); /* V1860 C 사용자: 점프 때 모자가 떴다 떨어져 다시 얹힘 */ const drawParts = () => {
          for (const m of actor) { if (m.covered || (pose.intro && m.underHat) || (m.armpit && !(root.MoleGame.Growth?.armpit() ?? true))) continue; if (m.glasses && m.glasses !== root.MoleGame.Growth?.glasses?.()) continue;
            if (writeOutline) gl.uniform1i(U.PlayerMaskPart, m.skipOutline ? 2 : 1);
            draw(m, R.multiply(m.vest ? vestInst : m.hat ? hatInst : inst, worlds[m.node]), R.palette(rig, worlds, m.node), true, playerClothLag);
          }
          if (writeOutline) gl.uniform1i(U.PlayerMaskPart, 0);
        };
        if (visibleSurfaceOnly && pose.fade) {
          gl.colorMask(false, false, false, false);
          drawParts();
          gl.colorMask(true, true, true, true);
          gl.depthFunc(gl.EQUAL);
          gl.depthMask(false);
          drawParts();
          gl.depthMask(true);
          gl.depthFunc(gl.LESS);
        } else {
          drawParts();
        } if (pose.fade) { for (const m of actor) m.color = m.color0; gl.disable(gl.BLEND); } };
        const drawCloud = (i) => { const c = cloudPos(i, now); draw(clouds[i], R.transform({ translation: [c[0], c[1], c[2]], scale: [c[3], c[3], c[3]] }), null); };
        const drawClouds = () => {
          const soft = view.softCloud; gl.uniform1i(U.Cloud, 1);
          if (!soft) clouds.forEach((m, i) => drawCloud(i));
          else { // V2317 C 사용자: 구름에 앉으면 모든 구름이 투명 — 겉면 한 겹만 옅게(겹친 덩어리 자국 없이)
            gl.colorMask(false, false, false, false); clouds.forEach((m, i) => drawCloud(i)); gl.colorMask(true, true, true, true);
            gl.depthFunc(gl.EQUAL); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, soft.alpha); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
            clouds.forEach((m, i) => drawCloud(i));
            gl.disable(gl.BLEND); gl.depthMask(true); gl.depthFunc(gl.LESS);
          }
          gl.uniform1i(U.Cloud, 0);
        };
        // 그림자: 해 쪽에서 섬 전체(반지름 16)를 내려다보는 직교 카메라. 섬·건물은 1초마다, 두더지·구름은 매 프레임
        // 사용자: 섬으로 날아갈 때 섬 색이 툭 바뀜(그림자 한 장을 24칸 안에서 광장 → 섬으로 옮기던 것) → 광장·네 섬이 제 그림자를 늘 가짐.
        // 1초에 한 자리씩 돌아가며 새로 그림(처음과 새 모형이 들어왔을 때만 매 프레임 한 자리씩 이어서)
        const loadedCount = environment.length + props.length + rides.length;
        if (loadedCount !== staticLoaded) { staticLoaded = loadedCount; staticRush = 5; }
        if (staticRush > 0 || now - staticAt > 1) {
          staticAt = now; if (staticRush > 0) staticRush--;
          staticZone = (staticZone + 1) % 5;
          const zone = SHADOW_ZONES[staticZone], sc = [zone.x, 0, zone.z];
          const zoneVP = R.multiply(ortho(-21, 21, -21, 21, 1, 80), R.lookAt([sc[0] + shadowSun[0] * 40, shadowSun[1] * 40, sc[2] + shadowSun[2] * 40], sc));
          if (!staticVP) { staticVP = new Float32Array(80); for (let i = 0; i < 5; i++) staticVP.set(zoneVP, i * 16); }
          staticVP.set(zoneVP, staticZone * 16);
          shadowPass(shadowS, zoneVP, () => { for (const m of environment) if (!m.sign && !m.texPrim && !m.screen && !m.gateGlow && !m.energy && !m.shopDoor && (m.island || m.zone ? (m.island || m.zone) === zone.island : !staticZone)) draw(m, m.world, null); if (!staticZone) for (const rd of rides) draw(rd.base, rd.world, null); for (const pm of props) if ((pm.texBase || pm.plain) && pm.dyn !== 'discoTop') draw(pm, pm.world, null); }, sceneFramebuffer, staticZone); /* V1665 C 사용자: 소품 그림자(움직이는 디스코 상판은 아래 두더지 그림자에서) */
        }
        const mc = [view.x, (pose.y || 0) + 0.8, view.z];
        const moleVP = R.multiply(ortho(-3.4, 3.4, -3.4, 3.4, 1, 60), R.lookAt([mc[0] + shadowSun[0] * 30, mc[1] + shadowSun[1] * 30, mc[2] + shadowSun[2] * 30], mc));
        { const D = root.MoleGame.Home3DLayout.DISCO, nearD = Math.hypot(mc[0] - D.x, mc[2] - D.z) < 5;
          shadowPass(shadowM, moleVP, () => { drawMole(); if (nearD) for (const pm of props) if (pm.dyn === 'discoTop' && (pm.texBase || pm.plain)) draw(pm, R.multiply(discoTopMatrix(), pm.local), null); }, sceneFramebuffer); } /* 디스코 상판 그림자 = 매 프레임(돌고 튐) */
        /* 목도리 두더지 그림자는 주인공과 같은 조명 아래 별도 깊이 지도를 사용한다. */
        npcEye = cam.eye; updateNpc();
        const nc = npc && npc.worlds ? [npc.x, npc.y + 1.35, npc.z] : [0, -50, 0];
        const npcVP = R.multiply(ortho(-3.4, 3.4, -3.4, 3.4, 1, 60), R.lookAt([nc[0] + shadowSun[0] * 30, nc[1] + shadowSun[1] * 30, nc[2] + shadowSun[2] * 30], nc));
        shadowPass(shadowN, npcVP, () => drawNpc(true), sceneFramebuffer);
        gl.viewport(0, 0, w, h); gl.uniformMatrix4fv(U.VP, false, vp); gl.uniformMatrix4fv(U.ShadowVP, false, staticVP); gl.uniformMatrix4fv(U.ShadowVPM, false, moleVP); gl.uniformMatrix4fv(U.ShadowVPN, false, npcVP);
        gl.uniform4fv(U.Clouds, new Float32Array(CLOUDS.map((_, i) => cloudPos(i, now)).flat()));
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, shadowS.tex); gl.uniform1i(U.ShadowS, 1);
        gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, shadowM.tex); gl.uniform1i(U.ShadowM, 2);
        gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, shadowN.tex); gl.uniform1i(U.ShadowN, 3);
        if (noiseTex) { gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, noiseTex); gl.activeTexture(gl.TEXTURE0); }
        gl.activeTexture(gl.TEXTURE0);
        const rhythmPulse = Math.max(0, Math.sin(now * Math.PI * 1.2));
        const rhythmSpeakerScale = 1 + .05 * rhythmPulse * rhythmPulse;
        const drawEnvironment = (nearby = false) => {
          for (const m of environment) {
            if(m.energy || (nearby && (m.island || m.floor))) continue;
            gl.uniform1i(U.EastTerrace, m.island === 'east');
            gl.uniform1i(U.Island, m.island || m.zone ? 1 : 0); /* V1704 C: 먼 섬은 안개를 멀리·약하게 */
            let world = m.shopDoor ? shopDoorMatrix(m.world,doorOpen) : m.world;
            if (m.gateGlow) {gl.uniform1i(U.Glow, 1);gl.uniform1i(U.Notes,!m.rhythmBars);
              const site=root.MoleGame.Home3DLayout.SITES.find(s=>s.id==='rhythm'),d=Math.hypot(site.x,site.z);gl.uniform4f(U.NoteGate,site.x,site.z,site.z/d,-site.x/d);}
            if (m.speaker) world = R.multiply(world, R.transform({
              scale: [rhythmSpeakerScale, rhythmSpeakerScale, rhythmSpeakerScale]
            }));
            if(m.rhythmBars){gl.uniform1i(U.RhythmBars,1);gl.uniform1f(U.BarBase,m.world[13]);}
            draw(m, world, null);
            if(m.rhythmBars)gl.uniform1i(U.RhythmBars,0);
            if (m.gateGlow) {gl.uniform1i(U.Glow, 0);gl.uniform1i(U.Notes,0);}
          }
          gl.uniform1i(U.Island, 0);
          gl.uniform1i(U.EastTerrace, 0);
        };
        drawEnvironment();

        if(extraNotes){
          const front=[rhythmFrontX,rhythmFrontZ],right=[-front[1],front[0]],palette=[[.45,1.,.82],[1.,.56,.77],[1.,.91,.45]];
          const yaw=Math.atan2(front[0],front[1]);
          gl.uniform1i(U.Glow,1);gl.uniform1i(U.ExtraNote,1);
          for(const {center,face,radius} of rhythmWaveEmitters){
            const side=(center[0]-rhythmSite.x)*right[0]+(center[2]-rhythmSite.z)*right[1];
            const depth=face+.13;
            const phase=now*3.4+(side>0?1.25:0),pulse=1.+.16*Math.sin(phase)+.035*Math.sin(phase*2.),hue=((now/2.8+(side>0?1:0))%3+3)%3,i=Math.floor(hue),f=hue-i,blend=f*f*(3-2*f),a=palette[i],b=palette[(i+1)%3];
            gl.uniform3f(U.ExtraNoteColor,...a.map((v,k)=>v+(b[k]-v)*blend));
            draw(extraNotes,R.transform({
              translation:[center[0]+front[0]*depth,center[1]+radius*.42,center[2]+front[1]*depth],
              rotation:[0,Math.sin(yaw/2),0,Math.cos(yaw/2)],scale:[pulse,pulse,pulse]
            }),null);
          }gl.uniform1i(U.ExtraNote,0);gl.uniform1i(U.Glow,0);
        }
        if (seaMesh) { /* V1635 C: 바다가 카메라를 따라감(끝없는 바다), 높이 오를수록 넓게 — 격자 칸(2.5) 단위로 옮겨 물결 안 흔들림 */
          const sk = Math.max(1, Math.pow(2, Math.ceil(Math.log2(1 + (cam.eye[1] - 1.35) / 25)))), cell = 2.5 * sk; seaCell = cell;
          draw(seaMesh, R.transform({ translation: [Math.round(cam.focus[0] / cell) * cell, 0, Math.round(cam.focus[2] / cell) * cell], scale: [sk, 1, sk] }), null); }
        root.MoleGame.PlazaFlags?.draw(gl, program, vp, cam.eye, now, plazaNightAt(Date.now())); /* V2314 C: 바닷속 동물과 국기 */
        const skyward = view.observatoryRoof ? Math.max(0, Math.min(1, (.3 - cam.pitch) / .65)) : 0;
        const towerOpacity = 1 - .8 * skyward * skyward * (3 - 2 * skyward);
        const translucentTower = [];
        const drawProps = (nearby = false) => { /* V1666 C 사용자: 디스코 팡팡 불빛 — 돌 때 위 금색 공, 튈 때 아래 노란 전구가 색색으로 빛남 */
          const D = root.MoleGame.Home3DLayout.DISCO, gs = Math.min(1, D.glowSpin || 0), gb = Math.min(1, D.glowBounce || 0), RB = [[1, .35, .5], [1, .7, .2], [1, .95, .3], [.4, 1, .5], [.35, .8, 1], [.75, .5, 1]];
          for (const pm of props) { if (!(pm.texBase || pm.plain) || (nearby && (pm.decor || (pm.dyn ? 'disco' : '')) !== nearby)) continue; const W = pm.dyn === 'discoTop' ? R.multiply(discoTopMatrix(), pm.local) : pm.dyn === 'cannonLook' ? R.multiply(cannonLookMatrix(pm.look), pm.local) : pm.world;
            if (pm.observatoryStone && skyward > 0) { translucentTower.push(pm); continue; }
            const upright = observatoryAxis && (pm.observatoryStone || pm.observatoryFixture);
            if (pm.observatoryStone) gl.uniform1i(U.ObservatoryMaterial, 1); else if (pm.lava) gl.uniform1i(U.ObservatoryMaterial, pm.lava);
            if (upright) gl.uniform4fv(U.ObservatoryAxis, observatoryAxis);
            const st = /^(stud|bulb)([0-9]+)/.exec(pm.matName || ''), g = st ? (st[1] === 'stud' ? gs : gb) : 0;
            if (g > 0.02) { const n = +st[2], c = RB[(n + Math.floor(now * 6)) % RB.length], b = pm.color0 || (pm.color0 = pm.color.slice());
              gl.vertexAttrib4f(A.Color, b[0] + (c[0] - b[0]) * g, b[1] + (c[1] - b[1]) * g, b[2] + (c[2] - b[2]) * g, 1); gl.uniform1i(U.Glow, 1); draw(pm, W, null); gl.uniform1i(U.Glow, 0); gl.vertexAttrib4f(A.Color, 1, 1, 1, 1); }
            else if (pm.lava === 3) drawLava(pm, W);
            else draw(pm, W, null);
            if (upright) gl.uniform4f(U.ObservatoryAxis, 0, 0, 0, 0);
            if (pm.observatoryStone || pm.lava) gl.uniform1i(U.ObservatoryMaterial, 0);
          }
        };
        drawProps();
        for (const light of lightPlacements) {
          draw(lightBase, light.base, null);
          draw(lightHead, light.head, null);
        }
        gl.uniform1i(U.ObservatoryMaterial, 2);
        for (const light of lightPlacements) draw(lightLens, light.head, null);
        gl.uniform1i(U.ObservatoryMaterial, 0);
        for (const bp of boardPanels) if (boardTex[bp.kind]) { bp.mesh.tex = boardTex[bp.kind]; draw(bp.mesh, bp.world, null); } /* 게시판 칸(V1650 C) */
        if (boat.length) { const bm = boatMatrix(now); for (const b of boat) if (b.texBase) draw(b, R.multiply(bm, b.world), null); } /* 바다 배 */
        if (contactShades.length) {
          gl.uniform1i(U.Glow, 1); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
          for (const c of contactShades) draw(c.mesh, c.world, null);
          gl.depthMask(true); gl.disable(gl.BLEND); gl.uniform1i(U.Glow, 0);
        }
        if (crystals) { gl.uniform1i(U.Glow, 1); draw(crystals, R.identity(), null); gl.uniform1i(U.Glow, 0); }
        if (ember && Math.hypot(cam.eye[0] + 47, cam.eye[2]) < 26) { /* V2342 C: 용암에서 떠오르는 불티 */
          gl.uniform1i(U.Glow, 1); gl.uniform1i(U.ExtraNote, 1);
          for (let i = 0; i < 16; i++) {
            const life = 2.6 + (i * .37) % 1.7, p = (now / life + i * .618) % 1, turn = Math.floor(now / life + i * .618), r = (k) => { const v = Math.sin((i + 1) * 12.9898 + turn * 78.233 + k * 37.7) * 43758.5453; return v - Math.floor(v); };
            const size = .034 * (.6 + r(1)) * Math.sin(Math.PI * Math.min(1, p * 1.08)), side = i % 2 ? 1 : -1;
            if (size <= .002) continue;
            gl.uniform3f(U.ExtraNoteColor, 1, .78 - .45 * p, .30 - .25 * p);
            draw(ember, R.transform({ translation: [-48 - 1.6 + r(2) * 4.2, 1.95 + p * (1.6 + r(3) * 1.6), side * (.85 + r(4) * .55) + Math.sin(now * 2 + i) * .10 * p], rotation: [0, 0, 0, 1], scale: [size, size * 1.5, size] }), null);
          }
          gl.uniform1i(U.ExtraNote, 0); gl.uniform1i(U.Glow, 0);
        }
        if (waveRings.length && rhythmWaveEmitters.length) {
          const fx = rhythmFrontX, fz = rhythmFrontZ;
          const dx = cam.eye[0] - rhythmSite.x, dz = cam.eye[2] - rhythmSite.z;
          // No sound rings are visible from the back of the building.
          const facing = (dx * fx + dz * fz) / Math.max(.001, Math.hypot(dx, dz));
          if (facing > 0) {
            const sideFade = Math.min(1, facing / .30);
            const opacity = sideFade * sideFade * (3 - 2 * sideFade);
            const yaw = Math.atan2(fx, fz);
            const rotation = [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)];
            const phase = (now * 0.6) % 1;
            const dusk = Math.max(0, Math.min(1, (.02 - sun[1]) / .16));
            const nightOpacity = dusk * dusk * (3 - 2 * dusk);
            const ringCount = nightOpacity > .01 ? 1 + rhythmRingColors.length : 1;
            gl.uniform1i(U.Glow, 1);
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
            gl.depthMask(false);
            for (let layer = 0; layer < ringCount; layer++) {
              const progress = (phase + layer / (1 + rhythmRingColors.length)) % 1;
              const growth = .30 + .70 * progress;
              const ring = waveRings[Math.min(7, Math.floor(progress * 8))];
              const color = rhythmRingColors[layer - 1];
              gl.uniform1i(U.ExtraNote, !!color);
              if (color) gl.uniform3f(U.ExtraNoteColor, ...color);
              gl.uniform1f(U.RhythmWaveOpacityLoss, 1 - opacity * (color ? nightOpacity : 1));
              for (const { center: [x, y, z], face, radius } of rhythmWaveEmitters) {
                const front = face * rhythmSpeakerScale + .008;
                const size = radius * rhythmSpeakerScale * growth;
                draw(ring, R.transform({
                  translation: [x + fx * front, y, z + fz * front],
                  rotation,
                  scale: [size, size, 1]
                }), null);
              }
            }
            gl.uniform1i(U.ExtraNote, 0);
            gl.depthMask(true);
            gl.disable(gl.BLEND);
            gl.uniform1i(U.Glow, 0);
            gl.uniform1f(U.RhythmWaveOpacityLoss, 0);
          }
        }
        const drawArcadeHardware = () => {
          if (!arcade) return;
          for(const h of arcade.holes)if(h.n>=1&&h.n<=8)draw(roundNumbers[h.n-1],R.transform({translation:[h.x,h.y-.28,h.z],scale:[h.r,h.r,h.r]}),null);
          (arcade.buttons || []).forEach((b, k) => {
            const mb = modeBtn[k]; if (!mb) return; const m = mb.cap;
            const keep = m.color, dim = arcadeButtonBrightness(b, now);
            m.color = [dim, dim, dim, 1];
            const sel = b.active && b.unlocked, keepB = mb.base.color; /* V1790 C 사용자: 고른 버튼 = 바깥 노란 고리 대신 버튼을 감싼 흰 받침이 노랗게 빛남(깜빡임) */
            if (sel) { const pk = .5 + .5 * Math.sin(now * Math.PI * 1.4); mb.base.color = [1.12 + .12 * pk, .9 + .1 * pk, .2 + .08 * pk, 1]; }
            draw(mb.base, R.transform({ translation: [b.x, b.y, b.z], scale: [b.r, b.r, b.r] }), null); // 받침은 그대로
            if (sel) mb.base.color = keepB;
            draw(m, R.transform({ translation: [b.x, b.y - 0.22 * b.r * (b.pressed || 0), b.z], scale: [b.r, b.r, b.r] }), null); // 색 버튼만 쑥 들어감
            m.color = keep;
          });
        };
        if (arcade) {
          gl.uniform1i(U.Glow, 1);
          for (const h of arcade.holes) if (h.glow >= 0 && glowDisc[h.glow]) draw(glowDisc[h.glow], R.transform({ translation: [h.x, h.y - 0.30, h.z], scale: [h.r * 0.97, 1, h.r * 0.97] }), null);
          { const cu = arcade.mole; if (cu && cu.n && glowDisc[8] && Math.sin(now * 7) > 0) draw(glowDisc[8], R.transform({ translation: [cu.x, cu.y - 0.30, cu.z], scale: [cu.r * 0.97, 1, cu.r * 0.97] }), null); }
          gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.disable(gl.CULL_FACE); // 색 그대로 반투명
          const pulse = 1 + 0.08 * Math.sin(now * 3);
          for (const h of arcade.holes) if (h.glow >= 0 && glowHalo[h.glow]) draw(glowHalo[h.glow], R.transform({ translation: [h.x, h.y - 0.02, h.z], scale: [h.r, 0.45 * pulse, h.r] }), null); /* V1790 C 사용자: 클리어한 라운드 구멍에서 솟는 빛 높이 절반 */
          const cu = arcade.mole; /* 지금 라운드 구멍 = 깜빡깜빡(사용자: 안 깬 구멍과 구별) */
          const blinkOn = cu && cu.n && glowHalo[8] && Math.sin(now * 7) > 0; /* 밝은 금빛(라운드 색이 짙으면 안 보여서) */
          if (blinkOn) draw(glowHalo[8], R.transform({ translation: [cu.x, cu.y - 0.02, cu.z], scale: [cu.r, 0.55, cu.r] }), null); /* V1790 C 사용자: 위로 올라오는 빛 높이 절반(깜빡임 유지) */
          gl.depthMask(true); gl.disable(gl.BLEND);
          for (const fl of arcade.flash || []) { const h = arcade.holes.find((x) => x.n === fl), gi = fl === 0 ? 8 : fl - 1; if (h && glowDisc[gi]) draw(glowDisc[gi], R.transform({ translation: [h.x, h.y - 0.30, h.z], scale: [h.r * 0.97, 1, h.r * 0.97] }), null); }
          gl.uniform1i(U.Glow, 0);
          drawArcadeHardware();
          if (arcadeAnchor) {
            const mp = arcadePose || { clip: 'RimIdle', t: now, loop: true };
            const ar = arcadeRig || rig, w2 = root.MoleGame.MoleAppearances.pose(ar, mp.clip, mp.t, mp.loop, smileFace, now);
            const { x, y, z, yaw=0 } = arcadeAnchor;
            const instance = R.transform({translation:[x,y,z],rotation:[0,Math.sin(yaw/2),0,Math.cos(yaw/2)],scale:[arcadeScale,arcadeScale,arcadeScale]});
            const keepLift = hatLiftN, keepShade = hatShadeK;
            hatLiftN = 0; hatShadeK = 1;
            for (const m of actor) { if (m.glasses) continue; /* 게임기 안 두더지 = 원래 모습(안경 없음) */
              if (arcadeBounds) gl.uniform1i(U.PlayerMaskPart, m.skipOutline ? 2 : 1);
              draw(m, R.multiply(instance, w2[m.node]), R.palette(ar, w2, m.node), true);
            }
            if (arcadeBounds) gl.uniform1i(U.PlayerMaskPart, 0);
            hatLiftN = keepLift; hatShadeK = keepShade;
          }
        }
        if (!view.rideCamera && !view.observatoryRoof) drawMole(false, !!outlineBounds);
        if (!loadingView) drawClouds(); /* V2104 C 사용자: 첫 로딩 화면 동안 구름 없음(밤에 위에서 보면 검은 덩어리, 영상에도 없음) */
        if (volcanoSmoke && !view.observatoryWindow) {
          const forward = cam.focus.map((value, axis) => value - cam.eye[axis]);
          const puffs = Array.from({ length: 6 }, (_, index) => {
            const phase = (now / 7 + index / 6) % 1;
            const s = (.6 + 1.7 * phase) * Math.min(1, phase * 6, (1 - phase) * 3);
            const translation = [-48 + phase * 3 + Math.sin(phase * 6 + index) * .4,
              10.7 + phase * 7, Math.cos(phase * 5 + index) * .4];
            const depth = translation.reduce((sum, value, axis) => sum + value * forward[axis], 0);
            return { translation, scale: [s, s, s], depth };
          }).sort((a, b) => b.depth - a.depth);
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          gl.depthMask(false);
          gl.uniform1i(U.Island, 1);
          for (const puff of puffs) draw(volcanoSmoke, R.transform(puff), null);
          gl.uniform1i(U.Island, 0);
          gl.depthMask(true);
          gl.disable(gl.BLEND);
        }
        drawNpc(); /* V2077 C 사용자: 목도리 두더지 지날 때 구름이 앞에 옴 — 분홍 테두리는 깊이를 안 남겨서 뒤에 그린 구름·연기가 덮음 → 먼 하늘(구름·연기) 다음에 그림 */
        if (view.observatoryRoof) drawMole(true, !!outlineBounds);
        if (translucentTower.length) {
          // Blend the visible stone surface once, even where the front and back overlap.
          gl.uniform1i(U.ObservatoryMaterial, 1);
          if (observatoryAxis) gl.uniform4fv(U.ObservatoryAxis, observatoryAxis);
          gl.colorMask(false, false, false, false);
          for (const stone of translucentTower) draw(stone, stone.world, null);
          gl.colorMask(true, true, true, true);

          gl.depthFunc(gl.EQUAL);
          gl.depthMask(false);
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          for (const stone of translucentTower) {
            const color = stone.color;
            stone.color = [color[0], color[1], color[2], color[3] * towerOpacity];
            draw(stone, stone.world, null);
            stone.color = color;
          }
          gl.disable(gl.BLEND);
          gl.depthMask(true);
          gl.depthFunc(gl.LESS);
          gl.uniform4f(U.ObservatoryAxis, 0, 0, 0, 0);
          gl.uniform1i(U.ObservatoryMaterial, 0);
        }
        // Physical guide lights share the doorway depth; the original flat membrane is no longer drawn.
        gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.disable(gl.CULL_FACE);
        const nearGate=root.MoleGame.RhythmTunnel.approach(view,pose.y||0)>.78;if(nearGate&&!gateNear)gateEntryAt=now;gateNear=nearGate;
        gl.uniform1f(U.GateAge,now-gateEntryAt<1.7?now-gateEntryAt:-1);gl.uniform1i(U.Tunnel,1);
        if(rhythmTunnel)draw(rhythmTunnel,R.identity(),null);
        gl.uniform1i(U.Tunnel,0);
        const glassTarget=root.MoleGame.RhythmTunnel.approach(view,pose.y||0)>.22?1:0,glassDt=glassAt===null?0:Math.max(0,Math.min(.1,now-glassAt));glassAt=now;
        glassOpen+=(glassTarget-glassOpen)*(1-Math.exp(-glassDt*5));
        const gs=root.MoleGame.Home3DLayout.SITES.find(s=>s.id==='rhythm'),gd=Math.hypot(gs.x,gs.z);
        gl.uniform4f(U.NoteGate,gs.x,gs.z,gs.z/gd,-gs.x/gd);gl.uniform1f(U.GlassOpen,glassOpen);gl.uniform1f(U.GateBase,gs.groundY||0);gl.uniform1i(U.Glass,1);
        if(rhythmField)draw(rhythmField,R.identity(),null);
        gl.uniform1i(U.Glass,0);gl.depthMask(true);gl.disable(gl.BLEND);
        for (const rd of rides) {
          draw(rd.base, rd.world, null);
          draw(rd.mov, rideMatrix(rd, now), null);
        }
        if (smokeBall && smoke.length) { // 동전 구멍으로 빨려 드는 연기
          gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
          for (const p of smoke) { smokeBall.color = [1, 1, 1, p.a]; draw(smokeBall, R.transform({ translation: [p.x, p.y, p.z], scale: [p.r, p.r, p.r] }), null); }
          smokeBall.color = [1, 1, 1, 1]; gl.depthMask(true); gl.disable(gl.BLEND);
        }
        const fin = arcade && arcade.holes.find((h) => h.n === 0);
        if (boss && fin) {
          const yaw = now * 0.8, sc = 0.62; // 높이만 0.65배(사용자: 보스 말 낮춰 뒤 구멍 보이게)
          gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
          draw(boss, R.transform({ translation: [fin.x, fin.y - 0.12, fin.z], rotation: [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)], scale: [sc, sc * 0.65, sc] }), null);
          const rippleAge = now % 2.8;
          if (arcade.bossColor && arcade.moleOn && rippleAge < 1.72 && bossRipple) {
            const [red, green, blue] = arcade.bossColor;
            gl.uniform1i(U.Glow, 1);
            gl.uniform1i(U.ExtraNote, 1);
            gl.uniform3f(U.ExtraNoteColor, .32 + .68 * red / 255, .32 + .68 * green / 255, .32 + .68 * blue / 255);
            for (const delay of [0, .32]) {
              const phase = (rippleAge - delay) / 1.4;
              if (phase < 0 || phase >= 1) continue;
              const radius = .13 + .39 * phase;
              const opacity = Math.min(1, phase * 8) * (1 - phase);
              gl.uniform1f(U.RhythmWaveOpacityLoss, 1 - opacity);
              draw(bossRipple, R.transform({
                translation: [fin.x, fin.y - .12 + 1.11 * sc * .65 + .02, fin.z],
                rotation: [-Math.SQRT1_2, 0, 0, Math.SQRT1_2],
                scale: [radius, radius, 1]
              }), null);
            }
            gl.uniform1f(U.RhythmWaveOpacityLoss, 0);
            gl.uniform1i(U.ExtraNote, 0);
            gl.uniform1i(U.Glow, 0);
          }
          gl.depthMask(true); gl.disable(gl.BLEND);
        }
        if (occlusion) {
          const drawNearby = () => {
            drawEnvironment(true);
            drawProps(occlusion.obstacle.id); /* V2302 C: 새 건물 부품도 같이 반투명 */
            if (occlusion.obstacle.id === 'mole') drawArcadeHardware();
          };
          // Blend the closest exterior surface once across the whole facility.
          gl.uniform1i(U.NearbySurfacePass, 1);
          gl.colorMask(false, false, false, false);
          drawNearby();
          gl.colorMask(true, true, true, true);
          gl.depthFunc(gl.EQUAL);
          gl.depthMask(false);
          gl.enable(gl.BLEND);
          gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          drawNearby();
          gl.disable(gl.BLEND);
          gl.depthMask(true);
          gl.depthFunc(gl.LESS);
          gl.uniform1i(U.NearbySurfacePass, 0);
        }
        const far = Math.max(170, view.far || 0);
        lastObservatoryFrame = target && (view.observatoryWindow || view.observatoryRoof) ?
          {target,outlineBounds,arcadeBounds,far} : null;
        if (target) {
          if (viewWipe && !viewWipe.clock) {
            try { viewWipe.clock = root.FGH.startPlazaWipeClock(); }
            catch (error) { finishViewWipe(); console.warn('Observatory transition timing', error); }
          }
          const progress = viewWipe?.clock.effect.getComputedTiming().progress ?? -1;
          if (progress >= 1) finishViewWipe();
          presentLens(target, outlineBounds, arcadeBounds, far, null, viewWipe ? Math.max(0, progress) : -1);
        }
        /* 사용자: 레벨 창 두더지 = 움직이는 3D. 창이 열려 있을 때만, 1초 20번, 지금 두더지(레벨·옷)를 작은 화면에 그려 창 캔버스로 옮김 */
        { const G = root.MoleGame.Growth, pc = G && G.portrait; if (pc && pc.getClientRects().length && pose.s !== 0 && Math.abs(now - portraitAt) > .045) { portraitAt = now; try { drawPortrait(pc, view, pose, drawMole); G.portraitShown(true); } catch (e) { console.warn('portrait', e); G.portraitShown(false); if (!root.__portraitErr) { root.__portraitErr = 1; setTimeout(() => { throw Error('레벨창 그림 실패: ' + (e && e.message)); }); } /* V2245 C: 휴대폰에서 레벨 창이 사진으로만 나옴 → 이유를 왼쪽 위 오류 줄에 한 번 남김 */ } } }
      },
      // 두더지팡 게임기 상태: holes=[{x,y,z,r,glow(라운드 색 번호, -1=빛 없음)}], mole={x,y,z}|null, buttons=[{x,y,z,r,unlocked,active,pressed}], flash=[구멍 번호…]
      setArcade(a) { arcade = a; },
      setSmoke(list) { smoke = list || []; },
      // 게임기 화면 글자(두 줄). 바뀔 때만 호출
      /* V1650 C: 게시판 칸 6개(앞뒤) — panels = [{ kind, world, w, h }], 칸 그림은 drawBoard 로 */
      setBoard(panels) {
        if (!gl) return;
        boardPanels = panels.map((p) => { const hw = p.w / 2, hh = p.h / 2, vao = gl.createVertexArray(); gl.bindVertexArray(vao);
          const buf = (data, loc, n) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0); };
          buf([-hw, hh, 0, hw, hh, 0, hw, -hh, 0, -hw, -hh, 0], A.Position, 3); buf([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], A.Normal, 3); buf([0, 0, 1, 0, 1, 1, 0, 1], A.UV, 2);
          for (const [k, v] of [['Color', [1, 1, 1, 1]], ['Joints', [0, 0, 0, 0]], ['Weights', [0, 0, 0, 0]]]) if (A[k] >= 0) { gl.disableVertexAttribArray(A[k]); gl.vertexAttrib4f(A[k], ...v); }
          const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array([0, 3, 1, 1, 3, 2]), gl.STATIC_DRAW);
          return { kind: p.kind, world: p.world, mesh: { vao, count: 6, indexed: true, color: [1, 1, 1, 1], floor: false, sign: null, sea: false, tex: null, candyBand: p.kind === 'score' ? [.08, .32] : [.24, .48] /* 제목 줄만 반짝(아래 글줄·빨간 점은 그대로) */ } }; });
      },
      drawBoard(data, page, ko) {
        if (!gl || !root.MoleGame.Home3DBoard) return;
        const B = root.MoleGame.Home3DBoard;
        for (const kind of B.KINDS) { const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * root.MoleGame.Home3DLayout.BOARD.PANEL_H / root.MoleGame.Home3DLayout.BOARD.PANEL_W); /* 칸 비율 그대로(글자 안 찌그러짐) */
          B.drawPanel(c.getContext('2d'), c.width, c.height, kind, Object.assign({}, data[kind], { at: page, bare: true, lang: ko ? 'ko' : (root.FGH.I18N.lang || 'en') }));
          const t = boardTex[kind] || (boardTex[kind] = gl.createTexture()); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
      },
      setScreen(line1, line2) {
        if (!gl) return;
        if (!screenCanvas) screenCanvas = document.createElement('canvas');
        const c = screenCanvas, W = 512, H = 368; c.width = W; c.height = H; const g = c.getContext('2d');
        g.fillStyle = '#2b2f45'; g.fillRect(0, 0, W, H);
        g.strokeStyle = '#4a5275'; g.lineWidth = 10; g.strokeRect(10, 10, W - 20, H - 20);
        g.textAlign = 'center'; g.textBaseline = 'middle';
        const fit = (txt, size, wt) => { g.font = wt + ' ' + size + 'px system-ui,sans-serif'; while (g.measureText(txt).width > W - 60 && size > 20) { size -= 3; g.font = wt + ' ' + size + 'px system-ui,sans-serif'; } };
        const TX = root.MoleGame.Home3DText, lang = (root.FGH && root.FGH.I18N && root.FGH.I18N.lang) || 'ko';
        if (TX) { TX.neon(g, line1, W / 2, H * 0.36, 70, lang, W - 70, 0); TX.candy(g, line2, W / 2, H * 0.72, 56, lang, W - 80, '#fff3a0', '#ffb21f'); } /* V1653 C 사용자: 제목 = 네온(단어마다 색), 점수 = 노란 사탕 */
        else { fit(line1, 76, '800'); g.fillStyle = '#ffe9a8'; g.fillText(line1, W / 2, H * 0.36);
        fit(line2, 58, '700'); g.fillStyle = '#9fe0ff'; g.fillText(line2, W / 2, H * 0.7); }
        if (!screenTex) screenTex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, screenTex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      },
      // 언어 변경 때만 호출(렌더 루프에서 부르지 않음)
      buildSigns(lang, sites, t) { if (signs) signs.build(lang, sites, t); },
      // 탄 두더지 자리: 디스코 = 원판 가장자리(바깥을 봄), 바이킹 = 배 갑판(옆을 봄)
      seat(id) {
        if (id === 'disco') {
          const matrix = discoTopMatrix();
          const seat = R.point(matrix, [DISCO_SEAT_RADIUS, 0.07, 0]);
          const outside = R.point(matrix, [DISCO_OUTSIDE_RADIUS, 0.07, 0]);
          return { x: seat[0], y: seat[1], z: seat[2], heading: Math.atan2(outside[0] - seat[0], outside[2] - seat[2]) };
        }
        const rd = rides.find((x) => x.id === id); if (!rd) return null;
        const M = rideMatrix(rd, performance.now() / 1000), loc = id === 'disco' ? [1.35, 0.2, 0] : [0.9, -2.5, 0], dir = id === 'disco' ? [1, 0, 0] : [0, 0, 1];
        const p = R.point(M, loc), q = R.point(M, [loc[0] + dir[0], loc[1] + dir[1], loc[2] + dir[2]]);
        return { x: p[0], y: p[1], z: p[2], heading: Math.atan2(q[0] - p[0], q[2] - p[2]) };
      },
      vp: () => vp,
      lens: () => lens,
      size: () => size, // {cw,ch} = CSS 픽셀 크기(터치·버튼 위치 계산용)
      beginViewWipe,
      active,
      retire(release = false) {
        retired = true;
        if (observer) observer.disconnect(); else root.removeEventListener('resize', resetSize);
        plazaStars?.dispose();
        plazaStars = null;
        finishViewWipe();
        lastObservatoryFrame = null;
        releaseLensTarget();
        if (release && gl && !gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    };
  }

  const api = { create, boatMatrix, camera, project, rayFloor, rayPlane, pickSite, seaHeight, seaShown, seaGrid, sunDir, plazaNightAt, SUN_PERIOD, cloudMesh, cloudPos, cloudTop, rideParts, rideMotion, shopDoorTarget, shopDoorStep, shopDoorMatrix, gateBarHeight, arcadeButtonBrightness, arcadeSelectionRingGeometry, roundNumberGeometry, observatoryLights, plazaLens, observatoryProjection };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.MoleGame = root.MoleGame || {};
  root.MoleGame.Home3DRenderer = api;
})(typeof window !== 'undefined' ? window : globalThis);
