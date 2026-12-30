/* V2304 C 사용자: 모든 게임 튜토리얼 — 화면 위 네모 표시 + 연결선 + 따라 누르기(공통 부품).
   marker() = 네모·선만 그림(두더지팡 실제 연습에서도 씀), start() = 멈춰 둔 게임 화면 위에서 한 단계씩 안내. */
(function (root) {
  'use strict';
  const MG = root.MoleGame, NS = 'http://www.w3.org/2000/svg';
  const PREFIX = 'mole.coach.', IDS = ['beach', 'neon', 'cannon', 'snake', 'boss'];
  const ko = () => root.FGH.I18N.lang === 'ko', t = (a, b) => (ko() ? a : b);
  function shouldShow(id) { try { return localStorage.getItem(PREFIX + id) !== '1'; } catch (e) { return false; } }
  function mark(id) { try { localStorage.setItem(PREFIX + id, '1'); } catch (e) { /* 저장 불가 = 이번만 */ } }
  function resetAll() { try { IDS.forEach((id) => localStorage.removeItem(PREFIX + id)); } catch (e) { /* 무시 */ } }

  /* 네모 자리: 요소·함수·{x,y,w,h}. 화면에 없으면 null */
  function rectOf(at) {
    const v = typeof at === 'function' ? at() : at; if (!v) return null;
    if (v.getBoundingClientRect) { const r = v.getBoundingClientRect(); return r.width > 2 && r.height > 2 ? { x: r.left, y: r.top, w: r.width, h: r.height } : null; }
    return v.w > 0 ? v : null;
  }
  function edge(a, b) { // a 가운데 → b 가운데 선이 a 테두리와 만나는 점
    const ax = a.x + a.w / 2, ay = a.y + a.h / 2, dx = b.x + b.w / 2 - ax, dy = b.y + b.h / 2 - ay;
    const k = Math.min(dx ? a.w / 2 / Math.abs(dx) : 9, dy ? a.h / 2 / Math.abs(dy) : 9, 1); return [ax + dx * k, ay + dy * k];
  }
  function marker(dim) {
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'coach-mark'); svg.setAttribute('aria-hidden', 'true');
    const shade = document.createElementNS(NS, 'path'); shade.setAttribute('class', 'coach-shade'); shade.setAttribute('fill-rule', 'evenodd'); if (dim) svg.appendChild(shade);
    const tags = document.createElement('div'); tags.className = 'coach-tags'; document.body.append(svg, tags);
    let key = '';
    function draw(boxes, links) { // boxes: [{at,label,tone}] → 화면에 있는 네모 자리들을 돌려줌
      const W = root.innerWidth, H = root.innerHeight, R = boxes.map((b) => { const r = rectOf(b.at); if (!r) return null; const x = Math.max(3, r.x - 4), y = Math.max(3, r.y - 4); return { x, y, w: Math.min(W - 3, r.x + r.w + 4) - x, h: Math.min(H - 3, r.y + r.h + 4) - y }; });
      const k = JSON.stringify([W, H, R.map((r) => r && [r.x, r.y, r.w, r.h].map(Math.round)), boxes.map((b) => [b.label, b.tone]), links]); if (k === key) return R; key = k;
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.querySelectorAll('.coach-box,.coach-line,.coach-dot').forEach((e) => e.remove()); tags.replaceChildren();
      shade.setAttribute('d', 'M0 0H' + W + 'V' + H + 'H0Z' + R.filter(Boolean).map((r) => 'M' + r.x + ' ' + r.y + 'h' + r.w + 'v' + r.h + 'h' + -r.w + 'Z').join(''));
      (links || []).forEach(([a, b]) => {
        if (!R[a] || !R[b]) return; const p = edge(R[a], R[b]), q = edge(R[b], R[a]);
        const l = document.createElementNS(NS, 'path'); l.setAttribute('class', 'coach-line'); l.setAttribute('d', 'M' + p + 'L' + q); svg.appendChild(l);
        [p, q].forEach((c) => { const d = document.createElementNS(NS, 'circle'); d.setAttribute('class', 'coach-dot'); d.setAttribute('cx', c[0]); d.setAttribute('cy', c[1]); d.setAttribute('r', 5); svg.appendChild(d); });
      });
      R.forEach((r, i) => {
        if (!r) return; const b = document.createElementNS(NS, 'rect'); b.setAttribute('class', 'coach-box' + (boxes[i].tone ? ' is-' + boxes[i].tone : ''));
        for (const n of ['x', 'y']) b.setAttribute(n, r[n]); b.setAttribute('width', r.w); b.setAttribute('height', r.h); b.setAttribute('rx', Math.min(12, r.w / 4, r.h / 4)); svg.appendChild(b);
        if (!boxes[i].label) return; const s = document.createElement('span'); s.textContent = boxes[i].label; if (boxes[i].tone) s.className = 'is-' + boxes[i].tone;
        const below = r.y < 34; s.style.left = Math.max(34, Math.min(W - 34, r.x + r.w / 2)) + 'px'; s.style.top = (below ? r.y + r.h + 13 : r.y - 1) + 'px'; tags.appendChild(s);
      });
      return R;
    }
    return { draw, remove() { svg.remove(); tags.remove(); } };
  }

  /* steps: { say:[한,영], boxes:[{at,label:[한,영],tone}], links:[[0,1]], tap: 눌러야 할 네모 번호(없으면 '다음' 단추), ring: 박자 맞춰 누르기, ok:[한,영] } */
  function start({ id, steps, alive, onDone }) {
    const layer = document.createElement('div'); layer.className = 'coach-layer'; layer.setAttribute('role', 'dialog'); layer.setAttribute('aria-modal', 'true'); layer.setAttribute('aria-label', t('튜토리얼', 'Tutorial'));
    const m = marker(true), bar = document.createElement('div'); bar.className = 'mole-tut coach-bar';
    const dots = document.createElement('div'); dots.className = 'mole-tut-dots'; steps.forEach(() => dots.appendChild(document.createElement('i')));
    const say = document.createElement('p'), next = document.createElement('button'); next.type = 'button'; next.className = 'coach-next'; next.textContent = t('다음', 'Next');
    const skip = document.createElement('button'); skip.type = 'button'; skip.className = 'coach-skip'; skip.textContent = t('건너뛰기', 'Skip');
    const row = document.createElement('div'); row.className = 'coach-row'; row.append(skip, next); bar.append(dots, say, row);
    const hand = document.createElement('i'); hand.className = 'mole-tut-hand coach-hand'; const ring = document.createElement('i'); ring.className = 'coach-ring'; layer.append(ring, bar, hand); document.body.appendChild(layer);
    const PERIOD = 1700, AT = .78; // 고리가 네모에 딱 맞는 순간 = 한 바퀴의 78%
    let i = -1, raf = 0, closed = false, boxes = [], rects = [], waiting = 0, ringAt = 0;
    function text(s, tone) { say.textContent = s; bar.dataset.tone = tone || ''; bar.classList.remove('is-in'); void bar.offsetWidth; bar.classList.add('is-in'); }
    function go(n) {
      i = n; if (i >= steps.length) return finish(); const S = steps[i]; waiting = 0; ringAt = performance.now();
      boxes = S.boxes.map((b) => ({ at: b.at, tone: b.tone, label: b.label ? t(...b.label) : '' })); text(t(...S.say)); next.hidden = S.tap != null; next.textContent = i === steps.length - 1 ? t('게임 시작', 'Start') : t('다음', 'Next');
      [...dots.children].forEach((d, k) => { d.className = k < i ? 'is-done' : k === i ? 'is-now' : ''; }); place();
    }
    function place() { // 안내 글은 네모를 가장 덜 가리는 높이에
      rects = m.draw(boxes, steps[i].links); const h = bar.offsetHeight, H = root.innerHeight; let best = 0, score = 1e9;
      for (let y = 8; y + h < H - 8; y += 12) { let s = Math.abs(y + h / 2 - H * .4) * .02; for (const r of rects) if (r) s += Math.max(0, Math.min(y + h, r.y + r.h + 14) - Math.max(y, r.y - 30)) * 4;
        for (const [a, b] of steps[i].links || []) if (rects[a] && rects[b]) { const p = edge(rects[a], rects[b])[1], q = edge(rects[b], rects[a])[1]; s += Math.max(0, Math.min(y + h, Math.max(p, q)) - Math.max(y, Math.min(p, q))); } // 연결선도 되도록 안 가림
        if (s < score) { score = s; best = y; } }
      bar.style.top = best + 'px';
    }
    function pass() { const S = steps[i]; waiting = performance.now() + 850; text(t(...(S.ok || ['잘했어요!', 'Nice!'])), 'good'); hand.hidden = true; ring.hidden = true; MG.HitFx.uiTap(1); }
    function press(e) {
      if (closed || e.target.closest('button')) return; e.preventDefault(); const S = steps[i], r = S && S.tap != null && rects[S.tap]; if (!r || waiting) return;
      if (e.clientX < r.x - 10 || e.clientX > r.x + r.w + 10 || e.clientY < r.y - 10 || e.clientY > r.y + r.h + 10) return;
      if (S.ring) { const off = ((performance.now() - ringAt) % PERIOD) / PERIOD - AT; if (Math.abs(off) > .17) { text(off < 0 ? t('조금 빨라요!\n고리가 딱 맞을 때 누르세요', 'A bit early!\nTap when the ring fits') : t('조금 늦었어요!\n고리가 딱 맞을 때 누르세요', 'A bit late!\nTap when the ring fits'), 'bad'); return; } }
      pass();
    }
    function frame() {
      if (closed) return; if (!alive()) return close();
      raf = requestAnimationFrame(frame); if (waiting) { if (performance.now() >= waiting) go(i + 1); return; }
      const S = steps[i], had = rects.filter(Boolean).length; rects = m.draw(boxes, S.links); if (rects.filter(Boolean).length !== had) place();
      const r = S.tap != null && rects[S.tap]; hand.hidden = !r; ring.hidden = !(r && S.ring);
      if (!r) { next.hidden = false; return; } // 누를 곳이 화면에 없으면 막히지 않게 '다음'
      next.hidden = true; const s = Math.min(76, Math.max(46, r.w * .7)); hand.style.setProperty('--hs', s + 'px'); hand.style.transform = 'translate(' + Math.min(root.innerWidth - s, r.x + r.w * .52) + 'px,' + (r.y + r.h * .5) + 'px)';
      if (S.ring) { const q = ((performance.now() - ringAt) % PERIOD) / PERIOD, d = Math.max(r.w, r.h), k = q < AT ? 2.3 - 1.3 * q / AT : 1 - (q - AT) * .5; ring.style.width = ring.style.height = d + 'px'; ring.style.transform = 'translate(' + (r.x + r.w / 2 - d / 2) + 'px,' + (r.y + r.h / 2 - d / 2) + 'px) scale(' + k + ')'; ring.classList.toggle('is-now', Math.abs(q - AT) < .13); }
    }
    function close() { if (closed) return; closed = true; cancelAnimationFrame(raf); m.remove(); layer.remove(); }
    function finish() { if (closed) return; mark(id); close(); onDone(); }
    layer.addEventListener('pointerdown', press); next.addEventListener('click', () => { if (!waiting) go(i + 1); }); skip.addEventListener('click', finish);
    go(0); raf = requestAnimationFrame(frame); return { close };
  }
  /* 약속(promise)으로 기다리는 게임용: 다 끝나면 true, 도중에 나가면 false */
  function gate(o) { return new Promise((res) => { let done = false; const end = (v) => { if (!done) { done = true; res(v); } }; const watch = () => { if (done) return; if (!o.alive()) return end(false); setTimeout(watch, 300); }; start(Object.assign({}, o, { onDone: () => end(true) })); watch(); }); }

  MG.GameCoach = { shouldShow, resetAll, marker, start, gate };
})(window);
