(function (root) {
  'use strict';

  // 타격 연출 스포너 (기획서 §5 v1.4). 전부 fire-and-forget.
  // 좌표는 #mole-board 기준 분수(0~1). hammer-fx.js 를 대체한다.

  let audioCtx = null;

  // ---- 타격음 튜닝 (미리보기에서 이 값만 만져도 됨) ----
  const HIT_GAIN = 0.55;          // 두더지 처치 타격음 전체 볼륨
  const HIT_PITCH_JITTER = 0.08;  // 매 타격 ±8% 재생속도(피치) 흔들기 (반복돼도 복붙처럼 안 들리게)
  const HIT_GAIN_JITTER = 0.15;   // 매 타격 ±15% 볼륨 흔들기
  const TAP_GAIN = 0.32;          // 다타 중간타(빼꼼/모자, 안 죽음) 볼륨
  const TAP_RATE = 1.35;          // 다타 중간타는 재생속도를 올려 더 가볍고 높게

  // 두더지 처치 타격음 파일 (사용자 제공, 바탕화면 "뿅망치-음향-단일" 2종 — 2026-09-17 재교체,
  // 01은 사용자 지정으로 볼륨 부스트). 타격마다 랜덤 1개 + 지터.
  const HIT_URLS = ['audio/hammer-sfx-02.mp3'];
  let hitBuffers = null;   // AudioBuffer[] (디코드 완료 후)
  let hitLoading = false;

  // 두더지 피격 시 귀여운 비명.
  // 사용자: Pixabay '아우~'(a)·'읍!'(b) 2개를 높게(1.5배) 해서 번갈아 재생(CREDITS.txt).
  const MOLE_HURT_URLS = ['audio/mole-ouch-a.mp3', 'audio/mole-ouch-b.mp3'];
  let moleHurtTurn = 0;
  let moleHurtBuffers = null;
  let moleHurtLoading = false;
  function loadMoleHurtBuffers(ctx) {
    if (moleHurtBuffers || moleHurtLoading || typeof fetch !== 'function') return;
    moleHurtLoading = true;
    Promise.all(MOLE_HURT_URLS.map((u) =>
      fetch(u).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b))
    )).then((bufs) => { moleHurtBuffers = bufs; })
      .catch(() => { moleHurtLoading = false; });
  }
  // V2351 C 피버 대왕 비명(사용자가 견본 5번 "아저씨 윽" 선택): hurt 4개 번갈아, crown = 왕관 벗겨짐, fall = 쓰러짐
  const KING_URLS = { hurt: [1, 2, 3, 4].map((i) => 'audio/king-hurt-' + i + '-v2351.mp3'), crown: ['audio/king-crown-v2351.mp3'], fall: ['audio/king-fall-v2351.mp3'] };
  let kingBuffers = null, kingTurn = 0;
  function loadKingVoice() { // 피버가 열릴 때 한 번
    const ctx = getCtx(); if (!ctx || kingBuffers) return; kingBuffers = {};
    Object.keys(KING_URLS).forEach((k) => Promise.all(KING_URLS[k].map((u) => fetch(u).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)))).then((v) => { kingBuffers[k] = v; }).catch(() => { kingBuffers = null; }));
  }
  function kingVoice(kind) {
    if (sfxOff()) return;
    try {
      const ctx = getCtx(), list = kingBuffers && kingBuffers[kind]; if (!ctx || !list) return;
      whenReady(ctx, () => { const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = list[(kingTurn++) % list.length]; g.gain.value = .9; src.connect(g).connect(effectDestination(ctx)); src.start(); });
    } catch (e) { /* 오디오 불가 환경 무시 */ }
  }

  function moleVoice() {
    if (sfxOff()) return;
    try {
      const ctx = getCtx();
      if (!ctx || !moleHurtBuffers || !moleHurtBuffers.length) return;
      whenReady(ctx, () => {
        const src = ctx.createBufferSource();
        src.buffer = moleHurtBuffers[(moleHurtTurn++) % moleHurtBuffers.length];
        const g = ctx.createGain();
        g.gain.value = 1; // 안 들린다는 사용자 지적 — 최대치로
        src.connect(g).connect(effectDestination(ctx));
        src.start();
      });
    } catch (e) { /* 오디오 불가 환경 무시 */ }
  }

  // 라운드 인트로 음성(사용자 제공, 바탕화면 "라운드.wav" → 무음 구간 기준 10등분해 트림).
  // "Round One" ~ "Round Ten" 순서(Freesound "Round One to Ten Deep Voice" — audio/CREDITS.txt 참고, 무기 무관 항상 재생).
  const ROUND_ANNOUNCE_URLS = [];
  for (let i = 1; i <= 10; i++) ROUND_ANNOUNCE_URLS.push('audio/round-announce-' + i + '.mp3');
  let roundAnnounceBuffers = null;
  let roundAnnounceLoading = false;
  function loadRoundAnnounceBuffers(ctx) {
    if (roundAnnounceBuffers || roundAnnounceLoading || typeof fetch !== 'function') return;
    roundAnnounceLoading = true;
    Promise.all(ROUND_ANNOUNCE_URLS.map((u) =>
      fetch(u).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b))
    )).then((bufs) => { roundAnnounceBuffers = bufs; })
      .catch(() => { roundAnnounceLoading = false; });
  }
  function playRoundAnnounceBuffer(buf) {
    if (sfxOff() || !buf) return;
    try {
      const ctx = getCtx();
      if (!ctx) return;
      whenReady(ctx, () => {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const g = ctx.createGain();
        g.gain.value = 0.9;
        src.connect(g).connect(effectDestination(ctx));
        src.start();
      });
    } catch (e) { /* 오디오 불가 환경 무시 */ }
  }
  // game.js playRoundIntro 가 "라운드 N" 타이핑 시작 순간 호출.
  function roundAnnounce(n) {
    playRoundAnnounceBuffer(roundAnnounceBuffers && roundAnnounceBuffers[n - 1]);
  }

  let countdownVoiceBuffer = null;
  let countdownVoiceLoading = false;
  function loadCountdownVoice(ctx) {
    if (countdownVoiceBuffer || countdownVoiceLoading) return;
    countdownVoiceLoading = true;
    fetch('audio/mole-countdown-go.mp3')
      .then(response => {
        if (!response.ok) throw new Error('Countdown audio unavailable');
        return response.arrayBuffer();
      })
      .then(bytes => ctx.decodeAudioData(bytes))
      .then(buffer => { countdownVoiceBuffer = buffer; })
      .catch(() => {})
      .finally(() => { countdownVoiceLoading = false; });
  }
  function playCountdownVoice(offset = 0) {
    if (sfxOff() || document.hidden || !countdownVoiceBuffer || audioCtx?.state !== 'running') return false;
    try {
      const source = audioCtx.createBufferSource();
      const volume = audioCtx.createGain();
      source.buffer = countdownVoiceBuffer;
      volume.gain.value = 0.28;
      source.connect(volume).connect(effectDestination(audioCtx));
      source.start(0, offset);
      return true;
    } catch (e) {
      return false;
    }
  }
  // 대포 무기 스킨 전용 타격음 = 폭발음 (사용자 제공, Pixabay 로열티 프리). 대포 장착 시
  // 위 HIT_URLS 대신 이 풀에서 랜덤 1개. boom1·5·8은 제외(사용자 지정) — boom8은 폭탄 든
  // 두더지 처치음(BOMB_BLAST_URL)으로 전용, boom1·5는 그냥 제외.
  const CANNON_URLS = ['audio/cannon-boom2.mp3', 'audio/cannon-boom3.mp3',
    'audio/cannon-boom4.mp3', 'audio/cannon-boom6.mp3', 'audio/cannon-boom7.mp3'];
  let cannonBuffers = null;
  let cannonLoading = false;

  function loadHitBuffers(ctx) {
    if (hitBuffers || hitLoading || typeof fetch !== 'function') return;
    hitLoading = true;
    Promise.all(HIT_URLS.map((u) =>
      fetch(u).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b))
    )).then((bufs) => { hitBuffers = bufs; })
      .catch(() => { hitLoading = false; }); // 실패 시 punchSynth 폴백
  }

  // 폭탄 든 두더지 처치 전용 음향(사용자 지정) — cannon-boom8.mp3, 무기 무관 항상 이 소리.
  const BOMB_BLAST_URL = 'audio/cannon-boom8.mp3';
  let bombBlastBuffer = null;
  let bombBlastLoading = false;
  function loadBombBlastBuffer(ctx) {
    if (bombBlastBuffer || bombBlastLoading || typeof fetch !== 'function') return;
    bombBlastLoading = true;
    fetch(BOMB_BLAST_URL).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b))
      .then((buf) => { bombBlastBuffer = buf; })
      .catch(() => { bombBlastLoading = false; });
  }
  function bombBlastSound() {
    if (sfxOff()) return;
    try {
      const ctx = getCtx();
      if (!ctx || !bombBlastBuffer) return;
      whenReady(ctx, () => {
        const src = ctx.createBufferSource();
        src.buffer = bombBlastBuffer;
        const g = ctx.createGain();
        g.gain.value = HIT_GAIN;
        src.connect(g).connect(effectDestination(ctx));
        src.start();
      });
    } catch (e) { /* 오디오 불가 환경 무시 */ }
  }

  // 두더지/동물 등장(구멍에서 올라올 때) 소리(사용자 제공, "귀여운 삑" 합성음). 라운드6(구챕터8,
  // reverseTarget)은 동물이 타겟이라 동물 등장에, 그 외 라운드는 두더지 등장에만 적용(사용자 지정,
  // game.js onEmerge 콜백에서 타입 분기).
  const EMERGE_URL = 'audio/mole-emerge.mp3';
  let emergeBuffer = null;
  let emergeLoading = false;
  function loadEmergeBuffer(ctx) {
    if (emergeBuffer || emergeLoading || typeof fetch !== 'function') return;
    emergeLoading = true;
    fetch(EMERGE_URL).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b))
      .then((buf) => { emergeBuffer = buf; })
      .catch(() => { emergeLoading = false; });
  }
  function emergeSound() {
    if (sfxOff()) return;
    try {
      const ctx = getCtx();
      if (!ctx || !emergeBuffer) return;
      whenReady(ctx, () => {
        const src = ctx.createBufferSource();
        src.buffer = emergeBuffer;
        src.playbackRate.value = 1 + (Math.random() * 2 - 1) * HIT_PITCH_JITTER; // 반복 재생이라 살짝 지터
        const g = ctx.createGain();
        g.gain.value = 0.4;
        src.connect(g).connect(effectDestination(ctx));
        src.start();
      });
    } catch (e) { /* 오디오 불가 환경 무시 */ }
  }

  function loadCannonBuffers(ctx) {
    if (cannonBuffers || cannonLoading || typeof fetch !== 'function') return;
    cannonLoading = true;
    Promise.all(CANNON_URLS.map((u) =>
      fetch(u).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b))
    )).then((bufs) => { cannonBuffers = bufs; })
      .catch(() => { cannonLoading = false; }); // 실패 시 hitBuffers/punchSynth 폴백
  }

  // 골드 묠니르 전용 타격음(사용자 지정, 사용자가 고른 7종 — 회전 등장음은 그대로 유지,
  // 이건 실제 두더지를 때릴 때 나는 소리). 대포와 같은 패턴 — 장착 중이면 이 풀에서 랜덤.
  const GOLDHAMMER_HIT_URLS = [
    'audio/goldhammer-sfx-01.mp3', 'audio/goldhammer-sfx-02.mp3', 'audio/goldhammer-sfx-04.mp3',
    'audio/goldhammer-sfx-06.mp3', 'audio/goldhammer-sfx-10.mp3', 'audio/goldhammer-sfx-12.mp3',
    'audio/goldhammer-sfx-15.mp3'
  ];
  let goldhammerHitBuffers = null;
  let goldhammerHitLoading = false;
  function loadGoldhammerHitBuffers(ctx) {
    if (goldhammerHitBuffers || goldhammerHitLoading || typeof fetch !== 'function') return;
    goldhammerHitLoading = true;
    Promise.all(GOLDHAMMER_HIT_URLS.map((u) =>
      fetch(u).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b))
    )).then((bufs) => { goldhammerHitBuffers = bufs; })
      .catch(() => { goldhammerHitLoading = false; }); // 실패 시 hitBuffers/punchSynth 폴백
  }

  function isCannonEquipped() {
    try { return ((window.MoleGame && window.MoleGame.roundWeapon) || localStorage.getItem('mole.weapon')) === 'cannon'; } catch (e) { return false; }
  }

  // 캐논 인트로 — 옆면 이동 후 제자리에서 포즈(각도)가 바뀔 때의 "철컥" 소리(사용자 제공).
  const CANNON_ROTATE_URL = 'audio/cannon-rotate-click.mp3';
  let cannonRotateBuffer = null;
  let cannonRotateLoading = false;
  function loadCannonRotateBuffer(ctx) {
    if (cannonRotateBuffer || cannonRotateLoading || typeof fetch !== 'function') return;
    cannonRotateLoading = true;
    fetch(CANNON_ROTATE_URL).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b))
      .then((buf) => { cannonRotateBuffer = buf; })
      .catch(() => { cannonRotateLoading = false; });
  }
  // game.js playCannonIntro 가 옆면→포즈 전환 순간마다(각도 바뀔 때) 호출.
  function cannonRotateClick() {
    if (sfxOff()) return;
    try {
      const ctx = getCtx();
      if (!ctx || !cannonRotateBuffer) return;
      whenReady(ctx, () => {
        const src = ctx.createBufferSource();
        src.buffer = cannonRotateBuffer;
        const g = ctx.createGain();
        g.gain.value = 0.7;
        src.connect(g).connect(effectDestination(ctx));
        src.start();
      });
    } catch (e) { /* 오디오 불가 환경 무시 */ }
  }

  // 캐논 인트로 — 옆면 이동(캐논 travelMs 동안) 바퀴 굴러가는 소리(Pixabay, David Dumais —
  // audio/CREDITS.txt 참고). 원본 11.35s 중 앞부분 3s만 트림 + 페이드아웃(이동 시간에 맞춤).
  const CANNON_WHEEL_URL = 'audio/cannon-wheel-roll.mp3';
  let cannonWheelBuffer = null;
  let cannonWheelLoading = false;
  function loadCannonWheelBuffer(ctx) {
    if (cannonWheelBuffer || cannonWheelLoading || typeof fetch !== 'function') return;
    cannonWheelLoading = true;
    fetch(CANNON_WHEEL_URL).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b))
      .then((buf) => { cannonWheelBuffer = buf; })
      .catch(() => { cannonWheelLoading = false; });
  }
  // game.js playCannonIntro 가 이동 시작 순간 호출. 파일 자체가 이동 길이에 맞춰 트림돼있어 별도 정지 불필요.
  function cannonWheelRoll() {
    if (sfxOff()) return;
    try {
      const ctx = getCtx();
      if (!ctx || !cannonWheelBuffer) return;
      whenReady(ctx, () => {
        const src = ctx.createBufferSource();
        src.buffer = cannonWheelBuffer;
        const g = ctx.createGain();
        g.gain.value = 0.45;
        src.connect(g).connect(effectDestination(ctx));
        src.start();
      });
    } catch (e) { /* 오디오 불가 환경 무시 */ }
  }

  // 골드해머 라운드 인트로 "회전 등장" 소리(사용자 제공) — 별표 위 점처럼 작게 시작해 대기
  // 위치까지 회전·확대(느리게→빠르게)하는 것과 맞춰, 소리도 작게 시작해 재생 끝(=착지)에
  // 원본 음량이 되도록(볼륨 램프) + 재생속도도 느리게→빠르게(회전 가속과 맞춤, 피치도 같이 오름).
  function isGoldhammerEquipped() {
    try { return ((window.MoleGame && window.MoleGame.roundWeapon) || localStorage.getItem('mole.weapon')) === 'goldhammer'; } catch (e) { return false; }
  }
  const GOLDHAMMER_SPIN_URL = 'audio/goldhammer-spin.mp3';
  let goldhammerSpinBuffer = null;
  let goldhammerSpinLoading = false;
  function loadGoldhammerSpinBuffer(ctx) {
    if (goldhammerSpinBuffer || goldhammerSpinLoading || typeof fetch !== 'function') return;
    goldhammerSpinLoading = true;
    fetch(GOLDHAMMER_SPIN_URL).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b))
      .then((buf) => { goldhammerSpinBuffer = buf; })
      .catch(() => { goldhammerSpinLoading = false; });
  }
  // game.js playGoldHammerIntro 가 착지 시점에 맞춰(재생 끝=착지) 미리 호출.
  function goldHammerSpin() {
    if (sfxOff()) return;
    try {
      const ctx = getCtx();
      if (!ctx || !goldhammerSpinBuffer) return;
      whenReady(ctx, () => {
        const t = ctx.currentTime;
        const dur = goldhammerSpinBuffer.duration;
        const src = ctx.createBufferSource();
        src.buffer = goldhammerSpinBuffer;
        src.playbackRate.setValueAtTime(0.7, t);
        src.playbackRate.linearRampToValueAtTime(1.3, t + dur); // 회전 가속과 맞춰 재생속도도 느리게→빠르게
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.1, t); // 점처럼 작게 시작
        g.gain.linearRampToValueAtTime(1, t + dur); // 착지 시점에 원본 음량으로(사용자 지적 — 볼륨 추가 상향)
        src.connect(g).connect(effectDestination(ctx));
        src.start();
      });
    } catch (e) { /* 오디오 불가 환경 무시 */ }
  }

  function isAlipunchEquipped() {
    try { return ((window.MoleGame && window.MoleGame.roundWeapon) || localStorage.getItem('mole.weapon')) === 'alipunch'; } catch (e) { return false; }
  }

  // 알리 펀치 전용 타격 충격음 — 뿅망치가 hammer-sfx-*로 교체(v490)되기 전 쓰던 원래 타격음
  // (hit1~4.mp3, 사용자 지정: "최초 뿅망치 타격음에 사용했던거야" — 펀치 느낌이라 알리 펀치로 이전).
  const ALIPUNCH_HIT_URLS = ['audio/hit1.mp3', 'audio/hit2.mp3', 'audio/hit3.mp3', 'audio/hit4.mp3'];
  let alipunchHitBuffers = null;
  let alipunchHitLoading = false;
  function loadAlipunchHitBuffers(ctx) {
    if (alipunchHitBuffers || alipunchHitLoading || typeof fetch !== 'function') return;
    alipunchHitLoading = true;
    Promise.all(ALIPUNCH_HIT_URLS.map((u) =>
      fetch(u).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b))
    )).then((bufs) => { alipunchHitBuffers = bufs; })
      .catch(() => { alipunchHitLoading = false; });
  }
  // 알리 펀치 라운드 인트로 — 좌우 글러브가 만나는 순간 "Fight!" 음향(사용자 제공).
  // 라운드2~10: 만남 제스처 1회. 라운드1: 마지막(GO!) 만남에만(첫 만남엔 안 넣음, 사용자 지정).
  const FIGHT_URL = 'audio/alipunch-fight.mp3';
  let fightBuffer = null;
  let fightLoading = false;
  function loadFightBuffer(ctx) {
    if (fightBuffer || fightLoading || typeof fetch !== 'function') return;
    fightLoading = true;
    fetch(FIGHT_URL).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b))
      .then((buf) => { fightBuffer = buf; })
      .catch(() => { fightLoading = false; });
  }
  function fight() {
    if (sfxOff()) return;
    try {
      const ctx = getCtx();
      if (!ctx || !fightBuffer) return;
      whenReady(ctx, () => {
        const src = ctx.createBufferSource();
        src.buffer = fightBuffer;
        const g = ctx.createGain();
        g.gain.value = 0.85;
        src.connect(g).connect(effectDestination(ctx));
        src.start();
      });
    } catch (e) { /* 오디오 불가 환경 무시 */ }
  }

  // UI 탭음(다이얼패드 숫자/더보기 메뉴 아이콘) — 사용자 제공, 랜덤 1/2 + 지터. 게임 키패드
  // 타격(punch)과는 별개 — 연타 잦은 자리라 여기 안 씀, 가끔 누르는 UI 버튼 전용.
  const UI_TAP_URLS = ['audio/ui-tap1.mp3', 'audio/ui-tap2.mp3'];
  const UI_TAP_GAIN = 0.5;
  let tapBuffers = null;
  let tapLoading = false;

  function loadTapBuffers(ctx) {
    if (tapBuffers || tapLoading || typeof fetch !== 'function') return;
    tapLoading = true;
    Promise.all(UI_TAP_URLS.map((u) =>
      fetch(u).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b))
    )).then((bufs) => { tapBuffers = bufs; })
      .catch(() => { tapLoading = false; });
  }

  // idx 0 = 다이얼패드 전용(ui-tap1), idx 1 = 그 외 UI 버튼(더보기 아이콘/만들기/홈버튼/PLAY, ui-tap2).
  // 랜덤 아님 — 자리마다 항상 같은 소리로 고정(사용자 확정).
  function uiTap(idx) {
    if (sfxOff()) return;
    try {
      const ctx = getCtx();
      if (!ctx || !tapBuffers || !tapBuffers[idx]) return;
      whenReady(ctx, () => {
        const src = ctx.createBufferSource();
        src.buffer = tapBuffers[idx];
        src.playbackRate.value = 1 + (Math.random() * 2 - 1) * HIT_PITCH_JITTER;
        const g = ctx.createGain();
        g.gain.value = UI_TAP_GAIN * (1 + (Math.random() * 2 - 1) * HIT_GAIN_JITTER);
        src.connect(g).connect(effectDestination(ctx));
        src.start();
      });
    } catch (e) { /* 오디오 불가 환경 무시 */ }
  }

  // 챕터 인트로 타이핑 — 글자 하나당 아주 짧은 "톡" (합성, 파일 불필요). sfx 설정 따름.
  function typeTick() {
    if (sfxOff()) return;
    try {
      const ctx = getCtx();
      if (!ctx) return;
      whenReady(ctx, () => {
        const t = ctx.currentTime;
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'square';
        o.frequency.value = 1500 + Math.random() * 500;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.05, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
        o.connect(g).connect(effectDestination(ctx));
        o.start(t);
        o.stop(t + 0.045);
      });
    } catch (e) { /* 오디오 불가 환경 무시 */ }
  }

  // 파일 로드 전/실패 시 폴백용 합성 프리셋 5종.
  // [몸통시작Hz, 몸통끝Hz, 몸통길이s, 노이즈 로우패스Hz, 노이즈길이s, 노이즈비중]
  const PUNCH_PRESETS = [
    [140, 50, 0.090, 900, 0.045, 0.40],  // 묵직한 퍽
    [120, 52, 0.080, 1500, 0.038, 0.52], // 단단한 팍
    [100, 48, 0.070, 2200, 0.030, 0.62], // 짝 (표면음 강조)
    [150, 60, 0.060, 1200, 0.028, 0.45], // 톡 (짧고 타이트)
    [95, 45, 0.110, 1100, 0.050, 0.48]   // 낮게 울리는 붐
  ];

  let noiseBuf = null;
  function whiteNoise(ctx) {
    if (noiseBuf) return noiseBuf;
    const n = Math.floor(ctx.sampleRate * 0.2);
    noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = Math.random() * 2 - 1;
    return noiseBuf;
  }

  // 모바일에서 AudioContext 가 간간이 suspended 상태가 됐다가, resume() 완료 전에
  // start() 부터 걸어버리면 그 한 번은 소리 없이 씹힌다(사용자 리포트 "소리가 안나오는거도
  // 많다", 간헐적) — 재생부는 전부 이 헬퍼를 거쳐, 이미 running 이면 즉시·아니면 resume()
  // 완료 후에 실제로 소리를 낸다.
  let moleAudio = null;
  function beginMoleAudio() {
    moleAudio = { gain: null };
  }

  function endMoleAudio() {
    moleAudio?.gain?.disconnect();
    moleAudio = null;
  }

  // 대포·묠니르 타격음 고르기: 파일마다 크기가 3배 넘게 다르고 앞에 빈 시간이 있음 → 가장 큰 0.1초 크기를 맞추고 첫소리부터 냄
  const hitFit = new WeakMap();
  function fitOf(buffer) {
    let fit = hitFit.get(buffer);
    if (fit) return fit;
    const x = buffer.getChannelData(0), n = Math.round(buffer.sampleRate * .1);
    let peak = 0, loud = 0, first = 0;
    for (let i = 0; i < x.length; i++) peak = Math.max(peak, Math.abs(x[i]));
    while (first < x.length && Math.abs(x[first]) < peak * .08) first++;
    for (let at = 0; at + n <= x.length; at += n >> 1) { let sum = 0; for (let i = at; i < at + n; i++) sum += x[i] * x[i]; loud = Math.max(loud, Math.sqrt(sum / n)); }
    fit = { gain: Math.max(.5, Math.min(2, .6 / (loud || .6))), offset: Math.max(0, first / buffer.sampleRate - .004) };
    hitFit.set(buffer, fit);
    return fit;
  }

  function effectDestination(ctx) {
    if (!moleAudio) return ctx.destination;
    if (!moleAudio.gain) {
      moleAudio.gain = ctx.createGain();
      // 소리가 겹쳐도 찢어지지 않게 한 통로에서 큰 순간만 눌러 줌(.82 = 누름 장치가 저절로 키우는 만큼 되돌림)
      const press = ctx.createDynamicsCompressor(), after = ctx.createGain();
      press.threshold.value = -3; press.knee.value = 0; press.ratio.value = 20; press.attack.value = .001; press.release.value = .1; after.gain.value = .82;
      // 누름 장치가 놓치는 아주 짧은 꼭대기는 .8 부터 둥글게 눌러 1 을 넘지 않게
      const round = ctx.createWaveShaper(), half = ctx.createGain(), curve = new Float32Array(2049);
      for (let i = 0; i < curve.length; i++) { const x = (i / 1024 - 1) * 3, a = Math.abs(x); curve[i] = Math.sign(x) * (a < .8 ? a : .8 + .19 * Math.tanh((a - .8) / .19)); }
      round.curve = curve; half.gain.value = 1 / 3;
      moleAudio.gain.connect(press); press.connect(after); after.connect(half); half.connect(round); round.connect(ctx.destination);
    }
    return moleAudio.gain;
  }

  function whenReady(ctx, fn) {
    if (ctx.state === 'running') { fn(); return; }
    const owner = moleAudio;
    ctx.resume().then(() => {
      if (owner === moleAudio) fn();
    }).catch(() => {});
  }

  function getCtx() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = audioCtx || new Ctx();
    loadHitBuffers(audioCtx); // ctx 생기는 즉시 타격음 파일 프리로드
    loadMoleHurtBuffers(audioCtx); // 두더지 비명도 무기 무관 항상 프리로드
    loadCrowBuffer(audioCtx); // 실패 타격 까마귀 소리
    loadRoundAnnounceBuffers(audioCtx); // 라운드 음성도 무기 무관 항상 프리로드
    loadCountdownVoice(audioCtx);
    loadBombBlastBuffer(audioCtx); // 폭탄 든 두더지 처치음도 무기 무관 항상 프리로드
    loadEmergeBuffer(audioCtx); // 등장(구멍에서 올라올 때) 소리도 무기 무관 항상 프리로드
    if (isCannonEquipped()) { loadCannonBuffers(audioCtx); loadCannonRotateBuffer(audioCtx); loadCannonWheelBuffer(audioCtx); } // 대포 장착 중일 때만 폭발음·회전음·바퀴음 로드(망치 유저는 불필요한 다운로드 안 함)
    if (isAlipunchEquipped()) { loadFightBuffer(audioCtx); loadAlipunchHitBuffers(audioCtx); } // 알리 펀치 장착 중일 때만 fight음·타격 충격음 로드
    if (isGoldhammerEquipped()) { loadGoldhammerSpinBuffer(audioCtx); loadGoldhammerHitBuffers(audioCtx); } // 골드해머 장착 중일 때만 회전 등장음+타격음 로드
    loadTapBuffers(audioCtx); // UI 탭음도 같이 프리로드
    return audioCtx;
  }

  /* V2113 C 사용자: 피버·AI·타겟팅 몰아칠 때 fps 10 이하 — 효과 조각 동시 개수 제한 + 몰아칠 때(0.15초 안 연속 타격) 가볍게.
     중요 연출(과녁·스킬 글자·황금·파워업)은 제한 없음. 넘치면 화면에 안 붙는 빈 조각을 돌려줌(부르는 쪽 style 설정 그대로 안전) */
  const FX_CAP = 24, FX_KEEP = /hit-fx-(target|burstword|golden|powerup|crow)/; /* 까마귀도 제한 없음(몰아칠 때 안 나오면 안 됨) */
  const activeEffects = new Set();
  let burstUntil = 0, lastHitAt = 0;
  function fxAllowed(cls) { return FX_KEEP.test(cls) || activeEffects.size < FX_CAP; }
  function fxTrack(d, life) {
    const done = () => {
      if (!activeEffects.delete(done)) return;
      clearTimeout(timer);
      if (!life) d.removeEventListener('animationend', done);
      d.remove();
    };
    activeEffects.add(done);
    if (!life) d.addEventListener('animationend', done, { once: true });
    const timer = setTimeout(done, life || 1200);
  }
  function clearRoundEffects() {
    activeEffects.forEach(done => done());
    burstUntil = lastHitAt = 0;
  }
  function bursting() { return performance.now() < burstUntil; }
  function noteHit() {
    const now = performance.now();
    if (now - lastHitAt < 150) burstUntil = now + 400;
    lastHitAt = now;
  }
  /* 판 화면 위치 — 효과마다 새로 재면 브라우저가 배치를 다시 계산(때릴 때마다 멈칫) → 0.25초·화면 크기 바뀔 때까지 기억 */
  let rectGen = 0; root.addEventListener('resize', () => { rectGen++; });
  function boardRect(el) {
    const c = el._fxRect, now = performance.now();
    if (c && c.gen === rectGen && now - c.t < 250) return c.r;
    const r = el.getBoundingClientRect(); el._fxRect = { r, t: now, gen: rectGen }; return r;
  }
  function spawnAt(boardEl, cls, xFrac, yFrac, html) {
    const d = document.createElement('div');
    d.className = cls;
    d.style.left = (xFrac * 100) + '%';
    d.style.top = (yFrac * 100) + '%';
    if (!fxAllowed(cls)) return d;
    if (html) d.innerHTML = html;
    boardEl.appendChild(d);
    fxTrack(d, 0);
    return d;
  }

  // V1535 C: 떼고 두 프레임 뒤에 다시 붙여 매번 처음부터 재생(한 프레임 뒤면 브라우저가 뗀 상태를 못 봐 가끔만 흔들렸음).
  // offsetWidth 강제 배치 계산은 쓰지 않는다(V1534 C 성능 개선 유지).
  function shake(boardEl, xFrac, yFrac) { /* V1710 C 사용자: 위치를 주면 그 구멍 칸만 흔듦 */
    const clay = root.MoleGame && root.MoleGame.ClayRoundOne;
    if (clay && clay.shakeBoard && clay.shakeBoard(boardEl, xFrac, yFrac)) return;
    boardEl.classList.remove('mole-board--shake');
    cancelAnimationFrame(boardEl._shakeRaf);
    boardEl._shakeRaf = requestAnimationFrame(() => { boardEl._shakeRaf = requestAnimationFrame(() => boardEl.classList.add('mole-board--shake')); });
  }

  function sfxOff() {
    return window.FGH && window.FGH.Settings && !window.FGH.Settings.sfxEnabled();
  }

  function tone(freq, type) {
    if (sfxOff()) return;
    try {
      const ctx = getCtx();
      if (!ctx) return;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type || 'square';
      o.frequency.value = freq * (0.92 + Math.random() * 0.16);
      g.gain.setValueAtTime(0.14, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
      o.connect(g).connect(effectDestination(ctx));
      o.start();
      o.stop(ctx.currentTime + 0.13);
    } catch (e) { /* 오디오 불가 환경 무시 */ }
  }

  const ROUND_ENTRY_NOTES = {
    notice: [523, 659],
    mission: [440, 554, 659],
    count: [554],
    go: [784, 1047]
  };
  function roundEntryCue(kind) {
    const notes = ROUND_ENTRY_NOTES[kind];
    if (!notes || sfxOff() || document.hidden) return;
    try {
      const ctx = getCtx();
      if (!ctx) return;
      whenReady(ctx, () => {
        if (sfxOff() || document.hidden) return;
        const bus = effectDestination(ctx);
        const start = ctx.currentTime;
        notes.forEach((freq, i) => {
          const at = start + i * .085;
          const oscillator = ctx.createOscillator();
          const gain = ctx.createGain();
          oscillator.type = 'sine';
          oscillator.frequency.value = freq;
          gain.gain.setValueAtTime(.001, at);
          gain.gain.exponentialRampToValueAtTime(.095, at + .012);
          gain.gain.exponentialRampToValueAtTime(.001, at + .18);
          oscillator.connect(gain).connect(bus);
          oscillator.start(at);
          oscillator.stop(at + .19);
        });
      });
    } catch (e) { /* Audio may be unavailable. */ }
  }

  // 주먹으로 내려치는 타격음. 우선 사용자 제공 파일(랜덤 1/4 + 재생속도·볼륨 지터),
  // 파일이 아직 로드 안 됐거나 디코드 실패 시 합성(punchSynth) 폴백.
  // opts.light: 다타 두더지의 안 죽은 타격 — 높고 가볍게 (아직 살아있다는 신호).
  function punch(opts) {
    if (sfxOff()) return;
    const light = !!(opts && opts.light);
    const isCannon = isCannonEquipped(), isGold = isGoldhammerEquipped(), isAli = isAlipunchEquipped();
    try {
      const ctx = getCtx();
      if (!ctx) return;
      const gain = Math.max(0.02, (light ? TAP_GAIN : HIT_GAIN) *
        (1 + (Math.random() * 2 - 1) * HIT_GAIN_JITTER));
      const rate = (light ? TAP_RATE : 1) * (1 + (Math.random() * 2 - 1) * HIT_PITCH_JITTER);

      // 대포는 폭발음 풀, 골드 묠니르는 전용 타격음 풀, 알리 펀치는 전용 타격음 풀(hit1~4.mp3,
      // 뿅망치 타격음 풀 안 씀 — 버그 수정: 예전엔 여기서 hitBuffers 로 떨어져 알리 펀치
      // 타격에도 뿅망치 소리가 났었음). 위 세 무기가 아니면(기본 뿅망치) hitBuffers 사용
      // (2026-09-17: 뿅망치 신규 타격음 2종 적용하며 "소리 안 남" 버그 확인 — 예전엔 여기서
      // 뿅망치를 의도적으로 무음 처리했었는데, 이번 재적용으로 다시 소리 나게 원복).
      const pool = (isCannon && cannonBuffers && cannonBuffers.length) ? cannonBuffers
        : (isGold && goldhammerHitBuffers && goldhammerHitBuffers.length) ? goldhammerHitBuffers
        : (isAli && alipunchHitBuffers && alipunchHitBuffers.length) ? alipunchHitBuffers
        : (!isCannon && !isGold && !isAli && hitBuffers && hitBuffers.length) ? hitBuffers
        : null;
      if (pool && pool.length) {
        whenReady(ctx, () => {
          const src = ctx.createBufferSource();
          src.buffer = pool[(Math.random() * pool.length) | 0];
          src.playbackRate.value = rate;
          const fit = isCannon || isGold ? fitOf(src.buffer) : { gain: 1, offset: 0 };
          const g = ctx.createGain();
          g.gain.value = gain * fit.gain;
          src.connect(g).connect(effectDestination(ctx));
          src.start(0, fit.offset);
        });
        return;
      }
      whenReady(ctx, () => punchSynth(ctx, light));
    } catch (e) { /* 오디오 불가 환경 무시 */ }
  }

  // Fixed-cannon arcade: reuse the approved cannon pool without changing inventory.
  // Warm at the Start gesture; while decoding, stay silent rather than substitute a sound.
  function cannonSound(opts) {
    if (sfxOff() || (typeof document !== 'undefined' && document.hidden)) return;
    try {
      const ctx = getCtx();
      if (!ctx) return;
      loadCannonBuffers(ctx);
      if (opts && opts.warmup) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
      if (!cannonBuffers || !cannonBuffers.length) return;
      const light = !!(opts && opts.light);
      whenReady(ctx, () => {
        if (sfxOff() || (typeof document !== 'undefined' && document.hidden)) return;
        const src = ctx.createBufferSource(), gain = ctx.createGain();
        src.buffer = cannonBuffers[(Math.random() * cannonBuffers.length) | 0];
        src.playbackRate.value = (light ? TAP_RATE : 1) * (1 + (Math.random() * 2 - 1) * HIT_PITCH_JITTER);
        gain.gain.value = Math.max(.02, (light ? TAP_GAIN : HIT_GAIN) * (1 + (Math.random() * 2 - 1) * HIT_GAIN_JITTER));
        src.connect(gain).connect(effectDestination(ctx));
        src.start();
      });
    } catch (e) { /* optional audio */ }
  }

  function punchSynth(ctx, light) {
    try {
      const t = ctx.currentTime;
      const p = PUNCH_PRESETS[(Math.random() * PUNCH_PRESETS.length) | 0];
      const pitch = 1 + (Math.random() * 2 - 1) * HIT_PITCH_JITTER;
      const bodyMul = light ? 1.7 : 1;
      const level = (light ? TAP_GAIN : HIT_GAIN) * (1 + (Math.random() * 2 - 1) * HIT_GAIN_JITTER);

      const master = ctx.createGain();
      master.gain.value = Math.max(0.02, level);
      master.connect(effectDestination(ctx));

      // 몸통 — 사인, 피치가 빠르게 떨어진다 = "퍽"의 무게
      const bodyDur = p[2] * (light ? 0.6 : 1);
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(p[0] * pitch * bodyMul, t);
      o.frequency.exponentialRampToValueAtTime(p[1] * pitch * bodyMul, t + bodyDur);
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.0001, t);
      bg.gain.exponentialRampToValueAtTime(light ? 0.5 : 1, t + 0.004);
      bg.gain.exponentialRampToValueAtTime(0.0001, t + bodyDur);
      o.connect(bg).connect(master);
      o.start(t);
      o.stop(t + bodyDur + 0.02);

      // 임팩트 — 로우패스로 깎은 노이즈 버스트 = 표면 "짝/툭"
      const nDur = p[4];
      const ns = ctx.createBufferSource();
      ns.buffer = whiteNoise(ctx);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = p[3] * (light ? 1.6 : 1);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(p[5] * (light ? 0.8 : 1), t);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + nDur);
      ns.connect(lp).connect(ng).connect(master);
      ns.start(t);
      ns.stop(t + nDur + 0.02);
    } catch (e) { /* 오디오 불가 환경 무시 */ }
  }

  function vibrate(pattern) {
    if (window.FGH && window.FGH.Settings) {
      window.FGH.Settings.vibrate(pattern); // 진동 설정 반영
    } else if (navigator.vibrate) {
      try { navigator.vibrate(pattern); } catch (e) { /* noop */ }
    }
  }

  // 타격 지점에서 노란 별들이 사방으로 튀어나간다 (스타버스트).
  function starBurst(boardEl, xFrac, yFrac) {
    const N = 6;
    for (let i = 0; i < N; i++) {
      const st = spawnAt(boardEl, 'hit-fx-star', xFrac, yFrac, '★');
      const ang = (i / N) * 360 + (Math.random() * 30 - 15);
      const dist = 40 + Math.random() * 26;
      st.style.setProperty('--sx', (Math.cos(ang * Math.PI / 180) * dist).toFixed(1) + 'px');
      st.style.setProperty('--sy', (Math.sin(ang * Math.PI / 180) * dist).toFixed(1) + 'px');
      st.style.setProperty('--sr', Math.round(Math.random() * 360 - 180) + 'deg');
      st.style.setProperty('--ss', (0.7 + Math.random() * 0.6).toFixed(2));
    }
  }

  // 타격 점수: PANG은 대응 버튼, +N은 게임판의 타격 지점에서 표시한다.
  // 점수가 카운팅되는 모든 타격). game.js 가 콤보·라이트·피버 배율이 이미 반영된 실제 증가분을 넘긴다.
  function scorePop(boardEl, xFrac, yFrac, points, regionId) {
    if (!points || points <= 0) return;
    if (Number.isInteger(regionId) && regionId >= 0 && regionId < 16) {
      const button = document.querySelector('#lane-button-bar .lane-button[data-region="' + regionId + '"]');
      if (button) {
        const previous = button.querySelector('.lane-pang');
        if (previous) previous.remove();
        spawnAt(button, 'rp-pang lane-pang', 0.5, 0.5, 'PANG!');
      }
    }
    return spawnAt(boardEl, 'hit-fx-score', xFrac, yFrac, '+' + points);
  }

  // 대포 연사 발동 — 그 두더지 흙더미 부근(중앙 아래)에서 "BURST!" 가 튀어나와 제자리서 사라진다.
  function burstWord(boardEl, xFrac, yFrac) {
    return spawnAt(boardEl, 'hit-fx-burstword', xFrac, yFrac + 0.06, 'BURST!');
  }

  // 알리 펀치 처치 연출 — 별 2개가 두더지 머리 위를 잠깐 회전한다(기획서 §6). 실제 넉백·축소·
  // 페이드는 pop-elements.js(m.punch)가 담당, 이건 그 위에 얹는 별 오버레이만.
  function punchStar(boardEl, xFrac, yFrac) {
    vibrate([0, 15, 35, 12]); // moleHit과 동일한 처치 진동 — 알리 펀치 처치 경로엔 빠져있던 것
    return spawnTop(boardEl, 'hit-fx-punch-star', xFrac, yFrac - 0.09, /* 사용자: 별이 두더지(3D) 뒤로 가려짐 → 맨 앞층(까마귀보다는 뒤) */ '<span>⭐</span><span>⭐</span><span>⭐</span>'); /* 사용자: 별 3개가 머리 위 타원으로 입체 회전 */
  }

  // 알리 펀치 무적 발동 — 두더지 위치가 아니라 보드 중앙에서, 점처럼 작게 시작해
  // 보드를 채우도록 커지다가 흐려지며 사라진다(사용자 지시).
  function powerUpWord(boardEl) {
    // V2127 C 사용자: POWER UP 글자는 두더지·주먹보다 제일 앞 — 화면 맨 위층에 게임판 크기 틀(넘치면 잘림, 예전처럼 판 안에서만 보임)을 두고 그 가운데에 글자
    const box = spawnTop(boardEl, 'hit-fx-powerup-clip', 0, 0, '<div class="hit-fx-powerup" style="left:50%;top:50%">POWER UP</div>', 0);
    const r = boardRect(boardEl);
    box.style.width = r.width + 'px'; box.style.height = r.height + 'px';
    return box;
  }

  // 피버타임 진입 문구(사용자 지정: "도파민 업! 문구 삽입") — POWER UP 과 같은 연출 재사용.
  function dopamineUpWord(boardEl) {
    return spawnAt(boardEl, 'hit-fx-powerup', 0.5, 0.5, '도파민 업!');
  }

  function moleHit(boardEl, xFrac, yFrac, noWord) {
    noteHit();
    shake(boardEl, xFrac, yFrac);
    if (!noWord) spawnAt(boardEl, 'hit-fx-burst', xFrac, yFrac, '<span>' + window.FGH.I18N.t('mole.fx.bam') + '</span>'); // 처치 땐 scorePop 의 PANG! 이 대신
    starBurst(boardEl, xFrac, yFrac);
    for (let i = 0, n = bursting() ? 2 : 5; i < n; i++) { /* V2113 C: 몰아칠 때 먼지 5 → 2 */
      const p = spawnAt(boardEl, 'hit-fx-dust', xFrac, yFrac);
      p.style.setProperty('--dx', (Math.round((Math.random() - 0.5) * 60)) + 'px');
    }
    vibrate([0, 15, 35, 12]); // 짧은 더블 — 뭉툭한 "쿵" 대신 또렷한 "탁"
    punch();
  }

  // 대포 처치 — 두더지가 안 내려가고 그 자리에서 그을려 흔들리다 흩뿌리며 사라진다
  // (두더지 스프라이트 연출은 pop-elements.js, 여기선 명중 순간 번쩍 + 회재/불티 파편).
  // V2351 C 피버 대왕 폭발(사용자 "보스 두더지가 폭발해야지"): 그 순간 화면에 그려진 대왕을 칸칸이 잘라 진짜 색의 네모 조각으로 만들고, 그 조각이 터져 나감
  // shot = ClayRoundOne.captureKing() → { canvas, x, y, w, h } (x·y·w·h = 화면 좌표)
  function kingShatter(host, shot) {
    if (!shot) return;
    const H = host.getBoundingClientRect(), W = host.clientWidth, T = host.clientHeight, k = Math.min(2, window.devicePixelRatio || 1);
    // V2352 C 사용자(모자이크가 뿌옇다): 조각 앞면 = 한 가지 색이 아니라 선명한 보스 그림의 그 자리 조각. 평균색은 조각 옆면에만
    const cell = shot.w / 24, nx = 24, sp = shot.canvas.width / shot.w * cell, ny = Math.ceil(shot.h / cell), tiny = document.createElement('canvas'); tiny.width = nx; tiny.height = ny;
    const tg = tiny.getContext('2d', { willReadFrequently: true }); tg.imageSmoothingQuality = 'high'; tg.drawImage(shot.canvas, 0, 0, nx, ny);
    const px = tg.getImageData(0, 0, nx, ny).data, bits = [], ox = shot.x - H.left, oy = shot.y - H.top;
    let sx = 0, sy = 0;
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const i = (y * nx + x) * 4; if (px[i + 3] < 24) continue;
      const q = (m) => 'rgb(' + [0, 1, 2].map((c) => Math.min(255, Math.round(px[i + c] * m + (m > 1 ? 14 : 0)))).join(',') + ')';
      bits.push({ x: ox + (x + .5) * cell, y: oy + (y + .5) * cell, sx: x * sp, sy: y * sp, solid: px[i + 3] > 215, c: [q(1), q(1.18), q(.66)] }); sx += x + .5; sy += y + .5;
    }
    if (!bits.length) return;
    const cx = ox + sx / bits.length * cell, cy = oy + sy / bits.length * cell, u = shot.w;
    bits.forEach((b, i) => {
      const dx = (b.x - cx) / u, dy = (b.y - cy) / u, a = Math.atan2(dy, dx) + (Math.random() - .5) * .9, v = (.55 + Math.random() * 1.15 + Math.hypot(dx, dy) * 1.6) * u;
      b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v - u * .5; b.z = cell; b.grow = i % 13 === 0 ? 2.2 : 0; b.rot = 0; b.vr = (Math.random() - .5) * 18;
    });
    const cv = document.createElement('canvas'), g = cv.getContext('2d');
    cv.id = 'fever-king-bits'; cv.width = W * k; cv.height = T * k;
    cv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;z-index:70;pointer-events:none';
    host.appendChild(cv);
    const quad = (c, a) => { g.fillStyle = c; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(a[2], a[3]); g.lineTo(a[4], a[5]); g.lineTo(a[6], a[7]); g.fill(); };
    const HOLD = .05, END = 1.7; let t0 = 0, last = 0;
    function draw(now) {
      if (!t0) t0 = last = now;
      const age = (now - t0) / 1000, dt = Math.min(.05, (now - last) / 1000); last = now;
      if (age > END || !cv.isConnected) { cv.remove(); return; }
      g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, T);
      const e = age - HOLD, fade = Math.min(1, (END - age) * 2.6);
      if (e >= 0 && e < .34) { // 폭발 불빛 + 충격파
        const q = e / .34, r = u * (.25 + .6 * q), f = g.createRadialGradient(cx, cy, 0, cx, cy, r);
        f.addColorStop(0, 'rgba(255,255,235,' + (1 - q) + ')'); f.addColorStop(.35, 'rgba(255,205,70,' + .85 * (1 - q) + ')'); f.addColorStop(.7, 'rgba(255,96,24,' + .5 * (1 - q) + ')'); f.addColorStop(1, 'rgba(255,60,10,0)');
        g.fillStyle = f; g.fillRect(cx - r, cy - r, r * 2, r * 2);
        g.strokeStyle = 'rgba(255,240,190,' + (1 - q).toFixed(2) + ')'; g.lineWidth = u * .05 * (1 - q) + 1; g.beginPath(); g.arc(cx, cy, u * (.2 + .8 * q), 0, 6.3); g.stroke();
      }
      if (e <= 0) g.drawImage(shot.canvas, ox, oy, shot.w, shot.h); // 터지기 직전까지 선명한 보스 그대로
      else for (const b of bits) {
        {
          b.vy += u * 2.6 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt;
          if (b.y > T - b.z * .5 && b.vy > 0) { b.y = T - b.z * .5; b.vy *= -.45; b.vx *= .7; b.vr *= .5; }
          if (b.x < -u * .2 || b.x > W + u * .2) continue;
        }
        const h = b.z * .5 * (1 + b.grow * Math.max(0, e)) * fade, d = h * .55 * Math.min(1, Math.max(0, e) * 9);
        g.setTransform(k, 0, 0, k, b.x * k, b.y * k); if (b.rot) g.rotate(b.rot);
        if (d > .3 && b.solid) { quad(b.c[1], [-h, -h, h, -h, h + d, -h - d, -h + d, -h - d]); quad(b.c[2], [h, -h, h + d, -h - d, h + d, h - d, h, h]); }
        g.drawImage(shot.canvas, b.sx, b.sy, sp, sp, -h, -h, h * 2, h * 2);
      }
      requestAnimationFrame(draw);
    }
    draw(performance.now());
    vibrate([0, 40, 40, 80]);
    punch();
  }

  function moleBlast(boardEl, xFrac, yFrac) {
    shake(boardEl, xFrac, yFrac);
    spawnAt(boardEl, 'hit-fx-blast-flash', xFrac, yFrac);
    const N = 14;
    for (let i = 0; i < N; i++) {
      const p = spawnAt(boardEl, 'hit-fx-ash' + (i % 3 === 0 ? ' hit-fx-ash--ember' : ''), xFrac, yFrac);
      const ang = (i / N) * 360 + (Math.random() * 40 - 20);
      const dist = 34 + Math.random() * 46;
      p.style.setProperty('--ax', (Math.cos(ang * Math.PI / 180) * dist).toFixed(1) + 'px');
      p.style.setProperty('--ay', (Math.sin(ang * Math.PI / 180) * dist).toFixed(1) + 'px');
    }
    vibrate([0, 20, 40, 18]);
    punch();
  }

  // 폭탄 든 두더지 처치 전용(2026-09-14, moleBlast 와 별개 — 캐논 무기 자체 연출은 안 건드림).
  // moleBlast 와 완전히 같되, 캐논 화염 이미지(cannon-fx2.png, 방사형이라 방향성 덜함) 한 장을
  // 얹는다. 두더지 그을림·흔들림·소멸은 pop-elements.js m.blast 가 그대로 담당.
  function bombBlast(boardEl, xFrac, yFrac) {
    shake(boardEl, xFrac, yFrac);
    spawnAt(boardEl, 'hit-fx-blast-flash', xFrac, yFrac);
    spawnAt(boardEl, 'hit-fx-bomb-flame', xFrac, yFrac);
    const N = 14;
    for (let i = 0; i < N; i++) {
      const p = spawnAt(boardEl, 'hit-fx-ash' + (i % 3 === 0 ? ' hit-fx-ash--ember' : ''), xFrac, yFrac);
      const ang = (i / N) * 360 + (Math.random() * 40 - 20);
      const dist = 34 + Math.random() * 46;
      p.style.setProperty('--ax', (Math.cos(ang * Math.PI / 180) * dist).toFixed(1) + 'px');
      p.style.setProperty('--ay', (Math.sin(ang * Math.PI / 180) * dist).toFixed(1) + 'px');
    }
    vibrate([0, 20, 40, 18]);
    bombBlastSound(); // 무기 무관 항상 cannon-boom8.mp3 전용(사용자 지정) — punch() 대신
  }

  // 저글 보너스 — 잡은 두더지가 내려갈 때 한 번 더 맞힘. 가볍고 경쾌하게 + "더블!" 텍스트.
  function juggle(boardEl, xFrac, yFrac) {
    spawnAt(boardEl, 'hit-fx-burst hit-fx-burst--juggle', xFrac, yFrac,
      '<span>' + window.FGH.I18N.t('mole.fx.double') + '</span>');
    vibrate(12);
    punch({ light: true });
  }

  // 다타 두더지의 마지막이 아닌 타격 (빼꼼/모자 단계) — 처치는 아니지만 맞은 느낌을 준다.
  function moleTap(boardEl, xFrac, yFrac) {
    shake(boardEl, xFrac, yFrac);
    spawnAt(boardEl, 'hit-fx-burst', xFrac, yFrac, '<span>' + window.FGH.I18N.t('mole.fx.tap') + '</span>');
    vibrate(15);
    punch({ light: true }); // 처치 펀치보다 높고 가볍게 — "아직 안 죽음"
  }

  function obstacleHit(boardEl, xFrac, yFrac /*, kind */) {
    shake(boardEl, xFrac, yFrac);
    spawnAt(boardEl, 'hit-fx-clang', xFrac, yFrac, '<span>' + window.FGH.I18N.t('mole.fx.clang') + '</span>');
    vibrate([10, 25, 10]);
    tone(140, 'sawtooth');
  }

  // 사용자: 잘못 친 때(동물·폭탄) = 클레이 까마귀 3마리가 날갯짓하며 게임판을 가로질러 감(놀림). 연속 실패면 새 무리가 같은 방향으로 뒤따름(동시에 최대 3무리), 소리는 앞 소리 끝난 뒤에만.
  // 소리 = Pixabay kave_msri "crow sfx"(3번 까악, 1.8초로 자름 — CREDITS.txt)
  let crowFlocks = [], crowRtl = false, crowSoundUntil = 0, crowBuf = null, crowLoading = false;
  function loadCrowBuffer(ctx) {
    if (crowBuf || crowLoading || typeof fetch !== 'function') return;
    crowLoading = true;
    ['up', 'down'].forEach((k) => { new Image().src = 'assets/fail-crow-v2228/crow-' + k + '.webp'; }); // 첫 실패 때 그림 늦게 뜨지 않게
    fetch('audio/fail-crow.mp3').then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b))
      .then((buf) => { crowBuf = buf; }).catch(() => { crowLoading = false; });
  }
  function crowSound() {
    if (sfxOff()) return;
    try {
      const ctx = getCtx();
      if (!ctx || !crowBuf) return;
      whenReady(ctx, () => {
        const src = ctx.createBufferSource();
        src.buffer = crowBuf;
        src.connect(effectDestination(ctx));
        src.start();
      });
    } catch (e) { /* 오디오 불가 환경 무시 */ }
  }
  function crowFly(boardEl, host) { // host = 맨 위 대화상자 안에서 날게(첨성대, V2270 C)
    const now = performance.now();
    crowFlocks = crowFlocks.filter((end) => end > now);
    if (crowFlocks.length >= 3) return; // 화면이 까마귀로 덮이지 않게 동시에 3무리까지
    if (!crowFlocks.length) crowRtl = Math.random() < 0.5; // 날고 있는 무리가 있으면 같은 방향으로 따라감
    crowFlocks.push(now + 1400);
    if (now >= crowSoundUntil) { crowSoundUntil = now + 1800; crowSound(); }
    const rtl = crowRtl, r = boardRect(boardEl), vw = window.innerWidth;
    const A = 'assets/fail-crow-v2228/';
    // 사용자: 화면 밖에서 들어와 화면 밖으로 끝까지 날아가 사라짐(중간에 뚝 끊기지 않게). 3마리 동시 출발, 옆으로 50px씩 비켜 줄지어
    const travel = vw + 160 + 100;
    for (let i = 0; i < 3; i++) {
      const d = spawnTop(boardEl, 'hit-fx-crow' + (rtl ? ' hit-fx-crow--rtl' : ''), rtl ? 1 : 0, 0.3 + i * 0.2, /* 사용자: 위아래 간격 똑같이, 가운데 까마귀 = 게임판 위아래 한가운데 */
        '<img src="' + A + 'crow-up.webp" alt=""><img src="' + A + 'crow-down.webp" alt="">', 1600);
      const x0 = rtl ? (vw - r.right + 60 + i * 50) : -(r.left + 60 + i * 50);
      d.style.setProperty('--x0', x0 + 'px');
      d.style.setProperty('--x1', (x0 + (rtl ? -travel : travel)) + 'px');
      d.style.setProperty('--wy', '16px');
      if (host) host.appendChild(d);
    }
  }

  // 사용자: 피버타임 들어가는 순간 — 화면 전체 하얀 번쩍 + 게임판이 톡 커졌다 돌아옴(줌 펀치)
  function feverFlash(boardEl) {
    const f = document.createElement('div');
    f.className = 'fever-flash';
    document.body.appendChild(f);
    setTimeout(() => f.remove(), 600);
    if (boardEl) { boardEl.classList.remove('fever-zoom-punch'); void boardEl.offsetWidth; boardEl.classList.add('fever-zoom-punch'); setTimeout(() => boardEl.classList.remove('fever-zoom-punch'), 450); }
  }

  // 사용자: 피버 20초 동안 화면 전체에 아래에서 위로 주황빛 불티가 올라감(휴대폰 부담 적게 36개, 21초 뒤엔 저절로 꺼짐)
  let embersEl = null, embersTimer = 0;
  function feverEmbers(on) {
    clearTimeout(embersTimer);
    if (embersEl) { embersEl.remove(); embersEl = null; }
    if (!on) return;
    embersEl = document.createElement('div');
    embersEl.className = 'fever-embers';
    let html = '';
    for (let i = 0; i < 36; i++) {
      const s = (3 + Math.random() * 5).toFixed(1), dur = (2.6 + Math.random() * 2.2).toFixed(2);
      html += '<i style="left:' + (Math.random() * 100).toFixed(1) + '%;width:' + s + 'px;height:' + s + 'px;animation-duration:' + dur + 's,' + (0.3 + Math.random() * 0.4).toFixed(2) + 's;animation-delay:-' + (Math.random() * dur).toFixed(2) + 's,0s;--ex:' + Math.round((Math.random() - 0.5) * 80) + 'px"></i>';
    }
    embersEl.innerHTML = html;
    document.body.appendChild(embersEl);
    embersTimer = setTimeout(() => feverEmbers(false), 21000);
  }

  function whiff(boardEl, xFrac, yFrac) {
    const y = (typeof yFrac === 'number') ? yFrac : 0.9;
    for (let i = 0; i < 3; i++) {
      const p = spawnAt(boardEl, 'hit-fx-dust', xFrac, y);
      p.style.setProperty('--dx', (Math.round((Math.random() - 0.5) * 40)) + 'px');
    }
    tone(90, 'sine');
  }

  // 스킬 사용 플레이스홀더 연출 — 실제 게임 효과가 아직 정의되지 않은 스킬(빙결/골드2배/
  // 융단폭격/AI)용, 보드 중앙에 스킬 이름만 잠깐 띄운다("시스템만 먼저" 구현 — 사용자 확인).
  function skillWord(boardEl, text) {
    return spawnTop(boardEl, 'hit-fx-burstword', 0.5, 0.42, text); // V1717 C 사용자: 콤보·황금·러시 글자는 두더지 그림보다 앞
  }
  // V1717 C: 두더지 3D 그림(캔버스)보다 위층 — 화면 고정 위치로 게임판 좌표에 띄움
  function spawnTop(boardEl, cls, xFrac, yFrac, html, life) {
    const d = document.createElement('div');
    d.className = cls + ' fx-top';
    if (!fxAllowed(cls) || (cls === 'hit-fx-fun' && bursting() && activeEffects.size > 6)) return d; /* 몰아칠 때 글자 효과 줄임 */
    const r = boardRect(boardEl);
    d.style.left = (r.left + xFrac * r.width) + 'px';
    d.style.top = (r.top + yFrac * r.height) + 'px';
    if (html) d.innerHTML = html;
    document.body.appendChild(d);
    fxTrack(d, life);
    return d;
  }

  // 스킬 "타겟팅"(§54~58) — 실제 버튼보드의 타겟 구멍 위에 조준 링 + 타겟팅 원형 아이콘을
  // 표시(화면 중앙 고정 금지, 실제 좌표 사용). iconUrl = assets/skills/targeting.png.
  function targetLock(boardEl, xFrac, yFrac, iconUrl) {
    /* V2112 C 사용자: 과녁 위로 두더지 조각이 칼로 자른 듯 보임 — 과녁이 게임판 안(두더지 3D 그림 z27 아래)에 있었음 → 두더지 그림보다 위층에 띄움 */
    const d = spawnTop(boardEl, 'hit-fx-target', xFrac, yFrac,
      '<img class="hit-fx-target-ico" src="' + iconUrl + '" alt="">');
    d.style.width = (boardEl.getBoundingClientRect().width * 0.3) + 'px';
    return d;
  }

  // 무기 분신 하나(원래 골드해머 지진 전용이었으나, 동시타격 시 뿅망치/골드해머/알리펀치
  // 분신에도 재사용 — 사용자 지정: "동시타격시엔 황금묠니르처럼 분신 개념"). 목표 구멍 근처
  // (가장 가까운 가장자리 방향 위쪽)에서 날아와 내리치고 반투명하게 소멸.
  // onHit = 내리치는 순간 콜백(실제 타격 판정/연출은 game.js 가).
  // kind '0'/'45' = 머리 든 채 등장 → 아래로 내리침 → 그 자세 그대로 페이드 (위로 안 튕김).
  // kind '90'  = 정면 포즈. 직선으로 그 자리에 나타나 약간 커졌다 → 약간 작아짐(앞으로 쿡 찌르기). 회전 없음.
  function quakeClone(boardEl, spriteUrl, xFrac, yFrac, kind, onHit, extraClass) {
    const el = document.createElement('img');
    el.className = 'quake-clone' + (extraClass ? ' ' + extraClass : '');
    el.src = spriteUrl;
    el.alt = '';
    const hitY = Math.max(0.05, yFrac - 0.05);
    el.style.left = (xFrac * 100) + '%';

    if (kind === '90') {
      el.style.top = (hitY * 100) + '%';
      el.style.transform = 'translate(-50%, -34%) scale(0.86)';
      el.style.opacity = '0';
      boardEl.appendChild(el);
      void el.offsetWidth;
      el.style.transition = 'opacity 0.07s ease-out, transform 0.11s cubic-bezier(.2,.7,.4,1)';
      el.style.opacity = '0.7'; // 분신 투명도 70%(사용자 지정, 무기 공통)
      el.style.transform = 'translate(-50%, -34%) scale(1.12)';   // 약간 커짐 (앞으로 옴)
      setTimeout(() => {
        el.style.transition = 'transform 0.08s ease-in';
        el.style.transform = 'translate(-50%, -34%) scale(0.94)'; // 약간 작아짐 (때리고 물러남)
        try { if (onHit) onHit(); } catch (e) { /* 무시 */ }
      }, 120);
      setTimeout(() => { el.style.transition = 'opacity 0.24s ease-out'; el.style.opacity = '0'; }, 280);
      setTimeout(() => el.remove(), 560);
      return;
    }

    // '0' / '45' — 머리 든 채 위에서 등장 → 아래로 내리침 → 자세 유지 페이드
    // 타격 순간(CHOP) 각도는 위치와 무관하게 고정 — 항상 "머리 좌측·손잡이 우측"으로 찍혀야 함(사용자 지시).
    // 가로는 회전시작점(66.7%)으로 우측 0.3cm 상당 유지(실기기 확인 완료).
    // 세로는 top 기반 — 애니메이션 전체(등장+타격) 위치를 위로 0.3cm(0.03) 이동(사용자 지시, 회전 영향
    // 없는 단순 이동이라 안전함).
    el.style.transformOrigin = '66.7% 36.5%';
    const hitYUp = hitY - 0.03;
    const upY = Math.max(0.02, hitYUp - 0.13);
    const RAISED = 135, CHOP = -90;
    const T = (deg) => 'translate(-50%, -30%) rotate(' + deg + 'deg)';
    el.style.top = (upY * 100) + '%';
    el.style.transform = T(RAISED);
    el.style.opacity = '0';
    boardEl.appendChild(el);
    void el.offsetWidth;
    el.style.transition = 'opacity 0.08s ease-out, top 0.12s cubic-bezier(.3,.6,.4,1), transform 0.12s cubic-bezier(.3,.6,.4,1)';
    el.style.opacity = '0.7'; // 분신 투명도 70%(사용자 지정, 무기 공통)
    el.style.transform = T(RAISED * 0.7);
    setTimeout(() => {
      el.style.transition = 'top 0.08s ease-in, transform 0.08s ease-in';
      el.style.top = (hitYUp * 100) + '%';
      el.style.transform = T(CHOP);
      try { if (onHit) onHit(); } catch (e) { /* 무시 */ }
    }, 130);
    setTimeout(() => { el.style.transition = 'opacity 0.26s ease-out'; el.style.opacity = '0'; }, 300);
    setTimeout(() => el.remove(), 600);
  }

  // 캐논(대포) 분신 — 다른 무기와 달리 대포는 원래 제자리에서 쏘는 무기라 포즈/앵커를
  // 맞추기가 까다롭고("45도 각도에 있는놈이 앞으로 튀어나가있음" 등 계속 어긋났음) —
  // 사용자 지정으로 훨씬 단순한 방식으로 확정: 분신 "몸체"는 아예 안 그리고, 보드 아래쪽
  // (3~4행)·좌측~중앙 부근의 랜덤한 지점(startXFrac,startYFrac — game.js 가 매번 새로
  // 뽑아서 넘김, 판 밖)에서 포탄만 목표까지 실제로 날아간다.
  // ⚠️ 판 밖 구간을 안 보이게 자르는 시도(#mole-board 클리핑 + 경계 진입점 계산)를 여러
  // 라운드 했으나(v516~v519), 무작위 시작점이 목표와 우연히 가까우면(특히 아래쪽 경로
  // 구간) 보이는 구간이 아주 짧아서 "중앙부근에서 톡 나타남"으로 보이고, 시작점이 목표에서
  // 멀면(왼쪽 위 7번/별표 근처 등) 잘 보이는 등 편차가 심했다(사용자: "어떤거는 잘나오고
  // 어떤거는 중앙부근만 보이고"). 사용자 지정으로 클리핑 자체를 포기하고 판 밖부터 전체
  // 구간을 항상 다 보여주는 쪽으로 확정 — fxLayer(overflow:visible)에 그리고, 실제
  // 시작점→목표까지 하나의 애니메이션으로 일관되게 날아간다(거리와 무관하게 항상 "외부에서
  // 날아오는" 느낌 유지). 포탄 자체는 투명도 없이 기존 유지(사용자 지정). onHit = 명중 순간 콜백.
  function cannonClone(boardEl, startXFrac, startYFrac, targetXFrac, targetYFrac, onHit) {
    const ball = document.createElement('img');
    ball.className = 'lc-ball'; // 실제 대포 포탄과 같은 크기/그림자
    ball.src = 'assets/weapons/cannon-ball.png';
    ball.alt = '';
    ball.style.left = (startXFrac * 100) + '%';
    ball.style.top = (startYFrac * 100) + '%';
    ball.style.opacity = '1'; // 포탄 자체는 투명도 없이(사용자 지정)
    ball.style.transform = 'translate(-50%, -50%) scale(1)';
    ball.style.zIndex = '26';
    boardEl.appendChild(ball);
    void ball.offsetWidth;
    // 고정 시간(0.2s)이면 아래쪽 시작점에서 먼 목표까지는 너무 빨리 지나가서 출발 순간이
    // 잘 안 보였다(사용자 리포트: "아래쪽에서 먼곳을 쏠때 안보이는 게 몇개 있어") — 거리에
    // 비례해 시간을 늘려 속도를 얼추 일정하게 맞춘다.
    const dist = Math.hypot(targetXFrac - startXFrac, targetYFrac - startYFrac);
    const durMs = Math.max(150, Math.min(380, 140 + dist * 220));
    ball.style.transition = 'left ' + durMs + 'ms cubic-bezier(.2,.5,.6,1), top ' + durMs + 'ms cubic-bezier(.2,.5,.6,1)';
    ball.style.left = (targetXFrac * 100) + '%';
    ball.style.top = (targetYFrac * 100) + '%'; // 실제 시작점에서 목표까지 이동(진짜 거리)

    setTimeout(() => {
      // 포탄이 실제로 목표에 도착한 순간 명중 판정(실제 대포와 동일 — 발사 즉시가 아니라
      // 도착 시점에 onHit, 실물 cannonBall 타이밍과 맞춤).
      ball.style.transition = 'opacity 0.14s ease-out'; ball.style.opacity = '0';
      try { if (onHit) onHit(); } catch (e) { /* 무시 */ }
    }, durMs);
    setTimeout(() => ball.remove(), durMs + 170);
  }

  // 게임 시작(사용자 제스처) 직후 호출 — 카운트다운 동안 오디오 컨텍스트 + 타격음 파일을 미리 준비.
  function warmup() { try { getCtx(); } catch (e) { /* noop */ } }

  // 뿅망치 라운드 인트로 "쭉 늘어났다 팡" 등장음 — 합성음(라이선스 불필요).
  // 늘어나며 음이 올라갔다가(스트레치) 통통 튀는 떨림과 함께 팡 정착(감쇠 비브라토).
  function hammerPop() {
    if (sfxOff()) return;
    try {
      const ctx = getCtx();
      if (!ctx) return;
      whenReady(ctx, () => {
        const t = ctx.currentTime;
        const master = ctx.createGain();
        master.gain.value = 0.16;
        master.connect(effectDestination(ctx));

        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(220, t);
        o.frequency.exponentialRampToValueAtTime(680, t + 0.18); // 쭉 늘어나며 음이 올라감
        o.frequency.exponentialRampToValueAtTime(420, t + 0.5);  // 팡 튕기며 안착(음 내려와 정착)

        const lfo = ctx.createOscillator(); // 통통 튀는 떨림(vibrato), 진폭이 감쇠
        lfo.type = 'sine';
        lfo.frequency.value = 22;
        const lfoGain = ctx.createGain();
        lfoGain.gain.setValueAtTime(140, t + 0.18);
        lfoGain.gain.exponentialRampToValueAtTime(1, t + 0.55);
        lfo.connect(lfoGain).connect(o.frequency);
        lfo.start(t);
        lfo.stop(t + 0.6);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(1, t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
        o.connect(g).connect(master);
        o.start(t);
        o.stop(t + 0.62);
      });
    } catch (e) { /* 오디오 불가 환경 무시 */ }
  }

  const api = { audioContext: getCtx, effectBus: effectDestination, spawnAt, spawnTop, moleHit, moleBlast, kingShatter, bombBlast, juggle, moleTap, obstacleHit, crowFly, feverFlash, feverEmbers, whiff, emergeSound, warmup, uiTap, roundEntryCue, typeTick, scorePop, burstWord, skillWord, starBurst, shake, quakeClone, targetLock, cannonClone, punchStar, powerUpWord, dopamineUpWord, punch, cannonSound, hammerPop, cannonRotateClick, cannonWheelRoll, goldHammerSpin, roundAnnounce, fight, moleVoice, loadKingVoice, kingVoice };
  if (root) { root.MoleGame = root.MoleGame || {}; root.MoleGame.HitFx = { ...api, beginMoleAudio, endMoleAudio, playCountdownVoice, clearRoundEffects }; }
})(typeof window !== 'undefined' ? window : null);

