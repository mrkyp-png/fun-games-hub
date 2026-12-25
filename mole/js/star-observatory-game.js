(function (root) {
  'use strict';

  const KEY = 'mole.observatory.cards.v1';
  const DAILY_KEY = 'mole.observatory.daily.v1';
  const DAILY_LIMIT = 2;
  const SEASONS = [['봄', 'Spring'], ['여름', 'Summer'], ['가을', 'Autumn'], ['겨울', 'Winter']];
  const COLORS = [[.31, .70, 1], [.23, .83, .91], [.55, .55, 1], [.59, .82, 1]];
  const RARES = new Set('And Aql Aur Boo CMa Cen Cyg Gem Leo Lyr Ori Peg Per Sco Tau UMa UMi Vir'.split(' '));
  const SUPER_RARES = new Set('Cas Cru Ori Sco UMa UMi'.split(' '));
  const REWARD_BY_RANK = { N: 1, R: 2, SR: 3 };
  /* V2073 C: 별자리 연상 그림. a·b = [카드 별 번호(그리는 순서), 그림 속 그 별 x 비율, y 비율], ratio = 그림 가로/세로 */
  const FIGURE_ART = {
    Cep: { src: 'assets/home3d/constellations/cep-clay-v2073.webp', ratio: 697 / 505, a: [8, .27389, .08673], b: [0, .72353, .59327], flip: true },
    // V2147 C 사용자: SR 카드는 이미지젠 클레이 — 오리온(바이어 배치: 베텔게우스=오른 어깨, 리겔=왼발, 왼쪽 위=몽둥이, 오른쪽 줄=사자 가죽). 그림은 카드 별 그림판과 같은 768x624 → 별 위치 그대로
    Ori: { src: 'assets/home3d/constellations/ori-clay-v2147.webp', ratio: 768 / 624, a: [1, .371, .085], b: [16, .591, .874], flip: false },
    // V2147 C: 큰곰(바이어: 손잡이 세 별=긴 꼬리, ο=코, ι·κ=앞발, ν·ξ·λ·μ=뒷발)
    UMa: { src: 'assets/home3d/constellations/uma-clay-v2147.webp', ratio: 768 / 624, a: [6, .069, .361], b: [14, .869, .087], flip: false },
    // V2147 C: 작은곰(바이어: 북극성=꼬리 끝, δ·ε=꼬리, 국자 네 별=몸, 코카브=어깨)
    UMi: { src: 'assets/home3d/constellations/umi-clay-v2147.webp', ratio: 768 / 624, a: [6, .515, .085], b: [1, .402, .724], flip: false },
    // V2147 C: 카시오페이아(바이어: α=가슴, γ=허리, δ=무릎, ε=발, β=왕좌) — 카드에선 거꾸로라 180° 돌려 그림 + flip
    Cas: { src: 'assets/home3d/constellations/cas-clay-v2147.webp', ratio: 768 / 624, a: [0, .069, .17], b: [3, .666, .83], flip: true },
    // V2147 C: 전갈(바이어: β·δ·ν=머리·집게, 안타레스=심장, ε~θ=꼬리, λ·κ·ι=독침)
    Sco: { src: 'assets/home3d/constellations/sco-clay-v2147.webp', ratio: 768 / 624, a: [2, .794, .085], b: [10, .247, .915], flip: false },
    // V2147 C: 남십자(신화 인물 없음 = 십자가: γ=위, α=아래, β=왼쪽, δ=오른쪽 끝)
    Cru: { src: 'assets/home3d/constellations/cru-jewel-v2147.webp', ratio: 768 / 624, a: [3, .499, .064], b: [2, .562, .902], flip: false },
    // V2149 C 사용자: R 카드 = 금색 그림자(이미지젠 한 장에 6칸 → 잘라 붙임), N 카드 = 하늘색 그림자
    Leo: { src: 'assets/home3d/constellations/leo-shadow-v2149.webp', ratio: 768 / 624, a: [4, 0.069, 0.656], b: [8, 0.931, 0.314], flip: false },
    Tau: { src: 'assets/home3d/constellations/tau-shadow-v2149.webp', ratio: 768 / 624, a: [6, 0.203, 0.085], b: [11, 0.814, 0.915], flip: false },
    Gem: { src: 'assets/home3d/constellations/gem-shadow-v2149.webp', ratio: 768 / 624, a: [4, 0.231, 0.085], b: [10, 0.622, 0.915], flip: false },
    Cyg: { src: 'assets/home3d/constellations/cyg-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.205, 0.822], b: [5, 0.772, 0.085], flip: false },
    Aql: { src: 'assets/home3d/constellations/aql-shadow-v2149.webp', ratio: 768 / 624, a: [3, 0.205, 0.736], b: [6, 0.795, 0.085], flip: false },
    Lyr: { src: 'assets/home3d/constellations/lyr-shadow-v2149.webp', ratio: 768 / 624, a: [1, 0.575, 0.085], b: [4, 0.282, 0.915], flip: false },
    And: { src: 'assets/home3d/constellations/and-shadow-v2149.webp', ratio: 768 / 624, a: [4, 0.353, 0.914], b: [9, 0.931, 0.254], flip: false },
    Aur: { src: 'assets/home3d/constellations/aur-shadow-v2149.webp', ratio: 768 / 624, a: [4, 0.512, 0.915], b: [6, 0.358, 0.085], flip: false },
    Boo: { src: 'assets/home3d/constellations/boo-shadow-v2149.webp', ratio: 768 / 624, a: [8, 0.442, 0.915], b: [10, 0.536, 0.085], flip: false },
    CMa: { src: 'assets/home3d/constellations/cma-shadow-v2149.webp', ratio: 768 / 624, a: [6, 0.755, 0.915], b: [10, 0.482, 0.085], flip: false },
    Cen: { src: 'assets/home3d/constellations/cen-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.931, 0.766], b: [10, 0.069, 0.355], flip: false },
    Per: { src: 'assets/home3d/constellations/per-shadow-v2149.webp', ratio: 768 / 624, a: [1, 0.165, 0.915], b: [22, 0.856, 0.221], flip: false },
    Peg: { src: 'assets/home3d/constellations/peg-shadow-v2149.webp', ratio: 768 / 624, a: [3, 0.134, 0.207], b: [9, 0.931, 0.774], flip: false },
    Vir: { src: 'assets/home3d/constellations/vir-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.931, 0.339], b: [7, 0.085, 0.634], flip: false },
    Ant: { src: 'assets/home3d/constellations/ant-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.931, 0.624], b: [2, 0.069, 0.697], flip: false },
    Aps: { src: 'assets/home3d/constellations/aps-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.931, 0.645], b: [2, 0.069, 0.355], flip: false },
    Aqr: { src: 'assets/home3d/constellations/aqr-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.931, 0.504], b: [14, 0.069, 0.719], flip: false },
    Ara: { src: 'assets/home3d/constellations/ara-shadow-v2149.webp', ratio: 768 / 624, a: [1, 0.346, 0.915], b: [5, 0.325, 0.085], flip: false },
    Ari: { src: 'assets/home3d/constellations/ari-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.069, 0.172], b: [3, 0.931, 0.828], flip: false },
    Cae: { src: 'assets/home3d/constellations/cae-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.726, 0.915], b: [3, 0.274, 0.085], flip: false },
    Cam: { src: 'assets/home3d/constellations/cam-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.445, 0.915], b: [7, 0.273, 0.085], flip: false },
    Cnc: { src: 'assets/home3d/constellations/cnc-shadow-v2149.webp', ratio: 768 / 624, a: [3, 0.436, 0.085], b: [4, 0.678, 0.915], flip: false },
    CVn: { src: 'assets/home3d/constellations/cvn-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.069, 0.878], b: [1, 0.931, 0.122], flip: false },
    CMi: { src: 'assets/home3d/constellations/cmi-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.168, 0.915], b: [1, 0.832, 0.085], flip: false },
    Cap: { src: 'assets/home3d/constellations/cap-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.931, 0.152], b: [6, 0.069, 0.333], flip: false },
    Car: { src: 'assets/home3d/constellations/car-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.931, 0.163], b: [14, 0.077, 0.698], flip: false },
    Cet: { src: 'assets/home3d/constellations/cet-shadow-v2149.webp', ratio: 768 / 624, a: [4, 0.081, 0.157], b: [10, 0.792, 0.871], flip: false },
    Cha: { src: 'assets/home3d/constellations/cha-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.931, 0.375], b: [3, 0.069, 0.625], flip: false },
    Cir: { src: 'assets/home3d/constellations/cir-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.317, 0.085], b: [1, 0.761, 0.915], flip: false },
    Col: { src: 'assets/home3d/constellations/col-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.113, 0.085], b: [4, 0.479, 0.915], flip: false },
    Com: { src: 'assets/home3d/constellations/com-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.192, 0.915], b: [2, 0.811, 0.085], flip: false },
    CrA: { src: 'assets/home3d/constellations/cra-shadow-v2149.webp', ratio: 768 / 624, a: [1, 0.194, 0.086], b: [7, 0.87, 0.778], flip: false },
    CrB: { src: 'assets/home3d/constellations/crb-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.792, 0.114], b: [5, 0.159, 0.764], flip: false },
    Crv: { src: 'assets/home3d/constellations/crv-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.744, 0.915], b: [3, 0.333, 0.085], flip: false },
    Crt: { src: 'assets/home3d/constellations/crt-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.388, 0.085], b: [4, 0.696, 0.915], flip: false },
    Del: { src: 'assets/home3d/constellations/del-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.728, 0.915], b: [3, 0.272, 0.085], flip: false },
    Dor: { src: 'assets/home3d/constellations/dor-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.792, 0.085], b: [3, 0.281, 0.915], flip: false },
    Dra: { src: 'assets/home3d/constellations/dra-shadow-v2149.webp', ratio: 768 / 624, a: [1, 0.069, 0.832], b: [12, 0.931, 0.145], flip: false },
    Equ: { src: 'assets/home3d/constellations/equ-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.406, 0.915], b: [2, 0.594, 0.085], flip: false },
    Eri: { src: 'assets/home3d/constellations/eri-shadow-v2149.webp', ratio: 768 / 624, a: [1, 0.348, 0.085], b: [26, 0.72, 0.915], flip: false },
    For: { src: 'assets/home3d/constellations/for-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.069, 0.386], b: [2, 0.931, 0.408], flip: false },
    Gru: { src: 'assets/home3d/constellations/gru-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.25, 0.915], b: [8, 0.75, 0.085], flip: false },
    Her: { src: 'assets/home3d/constellations/her-shadow-v2149.webp', ratio: 768 / 624, a: [5, 0.676, 0.085], b: [16, 0.441, 0.915], flip: false },
    Hor: { src: 'assets/home3d/constellations/hor-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.263, 0.085], b: [5, 0.58, 0.915], flip: false },
    Hya: { src: 'assets/home3d/constellations/hya-shadow-v2149.webp', ratio: 768 / 624, a: [4, 0.931, 0.273], b: [17, 0.069, 0.735], flip: false },
    Hyi: { src: 'assets/home3d/constellations/hyi-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.738, 0.915], b: [5, 0.579, 0.085], flip: false },
    Ind: { src: 'assets/home3d/constellations/ind-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.886, 0.085], b: [3, 0.114, 0.68], flip: false },
    Lac: { src: 'assets/home3d/constellations/lac-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.533, 0.085], b: [8, 0.594, 0.915], flip: false },
    LMi: { src: 'assets/home3d/constellations/lmi-shadow-v2149.webp', ratio: 768 / 624, a: [2, 0.069, 0.547], b: [4, 0.931, 0.402], flip: false },
    Lep: { src: 'assets/home3d/constellations/lep-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.069, 0.3], b: [5, 0.931, 0.852], flip: false },
    Lib: { src: 'assets/home3d/constellations/lib-shadow-v2149.webp', ratio: 768 / 624, a: [2, 0.481, 0.085], b: [5, 0.315, 0.915], flip: false },
    Lup: { src: 'assets/home3d/constellations/lup-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.323, 0.085], b: [6, 0.588, 0.915], flip: false },
    Lyn: { src: 'assets/home3d/constellations/lyn-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.869, 0.085], b: [6, 0.131, 0.915], flip: false },
    Men: { src: 'assets/home3d/constellations/men-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.162, 0.677], b: [3, 0.835, 0.085], flip: false },
    Mic: { src: 'assets/home3d/constellations/mic-shadow-v2149.webp', ratio: 768 / 624, a: [1, 0.666, 0.915], b: [3, 0.339, 0.085], flip: false },
    Mon: { src: 'assets/home3d/constellations/mon-shadow-v2149.webp', ratio: 768 / 624, a: [1, 0.069, 0.62], b: [4, 0.931, 0.745], flip: false },
    Mus: { src: 'assets/home3d/constellations/mus-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.931, 0.089], b: [4, 0.069, 0.861], flip: false },
    Nor: { src: 'assets/home3d/constellations/nor-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.709, 0.085], b: [2, 0.406, 0.915], flip: false },
    Oct: { src: 'assets/home3d/constellations/oct-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.931, 0.915], b: [2, 0.069, 0.085], flip: false },
    Oph: { src: 'assets/home3d/constellations/oph-shadow-v2149.webp', ratio: 768 / 624, a: [3, 0.386, 0.085], b: [15, 0.414, 0.915], flip: false },
    Pav: { src: 'assets/home3d/constellations/pav-shadow-v2149.webp', ratio: 768 / 624, a: [6, 0.931, 0.594], b: [9, 0.069, 0.629], flip: false },
    Phe: { src: 'assets/home3d/constellations/phe-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.727, 0.085], b: [4, 0.362, 0.915], flip: false },
    Pic: { src: 'assets/home3d/constellations/pic-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.248, 0.915], b: [2, 0.752, 0.085], flip: false },
    Psc: { src: 'assets/home3d/constellations/psc-shadow-v2149.webp', ratio: 768 / 624, a: [6, 0.069, 0.801], b: [21, 0.931, 0.775], flip: false },
    PsA: { src: 'assets/home3d/constellations/psa-shadow-v2149.webp', ratio: 768 / 624, a: [1, 0.069, 0.478], b: [6, 0.931, 0.713], flip: false },
    Pup: { src: 'assets/home3d/constellations/pup-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.736, 0.821], b: [5, 0.331, 0.085], flip: false },
    Pyx: { src: 'assets/home3d/constellations/pyx-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.764, 0.915], b: [3, 0.236, 0.085], flip: false },
    Ret: { src: 'assets/home3d/constellations/ret-shadow-v2149.webp', ratio: 768 / 624, a: [1, 0.271, 0.085], b: [3, 0.729, 0.915], flip: false },
    Sge: { src: 'assets/home3d/constellations/sge-shadow-v2149.webp', ratio: 768 / 624, a: [2, 0.069, 0.258], b: [3, 0.888, 0.742], flip: false },
    Sgr: { src: 'assets/home3d/constellations/sgr-shadow-v2149.webp', ratio: 768 / 624, a: [5, 0.404, 0.915], b: [22, 0.39, 0.085], flip: false },
    Scl: { src: 'assets/home3d/constellations/scl-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.069, 0.338], b: [2, 0.931, 0.498], flip: false },
    Sct: { src: 'assets/home3d/constellations/sct-shadow-v2149.webp', ratio: 768 / 624, a: [1, 0.348, 0.085], b: [3, 0.652, 0.915], flip: false },
    Ser: { src: 'assets/home3d/constellations/ser-shadow-v2149.webp', ratio: 768 / 624, a: [1, 0.889, 0.114], b: [9, 0.409, 0.879], flip: false },
    Sex: { src: 'assets/home3d/constellations/sex-shadow-v2149.webp', ratio: 768 / 624, a: [1, 0.909, 0.915], b: [3, 0.091, 0.114], flip: false },
    Tel: { src: 'assets/home3d/constellations/tel-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.821, 0.085], b: [2, 0.179, 0.915], flip: false },
    Tri: { src: 'assets/home3d/constellations/tri-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.823, 0.915], b: [1, 0.381, 0.085], flip: false },
    TrA: { src: 'assets/home3d/constellations/tra-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.069, 0.897], b: [1, 0.591, 0.103], flip: false },
    Tuc: { src: 'assets/home3d/constellations/tuc-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.931, 0.443], b: [2, 0.069, 0.633], flip: false },
    Vel: { src: 'assets/home3d/constellations/vel-shadow-v2149.webp', ratio: 768 / 624, a: [3, 0.069, 0.638], b: [7, 0.931, 0.548], flip: false },
    Vol: { src: 'assets/home3d/constellations/vol-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.069, 0.32], b: [4, 0.931, 0.757], flip: false },
    Vul: { src: 'assets/home3d/constellations/vul-shadow-v2149.webp', ratio: 768 / 624, a: [0, 0.931, 0.753], b: [4, 0.069, 0.247], flip: false }
  };
  let cards = readCards(), revision = 0;
  let daily = { day: '', solved: 0 };

  function readDaily() {
    const now = new Date();
    const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].join('-');
    if (daily.day !== day) daily = { day, solved: 0, bonus: 0 };
    try {
      const saved = JSON.parse(root.localStorage.getItem(DAILY_KEY));
      if (saved?.day === day && Number.isInteger(saved.solved)) {
        daily.bonus = Math.max(daily.bonus || 0, Number.isInteger(saved.bonus) ? saved.bonus : 0); /* V2153 C 사용자: 광고 1번 = 오늘 1문제 더(계속 가능) */
        daily.solved = Math.max(daily.solved, Math.min(DAILY_LIMIT + daily.bonus, saved.solved));
      }
    } catch (_) {}
    return daily;
  }

  function remainingToday() { const d = readDaily(); return DAILY_LIMIT + (d.bonus || 0) - d.solved; }

  function addBonusQuestion() {
    const progress = readDaily();
    progress.bonus = (progress.bonus || 0) + 1;
    try { root.localStorage.setItem(DAILY_KEY, JSON.stringify(progress)); } catch (_) {}
  }

  function recordSolution() {
    const progress = readDaily();
    if (progress.solved >= DAILY_LIMIT + (progress.bonus || 0)) return false;
    progress.solved++;
    try { root.localStorage.setItem(DAILY_KEY, JSON.stringify(progress)); } catch (_) {}
    try { if (root.MoleGame && root.MoleGame.Growth) root.MoleGame.Growth.gamePlayed('observatory'); } catch (_) {} /* V2218 C 사용자: 첨성대 한 문제 = 게임 한 판 경험치 */
    return true;
  }

  function readCards() {
    try {
      const ids = JSON.parse(root.localStorage.getItem(KEY) || '[]');
      return new Set(Array.isArray(ids) ? ids.filter(id => typeof id === 'string' && /^[A-Za-z]{3}$/.test(id)) : []);
    } catch (_) { return new Set(); }
  }

  root.addEventListener?.('storage', event => {
    if (event.key === KEY || event.key === null) { cards = readCards(); revision++; }
  });

  function seasonFor(rightAscension) {
    const degrees = (rightAscension + 360) % 360;
    return Math.floor(((degrees + 240) % 360) / 90);
  }

  function metadata(pattern, questions, korean) {
    const season = seasonFor(pattern.centers[0][0]);
    return {
      season, seasonName: SEASONS[season][korean ? 0 : 1],
      rank: SUPER_RARES.has(pattern.id) ? 'SR' : RARES.has(pattern.id) ? 'R' : 'N',
      clue: questions?.[pattern.id]?.[korean ? 0 : 1]
    };
  }

  function award(pattern) {
    for (const id of readCards()) cards.add(id);
    const first = !cards.has(pattern.id);
    const amount = REWARD_BY_RANK[pattern.rank] ?? 1;
    const economy = root.MoleGame.Economy;
    let tickets = 0, hearts = 0;
    if (first) {
      cards.add(pattern.id);
      revision++;
      try { root.localStorage.setItem(KEY, JSON.stringify([...cards])); } catch (_) {}
    }
    try {
      if (economy?.getTickets && economy.addTickets) {
        const before = economy.getTickets();
        tickets = Math.max(0, economy.addTickets(first ? amount : 1, first) - before);
      }
      if (first && economy?.addHearts) {
        economy.addHearts(amount);
        hearts = amount;
      }
    } catch (error) { console.warn('Observatory reward', error); }
    if (first && cards.size >= 88) sendCompleteGift();
    return { first, tickets, hearts };
  }
  /* V2152 C 사용자: 별자리 도감 88장을 다 모으면 팡팡 캐논 1개를 우편함으로 한 번만 보냄(황금 두더지 선물과 같은 방식) */
  function sendCompleteGift() {
    const flag = 'mole.observatory.complete-gift.v1';
    try { if (root.localStorage.getItem(flag)) return; } catch (_) {}
    const ko = (root.FGH?.I18N?.lang || 'ko') === 'ko';
    const sent = root.MoleGame.Mailbox?.send({ id: 'observatory-complete-cannon', title: ko ? '별자리 도감 완성 선물' : 'Star book complete!',
      description: ko ? '별자리 88장을 모두 모았어요! 팡팡 캐논 1개를 드려요. 수령하면 보관함에 지급됩니다.' : 'You collected all 88 constellations! Here is a Pang Pang Cannon ×1. Claim to add it to your inventory.',
      mailType: 'event', rewardType: 'item', rewardAmount: 1, rewardItem: { kind: 'weapon', id: 'cannon' }, expireAt: 0 });
    if (sent) try { root.localStorage.setItem(flag, '1'); } catch (_) {}
  }

  function seasonLabel(index, korean) { return SEASONS[index][korean ? 0 : 1]; }
  function seasonColor(index) { return COLORS[index]; }
  // V2270 C 사용자: 별자리 선 색 = 등급별 — N 은 원래 색, R 은 형광 연두, SR 은 밝은 금색
  function starColor(id, season) { return SUPER_RARES.has(id) ? [1, .85, .24] : RARES.has(id) ? [.36, 1, .52] : COLORS[season]; }
  function cardText(value) { return value?.replace(/\s+/g, ' ').trim(); }

  function chooseQuestion(catalog, previous, random = Math.random) {
    const rest = catalog.filter(pattern => pattern.clue && pattern !== previous);
    const unowned = rest.filter(pattern => !cards.has(pattern.id));
    const unseenAbove = unowned.filter(pattern => pattern.centers.some(point => point[1] > .035));
    const above = rest.filter(pattern => pattern.centers.some(point => point[1] > .035));
    const pool = unseenAbove.length ? unseenAbove : unowned.length ? unowned : above.length ? above : rest;
    return pool[Math.floor(random() * pool.length)] || previous || null;
  }

  function closeButton(label, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'game-close star-observatory__close';
    button.setAttribute('aria-label', label);
    const icon = document.createElement('img');
    icon.src = 'assets/score/icon-close-red.svg';
    icon.alt = '';
    button.appendChild(icon);
    button.addEventListener('click', action);
    return button;
  }

  function createBook(modal, t, catalog, drawPattern, onResume, sound = () => {}, borrowGL) {
    const ko = t(true, false);
    const panel = document.createElement('section');
    panel.className = 'star-book';
    panel.hidden = true;
    panel.tabIndex = -1;
    panel.setAttribute('aria-label', t('별자리 도감', 'Constellation journal'));
    modal.appendChild(panel);
    let filter = -1, tab = 'cards', restore = null, advance = null;
    let redrawMap;
    function updateLayout() {
      fitCardCopy();
      redrawMap?.();
    }
    const cardSize = new ResizeObserver(updateLayout);
    cardSize.observe(panel);
    const visibleStars = typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(entries => {
        for (const entry of entries) entry.target.classList.toggle('is-visible', entry.isIntersecting);
      }, { root: panel }) : null;
    let sea = null; // 정답 카드 뒤 바다(그림 장치는 카드를 치울 때 돌려줌)
    function clearPanel() {
      sea?.dispose(); sea = null;
      visibleStars?.disconnect();
      panel.replaceChildren();
    }
    document.fonts?.ready.then(updateLayout);
    const add = (tag, className, parent, label) => {
      const item = document.createElement(tag);
      item.className = className;
      if (label) item.textContent = label;
      parent.appendChild(item);
      return item;
    };
    function button(host, text, action) {
      const item = add('button', '', host, text);
      item.type = 'button';
      item.addEventListener('click', action);
      return item;
    }
    const rgb = (season, alpha = 1) => {
      const [r,g,b] = COLORS[season].map(v => Math.round(v * 255));
      return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
    };
    function header(title, close) {
      const row = add('div', 'star-book__header', panel);
      add('h3', '', row, title);
      row.appendChild(closeButton(t('닫기', 'Close'), close));
    }
    function dismiss() {
      redrawMap = undefined;
      panel.hidden = true;
      clearPanel();
      for (const item of modal.children) if (item !== panel) item.inert = false;
      restore?.focus();
      onResume();
      const next = advance;
      advance = null;
      next?.();
    }
    function dismissQuizResult() {
      const wipe = root.FGH?.revealWithWipe;
      if (!wipe) { dismiss(); return; }
      wipe(panel, () => {
        const next = advance;
        advance = null;
        next?.();
      }, dismiss);
    }
    function fitCardCopy() {
      if (panel.hidden) return;
      for (const region of panel.querySelectorAll('.star-card__head')) {
        const title = region.firstElementChild;
        if (!title || !region.clientWidth) continue;
        title.style.removeProperty('font-size');
        let size = parseFloat(root.getComputedStyle(title).fontSize);
        while ((title.scrollWidth > region.clientWidth || region.scrollHeight > region.clientHeight) && size > 7) {
          size -= .5;
          title.style.fontSize = size + 'px';
        }
      }
      for (const region of panel.querySelectorAll('.star-card__details')) {
        const copy = region.firstElementChild;
        if (!copy || !region.clientHeight) continue;
        copy.style.removeProperty('font-size');
        let size = parseFloat(root.getComputedStyle(copy).fontSize);
        while ((copy.scrollHeight > region.clientHeight || copy.scrollWidth > region.clientWidth) && size > 7) {
          size -= .5;
          copy.style.fontSize = size + 'px';
        }
      }
    }
    /* V2073 C 사용자: 별 뒤 연상 그림(클레이, 반투명) — 옛 별자리 지도 몸 배치로 그린 그림을 별 두 개(a·b: [별 번호, 그림 속 x, y 비율])에 맞춰 얹음. flip = 카드째 180° 돌려 인물이 바로 서 보이게 */
    function placeFigure(figure, art, dots, canvas) {
      const cw = canvas.width, ch = canvas.height;
      const [d1, d2] = [dots[art.a[0]], dots[art.b[0]]].map(([x, y]) => [x * cw, y * ch]);
      const span = Math.hypot(art.b[1] - art.a[1], (art.b[2] - art.a[2]) / art.ratio);
      const width = Math.hypot(d2[0] - d1[0], d2[1] - d1[1]) / span, height = width / art.ratio;
      const img = add('img', '', figure);
      img.src = art.src; img.alt = '';
      img.style.left = (d1[0] - art.a[1] * width) / cw * 100 + '%';
      img.style.top = (d1[1] - art.a[2] * height) / ch * 100 + '%';
      img.style.width = width / cw * 100 + '%';
    }
    function card(pattern, host, compact = false, showNew = false) {
      const tile = add(compact ? 'span' : 'article', 'star-card' + (compact ? ' star-card--compact' : ''), host);
      tile.dataset.season = pattern.season;
      tile.dataset.rank = pattern.rank;
      const art = add('span', 'star-card__art', tile);
      art.setAttribute('aria-hidden', 'true');
      for (const part of ['top', 'middle', 'bottom']) add('span', 'star-card__art-' + part, art);
      const head = add(compact ? 'span' : 'div', 'star-card__head', tile);
      const title = add(compact ? 'span' : 'h3', 'star-card__title', head, cardText(pattern.name));
      title.setAttribute('dir', 'auto');
      const stamps = add('span', 'star-card__stamps', head);
      add('span', '', stamps, pattern.seasonName);
      add('b', '', stamps, pattern.rank);
      if (showNew) add('strong', 'star-card__new', tile, 'NEW!');
      const figureArt = FIGURE_ART[pattern.id];
      const figure = figureArt && add('span', 'star-card__figure', tile);
      const canvas = add('canvas', 'star-card__pattern', tile);
      canvas.width = compact ? 142 : 384;
      canvas.height = Math.round(canvas.width * .8125);
      canvas.setAttribute('aria-label', t('별과 연결선', 'Stars and guide lines'));
      const dots = drawPattern(pattern, canvas, 'rgb(' + starColor(pattern.id, pattern.season).map(v => Math.round(v * 255)).join(',') + ')');
      if (figure && dots?.[figureArt.a[0]] && dots[figureArt.b[0]]) placeFigure(figure, figureArt, dots, canvas);
      if (figureArt?.flip) tile.dataset.flip = '1';
      if (dots?.length) {
        const sparkles = add('span', 'star-card__sparkles', tile);
        sparkles.setAttribute('aria-hidden', 'true');
        for (const [index, [x, y]] of dots.entries()) {
          const star = add('span', 'star-card__sparkle', sparkles);
          star.style.left = x * 100 + '%';
          star.style.top = y * 100 + '%';
          star.style.setProperty('--twinkle-delay', -(index % 9) * .47 + 's');
          star.style.setProperty('--twinkle-time', (2.8 + index % 5 * .31) + 's');
        }
        sparkles.classList.toggle('is-visible', !visibleStars);
        visibleStars?.observe(sparkles);
      }
      if (!compact) {
        const details = add('div', 'star-card__details', tile);
        const copy = add('div', 'star-card__copy', details);
        add('b', '', copy, cardText(pattern.en));
        add('p', '', copy, cardText(pattern.clue));
        requestAnimationFrame(fitCardCopy);
        const info = add('button', 'star-card__info', tile);
        info.type = 'button';
        info.setAttribute('aria-label', t('자세한 설명', 'More info'));
        const infoIcon = add('img', '', info); infoIcon.src = 'assets/score/icon-help-blue.svg'; infoIcon.alt = '';
        info.addEventListener('click', event => { event.stopPropagation(); openInfo(pattern, info); });
      } else {
        /* V2074 C 사용자: 도감 작은 카드 아래 칸이 비어 있음 → 영어 이름 */
        add('span', 'star-card__details star-card__details--compact', tile, cardText(pattern.en));
      }
    }
    /* V2074 C 사용자: 카드 오른쪽 위 ⓘ → 자세한 설명창(신화·대표 별·찾는 법·잘 보이는 때·재미있는 사실), 내용 = assets/home3d/observatory-info.json */
    let infoData = null;
    async function openInfo(pattern, trigger) {
      sound('page', .6);
      try { infoData = infoData || await (await fetch('assets/home3d/observatory-info.json?v=2151-C')).json(); } catch (_) { infoData = {}; }
      const rows = infoData[pattern.id]?.[ko ? 'ko' : 'en'];
      const dialog = add('dialog', 'star-info', panel);
      const head = add('div', 'star-info__header', dialog);
      add('h3', '', head, pattern.name);
      head.appendChild(closeButton(t('닫기', 'Close'), () => dialog.close()));
      const body = add('div', 'star-info__body', dialog);
      if (rows) for (const [title, text] of rows) {
        const section = add('section', '', body);
        add('h4', '', section, title);
        for (const line of text.split('\n')) add('p', '', section, line);
      } else add('p', 'star-info__empty', body, t('자세한 설명을 준비하고 있어요.', 'More details are coming soon.'));
      dialog.addEventListener('close', () => { dialog.remove(); if (trigger.isConnected) trigger.focus(); }, { once: true });
      dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
      dialog.showModal();
      if (rows) for (const p of body.querySelectorAll('section p')) fitLines(p);
    }
    /* V2151 C 사용자: 설명 줄 좌우 끝을 비슷하게 — 낱말은 안 끊고, 조금 긴 줄은 글자 폭을 살짝 줄여 넣고, 남는 줄은 양쪽 맞춤 */
    function fitLines(p) {
      const cs = getComputedStyle(p), W = p.clientWidth - 1, base = parseFloat(cs.letterSpacing) || 0;
      const ctx = fitLines.c || (fitLines.c = document.createElement('canvas').getContext('2d'));
      ctx.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
      const width = str => ctx.measureText(str).width + str.length * base;
      const lines = []; let cur = [];
      for (const w of p.textContent.split(' ')) {
        const cand = cur.concat(w).join(' ');
        const now = cur.join(' '), squeeze = (width(cand) - W) / (cand.length - 1), stretch = (W - width(now)) / Math.max(1, now.length - 1);
        if (!cur.length || squeeze <= 0 || (squeeze <= 1 && squeeze < stretch)) cur.push(w); else { lines.push(cur); cur = [w]; }
      }
      lines.push(cur); p.textContent = '';
      lines.forEach((ws, i) => {
        const text = ws.join(' '), span = document.createElement('span'), n = Math.max(1, text.length - 1), slack = W - width(text);
        span.textContent = text; span.style.display = 'block'; span.style.whiteSpace = 'nowrap';
        if (i < lines.length - 1) {
          span.style.textAlign = 'justify'; span.style.textAlignLast = 'justify';
          span.style.letterSpacing = (base + (slack < 0 ? slack / n : Math.min(1.2, slack * 0.7 / n))) + 'px';
        } else if (slack < 0) span.style.letterSpacing = (base + slack / n) + 'px';
        p.appendChild(span);
      });
    }
    function openGiftInfo(have, trigger) {
      sound('page', .6);
      const dialog = add('dialog', 'star-info star-gift', panel);
      const head = add('div', 'star-info__header', dialog);
      add('h3', '', head, t('도감 완성 선물', 'Completion gift'));
      head.appendChild(closeButton(t('닫기', 'Close'), () => dialog.close()));
      const body = add('div', 'star-info__body star-gift__body', dialog);
      /* V2152 C 사용자: 밤하늘 판 위에 팡팡 캐논 50% + '팡팡 캐논자리' 별과 선 */
      const sky = add('div', 'star-gift__sky', body);
      const art = add('div', 'star-gift__art', sky);
      const pic = add('img', 'star-gift__cannon', art); pic.src = 'assets/weapon-stills-v1509/cannon-hero.png'; pic.alt = t('팡팡 캐논', 'Pang Pang Cannon');
      const stars = [[15, 22], [71, 33], [76, 14], [34, 62], [12, 69], [61, 81], [88, 69]];
      const links = [[0, 1], [1, 2], [0, 3], [3, 4], [3, 5], [5, 6], [6, 1]];
      const svg = '<svg class="star-gift__stars" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' +
        links.map(([i, j]) => '<line x1="' + stars[i][0] + '" y1="' + stars[i][1] + '" x2="' + stars[j][0] + '" y2="' + stars[j][1] + '"/>').join('') + '</svg>';
      art.insertAdjacentHTML('beforeend', svg);
      stars.forEach(([x, y], i) => { const dot = add('span', 'star-gift__star', art); dot.style.left = x + '%'; dot.style.top = y + '%'; dot.style.animationDelay = (i * 0.37) + 's'; });
      for (const [x, y] of [[8, 8], [22, 5], [40, 10], [58, 6], [88, 12], [93, 40], [5, 45], [48, 52], [80, 90], [12, 92], [95, 70], [30, 88]]) { const dust = add('span', 'star-gift__dust', sky); dust.style.left = x + '%'; dust.style.top = y + '%'; }
      for (let i = 0; i < 3; i++) { const shot = add('span', 'star-gift__shot', art); shot.style.animationDelay = (i * 0.8) + 's'; }
      add('p', 'star-gift__name', sky, t('팡팡 캐논자리', 'Pang Pang Cannon'));
      { const line = add('p', '', body, t('별자리 카드 88장을 모두 모으면 ', 'Collect all 88 constellation cards and '));
        add('strong', 'star-gift__prize', line, t('팡팡 캐논 1개', 'a Pang Pang Cannon'));
        line.append(t('를 우편함으로 보내 드려요.', ' will arrive in your mailbox.')); }
      add('p', '', body, t('선물은 한 번만 받을 수 있어요.', 'You can get this gift only once.'));
      add('p', 'star-gift__progress', body, t('지금 모은 카드', 'Cards collected') + ' ' + have + '/88');
      dialog.addEventListener('close', () => { dialog.remove(); if (trigger.isConnected) trigger.focus(); }, { once: true });
      dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
      dialog.showModal();
    }
    function map(host, patterns) {
      const legend = add('div', 'star-book__legend', host);
      for (let i = 0; i < 4; i++) {
        const item = add('span', '', legend, seasonLabel(i, ko));
        item.style.setProperty('--atlas-mark', rgb(i));
      }
      const controls = add('div', 'star-book__map-zoom', host);
      const zoomOut = button(controls, '−', () => changeZoom(-1));
      zoomOut.setAttribute('aria-label', t('지도 축소', 'Zoom out of the map'));
      const readout = add('output', '', controls, '100%');
      const zoomIn = button(controls, '+', () => changeZoom(1));
      zoomIn.setAttribute('aria-label', t('지도 확대', 'Zoom in on the map'));
      const scroll = add('div', 'star-book__map-scroll', host);
      scroll.tabIndex = 0;
      scroll.setAttribute('aria-label', t('별지도 상하좌우 이동', 'Pan the star map'));
      const canvas = add('canvas', 'star-book__map', scroll);
      canvas.setAttribute('aria-label', t('88개 별자리 전체지도', 'Map of all 88 constellations'));
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const width = 1120, height = 604;
      const zoomSteps = [1, 1.25, 1.5, 2, 2.5];
      let zoomIndex = 0;
      zoomOut.disabled = true;
      function changeZoom(direction) {
        const next = zoomIndex + direction;
        if (next < 0 || next >= zoomSteps.length) return;
        sound('zoom', .6, 0, direction > 0 ? 1.12 : .84); // 사용자: 관측창 확대·축소와 같은 소리
        const ratio = zoomSteps[next] / zoomSteps[zoomIndex];
        const centerX = scroll.scrollLeft + scroll.clientWidth / 2;
        const centerY = scroll.scrollTop + scroll.clientHeight / 2;
        zoomIndex = next;
        canvas.style.setProperty('--map-zoom', zoomSteps[next]);
        readout.textContent = Math.round(zoomSteps[next] * 100) + '%';
        zoomOut.disabled = next === 0;
        zoomIn.disabled = next === zoomSteps.length - 1;
        scroll.scrollLeft = centerX * ratio - scroll.clientWidth / 2;
        scroll.scrollTop = centerY * ratio - scroll.clientHeight / 2;
        draw();
      }

      function draw() {
        const pixelRatio = Math.min(root.devicePixelRatio || 1, 2);
        const pixels = Math.min(4096, Math.round((canvas.clientWidth || width) * pixelRatio));
        if (pixels === canvas.width && canvas.height === Math.round(pixels * height / width)) return;
        canvas.width = pixels;
        canvas.height = Math.round(pixels * height / width);
        ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
        const pad = 24, usableW = width - pad * 2, usableH = height - pad * 2;
        // Split the chart at the 8h season boundary so autumn is continuous.
        const firstHour = 8;
        const xy = ([ra, dec]) => [pad + ((firstHour * 15 - ra + 360) % 360) / 360 * usableW, pad + (90 - dec) / 180 * usableH];
        ctx.fillStyle = '#0a152c'; ctx.fillRect(0, 0, width, height);
        ctx.strokeStyle = '#334864'; ctx.lineWidth = .7;
        ctx.beginPath();
        for (let i = 0; i <= 12; i++) {
          const x = pad + usableW * i / 12;
          ctx.moveTo(x, pad); ctx.lineTo(x, pad + usableH);
        }
        for (let i = 0; i <= 6; i++) {
          const y = pad + usableH * i / 6;
          ctx.moveTo(pad, y); ctx.lineTo(pad + usableW, y);
        }
        ctx.stroke();
        ctx.font = '12px system-ui, sans-serif';
        ctx.fillStyle = '#a3b6d3';
        ctx.textAlign = 'center';
        for (let i = 0; i <= 12; i++) {
          ctx.fillText((firstHour + 24 - 2 * i) % 24 + 'h', pad + usableW * i / 12, pad - 7);
        }
        ctx.save();
        ctx.beginPath(); ctx.rect(pad, pad, usableW, usableH); ctx.clip();
        const occupied = [];
        for (const pattern of [...patterns].sort((a, b) => Number(cards.has(a.id)) - Number(cards.has(b.id)))) {
          const acquired = cards.has(pattern.id);
          ctx.strokeStyle = rgb(pattern.season, acquired ? .95 : .42);
          ctx.fillStyle = rgb(pattern.season, acquired ? 1 : .75);
          ctx.lineWidth = acquired ? 1.7 : 1;
          ctx.beginPath();
          for (const path of pattern.rawPaths) for (let i = 1; i < path.length; i++) {
            const [x0,y0] = xy(path[i - 1]), [x1,y1] = xy(path[i]);
            const dx = x1 - x0;
            const endX = x1 - (Math.abs(dx) > usableW / 2 ? Math.sign(dx) * usableW : 0);
            for (const shift of [-usableW, 0, usableW]) {
              ctx.moveTo(x0 + shift, y0); ctx.lineTo(endX + shift, y1);
            }
          }
          ctx.stroke();
          ctx.beginPath();
          const size = acquired ? 2.3 : 1.35;
          for (const path of pattern.rawPaths) for (const star of path) {
            const [x,y] = xy(star);
            ctx.moveTo(x + size, y); ctx.arc(x, y, size, 0, Math.PI * 2);
          }
          ctx.fill();
        }
        ctx.font = '12px Jua, sans-serif';
        ctx.textAlign = 'center';
        for (const pattern of [...patterns].sort((a, b) => Number(cards.has(b.id)) - Number(cards.has(a.id)))) {
          const [x,y] = xy(pattern.equatorialCenter);
          const width = ctx.measureText(pattern.name).width + 8;
          const label = [x - width / 2, y, width];
          if (occupied.some(([left, top, w]) => Math.abs(top - y) < 12 && left < label[0] + width && left + w > label[0])) continue;
          occupied.push(label);
          ctx.fillStyle = rgb(pattern.season, .95); ctx.fillText(pattern.name, x, y);
        }
        ctx.restore();
      }
      redrawMap = draw;
      draw();
    }
    function show() {
      sound('page', .7);
      panel.classList.remove('star-book--card-detail');
      redrawMap = undefined;
      const patterns = catalog();
      panel.hidden = false;
      for (const item of modal.children) if (item !== panel) item.inert = true;
      clearPanel();
      header(t('별자리 도감', 'Constellation journal') + ' ' + patterns.filter(p => cards.has(p.id)).length + '/88', dismiss);
      const tabs = add('div', 'star-book__tabs', panel);
      for (const [id, name] of [['cards', t('카드 모음', 'Cards')], ['map', t('별자리 지도', 'Star map')]]) {
        button(tabs, name, () => { tab = id; show(); }).setAttribute('aria-pressed', String(tab === id));
      }
      /* V2152 C 사용자: 탭 옆 물음표 → 도감 완성 선물(팡팡 캐논) 설명창 */
      const help = add('button', 'star-book__help', tabs);
      help.type = 'button'; help.setAttribute('aria-label', t('도감 완성 선물', 'Completion gift'));
      const helpIcon = add('img', '', help); helpIcon.src = 'assets/score/icon-help-blue.svg'; helpIcon.alt = '';
      help.addEventListener('click', () => openGiftInfo(patterns.filter(p => cards.has(p.id)).length, help));
      if (tab === 'map') {
        map(panel, patterns);
      } else {
        const filters = add('div', 'star-book__filters', panel);
        for (const i of [-1, 0, 1, 2, 3]) {
          const name = i < 0 ? t('전체', 'All') : seasonLabel(i, ko);
          button(filters, name, () => { filter = i; show(); }).setAttribute('aria-pressed', String(filter === i));
        }
        const gridWindow = add('div', 'star-book__grid-window', panel);
        gridWindow.tabIndex = 0;
        gridWindow.setAttribute('aria-label', t('카드 모음', 'Card collection'));
        const grid = add('div', 'star-book__grid', gridWindow);
        for (const pattern of patterns) {
          if (filter >= 0 && pattern.season !== filter) continue;
          const unlocked = cards.has(pattern.id);
          const slot = button(grid, '', () => detail(pattern));
          slot.className = 'star-book__slot';
          slot.disabled = !unlocked;
          slot.setAttribute('aria-label', unlocked ? pattern.name : t('미획득 카드', 'Uncollected card'));
          if (unlocked) card(pattern, slot, true);
          else {
            const art = add('span', 'star-book__uncollected', slot);
            art.dataset.season = pattern.season;
            art.setAttribute('aria-hidden', 'true');
            add('span', 'star-book__question-glow', art);
            art.classList.toggle('is-visible', !visibleStars);
            visibleStars?.observe(art);
          }
        }
        requestAnimationFrame(fitCardCopy);
      }
      panel.focus();
    }
    function detail(pattern) {
      sound('page', .7, 0, 1.15);
      panel.classList.add('star-book--card-detail');
      clearPanel();
      header(t('카드 상세', 'Card details'), show);
      card(pattern, panel);
      panel.focus();
    }
    function won(pattern, reward, next, opener) {
      restore = opener;
      advance = next;
      panel.hidden = false;
      for (const item of modal.children) if (item !== panel) item.inert = true;
      clearPanel();
      header(t('정답!', 'Correct!'), dismissQuizResult);
      const back = add('div', 'star-back', panel);
      sea = root.MoleGame.StarSea?.create(add('canvas', '', back), borrowGL?.(), { calm: root.matchMedia?.('(prefers-reduced-motion: reduce)').matches });
      // V2293 C 카드 뒤로 계절이 흩날림: 봄 꽃잎 · 여름 반딧불과 잎 · 가을 단풍과 은행 · 겨울 눈송이
      const falls = add('div', 'star-falls star-falls--' + pattern.season, panel);
      falls.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < 16; i++) {
        const time = 7 + Math.random() * 6;
        add('i', '', falls).style.cssText = '--k:' + (pattern.season * 2 + (pattern.season === 1 ? 1 : i % 2)) + ';--x:' + (i * 6.3 + Math.random() * 5 - 3).toFixed(1) + '%;--s:' + (i % 5 ? 14 + Math.random() * 14 : 40).toFixed(0) + 'px;--t:' + time.toFixed(1) + 's;--d:-' + (Math.random() * time).toFixed(1) + 's;--w:' + (Math.random() * 160 - 80).toFixed(0) + 'px;--r:' + (Math.random() * 900 - 450).toFixed(0) + 'deg';
      }
      const output = add('div', 'star-book__reveal', panel);
      card(pattern, output, false, reward.first);
      sound(reward.first ? 'card' + pattern.rank : 'cardN', reward.first && pattern.rank === 'SR' ? .75 : .62);
      if (reward.first && cards.size >= 88) sound('complete', .8, 2.2);
      /* V2270 C 사용자: 정답 카드 화면에 빛만 있어 허전함 → 카드 안 별자리에서 목도리 두더지가 반투명하게 춤(N 팔 물결춤 · R 발차기 춤+색종이 · SR 헤드스핀+색종이 듬뿍+금빛) */
      const party = reward.first ? pattern.rank : 'N';
      const dancer = add('div', 'star-party star-party--' + party, panel);
      dancer.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < ({ R: 24, SR: 44 }[party] || 0); i++) {
        const paper = add('i', 'star-party__paper', dancer);
        paper.style.cssText = '--x:' + (Math.random() * 100).toFixed(1) + '%;--w:' + (Math.random() * 90 - 45).toFixed(0) + 'px;--d:' + (Math.random() * 1.6 + .2).toFixed(2) + 's;--t:' + (2.3 + Math.random() * 1.6).toFixed(2) + 's;--c:' + ['#ffd84a', '#ff7eb6', '#6fe3ff', '#8dff8a', '#c79bff', '#ff9a4d'][i % 6];
      }
      const mole = add('span', 'star-card__dancer star-party--' + party, output.querySelector('.star-card'));
      output.querySelector('.star-card__pattern').before(mole); // 별·선이 두더지 앞에 보이게
      mole.setAttribute('aria-hidden', 'true');
      add('i', 'star-party__rays', mole);
      add('b', '', add('span', 'star-party__view', add('span', 'star-party__glow', mole)));
      // 춤이 끝나면 정면 상반신 클로즈업: 함박눈 · 안경 반짝 · 하트 · 잔잔한 피아노
      for (let i = 0; i < 16; i++) add('i', 'star-charm__snow', mole).style.cssText = '--x:' + (i * 6.4 + Math.random() * 5).toFixed(1) + '%;--s:' + (3 + Math.random() * 5).toFixed(1) + 'px;--t:' + (3 + Math.random() * 2.6).toFixed(2) + 's;--d:-' + (Math.random() * 5).toFixed(2) + 's;--w:' + (Math.random() * 30 - 15).toFixed(0) + 'px';
      for (let i = 0; i < 6; i++) add('i', 'star-charm__heart', mole).style.cssText = '--x:' + [12, 82, 24, 90, 5, 72][i] + '%;--s:' + [17, 13, 11, 18, 13, 10][i] + 'px;--d:' + (i * .55 + .5).toFixed(2) + 's';
      add('i', 'star-charm__glint', mole);
      const dance = { N: 3.1, R: 3.9, SR: 5.9 }[party];
      sound('charm', .55, dance + .1);
      setTimeout(() => mole.classList.add('is-charm'), dance * 1000);
      sound('dance' + party, .62, { N: .75, R: .95, SR: 1.45 }[party]);
      const actions = add('div', 'star-book__reveal-actions', panel);
      if (reward.tickets || reward.hearts) {
        output.classList.add('star-book__reveal--rewarded');
        const fireworks = add('div', 'star-book__fireworks', panel);
        fireworks.setAttribute('aria-hidden', 'true');
        for (let i = 0; i < 3; i++) add('span', 'star-book__burst', fireworks);
        const rewards = add('div', 'star-book__rewards', output); // V2270 C 사용자: 하트·티켓은 카드 위쪽에
        for (const [amount, iconPath, label] of [
          [reward.hearts, 'assets/home2/ic-heart.png', t('하트', 'Hearts')],
          [reward.tickets, 'assets/ui-approved-v1476/ticket-single.webp', t('티켓', 'Tickets')]
        ]) {
          if (!amount) continue;
          sound('reward', .6, rewards.children.length ? .72 : .55, rewards.children.length ? 1.12 : 1);
          const item = add('span', 'star-book__reward', rewards);
          const icon = add('img', '', item);
          icon.src = iconPath;
          icon.alt = label;
          add('strong', '', item, '+' + amount);
        }
      }
      button(actions, remainingToday() ? t('다음 문제', 'Next question') : t('관측으로 돌아가기', 'Return to stargazing'), dismiss);
      panel.focus();
    }
    return { open(opener) { restore = opener; show(); }, won, dismiss,
      isOpen: () => !panel.hidden, dispose() { sea?.dispose(); cardSize.disconnect(); visibleStars?.disconnect(); } };
  }

  root.MoleGame = root.MoleGame || {};
  root.MoleGame.ObservatoryGame = {
    metadata, award, chooseQuestion, remainingToday, addBonusQuestion, recordSolution, seasonLabel, createBook, closeButton,
    seasonFor, seasonColor, starColor,
    owns: id => cards.has(id),
    collection: () => cards,
    revision: () => revision
  };
})(window);
