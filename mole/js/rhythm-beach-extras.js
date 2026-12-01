/* V1857 C 사용자: 리듬팡 비치 추가 연출·기믹 — 착지 모래 튀김, 콤보 노을, 갈매기 그림자(옅게 1초), 센 바람 구간(노트가 가장 몰린 8초, 4번 모자 날아갔다 돌아옴).
   콤보 노을 바다는 rhythm-beach(-ocean).js, 놓친 뒤 반응은 rhythm-beach-moles.js
   V1859 C 사용자: 비치볼 = 상대 무기 — 하드 모드에서만, 화면 아래 가장자리 아무 곳에서 날아와 아무 과녁으로(박자와 상관없는 무작위 시각).
   맞히면 그 무기 점수 2배, 못 맞히면 MISS + 바다에 떨어져 반쯤 잠긴 채 5초(시야 방해) 뒤 사라짐. 파도 진행 줄·박자 물결 삭제 */
(function (root) {
 'use strict';
 const BALL_SRC = 'assets/rhythm/beach-ball-v1857.png', WIND_LEN = 8, RAMP = 1, SINK = .8, FLOAT = 5, FADE = .5;
 function create(screen, stage, moles, visual, onBallMiss) {
  const reduced = root.matchMedia('(prefers-reduced-motion: reduce)');
  const layer = document.createElement('div'); layer.className = 'rp-beach-fx'; layer.setAttribute('aria-hidden', 'true'); stage.appendChild(layer);
  const shadow = document.createElement('i'); shadow.className = 'rp-gull-shadow'; layer.appendChild(shadow);
  const windTag = document.createElement('b'); windTag.className = 'rp-wind-tag'; windTag.textContent = 'WIND!'; layer.appendChild(windTag);
  const grains = Array.from({ length: 48 }, () => { const g = document.createElement('i'); g.className = 'rp-sand-grain'; layer.appendChild(g); return g; });
  // 공 하나 = 잠김용 틀(아래 절반 가림) + 공 그림
  // V1869 C 사용자: 비치볼은 무기들보다 뒤(바다에 떠 있을 때 무기가 그 앞으로 지나감) → 무기 층(z 4)보다 아래 층
  const ballLayer = document.createElement('div'); ballLayer.className = 'rp-beach-balls'; ballLayer.setAttribute('aria-hidden', 'true'); const wl = stage.querySelector('[data-rp-weapons]'); stage.insertBefore(ballLayer, wl || null);
  const ballEls = Array.from({ length: 4 }, () => { const w = document.createElement('span'); w.className = 'rp-beach-ball'; w.hidden = true; const img = document.createElement('img'); img.src = BALL_SRC; img.alt = ''; w.appendChild(img); ballLayer.appendChild(w); return w; });
  let grainAt = 0, paused = false, lastSun = -1, running = false, duration = 0, windStart = -1, windOn = false, sunset = 0, nextGull = 0, lastL = null, balls = [];
  function start(list, songDuration, diff, info) {
   stop(); running = true; duration = songDuration || 0; sunset = 0; lastSun = -1; nextGull = 6 + Math.random() * 6;
   const notes = list || [];
   // 센 바람: 노트가 가장 많이 몰린 8초(곡 처음·끝 4초 제외)
   const times = notes.map(n => n.targetTime).filter(Number.isFinite).sort((a, b) => a - b); let best = -1, bestCount = 0;
   for (let a = 0, b = 0; a < times.length; a++) { while (b < times.length && times[b] < times[a] + WIND_LEN) b++; if (times[a] > 4 && times[a] + WIND_LEN < duration - 4 && b - a > bestCount) { bestCount = b - a; best = times[a]; } }
   windStart = best;
   // 비치볼 일정(하드 모드만): 8초부터 끝 3초 전까지 7~11초마다 아무 시각(박자와 상관없음). 같은 칸 무기와 0.45초, 다른 무기와 0.18초 이상 떨어진 시각·칸
   balls = [];
   /* V1886 C 사용자: 비치볼 랠리 — 4번째 곡부터, 이지·노말·하드 모두. 곡을 3등분해 구간마다 1번, 그때 비어 있는 칸에서 공이 떨어져 2박마다 3번 통통(박자에 맞춰 그 칸을 누르면 헤딩으로 계속 띄움). 다른 노트는 그대로 나옴. 시각·칸은 채보로 고정 계산(무작위 아님) */
   if (info && info.index >= 3 && info.bpm > 0) {
    const beat = 60 / info.bpm, gap = 2 * beat, N = 3, span = gap * (N - 1), fb = info.firstBeat || 0, seg = (duration - 20) / 3;
    for (let s = 0; s < 3; s++) { const a = 10 + s * seg, b = a + seg - span; let done = false;
     for (let x = a; x < b && !done; x += beat) { const t0 = fb + Math.round((x - fb) / beat) * beat;
      for (let lane = 0; lane < 4 && !done; lane++) { if (notes.some(n => n.targetLane === lane && n.targetTime > t0 - .6 && n.targetTime < t0 + span + .35)) continue; balls.push({ lane, bounces: Array.from({ length: N }, (_, k) => t0 + k * gap), idx: 0, hits: 0, state: 'fly', el: null }); done = true; } } }
   }
  }
  function stop() {
   running = false; windOn = false; balls = []; pause(false); grains.forEach(g => { if (g._anim) { g._anim.cancel(); g._anim = null; } }); /* V1877 C 사용자: 일시정지에서 그만두면 멈춤 표시가 남아 다음 판 모래가 그 자리에 멈춰 있던 것 */ ballEls.forEach(e => { e.hidden = true; e.classList.remove('is-sunk'); }); shadow.classList.remove('is-on'); windTag.classList.remove('is-on');
   if (moles && moles.setWind) moles.setWind(0); if (visual && visual.setSunset) visual.setSunset(0);
  }
  function pause(on) { paused = !!on; layer.classList.toggle('is-paused', paused); ballLayer.classList.toggle('is-paused', paused); grains.forEach(g => { if (g._anim && g._anim.playState !== 'finished') { if (paused) g._anim.pause(); else g._anim.play(); } }); }
  function holeTop(L, lane) { const r = L && L.holeRects && L.holeRects[lane]; return r ? { x: r.x + r.w / 2, y: r.y, w: r.w } : null; }
  // 누른 칸에 판정할 비치볼이 있으면 그 시간 차이(초)
  function ballDue(lane, t) { let best = null; for (const b of balls) if (b.state === 'fly' && b.lane === lane) { const d = Math.abs(t - b.bounces[b.idx]); if (!best || d < best.d) best = { ball: b, d }; } return best; }
  function ballHit(due, t, grade) {
   const b = due.ball; b.hits++; b.idx++; b.lastHit = t; if (b.idx >= b.bounces.length) { b.state = 'hit'; b.hitAt = t; } /* 마지막 통통까지 성공하면 멀리 튕겨 나감 */
   const L = lastL; if (L && L.laneX) { const tag = document.createElement('b'); tag.className = 'rp-ball-bonus'; tag.textContent = b.state === 'hit' ? 'RALLY ' + b.hits + '!' : 'RALLY ' + b.hits; tag.style.left = L.laneX[b.lane] + 'px'; tag.style.top = (L.targetY - L.weaponR * 2.2) + 'px'; layer.appendChild(tag); setTimeout(() => tag.remove(), 950); }
  }
  function place(b, x, y, size, rot, opacity) {
   if (!b.el) { b.el = ballEls.find(e => e.hidden && !balls.some(o => o !== b && o.el === e)); if (!b.el) return; }
   const e = b.el; e.hidden = false; e.style.width = size.toFixed(1) + 'px'; e.style.height = size.toFixed(1) + 'px';
   e.style.transform = 'translate(' + (x - size / 2).toFixed(1) + 'px,' + (y - size / 2).toFixed(1) + 'px)'; e.firstChild.style.transform = 'rotate(' + rot.toFixed(0) + 'deg)'; e.style.opacity = opacity.toFixed(3);
  }
  function release(b) { if (b.el) { b.el.hidden = true; b.el.classList.remove('is-sunk'); b.el = null; } b.state = 'gone'; }
  function frame(t, st, L) {
   if (!running || !st) return; lastL = L;
   // 콤보 노을: 콤보 80에서 가장 진하게, 끊기면 천천히 돌아옴
   const target = Math.min(1, (st.combo || 0) / 80); sunset += (target - sunset) * (target > sunset ? .02 : .01);
   if (visual && visual.setSunset) visual.setSunset(sunset);
   if (Math.abs(sunset - lastSun) > .01) { lastSun = sunset; screen.style.setProperty('--rp-sunset', sunset.toFixed(2)); } /* V1877 C: 매 프레임 화면 전체 스타일 다시 계산(fps 저하) → 값이 바뀔 때만 */
   // 센 바람
   const w = windStart >= 0 ? t - windStart : -1, k = w < 0 || w > WIND_LEN ? 0 : Math.min(1, w / RAMP, (WIND_LEN - w) / RAMP);
   if (k > 0 && !windOn) { windOn = true; if (!reduced.matches) windTag.classList.add('is-on'); }
   if (k <= 0 && windOn) { windOn = false; windTag.classList.remove('is-on'); }
   if (moles && moles.setWind) moles.setWind(reduced.matches ? 0 : k, windStart);
   // 비치볼
   if (L && L.laneX) {
    const size = L.weaponR * 1.9 * 1.2 /* V1868 C 사용자: 1.2배(과녁 안에 맞게) */, H = L.H || stage.clientHeight, W = L.W || stage.clientWidth, sea = Number.isFinite(L.horizonY) ? L.horizonY : H * .37, judgeLate = .16;
    for (const b of balls) {
     if (b.state === 'gone') continue;
     const cx = L.laneX[b.lane], cy = L.targetY;
     /* V1875 C 사용자: 내려오는 무기와 위아래 반대 — 일정한 속도로 올라와 과녁을 지나침(과녁 통과 순간=정타). 옆 이동은 75%에서 끝나고 마지막은 곧게 위로 */
     /* 랠리: 첫 통통 0.9초 전 하늘에서 떨어지고, 이후 통통 사이는 위로 포물선(높이 화면 17%) */
     const nb = b.bounces[Math.min(b.idx, b.bounces.length - 1)], first = b.bounces[0], apex = H * .17; let fx = cx, fy;
     if (b.idx === 0) fy = t < first ? -size + (cy + size) * Math.pow(Math.max(0, (t - (first - .9)) / .9), 2) : cy;
     else { const pb = b.lastHit, u = Math.max(0, (t - pb) / Math.max(.05, nb - pb)); fy = cy - 4 * apex * Math.min(u, 1) * (1 - Math.min(u, 1)) + Math.max(0, u - 1) * size * .5; }
     if (b.state === 'fly') {
      if (t < first - .9) continue;
      if (t > nb + judgeLate) { b.state = 'sea'; b.missAt = t; b.mx = fx; b.my = fy; b.sx = cx + (Math.random() - .5) * W * .35; b.sy = sea + (cy - sea) * (.25 + Math.random() * .25); continue; } /* 놓치면 바다로(벌점 없음 — 보너스 놀이) */
      place(b, fx, fy, size, t * 260, 1);
     } else if (b.state === 'hit') {
      const u = t - b.hitAt; if (u < 0) { place(b, fx, fy, size, t * 260, 1); continue; } if (u > .6) { release(b); continue; }
      if (b.hx === undefined) { b.hx = fx; b.hy = fy; }
      place(b, b.hx + u * W * .35, b.hy - u * H * .55 + u * u * H * .4, size * (1 - u * .4), t * 520, 1 - u / .6);
     } else if (b.state === 'sea') {
      const u = t - b.missAt;
      if (u < SINK) { const q = u / SINK; place(b, b.mx + (b.sx - b.mx) * q, b.my + (b.sy - b.my) * q - Math.sin(Math.PI * q) * H * .12, size * (1 - .35 * q), t * 260, 1); if (b.el) b.el.classList.remove('is-sunk'); }
      else if (u < SINK + FLOAT + FADE) { const bob = Math.sin(u * 3) * size * .04, o = u < SINK + FLOAT ? 1 : 1 - (u - SINK - FLOAT) / FADE; place(b, b.sx, b.sy + bob, size * .65, Math.sin(u * 1.5) * 12, o); if (b.el) b.el.classList.add('is-sunk'); }
      else release(b);
     }
    }
   }
   // 갈매기 그림자: 6~12초마다 버튼 하나 위를 왼쪽 → 오른쪽으로 1초(옅게)
   if (t >= nextGull && t < duration - 3 && !reduced.matches) {
    nextGull = t + 6 + Math.random() * 6;
    const buttons = screen.querySelectorAll('.rp-btn'), sr = stage.getBoundingClientRect();
    if (buttons.length) { const bb = buttons[Math.floor(Math.random() * buttons.length)].getBoundingClientRect(), x = bb.left - sr.left, y = bb.top - sr.top;
     shadow.style.setProperty('--x0', (x - bb.width * .9).toFixed(0) + 'px'); shadow.style.setProperty('--x1', (x + bb.width * 1.1).toFixed(0) + 'px'); shadow.style.top = (y + bb.height * .3).toFixed(0) + 'px'; shadow.style.width = (bb.width * .8).toFixed(0) + 'px';
     shadow.classList.remove('is-on'); void shadow.offsetWidth; shadow.classList.add('is-on'); }
   }
  }
  function sand(lane, grade, L) {
   const top = holeTop(L || lastL, lane); if (!top || reduced.matches) return;
   const n = grade === 'PERFECT' ? 14 : grade === 'GREAT' ? 10 : 7, spread = top.w * (grade === 'PERFECT' ? .75 : .55);
   for (let i = 0; i < n; i++) {
    const g = grains[grainAt++ % grains.length], a = (i / (n - 1) - .5) * 2.4 + (Math.random() - .5) * .3;
    g.style.left = (top.x + (Math.random() - .5) * top.w * .5).toFixed(1) + 'px'; g.style.top = top.y.toFixed(1) + 'px';
    g.style.background = ['#f4d28f', '#e8bd6c', '#fbe3b0', '#d9a75a'][i % 4];
    /* V1877 C: 알갱이마다 화면 다시 재기(offsetWidth)를 하던 것 → 웹 애니메이션으로(fps 저하 원인) */
    const dx = Math.sin(a) * spread * (.5 + Math.random() * .5), dy = -Math.cos(a) * spread * (.35 + Math.random() * .35);
    if (g._anim) g._anim.cancel();
    g._anim = g.animate([{ opacity: 1, transform: 'translate(0,0)' }, { opacity: 1, transform: `translate(${(dx * .8).toFixed(1)}px,${dy.toFixed(1)}px)`, offset: .6 }, { opacity: 0, transform: `translate(${dx.toFixed(1)}px,${(dy * -.2).toFixed(1)}px)` }], { duration: 550, easing: 'cubic-bezier(.2,.7,.4,1)' });
    if (paused) g._anim.pause();
   }
  }
  function hit(lane, grade, n, L) { sand(lane, grade, L); }
  return { start, stop, pause, frame, hit, sand, ballDue, ballHit, dbg: () => ({ balls: balls.map(b => ({ lane: b.lane, bounces: b.bounces.map(x => +x.toFixed(2)), idx: b.idx, hits: b.hits, state: b.state })), windStart }) };
 }
 root.MoleGame = root.MoleGame || {}; root.MoleGame.RhythmBeachExtras = { create };
})(window);
