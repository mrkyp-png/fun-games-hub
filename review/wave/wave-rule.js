      // 시험판(사용자): 라운드 숫자만큼 두더지가 줄줄이 이어서 나옴. 그 줄이 다 없어지면 잠깐 쉬고 다음 줄
      {
        const W = config.wave;
        // 칠 것이 남았는지(치면 안 되는 두더지·폭탄은 기다리지 않음). 다 쳤으면 다음 두더지가 바로 나옴
        const left = Array.from(active.values()).some((p) => p.wave && !p.dying && !(p.sinkIn > 0) && !p.good && !p.bombKind);
        if (waveLeft <= 0 && !left && (waveWait -= dt) <= 0) { waveNo += 1; waveLeft = W.count; waveGap = 0; waveWait = W.rest; root.WaveRule.start(waveNo, W); }
        if (!left && waveGap > .03) waveGap = .03;
        if (waveLeft > 0 && (waveGap -= dt) <= 0) {
          const p = trySpawn('mole', true);
          if (p) { p.wave = waveNo; p.remaining = p.life = W.stay * (p.golden ? .8 : 1); if (p.good) p.remaining = p.life = W.stay * .8; spawned.push(p); waveLeft -= 1; waveGap = W.gap; }
        }
      }
