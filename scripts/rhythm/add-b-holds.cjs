// V1885 C 사용자: 리듬팡 네온 롱노트(1차) — 기존 고정 채보의 노트 일부에 hold(초)를 붙임.
// 기준: 뒤 2~6박 동안 다른 노트가 적은 곳(음악 쉼·길게 끄는 곳 후보) + 같은 칸 다음 노트까지 롱노트 끝 + 최소 간격 확보.
// 곡을 고르게 나눠 구간마다 1개. 자동 1차 결과 — 실제 플레이 의견으로 보정할 것(채보 규칙 9).
// 사용: node scripts/rhythm/add-b-holds.cjs <song.json> [--write]
const fs = require('fs');
const file = process.argv[2], write = process.argv.includes('--write');
const j = JSON.parse(fs.readFileSync(file, 'utf8')), beat = 60 / j.bpm;
const COUNT = { EASY: 4, NORMAL: 6, HARD: 8 }, GAP = { EASY: 2.242, NORMAL: 1.898, HARD: 1.665 }, BUSY = { EASY: 1, NORMAL: 2, HARD: 3 };
for (const d of Object.keys(COUNT)) {
  const ev = j.patterns[d]; ev.forEach(e => delete e.hold);
  const cands = [];
  /* V1886 C 사용자: 롱노트는 약 3초, 복잡한 곳 말고 단순한 곳에만 — 앞 1초~끝+0.5초 안에 동시 노트 없음, 누르는 동안 다른 노트 적음 */
  const beats = Math.max(2, Math.round(3 / beat)), hold = beats * beat;
  ev.forEach((e, i) => {
    if (e.lanes.length !== 1 || e.time < 8 || e.time > j.length - 8) return;
    /* 같은 칸이 롱노트 앞뒤로 비어 있어야 함 — 원래 칸이 안 되면 그 시각에 비어 있는 다른 칸으로 옮김(박자·시각은 그대로) */
    const freeLane = L0 => !ev.some(x => x !== e && x.lanes.includes(L0) && x.time > e.time - GAP[d] && x.time < e.time + hold + GAP[d]);
    const L = freeLane(e.lanes[0]) ? e.lanes[0] : [0, 1, 2, 3, 4, 5, 6, 7, 8].find(freeLane);
    if (L === undefined) return;
    const during = ev.filter(x => x.time > e.time + .01 && x.time < e.time + hold);
    if (during.some(x => x.lanes.length > 1)) return; /* 사용자: 한 손은 롱노트, 다른 손으로 다른 노트 — 누르는 동안 동시(2개) 노트만 없으면 됨 */
    const after = ev.filter(x => x.time >= e.time + hold && x.time < e.time + hold + 1.5).length;
    if (after > (+process.env.AFTER_N || (d === 'HARD' ? 3 : 2)) + (d === 'EASY' ? 0 : +(process.env.AFTER_PLUS || 0))) return; /* 사용자: 롱노트 떼자마자 빠른 박자 몰아치는 곳 제외 */
    cands.push({ i, t: e.time, beats, hold, lane: L, score: -during.length - after * .5 });
  });
  const k = COUNT[d], span = (j.length - 16) / k, picked = [];
  for (let s = 0; s < k; s++) { const a = 8 + s * span, b = a + span, c = cands.filter(x => x.t >= a && x.t < b && !picked.some(p => Math.abs(p.t - x.t) < 4)).sort((x, y) => y.score - x.score)[0]; if (c) picked.push(c); }
  for (const p of picked) { ev[p.i].hold = +(p.hold - .02).toFixed(3); ev[p.i].lanes = [p.lane]; }
  console.log(d, 'holds', picked.length, picked.map(p => p.t.toFixed(2) + 's/' + p.beats + 'beat').join(' '));
}
if (write) { fs.writeFileSync(file, JSON.stringify(j)); console.log('written', file); }
