// V1885 C 사용자: 리듬팡 네온 롱노트 — 기존 고정 채보의 노트 일부에 hold(초)를 붙임. 자동 1차 결과, 실제 플레이 의견으로 보정(채보 규칙 9).
// V1886 C 사용자: 약 3초, 누르는 동안 다른 노트 허용(한 손 롱노트·한 손 다른 노트), 떼자마자 몰아치는 곳 제외.
// V1888 C 사용자: ① 롱노트는 네 귀퉁이 칸(0·2·6·8)에만 ② 누르는 동안 다른 노트는 롱노트 칸 옆 두 칸을 피해 반대쪽 칸으로(시각 그대로, 칸만 옮김)
//                ③ 한 번에 누르는 버튼은 롱노트 포함 최대 4개(누르는 동안 동시 노트 3개까지).
// 사용: node scripts/rhythm/add-b-holds.cjs <song.json> [--write]   (AFTER_PLUS=1 = 떼고 1.5초 노트 1개 더 허용, 사용자 선택)
const fs = require('fs');
const file = process.argv[2], write = process.argv.includes('--write');
const j = JSON.parse(fs.readFileSync(file, 'utf8')), beat = 60 / j.bpm;
const COUNT = { EASY: 4, NORMAL: 6, HARD: 8 }, GAP = { EASY: 2.242, NORMAL: 1.898, HARD: 1.665 };
const CORNERS = [0, 2, 6, 8], rc = l => [Math.floor(l / 3), l % 3];
const away = (corner, l) => { const [a, b] = rc(corner), [c, d] = rc(l); return Math.abs(a - c) + Math.abs(b - d) >= 2; }; // 롱노트 칸과 그 옆 두 칸 제외
for (const d of Object.keys(COUNT)) {
  const ev = j.patterns[d]; ev.forEach(e => delete e.hold);
  const beats = Math.max(2, Math.round(3 / beat)), hold = beats * beat, afterMax = (d === 'EASY' ? 2 : d === 'NORMAL' ? 2 : 3) + (d === 'EASY' ? 0 : +(process.env.AFTER_PLUS || 0));
  let pend = []; /* 이번 후보에서 새로 옮긴 칸끼리도 같은 칸 간격 지킴 */
  const laneFree = (L, t0, t1, skip) => !ev.some(x => !skip.has(x) && x.lanes.includes(L) && x.time > t0 - GAP[d] && x.time < t1 + GAP[d]) && !pend.some(([PL, PT]) => PL === L && PT > t0 - GAP[d] && PT < t1 + GAP[d]);
  // 한 후보를 실제로 적용해 봄(성공하면 바뀐 칸 목록 반환, 실패하면 null — 채보는 그대로)
  function tryApply(e) {
    if (e.lanes.length !== 1 || e.time < 8 || e.time > j.length - 8) return null;
    const t0 = e.time, t1 = t0 + hold, during = ev.filter(x => x !== e && x.time > t0 + .01 && x.time < t1);
    if (during.some(x => x.lanes.length > 3)) return null; // 롱노트 포함 4개 넘음
    if (ev.filter(x => x.time >= t1 && x.time < t1 + 1.5).length > afterMax) return null; // 떼자마자 몰아침
    for (const corner of [e.lanes[0], ...CORNERS].filter((v, i, a) => CORNERS.includes(v) && a.indexOf(v) === i)) {
      if (!laneFree(corner, t0, t1, new Set([e]))) continue;
      const moves = []; let ok = true; const moved = new Set([e]); pend = [[corner, t0], [corner, t1]];
      for (const x of during) {
        const lanes = []; for (const L of x.lanes) {
          if (away(corner, L) && !lanes.includes(L)) { lanes.push(L); continue; }
          const alt = [0, 1, 2, 3, 4, 5, 6, 7, 8].find(A => A !== corner && away(corner, A) && !lanes.includes(A) && !x.lanes.includes(A) && laneFree(A, x.time, x.time, new Set([x])));
          if (alt === undefined) { ok = false; break; } lanes.push(alt); pend.push([alt, x.time]);
        }
        if (!ok) break; if (lanes.join() !== x.lanes.join()) moves.push([x, lanes]); moved.add(x);
      }
      pend = []; if (ok) return { corner, moves, during: during.length };
    }
    return null;
  }
  const k = COUNT[d], span = (j.length - 16) / k, picked = [];
  for (let s = 0; s < k; s++) {
    const a = 8 + s * span, b = a + span;
    const cands = ev.filter(e => e.time >= a && e.time < b && !picked.some(p => Math.abs(p.t - e.time) < hold + 4));
    let best = null; for (const e of cands) { const r = tryApply(e); if (r && (!best || r.during + r.moves.length < best.r.during + best.r.moves.length)) best = { e, r }; }
    if (!best) continue;
    best.e.lanes = [best.r.corner]; best.e.hold = +(hold - .02).toFixed(3); for (const [x, lanes] of best.r.moves) x.lanes = lanes;
    picked.push({ t: best.e.time, corner: best.r.corner, moved: best.r.moves.length });
  }
  console.log(d, 'holds', picked.length, picked.map(p => p.t.toFixed(2) + 's/칸' + p.corner + (p.moved ? '(옮김' + p.moved + ')' : '')).join(' '));
}
if (write) { fs.writeFileSync(file, JSON.stringify(j)); console.log('written', file); }
