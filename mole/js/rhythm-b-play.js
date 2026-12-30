// V 1043 G: B test chart. Shared A song/rules; border reaches the native glow at targetTime.
(function (root) {
 'use strict';
 const MG=root.MoleGame;
 function create(opts) {
  const board=opts.board, hud=opts.root;
  // V1166: B-only 10% wider GREAT/GOOD windows; PERFECT and shared A rules stay intact.
  // V1835 C 사용자: 새 방식(춤 두더지)이 너무 어려움 → GREAT·GOOD 판정 범위를 1.25배 더 넓힘(PERFECT 는 그대로)
  const WIDE=/[?&]neon2=0\b/.test(root.location.search)?1:1.25;
  // V2068 C 사용자: 늦게 눌러도 인정 — 박자 뒤(늦게 누름) GOOD 범위만 1.5배(PERFECT·GREAT·일찍 누름은 그대로). 두더지도 그만큼 늦게 사라짐(MISS 처리 시점 = lateMs)
  const LATE=1.5, EARLY_MS=600 /* = rhythm-b-dancers.js LEAD(두더지 나타나는 시점) — 같이 바꿀 것 */;
  const diffs=Object.fromEntries(Object.entries(opts.rules.diffs).map(([key,value])=>[key,{...value,judge:{...value.judge,greatMs:value.judge.greatMs*121/100*WIDE,goodMs:value.judge.goodMs*121/100*WIDE,lateMs:value.judge.goodMs*121/100*WIDE*LATE}}]));
  const rules={...opts.rules,diffs,grade(ms,difficulty,late){const J=diffs[difficulty].judge,b=state&&state.cos?(state.cos.holdTime||0)*100:0;/* 사용자: 타임 키퍼 코스튬 = PERFECT·GREAT 범위 +(초×100)ms */return ms<=Math.min(J.greatMs,J.perfectMs+b)?'PERFECT':ms<=Math.min(J.goodMs,J.greatMs+b)?'GREAT':ms<=(late?J.lateMs:Math.max(J.lateMs,EARLY_MS))?'GOOD':null;}}; /* V2069 C 사용자: 일찍 누르면 안 먹힘 → 두더지가 보이는 동안(박자 0.6초 전부터) 언제 눌러도 GOOD 이상 */
  const reducedMotion=root.matchMedia('(prefers-reduced-motion: reduce)'),shadeSteps=[.9,.58,0];
  let boardWidth=board.clientWidth;new ResizeObserver(()=>{boardWidth=board.clientWidth;}).observe(board);
  let state=null, context=null, sources=[], melodyGain=null, frame=0, generation=0;
  const progress=document.createElement('div');progress.className='rb-song-progress';progress.setAttribute('role','progressbar');progress.setAttribute('aria-label',root.FGH.I18N.t('mole.rp.progress'));progress.setAttribute('aria-valuemin','0');progress.setAttribute('aria-valuemax','100');progress.setAttribute('aria-valuenow','0');
  const perimeter=document.createElementNS('http://www.w3.org/2000/svg','svg');perimeter.setAttribute('viewBox','0 0 952 2078');perimeter.setAttribute('preserveAspectRatio','none');perimeter.setAttribute('aria-hidden','true');
  const perimeterRoutes=[12,24].map((inset,index)=>{const left=inset,right=952-inset,top=inset,bottom=2078-inset,r=68-inset;if(index===1)return 'M476 '+top+' H'+(left+r)+' Q'+left+' '+top+' '+left+' '+(top+r)+' V'+(bottom-r)+' Q'+left+' '+bottom+' '+(left+r)+' '+bottom+' H'+(right-r)+' Q'+right+' '+bottom+' '+right+' '+(bottom-r)+' V'+(top+r)+' Q'+right+' '+top+' '+(right-r)+' '+top+' H476';return 'M476 '+top+' H'+(right-r)+' Q'+right+' '+top+' '+right+' '+(top+r)+' V'+(bottom-r)+' Q'+right+' '+bottom+' '+(right-r)+' '+bottom+' H'+(left+r)+' Q'+left+' '+bottom+' '+left+' '+(bottom-r)+' V'+(top+r)+' Q'+left+' '+top+' '+(left+r)+' '+top+' H476';});
  perimeter.innerHTML=perimeterRoutes.map(d=>'<path class="rb-perimeter-track" d="'+d+'"/><path class="rb-perimeter-fill" pathLength="100" d="'+d+'"/>').join('');progress.appendChild(perimeter);hud.appendChild(progress);
  const progressLines=Array.from(perimeter.querySelectorAll('.rb-perimeter-fill'));let lastProgress=-1,lastPercent=-1;const progressOffsets=[NaN,NaN];
  // V 1146 G: dash calibration must use the same coordinates as non-scaling strokes.
  let perimeterWidth=0,perimeterHeight=0;
  function fitPerimeter(){const b=perimeter.getBoundingClientRect(),w=b.width,h=b.height;if(!w||!h||(w===perimeterWidth&&h===perimeterHeight))return;perimeterWidth=w;perimeterHeight=h;const sx=w/952,sy=h/2078;perimeter.setAttribute('viewBox','0 0 '+w+' '+h);perimeter.querySelectorAll('path').forEach((el,i)=>{const d=perimeterRoutes[Math.floor(i/2)].replace(/([MHVQ])([^MHVQ]*)/g,(_,cmd,coords)=>cmd+coords.trim().split(/[ ,]+/).map((v,k)=>Number(v)*(cmd==='H'?sx:cmd==='V'?sy:k%2?sy:sx)).join(' '));el.setAttribute('d',d);});}
  new ResizeObserver(fitPerimeter).observe(progress);fitPerimeter();

  function updateProgress(value){
   const ratio=Math.max(0,Math.min(1,value));
   // V 1131 G: traverse the two outlines consecutively across the whole song.
   // Opposing half-filled outlines must not look like a completed frame midway.
   if(ratio!==lastProgress){for(let i=0;i<progressLines.length;i++){const lineRatio=Math.max(0,Math.min(1,ratio*2-i));const step=perimeterWidth+perimeterHeight>0?200/(perimeterWidth+perimeterHeight):0;let offset=100-lineRatio*100;if(step&&lineRatio>0&&lineRatio<1)offset=Math.round(offset/step)*step;/* V2254 C 사용자: fps — 선이 움직일 때만 새로 그림(매 프레임 큰 판 다시 그리기 없앰), V2255 C 약 4px 간격 */if(progressOffsets[i]!==offset){progressLines[i].style.strokeDashoffset=String(offset);progressOffsets[i]=offset;}}lastProgress=ratio;}
   const pct=Math.floor(ratio*100);if(pct!==lastPercent){progress.setAttribute('aria-valuenow',String(pct));lastPercent=pct;}
  }

  updateProgress(0);
  const comboPalette=['#00ffff','#0066ff','#8000ff','#ff00aa','#ffcc00'];
  const comboScreenBackground=document.createElement('div');comboScreenBackground.className='rb-combo-screen-background';hud.appendChild(comboScreenBackground);
  const comboScreenTones=comboPalette.map(color=>{const tone=document.createElement('div');tone.className='rb-combo-screen-tone';tone.style.backgroundColor=color;comboScreenBackground.appendChild(tone);return tone;});
  const comboBackground=document.createElement('div');comboBackground.className='rb-combo-background';board.appendChild(comboBackground);
  const comboLayers=comboPalette.map((color,stage)=>{const group=document.createElement('div');group.className='rb-combo-atmosphere';group.style.setProperty('--combo-color',color);group.dataset.theme=stage;group.innerHTML='<span class="rb-combo-region rb-combo-region--upper"></span><span class="rb-combo-region rb-combo-region--lower"></span>';comboBackground.appendChild(group);return group;});
  const comboBright=document.createElement('div');comboBright.className='rb-combo-bright';comboBright.style.cssText='position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity 900ms ease;background:radial-gradient(ellipse at 50% 38%,rgba(185,205,255,.95),rgba(130,155,255,.55) 55%,rgba(95,115,230,.25));';comboBackground.appendChild(comboBright); /* V1886 C 사용자: 콤보 쌓일수록 화면(배경)이 조금씩 밝아짐 — 층 하나 투명도만 바꿈(가벼움) */
  /* V1892 C 사용자: 큰 테두리 효과 — ① 콤보 단계마다 테두리 빛 진해짐 ② 박자마다 테두리 빛 번쩍(둘 다 투명도만 바꿈 → 버벅임 없음) */
  /* V1893 C 사용자: 빛 자리 = 큰 테두리 선과 똑같이(곡 진행 테두리 안 12/952·12/2078, 모서리 56) — 게임판에 붙였더니 위아래가 안쪽으로 들어가 있었음. 바깥으로만 퍼짐 */
  if(getComputedStyle(progress).position==='static')progress.style.position='relative';
  const frameCss='position:absolute;left:1.2605%;right:1.2605%;top:.5775%;bottom:.5775%;pointer-events:none;border-radius:6.03% / 2.73%;opacity:0;';
  const frameGlow=document.createElement('div');frameGlow.className='rb-frame-glow';frameGlow.style.cssText=frameCss+'transition:opacity 900ms ease,box-shadow 900ms ease;box-shadow:0 0 10px 1px var(--combo-accent,#00cfff);';progress.appendChild(frameGlow);
  const framePulse=document.createElement('div');framePulse.className='rb-frame-pulse';framePulse.style.cssText=frameCss+'box-shadow:0 0 14px 3px var(--combo-accent,#00cfff);';progress.appendChild(framePulse);let pulseBeat=-1;
  const comboSweeps=['upper','lower'].map(side=>{const el=document.createElement('div');el.className='rb-combo-sweep rb-combo-sweep--'+side;el.innerHTML='<span></span>';comboBackground.appendChild(el);return el;});
  let comboStage=0,comboSweepAnimations=[],comboPulse=null;
  let comboLift=-1;
  function updateCombo(combo,immediate=false){{const lv=Math.min(1,Math.floor(combo/10)*.05);if(lv!==comboLift){comboLift=lv;board.style.setProperty('--combo-lift',lv.toFixed(3));}} /* V1892 C 사용자: 아래 버튼·위 발판 밝기 = 10콤보마다 5%씩(100콤보 50%, 200콤보 100%), 콤보 끊기면 0 */const stage=Math.floor(combo/10);if(stage===comboStage&&!immediate)return;comboStage=stage;if(comboPulse){comboPulse.cancel();comboPulse=null;}if(stage&&!immediate&&combo%10===0)showPowerWord('combo',String(combo),comboPalette[(stage-1)%5]);board.dataset.comboStage=String(stage);const color=stage?comboPalette[(stage-1)%5]:'#00cfff';if(opts.onComboColor)opts.onComboColor(color);board.style.setProperty('--combo-accent',color);hud.style.setProperty('--combo-accent',color);hud.classList.toggle('rb-combo-energized',stage>=5);
   comboLayers.forEach((el,i)=>{el.style.transitionDuration=immediate?'0ms':'500ms';el.style.opacity='0';comboScreenTones[i].style.transitionDuration=immediate?'0ms':'500ms';comboScreenTones[i].style.opacity='0';}); /* V1886 C 사용자: 구역별 색 나타나던 것 삭제 */
   comboBright.style.transitionDuration=immediate?'0ms':'900ms';comboBright.style.opacity='0'; /* V1892 C 사용자: 배경 밝아짐은 뿌옇게 보여 끔 */ { frameGlow.style.transitionDuration=immediate?'0ms':'900ms';frameGlow.style.opacity=String([0,.3,.45,.6,.75,.9][Math.min(5,stage)]);{const s=Math.min(5,stage);frameGlow.style.boxShadow='0 0 '+(10+s*8)+'px '+(1+s*2)+'px var(--combo-accent,#00cfff)';} /* 콤보 단계마다 빛이 테두리 밖으로 더 넓게 퍼짐 */ } /* V1892 C 사용자: 대신 아래 버튼·위 발판이 콤보 단계마다 밝아짐(단계 바뀔 때만 한 번) */
   comboSweepAnimations.forEach(a=>{effects.delete(a);a.cancel();});comboSweepAnimations=[];
   if(stage&&!immediate){const reduced=reducedMotion.matches;if(!reduced){board.querySelectorAll('.rb-zone-divider').forEach(el=>comboSweepAnimations.push(animateEffect(el,[{opacity:.6},{opacity:1,offset:.15},{opacity:.6}],500)));}if(!reduced)comboSweeps.forEach((el,i)=>{el.style.setProperty('--combo-color',color);comboSweepAnimations.push(animateEffect(el.firstElementChild,[{transform:'translateY('+(i?'-100%':'800%')+')',opacity:0,offset:0},{opacity:.65,offset:.12},{transform:'translateY('+(i?'800%':'-100%')+')',opacity:0,offset:1}],500));});}
  }
  let hitBuffers=null,hitBufferContext=null;const hitSources=new Set();
  const effects=new Set(),pangAnimations=Array(9).fill(null);
  let startAnimation=null;
  const READY_AUDIO_PATHS=['audio/ready-female-calm.mp3','audio/ready-male-emphasis.mp3'];
  let readyAudioContext=null,readyAudioBuffers=null;
  async function loadReadyAudio(ctx){
   if(readyAudioContext===ctx&&readyAudioBuffers)return readyAudioBuffers;
   const buffers=await Promise.all(READY_AUDIO_PATHS.map(async path=>{try{const response=await fetch(path);if(!response.ok)throw new Error('Ready audio unavailable: '+path);return await ctx.decodeAudioData(await response.arrayBuffer());}catch(e){return null;}}));
   readyAudioContext=ctx;readyAudioBuffers=buffers;return buffers;
  }
  function playReadyAudio(buffer,when){
   if(!buffer||!context)return;const source=context.createBufferSource(),gain=context.createGain(),tail=Math.min(.1,buffer.duration*.12);
   source.buffer=buffer;gain.gain.value=.72;gain.gain.setValueAtTime(.72,when+Math.max(0,buffer.duration-tail));gain.gain.linearRampToValueAtTime(0,when+buffer.duration);
   source.connect(gain);gain.connect(context.destination);source.start(when);source.stop(when+buffer.duration);sources.push(source);
  }
  const colors=['#086aff','#ff1529','#00ffc0','#05e52e','#a500ff','#ff0099','#eef3ff','#00cfff','#c3a8ff'];/* V1833 C */
  /* V2081 C 사용자: 발판 피버 — PERFECT = 그 칸 발판에서 칸 색 빛기둥이 솟고 발판에 노란 빛이 남음, MISS = 노란 발판 하나 꺼짐.
     9개 다 노랑 = FEVER 8초 점수 2배(노란 발판이 박자마다 밝아짐, 판정 글자 옆 ×2). 요소는 미리 만들고 투명도·크기만 바꿈(폰 깜빡임 원칙) */
  const FEVER_S=8,feverLit=new Uint8Array(9); /* V2091 C 사용자: 상황판(판정 글자 옆) ×2 표시 삭제 — 배수는 두더지 위에만 */
  const feverEls=Array.from({length:9},(_,lane)=>{const x=((26+(lane%3)*300+150)/952*100)+'%',y=((26+Math.floor(lane/3)*300+262)/2078*100)+'%';
   const pillar=document.createElement('i');pillar.className='rb-fever-pillar';pillar.setAttribute('aria-hidden','true');pillar.style.left=x;pillar.style.top=y;const hu=26+Math.floor(lane/3)*300+262+600;pillar.style.height=(hu/2078*100)+'%';pillar.style.setProperty('--hu',hu); /* 사용자: 아랫줄도 윗줄과 같은 자리에서 솟게 — 밑동·머리 크기는 --hu 로 길이와 무관하게 */ /* 사용자: 빛기둥은 화면 위 끝까지(칸 줄마다 길이 다름) */pillar.style.setProperty('--pillar-color',colors[lane]);pillar.innerHTML='<i class="rb-fever-shaft"><i class="rb-fever-laser"></i></i>';board.appendChild(pillar);
   const front=document.createElement('i');front.className='rb-fever-front';front.setAttribute('aria-hidden','true');front.style.left=x;front.style.top=y;front.style.backgroundImage='url("assets/rhythm-b/circuit-rim-'+lane+([2,6,8].includes(lane)?'-v1833':'')+'.svg")';board.appendChild(front); /* 사용자: 원 앞쪽 회로판은 그대로 — 레이저 위에 앞 절반을 다시 그려 빛이 원 구멍을 통과하는 느낌 */
   const sparks=document.createElement('i');sparks.className='rb-fever-sparks';sparks.setAttribute('aria-hidden','true');sparks.style.left=x;sparks.style.top=y;sparks.innerHTML='<img src="assets/fx-v1/lightning-arc.webp" alt="">'.repeat(4);board.appendChild(sparks); /* V2084 C 사용자: 원이 켜질 때 발판 가장자리 번개(네온 스네이크 AI 번개 그림, 하늘색 그대로) */
   const ring=document.createElement('i');ring.className='rb-fever-ring';ring.setAttribute('aria-hidden','true');ring.style.left=x;ring.style.top=y;ring.style.setProperty('--pillar-color',colors[lane]);board.appendChild(ring); /* 사용자: 빛기둥이 올라올 때 생기는 원은 있어야 함 */
   return {lit:false,pillar,ring,front,sparks,anim:null};}); /* V2087 C 사용자: 원 빛 삭제 — 켜짐 여부(lit)만 남겨 번개에 씀 */
  /* 번개 2개를 가장자리 무작위 자리에 0.18초 깜빡 — 미리 만든 그림 4장을 번갈아 자리·투명도만 바꿈
     V2084 C 사용자: 원이 켜져 있는 동안 0.12초마다 계속(feverTick) */
  let sparkNext=0;
  function feverSpark(e){const bolts=e.sparks.children;e.boltK=((e.boltK||0)+2)%4;for(let j=0;j<2;j++){const b=bolts[e.boltK+j],a=Math.random()*Math.PI*2;b.style.left=(50+44*Math.cos(a))+'%';b.style.top=(50+44*Math.sin(a))+'%';b.style.rotate=(a*180/Math.PI+90+(Math.random()-.5)*40)+'deg';animateEffect(b,[{opacity:1},{opacity:1,offset:.5},{opacity:.4,offset:.75},{opacity:0}],180);}}
  let feverUntil=0;
  /* V2085 C 사용자: 피버 남은 시간 막대(×2 옆, 8초 동안 줄어듦 — 게임 시계 따라 transform 만) */
  const feverBar=document.createElement('span');feverBar.className='rb-fever-bar';feverBar.hidden=true;feverBar.innerHTML='<i></i>';hud.querySelector('[data-rb-judge]').parentElement.appendChild(feverBar);
  /* V2088 C 사용자: 피버 남은 초를 게임판(위 무대 가운데)에 연하게 큰 숫자로 */
  const feverCount=document.createElement('b');feverCount.className='rb-fever-count';feverCount.setAttribute('aria-hidden','true');feverCount.hidden=true;feverCount.style.top=((26+450)/2078*100)+'%';board.appendChild(feverCount);
  function feverReset(){if(stageFloors)stageFloors.forEach(f=>f.classList.remove('rb-floor-split'));feverEls.forEach(e=>{e.floor=null;e.front.style.opacity='0';});feverUntil=0;feverLit.fill(0);board.classList.remove('rb-fever');feverBar.hidden=true;feverCount.hidden=true;feverEls.forEach(e=>{e.lit=false;});}
  function feverPerfect(lane,t){if(!DANCE_MODE)return;const e=feverEls[lane],fresh=!(t<feverUntil||feverLit[lane]);
   if(!reducedMotion.matches){clearTimeout(e.wait);e.wait=setTimeout(()=>{if(fresh&&feverLit[lane]&&!feverUntil){feverSpark(e);e.lit=true;} /* V2084 C: 원은 버튼 레이저가 닿을 때 켜짐 */feverShoot(e);},120);} /* V2083 C 사용자: 버튼에서 쏜 레이저(0.24초 중 머리 도착 0.12초)가 발판 원에 닿을 때 무대 레이저 발사 */
   if(t<feverUntil||feverLit[lane])return;feverLit[lane]=1;if(reducedMotion.matches)e.lit=true;
   if(feverLit.every(Boolean)){feverUntil=t+FEVER_S;board.classList.add('rb-fever');feverBar.hidden=false;feverEls.forEach(f=>{f.lit=false;});
    if(root.MoleGame&&root.MoleGame.HitFx&&root.MoleGame.HitFx.dopamineUpWord){const w=root.MoleGame.HitFx.dopamineUpWord(board);if(w){w.style.animationDuration='.55s';w.style.top=((26+450)/2078*100)+'%';w.style.color='#7dff3a';w.style.textShadow='0 0 6px rgba(125,255,58,.95), 0 0 15px rgba(60,255,90,.75)';}} /* V2090 C 사용자: 네온 글자 = 밝은 초록 야광색 */ /* V2090 C 사용자: 위 무대 위아래 가운데(남은 초 숫자와 같은 높이) */ /* V2089 C 사용자: 네온에서는 빠르게 나타났다 사라짐(1.1초 → 0.55초, 두더지 게임은 그대로) */ /* V2088 C 사용자: 피버 알림 = 두더지 게임 피버와 같은 "도파민 업!" 글자 */
    if(!reducedMotion.matches)setTimeout(()=>{if(!feverUntil)return;const dz=dancersOn();if(dz&&dz.zapAll)dz.zapAll(time());},120);}} /* V2085 C 사용자: 피버 시작 = 원 삭제(번개도 멈춤) + 두더지 전부 물듦 · V2088 C 9칸 빛기둥 한꺼번에는 삭제 */
  let stageFloors=null;
  /* V2094 C 사용자: 빛 올라오는 동안 앞 절반이 발판의 그림(칸 색↔금색)·밝기를 매 프레임 그대로 따라감 — 한 번 복사하면 그사이 발판이 바뀌어 색·밝기가 갈라졌음 */
  function frontSync(e){if(!e.floor)return;if(performance.now()<e.shotEnd){const bi=e.floor.style.backgroundImage;if(e.front.style.backgroundImage!==bi)e.front.style.backgroundImage=bi;e.front.style.opacity=getComputedStyle(e.floor).opacity;}else{e.front.style.opacity='0';e.floor.classList.remove('rb-floor-split');e.floor=null;}}
  function feverShoot(e){if(!stageFloors||!stageFloors.length)stageFloors=board.querySelectorAll('.rb-stage-floor');const fl=stageFloors[feverEls.indexOf(e)];if(fl){const bounce=[{scale:'1'},{scale:'.72',offset:.22},{scale:'1.16',offset:.5},{scale:'.94',offset:.75},{scale:'1'}];e.floor=fl;e.shotEnd=performance.now()+480;fl.classList.add('rb-floor-split');frontSync(e);animateEffect(fl,bounce,380);animateEffect(e.front,bounce,380);} /* V2093 C 사용자: 밝기 차이 = 앞 절반이 발판 위에 두 겹 → 쏘는 동안 원래 발판은 위 절반만(아래는 앞 절반이 대신) */ /* V2091 C 사용자: 빛 올라올 때 판 색 두 개 → 앞쪽 절반 = 지금 발판 그림(금색 포함) 그대로, 발판과 같이 튐 */ /* V2091 C 사용자: 튀는 게 안 느껴짐 → 더 깊게 눌렸다 크게 튕기고 한 번 더 출렁(0.38초) */ /* V2088 C 사용자: PERFECT = 위 발판 쿵 눌림(레이저 도착 때, scale 만 — 기존 translate·transform 안 건드림) */
   if(e.anim)e.anim.forEach(a=>a.cancel());e.anim=[animateEffect(e.pillar,[{opacity:.6},{opacity:.6,offset:.7},{opacity:0}],480) /* V2086 C 사용자: 레이저 투명도 40%(캐릭터 가림) */,animateEffect(e.ring,[{opacity:1},{opacity:1,offset:.7},{opacity:0}],480),animateEffect(e.pillar.firstChild.firstChild,[{transform:'scaleY(0)'},{transform:'scaleY(1)',offset:.175},{transform:'scaleY(1)'}],480)];} /* 사용자: 솟는 속도 2배(0.17초 → 0.08초) */ /* 사용자: 밑동은 원에 붙은 채 머리만 위로 쑥(꼬리가 떨어지면 칼로 자른 듯 보임) */ /* 사용자: 판 아래에서 위로 쑥 레이저 — 원 아래는 가려져 판 밑에서 올라오고, 원을 뚫고 위로 빠져나감 */
  function feverMiss(t){if(!DANCE_MODE||t<feverUntil)return;const on=[];feverLit.forEach((v,i)=>{if(v)on.push(i);});if(!on.length)return;const i=on[Math.floor(Math.random()*on.length)];feverLit[i]=0;feverEls[i].lit=false;}
  function feverTick(t){feverEls.forEach(frontSync);if(DANCE_MODE&&!reducedMotion.matches&&(t>=sparkNext||t<sparkNext-1)){sparkNext=t+.12;feverEls.forEach(e=>{if(e.lit)feverSpark(e);});}
   if(feverUntil&&t>=feverUntil)feverReset();else if(feverUntil){feverBar.firstChild.style.transform='scaleX('+Math.max(0,(feverUntil-t)/FEVER_S).toFixed(3)+')';const n=String(Math.max(1,Math.ceil(feverUntil-t)));if(feverCount.textContent!==n)feverCount.textContent=n;feverCount.hidden=false;}} /* V2085 C 사용자: 피버 박자 깜빡임 없앰, 남은 시간 막대 */
  /* V2091 C 사용자: 점수 배수 — PERFECT 평소 2배·피버 4배, GREAT·GOOD 평소 1배·피버 2배 */
  function scoreMul(grade,t){const p=grade==='PERFECT';return t<feverUntil?(p?4:2):(p?2:1);}
  /* PERFECT 때 두더지 머리 위에 ×2(피버 ×4) — 칸마다 미리 만든 글자, 투명도·위치만 움직임 */
  const multEls=colors.map((_,lane)=>{const el=document.createElement('b');el.className='rb-mult';el.setAttribute('aria-hidden','true');el.style.left=((26+(lane%3)*300+150)/952*100)+'%';el.style.top=((26+Math.floor(lane/3)*300+40)/2078*100)+'%';board.appendChild(el);return el;});
  function showMult(lane,m){const el=multEls[lane];el.textContent='×'+m;el.classList.toggle('is-x4',m===4);animateEffect(el,[{opacity:0,transform:'translate(-50%,-20%) scale(.6)'},{opacity:1,transform:'translate(-50%,-55%) scale(1.15)',offset:.25},{opacity:1,transform:'translate(-50%,-60%) scale(1)',offset:.7},{opacity:0,transform:'translate(-50%,-90%) scale(1)'}],600);}
  // V 1155 G: visual slots are reusable; chart notes and judgement remain independent.
  // V1824 C 네온 새 방식 시험판(?neon2=1): 위 판 3D 춤 두더지 + 앞 스포트. 판정·채보는 그대로
  /* V1825 C 사용자: 새 방식이 기본. 예전 방식으로 되돌리려면 DANCE_MODE 를 false 로(주소 ?neon2=0 이면 예전 방식) */
  const DANCE_MODE=!/[?&]neon2=0\b/.test(root.location.search);let dancers=null;if(DANCE_MODE)board.classList.add('rb-dance-mode');/* V1827 C 사용자: 게임 진입 때 예전 색 원·검은 원이 잠깐 보임 → 판이 만들어질 때부터 새 방식 표시 */
  // V1899 C 사용자: 노래마다 두더지 차림(outfit) — 차림마다 한 번만 만들고, 안 쓰는 차림의 화면 요소는 숨김
  const dancerSets={};let dancerOutfit='base';
  function dancersOn(outfit){if(!DANCE_MODE)return null;outfit=outfit||dancerOutfit;if(!MG.RhythmBDancers)return dancers;if(!dancerSets[outfit]){for(const k in dancerSets){const s=dancerSets[k];s.inst.clear();if(s.inst.dispose)s.inst.dispose();for(const n of s.nodes)n.remove();delete dancerSets[k];}if(dancers&&!Object.values(dancerSets).some(s=>s.inst===dancers))dancers=null;/* V1891 C 사용자: 네온 끝나고 다른 곡 누르면 먹통 — 새 세트(그림 수백 장)를 만들기 전에 앞 세트를 먼저 지움(잠깐이라도 두 벌이 겹치면 휴대폰 메모리 넘침) */const before=new Set(board.children);const inst=MG.RhythmBDancers.create(board,outfit);dancerSets[outfit]={inst,nodes:[...board.children].filter(n=>!before.has(n))};}if(outfit!==dancerOutfit||!dancers){for(const k in dancerSets){if(k===outfit){for(const n of dancerSets[k].nodes)n.style.display='';continue;}const s=dancerSets[k];s.inst.clear();if(s.inst.dispose)s.inst.dispose();for(const n of s.nodes)n.remove();delete dancerSets[k];}/* V1884 C 사용자: 앞 곡 두더지 세트는 지움(쌓이면 메모리 넘쳐 두더지 안 나옴·먹통) */}dancerOutfit=outfit;dancers=dancerSets[outfit].inst;board.classList.add('rb-dance-mode');return dancers;}
  const notePools=Array.from({length:9},()=>[]),visibleNotes=[];
  function createNoteVisual(lane){
   const el=document.createElement('div');el.className='rb-note';el.setAttribute('aria-hidden','true');el.hidden=true;
   const character=document.createElement('img');character.className='rb-character';character.alt='';character.draggable=false;
   character.src='assets/rhythm-b/character/hoverboard-v1336/frame-00-'+lane+'.png'; // V1336 C: 레인색 테두리를 그림에 구움(SVG 필터 제거)
   character.style.background='none';character.style.objectFit='fill';
   el.appendChild(character);
   const ring=document.createElement('img');ring.className='rb-note-ring';ring.alt='';ring.draggable=false;ring.src='assets/rhythm-b/note-inner-line-'+lane+'.png';el.appendChild(ring);
   el.style.left=((26+(lane%3)*300)/952*100)+'%';el.style.top=((26+Math.floor(lane/3)*300)/2078*100)+'%';el.style.setProperty('--note-color',colors[lane]);
   const slot={el,character,ring,owner:null,lane};notePools[lane].push(slot);return slot;
  }
  function ensureNoteVisual(n){
   if(n.visualSlot)return;
   const pool=notePools[n.lane];let slot=null;for(let i=0;i<pool.length;i++)if(!pool[i].owner){slot=pool[i];break;}
   if(!slot)slot=createNoteVisual(n.lane);
   slot.owner=n;n.visualSlot=slot;n.el=slot.el;n.el.dataset.noteId=String(n.id);n.character=slot.character;n.ring=slot.ring;
   n.el.hidden=true;n.el.classList.remove('is-hit-out');n.ring.hidden=false;n.character.style.transform='';n.character.style.opacity='';n.lastU=NaN;n.spriteFrame=-1;
  }
  function showNoteVisual(n){if(!n.visualActive){visibleNotes.push(n);if(state&&state.activeVisualsByLane)state.activeVisualsByLane[n.lane]++;}if(n.el.parentNode!==board){let next=null;for(const other of visibleNotes)if(other.visualActive&&other.id>n.id&&(!next||other.id<next.id))next=other;board.insertBefore(n.el,next?next.el:null);}n.visualActive=true;n.el.hidden=false;}
  function releaseNoteVisual(n){
   const slot=n.visualSlot;if(n.visualActive&&state&&state.activeVisualsByLane)state.activeVisualsByLane[n.lane]=Math.max(0,state.activeVisualsByLane[n.lane]-1);n.visualActive=false;if(!slot)return;
   if(slot.owner===n){slot.el.hidden=true;slot.el.remove();slot.owner=null;}n.visualSlot=null;
  }
  // V1336 C: 캐릭터 테두리 SVG 필터(feMorphology, 캐릭터마다 매 프레임 재계산) 제거 — assets/rhythm-b/character/hoverboard-v1336 에 구움
  function brighten(c,k){return '#'+[1,3,5].map(i=>Math.min(255,Math.round(parseInt(c.slice(i,i+2),16)*k)).toString(16).padStart(2,'0')).join('');}
  const holoLights=colors.map((color,lane)=>{const el=document.createElement('div');el.className='rb-holo-light';el.setAttribute('aria-hidden','true');el.style.cssText='left:'+((28+(lane%3)*300)/952*100)+'%;top:'+((28+Math.floor(lane/3)*300)/2078*100)+'%;width:'+(296/952*100)+'%;height:'+(296/2078*100)+'%;--holo-color:'+brighten(color,1.3225);board.appendChild(el);return el;}); // V1336 C: CSS brightness(1.3225) 를 색에 미리 반영
  function darkenLane(lane){holoLights[lane].style.opacity='0';}
  function clearLights(){holoLights.forEach((_,i)=>darkenLane(i));}
  const pangs=colors.map((_,lane)=>{const el=document.createElement('span');el.className='rb-pang';el.textContent='PANG!';el.hidden=true;el.setAttribute('aria-hidden','true');el.style.left=((176+(lane%3)*300)/952*100)+'%';el.style.top=((176+Math.floor(lane/3)*300)/2078*100)+'%';board.appendChild(el);return el;});
  const startCallout=document.createElement('div');startCallout.className='rb-start-callout';startCallout.hidden=true;startCallout.setAttribute('aria-hidden','true');hud.appendChild(startCallout);
  const startShade=document.createElement('div');startShade.className='rb-start-shade';startShade.hidden=true;startShade.setAttribute('aria-hidden','true');hud.appendChild(startShade);
  function animateEffect(el,keyframes,duration,done){const a=el.animate(keyframes,{duration,easing:'ease-out'});effects.add(a);a.onfinish=()=>{effects.delete(a);if(done)done();};a.oncancel=()=>effects.delete(a);return a;}
  const powerWords={};const powerAnimations={};
  for(const kind of ['combo',...Array.from({length:9},(_,i)=>'perfect-'+i)]){const word=document.createElement('span'),perfect=kind.startsWith('perfect-');word.className='rb-power-word rb-power-word--'+(perfect?'perfect':'combo');word.hidden=true;word.setAttribute('aria-hidden','true');if(perfect){const lane=Number(kind.slice(8));word.dataset.lane=lane;word.style.left=((176+(lane%3)*300)/952*100)+'%';word.style.top=((1228+Math.floor(lane/3)*300)/2078*100)+'%';}board.appendChild(word);powerWords[kind]=word;}
  function showPowerWord(kind,text,color){
   const word=powerWords[kind];if(powerAnimations[kind])powerAnimations[kind].cancel();
   word.textContent=text;word.style.color=color;word.hidden=false;
   word.style.fontSize=(kind==='combo'?boardWidth*.036:boardWidth*.045)+'px';
   const peak=kind==='combo'?Math.min(4.6,boardWidth*.19/Math.max(1,word.offsetWidth)):4.6;
   const position=kind==='combo'?['translate(-100%,-100%)','translate(-100%,calc(-100% - 42px))','translate(-100%,calc(-100% - 64px))']:['translate(-50%,-50%)','translate(-50%,-50%)','translate(-50%,-50%)'];
   const reduced=reducedMotion.matches;
   const frames=reduced?[{opacity:.7},{opacity:0}]:[{transform:position[0]+' scale(.05)',opacity:.7,offset:0},{transform:position[1]+' scale('+(peak*3.5/4.6)+')',opacity:.7,offset:.6},{transform:position[2]+' scale('+peak+')',opacity:0,offset:1}];
   const a=animateEffect(word,frames,1100,()=>{if(powerAnimations[kind]===a){word.hidden=true;powerAnimations[kind]=null;}});powerAnimations[kind]=a;
  }
  function clearEffects(){clearTiming();judgeEl.style.visibility='';Object.values(powerWords).forEach(e=>e.hidden=true);for(const kind of Object.keys(powerAnimations))powerAnimations[kind]=null;for(const a of effects)a.cancel();effects.clear();perfectArcAnimations.flat().forEach(a=>{a.cancel();a.currentTime=0;});pangs.forEach(el=>el.hidden=true);pangAnimations.fill(null);startAnimation=null;startCallout.hidden=true;startShade.hidden=true;startShade.style.opacity='0';comboPulse=null;}
  function showStart(stage,duration){
   if(state.startPhase===stage)return;state.startPhase=stage;
   if(startAnimation)startAnimation.cancel();
   const scale=[.78,.98,1.18][stage];
   startCallout.innerHTML=stage===2?'GO':'ARE YOU<br>READY!';startCallout.dataset.stage=String(stage);
   startCallout.style.color=['#43dcff','#ff5ba9','#56ff88'][stage];startCallout.hidden=false;
   const still=reducedMotion.matches;
   const a=animateEffect(startCallout,still?[{opacity:1},{opacity:1}]:[
    {transform:'translate(-50%,-50%) scale('+(scale*.82)+')',opacity:0,offset:0},
    {transform:'translate(-50%,-50%) scale('+scale+')',opacity:1,offset:.15},
    {transform:'translate(-50%,-50%) scale('+(scale*1.12)+')',opacity:.85,offset:.55},
    {transform:'translate(-50%,-50%) scale('+(scale*1.35)+')',opacity:0,offset:1}
   ],duration||([1500,980,460][stage]),()=>{if(startAnimation===a){startCallout.hidden=true;startAnimation=null;}});
   startAnimation=a;
  }
  const perfectArcs=Array.from({length:9},(_,lane)=>{const el=document.createElement('span');el.className='rb-perfect-arcs';el.setAttribute('aria-hidden','true');el.style.left=((176+(lane%3)*300)/952*100)+'%';el.style.top=((176+Math.floor(lane/3)*300)/2078*100)+'%';el.style.setProperty('--arc-color',colors[lane]);el.innerHTML='<i></i><i></i>';board.appendChild(el);return el;});
  const perfectArcAnimations=perfectArcs.map(el=>Array.from(el.children,(node,index)=>{const a=node.animate([{transform:'rotate('+(index?110:-70)+'deg) scale(.45)',opacity:0},{transform:'rotate('+(index?150:-110)+'deg) scale(1)',opacity:.9,offset:.22},{transform:'rotate('+(index?190:-150)+'deg) scale(1.18)',opacity:0}],{duration:460,easing:'ease-out',fill:'none'});a.pause();a.currentTime=0;return a;}));
  function successEffect(n,t,grade){
   {const dz=dancersOn();if(dz){dz.hit(n,grade,t);return;}} /* V1830 C 사용자: 새 방식은 파동 없음 */ /* V1826 C: 새 방식은 숨겨진 예전 캐릭터 날리기·고리 계산 안 함 */
   ensureNoteVisual(n);placeNote(n,(t-n.spawnTime)/rules.diffs[state.diff].travel);
   n.ring.hidden=true;n.el.classList.add('is-hit-out');showNoteVisual(n);
   const wave=spaceWaves[n.lane];if(wave&&!spaceReduced.matches){if(waveAnimations[n.lane])waveAnimations[n.lane].cancel();waveAnimations[n.lane]=animateEffect(wave,[{transform:'scale(.08)',opacity:0,offset:0},{transform:'scale(.3)',opacity:.9,offset:.2},{transform:'scale(1)',opacity:0,offset:1}],420);}
   if(grade==='PERFECT'&&!reducedMotion.matches)perfectArcAnimations[n.lane].forEach(a=>{a.currentTime=0;a.play();});
   const reduced=reducedMotion.matches,angle=Math.random()*Math.PI*2;
   const flyX=Math.cos(angle)*1500,flyY=Math.sin(angle)*1200,spin=Math.random()<.5?-1:1;
   animateEffect(n.character,reduced?[{opacity:1},{opacity:0}]:[
    {transform:'translate(0,0) rotate(0deg) scale(1)',opacity:1,offset:0},
    {transform:'translate(0,0) rotate(0deg) scale(1.2)',opacity:1,offset:.2},
    {transform:'translate('+(flyX*.32)+'%,'+(flyY*.32)+'%) rotate('+(spin*28)+'deg) scale(1)',opacity:1,offset:.65},
    {transform:'translate('+flyX+'%,'+flyY+'%) rotate('+(spin*65)+'deg) scale(.8)',opacity:0,offset:1}
   ],reduced?100:350,()=>releaseNoteVisual(n));
   if(pangAnimations[n.lane])pangAnimations[n.lane].cancel();
   const pang=pangs[n.lane];pang.hidden=false;
   const a=animateEffect(pang,[{opacity:1,offset:0},{opacity:1,offset:.75},{opacity:0,offset:1}],200,()=>{if(pangAnimations[n.lane]===a){pang.hidden=true;pangAnimations[n.lane]=null;}});
   pangAnimations[n.lane]=a;
  }
  const status=document.createElement('div');status.className='rb-timing-gauge';status.setAttribute('role','img');status.setAttribute('aria-label','Judgement energy: longest PERFECT, shortest MISS');
  status.innerHTML='<svg viewBox="1 0 778 60" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="rb-timing-spectrum"><stop stop-color="#247dff"/><stop offset=".3" stop-color="#ad58ff"/><stop offset=".46" stop-color="#29465d"/><stop offset=".54" stop-color="#29465d"/><stop offset=".7" stop-color="#ad58ff"/><stop offset="1" stop-color="#247dff"/></linearGradient></defs><rect x="2" y="8" width="776" height="34" fill="#041020" stroke="#37556f" stroke-width="2"/><rect x="16" y="16" width="748" height="18" fill="url(#rb-timing-spectrum)" opacity=".2"/><path d="M24 8H756M24 42H756" stroke="url(#rb-timing-spectrum)" stroke-width="2" opacity=".6"/></svg><span class="rb-timing-caption rb-timing-caption--center">RHYTHM</span>';
  const gaugeSvg=status.querySelector('svg');
  for(const [grade,strength] of [['GOOD',.44],['GREAT',.72],['PERFECT',1]])for(const side of [-1,1]){const line=document.createElementNS('http://www.w3.org/2000/svg','line');line.dataset.zone=grade;line.dataset.side=side;const x=1+(50+side*46*strength)/100*778;line.setAttribute('x1',x);line.setAttribute('x2',x);line.setAttribute('y1','32');line.setAttribute('y2','42');line.setAttribute('stroke','#7993a8');line.setAttribute('stroke-opacity','.55');line.setAttribute('stroke-width','1');line.setAttribute('vector-effect','non-scaling-stroke');gaugeSvg.appendChild(line);}
  board.appendChild(status);
  const timingColors={PERFECT:'#ffea00',GREAT:'#3dff6e' /* V1885 C 사용자: 리듬바 GREAT = 글자색(초록)과 같게(보라였음) */,GOOD:'#00bfff',MISS:'#ff1744'},timingAnimations=Array(1).fill(null);let timingCursor=0;
  const timingLights=Array.from({length:1},()=>{const el=document.createElement('span');el.className='rb-timing-light';el.hidden=true;status.appendChild(el);return el;});
  function showTiming(grade){const i=0,el=timingLights[i],strength={PERFECT:1,GREAT:.72,GOOD:.44,MISS:.12}[grade];
   if(timingAnimations[i])timingAnimations[i].cancel();el.hidden=false;el.dataset.grade=grade;el.dataset.strength=strength;el.style.left='50%';el.style.setProperty('--timing-color',timingColors[grade]);status.setAttribute('aria-label',grade);
   const still=reducedMotion.matches;const transform=value=>'translate(-50%,-50%) scaleX('+value+')';const a=animateEffect(el,still?[{transform:transform(strength),opacity:1},{transform:transform(strength),opacity:0}]:[{transform:transform(.02),opacity:.75,offset:0},{transform:transform(strength),opacity:1,offset:.12},{transform:transform(strength*.85),opacity:.75,offset:.42},{transform:transform(.02),opacity:0,offset:1}],400,()=>{if(timingAnimations[i]===a){el.hidden=true;timingAnimations[i]=null;}});timingAnimations[i]=a;
  }
  function clearTiming(){timingLights.forEach(e=>e.hidden=true);timingAnimations.fill(null);timingCursor=0;}
  const error= document.createElement('div');error.className='rb-load-error';error.hidden=true;error.setAttribute('role','alert');error.textContent=root.FGH.I18N.t('mole.rp.err.game');board.appendChild(error);
  const scoreLabel=hud.querySelector('.rb-status--score small');
  const scoreEl=hud.querySelector('[data-rb-score]'),comboEl=hud.querySelector('[data-rb-combo]'),judgeEl=hud.querySelector('[data-rb-judge]');
  const comboLabel=hud.querySelector('.rb-status--combo small');
  function alignTimingLabelEdges(){if(!scoreLabel||!comboLabel)return;const range=document.createRange();range.selectNodeContents(scoreLabel);const left=range.getBoundingClientRect().left;range.selectNodeContents(comboLabel);const right=range.getBoundingClientRect().right,b=board.getBoundingClientRect();if(b.width>0&&right>left){status.style.left=((left-b.left)/b.width*100)+'%';status.style.width=((right-left)/b.width*100)+'%';}}
  if(scoreLabel&&comboLabel){const timingResize=new ResizeObserver(alignTimingLabelEdges);[board,scoreLabel,comboLabel].forEach(e=>timingResize.observe(e));if(document.fonts)document.fonts.ready.then(alignTimingLabelEdges);}

  const foci=Array.from(hud.querySelectorAll('.rb-mini'),mini=>({x:parseFloat(mini.style.getPropertyValue('--depth-x'))/100,y:parseFloat(mini.style.getPropertyValue('--depth-y'))/100}));
  const spaceMinis=Array.from(hud.querySelectorAll('.rb-mini'));
  const glassGroups=Array.from(hud.querySelectorAll('.rb-glass-grow')),glassScales=Array(9).fill(1),glassTarget=(148*296/304)/45;
  // V1340 C: 위 포털의 작은 원이 커질 때 SVG 속성(transform·r)을 바꿔 포털 SVG 전체를 매번 다시 그리던 것(사용자 발견 '작은원이 커질때 버벅임')
  // → 커지는 동안만 가벼운 HTML 원(div 테두리)으로 대신 그림. 크기 1(대기)일 때는 원래 SVG 그대로.
  const glassRings=glassGroups.map((g,lane)=>{const mini=g.closest('.rb-mini');const ring=document.createElement('div');ring.className='rb-glass-ring';ring.hidden=true;ring.style.setProperty('--ring-color',colors[lane]);ring.innerHTML='<i></i>';mini.appendChild(ring);return ring;});
  function scaleGlass(lane,scale){if(!glassGroups[lane]||glassScales[lane]===scale)return;const g=glassGroups[lane],ring=glassRings[lane];
   if(scale===1){ring.hidden=true;g.style.visibility='';}
   else{if(ring.hidden){ring.style.setProperty('--ring-w',((Number(g.firstElementChild.dataset.stroke)||4)*.65)+'px');ring.style.setProperty('--ring-in',((Number(g.children[1].dataset.stroke)||1.5)*.65)+'px');/* V1342 C: 원래 SVG 원 굵기로 원복(화면 실측 약 2.6px·1px, 사용자 지정) */ring.hidden=false;g.style.visibility='hidden';}
    const d=(2*45*304/296*scale/304*100).toFixed(3)+'%';ring.style.width=d;ring.style.height=d;}
   glassScales[lane]=scale;}
  const spaceTunnels=spaceMinis.map(m=>m.querySelector('.rb-wire-tunnel'));
  const spaceOpacity=Array(9).fill(null);
  const spaceSections=spaceMinis.map(m=>Array.from(m.querySelectorAll('.rb-space-section')));
  const spaceWaves=spaceMinis.map(m=>m.querySelector('.rb-space-hit-wave'));
  const spacePhases=Array.from({length:9},(_,i)=>i*.071),spaceApproach=Array(9).fill(0),waveAnimations=Array(9).fill(null);
  const spaceReduced=reducedMotion;let spaceLastTime=null;
  const cueCircuits=Array.from(board.querySelectorAll('.rb-circuit-reflection'));
  const cueActive=new Uint8Array(9),cueUpper=new Uint8Array(9),shownActive=new Uint8Array(9),shownUpper=new Uint8Array(9);
  function clearCues(){shownActive.fill(0);shownUpper.fill(0);glassScales.forEach((_,i)=>scaleGlass(i,1));spaceMinis.forEach(e=>e.classList.remove('is-chord-ready','is-note-active'));cueCircuits.forEach(e=>{e.classList.remove('is-chord-active','is-simultaneous');});}
  function updateCues(t){
   const active=cueActive,upper=cueUpper;active.fill(0);upper.fill(0);const perfect=rules.diffs[state.diff].judge.perfectMs/1000;
   let kept=0;for(let i=0;i<visibleNotes.length;i++){const n=visibleNotes[i];if(!n.visualActive)continue;visibleNotes[kept++]=n;const approaching=n.state==='pending'&&t>=n.spawnTime&&t<=n.targetTime+rules.diffs[state.diff].judge.lateMs/1000;
    if(approaching||n.state==='hit'&&n.visualActive)active[n.lane]=1;
    if(n.chordSize>=2&&approaching&&Math.abs(t-n.targetTime)<=perfect)upper[n.lane]=1;
   }visibleNotes.length=kept;
   for(let i=0;i<spaceMinis.length;i++){const e=spaceMinis[i];if(shownUpper[i]!==upper[i]){e.classList.toggle('is-chord-ready',!!upper[i]);shownUpper[i]=upper[i];}if(shownActive[i]!==active[i]){e.classList.toggle('is-note-active',!!active[i]);shownActive[i]=active[i];}if(!active[i])scaleGlass(i,1);}
  }
  function resetSpace(){spaceLastTime=null;spacePhases.forEach((_,i)=>{spacePhases[i]=i*.071;spaceApproach[i]=0;});spaceOpacity.fill(null);spaceTunnels.forEach(e=>{if(e)e.style.removeProperty('opacity');});spaceSections.flat().forEach(el=>{el.style.opacity='0';el.removeAttribute('transform');});waveAnimations.fill(null);}
  function updateSpace(t){
   const dt=spaceLastTime===null?0:Math.max(0,t-spaceLastTime);spaceLastTime=t;spaceApproach.fill(0);
   for(const n of state.notes)if(n.state==='pending'&&t>=n.spawnTime&&t<=n.targetTime+rules.diffs[state.diff].judge.lateMs/1000)spaceApproach[n.lane]=Math.max(spaceApproach[n.lane],Math.max(0,Math.min(1,(t-n.spawnTime)/rules.diffs[state.diff].travel)));
   const first=state.firstBeat,period=60/state.bpm,phase=((t-first)%period+period)%period;
   if(state.beats&&state.beats.length){while(state.beatCursor+1<state.beats.length&&state.beats[state.beatCursor+1]<=t)state.beatCursor++;}
   if(state.beatCursor!==pulseBeat&&t>=state.firstBeat&&!spaceReduced.matches){pulseBeat=state.beatCursor;framePulse.animate([{opacity:.22+.1*Math.min(5,comboStage),transform:'scale(1)'},{opacity:0,transform:'scale(1.035)'}],{duration:360,easing:'ease-out'}); /* 박자마다 빛 고리가 테두리에서 바깥으로 커지며 사라짐 */}
   const beatPhase=state.beats&&state.beats.length?t-state.beats[state.beatCursor]:phase;
   const beat=t>=first?Math.exp(-Math.max(0,beatPhase)/.09):0;
   spaceMinis.forEach((mini,lane)=>{
    const opacity=.72+(spaceReduced.matches?0:beat)*.16+spaceApproach[lane]*.12;
    if(spaceTunnels[lane]&&spaceOpacity[lane]!==opacity){spaceTunnels[lane].style.opacity=String(opacity);spaceOpacity[lane]=opacity;}
    if(spaceReduced.matches){spaceSections[lane].forEach(el=>el.style.opacity='0');return;}
    spacePhases[lane]=(spacePhases[lane]+dt*(.13+.22*spaceApproach[lane])*(1+Math.min(comboStage,5)*.04))%1;
    spaceSections[lane].forEach((el,depth)=>{const p=(spacePhases[lane]+depth/3)%1,scale=.035+.965*Math.pow(p,1.45),fx=Number(el.dataset.focusX),fy=Number(el.dataset.focusY);el.setAttribute('transform','matrix('+scale+' 0 0 '+scale+' '+(fx*(1-scale))+' '+(fy*(1-scale))+')');el.style.opacity=String(Math.sin(Math.PI*p)*(.38+.3*spaceApproach[lane]));});
   });
  }
  function time(){return state&&context?context.currentTime-state.t0-state.lat:0;} // V1365 C: 소리 출력 지연·사용자 보정(rules.latency)
  let judgePop=false;
  function label(text,grade) {
   const el=judgeEl;el.textContent=text;el.style.visibility='';
   const parent=el.parentElement;parent.dataset.grade=grade||'';
   parent.classList.toggle('is-judging',Boolean(grade)); // V1854 C 사용자: PERFECT 도 GREAT 처럼 커지게(2.3배)
   // V1337 C: 판정마다 getAnimations()+currentTime(강제 스타일 계산, 폰 측정 최다 비용) 대신 같은 모양 애니메이션 두 개를 번갈아 걸어 재시작
   judgePop=!judgePop;parent.dataset.pop=judgePop?'1':'0';
  }
  let shownScore=-1,shownCombo=-1,shownScoreLabel='';
  function updateHud(){
   if(shownScore!==state.score){scoreEl.textContent=String(state.score).padStart(6,'0');shownScore=state.score;}
   const text=state.practice?'SCORE · TEST':'SCORE';if(scoreLabel&&shownScoreLabel!==text){scoreLabel.textContent=text;shownScoreLabel=text;}
   if(shownCombo!==state.combo){comboEl.textContent=state.combo;shownCombo=state.combo;}updateCombo(state.combo);
  }
  function muteMelody(on){if(state&&state.practice)on=true;if(melodyGain&&context)melodyGain.gain.setTargetAtTime(on?1:0,context.currentTime,on?.01:.03);}
  function vibrate(ms){try{if(root.FGH&&root.FGH.Settings&&root.FGH.Settings.vibrate)root.FGH.Settings.vibrate(ms);else if(root.navigator&&root.navigator.vibrate)root.navigator.vibrate(ms);}catch(e){}}
  function prepareHitBuffers(){
   if(!context.createBuffer)return;
   if(hitBufferContext===context&&hitBuffers)return;hitBufferContext=context;hitBuffers={};
   // V1359 C 사용자: 물방울 소리(짧은 낮은 사인) → 클랩(손뼉) — 고른 후보 1번과 같은 합성: 노이즈 3번(0·9·18ms) + 꼬리, 900~5000Hz 대역.
   {const sr=context.sampleRate||48000,length=Math.round(sr*.18),buffer=context.createBuffer(1,length,sr),data=buffer.getChannelData(0);let seed=17,hp=0,prevIn=0,lp=0,peak=0;
    const aHP=Math.exp(-2*Math.PI*900/sr),aLP=1-Math.exp(-2*Math.PI*5000/sr);
    for(let i=0;i<length;i++){const t=i/sr;seed=(seed*1664525+1013904223)>>>0;const noise=seed/2147483648-1;hp=aHP*(hp+noise-prevIn);prevIn=noise;lp+=aLP*(hp-lp);
     let env=0;for(const o of [0,.009,.018])if(t>=o)env+=Math.exp(-(t-o)/.006);if(t>=.02)env+=.5*Math.exp(-(t-.02)/.05);data[i]=lp*env;peak=Math.max(peak,Math.abs(data[i]));}
    for(let i=0;i<length;i++)data[i]/=peak||1;
    for(const kind of ['kick','snare','hat'])hitBuffers[kind]=buffer;}
  }
  function hitSound(note,grade){
   if(!state.hitFeedback||!hitBuffers||!context.createGain)return;
   if(root.FGH&&root.FGH.Settings&&root.FGH.Settings.sfxEnabled&&!root.FGH.Settings.sfxEnabled())return;
   const source=context.createBufferSource(),gain=context.createGain();source.buffer=hitBuffers[note.sound]||hitBuffers.kick;gain.gain.value=.05*({2:.7,3:.55,4:.45}[note.chordSize]||1)*(grade==='GOOD'?.75:1);source.connect(gain);gain.connect(context.destination);hitSources.add(source);source.onended=()=>{hitSources.delete(source);source.disconnect();gain.disconnect();};source.start();
  }
  function stopAudio(){hitSources.forEach(s=>{try{s.stop();}catch(e){}});hitSources.clear();sources.forEach(s=>{try{s.stop();}catch(e){}});sources=[];melodyGain=null;}
  function clearRings(){visibleNotes.length=0;for(const pool of notePools)for(const slot of pool){if(slot.owner)releaseNoteVisual(slot.owner);else{slot.el.hidden=true;slot.el.remove();}}}
  function stop(){if(dancers)dancers.clear();if(opts.onStop)opts.onStop();generation++;cancelAnimationFrame(frame);frame=0;stopAudio();clearEffects();clearRings();clearLights();clearCues();resetSpace();updateProgress(0);updateCombo(0,true);feverReset();state=null;error.hidden=true;}
  /* V1885 C 사용자: 롱노트 끝 — 끝까지 누르면 누를 때 등급 점수 한 번 더·콤보 +1, 끝나기 0.2초 넘게 일찍 떼면 MISS·콤보 끊김 */
  function holdEnd(n,ok,t){const i=state.holds.indexOf(n);if(i<0)return;state.holds.splice(i,1);n.holdUntil=0;if(ok){const g=n.holdGrade;state.cnt[g]++;state.combo++;state.maxCombo=Math.max(state.maxCombo,state.combo);state.score+=rules.points(g,state.combo,state.diff)*scoreMul(g,t);label(g,g);showTiming(g);}else{state.cnt.MISS++;state.combo=0;feverMiss(t);label('MISS','MISS');showTiming('MISS');}const dz=dancersOn();if(dz&&dz.unhold)dz.unhold(n,t,ok);updateHud();}
  function release(lane){if(!state||state.ended||state.paused||!state.holds||!state.holds.length)return;const t=time();for(const n of [...state.holds])if(n.lane===lane&&t<n.holdUntil-.2)holdEnd(n,false,t);}
  function finish(clear){
   if(!state||state.ended)return;
   if(clear)updateProgress(1);
   state.ended=true;clearLights();clearCues();cancelAnimationFrame(frame);frame=0;stopAudio();clearEffects();clearRings();feverReset();
   opts.onFinish({score:state.score,combo:state.combo,maxCombo:state.maxCombo,cnt:{...state.cnt},totalNotes:state.notes.length+state.notes.filter(n=>n.hold>0).length,diff:state.diff,practice:state.practice},clear);
  }
  function miss(note){
   if(!state||state.ended)return;
   if(!note||note.state!=='pending')return;
   note.state='miss';{const dz=dancersOn();if(dz)dz.miss(note,time());}releaseNoteVisual(note);darkenLane(note.lane);if(opts.onNoteEnd)opts.onNoteEnd(note.lane);
   if(state.cos.safeChance&&Math.random()<state.cos.safeChance){state.cnt.MISS++;if(note.hold>0)state.cnt.MISS++;muteMelody(false);label('SAFE!','GOOD');updateHud();showTiming('MISS');return;} /* 사용자: 세이프 찬스 코스튬 = 확률로 MISS 에도 콤보·피버 발판 유지 */
   state.cnt.MISS++;if(note.hold>0)state.cnt.MISS++;/* V1885 C: 롱노트 머리를 놓치면 끝도 MISS */state.combo=0;feverMiss(time());muteMelody(false);label('MISS','MISS');updateHud();
   showTiming('MISS');
  }
  function hasCharacter(lane){if(!state||state.ended||state.loading||time()<0||(state.playAt&&context.currentTime<state.playAt))return false;if(state.activeVisualsByLane[lane]>0)return true;const t=time(),notes=state.notesByLane[lane],good=rules.diffs[state.diff].judge.lateMs/1000;let i=state.laserCursors[lane];while(i<notes.length){const n=notes[i];if(n.state!=='pending'||t>n.targetTime+good){i++;continue;}state.laserCursors[lane]=i;return t>=n.spawnTime;}state.laserCursors[lane]=i;return false;}
  function press(lane,lag){
   if(!state||state.ended||state.loading||state.paused||time()<0||(state.playAt&&context.currentTime<state.playAt))return; /* V2143 C: 곡 준비 중(칸별 음표 없음) 누르면 오류 → 무시 */
   const t=time()-(lag||0),notes=state.notesByLane[lane],good=rules.diffs[state.diff].judge.lateMs/1000;let cursor=state.pressCursors[lane]; // V1365 C: 실제 누른 시각(프레임 밀림 제외)
   while(cursor<notes.length&&(notes[cursor].state!=='pending'||t>notes[cursor].targetTime+good))cursor++;
   state.pressCursors[lane]=cursor;
   const best=notes[cursor];if(!best||t<best.spawnTime)return false;
   const delta=Math.abs(t-best.targetTime);
   // Empty input never changes score, combo, or MISS.
   // Like A: an existing future note outside the input window remains pending until its deadline.
   const grade=rules.grade(delta*1000,state.diff,t>best.targetTime);if(!grade)return false;
   best.state='hit';hitSound(best,grade);successEffect(best,t,grade);if(best.hold>0){best.holdUntil=best.targetTime+best.hold;best.holdGrade=grade;state.holds.push(best);const dz=dancersOn();if(dz&&dz.hold)dz.hold(best,best.holdUntil);} /* V1885 C 사용자: 롱노트 — 누른 채로 끝까지(끝 판정은 holdEnd) */darkenLane(best.lane);state.cnt[grade]++;state.combo++;state.maxCombo=Math.max(state.maxCombo,state.combo);
   state.score+=rules.points(grade,state.combo,state.diff)*scoreMul(grade,t);if(DANCE_MODE){const m=scoreMul(grade,t);if(m>1)showMult(lane,m);} /* V2091 C 사용자: 배수 있으면 두더지 위 표기(피버 GREAT·GOOD ×2 포함) */if(grade==='PERFECT')feverPerfect(lane,t);muteMelody(true);label(grade,grade);if(state.cos.doubleHitChance&&Math.random()<state.cos.doubleHitChance){state.score+=rules.points(grade,state.combo,state.diff)*scoreMul(grade,t);label('DOUBLE!',grade);} /* 사용자: 연타 도장 사범 코스튬 = 확률로 점수 2배 */updateHud();
   showTiming(grade,(t-best.targetTime)*1000);
   showPowerWord('perfect-'+lane,'PANG!',timingColors[grade]); /* V2070 C 사용자: 아래 버튼 글자 = PANG!(모든 등급), 색 = 판정판(JUDGEMENT) 등급 색 */
   vibrate(160);
   if(opts.onNoteEnd)opts.onNoteEnd(lane);
   if(opts.onHit)opts.onHit(lane,grade);
   return grade;
  }
  function placeNote(n,p){
   const focusX=foci[n.lane].x,focusY=foci[n.lane].y;
   const u=Math.pow(Math.max(0,Math.min(1,p)),1.55),scale=.13+.87*u;
   const dx=(focusX-.5)*296*(1-u),dy=(focusY-.5)*296*(1-u);
   if(n.lastU!==u){
    n.el.style.transform='translate('+(dx/300*100)+'%,'+(dy/300*100)+'%) scale('+scale+')';
    n.el.style.opacity=String(.3+.7*u);
    const glassU=Math.round(u*24)/24;
    scaleGlass(n.lane,1+(glassTarget-1)*u); // V1342 C: 1/24 계단 대신 캐릭터와 같은 연속 크기(계단식 커짐이 버벅임처럼 보임) — 가벼운 HTML 원이라 매 프레임 갱신 부담 작음
    if(opts.onNoteApproach)opts.onNoteApproach(n.lane,glassU);
    n.lastU=u;
   }
   // Both visuals share this transform; only the ring determines judgement.
   const elapsed=Math.max(0,time()-n.spawnTime),spriteFrame=Math.floor(elapsed*3)%2;
   if(n.spriteFrame!==spriteFrame){n.character.src='assets/rhythm-b/character/hoverboard-v1336/frame-0'+spriteFrame+'-'+n.lane+'.png';n.spriteFrame=spriteFrame;}
  }
  function tick(){
   frame=0;if(!state||state.ended||state.paused)return;
   const t=time();if(state.holds.length)for(const n of [...state.holds])if(t>=n.holdUntil)holdEnd(n,true,t);
   if(opts.onTime)opts.onTime(t);
    const countIn=state.countIn,readyElapsed=context.currentTime-state.readyStart,inCount=readyElapsed<countIn;
    const stage=readyElapsed<state.readySecondAt?0:readyElapsed<state.readyGoAt?1:2;
    if(inCount){const opacity=shadeSteps[stage];startShade.hidden=opacity<=0;if(!startShade.hidden&&startShade.style.opacity!==String(opacity))startShade.style.opacity=String(opacity);}else startShade.hidden=true;
   updateProgress(state.duration>0?t/state.duration:0);
   if(inCount){const stageCount=String(3-stage);if(state.startPhase!==stage)showStart(stage,[state.readySecondAt,state.readyGoAt-state.readySecondAt,countIn-state.readyGoAt][stage]*1000);if(state.count!==stageCount){state.count=stageCount;label(stageCount);}}
   else if(state.count!=='GO'){state.count='GO';label('GO!');}
   if(inCount){{const dz=dancersOn();if(dz&&!state.ended)dz.render(t,state.notes,state.renderCursor,state.bpm,state.combo);}/* V2112 C: 3·2·1 동안 두더지 그림 미리 만들기 시작 */frame=requestAnimationFrame(tick);return;}
   const D=rules.diffs[state.diff];
   // V 1124: upper portal has no idle motion; only note-active rims.
    for(let id=state.renderCursor;t>=0&&id<state.notes.length;id++){
    const n=state.notes[id];if(state.ended)break;
    if(n.state!=='pending')continue;
    if(t>n.targetTime+D.judge.lateMs/1000){miss(n);continue;}
    if(DANCE_MODE){if(t<n.spawnTime&&state.renderOrdered)break;continue;}/* V1826 C: 새 방식은 예전 고리·캐릭터 위치 계산 생략(두더지는 dancers 가 그림) */
    if(t>=n.spawnTime){const appearing=!n.visualActive;ensureNoteVisual(n);if(appearing&&opts.onNoteSpawn)opts.onNoteSpawn(n.lane);placeNote(n,(t-n.spawnTime)/D.travel);if(appearing)showNoteVisual(n);}else if(state.renderOrdered)break;
   }
   while(state.renderCursor<state.notes.length&&state.notes[state.renderCursor].state!=='pending')state.renderCursor++;
   const goodWindow=D.judge.lateMs/1000;
   for(let lane=0;lane<9;lane++){const notes=state.notesByLane[lane];let cursor=state.laserCursors[lane];while(cursor<notes.length&&(notes[cursor].state!=='pending'||t>notes[cursor].targetTime+goodWindow))cursor++;state.laserCursors[lane]=cursor;}
    if(!state.ended&&t>=0&&!DANCE_MODE)updateCues(t);
   {const dz=dancersOn();if(dz&&!state.ended)dz.render(t,state.notes,state.renderCursor,state.bpm,state.combo);}
   feverTick(t);
   if(!state.ended&&t>=state.duration)finish(true);
   if(!state.ended)frame=requestAnimationFrame(tick);
  }
  async function start(diff,options){
   stop();dancersOn((options&&options.outfit)||'base');/* V1827 C 사용자: 시작할 때 예전 원이 잠깐 보이던 것 — 새 방식 표시를 시작 즉시 켬 */const token=generation;error.hidden=true;label('LOADING');startShade.hidden=false;startShade.style.opacity='.9';
   state={cos:(MG.CostumeTeams&&MG.CostumeTeams.activeEffects())||{},diff,practice:!!(options&&options.practice),notes:[],score:0,combo:0,maxCombo:0,cnt:{PERFECT:0,GREAT:0,GOOD:0,MISS:0},holds:[],paused:false,ended:false,loading:true,t0:Infinity,lat:0,count:null,startPhase:-1,renderCursor:0,renderOrdered:true,pressCursors:Array(9).fill(0),laserCursors:Array(9).fill(0),activeVisualsByLane:Array(9).fill(0)};updateHud();
   try{
    const dz0=dancersOn();/* V2112 C 사용자: 6번 곡 첫 두더지 때 느려짐 — 두더지 3D 가 다 준비되기 전에 곡이 시작돼, 첫 두더지가 나오는 순간 준비·그림 만들기가 몰렸음 → 준비될 때까지 LOADING 에서 기다림 */
    const [data]=await Promise.all([opts.loadSong(),opts.prepareAssets?opts.prepareAssets():Promise.resolve(),dz0&&dz0.loading?dz0.loading:Promise.resolve()]);if(token!==generation)return false;
    context=data.ctx;state.lat=rules.latency?rules.latency(context):0;
    const readyBuffers=await loadReadyAudio(context);if(token!==generation)return false;
    if(opts.onSong)opts.onSong(data.song);
    let times=data.song&&data.song.charts&&data.song.charts[diff];
    const authored=data.song&&data.song.patterns&&data.song.patterns[diff];
    const authoredNotes=authored?authored.flatMap(e=>e.lanes.map(lane=>({time:e.time,lane,sound:e.sound||'kick',chordSize:e.lanes.length,hold:e.hold||0}))):null;
    if(authoredNotes)times=authoredNotes.map(n=>n.time);
    if(!times){const c=rules.config,spb=60/c.song.bpm,D=rules.diffs[diff];times=[];for(let i=0;i<c.chart.beats;i++){if(i%D.rest===D.rest-1)continue;times.push(c.song.firstBeat+(c.chart.startBeat+i)*spb);if(i%2&&Math.random()<D.half)times.push(c.song.firstBeat+(c.chart.startBeat+i+.5)*spb);}}
    // Preserve the authored chart's established spacing; the wider judge window
    // remains shorter than this interval, with at least ~180ms visual separation.
    const D=rules.diffs[diff],laneGap=Math.max(D.travel+D.judge.goodMs/1000,D.travel+opts.rules.diffs[diff].judge.goodMs*11/10000+.2);
    const chordCounts=new Map();times.forEach(t=>chordCounts.set(t,(chordCounts.get(t)||0)+1));
    const last=Array(9).fill(-Infinity);state.notes=times.map((targetTime,id)=>{
     const free=last.map((t,lane)=>lane).filter(lane=>targetTime-last[lane]>=laneGap);
     if(!free.length)throw new Error('Chart exceeds nine independent lane windows');
     const authoredNote=authoredNotes&&authoredNotes[id];
     const lane=authoredNote?authoredNote.lane:free[Math.floor(Math.random()*free.length)];
     if(!Number.isFinite(targetTime)||!Number.isInteger(lane)||lane<0||lane>8||!free.includes(lane))throw new Error('Invalid authored lane spacing');
     last[lane]=targetTime+(authoredNote&&authoredNote.hold||0); /* V1885 C: 롱노트는 끝난 뒤부터 같은 칸 간격 */
     return {id,lane,targetTime,spawnTime:targetTime-rules.diffs[diff].travel,state:'pending',el:null,character:null,ring:null,visualSlot:null,visualActive:false,sound:authoredNote?authoredNote.sound:'kick',chordSize:authoredNote?authoredNote.chordSize:chordCounts.get(targetTime),hold:authoredNote&&authoredNote.hold||0};
    });
    state.notesByLane=Array.from({length:9},()=>[]);for(const n of state.notes)state.notesByLane[n.lane].push(n);state.notesByLane.forEach(notes=>notes.sort((a,b)=>a.targetTime-b.targetTime));
    for(let i=1;i<state.notes.length;i++)if(state.notes[i].spawnTime<state.notes[i-1].spawnTime){state.renderOrdered=false;break;}
    // Keep per-note ownership stable within the round; reuse slots only on later rounds.
    for(const n of state.notes)ensureNoteVisual(n);
    // Drop unneeded spare slots when switching to a smaller/different chart.
    for(const pool of notePools){let kept=0;for(const slot of pool)if(slot.owner)pool[kept++]=slot;pool.length=kept;}
    state.hitFeedback=!!(data.song&&data.song.hitFeedback);if(state.hitFeedback)prepareHitBuffers();
    state.beats=data.song&&Array.isArray(data.song.beats)?data.song.beats:null;state.beatCursor=0;
    state.bpm=Number(data.song&&data.song.bpm)||rules.config.song.bpm;state.firstBeat=Number.isFinite(data.song&&data.song.firstBeat)?data.song.firstBeat:rules.config.song.firstBeat;
    state.duration=Math.max(data.back.duration,(times[times.length-1]||0)+rules.diffs[diff].judge.lateMs/1000);
     if(opts.beforePlay){startShade.hidden=true;label('');const go=await opts.beforePlay(()=>token===generation);if(!go||token!==generation)return false;}/* V2304 C 튜토리얼 */
     const readyAt=context.currentTime+.05,firstDuration=readyBuffers[0]?readyBuffers[0].duration:1.5,secondDuration=readyBuffers[1]?readyBuffers[1].duration:1;
     state.readyStart=readyAt;state.readySecondAt=firstDuration+.08;state.readyGoAt=state.readySecondAt+secondDuration+.08;state.countIn=Math.max(rules.config.countIn,state.readyGoAt+.4);state.playAt=state.readyStart+state.countIn;const musicLead=Math.min(.85,secondDuration*.55);state.t0=state.playAt-musicLead;state.loading=false;
    playReadyAudio(readyBuffers[0],readyAt);playReadyAudio(readyBuffers[1],readyAt+state.readySecondAt);
    const gameMusicGain=context.createGain();gameMusicGain.gain.setValueAtTime(0,state.t0);gameMusicGain.gain.linearRampToValueAtTime(.56,state.t0+1.4);gameMusicGain.connect(context.destination);
    const back=context.createBufferSource();back.buffer=data.back;back.connect(gameMusicGain);back.start(state.t0);sources.push(back);
    if(data.melody){const mel=context.createBufferSource();mel.buffer=data.melody;melodyGain=context.createGain();melodyGain.gain.value=1;mel.connect(melodyGain);melodyGain.connect(gameMusicGain);mel.start(state.t0);sources.push(mel);}
    if(state.paused)await context.suspend();
    if(!state.paused&&!frame)frame=requestAnimationFrame(tick);return true;
   }catch(e){if(token!==generation)return false;state.loading=false;state.ended=true;state.error=String(e.message||e);label('ERROR');error.hidden=false;startShade.hidden=true;stopAudio();return false;}
  }
  function pause(on){if(!state||state.ended)return;state.paused=on;if(on){cancelAnimationFrame(frame);frame=0;}effects.forEach(a=>{if(a.playState!=='idle'){if(on)a.pause();else a.play();}});perfectArcAnimations.flat().forEach(a=>{if(on&&a.playState==='running'){a._rhythmPaused=true;a.pause();}else if(!on&&a._rhythmPaused){a._rhythmPaused=false;a.play();}});if(context&&!state.loading){if(on)context.suspend();else context.resume();}if(!on&&!state.loading&&!frame)frame=requestAnimationFrame(tick);}
  /* V1894 C 사용자: 리듬팡 나가면 네온 두더지 세트(3D·미리 그린 그림 수백 장) 모두 정리 — 다음 판 시작 때 dancersOn 이 새로 만듦 */
  function disposeDancers(){for(const k in dancerSets){const s=dancerSets[k];try{s.inst.clear();if(s.inst.dispose)s.inst.dispose();}catch(e){/* 이미 정리됨 */}for(const n of s.nodes)n.remove();delete dancerSets[k];}dancers=null;}
  return {start,stop,release,disposeDancers,silence:stopAudio /* V1849 C: 소리만 즉시 끄기(화면은 그대로) */,pause,press,hasCharacter,dbg:()=>state?{t:time(),diff:state.diff,practice:state.practice,loading:state.loading,paused:state.paused,ended:state.ended,error:state.error,score:state.score,combo:state.combo,maxCombo:state.maxCombo,cnt:{...state.cnt},notes:state.notes.map(n=>({id:n.id,lane:n.lane,targetTime:n.targetTime,spawnTime:n.spawnTime,state:n.state}))}:null};
 }
 MG.RhythmBPlay={create};
})(window);

