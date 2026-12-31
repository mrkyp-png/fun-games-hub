/* V2317 C 사용자 "다국적어 적용, 총 6개국어": 한국어·영어 말고 일본어·중국어 번체·스페인어·포르투갈어.
   게임 코드는 그대로 "한국어 아니면 영어"로 글을 만들고(I18N.lang), 화면에 나가는 영어 문장을 여기서 고른 언어(I18N.locale)로 바꾼다.
   번역 = mole/lang/<언어>.js(review/lang 에서 만듦). 번역이 없는 문장은 영어로 보인다. 새 글을 넣으면 review/lang 에도 추가할 것. */
(function (root) {
  'use strict';
  var I = root.FGH.I18N, locale = I.locale, doc = root.document;
  var INTL = { ko: 'ko', en: 'en', ja: 'ja', zh: 'zh-TW', es: 'es-419', pt: 'pt-BR' };
  I.intl = INTL[locale];
  I.LANGS = [['ko', '한국어'], ['en', 'English'], ['ja', '日本語'], ['zh', '繁體中文'], ['es', 'Español'], ['pt', 'Português']];
  doc.documentElement.lang = INTL[locale]; doc.documentElement.dataset.locale = locale;
  if (locale === 'ko' || locale === 'en') return;

  var exact = {}, templates = [], cache = new Map(), miss = /[?&]i18nmiss/.test(root.location.search) ? (root.__i18nMiss = {}) : null;
  var LETTERS = /[A-Za-z]{2}/;
  function norm(s) { return s.replace(/\s+/g, ' ').trim(); }
  I.translate = function (code, dict) {
    if (code !== locale) return;
    Object.keys(dict).forEach(function (en) {
      exact[en] = dict[en];
      if (!/\{\w+\}/.test(en)) return;
      var names = [], source = en.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{(\w+)\}/g, function (_, n) { names.push(n); return '(.+?)'; });
      if (LETTERS.test(en.replace(/\{\w+\}/g, ''))) templates.push({ re: new RegExp('^' + source + '$'), names: names, to: dict[en], size: en.length, loose: en.replace(/\{\w+\}/g, '').length > 14 });
    });
    templates.sort(function (a, b) { return b.size - a.size; });
  };
  function find(s) {
    if (Object.prototype.hasOwnProperty.call(exact, s)) return exact[s];
    // 앞뒤 기호·숫자를 떼고 찾기: "✨ GOLDEN! ×5", "Mission clear! +1000"
    var m = /^([^A-Za-z{]*)([\s\S]*?)([^A-Za-z}]*)$/.exec(s), core = m[2], tail = m[3];
    for (var i = Math.min(tail.length, 4); i >= 0; i--) { var k = (core + tail.slice(0, i)).trim(); if (Object.prototype.hasOwnProperty.call(exact, k)) return m[1] + exact[k] + tail.slice(i); }
    if (m[1]) for (var j = 1; j <= m[1].length; j++) { var q = s.slice(m[1].length - j).trim(); if (Object.prototype.hasOwnProperty.call(exact, q)) return m[1].slice(0, m[1].length - j) + exact[q]; }
    var colon = s.indexOf(' : '); if (colon > 0 && !/^Round \d/.test(s)) { var a = s.slice(0, colon), b = s.slice(colon + 3); return tr(a) + ' : ' + tr(b); }
    for (var t = 0; t < templates.length; t++) { var r = templates[t].re.exec(s); if (!r) continue;
      if (!templates[t].loose && r.slice(1).some(function (x) { return x.length > 26 || x.split(' ').length > 3; })) continue; /* 짧은 틀이 긴 문장을 잡지 않게 */ var out = templates[t].to; templates[t].names.forEach(function (n, x) { out = out.split('{' + n + '}').join(tr(r[x + 1])); }); return out; }
    if (s.indexOf(' · ') > 0) { var parts = s.split(' · '), done = parts.map(tr); if (done.join() !== parts.join()) return done.join(' · '); }
    return null;
  }
  function tr(text) {
    if (typeof text !== 'string' || !LETTERS.test(text) || text.length > 700 || /^\s*(No\. ?\d|\d+fps)/.test(text)) return text;
    var hit = cache.get(text); if (hit !== undefined) return hit;
    var out = find(norm(text));
    if (out === null) { if (miss) miss[norm(text)] = 1; out = text; }
    else out = /^\s*/.exec(text)[0] + out + /\s*$/.exec(text)[0]; // 앞뒤 빈칸 유지
    if (cache.size > 4000) cache.clear();
    cache.set(text, out); cache.set(out, out); return out; // 옮긴 글을 다시 옮기지 않음
  }
  I.tr = tr;

  // 버튼·이름표 안에 다 안 들어가면 글자를 줄임(언어마다 길이가 달라서). 화면에 보일 때 한 번씩 잼
  var tight = new Set(), BOX = 'button,.shop-card-name-box,.shop-card,.sr-tab,.rx-btn,.dr-btn,.lane-button';
  root.setInterval(function () {
    if (!tight.size || doc.hidden) return;
    tight.forEach(function (n) {
      var el = n.parentElement, box = el && el.closest(BOX);
      if (!n.isConnected || !box) { tight.delete(n); return; }
      var b = box.getBoundingClientRect(); if (!b.width || b.right < 0 || b.left > root.innerWidth) return; // 아직 안 보임
      tight.delete(n);
      var range = doc.createRange(); range.selectNodeContents(n); var r = range.getBoundingClientRect(); if (!r.width || r.height > parseFloat(root.getComputedStyle(el).fontSize) * 1.9) return; // 여러 줄 글은 그대로
      var left = b.left + 5, right = b.right - 5;
      box.querySelectorAll('img').forEach(function (i) { var q = i.getBoundingClientRect(); if (q.width && q.width < b.width * .45 && q.height < b.height * 1.5 && q.left < b.left + b.width * .3) left = Math.max(left, q.right - 2); });
      if (r.left >= left - 1 && r.right <= right + 1) return;
      var k = Math.max(.5, Math.min(1, (right - left) / r.width)); if (k > .985) return;
      el.style.setProperty('font-size', parseFloat(root.getComputedStyle(el).fontSize) * k * .98 + 'px', 'important');
    });
  }, 250);

  // 화면 글: 새로 생기거나 바뀐 글자를 그려지기 전에 바꿈
  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1, NOSCRIPT: 1 }, ATTRS = ['aria-label', 'placeholder', 'title', 'alt'];
  function textNode(n) { var p = n.parentNode; if (!p || SKIP[p.nodeName] || (p.closest && p.closest('[data-no-i18n]'))) return; var v = tr(n.data); if (v !== n.data) n.data = v; if (/\S{2}/.test(v)) tight.add(n); }
  function attributes(e) { for (var i = 0; i < ATTRS.length; i++) { var a = e.getAttribute(ATTRS[i]); if (a) { var v = tr(a); if (v !== a) e.setAttribute(ATTRS[i], v); } } }
  function walk(n) {
    if (n.nodeType === 3) { textNode(n); return; }
    if (n.nodeType !== 1 || SKIP[n.nodeName] && n.nodeName !== 'INPUT' && n.nodeName !== 'TEXTAREA') return;
    attributes(n); for (var c = n.firstChild; c; c = c.nextSibling) walk(c);
  }
  new MutationObserver(function (list) {
    for (var i = 0; i < list.length; i++) { var m = list[i];
      if (m.type === 'characterData') textNode(m.target); else if (m.type === 'attributes') attributes(m.target); else for (var k = 0; k < m.addedNodes.length; k++) walk(m.addedNodes[k]); }
  }).observe(doc.documentElement, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ATTRS });

  // 그림판에 쓰는 글(간판·게시판): 너비 재기와 그리기를 같은 글로
  var P = root.CanvasRenderingContext2D && root.CanvasRenderingContext2D.prototype;
  if (P) ['fillText', 'strokeText', 'measureText'].forEach(function (name) { var old = P[name]; P[name] = function (text) { if (typeof text === 'string') arguments[0] = tr(text); return old.apply(this, arguments); }; });
  doc.write('<script src="lang/' + locale + '.js?v=2321-C"><\/script>');
})(window);
