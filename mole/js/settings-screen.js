(function (root) {
  'use strict';
  var S = root.FGH.Settings;
  var I18N = root.FGH.I18N;
  var T = function (k) { return I18N.t(k); };

  // v1010 설정 화면 — 바탕화면 "설정함 UI 및 에셋/MOLE_PANG_설정화면_최종_명세서" 3×3 카드(순서 고정, §7).
  // 카드 = 노란 박스 + 나무판 뒤 아이콘 + 갈색 이름판(글자는 코드) + 아래 칸(토글 / ▼ / ›). 에셋은 assets/settings2 각각 독립.
  var A = 'assets/settings2/';

  function create(opts) {
    var el = opts.root;
    el.classList.add('st2-screen');
    el.innerHTML =
      '<div class="tk-head"><b style="font-weight:400"></b><small></small></div>' + // V2307 C 입장권 머리띠(ticket.css)
      '<div class="mb-frame st2-frame">' +
        '<div class="st2-grid" data-set-list></div>' +
      '</div>';
    var list = el.querySelector('[data-set-list]');

    function card(icon, labelKey, bottomHtml, onClick, bottomClass) {
      var c = document.createElement('div');
      c.className = 'st2-card';
      c.innerHTML =
        '<img class="st2-card-bg" src="' + A + 'card.png" alt="">' +
        '<div class="st2-art"><img class="st2-wood" src="' + A + 'wood.png" alt=""><img class="st2-ic" src="' + A + 'ic-' + icon + '-2x.png" alt=""></div>' +
        '<div class="st2-plank"><img src="' + A + 'plank.png" alt=""><span class="st2-lbl"></span></div>' +
        '<button type="button" class="st2-bottom">' + bottomHtml + '</button>';
      c.querySelector('.st2-lbl').textContent = T(labelKey);
      if (bottomClass) c.querySelector('.st2-bottom').className += ' ' + bottomClass;
      if (onClick) c.querySelector('.st2-bottom').addEventListener('click', onClick);
      list.appendChild(c);
      return c;
    }

    function toggleCard(icon, labelKey, settingName) {
      var c = card(icon, labelKey, '<span class="st2-switch-label"></span><span class="st2-switch-knob" aria-hidden="true"></span>');
      var b = c.querySelector('.st2-bottom');
      b.classList.add('ws-action-frame', 'st2-switch');
      b.dataset.setting = settingName;
      b.setAttribute('aria-label', T(labelKey));
      function paint() {
        var on = S.get(settingName);
        b.classList.toggle('is-on', !!on);
        b.querySelector('.st2-switch-label').textContent = on ? 'ON' : 'OFF';
        b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', on ? 'true' : 'false');
      }
      b.addEventListener('click', function () {
        S.set(settingName, !S.get(settingName)); paint();
        if (settingName === 'vibration' && S.get('vibration')) S.vibrate(30);
      });
      paint();
    }

    // 아래 박스: ON/OFF 버튼과 같은 프레임(그림 대신 CSS 프레임 + 기호)
    var DROP = '<svg class="st2-glyph" viewBox="0 0 16 10" aria-hidden="true"><path d="M1 1h14L8 9z"/></svg>';
    var ARROW = '<svg class="st2-glyph" viewBox="0 0 10 16" aria-hidden="true"><path d="M2 2l6 6-6 6"/></svg>';
    var GO = 'ws-action-frame st2-nav-frame';

    function langCard() {
      var all = root.FGH.I18N.LANGS, now = S.get('locale'), flag = function () { return all.filter(function (l) { return l[0] === S.get('locale'); })[0][1]; };
      var c = card('globe', 'mole.set.lang', DROP + '<span class="st2-flag"></span>', function () {
        choiceDialog(T('mole.set.lang'), A + 'ic-globe-2x.png', all.map(function (l) { return { label: l[1], action: 'confirm', pick: function () {
          if (l[0] === now) return;
          S.set('lang', l[0]);
          if (/ko|en/.test(l[0]) && /ko|en/.test(now)) rebuild(); else root.location.reload(); // 새 언어는 화면을 새로 열어야 모든 글이 바뀜
        } }; }));
        var box = el.querySelector('.shop-coin-choice-dialog'); box.classList.add('st2-lang-dialog'); box.setAttribute('data-no-i18n', '');
        var put = function (e, css) { Object.keys(css).forEach(function (k) { e.style.setProperty(k, css[k], 'important'); }); };
        put(box.querySelector('.shop-coin-choice-actions'), { display: 'flex', 'flex-flow': 'row wrap', height: 'auto', width: '100%', gap: '10px 4%', padding: '4px 0 22px' }); // 두 줄씩(다른 창 규칙이 세서 여기서 정함)
        box.querySelectorAll('button').forEach(function (b, i) { b.classList.toggle('is-now', all[i][0] === now); put(b, { flex: '0 0 48%', width: '48%', 'max-width': 'none', 'min-width': '0', height: '46px', 'grid-area': 'auto' }); });
      }, GO);
      c.querySelector('.st2-flag').textContent = flag();
    }

    // v1011(사용자 지정 3번): 준비 중 = 작은 말풍선이 잠깐 떴다 사라짐
    function soon(e) {
      var host = (e && e.currentTarget) || el, r = host.getBoundingClientRect();
      var t = document.createElement('div');
      t.className = 'st2-toast'; t.textContent = T('mole.inv.soon');
      t.style.left = (r.left + r.width / 2) + 'px'; t.style.top = (r.top - 6) + 'px';
      document.body.appendChild(t);
      setTimeout(function () { t.remove(); }, 1500);
    }

    // V1526 C 이후: 설정 팝업 = 상점 구매 확인 팝업(shop.js showFinalConfirm)과 같은 마크업·CSS
    function choiceDialog(message, art, buttons) {
      var old = el.querySelector('.shop-coin-choice-dialog'); if (old) old.remove();
      var d = document.createElement('div');
      d.className = 'shop-coin-choice-dialog';
      d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
      d.innerHTML = '<div class="shop-coin-choice-card"><img class="shop-coin-choice-art" src="' + art + '" alt=""><b class="shop-coin-choice-message"></b><div class="shop-coin-choice-actions"></div></div>';
      d.querySelector('.shop-coin-choice-message').textContent = message;
      var row = d.querySelector('.shop-coin-choice-actions');
      buttons.forEach(function (b) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'shop-card-btn shop-coin-choice-action ws-action-frame shop-buy-frame' + (b.action === 'cancel' ? ' shop-buy-frame--cancel' : '');
        btn.dataset.choiceAction = b.action; btn.textContent = b.label;
        btn.addEventListener('click', function () { d.remove(); if (b.pick) b.pick(); });
        row.appendChild(btn);
      });
      d.addEventListener('click', function (e) { if (e.target === d) d.remove(); });
      d.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); d.remove(); } });
      el.appendChild(d);
      row.lastChild.focus();
    }

    // 데이터 초기화 — 바로 지우지 않고 확인 팝업(명세 §6⑨)
    function confirmReset() {
      var en = S.get('lang') === 'en';
      choiceDialog(T('mole.set.resetConfirm'), A + 'ic-trash-2x.png', [
        { label: en ? 'Yes' : '예', action: 'confirm', pick: function () {
          try { localStorage.clear(); } catch (e) {}
          if (root.indexedDB && root.indexedDB.deleteDatabase) root.indexedDB.deleteDatabase('moleFaces');
          location.reload();
        } },
        { label: en ? 'No' : '아니요', action: 'cancel' }]);
    }

    function rebuild() {
      list.innerHTML = '';
      var tag = document.getElementById('build-tag');
      el.querySelector('.tk-head b').textContent = S.get('lang') === 'en' ? 'Settings' : '설정';
      el.querySelector('.tk-head small').textContent = 'No. ' + ((tag && tag.textContent.match(/\d+/)) || [''])[0];
      toggleCard('music', 'mole.set.bgm', 'music');
      toggleCard('sound', 'mole.set.sfx', 'sound');
      toggleCard('vib', 'mole.set.vib', 'vibration');
      langCard();
      card('guide', 'mole.more.help', ARROW, opts.onHelp || soon, GO);
      card('contact', 'mole.more.contact', ARROW, opts.onContact || soon, GO);
      var noad = card('noad', 'mole.set.adfree', ARROW, null, GO); noad.classList.add('is-off'); // v1011(사용자 지정): 광고 제거 = 회색만, 누름 없음
      noad.dataset.soon = T('mole.inv.soon'); // V1369 C: 회색만이면 고장처럼 보여 '🔒 준비 중' 리본
      card('shield', 'mole.more.privacy', ARROW, opts.onPrivacy || soon, GO);
      card('trash', 'mole.set.reset', ARROW, confirmReset, GO);
      // 이름판 글자 "…" 없이 판 안에 한 줄
      requestAnimationFrame(function () {
        list.querySelectorAll('.st2-lbl').forEach(function (t) {
          var room = t.parentNode.clientWidth * 0.82; if (!room || t.scrollWidth <= room) return;
          t.style.transform = 'scaleX(' + Math.max(room / t.scrollWidth, 0.5).toFixed(3) + ')';
        });
      });
    }

    return { show: rebuild };
  }
  var api = { create: create };
  if (root) { root.MoleGame = root.MoleGame || {}; root.MoleGame.SettingsScreen = api; }
})(typeof window !== 'undefined' ? window : null);
