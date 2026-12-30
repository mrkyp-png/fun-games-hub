(function(root){'use strict';const MG=root.MoleGame,KEY='mole.gameRules.skip.v2';let current=null;
 const ko=()=>root.FGH.I18N.lang==='ko',t=(a,b)=>ko()?a:b;
 const names={smoke:['방귀 두더지','Farting mole'],thief:['도둑 두더지','Thief mole'],drink:['콜라 두더지','Cola mole'],phone:['게임 두더지','Gaming mole']};
 const weaponNotes={
  hammer:{name:['뿅망치','Mallet'],body:['기본 타격 무기예요.','A basic striking weapon.']},
  cannon:{name:['팡팡 캐논','Pang Pang Cannon'],body:['2·3타 대상의 첫 타격에서 연사가 발동하면 남은 타격을 자동으로 쏴요.','A burst can trigger on the first hit and fire the remaining shots automatically.']},
  goldhammer:{name:['골드 묠니르','Gold Mjolnir'],body:['타격할 때 지진이 발동하면 주변 타격 대상도 함께 공격해요.','A hit can trigger a quake that strikes nearby targets.']},
  alipunch:{name:['돌주먹','Stone Fist'],body:['타격 대상을 처치하면 무적이 발동할 수 있어요. 무적 5초 동안 일반 두더지와 색깔 두더지도 잡을 수 있어요. 폭탄을 든 두더지는 피하세요.','Defeating a target can grant 5 seconds of invincibility. You can catch both normal and colored moles during that time. Avoid moles carrying bombs.']}
 };
 const bonus=()=>t('추가 보너스를 줘요.\n확률에 따라 아이템과 소모품을\n획득할 수 있어요.\n당첨 보상은 메일함으로 지급됩니다.','Golden moles give bonuses.\nWin items and consumables\nbased on drop chances.\nRewards go to your mailbox.');
 function modeFor(light,round){return light!=='easy'&&round===6?'colored':light!=='easy'&&round===8?'mixed':'prankster';}
 function shouldShow(k){try{return localStorage.getItem(k||KEY)!=='1';}catch(e){return true;}}
 function samplesFor(mode,kind){
  const ids=kind&&kind!=='any'&&kind!=='combo'?[kind]:['smoke','thief','drink','phone'];
  const list=ids.map((behavior,i)=>({behavior,label:t(...names[behavior]),kind:mode==='colored'?'animal':'mole',color:i%4,...(mode==='colored'?{tint:[4,2,1,0][i%4]}:{})}));
  if(mode==='mixed'&&kind==='any')list.push({kind:'animal',color:1,behavior:'drink',label:t('색깔 두더지','Colored mole')});return list;
 }
 function close(){if(current)current.close(false);}
 function panel(options){
  close();const previous=document.activeElement,overlay=document.createElement('div');overlay.className='mole-guide-overlay';overlay.id=options.mission?'mission-intro':'mole-game-rules';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.tabIndex=-1;
  const card=document.createElement('div');card.className='mole-guide-card';const title=document.createElement('h2');title.id='mole-guide-title';title.textContent=options.title;overlay.setAttribute('aria-labelledby',title.id);card.appendChild(title);
  if(options.clearCondition){
   const block=document.createElement('p');block.className='mole-guide-clear';
   const label=document.createElement('span');label.className='mole-guide-clear-label';label.textContent=t('클리어 조건','Clear condition');
   const target=document.createElement('strong');target.textContent=options.clearCondition;
   block.append(label,target);card.appendChild(block);
   overlay.setAttribute('aria-describedby','mole-guide-clear');block.id='mole-guide-clear';
  }
  const details=document.createElement('div');details.className='mole-guide-details';card.appendChild(details);
  if(options.description){const p=document.createElement('p');p.className='mole-guide-description';p.textContent=options.description;details.appendChild(p);}
  const gallery=document.createElement('div');gallery.className='mole-guide-gallery'+(options.mission?'':' mole-guide-gallery--rules')+(options.sections.length===2?' mole-guide-gallery--two':'');details.appendChild(gallery);const samples=[];
  options.sections.forEach(section=>{const group=document.createElement('section');group.className='mole-guide-group'+(section.tone?' mole-guide-group--'+section.tone:'');const h=document.createElement('h3');h.textContent=section.title;group.appendChild(h);const row=document.createElement('div');row.className=section.sideText?'mole-guide-golden-row':'mole-guide-figures';row.style.setProperty('--guide-columns',options.mission?Math.min(4,section.samples.length):Math.max(4,section.samples.length));group.appendChild(row);
   section.samples.forEach(sample=>{const figure=document.createElement('figure');figure.className='mole-guide-figure';const slot=document.createElement('div');slot.className='mole-guide-actor-slot';figure.appendChild(slot);const label=document.createElement('figcaption');label.className='mole-guide-label ws-action-frame inv-action-frame'+(sample.good||sample.bomb?' is-avoid':'');const parts=ko()?sample.label.replace(/\s*두더지$/,''):'Mole';
    if(ko()&&/두더지$/.test(sample.label)){const a=document.createElement('span'),b=document.createElement('span');a.className=b.className='guide-name-line';a.textContent=parts;b.textContent='두더지';label.append(a,b);}else{const words=sample.label.trim().split(/\s+/);const a=document.createElement('span'),b=document.createElement('span');a.className=b.className='guide-name-line';a.textContent=words.slice(0,-1).join(' ');b.textContent=words[words.length-1];label.append(a,b);}figure.appendChild(label);row.appendChild(figure);samples.push(Object.assign({},sample,{slot}));});
   if(section.sideText){const p=document.createElement('p');p.className='mole-guide-golden-copy';section.sideText.split('\n').forEach(text=>{const line=document.createElement('span');line.className='mole-guide-copy-line';line.textContent=text;p.appendChild(line);});row.appendChild(p);}gallery.appendChild(group);
  });
  const status=document.createElement('p');status.className='mole-guide-status';status.setAttribute('role','status');status.textContent=t('두더지 동작 준비 중…','Preparing mole animations…');details.appendChild(status);
  if(options.progress){const p=document.createElement('p');p.className='mole-guide-progress';p.textContent=options.progress;details.appendChild(p);}
  if(options.weaponNote){
   const box=document.createElement('p');box.className='mole-guide-weapon';
   const label=document.createElement('strong');label.textContent=t(...options.weaponNote.name)+' :';
   box.append(label,document.createTextNode(' '+t(...options.weaponNote.body)));details.appendChild(box);
  }
  if(options.notes){const notes=document.createElement('ul');notes.className='mole-guide-notes';options.notes.forEach(text=>{const li=document.createElement('li');li.textContent=text;notes.appendChild(li);});details.appendChild(notes);}
  let checkbox;if(!options.mission&&!options.noSkip){const row=document.createElement('label');row.className='mole-guide-skip';checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.checked=!shouldShow(options.skipKey);row.append(checkbox,document.createTextNode(t('다시 보지 않기','Do not show again')));card.appendChild(row);}
  const button=document.createElement('button');button.type='button';button.className='mole-guide-confirm ws-action-frame';button.textContent=options.mission?t('시작','Start'):t('이해했어요','Got it');button.disabled=samples.length>0;card.appendChild(button);overlay.appendChild(card);document.body.appendChild(overlay);
  function fit(){if(root.getComputedStyle)card.querySelectorAll('h2,h3,.mole-guide-copy-line').forEach(heading=>{heading.style.fontSize='';if(heading.clientWidth&&heading.scrollWidth>heading.clientWidth){const size=parseFloat(root.getComputedStyle(heading).fontSize);heading.style.fontSize=(Math.floor(size*heading.clientWidth/heading.scrollWidth*10)/10)+'px';}});}
  fit();const observer=root.ResizeObserver?new root.ResizeObserver(fit):null;if(observer)observer.observe(card);if(root.addEventListener)root.addEventListener('resize',fit);if(root.visualViewport)root.visualViewport.addEventListener('resize',fit);
  let dispose=null,timer=0,closed=false;const entry={close(confirmed){if(closed)return;closed=true;clearTimeout(timer);if(observer)observer.disconnect();if(root.removeEventListener)root.removeEventListener('resize',fit);if(root.visualViewport)root.visualViewport.removeEventListener('resize',fit);if(dispose)dispose();overlay.remove();if(current===entry)current=null;if(previous&&previous.isConnected)previous.focus({preventScroll:true});if(confirmed){if(checkbox)try{localStorage.setItem(options.skipKey||KEY,checkbox.checked?'1':'0');}catch(e){}if(options.onDone)options.onDone();}}};current=entry;
  button.addEventListener('click',()=>entry.close(true));overlay.addEventListener('keydown',e=>{if(e.key==='Escape'&&!options.required){e.preventDefault();entry.close(false);}if(e.key==='Tab'){const list=[...card.querySelectorAll('button:not(:disabled),input')];if(!list.length){e.preventDefault();return;}const a=list[0],b=list[list.length-1];if(e.shiftKey&&(document.activeElement===a||document.activeElement===overlay)){e.preventDefault();b.focus();}else if(!e.shiftKey&&document.activeElement===b){e.preventDefault();a.focus();}}});
  async function animate(){try{const stop=await MG.GuideActors.mount(gallery,samples);if(closed){stop();return;}dispose=stop;status.textContent='';button.disabled=false;fit();button.focus({preventScroll:true});if(options.mission)timer=setTimeout(()=>entry.close(true),5000);}
   catch(e){if(closed)return;status.textContent=t('동작을 불러오지 못했습니다. 다시 시도해 주세요.','Could not load animations. Please retry.');const retry=document.createElement('button');retry.type='button';retry.className='mole-guide-confirm';retry.textContent=t('다시 시도','Retry');retry.onclick=()=>{retry.remove();animate();};card.appendChild(retry);if(!options.required){button.disabled=false;button.textContent=t('닫기','Close');}console.warn('Mole guide unavailable',e);}}
  overlay.focus({preventScroll:true});
  if(samples.length)animate();
  else{gallery.remove();status.remove();fit();button.focus({preventScroll:true});}
  return entry;
 }
 /* 사용자(V2236 C): 설정 > 게임설명서의 '코스튬 효과'·'무기 효과' 창 — 그림 + 게임별 효과(값은 강화 반영 현재값). 보스·리듬팡엔 무기 효과 없음 */
 const pct=v=>Math.round(v*100)+'%',sec=v=>'+'+(Math.round(v*100)/100)+t('초','s');
 const GAME_NAME={mole:['두더지팡','Mole Pang'],boss:['보스','Boss'],rhythm:['리듬팡','Rhythm Pang'],cannon:['팡팡캐논','Pang Cannon'],snake:['네온 스네이크','Neon Snake']};
 const COSTUME_TEXT={
  HOLD_TIME:v=>({mole:t('두더지 체류 시간 '+sec(v),'Moles stay '+sec(v)+' longer'),boss:t('제한시간 +'+pct(v),'Time limit +'+pct(v)),rhythm:t('판정 범위 +'+Math.round(v*100)+'ms','PERFECT/GREAT window +'+Math.round(v*100)+'ms'),cannon:t('적 투사체 속도 -'+pct(v),'Enemy weapons '+pct(v)+' slower'),snake:t('게임 속도 -'+pct(v),'Game '+pct(v)+' slower')}),
  SAFE_CHANCE:v=>({mole:t('폭탄 피격 시 하트 보호 '+pct(v),'Bomb hit: '+pct(v)+' chance to keep hearts'),boss:t('실수 무효 '+pct(v),'Mistakes forgiven '+pct(v)),rhythm:t('MISS 시 콤보 보호 '+pct(v),'MISS keeps combo '+pct(v)),cannon:t('피격 시 하트 보호 '+pct(v),'Hit: '+pct(v)+' chance to keep hearts'),snake:t('충돌 시 꼬리 보호 '+pct(v),'Wall/fireball: '+pct(v)+' chance to keep tail')}),
  DOUBLE_HIT:v=>({mole:t('더블 타격 '+pct(v),pct(v)+' chance to hit twice'),boss:t('정답 점수 2배 '+pct(v),'Clue score x2 at '+pct(v)),rhythm:t('노트 점수 2배 '+pct(v),'Note score x2 at '+pct(v)),cannon:t('막은 점수 2배 '+pct(v),'Block score x2 at '+pct(v)),snake:t('별사탕 점수 2배 '+pct(v),'Candy score x2 at '+pct(v))})
 };
 function weaponBonus(id){return MG.Workshop&&MG.Workshop.weaponChanceBonus?MG.Workshop.weaponChanceBonus(id)||0:0;}
 const WEAPONS=[
  {id:'hammer',name:['뿅망치','Mallet'],lines:()=>[[null,t('기본 무기 · 특수 효과 없음','Basic weapon with no special effect.')]]},
  {id:'cannon',name:['팡팡 캐논','Pang Pang Cannon'],lines:()=>[['mole',t('연사 발동 '+pct(.10+weaponBonus('cannon')),'Multi-hit mole: '+pct(.10+weaponBonus('cannon'))+' auto-burst')],['cannon',t('명중 시 추가 타격 '+pct(.10+weaponBonus('cannon')),'Boat hit: '+pct(.10+weaponBonus('cannon'))+' extra strike')]]},
  {id:'goldhammer',name:['골드 묠니르','Gold Mjolnir'],lines:()=>[['mole',t('지진 발동(범위 타격) '+pct(.15+weaponBonus('goldhammer')),pct(.15+weaponBonus('goldhammer'))+' chance to quake nearby moles')]]},
  {id:'alipunch',name:['돌주먹','Stone Fist'],lines:()=>[['mole',t('처치 시 무적 5초 '+pct(.2+weaponBonus('alipunch')),'Defeat: '+pct(.2+weaponBonus('alipunch'))+' chance of 5s invincibility')],['snake',t('장애물 파괴 · 무적 10초 '+pct(.2+weaponBonus('alipunch')),'Smash rocks/fireballs, '+pct(.2+weaponBonus('alipunch'))+' chance of 10s invincibility')]]}
 ];
 /* V2249 C 사용자: 보관함 설명 창에도 리듬팡·팡팡캐논·네온 스네이크 적용 내용 — 스킬 게임별 효과(각 게임 코드 값 기준, 네온 스네이크는 돌주먹만 스킬 칸 있음) */
 const SKILL_TEXT={
  shield:{mole:['폭탄 오타격 페널티 1회 방어','Blocks one bomb-hit penalty'],rhythm:['MISS 1회 콤보 유지','Keeps combo on one MISS'],cannon:['첫 피격 방어 + 1초 보호막','Blocks the first hit + 1s bubble'],snake:['공격 1회 방어 (돌주먹 장착 시)','Blocks one hit (Stone Fist only)']},
  targeting:{mole:['타격 대상 1회 자동 타격','Auto-hits one target'],rhythm:['가장 가까운 노트 1개 PERFECT','Nearest note hit as PERFECT'],cannon:['즉시 집중 사격','Instant focused burst'],snake:['돌주먹 1회 발사 (돌주먹 장착 시)','Launches one Stone Fist (Stone Fist only)']},
  ai:{mole:['10초 자동 타격','10s auto-hit'],rhythm:['10초 자동 연주','10s auto-play'],cannon:['10초 자동 사격','10s auto-fire'],snake:['20초 자동 조작 · 실패 확률 약 10% (돌주먹 장착 시)','20s auto-play, about 10% fail chance (Stone Fist only)']}
 };
 function gameLines(kind,id){
  if(kind==='skill'){const s=SKILL_TEXT[id]||{};return Object.keys(GAME_NAME).filter(g=>s[g]).map(g=>[t(...GAME_NAME[g]),t(...s[g])]);}
  if(kind==='costume'){const info=MG.CostumeTeams.effectInfo(id);if(!info)return[];const txt=COSTUME_TEXT[info.type](info.value);return Object.keys(GAME_NAME).map(g=>[t(...GAME_NAME[g]),txt[g]]);}
  const w=WEAPONS.find(x=>x.id===id);return w?w.lines().filter(([g])=>GAME_NAME[g]).map(([g,x])=>[t(...GAME_NAME[g]),x]):[];
 }
 function showEffects(kind){
  const CT=MG.CostumeTeams,items=[];
  if(kind==='costume'){const on=CT.equippedId();CT.teams().forEach(team=>{const info=CT.effectInfo(team.id),txt=COSTUME_TEXT[info.type](info.value);const up=info.step?[['up',t('단계당 '+(info.unit==='seconds'?sec(info.step):'+'+pct(info.step))+' · 현재 '+info.level+'/'+CT.MAX_UPGRADE_LEVEL+'단계','Per level '+(info.unit==='seconds'?sec(info.step):'+'+pct(info.step))+' · Lv '+info.level+'/'+CT.MAX_UPGRADE_LEVEL)]]:[['up',t('강화 보너스 없음','No enhancement bonus')]];items.push({name:t(team.nameKo,team.nameEn),outfit:team.preview,on:team.id===on,lines:Object.keys(GAME_NAME).map(g=>[g,txt[g]]).concat(up)});});}
  else{const on=MG.ItemInventory&&MG.ItemInventory.equippedWeapon?MG.ItemInventory.equippedWeapon():'hammer';WEAPONS.forEach(w=>{const lv=MG.Workshop&&MG.Workshop.weaponLevel&&w.id!=='hammer'?MG.Workshop.weaponLevel(w.id):0;/* 강화(제작소) = 단계당 발동 확률 +1%, 최대 5단계(V2249 C 사용자: 점수 +1% 없앰). 뿅망치는 강화 없음 */items.push({name:t(...w.name),weapon:w.id,on:w.id===on,lines:w.lines().concat(w.id==='hammer'?[['up',t('강화 불가','Cannot be enhanced')]]:[['up',t('단계당 확률 +1% · 현재 '+lv+'/5단계','Per level chance +1% · Lv '+lv+'/5')]])});});}
  const overlay=document.createElement('div');overlay.className='mole-guide-overlay mole-effect-overlay';overlay.setAttribute('role','dialog');overlay.tabIndex=-1;
  const card=document.createElement('div');card.className='mole-guide-card mole-effect-card';const h=document.createElement('h2');h.textContent=kind==='costume'?t('코스튬 효과','Costume effects'):t('무기 효과','Weapon effects');card.appendChild(h);
  const list=document.createElement('ul');list.className='mole-effect-list';
  items.forEach(r=>{const li=document.createElement('li');if(r.on)li.className='is-on';const img=document.createElement('span');img.className='mole-effect-img';if(r.outfit)img.dataset.invOutfit=r.outfit;li.appendChild(img);const body=document.createElement('div');body.className='mole-effect-body';const b=document.createElement('strong');b.textContent=r.name;body.appendChild(b);if(r.on){const tag=document.createElement('em');tag.textContent=t('장착 중','Equipped');body.appendChild(tag);}
   const ul=document.createElement('ul');ul.className='mole-effect-games';r.lines.forEach(([g,text])=>{const row=document.createElement('li');if(!g)row.className='is-all';if(g==='up'||g==='up2')row.className='is-up'+(g==='up'?' is-up-first':'');if(g){const s=document.createElement('span');s.textContent=g==='up'?t('강화','Enhance'):g==='up2'?'':t(...GAME_NAME[g]);row.appendChild(s);}const v=document.createElement('b');v.textContent=text;row.appendChild(v);ul.appendChild(row);});li.appendChild(body);li.appendChild(ul);list.appendChild(li);});
  card.appendChild(list);
  const note=document.createElement('p');note.className='mole-effect-note';note.textContent=kind==='costume'?t('아이템 보관함에서 장착한 코스튬 1벌의 효과만 적용돼요. 강화하면 수치가 올라가요.','Only the equipped costume applies. Enhancing raises the value.'):t('아이템 보관함에서 장착한 무기의 효과가 적용돼요.','The equipped weapon applies.');card.appendChild(note);
  const btn=document.createElement('button');btn.type='button';btn.className='mole-guide-confirm ws-action-frame';btn.textContent=t('닫기','Close');card.appendChild(btn);
  overlay.appendChild(card);document.body.appendChild(overlay);
  /* 사용자: 그림 = 상점·보관함과 같은 3D 모델 */
  if(kind==='costume'){if(MG.CostumeModels)MG.CostumeModels.attachOutfits(list);}else if(MG.WeaponModels)list.querySelectorAll('.mole-effect-img').forEach((host,i)=>MG.WeaponModels.create(host,items[i].weapon,{static:true,maxPixels:256,hiDpr:true}));
  const close=()=>overlay.remove();btn.addEventListener('click',close);overlay.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();close();}});btn.focus({preventScroll:true});
 }
 function showRules(options={}){
  const light=options.light||'easy',mode=light==='easy'?'prankster':options.mode||'prankster',difficulty=light==='easy'?t('아마추어','Amateur'):light==='legend'?t('프로','Pro'):t('노말','Normal');
  const notes=[t('두더지는 라운드마다 다른 모자를 쓰고 등장해요. 금색 테두리는 칠 두더지, 빨간 테두리는 치면 안 되는 두더지예요.','Moles wear a different hat each round. A gold outline means hit it; a red outline means leave it alone.')];
  const catchSamples=samplesFor(mode);
  if(mode!=='colored'&&light!=='easy'){
   catchSamples.push({kind:'mole',tint:0,label:t('연타 두더지','Multi-hit mole')});
   notes.unshift(t('2·3연타 두더지는 첫 타격 뒤 빨갛게 변해요. 내려가기 전에 같은 칸을 한두 번 더 쳐서 잡으세요.','Two- and three-hit moles turn red after the first hit. Hit the same hole one or two more times before the mole retreats.'));
  }
  if(light!=='easy')notes.push(t('6라운드는 색깔 두더지만, 8라운드는 장난꾸러기와 색깔 두더지 모두 잡으세요.','Round 6: colored moles only. Round 8: both prankster and colored moles.'));
  if(light==='legend')notes.push(t('무적이 아닐 때 일반 두더지를 때리면 하트가 2개 줄어요.','Hitting a normal mole without invincibility costs 2 hearts.'));
  const weaponNote=Object.hasOwn(weaponNotes,options.weapon)?weaponNotes[options.weapon]:null;
  const avoidSamples=[{good:true,label:t('일반 두더지','Normal mole')},{bomb:true,label:t('폭탄 두더지','Bomb mole')}];
  if(light!=='easy'&&mode==='prankster')avoidSamples.push({kind:'animal',tint:3,label:t('색깔 두더지','Colored mole')});
  if(light!=='easy'&&mode==='colored')avoidSamples.push({kind:'mole',behavior:'thief',label:t('장난꾸러기 두더지','Prankster mole')});
  const percent = MG.Progress.CLEAR_PERCENT + '%';
  const clearCondition = t('60초 완주 + 타격 대상 ' + percent + ' 이상 잡기','Finish the 60-second round and catch at least ' + percent + ' of targets.');
  return panel({noSkip:options.noSkip,required:!!options.required,title:difficulty+t(' 게임 규칙',' game rules'),clearCondition,sections:[
   {tone:'catch',title:mode==='colored'?t('장난꾸러기 색깔 두더지를 잡으세요','Catch colored prankster moles'):t('장난꾸러기 두더지를 잡으세요','Catch prankster moles'),samples:catchSamples},
   {tone:'avoid',title:t('때리면 안 되는 두더지예요','Do not hit these moles'),samples:avoidSamples},
   {tone:'gold',title:t('황금두더지는 꼭 잡으세요','Be sure to catch golden moles'),samples:[{golden:true,label:t('황금 두더지','Golden mole')}],sideText:bonus()}
  ],notes,weaponNote,onDone:options.onDone});
 }
 function showMission(options){const ms=options.mission;return panel({mission:true,required:true,title:t('이번 라운드 추가 미션','Round bonus mission'),description:options.label,sections:[{title:t('미션 대상','Mission targets'),samples:samplesFor(options.mode||'prankster',ms.kind)}],progress:Math.min(ms.count,ms.n)+' / '+ms.n+'  ·  '+t('보상 ','Reward ')+options.reward+t(' 코인',' coins'),notes:[t('기본 규칙은 그대로! 다른 정답 두더지도 계속 잡으세요.','Keep following the rules and catch other valid targets too.'),t('미션을 달성하면 추가 보상을 받습니다.','Complete this goal for an extra reward.')],onDone:options.onDone});}
 /* V2162 C 사용자: 보스 스테이지(순서대로 잡아라) 설명 = 첫 게임 규칙 창과 같은 틀, 다시 보지 않기는 따로 저장 */
 const BOSS_KEY='mole.bossRules.skip.v1';
 function showBossRules({round,stage,required=false,noSkip=false,onDone}){
  const {roundSeconds,hearts,clues,missionGoal}=MG.OrderGame.CONFIG;
  return panel({required,noSkip,skipKey:BOSS_KEY,title:stage,sections:[],
   clearCondition:t(roundSeconds+'초 안에 미션 '+missionGoal[round]+'회 완료', 'Complete '+missionGoal[round]+' missions in '+roundSeconds+' seconds'),
   notes:[
    t('미션마다 화면 위 제시어 '+clues[round]+'개를 순서대로 맞히세요.','Match the '+clues[round]+' clues at the top in order to complete each mission.'),
    t('제시어에 맞지 않는 장난꾸러기 두더지를 때리면 현재 미션이 첫 제시어로 돌아갈 수 있어요.','A hit on a prankster that does not match the clue can reset the current mission to its first clue.'),
    t('일반 두더지를 때리면 하트가 1개 줄어요. 하트 '+hearts+'개를 모두 잃으면 실패예요.','A hit on a normal mole costs one heart. The stage ends if you lose all '+hearts+' hearts.')
   ],onDone});
 }
 /* V2208 C 사용자: 리듬팡(비치·네온)·네온 스네이크 첫 진입 설명 = 두더지팡 규칙 창과 같은 틀(다시 보지 않기는 게임마다 따로) */
 function showInfo({skipKey,title,clearCondition,notes,onDone}){return panel({skipKey,title,clearCondition,notes,sections:[],onDone});}
 /* V2304 C 사용자: 게임 시작 전에 뜨던 게임별 규칙 창 → 설정 > 게임설명서에서만 봄(글은 그대로 옮김) */
 function showGameRules(id){
  if(id==='boss')return showBossRules({round:1,stage:t('보스전 규칙','Boss stage rules'),noSkip:true});
  if(id==='snake'){
  const notes=[
    t('방향 버튼으로 선두 두더지의 방향을 바꿔요. 별사탕을 먹으면 점수가 오르고 꼬리 두더지가 늘어나요.','Turn the lead mole with the direction buttons. Star candies add points and tail moles.'),
    t('벽에 부딪히면 멈추고 꼬리 1마리를 잃어요. 방향을 바꾸면 다시 출발해요.','Hitting a wall stops you and costs one tail mole. Turn to move again.'),
    t('자기 몸에 부딪히면 게임이 끝나요. 벽·돌 앞에 막혀 10초 동안 못 움직여도 끝나요.','Running into your own body ends the game, as does being stuck for 10 seconds.'),
    t('앞이 내 몸·돌·불덩이이고 너머에 내려앉을 수 있으면 JUMP 버튼이 켜져요. 눌러서 한 칸 뛰어넘어요.','JUMP lights up when your body, a rock or a fireball is ahead and you can land beyond it.'),
    t('2라운드부터 바위와 굴러오는 불덩이가 나와요. 불덩이에 선두가 맞으면 끝, 뒤 두더지가 맞으면 그 두더지만 사라져요.','From round 2, rocks and rolling fireballs appear. A fireball on the leader ends the game; on a tail mole, that mole is lost.'),
    t('돌주먹을 착용하면 PUNCH로 바위·불덩이를 부숴 점수를 얻고, 별을 먹을 때 확률로 10초 무적이 돼요.','With Stone Fist equipped, PUNCH breaks rocks and fireballs for points, and candies can grant 10s of invincibility.'),
    t('스킬: 실드(공격 1번 막기) · 타겟팅(로켓 펀치) · AI(자동 조종).','Skills: Shield (blocks one hit) · Targeting (rocket punch) · AI (autopilot).'),
    t('AI 스킬은 실패할 확률이 약 10% 있어요. 몸에 갇힌 뒤에 켜면 실패가 약 50%로 늘어요. 갇히기 전에 쓰세요!','The AI skill fails about 10% of the time, and about 50% if you are already trapped. Use it early!'),
    t('목표를 채우면 바로 보스가 나타나요. 보스를 이겨야 다음 라운드로 갈 수 있어요.','Clear the goal and the boss appears right away. Beat the boss to move on to the next round.')];
   return panel({noSkip:true,title:t('네온 스네이크 게임 규칙','Neon Snake rules'),clearCondition:t('목표 개수만큼 별사탕을 먹으면 라운드 클리어','Eat the goal number of star candies to clear the round'),notes,sections:[]});
  }
  if(id==='cannon')return panel({noSkip:true,title:t('팡팡캐논 게임 규칙','Pang Pang Cannon rules'),clearCondition:t('적 배를 모두 막아 내면 다음 라운드로 가요','Sink the enemy fleet to reach the next round'),sections:[],notes:[
   t('왼쪽 조이스틱으로 대포를 움직이고, 오른쪽 조이스틱으로 조준해요.','Move the cannon with the left stick and aim with the right stick.'),
   t('조준점이 적에 닿으면 대포가 저절로 발사돼요.','The cannon fires by itself when the sight is on an enemy.'),
   t('날아오는 무기를 쏘아 막으세요. 맞으면 하트가 줄어요.','Shoot down incoming weapons. A hit costs a heart.'),
   ...['shield','targeting','ai'].map(k=>t({shield:'실드',targeting:'타겟팅',ai:'AI'}[k],{shield:'Shield',targeting:'Targeting',ai:'AI'}[k])+' : '+t(...SKILL_TEXT[k].cannon))]});
  const neon=id==='neon';
  const common=[t('판정 점수: PERFECT 300 · GREAT 200 · GOOD 100. 놓치면 MISS가 되고 콤보가 끊겨요.','Scores: PERFECT 300 · GREAT 200 · GOOD 100. A MISS breaks your combo.'),
        t('콤보가 쌓일수록 점수가 올라가요(100콤보에서 최대 +50%).','Your score rises with your combo (up to +50% at 100 combo).'),
        t('100콤보부터 점수 배율! 쉬움 1.5배 · 노말 2배 · 어려움 3배. 콤보가 끊기면 원래대로 돌아가요.','From 100 combo: Easy ×1.5 · Normal ×2 · Hard ×3. The bonus ends when your combo breaks.')];
      const notes=neon?[t('노트 테두리가 버튼 빛에 닿는 순간 그 칸을 눌러요. 긴 노트는 끝날 때까지 누르고 있어요.','Tap a lane as its note ring reaches the glowing button. Hold long notes until they end.')].concat(common,[
        t('네온 판정 배율: 평소 PERFECT 2배 · GREAT·GOOD 1배 / 피버 중 PERFECT 4배 · GREAT·GOOD 2배.','Neon judgement bonus: normally PERFECT ×2 · GREAT/GOOD ×1; during Fever PERFECT ×4 · GREAT/GOOD ×2.'),
        t('9칸을 모두 PERFECT로 불 켜면 8초 피버타임! MISS가 나면 켜진 칸 하나가 꺼져요.','Light all 9 lanes with PERFECT for an 8-second Fever. A MISS turns off one lit lane.'),
        t('피버타임(9칸 퍼펙트)은 100콤보 배율과 다른 규칙이라 둘 다 겹쳐 적용돼요. 예) 어려움 100콤보 + 피버: PERFECT = 3배 × 4배, GREAT·GOOD = 3배 × 2배.','Fever (all 9 lanes) is separate from the 100-combo bonus, so both stack. e.g. Hard 100 combo + Fever: PERFECT ×3 × ×4, GREAT/GOOD ×3 × ×2.')])
       :[t('무기가 타겟창에 들어오는 순간 그 칸 버튼을 눌러 두더지를 점프시켜 맞혀요.','Tap a lane as its weapon enters the target ring to make the mole jump and hit it.')].concat(common,[
        t('비치볼을 맞히면 점수 2배예요.','Hitting a beach ball scores double.'),
        t('스킬: 실드는 MISS 1번에도 콤보를 지켜 줘요. 타겟팅·AI도 아래 버튼으로 쓸 수 있어요.','Skills: Shield keeps your combo through one MISS. Targeting and AI are on the buttons below.')]);
      notes.push(t('정확도에 따라 SSS~F 등급을 받아요.','You get a rank from SSS to F based on accuracy.'));
  return panel({noSkip:true,title:neon?t('리듬팡 네온 게임 규칙','Rhythm Pang Neon rules'):t('리듬팡 비치 게임 규칙','Rhythm Pang Beach rules'),clearCondition:t('곡을 끝까지 연주 · A 등급 이상이면 다음 곡이 열려요','Play to the end · Rank A or higher unlocks the next song'),notes,sections:[]});
 }
 MG.GameGuide={showGameRules,modeFor,shouldShow,showRules,showMission,close,samplesFor,showBossRules,BOSS_KEY,showInfo,showEffects,gameLines};
})(window);
