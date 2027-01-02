/* 3D home connects the shared game and feature screens.
   기능 열기는 기존 홈 버튼과 같은 homeAction(action) 을 그대로 부른다.
   화면은 #game-screen 안 z-index 30(기존 홈 버튼판 위, 기능 화면 아래)에 깔린다. */
(function (root) {
  'use strict';
  const DISCO_HEART_CHANCE = .03;
  const DISCO_FLIGHT_HEIGHT = 100;
  const DISCO_DURATION_SECONDS = 20;
  const CLOSE_FOV = Math.PI / 3;
  const WIDE_FOV = CLOSE_FOV + .55;

  function discoFlightStep(height, velocity, pressing, dt) {
    velocity = pressing ? Math.min(9, velocity + 22 * dt) : Math.max(-23, velocity - 15 * dt);
    if (!pressing && height < 2.5) velocity = Math.max(velocity, -4 - 6 * height);
    const next = Math.max(0, Math.min(DISCO_FLIGHT_HEIGHT, height + velocity * dt));
    if (next === 0 || next === DISCO_FLIGHT_HEIGHT) velocity = 0;
    return { height: next, velocity };
  }

  function plazaExploreCamera(view, night) {
    return { ...view, pitch: Math.max(.09, view.pitch - .34 * night) };
  }

  const PLAZA_GLB = 'assets/home3d/plaza-v2341.glb'; // V2341 C 리듬팡·상점 자리 옮김 = review/volcano-rhythm/build.py / review/build-home-plaza.py (V1807 C: 뿅망치 빨간 머리 면 수 0.15→0.6, 만든 뒤 아래 후처리 다시 적용) (V1790 C: review/flatten-shop-lintel-v1790.cjs 로 상점 문 위 턱 평평하게)
  const MOLE_GLB = 'assets/characters-v2218/mole-clay-v48-grow.glb'; /* V2218 C 사용자: 다마고치 성장 — v47 에 팔(ArmLow)·다리(Thigh·Calf)·허리(Waist) 뼈를 심은 것(55뼈, review/add-leg-bones.py) */ /* V1671 C: + Flap 동작·겨털 위치 */ /* V1670 C 사용자 확정: v44 손 다듬기(손가락 가늘게·손등 90%·손 133%·손가락 바깥으로·가운데 120%·앞 손가락 107%, review/slim-mole-thumb.py) */ // /* V1656 C 사용자: 기존 두더지로 되돌림(신규 Tripo 두더지는 노이즈·배 없음) — 기존 두더지를 다듬기로 */
  const PLAZA_COSTUME_GLB = 'assets/home3d/mole-arcade-repair.glb';
  const SPEED = 2.8;

  function create(opts) {
    const qs = new URLSearchParams(root.location.search);
    // The legacy 2D home is retired.
    const MG = root.MoleGame, L = MG.Home3DLayout;
    const st = MG.Home3DState.create({});
    st.boot(); // 앱 켤 때마다 첫 장면(INTRO = 구멍에서 뛰어올라 구멍 안에 안착, 점프로만 나옴)
    const IN = MG.Home3DIntro, HOLE_Y = -0.3, RISE_T = 0.8; // 구멍 안 높이, 등장 뛰어오르기 시간
    const view = { x: 0, z: 0, heading: 0, yaw: 0, pitch: 0.62 }; // 구멍 가운데, 정면(화면 쪽) — 뒤로 두더지팡 게임장
    const landscape = root.matchMedia('(orientation: landscape)');
    let plazaFov = WIDE_FOV;
    let ui = null, rd = null, ready = false, raf = 0, last = 0, time = 0, walking = false, route = null, near = null;
    const projectPlaza = point => MG.Home3DRenderer.project(rd.vp(), point, rd.lens?.());
    let revealFrame = false;
    let rise = 0, hop = null, jumpAt = -1, readyAt = Infinity, badges = [], badgeAt = -9;
    let doorEntry = null;
    let riding = null, seatY = 0, nearRide = null; // 놀이기구에 탄 동안: 타는 놀이기구 id // rise: 등장 경과 / hop: 구멍 밖 착지 {from,to,t} / jumpAt: 점프 시작 time
    const observatory = L.SITES.find((s) => s.id === 'cheomseongdae');
    let lookout = null;
    let observatoryRoof = false;
    const canObserveAtNight = () => MG.Home3DRenderer.plazaNightAt(Date.now()) > 0;
    function windowPoint(x, y, z) {
      const { faceYaw: yaw, scale } = observatory;
      const c = Math.cos(yaw), s = Math.sin(yaw);
      return { x: observatory.x + (x * c + z * s) * scale, y: observatory.groundY + y * scale,
        z: observatory.z + (-x * s + z * c) * scale };
    }
    // Keep the seated brim and belly behind the stone jamb and sill throughout Idle.
    const windowMole = windowPoint(-.016, .408, .153);
    const windowView = windowPoint(0, .525, .25);
    const windowScope = windowPoint(.018, .474, .232);
    // cheomseongdae.glb's central platform is at y=.97215, below the raised rim.
    const roofFloor = windowPoint(0, .973, 0);
    const observatoryClimbLabel = () => MG.Home3DSigns.labelFor(observatory, root.FGH.I18N.lang, t);
    const smooth = (n) => { const t = Math.max(0, Math.min(1, n)); return t * t * (3 - 2 * t); };
    function climbToWindow() {
      if (lookout || jumping() || riding || onBoat) return false;
      const from = { ...view, y: L.groundHeight(view.x, view.z) };
      lookout = { from, at: time, factor: 0, y: from.y, scale: 1, opacity: 1, resting: false };
      route = null;
      ui.input.reset();
      ui.setObservatoryMode(true);
      observatoryRoof = false;
      ui.setObservatoryClimb(null);
      ui.setObservatoryRoof(false);
      return true;
    }
    function leaveObservatory() {
      const { x, z, heading, yaw, pitch } = lookout.from;
      Object.assign(view, { x, z, heading, yaw, pitch });
      lookout = null;
      observatoryRoof = false;
      walking = false;
      ui.input.reset();
      ui.setExit(null);
      ui.setObservatoryClimb(null);
      ui.setObservatoryRoof(false);
      ui.setObservatoryMode(false);
    }
    let descendingObservatory = false;
    function descendFromWindow() {
      if (!lookout?.resting || descendingObservatory) return;
      descendingObservatory = true;
      const wiping = ready && !document.hidden && !landscape.matches &&
        rd?.beginViewWipe(() => { descendingObservatory = false; });
      leaveObservatory();
      if (!wiping) descendingObservatory = false;
    }
    function moveAtWindow() {
      const stage = lookout;
      if (stage.resting) return;
      const elapsed = (time - stage.at) / 1.25;
      const factor = Math.max(0, Math.min(1, elapsed));
      const atWindow = factor >= .5;
      const place = atWindow ? windowMole : stage.from;
      view.x = place.x;
      view.z = place.z;
      view.heading = atWindow ? observatory.faceYaw : stage.from.heading;
      stage.y = place.y;
      stage.scale = atWindow ? .47 : 1;
      stage.opacity = atWindow ? smooth((factor - .66) / .34) : 1 - smooth(factor / .28);
      stage.factor = factor;
      walking = false;
      ui.setWindowFade(smooth(1 - Math.abs(factor - .5) / .23));
      if (factor === 1) {
        stage.resting = true;
        ui.setExit(root.FGH.I18N.lang === 'ko' ? '내려가기' : 'Climb down');
        ui.setObservatoryClimb(observatoryClimbLabel());
      }
    }

    let cancelPortraitEntry = null;
    let neonGpuReleased = false;
    let onReturnFrame = null;
    function finishReturnFrame() {
      const done = onReturnFrame;
      onReturnFrame = null;
      done?.();
    }
    /* V2294 C 사용자: 첨성대 창가 먹통 — 관측창이 없는데 열린 줄 알고 입력을 막고 있으면 풀어 줌 */
    function freeWindow() {
      if (st.state !== 'FEATURE' || st.feature !== 'starObservatory' || document.querySelector('.star-observatory[open]')) return;
      document.querySelector('.star-observatory')?.remove();
      api.homeShown();
    }
    const api = {
      state: () => st.state,
      introDone() { const ok = st.introDone(); if (ok) wake(); return ok; },      open(action, returnView) {
        if (doorEntry || drowning) return false;
        if (action === 'starObservatory' && (!lookout?.resting || !canObserveAtNight())) return false;
        st.saveView(returnView || view);
        if (!st.openFeature(action)) return false;
        stop();
        const enter = () => {
          cancelPortraitEntry = null;
          if (ui) ui.setFeature(true, root.FGH.I18N.lang === 'ko' ? '닫기' : 'Close', action);
          let opened;
          try { opened = opts.homeAction(action); } catch (error) { api.homeShown(); throw error; } /* V2294 C: 여는 중 오류가 나도 광장이 멈춘 채 남지 않게 */
          if (opened === false) { api.homeShown(); return false; }
          if (action === 'starObservatory') setTimeout(freeWindow, 1500);
          return true;
        };
        // The Mole Pang game also supports landscape. Plaza menus and the other games use portrait.
        if (action !== 'lightMode' && action !== 'starObservatory') {
          cancelPortraitEntry = MG.PlazaPortraitEntry?.(enter, () => api.homeShown()) || null;
          if (cancelPortraitEntry) return true;
        }
        return enter();
      },
      homeShown({ returnToArcade = false, onFrame } = {}) {
        cancelPortraitEntry?.();
        cancelPortraitEntry = null;
        opts.host.classList.remove('game-entry-pending');
        const fromGame = st.state === 'GAMEPLAY';
        const ok = st.homeShown();
        if (ok && fromGame) {
          if (returnToArcade) resumeArcade();
          else resetToStart();
        } else if (ok) { const v = st.view(); if (v) Object.assign(view, v); }
        if (onFrame) {
          if (ui && api.renderAllowed()) onReturnFrame = onFrame;
          else onFrame();
        }
        if (ok) { if (ui) ui.setFeature(false); refreshHud(); show(true); wake(); }
        else if (st.state === 'EXPLORE' || st.state === 'INTRO') { show(true); wake(); } /* V1788 C 사용자: 홈 복귀 때 이미 광장 상태인데 3D 홈이 숨겨져 있으면(하늘색 빈 게임판만 보이던 문제) 다시 보이게 */
        return ok;
      },
      gameStarted(options) { const ok = st.gameStarted(); if (ok) { stop(); if (ui) ui.setFeature(false); const keep = !!(options && options.keepVisible); opts.host.classList.toggle('game-entry-pending',keep); if (!keep) show(false); } return ok; },
      revealGame() { if (st.state === 'GAMEPLAY') { show(false); opts.host.classList.remove('game-entry-pending'); } },
      renderAllowed: () => st.state === 'INTRO' || st.state === 'EXPLORE',
      rebuildPending: () => !!(pendingRestore || dressTimer || dressing), /* V2321 C: 돌아가기 전에 기다릴 것이 있는지(옷 갈아입는 중·광장 새로 띄우기) */
      redressed: () => (dressTimer ? dressNow() : dressing) || Promise.resolve(),
      /* V2147 C 사용자: 네온 스네이크 긴 판에서 '화면 연결이 끊겼어요' — 게임 중에도 광장 3D(그래픽 메모리 약 135MB)가 남아 휴대폰 한도 넘김.
         게임에 들어가면 광장 3D 를 내려놓음 → 기존 끊김 처리(watchCanvas)가 돌아올 때 조용히 다시 켬(V2079 C pendingRestore) */
      releaseGpu() {
        if (!rd?.active() || st.feature !== 'neonSnake') return;
        if (!ui.canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')) return;
        neonGpuReleased = true;
        ready = false;
        ui.recovering();
        revealFrame = true;
        rd.retire(true);
      },
      inputEnabled: () => st.inputEnabled(),
      refreshHud,
      saveView: (v) => st.saveView(v),
      view: () => st.view(),
      debug: () => ({ state: st.state, x: +view.x.toFixed(2), z: +view.z.toFixed(2), heading: +view.heading.toFixed(2), near: near && near.action, rise: +rise.toFixed(2), hop: !!hop, walking, riding, nearRide: nearRide && nearRide.id, clip: pose().clip, raf: !!raf, inside: inside && inside.phase, air: air ? +air.y.toFixed(2) : null, onBoat: !!onBoat, spin: +discoSpin.toFixed(2) }) // 검토용(?h3debug=1)
    };
    if (qs.get('h3debug') === '1') { // 검토용 훅(공개 주소엔 없음)
      root.__home3d = api;
      api.fly = (y) => { air = { y, vy: 0, flapAt: -9 }; camLift = y; }; /* 검사용: 그 높이에 띄움 */
      api.warp = (x, z, yaw) => { if (st.state === 'EXPLORE' && !riding) { view.x = x; view.z = z; if (yaw !== undefined) view.yaw = yaw; } };
    }

    // 두더지팡 게임기: 일반 라운드는 최고점, 보스는 도전·클리어 상태를 표시한다.
    let arcadeKey = '', arcadeState = null, press = null, seqAt = -9, wasNearArcade = false, popAt = -9, arcCam = 0, inside = null, wasFront = false; // inside = 게임기 안 {phase:'suck'|'in', at, from}(V1621 C 사용자: 동전 구멍으로 빨려 들어가 라운드 구멍 두더지로 나옴)
    const COIN = { x: 0.30 * L.ARCADE_K, y: 0.704 * L.ARCADE_K, z: -(9 - 1.03 * L.ARCADE_K) }, SUCK_T = 0.8; // 동전 구멍 = 하늘색 테두리 앞면 오른쪽(review/build-arcade-mole.py coin, 높이 1.06 → 아래 몸통 줄임 0.692)
    function resumeArcade() {
      inside = { phase: 'in', at: time };
      Object.assign(view, { x: COIN.x, z: COIN.z, yaw: 0, heading: 0 });
      camK = arcCam = 1;
      camLift = camGround = boardCam = 0;
      hop = air = onBoat = route = press = null;
      jumpAt = -1;
      walking = false;
      ui?.input.reset();
      ui?.setExit(root.FGH.I18N.lang === 'ko' ? '나가기' : 'Exit');
      rd?.setSmoke([]);
      refreshArcade(true);
      popAt = time - .62;
      if (arcadeState) arcadeState.moleOn = true;
    }
    function exitArcade() { // 나가기: 게임기 앞에 서고 카메라가 물러남
      if (!inside || inside.phase !== 'in') return; inside = { phase: 'out', at: time }; view.x = COIN.x; view.z = COIN.z; view.yaw = 0; /* 사용자: 오른쪽 동전 구멍에서 화면 가운데로 나오며 커짐, 카메라는 뒤로만 물러남 */ if (ui) ui.setExit(null); if (rd) rd.setSmoke([]); // 사용자: 나올 때도 동전 구멍에서 스윽
      view.heading = 0; route = null; wasNearArcade = false; wasFront = true; // 나온 자리에서 바로 다시 빨려 들지 않게(한 번 떨어졌다 와야 함)
    } // press = {k, at, light, done} 모드 버튼 누르는 중
    /* V1650 C 사용자: 게시판(스코어·일일·퀘스트) — 모델 자리·칸 6개(앞뒤)·내용 새로 그림(바뀔 때만), 스코어 칸은 4초마다 다음 장 */
    function boardWorld() { const s = L.SITES.find((x) => x.id === 'board'), S = L.BOARD.S, y = s.faceYaw;
      return root.StudioRig.transform({ translation: [s.x, 0, s.z], rotation: [0, Math.sin(y / 2), 0, Math.cos(y / 2)], scale: [S, S, S] }); }
    function openSite(s) {
      if (s === observatory) return climbToWindow();
      return api.open(s.action);
    }
    function boardPanels() { const B = L.BOARD, bw = boardWorld(), out = [];
      for (const kind of ['score', 'daily', 'quest']) for (const back of [false, true]) {
        const local = root.StudioRig.transform({ translation: [back ? -B.X[kind] : B.X[kind], B.Y, back ? -B.FACE : B.FACE], rotation: back ? [0, 1, 0, 0] : [0, 0, 0, 1] });
        out.push({ kind, back, world: root.StudioRig.multiply(bw, local), w: B.PANEL_W, h: B.PANEL_H }); }
      return out; }
    let boardKey = '';
    function refreshBoard(force) { if (!rd || !MG.Home3DBoard) return; const k = root.FGH.I18N.lang === 'ko', data = MG.Home3DBoard.panelData(MG, k), n = data.score.pages.length, page = Math.floor(time / 4) % Math.max(1, n);
      const key = JSON.stringify(data) + page + k; if (!force && key === boardKey) return; boardKey = key; rd.drawBoard(data, page, k); }
    function refreshArcade(force) {
      if (!rd || !opts.rounds) return;
      const R0 = opts.rounds(), ko = root.FGH.I18N.lang === 'ko';
      const holes = L.ARCADE_HOLES.map((h) => Object.assign({}, h, { glow: h.n && R0.get(h.n).cleared ? h.n - 1 : -1 }));
      const fin = L.ARCADE_HOLES.find((h) => h.n === 0);
      const target = R0.boss ? fin : L.ARCADE_HOLES.find((h) => h.n === R0.chapter);
      const chapter = R0.chapter;
      const mode = R0.light === 'order' ? (ko ? '순서대로 잡아라' : 'Catch in Order') : t('mole.rm.mode.' + R0.light);
      const l1 = R0.boss ? mode + ' BOSS STAGE' : ko ? mode + ' ' + chapter + '라운드' : mode + ' Round ' + chapter;
      const l2 = R0.boss ? (R0.bossCleared ? 'CLEAR' : 'CHALLENGE') : 'BEST ' + Number(R0.get(chapter).best).toLocaleString('en-US');
      const key = holes.map((h) => h.glow).join(',') + '|' + R0.chapter + '|' + l1 + '|' + l2 + '|' + L.ARCADE_BUTTONS.map((b) => +R0.unlocked(b.light)).join('');
      if (!force && key === arcadeKey) return;
      const buttons = L.ARCADE_BUTTONS.map((b) => Object.assign({}, b, { unlocked: R0.unlocked(b.light), active: b.light === R0.light, pressed: 0 })); // V1722 C: 네 번째(order) = '순서대로 잡아라', 항상 열림
      const previous = arcadeState?.mole;
      let mole = null;
      if (target) {
        if (previous?.n === target.n) {
          mole = previous;
        } else {
          mole = { ...target, boss: !!R0.boss, from: R0.boss ? previous : null };
          if (previous) popAt = time;
        }
      }
      arcadeKey = key;
      const bossRound = R0.boss ? MG.OrderGame.BOSS[R0.light][0] : null;
      const bossColor = bossRound ? MG.OrderGame.CONFIG.bossColor[bossRound] : null;
      arcadeState = { holes, mole, moleOn: !!arcadeState?.moleOn, buttons, flash: [], bossColor }; rd.setArcade(arcadeState); rd.setScreen(l1, l2);
    }
    function updateArcadeMolePose(mole, age) {
      if (!mole.boss) {
        mole.pose = age < 0.4 ? { clip: 'Appear', t: age / 0.4 * 0.8, loop: false } : age < 0.62 ? { clip: 'RimSettle', t: (age - 0.4) / 0.22 * 0.6, loop: false } : { clip: 'RimIdle', t: age - 0.62, loop: true };
        return;
      }
      const hopSeconds = 0.7;
      const progress = Math.min(1, Math.max(0, age / hopSeconds));
      const travel = progress * (2 - progress);
      const settle = progress * progress * (3 - 2 * progress);
      const from = mole.from || mole;
      const landingY = mole.y + 0.38;
      const startY = mole.from ? from.y - 0.1 : landingY;
      const startSize = mole.from ? 0.31 : 0.2;
      const landedFor = Math.max(0, age - hopSeconds);
      mole.stand = {
        x: from.x + (mole.x - from.x) * travel,
        y: startY + (landingY - startY) * travel + 0.55 * Math.sin(Math.PI * progress),
        z: from.z + (mole.z - from.z) * travel,
        s: startSize + (0.2 - startSize) * settle,
        yaw: 2 * Math.PI * settle + landedFor * 0.8
      };
      mole.pose = progress < 1 ? { clip: 'Jump', t: progress * 0.8, loop: false } : { clip: 'Idle', t: landedFor, loop: true };
    }
    /* 날기·배: air = 공중 {y, vy, flapAt} / onBoat = 갑판 위 {u, w}(배 기준 좌표) / boardAt = 배에 오른 시각 / offer = 보상 창 */
    let discoSpin = 0, discoLiftV = 0, discoT0 = -1, grip = 100, spinLeft = 12, bounceLeft = 3;
    let discoThrust = false, discoPostRide = false;
    let boatV = 0, rowSide = 1, wakeFx = [], wakeAt = 0; /* 배 속도(섬 둘레, 초당 거리)·물결 */
    let boatSteer = null; /* V1704 C: 방향키로 배 조종(배 위에서) */
    let camGround = 0; /* V1708 C: 서 있는 땅 높이(카메라) */
    let slip = null; /* V1706 C: 섬 비탈 미끄러짐 { y, v } */
    let dockIsland = null; /* V1705 C: 배가 섬 해안에 닿아 있으면 그 섬(내리기 버튼) */
    function disembark() { /* 섬 중심 쪽으로 걸을 수 있는 첫 땅에 내림 */
      const o = dockIsland, B = L.BOAT; if (!o || !onBoat) return;
      const a0 = Math.atan2(B.x - o.x, B.z - o.z);
      for (let k = 0; k <= 72; k++) for (let r = o.r - 0.6, a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 36, ux = Math.sin(a), uz = Math.cos(a); r > 1; r -= 0.25) { /* V2344 C: 바로 앞이 바위면 가장 가까운 옆 해변에 내림(화산섬 옆·뒤) */
        const x = o.x + ux * r, z = o.z + uz * r;
        if (L.allowed(x, z)) { onBoat = null; boardAt = -1; air = null; view.x = x; view.z = z; view.heading = Math.atan2(o.x - x, o.z - z); dockIsland = null; if (ui) ui.setExit(null); return; }
      }
    }
    const SEA_BLOCKS = [{ x: 0, z: 0, r: 19.2 }, { x: 48, z: 0, r: 13 }, { x: -48, z: 0, r: 13.5 }, { x: 0, z: 48, r: 13.5 }, { x: 0, z: -48, r: 13 }], SEA_LIMIT = 72; /* 중앙 섬·동서남북 섬(부딪히면 멈춤)·바다 끝 */
    let air = null, onBoat = null, boardAt = -1, offer = null, splashAt = -9, drowning = null;
    const G = 9.5, JUMP_V = 4.4, FLAP_V = 3.6, BOAT_STAY = 300, REWARD_GAP = 3600 * 1000, OFFER_T = 60, REWARD_KEY = 'mole.boatRewardAt';
    const nowS = () => performance.now() / 1000;
    function boatM() { return MG.Home3DRenderer.boatMatrix(nowS()); }
    function deckWorld(u, w) { const B = L.BOAT; return root.StudioRig.point(boatM(), [u / B.S, B.DECK, w / B.S]); }
    function toDeck(x, z) { const B = L.BOAT, p = root.StudioRig.point(root.StudioRig.inverse(boatM()), [x, 0, z]); return { u: p[0] * B.S, w: p[2] * B.S }; }
    function inDeck(u, w) { const B = L.BOAT; return (u / B.U) ** 2 + (w / B.W) ** 2 <= 1; } /* 갑판 = 타원(V1636 C: 배 그림 밖에 서던 것) */
    function overDeck(x, z) { const d = toDeck(x, z); return inDeck(d.u, d.w) ? d : null; }
    function resetToStart() { /* 처음 시작 구멍(인트로)으로 */
      st.boot(); Object.assign(view, { x: 0, z: 0, heading: 0, yaw: 0, pitch: 0.62 }); rise = 0; hop = null; jumpAt = -1; camK = 0; camLift = 0; camGround = 0; boardCam = 0; arcCam = 0; inside = null; wasNearArcade = false; walking = false; route = null;
      air = null; slip = null; drowning = null; onBoat = null; lookout = null; boardAt = -1; offer = null; if (ui) { ui.input.reset(); ui.setObservatoryMode(false); ui.setExit(null); ui.hideOffer(); } if (rd) rd.setSmoke([]);
    }
    function splash(x, z) { /* 수면 아래로 잠긴 뒤 광장 중앙으로 복귀. 기존 하트 -1 유지. */
      if (drowning) return;
      splashAt = nowS();
      const fall = drowning = { at: time, y: -.62 + MG.Home3DRenderer.seaHeight(x, z, splashAt) };
      air = null; onBoat = null; dockIsland = null; boardAt = -1;
      // Returning to the plaza must not depend on the next WebGL frame.
      setTimeout(() => {
        if (drowning !== fall) return;
        resetToStart();
        wake();
      }, 1400);
      if (MG.Economy && MG.Economy.getHearts() > 0) MG.Economy.addHearts(-1);
      refreshHud();
      const sp = []; for (let i = 0; i < 10; i++) { const a = i * 0.63; sp.push({ x: x + Math.cos(a) * 0.5, y: 0.2 + (i % 3) * 0.25, z: z + Math.sin(a) * 0.5, r: 0.25, a: 0.7 }); } rd.setSmoke(sp);
      setTimeout(() => { if (drowning === fall && rd) rd.setSmoke([]); }, 700);
      route = null; walking = false; if (ui) ui.input.reset();
    }
    function show(on) { if (ui) ui.show(on); MG.syncPlazaOrientation?.(); }
    function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; route = null; if (ui) ui.setEnabled(false); MG.syncPlazaOrientation?.(); }
    let dressTimer = 0, dressing = null, dressNow = null; /* V2322 C: 옷만 갈아입히기 */
    let pendingRestore = null; /* V2079 C 사용자: 게임 들어가면 '광장 다시 열기' 뜸 → 게임 중 끊긴 광장은 돌아올 때 조용히 다시 켬 */
    function wake() {
      if (!ui) return;
      if (pendingRestore && api.renderAllowed() && !document.hidden) { const restore = pendingRestore; pendingRestore = null; restore(); return; }
      ui.setEnabled(!document.hidden && !landscape.matches && ready && (st.state === 'INTRO' || st.inputEnabled()));
      last = 0;
      if (ready && !raf && api.renderAllowed() && !document.hidden && !landscape.matches) raf = requestAnimationFrame(frame);
    }
    function t(key) { return root.FGH.I18N.t(key); }
    function refreshHud() {
      if (!ui || !opts.hud) return;
      ui.setHud(opts.hud());
    }
    function enterDoor(site, committed = false) {
      if (doorEntry || !site.doorDepth || !st.inputEnabled() || air || riding || inside || jumping()) return false;
      const approach = committed ? [] : L.doorApproach(site,view), target = L.doorPoint(site), entry = L.entryPoint(site);
      if (!approach || !target) return false;
      doorEntry = {site,committed,points:approach.concat([target]),index:0,returnView:Object.assign({},view,entry,{heading:Math.atan2(-site.x,-site.z)})};
      route = null; walking = true;
      return true;
    }
    function walkThroughDoor(dt) {
      const entering = doorEntry;
      if (!entering) return false;
      const joy=ui.input.joy;
      if(joy.x || joy.y) {
        const mx=Math.cos(view.yaw)*joy.x+Math.sin(view.yaw)*joy.y,mz=-Math.sin(view.yaw)*joy.x+Math.cos(view.yaw)*joy.y;
        const site=entering.site,d=Math.hypot(site.x,site.z),forward=(mx*site.x+mz*site.z)/(d*Math.hypot(mx,mz));
        if(!entering.committed || forward<.65) { doorEntry=null;walking=false;return false; }
      }
      let distance = SPEED * dt;
      while (entering.index < entering.points.length) {
        const target=entering.points[entering.index],dx=target.x-view.x,dz=target.z-view.z,d=Math.hypot(dx,dz);
        if (d > .001) view.heading=Math.atan2(dx,dz);
        if (d > distance) { view.x+=dx/d*distance; view.z+=dz/d*distance; break; }
        view.x=target.x;view.z=target.z;distance-=d;entering.index++;
      }
      walking = true;
      if(!entering.committed && L.crossedDoor(entering.site,view.x,view.z)) entering.committed=true;
      if (entering.index < entering.points.length) return false;
      doorEntry = null; walking = false;
      if (!api.open(entering.site.action,entering.returnView)) { Object.assign(view,entering.returnView); wake(); }
      return true;
    }
    function move(dt) {
      if (air || !L.summitAt(view.x, view.z)) L.setRoof(false);
      if (L.inCave(view.x, view.z) && !air && !slip) { const cave = L.SITES.find((s) => s.id === 'neonSnake'), turn = cave.faceYaw - view.yaw; view.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 3); } /* V2341 C 사용자: 동굴 안쪽까지 걸어 들어감 — 카메라가 바위 속에 안 들어가게 늘 입구 쪽에서 비춤 */
      let v = { x: 0, z: 0 };
      const j = ui.input.joy;
      if (j.x || j.y) { route = null; v = { x: Math.cos(view.yaw) * j.x + Math.sin(view.yaw) * j.y, z: -Math.sin(view.yaw) * j.x + Math.cos(view.yaw) * j.y }; }
      else if (route) {
        const goal = route.via.length ? route.via[0] : route, dx = goal.x - view.x, dz = goal.z - view.z, d = Math.hypot(dx, dz);
        if (d < 0.12) { if (route.via.length) route.via.shift(); else route = null; } // 건물 터치 경로는 진입 박스에 닿는 순간 들어감
        else v = { x: dx / d, z: dz / d };
      }
      if (dt <= 0) return; // 흐른 시간 0인 프레임은 걷기 판단을 바꾸지 않음
      const len = Math.hypot(v.x, v.z), s = SPEED * dt / Math.max(1, len);
      if (slip) { /* V1706 C 사용자: 섬 소품(화산·나무·이글루) 위에 떨어지면 비탈 따라 쭉 미끄러져 내려옴 */
        const surface = (x, z) => Math.max(L.islandTop(x, z), L.groundHeight(x, z));
        const island = L.islandAt(view.x, view.z);
        if (island && surface(view.x, view.z) > .05) {
          const sample = .3;
          let gx = surface(view.x - sample, view.z) - surface(view.x + sample, view.z);
          let gz = surface(view.x, view.z - sample) - surface(view.x, view.z + sample);
          let slope = Math.hypot(gx, gz);
          if (slope < .02) {
            gx = view.x - island.cx; gz = view.z - island.cz;
            slope = Math.hypot(gx, gz);
          }
          if (slope < .02) {
            gx = Math.sin(view.heading); gz = Math.cos(view.heading);
            slope = 1;
          }
          slip.v = Math.min(9, slip.v + dt * 10);
          view.x += gx / slope * slip.v * dt;
          view.z += gz / slope * slip.v * dt;
          view.heading = Math.atan2(gx, gz);
        }
        const nextHeight = surface(view.x, view.z);
        if (L.allowed(view.x, view.z) && !L.inCave(view.x, view.z)) {
          slip = null;
        } else if (nextHeight <= .05) {
          // Movement may cross the last supported point in a single frame.
          air = { y: slip.y, vy: 0, flapAt: -9, jumpAt: -9 };
          slip = null;
        } else {
          slip.y = nextHeight;
        }
        walking = false;
        return;
      }
      if (air && air.cloud) { /* V2316 C 사용자: 구름 위에 안착 — 구름과 함께 흘러가고, 조금 걸을 수 있고, 가장자리를 벗어나면 떨어짐 */
        const c = MG.Home3DRenderer.cloudPos(air.cloud.i, nowS()); view.x += c[0] - air.cloud.x; view.z += c[2] - air.cloud.z; air.cloud.x = c[0]; air.cloud.z = c[2];
        view.x += v.x * s * .7; view.z += v.z * s * .7; walking = !!(v.x || v.z); if (walking) view.heading = Math.atan2(v.x, v.z);
        const top = MG.Home3DRenderer.cloudTop(view.x, view.z, nowS());
        if (!top || Math.abs(c[0] - air.cloud.x) > 20) { air = { y: air.y, vy: 0, flapAt: -9 }; walking = false; return; }
        air.y += (top.y - air.y) * Math.min(1, dt * 10); return;
      }
      if (air && air.animal) { /* V2330 C 사용자: 바다 동물 위에 서기 — 발만 잠기고, 헤엄치는 대로 실려 가며, 등 위를 걸을 수 있고, 등 밖으로 나가면 바다로 */
        const PF = MG.PlazaFlags, n = nowS(), m = air.animal, p = PF.spot(m.k, m.x, m.y, n), turn = Math.atan2(Math.sin(p.heading - m.heading), Math.cos(p.heading - m.heading));
        view.heading += turn; view.yaw += turn; m.heading = p.heading; /* 동물이 도는 만큼 몸과 화면도 같이 돌아 타고 가는 느낌 */
        view.x = p.x; view.z = p.z; walking = !!(v.x || v.z);
        if (walking) {
          view.x += v.x * s * .8; view.z += v.z * s * .8; view.heading = Math.atan2(v.x, v.z);
          const u = PF.under(view.x, view.z, n, m.k);
          if (!u) { air = { y: air.y + .25, vy: 1.6, flapAt: -9 }; walking = false; return; }
          m.x = u.x; m.y = u.y;
        }
        const sink = .08 + .04 * Math.sin(n * 1.5) + .2 * Math.exp(-(time - animalAt) * 3.2) * Math.cos((time - animalAt) * 8); /* 숨 쉬듯 오르내림 + 내려앉을 때 한 번 출렁 */
        air.y = -.62 + MG.Home3DRenderer.seaShown(view.x, view.z, n) - sink;
        return;
      }
      if (air) { /* 공중: 막힘 없이 이동(섬 둘레 30 안), 떨어지다 땅·갑판·바다에 닿음 */
        const nx = view.x + v.x * s + (air.vx || 0) * dt, nz = view.z + v.z * s + (air.vz || 0) * dt; /* vx·vz = 팡팡에서 튕겨 나갈 때(V1661 C) */ /* V1635 C 사용자: 지구 끝까지 — 거리 제한 없음 */
        if (v.x || v.z) view.heading = Math.atan2(v.x, v.z); walking = false;
        { /* V1875 C 사용자: 하늘에서도 건물·기구 통과 금지 — 꼭대기보다 낮으면 옆으로 못 들어감(벽을 따라 미끄러짐) */ const lo = (x, z) => { const so = L.solidAt(x, z); if (so && air.y < so.top) return false; const it = Math.max(L.islandTop(x, z), L.islandAt(x, z) ? L.groundHeight(x, z) : -9); return !(it > 0.05 && air.y < it - 0.05); }; /* V1876 C 사용자: 섬 산기슭도 옆에서 뚫고 못 들어감 */
          if (lo(nx, nz)) { view.x = nx; view.z = nz; } else { if (lo(nx, view.z)) view.x = nx; else if (air.vx) air.vx = 0; if (lo(view.x, nz)) view.z = nz; else if (air.vz) air.vz = 0; } }
        { const np = rd && rd.npcPos && rd.npcPos(); /* V2152 C 사용자: 날아 내려올 때도 목도리 두더지 통과 금지 — 머리(키 2.7)보다 낮으면 몸 둘레 밖으로 밀어냄 */
          if (np && air.y < L.groundHeight(np.x, np.z) + 2.7) { const dx = view.x - np.x, dz = view.z - np.z, d = Math.hypot(dx, dz);
            if (d < np.r) { const k = np.r / (d || 1); view.x = np.x + (d ? dx : 1) * k; view.z = np.z + (d ? dz : 0) * k; if (air.vx) air.vx = 0; if (air.vz) air.vz = 0; } } }
        const wasY = air.y;
        /* V2316 C 사용자 "하늘로 올라갈 때 뚝뚝 끊김": 누를 때마다 속도가 한순간에 튀던 것 → 0.28초 동안 부드럽게 힘이 실리고, 파닥인 직후에는 천천히 내려옴 */
        if (air.push > 0) { air.push -= dt; if (air.vy < FLAP_V) air.vy += (FLAP_V - air.vy) * Math.min(1, dt * 9); }
        else air.vy -= G * (time - air.flapAt < .8 ? .4 : 1) * dt;
        air.y += air.vy * dt;
        if (air.vy < 0) { const top = MG.Home3DRenderer.cloudTop(view.x, view.z, nowS()); /* 위에서 내려올 때만 앉음(아래에서는 뚫고 지나감) */
          if (top && wasY >= top.y - .15 && air.y <= top.y) { air = { y: top.y, vy: 0, flapAt: -9, cloud: { i: top.i, x: top.x, z: top.z } }; cloudAt = time; cloudLook = MG.PlazaFlags.nearest(view.x, view.z); return; } }
        { const so = L.solidAt(view.x, view.z); /* 꼭대기에 내려앉으면 지붕에 걸쳐 바깥쪽으로 미끄러져 내려감 */
          if (so && air.vy < 0 && air.y < so.top) { air.y = so.top; air.vy = 0; let gx = view.x - so.x, gz = view.z - so.z, gl = Math.hypot(gx, gz); if (gl < .01) { gx = -so.x; gz = -so.z; gl = Math.hypot(gx, gz) || 1; } view.x += gx / gl * 4 * dt; view.z += gz / gl * 4 * dt; } }
        if (air.vy < 0) {
          const dk = overDeck(view.x, view.z), deckY = dk ? deckWorld(dk.u, dk.w)[1] : -9;
          if (dk && air.y <= deckY && air.y > deckY - 0.6) { air = null; onBoat = { u: 0, w: 0 }; boardAt = time; return; } /* 갑판에 착지 → 가운데에 섬(V1661 C) */
          { const top = Math.max(L.islandTop(view.x, view.z), L.islandAt(view.x, view.z) ? L.groundHeight(view.x, view.z) : -9); /* V1706 C 사용자: 섬은 통과 안 됨 — 위 표면에 닿으면 착지, 걸을 수 없는 곳이면 미끄러짐 */
            if (top > 0.05 && air.y <= top) { if (air.y > 6 && L.summitAt(view.x, view.z)) { air = null; L.setRoof(true); return; } const roof = L.inCave(view.x, view.z) && air.y > L.groundHeight(view.x, view.z) + 2.5; air = null; if (roof || !L.allowed(view.x, view.z)) slip = { y: top, v: 1.5 }; return; } }
          const rr = Math.hypot(view.x, view.z), land = L.allowed(view.x, view.z) || rr <= L.FENCE_OUT;
          if (land && air.y <= L.groundHeight(view.x,view.z)) { air = null; if (!L.allowed(view.x, view.z)) { if (rr > L.WALK_R) { const k = (L.WALK_R - 0.1) / rr; view.x *= k; view.z *= k; } if (!L.allowed(view.x, view.z)) { const p = L.slide({ x: 0, z: 0 }, view.x, view.z); view.x = p.x; view.z = p.z; } } return; } /* 땅에 착지(울타리 위면 섬 안쪽으로) */
          if (!land && air.y <= -.62+MG.Home3DRenderer.seaHeight(view.x,view.z,nowS())) {
            const u = MG.PlazaFlags.under(view.x, view.z, nowS());
            if (u) { u.heading = MG.PlazaFlags.spot(u.k, u.x, u.y, nowS()).heading; air = { y: air.y, vy: 0, flapAt: -9, animal: u }; animalAt = time; return; }
            splash(view.x, view.z); return; } /* 실제 수면에 닿은 뒤 잠김(바다 동물 등이면 위에 섬) */
        }
        return;
      }
      if (onBoat) { walking = false; boatSteer = len > 0.05 ? { x: v.x / len * Math.min(1, len), z: v.z / len * Math.min(1, len) } : null; return; } /* V1661 C 사용자: 배에 타면 두더지는 가만히(갑판 가운데, 걷기 없음, 바다에 안 떨어짐) */ /* V1704 C: 방향키 = 배 조종 */
      if (onBoat) { /* (옛) 갑판 위 걷기 */
        const B = L.BOAT, a = deckWorld(onBoat.u, onBoat.w), d = toDeck(a[0] + v.x * s, a[2] + v.z * s);
        let nu = d.u, nw = d.w; if (!inDeck(nu, nw)) { const k = 1 / Math.sqrt((nu / B.U) ** 2 + (nw / B.W) ** 2); nu *= k; nw *= k; } walking = Math.hypot(nu - onBoat.u, nw - onBoat.w) > 0.0001;
        if (walking) view.heading = Math.atan2(v.x, v.z); onBoat.u = nu; onBoat.w = nw; return;
      }
      const next = L.slide(view, v.x * s, v.z * s);
      { const np = rd && rd.npcPos && rd.npcPos(); /* V2062 C 사용자: 목도리 두더지 통과 금지 — 몸이 닿으면 둘레를 따라 미끄러짐 */
        if (np) { const dx = next.x - np.x, dz = next.z - np.z, d = Math.hypot(dx, dz);
          if (d < np.r) { const k = np.r / (d || 1), px = np.x + (d ? dx : view.x - np.x) * k, pz = np.z + (d ? dz : view.z - np.z) * k;
            if (L.allowed(px, pz)) { next.x = px; next.z = pz; } else { next.x = view.x; next.z = view.z; } } } }
      walking = Math.hypot(next.x - view.x, next.z - view.z) > 0.0001;
      if (walking) {
        const hd = Math.atan2(next.x - view.x, next.z - view.z), diff = Math.atan2(Math.sin(hd - view.heading), Math.cos(hd - view.heading));
        view.heading += diff * Math.min(1, dt * 12);
      } else if (route) route = null; // 막혀서 못 가면 멈춤
      view.x = next.x; view.z = next.z;
    }
    // 시작 카메라: 구멍 안에서는 아래에서 올려다봄(큰 두더지팡 게임기 간판까지 보이게), 점프해 나오면 보통 각도로(사용자 지시 2026-11-06)
    const INTRO_PITCH = -0.1, CAM_T = 0.9; let camK = 0, camLift = 0, boardCam = 0, boardAim = 0; /* boardCam = 게시판 앞 카메라(V1653 C) */ /* camLift = 날기 높이 따라 카메라 올림(V1635 C) */
    let animalAt = -9, animalCam = 0; /* 바다 동물 등에 내려앉은 시각, 카메라 섞는 정도 */
    let cloudAt = -9, cloudLook = null, cloudCam = 0; /* 구름에 앉은 시각, 내려다볼 바다 동물, 카메라 섞는 정도 */
    function jumping() { return !!air || (jumpAt >= 0 && time - jumpAt < IN.jump.T); }
    function jump() {
      if (drowning) return;
      if (st.state === 'EXPLORE' && !riding && !inside) { /* 날기: 첫 누름 = 뛰어오름, 공중에서 누를 때마다 짧은 팔 파닥 → 위로 */
        if (air && (air.cloud || air.animal)) { air = { y: air.y, vy: JUMP_V, flapAt: -9, jumpAt: time }; return; } /* 구름·바다 동물에서 다시 뛰어오름 */
        if (air) { air.push = .28; air.flapAt = time; return; }
        const y0 = onBoat ? deckWorld(onBoat.u, onBoat.w)[1] : slip ? slip.y : L.groundHeight(view.x,view.z); onBoat = null; boardAt = -1; slip = null;
        air = { y: y0, vy: JUMP_V, flapAt: -9, jumpAt: time } /* 첫 점프 = 기존 Jump 동작(V1672 C) */; return;
      }
      if (jumping()) return;
      if (st.state === 'INTRO') {
        if (rise < RISE_T) return; // 등장 중엔 무시
        const j = ui.input.joy; // 스틱 방향이 있으면 그쪽으로, 없으면 바라보는 쪽으로
        const hd = j.x || j.y ? Math.atan2(Math.cos(view.yaw) * j.x + Math.sin(view.yaw) * j.y, -Math.sin(view.yaw) * j.x + Math.cos(view.yaw) * j.y) : view.heading;
        const to = IN.hopOut(hd);
        hop = { from: { x: view.x, z: view.z }, to };
        view.heading = Math.atan2(to.x - view.x, to.z - view.z);
      }
      jumpAt = time;
    }
    // 두더지 높이·동작
    function pose() {
      if(slip) return {clip:'Jump',t:.3,loop:false,y:slip.y}; /* V1706 C: 미끄러지는 중 */
      if(drowning) return {clip:'Jump',t:.3,loop:false,y:drowning.y-2.8*Math.min(1,Math.max(0,(time-drowning.at)/1.15))};
      if (st.state === 'INTRO' && rise < RISE_T) { // 구멍 아래(-1.4)에서 뛰어올라 구멍 안(HOLE_Y)에 안착
        const k = rise / RISE_T;
        return { clip: 'Jump', t: k * IN.jump.T, loop: false, y: -1.4 + (HOLE_Y + 1.4) * k + 1.1 * Math.sin(Math.PI * k) };
      }
      if (inside) {
        if (inside.phase === 'in') return { clip: 'Idle', t: time, loop: true, y: COIN.y, s: 0 };
        if (inside.phase === 'out') { // 동전 구멍에서 아주 작게 나와, 앞으로 나오는 동안 천천히 원래 크기로(사용자: 너무 크게 나옴)
          if (time < inside.at) return { clip: 'Idle', t: time, loop: true, y: COIN.y, s: 0 };
          /* 사선 한 줄: 몸 가운데가 동전 구멍(COIN) → 최종 자리(바닥, 몸 가운데 높이 0.95(두더지 키 약 1.9))로, 같은 비율로 커짐 */
          const k = Math.min(1, (time - inside.at) / (SUCK_T * 1.4)), e = k * k * (3 - 2 * k), sc = 0.15 + 0.85 * e, cy = COIN.y + (0.95 - COIN.y) * e;
          return { clip: 'Idle', t: time, loop: true, y: cy - 0.95 * sc, s: sc };
        }
        const k = Math.min(1, (time - inside.at) / SUCK_T), e = Math.pow(k, 2.2), sc = Math.max(0, 1 - e); // 사용자: 두더지가 쏙 빨려 들어감(처음 천천히 → 끝에 빨리, 작아짐)
        return { clip: 'Idle', t: inside.at, loop: true, y: (COIN.y - 0.6 * sc) * e, s: k >= 1 ? 0 : sc }; // 서 있던 자세 그대로(사용자)
      }
      if (lookout) {
        return { clip: 'Idle', t: time, loop: true, y: observatoryRoof ? roofFloor.y : lookout.y,
          s: observatoryRoof ? lookout.scale : lookout.opacity > 0 ? lookout.scale : 0, fade: observatoryRoof ? .94 * (1 - smooth((view.pitch + .35) / .65)) : 1 - lookout.opacity };
      }
      if (air && air.cloud) return { clip: walking ? 'WalkFwd' : 'Idle', t: time, loop: true, y: air.y - .16 * Math.exp(-(time - cloudAt) * 4) * Math.cos((time - cloudAt) * 9) }; /* 폭신하게 출렁 */
      if (air && air.animal) return { clip: walking ? 'WalkFwd' : 'Idle', t: time, loop: true, y: air.y };
      if (air) return time - air.flapAt < 1.2 ? { clip: 'Flap', t: time - air.flapAt, loop: true, y: air.y } : air.jumpAt != null ? { clip: 'Jump', t: Math.min(time - air.jumpAt, 0.6), loop: false, y: air.y } : { clip: 'Jump', t: 0.3, loop: false, y: air.y }; /* V1672 C 사용자: 첫 점프 = 기존, 공중 연타 = Flap */ /* V1671 C 사용자: 날기 = 팔을 옆으로 벌려 파닥(Flap) */
      if (onBoat) return { clip: 'Idle', t: time, loop: true, y: deckWorld(onBoat.u, onBoat.w)[1] }; /* 갑판(가만히) */
      if (riding) return { clip: 'Idle', t: time, loop: true, y: seatY }; /* V1661 C 사용자: 팡팡에서도 가만히(원심력·튀기로 떨어지는 놀이) */
      if (jumping()) {
        const jt = time - jumpAt, base = hop ? HOLE_Y * (1 - jt / IN.jump.T) : L.groundHeight(view.x,view.z);
        return { clip: 'Jump', t: jt, loop: false, y: base + IN.jump.height(jt) };
      }
      return { clip: walking ? 'WalkFwd' : 'Idle', t: time, loop: true, y: st.state === 'INTRO' ? HOLE_Y : L.groundHeight(view.x,view.z) };
    }
    function frame(stamp) {
      raf = 0;
      if (!ready || !api.renderAllowed() || document.hidden || landscape.matches) return;
      const dt = Math.min(0.04, last ? (stamp - last) / 1000 : 0); last = stamp; time += dt;
      if (st.state === 'INTRO') {
        // 첫 로딩 화면(GET NOW → 검은 화면)이 걷히고 가운데부터 열릴 때 등장 시작
        // 첫 로딩 화면(#splash)·검은 원 덮개(power-on-overlay, 열리기 전)가 있을 때만 대기. 준비 후 6초 지나면 무조건 시작(안전장치)
        const sp = document.getElementById('splash'), ov = document.getElementById('power-on-overlay');
        const covered = rise <= 0 && (time - readyAt < 6 || (sp && !sp.hidden)) && ((sp && !sp.hidden) || (ov && !ov.hidden && !ov.classList.contains('is-expand'))); /* V2103 C 사용자: 하늘에서 내려온 첫 화면(is-live)이 떠 있는 동안엔 6초 안전장치 없이 GET NOW 누를 때까지 땅속 */
        rise = covered ? 0 : rise + dt; walking = false;
        if (hop) { // 구멍 밖으로 뛰어나오는 중
          const k = Math.min(1, (time - jumpAt) / IN.jump.T);
          view.x = hop.from.x + (hop.to.x - hop.from.x) * k; view.z = hop.from.z + (hop.to.z - hop.from.z) * k;
          if (k >= 1) { hop = null; st.introDone(); wake(); }
        }
      } else if (drowning) { walking=false; }
      else if (doorEntry) { if (walkThroughDoor(dt)) return; }
      else if (lookout) moveAtWindow();
      else if (riding) { const se = rd.seat(riding); if (se) { view.x = se.x; view.z = se.z; view.heading = se.heading; seatY = se.y; } walking = false; }
      else if (inside) {
        walking = false;
        if (inside.phase === 'out') { // 동전 구멍 → 게임기 앞(처음 빨리 → 끝에 천천히)
          const k = Math.max(0, Math.min(1, (time - inside.at) / (SUCK_T * 1.4))), e = k * k * (3 - 2 * k), FX = 0, FZ = -9 + 3.2 + 0.95; /* 위 몸 높이와 같은 e = 사선 한 줄 */
          view.x = COIN.x + (FX - COIN.x) * e; view.z = COIN.z + (FZ - COIN.z) * e;
          if (k >= 1) inside = null;
        }
        if (inside && inside.phase === 'suck') {
          const k = Math.min(1, (time - inside.at) / SUCK_T), f = inside.from, puffs = [], e0 = Math.pow(k, 2.2);
          view.x = f.x + (COIN.x - f.x) * e0; view.z = f.z + (COIN.z - f.z) * e0; view.heading = f.heading; // 그 각도 그대로 스윽(사용자)
          for (let i = 0; i < 8; i++) { // 옅은 연기 꼬리: 두더지 뒤를 따라 동전 구멍으로
            const u = Math.max(0, Math.min(1, e0 - i * 0.06)); if (u <= 0.02 || u >= 1) continue;
            const e = u * u * (3 - 2 * u), sw = Math.sin(i * 2.3) * 0.25 * (1 - e);
            puffs.push({ x: f.x + (COIN.x - f.x) * e + sw, y: 0.9 + Math.sin(i * 1.7) * 0.25 * (1 - e) + (COIN.y - 0.9) * e, z: f.z + (COIN.z - f.z) * e, r: 0.22 * (1 - e) + 0.04, a: 0.35 * Math.sin(Math.PI * u) });
          }
          rd.setSmoke(puffs);
          if (k >= 1) { inside.phase = 'in'; popAt = time; seqAt = time; rd.setSmoke([]); view.x = COIN.x; view.z = COIN.z; } // 다 들어감 → 라운드 구멍에서 튀어나옴 + 차례 빛
        }
      }
      else if (st.inputEnabled()) move(dt);
      { /* V1657 C 사용자: 노 젓기 — 섬 둘레 시계 방향, 손 떼면 서서히 멈춤, 속도 따라 배 뒤·옆 물결 */
        const B = L.BOAT;
        boatV *= Math.exp(-dt * 0.55); if (boatV < 0.02) boatV = 0; B.kick *= Math.exp(-dt * 2.5);
        /* V1704 C: 방향키 = 배가 그쪽으로 천천히 돌며 나아감(밀기만 해도 1.4), 노 = 더 빠르게. 앞 방향 = (-cos yaw, sin yaw)(예전 둘레 진행 방향과 같음) */
        if (boatSteer && onBoat && !air) {
          const want = Math.atan2(boatSteer.z, -boatSteer.x), d = Math.atan2(Math.sin(want - B.yaw), Math.cos(want - B.yaw));
          B.yaw += d * Math.min(1, dt * 1.6); boatV = Math.max(boatV, 1.4 * Math.hypot(boatSteer.x, boatSteer.z));
        }
        boatSteer = null;
        let nx = B.x - Math.cos(B.yaw) * boatV * dt, nz = B.z + Math.sin(B.yaw) * boatV * dt;
        for (const o of SEA_BLOCKS) { const ox = nx - o.x, oz = nz - o.z, od = Math.hypot(ox, oz); if (od < o.r) { const k = o.r / (od || 1); nx = o.x + ox * k; nz = o.z + oz * k; boatV *= 0.3; } }
        { const rr = Math.hypot(nx, nz); if (rr > SEA_LIMIT) { nx *= SEA_LIMIT / rr; nz *= SEA_LIMIT / rr; boatV *= 0.3; } }
        B.x = nx; B.z = nz;
        { /* V1705 C: 섬 해안에 닿으면 '내리기' */
          const dock = onBoat && !air ? SEA_BLOCKS.slice(1).find((o) => Math.hypot(B.x - o.x, B.z - o.z) < o.r + 0.8) || null : null;
          if (dock !== dockIsland) { dockIsland = dock; if (ui) ui.setExit(dock ? (root.FGH.I18N.lang === 'ko' ? '내리기' : 'Get off') : null, true); }
        }
        if (boatV > 0.3 && time - wakeAt > 0.42 - Math.min(0.3, boatV * 0.06)) { wakeAt = time; const bm = boatM(); for (const [u, w, big] of [[2.65, 0, 1], [1.3, 1.45, 0], [1.3, -1.45, 0]]) { /* V1669 C 사용자: 뒤에서 보면 물보라가 너무 떨어짐 → 배 꼬리(2.45) 바로 뒤, 옆도 붙임 */ /* V1663 C 사용자: 뒤 = 예전처럼 크게(배 밖으로 더 뒤), 좌우 = 가운데보다 조금 뒤 */ /* V1663 C 사용자: 물결은 배 밖 옆·뒤만(선체 반폭 1.19·반길이 2.45 바깥, 뒤 = 배 기준 +x) */ const p = root.StudioRig.point(bm, [u / B.S, 0, w / B.S]); wakeFx.push({ x: p[0], z: p[2], at: time, s: Math.min(1, boatV / 3), big }); } }
        wakeFx = wakeFx.filter((q) => time - q.at < 1.8);
        if (rd && (wakeFx.length || boatV)) rd.setSmoke(wakeFx.map((q) => { const k = (time - q.at) / 1.8; return { x: q.x, y: -0.55, z: q.z, r: q.big ? 0.25 + k * 0.9 * (0.6 + q.s) : 0.15 + k * 0.35 * (0.6 + q.s), a: (q.big ? 0.55 : 0.5) * (1 - k) }; /* 물결 작게(사용자: 배 안에 안 보이게) */ }));
        if (ui) ui.setRowing(!!(onBoat && !air));
        {
          const D = L.DISCO;
          if (riding === 'disco' && discoT0 < 0) {
            discoT0 = time;
            discoPostRide = false;
            discoThrust = false;
            grip = 100;
            spinLeft = 12;
            bounceLeft = 3;
          } else if (riding !== 'disco' && !air) {
            discoT0 = -1;
          }
          const left = riding === 'disco' ? Math.max(0, DISCO_DURATION_SECONDS - (time - discoT0)) : 0;
          if (riding === 'disco' && left === 0) discoPostRide = true;
          discoSpin *= Math.exp(-dt * 0.5);
          D.yaw += (0.6 + discoSpin) * dt * (discoPostRide ? 0.5 : 1);
          D.glowSpin = riding === 'disco' ? Math.max(0, (discoSpin - 0.3) / 1.5) : 0;
          D.glowBounce = Math.max(0, (D.glowBounce || 0) - dt * 1.6);
          D.tiltDir = time * 1.1;
          D.tilt = (0.05 + 0.025 * Math.min(1, discoSpin / 3)) * (0.7 + 0.3 * Math.sin(time * 2.3));

          let bounceLanded = false;
          if (riding === 'disco' && discoPostRide) {
            if (discoThrust || D.lift > 0 || discoLiftV !== 0) {
              const flight = discoFlightStep(D.lift, discoLiftV, discoThrust, dt);
              D.lift = flight.height;
              discoLiftV = flight.velocity;
            }
          } else if (D.lift > 0 || discoLiftV > 0) {
            discoLiftV -= 9.5 * dt;
            D.lift = Math.max(0, D.lift + discoLiftV * dt);
            if (D.lift === 0) {
              discoLiftV = 0;
              bounceLanded = true;
            }
          }
          if (riding === 'disco') {
            const seat = rd.seat('disco');
            view.x = seat.x;
            view.z = seat.z;
            view.heading = seat.heading;
            seatY = seat.y + 0.02;
            if (!discoPostRide) {
              grip -= Math.max(0, discoSpin - 2) ** 2 * 3 * dt;
              if (discoSpin < 1) grip = Math.min(100, grip + 15 * dt);
              if (bounceLanded) grip -= discoSpin * 5;
            }
          }
          if (ui && ui.setTimer) {
            ui.setTimer(riding === 'disco' && left > 0 ? [Math.ceil(left), Math.max(0, Math.round(grip)), spinLeft, bounceLeft] : null);
          }
          if (riding === 'disco' && !discoPostRide && grip <= 0) {
            if (left > 0 && MG.Economy && Math.random() < DISCO_HEART_CHANCE) {
              MG.Economy.addHearts(1);
              refreshHud();
              if (ui.toast) ui.toast(root.FGH.I18N.lang === 'ko' ? '하트 +1!' : 'Heart +1!');
            }
            const seat = rd.seat('disco');
            const ox = seat.x - D.x, oz = seat.z - D.z, distance = Math.hypot(ox, oz) || 1;
            const speed = 3.2 + discoSpin * 0.6;
            discoThrust = false;
            discoPostRide = true;
            riding = null;
            view.x = seat.x;
            view.z = seat.z;
            air = { y: seat.y, vy: 3.5, vx: ox / distance * speed, vz: oz / distance * speed, flapAt: -9 };
            discoSpin *= 0.4;
            ui.input.reset();
          }
          if (ui && ui.setDiscoRide) {
            const ridingDisco = riding === 'disco';
            const finished = ridingDisco && discoPostRide;
            ui.setDiscoRide(ridingDisco, finished && (D.lift > 0 || discoLiftV > 0 || discoThrust), finished);
          }
        }
      }
      if (onBoat && !air) { const a = deckWorld(onBoat.u, onBoat.w), f = deckWorld(onBoat.u - 1, onBoat.w); /* V1663 C 사용자: 배 타면 늘 정면(가는 쪽 = 배 기준 -x) */ view.x = a[0]; view.z = a[2]; view.heading = Math.atan2(f[0] - a[0], f[2] - a[2]); } /* 배와 같이 돌며 뱃머리를 봄 */
      if (onBoat && !air && boardAt >= 0 && !offer && time - boardAt >= BOAT_STAY) { /* 배 5분 → 1시간 1번, 1분 안에 광고 보면 하트 2 → 처음 시작 구멍 */
        let last = 0; try { last = +localStorage.getItem(REWARD_KEY) || 0; } catch (e) { last = 0; }
        if (Date.now() - last >= REWARD_GAP) {
          const ko = root.FGH.I18N.lang === 'ko'; offer = { at: time };
          ui.showOffer(ko ? '배에서 5분을 버텼어요! 1분 안에 광고를 보면 하트 2개를 드려요.' : 'You stayed 5 minutes! Watch an ad within 1 minute for 2 hearts.', ko ? '광고 보기' : 'Watch ad', ko ? '안 받기' : 'No thanks', (yes) => {
            if (!yes || !MG.Ads || !MG.Ads.rewarded) { offer = null; boardAt = -1; return; }
            MG.Ads.rewarded().then((ok) => { offer = null; boardAt = -1; if (!ok) return; MG.Economy.addHearts(2); try { localStorage.setItem(REWARD_KEY, String(Date.now())); } catch (e) { /* 저장 불가 */ } refreshHud(); resetToStart(); wake(); });
          });
        } else boardAt = -1;
      }
      if (offer && time - offer.at > OFFER_T) { ui.hideOffer(); offer = null; boardAt = -1; } /* 1분 지나면 사라짐 = 보상 없음 */
      if (!api.renderAllowed()) return; // move 안에서 기능 화면이 열렸으면 멈춤
      camK = st.state === 'INTRO' && !hop ? 0 : Math.min(1, camK + dt / CAM_T);
      const ck = camK * camK * (3 - 2 * camK);
      const aim = st.state === 'EXPLORE' && inside && inside.phase === 'in' ? 1 : 0; // 연기가 다 들어간 뒤 게임기로(사용자)
      arcCam += (aim - arcCam) * Math.min(1, dt / 0.6 * 3);
      let cv = camK >= 1 ? view : Object.assign({}, view, { pitch: INTRO_PITCH + (view.pitch - INTRO_PITCH) * ck });
      cv = { ...cv, fieldOfView: CLOSE_FOV + (plazaFov - CLOSE_FOV) * ck };
      const arcadeCamera = inside || arcCam > 0.001;
      if (arcadeCamera) cv = plazaExploreCamera(cv, MG.Home3DRenderer.plazaNightAt(Date.now()));
      if (inside && inside.phase === 'out') cv = Object.assign({}, cv, { cx: 0, yaw: 0 }); /* 나오는 동안 게임기 좌우로 안 움직임(가운데 고정) */
      if (arcCam > 0.001) { const a = arcCam * arcCam * (3 - 2 * arcCam), dy = Math.atan2(Math.sin(0 - cv.yaw), Math.cos(0 - cv.yaw));
        const arc = Math.sin(Math.PI * a) * Math.min(1, Math.abs(dy) / 0.8); // 옮겨 가는 도중엔 높이 올라 게임기 위로 넘어감(사용자: 화면이 가려지며 지나감 — 카메라가 게임기 몸통을 뚫고 지나가던 것)
        const fx0 = cv.cx ?? cv.x; cv = Object.assign({}, cv, { cx: fx0 + (0 - fx0) * a, cz: cv.z + (-8.4 - cv.z) * a, yaw: cv.yaw + dy * a, pitch: Math.min(1.35, cv.pitch + (0.8 - cv.pitch) * a + 0.55 * arc), dist: 7.5 - 0.3 * a + 3 * arc, fy: 1.35 + 0.9 * a + 1.5 * arc, fieldOfView: cv.fieldOfView + (CLOSE_FOV - cv.fieldOfView) * a }); } // 게임기 더 아래로, 위 간판까지 보이게(사용자)
      { /* V1653 C 사용자: 게시판 앞(정면 4.5 안)에 가면 카메라가 칸 3개 정면으로 붙음 */
        const bs = L.SITES.find((x) => x.id === 'board'), fx = Math.sin(bs.faceYaw), fz = Math.cos(bs.faceYaw), rx = view.x - bs.x, rz = view.z - bs.z;
        const aimB = st.state === 'EXPLORE' && !inside && !air && !onBoat && Math.hypot(rx, rz) < 3.2 && rx * fx + rz * fz > 0.5 ? 1 : 0; /* 사용자: 좀 더 다가갔을 때 커지게(4.5 → 3.2) */
        boardAim = aimB; boardCam += (aimB - boardCam) * Math.min(1, dt * 3);
        if (boardCam > 0.001) { const a = boardCam * boardCam * (3 - 2 * boardCam), dyw = Math.atan2(Math.sin(bs.faceYaw - cv.yaw), Math.cos(bs.faceYaw - cv.yaw)), d0 = cv.dist || 7.5, f0 = cv.fy || 1.35, x0 = cv.cx ?? cv.x, z0 = cv.cz ?? cv.z;
          cv = Object.assign({}, cv, { cx: x0 + (bs.x - x0) * a, cz: z0 + (bs.z - z0) * a, yaw: cv.yaw + dyw * a, pitch: cv.pitch + (0.1 - cv.pitch) * a, dist: d0 + (7.0 - d0) * a, fy: f0 + (L.BOARD.Y * L.BOARD.S - f0) * a, fieldOfView: cv.fieldOfView + (CLOSE_FOV - cv.fieldOfView) * a }); } }
      const airHeight = air ? air.y : 0;
      camLift += (airHeight - camLift) * Math.min(1, dt * 4);
      ui.setHeight(riding === 'disco' && discoPostRide ? L.DISCO.lift : airHeight);
      { /* V1708 C 사용자: 화산 꼭대기·섬 언덕에 서 있으면 카메라도 그 높이(두더지를 비춤) */
        const gy = air || onBoat ? 0 : slip ? slip.y : Math.max(0, L.groundHeight(view.x, view.z));
        camGround += (gy - camGround) * Math.min(1, dt * 5); if (camGround > 0.02) cv = Object.assign({}, cv, { fy: (cv.fy || 1.35) + camGround });
      }
      if (camLift > 0.05) cv = Object.assign({}, cv, { fy: (cv.fy || 1.35) + camLift, dist: (cv.dist || 7.5) + camLift * 0.9, pitch: Math.min(1.3, cv.pitch + camLift * 0.015), far: 80 + camLift * 4 });
      animalCam += ((air?.animal ? 1 : 0) - animalCam) * Math.min(1, dt * 2); MG.PlazaFlags.riding(!!air?.animal, view.x, view.z);
      if (animalCam > .002) { const a = animalCam * animalCam * (3 - 2 * animalCam); cv = Object.assign({}, cv, { dist: (cv.dist || 7.5) - 1.6 * a, pitch: cv.pitch - .1 * a, fy: (cv.fy || 1.35) - .45 * a, far: Math.max(cv.far || 80, 80 + 70 * a) }); } /* 물 높이에 맞춰 낮추고 조금 다가감 */
      cloudCam += ((air?.cloud ? 1 : 0) - cloudCam) * Math.min(1, dt * 2.6);
      if (cloudCam > .002 && cloudLook) { /* V2316 C 사용자: 구름에 앉으면 아래 바다 동물을 내려다보는 구도 — 가까운 동물 쪽으로 몸을 돌려 봄 */
        const dx = cloudLook.x - view.x, dz = cloudLook.z - view.z, far = Math.hypot(dx, dz) || 1, a = cloudCam * cloudCam * (3 - 2 * cloudCam), ahead = Math.min(28, far * .62), mix = (from, to) => from + (to - from) * a;
        if (air?.cloud && time - cloudAt < 1.6) { const turn = Math.atan2(-dx, -dz) - view.yaw; view.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 3.2); }
        cv = Object.assign({}, cv, { yaw: view.yaw, cx: mix(cv.cx ?? cv.x, view.x + dx / far * ahead), cz: mix(cv.cz ?? cv.z, view.z + dz / far * ahead), fy: mix(cv.fy || 1.35, camLift * .5), dist: mix(cv.dist || 7.5, 20 + far * .5), pitch: mix(cv.pitch, .98), far: 220, softCloud: { alpha: 1 - .78 * a } });
      }
      if (lookout?.factor >= .5 && !observatoryRoof) {
        cv = { ...cv, cx: windowView.x, cz: windowView.z, fy: windowView.y,
          yaw: observatory.faceYaw, pitch: .1, dist: 4.4, fieldOfView: CLOSE_FOV, observatoryWindow: true };
      }
      if (observatoryRoof) cv = { ...cv, cx: observatory.x, cz: observatory.z, fy: observatory.groundY + observatory.scale + 1.35, yaw: view.yaw, pitch: view.pitch, dist: 5.5, fieldOfView: CLOSE_FOV, observatoryRoof: true };
      if (riding === 'disco') {
        const D = L.DISCO;
        const seatPitch = 0.11 + D.tilt * 0.35 * Math.cos(D.tiltDir - view.heading);
        const lookDown = discoPostRide ? 1 - Math.exp(-D.lift / 4.5) : 0;
        const lean = discoPostRide ? 1 - Math.exp(-D.lift / 2.2) : 0;
        const eyeY = seatY + 1.47 - (discoPostRide ? 0 : D.lift * 0.25);
        cv = { ...cv, rideCamera: { eyeY, pitch: seatPitch + (1.35 - seatPitch) * lookDown, lean } };
      }
      if (drowning) {
        cv = { ...cv, fy: 0.85, pitch: Math.max(0.3, cv.pitch) };
      } else if (st.state === 'EXPLORE' && !lookout && !riding && !arcadeCamera) {
        const night = MG.Home3DRenderer.plazaNightAt(Date.now()) * (1 - Math.min(1, boardCam * 2));
        cv = plazaExploreCamera(cv, night);
        cv.fadeNearObstacles = !doorEntry && !inside;
      }
      if (arcadeState) {
        arcadeState.moleOn = inside?.phase === 'in';
        if (arcadeState.moleOn && arcadeState.mole) updateArcadeMolePose(arcadeState.mole, time - popAt);
      }
      rd.render(cv, Object.assign(pose(), { intro: st.state === 'INTRO', loading: st.state === 'INTRO' && !!document.getElementById('splash') })); // V1868 C 사용자: 첫 시작 화면만 모자 더 깊이
      if (rd.active()) {
        if (revealFrame) { revealFrame = false; ui.frameReady(); }
        if (onReturnFrame) finishReturnFrame();
      }
      if (ui && ui.setBoardHand) { /* 게시판 손: 카메라가 다 붙었을 때 가운데 칸 아래 */
        let hp = null; if (boardAim && boardCam > 0.3 && rd.vp()) { const c = document.querySelector('#home3d .h3-canvas'), B = L.BOARD, pm = boardPanels().find((p) => p.kind === 'daily' && !p.back), q = c && pm && projectPlaza(root.StudioRig.point(pm.world, [0, -B.PANEL_H * 0.62, 0]));
          if (q) { const r = c.getBoundingClientRect(); hp = { x: (q[0] + 1) / 2 * r.width, y: (1 - q[1]) / 2 * r.height }; } }
        ui.setBoardHand(hp); }
      if (time - badgeAt > 1) { badgeAt = time; badges = claimables(MG); refreshArcade(); if (ready) refreshBoard(); ui.setMailDot(badges.includes('mail')); } // 1초마다 확인(뱃지·게임기 진행)
      ui.setBadges(badges.map((a) => { const s = L.SITES.find((x) => x.action === a), q = s && projectPlaza([s.x, s.kind === 'building' ? 3.4 : 1.9, s.z]), z = rd.size(); return q && z && { action: a, x: (q[0] + 1) / 2 * z.cw, y: (1 - q[1]) / 2 * z.ch, on: Math.abs(q[0]) < 1.1 && Math.abs(q[1]) < 1.1 }; }).filter(Boolean));
      near = L.nearest(view.x, view.z);
      const nearArcade = !!(near && near.action === 'lightMode');
      const frontArc = nearArcade && Math.abs(view.x) < 1.4 && view.z > -9 + 2.2; // 게임기 정면(좌우 제외)
      if (frontArc && !wasFront && !inside && !air && !onBoat && st.inputEnabled() && !riding && opts.startGame) /* V1679 C: 날거나 배 위면 안 빨려 들어감(공중에 뜬 채 카메라가 하늘을 보던 것) */ { // 정면에서 닿을 때만 동전 구멍으로 빨려 들어감(사용자: 좌우에서는 안 됨)
        inside = { phase: 'suck', at: time, from: { x: view.x, z: view.z, heading: view.heading } }; route = null; ui.input.reset();
        ui.setExit(root.FGH.I18N.lang === 'ko' ? '나가기' : 'Exit');
      }
      wasNearArcade = nearArcade; wasFront = frontArc;
      if (arcadeState) {
        const st0 = time - seqAt, STEP = 0.2;
        arcadeState.flash = st0 >= 0 && st0 < STEP * 9 + 0.35 ? [1, 2, 3, 4, 5, 6, 7, 8, 0].filter((n, i) => st0 >= i * STEP && st0 < i * STEP + 0.35) : [];
        arcadeState.buttons.forEach((b, k) => { const pt = press && press.k === k ? time - press.at : -1; b.pressed = pt >= 0.14 && pt < 0.45 ? 1 : 0; });
        if (press && !press.done && time - press.at >= 0.26) { press.done = true; if (opts.setMode && opts.setMode(press.light)) { refreshArcade(true); seqAt = time; } }
        if (press && time - press.at > 0.65) press = null;
      }
      if (riding) near = null;
      if (near === observatory && route?.site === observatory) route = null;
      if (!doorEntry && near && route && route.site === near && st.inputEnabled()) { route = null; if (near.action === 'lightMode' && opts.startGame) return; if (near.doorDepth) enterDoor(near); else { openSite(near); return; } }
      if (!doorEntry && near && near.doorDepth && walking && st.inputEnabled() && !air && !jumping() && L.crossedDoor(near,view.x,view.z)) enterDoor(near,true);
      // 건물에 닿아 있으면 점프 버튼이 그 건물 터치 버튼으로(누르면 그 건물 화면). 스쳐 지나가도 자동 진입 없음
      nearRide = !riding && !near && st.inputEnabled() ? L.nearestRide(view.x, view.z) : null;
      const ko = root.FGH.I18N.lang === 'ko';
      ui.setJumpMode(lookout ? (!observatoryRoof && lookout.resting ? (ko ? '\ubcf4\uae30' : 'View') : null)
        : inside ? (inside.phase === 'in' ? (ko ? '시작' : 'Start') : null) : riding ? (ko ? '내리기' : 'Get off') : jumping() ? null : nearRide ? (ko ? '타기' : 'Ride') : near && st.inputEnabled() && near.action !== 'lightMode' ? (['rhythm','neonSnake','pangCannon'].includes(near.action) ? (ko ? '시작' : 'Start') /* V1621 C 사용자: 리듬팡도 시작 버튼 */ : MG.Home3DSigns.labelFor(near, root.FGH.I18N.lang, t)) : null,
        !!lookout?.resting && !canObserveAtNight());
      if (!raf) raf = requestAnimationFrame(frame); // 프레임 안에서 wake() 가 이미 예약했으면 두 번째 반복을 만들지 않음(겹치면 걷기 동작이 멈춤)
    }

    if (opts.host && typeof document !== 'undefined') {
      ui = MG.Home3DUI.create(opts.host, {
        onLook(d) {
          if (st.state === 'INTRO' || riding === 'disco' || (lookout && !observatoryRoof)) return;
          view.yaw += d.dyaw;
          const lowest = st.state === 'EXPLORE' && !riding && !inside && !air
            ? .09 + .34 * MG.Home3DRenderer.plazaNightAt(Date.now()) : .25;
          view.pitch = Math.max(observatoryRoof ? -1.05 : lowest, Math.min(observatoryRoof ? 1.25 : 0.95, view.pitch + d.dpitch));
        },
        onZoom(delta) {
          if (!st.inputEnabled() || inside || riding || lookout || drowning) return false;
          plazaFov = Math.max(CLOSE_FOV, Math.min(WIDE_FOV, plazaFov + delta));
          return true;
        },
        onTap(px, py, w, h) {
          if (doorEntry) { doorEntry=null;walking=false; }
          if (!st.inputEnabled() || !rd.vp() || riding || lookout) return;
          const lens = rd.lens?.();
          const inArc = inside && inside.phase === 'in';
          if (inside && !inArc) return; // 빨려 드는 중
          if (inArc && arcadeState && opts.setMode && !press) {
            let bk = -1, bd = 1e9;
            arcadeState.buttons.forEach((b, k) => { const q = projectPlaza([b.x, b.y, b.z]); if (!q) return; const d = Math.hypot((q[0] + 1) / 2 * w - px, (1 - q[1]) / 2 * h - py); if (d < bd) { bd = d; bk = k; } });
            if (bk >= 0 && bd < Math.max(26, w * 0.07)) { // 버튼 누르면 쑥 들어가고 모드 바뀜(안 열린 모드는 눌리기만 하고 그대로)
              const b = arcadeState.buttons[bk]; press = { k: bk, at: time, light: b.unlocked && !b.active ? b.light : null, done: !(b.unlocked && !b.active) };
              return; // 사용자: 두더지 팔이 구멍판까지 안 닿음 → 누르기 동작 없이 버튼만 쑥 들어감
            }
          }
          if (inArc && opts.selectRound) {
            const hp = MG.Home3DRenderer.rayPlane(root.StudioRig.inverse(rd.vp()), px / w * 2 - 1, 1 - py / h * 2, L.ARCADE_HOLES[0].y, lens), hole = hp && L.pickHole(hp.x, hp.z);
            if (hole) { if (hole.n ? opts.selectRound(hole.n) : opts.selectBoss && opts.selectBoss()) refreshArcade(true); return; } /* V2165 C 사용자: 가운데 보스 말 = 터치로 보스 선택 */ // 파이널(0)·안 열린 구멍 = 무시
            return; // 게임기 안: 바닥 걷기 없음
          }
          { /* V1650 C: 게시판 칸 누르면 그 화면(스코어·일일·퀘스트) */ const B = L.BOARD;
            for (const p of boardPanels()) { const c = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => projectPlaza(root.StudioRig.point(p.world, [a * B.PANEL_W / 2, b * B.PANEL_H / 2, 0])));
              if (c.some((q) => !q)) continue; const xs = c.map((q) => (q[0] + 1) / 2 * w), ys = c.map((q) => (1 - q[1]) / 2 * h);
              const facing = (xs[1] - xs[0]) > 0; /* 앞면이 카메라 쪽일 때만 */
              if (facing && px >= Math.min(...xs) && px <= Math.max(...xs) && py >= Math.min(...ys) && py <= Math.max(...ys)) { /* 손이 그 칸으로 가서 누른 뒤 열림 */
                const cx = xs.reduce((a, b) => a + b) / 4, cy = ys.reduce((a, b) => a + b) / 4; if (ui.pressBoardHand) ui.pressBoardHand({ x: cx, y: cy + (Math.max(...ys) - Math.min(...ys)) * 0.15 }, () => api.open(p.kind)); else api.open(p.kind); return; } } }
          const site = MG.Home3DRenderer.pickSite(rd.vp(), L.SITES, px, py, w, h, lens);
          if (site && site === near) { if (site.action !== 'lightMode' || !opts.startGame) openSite(site); return; } // 게임기 몸통 터치 = 아무 일 없음(라운드 지도 안 씀) // 닿아 있는 건물을 터치 = 진입
          if (site) { const e = L.entryPoint(site); route = { x: e.x, z: e.z, site, via: L.pathVia(view, e) }; return; }
          const p = MG.Home3DRenderer.rayFloor(root.StudioRig.inverse(rd.vp()), px / w * 2 - 1, 1 - py / h * 2, lens);
          if (p && L.allowed(p.x, p.z)) route = { x: p.x, z: p.z, site: null, via: L.pathVia(view, p) };
        },
        onSettings() { if (!ui.mailOpen()) api.open('settings'); },
        onInventory() { if (!ui.mailOpen()) api.open('inventory'); },
        onMail() { if (!doorEntry && (st.state === 'INTRO' || st.inputEnabled())) { ui.input.reset(); ui.showMail(); } }, /* 대기 화면에서도 기존 CSS 메일 팝업 열기 */
        onMailChanged() { refreshHud(); badges = claimables(MG); ui.setMailDot(badges.includes('mail')); },
        onClose() { if (st.state === 'FEATURE') opts.homeAction('home'); },
        onExit() { freeWindow(); if (lookout) descendFromWindow(); else if (dockIsland && onBoat) disembark(); else exitArcade(); },
        onObservatoryClimb() { freeWindow(); if (!lookout?.resting || descendingObservatory) return; observatoryRoof = !observatoryRoof; if (observatoryRoof) { view.x = observatory.x; view.z = observatory.z; view.heading = observatory.faceYaw; view.yaw = observatory.faceYaw; view.pitch = .3; } ui.setObservatoryClimb(observatoryRoof ? null : observatoryClimbLabel()); ui.setObservatoryRoof(observatoryRoof); ui.setWindowFade(0); },
        onSpin() { if (riding === 'disco' && !discoPostRide && spinLeft > 0) { spinLeft--; discoSpin = Math.min(6, discoSpin + 0.6); grip -= 2; } },
        onBounce() {
          if (riding !== 'disco') return;
          if (discoPostRide) {
            discoThrust = true;
            discoLiftV = Math.max(4.5, discoLiftV);
            L.DISCO.glowBounce = 1.4;
            return;
          }
          if (bounceLeft <= 0 || L.DISCO.lift > 0.01 || discoLiftV > 0) return;
          bounceLeft--;
          discoLiftV = 4.2;
          L.DISCO.glowBounce = 1.4;
          grip -= 6;
        },
        onBounceRelease() { discoThrust = false; },
        onRow() { if (onBoat && !air) { boatV = Math.min(4.2, boatV + 0.7); MG.Home3DLayout.BOAT.kick = (rowSide = -rowSide) * 0.08; } }, /* V1657 C: 노 한 번 = 속도 +0.7(최대 4.2), 좌우로 번갈아 기울기 */
        onJump() {
          if (doorEntry || descendingObservatory) return;
          if (lookout) {
            if (lookout.resting && !observatoryRoof && st.inputEnabled()) api.open('starObservatory');
            return;
          }
          if (riding === 'disco') {
            if (discoPostRide && (L.DISCO.lift > 0 || discoLiftV > 0 || discoThrust)) return;
            discoPostRide = true;
            discoThrust = false;
            discoT0 = -1;
          }
          if (riding) { const rdd = riding === 'disco' ? L.DISCO : L.RIDES.find((x) => x.id === riding), e = L.rideExit(rdd); riding = null; view.x = e.x; view.z = e.z; view.heading = Math.atan2(-e.x, -e.z); jumpAt = time; return; } // 앞으로 뛰어내림
          if (nearRide && st.inputEnabled() && !jumping()) { riding = nearRide.id; route = null; ui.input.reset(); return; } // 뛰어올라 탐
          if (inside) { if (inside.phase === 'in' && st.inputEnabled()) opts.startGame(); return; } // 게임기 안 = 시작 // 사용자: 라운드 지도 없이 바로 시작
          if (near && near.action !== 'lightMode' && st.inputEnabled() && !jumping()) { if(near.doorDepth) enterDoor(near); else openSite(near); return; } if (st.state === 'INTRO' || st.inputEnabled()) jump(); }
      });
      const ko = () => root.FGH.I18N.lang === 'ko';
      ui.setLoading(null); /* V1887 C 사용자: 광장 열릴 때 '3D 공간 준비 중' 글자 안 띄움 / V1889 C: 글자 담던 빈 상자도 숨김(실패 때는 다시 시도 버튼이 따로 나옴) */
      const jumpLabel = () => ui.setJumpLabel(ko() ? '점프' : 'Jump'); jumpLabel();
      refreshHud(); show(true);
      const signsNow = () => rd.buildSigns(root.FGH.I18N.lang, L.SITES, t);
      root.FGH.I18N.onChange(() => {
        jumpLabel();
        if (lookout?.resting && !observatoryRoof && !descendingObservatory) ui.setObservatoryClimb(observatoryClimbLabel());
        if (ready) { signsNow(); refreshArcade(true); if (!raf && api.renderAllowed()) wake(); }
      });
      document.addEventListener('visibilitychange', wake);
      landscape.addEventListener('change', wake);
      fetch('assets/home3d/islands/islands-walk-v2341.json').then((r) => r.json()).then((j) => L.setIslands(j.islands)).catch(() => {}); /* V1705 C: 동서남북 섬 걷기 자료 */
      const props = [ /* V1633 C: 디스코 팡팡(배치만) */
        { url: 'assets/home3d/cheomseongdae-v2155.glb', observatoryStone: true, world: root.StudioRig.transform({
          translation: [observatory.x, observatory.groundY, observatory.z],
          rotation: [0, Math.sin(observatory.faceYaw / 2), 0, Math.cos(observatory.faceYaw / 2)],
          scale: [observatory.scale, observatory.scale, observatory.scale]
        }) },
        { url: 'assets/home3d/observatory-telescope.glb', observatoryFixture: true, world: root.StudioRig.transform({
          translation: [windowScope.x, windowScope.y, windowScope.z],
          rotation: [0, Math.sin(observatory.scopeYaw / 2), 0, Math.cos(observatory.scopeYaw / 2)], scale: [.44, .44, .44]
        }) },
        /* V1776 C 사용자: 팡팡캐논 간판 삭제, 캐논 = 북쪽 바다를 보며 천천히 좌우 살핌(renderer cannonLook) */
        (()=>{const s=L.SITES.find(x=>x.id==='pangCannon');return {url:'assets/shop-models-v1509/cannon-v1-batched-v1509.glb',dyn:'cannonLook',look:{x:s.x,y:s.groundY,z:s.z,yaw:Math.PI},world:root.StudioRig.transform({translation:[s.x,s.groundY,s.z],rotation:[0,1,0,0]})};})(),
        (()=>{const s=L.SITES.find(x=>x.id==='neonSnake');return {url:'assets/home3d/neon-snake-cabinet.glb',lava:4,action:s.action,signNode:'Sign_neonSnake',world:root.StudioRig.transform({translation:[s.x,s.groundY,s.z],rotation:[0,Math.sin(s.faceYaw/2),0,Math.cos(s.faceYaw/2)]})};})(),
        { url: 'assets/home3d/islands/island_west_volcano.glb', lava: 3, world: root.StudioRig.transform({}) }, /* V1709 C 사용자: 서쪽 섬 화산 = GPT 시안 → 3D(동굴 입구, 그림 텍스처) */
        { url: 'assets/home3d/disco-base-v2309.glb', dyn: 'discoBase', /* 내용 바뀐 모델 = 버전 붙여 폰이 새로 받게 */ world: root.StudioRig.transform({ translation: [L.DISCO.x, 0, L.DISCO.z], scale: [L.DISCO.baseS, L.DISCO.baseS, L.DISCO.baseS] }) },
        { url: 'assets/home3d/disco-top-v2309.glb', dyn: 'discoTop', world: root.StudioRig.transform({ translation: [L.DISCO.x, L.DISCO.topY, L.DISCO.z], scale: [L.DISCO.topS, L.DISCO.topS, L.DISCO.topS] }) },
        { url: 'assets/home3d/board-v2309.glb', world: boardWorld() },
        /* V2309 C 사용자: 건물 색 또렷하게(빨간 지붕 상점·보라 리듬팡·빨강 게임기) — 색은 파일에 입힘(review/plaza-up/bake-colors.cjs) */
        /* V2302 C 사용자 '건물 디자인 업그레이드': 기존 건물 위에 얹는 새 부품(review/plaza-up/build-decor.py) */
        ...['mole', 'rhythm', 'shop'].map((id) => { const s = L.SITES.find((x) => x.id === id); return { url: 'assets/home3d/decor-' + id + ({ rhythm: '-v2335.glb' /* 문 앞 발판 삭제: 떨리고, 건물이 숨으면 혼자 남음(사용자) · V2335 C 문 테두리 아래 가로대가 바닥에 묻혀 보임(사용자) → 바닥 밑으로 */, shop: '-v2314.glb' }[id] || '-v2309.glb'), decor: id, world: root.StudioRig.transform({ translation: [s.x, s.groundY || 0, s.z], rotation: [0, Math.sin(s.faceYaw / 2), 0, Math.cos(s.faceYaw / 2)] }) }; }),
        { url: 'assets/home3d/decor-disco-base-v2302.glb', dyn: 'discoBase', decor: 'disco', world: root.StudioRig.transform({ translation: [L.DISCO.x, 0, L.DISCO.z], scale: [L.DISCO.baseS, L.DISCO.baseS, L.DISCO.baseS] }) },
        { url: 'assets/home3d/decor-disco-top-v2302.glb', dyn: 'discoTop', decor: 'disco', world: root.StudioRig.transform({ translation: [L.DISCO.x, L.DISCO.topY, L.DISCO.z], scale: [L.DISCO.topS, L.DISCO.topS, L.DISCO.topS] }) },
        { url: 'assets/home3d/decor-board-v2302.glb', decor: 'board', world: boardWorld() }];
      let slowTimer = 0, restoreTimer = 0, freshCanvas = false, booted = false, restoreTries = 0;
      function replaceRenderer(waitForNeonIsland = false) {
        clearTimeout(restoreTimer);
        freshCanvas = true;
        rd?.retire(true);
        const canvas = ui.replaceCanvas();
        watchCanvas(canvas);
        bootRenderer(canvas, waitForNeonIsland);
      }
      /* 사용자(V2238 C): 코스튬 착용·해제하면 광장 두더지 바로 갈아입힘. V2322 C 사용자: 광장은 그대로 두고 두더지만 — 보관함의 옷 떨어지는 연출이 끝난 뒤(1.2초) 뒤에서 미리, 그 전에 닫으면 그때(redressed). 안 되면 예전처럼 광장을 새로 띄움 */
      const rebuild = () => { const swap = () => { ready = false; ui.recovering(); revealFrame = true; replaceRenderer(); }; if (api.renderAllowed() && !document.hidden) swap(); else pendingRestore = swap; wake(); };
      dressNow = () => {
        clearTimeout(dressTimer); dressTimer = 0;
        const target = rd, job = dressing = (ready && rd?.active() ? rd.redress() : Promise.reject(Error('plaza not ready'))).catch((err) => { if (rd === target && target?.active()) { console.warn('Plaza outfit', err); rebuild(); } }).finally(() => { if (dressing === job) dressing = null; wake(); });
        return job;
      };
      root.addEventListener('mole-costume-change', () => { if (!booted) return; clearTimeout(dressTimer); dressTimer = setTimeout(dressNow, 1200); });
      function offerRetry(why) { /* V2296 C: 광장이 안 열린 까닭을 진단 기록에 남김(휴대폰 원인 찾기) */
        root.__saveDiag?.('ERR PLAZA ' + why);
        ui.setRetry(ko() ? '광장 다시 열기' : 'Reopen plaza', () => replaceRenderer());
        finishReturnFrame();
      }
      function watchCanvas(canvas) {
        canvas.addEventListener('webglcontextlost', event => {
          event.preventDefault();
          if (canvas !== ui.canvas) return;
          if (ready) freshCanvas = false;
          ready = false;
          rd?.retire();
          rd = null;
          stop();
          ui.setLoading(null);
          ui.recovering();
          revealFrame = true;
          clearTimeout(restoreTimer);
          if (neonGpuReleased || st.feature === 'neonSnake') {
            neonGpuReleased = false;
            pendingRestore = () => replaceRenderer(true);
            wake();
            return;
          }
          MG.Home3DRenderer.gpuTight = true; /* V2305 C: 휴대폰이 광장 연결을 끊은 적이 있으면 선명도 2배까지만(다시 끊기지 않게) */
          restoreTimer = setTimeout(() => {
            if (!api.renderAllowed() || document.hidden) { pendingRestore = replaceRenderer; return; } /* 게임·다른 화면 중이면 돌아올 때 다시 켬 */
            if (freshCanvas && restoreTries >= 2) offerRetry('gpu lost x' + (restoreTries + 1));
            else { restoreTries++; replaceRenderer(); }
          }, 2000);
        });
        canvas.addEventListener('webglcontextrestored', () => {
          if (canvas !== ui.canvas || rd) return;
          clearTimeout(restoreTimer);
          bootRenderer(canvas);
        });
      }
      async function bootRenderer(canvas, waitForNeonIsland = false) {
        const renderer = rd = MG.Home3DRenderer.create(canvas);
        ui.setRetry(null);
        clearTimeout(slowTimer); slowTimer = setTimeout(() => { if (rd === renderer && !ready) ui.setLoading(ko() ? '광장을 불러오는 중이에요…' : 'Loading the plaza…'); }, 3000); /* V2305 C 사용자: 검은 화면만 보이지 않게 — 3초 넘게 걸리면 알려 줌 */
        try {
          await renderer.boot(PLAZA_GLB, MOLE_GLB, 'assets/home3d/boat.glb', props, PLAZA_COSTUME_GLB, waitForNeonIsland);
          if (rd !== renderer || !renderer.active()) return;
          signsNow();
          refreshArcade(true);
          renderer.setBoard(boardPanels());
          refreshBoard(true);
          if (!booted) readyAt = time;
          booted = ready = true; restoreTries = 0; if (root.__home3dReady) root.__home3dReady(); /* V1889 C: 첫 로딩 화면에 광장 준비 끝 알림 */
          ui.setLoading(null);
          wake();
          if (MG.Home3DText) MG.Home3DText.ready().then(() => {
            if (rd !== renderer || !ready) return;
            signsNow(); refreshArcade(true); refreshBoard(true); wake();
          });
        } catch (err) {
          if (rd !== renderer) return;
          renderer.retire();
          console.error('3D home:', err); if (root.__home3dReady) root.__home3dReady();
          ui.setLoading(null);
          if (!api.renderAllowed() || document.hidden) pendingRestore = replaceRenderer; /* V2079 C: 게임 중 실패면 돌아올 때 다시 */
          else offerRetry(String(err && err.message || err).slice(0, 90));
        }
      }
      watchCanvas(ui.canvas);
      bootRenderer(ui.canvas);
    }
    root.MoleGame.Home3DLive = api; /* V1878 C: index.html 화면 방향 관리가 광장 상태(돌아다니는 중인지)를 봄 */
    MG.syncPlazaOrientation?.();
    return api;
  }
  // 받을 것이 있는 곳(빨간 점): 기존 홈 뱃지와 같은 판단 함수(game.js refreshHomeBadges)
  function claimables(MG) {
    const out = [];
    if (MG.Daily && MG.Daily.claimable && MG.Daily.claimable()) out.push('daily');
    if (MG.Quest && MG.Quest.claimable && MG.Quest.claimable() > 0) out.push('quest');
    if (MG.Mail && MG.Mail.claimable && MG.Mail.claimable()) out.push('mail');
    return out;
  }
  const api = { create, claimables };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.MoleGame = root.MoleGame || {};
  root.MoleGame.Home3D = api;
})(typeof window !== 'undefined' ? window : globalThis);
