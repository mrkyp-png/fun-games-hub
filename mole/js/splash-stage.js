/* V2105 C 사용자: 첫 로딩 화면 움직임 — 바다 출렁임 + 하늘 구름 글자(구름 덩어리 그림을 글자 모양으로 쌓고 덩어리마다 살랑, 검은 얇은 테두리)
   글자는 언어 설정(appLang, 없으면 휴대폰 언어)에 따라: 한국어 = 두더지 / 팡!, 그 밖 = MOLE / PANG!
   첫 화면(#splash)이 사라지면 스스로 멈춤 */
(function () {
  'use strict';
  var stage = document.currentScript && document.currentScript.previousElementSibling;
  if (!stage || !stage.classList.contains('sp-stage')) return;
  var D = 'assets/loading-mole-v2105/';
  var sea = stage.querySelector('.sp-sea'), cloud = stage.querySelector('.sp-cloud'), mole = stage.querySelector('.sp-mole');
  var sc = sea.getContext('2d'), cc = cloud.getContext('2d'), mc = mole.getContext('2d');
  /* V2106 C 사용자: 게임 바다처럼 물결 — 게임 바다를 4초 찍어 이음새 없이 이은 48장(6×8 한 장) · 두더지 쉬는 동작 31장(8×4 한 장, 머리카락 = 게임 걷기 동작의 머리카락 뼈 흔들림만 가져옴)
     한 장 그림에서 잘라 그려 프레임마다 색이 달라지는 깜빡임 없음 */
  function sheet(src) { var i = new Image(); i.src = D + src; return i; }
  var seaSheet = sheet('sea-sheet.webp'), moleSheet = sheet('mole-idle-sheet2.webp');
  function ready(i) { return i.complete && i.naturalWidth > 0; }

  function lang() {
    var v = null;
    try { v = localStorage.getItem('appLang'); } catch (e) { /* 무시 */ }
    if (v !== 'ko' && v !== 'en') v = ((navigator.language || 'en').slice(0, 2).toLowerCase() === 'ko') ? 'ko' : 'en';
    return v;
  }
  var TEXT = lang() === 'ko' ? ['두더지 팡!'] : ['MOLE', 'PANG!']; /* 사용자: 한글은 한 줄 */

  /* 글자 모양 안쪽에만 구름 덩어리 자리를 뽑음(덩어리가 획 밖·획 사이 틈으로 넘치지 않게 → 느낌표 점, 팡의 ㅇ 받침도 떨어져 보임) */
  function layout(W, H) {
    var m = document.createElement('canvas'); m.width = W; m.height = H;
    var g = m.getContext('2d'), fs = 150, font = function (s) { return s + 'px MoleCloudFont, sans-serif'; };
    g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.font = font(fs);
    var widest = Math.max.apply(null, TEXT.map(function (t) { return g.measureText(t).width * 1.1 + fs * .34; }));
    fs = Math.min(fs, fs * (W - 30) / widest, H / (TEXT.length * 1.05)); g.font = font(fs);
    try { g.letterSpacing = (fs * .1) + 'px'; } catch (e) { /* 무시 */ }
    TEXT.forEach(function (t, i) {
      var y = H / 2 + (i - (TEXT.length - 1) / 2) * fs * 1.02, bang = t.slice(-1) === '!', body = bang ? t.slice(0, -1) : t;
      var bw = g.measureText(body).width, ew = bang ? fs * .34 : 0, x0 = W / 2 - (bw + ew) / 2;
      g.fillText(body, x0, y);
      if (bang) { /* 느낌표 = 막대 + 점을 따로 그려 사이를 넓게 */
        var cx = x0 + bw + ew * .55, bwid = fs * .15;
        g.beginPath(); g.moveTo(cx, y - fs * .42 + bwid / 2); g.lineTo(cx, y + fs * .12); g.lineWidth = bwid; g.lineCap = 'round'; g.strokeStyle = '#fff'; g.stroke();
        g.beginPath(); g.arc(cx, y + fs * .33, bwid * .62, 0, 6.29); g.fill();
      }
    });
    var d = g.getImageData(0, 0, W, H).data, pts = [], step = 5, seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    function inside(x, y) { x = Math.round(x); y = Math.round(y); return x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] > 128; }
    for (var y = 0; y < H; y += step) for (var x = 0; x < W; x += step) {
      var jx = x + (rnd() - .5) * step, jy = y + (rnd() - .5) * step, r = (6.5 + rnd() * 3.5) * fs / 170, ok = inside(jx, jy);
      for (var k = 0; k < 8 && ok; k++) ok = inside(jx + Math.cos(k * .785) * r * .7, jy + Math.sin(k * .785) * r * .7);
      if (ok) pts.push({ x: jx, y: jy, s: r, r: rnd() * 6.28, f: rnd() < .5 ? -1 : 1, p: rnd() * 6.28, sp: .6 + rnd() * .6 });
    }
    pts.sort(function (a, b) { return b.y - a.y; }); /* 아래 덩어리 먼저 → 위 덩어리의 밝은 윗면이 덮음 */
    return pts;
  }

  var puff = new Image(), pts = null, L = document.createElement('canvas'), lc = L.getContext('2d'), last = 0;
  L.width = cloud.width; L.height = cloud.height;
  puff.src = D + 'puff.webp';
  var fontReady = (typeof FontFace === 'function')
    ? new FontFace('MoleCloudFont', 'url(assets/fonts/Cafe24Ssurround.woff)').load().then(function (f) { document.fonts.add(f); }).catch(function () {})
    : Promise.resolve();
  Promise.all([fontReady, puff.decode ? puff.decode().catch(function () {}) : Promise.resolve()]).then(function () {
    pts = layout(cloud.width - 60, cloud.height - 30);
  });

  function drawCloud(t) {
    var W = cloud.width, H = cloud.height, bob = Math.sin(t * .8) * 11, drift = Math.sin(t * .23) * 14; /* 사용자: 아주 살짝 더 */
    lc.clearRect(0, 0, W, H); lc.filter = 'brightness(1.15) contrast(1.05)';
    for (var i = 0; i < pts.length; i++) {
      var q = pts[i], wob = Math.sin(t * q.sp + q.p), s = q.s * (1 + .06 * wob);
      lc.save(); lc.translate(30 + q.x + drift + wob * 1.5, 15 + q.y + bob + Math.cos(t * q.sp * .8 + q.p) * 1.5);
      lc.rotate(q.r + wob * .05); lc.scale(q.f, 1); lc.drawImage(puff, -s, -s, s * 2, s * 2); lc.restore();
    }
    lc.filter = 'none';
    /* 두더지처럼 검은 얇은 테두리: 구름 모양을 검게 8방향 3px 밀어 깔고 그 위에 구름(떨어진 조각마다 따로 테두리) */
    cc.clearRect(0, 0, W, H); cc.filter = 'brightness(0)';
    for (var k = 0; k < 8; k++) cc.drawImage(L, Math.cos(k * .785) * 3, Math.sin(k * .785) * 3);
    cc.filter = 'none'; cc.drawImage(L, 0, 0);
  }

  function drawFrame(ctx, img, f, cols) {
    var w = ctx.canvas.width, h = ctx.canvas.height;
    ctx.clearRect(0, 0, w, h); ctx.drawImage(img, (f % cols) * w, Math.floor(f / cols) * h, w, h, 0, 0, w, h);
  }

  function tick(now) {
    if (!stage.isConnected) return; /* 첫 화면이 사라지면 멈춤 */
    requestAnimationFrame(tick);
    if (now - last < 33) return; /* 30fps 로 충분(휴대폰 부담) */
    last = now;
    var t = now / 1000;
    if (ready(seaSheet)) drawFrame(sc, seaSheet, Math.floor(t * 12) % 48, 6);
    if (ready(moleSheet)) drawFrame(mc, moleSheet, Math.floor(t * 15) % 31, 8);
    if (pts) drawCloud(t);
  }
  requestAnimationFrame(tick);
})();
