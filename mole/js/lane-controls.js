(function (root) {
  'use strict';

  // 구멍별 버튼 (기획서 §4 v1.5). 4x4 격자 = 16개 구멍과 1:1. 버튼을 누르면 그 구멍(영역)만 타격.
  // regionId (0..15, row*4 + col) 만 콜백으로 내보낸다. 게임 상태를 모른다.
  // 키보드: 격자 모양 그대로 1234 / qwer / asdf / zxcv.
  //
  // 겉모습은 전화 다이얼러로 위장한다 (사용자 요청). 1~3열 = 숫자패드, 4열 = 내비(상점/홈/아이템보관).
  // 홈 화면에서는 FACES 의 hud/action 필드로 일부 숫자·내비 자리에 더보기 기능 아이콘을 보여준다
  // (하트/코인/티켓/스코어/일일/퀘스트/친구/사진보관/시크릿). 실제 라운드 플레이 중엔 항상 숫자로 복귀.
  // 위장은 순전히 표시만 — 클릭/키보드/두더지-빛남 동작은 그대로.

  const KEY_GRID = ['1234', 'qwer', 'asdf', 'zxcv'];

  // 내비 아이콘 (이모지 렌더 편차 회피 — 인라인 SVG, currentColor). 더보기 화면(mm-ic)과 같은
  // 선 아이콘 패스를 재사용해 다이얼패드로 옮긴 기능들의 아이콘이 서로 통일되게 한다.
  const SVG = {
    phone: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6.6 10.8c1.4 2.8 3.8 5.2 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.4.6 3.6.6.6 0 1 .5 1 1V20c0 .6-.4 1-1 1C10.2 21 3 13.8 3 5c0-.6.5-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.4 0 .8-.2 1l-2.3 2.2z"/></svg>',
    // 4열 내비 원래 모습(연락처/키패드/최근기록) — 실제 플레이 중엔 이쪽으로 복귀(사용자 지정,
    // "게임화면은 기존 유지"). 홈 화면에서만 상점/홈/아이템 아이콘으로 뒤집힌다.
    person: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7.5 8-7.5s8 3.1 8 7.5z"/></svg>',
    pad: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="6" cy="6" r="1.9"/><circle cx="12" cy="6" r="1.9"/><circle cx="18" cy="6" r="1.9"/><circle cx="6" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="18" cy="12" r="1.9"/><circle cx="6" cy="18" r="1.9"/><circle cx="12" cy="18" r="1.9"/><circle cx="18" cy="18" r="1.9"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5.5l3.5 2"/></svg>',
    // 홈 화면 1·2·3·4번 버튼 앞면 — 하트/코인/티켓/스코어(사용자 지정: 검은색 외곽선만, 채우기 없음).
    hearts: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54z"/></svg>',
    // 옆으로 뉘어진 동전(두께+테두리선, 사용자 지정 — 후보 D).
    coins: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="9" rx="8.5" ry="4.3"/><path d="M3.5 9v3.5c0 2.4 3.8 4.3 8.5 4.3s8.5-1.9 8.5-4.3V9"/><path d="M6.5 9c1.3 1.2 3.4 2 5.5 2s4.2-.8 5.5-2"/></svg>',
    // 양쪽 노치 티켓 + 구멍/점선(사용자 지정).
    tickets: '<img class="ticket-note-icon" src="assets/ui-approved-v1476/ticket-single.webp" alt="">',
    score: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="M7 4h10v4a5 5 0 01-10 0zM7 5.5H4V8a3 3 0 003 3M17 5.5h3V8a3 3 0 01-3 3M12 13v4M8.5 20.5h7l-1-3h-5z"/></svg>',
    daily: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M8.5 3v4M15.5 3v4"/></svg>',
    quest: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M6 4h9l4 4v12H6zM15 4v4h4M9 12h6M9 16h6"/></svg>',
    // 4열 내비 자리 — 상점/홈/아이템보관(사용자 지정, 기존 연락처·키패드·최근기록 대체).
    shop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M6.5 8h11l1 11.5h-13zM9 8V6.5a3 3 0 016 0V8"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M4 11.5 12 4l8 7.5M6 10v9h5v-5h2v5h5v-9"/></svg>',
    inventory: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M3 8l1.6-3.4A1 1 0 015.5 4h13a1 1 0 01.9.6L21 8M4 8h16v11a1 1 0 01-1 1H5a1 1 0 01-1-1zM9.5 12h5"/></svg>',
    // 7번 자리 — 친구 폐기, 프로필(사진 변경)로 대체(사용자 지정, 후보 B: 원 안 사람).
    profile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="3"/><path d="M6.2 18.4c1.2-2.2 3.3-3.4 5.8-3.4s4.6 1.2 5.8 3.4"/></svg>',
    // 제작소 아이콘은 채움 윤곽선(트레이싱)이라 다른 아이콘보다 선이 굵었음 — 같은 경로를 두께 0.5
    // 검은 선으로 마스크해 윤곽 안팎을 0.25씩 벡터로 깎음(모양 불변, 사용자 지정: 비교 3번째).
    locker: '<svg viewBox="0 0 24 24"><defs><mask id="lk-thin" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><path fill="#fff" fill-rule="evenodd" d="M 20.75,22.71 L 18.43,22.71 L 17.87,22.52 L 12.33,17.13 L 10.79,18.62 L 10.70,19.66 L 10.08,21.03 L 9.21,21.96 L 8.40,22.43 L 7.36,22.71 L 4.62,22.71 L 3.20,22.19 L 2.14,21.27 L 1.52,20.28 L 1.29,19.38 L 1.33,16.26 L 2.04,14.74 L 2.73,14.06 L 3.75,13.47 L 2.44,13.06 L 0.86,11.43 L 0.58,10.53 L 0.58,8.64 L 0.72,8.03 L 1.14,7.41 L 2.68,5.87 L 3.23,5.85 L 3.23,4.86 L 3.46,4.20 L 4.86,2.80 L 5.42,2.56 L 6.13,2.56 L 7.36,1.71 L 9.63,0.81 L 11.05,0.58 L 14.79,0.58 L 14.84,2.00 L 15.60,1.52 L 16.64,1.24 L 19.28,1.24 L 20.70,1.71 L 22.00,2.87 L 22.48,3.72 L 22.76,4.95 L 22.76,7.03 L 22.48,8.31 L 21.96,9.21 L 21.18,9.99 L 19.76,10.65 L 18.67,10.79 L 17.79,11.62 L 23.05,16.92 L 23.38,17.63 L 23.42,19.85 L 23.19,20.66 L 21.74,22.19 L 20.75,22.71 Z M 6.11,21.13 L 7.18,20.77 L 8.19,19.99 L 9.04,18.62 L 9.28,17.11 L 11.57,14.86 L 13.18,14.86 L 19.57,21.06 L 20.23,20.68 L 21.58,19.28 L 21.77,18.95 L 21.53,18.53 L 15.48,12.47 L 15.48,10.91 L 17.16,9.28 L 18.24,9.14 L 19.66,8.48 L 20.44,7.70 L 20.96,6.80 L 21.15,6.18 L 20.96,5.33 L 20.49,4.48 L 19.62,3.60 L 18.01,2.89 L 17.20,3.13 L 16.35,3.65 L 15.29,4.90 L 14.91,5.90 L 14.81,6.94 L 12.85,8.90 L 11.24,8.90 L 10.98,8.64 L 10.89,7.74 L 9.94,6.84 L 9.94,5.24 L 10.04,4.76 L 10.53,4.17 L 12.43,3.60 L 13.02,2.97 L 13.23,2.18 L 11.24,2.42 L 9.73,2.94 L 7.74,4.17 L 7.03,4.17 L 6.47,4.41 L 5.07,5.80 L 4.93,7.46 L 4.29,7.48 L 2.75,9.02 L 2.33,9.63 L 2.56,10.06 L 4.48,11.79 L 6.56,9.90 L 8.17,9.90 L 8.40,10.18 L 9.16,10.18 L 9.61,10.58 L 9.61,12.14 L 6.99,14.77 L 5.38,15.05 L 4.34,15.67 L 3.65,16.35 L 2.99,17.68 L 3.13,18.76 L 3.75,19.76 L 4.81,20.68 L 6.11,21.13 Z M 12.45,6.09 L 13.04,5.45 L 11.98,5.76 L 12.45,6.09 Z"/><path fill="none" stroke="#000" stroke-width="0.5" stroke-linejoin="round" d="M 20.75,22.71 L 18.43,22.71 L 17.87,22.52 L 12.33,17.13 L 10.79,18.62 L 10.70,19.66 L 10.08,21.03 L 9.21,21.96 L 8.40,22.43 L 7.36,22.71 L 4.62,22.71 L 3.20,22.19 L 2.14,21.27 L 1.52,20.28 L 1.29,19.38 L 1.33,16.26 L 2.04,14.74 L 2.73,14.06 L 3.75,13.47 L 2.44,13.06 L 0.86,11.43 L 0.58,10.53 L 0.58,8.64 L 0.72,8.03 L 1.14,7.41 L 2.68,5.87 L 3.23,5.85 L 3.23,4.86 L 3.46,4.20 L 4.86,2.80 L 5.42,2.56 L 6.13,2.56 L 7.36,1.71 L 9.63,0.81 L 11.05,0.58 L 14.79,0.58 L 14.84,2.00 L 15.60,1.52 L 16.64,1.24 L 19.28,1.24 L 20.70,1.71 L 22.00,2.87 L 22.48,3.72 L 22.76,4.95 L 22.76,7.03 L 22.48,8.31 L 21.96,9.21 L 21.18,9.99 L 19.76,10.65 L 18.67,10.79 L 17.79,11.62 L 23.05,16.92 L 23.38,17.63 L 23.42,19.85 L 23.19,20.66 L 21.74,22.19 L 20.75,22.71 Z M 6.11,21.13 L 7.18,20.77 L 8.19,19.99 L 9.04,18.62 L 9.28,17.11 L 11.57,14.86 L 13.18,14.86 L 19.57,21.06 L 20.23,20.68 L 21.58,19.28 L 21.77,18.95 L 21.53,18.53 L 15.48,12.47 L 15.48,10.91 L 17.16,9.28 L 18.24,9.14 L 19.66,8.48 L 20.44,7.70 L 20.96,6.80 L 21.15,6.18 L 20.96,5.33 L 20.49,4.48 L 19.62,3.60 L 18.01,2.89 L 17.20,3.13 L 16.35,3.65 L 15.29,4.90 L 14.91,5.90 L 14.81,6.94 L 12.85,8.90 L 11.24,8.90 L 10.98,8.64 L 10.89,7.74 L 9.94,6.84 L 9.94,5.24 L 10.04,4.76 L 10.53,4.17 L 12.43,3.60 L 13.02,2.97 L 13.23,2.18 L 11.24,2.42 L 9.73,2.94 L 7.74,4.17 L 7.03,4.17 L 6.47,4.41 L 5.07,5.80 L 4.93,7.46 L 4.29,7.48 L 2.75,9.02 L 2.33,9.63 L 2.56,10.06 L 4.48,11.79 L 6.56,9.90 L 8.17,9.90 L 8.40,10.18 L 9.16,10.18 L 9.61,10.58 L 9.61,12.14 L 6.99,14.77 L 5.38,15.05 L 4.34,15.67 L 3.65,16.35 L 2.99,17.68 L 3.13,18.76 L 3.75,19.76 L 4.81,20.68 L 6.11,21.13 Z M 12.45,6.09 L 13.04,5.45 L 11.98,5.76 L 12.45,6.09 Z"/></mask></defs><path fill="currentColor" fill-rule="evenodd" mask="url(#lk-thin)" d="M 20.75,22.71 L 18.43,22.71 L 17.87,22.52 L 12.33,17.13 L 10.79,18.62 L 10.70,19.66 L 10.08,21.03 L 9.21,21.96 L 8.40,22.43 L 7.36,22.71 L 4.62,22.71 L 3.20,22.19 L 2.14,21.27 L 1.52,20.28 L 1.29,19.38 L 1.33,16.26 L 2.04,14.74 L 2.73,14.06 L 3.75,13.47 L 2.44,13.06 L 0.86,11.43 L 0.58,10.53 L 0.58,8.64 L 0.72,8.03 L 1.14,7.41 L 2.68,5.87 L 3.23,5.85 L 3.23,4.86 L 3.46,4.20 L 4.86,2.80 L 5.42,2.56 L 6.13,2.56 L 7.36,1.71 L 9.63,0.81 L 11.05,0.58 L 14.79,0.58 L 14.84,2.00 L 15.60,1.52 L 16.64,1.24 L 19.28,1.24 L 20.70,1.71 L 22.00,2.87 L 22.48,3.72 L 22.76,4.95 L 22.76,7.03 L 22.48,8.31 L 21.96,9.21 L 21.18,9.99 L 19.76,10.65 L 18.67,10.79 L 17.79,11.62 L 23.05,16.92 L 23.38,17.63 L 23.42,19.85 L 23.19,20.66 L 21.74,22.19 L 20.75,22.71 Z M 6.11,21.13 L 7.18,20.77 L 8.19,19.99 L 9.04,18.62 L 9.28,17.11 L 11.57,14.86 L 13.18,14.86 L 19.57,21.06 L 20.23,20.68 L 21.58,19.28 L 21.77,18.95 L 21.53,18.53 L 15.48,12.47 L 15.48,10.91 L 17.16,9.28 L 18.24,9.14 L 19.66,8.48 L 20.44,7.70 L 20.96,6.80 L 21.15,6.18 L 20.96,5.33 L 20.49,4.48 L 19.62,3.60 L 18.01,2.89 L 17.20,3.13 L 16.35,3.65 L 15.29,4.90 L 14.91,5.90 L 14.81,6.94 L 12.85,8.90 L 11.24,8.90 L 10.98,8.64 L 10.89,7.74 L 9.94,6.84 L 9.94,5.24 L 10.04,4.76 L 10.53,4.17 L 12.43,3.60 L 13.02,2.97 L 13.23,2.18 L 11.24,2.42 L 9.73,2.94 L 7.74,4.17 L 7.03,4.17 L 6.47,4.41 L 5.07,5.80 L 4.93,7.46 L 4.29,7.48 L 2.75,9.02 L 2.33,9.63 L 2.56,10.06 L 4.48,11.79 L 6.56,9.90 L 8.17,9.90 L 8.40,10.18 L 9.16,10.18 L 9.61,10.58 L 9.61,12.14 L 6.99,14.77 L 5.38,15.05 L 4.34,15.67 L 3.65,16.35 L 2.99,17.68 L 3.13,18.76 L 3.75,19.76 L 4.81,20.68 L 6.11,21.13 Z M 12.45,6.09 L 13.04,5.45 L 11.98,5.76 L 12.45,6.09 Z"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="M19.4 13a7.8 7.8 0 000-2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 00-1.7-1L14 3h-4l-.6 2.6a7.6 7.6 0 00-1.7 1l-2.4-1-2 3.4L4.6 11a7.8 7.8 0 000 2l-2 1.6 2 3.4 2.4-1c.5.4 1.1.7 1.7 1L10 21h4l.6-2.6c.6-.3 1.2-.6 1.7-1l2.4 1 2-3.4-2-1.6z"/><circle cx="12" cy="12" r="2.6"/></svg>',
    // "#" 자리 — 시크릿(예정) 폐기, 메일함으로 대체(사용자 지정: "메일 아이콘은 버튼보드 시크릿
    // 쪽으로 이동", "시크릿은 없어진다"). 상점 배너 메일 아이콘과 동일 아이콘(shop.js MAIL_ICON).
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5 12 13l8.5-6.5"/></svg>'
  };

  // regionId(0..15) → 버튼 표시. 왼쪽 3열 = 표준 다이얼(큰 숫자 + 자음 + 영문/기호), 4열 = 내비.
  // hud: 홈 화면에서만(플레이 중엔 숫자로 복귀) 이 자리에 아이콘을 보여준다(사용자 지정) — 원래
  // 숫자는 fillFace() 가 자음/영문 서브텍스트 자리로 옮겨 그린다. hearts/coins/tickets 는 실시간
  // 카운터(setHudStat), score 는 현재 난이도 최고점수 카운터, daily/quest 는 카운터 없이 아이콘만.
  // action: 홈 화면에서 탭하면 그 화면으로 이동(onHomeAction 콜백, game.js 가 실제 내비게이션을
  // 담당 — lane-controls 는 게임 상태를 모른다).
  const FACES = [
    // V1369 C(사용자 지정): 재화 줄 하트·코인 자리 바꿈 → 코인 · 하트 · 티켓
    { num: '1', kr: 'ㄱㅋ', en: '', hud: 'coins' }, { num: '2', kr: 'ㄴ', en: 'ABC', hud: 'hearts' }, { num: '3', kr: 'ㄷㅌ', en: 'DEF', hud: 'tickets' },
      { nav: '상점', svg: SVG.shop, i18n: 'mole.more.shop', action: 'shop', navBack: { nav: '연락처', svg: SVG.person, i18n: 'mole.pad.contacts' } },
    { num: '4', kr: 'ㄹ', en: 'GHI', hud: 'score', action: 'score' }, { num: '5', kr: 'ㅁ', en: 'JKL', hud: 'daily', action: 'daily' }, { num: '6', kr: 'ㅂㅍ', en: 'MNO', hud: 'quest', action: 'quest' },
      { nav: '홈', svg: SVG.home, action: 'home', noLabel: true, navBack: { nav: '키패드', svg: SVG.pad, i18n: 'mole.pad.keypad' } },
    // v875(사용자 지정): 7 프로필 삭제 → 제작소, 8 → 메일함(# 에서 이동), # → 물음표(미니게임 등 추가 예정, 리듬팡 글자 크기)
    { num: '7', kr: 'ㅅ', en: 'PQRS', hud: 'locker', action: 'locker' }, { num: '8', kr: 'ㅇ', en: 'TUV', hud: 'mail', action: 'mail' }, { num: '9', kr: 'ㅈㅊ', en: 'WXYZ', hud: 'settings', action: 'settings' },
      { nav: '아이템', svg: SVG.inventory, i18n: 'mole.pad.lblInventory', action: 'inventory', navBack: { nav: '최근기록', svg: SVG.clock, i18n: 'mole.pad.recent' } },
    { num: '✱', kr: '', en: '', hud: 'label', label: '두더지팡', labelI18n: 'mole.pad.gameMole', action: 'lightMode' },
    { num: '0', kr: '', en: '+', hud: 'label', label: '리듬팡', labelI18n: 'mole.pad.gameRhythm', action: 'rhythm' },
    { num: '#', kr: '', en: '', hud: 'label', label: '?' },
    { nav: 'GO', svg: SVG.phone, call: true, i18n: 'mole.start.go' } // V1371 C 사용자: 홈 시작 → GO
  ];

  // 아이콘 아래 자음/영문 자리에 넣을 설명 글자(사용자 지정) — 더보기와 같은 i18n 키 재사용.
  // locker/inventory 는 더보기의 긴 이름("사진보관"/"아이템 보관") 대신 다이얼패드 전용 짧은
  // 글자("사진"/"아이템", 사용자 지정 — 아이콘 확대에 맞춰 공간 확보).
  const HUD_LABEL = {
    hearts: 'mole.pad.lblHearts', coins: 'mole.pad.lblCoins', tickets: 'mole.pad.lblTickets',
    score: 'mole.pad.lblScore', daily: 'mole.more.daily', quest: 'mole.more.quest',
    profile: 'mole.pad.lblProfile', locker: 'mole.pad.lblLocker', settings: 'mole.more.settings',
    mail: 'mole.shop.mailbox'
  };

  // v902: 홈 버튼보드 개편(바탕화면 "홈화면 개편 UI 및 에셋" 시안) — 앞면(홈) = 색 버튼 + 그림 아이콘,
  // 뒷면(게임 중 다이얼패드) = 파란 버튼(기본색, 사용자 지정). 버튼 그림은 assets/home2/.
  const H2 = 'assets/home2/';
  const HOME2 = {
    score: ['red', 'ic-score'], daily: ['blue', 'ic-daily'], quest: ['orange', 'ic-quest'],
    locker: ['pink', 'ic-workshop'], mail: ['teal', 'ic-mail'], settings: ['blue2', 'ic-settings'],
    shop: ['none', 'ic-shop'], home: ['none', 'ic-home'], inventory: ['green', 'ic-items'] // V1358 C 사용자: 홈도 상점처럼 테두리(박스) 없이
  };
  const PILL_ART = { hearts: H2 + 'ic-heart.png', coins: 'assets/shop-ui-v1452/coin-option-06-bright20.png', tickets: 'assets/ui-approved-v1476/ticket-single.webp' };
  function h2Face(color, ic, lblKey, lblTxt) {
    return '<span class="lane-face lane-face--front lane-face--h2 h2-' + color + '">' +
      '<img class="h2-ic" src="' + H2 + ic + '.png" alt="">' +
      '<span class="h2-lbl"' + (lblKey ? ' data-i18n="' + lblKey + '"' : '') + '>' + lblTxt + '</span><i class="h2-dot" aria-hidden="true"></i></span>';
  }
  function h2Wide(kind, lblKey, lblTxt) { // ✱ = 두더지팡(노랑), 0 = 리듬팡(보라) — 홈에선 두 칸 반씩 넓게
    return '<span class="lane-face lane-face--front lane-face--wide h2w-' + kind + '">' +
      '<img class="h2w-char" src="' + H2 + (kind === 'mole' ? 'char-mole-boy-v1540' : 'char-rhythm-girl-v1540') + '.webp" alt="">' + // V1540 C 사용자: 새 남녀 두더지(야구모자·헤드폰)
      (kind === 'rhythm' ? '<img class="h2w-note" src="' + H2 + 'ic-note.png" alt="">' : '<img class="h2w-note h2w-heart" src="' + H2 + 'ic-heart.png" alt="">') + // V1361 C 사용자: 두더지팡 빈자리 하트(리듬팡 음표 자리와 같음)
      '<span class="h2-lbl h2w-lbl"' + (lblKey ? ' data-i18n="' + lblKey + '"' : '') + '>' + lblTxt + '</span></span>';
  }

  // V1535 C: 애니메이션 클래스 재시작 — offsetWidth 강제 배치 계산 없이 지금 떼고 두 프레임 뒤에 다시 붙인다
  // (한 프레임 뒤면 브라우저가 뗀 상태를 못 봐 재시작이 안 됨).
  function restartClass(el, add, removeOnly) {
    // 클래스 묶음마다 따로 예약(누름 튕김과 반짝임이 같은 예약을 써서 서로 취소하던 문제).
    const key = '_restartRaf_' + add.join('_');
    el.classList.remove.apply(el.classList, add.concat(removeOnly));
    cancelAnimationFrame(el[key]);
    el[key] = requestAnimationFrame(() => { el[key] = requestAnimationFrame(() => el.classList.add.apply(el.classList, add)); });
  }
  function fillFace(btn, f, id, simple) {
    btn.classList.remove('lane-button--flippable', 'is-flipped');
    var faceHtml;
    if (f.nav) {
      btn.classList.add('lane-button--nav');
      if (f.call) btn.classList.add('lane-button--call');
      if (f.action === 'home') btn.classList.add('lane-button--home'); // 홈 버튼만 아이콘 90% 확대(사용자 지정)
      var I = root.FGH && root.FGH.I18N;
      var label = f.noLabel ? '' : (f.i18n && I ? I.t(f.i18n) : f.nav); // 홈 버튼 — 글자 없이 아이콘만(사용자 지정)
      var attr = f.i18n ? ' data-i18n="' + f.i18n + '"' : '';
      faceHtml = '<span class="lane-ico">' + f.svg + '</span><span class="lane-lbl"' + attr + '>' + label + '</span>';
    } else {
      var I18Nlang = root.FGH && root.FGH.I18N && root.FGH.I18N.lang;
      var showKr = f.kr && I18Nlang !== 'en'; // 영어권 키패드 = 한글 자음 없이 영문(ABC/DEF...)만
      faceHtml = '<span class="lane-num">' + f.num + '</span>' +
        '<span class="lane-sub">' + (showKr ? '<span class="lane-kr">' + f.kr + '</span>' : '') +
        (f.en ? '<span class="lane-en">' + f.en + '</span>' : '') + '</span>';
    }
    // 홈 화면 숫자칸(FACES 의 hud 필드) — 평소 숫자 얼굴 ↔ 아이콘을 동전처럼 3D 로 뒤집는
    // .lane-flip 카드로 감싼다. 실제 플레이 중엔 CSS(#game-screen:not(.is-start)
    // .lane-button--flippable .lane-flip)가 항상 숫자 면(back)을 강제해 게임 화면은 그대로다.
    // simple(챕터1~3 숫자패드)는 이 개념 자체가 없음 — 평소 얼굴 그대로.
    var hud = !simple && !f.call && f.hud;
    var HUD_COUNTS = { hearts: 1, coins: 1, tickets: 1 }; // 실시간 카운터 배지가 있는 것만(사용자 지정: 스코어는 배지 없이 글자만)
    if (hud === 'label') {
      // 글자 라벨 버튼(✱="두더지팡", 0="리듬팡") — 숫자 대신 짧은 글자만. action 이 있으면(✱)
      // 탭 시 그 동작, 없으면(0, 아직 미구현) 그냥 표시만.
      btn.classList.add('lane-button--flippable');
      var lbl = f.labelI18n;
      btn.innerHTML =
        '<span class="lane-flip">' +
        '<span class="lane-face lane-face--back lane-face--key">' + faceHtml + '</span>' +
        (f.action === 'lightMode' || f.action === 'rhythm'
          ? h2Wide(f.action === 'rhythm' ? 'rhythm' : 'mole', lbl, lbl && root.FGH && root.FGH.I18N ? root.FGH.I18N.t(lbl) : f.label)
          : '<span class="lane-face lane-face--front"></span>') + // v902: # 칸은 홈에서 없음(시안), 게임 중엔 # 키
        '</span>';
    } else if (hud) {
      // 아이콘은 숫자 자리(왼쪽), 자음/영문 자리(오른쪽, .lane-sub)엔 이 둘 중 하나(사용자 지정):
      //  - 실시간 수량이 있는 것(하트/코인/티켓): 그 수량 숫자만(setHudStat 이 갱신).
      //  - 나머지(스코어/일일/퀘스트/친구/사진보관/설정): 아이콘 설명 글자만 — 원래 숫자는 없음.
      btn.classList.add('lane-button--flippable');
      var I2 = root.FGH && root.FGH.I18N;
      var lblKey2 = HUD_LABEL[hud];
      var lblTxt2 = lblKey2 && I2 ? I2.t(lblKey2) : '';
      // Home balances use an icon and number; the pill itself opens its shop category.
      var frontHtml = HUD_COUNTS[hud]
        ? '<span class="lane-face lane-face--front lane-face--pill"><span class="h2-pill h2-pill--no-plus"><img class="h2-pill-ic" src="' + PILL_ART[hud] + '" alt="">' +
            '<span class="h2-balance-text"><b class="lane-hud-n" data-hud="' + hud + '">0</b></span></span></span>'
        : h2Face(HOME2[hud][0], HOME2[hud][1], lblKey2, lblTxt2);
      btn.innerHTML =
        '<span class="lane-flip">' +
        '<span class="lane-face lane-face--back lane-face--key">' + faceHtml + '</span>' +
        frontHtml +
        '</span>';
    } else if (f.navBack && !simple) {
      // 4열 내비(상점/홈/아이템) — 실제 플레이 중엔 원래 모습(연락처/키패드/최근기록)으로
      // 복귀(사용자 지정: "게임화면은 기존 유지"). 홈 화면에서만 새 기능 아이콘(front).
      btn.classList.add('lane-button--flippable');
      var backLabel = f.navBack.i18n && I ? I.t(f.navBack.i18n) : f.navBack.nav;
      var backAttr = f.navBack.i18n ? ' data-i18n="' + f.navBack.i18n + '"' : '';
      var backFaceHtml = '<span class="lane-ico">' + f.navBack.svg + '</span><span class="lane-lbl"' + backAttr + '>' + backLabel + '</span>';
      btn.innerHTML =
        '<span class="lane-flip">' +
        '<span class="lane-face lane-face--back lane-face--key">' + backFaceHtml + '</span>' +
        h2Face(HOME2[f.action][0], HOME2[f.action][1], f.i18n || 'mole.pad.home', f.i18n && I ? I.t(f.i18n) : (I ? I.t('mole.pad.home') : '홈')) +
        '</span>';
    } else {
      btn.innerHTML = faceHtml;
      if (f.call) btn.insertAdjacentHTML('afterbegin', '<span class="h2-start"><img src="' + H2 + 'ic-start.png" alt=""><img class="h2-play" src="' + H2 + 'start-play.png" alt=""></span>'); // v902: 홈 시작 버튼 그림 / v908: ▶ 따로 툭
    }
    // 유료무기(캐논·황금해머·알리펀치) 다이얼패드 구획선(사용자 지정) — 버튼 자신의 실제 박스(그리드 셀과
    // 정확히 같은 크기)에 꽉 차는 사각 테두리. innerHTML 로 매번 새로 그려지므로 fillFace 안에서 같이 추가
    // (버튼 생성 시·언어 전환 시 다 여기를 거침 — 한 곳에서만 관리).
    // 보더 색은 style.css 가 #game-screen.gs-laneskill 스코프에서만 입힌다(뿅망치·홈 화면은 투명).
    btn.insertAdjacentHTML('beforeend', '<span class="lane-cell-line" aria-hidden="true"></span>');
    // v902: 두더지 칸 표시(hot) — 버튼 그림이 버튼 배경을 덮으므로 맨 위 별도 층에 그린다
    btn.insertAdjacentHTML('beforeend', '<span class="lane-hotfx" aria-hidden="true"></span>');
    // Decorative surface only. Input stays on the full square button element.
    btn.insertAdjacentHTML('beforeend', '<span class="lane-cell-surface" aria-hidden="true"></span>');
    btn.insertAdjacentHTML('beforeend', '<span class="lane-cap-well" aria-hidden="true"></span>');
  }

  // 동전 뒤집기 — 10바퀴 휙 돌고 반 바퀴 더 돌아 반대 면에 착지 (누적 각도). spinChannelsIn() 이 씀.
  const FLIP_SPINS_DEG = 10 * 360 + 180;

  // 챕터1~3 전용 숫자패드 얼굴(9칸: 1~9) — 채널/다이얼 위장·통화버튼 없음(사용자 지정:
  // "통화버튼 불필요, 버튼보드 정사각형으로"). 홈 화면은 항상 기존 16버튼 다이얼러라
  // 시작은 거기서 이미 눌린 뒤이고, 챕터1~3은 뿅망치만이라 통화버튼(스킬슬롯) 자체가 무의미.
  // 기존 다이얼 1~9 버튼의 자음/영문 서브텍스트 그대로 재사용(사용자 지정 — FACES 의
  // 숫자 얼굴 인덱스 0,1,2,4,5,6,8,9,10 이 순서대로 1~9).
  const DIGIT_FACE_IDX = [0, 1, 2, 4, 5, 6, 8, 9, 10];
  function simpleFaces(gridSize) {
    const faces = [];
    for (let i = 0; i < gridSize * gridSize; i++) faces.push(Object.assign({}, FACES[DIGIT_FACE_IDX[i]]));
    return faces;
  }
  function makeKey(id, gridSize, simple, face) {
    const row = Math.floor(id / gridSize), col = id % gridSize;
    const button = document.createElement('button');
    button.className = 'lane-button' + (simple ? ' lane-button--simple' : '');
    button.type = 'button';
    button.dataset.region = String(id);
    button.dataset.boardTile = String(gridSize * gridSize + id);
    button.dataset.tileRole = 'control';
    button.dataset.checkerTone = (row + col + gridSize) % 2 ? 'dark' : 'light';
    button.dataset.edgeTop = String(row === 0);
    button.dataset.edgeBottom = String(row === gridSize - 1);
    button.dataset.edgeLeft = String(col === 0);
    button.dataset.edgeRight = String(col === gridSize - 1);
    fillFace(button, face, id, simple);
    return button;
  }
  function makeSimpleKey(id, label) {
    const button = makeKey(id, 3, true, {num:''});
    button.querySelector('.lane-num').textContent = label;
    return button;
  }

  function create({ buttonBar, gridSize, onCell, onTap, onHomeAction, isHome, simple }) {
    const buttons = [];
    const aiButtons = [], aiActive = new Set();
    let unsubscribeLanguage;
    const aiSpring = [
      { transform: 'translateY(0)', offset: 0 }, { transform: 'translateY(10px)', offset: .2 },
      { transform: 'translateY(10px)', offset: .3 }, { transform: 'translateY(-2.5px)', offset: .6 },
      { transform: 'translateY(1px)', offset: .8 }, { transform: 'translateY(0)', offset: 1 }
    ];
    let aiRaf = 0;
    const keyMap = {};
    const faces = simple ? simpleFaces(gridSize) : FACES;
    const cellCount = gridSize * gridSize; // simple: 숫자칸 9개뿐(정사각형), 통화버튼 없음
    buttonBar.classList.toggle('lane-bar--simple', !!simple); // style.css: gridSize x gridSize 정사각형

    for (let id = 0; id < cellCount; id++) {
      const row = Math.floor(id / gridSize), col = id % gridSize;
      const b = makeKey(id, gridSize, simple, faces[id]);
      if (faces[id].call) b.insertAdjacentHTML('beforeend', '<span class="lane-call-idle" aria-hidden="true"></span>');
      b.addEventListener('contextmenu', (e) => e.preventDefault()); // 길게 눌러도 브라우저 메뉴 안 뜨게
      b.addEventListener('pointerdown', (e) => {
        if (e.target.closest('.lane-item') && (!isHome || !isHome())) {
          clearTimeout(b._capReboundT);
          restartClass(b, ['is-cap-rebound'], []);
          b._capReboundT = setTimeout(() => b.classList.remove('is-cap-rebound'), 240);
        }
      }, true);
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (!isHome || !isHome()) {
          clearTimeout(b._capReboundT);
          restartClass(b, ['is-cap-rebound'], []);
          b._capReboundT = setTimeout(() => b.classList.remove('is-cap-rebound'), 240);
        }
        if (!isHome || !isHome()) {
          b.style.removeProperty('animation');
          b.classList.remove('beat-textgrow');
        }
        if (onTap) onTap(); // 다이얼패드(홈 화면) 전용 탭음 — game.js 가 상황(is-start) 판단
        const bad = onCell(id); // 헛방/폭탄이면 true — 링 색을 빨갛게
        restartClass(b, bad ? ['lane-button--flash', 'lane-button--miss'] : ['lane-button--flash'], ['lane-button--miss']);
        // ⚠️ 이 클래스를 계속 안 지우고 CSS 애니메이션(0.8s)이 끝나는 것만 믿고 있었더니,
        // 홈에서 아이템/홈 버튼 누른 직후 라운드를 시작하면(라운드 전환 때 버튼보드가 다시
        // 지어지는 타이밍과 겹쳐) 그 버튼에 녹색/빨간 링이 남아있는 것처럼 보였다(사용자 지적:
        // "캐논, 황금, 알리펀치 키패드, 최근기록에 녹색" 등, 재현 무기 상관없이 전부 동일 원인).
        // 애니메이션 길이만큼 지나면 클래스 자체를 확실히 떼서 재사용(재생성)돼도 안 남게 한다.
        setTimeout(() => b.classList.remove('lane-button--flash', 'lane-button--miss'), 800);
        // v953: 버튼 색(맞힘 분홍 0.3초·실패 빨강 0.4초)은 짧게 따로 — 숫자·글자는 그대로 보이게 버튼 그림만 바꿈
        tintCell(id, bad);
        // 홈 화면 전용 내비(하트·코인·티켓·스코어·상점·홈·… — FACES 의 action 필드) — 탭하면 그
        // 화면으로 이동. 실제 플레이 중(isHome() false)엔 평범한 숫자 타격 버튼일 뿐이라 무시.
        if (faces[id].action && onHomeAction && (!isHome || isHome())) onHomeAction(faces[id].action);
        // Keep the balance shortcut after removing the separate plus artwork.
        if (onHomeAction && (!isHome || isHome()) && e.target && e.target.closest && e.target.closest('.h2-pill') && !b.querySelector('.h2-pill.is-shop')) {
          root.MoleGame.shopPick = { hearts: 'heart', coins: 'coin', tickets: 'ticket' }[faces[id].hud] || null;
          onHomeAction('shop');
        }
      });
      buttonBar.appendChild(b);
      buttons[id] = b;
      const bit = document.createElement('span');
      bit.className = 'lane-ai-bit'; bit.hidden = true; bit.textContent = '0'; bit.setAttribute('aria-hidden', 'true');
      b.appendChild(bit);
      aiButtons[id] = { button: b, bit, face: b.querySelector('.lane-face--key') || b, animations: null, start: 0, digit: '0' };
      if (!simple) {
        const krow = KEY_GRID[row];
        if (krow && krow[col]) keyMap[krow[col]] = id;
      }
    }

    function onKey(e) {
      if (e.repeat || e.isComposing || typeof e.key !== 'string') return;
      const target = e.target;
      if (target && (target.isContentEditable || target.closest && target.closest('input,textarea,select,[role="textbox"]'))) return;
      const id = keyMap[e.key.toLowerCase()];
      if (id !== undefined) onCell(id);
    }
    window.addEventListener('keydown', onKey);

    function animateAiButtons(now) {
      aiRaf = 0;
      aiActive.forEach((entry) => {
        const elapsed = now - entry.start;
        if (elapsed >= 220) {
          entry.bit.hidden = true; entry.button.classList.remove('is-ai-bit'); aiActive.delete(entry);
          return;
        }
        const digit = String(Math.floor(elapsed / 55) % 2);
        if (digit !== entry.digit) { entry.bit.textContent = digit; entry.digit = digit; }
      });
      if (aiActive.size) aiRaf = requestAnimationFrame(animateAiButtons);
    }
    function tintCell(id, bad) {
      const b = buttons[id];
      if (!b) return;
      clearTimeout(b._tintT);
      b.classList.remove('is-tint-hit', 'is-tint-miss');
      b.classList.add(bad ? 'is-tint-miss' : 'is-tint-hit');
      const shade = b.querySelector('.lane-quake-shade');
      if (shade && !bad) shade.classList.add('is-kill');
      b._tintT = setTimeout(() => b.classList.remove('is-tint-hit', 'is-tint-miss'), bad ? 400 : 300);
    }

    function flashAi(id, bad) {
      tintCell(id, bad);
      const entry = aiButtons[id];
      if (!entry) return;
      try {
        if (!entry.animations) {
          // Animate motion only so automatic taps do not repaint the key shadow every frame.
          entry.animations = [
            entry.face.animate(aiSpring, { duration: 220, easing: 'linear', pseudoElement: '::before' }),
            entry.bit.animate(aiSpring, { duration: 220, easing: 'linear' })
          ];
        }
        entry.animations.forEach((animation) => { animation.currentTime = 0; animation.play(); });
      } catch (e) { /* Cosmetic animation must not interrupt an automatic hit. */ }
      entry.start = performance.now(); entry.digit = '0'; entry.bit.textContent = '0'; entry.bit.hidden = false;
      entry.button.classList.add('is-ai-bit'); aiActive.add(entry);
      if (!aiRaf) aiRaf = requestAnimationFrame(animateAiButtons);
    }

    // safe = 알리 판취 무적 중 안전해진 동물(사용자 지정: 파랑 대신 노랑 하이라이트).
    function setCellHot(id, hot, safe) {
      const b = buttons[id];
      if (!b) return;
      b.classList.toggle('lane-button--hot', !!hot && !safe);
      b.classList.toggle('lane-button--hot-safe', !!hot && !!safe);
    }

    // 홈 화면 네비(더보기 기능) — 눌러서 진입한 화면에 대응하는 버튼만 확대·유지(사용자 지정,
    // 애니팡 하단 네비 참고), 홈으로 돌아오면 원위치. action 없으면(null) 전부 해제.
    function setActiveNav(action) {
      if (buttonBar) buttonBar.dataset.nav = action || ''; // V1357 C: 홈 화면 상태(home/mail/settings/shop/inventory…)를 CSS 로 — 박스 투명·시작버튼 투명
      buttons.forEach((b, id) => {
        if (!b) return;
        b.classList.toggle('lane-button--nav-active', !!action && FACES[id] && FACES[id].action === action);
      });
    }

    function setGameTextless(enabled) {
      buttons.forEach((b) => {
        if (!b) return;
        if (enabled) {
          if (b._removedGameText) return;
          b._removedGameText = [];
          Array.from(b.querySelectorAll('.lane-sub, .lane-lbl')).forEach((node) => {
            const parent = node.parentNode;
            const next = node.nextSibling;
            parent.removeChild(node);
            b._removedGameText.push({ node, parent, next });
          });
          return;
        }
        (b._removedGameText || []).forEach(({ node, parent, next }) => {
          if (!parent.isConnected || !b.contains(parent)) return;
          parent.insertBefore(node, next && next.parentNode === parent ? next : null);
        });
        delete b._removedGameText;
      });
    }

    // 폭탄 든 두더지가 올라온 구멍의 버튼에 반투명 폭탄 이모지(글로우 포함) 표시 — 사용자 지정.
    // kind: 'normal'|'strong'|null(없으면 표시 안 함/제거).
    function setBombIndicator(id, kind) {
      const b = buttons[id];
      if (!b) return;
      let ind = b.querySelector('.lane-bomb-indicator');
      b.classList.toggle('lane-button--bomb', !!kind); // v951: 폭탄 칸 = 버튼 빨강
      b.classList.toggle('lane-button--bomb-strong', kind === 'strong');
      if (!kind) { if (ind) ind.remove(); return; }
      if (!ind) {
        ind = document.createElement('span');
        ind.className = 'lane-bomb-indicator';
        const symbol = document.createElement('span');
        symbol.className = 'lane-bomb-symbol';
        symbol.textContent = '💣';
        ind.appendChild(symbol);
        ind.setAttribute('aria-hidden', 'true');
        b.appendChild(ind);
      }
      ind.classList.toggle('lane-bomb-indicator--strong', kind === 'strong');
      ind.classList.toggle('lane-bomb-indicator--normal', kind !== 'strong');
    }

    // 홈 화면 하트·코인·티켓·스코어 카운터 갱신 (FACES 의 hud 필드로 그 버튼을 찾는다).
    // 카운터 없는 hud(daily/quest/profile/locker)는 그 버튼에 .lane-hud-n 이 없어 조용히 무시.
    function setHudStat(kind, value) {
      const b = faces.findIndex((f) => f && f.hud === kind);
      const el = b > -1 && buttons[b] && buttons[b].querySelector('.lane-hud-n');
      if (el) { el.textContent = String(value); fitHomeBalances(); }
    }

    const balanceMeasure = document.createElement('canvas').getContext('2d');
    function fitHomeBalances() {
      if (isHome && !isHome()) return; // V1534 C: 게임 중엔 홈 재화 숫자가 안 보이므로 크기 맞춤 생략(버벅임 감소)
      const labels = Array.from(buttons).flatMap(button => Array.from(button.querySelectorAll('.h2-balance-text .lane-hud-n')));
      const ticket = labels.find(label => label.dataset.hud === 'tickets');
      const host = ticket && ticket.closest('.h2-balance-text');
      if (!host || !host.clientWidth || !host.clientHeight || !balanceMeasure) return;
      const style = getComputedStyle(ticket), size = Math.min(26, host.clientHeight * .85);
      balanceMeasure.font = style.fontWeight + ' ' + size + 'px ' + style.fontFamily;
      const width = balanceMeasure.measureText(ticket.textContent).width;
      const fontSize = Math.floor(Math.min(size, width ? size * host.clientWidth / width : size) * 10) / 10 + 'px';
      labels.forEach(label => { label.style.fontSize = fontSize; });
    }
    root.addEventListener('resize', fitHomeBalances);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitHomeBalances);

    // 대포 연사: 그 버튼 링 플래시를 골드로 재발동 (자동샷마다 호출 → 3연속 펄스).
    function flashBurst(id) {
      const b = buttons[id];
      if (!b) return;
      b.classList.remove('lane-button--flash', 'lane-button--miss');
      void b.offsetWidth;
      b.classList.add('lane-button--flash', 'lane-button--burst');
      setTimeout(() => b.classList.remove('lane-button--burst', 'lane-button--flash'), 800); // 링 애니(0.8s) 끝나면 뗀다
    }

    const quakeLights = new Map();
    function clearQuakeLight(id) {
      const light = quakeLights.get(id);
      if (!light) return;
      clearTimeout(light.timer);
      light.shake?.cancel();
      light.glow.remove();
      quakeLights.delete(id);
    }

    function clearQuakeLights() { quakeLights.forEach((_, id) => clearQuakeLight(id)); }

    function flashQuakeLight(id, shakeOrigin) {
      const button = buttons[id];
      if (!button) return;
      const previous = quakeLights.get(id);
      if (previous) {
        clearTimeout(previous.timer);
        previous.glow.remove();
        if (shakeOrigin) previous.shake?.cancel();
      }
      const glow = document.createElement('span');
      glow.className = 'lane-quake-origin';
      glow.setAttribute('aria-hidden', 'true');
      button.appendChild(glow);
      // Move only this key. The button bar also contains the lower fever board.
      const shake = shakeOrigin && !root.matchMedia('(prefers-reduced-motion: reduce)').matches ? button.animate?.([
        { translate: '0 0' }, { translate: '-6px 0' }, { translate: '5px 0' },
        { translate: '-3px 0' }, { translate: '2px 0' }, { translate: '0 0' },
      ], { duration: 340, easing: 'ease-out' }) : previous?.shake;
      quakeLights.set(id, { glow, shake, timer: setTimeout(() => clearQuakeLight(id), 420) });
    }

    // 지진 범위의 버튼을 잠깐 표시하고 처치된 칸에는 기존 타격 색을 사용한다.
    function flashQuakeArea(areaIds, killedIds, shakeId) {
      const kill = new Set(killedIds || []);
      (areaIds || []).forEach((id) => {
        const b = buttons[id];
        if (!b) return;
        if (shakeId !== undefined) flashQuakeLight(id, id === shakeId);
        const previous = b.querySelector('.lane-quake-shade');
        clearTimeout(previous?._removeT);
        previous?.remove();
        const sh = document.createElement('span');
        sh.className = 'lane-quake-shade is-on';
        sh.classList.toggle('is-kill', kill.has(id) || !!previous?.classList.contains('is-kill') || b.classList.contains('is-tint-hit'));
        b.appendChild(sh);
        // v975(사용자 지정): 처치 칸 = 흰 덮개 대신 다른 무기처럼 분홍 버튼(맞힘 0.3초)
        if (kill.has(id)) tintCell(id, false);
        sh._removeT = setTimeout(() => sh.remove(), 640);
      });
    }

    function clearRoundFeedback() {
      cancelAnimationFrame(aiRaf); aiRaf = 0; aiActive.clear();
      aiButtons.forEach((entry) => {
        entry.animations?.forEach(animation => animation.cancel());
        entry.bit.hidden = true;
        entry.button.classList.remove('is-ai-bit', 'is-tint-hit', 'is-tint-miss');
        clearTimeout(entry.button._tintT);
        const shade = entry.button.querySelector('.lane-quake-shade');
        if (shade) { clearTimeout(shade._removeT); shade.remove(); }
      });
      clearQuakeLights();
    }

    function clear() {
      clearRoundFeedback();
      unsubscribeLanguage?.();
      window.removeEventListener('keydown', onKey);
      root.removeEventListener('resize', fitHomeBalances);
      buttons.forEach(b => b.remove());
      buttons.length = 0;
    }

    // 홈→게임 진입 연출: 채널(유튜브 아이콘)로 설정된 버튼을 10바퀴 휙 돌려 숫자 버튼 얼굴로 바꾼다.
    // 게임 화면엔 키 버튼만 있어야 해서 채널 얼굴은 늘 숫자 쪽으로 고정되는데(style.css 고정 규칙),
    // 원래 전환이 즉시 스냅이라 "아이콘이 그냥 사라짐". .lane-flip--spinning 이 붙은 동안만 그
    // 고정 규칙을 비켜주고(style.css), 여기서 인라인으로 회전을 굴린다. 시크릿 복구 연출과 같은 느낌.
    // ⚠️버튼보드(buttonBar) 자체를 통째로 돌리는 연출은 홈 복귀·화면 전환 경로에서는 삭제됨
    // (사용자 지정 — 아래 버튼보드는 책장 넘기듯 보이면 안 되고 항시 고정). 단, 라운드1(simple,
    // 채널 뒤집기 카드 자체가 없어 개별 버튼 회전이 불가능한 유일한 경우)의 "게임 진입" 연출로는
    // 다시 요청됨(사용자 지정: "1라운드는 버튼 보드 10회전 시켜야하는데") — 여기 진입 시점에만.
    function spinChannelsIn() {
      if (simple) {
        if (!buttonBar) return;
        buttonBar.style.transition = 'none';
        buttonBar.style.transform = 'perspective(1200px) rotateY(0deg)';
        void buttonBar.offsetWidth;
        buttonBar.style.transition = 'transform 0.9s cubic-bezier(.2, .7, .3, 1)';
        buttonBar.style.transform = 'perspective(1200px) rotateY(3600deg)';
        setTimeout(() => { buttonBar.style.transition = ''; buttonBar.style.transform = ''; }, 950);
        return;
      }
      buttons.forEach((b) => {
        if (!b || !b.classList.contains('lane-button--flippable')) return;
        const flip = b.querySelector('.lane-flip');
        if (!flip) return;
        flip.style.transition = 'none';
        flip.style.transform = 'rotateY(0deg)';        // 아이콘 면에서 출발
        flip.classList.add('lane-flip--spinning');
        void flip.offsetWidth;                          // 시작점 확정(리플로우)
        flip.style.transition = 'transform 0.9s cubic-bezier(.2, .7, .3, 1)';
        flip.style.transform = 'rotateY(' + FLIP_SPINS_DEG + 'deg)';  // 10.5바퀴 → 숫자 면
        setTimeout(function () {
          flip.classList.remove('lane-flip--spinning'); // 이후 고정 규칙이 rotateY(180deg)로 잡음 (3780 ≡ 180, 점프 없음)
          flip.style.transition = '';
          flip.style.transform = '';
        }, 950);
      });
      // v952(사용자 지정): 뿅망치일 때 통화 칸도 같이 회전 — 이제 게임 중 통화 칸이 다른 칸과 같은 파란 버튼이라(v951)
      // 버튼째 돌려도 앞뒤가 같은 파랑. 스킬 무기(gs-laneskill)일 땐 스킬 슬롯이라 그대로 둠.
      const gs = document.getElementById('game-screen');
      const call = buttonBar && buttonBar.querySelector('.lane-button--call');
      if (call && call.animate && !(gs && gs.classList.contains('gs-laneskill'))) {
        call.animate([{ transform: 'perspective(600px) rotateY(0deg)' }, { transform: 'perspective(600px) rotateY(3600deg)' }], // 10바퀴(끝에서 앞면 그대로 — 반 바퀴 더 돌면 뒤집힌 글자로 멈췄다 튐)
          { duration: 900, easing: 'cubic-bezier(.2, .7, .3, 1)' });
      }
      // ⚠️통화 버튼·알리펀치 별표 버튼 자체를 통째로 돌리던 연출은 삭제됨(사용자 지정 —
      // 버튼 element 전체를 돌리면 그 버튼 고유 배경색(초록/빨강)이 회전 중 그대로 드러나
      // "녹색·빨간색이 보인다"/"안 나오는 버튼도 있다"처럼 무기별로 들쭉날쭉해 보였음).
      // 다른 버튼들과 마찬가지로 내용물만 도는 .lane-flip 카드가 없어 배경색이 함께 돌았던 것 —
      // 새 래퍼 없이는 깔끔히 못 고쳐 그냥 무연출로 전환(위 buttons.forEach 의 일반 버튼들과 통일).
    }

    // 언어 바뀌면(설정에서 즉시, ko↔en) 숫자키 자음 라벨도 다시 그린다 — 안 그러면 fillFace 는
    // 버튼 생성 시점 한 번뿐이라 en 으로 바꿔도 이미 그려진 ㄱㅋ/ㄴ 같은 한글 라벨이 안 지워짐.
    var I = root.FGH && root.FGH.I18N;
    if (I && I.onChange && !simple) { // simple(숫자만) 모드는 언어별 서브텍스트가 없어 다시 그릴 게 없음
      unsubscribeLanguage = I.onChange(function () {
        faces.forEach(function (f, id) {
          if (!f.num || !buttons[id]) return;
          // V1405 C 버그: 언어 다시 그리기가 ✱ 버튼(킹 판취 왼쪽 스킬 칸)을 통째로 다시 써서 스킬 칸이 사라졌다 — 스킬 칸 노드는 살려서 다시 붙임
          const keep = buttons[id].querySelector('.lane-items');
          // Language redraw replaces the face DOM. Keep the live AI overlay and
          // retarget its animation; otherwise a hit hides the label while its
          // replacement digit is rendered into a detached span.
          const entry = aiButtons[id];
          if (entry.animations) entry.animations.forEach((animation) => animation.cancel());
          entry.animations = null;
          aiActive.delete(entry);
          entry.bit.hidden = true;
          buttons[id].classList.remove('is-ai-bit');
          fillFace(buttons[id], f, id, simple);
          if (keep) buttons[id].appendChild(keep);
          buttons[id].appendChild(entry.bit);
          entry.face = buttons[id].querySelector('.lane-face--key') || buttons[id];
        });
      });
    }

    // Flip only the button board. The midpoint swaps its button/hole faces.
    var SPIN_BLANK_MS = 900;
    function spinBoardBlank(toBlank, onComplete, opts) {
      if (!buttonBar) { if (onComplete) onComplete(); return; }
      var durationMs = (opts && opts.durationMs) || SPIN_BLANK_MS, half = durationMs / 2;
      var scoreboard = document.getElementById('fever-scoreboard');
      // 사용자: 피버 진입 때 아래 화면이 흐림 — 입체 회전(위쪽 잘림·글자 흐려짐) 대신 가로로만 접었다 폄
      var fold = function (from, to, ease) { buttonBar.style.transition = 'none'; buttonBar.style.transform = 'scaleX(' + from + ')'; void buttonBar.offsetWidth; buttonBar.style.transition = 'transform ' + (half / 1000) + 's ' + ease; buttonBar.style.transform = 'scaleX(' + to + ')'; };
      fold(1, 0, 'cubic-bezier(.5, 0, .9, .5)');
      setTimeout(function () {
        if (opts && opts.isCurrent && !opts.isCurrent()) return;
        if (scoreboard) scoreboard.hidden = true;
        Array.prototype.forEach.call(buttonBar.querySelectorAll('.lane-button'), function (b) {
          b.style.visibility = toBlank ? 'hidden' : '';
        });
        if (opts && opts.onMidpoint) opts.onMidpoint();
        fold(0, 1, 'cubic-bezier(.1, .6, .4, 1)');
      }, durationMs / 2); // 완전히 접힌 순간에 얼굴 전환 — 바뀌는 것이 안 보이게
      setTimeout(function () {
        if (opts && opts.isCurrent && !opts.isCurrent()) return;
        buttonBar.style.transition = '';
        buttonBar.style.transform = '';
        if (onComplete) onComplete();
      }, durationMs + 50);
    }
    function setFeverScoreboard(comboVal, secondsLeft) {
      var c = document.getElementById('fever-sb-combo');
      var t = document.getElementById('fever-sb-time');
      if (c) c.textContent = String(comboVal);
      if (t) t.textContent = String(Math.max(0, Math.ceil(secondsLeft)));
    }

    return { setCellHot, setBombIndicator, setHudStat, flashBurst, clearRoundFeedback, flashQuakeArea, flashQuakeHit: id => tintCell(id, false), flashAi, setActiveNav, setGameTextless, clear, spinChannelsIn, spinBoardBlank, setFeverScoreboard };
  }

  const api = { create, makeSimpleKey };
  if (root) { root.MoleGame = root.MoleGame || {}; root.MoleGame.LaneControls = api; }
})(typeof window !== 'undefined' ? window : null);
