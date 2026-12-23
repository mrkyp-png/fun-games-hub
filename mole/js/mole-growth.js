/* V2218 C 사용자: 광장 두더지 다마고치 — 레벨(1~100)로 몸이 자람.
   경험치: 하루 첫 접속 +100, 게임 한 판 +30, 그날 처음 하는 게임 종류 +50, 어디서든 광고를 보면 +30(무제한). V2264 C 사용자: 현금 구매 경험치 없음 — 레벨은 놀아서 올림.
   다음 레벨 필요 = 240 + 레벨×36 (접속+게임만 하면 약 1년에 Lv100). Lv50 = 원래 광장 두더지 모습. 겨드랑이털 Lv50부터. */
(function (root) {
  'use strict';
  const MG = root.MoleGame = root.MoleGame || {};
  const KEY = 'mole.growth.v1', MAX = 100;
  const need = (lv) => 240 + 36 * lv;
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  function read() { let s = null; try { s = JSON.parse(root.localStorage.getItem(KEY) || 'null'); } catch (_) {} s = s && typeof s === 'object' ? s : {}; return { lv: Math.min(MAX, Math.max(1, s.lv | 0 || 1)), exp: Math.max(0, +s.exp || 0), sex: s.sex === 'f' ? 'f' : 'm', day: s.day || '', played: Array.isArray(s.played) ? s.played : [], loginDay: s.loginDay || '', pending: s.pending | 0, name: typeof s.name === 'string' ? s.name.slice(0, 10) : '', nameAt: +s.nameAt || 0 }; }
  let st = read();
  function save() { try { root.localStorage.setItem(KEY, JSON.stringify(st)); } catch (_) {} }
  function newDay() { const d = today(); if (st.day !== d) { st.day = d; st.played = []; } }
  /* 경험치 더하기 */
  function add(amount, why) {
    newDay();
    const from = st.lv; const gain = Math.round(amount);
    if (st.lv >= MAX) { save(); return 0; }
    st.exp += gain;
    while (st.lv < MAX && st.exp >= need(st.lv)) { st.exp -= need(st.lv); st.lv++; }
    if (st.lv >= MAX) st.exp = 0;
    if (Math.floor(st.lv / 10) > Math.floor(from / 10)) st.pending = Math.floor(st.lv / 10) * 10; /* 10레벨 연출은 광장에서 보여 줌 */
    save();
    rewards();
    root.dispatchEvent(new CustomEvent('mole-growth', { detail: { from, to: st.lv, gain, why } }));
    return gain;
  }
  /* V2219 C 사용자: Lv50 팡팡 캐논, Lv75 골드 묠니르, Lv100 돌주먹 — 우편함으로 한 번씩(같은 id 는 다시 안 보냄) */
  /* V2268 C 사용자: 레벨 창에 영어 적용 — 언어 설정을 바꾸면 refresh 때 함께 바뀜 */
  const t = (ko, en) => root.FGH?.Settings?.get('lang') === 'en' ? en : ko;
  const REWARDS = [[50, 'cannon', '팡팡 캐논', 'Pang Pang Cannon'], [75, 'goldhammer', '골드 묠니르', 'Gold Mjolnir'], [100, 'alipunch', '돌주먹', 'Stone Fist']];
  function rewards() {
    const M = MG.Mailbox; if (!M || !M.send) return;
    for (const [lv, id, name, nameEn] of REWARDS) if (st.lv >= lv) M.send({ id: 'growth-lv' + lv + '-' + id, title: t('광장 두더지 Lv ' + lv + ' 달성!', 'Plaza Mole reached Lv ' + lv + '!'), description: t('레벨 ' + lv + ' 달성 선물로 ' + name + '을(를) 드려요.', 'Here is your Lv ' + lv + ' gift: ' + nameEn + '.'), mailType: 'system', rewardType: 'item', rewardAmount: 1, rewardItem: { kind: 'weapon', id } });
  }
  function login() { newDay(); if (st.loginDay === st.day) return 0; st.loginDay = st.day; return add(100, 'login'); }
  function gamePlayed(kind) { newDay(); let a = 30; if (kind && !st.played.includes(kind)) { st.played.push(kind); a += 50; } return add(a, 'game'); }
  /* V2243 C 사용자: 출시 전 시험용 — 작은 +10 = 10레벨 오름, 초기화 = Lv1. 출시 때 PRE_RELEASE = false */
  const PRE_RELEASE = true;
  function testLevels(n) { newDay(); let a = -st.exp; for (let l = st.lv; l < Math.min(MAX, st.lv + n); l++) a += need(l); return add(Math.max(0, a), 'test'); }
  function testReset() { st.lv = 1; st.exp = 0; st.pending = 0; save(); root.dispatchEvent(new CustomEvent('mole-growth', { detail: { from: 1, to: 1, gain: 0, why: 'reset' } })); }
  /* 상점·일일 선물 등 어디서든 광고를 끝까지 보면 ads.js 가 부름 */
  function adWatched() { return add(30, 'ad'); }
  function testOverride() { const q = new URLSearchParams(root.location.search), g = +q.get('growth'); return g ? { stage: g, sex: q.get('sex') === 'f' ? 'f' : 'm' } : null; }
  /* 레벨 → 체형 단계(1~10): Lv1=1, Lv50=5, Lv100=10 — 매 레벨 조금씩 */
  function stageOf(lv) { return lv <= 50 ? 1 + (lv - 1) / 49 * 4 : 5 + (lv - 50) / 10; }
  function current() { const t = testOverride(); return t || { stage: stageOf(st.lv), sex: st.sex }; }

  /* 체형: 뼈 크기·위치를 원래 값에서 다시 계산(모델 노드 + 동작 트랙 둘 다) — review/plaza-mole-growth-viewer.html 시안과 같은 값 */
  const ORIG = new WeakMap();
  function shape(model, rig, stage, female) {
    const g = model.json, at = (nm) => g.nodes.findIndex((n) => n.name === nm), lerp = (a, b, t) => a + (b - a) * t;
    let o = ORIG.get(rig);
    if (!o) { o = { nodes: g.nodes.map((n) => ({ t: n.translation && n.translation.slice(), s: n.scale && n.scale.slice() })), tracks: new Map() }; for (const a of rig.animations) for (const tr of a.tracks) if (tr.path !== 'rotation') o.tracks.set(tr, tr.values); ORIG.set(rig, o); }
    g.nodes.forEach((n, i) => { const b = o.nodes[i]; if (b.t) n.translation = b.t.slice(); else delete n.translation; if (b.s) n.scale = b.s.slice(); else delete n.scale; });
    for (const [tr, v] of o.tracks) tr.values = v;
    const each = (i, path, fn) => { if (i < 0) return; const n = g.nodes[i]; n[path] = fn(n[path] || (path === 'scale' ? [1, 1, 1] : [0, 0, 0])); for (const a of rig.animations) for (const tr of a.tracks) if (tr.node === i && tr.path === path) { const v = new Float32Array(tr.values); for (let j = 0; j < v.length; j += 3) { const r = fn([v[j], v[j + 1], v[j + 2]]); v[j] = r[0]; v[j + 1] = r[1]; v[j + 2] = r[2]; } tr.values = v; } };
    const grow = (nm, k) => { const kk = Array.isArray(k) ? k : [k, k, k]; each(at(nm), 'scale', (p) => p.map((x, j) => x * kk[j])); }, move = (nm, fn) => each(at(nm), 'translation', fn);
    if (stage <= 5) { const t = (stage - 1) / 4; grow('Root', lerp(.58, 1, t)); grow('Head', [lerp(1.04, 1, t), lerp(1.18, 1, t), lerp(1.04, 1, t)]); for (const s of ['L', 'R']) { grow('UpperArm.' + s, lerp(.75, 1, t)); grow('Foot.' + s, lerp(.85, 1, t)); } }
    else { const t = (stage - 5) / 5 * .6, by = lerp(1, 1.05, t), bx = lerp(1, .92, t), h = lerp(1, .9, t); grow('Root', lerp(1, 1.3, t)); grow('Body', [bx, by, bx]); grow('Head', [h / bx, h / by, h / bx]); for (const s of ['L', 'R']) { grow('UpperArm.' + s, lerp(1, 1.12, t)); grow('Foot.' + s, lerp(1, 1.1, t)); } }
    if (stage < 5) for (const s of ['L', 'R']) move('UpperArm.' + s, (p) => [p[0] * lerp(1.2, 1, (stage - 1) / 4), p[1], p[2]]);
    if (stage > 5) { const t = (stage - 5) / 5 * .6, armK = lerp(1, 1.35, t), leg = lerp(0, .6, t), k = (.455 + leg) / .455;
      for (const s of ['L', 'R']) { const hi = at('Hand.' + s); if (hi < 0) continue; const h0 = g.nodes[hi].translation.slice(); move('ArmLow.' + s, (p) => p.map((x, j) => x + h0[j] * (armK - 1))); move('Forearm.' + s, (p) => p.map((x) => x * armK)); move('Hand.' + s, (p) => p.map((x) => x * armK)); }
      move('Body', (p) => [p[0], p[1] + leg, p[2]]); for (const s of ['L', 'R']) { move('Thigh.' + s, (p) => [p[0] * lerp(1, .72, t), p[1] + leg, p[2]]); move('Calf.' + s, (p) => p.map((x) => x * k)); move('Foot.' + s, (p) => p.map((x) => x * k)); } }
    /* 사용자: Lv50부터 남자 = 상체 큰 체형(어깨 넓게·허리 날씬하게), Lv100에서 최대 */
    /* 사용자: 더 근육질로 과하게 → 가슴 넓게(몸통 가로), 팔 굵게, 허리는 더 가늘게(머리는 원래 폭 유지) */
    if (!female && stage > 5) { const m = (stage - 5) / 5, cx = lerp(1, 1.1, m), cz = lerp(1, 1.06, m); grow('Body', [cx, 1, cz]); grow('Head', [1 / cx, 1, 1 / cz]); /* 사용자: Lv100 너무 과함 → 줄임, 팔뚝 얇게. V2246 C 사용자: 허리가 쑥 들어가 여자 몸매 같음 → 허리 줄이기(Waist) 없앰, 허리도 가슴과 같이 */
      /* V2251 C 사용자: 팔 굵기 조금 줄임(굵기 1.1 → 1.04, 길이 1.05 그대로) */
      for (const s of ['L', 'R']) { move('UpperArm.' + s, (p) => [p[0] * lerp(1, 1.08, m), p[1], p[2]]); move('Armpit.' + s, (p) => [p[0] * lerp(1, 1.08, m), p[1], p[2]]); grow('UpperArm.' + s, [lerp(1, 1.04, m), lerp(1, 1.05, m), lerp(1, 1.04, m)]); } }
    if (female) { const f = Math.min(1, (stage - 1) / 4); for (const s of ['L', 'R']) { move('UpperArm.' + s, (p) => [p[0] * lerp(1, .9, f), p[1], p[2]]); grow('UpperArm.' + s, lerp(1, .9, f)); grow('Hand.' + s, lerp(1, .92, f)); grow('Foot.' + s, .88); move('Thigh.' + s, (p) => [p[0] * 1.12, p[1], p[2]]); } grow('Head', 1.06); grow('Waist', [.8, 1, .8]); if (stage > 5) grow('Root', lerp(1, .95, (stage - 5) / 5)); }
  }

  /* ── 화면: 광장 왼쪽 위 레벨 표시 · 레벨 창 · 10레벨 성장 연출 ── */
  const CSS = `
.mg-badge{position:absolute;left:12px;top:calc(env(safe-area-inset-top,0px) + 58px);z-index:6;display:flex;align-items:center;gap:6px;padding:4px 10px 4px 4px;border:0;border-radius:22px;background:rgba(255,255,255,.55);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);box-shadow:0 1px 3px rgba(0,0,0,.2);font-family:inherit;cursor:pointer}
.mg-num{width:38px;height:38px;border-radius:50%;background:linear-gradient(#ffd85a,#f0a81c);border:2px solid #fff;box-shadow:0 2px 0 #c07a10;color:#7a3e00;font-weight:900;font-size:13px;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1}
.mg-num small{font-size:9px}
.mg-bar{position:relative;height:12px;border-radius:7px;background:#e9dcc0;box-shadow:inset 0 1px 2px rgba(0,0,0,.25);overflow:hidden}
.mg-bar i{position:absolute;left:0;top:0;bottom:0;border-radius:7px;background:linear-gradient(#8ee36b,#45b52f)}
.mg-badge .mg-bar{width:92px}.mg-badge .mg-t{font-size:10px;font-weight:800;color:#5a3a10;margin-top:2px;text-align:left}
.mg-pop[hidden],.mg-fx[hidden],.mg-badge[hidden]{display:none!important}
.mg-pop{position:absolute;inset:0;z-index:40;background:rgba(20,30,50,.45);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)}
.mg-win{position:absolute;left:11px;right:11px;top:50%;transform:translateY(-50%);max-height:calc(100% - 24px);overflow-y:auto;overflow-x:hidden;box-sizing:border-box;border-radius:24px;background:#fff6df;border:7px solid #d6ad63;box-shadow:inset 0 0 0 3px #f3e2bb,0 6px 18px rgba(0,0,0,.35);padding:14px 14px 16px;color:#6b3f12;font-weight:800}
.mg-title{display:block;margin:2px auto 10px;padding:0 4px;font:inherit;font-size:22px;font-weight:900;text-align:center;color:inherit;background:none;border:0;cursor:pointer}
.mg-wait{margin:-6px 0 8px;text-align:center;font-size:13px;font-weight:800;color:#b5532a}
.mg-wait[hidden]{display:none!important}
.mg-title .pen{font-size:14px;opacity:.55;margin-left:6px;vertical-align:middle}
.mg-name{display:block;margin:0 auto 10px;width:62%;box-sizing:border-box;font:inherit;font-size:20px;font-weight:900;text-align:center;color:#3c2a12;background:#fff;border:3px solid #d6ad63;border-radius:12px;padding:3px 8px;outline:none}
.mg-top{display:flex;gap:12px}
.mg-win{transition:opacity .12s}.mg-pop.mg-loading .mg-win{opacity:0}/* 사용자: 창 열 때 두더지·액자·무기 모두 동시에 */
.mg-pic{flex:none;width:130px;display:flex;flex-direction:column;align-items:center;gap:4px;position:relative}
/* 사용자: 액자 뒤 빛나는 회전 효과 — 티어 색 빛줄기가 천천히 돎 */
/* 사용자: 빛은 액자 안에서 회전 */.mg-rbox{position:absolute;inset:0;overflow:hidden;pointer-events:none;-webkit-mask:var(--lm) center/100% 100% no-repeat;mask:var(--lm) center/100% 100% no-repeat}/* 사용자: 안쪽 사각 테두리 안만, 위 장식 돌출부 제외 — 액자 그림에서 찾은 가림 그림 */.mg-ray{position:absolute;left:50%;top:50%;width:220px;height:220px;margin:-110px 0 0 -110px;background:radial-gradient(circle closest-side,rgba(255,255,255,.55) 0 18%,transparent 70%),repeating-conic-gradient(rgba(255,255,255,.42) 0deg 8deg,transparent 8deg 22.5deg);-webkit-mask:radial-gradient(circle closest-side,#000 25%,rgba(0,0,0,.35) 100%);mask:radial-gradient(circle closest-side,#000 25%,rgba(0,0,0,.35) 100%);animation:mgSpin 10s linear infinite}.mg-frame img{position:relative}
.mg-pic>.mg-frame,.mg-pic>b{position:relative;z-index:1}
.mg-frame{width:130px;height:150px;border-radius:12px;background:url('assets/growth-v2223/frame-bronze.webp') center/100% 100%;/* 사용자: 티어 액자(클레이·이미지젠) */display:flex;align-items:flex-end;justify-content:center;overflow:hidden}
.mg-frame img{width:112px;height:134px;object-fit:contain;margin-bottom:7px}
.mg-frame{position:relative}.mg-wm .king-glove{margin:0 -7px}/* 사용자: 돌주먹 좌우 간격 줄임 */.mg-frame canvas{filter:brightness(1.12) saturate(1.1);/* 사용자: 두더지 밝게 */position:absolute;left:9px;bottom:7px;width:112px;height:134px;visibility:hidden}.mg-frame.live canvas{visibility:visible}.mg-frame.live img{visibility:hidden}
.mg-pic b{font-size:20px;font-weight:900;color:#7a3e00;background:linear-gradient(#ffd85a,#f0a81c);border:2px solid #fff;border-radius:14px;padding:1px 16px;box-shadow:0 2px 0 #c07a10}
.mg-info{flex:1;display:flex;flex-direction:column;gap:8px;min-width:0}
.mg-stage{font-size:15px;font-weight:900}.mg-small{font-size:12px;color:#8a6a40}
.mg-info .mg-bar{height:16px}.mg-nums{display:flex;justify-content:space-between;font-size:12px}
.mg-steps{display:flex;justify-content:space-between;align-items:center;margin:10px 2px 2px}
.mg-st{width:22px;height:22px;border-radius:50%;background:#fff;border:2.5px solid #d6ad63;font-size:9px;font-weight:900;color:#8a6a40;display:flex;align-items:center;justify-content:center}
.mg-st.on{background:#45b52f;border-color:#fff;color:#fff}.mg-st.big{width:30px;height:30px;font-size:10px}.mg-st.big:not(.on){background:#ffd85a;border-color:#fff;color:#7a3e00}
.mg-sec{font-size:15px;font-weight:900;margin:8px 0 4px}
.mg-row{display:flex;align-items:center;justify-content:space-between;background:#fffaf0;border:2px solid #ead2a0;border-radius:12px;padding:5px 10px;margin-bottom:4px;font-size:14px}
.mg-gifts{display:flex;gap:5px;margin-top:2px}
.mg-gift{flex:1;min-width:0;background:#fffaf0;border:2px solid #ead2a0;border-radius:10px;padding:3px 2px 2px;display:flex;flex-direction:column;align-items:center;position:relative}
.mg-wm{position:relative;width:56px;height:46px}.mg-wm>img{width:100%;height:100%;object-fit:contain}.mg-wm.shop-model-ready>img{visibility:hidden}.mg-wm>.shop-model-canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.mg-wm[data-w="goldhammer"]>.shop-model-canvas{scale:.8}/* 사용자: 묠니르 20% 작게 */
.mg-wm .inv-thumb--pair{position:absolute;left:50%;top:50%;width:122px;height:88px;gap:0;--kp-tilt:15deg;transform:translate(-50%,-50%) scale(.52)}
.mg-gift span{font-size:12px;font-weight:900;color:#7a3e00}
.mg-gift.got{border-color:#45b52f;background:#eefbe6}
.mg-gift.got::after{content:'✓';position:absolute;top:-6px;right:-5px;width:16px;height:16px;border-radius:50%;background:#45b52f;color:#fff;font-size:11px;line-height:16px;text-align:center}
.mg-row b{color:#2f8f1f}.mg-done{font-size:11px;color:#fff;background:#45b52f;border-radius:8px;padding:1px 6px;margin-left:6px}
.mg-reset{position:absolute;left:8px;bottom:2px;z-index:2;padding:0 4px;border:1px solid #d9b98a;border-radius:5px;background:#fffaf0;color:#a07a4a;font:700 8px/12px sans-serif;opacity:.75}
.mg-up{left:44px}
.mg-fx{position:absolute;inset:0;z-index:30;pointer-events:none;overflow:hidden}
.mg-rays{position:absolute;left:50%;top:46%;width:700px;height:700px;margin:-350px 0 0 -350px;background:repeating-conic-gradient(rgba(255,240,150,.55) 0 8deg,rgba(255,240,150,0) 8deg 20deg);-webkit-mask:radial-gradient(circle,#000 10%,transparent 60%);mask:radial-gradient(circle,#000 10%,transparent 60%);animation:mgSpin 6s linear infinite}
.mg-glow{position:absolute;left:50%;top:46%;width:260px;height:260px;margin:-130px 0 0 -130px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,220,.45),rgba(255,230,120,.2) 45%,transparent 70%)}
.mg-burst{position:absolute;left:0;right:0;top:calc(env(safe-area-inset-top,0px) + 150px);text-align:center;animation:mgPop .6s cubic-bezier(.2,1.6,.4,1) both}
.mg-burst .mg-lv{font-size:64px;font-weight:900;color:#ffd85a;-webkit-text-stroke:3px #7a3e00;text-shadow:0 5px 0 #7a3e00,0 8px 14px rgba(0,0,0,.4)}
.mg-burst .mg-msg{display:inline-block;margin-top:6px;font-size:20px;font-weight:900;color:#fff;background:linear-gradient(#55c13a,#2f8f1f);border:3px solid #fff;border-radius:20px;padding:4px 16px;box-shadow:0 3px 0 #1f6a12}
@keyframes mgSpin{to{transform:rotate(360deg)}}@keyframes mgPop{from{transform:scale(.3);opacity:0}to{transform:scale(1);opacity:1}}`;
  const STAGE_NAME = (lv) => lv < 10 ? t('브론즈 꼬마', 'Bronze Kid') : lv < 30 ? t('실버 꼬마', 'Silver Kid') : lv < 50 ? t('골드 꼬마', 'Gold Kid') : lv < 80 ? t('플래티넘', 'Platinum') : lv < 100 ? t('다이아', 'Diamond') : t('마스터', 'Master'); /* 사용자: 두더지 빼기 */ /* 사용자: 랭크 티어형, Lv100 = 마스터 */ /* 사용자: '두더지' 빼기, 아기 아님 → 아주 어린 아이, Lv100 = 아빠 두더지·엄마 두더지(전설 안 씀) */
  const fmt = (n) => Math.floor(n).toLocaleString('en-US');
  let ui = null;
  function el(tag, cls, parent, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.append(e); return e; }
  function mount(wrap) {
    if (ui) return;
    el('style', '', document.head, CSS);
    const badge = el('button', 'mg-badge', wrap); badge.type = 'button';
    const num = el('div', 'mg-num', badge), mid = el('div', '', badge), bar = el('div', 'mg-bar', mid), fill = el('i', '', bar), txt = el('div', 'mg-t', mid);
    const pop = el('div', 'mg-pop', wrap); pop.hidden = true;
    const win = el('div', 'mg-win', pop);
    const close = el('button', 'mg-close game-close game-close--dialog', win); close.type = 'button'; close.innerHTML = '<img src="assets/score/icon-close-red.svg" alt="">';
    /* 사용자: 위 '광장 두더지' = 유저가 이름 등록(누르면 입력, 10자, 레벨 기록과 함께 저장) */
    const title = el('button', 'mg-title', win); title.type = 'button';
    const showName = () => { title.innerHTML = ''; title.append(st.name || t('광장 두더지', 'Plaza Mole')); el('span', 'pen', title, '✏️'); };
    /* 사용자: 이름 바꾸기는 일주일에 한 번(처음 등록은 바로) */
    const WEEK = 7 * 864e5, wait = el('div', 'mg-wait', win); wait.hidden = true; win.insertBefore(wait, title.nextSibling); let waitT = 0;
    title.addEventListener('click', () => { const left = st.name && st.nameAt ? st.nameAt + WEEK - Date.now() : 0;
      if (left > 0) { const hh = Math.ceil(left / 36e5), d = Math.floor(hh / 24), h = hh % 24; wait.textContent = t('이름은 ' + [d ? d + '일' : '', h ? h + '시간' : ''].filter(Boolean).join(' ') + ' 뒤에 바꿀 수 있어요', 'You can rename in ' + [d ? d + 'd' : '', h ? h + 'h' : ''].filter(Boolean).join(' ')); wait.hidden = false; clearTimeout(waitT); waitT = setTimeout(() => { wait.hidden = true; }, 2500); return; }
      const inp = document.createElement('input'); inp.className = 'mg-name'; inp.maxLength = 10; inp.placeholder = t('이름 입력', 'Enter name'); inp.value = st.name; title.replaceWith(inp); inp.focus(); let done = false;
      const end = (ok) => { if (done) return; done = true; if (ok) { const v = inp.value.trim().slice(0, 10); if (v && v !== st.name) { st.name = v; st.nameAt = Date.now(); save(); } } inp.replaceWith(title); showName(); };
      inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') end(true); else if (e.key === 'Escape') end(false); }); inp.addEventListener('keyup', (e) => e.stopPropagation()); inp.addEventListener('blur', () => end(true)); });
    const top = el('div', 'mg-top', win), pic = el('div', 'mg-pic', top), frame = el('div', 'mg-frame', pic), glow = el('i', 'mg-ray', el('i', 'mg-rbox', frame)), photo = el('img', '', frame), live = el('canvas', '', frame), fLv = el('b', '', pic), info = el('div', 'mg-info', top);
    const stageEl = el('div', 'mg-stage', info), next = el('div', 'mg-small', info), wbar = el('div', 'mg-bar', info), wfill = el('i', '', wbar), nums = el('div', 'mg-nums', info);
    const steps = el('div', 'mg-steps', win), stepEls = [1, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((n) => el('span', 'mg-st' + (n === 50 || n === 100 ? ' big' : ''), steps, String(n)));
    /* 사용자: 레벨 선물 = 경험치 바 아래 상자 안에 무기 그림 + 레벨 */
    const ICON = { cannon: 'assets/weapon-stills-v1509/cannon-front.png', goldhammer: 'assets/weapon-stills-v1509/goldhammer-15.png', alipunch: 'assets/weapons/kingpunch-ingame-pair-v2118.webp' };
    const gifts = el('div', 'mg-gifts', info), giftRows = REWARDS.map(([lv, id, name, nameEn]) => el('div', 'mg-gift', gifts, (id === 'alipunch' ? '<div class="mg-wm"><div class="inv-thumb inv-thumb--pair"><span class="king-glove"><img alt="" src="assets/weapons/kingpunch-ingame-idle-v2118.webp"></span><span class="king-glove inv-thumb-mirror"><img alt="" src="assets/weapons/kingpunch-ingame-idle-v2118.webp"></span></div></div>' : '<div class="mg-wm" data-w="' + id + '"><img src="' + ICON[id] + '" alt="' + t(name, nameEn) + '"></div>') + '<span>Lv ' + lv + '</span>'));
    const sec = el('div', 'mg-sec', win);
    const loginRow = el('div', 'mg-row', win), rows = [30, 50, 30].map((xp) => el('div', 'mg-row', win, '<span></span><b>+' + xp + '</b>').firstChild);
    const label = () => { showName(); close.setAttribute('aria-label', t('닫기', 'Close')); title.setAttribute('aria-label', t('이름 바꾸기', 'Rename')); sec.textContent = t('경험치 얻기', 'Earn XP'); [t('게임 한 판', 'Play a game'), t('오늘 처음 하는 게임', 'First time playing a game today'), t('광고 보기 (무제한)', 'Watch an ad (unlimited)')].forEach((x, i) => { rows[i].textContent = x; }); gifts.querySelectorAll('.mg-wm[data-w] > img').forEach((im, i) => { im.alt = t(REWARDS[i][2], REWARDS[i][3]); }); const zero = win.querySelector('.mg-zero'); if (zero) zero.textContent = t('초기화', 'Reset'); };
    if (PRE_RELEASE) { const rs = el('button', 'mg-reset mg-zero', win); rs.type = 'button'; rs.addEventListener('click', testReset); const up = el('button', 'mg-reset mg-up', win, '+10'); up.type = 'button'; up.addEventListener('click', () => testLevels(10)); } /* V2243 C 사용자: 출시 전 시험용 초기화(아주 작게, 기본 UI 그대로) */
    const fx = el('div', 'mg-fx', wrap); fx.hidden = true;
    photo.alt = ''; ui = { wrap, badge, num, fill, txt, pop, fLv, photo, live, frame, stageEl, next, wfill, nums, stepEls, loginRow, fx, giftRows, label };
    /* 사용자: 선물 무기도 상점 애니메이션(팡팡 캐논·골드 묠니르 = 상점 3D, 돌주먹 = 상점 글러브 맞부딪힘) — 창 열 때만 3D 켜고 닫으면 끔 */
    /* 사용자: 모든 에셋 동시에 — 액자 그림 미리 받아 두고, 창은 두더지(실시간 그림)·액자·무기 3D 가 다 준비되면 한 번에 보임(최대 1.5초 기다림) */
    const FRAMES = {}; for (const k of ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'master']) { const im = new Image(); im.src = 'assets/growth-v2223/frame-' + k + '.webp'; FRAMES[k] = im; }
    const reveal = () => { pop.classList.add('mg-loading'); const t0 = performance.now(); const go = () => { const im = FRAMES[(/frame-(\w+)\.webp/.exec(frame.style.backgroundImage) || [])[1]], ok = frame.classList.contains('live') && (!im || im.complete) && [...gifts.querySelectorAll('.mg-wm[data-w]')].every((h) => h.classList.contains('shop-model-ready')); if (ok || performance.now() - t0 > 1500 || pop.hidden) pop.classList.remove('mg-loading'); else requestAnimationFrame(go); }; requestAnimationFrame(go); };
    const WM = () => MG.WeaponModels, show = (on) => { pop.hidden = !on; if (on) reveal(); const W = WM(); if (!W) return; if (on) { gifts.querySelectorAll('.mg-wm[data-w]').forEach((h) => { if (!h.querySelector('canvas')) W.create(h, h.dataset.w, {}); }); W.attachGloves(gifts); /* 돌주먹 = 상점처럼 돌 3D 글러브 */ } else W.clearWithin(gifts); };
    badge.addEventListener('click', () => { refresh(); show(true); });
    close.addEventListener('click', () => show(false));
    pop.addEventListener('click', (e) => { if (e.target === pop) show(false); });
    root.addEventListener('mole-growth', refresh); root.FGH?.Settings?.onChange?.(refresh);
    refresh();
    setInterval(showPending, 700);
  }
  function refresh() {
    if (!ui) return;
    const lv = st.lv, full = lv >= MAX, pct = full ? 100 : Math.min(100, st.exp / need(lv) * 100), xp = full ? 'MAX' : fmt(st.exp) + ' / ' + fmt(need(lv));
    ui.label();
    ui.num.innerHTML = '<small>Lv</small>' + lv; ui.fill.style.width = pct + '%'; ui.txt.textContent = xp;
    ui.fLv.textContent = 'Lv ' + lv; { const c = current(), k = lv < 10 ? 1 : Math.floor(lv / 10) * 10; ui.photo.src = 'assets/growth-v2219/mole-' + c.sex + '-lv' + k + '.webp'; } /* 사용자: 사진 = 지금 두더지(10레벨 단위 그림), 레벨은 사진 아래 줄 */ ui.frame.firstChild.style.setProperty('--lm', "url('assets/growth-v2223/light-mask-" + (lv < 10 ? 'bronze' : lv < 30 ? 'silver' : lv < 50 ? 'gold' : lv < 80 ? 'platinum' : lv < 100 ? 'diamond' : 'master') + ".webp')"); ui.frame.style.backgroundImage = "url('assets/growth-v2223/frame-" + (lv < 10 ? 'bronze' : lv < 30 ? 'silver' : lv < 50 ? 'gold' : lv < 80 ? 'platinum' : lv < 100 ? 'diamond' : 'master') + ".webp')"; /* 사용자: 단계(티어)마다 액자 */ ui.stageEl.textContent = STAGE_NAME(lv); ui.next.textContent = full ? t('다 자랐어요!', 'Fully grown!') : t('다음 성장 연출: Lv ', 'Next growth: Lv ') + (Math.floor(lv / 10) + 1) * 10;
    ui.wfill.style.width = pct + '%'; ui.nums.innerHTML = '<span>' + t('경험치', 'XP') + '</span><span>' + xp + '</span>';
    [1, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].forEach((n, i) => ui.stepEls[i].classList.toggle('on', lv >= n));
    REWARDS.forEach(([n], i) => ui.giftRows[i].classList.toggle('got', lv >= n));
    newDay(); ui.loginRow.innerHTML = '<span>' + t('하루 첫 접속', 'First login today') + (st.loginDay === st.day ? '<span class="mg-done">' + t('받음', 'Done') + '</span>' : '') + '</span><b>+100</b>';
  }
  /* 10레벨 연출: 광장이 보일 때 한 번 — 빛 + 글자 + 몸이 이전 단계에서 쑥 커짐 */
  let fxT = 0;
  function showPending() {
    if (!ui || !st.pending || !ui.wrap.isConnected || ui.wrap.hidden || !ui.wrap.getClientRects().length) return;
    const lv = st.pending; st.pending = 0; save();
    ui.fx.innerHTML = '<div class="mg-rays"></div><div class="mg-glow"></div><div class="mg-burst"><div class="mg-lv">Lv ' + lv + '!</div><br><div class="mg-msg">' + t('쑥 컸어요!', 'You grew!') + '</div></div>';
    ui.fx.hidden = false; clearTimeout(fxT); fxT = setTimeout(() => { ui.fx.hidden = true; ui.fx.innerHTML = ''; }, 3200);
    root.dispatchEvent(new CustomEvent('mole-growth-fx', { detail: { lv } }));
  }

  /* 사용자: 레벨 창 두더지 = 움직이는 3D — 창이 열려 있으면 광장 그리기(home3d-renderer)가 이 캔버스에 지금 두더지를 그림(못 그리면 사진) */
  MG.Growth = { need, state: () => ({ ...st }), add, login, gamePlayed, adWatched, stageOf, current, shape, mount, armpit: () => current().stage >= 5, glasses: () => { const s = current().stage; return s >= 10 ? 'square' : s >= 7.5 ? 'star' : s >= 5 ? 'round' : null; } /* 사용자: Lv50 동그라미·Lv75 별·Lv100 각진 안경 */, get portrait() { return ui && !ui.pop.hidden ? ui.live : null; }, portraitShown(on) { if (ui) ui.frame.classList.toggle('live', !!on); } };
  login();
  /* V2263 C 사용자: 첫 접속은 날짜 기준 — 앱을 켜 둔 채 자정이 지나거나 다음 날 다시 돌아와도 +100 */
  const daily = () => { if (!document.hidden && st.loginDay !== today()) login(); };
  document.addEventListener('visibilitychange', daily); setInterval(daily, 30000);
})(window);
