(function(root){'use strict';const MG=root.MoleGame,C=MG.NeonSnakeCore,S=MG.NeonSnakeStore,Settings=root.FGH.Settings;
 const recordArt='assets/result/neon-snake-record-result.webp';
 async function open(options={}){
  if(document.querySelector('.neon-snake'))return false;
  const en=Settings.get('lang')==='en',t=(ko,eng)=>en?eng:ko,host=document.createElement('section');host.className='neon-snake ns-board-layout';host.setAttribute('aria-label','NEON SNAKE');
  host.innerHTML="<div class=\"ns-machine\"><div class=\"ns-field-space\"><div class=\"ns-board\"><header class=\"ns-top\"><div class=\"ns-status-row\"><div class=\"ns-heart-badge\"><img alt=\"\"><span></span></div><div class=\"ns-objective\" hidden><span class=\"ns-candy-icon\" aria-hidden=\"true\"></span><span class=\"ns-candy-progress\"></span></div><div class=\"ns-mole-count\" hidden><span class=\"ns-mole-icon\" aria-hidden=\"true\"><img alt=\"\"><img class=\"ns-mole-blink\" alt=\"\"></span><span class=\"ns-mole-count-value\"></span></div><button type=\"button\" class=\"ns-pause ppc-pause\"></button></div></header><div class=\"ns-playfield\"><canvas></canvas><div class=\"ns-playfield-fx\"><div class=\"ns-arrow\" hidden>➜</div><div class=\"ns-notice\" aria-live=\"polite\"></div></div></div></div></div><div class=\"ns-nine-pad\"></div></div><div class=\"ns-overlay\"><div class=\"ns-dialog\"></div></div><div class=\"ppc-overlay ns-result-overlay\" role=\"dialog\" aria-modal=\"true\" hidden><div class=\"ppc-dialog\"></div></div>";
  document.body.appendChild(host);const $=sel=>host.querySelector(sel),overlay=$('.ns-overlay'),resultOverlay=$('.ns-result-overlay'),dialog=$('.ns-dialog'),fieldFx=$('.ns-playfield-fx'),machine=$('.ns-machine'),topBar=$('.ns-top'),heartBadge=$('.ns-heart-badge'),canvas=$('.ns-playfield canvas'),ninePad=$('.ns-nine-pad'),arrow=$('.ns-arrow'),notice=$('.ns-notice');let state=null,renderer=null,closed=false,raf=0,last=0,accum=0,clock=0,countdown=0,resultDelay=0,seenEvent=0,eatUntil=0,noticeUntil=0,settled=null,renderedState='',inAction=false,screenToken=0,storageBlocked=false,ready=false,foodFloats=[];
  const assetController=new AbortController();
  const adProvider=options.rewardedAd||{available:()=>typeof MG.Ads?.rewarded==='function',show:()=>MG.Ads.rewarded()};
  const bgmTracks=['audio/bgm-home-1.mp3','audio/bgm-home-3.mp3','audio/bgm-game-1.mp3'].map(src=>({src,audio:new Audio()}));
  const countVoice=new Audio(),defeatBgm=new Audio();
  const audioAssets=[...bgmTracks,{src:'audio/mole-countdown-go.mp3',audio:countVoice},{src:'audio/pang-cannon/defeat.mp3',audio:defeatBgm}];
  for(const {audio} of audioAssets){audio.preload='auto';audio.loop=audio!==countVoice;audio.volume=audio===countVoice ? .28 : .25;}
  let bgm=bgmTracks[0].audio,audioContext=null,sfxOut=null;
  const countStep=.65,countGo=3*countStep,countEnd=countGo+.36;
  let countShown=-1;
  let motion=null,camera=null,heartBase=0,candyPulse=null,tailJoin=null;
  let hitButton,hitPointer=null,spinStart=0,strike=null,attackSide=0;
  // V2019 C: 짧게 탭해도 최소 0.4초는 누른 것과 같게(회전+타격 판정)
  // V2025 C 사용자: 한 번 누르면 약 0.94초 회전(6π/20). V2027 C: 회전 속도 3배(렌더러 SPIN_SPEED=60) → 9바퀴
  const TAP_SPIN=3*2*Math.PI/20;let releaseAt=null,aiSpinStart=0,aiSpinUntil=0;
  // V2020 C: 돌주먹(킹판취) 구매 시에만 착용·타격·스킬, 미구매면 일반 광장 두더지(타격·스킬 꺼짐)
  // V2043 C 사용자: 갖고 있어도 착용하지 않으면 광장 두더지 → 보유(owns)가 아니라 착용 무기(equippedWeapon)로 판단
  const hasFists=MG.ItemInventory?.equippedWeapon?.()==='alipunch';
  // V2030 C 사용자: 돌주먹 무적 — 별사탕 먹을 때 20%(+제작소 강화 단계×1%p, 강화5=25%) 발동, 5초, 벽·공격물에 안 죽음. 연출은 두더지팡 무적 그대로
  // V2032 C 사용자: 네온 스네이크 무적 시간 5 → 10초
  const INVINCIBLE_CHANCE=.2,INVINCIBLE_SECONDS=10;let invincibleRemaining=0;
  // V2049 C 사용자: 스킬 칸 = 원래 스킬 그림만(금색 메달 테두리·색 바탕 지움, 이미지젠) + 보라 회로판, 그 외 스킬은 원래 아이콘
  const NEON_SKILL_ART={shield:'assets/neon-snake-pad-v1/skill-shield.webp',targeting:'assets/neon-snake-pad-v1/skill-targeting.webp',ai:'assets/neon-snake-pad-v1/skill-ai.webp'};
  const invincibleCount=document.createElement('div');invincibleCount.className='invincible-countdown ns-invincible-count';invincibleCount.hidden=true;invincibleCount.setAttribute('aria-hidden','true');
  let activeSkills=[],aiRemaining=0,fistFlights=[],heroCircle=null;const HERO_CIRCLE={/* V2316 C 사용자: 실드는 마법진 없이 몸 둘레 빛만 */targeting:{color:[1,.5,.16],emblem:2},ai:{color:[.15,1,.82],emblem:3}};
  const rockNodes=new Map(),strikeDuration=.22,swingDuration=.11/* V2208 C 사용자: 주먹 휘두르는 동작만 2배 빠르게(펀치 간격·바위 뒤 멈춤은 그대로 .22) */,skillButtons=[],FIST_FLIGHT=.42,FIST_ROLLS=2,FIST_WIND=.17;let shotSide=1,fistPose=null,fistSmashes=[];
  let shieldOnAt=null;
  const reduceMotion=root.matchMedia?.('(prefers-reduced-motion: reduce)');
  const icons=MG.NeonSnakeRenderer.rewardIcons,objective=$('.ns-objective'),pauseButton=$('.ns-pause');
  const moleIcon='assets/neon-snake-hud-v1/mole-captain.webp'/* V2259 C 사용자: 별·두더지 = 하트와 같은 클레이 재질 */,moleCount=$('.ns-mole-count'),moleCountValue=$('.ns-mole-count-value');
  const moleBlinkIcon='assets/neon-snake-hud-v1/mole-captain-blink.webp';
  const candyIcon=$('.ns-candy-icon');
  pauseButton.setAttribute('aria-label',t('일시정지','Pause'));
  pauseButton.textContent='Ⅱ';
  function active(){return !document.hidden&&(state?.state==='playing'||state?.state==='clearChoice'||state?.state==='perfectClear'||state?.state==='results'&&state.finalResult!=='gameOver');}
  function syncMusic(){if(document.hidden||state?.state!=='countdown'||!Settings.get('sound'))countVoice.pause();if(active()&&Settings.get('music'))bgm.play().catch(()=>{});else bgm.pause();if(!document.hidden&&Settings.get('music')&&state?.state==='results'&&state.finalResult==='gameOver')defeatBgm.play().catch(()=>{});else defeatBgm.pause();if(audioContext){const silent=!Settings.get('sound')||document.hidden||!state||['paused','clearConfirm','clearChoice','tutorial'].includes(state.state);sfxOut.gain.value=silent?0:1;}}
  const minimap=document.createElement('canvas');
  minimap.className='ns-minimap';minimap.width=240;minimap.height=240;minimap.hidden=true;
  minimap.setAttribute('role','img');
  minimap.setAttribute('aria-label',t('별사탕 위치와 현재 화면 범위','Map of candies and the current view'));
  const miniContext=minimap.getContext?.('2d');
  topBar.appendChild(minimap);
  const unsub=Settings.onChange(syncMusic);
  // 사용자: 효과음이 나왔다 안 나왔다 함(펀치 같은 옛 소리만 남) → 게임마다 소리 장치를 새로 만들지 않고, 첫 화면에서 열려 늘 소리가 나는 타격음 장치를 같이 씀
  function unlockAudio(){if(!Settings.get('sound'))return;try{audioContext=audioContext||MG.HitFx.audioContext();if(!audioContext)return;if(!sfxOut){sfxOut=audioContext.createGain();sfxOut.connect(audioContext.destination);}if(audioContext.state!=='running')audioContext.resume().catch(()=>{});sfxLoad();}catch(e){/* Audio is optional. */}}
  // V2264 C 사용자: 효과음이 부족함 → 별·점프·스킬·보스 필살기마다 전용 소리(직접 합성 review/make-snake-sfx-all.py, 한 파일에서 [시작,길이]로 잘라 씀)
  const SFX={eat:[0.05,0.32],gold:[0.45,0.75],jump:[1.28,0.3],turn:[1.66,0.07],bump:[1.81,0.24],hurt:[2.13,0.42],steal:[2.63,0.42],shieldOn:[3.13,0.85],shieldBlock:[4.06,1.05],charge:[5.19,0.22],launch:[5.49,0.6],aiOn:[6.17,0.7],aiOff:[6.95,0.45],power:[7.48,1.05],deflect:[8.61,0.4],bossIn:[9.09,1.5],warn:[10.67,0.95],fire:[11.7,1.0],gust:[12.78,1.05],bolt:[13.91,1.15],poison:[15.14,0.85],ice:[16.07,1.0],water:[17.15,1.05],shadow:[18.28,0.85],slip:[19.21,0.5],stun:[19.79,0.95],yuck:[20.82,0.5],whirl:[21.4,0.62],freeze:[22.1,0.85],thaw:[23.03,0.7]};
  let whirlAt=-9,sfxBuffer=null,sfxWait=null,eatChain=0,eatAt=-9;const sfxLast={};
  // V2267 C 사용자: 새 버전 직후 효과음이 안 나다가 나중에 남 → sw.js 가 5초 넘으면 포기하던 것. 준비용 표시(X-Mole-Asset-Preparation)로 끝까지 받고, 게임을 여는 동안 미리 풀어 둠
  function sfxLoad(){if(!sfxWait)sfxWait=fetch('audio/snake-sfx-v2266.mp3',{headers:{'X-Mole-Asset-Preparation':'1'},signal:root.AbortSignal?.timeout?.(12000)/* 받다가 멈추면 다시 받음 */}).then(r=>{if(!r.ok)throw Error('Snake sound '+r.status);return r.arrayBuffer();}).then(b=>new(root.OfflineAudioContext||root.webkitOfflineAudioContext)(1,1,44100).decodeAudioData(b)).then(b=>{sfxBuffer=b;}).catch(()=>{sfxWait=null;});}
  sfxLoad();
  // 또 안 나면 까닭을 알 수 있게: 3초 뒤에도 그대로면 왼쪽 위 오류 표시에 한 번 남김(출시 때 fps 표시와 함께 삭제)
  let sfxTold=false;
  function sfxTrouble(ctx){if(sfxTold)return;sfxTold=true;setTimeout(()=>{if(closed||document.hidden)return;if(sfxBuffer&&ctx.state==='running'){sfxTold=false;return;}root.__saveDiag?.('효과음 '+(sfxBuffer?'파일O':'파일X')+' 장치 '+ctx.state);},3000);}
  function playSfx(name,volume=.7,rate=1){
   if(!Settings.get('sound')||document.hidden)return;unlockAudio();const ctx=audioContext,cut=SFX[name];if(!ctx||!cut)return;if(!sfxBuffer||ctx.state!=='running')sfxTrouble(ctx);if(!sfxBuffer){sfxLoad();return;}sfxOut.gain.value=1;
   const now=ctx.currentTime;if(now-(sfxLast[name]??-9)<(name==='eat'||name==='turn'?.04:.12))return;sfxLast[name]=now;
   const source=ctx.createBufferSource(),gain=ctx.createGain();gain.gain.value=volume;source.buffer=sfxBuffer;source.playbackRate.value=rate;source.connect(gain);gain.connect(sfxOut);source.start(0,cut[0],cut[1]);
  }
  // 별을 이어 먹으면 음이 도·레·미·솔·라·도로 올라감
  function eatSound(){eatChain=clock-eatAt<2.2?eatChain+1:0;eatAt=clock;playSfx('eat',.62,Math.pow(2,[0,2,4,7,9,12][Math.min(5,eatChain)]/12));}
  const input=MG.NeonSnakeInput.create(direction=>{if(state&&C.reserve(state,direction)){Settings.vibrate(8);playSfx('turn',.5);updatePlayUi();}}),down=new Set();
  function bindDirection(button,direction){
   button.dataset.direction=direction;button.setAttribute('aria-label',direction);
   button.addEventListener('pointerdown',e=>{
    e.preventDefault();
    if(down.has(e.pointerId)||!ready||!overlay.hidden&&state?.state!=='countdown')return;
    down.add(e.pointerId);unlockAudio();button.setPointerCapture?.(e.pointerId);
    dpadArt.dataset.tilt=direction;/* V2051 C 사용자: 누른 방향으로 십자 키가 입체로 기울어짐 */
    input.push(direction,e.timeStamp,e.pointerId);
   });
   for(const name of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(name,e=>{down.delete(e.pointerId);if(dpadArt.dataset.tilt===direction)delete dpadArt.dataset.tilt;});
  }
  function bindHit(button){
   hitButton=button;
   function press(id){
    // V2051 C 사용자: 큰 버튼 1개 = 평소 PUNCH(돌주먹 착용 시만), 넘을 수 있는 순간엔 JUMP 로 바뀜
    if(state?.state==='playing'&&bigJump()){state.jumpArmed=true;hitButton.classList.add('is-pressed');unlockAudio();return;}
    if(!hasFists||state?.state!=='playing')return;
    if(releaseAt!==null){hitPointer=id;releaseAt=null;return;}
    if(hitPointer!==null)return;
    hitPointer=id;spinStart=clock;hitButton.classList.add('is-attacking');unlockAudio();
   }
   function release(id){
    hitButton.classList.remove('is-pressed');
    if(hitPointer!==id)return;
    if(clock<spinStart+TAP_SPIN){hitPointer='tap';releaseAt=spinStart+TAP_SPIN;return;}
    hitPointer=null;hitButton.classList.remove('is-attacking');
   }
   button.addEventListener('pointerdown',e=>{e.preventDefault();if(e.button!==undefined&&e.button!==0)return;press(e.pointerId);if(hitPointer===e.pointerId)button.setPointerCapture?.(e.pointerId);});
   for(const name of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(name,e=>release(e.pointerId));
   button.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();press('keyboard');}});
   button.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();release('keyboard');}});
   button.addEventListener('blur',()=>release('keyboard'));
  }
  function resetAttack(){hitPointer=null;releaseAt=null;strike=null;hitButton.classList.remove('is-attacking');hitButton.disabled=true;}
  const arrows={up:'↑',left:'←',right:'→',down:'↓'};
  // V2049 C 사용자: 점수·콤보는 버튼판에서 빼서 위 상황판 아래 한 줄(영어)로
  const keypadStats={};
  {
   const row=document.createElement('div');row.className='ns-score-row';
   for(const stat of ['score','combo']){
    const box=document.createElement('span'),title=document.createElement('span'),value=document.createElement('span');
    box.className='ns-score-item is-'+stat;title.className='ns-key-stat-label';title.textContent=stat.toUpperCase();
    value.className='ns-key-stat-value';value.textContent='0';
    // V2051 C 사용자: 두더지팡 게임 상황판 아이콘 그대로(SCORE 트로피·COMBO 불꽃, index.html .ms-ic 와 같은 그림)
    const icon=document.createElement('span');icon.className='ns-score-icon';icon.setAttribute('aria-hidden','true');
    icon.innerHTML=stat==='score'?'<img alt="" src="assets/hud-clay-v2228/trophy.webp">':'<img alt="" src="assets/neon-snake-hud-v1/flame-outer.webp"><img class="ns-flame-inner" alt="" src="assets/neon-snake-hud-v1/flame-inner.webp">';/* V2259 C 사용자: 두더지팡 불꽃을 안팎으로 나눠 안쪽만 타오름 */
    box.append(icon,title,value);row.append(box);keypadStats[stat]=value;
   }
   const statusRow=$('.ns-status-row'),col=document.createElement('div');col.className='ns-hud-col';topBar.insertBefore(col,statusRow);col.append(statusRow,row);
  }
  // V2049 C 사용자: 버튼판 = 리듬팡 네온 분위기의 네온 스네이크 전용 회로판(이미지젠) — 위 PUNCH·↑·JUMP / ←·무적 시간·→ / 스킬·↓·스킬
  const nineKeys=[
   // V2050 C 사용자: 스킬과 PUNCH·JUMP 위치 바꿈 — 위 스킬·↑·스킬 / ←·무적 시간·→ / PUNCH·↓·JUMP
   {action:'skill-left'},{direction:'up'},{action:'skill-middle'},{action:'skill-right'},
   {direction:'left'},{action:'center'},{direction:'right'},
   {action:'hit',label:'PUNCH'},{direction:'down'}
  ];
  // V2051 C 사용자 참고 그림: 왼쪽 큰 원형 십자 이동판(그림 위에 투명 방향 버튼), 오른쪽 위 스킬 2개, 오른쪽 아래 큰 버튼(PUNCH↔JUMP). 위치는 CSS
  const dpadArt=document.createElement('span');dpadArt.className='ns-dpad-art';dpadArt.setAttribute('aria-hidden','true');
  // V2051 C 사용자: 십자 키는 이미지젠 대신 코드로 그림(SVG) — 짙은 금속 십자(테두리는 바깥만) + 청록 화살표 + 가운데 오목
  dpadArt.innerHTML='<svg viewBox="0 0 100 100"><defs><linearGradient id="nsDpadFill" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100"><stop offset="0" stop-color="#4b5665"/><stop offset="1" stop-color="#1b212b"/></linearGradient><radialGradient id="nsDpadDimple" cx=".5" cy=".62" r=".6"><stop offset="0" stop-color="#3a4452"/><stop offset="1" stop-color="#141921"/></radialGradient></defs>'
   +'<g class="ns-dpad-rim" stroke="#6ff4ff" stroke-width="3.4"><rect x="30" y="2" width="40" height="96" rx="9"/><rect x="2" y="30" width="96" height="40" rx="9"/></g>'
   +'<g fill="url(#nsDpadFill)"><rect x="30" y="2" width="40" height="96" rx="9"/><rect x="2" y="30" width="96" height="40" rx="9"/></g>'
   // V2053 C 사용자: 십자 키는 한 몸 — 누른 쪽으로 통째로 기울어짐(CSS), 기운 쪽은 어둡고 반대쪽은 밝게(빛 받는 면)
   +[['up','0','100','0','0'],['down','0','0','0','100'],['left','100','0','0','0'],['right','0','0','100','0']].map(([d,x1,y1,x2,y2])=>'<linearGradient id="nsTilt-'+d+'" gradientUnits="userSpaceOnUse" x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></linearGradient><g class="ns-tiltshade ns-tiltshade-'+d+'" fill="url(#nsTilt-'+d+')"><path d="M39 2H61A9 9 0 0 1 70 11V30H89A9 9 0 0 1 98 39V61A9 9 0 0 1 89 70H70V89A9 9 0 0 1 61 98H39A9 9 0 0 1 30 89V70H11A9 9 0 0 1 2 61V39A9 9 0 0 1 11 30H30V11A9 9 0 0 1 39 2Z"/></g>').join('')
   +'<circle cx="50" cy="50" r="11" fill="url(#nsDpadDimple)" stroke="#0b0e13" stroke-width="1"/>'
   +'<g class="ns-dpad-arrows" fill="none" stroke="#6ff4ff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path class="ns-arrow-up" d="M50 27V11M43 18l7-7 7 7"/><path class="ns-arrow-down" d="M50 73v16M43 82l7 7 7-7"/><path class="ns-arrow-left" d="M27 50H11M18 43l-7 7 7 7"/><path class="ns-arrow-right" d="M73 50h16M82 43l7 7-7 7"/></g></svg>';
  // V2051 C 사용자: 큰 버튼 = 테두리(버튼 ::after)와 알맹이(.ns-big-cap)를 따로 → 알맹이만 깊게 눌림
  const bigCap=document.createElement('span');bigCap.className='ns-big-cap';bigCap.setAttribute('aria-hidden','true');
  const bigLabel=document.createElement('span');bigLabel.className='ns-big-label';bigLabel.setAttribute('aria-hidden','true');bigCap.append(bigLabel);
  nineKeys.forEach(({direction,label='',action},index)=>{
   const button=MG.LaneControls.makeSimpleKey(index,'');
   if(direction){bindDirection(button,direction);button.setAttribute('aria-label',arrows[direction]);}
   else {
    button.disabled=true;
    if(action){
     button.dataset.action=action;
     if(label)button.setAttribute('aria-label',label);
     if(action==='hit'){bindHit(button);button.append(bigCap);}
     else if(action==='center')button.setAttribute('aria-hidden','true');
     else {
      const slot=document.createElement('span'),count=document.createElement('span'),time=document.createElement('span');
      slot.className='lane-item lane-item--empty ns-skill-slot';slot.setAttribute('aria-hidden','true');
      count.className='ns-skill-count';count.hidden=true;
      // V2028 C 사용자: 스킬 남은 시간은 왼쪽 아래, 개수는 오른쪽 아래 그대로
      time.className='ns-skill-time';time.hidden=true;
      button.append(slot,count,time);
      button.setAttribute('aria-label',t('스킬','Skill'));
      const slotIndex=skillButtons.length;
      skillButtons.push({button,slot,count,time});
      // V2267 C: 이동판을 누른 채 스킬을 누르면 휴대폰이 클릭을 안 만들어 무시되던 것 → 손가락이 닿는 순간 켜짐(클릭은 키보드용)
      button.addEventListener('pointerdown',e=>{if(e.button===0){unlockAudio();activateSkill(slotIndex);}});
      button.addEventListener('click',e=>{if(!e.detail)activateSkill(slotIndex);});
     }
    }
    else button.setAttribute('aria-hidden','true');
   }
   ninePad.appendChild(button);
  });
  ninePad.appendChild(dpadArt);
  function hide(){screenToken++;overlay.hidden=true;dialog.innerHTML='';overlay.classList.remove('ns-count-shade');}
  function hideResult(){if(!resultOverlay.hidden)MG.PangCannon.clearMoleResult(resultOverlay);}
  // V2267 C 사용자: 보스 대결 창 버튼이 처음에 안 눌리고 누른 느낌도 없음 → 이동판에 손가락을 댄 채 누르면 휴대폰이 클릭으로 쳐 주지 않던 것. 두 번째 손가락도 눌리게 하고, 누르는 동안 눌린 모양
  host.addEventListener('pointerdown',e=>{
   const button=e.target.closest?.('.ns-overlay button,.ns-result-overlay button,.ns-pause,[data-action^=skill-]');if(!button||button.disabled)return;button.classList.add('is-pressed');const pressedAt=performance.now();
   const end=ev=>{if(ev.pointerId!==e.pointerId)return;for(const type of ['pointerup','pointercancel'])root.removeEventListener(type,end,true);setTimeout(()=>button.classList.remove('is-pressed'),Math.max(0,110-(performance.now()-pressedAt)));/* 짧게 눌러도 들어간 모양이 보이게 */
    if(ev.type==='pointerup'&&!e.isPrimary&&!button.dataset.action&&button.isConnected&&document.elementFromPoint(ev.clientX,ev.clientY)?.closest('button')===button)button.click();};
   for(const type of ['pointerup','pointercancel'])root.addEventListener(type,end,true);
  },true);
  // V2267 C 사용자: '광장 복귀' 버튼은 어느 창에서나 같은 아이보리색
  function markPlaza(box){for(const b of box.querySelectorAll('button'))if(b.textContent.trim()===t('광장 복귀','Back to plaza'))b.classList.add('is-plaza');}
  function show(title,description,buttons,extra,cannonStyle=false){
   hideResult();
   const token=++screenToken;
   overlay.hidden=false;overlay.classList.remove('ns-count-shade');overlay.classList.toggle('ppc-overlay',cannonStyle);
   dialog.className=cannonStyle?'ppc-dialog':'ns-dialog';
   input.clear();down.clear();resetAttack();
   function dispatch(fn,button){
    if(inAction||closed||button.disabled||screenToken!==token)return;
    inAction=true;
    try{unlockAudio();fn();}catch(e){error(e,fn);}finally{inAction=false;}
   }
   if(cannonStyle){MG.PangCannon.paintDialog(dialog,title,description,buttons,extra,dispatch);markPlaza(dialog);return;}
   dialog.replaceChildren();
   if(title){const h=document.createElement('h2');h.textContent=title;dialog.appendChild(h);}
   if(description){const p=document.createElement('p');p.textContent=description;dialog.appendChild(p);}
   if(extra)dialog.appendChild(extra);
   const actions=document.createElement('div');
   actions.className='ns-actions';
   for(const [label,fn,secondary] of buttons){
    const button=document.createElement('button');
    button.className='ns-action'+(secondary?' secondary':'');button.textContent=label;
    button.addEventListener('click',()=>dispatch(fn,button));actions.appendChild(button);
   }
   markPlaza(actions);
   dialog.appendChild(actions);
  }
  function error(err,retry){storageBlocked=!!state?.finalResult;console.error('NEON SNAKE',err);show(t('저장 또는 불러오기를 완료하지 못했어요','Could not save or load'),t('진행 상태를 유지했습니다. 다시 시도해 주세요.','Your current session is preserved. Please retry.'),[[t('다시 시도','Retry'),retry||selection],[t('광장 복귀','Back to plaza'),close,true]]);}
  function notify(text,seconds=1.5){notice.textContent=text;noticeUntil=clock+seconds;}
  function positionAtCell(element,x,y,arena,camera){const [left,top]=MG.NeonSnakeRenderer.projectCell(x,y,arena,camera);element.style.left=left*100+'%';element.style.top=top*100+'%';}
  function drawTargets(arena){
   // V2048 C 사용자: 돌 위 숫자 없앰(금 간 모습만) → 여기서는 불덩이 경고 점선만
   const targets=state.weapons;
   for(const [rock,element] of rockNodes){
    if(!targets.includes(rock)){element.remove();rockNodes.delete(rock);}
   }
   for(const rock of targets){
    if(!rockNodes.has(rock)){
     // V2035 C: 바위 그림은 3D 그림판에서 그림 → 여기서는 남은 횟수 숫자만(공격물은 기존 그대로)
     // V2038 C: 불덩이 광석 그림도 3D 판에서 → 여기서는 경고 대기 중 날아올 줄의 붉은 점선만
     const element=document.createElement('span');element.className='ns-weapon-warn';element.setAttribute('aria-hidden','true');
     fieldFx.prepend(element);rockNodes.set(rock,element);
    }
    const element=rockNodes.get(rock);
    {
     element.hidden=!(rock.wait>0);if(element.hidden)continue;
     const v=C.DIR[rock.direction],end={x:v.x?(v.x>0?arena.width-1:0):rock.x,y:v.y?(v.y>0?arena.height-1:0):rock.y};
     const [x1,y1]=MG.NeonSnakeRenderer.projectCell(rock.x,rock.y,arena,camera),[x2,y2]=MG.NeonSnakeRenderer.projectCell(end.x,end.y,arena,camera);
     element.classList.toggle('is-vertical',!!v.y);
     element.style.left=Math.min(x1,x2)*100+'%';element.style.top=Math.min(y1,y2)*100+'%';
     element.style.width=Math.abs(x2-x1)*100+'%';element.style.height=Math.abs(y2-y1)*100+'%';
    }
   }
  }
  // V2036 C 사용자: 이펙트 영상 참고 — 공용 효과 그림(assets/fx-v1, GPT)을 칸 위에 잠깐 띄움(다른 게임에서도 같은 그림·클래스 사용 가능)
  function effectAt(src,cls,x,y,extra){
   if(reduceMotion?.matches||!state)return null;
   const el=document.createElement('img');el.className='ns-fx '+cls;el.alt='';el.src=src;
   if(extra)for(const [k,v] of Object.entries(extra))el.style.setProperty(k,v);
   fieldFx.append(el);positionAtCell(el,x,y,C.ARENAS[state.arenaId],camera);
   el.addEventListener('animationend',()=>el.remove(),{once:true});return el;
  }
  // V2036 C 사용자: 돌 타격음 = 두더지팡 돌주먹(킹판취) 타격음(hit-fx.js 의 hit1~4 무작위). 장착 무기 판단이 roundWeapon 이라 칠 때만 잠깐 알리펀치로 알림
  // V2039 C: 로켓 펀치 길 — 정면(반 칸 앞, 좌/우 주먹 자리)에서 출발해 바라보는 방향으로 직진, 목표 줄에서 90° 꺾음.
  // 목표가 뒤쪽이면 앞으로 반 칸 나가 옆으로 꺾고, 목표 줄에서 다시 90° 꺾어 맞춤
  function fistPath(origin,f,side,target){
   const px=-f.y,py=f.x,start={x:origin.x+f.x*.5+px*.3*side,y:origin.y+f.y*.5+py*.3*side};
   const ahead=(target.x-start.x)*f.x+(target.y-start.y)*f.y;
   if(ahead>=0){const corner={x:f.x?target.x:start.x,y:f.y?target.y:start.y};return [start,corner,target];}
   const out={x:start.x+f.x*.5,y:start.y+f.y*.5},turn={x:f.x?out.x:target.x,y:f.y?out.y:target.y};
   return [start,out,turn,target];
  }
  // V2264 C 사용자: 대각선 금지, 무조건 직선으로 가다 90도로만 꺾임 — 보스 꼬리는 몸이 지나갈 칸이 정해져 있으므로 도착할 때의 칸을 미리 겨눔
  function shotCell(e,seconds){if(!e.target.rivalTail)return e.target;const r=state.boss?.rival,n=r?.body.length||0;if(n<2)return {x:e.x,y:e.y};const moves=r.stun>0?0:Math.max(0,Math.floor((r.acc||0)+seconds*1000/C.ARENAS[state.arenaId].stepMs*C.BOSSES[state.boss.id].speed)-(r.pending||0));return r.body[Math.max(1,n-1-moves)];}
  const cleanPath=p=>{const o=p.filter((q,i)=>!i||Math.hypot(q.x-p[i-1].x,q.y-p[i-1].y)>.001);return o.length>1?o:[p[0],{x:p[0].x+.001,y:p[0].y}];},pathLength=p=>p.reduce((s,q,i)=>i?s+Math.hypot(q.x-p[i-1].x,q.y-p[i-1].y):0,0);
  // 지금 겨눈 자리(조준 고리): 돌은 그대로, 보스 꼬리는 걷는 자리를 따라감
  function fistAim(e,progress){if(!e.target.rivalTail)return e.target;const b=state.boss?.rival?.body,n=b?.[b.length-1];if(!n)return e;const o=motion?.rivalPrevious?.body,p=o?.[b.length-1]??n,k=Math.abs(p.x-n.x)+Math.abs(p.y-n.y)<=2?progress:1;return {x:p.x+(n.x-p.x)*k,y:p.y+(n.y-p.y)*k};}
  function fistFlightTime(origin,f,side,target){const p=fistPath(origin,f,side,target);let L=0;for(let i=1;i<p.length;i++)L+=Math.hypot(p[i].x-p[i-1].x,p[i].y-p[i-1].y);return Math.min(.9,.25+L*.07);}
  function asStoneFist(fn){const prev=MG.roundWeapon;MG.roundWeapon='alipunch';try{fn();}finally{MG.roundWeapon=prev;}}
  function stoneFistSound(){if(MG.HitFx?.punch)asStoneFist(()=>MG.HitFx.punch());}
  // V2052 C 사용자: 타격 때 버튼판 바탕이 번쩍임 — 색 = 돌 하늘·불덩이 주황·벽/꼬리 맞음 빨강(점수 글자 색과 같은 계열)
  function impactAt(x,y,flash='#5ff3ff'){
   ninePad.style.setProperty('--flash',flash);
   if(!effectAt('assets/fx-v1/impact-burst.webp','ns-fx-impact',x,y))return;
   fieldShake();
  }
  function fieldShake(){
   const field=$('.ns-playfield');field?.classList.remove('ns-shake');void field?.offsetWidth;field?.classList.add('ns-shake');
   // V2052 C 사용자: 타격 때 아래 버튼판 안쪽 사각형도 버튼들과 같이 흔들림(바깥 큰 상자는 그대로)
   ninePad.classList.remove('ns-shake');void ninePad.offsetWidth;ninePad.classList.add('ns-shake');
  }
  // V2048 C 사용자: 벽·돌 앞에 10초 막히면 끝 → 마지막 3초는 선두 위에 빨간 3·2·1(바뀔 때마다 통 커짐·진동)
  let stuckNode=null,stuckShown=0;
  function updateStuck(arena){
   const left=state.state==='playing'&&!state.invincible?Math.ceil((C.STUCK_LIMIT-(state.stuckMs||0))/1000):9;
   const show=left<=3&&left>0&&(state.stuckMs||0)>0;
   if(!show){if(stuckNode)stuckNode.hidden=true;stuckShown=0;return;}
   if(!stuckNode){stuckNode=document.createElement('span');stuckNode.className='ns-stuck-count';stuckNode.setAttribute('aria-hidden','true');fieldFx.append(stuckNode);}
   stuckNode.hidden=false;
   if(stuckShown!==left){stuckShown=left;stuckNode.textContent=String(left);stuckNode.classList.remove('is-tick');void stuckNode.offsetWidth;stuckNode.classList.add('is-tick');Settings.vibrate(30);}
   positionAtCell(stuckNode,state.body[0].x,state.body[0].y,arena,camera);
  }
  // V2048 C 사용자: 점수 획득을 잘 보이게 — 얻은 자리에서 '+점수'가 통 튀어 올라 떠오르며 사라짐(돌=하늘, 불덩이=주황, 점프=연두)
  function scoreFloat(x,y,points,kind){
   if(!state||!points)return;
   const el=document.createElement('span');el.className='ns-float ns-score-float is-'+kind;el.textContent='+'+points;el.setAttribute('aria-hidden','true');
   fieldFx.appendChild(el);foodFloats.push({el,start:clock,x,y,dur:.9});
  }
  function wordFloat(x,y,text){const el=document.createElement('span');el.className='ns-float ns-score-float is-guard';el.textContent=text;el.setAttribute('aria-hidden','true');fieldFx.appendChild(el);foodFloats.push({el,start:clock,x,y:y-.75,dur:1});}
  // V2035 C 사용자: 바위가 부서지면 연기(기존 제작소 연기 그림)가 피어오르며 사라짐
  function rockSmoke(e){
   const arena=C.ARENAS[state.arenaId];
   for(let i=0;i<3;i++){
    const el=document.createElement('img');el.className='ns-rock-smoke';el.alt='';el.src='assets/workshop/enhance-clay-v1741/smoke-'+(1+(i+e.x+e.y)%4)+'.png';
    el.style.setProperty('--dx',((i-1)*38)+'%');el.style.animationDelay=(i*60)+'ms';
    fieldFx.append(el);positionAtCell(el,e.x,e.y,arena,camera);
    el.addEventListener('animationend',()=>el.remove(),{once:true});
   }
  }
  function updateInvincibleFx(){
   const on=!!state?.invincible&&!state.finalResult;
   // V2036 C 사용자: 무적 카운트다운은 가운데 타격 버튼 안에('타격' 글자는 그대로)
   if(!invincibleCount.isConnected)(ninePad.querySelector('[data-action=center]')||hitButton).append(invincibleCount);/* V2049 C 사용자: 무적 남은 시간 = 버튼판 가운데 칸 */
   invincibleCount.hidden=!on;
   const label=on?String(Math.max(1,Math.ceil(invincibleRemaining))):'';
   if(invincibleCount.textContent!==label)invincibleCount.textContent=label;
  }
  function updateSkills(){
   const skills=MG.Skills;
   for(const [i,{button,slot,count,time}] of skillButtons.entries()){
    const id=activeSkills[i]||'',skill=id&&skills?.skillById(id),qty=skill?skills.getQuantity(id):0;
    const active=id==='shield'&&state?.shield||id==='ai'&&aiRemaining>0;
    if(slot.dataset.skill!==id){
     slot.dataset.skill=id;button.dataset.skill=id;slot.replaceChildren();slot.classList.toggle('lane-item--empty',!skill);
     if(skill){const icon=document.createElement('img');icon.src=NEON_SKILL_ART[id]||skill.icon;icon.alt='';slot.append(icon);}
    }
    count.hidden=!skill;count.textContent=String(qty);
    const timed=!!active&&id==='ai';time.hidden=!timed;time.textContent=timed?String(Math.ceil(aiRemaining)):'';
    button.classList.toggle('is-skill-active',!!active);
    button.disabled=state?.state!=='playing'||qty<=0||!!active;
    const names={shield:t('실드 · 공격 한 번 방어','Shield · blocks one attack'),targeting:t('타겟팅 · 돌주먹 1회 발사','Targeting · launch one stone fist'),ai:t('AI · 20초 자동 조작','AI · 20 seconds of auto play')};
    button.setAttribute('aria-label',skill?names[id]:t('스킬','Skill'));
   }
  }
  function activateSkill(index){
   if(state?.state!=='playing'||skillButtons[index].button.disabled)return;
   const id=activeSkills[index],target=id==='targeting'?C.targetForShot(state):null;
   if(id==='targeting'&&!target){notify(t('타격할 표적이 없어요','No target available'));return;}
   if(!MG.Skills?.consumeOne(id))return;
   if(HERO_CIRCLE[id])heroCircle={id,start:clock};
  if(id==='shield')state.shield=true;
   else if(id==='ai')aiRemaining=20;
   else C.aimFist(state,target);
   Settings.vibrate(12);playSfx({shield:'shieldOn',ai:'aiOn'}[id]||'charge',.7);events();
  }
  function drawMinimap(arena,head,camera){
   if(minimap.hidden)return;
   const ctx=miniContext,cell=minimap.width/arena.width,inset=cell/8;
   ctx.fillStyle='#10182f';
   ctx.fillRect(0,0,minimap.width,minimap.height);
   const left=(arena.width-arena.visibleColumns)/2+camera.x;
   const top=(arena.height-arena.visibleRows)/2+camera.y;
   ctx.strokeStyle='#77a9ef';ctx.lineWidth=inset*2;
   ctx.strokeRect(left*cell+inset,top*cell+inset,arena.visibleColumns*cell-inset*2,arena.visibleRows*cell-inset*2);
   // V2037 C 사용자: 미니맵 별사탕 = 별 모양, 두더지 = 동그라미
   for(const food of state.foods){
    ctx.fillStyle=food.kind==='golden'?'#ffda62':food.kind==='poison'?'#b44cff':'#8af5ef';
    const cx=(food.x+.5)*cell,cy=(food.y+.5)*cell;ctx.beginPath();
    for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=cell*(i%2?.2:.5);ctx.lineTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r);}
    ctx.closePath();ctx.fill();
   }
   // V2037 C 사용자: 미니맵에 두더지 길이 전체 표시(몸 = 하늘색, 선두 = 흰색 맨 위)
   const dot=(p,color)=>{ctx.fillStyle=color;ctx.beginPath();ctx.arc((p.x+.5)*cell,(p.y+.5)*cell,cell*.42,0,Math.PI*2);ctx.fill();};
   if(state.boss){const color=C.BOSSES[state.boss.id].color;for(const part of state.boss.rival.body)dot(part,color);}
   for(const part of state.body.slice(1))dot(part,'#7fd4ff');
   if(state.monster){const m=state.monster,r=cell*(.75+.2*Math.sin(clock*8));ctx.fillStyle='#ff2fb0';ctx.fillRect((m.x+.5)*cell-r,(m.y+.5)*cell-r,r*2,r*2);}/* V2325 C: 픽셀 괴물 = 깜빡이는 분홍 네모 */
   dot(head,'#fff');
  }
  function updateHeartBadge(hearts){
   $('.ns-heart-badge span').textContent=MG.Economy.formatK(hearts);
   heartBadge.setAttribute('aria-label',t('하트 '+hearts+'개',hearts+' hearts'));
  }
  // V2044 C 사용자: 점프할 수 있는 순간만 글자 '점프' + 켜짐(반짝), 아니면 '타격'(돌주먹만 켜짐)
  // V2051 C 사용자: 큰 버튼 1개 — 넘을 수 있으면 JUMP(초록), 아니면 PUNCH(빨강, 돌주먹 착용 시만). 광장 두더지는 JUMP 만
  // V2051 C 사용자: 돌주먹 착용 중 앞이 돌·불덩이면 PUNCH(부숴 점수), 자기 몸에 막혔을 때만 JUMP. 광장 두더지는 넘을 수 있으면 언제나 JUMP
  function bigJump(){
   if(!C.canJump(state))return false;
   if(!hasFists)return true;
   const h=state.body[0],v=C.DIR[state.direction],x=h.x+v.x,y=h.y+v.y,at=o=>o.x===x&&o.y===y;
   return !state.rocks.some(r=>!r.hazard&&at(r))&&!state.weapons.some(at)&&!(state.monster&&at(state.monster));/* V2256 C: 불길·물 벽은 PUNCH 로 못 부숨 → JUMP */
  }
  function updateJumpKey(){
   if(!state||!hitButton)return;
   const can=state.state==='playing'&&bigJump(),jump=can||!hasFists,label=jump?'JUMP':'PUNCH';
   hitButton.classList.toggle('is-jump',jump);hitButton.classList.toggle('is-jump-ready',can);
   if(bigLabel.textContent!==label){bigLabel.textContent=label;hitButton.setAttribute('aria-label',label);}
   hitButton.disabled=!(can||hasFists&&state.state==='playing');
  }
  function updatePlayUi(){
   if(!state)return;
   updateJumpKey();
   updateSkills();
   keypadStats.score.textContent=String(C.finalScore(state));
   keypadStats.combo.textContent=String(state.combo);
   const goal=C.ARENAS[state.arenaId].candyGoal,collected=Math.min(state.collected,goal);
   objective.hidden=false;
   objective.setAttribute('aria-label',t('별사탕 목표 '+goal+'개 중 '+collected+'개 획득',collected+' of '+goal+' star candies collected'));
   updateHeartBadge(heartBase+(settled?0:state.loot.heart));
   $('.ns-candy-progress').textContent=collected+'/'+goal;
   const moles=state.body.length;
   moleCount.hidden=false;moleCountValue.textContent=String(moles);
   moleCount.setAttribute('aria-label',t('두더지 '+moles+'마리',moles+(moles===1?' mole':' moles')));
   for(const b of ninePad.children)b.classList.toggle('is-queued',state.queued===b.dataset.direction);
   arrow.hidden=!(state.state==='countdown'&&state.initialCountdown);
   if(!arrow.hidden){const d=state.queued||state.direction;arrow.style.rotate=({right:0,down:90,left:180,up:-90}[d])+'deg';}
  }
  function startCountdown(preserveStep=false){
   hideResult();
   if(!preserveStep)accum=0;
   countdown=0;countShown=-1;last=0;renderedState='';input.clear();syncMusic();updatePlayUi();
   countVoice.pause();countVoice.currentTime=0;
   if(Settings.get('sound')&&!document.hidden)countVoice.play().catch(()=>{});
   showCount();
  }
  function showCount(){
   const step=countdown>=countGo?3:Math.min(2,Math.floor(countdown/countStep));
   if(step===countShown)return;
   countShown=step;overlay.hidden=false;overlay.classList.remove('ppc-overlay');overlay.classList.add('ns-count-shade');
   dialog.className='round-intro-count '+(step===3?'cgo':'c'+(3-step));
   dialog.textContent=step===3?'GO!':String(3-step);
   void dialog.offsetWidth;dialog.classList.add('pop');
  }
  // V2024 C: 라운드 클리어 후 '다음 라운드'는 하트 없이 진출(advance=true), 처음·다시하기·라운드 선택은 하트 1개
  function start(id,previousCombo=0,advance=false){
   if(!ready)return;
   const next=S.start(id),hearts=MG.Economy.getHearts();
   C.placeTargets(next);
   if(!advance&&(!hearts||!MG.Economy.spendHeart())){
    resetMenu();
    show(t('하트가 없어요','No hearts left'),t('하트가 충전되면 게임을 시작할 수 있어요.','You can start once a heart refills.'),[
     [t('뒤로','Back'),entryMenu],[t('광장 복귀','Back to plaza'),close]
    ],null,true);
    return;
   }
   hideResult();defeatBgm.pause();defeatBgm.currentTime=0;
   next.combo=previousCombo;
   next.takeHeart=()=>{if(!MG.Economy.spendHeart())return false;heartBase--;return true;};/* V2325 C 사용자: 괴물에게 선두가 먹히면 하트 1개 */
   state=next;heartBase=advance?hearts:hearts-1;minimap.hidden=!miniContext;motion=null;camera=null;tailJoin=null;
   activeSkills=hasFists&&MG.Skills?['shield','ai','targeting']:[];/* V2267 C 사용자: 스킬 3칸 순서 고정 — 실드·AI·타겟팅(장착과 상관없음) */aiRemaining=0;aiSpinUntil=0;if(hasFists&&MG.HitFx?.warmup)asStoneFist(()=>MG.HitFx.warmup());
   storageBlocked=false;pauseButton.disabled=false;settled=null;seenEvent=0;clock=0;eatUntil=0;resultDelay=0;
   clearPickupFx();resetAttack();attackSide=0;notice.textContent='';
   bgm.pause();bgm=bgmTracks[Math.floor(id/3)].audio;bgm.currentTime=0;bgm.playbackRate=1;
   if(MG.GameCoach?.shouldShow('snake'))tutorial();else startCountdown();
   updatePlayUi();
  }
  function resetMenu(){
   storageBlocked=false;state=null;settled=null;syncMusic();arrow.hidden=true;objective.hidden=true;moleCount.hidden=true;pauseButton.disabled=true;minimap.hidden=true;
   updateHeartBadge(MG.Economy.getHearts());
   keypadStats.score.textContent=keypadStats.combo.textContent='0';
   clearPickupFx();resetAttack();activeSkills=[];aiRemaining=0;updateSkills();
  }
  function clearPickupFx(){skillShots=[];gustPlan=null;warpAt=-9;stuckNode?.remove();stuckNode=null;stuckShown=0;foodFloats.forEach(({el})=>el.remove());foodFloats=[];candyPulse?.cancel();rockNodes.forEach(el=>el.remove());rockNodes.clear();fistFlights.forEach(({el,trail})=>{el.remove();trail?.remove();});fistFlights=[];fistPose=null;fistSmashes=[];shieldOnAt=null;}
  async function claimEntryHeart(){
   if(!MG.PangCannon.rewardedAdAvailable(adProvider))return;
   try{
    if(await MG.PangCannon.runRewardedAd(dialog,()=>adProvider.show())===true){
     const hearts=MG.Economy.addHearts(1);
     if(!closed)updateHeartBadge(hearts);
    }
   }catch(e){if(!closed)error(e,entryMenu);}
  }
  function entryMenu(){
   resetMenu();
   show('NEON SNAKE',t('방향 버튼으로 두더지를 움직여 별사탕을 모으세요. 벽과 뒤따르는 두더지를 피하고, 목표 개수를 모은 뒤 보스를 이기면 다음 라운드가 열려요.','Use the direction buttons to collect star candies. Avoid the walls and the moles following you. Collect enough candies, then beat the boss to unlock the next round.'),[
    [t('게임 시작','Start'),()=>start(0)],
    [t('라운드 선택','Round select'),selection],
    [t('광장 복귀','Back to plaza'),close],
    [MG.PangCannon.entryHeartLabel(t),claimEntryHeart,!MG.PangCannon.rewardedAdAvailable(adProvider)]
   ],null,true);
   dialog.classList.add('ppc-dialog--entry');
  }
  function selection(){
   resetMenu();
   const {arenas}=S.load();
   const choices=C.ARENAS.map(({id})=>['ROUND '+(id+1),()=>start(id),!arenas[id].unlocked]);
   choices.push([t('뒤로','Back'),entryMenu,false,'ppc-round-back ws-action-frame']);
   show(t('라운드 선택','Select round'),'',choices,null,true);
  }
  // V2304 C 사용자: 첫 판은 튜토리얼(game-coach.js). 규칙 창은 설정 > 게임설명서로 옮김
  function tutorial(){
   state.state='tutorial';hide();syncMusic();const mine=state;
   const cell=(x,y,k=1)=>{if(!camera||!state)return null;const arena=C.ARENAS[state.arenaId],r=fieldFx.getBoundingClientRect(),p=MG.NeonSnakeRenderer.projectCell(x,y,arena,camera),q=MG.NeonSnakeRenderer.projectCell(x+1,y,arena,camera),w=Math.abs(q[0]-p[0])*r.width*k;return p[0]<0||p[0]>1||p[1]<0||p[1]>1?null:{x:r.left+p[0]*r.width-w/2,y:r.top+p[1]*r.height-w*.8,w,h:w*1.15};};
   const head=()=>cell(state.body[0].x,state.body[0].y,1.5),food=()=>{const h=state.body[0],list=[].concat(state.food||[],state.foods||[],state.candies||[]).filter(f=>f&&Number.isFinite(f.x)).sort((a,b)=>Math.hypot(a.x-h.x,a.y-h.y)-Math.hypot(b.x-h.x,b.y-h.y));for(const f of list){const r=cell(f.x,f.y,1.2);if(r)return r;}return null;};
   const steps=[
    {say:['방향 버튼으로\n두더지를 움직여요. 눌러 보세요!','Steer the mole\nwith the direction pad. Try it!'],boxes:[{at:head,label:['두더지','Mole']},{at:dpadArt,label:['방향 버튼','Direction pad']}],links:[[1,0]],tap:1},
    {say:['별사탕을 먹으면\n뒤따르는 두더지가 늘어나요','Eat star candies\nto grow your line of moles'],boxes:[{at:head,label:['두더지','Mole']},{at:food,label:['별사탕','Candy']}],links:[[0,1]]},
    {say:['앞이 막히면 JUMP로 바뀌어요\n눌러서 뛰어넘으세요!','It turns into JUMP when blocked.\nTap to leap over!'],boxes:[{at:hitButton,label:['JUMP','JUMP']}],tap:0},
    {say:['내 몸에 부딪히면 끝나요!\n벽에 부딪히면 꼬리를 잃어요','Hitting your own body ends the game!\nWalls cost you a tail mole'],boxes:[{at:head,label:['조심!','Careful!'],tone:'bad'}]},
    {say:['별사탕을 다 모으면 보스가 나와요\n보스를 이기면 다음 라운드!','Collect enough candies to meet the boss.\nBeat it for the next round!'],boxes:[]}];
   MG.GameCoach.start({id:'snake',steps,alive:()=>!closed&&state===mine,onDone:()=>{S.tutorial();if(state!==mine||closed)return;state.state='countdown';startCountdown();}});
  }
  function pause(){if(!state||!C.pause(state))return;input.clear();down.clear();last=0;arrow.hidden=true;pauseMenu();syncMusic();}
  function pauseMenu(){
   renderedState='paused';
   const buttons=[[t('▶ 계속하기','▶ Continue'),()=>{if(C.resume(state)){if(state.state==='clearChoice')choice();else startCountdown(true);}}]];
   /* V2267 C 사용자: 보스 없던 때의 '클리어 종료'(보스를 안 이겨도 코인 2배) 버튼 없앰 */
   buttons.push([t('그만하기','Quit'),()=>{C.finish(state,'forfeit');selection();}]);
   show(t('일시정지','PAUSED'),'',buttons,null,true);
  }
  function showSharedResult({title,score,coins,win,buttons}){
   hide();const token=screenToken;
   MG.PangCannon.paintMoleResult(resultOverlay,{title,score,coins,win,buttons,t,
    failureMessage:t('삼가 다시 도전...','Better luck next time...'),failureStamp:t('재도전','RETRY')},
    action=>{if(closed||inAction||resultOverlay.hidden||token!==screenToken)return;inAction=true;try{unlockAudio();action();}catch(errorValue){error(errorValue,action);}finally{inAction=false;}});markPlaza(resultOverlay);
  }
  function settleResult(){
   if(!settled){settled=S.settle(state);if(state.arenaId===0)heartBase=MG.Economy.getHearts();try{if(MG.Growth)MG.Growth.gamePlayed('neon-snake');}catch(e){/* 무시 */}MG.Quest?.recordPlay('snake');}/* V2218 C 사용자: 게임 한 판 = 광장 두더지 경험치 */
   storageBlocked=false;
  }
  function finishGoal(){
   if(state.state==='clearChoice')C.choose(state,false);
   try{settleResult();}catch(e){error(e,finishGoal);return;}
   close();
  }
  // V2164 C 사용자: 보스 대결 규칙 창(다시 보지 않기 전까지 매번), 등장 이름, 상황 표시
  const BOSS_RULES_KEY='mole.snakeBossRules.skip.v2';/* V2256 C: 필살기 규칙이 생겨 다시 보지 않기를 한 번 풀어 줌 */
  function bossSkillText(id){return [
   t('불길 — 내 둘레 9곳에서 불이 솟고, 보스가 지나간 자리도 타요. 부딪히면 꼬리 1마리, JUMP로 넘어요.','Flame Trail — leaves fire behind. Hitting it costs one tail; JUMP over it.'),
   t('돌풍 — 깜빡이는 세 줄에 머리가 있으면 2칸 밀려나요. 밀리다 막히면 꼬리 1마리를 잃어요.','Gust — if your head is on the flashing line you are pushed 2 cells. Get blocked and lose one tail.'),
   t('번개 — 깜빡이는 여섯 줄에 번개가 떨어져요. 머리는 1.5초 기절, 몸은 꼬리를 최대 3마리 잃어요.','Thunder Cross — lightning hits both flashing lines. Head: stunned 1.5s, body: lose one tail per line.'),
   t('독 별 — 독 웅덩이 별 9개를 뿌려요. 먹으면 꼬리 1마리를 잃어요(15초 뒤 사라짐).','Poison Stars — eating a purple-ringed star costs one tail (gone after 15s).'),
   t('얼음 바닥 — 얼음판 6곳이 한순간에 깔려요(5초). 그 위에 있거나 밟으면 2초 동안 꽁꽁 얼고 꼬리 1마리를 잃어요.','Ice Floor — six ice sheets appear at once (5s). Touch one and you freeze for 2s and lose one tail mole.'),
   t('물 벽 — 앞과 양옆을 물 벽이 막아요. 부딪히면 꼬리 1마리, JUMP로 넘어요.','Water Wall — a 4-cell wall blocks your way. Hitting it costs one tail; JUMP over it.'),
   t('순간이동 — 내게 가까운 별 옆으로 세 번 연속 순간이동해 별을 가로채요.','Shadow Warp — warps next to the star nearest you, where purple smoke rises.'),
   t('왕의 명령 — 다른 보스 필살기 중 하나를 무작위로 써요. 펀치·돌주먹도 조심!','Royal Order — uses a random skill from the other bosses. Beware its punch and fist too!')][id]||'';}
  function bossRules(go){
   let skip=false;try{skip=localStorage.getItem(BOSS_RULES_KEY)==='1';}catch(e){}
   if(skip){go();return;}
   const boss=C.BOSSES[state.arenaId],box=document.createElement('div'),list=document.createElement('ol'),row=document.createElement('label'),check=document.createElement('input');
   box.className='ns-boss-rules';list.className='ns-tutorial';
   for(const text of [t('판에 별이 가득해요. 먹은 별은 다시 생기지 않아요.','The board is full of stars. Eaten stars do not come back.'),t('라이벌 맨 끝 꼬리에 닿으면 1마리를 뺏어 와요.','Touch the rival\'s last tail mole to steal it.'),t('라이벌 몸 중간에 부딪히면 멈추고 내 꼬리 1마리를 잃어요. 라이벌도 같아요.','Bumping into the rival\'s body stops you and costs one tail mole. Same for the rival.'),t('JUMP로 라이벌 몸과 내 몸을 뛰어넘을 수 있어요.','JUMP over the rival\'s body or your own.'),t('돌주먹 PUNCH로 라이벌 머리를 치면 3초 기절해요. 로켓 펀치는 라이벌 끝꼬리를 없애요.','Stone Fist PUNCH on the rival\'s head stuns it for 3s. Rocket punch removes its last tail mole.'),t('보스는 9초마다 필살기를 써요. 보스 머리 위에 !가 뜨고 위험한 칸이 깜빡이면 피하세요. 이 보스의 필살기: ','The boss uses a special skill every 9s. When ! appears over its head and cells flash, get away. This boss: ')+bossSkillText(state.arenaId),t('별이 다 없어지거나 90초가 지나면 꼬리가 더 긴 쪽이 이겨요.','When the stars run out or 90s pass, the longer line wins.'),t('벽이나 보스에 막혀 10초 동안 못 움직이면 앞서고 있어도 져요.','Stay stuck against a wall or the boss for 10s and you lose, even if you are ahead.'),t('처음 이기면 코인을 받아요.','Win for the first time to get coins.')]){const li=document.createElement('li');li.textContent=text;list.appendChild(li);}
   check.type='checkbox';row.className='ns-boss-skip';row.append(check,document.createTextNode(t('다시 보지 않기','Do not show again')));
   box.append(list,row);
   show(t('보스 대결','BOSS BATTLE')+' · '+t(boss.ko,boss.en),'',[[t('대결 시작','Start battle'),()=>{try{localStorage.setItem(BOSS_RULES_KEY,check.checked?'1':'0');}catch(e){}go();}],[t('광장 복귀','Back to plaza'),()=>{if(performance.now()-shownAt>700)finishGoal();},true]],box);/* 방향·스킬을 누르던 손가락이 같은 자리의 광장 복귀를 누르는 것 막음 */const shownAt=performance.now();
  }
  function bossIntro(){
   playSfx('bossIn',.85);
   const boss=C.BOSSES[state.arenaId],el=document.createElement('div');
   el.className='ns-boss-intro'+(state.arenaId===7?' is-king':'');el.style.setProperty('--boss',boss.color);
   /* V2261 C 사용자: '두더지 VS 두더지' 대신 '(보스 이름) 보스 등장!' */el.innerHTML='<span></span><b></b>';el.querySelector('span').textContent=t(boss.ko,boss.en);el.querySelector('b').textContent=t('보스 등장!','BOSS APPEARS!');
   fieldFx.appendChild(el);setTimeout(()=>el.remove(),2600);
   canvas.parentElement?.classList.remove('ns-boss-shake');void canvas.offsetWidth;canvas.parentElement?.classList.add('ns-boss-shake');
  }
  function bossFlash(){const el=document.createElement('div');el.className='ns-boss-flash';fieldFx.appendChild(el);setTimeout(()=>el.remove(),450);}
  function bossBonus(id){
   let wins=[];try{wins=JSON.parse(localStorage.getItem('mole.snake.bossWins')||'[]');}catch(e){}
   if(wins.includes(id))return 0;
   wins.push(id);try{localStorage.setItem('mole.snake.bossWins',JSON.stringify(wins));}catch(e){}
   const coins=(id+1)*100;MG.Economy.addCoins(coins);return coins;
  }
  let bossBar=null,rivalStars=null,myStars=null,bossAura=null;
  function updateBossUi(arena){
   const b=state.boss;
   if(!b||state.finalResult){if(bossAura)bossAura.hidden=true;if(bossBar)bossBar.hidden=true;if(rivalStars)rivalStars.hidden=true;if(myStars)myStars.hidden=true;return;}
   if(!bossBar){bossBar=document.createElement('div');bossBar.className='ns-boss-bar';fieldFx.appendChild(bossBar);}
   const left=Math.max(0,Math.ceil((b.limit-b.ms)/1000)),mine=state.body.length+state.pendingGrowth,theirs=b.rival.body.length+b.rival.pending,boss=C.BOSSES[b.id];
   const text='⏱ '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0')+'   '+t('나','ME')+' '+mine+' : '+theirs+' '+t(boss.ko,boss.en);
   bossBar.hidden=false;bossBar.style.setProperty('--boss',boss.color);if(bossBar.textContent!==text)bossBar.textContent=text;
   const star=(el,on,at)=>{if(!on){if(el)el.hidden=true;return el;}if(!el){el=document.createElement('span');el.className='ns-stun-stars';el.textContent='★ ★ ★';el.setAttribute('aria-hidden','true');fieldFx.appendChild(el);}el.hidden=false;positionAtCell(el,at.x,at.y,arena,camera);return el;};
   /* V2164 C 사용자: 보스마다 대표 효과(머리를 따라다니는 빛·움직임) */
   if(!bossAura){bossAura=document.createElement('span');bossAura.setAttribute('aria-hidden','true');bossAura.innerHTML='<i></i><i></i><i></i><i></i>';fieldFx.appendChild(bossAura);}
   bossAura.className='ns-boss-aura is-b'+b.id;bossAura.style.setProperty('--boss',boss.color);bossAura.hidden=b.rival.stun>0;positionAtCell(bossAura,b.rival.body[0].x,b.rival.body[0].y,arena,camera);
   rivalStars=star(rivalStars,b.rival.stun>0,b.rival.body[0]);
   myStars=star(myStars,b.stunMe>0&&!b.frozen,state.body[0]);
  }
  /* V2256 C 사용자: 보스 필살기 — 경고 칸 깜빡임·보스 머리 위 !, 불길·물 벽·얼음 바닥 칸, 독 별 보라 고리 */
  const SKILL_NAMES={fire:['불길 꼬리','Flame Trail'],gust:['돌풍','Gust'],bolt:['번개','Thunder'],poison:['독 별','Poison Stars'],ice:['얼음 바닥','Ice Floor'],water:['물 벽','Water Wall'],shadow:['순간이동','Shadow Warp']};
  const skillName=k=>t(...(SKILL_NAMES[k]||['','']));
  /* V2256 C 사용자: 필살기 = 움직이는 입체 효과, 두더지가 항상 앞 — 그리기는 3D 판(neon-snake-skill-fx.js), 여기서는 무엇이 어디 있는지만 넘김 */
  let bossWarnMark=null,skillShots=[],shotId=0,gustPlan=null,warpAt=-9;
  const WARN_COLOR={fire:[1,.36,.12],gust:[1,.6,.18],bolt:[1,.88,.23],poison:[.72,.32,1],ice:[.5,.93,1],water:[.26,.52,1]},hexRgb=h=>[1,3,5].map(k=>parseInt(h.slice(k,k+2),16)/255);
  function addShot(shot){skillShots.push({key:'shot'+(++shotId),start:clock,...shot});}
  function skillHit(x,y,hex){ninePad.style.setProperty('--flash',hex);addShot({kind:'hit',x,y,color:hexRgb(hex),dur:.45});if(!reduceMotion?.matches)fieldShake();}
  // V2261 C 사용자: 내 스킬도 보스처럼 마법진 — 실드 하늘색 육각 방패·타겟팅 주황 조준경(1초), AI 청록 회로(쓰는 동안 계속, 번개 대신). 선두 발밑을 따라감
  function heroItems(progress){
   const list=[],h=state.body[0],old=motion?.previousBody?.[0]??h,at={x:old.x+(h.x-old.x)*progress,y:old.y+(h.y-old.y)*progress},put=(key,id,prog,size)=>list.push({key,kind:'charge',...at,color:HERO_CIRCLE[id].color,round:HERO_CIRCLE[id].emblem,prog,dir:[size,0]});
   if(state.finalResult)return list;
   for(const f of fistFlights){const at=fistAim(f.event,progress);list.push({key:f.key,kind:'charge',x:at.x,y:at.y,color:[1,.12,-.6],round:2,prog:1,dir:[.72,0],low:true});}/* V2262 C: 맞힐 곳에 조준 고리 */
   fistSmashes=fistSmashes.filter(o=>clock-o.start<1.15);list.push(...fistSmashes);
   if(aiRemaining>0)put('hero-ai','ai',aiRemaining<3?.35+.3*(Math.sin(clock*14)>0):.6,.92);/* 끝나기 3초 전부터 깜빡임 */
   if(state.state==='playing'&&(hitPointer!==null||clock<aiSpinUntil)){if(clock-whirlAt>.5||clock<whirlAt){whirlAt=clock;playSfx('whirl',.6);}list.push({key:'whirl',kind:'whirl',...at,color:state.invincible?[1,.78,.2]:[.45,.88,1],dir:[C.DIR[state.direction].x,C.DIR[state.direction].y]});}/* 주먹 회전 바람 */
   if(heroCircle){const age=clock-heroCircle.start;if(age<0||age>1.1)heroCircle=null;else if(heroCircle.id!=='ai')put('hero-'+heroCircle.id+heroCircle.start,heroCircle.id,Math.min(1,.4+age*1.2)*(heroCircle.id==='targeting'?.6:1),1.08);if(heroCircle&&age<.75)list.push({key:'hero-burst'+heroCircle.start,kind:'cast',...at,color:HERO_CIRCLE[heroCircle.id].color.map(v=>heroCircle.id==='targeting'?v*.35:v)});}/* 타겟팅은 주먹이 보이게 빛을 약하게 */
   return list;
  }
  function skillItems(arena,progress){
   const b=state.boss,list=heroItems(progress);if(!b)return list;
   const step=arena.stepMs,key=p=>p.x+','+p.y,links=cells=>{const set=new Set(cells.map(key));return p=>[[-1,0],[1,0],[0,-1],[0,1]].map(([x,y])=>set.has((p.x+x)+','+(p.y+y))?1:0);};/* 옆 칸과 이어지는지 = 물·얼음이 한 덩어리로 보이게 */
   const w=!state.finalResult&&b.skill?.warn;
    if(w){const r=b.rival.body[0],old=motion?.rivalPrevious?.body?.[0],k=old&&Math.abs(old.x-r.x)+Math.abs(old.y-r.y)<=2?progress:1,o=k<1?old:r;list.push({key:'charge',kind:'charge',x:o.x+(r.x-o.x)*k,y:o.y+(r.y-o.y)*k,color:hexRgb(C.BOSSES[b.id].color),prog:Math.min(1,Math.max(0,1-(w.ms-progress*step)/1500))});}/* 기 모으기 마법진 = 걷는 보스 머리를 따라감 */
   if(w){
    const prog=Math.min(1,Math.max(.02,1-(w.ms-progress*step)/1500)),last=w.ms<=step&&!(b.rival.stun>0);
    if(w.kind==='shadow'){for(const p of w.cells)list.push({key:'portal|'+key(p),kind:'shadow',x:p.x,y:p.y,prog});if(last){const h=b.rival.body[0];list.push({key:'warp-from',kind:'shadow',x:h.x,y:h.y,prog:1});}}
    else for(const p of w.cells)list.push({key:'warn|'+key(p),kind:'warn',x:p.x,y:p.y,prog,color:WARN_COLOR[w.kind],round:w.kind==='poison',dir:w.dir&&[C.DIR[w.dir].x,C.DIR[w.dir].y]});
    if(w.kind==='gust'&&last&&gustPlan!==w){
     // 회오리가 줄 뒤쪽에서 달려와 발동 순간 내 머리 자리를 지나 줄 끝까지 감
     gustPlan=w;const v=C.DIR[w.dir],h=state.body[0],at={x:h.x,y:h.y},edge=v.x?(v.x>0?arena.width-1-at.x:at.x):(v.y>0?arena.height-1-at.y:at.y),lead=Math.max(.12,step/1000*(1-progress)),run=Math.max(.35,(edge+1)/10);
     for(const line of w.lines)addShot({kind:'gust',dir:[v.x,v.y],dur:lead+run,pos:age=>{const d=age<lead?-4*(1-age/lead):(age-lead)/run*(edge+1);return v.x?[at.x+v.x*d,line]:[line,at.y+v.y*d];}});
    }
   }
   const iceLink=links(b.ice||[]);for(const c of b.ice||[]){const link=iceLink(c);list.push({key:'ice|'+key(c),kind:'ice',x:c.x,y:c.y,link});}/* V2266 C 사용자: 순간적으로 나타남(가운데부터 번지던 것 뺌) */
   if(b.frozen&&!state.finalResult)list.push({key:'frozen',kind:'frozen',x:state.body[0].x,y:state.body[0].y,color:[.55,.9,1]});
   const pools=state.rocks.filter(r=>r.hazard==='water'),waterLink=links(pools);pools.forEach((r,i)=>list.push({key:'water|'+key(r),kind:'water',x:r.x,y:r.y,link:waterLink(r),delay:.07*i}));
   for(const r of state.rocks)if(r.hazard==='fire')list.push({key:'fire|'+key(r),kind:'fire',x:r.x,y:r.y});
   for(const f of state.foods)if(f.kind==='poison')list.push({key:'poison|'+key(f),kind:'poison',x:f.x,y:f.y});
   skillShots=skillShots.filter(o=>clock-o.start<o.dur);
   for(const o of skillShots){const [x,y]=o.pos?o.pos(clock-o.start):[o.x,o.y];list.push({...o,x,y});}
   return list;
  }
  // 순간이동: 떠나는 걸음에 머리부터 빨려 들어가고(out 0~1), 도착해서 머리부터 튀어나옴(in 초)
  function warpLook(arena,progress){const w=state.boss?.skill?.warn;if(w?.kind==='shadow'&&w.to&&w.ms<=arena.stepMs&&!(state.boss.rival.stun>0))return {out:progress};return clock-warpAt<1?{in:clock-warpAt}:null;}
  function updateBossSkillUi(arena){
   const b=state.boss,warn=b&&!state.finalResult&&b.skill?.warn;
   if(warn&&!bossWarnMark){bossWarnMark=document.createElement('span');bossWarnMark.className='ns-boss-warn';bossWarnMark.textContent='!';bossWarnMark.setAttribute('aria-hidden','true');fieldFx.appendChild(bossWarnMark);}
   if(bossWarnMark){bossWarnMark.hidden=!warn;if(warn){bossWarnMark.style.setProperty('--boss',C.BOSSES[b.id].color);positionAtCell(bossWarnMark,b.rival.body[0].x,b.rival.body[0].y,arena,camera);}}
  }
  function bossSkillFx(e){
   if(!e.fail)playSfx(e.kind,.85);
   if(!e.fail){const at=e.from||e;addShot({kind:'cast',x:at.x,y:at.y,color:hexRgb(C.BOSSES[state.boss.id].color),dur:.75});if(!reduceMotion?.matches)fieldShake();}
   if(e.kind==='bolt'){bossFlash();Settings.vibrate([30,30,30]);const h=state.body[0];for(const p of e.cells||[]){const delay=.022*(Math.abs(p.x-h.x)+Math.abs(p.y-h.y));addShot({kind:'bolt',x:p.x,y:p.y,color:WARN_COLOR.bolt,delay,dur:.62+delay,low:(p.x+p.y)%3!==0});/* 여섯 줄이라 줄기는 세 칸마다, 나머지는 바닥 섬광만(휴대폰 부담) */}}
   else if(e.kind==='shadow'&&!e.fail){warpAt=clock;addShot({key:'warp-from',kind:'shadow',x:e.from.x,y:e.from.y,prog:1,dur:.12});addShot({key:'portal|'+e.to.x+','+e.to.y,kind:'shadow',x:e.to.x,y:e.to.y,prog:1,dur:.45});}
   if(!e.fail)notify(t(C.BOSSES[state.boss.id].ko,C.BOSSES[state.boss.id].en)+' · '+skillName(e.kind)+'!',1.3);
  }
  /* V2258 C 사용자: 라운드 목표를 채우면 선택 창 없이 매번 바로 보스 등장(이미 이긴 라운드도) — 이겨야 결과 창에서 다음 라운드 */
  function choice(){
   renderedState='clearChoice';syncMusic();
   bossRules(()=>{if(C.choose(state,true)){hide();bossIntro();startCountdown();}});
  }
  function showRecordResult(buttons){
   const contents=document.createElement('div'),art=document.createElement('img'),stats=document.createElement('dl');
   art.className='ns-record-art';art.src=recordArt;art.alt='';
   stats.className='ns-record-stats';
   const values=[
    [t('최종 점수','Final score'),C.finalScore(state).toLocaleString()],
    [t('획득 코인','Coins earned'),'+'+settled.coins.toLocaleString()],
    [t('최고 콤보','Best combo'),state.combo],
    [t('최종 두더지 수','Final mole count'),state.body.length]
   ];
   for(const [label,value] of values){
    const row=document.createElement('div'),name=document.createElement('dt'),amount=document.createElement('dd');
    name.textContent=label;amount.textContent=value;
    row.append(name,amount);stats.append(row);
   }
   contents.append(art,stats);
   const title=state.finalResult==='perfectClear'?t('완벽 클리어','PERFECT CLEAR'):t('기록 도전 결과','RECORD RESULTS');
   show(title,'',buttons,contents,true);
   dialog.classList.add('ns-record-dialog');
  }
  function results(){
   try{settleResult();}catch(e){error(e,results);return;}
   state.state='results';renderedState='results';syncMusic();
   const id=state.arenaId,win=state.boss?state.boss.won===true:state.finalResult!=='gameOver';
   const title=state.finalResult==='perfectClear'?t('완벽 클리어','PERFECT CLEAR'):win?t('성공','SUCCESS'):t('실패','FAIL');
   const next=win&&settled.records.arenas[id+1]?.unlocked;
   const retryLabel=state.boss&&!win?t('라운드 다시 시작','Restart round'):t('다시하기','Retry');
   const buttons=[[next?t('다음 라운드','Next round'):retryLabel,()=>start(next?id+1:id,next?state.combo:0,!!next)],[t('광장 복귀','Back to plaza'),close]];
   const ended=state,bonus=state.boss&&win?bossBonus(id):0,present=()=>{
    if(closed||state!==ended)return;
    if(state.boss)showSharedResult({title:win?t('보스 승리','BOSS WIN'):t('보스 패배','BOSS LOST'),score:C.finalScore(state),coins:settled.coins+bonus,win,buttons});
    else if(state.perfectChallenge)showRecordResult(buttons);
    else showSharedResult({title,score:C.finalScore(state),coins:settled.coins,win,buttons});
   };
   if(win){MG.Quest?.recordClear('snake');MG.FlagCapsule.reward('snake-'+(id+1),present);}else present();/* V2316 C 사용자: 다른 게임도 깨면 국기 캡슐 */
   if(settled.unlocked>=0)playSfx('gold',.75);
   updatePlayUi();
  }
  function transition(){if(!state||renderedState===state.state)return;renderedState=state.state;if(state.finalResult&&!settled){try{settleResult();}catch(e){error(e,()=>{renderedState='';transition();});return;}}if(state.state==='clearChoice')choice();else if(state.state==='paused')pauseMenu();else if(state.state==='collisionAnimation'){hide();resultDelay=.7;Settings.vibrate([22,45,35]);playSfx('hurt',.9,.8);syncMusic();}else if(state.state==='perfectClear'){hide();resultDelay=1.5;Settings.vibrate([35,65,35]);playSfx('power',.8);syncMusic();}else if(state.state==='stageClear')results();}
  function burstCandy(e){
   const el=document.createElement('span');
   el.className='ns-candy-burst'+(e.type==='rockBreak'?' is-rock':e.kind==='golden'?' is-golden':'');
   el.setAttribute('aria-hidden','true');
   for(let i=0;i<7;i++){
    const spark=document.createElement('i');
    spark.style.setProperty('--spark-angle',(i*360/7)+'deg');
    el.append(spark);
   }
   fieldFx.appendChild(el);foodFloats.push({el,start:clock,x:e.x,y:e.y,burst:true});
  }
  function events(){
   if(!state)return;
   for(const e of state.events){
    if(e.serial<=seenEvent)continue;
    seenEvent=e.serial;
    // V2035 C: 광산 바위 — 맞으면 흔들림(남은 횟수 숫자·금 간 단계는 그리기에서), 부서지면 조각 + 연기
    if(e.type==='rockHit'||e.type==='rockBreak'){
     if(!e.shot){attackSide=1-attackSide;strike={at:clock,side:attackSide,direction:e.direction};impactAt(e.x,e.y);}
     stoneFistSound();Settings.vibrate([22,45,35]);
     if(e.type==='rockHit'){renderer?.hitRock?.(e.x,e.y,clock);continue;}
     if(e.rock){renderer?.breakRock?.(e.x,e.y,clock);if(!reduceMotion?.matches)rockSmoke(e);scoreFloat(e.x,e.y,(e.maxHp??1)*5,'rock');}
     else if(e.type==='rockBreak')scoreFloat(e.x,e.y,10,'fire');
     if(!reduceMotion?.matches)burstCandy(e);
     continue;
    }
    if(e.type==='fistShot'){
     // V2038 C 사용자: 타겟팅 효과가 초라함·주먹 방향 이상 → 로켓 펀치: 주먹이 목표 쪽으로 머리를 돌려 포물선으로 가속, 뒤에 불꽃 꼬리, 맞는 순간 번쩍·흔들림·타격음(빛기둥은 사용자 요청으로 뺌)
     // V2038 C 사용자: 펀치 모양(마디 앞·팔찌 뒤, 진짜 3D 돌주먹 Blender 렌더 12장)이 진행 방향 축으로 돌며 날아감, 첫 발 왼쪽·두 번째 발 오른쪽 번갈아
     const el=document.createElement('span'),trail=document.createElement('img');
     el.className='ns-fist-shot';el.setAttribute('aria-hidden','true');
     trail.className='ns-fx ns-fist-trail';trail.alt='';trail.src='assets/fx-v1/fire-trail.webp';
     shotSide=-shotSide;const face=C.DIR[e.face||state.direction];
     // V2262 C: 팔을 당기는 동안(FIST_WIND)은 주먹이 안 보이고, 끝나는 순간의 두더지 자리에서 나감
     // V2266 C: 황금 대왕이 나에게 쏘는 주먹은 겨눈 대상(target)이 없어 화면이 멈추던 것 → 맞는 칸을 대상으로, 내 팔 동작 없이 대왕 앞에서 바로 나감
     el.hidden=trail.hidden=true;fieldFx.append(trail,el);if(!e.boss)fistPose={at:clock,side:shotSide>0?0:1};fistFlights.push({el,trail,start:clock+(e.boss?0:FIST_WIND),event:{...e,target:e.target||{x:e.x,y:e.y}},face,side:shotSide,dur:0,key:'aim'+e.serial});
     continue;
    }
    // V2164 C 사용자: 보스 대결 효과
    if(e.type==='bossSteal'){if(e.by==='me'){scoreFloat(e.x,e.y,1,'jump');playSfx('steal',.8);impactAt(e.x,e.y,'#5ff3ff');}else{playSfx('hurt',.8);impactAt(e.x,e.y,'#ff3b3b');bossFlash();notify(t('라이벌이 꼬리를 뺏어 갔어요!','The rival stole your tail!'),1.2);}Settings.vibrate([20,40,20]);continue;}
    if(e.type==='bossTailCut'){(e.kind?skillHit:impactAt)(e.x,e.y,e.by==='me'?'#5ff3ff':'#ff3b3b');if(e.by!=='me'){playSfx('hurt',.8);bossFlash();notify(e.kind?skillName(e.kind)+t('! 꼬리 1마리를 잃었어요','! Lost one tail mole'):t('황금 대왕의 돌주먹! 꼬리 1마리를 잃었어요','Golden King fist! Lost one tail mole'),1.2);}continue;}
    if(e.type==='bossSkillWarn'){Settings.vibrate([15]);playSfx('warn',.6);continue;}
    if(e.type==='bossSkill'){bossSkillFx(e);continue;}
    if(e.type==='hazardBump'){Settings.vibrate([22,45,35]);playSfx('bump',.8);if(e.lost)playSfx('hurt',.7);skillHit(e.x,e.y,e.kind==='water'?'#3d7bff':'#ff4a3d');if(e.lost)notify(skillName(e.kind==='water'?'water':'fire')+t('에 막혀 꼬리 1마리를 잃었어요',': lost one tail mole'),1.2);continue;}
    if(e.type==='iceFreeze'){playSfx('freeze',.95);if(e.lost)playSfx('hurt',.6);bossFlash();skillHit(e.x,e.y,'#8fe9ff');Settings.vibrate([60,40,120]);notify(e.lost?t('꽁꽁 얼었어요! 꼬리 1마리를 잃었어요','Frozen! Lost one tail mole'):t('꽁꽁 얼었어요!','Frozen!'),1.6);continue;}
    if(e.type==='iceThaw'){playSfx('thaw',.8);Settings.vibrate(25);continue;}
    if(e.type==='poisonEat'){playSfx('yuck',.8);skillHit(e.x,e.y,'#b44cff');continue;}
    if(e.type==='bossClash'||e.type==='bossBump'){Settings.vibrate([22,45,35]);playSfx('bump',.8);impactAt(e.x,e.y,'#ff3b3b');continue;}
    if(e.type==='bossStun'){attackSide=1-attackSide;strike={at:clock,side:attackSide,direction:e.direction};impactAt(e.x,e.y,'#ffe45c');stoneFistSound();Settings.vibrate([22,45,35]);continue;}
    if(e.type==='bossPunch'){impactAt(e.x,e.y,'#ffc83a');stoneFistSound();continue;}
    if(e.type==='mePushed'){playSfx('bump',.7);bossFlash();skillHit(e.x,e.y,'#ff9a2e');notify(t('돌풍에 밀려났어요!','Blown away by the gust!'),1.2);continue;}
    if(e.type==='meStunned'){playSfx('stun',.8);bossFlash();notify(e.kind==='bolt'?t('번개에 맞아 1.5초 기절','Struck by lightning! Stunned 1.5s'):t('황금 대왕의 펀치! 2초 기절','Golden King punch! Stunned for 2s'),1.5);continue;}
    if(e.type==='bossStart'||e.type==='bossEat'||e.type==='bossJump'||e.type==='bossTurn'||e.type==='bossEnd')continue;
    if(e.type==='shieldBlock'){playSfx('shieldBlock',.85);Settings.vibrate([28,30,45]);fistSmashes.push({key:'guard'+e.serial,kind:'guard',x:e.x,y:e.y,color:[.35,.85,1],start:clock});if(!reduceMotion?.matches)fieldShake();wordFloat(e.x,e.y,t('막았다!','BLOCKED!'));continue;}
    if(e.type==='invincibleBlock'){Settings.vibrate(30);playSfx('deflect',.7);continue;}
    // V2039 C 사용자: 맞은 칸·돌에 막힌 칸에서 바로 번쩍
    if(e.type==='selfJump'||e.type==='jumpScore'){if(e.type==='selfJump')playSfx('jump',.75);scoreFloat(e.x,e.y,e.points,'jump');continue;}
    if(e.type==='tailHit'){playSfx('hurt',.8);impactAt(e.x,e.y,'#ff3b3b');stoneFistSound();Settings.vibrate([20,40,20]);continue;}
    if(e.type==='weaponHit'||e.type==='weaponBlocked'){impactAt(e.x,e.y,'#ff8a2a');if(e.type==='weaponBlocked')stoneFistSound();continue;}
    // V2039 C 사용자(C안): 벽에 부딪히면 멈추고 꼬리 1마리 잃음 → 쿵(번쩍·흔들림·진동·소리)
    if(e.type==='wallBump'){Settings.vibrate([22,45,35]);playSfx('bump',.85);if(e.lost)playSfx('hurt',.7);impactAt(e.x,e.y,'#ff3b3b');if(e.lost)notify(t('벽에 부딪혀 꼬리 1마리를 잃었어요','Hit the wall: lost one tail mole'),1.2);continue;}
    // V2325 C 사용자: 픽셀 괴물(일반 라운드)
    if(e.type==='monsterWarn'){playSfx('warn',.85);Settings.vibrate([40,40,40]);bossFlash();notify(state.monsterRage?t('화난 괴물이 돌아왔어요!','The angry monster is back!'):t('픽셀 괴물이다! 도망쳐요!','A pixel monster! Run!'),2);continue;}
    if(e.type==='monsterBite'){playSfx('hurt',.9);impactAt(e.x,e.y,'#ff2fb0');bossFlash();Settings.vibrate([40,30,60]);if(!reduceMotion?.matches)fieldShake();wordFloat(e.x,e.y,t('냠!','CHOMP!'));continue;}
    if(e.type==='monsterEat'){playSfx('hurt',1);playSfx('bump',.9);impactAt(e.x,e.y,'#ff2fb0');bossFlash();Settings.vibrate([80,40,160]);if(!reduceMotion?.matches)fieldShake();if(e.heart){motion=null;wordFloat(e.x,e.y,'-1 ❤️');notify(t('잡아먹혔어요! 하트 1개를 잃었어요','Eaten! You lost a heart'),2);}else{resultDelay=1.3;notify(t('괴물에게 잡아먹혔어요!','The monster ate you!'),2);}continue;}
    if(e.type==='monsterBreak'){if(!e.shot){attackSide=1-attackSide;strike={at:clock,side:attackSide,direction:e.direction};}stoneFistSound();playSfx('gold',.8);impactAt(e.x,e.y,'#ff5fd0');Settings.vibrate([22,45,70]);renderer?.breakMonster?.(e.x,e.y,clock);if(!reduceMotion?.matches){fieldShake();burstCandy({...e,type:'rockBreak'});}scoreFloat(e.x,e.y,e.points,'rock');notify(e.back?t('괴물을 부쉈어요! 꼬리를 되찾았어요 +'+e.back,'Monster smashed! Tail moles rescued! +'+e.back):t('픽셀 괴물을 부쉈어요!','You smashed the pixel monster!'),1.6);continue;}
    if(e.type==='lastRush'){bgm.playbackRate=1.18;playSfx('charge',.8);notify(state.monster||state.arenaId?t('별 3개 남았어요! 괴물이 빨라졌어요','3 stars left! The monster got faster'):t('별 3개 남았어요!','3 stars left!'),1.8);continue;}
    if(e.type!=='eat')continue;
    eatUntil=clock+.55;Settings.vibrate(e.kind==='golden'?30:15);if(e.kind==='golden')playSfx('gold',.75);else eatSound();
    if(hasFists&&state.state==='playing'&&!state.invincible&&Math.random()<INVINCIBLE_CHANCE+(MG.Workshop?MG.Workshop.weaponChanceBonus('alipunch'):0)){
     state.invincible=true;invincibleRemaining=INVINCIBLE_SECONDS;playSfx('power',.85);MG.HitFx?.powerUpWord(fieldFx);
    }
    if(!reduceMotion?.matches){
     candyPulse?.cancel();
     candyPulse=candyIcon.animate?.([
      {transform:'scale(1)'},{transform:'scale(.82)',offset:.25},
      {transform:'scale(1.12)',offset:.65},{transform:'scale(1)'}
     ],{duration:240,easing:'ease-out'});
     burstCandy(e);
    }
    if(!e.prize)continue;
    const el=document.createElement('span'),icon=document.createElement('img');
    el.className='ns-float ns-pickup-float';el.textContent='+1';
    icon.src=icons[e.prize];icon.alt='';el.prepend(icon);
    fieldFx.appendChild(el);foodFloats.push({el,start:clock,x:e.x,y:e.y});
   }
   updatePlayUi();
  }
  function frame(now){if(closed)return;raf=requestAnimationFrame(frame);const dt=last?Math.max(0,(now-last)/1000):0;last=now;if(document.hidden||storageBlocked)return;if(dt>1&&state&&['playing','countdown'].includes(state.state)){pause();return;}input.flush();const advancing=state&&['playing','countdown','collisionAnimation','perfectClear'].includes(state.state);if(advancing)clock+=dt;
   // V2036 C 사용자: 치다가 막힘(탭 0.94초에 4번만 침) → 탭으로 치던 바위가 바로 앞에 남아 있으면 부서질 때까지 계속 돌며 침
   if(releaseAt!==null&&clock>=releaseAt&&state?.state==='playing'){const v=C.DIR[state.direction],h=state.body[0];if(state.rocks.some(r=>!r.hazard&&r.x===h.x+v.x&&r.y===h.y+v.y))releaseAt=clock+strikeDuration;}
   if(releaseAt!==null&&clock>=releaseAt){releaseAt=null;hitPointer=null;hitButton.classList.remove('is-attacking');}
   if(state?.state==='countdown'){countdown+=dt;if(countdown<countEnd)showCount();else{hide();C.go(state);renderedState='playing';updatePlayUi();syncMusic();}}
   else if(state?.state==='playing'){
    if(state.invincible){invincibleRemaining=Math.max(0,invincibleRemaining-dt);if(!invincibleRemaining)state.invincible=false;}
    const previousAi=aiRemaining;aiRemaining=Math.max(0,aiRemaining-dt);if(previousAi>0&&!aiRemaining)playSfx('aiOff',.6);
    if(Math.ceil(previousAi)!==Math.ceil(aiRemaining))updateSkills();
    // V2042 C 사용자: 멀리 있는 게 맞음 → 그림의 선두는 규칙 위치보다 한 칸 뒤에서 걸어오는 중이라, 칸에 거의 닿았을 때(80%)만 침(화면에서도 바로 앞)
    const arrived=!motion||motion.elapsed>=motion.duration*.8;
    if(hasFists&&arrived&&(hitPointer!==null||aiRemaining>0||state.invincible)&&(!strike||clock-strike.at>=strikeDuration)&&C.punch(state))events();
    accum+=dt;
    if(motion)motion.elapsed+=dt;
    const step=C.ARENAS[state.arenaId].stepMs/1000*(1+Math.min(.5,state.cos?.holdTime||0)); /* 사용자: 타임 키퍼 코스튬 = 게임 속도 (초×100)% 느리게 */
    while(accum>=step&&state.state==='playing'){
     accum-=step;
     if(aiRemaining>0&&!state.queued){const direction=C.autoDirection(state);if(direction)C.reserve(state,direction);}
     // V2043 C 사용자: 무적(돌주먹 효과) 중에는 앞에 돌·불덩이가 있으면 자동 타격(AI 와 같이)
     if(hasFists&&(aiRemaining>0||state.invincible)&&(!strike||clock-strike.at>=strikeDuration)&&C.punch(state))events();
     state.guarding=hitPointer!==null||releaseAt!==null||aiRemaining>0;
     if(aiRemaining>0&&C.canJump(state))state.jumpArmed=true;
     const previousBody=state.body.slice(),previousFacing=state.facing;
     const previousRival=state.boss?{body:state.boss.rival.body.map(p=>({x:p.x,y:p.y})),facing:state.boss.rival.facing.slice()}:null;
     const moved=C.tick(state);
     // V2042 C 사용자: 불덩이에 맞은 뒤 두더지는 없어지고 뒤쪽이 앞으로 붙음 → 그 번호를 빼고 이어 그려 뒤쪽이 한 칸씩 당겨 오게
     const lost=state.events.find(e=>e.type==='tailHit'&&e.serial>seenEvent);
     if(moved||lost||previousRival){
      const fromBody=previousBody.slice(),fromFacing=previousFacing.slice();
      if(lost){fromBody.splice(lost.index,1);fromFacing.splice(lost.index,1);renderer?.dropFollower?.(state,lost.index);}
      motion={previousBody:fromBody,previousFacing:fromFacing,rivalPrevious:previousRival,elapsed:accum,duration:step};
      if(moved&&state.body.length>previousBody.length&&!reduceMotion?.matches)tailJoin={index:state.body.length-1,start:clock-accum};
     }
     events();transition();
    }
   }
   else if(state&&['collisionAnimation','perfectClear'].includes(state.state)){resultDelay-=dt;if(resultDelay<=0)results();}
   updateInvincibleFx();
   if(notice.textContent&&clock>=noticeUntil)notice.textContent='';
   foodFloats=foodFloats.filter(f=>{
    const age=clock-f.start;
    const life=f.dur||.5;if(age>=life){f.el.remove();return false;}
    if(!f.burst){f.el.style.translate='0 '+(-age*40)+'px';f.el.style.opacity=String(Math.min(1,(1-age/life)*1.6));}
    return true;
   });
   if(state&&renderer){
    const progress=motion&&!state.finalResult&&state.state!=='clearChoice'?Math.min(1,motion.elapsed/motion.duration):1;
    const arena=C.ARENAS[state.arenaId],head=state.body[0];
    camera=MG.NeonSnakeRenderer.followCamera(arena,head,motion?.previousBody[0]??head,progress,camera,state.state==='playing'?dt:0);
    drawMinimap(arena,head,camera);
    fieldFx.classList.toggle('is-hunted',!!state.monster&&state.state==='playing'&&!(state.monster.wait>0)&&!state.monster.stunned&&state.monster.far<=3);
    updateBossUi(arena);
    updateBossSkillUi(arena);
    drawTargets(arena);
    updateJumpKey();
    updateStuck(arena);
    // V2032 C: 실드는 3D 판에서 그림(켜진 뒤 지난 시간만 넘김)
    if(state.shield&&!state.finalResult)shieldOnAt??=clock;else shieldOnAt=null;
    fistFlights=fistFlights.filter(flight=>{
     const {el,trail,start,event,side}=flight;if(clock<start)return true;
     if(!flight.dur){if(!event.boss){const h=state.body[0],o=motion?.previousBody?.[0]??h;event.origin={x:o.x+(h.x-o.x)*progress,y:o.y+(h.y-o.y)*progress};flight.face=C.DIR[state.direction];}let at=shotCell(event,.4);for(let k=0;k<3;k++){flight.dur=fistFlightTime(event.origin,flight.face,side,at);at=shotCell(event,flight.dur);}event.x=at.x;event.y=at.y;flight.path=cleanPath(fistPath(event.origin,flight.face,side,event));el.hidden=trail.hidden=false;playSfx('launch',.8);}
     const {dur}=flight,raw=(clock-flight.start)/dur,{x,y}=event;
     const tail=event.target.rivalTail&&state.boss?.rival?.body;
     if(raw>=1&&tail?.length>1&&(flight.hops=(flight.hops||0)+1)<6){
      const to=shotCell(event,0),p=flight.path,a=p[p.length-2],b=p[p.length-1];
      if(to.x!==b.x||to.y!==b.y){let goal=shotCell(event,.12);if(goal.x===b.x&&goal.y===b.y)goal=to;/* 꼬리가 이쪽으로 오는 중이면 마중 나가 맞힘 */const alongX=Math.abs(b.x-a.x)>Math.abs(b.y-a.y),first=alongX?(goal.x-b.x)*(b.x-a.x)>0:(goal.y-b.y)*(b.y-a.y)<=0,corner=first?{x:goal.x,y:b.y}:{x:b.x,y:goal.y};
       flight.path=cleanPath([b,corner,goal]);event.x=goal.x;event.y=goal.y;flight.start=clock;flight.dur=.04+.05*pathLength(flight.path);flight.even=true;return true;}
     }
     if(raw>=1){
      el.remove();trail?.remove();
      // V2262 C: 돌·불덩이·보스 꼬리는 지금(닿는 순간) 깨짐. 날아가는 사이 이미 없어졌으면 충격만
      const at=fistAim(event,progress),hit=C.launchFist(state,event.target);impactAt(at.x,at.y,event.direction?'#ff8a2a':'#5ff3ff');
      if(!reduceMotion?.matches)fistSmashes.push({key:'smash'+event.serial,kind:'smash',x:at.x,y:at.y,color:event.direction?[1,.5,.15]:[.45,.85,1],start:clock});
      if(event.direction&&hit)scoreFloat(x,y,10,'fire');
      if(hit)events();if(!hit||event.direction||event.target.rivalTail){stoneFistSound();Settings.vibrate([22,45,35]);if(!reduceMotion?.matches)burstCandy({...event,x:at.x,y:at.y,type:'rockBreak'});}return false;
     }
     // V2038 C 사용자: 두더지 정면(바라보는 쪽 반 칸 앞)에서 발사, 목표까지 직선(점점 빨라짐, 가운데에서 1.25배)
     // V2039 C 사용자: 직선 운동 = 두더지 정면으로 발사 → 목표 줄에 닿으면 90°씩 꺾어 맞춤(가로·세로로만). 주먹 머리·꼬리도 꺾임
     const travel=flight.even?raw:Math.pow(raw,1.4),path=flight.path,total=pathLength(path);
     let left=travel*total,i=1;while(i<path.length-1&&left>Math.hypot(path[i].x-path[i-1].x,path[i].y-path[i-1].y)){left-=Math.hypot(path[i].x-path[i-1].x,path[i].y-path[i-1].y);i++;}
     const a=path[i-1],b=path[i],seg=Math.hypot(b.x-a.x,b.y-a.y)||1,cur={x:a.x+(b.x-a.x)*Math.min(1,left/seg),y:a.y+(b.y-a.y)*Math.min(1,left/seg)};flight.at=cur;
     const [cx,cy]=MG.NeonSnakeRenderer.projectCell(cur.x,cur.y,arena,camera),[ex,ey]=MG.NeonSnakeRenderer.projectCell(cur.x+(b.x-a.x)/seg,cur.y+(b.y-a.y)/seg,arena,camera);
     const angle=Math.atan2(ey-cy,ex-cx)*180/Math.PI,frame=Math.floor(raw*FIST_ROLLS*12)%12;
     for(const node of [el,trail]){if(!node)continue;node.style.left=cx*100+'%';node.style.top=cy*100+'%';}
     el.style.setProperty('--rot',angle+'deg');el.style.setProperty('--flip',side||1);el.style.setProperty('--s',(1+.25*Math.sin(Math.PI*travel)).toFixed(3));el.style.backgroundPositionX=(frame/11*100)+'%';
     trail?.style.setProperty('--rot',angle+'deg');trail?.style.setProperty('--len',(.4+.6*Math.min(1,raw*2.5)).toFixed(3));
     return true;
    });
    if(!arrow.hidden){const direction=C.DIR[state.queued||state.direction];positionAtCell(arrow,head.x+direction.x,head.y+direction.y,arena,camera);}
    for(const item of foodFloats)positionAtCell(item.el,item.x,item.y,arena,camera);
    const punch=state.state==='playing'&&strike&&clock-strike.at<swingDuration
     ?{progress:(clock-strike.at)/swingDuration,side:strike.side,direction:strike.direction}
     :null,shotAge=fistPose&&state.state==='playing'?clock-fistPose.at:9,shotPose=shotAge<FIST_WIND?{side:fistPose.side,progress:0,pull:Math.sin(Math.PI/2*Math.min(1,shotAge/(FIST_WIND*.7)))}:shotAge<FIST_WIND+.24?{side:fistPose.side,progress:(shotAge-FIST_WIND)/.24}:null,recoil=shotPose&&!shotPose.pull&&!reduceMotion?.matches?Math.sin(Math.PI*Math.pow(shotPose.progress,.6)):0;
    // V2031 C 사용자: AI 중에는 앞 2칸에 방해물(돌·공격물)이 있을 때만 팔 회전(한 번 0.94초=9바퀴, 계속 있으면 이어서)
    if(state.state==='playing'&&(aiRemaining>0||state.invincible)){
     const v=C.DIR[state.queued||state.direction],h=state.body[0],ahead=[1,2].map(k=>({x:h.x+v.x*k,y:h.y+v.y*k}));
     if([...state.rocks,...state.weapons,...(state.monster?[state.monster]:[])].some(o=>ahead.some(p=>p.x===o.x&&p.y===o.y))){if(clock>=aiSpinUntil)aiSpinStart=clock;aiSpinUntil=clock+TAP_SPIN;}
    }
    const spin=state.state==='playing'&&hitPointer!==null?clock-spinStart:state.state==='playing'&&clock<aiSpinUntil?clock-aiSpinStart:null;
    // V2036 C 사용자: 4~5타 바위를 칠 때 회전이 안 보임 → 팔이 도는 중에는 뻗기 대신 회전을 보여 줌(번쩍·소리·흔들림은 그대로)
    if(renderer)renderer.render(state,clock,{eatUntil,tailJoin,punch:shotPose||(spin!=null?null:punch),spin:shotPose?null:spin,recoil,golden:!!state.invincible&&!state.finalResult,ai:aiRemaining>0&&!state.finalResult,shieldAge:shieldOnAt==null?null:clock-shieldOnAt,previousBody:motion?.previousBody,previousFacing:motion?.previousFacing,rivalPrevious:motion?.rivalPrevious,progress,camera,frozen:!!state.boss?.frozen&&!state.finalResult,skills:skillItems(arena,progress),warp:warpLook(arena,progress),walking:state.state==='playing'&&!!motion&&!state.boss?.frozen});
   }
  }
  function background(){if(document.hidden){pause();last=0;syncMusic();}}
  function close(){
    if(closed)return;
    closed=true;
    assetController.abort();
    cancelAnimationFrame(raf);
    for(const {audio} of audioAssets)audio.pause();
    sfxOut?.disconnect();
    const cleanup=()=>{
      renderer?.dispose();
      if(!renderer)canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
      for(const {audio} of audioAssets){audio.removeAttribute('src');audio.load();}
      unsub();
      document.removeEventListener('visibilitychange',background);
      root.removeEventListener('pagehide',pause);
      host.remove();
      options.onClose?.();
    };
    if(options.transitionOut)options.transitionOut(host,cleanup);else cleanup();
  }
  pauseButton.addEventListener('click',pause);document.addEventListener('visibilitychange',background);root.addEventListener('pagehide',pause);
  const loading=document.createElement('div');loading.className='ppc-overlay ns-entry-loading';
  loading.setAttribute('role','status');
  const loadingPanel=document.createElement('div');loadingPanel.className='ppc-dialog ppc-dialog--loading';
  const loadingTitle=document.createElement('h2');loadingTitle.textContent=t('로딩 중','Loading');
  const loadingBar=document.createElement('div');loadingBar.className='ppc-loading-bar';
  loadingBar.setAttribute('role','progressbar');loadingBar.setAttribute('aria-label',t('네온 스네이크 로딩 중','Loading Neon Snake'));
  loadingPanel.append(loadingTitle,loadingBar);loading.appendChild(loadingPanel);host.appendChild(loading);
  function warmAudio({audio,src}){
   return new Promise(resolve=>{
    if(audio.readyState>=2){resolve();return;}
    const signal=assetController.signal,timeout=setTimeout(done,4500);
    function done(){
     clearTimeout(timeout);signal.removeEventListener('abort',done);
     audio.removeEventListener('loadeddata',done);audio.removeEventListener('error',done);
     resolve();
    }
    audio.addEventListener('loadeddata',done,{once:true});audio.addEventListener('error',done,{once:true});
    signal.addEventListener('abort',done,{once:true});audio.src=src;audio.load();
   });
  }
  async function prepare(){
   hide();loading.hidden=false;machine.classList.add('ns-preparing');
   try{
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    if(closed)return;
    S.recover();
    const media=Promise.all([
     ...audioAssets.map(warmAudio),
     root.MoleAssetLoader?.preparePaths([...MG.PangCannon.moleResultArt,moleIcon,moleBlinkIcon,recordArt]).catch(e=>console.warn('Neon Snake result artwork preparation',e))
    ]);
    /* V2147 C 사용자: 일시정지 뒤 '화면 연결이 끊겼어요' — 브라우저가 3D 화면을 껐다 돌려주면(webglcontextrestored) 3D 를 다시 만들어 그 판 그대로 이어 하기. gen = 옛 3D 의 꺼짐 알림 무시 */
    let rendererGen=0;const lostText=()=>t('화면 연결이 끊겼어요. 광장으로 돌아간 후 다시 입장해 주세요.','Graphics connection lost. Re-enter from the plaza.');
    const makeRenderer=()=>{const gen=++rendererGen;return MG.NeonSnakeRenderer.create(canvas,()=>{if(gen!==rendererGen||closed)return;pause();renderer=null;notify(t('화면이 잠시 꺼졌어요. 다시 켜는 중…','Graphics paused. Restoring…'),60);
     canvas.addEventListener('webglcontextrestored',async()=>{if(closed||gen!==rendererGen)return;try{const next=await makeRenderer();if(closed){next.dispose();return;}renderer=next;renderer.render(state||C.createState(0),clock);notify(t('화면이 다시 켜졌어요.','Graphics restored.'),1.5);if(state&&state.state==='paused')pauseMenu();}catch(e){console.warn('Neon Snake renderer restore',e);notify(lostText(),60);}},{once:true});
    },assetController.signal,{fists:hasFists});};
    renderer??=await makeRenderer();
    if(closed){renderer.dispose();return;}
    $('.ns-heart-badge img').src=icons.heart;
    $('.ns-mole-icon img').src=moleIcon;
    $('.ns-mole-blink').src=moleBlinkIcon;
    renderer.render(C.createState(0),0);
    await media;
    if(closed)return;
    ready=true;machine.classList.remove('ns-preparing');loading.hidden=true;
    entryMenu();
    raf=requestAnimationFrame(frame);
   }catch(e){
    if(closed)return;
    ready=false;loading.hidden=true;
    error(e,prepare);
   }
  }
  await prepare();
  return {close,stats:()=>renderer?.stats(),state:()=>state};
 }
 MG.NeonSnake={open};
})(window);
