(function (root) {
  'use strict';
  // 챕터 진행/해금 (설계 2026-09-04).
  //  - 축: 챕터(콘텐츠 1~3) × 라이트(힌트 on/dim/off).
  //  - 라이트 3종은 처음부터 다 선택 가능. 챕터는 라이트별로 각각 순차 해금:
  //    (챕터N, 라이트L) 클리어 → (챕터N+1, 라이트L) 열림.
  //  - 완주하고 타겟을 아마추어 97%·노말 95%·프로 90% 이상 잡으면 클리어(V2321 C 사용자), 모두 잡으면 퍼펙트.
  //  - 저장: localStorage 'mole.progress' = { "c<ch>-<light>": { cleared, best } }
  //  - 현재 검토 빌드는 전 난이도/라운드 개방. 기록을 클리어로 조작하지 않는다.
  //    개발용 mole.unlockAll='0'으로 순차 해금을 재현, '1'로 강제 개방.

  var K = 'mole.progress';
  var LIGHTS = ['easy', 'mid', 'legend']; // = ON / DIM / OFF
  var MAX_CHAPTER = 8;
  var CLEAR_PERCENT = { easy: 97, mid: 95, legend: 90 };
  function clearPercent(light) { return CLEAR_PERCENT[light] || CLEAR_PERCENT.easy; }
  var REVIEW_UNLOCK_ALL = false; // 검토용 전체 개방 — 해제(사용자 지정 V1312 C).
  // 챕터 진행(전체 챕터 기획서 2026-09-14): 1~3 = 9홀/5라운드(뿅망치 전용) 튜토리얼,
  // 4~10 = 16홀/10라운드 본편(빼꼼→동물→폭탄→모자(4타)→타겟전환→반격 순 난이도 추가).

  function ls() { return (typeof localStorage !== 'undefined') ? localStorage : null; }
  function key(ch, light) { return 'c' + ch + '-' + light; }

  function all() {
    try { return JSON.parse(ls().getItem(K)) || {}; } catch (e) { return {}; }
  }
  function save(obj) { if (ls()) ls().setItem(K, JSON.stringify(obj)); }

  function get(ch, light) {
    var rec = all()[key(ch, light)];
    return { cleared: !!(rec && rec.cleared), best: (rec && rec.best) || 0 };
  }

  function unlockAll() {
    try {
      var flag = ls() && ls().getItem('mole.unlockAll');
      return flag === '1' || (flag !== '0' && REVIEW_UNLOCK_ALL);
    } catch (e) { return REVIEW_UNLOCK_ALL; }
  }

  // 1~upTo 라운드를 모두 클리어했는지. 해금은 반드시 차례대로 깬 경우만 — 전체 해금(검토용) 때 순서를
  // 건너뛰어 남은 클리어 기록(예: 노말 8만 클리어)으로 다음 난이도·라운드가 열리던 버그 수정(V1314 C).
  function chainCleared(upTo, light) {
    for (var c = 1; c <= upTo; c++) if (!get(c, light).cleared) return false;
    return true;
  }

  // 난이도 해금(라운드 선택 맵 명세 v763): Amateur 항상 / Normal = Amateur 라운드1~8 클리어 /
  // Pro = Normal 라운드1~8 클리어. 해금된 난이도끼리는 자유 이동.
  // V2162 C 사용자: 다음 모드 = 8라운드 + 그 모드 보스까지 이겨야 열림. 이미 들어가 본 모드(기록 있음)는 그대로 열어 둠
  function bossDone(light) { var OG = root && root.MoleGame && root.MoleGame.OrderGame; return !OG || !OG.nextBoss(light); }
  function played(light) { var a = all(); for (var k in a) if (k.slice(-light.length - 1) === '-' + light) return true; return false; }
  function isLightUnlocked(light) {
    if (LIGHTS.indexOf(light) < 0) return false;
    if (unlockAll() || light === 'easy') return true;
    if (light === 'mid') return chainCleared(MAX_CHAPTER, 'easy') && (bossDone('easy') || played('mid'));
    if (light === 'legend') return chainCleared(MAX_CHAPTER, 'easy') && chainCleared(MAX_CHAPTER, 'mid') && (bossDone('mid') || played('legend'));
    return false;
  }

  function isUnlocked(ch, light) {
    if (ch < 1 || ch > MAX_CHAPTER) return false;
    if (!isLightUnlocked(light)) return false;
    if (unlockAll() || ch === 1) return true;
    return chainCleared(ch - 1, light);
  }

  // 그 라이트에서 열려 있는 가장 높은 챕터 (시작 버튼이 플레이할 챕터).
  function maxChapterFor(light) {
    var n = 1;
    while (n < MAX_CHAPTER && isUnlocked(n + 1, light)) n++;
    return n;
  }

  // Called after recording a successful round. Move exactly one step, including
  // Amateur 8 -> Normal 1 and Normal 8 -> Pro 1; never skip locked progression.
  function nextRound(ch, light) {
    if (ch < MAX_CHAPTER) return isUnlocked(ch + 1, light) ? { chapter:ch + 1, light:light } : null;
    var index = LIGHTS.indexOf(light), next = LIGHTS[index + 1];
    return ch === MAX_CHAPTER && next && isUnlocked(1, next) ? {chapter:1, light:next} : null;
  }

  // 라운드 결과를 기록하고 이미 열린 라운드와 최고 점수는 보존한다.
  function record(ch, light, score, { completed, targetCounts } = {}) {
    var obj = all();
    var k = key(ch, light);
    var rec = obj[k] || { cleared: false, best: 0 };
    var wasCleared = rec.cleared;
    if (score > rec.best) rec.best = score;
    var countedRound = completed === true && !!targetCounts && targetCounts.spawned > 0;
    var passed = countedRound && targetCounts.caught >= Math.ceil(targetCounts.spawned * clearPercent(light) / 100);
    var perfect = countedRound && targetCounts.caught === targetCounts.spawned;
    if (passed) rec.cleared = true;
    obj[k] = rec;
    save(obj);
    return {
      best: rec.best,
      passed: passed,
      perfect: perfect,
      newClear: passed && !wasCleared,
      unlockedNext: passed && !wasCleared && ch < MAX_CHAPTER
    };
  }

  var api = {
    LIGHTS: LIGHTS, MAX_CHAPTER: MAX_CHAPTER, clearPercent: clearPercent,
    key: key, get: get, isUnlocked: isUnlocked, isLightUnlocked: isLightUnlocked, maxChapterFor: maxChapterFor,
    record: record, nextRound:nextRound
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = { Progress: api };
  if (root) { root.MoleGame = root.MoleGame || {}; root.MoleGame.Progress = api; }
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
