// 광장 타임 키퍼(blue_bears) 붉은 망토·등판 호랑이 확인: 레벨 1·50·100, 걸어가는 뒷모습·선 뒷모습·점프
// 시험 주소 ?h3debug=1 로 광장 상태를 함께 출력
const pp = require('puppeteer-core'), fs = require('node:fs'), path = require('node:path');
const EQ = process.env.EQ || 'blue_bears';
const OUT = path.join(__dirname, process.env.BASE ? 'shots-live' : 'shots'); fs.mkdirSync(OUT, {recursive: true});
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await pp.launch({executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', args: ['--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist', '--use-angle=d3d11']});
  try {
    for (const stage of (process.env.STAGES || '1,5,10').split(',').map(Number)) {
      const p = await b.newPage(), errors = [];
      p.on('pageerror', e => errors.push(String(e))); p.on('console', m => { if (/error/.test(m.type())) errors.push(m.text()); });
      p.on('requestfailed', r => errors.push('FAIL ' + r.url()));
      await p.setViewport({width: 360, height: 740, deviceScaleFactor: 2}); await p.setBypassServiceWorker(true);
      await p.evaluateOnNewDocument(t => { localStorage.setItem('mole.costume.owned', JSON.stringify([t])); localStorage.setItem('mole.costume.equipped', t); }, EQ);
      await p.goto((process.env.BASE || 'http://127.0.0.1:8844/mole/index.html') + '?nosw=1&h3debug=1&growth=' + stage, {waitUntil: 'domcontentloaded', timeout: 60000});
      await p.waitForFunction(() => { const s = document.querySelector('.mg-badge'); return s && s.getClientRects().length; }, {timeout: 180000});
      await wait(4000); for (let i = 0; i < 3 && await p.evaluate(() => document.body.classList.contains('has-splash')); i++) { await p.mouse.click(180, 640); await wait(2500); }
      await wait(5000);
      const dbg = () => p.evaluate(() => window.__home3d ? JSON.stringify(window.__home3d.debug()) : 'no hook');
      for (let i = 0; i < 4 && JSON.parse(await dbg()).state === 'INTRO'; i++) { await p.mouse.click(288, 705); await wait(2500); } // 발바닥 = 구멍에서 나옴
      console.log('before', await dbg());
      await p.mouse.move(75, 650); await p.mouse.down(); await p.mouse.move(75, 590, {steps: 5}); await wait(1600);
      console.log('walking', await dbg());
      await p.screenshot({path: OUT + `/stage${stage}-walkback.png`});
      await p.mouse.up(); await wait(1800);
      await p.screenshot({path: OUT + `/stage${stage}-back.png`});
      await p.mouse.click(288, 705); await wait(330);
      await p.screenshot({path: OUT + `/stage${stage}-jump.png`});
      await wait(1500);
      for (const [k, yaw] of [['y0', 0], ['y1', Math.PI / 2], ['y2', Math.PI], ['y3', -Math.PI / 2]]) { // 카메라 방향만 돌려 뒷모습 찾기
        await p.evaluate((y) => window.__home3d.warp(0, 4, y), yaw); await wait(1200);
        await p.screenshot({path: OUT + `/stage${stage}-${k}.png`, clip: {x: 90, y: 250, width: 180, height: 220}});
      }
      console.log('stage', stage, errors.filter(e => !/bgm-home/.test(e)).slice(0, 3).join(' | ') || '오류 없음');
      await p.close();
    }
  } catch (e) { console.log('실패', String(e)); } finally { await b.close(); }
})();
