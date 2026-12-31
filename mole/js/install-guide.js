/* V2056 C 사용자: 메신저로 받은 링크를 앱처럼 즐기게 — 휴대폰 기본 브라우저에서 열렸고 아직 설치 안 했으면 아래쪽에 '앱으로 설치' 안내.
   안드로이드 크롬 = 설치 버튼 한 번(beforeinstallprompt), 아이폰 사파리 = '공유 → 홈 화면에 추가' 안내, 아이폰 메신저 안 브라우저 = 'Safari로 열기' 안내.
   이미 설치한 앱으로 열었으면 아무것도 안 띄움. 닫으면 3일 동안 안 띄움. 업데이트 방식은 그대로(설치 앱도 열 때마다 사이트에서 최신본) */
(function (root) {
  'use strict';
  var doc = root.document, ua = navigator.userAgent, KEY = 'mole.installGuideHiddenAt', HIDE_MS = 3 * 24 * 3600 * 1000;
  var standalone = root.matchMedia && root.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  var mobile = /Android|iPhone|iPad|iPod/i.test(ua);
  if (standalone || !mobile || root.top !== root.self) return;
  try { if (Date.now() - Number(root.localStorage.getItem(KEY) || 0) < HIDE_MS) return; } catch (e) { /* 저장 막힘이면 그냥 띄움 */ }
  var ios = /iPhone|iPad|iPod/i.test(ua), ko = /^ko/i.test(navigator.language || 'ko');
  var iosInApp = ios && /Instagram|FBAN|FBAV|BAND\/|everytimeApp|DaumApps|KAKAOSTORY|NAVER\(inapp|\bLine\//i.test(ua);
  var t = function (k, e) { return ko ? k : e; }, deferred = null, bar = null;
  root.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; if (bar) render(); });
  root.addEventListener('appinstalled', function () { hide(false); });

  function style() {
    var s = doc.createElement('style');
    s.textContent = '.mig{position:fixed;left:12px;right:12px;bottom:calc(env(safe-area-inset-bottom) + 12px);z-index:100000;display:flex;align-items:center;gap:10px;padding:10px 10px 10px 14px;'
      + 'border-radius:16px;background:#0b1020f2;border:1.5px solid #5ff3ff;box-shadow:0 6px 18px #000a,0 0 10px #5ff3ff55;color:#eafcff;font:15px/1.35 Jua,sans-serif;animation:mig-in .3s ease-out}'
      + '.mig p{margin:0;flex:1;min-width:0}.mig b{color:#7df3ff;font-weight:400}'
      + '.mig button{flex:none;border:0;border-radius:12px;font:inherit;cursor:pointer}'
      + '.mig .mig-go{padding:8px 14px;background:#5ff3ff;color:#06222a}.mig .mig-x{width:32px;height:32px;background:#ffffff1a;color:#cfefff;font-size:18px;line-height:1}'
      + '@keyframes mig-in{from{transform:translateY(120%);opacity:0}}';
    doc.head.appendChild(s);
  }
  function render() {
    var msg, go = null;
    if (iosInApp) msg = t('<b>앱처럼 전체화면</b>으로 하려면 오른쪽 위 <b>···</b> 를 눌러 <b>Safari로 열기</b>', 'For full screen, tap <b>···</b> and choose <b>Open in Safari</b>');
    else if (ios) msg = t('아래 <b>공유</b> 버튼 → <b>홈 화면에 추가</b> 하면 앱처럼 전체화면으로 즐겨요', 'Tap <b>Share</b> → <b>Add to Home Screen</b> to play full screen');
    else if (deferred) { msg = t('<b>앱으로 설치</b>하면 주소창 없이 전체화면으로 즐겨요', '<b>Install the app</b> to play full screen'); go = t('설치', 'Install'); }
    else msg = t('브라우저 메뉴 <b>⋮</b> → <b>홈 화면에 추가</b> 하면 앱처럼 즐겨요', 'Menu <b>⋮</b> → <b>Add to Home screen</b> to play like an app');
    if (root.FGH && root.FGH.I18N.tr) msg = root.FGH.I18N.tr(msg);
    bar.innerHTML = '<p>' + msg + '</p>' + (go ? '<button class="mig-go" type="button">' + go + '</button>' : '') + '<button class="mig-x" type="button" aria-label="' + t('닫기', 'Close') + '">×</button>';
    var b = bar.querySelector('.mig-go');
    if (b) b.addEventListener('click', function () { var d = deferred; deferred = null; d.prompt(); d.userChoice.then(function (c) { if (c && c.outcome === 'accepted') hide(false); else render(); }); });
    bar.querySelector('.mig-x').addEventListener('click', function () { hide(true); });
  }
  function hide(remember) {
    if (remember) try { root.localStorage.setItem(KEY, String(Date.now())); } catch (e) { /* 무시 */ }
    if (bar) { bar.remove(); bar = null; }
  }
  // 로딩 화면(#splash)이 끝난 뒤 띄움
  var tries = 0;
  (function wait() {
    var splash = doc.getElementById('splash');
    if (splash && splash.isConnected && getComputedStyle(splash).display !== 'none' && ++tries < 40) { setTimeout(wait, 1000); return; }
    style(); bar = doc.createElement('div'); bar.className = 'mig'; bar.setAttribute('role', 'note'); doc.body.appendChild(bar); render();
  })();
})(window);
