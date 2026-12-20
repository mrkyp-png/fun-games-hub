// 제작소 합성(무기/코스튬) 전체화면 — 바탕화면 "제작소 UI 및 에셋/명세서" 기준(v750).
// 규칙: 같은 종류끼리만(대상 +N + 재료 +0), 비용 10,000 코인 고정, 최대 +5,
// 확률 +0→1 50 / +1→2 45 / +2→3 40 / +3→4 35 / +4→5 30%. 실패해도 비용·재료 소비, 단계 유지.
// 결과는 합성 실행 순간 판정·저장(코인·재료·단계 한 번에) 후 연출만 재생 — 연출 중 앱이 꺼져도 중복·손실 없음.
// 연출: 황금거위(10포즈) 날갯짓·상승·퇴장 → 황금알 낙하·안착 → 균열 → 3번째 알에서 골드 묠니르+녹색 번개 타격
//       → 성공(에셋3)/실패(에셋4) 알 → 결과 공개.
(function (root) {
  'use strict';
  var MG = root.MoleGame;
  var T = function (k, p) { return root.FGH.I18N.t(k, p); };
  var A = 'assets/workshop/';
  var COST = MG.ItemInventory.COST, MAX = 5;
  var RATE = MG.ItemInventory.RATE.slice();
  var GLOW = ['', '#ffe24a', '#4aa8ff', '#b35cff', '#ff9a2e', '#ff3b3b']; // 단계별 강화 Glow(별도 VFX 레이어)

  // Acquisition and enhancement use the shared persistent inventory.

  var WEAPONS = [
    { id: 'cannon', ko: '팡팡 캐논', en: 'Pang Pang Cannon', img: 'assets/weapon-stills-v1509/cannon-front.png', done: 'assets/weapon-stills-v1509/cannon-front.png' },
    { id: 'goldhammer', ko: '골드 묠니르', en: 'Gold Mjolnir', img: 'assets/weapon-stills-v1509/goldhammer-15.png', done: 'assets/weapon-stills-v1509/goldhammer-15.png' },
    { id: 'alipunch', ko: '돌주먹', en: 'Stone Fist', img: 'assets/weapons/kingpunch-ingame-pair-v2118.webp', done: 'assets/weapons/kingpunch-ingame-pair-v2118.webp' }
  ];

  // ---- 저장(단일 기준값) ----
  function weaponLevel(id) { var n = parseInt(localStorage.getItem('mole.weapon.level.' + id), 10); return n >= 0 && n <= MAX ? n : 0; }
  function setWeaponLevel(id, n) { localStorage.setItem('mole.weapon.level.' + id, String(Math.max(0, Math.min(MAX, n)))); }
  function matKey(kind, id) { return 'mole.ws.mat.' + kind + '.' + id; }
  function materials(kind, id) {
    return MG.ItemInventory.materials(kind, id);
  }
  function setMaterials(kind, id, n) { localStorage.setItem(matKey(kind, id), String(Math.max(0, n | 0))); }
  function levelOf(kind, id) { return kind === 'weapon' ? weaponLevel(id) : MG.CostumeTeams.enhanceLevel(id); }
  function setLevel(kind, id, n) { if (kind === 'weapon') setWeaponLevel(id, n); else MG.CostumeTeams.setEnhanceLevel(id, n); }
  // 게임 연동: 무기 스킬 발동 확률 +단계×1%p
  function weaponChanceBonus(id) { return weaponLevel(id) * 0.01; }
  function weaponAttackBonus(id) { return weaponLevel(id) * 0.01; }
  function skillValue(kind, id) {
    return kind === 'weapon' ? ({ cannon: 0.10, goldhammer: 0.15, alipunch: 0.20 }[id] + weaponChanceBonus(id)) : MG.CostumeTeams.effectValue(id);
  }
  function skillChange(kind, id, before, after) {
    if (kind === 'costume') {
      var info = MG.CostumeTeams.effectInfo(id);
      var format = function (value) { return info.unit === 'percent' ? Math.round(value * 100) + '%' : '+' + value.toFixed(2).replace(/0$/, '') + T('mole.ws.seconds'); };
      return MG.CostumeTeams.effectLabel(id) + ' ' + format(before) + ' → ' + format(after);
    }
    return T('mole.ws.effect.' + (kind === 'weapon' ? id : 'costume'), {
      before: kind === 'weapon' ? Math.round(before * 100) : before.toFixed(2),
      after: kind === 'weapon' ? Math.round(after * 100) : after.toFixed(2)
    });
  }

  function items(kind) {
    if (kind === 'weapon') return WEAPONS.map(function (w) {
      return Object.assign({}, w, { owned: MG.ItemInventory.owns('weapon', w.id) });
    });
    // v784(사용자 지정): 5팀 전부 표시(미보유 = 클라우드 컵스 등도 목록에 — 합성은 보유해야 가능)
    return MG.CostumeTeams.teams().map(function (t) {
      var portrait = MG.CostumeTeams.previewArt(t, 'worn');
      return { id: t.id, ko: t.nameKo, en: t.nameEn, owned: MG.CostumeTeams.owns(t.id), img: portrait, done: portrait, preview: t.preview };
    });
  }
  function canEnhance(kind, id) {
    return (kind === 'weapon' || kind === 'costume') && items(kind).some(function (item) { return item.id === id && item.owned; });
  }
  function nameOf(it) { return root.FGH.I18N.lang === 'en' ? it.en : it.ko; }

  // Keep the waiting 3D image; aim 10 degrees clockwise from 5 o'clock.
  // All lengths are layout pixels; ancestor screen scale cancels out in the fractions.
  function solveHammerContact(contact, width, height, layerWidth, layerHeight, target) {
    var hx = (contact.handleEnd.x - contact.handleTop.x) * width;
    var hy = (contact.handleEnd.y - contact.handleTop.y) * height;
    var degrees = 70 - Math.atan2(hy, hx) * 180 / Math.PI;
    var angle = degrees * Math.PI / 180;
    var dx = (contact.point.x - .49) * width, dy = (contact.point.y - .72) * height;
    return { degrees: degrees, x: target.x - (dx * Math.cos(angle) - dy * Math.sin(angle)) / layerWidth,
      y: target.y - (dx * Math.sin(angle) + dy * Math.cos(angle)) / layerHeight };
  }

  function workshopSwingPose(swing, hit, age) {
    function curve(a, control, b, t) {
      var u = 1 - t;
      return { x:u*u*a.x + 2*u*t*control.x + t*t*b.x, y:u*u*a.y + 2*u*t*control.y + t*t*b.y };
    }
    // V1527 C 사용자: 게임 망치(lane-hammer.js)와 같은 방식 — 손(그립)이 알 옆 타격 위치로 바로 날아가며 머리를 들고(타격 각도 +52도),
    // 손은 그대로 둔 채 머리만 손을 축으로 반시계 52도 빠르게 스냅해 위에서 내리찍는다. 3D 젖힘 없음.
    // + 3D 입체 회전: 들어 올리는 동안 망치가 가로축으로 뒤로 젖혀지고(윗면이 보임, 최대 60도), 찍으면서 바로 선다(타격 순간 0도).
    var ready = hit.degrees + 52, BACK = 60 * Math.PI / 180, fly = .2, hold = .06, chop = .09, p, k, t;
    if (swing.fired) {
      k = Math.min(1, Math.max(0, (age - swing.impactAge) / .09));
      return {x:hit.x + .006*k, y:hit.y - .025*k, degrees:hit.degrees - 5*k, pitch:0, impact:false};
    }
    if (age < fly) {
      k = 1 - Math.pow(1 - Math.max(0, age / fly), 2);
      p = curve(swing, {x:(swing.x + hit.x) / 2 + .04, y:Math.min(swing.y, hit.y) - .08}, hit, k);
      p.degrees = swing.degrees + (ready - swing.degrees)*k; p.pitch = BACK*k;
    } else if (age < fly + hold) {
      p = {x:hit.x, y:hit.y, degrees:ready, pitch:BACK};
    } else if (age < fly + hold + chop) {
      t = (age - fly - hold) / chop;
      p = {x:hit.x, y:hit.y, degrees:ready + (hit.degrees - ready)*t*t, pitch:BACK*(1 - t*t)};
    } else {
      return {x:hit.x, y:hit.y, degrees:hit.degrees, pitch:0, impact:true};
    }
    p.impact = false; return p;
  }

  function create(opts) {
    var el = opts.root;
    var $ = function (s) { return el.querySelector(s); };
    var noticeSlot = $('[data-ws-notice-slot]'), mainNotice = $('.ws-main-notice');
    var noticeMeasure = document.createElement('canvas').getContext('2d');
    function fitNoticeSlot() {
      var label = $('[data-ws-notice]');
      label.style.fontSize = '';
      if (label.classList.contains('is-single-line') && noticeMeasure && label.clientWidth) {
        var style = getComputedStyle(label), size = parseFloat(style.fontSize);
        noticeMeasure.font = style.fontWeight + ' ' + size + 'px ' + style.fontFamily;
        var width = noticeMeasure.measureText(label.textContent).width;
        if (width > label.clientWidth) label.style.fontSize = Math.floor(size * label.clientWidth / width * 10) / 10 + 'px';
      }
      var height = mainNotice.getBoundingClientRect().height; if (height) noticeSlot.style.height = height + 'px';
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitNoticeSlot);
    var noticeObserver = new ResizeObserver(fitNoticeSlot);
    noticeObserver.observe(mainNotice);
    var tab = 'weapon', idx = { weapon: 0, costume: 0 };
    var running = false, timers = [], selMat = null, pending = null, resultEffect = '';
    var enhancement = MG.WorkshopEnhance.create(el);
    var workshopHammer = null, hammerRaf = 0, hammerFlightAudio = null, hammerHitAudios = null, lastHammerHitIndex = -1;
    var gooseShockAudio = null, gooseWingsAudio = null;
    var gooseFlightMotion = null;
    var gooseFrames = [];
    var idleGooseReady = null;
    var idleGooseAudio = null, idleGooseSoundFrame = 0, idleGooseMouthOpen = false;
    function stopIdleGooseSound() {
      if (idleGooseSoundFrame) cancelAnimationFrame(idleGooseSoundFrame);
      idleGooseSoundFrame = 0; idleGooseMouthOpen = false;
      if (idleGooseAudio) {
        try { idleGooseAudio.pause(); idleGooseAudio.currentTime = 0; } catch (e) { /* optional sound */ }
      }
    }
    function syncIdleGooseSound() {
      idleGooseSoundFrame = 0;
      if (el.hidden || el.classList.contains('is-fx') || document.hidden) { stopIdleGooseSound(); return; }
      var face = $('.ws-goose-face');
      var animation = face.getAnimations().find(function (a) { return a.animationName === 'ws-goose-expression'; });
      if (!animation) { stopIdleGooseSound(); return; }
      // Read the sprite's own animation clock: the open-beak cell is 30..40%.
      // No second timer that can drift after a tab switch or enhancement.
      var progress = animation.effect.getComputedTiming().progress;
      var open = progress !== null && progress >= .3 && progress < .4;
      // The supplied MP3's quack starts at ~0.449s; skip its quiet lead-in.
      if (open && !idleGooseMouthOpen) playHammerSound(idleGooseAudio, .75, .44);
      idleGooseMouthOpen = open;
      if (root.FGH && root.FGH.Settings && !root.FGH.Settings.sfxEnabled() && idleGooseAudio && !idleGooseAudio.paused) {
        idleGooseAudio.pause(); idleGooseAudio.currentTime = 0;
      }
      idleGooseSoundFrame = requestAnimationFrame(syncIdleGooseSound);
    }
    function queueIdleGooseSound() {
      if (el.hidden || el.classList.contains('is-fx') || document.hidden) { stopIdleGooseSound(); return; }
      if (!idleGooseSoundFrame) idleGooseSoundFrame = requestAnimationFrame(syncIdleGooseSound);
    }
    new MutationObserver(queueIdleGooseSound).observe(el, {attributes:true,attributeFilter:['hidden','class']});
    document.addEventListener('visibilitychange', queueIdleGooseSound);
    $('.ws-goose-face').addEventListener('animationstart', function (event) {
      if (event.animationName === 'ws-goose-expression') queueIdleGooseSound();
    });
    function preloadIdleGoose() {
      if (!idleGooseAudio) { idleGooseAudio = new Audio('audio/goose-idle-quack-v1579.mp3'); idleGooseAudio.preload = 'auto'; }
      if (idleGooseReady) return idleGooseReady;
      idleGooseReady = new Promise(function (resolve) {
        var image = new Image(), settled = false;
        var timeout = setTimeout(function () { finish(false); }, 12000);
        function finish(ok) {
          if (settled) return;
          settled = true; clearTimeout(timeout); image.onload = image.onerror = null;
          if (ok) {
            var idle = $('.ws-goose');
            idle.querySelectorAll('span').forEach(function (frame) { frame.style.backgroundImage = 'url("' + image.src + '")'; });
            idle.classList.add('is-ready');
            queueIdleGooseSound();
          }
          resolve(ok);
        }
        image.onload = function () {
          if (image.decode) image.decode().then(function () { finish(true); }, function () { finish(false); });
          else finish(true);
        };
        image.onerror = function () { finish(false); };
        image.fetchPriority = 'high';
        image.src = A + 'goose-clay-v1741/goose-idle.webp'; // V1741 C: 클레이 오리
      });
      return idleGooseReady;
    }
    var hammerShadow = null, shadowHammerEl = null, workshopModelView = null;
    var workshopFootprint = null, workshopStrike = null;
    var WORKSHOP_IDLE_YAW = Math.PI - Math.PI / 6;
    // Transparent layout carrier only; the visible hammer is always the 3D canvas.
    var WORKSHOP_MODEL_CARRIER = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="487" height="680"/%3E';
    function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
    function clearTimers() { timers.forEach(clearTimeout); timers = []; stopGooseWingsSound(); resetGooseFlight(); }
    function resetGooseFlight() {
      if (gooseFlightMotion) { gooseFlightMotion.cancel(); gooseFlightMotion = null; }
      var flight = $('[data-ws-goose-flight]');
      if (flight) { flight.hidden = true; flight.style.transform = 'translateX(-50%)'; }
    }

    function preloadGooseSounds() {
      if (!gooseShockAudio) { gooseShockAudio = new Audio('audio/goose-surprise.mp3'); gooseShockAudio.preload = 'auto'; }
      if (!gooseWingsAudio) { gooseWingsAudio = new Audio('audio/goose-wings.mp3'); gooseWingsAudio.preload = 'auto'; }
    }
    function stopGooseWingsSound() {
      if (!gooseWingsAudio) return;
      try { gooseWingsAudio.pause(); gooseWingsAudio.currentTime = 0; } catch (e) { /* sound is optional */ }
    }

    function preloadHammerSounds() {
      if (!hammerFlightAudio) {
        hammerFlightAudio = new Audio('audio/goldhammer-spin.mp3');
        hammerFlightAudio.preload = 'auto';
      }
      if (!hammerHitAudios) {
        hammerHitAudios = [
          'audio/goldhammer-sfx-01.mp3', 'audio/goldhammer-sfx-02.mp3', 'audio/goldhammer-sfx-04.mp3',
          'audio/goldhammer-sfx-06.mp3', 'audio/goldhammer-sfx-10.mp3', 'audio/goldhammer-sfx-12.mp3', 'audio/goldhammer-sfx-15.mp3'
        ].map(function (src) { var audio = new Audio(src); audio.preload = 'auto'; return audio; });
      }
    }
    function playHammerSound(audio, volume, startAt) {
      if (!audio || (root.FGH && root.FGH.Settings && !root.FGH.Settings.sfxEnabled())) return;
      try {
        audio.pause(); audio.currentTime = startAt || 0; audio.volume = volume;
        var playback = audio.play(); if (playback && playback.catch) playback.catch(function () {});
      } catch (e) { /* sound is optional */ }
    }
    function stopHammerFlightSound() {
      if (!hammerFlightAudio) return;
      try { hammerFlightAudio.pause(); hammerFlightAudio.currentTime = 0; } catch (e) { /* sound is optional */ }
    }
    function playRandomHammerHit() {
      preloadHammerSounds(); stopHammerFlightSound();
      var next = Math.floor(Math.random() * hammerHitAudios.length);
      if (hammerHitAudios.length > 1 && next === lastHammerHitIndex) next = (next + 1 + Math.floor(Math.random() * (hammerHitAudios.length - 1))) % hammerHitAudios.length;
      lastHammerHitIndex = next; playHammerSound(hammerHitAudios[next], 0.55);
    }
    function clearWorkshopHammer() {
      workshopStrike = null;
      if (workshopModelView) workshopModelView.dispose();
      workshopModelView = null;
      workshopFootprint = null;
      if (hammerRaf) cancelAnimationFrame(hammerRaf);
      hammerRaf = 0;
      stopHammerZapAnimation(false);
      if (workshopHammer) workshopHammer.clear();
      workshopHammer = null;
      if (hammerShadow) hammerShadow.remove();
      hammerShadow = null; shadowHammerEl = null;
    }
    function stopHammerZapAnimation(showBase) {
      if (workshopModelView) workshopModelView.setPose({zap:false});
    }
    function startHammerZapAnimation() {
      stopHammerZapAnimation(false);
      // Keep the exact resting 3D view (including a user's manual rotation).
      // The same visible hammer flies and swings; a strike never switches its camera/face.
      if (workshopModelView) workshopModelView.setPose({zap:true});
    }
    function createWorkshopHammer(layer, onLanded) {
      clearWorkshopHammer();
      workshopHammer = MG.LaneHammer.create({
        layer: layer,
        sprite: WORKSHOP_MODEL_CARRIER,
        introSprite: WORKSHOP_MODEL_CARRIER,
        grip: { x: 49, y: 72 },
        cssClass: 'lane-hammer--gold ws-enhance-hammer',
        // 기존 3D 강화 연출의 크기와 그립 오프셋을 복원한다.
        gripOff: { x: 0.321, y: -0.216 },
        emptyDy: -0.05,
        homeMarginTop: '-0.15cm',
        homeDegOffset: 0,
        homeXFrac: 0.66,
        homeYFrac: 0.85,
        idle: 'bounce',
        strikeDurationScale: 2,
        strikeFlyDurationScale: 2 / 0.7
      });
      var hammerEl = layer.querySelector('.ws-enhance-hammer');
      shadowHammerEl = hammerEl;
      hammerShadow = document.createElement('div'); hammerShadow.className = 'ws-hammer-shadow'; hammerShadow.setAttribute('aria-hidden', 'true'); layer.appendChild(hammerShadow);
      if (hammerEl) hammerEl.classList.add('is-entering');
      if (hammerEl && MG.WeaponModels) {
        var touchHost = document.createElement('div'); touchHost.className = 'ws-touch-model'; hammerEl.appendChild(touchHost);
        MG.WeaponModels.create(touchHost, 'goldhammer', {manual:true, onFrame:function (frame) { workshopFootprint = frame; }}).then(function (view) {
          if (!view || !hammerEl.isConnected) { if (view) view.dispose(); return; }
          workshopModelView = view; view.setPose({yaw:WORKSHOP_IDLE_YAW,cameraPitch:0}); hammerEl.classList.add('is-model-ready');
          var pointer = null, lastX = 0;
          hammerEl.addEventListener('pointerdown', function (e) {
            if (hammerEl.classList.contains('is-striking') || hammerEl.classList.contains('is-entering')) return;
            pointer = e.pointerId; lastX = e.clientX; hammerEl.setPointerCapture(pointer); e.preventDefault(); e.stopPropagation();
          });
          hammerEl.addEventListener('pointermove', function (e) {
            if (pointer !== e.pointerId || hammerEl.classList.contains('is-striking')) return;
            view.setPose({yaw:view.pose.yaw-(e.clientX-lastX)*.012}); lastX=e.clientX; e.preventDefault();
          });
          function release(e) { if (pointer === e.pointerId) pointer = null; }
          hammerEl.addEventListener('pointerup',release); hammerEl.addEventListener('pointercancel',release);
          beginEntrance();
        });
      }
      function beginEntrance() {
        // 3D 모델이 준비된 뒤에만 등장시켜 로딩 중 2D 대체 그림이 노출되지 않게 한다.
        playHammerSound(hammerFlightAudio, 0.45);
        workshopHammer.spinIn(0.08, 0.9, 1260, 4, 0.04, function () {
          hammerEl = layer.querySelector('.ws-enhance-hammer');
          if (hammerEl) hammerEl.classList.remove('is-entering');
          if (hammerEl) hammerEl.classList.add('is-model-touch');
          if (workshopModelView) workshopModelView.resize();
          animateWorkshopHammer();
          if (onLanded) onLanded();
        });
      }
    }
    function animateWorkshopHammer() {
      if (hammerRaf || !workshopHammer) return;
      var previous = performance.now();
      function tick(now) {
        if (!workshopHammer) { hammerRaf = 0; return; }
        var dt = Math.min(0.05, Math.max(0, (now - previous) / 1000));
        previous = now;
        if (workshopStrike) updateWorkshopStrike(now);
        else workshopHammer.update(dt);
        if (hammerShadow && shadowHammerEl) {
          var x = parseFloat(shadowHammerEl.style.left) || 66;
          var y = parseFloat(shadowHammerEl.style.top) || 85;
          var lift = Math.min(1, Math.abs(85 - y) / 12);
          var angleMatch = /rotate\(([-\d.]+)deg\)/.exec(shadowHammerEl.style.transform);
          var angle = (angleMatch ? Number(angleMatch[1]) : 18) * Math.PI / 180;
          var footprint = workshopFootprint || {left:0,right:1,top:0,bottom:1};
          var width = shadowHammerEl.offsetWidth, height = shadowHammerEl.offsetHeight;
          var dx = ((footprint.left + footprint.right) / 2 - .49) * width;
          var dy = ((footprint.top + footprint.bottom) / 2 - .72) * height;
          var shadowWidth = .8 * (Math.abs(Math.cos(angle)) * (footprint.right - footprint.left) * width + Math.abs(Math.sin(angle)) * (footprint.bottom - footprint.top) * height * .35);
          hammerShadow.style.left = 'calc(' + x + '% + ' + (dx * Math.cos(angle) - dy * Math.sin(angle)) + 'px)';
          hammerShadow.style.width = Math.max(12, shadowWidth) + 'px';
          hammerShadow.style.height = Math.max(3, shadowWidth * .17) + 'px';
          hammerShadow.style.top = (93 + (y - 85) * .55) + '%';
          hammerShadow.style.transform = 'translate(-50%,-50%) scale(' + (1 - lift * .38) + ')';
          hammerShadow.style.opacity = shadowHammerEl.classList.contains('is-fading') ? '0' : String(.32 - lift * .2);
        }
        hammerRaf = requestAnimationFrame(tick);
      }
      hammerRaf = requestAnimationFrame(tick);
    }

    function updateWorkshopStrike(now) {
      var swing = workshopStrike, hammer = shadowHammerEl;
      if (!swing || !hammer || !workshopModelView || !workshopModelView.strikeContact) return;
      var rect = swing.layer.getBoundingClientRect(), anchor = swing.anchor;
      var target = { x: (anchor.x - rect.left) / rect.width, y: (anchor.y - rect.top) / rect.height };
      // 젖힘(cameraPitch) 중에는 투영된 접점이 바뀌므로, 바로 선 자세에서 구한 타격 해를 고정해 쓴다.
      var hit = swing.hit || (swing.hit = solveHammerContact(workshopModelView.strikeContact, hammer.offsetWidth, hammer.offsetHeight,
        swing.layer.clientWidth, swing.layer.clientHeight, target));
      var age = Math.max(0, (now - swing.start) / 1000), pose = workshopSwingPose(swing, hit, age);
      hammer.style.left = (pose.x * 100).toFixed(6) + '%'; hammer.style.top = (pose.y * 100).toFixed(6) + '%';
      hammer.style.marginTop = '0'; hammer.style.marginLeft = '0';
      hammer.style.transformOrigin = '49% 72%';
      hammer.style.transform = 'translate(-49%, -72%) rotate(' + pose.degrees.toFixed(6) + 'deg) scale(1, 1)';
      if (swing.pitch !== pose.pitch) { swing.pitch = pose.pitch; workshopModelView.setPose({cameraPitch:pose.pitch}); }
      if (pose.impact && !swing.fired) {
        // Paint the exact contact pose before the impact callback starts its fade/effects.
        swing.fired = true; swing.impactAge = age; swing.impact();
      }
    }

    function cur() { var list = items(tab); if (!list.length) return null; idx[tab] = (idx[tab] + list.length) % list.length; return list[idx[tab]]; }

    function setItemImg(img, glowEl, src, level) {
      img.src = src;
      glowEl.style.setProperty('--glow', GLOW[level] || 'transparent');
      glowEl.classList.toggle('has-glow', level > 0);
    }

    // V2241 C 사용자: 강화 대상 코스튬 = 사진 말고 진열장(보관함)과 같은 3D 두더지, 움직임은 눈 깜빡임만
    // V2245 C 사용자: 강화 재료 칸도 사진 말고 3D 두더지(box = 대상 칸 또는 재료 칸)
    function showTarget3d(preview, box) {
      box = box || $('[data-ws-target]'); var host = box.querySelector('.ws-target-3d');
      if (host && host.dataset.preview === preview) return;
      if (host) host.remove();
      if (!preview || !MG.CostumeModels) return;
      host = document.createElement('span');
      host.className = 'ws-target-3d'; host.dataset.preview = preview; host.setAttribute('aria-hidden', 'true');
      box.appendChild(host);
      MG.CostumeModels.create(host, preview);
    }

    function render() {
      el.querySelectorAll('[data-ws-tab]').forEach(function (b) { b.classList.toggle('is-on', b.dataset.wsTab === tab); });
      var it = cur();
      var lv = it ? levelOf(tab, it.id) : 0;
      var mats = it ? materials(tab, it.id) : 0;
      var coins = MG.Economy.getCoins();
      $('[data-ws-target-name]').textContent = it ? nameOf(it) : '—';
      $('[data-ws-target-lv]').textContent = '+' + lv;
      setItemImg($('[data-ws-target-img]'), $('[data-ws-target]'), it ? it.img : '', lv);
      showTarget3d(tab === 'costume' && it ? it.preview : '');
      // 재료 칸: 재료 선택 팝업에서 고른 뒤에만 올라감(사용자 지정 v758)
      if (!it || selMat !== it.id || !mats) selMat = null;
      var matImg = $('[data-ws-mat-img]');
      matImg.hidden = !(it && selMat && mats > 0);
      if (matImg.hidden) matImg.removeAttribute('src'); else matImg.src = it.img;
      showTarget3d(tab === 'costume' && !matImg.hidden ? it.preview : '', $('[data-ws-mat]'));
      $('[data-ws-mat]').classList.toggle('is-empty', !mats);
      $('[data-ws-mat]').classList.toggle('is-unsel', !selMat);
      $('[data-ws-mat-lv]').textContent = ''; // 재료는 +0 표기 안 함(사용자 지정 v758)
      $('[data-ws-mat-n]').textContent = T('mole.ws.have', { n: mats });
      $('[data-ws-rate]').textContent = lv >= MAX ? 'MAX' : RATE[lv] + '%';
      $('[data-ws-cost]').textContent = COST.toLocaleString('en-US');
      $('[data-ws-coins]').textContent = coins.toLocaleString('en-US');
      $('[data-ws-coins]').classList.toggle('is-short', coins < COST);
      var notOwned = !!it && it.owned === false;
      $('[data-ws-notice]').classList.toggle('is-single-line', notOwned);
      var effect = $('[data-ws-material-effect]');
      effect.hidden = !it || notOwned || matImg.hidden;
      $('[data-ws-material-effect-label]').textContent = '';
      $('[data-ws-material-effect-value]').textContent = '';
      if (!effect.hidden) {
        var value = skillValue(tab, it.id), weapon = tab === 'weapon';
        var format = function (v) { return weapon ? Math.round(v * 100) + '%' : v.toFixed(2) + T('mole.ws.seconds'); };
        $('[data-ws-material-effect-label]').textContent = weapon ? T('mole.ws.skill.' + it.id) : MG.CostumeTeams.effectLabel(it.id);
        $('[data-ws-material-effect-value]').textContent = weapon ? format(value) + (lv >= MAX ? ' (MAX)' : ' → ' + format(value + 0.01)) : MG.CostumeTeams.formatEffectValue(it.id, lv) + (lv >= MAX ? ' (MAX)' : ' → ' + MG.CostumeTeams.formatEffectValue(it.id, lv + 1));
      }
      $('[data-ws-target]').classList.toggle('is-notowned', notOwned);
      var ok = !!it && !notOwned && lv < MAX && mats > 0 && !!selMat && coins >= COST && !running;
      $('[data-ws-go]').disabled = !ok;
      $('[data-ws-notice]').textContent = !it ? T('mole.ws.noItem')
        : notOwned ? T(tab === 'weapon' ? 'mole.ws.notOwnedWeapon' : 'mole.ws.notOwnedCostume')
        : lv >= MAX ? T('mole.ws.maxed')
        : !mats ? T('mole.ws.noMat')
        : coins < COST ? T('mole.ws.noCoin')
        : !selMat ? T('mole.ws.pickHint')
        : T(tab === 'weapon' ? 'mole.ws.ruleWeapon' : 'mole.ws.ruleCostume');
      fitNoticeSlot();
      el.querySelectorAll('[data-ws-arrow]').forEach(function (b) { b.hidden = true; }); // v800: 화살표 대신 밀어서 넘기기(사용자 지정)
      var dots = $('[data-ws-dots]'), n = items(tab).length;
      dots.innerHTML = ''; dots.hidden = n < 2;
      for (var di = 0; di < n; di++) { var dd = document.createElement('i'); if (di === idx[tab]) dd.className = 'is-on'; dots.appendChild(dd); }
      $('[data-ws-target]').classList.toggle('is-swipeable', n > 1);
    }

    el.querySelectorAll('[data-ws-tab]').forEach(function (b) {
      b.addEventListener('click', function () { if (running) return; tab = b.dataset.wsTab; selMat = null; render(); });
    });
    // v800(사용자 지정): 합성 대상 원판을 좌우로 밀어서 넘기기
    (function () {
      var zone = $('[data-ws-target]'), x0 = null, y0 = 0;
      function start(x, y) { if (running) return; x0 = x; y0 = y; }
      function end(x, y) {
        if (x0 === null) return; var dx = x - x0, dy = y - y0; x0 = null;
        if (Math.abs(dx) < 30 || Math.abs(dx) < Math.abs(dy) || items(tab).length < 2) return;
        idx[tab] += dx < 0 ? 1 : -1; selMat = null;
        zone.classList.remove('is-swipe-l', 'is-swipe-r'); void zone.offsetWidth; zone.classList.add(dx < 0 ? 'is-swipe-l' : 'is-swipe-r');
        render();
      }
      zone.addEventListener('touchstart', function (e) { start(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
      zone.addEventListener('touchend', function (e) { var t = e.changedTouches[0]; end(t.clientX, t.clientY); });
      zone.addEventListener('dragstart', function (e) { e.preventDefault(); }); // 그림 끌기 방지(마우스)
      zone.addEventListener('mousedown', function (e) { start(e.clientX, e.clientY); });
      window.addEventListener('mouseup', function (e) { end(e.clientX, e.clientY); });
    })();
    el.querySelectorAll('[data-ws-arrow]').forEach(function (b) {
      b.addEventListener('click', function () { if (running) return; idx[tab] += (b.dataset.wsArrow === 'next' ? 1 : -1); selMat = null; render(); });
    });
    // ---- 재료 선택 팝업: 같은 탭의 보유 재료 목록, 합성 대상과 같은 것만 선택 가능(v758) ----
    var pick = $('[data-ws-pick]');
    $('[data-ws-mat]').addEventListener('click', function () {
      if (running) return;
      var target = cur(); var list = $('[data-ws-pick-list]'); list.innerHTML = '';
      var COLORS = ['blue', 'red', 'green', 'orange', 'purple'], anyNo = false; // v845: 재료 순서대로 카드 색 고정
      items(tab).forEach(function (m, i) {
        var n = materials(tab, m.id), same = !!target && m.id === target.id;
        var b = document.createElement('button'); b.type = 'button';
        b.className = 'ws-pick-item ws-pcard ws-pcard--' + COLORS[i % 5] + (m.id === selMat ? ' is-on' : '');
        b.disabled = !same || !n;
        b.innerHTML = '<span class="ws-pick-img"><img alt=""></span><span class="ws-pick-name"></span><span class="ws-pick-n"></span>' +
          '<img class="ws-pcard-chk" src="assets/common/check.png" alt="">';
        b.querySelector('img').src = m.img;
        b.querySelector('.ws-pick-name').textContent = nameOf(m);
        b.querySelector('.ws-pick-n').textContent = T('mole.ws.have', { n: n });
        if (!same) anyNo = true;
        b.addEventListener('click', function () { selMat = m.id; pick.hidden = true; render(); });
        list.appendChild(b);
      });
      $('[data-ws-pick-note]').hidden = !anyNo; // v846: 카드마다 붙이지 않고 별도 자리에 한 번만
      pick.hidden = false;
    });
    el.querySelectorAll('[data-ws-pick-close]').forEach(function (c) { c.addEventListener('click', function () { pick.hidden = true; }); }); // v845: X + 닫기
    $('[data-ws-close]').addEventListener('click', function () { if (!running) opts.onClose(); });

    // ---- 합성 실행 ----
    $('[data-ws-go]').addEventListener('click', function () {
      if (running) return;
      var it = cur(); if (!it) return;
      var kind = tab, lv = levelOf(kind, it.id), mats = materials(kind, it.id);
      if (it.owned === false || selMat !== it.id || lv >= MAX || mats < 1 || MG.Economy.getCoins() < COST) { render(); return; }
      running = true;
      var beforeEffect = skillValue(kind, it.id);
      // 판정 + 저장을 한 번에(코인·재료·단계) — 이후는 연출만
      var result = MG.ItemInventory.enhance(kind, it.id);
      if (!result.ok) { running = false; render(); return; }
      resultEffect = result.success ? skillChange(kind, it.id, beforeEffect, skillValue(kind, it.id)) : '';
      selMat = null;
      var success = result.success, blackEggRescue = result.rescue;
      if (opts.onChange) opts.onChange();
      preloadFrames().then(function () { play(it, lv, success, blackEggRescue); }); // 첫 강화도 연출 프레임이 다 준비된 뒤 시작(v772)
    });

    // New artwork and continuous shell animation; transaction logic above remains unchanged.
    function play(it, lv, success, blackEggRescue) {
      var fx = $('[data-ws-fx]'), goose = $('[data-ws-goose]'), flight = $('[data-ws-goose-flight]');
      var rise = $('[data-ws-rise]');
      // 원본 프레임 얼굴 폭을 5번 프레임(153px)에 맞춘 배율.
      var gooseFaceWidths = [0, 200, 153, 160, 154, 153, 137, 133, 133, 131, 182];
      function showGooseFrame(frameNumber) {
        // Reuse already decoded nodes so a new scale never paints an old sprite.
        var frame = gooseFrames[frameNumber];
        frame.style.transform = 'scale(' + (gooseFaceWidths[5] / gooseFaceWidths[frameNumber]) + ')';
        frame.hidden = false;
        if (goose !== frame) { goose.replaceWith(frame); goose = frame; }
      }
      el.classList.add('is-fx'); fx.hidden = false;
      $('[data-ws-result]').hidden = true; $('[data-ws-egghint]').hidden = true;
      $('[data-ws-fx-info]').hidden = true;
      clearWorkshopHammer();
      preloadGooseSounds();
      // Image and scale change together. Only the fixed outer anchor moves.
      resetGooseFlight();
      showGooseFrame(1); flight.hidden = false;
      preloadHammerSounds();
      rise.className = 'ws-rise';
      pending = { it: it, lv: lv, success: success };
      enhancement.prepare(function () { strike(it, lv, success, blackEggRescue); }, success ? it.done : it.img);
      var t = 0;
      for (var g = 1; g <= 10; g++) {
        (function (g) { later(function () {
          showGooseFrame(g);
          if (g === 2) playHammerSound(gooseWingsAudio, 0.825);
          if (g === 3) playHammerSound(gooseShockAudio, 0.75);
          if (g === 6) {
            // Stable distance, independent of each PNG's height and wing pose.
            var referenceHeight = flight.offsetWidth * 401 / 300;
            var exitDistance = Math.max(referenceHeight * 7, fx.clientHeight + referenceHeight);
            gooseFlightMotion = flight.animate([
              { transform: 'translate(-50%, 0)' },
              { transform: 'translate(-50%, ' + (-exitDistance) + 'px)' }
            ], { duration: 650, easing: 'cubic-bezier(.55,0,.8,.55)', fill: 'forwards' });
            rise.className = 'ws-rise'; void rise.offsetWidth; rise.className = 'ws-rise is-on';
          }
          if (g === 7) enhancement.drop();
        }, t); })(g);
        t += g <= 5 ? 170 : 130;
      }
      later(function () {
        resetGooseFlight();
        createWorkshopHammer(fx, function () {
          enhancement.wait(); $('[data-ws-egghint]').hidden = false; $('[data-ws-fx-info]').hidden = false;
        });
      }, t + 1600);
    }

    function strike(it, lv, success, blackEggRescue) {
      var fx = $('[data-ws-fx]');
      $('[data-ws-egghint]').hidden = true;
      $('[data-ws-fx-info]').hidden = true;
      if (!workshopHammer) createWorkshopHammer(fx);
      var hammerEl = fx.querySelector('.ws-enhance-hammer');
      if (!hammerEl || !workshopModelView) return;
      var anchor = enhancement.prepareStrike();
      if (hammerEl) hammerEl.classList.add('is-striking');
      startHammerZapAnimation();
      var angle = /rotate\(([-\d.]+)deg\)/.exec(hammerEl.style.transform);
      workshopStrike = { layer: fx, anchor: anchor, start: performance.now(),
        x: (parseFloat(hammerEl.style.left) || 66) / 100, y: (parseFloat(hammerEl.style.top) || 85) / 100,
        degrees: angle ? Number(angle[1]) : 18, fired: false, impact: function () {
        playRandomHammerHit();
        stopHammerZapAnimation(true);
        hammerEl = fx.querySelector('.ws-enhance-hammer');
        if (hammerEl) hammerEl.classList.add('is-fading');
        enhancement.impact(success, function () {
          clearWorkshopHammer(); stopHammerFlightSound(); pending = null;
          var nlv = success ? lv + 1 : lv, res = $('[data-ws-result]');
          res.hidden = false; res.className = 'ws-result ' + (success ? 'is-ok' : 'is-ng');
          setItemImg($('[data-ws-res-img]'), $('[data-ws-res-glow]'), success ? it.done : it.img, nlv);
          $('[data-ws-res-title]').textContent = T(success ? 'mole.ws.success' : 'mole.ws.fail');
          $('[data-ws-res-sub]').textContent = nameOf(it) + '  ' + (success ? '+' + lv + ' → +' + nlv : T('mole.ws.keep', { n: lv }));
          $('[data-ws-res-effect]').textContent = resultEffect;
          $('[data-ws-res-effect]').hidden = !success;
          enhancement.result(success, nlv);
        }, blackEggRescue);
      } };
      playHammerSound(hammerFlightAudio, 0.45);
      animateWorkshopHammer();
    }

    $('[data-ws-ok]').addEventListener('click', function () {
      enhancement.reset(); clearTimers(); clearWorkshopHammer();
      $('[data-ws-result]').hidden = true;
      $('[data-ws-fx]').hidden = true;
      el.classList.remove('is-fx');
      running = false;
      render();
    });

    var framesReady = null;
    function preloadFrames() {
      if (framesReady) return framesReady;
      var list = [];
      for (var i = 1; i <= 10; i++) list.push(A + 'goose-clay-v1741/goose-' + i + '.png'); // V1741 C: 클레이 오리
      framesReady = Promise.all([MG.WorkshopEnhance.preload()].concat(list.map(function (u) {
        var im = new Image();
        var match = /\/goose-(\d+)\.png$/.exec(u);
        if (match) {
          im.className = 'ws-fx-goose'; im.alt = ''; im.decoding = 'sync';
          im.setAttribute('data-ws-goose', ''); gooseFrames[Number(match[1])] = im;
        }
        im.src = u;
        return im.decode ? im.decode().catch(function () {}) : new Promise(function (r) { im.onload = im.onerror = r; });
      })));
      return framesReady;
    }

    function show(targetKind, targetId) {
      el._moleReady = preloadIdleGoose().then(function (ok) { if (!ok) throw new Error('Workshop idle art unavailable'); });
      el._moleReady.catch(function () {});
      el._moleRetry = function () { idleGooseReady = null; el._moleReady = preloadIdleGoose().then(function (ok) { if (!ok) throw new Error('Workshop idle art unavailable'); }); el._moleReady.catch(function () {}); };
      preloadFrames();
      clearTimers(); clearWorkshopHammer(); enhancement.reset();
      running = false; pending = null; selMat = null; pick.hidden = true;
      // V1531 C 사용자: 들어올 때마다 무기 탭의 팡팡 캐논(WEAPONS 첫 번째)부터.
      tab = 'weapon'; idx.weapon = 0;
      if (canEnhance(targetKind, targetId)) {
        tab = targetKind;
        idx[tab] = items(tab).findIndex(function (item) { return item.id === targetId; });
      }
      el.classList.remove('is-fx', 'is-shake');
      $('[data-ws-fx]').hidden = true;
      render();
      // V2241 C 사용자: 강화 화면 들어올 때 3D 두더지도 다른 그림과 동시에 — 화면 전환이 3D 준비(최대 3초)까지 기다림
      var host3d = $('[data-ws-target] .ws-target-3d');
      if (host3d) {
        var idleReady = el._moleReady;
        el._moleReady = Promise.all([idleReady, new Promise(function (done) {
          var t0 = Date.now();
          (function check() { if (!host3d.isConnected || host3d.classList.contains('shop-model-ready') || host3d.dataset.modelError || Date.now() - t0 > 3000) done(); else setTimeout(check, 50); })();
        })]);
        el._moleReady.catch(function () {});
      }
    }
    return { show: show };
  }

  var api = { create: create, canEnhance: canEnhance, levelOf: levelOf, GLOW: GLOW, weaponLevel: weaponLevel, weaponChanceBonus: weaponChanceBonus, weaponAttackBonus: weaponAttackBonus, materials: materials, setMaterials: setMaterials, COST: COST, RATE: RATE };
  if (root) { root.MoleGame = root.MoleGame || {}; root.MoleGame.Workshop = api; }
})(typeof window !== 'undefined' ? window : null);
