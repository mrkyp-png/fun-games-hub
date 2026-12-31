(function (root) {
  'use strict';

  var Settings = root && root.FGH && root.FGH.Settings;
  if (typeof module !== 'undefined' && module.exports && !Settings) {
    Settings = require('./settings.js').Settings;
  }

  // 언어 무관 — register 가 넘겨준 어떤 언어 코드든 받는다 (5개국어 확장 대비).
  var DICT = {};

  function register(dict) {
    if (!dict) return;
    for (var l in dict) {
      if (!dict[l]) continue;
      DICT[l] = DICT[l] || {};
      for (var k in dict[l]) DICT[l][k] = dict[l][k];
    }
  }

  // 모든 화면 공통 문구 — i18n.js 는 허브·게임 어디서나 로드되므로 여기 둔다.
  // (허브 전용인 settings.*/lang.* 는 settings-ui.js 가 등록한다.)
  register({
    ko: { 'common.close': '닫기', 'common.toHub': '허브로', 'common.back': '나가기', 'common.retry': '다시하기' },
    en: { 'common.close': 'Close', 'common.toHub': 'Hub', 'common.back': 'Exit', 'common.retry': 'Retry' }
  });

  function currentLang() { return Settings ? Settings.get('lang') : 'en'; }

  function t(key, vars) {
    var l = currentLang();
    var s = (DICT[l] && DICT[l][key]);
    if (s == null) s = (DICT.en && DICT.en[key]);   // 폴백 1: 영어
    if (s == null) s = (DICT.ko && DICT.ko[key]);   // 폴백 2: 한국어
    if (s == null) s = key;
    if (api.tr && s !== key) s = api.tr(s);
    if (vars) {
      for (var name in vars) s = s.split('{' + name + '}').join(String(vars[name]));
    }
    return s;
  }

  function applyStatic(rootEl) {
    rootEl = rootEl || (root && root.document);
    if (!rootEl || !rootEl.querySelectorAll) return;
    rootEl.querySelectorAll('[data-i18n]').forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      var v = t(key);
      // 번역이 있을 때만 교체 — 없으면(스테일 캐시로 사전 누락 등) 원래 텍스트 유지, 날 키를 노출하지 않는다.
      if (v !== key) el.textContent = v;
    });
    rootEl.querySelectorAll('[data-i18n-aria-label]').forEach(function (el) {
      el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria-label')));
    });
    rootEl.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
      el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder')));
    });
  }

  var subs = [];
  function onChange(cb) {
    subs.push(cb);
    return function () { var i = subs.indexOf(cb); if (i >= 0) subs.splice(i, 1); };
  }
  function fireChange(l) {
    subs.slice().forEach(function (cb) { try { cb(l); } catch (e) { /* 격리 */ } });
  }

  function setLang(l) {
    if (Settings) {
      // Settings.set → 아래 onChange 구독이 applyStatic + fireChange 를 한 번만 돌린다.
      Settings.set('lang', l);
    } else {
      applyStatic();
      fireChange(currentLang());
    }
  }

  // 언어가 바뀌면(setLang, 또는 다른 탭의 storage 이벤트) 화면을 다시 칠하고 구독자에 통지.
  if (Settings && Settings.onChange) {
    Settings.onChange(function (name, value) {
      if (name !== 'lang') return;
      applyStatic();
      fireChange(value);
    });
  }

  var api = {
    t: t, register: register, setLang: setLang, applyStatic: applyStatic, onChange: onChange,
    translate: function () {}, // i18n-more.js 가 채움
    get lang() { return currentLang(); }, get locale() { return Settings ? Settings.get('locale') : 'en'; }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = { I18N: api };
  if (root) { root.FGH = root.FGH || {}; root.FGH.I18N = api; }
})(typeof window !== 'undefined' ? window : null);
