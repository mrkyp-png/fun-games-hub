(function (root) {
  'use strict';
  var HEART_MAX = 5;                    // 무료 충전 상한 (콤보/광고로는 초과 가능) — 사용자: 자동 충전 5개까지
  var REGEN_MS = 4 * 60 * 60 * 1000;    // 생명 2개 이하일 때 4시간마다 +1, 3개 도달 시 리셋
  // 챕터 입장권: 챕터 입장 1회 = 1장 차감. 2시간마다 +1, 상한까지 자동 충전.
  var TICKET_MAX = 10000;               // ⚠️ 시험용 값(사용자: 출시 전까지 유지) — 출시 때 5 (자동 충전 5장까지, 보유는 무제한)
  var TICKET_REGEN_MS = 8 * 60 * 60 * 1000; // 사용자: 8시간마다 1장
  // Pre-service test credit. Set false before the public service launch.
  var PRE_RELEASE_TEST_COINS = true;
  var TEST_STARTING_COINS = 10000000;
  var TEST_COINS_KEY = 'mole.dev.preReleaseCoins.v1';
  var COIN_AWARD_JOURNAL = 'mole.coins.awardPending.v1';
  // 생명은 허브 공유 — 어떤 게임이든 이 생명으로 플레이한다.
  var K = { hearts: 'fgh.lives', heartsAt: 'fgh.livesAt', coins: 'mole.coins',
            tickets: 'mole.tickets', ticketsAt: 'mole.ticketsAt' };

  // 순수: 저장된 하트/타임스탬프 + 현재시각 → 충전 반영한 새 상태.
  function regen(stored, at, now, opts) {
    var max = (opts && opts.max) || HEART_MAX;
    var step = (opts && opts.regenMs) || REGEN_MS;
    stored = Math.max(0, stored | 0); // 상한 클램프 안 함 — 콤보/광고로 max 초과 보유 가능
    at = +at || 0; // ⚠️ `at | 0` 쓰면 안 됨 — 13자리 타임스탬프가 32비트로 잘림
    if (stored >= max) return { hearts: stored, at: now }; // max 이상이면 충전 안 함(타이머 정지)
    var elapsed = Math.max(0, now - at);
    var gained = Math.floor(elapsed / step);
    if (gained <= 0) return { hearts: stored, at: at };
    var hearts = Math.min(max, stored + gained);
    var newAt = hearts >= max ? now : at + gained * step;
    return { hearts: hearts, at: newAt };
  }

  function ls() { return (typeof localStorage !== 'undefined') ? localStorage : null; }
  function readInt(key, dflt) {
    var s = ls() && ls().getItem(key);
    var v = parseInt(s, 10);
    return Number.isFinite(v) ? v : dflt;
  }

  function initializeTestCoins() {
    if (!PRE_RELEASE_TEST_COINS || !ls()) return;
    try {
      var saved = ls().getItem(TEST_COINS_KEY);
      if (saved === 'done') return;
      // Save a fixed target first so an interrupted write cannot add credit twice.
      var target = saved == null ? Math.max(0, readInt(K.coins, 0)) + TEST_STARTING_COINS : Number(saved);
      if (!Number.isSafeInteger(target) || target < 0) return;
      if (saved == null) ls().setItem(TEST_COINS_KEY, String(target));
      ls().setItem(K.coins, String(target));
      ls().setItem(TEST_COINS_KEY, 'done');
    } catch (e) { /* Unavailable storage must not prevent the game from starting. */ }
  }
  if (recoverCoinAward()) initializeTestCoins();

  function _syncHearts() {
    if (!recoverNeonSnakeRewards()) throw new Error('Neon Snake reward recovery pending');
    var now = Date.now();
    var stored = readInt(K.hearts, HEART_MAX);
    var at = readInt(K.heartsAt, now);
    var r = regen(stored, at, now);
    if (ls()) { ls().setItem(K.hearts, String(r.hearts)); ls().setItem(K.heartsAt, String(r.at)); }
    return r;
  }
  function getHearts() { return _syncHearts().hearts; }
  function canPlay() { return getHearts() > 0; }

  // 생명을 특정 값으로 설정 — 게임이 목숨을 직접 깎거나(동물 -1) 콤보 보너스(+1)를 반영할 때.
  // 상한 없음(콤보/광고로 3 초과 가능). 3 미만으로 내려오면 그 시점부터 4시간 타이머 시작.
  function setHearts(n) {
    n = Math.max(0, n | 0);
    var now = Date.now();
    var prev = getHearts(); // regen 반영된 현재값
    var at = (n >= HEART_MAX || prev >= HEART_MAX) ? now : readInt(K.heartsAt, now);
    if (ls()) { ls().setItem(K.hearts, String(n)); ls().setItem(K.heartsAt, String(at)); }
    return n;
  }
  function spendHeart() {
    var cur = getHearts();
    if (cur <= 0) return false;
    setHearts(cur - 1);
    return true;
  }
  function addHearts(n) { return setHearts(getHearts() + (n | 0)); }
  function nextHeartMs() {
    var now = Date.now();
    var stored = readInt(K.hearts, HEART_MAX);
    if (stored >= HEART_MAX) return 0;
    var at = readInt(K.heartsAt, now);
    var into = (now - at) % REGEN_MS;
    return Math.max(0, REGEN_MS - into);
  }

  // 챕터 입장권 — 하트와 같은 리젠 로직(regen 재사용, 8시간 스텝, 상한 TICKET_MAX).
  function _syncTickets() {
    if (!recoverNeonSnakeRewards()) throw new Error('Neon Snake reward recovery pending');
    var now = Date.now();
    var stored = readInt(K.tickets, TICKET_MAX);          // 첫 실행 = 풀
    var at = readInt(K.ticketsAt, now);
    var r = regen(stored, at, now, { max: TICKET_MAX, regenMs: TICKET_REGEN_MS });
    if (ls()) { ls().setItem(K.tickets, String(r.hearts)); ls().setItem(K.ticketsAt, String(r.at)); }
    return r.hearts;
  }
  function getTickets() { return _syncTickets(); }
  function spendTicket() {
    var cur = _syncTickets();
    if (cur <= 0) return false;
    var now = Date.now();
    var at = (cur >= TICKET_MAX) ? now : readInt(K.ticketsAt, now); // 풀에서 처음 쓰면 그때부터 타이머
    if (ls()) { ls().setItem(K.tickets, String(cur - 1)); ls().setItem(K.ticketsAt, String(at)); }
    return true;
  }
  function addTickets(n) {
    var current = _syncTickets();
    var v = current + Math.max(0, n | 0); // 사용자: 받은 티켓(상점·퀘스트·우편·선물·광고)은 최대치에서 안 잘리고 무제한으로 쌓임
    var at = (v >= TICKET_MAX) ? Date.now() : readInt(K.ticketsAt, Date.now());
    if (ls()) { ls().setItem(K.tickets, String(v)); ls().setItem(K.ticketsAt, String(at)); }
    return v;
  }
  // Rhythm B reward tickets are distinct from chapter entry tickets.
  function getRhythmBTickets() { return Math.max(0, readInt('mole.rp.b.tickets', 0)); }
  function addRhythmBTickets(n) {
    var v = getRhythmBTickets() + Math.max(0, n | 0);
    if (ls()) ls().setItem('mole.rp.b.tickets', String(v));
    return v;
  }
  // V1366 C(사용자 지정): 리듬팡(네온·비치) 한 판 = 리듬팡 티켓 1장(연습·다시하기 포함), 하루 첫 판 무료, 광고 보면 1장.
  // 코인 구매는 상점 개편 때(가격 추후 결정).
  function todayKey() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function rhythmFreeToday() { return !ls() || ls().getItem('mole.rp.freeDay') !== todayKey(); }
  // 반환: 'free'(오늘 무료) / 'ticket' / false(없음) — 실패 시 refundRhythmPlay(그 값)
  function spendRhythmPlay() {
    if (rhythmFreeToday()) { if (ls()) ls().setItem('mole.rp.freeDay', todayKey()); return 'free'; }
    // V1372 C 사용자: 리듬팡도 홈 화면 티켓(챕터 입장권)과 같은 티켓을 씀
    if (!spendTicket()) return false;
    return 'ticket';
  }
  function refundRhythmPlay(kind) {
    if (kind === 'free' && ls()) ls().removeItem('mole.rp.freeDay');
    else if (kind === 'ticket') addTickets(1);
  }
  function nextTicketMs() {
    var stored = readInt(K.tickets, TICKET_MAX);
    if (stored >= TICKET_MAX) return 0;
    var at = readInt(K.ticketsAt, Date.now());
    var into = (Date.now() - at) % TICKET_REGEN_MS;
    return Math.max(0, TICKET_REGEN_MS - into);
  }

  // Finish the coin/receipt transaction before any later coin read or mutation.
  function recoverCoinAward() {
    try {
      if (!ls()) return false;
      var raw = ls().getItem(COIN_AWARD_JOURNAL); if (!raw) return true;
      var p = JSON.parse(raw);
      if (!p || typeof p.id !== 'string' || !/^[a-zA-Z0-9:_-]{1,160}$/.test(p.id) || !Number.isSafeInteger(p.total) || p.total < 0 || !Number.isSafeInteger(p.amount) || p.amount < 0) return false;
      var receipt = 'mole.coins.receipt.' + p.id;
      if (ls().getItem(receipt) == null) {
        ls().setItem(K.coins, String(p.total));
        ls().setItem(receipt, String(p.amount));
      }
      ls().removeItem(COIN_AWARD_JOURNAL); return true;
    } catch (e) { return false; }
  }
  function awardCoinsOnce(id, amount) {
    if (typeof id !== 'string' || !/^[a-zA-Z0-9:_-]{1,160}$/.test(id) || !Number.isSafeInteger(amount) || amount < 0 || !recoverCoinAward()) return false;
    try {
      var receipt = 'mole.coins.receipt.' + id, old = ls().getItem(receipt);
      if (old != null) return Number(old) === amount;
      var total = Math.max(0, readInt(K.coins, 0)) + amount;
      if (!Number.isSafeInteger(total)) return false;
      ls().setItem(COIN_AWARD_JOURNAL, JSON.stringify({id:id,amount:amount,total:total}));
      return recoverCoinAward();
    } catch (e) { return false; }
  }
  var NEON_REWARD_JOURNAL = 'mole.neonSnake.walletReward.v1';
  function recoverNeonSnakeRewards() {
    try {
      var storage = ls();
      if (!storage) return true;
      var raw = storage.getItem(NEON_REWARD_JOURNAL);
      if (!raw) return true;
      var reward = JSON.parse(raw);
      if (!reward || typeof reward.id !== 'string' || !/^[a-zA-Z0-9:_-]{1,160}$/.test(reward.id)) return false;
      var receipt = 'mole.neonSnake.walletReceipt.' + reward.id;
      if (storage.getItem(receipt) == null) {
        for (var currency of ['hearts', 'tickets']) {
          var credit = reward[currency];
          if (credit == null) continue;
          if (![credit.amount, credit.balance, credit.at].every(x => Number.isSafeInteger(x) && x >= 0)) return false;
        }
        for (var kind of ['hearts', 'tickets']) {
          var entry = reward[kind];
          if (!entry) continue;
          storage.setItem(K[kind], String(entry.balance));
          storage.setItem(K[kind + 'At'], String(entry.at));
        }
        storage.setItem(receipt, JSON.stringify([reward.hearts?.amount || 0, reward.tickets?.amount || 0]));
      }
      storage.removeItem(NEON_REWARD_JOURNAL);
      return true;
    } catch (e) { return false; }
  }
  function awardNeonSnakeRewardsOnce(id, hearts, tickets) {
    if (typeof id !== 'string' || !/^[a-zA-Z0-9:_-]{1,160}$/.test(id) || ![hearts, tickets].every(n => Number.isSafeInteger(n) && n >= 0)) return false;
    if (!hearts && !tickets) return true;
    try {
      var storage = ls();
      if (!storage || !recoverNeonSnakeRewards()) return false;
      var receipt = storage.getItem('mole.neonSnake.walletReceipt.' + id);
      if (receipt != null) return receipt === JSON.stringify([hearts, tickets]);
      var now = Date.now(), reward = { id: id };
      if (hearts) {
        var current = getHearts(), balance = current + hearts;
        reward.hearts = { amount: hearts, balance: balance, at: balance >= HEART_MAX ? now : readInt(K.heartsAt, now) };
      }
      if (tickets) {
        var ticketBalance = getTickets() + tickets;
        reward.tickets = { amount: tickets, balance: ticketBalance, at: ticketBalance >= TICKET_MAX ? now : readInt(K.ticketsAt, now) };
      }
      storage.setItem(NEON_REWARD_JOURNAL, JSON.stringify(reward));
      return recoverNeonSnakeRewards();
    } catch (e) { return false; }
  }
  function getCoins() { if (!ls()) return 0; if (!recoverCoinAward()) throw new Error('Coin storage recovery pending'); return Math.max(0, readInt(K.coins, 0)); }
  function addCoins(n) {
    var v = getCoins() + Math.max(0, n | 0);
    if (ls()) ls().setItem(K.coins, String(v));
    return v;
  }
  function spendCoins(n) {
    n = Math.max(0, n | 0);
    var v = getCoins();
    if (v < n) return false;
    if (ls()) ls().setItem(K.coins, String(v - n));
    return true;
  }

  // 하트/코인/티켓 표시용 — 1000 넘으면 "1.0K" 식으로(사용자 지정: "1000단위 넘어가면
  // K로 표시해. 1.0K"). 화면 여러 곳(다이얼패드 HUD, 상점 캡슐)에서 공용으로 씀.
  function formatK(n) {
    n = Number(n) || 0;
    if (n < 1000) return String(n);
    // V1369 C: 1000.0K 는 K 가 + 버튼에 가려 '1000.0l' 로 보였음 → 100만 이상(반올림으로 1000.0K 가 되는 999,950~ 포함)은 M
    if (n >= 999950) return (n / 1000000).toFixed(1) + 'M';
    return (n / 1000).toFixed(1) + 'K';
  }

  var api = {
    HEART_MAX: HEART_MAX, REGEN_MS: REGEN_MS, TICKET_MAX: TICKET_MAX, TICKET_REGEN_MS: TICKET_REGEN_MS,
    regen: regen, getHearts: getHearts, canPlay: canPlay, spendHeart: spendHeart,
    setHearts: setHearts, addHearts: addHearts, nextHeartMs: nextHeartMs,
    getRhythmBTickets: getRhythmBTickets, addRhythmBTickets: addRhythmBTickets,
    rhythmFreeToday: rhythmFreeToday, spendRhythmPlay: spendRhythmPlay, refundRhythmPlay: refundRhythmPlay,
    getTickets: getTickets, spendTicket: spendTicket, addTickets: addTickets, nextTicketMs: nextTicketMs,
    getCoins: getCoins, addCoins: addCoins, spendCoins: spendCoins, formatK: formatK, awardCoinsOnce: awardCoinsOnce, awardNeonSnakeRewardsOnce: awardNeonSnakeRewardsOnce
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = { Economy: api };
  if (root) { root.MoleGame = root.MoleGame || {}; root.MoleGame.Economy = api; }
})(typeof window !== 'undefined' ? window : null);
