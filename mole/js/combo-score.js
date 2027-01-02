(function (root) {
  'use strict';

  // 기획서 §12 콤보 점수표: 임의 변경 금지.
  function comboToPoints(combo) {
    if (combo <= 0) return 0;
    if (combo === 1) return 100;
    if (combo === 2) return 120;
    if (combo === 3) return 140;
    if (combo === 4) return 160;
    return 200; // 5콤보 이상
  }

  function create() {
    let combo = 0;
    let score = 0;
    let mult = 1; // 난이도(라이트 ON/DIM/OFF)·피버타임 점수 배율 — game.js 가 매 타격 전 설정.
    let maxCombo = 0, kills = 0; // v894: 퀘스트·업적용(한 판 최고 콤보, 처치 수)

    // 배율은 §12 점수표 위에 곱해진다 (사용자 요청: 라이트 DIM ×1.2 / OFF ×2.0, 피버 ×1.5 / ×3.0).
    function setMult(m) { mult = (typeof m === 'number' && m > 0) ? m : 1; }

    function onMoleHit(countKill) {
      combo += 1; if (countKill !== false) kills += 1; if (combo > maxCombo) maxCombo = combo;
      score += Math.round(comboToPoints(combo) * mult);
    }

    // 저글(더블) 보너스 — 콤보 카운트는 +1 (목숨 보너스 유지) 이지만 점수는 작은 고정값만.
    // 콤보 점수표(최대 200)를 쓰면 두더지 1마리가 사실상 2배가 돼 너무 커서(사용자 지적).
    function onJuggle(bonus) {
      combo += 1; if (combo > maxCombo) maxCombo = combo;
      score += Math.round((bonus || 0) * mult);
    }

    function addBonus(points) { score += Math.round(points); } // V2353 C 피버 보스 처치 = 피버 점수 두 배(콤보는 그대로)

    function onObstacleHit() {
      combo = 0;
    }

    function restoreCombo(previousCombo) {
      combo = previousCombo;
    }

    function isMaxCombo() {
      return combo >= 5;
    }

    return {
      onMoleHit,
      onJuggle,
      addBonus,
      onObstacleHit,
      restoreCombo,
      isMaxCombo,
      setMult,
      get combo() { return combo; },
      get maxCombo() { return maxCombo; },
      get kills() { return kills; },
      get score() { return score; },
      get mult() { return mult; }
    };
  }

  // 기획서 §15: 클리어 시 남은 목숨 기준 별 등급 (Claude 결정치, 사용자 확정).
  function computeStars(remainingLives, maxLives) {
    const lost = maxLives - remainingLives;
    if (lost <= 0) return 3;
    if (lost === 1) return 2;
    return 1;
  }

  const api = { create, comboToPoints, computeStars };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) { root.MoleGame = root.MoleGame || {}; root.MoleGame.ComboScore = api; }
})(typeof window !== 'undefined' ? window : null);
