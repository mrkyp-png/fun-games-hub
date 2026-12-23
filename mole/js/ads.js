(function (root) {
  'use strict';
  // Phase 1 = 스텁. Phase 2 에서 banner/interstitial/rewarded 본문만 Capacitor AdMob 호출로 교체
  // (호출부는 그대로 둔다).
  function banner(el) {
    if (!el) return;
    el.classList.add('ad-banner');
    el.textContent = '광고';
    el.setAttribute('aria-hidden', 'true');
  }

  // 가짜 전면/리워드 오버레이. rewardMode=true 면 resolve 값이 boolean.
  // hint: 광고 카드에 덧붙일 안내 문구(선택) — 예: 채널 링크로 나가기 전 복귀 방법 안내.
  // resolve 값: true = 끝까지 봄(1.6s) / false = X 로 닫음(취소). interstitial·rewarded 동일.
  function fakeAd(rewardMode, hint) {
    return new Promise(function (resolve) {
      var v = document.createElement('div');
      v.className = 'ad-overlay';
      v.innerHTML = '<div class="ad-overlay-card">' +
        '<div class="ad-overlay-tag">광고</div>' +
        (hint ? '<div class="ad-overlay-hint">' + hint + '</div>' : '') +
        '<div class="ad-overlay-bar"><i></i></div>' +
        '<button type="button" class="ad-overlay-x game-close game-close--dialog" aria-label="닫기"><img src="assets/score/icon-close-red.svg" alt=""></button></div>';
      document.body.appendChild(v);
      var done = false;
      function finish(val) {
        if (done) return;
        done = true;
        v.remove();
        resolve(val);
      }
      // 닫기(✕)는 잠깐 뒤 배선 — 이 광고를 연 탭/더블탭의 합성 click 이 곧바로 닫는 것 방지.
      setTimeout(function () {
        v.querySelector('.ad-overlay-x').addEventListener('click', function () { finish(false); });
      }, 200);
      setTimeout(function () { finish(true); }, 1600);
    });
  }
  function interstitial(hint) { return fakeAd(false, hint); }
  // V2263 C: 어디서 보든 끝까지 본 광고는 광장 두더지 경험치도 줌(mole-growth.js)
  function rewarded() { return fakeAd(true).then(function (ok) { if (ok && root.MoleGame.Growth) root.MoleGame.Growth.adWatched(); return ok; }); }

  var api = { banner: banner, interstitial: interstitial, rewarded: rewarded };
  if (root) { root.MoleGame = root.MoleGame || {}; root.MoleGame.Ads = api; }
})(typeof window !== 'undefined' ? window : null);
