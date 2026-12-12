// v1007 메일함 — 바탕화면 "메일함 UI 및 에셋/MOLE_PANG_메일함_UI_구현_명세서" 기준.
// 데이터(MG.Mailbox): 폰 저장소(localStorage)에 메일 목록. 다른 화면은 MG.Mailbox.send({...})로 메일을 넣는다.
// MailData: id, title, description, mailType, rewardType, rewardAmount, isRead, isClaimed, createdAt, expireAt
// (title/description 은 i18n 키 또는 글자. isRead·isClaimed 는 따로 관리 — 명세 §6·§8)
(function (root) {
  'use strict';
  var KEY = 'mole.mailbox', WELCOME_KEY = 'mole.mailbox.welcome1';
  var SEALS = { coin: 'red', ticket: 'blue', heart: 'pink', gift: 'yellow' };

  function ls() { try { return root.localStorage; } catch (e) { return null; } }
  function load() { try { return JSON.parse((ls() && ls().getItem(KEY)) || '[]') || []; } catch (e) { return []; } }
  function save(list) { try { var store = ls(); if (!store) return false; store.setItem(KEY, JSON.stringify(list)); return true; } catch (e) { return false; } }

  var DAILY_KEY = 'mole.mailbox.daily.v1', DAILY_KEEP_DAYS = 3, dailyTimer = 0;
  function syncDailyRewards(now) {
    var daily = root.MoleGame && root.MoleGame.DailyMail, store = ls();
    if (!daily || !store) return 0;
    now = Number.isFinite(now) ? now : Date.now();
    var state = {};
    try { state = JSON.parse(store.getItem(DAILY_KEY) || '{}') || {}; } catch (e) { /* start today */ }
    var all = load(), existing = new Set(all.map(function (m) { return m.id; }));
    var fresh = daily.due(now, state.lastAt, DAILY_KEEP_DAYS).filter(function (m) { return !existing.has(m.id); });
    var kept = all.filter(function (m) { return m.mailType !== 'daily' || !m.expireAt || m.expireAt > now; });
    var next = fresh.concat(kept).sort(function (a, b) { return b.createdAt - a.createdAt; });
    if (!save(next)) return 0;
    try { store.setItem(DAILY_KEY, JSON.stringify({lastAt:Math.max(now, state.lastAt || 0)})); } catch (e) { /* existing IDs prevent duplicate insertion */ }
    if (fresh.length && root.dispatchEvent && root.CustomEvent) root.dispatchEvent(new root.CustomEvent('mole-mailbox-change'));
    return fresh.length;
  }
  function scheduleDailyRewards() {
    if (dailyTimer && root.clearTimeout) root.clearTimeout(dailyTimer);
    dailyTimer = 0;
    syncDailyRewards();
    var daily = root.MoleGame && root.MoleGame.DailyMail;
    if (daily && root.setTimeout) dailyTimer = root.setTimeout(scheduleDailyRewards, Math.max(1000, daily.nextAt(Date.now()) - Date.now() + 30));
  }

  function send(m) {
    var list = load(), now = Date.now();
    if (m.id && list.some(function (old) { return old.id === m.id; })) return true;
    list.unshift({ id: m.id || ('m' + now + Math.floor(Math.random() * 1000)), title: m.title || '', description: m.description || '',
      mailType: m.mailType || 'system', rewardType: m.rewardType || 'coin', rewardAmount: m.rewardAmount | 0, rewardItem: m.rewardItem || null,
      isRead: false, isClaimed: false, createdAt: now, expireAt: m.expireAt || 0 });
    var saved = save(list);
    if (saved && root.dispatchEvent && root.CustomEvent) root.dispatchEvent(new root.CustomEvent('mole-mailbox-change'));
    return saved;
  }
  function list() { var now = Date.now(); return load().filter(function (m) { return !m.expireAt || m.expireAt > now; }); }
  // User-requested scroll samples: local browser only, once, preserving other mail.
  function seedLocalScrollSamples() {
    var loc = root.location || {}, store = ls(), marker = 'mole.mailbox.local-scroll-ten.v1';
    if (loc.protocol !== 'file:' && !/^(localhost|127\.0\.0\.1|\[?::1\]?)$/.test(loc.hostname || '')) return;
    if (!store || store.getItem(marker)) return;
    var existing = load(), batch = [], used = {}, now = Date.now();
    var welcome = existing.find(function (m) { return m.id === 'welcome1'; });
    for (var i = 1; i <= 10; i++) {
      var id = 'local-welcome-scroll-' + i;
      var m = (i === 1 && welcome) || existing.find(function (item) { return item.id === id; });
      if (!m) m = { id: id, title: '환영선물 도착' + (i === 1 ? '' : ' ' + i), description: '팡팡 우체국에서 보내드리는 환영 선물입니다.', mailType: 'preview', rewardType: 'coin', rewardAmount: 1000, isRead: false, isClaimed: false, createdAt: now - i, expireAt: 0 };
      batch.push(m); used[m.id] = true;
    }
    save(batch.concat(existing.filter(function (m) { return !used[m.id]; })));
    store.setItem(marker, '1');
  }
  function unreadCount() { return list().filter(function (m) { return !m.isRead; }).length; }
  function markRead(id) { var l = load(); l.forEach(function (m) { if (m.id === id) m.isRead = true; }); save(l); }

  // 보상 지급 — 이미 받은 메일은 다시 주지 않음(명세 §7). gift = 액티브 스킬 아이템 무작위 1종.
  function grant(m) {
    var MG = root.MoleGame || {}, E = MG.Economy, S = MG.Skills, n = m.rewardAmount || 1;
    if (m.rewardType === 'item') { var item = m.rewardItem; return !!(item && MG.ItemInventory && typeof MG.ItemInventory.grantOnce === 'function' && MG.ItemInventory.grantOnce(item.kind, item.id, n, m.id)); }
    if (m.rewardType === 'coin' && E) E.addCoins(n);
    else if (m.rewardType === 'ticket' && E) E.addTickets(n);
    else if (m.rewardType === 'heart' && E) E.addHearts(n);
    else if (m.rewardType === 'gift' && S) { var a = S.activeSkills(); if (a.length) S.addQuantity(a[Math.floor(Math.random() * a.length)].id, n); }
  }
  function claim(id) {
    var l = load(), got = null;
    l.forEach(function (m) { if (m.id === id && !m.isClaimed && (!m.expireAt || m.expireAt > Date.now())) { if (m.rewardType === 'item') { if (!grant(m)) return; } else grant(m); m.isClaimed = true; m.isRead = true; m.claimedAt = Date.now(); got = m; } });
    save(l); return got;
  }
  function rewardIcon(m) {
    var icons = { cannon:'assets/weapon-stills-v1509/cannon-front.png', goldhammer:'assets/weapon-stills-v1509/goldhammer-15.png', alipunch:'assets/weapons/kingpunch-ingame-pair-v2118.webp', shield:'assets/skills/shield.png', targeting:'assets/skills/targeting.png', ai:'assets/skills/ai.png' };
    if (m.rewardType === 'item') return icons[(m.rewardItem || {}).id] || 'assets/mailbox/rw-gift.png';
    return m.rewardType === 'coin' ? 'assets/shop-ui-v1452/coin-option-05-bright20.png' : m.rewardType === 'ticket' ? 'assets/ui-approved-v1476/ticket-single.webp' : 'assets/mailbox/rw-' + m.rewardType + '.png';
  }
  function claimAll() { var got = []; list().forEach(function (m) { if (!m.isClaimed) { var g = claim(m.id); if (g) got.push(g); } }); return got; }
  // V1809 C 사용자: 받은 편지는 5분 뒤 편지함을 열 때 정리(받은 시각 없는 예전 수령 편지도 정리). 재지급·재생성 없음(일일=마지막 시각 이후만, 원격=GOT_KEY).
  var CLAIMED_KEEP_MS = 5 * 60000;
  function pruneClaimed() {
    var all = load(), now = Date.now();
    var kept = all.filter(function (m) { return !m.isClaimed || (m.claimedAt && now - m.claimedAt < CLAIMED_KEEP_MS); });
    if (kept.length !== all.length) save(kept);
  }
  function canDeleteRead(m) {
    return !!m.isRead && (!!m.isClaimed || !m.rewardType || m.rewardType === 'none');
  }
  function deleteRead() {
    var ids = new Set(list().filter(canDeleteRead).map(function (m) { return m.id; }));
    var all = load(), kept = all.filter(function (m) { return !ids.has(m.id); });
    save(kept); return all.length - kept.length;
  }

  // v1007(사용자 지정: "메일은 내가 보낼 수도 있고, 타이머에 맞춰 보낸다") — 운영자 메일 = mail.json.
  // 각 항목 { id, title, description, rewardType, rewardAmount, sendAt, expireAt } (sendAt/expireAt = "2026-10-11T09:00" 형식).
  // sendAt 이 지난 것만 메일함에 들어오고, 같은 id 는 한 번만 들어온다(이미 받은 메일 재지급 없음).
  var GOT_KEY = 'mole.mailbox.got';
  function syncRemote(done) {
    if (!root.fetch) { if (done) done(); return; }
    root.fetch('mail.json?_=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : []; }).then(function (arr) {
      var got = {}; try { got = JSON.parse((ls() && ls().getItem(GOT_KEY)) || '{}') || {}; } catch (e) { got = {}; }
      var now = Date.now(), added = 0;
      (Array.isArray(arr) ? arr : []).forEach(function (m) {
        if (!m || !m.id || got[m.id]) return;
        var at = m.sendAt ? Date.parse(m.sendAt) : 0, ex = m.expireAt ? Date.parse(m.expireAt) : 0;
        if (at && at > now) return; if (ex && ex <= now) return;
        got[m.id] = 1; added++;
        send({ id: 'r_' + m.id, title: m.title, description: m.description, mailType: 'admin', rewardType: m.rewardType, rewardAmount: m.rewardAmount, expireAt: ex });
      });
      try { ls() && ls().setItem(GOT_KEY, JSON.stringify(got)); } catch (e) { /* 무시 */ }
      if (done) done(added);
    }).catch(function () { if (done) done(0); });
  }

  // 처음 한 번만 환영 선물(사용자 결정: 메일 보내는 곳은 이후 각 화면에서 연결)
  if (ls() && !ls().getItem(WELCOME_KEY)) {
    ls().setItem(WELCOME_KEY, '1');
    send({ id: 'welcome1', title: 'mole.mail.welcomeTitle', description: 'mole.mail.welcomeDesc', mailType: 'event', rewardType: 'coin', rewardAmount: 1000 });
  }

  // ---------- 화면 ----------
  function createScreen(opts) {
    var el = opts.root, T = function (k) { var I = root.FGH && root.FGH.I18N; return I ? I.t(k) : k; };
    var tx = function (s) { var v = T(s); return v === s || !v ? s : v; };
    el.classList.add('mb-screen');
    el.innerHTML =
      '<svg class="mb-color-defs" width="0" height="0" aria-hidden="true"><defs>' +
        '<filter id="mb-wood-sky-color" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%">' +
          '<feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 32 0 -32 0 -0.8" result="woodMask"/>' +
          '<feColorMatrix in="SourceGraphic" type="matrix" values=".09771372 .32871520 .03318406 0 0 .18032622 .60662896 .06123967 0 0 .22474155 .75604496 .07632333 0 0 0 0 0 1 0" result="skyWood"/>' +
          '<feComposite in="skyWood" in2="woodMask" operator="in" result="coloredWood"/>' +
          '<feComposite in="SourceGraphic" in2="woodMask" operator="out" result="originalRest"/>' +
          '<feComposite in="coloredWood" in2="originalRest" operator="arithmetic" k2="1" k3="1"/>' +
        '</filter></defs></svg>' +
      '<div class="mb-frame">' +
        '<div class="mb-list" data-mb-list></div>' +
        '<div class="mb-foot">' +
          '<button type="button" class="mb-all ws-action-frame mail-action-frame mail-all-frame" data-mb-all><span></span></button>' +
          '<button type="button" class="mb-delete ws-action-frame mail-action-frame" data-mb-delete><span></span></button>' +
        '</div>' +
      '</div>';
    var listEl = el.querySelector('[data-mb-list]');
    var frameEl = el.querySelector('.mb-frame');
    var footEl = el.querySelector('.mb-foot');
    function syncMailboxColumns() {
      if (!frameEl || !frameEl.style) return;
      footEl.hidden = false;
      frameEl.classList.add('mb-show-claim-all');
      var mails = list(), allButton = el.querySelector('[data-mb-all]'), deleteButton = el.querySelector('[data-mb-delete]');
      allButton.querySelector('span').textContent = T('mole.mail.claimAll');
      deleteButton.querySelector('span').textContent = T('mole.mail.deleteRead');
      allButton.disabled = !mails.some(function (m) { return !m.isClaimed; });
      deleteButton.disabled = !mails.some(canDeleteRead);
      frameEl.style.setProperty('--mb-scrollbar-width', Math.max(0, listEl.offsetWidth - listEl.clientWidth) + 'px');
    }
    if (root.ResizeObserver) new root.ResizeObserver(syncMailboxColumns).observe(listEl);
    else if (root.addEventListener) root.addEventListener('resize', syncMailboxColumns);
    el.querySelector('[data-mb-all]').addEventListener('click', function () {
      var got = claimAll(); if (!got.length) return;
      render(false); if (opts.onClaim) opts.onClaim();
    });
    function confirmDeleteRead(count) {
      if (el.querySelector('.mb-delete-dialog')) return;
      var previousFocus = document.activeElement, dialog = document.createElement('div');
      dialog.className = 'shop-coin-choice-dialog mb-delete-dialog';
      dialog.setAttribute('role', 'dialog'); dialog.setAttribute('aria-modal', 'true');
      dialog.setAttribute('aria-labelledby', 'mb-delete-title');
      dialog.innerHTML = '<div class="shop-coin-choice-card"><img class="shop-coin-choice-art" src="assets/mailbox/ic-mail.png" alt=""><b class="shop-coin-choice-message" id="mb-delete-title"></b><div class="shop-coin-choice-actions"><button type="button" class="shop-card-btn shop-coin-choice-action ws-action-frame shop-buy-frame shop-buy-frame--cancel" data-choice-action="cancel"></button><button type="button" class="shop-card-btn shop-coin-choice-action ws-action-frame shop-buy-frame" data-choice-action="confirm"></button></div></div>';
      dialog.querySelector('.shop-coin-choice-message').textContent = T('mole.mail.deleteConfirm').replace('{count}', count);
      var cancel = dialog.querySelector('[data-choice-action="cancel"]'), confirm = dialog.querySelector('[data-choice-action="confirm"]');
      cancel.textContent = T('mole.mail.cancelDelete'); confirm.textContent = T('mole.mail.confirmDelete');
      function close() { dialog.remove(); if (previousFocus && previousFocus.isConnected) previousFocus.focus(); }
      cancel.addEventListener('click', close);
      confirm.addEventListener('click', function () { close(); deleteRead(); render(false); if (opts.onClaim) opts.onClaim(); });
      dialog.addEventListener('click', function (event) { if (event.target === dialog) close(); });
      dialog.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); }
        if (event.key === 'Tab' && ((event.shiftKey && document.activeElement === cancel) || (!event.shiftKey && document.activeElement === confirm))) {
          event.preventDefault(); (event.shiftKey ? confirm : cancel).focus();
        }
      });
      el.appendChild(dialog); cancel.focus();
    }
    el.querySelector('[data-mb-delete]').addEventListener('click', function () {
      var count = list().filter(canDeleteRead).length;
      if (count) confirmDeleteRead(count);
    });

    function fmtDate(t) { var d = new Date(t); return d.getFullYear() + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + ('0' + d.getDate()).slice(-2); }
    function fmtN(n) { return 'x' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

    function render(enter) {
      requestAnimationFrame(syncMailboxColumns);
      var mails = list();
      if (!mails.length) { listEl.innerHTML = '<p class="mb-empty"></p>'; listEl.firstChild.textContent = T('mole.shop.mailboxEmpty'); return; }
      listEl.innerHTML = '';
      mails.forEach(function (m, i) {
        var c = document.createElement('div');
        c.className = 'mb-card' + (m.isClaimed ? ' is-claimed' : '') + (enter ? ' is-enter' : '');
        c.style.animationDelay = (i * 0.06).toFixed(2) + 's';
        c.innerHTML =
          '<div class="mb-env"><img src="assets/mailbox/' + (m.isClaimed ? 'env-read' : 'env-' + (SEALS[m.rewardType] || 'red')) + '.png" alt="">' + (m.isRead ? '' : '<i class="mb-dot"></i>') + '</div>' +
          '<div class="mb-txt"><b class="mb-title"></b><span class="mb-desc"></span><span class="mb-date"></span></div>' +
          '<div class="mb-reward"><img src="' + rewardIcon(m) + '" alt=""><span class="mb-amt"></span></div>' +
          '<button type="button" class="mb-claim ws-action-frame mail-action-frame' + (m.isClaimed ? ' is-done' : '') + '"><span></span></button>';
        c.querySelector('.mb-title').textContent = tx(m.title);
        c.querySelector('.mb-desc').textContent = tx(m.description);
        c.querySelector('.mb-date').textContent = fmtDate(m.createdAt);
        c.querySelector('.mb-amt').textContent = fmtN(m.rewardAmount || 1);
        var b = c.querySelector('.mb-claim');
        b.querySelector('span').textContent = m.isClaimed ? '✓ ' + T('mole.mail.claimed') : T('mole.mail.claim');
        b.disabled = m.isClaimed;
        c.addEventListener('click', function () { if (!m.isRead) { markRead(m.id); var d = c.querySelector('.mb-dot'); if (d) d.remove(); syncMailboxColumns(); } });
        b.addEventListener('click', function (e) {
          e.stopPropagation();
          if (!claim(m.id)) return;
          var rw = c.querySelector('.mb-reward'); rw.classList.add('is-pop');
          setTimeout(function () { render(false); }, 520);
          if (opts.onClaim) opts.onClaim();
        });
        listEl.appendChild(c);
      });
      // v1009(사용자 지정): 제목·설명 "…" 없이 — 넘치면 글자 폭만 줄여 한 줄
      requestAnimationFrame(function () {
        listEl.querySelectorAll('.mb-title, .mb-desc').forEach(function (t) {
          var room = t.parentNode.clientWidth; if (!room || t.scrollWidth <= room) return;
          t.style.transform = 'scaleX(' + Math.max(room / t.scrollWidth, 0.55).toFixed(3) + ')';
        });
      });
    }
    if (root.addEventListener) root.addEventListener('mole-mailbox-change', function () { if (!el.hidden) render(false); });
    return { show: function () { var dialog = el.querySelector('.mb-delete-dialog'); if (dialog) dialog.remove(); syncDailyRewards(); seedLocalScrollSamples(); pruneClaimed(); listEl.scrollTop = 0; render(true); syncRemote(function (n) { if (n) render(false); }); } };
  }

  var api = { syncRemote: syncRemote, syncDailyRewards:syncDailyRewards, send: send, list: list, unreadCount: unreadCount, markRead: markRead, claim: claim, rewardIcon: rewardIcon, claimAll: claimAll, deleteRead: deleteRead, createScreen: createScreen };
  if (root) { root.MoleGame = root.MoleGame || {}; root.MoleGame.Mailbox = api; }
  if (root.MoleGame.DailyMail) {
    scheduleDailyRewards();
    if (root.document && root.document.addEventListener) root.document.addEventListener('visibilitychange', function () { if (!root.document.hidden) scheduleDailyRewards(); });
    if (root.addEventListener) root.addEventListener('pageshow', scheduleDailyRewards);
  }
})(typeof window !== 'undefined' ? window : null);
