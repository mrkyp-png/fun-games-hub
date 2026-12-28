      // 시험판(사용자): 라운드 숫자만큼 두더지가 줄줄이 이어서 나옴. 그 줄이 다 없어지면 잠깐 쉬고 다음 줄
      {
        const W = config.wave;
        if (waveLeft <= 0 && !Array.from(active.values()).some((p) => p.wave === waveNo && !p.dying && !(p.sinkIn > 0)) && (waveWait -= dt) <= 0) { waveNo += 1; waveLeft = W.count; waveGap = 0; waveWait = W.rest; root.WaveRule.start(waveNo, W); }
        if (waveLeft > 0 && (waveGap -= dt) <= 0) {
          const p = trySpawn('mole', true);
          if (p) { p.wave = waveNo; p.remaining = p.life = W.stay * (p.golden ? .8 : 1); if (p.good) p.remaining = p.life = W.stay * .8; spawned.push(p); waveLeft -= 1; waveGap = W.gap; }
        }
      }
