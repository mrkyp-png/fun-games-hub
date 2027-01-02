(function () {
  'use strict';

  const MG = window.MoleGame;
  const I18N = window.FGH.I18N;
  const GRID_SIZE = 4;        // 4x4 = 16칸 고정 격자
  const CANNON_HOLE = 15;     // 캐논·특수망치 장착 시 없애는 구멍 (우하단 = row3·col3). 15구멍 + 스킬존. 뿅망치는 16구멍.
  const ALIPUNCH_HOLES = [12, 15]; // 알리 펀치 = 좌하단(12)·우하단(15) 삭제, 그 자리에 글러브. 14구멍.
  const ALIPUNCH_INVINCIBLE_CHANCE = 0.2;   // 무적 발동 확률 (기획서 §7)
  const ALIPUNCH_INVINCIBLE_MS = 5000;      // 무적 지속시간
  const ROUND1_SECONDS = 60;      // 라운드1 (구 챕터1+2+3 병합, 3구간 연속)
  const ROUND_SECONDS_LONG = 60; // V1710 C 사용자: 라운드2~8도 60초(전체 60초). 난이도 곡선(40~140)은 60초 안에 그대로 지나감
  // V1710 C 사용자: 라운드별 동시 타격 대상 수(시작→끝, 60초 동안). 머무는 시간·방해물·폭탄은 기존 곡선 유지
  const ROUND_TARGETS = { 2: [3, 4], 3: [3, 4], 4: [3, 5], 5: [4, 5], 6: [3, 5], 7: [4, 5], 8: [4, 6] }; // V1716 C: 아마추어 9칸에 맞춤 // V1711 C 사용자: 아마추어도 증가(노말·프로보다는 1마리쯤 적게)
  // V1710 C 사용자: 60초로 줄어든 만큼 노말·프로는 더 많이(루즈하지 않게). 아마추어는 위 표 그대로(아이들 수준)
  const ROUND_TARGETS_HARD = { 2: [5, 7], 3: [6, 7], 4: [6, 8], 5: [7, 8], 6: [6, 8], 7: [7, 9], 8: [8, 9] };
  function roundTargets(ch, elapsed) { const tb = currentLight() === 'easy' ? ROUND_TARGETS : ROUND_TARGETS_HARD; const t = tb[ch] || tb[2]; return Math.round(MG.interpolate(t, elapsed, ROUND_SECONDS_LONG)) + 1 /* V2248 C 사용자: 동시에 올라오는 칠 두더지 전 난이도 +1 */ + (currentLight() === 'legend' ? 1 : 0); } // V1716 C: 프로 +1
  // 난이도 10단계 키프레임은 원래 140초짜리 커브(§4) — 실플레이 100초를 앞 40초는 건너뛰고
  // 그 뒤 100초(40~140초 구간)만 쓴다(사용자: "너무 쉬워서 앞부분 40초는 빼도 될듯" → "총 100초
  // 유지, 난이도 커브만 앞당김"). 라운드 t=0 이 커브의 40초 지점에 대응.
  const DIFFICULTY_CURVE_SECONDS = 140;
  const DIFFICULTY_CURVE_OFFSET = 40;
  function roundSeconds() { return currentChapter() === 1 ? ROUND1_SECONDS : ROUND_SECONDS_LONG; }
  // v949(사용자 지정): 노말·프로 1라운드 = 16구멍 몸풀기(업그레이드 무기 사용 가능). 아마추어 1라운드만 9구멍 연습판.
  // 끝값 = 2라운드 시작값(두더지 약 5마리·머무는 시간)에 이어지게. 프로는 2~8라운드 머무는 시간 ×0.98(v950).
  const PRO_POP_MULT = 1.275; const AMATEUR_POP_MULT = 1.7 /* V2248 C 사용자: 뿅망치로 아마추어 100% 클리어 → 머무는 시간 85%(2 → 1.7) */; const NORMAL_POP_MULT = 1.445; /* V2248 C 사용자: 노말·프로도 한 단계(85%) — 노말 1.7 → 1.445, 프로 1.5 → 1.275 */ // V1716 C 사용자: 머무는 시간 아마추어 2배·노말 1.7배·프로 1.5배 // v950(사용자 지정): 프로 2라운드 시작 머무는 시간 = 2.2초(아마추어·노말 2.24초)
  const WARMUP = {
    mid: { moles: [3, 5], pop: [2.5, 2.3], multiHitAt: 20, animalsAt: 40 },
    legend: { moles: [4, 5], pop: [2.4, 2.2], multiHitAt: 0, animalsAt: 30 }
  };
  function isWarmupRound() { return currentChapter() === 1 && currentLight() !== 'easy'; }
  function popMult() { return currentLight() === 'legend' ? PRO_POP_MULT : currentLight() === 'easy' ? AMATEUR_POP_MULT : NORMAL_POP_MULT; }
  // 챕터→라운드 재구조화(2026-09-17): 라운드1(구 챕터1~3 병합) = 9홀(3x3), 라운드2~8(구 챕터4~10) = 16홀(4x4).
  function isSmallBoardChapter() { return currentChapter() === 1 && currentLight() === 'easy'; }
  function isAmateurBoard() { return currentLight() === 'easy'; } // V1716 C 사용자: 아마추어 = 전 라운드 9칸(3×3)·뿅망치 전용
  function roundGridSize() { return state?.order?.bonus || isAmateurBoard() ? 3 : GRID_SIZE; } // 보너스 게임은 늘 3×3
  function equippedRoundWeapon() {
    const weapon = MG.ItemInventory.equippedWeapon();
    return weapon === 'cannon' || weapon === 'goldhammer' || weapon === 'alipunch' ? weapon : 'hammer';
  }
  function partitionWeaponBoard(gridSize, checkerboard, weapon) {
    const { regions, spawnPoints } = MG.GridPartition.partition({ gridSize, checkerboard });
    if (weapon === 'hammer') return { regions, spawnPoints };
    const reserved = weapon === 'alipunch' ? ALIPUNCH_HOLES : [CANNON_HOLE];
    return {
      regions: regions.filter(region => !reserved.includes(region.id)),
      spawnPoints: spawnPoints.filter(point => !reserved.includes(point.regionId))
    };
  }
  // 라운드별 시즌 — 1~2=봄, 3~4=여름, 5~6=가을, 7~8=겨울(사용자 지정). 보드 배경·구멍 이미지가 공유.
  function roundSeason() {
    const ch = currentChapter();
    if (ch >= 1 && ch <= 2) return 'spring';
    if (ch >= 3 && ch <= 4) return 'summer';
    if (ch >= 5 && ch <= 6) return 'autumn';
    if (ch >= 7 && ch <= 8) return 'winter';
    return 'spring';
  }
  function applyBoardTheme() {
    const el = document.getElementById('mole-board');
    if (!el) return;
    el.classList.remove('mole-board--spring', 'mole-board--summer', 'mole-board--autumn', 'mole-board--winter');
    el.classList.add('mole-board--' + roundSeason());
  }
  // 챕터별 날씨(사용자 지정: 챕터6 라운드1~10=비, 챕터9 라운드1~10=눈) + 챕터6은 흐린 날씨라
  // 하늘 쪽 구름도 추가(사용자: "흐린날씨에는 구름이 많고"). 매 라운드 시작마다 호출(멱등).
  let weatherKind = null; // 마지막으로 채운 상태 — 같으면 재생성 안 함(깜빡임 방지)
  function applyWeather() {
    const layer = document.getElementById('mole-weather');
    const sky = document.getElementById('mole-sky');
    const ch = currentChapter();
    const kind = ch === 4 ? 'rain' : (ch === 7 ? 'snow' : null);
    if (kind !== weatherKind) {
      weatherKind = kind;
      if (layer) {
        layer.className = kind ? 'mole-board-layer is-' + kind : 'mole-board-layer';
        layer.innerHTML = '';
        if (kind) {
          const n = kind === 'rain' ? 70 : 40; // 실기기 확인 후 조정 예정(사용자 지정)
          for (let i = 0; i < n; i++) {
            const p = document.createElement('i');
            p.style.left = (Math.random() * 100) + '%';
            if (kind === 'rain') {
              p.style.animationDelay = (Math.random() * 1.6) + 's';
              p.style.animationDuration = (0.55 + Math.random() * 0.3) + 's';
            } else {
              p.style.animationDelay = (Math.random() * 4) + 's';
              p.style.animationDuration = (3 + Math.random() * 2.5) + 's';
              p.style.setProperty('--sway', (Math.random() * 30 - 15).toFixed(0) + 'px');
              const sz = (2 + Math.random() * 3).toFixed(1) + 'px';
              p.style.width = sz; p.style.height = sz;
              p.style.opacity = (0.5 + Math.random() * 0.5).toFixed(2);
            }
            layer.appendChild(p);
          }
        }
      }
      if (sky) {
        sky.querySelectorAll('.mole-cloud--extra').forEach((c) => c.remove());
        if (ch === 4) {
          const EXTRA = 8;
          for (let i = 0; i < EXTRA; i++) {
            const img = 1 + Math.floor(Math.random() * 2);
            const c = document.createElement('span');
            c.className = 'mole-cloud mole-cloud--extra';
            c.style.backgroundImage = "url('assets/cloud" + img + ".png')";
            c.style.aspectRatio = img === 1 ? '122 / 64' : '138 / 62';
            c.style.width = (6 + Math.random() * 13).toFixed(1) + '%';
            c.style.top = (1 + Math.random() * 18).toFixed(0) + '%'; // 하늘 부분에 집중(사용자 지정)
            c.style.opacity = (0.38 + Math.random() * 0.42).toFixed(2);
            if (Math.random() < 0.5) c.style.transform = 'scaleX(-1)';
            const dur = 80 + Math.random() * 220;
            const delay = -(Math.random() * dur);
            c.style.animation = 'mole-cloud-drift ' + dur.toFixed(0) + 's linear ' + delay.toFixed(0) + 's infinite';
            sky.appendChild(c);
          }
        }
      }
    }
  }
  // 처치 순간 게임 시간을 잠깐 멈춘다 (히트스톱) — 타격감. 콤보가 쌓일수록 조금 더 길게.
  const HITSTOP_BASE_MS = 90;
  const HITSTOP_MAX_MS = 150;

  // 라운드별 난이도는 levels.js 의 키프레임 표를 MG.interpolate() 로 라운드 전체 시간에 걸쳐
  // 연속 보간해서 쓴다(챕터→라운드 재구조화, 2026-09-17). 16칸 클리어 개념은 없다 — 두더지는
  // 16칸 아무 데나 랜덤 반복 등장, 라운드 시간(60s/140s)이 끝나면 결과 화면으로.

  let state = null;   // 현재 라운드 상태 (시작 화면일 땐 null)
  // 10라운드를 통틀어 유지되는 것: 콤보·점수(1라운드부터 누적).
  // 목숨(run.lives)은 허브 공유 생명(MG.Economy) 그 자체다 — 동물 -1 / 콤보 100마다 +1 이
  // 즉시 공유 풀에 반영되고, 홈·더보기·게임 화면이 항상 같은 수를 보여준다. setRunLives() 로만 바꾼다.
  let run = null;     // { combo: ComboScore, lives, comboMilestone }
  const COMBO_LIFE_STEP = 100; // 콤보가 이 배수를 넘길 때마다 목숨 보상 판정
  const COMBO_LIFE_BONUS = { easy: 1, mid: 1, legend: 2 }; // v763: Amateur 도 +1(사용자 지정) // 라이트 ON/DIM/OFF 별 목숨 보상 개수
  const JUGGLE_BONUS = 30;     // 저글(더블) 점수 — 작은 덤 (콤보 점수표 안 씀)
  let rafId = null;
  let lastTime = 0;
  let sharedPopElements = null; // #mole-pop-layer는 재생성 안 되는 고정 DOM이므로 세션당 한 번만 생성
  let sharedLaneControls = null; // 다이얼러 버튼 — 시작 화면에도 (비활성으로) 계속 보여야 하므로 세션당 한 번만 생성
  let sessionGen = 0; // startRound/showStartScreen 호출마다 +1 — 카운트다운·자동진행 타이머 취소 토큰

  // run.lives 는 공유 생명 풀(MG.Economy)과 항상 동기화된다.
  function setRunLives(n) {
    n = Math.max(0, n | 0);
    if (run) run.lives = n;
    MG.Economy.setHearts(n);
    refreshBoardStats();
  }

  // 홈 화면 다이얼패드 1·2·4번(하트·코인·스코어) 카운터 + 상단 티커 최고점수 — 공유 풀에서
  // 다시 읽어 그린다. 광고/콤보/동물 등으로 값이 바뀔 때마다 호출해 홈·더보기·게임이 같은 수를 보이게 한다.
  // v917(사용자 지정): 받을 보상이 있으면 홈 버튼(일일·퀘스트·메일함) 오른쪽 위에 빨간 점.
  // 메일함은 아직 우편 기능이 없어 MG.Mail.claimable 이 생기면 자동으로 붙음.
  function refreshHomeBadges() {
    const has = {
      daily: !!(MG.Daily && MG.Daily.claimable && MG.Daily.claimable()),
      quest: !!(MG.Quest && MG.Quest.claimable && MG.Quest.claimable() > 0),
      mail: !!(MG.Mail && MG.Mail.claimable && MG.Mail.claimable())
    };
    const REG = { daily: 5, quest: 6, mail: 9 };
    Object.keys(REG).forEach((k) => {
      const b = document.querySelector('#lane-button-bar [data-region="' + REG[k] + '"]');
      if (b) b.classList.toggle('has-badge', has[k]);
      const dot = b && b.querySelector('.h2-dot'); // V1369 C: 빨간 점 → 숫자 뱃지(퀘스트는 받을 개수, 나머지는 1)
      if (dot) dot.dataset.n = !has[k] ? '' : k === 'quest' ? String(Math.min(99, MG.Quest.claimable() | 0) || 1) : '1';
    });
  }
  setInterval(refreshHomeBadges, 3000); // 자정 넘어 일일 출석이 다시 열리는 것 등
  function refreshBoardStats() {
    refreshHomeBadges();
    if (sharedLaneControls) {
      sharedLaneControls.setHudStat('hearts', MG.Economy.formatK(MG.Economy.getHearts()));
      sharedLaneControls.setHudStat('coins', MG.Economy.formatK(MG.Economy.getCoins()));
    }
    refreshHubAvatar();
    if (moreMenu) {
      const mm = document.getElementById('more-menu');
      if (mm && !mm.hidden) moreMenu.refresh();
    }
  }

  // (아케이드→봄→여름→가을→겨울)이 첫 화면 15초 대기 후부터 계속 위로 스크롤(사용자 지정,
  // V1328 C 폰 확인용 FPS 표시(임시 — 출시 직전 삭제). 0.5초마다 평균 FPS + 오류 기록(V1346 C: 최장ms·🐢 느린프레임 줄 삭제).
  let reportInputStall = function () {};
  (function fpsMeter() {
    const m = document.createElement('div');
    m.id = 'fps-meter';
    document.body.appendChild(m);
    let n = 0, last = performance.now(), t0 = last;
    // V1333 C 스크립트 오류를 폰(localStorage 'mole.diag', 최근 6개)에 남기고 왼쪽 위에 계속 표시 — 앱을 다시 켜도 유지.
    // V1350 C 사용자: FPS·오류만 — 터치 기록(TAP·RB)과 네온 효과 끄기 버튼(#rb-fx-toggles) 삭제.
    let diag = [];
    try { diag = JSON.parse(localStorage.getItem('mole.diag') || '[]').filter((l) => / ERR /.test(l)); } catch (e) { diag = []; } // V1350 C: 오류만(예전 TAP·RB 기록 버림)
    // The contact keyboard event without a key is guarded in lane-controls.js.
    try {
      if (!localStorage.getItem('mole.diag.contactKeyGuard.v1')) {
        const oldDiag = diag.slice();
        diag = diag.filter((line) => !(/toLowerCase/.test(line) && /@lane-controls\.js:273\b/.test(line)));
        localStorage.setItem('mole.diag.beforeContactKeyGuard.v1', JSON.stringify(oldDiag));
        localStorage.setItem('mole.diag', JSON.stringify(diag));
        localStorage.setItem('mole.diag.contactKeyGuard.v1', '1');
      }
    } catch (e) { /* Storage may be unavailable. */ }
    // Clear only the historical null-combo record once for this fix. New errors remain visible.
    try {
      if (!localStorage.getItem('mole.diag.comboGuard1379G')) {
        diag = diag.filter((line) => !(/Cannot read properties of null.*reading ['"]combo['"]/.test(line) && /@game\.js:/.test(line)));
        localStorage.setItem('mole.diag', JSON.stringify(diag));
        localStorage.setItem('mole.diag.comboGuard1379G', '1');
      }
    } catch (e) { /* Storage may be unavailable. */ }
    // Clear the saved 11:00 null-combo error once after the V1448 callback guards.
    try {
      if (!localStorage.getItem('mole.diag.clearCombo1100After1448G')) {
        diag = diag.filter((line) => !(/^11:00 ERR /.test(line) && /Cannot read properties of null.*reading ['"]combo['"]/.test(line) && /@game\.js:/.test(line)));
        localStorage.setItem('mole.diag', JSON.stringify(diag));
        localStorage.setItem('mole.diag.clearCombo1100After1448G', '1');
      }
    } catch (e) { /* Storage may be unavailable. */ }
    // V1858 C 사용자: '에러 메세지 떠 있는데' — bGame.silence 오류(V1849~V1856, 리듬팡 팝업에서 나갈 때)는 V1857 C 에서 고침 → 남은 기록 1회 지움
    try {
      if (!localStorage.getItem('mole.diag.bGameSilence1858C')) {
        diag = diag.filter((line) => !/bGame.silence is not a function/.test(line));
        localStorage.setItem('mole.diag', JSON.stringify(diag));
        localStorage.setItem('mole.diag.bGameSilence1858C', '1');
      }
    } catch (e) { /* Storage may be unavailable. */ }
    // V2145 C 사용자: '에러메세지는 삭제안됨' — 리듬팡 네온 곡 준비 중 누름 오류(rhythm-b-play.js 318줄 notesByLane)는 V2143 C 에서 고침 → 남은 기록 1회 지움
    try {
      if (!localStorage.getItem('mole.diag.rbLoadingPress2145C')) {
        diag = diag.filter((line) => !/@rhythm-b-play.js[^:]*:318/.test(line));
        localStorage.setItem('mole.diag', JSON.stringify(diag));
        localStorage.setItem('mole.diag.rbLoadingPress2145C', '1');
      }
    } catch (e) { /* Storage may be unavailable. */ }
    // V2062 C 사용자: '에러메세지 삭제' — 목도리 두더지 작업 중 잠깐 난 home3d-renderer 'Assignment to constant variable'(바로 고침) 남은 기록 1회 지움
    try {
      if (!localStorage.getItem('mole.diag.npcConst2062C')) {
        diag = diag.filter((line) => !/Assignment to constant variable.*home3d-renderer/.test(line));
        localStorage.setItem('mole.diag', JSON.stringify(diag));
        localStorage.setItem('mole.diag.npcConst2062C', '1');
      }
    } catch (e) { /* Storage may be unavailable. */ }
    // V1399 C 사용자: '에러 메세지 확인 후 조치하고 메세지 지워' — ResizeObserver 오류(무기화면 크기 맞춤)는 V1398 C 에서 고침 → 남은 기록 1회 전부 지움.
    // V1511: fitLefts now ignores incomplete/detached preview pages. Archive only this resolved error once.
    try {
      if (!localStorage.getItem('mole.diag.inventoryPreviewGuard1511G')) {
        const resolved = line => /Cannot read properties of null.*reading ['"]style['"]/.test(line) && /@inventory-screen\.js:39\d\b/.test(line);
        const removed = diag.filter(resolved);
        if (removed.length) localStorage.setItem('mole.diag.beforeInventoryPreviewGuard1511G', JSON.stringify(removed));
        diag = diag.filter(line => !resolved(line));
        localStorage.setItem('mole.diag', JSON.stringify(diag));
        localStorage.setItem('mole.diag.inventoryPreviewGuard1511G', '1');
      }
    } catch (e) { /* Storage may be unavailable. */ }
    // V1618 C 사용자: 08:01 'reading create'(game.js?v=1615-C:3667, 일일출석 파일 없음) 기록은 V1617 C 진단·복구로 처리 → 저장된 그 기록만 1회 지움
    try {
      if (!localStorage.getItem('mole.diag.clearDailyCreate1618C')) {
        diag = diag.filter((line) => !(line.indexOf("(reading 'create')") >= 0 && line.indexOf("@game.js?v=1615-C:3667") >= 0));
        localStorage.setItem('mole.diag', JSON.stringify(diag));
        localStorage.setItem('mole.diag.clearDailyCreate1618C', '1');
      }
    } catch (e) { /* Storage may be unavailable. */ }
    // V1776 C 사용자: 'reading create'(game.js?v=1774-C:3871, 퀘스트 파일 못 받음) — quest.js 도 시작 전 재시도 목록에 넣어 처리 → 저장된 그 기록만 1회 지움
    try {
      if (!localStorage.getItem('mole.diag.clearQuestCreate1776C')) {
        diag = diag.filter((line) => !(line.indexOf("(reading 'create')") >= 0 && line.indexOf('@game.js?v=1774-C:3871') >= 0));
        localStorage.setItem('mole.diag', JSON.stringify(diag));
        localStorage.setItem('mole.diag.clearQuestCreate1776C', '1');
      }
    } catch (e) { /* Storage may be unavailable. */ }
    // V2266 C 사용자: 고친 오류 메시지는 없어져야 함 → 새 버전이 깔리면 지난 버전의 오류 기록을 지움(새 버전에서 또 나면 다시 보임)
    try {
      const version = (document.getElementById('build-tag') || {}).textContent || '';
      if (version && localStorage.getItem('mole.diag.version') !== version) {
        if (diag.length) localStorage.setItem('mole.diag.previous', JSON.stringify(diag));
        diag = []; localStorage.setItem('mole.diag', '[]'); localStorage.setItem('mole.diag.version', version);
      }
    } catch (e) { /* 저장 불가 */ }
    try { if (!localStorage.getItem('mole.diag.clear1399C')) { diag = []; localStorage.setItem('mole.diag', '[]'); localStorage.setItem('mole.diag.clear1399C', '1'); } } catch (e) { /* 무시 */ }
    const saveDiag = (line) => {
      const d = new Date(); diag.push(String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ' ' + line);
      diag = diag.slice(-6);
      try { localStorage.setItem('mole.diag', JSON.stringify(diag)); } catch (e) { /* 무시 */ }
    };
    // Archive only the exact V1745 C Workshop-create failure after successful construction.
    window.__clearRecoveredWorkshopError = () => {
      const resolved = line => /reading ['"]create['"]/.test(line) && /@game\.js\?v=1745-C:4046\b/.test(line);
      const removed = diag.filter(resolved);
      if (!removed.length) return;
      try {
        localStorage.setItem('mole.diag.recoveredWorkshop1746G', JSON.stringify(removed));
        diag = diag.filter(line => !resolved(line));
        localStorage.setItem('mole.diag', JSON.stringify(diag));
      } catch (e) { /* Preserve other diagnostics when storage is unavailable. */ }
    };
    window.__saveDiag = saveDiag; // V1617 C: 시작 준비 진단(일일출석 파일 없음)용
    reportInputStall = function (phase, regionId) {
      const labels = {
        surface: '\uBC84\uD2BC \uC804\uB2EC \uC804', handler: '\uBC84\uD2BC \uCC98\uB9AC',
        resolved: '\uD0C0\uACA9 \uC694\uCCAD \uC804', 'strike-queued': '\uBB34\uAE30 \uD0C0\uACA9 \uB300\uAE30',
        intro: '\uC2DC\uC791 \uC7A0\uAE08', paused: '\uC77C\uC2DC\uC815\uC9C0',
        'no-spawn-point': '\uAD6C\uBA4D \uC5C6\uC74C', 'quake-pending': '\uC9C0\uC9C4 \uB300\uAE30',
        'retreating-only': '\uD1F4\uC7A5 \uD310\uC815'
      };
      saveDiag('ERR R6 \uC785\uB825\uC815\uC9C0: ' + (labels[phase] || phase) + (regionId == null ? '' : ' [' + regionId + ']'));
    };
    // 'ResizeObserver loop …' 는 브라우저가 알리는 무해한 경고(게임 동작 영향 없음)라 기록하지 않음.
    window.addEventListener('error', (e) => { if (/ResizeObserver loop/.test(e.message || '')) return; saveDiag('ERR ' + (e.message || '') + ' @' + String(e.filename || '').split('/').pop() + ':' + (e.lineno || '')); });
    (function f(now) {
      n++; last = now;
      if (now - t0 >= 500) { m.textContent = Math.round(n * 1000 / (now - t0)) + 'fps' + (diag.length ? '\n⚠' + diag.length + ' ' + diag[diag.length - 1] : ''); n = 0; t0 = now; } // V1346 C 사용자: FPS·오류만
      requestAnimationFrame(f);
    })(last);
  })();
  // Keep only a few in-memory values; report a stall through the existing FPS error line.
  const inputWatch = { state: null, attempts: 0, timer: 0, phase: '', regionId: null, lastReport: 0 };
  function recordInputTrace(stage, details) {
    try {
      if (!state || !state.config || !state.config.reverseTarget) return 0;
      if (inputWatch.state !== state) {
        clearTimeout(inputWatch.timer);
        inputWatch.state = state; inputWatch.attempts = 0; inputWatch.timer = 0;
      }
      inputWatch.phase = stage === 'skip' ? details.reason : stage;
      if (details && details.regionId != null) inputWatch.regionId = details.regionId;
      if (stage === 'impact') {
        clearTimeout(inputWatch.timer); inputWatch.timer = 0; inputWatch.attempts = 0;
      }
    } catch (e) { /* Diagnostic failures never change gameplay. */ }
    return 0;
  }
  function checkInputStall() {
    inputWatch.timer = 0;
    try {
      const intro = document.getElementById('round-intro-overlay');
      if (inputWatch.state !== state || !state || state.ended || state.paused || document.hidden || (intro && !intro.hidden)) return;
      if (inputWatch.attempts < 3 || Date.now() - inputWatch.lastReport < 30000) return;
      inputWatch.lastReport = Date.now();
      reportInputStall(inputWatch.phase, inputWatch.regionId);
    } catch (e) { /* Observe only. */ }
  }
  document.addEventListener('pointerdown', (e) => {
    try {
      if (!state || !state.config.reverseTarget || state.ended || state.paused) return;
      if (e.target.closest && e.target.closest('.lane-item')) return;
      const bar = document.getElementById('lane-button-bar'), r = bar.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
      recordInputTrace('surface'); inputWatch.attempts++;
      if (!inputWatch.timer) inputWatch.timer = setTimeout(checkInputStall, 2500);
    } catch (err) { /* Never cancel or redirect an event. */ }
  }, { capture: true, passive: true });

  function refreshHubAvatar() {
    const av = document.getElementById('hub-avatar');
    if (!av) return;
    const pic = localStorage.getItem('mole.profilePic');
    av.style.backgroundImage = pic ? 'url("' + pic + '")' : 'url("assets/moles/mole1.png")';
  }
  // 프로필 사진 변경 — 스코어 화면에서 열고 완료/취소하면 해당 화면으로 복귀.
  // V1532 C 사용자: 스코어 화면 위에 팝업 창으로 열어 아이디·사진 입력(화면 이동 없음).
  function editProfileAvatar() {
    const fm = document.getElementById('face-maker');
    const close = () => { fm.hidden = true; fm.classList.remove('fm-popup'); };
    faceMaker.open({
      profile: true,
      popup: true,
      onCancel: close,
      onDone: (dataUrl, userId) => {
        try {
          if (dataUrl) localStorage.setItem('mole.profilePic', dataUrl);
          localStorage.setItem('mole.profileName', userId);
        } catch (e) { alert(I18N.t('mole.fm.priv')); return; }
        close();
        refreshHubAvatar();
        if (scoreScreen) scoreScreen.refresh();
        if (moreMenu) moreMenu.refresh();
      }
    });
    fm.hidden = false;
  }

  // 라이트 ON/DIM/OFF — 더보기 알약(mm-pill)과 다이얼패드 ✱("두더지팡") 팝업(light-popup)이
  // 공유하는 단일 로직. 뿅망치는 라이트 ON 만 사용 가능(사용자 지정) — 양쪽 다 한 번 더 방어.
  function setDifficulty(d) {
    // v763: 뿅망치도 DIM/OFF 가능(사용자 결정). 대신 난이도 해금(Amateur→Normal→Pro 라운드8 클리어) 확인.
    if (!MG.Progress.isLightUnlocked(d)) return;
    localStorage.setItem('mole.difficulty', d); // "설정만" — 선택 표시만 바꾸고 화면 이동 없음
    if (moreMenu) moreMenu.refresh();
    refreshLightPopup();
    refreshChapterNav();
  }
  function refreshLightPopup() {
    const el = document.getElementById('light-popup');
    if (!el) return;
    const diff = localStorage.getItem('mole.difficulty') || 'easy';
    el.querySelectorAll('[data-lp-diff]').forEach((b) => {
      const d = b.getAttribute('data-lp-diff');
      b.classList.toggle('mm-pill--on', d === diff);
      b.classList.toggle('mm-pill--locked', !MG.Progress.isLightUnlocked(d));
    });
    // 라운드1~8 클리어 표시 — 라이트 박스 3개 각각 아래에 자기 몫의 라운드1~8 미니 그리드
    // (사용자 지정: "라이트 3개 박스별 아래로 각 ROUND 1~8의 박스가 있어야해").
    ['easy', 'mid', 'legend'].forEach((light) => {
      const rp = el.querySelector('[data-round-progress="' + light + '"]');
      if (!rp) return;
      rp.innerHTML = '';
      for (let r = 1; r <= MG.Progress.MAX_CHAPTER; r++) {
        const box = document.createElement('div');
        const cleared = MG.Progress.get(r, light).cleared;
        box.className = 'round-box round-box--' + light + (cleared ? ' round-box--cleared' : '');
        box.textContent = 'ROUND ' + r;
        rp.appendChild(box);
      }
    });
  }
  // 2026-09-18(사용자 지정): 예전엔 독립 팝업(openLightPopup/closeLightPopup, 화면 전체 덮는
  // 카드)이었으나, 다른 12개 화면과 통일해 openMore('light-popup') 경로로 보드 영역에 표시.
  function wireLightPopup() {
    const el = document.getElementById('light-popup');
    if (!el) return;
    el.querySelectorAll('[data-lp-diff]').forEach((b) => {
      b.addEventListener('click', () => {
        if (b.classList.contains('mm-pill--locked')) return;
        setDifficulty(b.getAttribute('data-lp-diff'));
      });
    });
  }

  // 홈은 곡이 끝날 때 순환하고, 두더지팡은 라운드에 배정된 곡을 반복한다.
  // 곡 전환마다 부자연스럽게 뚝 끊기던 것(+ 로딩 중 몇 초 무음) 을 없애려고(사용자 지적)
  // <audio> 2개를 핑퐁으로 써서 크로스페이드한다.
  let bgmEls = null;       // [<audio id="bgm-a">, <audio id="bgm-b">]
  let bgmActiveIdx = 0;    // 0|1 — 지금 "메인"인 쪽(재생 중이거나 재생하려는 쪽)
  let currentBgm = 'audio/bgm-home-7.mp3'; // index.html 의 bgm-a 초기 src 와 일치 (V1775 C: 홈 = 7·8·9 Pixabay 3곡 순환, 1~6 은 네온스네이크용으로 남김)
  const HOME_BGM_COUNT = 3;
  const MOLE_ROUND_BGM = [
    'audio/bgm-mole-catch-my-cartoon.mp3',
    'audio/bgm-mole-cartoon-music.mp3',
    'audio/bgm-mole-cartoon-funland.mp3'
  ];
  let homeBgmIdx = 0;
  let bgmWantPlay = false; // 지금 화면이 BGM 을 원하는가 (홈/더보기/게임 진입 시 true)
  let rhythmEntryBgmWantPlay = false;
  let rhythmEntryFadeTimer = null;
  const BGM_VOL = 0.35;
  const HOME_BGM_VOL = BGM_VOL * 0.7;
  const BGM_FADE_MS = 900;
  let bgmFadeTimer = null;
  // 피버타임 브금이 재생 중인 동안, 다른 이벤트(자동재생 정책 재시도용 입력 리스너 등)가
  // applyBgm() 을 다시 불러 라운드 브금을 되살리는 걸 막는다(사용자 보고: "피버타임 중간에
  // 피버타임 브금외 본게임 브금 나오기 시작함" — 터치할 때마다 걸리는 입력 리스너가 원인).
  let feverBgmOverride = false;

  function bgmActiveEl() { return bgmEls ? bgmEls[bgmActiveIdx] : null; }
  function bgmInactiveEl() { return bgmEls ? bgmEls[1 - bgmActiveIdx] : null; }
  // A media-ready or input event must retry the incoming track during a fade.
  function bgmRequestedEl() { return bgmFadeTimer ? bgmInactiveEl() : bgmActiveEl(); }
  // 다른 음악(첨성대 카드 가락)이 나오는 동안 바탕 음악을 작게(사용자)
  let bgmDuck = 1, bgmDuckTimer = null;
  function duckBgm(level) {
    clearTimeout(bgmDuckTimer);
    (function step() {
      const gap = level - bgmDuck;
      bgmDuck = Math.abs(gap) < .02 ? level : bgmDuck + gap * .22;
      const el = bgmActiveEl();
      if (el && !bgmFadeTimer) el.volume = bgmVolume(currentBgm);
      if (bgmDuck !== level) bgmDuckTimer = setTimeout(step, 50);
    })();
  }
  function bgmVolume(file) { return (/\/bgm-home-\d/.test(file || '') ? HOME_BGM_VOL : BGM_VOL) * bgmDuck; }

  // 홈/더보기 BGM 삭제(사용자 지정, 신규 트랙 삽입 예정) — 그 화면 진입 시 그냥 정지.
  // 어떤 경로로 나가든(홈/더보기 등) 피버 브금이 겹쳐 남지 않게 안전장치로 같이 정지.
  function stopBgm() {
    feverBgmOverride = false;
    bgmWantPlay = false;
    applyBgm();
    const feverBgm = document.getElementById('bgm-fever');
    if (feverBgm && !feverBgm.paused) feverBgm.pause();
  }

  function pauseMoleEntryBgm() {
    stopBgm();
    if (!bgmFadeTimer) return;
    clearTimeout(bgmFadeTimer);
    bgmFadeTimer = null;
    bgmInactiveEl()?.pause();
    currentBgm = '';
  }

  function releaseMoleAudio() {
    stopBgm();
    clearTimeout(bgmFadeTimer);
    bgmFadeTimer = null;
    currentBgm = '';
    for (const el of [...bgmEls, document.getElementById('bgm-fever')]) {
      el.pause();
      el.playbackRate = 1;
      delete el.dataset.hiddenPaused;
      el.removeAttribute('src');
      el.load();
    }
    MG.HitFx.endMoleAudio();
  }

  function setRhythmEntryBgm(want, fadeMs) {
    rhythmEntryBgmWantPlay = !!want;
    const entry = document.getElementById('rhythm-entry-bgm');
    if (!entry) return;
    if (rhythmEntryFadeTimer) { cancelAnimationFrame(rhythmEntryFadeTimer); rhythmEntryFadeTimer = null; }
    entry.loop = true;
    entry.volume = BGM_VOL;
    if (!want && fadeMs > 0 && !entry.paused && !document.hidden && window.FGH.Settings.get('music')) {
      const start = performance.now(), from = entry.volume;
      const fade = function () {
        const k = Math.min(1, (performance.now() - start) / fadeMs);
        entry.volume = from * (1 - k);
        if (k < 1) { rhythmEntryFadeTimer = requestAnimationFrame(fade); return; }
        rhythmEntryFadeTimer = null; entry.pause(); entry.currentTime = 0; entry.volume = BGM_VOL;
      };
      rhythmEntryFadeTimer = requestAnimationFrame(fade);
    } else if (!want) { entry.pause(); entry.currentTime = 0; }
    applyBgm();
  }

  // BGM 재생/정지의 유일한 결정 지점 — 화면 의도 · 앱 가시성 · 설정을 모두 본다.
  function applyBgm() {
    if (feverBgmOverride) return; // 피버 브금 재생 중엔 라운드 브금을 절대 되살리지 않는다.
    const el = bgmRequestedEl();
    const want = bgmWantPlay && !document.hidden && window.FGH.Settings.get('music');
    if (el && want) {
      if (el.paused) el.play().catch(() => { /* 자동재생 차단 — 다음 제스처(스플래시 탭 등)에 재시도 */ });
    } else {
      bgmActiveEl()?.pause();
      if (bgmFadeTimer) bgmInactiveEl()?.pause();
    }
    const entry = document.getElementById('rhythm-entry-bgm');
    const wantEntry = rhythmEntryBgmWantPlay && !document.hidden && window.FGH.Settings.get('music');
    if (entry && wantEntry && entry.paused) entry.play().catch(() => { /* 사용자 입력 시 재시도 */ });
    else if (entry && !wantEntry && !entry.paused && !rhythmEntryFadeTimer) entry.pause();
  }

  // 다른 곡으로 크로스페이드 — 비활성 쪽에 새 곡을 미리 재생 시작해 페이드인, 활성 쪽은
  // 페이드아웃 후 정지. 로딩 지연이 있어도 무음 구간 없이 겹쳐서 자연스럽게 넘어간다.
  function crossfadeBgm(file, loop) {
    if (!bgmEls) return;
    const from = bgmActiveEl();
    const to = bgmInactiveEl();
    if (bgmFadeTimer) { clearTimeout(bgmFadeTimer); bgmFadeTimer = null; }
    const previousFile = currentBgm;
    currentBgm = file;
    to.loop = loop;
    if (to.src.indexOf(file) === -1) to.src = file;
    to.currentTime = 0;
    to.volume = 0;
    // applyBgm 과 같은 조건 — 음소거/화면숨김 등으로 재생을 원하지 않으면 소리 내지 않고
    // 북키핑만 하고 끝낸다(사용자 리포트: 곡 전환마다 설정 무시하고 잠깐 소리 났었음).
    const want = bgmWantPlay && !document.hidden && window.FGH.Settings.get('music');
    if (!want) {
      from.pause();
      from.currentTime = 0;
      from.volume = bgmVolume(previousFile);
      to.pause();
      to.volume = bgmVolume(file);
      bgmActiveIdx = 1 - bgmActiveIdx;
      return;
    }
    const p = to.play();
    if (p && p.catch) p.catch(() => { /* 자동재생 차단 — 다음 제스처 때 applyBgm 이 재시도 */ });
    const start = performance.now();
    const fromStartVol = from.paused ? 0 : from.volume;
    // setTimeout 기반(요청프레임 아님) — requestAnimationFrame 은 화면 전환(flipSwap 3D
    // 트랜지션 등) 도중 콜백이 안 불려서 페이드가 중간에 영구히 멈추는 문제가 있었음(사용자
    // 리포트: "더보기 들어가면/나오면 브금이 안 바뀜" — 새 트랙이 볼륨0에 갇히고 옛 트랙만
    // 계속 들림). k 는 경과시간 기준이라 콜백이 늦게 와도 뜀 없이 정확히 따라잡는다.
    (function step() {
      const audible = bgmWantPlay && !document.hidden && window.FGH.Settings.get('music');
      const k = audible ? Math.min(1, (performance.now() - start) / BGM_FADE_MS) : 1;
      to.volume = bgmVolume(file) * k;
      from.volume = fromStartVol * (1 - k);
      if (k < 1) { bgmFadeTimer = setTimeout(step, 50); return; }
      from.pause();
      from.currentTime = 0;
      from.volume = bgmVolume(previousFile);
      if (!audible) to.pause();
      bgmActiveIdx = 1 - bgmActiveIdx;
      bgmFadeTimer = null;
    })();
  }

  // screen: 'home' | 'more' | 'game'. 매 진입마다 해당 트랙을 처음부터.
  // 홈(4곡)은 loop 안 함 — 곡이 끝나갈 때(아래 timeupdate) 다음 곡으로 미리 크로스페이드해
  // 홈은 재생 목록을 순환하고, 더보기와 게임은 선택된 곡을 반복한다.
  function homeBgmFile() { return 'audio/bgm-home-' + (homeBgmIdx % HOME_BGM_COUNT + 7) + '.mp3'; }
  function playScreenBgm(screen) {
    if (!bgmEls) return;
    let file;
    if (screen === 'home') { file = homeBgmFile(); homeBgmIdx++; }
    else if (screen === 'game') {
      const round = state?.order?.round ?? currentChapter();
      file = MOLE_ROUND_BGM[(round - 1) % MOLE_ROUND_BGM.length];
    }
    else if (screen === 'defeat') { file = 'audio/pang-cannon/defeat.mp3'; }
    else { file = 'audio/bgm-' + screen + '.mp3'; }
    const loop = screen !== 'home';
    bgmWantPlay = true;
    if (currentBgm !== file) {
      crossfadeBgm(file, loop);
    } else {
      const el = bgmRequestedEl();
      el.loop = loop;
      if (el.currentTime > 0.5) el.currentTime = 0; // 같은 곡 재진입 — 이미 재생 중일 때만 되감기(로딩 blip 방지)
      applyBgm();
    }
  }

  // 곡이 끝나가면(마지막 BGM_FADE_MS + 여유) 다음 곡으로 미리 크로스페이드 시작 —
  // ended 를 기다렸다 전환하면 그 순간 로딩 때문에 몇 초 무음(사용자 지적)이 생길 수 있어,
  // 끝나기 전에 겹쳐서 시작한다. 홈(4곡 순환)만 해당 — 더보기·게임은 loop 라 여기 안 옴.
  function bgmNearEndTick(el) {
    // V2325 C 사용자 "브금 나오다가 안 나옴": 두더지팡 곡은 끝에 빈 소리가 1.8~3.2초 있어 반복할 때 끊김 → 빈 소리는 건너뛰고 처음으로
    if (el === bgmActiveEl() && el.loop && el.duration && /bgm-mole-/.test(currentBgm) && el.currentTime > el.duration - (/catch-my/.test(currentBgm) ? 3.1 : 1.7)) { el.currentTime = 0; return; }
    if (el !== bgmActiveEl() || el.loop || !el.duration || bgmFadeTimer) return;
    const left = el.duration - el.currentTime;
    // V2316 C 사용자 "광장에서 브금이 중간에 끊어진다": 다음 곡을 끝나기 30초 전부터 미리 받아 둠(그 전에는 끝나는 순간 받기 시작해 1초 넘게 비었음)
    if (left < 30 && /\/bgm-home-\d/.test(currentBgm)) {
      const next = homeBgmFile(), wait = bgmInactiveEl();
      if (wait.src.indexOf(next) === -1) { wait.src = next; wait.load(); }
    }
    if (left <= BGM_FADE_MS / 1000 + 1.2) { // 곡 끝의 빈 소리(약 1초)까지 겹쳐서 넘어감
      if (/\/bgm-home-\d/.test(currentBgm)) playScreenBgm('home');
    }
  }

  // ---------- 더보기 메뉴 / 난이도 / 사람두더지 (독립앱 Phase 1) ----------
  let screenNav = null, moreMenu = null, faceMaker = null;
  let home3d = null;
  let arcadeOrderRound = 0;
  // V2165 C 사용자: 보스 = 모드마다 한 판, 안에서 1·2단계(프로 1·2·3단계=최종). 지면 1단계부터. 게임기 가운데 보스 말 = 보스 선택
  let arcadeBoss = 0, bossRun = { score: 0, coins: 0 }; // arcadeBoss: 1=보스 고름, -1=라운드 고름, 0=자동
  const bossStages = (light) => MG.OrderGame.BOSS[light] || [];
  function bossReady(light) { return MG.Progress.get(MG.Progress.MAX_CHAPTER, light).cleared; }
  function bossSelected(light) {
    return bossReady(light) && (arcadeBoss === 1 || (arcadeBoss === 0 &&
      (currentChapter() === MG.Progress.MAX_CHAPTER || !!MG.OrderGame.nextBoss(light))));
  }
  function bossBest(light) { return +localStorage.getItem('mole.bossBest.' + light) || 0; }
  function selectArcadeBoss() { const l = currentLight(); if (arcadeOrderRound || !bossReady(l)) return false; arcadeBoss = 1; return true; }
  function startBossRun(light) { bossLight = light; bossRun = { score: 0, coins: 0 }; arcadeBoss = 0; beginOrderGame(bossStages(light)[0]); }
  let bossLight = ''; // V2162 C 사용자: 순서대로 잡아라 = 모드 8라운드 뒤 보스. 지금 보스를 하는 모드(easy·mid·legend)
  function arcadeRounds() {
    if (!arcadeOrderRound) {
      const light = currentLight();
      const boss = bossSelected(light);
      return {light,chapter:currentChapter(),get:n=>MG.Progress.get(n,light),unlocked:mode=>MG.Progress.isLightUnlocked(mode),boss,bossCleared:boss && !MG.OrderGame.nextBoss(light)};
    }
    const OG = MG.OrderGame, saved = OG.load();
    arcadeOrderRound = Math.min(arcadeOrderRound,saved.unlocked);
    return {light:'order',chapter:arcadeOrderRound,get:n=>({best:saved.best[n]||0,cleared:saved.cleared[n]===true}),unlocked:mode=>mode==='order'||MG.Progress.isLightUnlocked(mode)};
  }
  function selectArcadeMode(mode) {
    if (!mode || !MG.Progress.isLightUnlocked(mode)) return false;
    arcadeOrderRound = 0; arcadeBoss = 0;
    setDifficulty(mode);setChapter(MG.Progress.maxChapterFor(mode));refreshChapterNav();return true;
  }
  function selectArcadeRound(round) {
    if (!Number.isInteger(round)||round<1) return false;
    if (arcadeOrderRound) {
      if (round>MG.OrderGame.load().unlocked||round>MG.OrderGame.MAX_ROUND) return false;
      arcadeOrderRound=round;return true;
    }
    if (round>MG.Progress.maxChapterFor(currentLight())) return false;
    arcadeBoss = -1;
    setChapter(round);refreshChapterNav();return true;
  }
  let shop = null, daily = null, workshop = null, scoreScreen = null, settingsScreen = null, inventoryScreen = null;
  let currentDiff = 'easy';        // 현재 판 난이도

  // 라이트(힌트) 축 — 내부 id 는 easy/mid/legend 유지(= ON/DIM/OFF). 동물/폭탄은 이제 챕터가 결정.
  const DIFFS = ['easy', 'mid', 'legend'];
  function currentDifficulty() {
    const d = localStorage.getItem('mole.difficulty');
    return DIFFS.indexOf(d) > -1 ? d : 'easy';
  }
  const currentLight = currentDifficulty; // 라이트 = 힌트 축 (easy/mid/legend = ON/DIM/OFF)
  // 챕터 축 (콘텐츠) — Phase A 는 챕터1 고정. 챕터2~ 는 다음 단계.
  function currentChapter() {
    const c = parseInt(localStorage.getItem('mole.chapter'), 10);
    return (c >= 1 && c <= MG.Progress.MAX_CHAPTER) ? c : 1;
  }
  function applyRoundButtonPalette() {
    const round = currentChapter();
    const palette = 'red'; // One shared idle-button palette; board tones vary by round.
    const tones = [
      ['black', '#2a2f6b'], ['red', '#a3202c'], ['orange', '#c2560c'], ['yellow', '#d69a00'],
      ['green', '#15743d'], ['blue', '#155fb5'], ['indigo', '#4636a8'], ['purple', '#7c229f']
    ];
    const tone = tones[Math.max(0, Math.min(tones.length - 1, round - 1))];
    const gameScreen = document.getElementById('game-screen');
    gameScreen.dataset.buttonPalette = palette;
    gameScreen.dataset.boardTone = tone[0];
    gameScreen.dataset.buttonFail = round === 1 ? 'red' : 'black';
    gameScreen.style.setProperty('--board-accent', tone[1]);
    const rgb = [1, 3, 5].map(i => parseInt(tone[1].slice(i, i + 2), 16));
    const scale = rgb.map((value, i) => (value / [48, 50, 55][i]).toFixed(6));
    document.getElementById('checkerboard-round-matrix').setAttribute('values',
      `${scale[0]} 0 0 0 0  0 ${scale[1]} 0 0 0  0 0 ${scale[2]} 0 0  0 0 0 1 0`);
  }
  // mole.chapter 를 쓰는 모든 곳에서 이걸로 — 라운드1(뿅망치 전용)으로 들어가면 장착 무기도
  // 뿅망치로 같이 저장해, 보관창 "장착됨" 표시가 실제 플레이 무기와 어긋나지 않게 한다(사용자 지정).
  // 챕터→라운드 재구조화(2026-09-17): 구 챕터1~3(n<=3) 강제 뿅망치 임계값 → 신규 라운드1(n===1)로
  // 이동 — 놓쳤던 것을 Puppeteer 검증(라운드2 캐논 인트로가 안 보이는 문제) 중 발견해 수정.
  function setChapter(n) {
    localStorage.setItem('mole.chapter', String(n));
    if (n === 1 && currentLight() === 'easy') { // v949: 노말·프로 1라운드는 16구멍이라 장착 무기 유지
      localStorage.setItem('mole.weapon', 'hammer');
      // v763: 뿅망치도 DIM/OFF 가능 — 라운드1 진입 시 난이도를 ON 으로 내리던 것 삭제(사용자 결정).
    }
  }
  // 챕터 이름표 ("챕터 N : 부제"). 이름 없으면 "챕터 N".
  function chapterLabel(n) {
    const named = I18N.t('mole.chapter.name.' + n);
    return (named && named !== 'mole.chapter.name.' + n) ? named : I18N.t('mole.chapter.n', { n: n });
  }
  // 챕터별 안내문구 "내용 설명" (사용자 지정, 챕터2~10만 존재). 없으면 빈 문자열.
  function chapterDesc(n) {
    const v = I18N.t('mole.chapter.desc.' + n);
    return (v && v !== 'mole.chapter.desc.' + n) ? v : '';
  }
  function lastScore() { return parseInt(localStorage.getItem('mole.lastScore'), 10) || 0; }
  function bestFor(diff) {
    const v = parseInt(localStorage.getItem('mole.best.' + diff), 10);
    return Number.isFinite(v) ? v : 0;
  }
  function saveBestFor(diff, score) { localStorage.setItem('mole.best.' + diff, String(score)); }
  function migrateBest() {
    const old = localStorage.getItem('moleBestScore');
    if (old != null && localStorage.getItem('mole.best.easy') == null) {
      localStorage.setItem('mole.best.easy', old);
      localStorage.removeItem('moleBestScore');
    }
  }
  function applyDiffClass(diff) {
    const gs = document.getElementById('game-screen');
    DIFFS.forEach((d) => gs.classList.remove('diff-' + d));
    gs.classList.add('diff-' + diff);
  }
    // 홈 화면 시작은 설명을 보여주고, 두더지팡 라운드 선택 화면에서 온 경우만 바로 시작한다.
  // 시작 시 생명을 미리 깎지 않는다 — 현재 공유 풀 그대로 플레이하고, 동물 맞을 때만 -1.
  // 단 풀이 0이면 플레이 자체가 불가(즉시 게임오버) → "생명 없음" 모달.
  let gameStarting = false; // 시작 버튼 연타 방지 — 한 번 누르면 홈으로 돌아올 때까지 재진입 차단
  function beginGame(direct) { // direct = 광장 게임기 시작(구형 홈 시작 연출 없이 바로, V1623 C — 예전 라운드 지도 시작과 같음)
    if (gameStarting || state) return;   // 이미 시작 진행 중이거나 게임 중 — 짧게 연타해도 무시 (길게=arm은 별개)
    // 다이얼패드가 항상 노출돼있어 상점/아이템 등 화면이 열린 채로도 시작 버튼이 눌리는데,
    // 홈 화면일 때만 게임 진입을 허용한다(사용자 지정) — 다른 화면이 열려있으면 무시.
    var mm = document.getElementById('more-menu');
    if (mm && !mm.hidden) return;
    // 프로필 사진 화면(editProfileAvatar)은 openMoreNow()를 거치지 않고 screenNav 로 직접 열려
    // #more-menu 는 계속 hidden 인 채로 남는다 — screenNav 스택으로 별도 확인.
    if (screenNav && screenNav.current()) return;
    if (MG.Economy.getHearts() <= 0) { showNoHeartModal(); return; }
    // V1372 C 사용자: 두더지팡은 티켓 개념 없음 — 하트로만 진입(티켓은 리듬팡 전용)
    refreshChapterNav();
    enterMoleGame(() => {
      currentDiff = currentDifficulty();
      applyDiffClass(currentDiff);
      startRound({ fresh: true, direct: true });
    });
  }

  let moleEntry = null;
  function enterMoleGame(start) {
    gameStarting = true;
    home3d?.gameStarted({ keepVisible: true });
    setNavLock(true);
    pauseMoleEntryBgm();
    MG.HitFx.beginMoleAudio();
    const feverBgm = document.getElementById('bgm-fever');
    if (!feverBgm.hasAttribute('src')) feverBgm.src = 'audio/bgm-fever.mp3';
    const ko = I18N.lang === 'ko';
    const overlay = document.createElement('div');
    overlay.id = 'mole-entry-loading';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', ko ? '두더지팡' : 'Mole Pang');
    overlay.tabIndex = -1;
    const loadingPanel = document.createElement('div');
    loadingPanel.className = 'ppc-dialog ppc-dialog--loading';
    const loadingTitle = document.createElement('h2');
    loadingTitle.textContent = ko ? '로딩 중' : 'Loading';
    const loadingBar = document.createElement('div');
    loadingBar.className = 'ppc-loading-bar';
    loadingBar.setAttribute('role', 'progressbar');
    loadingBar.setAttribute('aria-label', ko ? '두더지팡 로딩 중' : 'Loading Mole Pang');
    loadingPanel.append(loadingTitle, loadingBar);
    const panel = document.createElement('div');
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = ko ? '다시 시도' : 'Retry';
    const back = document.createElement('button');
    back.type = 'button';
    back.textContent = ko ? '광장 복귀' : 'Back to plaza';
    back.addEventListener('click', () => window.FGH.revealWithWipe(
      overlay, () => showStartScreenNow({ keepEntryDuringWipe: true }), () => overlay.remove()
    ));
    panel.append(status, retry, back);
    const entry = { overlay };
    moleEntry = entry;

    async function prepare() {
      overlay.classList.add('ppc-overlay');
      overlay.replaceChildren(loadingPanel);
      if (!overlay.isConnected) document.body.append(overlay);
      overlay.focus();
      let stage = '3D assets';
      try {
        await MG.ClayRoundOne.prepare();
        if (moleEntry !== entry) return;
        stage = 'round setup';
        start();
        closeMoleEntry();
        Promise.resolve().then(() => MG.MoleSprites.preloadAll()).catch((error) => {
          console.warn('Mole Pang background sprite preload', error);
        });
      } catch (error) {
        if (moleEntry !== entry) return;
        console.error('Mole Pang preparation (' + stage + ')', error);
        MG.ClayRoundOne.dispose();
        MG.MoleSprites.releasePreload();
        setNavLock(true);
        gameStarting = true;
        stopBgm();
        MG.HitFx.endMoleAudio();
        status.textContent = ko ? '두더지팡을 준비하지 못했습니다.' : 'Could not prepare Mole Pang.';
        overlay.classList.remove('ppc-overlay');
        overlay.replaceChildren(panel);
        retry.focus();
      }
    }
    retry.addEventListener('click', () => {
      MG.HitFx.beginMoleAudio();
      prepare();
    });
    overlay.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') back.click();
      if (overlay.classList.contains('ppc-overlay')) {
        if (event.key === 'Tab') event.preventDefault();
        return;
      }
      if (event.key === 'Tab' && (event.shiftKey ? document.activeElement === retry : document.activeElement === back)) {
        event.preventDefault();
        (event.shiftKey ? back : retry).focus();
      }
    });
    prepare();
  }

  function closeMoleEntry(keepOverlay = false) {
    if (!moleEntry) return;
    if (!keepOverlay) moleEntry.overlay.remove();
    moleEntry = null;
  }

  // 커튼(.ri-curtain)이 뜰 때마다 재생 — 원(노랑+분홍 동심원, 위치 고정)이 제자리에서
  // 커진다: 노랑이 먼저 천천히 커지고, 그 중심에서 분홍이 더 빠르게 커져 노랑을 뒤덮으며
  // 화면 전체가 분홍이 된다. CSS @property 로 그라디언트 stop 을 애니메이션했더니 브라우저
  // 렌더링이 깨져서(도형이 이상하게 뜯김) — 매 프레임 JS 로 정적 그라디언트 문자열을 직접
  // 새로 계산해 넣는 방식으로 변경(안전, 검증된 렌더 경로).
  // reversed=true(10라운드 완주 결과화면 전환용) — 색 역할이 뒤바뀜: 분홍이 천천히 먼저
  // 보이고, 노랑이 빠르게 따라잡아 앞질러서 최종 단색이 노랑이 된다.

  let curtainPatternGen = 0;
  function restartCurtainPattern(overlay, reversed, duration) {
    const curtains = overlay.querySelectorAll('.ri-curtain');
    // 좌/우 패널이 각자 자기 왼쪽 모서리(0,0) 기준으로 따로 타일링돼서, 우측 패널은
    // 화면상 중앙(좌측 패널 너비만큼 떨어진 지점)부터 시작해 타일 위상이 어긋나 중앙에
    // 폭이 좁은/이상한 구간이 생겼다(사용자 보고) — 우측 패널의 시작 위치를 타일
    // 크기(70px)의 배수만큼 왼쪽으로 당겨서 좌측 패널과 같은 리듬으로 이어지게 보정.
    const TILE = 70;
    curtains.forEach((c) => {
      if (c.classList.contains('ri-curtain--r')) {
        const offset = c.offsetLeft % TILE;
        c.style.setProperty('--curtain-pos', (-offset) + 'px 0');
      }
    });
    const myGen = ++curtainPatternGen;
    const DURATION = duration || 2300;
    const SLOW_MAX = 45; // px — 먼저 보이는 색, 처음부터 끝까지 꾸준히(선형) 천천히 커짐
    const FAST_MAX = 70; // px — 나중 색, 처음엔 거의 안 보이다(cubic ease-in) 뒤늦게 확 커져
                          // 앞의 색을 따라잡고 앞질러 타일 전체를 뒤덮는다("따라잡는 재미").
    const slowColor = reversed ? '#ff6f91' : '#ffd166';
    const fastColor = reversed ? '#ffd166' : '#ff6f91';
    const t0 = performance.now();
    function frame(now) {
      if (myGen !== curtainPatternGen) return; // 새 재생이 시작돼 이 루프는 폐기
      const t = Math.min(1, (now - t0) / DURATION);
      const slowR = t * SLOW_MAX;
      const fastR = t * t * t * FAST_MAX; // cubic ease-in — 뒤로 갈수록 급격히 따라잡음
      const grad =
        'radial-gradient(circle at 25% 25%, ' + fastColor + ' 0 ' + fastR + 'px, ' + slowColor + ' ' + fastR + 'px ' + slowR + 'px, transparent ' + slowR + 'px),' +
        'radial-gradient(circle at 75% 75%, ' + fastColor + ' 0 ' + fastR + 'px, ' + slowColor + ' ' + fastR + 'px ' + slowR + 'px, transparent ' + slowR + 'px)';
      curtains.forEach((c) => c.style.setProperty('--curtain-grad', grad));
      if (t < 1) requestAnimationFrame(frame);
    }
    // 첫 프레임을 rAF 로 미루면, 그 사이 커튼에 남아있던 "지난 전환의 마지막(단색)"
    // 인라인 스타일이 한 프레임 그대로 보여서 분홍이 잠깐 번쩍이는 버그가 있었다(사용자
    // 보고) — t=0 상태를 즉시(동기) 적용해 그 뒤부터 rAF 로 이어간다.
    frame(t0);
  }

  // 글자 하나씩 타이핑, 다 치면 onTyped 호출. 글자가 보일 때마다 타자기 소리(공백 제외).
  const armState = { armed: false, revertT: null };
  let setCallLabel = () => {}; // (mode) 'home' → "시작" / 'game' → "통화" (게임 중엔 15번 구멍 타격)

  // 시작 인트로~카운트다운·라운드 전환 동안엔 ⊞(홈/더보기) 잠금 + 회색 음영 (사용자 요청).
  // 이 시간엔 게임 상태가 불안정해 이탈 시 버그가 났음 — 아예 못 누르게 막는 게 근본 해결.
  let navLocked = false;
  function setNavLock(on) {
    navLocked = !!on;
    const btn = document.getElementById('btn-back-to-hub');
    if (btn) {
      btn.classList.toggle('nav-locked', navLocked);
      btn.setAttribute('aria-disabled', navLocked ? 'true' : 'false');
    }
  }

  // 챕터1~3(9홀 숫자패드) ↔ 챕터4~10(16홀 다이얼러) 카테고리가 바뀔 때 버튼바를 다시 짓는다.
  // 세션 내내 하나만 쓰던 sharedLaneControls 를 clear+재생성 — wireStartButton/
  // wireAlipunchStarButton 이 버튼을 querySelector 로 새로 찾아 리스너를 다시 붙여야 하므로
  // 재생성 직후 반드시 같이 호출한다(안 그러면 "시작" 버튼이 죽은 옛 DOM 을 계속 가리킴).
  // ⚠️ 홈 화면은 항상 기존 16버튼 다이얼러로 불변(사용자 지정) — 9홀/숫자패드는 실제
  // 라운드 진행(startRound) 중에만 적용. wantSmall 을 호출부가 명시적으로 넘긴다.
  let laneControlsIsSmall = null;
  // 홈 화면 다이얼패드에 흡수된 더보기 기능(하트·코인·티켓·스코어·상점·홈·일일·퀘스트·친구·
  // 사진보관·아이템보관·설정·라이트모드) — 탭하면 그 화면/팝업으로. 인트로/카운트다운
  // 중(navLocked)엔 무시. 3D 홈(home3d.js)도 같은 함수로 연다. 무시/거절 = false.
  function homeAction(action) {
    if (navLocked) return false;
    if (state && state.feverEventActive) return false; // 피버타임 중엔 홈/상점 등 화면이동 전부 비활성화
    if (action === 'home') { showStartScreen(); return; }
    if (action === 'profile') { editProfileAvatar(); return; }
    if (action === 'rhythm') { openRhythm(); return; } // 리듬팡(v807)
    if (action === 'starObservatory') {
      return MG.StarObservatory?.open({ lang: I18N.lang, duckMusic: duckBgm, onClose: () => home3d?.homeShown() }) ?? false;
    }
    if (action === 'pangCannon') {
      if(!MG.PangCannon || window.__coverBusy) return false;
      stopBgm();
      coverOpen(null, () => MG.PangCannon.open({transitionOut: returnFeatureToPlaza, onClose: finishFeatureReturn}).catch(err=>{console.error('PANG PANG CANNON entry',err);playScreenBgm('home');if(home3d)home3d.homeShown();}), 'pang-cannon');
      return true;
    }
    if (action === 'neonSnake') {
      if(!MG.NeonSnake || window.__coverBusy) return false;
      stopBgm();
      coverOpen(null, () => MG.NeonSnake.open({transitionOut: returnNeonToPlaza, onClose: finishFeatureReturn}).then(()=>{if(home3d)home3d.releaseGpu?.();}).catch(err=>{console.error('NEON SNAKE entry',err);playScreenBgm('home');if(home3d)home3d.homeShown();}), 'neon-snake');
      return true;
    }
    // V1531 C 사용자: 두더지팡 그림은 GO 와 같이 홈일 때만 진입(메일함·설정·아이템이 위에 열려 있으면 무시).
    if (action === 'lightMode' && screenNav && screenNav.current()) return false;
    if (action === 'lightMode') { beginGame(); return; } // V1621 C: 라운드 지도 삭제 → 바로 시작
    const sub = { shop: 'shop-screen', score: 'score-screen', daily: 'daily-screen',
      quest: 'quest-screen', locker: 'inventory-screen',
      inventory: 'inventory-screen', settings: 'settings-screen',
      mail: 'mailbox-screen' }[action];
    if (sub) { const r = openMore(sub); if (r !== false && sharedLaneControls) sharedLaneControls.setActiveNav(action); return r; }
  }
  function ensureLaneControlsForChapter(wantSmall, force) {
    const small = !!wantSmall;
    if (!force && laneControlsIsSmall === small) return false; // 이미 그 상태 — 다시 안 지음
    if (sharedLaneControls) sharedLaneControls.clear();
    sharedLaneControls = MG.LaneControls.create({
      buttonBar: document.getElementById('lane-button-bar'),
      gridSize: small ? 3 : GRID_SIZE, // roundGridSize() 는 안 씀 — 이건 현재 챕터가 아니라 인자로 받은 small 을 따라야 함
      simple: small, // 챕터1~3 라운드 중: 채널/다이얼 위장 없는 순수 숫자 1~9(홈 화면은 항상 false)
      onCell: handleCell,
      isHome: () => document.getElementById('game-screen').classList.contains('is-start'),
      // 홈 화면(전화 다이얼러로 위장 중)일 때만 탭음(버튼소리1 고정) — 플레이 중엔 연타가 잦아
      // 타격음과 겹치므로 안 씀.
      onTap: () => { if (document.getElementById('game-screen').classList.contains('is-start')) MG.HitFx.uiTap(0); },
      onHomeAction: homeAction
    });
    laneControlsIsSmall = small;
    wireStartButton(); // 다이얼러 초록 버튼: 홈에서 탭=시작 / 꾹=종료 대기 (재생성된 새 버튼에 다시 배선)
    wireAlipunchStarButton(); // 알리 펀치 전용 별표 버튼(스킬 슬롯 2개 더) — small 이면 무해하게 no-op
    return true; // 실제로 다시 지었음
  }

  // V1372 C 사용자: 홈의 두더지팡 박스와 GO 버튼은 한 몸 — 어느 쪽을 눌러도 둘이 같이 눌림 효과
  (function () {
    const bar = document.getElementById('lane-button-bar');
    if (!bar) return;
    const isPair = (t) => t && t.closest && t.closest('[data-region="12"], .lane-button--call');
    bar.addEventListener('pointerdown', (e) => { if (document.getElementById('game-screen').classList.contains('is-start') && isPair(e.target)) bar.classList.add('mole-pressed'); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => document.addEventListener(ev, () => bar.classList.remove('mole-pressed')));
  })();
  function wireStartButton() {
    const btn = document.querySelector('#lane-button-bar .lane-button--call');
    if (!btn) return;
    const lbl = btn.querySelector('.lane-lbl');
    const isHome = () => document.getElementById('game-screen').classList.contains('is-start');
    let holdT = null, longFired = false;

    function setArmed(on) {
      armState.armed = on;
      clearTimeout(armState.revertT);
      btn.classList.toggle('lane-button--armed', on);
      if (lbl) lbl.textContent = I18N.t(on ? 'mole.start.armLabel' : 'mole.start.go');
      if (on) armState.revertT = setTimeout(() => setArmed(false), 3200);
    }
    setCallLabel = (mode) => {
      if (armState.armed) setArmed(false);
      if (lbl) lbl.textContent = I18N.t(mode === 'game' ? 'mole.start.callBtn' : 'mole.start.go');
    };

    // navLocked = 시작 인트로~카운트다운 구간. 이때는 아직 is-start 가 안 벗겨져서
    // isHome() 이 true 라, 초록버튼 길게누름이 "종료 대기"로 무장되는 버그가 있었다 → navLocked 도 배제.
    btn.addEventListener('pointerdown', () => {
      if (!isHome() || navLocked) return;
      longFired = false;
      holdT = setTimeout(() => {
        if (!isHome() || navLocked) return;
        longFired = true;
        setArmed(true);
        if (window.FGH.Settings.vibrate) window.FGH.Settings.vibrate();
      }, 600);
    });
    const cancelHold = () => clearTimeout(holdT);
    btn.addEventListener('pointercancel', cancelHold);
    btn.addEventListener('pointerleave', cancelHold);
    btn.addEventListener('pointerup', () => {
      if (!isHome() || navLocked) return;
      clearTimeout(holdT);
      if (longFired) { longFired = false; return; } // 방금 꾹 눌러 무장 → 이 up 은 무시
      if (armState.armed) { setArmed(false); showQuitDialog(); }
      // V1370 C 사용자 지정: 홈 시작 = 바로 게임이 아니라 두더지팡 안(라운드 지도)으로 — 옛 타이핑 설명 화면은 안 거침(지도의 시작은 원래 바로 시작)
      else beginGame(); // V1621 C: 라운드 지도 삭제 → 바로 시작
    });

    // 게임 중엔 이 코너(구멍 15 자리)가 "스킬 슬롯 2개"로 바뀐다 (캐논·특수망치, gs-laneskill). 홈에선 "시작" 버튼.
    // 껍데기 — 슬롯 스킬은 LANE_SKILLS 에 지정 (0 위 반원 · 1 아래 반원). 빈 슬롯 탭은 무동작(화면이동 X).
    if (!btn.querySelector('.lane-items')) {
      btn.appendChild(createLaneItemsBox(LANE_SKILLS, renderLaneItems));
      renderLaneItems();
    }
  }

  // 스킬 슬롯 카드 2장 DOM(탭 눌림/물결 + 실제 스킬 사용) — 통화버튼·알리펀치 별표버튼 공용.
  // slotsArr = LANE_SKILLS 또는 STAR_SKILLS(내용은 참조로 바로 조회 — 재생성 없이 mutate).
  function createLaneItemsBox(slotsArr, rerender) {
    const box = document.createElement('div');
    box.className = 'lane-items';
    box.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 2; i++) {
      const it = document.createElement('div');
      it.className = 'lane-item lane-item--empty';
      it.dataset.slot = String(i);
      const sweep = document.createElement('i');
      sweep.className = 'lane-item-sweep';
      it.appendChild(sweep);
      const icon = document.createElement('span');
      icon.className = 'lane-item-icon';
      it.appendChild(icon);
      let rippleFrame = 0;
      it.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        if (it.classList.contains('lane-item--empty')) return; // 빈 원은 누름 효과·진동 없음(사용자 지정 v740)
        it.classList.add('is-press');
        it.classList.remove('is-rip');
        cancelAnimationFrame(rippleFrame);
        rippleFrame = requestAnimationFrame(() => {
          rippleFrame = requestAnimationFrame(() => it.classList.add('is-rip'));
        });
        try { if (window.FGH.Settings.vibrate) window.FGH.Settings.vibrate(16); } catch (err) { /* 무시 */ }
      });
      const rel = () => it.classList.remove('is-press');
      it.addEventListener('pointerup', () => { rel(); useSkillSlot(slotsArr, i, rerender); });
      it.addEventListener('pointercancel', rel);
      it.addEventListener('pointerleave', rel);
      box.appendChild(it);
    }
    return box;
  }

  // 스킬 슬롯 2칸 (게임 중 우하단 코너, 통화버튼). null = 빈 칸. { id, icon } — icon = PNG 경로.
  // 실제 내용은 게임 시작 시 skills.js Loadout 스냅샷에서 채워진다(applySkillSlots 참고).
  const LANE_SKILLS = [null, null];
  function renderLaneItems() {
    const box = document.querySelector('#lane-button-bar .lane-button--call .lane-items');
    if (!box) return;
    box.querySelectorAll('.lane-item').forEach((el, i) => {
      const it = LANE_SKILLS[i];
      el.classList.toggle('lane-item--empty', !it);
      const iconEl = el.querySelector('.lane-item-icon');
      if (iconEl) iconEl.innerHTML = it ? '<img alt="" src="' + it.icon + '">' : '';
      renderSkillCount(el, it);
    });
  }
  // V2113 C 사용자: 아래 스킬 원 오른쪽에 남은 개수
  function renderSkillCount(el, it) {
    let c = el.querySelector('.lane-item-count');
    if (!it) { if (c) c.remove(); return; }
    if (!c) { c = document.createElement('b'); c.className = 'lane-item-count'; el.appendChild(c); }
    c.textContent = String(Math.max(0, MG.Skills.getQuantity(it.id) || 0));
  }

  // 알리 펀치 전용 "별표"(다이얼패드 실제 '✱' 키, 구멍12) — 스킬 슬롯 2칸 더(기획서 §8, 총 4개).
  // 통화버튼(구멍15)과 완전히 동일한 방식 — 다른 무기에선 CSS(.gs-alipunch 없음)로 원래 숫자키 그대로.
  const STAR_SKILLS = [null, null];
  function wireAlipunchStarButton() {
    const btn = document.querySelector('#lane-button-bar [data-region="12"]');
    if (!btn || btn.querySelector('.lane-items')) return;
    btn.appendChild(createLaneItemsBox(STAR_SKILLS, renderStarItems));
    renderStarItems();
  }
  function renderStarItems() {
    const box = document.querySelector('#lane-button-bar [data-region="12"] .lane-items');
    if (!box) return;
    box.querySelectorAll('.lane-item').forEach((el, i) => {
      const it = STAR_SKILLS[i];
      el.classList.toggle('lane-item--empty', !it);
      const iconEl = el.querySelector('.lane-item-icon');
      if (iconEl) iconEl.innerHTML = it ? '<img alt="" src="' + it.icon + '">' : '';
      renderSkillCount(el, it);
    });
  }

  // 게임 시작(fresh)에만 무기 Loadout 스냅샷을 확정(패시브는 여기서 소비까지 확정, §64).
  // 라운드 전환마다 다시 부르지 않음 — PLAYING 내내 이 스냅샷을 그대로 쓴다(§34).
  let skillSession = { weaponId: null, activeSkills: [], passiveApplied: [] };
  function skillSlotFor(id) {
    if (!id) return null;
    const s = MG.Skills.skillById(id);
    return s ? { id: id, icon: s.icon } : null;
  }
  // LANE_SKILLS(통화버튼 2칸) → STAR_SKILLS(알리펀치 별표 2칸 더) 순서로 채운다.
  function applySkillSlots(weaponId, laneSkillZone) {
    const ids = laneSkillZone ? skillSession.activeSkills : [];
    // V1403 C: 칸마다 원 1개 — 1번째 스킬=오른쪽 아래 칸, 2번째(킹 판취만)=✱ 칸.
    LANE_SKILLS[0] = skillSlotFor(ids[0]);
    LANE_SKILLS[1] = null;
    STAR_SKILLS[0] = skillSlotFor(ids[1]);
    STAR_SKILLS[1] = null;
    renderLaneItems();
    renderStarItems();
    renderPassiveHud();
  }
  // 현재 세션에 실제 적용된 패시브(§30~31) 배지 — 좌측 상단, 라운드 내내 유지.
  function renderPassiveHud() {
    const host = document.getElementById('skl-passive-hud');
    if (!host) return;
    host.innerHTML = '';
    (skillSession.passiveApplied || []).forEach((id) => {
      const s = MG.Skills.skillById(id);
      if (!s) return;
      const b = document.createElement('div');
      b.className = 'skl-passive-badge';
      b.innerHTML = '<img alt="" src="' + s.icon + '"><span></span>';
      b.querySelector('span').textContent = I18N.lang === 'en' ? s.nameEn : s.nameKo;
      host.appendChild(b);
    });
  }

  // 슬롯 탭 = 액티브 스킬 사용. 빈 슬롯 탭은 무동작(§ "빈 슬롯 탭=무동작"). 인트로/카운트다운·
  // 게임 종료 후에는 무시. 사용 성공 시 Inventory -1(§28), 0이 되면 슬롯 자동 비움(§33).
  function useSkillSlot(slotsArr, i, rerender) {
    if (!state || state.ended || state.introActive || (state.order && (state.paused || state.order.bonus))) return; // 보너스 게임에서는 스킬을 쓰지 않음
    const it = slotsArr[i];
    if (!it) return;
    if (it.id === 'shield' && (!run || run.shield)) return;
    const orderTarget = state.order && it.id === 'targeting' ? state.order.correctTargets()[0] : null;
    if (state.order && it.id === 'targeting' && !orderTarget) return;
    if (!MG.Skills.consumeOne(it.id)) return; // 수량 0 — 실패(음수 방지, §81)
    if (MG.Skills.getQuantity(it.id) <= 0) slotsArr[i] = null;
    rerender();
    runSkillEffect(it.id, orderTarget);
  }

  const AI_SKILL_MS = 10000; // 사용자: AI 스킬 10초
  const AI_HIT_GAP_MS = 90; // V1422 C 사용자: 빨리 쳐서 다 잡게(분신 망치가 겹친 타격을 받아줌)
  // AI 자동 공격 — 메인 루프가 매 프레임 호출. 진짜 타겟 하나를 골라 실제 탭과 같은 handleCell 로 친다(무기 연출·점수·콤보 동일).
  function tickAiSkill(now) {
    if (!state.aiUntil || now >= state.aiUntil || state.pausedByFever || state.feverEventActive) return;
    if (now < (state.aiNextAt || 0)) return;
    // 무적 중엔 해당 라운드의 방해물도 타격 가능(6라운드는 두더지). 폭탄은 계속 제외.
    const inv = alipunchInvincible();
    let live;
    if (state.order) live = state.order.correctTargets();
    else {
      const pops = state.scheduler.getActivePops();
      live = state.spawnPoints.filter((sp) => !state.quakePending?.has(sp.regionId) &&
        (liveTargetAt(sp.regionId, pops) || (inv && liveObstacleAt(sp.regionId, pops))));
    }
    if (!live.length) return;
    const sp = live[Math.floor(state.rng.next() * live.length)];
    state.aiNextAt = now + AI_HIT_GAP_MS;
    const bad = handleCell(sp.regionId, { source: 'ai' });
    if (sharedLaneControls && sharedLaneControls.flashAi) sharedLaneControls.flashAi(sp.regionId, bad);
  }
  // V2276 C 사용자 승인: 두더지팡 전용 효과음(놀이공원 느낌, review/make-mole-sfx.py) — 스킬·콤보·황금 두더지·미션·러시
  let moleSfxPlayer = null;
  function moleSfx() { return moleSfxPlayer = moleSfxPlayer || MG.GameSfx('audio/mole-sfx-v2276.mp3', {shield:[0.05,0.5],ai:[0.63,0.553],targeting:[1.263,0.517],combo10:[1.86,0.428],combo20:[2.368,0.515],combo30:[2.962,0.767],golden:[3.81,0.79],mission:[4.679,0.996],rush:[5.755,0.743]}, { bus: ctx => MG.HitFx.effectBus(ctx) }); }
  // 사용자: 10콤보마다 소리(40·50·60…은 30콤보 소리를 반음씩 높여서). 콤보가 2씩 올라 딱 10단위를 건너뛰어도 남
  function comboCheer(board) {
    const step = Math.floor(run.combo.combo / 10), before = run.comboStep || 0;
    run.comboStep = step;
    if (step <= before) return;
    moleSfx().play('combo' + Math.min(30, step * 10), .8, 0, Math.pow(2, Math.min(7, Math.max(0, step - 3)) / 12));
    if (step <= 3) MG.HitFx.skillWord(board, step * 10 + ' COMBO! ×' + comboTier(step * 10));
  }
  function runSkillEffect(id, orderTarget) {
    moleSfx().play(id, .85);
    if (id === 'targeting') { activateTargeting(orderTarget); return; }
    // V1405 C 사용자: AI = 20초 동안 자동 공격, 남은 시간은 다이얼패드 가운데 카운트다운(킹 판취 무적처럼).
    if (id === 'ai' && state) { state.aiUntil = performance.now() + AI_SKILL_MS; state.aiNextAt = 0; return; }
    if (id === 'shield' && run) { run.shield = 'skill'; updateShieldHud(); }
    const board = document.getElementById('mole-board');
    const skill = MG.Skills.skillById(id);
    if (board && skill) MG.HitFx.skillWord(board, I18N.lang === 'en' ? skill.nameEn : skill.nameKo);
  }

  // 타겟팅 실제 게임 연출(§54~59): 실제 버튼보드의 살아있는 두더지 하나를 골라 타겟 영역
  // 강조 + 조준 아이콘 표시 → 그 두더지를 실제로 처치(하드코딩된 화면 중앙 좌표 아님, §59).
  function activateTargeting(orderTarget) {
    if (!state || state.ended) return;
    const board = document.getElementById('mole-board');
    // V1405 C 사용자 '타겟팅 쓸 때 콤보 깨지면 안 됨': 역할반전 라운드(두더지=방해물)에서 두더지를 잡아 콤보가 깨졌다 →
    // 이 라운드의 '진짜 타겟'(effectiveHitType 'mole')만 고름. 폭탄 든 두더지·가라앉는 중 제외.
    const live = state.order ? [] : state.spawnPoints.filter((sp) => liveTargetAt(sp.regionId));
    const pick = state.order ? orderTarget : live.length ? live[Math.floor(state.rng.next() * live.length)] : null;
    if (state.order && !pick) return;
    const sp = pick || state.spawnPoints[Math.floor(state.rng.next() * state.spawnPoints.length)];
    if (!sp || !board) return;
    // 매 프레임 실제 hot-mole 상태를 덮어쓰는 setCellHot(§ "hot 표시") 대신, 독립된 클래스로
    // 강조(§55) — 그래야 targeting 하이라이트가 다음 프레임에 바로 지워지지 않는다.
    const cellBtn = document.querySelector('#lane-button-bar [data-region="' + sp.regionId + '"]');
    if (cellBtn) {
      cellBtn.classList.add('lane-target-hot');
      setTimeout(() => cellBtn.classList.remove('lane-target-hot'), 900);
    }
    // V1405 C 사용자 '타겟팅 쓸 때 콤보 깨지면 안 됨': 조준 중(초록 강조 0.9초) 그 구멍을 눌러도 헛방 아님 — 그동안 탭 무시.
    // 타격은 타겟팅이 처리(아래 0.5초 뒤 처치). 강조가 남아 있는데 두더지가 이미 사라져 빈 구멍 헛방으로 콤보 깨지던 것.
    if (pick && !state.order) {
      const tgState = state;
      if (!tgState.quakePending) tgState.quakePending = new Set();
      tgState.quakePending.add(sp.regionId);
      setTimeout(() => { if (tgState.quakePending) tgState.quakePending.delete(sp.regionId); }, 950);
    }
    MG.HitFx.targetLock(board, sp.x, sp.y, 'assets/skills/targeting-v1403.png');
    if (state.order) { orderHandleCell(sp.regionId); return; }
    if (!pick) return; // 타격할 두더지 없음 — 시각 연출만
    // V1405 C 사용자 '아주 빠르게 누르면 콤보 깨짐': 0.5초 뒤에 처치 판정하던 사이 고른 두더지가 시간초과로 숨어 콤보가 깨졌다
    // (그 구멍 탭은 무시 중이라 막을 수도 없음) → 고른 순간 바로 처치 판정(숨을 수 없게), 점수·연출만 0.5초 뒤.
    // quake:true 재사용 — 쿨다운/헛방 게이트를 통과하고(자동타격) 다타 두더지도 한번에 소탕(확정 처치).
    const res = state.scheduler.resolveRegion(sp.regionId, { targeting: true, quake: true });
    if (!res.length || res.every((r) => r.ignored)) return;
    const tgState = state;
    setTimeout(() => {
      if (state !== tgState || !state || state.ended) return;
      onHammerImpact(sp.x, sp.y, res, { noHitstop: true });
    }, 500);
  }

  function showQuitDialog() {
    const v = document.createElement('div');
    v.className = 'ad-overlay';
    v.innerHTML = '<div class="ad-overlay-card quit-card">' +
      '<div class="quit-title">' + I18N.t('mole.quit.title') + '</div>' +
      '<div class="quit-btns">' +
      '<button type="button" class="quit-yes" data-q="yes">' + I18N.t('mole.quit.yes') + '</button>' +
      '<button type="button" data-q="no">' + I18N.t('mole.quit.no') + '</button></div></div>';
    document.body.appendChild(v);
    v.querySelector('[data-q="no"]').addEventListener('click', () => v.remove());
    v.querySelector('[data-q="yes"]').addEventListener('click', () => { v.remove(); exitApp(); });
  }

  function exitApp() {
    // 라운드 전환과 같은 커튼이 닫히며 종료 (사용자 요청).
    const ri = document.getElementById('round-intro-overlay');
    ri.querySelector('.round-intro-title').textContent = '';
    ri.querySelector('.round-intro-count').textContent = '';
    const bye = document.getElementById('bye-msg');
    if (bye) { bye.hidden = true; bye.textContent = ''; }
    ri.classList.add('is-opening', 'is-bye'); // is-bye = 불투명 배경(뒤 밤하늘 안 비치게)
    ri.hidden = false;
    setHammerLayerVisible(false);
    // display:none → 표시 직후엔 transition 시작점이 안 잡힌다. 열린 상태를
    // 두 프레임 렌더한 뒤 클래스를 빼야 커튼이 가운데로 닫히는 게 애니메이션된다.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => { ri.classList.remove('is-opening'); });
    });
    // 실제 종료 시도. window.close() 는 스크립트로 연 창에서만 동작 —
    // 일반 브라우저 탭·홈화면 PWA 에선 무시된다(진짜 종료는 Phase 2 네이티브 래퍼: Capacitor App.exitApp).
    setTimeout(() => { try { window.close(); } catch (e) { /* 무시 */ } }, 300);
    // 안 닫혔으면 정체불명 화면 대신 안내 — 탭하면 다시 열림.
    setTimeout(() => {
      if (document.hidden || !bye) return;
      bye.textContent = I18N.t('mole.quit.done');
      bye.hidden = false;
      bye.onclick = () => {
        window.FGH.revealWithWipe(ri, () => showStartScreenNow({ skipFlash: true, keepRoundIntroDuringWipe: true }), () => {
          ri.hidden = true;
          ri.classList.remove('is-bye');
          bye.hidden = true;
          bye.textContent = '';
          bye.onclick = null;
        });
      };
    }, 650);
  }

  function showNoHeartModal() {
    const v = document.createElement('div');
    v.className = 'ad-overlay';
    v.innerHTML = '<div class="ad-overlay-card"><div class="nh-title">' + I18N.t('mole.more.noHearts') + '</div>' +
      '<div class="nh-btns">' +
      '<button type="button" data-nh="ad">' + I18N.t('mole.shop.watchHeart') + '</button>' +
      '<button type="button" data-nh="shop">' + I18N.t('mole.more.shop') + '</button>' +
      '<button type="button" data-nh="close">' + I18N.t('mole.common.close') + '</button></div></div>';
    document.body.appendChild(v);
    v.querySelector('[data-nh="ad"]').addEventListener('click', () => {
      v.remove();
      MG.Ads.rewarded().then((ok) => {
        if (!ok) return;
        MG.Economy.addHearts(1);
        refreshBoardStats();
        home3d?.refreshHud?.();
      });
    });
    v.querySelector('[data-nh="shop"]').addEventListener('click', () => { v.remove(); openMore('shop-screen'); });
    v.querySelector('[data-nh="close"]').addEventListener('click', () => v.remove());
  }


  // 화면 전환 플래시(더보기↔홈, 게임종료→홈) — 보라/진한노랑 랜덤. 누른 버튼 위치에서
  // 터져나가는 것처럼 origin 을 그 버튼 중심으로 잡는다(originEl 없으면 화면 중앙).
  const FLASH_DELAY_MS = 100; // 광선이 화면을 덮는 시점(22% 키프레임)에 맞춰 실제 화면 전환
  function screenFlash(originEl) {
    var el = document.getElementById('screen-flash-fx');
    if (!el) return;
    var r = originEl && originEl.getBoundingClientRect ? originEl.getBoundingClientRect() : null;
    var ox = r ? ((r.left + r.width / 2) / window.innerWidth * 100) : 50;
    var oy = r ? ((r.top + r.height / 2) / window.innerHeight * 100) : 50;
    el.style.setProperty('--fx-x', ox + '%');
    el.style.setProperty('--fx-y', oy + '%');
    el.classList.remove('is-on', 'fx-violet', 'fx-gold');
    void el.offsetWidth;
    el.classList.add(Math.random() < 0.5 ? 'fx-violet' : 'fx-gold');
    el.classList.add('is-on');
  }

  // 책장 넘기듯 전환 — 이어가기(더보기→게임화면)에서 정상 작동 확인된 방식 그대로,
  // 다른 전환에도 동일하게 적용(mole-board 를 가리지 않음 — 그게 핵심 차이였음).
  // mole-board 처럼 여러 방향(게임↔더보기)에서 재사용되는 요소는, 열자마자 바로
  // 닫는 식으로 빠르게 연타하면 이전 호출의 "숨기기" 타이머가 나중에 잘못 발동해
  // 방금 보여준 걸 다시 숨겨버릴 수 있다 — 요소별로 대기 중인 타이머를 취소한다.
  // ⚠️책장 넘기는 3D 플립 연출은 완전히 삭제됨(사용자 지정 — 위/아래 전부 없애라).
  // 실기기에서 다이얼패드가 같이 비어버리는 버그가 반복돼 원인 격리 시도도 실패 — 전환은
  // 그냥 즉시 스위치(무연출)로 통일.
  function flipSwap(outEl, inEl) {
    if (!outEl || !inEl || outEl === inEl) return;
    outEl.hidden = true;
    inEl.hidden = false;
  }

  // V1156: immediate navigation keeps selection and panel in sync.
  // V1561 C 사용자: 화면 전환 — 뿅망치가 가운데를 게임처럼 쾅 → 구름이 퍼져 덮고, 덮인 동안 화면 열기·그림 준비,
  // 준비되면 구름이 흩어지며 창이 통 튀어나옴. 그림이 따로따로 뜨거나 빈 판이 보이지 않게.
  const COVER_SCREENS = new Set(['shop-screen', 'daily-screen', 'quest-screen', 'score-screen', 'mailbox-screen']); /* V1637 C 사용자: 설정은 화면 전환 없음 */
  let lastTap = null;
  document.addEventListener('pointerdown', (e) => { lastTap = { x: e.clientX, y: e.clientY }; }, true);
  // 전환 중 연타 잠금. 이미지 준비가 끝나면 해제한다.
  const FULL_SCREEN_BOARD_PANELS = new Set(['score-screen', 'daily-screen', 'quest-screen']);
  let coverBusy = 0;
  // V2313 C 사용자 "통일": 화면이 통째로 바뀌는 곳(상점·게시판·랭킹·모든 게임)은 모두 두더지팡 시작과 같은 네 가지 색 띠.
  // 덮인 동안 화면을 열고, 그림 준비가 0.4초를 넘으면 띠 위에 바코드 로딩 창. scr 없음 = 제 로딩 창을 가진 게임.
  // V2318 C 사용자 "3색이 유지되게": open 이 약속(Promise)을 돌려주면 그 게임 준비가 끝날 때까지 띠를 걷지 않음.
  function coverOpen(scr, open, loadingId) {
    if (!Element.prototype.animate) { open(); return; }
    const busyId = ++coverBusy; window.__coverBusy = true;
    const host = document.createElement('div'); host.className = 'screen-cover'; document.body.appendChild(host); // 투명 판: 전환 중 뒤 화면 눌림 막기
    let opened = false, loading = null, shownAt = 0, timer = 0;
    const waiting = () => {
      if (!opened || (scr && scr.classList.contains('asset-preparing'))) return true;
      clearTimeout(timer);
      if (loading && performance.now() - shownAt < 500) return true; // 로딩 창이 번쩍하고 사라지지 않게
      loading?.remove();
      return false;
    };
    MG.ShapeTransition.run(1, () => {
      if (scr || loadingId) timer = setTimeout(() => { loading = entryLoading(loadingId || scr.id); shownAt = performance.now(); }, 400);
      // 띠가 다 덮인 장면을 실제로 그린 뒤에 화면을 연다(리듬팡 타입 선택 선노출 방지).
      requestAnimationFrame(() => requestAnimationFrame(() => { let ready; try { ready = open(); } finally { if (ready?.then) ready.then(() => { opened = true; }, () => { opened = true; }); else opened = true; } }));
    }, null, () => { host.remove(); if (coverBusy === busyId) window.__coverBusy = false; }, waiting);
  }
  function entryLoading(screenId) {
    const loading = document.createElement('div');
    loading.id = 'screen-entry-loading'; loading.className = 'ppc-overlay'; loading.dataset.screen = screenId;
    loading.setAttribute('role', 'status');
    const panel = document.createElement('div'); panel.className = 'ppc-dialog ppc-dialog--loading';
    const title = document.createElement('h2'); title.textContent = I18N.lang === 'ko' ? '로딩 중' : 'Loading';
    const bar = document.createElement('div'); bar.className = 'ppc-loading-bar'; bar.setAttribute('aria-hidden', 'true');
    panel.append(title, bar); loading.append(panel); document.body.append(loading);
    return loading;
  }
  function openMore(sub, originEl) {
    if (COVER_SCREENS.has(sub) && !openMore.covering) {
      if (window.__coverBusy) return false; // 전환 중 연타 무시
      coverOpen(document.getElementById(sub), () => { openMore.covering = true; try { openMore(sub, originEl); } finally { openMore.covering = false; } });
      return;
    }
    var isStart = document.getElementById('game-screen').classList.contains('is-start');
    var outEl = document.getElementById('mole-board');
    // V1357 C: 버튼판 말고 다른 곳(알림 팝업 등)에서 열어도 화면 상태(시작버튼 투명 등)가 맞게
    const navOf = { 'shop-screen': 'shop', 'mailbox-screen': 'mail', 'settings-screen': 'settings', 'inventory-screen': 'inventory' }[sub];
    if (navOf && sharedLaneControls) sharedLaneControls.setActiveNav(navOf);
    openMoreNow(sub); // more-menu 내용 준비(hidden=false 는 flipSwap 이 처리)
    if (!FULL_SCREEN_BOARD_PANELS.has(sub)) flipSwap(outEl, document.getElementById('more-menu'));
    // #mole-board(aspect-ratio 로 고정폭 유지) 가 빈 채로 자기 자리를 계속 차지해 more-menu 가
    // 그 아래로 밀려나고 다이얼패드가 화면 밖으로 밀려나는 버그가 생김. #mole-board 자체도
    // 같이 숨겨 그 자리를 비운다(홈 화면 진입 때만 — 실제 플레이 중 더보기는 게임판을 유지).
    if (isStart) document.getElementById('mole-board').hidden = true;
  }
  function openMoreNow(sub) {
    // 백스톱: 시작 인트로(챕터 타이핑) 도중 어떻게든 메뉴가 열리면 대기 중이던 라운드 시작을
    // 취소하고 깨끗한 "더보기"만 연다. (평소엔 아래 navLock 으로 ⊞ 자체가 이 시간엔 안 먹힘.)

    // 진행 중이던 게임이 있으면(직접 일시정지했든 아니든) 상단 = "‹ 이어하기" + 칩 잠금.
    var resumable = !!(state && !state.ended);
    // 플레이 중(일시정지 아님)에 열면 게임을 멈춘다 (닫을 때 자동 재개).
    if (resumable && !state.introActive && !state.paused) {
      state.paused = true;
      state.pausedByMenu = true;
      setHammerTargetRims(new Set());
    }
    var mm = document.getElementById('more-menu');
    mm.classList.toggle('mm-paused', resumable);
    mm.hidden = false;
    // 실제 진행 중이던 라운드를 멈추고 여는 경우만 브금 정지 — 홈에서 상점/아이템 등
    // 화면을 왔다갔다할 땐 브금이 끊기지 않고 계속 유지되어야 함(사용자 지정).
    if (resumable) stopBgm();
    if (moreMenu) moreMenu.refresh();
    if (sub) {
      screenNav.show(sub);
      if (sub === 'shop-screen' && shop) shop.show();
      if (sub === 'daily-screen' && daily) daily.show();
      if (sub === 'workshop-screen' && workshop) workshop.show();
      if (sub === 'score-screen' && scoreScreen) scoreScreen.show();
      if (sub === 'settings-screen' && settingsScreen) settingsScreen.show();
      if (sub === 'inventory-screen' && inventoryScreen) inventoryScreen.show();
      if (sub === 'light-popup') refreshLightPopup();
      if (sub === 'quest-screen' && window.__questScreen) window.__questScreen.show();
      if (sub === 'mailbox-screen' && window.__mailbox) window.__mailbox.show();
      // V1561 C 사용자: 화면 그림이 따로따로 뜨지 않게 — 다 준비되면 한 번에 보여줌(광산지도는 자체 준비 장치)
      revealOrBands(document.getElementById(sub), openMore.covering);
      // Legacy glitch-entry routes now use a diagonal wipe; covered/popup entries keep their own reveal.
      if (!openMore.covering && !document.getElementById(sub).hasAttribute('data-reveal-pop') && sub !== 'shop-screen' && ['score-screen', 'daily-screen', 'workshop-screen', 'shop-screen', 'inventory-screen', 'quest-screen', 'mailbox-screen', 'settings-screen'].indexOf(sub) >= 0) {
        const gs = document.getElementById(sub);
        gs.classList.remove('diagonal-wipe-in'); void gs.offsetWidth; gs.classList.add('diagonal-wipe-in');
        setTimeout(() => gs.classList.remove('diagonal-wipe-in'), 420);
      }
    }
  }
  function closeMore() {
    var mm = document.getElementById('more-menu');
    // 진행 중이던 게임이 있으면 그대로 더보기만 닫고, 없으면 대화 화면 — 이 경우
    // more-menu 를 여기서 먼저 숨기지 않는다(showStartScreenNow 가 플래시 시점에 맞춰 처리).
    if (!state) { showStartScreen(); return; }
    screenNav.reset();
    if (sharedLaneControls) sharedLaneControls.setActiveNav(null); // 더보기 닫음 — 확대된 네비 버튼 원위치
    flipSwap(mm, document.getElementById('mole-board')); // 이어가기 → 게임화면
    mm.classList.remove('mm-paused');
    if (!state.ended && !state.introActive) playScreenBgm('game');

    // 열 때 멈춘 게임이면 재개.
    if (state.pausedByMenu) {
      state.paused = false;
      state.pausedByMenu = false;
      lastTime = performance.now();
    }
  }

  // ---------- 시작 화면 ----------
  // 리듬팡(v807) — 전체화면, 홈 BGM 멈추고 리듬팡 곡 재생. 닫으면 홈 BGM 복귀.
  let rhythm = null;
  // V1561 C 사용자: 화면 그림이 다 준비되면 한 번에. 준비가 0.12초 넘게 걸리면 광산지도처럼 띠 전환 화면으로 덮고 기다렸다가 걷음
  function revealOrBands(scr, covered) {
    if (!scr || !window.MoleAssetLoader || !window.MoleAssetLoader.revealWhenReady) return;
    window.MoleAssetLoader.revealWhenReady(scr);
    if (covered) return; // 원 덮개가 이미 덮고 기다림
    if (['settings-screen', 'inventory-screen', 'workshop-screen'].includes(scr.id)) return; /* 팝업/강화 진입은 앞을 덮는 전환 효과 없음 */
    setTimeout(() => {
      if (scr.classList.contains('asset-preparing') && MG.ShapeTransition) MG.ShapeTransition.run(1, () => {}, null, null, () => scr.classList.contains('asset-preparing'));
    }, 120);
  }
  function returnFeatureToPlaza(outgoing, cleanup) {
    window.FGH.revealWithWipe(outgoing, () => home3d?.homeShown(), cleanup);
  }

  function returnNeonToPlaza(outgoing, cleanup) {
    window.FGH.revealWithWipe(outgoing, () => {
      if (home3d) return new Promise(resolve => home3d.homeShown({ onFrame: resolve }));
    }, cleanup);
  }
  function finishFeatureReturn() {
    playScreenBgm('home');
    refreshBoardStats();
  }
  function openRhythm() {
    if (!openRhythm.covering) {
      if (window.__coverBusy) return;
      coverOpen(document.getElementById('rhythm-screen'), () => { openRhythm.covering = true; try { openRhythm(); } finally { openRhythm.covering = false; } });
      return;
    }
    const el = document.getElementById('rhythm-screen');
    const gameScreen = document.getElementById('game-screen');
    const hinge = document.getElementById('fold-hinge');
    if (gameScreen) gameScreen.classList.add('hinge-hidden-by-nav');
    if (hinge) hinge.style.visibility = 'hidden';
    // v840(사용자 지정): 리듬팡 진입·홈 복귀도 글리치
    if (!rhythm) rhythm = window.__rhythm = MG.Rhythm.create({
      root: el,
      onEntryMusic: setRhythmEntryBgm,
      onClose: (why, cleanup) => {
        returnFeatureToPlaza(el, () => {
          el.hidden = true;
          if (cleanup) cleanup();
          if (gameScreen) gameScreen.classList.remove('hinge-hidden-by-nav');
          if (hinge) hinge.style.visibility = gameScreen && gameScreen.classList.contains('is-start') ? 'visible' : 'hidden';
          finishFeatureReturn();
        });
      }
    });
    stopBgm();
    const ready = rhythm.open();
    const reveal = window.MoleAssetLoader?.revealWhenReady(el) ?? ready;
    Promise.resolve(reveal).finally(() => {
      // V2131 C 사용자: 리듬팡 진입 음악은 로딩이 끝나 두더지가 나올 때부터
      if (!el.hidden) setRhythmEntryBgm(true);
    }).catch((error) => console.warn('Rhythm Pang entry assets unavailable', error));
  }
  function showStartScreen(opts) {
    const id = screenNav?.current() || 'more-menu';
    const outgoing = document.getElementById(id);
    if (outgoing && !outgoing.hidden) {
      /* V2249 C 사용자: 광장 위 팝업(보관함·설정·상점)을 닫을 땐 리듬팡처럼 가벼운 길 — 처음 화면 전체를 새로 세우지 않고 광장만 다시 보이게(네온 복귀와 같은 방식) */
      if (['inventory-screen', 'settings-screen', 'shop-screen'].includes(id) && !state && !gameStarting && !moleEntry && home3d && document.getElementById('game-screen').classList.contains('is-start')) {
        const backToPlaza = () => {
          if (screenNav) screenNav.reset(outgoing);
          const mm = document.getElementById('more-menu');
          if (mm && mm !== outgoing) mm.hidden = true;
          document.getElementById('mole-board').hidden = false; /* V2250 C 사용자: 팝업 열 때(openMore) 숨긴 게임판을 다시 켬 — 빠지면 다음 두더지 게임 판이 빈 화면 */
          if (sharedLaneControls) sharedLaneControls.setActiveNav('home');
          if (!/\/bgm-home-\d/.test(currentBgm)) playScreenBgm('home');
          refreshBoardStats();
          /* V2250 C 사용자: 옷 바꾸고 닫으면 파란 화면 — 휴대폰은 광장 새로 띄우기가 2초 넘게 걸림 → 첫 장면까지 기다림(최대 8초) */
          return new Promise((resolve) => { const t = setTimeout(resolve, 8000); home3d.homeShown({ onFrame: () => { clearTimeout(t); resolve(); } }); });
        };
        /* V2321 C 사용자: 옷 바꾸고 X → 느리고 그림이 먼저 사라짐. 광장을 새로 띄워야 할 때는 게임 들어갈 때처럼 누르자마자 색 띠로 덮고, 길면 로딩 창 */
        if (home3d.rebuildPending()) { if (!window.__coverBusy) coverOpen(null, () => { outgoing.hidden = true; return home3d.redressed().then(backToPlaza); }, 'plaza'); return; }
        window.FGH.revealWithWipe(outgoing, backToPlaza, () => { outgoing.hidden = true; });
        return;
      }
      /* V2248 C 사용자: 보관함에서 옷 바꾸고 닫을 때 하늘색 화면 — 광장을 새로 띄우는 중에 대각선 전환이 먼저 펼쳐짐 → 광장 첫 장면 뒤에 펼침(네온 복귀와 같게, 최대 2초) */
      window.FGH.revealWithWipe(outgoing,
        () => new Promise((resolve) => { const t = setTimeout(resolve, 2000); showStartScreenNow({ ...opts, outgoing, onFrame: () => { clearTimeout(t); resolve(); } }); }),
        () => { outgoing.hidden = true; });
      return;
    }
    showStartScreenNow(opts);
  }
  function showStartScreenNow(opts) {
    const leavingMoleGame = !!(state || gameStarting || moleEntry);
    closeMoleEntry(opts?.keepEntryDuringWipe);
    unmountFeverField();
    document.getElementById('game-screen').classList.remove('fever-hammer-parked','fever-field-active');
    const feverBar=document.getElementById('lane-button-bar');
    if(feverBar){feverBar.style.transform='';feverBar.style.transition='';feverBar.querySelectorAll('.lane-button').forEach(b=>b.style.visibility='')}
    if (leavingMoleGame) {
      MG.ClayRoundOne?.dispose();
      MG.MoleSprites.releasePreload();
      releaseMoleAudio();
      MG.GameGuide?.close?.();
      document.getElementById('game-screen').classList.remove('gs-rush');
      document.querySelectorAll('#mole-board [class^="hit-fx-"], .fx-top, .hit-fx-smoke--top, .fever-embers').forEach(el => el.remove());
    }
    orderHudUnmount();
    document.getElementById('game-screen').classList.remove('gs-intro');
    sessionGen++; // 진행 중이던 카운트다운/자동진행 타이머 무효화
    gameStarting = false;
    setNavLock(false);
    // 홈 화면 자체가 "홈" 탭이 선택된 상태 — 홈 아이콘은 항시 확대 유지(사용자 지정), 다른
    // 네비를 열면 그쪽이 확대되며 홈은 자동으로 원래 크기로 돌아감(같은 setActiveNav 토글).
    if (sharedLaneControls) sharedLaneControls.setActiveNav('home');
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    if (sharedPopElements) sharedPopElements.clear();
    if (state && state.holeLayer) state.holeLayer.clear();
    if (state && state.laneHammer) state.laneHammer.clear();
    if (leavingMoleGame) {
      MG.GameCannonModel?.releaseGPU();
      MG.GameHammerModels?.releaseGPU();
    }
    resetHot();
    clearInvincibleFx();
    state = null;
    run = null;
    // 홈 화면 = 항상 기존 16버튼 다이얼러(불변, 사용자 지정). 직전 라운드가 챕터1~3(9버튼)
    // 이었다면 여기서 다시 지어짐 — 버튼보드 자체는 항시 고정이라 무연출로 조용히 전환(사용자 지정).
    ensureLaneControlsForChapter(false);
    if (sharedLaneControls) sharedLaneControls.setGameTextless(false);
    // 홈 BGM(6곡, 사용자 지정 신규) — 접속 시 1번 고정, 이후 순서대로 진행 후 반복.
    // 단, 최초 부팅 직후(스플래시/인트로가 아직 화면을 덮고 있는 동안)엔 재생을 미룬다(사용자
    // 지정 — "브금은 인트로에 안 나오고 홈화면 진입하면 나오게"). index.html 이 인트로/스플래시가
    // 실제로 사라지는 시점에 window.FGH.startHomeBgm() 을 불러 시작한다.
    // 상점/아이템 등에서 홈으로 돌아올 때 홈 브금이 이미 재생 중이면 재호출하지 않는다 —
    // playScreenBgm('home') 은 매번 호출 시 다음 곡으로 넘어가버려서, 안 건드리면 원래
    // 이어질 곡이 화면 전환마다 계속 스킵되는 문제였음(사용자 지정 — 브금은 화면 전환과 무관하게 유지).
    if (!(opts && opts.deferBgm) && (leavingMoleGame || !/\/bgm-home-\d/.test(currentBgm))) playScreenBgm('home');
    if (!opts?.keepResultDuringWipe) hideMoleResult();
    hideFeverResult();
    const ri = document.getElementById('round-intro-overlay');
    if (!opts?.keepRoundIntroDuringWipe) {
      ri.hidden = true;
      ri.classList.remove('is-opening', 'is-bye');
      const byeEl = document.getElementById('bye-msg');
      if (byeEl) { byeEl.hidden = true; byeEl.textContent = ''; byeEl.onclick = null; }
    }

    setHammerLayerVisible(true);
    // 렌더링되지 않는다(키패드만 보이는 버그의 원인이었음).
    document.getElementById('mole-board').hidden = false;
    document.getElementById('game-screen').classList.add('is-start');
    setCallLabel('home'); // 홈: 초록 버튼 "시작" (빨간 대기 상태였으면 해제)
    if (screenNav) screenNav.reset(opts?.outgoing);
    const mm = document.getElementById('more-menu');
    if (mm && mm !== opts?.outgoing) mm.hidden = true;

    refreshChapterNav();
    refreshBoardStats();
    maybeShowStartCoach();
    if (home3d) home3d.homeShown({ returnToArcade: opts?.returnToArcade, onFrame: opts?.onFrame });
    else opts?.onFrame?.();
  }

  // 라운드 표시(홈화면, 2026-09-27) — 원 8개(현재 라이트의 A/N/P 접두사 + 라운드번호),
  // 현재 라운드 글로우 + 해금 안 된 라운드 dim. mole.chapter 를 설정.
  function refreshChapterNav() {
    const light = currentLight(), max = MG.Progress.maxChapterFor(light);
    if (currentChapter() > max) setChapter(max);
  }

  function maybeShowStartCoach() {
    const coach = document.querySelector('[data-start-coach]');
    if (!coach || localStorage.getItem('mole.startCoachSeen') === '1') return;
    localStorage.setItem('mole.startCoachSeen', '1');
    setTimeout(() => {
      if (!document.getElementById('game-screen').classList.contains('is-start')) return;
      coach.classList.add('is-on');
      const hide = () => coach.classList.remove('is-on');
      setTimeout(hide, 6000);
      document.addEventListener('pointerdown', hide, { once: true });
    }, 1400);
  }

  // ---------- 라운드 시작 ----------
  // opts.fresh: true면 콤보·점수·목숨을 리셋 (시작 버튼/다시하기).
  //             없으면 자동 다음 라운드로 보고 그대로 이어간다.
  function syncEnhancementVisuals(weapon) {
    const ws = MG.Workshop, screen = document.getElementById('game-screen');
    if (!ws || !screen) return;
    const weaponLevel = weapon === 'hammer' ? 0 : ws.weaponLevel(weapon);
    // V1536 C 사용자: 코스튬 강화는 게임 두더지와 무관 — 게임 화면에는 무기 강화만 반영.
    screen.classList.toggle('gs-weapon-enhanced', weaponLevel > 0);
    screen.dataset.weaponLevel = String(weaponLevel);
    screen.style.setProperty('--weapon-enh', ws.GLOW[weaponLevel] || 'transparent');
    // Alpha-preserving tint keeps the original shading and animation frames.
    if (!document.getElementById('game-enhance-filters')) {
      const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
      svg.id = 'game-enhance-filters'; svg.setAttribute('aria-hidden', 'true');
      svg.style.cssText = 'position:absolute;width:0;height:0;pointer-events:none';
      const defs = document.createElementNS(ns, 'defs'); svg.appendChild(defs);
      ws.GLOW.slice(1).forEach((hex, index) => {
        const filter = document.createElementNS(ns, 'filter'), matrix = document.createElementNS(ns, 'feColorMatrix');
        filter.id = 'game-enhance-tint-' + (index + 1);
        filter.setAttribute('color-interpolation-filters', 'sRGB');
        matrix.setAttribute('type', 'matrix');
        const rgb = [1, 3, 5].map(offset => parseInt(hex.slice(offset, offset + 2), 16) / 255);
        matrix.setAttribute('values', rgb.map(c => [.2126 * .75 * c, .7152 * .75 * c, .0722 * .75 * c, 0, .25 * c].join(' ')).join(' ') + ' 0 0 0 1 0');
        filter.appendChild(matrix); defs.appendChild(filter);
        function selective(id, mask, tint, gold) {
          const f = document.createElementNS(ns, 'filter');
          f.id = id; f.setAttribute('color-interpolation-filters', 'sRGB');
          f.innerHTML = '<feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ' + mask + '" result="mask"/>' +
            (gold ? '<feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -4 -4 -4 0 1" result="dark"/><feComposite in="mask" in2="dark" operator="arithmetic" k2="1" k3="1" result="mask"/>' : '') +
            (id.indexOf('glove') >= 0 ? '<feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -2.5 3 3 0 -.8" result="white"/><feComposite in="mask" in2="white" operator="out" result="mask"/>' : '') +
            '<feColorMatrix in="SourceGraphic" type="matrix" values="' + tint + '" result="tint"/>' +
            (gold ? '<feComponentTransfer in="tint" result="tint"><feFuncR type="table" tableValues=".16 .70 .95 1 1"/><feFuncG type="table" tableValues=".07 .43 .72 .91 .98"/><feFuncB type="table" tableValues=".01 .05 .18 .50 .85"/></feComponentTransfer>' : '') +
            (id.indexOf('glove') >= 0 ? '<feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 6 -3 -3 0 -.06" result="red-edge"/><feComponentTransfer in="red-edge" result="red-edge"><feFuncA type="linear" slope="100" intercept="-2"/></feComponentTransfer><feColorMatrix in="SourceGraphic" type="saturate" values="0" result="neutral"/><feComposite in="neutral" in2="red-edge" operator="in" result="neutral-red"/><feComposite in="SourceGraphic" in2="red-edge" operator="out" result="non-red"/><feComposite in="neutral-red" in2="non-red" operator="arithmetic" k2="1" k3="1" result="base"/>' : '') +
            '<feComposite in="tint" in2="mask" operator="in" result="colored"/><feComposite in="' + (id.indexOf('glove') >= 0 ? 'base' : 'SourceGraphic') + '" in2="mask" operator="out" result="original"/><feComposite in="colored" in2="original" operator="arithmetic" k2="1" k3="1"/>';
          defs.appendChild(f);
        }
        const redTint = rgb.map(c => [c, 0, 0, 0, 0].join(' ')).join(' ') + ' 0 0 0 1 0';
        const blueTint = rgb.map(c => [0, 0, c, 0, 0].join(' ')).join(' ') + ' 0 0 0 1 0';
        selective('game-enhance-glove-' + (index + 1), '6 -3 -3 0 -.06', redTint);
        selective('game-enhance-lightning-' + (index + 1), '-2 -2 4 0 -.06', blueTint);
        if (index === 0) selective('game-enhance-glove-gold', '6 -3 -3 0 -.06', '.2126 .7152 .0722 0 0 .2126 .7152 .0722 0 0 .2126 .7152 .0722 0 0 0 0 0 1 0', true);
        // V2126 C 사용자: 남색 3D 돌주먹은 위 필터(빨간·검은 부분만 금색)로 안 바뀜 → 무적(커질 때)엔 주먹 전체를 밝기 따라 노란 금색으로
        if (index === 0) { const g3 = document.createElementNS(ns, 'filter'); g3.id = 'game-enhance-glove-gold-3d'; g3.setAttribute('color-interpolation-filters', 'sRGB'); g3.innerHTML = '<feColorMatrix type="matrix" values=".47 1.57 .16 0 .15 .47 1.57 .16 0 .15 .47 1.57 .16 0 .15 0 0 0 1 0"/><feComponentTransfer><feFuncR type="table" tableValues=".16 .70 .95 1 1"/><feFuncG type="table" tableValues=".07 .43 .72 .91 .98"/><feFuncB type="table" tableValues=".01 .05 .18 .50 .85"/></feComponentTransfer>'; defs.appendChild(g3); }
      });
      document.body.appendChild(svg);
    }
    screen.style.setProperty('--weapon-tint', weaponLevel > 0 ? 'url("#game-enhance-tint-' + weaponLevel + '")' : 'none');
    screen.style.setProperty('--glove-tint', weaponLevel > 0 ? 'url("#game-enhance-glove-' + weaponLevel + '")' : 'none');
    screen.style.setProperty('--lightning-tint', weaponLevel > 0 ? 'url("#game-enhance-lightning-' + weaponLevel + '")' : 'none');
  }

  function startRound(opts) {
    pauseMoleEntryBgm();
    unmountFeverField();
    orderHudUnmount();
    const clayRoundOne = true;
    if (MG.ClayRoundOne) MG.ClayRoundOne.setActive(clayRoundOne);
    const boardSize = isAmateurBoard() ? 3 : GRID_SIZE; // V2321 C: 이때 state 는 아직 직전 판 — 보너스 게임(3×3) 뒤 노말·프로가 3×3으로 남던 것
    if (MG.ClayRoundOne) MG.ClayRoundOne.setGridSize(boardSize);
    MG.ClayRoundOne?.setHat((currentChapter() - 1) % 8); // V2297 C 사용자: 모든 두더지 모자, 라운드마다 네온 스네이크 보스 모자 하나씩(0~7)
    applyButtonRowColors(boardSize);
    sessionGen++;
    gameStarting = false; // 라운드 진입 성공 — 이후 재진입은 state 존재로 차단됨
    setNavLock(true); // 카운트다운 동안 ⊞ 잠금 (playRoundIntro onDone 에서 해제)
    // 홈에서 확대돼있던 네비 버튼(홈 아이콘)이 그 자리 그대로 게임화면 숫자키로 재사용되는
    // 챕터(그리드 안 바뀜=재생성 안 됨)에서, 확대 클래스가 안 지워진 채 남아 숫자키가 커 보이던
    // 버그 수정 — 라운드 진입 시 항상 원위치.
    if (sharedLaneControls) sharedLaneControls.setActiveNav(null);
    ensureLaneControlsForChapter(isAmateurBoard()); // 실제 라운드 진행 중에만 9홀/숫자패드로 전환
    const laneButtonBar = document.getElementById('lane-button-bar');
    if (laneButtonBar) laneButtonBar.querySelectorAll('.lane-button').forEach((button) => {
      button.style.removeProperty('animation');
      button.classList.remove('beat-textgrow');
    });
    if (sharedLaneControls) sharedLaneControls.setGameTextless(true);
    applyRoundButtonPalette();
    applyBoardTheme();
    applyWeather();
    const myGen = sessionGen;
    // fresh(시작/다시하기)면 콤보·점수 리셋. 목숨은 공유 생명 풀에서 이어받는다(리셋 아님).
    // 자동 다음 라운드면 그대로 이어간다.
    if (opts && opts.fresh) {
      run = { combo: MG.ComboScore.create(), lives: MG.Economy.getHearts(), comboMilestone: 0, shield: false };
      const keep = opts.keepCombo | 0; // 사용자: 라운드 클리어 후 다음 라운드로 가면 콤보 이어감(목숨 보너스·피버는 이미 받은 단계부터)
      if (keep > 0) { run.combo.restoreCombo(keep); run.comboMilestone = Math.floor(keep / COMBO_LIFE_STEP); run.feverStep = Math.floor(keep / FEVER_COMBO_STEP); run.comboStep = Math.floor(keep / 10); }
      else if(MG.HUD.resetComboColors)MG.HUD.resetComboColors();
    }
    updateShieldHud();
    if (rafId) cancelAnimationFrame(rafId);
    if (state && state.holeLayer) state.holeLayer.clear();
    if (state && state.laneHammer) state.laneHammer.clear();
    resetHot();

    // 진입 경로별 설명 처리는 beginGame()에서 결정한다.
    hideMoleResult();
    document.getElementById('game-screen').classList.remove('is-start');
    const foldHinge = document.getElementById('fold-hinge');
    if (foldHinge) foldHinge.style.visibility = 'hidden';
    setCallLabel('game'); // 게임 중: 초록 버튼은 "통화"(위장) — 15번 구멍 타격 담당
    // 캐논·특수망치 = 우하단 코너가 무기존(캐논 본체 or 스킬 슬롯 2개) → 구멍 15 빼고 15구멍. 뿅망치 = 16구멍.
    // (spinChannelsIn 이 gs-laneskill 을 보고 통화 버튼도 같이 돌리므로 그 호출 전에 세팅해야 한다.)
    // 챕터1~3(9홀 튜토리얼)은 뿅망치만 사용(사용자 지정) — 보관창 장착값과 무관하게 강제.
    const weapon = isAmateurBoard() ? 'hammer' : equippedRoundWeapon();
    const laneSkillZone = weapon !== 'hammer'; // 캐논·골드해머·알리펀치 = 통화버튼 스킬존(§8 포함)
    MG.roundWeapon = weapon; // v949: 타격·처치 연출이 장착값 대신 이번 라운드 실제 무기를 보게(hit-fx·pop-elements)
    syncEnhancementVisuals(weapon);
    document.getElementById('game-screen').classList.toggle('gs-laneskill', laneSkillZone);
    document.getElementById('game-screen').classList.toggle('gs-alipunch', weapon === 'alipunch');
    // 게임 세션 시작(fresh)에만 스킬 Loadout 스냅샷 확정 — 패시브 소비도 여기서 1회만(§64, §30).
    // 라운드가 넘어갈 때는 다시 부르지 않아 스냅샷이 세션 내내 유지된다(§34, §39).
    if (opts && opts.fresh) {
      skillSession = laneSkillZone
        ? MG.Skills.snapshotForGameStart(weapon)
        : { weaponId: weapon, activeSkills: [], passiveApplied: [] };
    }
    applySkillSlots(weapon, laneSkillZone);
    // 홈→게임 첫 진입(fresh)에만 — 채널(유튜브 아이콘) 버튼을 10바퀴 돌려 숫자 버튼으로 전환.
    // 회전 전까지는 기존 홈 다이얼패드 그대로 있다가, 인트로가 끝나 실제 게임판이 드러나는
    // 지금 이 순간에만 돈다(사용자 지정).
    if (opts && opts.fresh && !opts.direct && sharedLaneControls) sharedLaneControls.spinChannelsIn();
    // 새 게임 시작(fresh)일 때만 더보기 메뉴를 닫는다. 자동 다음 라운드는 메뉴를 건드리지 않음
    // (플레이 중 메뉴 열어둔 채 라운드가 넘어가도 화면이 안 튀게).
    if (opts && opts.fresh) {
      if (screenNav) screenNav.reset();
      document.getElementById('more-menu').hidden = true;
    }
    MG.HitFx.warmup(); // 오디오 컨텍스트 + 타격음 파일 프리로드 (카운트다운 동안)
    moleSfx(); // 전용 효과음도 미리 받음

    const rng = { next: MG.RNG.mulberry32(MG.RNG.hashSeed('mole-r' + currentChapter() + '-' + Date.now())) };
    const { regions, spawnPoints } = partitionWeaponBoard(boardSize, clayRoundOne, weapon);

    // 전체 챕터 기획서(2026-09-14) §7 난이도 순서: 빼꼼(다타) 챕터2 → 동물 챕터3 → 폭탄 챕터5 →
    // 모자(4타) 챕터7 → 목표물 전환 챕터8(타겟=동물/방해물=두더지) → 목표물 혼합 챕터10(+방해비율10%↑).
    // 강력폭탄(챕터6)·반격(챕터9)은 보류(사용자 지정 — UI 완료 후 별도 작업). 실드 아이템(기존 기능,
    // 문서에 없지만 §13 "기존 기능 임의 삭제 금지"에 따라 유지)은 폭탄이 시작되는 챕터5부터 계속.
    // 챕터→라운드 재구조화(2026-09-17): ch 는 이제 "새 라운드 번호"(1~8) — 구 챕터 임계값(N)은
    // 전부 N-2 로 이동(라운드2=구챕터4 ... 라운드8=구챕터10). 라운드1(구챕터1~2~3 병합)은
    // 아래 별도 분기 + updateLiveDifficulty() 의 시간 기반 로직이 전담하므로 여기선 라운드2~8
    // 기준값(라운드 시작 순간, t=0)만 채운다 — 매 프레임 updateLiveDifficulty() 가 갱신한다.
    const ch = currentChapter();
    const amateur = currentLight() === 'easy'; // V1710 C 사용자: 아마추어 = 아이들도 하는 수준 — 색깔 두더지 없음(6라운드 목표 전환도 없음)
    const reverseTarget = ch === 6 && !amateur;              // 라운드6(구챕터8): 동물이 타겟, 두더지가 방해물
    const dualTarget = false;                    // V2305 C 사용자: 치면 안 되는 것 = 색깔·폭탄 두더지(6라운드만 색깔 두더지를 침) → 8라운드 '둘 다 치기' 없앰
    const config = {
      maxConcurrentMoles: isSmallBoardChapter() ? MG.SMALL_CHAPTER_MOLES[0] + 1 /* V2248 C 사용자: 동시 +1(아마추어 1라운드도) */
        : (reverseTarget ? Math.round(MG.interpolate(MG.MAX_CONCURRENT_ANIMALS, DIFFICULTY_CURVE_OFFSET, DIFFICULTY_CURVE_SECONDS)) : roundTargets(ch, 0)),
      maxConcurrentAnimals: isSmallBoardChapter() ? 0
        : (reverseTarget ? roundTargets(ch, 0) : Math.round(MG.interpolate(MG.MAX_CONCURRENT_ANIMALS, DIFFICULTY_CURVE_OFFSET, DIFFICULTY_CURVE_SECONDS))),
      maxConcurrentBombs: (!isSmallBoardChapter() && ch === 6) ? Math.round(MG.interpolate(MG.MAX_CONCURRENT_BOMBS, DIFFICULTY_CURVE_OFFSET, DIFFICULTY_CURVE_SECONDS)) : 0,
      bombChance: (!isSmallBoardChapter() && ch >= 3) ? MG.interpolate(MG.BOMB_CHANCE_BY_ROUND, DIFFICULTY_CURVE_OFFSET, DIFFICULTY_CURVE_SECONDS) : 0,
      strongBombChance: (!isSmallBoardChapter() && ch >= 4) ? MG.interpolate(MG.STRONG_BOMB_CHANCE_BY_ROUND, DIFFICULTY_CURVE_OFFSET, DIFFICULTY_CURVE_SECONDS) : 0,
      maxConcurrentItems: 0,   // 실드 아이템 스폰 삭제(사용자 지정, 2026-09-14)
      shieldItems: false,
      popDuration: isSmallBoardChapter() ? 2.5 * popMult() : MG.interpolate(MG.MOLE_DURATION, DIFFICULTY_CURVE_OFFSET, DIFFICULTY_CURVE_SECONDS) * popMult(),
      molePoseCount: MG.MoleSprites.POSE_COUNT,
      obstacleCount: MG.MoleSprites.OBSTACLE_COUNT,
      obstacles: !isSmallBoardChapter(),  // 라운드1은 40초부터(updateLiveDifficulty), 라운드2~8은 항상
      multiHit: !isSmallBoardChapter(),   // 라운드1은 20초부터(updateLiveDifficulty), 라운드2~8은 항상
      fourHit: false, // V1716 C 사용자: 4타 두더지 삭제(2·3타면 충분)
      animalMultiHit: !isSmallBoardChapter() && ch === 6,  // 라운드6(구챕터8): 동물이 타겟이라 다타 동물 도입
      reverseTarget: reverseTarget,
      dualTarget: dualTarget,
      relay: amateur && ch === 6, // V1710 C 사용자: 아마추어 6라운드 = 3마리씩 릴레이
      goodChance: 0, // V2305 C 사용자: '치면 안 되는 일반(빈손) 두더지' 없앰 — 그 자리는 장난꾸러기로
      obstacleRatioBoost: (!isSmallBoardChapter() && ch === 8) ? 1.1 : 1,  // 라운드8(구챕터10): 방해물 스폰 빈도 10% 상향
      cannonBurst: weapon === 'cannon',   // 대포 연사 스킬 (2·3타 두더지 연타 확률 10%)
      burstBonus: (MG.Workshop ? MG.Workshop.weaponChanceBonus('cannon') : 0), // 제작소 강화 +단계×1%p(v750)
      moleUpBonus: weapon === 'alipunch' ? 0.1 : 0,   // 알리 펀치 [방어]: 내려가기 전 0.1초 더 여유(§7)
      costumeEffects: MG.CostumeTeams.activeEffects(),
      costumeUpBonus: MG.CostumeTeams.activeEffectValue() + (MG.PhotoStudio ? MG.PhotoStudio.gameSetEffectValue() : 0) // Equipped HOLD TIME plus unchanged photo-set rewards.
    };

    if (amateur) { config.maxConcurrentAnimals = 0; config.maxConcurrentBombs = 0; }
    if (config.relay) { config.maxConcurrentMoles = 10; config.bombChance = 0; config.strongBombChance = 0; } // V1710 C 사용자: 아마추어 = 색깔 두더지 없음
    if (isWarmupRound()) { // v949: 노말·프로 1라운드(16구멍) 시작값 — 이후 updateLiveDifficulty 가 60초 동안 이어 올림
      const wu = WARMUP[currentLight()];
      config.maxConcurrentMoles = wu.moles[0]; config.popDuration = wu.pop[0];
      config.maxConcurrentAnimals = 0; config.obstacles = false; config.multiHit = wu.multiHitAt === 0;
      config.maxConcurrentBombs = 0; config.bombChance = 0; config.strongBombChance = 0;
    }
    const scheduler = MG.SpawnScheduler.create({ regions, spawnPoints, config, rng, countTargets: true });

    ensurePopElements();
    sharedPopElements.clear();

    const holeLayer = MG.HoleLayer.create({
      container: document.getElementById('mole-hole-layer'),
      frontContainer: document.getElementById('mole-hole-front-layer'),
      spawnPoints, gridSize: roundGridSize(),
      season: roundSeason()
    });
    return startRoundRest(opts, { clayRoundOne, myGen, weapon, laneSkillZone, regions, spawnPoints, scheduler, holeLayer, rng, config });
  }
  // V1722 C: 두더지 그림 관리(세션당 1번 생성) — '순서대로 잡아라'도 같은 것을 쓰도록 startRound 밖으로 꺼냄(내용 그대로)
  function ensurePopElements() {
    if (!sharedPopElements) {
      sharedPopElements = MG.PopElements.create({
        container: document.getElementById('mole-pop-layer'),
        onEmerge: (x, y, type, regionId) => {
          const field = state?.feverField, count = field?.count ?? (state?.order && !state.order.bonus ? GRID_SIZE : roundGridSize()) ** 2;
          const bd = document.getElementById(field && regionId >= count ? 'fever-hole-board' : 'mole-board');
          /* V2324 C 사용자: 두더지보다 먼저 살짝 보이던 옛 등장 효과(하얀 먼지·테두리) 삭제 — 구멍이 열리며 흙 튀는 효과가 따로 있음 */
          // 등장 소리(사용자 지정, 2026-09-17): 라운드6(reverseTarget, 동물이 타겟)은 동물 등장에만,
          // 그 외 라운드는 두더지 등장에만 — "타겟 생물"이 올라올 때 울리게.
          const reverseTarget = !!(state && state.config && state.config.reverseTarget);
          if (type === 'mole') {
            if (!reverseTarget) MG.HitFx.emergeSound();
          } else if (type === 'animal' || type === 'bomb') {
            if (type === 'animal' && reverseTarget) MG.HitFx.emergeSound();
          } else if (type === 'item') {
            MG.HitFx.starBurst(bd, x, y); // 실드 아이템 = 반짝이
          }
        }
      });
    }
  }
  function createRoundWeapons(weapon, spawnPoints) {
    // 장착 무기 = 망치(기본) / 대포 스킨 / 골드해머(지진) / 알리 펀치(글러브 2개). 인터페이스 동일
    // (strike/update/home/clear/isBusy).
    const WeaponMod = (weapon === 'cannon' && MG.LaneCannon) ? MG.LaneCannon
      : (weapon === 'alipunch' && MG.LaneBoxing) ? MG.LaneBoxing : MG.LaneHammer;
    const hammerOpts = { layer: document.getElementById('mole-hammer-layer'), weaponId:weapon };
    if(weapon!=='cannon'&&MG.GameCannonModel)MG.GameCannonModel.releaseGPU();
    if(MG.GameHammerModels)MG.GameHammerModels.releaseGPU();
    if (weapon === 'hammer') hammerOpts.idle = 'bounce'; // 대기 애니메이션(사용자 지정, 잠깐 자리 비웠을 때)
    if (weapon === 'goldhammer') {
      hammerOpts.sprite = 'assets/weapons/goldpaw-v1382.webp'; // V1382 C: 두더지 발바닥 네모 망치(사용자 확정, ESRGAN x4)
      // 스프라이트가 이미 뿅망치 축각도(~21°)로 잘려있어 degOffset 불필요 → 스윙 궤적·타격점이 뿅망치와 동일.
      hammerOpts.grip = { x: 49, y: 72 };        // 골드해머 스프라이트 손잡이 잡는 점 (V1382 C: 새 그림 체크무늬 손잡이 중앙)
      hammerOpts.cssClass = 'lane-hammer--gold'; // 뿅망치보다 1.2배 크게
      // 골드해머는 그립(56%,72%)·타격면 위치·크기(17.5% vs 14.04%)가 뿅망치와 달라 기본 gripOff 그대로 쓰면
      // 타격면이 목표보다 위/옆으로 빗나간다. 스프라이트 픽셀(빨간 타격면 중심 vs 그립)을 실측 + 회전변환으로
      // 역산한 값(대략치 — 실기기에서 미세조정 필요할 수 있음).
      hammerOpts.gripOff = { x: 0.107, y: -0.072 }; // V1384 C: 크기 10% 키운 만큼 ×1.1 (이전 0.097/-0.065)
      // (이전 메모) 타격점 좌측으로 0.1cm 추가이동 (누적 0.2cm, 좌표계=보드분수 1cm≈0.1)
      hammerOpts.emptyDy = -0.025; // 빈 구멍 헛스윙 전용: 공용 AIM_DY(-0.055)보다 아래로 0.3cm (뿅망치는 그대로)
      hammerOpts.homeMarginTop = '-0.15cm';      // V1384 C 사용자: 손잡이 끝을 뿅망치 손잡이 끝 높이에 맞춤(-0.3→-0.15cm).       // 대기 위치를 기본(0.2cm 아래)에서 위로 0.5cm
      hammerOpts.homeDegOffset = 0;              // V1382 C 사용자: 대기 각도 = 지금 뿅망치와 같게(새 그림 똑바로 0° + 18° = 뿅망치 15°+3°)
      hammerOpts.idle = 'spin';                  // 대기 애니메이션 — 제자리 360도 회전(사용자 지정)
      // 지진 분신 포즈 미리 로드 (첫 지진 때 이미지가 늦게 떠서 안 보이는 것 방지)
      ['goldpaw-90-v1385.webp'].forEach((n) => { const i = new Image(); i.src = 'assets/weapons/' + n; }); // V1385 C
      if (MG.Workshop && MG.Workshop.weaponLevel('goldhammer') > 0 && !GOLD_ZAP_KEEP.length) GOLD_ZAP.concat(GOLD_ZAP90).forEach((u) => { const i = new Image(); i.src = u; if (i.decode) i.decode().catch(() => {}); GOLD_ZAP_KEEP.push(i); }); // V1409 C: 지진 번개 그림(디코드해 붙잡아 둠)
    }
    // 동시타격 오버플로(분신) — 랜덤 배정에서 "진짜"를 못 받은 나머지 타격들이 여기로 온다.
    // 무기별로 다른 분신 연출(quakeClone/cannonClone 재사용, 사용자 지정 — "황금묠니르처럼
    // 분신 개념"). 실제 타격 판정(onImpact)은 그대로 호출하므로 콤보/점수는 정상 반영된다.
    function weaponCloneOverflow(targetXFrac, targetYFrac, onImpact, frameKey, regionId, boardWeapon) {
      const fxLayer = boardWeapon ? boardWeapon.layer : document.getElementById('mole-hammer-layer'); // overflow:visible
      const primaryWeapon = boardWeapon ? boardWeapon.weapon : state && state.laneHammer;
      if (weapon === 'cannon' && primaryWeapon && primaryWeapon.enqueue) {
        // V1534 C 사용자(A안): 3D 캐논은 분신(겹쳐 보임) 대신 본체가 차례로 쏜다(lane-cannon enqueue).
        primaryWeapon.enqueue(targetXFrac, targetYFrac, onImpact);
      } else if (weapon === 'cannon') {
        // V1396 C 사용자: 캐논도 뿅망치와 똑같이 — 못 따라갈 때만 메인과 같은 대포(70%)가 같은 자리에서 조준·발사 후 사라짐.
        const clone = MG.LaneCannon.create({ layer: fxLayer });
        const cel = fxLayer.lastElementChild;
        cel.classList.add('lane-cannon--clone');
        clone.strike(targetXFrac, targetYFrac, onImpact);
        let last = performance.now();
        const t0 = last;
        (function tick(now) {
          clone.update(Math.min(0.05, Math.max(0, (now - last) / 1000))); last = now;
          if (now - t0 < 900) { requestAnimationFrame(tick); return; }
          cel.classList.add('is-fading');
          setTimeout(() => clone.clear(), 220);
        })(t0);
      } else if (weapon === 'alipunch') {
        // 분신도 실제 위치와 "같은 글러브·같은 애니메이션"이어야 한다(사용자 지정) — 일반
        // quakeClone 대신 lane-boxing.js 가 export 하는 makeGlove 로 그 구역의 진짜 글러브를
        // 하나 더 만들어(50% 투명) 똑같이 strike() 시킨다. 무적 중 황금색 필터(.lane-boxing-glove
        // img 셀렉터 기반)도 클래스가 같아서 자동으로 같이 적용된다.
        const LB = MG.LaneBoxing;
        const style = LB && LB.ZONES && LB.ZONES[regionId];
        const side = LB && LB.GLOVE_OF && LB.GLOVE_OF[regionId];
        if (LB && LB.makeGlove && style && side) {
          const home = side === 'L' ? LB.HOME_L : LB.HOME_R;
          const cloneCss = 'lane-boxing-glove--' + side.toLowerCase() + ' lane-boxing-glove--clone';
          const glove = LB.makeGlove(fxLayer, home, cloneCss, side);
          glove.strike(targetXFrac, targetYFrac, style, onImpact, regionId);
          // update() 를 직접 돌려줘야 실제로 스윙·페인트되고 onImpact 도 불린다(makeGlove 는
          // 자기 스스로 애니메이션을 굴리지 않음) — 메인 루프가 매 프레임 이 배열을 순회한다.
          if (state) state.aliClones.push(glove);
          setTimeout(() => {
            glove.clear();
            if (state) {
              const i = state.aliClones.indexOf(glove);
              if (i > -1) state.aliClones.splice(i, 1);
            }
          }, 400); // 스윙 전체 주기(reach+return ≈240ms)보다 넉넉히
        } else if (onImpact) {
          onImpact(); // 방어적 폴백 — 연출 없이도 판정(콤보/점수)은 반영
        }
      } else if (weapon === 'goldhammer') {
        goldStrikeClone(fxLayer, regionId, targetXFrac, targetYFrac, onImpact, frameKey);
      } else {
        // V1386 C 사용자: 뿅망치 분신은 메인이 못 따라갈 때만(넘침) — 모든 구멍 메인과 같은 모션.
        goldStrikeClone(fxLayer, regionId, targetXFrac, targetYFrac, onImpact, frameKey);
      }
    }
    const laneHammer = MG.WeaponPool.create(WeaponMod, hammerOpts, { onOverflow: weaponCloneOverflow });
    function createFeverWeapon(layer) {
      let primary;
      primary=MG.WeaponPool.create(WeaponMod,Object.assign({},hammerOpts,{layer}),{
        onOverflow:(...args)=>weaponCloneOverflow(...args,{layer,weapon:primary})
      });
      return primary;
    }
    // V1530 C: 캐논 구멍별 조준 해를 사격 전에 한 프레임 한 구멍씩 미리 계산(첫 사격 때 멈칫 방지).
    if (weapon === 'cannon' && laneHammer.prewarm) laneHammer.prewarm(spawnPoints);
    // V1385 C: 골드 분신 = 메인과 같은 망치 설정으로 하나 더 만들어 같은 모션으로 휘두름(goldStrikeClone).
    const goldCloneOpts = (weapon === 'goldhammer' || weapon === 'hammer') ? Object.assign({}, hammerOpts, { idle: undefined, cssClass: (hammerOpts.cssClass ? hammerOpts.cssClass + ' ' : '') + 'lane-hammer--clone' }) : null;
    return { laneHammer, goldCloneOpts, createFeverWeapon };
  }

  function startRoundRest(opts, ctx) {
    const { myGen, weapon, laneSkillZone, regions, spawnPoints, scheduler, holeLayer, rng, config } = ctx;
    const { laneHammer, goldCloneOpts, createFeverWeapon } = createRoundWeapons(weapon, spawnPoints);

    state = {
      costumeStats: { safeRolls: 0, safeProcs: 0, doubleRolls: 0, doubleProcs: 0, doubleHits: 0 },
      regions, spawnPoints, scheduler, holeLayer, laneHammer, weapon, rng, config, goldCloneOpts, createFeverWeapon,
      timeRemaining: roundSeconds(),
      rushOn: false,
      aliClones: [], // 알리펀치 동시타격 분신 글러브들 — 메인 루프가 매 프레임 update() 돌려줘야 실제로 스윙한다.
      hitstopUntil: 0,
      quakeFxUntil: 0, // V1158: visible quake tail, extended by actual chained effects.
      alipunchInvincibleUntil: 0, // 알리 펀치 [공격력]: 무적 활성 종료 시각(performance.now() 기준, §7)
      ended: false,
      paused: false,
      introActive: true, // 카운트다운 동안은 시간도 안 흐르고 구멍 입력도 무시 (handleCell 참고)
      feverEventActive: false,
      pausedByFever: false,
      feverEventUntil: 0,
      feverTransitioning: false, // 진입/퇴장 전환 동안만 true — 그동안 새 두더지 스폰 정지
      feverResultShown: false // 20초 종료 후 결과창 떠 있는 동안 true — 스폰(+ 등장효과음) 정지
    };

    updateHUD();
    const beginRoundIntro = () => {
      if (myGen !== sessionGen || !state) return;
      playRoundIntro(() => {
        if (myGen !== sessionGen || !state) return; // 그 사이 나가버림 — 이 콜백 무효
        state.introActive = false;
        setNavLock(false); // 라운드 실제 진행 → ⊞ 다시 활성
        lastTime = performance.now();
        rafId = requestAnimationFrame(loop);
      }, { homeEntry: !!(opts && opts.fresh && !opts.direct) });
    };
    // V2304 C 사용자: 게임 규칙 창은 설정(게임설명서)으로 옮기고, 처음 한 번은 직접 쳐 보는 튜토리얼
    if (MG.MoleTutorial?.shouldShow(tutorialContext())) startTutorial(beginRoundIntro);
    else beginRoundIntro();
    if (home3d) home3d.revealGame();
  }

  // V2305 C 사용자: 무기별·난이도별 튜토리얼. rims = 외곽선 알림이 있는 무기인가(노말·프로 뿅망치는 없음 → 모습으로 구별하는 법을 알려 줌)
  function tutorialContext() {
    const light = currentLight(), weapon = isAmateurBoard() ? 'hammer' : equippedRoundWeapon();
    return { light, weapon, round: currentChapter(), rims: !!targetRimWeapons[light]?.includes(weapon) };
  }
  function startTutorial(done) {
    const st = state, gen = sessionGen, real = st.scheduler;
    setHammerLayerVisible(true);
    st.tutorial = MG.MoleTutorial.start({ ctx: tutorialContext(),
      board: document.getElementById('mole-board'), spawnPoints: st.spawnPoints, hammer: st.laneHammer,
      alive: () => gen === sessionGen && state === st,
      makeScheduler: () => MG.SpawnScheduler.create({ regions: st.regions, spawnPoints: st.spawnPoints, config: { popDuration: 9999 }, rng: st.rng }),
      setScheduler: (s) => { st.scheduler = s; }, sync: syncPops,
      flash: (id) => sharedPopElements.flash(id), moleRect,
      frameKey: (id) => (sharedPopElements.frameKeyAt ? sharedPopElements.frameKeyAt(id) : null),
      clear: () => { st.tutorial = null; st.scheduler = real; sharedPopElements.clear(); syncPops(); setHammerTargetRims(new Set()); }
    }, () => { if (gen === sessionGen && state === st) done(); });
  }

  // 모든 라운드(1~8): "라운드 N" 타이틀·음성 없이 바로 Ready → GO! 카운트다운(줌인 + 색상,
  // GO! 는 흰 플래시) → 퇴장(사용자 지정, 2026-09-17 — 타이틀 단계가 불필요하다고 판단).
  // 커튼 없음(투명 오버레이, 보드가 비침), 장식용 두더지 이미지도 없음.
  // 골드해머 인트로 "회전 등장" 시작 위치 — 키패드 '✱' 키 중심의 lane-hammer 좌표계
  // (#mole-hammer-layer 기준) 분수(실측).
  const GH_SPIN_START = { x: 0.128, y: 1.871 };

  function playRoundIntro(onDone, options) {
    options = options || {};
    const myGen = sessionGen;
    const overlay = document.getElementById('round-intro-overlay');
    const title = document.getElementById('round-intro-title');
    const count = document.getElementById('round-intro-count');
    const moleImg = document.getElementById('round-intro-mole');

    overlay.hidden = false;
    count.hidden = true;
    count.className = 'round-intro-count';
    title.textContent = '';
    moleImg.hidden = true;
    // 캐논/골드해머/뿅망치 인트로 연출 — 모든 라운드(1~8)에서 이 함수 시작 시점에 바로 시작
    // (사용자 지정). 커튼 없이 느긋한 타이밍(구 라운드1 전용이었던 쪽) 하나로 통일.
    if (state.weapon === 'cannon') playCannonIntro(false);
    if (state.weapon === 'goldhammer') playGoldHammerIntro(false);
    if (state.weapon === 'hammer') playHammerIntro(false);
    overlay.classList.remove('has-mole', 'mole-in', 'is-opening'); // 커튼 효과 없음(투명, 모든 라운드 공통)
    // 알리 펀치: 인트로 시작부터 바로 글러브가 보여야 한다(사용자 지적).
    if (state.weapon === 'alipunch') setHammerLayerVisible(true);

    // 인트로 동안은 메인 루프(loop, requestAnimationFrame)가 아직 시작 전이라 laneHammer.update()가
    // 한 번도 안 불려서 시연 애니메이션이 화면에 안 그려짐 — 인트로 전용 가벼운 틱을 별도로 돌린다.
    function tickHammerDuring(ms) {
      const end = performance.now() + ms;
      let last = performance.now();
      (function step(now) {
        if (myGen !== sessionGen || !state || !state.laneHammer) return;
        const dt = Math.min(0.1, ((now || performance.now()) - last) / 1000);
        last = now || performance.now();
        state.laneHammer.update(dt);
        if (last < end) requestAnimationFrame(step);
      })();
    }

    // 캐논 인트로 등장 연출(사용자 지정) — 라운드 시작하자마자 좌측에서 등장해 대기위치까지
    // 이동(옆면-외곽선, 바퀴 회전) → 도착하면 3시 방향(a3 거울상) → 12시 방향(a4 거울상) 포즈를
    // 짧게 거쳐 → 실제 대포(평소 대기 포즈)로 교체. 평소엔 #mole-hammer-layer(진짜 대포)를
    // 숨겨뒀다가 끝나면 교체. fast 인자는 항상 false(모든 라운드 동일 타이밍으로 통일).
    function playCannonIntro(fast) {
      const ci = document.getElementById('cannon-intro');
      if(state.laneHammer && state.laneHammer.intro3D){
        if(ci)ci.hidden=true;
        setHammerLayerVisible(true);
        MG.HitFx.cannonWheelRoll();
        state.laneHammer.intro3D(900,360,function(){if(myGen===sessionGen)MG.HitFx.cannonRotateClick();});
        return;
      }
      if (!ci) return;
      setHammerLayerVisible(false); // 실제 대포는 인트로 끝날 때까지 숨김(사용자 지적)
      const rig = ci.querySelector('.ci-rig');
      const body = ci.querySelector('.ci-body');
      const wheels = ci.querySelectorAll('.ci-wheel');
      ci.hidden = false;
      // 이미지마다 실제 크기가 달라(옆면 이미지는 여백이 많고, a3·a4 는 lane-cannon.js 의
      // 자체 보정 폭 사용) 폭을 하나로 통일하면 전환 때 크기가 튀어 이질감 생김(사용자 지적).
      // 이미지 바뀔 때마다 그 이미지에 맞는 폭을 직접 지정.
      // .ci-rig 에 폭을 직접 준다(% width는 부모=#cannon-intro 기준으로 고정폭이라 안전).
      // .ci-body 에 width:%를 주면 부모(.ci-rig, 폭 미지정)를 기준으로 순환 참조가 생겨
      // 프레임마다 계속 줄어드는 버그가 났었음(사용자 보고 "애니메이션 다 깨짐") — 그래서
      // 크기는 항상 rig 에 준다.
      // 완료 시점 = 카운트다운 종료·퇴장(is-opening) 시작 순간에 맞춘다(사용자 지정 "딱 맞춰야함").
      // 타이틀 단계 삭제(2026-09-17, "라운드 N" 글자+음성 제거) 후 전체 흐름이 250(초기 지연)+
      // 1010(Ready 650+GO! 후 360) = 1260ms 로 짧아져 travelMs/holdMs 도 그에 맞춰 축소 — Puppeteer 재검증.
      const travelMs = fast ? 3000 : 900;
      const holdMs = fast ? 205 : 180;
      rig.style.width = '27.8%'; // 실측 24.2%(a3)에서 +15% — 옆면 이미지는 여백이 많아서 보정
      rig.style.animationDuration = travelMs + 'ms';
      body.src = 'assets/weapons/cannon-intro-body-flip-nol-v1392.png'; // 이동 중엔 항상 이 이미지(사용자 지정)
      wheels.forEach((w) => w.classList.remove('ci-hide'));
      rig.className = 'ci-rig ci-play'; // 좌측 등장 → 대기위치까지 이동(바퀴는 계속 회전)
      MG.HitFx.cannonWheelRoll(); // 바퀴 굴러가는 소리(사용자 제공, Pixabay) — 이동 시작과 동시에
      setTimeout(() => { // 도착 — 3시 방향 포즈로 전환(바퀴는 이 포즈 그림에 이미 있어 오버레이 숨김)
        if (myGen !== sessionGen) return;
        wheels.forEach((w) => w.classList.add('ci-hide'));
        rig.style.width = '25%'; // a3 실측 24.2% + 15%, 다시 -10%(사용자 지정)
        body.src = 'assets/weapons/cannon-a3-mirror-nol-v1392.png';
        MG.HitFx.cannonRotateClick(); // 각도 전환 "철컥" 소리(사용자 제공)
      }, travelMs); // GO!(라운드1)/타이핑 끝(라운드2~10) 타이밍에 정착이 맞춰지도록(사용자 지정)
      setTimeout(() => { // 12시 방향 포즈로 전환
        if (myGen !== sessionGen) return;
        rig.style.width = '23.6%'; // a4 실측 21.6% + 15%, 다시 -5%(사용자 지정)
        body.src = 'assets/weapons/cannon-a4-mirror-nol-v1392.png';
        MG.HitFx.cannonRotateClick(); // 각도 전환 "철컥" 소리(사용자 제공)
      }, travelMs + holdMs);
      setTimeout(() => { // 완료 — 인트로 숨기고 실제 대포(평소 대기 포즈)로 교체
        if (myGen !== sessionGen) return;
        ci.hidden = true;
        rig.className = 'ci-rig';
        setHammerLayerVisible(true);
      }, travelMs + holdMs * 2);
    }

    // 골드해머 라운드 인트로 등장 연출(사용자 지정 "회전 등장") — 키패드 '✱' 키 위치에서 작게·
    // 0도 포즈로 시작해, 대기 위치로 날아가며 회전(느리게→빠르게)·확대(작게→크게) 동시 진행,
    // 회전이 정확히 대기 각도에 맞춰 끝나는 순간 기본 스프라이트로 교체해 안착.
    // 시작 좌표는 실행 시점에 '✱' 키를 직접 찾아 실측한다 — 다이얼패드(.dialpad)는 보드
    // (#mole-hammer-layer, --sq 기준 정사각형)와 별개 레이아웃이라, 화면 비율이 다르면 고정
    // 분수값 하나로는 두 좌표계 비율이 안 맞아 화면 크기별로 위치가 어긋난다(사용자 지적).
    function playGoldHammerIntro(fast) {
      if (!state.laneHammer || !state.laneHammer.spinIn) return;
      setHammerLayerVisible(true);
      const layer = document.getElementById('mole-hammer-layer');
      const starNum = Array.from(document.querySelectorAll('#lane-button-bar .lane-button .lane-num'))
        .find((n) => n.textContent.trim() === '✱');
      let sx = GH_SPIN_START.x, sy = GH_SPIN_START.y; // 폴백(요소를 못 찾을 때만)
      if (layer && starNum) {
        const lr = layer.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(starNum);
        const r = range.getBoundingClientRect();
        sx = (r.x + r.width / 2 - lr.x) / lr.width;
        sy = (r.y + r.height / 2 - lr.y) / lr.height;
      }
      const ms = fast ? 3380 : 1260; // 타이틀 단계 삭제 후 전체 흐름 250+1010=1260ms — Puppeteer 재검증
      state.laneHammer.spinIn(sx, sy, ms, 4, 0.04, () => {});
      const SOUND_MS = 1837; // audio/goldhammer-spin.mp3 실측 길이(ffprobe) — 재생이 착지 시점에 끝나도록
      setTimeout(() => { if (myGen === sessionGen) MG.HitFx.goldHammerSpin(); }, Math.max(0, ms - SOUND_MS));
    }

    // 뿅망치 라운드 인트로 등장 연출(사용자 지정 "쭉 늘어났다 팡 등장").
    function playHammerIntro(fast) {
      if (!state.laneHammer || !state.laneHammer.popIn) return;
      setHammerLayerVisible(true);
      const total = fast ? 3380 : 1260; // 타이틀 단계 삭제 후 전체 흐름 250+1010=1260ms — Puppeteer 재검증
      const popMs = 650;
      const delay = Math.max(0, total - popMs);
      state.laneHammer.popIn(delay, popMs, () => {});
      setTimeout(() => { if (myGen === sessionGen) MG.HitFx.hammerPop(); }, delay); // 뿅 소리 — 등장과 동시에
    }

    // 매 라운드 시작: 타이핑 뒤 Ready → GO!. 끝나면 finish() 호출.
    // 알리 펀치 장착 시 — "Ready"=만남 제스처 → "GO!"=만남 제스처 + fight 음향.
    function runCountdown(finish) {
      count.hidden = false;
      const alipunchReady = state.weapon === 'alipunch' && state.laneHammer && state.laneHammer.meet;
      // 홈 화면 시작으로 진입할 때만 예전처럼 Ready → GO!(사용자 지정 V1314 C), 그 외(라운드맵 시작·다음 라운드)는 3-2-1-GO!
      const STEPS = options.homeEntry ? ['Ready', 'GO!'] : ['3', '2', '1', 'GO!'];
      const stepMs = 650; // 두더지팡 카운트다운 음원을 이 간격에 맞춰 편집했다.
      if (alipunchReady) {
        setHammerLayerVisible(true);
        tickHammerDuring((STEPS.length - 1) * stepMs + 360);
      }
      let voicePlaying = false;
      let i = 0;
      (function tick() {
        if (myGen !== sessionGen) return;
        const go = i >= STEPS.length - 1;
        count.textContent = STEPS[i];
        count.className = 'round-intro-count ' + (go ? 'cgo' : 'c' + (STEPS.length - i - 1));
        void count.offsetWidth;
        count.classList.add('pop'); // 줌인 애니
        if (alipunchReady) {
          state.laneHammer.meet(); // "Ready"·"GO!" 둘 다 만남 제스처
        }
        if (!options.homeEntry && i === 0) voicePlaying = MG.HitFx.playCountdownVoice();
        if (go) {
          if (options.homeEntry) voicePlaying = MG.HitFx.playCountdownVoice(3 * stepMs / 1000);
          playScreenBgm('game');
          if (alipunchReady) {
            if (voicePlaying) setTimeout(() => { if (myGen === sessionGen) MG.HitFx.fight(); }, 340);
            else MG.HitFx.fight();
          } else if (!voicePlaying) MG.HitFx.roundEntryCue?.('go');
        } else if (!voicePlaying) MG.HitFx.roundEntryCue?.('count');
        i++;
        if (i < STEPS.length) setTimeout(tick, stepMs);
        else setTimeout(finish, 360);
      })();
    }

    // 퇴장(타이틀 왼쪽 / GO! 오른쪽 / 커튼 오픈) + 정리 + onDone.
    function exitAndStart() {
      if (myGen !== sessionGen) return;
      // 입장 애니메이션(forwards)이 남아 transition 이 안 먹는 문제 — animation 먼저 끄고 리플로우 후 is-opening.
      title.style.animation = 'none';
      moleImg.style.animation = 'none';
      void title.offsetWidth;
      overlay.classList.add('is-opening');
      setHammerLayerVisible(true);
      setTimeout(() => {
        if (myGen !== sessionGen) return;
        overlay.hidden = true;
        overlay.classList.remove('is-opening', 'has-mole', 'mole-in');
        count.hidden = true;
        count.className = 'round-intro-count';
        moleImg.hidden = true;
        title.style.animation = '';
        moleImg.style.animation = '';
        onDone();
      }, 260);
    }

    const introDelay = 250;
    setTimeout(() => {
      if (myGen !== sessionGen) return;
      runCountdown(exitAndStart);
    }, introDelay); // 홈 안내 여부와 무관하게 같은 지연 뒤 카운트다운을 시작한다.
  }

  // 라운드 경과시간에 따라 state.config 의 시간형 필드를 매 프레임 갱신한다. spawn-scheduler.js
  // 는 config 를 참조로 받아 매번 새로 읽으므로(create() 시점에 캐싱하지 않음), 여기서 같은
  // 객체를 직접 mutate 하면 별도 훅 없이 그대로 반영된다.
  function updateLiveDifficulty() {
    if (!state) return;
    const cfg = state.config;
    const elapsed = roundSeconds() - state.timeRemaining;
    if (isWarmupRound()) {
      const wu = WARMUP[currentLight()];
      cfg.maxConcurrentMoles = Math.round(MG.interpolate(wu.moles, elapsed, ROUND1_SECONDS)) + 1; /* V2248 C 사용자: 동시 +1(노말·프로 1라운드도) */
      cfg.popDuration = MG.interpolate(wu.pop, elapsed, ROUND1_SECONDS) * popMult();
      cfg.multiHit = elapsed >= wu.multiHitAt;
      cfg.obstacles = elapsed >= wu.animalsAt;
      cfg.maxConcurrentAnimals = elapsed >= wu.animalsAt ? Math.round(MG.interpolate([0, 2], elapsed - wu.animalsAt, ROUND1_SECONDS - wu.animalsAt)) : 0;
    } else if (isSmallBoardChapter()) {
      // 라운드1(구 챕터1~2~3 병합) — 60초, 3구간(각 20초) 연속. 두더지 수만 전 구간에서
      // 연속 보간, 다타·동물은 시간 임계값에서 켜진다(자막 없이).
      cfg.maxConcurrentMoles = Math.round(MG.interpolate(MG.SMALL_CHAPTER_MOLES, elapsed, ROUND1_SECONDS)) + 1; /* V2248 C 사용자: 동시 +1 */
      cfg.multiHit = elapsed >= 20;
      cfg.obstacles = elapsed >= 40;
      cfg.maxConcurrentAnimals = 0; // V1710 C 사용자: 아마추어(9구멍 1라운드) = 색깔 두더지 없음
    } else {
      // 실플레이 100초를 원래 140초짜리 난이도 커브의 40~140초 구간에 매핑(위 상수 설명 참고) —
      // 앞 40초(너무 쉬운 구간)를 건너뛰고 그만큼 압축된 난이도로 시작한다.
      const curveElapsed = DIFFICULTY_CURVE_OFFSET + elapsed * (DIFFICULTY_CURVE_SECONDS - DIFFICULTY_CURVE_OFFSET) / ROUND_SECONDS_LONG; // V1710 C: 60초에 곡선 40~140 전체
      const total = DIFFICULTY_CURVE_SECONDS;
      const ch = currentChapter();
      cfg.popDuration = MG.interpolate(MG.MOLE_DURATION, curveElapsed, total) * popMult(); // v949: 프로 배수(PRO_POP_MULT)
      const targets = roundTargets(ch, elapsed), others = Math.round(MG.interpolate(MG.MAX_CONCURRENT_ANIMALS, curveElapsed, total)); /* V1710 C: 라운드별 동시 타격 대상 수 */
      cfg.maxConcurrentMoles = cfg.reverseTarget ? others : targets;
      cfg.maxConcurrentAnimals = cfg.reverseTarget ? targets : others;
      if (cfg.relay) cfg.maxConcurrentMoles = 10; // 릴레이: 묶음 3 + 내려가는 앞 묶음·남은 일반 두더지 여유
      // 게이팅은 currentChapter() 로 직접 판정(§4) — cfg 의 현재값(예: bombChance)으로 게이팅을
      // 판단하면 커브 자체가 0에서 시작하는 라운드(막 켜진 라운드3의 t=0)와 아예 꺼진 라운드를
      // 구분할 수 없어, 켜진 라운드가 라운드 내내 0에 고정되는 버그가 있었다(Puppeteer 로 실측 확인).
      // V1157: bomb animals only in round 6; bomb moles everywhere else.
      cfg.maxConcurrentBombs = ch === 6 ? Math.round(MG.interpolate(MG.MAX_CONCURRENT_BOMBS, curveElapsed, total)) : 0;
      cfg.bombChance = ch >= 3 ? MG.interpolate(MG.BOMB_CHANCE_BY_ROUND, curveElapsed, total) : 0;
      cfg.strongBombChance = ch >= 4 ? MG.interpolate(MG.STRONG_BOMB_CHANCE_BY_ROUND, curveElapsed, total) : 0;
      if (currentLight() === 'easy') { cfg.maxConcurrentAnimals = 0; cfg.maxConcurrentBombs = 0; } // V1710 C 사용자: 아마추어는 색깔 두더지·폭탄 든 색깔 두더지 없음
      if (cfg.relay) { cfg.bombChance = 0; cfg.strongBombChance = 0; } // V1713 C 사용자: 릴레이(아마추어 6라운드)는 폭탄 두더지 없음
    }
    tuneWave(cfg, elapsed / roundSeconds());
  }

  // V2303 C 사용자: 1~8라운드 = 라운드 숫자만큼 연속 출현. 라운드가 올라도 머무는 시간은 그대로, 다음 두더지까지의 간격만 좁아짐(라운드 뒤로 갈수록 더).
  // V2305 C 사용자: 노말·프로가 처음부터 빨랐음 → 머무는 시간(=몸짓 속도)은 느긋하게 시작해 라운드 안에서도, 높은 라운드일수록 짧아짐. 아마추어는 확정값 1.25초 그대로.
  const WAVE_STAY = { mid: [1.9, 1.2], legend: [1.7, 1.05] }; // [1라운드 시작, 8라운드 끝] 초
  // V2346 C 사용자("게임이 어려워 조정하자" → "조금만" → "아주 조금만 쉽게"): 높은 라운드는 마지막 두더지에 손이 닿기 전에 들어감 → 손 속도에 맞춘 넉넉한 값 쪽으로 EASE(20%)만 옮김.
  // 더 쉽게/어렵게 = EASE 만 바꿀 것. 계산 = review/wave/human.cjs. gap = [1라운드, 8라운드] 초, base = 첫 두더지 머무는 초, hand = 다음 두더지까지 손이 가는 초
  const WAVE_TUNE = { easy: { gap: [0.34, 0.28], base: 1.8, hand: 0.55 }, mid: { gap: [0.24, 0.19], base: 1.6, hand: 0.34 }, legend: { gap: [0.23, 0.16], base: 1.45, hand: 0.285 } }, EASE = 0.2;
  // 아마추어 = 2·3타 없음. 노말·프로의 방해 두더지는 한 번에 1마리만.
  function tuneWave(cfg, k) {
    const round = currentChapter(), amateur = currentLight() === 'easy';
    cfg.relay = false;
    if (amateur) { cfg.multiHit = false; cfg.obstacles = false; }
    if (cfg.reverseTarget) { cfg.maxConcurrentAnimals = 12; cfg.maxConcurrentMoles = Math.min(cfg.maxConcurrentMoles, 1); }
    else { cfg.maxConcurrentMoles = 12; cfg.maxConcurrentAnimals = cfg.dualTarget && !amateur ? 12 : Math.min(cfg.maxConcurrentAnimals, 1); }
    cfg.maxConcurrentBombs = Math.min(cfg.maxConcurrentBombs, 1);
    const range = WAVE_STAY[currentLight()], t = Math.max(0, Math.min(1, k)), late = 0.6 * (round - 1) / 7 + 0.4 * t;
    const gap0 = (0.24 - 0.12 * (round - 1) / 7) * (1 - 0.25 * t), stay0 = range ? range[0] + (range[1] - range[0]) * late : 1.25;
    const tune = WAVE_TUNE[currentLight()] || WAVE_TUNE.easy, gap1 = (tune.gap[0] + (tune.gap[1] - tune.gap[0]) * (round - 1) / 7) * (1 - 0.10 * t), stay1 = Math.max(stay0, (tune.base + (round - 1) * (tune.hand - gap1)) * (1 - 0.08 * t));
    cfg.wave = { count: round, gap: gap0 + (gap1 - gap0) * EASE, stay: stay0 + (stay1 - stay0) * EASE, rest: 0.03,
      pace: 1 + 0.6 * (0.35 * (round - 1) / 7 + 0.65 * Math.max(0, Math.min(1, k))) }; // 몸짓 빠르기: 1라운드 시작 1배 → 8라운드 시작 1.2배 → 8라운드 끝 1.6배
  }

  // ---------- 메인 루프 ----------
  function loop(now) {
    if (!state || state.ended || !run || !run.combo) return;
    if (state.paused || document.hidden) { lastTime = now; rafId = requestAnimationFrame(loop); return; }
    const elapsed = Math.max(0, (now - lastTime) / 1000);
    lastTime = Math.max(lastTime, now);
    // Limit simulation steps and freeze the hit animation without slowing the round clock.
    const rawDt = Math.min(0.1, elapsed);
    const dt = (now < state.hitstopUntil) ? 0 : rawDt;

    if (!state.pausedByFever) {
      state.timeRemaining -= elapsed;
      if (state.timeRemaining <= 1e-6) {
        state.timeRemaining = 0;
        updateHUD();
        roundComplete();
        return;
      }
    }

    tickAiSkill(now);
    if (!state.feverEventActive) updateLiveDifficulty(); else state.config.wave = null; // 피버는 예전처럼 동시 출현
    // 피버타임은 라운드 진행의 연장이 아니라 독립된 미니게임(사용자 지정: "기존 게임진행의
    // 연장이 아니라, 피버타임용 게임이라고 생각하면됨") — updateLiveDifficulty() 가 매프레임
    // 재계산해버리는 라운드 커브를 덮어써서, 항상 전신(1타)만 최대 8마리 동시 출현시킨다
    // (사용자 지정: "두더지 전신만... 2,3,4타 두저지 등장 NO... 구멍 8개에서 동시 출현").
    if (state.feverTransitioning || state.feverResultShown) {
      // 제자리 회전 전환 동안, 그리고 20초 종료 후 결과창이 떠 있는 동안은 완전히 정지 — 새
      // 두더지/동물/폭탄 스폰 자체를 막는다(사용자 지정: "전환타임에는 두더지가 안나오는거야",
      // "카운트가 끝나도 두더지가 올라오는 소리 계속 들린다. 게임복귀 화면있는곳에서").
      // 이미 떠 있던 건 forceRetreatAll() 로 이미 퇴장 처리됐으므로 tick() 은 그 퇴장
      // 애니메이션만 마저 진행.
      state.config.maxConcurrentMoles = 0;
      state.config.maxConcurrentAnimals = 0;
      state.config.maxConcurrentBombs = 0;
      state.config.maxConcurrentItems = 0;
    } else if (state.feverEventActive) {
      // 전신(1타) 두더지만 — 동물/폭탄/아이템 섞이면 헛방(실패) 판정이 나서 순수 두더지잡기가
      // 안 됨(사용자 보고: "피버타임에 실패가 뜨노? 전신두더지만 출현시켜야하는데").
      state.config.multiHit = false;
      state.config.maxConcurrentMoles = 8;
      state.config.maxConcurrentAnimals = 0;
      state.config.maxConcurrentBombs = 0;
      state.config.maxConcurrentItems = 0;
    }
    const allowSpawns = !state.feverTransitioning && !state.feverResultShown && (state.pausedByFever || state.timeRemaining > 1);
    const tickResult = state.scheduler.tick(dt, allowSpawns);
    const impacted = targetRimImpacts.get(state.scheduler);
    if (impacted) tickResult.expired.forEach(pop => impacted.delete(pop.id));
    // 타겟(§8·§10 에 따라 두더지 또는 동물일 수 있음)을 처치 못 하고 시간초과로 놓치면
    // 헛방·방해물과 동일하게 콤보 초기화. 단, 피버타임 진입 연출(10초) 동안엔 플레이어가
    // 아직 손 쓸 수 없는 상태라 이 시간초과로 콤보가 깎이면 안 된다(사용자가 콤보100으로
    // 트리거해놓고 전광판엔 0이 뜨는 버그로 발견 — 스폰은 계속 돌지만 판정만 유예).
    // V1422 C: 폭탄 든 두더지는 피하는 게 정답 — 시간초과로 들어가도 콤보 안 끊김(AI 도 폭탄 두더지는 피해서 콤보가 끊기던 원인)
    if (!state.pausedByFever && tickResult.expired.some((e) => effectiveHitType(state.config, e.type) === 'mole' && e.timedOut && !e.bomb && !e.good)) run.combo.onObstacleHit();
    if (!state.pausedByFever) tickResult.expired.forEach((e) => { if (e.behavior === 'smoke' && e.timedOut && !e.good && effectiveHitType(state.config, e.type) === 'mole') smokeCover(e.regionId); /* V1713 C: 타격 대상일 때만 */ }); // V1710 C 사용자: 담배 두더지 놓치면 연기
    tickResult.spawned.forEach((p) => { if (p.golden) goldenFx(p); }); // V1711 C 사용자: 황금 두더지 반짝임
    funTick();
    // "의문사" 방지(사용자 지정) — 무적 중에 올라온 방해물은, 그 사이 무적이 끝나도
    // 계속 안전 취급되도록 스폰 순간에 낙인찍는다(spawn-scheduler.js 가 그대로 전달).
    if (alipunchInvincible()) {
      tickResult.spawned.forEach((p) => {
        if ((effectiveHitType(state.config, p.type) === 'animal') || p.type === 'bomb' || p.bombKind) p.safeAlways = true;
      });
    }
    state.laneHammer.update(rawDt); // 망치는 히트스톱과 무관하게 부드럽게
    if(state.feverWeapon)state.feverWeapon.update(rawDt);
    if (state.aliClones.length) state.aliClones.forEach((g) => g.update(rawDt)); // 알리펀치 분신 글러브
    // 방금 그 타격(예: 폭탄으로 하트 0)이 laneHammer 의 impact 콜백을 통해 동기적으로
    // finish()/roundComplete() 를 이미 불렀을 수 있다 — 그러면 이 프레임의 나머지(재렌더·
    // 다음 rAF 예약)를 마저 돌리면 방금 finish() 가 지운 상태(resetHot·팝 clear)를
    // 도로 덮어써버린다(사용자 보고 — 폭탄 실패 후 다이얼패드에 원형 하이라이트가 남는 버그).
    if (state.ended) return;
    syncPops();

    updateHUD();
    rafId = requestAnimationFrame(loop);
  }

  // 점수 배율 — 라이트(난이도) × 피버타임. 사용자 지정 표.
  const SCORE_MULT = {
    easy:   { base: 1,   fever: 1.2 }, // 라이트 ON (피버 ×1.2, 사용자 지정 V1312 C)
    mid:    { base: 1.2, fever: 1.5 }, // 라이트 DIM
    legend: { base: 2,   fever: 3 }    // 라이트 OFF
  };
  // 피버타임 = 콤보 50 이상. 라운드1(구챕터1~3 병합)은 obstacles 게이트(40초부터, 구챕터3부터
  // 켜지던 것과 동일 시점) 이후부터만, 라운드2~8은 항상 가능.
  function isFever() {
    if (state && state.feverEventActive) return true; // 피버 콤보가 0 부터라도 피버 배율은 그대로
    return !!(run && run.combo.combo >= 50 && (currentChapter() !== 1 || (state && state.config && state.config.obstacles)));
  }
  // ---------- V1710 C 사용자: 재미 요소 6종 ----------
  // 성격별 점수(도둑 ×2·휴대폰 ×0.5), 황금 ×5, 마지막 10초 러시 ×2, 콤보 단계(10/20/30 → ×1.2/×1.5/×2)
  const PERSONALITY_SCORE = { thief: 2, phone: 0.5 };
  const COIN_DROP = { thief: 1, golden: 5 };
  const RUSH_SECONDS = 10;
  const SMOKE_MS = 2000; // 담배 연기: 2초 동안 칸 가림
  function comboTier(c) { return c >= 30 ? 2 : c >= 20 ? 1.5 : c >= 10 ? 1.2 : 1; }
  function isRush() { return !!(state && !state.feverEventActive && state.timeRemaining > 0 && state.timeRemaining <= RUSH_SECONDS); }
  function hitBonus(r) { return (r.golden ? 5 : (PERSONALITY_SCORE[r.behavior] || 1)) * (isRush() ? 2 : 1) * comboTier(run.combo.combo + 1); }
  function funTick() { // 루프에서 매 프레임: 러시 시작 알림
    if (!state || state.ended) return;
    const board = document.getElementById('mole-board'); if (!board) return;
    const elapsed = roundSeconds() - state.timeRemaining;
    const rush = isRush();
    if (rush && !state.rushOn) { state.rushOn = true; moleSfx().play('rush', .85); MG.HitFx.skillWord(board, I18N.lang === 'ko' ? '⚡ 러시! 점수 ×2' : '⚡ RUSH! Score ×2'); document.getElementById('game-screen')?.classList.add('gs-rush'); setBgmRate(1.15); }
    if (!rush && state.rushOn && state.timeRemaining > RUSH_SECONDS) { state.rushOn = false; document.getElementById('game-screen')?.classList.remove('gs-rush'); setBgmRate(1); }
  }
  function setBgmRate(k) { document.querySelectorAll('audio').forEach((a) => { try { a.playbackRate = k; } catch (e) { /* 무시 */ } }); } // 러시: 배경음 조금 빠르게
  function funTextAt(board, xFrac, yFrac, html) { return MG.HitFx.spawnTop(board, 'hit-fx-fun', xFrac, yFrac, html); } // V1717 C: 두더지 그림보다 앞
  // V1711 C 사용자: 황금 두더지 — 나올 때 빛 고리 + 반짝이(머무는 동안), 등장 소리·"✨"
  function goldenFx(p) {
    const field = state.feverField;
    const board = document.getElementById(field && p.regionId >= field.count ? 'fever-hole-board' : 'mole-board'); if (!board) return;
    const g = roundGridSize(), d = MG.HitFx.spawnTop(board, 'hit-fx-golden', p.x, p.y, '<i></i><b>✦</b><b>✧</b><b>✦</b><b>✧</b><b>✦</b>', 7000); // V1717 C 사용자: 두더지 그림보다 앞
    d.style.width = (board.getBoundingClientRect().width / g * .95) + 'px'; d.style.setProperty('--g', g);
    const owner = state, popId = p.id, t0 = performance.now();
    (function watch() { // 두더지가 잡히거나 내려가면 바로 끔
      const live = d.isConnected && state === owner && owner.scheduler.getActivePops().some((q) => q.id === popId && !q.dying && !(q.sinkIn > 0));
      if (!live || performance.now() - t0 > 6000) { d.classList.add('is-out'); setTimeout(() => d.remove(), 250); return; }
      if (MG.ClayRoundOne?.isActive?.()) {
        const face = MG.ClayRoundOne.goldenFace?.(p.regionId);
        d.style.visibility = face ? '' : 'hidden';
        if (face) {
          d.style.left = face.x + 'px';
          d.style.top = face.y + 'px';
          d.style.width = (face.cellWidth * .72) + 'px';
        }
        requestAnimationFrame(watch);
      } else {
        d.style.visibility = '';
        setTimeout(watch, 120);
      }
    })();
    funTextAt(board, p.x, p.y - 0.12, '✨');
    if (MG.HitFx.hammerPop) MG.HitFx.hammerPop();
  }
  // 방귀 두더지를 놓치면 연기가 옆 칸(상하좌우)을 잠깐 가림
  function smokeCover(regionId) {
    if (!state || state.ended) return;
    const board = document.getElementById('mole-board'); if (!board) return;
    const g = roundGridSize(), id = regionId % (g * g), row = Math.floor(id / g), col = id % g;
    /* V1716 C 사용자: 연기 투명도 30% — 두더지는 그리고, 그 위(두더지 그림보다 위 층)에 반투명 연기를 칸 크기로 덮음 */
    const br = board.getBoundingClientRect(), cw = br.width / g, ch = br.height / g;
    // Smoke is attached to body, so copy the board's radius before drawing it.
    const cellRadius = getComputedStyle(board).getPropertyValue('--cell-radius').trim();
    for (const [dr, dc] of [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const r2 = row + dr, c2 = col + dc; if (r2 < 0 || c2 < 0 || r2 >= g || c2 >= g) continue;
      const rid = r2 * g + c2 + (regionId - id); // V1717 C 사용자: 무기 자리(캐논·묠니르·킹판취 칸)는 구멍이 없으니 연기도 안 덮음
      if (state.spawnPoints && !state.spawnPoints.some((sp) => sp.regionId === rid)) continue;
      const d = document.createElement('div'); d.className = 'hit-fx-smoke hit-fx-smoke--top hit-fx-smoke--fart'; // V1727 C 사용자: 담배 → 방귀(노란 초록 연기)
      d.style.left = (br.left + (c2 + 0.5) * cw) + 'px';
      d.style.top = (br.top + (r2 + 0.5) * ch) + 'px';
      d.style.width = cw + 'px';
      d.style.height = ch + 'px';
      if (cellRadius) d.style.setProperty('--cell-radius', cellRadius);
      // V2297 C 사용자: 진짜 연기처럼 — 연기 조각 3개가 방귀 뀐 칸 쪽에서 밀려와 돌며 부풀고 위로 흩어짐(모양은 cyber-skin.css)
      for (let i = 0; i < 3; i++) {
        const p = document.createElement('i'), r = (n) => (Math.random() - 0.5) * n, far = dr || dc;
        p.style.cssText = `--k:${(i + r2 + c2) % 3};--x0:${(-dc * 62 + r(24)).toFixed(0)}%;--y0:${(-dr * 62 + r(20) + 12).toFixed(0)}%;--x1:${((i % 2 ? 1 : -1) * (8 + Math.random() * 18)).toFixed(0)}%;--y1:${(r(36) + (i - 1) * 16).toFixed(0)}%;--x2:${r(70).toFixed(0)}%;--r0:${r(120).toFixed(0)}deg;--r1:${((i % 2 ? 1 : -1) * (35 + Math.random() * 55)).toFixed(0)}deg;--s:${(0.78 + Math.random() * 0.34).toFixed(2)};--d:${((far ? 110 : 0) + i * 90)}ms`;
        d.appendChild(p);
      }
      document.body.appendChild(d); setTimeout(() => d.remove(), SMOKE_MS + 450);
    }
  }
  function currentScoreMult() {
    const m = SCORE_MULT[currentDifficulty()] || SCORE_MULT.easy;
    return isFever() ? m.fever : m.base; /* V2249 C 사용자: 무기 강화 단계당 두더지팡 점수 +1% 없앰(오더 없이 들어간 효과) — 강화는 발동 확률 +1%만 */
  }
  function updateFeverHud() {
    const b = document.getElementById('fever-badge');
    if (b) b.hidden = !isFever();
  }
  // 콤보 100 달성 → 상단에 "+❤️" 이모티콘 잠깐.
  function showComboHeartPop() {
    const el = document.getElementById('combo-heart-pop');
    if (!el) return;
    el.textContent = '+❤️';
    el.classList.remove('is-pop');
    void el.offsetWidth;
    el.classList.add('is-pop');
  }

  function updateHUD() {
    if (!state || !run || !run.combo) return; // V1379 G: home/ended session has no combo state.
    MG.HUD.update({
      round: currentChapter(),
      light: currentDiff,
      lives: run.lives,
      timeRemaining: state.feverEventActive && state.feverEventUntil > 0 ? Math.max(0,(state.feverEventUntil-performance.now())/1000) : state.timeRemaining,
      timeTotal: state.feverEventActive ? 20 : roundSeconds(),
      combo: run.combo.combo,
      score: run.combo.score, // 1라운드부터 누적 (콤보·점수 한 통)
      modeLabel: chapterLabel(currentChapter()), // 게임화면 티커 맨 앞 = 현재 챕터 이름 ("두더지팡" 대체)
      chapterDesc: chapterDesc(currentChapter()) // 챕터2~10 안내문구 — 있으면 티커의 기존 팁 문구 대체(사용자 지정)
    });
    updateFeverHud();
    updateInvincibleHud();
    if (state.feverEventActive && state.feverEventUntil > 0 && sharedLaneControls) {
      const secondsLeft = (state.feverEventUntil - performance.now()) / 1000;
      sharedLaneControls.setFeverScoreboard(run.combo.combo, secondsLeft);
    }
  }

  const targetRimWeapons = {
    easy: ['hammer'],
    mid: ['cannon', 'goldhammer', 'alipunch'],
    legend: ['goldhammer', 'alipunch']
  };
  const targetRimImpacts = new WeakMap();

  function showsTargetRims() {
    return !state.order && !state.feverEventActive && targetRimWeapons[currentLight()]?.includes(state.weapon);
  }

  function syncPops() {
    const pops = state.scheduler.getActivePops();
    sharedPopElements.sync(pops);
    { const open = sharedPopElements.openRegions(); state.holeLayer?.setOpenHoles?.(open); state.feverHoles?.setOpenHoles?.(open); }
    if (!showsTargetRims()) return;

    const targets = new Set(), avoid = new Set();
    const impacted = targetRimImpacts.get(state.scheduler);
    if (!state.paused && !state.ended && (!state.introActive || state.tutorial) && !state.feverTransitioning && !state.feverResultShown) {
      for (const pop of pops) {
        // Hit resolution can happen before the animation reaches the target.
        if ((pop.dying && !pop.killed) || impacted?.has(pop.id)) continue;
        const kind = effectiveHitType(state.config, pop.type);
        // V2296 C 사용자: 치면 안 되는 것 = 빨간 외곽선(무적 중에는 쳐도 괜찮으니 빼 줌)
        if (pop.good || pop.bombKind || kind === 'animal' || kind === 'bomb') { if (!pop.killed && !pop.safeAlways && !alipunchInvincible()) avoid.add(pop.regionId); continue; }
        if (kind === 'mole') targets.add(pop.regionId);
      }
    }
    setHammerTargetRims(targets, avoid);
  }

  function setHammerTargetRims(targets, avoid) {
    // V2296 C 사용자: 두더지 외곽선 색으로 알림 — 금색 = 칠 것, 빨강 = 치지 말 것(그리기는 clay-round1-local.js)
    const bits = (set) => { let n = 0; set?.forEach((id) => { if (id >= 0 && id < 31) n |= 1 << id; }); return n; };
    MG.moleLit = bits(targets); MG.moleBad = bits(avoid);
    state?.holeLayer?.setTargetRims?.(targets);
    state?.feverHoles?.setTargetRims?.(targets);
  }

  // 모든 구멍 버튼의 hot 하이라이트를 끈다 (라운드 시작/시작 화면 복귀 시).
  function resetHot() {
    MG.HitFx.clearRoundEffects?.();
    setHammerTargetRims(new Set());
    if (!sharedLaneControls) return;
    sharedLaneControls.clearRoundFeedback?.();
    for (let id = 0; id < GRID_SIZE * GRID_SIZE; id++) {
      sharedLaneControls.setCellHot(id, false);
      sharedLaneControls.setBombIndicator(id, null);
    }
  }

  // 알리 펀치 무적 연출 잔류 버그 수정 — 루프가 멈추면(라운드 종료/홈 복귀 등)
  // updateInvincibleHud() 가 더 이상 안 불려서 보드 테두리·카운트다운·연기 아우라·황금
  // 글러브가 남아있었다. 성공/실패 결과화면 포함, 라운드가 끝나는 모든 경로에서 호출
  // (사용자 지정: "성공/실패 화면은 항상 스킬 효과가 안 나타나게 해야함").
  function clearInvincibleFx() {
    if (state) { state.quakeFxUntil = 0; state.aiUntil = 0; }
    const mb = document.getElementById('mole-board');
    if (mb) mb.classList.remove('mole-board--invincible');
    const gs = document.getElementById('game-screen');
    if (gs) gs.classList.remove('gs-invincible');
    const cd = document.getElementById('invincible-countdown');
    if (cd) cd.hidden = true;
    const aiCd = document.getElementById('ai-countdown');
    if (aiCd) aiCd.hidden = true;
  }

  // 피버타임 전용 — 보드 위 터치 좌표(0~1 분수)를 가장 가까운 구멍(regionId)으로 역산.
  // grid-partition.js 의 partition()과 정확히 같은 격자 공식(V_TOP/V_BOTTOM, gridSize)을 뒤집는다.
  const FEVER_GRID_V_TOP = 0.27;
  const FEVER_GRID_V_BOTTOM = 0.88;
  function regionIdFromBoardPoint(fx, fy) {
    if (MG.ClayRoundOne && MG.ClayRoundOne.isActive()) {
      const col = Math.max(0, Math.min(roundGridSize()-1, Math.floor(fx * roundGridSize())));
      const row = Math.max(0, Math.min(roundGridSize()-1, Math.floor(fy * roundGridSize())));
      const point = state.spawnPoints.find(s => s.col === col && s.row === row);
      return point ? point.regionId : null;
    }
    const gridSize = Math.round(Math.sqrt(state.spawnPoints.length));
    const vStep = gridSize > 1 ? (FEVER_GRID_V_BOTTOM - FEVER_GRID_V_TOP) / (gridSize - 1) : 0;
    let col = Math.round(fx * gridSize - 0.5);
    col = Math.max(0, Math.min(gridSize - 1, col));
    let row = vStep > 0 ? Math.round((fy - FEVER_GRID_V_TOP) / vStep) : 0;
    row = Math.max(0, Math.min(gridSize - 1, row));
    const sp = state.spawnPoints.find((s) => s.col === col && s.row === row);
    return sp ? sp.regionId : null;
  }

  // ---------- 구멍 버튼 입력 → 그 구멍 타격 ----------
  function handleCell(regionId, hitOptions) {
    const source = hitOptions && hitOptions.source || 'player';
    recordInputTrace('handler', { regionId });
    if (state && state.tutorial) return state.tutorial.hit(regionId); // V2304 C 튜토리얼: 연습 판정만(하트·점수 그대로)
    if (state && state.order) return orderHandleCell(regionId); // V1722 C: '순서대로 잡아라'는 전용 판정
    if (state && state.feverField) {
      if (state.ended || state.paused || state.feverTransitioning || state.feverResultShown || performance.now() >= state.feverEventUntil) return false;
      const point=state.spawnPoints.find(p=>p.regionId===regionId);
      if (!point || (state.feverField.king && regionId < state.feverField.count)) return false; // 대왕을 직접 눌러도 콤보가 끊기지 않게
      const results=state.scheduler.resolveRegion(regionId);
      const field = state.feverField, lower = regionId >= field.count, token = sessionGen;
      const weapon=lower?state.feverWeapon:state.laneHammer;
      const frameKey=sharedPopElements.frameKeyAt?sharedPopElements.frameKeyAt(regionId):null;
      weapon.strike(point.x,point.y,()=>{
        if(token!==sessionGen||!state||state.ended||state.feverField!==field||state.feverResultShown)return;
        onHammerImpact(point.x,point.y,results,{regionId,source:'player',noHitstop:true,
          board:document.getElementById(lower?'fever-hole-board':'mole-board')});
        if(field.king&&results.some(r=>r&&r.type==='mole'&&r.done&&!r.juggle))hitFeverKing(field);
      }, frameKey, regionId % field.count);
      return false;
    }
    if (!state || state.ended || state.introActive || state.paused) {
      recordInputTrace('skip', { regionId, reason: !state ? 'no-state' : state.ended ? 'ended' : state.introActive ? 'intro' : 'paused' });
      return false;
    }
    const sp = state.spawnPoints.find((s) => s.regionId === regionId);
    if (!sp) { recordInputTrace('skip', { regionId, reason: 'no-spawn-point' }); return false; } // 대포 모드에서 없앤 구멍(15) 탭 = 무시
    // Already-resolved targets remain harmless to tap, but every tap still moves the weapon.
    const regionPops = state.scheduler.getActivePops().filter((q) => q.regionId === regionId);
    const ignoreHit = !!(state.quakePending && state.quakePending.has(regionId)) ||
      (regionPops.some((q) => q.dying) && !regionPops.some((q) => !q.dying));
    // Use a visual-only result instead of resolving a defeated target a second time.
    // The impact handler skips ignored results, so no score, damage or combo penalty is repeated.
    const results = ignoreHit
      ? [{ type: regionPops.length ? regionPops[0].type : 'mole', regionId, ignored: true, xFrac: sp.x, yFrac: sp.y }]
      : state.scheduler.resolveRegion(regionId, state.weapon === 'alipunch' ? { alipunch: true } : undefined);
    recordInputTrace('resolved', { regionId });

    const primary = results[0] || null;
    const struck = primary && regionPops.find((p) => p.id === primary.popId);
    const doubleChance = state.config.costumeEffects && state.config.costumeEffects.doubleHitChance || 0;
    if (source === 'player' && doubleChance > 0 && primary && !primary.ignored && !primary.juggle && primary.done &&
        primary.type === 'mole' && effectiveHitType(state.config, primary.type) === 'mole' && !primary.bombKind && struck && struck.hitsRequired === 1) {
      state.costumeStats.doubleRolls++;
      if (state.rng.next() < doubleChance) {
        const extra = state.scheduler.resolveHit(primary.popId, { doubleHit: true });
        if (extra) { results.push(extra); state.costumeStats.doubleProcs++; state.costumeStats.doubleHits++; recordInputTrace('costume-double-hit', { popId: primary.popId, regionId }); }
      }
    }
    const targetX = primary ? primary.xFrac : sp.x;
    const targetY = primary ? primary.yFrac : sp.y;

    // 두더지 현재 프레임(전신/빠끔1/빠끔2/모자)에 따라 망치 타격점 높이가 달라진다 — 헬멧을 때린다.
    const frameKey = sharedPopElements.frameKeyAt ? sharedPopElements.frameKeyAt(regionId) : null;
    // regionId 는 알리 펀치가 어느 글러브·펀치스타일로 때릴지 구역 판정에 쓴다(다른 무기는 무시).
    state.laneHammer.strike(targetX, targetY, () => onHammerImpact(targetX, targetY, results, { regionId, source }), frameKey, regionId);
    recordInputTrace('strike-queued', { regionId });

    // 대포 연사: 이번 첫 타에 burst 가 떴으면 — 라운드6처럼 동물이 실제 타겟인 경우도 포함해
    // 남은 타격을 자동 연속 발사한다. 원본 타입이 아니라 유효 타겟 타입으로 판정한다.
    if (primary && effectiveHitType(state.config, primary.type) === 'mole' && primary.burst && primary.done === false && primary.hitsTaken === 1) {
      MG.HitFx.burstWord(document.getElementById('mole-board'), primary.xFrac, primary.yFrac);
      if (sharedLaneControls) sharedLaneControls.flashBurst(regionId); // 이번(유저) 샷 = 골드 링
      burstAutoFire(regionId, primary.hitsRequired - 1);
    }

    // 골드해머 지진: "실제 타겟" 타격 성공 시(중간타 포함, 저글/무시 제외) 15% 발동. 예전엔
    // primary.type==='mole' 원본 타입만 봐서, 라운드6(reverseTarget=동물이 타겟)에서 두더지
    // (=방해물)를 잘못 쳐도 지진이 발동 → 연쇄로 주변 두더지(=방해물)를 더 때려 페널티만 쌓이는
    // 버그가 있었음(사용자 리포트) — effectiveHitType 으로 "진짜 타겟"인지 판정하도록 수정.
    if (state.weapon === 'goldhammer' && primary && effectiveHitType(state.config, primary.type) === 'mole' && typeof primary.done === 'boolean') {
      if (forceQuakeNext || state.rng.next() < QUAKE_CHANCE + (MG.Workshop ? MG.Workshop.weaponChanceBonus('goldhammer') : 0)) {
        forceQuakeNext = false;
        document.querySelectorAll('#mole-hammer-layer .lane-hammer--gold > img').forEach((im) => goldZap(im)); // V1409 C 사용자: 지진 발동 = 무기에 파란 번개
        const owner = state;
        setTimeout(() => { if (state === owner && !owner.ended) quakeRipple(regionId, 0); }, 40);
      }
    }

    // 버튼 이펙트 색: 헛방(구멍에 아무것도 없음) 또는 폭탄이면 빨간색.
    // 알리 펀치 무적 중엔 폭탄도 안전한 타격이므로 빨간색 아님(초록).
    return !ignoreHit && (results.length === 0 || (results.some((r) => (r.type === 'bomb' || r.bombKind) && !r.safe) && !alipunchInvincible()));
  }

  // ---------- 골드해머: 지진 ----------
  // 발동 구멍 + 주변 8칸의 두더지에게 "지진 분신 골드해머"가 날아가 각 1대씩 (1타=처치, 다타=한 단계).
  // 폭탄·장애물·동물은 스킵. 자동타격당한 두더지도 각자 15% 재발동 → 연쇄. 콤보·점수는 반영,
  // hitstop 은 안 건다(플레이어 직접타격만). 분신 포즈는 목표 구멍의 다이얼패드 위치 기준(사용자 지정).
  const QUAKE_CHANCE = 0.15;
  const QUAKE_MAX_DEPTH = 4;
  const QUAKE_CLONE_GAP = 55; // ms — 분신들 시차 연타
  let forceQuakeNext = false; // __debugForceQuake

  // 분신 포즈 = 목표 구멍의 다이얼패드 위치 기준 (사용자 지정).
  //  ✱·0·#(12·13·14) = 0°(옆면, 아래로 내리침) / 연락처·키패드·최근기록(3·7·11) = 90°(정면, 직선 찌르기) / 나머지 = 45°(대각선, 내리침)
  function quakeCloneKind(regionId) {
    if (regionId === 12 || regionId === 13 || regionId === 14) return '0';
    if (regionId === 3 || regionId === 7 || regionId === 11) return '90';
    return '45';
  }
  // V1409 C 사용자: 골드 묠니르 지진 발동 때 무기에 파란 번개(제작소 황금알 망치와 같은 GPT 그림 6장, 같은 각도라 그대로 교체)
  // 버벅임 방지: 게임용 작은 그림(258×360) + 미리 디코드해 메모리에 붙잡아 둠 + 동시에 번개 도는 망치는 최대 4개
  const GOLD_ZAP = [1, 2, 3, 4, 5, 6].map((n) => 'assets/weapons/goldpaw-zap' + n + '-v1409.webp');
  const GOLD_ZAP_KEEP = [];
  let goldZapActive = 0;
  const GOLD_ZAP90 = [1, 2].map((n) => 'assets/weapons/goldpaw-90-zap' + n + '-v1409.webp'); // 맨 오른쪽 줄 정면 분신용
  function goldZap(img, ms = 720, frames = GOLD_ZAP) {
    if (!img || !MG.Workshop || MG.Workshop.weaponLevel('goldhammer') <= 0 || (!img.dataset.zapOrig && goldZapActive >= 4)) return;
    if (!img.dataset.zapOrig) goldZapActive++;
    if (!img.dataset.zapOrig) img.dataset.zapOrig = img.getAttribute('src');
    img.classList.add('is-enhance-zap');
    clearInterval(img._zapT);
    let i = 0;
    img.src = frames[0];
    img._zapT = setInterval(() => {
      i++;
      if (i * 80 >= ms || !img.isConnected) { clearInterval(img._zapT); img.src = img.dataset.zapOrig; delete img.dataset.zapOrig; img.classList.remove('is-enhance-zap'); goldZapActive = Math.max(0, goldZapActive - 1); return; }
      img.src = frames[i % frames.length];
    }, 80);
  }
  function quakeClonePose(regionId) {
    const kind = quakeCloneKind(regionId);
    // 45(대각선)는 전용 스프라이트 없이 기본 대기 포즈(goldhammer.png, 이미 로드돼있음)를 그대로 쓴다.
    if (kind === '90') return 'assets/weapons/goldpaw-90-v1385.webp'; // V1385 C: 맨 오른쪽 줄 = 야오 10번
    if (kind === '45') return 'assets/weapons/goldpaw-v1382.webp'; // V1382 C: 0°(맨아래줄)·90°(맨오른쪽줄)는 야오 회전 그림 고른 뒤 교체
    return 'assets/weapons/goldhammer-' + kind + '.png';
  }

  // V1385 C 사용자: 골드 분신은 메인 타격 모션 그대로(맨 오른쪽 줄만 야오10 정면 찌르기 그림).
  // 메인과 같은 설정의 망치를 하나 더 만들어 휘두르고, 돌아오는 동안 사라지게 한 뒤 지운다.
  function goldStrikeClone(fxLayer, regionId, x, y, onHit, frameKey) {
    const gold = state?.weapon === 'goldhammer';
    const showZap = gold && !state.order;
    // V1386 C 사용자: 뿅망치는 맨 오른쪽 줄도 메인 동작(정면 찌르기는 골드만).
    const kind = quakeCloneKind(regionId);
    if (!state || !state.goldCloneOpts || (kind === '90' && gold)) {
      MG.HitFx.quakeClone(fxLayer, quakeClonePose(regionId), x, y, kind, onHit);
      if(gold)MG.GameHammerModels?.create({el:fxLayer.lastElementChild,layer:fxLayer,img:fxLayer.lastElementChild,id:'goldhammer',clone:true,selfImage:true});
      if (showZap && kind === '90') goldZap(fxLayer.lastElementChild, 400, GOLD_ZAP90); // V1409 C 사용자: 오른쪽 줄 분신도 번개(2장)
      return;
    }
    const clone = MG.LaneHammer.create(Object.assign({}, state.goldCloneOpts, { layer: fxLayer }));
    const owner=state,generation=sessionGen;
    const el = fxLayer.lastElementChild;
    if (showZap) goldZap(el.querySelector('img'));
    clone.strike(x, y, onHit, frameKey);
    let last = performance.now();
    (function tick(now) {
      if(state!==owner||sessionGen!==generation||owner.ended){clone.clear();return;}
      clone.update(Math.min(0.05, Math.max(0, (now - last) / 1000))); last = now;
      if (clone.isBusy()) { requestAnimationFrame(tick); return; }
      el.classList.add('is-fading');
      setTimeout(() => clone.clear(), 220);
    })(last);
  }

  function quakeNeighbors(regionId) {
    const row = Math.floor(regionId / GRID_SIZE), col = regionId % GRID_SIZE;
    const out = [];
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nr = row + dr, nc = col + dc;
        if (nr < 0 || nr >= GRID_SIZE || nc < 0 || nc >= GRID_SIZE) continue;
        out.push(nr * GRID_SIZE + nc);
      }
    }
    return out;
  }

  // 이 라운드의 '진짜 타겟'(역할반전이면 동물)이 살아 있는 구멍 — 타겟팅·AI 스킬 공용. 폭탄 든 두더지·가라앉는 중 제외.
  function liveTargetAt(id, pops = state.scheduler.getActivePops()) {
    return pops.find((q) => q.regionId === id && !q.good && effectiveHitType(state.config, q.type) === 'mole' && !q.bombKind && !q.dying && !q.killed && !(q.sinkIn > 0));
  }
  function liveObstacleAt(id, pops = state.scheduler.getActivePops()) {
    return pops.find((q) => q.regionId === id && (q.good || effectiveHitType(state.config, q.type) === 'animal') && !q.bombKind && !q.dying && !q.killed && !(q.sinkIn > 0));
  }

  function quakeRipple(originId, depth) {
    depth = depth || 0;
    if (!state || state.ended || depth > QUAKE_MAX_DEPTH) return;
    const quakeState = state;
    const extendQuakeHud = () => {
      if (state === quakeState && !quakeState.ended) {
        quakeState.quakeFxUntil = Math.max(quakeState.quakeFxUntil || 0, performance.now() + 640);
      }
    };
    extendQuakeHud();
    const fxLayer = document.getElementById('mole-hammer-layer'); // overflow:visible — 분신이 보드 밖에서 날아듦
    const area = [originId].concat(quakeNeighbors(originId))
      .filter((id) => state.spawnPoints.some((s) => s.regionId === id));

    // 지진 처리 중엔 이 구역에 새 두더지가 안 뜨게 잠갔다가, 연출(lane-controls.js
    // flashQuakeArea 와 같은 640ms) 끝나면 푼다(사용자 지정). scheduler 참조를 미리 붙잡아
    // 둬야 그 사이 라운드가 넘어가 새 scheduler 가 생겨도 엉뚱한 걸 풀지 않는다.
    const lockedScheduler = state.scheduler;
    lockedScheduler.lockMoleRegions(area);
    setTimeout(() => { lockedScheduler.unlockMoleRegions(area); }, 640);

    sharedLaneControls?.flashQuakeArea(area, null, depth === 0 ? originId : null);

    const targets = quakeNeighbors(originId).filter((id) =>
      state.spawnPoints.some((s) => s.regionId === id) && liveTargetAt(id)); // V1430 C: 그 라운드 대상만(6라운드=동물), 폭탄 든 것 제외

    targets.forEach((id, k) => {
      setTimeout(() => {
        if (state !== quakeState || quakeState.ended) return;
        const p = liveTargetAt(id);
        if (!p) return;
        const res = state.scheduler.resolveRegion(id, { quake: true });
        if (!res.length || res.every((r) => r.ignored)) return;
        if (!state.quakePending) state.quakePending = new Set();
        state.quakePending.add(id);
        extendQuakeHud();
        const fk = sharedPopElements.frameKeyAt ? sharedPopElements.frameKeyAt(id) : null;
        goldStrikeClone(fxLayer, id, p.x, p.y, () => {
          if (state !== quakeState || quakeState.ended) return;
          if (quakeState.quakePending) quakeState.quakePending.delete(id);
          extendQuakeHud();
          onHammerImpact(p.x, p.y, res, { noHitstop: true });
          if (res.some((r) => effectiveHitType(quakeState.config, r.type) === 'mole' && r.done)) sharedLaneControls?.flashQuakeHit(id);
          if (!forceQuakeNext && state.rng.next() < QUAKE_CHANCE + (MG.Workshop ? MG.Workshop.weaponChanceBonus('goldhammer') : 0)) quakeRipple(id, depth + 1);
        }, fk);
      }, k * QUAKE_CLONE_GAP);
    });
  }

  // 연사 자동샷 — n 발(3타=2발, 2타=1발)을 BURST_SHOT_GAP 간격으로 대포 재발사.
  const BURST_SHOT_GAP = 190; // ms
  function burstAutoFire(regionId, n, i) {
    i = i || 0;
    if (i >= n || !state || state.ended) return;
    const owner = state;
    setTimeout(() => {
      if (state !== owner || owner.ended) return;
      const sp = state.spawnPoints.find((s) => s.regionId === regionId);
      const res = state.scheduler.resolveRegion(regionId, { burst: true });
      const pr = res[0] || null;
      const tx = pr ? pr.xFrac : (sp ? sp.x : 0.5);
      const ty = pr ? pr.yFrac : (sp ? sp.y : 0.5);
      const fk = sharedPopElements.frameKeyAt ? sharedPopElements.frameKeyAt(regionId) : null;
      if (sharedLaneControls) sharedLaneControls.flashBurst(regionId); // 자동샷 = 골드 링 (대포 3발과 동기)
      state.laneHammer.strike(tx, ty, () => { if (state === owner && !owner.ended) onHammerImpact(tx, ty, res); }, fk);
      burstAutoFire(regionId, n, i + 1);
    }, BURST_SHOT_GAP);
  }

  // 돌주먹 무적은 방해물 타격 페널티를 막는다. 폭탄을 든 대상은 별도 판정을 거친다.
  function alipunchInvincible() {
    return state.weapon === 'alipunch' && performance.now() < state.alipunchInvincibleUntil;
  }

  // 챕터8(reverseTarget): 동물이 타겟·두더지가 방해물 → 서로 바꿔서 취급.
  // 챕터10(dualTarget): 두더지·동물 둘 다 타겟 → 동물도 "mole"로 취급.
  // 그 외(item·bomb, 일반 챕터)는 그대로. 스프라이트(무엇으로 보이는지)는 건드리지 않고
  // 이 타격의 점수/연출/페널티 분기만 바꾼다.
  function effectiveHitType(cfg, type) {
    if (type !== 'mole' && type !== 'animal') return type;
    if (cfg && cfg.dualTarget) return 'mole';
    if (cfg && cfg.reverseTarget) return type === 'mole' ? 'animal' : 'mole';
    return type;
  }

  function blockBombHit(board, hit) {
    run.shield = false;
    MG.HitFx.juggle(board, hit.xFrac, hit.yFrac);
    if (sharedPopElements) sharedPopElements.guard(hit.popId);
    updateShieldHud();
  }

  function onHammerImpact(hitXFrac, hitYFrac, results, opts) {
    recordInputTrace('impact', { regionId: opts && opts.regionId });
    if (!state || state.ended || !run || !run.combo) return;
    if (state.feverTransitioning) return; // 사용자: 피버 판정 뒤 이미 휘두르던 망치(빠른 타격·AI)가 닿아도 콤보가 안 올라감 — 딱 100단위에서 피버
    const board = opts && opts.board || document.getElementById('mole-board');
    const cfg = state.config || {};
    let moleHits = 0;
    run.combo.setMult(currentScoreMult()); // 라이트·피버 배율 (이번 타격에 적용)

    results.forEach((r) => {
      if (r.ignored) return; // 연타 쿨다운 중 타격 — 점수·연출·콤보 변화 없음 (헛방도 아님)
      // V1703 C: 일반 두더지(good)는 언제나 때리면 안 되는 방해물(색깔 두더지와 같은 처리: 하트-1, 콤보 리셋)
      const effType = r.good ? 'animal' : effectiveHitType(cfg, r.type);
      if (showsTargetRims() && effType === 'mole' && !r.bombKind && typeof r.done === 'boolean') {
        let impacted = targetRimImpacts.get(state.scheduler);
        if (!impacted) {
          impacted = new Set();
          targetRimImpacts.set(state.scheduler, impacted);
        }
        impacted.add(r.popId);
      }
      // 폭탄(bombKind)은 항상 이 분기로 — V1430 C 사용자: 6라운드(reverseTarget)는 폭탄을 동물이 듦(두더지는 안 듦).
      if (effType === 'mole' || r.bombKind) {
        if (sharedPopElements && r.popId != null) sharedPopElements.flash(r.popId); // 사용자: 모든 무기 타격 때 두더지가 하얗게 번쩍(있던 flash 가 호출 안 되고 있었음)
  if (!r.bombKind) setTimeout(() => MG.HitFx.moleVoice(), 90); // 사용자: 맞으면 귀여운 '아우~/읍!' 번갈아(모든 무기)
        if (r.juggle) {
          const before = run.combo.score;
          if (r.doubleHit) run.combo.onMoleHit(false); // Normal combo scoring, one extra hit and no second kill.
          else run.combo.onJuggle(JUGGLE_BONUS); // Existing manual repeat bonus stays unchanged.
          MG.HitFx.scorePop(board, r.xFrac, r.yFrac, run.combo.score - before, r.regionId);
          checkComboLifeBonus();
          MG.HitFx.juggle(board, r.xFrac, r.yFrac);
          moleHits += 1;
        } else if (r.done && r.bombKind && (alipunchInvincible() || r.safe)) { // V2305 C 사용자: 돌주먹 무적 = 폭탄 두더지까지 전부 칠 수 있음(색깔 두더지와 같은 안전 타격)
          const before = run.combo.score;
          run.combo.onMoleHit(false); // V2306 C 사용자: 무적으로 친 폭탄·색깔도 콤보에 따라 점수가 커짐
          MG.HitFx.scorePop(board, r.xFrac, r.yFrac, run.combo.score - before, r.regionId);
          checkComboLifeBonus();
          MG.HitFx.shake(board, r.xFrac, r.yFrac); MG.HitFx.punch(); MG.HitFx.punchStar(board, r.xFrac, r.yFrac);
          moleHits += 1;
        } else if (r.done && r.bombKind) {
          // SAFE CHANCE covers both normal/strong carried bombs; never consumes a shield.
          const safeChance = cfg.costumeEffects && cfg.costumeEffects.safeChance || 0;
          if (safeChance > 0 && (!opts || !opts.source || opts.source === 'player')) {
            state.costumeStats.safeRolls++;
            if (state.rng.next() < safeChance) {
              state.costumeStats.safeProcs++;
              MG.HitFx.juggle(board, r.xFrac, r.yFrac);
              recordInputTrace('costume-safe-chance', { kind: r.bombKind, regionId: r.regionId });
              return;
            }
          }
          // The equipped skill also covers carried bombs. Apply it after SAFE CHANCE.
          if (run.shield === 'skill') {
            blockBombHit(board, r);
            return;
          }
          // 폭탄 든 두더지(2026-09-14 확정) — 점수 없이 페널티만. 일반 하트-1, 강력 하트-2.
          // 챕터8(reverseTarget)은 두더지 자체가 장애물이라 기본 장애물 페널티(-1)가 폭탄
          // 페널티에 합산됨(사용자 지정: "두더지 -1 + 폭탄 -1/강력-2, 합산") — 일반 -1→-2,
          // 강력 -2→-3. 다른 챕터(두더지=타겟)는 기존 그대로 -1/-2.
          // 동물/폭탄 방해물과 동일하게 콤보 리셋. 연출은 대포 처치 폭발 기반 전용 함수
          // bombBlast(사용자 지정 — moleBlast 는 안 건드림, 캐논 무기 자체 연출과 분리).
          // pop-elements.js 의 m.blast 도 bombKind 면 무기 무관 항상 켜짐, 여기와 세트.
          const bombPenalty = (effType === 'animal' ? 1 : 0) + (r.bombKind === 'strong' ? 2 : 1); // V1430 C: 6라운드 폭탄은 동물(타겟)이 들어 -1/-2 그대로
          setRunLives(run.lives - bombPenalty);
          run.combo.onObstacleHit();
          MG.HitFx.bombBlast(board, r.xFrac, r.yFrac); if (opts && opts.source === 'player') MG.HitFx.crowFly(board); // 사용자: 실패 타격 = 까마귀 놀림(직접 친 것만 — AI·타겟팅·지진·연사 자동샷은 제외)
          flashHud('hud-hearts');
        } else if (r.done) {
          const before = run.combo.score;
          run.combo.setMult(currentScoreMult() * hitBonus(r)); // V1710 C: 성격·황금·러시·콤보 단계 배율(이 한 마리에만)
          run.combo.onMoleHit();   // 스펙 §12 — 마리당 1콤보 (콤보·라이트·피버 배율은 setMult 로 이미 반영)
          run.combo.setMult(currentScoreMult());
          MG.HitFx.scorePop(board, r.xFrac, r.yFrac, run.combo.score - before, r.regionId);
          checkComboLifeBonus();   // 콤보 100단위 넘기면 목숨 +1
          { /* V1710 C 사용자: 도둑·황금 = 코인, 콤보 10/20/30 단계 알림, 미션 진행 */
            const coin = r.golden ? COIN_DROP.golden : (COIN_DROP[r.behavior] || 0);
            if (coin) { MG.Economy.addCoins(coin); funTextAt(board, r.xFrac, r.yFrac - 0.08, '+' + coin + '🪙'); }
            if (r.golden) {
              for (let i = 0; i < 14; i++) { /* 사용자: 황금 두더지 = 코인 분수 */ const c = MG.HitFx.spawnTop(board, 'hit-fx-coinf', r.xFrac, r.yFrac - 0.04, '🪙'); c.style.setProperty('--cx', Math.round((Math.random() - 0.5) * 150) + 'px'); c.style.setProperty('--cy', Math.round(70 + Math.random() * 70) + 'px'); c.style.animationDelay = Math.round(i * 22) + 'ms'; }
              moleSfx().play('golden', .85); MG.HitFx.skillWord(board, I18N.lang === 'ko' ? '✨ 황금 두더지! ×5' : '✨ GOLDEN! ×5');
              const loot = MG.GoldenRewards.award(r);
              if (loot && !loot.error) MG.HitFx.skillWord(board, '🎁 ' + MG.GoldenRewards.name(loot,I18N.lang) + (I18N.lang === 'ko' ? ' 당첨! 메일함에 도착했습니다' : ' won! Sent to your mailbox'));
              else if (loot && loot.error && window.__saveDiag) window.__saveDiag('ERR GOLDEN_REWARD ' + loot.error + ' ' + loot.reward.id);
            }
            comboCheer(board);
          }
          // 처치(마지막) 타격에만: 대포면 폭발 흩뿌림, 알리 펀치면 별 이펙트(피격연출은 pop-elements.js
          // m.punch 가 담당), 아니면 기존 타격. 중간타(빼꼼/모자)는 손 안 댐.
          if (state.weapon === 'cannon') {
            MG.HitFx.moleBlast(board, r.xFrac, r.yFrac);
          } else if (state.weapon === 'alipunch') {
            MG.HitFx.shake(board, r.xFrac, r.yFrac);
            MG.HitFx.punch(); // 랜덤 타격음 (별 이펙트만으로는 소리가 안 남 — 버그 수정)
            MG.HitFx.punchStar(board, r.xFrac, r.yFrac);
            // [공격력] 무적 발동 확률 20%, 5초(§7). 사용자: 피버타임에는 노란 주먹·POWER UP 필요 없음
            if (!state.feverEventActive && state.rng.next() < ALIPUNCH_INVINCIBLE_CHANCE + (MG.Workshop ? MG.Workshop.weaponChanceBonus('alipunch') : 0)) /* 제작소 강화 +단계×1%p */ {
              state.alipunchInvincibleUntil = performance.now() + ALIPUNCH_INVINCIBLE_MS;
              MG.HitFx.powerUpWord(board); // "POWER UP" — 무적 발동 알림(보드 중앙)
              // 캐논과 동일한 골드 링(사용자 지정).
              if (sharedLaneControls && opts && opts.regionId != null) sharedLaneControls.flashBurst(opts.regionId);
            }
          } else MG.HitFx.moleHit(board, r.xFrac, r.yFrac, true);
          moleHits += 1;
          { /* 사용자: 짧은 시간(0.45초) 안에 여러 마리 처치 = 더블·트리플 팡 */ const nowMs = performance.now(); run.multiN = (nowMs - (run.multiAt || 0) < 450) ? (run.multiN || 1) + 1 : 1; run.multiAt = nowMs; if (run.multiN >= 2) { const w = run.multiN === 2 ? '더블 팡!' : run.multiN === 3 ? '트리플 팡!' : run.multiN === 4 ? '쿼드 팡!' : '멀티 팡! ×' + run.multiN; MG.HitFx.spawnTop(board, 'hit-fx-fun hit-fx-multi hit-fx-multi--' + Math.min(4, run.multiN), r.xFrac, r.yFrac - 0.16, w); } }
        } else {
          MG.HitFx.moleTap(board, r.xFrac, r.yFrac);
        }
      } else if (effType === 'item') {
        if (!run.shield) run.shield = true; // Keep an armed skill's carried-bomb protection.
        MG.HitFx.moleHit(board, r.xFrac, r.yFrac);
        flashHud('hud-hearts');
        updateShieldHud();
      } else if (effType === 'animal') {
        if (alipunchInvincible() || r.safe) {      // 무적 중(또는 무적 중 스폰돼 낙인찍힌 개체) — 페널티 무효, 안전 타격 취급(점수·콤보도 반영)
          const before = run.combo.score;
          run.combo.onMoleHit(false); // V2306 C 사용자: 무적으로 친 폭탄·색깔도 콤보에 따라 점수가 커짐
          MG.HitFx.scorePop(board, r.xFrac, r.yFrac, run.combo.score - before, r.regionId);
          checkComboLifeBonus();
          MG.HitFx.shake(board, r.xFrac, r.yFrac);
          MG.HitFx.punch(); // 랜덤 타격음 — 두더지 처치와 동일한 연출
          MG.HitFx.punchStar(board, r.xFrac, r.yFrac);
          moleHits += 1;
        } else {
          setRunLives(run.lives - (r.good && currentLight() === 'legend' ? 2 : 1));     // 동물 = 공유 생명 -1 (즉시 풀에 반영) / V1716 C: 프로에서 일반 두더지는 -2
          run.combo.onObstacleHit();
          MG.HitFx.obstacleHit(board, r.xFrac, r.yFrac, 'animal'); if (opts && opts.source === 'player') MG.HitFx.crowFly(board); // 사용자: 실패 타격 = 까마귀 놀림(직접 친 것만 — AI·타겟팅·지진·연사 자동샷은 제외)
          if (r.good) funTextAt(board, r.xFrac, r.yFrac - 0.1, '💢'); // V1710 C 사용자: 일반 두더지를 잘못 치면 화남
          flashHud('hud-hearts');
        }
      } else if (effType === 'bomb') {
        if (alipunchInvincible() || r.safe) {      // 무적 중(또는 무적 중 스폰돼 낙인찍힌 개체) — 페널티 무효, 안전 타격 취급(점수·콤보도 반영)
          const before = run.combo.score;
          run.combo.onMoleHit(false); // V2306 C 사용자: 무적으로 친 폭탄·색깔도 콤보에 따라 점수가 커짐
          MG.HitFx.scorePop(board, r.xFrac, r.yFrac, run.combo.score - before, r.regionId);
          checkComboLifeBonus();
          MG.HitFx.juggle(board, r.xFrac, r.yFrac);
          moleHits += 1;
        } else if (run.shield) {               // 실드가 폭탄을 막는다 (페널티 무효)
          blockBombHit(board, r);
        } else {
          state.timeRemaining = Math.max(0, state.timeRemaining - 3); // 스펙 §8
          flashHud('hud-time'); // 시간 −3 — 상태판 TIME 칸을 잠깐 번쩍
          run.combo.onObstacleHit();
          MG.HitFx.obstacleHit(board, r.xFrac, r.yFrac, 'bomb'); if (opts && opts.source === 'player') MG.HitFx.crowFly(board); // 사용자: 실패 타격 = 까마귀 놀림(직접 친 것만 — AI·타겟팅·지진·연사 자동샷은 제외)
        }
      }
    });

    if (results.length === 0) {
      run.combo.onObstacleHit(); // 헛방 = 콤보 처음으로 회귀 (막 두드리기 방지)
      MG.HitFx.whiff(board, hitXFrac, hitYFrac); // 빈 구멍 헛스윙
    }
    if (moleHits > 0 && !(opts && opts.noHitstop)) { // 지진 자동타격·연쇄엔 hitstop 안 검
      state.hitstopUntil = performance.now() +
        Math.min(HITSTOP_MAX_MS, HITSTOP_BASE_MS + run.combo.combo * 10);
    }

    syncPops();
    updateHUD();
    if (run.lives <= 0) {
      finish('lives');
    }
  }

  // 사용자: 피버타임 = 모든 라운드에서 100콤보마다(100·200·300…). 콤보가 끊기면 다시 100부터. 결과 그림은 3가지 차례로.
  const FEVER_COMBO_STEP = 100;
  const FEVER_RESULT_ART = ['stars', 'medal', 'confetti'];
  function checkFeverEventTrigger() {
    if (!state || state.ended || state.order || !run?.combo) return;
    const step = Math.floor(run.combo.combo / FEVER_COMBO_STEP);
    if (state.feverEventActive) return; // 피버 중 콤보 변화는 무시(피버 끝나면 시작 때 콤보로 되돌아감 — 여기서 단계를 낮추면 끝나자마자 또 피버가 떴음)
    if (step < (run.feverStep || 0)) run.feverStep = step; // 콤보가 끊겼음
    if (step <= (run.feverStep || 0)) return;
    run.feverStep = step;
    const artwork = document.getElementById('fever-result-art');
    const kind = FEVER_RESULT_ART[(step - 1) % FEVER_RESULT_ART.length];
    artwork.dataset.art = kind;
    artwork.querySelectorAll('img').forEach((image) => { image.src = 'assets/result/fever-' + kind + '.webp'; });
    artwork.hidden = false;
    startFeverEvent();
  }

  // 게임보드↔버튼보드 자리 교차 스왑(FLIP 기법) — toSwapped=true 면 보드가 아래로, 버튼보드가
  // 위로. 두 요소는 같은 폭(--sq)의 정사각형이라 서로 상대 위치로 translateY 만 하면 된다.
  // #mole-hammer-layer(무기 레이어)는 보드 밖(#game-screen 직속) 별도 요소라 보드와 같이
  // 안 움직이면 무기만 원래 자리에 남는다(사용자 보고: "무기가 아래로 안내려오고") — 보드와
  // 같은 delta 로 같이 옮기되, 기존 CSS 의 translateX(-50%) 가로중앙정렬을 인라인
  // transform 으로 덮어쓰면 안 되므로 항상 같이 합쳐서 넣는다.
  let boardSwapped = false;
  // durationMs 를 호출부에서 오버라이드 가능(사용자 지정: "게임복귀 버튼 누르면... 화면이
  // 위아래 전환속도를 지금보다 빠르게" — 진입은 기존 7초 그대로, 퇴장(게임복귀)만 빠르게).
  function swapBoardPositions(toSwapped, durationMs) {
    if (toSwapped === boardSwapped) return;
    const ms = durationMs || FEVER_TRANSITION_MS;
    // ⚠️ #mole-board(배경이미지 있음)는 transform 대신 top 으로 옮긴다 — 껍데기 방식(구조
    // 변경발 회귀)과 will-change 프리웜(효과 없음) 둘 다 실패해서, transform 자체를 아예
    // 안 쓰는 쪽으로 전환. top 은 컴포지팅 레이어 승격이 없어 안드로이드 흰화면 버그 계열이
    // 발생할 수 없다. 다이얼패드/망치레이어는 배경이미지가 없어 기존 transform 그대로 유지.
    const board = document.getElementById('mole-board');
    const bar = document.getElementById('lane-button-bar');
    // ⚠️ #lane-button-bar 는 .dialpad 의 자식인데 .dialpad 에 contain:paint 가 걸려있어(다른
    // 3D 회전 버그 격리용) 자식이 박스 밖으로 나가면 잘린다 — 컨테이너인 .dialpad 자체를 옮긴다.
    const dialpad = document.querySelector('.dialpad');
    const hammerLayer = document.getElementById('mole-hammer-layer');
    if (!board || !bar || !dialpad) return;
    const boardRect = board.getBoundingClientRect();
    const barRect = bar.getBoundingClientRect();
    const horizontal = MG.ClayRoundOne && MG.ClayRoundOne.isActive() && window.matchMedia('(orientation:landscape)').matches;
    const deltaX = horizontal ? barRect.left - boardRect.left : 0;
    const delta = horizontal ? 0 : barRect.top - boardRect.top;
    const ease = 'cubic-bezier(.4, 0, .2, 1)';
    board.style.transition = `top ${ms / 1000}s ${ease}, left ${ms / 1000}s ${ease}`;
    [dialpad, hammerLayer].forEach((el) => { if (el) el.style.transition = `transform ${ms / 1000}s ${ease}`; });
    // 피버타임 나이트 배경/구멍(사용자 지정) — 보드가 버튼보드 자리로 슬라이딩을 시작하는
    // 순간부터 나이트, 복귀 슬라이딩 시작 순간부터 라운드 시즌으로.
    board.classList.toggle('mole-board--night', toSwapped);
    if (state && state.holeLayer) state.holeLayer.setSeason(toSwapped ? 'night' : roundSeason());
    board.style.top = toSwapped ? `${delta}px` : '0';
    board.style.left = toSwapped ? `${deltaX}px` : '0';
    dialpad.style.transform = toSwapped ? `translate(${-deltaX}px, ${-delta}px)` : '';
    if (hammerLayer) hammerLayer.style.transform = toSwapped ? `translateX(-50%) translate(${deltaX}px, ${delta}px)` : 'translateX(-50%)';
    setTimeout(() => {
      board.style.transition = '';
      [dialpad, hammerLayer].forEach((el) => { if (el) el.style.transition = ''; });
    }, ms + 50);
    boardSwapped = toSwapped;
  }

  // Recalculate the swapped board positions after portrait/landscape geometry changes.
  let checkerResizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(checkerResizeTimer);
    checkerResizeTimer = setTimeout(() => {
      if (!MG.ClayRoundOne || !MG.ClayRoundOne.isActive() || !boardSwapped) return;
      const board = document.getElementById('mole-board'), pad = document.querySelector('.dialpad'), hammer = document.getElementById('mole-hammer-layer');
      board.style.transition = ''; board.style.top = '0'; board.style.left = '0';
      pad.style.transition = ''; pad.style.transform = '';
      if (hammer) { hammer.style.transition = ''; hammer.style.transform = 'translateX(-50%)'; }
      boardSwapped = false;
      swapBoardPositions(true, 1);
    }, 80);
  });

  // Legacy manual swap duration; fever itself keeps both boards stationary.
  const FEVER_TRANSITION_MS = 7000;
  // Retire existing actors, show the announcement, then flip the button board in place.
  const FEVER_RETREAT_WAIT_MS = 650;
  const FEVER_DOPAMINE_WORD_MS = 1100;
  function feverLater(callback,ms,token=sessionGen) {
    return setTimeout(()=>{if(token===sessionGen&&state&&state.feverEventActive&&!state.ended)callback()},ms);
  }
  let feverResultFrame = 0;
  function hideFeverResult() {
    cancelAnimationFrame(feverResultFrame);
    feverResultFrame = 0;
    const overlay = document.getElementById('fever-result-overlay');
    overlay.classList.remove('is-animating');
    overlay.hidden = true;
  }
  function mountFeverField() {
    sharedPopElements.clear();
    const gridSize = roundGridSize();
    // V2353 C 사용자("너무 쉬움", "20초 가까이 잡아야 클리어"): 보스 체력 = 바로 전 피버에서 1초에 잡은 수 × 18초(5단위, 20~90).
    // 첫 만남만 아마추어 30·노말 40·프로 45. 사람마다 필요한 체력이 두 배 넘게 달라 숫자 하나로는 안 됨(계산 = review/wave/king-two.cjs)
    const kingPace = +localStorage.getItem('mole.feverPace.' + currentLight()) || 0;
    const kingHp = kingPace ? Math.max(20, Math.min(90, Math.round(kingPace * 18 / 5) * 5)) : ({ easy: 30, mid: 40, legend: 45 }[currentLight()] || 40);
    const field = MG.FeverField.create({ config: state.config, rng: state.rng, gridSize, weapon: state.weapon, kingHp });
    const lowerPoints = field.lower.map(point => ({ ...point, regionId: point.regionId - field.count }));
    state.feverSaved={scheduler:state.scheduler,spawnPoints:state.spawnPoints,config:state.config};
    state.feverField=field;
    state.scheduler=field.scheduler;state.spawnPoints=field.spawnPoints;state.config=field.config;
    state.holeLayer.clear();
    state.holeLayer=MG.HoleLayer.create({container:document.getElementById('mole-hole-layer'),
      frontContainer:document.getElementById('mole-hole-front-layer'),spawnPoints:field.upper,gridSize});
    const board=document.createElement('div');board.id='fever-hole-board';
    const holes=document.createElement('div');holes.className='mole-board-layer';board.appendChild(holes);
    const pops = document.createElement('div');
    pops.id = 'fever-pop-layer';
    pops.className = 'mole-board-layer';
    pops.dataset.regionOffset = String(field.count);
    board.appendChild(pops);
    document.getElementById('lane-button-bar').appendChild(board);
    state.feverHoles = MG.HoleLayer.create({ container: holes, spawnPoints: lowerPoints, gridSize, tileOffset: field.count, control: true });
    const weaponLayer=document.createElement('div');weaponLayer.id='fever-weapon-layer';weaponLayer.style.visibility='hidden';
    document.getElementById('game-screen').appendChild(weaponLayer);
    state.feverWeapon=state.createFeverWeapon(weaponLayer);
    state.feverWeapon.prewarm?.(lowerPoints);
    board.addEventListener('pointerdown',ev=>{
      ev.preventDefault();ev.stopPropagation();const rect=board.getBoundingClientRect();
      const fx=(ev.clientX-rect.left)/rect.width,fy=(ev.clientY-rect.top)/rect.height;
      if(fx<0||fy<0||fx>=1||fy>=1)return;
      handleCell(field.count + Math.floor(fy * gridSize) * gridSize + Math.floor(fx * gridSize));
    });
    document.getElementById('game-screen').classList.add('fever-field-active');
    MG.ClayRoundOne.setGridSize(gridSize);
    MG.ClayRoundOne.setFeverField(true);
    mountFeverKing(field.king);
  }
  // ---- V2350 C 피버 대왕 ----
  function mountFeverKing(king) {
    MG.feverKingHat = 7; MG.HitFx.loadKingVoice();
    document.getElementById('fever-king-hud')?.remove();
    const ko = I18N.lang === 'ko', hud = document.createElement('div'); hud.id = 'fever-king-hud';
    hud.innerHTML = '<b></b><div class="fk-bar"><i></i><em></em></div><span></span>';
    hud.querySelector('b').textContent = ko ? '피버 보스' : 'Fever Boss';
    hud.querySelector('span').textContent = ko ? '아래 두더지를 잡아 보스를 쓰러뜨려요!' : 'Hit the moles below to beat the boss!';
    const hole = document.createElement('div'); hole.id = 'fever-king-hole'; // 사용자: 대왕은 흙 턱 없이 검은 구멍만
    const grid = roundGridSize(); hole.style.cssText = 'left:' + king.pop.x * 100 + '%;top:' + king.pop.y * 100 + '%;width:' + 100 / grid * king.pop.big * .66 + '%';
    document.getElementById('mole-hole-layer').appendChild(hole);
    document.getElementById('mole-board').appendChild(hud); paintFeverKing(king);
  }
  function paintFeverKing(king) {
    const hud = document.getElementById('fever-king-hud'); if (!hud) return;
    const k = Math.max(0, king.hp / king.max);
    hud.querySelector('i').style.transform = hud.querySelector('em').style.transform = 'scaleX(' + k.toFixed(3) + ')';
    hud.classList.toggle('is-mid', k <= .6 && k > .3); hud.classList.toggle('is-low', k <= .3);
  }
  function saveFeverPace(king) { // 이번 피버에서 1초에 잡은 수(남은 시간으로 걸린 시간을 구함)
    const sec = 20 - Math.max(0, state.feverEventUntil - performance.now()) / 1000, hits = king.max - Math.max(0, king.hp);
    if (sec > 3) try { localStorage.setItem('mole.feverPace.' + currentLight(), (hits / sec).toFixed(2)); } catch (e) { /* 무시 */ }
  }
  function hitFeverKing(field) {
    const king = field.king, board = document.getElementById('mole-board'), token = sessionGen;
    if (!king || king.hp <= 0) return;
    const land = () => {
      if (token !== sessionGen || !state || state.ended || state.feverField !== field || state.feverResultShown || king.hp <= 0) return;
      king.hp -= 1; paintFeverKing(king);
      const ko = I18N.lang === 'ko', crown = king.hp === Math.floor(king.max / 3);
      const shout = (k, e, big) => MG.HitFx.spawnTop(board, 'hit-fx-fun hit-fx-king' + (big ? ' is-big' : ''), king.hp % 2 ? .2 : .8, .42, ko ? k : e);
      // 비명은 3대에 한 번(매번이면 시끄러움), 왕관이 벗겨질 때·쓰러질 때는 크게
      if (king.hp <= 0) { MG.HitFx.kingVoice('fall'); shout('으아악!', 'Aaargh!', true); }
      else if (crown) { MG.HitFx.kingVoice('crown'); shout('으악!', 'Ouch!', true); }
      else if ((king.max - king.hp) % 3 === 1) { MG.HitFx.kingVoice('hurt'); shout('윽!', 'Oof!'); }
      sharedPopElements.flash('king'); MG.ClayRoundOne.shakeBoard(board);
      if (crown) { MG.feverKingHat = -1; MG.HitFx.skillWord(board, I18N.lang === 'ko' ? '왕관이 벗겨졌다!' : 'Crown off!'); }
      if (king.hp > 0) return;
      // 쓰러뜨림: 펑 → 1.7초 뒤 결과. 코인은 한 판에 첫 번째만(캡슐 없음)
      saveFeverPace(king); state.feverKingWon = true; state.feverEventUntil = performance.now(); MG.ClayRoundOne.kingBlow();
      // 비틀비틀 터지다가 0.6초 뒤 네모 조각으로 산산조각(사용자: 네온 스네이크 픽셀 괴물처럼 사방팔방)
      setTimeout(() => { if (token !== sessionGen || !state || state.ended) return; const shot = MG.ClayRoundOne.captureKing(board); king.pop.dying = true; king.gone = 9; MG.HitFx.kingShatter(document.getElementById('game-screen'), shot);
        board.querySelectorAll('.arc-hit-glow').forEach((g) => { g.getAnimations().forEach((a) => a.cancel()); g.style.opacity = 0; }); board.querySelectorAll('[class*="hit-fx-"]').forEach((g) => g.remove()); // 대왕이 사라진 구멍에 타격 불꽃이 남지 않게
        MG.ClayRoundOne.shakeBoard(board); }, 600);
      for (const [x, y, t] of [[.5, .6, 0], [.3, .45, 190], [.7, .5, 380]]) setTimeout(() => { if (token === sessionGen && state && !state.ended) { MG.HitFx.moleBlast(board, x, y); sharedPopElements.flash('king'); MG.ClayRoundOne.shakeBoard(board); } }, t);
      MG.HitFx.skillWord(board, I18N.lang === 'ko' ? '보스 격파!' : 'Boss down!');
      if (!run.feverKingPaid) { run.feverKingPaid = true; state.feverKingCoin = 100; MG.Economy.addCoins(100); } else state.feverKingCoin = 0;
      document.getElementById('fever-king-hud')?.classList.add('is-gone');
      feverLater(showFeverResult, 2300, token);
    };
    // 무기마다 맞는 자리: 망치류 = 정수리, 돌주먹·캐논 = 얼굴
    const top = MG.feverKingHat < 0 ? .41 : .33;
    state.laneHammer.strike(.5, state.weapon === 'hammer' || state.weapon === 'goldhammer' ? top : .64, land, 'king', 5);
  }
  function unmountFeverField() {
    document.getElementById('fever-king-hud')?.remove(); document.getElementById('fever-king-hole')?.remove();
    if(!state||!state.feverSaved)return;
    sharedPopElements.clear();
    if(state.feverWeapon){state.feverWeapon.clear();state.feverWeapon=null}
    document.getElementById('fever-weapon-layer')?.remove();
    if(state.laneHammer)state.laneHammer.home();
    state.holeLayer.clear();if(state.feverHoles)state.feverHoles.clear();
    document.getElementById('fever-hole-board')?.remove();
    Object.assign(state,state.feverSaved);state.feverSaved=null;state.feverField=null;state.feverHoles=null;
    state.holeLayer=MG.HoleLayer.create({container:document.getElementById('mole-hole-layer'),
      frontContainer:document.getElementById('mole-hole-front-layer'),spawnPoints:state.spawnPoints,gridSize:roundGridSize(),season:roundSeason()});
    document.getElementById('game-screen').classList.remove('fever-field-active');
    applyButtonRowColors(roundGridSize()); MG.ClayRoundOne.setGridSize(roundGridSize()); // V1726 C: 피버 끝나면 원래 판 크기(아마추어 3·노말/프로 4)
    MG.ClayRoundOne.setFeverField(false);
  }
  function startFeverEvent() {
    state.feverEventActive=true;state.pausedByFever=true;state.feverTransitioning=true;
    // 사용자: 피버타임만의 콤보 — 원래 콤보는 넣어 두고 0부터 셈(끝나면 원래 콤보로 되돌아감)
    state.feverComboStart = run.combo.combo; run.combo.restoreCombo(0); run.comboStep = 0;
    document.querySelectorAll('.hit-fx-powerup-clip').forEach(el => el.remove()); // 직전에 뜬 POWER UP 글자가 도파민 업과 겹치지 않게
    { /* 사용자: 피버 동안 스킬 시간(AI·킹 판취 무적)은 멈췄다가 피버 끝나면 남은 만큼 이어짐 */ const now = performance.now(); state.feverSkillLeft = { ai: Math.max(0, (state.aiUntil || 0) - now), inv: Math.max(0, (state.alipunchInvincibleUntil || 0) - now) }; state.aiUntil = 0; state.alipunchInvincibleUntil = 0; }
    setHammerTargetRims(new Set());
    state.scheduler.forceRetreatAll?.({ preserveTargets: true });
    const token=sessionGen;
    feverLater(()=>{
      const board = document.getElementById('mole-board');
      MG.HitFx.dopamineUpWord(board);
      MG.HitFx.feverFlash(board); // 사용자: 피버 들어갈 때 화면 하얗게 번쩍 + 게임판 줌 펀치
      feverLater(()=>{
        feverBgmOverride=true;
        if(bgmEls)bgmEls.forEach(el=>{if(el&&!el.paused)el.pause()});
        const bgm=document.getElementById('bgm-fever');
        // The former fourteen-second board exchange is gone; start at the fast section.
        if(bgm){bgm.currentTime=14;bgm.volume=BGM_VOL;bgm.play().catch(()=>{})}
        sharedLaneControls.spinBoardBlank(true,()=>{
          if(token!==sessionGen||!state||state.ended)return;
          document.getElementById('fever-weapon-layer').style.visibility='';
          state.feverScoreStart = run.combo.score;
          run.combo.restoreCombo(0);
          state.feverTransitioning=false;state.feverEventUntil=performance.now()+20000;
          MG.HitFx.feverEmbers(true); // 사용자: 피버 20초 동안 아래에서 위로 불티
          const field=state.feverField;feverLater(()=>{if(state.feverField===field&&!state.feverKingWon)showFeverResult()},20000,token); // 보스를 일찍 쓰러뜨렸을 때 남은 시계가 다음 피버를 끝내지 않게
        },{durationMs:600,isCurrent:()=>token===sessionGen&&!!state&&!state.ended,onMidpoint:()=>{
          if(token===sessionGen&&state&&!state.ended)mountFeverField();
        }});
      },FEVER_DOPAMINE_WORD_MS,token);
    },FEVER_RETREAT_WAIT_MS,token);
  }
  // 20초가 다 차면 바로 원위치로 안 돌아가고, 점수 확인 창을 띄운다(사용자 지정: "타임
  // 끝나면, 창하나 띠워줘 게임복귀 문구 나오게 하고") — "게임복귀" 버튼을 눌러야 실제 복귀
  // 연출(endFeverEvent)이 시작된다. 그동안도 계속 pausedByFever=true 라 타이머는 안 흐른다.
  function showFeverResult() {
    MG.HitFx.feverEmbers(false);
    if (!state || state.ended || !run || !run.combo || state.feverResultShown) return;
    { const ko = I18N.lang === 'ko', won = state.feverKingWon, coin = document.getElementById('fever-result-coin');
      if (won) run.combo.addBonus(run.combo.score - (state.feverScoreStart ?? run.combo.score)); // 사용자: 보스를 쓰러뜨리면 점수 두 배, 못 쓰러뜨리면 얻은 점수만
      else if (state.feverField && state.feverField.king) saveFeverPace(state.feverField.king);
      document.getElementById('fever-result-x2').hidden = !won;
      document.getElementById('fever-result-title').textContent = won ? (ko ? '보스를 쓰러뜨렸어요!' : 'You beat the boss!') : (ko ? '아깝다! 보스가 달아났어요' : 'So close! The boss got away');
      coin.hidden = !state.feverKingCoin; coin.querySelector('b').textContent = '+' + (state.feverKingCoin || 0); state.feverKingWon = false; state.feverKingCoin = 0; }
    state.feverResultShown = true;
    if(state.laneHammer)state.laneHammer.home();
    if(state.feverWeapon)state.feverWeapon.home();
    if (state.scheduler.forceRetreatAll) state.scheduler.forceRetreatAll(); // 떠 있던 두더지 정리
    const overlay = document.getElementById('fever-result-overlay');
    const scoreEl = document.getElementById('fever-result-score');
    const earned = run.combo.score - (state.feverScoreStart ?? run.combo.score);
    const format = new Intl.NumberFormat(I18N.lang === 'ko' ? 'ko-KR' : 'en-US');
    const countScore = earned > 0 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    cancelAnimationFrame(feverResultFrame);
    overlay.classList.remove('is-animating');
    scoreEl.textContent = countScore ? '0' : format.format(earned);
    overlay.hidden = false;
    // Let the visible popup paint before starting its one-shot effects.
    feverResultFrame = requestAnimationFrame(() => {
      feverResultFrame = requestAnimationFrame((start) => {
        feverResultFrame = 0;
        if (overlay.hidden) return;
        overlay.classList.add('is-animating');
        if (!countScore) return;
        const countUp = (now) => {
          const t = Math.min(1, (now - start) / 720);
          scoreEl.textContent = format.format(Math.round(earned * (1 - (1 - t) ** 3)));
          feverResultFrame = t < 1 ? requestAnimationFrame(countUp) : 0;
        };
        feverResultFrame = requestAnimationFrame(countUp);
      });
    });
  }
  // "게임복귀" 버튼을 눌러도, 복귀 연출(자리 재교차 스왑 + 버튼보드 역회전)이 완전히 끝날
  // 때까지는 게임이 재개되면 안 된다(사용자 지정: "버튼보드 회전이 종료되면, 진행되던
  // 게임이 진행되어야함") — pausedByFever/feverEventActive 해제를 연출 종료 콜백으로 미룬다.
  function endFeverEvent() {
    if(!state||!run||!run.combo||state.feverReturning)return;
    state.feverReturning=true;state.feverTransitioning=true;
    const lowerWeaponLayer=document.getElementById('fever-weapon-layer');if(lowerWeaponLayer)lowerWeaponLayer.style.visibility='hidden';
    hideFeverResult();
    const token=sessionGen;
    sharedLaneControls.spinBoardBlank(false,()=>{
      if(token!==sessionGen||!state||state.ended)return;
      if (state.feverComboStart != null) { run.combo.restoreCombo(state.feverComboStart); run.comboStep = Math.floor(state.feverComboStart / 10); }
      state.feverComboStart = null;
      state.feverResultShown=false;state.feverReturning=false;state.feverTransitioning=false;
      state.pausedByFever=false;state.feverEventActive=false;state.feverEventUntil=0;
      if (state.feverSkillLeft) { const now = performance.now(), k = state.feverSkillLeft; if (k.ai > 0) { state.aiUntil = now + k.ai; state.aiNextAt = 0; } if (k.inv > 0) state.alipunchInvincibleUntil = now + k.inv; state.feverSkillLeft = null; }
      lastTime = performance.now();
      state.scheduler.restoreSuspendedTargets?.();
      const bgm=document.getElementById('bgm-fever');if(bgm){bgm.pause();bgm.currentTime=0}
      feverBgmOverride=false;bgmWantPlay=true;applyBgm();
    },{durationMs:600,isCurrent:()=>token===sessionGen&&!!state&&!state.ended,onMidpoint:()=>{
      if(token===sessionGen&&state&&!state.ended)unmountFeverField();
    }});
  }

  // 콤보가 100·200·300… 을 새로 넘겼으면 공유 생명 보상 (풀에 영구 반영).
  // 보상 개수는 라이트 모드별로 다름: ON(easy) 없음 / DIM(mid) +1 / OFF(legend) +2.
  function checkComboLifeBonus() {
    if (!state || !run || !run.combo) return; // V1379 G: home/ended session has no combo state.
    // ⚠️ 아래 life-bonus 로직은 amount<=0 이면 중간에 return 해버려 그 뒤 코드가 실행 안 됨
    // (라이트 ON=easy 는 per=0 이라 매번 여기서 리턴) — 그래서 피버 트리거는 그 return 과
    // 무관하게 함수 맨 앞에서 항상 체크한다.
    const step = Math.floor(run.combo.combo / COMBO_LIFE_STEP), inFever = state.feverEventActive; // 피버가 시작되면 콤보가 0 이 되므로 먼저 셈
    checkFeverEventTrigger();
    if (inFever) return; // 피버만의 콤보는 목숨 보너스에 안 셈
    if (step > run.comboMilestone) {
      const blocks = step - run.comboMilestone;
      run.comboMilestone = step;
      const per = COMBO_LIFE_BONUS[currentDifficulty()] || 0;
      const amount = blocks * per;
      if (amount <= 0) return;
      setRunLives(run.lives + amount);
      flashHud('hud-hearts');
      const h = document.getElementById('hud-hearts');
      if (h) { h.classList.remove('life-bonus'); void h.offsetWidth; h.classList.add('life-bonus'); }
      showComboHeartPop(); // 상단에 "+❤️" 이모티콘 (콤보 100 달성)
    }
  }

  function flashHud(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove('hud-flash');
    void el.offsetWidth;
    el.classList.add('hud-flash');
  }

  // 실드(챕터 4~5) 표시 = 보드에 파란 테두리 글로우 (별도 HUD 요소 없이).
  function updateShieldHud() {
    const b = document.getElementById('mole-board');
    if (b) b.classList.toggle('mole-board--shielded', !!(run && run.shield));
  }

  // 알리 펀치 무적(§7) 표시 = 보드에 회전하는 파란 테두리 + 다이얼패드 중앙 카운트다운(5→1)
  // + 무적 중 두더지 하강 딜레이 보너스 0.1초 → 0.4초(기본 0.1 + 무적 중 0.3 추가).
  // 매 프레임 갱신, 시간 만료로 자동 해제.
  /* V1739 C 사용자: 아래 버튼은 줄마다 다른 색(위치 짐작용) — 민트·하늘·라벤더·연두. 킹판취 금색·맞힘 분홍/빨강·주황과 겹치지 않게 */
  const BUTTON_ROW_COLORS = ['#22bd7d', '#2484ea', '#8b4be0', '#80be22']; // V2281 C 사용자: 같은 색을 한 단계 밝게(입체감 그대로)
  function applyButtonRowColors(g) {
    const bar = document.getElementById('lane-button-bar'); if (!bar) return;
    const btns = [...bar.querySelectorAll('.lane-button')];
    btns.forEach((el, i) => {
      const c = BUTTON_ROW_COLORS[Math.floor(i / Math.max(1, g)) % BUTTON_ROW_COLORS.length];
      if (el.dataset.rowColor === c) return; el.dataset.rowColor = c;
      el.style.setProperty('--round-cap-base', c);
      el.style.setProperty('--round-cap-side', 'color-mix(in srgb,' + c + ' 75%,black)');
      el.style.setProperty('--round-cap-edge', 'color-mix(in srgb,' + c + ' 49%,black)');
      el.style.setProperty('--round-cap-rim', 'color-mix(in srgb,' + c + ' 80%,white)');
      /* 노말·프로(diff-mid/legend)는 버튼 앞면을 --fixed-cap-* 로 칠함 → 같은 줄 색 */
      el.style.setProperty('--fixed-cap-top', c); el.style.setProperty('--fixed-cap-side', 'color-mix(in srgb,' + c + ' 75%,black)');
      el.style.setProperty('--fixed-cap-edge', 'color-mix(in srgb,' + c + ' 49%,black)'); el.style.setProperty('--fixed-cap-rim', 'color-mix(in srgb,' + c + ' 80%,white)');
    });
  }
  function updateInvincibleHud() {
    applyButtonRowColors(state.order && !state.order.bonus ? GRID_SIZE : roundGridSize()); // 버튼이 새로 만들어져도 줄 색 유지(이미 칠한 버튼은 건너뜀)
    const on = alipunchInvincible();
    const b = document.getElementById('mole-board');
    if (b) b.classList.toggle('mole-board--invincible', on);
    const cd = document.getElementById('invincible-countdown');
    if (cd) {
      const quakeRemaining = state.weapon === 'goldhammer' ? Math.max(0, (state.quakeFxUntil || 0) - performance.now()) : 0;
      cd.hidden = !on && quakeRemaining <= 0;
      const label = on ? String(Math.max(1, Math.ceil((state.alipunchInvincibleUntil - performance.now()) / 1000)))
        : quakeRemaining > 0 ? (Math.ceil(quakeRemaining / 100) / 10).toFixed(1) : '';
      if (cd.textContent !== label) cd.textContent = label;
    }
    // V1405 C 사용자: AI 남은 시간은 다이얼패드가 아니라 위 게임판 가운데(다른 스킬 카운트다운과 안 겹치게)
    const aiCd = document.getElementById('ai-countdown');
    if (aiCd) {
      const aiRemaining = Math.max(0, (state.aiUntil || 0) - performance.now());
      aiCd.hidden = aiRemaining <= 0;
      const aiLabel = aiRemaining > 0 ? String(Math.max(1, Math.ceil(aiRemaining / 1000))) : '';
      if (aiCd.textContent !== aiLabel) aiCd.textContent = aiLabel;
    }
    if (state.weapon === 'alipunch') state.config.moleUpBonus = on ? 0.4 : 0.1;
    // 무적 중 권투 글러브 빨간색 → 황금색(글러브는 #mole-hammer-layer, 보드 밖이라 game-screen에 표시).
    const gs = document.getElementById('game-screen');
    if (gs) gs.classList.toggle('gs-invincible', on);
  }

  // 게임은 더보기 메뉴를 열면 멈춘다(state.paused / pausedByMenu — openMore·closeMore 참고).
  // 별도 일시정지 버튼은 없앰(사용자 요청).

  // ---------- 라운드 종료 → 다음 라운드 or 최종 결과 ----------
  // 챕터→라운드 재구조화(2026-09-17): 라운드(1~8) 하나 = 이제 그 자체로 완결된 세션(60초/100초).
  // 더 이상 "다음 내부 라운드로 자동 이어가기"가 없다 — 시간이 다 되면 항상 결과 화면으로.
  function roundComplete() { finish('done'); }

  // 뽕망치 레이어(보드 밖, z 높음)는 커튼 위에 뜨므로 전환/결과 동안 같이 숨긴다.
  function setHammerLayerVisible(v) {
    const h = document.getElementById('mole-hammer-layer');
    if (h) h.style.visibility = v ? '' : 'hidden';
  }

  // 반영할 점수가 확정되면 최종 결과 팝업을 바로 표시한다.
  function finish(reason) {
    if (!state || state.ended) return;
    state.ended = true; if (state.rushOn) { state.rushOn = false; setBgmRate(1); document.getElementById('game-screen')?.classList.remove('gs-rush'); } // V1710 C: 러시 끝
    sessionGen++; // 직전 카운트다운 정리 타이머 무효화
    if (rafId) cancelAnimationFrame(rafId);
    if (state.laneHammer) state.laneHammer.home(); // 망치 대기위치로 스냅
    if(MG.GameCannonModel)MG.GameCannonModel.releaseGPU();
    if(MG.GameHammerModels)MG.GameHammerModels.releaseGPU();
    if(MG.WeaponModels)MG.WeaponModels.setActiveScreen('result-screen');
    sharedPopElements.clear();
    MG.ClayRoundOne?.pauseRendering?.();
    resetHot();
    clearInvincibleFx(); // 실패 화면도 무적 잔류 연출 정리(사용자 지정)
    finishFromRound(reason);
  }

  const PERFECT_BONUS_COINS = { easy: 100, mid: 500, legend: 1000 };

  // 최종 결과 화면 (라운드 완주 or 목숨 소진).
  function finishFromRound(reason) {
    if (!run || !run.combo) return; // Home may have cleared the session before this callback runs.
    setNavLock(false); // 결과 화면에선 ⊞ = 홈으로 (활성)
    const total = run.combo.score;
    const light = currentLight();
    const chapter = currentChapter();
    const best = bestFor(light);
    const isNewBest = total > best;
    if (isNewBest) saveBestFor(light, total);

    const baseScheduler = state.feverSaved?.scheduler || state.scheduler;
    const targetCounts = baseScheduler.targetCounts();
    const prog = MG.Progress.record(chapter, light, total, { completed: reason === 'done', targetCounts });
    // v894: 퀘스트·업적 기록(플레이 수, 점수, 최고 콤보, 처치 수)
    try { if (MG.Quest) MG.Quest.recordGame({ score: total, maxCombo: run.combo.maxCombo, kills: run.combo.kills }); } catch (e) { /* 무시 */ }
    try { if (MG.Growth) MG.Growth.gamePlayed('mole'); } catch (e) { /* 무시 */ } // V2218 C 사용자: 게임 한 판 = 광장 두더지 경험치

    // 점수를 획득한 완주에만 기존 20코인 완주 보너스를 지급한다.
    const perfectBonus = prog.perfect ? PERFECT_BONUS_COINS[light] : 0;
    const coins = Math.floor(total / 5000) + (reason === 'done' && total > 0 ? 20 : 0) + perfectBonus;
    if (coins > 0) MG.Economy.addCoins(coins);

    // 재방문 인사용 + 기록 보관 (100판 이상도 문제없음, 개당 수십 바이트).
    try {
      localStorage.setItem('mole.lastPlayed', String(Date.now()));
      localStorage.setItem('mole.lastScore', String(total)); // 홈 문자칸 "득점" = 마지막 플레이 점수
      const hist = JSON.parse(localStorage.getItem('mole.history') || '[]');
      hist.push({ t: Date.now(), score: total, passed: prog.passed, reason: reason, ch: chapter, light: light, targetCounts });
      if (hist.length > 500) hist.splice(0, hist.length - 500); // 안전 상한
      localStorage.setItem('mole.history', JSON.stringify(hist));
    } catch (e) { /* localStorage 불가 환경 무시 */ }

    const win = reason === 'done' && prog.passed;
    const boss = win && chapter === MG.Progress.MAX_CHAPTER ? MG.OrderGame.nextBoss(light) : 0; // V2162 C 사용자: 8라운드를 이기면 그 모드 보스부터
    const next = win && !boss ? MG.Progress.nextRound(chapter, light) : null;
    if (next) {
      localStorage.setItem('mole.difficulty', next.light);
      setChapter(next.chapter);
    }
    const goBoss = () => { bossLight = light; bossRun = { score: 0, coins: 0 }; setHammerLayerVisible(true); setNavLock(true); startOrderRound(bossStages(light)[0]); };
    // V2354 C 사용자: 이미 깬 보스도 8라운드 뒤에 다시 도전(결과 창에 '보스 도전'과 '다음 라운드' 함께). 위에서 다음 모드로 옮겨 둔 것을 되돌리고 시작
    const bossAgain = win && !boss && chapter === MG.Progress.MAX_CHAPTER && bossStages(light).length ? () => {
      localStorage.setItem('mole.difficulty', light); setChapter(chapter); currentDiff = light; applyDiffClass(light); goBoss();
    } : null;
    const destination = win ? next : { chapter, light };
    const keepCombo = win ? run.combo.combo : 0; // 사용자: 클리어하고 다음 라운드로 가면 콤보 이어감
    const bonus = next ? MG.BonusClap.TYPES[chapter] : null; // V2318 C 사용자: 2·4·6라운드를 깨면 다음 라운드 전에 보너스 게임
    const showResult = () => showMoleResult(win, total, coins, { round: chapter, light }, boss ? goBoss : destination && (() => {
      if (MG.Economy.getHearts() <= 0) { showNoHeartModal(); return; }
      localStorage.setItem('mole.difficulty', destination.light);
      setChapter(destination.chapter);
      currentDiff = destination.light;
      applyDiffClass(currentDiff);
      setHammerLayerVisible(true);
      setNavLock(true);
      const go = () => startRound({ fresh: true, direct: true, keepCombo });
      if (bonus) startOrderRound(1, { bonus, afterBonus: go }); else go();
    }), { bonus: bonus ? bonusName(bonus) : '', perfectBonus, targetCounts: reason === 'done' ? targetCounts : null, bossAgain, bossChallenge: !!boss });
    if (win) MG.FlagCapsule.reward('mole-' + light + '-' + chapter, showResult); // V2314 C 사용자: 처음 깨면 국기 캡슐, 다시 깨면 30% 확률
    else showResult();
  }

  function preloadBonusArt() { for (const f of ['bomb', 'spark']) new Image().src = 'assets/bonus/' + f + '-v2318.webp'; }
  function hideMoleResult() { MG.PangCannon.clearMoleResult(document.getElementById('gameover-overlay')); }
  function showMoleResult(win, score, coins, position, action, { perfectBonus = 0, targetCounts = null, bossResult = null, bossChallenge = false, bossAgain = null, bonus = '' } = {}) {
    document.body.querySelectorAll('.hit-fx-smoke--fart').forEach((effect) => effect.remove());
    if (!win) playScreenBgm('defeat');
    const overlay = document.getElementById('gameover-overlay');
    const t = (ko, en) => I18N.lang === 'ko' ? ko : en;
    const title = bossResult
      ? (win ? t('보스 클리어', 'Boss cleared') : t('보스 도전 실패', 'Boss attempt failed'))
      : I18N.t(win ? 'mole.result.success' : 'mole.result.fail');
    const back = () => {
      const enter = () => {
        if (position.light === 'order') arcadeOrderRound = position.round;
        else {
          arcadeOrderRound = 0;
          if (position.boss) arcadeBoss = 1;
          localStorage.setItem('mole.difficulty', position.light);
          setChapter(position.round);
        }
        showStartScreenNow({ skipFlash: true, returnToArcade: true, keepResultDuringWipe: true });
      };
      window.FGH.revealWithWipe(overlay, enter, hideMoleResult);
    };
    const buttons = [];
    if (bonus) preloadBonusArt();
    if (bossAgain) buttons.push([t('보스 도전', 'Challenge boss'), bossAgain]);
    if (action) {
      const label = bossChallenge ? t('보스 도전', 'Challenge boss') : bonus ? bonus : win ? t('다음 라운드', 'Next round') : t('다시하기', 'Retry');
      buttons.push([label, action]);
    }
    buttons.push([t('광장 복귀', 'Back to plaza'), back]);
    document.getElementById('round-intro-overlay').hidden = true;
    hideFeverResult();
    setHammerLayerVisible(false);
    const goal = MG.Progress.clearPercent(position.light) + '%';
    let failureMessage = I18N.t('mole.fail.plaque');
    if (!win && bossResult) failureMessage = t(bossResult.stage + '에서 미션 목표를 달성하지 못했어요.', 'Mission goal missed in ' + bossResult.stage + '.');
    else if (!win && targetCounts) failureMessage = t('타격 대상 성공률이 ' + goal + '에 미달했어요.', 'Catch rate below the ' + goal + ' goal.');
    MG.PangCannon.paintMoleResult(overlay, { title, score, coins, win, buttons, t, perfectBonus, targetCounts,
      bossResult, failureMessage, failureStamp: I18N.t('mole.fail.stamp') },
      (action) => { if (!overlay.hidden) action(); });
  }
  // ---------- 순서대로 잡아라 (V1722 C) ----------
  // 규칙·제시어·판정은 order-game.js, 여기는 화면 연결만. 기존 게임판·버튼판·두더지·뿅망치·결과 화면을 그대로 씀.
  // 무기·스킬·피버·콤보 없음, 하트는 이 게임 전용 3개(공유 하트 안 씀).
  function orderLang() { return I18N.lang === 'ko' ? 'ko' : 'en'; }
  function bossColorCss(round) { return 'rgb(' + MG.OrderGame.CONFIG.bossColor[round].join(' ') + ')'; }
  function bossStageNumber(round, light) { return bossStages(light).indexOf(round) + 1 || round; }
  function bossStageLabel(round) {
    if (round === MG.OrderGame.MAX_ROUND) return orderLang() === 'ko' ? '최종 보스' : 'FINAL BOSS';
    const stage = bossStageNumber(round, bossLight || 'easy');
    return orderLang() === 'ko' ? '보스 ' + stage + '단계' : 'BOSS STAGE ' + stage;
  }
  function beginOrderGame(round) {
    if (gameStarting || state) return;
    const mm = document.getElementById('more-menu');
    if ((mm && !mm.hidden) || (screenNav && screenNav.current())) return;
    enterMoleGame(() => startOrderRound(round));
  }
  // V2318 C: bonus = 보너스 게임 숫자([3,6,9] 등), afterBonus = 끝나고 갈 다음 라운드
  function startOrderRound(round, { continuing = false, retrying = false, bonus = null, afterBonus = null } = {}) {
    pauseMoleEntryBgm();
    unmountFeverField();
    MG.ClayRoundOne.setActive(true);
    MG.ClayRoundOne.setHat('mixed'); // V2298 C 사용자: 보스전 = 두더지마다 무작위 모자(pop.hat)
    const grid = bonus ? 3 : GRID_SIZE; // 보너스 게임 = 3×3, 위 두 줄이 두더지(사용자 "최초판, 위에 두 줄")
    MG.ClayRoundOne.setGridSize(grid);
    sessionGen++;
    gameStarting = false;
    setNavLock(true);
    if (sharedLaneControls) sharedLaneControls.setActiveNav(null);
    ensureLaneControlsForChapter(!!bonus);
    applyButtonRowColors(grid); // V1747 G: 순서 게임도 같은 4줄 색상 사용.
    const bar = document.getElementById('lane-button-bar');
    if (bar) bar.querySelectorAll('.lane-button').forEach((button) => { button.style.removeProperty('animation'); button.classList.remove('beat-textgrow'); });
    if (sharedLaneControls) sharedLaneControls.setGameTextless(true);
    applyRoundButtonPalette();
    applyBoardTheme();
    applyWeather();
    const myGen = sessionGen;
    run = { combo: MG.ComboScore.create(), lives: MG.Economy.getHearts(), comboMilestone: 0, shield: false };
    updateShieldHud();
    if (rafId) cancelAnimationFrame(rafId);
    if (state && state.holeLayer) state.holeLayer.clear();
    if (state && state.laneHammer) state.laneHammer.clear();
    resetHot();
    hideMoleResult();
    document.getElementById('game-screen').classList.remove('is-start');
    const foldHinge = document.getElementById('fold-hinge');
    if (foldHinge) foldHinge.style.visibility = 'hidden';
    setCallLabel('game');
    const weapon = equippedRoundWeapon(), laneSkillZone = weapon !== 'hammer';
    MG.roundWeapon = weapon;
    syncEnhancementVisuals(weapon);
    const screen = document.getElementById('game-screen');
    screen.classList.toggle('gs-laneskill', laneSkillZone);
    screen.classList.toggle('gs-alipunch', weapon === 'alipunch');
    skillSession = laneSkillZone ? MG.Skills.snapshotForGameStart(weapon)
      : { weaponId: weapon, activeSkills: [], passiveApplied: [] };
    applySkillSlots(weapon, laneSkillZone);
    if (screenNav) screenNav.reset();
    document.getElementById('more-menu').hidden = true;
    applyBgm();
    MG.HitFx.warmup();

    const rng = { next: MG.RNG.mulberry32(MG.RNG.hashSeed('mole-order-' + round + '-' + Date.now())) };
    const { regions, spawnPoints: allPoints } = partitionWeaponBoard(grid, true, weapon);
    const spawnPoints = bonus === 'red' ? allPoints.filter((p) => p.regionId === MG.BonusRed.TAGGER || p.regionId > 2) : bonus ? allPoints.filter((p) => p.regionId < 6) : allPoints;
    const { quick, stay } = BONUS_SPEED[currentLight()];
    const order = bonus === 'red' ? MG.BonusRed.create({ quick, stay, spawnPoints, random: rng.next, hearts: MG.Economy.getHearts() }) : bonus ? MG.BonusClap.create({ quick, spawnPoints, digits: bonus, random: rng.next, hearts: MG.Economy.getHearts() }) : MG.OrderGame.create({ spawnPoints, round, random: rng.next, hearts: MG.Economy.getHearts() }); // 사용자: 보스도 남은 하트로 시작(3개 고정 아님)
    ensurePopElements();
    sharedPopElements.clear();
    const holeLayer = MG.HoleLayer.create({
      container: document.getElementById('mole-hole-layer'),
      frontContainer: document.getElementById('mole-hole-front-layer'),
      spawnPoints, gridSize: grid, season: roundSeason()
    });
    const { laneHammer, goldCloneOpts } = createRoundWeapons(weapon, spawnPoints);
    state = {
      order, orderMissionsShown: 0, scheduler: order, config: { costumeEffects: MG.CostumeTeams.activeEffects() }, costumeStats: { safeRolls: 0, safeProcs: 0, doubleRolls: 0, doubleProcs: 0, doubleHits: 0 },
      regions, spawnPoints, holeLayer, laneHammer, weapon, goldCloneOpts, rng,
      timeRemaining: orderSeconds(), mission: null, rushOn: false, aliClones: [], hitstopUntil: 0, quakeFxUntil: 0, alipunchInvincibleUntil: 0,
      ended: false, paused: false, introActive: true,
      feverEventActive: false, pausedByFever: false, feverEventUntil: 0, feverTransitioning: false, feverResultShown: false, afterBonus
    };
    orderHudMount();
    orderHud();
    if (home3d) home3d.revealGame();
    const beginPlay = () => {
      if (myGen !== sessionGen || !state || !state.order) return;
      state.introActive = false;
      setNavLock(false);
      state.order.deploy();
      lastTime = performance.now();
      rafId = requestAnimationFrame(orderLoop);
    };
    if (bonus) {
      showBonusBanner(bonus);
      playScreenBgm('game');
      setTimeout(beginPlay, 2600);
    } else if (continuing) {
      showBossBanner(round);
      playScreenBgm('game');
      beginPlay();
    } else {
      const intro = () => {
        if (myGen !== sessionGen || state?.order !== order) return;
        showBossBanner(round);
        playRoundIntro(beginPlay, {});
      };
      if (!retrying && MG.GameCoach?.shouldShow('boss')) bossTutorial(order, myGen, intro);
      else intro();
    }
  }
  // V2304 C 사용자: 보스전 첫 판 튜토리얼 — 두더지를 먼저 세워 놓고(시간 정지) 제시어·두더지·버튼을 이어서 보여 줌
  function bossTutorial(order, myGen, done) {
    const alive = () => myGen === sessionGen && !!state && state.order === order;
    order.deploy(); setHammerLayerVisible(true);
    let last = performance.now(), going = true;
    (function tick(now) { if (!going || !alive()) return; const dt = Math.min(0.1, Math.max(0, ((now || last) - last) / 1000)); last = now || last; order.tick(dt); state.laneHammer.update(dt); syncPops(); orderHud(); requestAnimationFrame(tick); })();
    const answer = () => order.getActivePops().find((p) => MG.OrderGame.matches(p.traits, order.mission().clues[0]));
    const wrong = () => order.getActivePops().find((p) => p.traits && p.traits.good);
    const mole = (f) => () => { const p = f(); return p ? moleRect(p.regionId) : null; };
    const button = () => { const p = answer(); return p ? document.querySelector('#lane-button-bar .lane-button[data-region="' + p.regionId + '"]') : null; };
    const clue = () => document.querySelector('#order-clues .oc-chip');
    const steps = [
      { say: ['위에 나온 제시어와 같은\n두더지를 찾으세요!', 'Find the mole that\nmatches the clue above!'], boxes: [{ at: clue, label: ['제시어', 'Clue'] }, { at: mole(answer), label: ['정답', 'Match'] }], links: [[0, 1]] },
      { say: ['찾았으면 같은 자리\n버튼을 누르세요!', 'Found it? Press the button\nin the same spot!'], boxes: [{ at: mole(answer), label: ['두더지', 'Mole'] }, { at: button, label: ['버튼', 'Button'] }], links: [[1, 0]], tap: 1 },
      { say: ['제시어는 왼쪽부터 순서대로!\n틀리면 처음부터 다시 해요', 'Follow the clues left to right.\nA mistake starts them over'], boxes: [{ at: () => document.getElementById('order-clues'), label: ['순서대로', 'In order'] }] },
      { say: ['일반 두더지는 치면 안 돼요\n하트가 줄어요!', 'Never hit a normal mole.\nIt costs a heart!'], boxes: [{ at: mole(wrong), label: ['치면 안 돼요', 'Leave it'], tone: 'bad' }] },
      { say: [orderSeconds() + '초 안에 미션 ' + order.missionGoal + '번을\n끝내면 이겨요!', 'Finish ' + order.missionGoal + ' missions\nin ' + orderSeconds() + ' seconds to win!'], boxes: [{ at: () => document.getElementById('order-score'), label: ['미션', 'Mission'] }] }
    ];
    MG.GameCoach.start({ id: 'boss', steps, alive, onDone: () => { going = false; if (!alive()) return; sharedPopElements.clear(); state.holeLayer?.setOpenHoles?.(sharedPopElements.openRegions()); done(); } });
  }
  // 게임판에서 그 구멍 두더지가 보이는 네모(튜토리얼 표시용)
  function moleRect(regionId) {
    const cell = document.querySelector('#mole-board .checkerboard-cell[data-region="' + regionId + '"]'); if (!cell) return null;
    const r = cell.getBoundingClientRect(); return { x: r.left + r.width * .04, y: r.top + r.height * .02, w: r.width * .92, h: r.height * 1.0 };
  }
  // 첫째 줄의 점수 칸은 미션 진행도에 쓰고, 둘째 줄은 제시어에 쓴다.
  function orderHudUnmount() {
    document.getElementById('game-screen').classList.remove('gs-order');
    document.getElementById('order-score')?.remove();
    document.getElementById('order-clues')?.remove();
    document.getElementById('game-screen').classList.remove('gs-bonus', 'gs-red');
    bonusUnmount();
  }
  function orderHudMount() {
    if (state.order.bonus) bonusMount();
    document.getElementById('game-screen').classList.add('gs-order');
    const leading = document.getElementById('hud-leading'), trailing = document.getElementById('hud-trailing');
    if (!leading || !trailing) return;
    if (!document.getElementById('order-score')) {
      const box = document.createElement('div'); box.id = 'order-score'; box.className = 'ms-box ms-round ms-order-score'; // ROUND 칸과 같은 모양(글자 위·숫자 아래)
      box.innerHTML = '<span class="hud-copy"><span id="order-mission-label" class="ms-label"></span><b id="order-score-val" class="ms-val"></b></span>';
      leading.insertBefore(box, leading.querySelector('.ms-heart'));
    }
    document.getElementById('order-mission-label').textContent = state.order.bonus ? (orderLang() === 'ko' ? '보너스' : 'BONUS') : orderLang() === 'ko' ? '미션' : 'MISSION';
    if (!document.getElementById('order-clues')) { const c = document.createElement('div'); c.id = 'order-clues'; trailing.appendChild(c); }
  }
  const ORDER_DOT = { red: '#E5483F', blue: '#4285E8', yellow: '#FFCA52', green: '#4DBB6E', purple: '#9B5FD8' };
  function orderHud() {
    if (!state || !state.order) return;
    const o = state.order, m = o.mission();
    if (o.bonus) { bonusHud(o); return; }
    const light = bossLight || 'easy';
    const finalBoss = o.round === MG.OrderGame.MAX_ROUND;
    MG.HUD.update({ round: bossStageNumber(o.round, light), light, finalBoss, lives: o.lives(), timeRemaining: state.timeRemaining, timeTotal: orderSeconds(), combo: 0, score: o.stats.score, modeLabel: finalBoss ? (orderLang() === 'ko' ? '최종 보스' : 'Final Boss') : (orderLang() === 'ko' ? '보스전' : 'Boss') });
    applyButtonRowColors(GRID_SIZE); // 버튼 재생성 후에도 일반 게임의 줄 색 유지.
    const sv = document.getElementById('order-score-val'), txt = o.stats.missions + ' / ' + o.missionGoal;
    if (sv && sv.textContent !== txt) sv.textContent = txt;
    const box = document.getElementById('order-clues'); if (!box) return;
    if (state.orderClues !== m.clues) { // 새 미션: 제시어 줄을 새로 그림
      state.orderClues = m.clues; state.orderProgress = -1;
      box.innerHTML = m.clues.map((c, i) => '<span class="oc-chip"><b>' + (i + 1) + '</b>' +
        (c.notColor ? '<i class="oc-dot is-not" style="background:' + ORDER_DOT[c.notColor] + '"></i>' : '') +
        (c.color ? '<i class="oc-dot" style="background:' + ORDER_DOT[c.color] + '"></i>' : '') +
        MG.OrderGame.clueLabel(c, orderLang()) + '</span>').join('');
    }
    if (state.orderProgress !== m.progress) { // 진행 표시: 끝난 것 흐리게, 지금 칠 것 강조(줄이 넘치면 지금 것이 가운데로)
      state.orderProgress = m.progress;
      const chips = box.children;
      for (let i = 0; i < chips.length; i++) { chips[i].classList.toggle('is-done', i < m.progress); chips[i].classList.toggle('is-now', i === m.progress); }
      const now = chips[Math.min(m.progress, chips.length - 1)];
      if (now) box.scrollLeft = Math.max(0, now.offsetLeft - (box.clientWidth - now.offsetWidth) / 2);
    }
  }
  // ---- 보너스 게임 화면(369팡·248팡·무궁화) ----
  // 사용자: 노말·프로는 두더지가 나오고 사라지는 속도만 빠르게, 몸짓은 그대로. stay = 무궁화에서 서 있는 초(0 = 칠 때까지)
  const BONUS_SPEED = { easy: { quick: 1, stay: 0 }, mid: { quick: 1.25, stay: 1.7 }, legend: { quick: 1.5, stay: 1.2 } };
  function bonusName(bonus) { const ko = orderLang() === 'ko'; return bonus === 'red' ? (ko ? '무궁화 게임' : 'Red Light Game') : bonus.join('') + (ko ? '팡' : ' Pang'); }
  function bonusUnmount() {
    for (const id of ['bonus-clap', 'bonus-num', 'bonus-zone', 'bonus-words', 'bonus-edge']) document.getElementById(id)?.remove();
    MG.bonusYaw = null;
  }
  // 나라마다 이 놀이에서 외치는 말
  const RED_WORDS = { ko: '무궁화 꽃이 피었습니다', en: 'Red light, green light!', ja: 'だるまさんがころんだ', zh: '一二三，木頭人！', es: '¡Un, dos, tres, pollito inglés!', pt: 'Batatinha frita, 1, 2, 3!' };
  function redMount(gs) {
    const words = document.createElement('div'), edge = document.createElement('div'), chant = RED_WORDS[I18N.locale] || RED_WORDS.en;
    words.id = 'bonus-words'; words.setAttribute('data-no-i18n', ''); words.innerHTML = '<b>' + chant.split(' ').map((w) => '<span>' + [...w].map((c) => '<i>' + c + '</i>').join('') + '</span>').join(' ') + '</b>';
    edge.id = 'bonus-edge'; gs.append(words, edge); MG.bonusYaw = Math.PI;
    const a = document.querySelector('.lane-button[data-region="0"]').getBoundingClientRect(), z = document.querySelector('.lane-button[data-region="2"]').getBoundingClientRect(), b = document.getElementById('mole-board').getBoundingClientRect();
    const at = (el, x, y, w, h) => Object.assign(el.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
    at(words, a.left, a.top, z.right - a.left, a.height); at(edge, b.left, b.top, b.width, b.height);
  }
  function redHud(o, v) {
    const words = document.getElementById('bonus-words'), edge = document.getElementById('bonus-edge'), chars = words.querySelectorAll('i');
    MG.bonusYaw = v.yaw;
    const said = Math.ceil(chars.length * v.said); chars.forEach((c, i) => c.classList.toggle('on', i < said));
    words.classList.toggle('is-stop', v.watching); edge.classList.toggle('on', v.watching);
    for (const e of o.events.splice(0)) if (e.goal) { moleSfx().play('mission', .85); MG.HitFx.skillWord(document.getElementById('mole-board'), orderLang() === 'ko' ? '30마리 성공!' : '30 caught!'); } else bonusTone(e.turn ? 1050 : e.note, e.turn ? .16 : .1, e.turn ? 'square' : 'triangle');
  }
  function bonusTone(freq, length, type) { // 외치는 음: 짧은 소리를 직접 만듦
    if (!FGH.Settings.get('sound')) return;
    const ctx = MG.HitFx.audioContext(); if (!ctx) return;
    const osc = ctx.createOscillator(), gain = ctx.createGain(), t = ctx.currentTime;
    osc.type = type; osc.frequency.value = freq; gain.gain.setValueAtTime(.17, t); gain.gain.exponentialRampToValueAtTime(.001, t + length);
    osc.connect(gain).connect(MG.HitFx.effectBus(ctx)); osc.start(t); osc.stop(t + length);
  }
  function bonusMount() {
    const gs = document.getElementById('game-screen'), ko = orderLang() === 'ko';
    bonusUnmount();
    gs.classList.toggle('gs-red', state.order.bonus === 'red'); gs.classList.add('gs-bonus');
    if (state.order.bonus === 'red') { redMount(gs); return; }
    const clap = document.createElement('button'); clap.type = 'button'; clap.id = 'bonus-clap'; clap.textContent = 'PANG!'; // 사용자: 짝! → PANG!
    clap.addEventListener('pointerdown', (e) => { e.preventDefault(); bonusClap(clap); });
    const num = document.createElement('div'); num.id = 'bonus-num'; num.innerHTML = '<b></b><small></small><span class="bn-bomb"><img src="assets/bonus/bomb-v2318.webp" alt=""><svg viewBox="0 0 60 40"><path d="M3 26C10 6 24 4 30 16S48 32 56 12"/></svg><img class="bn-spark" src="assets/bonus/spark-v2318.webp" alt=""></span>'; num.hidden = true;
    const zone = document.createElement('div'); zone.id = 'bonus-zone'; document.getElementById('mole-board').prepend(zone); // 수·뿅망치 칸(두더지 칸과 나눔)
    gs.append(num, clap);
    const first = document.querySelector('.lane-button[data-region="6"]').getBoundingClientRect(), last = document.querySelector('.lane-button[data-region="8"]').getBoundingClientRect();
    Object.assign(clap.style, { left: first.left + 'px', top: first.top + 'px', width: last.right - first.left + 'px', height: first.height + 'px' }); // 버튼판 셋째 줄 자리
  }
  function bonusClap(clap) {
    if (!state || state.ended || state.introActive || state.paused || !state.order?.bonus) return;
    const r = state.order.clap(); if (r === 'ignored') return;
    clap.classList.remove('is-hit'); void clap.offsetWidth; clap.classList.add('is-hit');
    bonusClapSound();
    if (r === 'bad') MG.HitFx.crowFly(document.getElementById('mole-board'));
    orderHud();
  }
  function bonusClapSound() { // 짧은 박수 소리: 직접 만든 잡음 세 겹
    if (!FGH.Settings.get('sound')) return;
    const ctx = MG.HitFx.audioContext(); if (!ctx) return;
    for (const at of [0, .012, .026]) {
      const len = Math.floor(ctx.sampleRate * .12), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / ctx.sampleRate * 55);
      const src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), gain = ctx.createGain();
      src.buffer = buf; band.type = 'bandpass'; band.frequency.value = 1500; band.Q.value = .8; gain.gain.value = .5;
      src.connect(band).connect(gain).connect(MG.HitFx.effectBus(ctx)); src.start(ctx.currentTime + at);
    }
  }
  function bonusHud(o) {
    const v = o.view(), ko = orderLang() === 'ko', num = document.getElementById('bonus-num'), box = document.getElementById('order-clues');
    MG.HUD.update({ round: currentChapter(), light: currentLight(), lives: o.lives(), timeRemaining: Math.max(0, v.left), timeTotal: v.limit, combo: 0, score: o.stats.score, modeLabel: ko ? '보너스' : 'Bonus' });
    applyButtonRowColors(3);
    const sv = document.getElementById('order-score-val'), txt = o.stats.missions > o.last ? o.stats.missions + '!' : o.stats.missions + '/' + o.last;
    if (sv && sv.textContent !== txt) sv.textContent = txt;
    if (o.bonus === 'red') {
      if (box && !box.children.length) box.innerHTML = '<span class="oc-chip">' + (ko ? '술래가 돌아보면 멈춰요' : 'Freeze when it looks back') + '</span>';
      redHud(o, v); return;
    }
    if (box && !box.children.length) box.innerHTML = o.bonus.map((d) => '<span class="oc-chip is-now">' + d + '</span>').join('') + '<span class="oc-chip">= PANG!</span>';
    num.hidden = !v.n; if (!v.n) return;
    const at = (el, r) => Object.assign(el.style, { left: r[0] + 'px', top: r[1] + 'px', width: r[2] + 'px', height: r[3] + 'px' });
    const board = document.getElementById('mole-board').getBoundingClientRect();
    at(num, [board.left, board.top + board.height * .69, board.width, board.height * .29]); // 수 = 게임판 셋째 줄
    num.className = !v.answer ? '' : v.result && v.result !== 'clear' ? 'is-bad' : 'is-ok';
    const why = { clap: ko ? 'PANG!이었어요' : 'It was PANG!', mole: ko ? 'PANG!이 아니에요' : 'Not PANG!', late: ko ? '시간 끝!' : 'Too late' }[v.result] || (v.did && !v.answer ? (ko ? '한 번 더!' : 'Again!') : '');
    // 폭탄 심지 = 남은 시간. 다 타면 터짐
    const fuse = num.querySelector('path'), spark = num.querySelector('.bn-spark'), k = v.answer ? 0 : Math.max(0, Math.min(1, v.left / v.limit)), full = fuse.getTotalLength(), tip = fuse.getPointAtLength(full * k);
    fuse.style.strokeDasharray = full * k + ' ' + full; spark.hidden = !k; spark.style.left = tip.x / 60 * 100 + '%'; spark.style.top = tip.y / 40 * 100 + '%';
    if (v.result === 'late' && !num.dataset.boom) { num.dataset.boom = '1'; num.querySelector('.bn-bomb').hidden = true; MG.HitFx.bombBlast(document.getElementById('mole-board'), .13, .84); }
    if (v.answer && num.className === 'is-ok' && num.dataset.ok !== String(v.n)) { num.dataset.ok = v.n; if (v.n % 10 === 0) bonusConfetti(num); }
    const [big, small] = num.children, text = String(v.n); // V2327 C 사용자: 30까지 숫자를 계속 보여 줌
    if (big.textContent !== text) big.textContent = text;
    if (small.textContent !== why) small.textContent = why;
  }
  function bonusConfetti(num) {
    const box = document.createElement('span'); box.className = 'bn-confetti';
    for (let i = 0; i < 18; i++) { const p = document.createElement('i'), a = i / 18 * Math.PI * 2; p.style.cssText = '--x:' + (Math.cos(a) * (60 + i % 3 * 26)).toFixed(0) + 'px;--y:' + (Math.sin(a) * (34 + i % 3 * 14)).toFixed(0) + 'px;background:' + ['#ffd84a', '#ff6b5e', '#7be0ff', '#7dffa8'][i % 4]; box.append(p); }
    num.append(box); setTimeout(() => box.remove(), 800);
  }
  function showBonusBanner(digits) {
    const el = document.createElement('div'), rule = document.createElement('small'), ko = orderLang() === 'ko', red = digits === 'red', list = red ? '' : digits.join('·');
    el.className = 'boss-banner is-bonus'; el.style.setProperty('--boss-color', '#d98a10');
    el.textContent = red ? bonusName(digits) + '!' : digits.join('') + (ko ? '팡!' : ' PANG!'); // 사용자: 이름 = 369팡·248팡
    rule.textContent = red ? (ko ? '돌아보면 손을 멈춰요' : 'Freeze when it looks back') : ko ? list + ' 들어간 수는 PANG!' : 'PANG! on ' + list;
    el.appendChild(rule); document.getElementById('game-screen').appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }
  function bonusEnd() {
    const st = state, o = st.order, win = o.bonus === 'red' ? o.stats.missions >= o.last : o.view().result === 'clear', coins = o.stats.missions * MG.BonusClap.COIN, ko = orderLang() === 'ko', gen = ++sessionGen;
    st.ended = true;
    if (rafId) cancelAnimationFrame(rafId);
    st.laneHammer.home(); resetHot(); setNavLock(true);
    if (coins) MG.Economy.addCoins(coins);
    refreshBoardStats();
    if (win) moleSfx().play('mission', .85);
    MG.HitFx.skillWord(document.getElementById('mole-board'), (win ? (ko ? '성공! ' : 'Clear! ') : o.view().result === 'caught' ? (ko ? '들켰다! ' : 'Caught! ') : '') + '+' + coins + '🪙');
    const go = () => { if (gen === sessionGen) st.afterBonus(); };
    setTimeout(() => {
      if (gen !== sessionGen) return;
      if (win) MG.FlagCapsule.reward('bonus-' + (o.bonus === 'red' ? 'red' : o.bonus.join('')), go); // 사용자: 보너스 게임을 깨도 국기 보상
      else go();
    }, 1500);
  }
  function orderLoop(now) {
    if (!state || state.ended || !state.order) return;
    if (state.paused || document.hidden) { lastTime = now; rafId = requestAnimationFrame(orderLoop); return; }
    const elapsed = Math.max(0, (now - lastTime) / 1000);
    lastTime = Math.max(lastTime, now);
    const dt = Math.min(0.1, elapsed);
    if (!state.order.bonus) state.timeRemaining -= elapsed; // 재배치 중에도 계속 흐름
    if (state.timeRemaining <= 1e-6) { state.timeRemaining = 0; orderHud(); orderEnd(); return; }
    state.order.tick(dt);
    state.laneHammer.update(dt);
    if (state.ended) return;
    state.aliClones.forEach(glove => glove.update(dt));
    if (state.ended) return;
    tickAiSkill(now);
    if (state.ended) return;
    updateInvincibleHud();
    syncPops();
    orderHud();
    const { order } = state;
    if (order.bonus) { if (order.phase() === 'over') bonusEnd(); else rafId = requestAnimationFrame(orderLoop); return; }
    if (order.stats.missions > state.orderMissionsShown && order.phase() !== 'clearing') {
      state.orderMissionsShown = order.stats.missions;
      if (order.stats.missions >= order.missionGoal) {
        orderEnd();
        return;
      }
      const progress = order.stats.missions + '/' + order.missionGoal;
      showOrderNotice(order.round, progress + (orderLang() === 'ko' ? ' 완료' : ' COMPLETE'));
    }
    rafId = requestAnimationFrame(orderLoop);
  }
  // 보스의 타격은 제시어 판정만 거친다. 무기 고유 스킬은 일반판의 타격 경로에서만 발동한다.
  // 사용자: 타임 키퍼 코스튬 = 보스 제한시간 (초×100)% 늘어남(0.05초 → +5%)
  function orderSeconds() { return Math.round(MG.OrderGame.CONFIG.roundSeconds * (1 + Math.min(0.5, MG.CostumeTeams.activeEffects().holdTime || 0))); }
  function orderHandleCell(regionId) {
    if (!state || state.ended || state.introActive || state.paused) return false;
    const cos = state.config.costumeEffects || {}; // 사용자: 세이프 찬스 = 실수(순서 틀림·착한 두더지)를 확률로 없던 일로, 연타 도장 사범 = 정답 점수 2배 확률
    const st = state, o = st.order, r = o.press(regionId, { shield: run.shield === 'skill', safe: !!cos.safeChance && st.rng.next() < cos.safeChance, double: !!cos.doubleHitChance && st.rng.next() < cos.doubleHitChance });
    if (r.kind === 'ignored') return false;
    const board = document.getElementById('mole-board'), cell = board.querySelector('.checkerboard-cell[data-region="' + regionId + '"]');
    if (r.kind === 'blocked') { run.shield = false; updateShieldHud(); }
    if (cell) { cell.classList.add('og-flash'); setTimeout(() => cell.classList.remove('og-flash'), 180); }
    const frameKey = sharedPopElements.frameKeyAt ? sharedPopElements.frameKeyAt(regionId) : null;
    st.laneHammer.strike(r.x, r.y, () => {
      if (state !== st || st.ended) return;
      if (r.kind === 'blocked') sharedPopElements.guard(r.popId);
      o.impact(r.popId);
      MG.HitFx.shake(board, r.x, r.y); // V1723 C 사용자: 타격한 칸 흔들림(두더지팡과 같은 칸 흔들림)
      MG.HitFx.punch();
      if (r.kind === 'wrong' || r.kind === 'good' || r.kind === 'bad') MG.HitFx.crowFly(board); // 사용자: 보스에서도 실패 타격(순서 틀림·폭탄·착한 두더지) = 까마귀
      if (r.kind === 'wrong') funTextAt(board, r.x, r.y - 0.08, '✖');
      else if (r.kind === 'safe') funTextAt(board, r.x, r.y - 0.1, 'SAFE!');
      else if (r.kind === 'correct' && r.doubled) funTextAt(board, r.x, r.y - 0.1, 'DOUBLE!');
      else if (r.kind === 'good') { setRunLives(o.lives()); funTextAt(board, r.x, r.y - 0.1, '💢'); flashHud('hud-hearts'); } // 잃은 하트는 공유 하트에서도 빠짐(일반 라운드와 같게)
      syncPops();
      orderHud();
      if (o.lives() <= 0) orderEnd();
    }, frameKey, regionId);
    return r.kind !== 'correct' && r.kind !== 'blocked';
  }
  function showOrderNotice(round, text) {
    const board = document.getElementById('mole-board');
    const notice = MG.HitFx.skillWord(board, text);
    notice.classList.add('hit-fx-boss-mission');
    notice.style.setProperty('--boss-color', bossColorCss(round));
  }
  function showBossBanner(round) {
    const gs = document.getElementById('game-screen'); if (!gs) return;
    const { clues, missionGoal } = MG.OrderGame.CONFIG;
    const el = document.createElement('div');
    const goal = document.createElement('small');
    el.className = 'boss-banner';
    el.style.setProperty('--boss-color', bossColorCss(round));
    el.textContent = bossStageLabel(round) + '!';
    goal.textContent = orderLang() === 'ko'
      ? '제시어 ' + clues[round] + '개 · 미션 ' + missionGoal[round] + '회'
      : clues[round] + ' clues · ' + missionGoal[round] + ' missions';
    el.appendChild(goal);
    gs.appendChild(el);
    setTimeout(() => el.remove(), 2400);
  }
  function orderEnd() {
    if (!state || state.ended || !state.order) return;
    state.ended = true;
    const endedGen = ++sessionGen;
    if (rafId) cancelAnimationFrame(rafId);
    if (state.laneHammer) state.laneHammer.home();
    MG.GameCannonModel?.releaseGPU();
    MG.GameHammerModels?.releaseGPU();
    clearInvincibleFx();
    sharedPopElements.clear();
    MG.ClayRoundOne?.pauseRendering?.();
    resetHot();
    // V2162 C 사용자: 보스 = 지면 같은 단계 다시, 이기면 그 모드 다음 보스 → 다 이기면 다음 모드 1라운드(프로는 최종 보스 7단계까지). 처음 이길 때만 단계×100 코인
    const round = state.order.round, light = bossLight || 'easy';
    const { score, missions } = state.order.stats;
    const bossResult = { stage: bossStageLabel(round), completed: missions, goal: state.order.missionGoal };
    const record = MG.OrderGame.record(round, score, missions);
    const coins = record.firstClear ? round * 100 : 0;
    if (coins) MG.Economy.addCoins(coins);
    bossRun.score += score; bossRun.coins += coins;
    if (!record.passed) {
      showOrderResult(false, light, bossResult);
      return;
    }
    const stages = bossStages(light);
    const next = stages[stages.indexOf(round) + 1];
    showOrderNotice(round, bossStageLabel(round) + (orderLang() === 'ko' ? ' 클리어!' : ' CLEAR!'));
    setNavLock(true);
    // 클리어 문구가 끝나면 다음 단계 또는 최종 결과를 보여 준다.
    setTimeout(() => {
      if (endedGen !== sessionGen) return;
      if (next) {
        setHammerLayerVisible(true);
        startOrderRound(next, { continuing: true });
      } else {
        showOrderResult(true, light, bossResult);
      }
    }, 720);
  }
  function showOrderResult(passed, light, bossResult) {
    setNavLock(false);
    const total = bossRun.score, totalCoins = bossRun.coins;
    if (total > bossBest(light)) localStorage.setItem('mole.bossBest.' + light, String(total));
    bossRun = { score: 0, coins: 0 };
    const lastRound = MG.Progress.MAX_CHAPTER;
    const next = passed ? MG.Progress.nextRound(lastRound, light) : null;
    if (passed) {
      arcadeOrderRound = 0;
      arcadeBoss = -1;
      bossLight = '';
    }
    let action = null;
    // 지면 보스 1단계부터 다시
    if (!passed) action = () => { if (MG.Economy.getHearts() <= 0) { showNoHeartModal(); return; } setHammerLayerVisible(true); setNavLock(true); startOrderRound(bossStages(light)[0], { retrying: true }); };
    else if (next) action = () => {
      if (MG.Economy.getHearts() <= 0) { showNoHeartModal(); return; }
      localStorage.setItem('mole.difficulty', next.light);
      setChapter(next.chapter);
      currentDiff = next.light;
      applyDiffClass(currentDiff);
      setHammerLayerVisible(true);
      setNavLock(true);
      startRound({ fresh: true, direct: true });
    };
    const showResult = () => showMoleResult(passed, total, totalCoins, { round: lastRound, light, boss: true }, action, { bossResult });
    if (passed) MG.FlagCapsule.reward('mole-boss-' + light, showResult); // V2316 C 사용자: 보스도
    else showResult();
  }

  // 동시에 여러 버튼(멀티터치)을 누르면 화면이 핀치줌처럼 커지는 문제(사용자 리포트) — CSS
  // touch-action:manipulation 만으로는 일부 브라우저(iOS Safari 등)가 여전히 두 손가락 제스처를
  // 확대/축소로 해석해 막지 못했음. gesturestart(사파리 핀치 전용 이벤트)와 손가락 2개 이상
  // touchmove 를 앱 전역에서 직접 preventDefault 해 이중으로 차단.
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });

  // WORKSHOP_STARTUP_RECOVERY_BEGIN
  function workshopStartupReady() {
    return !!(MG.ItemInventory && typeof MG.ItemInventory.grantOnce === 'function' && MG.WorkshopEnhance && typeof MG.WorkshopEnhance.create === 'function' &&
      MG.Workshop && typeof MG.Workshop.create === 'function' &&
      MG.GoldenRewards && typeof MG.GoldenRewards.award === 'function' &&
      MG.GuideActors && typeof MG.GuideActors.mount === 'function' &&
      MG.GameGuide && typeof MG.GameGuide.showRules === 'function' &&
      MG.Quest && typeof MG.Quest.create === 'function');
  }
  async function recoverWorkshopStartup() {
    const modules = [
      ['item-inventory.js', () => !!(MG.ItemInventory && typeof MG.ItemInventory.grantOnce === 'function')],
      ['workshop-enhance.js', () => !!(MG.WorkshopEnhance && typeof MG.WorkshopEnhance.create === 'function')],
      ['workshop.js', () => !!(MG.Workshop && typeof MG.Workshop.create === 'function')],
      ['golden-rewards.js', () => !!(MG.GoldenRewards && typeof MG.GoldenRewards.award === 'function')],
      ['guide-actors.js', () => !!(MG.GuideActors && typeof MG.GuideActors.mount === 'function')],
      ['game-guide.js', () => !!(MG.GameGuide && typeof MG.GameGuide.showRules === 'function')],
      ['quest.js', () => !!(MG.Quest && typeof MG.Quest.create === 'function')] /* V1776 C: 폰에서 퀘스트 파일 못 받아 시작 준비가 끊긴 사고 */
    ];
    for (const [file, ready] of modules) {
      if (ready()) continue;
      let failure;
      for (let attempt = 0; attempt < 2 && !ready(); attempt++) {
        try {
          await new Promise((resolve, reject) => {
            const script = document.createElement('script');
            const original = Array.from(document.scripts).find(node => node.src && new URL(node.src, location.href).pathname.endsWith('/' + file));
            const url = new URL(original ? original.src : 'js/' + file, location.href);
            url.searchParams.set('_module_retry', Date.now() + '-' + attempt);
            let timer;
            const finish = error => {
              clearTimeout(timer); script.onload = script.onerror = null; script.remove();
              if (error) reject(error); else resolve();
            };
            script.onload = () => finish(ready() ? null : new Error(file + ': module did not initialize'));
            script.onerror = () => finish(new Error(file + ': download failed'));
            timer = setTimeout(() => finish(new Error(file + ': download timed out')), 12000);
            script.src = url.href; document.head.appendChild(script);
          });
        } catch (error) { failure = error; }
      }
      if (!ready()) throw failure || new Error(file + ': module unavailable');
    }
  }
  // WORKSHOP_STARTUP_RECOVERY_END

  // ---------- 초기화 ----------
  document.addEventListener('DOMContentLoaded', function initializeGame() {
    // Missing optional files must recover before their factories can interrupt startup.
    if (!workshopStartupReady()) {
      const ko = I18N.lang === 'ko';
      const notice = document.createElement('div');
      notice.id = 'startup-module-recovery'; notice.setAttribute('role', 'status');
      notice.style.cssText = 'position:fixed;inset:0;z-index:10002;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;padding:24px;box-sizing:border-box;background:#07182ee8;color:#fff;text-align:center;font:18px/1.5 sans-serif';
      const message = document.createElement('div');
      message.textContent = ko ? '게임 준비를 다시 시도하고 있습니다…' : 'Retrying game preparation…';
      notice.appendChild(message); document.body.appendChild(notice);
      recoverWorkshopStartup().then(() => { notice.remove(); setTimeout(initializeGame, 0); }, error => {
        if (window.__saveDiag) window.__saveDiag('ERR STARTUP_MODULE ' + error.message);
        message.textContent = ko ? '게임 준비를 마치지 못했습니다. 연결을 확인하고 다시 시도해 주세요.' : 'Could not prepare the game. Check your connection and try again.';
        const retry = document.createElement('button'); retry.type = 'button';
        retry.textContent = ko ? '다시 시도' : 'Retry';
        retry.style.cssText = 'display:flex;align-items:center;justify-content:center;min-width:140px;padding:12px 24px;border:0;border-radius:14px;font:inherit';
        retry.addEventListener('click', () => { notice.remove(); initializeGame(); }, { once: true });
        notice.appendChild(retry);
      });
      return;
    }
    // 피버타임 전용 게임보드 직접 터치 — 평소엔 아무 리스너 없음(입력은 다이얼패드로만),
    // state.feverEventActive 일 때만 동작. handleCell()을 그대로 호출해 기존 타격 파이프라인
    // (콤보/점수/버스트/지진 전부 포함)을 그대로 재사용한다. #mole-board 는 세션 내내
    // 재생성되지 않는 정적 요소라 리스너를 여기서 한 번만 붙이면 된다.
    const moleBoardEl = document.getElementById('mole-board');
    if (moleBoardEl) {
      moleBoardEl.addEventListener('pointerdown', (ev) => {
        if (!state || !state.feverEventActive) return;
        const resultOverlay = document.getElementById('fever-result-overlay');
        if (resultOverlay && !resultOverlay.hidden) return; // 결과창 떠 있는 동안은 보드 터치 무시
        const rect = moleBoardEl.getBoundingClientRect();
        const fx = (ev.clientX - rect.left) / rect.width;
        const fy = (ev.clientY - rect.top) / rect.height;
        if (fx < 0 || fx > 1 || fy < 0 || fy > 1) return;
        const regionId = regionIdFromBoardPoint(fx, fy);
        if (regionId != null) handleCell(regionId);
      });
    }
    const feverResultBtn = document.getElementById('fever-result-btn');
    if (feverResultBtn) feverResultBtn.addEventListener('click', () => { endFeverEvent(); });
    bgmEls = [document.getElementById('bgm-a'), document.getElementById('bgm-b')];
    bgmEls.forEach((el) => {
      el.volume = bgmVolume(currentBgm);
      // 홈 음악은 곡이 끝나기 전에 다음 곡으로 크로스페이드한다.
      // 같은 곡을 반복하는 본게임 음악과 비활성 쪽 이벤트는 bgmNearEndTick에서 건너뛴다.
      el.addEventListener('timeupdate', () => bgmNearEndTick(el));
      el.addEventListener('canplay', applyBgm);
    });
    window.FGH.Settings.onChange((name) => {
      if (name === 'music') applyBgm();
    });
    window.FGH.retryBgm = applyBgm;
    window.FGH.setRhythmEntryBgm = setRhythmEntryBgm; // rhythm menu entry audio control
    // 스플래시/인트로가 실제로 사라지는 시점에 index.html 이 호출 — 그 전까진 홈 BGM 재생을
    // 미룬다(사용자 지정, deferBgm). 이미 시작돼 있으면 아무 일도 안 함(currentBgm 그대로).
    // V2265 C 사용자: 첫 화면(GET NOW)부터 음악 — 이미 나오는 중이면 처음으로 되감지 않고 그대로 이어짐
    const homeBgmOn = () => bgmWantPlay && /\/bgm-home-\d/.test(currentBgm);
    window.FGH.startHomeBgm = () => { if (homeBgmOn()) applyBgm(); else playScreenBgm('home'); };
    // 홈 진입 연출(검은화면→점 확장, 사용자 지정) 동안 브금도 같이 서서히 커지게 — 0에서
    // 시작해 ms 에 걸쳐 BGM_VOL 까지 선형 램프. applyBgm/crossfadeBgm 의 볼륨 로직과는 별개로
    // 여기서만 짧게 override 했다가, 램프가 끝나면 그 뒤로는 평소 로직(applyBgm)이 관리.
    window.FGH.fadeInHomeBgm = (ms) => {
      if (homeBgmOn()) { applyBgm(); return; }
      playScreenBgm('home');
      const el = bgmActiveEl();
      if (!el) return;
      const dur = ms || 5000;
      const t0 = performance.now();
      el.volume = 0;
      (function step() {
        const el2 = bgmActiveEl(); // 크로스페이드로 활성 엘리먼트가 바뀌었을 수 있음
        if (!el2) return;
        const k = Math.min(1, (performance.now() - t0) / dur);
        el2.volume = HOME_BGM_VOL * k;
        if (k < 1) requestAnimationFrame(step);
      })();
    };
    // 자동재생 정책에 막혔을 때 대비 — 모든 입력·버퍼완료·복귀 신호에서 applyBgm() 재시도.
    // 설치형 PWA 는 로딩 직후 재생이 허용되기도 해서 그 경우 첫 신호에 바로 시작된다.
    ['pointerdown', 'touchstart', 'click', 'keydown'].forEach((ev) =>
      window.addEventListener(ev, () => { applyBgm(); }, { capture: true, passive: true }));
    window.addEventListener('pageshow', applyBgm);
    setTimeout(applyBgm, 400);
    // 앱이 "오래" 가려지면(유튜브 채널 이동·다른 앱 전환·화면 잠금) BGM 정지, 돌아오면 재개.
    // 500ms 디바운스 — PWA 실행 순간 잠깐 hidden 이 깜빡여서 로딩 때 "띡" 하고 끊기던 문제(사용자 보고).
    let bgmHideTimer = null;
    document.addEventListener('visibilitychange', () => {
      if (state && !state.ended) lastTime = performance.now();
      clearTimeout(bgmHideTimer);
      // V1395 C 사용자: 피버타임 중 폰 꺼도 소리 계속 — 피버 브금(bgm-fever)은 applyBgm 밖이라 따로 멈췄다가 돌아오면 이어서.
      const feverBgm = document.getElementById('bgm-fever');
      if (document.hidden) bgmHideTimer = setTimeout(() => { if (document.hidden) { const el = bgmActiveEl(); if (el) el.pause(); if (feverBgm && !feverBgm.paused) { feverBgm.pause(); feverBgm.dataset.hiddenPaused = '1'; } applyBgm(); } }, 500);
      else {
        if (feverBgm && feverBgm.dataset.hiddenPaused) { delete feverBgm.dataset.hiddenPaused; if (feverBgmOverride && window.FGH.Settings.get('music')) feverBgm.play().catch(() => {}); }
        applyBgm();
      }
    });
    // 언어 전환 시 JS 로 채운 동적 문구도 다시 그린다 (applyStatic 이 못 건드리는 것들).
    I18N.onChange(() => {
      const mm = document.getElementById('more-menu');
      if (moreMenu && mm && !mm.hidden) moreMenu.refresh();
    });

    // 다이얼러 버튼은 시작 화면에도 계속 보인다 (폰 컨셉) — 홈 화면은 항상 기존 16버튼
    // 다이얼러로 불변(사용자 지정). 챕터1~3 라운드 진행 중에만 startRound() 가
    // ensureLaneControlsForChapter(true) 로 9홀 숫자패드로 바꿨다가, 홈으로 돌아오면
    // showStartScreenNow() 가 다시 false 로 되돌린다.
    ensureLaneControlsForChapter(false, true); // false = 홈 기본값(16버튼), true = 최초 생성이라 무조건 실행

    migrateBest();
    wireMoreMenu();
    wireLightPopup();

    // ⚠️ 핵심 리스너 배선을 showStartScreen() 보다 먼저 — showStartScreen 안에서 예외가 나도
    // (예: 스테일 캐시로 모듈 하나 누락) ⊞ 홈버튼·일시정지 등이 죽지 않도록.
    document.getElementById('btn-score-profile').addEventListener('click', editProfileAvatar);
    // 플레이 중 홈 아이콘 — 라운드를 나가고 홈으로 복귀.
    document.getElementById('btn-back-to-hub').addEventListener('click', () => {
      if (navLocked) return; // 인트로/카운트다운/라운드 전환 중엔 안 먹힘 (회색 음영)
      // 피버타임 중 홈으로 나가면 보드/버튼보드가 교차된 채로 남아 위=전광판/아래=홈화면처럼
      // 화면이 깨졌다(사용자 보고) — 피버타임(진입~퇴장 연출 전부 끝날 때까지) 동안은 비활성화.
      if (state && state.feverEventActive) return;
      // 결과 화면에서도 홈 아이콘은 곧장 홈으로 돌아간다.
      const result = document.getElementById('gameover-overlay');
      if (!result.hidden) {
        window.FGH.revealWithWipe(result, () => showStartScreenNow({ keepResultDuringWipe: true }), hideMoleResult);
        return;
      }
      if (document.getElementById('game-screen').classList.contains('is-start')) return;
      if (state && !state.ended && !state.introActive) openMolePause(); // 사용자: 바로 나가지 않고 일시정지 창
      else leaveToPlaza();
    });
    function leaveToPlaza() {
      const screen = document.getElementById('game-screen');
      const plaza = document.getElementById('home3d');
      if (!home3d || !plaza || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        showStartScreen();
        return;
      }
      if (plaza._returnWipe) return;
      screen.classList.add('plaza-return-live');
      window.FGH.revealWithWipe(plaza, () => {
        cancelAnimationFrame(rafId);
        rafId = 0;
        setNavLock(true);
        home3d.homeShown();
      }, () => {
        showStartScreenNow();
        screen.classList.remove('plaza-return-live');
      }, true);
    }
    // 사용자: 홈 버튼 = 일시정지 창(팡팡캐논·네온 스네이크와 같은 모양). 계속하면 시간·콤보·스킬 남은 시간이 멈춘 그대로 이어짐
    function openMolePause() {
      if (state.paused || document.getElementById('mole-pause')) return;
      const st = state, since = performance.now(), ko = I18N.lang === 'ko';
      st.paused = true;
      setHammerTargetRims(new Set());
      bgmWantPlay = false; applyBgm();
      const overlay = document.createElement('div');
      overlay.id = 'mole-pause';
      overlay.className = 'ppc-overlay';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-label', ko ? '일시정지' : 'Paused'); // 사용자: 창에 일시정지 글자는 뺌
      const dialog = document.createElement('div');
      dialog.className = 'ppc-dialog';
      overlay.appendChild(dialog);
      const resume = () => {
        overlay.remove();
        if (state !== st || st.ended) return;
        const away = performance.now() - since;
        for (const key of ['aiUntil', 'aiNextAt', 'alipunchInvincibleUntil', 'quakeFxUntil', 'hitstopUntil']) if (st[key]) st[key] += away;
        lastTime = performance.now();
        st.paused = false;
        bgmWantPlay = true; applyBgm();
      };
      MG.PangCannon.paintDialog(dialog, '', '', [
        [ko ? '▶ 계속하기' : '▶ Continue', resume],
        [ko ? '광장 복귀' : 'Back to plaza', () => { overlay.remove(); leaveToPlaza(); }, false, 'ppc-action is-plaza']
      ], null, action => action());
      document.getElementById('game-screen').appendChild(overlay);
      dialog.querySelector('button').focus({ preventScroll: true });
    }
    // 앱 전체 버튼 탭음(버튼소리2 고정) — 게임 키패드(#lane-button-bar, 다이얼패드일 땐 버튼소리1을
    // 자체 처리, 플레이 중엔 무음)만 제외하고 전부. 더보기/설정/상점/일일/인벤토리 등을 화면마다
    // 일일이 지정하지 않아도 새 버튼이 생기면 자동으로 소리가 붙는다.
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn || btn.closest('#lane-button-bar')) return;
      if (btn.matches('.rb-hit, .rp-btn')) return; // V1364 C 사용자: 네온 게임 아래 9버튼은 물방울 버튼음 없이 — 맞히면 클랩만
      MG.HitFx.uiTap(1);
    });
    // 첫 화면 = 두더지 오빠 대화. (예외가 나도 위 배선은 이미 끝났음. 최초 진입은 플래시 없음.)
    // deferBgm: 스플래시/인트로가 화면을 덮고 있는 동안엔 홈 BGM 재생을 미룬다(사용자 지정).
    try { showStartScreen({ skipFlash: true, deferBgm: true }); } catch (e) { console.error('showStartScreen failed', e); }
    window.FGH.startHomeBgm(); // V2265 C 사용자: 로딩 화면부터 음악(소리를 막는 브라우저에서는 처음 누르는 순간 시작)

    // 디버그 훅 — 지렁이 게임과 동일 컨벤션, 영구 보존.
    window.__debugStartGame = (diff, chapter) => {
      currentDiff = DIFFS.indexOf(diff) > -1 ? diff : 'easy';
      localStorage.setItem('mole.difficulty', currentDiff);
      if (chapter >= 1 && chapter <= MG.Progress.MAX_CHAPTER) setChapter(chapter);
      applyDiffClass(currentDiff);
      window.__debugStartRound();
    };
    window.__debugSetChapter = (n) => { setChapter(n); };
    window.__debugBonus = (n) => enterMoleGame(() => startOrderRound(1, { bonus: MG.BonusClap.TYPES[n], afterBonus: () => showStartScreenNow({}) })); // 출시 전 확인용: 2=369, 4=248, 6=무궁화
    window.__debugStartOrder = (n) => { beginOrderGame(n || 1); }; // V1722 C: '순서대로 잡아라' 바로 시작
    window.__debugOrder = () => (state && state.order ? { round: state.order.round, phase: state.order.phase(), lives: state.order.lives(), stats: state.order.stats, time: state.timeRemaining, mission: state.order.mission(), pops: state.order.getActivePops().map((p) => ({ regionId: p.regionId, traits: p.traits, dying: p.dying, hitAt: p.hitAt })) } : null);
    window.__debugUnlockAll = () => { localStorage.setItem('mole.unlockAll', '1'); };
    window.__debugProgress = () => ({
      chapter: currentChapter(), light: currentLight(),
      targetPercent: MG.Progress.clearPercent(currentLight()),
      targetCounts: (state?.feverSaved?.scheduler || state?.scheduler)?.targetCounts?.() ?? null,
      rec: MG.Progress.get(currentChapter(), currentLight())
    });
    window.__debugStartRound = () => {
      if (state) startRound({ fresh: true });
      else if (!gameStarting) enterMoleGame(() => startRound({ fresh: true }));
    };
    window.__debugGetConfig = () => (state ? state.config : null);
    window.__debugGetActivePops = () => (state ? state.scheduler.getActivePops().map((p) => ({
      regionId: p.regionId, type: p.type, dying: p.dying, sinkIn: p.sinkIn, bombKind: p.bombKind,
      hitsTaken: p.hitsTaken, hitsRequired: p.hitsRequired, safeAlways: p.safeAlways
    })) : null);
    window.__debugSetTimeRemaining = (t) => { if (state) state.timeRemaining = t; };
    window.__debugForceDifficultyUpdate = () => { updateLiveDifficulty(); return state ? state.config : null; };
    window.__debugEndRound = function () {
      if (state && !state.ended) { state.timeRemaining = 0; roundComplete(); }
    };
    window.__debugForceGameOver = function () {
      if (!state || !run) return;
      setRunLives(0);
      finish('lives');
    };
    // 폰에서 콘솔 없이 테스트용 코인 충전 — 주소창에 ?addcoins=100000 붙여서 한 번 열면
    // 그만큼 코인을 더해주고 즉시 소진(사용자 지정: "코인이 없어서... 테스트를 못하네").
    try {
      var addCoinsParam = new URLSearchParams(location.search).get('addcoins');
      if (addCoinsParam) {
        var n = parseInt(addCoinsParam, 10);
        if (n > 0) MG.Economy.addCoins(n);
      }
    } catch (e) { /* URLSearchParams 미지원 구형 브라우저는 조용히 무시 */ }
    window.__debugSetWeapon = (w) => {
      localStorage.setItem('mole.weapon', w === 'cannon' ? 'cannon' : (w === 'goldhammer' ? 'goldhammer' : (w === 'alipunch' ? 'alipunch' : 'hammer')));
    };
    // 제작소가 아직 없어 사진관 캐릭터를 완성할 방법이 없음 — 테스트 전용(예: 'round_blue_bears').
    window.__debugPhotoComplete = (id) => MG.PhotoStudio.markCompleted(id);
    window.__debugAiOn = (inv) => { if (!state) return; state.aiUntil = performance.now() + AI_SKILL_MS; state.aiNextAt = 0; if (inv) state.alipunchInvincibleUntil = performance.now() + 5000; };
    window.__debugCombo = () => (run ? [run.combo.combo, run.combo.maxCombo, run.combo.kills] : null);
    window.__debugForceQuake = () => { forceQuakeNext = true; }; // 다음 두더지 타격에서 지진 강제 발동
    window.__debugQuakeAt = (regionId) => { if (state) quakeRipple(regionId | 0, 0); }; // 그 구멍에서 지진 파동 즉시
    // 디버그 전용: 지정 구멍에 즉시 두더지(1타, poseIndex 지정 가능 — 0=전신) 강제 스폰 (타격점 확인용).
    window.__debugForceMole = (regionId, poseIndex) => {
      if (state && state.scheduler) state.scheduler.debugForceMole(regionId | 0, poseIndex);
    };
    window.__debugForceBombMole = (regionId, kind) => {
      if (state && state.scheduler) state.scheduler.debugForceBombMole(regionId | 0, kind);
    };
    window.__debugForceAnimal = (regionId, poseIndex) => {
      if (state && state.scheduler) state.scheduler.debugForceAnimal(regionId | 0, poseIndex);
    };
    window.__debugSpawnPoint = (regionId) => {
      const s = state && state.spawnPoints.find((p) => p.regionId === (regionId | 0));
      return s ? { x: s.x, y: s.y } : null;
    };
    window.__debugFireWeapon = (xf, yf) => {
      if (state && state.laneHammer) state.laneHammer.strike(xf == null ? 0.5 : xf, yf == null ? 0.35 : yf, () => {});
    };
    window.__debugHitCell = function (regionId) {
      if (state) handleCell(regionId);
    };
    // 콤보 강제 주입 — 100단위 목숨 보너스 테스트용.
    window.__debugPumpCombo = function (n) {
      if (!run) return null;
      for (let i = 0; i < n; i++) { run.combo.onMoleHit(); checkComboLifeBonus(); }
      updateHUD();
      return { combo: run.combo.combo, lives: run.lives };
    };
    window.__debugIntroActive = function () {
      return !!(state && state.introActive);
    };
    // 피버타임(터치캐치 보너스타임) 상태 확인용.
    window.__debugGetFeverState = function () {
      return state ? {
        active: state.feverEventActive, paused: state.pausedByFever,
        timeRemaining: state.timeRemaining, until: state.feverEventUntil
      } : null;
    };
    window.__debugSpinBoardBlank = function (toBlank) {
      if (sharedLaneControls) sharedLaneControls.spinBoardBlank(toBlank);
    };
    window.__debugSetFeverScoreboard = function (combo, seconds) {
      if (sharedLaneControls) sharedLaneControls.setFeverScoreboard(combo, seconds);
    };
    window.__debugSwapBoardPositions = function (toSwapped) { swapBoardPositions(toSwapped); };
    window.__debugRegionFromPoint = function (fx, fy) { return regionIdFromBoardPoint(fx, fy); };
    window.__debugSetFeverActive = function (v) { if (state) { state.feverEventActive = !!v; state.pausedByFever = !!v; } };
    window.__debugShowFeverResult = function () { showFeverResult(); };
    window.__debugEndFeverEvent = function () { endFeverEvent(); };
    // 대포 연사 연출 확인용 — 안 맞은 다타 두더지 하나를 연사 대상으로 강제. 인자 없으면 아무 구멍.
    window.__debugForceBurst = function (regionId) {
      if (!state || !state.scheduler.debugForceBurst) return null;
      if (regionId == null) {
        const p = state.scheduler.getActivePops().find((m) => m.type === 'mole' && m.hitsRequired > 1 && m.hitsTaken === 0 && !m.dying);
        regionId = p ? p.regionId : null;
      }
      if (regionId == null) return null;
      return state.scheduler.debugForceBurst(regionId) ? regionId : null;
    };
    // 지금 실제로 때릴 수 있는(살아있고 아직 안 맞은) 두더지의 regionId — 없으면 null.
    // sinkIn(타격 후 침몰 대기) 창에는 두더지가 아직 서 있어 보이지만 이미 처치된 상태라 제외한다.
    window.__debugHittableMoleRegion = function () {
      if (!state || state.ended) return null;
      const p = state.scheduler.getActivePops().find((m) =>
        m.type === 'mole' && !m.good && !m.dying && !m.sinkIn && (m.hitCooldown || 0) <= 0);
      return p ? p.regionId : null;
    };
    // 첫 방문/재방문 대화 테스트용.
    window.__debugOpenMore = (sub) => openMore(sub);
    window.__debugSetHearts = function (n) {
      MG.Economy.setHearts(n);
      if (run) run.lives = MG.Economy.getHearts();
      refreshBoardStats();
    };
    window.__debugSetCoins = function (n) {
      localStorage.setItem('mole.coins', String(n));
      refreshBoardStats();
    };
    window.__debugExitApp = () => exitApp();
    if (MG.Home3D) home3d = MG.Home3D.create({
      homeAction,
      // V1619 C 사용자: 광장 두더지팡 게임기 = 라운드 지도 없이 바로 시작(하트 없으면 기존 안내창). 구멍 = 라운드 선택·진행 표시
      startGame: () => {
        if (navLocked || gameStarting || state) return false;
        if (arcadeOrderRound) { beginOrderGame(arcadeOrderRound); return true; }
        { const bl = currentLight(); if (bossSelected(bl)) { startBossRun(bl); return true; } } // V2162 C 사용자: 8라운드를 깼는데 보스를 못 이겼으면 게임기 시작 = 보스부터
        if (MG.Economy.getHearts() <= 0) { beginGame(true); return true; }
        if (MG.MoleTutorial?.shouldShow(tutorialContext())) beginGame(true);
        else MG.ShapeTransition.run(1, () => beginGame(true), null, null, () => !!moleEntry?.overlay.classList.contains('ppc-overlay')); // 준비가 끝날 때까지 띠 유지
        return true;
      },
      rounds: arcadeRounds,
      setMode: selectArcadeMode,
      selectRound: selectArcadeRound,
      selectBoss: selectArcadeBoss,
      host: document.getElementById('game-screen'),
      hud: () => ({ coins: MG.Economy.formatK(MG.Economy.getCoins()), hearts: MG.Economy.formatK(MG.Economy.getHearts()), tickets: MG.Economy.formatK(MG.Economy.getTickets()) })
    });
  });

  // 더보기 메뉴 + 하위 화면 모듈 인스턴스 생성·배선.
  function wireMoreMenu() {
    document.getElementById('help-screen').addEventListener('click', (e) => { // 게임설명서(글은 info-pages.js): 다음 게임 시작 때 튜토리얼 다시
      const b = e.target.closest('#open-tutorial'); if (!b) return;
      MG.MoleTutorial.resetAll(); MG.GameCoach.resetAll(); b.textContent = I18N.lang === 'ko' ? '게임을 시작하면 나와요!' : 'It will play when you start a game!';
    });
    screenNav = MG.ScreenNav.create({
      screens: ['face-maker', 'shop-screen', 'mailbox-screen', 'daily-screen', 'workshop-screen', 'score-screen', 'settings-screen', 'inventory-screen', 'help-screen', 'privacy-screen', 'quest-screen', 'friends-screen', 'light-popup', 'contact-screen']
    });
    // 메일함(사용자 지정: "구매→메일함 도착→수령" 흐름 예정) — 지금은 아이콘+빈 화면 스캐폴드만,
    // 실제 수령 로직 없음. 상점 안에서 열리므로(더보기 경유 X) 뒤로가기는 screenNav.back()만.
    // v1013: 문의하기 화면(js/contact.js) — 뒤로 = 설정
    window.__contact = MG.Contact.create({ root: document.getElementById('contact-screen'), onBack: () => screenNav.back() });
    // v1007: 메일함 화면(js/mailbox.js)
    window.__mailbox = MG.Mailbox.createScreen({ root: document.getElementById('mailbox-screen'), onBack: () => screenNav.depth() > 1 ? screenNav.back() : closeMore(), onClaim: () => refreshBoardStats() });

    faceMaker = MG.FaceMaker.create({
      root: document.getElementById('face-maker'),
      onDone: function () {},
      onCancel: () => screenNav.back()
    });
    shop = MG.Shop.create({
      root: document.getElementById('shop-screen'),
      onClose: () => closeMore(),
      onChange: () => { if (moreMenu) moreMenu.refresh(); },
      // 무기 탭 구매 잠금 — 게임 진행 중(라운드1~클리어)에만 비활성화.
      gameInProgress: () => !!(state && !state.ended)
    });
    workshop = MG.Workshop.create({
      root: document.getElementById('workshop-screen'),
      onClose: () => {
        if (screenNav.current() !== 'workshop-screen' || screenNav.depth() < 2) return closeMore();
        const outgoing = document.getElementById('workshop-screen');
        window.FGH.revealWithWipe(outgoing, () => {
          screenNav.back(outgoing);
          if (screenNav.current() === 'inventory-screen') inventoryScreen.refresh();
        }, () => { outgoing.hidden = true; });
      },
      onChange: () => { refreshBoardStats(); syncEnhancementVisuals(MG.roundWeapon || MG.ItemInventory.equippedWeapon()); if (moreMenu) moreMenu.refresh(); }
    });
    if (window.__clearRecoveredWorkshopError) window.__clearRecoveredWorkshopError();
    // v894: 퀘스트·업적 화면
    const questScreen = MG.Quest.create({
      root: document.getElementById('quest-screen'),
      onClose: () => closeMore(),
      onPlay: (go) => { closeMore(); if (go) setTimeout(() => homeAction(go), 1200); }, // 바로가기 = 홈(시작 버튼으로 바로 플레이), 팡팡캐논·네온 스네이크 = 광장이 나온 뒤 그 게임
      onChange: () => { refreshBoardStats(); if (moreMenu) moreMenu.refresh(); }
    });
    window.__questScreen = questScreen;
    const makeDaily = () => MG.Daily.create({
      root: document.getElementById('daily-screen'),
      onClose: () => closeMore(),
      onChange: () => { if (moreMenu) moreMenu.refresh(); }
    });
    if (MG.Daily) daily = makeDaily();
    else {
      // V1617 C 폰 진단(사용자 승인): 시작 때 daily.js 가 없으면(폰에서만 'reading create' 오류) 받은 상태를 오류 칸에 남기고
      // 한 번 더 불러와 만든다. 실패해도 나머지 시작 준비(라운드 지도 등)는 계속한다.
      const say = (t) => { if (window.__saveDiag) window.__saveDiag(t); };
      const ent = performance.getEntriesByType('resource').find((x) => x.name.indexOf('/daily.js') >= 0);
      say('ERR DAILY 없음 ' + (ent ? 'st=' + (ent.responseStatus || '?') + ' ' + Math.round(ent.duration) + 'ms ' + ent.transferSize + '/' + ent.decodedBodySize + 'B' : 'no-entry') + ' sw=' + (navigator.serviceWorker && navigator.serviceWorker.controller ? 1 : 0));
      const sc = document.createElement('script'); sc.src = 'js/daily.js?v=2190-G&retry=' + Date.now();
      sc.onload = () => { if (MG.Daily) { daily = makeDaily(); say('DAILY 다시 불러와 성공'); } else say('ERR DAILY 다시 불러와도 없음'); };
      sc.onerror = () => say('ERR DAILY 다시 불러오기 실패');
      document.head.appendChild(sc);
    }
    scoreScreen = MG.ScoreScreen.create({
      root: document.getElementById('score-screen'),
      onClose: () => closeMore()
    });
    settingsScreen = MG.SettingsScreen.create({
      root: document.getElementById('settings-screen'),
      onClose: () => closeMore(),
      onPrivacy: () => screenNav.show('privacy-screen'),
      onHelp: () => { MG.InfoPages.render(); screenNav.show('help-screen'); }, // 강화한 효과 값이 지금 값으로 보이게
      onContact: () => { window.__contact.show(); } // Settings stays visible behind its contact popup.
    });
    inventoryScreen = MG.InventoryScreen.create({
      root: document.getElementById('inventory-screen'),
      // 다이얼패드에서 바로 들어오는 진입점(사용자 지정) — 나갈 땐 더보기가 아니라 홈/게임으로.
      onClose: () => closeMore(),
      onUpgrade: (kind, id) => {
        if (screenNav.current() !== 'inventory-screen' || (state && !state.ended) || !MG.Workshop.canEnhance(kind, id)) return;
        workshop.show(kind, id);
        const workshopRoot = document.getElementById('workshop-screen');
        workshopRoot.classList.remove('asset-preparing', 'asset-failed', 'asset-pop', 'glitch-in', 'diagonal-wipe-in', 'is-in', 'is-out', 'is-rollup');
        screenNav.show('workshop-screen');
      },
      // 게임 진행 중(라운드1~클리어)엔 무기 변경 잠금. 홈·게임오버 후엔 허용.
      gameInProgress: () => !!(state && !state.ended)
    });
    // help/privacy = settings 안에서 push 된 하위 화면(뒤로만, 홈으로 안 나감).
    ['help', 'privacy'].forEach((k) => {
      const b = document.querySelector('[data-back="' + k + '"]');
      if (b) b.addEventListener('click', () => screenNav.back());
    });
    // quest/friends/lightMode = 다이얼패드에서 바로 들어오는 진입점(사용자 지정) — 나갈 땐 홈/게임으로.
    ['quest', 'friends', 'lightMode'].forEach((k) => {
      const b = document.querySelector('[data-back="' + k + '"]');
      if (b) b.addEventListener('click', () => closeMore());
    });
  }

  // 얼굴 크롭 저장 완료 → 바로 꾸미기 화면으로.
})();

