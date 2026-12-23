(function (root) {
  'use strict';
  // V2267 C 사용자: 첨성대·팡팡캐논·두더지팡·리듬팡에도 효과음 — 한 파일에서 [시작, 길이]로 잘라 내는 공용 재생기(소리 = review/make-*-sfx.py 로 직접 합성)
  root.MoleGame = root.MoleGame || {};
  root.MoleGame.GameSfx = function (url, map) {
    let context = null, buffer = null, loading = null, closed = false;
    const on = () => !closed && !document.hidden && root.FGH.Settings.get('sound');
    function load() {
      try { context = context || new (root.AudioContext || root.webkitAudioContext)(); context.resume().catch(() => {}); } catch (_) { return Promise.resolve(); }
      return prepare();
    }
    // 준비용 표시: 새 버전 직후 느린 인터넷에서도 sw.js 가 5초 만에 포기하지 않고 끝까지 받음
    function prepare() {
      return loading = loading || fetch(url, { headers: { 'X-Mole-Asset-Preparation': '1' } }).then(r => { if (!r.ok) throw Error('Sound ' + r.status); return r.arrayBuffer(); })
        .then(data => new (root.OfflineAudioContext || root.webkitOfflineAudioContext)(1, 1, 44100).decodeAudioData(data)).then(data => { buffer = data; }).catch(() => { loading = null; });
    }
    function play(name, volume = .7, delay = 0, rate = 1) {
      const cut = map[name];
      if (!cut || !on()) return;
      const asked = performance.now();
      load().then(() => {
        const late = (performance.now() - asked) / 1000;
        if (!buffer || !context || !on() || late > 1.2) return; // 너무 늦게 준비된 소리는 내지 않음
        const source = context.createBufferSource(), gain = context.createGain();
        gain.gain.value = volume; source.buffer = buffer; source.playbackRate.value = rate;
        source.connect(gain); gain.connect(context.destination);
        source.start(context.currentTime + Math.max(0, delay - late), cut[0], cut[1]);
      });
    }
    function close() { closed = true; buffer = null; context?.close().catch(() => {}); context = null; }
    prepare();
    return { play, close };
  };
})(window);
