(function(root){'use strict';const MG=root.MoleGame,C=MG.NeonSnakeCore,S=MG.NeonSnakeStore,Settings=root.FGH.Settings;
 async function open(options={}){
  if(document.querySelector('.neon-snake'))return false;
  const en=Settings.get('lang')==='en',t=(ko,eng)=>en?eng:ko,host=document.createElement('section');host.className='neon-snake';host.setAttribute('aria-label','NEON SNAKE');
  host.innerHTML='<div class="ns-machine"><header class="ns-top"><div class="ns-objective" hidden><span class="ns-candy-icon" aria-hidden="true"></span><span class="ns-remaining"></span></div><div class="ns-tools"><div class="ns-heart-badge" hidden><img alt=""><span></span></div><button class="ns-small ns-help" aria-label="Help">?</button><button class="ns-small ns-pause" aria-label="Pause">Ⅱ</button></div></header><div class="ns-field-space"><div class="ns-board"><div class="ns-playfield"><canvas></canvas><div class="ns-playfield-fx"><div class="ns-arrow" hidden>➜</div><div class="ns-notice" aria-live="polite"></div></div></div></div></div><div class="ns-controls"><div class="ns-dpad"></div><button type="button" class="ns-punch" disabled></button></div><div class="ns-footer">MOLE PANG · NEON SNAKE</div></div><div class="ns-overlay"><div class="ns-dialog"></div></div><div class="ppc-overlay ns-result-overlay" role="dialog" aria-modal="true" hidden><div class="ppc-dialog"></div></div>';
  document.body.appendChild(host);const $=sel=>host.querySelector(sel),overlay=$('.ns-overlay'),resultOverlay=$('.ns-result-overlay'),dialog=$('.ns-dialog'),board=$('.ns-board'),fieldFx=$('.ns-playfield-fx'),machine=$('.ns-machine'),topBar=$('.ns-top'),heartBadge=$('.ns-heart-badge'),canvas=$('canvas'),controls=$('.ns-dpad'),arrow=$('.ns-arrow'),notice=$('.ns-notice');let state=null,renderer=null,closed=false,raf=0,last=0,accum=0,clock=0,countdown=0,resultDelay=0,seenEvent=0,eatUntil=0,noticeUntil=0,baseline=0,recordShown=false,settled=null,renderedState='',returnHelp=null,pendingExit=null,inAction=false,screenToken=0,storageBlocked=false,ready=false,foodFloats=[];
  const assetController=new AbortController();
  const bgmTracks=['audio/bgm-home-1.mp3','audio/bgm-home-3.mp3','audio/bgm-game-1.mp3'].map(src=>({src,audio:new Audio()}));
  const countVoice=new Audio(),defeatBgm=new Audio();
  const audioAssets=[...bgmTracks,{src:'audio/mole-countdown-go.mp3',audio:countVoice},{src:'audio/pang-cannon/defeat.mp3',audio:defeatBgm}];
  for(const {audio} of audioAssets){audio.preload='auto';audio.loop=audio!==countVoice;audio.volume=audio===countVoice ? .28 : .25;}
  let bgm=bgmTracks[0].audio,audioContext=null;
  const countStep=.65,countGo=3*countStep,countEnd=countGo+.36;
  let countShown=-1;
  let motion=null,heartBase=0;
  const icons=MG.NeonSnakeRenderer.rewardIcons;
  function active(){return !document.hidden&&(state?.state==='playing'||state?.state==='clearChoice'||state?.state==='perfectClear'||state?.state==='results'&&state.finalResult!=='gameOver');}
  function syncMusic(){if(document.hidden||state?.state!=='countdown'||!Settings.get('sound'))countVoice.pause();if(active()&&Settings.get('music'))bgm.play().catch(()=>{});else bgm.pause();if(!document.hidden&&Settings.get('music')&&state?.state==='results'&&state.finalResult==='gameOver')defeatBgm.play().catch(()=>{});else defeatBgm.pause();if(audioContext){const silent=!Settings.get('sound')||document.hidden||!state||['paused','clearConfirm','clearChoice','tutorial'].includes(state.state);if(silent)audioContext.suspend().catch(()=>{});else audioContext.resume().catch(()=>{});}}
  const controlBar=$('.ns-controls'),punch=$('.ns-punch'),punchLabel=document.createElement('span');
  punchLabel.textContent=t('펀치','PUNCH');punch.appendChild(punchLabel);
  const statusRow=document.createElement('div'),topTools=$('.ns-tools'),objective=$('.ns-objective'),pauseButton=$('.ns-pause');
  statusRow.className='ns-status-row';statusRow.hidden=true;topBar.prepend(statusRow);
  const pauseFace=document.createElement('span');
  pauseFace.setAttribute('aria-hidden','true');pauseButton.replaceChildren(pauseFace);
  const minimap=document.createElement('canvas');
  minimap.className='ns-minimap';minimap.width=240;minimap.height=240;minimap.hidden=true;
  minimap.setAttribute('role','img');
  minimap.setAttribute('aria-label',t('별사탕 위치와 현재 화면 범위','Map of candies and the current view'));
  const miniContext=minimap.getContext?.('2d');
  topBar.appendChild(minimap);
  const ninePad=document.createElement('div');ninePad.className='ns-nine-pad';ninePad.hidden=true;
  machine.insertBefore(ninePad,controlBar);
  const unsub=Settings.onChange(syncMusic);
  function unlockAudio(){if(!Settings.get('sound'))return;try{audioContext=audioContext||new(root.AudioContext||root.webkitAudioContext)();audioContext.resume().catch(()=>{});}catch(e){/* Audio is optional. */}}
  function fx(type){const patterns={direction:8,eat:15,golden:30,collision:[22,45,35],perfect:[35,65,35],unlock:25};Settings.vibrate(patterns[type]||12);if(!Settings.get('sound'))return;try{audioContext=audioContext||new(root.AudioContext||root.webkitAudioContext)();audioContext.resume().catch(()=>{});const osc=audioContext.createOscillator(),gain=audioContext.createGain(),now=audioContext.currentTime,f={direction:460,eat:650,golden:990,collision:130,perfect:1150,unlock:880}[type]||600;osc.frequency.setValueAtTime(f,now);osc.frequency.exponentialRampToValueAtTime(type==='collision'?65:f*1.35,now+.09);gain.gain.setValueAtTime(.05,now);gain.gain.exponentialRampToValueAtTime(.001,now+.13);osc.connect(gain);gain.connect(audioContext.destination);osc.start(now);osc.stop(now+.14);}catch(e){/* Audio unavailable; rules continue. */}}
  const input=MG.NeonSnakeInput.create(direction=>{if(state&&C.reserve(state,direction)){fx('direction');updatePlayUi();}}),down=new Set();
  function bindDirection(button,direction){
   button.dataset.direction=direction;button.setAttribute('aria-label',direction);
   button.addEventListener('pointerdown',e=>{
    e.preventDefault();
    if(down.has(e.pointerId)||!ready||!overlay.hidden&&state?.state!=='countdown')return;
    down.add(e.pointerId);unlockAudio();button.setPointerCapture?.(e.pointerId);
    input.push(direction,e.timeStamp,e.pointerId);
   });
   for(const name of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(name,e=>down.delete(e.pointerId));
  }
  const arrows={up:'↑',left:'←',right:'→',down:'↓'};
  for(const [direction,symbol] of Object.entries(arrows)){
   const button=document.createElement('button');button.className='ns-direction';button.innerHTML='<span>'+symbol+'</span>';
   bindDirection(button,direction);controls.appendChild(button);
  }
  const nineKeys=[
   {},{direction:'up'}, {},
   {direction:'left'},{label:t('타격','HIT'),action:'hit'},{direction:'right'},
   {label:t('장착','EQUIP'),action:'skill-left'},{direction:'down'},{label:t('장착','EQUIP'),action:'skill-right'}
  ];
  nineKeys.forEach(({direction,label='',action},index)=>{
   const button=MG.LaneControls.makeSimpleKey(index,direction?arrows[direction]:label);
   if(direction)bindDirection(button,direction);
   else {
    button.disabled=true;
    if(action){
     button.dataset.action=action;
     if(action!=='hit')button.setAttribute('aria-label',action==='skill-left'?t('왼쪽 스킬 장착','Equip left skill'):t('오른쪽 스킬 장착','Equip right skill'));
    }
    else button.setAttribute('aria-hidden','true');
   }
   ninePad.appendChild(button);
  });
  function hide(){screenToken++;overlay.hidden=true;dialog.innerHTML='';overlay.classList.remove('ns-count-shade');}
  function hideResult(){if(!resultOverlay.hidden)MG.PangCannon.clearMoleResult(resultOverlay);}
  function show(title,description,buttons,extra){hideResult();const token=++screenToken;overlay.hidden=false;overlay.classList.remove('ns-count-shade');dialog.className='ns-dialog';dialog.innerHTML='';if(title){const h=document.createElement('h2');h.textContent=title;dialog.appendChild(h);}if(description){const p=document.createElement('p');p.textContent=description;dialog.appendChild(p);}if(extra)dialog.appendChild(extra);const actions=document.createElement('div');actions.className='ns-actions';for(const [label,fn,secondary]of buttons||[]){const b=document.createElement('button');b.className='ns-action'+(secondary?' secondary':'');b.textContent=label;b.addEventListener('click',()=>{if(inAction||closed||screenToken!==token)return;inAction=true;try{unlockAudio();fn();}catch(e){error(e,fn);}finally{inAction=false;}});actions.appendChild(b);}dialog.appendChild(actions);input.clear();down.clear();}
  function error(err,retry){storageBlocked=!!state?.finalResult;console.error('NEON SNAKE',err);show(t('저장 또는 불러오기를 완료하지 못했어요','Could not save or load'),t('진행 상태를 유지했습니다. 다시 시도해 주세요.','Your current session is preserved. Please retry.'),[[t('다시 시도','Retry'),retry||selection],[t('광장 복귀','Back to plaza'),close,true]]);}
  function notify(text,seconds=1.5){notice.textContent=text;noticeUntil=clock+seconds;}
  function positionAtCell(element,x,y,arena,camera){const [left,top]=MG.NeonSnakeRenderer.projectCell(x,y,arena,camera);element.style.left=left*100+'%';element.style.top=top*100+'%';}
  function setBoardShape(arena){
   const view=MG.NeonSnakeRenderer.viewport(arena),first=arena.id===0;
   host.classList.toggle('ns-round-one',first);board.style.setProperty('--ns-board-ratio',view.width/view.height);
   if(first){
    board.prepend(topBar);statusRow.append(heartBadge,objective,pauseButton);
   }else{
    machine.prepend(topBar);topBar.insertBefore(objective,statusRow);topTools.prepend(heartBadge);topTools.appendChild(pauseButton);
   }
   statusRow.hidden=!first;
   pauseButton.classList.toggle('ns-small',!first);
   pauseButton.classList.toggle('rb-pause-button',first);
   pauseButton.classList.toggle('rb-pause-button--a',first);
   pauseFace.classList.toggle('rb-pause-face',first);pauseFace.textContent=first?'II':'Ⅱ';
   ninePad.hidden=!first;controlBar.hidden=first;
   heartBadge.hidden=!first;$('.ns-help').hidden=first;minimap.hidden=!first||!miniContext;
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
   for(const food of state.foods){
    ctx.fillStyle=food.kind==='golden'?'#ffda62':'#8af5ef';
    ctx.beginPath();ctx.arc((food.x+.5)*cell,(food.y+.5)*cell,cell*.36,0,Math.PI*2);ctx.fill();
   }
   ctx.fillStyle='#fff';
   ctx.fillRect(head.x*cell+inset,head.y*cell+inset,cell-inset*2,cell-inset*2);
  }
  function updatePlayUi(){
   if(!state)return;
   const arena=C.ARENAS[state.arenaId],remaining=Math.max(0,arena.candyGoal-state.collected);
   objective.hidden=false;objective.setAttribute('aria-label',t('남은 별사탕 '+remaining+'개',remaining+' star candies left'));
   if(arena.id===0){const hearts=heartBase+(settled?0:state.loot.heart);$('.ns-heart-badge span').textContent=MG.Economy.formatK(hearts);heartBadge.setAttribute('aria-label',t('하트 '+hearts+'개',hearts+' hearts'));}
   $('.ns-remaining').textContent=arena.id===0?String(remaining):t(remaining+'개',String(remaining));
   board.dataset.theme=arena.id===0||arena.width<=7?'mint':arena.width<=10?'blue':'pink';
   for(const b of (arena.id===0?ninePad:controls).children)b.classList.toggle('is-queued',state.queued===b.dataset.direction);
   arrow.hidden=!(state.state==='countdown'&&state.initialCountdown);
   if(!arrow.hidden){const d=state.queued||state.direction;arrow.style.rotate=({right:0,down:90,left:180,up:-90}[d])+'deg';}
  }
  function startCountdown(){
   hideResult();
   countdown=0;countShown=-1;accum=0;last=0;renderedState='';input.clear();syncMusic();updatePlayUi();
   countVoice.pause();countVoice.currentTime=0;
   if(Settings.get('sound')&&!document.hidden)countVoice.play().catch(()=>{});
   showCount();
  }
  function showCount(){
   const step=countdown>=countGo?3:Math.min(2,Math.floor(countdown/countStep));
   if(step===countShown)return;
   countShown=step;overlay.hidden=false;overlay.classList.add('ns-count-shade');
   dialog.className='round-intro-count '+(step===3?'cgo':'c'+(3-step));
   dialog.textContent=step===3?'GO!':String(3-step);
   void dialog.offsetWidth;dialog.classList.add('pop');
  }
  function start(id){if(!ready)return;hideResult();defeatBgm.pause();defeatBgm.currentTime=0;state=S.start(id);if(id===0)heartBase=MG.Economy.getHearts();setBoardShape(C.ARENAS[id]);motion=null;storageBlocked=false;$('.ns-pause').disabled=false;settled=null;baseline=S.load().arenas[id].best;recordShown=false;seenEvent=0;clock=0;eatUntil=0;resultDelay=0;foodFloats.forEach(x=>x.el.remove());foodFloats=[];notice.textContent='';bgm.pause();bgm=bgmTracks[Math.floor(id/3)].audio;bgm.currentTime=0;if(!S.load().tutorial)tutorial(true);else startCountdown();updatePlayUi();}
  function selection(){
   storageBlocked=false;state=null;settled=null;syncMusic();arrow.hidden=true;$('.ns-objective').hidden=true;$('.ns-pause').disabled=true;
   const records=S.load(),grid=document.createElement('div');grid.className='ns-arenas';
   for(const arena of C.ARENAS){
    const record=records.arenas[arena.id],button=document.createElement('button');button.className='ns-arena';button.disabled=!record.unlocked;
    button.innerHTML='<b>'+arena.width+' × '+arena.height+(record.unlocked?'':' 🔒')+'</b><small>'+t('별사탕 '+arena.candyGoal+'개',arena.candyGoal+' STAR CANDIES')+'</small><small>BEST '+record.best+'</small>';
    button.addEventListener('click',()=>{unlockAudio();if(!state)try{start(arena.id);}catch(e){error(e,()=>start(arena.id));}});grid.appendChild(button);
   }
   show(t('경기장 선택','SELECT ARENA'),t('별사탕을 모아 두더지 친구들을 데려오세요','Collect star candies and bring more moles along'),[[t('게임 방법','How to play'),()=>tutorial(false)],[t('광장 복귀','Back to plaza'),close,true]],grid);
  }
  function tutorial(first){returnHelp=first?'start':state?'paused':'selection';if(first)state.state='tutorial';const list=document.createElement('ol');list.className='ns-tutorial';for(const text of [t('방향 버튼으로 이동 방향을 바꿔요.','Use the direction buttons to turn.'),t('벽이나 몸체에 부딪히면 게임이 끝나요.','Hitting a wall or your body ends the game.'),t('별사탕을 모으면 점수가 오르고 두더지 친구들이 합류해요.','Collect star candies to score points and add moles to your line.'),t('남은 별사탕이 0개가 되면 라운드를 클리어할 수 있어요.','Clear the round when no goal candies remain.'),t('100%를 채우면 PERFECT CLEAR!','Fill 100% for a PERFECT CLEAR!')]){const li=document.createElement('li');li.textContent=text;list.appendChild(li);}show(t('게임 방법','HOW TO PLAY'),'',[[t(first?'시작':'확인',first?'Start':'OK'),()=>{if(first){S.tutorial();state.state='countdown';startCountdown();}else if(state){renderedState='';pauseMenu();}else selection();}]],list);syncMusic();}
  function pause(){if(!state||!C.pause(state))return;input.clear();down.clear();accum=0;last=0;arrow.hidden=true;pauseMenu();syncMusic();}
  function pauseMenu(){renderedState='paused';const buttons=[[t('게임 재개','Resume'),()=>{if(C.resume(state)){if(state.state==='clearChoice')choice();else startCountdown();}}]];if(C.canClear(state))buttons.push([t('클리어 종료','Finish clear'),()=>{C.confirmClear(state);clearConfirm();}]);buttons.push([t('게임 방법','How to play'),()=>tutorial(false),true],[t('경기장 선택','Select arena'),()=>forfeit('selection'),true],[t('광장 복귀','Back to plaza'),()=>forfeit('home'),true]);show(t('일시정지','PAUSED'),'',buttons);}
  function forfeit(destination){pendingExit=destination;show(t('게임을 그만할까요?','Leave this game?'),t('이번 점수와 보상은 저장되지 않아요.','This score and reward will not be saved.'),[[t('포기 확정','Forfeit'),()=>{C.finish(state,'forfeit');if(pendingExit==='home')close();else selection();}],[t('취소','Cancel'),pauseMenu,true]]);}
  function showSharedResult({title,score,coins,win,buttons}){
   hide();const token=screenToken;
   MG.PangCannon.paintMoleResult(resultOverlay,{title,score,coins,win,buttons,t,
    failureMessage:t('삼가 다시 도전...','Better luck next time...'),failureStamp:t('재도전','RETRY')},
    action=>{if(closed||inAction||resultOverlay.hidden||token!==screenToken)return;inAction=true;try{unlockAudio();action();}catch(errorValue){error(errorValue,action);}finally{inAction=false;}});
  }
  function settleResult(){
   if(!settled){settled=S.settle(state);if(state.arenaId===0)heartBase=MG.Economy.getHearts();}
   storageBlocked=false;
  }
  function finishGoal(destination){
   if(state.state==='clearChoice')C.choose(state,false);
   try{settleResult();}catch(e){error(e,()=>finishGoal(destination));return;}
   if(destination==='next')start(state.arenaId+1);else close();
  }
  function choice(){
   renderedState='clearChoice';
   const buttons=[];
   if(state.arenaId<C.ARENAS.length-1)buttons.push([t('다음 라운드','Next round'),()=>finishGoal('next')]);
   buttons.push([t('100% 도전','100% challenge'),()=>{if(C.choose(state,true))startCountdown();}],[t('광장 복귀','Back to plaza'),()=>finishGoal('home')]);
   showSharedResult({title:t('성공','SUCCESS'),score:state.score,coins:C.coins(state,'stageClear'),win:true,buttons});
   syncMusic();
  }
  function clearConfirm(){renderedState='clearConfirm';show(t('클리어 종료','FINISH CLEAR'),t('현재 점수로 코인 2배 보상을 받고 클리어하시겠습니까?','Clear now and receive double coins for your current score?'),[[t('클리어 확정','Confirm clear'),()=>{C.clearDecision(state,true);transition();}],[t('취소','Cancel'),()=>{C.clearDecision(state,false);pauseMenu();},true]]);}
  function results(){
   try{settleResult();}catch(e){error(e,results);return;}
   state.state='results';renderedState='results';syncMusic();
   const id=state.arenaId,win=state.finalResult!=='gameOver';
   const title=state.finalResult==='perfectClear'?t('완벽 클리어','PERFECT CLEAR'):win?t('성공','SUCCESS'):t('실패','FAIL');
   const next=win&&settled.records.arenas[id+1]?.unlocked;
   const buttons=[[next?t('다음 라운드','Next round'):t('다시하기','Retry'),()=>start(next?id+1:id)],[t('광장 복귀','Back to plaza'),close]];
   showSharedResult({title,score:state.score,coins:settled.coins,win,buttons});
   if(settled.unlocked>=0)fx('unlock');
   updatePlayUi();
  }
  function transition(){if(!state||renderedState===state.state)return;renderedState=state.state;if(state.finalResult&&!settled){try{settleResult();}catch(e){error(e,()=>{renderedState='';transition();});return;}}if(state.state==='clearChoice')choice();else if(state.state==='paused')pauseMenu();else if(state.state==='collisionAnimation'){hide();resultDelay=.7;fx('collision');syncMusic();}else if(state.state==='perfectClear'){hide();resultDelay=1.5;fx('perfect');syncMusic();}else if(state.state==='stageClear')results();}
  function events(){if(!state)return;for(const e of state.events){if(e.serial<=seenEvent)continue;seenEvent=e.serial;if(e.type==='eat'){eatUntil=clock+.55;fx(e.kind==='golden'?'golden':'eat');const el=document.createElement('span');el.className='ns-float';if(e.prize){const icon=document.createElement('img');icon.src=icons[e.prize];icon.alt='';el.classList.add('ns-pickup-float');el.textContent='+1';el.prepend(icon);}else el.textContent='+'+e.points;fieldFx.appendChild(el);foodFloats.push({el,start:clock,x:e.x,y:e.y});}}if(!recordShown&&state.score>baseline){recordShown=true;notify('NEW RECORD!');}updatePlayUi();}
  function frame(now){if(closed)return;raf=requestAnimationFrame(frame);const dt=last?Math.max(0,(now-last)/1000):0;last=now;if(document.hidden||storageBlocked)return;if(dt>1&&state&&['playing','countdown'].includes(state.state)){pause();return;}input.flush();const advancing=state&&['playing','countdown','collisionAnimation','perfectClear'].includes(state.state);if(advancing)clock+=dt;
   if(state?.state==='countdown'){countdown+=dt;if(countdown<countEnd)showCount();else{hide();C.go(state);accum=0;renderedState='playing';updatePlayUi();syncMusic();}}
   else if(state?.state==='playing'){
    accum+=dt;
    if(motion)motion.elapsed+=dt;
    const step=C.ARENAS[state.arenaId].stepMs/1000;
    while(accum>=step&&state.state==='playing'){
     accum-=step;
     const previousBody=state.body.slice(),previousFacing=state.facing;
     if(C.tick(state))motion={previousBody,previousFacing,elapsed:accum,duration:step};
     events();transition();
    }
   }
   else if(state&&['collisionAnimation','perfectClear'].includes(state.state)){resultDelay-=dt;if(resultDelay<=0)results();}
   if(notice.textContent&&clock>=noticeUntil)notice.textContent='';foodFloats=foodFloats.filter(f=>{const age=clock-f.start;if(age>=.5){f.el.remove();return false;}f.el.style.translate='0 '+(-age*40)+'px';f.el.style.opacity=String(1-age*2);return true;});
   if(state&&renderer){
    const progress=motion&&!state.finalResult&&state.state!=='clearChoice'?Math.min(1,motion.elapsed/motion.duration):1;
    const arena=C.ARENAS[state.arenaId],head=state.body[0];
    const camera=MG.NeonSnakeRenderer.cameraFor(arena,head,motion?.previousBody[0],progress);
    drawMinimap(arena,head,camera);
    if(!arrow.hidden){const direction=C.DIR[state.queued||state.direction];positionAtCell(arrow,head.x+direction.x,head.y+direction.y,arena,camera);}
    for(const item of foodFloats)positionAtCell(item.el,item.x,item.y,arena,camera);
    renderer.render(state,clock,{eatUntil,previousBody:motion?.previousBody,previousFacing:motion?.previousFacing,progress,camera,walking:state.state==='playing'&&!!motion});
   }
  }
  function background(){if(document.hidden){pause();last=0;syncMusic();}}
  function close(){if(closed)return;closed=true;assetController.abort();cancelAnimationFrame(raf);renderer?.dispose();if(!renderer)canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();for(const {audio} of audioAssets){audio.pause();audio.removeAttribute('src');audio.load();}audioContext?.close().catch(()=>{});unsub();document.removeEventListener('visibilitychange',background);root.removeEventListener('pagehide',pause);host.remove();options.onClose?.();}
  $('.ns-pause').addEventListener('click',pause);$('.ns-help').addEventListener('click',()=>{if(!ready)return;if(!state){tutorial(false);return;}if(state.state==='playing'||state.state==='countdown'){pause();tutorial(false);}else if(state.state==='paused')tutorial(false);});document.addEventListener('visibilitychange',background);root.addEventListener('pagehide',pause);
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
     root.MoleAssetLoader?.preparePaths(MG.PangCannon.moleResultArt).catch(e=>console.warn('Neon Snake result artwork preparation',e))
    ]);
    renderer??=await MG.NeonSnakeRenderer.create(canvas,()=>{pause();notify(t('화면 연결이 끊겼어요. 광장으로 돌아간 후 다시 입장해 주세요.','Graphics connection lost. Re-enter from the plaza.'),60);},assetController.signal);
    if(closed){renderer.dispose();return;}
    $('.ns-heart-badge img').src=icons.heart;
    setBoardShape(C.ARENAS[0]);renderer.render(C.createState(0),0);
    await media;
    if(closed)return;
    ready=true;machine.classList.remove('ns-preparing');loading.hidden=true;
    if(!S.load().tutorial)start(0);else selection();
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
