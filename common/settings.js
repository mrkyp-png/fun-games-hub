(function (root) {
  'use strict';

  // 설정 단일 소스. 색칠앱과 저장키를 통일한다(appLang/soundOn/musicOn/vibrationOn).
  // 같은 origin(mrkyp-png.github.io)이라 배포된 색칠앱과도 설정이 공유된다 — 의도된 동작.
  var KEYS = { lang: 'appLang', sound: 'soundOn', music: 'musicOn', vibration: 'vibrationOn' };
  var BOOL_DEFAULT = { sound: true, music: true, vibration: true };

  function ls() { return root && root.localStorage ? root.localStorage : null; }
  function nav() { return root && root.navigator ? root.navigator : null; }

  // 지원 언어 — 여기에 코드만 추가하면 확장됨 (문구는 각 i18n register 에서).
  // V2317 C: 'locale' = 고른 언어 그대로, 'lang' = 게임 글을 만드는 바탕말(한국어 아니면 영어 — 나머지는 mole/js/i18n-more.js 가 옮김)
  var LANGS = ['ko', 'en', 'ja', 'zh', 'es', 'pt'];

  function detectLang() {
    var n = nav();
    var l = ((n && (n.language || (n.languages && n.languages[0]))) || 'en').slice(0, 2).toLowerCase();
    return LANGS.indexOf(l) > -1 ? l : 'en';
  }

  function get(name) {
    if (name === 'lang') return get('locale') === 'ko' ? 'ko' : 'en';
    if (name === 'locale') {
      var v = ls() && ls().getItem(KEYS.lang);
      return (LANGS.indexOf(v) > -1) ? v : detectLang();
    }
    if (!(name in BOOL_DEFAULT)) return undefined;
    var raw = ls() && ls().getItem(KEYS[name]);
    if (raw === '1') return true;
    if (raw === '0') return false;
    return BOOL_DEFAULT[name];
  }

  var subs = [];
  function notify(name, value) {
    subs.slice().forEach(function (cb) { try { cb(name, value); } catch (e) { /* 구독자 예외 격리 */ } });
  }

  function set(name, value) {
    if (name === 'lang') {
      var l = (LANGS.indexOf(value) > -1) ? value : 'en';
      if (ls()) ls().setItem(KEYS.lang, l);
      notify('lang', l);
      return;
    }
    if (!(name in BOOL_DEFAULT)) return;
    var b = !!value;
    if (ls()) ls().setItem(KEYS[name], b ? '1' : '0');
    notify(name, b);
  }

  function onChange(cb) {
    subs.push(cb);
    return function () {
      var i = subs.indexOf(cb);
      if (i >= 0) subs.splice(i, 1);
    };
  }

  // 다른 탭/창에서 바뀌면 storage 이벤트로 들어온다 (허브에서 바꾸고 게임 탭이 열려 있을 때).
  if (root && root.addEventListener) {
    root.addEventListener('storage', function (e) {
      if (!e || !e.key) return;
      for (var name in KEYS) {
        if (KEYS[name] === e.key) { notify(name, get(name)); return; }
      }
    });
  }

  function vibrate(pattern) {
    if (!get('vibration')) return;
    var n = nav();
    if (n && n.vibrate) { try { n.vibrate(pattern); } catch (e) { /* noop */ } }
  }

  function sfxEnabled() { return get('sound'); }

  var api = { get: get, set: set, onChange: onChange, vibrate: vibrate, sfxEnabled: sfxEnabled, KEYS: KEYS, LANGS: LANGS };
  if (typeof module !== 'undefined' && module.exports) module.exports = { Settings: api };
  if (root) { root.FGH = root.FGH || {}; root.FGH.Settings = api; }
})(typeof window !== 'undefined' ? window : null);
