/* V2304 C 사용자: 튜토리얼 — 실제 게임판에서 직접 쳐 보며 배우기.
   하트·점수·시간·미션은 건드리지 않음(전용 등장 관리자를 따로 쓰고, 타격 연출만 냄). game.js 가 라운드 시작 전에 부름. */
(function (root) {
  'use strict';
  const MG = root.MoleGame, KEY = 'mole.tutorial.v1';
  const ko = () => root.FGH.I18N.lang === 'ko', t = (a, b) => (ko() ? a : b);
  function shouldShow() { try { return localStorage.getItem(KEY) !== '1'; } catch (e) { return false; } }
  function mark(done) { try { if (done) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch (e) { /* 저장 불가 = 이번만 */ } }

  /* cells: 0 = 왼쪽 위. 위 줄은 안내 글이 덮으므로 가운데·아래 줄만 씀. ok = 쳐야 할 것, good·bomb = 참아야 할 것 */
  const STEPS = [
    { say: ['금색 테두리 두더지가 나왔어요!\n같은 자리 버튼을 누르세요', 'A mole with a gold outline!\nPress the button in the same spot'], moles: [[4, 'phone']], hint: 0 },
    { say: ['나오는 순서대로\n빨리 잡아 보세요!', 'Hit them quickly\nin the order they pop up!'], moles: [[3, 'drink'], [7, 'thief'], [5, 'smoke']], gap: 450, hint: 1800 },
    { say: ['빨간 테두리는 치면 안 돼요!\n들어갈 때까지 기다리세요', 'Never hit a red outline!\nWait until it goes back down'], moles: [[4, 'good']], stay: 2.6 },
    { say: ['폭탄은 피하고\n금색 테두리만 치세요!', 'Avoid the bomb.\nHit only the gold outline!'], moles: [[3, 'bomb'], [5, 'phone']], hint: 1800 },
    { say: ['황금 두더지는 보너스!\n보이면 꼭 잡으세요', 'Golden moles give bonuses!\nAlways hit them'], moles: [[4, 'golden']], hint: 900 }
  ];

  /* api: board, alive(), spawnPoints, makeScheduler(), setScheduler(s), sync(), hammer, flash(id), frameKey(regionId), clear() */
  function start(api, onDone) {
    const scheduler = api.makeScheduler();
    const n = Math.round(Math.sqrt(api.spawnPoints.length)) || 3;
    const regionAt = (cell) => (Math.floor(cell / 3) + (n - 3)) * n + (cell % 3); // 판이 3칸보다 커도 아래 3줄의 왼쪽 3칸
    const bar = document.createElement('div'); bar.className = 'mole-tut'; bar.setAttribute('role', 'status');
    const dots = document.createElement('div'); dots.className = 'mole-tut-dots'; STEPS.forEach(() => dots.appendChild(document.createElement('i')));
    const say = document.createElement('p'); bar.append(dots, say);
    const skip = document.createElement('button'); skip.type = 'button'; skip.className = 'mole-tut-skip'; skip.textContent = t('건너뛰기', 'Skip');
    const hand = document.createElement('i'); hand.className = 'mole-tut-hand'; hand.hidden = true;
    const lines = MG.GameCoach.marker(false); // 사용자: 망치·두더지 네모 + 연결선
    api.board.append(bar, skip); document.body.appendChild(hand);
    let raf = 0, last = performance.now(), closed = false, step = -1, queue = [], pops = [], nextAt = 0, waiting = 0, failed = false, card = null;

    function text(s, tone) { say.textContent = s; bar.dataset.tone = tone || ''; bar.classList.remove('is-in'); void bar.offsetWidth; bar.classList.add('is-in'); }
    function begin(i) {
      step = i; failed = false; waiting = 0; pops = []; const S = STEPS[i];
      text(t(...S.say));
      [...dots.children].forEach((d, k) => { d.className = k < i ? 'is-done' : k === i ? 'is-now' : ''; });
      queue = S.moles.slice(); nextAt = performance.now() + (i ? 700 : 1100);
    }
    function spawn([cell, kind]) {
      const p = scheduler.debugForceMole(regionAt(cell), kind === 'bomb' ? 7 : 0); if (!p) return false;
      const S = STEPS[step], avoid = kind === 'good' || kind === 'bomb';
      p.hitsRequired = 1; p.good = kind === 'good'; p.golden = kind === 'golden'; p.bombKind = kind === 'bomb' ? 'normal' : null;
      p.behavior = avoid || p.golden ? null : kind;
      p.remaining = p.life = S.stay || 9999; p.avoid = avoid; p.shownAt = performance.now(); pops.push(p); return true;
    }
    function praise() { return [['잘했어요!', 'Nice!'], ['빨라요! 최고예요!', 'So quick!'], ['잘 참았어요!', 'Well held!'], ['정확해요!', 'Spot on!'], ['반짝! 완벽해요!', 'Perfect!']][step]; }
    function clearStep() { text(t(...praise()), 'good'); MG.HitFx.uiTap(1); waiting = performance.now() + 1000; }
    function fail(p) {
      failed = true; text(p.bombKind ? t('앗, 폭탄이에요!\n치면 하트가 줄어요. 다시 해 봐요', 'Oops, a bomb!\nIt costs a heart. Try again') : t('앗, 빨간 테두리예요!\n치면 하트가 줄어요. 다시 해 봐요', 'Oops, a red outline!\nIt costs a heart. Try again'), 'bad');
      scheduler.forceRetreatAll(); waiting = performance.now() + 1900;
    }

    function hit(regionId) {
      if (closed || card) return false;
      const sp = api.spawnPoints.find((s) => s.regionId === regionId); if (!sp) return false;
      const p = pops.find((q) => q.regionId === regionId && !q.dying && !(q.sinkIn > 0) && !q.killed);
      if (p) { const r = scheduler.resolveHit(p.id); if (!r) return false; }
      api.hammer.strike(sp.x, sp.y, () => {
        if (closed || !api.alive()) return;
        const b = api.board, fx = MG.HitFx;
        if (!p) { fx.whiff(b, sp.x, sp.y); return; }
        if (p.avoid) {
          if (p.bombKind) fx.bombBlast(b, sp.x, sp.y); else fx.obstacleHit(b, sp.x, sp.y, 'animal');
          if (!failed) fail(p); return;
        }
        api.flash(p.id); fx.moleHit(b, sp.x, sp.y, true); setTimeout(() => fx.moleVoice(), 90);
      }, api.frameKey(regionId), regionId);
      return !p || p.avoid;
    }

    function hintAt(now) {
      const S = STEPS[step]; if (!S || S.hint == null || waiting) return null;
      const p = pops.find((q) => !q.avoid && !q.killed); return p && now - p.shownAt > S.hint + 350 ? p : null;
    }
    let marked = null;
    function markButton(p) {
      const btn = p ? document.querySelector('#lane-button-bar .lane-button[data-region="' + p.regionId + '"]') : null;
      if (btn !== marked) { marked?.classList.remove('mole-tut-target'); btn?.classList.add('mole-tut-target'); marked = btn; hand.hidden = !btn; }
      const mole = p && api.moleRect(p.regionId), hammer = document.querySelector('#mole-hammer-layer .lane-hammer');
      if (btn && mole && hammer) lines.draw([{ at: mole, label: t('두더지', 'Mole') }, { at: btn, label: '' }, { at: hammer, label: t('망치', 'Hammer') }], [[1, 0], [2, 0]]); else lines.draw([], []);
      if (btn) { const r = btn.getBoundingClientRect(); hand.style.transform = 'translate(' + (r.left + r.width * .52) + 'px,' + (r.top + r.height * .5) + 'px)'; hand.style.setProperty('--hs', r.width * .72 + 'px'); }
    }

    function frame(now) {
      if (closed) return;
      if (!api.alive()) { close(); return; } // 그 사이 게임에서 나감
      const dt = Math.min(.1, Math.max(0, (now - last) / 1000)); last = now;
      scheduler.tick(dt, false); api.hammer.update(dt); api.sync();
      if (!card) {
        const real = performance.now();
        if (waiting) { if (real >= waiting && !scheduler.getActivePops().length) { if (failed) begin(step); else if (step + 1 < STEPS.length) begin(step + 1); else ready(); } }
        else {
          if (queue.length && real >= nextAt && spawn(queue[0])) { queue.shift(); nextAt = real + (STEPS[step].gap || 0); }
          if (!queue.length && pops.length) {
            const targets = pops.filter((p) => !p.avoid), avoid = pops.filter((p) => p.avoid);
            if (targets.length ? targets.every((p) => p.dying) : avoid.every((p) => p.dying)) { scheduler.forceRetreatAll(); clearStep(); }
          }
        }
        markButton(card ? null : hintAt(real));
      }
      raf = requestAnimationFrame(frame);
    }

    function ready() {
      bar.hidden = true; skip.hidden = true;
      card = document.createElement('div'); card.className = 'mole-tut-ready';
      const h = document.createElement('strong'); h.textContent = t('연습 끝! 준비됐나요?', 'All set! Ready?');
      const p = document.createElement('p'); p.textContent = t('60초 동안 장난꾸러기 두더지를\n' + MG.Progress.CLEAR_PERCENT + '% 이상 잡으면 성공이에요', 'Catch at least ' + MG.Progress.CLEAR_PERCENT + '% of the\nprankster moles in 60 seconds');
      const b = document.createElement('button'); b.type = 'button'; b.className = 'mole-guide-confirm ws-action-frame'; b.textContent = t('준비됐어요!', 'Ready!');
      b.addEventListener('click', finish); card.append(h, p, b); api.board.appendChild(card); b.focus({ preventScroll: true });
    }
    function close() { closed = true; cancelAnimationFrame(raf); marked?.classList.remove('mole-tut-target'); hand.remove(); lines.remove(); bar.remove(); skip.remove(); card?.remove(); }
    function finish() { if (closed) return; mark(true); close(); api.clear(); onDone(); }
    skip.addEventListener('click', finish);
    api.setScheduler(scheduler); begin(0); raf = requestAnimationFrame(frame);
    return { hit };
  }

  MG.MoleTutorial = { shouldShow, mark, start };
})(window);
