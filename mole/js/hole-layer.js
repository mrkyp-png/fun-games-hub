(function (root) {
  'use strict';

  // #mole-hole-layer: 레벨 시작 시 4x4 격자로 구멍 그림 16개를 깔고, 게임이 끝날 때까지
  // 그대로 유지한다 (사용자 확정 — 칸을 완성해도 구멍은 사라지지 않는다).
  // 구멍은 두 겹: hole.png(뒤, pop 레이어 아래) + hole-front.png(앞턱, pop 레이어 위).
  // 두더지는 그 사이에서 들락날락 → 아랫몸이 구멍 모양대로 앞턱에 가려진다.

  const MS = root.MoleGame.MoleSprites;

  function create({ container, frontContainer, spawnPoints, season, gridSize = 3, tileOffset = 0, control = false }) {
    const clay = root.MoleGame.ClayRoundOne && root.MoleGame.ClayRoundOne.isActive();
    const backImgs = [];
    const frontImgs = [];
    const shadows = [];
    const cellsWithHoles = new Map();

    function place(parent, cls, sprite, sp, list) {
      const img = document.createElement('img');
      img.className = cls;
      img.alt = '';
      img.src = clay ? 'assets/clay-round1-local/' + (cls === 'mole-hole-front' ? 'hole-front.webp' : 'hole-back.webp') : MS.spriteUrl(sprite);
      img.style.left = (sp.x * 100) + '%';
      img.style.top = (sp.y * 100) + '%';
      if (cls === 'mole-hole-front') img.style.zIndex = 3 + Math.round(sp.y * 100) * 2; // 자기 줄 캐릭터 바로 앞(v1018)
      parent.appendChild(img);
      list.push(img);
    }

    function applySeason(s) {
      if (clay) return;
      const suffix = s ? '-' + s : '';
      backImgs.forEach((img) => { img.src = MS.spriteUrl('hole' + suffix); });
      frontImgs.forEach((img) => { img.src = MS.spriteUrl('hole-front' + suffix); });
    }

    // Nine independent assets/DOM cells, paired with the existing nine input buttons.
    const available = new Set(spawnPoints.map(sp => sp.regionId));
    const cells = clay ? Array.from({length:gridSize*gridSize}, (_,id) => ({regionId:id,row:Math.floor(id/gridSize),col:id%gridSize})) : [];
    if (clay) cells.forEach((sp) => {
      const cell = document.createElement('div');
      cell.className = 'checkerboard-cell';
      cell.dataset.region = String(sp.regionId);
      cell.dataset.boardTile = String(tileOffset + sp.regionId);
      cell.dataset.tileRole = control ? 'control' : 'target';
      cell.dataset.holeReserved = String(!available.has(sp.regionId));
      cell.dataset.checkerTone = (sp.row + sp.col + (control ? gridSize : 0)) % 2 ? 'dark' : 'light';
      cell.dataset.edgeTop = String(sp.row === 0);
      cell.dataset.edgeBottom = String(sp.row === gridSize - 1);
      cell.dataset.edgeLeft = String(sp.col === 0);
      cell.dataset.edgeRight = String(sp.col === gridSize - 1);
      const art = document.createElement('img');
      art.className = 'checkerboard-cell-art';
      art.alt = '';
      art.src = 'assets/arcade-v2290/hole.webp'; // V2290 C: 타일은 CSS(arcade-skin.css), 여기는 구멍만
      if (available.has(sp.regionId)) {
        cell.appendChild(art);
        cellsWithHoles.set(tileOffset + sp.regionId, cell);
      }
      cell.style.left = (sp.col * 100 / gridSize) + '%';
      cell.style.top = (sp.row * 100 / gridSize) + '%';
      container.appendChild(cell);
      backImgs.push(cell);
    });
    (clay ? [] : spawnPoints).forEach((sp) => {
      if (clay) {
        const shadow = document.createElement('i');
        shadow.className = 'clay-hole-shadow';
        shadow.style.left = (sp.x * 100) + '%';
        shadow.style.top = (sp.y * 100) + '%';
        shadow.setAttribute('aria-hidden', 'true');
        container.appendChild(shadow); shadows.push(shadow);
      }
      place(container, 'mole-hole', 'hole', sp, backImgs);
      place(frontContainer, 'mole-hole-front', 'hole-front', sp, frontImgs);
    });
    applySeason(season);

    // V2296 C 사용자: 구멍은 두더지가 있는 동안만 — 올라올 때 흙이 벌어져 열리고, 들어가면 닫혀 사라짐(모양은 cyber-skin.css)
    function setOpenHoles(regions) {
      cellsWithHoles.forEach((cell, id) => {
        const on = regions.has(id), was = cell.classList.contains('has-mole'); if (on === was) return;
        cell.classList.toggle('has-mole', on); cell.classList.toggle('mole-left', !on); // 닫히는 움직임은 한 번 열렸던 구멍만
      });
    }
    function setTargetRims(regions) {
      cellsWithHoles.forEach((cell, id) => cell.classList.toggle('is-hammer-target', regions.has(id)));
    }

    function clear() {
      backImgs.concat(frontImgs, shadows).forEach((img) => img.remove());
      backImgs.length = 0;
      frontImgs.length = 0;
      cellsWithHoles.clear();
    }

    // 피버타임 나이트 구멍(사용자 지정) — 보드 슬라이딩 시작 시 'night', 복귀 시작 시
    // 라운드 시즌으로 전환(game.js swapBoardPositions 에서 호출).
    return { clear, setSeason: applySeason, setTargetRims, setOpenHoles };
  }

  const api = { create };
  if (root) { root.MoleGame = root.MoleGame || {}; root.MoleGame.HoleLayer = api; }
})(typeof window !== 'undefined' ? window : null);
