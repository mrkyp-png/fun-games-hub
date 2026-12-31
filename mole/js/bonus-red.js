/* V2318 C 사용자: 6라운드 뒤 보너스 게임 '무궁화 꽃이 피었습니다'.
   술래(윗줄 가운데)가 뒤돌아 있을 때만 두더지를 치고, 돌아보면 멈춘다. 두더지는 늘 여섯 구멍에 꽉 참(사용자: 많이 먹으려다 실수하게). 60초 동안 잡을수록 코인, 30마리부터 성공, 들키면 거기서 끝(하트는 그대로).
   화면과 무관한 판정 — bonus-clap.js 와 같은 모양. */
(function (root) {
  'use strict';
  const LAST = 30, SECONDS = 60, BEATS = 10, SINK = 0.35, TAGGER = 1, HOLES = [3, 4, 5, 6, 7, 8];
  const NOTES = [392, 392, 440, 523, 440, 392, 440, 523, 587, 659], BEHAVIORS = ['phone', 'thief', 'drink'];
  const lerp = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));
  function create(opts) {
    const rnd = opts.random || Math.random, points = opts.spawnPoints, last = opts.last || LAST, quick = opts.quick || 1, at = (r) => points.find((p) => p.regionId === r);
    const pick = (a) => a[Math.min(a.length - 1, Math.floor(rnd() * a.length))];
    const stats = { score: 0, missions: 0 }, events = [];
    let time = 0, id = 1, left = SECONDS, phase = 'idle', wait = 0, turn = 0, beat = 0, plan = [], fake = -1, refill = 0, yaw = Math.PI, result = '', pops = [], tagger = null;
    const live = (p) => !p.dying && p.hitAt < 0, sink = (p) => { p.dying = true; p.goneAt = time + SINK / quick; };
    function pop(regionId, good) {
      const p = at(regionId);
      return { id: id++, type: 'mole', x: p.x, y: p.y, regionId, poseIndex: 0, remaining: 99, quick, hitsRequired: 1, hitsTaken: 0, dying: false, killed: false,
        good, behavior: good ? null : pick(BEHAVIORS), bombKind: null, tint: null, hat: good ? 2 : pick([0, 1, 3, 4, 5, 6, 7]), leaveAt: good || !opts.stay ? Infinity : time + opts.stay * (.8 + rnd() * .5), hitAt: -1, goneAt: -1 };
    }
    function fill() {
      const free = HOLES.filter((r) => !pops.some((p) => p.regionId === r)); if (free.length) pops.push(pop(pick(free), false));
    }
    function chant() { // 갈수록 빨라짐. kind 1 = 끝을 후다닥, 2 = 끝에서 뜸, 넷째부터는 가끔 도는 척(fake)
      const q = turn++, total = lerp(3.3, 1.7, q / 11), kind = q < 2 ? 0 : Math.floor(rnd() * 3);
      const w = Array.from({ length: BEATS }, (_, i) => kind === 1 ? (i < 6 ? 1.25 : .4) : kind === 2 ? (i < 7 ? .75 : i === 8 ? 2.6 : .9) : 1), sum = w.reduce((a, b) => a + b, 0);
      plan = w.map((v) => v / sum * total); beat = 0; fake = q >= 4 && rnd() < .4 ? 4 + Math.floor(rnd() * 4) : -1; phase = 'go'; wait = .35;
    }
    function rotate(target, dt, speed) { const d = target - yaw, s = speed * dt; yaw += Math.abs(d) <= s ? d : Math.sign(d) * s; }
    function end(why, hold) { result = why; phase = 'end'; wait = hold; }
    return {
      bonus: 'red', last, stats, missionGoal: last, round: 1, seconds: SECONDS, events,
      deploy() { tagger = pop(TAGGER, true); phase = 'gap'; wait = .7; },
      tick(dt) {
        time += dt;
        pops.forEach((p) => { if (p.hitAt >= 0 && !p.dying && time - p.hitAt > .5) sink(p); });
        pops.forEach((p) => { if (live(p) && time >= p.leaveAt) sink(p); }); // 노말·프로 = 잠깐 있다가 들어가고 다른 두더지가 나옴
        pops = pops.filter((p) => !p.dying || time < p.goneAt);
        if (phase === 'end') { if (result === 'caught') rotate(0, dt, 17); if ((wait -= dt) <= 0) phase = 'over'; return; }
        if ((left -= dt) <= 0) { left = 0; pops.filter(live).forEach(sink); end(stats.missions >= last ? 'clear' : 'late', 1); return; }
        if (phase === 'gap') { rotate(Math.PI, dt, 9); if ((wait -= dt) <= 0) chant(); return; }
        if (phase === 'go') {
          rotate(Math.PI, dt, 14);
          if ((refill -= dt) <= 0) { refill = .05; fill(); }
          if ((wait -= dt) > 0) return;
          if (beat === fake) { fake = -1; phase = 'fake'; wait = .42; return; }
          if (beat >= BEATS) { phase = 'turn'; wait = .25; events.push({ turn: true }); return; } // 이 0.25초 동안 누른 것은 봐줌
          events.push({ note: NOTES[beat] }); wait = plan[beat++]; return;
        }
        if (phase === 'fake') { rotate(Math.PI * .55, dt, 12); if ((wait -= dt) <= 0) phase = 'go'; return; }
        if (phase === 'turn') { rotate(0, dt, 17); if ((wait -= dt) <= 0) { phase = 'watch'; wait = lerp(1, 1.3, turn / 10) + rnd() * .8; } return; }
        if (phase === 'watch') { rotate(0, dt, 17); if ((refill -= dt) <= 0) { refill = .1; fill(); } if ((wait -= dt) <= 0) { phase = 'gap'; wait = .45; } }
      },
      press(regionId) {
        const p = pops.find((q) => q.regionId === regionId && live(q)), spot = at(regionId);
        if (!spot || regionId === TAGGER || (phase !== 'watch' && phase !== 'go' && phase !== 'fake')) return { kind: 'ignored' };
        if (phase === 'watch') { end('caught', 1.6); return { kind: 'bad', popId: 0, x: spot.x, y: spot.y, regionId }; }
        if (!p) return { kind: 'ignored' };
        p.hitAt = time; p.killed = true; p.hitsTaken = 1; stats.missions += 1; stats.score += 100;
        if (stats.missions === last) events.push({ goal: true });
        return { kind: 'correct', popId: p.id, x: p.x, y: p.y, regionId };
      },
      clap: () => 'ignored',
      impact(popId) { const p = pops.find((q) => q.id === popId); if (p && !p.dying) sink(p); },
      correctTargets: () => [], getActivePops: () => tagger ? [tagger, ...pops] : pops, mission: () => ({ clues: [], progress: 0 }), inputOpen: () => phase === 'go', phase: () => phase, lives: () => opts.hearts,
      view: () => ({ phase, result, left, limit: SECONDS, said: phase === 'go' || phase === 'fake' ? beat / BEATS : phase === 'gap' || phase === 'idle' ? 0 : 1, yaw, watching: phase === 'turn' || phase === 'watch' || result === 'caught' })
    };
  }
  const api = { TAGGER, HOLES, LAST, SECONDS, create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) { root.MoleGame = root.MoleGame || {}; root.MoleGame.BonusRed = api; }
})(typeof window !== 'undefined' ? window : null);
