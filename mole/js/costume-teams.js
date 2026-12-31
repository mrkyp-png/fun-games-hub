(function (root) {
  'use strict';
  // Three team costumes share their effect definitions across inventory, shop, workshop and game.
  var K_OWNED = 'mole.costume.owned';
  var K_EQUIPPED = 'mole.costume.equipped';
  var K_LEVEL = 'mole.costume.level.'; // + id

  // Keep the former team IDs for purchases, ownership, and enhancement levels.
  var TEAMS = [
    { id: 'blue_bears', nameKo: '타임 키퍼', nameEn: 'Time Keeper', effect: 'HOLD_TIME', preview: 'hold-time' },
    { id: 'mount_stars', nameKo: '세이프 찬스', nameEn: 'Safe Chance', effect: 'SAFE_CHANCE', preview: 'safe-chance' },
    { id: 'cloud_cups', nameKo: '연타 도장 사범', nameEn: 'Dojo Instructor', effect: 'DOUBLE_HIT', preview: 'double-hit' }
  ];

  var EFFECT_TYPE = 'HOLD_TIME';
  var BASE_EFFECT_VALUE = 0.05;
  var MAX_UPGRADE_LEVEL = 5;
  var DOUBLE_HIT_UPGRADE_STEP = 0.01; // 사용자(V2236 C): 연타 도장 사범도 강화하면 증가 — 단계당 +1%(세이프 찬스와 같음)
  var EFFECTS = {
    HOLD_TIME: { key: 'mole.cos.holdTime', base: BASE_EFFECT_VALUE, step: 0.02, unit: 'seconds' }, // V2249 C 사용자: 타임 키퍼 과함 → 전체 절반(기본 0.1→0.05, 단계 0.05→0.02, 최대 0.35→0.15)
    SAFE_CHANCE: { key: 'mole.cos.safeChance', base: 0.1, step: 0.01, unit: 'percent' },
    DOUBLE_HIT: { key: 'mole.cos.doubleHit', base: 0.1, step: DOUBLE_HIT_UPGRADE_STEP, unit: 'percent' }
  };

  function teams() { return TEAMS.slice(); }
  function teamById(id) { return TEAMS.filter(function (t) { return t.id === id; })[0] || null; }
  function previewArt(team, view) {
    var preview = team.preview === 'double-hit' ? 'double-hit-vest-v2241' : team.preview === 'hold-time' ? 'hold-time-v2242' : team.preview; // V2242 C 사용자: 타임 키퍼 붉은 망토 // V2240 C 사용자: 조끼형 도복(옛 도복 그림 삭제)
    if (view === 'worn') preview = { 'double-hit': 'double-hit-vest-v2321', 'hold-time': 'hold-time-v2321', 'safe-chance': 'safe-chance-v2321' }[team.preview]; // V2321 C 사용자: 입은 모습 = 광장과 같게(파마·토끼 모자·문어 모자)
    return 'assets/costume-preview/' + preview + '-' + view + '.png';
  }

  // Shop acquisition and workshop materials share ItemInventory; demo saves migrate once.
  function ownedIds() {
    var a;
    try { a = JSON.parse(localStorage.getItem(K_OWNED)); } catch (e) { a = null; }
    if (!Array.isArray(a)) a = [];
    return a.filter(function (id) { return !!teamById(id); }); // 삭제된 팀 저장값은 무시
  }
  function owns(id) { return root.MoleGame.ItemInventory.owns('costume', id); }

  // Purchasing unlocks the team; only an explicit equip action activates its effect.
  function equippedId() {
    var id = localStorage.getItem(K_EQUIPPED);
    if (!teamById(id)) return null;
    return owns(id) ? id : null;
  }
  function changed() { try { root.dispatchEvent(new CustomEvent('mole-costume-change')); } catch (e) {} } // 사용자(V2238 C): 착용·해제 즉시 광장 두더지 갈아입힘
  function equip(id) {
    if (!owns(id)) return false;
    localStorage.setItem(K_EQUIPPED, id);
    changed();
    return true;
  }
  function unequip() { localStorage.removeItem(K_EQUIPPED); changed(); } // 사용자: 착용 중을 한 번 더 누르면 미착용(기본 밀짚모자)

  // Preserve the existing stored level offset (+0 is stored as 1).
  function upgradeLevel(id) {
    var n = parseInt(localStorage.getItem(K_LEVEL + id), 10);
    return (n >= 1 && n <= MAX_UPGRADE_LEVEL + 1) ? n : 1;
  }
  function enhanceLevel(id) { return upgradeLevel(id) - 1; }
  function setEnhanceLevel(id, n) { localStorage.setItem(K_LEVEL + id, String(Math.max(0, Math.min(MAX_UPGRADE_LEVEL, n)) + 1)); }
  function effectInfo(id, level) {
    var team = teamById(id); if (!team) return null;
    var rule = EFFECTS[team.effect];
    var lv = level == null ? enhanceLevel(id) : Math.max(0, Math.min(MAX_UPGRADE_LEVEL, level));
    return { type: team.effect, key: rule.key, unit: rule.unit, base: rule.base, step: rule.step,
      level: lv, bonus: (rule.step || 0) * lv, value: rule.base + (rule.step || 0) * lv };
  }
  function effectValue(id) { var info = effectInfo(id); return info ? info.value : 0; }
  function effectLabel(id) { var info = effectInfo(id); return info ? root.FGH.I18N.t(info.key) : ''; }
  function formatEffectValue(id, level) {
    var info = effectInfo(id, level); if (!info) return '';
    return info.unit === 'percent' ? Math.round(info.value * 100) + '%' : '+' + info.value.toFixed(2).replace(/0$/, '') + (root.FGH.I18N.lang === 'en' ? 's' : '초');
  }
  function activeEffects() {
    var info = effectInfo(equippedId());
    return { holdTime: info && info.type === 'HOLD_TIME' ? info.value : 0,
      safeChance: info && info.type === 'SAFE_CHANCE' ? info.value : 0,
      doubleHitChance: info && info.type === 'DOUBLE_HIT' ? info.value : 0 };
  }

  // 현재 착용중인 코스튬의 효과값(초) — 없으면 0. 제작소 강화(§21~22)가 레벨을 올리면
  // 여기서 바로 반영된다(저장값만 읽으므로).
  function activeEffectValue() {
    return activeEffects().holdTime;
  }

  var api = {
    TEAMS: TEAMS, EFFECT_TYPE: EFFECT_TYPE, BASE_EFFECT_VALUE: BASE_EFFECT_VALUE, MAX_UPGRADE_LEVEL: MAX_UPGRADE_LEVEL,
    teams: teams, teamById: teamById, previewArt: previewArt, owns: owns, equippedId: equippedId, equip: equip, unequip: unequip,
    upgradeLevel: upgradeLevel, enhanceLevel: enhanceLevel, setEnhanceLevel: setEnhanceLevel, effectValue: effectValue, activeEffectValue: activeEffectValue,
    EFFECTS: EFFECTS, DOUBLE_HIT_UPGRADE_STEP: DOUBLE_HIT_UPGRADE_STEP, effectInfo: effectInfo, effectLabel: effectLabel, formatEffectValue: formatEffectValue, activeEffects: activeEffects
  };
  if (root) { root.MoleGame = root.MoleGame || {}; root.MoleGame.CostumeTeams = api; }
})(typeof window !== 'undefined' ? window : null);
