/* V2318 C 사용자: 두더지팡 보너스 게임 369팡(2라운드 뒤)·248팡(4라운드 뒤).
   1부터 30까지 — 정한 숫자가 들어간 수는 'PANG!', 아니면 두더지를 친다. 틀리면 끝(하트는 그대로).
   화면과 무관한 판정. 보스전(order-game.js)과 같은 모양이라 game.js 의 순서 게임 화면을 그대로 쓴다. */
(function (root) {
  'use strict';
  const TYPES = { 2: [3, 6, 9], 4: [2, 4, 8], 6: 'red' /* 무궁화 = bonus-red.js */ }, LAST = 30, SHOW = 10, COIN = 10, SINK = 0.35;
  const BEHAVIORS = ['phone', 'thief', 'drink'];
  function create(opts) {
    const digits = opts.digits, rnd = opts.random || Math.random, points = opts.spawnPoints, last = opts.last || LAST, quick = opts.quick || 1;
    const pick = (a) => a[Math.min(a.length - 1, Math.floor(rnd() * a.length))];
    const claps = (n) => String(n).split('').filter((d) => digits.includes(+d)).length;
    const stats = { score: 0, missions: 0 };
    let time = 0, id = 1, n = 0, need = 0, did = 0, left = 0, limit = 1, phase = 'idle', wait = 0, result = '', pops = [], spot = -1;
    const live = () => pops.find((p) => !p.dying && p.hitAt < 0);
    const sink = (p) => { p.dying = true; p.goneAt = time + SINK / quick; };
    function next() {
      n += 1; need = claps(n); did = 0; phase = 'play';
      limit = left = (1.9 - .7 * (n - 1) / (last - 1)) * (need > 1 ? 1.35 : 1) / quick + (n === 1 ? 1.5 : 0); // 첫 수는 여유 있게
      const free = points.filter((p) => p.regionId !== spot && !pops.some((q) => q.regionId === p.regionId)), p = pick(free); spot = p.regionId;
      pops.push({ id: id++, type: 'mole', x: p.x, y: p.y, regionId: p.regionId, poseIndex: 0, remaining: 99, quick, hitsRequired: 1, hitsTaken: 0, dying: false, killed: false,
        good: false, behavior: pick(BEHAVIORS), bombKind: null, tint: null, hat: Math.floor(rnd() * 8), hitAt: -1, goneAt: -1 });
    }
    function good() { stats.missions = n; stats.score += need > 1 ? 300 : 150; phase = 'gap'; wait = n >= last ? .6 : .2 / quick; if (n >= last) result = 'clear'; }
    function bad(why) { phase = 'gap'; wait = 1.3; result = why; const p = live(); if (p) sink(p); }
    return {
      bonus: digits, last, stats, missionGoal: last, round: 1, tick(dt) {
        time += dt;
        pops.forEach((p) => { if (p.hitAt >= 0 && !p.dying && time - p.hitAt > .5) sink(p); });
        pops = pops.filter((p) => !p.dying || time < p.goneAt);
        if (phase === 'gap') { if ((wait -= dt) <= 0) { if (result) phase = 'over'; else next(); } return; }
        if (phase === 'play' && (left -= dt) <= 0) bad('late');
      },
      deploy: next,
      press(regionId) {
        const p = live();
        if (phase !== 'play' || !p || p.regionId !== regionId) return { kind: 'ignored' };
        p.hitAt = time; p.killed = true; p.hitsTaken = 1;
        const out = { popId: p.id, x: p.x, y: p.y, regionId };
        if (need) { bad('clap'); out.kind = 'bad'; } else { good(); out.kind = 'correct'; }
        return out;
      },
      clap() {
        if (phase !== 'play') return 'ignored';
        if (!need) { bad('mole'); return 'bad'; }
        if (++did < need) return 'more';
        const p = live(); if (p) sink(p);
        good(); return 'correct';
      },
      impact(popId) { const p = pops.find((q) => q.id === popId); if (p && !p.dying) sink(p); },
      correctTargets: () => [], getActivePops: () => pops, mission: () => ({ clues: [], progress: 0 }), inputOpen: () => phase === 'play', phase: () => phase, lives: () => opts.hearts,
      view: () => ({ n, need, did, left, limit, phase, result, spot, answer: phase !== 'play', ask: phase === 'play' && n > SHOW })
    };
  }
  const api = { TYPES, LAST, COIN, create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) { root.MoleGame = root.MoleGame || {}; root.MoleGame.BonusClap = api; }
})(typeof window !== 'undefined' ? window : null);
