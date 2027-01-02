(function (root) {
  'use strict';

  // #mole-pop-layer 안의 두더지/방해물 DOM을 스케줄러 상태에 맞춰 만들고 지운다.
  //
  // 두더지·방해물 모두 같은 470x548(6:7) 캔버스 스프라이트를 .mole-pop(overflow 클립박스)
  // 안에 <img> 로 그리고, "깊이"(0 위 ~ 4 사라짐)에 따라 translateY 로 구멍에 들락날락.
  //   - 두더지: 깊이에 따라 그림도 교체 (전신 / 빠끔 / 모자). 다타 두더지는 중간 깊이에서 멈춤.
  //   - 방해물(동물/폭탄): 그림은 고정(animal=일반 얼굴, bomb=고글), 깊이는 등장(0)/퇴장(4)만.
  // 깊이 전진은 sync() 안에서 시간차로 처리 (게임 메인 루프가 매 프레임 sync 호출).

  const MS = root.MoleGame.MoleSprites;
  const GONE_DEPTH = 4;

  // 대포 장착 시 처치 두더지는 구멍으로 안 내려가고 그 자리에서 그을려 흩뿌리며 사라진다.
  function isCannonEquipped() {
    try { return ((window.MoleGame && window.MoleGame.roundWeapon) || localStorage.getItem('mole.weapon')) === 'cannon'; } catch (e) { return false; }
  }
  // 알리 펀치 장착 시 처치 두더지는 구멍으로 안 내려가고 움찔→뒤로 튕겨나가며 축소·소멸(기획서 §6).
  function isAlipunchEquipped() {
    try { return ((window.MoleGame && window.MoleGame.roundWeapon) || localStorage.getItem('mole.weapon')) === 'alipunch'; } catch (e) { return false; }
  }
  // 무적(§7) 중인지 — game.js 가 매 프레임 #mole-board 에 토글하는 클래스를 그대로 읽는다.
  function isAlipunchInvincible() {
    try {
      const b = document.getElementById('mole-board');
      return !!(b && b.classList.contains('mole-board--invincible'));
    } catch (e) { return false; }
  }
  const HIT_FACE_DELAY_MS = 170; // V1541 C: 맞은 표정은 망치가 닿는 순간에 — spawn-scheduler SINK_DELAY(0.17s)와 같게
  const STEP_SEC = 0.055;       // 등장/빠끔 이동: 깊이 한 칸이 화면에 머무는 시간 — 빠르게
  const DYING_STEP_SEC = 0.144; // 타격 후: 전신 그대로 구멍 아래로 "천천히" 미끄러진다 (0→4 ≈ 0.58s)
  const FACE_HOLD_MS = 150;       // V1542 C 사용자: 처치된 두더지는 맞은 표정을 0.15초 보여준 뒤
  const FACE_HOLD_STEP_SEC = 0.1125; // 남은 0.45초에 내려간다(전체 0.6초 그대로)

  const HOLE_SHUT_DEPTH = 3; // 0 다 올라옴 ~ 4 다 내려감
  function create({ container, onEmerge, faceMap }) {
    const pops = new Map();  // popId -> { el, img, kind, poseIndex, shownDepth, targetDepth, shownFile }
    let lastNow = 0;
    // 활성 사람두더지 = 포즈별 "얼굴+몸체 합성 완료" 이미지 맵 { mole1: url, ... }. null 이면 기본 두더지.
    let faces = faceMap || null;

    // 게임 시작 시 game.js 가 합성 맵을 넘긴다 (없으면 null). 원본 사진은 절대 안 그린다.
    function setFace(map) {
      faces = map || null;
      pops.forEach((m) => { m.shownFile = null; render(m); }); // src 강제 갱신
    }

    // 폭탄 든 두더지(2026-09-14 확정, [[mole-bomb-holding-mechanic]]) — mole8.png(보석 든 포즈)
    // 위에 💣 + 글로우(일반=빨강/강력=초록) 오버레이(V1544 C: 반짝이 삭제). 좌표는 목업(mole8-bomb.html)에서
    // 실측한 값 — mole-pop-img 를 cqw 컨테이너로 삼아 %로 따라간다.
    const BOMB_CENTER = { x: 26.8, y: 70.9 }; // mole-pop-img 기준 %
    const BOMB_SIZE_CQW = 28.3;               // font-size = 이미지 폭의 %
    function buildBombOverlay(kind) {
      const box = document.createElement('div');
      box.className = 'mole-bomb-box';
      box.innerHTML =
        '<div class="mole-bomb-group">' +
        '  <div class="mole-bomb-emoji mole-bomb-emoji--' + kind + '">\u{1F4A3}</div>' +
        '</div>';
      return box;
    }

    // 강아지(-x) 오른쪽 앞발 위 폭탄 오버레이(사용자 지정) — mole-bomb-box 의 간단 버전,
    // 시간 페널티 방해물이라 스파크 클러스터·색 글로우는 없이 이모지만.
    function buildAnimalBombOverlay() {
      const box = document.createElement('div');
      box.className = 'animal-bomb-box';
      box.innerHTML = '<div class="animal-bomb-emoji mole-bomb-emoji--normal">\u{1F4A3}</div>';
      return box;
    }

    function makePop(pop) {
      const el = document.createElement('div');
      el.className = 'mole-pop mole-pop--' + pop.type;
      el.style.left = (pop.x * 100) + '%';
      el.style.top = (pop.y * 100) + '%';
      el.style.zIndex = 2 + Math.round(pop.y * 100) * 2; // 윗줄 구멍 앞턱보다 앞, 자기 구멍 앞턱보다 뒤(v1018)
      const img = document.createElement('img');
      img.className = 'mole-pop-img';
      img.alt = '';
      el.appendChild(img);
      let bombEl = null;
      if (pop.bombKind) {
        bombEl = buildBombOverlay(pop.bombKind);
        el.appendChild(bombEl);
      } else if (pop.type === 'bomb') { // v1018: 새 동물엔 고글(-x) 그림이 없어 폭탄 동물 = 같은 그림 + 폭탄 이모지(강아지와 동일)
        bombEl = buildAnimalBombOverlay();
        el.appendChild(bombEl);
      }
      const feverContainer = document.getElementById('fever-pop-layer');
      const lower = feverContainer && pop.regionId >= Number(feverContainer.dataset.regionOffset);
      (lower ? feverContainer : container).appendChild(el);
      if (onEmerge) onEmerge(pop.x, pop.y, pop.type, pop.regionId); // 구멍에서 올라오는 순간 연출 (흙먼지·링·글로우)
      const m = {
        el, img, bombEl, kind: pop.type, poseIndex: pop.poseIndex || 0, regionId: pop.regionId,
        shownDepth: GONE_DEPTH, targetDepth: 0, shownFile: null, dying: false, remaining: pop.remaining, pace: pop.pace, quick: pop.quick || 1, /* 나오고 들어가는 빠르기(보너스 게임 노말·프로), 몸짓은 pace */
        tint: pop.tint == null ? null : pop.tint, appearance: pop.appearance || null, bald: !!pop.bald, hat: pop.hat ?? null, big: pop.big || 0, /* V2350 C 피버 대왕 */ // V1722 C '순서대로 잡아라': 몸 색·머리 모양 지정(다른 게임은 값 없음 = 기존 그대로)
        blast: false, punch: false, dyingFrom: 0, good: !!pop.good, behavior: pop.behavior || null, golden: !!pop.golden, multi: pop.type === 'mole' && pop.hitsRequired > 1, // V1714 C 사용자: 2·3·4타 두더지 = 빨강
        // 다타 동물(챕터8)만 빠끔 프레임 사용 — 아니면 등장(emerge) 애니메이션이 깊이값
        // 3→2→1→0 을 그냥 지나치기만 해도 빠끔 프레임을 스치며 "커졌다 작아지는" 것처럼
        // 보이는 버그가 있었음(사용자 보고, 챕터4).
        multiHitAnimal: pop.type === 'animal' && pop.hitsRequired > 1,
        // V1541 C: 두더지 맞은 표정 — hitsSeen(판정된 타수) → hitAt 뒤 hits(보이는 타수)로 반영, face = 1타 표정(1~3 무작위)
        bomb: !!pop.bombKind, bombKind: pop.bombKind || null, fuse: !!pop.fuse /* V1727 C: 순서대로 잡아라 폭탄 심지 불꽃 */, hits: 0, hitsSeen: 0, hitAt: 0, face: 1 + Math.floor(Math.random() * 3),
        emergePlayed: false // 전신으로 다 올라온 순간(사용자 지정) 스쿼시&스트레치 1회용 플래그
      };
      render(m);
      pops.set(pop.id, m);
      return m;
    }

    function fileFor(m, depth) {
      if (depth >= GONE_DEPTH) return null;
      if (m.kind === 'item') return 'shield';   // 실드 아이템 — 고정 스프라이트
      // V1541 C: 두더지는 깊이와 상관없이 상승 그림, 맞으면 표정 그림(침몰 중에도 그대로).
      if (m.kind === 'mole') {
        if (m.bomb) return MS.riseFile(0); // 폭탄 든 두더지 = 새 상승 1번, 폭탄 위치는 그대로
        return m.hits > 0 ? MS.hitFile(m.hits, m.face) : MS.riseFile(m.poseIndex);
      }
      const base = MS.obstacleFile(m.kind, m.poseIndex);
      // 동물 다타(챕터8, multiHitAnimal 인 것만) — 침몰 중엔 두더지처럼 전신 그대로, 아니면
      // 깊이별 빠끔 프레임(있으면). 1타 동물은 등장 애니(깊이 3→2→1→0) 동안에도 계속 전신.
      if (m.kind === 'animal' && m.multiHitAnimal && !m.dying) {
        return MS.animalFileForDepth(base, Math.round(depth)) || base;
      }
      return base;
    }

    // 포즈 파일명 → 실제 그릴 URL. 두더지 + 활성 얼굴이면 합성본, 아니면 기본 스프라이트.
    function urlFor(m, file) {
      if (faces && m.kind === 'mole' && faces[file]) return faces[file];
      return MS.spriteUrl(file);
    }

    function render(m) {
      if (root.MoleGame.ClayRoundOne && root.MoleGame.ClayRoundOne.renderPop(m)) return;
      const file = fileFor(m, m.shownDepth);
      if (file && file !== m.shownFile) {
        m.img.setAttribute('src', urlFor(m, file));
        m.shownFile = file;
      }
      m.img.style.visibility = file ? '' : 'hidden';

      if (m.dying && m.blast) {
        // 대포 처치: 구멍으로 안 내려가고 — 그을려(검게) 흔들리다 흐릿하게 흩뿌리며 소멸.
        // 폭탄 든 두더지가 대포에 맞으면 이 특수 연출이라 같이 못 움직임 — 감춘다.
        if (m.bombEl) m.bombEl.style.display = 'none';
        const span = GONE_DEPTH - m.dyingFrom;
        const k = span > 0 ? Math.min(1, Math.max(0, (m.shownDepth - m.dyingFrom) / span)) : 1;
        const wob = Math.sin(k * Math.PI * 6) * (1 - k) * 9;       // 감쇠하는 좌우 흔들림
        const grow = 1 + k * 0.12;
        m.img.style.opacity = k < 0.5 ? '1' : String(Math.max(0, 1 - (k - 0.5) / 0.5));
        // V1544 C: 매 프레임 바뀌던 blur 필터 삭제(그을림 색은 한 번만 — 다시 그리지 않음), 흐려지는 건 투명도로
        if (!m.charred) { m.charred = true; m.img.style.filter = 'brightness(0.14) sepia(1) contrast(1.4)'; }
        m.img.style.transform = 'translate(-50%, -2%) rotate(' + wob.toFixed(1) + 'deg) scale(' + grow.toFixed(3) + ')';
        return;
      }

      if (m.dying && m.punch) {
        // 킹판취 처치: 크기를 유지하며 좌우로 흔들린 뒤 구멍 아래로 내려감.
        // 기존 회전 별은 hit-fx.js punchStar가 담당.
        // 폭탄 든 두더지가 알리펀치에 맞으면 이 특수 연출이라 같이 못 움직임 — 감춘다.
        if (m.bombEl) m.bombEl.style.display = 'none';
        const span = GONE_DEPTH - m.dyingFrom;
        const k = span > 0 ? Math.min(1, Math.max(0, (m.shownDepth - m.dyingFrom) / span)) : 1;
        const wobbleProgress = Math.min(1, k / 0.6);
        const flinch = Math.sin(wobbleProgress * Math.PI * 6) * (1 - wobbleProgress) * 8;
        const sink = k <= 0.6 ? 0 : Math.min(1, (k - 0.6) / 0.4) * 130;
        m.img.style.opacity = '1';
        m.img.style.filter = '';
        m.img.style.transform = 'translate(-50%, calc(-2% + ' + sink.toFixed(1) + '%)) ' +
          'rotate(' + flinch.toFixed(1) + 'deg)';
        return;
      }

      // dying 은 프레임 교체 없이 미끄러지므로 sink 를 선형(0→130%)으로.
      const sink = m.dying ? (m.shownDepth / GONE_DEPTH) * 130 : MS.sinkForDepth(m.shownDepth);
      // 프레임 실제 위치조정 (사용자 지정): 빠끔1 = 0.15cm 위, 빠끔2 = 0.2cm 위,
      // 모자 = 우 0.1cm · 위 0.4cm. 전신 포즈 좌우보정: mole2·mole3 = 좌 0.1cm, mole5 = 좌 0.03cm.
      let peekLift = '';
      let peekX = '-50%';
      // v1018: 새 그림은 헬멧 가운데 기준으로 잘라 둬서 예전 포즈별 보정(peek1/peek2/helmet/mole2·3·5)은 안 씀
      m.img.style.transform = 'translate(' + peekX + ', calc(' + sink + '%' + peekLift + '))';
      // 폭탄 오버레이도 두더지 sink 를 따라 같이 내려가되, 침몰(dying) 중엔 옆으로도 살짝
      // 끌어당겨 5시 방향(대각선 아래)으로 빠지게 한다 — 그냥 수직으로만 내리면 구멍 흙턱에
      // 걸리는 것처럼 보였음(사용자 지적). 등장·대기 중(안 dying)엔 원래 위치 그대로.
      if (m.bombEl) {
        m.bombEl.style.display = '';
        if (m.dying) {
          const prog = Math.min(sink, 100) / 100; // 침몰 진행률 0→1
          const drift = prog * 16; // 5시 방향으로 수렴 (기존과 동일 폭)
          const scale = 1 - prog * 0.55; // 내려가면서 점점 작아짐(사용자 지정) — 흙더미에 걸려 보이는 것 완화
          m.bombEl.style.transform = 'translate(calc(' + peekX + ' + ' + drift.toFixed(1) + '%), calc(' + sink + '%' + peekLift + ')) scale(' + scale.toFixed(2) + ')';
        } else {
          m.bombEl.style.transform = 'translate(' + peekX + ', calc(' + sink + '%' + peekLift + '))';
        }
      }
    }

    function targetFor(pop) {
      if (pop.dying) return GONE_DEPTH;
      if (pop.type === 'mole') return 0; // V1541 C: 다타 두더지도 제자리(빼꼼 단계 없음)
      // V2248 C 사용자: '6라운드 덜 올라오는 두더지' — 다타 색깔 두더지(동물)가 맞을 때마다 빼꼼으로 내려가 덜 올라온 채로 남음 → 두더지처럼 제자리
      return 0;
    }

    function advance(m, dt, now) {
      if (m.shownDepth === m.targetDepth) return;
      if (m.dying && m.holdUntil && now < m.holdUntil) return;
      const dir = Math.sign(m.targetDepth - m.shownDepth);
      const next = m.shownDepth + dir * (dt * m.quick / (m.dying ? (m.holdUntil ? FACE_HOLD_STEP_SEC : DYING_STEP_SEC) : STEP_SEC));
      m.shownDepth = dir > 0 ? Math.min(next, m.targetDepth) : Math.max(next, m.targetDepth);
      // 두더지/동물이 구멍에서 다 올라와 전신(depth 0)이 되는 순간 — 스쿼시&스트레치 1회
      // (사용자 지정 — 동물도 두더지와 동일하게 적용).
      if (!m.dying && !m.emergePlayed && (m.kind === 'mole' || m.kind === 'animal') && m.shownDepth <= 0) {
        m.emergePlayed = true;
        m.img.classList.remove('mole-pop-img--emerge');
        void m.img.offsetWidth;
        m.img.classList.add('mole-pop-img--emerge');
      }
      render(m);
    }

    function sync(activePops) {
      const now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      if (root.MoleGame.ClayRoundOne) root.MoleGame.ClayRoundOne.clock(now);
      const dt = lastNow ? Math.min(0.05, (now - lastNow) / 1000) : 0;
      lastNow = now;

      const ids = new Set(activePops.map((p) => p.id));
      pops.forEach((m, id) => { if (!ids.has(id)) { m.el.remove(); pops.delete(id); } });

      activePops.forEach((pop) => {
        const m = pops.get(pop.id) || makePop(pop);
        m.remaining = pop.remaining;
        if (pop.burstActive && !m.burst) { m.burst = true; m.el.classList.add('mole-pop--burst'); } // 연사 발동 — 맥동 오라
        if (pop.dying && !m.dying) {          // 침몰 시작 순간 — 대포 여부·시작 깊이 고정
          m.dyingFrom = m.shownDepth;
          // 실제 타격당해 처치된 두더지만 대포 폭발 연출. 시간초과로 안 맞고 물러나는 건
          // 대포모드에서도 기존처럼 그냥 아래로 내려간다(pop.killed=false).
          // 폭탄 든 두더지는 무기 무관 항상 이 폭발 연출(사용자 지정 — 대포 처치 연출 재사용).
          m.blast = pop.type === 'mole' && pop.killed && !m.guard && (isCannonEquipped() || !!pop.bombKind);
          // 무적 중엔 동물도 두더지와 동일한 펀치 연출(넉백·축소) — 무적 아닐 때 동물은 페널티라 제외.
          m.punch = pop.killed && isAlipunchEquipped() &&
            (pop.type === 'mole' || (pop.type === 'animal' && (isAlipunchInvincible() || pop.safeAlways)));
          if (m.guard) m.punch = false;
          if ((pop.type === 'mole' || m.guard) && pop.killed && !m.blast && !m.punch) m.holdUntil = now + FACE_HOLD_MS;
        }
        m.killed = !!pop.killed && !m.guard; // Visual exit selection; scheduler/scoring remain unchanged.
        m.dying = !!pop.dying;
        m.targetDepth = targetFor(pop);
        if (m.kind === 'animal' && root.MoleGame.ClayRoundOne && root.MoleGame.ClayRoundOne.isActive()) {
          const clayHits = pop.killed ? Math.max(1, pop.hitsTaken || 0) : (pop.hitsTaken || 0);
          if (clayHits !== m.hits) { m.hits = clayHits; render(m); }
        }
        if (m.kind === 'mole' && !m.bomb) {
          // 단타는 hitsTaken 이 0 인 채 killed 로 끝나서 1타로 센다.
          const seen = pop.killed ? Math.max(1, pop.hitsTaken) : pop.hitsTaken;
          if (seen > m.hitsSeen) { m.hitsSeen = seen; m.hitAt = now + HIT_FACE_DELAY_MS; }
          if (m.hits < m.hitsSeen && now >= m.hitAt) { m.hits = m.hitsSeen; render(m); }
        }
      });

      pops.forEach((m) => advance(m, dt, now));
    }

    function clear() {
      if (root.MoleGame.ClayRoundOne) root.MoleGame.ClayRoundOne.clear();
      pops.forEach((m) => m.el.remove());
      pops.clear();
      lastNow = 0;
    }

    // V2284 C 사용자: 실드로 폭탄 두더지를 막으면 보호막이 두더지 몸을 감싸고(그리기 = clay-round1-local.js), 폭탄을 든 채 함께 작아지며 내려감
    function guard(popId) {
      const m = pops.get(popId);
      if (!m || m.guard) return;
      m.guard = true;
      if (m.dying) { // 이미 내려가기 시작했으면 맞은 모습 대신 막에 싸인 모습으로
        m.blast = m.punch = false; m.killed = false; m.holdUntil = lastNow + FACE_HOLD_MS; m.dyingFrom = m.shownDepth;
      }
    }

    // 타격 순간 흰 플래시 (transform 을 안 건드려서 sink 애니메이션과 충돌 없음).
    function flash(popId) {
      const m = pops.get(popId);
      if (m) {
        if (root.MoleGame.ClayRoundOne) root.MoleGame.ClayRoundOne.flash(m);
        m.img.classList.remove('mole-pop-img--hit');
        void m.img.offsetWidth;
        m.img.classList.add('mole-pop-img--hit');
      }
    }

    // 그 구멍에 떠 있는(침몰 안 한) 두더지의 현재 시각 프레임 키 — 망치가 프레임별로 조준한다.
    // 동물(전신/빠끔1/빠끔2)도 두더지와 동일한 포즈별 값을 그대로 공유(사용자 지정:
    // "빠끔도 두더지와 동일하게" — 무기별 gripOff 는 이미 따로라 뿅망치/골드묠니르
    // 각자 자기 조합으로 적용됨. 동물별 실제 높이가 조금씩 달라도 미세 오차는 허용).
    // V2297 C 사용자: 구멍은 두더지가 내려가면 바로 사라짐 — 머리까지 들어간 두더지는 이미 없는 것으로 침
    function openRegions() {
      const clay = root.MoleGame.ClayRoundOne, open = new Set();
      pops.forEach((m) => { if (!(m.dying && clay && clay.sinkDepth(m) >= HOLE_SHUT_DEPTH)) open.add(m.regionId); });
      return open;
    }
    function frameKeyAt(regionId) {
      let key = null;
      pops.forEach((m) => {
        if (key || m.regionId !== regionId || m.dying) return;
        if (m.kind === 'mole') {
          key = root.MoleGame.ClayRoundOne && root.MoleGame.ClayRoundOne.isActive() ? 'clay-mole' : 'mole2'; // Bomb carriers use the same v41 head contact point.
        } else if (m.kind === 'animal' || m.kind === 'bomb') {
          if (root.MoleGame.ClayRoundOne && root.MoleGame.ClayRoundOne.isActive()) { key = 'clay-mole'; return; }
          const d = Math.round(m.shownDepth);
          key = d <= 0 ? 'full' : d === 1 ? 'peek1' : 'peek2';
        }
      });
      return key;
    }

    return { sync, clear, flash, guard, setFace, openRegions, frameKeyAt };
  }

  const api = { create };
  if (root) { root.MoleGame = root.MoleGame || {}; root.MoleGame.PopElements = api; }
})(typeof window !== 'undefined' ? window : null);
