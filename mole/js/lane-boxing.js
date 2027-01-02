(function (root) {
  'use strict';

  // 알리 펀치 — 좌/우 권투 글러브 2개. lane-hammer.js 와 인터페이스 동일
  // (strike/update/home/clear/isBusy) 이지만, 망치처럼 아무 데나 날아가는 게 아니라
  // 각 글러브가 자기 자리(왼쪽 하단·오른쪽 하단, 삭제된 구멍 12·15 자리)에 고정돼 있고
  // 자기 담당 구역(ZONES)만 손을 뻗어 때린다 (기획서 §1·§2).
  //
  // 펀치 스타일 5종(§3·§4): 잽/스트레이트 = 때리고 대기위치 복귀. 어퍼컷/라이트훅/레프트훅 =
  // 때리고 사라졌다가 짧게 쉬고 다시 나타남(코너가 계속 비어있지 않도록).
  // 대기는 승인된 상점 그림을 쓴다. 타격은 기존 자세별 그림과 3D 모델을 사용한다.

  const HOME_L = { x: 0.125, y: 0.88 }; // V1391 C 사용자: 맨 아래줄(0·#) 구멍 높이와 같게 — 잽이 직선으로(손잡이 끝 맞춤 0.921 은 대각선이 됨)
  const HOME_R = { x: 0.875, y: 0.88 };
  const REACH_SEC = 0.10;
  const RETURN_SEC = 0.14;
  const GONE_FADE_SEC = 0.12;
  const GONE_HOLD_SEC = 0.16;
  const BACK_FADE_SEC = 0.16;
  const IDLE_ROLL = 45; // V2126 C 사용자: 대기 = 세운 주먹에서 오른쪽은 반시계 45도, 왼쪽은 그 거울상
  const IDLE_SCALE = 1.04;
  const IDLE_SHIFT_Y = -4;

  const SPRITE = {
    idle: 'assets/weapons/kingpunch-stone-idle.webp',
    jab: 'assets/weapons/kingpunch-stone-jab.webp',
    hookL: 'assets/weapons/kingpunch-stone-jab.webp',
    hookR: 'assets/weapons/kingpunch-stone-jab.webp',
    straight: 'assets/weapons/kingpunch-stone-straight.webp',
    upper: 'assets/weapons/kingpunch-stone-upper.webp'
  };
  // 때린 뒤 대기위치로 복귀(true) vs 사라졌다 다시 나타남(false). 전부 복귀로 변경(사용자 지시).
  const RETURNS = { jab: true, straight: true, upper: true, hookL: true, hookR: true };

  // 타격 이미지의 회전각(사용자 지시, 도) — 원본 이미지 기준.
  // 직선 움직임(스트레이트)과 세로(어퍼컷)는 원본 이미지 각도(0도) 그대로 사용 — 대기 각도 아님.
  // 잽은 좌측만 지정됨(시계 90도) → 우측은 대칭 가정(반시계 90도, 사용자 확인 전).
  // 훅(대각선)은 아직 지시 없음 — 대기 각도로 잠정.
  const ROT_BY_SIDE = {
    L: { jab: 90, straight: 0, upper: 0, hookL: 45 },
    R: { jab: -90, straight: 0, upper: 0, hookR: -45 }
  };
  // V1391 C 사용자: 새 잽 그림(손등 135°)은 원본이 오른손 방향 → 잽 그림만 좌우 거울을 반대로.
  const FLIP_SWAP = { [SPRITE.jab]: true };
  function imgTransform(side, deg, src) {
    const mirror = (side === 'L') !== !!FLIP_SWAP[src];
    return mirror ? ('rotate(' + deg + 'deg) scaleX(-1)') : ('rotate(' + deg + 'deg)');
  }
  // 구멍별 이미지·각도 오버라이드(사용자 지시) — sprite/deg 중 있는 값만 스타일 기본값 대신 쓴다.
  // 다이얼 숫자 5번(id5): 쨉 이미지로, 35도(대기각 45도에서 반시계 10도 = 45-10).
  // 최근기록(id11): 대기각(-45)에서 시계방향 45도 = 0도, 직선으로 타격 후 복귀.
  // 다이얼 숫자 7번(id8): "최근기록"과 동일 동작 → 0도 그대로 공유(방향 대칭 상관없는 값이라 좌우 동일).
  // 다이얼 숫자 8번(id9): 대기위치 이미지 그대로(45도) 타격 후 복귀.
  // 다이얼 숫자 9번(id10): 대기위치 이미지 그대로(-45도) 타격 후 복귀.
  // 다이얼 숫자 6번(id6): 스트레이트 이미지, 대기각(-45)에서 시계 10도 = -35도, 직선 타격 후 복귀.
  const REGION_OVERRIDE = {
    5: { sprite: 'jab', deg: 35 },
    6: { sprite: 'jab', deg: -35 }, // V1391 C 사용자: 5번과 짝 — 잽 그림(이전 스트레이트)
    8: { deg: 0 },
    9: { deg: 45 },
    10: { deg: -45 },
    11: { deg: 0 }
  };

  // 구역 배치 — 사용자가 다이얼 번호로 직접 확정(2026-09-12): 7·8·9·최근기록·0·#=잽,
  // 4·5·6·키패드=스트레이트, 1·연락처=어퍼컷, 2=레프트훅(왼쪽), 3=라이트훅(오른쪽).
  const ZONES = {
    8: 'jab', 9: 'jab', 13: 'jab',
    4: 'straight', 5: 'straight',
    0: 'upper',
    1: 'hookL',
    10: 'jab', 11: 'jab', 14: 'jab',
    6: 'straight', 7: 'straight',
    3: 'upper',
    2: 'hookR'
  };
  const GLOVE_OF = { 8: 'L', 9: 'L', 13: 'L', 4: 'L', 5: 'L', 0: 'L', 1: 'L',
    10: 'R', 11: 'R', 14: 'R', 6: 'R', 7: 'R', 3: 'R', 2: 'R' };

  function lerp(a, b, k) { return a + (b - a) * k; }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function ease(k) { return k * (2 - k); } // ease-out

  function makeGlove(layer, home, cssClass, side) {
    const el = document.createElement('div');
    el.className = 'lane-boxing-glove ' + cssClass;
    const img = document.createElement('img');
    img.src = SPRITE.idle;
    img.alt = '';
    el.appendChild(img);
    layer.appendChild(el);
    // 타격 자세에서는 그림의 위치와 변환을 3D 모델이 따른다.
    const model3D = root.MoleGame && root.MoleGame.GameHammerModels ? root.MoleGame.GameHammerModels.create({ el: img, layer, img, id: 'alipunch', selfImage: true }) : null;
    const rotTable = ROT_BY_SIDE[side];

    function setPose(s, regionId) {
      const override = regionId != null ? REGION_OVERRIDE[regionId] : null;
      const idle = s === 'idle';
      const src = SPRITE[override?.sprite || s];
      if (img.getAttribute('src') !== src) img.setAttribute('src', src);
      img.classList.toggle('lane-boxing-idle-art', idle);
      if (idle) {
        const sign = side === 'R' ? -1 : 1;
        img.style.transform = `translateY(${IDLE_SHIFT_Y}%) rotate(${sign * IDLE_ROLL}deg) scale(${sign * IDLE_SCALE}, ${IDLE_SCALE})`; // V2126 C 사용자: 왼쪽은 그 주먹 그림 그대로, 오른쪽은 거울상(엄지가 왼쪽)
      } else img.style.transform = imgTransform(side, override?.deg ?? rotTable[s], src);
      model3D?.update({ phase: s }); // V1808 C 사용자: 대기도 3D(V1795 G 의 대기 그림 표시 제거)
    }

    let phase = 'idle'; // idle | reach | return | goneFade | goneHold | backFade
    let t = 0;
    let gx = home.x, gy = home.y, scale = 1, opacity = 1;
    let fromX = home.x, fromY = home.y, toX = home.x, toY = home.y;
    let style = 'jab';
    let impactCb = null, fired = false;
    let big = 1; // V2350 C 피버 대왕을 칠 때만 주먹을 키움
    let arcSign = 0; // 훅 진행 방향(좌우 곡선) — 0 이면 직선

    function paint() {
      el.style.left = (gx * 100).toFixed(2) + '%';
      el.style.top = (gy * 100).toFixed(2) + '%';
      el.style.opacity = opacity.toFixed(2);
      el.style.transform = 'translate(-50%, -50%) scale(' + scale.toFixed(3) + ')';
    }

    function strike(targetX, targetY, st, onImpact, regionId, size) {
      big = size || 1; style = st;
      setPose(st, regionId);
      arcSign = (st === 'hookL') ? -1 : (st === 'hookR') ? 1 : 0;
      fromX = home.x; fromY = home.y;
      toX = targetX; toY = targetY;
      impactCb = onImpact || null;
      fired = false;
      phase = 'reach';
      t = 0;
      // 보이스는 여기서 안 튼다 — 정타(두더지 실제 명중)일 때만, game.js onHammerImpact 가 재생.
    }

    function update(dt) {
      if (phase === 'idle') return;
      t += dt;
      if (phase === 'reach') {
        const k = ease(clamp01(t / REACH_SEC));
        gx = lerp(fromX, toX, k) + (arcSign ? arcSign * Math.sin(k * Math.PI) * 0.3 : 0); // 훅 곡선 최대로(사용자 지시)
        gy = lerp(fromY, toY, k);
        scale = lerp(1, 1.08 * big, k);
        opacity = 1;
        if (t >= REACH_SEC) {
          if (!fired) { fired = true; if (impactCb) { const cb = impactCb; impactCb = null; cb(); } }
          if (RETURNS[style]) { phase = 'return'; t = 0; fromX = gx; fromY = gy; }
          else { phase = 'goneFade'; t = 0; }
        }
      } else if (phase === 'return') {
        const k = clamp01(t / RETURN_SEC);
        gx = lerp(fromX, home.x, k);
        gy = lerp(fromY, home.y, k);
        scale = lerp(1.08 * big, 1, k);
        if (t >= RETURN_SEC) { phase = 'idle'; t = 0; gx = home.x; gy = home.y; scale = 1; setPose('idle'); }
      } else if (phase === 'goneFade') {
        const k = clamp01(t / GONE_FADE_SEC);
        opacity = 1 - k;
        scale = lerp(1.08, 0.7, k);
        if (t >= GONE_FADE_SEC) { phase = 'goneHold'; t = 0; opacity = 0; gx = home.x; gy = home.y; scale = 1; }
      } else if (phase === 'goneHold') {
        if (t >= GONE_HOLD_SEC) { phase = 'backFade'; t = 0; setPose('idle'); }
      } else if (phase === 'backFade') {
        const k = clamp01(t / BACK_FADE_SEC);
        opacity = k;
        if (t >= BACK_FADE_SEC) { phase = 'idle'; t = 0; opacity = 1; }
      }
      paint();
    }

    function isBusy() { return phase !== 'idle'; }

    function home_() {
      phase = 'idle'; t = 0; impactCb = null; fired = false;
      gx = home.x; gy = home.y; scale = 1; opacity = 1;
      setPose('idle');
      paint();
    }

    function clear() { if (model3D) model3D.clear(); el.remove(); }

    setPose('idle'); // 최초 생성 시 회전/거울상 적용 (안 하면 img.style.transform 이 계속 비어있음)
    paint();
    return { strike, update, isBusy, home: home_, clear };
  }

  function create({ layer }) {
    const left = makeGlove(layer, HOME_L, 'lane-boxing-glove--l', 'L');
    const right = makeGlove(layer, HOME_R, 'lane-boxing-glove--r', 'R');

    // strike(targetXFrac, targetYFrac, onImpact, frameKey, regionId) — regionId 로 구역 판정.
    // (lane-hammer.js 와 인터페이스 맞추려고 frameKey 자리를 유지, 여기선 안 씀.)
    let kingSide = 1;
    function strike(targetX, targetY, onImpact, frameKey, regionId) {
      if (frameKey === 'king') { // 대왕: 왼손·오른손 번갈아 얼굴에 훅
        kingSide = -kingSide; const l = kingSide < 0;
        (l ? left : right).strike(targetX + (l ? -.07 : .07), targetY, l ? 'hookL' : 'hookR', onImpact, null, 1.5); return;
      }
      const style = ZONES[regionId];
      const side = GLOVE_OF[regionId];
      if (!style || !side) { if (onImpact) onImpact(); return; } // 구역 밖(방어적) — 그냥 판정만
      const g = side === 'L' ? left : right;
      g.strike(targetX, targetY, style, onImpact, regionId);
    }

    // 대기 애니메이션(사용자 지정, 기존 4동작 잽 시도는 철회) — 잠깐 조용하면(화장실 등)
    // 한 번씩 좌우 글러브가 가운데서 만난다(라운드 인트로 인사 제스처 meet() 재사용).
    const IDLE_DELAY = 2.5, IDLE_MEET_GAP = 3.4;
    let idleT = 0;
    function update(dt) {
      left.update(dt); right.update(dt);
      if (left.isBusy() || right.isBusy()) { idleT = 0; return; }
      idleT += dt;
      if (idleT > IDLE_DELAY) {
        idleT = IDLE_DELAY - IDLE_MEET_GAP; // 다음 만남까지 간격만 남기고 되감기(반복 사이클)
        meet();
      }
    }
    function isBusy() { return left.isBusy() || right.isBusy(); }
    // 동시타격 풀(weapon-pool.js)이 "이 구멍은 실제 글러브로 받을 수 있는지"를 좌/우 따로
    // 판단하기 위한 것(사용자 지정 — 왼쪽 글러브가 나가있어도 오른쪽 구역은 실제 글러브로
    // 동시에 타격돼야 한다). 없으면 pool 은 전체 isBusy() 로 폴백(다른 무기들 그대로).
    function isBusyForRegion(regionId) {
      const side = GLOVE_OF[regionId];
      if (side === 'L') return left.isBusy();
      if (side === 'R') return right.isBusy();
      return isBusy(); // 알 수 없는 구역(방어적) — 전체 기준
    }
    function home() { left.home(); right.home(); }
    function clear() { left.clear(); right.clear(); }

    // 시연용 — 실제 타격위치(x,y)까지 뻗었다 대기위치로 돌아온다(라운드1 카운트다운 중
    // 5동작 시연용, game.js 가 실제 다이얼패드 구멍 좌표를 조회해서 넘겨줌).
    // regionId 없음 = REGION_OVERRIDE 오버라이드 无(스타일 기본 각도 그대로).
    function demo(style, side, x, y, onImpact) {
      const g = side === 'L' ? left : right;
      g.strike(x, y, style, onImpact, null);
    }

    // 좌우 글러브가 동시에 대기위치와 같은 맨 아래줄 정중앙으로 잽을 뻗어 "만난" 뒤 각자
    // 대기위치로 복귀(라운드 인트로 준비동작 인사 제스처, 사용자 지정 — 화면 중앙이
    // 아니라 대기위치 줄의 중앙. 0번=왼쪽 잽/#번=오른쪽 잽 스타일).
    // 겹치면 안 되고 외곽선끼리만 닿아야 하므로(사용자 지정) 각자 중앙에서 글러브
    // 반너비만큼 떨어진 지점까지만 접근한다 (.lane-boxing-glove 폭 14.63%,
    // 뻗을 때 1.08배 확대되므로 반너비도 그만큼 커짐 — style.css 참고).
    const GLOVE_HALF_W = 0.21945 / 2 * 1.08; // V1392 C: 글러브 1.5배
    function meet(onImpact) {
      left.strike(0.5 - GLOVE_HALF_W, HOME_L.y, 'jab', null, null);
      right.strike(0.5 + GLOVE_HALF_W, HOME_R.y, 'jab', onImpact, null);
    }

    return { strike, update, isBusy, isBusyForRegion, home, clear, meet, demo };
  }

  // makeGlove/HOME_L/HOME_R/GLOVE_OF 는 동시타격 분신(game.js weaponCloneOverflow)이 "같은
  // 글러브·같은 애니메이션"으로 분신 펀치를 만들기 위해 export (사용자 지정 — 분신도 좌우
  // 구역·타격 애니메이션이 실제 위치와 동일해야 함).
  const api = { create, makeGlove, ZONES: ZONES, GLOVE_OF: GLOVE_OF, HOME_L: HOME_L, HOME_R: HOME_R, EXCLUDED_HOLES: [12, 15] };
  if (root) { root.MoleGame = root.MoleGame || {}; root.MoleGame.LaneBoxing = api; }
})(typeof window !== 'undefined' ? window : null);
