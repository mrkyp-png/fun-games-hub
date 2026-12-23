(function (root) {
  'use strict';
  // V2267 C 사용자: 첨성대·팡팡캐논·두더지팡·리듬팡에도 효과음 — 한 파일에서 [시작, 길이]로 잘라 내는 공용 재생기(소리 = review/make-*-sfx.py 로 직접 합성)
  root.MoleGame = root.MoleGame || {};
  // files = 낱개 소리 파일 {이름: 주소}, limit = 소리가 겹쳐도 찢어지지 않게 한 통로로 모아 눌러 줌(팡팡캐논)
  root.MoleGame.GameSfx = function (url, map, { files = {}, limit = false } = {}) {
    let context = null, buffer = null, loading = null, closed = false, out = null;
    const single = {}, sounding = new Set();
    const on = () => !closed && !document.hidden && root.FGH.Settings.get('sound');
    function load() {
      try { context = context || new (root.AudioContext || root.webkitAudioContext)(); context.resume().catch(() => {}); } catch (_) { return Promise.resolve(); }
      if (!out) {
        out = context.destination;
        if (limit) {
          const press = context.createDynamicsCompressor(), after = context.createGain();
          press.threshold.value = -14; press.knee.value = 8; press.ratio.value = 14; press.attack.value = .002; press.release.value = .14; after.gain.value = .5;
          press.connect(after); after.connect(context.destination); out = press;
        }
      }
      return prepare();
    }
    // 준비용 표시: 새 버전 직후 느린 인터넷에서도 sw.js 가 5초 만에 포기하지 않고 끝까지 받음
    const get = address => fetch(address, { headers: { 'X-Mole-Asset-Preparation': '1' } }).then(r => { if (!r.ok) throw Error('Sound ' + r.status); return r.arrayBuffer(); })
      .then(data => new (root.OfflineAudioContext || root.webkitOfflineAudioContext)(1, 1, 44100).decodeAudioData(data));
    function prepare() {
      return loading = loading || get(url).then(data => { buffer = data; }).catch(() => { loading = null; });
    }
    for (const name in files) get(files[name]).then(data => { single[name] = data; }).catch(() => {});
    function play(name, volume = .7, delay = 0, rate = 1) {
      const cut = map[name];
      if (!cut && !files[name] || !on()) return;
      const asked = performance.now();
      load().then(() => {
        const late = (performance.now() - asked) / 1000;
        const sound = cut ? buffer : single[name];
        if (!sound || !context || !on() || late > 1.2) return; // 너무 늦게 준비된 소리는 내지 않음
        const source = context.createBufferSource(), gain = context.createGain();
        gain.gain.value = volume; source.buffer = sound; source.playbackRate.value = rate;
        source.connect(gain); gain.connect(out);
        const at = context.currentTime + Math.max(0, delay - late);
        if (cut) source.start(at, cut[0], cut[1]); else source.start(at);
        const voice = { source, gain }; sounding.add(voice); source.onended = () => sounding.delete(voice);
      });
    }
    // 울리는 소리와 예약된 소리를 부드럽게 멈춤(화면이 넘어갈 때)
    function hush() {
      for (const { source, gain } of sounding) { gain.gain.setTargetAtTime(0, context.currentTime, .06); source.stop(context.currentTime + .3); }
      sounding.clear();
    }
    function close() { closed = true; buffer = null; for (const name in single) delete single[name]; context?.close().catch(() => {}); context = null; }
    prepare();
    return { play, hush, close };
  };
})(window);
