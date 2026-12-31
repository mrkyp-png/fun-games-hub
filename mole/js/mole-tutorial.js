/* V2304 C 사용자: 튜토리얼 — 실제 게임판에서 직접 쳐 보며 배우기.
   하트·점수·시간·미션은 건드리지 않음(전용 등장 관리자를 따로 쓰고, 타격 연출만 냄). game.js 가 라운드 시작 전에 부름. */
(function (root) {
  'use strict';
  const MG = root.MoleGame, KEY = 'mole.tutorial.v1';
  const ko = () => root.FGH.I18N.lang === 'ko', t = (a, b) => (ko() ? a : b);
  const seen = (k) => { try { return localStorage.getItem(k) === '1'; } catch (e) { return true; } };
  function resetAll() { try { Object.keys(localStorage).filter((k) => k.startsWith('mole.tutorial.')).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* 무시 */ } }

  /* 칸 번호: 0 = 왼쪽 위. 위 줄은 안내 글이 덮으므로 가운데·아래 줄만 씀.
     두더지 종류: drink·smoke·phone·thief(칠 것) / bomb·color0~3(참을 것, 노랑·초록·분홍·검정) / golden / double(2연타). '!' 가 앞에 붙으면 참을 것 ↔ 칠 것이 뒤바뀜 */
  const FOUR = [[3, 'drink'], [4, 'thief'], [5, 'smoke'], [7, 'phone']];
  const NAMES = { drink: ['콜라', 'Cola'], thief: ['도둑', 'Thief'], smoke: ['방귀', 'Fart'], phone: ['게임', 'Gamer'], bomb: ['폭탄', 'Bomb'], color: ['색깔', 'Colored'], golden: ['황금', 'Golden'], double: ['연타', 'Multi-hit'] };
  const BASIC = [
    { say: ['금색 테두리 두더지가 나왔어요!\n같은 자리 버튼을 누르세요', 'A mole with a gold outline!\nPress the button in the same spot'], moles: [[4, 'phone']], hint: 0 },
    { say: ['나오는 순서대로\n빨리 잡아 보세요!', 'Hit them quickly\nin the order they pop up!'], moles: [[3, 'drink'], [7, 'thief'], [5, 'smoke']], gap: 450, hint: 1800, ok: ['빨라요! 최고예요!', 'So quick!'] },
    { say: ['폭탄 두더지는 치면 안 돼요!\n금색 테두리만 치세요', 'Never hit the bomb mole!\nHit only the gold outline'], moles: [[3, 'bomb'], [5, 'phone']], hint: 1800, ok: ['정확해요!', 'Spot on!'] },
    { say: ['황금 두더지는 보너스!\n보이면 꼭 잡으세요', 'Golden moles give bonuses!\nAlways hit them'], moles: [[4, 'golden']], hint: 900, ok: ['반짝! 완벽해요!', 'Perfect!'] }
  ];
  const WEAPON = {
    cannon: [{ say: ['팡팡 캐논은 연타 두더지를 치면\n가끔 저절로 연사해요!', 'On a multi-hit mole, the cannon\nsometimes fires the rest by itself!'], moles: [[4, 'triple']], hint: 0, power: 'burst', ok: ['연사 성공!', 'Burst!'] }],
    goldhammer: [{ say: ['골드 묠니르는 가끔 지진을 일으켜\n주변 두더지도 함께 잡아요!', 'Gold Mjolnir can cause a quake\nthat hits nearby moles too!'], moles: [[4, 'phone'], [3, 'drink'], [5, 'thief'], [7, 'smoke']], hint: 0, power: 'quake', ok: ['지진! 한 번에 잡았어요', 'Quake! All at once'] }],
    alipunch: [
      { say: ['돌주먹으로 두더지를 잡으면\n가끔 5초 동안 무적이 돼요!', 'Catching a mole with Stone Fist\ncan make you invincible for 5s!'], moles: [[4, 'phone']], hint: 0, power: 'invincible', ok: ['무적이 됐어요!', 'You are invincible!'] },
      { say: ['무적일 때는 모두 칠 수 있어요!\n색깔도 폭탄도 OK!', 'While invincible, hit everything!\nEven colored and bomb moles'], moles: [[3, '!color1'], [4, '!bomb'], [5, '!color2']], hint: 1800, label: true }]
  };
  // 어떤 조합에서 무엇을 알려 줄지. ctx = { light, weapon, round, rims(테두리 표시가 있는 무기인가) } → 아직 안 본 묶음만
  function plan(ctx) {
    const out = [], add = (key, steps) => { if (!seen(key)) out.push({ key, steps }); };
    if (ctx.light === 'easy') { add(KEY, BASIC); return out; }
    const pro = ctx.light === 'legend', look = !ctx.rims, L = 'mole.tutorial.look.v1', S = 'mole.tutorial.' + ctx.light + '.v1';
    if (ctx.round === 6) add('mole.tutorial.round6.v1', [{ say: ['6라운드는 반대예요!\n색깔 두더지만 잡으세요', 'Round 6 is reversed!\nHit only the colored moles'], moles: [[3, '!color1'], [4, '!phone'], [5, '!color2']], hint: 1800, label: true }]);
    else {
      if (look) add(L, [{ say: ['이제 테두리 알림이 없어요!\n이 두더지들은 모두 잡으세요', 'No more outlines!\nHit all of these moles'], moles: FOUR, hint: 0, label: true, ok: ['잘 구별했어요!', 'Good eye!'] }]);
      add(S, [
        { say: ['이 두더지들은 치면 안 돼요!\n색깔 두더지 4가지와 폭탄 두더지', 'Never hit these!\n4 colored moles and the bomb mole'], moles: [[3, 'color0'], [4, 'color1'], [5, 'color2'], [7, 'color3'], [8, 'bomb']], stay: 4.6, label: true, ok: ['잘 참았어요!', 'Well held!'] },
        ...(pro || ctx.weapon === 'alipunch' ? [] : [{ say: ['두 번 쳐야 하는 두더지도 있어요\n빨갛게 변하면 한 번 더!', 'Some moles need two hits.\nWhen it turns red, hit again!'], moles: [[4, 'double']], hint: 0, label: true }]),
        { say: ['이제 스스로 해 봐요!\n칠 두더지만 골라 치세요', 'Now try it yourself!\nHit only the right moles'], moles: [[3, 'color1'], [4, 'thief'], [5, 'bomb'], [7, 'drink']], hint: 6000, ok: ['완벽해요!', 'Perfect!'] }]);
    }
    if (WEAPON[ctx.weapon]) add('mole.tutorial.weapon.' + ctx.weapon + '.v1', WEAPON[ctx.weapon]);
    return out;
  }
  const shouldShow = (ctx) => plan(ctx).length > 0;

  /* api: board, alive(), spawnPoints, makeScheduler(), setScheduler(s), sync(), hammer, flash(id), frameKey(regionId), clear(), ctx */
  function start(api, onDone) {
    const parts = plan(api.ctx), STEPS = parts.flatMap((q) => q.steps), weapon = api.ctx.weapon;
    const scheduler = api.makeScheduler();
    const n = Math.round(Math.sqrt(api.spawnPoints.length)) || 3;
    const regionAt = (cell) => (Math.floor(cell / 3) + (n - 3)) * n + (cell % 3); // 판이 3칸보다 커도 아래 3줄의 왼쪽 3칸
    const bar = document.createElement('div'); bar.className = 'mole-tut'; bar.setAttribute('role', 'status');
    const dots = document.createElement('div'); dots.className = 'mole-tut-dots'; STEPS.forEach(() => dots.appendChild(document.createElement('i')));
    const say = document.createElement('p'); bar.append(dots, say);
    const skip = document.createElement('button'); skip.type = 'button'; skip.className = 'mole-tut-skip'; skip.textContent = t('건너뛰기', 'Skip');
    const hand = document.createElement('i'); hand.className = 'mole-tut-hand'; hand.hidden = true;
    const lines = MG.GameCoach.marker(false); // 사용자: 망치·두더지 네모 + 연결선
    bar.appendChild(skip); api.board.appendChild(bar); document.body.appendChild(hand);
    let raf = 0, last = performance.now(), closed = false, step = -1, queue = [], pops = [], nextAt = 0, waiting = 0, failed = false, card = null;

    function text(s, tone) { say.textContent = s; bar.dataset.tone = tone || ''; bar.classList.remove('is-in'); void bar.offsetWidth; bar.classList.add('is-in'); }
    function begin(i) {
      step = i; failed = false; waiting = 0; pops = []; const S = STEPS[i];
      text(t(...S.say));
      [...dots.children].forEach((d, k) => { d.className = k < i ? 'is-done' : k === i ? 'is-now' : ''; });
      queue = S.moles.slice(); nextAt = performance.now() + (i ? 700 : weapon === 'alipunch' ? 2400 : 1100); // 돌주먹은 처음에 가운데서 제자리로 가는 동안 두더지를 가림
    }
    function spawn([cell, kind]) {
      const flip = kind[0] === '!'; if (flip) kind = kind.slice(1);
      const color = kind.startsWith('color'), tint = +kind[5] || 0; if (color) kind = 'color'; const p = color ? scheduler.debugForceAnimal(regionAt(cell), tint) : scheduler.debugForceMole(regionAt(cell), kind === 'bomb' ? 7 : 0); if (!p) return false;
      const S = STEPS[step], avoid = (kind === 'bomb' || color) !== flip; p.kindName = kind === 'triple' ? 'double' : kind; if (color) { p.hitsTaken = 0; p.poseIndex = tint; kind = 'drink'; } else if (kind === 'double' || kind === 'triple') { p.multi = kind === 'triple' ? 3 : 2; kind = 'thief'; }
      p.hitsRequired = p.multi || 1; p.good = false; p.golden = kind === 'golden'; p.bombKind = kind === 'bomb' ? 'normal' : null;
      p.behavior = p.good || p.bombKind || p.golden ? null : kind;
      p.remaining = p.life = S.stay || 9999; p.avoid = avoid; p.shownAt = performance.now(); pops.push(p); return true;
    }
    function clearStep() { text(t(...(STEPS[step].ok || ['잘했어요!', 'Nice!'])), 'good'); MG.HitFx.uiTap(1); waiting = performance.now() + 1000; }
    function fail(p) {
      failed = true; const easy = api.ctx.light === 'easy', what = p.kindName === 'bomb' ? ['폭탄이에요', 'a bomb'] : easy ? ['빨간 테두리예요', 'a red outline'] : p.kindName === 'color' ? ['색깔 두더지예요', 'a colored mole'] : ['장난꾸러기예요', 'a prankster'];
      text(t('앗, ' + what[0] + '!\n치면 하트가 줄어요. 다시 해 봐요', 'Oops, ' + what[1] + '!\nIt costs a heart. Try again'), 'bad');
      scheduler.forceRetreatAll(); waiting = performance.now() + 1900;
    }

    function hit(regionId) {
      if (closed || card) return false;
      const sp = api.spawnPoints.find((s) => s.regionId === regionId); if (!sp) return false;
      const p = pops.find((q) => q.regionId === regionId && !q.dying && !(q.sinkIn > 0) && !q.killed);
      if (p) { const r = scheduler.resolveHit(p.id); if (!r || r.ignored) return false; if (!p.avoid) power(p); }
      strike(p, sp); return !p || p.avoid;
    }
    function strike(p, sp) {
      api.hammer.strike(sp.x, sp.y, () => {
        if (closed || !api.alive()) return;
        const b = api.board, fx = MG.HitFx;
        if (!p) { fx.whiff(b, sp.x, sp.y); return; }
        if (p.avoid) {
          if (p.bombKind) fx.bombBlast(b, sp.x, sp.y); else fx.obstacleHit(b, sp.x, sp.y, 'animal');
          if (!failed) fail(p); return;
        }
        api.flash(p.id); fx.moleHit(b, sp.x, sp.y, true); setTimeout(() => fx.moleVoice(), 90);
      }, api.frameKey(sp.regionId), sp.regionId);
    }
    // 무기 능력 시범: 실제 게임에서는 확률로 나오지만 튜토리얼에서는 꼭 보여 줌(연출만)
    function power(p) {
      const kind = STEPS[step].power, fx = MG.HitFx, b = api.board, now = step, later = (ms, f) => setTimeout(() => { if (!closed && api.alive() && step === now) f(); }, ms); if (!kind || p.powered) return; pops.forEach((q) => { q.powered = true; });
      if (kind === 'burst') { fx.burstWord(b, p.x, p.y); for (let k = 1; k < p.hitsRequired; k++) later(190 * k, () => { if (scheduler.resolveHit(p.id, { burst: true })) strike(p, { regionId: p.regionId, x: p.x, y: p.y }); }); }
      if (kind === 'invincible') later(260, () => fx.powerUpWord(b));
      if (kind === 'quake') later(240, () => { fx.skillWord(b, t('⚡ 지진!', '⚡ QUAKE!')); pops.forEach((q, k) => { if (q !== p && !q.killed) later(90 * k, () => { if (!scheduler.resolveHit(q.id, { quake: true })) return; api.flash(q.id); fx.shake(b, q.x, q.y); fx.moleHit(b, q.x, q.y, true); }); }); });
    }

    function hintAt(now) {
      const S = STEPS[step]; if (!S || S.hint == null || waiting) return null;
      const p = pops.find((q) => !q.avoid && !q.killed); return p && now - p.shownAt > S.hint + 350 ? p : null;
    }
    let marked = null;
    function markButton(p) {
      const btn = p ? document.querySelector('#lane-button-bar .lane-button[data-region="' + p.regionId + '"]') : null;
      if (btn !== marked) { marked?.classList.remove('mole-tut-target'); btn?.classList.add('mole-tut-target'); marked = btn; hand.hidden = !btn; }
      const mole = p && api.moleRect(p.regionId), hammer = document.querySelector('#mole-hammer-layer .lane-hammer, #mole-hammer-layer .lc-body:not([hidden])');
      const boxes = [], links = [], S = STEPS[step];
      if (S && S.label && !waiting) pops.forEach((q) => { if (q !== p && !q.killed && !q.dying && performance.now() - q.shownAt > 350) boxes.push({ at: api.moleRect(q.regionId), label: t(...NAMES[q.kindName]), tone: q.avoid ? 'bad' : '' }); });
      if (btn && mole) {
        const at = boxes.length; boxes.push({ at: mole, label: S.label ? t(...NAMES[p.kindName]) : t('두더지', 'Mole') }, { at: btn, label: '' }); links.push([at + 1, at]);
        if (hammer) { boxes.push({ at: hammer, label: t(...({ cannon: ['캐논', 'Cannon'], goldhammer: ['묠니르', 'Mjolnir'], alipunch: ['돌주먹', 'Fist'] }[weapon] || ['망치', 'Hammer'])) }); links.push([at + 2, at]); }
      }
      lines.draw(boxes, links);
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
      const p = document.createElement('p'); const colored = api.ctx.light !== 'easy' && api.ctx.round === 6; p.textContent = t('60초 동안 ' + (colored ? '색깔' : '장난꾸러기') + ' 두더지를\n' + MG.Progress.clearPercent(api.ctx.light) + '% 이상 잡으면 성공이에요', 'Catch at least ' + MG.Progress.clearPercent(api.ctx.light) + '% of the\n' + (colored ? 'colored' : 'prankster') + ' moles in 60 seconds');
      if (api.ctx.light !== 'easy' && api.ctx.round < 6) p.textContent += t('\n6라운드만 반대로 색깔 두더지를 쳐요!', '\nOnly round 6 is reversed: hit colored!');
      const b = document.createElement('button'); b.type = 'button'; b.className = 'mole-guide-confirm ws-action-frame'; b.textContent = t('준비됐어요!', 'Ready!');
      b.addEventListener('click', finish); card.append(h, p, b); api.board.appendChild(card); b.focus({ preventScroll: true });
    }
    function close() { closed = true; cancelAnimationFrame(raf); marked?.classList.remove('mole-tut-target'); hand.remove(); lines.remove(); bar.remove(); skip.remove(); card?.remove(); }
    function finish() { if (closed) return; parts.forEach((q) => { try { localStorage.setItem(q.key, '1'); } catch (e) { /* 저장 불가 = 이번만 */ } }); close(); api.clear(); onDone(); }
    skip.addEventListener('click', finish);
    api.setScheduler(scheduler); begin(0); raf = requestAnimationFrame(frame);
    return { hit };
  }

  MG.MoleTutorial = { shouldShow, resetAll, start };
})(window);
