(function (root) {
  'use strict';
  // 아이템 보관 — 무기 / 스킬 / 코스튬 / 사진 탭(사용자 지정, 2026-09-18 상점과 동일한
  // 카드/탭 비주얼로 개편). 무기·코스튬 탭 실제 구현, 나머지는 준비중 placeholder.
  var I18N = root.FGH.I18N;
  var T = function (k) { return I18N.t(k); };
  var MG = root.MoleGame;

  // 능력치 표 3줄 (라벨 = i18n 키, 값 = [ko, en]).
  var STAT_ROWS = ['mole.inv.stat.visibility', 'mole.inv.stat.attack', 'mole.inv.stat.defense'];
  var WEAPONS = [
    { id: 'hammer', name: '뿅망치', nameEn: 'Mallet', thumb: 'assets/inventory/ui-v1379/approved-mallet-redend-v1405.webp', rarity: 'basic', skillSlots: 0,
      desc: ['기본 무기.\n간단하지만 강력한 타격감으로\n두더지를 시원하게!', 'The basic weapon.\nSimple but punchy —\nbonk those moles!'],
      stats: [['-', '-'], ['-', '-'], ['-', '-']] },
    { id: 'cannon', name: '팡팡 캐논', nameEn: 'Pang Pang Cannon', thumb: 'assets/weapons/cannon-a1-nol-v1392.png', rarity: 'rare', skillSlots: 1,
      desc: ['2·3타 두더지를 상대로\n연타가 발동하는 포탄 무기!', 'A cannon with a chance to\nfire extra hits at two- and three-hit moles!'],
      stats: [['Hole 16 → 15', 'Holes 16 → 15'],
              ['2·3타 두더지 연타 확률 10%', '10% burst on 2·3-hit moles'],
              ['-', '-']] },
    { id: 'goldhammer', name: '골드 묠니르', nameEn: 'Gold Mjolnir', thumb: 'assets/weapons/goldpaw-v1382.webp', rarity: 'epic', skillSlots: 1,
      desc: ['전설의 힘을 담은 황금 망치!\n지면을 울리는 강력한 충격으로\n주변의 두더지를 한 번에 처치한다!', 'A golden hammer of legend!\nIts ground-shaking blow\ntakes out nearby moles at once!'],
      stats: [['Hole 16 → 15', 'Holes 16 → 15'],
              ['주변 두더지 지진 연타 15% (2·3타 두더지 소탕 포함)', '15% quake — chain-hits nearby moles (clears 2·3-hit moles too)'],
              ['-', '-']] },
    { id: 'alipunch', name: '돌주먹', nameEn: 'Stone Fist', thumb: 'assets/weapons/kingpunch-ingame-idle-v2118.webp', rarity: 'legend', skillSlots: 2,
      desc: ['고유 효과가 발동하면 5초 동안 무적이 되어\n일반 두더지와 색깔 두더지도 잡을 수 있어요.\n폭탄을 든 두더지는 피하세요.', 'The special effect grants 5 seconds of invincibility.\nYou can catch both normal and colored moles during that time.\nAvoid moles carrying bombs.'],
      stats: [['Hole 16 → 14', 'Holes 16 → 14'],
              ['타격 대상 처치 시 5초 무적 확률 20%. 2·3타 두더지도 한 번에 처치', '20% chance of 5s invincibility after defeating a target. Clears 2- and 3-hit moles in one strike.'],
              ['홀드 타임 +0.1초(무적 중 +0.3초 추가)', 'HOLD TIME +0.1s (+0.3s more while invincible)']] }
  ];

  // 하단 탭 아이콘 — 상점(shop.js)과 같은 그라디언트 입체 아이콘 재사용(사용자 지정: "동일한
  // 스타일로"). 사진 탭은 다이얼패드 "사진보관" 카메라 아이콘(lane-controls.js SVG.locker)
  // 재사용 + 같은 톤의 그라디언트만 추가.
  var WEAPON_TAB_ICON = '<span class="shop-tab-swords"><span class="shop-tab-sword-arm shop-tab-sword--left"><img class="shop-tab-sword" src="assets/ui-approved-v1509/shop-tab-sword.png" alt=""></span><span class="shop-tab-sword-arm shop-tab-sword--right"><img class="shop-tab-sword" src="assets/ui-approved-v1509/shop-tab-sword.png" alt=""></span><i class="shop-tab-sword-spark" aria-hidden="true"></i></span>';
  var SKILL_TAB_ICON = '<span class="skill-orb-icon" aria-hidden="true"><span class="skill-orb-art"><span class="skill-orb-hand-align"><img class="skill-orb-hand" src="assets/skill-tab-layers-20261030/hand-v2157.png" alt=""></span><span class="skill-orb-float"><span class="skill-orb-turn"><img class="skill-orb-ring" src="assets/skill-tab-v1519/ring-repaired-v2157.png" alt=""><i class="skill-orb-rim-light"></i></span><span class="skill-orb-sprite"></span></span></span></span>';
  // 코스튬 아이콘 = 상점과 동일한 이모지로 통일(사용자 지정: "아이템에서도 코스튬 이모지 변경").
  var COSTUME_TAB_ICON = '<img src="assets/ui-approved-v1509/shop-tab-costume.png" alt="">';
  // banner = 탭마다 다른 안내문구(사용자 지정: "각 선택창마다 글자가 바뀌어야 할듯" — "어떤
  // 무기를..."가 무기 탭에만 맞는 문구였던 것 지적받음).
  var TABS = [
    { id: 'weapon', i18n: 'mole.inv.weapon', icon: WEAPON_TAB_ICON, banner: 'mole.inv.bannerWeapon' },
    { id: 'skill', i18n: 'mole.shop.tabSkill', icon: SKILL_TAB_ICON, banner: 'mole.inv.bannerSkill' },
    { id: 'costume', i18n: 'mole.shop.tabCostume', icon: COSTUME_TAB_ICON, banner: 'mole.inv.bannerCostume' }
  ];

  function create(opts) {
    var el = opts.root;
    var body = el.querySelector('[data-inv-body]');
    var tabsEl = el.querySelector('[data-inv-tabs]');
    var ownedGrid = el.querySelector('[data-inventory-grid]');
    var upgrade = el.querySelector('[data-inventory-upgrade]');
    var bannerTxtEl = el.querySelector('[data-inv-banner-txt]');
    var bannerEl = el.querySelector('.inv-banner');
    var cosLogoEl = el.querySelector('.inv-cos-logo');
    // v996(사용자 지정): 무기 탭 상단 등불 사이 = 무기 이름 나무 간판(넘기면 이름 바뀜)
    var wSignEl = document.createElement('div');
    wSignEl.className = 'inv-wsign'; wSignEl.hidden = true;
    if (cosLogoEl) cosLogoEl.parentNode.insertBefore(wSignEl, cosLogoEl.nextSibling); else el.appendChild(wSignEl);
    var headEl = el.querySelector('.inv-cards-head');
    var dotsEl = el.querySelector('[data-inv-dots]');
    var prevBtn = el.querySelector('[data-inv-prev]');
    var nextBtn = el.querySelector('[data-inv-next]');
    el.querySelector('[data-back="inventory"]')?.addEventListener('click', opts.onClose);
    var active = 'weapon';
    var costumeDrop = false; /* V2158 C 사용자: 코스튬을 바꿀 때만 진열장 위에서 떨어지는 연출(V1405 C 것 되살림) */
    var costumeSelectedId = null; // 코스튬 탭 안에서만 쓰는 "선택" 상태(착용 상태와 별개, §14)
    // 사용자 지정(2026-09-26): 액티브/패시브를 탭 전환이 아니라 한 화면에 박스 2개로 동시
    // 표시(위=액티브, 아래=패시브), 상단 토글버튼은 삭제하고 [복원]만 유지. 각 박스 안
    // 페이지(◀ N/M ▶)는 독립적으로 유지.
    var activePage = 0;
    var passivePage = 0;
    // 상점 카드줄과 동일한 점+화살표 페이징(사용자 지정: "상점 구조와 동일하되 한페이지 한장씩").
    // ⚠️ 처음엔 scrollBy(상대량) 방식이었는데, 카드 실측폭(getBoundingClientRect)과 grid의
    // 실제 clientWidth 가 서브픽셀 단위로 살짝 달라 페이지를 넘길 때마다 오차가 누적되어(사용자
    // 보고: "위치가 다 틀어진거같은데") 3~4번째 카드로 갈수록 어긋났음. 절대 인덱스 기준으로
    // 그 카드의 offsetLeft 로 직접 scrollTo 하는 방식으로 교체 — 오차가 누적되지 않는다.
    var pageIdx = 0; // 화면 열 때 equippedIdx() 로 맞춤(아래 show)
    var nameTimer = null;
    var copyTimer = null;
    var weaponHelp = null;
    var ownedGridKey = '';
    function enhancementTarget() {
      if (active === 'weapon') return WEAPONS[pageIdx] && WEAPONS[pageIdx].id;
      if (active === 'costume') return costumeSelectedId;
    }
    function selectOwned(item) {
      if (active === 'weapon') {
        goTo(WEAPONS.findIndex(function (w) { return w.id === item.id; }));
      } else if (active === 'costume') {
        costumeDrop = costumeSelectedId !== item.id;
        costumeSelectedId = item.id;
        renderCostumes();
      } else {
        var card = body.querySelector('[data-ks-equip="' + item.id + '"]');
        var slot = body.querySelector('[data-ks-slot="' + item.id + '"]');
        if (slot && !slot.disabled) slot.focus();
        else if (card && !card.disabled) card.focus();
      }
    }
    var stonePair = null, hammerCell = null;
    function renderOwnedGrid() {
      var target = enhancementTarget();
      upgrade.hidden = active === 'skill';
      upgrade.disabled = !target || !MG.Workshop.canEnhance(active, target) || !!opts.gameInProgress?.();
      var entries;
      if (active === 'weapon') {
        var stills = {
          cannon: 'assets/weapon-stills-v1509/cannon-front.png',
          goldhammer: 'assets/weapon-stills-v1509/goldhammer-15.png',
          alipunch: 'assets/weapons/kingpunch-ingame-pair-v2118.webp'
        };
        entries = WEAPONS.filter(function (w) { return MG.ItemInventory.owns('weapon', w.id); }).map(function (w) {
          return { id: w.id, name: nameOf(w), art: stills[w.id] || w.thumb, level: MG.Workshop.weaponLevel(w.id), equipped: equipped() === w.id };
        });
      } else if (active === 'costume') {
        entries = MG.CostumeTeams.teams().filter(function (team) { return MG.CostumeTeams.owns(team.id); }).map(function (team) {
          return { id: team.id, name: I18N.lang === 'en' ? team.nameEn : team.nameKo, model: team.preview, level: MG.CostumeTeams.enhanceLevel(team.id), equipped: MG.CostumeTeams.equippedId() === team.id };
        });
      } else {
        var weapon = WEAPONS[pageIdx] && WEAPONS[pageIdx].id;
        var equippedSkills = MG.Skills.loadoutFor(weapon).activeSkills;
        entries = MG.Skills.SKILLS.map(function (skill) {
          return { id: skill.id, name: I18N.lang === 'en' ? skill.nameEn : skill.nameKo, art: skill.icon, quantity: MG.Skills.getQuantity(skill.id), equipped: equippedSkills.includes(skill.id) };
        }).filter(function (skill) { return skill.quantity || skill.equipped; });
      }
      var key = JSON.stringify([active, target, entries]);
      if (key === ownedGridKey) return;
      ownedGridKey = key;
      var outfitHosts = new Map(Array.from(ownedGrid.querySelectorAll('[data-inv-outfit]'), function (host) { return [host.dataset.invOutfit, host]; }));
      ownedGrid.replaceChildren();
      entries.forEach(function (item) {
        var cell = document.createElement('button');
        cell.type = 'button'; cell.className = 'inventory-cell';
        cell.classList.toggle('is-equipped', item.equipped);
        cell.setAttribute('aria-label', item.name + (item.equipped ? ' · ' + T('mole.inv.equipped') : ''));
        if (active !== 'skill') cell.setAttribute('aria-pressed', String(target === item.id));
        var art;
        if (item.model) {
          art = outfitHosts.get(item.model) || document.createElement('span');
          art.className = 'inventory-costume-model' + (art.classList.contains('shop-model-ready') ? ' shop-model-ready' : '');
          art.dataset.invOutfit = item.model;
          art.dataset.costumeLabel = item.name + ' 3D';
        } else {
          art = document.createElement('img'); art.src = item.art; art.alt = '';
        }
        if (active === 'weapon' && item.id === 'alipunch') {
          // V1808 C 사용자: 두 짝 사진 대신 3D 주먹 두 개(한 번 만든 3D 를 다시 그릴 때도 재사용)
          if (!stonePair) {
            stonePair = document.createElement('span');
            var layout = document.createElement('span');
            layout.className = 'inventory-stone-layout';
            for (var g = 0; g < 2; g++) {
              var glove = document.createElement('span');
              glove.className = 'king-glove inventory-stone-glove';
              var still = document.createElement('img'); still.alt = ''; still.src = 'assets/weapons/kingpunch-ingame-display-v2118.webp';
              glove.appendChild(still); layout.appendChild(glove);
            }
            stonePair.appendChild(layout);
          }
          stonePair.className = 'inventory-stone-pair'; stonePair.style.removeProperty('--enh');
          art = stonePair;
        }
        if (active === 'weapon' && item.id === 'hammer' && MG.WeaponModels) {
          // V1809 C 사용자: 보유 칸 뿅망치도 3D(멈춘 모습, 한 번 만든 3D 재사용)
          // V2262 C 사용자: 다른 탭에 다녀오면 뿅망치가 안 나옴(화면에서 빠질 때 3D 가 지워짐) → 다 그려지면 그림으로 떠서 계속 씀
          if (!hammerCell) {
            var hammerHost = hammerCell = document.createElement('span');
            MG.WeaponModels.create(hammerHost, 'hammer', { static: true, maxPixels: 512, hiDpr: true }).then(function (view) {
              var canvas = hammerHost.querySelector('canvas');
              if (!view || !canvas || !hammerHost.clientWidth) { if (hammerCell === hammerHost) { hammerCell = null; ownedGridKey = ''; } return; }
              view.resize(); view.draw(performance.now());
              var shot = document.createElement('img'); shot.alt = ''; shot.className = canvas.className; shot.style.cssText = canvas.style.cssText; shot.src = canvas.toDataURL('image/png');
              view.dispose(); hammerHost.replaceChildren(shot); hammerHost.classList.add('shop-model-ready');
            });
          }
          hammerCell.className = 'inventory-hammer-model';
          art = hammerCell;
        }
        if (active === 'weapon' && item.level > 0) {
          art.classList.add('has-enh');
          art.style.setProperty('--enh', MG.Workshop.GLOW[item.level]);
        }
        art.classList.add('inventory-item-art');
        var title = document.createElement('span'); title.className = 'inventory-item-name'; title.textContent = item.name;
        cell.append(art, title);
        if (item.level > 0) {
          var tag = document.createElement('small'); tag.className = 'inventory-enhance-level'; tag.textContent = '+' + item.level; cell.appendChild(tag);
        }
        if (item.quantity != null) {
          var quantity = document.createElement('small'); quantity.className = 'inventory-quantity'; quantity.textContent = '×' + item.quantity; cell.appendChild(quantity);
        }
        cell.addEventListener('click', function () { selectOwned(item); });
        ownedGrid.appendChild(cell);
      });
      for (var i = entries.length; i < 12; i++) {
        var empty = document.createElement('span'); empty.className = 'inventory-cell inventory-slot'; empty.textContent = '+';
        empty.setAttribute('aria-hidden', 'true'); ownedGrid.appendChild(empty);
      }
      if (active === 'costume') MG.CostumeModels?.attachOutfits(ownedGrid);
      if (active === 'weapon') MG.WeaponModels?.attachGloves?.(ownedGrid);
      requestAnimationFrame(fitOwnedLabels);
    }
    function syncPopupScale() {
      if (!el.clientWidth) return 1;
      var popupStyle = getComputedStyle(el);
      var contentWidth = el.clientWidth - parseFloat(popupStyle.paddingLeft) - parseFloat(popupStyle.paddingRight);
      var scale = Math.max(.65, Math.min(1, contentWidth / Math.max(1, root.innerWidth - 6)));
      var value = scale.toFixed(4);
      if (el.style.getPropertyValue('--inventory-ui-scale') !== value) el.style.setProperty('--inventory-ui-scale', value);
      return scale;
    }
    function fitOwnedLabels() {
      var names = Array.from(ownedGrid.querySelectorAll('.inventory-item-name'));
      var sample = names.find(function (label) { return label.clientWidth > 0; });
      if (!sample) return;
      var style = getComputedStyle(sample);
      var context = document.createElement('canvas').getContext('2d');
      var reference = nameOf(WEAPONS.find(function (weapon) { return weapon.id === 'goldhammer'; }));
      var uiScale = syncPopupScale();
      var fontSize = Math.round(20 * uiScale), room = sample.clientWidth - 4;
      context.font = style.fontWeight + ' ' + fontSize + 'px ' + style.fontFamily;
      while (fontSize > 10 && (context.measureText(reference).width > room || names.some(function (label) {
        return label.clientWidth > 0 && context.measureText(label.textContent).width > label.clientWidth - 4;
      }))) {
        context.font = style.fontWeight + ' ' + (--fontSize) + 'px ' + style.fontFamily;
      }
      names.forEach(function (label) { label.style.fontSize = fontSize + 'px'; });
      ownedGrid.querySelectorAll('.inventory-cell small').forEach(function (label) {
        if (!label.clientWidth) return;
        var size = Math.round(23 * uiScale);
        label.style.fontSize = size + 'px';
        while (size > 10 && label.scrollWidth > label.clientWidth) label.style.fontSize = (--size) + 'px';
      });
    }
    upgrade.addEventListener('click', function () {
      if (!upgrade.disabled) opts.onUpgrade(active, enhancementTarget());
    });
    function closeWeaponHelp() { if (weaponHelp) { weaponHelp.close(); weaponHelp.remove(); weaponHelp = null; } }
    function fitWeaponName() {
      wSignEl.style.fontSize = '56px';
      for (var size = 56; size > 32 && (wSignEl.scrollWidth > wSignEl.clientWidth || wSignEl.scrollHeight > wSignEl.clientHeight); size--) wSignEl.style.fontSize = (size - 1) + 'px';
    }
    function grid() { return body.querySelector('.iw-pages, .inv-grid'); }
    var scrollTarget = -1;
    function goTo(idx) {
      var g = grid(); if (!g) return;
      var n = g.children.length;
      pageIdx = Math.max(0, Math.min(idx, n - 1));
      var target = g.children[pageIdx];
      if (target) {
        if (Math.abs(g.scrollLeft - target.offsetLeft) > 1) scrollTarget = pageIdx; // V1809 C 사용자: 미끄러지는 동안 지나가는 페이지(미보유 등)를 표시하지 않음
        g.addEventListener('pointerdown', function () { scrollTarget = -1; }, { once: true });
        g.scrollTo({ left: target.offsetLeft, behavior: 'smooth' });
        syncDots();
      }
    }
    prevBtn.addEventListener('click', function () { goTo(pageIdx - 1); });
    nextBtn.addEventListener('click', function () { goTo(pageIdx + 1); });
    function syncDots() {
      Array.prototype.forEach.call(dotsEl.children, function (d, i) {
        d.classList.toggle('inv-dot--on', i === pageIdx);
      });
      syncWeaponCopy();
      renderOwnedGrid();
      // v855(사용자 지정): 바깥 창 색 = 보고 있는 무기 등급 색
      var box = el.querySelector('.inv-cards-box');
      if (box) box.setAttribute('data-rar', active === 'weapon' && WEAPONS[pageIdx] ? WEAPONS[pageIdx].rarity : '');
      var nm = WEAPONS[pageIdx] ? nameOf(WEAPONS[pageIdx]) : '';
      if (wSignEl.getAttribute('data-name') !== nm) {
        closeWeaponHelp();
        clearTimeout(nameTimer);
        wSignEl.setAttribute('data-name', nm);
        wSignEl.classList.remove('is-swap');
        if (!wSignEl.textContent || root.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          wSignEl.textContent = nm; fitWeaponName(); wSignEl.classList.remove('is-fading');
        } else {
          wSignEl.classList.add('is-fading');
          nameTimer = setTimeout(function () { wSignEl.textContent = nm; fitWeaponName(); wSignEl.classList.remove('is-fading'); }, 120);
        }
      }
    }
    function syncWeaponCopy(force) {
      var layer = body.querySelector('.iw-copy-layer');
      if (!layer || active !== 'weapon') return;
      var w = WEAPONS[pageIdx];
      clearTimeout(copyTimer);
      if (!force && layer.dataset.weapon === w.id) { layer.classList.remove('is-fading'); layer.inert = false; return; }
      function apply() {
        if (!layer.isConnected || active !== 'weapon') return;
        layer.dataset.weapon = w.id; layer.dataset.grade = w.rarity;
        layer.querySelector('.iw-grade-text').textContent = ({basic:'BASIC',rare:'RARE',epic:'EPIC',legend:'LEGENDARY'})[w.rarity];
        layer.querySelector('.iw-stat-title').textContent = T('mole.inv.statHead');
        layer.querySelector('.iw-help').setAttribute('aria-label', nameOf(w) + (I18N.lang === 'en' ? ' weapon guide' : ' 무기 설명'));
        var rows = layer.querySelectorAll('.iw-stat-row');
        w.stats.forEach(function (stat, i) {
          rows[i].querySelector('.iw-stat-label').textContent = T(STAT_ROWS[i]);
          var value = rows[i].querySelector('.iw-stat-value');
          value.textContent = compactWeaponStat(w, i);
          value.setAttribute('aria-label', stat[0] === '-' ? (I18N.lang === 'en' ? 'Basic: no additional effect' : '기본: 추가 효과 없음') : stat[I18N.lang === 'en' ? 1 : 0].replace(/\u00a0/g, ' '));
        });
        var btn = layer.querySelector('.iw-equip');
        var owned = MG.ItemInventory.owns('weapon', w.id);
        btn.querySelector('.iw-equip-label').textContent = owned ? T(w.id === equipped() ? 'mole.inv.equipped' : 'mole.inv.equip') : (I18N.lang === 'en' ? 'Not owned' : '미보유');
        btn.classList.toggle('is-on', owned && w.id === equipped());
        btn.disabled = !owned || w.id === equipped() || !!(opts.gameInProgress && opts.gameInProgress());
        layer.classList.remove('is-fading'); layer.inert = false;
        requestAnimationFrame(fitLefts);
      }
      if (force || !layer.dataset.weapon || root.matchMedia('(prefers-reduced-motion: reduce)').matches) apply();
      else { layer.classList.add('is-fading'); layer.inert = true; copyTimer = setTimeout(apply, 120); }
    }
    // Fresh renders restore the current page. Equipping only changes state, preserving preview nodes.
    function fitStatLines() {
      body.querySelectorAll('.inv-stat-line').forEach(function (ln) {
        ln.style.transform = ''; // V1379 G: 설명 값은 가로로 찌그러뜨리지 않고 줄바꿈.
      });
    }
    function updateDots() {
      var g = grid();
      dotsEl.innerHTML = '';
      var n = g ? g.children.length : 0;
      if (pageIdx > n - 1) pageIdx = Math.max(0, n - 1);
      for (var i = 0; i < n; i++) {
        var d = document.createElement('span');
        d.className = 'inv-dot';
        (function (k) { d.addEventListener('click', function () { goTo(k); }); })(i); // v1001: 점 눌러 이동
        dotsEl.appendChild(d);
      }
      syncDots();
      if (g && g.children[pageIdx]) g.scrollLeft = g.children[pageIdx].offsetLeft;
      requestAnimationFrame(fitStatLines);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { requestAnimationFrame(function () { fitStatLines(); if (active === 'weapon') { fitLefts(); fitRights(); } }); });
    }
    // 카드를 손으로 직접 스와이프했을 때도 pageIdx/점/장착버튼이 같이 따라가야 함(화살표
    // 클릭 외 유일한 페이지 이동 경로) — grid 는 렌더마다 새로 만들어지므로(body.innerHTML),
    // 스크롤 이벤트가 버블링은 안 해도 캡처 단계에선 조상까지 올라오는 걸 이용해 body 에 고정
    // 리스너를 걸어둔다.
    body.addEventListener('scroll', function (e) {
      var g = grid(); if (!g || e.target !== g || !g.children.length) return;
      var idx = Math.round(g.scrollLeft / g.clientWidth);
      idx = Math.max(0, Math.min(idx, g.children.length - 1));
      if (scrollTarget >= 0) { if (idx === scrollTarget) scrollTarget = -1; else { queueWeaponRefresh(); return; } }
      if (idx !== pageIdx) {
        pageIdx = idx;
        syncDots();
      }
      queueWeaponRefresh();
    }, true);

    // 사용자: 무기·스킬 탭은 다른 탭에서 들어와도 항상 장착된 무기부터 보여줌
    function equippedIdx() { var id = equipped(); for (var i = 0; i < WEAPONS.length; i++) if (WEAPONS[i].id === id) return i; return 0; }
    function equipped() {
      return MG.ItemInventory.equippedWeapon();
    }
    function nameOf(w) {
      return I18N.lang === 'en' ? w.nameEn : w.name;
    }
    // v849(사용자 지정): 등급 카드 연출 — 뿅망치(basic) 제외. 빛살 회전·반짝이(공통), 배지 별 톡(rare),
    // 날개 퍼덕·왕관 반짝·보라 숨쉬기(epic), 날개·보석·빛줄기 훑기·금빛 입자(legend). transform/opacity 만(폰 깜빡임 방지).
    var SKILL_RARITY = { freeze: 'rare', goldDouble: 'rare', shield: 'rare', feverTime: 'rare', targeting: 'epic', carpetBombing: 'epic', ai: 'legend' };
    function rarityFx(r) {
      if (r === 'basic') return '';
      var tw = [[18, 22], [78, 30], [24, 70], [74, 74], [50, 14]].map(function (p, i) { return '<i class="inv-tw" style="left:' + p[0] + '%;top:' + p[1] + '%;animation-delay:-' + (i * 0.37).toFixed(2) + 's"></i>'; }).join('');
      var extra = '';
      if (r === 'epic' || r === 'legend') extra += '<span class="inv-glow"></span><i class="inv-crown-tw"></i>';
      if (r === 'legend') {
        extra += '<span class="inv-sweep"></span>';
        for (var k = 0; k < 7; k++) extra += '<i class="inv-mote" style="left:' + (12 + k * 12) + '%;animation-delay:-' + (k * 0.41).toFixed(2) + 's;animation-duration:' + (2.4 + (k % 3) * 0.5) + 's"></i>';
      }
      return '<span class="inv-rfx"><span class="inv-rays"></span>' + tw + (r === 'legend' ? extra.replace('<span class="inv-glow"></span><i class="inv-crown-tw"></i>', '') : '') + '</span>' +
        (r === 'epic' || r === 'legend' ? '<span class="inv-glow"></span><i class="inv-crown-tw"></i>' : '');
    }
    // V1403 C: 무기 화면·스킬 탭이 같은 무기 연출(애니메이션) 공유
    // Union of actual opaque model bounds over yaw, bounce, recoil and strike poses.
    var WEAPON_ART = {hammer:[89,84.5,-4.5,4.75],cannon:[81,84,0,-.5],goldhammer:[86,95,-4.5,4.5],alipunch:[88,63,0,0]};
    var STONE_WEAPON_SCALE = 1.44;
    var STONE_SKILL_SCALE = 1.68;
    var STONE_DISPLAY_ART = 'assets/weapons/kingpunch-ingame-display-v2118.webp';
    function weaponThumbHtml(w, skillPreview) {
      if (MG.WeaponModels && w.id !== 'alipunch') return '<div class="inv-weapon-model" data-model-weapon="' + w.id + '"><img alt="" src="' + w.thumb + '"></div>';
        // Weapon preview: two left jabs then a right cross. Skill effects remain separate.
      return w.id === 'alipunch'
          ? '<div class="inv-thumb inv-thumb--pair"><span class="king-glove"><img alt="" src="' + STONE_DISPLAY_ART + '"></span>' +
            '<span class="king-glove inv-thumb-mirror"><img alt="" src="' + STONE_DISPLAY_ART + '"></span>' +
            (skillPreview ? '<span class="inv-bump-spark">✨</span><span class="inv-bump-word">POWER UP</span>' : '<span class="inv-combo-word inv-combo-word--jab" aria-hidden="true">JAB!</span><span class="inv-combo-word inv-combo-word--cross" aria-hidden="true">CROSS!</span>') + '</div>'
          // 캐논 강조 애니메이션(사용자 지시): 포신 반동 + 실제 게임 화염·연기 스프라이트 재사용.
          : w.id === 'cannon'
          ? '<div class="inv-thumb inv-thumb--cannon"><img alt="" src="' + w.thumb + '">' +
            '<img alt="" class="inv-cannon-burn" src="assets/weapons/cannon-fx4.png">' +
            '<img alt="" class="inv-cannon-smoke" src="assets/weapons/cannon-fx5.png">' +
            '<span class="inv-cannon-word">BOOM!</span></div>'
          // 골드해머 강조 애니메이션(사용자 지시, 참고 이미지 확인): 반시계 90도 회전(타격하듯) 후,
          // 망치 끝(머리, 회전 후 위치 약 30%/59%)에서 여러 갈래로 갈라지는 균열 선 + "QUAKE!".
          : '<div class="inv-thumb' + (w.gemGlow ? ' inv-thumb--gem' : '') + '">' +
          '<img alt="" src="' + w.thumb + '">' + (w.gemGlow
            ? // 사용자 지시: 상점 카드 보석 글로우 삭제.
              // 사용자 지정: 균열이 9시(왼쪽)·11시(왼쪽위)·12시(위)·3시(오른쪽) 방향으로 뻗음.
              '<svg class="inv-hammer-crack" viewBox="0 0 100 100" aria-hidden="true">' +
              '<path class="c1" d="M50 50 L40 46 L32 52 L15 47" />' +
              '<path class="c2" d="M50 50 L42 45 L37 36 L30 20" />' +
              '<path class="c3" d="M50 50 L46 40 L52 32 L47 15" />' +
              '<path class="c4" d="M50 50 L60 46 L68 52 L85 47" />' +
              '</svg>' +
              '<span class="inv-hammer-word">QUAKE!</span>'
            : '') + '</div>';
    }
    function equipSelectedWeapon() {
      if (opts.gameInProgress && opts.gameInProgress()) return false;
      var weapon = WEAPONS[pageIdx];
      if (!weapon || !MG.ItemInventory.equipWeapon(weapon.id, false)) return false;
      body.querySelectorAll('.iw-pages > .iw-page').forEach(function (page) {
        page.classList.toggle('iw-page--on', page.dataset.weapon === weapon.id);
      });
      syncWeaponCopy(true);
      renderOwnedGrid();
      return true;
    }
    function renderWeapons() {
      var cur = equipped();
      clearTimeout(copyTimer);
      body.innerHTML = '<div class="iw-mount"><div class="iw-stage"><div class="iw-pages"></div></div></div>';
      var stage = body.querySelector('.iw-stage');
      stage.setAttribute('data-lang', I18N.lang);
      wSignEl.className = 'iw-name'; stage.appendChild(wSignEl);
      headEl.className = 'iw-head'; stage.appendChild(headEl);
      var grid = body.querySelector('.iw-pages');
      WEAPONS.forEach(function (w) {
        var card = document.createElement('div');
        card.className = 'iw-page' + (w.id === cur ? ' iw-page--on' : '');
        var thumbHtml = weaponThumbHtml(w);
        card.setAttribute('data-weapon', w.id);
        card.setAttribute('data-grade', w.rarity);
        card.innerHTML = '<div class="iw-weapon"><div class="iw-preview-unit"><div class="iw-float">' + thumbHtml + '</div></div></div>';
        grid.appendChild(card);
      });
      var copy = document.createElement('div');
      copy.className = 'iw-copy-layer';
      copy.innerHTML = '<div class="iw-grade"><span class="iw-grade-text"></span></div><button type="button" class="inv-equip iw-equip ws-action-frame inv-action-frame"><span class="iw-equip-label"></span></button><span class="iw-stat-title ws-action-frame inv-title-frame"></span><button type="button" class="iw-help" aria-expanded="false" aria-haspopup="dialog"></button><div class="iw-stats">' + [0,1,2].map(function () { return '<div class="iw-stat-row"><span class="iw-stat-label"></span><span class="iw-stat-value"></span></div>'; }).join('') + '</div>';
      stage.appendChild(copy);
      stage.appendChild(upgrade);
      copy.querySelector('.iw-help').addEventListener('click', function () { openWeaponHelp(WEAPONS[pageIdx], this); });
      copy.querySelector('.iw-equip').addEventListener('click', function () {
        if (copy.inert || (opts.gameInProgress && opts.gameInProgress())) return;
        equipSelectedWeapon();
      });
      updateDots();
      requestAnimationFrame(function () { fitLefts(); fitRights(); });
      // 배지 그림이 늦게 로드되면 높이 0으로 계산돼 위치가 어긋남 — 로드되면 다시 맞춤
      el.querySelectorAll('.inv-badge').forEach(function (im) { if (!im.complete) im.addEventListener('load', function () { requestAnimationFrame(function () { fitLefts(); fitRights(); }); }, { once: true }); });
    }
    // V1379 G: Short values stay readable; the dialog contains every full effect.
    function compactWeaponStat(w, row) {
      var en = I18N.lang === 'en';
      if (w.stats[row][0] === '-') return en ? 'Basic' : '기본';
      if (row === 0) return w.id === 'alipunch' ? '16→14' : '16→15';
      if (row === 1) {
        var base = w.id === 'cannon' ? 10 : (w.id === 'goldhammer' ? 15 : (w.id === 'alipunch' ? 20 : 0));
        var level = MG.Workshop ? MG.Workshop.weaponLevel(w.id) : 0;
        return base ? (base + level) + '%' : (en ? 'Basic' : '\uAE30\uBCF8');
      }
      return en ? '+0.1s' : '+0.1\uCD08';
    }
    function openWeaponHelp(w, trigger) {
      closeWeaponHelp();
      var en = I18N.lang === 'en';
      var dialog = document.createElement('dialog');
      dialog.className = 'inv-weapon-guide';
      dialog.setAttribute('aria-labelledby', 'inv-guide-title');
      dialog.innerHTML = '<div class="inv-guide-header"><h2 id="inv-guide-title"></h2><button type="button" class="inv-guide-close"></button></div><div class="inv-guide-scroll"><p class="inv-guide-intro"></p><p class="inv-guide-skills"></p><p class="inv-guide-basic"></p><div class="inv-guide-sections"></div></div>';
      dialog.querySelector('h2').textContent = nameOf(w);
      var close = dialog.querySelector('button');
      close.textContent = en ? 'Close' : '닫기';
      dialog.querySelector('.inv-guide-intro').textContent = (en ? w.desc[1] : w.desc[0]).replace(/\n/g, ' ');
      // V1393 C 사용자: 액티브/패시브 구분 없이 '스킬 장착' 개수만 (캐논·골드 1개, 킹 판취 2개)
      dialog.querySelector('.inv-guide-skills').textContent = w.skillSlots === 0
        ? (en ? 'Skill equipment: Unavailable for this weapon.' : '스킬 장착: 이 무기는 스킬을 장착할 수 없습니다.')
        : (en ? 'Skill equipment: ' + w.skillSlots + (w.skillSlots === 1 ? ' skill.' : ' skills.') : '스킬 장착: ' + w.skillSlots + '개');
      dialog.querySelector('.inv-guide-basic').textContent = en ? 'Basic means the standard mallet effect, with no additional weapon bonus.' : '기본은 뿅망치와 같은 기본 효과이며, 해당 능력치에 추가 보너스가 없다는 뜻입니다.';
      var definitions = en ? [
        'The number of holes on the board. Fewer holes mean fewer places to watch.',
        'The chance of activating this weapon’s special attack when you hit.',
        'Extra time before a mole retreats, giving you more time to hit.'
      ] : [
        '게임판의 구멍 수입니다. 구멍이 줄어들면 살펴봐야 할 곳이 줄어듭니다.',
        '타격할 때 무기 고유의 특수 공격이 발동할 확률입니다.',
        '두더지가 내려가기 전의 시간을 늘려, 타격할 여유를 줍니다.'
      ];
      var sections = dialog.querySelector('.inv-guide-sections');
      w.stats.forEach(function (stat, i) {
        var section = document.createElement('section');
        var heading = document.createElement('h3'); heading.textContent = T(STAT_ROWS[i]);
        var meaning = document.createElement('p'); meaning.textContent = definitions[i];
        var effect = document.createElement('p'); effect.className = 'inv-guide-effect';
        effect.textContent = stat[0] === '-' ? (en ? 'Basic · No additional effect' : '기본 · 추가 효과 없음') : stat[en ? 1 : 0].replace(/\u00a0/g, ' ');
        if (i === 1 && w.id !== 'hammer') {
          var attackTotal = (w.id === 'cannon' ? 10 : (w.id === 'goldhammer' ? 15 : 20)) + (MG.Workshop ? MG.Workshop.weaponLevel(w.id) : 0);
          effect.textContent = effect.textContent.replace(/\d+%/, attackTotal + '%');
          effect.textContent += ' ' + T('mole.guide.weaponEnhance');
        }
        section.append(heading, meaning, effect); sections.appendChild(section);
      });
      var wGames = gameLinesList('weapon', w.id); // V2249 C 사용자: 게임별 효과(리듬팡·팡팡캐논·네온 스네이크 포함)
      if (wGames) { var gs = document.createElement('section'), gh = document.createElement('h3'); gh.textContent = en ? 'Effect by game' : '게임별 효과'; gs.append(gh, wGames); sections.appendChild(gs); }
      function finish() { trigger.setAttribute('aria-expanded', 'false'); if (weaponHelp === dialog) weaponHelp = null; dialog.remove(); if (trigger.isConnected) trigger.focus(); }
      dialog.addEventListener('close', finish, {once:true});
      close.addEventListener('click', function () { dialog.close(); });
      dialog.addEventListener('click', function (event) { if (event.target === dialog) { var r=dialog.getBoundingClientRect(); if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom) dialog.close(); } });
      el.appendChild(dialog); weaponHelp = dialog; trigger.setAttribute('aria-expanded','true'); dialog.showModal(); close.focus();
    }
    // V2249 C 사용자: 두더지팡 외 리듬팡·팡팡캐논·네온 스네이크에도 적용되는 효과 = 설명 창에 게임별 줄(게임설명서 효과 창과 같은 문구)
    function gameLinesList(kind, id) {
      var lines = MG.GameGuide && MG.GameGuide.gameLines ? MG.GameGuide.gameLines(kind, id) : [];
      if (!lines.length) return null;
      var ul = document.createElement('ul'); ul.className = 'inv-guide-games';
      lines.forEach(function (l) { var li = document.createElement('li'), s = document.createElement('span'), b = document.createElement('b'); s.textContent = l[0]; b.textContent = l[1]; li.append(s, b); ul.appendChild(li); });
      return ul;
    }
    function addEffectGuide(stage, kind) {
      stage.querySelector('.ks-slot-pill').classList.add('ws-action-frame', 'inv-title-frame');
      var button = document.createElement('button');
      button.type = 'button'; button.className = 'iw-help inv-effect-help';
      button.setAttribute('aria-label', T('mole.guide.' + kind + 'Title'));
      button.setAttribute('aria-expanded', 'false'); button.setAttribute('aria-haspopup', 'dialog');
      button.addEventListener('click', function () { openEffectGuide(kind, button); });
      stage.querySelector('.ks-slotpanel').appendChild(button);
    }
    function openEffectGuide(kind, trigger) {
      closeWeaponHelp();
      var dialog = document.createElement('dialog'); dialog.className = 'inv-weapon-guide';
      dialog.setAttribute('aria-labelledby', 'inv-guide-title');
      dialog.innerHTML = '<div class="inv-guide-header"><h2 id="inv-guide-title"></h2><button type="button" class="inv-guide-close"></button></div><div class="inv-guide-scroll"><p class="inv-guide-intro"></p><div class="inv-guide-sections"></div></div>';
      dialog.querySelector('h2').textContent = T('mole.guide.' + kind + 'Title');
      dialog.querySelector('.inv-guide-intro').textContent = T('mole.guide.' + kind + 'Intro');
      var rows = kind === 'skill' ? MG.Skills.SKILLS.map(function (sk) {
        return [I18N.lang === 'en' ? sk.nameEn : sk.nameKo, T('mole.guide.' + sk.id), I18N.lang === 'en' ? sk.descEn : sk.descKo, sk.id];
      }) : MG.CostumeTeams.teams().map(function (team) {
        var CT = MG.CostumeTeams;
        return [(I18N.lang === 'en' ? team.nameEn : team.nameKo) + ' · ' + CT.effectLabel(team.id), T('mole.guide.' + team.id), T('mole.guide.current') + ' +' + CT.enhanceLevel(team.id) + ' · ' + CT.formatEffectValue(team.id), team.id];
      });
      rows.forEach(function (row) {
        var section = document.createElement('section'), title = document.createElement('h3'), text = document.createElement('p'), effect = document.createElement('p');
        title.textContent = row[0]; text.textContent = row[1]; effect.textContent = row[2]; effect.className = 'inv-guide-effect';
        section.append(title, text, effect);
        var games = gameLinesList(kind, row[3]); if (games) section.appendChild(games); // V2249 C 사용자: 게임별 효과
        dialog.querySelector('.inv-guide-sections').appendChild(section);
      });
      var close = dialog.querySelector('button'); close.textContent = I18N.lang === 'en' ? 'Close' : '닫기';
      close.addEventListener('click', function () { dialog.close(); });
      dialog.addEventListener('close', function () { trigger.setAttribute('aria-expanded','false'); if (weaponHelp === dialog) weaponHelp = null; dialog.remove(); if (trigger.isConnected) trigger.focus(); }, {once:true});
      el.appendChild(dialog); weaponHelp = dialog; trigger.setAttribute('aria-expanded','true'); dialog.showModal(); close.focus();
    }
    function fitRights() { fitLefts(); }
    function fitKingWeapon(page, stageScale) {
      if (page.classList.contains('ks-wpage')) return;
      var unit = page.querySelector('.iw-preview-unit'), right = page.querySelector('.inv-thumb-mirror');
      if (!unit || !right) return;
      var weaponScale = parseFloat(unit.style.getPropertyValue('--iw-weapon-scale')) || 1;
      var inset = Math.max(8, 2 / Math.max(stageScale, .01));
      // Mirror the two idle gloves around the display center and retain room for the cross.
      var halfGap = Math.max(23, (page.clientWidth / 2 - inset) / (weaponScale / .9) - 29.12);
      page.style.setProperty('--kp-left', (34 - halfGap) + 'px');
      page.style.setProperty('--kp-right', (34 + halfGap) + 'px');
      if (!unit.clientHeight || !page.clientHeight) return;
      // The straightened fist starts at y=25 before the cross's 1.12x extension.
      var pivotY = right.clientHeight * .7;
      var extendedTop = pivotY + (25 - pivotY) * 1.12;
      // Work in the display's layout coordinates, independent of the workshop exit transform.
      var strikeTop = unit.offsetTop + (right.offsetTop + extendedTop - unit.clientHeight / 2) * weaponScale;
      var clearance = 11 / stageScale + 4 * weaponScale;
      var roomToTop = Math.max(0, (strikeTop - clearance) / weaponScale);
      page.style.setProperty('--kp-straight-distance', Math.min(42, roomToTop).toFixed(2) + 'px');
    }
    function fitStage(mount, scaleProperty, bounds) {
      if (!mount || !body.clientWidth || !body.clientHeight) return 0;
      // Fit the visible cards and controls, excluding the removed frame and title.
      var [left, right, top, bottom] = bounds;
      var scale = Math.min(body.clientWidth / (right - left), body.clientHeight / (bottom - top));
      mount.style.width = (1278 * scale) + 'px';
      mount.style.height = (1230 * scale) + 'px';
      mount.style.marginLeft = ((639 - (left + right) / 2) * scale) + 'px';
      mount.style.marginTop = (body.clientHeight / 2 + (615 - bottom) * scale) + 'px';
      mount.style.setProperty(scaleProperty, scale);
      return scale;
    }
    function fitLefts() {
      if (active !== 'weapon') return;
      var scale = fitStage(body.querySelector('.iw-mount'), '--iw-scale', [101, 1191, 149, 1114]);
      if (!scale) return;
      fitWeaponName();
      // Visible alpha bounds in the canonical 120 x 88 animation coordinate system.
      var art = WEAPON_ART;
      body.querySelectorAll('.iw-pages > .iw-page[data-weapon]').forEach(function (page) {
        var a = art[page.dataset.weapon];
        var unit = page.querySelector('.iw-preview-unit');
        if (!a || !unit || !page.isConnected) return;
        var sc = .9 * Math.min(440/a[0], 490/a[1]) * ({hammer:.9,cannon:1.15*.9,goldhammer:.9,alipunch:STONE_WEAPON_SCALE}[page.dataset.weapon]||1);
        unit.style.setProperty('--iw-weapon-scale', sc);
        page.style.setProperty('--iw-weapon-scale', sc); // 뒤 빛이 무기와 같은 거리로 움직이게
        var legacyThumb = page.querySelector('.inv-thumb');
        if (legacyThumb) legacyThumb.style.transform = 'translate(' + a[2] + 'px,' + a[3] + 'px)';
        var modelHost = page.querySelector('.inv-weapon-model');
        if(modelHost)modelHost.style.transform='translate('+a[2]+'px,'+a[3]+'px)';
        if (page.dataset.weapon === 'alipunch') fitKingWeapon(page, scale);
      });
      queueWeaponRefresh();
      body.querySelectorAll('.iw-stat-title,.iw-stat-label,.iw-stat-value,.iw-equip,.iw-grade').forEach(function (label) {
        var grade=label.classList.contains('iw-grade');
        var statLabel=label.classList.contains('iw-stat-label');
        var size = label.classList.contains('iw-equip') ? 72 : (label.classList.contains('iw-stat-title') ? 64 : (grade ? 120 : (statLabel ? 44 : 50)));
        label.style.fontSize = size + 'px';
        if (grade) {
          // V1397 C: 명판 장식(::before)이 칸 밖으로 나가 scrollWidth 로 재면 글자가 최소까지 줄던 문제 — 글자 자체를 판 안쪽 칸(--tw/--th)에 맞춤.
          var gt = label.querySelector('.iw-grade-text'), cs = getComputedStyle(label), tw = parseFloat(cs.getPropertyValue('--tw')) || label.clientWidth, th = parseFloat(cs.getPropertyValue('--th')) || label.clientHeight;
          while (size > 20 && gt && (gt.offsetWidth > tw || gt.offsetHeight > th)) label.style.fontSize = (--size) + 'px';
        } else
        while (size > 30 && (label.scrollWidth > label.clientWidth || label.scrollHeight > label.clientHeight)) label.style.fontSize = (--size) + 'px';
      });
    }

    // 코스튬 탭 — 5개 팀 카드(가로 스크롤) + 선택 코스튬 상세 + 획득 방법(§1~§58).
    // 무기 탭과 달리 페이지네이션(점/화살표) 없이 카드 줄만 가로 스크롤한다.
    // V1405 C 사용자: 코스튬 탭 개편(시안 A) — 스킬 탭과 같은 큰 테두리·판 구성.
    // 위 = 고른 팀 진열장(캐릭터 크게, 위아래 둥실) + 팀 이름·효과·획득, 아래 = 팀 카드 3장(착용 버튼).
    function costumeEffectIcon(id) {
      var type = MG.CostumeTeams.effectInfo(id).type;
      if (type === 'HOLD_TIME') return '<img class="cs-effect-icon" alt="" src="assets/costume/clock.png">';
      var safe = type === 'SAFE_CHANCE', key = safe ? 'cs-safe' : 'cs-double';
      return '<span class="cs-effect-icon"><svg aria-hidden="true" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">' +
        '<defs><linearGradient id="' + key + '-face" x2="0" y2="1"><stop stop-color="' + (safe ? '#67dc9b' : '#ffc56b') + '"></stop><stop offset="1" stop-color="' + (safe ? '#16804c' : '#d16a13') + '"></stop></linearGradient></defs>' +
        '<circle cx="50" cy="52" r="45" fill="' + (safe ? '#155d3c' : '#91400e') + '"></circle><circle cx="50" cy="48" r="44" fill="url(#' + key + '-face)" stroke="' + (safe ? '#c5ffe3' : '#fff0bb') + '" stroke-width="3"></circle>' +
        (safe ? '<path d="M50 19 75 30v22c0 15-11 25-25 33-14-8-25-18-25-33V30Z" fill="#f3fff7" stroke="#17663f" stroke-width="3"></path><path d="m36 49 10 11 20-24" fill="none" stroke="#229958" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"></path>' :
          '<path d="m28 54 5 9 10 2-8 7 1 11-9-5-10 4 2-11-7-8 11-1Z" fill="#fff4b5"></path><path d="m67 57 5 8 11 2-8 7 1 11-10-5-9 4 2-11-8-7 11-2Z" fill="#fff4b5"></path><g fill="#fff7e6" stroke="#9b4d13" stroke-width="3" stroke-linejoin="round"><path d="m28 31 7 3-9 29-7-3Z"></path><path d="m64 31 7 3-9 29-7-3Z"></path><path d="m19 18 30 10-5 15-30-10Z"></path><path d="m55 18 30 10-5 15-30-10Z"></path></g>') + '</svg></span>';
    }
    function renderCostumes() {
      var locked = !!(opts.gameInProgress && opts.gameInProgress());
      var equippedId = MG.CostumeTeams.equippedId();
      if (!costumeSelectedId || !MG.CostumeTeams.teamById(costumeSelectedId)) costumeSelectedId = equippedId || MG.CostumeTeams.teams()[0].id;
      var en = I18N.lang === 'en';
      var sel = MG.CostumeTeams.teamById(costumeSelectedId);
      var outfitHosts = new Map(Array.from(body.querySelectorAll('[data-inv-outfit]'), function (host) { return [host.dataset.invOutfit, host]; }));
      var cards = MG.CostumeTeams.teams().map(function (t) {
        var owned = MG.CostumeTeams.owns(t.id);
        return '<div class="ks-card cs-card' + (t.id === costumeSelectedId ? ' is-sel' : '') + (owned ? '' : ' is-locked') + '" data-cs-pick="' + t.id + '" data-team="' + t.id + '">' +
          '<span class="cs-card-char"><span class="cs-outfit" data-inv-outfit="' + t.preview + '" data-costume-label="' + (en ? t.nameEn : t.nameKo) + ' 3D"></span></span>' +
          '<button type="button" class="ks-equip ks-press ws-action-frame inv-action-frame' + (owned && t.id === equippedId ? ' is-on' : '') + '" data-cs-equip="' + t.id + '"><span></span></button></div>';
      }).join('');
      body.innerHTML = '<div class="ks-mount"><div class="ks-stage cs-stage">' +
        '<div class="ks-name"></div>' +
        '<div class="ks-case' + (costumeDrop ? ' is-drop-wait' : '') + '"><div class="cs-ceil"></div><div class="cs-clip"><div class="cs-hero"><span class="cs-hero-img" data-team="' + sel.id + '" data-costume-label="' + (en ? sel.nameEn : sel.nameKo) + ' 3D"></span></div></div></div>' +
        '<div class="ks-slotpanel cs-info"><div class="ks-slot-pill"><span class="cs-team"></span></div>' +
          '<div class="cs-effect">' + costumeEffectIcon(sel.id) + '<span class="cs-effect-txt"></span></div>' +
          '<div class="cs-acquire"></div></div>' +
        '<div class="ks-cards">' + cards + '</div></div></div>';
      var stage = body.querySelector('.ks-stage');
      stage.querySelectorAll('[data-inv-outfit]').forEach(function (host) {
        var existing = outfitHosts.get(host.dataset.invOutfit);
        if (existing) {
          existing.dataset.costumeLabel = host.dataset.costumeLabel;
          host.replaceWith(existing);
        }
      });
      stage.querySelector('.ks-name').textContent = en ? 'Costume' : '코스튬';
      stage.querySelector('.cs-team').textContent = en ? sel.nameEn : sel.nameKo;
      stage.querySelector('.cs-effect-txt').innerHTML = '';
      stage.querySelector('.cs-effect-txt').appendChild(document.createTextNode(MG.CostumeTeams.effectLabel(sel.id)));
      var v = document.createElement('b'); v.textContent = MG.CostumeTeams.formatEffectValue(sel.id); stage.querySelector('.cs-effect-txt').appendChild(v);
      stage.querySelector('.cs-acquire').textContent = T('mole.cos.acquireLine');
      addEffectGuide(stage, 'costume');
      stage.querySelectorAll('.cs-card').forEach(function (c) {
        var t = MG.CostumeTeams.teamById(c.getAttribute('data-cs-pick'));
        var owned = MG.CostumeTeams.owns(t.id), isOn = owned && t.id === equippedId;
        var b = c.querySelector('.ks-equip');
        b.querySelector('span').textContent = !owned ? T('mole.cos.notOwned') : (isOn ? T('mole.cos.equipped') : (en ? 'Equip' : '착용'));
        if (!owned || locked) b.classList.add('is-off'); // 사용자(V2238 C): 착용 중도 눌러서 해제 가능
        c.addEventListener('click', function (e) {
          if (!owned) return; // 사용자: 미보유 팀은 눌러도 위 진열장 안 바뀜(떨어지는 연출도 없음)
          var change = costumeSelectedId !== t.id;
          if (e.target.closest('[data-cs-equip]') && owned && isOn && !locked) { MG.CostumeTeams.unequip(); renderCostumes(); return; } // 한 번 더 누르면 미착용
          if (e.target.closest('[data-cs-equip]') && owned && !isOn && !locked) { MG.CostumeTeams.equip(t.id); costumeSelectedId = t.id; costumeDrop = change; renderCostumes(); return; }
          if (change) { costumeSelectedId = t.id; costumeDrop = true; renderCostumes(); }
        });
      });
      stage.querySelectorAll('.ks-press').forEach(function (b) {
        b.addEventListener('pointerdown', function () { if (!b.classList.contains('is-off')) b.classList.add('is-down'); });
        ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { b.addEventListener(ev, function () { b.classList.remove('is-down'); }); });
      });
      fitSkillStage();
      var drop = costumeDrop;
      costumeDrop = false;
      var heroReady = MG.CostumeModels?.create(stage.querySelector('.cs-hero-img'), sel.preview);
      /* V2248 C 사용자: 처음 보는 코스튬은 떨어지는 연출이 빈 진열장으로 끝나고 두더지가 한참 뒤 나타남 → 3D 준비된 뒤 떨어짐(최대 3초) */
      if (drop) {
        var startDrop = function () { var c = stage.querySelector('.ks-case'); if (c && c.classList.contains('is-drop-wait')) { c.classList.remove('is-drop-wait'); void c.offsetWidth; c.classList.add('is-drop'); } };
        Promise.resolve(heroReady).then(startDrop, startDrop); setTimeout(startDrop, 3000);
      }
      MG.CostumeModels?.attachOutfits(stage);
      renderOwnedGrid();
    }

    // V1403 C 사용자: 스킬 탭 전면 개편(시안 1번 정사각) — 무기 화면 큰 테두리 그대로, 안쪽만 새 UI.
    // 위 = 장착 무기 진열장 + 스킬 슬롯(무기별 1·1·2개), 아래 = 스킬 카드 3장(실드·타겟팅·AI).
    // 그림 에셋엔 글자 없음(글자는 코드). 버튼은 누르면 바로 깊숙이 들어가는 효과(.ks-press).
    var KS = 'assets/inventory/skill-v1403/';
    function renderSkills() {
      var locked = !!(opts.gameInProgress && opts.gameInProgress());
      // 사용자: 스킬 탭 무기 = 무기 화면에서 보고 있던 무기(세트). 무기 화면을 안 거쳤으면 장착 무기.
      var weaponId = (WEAPONS[pageIdx] || {}).id || equipped();
      var weapon = WEAPONS.filter(function (w) { return w.id === weaponId; })[0];
      var nSlots = MG.Skills.slotsFor(weaponId).active;
      var lo = MG.Skills.loadoutFor(weaponId).activeSkills;
      var en = I18N.lang === 'en';
      // 사용자: 스킬 탭 무기 = 무기 화면 무기와 세트(같은 연출·빛·바닥 그림자), 조금 작게.
      var a = weapon ? WEAPON_ART[weapon.id] : null;
      var skillScale = weapon ? (weapon.id==='alipunch'?Math.min(440/a[0],490/a[1])*.62*STONE_SKILL_SCALE:Math.min(440/a[0],360/a[1])*(weapon.id==='cannon'?1.05:1)*.9) : 1;
      var thumb = weapon ? '<div class="iw-page ks-wpage" data-weapon="' + weapon.id + '" data-grade="' + weapon.rarity + '" style="--iw-weapon-scale:' + skillScale.toFixed(3) + '"><div class="iw-weapon"><div class="iw-preview-unit" style="--iw-weapon-scale:' + skillScale.toFixed(3) + '"><div class="iw-float">' + weaponThumbHtml(weapon, true) + '</div></div></div></div>' : '';
      var slotsHtml = '';
      for (var i = 0; i < Math.max(nSlots, 1); i++) {
        var sid = lo[i], sk = sid ? MG.Skills.skillById(sid) : null;
        slotsHtml += '<button type="button" class="ks-slot ks-press' + (nSlots ? '' : ' is-off') + '" data-ks-slot="' + (sid || '') + '">' +
          (sk ? '<img class="ks-slot-ico" alt="" src="' + sk.icon + '">' : '') + '</button>';
      }
      var cards = MG.Skills.SKILLS.map(function (sk) {
        var on = lo.indexOf(sk.id) > -1;
        return '<div class="ks-card"><img class="ks-card-ico" alt="" src="' + sk.icon + '">' +
          '<b class="ks-card-name"></b><span class="ks-card-desc"></span>' +
          '<button type="button" class="ks-equip ks-press ws-action-frame inv-action-frame' + (on ? ' is-on' : '') + '" data-ks-equip="' + sk.id + '"><span></span></button></div>';
      }).join('');
      body.innerHTML = '<div class="ks-mount"><div class="ks-stage" data-slots="' + nSlots + '">' +
        '<div class="ks-name"></div>' +
        '<div class="ks-case">' + thumb + '</div>' +
        '<div class="ks-slotpanel"><div class="ks-slot-pill"><span></span></div><div class="ks-slots">' + slotsHtml + '</div></div>' +
        '<div class="ks-cards">' + cards + '</div></div></div>';
      var stage = body.querySelector('.ks-stage');
      stage.querySelector('.ks-name').textContent = weapon ? nameOf(weapon) : '';
      stage.querySelector('.ks-slot-pill span').textContent = T('mole.guide.skillSlots');
      addEffectGuide(stage, 'skill');
      stage.querySelectorAll('.ks-card').forEach(function (c, k) {
        var sk = MG.Skills.SKILLS[k];
        c.querySelector('.ks-card-name').textContent = en ? sk.nameEn : sk.nameKo;
        c.querySelector('.ks-card-desc').textContent = en ? sk.descEn : sk.descKo;
        var button = c.querySelector('.ks-equip');
        var pending = !MG.Skills.available(sk.id);
        button.disabled = pending || locked || !nSlots || !MG.ItemInventory.owns('weapon', weaponId) || MG.Skills.getQuantity(sk.id) <= 0;
        button.querySelector('span').textContent = T(lo.indexOf(sk.id) > -1 ? 'mole.inv.equipped' : 'mole.inv.equip');
      });
      function toggle(id) {
        if (!id || locked || !nSlots) return;
        if (MG.Skills.toggleEquip(weaponId, id, false).ok) renderSkills();
      }
      stage.querySelectorAll('[data-ks-equip]').forEach(function (b) { b.addEventListener('click', function () { toggle(b.getAttribute('data-ks-equip')); }); });
      stage.querySelectorAll('[data-ks-slot]').forEach(function (b) { b.addEventListener('click', function () { toggle(b.getAttribute('data-ks-slot')); }); });
      // 누르는 순간 바로 눌림(폰에서 :active 가 늦게 붙는 경우 대비)
      stage.querySelectorAll('.ks-press').forEach(function (b) {
        b.addEventListener('pointerdown', function () { b.classList.add('is-down'); });
        ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { b.addEventListener(ev, function () { b.classList.remove('is-down'); }); });
      });
      fitSkillStage();
      renderOwnedGrid();
    }
    function fitSkillStage() {
      var mount = body.querySelector('.ks-mount');
      // The selected costume card's yellow outline extends 7 stage pixels past the card.
      var bounds = active === 'costume' ? [109, 1169, 166, 1119] : [118, 1160, 166, 1108];
      if (!fitStage(mount, '--ks-scale', bounds)) return;
      var ctx = document.createElement('canvas').getContext('2d');
      mount.querySelectorAll('.ks-card-desc').forEach(function (label) {
        label.style.fontSize = '30px'; ctx.font = getComputedStyle(label).font;
        var textWidth = ctx.measureText(label.textContent).width;
        label.style.fontSize = Math.min(30, 30 * label.clientWidth / Math.max(1, textWidth)) + 'px';
      });
      mount.querySelectorAll('.cs-stage .cs-effect-txt').forEach(function (label) {
        label.style.fontSize = '37px'; ctx.font = getComputedStyle(label).font;
        var textWidth = ctx.measureText(label.textContent).width;
        label.style.fontSize = Math.min(37, 37 * Math.max(1, label.clientWidth - 10) / Math.max(1, textWidth)) + 'px';
      });
      mount.querySelectorAll('.ks-slot-pill.inv-title-frame').forEach(function (label) {
        var max = 50;
        label.style.fontSize = max + 'px'; ctx.font = getComputedStyle(label).font;
        label.style.fontSize = Math.min(max, max * Math.max(1, label.clientWidth - 24) / Math.max(1, ctx.measureText(label.textContent).width)) + 'px';
      });
    }
    function resizeStage() {
      syncPopupScale();
      requestAnimationFrame(function () { if (active === 'weapon') fitLefts(); else fitSkillStage(); fitOwnedLabels(); });
    }
    if (root.ResizeObserver) new root.ResizeObserver(resizeStage).observe(body);
    else root.addEventListener('resize', resizeStage);

    function renderTabs() {
      tabsEl.innerHTML = '';
      TABS.forEach(function (t) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'ws-action-frame';
        b.setAttribute('aria-label', T(t.i18n));
        b.setAttribute('aria-pressed', String(t.id === active));
        b.innerHTML = '<span class="inventory-tab-icon" aria-hidden="true">' + t.icon + '</span>';
        b.addEventListener('click', function () {
          // 사용자: 무기↔스킬 탭은 같은 무기로 세트 — 그 사이 전환은 보던 무기(pageIdx) 유지
          var keepWeapon = (active === 'weapon' || active === 'skill') && (t.id === 'weapon' || t.id === 'skill');
          if (t.id === 'costume' && active !== 'costume') costumeDrop = true; // V2262 C 사용자: 코스튬 탭으로 오면 두더지가 바로 위에서 떨어짐
          active = t.id; if (!keepWeapon) pageIdx = equippedIdx(); activePage = 0; passivePage = 0;
          paint();
          tabsEl.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
        });
        tabsEl.appendChild(b);
      });
    }

    function paint() {
      syncPopupScale();
      el.querySelector('.inventory-owned-head').appendChild(upgrade);
      closeWeaponHelp();
      el.setAttribute('data-tab', active); // v991: 코스튬 UI 2차 — 탭별 배경(CSS)
      renderTabs();
      // v860: 무기 탭에서 넘어올 때 등급 창 색(data-rar)이 남아 코스튬·사진관 배경을 덮던 버그 — 탭 바뀌면 항상 초기화
      var rbox = el.querySelector('.inv-cards-box'); if (rbox) rbox.setAttribute('data-rar', '');
      var tab = TABS.filter(function (t) { return t.id === active; })[0];
      if (tab) bannerTxtEl.textContent = T(tab.banner);
      headEl.style.display = active === 'weapon' ? '' : 'none';
      // 코스튬 탭은 상단 안내 박스를 통째로 없앤다(사용자 지정, 2026-09-25).
      // 사용자 지정(2026-09-26): 스킬 탭도 코스튬 탭처럼 상단 안내 배너 삭제 —
      // "어떤 스킬을 장착할까요? 박스 삭제해 필요없네" + 그만큼 전체파란박스가 위로 올라옴.
      if (bannerEl) bannerEl.style.display = (active === 'costume' || active === 'skill') ? 'none' : '';
      // 몰리그 전광판은 코스튬 탭에서만, 전체파란박스 밖(화면 최상단)에 표시.
      if (cosLogoEl) cosLogoEl.hidden = true; // V1405 C: 코스튬 탭 개편 — MOLE LEAGUE 간판 안 씀
      wSignEl.hidden = active !== 'weapon';
      if (active === 'weapon') {
        renderWeapons();
      } else if (active === 'costume') {
        dotsEl.innerHTML = '';
        renderCostumes();
      } else if (active === 'skill') {
        dotsEl.innerHTML = '';
        renderSkills();
      } else {
        dotsEl.innerHTML = '';
        body.innerHTML = '<p class="inv-soon">' + T('mole.inv.soon') + '</p>';
      }
    }

    // V1415 C 사용자: 제작소 강화 수치(+N)와 강화 Glow 를 무기·스킬·코스튬 화면에 표시, 사진관은 Glow 만(수치 없음).
    // 각 화면이 다시 그려질 때마다(body 내용 바뀜) 붙인다. Glow 색 = 제작소와 같은 단계별 색.
    function decorateEnh() {
      var WS = MG.Workshop; if (!WS || !WS.levelOf) return;
      function put(host, glowEl, lv, badge) {
        var c = WS.GLOW[lv] || '';
        glowEl.classList.toggle('has-enh', lv > 0);
        if (lv > 0) glowEl.style.setProperty('--enh', c); else glowEl.style.removeProperty('--enh');
        var b = host.querySelector(':scope > .enh-lv');
        if (!badge || lv <= 0) { if (b) b.remove(); return; } // V1428 C 사용자: +0 은 안 보이게
        if (!b) { b = document.createElement('b'); b.className = 'enh-lv'; host.appendChild(b); }
        b.textContent = '+' + lv;
      }
      body.querySelectorAll('.iw-page[data-weapon]').forEach(function (pg) {
        var wid = pg.getAttribute('data-weapon'); if (wid === 'hammer') return; // 사용자: 뿅망치는 강화 없음(수치·Glow 안 붙임)
        var u = pg.querySelector('.iw-preview-unit'); if (u) put(pg, u, WS.levelOf('weapon', wid), true);
      });
      body.querySelectorAll('.cs-card[data-team]').forEach(function (cd) {
        var ch = cd.querySelector('.cs-card-char'); if (ch) put(cd, ch, WS.levelOf('costume', cd.getAttribute('data-team')), true);
      });
      var hero = body.querySelector('.cs-hero-img[data-team]');
      if (hero) put(hero.closest('.ks-case'), hero, WS.levelOf('costume', hero.getAttribute('data-team')), true);
    }
    new MutationObserver(function () { requestAnimationFrame(decorateEnh); }).observe(body, { childList: true });
    var weaponRefreshFrame = 0;
    function queueWeaponRefresh() {
      if (weaponRefreshFrame) return;
      weaponRefreshFrame = requestAnimationFrame(function () {
        weaponRefreshFrame = 0;
        if (el.hidden) return;
        if (MG.WeaponModels && MG.WeaponModels.refreshWithin) MG.WeaponModels.refreshWithin(body);
        var page = body.querySelector('.iw-pages > .iw-page[data-weapon="' + ((WEAPONS[pageIdx] || {}).id || '') + '"]');
        var stage = body.querySelector('.iw-stage');
        if (stage && page) {
          stage.dataset.displayWeapon = page.dataset.weapon;
          ['--iw-floor-x','--iw-floor-width','--iw-floor-opacity'].forEach(function (key) {
            var value = page.style.getPropertyValue(key);
            if (value) stage.style.setProperty(key, value); else stage.style.removeProperty(key);
          });
        }
        queueKingShadows();
      });
    }
    function updateModelShadow(host, frame) {
      var page = host.closest('.iw-page');
      if (!page || !host.isConnected) return;
      var unit = page.querySelector('.iw-preview-unit');
      if (!unit) return;
      var scale = parseFloat(unit.style.getPropertyValue('--iw-weapon-scale')) || 1;
      var art = WEAPON_ART[host.dataset.modelWeapon];
      var center = page.clientWidth / 2 + (art[2] + ((frame.left + frame.right) / 2 - .5) * 120) * scale;
      var width = Math.max(70, Math.min(page.clientWidth * .8, (frame.right - frame.left) * 120 * scale * .75));
      var opacity = Math.max(.25, Math.min(.65, .5 - frame.hop * 4 + frame.recoil * .1));
      // A turning hammer must not drag its floor shadow with the enclosing 3D box.
      // Keep the cannon and the weapon-tab hammer's existing projection unchanged.
      if (host.dataset.modelWeapon === 'goldhammer' ||
          (host.dataset.modelWeapon === 'hammer' && page.classList.contains('ks-wpage'))) {
        center = page.clientWidth / 2 + art[2] * scale;
        width = art[0] * scale * .75 * (1 - frame.hop * 8);
        opacity = .5 - frame.hop * 5;
      }
      page.style.setProperty('--iw-floor-x', center + 'px');
      page.style.setProperty('--iw-floor-width', width + 'px');
      page.style.setProperty('--iw-floor-opacity', opacity);
      var target = page.classList.contains('ks-wpage') ? page.closest('.ks-case') :
        (WEAPONS[pageIdx] || {}).id === page.dataset.weapon ? page.closest('.iw-stage') : null;
      if (!target) return;
      target.style.setProperty('--iw-floor-x', (page.classList.contains('ks-wpage') ? page.offsetLeft + center : center) + 'px');
      target.style.setProperty('--iw-floor-width', width + 'px');
      target.style.setProperty('--iw-floor-opacity', opacity);
      if (!page.classList.contains('ks-wpage')) target.dataset.displayWeapon = page.dataset.weapon;
    }
    var kingShadowFrame = 0, kingShadowLast = 0;
    function syncKingShadows(time) {
      kingShadowFrame = 0;
      var page = active === 'skill' ? body.querySelector('.ks-wpage[data-weapon="alipunch"]') :
        active === 'weapon' && (WEAPONS[pageIdx] || {}).id === 'alipunch' ? body.querySelector('.iw-pages > .iw-page[data-weapon="alipunch"]') : null;
      var target = page && page.closest('.ks-case,.iw-stage');
      body.querySelectorAll('.inv-king-floor-host').forEach(function (old) {
        if (old === target && !el.hidden) return;
        old.classList.remove('inv-king-floor-host');
        var floor = old.querySelector(':scope > .inv-king-floor');
        if (floor) floor.remove();
      });
      if (!target || el.hidden) return;
      kingShadowFrame = requestAnimationFrame(syncKingShadows);
      if (time - kingShadowLast < 1000 / 24) return;
      kingShadowLast = time;
      var rect = target.getBoundingClientRect(), displayScale = rect.width / target.offsetWidth;
      var unit = page.querySelector('.iw-preview-unit'), unitRect = unit.getBoundingClientRect();
      if (!displayScale || !unitRect.width) return;
      var floor = target.querySelector(':scope > .inv-king-floor');
      if (!floor) {
        floor = document.createElement('div'); floor.className = 'inv-king-floor';
        floor.setAttribute('aria-hidden', 'true'); floor.innerHTML = '<i></i><i></i>';
        target.appendChild(floor); target.classList.add('inv-king-floor-host');
      }
      // Sample the rendered gloves: weapon jabs (2.8s) and skill bumps (4s)
      // retain their own clocks, easing, rotation, mirroring and floating motion.
      var gloves = Array.from(page.querySelectorAll('.inv-thumb--pair > .king-glove'));
      var weaponFloor = !page.classList.contains('ks-wpage');
      var floorOffset = 0;
      if (weaponFloor && gloves.length) {
        var gloveCenter = gloves.reduce(function (sum, glove) {
          var bounds = glove.getBoundingClientRect();
          return sum + (bounds.left + bounds.width / 2 - rect.left) / displayScale;
        }, 0) / gloves.length;
        floorOffset = 383 - gloveCenter;
      }
      gloves.forEach(function (glove, index) {
        var bounds = glove.getBoundingClientRect(), shadow = floor.children[index];
        var unitScale = unitRect.width / unit.offsetWidth;
        var baseline = unitRect.top + unitRect.height / 2;
        var lift = Math.max(0, (baseline - (bounds.top + bounds.height / 2)) / Math.max(unitScale, .01));
        var center = (bounds.left + bounds.width / 2 - rect.left) / displayScale + floorOffset - floor.offsetLeft;
        var width = bounds.width / displayScale * .72 * Math.max(.65, 1 - lift / 140);
        center = Math.max(0, Math.min(floor.clientWidth, center));
        width = Math.min(width, Math.max(0, 2 * Math.min(center, floor.clientWidth - center)));
        shadow.style.left = center + 'px';
        shadow.style.width = width + 'px';
        shadow.style.opacity = Math.max(.25, .5 - lift / 180);
      });
    }
    function queueKingShadows() {
      if (!kingShadowFrame) kingShadowFrame = requestAnimationFrame(syncKingShadows);
    }
    function attachWeaponModels() {
      if (!MG.WeaponModels) return;
      MG.WeaponModels.attachGloves?.(body);
      body.querySelectorAll('[data-model-weapon]:not([data-model-mounted])').forEach(function (host) {
        var page = host.closest('.iw-page'), art=WEAPON_ART[host.dataset.modelWeapon];
        if (!page || !art || !host.isConnected) return;
        host.dataset.modelMounted = 'true';
        page.classList.add('iw-model-page');
        host.style.transform='translate('+art[2]+'px,'+art[3]+'px)';
        MG.WeaponModels.create(host, host.dataset.modelWeapon, {
          motion:'inventory', onFrame:function (frame) { updateModelShadow(host, frame); }
        });
      });
      queueWeaponRefresh();
      queueKingShadows();
    }
    new MutationObserver(attachWeaponModels).observe(body, {childList:true,subtree:true});

    // V1409 C 사용자: 무기·스킬 화면 골드 묠니르도 5초마다 파란 번개(GPT 6장, 0.72초) + 그동안 뒤 색 그림자도 파란색(사용자).
    var ZAP = [1, 2, 3, 4, 5, 6].map(function (n) { return 'assets/workshop/ham-gold-zap' + n + '-v1409.webp'; });
    var zapKeep = [];
    setInterval(function () {
      if (el.hidden || (active !== 'weapon' && active !== 'skill')) return;
      if (!MG.Workshop || MG.Workshop.weaponLevel('goldhammer') <= 0) return;
      var sprites = Array.from(el.querySelectorAll('.iw-page[data-weapon="goldhammer"] img[src*="goldpaw-v1382"]')).filter(function (img) { return !img.closest('.inv-weapon-model'); });
      if (!sprites.length) return;
      if (!zapKeep.length) ZAP.forEach(function (u) { var i = new Image(); i.src = u; zapKeep.push(i); });
      // The WebGL preview owns its own lightning; never pulse its hidden sprite/backlight.
      sprites.forEach(function (img) {
        if (img._zap) return;
        var page = img.closest('.iw-page'), orig = img.getAttribute('src'), k = 0; img._zap = true; page.classList.add('is-zap');
        (function step() {
          if (k >= 9 || !img.isConnected) { img.src = orig; img._zap = false; page.classList.remove('is-zap'); return; }
          img.src = ZAP[k % ZAP.length]; k++; setTimeout(step, 80);
        })();
      });
    }, 5000);
    return { show: function () {
      active = 'weapon'; pageIdx = equippedIdx(); costumeSelectedId = null; activePage = 0; passivePage = 0;
      paint();
      var firstCostume = MG.CostumeTeams.teamById(MG.CostumeTeams.equippedId()) || MG.CostumeTeams.teams()[0]; // V2262 C: 코스튬 두더지 3D 를 미리 받아 둠
      MG.WeaponModels?.loadModel?.(firstCostume.preview + '-worn')?.catch?.(function () {});
    }, refresh: paint };
  }

  var api = { create: create };
  if (root) { root.MoleGame = root.MoleGame || {}; root.MoleGame.InventoryScreen = api; }
})(typeof window !== 'undefined' ? window : null);
