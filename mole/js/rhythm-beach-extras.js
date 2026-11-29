/* V1857 C 사용자: 리듬팡 비치 추가 연출·기믹 — 착지 모래 튀김, 콤보 노을, 갈매기 그림자(옅게 1초), 비치볼 보너스(그 노트 점수 2배),
   센 바람 구간(노트가 가장 몰린 8초, 4번 모자 날아갔다 돌아옴), 파도 진행 줄. 박자 물결·노을 바다는 rhythm-beach(-ocean).js, 놓친 뒤 반응은 rhythm-beach-moles.js */
(function (root) {
 'use strict';
 const BALL_SRC = 'assets/rhythm/beach-ball-v1857.png', WIND_LEN = 8, RAMP = 1;
 function create(screen, stage, moles, visual) {
  const reduced = root.matchMedia('(prefers-reduced-motion: reduce)');
  const layer = document.createElement('div'); layer.className = 'rp-beach-fx'; layer.setAttribute('aria-hidden', 'true'); stage.appendChild(layer);
  const ball = document.createElement('img'); ball.className = 'rp-beach-ball'; ball.src = BALL_SRC; ball.alt = ''; ball.hidden = true; layer.appendChild(ball);
  const shadow = document.createElement('i'); shadow.className = 'rp-gull-shadow'; layer.appendChild(shadow);
  const windTag = document.createElement('b'); windTag.className = 'rp-wind-tag'; windTag.textContent = 'WIND!'; layer.appendChild(windTag);
  const progress = document.createElement('div'); progress.className = 'rp-wave-progress'; progress.setAttribute('aria-hidden', 'true'); progress.innerHTML = '<i class="rp-wave-fill"></i><i class="rp-wave-crest"></i>'; screen.appendChild(progress);
  const fill = progress.firstChild, crest = progress.lastChild;
  const grains = Array.from({ length: 48 }, () => { const g = document.createElement('i'); g.className = 'rp-sand-grain'; layer.appendChild(g); return g; });
  let grainAt = 0, running = false, duration = 0, windStart = -1, windOn = false, sunset = 0, nextGull = 0, notes = [], lastL = null;
  function start(list, songDuration) {
   stop(); running = true; notes = list || []; duration = songDuration || 0; sunset = 0; nextGull = 6 + Math.random() * 6; progress.hidden = false;
   // 센 바람: 노트가 가장 많이 몰린 8초(곡 처음·끝 4초 제외)
   const times = notes.map(n => n.targetTime).filter(Number.isFinite).sort((a, b) => a - b); let best = -1, bestCount = 0;
   for (let a = 0, b = 0; a < times.length; a++) { while (b < times.length && times[b] < times[a] + WIND_LEN) b++; if (times[a] > 4 && times[a] + WIND_LEN < duration - 4 && b - a > bestCount) { bestCount = b - a; best = times[a]; } }
   windStart = best;
   // 비치볼: 8초 이후 노트 중 약 30개마다 1개(곡당 2~6개), 센 바람 구간은 제외
   const pool = notes.filter(n => n.targetTime > 8 && !(windStart >= 0 && n.targetTime >= windStart && n.targetTime < windStart + WIND_LEN));
   const count = Math.max(2, Math.min(6, Math.round(pool.length / 30)));
   for (let k = 0; k < count && pool.length; k++) { const n = pool[Math.floor((k + .5) / count * pool.length)]; if (n) n.ball = true; }
  }
  function stop() {
   running = false; windOn = false; ball.hidden = true; shadow.classList.remove('is-on'); windTag.classList.remove('is-on'); progress.hidden = true;
   if (moles && moles.setWind) moles.setWind(0); if (visual && visual.setSunset) visual.setSunset(0);
  }
  function pause(on) { layer.classList.toggle('is-paused', !!on); }
  function holeTop(L, lane) { const r = L && L.holeRects && L.holeRects[lane]; return r ? { x: r.x + r.w / 2, y: r.y, w: r.w } : null; }
  function frame(t, st, L, heads) {
   if (!running || !st) return; lastL = L;
   // 콤보 노을: 콤보 80에서 가장 진하게, 끊기면 천천히 돌아옴
   const target = Math.min(1, (st.combo || 0) / 80); sunset += (target - sunset) * (target > sunset ? .02 : .01);
   if (visual && visual.setSunset) visual.setSunset(sunset); screen.style.setProperty('--rp-sunset', sunset.toFixed(3));
   // 파도 진행 줄
   const p = duration > 0 ? Math.max(0, Math.min(1, t / duration)) : 0; fill.style.transform = 'scaleX(' + p.toFixed(4) + ')'; crest.style.left = (p * 100).toFixed(2) + '%';
   // 센 바람
   const w = windStart >= 0 ? t - windStart : -1, k = w < 0 || w > WIND_LEN ? 0 : Math.min(1, w / RAMP, (WIND_LEN - w) / RAMP);
   if (k > 0 && !windOn) { windOn = true; if (!reduced.matches) windTag.classList.add('is-on'); }
   if (k <= 0 && windOn) { windOn = false; windTag.classList.remove('is-on'); }
   if (moles && moles.setWind) moles.setWind(reduced.matches ? 0 : k, windStart);
   // 비치볼: 가장 먼저 올 볼 노트의 두더지 머리 위에서 통통
   let next = null; for (const n of st.notes) if (n.ball && n.state !== 'hit' && n.state !== 'miss' && n.targetTime > t - .05 && n.targetTime - t < 6 && (!next || n.targetTime < next.targetTime)) next = n;
   const h = next && heads && heads[next.targetLane] && (heads[next.targetLane].h || heads[next.targetLane]);
   if (h) { const size = h.r * 1.9, bounce = Math.abs(Math.sin(t * 5.5)) * h.r * .9; ball.style.width = size + 'px'; ball.style.transform = 'translate(' + (h.x - size / 2).toFixed(1) + 'px,' + (h.y - h.r * 1.05 - size - bounce).toFixed(1) + 'px) rotate(' + (t * 140 % 360).toFixed(0) + 'deg)'; ball.hidden = false; }
   else ball.hidden = true;
   // 갈매기 그림자: 6~12초마다 버튼 하나 위를 왼쪽 → 오른쪽으로 1초(옅게)
   if (t >= nextGull && t < duration - 3 && !reduced.matches) {
    nextGull = t + 6 + Math.random() * 6;
    const buttons = screen.querySelectorAll('.rp-btn'), sr = stage.getBoundingClientRect();
    if (buttons.length) { const b = buttons[Math.floor(Math.random() * buttons.length)].getBoundingClientRect(), x = b.left - sr.left, y = b.top - sr.top;
     shadow.style.setProperty('--x0', (x - b.width * .9).toFixed(0) + 'px'); shadow.style.setProperty('--x1', (x + b.width * 1.1).toFixed(0) + 'px'); shadow.style.top = (y + b.height * .3).toFixed(0) + 'px'; shadow.style.width = (b.width * .8).toFixed(0) + 'px';
     shadow.classList.remove('is-on'); void shadow.offsetWidth; shadow.classList.add('is-on'); }
   }
  }
  function sand(lane, grade, L) {
   const top = holeTop(L || lastL, lane); if (!top || reduced.matches) return;
   const n = grade === 'PERFECT' ? 14 : grade === 'GREAT' ? 10 : 7, spread = top.w * (grade === 'PERFECT' ? .75 : .55);
   for (let i = 0; i < n; i++) {
    const g = grains[grainAt++ % grains.length], a = (i / (n - 1) - .5) * 2.4 + (Math.random() - .5) * .3;
    g.style.left = (top.x + (Math.random() - .5) * top.w * .5).toFixed(1) + 'px'; g.style.top = top.y.toFixed(1) + 'px';
    g.style.setProperty('--dx', (Math.sin(a) * spread * (.5 + Math.random() * .5)).toFixed(1) + 'px'); g.style.setProperty('--dy', (-Math.cos(a) * spread * (.35 + Math.random() * .35)).toFixed(1) + 'px');
    g.style.background = ['#f4d28f', '#e8bd6c', '#fbe3b0', '#d9a75a'][i % 4]; g.classList.remove('is-on'); void g.offsetWidth; g.classList.add('is-on');
   }
  }
  function hit(lane, grade, n, L) {
   sand(lane, grade, L);
   if (n && n.ball) { const h = holeTop(L || lastL, lane); if (h) { const tag = document.createElement('b'); tag.className = 'rp-ball-bonus'; tag.textContent = '×2'; tag.style.left = h.x + 'px'; tag.style.top = (h.y - h.w * .9) + 'px'; layer.appendChild(tag); setTimeout(() => tag.remove(), 950); } }
  }
  return { start, stop, pause, frame, hit };
 }
 root.MoleGame = root.MoleGame || {}; root.MoleGame.RhythmBeachExtras = { create };
})(window);
