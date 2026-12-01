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
  ev.forEach((e, i) => {
    if (e.lanes.length !== 1 || e.time < 8 || e.time > j.length - 8) return;
    const L = e.lanes[0], next = ev.slice(i + 1).find(x => x.lanes.includes(L)), room = (next ? next.time : j.length) - e.time - GAP[d];
    const beats = Math.min(6, Math.floor(room / beat)); if (beats < 2) return;
    const hold = beats * beat, busy = ev.filter(x => x.time > e.time + .01 && x.time < e.time + hold).length;
    if (busy > BUSY[d] * Math.ceil(beats / 2)) return;
    cands.push({ i, t: e.time, beats, hold, score: beats - busy * .7 });
  });
  const k = COUNT[d], span = (j.length - 16) / k, picked = [];
  for (let s = 0; s < k; s++) { const a = 8 + s * span, b = a + span, c = cands.filter(x => x.t >= a && x.t < b && !picked.some(p => Math.abs(p.t - x.t) < 4)).sort((x, y) => y.score - x.score)[0]; if (c) picked.push(c); }
  for (const p of picked) ev[p.i].hold = +(p.hold - .02).toFixed(3);
  console.log(d, 'holds', picked.length, picked.map(p => p.t.toFixed(2) + 's/' + p.beats + 'beat').join(' '));
}
if (write) { fs.writeFileSync(file, JSON.stringify(j)); console.log('written', file); }
