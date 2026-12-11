/* V2105 C 사용자: 첫 로딩 화면 움직임 — 바다 출렁임 + 하늘 구름 글자(구름 덩어리 그림을 글자 모양으로 쌓고 덩어리마다 살랑, 검은 얇은 테두리)
   글자는 언어 설정(appLang, 없으면 휴대폰 언어)에 따라: 한국어 = 두더지 / 팡!, 그 밖 = MOLE / PANG!
   첫 화면(#splash)이 사라지면 스스로 멈춤 */
(function () {
  'use strict';
  var stage = document.currentScript && document.currentScript.previousElementSibling;
  if (!stage || !stage.classList.contains('sp-stage')) return;
  var D = 'assets/loading-mole-v2105/';
  /* V2107 C 사용자: 로딩 중 끊김 — 바다·두더지는 index.html CSS(한 장 그림을 화면 장치가 넘김), 여기서는 구름 글자를 한 번만 그림. 둥실·흐름도 CSS */
  var cloud = stage.querySelector('.sp-cloud canvas'), cc = cloud.getContext('2d');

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

  var puff = new Image(), pts = null, L = document.createElement('canvas'), lc = L.getContext('2d');
  L.width = cloud.width; L.height = cloud.height;
  puff.src = D + 'puff.webp';
  var fontReady = (typeof FontFace === 'function')
    ? new FontFace('MoleCloudFont', 'url(assets/fonts/Cafe24Ssurround.woff)').load().then(function (f) { document.fonts.add(f); }).catch(function () {})
    : Promise.resolve();
  Promise.all([fontReady, puff.decode ? puff.decode().catch(function () {}) : Promise.resolve()]).then(function () {
    pts = layout(cloud.width - 60, cloud.height - 30);
    drawCloud();
  });

  function drawCloud() {
    var W = cloud.width, H = cloud.height;
    lc.clearRect(0, 0, W, H); lc.filter = 'brightness(1.15) contrast(1.05)';
    for (var i = 0; i < pts.length; i++) {
      var q = pts[i], s = q.s;
      lc.save(); lc.translate(30 + q.x, 15 + q.y);
      lc.rotate(q.r); lc.scale(q.f, 1); lc.drawImage(puff, -s, -s, s * 2, s * 2); lc.restore();
    }
    lc.filter = 'none';
    /* 두더지처럼 검은 얇은 테두리: 구름 모양을 검게 8방향 3px 밀어 깔고 그 위에 구름(떨어진 조각마다 따로 테두리) */
    cc.clearRect(0, 0, W, H); cc.filter = 'brightness(0)';
    for (var k = 0; k < 8; k++) cc.drawImage(L, Math.cos(k * .785) * 3, Math.sin(k * .785) * 3);
    cc.filter = 'none'; cc.drawImage(L, 0, 0);
  }
})();
