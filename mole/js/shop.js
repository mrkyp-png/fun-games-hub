(function (root) {
  'use strict';
  var MG = root.MoleGame;
  var T = function (k, p) { return root.FGH.I18N.t(k, p); };
  var I18N = function () { return root.FGH.I18N; };
  var GOLD_KEY = 'mole.skinGoldOwned';
  var SKIN_KEY = 'mole.hammerSkin';
  var GOLD_PRICE = 300;

  // 두더지팡 다이얼패드(lane-controls.js SVG.hearts/coins/tickets)와 같은 아이콘 재사용 —
  // 새 이미지 없이 앱 기존 아이콘 언어를 그대로 상점 카드 배지에 씀(사용자 지정).
  var ICONS = {
    hearts: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54z"/></svg>',
    coins: '<img class="shop-coins-stack" src="assets/shop-ui-v1452/coin4-button-left.png" alt="">',
    tickets: '<img class="ticket-note-icon" src="assets/ui-approved-v1476/ticket-single.webp" alt="">',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>'
  };

  // 하트 재화 카드 전용 아트 — 사용자 지정: "하트 이미지, 유튜브 이미지 파일에 하트 하나
  // 있잖아. 그걸로 써" + "작은하트 5~6개는 작은 하트 이미지 파일에 있는거 쓰고" — 두
  // 원본 파일에서 하트 하나·작은 하트 6개·광고아이콘을 각각 낱개로 잘라(배경 없음, 알파
  // 그대로) 카드별로 조합. 광고아이콘도 낱개(사용자 지정: "하트위에 일부 유튜브가 겹치게").
  var SHOP_ART = 'assets/shop-ui-v1450/';
  var CURRENCY_ART = 'assets/shop-ui-v1452/';
  function coinOption(n) { return '<img class="shop-coins-stack" src="' + CURRENCY_ART + 'coin-option-' + n + '-bright20.png" alt="">'; }
  function coinPurchaseIcon(n) { return '<img class="shop-purchase-coin" src="' + CURRENCY_ART + 'coin-option-' + n + '-bright20.png" alt="">'; }
  var HEART_ART = {
    heart: SHOP_ART + '11-heart.webp',
    minis: ['assets/shop/mini-1.png', 'assets/shop/mini-2.png', 'assets/shop/mini-3.png',
      'assets/shop/mini-4.png', 'assets/shop/mini-5.png', 'assets/shop/mini-6.png']
  };
  function heartGlints(kind) {
    return '<span class="shop-heart-glints shop-heart-glints--' + kind + '" aria-hidden="true"><i></i><i></i></span>';
  }
  function jarHeartMotion() {
    // Native 1382 x 1138 artwork coordinates; each patch stays clipped to red heart pixels.
    var hearts = [[430,450,155,85],[230,525,30,48],[180,690,50,83],[390,655,105,125],
      [630,760,100,120],[850,730,110,135],[916,503,55,45],[1140,630,65,95],
      [1230,752,35,45],[426,907,145,95],[790,975,100,60],[1080,902,100,88],[170,843,30,45]];
    return '<svg class="shop-jar-heart-motion" viewBox="0 0 1382 1138" aria-hidden="true"><defs>' +
      '<image id="shop-jar-source" href="' + SHOP_ART + 'heart-jar-full.png" width="1382" height="1138"/>' +
      '<filter id="shop-jar-red" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 1 -1 0 0 -0.2"/><feComponentTransfer><feFuncA type="linear" slope="8"/></feComponentTransfer></filter>' +
      '<mask id="shop-jar-red-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="1382" height="1138" style="mask-type:alpha"><use href="#shop-jar-source" filter="url(#shop-jar-red)"/></mask>' +
      hearts.map(function (h, i) { return '<clipPath id="shop-jar-heart-' + i + '"><ellipse cx="' + h[0] + '" cy="' + h[1] + '" rx="' + h[2] + '" ry="' + h[3] + '"/></clipPath>'; }).join('') +
      '<radialGradient id="shop-jar-gem"><stop stop-color="#fff2ef" stop-opacity=".5"/><stop offset=".5" stop-color="#ff91bd" stop-opacity=".28"/><stop offset="1" stop-color="#ff73a6" stop-opacity="0"/></radialGradient></defs>' +
      '<g mask="url(#shop-jar-red-mask)">' + hearts.map(function (h, i) {
        return '<g clip-path="url(#shop-jar-heart-' + i + ')"><g class="shop-jar-heart-beat" style="transform-origin:' + h[0] + 'px ' + h[1] + 'px;--beat-delay:-' + (i * .39).toFixed(2) + 's"><use href="#shop-jar-source"/><ellipse cx="' + h[0] + '" cy="' + h[1] + '" rx="' + h[2] + '" ry="' + h[3] + '" fill="url(#shop-jar-gem)"/></g></g>';
      }).join('') + '</g><path class="shop-jar-glint" style="transform-origin:315px 885px" d="M315 853L321 879L347 885L321 891L315 917L309 891L283 885L309 879Z"/>' +
      '<path class="shop-jar-glint" style="transform-origin:1080px 850px;animation-delay:-2.4s" d="M1080 824L1085 845L1106 850L1085 855L1080 876L1075 855L1054 850L1075 845Z"/></svg>';
  }
  function heroArt(kind) {
    if (kind === 'solo') return '<div class="hero-single-gem"><img alt="" class="hero-solo shop-heart-beat" src="' + HEART_ART.heart + '">' + heartGlints('solo') + '</div>';
    if (kind === 'ad') {
      return '<div class="hero-ad"><svg class="hero-ad-heart" viewBox="0 0 1254 1254" aria-hidden="true"><defs><clipPath id="shop-ad-heart-contour"><rect x="0" y="200" width="1254" height="1054"></rect></clipPath></defs><image href="' + HEART_ART.heart + '" width="1254" height="1254" clip-path="url(#shop-ad-heart-contour)"></image></svg>' +
        '<img class="hero-ad-icon" alt="" src="assets/ui-approved-v1476/ad-icon.webp">' + heartGlints('ad') + '</div>';
    }
    if (kind === 'jar') return '<div class="hero-jar-gem"><img class="hero-jar-full" alt="" src="' + SHOP_ART + 'heart-jar-full.png">' + jarHeartMotion() + '</div>';
    // 하트 묶음은 분리한 원본 하트를 개별 배치한다.
    var minis = HEART_ART.minis.map(function (src, i) {
      return '<img alt="" class="hero-mini hero-mini--' + i + ' shop-heart-beat" style="--beat-delay:-' + ((i + 1) * .75).toFixed(2) + 's" src="' + src + '">';
    }).join('');
    return '<div class="hero-pile"><img alt="" class="hero-pile-main shop-heart-beat" src="' + HEART_ART.heart + '">' + minis + heartGlints('pile') + '</div>';
  }
  function coinAdArt() {
    return '<div class="hero-ad hero-coin-ad"><img class="hero-coin-ad-coin" alt="" src="' + CURRENCY_ART + 'coin-option-05-bright20.png">' +
      '<img class="hero-ad-icon" alt="" src="assets/ui-approved-v1476/ad-icon.webp"></div>';
  }

  // 킹판취는 좌우 글러브 그림을 사용하고, 나머지 무기는 3D로 렌더한다.
  function weaponArt(w) {
    if (w.id === 'alipunch') {
      return '<div class="shop-weapon-motion" data-shop-motion="alipunch"><div class="inv-thumb inv-thumb--pair"><span class="king-glove"><img alt="" src="' + w.thumb + '"></span>' +
        '<span class="king-glove inv-thumb-mirror"><img alt="" src="' + w.thumb + '"></span><span class="inv-combo-word inv-combo-word--jab" aria-hidden="true">JAB!</span><span class="inv-combo-word inv-combo-word--cross" aria-hidden="true">CROSS!</span></div></div>';
    }
    return ''; // The other three weapons are rendered only by the 3D engine.
  }

  // 상점 "무기" 탭 = 아이템보관창(inventory-screen.js) 무기탭과 같은 4종(사용자 지정: "지금 있는
  // 뿅망치, 팡팡 캐논, 황금 묠니르, 알리 판취 넣어서 구성"). 가격은 참고 이미지 스타일을 맞추기
  // 위한 표시용 placeholder — 실제 구매 로직에 연결하지 않음(사용자: "일단 넣고 이후 수정").
  // price = 현금(원) 결제 가격, coinPrice = 게임 코인 결제 가격 — 사용자 지정: "코인으로
  // 살수도 있고, 현금으로도 살수 있다고"(두 가지 결제 수단 공존).
  var WEAPONS = [
    { id: 'hammer', name: '뿅망치', nameEn: 'Mallet', thumb: 'assets/inventory/ui-v1379/approved-mallet-redend-v1405.webp', price: null, coinPrice: null },
    { id: 'cannon', name: '팡팡 캐논', nameEn: 'Pang Pang Cannon', thumb: 'assets/weapons/cannon-a1-nol-v1392.png', price: 10000, coinPrice: 60000 },
    { id: 'goldhammer', name: '골드 묠니르', nameEn: 'Gold Mjolnir', thumb: 'assets/weapons/goldpaw-v1382.webp', price: 50000, coinPrice: 200000 },
    { id: 'alipunch', name: '돌주먹', nameEn: 'Stone Fist', thumb: 'assets/weapons/kingpunch-ingame-idle-v2118.webp', price: 100000, coinPrice: 400000 }
  ];

  function create(opts) {
    var el = opts.root;
    var scenery = MG.ShopScenery ? MG.ShopScenery.create(el) : null;
    var cardsEl = el.querySelector('[data-shop-cards]');
    var paneTemplate = cardsEl.cloneNode(false), paneCache = new Map(), paneEpoch = 0, paneWarmEpoch = -1;
    var cardsBoxEl = el.querySelector('.shop-cards-box');
    var productsViewport = document.createElement('div'); productsViewport.className = 'shop-product-viewport';
    cardsEl.parentNode.insertBefore(productsViewport, cardsEl); productsViewport.appendChild(cardsEl);
    var tabsEl = el.querySelector('[data-shop-tabs]');
    var backEl = el.querySelector('[data-shop-back]');
    if (backEl) backEl.addEventListener('click', function () { if (opts.onClose) opts.onClose(); });
    var bannerEl = el.querySelector('[data-shop-banner]');
    var dotsEl = el.querySelector('[data-shop-dots]');
    var shopLayoutFrame = 0, weaponModelsReady = Promise.resolve(), weaponArrivalPending = false;
    function shopLayoutBlocked() { return el.hidden || !el.clientWidth || el.classList.contains('asset-pop'); }
    function replayProductArrival() {
      if (!weaponArrivalPending || shopLayoutBlocked() || el.classList.contains('asset-preparing') || cardsEl.style.visibility === 'hidden' || cardsEl.dataset.paneReady !== 'true') return;
      weaponArrivalPending = false;
      cardsEl.classList.remove('shop-pane-arrival');
      var art = cardsEl.querySelectorAll('.shop-weapon-arrival');
      art.forEach(function (host) { host.classList.remove('shop-weapon-arrival'); });
      void cardsEl.offsetWidth;
      cardsEl.classList.add('shop-pane-arrival');
    }
    function scheduleShopLayout() {
      if (shopLayoutFrame) return;
      shopLayoutFrame = requestAnimationFrame(function () {
        shopLayoutFrame = 0;
        if (shopLayoutBlocked()) return;
        fitSkillCaptions(); centerShopTabArt(); alignCoinPrices();
        replayProductArrival();
      });
    }
    new MutationObserver(scheduleShopLayout).observe(el, { attributes: true, attributeFilter: ['hidden', 'class'] });
    if (root.ResizeObserver) {
      var layoutObserver = new ResizeObserver(scheduleShopLayout);
      layoutObserver.observe(el); layoutObserver.observe(cardsBoxEl); layoutObserver.observe(productsViewport);
      layoutObserver.observe(el.querySelector('.shop-tab-shell'));
    }
    el.addEventListener('load', scheduleShopLayout, true);
    el.addEventListener('animationend', function (event) {
      if (event.animationName === 'asset-pop' || event.animationName === 'shop-costume-arrive' || event.animationName === 'shop-caption-arrive') scheduleShopLayout();
    });
    if (document.fonts) { document.fonts.ready.then(scheduleShopLayout); document.fonts.addEventListener('loadingdone', scheduleShopLayout); }
    var balancesEl = document.createElement('div');
    balancesEl.className = 'shop-owned-balances';
    balancesEl.setAttribute('role', 'group');
    balancesEl.innerHTML = '<div class="shop-owned-balance shop-owned-balance--coin" data-shop-owned="coin">' + ICONS.coins + '<span></span></div>' +
      '<div class="shop-owned-balance shop-owned-balance--heart" data-shop-owned="heart"><img src="' + HEART_ART.heart + '" alt=""><span></span></div>' +
      '<div class="shop-owned-balance shop-owned-balance--ticket" data-shop-owned="ticket">' + ICONS.tickets + '<span></span></div>';
    cardsBoxEl.appendChild(balancesEl);
    var balanceTimer = null;
    function refreshShopBalances() {
      var english = I18N().lang === 'en';
      balancesEl.setAttribute('aria-label', english ? 'Your balances' : '보유 재화');
      balancesEl.querySelectorAll('[data-shop-owned]').forEach(function (box) {
        var kind = box.dataset.shopOwned;
        var value = kind === 'coin' ? MG.Economy.getCoins() : kind === 'heart' ? MG.Economy.getHearts() : MG.Economy.getTickets();
        var text = Math.max(0, value).toLocaleString(english ? 'en-US' : 'ko-KR');
        var number = box.querySelector('span');
        if (number.textContent !== text) number.textContent = text;
        box.setAttribute('aria-label', (english ? {coin:'Coins',heart:'Hearts',ticket:'Tickets'} : {coin:'코인',heart:'하트',ticket:'티켓'})[kind] + ' ' + text);
      });
    }
    // 제목 바는 생략하고, 상단 좌측 복귀는 Score 화면의 원본 아이콘으로 처리.

    // 카드 줄 좌우 화살표+점 페이지 표시(사용자 지정: "상점UI 파일처럼 화살표, 페이지 점들도").
    // 카드 폭이 이제 %기반(style.css .shop-card, 항상 3장 꽉 참)이라 고정 px 대신 실제 렌더된
    // 카드 폭을 매번 읽어씀 — 화면 크기 달라져도 항상 정확히 카드 1장 단위로 스크롤.
    function cardUnit() {
      var first = cardsEl.children[0];
      return first ? first.getBoundingClientRect().width + 10 : 118; // +10 = gap
    }
    // 화살표는 배너 안(우측)에 있어 renderBanner() 가 매번 새로 그림 — 거기서 바로 배선.
    function updateDots() {
      var n = TABS.length;
      dotsEl.innerHTML = '';
      for (var i = 0; i < n; i++) {
        var d = document.createElement('span');
        d.className = 'shop-dot';
        dotsEl.appendChild(d);
      }
      syncDots();
    }
    function syncDots() {
      var idx = TABS.findIndex(function (tab) { return tab.id === activeTab; });
      Array.prototype.forEach.call(dotsEl.children, function (d, i) {
        d.classList.toggle('shop-dot--on', i === idx);
      });
    }
    tabsEl.addEventListener('scroll', syncDots);

    // 가운데 카드 1장만 스윙하던 것 → 왼쪽부터 순차적으로 전체 카드에 스윙(사용자 지정:
    // "가운데만 주니 의미없다, 왼쪽부터 순차적으로"), 5초마다 한 바퀴씩.
    // 하트 카드 제목박스 순차 플래시(사용자 지정: "1번 카드부터 플래시 효과 순차적으로",
    // "스윙효과 끝나고 카드가 멈춰있을때 효과발동") — 각 카드 스윙(0.8s)이 끝난 직후 그
    // 카드부터 순서대로 발동.
    var SWING_MS = 800;
    setInterval(function () {
      var cards = cardsEl.children;
      if (!cards.length) return;
      Array.prototype.forEach.call(cards, function (c) {
        c.classList.remove('shop-card--swing');
        var nb = c.querySelector('.shop-card-name-box');
        if (nb) nb.classList.remove('shop-namebox-flash');
      });
      Array.prototype.forEach.call(cards, function (c, i) {
        setTimeout(function () {
          if (!c.classList.contains('shop-card')) return;
          void c.offsetWidth; // 리플로우 강제 — 같은 클래스 재부착해도 애니메이션 재실행되게
          c.classList.add('shop-card--swing');
        }, i * 220);
        setTimeout(function () {
          var nb = c.querySelector('.shop-card-name-box');
          if (!nb) return;
          void nb.offsetWidth;
          nb.classList.add('shop-namebox-flash');
        }, i * 220 + SWING_MS);
      });
    }, 5000);

    // 무기 탭 아이콘 — 후보 시트(뿅망치 만화 소프트해머, #7) 사용자 선택, 시계방향 45도 회전 +
    // 그라디언트/하이라이트로 입체감(사용자 지정: "7번으로 해서 시계방향 45도 회전, 입체감").
    var WEAPON_TAB_ICON = '<span class="shop-tab-swords"><span class="shop-tab-sword-arm shop-tab-sword--left"><img class="shop-tab-sword" src="assets/ui-approved-v1509/shop-tab-sword.png" alt=""></span><span class="shop-tab-sword-arm shop-tab-sword--right"><img class="shop-tab-sword" src="assets/ui-approved-v1509/shop-tab-sword.png" alt=""></span><i class="shop-tab-sword-spark" aria-hidden="true"></i></span>';

    // Independent, actual 2508px hand/ring layers; the ring itself has no glow.
    var SKILL_TAB_ICON = '<span class="skill-orb-icon" aria-hidden="true"><span class="skill-orb-art"><span class="skill-orb-hand-align"><img class="skill-orb-hand" src="assets/skill-tab-layers-20261030/hand-v2157.png" alt=""></span><span class="skill-orb-float"><span class="skill-orb-turn"><img class="skill-orb-ring" src="assets/skill-tab-v1519/ring-repaired-v2157.png" alt=""><i class="skill-orb-rim-light"></i></span><span class="skill-orb-sprite"></span></span></span></span>';

    // 하단 탭 아이콘 — 이모지(사용자 지정: "이모지나 이미지 넣어야함", 참고 이미지의 하트/망치/별/옷 자리).
    var TABS = [
      { id: 'currency', i18n: 'mole.shop.tabHeart', icon: '<img src="' + SHOP_ART + '11-heart.webp" alt="">' },
      { id: 'coin', i18n: 'mole.shop.tabCoin', icon: '<img class="shop-coin-option" src="' + CURRENCY_ART + 'coin-option-05-bright20.png" alt="">' },
      { id: 'ticket', i18n: 'mole.shop.tabTicket', icon: '<img class="ticket-note-icon" src="assets/ui-approved-v1476/ticket-stack-14.webp" alt="">' },
      { id: 'weapon', i18n: 'mole.shop.tabWeapon', icon: WEAPON_TAB_ICON },
      { id: 'skill', i18n: 'mole.shop.tabSkill', icon: SKILL_TAB_ICON },
      { id: 'costume', i18n: 'mole.shop.tabCostume', icon: '<img src="assets/ui-approved-v1509/shop-tab-costume.png" alt="">' }
    ];
    var activeTab = 'currency';
    var currencyFilter = null; // null=전체, 'heart'/'coin'/'ticket'=다이얼패드 캡슐 클릭으로 필터
    var selectedCoinBonusWeapon = null;

    var alphaBoundsBySrc = Object.create(null);
    var alphaMassCentersBySrc = Object.create(null);
    function centerVisibleImage(img) {
      if (!img.complete || !img.naturalWidth) {
        img.addEventListener('load', function () { centerVisibleImage(img); }, { once: true });
        return;
      }
      var src = img.currentSrc || img.src;
      if (img.classList.contains('shop-skill-icon') || img.closest('.skill-orb-icon')) {
        // Shop art uses a measured rim transform instead of alpha-mass centering.
        img.style.setProperty('translate', '0px 0px', 'important');
        return;
      }
      var bounds = alphaBoundsBySrc[src];
      if (!bounds) {
        try {
          var canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
          var context = canvas.getContext('2d', { willReadFrequently: true });
          context.drawImage(img, 0, 0);
          var pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
          var left = canvas.width, top = canvas.height, right = -1, bottom = -1;
          for (var y = 0; y < canvas.height; y++) for (var x = 0; x < canvas.width; x++) {
            if (pixels[(y * canvas.width + x) * 4 + 3] > 8) {
              if (x < left) left = x; if (x > right) right = x;
              if (y < top) top = y; if (y > bottom) bottom = y;
            }
          }
          bounds = right < left ? [0, 0, canvas.width, canvas.height] : [left, top, right + 1, bottom + 1];
          alphaBoundsBySrc[src] = bounds;
        } catch (e) { return; }
      }
      var rect = img.getBoundingClientRect();
      var scale = Math.min(rect.width / img.naturalWidth, rect.height / img.naturalHeight);
      var dx = (img.naturalWidth / 2 - (bounds[0] + bounds[2]) / 2) * scale;
      var dy = (img.naturalHeight / 2 - (bounds[1] + bounds[3]) / 2) * scale;
      img.style.setProperty('translate', dx.toFixed(2) + 'px ' + dy.toFixed(2) + 'px', 'important');
    }
    function centerIconVisualMass(img) {
      if (!img.complete || !img.naturalWidth) {
        img.addEventListener('load', function () { centerIconVisualMass(img); }, { once: true });
        return;
      }
      var src = img.currentSrc || img.src;
      var center = alphaMassCentersBySrc[src];
      if (!center) {
        try {
          var canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
          var context = canvas.getContext('2d', { willReadFrequently: true });
          context.drawImage(img, 0, 0);
          var pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
          var sumX = 0, sumY = 0, total = 0;
          for (var y = 0; y < canvas.height; y++) for (var x = 0; x < canvas.width; x++) {
            var alpha = pixels[(y * canvas.width + x) * 4 + 3];
            if (alpha > 8) { sumX += (x + 0.5) * alpha; sumY += (y + 0.5) * alpha; total += alpha; }
          }
          center = total ? [sumX / total, sumY / total] : [canvas.width / 2, canvas.height / 2];
          alphaMassCentersBySrc[src] = center;
        } catch (e) { return; }
      }
      var rect = img.getBoundingClientRect();
      var scale = Math.min(rect.width / img.naturalWidth, rect.height / img.naturalHeight);
      var dx = (img.naturalWidth / 2 - center[0]) * scale;
      var bounds = alphaBoundsBySrc[src] || [0, 0, img.naturalWidth, img.naturalHeight];
      var dy = (img.naturalHeight / 2 - (bounds[1] + bounds[3]) / 2) * scale;
      img.style.setProperty('translate', dx.toFixed(2) + 'px ' + dy.toFixed(2) + 'px', 'important');
    }
    function centerCoinAdArt() {
      var art = cardsEl.querySelector('.hero-coin-ad');
      if (!art) return;
      var images = Array.from(art.querySelectorAll(':scope > img'));
      if (images.some(function (img) { return !img.complete || !img.naturalWidth; })) {
        images.forEach(function (img) {
          if (!img.complete && !img._coinAdAlign) {
            img._coinAdAlign = true;
            img.addEventListener('load', function () { if (art.isConnected) centerCoinAdArt(); }, { once: true });
          }
        });
        return;
      }
      art.style.translate = 'none'; art.style.scale = 'none';
      var box = art.getBoundingClientRect(), left = Infinity, right = -Infinity;
      if (!box.width) return;
      images.forEach(function (img) {
        // Reuse the cached alpha bounds, but keep the original overlapping composition.
        centerVisibleImage(img);
        img.style.setProperty('translate', 'none', 'important');
        var bounds = alphaBoundsBySrc[img.currentSrc || img.src];
        if (!bounds) return;
        var rect = img.getBoundingClientRect();
        var fit = Math.min(rect.width / img.naturalWidth, rect.height / img.naturalHeight);
        var origin = rect.left - box.left + (rect.width - img.naturalWidth * fit) / 2;
        left = Math.min(left, origin + bounds[0] * fit);
        right = Math.max(right, origin + bounds[2] * fit);
      });
      if (!(right > left)) return;
      var scale = Math.min(1, Math.max(0, box.width - 8) / (right - left));
      art.style.translate = ((box.width / 2 - (left + right) / 2) * scale).toFixed(3) + 'px 0';
      art.style.scale = String(scale);
    }
    var kingMotionBounds = null;
    el.addEventListener('king-glove-ready', function () { kingMotionBounds = null; scheduleShopLayout(); });
    function measureKingMotion(unit) {
      if (kingMotionBounds) return kingMotionBounds;
      var images = Array.from(unit.querySelectorAll('.inv-thumb--pair > .king-glove')).map(function (glove) { return glove.querySelector('.shop-model-snapshot') || glove.querySelector('img'); });
      if (images.length !== 2 || Array.from(images).some(function (img) { return !img.complete || !img.naturalWidth; })) {
        images.forEach(function (img) { if (!img._kingFit) { img._kingFit = true; img.addEventListener('load', function () { requestAnimationFrame(centerShopTabArt); }, { once:true }); } });
        return null;
      }
      var canvas = document.createElement('canvas'), dpr = 4, pad = 30; canvas.width = 180 * dpr; canvas.height = 150 * dpr;
      var ctx = canvas.getContext('2d'); ctx.scale(dpr,dpr);
      var pair = unit.querySelector('.inv-thumb--pair');
      var tilt = parseFloat(getComputedStyle(pair).getPropertyValue('--kp-tilt')) || 30;
      function drawMove(move, side) { images.forEach(function (img,index) {
        if (side != null && side !== index) return;
        var glove = img.parentElement, w = glove.clientWidth, h = glove.clientHeight, fit = Math.min(w/img.naturalWidth,h/img.naturalHeight);
        ctx.save();
        ctx.translate(pad + glove.offsetLeft + w / 2, pad + glove.offsetTop + h / 2);
        ctx.rotate((index ? -tilt : tilt) * Math.PI / 180);
        if (index) ctx.scale(-1, 1);
        ctx.translate(move[0], move[1]);
        ctx.scale(-1, 1); // The shop swaps the artwork while keeping each slot's rotation.
        ctx.drawImage(img, -img.naturalWidth * fit / 2, -img.naturalHeight * fit / 2, img.naturalWidth * fit, img.naturalHeight * fit);
        ctx.restore();
      }); }
      function inkBounds() {
        var pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data,x0=canvas.width,y0=canvas.height,x1=0,y1=0;
        for(var y=0;y<canvas.height;y++)for(var x=0;x<canvas.width;x++)if(pixels[(y*canvas.width+x)*4+3]>64){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
        return {left:x0/dpr-pad, right:(x1+1)/dpr-pad, top:y0/dpr-pad, bottom:(y1+1)/dpr-pad};
      }
      drawMove([0,0], 0);
      var leftRest = inkBounds();
      ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
      drawMove([0,0], 1);
      var rightRest = inkBounds();
      var resting = {
        left: Math.min(leftRest.left, rightRest.left),
        right: Math.max(leftRest.right, rightRest.right),
        top: Math.min(leftRest.top, rightRest.top),
        bottom: Math.max(leftRest.bottom, rightRest.bottom)
      };
      drawMove([0,0], 0);
      drawMove([5,-6]);drawMove([10,0]);
      var extent = inkBounds();
      // 글러브뿐 아니라 마지막 충돌의 스파크·POWER UP 최대 크기도 포함한다.
      [['.inv-bump-spark',1.6],['.inv-bump-word',1.05]].forEach(function (entry) {
        var effect = unit.querySelector(entry[0]);
        if (!effect) return;
        var halfW = effect.offsetWidth * entry[1] / 2 + 2;
        var halfH = effect.offsetHeight * entry[1] / 2 + 2;
        extent.left = Math.min(extent.left, effect.offsetLeft - halfW);
        extent.right = Math.max(extent.right, effect.offsetLeft + halfW);
        extent.top = Math.min(extent.top, effect.offsetTop - halfH);
        extent.bottom = Math.max(extent.bottom, effect.offsetTop + halfH);
      });
      kingMotionBounds={w:resting.right-resting.left,h:resting.bottom-resting.top,x:(resting.left+resting.right)/2,y:(resting.top+resting.bottom)/2,motion:extent,gap:Math.max(0,rightRest.left-leftRest.right)};return kingMotionBounds;
    }
    function centerShopTabArt() {
      if (shopLayoutBlocked()) return;
      centerCoinAdArt();
      var sign = bannerEl.querySelector('.shop-weapon-sign');
      if (sign) centerVisibleImage(sign);
      centerShopSignText();
      el.querySelectorAll('[data-shop-motion]').forEach(function (unit) {
        var rect = unit.parentElement.getBoundingClientRect();
        var size = unit.dataset.shopMotion === 'cannon' ? [105.5, 88] : [112, 88];
        if (unit.dataset.shopMotion === 'alipunch') {
          var pairBox = unit.querySelector('.inv-thumb--pair');
          if (pairBox && pairBox.style.gap) { pairBox.style.removeProperty('gap'); kingMotionBounds = null; }
          var bounds = measureKingMotion(unit);
          var goldHost = cardsEl.querySelector('.shop-card-img-box[data-model="goldhammer"]');
          var goldBounds = goldHost && goldHost._shopWeaponBounds;
          if (goldHost && goldHost._shopOpaqueBounds) {
            var opaque = goldHost._shopOpaqueBounds;
            goldBounds = {top:.5+(opaque.top-.5)*.95,bottom:.5+(opaque.bottom-.5)*.95};
          }
          var goldRect = goldHost && goldHost.getBoundingClientRect();
          var goldLift = goldHost ? parseFloat(goldHost.style.getPropertyValue('--shop-weapon-lift')) || 0 : 0;
          var targetTop = goldBounds ? goldRect.top + goldBounds.top * goldRect.height + goldLift : rect.top + 4;
          var targetBottom = goldBounds ? goldRect.top + goldBounds.bottom * goldRect.height + goldLift : rect.bottom - 4;
          var kingCard = unit.closest('.shop-card');
          var kingTitle = kingCard.querySelector('.shop-card-name');
          var kingHost = unit.closest('.shop-card-img-box');
          var kingCaption = kingHost && kingHost.querySelector('.shop-weapon-caption');
          var safeTop = kingTitle ? kingTitle.getBoundingClientRect().bottom + 6 : rect.top;
          var safeBottom = kingCaption ? kingCaption.getBoundingClientRect().top - 6 : rect.bottom;
          targetTop = Math.max(targetTop, safeTop);
          targetBottom = Math.min(targetBottom, safeBottom);
          var scale = (targetBottom - targetTop) / (bounds?bounds.h:76);
          if (bounds && scale > 0) {
            var tilt = Math.PI / 6;
            var contactX = 10 * Math.cos(tilt);
            // Let the antialiased outlines meet at contact.
            var motion = Math.min(1, (bounds.gap + .2) / (2 * contactX));
            var arcY = (5 * Math.sin(tilt) - 6 * Math.cos(tilt)) * motion;
            var contactY = 10 * Math.sin(tilt) * motion;
            unit.style.setProperty('--kp-motion', motion);
            unit.style.setProperty('--kp-arc-offset-y', (Math.max(arcY, (safeTop - targetTop) / scale) - arcY) + 'px');
            unit.style.setProperty('--kp-contact-offset-y', (Math.min(contactY, (safeBottom - targetBottom) / scale) - contactY) + 'px');
            unit.style.setProperty('--shop-king-fx-y', bounds.y+'px');
            unit.style.setProperty('--shop-king-spark-size', bounds.h*.5+'px');
          }
          var cardRect = kingCard.getBoundingClientRect();
          var artWidth = Math.max(1, cardRect.width * 530 / 600 - 4);
          var motionWidth = bounds ? bounds.motion.right - bounds.motion.left : 125.4;
          var scaleX = Math.min(scale, artWidth / motionWidth);
          var artCenter = bounds ? (bounds.motion.left + bounds.motion.right) / 2 : 60;
          var centerShiftX = cardRect.left + cardRect.width / 2 - (rect.left + rect.width / 2);
          unit._shopGoldAligned = !!(goldBounds && bounds);
          unit.style.setProperty('--shop-weapon-scale',scale);
          unit.style.setProperty('--shop-weapon-scale-x',scaleX);
          unit.style.setProperty('--shop-weapon-shift-x', (centerShiftX + (60 - artCenter) * scaleX) + 'px');
          var desiredCenter = bounds ? targetBottom - bounds.h * scale / 2 : (targetTop+targetBottom)/2;
          var centerShift = unit._shopGoldAligned ? desiredCenter - (rect.top + rect.height / 2) : 0;
          unit.style.setProperty('--shop-weapon-shift-y',(centerShift + (bounds?(44-bounds.y)*scale:0))+'px');
          if (unit._shopGoldAligned) unit.parentElement.style.setProperty('--shop-king-offset-y','0px');
          // V2120 C 사용자: 대각선 배치(120×115 상자) — 주먹 보이는 높이 = 골드 묠니르 높이, 가로·세로 같은 배율
          var KP_VIS_H = 1.02, KP_VIS_CY = 3;
          var kpScale = Math.min((targetBottom - targetTop) / (115 * KP_VIS_H), artWidth / 120);
          unit.style.setProperty('--shop-weapon-scale', kpScale);
          unit.style.setProperty('--shop-weapon-scale-x', kpScale);
          unit.style.setProperty('--shop-weapon-shift-x', centerShiftX + 'px');
          unit.style.setProperty('--shop-weapon-shift-y', ((targetTop + targetBottom) / 2 - (rect.top + rect.height / 2) - KP_VIS_CY * kpScale) + 'px');
        } else unit.style.setProperty('--shop-weapon-scale', Math.min(rect.width * .82 / size[0], rect.height * .76 / size[1]));
      });
      el.querySelectorAll('.shop-tab-ico img').forEach(function (img) {
        centerVisibleImage(img);
      });
      el.querySelectorAll('.shop-card-badge--weapon > img, .hero-weapon, .hero-weapon-pair img, .shop-sale-currency, .shop-sale-item, .shop-sale-set img').forEach(centerVisibleImage);
      el.querySelectorAll('.shop-tab-ring').forEach(function (ring) {
        var img = ring.parentElement.querySelector('img'), rect = img.getBoundingClientRect(), box = ring.parentElement.getBoundingClientRect();
        var size = Math.min(rect.width, rect.height);
        ring.style.left = (rect.left - box.left + (rect.width - size) / 2) + 'px';
        ring.style.top = (rect.top - box.top + (rect.height - size) / 2) + 'px';
        ring.style.width = ring.style.height = size + 'px';
      });
      alignCoinReflections();
    }

    function done(keepWeaponPreview) {
      // Weapon purchases change balances/ownership, not the cards or their live models.
      if (!keepWeaponPreview || activeTab !== 'weapon') render();
      refreshHudFlyNumbers(); if (opts.onChange) opts.onChange();
    }

    function alignCoinReflections() {
      el.querySelectorAll('.shop-card--coin-small .shop-coin-small-art>img,.shop-coin-bulk-pile,.hero-coin-ad-coin').forEach(function (img) {
        var parent = img.parentElement, overlay = parent.querySelector(':scope > .shop-coin-reflection');
        if (!overlay) {
          var ticket = img.classList.contains('shop-ticket-arrive');
          overlay = document.createElement('span'); overlay.className = 'shop-coin-reflection' + (ticket ? ' shop-ticket-reflection' : ''); overlay.setAttribute('aria-hidden', 'true');
          overlay.innerHTML = '<i class="shop-coin-sweep"></i>' + (ticket ? '' : '<i class="shop-coin-glint"></i>') + (img.classList.contains('shop-coin-bulk-pile') ? '<i class="shop-coin-glint shop-coin-glint--second"></i>' : '');
          parent.appendChild(overlay);
          if (!img.complete) img.addEventListener('load', function () { if (img.isConnected) alignCoinReflections(); }, { once: true });
        }
        overlay.style.left = img.offsetLeft + 'px'; overlay.style.top = img.offsetTop + 'px';
        overlay.style.width = img.offsetWidth + 'px'; overlay.style.height = img.offsetHeight + 'px';
        overlay.style.maskImage = overlay.style.webkitMaskImage = 'url("' + img.getAttribute('src') + '")';
      });
      tabsEl.querySelectorAll('[data-shop-tab="coin"] .shop-tab-ico,[data-shop-tab="ticket"] .shop-tab-ico').forEach(function (icon) {
        var img = icon.querySelector('img'), overlay = icon.querySelector('.shop-tab-reflection');
        if (!overlay) { overlay = document.createElement('span'); overlay.className = 'shop-coin-reflection shop-tab-reflection'; overlay.innerHTML = '<i class="shop-coin-sweep"></i>'; overlay.setAttribute('aria-hidden', 'true'); icon.appendChild(overlay); }
        var rect = img.getBoundingClientRect(), box = icon.getBoundingClientRect();
        overlay.style.left = (rect.left - box.left) + 'px'; overlay.style.top = (rect.top - box.top) + 'px';
        overlay.style.width = rect.width + 'px'; overlay.style.height = rect.height + 'px';
        overlay.style.maskImage = overlay.style.webkitMaskImage = 'url("' + img.getAttribute('src') + '")';
      });
    }

    function showFinalConfirm(message, imageSrc, onConfirm, dialogKind) {
      var english = I18N().lang === 'en';
      var previous = el.querySelector('.shop-coin-choice-dialog');
      if (previous) previous.remove();
      var dialog = document.createElement('div');
      dialog.className = 'shop-coin-choice-dialog';
      if (dialogKind) dialog.classList.add('shop-coin-choice-dialog--' + dialogKind);
      dialog.setAttribute('role', 'dialog');
      dialog.setAttribute('aria-modal', 'true');
      dialog.innerHTML = '<div class="shop-coin-choice-card">' + (imageSrc ? '<img class="shop-coin-choice-art" src="' + imageSrc + '" alt="">' : '') +
        '<b class="shop-coin-choice-message"></b><div class="shop-coin-choice-actions">' +
        '<button type="button" class="shop-card-btn shop-coin-choice-action ws-action-frame shop-buy-frame" data-choice-action="confirm">' + (english ? 'Yes' : '예') + '</button>' +
        '<button type="button" class="shop-card-btn shop-coin-choice-action ws-action-frame shop-buy-frame shop-buy-frame--cancel" data-choice-action="cancel">' + (english ? 'No' : '아니요') + '</button></div></div>';
      dialog.querySelector('.shop-coin-choice-message').textContent = message;
      el.appendChild(dialog);
      var settled = false;
      function close() { settled = true; dialog.remove(); }
      dialog.addEventListener('click', function (event) {
        if (settled) return;
        if (event.target === dialog || event.target.closest('[data-choice-action="cancel"]')) { close(); return; }
        if (event.target.closest('[data-choice-action="confirm"]')) { close(); onConfirm(); }
      });
      dialog.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') { event.preventDefault(); close(); }
        if (event.key === 'Tab') {
          var buttons = dialog.querySelectorAll('button');
          if (event.shiftKey && document.activeElement === buttons[0]) { event.preventDefault(); buttons[1].focus(); }
          else if (!event.shiftKey && document.activeElement === buttons[1]) { event.preventDefault(); buttons[0].focus(); }
        }
      });
      dialog.querySelector('[data-choice-action="cancel"]').focus();
    }

    function buyProduct(sku) {
      var result = MG.ItemInventory.purchase(sku);
      if (result.ok) { done(sku.indexOf('weapon.') === 0); return; }
      if (result.reason === 'coins') alert(T('mole.shop.noCoin'));
      else alert(I18N().lang === 'en' ? 'Could not save. Please try again.' : '저장하지 못했습니다. 다시 시도해 주세요.');
    }
    function showProductPurchase(item) {
      var english = I18N().lang === 'en';
      var name = english ? item.nameEn : item.nameKo;
      var offer = MG.ItemInventory.offer(item.sku);
      if (!offer) return;
      var last = name.charCodeAt(name.length - 1);
      var objectMarker = last >= 0xAC00 && last <= 0xD7A3 && (last - 0xAC00) % 28 ? '을' : '를';
      var prompt = english ? 'Purchase ' + name + ' for ' + offer.price.toLocaleString('en-US') + ' coins?' :
        offer.price.toLocaleString('en-US') + ' 코인으로 ' + name + objectMarker + ' 구매하시겠습니까?';
      showFinalConfirm(prompt, null, function () { buyProduct(item.sku); }, item.sku.indexOf('weapon.') === 0 ? 'weapon-purchase' : '');
    }

    function showCoinWeaponSelection(bulkCard, english) {
      var previous = el.querySelector('.shop-coin-choice-dialog');
      if (previous) previous.remove();
      var dialog = document.createElement('div');
      dialog.className = 'shop-coin-choice-dialog';
      dialog.setAttribute('role', 'dialog');
      dialog.setAttribute('aria-modal', 'true');
      dialog.setAttribute('aria-label', english ? 'Choose a bonus weapon' : '보너스 무기 선택');
      dialog.innerHTML = '<div class="shop-coin-choice-card shop-coin-choice-card--weapon-select"></div>';
      el.appendChild(dialog);
      var card = dialog.querySelector('.shop-coin-choice-card');

      function renderChoices() {
        var choices = WEAPONS.filter(function (weapon) { return weapon.id !== 'hammer'; }).map(function (weapon) {
          var label = english ? weapon.nameEn : weapon.name;
          return '<button type="button" class="shop-coin-weapon-choice shop-coin-weapon-choice--dialog" data-coin-weapon="' + weapon.id + '"><img src="' + weapon.thumb + '" alt=""><span>' + label + '</span></button>';
        }).join('');
        card.innerHTML = '<b class="shop-coin-choice-message">' + (english ? 'Choose a bonus weapon' : '보너스 무기를 선택하세요') + '</b>' +
          '<div class="shop-coin-weapon-choices shop-coin-weapon-choices--dialog">' + choices + '</div>';
        card.querySelectorAll('[data-coin-weapon]').forEach(function (choice) {
          choice.addEventListener('click', function () {
            var weapon = WEAPONS.find(function (item) { return item.id === choice.dataset.coinWeapon; });
            if (weapon) renderWeaponConfirm(weapon);
          });
        });
      }

      function renderWeaponConfirm(weapon) {
        var label = english ? weapon.nameEn : weapon.name;
        var lastChar = label.charCodeAt(label.length - 1);
        var hasFinalConsonant = lastChar >= 0xAC00 && lastChar <= 0xD7A3 && (lastChar - 0xAC00) % 28 !== 0;
        var prompt = english ? 'Select ' + label + '?' : label + (hasFinalConsonant ? '을' : '를') + ' 선택하시겠습니까?';
        card.innerHTML = '<img class="shop-coin-choice-art" src="' + weapon.thumb + '" alt="">' +
          '<b class="shop-coin-choice-message">' + prompt + '</b>' +
          '<div class="shop-coin-choice-actions"><button type="button" class="shop-card-btn shop-coin-choice-action ws-action-frame shop-buy-frame" data-choice-action="confirm">' + (english ? 'Yes' : '예') + '</button>' +
          '<button type="button" class="shop-card-btn shop-coin-choice-action ws-action-frame shop-buy-frame shop-buy-frame--cancel" data-choice-action="cancel">' + (english ? 'No' : '아니요') + '</button></div>';
        card.querySelector('[data-choice-action="confirm"]').addEventListener('click', function () {
          selectedCoinBonusWeapon = weapon.id;
          bulkCard.dataset.selectedCoinWeapon = weapon.id;
          dialog.remove();
        });
        card.querySelector('[data-choice-action="cancel"]').addEventListener('click', renderChoices);
      }

      dialog.addEventListener('click', function (event) {
        if (event.target === dialog) dialog.remove();
      });
      renderChoices();
    }

    function defaultPurchasePrompt(name) {
      var english = I18N().lang === 'en';
      if (english) return 'Purchase ' + name + '?';
      var last = name.charCodeAt(name.length - 1);
      var hasFinalConsonant = last < 0xAC00 || last > 0xD7A3 || (last - 0xAC00) % 28 !== 0;
      return name + (hasFinalConsonant ? '을' : '를') + ' 구매하시겠습니까?';
    }

    function defaultSelectionPrompt(name) {
      var english = I18N().lang === 'en';
      if (english) return 'Select ' + name + '?';
      var last = name.charCodeAt(name.length - 1);
      var hasFinalConsonant = last < 0xAC00 || last > 0xD7A3 || (last - 0xAC00) % 28 !== 0;
      return name + (hasFinalConsonant ? '을' : '를') + ' 선택하시겠습니까?';
    }

    function card(opts2) {
      // opts2: { badge(html), name, price(text)|priceHtml(html, 코인아이콘+숫자용), btnText,
      // btnDisabled, onClick, equipped, btnPlain }
      // 가격줄(.shop-card-price)은 항상 버튼과 분리된 별도 줄 — priceHtml 이 있으면 코인
      // 아이콘+숫자 HTML 로(사용자 지정: "무기 코인 표기는 앞 재화의 코인에 뒤에 숫자형태로"),
      // 없으면 price 를 그냥 텍스트로.
      var c = document.createElement('div');
      c.className = 'shop-card' + (opts2.productClass ? ' ' + opts2.productClass : '') + (opts2.equipped ? ' shop-card--equipped' : '');
      var showPriceLine = !!(opts2.price || opts2.priceHtml);
      var btnClass = 'shop-card-btn' + (opts2.btnPlain ? ' shop-card-btn--plain' : ' ws-action-frame shop-buy-frame');
      c.innerHTML =
        '<div class="shop-card-badge' + (opts2.badgeClass ? ' ' + opts2.badgeClass : '') + '"></div>' +
        '<div class="shop-card-name"></div>' +
        (showPriceLine ? '<div class="shop-card-price"></div>' : '') +
        '<button type="button" class="' + btnClass + '"' + (opts2.btnDisabled ? ' disabled' : '') + '></button>';
      c.querySelector('.shop-card-badge').innerHTML = opts2.badge;
      c.querySelector('.shop-card-name').textContent = opts2.name;
      if (showPriceLine) {
        var priceEl = c.querySelector('.shop-card-price');
        if (opts2.priceHtml) { priceEl.innerHTML = opts2.priceHtml; priceEl.classList.add('shop-card-price--icon'); }
        else priceEl.textContent = opts2.price;
      }
      var btn = c.querySelector('.shop-card-btn');
      if (opts2.priceAmount) btn.innerHTML = ICONS.coins + '<b>' + opts2.priceAmount + '</b>';
      else btn.textContent = opts2.btnText;
      if (!opts2.btnDisabled && opts2.onClick) btn.addEventListener('click', function () {
        showFinalConfirm(opts2.confirmMessage || defaultPurchasePrompt(opts2.name), null, opts2.onClick);
      });
      return c;
    }

    // 하트 카드 3장 전용 템플릿(사용자 제공 참고 이미지 스타일) — 리본 배지+큰 아트+설명문+
    // 보상 알약+가격/버튼. 무기·코스튬·코인 카드(card())와는 완전히 분리된 별도 마크업이라
    // 서로 영향 없음.
    // desc 는 선택(무기 카드는 설명문 없이 이름+이미지+코인가+가격버튼 4단만 사용 — 사용자
    // 지정: "무기카드는 광고 보고 하트+1 카드 타입으로"), pillIcon 은 기본 하트, 무기는 코인.
    function heartCard(o) {
      var c = document.createElement('div');
      c.className = 'shop-card shop-card--rich shop-card--' + o.theme + (o.productClass ? ' ' + o.productClass : '');
      var btnClass = 'shop-card-btn shop-card-btn--rich ws-action-frame shop-buy-frame' + (o.theme === 'blue' ? ' shop-card-btn--ad' : '');
      var hasDesc = o.desc != null;
      c.innerHTML =
        '<div class="shop-card-name-box"><div class="shop-card-name"></div></div>' +
        '<div class="shop-card-img-box"><div class="shop-card-badge shop-card-badge--hero"></div></div>' +
        (hasDesc ? '<div class="shop-card-desc"></div>' : '') +
        '<div class="shop-card-pill' + (o.pillClass ? ' ' + o.pillClass : '') + '">' +
        (o.pillIcon || ICONS.hearts) + '<span></span></div>' +
        '<button type="button" class="' + btnClass + '"' + (o.btnDisabled ? ' disabled' : '') + '></button>';
      c.querySelector('.shop-card-badge--hero').innerHTML = o.art;
      c.querySelector('.shop-card-name').textContent = o.name;
      if (hasDesc) c.querySelector('.shop-card-desc').textContent = o.desc;
      c.querySelector('.shop-card-pill span').textContent = o.pillText;
      var btn = c.querySelector('.shop-card-btn');
      btn.innerHTML = o.btnHtml;
      if (o.disabledReason) { btn.title = o.disabledReason; btn.setAttribute('aria-label', o.disabledReason); }
      if (!o.btnDisabled && o.onPreview) btn.addEventListener('click', o.onPreview);
      else if (!o.btnDisabled && o.onClick) btn.addEventListener('click', function () {
        showFinalConfirm(o.confirmMessage || defaultPurchasePrompt(o.name), null, o.onClick);
      });
      return c;
    }

    function renderCurrencyCards() {
      cardsEl.innerHTML = '';
      var english = I18N().lang === 'en';
      var defs = [
        { kind: 'heart', rich: true, theme: 'pink', art: heroArt('solo'), name: english ? '+1 heart' : '하트 +1', desc: english ? 'Get 1 heart.' : '하트를 1개 획득합니다.', pillText: '+1',
          btnHtml: coinOption('01') + '<b>500</b>', btnDisabled: MG.Economy.getCoins() < 500, /* 사용자: 하트 1개 500코인 */
          onClick: function () { if (MG.Economy.spendCoins(500)) { MG.Economy.addHearts(1); done(); } else alert(T('mole.shop.noCoin')); } },
        { kind: 'heart', rich: true, theme: 'pink', art: heroArt('pile'), productClass: 'shop-card--heart-pile', name: english ? '10 hearts' : '하트 ×10', desc: english ? 'Get 10 hearts.' : '하트를 10개 획득합니다.', pillText: '×10',
          btnHtml: coinOption('06') + '<b>4,500</b>', btnDisabled: MG.Economy.getCoins() < 4500,
          onClick: function () { if (MG.Economy.spendCoins(4500)) { MG.Economy.addHearts(10); done(); } else alert(T('mole.shop.noCoin')); } },
        { kind: 'heart', rich: true, theme: 'pink', art: heroArt('jar'), name: english ? '30 hearts' : '하트 ×30', desc: english ? 'Get 30 hearts.' : '하트를 30개 획득합니다.', pillText: '×30',
          btnHtml: coinOption('09') + '<b>12,000</b>', btnDisabled: MG.Economy.getCoins() < 12000,
          onClick: function () { if (MG.Economy.spendCoins(12000)) { MG.Economy.addHearts(30); done(); } else alert(T('mole.shop.noCoin')); } },
        { kind: 'heart', rich: true, theme: 'blue', art: heroArt('ad'), name: english ? 'Watch ad: +1 heart' : '광고 보고 하트 +1', desc: english ? 'Get 1 heart after watching an ad.' : '광고 시청 후 하트 1개 획득.', pillText: '+1',
          confirmMessage: english ? 'Watch an ad to get 1 heart?' : '광고를 시청하고 하트 1개를 받으시겠습니까?',
          btnHtml: '<b>' + T('mole.shop.watchAdBtn') + '</b>', btnDisabled: false,
          onClick: function () { MG.Ads.rewarded().then(function (ok) { if (ok) { MG.Economy.addHearts(1); done(); } }); } }
      ];
      // 다이얼패드 착지 캡슐 클릭 시 그 재화만(사용자 지정: "각 버튼을 누르면 상품이 각 재화별로").
      var filtered = currencyFilter ? defs.filter(function (d) { return d.kind === currencyFilter; }) : defs;
      if (!filtered.length) {
        cardsEl.innerHTML = '<p class="shop-soon">' + T('mole.inv.soon') + '</p>';
        return;
      }
      filtered.forEach(function (d) { cardsEl.appendChild(d.rich ? heartCard(d) : card(d)); });
    }

    // 뿅망치(무료 기본무기)만 기존 카드 그대로, 나머지(캐논/골드묠니르/알리판취)는 하트 카드와
    // 같은 리치 카드 타입으로(사용자 지정: "무기카드는 광고 보고 하트+1 카드 타입으로 변경... 단
    // 뿅망치는 그대로 둬야함. 제일 위의 박스에는 무기 이름, 중간 박스엔 무기 이미지, 아래에는
    // 코인+가격, 파란박스에는... 50,000원"). 위=이름, 중간=이미지, 알약=코인가(정보용),
    // 버튼(파란, 광고카드와 동일 스타일)=현금가.
    function renderWeaponCards() {
      cardsEl.innerHTML = '';
      var locked = !!(opts.gameInProgress && opts.gameInProgress());
      var productClass = 'shop-card--weapon-product' + (I18N().lang === 'en' ? ' shop-card--weapon-en' : '');
      WEAPONS.forEach(function (w) {
        var name = I18N().lang === 'en' ? w.nameEn : w.name;
        // 이미 장착 중이어도 버튼은 계속 눌러 "구매" 가능(사용자 지정: "최대한 계속 구매할 수
        // 있게, 누르면 복귀") — 잠금(라운드 진행 중)만 비활성화 사유로 남김. 장착 표시(테두리)는
        // 아이템보관창 전용(사용자 지정: "상점하고 아이템은 유사하지만 엄연히 다른거다").
        if (w.id === 'hammer') {
          // The default weapon is informational; this card has no purchase/equip action.
          cardsEl.appendChild(card({
            productClass: productClass,
            badge: '',
            badgeClass: 'shop-card-badge--weapon shop-card-badge--default-weapon',
            name: name,
            priceHtml: null,
            btnText: T('mole.shop.default'),
            btnDisabled: true
          }));
          return;
        }
        cardsEl.appendChild(heartCard({
          theme: 'pink', productClass: productClass,
          art: weaponArt(w),
          name: name,
          pillIcon: ICONS.coins,
          pillClass: 'shop-card-pill--coin', // 사용자 지정: "코인 이미지는 1.5배 크게, 노란색으로"
          pillText: w.coinPrice.toLocaleString(),
          btnHtml: coinOption('06') + '<b>' + w.coinPrice.toLocaleString('en-US') + '</b>',
          btnDisabled: locked,
          onPreview: function () { showProductPurchase({ sku: 'weapon.' + w.id, nameKo: w.name, nameEn: w.nameEn }); }
        }));
        var summaries = {
          cannon: ['연타 확률 10%', '10% burst chance'],
          goldhammer: ['지진 연타 확률 15%', '15% quake burst chance'],
          alipunch: ['무적 확률 20%', '20% invincibility chance']
        };
        var caption = document.createElement('p'); caption.className = 'shop-weapon-caption';
        var text = document.createElement('span'); text.textContent = summaries[w.id][I18N().lang === 'en' ? 1 : 0]; caption.appendChild(text);
        cardsEl.lastElementChild.querySelector('.shop-card-img-box').appendChild(caption);
      });
      requestAnimationFrame(fitSkillCaptions);
    }

    function renderPendingProducts(items, productClass, options) {
      cardsEl.innerHTML = '';
      var english = I18N().lang === 'en';
      options = options || {};
      items.forEach(function (item) {
        cardsEl.appendChild(heartCard({
          theme: 'pink', productClass: 'shop-card--sale' + (productClass ? ' ' + productClass : ''), art: item.art,
          name: english ? item.nameEn : item.nameKo, desc: null, pillText: '',
          btnHtml: item.coinPrice ? coinOption('06') + '<b>' + item.coinPrice.toLocaleString('en-US') + (options.hideCoinLabel ? '' : english ? ' coins' : ' 코인') + '</b>' :
            '<b>' + (english ? 'Offer setup pending' : '상품·가격 확정 후 판매') + '</b>', btnDisabled: !options.onPreview,
          onPreview: options.onPreview ? function () { options.onPreview(item); } : null
        }));
      });
    }

    function renderSkillCards() {
      var english = I18N().lang === 'en';
      var descriptions = {
        shield: { quantity: 10, ko: '폭탄 오타격 1회 방어', en: 'Blocks one mistaken bomb hit', setKo: '실드 x15', setEn: 'Shield x15' },
        targeting: { quantity: 30, ko: '타겟팅 샷 1회', en: 'Targeting shot once', setKo: '타겟팅 x35', setEn: 'Targeting x35' },
        ai: { quantity: 10, ko: 'AI 히트 러시 10초', en: 'AI hit rush for 10s', setKo: 'AI x12', setEn: 'AI x12' }
      };
      var sparklePoints = {
        shield: [[30.4,25.9,12,0],[67.6,24.8,12,.7],[77.4,61.2,12,1.4],[26.2,68.9,13,2.1],[35.5,78.1,9,2.8]],
        targeting: [[35.5,29.4,12,.25],[33.6,66.3,12,1.1],[74,70,11,1.8]],
        ai: [[51,19.5,7,.1],[25.9,32.5,8,.7],[20,43.6,7,1.5],[75.8,33.4,7,2.3],[48.6,81.7,6,2.9]],
        set: [[15.8,17.4,8,0],[40,17.8,6,.7],[13.4,44.2,8,1.4],[45,39.7,7,2.1],[43.8,12,7,2.8],[85.5,20.1,7,.4],[84.5,48,8,1.1],[21,61.3,8,1.8],[79,61.3,8,2.5],[34.5,56.4,7,.2],[50,47.5,5,1],[66.5,54,5,2],[49.6,88.4,5,3]]
      };
      function sparkleLayer(id) {
        return sparklePoints[id].map(function (point) {
          return '<i class="shop-skill-sparkle" aria-hidden="true" style="--spark-x:' + point[0] + '%;--spark-y:' + point[1] + '%;--spark-size:' + point[2] + '%;--spark-delay:-' + point[3] + 's"></i>';
        }).join('');
      }
      function skillImage(id, single) {
        var rims = {
          shield: [627.3446314019238, 627.5717925387673, 987.6406185656668, 988.1715000589937],
          targeting: [626.5608097147342, 625.3258760885784, 977.8968851682131, 979.427370722971],
          ai: [626.9983455919864, 627.305248952077, 985.4905202182282, 986.2705867459962]
        };
        var rim = rims[id], size = 1254, diameter = size * 360.63 / 460;
        var sx = diameter / rim[2], sy = diameter / rim[3];
        var tx = (size / 2 - rim[0]) * sx / size * 100;
        var ty = (size / 2 - rim[1]) * sy / size * 100;
        return '<img class="shop-skill-icon' + (single ? ' shop-sale-item' : '') + '" data-shop-skill="' + id + '" data-skill-rim="' + rim.join(',') + '" style="--skill-rim-scale-x:' + sx + ';--skill-rim-scale-y:' + sy + ';--skill-rim-x:' + tx + '%;--skill-rim-y:' + ty + '%" alt="" src="assets/skills/shop-hd-v1484/' + id + '-clean.webp">';
      }
      function skillArt(id) {
        return '<div class="shop-skill-product"><div class="shop-skill-visual shop-skill-visual--' + id + '">' + skillImage(id, true) + sparkleLayer(id) + '<span class="shop-skill-count-slot"><b class="shop-skill-quantity">x' + descriptions[id].quantity + '</b></span></div>' +
          '<p class="shop-skill-caption"><span>' + descriptions[id][english ? 'en' : 'ko'] + '</span></p></div>';
      }
      var allSkills = '<div class="shop-skill-product shop-skill-product--bundle">' +
        '<div class="shop-skill-visual shop-skill-visual--bundle">' +
        '<img class="shop-skill-bundle-image" alt="' + (english ? 'Shield, targeting and AI skill set' : '실드·타겟팅·AI 스킬 세트') + '" src="assets/skills/shop-hd-v1484/set-triangle-clean.webp">' +
        sparkleLayer('set') + '</div>' +
        '<p class="shop-skill-caption shop-skill-caption--bundle"><span class="shop-skill-bundle-counts">' +
        ['shield', 'targeting', 'ai'].map(function (id) {
          return '<span>' + descriptions[id][english ? 'setEn' : 'setKo'] + '</span>';
        }).join('') + '</span></p></div>';
      renderPendingProducts([
        { sku: 'skill.shield', nameKo: '실드 묶음', nameEn: 'Shield pack', art: skillArt('shield'), coinPrice: 5000 },
        { sku: 'skill.targeting', nameKo: '타겟팅 묶음', nameEn: 'Targeting pack', art: skillArt('targeting'), coinPrice: 15000 },
        { sku: 'skill.ai', nameKo: 'AI 묶음', nameEn: 'AI pack', art: skillArt('ai'), coinPrice: 30000 },
        { sku: 'skill.set', nameKo: '스킬 세트', nameEn: 'Skill set', art: allSkills, coinPrice: 45000 }
      ], 'shop-card--skill' + (english ? ' shop-card--skill-en' : ''), { hideCoinLabel: true, onPreview: showProductPurchase });
      requestAnimationFrame(fitSkillCaptions);
    }

    function fitSkillCaptions() {
      if (shopLayoutBlocked()) return;
      cardsEl.querySelectorAll('.shop-skill-caption:not(.shop-skill-caption--bundle)>span,.shop-skill-bundle-counts,.shop-costume-effect,.shop-weapon-caption>span').forEach(function (label) {
        label.style.fontSize = '';
        var style = getComputedStyle(label), size = parseFloat(style.fontSize), width;
        if (label.classList.contains('shop-skill-bundle-counts')) {
          width = Array.from(label.children).reduce(function (total, child) { return total + child.getBoundingClientRect().width; }, 0) + (parseFloat(style.columnGap) || 0) * Math.max(0, label.children.length - 1);
        } else {
          var ctx = document.createElement('canvas').getContext('2d'); ctx.font = style.fontWeight + ' ' + size + 'px ' + style.fontFamily; width = ctx.measureText(label.textContent).width;
        }
        var available = label.parentElement.clientWidth;
        if (width > available && available > 0) label.style.fontSize = Math.floor(size * available / width * 10) / 10 + 'px';
      });
    }

    function renderCostumeCards() {
      var teams = MG.CostumeTeams.teams();
      var english = I18N().lang === 'en';
      function outfit(team) { return MG.CostumeTeams.previewArt(team, 'outfit'); }
      function costumeArt(art, isSet, team) {
        return '<div class="shop-costume-product" data-shop-team="' + (team || 'set') + '"><div class="shop-costume-visual' + (isSet ? ' shop-costume-visual--set' : '') + '">' + art + '</div>' +
          '<p class="shop-costume-effect"><span>' + (isSet ? T('mole.cos.setEffects') : MG.CostumeTeams.effectLabel(team)) + '</span> <b>' +
          (isSet ? '' : MG.CostumeTeams.formatEffectValue(team, 0)) + '</b></p></div>';
      }
      var allCostumes = '<div class="shop-costume-set-art">' + teams.map(function (team) {
        var label = (english ? team.nameEn : team.nameKo) + ' 3D';
        return '<div class="shop-costume-set-piece" data-costume-set-item="' + team.preview +
          '" data-shop-costume-model="' + team.preview + '" data-costume-label="' + label + '"></div>';
      }).join('') + '</div>';
      var products = teams.map(function (team) {
        var label = (english ? team.nameEn : team.nameKo) + ' 3D';
        var preview = '<div class="shop-costume-model" data-shop-costume-model="' + team.preview + '" data-costume-label="' + label + '">' +
          '<img class="shop-costume-fallback" alt="" src="' + outfit(team) + '"></div>';
        return { sku: 'costume.' + team.id, nameKo: team.nameKo, nameEn: team.nameEn,
          art: costumeArt(preview, false, team.id), coinPrice: MG.ItemInventory.offer('costume.' + team.id).price };
      });
      products.push({ sku: 'costume.set', nameKo: '코스튬 세트', nameEn: 'Costume set', art: costumeArt(allCostumes, true),
        coinPrice: MG.ItemInventory.offer('costume.set').price });
      renderPendingProducts(products, 'shop-card--costume', { hideCoinLabel: true, onPreview: showProductPurchase });
    }

    function renderCoinCards() {
      cardsEl.innerHTML = '';
      var english = I18N().lang === 'en';
      var rewardImages = {
        cannon: 'assets/weapon-stills-v1509/cannon-hero.png',
        goldhammer: 'assets/weapon-stills-v1509/goldhammer-15.png',
        alipunch: 'assets/weapons/kingpunch-ingame-pair-v2118.webp'
      };
      var bulkRounds = ['cannon', 'goldhammer', 'alipunch'].map(function (weaponId, index) {
        var round = index + 1;
        var weapon = WEAPONS.find(function (item) { return item.id === weaponId; });
        var label = english ? (round + (round === 1 ? 'st' : round === 2 ? 'nd' : 'rd') + ' purchase') : round + '회차';
        var weaponLabel = english ? weapon.nameEn : weapon.name;
        var rewardArt = '<img src="' + rewardImages[weaponId] + '" alt="">';
        return '<div class="shop-coin-bulk-reward"><span class="shop-coin-bulk-step">' + label + '</span>' + rewardArt + '<span class="shop-coin-bulk-reward-name">' + weaponLabel + '</span></div>';
      }).join('');
      var bulkArt = '<div class="shop-coin-bulk-art">' +
        '<img class="shop-coin-bulk-pile" src="' + CURRENCY_ART + 'coin-option-09-bright20.png" alt="">' +
        '<div class="shop-coin-bulk-details"><b class="shop-coin-bulk-summary">' +
        (english ? '2,700,000 coins<br>+30% bonus + 1 weapon' : '2,700,000 코인<br>30% 보너스 + 무기 1종') +
        '</b><div class="shop-coin-bulk-rewards">' + bulkRounds + '</div><div class="shop-coin-bulk-choice">' +
        '<b class="shop-coin-bulk-choice-title">' +
        (english ? 'Weapon selection available from 4th purchase' : '4회차부터 무기 선택 가능') +
        '</b></div></div></div>';
      // 사용자: 현금 팩 가격 사다리(V2235 C) — 첫 결제 소액부터, 많이 살수록 보너스 큼(기준 1원 ≈ 17코인)
      [
        { won: 1200, coins: 20000, img: '01', ko: '스타터 팩', en: 'Starter pack', tagKo: '첫 결제 2배', tagEn: 'First buy x2' }, /* 사용자: 스타터 팩만 이름, 나머지는 코인 개수가 제목 */
        { won: 5900, coins: 100000, img: '09' }, /* 사용자: 스타터 팩 외엔 리저브 팩 코인 그림 */,
        { won: 12000, coins: 220000, img: '09', tagKo: '+10% 보너스', tagEn: '+10% bonus' },
        { won: 33000, coins: 650000, img: '09', tagKo: '+15% 보너스', tagEn: '+15% bonus' },
        { won: 59000, coins: 1250000, img: '09', tagKo: '+20% 보너스', tagEn: '+20% bonus' }
      ].forEach(function (pack, i) {
        var coinsLabel = pack.coins.toLocaleString('en-US'), wonLabel = pack.won.toLocaleString('en-US'), coinsText = coinsLabel + (english ? ' coins' : ' 코인'), name = pack.ko ? (english ? pack.en : pack.ko) : coinsText;
        cardsEl.appendChild(heartCard({
          theme: 'pink', productClass: 'shop-card--sale shop-card--coin-small',
          art: '<div class="shop-coin-small-art"><img src="' + CURRENCY_ART + 'coin-option-' + pack.img + '-bright20.png" alt="">' +
            (pack.ko ? '<b>' + coinsText + '</b>' : '') + (pack.tagKo ? '<b class="shop-coin-pack-tag">' + (english ? pack.tagEn : pack.tagKo) + '</b>' : '') + '</div>',
          name: name, pillText: coinsLabel,
          btnHtml: '<b>₩&nbsp;' + wonLabel + '</b>', btnDisabled: true,
          disabledReason: english ? 'Cash payments coming soon' : '원화 결제 준비 중',
          confirmMessage: english ? 'Purchase ' + name + ' for ₩' + wonLabel + '?' : name + (pack.ko ? '을 ' : '를 ') + wonLabel + '원에 구매하시겠습니까?',
          onClick: function () {}
        }));
        // 사용자: 광고 카드는 스타터 팩 바로 오른쪽
        if (i === 0) cardsEl.appendChild(heartCard({
          theme: 'blue', productClass: 'shop-card--coin-ad', art: coinAdArt(),
          name: english ? 'Ad · 100 coins' : '광고 · 100 코인', pillText: '100',
          btnHtml: '<b>' + T('mole.shop.watchAdBtn') + '</b>',
          btnDisabled: false,
          confirmMessage: english ? 'Watch an ad to get 100 coins?' : '광고를 시청하고 100 코인을 받으시겠습니까?',
          onClick: function () {
            MG.Ads.rewarded().then(function (ok) { if (ok) { MG.Economy.addCoins(100); done(); } });
          }
        }));
      });
      var bulkCard = heartCard({
        theme: 'pink', productClass: 'shop-card--sale shop-card--coin-bulk', art: bulkArt,
        name: english ? 'Reserve pack' : '리저브 팩', pillText: '2,700,000',
        btnHtml: '<b>₩&nbsp;119,000</b>', btnDisabled: true,
        disabledReason: english ? 'Cash payments coming soon' : '원화 결제 준비 중',
        confirmMessage: english ? 'Purchase the Reserve Pack for ₩119,000?' : '리저브 팩을 119,000원에 구매하시겠습니까?',
        onClick: function () { showCoinWeaponSelection(bulkCard, english); }
      });
      cardsEl.appendChild(bulkCard);
    }

    function renderTicketCards() {
      cardsEl.innerHTML = '';
      var english = I18N().lang === 'en';
      var artPath = 'assets/ui-approved-v1476/';
      function packArt(option, bonus) {
        return '<div class="shop-coin-small-art shop-ticket-pack-art"><img class="shop-ticket-arrive" src="' + artPath + 'ticket-stack-' + option + '.webp" alt=""><b>' +
          (bonus ? (english ? '+' + bonus + ' bonus tickets' : '+' + bonus + '장 추가 지급') : '') + '</b></div>';
      }
      function buyTickets(cost, count) {
        if (MG.Economy.spendCoins(cost)) { MG.Economy.addTickets(count, true); done(); }
        else alert(T('mole.shop.noCoin'));
      }
      [
        { count: 10, bonus: 0, cost: 4500, art: '02', coin: '01' }, /* 사용자: 티켓 = 하트와 같은 값 */
        { count: 30, bonus: 0, cost: 12000, art: '08', coin: '06' },
        { count: 100, bonus: 0, cost: 35000, art: '11', coin: '09' }
      ].forEach(function (pack) {
        var total = pack.count + pack.bonus;
        var costLabel = pack.cost.toLocaleString('en-US');
        var quantity = pack.count + (pack.bonus ? ' + ' + pack.bonus : '');
        cardsEl.appendChild(heartCard({
          theme: 'pink', productClass: 'shop-card--sale shop-card--coin-small shop-card--ticket-small',
          art: packArt(pack.art, pack.bonus), name: english ? pack.count + ' tickets' : '티켓 ' + pack.count + '장', pillText: String(total),
          btnHtml: coinPurchaseIcon(pack.coin) + '<b>' + costLabel + '</b>', btnDisabled: false,
          confirmMessage: english ? 'Purchase ' + quantity + ' tickets for ' + costLabel + ' coins?' :
            costLabel + ' 코인으로 티켓 ' + pack.count + '장' + (pack.bonus ? ' + 보너스 ' + pack.bonus + '장' : '') + '을 구매하시겠습니까?',
          onClick: function () { buyTickets(pack.cost, total); }
        }));
      });
    }
    var RENDERERS = { currency: renderCurrencyCards, coin: renderCoinCards, ticket: renderTicketCards,
      weapon: renderWeaponCards, skill: renderSkillCards, costume: renderCostumeCards };

    function clearPaneCache() {
      paneEpoch++;
      if (MG.ShopModels) MG.ShopModels.clear();
      paneCache.forEach(function (pane) { pane.element.remove(); }); paneCache.clear();
      if (cardsEl.isConnected) cardsEl.remove();
    }
    function prepareShopPane(id) {
      var signature = I18N().lang + '|' + !!(opts.gameInProgress && opts.gameInProgress());
      if (id !== 'weapon') signature += '|' + [MG.Economy.getCoins(), MG.Economy.getHearts(), MG.Economy.getTickets()].join('|');
      if (paneCache.has(id)) {
        var cached = paneCache.get(id);
        if (cached.signature === signature) return cached;
        cached.element.remove(); paneCache.delete(id);
      }
      var element = paneTemplate.cloneNode(false);
      element.removeAttribute('data-shop-cards'); element.classList.add('shop-pane-staged');
      element.setAttribute('aria-hidden', 'true'); element.inert = true;
      productsViewport.appendChild(element);
      var pane = {element:element, signature:signature, ready:null, error:null}; paneCache.set(id, pane);
      var previousCards = cardsEl, previousTab = activeTab;
      try { cardsEl = element; activeTab = id; RENDERERS[id](); }
      finally { cardsEl = previousCards; activeTab = previousTab; }
      if (id === 'weapon') element.querySelectorAll('.shop-card--weapon-product').forEach(function (card) {
        var host = card.querySelector('.shop-card-img-box,.shop-card-badge--default-weapon');
        if (!host) return;
        host.classList.add('shop-weapon-shadow-host');
        if (host.querySelector('[data-shop-motion="alipunch"]')) host.classList.add('shop-weapon-shadow-host--king');
        var shadow = document.createElement('span'); shadow.className = 'shop-weapon-shadow'; shadow.setAttribute('aria-hidden','true'); host.appendChild(shadow);
      });
      var models = id === 'weapon' && MG.ShopModels ? MG.ShopModels.attach(element, WEAPONS, function (host, frame) {
        if (host.closest('[data-shop-cards]') === cardsEl) alignWeaponDisplay(host, frame);
      }, true) : Promise.resolve();
      var ready = Promise.all([root.MoleAssetLoader ? root.MoleAssetLoader.prepareContent(element) : Promise.resolve(), models]);
      pane.ready = new Promise(function (resolve, reject) {
        var timeout = setTimeout(function () { reject(new Error('Product preparation timed out')); }, 10000);
        ready.then(function (value) { clearTimeout(timeout); resolve(value); }, function (error) { clearTimeout(timeout); reject(error); });
      }).then(function () {
        if (!element.isConnected) throw new Error('Pane cancelled');
        element.dataset.paneReady = 'true';
      }).catch(function (error) { pane.error = error; throw error; });
      pane.ready.catch(function () {});
      return pane;
    }
    function warmShopPanes() {
      if (paneWarmEpoch === paneEpoch) return;
      paneWarmEpoch = paneEpoch;
      var epoch = paneEpoch, ids = ['weapon'].concat(TABS.map(function (tab) { return tab.id; }).filter(function (id) { return id !== 'weapon'; }));
      function step() {
        if (epoch !== paneEpoch || el.hidden || !ids.length) return;
        prepareShopPane(ids.shift());
        (root.requestIdleCallback || function (fn) { setTimeout(fn, 30); })(step, {timeout:150});
      }
      (root.requestIdleCallback || function (fn) { setTimeout(fn, 0); })(step, {timeout:100});
    }

    // 배너 우측 메일 아이콘은 다이얼패드 "#"(시크릿 폐기) 자리로 이동함(사용자 지정) — 배너에는
    // 그 자리에 화살표(‹›)를 대신 넣는다(아이템 화면과 동일 패턴).
    function centerShopSignText() {
      var label = bannerEl.querySelector('.shop-sign-label');
      if (!label || el.hidden) return;
      // Center the visible glyphs, including Jua's unequal ascent/descent space.
      var bounds = label.querySelector('text').getBBox();
      if (!bounds.width || !bounds.height) return;
      label.setAttribute('viewBox', [bounds.x, bounds.y, bounds.width, bounds.height].join(' '));
      label.style.width = bounds.width + 'px';
      label.style.height = bounds.height + 'px';
    }

    function renderBanner() {
      var english = I18N().lang === 'en';
      bannerEl.innerHTML = '<img alt="" class="shop-banner-awning" src="' + SHOP_ART + '01-awning.webp">' +
        '<span class="shop-banner-nameplate"><svg class="shop-sign-defs" width="0" height="0" aria-hidden="true"><defs>' +
        '<filter id="shop-sign-color" color-interpolation-filters="sRGB" x="-5%" y="-5%" width="110%" height="110%">' +
        '<feColorMatrix in="SourceGraphic" type="hueRotate" values="145" result="red"></feColorMatrix>' +
        '<feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 -4 0 4 0 -0.1" result="blue"></feColorMatrix>' +
        '<feComposite in="red" in2="blue" operator="in" result="rim"></feComposite>' +
        '<feComposite in="SourceGraphic" in2="blue" operator="out" result="body"></feComposite>' +
        '<feMerge><feMergeNode in="body"></feMergeNode><feMergeNode in="rim"></feMergeNode></feMerge></filter></defs></svg>' +
        '<img class="shop-weapon-sign" src="assets/inventory/ui-v1379/nameplate.webp" alt="">' +
        '<b class="shop-banner-txt"><svg class="shop-sign-label" role="img"><text aria-hidden="true"></text></svg></b></span>';
      var label = bannerEl.querySelector('.shop-sign-label'), title = english ? 'SHOP' : '상점';
      label.setAttribute('aria-label', title);
      label.querySelector('text').textContent = title;
      if (document.fonts) document.fonts.ready.then(function () { centerShopSignText(); });
    }

    // 하트/코인/티켓 캡슐 = 상점 안이 아니라 다이얼패드(1/2/3 키) 위로 애니메이션 착지(사용자
    // 지정: "두더지팡으로 이동... 진입될때 아래 버튼보드에서 티켓위치로 롤인, 코인위치로 롤인,
    // 하트위치로는 슬라이드다운"). 순서: 티켓→코인→롤인, 하트→슬라이드다운, 순차 스태거.
    // 착지 전엔 전부 파란 "재화" 박스로 통일, 착지 후 하트=빨강/코인=노랑/티켓=하늘색으로 전환
    // (사용자 지정: "버튼보드에 오는 박스는 재화박스 파란색으로 통일... 안착이 된 후 색 변경").
    // V1369 C: 재화 줄이 코인·하트·티켓 순서로 바뀜(lane-controls FACES) — 칸 번호도 같이
    var DIALPAD_REGION = { ticket: '2', coin: '0', heart: '1' };
    // animateHudEntrance() 는 캡슐마다 350ms 씩 지연시켜(setTimeout) 순차 착지시키는데, 상점을
    // 빠르게 여러 번 열면(사용자 보고: "상품 버튼을 빠르게 누르면... 티켓 화면으로 간다",
    // 간헐적) 이전 호출의 setTimeout 들이 취소 안 된 채 남아있다가 뒤늦게 실행되어 캡슐이
    // 중복 생성되고, 그중 하나가 클릭되며 currencyFilter 를 몰래 바꿔버림 — 대기 중인
    // 타이머를 추적해뒀다가 재호출 시(removeHudFlys) 확실히 취소한다.
    // 상점에서 구매/획득 직후 다이얼패드에 착지해있는 하트/코인/티켓 캡슐 숫자를 바로 갱신
    // (사용자 지정: "상점에서 구매시, 바로 버튼보드에 있는 하트, 코인, 티켓 수량 바로
    // 적용되도록") — 캡슐은 생성 시점 숫자로 고정돼있어 그 이후 변동은 반영이 안 됐었음.
    function refreshHudFlyNumbers() {
      refreshShopBalances();
      ['heart', 'coin', 'ticket'].forEach(function (kind) {
        var n = document.querySelector('#lane-button-bar [data-region="' + DIALPAD_REGION[kind] + '"] .lane-hud-n'); // v904: 알약 숫자 직접 갱신
        if (!n) return;
        n.textContent = MG.Economy.formatK(kind === 'heart' ? MG.Economy.getHearts()
          : kind === 'coin' ? MG.Economy.getCoins() : MG.Economy.getTickets());
      });
    }
    var pendingTimers = [];
    function removeHudFlys() {
      pendingTimers.forEach(clearTimeout);
      pendingTimers = [];
      Array.prototype.forEach.call(document.querySelectorAll('.h2-pill.is-shop'), function (n) { n.classList.remove('is-shop'); });
    }
    // 무기 등 다른 탭 누르면 왼쪽으로 빠르게 롤아웃 후 제거(사용자 지정: "왼쪽으로 빠르게
    // 롤인으로 사라져야해").
    // 들어올 때(우측에서 순차 롤인)와 마찬가지로 나갈 때도 순차적으로(사용자 지정: "순차적으로
    // 사라지게"), 다만 진입(350ms 간격)보다 훨씬 빠르게(60ms 간격, 사용자 지정: "속도는 빠르게").
    // v904(사용자 선택 A안): 홈 버튼보드 개편으로 하트/코인/티켓이 알약(그림 아이콘+수량)이 됨 — 따로 동그라미 캡슐을
    // 띄우지 않고 알약 안의 아이콘이 기존 연출 그대로 들어옴(티켓·코인 = 옆에서 굴러옴, 하트 = 위에서 떨어짐),
    // 착지 후 상점에 있는 동안 알약에 금빛 테두리. 알약을 누르면 그 재화 상품만 보기(예전 캡슐 클릭 기능).
    function animateHudEntrance() {
      removeHudFlys();
      ['ticket', 'coin', 'heart'].forEach(function (kind, i) {
        pendingTimers.push(setTimeout(function () {
          var btn = document.querySelector('#lane-button-bar [data-region="' + DIALPAD_REGION[kind] + '"]');
          var pill = btn && btn.querySelector('.h2-pill'), ic = pill && pill.querySelector('.h2-pill-ic');
          if (!ic) return;
          var from = kind === 'heart' ? 'translateY(-50%) translateY(-140px)' : 'translateY(-50%) translateX(150px) rotate(300deg)';
          if (ic.animate) ic.animate([{ transform: from, opacity: 0 }, { transform: 'translateY(-50%)', opacity: 1 }],
            { duration: 500, easing: 'cubic-bezier(.25,.85,.3,1.1)' });
          pill.classList.add('is-shop');
          if (!btn._shopPick) {
            btn._shopPick = true;
            btn.addEventListener('click', function () {
              if (!pill.classList.contains('is-shop')) return;
              activeTab = kind === 'heart' ? 'currency' : kind;
              currencyFilter = kind === 'heart' ? 'heart' : null;
              render();
            });
          }
        }, i * 350));
      });
    }

    function renderTabs() {
      var previousScroll = tabsEl.scrollLeft;
      tabsEl.innerHTML = '';
      TABS.forEach(function (t) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'shop-tab' + (t.id === activeTab ? ' shop-tab--on' : '');
        b.dataset.shopTab = t.id;
        b.innerHTML = '<span class="shop-tab-ico">' + t.icon + '</span><span class="shop-tab-lbl"></span>';
        if (t.id === 'currency') b.querySelector('.shop-tab-ico').insertAdjacentHTML('beforeend', '<i class="shop-tab-heart-glint" aria-hidden="true"></i>');
        b.querySelector('.shop-tab-lbl').textContent = T(t.i18n);
        (function (lb) { requestAnimationFrame(function () { lb.style.transform = ''; var room = b.clientWidth * 0.86, w = lb.scrollWidth; // v890: 긴 영어 탭 글자 가로로만 좁힘
          if (w > room) { lb.style.display = 'inline-block'; lb.style.transform = 'scaleX(' + (room / w).toFixed(3) + ')'; } }); })(b.querySelector('.shop-tab-lbl'));
        b.addEventListener('click', function () {
          // 하트/코인/티켓 캡슐은 탭 전환과 무관하게 상점에 있는 동안 항상 유지(사용자 지정:
          // "재화 버튼시에만 나타나라고 했는데 실수야 — 상점에 있을때는 항시 존재, 다른
          // 버튼일때 왼쪽으로 사라지게") — 탭을 바꿔도 롤아웃/재진입 안 함. 상점을 완전히
          // 벗어날 때만(el.hidden 감시, 파일 하단) 롤아웃.
          selectProductTab(t.id);
        });
        tabsEl.appendChild(b);
      });
      tabsEl.scrollLeft = previousScroll;
      requestAnimationFrame(centerShopTabArt);
      requestAnimationFrame(fitSkillCaptions);
    }

    function render(reuse) {
      refreshShopBalances();
      if (!reuse) { productNavGeneration++; clearProductSlide(); clearPaneCache(); }
      renderTabs();
      var pane = prepareShopPane(activeTab); cardsEl = pane.element;
      weaponArrivalPending = activeTab === 'weapon' || activeTab === 'skill' || activeTab === 'costume';
      cardsEl.classList.remove('shop-pane-arrival');
      paneCache.forEach(function (record) {
        var selected = record === pane;
        record.element.classList.toggle('shop-pane-staged', !selected);
        record.element.inert = !selected; record.element.setAttribute('aria-hidden', selected ? 'false' : 'true');
        if (selected) record.element.setAttribute('data-shop-cards', ''); else record.element.removeAttribute('data-shop-cards');
      });
      el._moleReady = pane.ready;
      el._moleRetry = function () { render(); };
      el._moleOnReveal = replayProductArrival;
      if (MG.ShopModels && MG.ShopModels.activate) MG.ShopModels.activate(cardsEl);
      updateDots();
      // 재화탭 카드박스 색 = 하트/코인/티켓 캡슐 필터에 맞춰 빨강/노랑/파랑(사용자 지정:
      // "하트선택시 빨강, 코인선택시 노랑, 티켓선택시 파랑") — 필터 없음(전체)은 하트 기본.
      // 무기/스킬/코스튬탭은 기존 파란색 유지.
      cardsBoxEl.classList.remove('shop-cards-box--heart', 'shop-cards-box--coin', 'shop-cards-box--ticket');
      if (activeTab === 'currency') cardsBoxEl.classList.add('shop-cards-box--' + (currencyFilter || 'heart'));
      cardsBoxEl.dataset.pane = activeTab === 'currency' ? (currencyFilter || 'heart') : activeTab; // V1559 C 사용자: 탭별 판 색(상품과 반대색)
      requestAnimationFrame(alignCoinPrices);
      requestAnimationFrame(centerShopTabArt);
      if (activeTab === 'weapon' && MG.ShopModels) {
        weaponModelsReady = pane.ready;
        pane.ready.then(scheduleShopLayout, scheduleShopLayout);
      } else { weaponModelsReady = Promise.resolve(); pane.ready.then(scheduleShopLayout, scheduleShopLayout); }
      scheduleShopLayout();
      warmShopPanes();
    }

    function shopTextInk(element) {
      var rect = element.getBoundingClientRect(), style = getComputedStyle(element);
      var context = document.createElement('canvas').getContext('2d'); context.font = style.font || (style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily);
      var metrics = context.measureText(element.textContent), size = parseFloat(style.fontSize) || 14;
      var ascent = metrics.fontBoundingBoxAscent == null ? size * .8 : metrics.fontBoundingBoxAscent;
      var descent = metrics.fontBoundingBoxDescent == null ? size * .2 : metrics.fontBoundingBoxDescent;
      var baseline = rect.top + (rect.height - ascent - descent) / 2 + ascent;
      return { top: baseline - (metrics.actualBoundingBoxAscent == null ? ascent : metrics.actualBoundingBoxAscent),
        bottom: baseline + (metrics.actualBoundingBoxDescent == null ? descent : metrics.actualBoundingBoxDescent) };
    }

    function alignWeaponDisplay(host, bounds, force) {
      var caption = host.querySelector('.shop-weapon-caption');
      if (!caption || !bounds) return;
      if (shopLayoutBlocked()) { host._shopPendingBounds = bounds; return; }
      var gold = host.dataset.model === 'goldhammer';
      var king = host.classList.contains('shop-weapon-shadow-host--king');
      if (gold && host.classList.contains('shop-model-ready') && !force) {
        bounds = { top: .5 + (bounds.top - .5) * .95, bottom: .5 + (bounds.bottom - .5) * .95,
          left: .5 + ((bounds.left == null ? 0 : bounds.left) - .5) * .95,
          right: .5 + ((bounds.right == null ? 1 : bounds.right) - .5) * .95 };
      }
      var sizeKey = (host.classList.contains('shop-model-ready') ? 'model:' : 'image:') + host.offsetWidth + ':' + host.offsetHeight;
      var old = king ? null : host._shopWeaponBounds;
      var envelope = old && old.key === sizeKey ? old : { key: sizeKey, top: bounds.top, bottom: bounds.bottom,
        left: bounds.left == null ? 0 : bounds.left, right: bounds.right == null ? 1 : bounds.right };
      var changed = !old || old.key !== sizeKey || bounds.top < envelope.top || bounds.bottom > envelope.bottom;
      envelope.top = Math.min(envelope.top, bounds.top); envelope.bottom = Math.max(envelope.bottom, bounds.bottom);
      if (bounds.left != null) envelope.left = Math.min(envelope.left, bounds.left);
      if (bounds.right != null) envelope.right = Math.max(envelope.right, bounds.right);
      host._shopWeaponBounds = envelope;
      if (!changed && !force) return;
      var rect = host.getBoundingClientRect();
      var title = host.closest('.shop-card').querySelector('.shop-card-name');
      var titleBottom = king ? shopTextInk(title).bottom : title.getBoundingClientRect().bottom;
      var captionTop = king ? shopTextInk(caption.querySelector('span')).top : caption.getBoundingClientRect().top;
      var shadow = host.querySelector('.shop-weapon-shadow');
      var shadowBottom = rect.top;
      if (shadow) shadowBottom = rect.bottom - (parseFloat(getComputedStyle(shadow).bottom) || 0) + 2;
      var artTop = rect.top + envelope.top * rect.height;
      var artBottom = rect.top + envelope.bottom * rect.height;
      var needed = Math.max(king ? 8 : 4, artBottom - captionTop + 2);
      var allowed = Math.max(0, artTop - titleBottom - 2);
      var lift = Math.min(needed, allowed);
      var kingUnit = king && host.querySelector('[data-shop-motion="alipunch"]');
      if (kingUnit && kingUnit._shopGoldAligned) {
        // 크기와 중심을 이미 묠니르 상·하단에 맞췄으므로 별도로 아래로 이동하지 않는다.
        lift = 0;
      } else if (king) {
        var goldHost = cardsEl.querySelector('.shop-card-img-box[data-model="goldhammer"]');
        var goldBounds = goldHost && goldHost._shopWeaponBounds;
        var goldRect = goldHost && goldHost.getBoundingClientRect();
        var groundBottom = goldBounds ? goldRect.top + goldBounds.bottom * goldRect.height + (parseFloat(goldHost.style.getPropertyValue('--shop-weapon-lift')) || 0) : captionTop - 4;
        // 두 글러브의 하단을 옆 묠니르와 맞추고 제목·설명 여백을 지킨다.
        var shift = Math.min(groundBottom - artBottom, captionTop - artBottom - 2);
        shift = Math.max(shift, titleBottom + 2 - artTop);
        lift = -shift;
      }
      host.style.setProperty('--shop-weapon-lift', -lift + 'px');
      if (king) host.style.setProperty('--shop-king-offset-y', -lift + 'px');
      host.style.setProperty('--shop-shadow-lift', -Math.max(lift, shadowBottom - captionTop + 2, 0) + 'px');
      if (gold && shadow) {
        var shadowHeight = shadow.getBoundingClientRect().height;
        if (!envelope.shadowAnchor) {
          var centerX = ((bounds.left == null ? 0 : bounds.left) + (bounds.right == null ? 1 : bounds.right)) / 2;
          var centerY = Math.min(artBottom - rect.top - lift + 2, captionTop - rect.top - shadowHeight / 2 - 2);
          envelope.shadowAnchor = { x: centerX * 100, y: centerY - shadowHeight / 2 };
        }
        shadow.style.left = envelope.shadowAnchor.x + '%';
        shadow.style.top = envelope.shadowAnchor.y + 'px';
        shadow.style.bottom = 'auto';
        host.style.setProperty('--shop-shadow-lift', '0px');
        cardsEl.style.setProperty('--shop-shadow-ground-center', (envelope.shadowAnchor.y + shadowHeight / 2) / rect.height * 100 + '%');
        if (changed) scheduleShopLayout();
      } else if (king && shadow) {
        // King Punch shares Mjolnir's fixed ground line; glove lifting is independent.
        shadow.style.left = '50%';
        shadow.style.top = 'calc(var(--shop-shadow-ground-center,89%) - 5%)';
        shadow.style.bottom = 'auto';
        host.style.setProperty('--shop-shadow-lift', '0px');
      }
    }

    function alignWeaponDisplays() {
      cardsEl.querySelectorAll('.shop-card-img-box:has(.shop-weapon-caption)').forEach(function (host) {
        if (host.classList.contains('shop-model-ready')) {
          if (host._shopPendingBounds) { var pending = host._shopPendingBounds; host._shopPendingBounds = null; alignWeaponDisplay(host, pending); }
          else if (host._shopWeaponBounds) alignWeaponDisplay(host, host._shopWeaponBounds, true);
          return;
        }
        var kingUnit = host.querySelector('[data-shop-motion="alipunch"]');
        if (kingUnit) {
          var motionBounds = measureKingMotion(kingUnit);
          if (!motionBounds || !host.offsetHeight || !host.offsetWidth) return;
          var scale = parseFloat(kingUnit.style.getPropertyValue('--shop-weapon-scale')) || 1;
          var halfHeight = motionBounds.h * scale / (2 * host.offsetHeight);
          var scaleX = parseFloat(kingUnit.style.getPropertyValue('--shop-weapon-scale-x')) || scale;
          var halfWidth = motionBounds.w * scaleX / (2 * host.offsetWidth);
          alignWeaponDisplay(host, { top: .5 - halfHeight, bottom: .5 + halfHeight, left: .5 - halfWidth, right: .5 + halfWidth }, true);
          return;
        }
        var images = host.querySelectorAll('.shop-weapon-motion[data-shop-motion="alipunch"] .inv-thumb>img');
        var rect = host.getBoundingClientRect(), top = Infinity, bottom = -Infinity, left = Infinity, right = -Infinity;
        var lift = -(parseFloat(host.style.getPropertyValue('--shop-weapon-lift')) || 0);
        images.forEach(function (image) {
          if (!image.complete || !image.naturalWidth) {
            if (!image._shopCaptionLoad) { image._shopCaptionLoad = true; image.addEventListener('load', alignWeaponDisplays, { once: true }); }
            return;
          }
          var r = image.getBoundingClientRect(); top = Math.min(top, r.top + lift); bottom = Math.max(bottom, r.bottom + lift);
          left = Math.min(left, r.left); right = Math.max(right, r.right);
        });
        if (isFinite(top) && rect.height) alignWeaponDisplay(host, { top: (top - rect.top) / rect.height, bottom: (bottom - rect.top) / rect.height,
          left: (left - rect.left) / rect.width, right: (right - rect.left) / rect.width }, true);
      });
    }

    var productNavGeneration = 0, productPreview = null, productStatus = null, productSlideAnimations = [], drag = null, suppressProductClickUntil = 0;
    function clearProductSlide() {
      productSlideAnimations.forEach(function (a) { a.cancel(); }); productSlideAnimations = [];
      if (productPreview) productPreview.remove(); productPreview = null;
      if (productStatus) productStatus.remove(); productStatus = null;
      cardsEl.style.transform = ''; cardsEl.style.visibility = ''; productsViewport.classList.remove('is-dragging');
    }
    function selectProductTab(id, swipeDirection) {
      if (id === activeTab && !currencyFilter && !productPreview) { cardsEl.style.transform = ''; return; }
      var oldIndex = TABS.findIndex(function (tab) { return tab.id === activeTab; });
      var newIndex = TABS.findIndex(function (tab) { return tab.id === id; });
      if (newIndex < 0) return;
      var previewSource = productPreview || cardsEl;
      var previousCardScroll = cardsEl.scrollLeft;
      var preview = previewSource.cloneNode(true); preview.removeAttribute('data-shop-cards'); preview.classList.add('shop-product-preview');
      if (MG.ShopModels) MG.ShopModels.snapshot(preview);
      clearProductSlide(); var generation = ++productNavGeneration;
      preview.setAttribute('aria-hidden', 'true'); preview.inert = true;
      productsViewport.appendChild(preview); productPreview = preview;
      preview.scrollLeft = previousCardScroll;
      cardsEl.style.visibility = 'hidden';
      activeTab = id; currencyFilter = null; render(true); cardsEl.scrollLeft = 0; cardsEl.style.visibility = 'hidden';
      var pane = paneCache.get(id);
      if (pane.element.dataset.paneReady !== 'true') {
        productStatus = document.createElement('div'); productStatus.className = 'shop-product-status';
        productStatus.setAttribute('role', 'status'); productStatus.textContent = I18N().lang === 'en' ? 'Preparing products…' : '상품 준비 중…';
        productsViewport.appendChild(productStatus);
      }
      // The toggle strip snaps by groups of three; target the matching group explicitly.
      var group = tabsEl.children[Math.floor(newIndex / 3) * 3];
      requestAnimationFrame(function () {
        if (group && generation === productNavGeneration) tabsEl.scrollTo({ left: group.offsetLeft, behavior: 'instant' });
      });
      // Keep the complete old panel visible while the next panel's artwork decodes.
      pane.ready.then(function () {
        if (generation !== productNavGeneration || el.hidden) return;
        if (productStatus) productStatus.remove(); productStatus = null;
        centerShopTabArt(); alignCoinPrices();
        if (root.matchMedia('(prefers-reduced-motion:reduce)').matches) { clearProductSlide(); return; }
        var direction = swipeDirection || (newIndex > oldIndex ? 1 : -1), width = productsViewport.clientWidth;
        var incoming = cardsEl.animate([{ transform: 'translateX(' + (direction * width) + 'px)' }, { transform: 'translateX(0)' }], { duration: 230, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'both' });
        cardsEl.style.visibility = '';
        replayProductArrival();
        var outgoing = preview.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(' + (-direction * width) + 'px)' }], { duration: 230, easing: 'cubic-bezier(.2,.7,.3,1)' });
        productSlideAnimations = [incoming, outgoing];
        incoming.finished.then(function () { if (generation === productNavGeneration) clearProductSlide(); }, function () {});
      }).catch(function () {
        if (generation !== productNavGeneration || el.hidden) return;
        if (!productStatus) { productStatus = document.createElement('div'); productStatus.className = 'shop-product-status'; productsViewport.appendChild(productStatus); }
        productStatus.textContent = I18N().lang === 'en' ? 'Unable to prepare products. ' : '상품을 준비하지 못했습니다. ';
        var retry = document.createElement('button'); retry.type = 'button'; retry.textContent = I18N().lang === 'en' ? 'Retry' : '다시 시도';
        retry.addEventListener('click', function () { var failed = paneCache.get(id); if (failed) failed.element.remove(); paneCache.delete(id); selectProductTab(id, swipeDirection); });
        productStatus.appendChild(retry);
      });
    }
    productsViewport.addEventListener('pointerdown', function (event) {
      if (event.isPrimary === false || event.button !== 0 || el.querySelector('.shop-coin-choice-dialog')) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, horizontal: false };
    });
    productsViewport.addEventListener('pointermove', function (event) {
      if (!drag || drag.id !== event.pointerId) return;
      var dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      if (!drag.horizontal && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        drag.horizontal = true; productNavGeneration++; clearProductSlide(); productsViewport.setPointerCapture(event.pointerId); productsViewport.classList.add('is-dragging');
      }
      if (!drag.horizontal) return;
      event.preventDefault(); drag.dx = dx;
      cardsEl.style.transform = 'translateX(' + Math.max(-productsViewport.clientWidth * .3, Math.min(productsViewport.clientWidth * .3, dx)) + 'px)';
    });
    function endProductDrag(event) {
      if (!drag || drag.id !== event.pointerId) return;
      var current = drag; drag = null; cardsEl.style.transform = ''; productsViewport.classList.remove('is-dragging');
      if (!current.horizontal) return;
      suppressProductClickUntil = Date.now() + 400;
      if (event.type === 'pointercancel' || Math.abs(current.dx) < Math.min(55, productsViewport.clientWidth * .15)) return;
      var direction = current.dx < 0 ? 1 : -1;
      var index = TABS.findIndex(function (tab) { return tab.id === activeTab; }) + direction;
      if (index >= 0 && index < TABS.length) selectProductTab(TABS[index].id, direction);
    }
    productsViewport.addEventListener('pointerup', endProductDrag);
    productsViewport.addEventListener('pointercancel', endProductDrag);
    productsViewport.addEventListener('click', function (event) {
      if (Date.now() < suppressProductClickUntil) { event.preventDefault(); event.stopImmediatePropagation(); }
    }, true);
    new MutationObserver(function () { if (el.hidden) { productNavGeneration++; drag = null; clearProductSlide(); clearPaneCache(); } }).observe(el, { attributes: true, attributeFilter: ['hidden'] });

    // Center the visible coin artwork and number ink, keeping their current sizes.
    function alignCoinPrices() {
      if (shopLayoutBlocked()) return;
      var ctx = document.createElement('canvas').getContext('2d');
      cardsEl.querySelectorAll('.shop-card-btn').forEach(function (btn) {
        if (btn.classList.contains('shop-buy-frame')) { fitBuyContent(btn, ctx); return; }
        var icon = btn.querySelector('.shop-coins-stack'), number = btn.querySelector('b');
        if (!icon || !number) return;
        var group = btn.querySelector('.shop-price-group');
        if (!group) {
          var size = icon.getBoundingClientRect();
          group = document.createElement('span');
          group.className = 'shop-price-group';
          group.style.setProperty('--price-icon-width', size.width + 'px');
          group.style.setProperty('--price-icon-height', size.height + 'px');
          btn.appendChild(group); group.appendChild(icon); group.appendChild(number);
        }
        var nr = number.getBoundingClientRect();
        icon.style.transform = 'none';
        centerVisibleImage(icon);
        ctx.font = getComputedStyle(number).font;
        var m = ctx.measureText(number.textContent);
        var ascent = m.fontBoundingBoxAscent, descent = m.fontBoundingBoxDescent;
        var baseline = (nr.height - ascent - descent) / 2 + ascent;
        var inkWidth = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
        var inkCenterX = (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2;
        var inkCenterY = baseline + (m.actualBoundingBoxDescent - m.actualBoundingBoxAscent) / 2;
        number.style.transform = 'translate(' + (nr.width / 2 - inkCenterX) + 'px,' + (nr.height / 2 - inkCenterY) + 'px)';
      });
      cardsEl.querySelectorAll('.shop-card-pill>span').forEach(function (label) {
        var rect = label.getBoundingClientRect();
        ctx.font = getComputedStyle(label).font;
        var metric = ctx.measureText(label.textContent);
        var baseline = (rect.height - metric.fontBoundingBoxAscent - metric.fontBoundingBoxDescent) / 2 + metric.fontBoundingBoxAscent;
        var dx = rect.width / 2 - (metric.actualBoundingBoxRight - metric.actualBoundingBoxLeft) / 2;
        var dy = rect.height / 2 - baseline - (metric.actualBoundingBoxDescent - metric.actualBoundingBoxAscent) / 2;
        label.style.transform = 'translate(' + dx + 'px,' + dy + 'px) rotate(-8deg)';
      });
      var shell = el.querySelector('.shop-tab-shell');
      var header = el.querySelector('.shop-cards-head');
      if (shell && header && cardsEl.children.length) {
        var shellRect = shell.getBoundingClientRect();
        if (!shellRect.width || !shellRect.height || !productsViewport.offsetHeight) return;
        // Map the original inner contour through the SAME 70px/10px nine-slice
        // geometry as the unchanged card frame. A 2px source underlap hides AA seams.
        function sliceCoord(value, sourceSize, targetSize) {
          if (value <= 70) return value * 10 / 70;
          if (value >= sourceSize - 70) return targetSize - (sourceSize - value) * 10 / 70;
          return 10 + (value - 70) * (targetSize - 20) / (sourceSize - 140);
        }
        function insetContour(radius, width, height) {
          var points = [];
          [[525,75,-90],[525,789,0],[75,789,90],[75,75,180]].forEach(function (corner) {
            for (var step = 0; step <= 16; step++) {
              var angle = (corner[2] + step * 90 / 16) * Math.PI / 180;
              var x = corner[0] + radius * Math.cos(angle), y = corner[1] + radius * Math.sin(angle);
              points.push([sliceCoord(x, 600, width), sliceCoord(y, 864, height)]);
            }
          });
          return points;
        }
        function applyFrameContour(target, width, height, fillProperty, frameProperty) {
          var contour = insetContour(42, width, height);
          target.style.setProperty(fillProperty, 'polygon(' + contour.map(function (p) { return p[0].toFixed(3) + 'px ' + p[1].toFixed(3) + 'px'; }).join(',') + ')');
          var inner = insetContour(40, width, height);
          var ring = 'M0 0H' + width + 'V' + height + 'H0Z M' + inner.map(function (p) { return p[0].toFixed(3) + ' ' + p[1].toFixed(3); }).join(' L') + 'Z';
          target.style.setProperty(frameProperty, 'path(evenodd, "' + ring + '")');
        }
        applyFrameContour(shell, shellRect.width, shellRect.height, '--shop-sky-contour', '--shop-frame-ring');
        var productBox = cardsBoxEl.getBoundingClientRect();
        // Extend only the painted enclosure; the card grid keeps its existing layout.
        var frameBottom = shellRect.top - 0.2 * 96 / 2.54;
        cardsBoxEl.style.setProperty('--shop-product-frame-bottom', (productBox.bottom - frameBottom) + 'px');
        var firstTab = tabsEl.firstElementChild;
        if (firstTab) {
          var tabTop = firstTab.getBoundingClientRect().top + parseFloat(getComputedStyle(firstTab, '::before').top);
          var dotsHeight = header.getBoundingClientRect().height;
          var innerFrameTop = shellRect.top + sliceCoord(35, 864, shellRect.height);
          header.style.setProperty('--shop-dots-top', ((innerFrameTop + tabTop - dotsHeight) / 2 - shellRect.top) + 'px');
        }
        var awning = bannerEl.querySelector('.shop-banner-awning');
        if (awning) {
          var awningRect = awning.getBoundingClientRect();
          // The solid scalloped hem ends at row 547 of the 724px source;
          // the remaining transparent canvas is not part of the visible roof.
          var roofBottom = awningRect.top + awningRect.height * 547 / 724;
          var productsHeight = productsViewport.offsetHeight;
          var innerBottom = frameBottom - 5; // unchanged nine-slice inner edge
          var width = el.clientWidth;
          var balanceHeight = Math.max(24, Math.min(34, width * .082));
          var space = innerBottom - roofBottom - productsHeight;
          balanceHeight = Math.min(balanceHeight, Math.max(0, space - 6));
          var gap = (space - balanceHeight) / 3;
          var normalTop = parseFloat(getComputedStyle(cardsBoxEl).paddingTop) || 0;
          productsViewport.style.top = (roofBottom + gap - productBox.top - normalTop) + 'px';
          // The fixed product viewport, not individual cards or their transforms,
          // anchors this row identically on heart, coin, ticket and other panes.
          balancesEl.style.left = (productsViewport.offsetLeft + cardsEl.offsetLeft) + 'px';
          balancesEl.style.width = cardsEl.offsetWidth + 'px';
          balancesEl.style.top = (roofBottom + productsHeight + gap * 2 - productBox.top) + 'px';
          balancesEl.style.height = balanceHeight + 'px';
        }
        var productFrame = getComputedStyle(cardsBoxEl, '::before');
        var frameWidth = productBox.width - parseFloat(productFrame.left) - parseFloat(productFrame.right);
        var frameHeight = productBox.height - parseFloat(productFrame.top) - parseFloat(productFrame.bottom);
        applyFrameContour(cardsBoxEl, frameWidth, frameHeight, '--shop-product-fill', '--shop-product-frame-ring');
      }
      alignWeaponDisplays();
    }

    function fitBuyContent(btn, ctx) {
      var card = btn.parentElement;
      if (card.classList.contains('shop-card')) {
        var cr = card.getBoundingClientRect(), cs = getComputedStyle(card);
        if (!cr.width || !cr.height) return;
        var x = Math.max(8, cr.width * .07), y = Math.max(8, cr.height * .06);
        btn.style.setProperty('--buy-left', Math.max(0, x - parseFloat(cs.borderLeftWidth)) + 'px');
        btn.style.setProperty('--buy-bottom', Math.max(0, y - parseFloat(cs.borderBottomWidth)) + 'px');
        btn.style.setProperty('--buy-width', (cr.width - x * 2) + 'px');
        btn.style.setProperty('--buy-height', Math.max(24, Math.min(44, cr.height * .17)) + 'px');
      }
      var content = btn.querySelector(':scope > .shop-buy-content');
      if (!content) {
        content = document.createElement('span'); content.className = 'shop-buy-content';
        var old = btn.querySelector(':scope > .shop-price-group');
        if (old) { while (old.firstChild) btn.appendChild(old.firstChild); old.remove(); }
        while (btn.firstChild) content.appendChild(btn.firstChild);
        btn.appendChild(content);
      }
      var height = Math.max(1, btn.clientHeight - 10), width = Math.max(1, btn.clientWidth - Math.max(10, btn.clientHeight * .3) * 2);
      var base = getComputedStyle(btn), font = Math.min(parseFloat(base.fontSize), height * .78);
      var images = Array.from(content.querySelectorAll('img,svg')), imageWidth = 0;
      images.forEach(function (image) {
        var aspect = image.naturalWidth && image.naturalHeight ? image.naturalWidth / image.naturalHeight : image.viewBox && image.viewBox.baseVal.height ? image.viewBox.baseVal.width / image.viewBox.baseVal.height : 1;
        image._buyAspect = aspect; imageWidth += height * aspect;
        if (image.tagName === 'IMG' && !image.complete && !image._buyLoad) { image._buyLoad = true; image.addEventListener('load', function () { requestAnimationFrame(alignCoinPrices); }, { once: true }); }
      });
      ctx.font = base.fontWeight + ' ' + font + 'px ' + base.fontFamily;
      var textWidth = ctx.measureText(content.textContent.trim()).width;
      var gap = content.querySelector('del') ? Math.max(12, btn.clientHeight * .35) : images.length ? 5 : 0;
      var scale = Math.min(1, width / Math.max(1, imageWidth + textWidth + gap));
      content.style.setProperty('--buy-content-height', height + 'px');
      content.style.setProperty('--buy-content-width', width + 'px');
      content.style.setProperty('--buy-content-font', (font * scale) + 'px');
      content.style.setProperty('--buy-content-gap', (gap * scale) + 'px');
      images.forEach(function (image) { image.style.setProperty('width', (height * image._buyAspect * scale) + 'px', 'important'); image.style.setProperty('height', (height * scale) + 'px', 'important'); image.style.setProperty('max-width', 'none', 'important'); image.style.setProperty('max-height', 'none', 'important'); image.style.transform = 'none'; });
    }
    root.addEventListener('resize', function () { if (!el.hidden) { requestAnimationFrame(alignCoinPrices); requestAnimationFrame(centerShopTabArt); requestAnimationFrame(fitSkillCaptions); } });

    function show() {
      productNavGeneration++; clearProductSlide();
      if (scenery) scenery.show();
      renderBanner();
      var shopPick = (MG && MG.shopPick) || null;
      // The home currency buttons open the corresponding product category.
      activeTab = shopPick === 'ticket' || shopPick === 'coin' ? shopPick : 'currency';
      currencyFilter = null; MG.shopPick = null;
      cardsEl.scrollLeft = 0;
      // V1531 C 사용자: 다시 들어올 때 아래 토글은 항상 첫 줄(하트/코인/티켓)부터. 재화 알약으로 들어온 탭(코인·티켓)도 이 줄에 있다.
      tabsEl.scrollLeft = 0;
      render();
      clearInterval(balanceTimer);
      balanceTimer = setInterval(function () { if (!el.hidden) refreshShopBalances(); }, 1000);
      animateHudEntrance();
    }
    // V1409 C 사용자: 상점 골드 묠니르에도 5초마다 파란 번개(제작소 황금알 망치와 같은 그림 6장, 0.72초). 상점이 닫히면 멈춤.
    new MutationObserver(function () {
      if (el.hidden) {
        clearInterval(balanceTimer); balanceTimer = null;
        removeHudFlys(); // Remove HUD remnants when leaving the shop.
        if (scenery) scenery.hide();
      } else if (scenery) scenery.show();
    }).observe(el, { attributes: true, attributeFilter: ['hidden'] });
    return { show: show };
  }
  var api = { create: create };
  if (root) { root.MoleGame = root.MoleGame || {}; root.MoleGame.Shop = api; }
})(typeof window !== 'undefined' ? window : null);
