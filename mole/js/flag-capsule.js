// V2314 C 사용자: 라운드를 깨면 캡슐 → 톡 누르면 국기가 튀어나오고, 바다 동물 등의 제 칸으로 날아가 박힌다(깃대 없음).
(function (root) {
  'use strict';
  const DIR = 'assets/flags-v2314/', SPECIAL = { ps: ['팔레스타인', 'Palestine'], cd: ['콩고민주공화국', 'DR Congo'], cg: ['콩고공화국', 'Congo'], au: ['호주', 'Australia'], va: ['바티칸', 'Vatican City'] };
  const ANIMAL_NAMES = { whale: ['고래', 'Whale'], manta: ['가오리', 'Manta ray'], turtle: ['거북', 'Turtle'], dolphin: ['돌고래', 'Dolphin'] };
  const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
  const out = (v) => 1 - Math.pow(1 - clamp(v), 3), back = (v) => { v = clamp(v) - 1; return 1 + 2.6 * v * v * v + 1.6 * v * v; };
  const cache = {};
  function image(src) { return cache[src] || (cache[src] = new Promise((ok) => { const i = new Image(); i.fetchPriority = 'high'; i.onload = () => ok(i); i.onerror = () => { delete cache[src]; ok(null); }; i.src = src; })); }
  // 광장에 있을 때 미리 받음 — 게임 중에는 다른 그림 수백 장에 밀려 15초 넘게 늦게 온다(V2314 C 공개 게임에서 확인)
  function prepare() { for (const part of ['top', 'bottom', 'gold-top', 'gold-bottom']) image(DIR + 'capsule-' + part + '.webp'); const code = root.MoleGame.PlazaFlags.nextFlag(); if (code) image(DIR + code + '.webp'); }
  function countryName(code, ko) { if (SPECIAL[code]) return SPECIAL[code][ko ? 0 : 1]; return new Intl.DisplayNames([root.FGH.I18N.intl], { type: 'region' }).of(code.toUpperCase()); }

  /* code·animal·owned·gold(금색 캡슐)·coins(덤 코인)·second(금색 캡슐의 두 번째 국기) = PlazaFlags.roundCleared 결과, ko, play(효과음 이름), done = 받기 뒤 */
  function open(o) {
    const { code, animal, owned, ko, gold, coins, second } = o, F = root.MoleGame.PlazaFlags, k = ko ? 0 : 1;
    const wrap = document.createElement('div'); wrap.className = 'flag-capsule'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true');
    wrap.innerHTML = '<canvas></canvas><p class="fc-hint"></p><div class="fc-name"><small></small><b></b></div><div class="fc-count"><span></span><i><em></em></i></div><button type="button" class="fc-ok"></button>';
    const $ = (q) => wrap.querySelector(q), canvas = $('canvas'), c = canvas.getContext('2d');
    const total = animal.codes.length, have = animal.codes.filter((x) => owned.has(x)).length, filled = F.placed(animal).map((x) => (owned.has(x) ? x : undefined)), slot = filled.indexOf(code), full = have === total;
    $('.fc-hint').textContent = second ? (ko ? '국기가 하나 더 있어요!' : 'One more flag!') : gold ? (ko ? '금색 캡슐이에요! 톡 눌러 보세요!' : 'A gold capsule! Tap to open!') : ko ? '톡 눌러서 열어 보세요!' : 'Tap to open!';
    $('.fc-name small').textContent = (ko ? '새 국기를 되찾았어요!' : 'You found a new flag!'); if (coins) { const plus = document.createElement('span'); plus.textContent = ko ? '+' + coins + ' 코인' : '+' + coins + ' coins'; $('.fc-name small').append(' ', plus); } $('.fc-name b').textContent = countryName(code, ko);
    $('.fc-ok').textContent = ko ? '받기' : 'Collect';
    const count = (n) => { $('.fc-count span').textContent = ANIMAL_NAMES[animal.id][k] + '  ' + n + ' / ' + total; $('.fc-count em').style.width = n / total * 100 + '%'; };
    count(have - 1); document.body.appendChild(wrap);
    let W, H, U, raf = 0, dead = false; // U = 폭 390 기준 배율
    const fit = () => { const d = Math.min(2.5, root.devicePixelRatio || 1); W = wrap.clientWidth; H = wrap.clientHeight; U = Math.min(W / 390, H / 760); canvas.width = W * d; canvas.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); c.imageSmoothingQuality = 'high'; };
    fit(); root.addEventListener('resize', fit);
    let start = 0, tapped = 0, flag = null, landed = false, popped = false;
    const bits = Array.from({ length: 54 }, (_, i) => { const a = -Math.PI / 2 + (Math.random() - .5) * 2.5, v = 330 + Math.random() * 420; return { vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, s: 5 + Math.random() * 6, w: (Math.random() - .5) * 11, c: ['#ffd24a', '#ff5a4f', '#4fb6ff', '#5fd48a', '#ff9ad0', '#fff3d6'][i % 6], round: i % 3 === 0 }; });
    const bubbles = Array.from({ length: 22 }, () => ({ x: Math.random(), y: Math.random(), r: 2 + Math.random() * 7, v: .025 + Math.random() * .05 }));

    const buffer = document.createElement('canvas'), bc = buffer.getContext('2d');
    function cloth(img, cx, cy, w, t, amp) { // 바람에 펄럭이는 천: 세로로 얇게 잘라 물결 → 접힌 곳 명암을 부드럽게 한 번에 → 그림자와 함께 올림
      const q = 2, h = w * .75, pad = h * .14, BW = Math.ceil(w * q), BH = Math.ceil((h + pad * 2) * q), N = Math.max(40, Math.round(w / 2)), sw = img.width / N;
      if (buffer.width !== BW || buffer.height !== BH) { buffer.width = BW; buffer.height = BH; } else bc.clearRect(0, 0, BW, BH);
      bc.imageSmoothingQuality = 'high'; const phase = (u) => u * 6.6 - t * 4.2, slope = (u) => Math.cos(phase(u)) * (.35 + .65 * u) * amp;
      let sum = 0; const width = []; for (let i = 0; i < N; i++) { width[i] = 1 - .20 * Math.abs(slope(i / N)); sum += width[i]; }
      const shade = bc.createLinearGradient(0, 0, BW, 0); let x = 0;
      for (let i = 0; i < N; i++) { const u = i / N, dw = width[i] / sum * BW, a = slope(u); bc.drawImage(img, i * sw, 0, sw, img.height, x, (pad + Math.sin(phase(u)) * h * .055 * amp * (.35 + .65 * u)) * q, dw + 1, h * q);
        shade.addColorStop(Math.min(1, x / BW), a > 0 ? 'rgba(255,255,255,' + (a * .26).toFixed(3) + ')' : 'rgba(10,20,60,' + (-a * .30).toFixed(3) + ')'); x += dw; }
      bc.globalCompositeOperation = 'source-atop'; bc.fillStyle = shade; bc.fillRect(0, 0, BW, BH); bc.globalCompositeOperation = 'source-over';
      c.save(); c.shadowColor = 'rgba(0,16,50,.42)'; c.shadowBlur = 22 * U; c.shadowOffsetY = 12 * U; c.drawImage(buffer, cx - w / 2, cy - h / 2 - pad, w, h + pad * 2); c.restore();
    }
    function glow(x, y, r, color, a) { if (a <= 0) return; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, 'rgba(255,220,120,0)'); c.globalAlpha = a; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; }
    // 동물 = 광장 바다와 같은 그림·같은 칸
    function beast(sea, sheet, cx, cy, L, t, landing) {
      const w = L, h = L * animal.aspect, sway = (s) => .020 * (.5 - s) * (.5 - s) * Math.sin(t * 1.9 - (.5 - s) * 2.4) * L, N = 48, sx = animal.uv[0] * sea.width, sy = animal.uv[1] * sea.height, sW = animal.uv[2] * sea.width, sH = animal.uv[3] * sea.height;
      for (let i = 0; i < N; i++) c.drawImage(sea, sx + i / N * sW, sy, sW / N, sH, cx - w / 2 + i / N * w, cy - h / 2 + sway(i / N - .5), w / N + .7, h);
      const fw = animal.flag * L, fh = fw * .72, at = (i) => [cx + animal.slots[i * 2] * L, cy + animal.slots[i * 2 + 1] * L + sway(animal.slots[i * 2])];
      animal.codes.forEach((_, i) => { const x = filled[i], [px, py] = at(i), on = x && (x !== code || landing >= 1); c.save(); c.beginPath(); c.roundRect(px - fw / 2, py - fh / 2, fw, fh, fw * .11);
        if (on) { const n = F.CODES.indexOf(x), cw = sheet.width / 16, ch = sheet.height / 13; c.clip(); c.drawImage(sheet, n % 16 * cw + 1, Math.floor(n / 16) * ch + 1, cw - 2, ch - 2, px - fw / 2, py - fh / 2, fw, fh); }
        else { c.fillStyle = 'rgba(6,30,70,.34)'; c.fill(); c.strokeStyle = x === code ? 'rgba(255,226,120,' + (.65 + .35 * Math.sin(t * 7)) + ')' : 'rgba(215,240,255,.55)'; c.lineWidth = x === code ? 2.4 : 1; c.stroke(); }
        c.restore(); });
      return at(slot);
    }
    image(DIR + code + '.webp').then((big) => { if (big) flag = big; });
    const [sea, sheet] = F.sheets, late = setTimeout(finish, 4000); // 4초 안에 캡슐 그림이 안 오면 장면 없이 결과 창으로(국기는 이미 저장됨)
    Promise.all([image(DIR + (gold ? 'capsule-gold-top.webp' : 'capsule-top.webp')), image(DIR + (gold ? 'capsule-gold-bottom.webp' : 'capsule-bottom.webp'))]).then(([top, bottom]) => {
      clearTimeout(late); if (dead) return; if (!top || !bottom || !sea || !sheet) { finish(); return; }
      if (!flag) { const n = F.CODES.indexOf(code), cw = sheet.width / 16, ch = sheet.height / 13; flag = document.createElement('canvas'); flag.width = cw - 2; flag.height = ch - 2; flag.getContext('2d').drawImage(sheet, n % 16 * cw + 1, Math.floor(n / 16) * ch + 1, cw - 2, ch - 2, 0, 0, cw - 2, ch - 2); } // 큰 국기가 오기 전에는 작은 그림으로
      const t0 = start = performance.now() / 1000;
      (function frame() {
        if (dead) return; raf = requestAnimationFrame(frame);
        const now = performance.now() / 1000, t = now - start, s = now - t0, T = tapped ? now - tapped : -1, cx = W / 2;
        const g = c.createRadialGradient(cx, H * .42, 0, cx, H * .42, H * .75); g.addColorStop(0, '#2f8fd6'); g.addColorStop(.45, '#155ea8'); g.addColorStop(1, '#07264f'); c.fillStyle = g; c.fillRect(0, 0, W, H);
        c.fillStyle = 'rgba(210,240,255,.20)'; for (const b of bubbles) { const y = ((b.y - t * b.v) % 1 + 1) % 1; c.beginPath(); c.arc((b.x + .012 * Math.sin(t * 2 + b.y * 20)) * W, y * H, b.r * U, 0, 7); c.fill(); }
        const POP = .62, leave = ease((T - 2.15) / .5), S = 208 * U, baseY = H * .60 + leave * H * .62;
        // 1) 캡슐이 떨어져 통통 튐 → 까딱까딱 기다림 → 누르면 부르르 → 펑
        const fall = s < .42 ? -H * .8 * (1 - (s / .42) ** 2) : -Math.abs(Math.sin((s - .42) * 6.6)) * 74 * U * Math.exp(-(s - .42) * 3.4), hit = Math.max(0, Math.exp(-(s - .42) * 9)) * (s > .42 ? 1 : 0);
        const wait = s > 1.5 && T < 0 ? Math.max(0, Math.sin((s - 1.5) * 2.4)) ** 8 * Math.sin((s - 1.5) * 34) * .055 : 0, shake = T >= 0 && T < POP ? Math.sin(T * 62) * (.03 + T * .12) : 0;
        const recoil = T >= POP ? Math.exp(-(T - POP) * 6) * Math.cos((T - POP) * 17) : 0, sq = 1 - .20 * hit - .22 * recoil + (T >= 0 && T < POP ? T * .10 : 0), topH = S * top.height / top.width, botH = S * bottom.height / bottom.width;
        const flagUp = back((T - POP) / .75), flagY = baseY - S * .3 + (H * .20 - (H * .60 - S * .3)) * flagUp - leave * H * .62;
        if (leave < 1) {
          c.fillStyle = 'rgba(2,20,50,.35)'; c.beginPath(); c.ellipse(cx, baseY + botH * .93, S * .42 * (1 + fall / H), 13 * U, 0, 0, 7); c.fill();
          c.save(); c.translate(cx + shake * 60 * U, baseY + fall + botH); c.rotate(wait + shake); c.scale(2 - sq, sq);
          if (T >= POP) { c.fillStyle = gold ? '#7a4a08' : '#7d1414'; c.beginPath(); c.ellipse(0, -botH + 5 * U, S * .485, 15 * U, 0, 0, 7); c.fill(); glow(0, -botH, S * .7, 'rgba(255,240,170,1)', .85); c.restore(); }
          else { const open = T > 0 ? T / POP : 0; if (gold) glow(0, -botH, S * 1.05, 'rgba(255,214,90,1)', (.34 + .16 * Math.sin(s * 5)) * clamp((s - .4) / .3)); if (open) glow(0, -botH, S * (.5 + open * .6), 'rgba(255,240,170,1)', open); c.drawImage(bottom, -S / 2, -botH, S, botH); c.save(); c.translate(0, -botH + 2 * U - open * 7 * U); c.rotate(shake * .7); c.drawImage(top, -S / 2, -topH, S, topH); c.restore(); c.restore(); }
        }
        // 2) 국기가 캡슐 안에서 솟아오름(아래 반쪽이 앞을 가림)
        const fly = ease((T - 3.0) / .72), landing = clamp((T - 3.0) / .72);
        const drawFlag = () => { const w = (96 + 150 * out((T - POP) / .6)) * U, tilt = Math.sin(t * 1.6) * .035 + (1 - clamp((T - POP) / .9)) * Math.sin((T - POP) * 15) * .28; c.save(); c.translate(cx, Math.max(flagY, H * .19)); c.rotate(tilt); cloth(flag, 0, 0, w, t, 1); c.restore(); };
        if (T > POP && T < POP + .30) drawFlag();
        if (T >= POP && leave < 1) { c.save(); c.translate(cx, baseY + botH); c.scale(2 - sq, sq); c.drawImage(bottom, -S / 2, -botH, S, botH); c.restore(); const p = T - POP, ty = baseY - topH / 2 - 780 * U * p + 900 * U * p * p; if (ty < H + S) { c.save(); c.translate(cx - 260 * U * p, ty); c.rotate(-3.4 * p); c.drawImage(top, -S / 2, -topH / 2, S, topH); c.restore(); } }
        // 3) 동물이 헤엄쳐 들어오고, 국기가 제 칸으로 날아가 박힘
        const come = out((T - 2.3) / .75);
        if (come > 0 && sea && sheet) {
          // 이름과 개수 칸 사이 빈 곳 안에만 그림(사용자: 동물이 가려지지 않게). 박힐 때는 그 높이 안에서만 커짐
          const nameBox = $('.fc-name'), top0 = nameBox.offsetTop + nameBox.offsetHeight + 6 * U, room = Math.max(1, $('.fc-count').offsetTop - 8 * U - top0), /* V2320 C: 납작한 화면에서 음수가 되어 그리기 오류 나던 것 */ tall = room / (animal.aspect + .04);
          const L0 = Math.min(W * .94, tall), near = Math.min(W * 1.5, tall), L = L0 + (near - L0) * ease((T - 2.75) / .5) * (1 - ease((T - 4.75) / .7)), bx = cx - (1 - come) * W * 1.2 - animal.slots[slot * 2] * (L - L0) * 1.3, by = top0 + room / 2, spot = beast(sea, sheet, bx, by, L, t, landing);
          if (landing > 0 && landing < 1) { const fx = cx + (spot[0] - cx) * fly, fy = H * .20 + (spot[1] - H * .20) * fly - Math.sin(fly * Math.PI) * 46 * U, w = 246 * U + (animal.flag * L - 246 * U) * fly; glow(fx, fy, w * .9, 'rgba(255,240,170,1)', .5); c.save(); c.translate(fx, fy); c.rotate(Math.sin(fly * Math.PI) * -.35); cloth(flag, 0, 0, w, t, 1 - fly); c.restore(); }
          if (landing >= 1) { const p = T - 3.72, fw = animal.flag * L, z = 1 + .9 * Math.exp(-p * 5) * Math.abs(Math.cos(p * 9)); if (!landed) { landed = true; count(have); wrap.classList.add('is-landed'); if (full) wrap.classList.add('is-full'); o.play && o.play(full ? 'combo30' : 'mission'); }
            glow(spot[0], spot[1], fw * (1.6 + p * 2), 'rgba(255,240,170,1)', Math.max(0, .9 - p * 1.3) + .10 + .06 * Math.sin(t * 5)); c.save(); c.translate(spot[0], spot[1]); c.scale(z, z); c.drawImage(flag, -fw / 2, -fw * .36, fw, fw * .72); c.strokeStyle = '#ffe27a'; c.lineWidth = 2; c.beginPath(); c.roundRect(-fw / 2, -fw * .36, fw, fw * .72, fw * .11); c.stroke(); c.restore();
            for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, r = out(p / .6) * 62 * U, f = 1 - clamp(p / .7); if (f <= 0) break; c.fillStyle = 'rgba(255,236,150,' + f + ')'; c.beginPath(); c.arc(spot[0] + Math.cos(a) * r, spot[1] + Math.sin(a) * r, 4.5 * f * U, 0, 7); c.fill(); } }
        }
        if (T >= POP + .30) drawFlag();
        if (T > POP) { const p = T - POP; if (p < .28) { c.fillStyle = 'rgba(255,252,235,' + (1 - p / .28) * .9 + ')'; c.fillRect(0, 0, W, H); }
          for (const b of bits) { const q = p * 1.0, x = cx + b.vx * U * q * Math.exp(-q * .9), y = H * .55 + b.vy * U * q * Math.exp(-q * .8) + 300 * U * q * q, f = 1 - clamp((p - 1.7) / .6); if (f <= 0) continue; c.save(); c.translate(x, y); c.rotate(b.r + b.w * p); c.scale(1, b.round ? 1 : Math.cos(b.r + p * 7)); c.globalAlpha = f; c.fillStyle = b.c; c.beginPath(); if (b.round) c.arc(0, 0, b.s * .55 * U, 0, 7); else c.roundRect(-b.s * U, -b.s * .55 * U, b.s * 2 * U, b.s * 1.1 * U, 2.5 * U); c.fill(); c.restore(); } }
        if (T >= POP && !popped) { popped = true; o.play && o.play('golden'); }
        wrap.classList.toggle('is-ready', s > .8 && T < 0); wrap.classList.toggle('is-named', T > 1.05); wrap.classList.toggle('is-beast', T > 2.6);
      })();
    });
    function finish() { if (dead) return; dead = true; cancelAnimationFrame(raf); clearTimeout(late); root.removeEventListener('resize', fit); wrap.remove(); prepare(); o.done && o.done(); }
    canvas.addEventListener('pointerdown', () => { const now = performance.now() / 1000; if (!start) return; if (!tapped) { if (now - start > .5) tapped = now; } else if (now - tapped > 1.2 && now - tapped < 3.0) tapped = now - 3.0; }); // 여는 중에 또 누르면 국기 날아가는 데로 건너뜀
    $('.fc-ok').addEventListener('click', finish);
    return finish;
  }
  // 모든 게임 공용: 라운드(곡)를 깬 순간 부르면 (나왔을 때) 캡슐을 보여 주고, 끝나면 done(). 그 안에서 결과 창을 띄울 것
  let sfx = null;
  function reward(round, done) {
    let gift = null; const MG = root.MoleGame;
    try { gift = MG.PlazaFlags.roundCleared(round); } catch (e) { console.error('FLAG REWARD', e); } // 저장 실패로 결과 창까지 막지 않게
    if (!gift) { done(); return; }
    sfx = sfx || MG.GameSfx('audio/mole-sfx-v2276.mp3', { golden: [3.81, .79], mission: [4.679, .996], combo30: [2.962, .767] });
    const show = (g, next) => open({ ...g, ko: root.FGH.I18N.lang === 'ko', play: (name) => sfx.play(name, .85), done: next });
    if (gift.gold) sfx.play('combo30', .7);
    if (gift.extra) image(DIR + gift.extra.code + '.webp');
    show(gift, gift.extra ? () => show(gift.extra, done) : done);
  }
  root.MoleGame = root.MoleGame || {};
  root.MoleGame.FlagCapsule = { open, reward, prepare, countryName };
})(window);
