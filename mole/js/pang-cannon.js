/* Portrait controller; owns its input, simulation, audio and final settlement. */
(function(root){'use strict';const MG=root.MoleGame,C=MG.PangCannonConfig,S=MG.PangCannonStore,Settings=root.FGH.Settings,COMBAT=new Set(['NORMAL_COMBAT','ROUND_RESOLVING']);
 // Clear the resolved V1903 shadow error before the FPS panel reads its saved history.
 try{
  const key='mole.diag',history=JSON.parse(root.localStorage.getItem(key)||'[]');
  if(Array.isArray(history)){
   const kept=history.filter(line=>typeof line!=='string'||!(/provided value cannot be converted to a sequence/i.test(line)&&line.includes('@pang-cannon-renderer.js?v=1903-G:351')));
   if(kept.length!==history.length)root.localStorage.setItem(key,JSON.stringify(kept));
  }
 }catch(e){/* Diagnostics storage may be unavailable. */}
 function paintDialog(dialog,title,description,buttons,extra,dispatch){
  dialog.classList.remove('ppc-dialog--loading','ppc-dialog--ice-clear','ppc-dialog--defeat','ppc-dialog--entry');
  dialog.replaceChildren();
  if(title){
   const heading=document.createElement('h2');
   heading.textContent=title;
   dialog.appendChild(heading);
  }
  if(description){
   const text=document.createElement('p');
   text.textContent=description;
   dialog.appendChild(text);
  }
  if(extra)dialog.appendChild(extra);
  if(!buttons.length)return;
  const actions=document.createElement('div');
  actions.className='ppc-actions';
  for(const [label,fn,disabled,buttonClass]of buttons){
   const button=document.createElement('button');
   button.type='button';
   button.className=buttonClass||'ppc-action';
   if(/^(광장 복귀|Back to plaza)$/.test(label))button.classList.add('is-plaza'); // 사용자: '광장 복귀'는 어느 창에서나 같은 밝은 색
   if(typeof label==='string')button.textContent=label;
   else button.append(label);
   button.disabled=!!disabled;
   button.addEventListener('click',()=>dispatch(fn,button));
   actions.appendChild(button);
  }
  dialog.appendChild(actions);
 }
 function rewardedAdAvailable(provider){
  try{return typeof provider?.available==='function'&&provider.available()===true&&typeof provider.show==='function';}
  catch(e){return false;}
 }
 async function runRewardedAd(dialog,show){
  const buttons=[...dialog.querySelectorAll('button:not(:disabled)')];
  buttons.forEach(button=>{button.disabled=true;});
  dialog.setAttribute('aria-busy','true');
  document.body.classList.add('ppc-ad-active');
  try{return await show();}
  finally{
   document.body.classList.remove('ppc-ad-active');
   dialog.removeAttribute('aria-busy');
   buttons.forEach(button=>{button.disabled=false;});
  }
 }
 function entryHeartLabel(t){
  const label=document.createElement('span');
  label.className='ppc-heart-reward';
  label.setAttribute('role','img');
  label.setAttribute('aria-label',t('광고 보고 하트 1개 받기','Watch ad for one heart'));
  for(const src of ['assets/ui-approved-v1476/ad-icon.webp','assets/home2/ic-heart.png']){
   const icon=document.createElement('img');
   icon.src=src;
   icon.alt='';
   label.append(icon);
  }
  label.append('+1');
  return label;
 }
 function paintResult(dialog,{title,score,coins,win,source,buttons,t,extraStat,rows=[[t('최종 점수','Score'),score],[t('획득 코인','Coins'),'+'+coins]]},dispatch){
  const stats=document.createElement('div');
  stats.className=win?'ppc-result ppc-clear-stats':'ppc-result ppc-defeat-stats';
  for(const [label,value] of extraStat ? [extraStat,...rows] : rows){
   const row=document.createElement('p'),name=document.createElement('span'),amount=document.createElement('b');
   name.textContent=label;
   amount.textContent=value;
   row.append(name,amount);
   stats.appendChild(row);
  }
  paintDialog(dialog,title,'',buttons,stats,dispatch);
  dialog.classList.add(win?'ppc-dialog--ice-clear':'ppc-dialog--defeat');
  const hero=document.createElement('img');
  hero.className='ppc-clear-hero';
  hero.src=source;
  hero.alt='';
  hero.decoding='async';
  if(!win){
   hero.width=832;
   hero.height=416;
   hero.style.height='auto';
  }
  dialog.prepend(hero);
 }
  const SUCCESS_ART = ['medal-clear', 'fireworks-clear', 'trophy-clear'];
  const MOLE_RESULT_ART = Object.freeze([...SUCCESS_ART, 'three-hearts'].map(moleResultArtPath));
  function moleResultArtPath(art) { return 'assets/result/mole-result-' + art + '.webp'; }
  function createMoleFailureRain() {
    if (root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return null;
    const rain = document.createElement('div');
    rain.className = 'mole-result-rain';
    rain.setAttribute('aria-hidden', 'true');
    const count = 84;
    for (let i = 0; i < count; i++) {
      const drop = document.createElement('i');
      const duration = 0.68 + Math.random() * 0.64;
      drop.style.left = ((i + Math.random()) * 100 / count) + '%';
      drop.style.setProperty('--rain-duration', duration + 's');
      drop.style.setProperty('--rain-offset', (-duration * Math.random()) + 's');
      rain.append(drop);
    }
    return rain;
  }
  function clearMoleResult(overlay) {
    overlay.hidden = true;
    overlay.querySelector('.ppc-celebration, .mole-result-rain')?.remove();
    overlay.querySelector('.ppc-dialog').replaceChildren();
  }
  function paintMoleResult(overlay, { title, score, coins, win, buttons, t, failureMessage, failureStamp, perfectBonus = 0, targetCounts, bossResult }, dispatch) {
    clearMoleResult(overlay);
    const dialog = overlay.querySelector('.ppc-dialog');
    const art = win ? SUCCESS_ART[Math.floor(Math.random() * SUCCESS_ART.length)] : 'three-hearts';
    const source = moleResultArtPath(art);
    overlay.setAttribute('aria-label', title);
    let extraStat;
    let rows;
    if (bossResult) {
      rows = [[t('미션', 'Missions'), bossResult.completed + '/' + bossResult.goal]];
      if (coins > 0) rows.push([t('첫 클리어 보상', 'First-clear reward'), t('+' + coins.toLocaleString() + ' 코인', '+' + coins.toLocaleString() + ' coins')]);
    } else if (targetCounts) {
      const { caught, spawned } = targetCounts;
      // 소수 첫째 자리까지 버림해 기준 미달이 90%로 표시되지 않게 한다.
      const rate = spawned ? (Math.floor(caught * 1000 / spawned) / 10).toLocaleString() + '%' : '—';
      extraStat = [t('타격 대상 성공률', 'Catch rate'), rate + ' (' + caught.toLocaleString() + '/' + spawned.toLocaleString() + ')'];
    }
    paintResult(dialog, { title, score: score.toLocaleString(), coins: coins.toLocaleString(), win, source, buttons, t, extraStat, rows }, dispatch);
    const hero = document.createElement('div');
    hero.className = 'mole-result-hero';
    const image = dialog.querySelector('.ppc-clear-hero');
    image.width = 960;
    image.height = 640;
    image.style.removeProperty('height');
    const picture = document.createElement('div');
    picture.className = 'mole-result-picture';
    const artwork = document.createElement('div');
    artwork.className = 'mole-result-artwork';
    artwork.append(image);
    picture.append(artwork);
    const caption = document.createElement('div');
    caption.className = 'mole-result-caption';
    caption.append(dialog.querySelector('h2'));
    if (win && perfectBonus > 0) {
      hero.classList.add('mole-result-hero--perfect');
      const bonus = document.createElement('p');
      bonus.className = 'mole-perfect-bonus';
      bonus.textContent = t('퍼펙트 보너스 +' + perfectBonus.toLocaleString() + '코인', 'Perfect bonus +' + perfectBonus.toLocaleString() + ' coins');
      caption.append(bonus);
    } else if (!win) {
      caption.classList.add('mole-failure-caption');
      const message = document.createElement('p');
      message.textContent = failureMessage;
      caption.append(message);
      const stamp = document.createElement('span');
      stamp.className = 'mole-result-stamp';
      stamp.textContent = failureStamp;
      picture.append(stamp);
    }
    hero.append(picture, caption);
    dialog.prepend(hero);
    const effect = win ? createCelebration() : createMoleFailureRain();
    if (effect) overlay.append(effect);
    overlay.hidden = false;
  }
 function createCelebration(rnd=(min,max)=>min+Math.random()*(max-min)){
  if(root.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return null;
  const layer=document.createElement('div');
  layer.className='ppc-celebration';
  layer.setAttribute('aria-hidden','true');
  const colors=['#ffe65c','#ff5578','#48f1a3','#5de9ff','#bd8aff','#ffa54e'];
  // Reuse the same elements on every cycle so the popup can stay open indefinitely.
  const confettiCount=108;
  for(let i=0;i<confettiCount;i++){
   const piece=document.createElement('i');
   const fallTime=rnd(2.65,4.65);
   piece.className='ppc-confetti';
   piece.style.left=(i+rnd(.15,.85))*100/confettiCount+'%';
   piece.style.background=colors[i%colors.length];
   piece.style.setProperty('--fall-delay',rnd(-fallTime,.35)+'s');
   piece.style.setProperty('--fall-time',fallTime+'s');
   piece.style.setProperty('--drift',rnd(-64,64)+'px');
   piece.style.setProperty('--spin',rnd(-580,580)+'deg');
   layer.appendChild(piece);
  }
  const sites=[
   [14,17,0],[86,16,.24],[53,10,.5],
   [18,43,.76],[80,39,1.03],[47,53,1.3],
   [12,75,1.56],[87,73,1.82],[53,86,2.08]
  ];
  for(const [x,y,delay] of sites){
   const burst=document.createElement('div');
   burst.className='ppc-firework';
   burst.style.left=x+'%';
   burst.style.top=y+'%';
   burst.style.setProperty('--burst-delay',delay+'s');
   burst.style.setProperty('--burst-period',rnd(2.9,3.9)+'s');
   for(let i=0;i<14;i++){
    const spark=document.createElement('i');
    const angle=i*Math.PI/7;
    const reach=rnd(51,94);
    const color=colors[(Math.floor(x/10)+(i%4===0?1:0))%colors.length];
    spark.style.background=color;
    spark.style.setProperty('--burst-color',color);
    spark.style.setProperty('--burst-x',Math.cos(angle)*reach+'px');
    spark.style.setProperty('--burst-y',Math.sin(angle)*reach+'px');
    spark.style.setProperty('--burst-angle',angle+'rad');
    burst.appendChild(spark);
   }
   layer.appendChild(burst);
  }
  return layer;
 }
 async function open(options={}){
  if(document.querySelector('.pang-cannon-screen'))return false;
  if(!(MG.LaneCannon?.FLIGHT_MS>0))throw Error('Existing cannon flight timing unavailable');
  const en=Settings.get('lang')==='en',t=(ko,eng)=>en?eng:ko,rootEl=document.createElement('section');rootEl.className='pang-cannon-screen';rootEl.setAttribute('aria-label','Pang Pang Pang');rootEl.innerHTML='<main class="pang-cannon"><canvas class="ppc-canvas"></canvas><header class="ppc-hud"><div class="ppc-hearts"><img src="assets/home2/ic-heart.png" alt=""><span class="ppc-heart-count"></span></div><div class="ppc-score"><span>SCORE</span><span class="ppc-score-value">0</span></div><div class="ppc-progress"><span class="ppc-round-label">ROUND</span><span class="ppc-round-detail">1–8</span></div><button class="ppc-pause" aria-label="'+t('일시정지','Pause')+'">Ⅱ</button></header><div class="ppc-reticle" hidden><i class="ppc-rt-ring"></i><i class="ppc-rt-corners"></i></div><div class="ppc-labels"></div><div class="ppc-notice" aria-live="polite"></div><div class="rp-count ppc-count" hidden></div><div class="ppc-overlay"><div class="ppc-dialog"></div></div></main>';document.body.appendChild(rootEl);
  const $=s=>rootEl.querySelector(s),host=$('main'),canvas=$('canvas'),overlay=$('.ppc-overlay'),dialog=$('.ppc-dialog'),reticle=$('.ppc-reticle'),count=$('.ppc-count'),labels=$('.ppc-labels'),abort=new AbortController();let viewer=null,game=null,runId=null,closed=false,ready=false,blocked=false,raf=0,last=0,accum=0,clock=0,seen=0,lastPhase='',screenToken=0,settled=null,noticeUntil=0,adBusy=false,lastManualFire=-Infinity,renderKey='';const badges=new Map();
  const heartBadge=$('.ppc-hearts'),heartCount=$('.ppc-heart-count');
  const scoreValue=$('.ppc-score-value'),roundLabel=$('.ppc-round-label'),roundDetail=$('.ppc-round-detail');
  const roundProgress=$('.ppc-progress');
  const sinkNumber=document.createElement('span');
  sinkNumber.className='ppc-sink-number';
  const sinkSuffix=document.createTextNode('');
  let counterState=null,counterRound=null,lastSinks=0;
  let sinkPulse=null,halfwaySweep=null;
  function updateHudText(state){
   scoreValue.textContent=state?.score??0;
   roundLabel.textContent=state?'ROUND '+state.round:'ROUND';
   const target=state?.sinkTarget||0;
   const sinks=Math.min(state?.roundSinks||0,target);
   if(counterState!==state||counterRound!==state?.round){
    counterState=state;
    counterRound=state?.round;
    lastSinks=sinks;
    sinkPulse?.cancel();
    halfwaySweep?.cancel();
   }
   if(!state||state.bossPhase){
    const label=state?'BOSS':'1–'+C.rounds.length;
    if(roundDetail.textContent!==label)roundDetail.textContent=label;
    sinkPulse?.cancel();
    halfwaySweep?.cancel();
    return;
   }
   if(sinkNumber.parentNode!==roundDetail){
    roundDetail.replaceChildren(t('격침 ','SUNK '),sinkNumber,sinkSuffix);
   }
   if(sinkNumber.textContent!==String(sinks))sinkNumber.textContent=String(sinks);
   if(sinkSuffix.data!=='/'+target)sinkSuffix.data='/'+target;
   const previous=lastSinks;
   lastSinks=sinks;
   if(sinks<=previous||!sinkNumber.animate||root.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
   const lastShip=sinks===target-1;
   sinkPulse?.cancel();
   sinkPulse=sinkNumber.animate([
    {transform:'scale(1)'},
    {transform:lastShip?'scale(1.2)':'scale(1.12)',color:lastShip?'#ffd36a':'inherit',offset:.3},
    {transform:'scale(1)'}
   ],{duration:lastShip?340:200,easing:'ease-out'});
   const halfway=Math.ceil(target/2);
   if(previous<halfway&&sinks>=halfway){
    halfwaySweep?.cancel();
    const sweep=document.createElement('span');
    sweep.className='ppc-sink-sweep';
    sweep.setAttribute('aria-hidden','true');
    roundProgress.prepend(sweep);
    halfwaySweep=sweep.animate([{transform:'translateX(-100%)'},{transform:'translateX(100%)'}],{duration:580,easing:'ease-out'});
    halfwaySweep.finished.then(()=>sweep.remove(),()=>sweep.remove());
   }
  }
  let displayedHearts;
  function updateHearts(amount){
   if(amount===displayedHearts)return;
   displayedHearts=amount;
   heartCount.textContent=MG.Economy.formatK(amount);
   heartBadge.setAttribute('aria-label',t('하트 ','Hearts ')+amount);
  }
  updateHearts(MG.Economy.getHearts());
  const chargeSeconds=.075;
  let pendingShot=null,shotFlashAt=-Infinity;

  function queueShot({automated=false,targetId=null,boat=null}={}){
   if(game.state.victoryCinematic||(pendingShot&&(!automated||pendingShot.automated)))return false;
   // Prepare during the last part of the cooldown. Release still obeys both firing gates.
   if(!automated&&(Date.now()-lastManualFire<(C.rules.fireInterval-chargeSeconds)*1000||game.state.fireRemaining>chargeSeconds))return false;
   pendingShot={automated,targetId,boat,started:clock};
   return true;
  }

  function advanceShot(aim){
   if(game.state.victoryCinematic){pendingShot=null;return;}
   const shot=pendingShot;
   if(!shot||clock-shot.started<chargeSeconds)return;
   const now=Date.now();
   if(!shot.automated&&(now-lastManualFire<C.rules.fireInterval*1000||game.state.fireRemaining>1e-8))return;
   pendingShot=null;
   try{
    const latest=shot.automated?skillTarget(true):null;
    let target;
    if(latest){
     const [u,v]=viewer.projectWorld(latest.target);
     controls.steerTo(u,v,1);
     Object.assign(aim,controls.aim());
     paintReticle(aim);
     target=viewer.shotPoint(aim,latest.target[2]);
    }else if(shot.automated)return;
    else if(shot.targetId!=null){
     const weapon=game.state.enemyShots.find(p=>p.id===shot.targetId);
     target=weapon&&aimWeapon(aim,weapon);
    }else if(shot.boat!=null)target=aimBoat(aim,shot.boat);
    if(!target)return;
    if(game.fire(target,shot.automated,latest?latest.id:shot.targetId,latest?latest.boat:shot.boat)){
     if(!shot.automated)lastManualFire=now;
     processEvents();
    }
   }catch(e){error(e,()=>{hide();pause();});}
  }
  function portraitLock(){const orientation=root.screen?.orientation;if(!orientation?.lock)return;/* V1878 C 사용자: 가로 금지 — 전체화면이 아니어도(설치 앱) 세로 잠금 시도 */orientation.lock('portrait').catch(()=>{});/* V2320 C: 나갈 때 잠금을 풀면 가로로 돌아감 → 풀지 않음 */}document.addEventListener('fullscreenchange',portraitLock);portraitLock();
  // V1763 C: situational march music — intro (countdown, once), battle (loop), tense (1 heart or last 25% of the round, loop), victory/defeat (once). Crossfaded; missing files stay silent (V1767 C: old game BGM removed by user).
  const TRACKS={intro:['audio/pang-cannon/intro.mp3',false],battle:['audio/pang-cannon/battle.mp3',true],tense:['audio/pang-cannon/tense.mp3',true],boss:['audio/pang-cannon/boss.mp3',true],victory:['audio/pang-cannon/victory.mp3',false],allClear:['audio/pang-cannon/all-clear-victory-march.mp3',true],defeat:['audio/pang-cannon/defeat.mp3',false]},MUSIC_VOL=.42,tracks={};let musicMode=null;
  function track(k){if(tracks[k])return tracks[k];const a=new Audio(TRACKS[k][0]);a.loop=TRACKS[k][1];a.volume=0;a.preload='auto';a.addEventListener('error',()=>{a.dataset.missing='1';});return tracks[k]=a;}
  function musicWant(){if(!game||blocked||document.hidden||!Settings.get('music'))return null;const s=game.state;if(s.phase==='COUNTDOWN')return'intro';if(COMBAT.has(s.phase))return s.bossPhase?'boss':s.hearts===1?'tense':'battle';if(s.phase==='ROUND_CLEAR')return musicMode==='allClear'||musicMode==='victory'&&tracks.victory.ended?'allClear':'victory';/* V2325 C 사용자: 승리 음악(7초)이 끝나면 조용해지던 것 → 행진곡으로 이어짐 */if(s.phase==='ALL_CLEAR')return'allClear';if(s.phase==='GAME_OVER'||s.phase==='AD_CONTINUE')return'defeat';if(s.phase==='RESULT')return s.finalResult==='ALL_CLEAR'?'allClear':'defeat';return null;}
  function musicTick(dt){syncSea();let m=musicWant();if(m==='tense'&&track('tense').dataset.missing)m='battle';
   const a=m?track(m):null;if(m==='victory')track('allClear');
   if(m!==musicMode){
    musicMode=m;
    if(a){
     if(!a.loop)a.currentTime=0;
     if(!a.dataset.missing)a.play().catch(()=>{});
    }
   }
   const duck=performance.now()<duckUntil,k=Math.min(1,dt*(duck?14:3));for(const [key,a]of Object.entries(tracks)){const target=key===musicMode?MUSIC_VOL*(duck?.5:1):0;a.volume=Math.max(0,Math.min(1,a.volume+(target-a.volume)*k));if(target===0&&a.volume<.02&&!a.paused)a.pause();}}
  let coaching=false; // V2304 C 튜토리얼 동안 시간 정지
  function active(){return game&&!coaching&&['COUNTDOWN','NORMAL_COMBAT','ROUND_RESOLVING'].includes(game.state.phase)&&!document.hidden&&!blocked;}
  function audio(){musicTick(1);syncKrakenRoar();}
  const countdownVoice=new Audio('audio/pang-cannon/countdown-go.mp3');
  countdownVoice.preload='auto';
  countdownVoice.volume=.22;
  // V2269 C 사용자: 소리가 비어 있던 순간(하트 잃음·실드·스킬·바다에 빠짐·크라켄 경고와 파도·콤보)에 효과음. V2270 C 사용자: 웅장한 전투에 뿅·땡 소리 금지 → 큰북·대포·금관·무쇠·성벽 붕괴·파도·괴물 울음(review/make-war-sfx.py)
  const sfx=MG.GameSfx('audio/cannon-sfx-v2270.mp3',{shieldOn:[0.05,0.6],shieldBlock:[0.73,0.42],aiOn:[1.23,0.72],lockon:[2.78,0.5611],fire:[3.4211,0.4154],pang:[3.9165,0.4142],hit:[4.4106,0.3649],deny:[4.8555,0.24],hurt:[5.1755,0.7],breach:[5.9555,0.9],splash:[6.9355,0.42],bigSplash:[7.4355,1.1],slamWarn:[8.6155,0.75],waveWarn:[9.4455,1.05],waveLaunch:[10.5755,1.2],combo1:[11.8555,0.3],combo2:[12.2355,0.36],combo3:[12.6755,0.62],formation:[13.3755,1.05],horn:[14.5055,1.15],bossHorn:[15.7355,1.5],shipSink:[17.6355,0.95],incoming:[18.6655,0.45]},{limit:true,files:{...Object.fromEntries([1,2,3,4,5,6,7,8].map(n=>['boom'+n,'audio/cannon-boom'+n+'.mp3'])),aiHit1:'audio/cannon-aihit1-v2289.mp3',aiHit2:'audio/cannon-aihit2-v2289.mp3',aiHit3:'audio/cannon-aihit3-v2289.mp3',missile:'audio/cannon-missile-v2283.mp3',fleetdrum1:'audio/cannon-fleetdrum1-v2283.mp3',fleetdrum2:'audio/cannon-fleetdrum2-v2283.mp3'}});
  const VOL=/*크기*/{shieldOn:.2,shieldBlock:.69,aiOn:.16,aiHit1:1.1,aiHit2:1.1,aiHit3:1.1,lockon:.34,fire:.29,pang:.37,hit:.34,deny:.86,hurt:.49,breach:.4,splash:.41,bigSplash:.35,slamWarn:.49,waveWarn:.44,waveLaunch:.43,combo1:.83,combo2:.5,combo3:.81,formation:.41,horn:.24,bossHorn:.43,shipSink:.36,incoming:.21,missile:.91,fleetdrum1:.42,fleetdrum2:.42}/*끝*/;const lastAt={};
  function say(name,delay=0,rate=1,gap=0){const now=performance.now();if(gap&&now-(lastAt[name]||-1e9)<gap*1000)return;lastAt[name]=now;if(BIG.has(name))duckUntil=now+420;sfx.play(name,VOL[name],delay,rate);}
  // 큰 사건이 나면 배경음악이 잠깐 비켜 줌
  let duckUntil=0;const BIG=new Set(['hurt','breach','shipSink','bigSplash','waveLaunch','formation','horn','bossHorn','slamWarn','waveWarn','lockon']);
  // 대포·폭발음도 같은 통로로(겹쳐도 안 찢어짐). 거의 동시에 터지는 것은 하나로
  let boomAt=-1e9;function blastSound(vol,rate,delay=0){const now=performance.now();if(!delay&&now-boomAt<45)return;if(!delay)boomAt=now;sfx.play('boom'+(1+Math.floor(rnd(0,8))),vol,delay,rate);}
  // 타겟팅 = 연발 스킬: 처음(또는 2초 쉰 뒤) Lock on! → 이어 누르면 Fire!·Pang!·Hit! 돌아가며
  let shoutAt=-1e9,shoutIndex=0;function shout(){const now=performance.now();if(now-shoutAt>2000){shoutIndex=0;say('lockon');}else say(['fire','pang','hit'][shoutIndex++%3]);shoutAt=now;}
  // AI 가 싸우는 동안 맞힐 때마다 짧은 레이저 소리(세 가지가 돌아가며)
  let aiHitIndex=0;function aiHit(){if(!(game?.state.skills.find(k=>k.id==='ai')?.active>0))return;const now=performance.now();if(now-(lastAt.ai||-1e9)<110)return;lastAt.ai=now;say('aiHit'+(1+aiHitIndex++%3),.03);}
  // 적이 쏠 때: 대포 보스 = 우리 대포와 같은 폭음, 미사일 보스·잠수함 = 미사일 발사음, 두더지가 던지는 것·크라켄 = 그대로
  function enemyShotFx(e){const F=MG.PangCannonFleet,kind=F.isMid(e.boat)?'midsub':F.bossKind(e.boat,game.state.round);if(kind&&kind!=='kraken'){muzzleRing(e,kind);if(e.kind==='rocket')say('missile',0,rnd(.96,1.04));else if(Settings.get('sound')&&!document.hidden)blastSound(.6,rnd(.94,1.06));}else{throwFx(e.origin);say('incoming',.12,rnd(.9,1.12),.7);}}
  // 배가 여러 척 모이면 여러 배가 함께 북을 침(많을수록 크게)
  const DRUM_SHIPS=6;let drumAt=0,drumTurn=0;function fleetDrum(){if(!game||blocked||document.hidden||game.state.victoryCinematic||!COMBAT.has(game.state.phase)||clock<drumAt)return;drumAt=clock+.8;const F=MG.PangCannonFleet,s=game.state;let ships=0;for(let i=0;i<F.count;i++)if(!s.sunk[i]&&!F.isBoss(i)&&!F.isMid(i)){const b=F.sample(i,s.fleetSeconds||0,s.round);if(b.visible&&b.u>0&&b.u<1)ships++;}if(ships<DRUM_SHIPS)return;drumAt=clock+5.2;const name='fleetdrum'+(1+drumTurn++%2);sfx.play(name,VOL[name]*Math.min(1,.6+(ships-DRUM_SHIPS)*.04),0,rnd(.97,1.03));}
  // 성벽 앞바다: 전투 중에만 아주 작게 깔리는 파도와 바람
  const sea=new Audio('audio/pang-cannon/sea-v2270.mp3');sea.loop=true;sea.preload='auto';sea.volume=.22;
  function syncSea(){const on=game&&!blocked&&!document.hidden&&Settings.get('sound')&&(COMBAT.has(game.state.phase)||game.state.phase==='COUNTDOWN');if(on&&sea.paused)sea.play().catch(()=>{});else if(!on&&!sea.paused)sea.pause();}
  const krakenRoar=new Audio('audio/pang-cannon/kraken-roar-fade-v1973g.mp3');
  krakenRoar.preload='auto';
  krakenRoar.volume=.78;
  let playingRoar=null;
  function syncKrakenRoar(){
   const state=game?.state,wave=state?.krakenWave;
   const elapsed=wave?state.combatSeconds-wave.warnedAt:Infinity;
   if(!wave||!COMBAT.has(state.phase)||blocked||document.hidden||!Settings.get('sound')||elapsed>=2.39){
    if(playingRoar)krakenRoar.pause();
    playingRoar=null;
    return;
   }
   if(playingRoar===wave)return;
   playingRoar=wave;
   krakenRoar.currentTime=Math.max(0,elapsed);
   krakenRoar.play().catch(()=>{});
  }
  function paintCountdown(state){
   const elapsed=Math.max(0,C.countdown.duration-state.countdown);
   const step=Math.min(3,Math.floor((elapsed+1e-8)/C.countdown.step));
   const label=['3','2','1','GO'][step];
   if(count.textContent!==label){count.textContent=label;count.classList.toggle('is-go',step===3);}
  }
  function syncAudio(){
   countdownVoice.muted=!Settings.get('sound');
   audio();
  }
  const unsubscribe=Settings.onChange(syncAudio);
  function fx(kind){Settings.vibrate(kind==='warning'?[20,40,20]:kind==='hurt'?[25,35,25]:kind==='head'?25:12);if(!Settings.get('sound')||document.hidden)return;if(['hit','head','light','intercept'].includes(kind))blastSound(kind==='light'?.34:.6,(kind==='light'?1.35:1)*rnd(.94,1.06));}
  const handlers={onMove(dx,dy){if(!ready||blocked||!game||!COMBAT.has(game.state.phase))return;const c=game.state.cannon,s=viewer.projectWorld(c),p=viewer.groundAt(s[0]+dx/(host.clientWidth||1),s[1]+dy/(host.clientHeight||1),c[1]);if(p)game.moveCannon(p[0],p[2]);},onSkill(id){if(!game||blocked)return;if(!COMBAT.has(game.state.phase)){notify(t('전투 시작 후 사용','Use after the battle starts'),1);return;}{const sk=game.state.skills.find(k=>k.id===id);if(sk&&sk.cooldown>1e-8){say('deny');notify(t('쿨타임 ','Cooldown ')+Math.ceil(sk.cooldown)+t('초','s'),1);return;}if(id==='shield'&&game.state.shieldArmed){notify(t('실드 대기 중','Shield ready'),1);return;}}{const SK=MG.Skills;if(!SK||SK.getQuantity(id)<=0){notify(t('스킬이 없어요 — 상점에서 구매','No skill left — buy in the shop'),1.4);say('deny');return;}if(id==='targeting'&&!skillTarget(true)){say('deny',0,1,.4);return;}if(game.useSkill(id)){SK.consumeForMinigame(id);Settings.vibrate(12);if(id==='targeting')shout();else say({shield:'shieldOn',ai:'aiOn'}[id]);if(id==='targeting')targetingDone=false;}processEvents();updateHUD();}},onBlur(){pause();}},controls=MG.PangCannonControls.create(host,handlers);
  // V1762 C effects: muzzle flash = the mole game's 3-layer cannon fx; intercept pop; ice blast with smoke and shake.
  const fxLayer=document.createElement('div');fxLayer.className='ppc-fx';canvas.after(fxLayer);
  const shelterArea=document.createElement('div'),shelterLabel=document.createElement('span');
  shelterArea.className='ppc-ram-shelter';
  shelterArea.hidden=true;
  shelterArea.appendChild(shelterLabel);
  fxLayer.after(shelterArea);
  let lastShelterStatus='';
  function paintShelter(){
   const kraken=game?.krakenShelter(),shelter=kraken||game?.ramShelter();
   shelterArea.hidden=!shelter;
   if(!shelter)return;
   const cannonY=game.state.cannon[1];
   const limit=viewer.projectWorld([0,cannonY,shelter.z])[1]*100;
   const upper=kraken?viewer.projectWorld([0,cannonY,shelter.front])[1]*100:limit;
   shelterArea.style.top=upper+'%';
   shelterArea.style.bottom=kraken?(100-limit)+'%':'0%';
   const status=(kraken?'wall':'rear')+(shelter.safe?'-safe':'-warning');
   if(status===lastShelterStatus)return;
   lastShelterStatus=status;
   shelterArea.classList.toggle('is-wall',!!kraken);
   shelterArea.classList.toggle('is-safe',shelter.safe);
   shelterLabel.textContent=shelter.safe?t('피신 완료','In shelter'):kraken
    ?t('충격파 · ↑ 성곽 뒤로 피신','Shockwave · ↑ Shelter behind the wall')
    :t('↓ 아래로 피신','↓ Move to shelter');
  }
  // V1763 C: clay muzzle flash + smoke flipbooks (GPT imagegen), drawn pointing right with the hot core at (mu,mv).
  const mzFrames=n=>[1,2,3,4].map(i=>'assets/pang-cannon/fx-v1763c/'+n+'-'+i+'.webp'),MZ={flash:{frames:mzFrames('muzzle'),w:.17,aspect:232/512,mu:.016,mv:.553,fps:18,delay:0},smoke:{frames:mzFrames('msmoke'),w:.16,aspect:218/512,mu:.014,mv:.53,fps:6,delay:.08}};for(const k in MZ)for(const s of MZ[k].frames){const im=new Image();im.src=s;}
  const SMOKES=[1,2,3,4].map(i=>'assets/workshop/enhance-clay-v1741/smoke-'+i+'.png'),SPARKLES=[1,2,3,4].map(i=>'assets/workshop/enhance-clay-v1741/sparkle-'+i+'.png'),rnd=(a,b)=>a+Math.random()*(b-a);let hitStopUntil=0;
  function at(world){const s=viewer.projectWorld(world);return[s[0]*host.clientWidth,s[1]*host.clientHeight];}
  function spawn(src,x,y,w,cls,vars={},delay=0){const im=document.createElement('img');im.alt='';im.src=src;im.className=cls;im.style.left=x+'px';im.style.top=y+'px';im.style.width=w+'px';if(delay)im.style.animationDelay=delay+'s';for(const k in vars)im.style.setProperty(k,vars[k]);im.addEventListener('animationend',()=>im.remove(),{once:true});fxLayer.appendChild(im);return im;}
  function shake(px,ms){const k=[];for(let i=0;i<6;i++){const f=(1-i/6)*px;k.push({transform:'translate('+rnd(-f,f)+'px,'+rnd(-f,f)+'px)'});}k.push({transform:'translate(0,0)'}); /* V1780 C 사용자: 흔들림 때 화면 커짐(확대) 삭제 — 눈 아픔. 가장자리 틈은 .pang-cannon 바탕색으로 가림 */canvas.animate(k,{duration:ms});if(night.el&&!night.el.hidden)night.el.animate(k,{duration:ms});fxLayer.animate(k,{duration:ms});}
  function muzzleFx(){shotFlashAt=clock;viewer.kick?.();nightPulse(.18);reticle.animate([{transform:'translate(-50%,-50%) scale(.8)'},{transform:'translate(-50%,-50%) scale(1)'}],{duration:180,easing:'ease-out'});}
  // V1763 C: intercept = 6-frame clay mid-air blast (GPT imagegen) + the weapon's own fragments flying, spinning and falling.
  /* V2285 C: 폭발 = pang-cannon-boom.js. x·y·s = css 픽셀(s 는 폭발 반지름) */const burst=o=>viewer?.boom({at:clock,...o});
  // V1785 C 사용자: 던진 배가 터질 때 = 배 크기에 맞춰 큰 폭발 여러 개가 배 길이를 따라 차례로(작은 병사배 3개, 보스배·잠수함 7개)
  function iceImpactChips(world){
   if(root.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
   const [x,y]=at(world);
   for(let i=0;i<6;i++){
    const chip=document.createElement('i');
    const angle=rnd(-Math.PI,-.15),distance=rnd(10,26);
    chip.className='ppc-ice-chip';
    chip.style.left=x+'px';
    chip.style.top=y+'px';
    chip.style.setProperty('--chip-x',Math.cos(angle)*distance+'px');
    chip.style.setProperty('--chip-y',Math.sin(angle)*distance+'px');
    chip.style.setProperty('--chip-spin',rnd(-95,95)+'deg');
    chip.addEventListener('animationend',()=>chip.remove(),{once:true});
    fxLayer.appendChild(chip);
   }
  }
  function slamIceFx(world){
   if(world[2]>=C.rules.holeIceFrontZ)return;
   const [x,y]=at(world);
   burst({x,y,s:host.clientWidth*.13,kind:'dust',ground:true});
   iceImpactChips(world);
   boom(.55,.92);
   shake(6,210);
  }
  function shipImpactFx(world,finishing=false){
   const [x,y]=at(world);
   const reduced=root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
   if(!reduced)for(let i=0;i<(finishing?8:4);i++){
    const angle=i*(Math.PI*2/(finishing?8:4))+rnd(-.3,.3);
    const distance=rnd(finishing?26:14,finishing?58:32);
    const spark=document.createElement('i');
    spark.className='ppc-ship-spark';
    spark.style.left=x+'px';
    spark.style.top=y+'px';
    spark.style.setProperty('--spark-x',Math.cos(angle)*distance+'px');
    spark.style.setProperty('--spark-y',Math.sin(angle)*distance+'px');
    spark.style.setProperty('--spark-angle',angle+'rad');
    spark.addEventListener('animationend',()=>spark.remove(),{once:true});
    fxLayer.appendChild(spark);
   }
   if(!finishing){pop(x,y,'+10',false);boom(.42,1.13);hitStopUntil=clock+.04;}
  }
  function shipBlastFx(world,r,big,finishing=false){const [x,y]=at(world),e=at([world[0]+r,world[1],world[2]]),R=Math.max(40,Math.abs(e[0]-x)),n=big?5:3;nightPulse(.9);boom(1,finishing?.66:.8);
   if(finishing&&!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches)shake(big?9:6,200);
   for(let k=0;k<n;k++){const a=rnd(0,Math.PI*2),d=k?rnd(.35,.85):0;burst({x:x+Math.cos(a)*d*R,y:y+Math.sin(a)*d*R*.6,s:R*(k?rnd(.32,.48):.95),kind:big?'boss':'boat',at:clock+k*.11});if(k%2)setTimeout(()=>{if(!closed)boom(.45,1+rnd(0,.25));},k*110);}}
  function popFx(world,points,mini,kind){const [x,y]=at(world),w=host.clientWidth*(mini?.75:1);nightPulse(.35);burst({x,y,s:w*.15,kind});boom(.5,1.1+rnd(0,.15));const t=document.createElement('b');t.className='ppc-pop';t.textContent='+'+points;t.style.left=x+'px';t.style.top=y+'px';t.addEventListener('animationend',()=>t.remove(),{once:true});fxLayer.appendChild(t);hitStopUntil=clock+.05;reticle.animate([{transform:'translate(-50%,-50%) scale(1.3)',filter:'brightness(1.5) drop-shadow(0 0 8px #ffd54a)'},{transform:'translate(-50%,-50%) scale(1)'}],{duration:240,easing:'ease-out'});}
  function blastFx(world,big,kind='dynamite'){nightPulse(big?.6:.4);const [x,y]=at(world),w=host.clientWidth*(big?1.15:1);burst({x,y,s:w*.17,kind,ground:true});boom(big?.95:.65,big?.85:.95);shake(big?14:7,big?380:260);if(!big)Settings.vibrate(25);}
  // V1763 C war mood: round siren + banner, low-heart heartbeat, distant artillery flashes, throw sparks. Sounds are synthesized (no audio files).
  let actx=null,warnRound=0,beatAt=0,flashAt=0;
  function ac(){if(!Settings.get('sound')||document.hidden)return null;try{actx=actx||new (root.AudioContext||root.webkitAudioContext)();if(actx.state==='suspended')actx.resume();return actx;}catch(e){return null;}}
  function siren(boss){say(boss?'bossHorn':'horn');}/* V2270 C 사용자: 성곽 대 해적선 느낌 → 현대식 사이렌 대신 전투 뿔나팔과 북 */
  function thump(t0,f,v){const a=actx,o=a.createOscillator(),g=a.createGain();o.type='sine';o.frequency.setValueAtTime(f,t0);o.frequency.exponentialRampToValueAtTime(f*.5,t0+.12);g.gain.setValueAtTime(v,t0);g.gain.exponentialRampToValueAtTime(.001,t0+.18);o.connect(g).connect(a.destination);o.start(t0);o.stop(t0+.2);}
  function heartbeat(){const a=ac();if(!a)return;const t=a.currentTime;thump(t,70,.5);thump(t+.22,60,.35);}
  function distantBoom(){blastSound(.18,.75,.001);}
  const alertArt={tactic:'assets/pang-cannon/alerts/tactic-blue.webp',boss:'assets/pang-cannon/alerts/boss-red.webp'};
  for(const src of Object.values(alertArt))new Image().src=src;
  function fitWarHeading(copy,heading,detail){
   heading.style.fontSize='';
   let low=10,high=Math.floor(parseFloat(root.getComputedStyle(heading).fontSize)),best=low;
   const available=copy.clientHeight-detail.offsetHeight-4;
   while(low<=high){
    const size=Math.floor((low+high)/2);
    heading.style.fontSize=size+'px';
    const twoLines=Math.ceil(size*2.08)+1;
    if(heading.offsetHeight<=Math.min(available,twoLines)&&heading.scrollWidth<=heading.clientWidth){
     best=size;
     low=size+1;
    }else high=size-1;
   }
   heading.style.fontSize=best+'px';
  }
  function clearWarBanner(){
   host.querySelectorAll('.ppc-war').forEach(banner=>banner.remove());
   host.classList.remove('ppc-alert','ppc-alert--boss');
  }
  function warBanner(round,title,kind='tactic'){
   if(['GAME_OVER','ALL_CLEAR','RESULT'].includes(game?.state.phase))return;
   clearWarBanner();
   const banner=document.createElement('div');
   banner.className='ppc-war ppc-war--'+kind;
   banner.setAttribute('role','status');
   const art=document.createElement('img');
   art.src=alertArt[kind];
   art.alt='';
   const copy=document.createElement('div');
   copy.className='ppc-war-copy';
   const heading=document.createElement('b');
   heading.textContent=title||t('적 함대 접근!','ENEMY FLEET!');
   const detail=document.createElement('span');
   detail.textContent='ROUND '+round+(title?'':' · '+t('격침 ','SINK ')+C.sinkTarget(round));
   copy.append(heading,detail);
   banner.append(art,copy);
   banner.addEventListener('animationend',e=>{if(e.target===banner&&e.animationName==='ppc-war')banner.remove();});
   host.appendChild(banner);
   fitWarHeading(copy,heading,detail);
   document.fonts?.ready.then(()=>{
    if(banner.isConnected)fitWarHeading(copy,heading,detail);
   });
   host.classList.toggle('ppc-alert--boss',kind==='boss');
   host.classList.remove('ppc-alert');
   void host.offsetWidth;
   host.classList.add('ppc-alert');
   siren(kind==='boss');
   Settings.vibrate([60,80,60]);
  }
  function horizonFlash(){setTimeout(distantBoom,rnd(500,1200));}/* V2285 C 사용자: 바다 쪽 주황 섬광 삭제(뿌연 번짐), 먼 포성만 남김 */
  let fireAt=0;function fireShips(){const T=MG.PangCannonFleet.state.tactic,s=game?.state;if(!T||T.kind!=='fireship'||!s||clock<fireAt)return;fireAt=clock+.22;const F=MG.PangCannonFleet;for(let j=0;j<T.n;j++){const i=F.tac0+j;if(s.sunk[i])continue;const b=F.sample(i,s.fleetSeconds,s.round);if(!b.visible)continue;const [x,y]=at([b.x,b.waterY+b.scale*.45,b.z]),w=host.clientWidth*Math.max(.25,Math.min(1.2,40/b.z));spawn(MZ.flash.frames[1+Math.floor(rnd(0,2))],x+rnd(-.03,.03)*w,y,w*.1,'ppc-sp ppc-burn',{'--rot':(-90+rnd(-15,15))+'deg'});spawn(SMOKES[Math.floor(rnd(0,4))],x,y-w*.04,w*.09,'ppc-sp ppc-puff ppc-puff-dark',{'--dx':rnd(-6,6)+'px','--dy':-w*.12+'px','--rot':'0deg'});}}
  function warTick(){if(!game)return;fireShips();const s=game.state,fighting=COMBAT.has(s.phase);if(s.phase==='COUNTDOWN'&&warnRound!==s.round&&s.countdown>2.5){warnRound=s.round;warBanner(s.round);}const danger=fighting&&s.hearts===1;host.classList.toggle('ppc-danger',danger);if(danger&&clock>=beatAt){beatAt=clock+.95;heartbeat();}if(fighting&&clock>=flashAt){if(flashAt)horizonFlash();flashAt=clock+rnd(4,8);}}
  function throwFx(origin){const [x,y]=at(origin),w=host.clientWidth;spawn(SPARKLES[Math.floor(rnd(0,4))],x,y,w*.08,'ppc-sp ppc-sparkle',{'--dx':rnd(-8,8)+'px','--dy':-w*.03+'px','--rot':rnd(-40,40)+'deg'});spawn(SMOKES[Math.floor(rnd(0,4))],x,y,w*.07,'ppc-sp ppc-puff',{'--dx':rnd(-6,6)+'px','--dy':-w*.04+'px','--rot':'0deg'},.05);}
  // 보스가 대포·미사일을 쏘면 포구 구멍보다 조금 큰 옅은 도넛 연기가 나타났다 사라짐. 쏜 그 구멍을 계속 따라감(보스 이동·포탑 회전)
  const RING='assets/pang-cannon/muzzle-ring-v2283.webp',rings=[];new Image().src=RING;
  const RING_SIZE={cannon:.15,rocket:.088,bigsub:.15,midsub:.15},HATCH_DROP=.12; // 배 길이에 대한 고리 지름, 잠수함은 미사일 머리 끝 → 발사 구멍까지 내림
  function muzzleRing(e,kind){
   const el=document.createElement('img');el.alt='';el.src=RING;el.className='ppc-muzzle-ring'+(e.kind==='rocket'?' is-up':'');
   const ring={el,kind,index:e.boat,born:e.at-C.rules.throwPrepare};rings.push(ring);placeRing(ring);el.addEventListener('animationend',()=>{el.remove();rings.splice(rings.indexOf(ring),1);},{once:true});fxLayer.appendChild(el);
  }
  function placeRing({el,kind,index,born}){
   const now=game.state.fleetSeconds,b=MG.PangCannonFleet.sample(index,now,game.state.round),pos=viewer.throwOrigin(index,now,now-born);if(kind.endsWith('sub'))pos[1]-=b.scale*HATCH_DROP;
   const [x,y]=at(pos),length=2*Math.abs(at([b.x+b.scale*.5,b.waterY,b.z])[0]-at([b.x,b.waterY,b.z])[0]);el.style.left=x+'px';el.style.top=y+'px';el.style.width=length*RING_SIZE[kind]+'px';
  }
  // V1763 C: missed shots raise a clay water column on the sea; distant war smoke columns sit on the horizon.
  const SPLASH=[1,2,3,4,5].map(i=>'assets/pang-cannon/fx-v1763c/splash-'+i+'.webp');for(const s of SPLASH){const im=new Image();im.src=s;}
  function waterRipple(x,y,width,delay=0,victory=false){
   const ripple=document.createElement('i');
   ripple.className=victory?'ppc-shot-ripple ppc-shot-ripple--wide':'ppc-shot-ripple';
   ripple.style.left=x+'px';
   ripple.style.top=y+'px';
   ripple.style.width=width+'px';
   ripple.style.animationDelay=delay+'s';
   ripple.addEventListener('animationend',()=>ripple.remove(),{once:true});
   fxLayer.appendChild(ripple);
  }
  function splashFx(world,scale=1,aimed=false){const [x,y]=at(aimed?world:[world[0],-.18,world[2]]),d=Math.max(.25,Math.min(1,30/world[2]));
   if(aimed)waterRipple(x,y,Math.max(24,host.clientWidth*.16*d));
   const im=document.createElement('img');im.alt='';im.className='ppc-fb ppc-splash';im.style.left=x+'px';im.style.top=y+'px';im.style.width=host.clientWidth*.22*d*scale+'px';im.src=SPLASH[0];fxLayer.appendChild(im);let i=0;const iv=setInterval(()=>{if(++i>=SPLASH.length||!im.isConnected){clearInterval(iv);im.remove();return;}im.src=SPLASH[i];},1000/11);}
  // V1772 C: skill targets — weapons first (closest to impact, with lead), then the nearest boat.
  // 타겟팅(reach)은 조준점이 실제로 닿는 화면 안의 적만 고름 — 없으면 발사하지 않음
  function aimable(pos){const [u,v]=viewer.projectWorld(pos);return u>.06&&u<.94&&v>.06&&v<.84;}
  // 배는 가운데가 화면 밖이어도 선체 일부(선미·뱃머리)가 보이면 그 보이는 곳을 조준 — 가운데에서 가까운 곳부터
  function visibleHull(b){const half=C.boats[b.type].width*.45;for(let k=0;k<=8;k++)for(const side of k?[1,-1]:[1]){const pos=root.StudioRig.point(b.world,[side*half*k/8,.3,0]);if(aimable(pos))return pos;}return null;}
  function skillTarget(reach=false){const s=game.state,tg=game.autoTarget();if(tg&&(!reach||aimable(tg.target)))return{target:tg.target,id:tg.id,boat:null};const F=MG.PangCannonFleet;let best=null;for(let i=0;i<F.count;i++){if(s.sunk[i])continue;const b=F.sample(i,s.fleetSeconds||0,s.round);if(!b.visible)continue;if(!best||b.z<best.z){const pos=visibleHull(b);if(pos)best={i,z:b.z,pos};}}return best?{target:best.pos,id:null,boat:best.i}:null;}
  // V2284 C 사용자: 타겟팅 = 포구에서 나온 레이저가 적을 향해 훑어 가 고정되는 순간 발사(레이저는 조준점을 따라감)
  const LASER_LOCK=.22,LASER_END=.62;let laser=null,muzzleAt=null;
  function startLaser(){laser?.el.remove();const el=document.createElement('i');el.className='ppc-laser';el.innerHTML='<b></b><s></s><u></u>';fxLayer.appendChild(el);laser={el,born:clock,locked:false};}
  function laserFx(dt){
   if(!laser)return;const age=clock-laser.born;
   if(age>LASER_END||!game||!COMBAT.has(game.state.phase)||!muzzleAt){laser.el.remove();laser=null;return;}
   if(age<LASER_LOCK){const t=skillTarget(true);if(t){const s=viewer.projectWorld(t.target);controls.steerTo(s[0],s[1],Math.min(1,dt/Math.max(dt,(LASER_LOCK-.05-age)*.6)));}}
   else if(!laser.locked){laser.locked=true;laser.el.classList.add('is-lock');}
   const [x,y]=at(muzzleAt),a=controls.aim(),dx=a.u*host.clientWidth-x,dy=a.v*host.clientHeight-y;
   laser.el.style.setProperty('--r',Math.max(6,Math.abs(at([muzzleAt[0]+1,muzzleAt[1],muzzleAt[2]])[0]-x)*.92)+'px');/* 포구 반지름 */laser.el.style.left=x+'px';laser.el.style.top=y+'px';laser.el.style.width=Math.hypot(dx,dy)+'px';laser.el.style.rotate=Math.atan2(dy,dx)+'rad';laser.el.style.opacity=age<LASER_LOCK?.72+.28*Math.sin(age*90):Math.min(1,(LASER_END-age)/.2);
  }
  // Targeting = one automatic precise shot. AI = for 10 s the reticle glides to the target and the normal auto-fire shoots.
  let targetingDone=true;function skillFire(dt){const s=game?.state;if(!s||s.victoryCinematic||!COMBAT.has(s.phase)||blocked)return;const tgt=s.skills.find(k=>k.id==='targeting');if(tgt&&tgt.active>0&&!targetingDone){targetingDone=true;const t1=skillTarget(true);if(t1&&queueShot({automated:true,targetId:t1.id,boat:t1.boat})){pendingShot.started=clock+LASER_LOCK-chargeSeconds;startLaser();}}
   const ai=s.skills.find(k=>k.id==='ai');if(ai&&ai.active>0){const t2=skillTarget();if(t2){const sc=viewer.projectWorld(t2.target);controls.steerTo(sc[0],sc[1],Math.min(1,dt*9));}}}
  // V1772 C: round 2 night battle — dark moonlit overlay (cannon pool of light), stars/moon/moon-glint, boat lanterns, tower searchlights, flares, and light pulses from fire.
  const night={el:null,lights:[],mode:0,weather:null,flareAt:0,pulse:0};
  function nightBuild(mode){
   const layer=document.createElement('div');
   layer.className='ppc-night';
   if(mode>1&&!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
    const surface=document.createElement('canvas');
    surface.className='ppc-weather';
    surface.setAttribute('aria-hidden','true');
    const context=surface.getContext('2d');
    if(context){
     const snow=mode===3;
     const particles=Array.from({length:snow?40:68},()=>newWeatherParticle(snow,true));
     night.weather={surface,context,snow,particles};
     layer.append(surface);
    }
   }
   canvas.after(layer);
   night.el=layer;
   night.mode=mode;
  }
  // Each band lands in a different part of the scene and is drawn back to front.
  const weatherBands=[
   {size:.52,speed:.62,alpha:.48},
   {size:.76,speed:.82,alpha:.73},
   {size:1,speed:1,alpha:1}
  ];
  function newWeatherParticle(snow,initial=false){
   const roll=Math.random(),depth=roll<.34?0:roll<.78?1:2;
   return {x:rnd(-.08,1.14),y:rnd(-.28,-.02),depth,initial,landing:rnd(0,1),
    speed:snow?rnd(.11,.24):rnd(.85,1.4),phase:rnd(0,Math.PI*2),size:rnd(.65,1.5),
    canHit:depth===2&&Math.random()<.55};
  }
  function weatherHit(x,y,nx,ny,shapes){
   let first=Infinity;
   for(const {cx,cy,rx,ry} of shapes){
    if(Math.max(x,nx)<cx-rx||Math.min(x,nx)>cx+rx||ny<cy-ry||y>cy+ry)continue;
    const px=(x-cx)/rx,py=(y-cy)/ry,dx=(nx-x)/rx,dy=(ny-y)/ry;
    const c=px*px+py*py-1;
    if(c<=0)return 0;
    const a=dx*dx+dy*dy,b=px*dx+py*dy;
    const discriminant=b*b-a*c;
    if(a>0&&discriminant>=0){
     const contact=(-b-Math.sqrt(discriminant))/a;
     if(contact>=0&&contact<=1)first=Math.min(first,contact);
    }
   }
   return Number.isFinite(first)?first:null;
  }
  function paintWeather(dt){
   if(!night.weather)return;
   const weather=night.weather;
   const {surface,context,snow,particles}=weather;
   const width=host.clientWidth,height=host.clientHeight;
   const ratio=Math.min(1,480/Math.max(1,width));
   const w=Math.round(width*ratio),h=Math.round(height*ratio);
   if(!w||!h)return;
   if(surface.width!==w||surface.height!==h){surface.width=w;surface.height=h;}
   if(weather.aspect!==width/height){
    weather.aspect=width/height;
    const beach=MG.PangCannonViewMath.camera(weather.aspect).beach;
    const horizon=beach.horizon/beach.height,shore=beach.shore/beach.height;
    const waterDepth=shore-horizon;
    weather.landingBands=[
     [horizon+waterDepth*.04,horizon+waterDepth*.38],
     [horizon+waterDepth*.38,shore],
     [.94,1.06]
    ];
   }
   const shapes=viewer.weatherColliders();
   const step=Math.min(dt,.05);
   const recycle=[];
   context.clearRect(0,0,w,h);
   for(let depth=0;depth<weatherBands.length;depth++){
    const band=weatherBands[depth];
    const [start,end]=weather.landingBands[depth];
    context.beginPath();
    for(let i=0;i<particles.length;i++){
     const p=particles[i];
     if(p.depth!==depth)continue;
     const stop=start+(end-start)*p.landing;
     if(p.initial){
      p.y=rnd(-.12,stop);
      p.initial=false;
     }
     if(p.hold>0){
      p.hold-=step;
      if(p.hold<=0){recycle.push(i);continue;}
     }else{
      const wind=snow?-.015+.024*Math.sin(clock*2+p.phase):-.135;
      const x=p.x+wind*band.speed*step;
      const y=p.y+p.speed*band.speed*step;
      if(y>=stop){recycle.push(i);continue;}
      const contact=p.canHit?weatherHit(p.x,p.y,x,y,shapes):null;
      p.x+=(x-p.x)*(contact??1);
      p.y+=(y-p.y)*(contact??1);
      if(contact!==null)p.hold=snow?.95:.55;
     }
     const fade=p.hold>0?1:Math.min(1,(stop-p.y)/(snow?.028:.06));
     const size=p.size*band.size*fade;
     if(snow){
      const radius=size*1.45*ratio;
      context.moveTo(p.x*w+radius,p.y*h);
      context.arc(p.x*w,p.y*h,radius,0,2*Math.PI);
     }else{
      context.moveTo((p.x+.0045*size)*w,(p.y-.018*size)*h);
      context.lineTo(p.x*w,p.y*h);
     }
    }
    if(snow){
     context.fillStyle='rgba(228,242,255,'+(.68*band.alpha)+')';
     context.fill();
    }else{
     context.strokeStyle='rgba(171,211,250,'+(.47*band.alpha)+')';
     context.lineWidth=Math.max(.45,ratio*band.size);
     context.stroke();
    }
   }
   for(const i of recycle)particles[i]=newWeatherParticle(snow);
  }
  function clearNight(){
   MG.PangCannonNightFx=null;
   host.classList.remove('is-night');
   night.el?.remove();
   night.el=null;
   night.lights=[];
   night.mode=0;
   night.weather=null;
   night.flareAt=night.flareUntil=night.pulse=0;
  }
  function nightPulse(strength=.35){night.pulse=Math.max(night.pulse,strength);}
  function nightTick(dt){
   const s=game?.state;
   const mode=C.nightMode(s?.round);
   if(!mode||['PRE_GAME','RESULT'].includes(s.phase)){
    if(night.el||MG.PangCannonNightFx)clearNight();
    return;
   }
   if(night.mode!==mode){clearNight();nightBuild(mode);}
   host.classList.add('is-night');
   const w=host.clientWidth,h=host.clientHeight,cam=MG.PangCannonViewMath.camera(w/h);
   const hz=cam.beach.horizon/cam.beach.height*h,c=at([s.cannon[0],s.cannon[1]+1,s.cannon[2]]);
   if(clock>=night.flareAt&&COMBAT.has(s.phase)){if(night.flareAt){const f=document.createElement('i');f.className='ppc-flare';f.style.left=rnd(.2,.8)*w+'px';f.style.top=hz+'px';f.addEventListener('animationend',()=>f.remove(),{once:true});night.el.appendChild(f);const layer=night.el;setTimeout(()=>{if(night.el!==layer)return;night.pulse=Math.max(night.pulse,.8);night.flareUntil=clock+4;},900);}night.flareAt=clock+rnd(15,25);}
   night.pulse=Math.max(0,night.pulse-dt*1.6);const lit=Math.max(night.pulse,clock<(night.flareUntil||0)?.75:0);MG.PangCannonNightFx={mode,lit,cx:c[0]/w,cy:c[1]/h};
  }
  function paintNightLanterns(){
   if(!night.el)return;
   const state=game.state,F=MG.PangCannonFleet;
   const w=host.clientWidth,h=host.clientHeight;
   let count=0;
   for(let i=0;i<F.count;i++){
    if(state.sunk[i])continue;
    const boat=F.sample(i,state.fleetSeconds||0,state.round);
    if(!boat.visible)continue;
    const kind=F.bossKind(i,state.round);
    let x,y,span;
    if(F.isMid(i)||kind==='midsub'||kind==='bigsub'){
     const mast=viewer.submarineLantern(i);
     if(!mast)continue;
     x=mast.u*w;
     y=mast.v*h;
     span=mast.width*w;
    }else{
     const lightY=boat.waterY+boat.scale*.55;
     [x,y]=at([boat.x,lightY,boat.z]);
     span=Math.abs(at([boat.x+boat.scale*.5,lightY,boat.z])[0]-x);
    }
    let light=night.lights[count];
    if(!light){
     light=document.createElement('i');
     light.className='ppc-lantern';
     night.el.appendChild(light);
     night.lights.push(light);
    }
    light.hidden=false;
    const size=Math.max(5,Math.min(30,span*1.1));
    light.style.left=x+'px';
    light.style.top=y+'px';
    light.style.width=light.style.height=size+'px';
    light.style.opacity=(.65+.35*Math.sin(clock*6+i*1.7)).toFixed(2);
    count++;
   }
   for(let i=count;i<night.lights.length;i++)night.lights[i].hidden=true;
  }
  function aimWeapon(aim,weapon){
   if(!weapon.alive||weapon.age<(weapon.targetableAt??weapon.launchSeconds))return null;
   if(weapon.kind==='ship'&&viewer.aimAtShip)return viewer.aimAtShip(aim,weapon,clock);
   const [u,v]=viewer.projectWorld(weapon.pos);
   const dx=(u-aim.u)*host.clientWidth,dy=(v-aim.v)*host.clientHeight;
   return Math.hypot(dx,dy)<=(reticle.offsetWidth||68)/2?viewer.shotPoint(aim,weapon.pos[2]):null;
  }
  function aimBoat(aim,index){
   const state=game.state,F=MG.PangCannonFleet;
   if(state.sunk[index])return null;
   const boat=F.sample(index,state.fleetSeconds||0,state.round);
   if(!boat.visible||boat.dive>.3)return null;
   const aimHeight=boat.waterY+boat.scale*.3,w=host.clientWidth,h=host.clientHeight;
   const [u,v]=viewer.projectWorld([boat.x,aimHeight,boat.z]);
   const [edge]=viewer.projectWorld([boat.x+boat.scale*.5,aimHeight,boat.z]);
   const reach=(reticle.offsetWidth||68)/2+Math.abs(edge-u)*w*.6;
   return Math.hypot((u-aim.u)*w,(v-aim.v)*h)<=reach?viewer.shotPoint(aim,boat.z):null;
  }
  function autoFire(aim){
   if(!ready||blocked||!game||game.state.victoryCinematic||!COMBAT.has(game.state.phase))return false;
   for(const weapon of game.state.enemyShots){
    const target=aimWeapon(aim,weapon);
    if(target){queueShot({targetId:weapon.id});return true;}
   }
   // Enemy boats can still be aimed at when the reticle has no flying weapon.
   for(let i=0;i<MG.PangCannonFleet.count;i++){
    const target=aimBoat(aim,i);
    if(target){queueShot({boat:i});return true;}
   }
   return false;
  }
  // V1767 C: explosion sounds (existing cannon-boom1~8, Pixabay) at varied volume/pitch.
  function boom(vol=.6,rate=1){blastSound(Math.min(1,vol),rate);}
  // V1767 C sink: chain of small blasts on the deck → big blast, dark smoke rising while it sinks, mole leaps into the sea (3D, renderer), foam ring (renderer); boss adds slow-motion + white flash.
  function krakenSplashFx(world){
   splashFx(world,4.2);
   if(game.state.victoryCinematic){
    const [x,y]=at(world),width=host.clientWidth*.44;
    waterRipple(x,y,width,0,true);
    if(!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
     waterRipple(x,y,width*1.24,.24,true);
    }
   }
   boom(.92,.72);
   if(!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches)shake(9,240);
   Settings.vibrate([35,45,65]);
  }
  // 작은 배 = 한 방에 조각남, 보스 배 = 선체를 따라 연달아 터진 뒤 1.32초에 갈라짐(배 그림은 renderer fleet 이 같은 때에 조각으로 바꿈)
  function sinkFx(world,boss,points,impact=world,boat=-1){
   nightPulse(boss?.9:.55);const [x,y]=at(impact),w=host.clientWidth,s=game.state,F=MG.PangCannonFleet,b=boat>=0?F.sample(boat,s.fleetSeconds,s.round):null,big=!!boss||(boat>=0&&F.isMid(boat));
   const side=b?Math.abs(at([b.x+b.scale*.5,b.waterY,b.z])[0]-at([b.x,b.waterY,b.z])[0]):w*.1,[bx,by]=b?at([b.x,b.waterY,b.z]):[x,y],top=b?by-at([b.x,b.waterY+b.scale*.55,b.z])[1]:side;
   const bang=(v,r,sh,ms)=>{splashFx([world[0],-.18,world[2]-1]);boom(v,r);shake(sh,ms);};
   if(big){viewer?.bossBoom({hull:[bx-side,bx+side,by,top],at:clock});for(let k=0;k<6;k++)setTimeout(()=>{if(!closed)boom(.42,1.05+rnd(0,.25));},k*170);setTimeout(()=>{if(closed)return;bang(1,.75,16,520);Settings.vibrate([60,40,90]);bossSlow();},1320);}
   else{burst({x:bx,y:by-top*.5,s:Math.max(24,Math.min(w*.17,top*1.25)),kind:'boat'});bang(.8,.9,9,320);Settings.vibrate([30,30,40]);}
   pop(x,y-w*.05,'+'+points,boss);
  }
  let slowUntil=0;function bossSlow(){slowUntil=clock+.45;const f=document.createElement('i');f.className='ppc-whiteflash';f.addEventListener('animationend',()=>f.remove(),{once:true});host.appendChild(f);}
  function pop(x,y,text,big){const t=document.createElement('b');t.className='ppc-pop'+(big?' ppc-pop-big':'');t.textContent=text;t.style.left=x+'px';t.style.top=y+'px';t.addEventListener('animationend',()=>t.remove(),{once:true});fxLayer.appendChild(t);}
  function bossHud(){
   let el=$('.ppc-boss-hud');
   const state=game?.state;
   if(!state?.bossPhase||state.bossCleared||!COMBAT.has(state.phase)){
    if(el)el.hidden=true;
    return;
   }
   if(!el){
    el=document.createElement('div');
    el.className='ppc-boss-hud';
    el.innerHTML='<header><span></span><time class="ppc-boss-clock" role="timer" aria-live="off" hidden></time></header><div><i></i></div>';
    host.appendChild(el);
   }
   el.hidden=false;
   const title=el.querySelector('span'),timer=el.querySelector('time');
   const bossTitle=state.round===8?t('파이널 보스','FINAL BOSS'):t('보스 해적선','BOSS SHIP');
   if(title.textContent!==bossTitle)title.textContent=bossTitle;
   timer.hidden=state.finalBossRemaining==null;
   if(!timer.hidden){
    const seconds=Math.ceil(state.finalBossRemaining);
    const label=seconds>0?Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):t('0:00 시간 초과','0:00 TIME UP');
    if(timer.textContent!==label)timer.textContent=label;
    timer.classList.toggle('is-urgent',seconds<=30);
   }
   const fleet=MG.PangCannonFleet,slots=fleet.bossSlots.filter(i=>fleet.bossKind(i,state.round));
   const hp=slots.reduce((sum,i)=>sum+(state.sunk[i]?0:state.boatHp[i]),0);
   el.querySelector('i').style.width=(100*hp/(C.bossHpFor(state.round)*slots.length))+'%';
  }
  const provider=options.rewardedAd||{
   available:()=>typeof MG.Ads?.rewarded==='function',
   show:()=>MG.Ads.rewarded()
  };
  function adAvailable(){return rewardedAdAvailable(provider);}
  function hide(){screenToken++;clearCelebration();overlay.hidden=true;dialog.innerHTML='';last=0;if(ready&&!closed&&!raf)raf=requestAnimationFrame(frame);}
  function beginModal(){
   const token=++screenToken;
   clearCelebration();
   overlay.hidden=false;
   if(raf){cancelAnimationFrame(raf);raf=0;}
   last=0;
   accum=0;
   controls.setEnabled(false);
   controls.reset();
   return (fn,button)=>{
    if(closed||button.disabled||token!==screenToken)return;
    try{fn();}catch(e){error(e,fn);}
   };
  }
  function modal(title,description,buttons=[],extra=null){
   paintDialog(dialog,title,description,buttons,extra,beginModal());
  }
  function error(e,retry){console.error('PANG PANG CANNON',e);blocked=true;audio();modal(t('저장을 마치지 못했어요','Could not complete this action'),t('진행 상태를 유지했습니다. 다시 시도해 주세요.','Your session has been preserved. Please retry.'),[[t('다시 시도','Retry'),()=>{blocked=false;retry();}],[t('광장 복귀','Back to plaza'),close]]);}
  function notify(text,seconds=1){$('.ppc-notice').textContent=text;noticeUntil=clock+seconds;}
  async function showRewardedAd(){
   adBusy=true;
   try{return await runRewardedAd(dialog,()=>provider.show());}
   finally{adBusy=false;}
  }
  async function claimEntryHeart(){
   if(adBusy||!adAvailable())return;
   try{
    if(await showRewardedAd()===true){
     const hearts=MG.Economy.addHearts(1);
     if(!closed)updateHearts(hearts);
    }
   }catch(e){
    if(!closed)error(e,preGame);
   }
  }
  function resetToMenu(){
   clearNight();
   blocked=false;
   updateHudText();
   updateHearts(MG.Economy.getHearts());
   $('.ppc-pause').disabled=true;
   $('.ppc-notice').textContent='';
   host.classList.remove('ppc-hurt','ppc-shield');
   game?.dispose();
   game=null;
   bossHud();
   settled=null;
   lastPhase='';
   count.hidden=true;
   reticle.hidden=true;
   countdownVoice.pause();
   labels.innerHTML='';
   badges.clear();
  }
  function preGame(){
   if(closed)return;
   resetToMenu();
   const cannonLevel=MG.Workshop?.levelOf?.('weapon','cannon')||0;
   const burstChance=10+cannonLevel;
   const enhancement=document.createElement('p');
   enhancement.className='ppc-enhancement';
   enhancement.textContent=t('\uC5F0\uD0C0 \uBC1C\uB3D9 \uD655\uB960 ','Rapid-hit chance ')+burstChance+'%';
   modal(t('팡팡팡','Pang Pang Pang'),t('왼쪽 조이스틱으로 캐논을 움직이고, 오른쪽 조이스틱으로 조준창을 움직여요. 조준창에 무기가 들어오면 자동 발사! 격추하거나 피하세요!','Left stick moves the cannon, right stick moves the reticle. Weapons inside the reticle are fired at automatically. Shoot them down or dodge!'),[
    [t('게임 시작','Start'),newGame],
    [t('라운드 선택','Round select'),roundPicker],
    [t('광장 복귀','Back to plaza'),close],
    [entryHeartLabel(t),claimEntryHeart,!adAvailable()]
   ],enhancement);
   dialog.classList.add('ppc-dialog--entry');
   audio();
  }
  function roundPicker(){
   if(game){resetToMenu();audio();}
   /* V2326 C 사용자: 깬 라운드의 다음까지만 열림 */
   const open=(S.bestClear()?.clearedRound||0)+1,choices=C.rounds.map((_,i)=>[(i<open?'':'🔒 ')+'ROUND '+(i+1),()=>newGame(i+1),i>=open]);
   choices.push([t('뒤로','Back'),preGame,false,'ppc-round-back ws-action-frame']);
   modal(t('라운드 선택','Select round'),'',choices);
  }
  function newGame(round=1){
   if(!ready)return;
   const next=MG.PangCannonCore.create({
    heartBalance:MG.Economy,
    cannonEnhancementLevel:MG.Workshop?.levelOf?.('weapon','cannon')||0,
    cannonBurstChance:.10+(MG.Workshop?.weaponChanceBonus?.('cannon')||0),costumeEffects:MG.CostumeTeams?.activeEffects?.()||{}, /* 사용자: 장착 코스튬 효과를 팡팡캐논에도 */
    cannonStart:viewer.cannonStart(),
    cannonTravel:viewer.cannonTravel,
    foregroundScale:viewer.foregroundScale,
    playerFlightSeconds:MG.LaneCannon.FLIGHT_MS/1000,
    throwOrigin:viewer.throwOrigin?(index,time,age)=>viewer.throwOrigin(index,time,age):undefined,
    bonusShape:viewer.actorShape,
    radiusForWeapon:p=>viewer.radiusForWeapon?viewer.radiusForWeapon(p):MG.PangCannonFlight.radius(p),
    hitFlyingShip:viewer.hitFlyingShip?(p,a,b,r,from,to)=>viewer.hitFlyingShip(p,a,b,r,clock,from,to):undefined,
    playerProjectileRadius:viewer.playerProjectileRadius,
    originForTarget:target=>viewer.poseForTarget(target).muzzle,
    muzzleForTarget(target){
     return viewer.muzzleForShot(target,game.state);
    }
   });
   if(!next.start(['shield','targeting','ai'],round,false)){
    updateHearts(next.state.hearts);
    modal(t('하트가 없어요','No hearts left'),t('하트가 충전되면 게임을 시작할 수 있어요.','You can start once a heart refills.'),[
     [t('뒤로','Back'),preGame],[t('광장 복귀','Back to plaza'),close]
    ]);
    return;
   }
   MG.HitFx?.cannonSound({warmup:true});
   game?.dispose();
   clearNight();
   game=next;
   if(tracks.allClear)tracks.allClear.currentTime=0;
   failureArt=null;
   preloadDefeatArt(defeatArt.normal);
   runId=S.newId();
   warnRound=flashAt=hitStopUntil=beatAt=slowUntil=0;
   lastManualFire=-Infinity;
   settled=null;
   seen=clock=accum=last=0;
   blocked=false;
   pendingShot=null;
   shotFlashAt=-Infinity;
   $('.ppc-notice').textContent='';
   noticeUntil=0;
   labels.innerHTML='';
   badges.clear();
   hide();
   lastPhase='';
   audio();
   if(MG.GameCoach?.shouldShow('cannon'))tutorial();else updatePhase();
   updateHUD();
  }
  // V2304 C 사용자: 첫 판은 튜토리얼(game-coach.js)
  function tutorial(){
   const mine=game;coaching=true;count.hidden=true;reticle.hidden=false;
   const cannon=()=>{const r=host.getBoundingClientRect(),[x,y]=at(game.state.cannon),w=r.width*.24;return{x:r.left+x-w/2,y:r.top+y-w*.75,w,h:w*1.05};},stick=n=>()=>$('.ppc-stick-'+n);
   const steps=[
    {say:['왼쪽 조이스틱으로\n대포를 움직여요. 눌러 보세요!','Move the cannon\nwith the left stick. Try it!'],boxes:[{at:cannon,label:['대포','Cannon']},{at:stick('move'),label:['움직이기','Move']}],links:[[1,0]],tap:1},
    {say:['오른쪽 조이스틱으로 조준해요\n적에 맞추면 저절로 발사!','Aim with the right stick.\nIt fires by itself on target!'],boxes:[{at:reticle,label:['조준점','Sight']},{at:stick('aim'),label:['조준하기','Aim']}],links:[[1,0]],tap:1},
    {say:['위험할 때는 스킬!\n실드 · 타겟팅 · AI','In danger? Use skills!\nShield · Targeting · AI'],boxes:[{at:()=>{const a=controls.buttons.map(b=>b.getBoundingClientRect()).filter(r=>r.width);if(!a.length)return null;const x=Math.min(...a.map(r=>r.left)),y=Math.min(...a.map(r=>r.top));return{x,y,w:Math.max(...a.map(r=>r.right))-x,h:Math.max(...a.map(r=>r.bottom))-y};},label:['스킬','Skills']}]},
    {say:['날아오는 무기를 쏘아 막으세요\n맞으면 하트가 줄어요!','Shoot down incoming weapons.\nA hit costs a heart!'],boxes:[{at:heartBadge,label:['하트','Hearts'],tone:'bad'}]}];
   MG.GameCoach.start({id:'cannon',steps,alive:()=>!closed&&game===mine,onDone:()=>{coaching=false;reticle.hidden=true;last=0;if(!closed&&game===mine)updatePhase();}});
  }
  function pause(){
   if(!game||!game.pause())return;
   host.classList.remove('ppc-danger');
   countdownVoice.pause();
   count.hidden=true;
   reticle.hidden=true;
   accum=0;
   last=0;
   controls.reset();
   pauseMenu();
   audio();
  }
  function pauseMenu(){lastPhase='PAUSED';modal(t('일시정지','PAUSED'),'',[[t('▶ 계속하기','▶ Continue'),()=>{if(game.resume()){accum=0;last=0;hide();lastPhase='';updatePhase();audio();}}],[t('그만하기','Quit'),()=>{/* V2165 C 사용자: 일시정지에서 그만하기 = 하트 1개 사용 */MG.Economy.spendHeart();close();}]]);}
  let celebration=null;
  function clearCelebration(){
   celebration?.remove();
   celebration=null;
  }
  function celebrateClear(){
   if(celebration)return;
   const layer=createCelebration(rnd);
   if(!layer)return;
   celebration=layer;
   overlay.appendChild(layer);
  }
  const defeatArt={
   normal:['torch-out','cracked-ice','closed-gate'],
   finalBoss:['breached-wall','hourglass']
  };
  let failureArt=null;
  const loadedDefeatArt=new Map();
  function defeatArtUrl(art){return 'assets/pang-cannon/results/'+art+'.webp';}
  function preloadDefeatArt(pool){
   for(const art of pool){
    if(loadedDefeatArt.has(art))continue;
    const image=new Image();
    image.src=defeatArtUrl(art);
    loadedDefeatArt.set(art,image);
   }
  }
  function finalBossFailure(state){
   return state.timeOver||(state.round===C.rounds.length&&state.bossPhase);
  }
  function selectFailureArt(state){
   const pool=finalBossFailure(state)?defeatArt.finalBoss:defeatArt.normal;
   if(!failureArt)failureArt=pool[Math.floor(Math.random()*pool.length)];
   return defeatArtUrl(failureArt);
  }
  function canOfferContinue(state){
   return state.phase==='GAME_OVER'&&!state.timeOver&&state.hearts<=0&&adAvailable();
  }
  function clearReward(key,done){MG.Quest?.recordClear('cannon');MG.FlagCapsule.reward(key,done);}
  function settleResult(){
   if(!settled){
    game.finalize();
    settled=S.settle(game.state,runId);
    try{if(MG.Growth)MG.Growth.gamePlayed('pang-cannon');}catch(e){/* 무시 */}MG.Quest?.recordPlay('cannon');/* V2218 C 사용자: 게임 한 판 = 광장 두더지 경험치 */
   }
   return settled;
  }
  function finishFailure(action){
   try{settleResult();}catch(e){error(e,()=>finishFailure(action));return;}
   action();
  }
  function continueButtonLabel(){
   const label=document.createElement('span'),icon=document.createElement('img');
   label.className='ppc-continue-label';
   label.setAttribute('role','img');
   label.setAttribute('aria-label',t('광고 보고 이어가기','Watch ad and continue'));
   icon.src='assets/ui-approved-v1476/ad-icon.webp';
   icon.alt='';
   label.append(icon,t('이어가기','Continue'));
   return label;
  }
  function results(){
   if(!game)return;
   clearWarBanner();
   $('.ppc-notice').textContent='';
   const s=game.state,offer=canOfferContinue(s);
   if(!offer)try{settleResult();}catch(e){error(e,results);return;}
   blocked=false;
   lastPhase=s.phase;
   const allClear=s.finalResult==='ALL_CLEAR',coins=offer?C.coins(s.score):settled.coins;
   const buttons=[];
   if(offer)buttons.push([continueButtonLabel(),continueAd]);
   else if(allClear)buttons.push([t('다시 도전','Retry'),newGame]);
   else buttons.push([t('라운드 복귀','Round select'),roundPicker]);
   buttons.push([t('광장 복귀','Back to plaza'),offer?()=>finishFailure(close):close,false,
    buttons.length===0?'ppc-action ppc-back-only':null]);
   const title=allClear?'ALL CLEAR!':s.timeOver?t('시간 초과','TIME UP'):'GAME OVER';
   const source=allClear?'assets/pang-cannon/alerts/all-clear-ice.webp':selectFailureArt(s);
   const current=game,present=()=>{
    if(closed||game!==current)return;
    paintResult(dialog,{title,score:s.score,coins,win:allClear,source,buttons,t},beginModal());
    if(allClear)celebrateClear();
    audio();
   };
   if(allClear)clearReward('cannon-'+s.round,present);else present();
  }
  async function continueAd(){
   const current=game;
   if(adBusy||!current||!canOfferContinue(current.state)||!current.requestContinue(true))return;
   lastPhase='AD_CONTINUE';
   let resumed=false;
   try{
    const completed=await showRewardedAd();
    if(closed||game!==current||current.state.phase!=='AD_CONTINUE')return;
    resumed=current.completeContinue(completed===true);
   }catch(e){
    if(!closed&&game===current&&current.state.phase==='AD_CONTINUE')current.completeContinue(false);
   }
   if(!resumed){lastPhase='GAME_OVER';return;}
   failureArt=null;
   if(document.hidden)current.pause();
   lastPhase='';
   accum=0;
   last=0;
   updatePhase();
   audio();
  }
  function updatePhase(){if(!game||blocked||coaching||lastPhase===game.state.phase)return;const s=game.state;lastPhase=s.phase;count.hidden=s.phase!=='COUNTDOWN';reticle.hidden=!COMBAT.has(s.phase);if(s.phase!=='COUNTDOWN')countdownVoice.pause();if(!COMBAT.has(s.phase)){pendingShot=null;shotFlashAt=-Infinity;}if(s.phase==='COUNTDOWN'){
   hide();
   paintCountdown(s);
   countdownVoice.currentTime=0;
   countdownVoice.muted=!Settings.get('sound');
   if(!document.hidden)countdownVoice.play().catch(()=>{});
   audio();
  }else if(COMBAT.has(s.phase)){hide();}else if(s.phase==='ROUND_CLEAR'){
   try{S.recordClear(s,runId);}catch(e){lastPhase='';error(e,updatePhase);return;}
   const score=document.createElement('p');
   score.textContent=t('획득 점수 ','Score earned ')+(s.score-s.roundStartScore);
   const nextRound=()=>{
    if(!game.nextRound())return;
    hide();
    last=0;
    accum=0;
    lastPhase='';
    updatePhase();
   };
   audio();
   const current=game;
   clearReward('cannon-'+s.round,()=>{/* V2316 C 사용자: 다른 게임도 깨면 국기 캡슐 */
    if(closed||game!==current)return;
    modal('ROUND '+s.round+' CLEAR','',[
     [t('다음 라운드 도전','Next round'),nextRound],
     [t('광장 복귀','Back to plaza'),close]
    ],score);
    audio();
   });
  }else if(s.phase==='PAUSED')pauseMenu();else if(s.phase==='GAME_OVER'||s.phase==='ALL_CLEAR')results();}
  function processEvents(){if(!game)return;for(const e of game.state.events){if(e.serial<=seen)continue;seen=e.serial;if(e.type==='fire'){fx('fire');muzzleFx(e.target);}else if(e.type==='intercept'){fx('intercept');if(e.combo>=5)say(e.combo>=8&&e.combo%4===0?'combo3':'combo2',.1,rnd(.96,1.04));/* 북 두 번 → 세 번과 나팔. 3~4콤보의 북 한 번은 휴대폰에서 목탁처럼 들려 뺌 */aiHit();if(e.kind==='ship'){shipImpactFx(e.impact||e.pos,true);shipBlastFx(e.impact||e.pos,e.r||1,e.variant!==0,true);}else popFx(e.impact||e.pos,e.points,e.points<50,e.kind);notify((e.combo>=3?e.combo+' COMBO · ':'')+'+'+e.points,.6);}else if(e.type==='dodge'){fx('light');blastFx(e.pos,false,e.kind);}else if(e.type==='miss'&&e.pos)blastFx(e.pos,true,e.kind);else if(e.type==='bonusHit'){fx('hit');notify('+'+e.points,.6);}else if(e.type==='split')fx('light');else if(e.type==='enemyFire'&&e.origin)enemyShotFx(e);else if(e.type==='boatHit'){fx('hit');aiHit();popFx(e.pos,e.points,true,null);}else if(e.type==='cannonBurst'){fx('hit');notify(t('\uC5F0\uD0C0!','RAPID HIT!'),.65);}else if(e.type==='shipHit'){fx('hit');aiHit();shipImpactFx(e.pos);}else if(e.type==='slamWarn')say('slamWarn');else if(e.type==='slam')slamIceFx(e.pos);else if(e.type==='shipCrossedWall')warBanner(game.state.round,t('성곽 돌파!','WALL BREACH!'),'boss');else if(e.type==='shipCrash'){fx('hit');say('breach');shipBlastFx(e.pos,e.r||3,e.big);iceImpactChips(e.pos);shake(e.big?26:12,e.big?700:400);Settings.vibrate(e.big?[60,40,90]:[40]);}else if(e.type==='shieldBlock'){say('shieldBlock');Settings.vibrate([20,30,20]);notify(t('실드 방어!','SHIELD!'),.8);}else if(e.type==='skill')notify(e.id==='ai'?t('AI 자동 사격!','AI AUTO-FIRE!'):e.id==='shield'?t('실드 준비!','SHIELD READY!'):t('타겟팅!','TARGETING!'),.8);else if(e.type==='bossStart'){
    if(e.round===C.rounds.length)preloadDefeatArt(defeatArt.finalBoss);
    warBanner(e.round,e.round===8?t('파이널 보스 출현!','FINAL BOSS!'):t('보스 출현!','BOSS INCOMING!'),'boss');
   }else if(e.type==='midStart')warBanner(e.round,t('중간보스 출현!','MID-BOSS INCOMING!'),'boss');else if(e.type==='tactic')warBanner(game.state.round,t(e.name+'!',e.en+'!'));else if(e.type==='formationBroken'){fx('hit');say('formation');notify(t('진형 붕괴! ','FORMATION BROKEN! ')+'+'+e.points,1.2);}else if(e.type==='ramHit'){blastFx(e.pos,true);say('breach');if(e.fire)for(let k=0;k<3;k++)setTimeout(()=>{if(!closed)blastFx([e.pos[0]+rnd(-3,3),e.pos[1],e.pos[2]+rnd(-2,2)],false);},150+k*180);}else if(e.type==='krakenWaveWarn'){fx('warning');say('waveWarn');}else if(e.type==='krakenWaveLaunch'){Settings.vibrate(12);say('waveLaunch');}else if(e.type==='krakenSplash'){krakenSplashFx(e.pos);say('bigSplash');}else if(e.type==='boatSunk'){fx('hit');if(MG.PangCannonFleet.bossKind(e.boat,game.state.round)==='kraken'){
    const impact=e.impact||e.pos;
    shipImpactFx(impact,true);
    {const [ix,iy]=at(impact),w=host.clientWidth;for(let k=0;k<4;k++)burst({x:ix+(k?rnd(-.16,.16)*w:0),y:iy+(k?rnd(-.12,.08)*w:0),s:w*(k?rnd(.09,.13):.22),kind:'ink',at:clock+k*.16});}
    if(game.state.victoryCinematic&&!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches)bossSlow();
    const [x,y]=at(impact);pop(x,y,'+'+e.points,true);
   }else{sinkFx(e.pos,e.boss,e.points,e.impact,e.boat);say('shipSink',.05,e.boss?.85:rnd(.95,1.08));}aiHit();notify((e.boss?t('보스 격침! ','BOSS SUNK! '):t('격침! ','SUNK! '))+'+'+e.points,1);}else if(e.type==='shotMiss'&&viewer.isWaterAim(viewer.projectWorld(e.pos)[1])){/* V1914: sea splash is depth-tested in the 3D renderer so boats pass in front */say('splash',0,rnd(.9,1.15),.18);}else if(e.type==='hurt'){fx('hurt');say('hurt');host.classList.add('ppc-hurt');}}}
  function updateHUD(){if(!game)return;const s=game.state;updateHudText(s);updateHearts(s.hearts);$('.ppc-pause').disabled=!['COUNTDOWN','NORMAL_COMBAT','ROUND_RESOLVING'].includes(s.phase);controls.setEnabled(!blocked&&!s.victoryCinematic&&overlay.hidden&&COMBAT.has(s.phase));const qty=id=>MG.Skills?MG.Skills.getQuantity(id):0;controls.setSkills(s.skills.map(sk=>sk.id));for(const b of controls.buttons){const sk=s.skills.find(sk=>sk.id===b.dataset.skill);b.classList.toggle('is-empty',qty(b.dataset.skill)<=0||!COMBAT.has(s.phase)||(!!sk&&sk.cooldown>1e-8));b.dataset.cooldown=sk&&sk.cooldown>0?String(Math.ceil(sk.cooldown)):'';b.dataset.qty=String(qty(b.dataset.skill));b.classList.toggle('is-active',!!sk&&(sk.active>0||(sk.id==='shield'&&!!s.shieldArmed)));}host.classList.toggle('ppc-hurt',s.hurtRemaining>.8);host.classList.toggle('ppc-shield',!!s.shieldArmed||s.shieldUntil>s.combatSeconds);if(s.phase==='COUNTDOWN')paintCountdown(s);}
  function paintReticle(aim){
   reticle.style.left=aim.u*100+'%';
   reticle.style.top=aim.v*100+'%';
  }
  function frame(now){
   if(closed)return;
   raf=0;
   if(!overlay.hidden)return;
   raf=requestAnimationFrame(frame);
   const dt=last?Math.max(0,(now-last)/1000):0;
   last=now;
   if(document.hidden||blocked)return;
   if(dt>1&&active()){pause();return;}
   const aim=controls.update(Math.min(dt,.1));
   paintReticle(aim);
   reticle.classList.toggle('is-locked',autoFire(aim));
   if(active()){
    clock+=dt;
    accum+=Math.min(dt,.5)*(clock<slowUntil?.3:1);
    if(clock<hitStopUntil)accum=0;
    while(accum>=1/120&&active()){
     accum-=1/120;
     game.step(1/120);
     processEvents();
     updatePhase();
     if(blocked)break;
    }
   }else accum=0;
   nightTick(dt);
   const phase=game?.state.phase||'PRE_GAME';
   const key=[phase,aim.u,aim.v,root.innerWidth,root.innerHeight,root.devicePixelRatio].join(':');
   if(viewer&&(COMBAT.has(phase)||phase==='COUNTDOWN'||key!==renderKey)){
    viewer.setCannon(game?.state.cannon,game?.state.cannonHeading);
    if(COMBAT.has(phase)&&!blocked)advanceShot(aim);
    const squeeze=pendingShot?Math.max(0,Math.min(1,(clock-pendingShot.started)/chargeSeconds)):0;
    muzzleAt=viewer.render(aim,clock,game?.state||null,null,{squeeze,flashAge:clock-shotFlashAt})?.muzzle;
    paintNightLanterns();
    renderKey=key;
   }
   paintShelter();warTick();bossHud();skillFire(dt);laserFx(dt);fleetDrum();if(game)rings.forEach(placeRing);paintWeather(dt);musicTick(dt);syncKrakenRoar();updateHUD();
   if($('.ppc-notice').textContent&&clock>=noticeUntil)$('.ppc-notice').textContent='';
  }
  function visibility(){if(document.hidden){pause();last=0;}audio();}
  function close(){
   if(closed)return;
   closed=true;
   abort.abort();
   cancelAnimationFrame(raf);
   const sounds=[...Object.values(tracks),countdownVoice,krakenRoar,sea];
   for(const audio of sounds)audio.pause();
   sfx.close();
   const cleanup=()=>{
    clearNight();
    document.removeEventListener('fullscreenchange',portraitLock);
    controls.dispose();
    game?.dispose();
    viewer?.dispose();
    for(const audio of sounds){audio.removeAttribute('src');audio.load();}
    unsubscribe();
    document.removeEventListener('visibilitychange',visibility);
    root.removeEventListener('pagehide',onPageHide);
    document.body.classList.remove('ppc-ad-active');
    rootEl.remove();
    options.onClose?.();
   };
   if(options.transitionOut)options.transitionOut(rootEl,cleanup);else cleanup();
  }
  $('.ppc-pause').addEventListener('click',pause);document.addEventListener('visibilitychange',visibility);root.addEventListener('pagehide',onPageHide);
  function onPageHide(){
   try{if(game?.state.phase==='GAME_OVER')settleResult();}catch(e){console.error('PANG PANG CANNON settlement',e);}
   close();
  }
  function loading(){
   const bar=document.createElement('div');
   bar.className='ppc-loading-bar';
   bar.setAttribute('role','progressbar');
   bar.setAttribute('aria-label',t('팡팡팡 로딩 중','Loading Pang Pang Pang'));
   modal(t('로딩 중','Loading'),'',[],bar);
   dialog.classList.add('ppc-dialog--loading');
  }
  async function prepare(){try{loading();S.recover();if(!viewer)viewer=await MG.PangCannonRenderer.create(canvas,{signal:abort.signal,onLost(){pause();error(Error('Graphics context lost'),close);}});if(closed){viewer.dispose();return;}ready=true;blocked=false;viewer.render(controls.aim(),0);await viewer.warm(controls.aim());if(closed){viewer.dispose();return;}preGame();raf=requestAnimationFrame(frame);}catch(e){if(!closed)error(e,prepare);}}
  await prepare();return{close,state:()=>game?.state||null,stats:()=>viewer?.stats()};
 }
 MG.PangCannon={open,paintDialog,paintResult,paintMoleResult,clearMoleResult,createCelebration,entryHeartLabel,rewardedAdAvailable,runRewardedAd,moleResultArt:MOLE_RESULT_ART,isActive:()=>!!document.querySelector('.pang-cannon-screen')};
})(window);
