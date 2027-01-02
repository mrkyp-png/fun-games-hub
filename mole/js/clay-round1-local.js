/* Local amateur-round-one trial. Actual GLB skin animation, one shared canvas. */
(function(root){'use strict';
const MG=root.MoleGame,R=root.StudioRig,AP=MG.MoleAppearances,base='assets/checkerboard-v1590/';
/* V2290 C: 같은 모습의 가벼운 모델(review/mole-lite/build.mjs) — 두더지 한 마리 삼각형 12만 8천 → 3만 5천(구멍 속 발이 절반이었음). 원본은 광장·리듬팡이 계속 씀 */
const LITE='assets/round-moles-lite/',LITE_HAIR={spiky:LITE+'spiky-v2290.glb',curly:LITE+'curly-old-v2290.glb'};
let active=false,ready=false,loading=null,clockTime=0,lastClock=0,canvas,paint,frameId=0;
const entries=new Map();
/* V2290 C 사용자: 두더지 선명하게 — 휴대폰 화면 그대로(3배)부터. 느리면 한 칸 내리고, 내려도 빨라지지 않으면(해상도 탓이 아니면) 되돌려 그대로 둠 */
const RES={levels:[1.5,2,2.5,3],at:3,n:0,ms:0,last:0,before:0,fixed:false};
function autoRes(){
 const t=performance.now(),dt=t-RES.last;RES.last=t;
 if(RES.fixed||dt>250||!entries.size)return RES.levels[RES.at];
 RES.n++;RES.ms+=dt;if(RES.ms<2500)return RES.levels[RES.at];
 const fps=RES.n*1000/RES.ms;RES.n=RES.ms=0;
 if(RES.before&&fps<RES.before*1.08){RES.at++;RES.fixed=true;}
 else if(fps<50&&RES.at>0){RES.before=fps;RES.at--;}
 else RES.before=0;
 return RES.levels[RES.at];
}
/* V2290 C 사용자: 라운드마다 같은 모자를 쓴 두더지 — 겉모습만(점수·맞는 횟수 그대로). 머리카락 대신 그려서 더 가벼움. 폭탄·황금·색깔·도둑 두더지는 알아보기 쉽게 안 씌움 */
/* V2297 C 사용자: 두더지 모두 모자, 라운드마다 네온 스네이크 보스 모자(0~7 = 1~8라운드: 불꽃·바람개비·선장·컵케이크·문어·마술사·팝콘통·황금 대왕, review/cyber/hats.py). 번개·버섯은 사용자가 뺌 */
const HAT_PACK='assets/round-hats/hats-v2299.bin',HAT_SPIN=11,FACE_UNIT=.16,HAT_SIZE=.89,HAT_SEAT=.80,HAT_DOWN=.075/* 사용자: 처음 크기보다 조금 작게, 이마까지 눌러쓰게 */,hatMeshes=new Map();let roundHat=null,askHat=null;
function setHat(id){roundHat=id;if(id==='mixed')for(let i=0;i<8;i++)askHat?.(i);else if(id!=null)askHat?.(id)}
function wearsHat(m){return roundHat!=null&&canRender(m)}
const BEHAVIORS=['drink','smoke','phone','thief'],behaviorActors=new Map();
// 일반 두더지 자리: 기본·술·담배·휴대폰·도둑 5가지 중 무작위(폭탄 든 두더지는 폭탄 동작 유지)
/* V2216 C 사용자: 턱 잡은 왼손이 방귀 두더지와 다름 — 도둑 동작 파일만 왼손 손목이 앞으로 약 40° 꺾여 있음 → 방귀 두더지 손목 각도로 맞춤(나머지 동작 그대로) */
function thiefLeftWrist(clip,model){const node=model.json.nodes.findIndex(n=>n.name==='Hand.L'),track=clip.tracks.find(t=>t.node===node&&t.path==='rotation');if(!track)return;const q=[-0.21314117,0.70056063,0.03459567,0.68013883];for(let i=0;i<track.values.length;i+=4)track.values.set(q,i);}
function pickBehavior(){const i=Math.floor(Math.random()*5);return i<4?BEHAVIORS[i]:null}
// 올라와 자리 잡은 뒤, 맞기 전·들어가기 전까지만 나쁜 두더지 동작. 맞으면 일반 두더지와 같음.
function behaviorActor(m,now){
 // 맞았거나 들어가는 중이면 일반 두더지 몸(팔 접고 구멍으로). 들어갈 때 소품은 따로 구멍 안으로 그림.
 if(!m._behavior||m.dying||m.hits>0||m._clayRestTime==null||now<m._clayRestTime)return null;
 const b=behaviorActors.get(m._behavior)||null;
 if(b&&m._behRate==null){
  // V2308 C 사용자 "행동이 처음부터 엄청 빠른데": 한 바퀴를 다 보이려고 4~7배로 감던 것 없앰 → 제 속도로 시작, 라운드 뒤로 갈수록 조금씩 빨라짐(game.js tuneWave pace)
  m._behRate=m.pace||1;
 }
 return b;
}
/* V1729 C 사용자: 방귀 두더지는 구멍에서 올라오며 뒤로 돎(꼭대기 무렵 180°) — 착지 뒤 방귀 동작이 뒤를 본 채 이어받음 */
function spinUp(m,motion){if(root.MoleGame.bonusYaw!=null&&m.regionId===1){const a=root.MoleGame.bonusYaw;return R.transform({rotation:[0,Math.sin(a/2),0,Math.cos(a/2)]})}/* 무궁화 술래 */if(!motion.appearing||m._behavior!=='smoke'||m.dying)return R.transform({});const a=Math.PI*smooth(motion.progress/.6);return R.transform({rotation:[0,Math.sin(a/2),0,Math.cos(a/2)]})}
function behaviorTime(m,now){let t=(now-m._clayRestTime)*(m._behRate||1);if(m._behavior==='drink')t=t<.55?t*1.5/.55:t+.95; /* 술병은 0.55초에 입까지(원래 1.5초) — 짧게 머물러도 마시는 모습이 보임 */ return m._behavior==='smoke'&&t>3?1.5+(t-1.5)%1.5:t} /* V1727 C: 방귀 두더지는 뒤돌아 뿡을 한 번만 */
// 맞으면 소품이 무작위 방향으로 빙글 돌며 날아감(0.8초). 도둑 복면은 맞아도 머리에 그대로.
// V1710 C 사용자: 술병·시가·돈자루만 1.3배(손은 그대로) — 쥔 곳(묶음 노드 원점) 기준으로 키움. 휴대폰은 그대로
const PROP_SCALE=1.3,PROP_PIVOT={drink:'FrontHeldBottle',smoke:'Cigarette',thief:'Money sack'};
function propSized(model,worlds,node,beh){const pn=PROP_PIVOT[beh];if(!pn)return worlds[node];if(model._propPivot===undefined)model._propPivot=model.json.nodes.findIndex(n=>n.name===pn);const w=worlds[model._propPivot];if(!w)return worlds[node];const P=[w[12],w[13],w[14]];return R.multiply(R.multiply(R.transform({translation:P,scale:[PROP_SCALE,PROP_SCALE,PROP_SCALE]}),R.transform({translation:P.map(v=>-v)})),worlds[node]);}
const PROP_RE=/^(Bottle|Open bottle|Dark open|Curved cream|Alcohol|Cigarette|Ember|Landscape phone|Phone|Rear camera|Sack|Money)/,MASK_RE=/^(Thief mask|Mask |Eye hole patch|Angry brow|Round pupil|Eye highlight|Dazed ivory eye)/;
const OUTLINE_DETAIL_MATERIAL=/^(Eyebrow|Eye espresso|Clay squeezed eyes|Nose red|Tongue pink|Smile interior|Cheek rose|Armpit cocoa fur|Espresso|Warm ivory|Surprise |Eye highlight|Eye hole peach|Pupil black|Angry brow|Fart gas)/;
const OUTLINE_DETAIL_BONE=/^(Brow|Eye|HappyEye|PainEye|Whisker|Nose|Jaw|Tongue|Mouth)/;
const OUTLINE_HOLE_COUNT=32;
const PROP_FLY=.8;
/* V1725 C 사용자: 콜라병 글자 = 게임 언어에 맞는 것 하나만('Bottle text ko' / 'Bottle text en', 그 밖의 언어는 영어) */
function otherLangText(name){const m=/^Bottle text (ko|en)$/.exec(name||'');if(!m)return false;const l=root.FGH&&root.FGH.I18N&&root.FGH.I18N.lang;return m[1]!==(l==='ko'?'ko':'en')}
function startPropFly(m){
 const b=m._behavior&&behaviorActors.get(m._behavior);if(!b||m._propFly||m._clayRestTime==null||clockTime<m._clayRestTime)return;
 const worlds=AP.pose(b.runtime,b.clip,behaviorTime(m,clockTime),true,null,clockTime,m._appearance||'mohawk'),a=Math.random()*Math.PI*2;
 const ax=[Math.random()-.5,Math.random()-.5,Math.random()-.5],n=Math.hypot(...ax)||1;
 m._propFly={t0:clockTime,worlds,vel:[Math.cos(a)*3.2,4.6+Math.random()*1.4,1.2+Math.sin(a)*1.4],axis:ax.map(v=>v/n),spin:(Math.random()<.5?-1:1)*(10+Math.random()*6),depth:m.shownDepth};
}
const boardShakes=new Map(),boardShakeRequests=new Map();
function shakeNow(){return root.performance?root.performance.now():Date.now()}
function stopBoardShake(){
 boardShakeRequests.clear();
 for(const shake of boardShakes.values())shake.animation.cancel();
 boardShakes.clear();
}
let shakeRectGen=0;addEventListener('resize',()=>{shakeRectGen++});
function shakeBoard(board,xFrac,yFrac){
 if(!active||!ready||!board?.animate)return false;
 if(board!==document.getElementById('mole-board')&&(!feverField||board!==document.getElementById('fever-hole-board')))return false;
 const sNow=shakeNow();if(sNow-(board._lastShake||0)<150)return true;board._lastShake=sNow; /* V2113 C 사용자: 몰아칠 때 흔들기는 0.15초에 한 번 */
 cancelAnimationFrame(board._shakeRaf);
 // V1710 C 사용자: 타격 위치(xFrac·yFrac)가 있으면 그 구멍 칸만 흔듦(칸 그림 + 그 칸 두더지). 없으면(지진 등) 판 전체
 let target=board,region=null;
 if(Number.isFinite(xFrac)&&Number.isFinite(yFrac)){
  /* V2113 C 사용자: 몰아칠 때 fps 저하 — 때릴 때마다 판·칸 10개 위치를 새로 재던 것(배치 재계산) → 칸 위치를 판 기준 비율로 기억(칸 수·화면 크기 바뀌면 다시) */
  const cells=board.querySelectorAll('.checkerboard-cell');let fc=board._cellFrac;
  if(!fc||fc.n!==cells.length||fc.gen!==shakeRectGen||!fc.list.every(x=>x[0].isConnected)){const r=board.getBoundingClientRect();fc=board._cellFrac={n:cells.length,gen:shakeRectGen,list:[...cells].map(c=>{const b=c.getBoundingClientRect();return [c,(b.left-r.left)/r.width,(b.right-r.left)/r.width,(b.top-r.top)/r.height,(b.bottom-r.top)/r.height]})};}
  const hitCell=fc.list.find(([,l,rr,t,bb])=>xFrac>=l&&xFrac<=rr&&yFrac>=t&&yFrac<=bb),cell=hitCell&&hitCell[0];
  if(cell){target=cell.querySelector('.checkerboard-cell-art')||cell;region=Number(cell.dataset.boardTile??cell.dataset.region)}
 }
 // A hit can arrive after this frame's canvas draw. Queue the restart too.
 boardShakeRequests.set(board,{target,region,startedAt:shakeNow()});return true;
}
function syncBoardShake(){
 for(const [board,{target,region,startedAt}] of boardShakeRequests){
  boardShakes.get(board)?.animation.cancel();
  board.classList.remove('mole-board--shake');
  const k=region!=null?3:1; // V1710 C 사용자: 칸 흔들림 3배
  const animation=target.animate([
   {transform:'translate(0, 0)'},{transform:'translate('+(-4*k)+'px, '+(3*k)+'px)'},
   {transform:'translate('+(3*k)+'px, '+(-2*k)+'px)'},{transform:'translate('+(-2*k)+'px, '+(2*k)+'px)'},
   {transform:'translate(0, 0)'}
  ],{duration:200,easing:'ease-out',fill:'both'});
  // Never let the compositor advance the tiles beyond the canvas frame.
  animation.pause();animation.currentTime=0;
  boardShakes.set(board,{target,region,animation,startedAt});
 }
 boardShakeRequests.clear();
 const now=shakeNow();
 for(const [board,shake] of boardShakes){
  const elapsed=Math.max(0,now-shake.startedAt);
  if(elapsed>=200||!board.isConnected){shake.animation.cancel();boardShakes.delete(board);}
  else shake.animation.currentTime=elapsed;
 }
}
let gridSize=3,feverField=false;
function setGridSize(n){gridSize=n===4?4:3;document.getElementById('game-screen').style.setProperty('--checker-grid',gridSize)}
function setFeverField(value){
 feverField=!!value;if(feverField)askHat?.(7); /* V2350 C 피버 대왕 왕관 */
 if(!feverField)loading?.setObservedFeverBoard?.(null);
 if(!canvas)return;
 canvas.classList.toggle('clay-mole-canvas--field',feverField);
 document.getElementById('game-screen').appendChild(canvas);
}
// Species index is poseIndex %4 in the unchanged spawn scheduler.
const animalVariants=[['rabbit','yellow','#FFCA52'],['tiger','green','#66C884'],['hippo','pink','#EF96B8'],['lion','charcoal','#50545C']].map(([species,id,hex])=>({species,id,hex,color:[1,3,5].map(i=>Math.pow(parseInt(hex.slice(i,i+2),16)/255,2.2)).concat(1)}));
function animalIndex(index){const n=Number.isFinite(index)?Math.trunc(index):0;return ((n%4)+4)%4}
function animalVariant(index){return animalVariants[animalIndex(index)]}
// 색깔 두더지: 몸·발·머리는 같은 색, 주둥이는 같은 색의 연한 톤
const GOLD=[1,.62,.08,1]; /* V1710 C 사용자: 황금 두더지 */
const MULTI_RED=[.78,.07,.05,1]; /* V1714 C 사용자: 2·3·4타 두더지 = 첫 타격(소품 날아감) 뒤부터 빨강 */
function isRed(m){return !!m.multi&&(m.hits||0)>0}
/* V1722 C '순서대로 잡아라': 몸 색 5가지(m.tint = 번호, 없으면 기존 그대로) — order-game.js COLORS 와 같은 순서 */
const ORDER_TINTS=['#E5483F','#4285E8','#FFCA52','#4DBB6E','#9B5FD8'].map(hex=>[1,3,5].map(i=>Math.pow(parseInt(hex.slice(i,i+2),16)/255,2.2)).concat(1));
function hasTint(m){return m.tint!=null&&m.tint>=0}
function isColored(m){return m.kind==='animal'||m.kind==='bomb'||!!m.golden||isRed(m)||hasTint(m)}
function coloredMaterial(m,name){const c=m.golden?GOLD:isRed(m)?MULTI_RED:hasTint(m)?ORDER_TINTS[m.tint]:animalVariant(m.poseIndex).color;if(name==='Clay warm caramel'||name==='Feet cocoa')return c;if(name==='Muzzle peach cream')return [0,1,2].map(k=>c[k]+(1-c[k])*.4).concat(1);return null}
function canRender(m){return m.kind==='mole'||m.kind==='animal'||m.kind==='bomb'}
function isBombCarrier(m){return m.bomb||m.kind==='bomb'}
function smooth(value){const t=Math.max(0,Math.min(1,value));return t*t*(3-2*t)}
const BOMB_WITHDRAW_PART=.22,BOMB_WITHDRAW_DISTANCE=.5;
function exitDepthProgress(m){const from=Math.max(0,Math.min(3.99,m.dyingFrom??0));return Math.max(0,Math.min(1,(m.shownDepth-from)/(4-from)))}
function sinkDepth(m){
 if(m.dying&&isBombCarrier(m)){const from=Math.max(0,Math.min(3.99,m.dyingFrom??0));return from+(4-from)*smooth((exitDepthProgress(m)-BOMB_WITHDRAW_PART)/(1-BOMB_WITHDRAW_PART))}
 if(!m.dying||m.killed)return m.shownDepth;
 const from=Math.max(0,Math.min(3.99,m.dyingFrom??0));
 return from+(4-from)*smooth((m.shownDepth-from)/(4-from));
}
// The tile artwork shakes in its own DOM layer; the world canvas must follow
// the same translation, including its hole-occlusion coordinates.
function boardShakeOffset(board){
 /* V2349 C 사용자(피버 10fps): 안 흔들릴 때도 매 장면 화면 꾸밈을 통째로 다시 계산하게 하던 것 → 흔들리는 동안만 읽음 */
 if(!boardShakes.has(board)&&!board.classList.contains('mole-board--shake'))return [0,0];
 board=boardShakes.get(board)?.target??board;
 const transform=root.getComputedStyle?root.getComputedStyle(board).transform:'none';
 const match=/^matrix(3d)?\(([^)]+)\)$/.exec(transform||'');if(!match)return [0,0];
 const values=match[2].split(',').map(Number),i=match[1]?12:4;
 return [values[i]||0,values[i+1]||0];
}
function withdrawProgress(m,now=clockTime){if(!m.dying)return 0;return isBombCarrier(m)?smooth(exitDepthProgress(m)/BOMB_WITHDRAW_PART):smooth((now-(m._clayExitAt??now))/.035)}
function retreatTranslation(m){return [0,-3.4*sinkDepth(m)/4,-(isBombCarrier(m)?BOMB_WITHDRAW_DISTANCE:.4)*withdrawProgress(m)]}
function tuckArms(runtime,worlds,progress){
 if(!progress)return worlds;
 const posed=worlds.slice();
 for(const suffix of ['L','R']){
  const arm=runtime.model.json.nodes.findIndex(n=>n.name==='UpperArm.'+suffix),hand=runtime.model.json.nodes.findIndex(n=>n.name==='Hand.'+suffix);
  const origin=Array.from(worlds[arm].slice(12,15)),a=Array.from(worlds[hand].slice(12,15)).map((v,i)=>v-origin[i]),b=[(suffix==='L'?-.68:.68)-origin[0],1.02-origin[1],.20-origin[2]];
  const an=Math.hypot(...a),bn=Math.hypot(...b);for(let i=0;i<3;i++){a[i]/=an;b[i]/=bn}
  let q=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0],1+a.reduce((s,v,i)=>s+v*b[i],0)];
  const size=Math.hypot(...q);q=q.map(v=>v/size);
  const turn=R.multiply(R.multiply(R.transform({translation:origin}),R.transform({rotation:R.slerp([0,0,0,1],q,progress)})),R.transform({translation:origin.map(v=>-v)}));
  runtime.model.json.nodes.forEach((node,i)=>{if(new RegExp('^(UpperArm|Forearm|Hand|Finger[123]|Thumb)\\.'+suffix+'$').test(node.name||''))posed[i]=R.multiply(turn,worlds[i])});
 }
 return posed;
}
function clipFor(m,now=clockTime){
 const hitElapsed=now-m._clayHit;
 if(m.dying&&m.killed){const elapsed=Math.max(0,now-(m._clayKilledAt??now));return {clip:'PainHit',time:elapsed+.22,loop:false,handsUp:true,upTime:Math.min(.5,elapsed*3.4)}}
 if(!m.dying&&m._clayBorn!=null&&m._clayRestTime==null){
  const duration=m._clayAppearDuration||.4,age=Math.max(0,now-m._clayBorn);
  if(age<duration)return {clip:'Appear',time:age/duration*.8,loop:false,appearing:true,progress:age/duration};
  m._clayRestTime=m._clayBorn+duration;
  if(isBombCarrier(m))m._clayCarryRate=Math.max(1,1.4/Math.max(.25,(m.remaining??1.6)-.08));
 }
 if(isBombCarrier(m)){
  const rest=m._clayRestTime==null?-1:(now-m._clayRestTime)*(m._clayCarryRate||1);
  if(!m.dying&&rest>=0&&rest<1.4)return {clip:'CarryBounce',time:rest,loop:false};
  return {clip:'CarryIdle',time:now-m._clayBorn,loop:true};
 }
 if(m.dying&&m._clayRestTime!=null&&m._clayExitAt!=null)return {clip:'RimRelease',time:(now-m._clayExitAt)*2,loop:false};
 if(m.hits>0&&hitElapsed<(m.big?.55:1.28))return {clip:'PainHit',time:Math.max(0,hitElapsed)+.22,loop:false};
 if(m._clayRestTime!=null){
  const rest=now-m._clayRestTime;
  if(rest<.22)return {clip:'RimSettle',time:rest/.22*.6,loop:false};
  return {clip:'RimIdle',time:rest-.22,loop:true};
 }
 return {clip:'Idle',time:now-m._clayBorn,loop:true};
}
/* V1727 C 사용자: 폭탄 든 두더지 = 두 팔·폭탄을 어깨 기준으로 들어 올려 손이 폭탄 아래 양옆을 잡게(테두리에 묻히지 않게) + 폭탄이 손 위에서 통통 튐(받을 때 손 살짝 내려감). 모든 게임 공통 */
const BOMB_LIFT=22*Math.PI/180,BOMB_HAND_TILT=30*Math.PI/180,BOMB_HOP=.22,BOMB_HOP_SEC=.5;
function liftBomb(runtime,moving,rest){
 const nodes=runtime.model.json.nodes;
 if(!runtime._bombLift){const f=n=>nodes.findIndex(x=>x.name===n);runtime._bombLift={l:f('UpperArm.L'),r:f('UpperArm.R'),bomb:f('BombCarry'),arms:nodes.map(n=>/^(UpperArm|Forearm|Hand|Finger[123]|Thumb)\./.test(n.name||''))}}
 const L=runtime._bombLift;if(L.l<0||L.r<0||L.bomb<0)return moving;
 const ramp=smooth(rest/.25),a=-BOMB_LIFT*ramp,P=[0,1,2].map(k=>(moving[L.l][12+k]+moving[L.r][12+k])/2);
 const phase=(rest%BOMB_HOP_SEC)/BOMB_HOP_SEC,s=Math.sin(Math.PI*phase),hop=s*BOMB_HOP*ramp,dip=-.05*ramp*Math.pow(1-s,4);
 const lift=R.multiply(R.multiply(R.transform({translation:P}),R.transform({rotation:[Math.sin(a/2),0,0,Math.cos(a/2)]})),R.transform({translation:P.map(v=>-v)}));
 const hands=R.multiply(R.transform({translation:[0,dip,0]}),lift),bomb=R.multiply(R.transform({translation:[0,hop,0]}),lift);
 const out=moving.map((matrix,i)=>i===L.bomb?R.multiply(bomb,matrix):L.arms[i]?R.multiply(hands,matrix):matrix);
 // 손바닥을 폭탄 둥근 면에 맞게 안쪽으로 기울임(손목 기준, 앞뒤 축 회전)
 for(const [side,sign] of [['L',-1],['R',1]]){
  const hi=nodes.findIndex(n=>n.name==='Hand.'+side);if(hi<0)continue;
  const H=[out[hi][12],out[hi][13],out[hi][14]],b=sign*BOMB_HAND_TILT*ramp;
  const tilt=R.multiply(R.multiply(R.transform({translation:H}),R.transform({rotation:[0,0,Math.sin(b/2),Math.cos(b/2)]})),R.transform({translation:H.map(v=>-v)}));
  nodes.forEach((n,i)=>{if(new RegExp('^(Hand|Finger[123]|Thumb)\\.'+side).test(n.name||''))out[i]=R.multiply(tilt,out[i])});
 }
 // V1727 C 사용자: 놀란 눈 = 눈썹 위로(흰자위·눈동자는 'Surprise ' 부품)
 for(const side of ['L','R']){
  const bi=nodes.findIndex(n=>n.name==='Brow.'+side);
  /* V1727 C 사용자: 눈썹 실룩실룩(좌우 엇갈려 위아래로) */
  if(bi>=0)out[bi]=R.multiply(R.transform({translation:[0,(.07+.06*Math.abs(Math.sin(rest*9+(side==='L'?0:1.3))))*ramp,0]}),out[bi]);
 }
 return out;
}
/* V1727 C 사용자: 폭탄 든 두더지 = 원래 검은 눈은 숨기고 흰자위 놀란 눈('Surprise ' 부품)만 */
function poseFor(runtime,m,motion,now=clockTime){
 const out=poseForBase(runtime,m,motion,now);
 if(!isBombCarrier(m)||m.dying&&m.killed)return out;
 runtime.model.json.nodes.forEach((n,i)=>{if(/^Eye.[LR]$/.test(n.name||'')){const E=[out[i][12],out[i][13],out[i][14]];out[i]=R.multiply(R.multiply(R.transform({translation:E,scale:[.001,.001,.001]}),R.transform({translation:E.map(v=>-v)})),out[i])}});
 return out;
}
function poseForBase(runtime,m,motion,now=clockTime){
 const expression=AP.face(runtime,m.kind!=='mole'||isBombCarrier(m)||/^(PainHit|Hit)$/.test(motion.clip)||!!m._face&&/^(wow|doubt|flinch|calm)$/.test(m._face.name)/* 웃는 눈과 뜬 눈이 번갈아 */); /* V1727 C 사용자: 폭탄 든 두더지 = 놀란 눈(뜬 눈) */
 const moving=AP.pose(runtime,motion.clip,Math.max(0,motion.time),motion.loop,expression,now,m._appearance||'mohawk');
 if(motion.appearing){
  const wave=Math.sin(Math.PI*motion.progress),body=runtime.model.json.nodes.findIndex(n=>n.name==='Body');
  const arms=R.pose(runtime,isBombCarrier(m)?'CarryIdle':'ArmsUp',isBombCarrier(m)?now-m._clayBorn:.6*wave,false);
  const delta=R.multiply(moving[body],R.inverse(arms[body]));
  const posed=moving.map((matrix,i)=>/^(UpperArm|Forearm|Hand|Finger[123]|Thumb)\.|^BombCarry$/.test(runtime.model.json.nodes[i].name||'')?R.multiply(delta,arms[i]):matrix);
  if(isBombCarrier(m)){
   const index=runtime.model.json.nodes.findIndex(n=>n.name==='BombCarry');
   if(index>=0){const rigid=new Float32Array(posed[index]);for(let c=0;c<3;c++){const size=Math.hypot(rigid[c*4],rigid[c*4+1],rigid[c*4+2])||1;for(let r=0;r<3;r++)rigid[c*4+r]/=size}posed[index]=rigid}
  }
  for(const suffix of ['L','R']){
   const index=runtime.model.json.nodes.findIndex(n=>n.name==='Foot.'+suffix);if(index<0)continue;
   const angle=85*Math.PI/180*wave,turn=R.transform({rotation:[Math.sin(angle/2),0,0,Math.cos(angle/2)]});
   const correction=R.multiply(R.multiply(moving[index],turn),R.inverse(moving[index]));
   runtime.model.json.nodes.forEach((n,i)=>{if(n.name==='Foot.'+suffix||new RegExp('^Toe.*\\.'+suffix+'$').test(n.name||''))posed[i]=R.multiply(correction,moving[i])});
  }
  return posed;
 }
 if(motion.handsUp){
  const raised=R.pose(runtime,'ArmsUp',motion.upTime,false),body=runtime.model.json.nodes.findIndex(n=>n.name==='Body'),delta=R.multiply(moving[body],R.inverse(raised[body]));
  const hit=moving.map((matrix,i)=>/^(UpperArm|Forearm|Hand|Finger[123]|Thumb)\./.test(runtime.model.json.nodes[i].name||'')?R.multiply(delta,raised[i]):matrix);
  return m.dying?tuckArms(runtime,hit,withdrawProgress(m,now)):hit;
 }
 if(isBombCarrier(m)&&!m.dying&&m._clayRestTime!=null)return liftBomb(runtime,moving,now-m._clayRestTime);
 if(!motion.clip.startsWith('Rim'))return m.dying&&!m.killed&&!isBombCarrier(m)?tuckArms(runtime,moving,withdrawProgress(m,now)):moving;
 // Rim motions own the arms only. Every body/head/helmet transform stays on
 // the original approved Idle animation, rather than moving the whole actor.
 const original=AP.pose(runtime,'Idle',Math.max(0,now-m._clayBorn),true,expression,now,m._appearance||'mohawk');
 const resting=original.map((matrix,i)=>/^(UpperArm|Forearm|Hand|Finger[123]|Thumb)\./.test(runtime.model.json.nodes[i].name||'')?moving[i]:matrix);
 return m.dying&&!m.killed?tuckArms(runtime,resting,withdrawProgress(m,now)):resting;
}
// V2298 C 사용자: 도둑 복면에 눈썹·콧등 자국(잔상)이 찍혀 보이던 것 — 빛 방향을 매끈한 타원 공 모양으로
function roundNormals(p){
 const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<p.length;i++){const k=i%3;lo[k]=Math.min(lo[k],p[i]);hi[k]=Math.max(hi[k],p[i]);}
 const out=new Float32Array(p.length);for(let i=0;i<p.length;i+=3){const v=[0,1,2].map(k=>(p[i+k]-(lo[k]+hi[k])/2)/((hi[k]-lo[k])/2)**2),l=Math.hypot(...v)||1;for(let k=0;k<3;k++)out[i+k]=v[k]/l;}return out;
}
/* V2298 C 사용자: "표정이 좀비 같다" → 원래 동작 위에 얹는 살아 있는 얼굴: 눈 깜빡임, 두리번거리는 눈동자, 눈썹·입·고갯짓.
   올라오면 깜짝 → 의심·썩소·활짝이 번갈아 → 들어가기 전 놀리는 웃음. 옆 두더지가 맞으면 움찔하고 그쪽을 봄 */
const MOODS={calm:{},wow:{eye:1.28,brow:1.1,jaw:.9},doubt:{eye:.58,brow:-.45,tilt:.10,lop:.7},smirk:{eye:.86,brow:.25,lop:1,smile:.9,tilt:-.08},grin:{eye:.92,brow:.8,smile:1.3,jaw:.75,bob:1},flinch:{eye:1.34,brow:1.25,jaw:.6,smile:-.6,duck:1}};
const LOOKS=[[-1,.1],[1,.1],[0,.75],[-.75,.5],[.75,.5],[0,0],[-1,-.3],[1,-.3]];
function faceRig(act){
 if(act.face)return act.face;const N=act.model.json.nodes,find=re=>N.map((n,i)=>re.test(n.name||'')?i:-1).filter(i=>i>=0),head=N.findIndex(n=>n.name==='Head'),under=new Set([head]);
 for(let go=true;go;){go=false;N.forEach((n,i)=>{if(under.has(i))for(const c of n.children||[])if(!under.has(c)){under.add(c);go=true;}});}
 const box=i=>{const g=N[i].mesh===undefined?null:act.model.json.meshes[N[i].mesh].primitives[0];if(!g)return null;const p=R.accessor(act.model,g.attributes.POSITION),lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let k=0;k<p.length;k++){const q=k%3;lo[q]=Math.min(lo[q],p[k]);hi[q]=Math.max(hi[q],p[k]);}return{c:lo.map((v,k)=>(v+hi[k])/2),lo,hi};};
 const eyes=['1','-1'].map(s=>{const w=find(new RegExp('^(Dazed ivory|Sharp focused ivory|Surprise ivory) eye '+s+'$'))[0];return w===undefined?null:{white:w,box:box(w),balls:find(new RegExp('^(Round pupil|Spiral pupil|Surprise pupil|Eye highlight) '+s+'$')),lids:find(new RegExp('^Angry upper eyelid '+s+'$'))};}).filter(Boolean);
 return act.face={box,head,under:[...under],eyes,dots:['L','R'].map(s=>N.findIndex(n=>n.name==='Eye.'+s)).filter(i=>i>=0),happy:['L','R'].map(s=>N.findIndex(n=>n.name==='HappyEye.'+s)).filter(i=>i>=0),
  brows:[find(/^(Brow\.L|Angry brow)$/),find(/^(Brow\.R|Angry brow\.001)$/)],strip:find(/^(ForeheadBrowRig|BrowSurface\.)/),jaw:find(/^(Jaw|Tongue|MouthLower)$/),corners:['L','R'].map(s=>N.findIndex(n=>n.name==='MouthCorner.'+s))};
}
function mood(m,x,y,resting){
 const f=m._face??={at:clockTime,next:0,look:0,gx:0,gy:0,tx:0,ty:0,blink:clockTime+.5+Math.random(),v:{eye:1,brow:0,jaw:0,smile:0,lop:0,tilt:0,bob:0,duck:0},side:Math.random()<.5?-1:1,name:'wow'},dt=Math.min(.05,Math.max(0,clockTime-f.at));f.at=clockTime;
 const near=resting&&hits.find(h=>clockTime-h[2]<.55&&Math.hypot(h[0]-x,h[1]-y)>.05);
 if(near){f.name='flinch';f.next=clockTime+.18;const l=Math.hypot(near[0]-x,near[1]-y)||1;f.tx=(near[0]-x)/l;f.ty=-(near[1]-y)/l;f.look=clockTime+.35;}
 else if(!resting){f.name='wow';f.next=clockTime+.32;f.tx=0;f.ty=.2;}
 else if(m.remaining<.62&&!m.dying){f.name='grin';f.next=clockTime+1;}
 else if(clockTime>f.next){const L=['doubt','smirk','grin','calm','wow','smirk'].filter(n=>n!==f.name);f.name=L[Math.random()*L.length|0];f.next=clockTime+.55+Math.random()*.6;f.side=Math.random()<.5?-1:1;}
 if(clockTime>f.look){[f.tx,f.ty]=LOOKS[Math.random()*LOOKS.length|0];f.look=clockTime+.28+Math.random()*.6;}
 if(clockTime>f.blink+.15)f.blink=clockTime+(Math.random()<.22?.12:.8+Math.random()*1.5);
 const k=1-Math.exp(-dt*16),g=1-Math.exp(-dt*26),goal=MOODS[f.name];for(const n in f.v)f.v[n]+=((goal[n]??(n==='eye'?1:0))-f.v[n])*k;f.gx+=(f.tx-f.gx)*g;f.gy+=(f.ty-f.gy)*g;
 f.shut=Math.max(0,1-Math.abs(clockTime-f.blink-.07)/.07);return f;
}
function livenFace(act,worlds,m,x,y,resting){
 const r=faceRig(act),f=mood(m,x,y,resting),v=f.v,H=worlds[r.head];if(!H)return worlds;const out=worlds.slice(),len=k=>Math.hypot(H[k],H[k+1],H[k+2])||1,X=[0,1,2].map(k=>H[k]/len(0)),Y=[4,5,6].map(k=>H[k]/len(4)),U=len(4)*FACE_UNIT;
 // 머리 방향 기준으로 옮기고 늘이기: c 중심, s 세로 배율, (a,b) 옆·위로 이동
 const warp=(list,c,s,a,b,w=1)=>{const T=new Float32Array(16);for(let i=0;i<3;i++){for(let j=0;j<3;j++)T[j*4+i]=(i===j?1:0)+(s-1)*Y[i]*Y[j]+(w-1)*X[i]*X[j];}const cy=c[0]*Y[0]+c[1]*Y[1]+c[2]*Y[2],cx=c[0]*X[0]+c[1]*X[1]+c[2]*X[2];for(let i=0;i<3;i++)T[12+i]=-(s-1)*cy*Y[i]-(w-1)*cx*X[i]+a*X[i]+b*Y[i];T[15]=1;for(const i of list)if(out[i])out[i]=R.multiply(T,out[i]);};
 const at=i=>[out[i][12],out[i][13],out[i][14]],calm=m._behavior==='drink'?.45:1;
 for(const e of r.eyes){const c=e.box?R.point(out[e.white],e.box.c):at(e.white),open=Math.max(.07,v.eye*(1-f.shut));const big=m._behavior==='drink'?1.5:1.12;for(const i of e.balls){const q=e.box&&act.model.json.nodes[i].mesh!==undefined?R.point(out[i],(r.ballBox??={})[i]??=r.box(i).c):at(i);warp([i],q,big,f.gx*U*.30,f.gy*U*.24,big);}warp([e.white,...e.balls],c,open,0,0,1+(v.eye-1)*.45);}
 for(const i of r.dots)warp([i],at(i),Math.max(.12,v.eye*(1-f.shut)),f.gx*U*.22,f.gy*U*.18);
 r.brows.forEach((L,k)=>{const s=k?-1:1,up=(v.brow*.55+v.lop*(s===f.side?.75:-.35))*U*.55;for(const i of L)warp([i],at(i),1,0,up);});
 warp(r.strip,[0,0,0],1,0,v.brow*U*.22);
 warp(r.jaw,[0,0,0],1,0,-v.jaw*U*.42*calm);r.corners.forEach((i,k)=>{if(i>=0)warp([i],[0,0,0],1,(k?-1:1)*v.smile*U*.30*calm,(v.smile*.42+(k?-1:1)*f.side*v.lop*.25)*U*calm);});
 // 고갯짓: 머리째 갸웃·끄덕·움찔
 const a=(v.tilt*f.side+.05*v.bob*Math.sin(clockTime*15))*calm,h=at(r.head),down=-v.duck*U*.7+Math.abs(Math.sin(clockTime*11))*v.bob*U*.32,Z=[X[1]*Y[2]-X[2]*Y[1],X[2]*Y[0]-X[0]*Y[2],X[0]*Y[1]-X[1]*Y[0]],q=Math.sin(a/2),D=R.multiply(R.transform({translation:[h[0]+Y[0]*down*calm,h[1]+Y[1]*down*calm,h[2]+Y[2]*down*calm],rotation:[Z[0]*q,Z[1]*q,Z[2]*q,Math.cos(a/2)]}),R.transform({translation:h.map(n=>-n)}));
 for(const i of r.under)if(out[i])out[i]=R.multiply(D,out[i]);
 return out;
}
function skipOutline(materialName,nodeName){
 return OUTLINE_DETAIL_MATERIAL.test(materialName)||materialName.startsWith('Carry bomb ')||
  PROP_RE.test(nodeName)||MASK_RE.test(nodeName)&&!/^(Thief mask|Mask neck)/.test(nodeName)||nodeName.startsWith('Surprise ');
}
function outlineFaceJoints(runtime,model){
 return runtime.skins.map(skeleton=>{
  const face=new Uint32Array(2);
  skeleton.joints.forEach((node,index)=>{
   if(index<64&&OUTLINE_DETAIL_BONE.test(model.json.nodes[node].name||''))face[index>>5]|=1<<(index&31);
  });
  return face;
 });
}
let litSlots=0,badSlots=0; // 외곽선 알림: 금색(칠 것)·빨강(치지 말 것), 자리마다 1칸
function createOutlinePass(gl,shader,opaque=false,msaa=false){
 // Write the silhouette alongside the normal color without drawing the moles twice.
 // The mask's second channel identifies the source hole.
 const vertex=shader(gl.VERTEX_SHADER,`#version 300 es
 void main(){
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(p*2.-1.,0.,1.);
 }`);
 const fragment=shader(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;
 precision highp int;
 uniform sampler2D uScene,uMask,uRim;
 uniform vec4 uBounds;
 uniform vec2 uHoles[32];
 uniform vec2 uSize,uRimSize;
 uniform float uRadius;
 uniform bool uUseRim,uOpaque,uOrder;
 uniform highp int uLit,uBad;
 out vec4 color;
 float edgeSample(vec2 samplePx,vec2 targetPx,float side){
  if(any(lessThan(samplePx,vec2(0.)))||any(greaterThanEqual(samplePx,uSize)))return 0.;
  // V2196 C 사용자: 테두리 깔끔하게 — 윤곽을 부드럽게 읽어 계단·점선 없앰
  float cover=smoothstep(.1,.9,texture(uMask,samplePx/uSize).r);
  if(cover<=0.||!uUseRim)return cover;
  vec2 mask=texelFetch(uMask,ivec2(floor(samplePx)),0).rg;
  if(mask.r<.25)return 0.;
  float code=mask.g*31.875/mask.r;
  int hole=int(floor(code));
  if(hole<0||hole>=32)return 0.;
  vec2 delta=targetPx-uHoles[hole];
  // V2196 C 사용자: 구멍 안쪽 몸도 테두리 — 선은 구멍 입구 안에서만, 입구 선에서 끊김
  if(fract(code)>.625){
   vec2 radius=vec2(135./418.*uRimSize.x,58./494.*uRimSize.y);
   vec2 hd=delta/radius;
   float aa=2./min(radius.x,radius.y);
   // V2198 C 사용자: 입구 둘레 노이즈 — 입구 경계는 흐리지 않고 안쪽에서 딱 끊음
   cover*=1.-step(1.-aa,dot(hd,hd));
  }
  vec2 rimUV=vec2(.5,278./494.)+delta/vec2(uRimSize.x,-uRimSize.y);
  // Cell artwork varies slightly. Extend protection toward the opening so
  // the shared floor mask covers the first bright pixels of every front lip.
  rimUV.y+=6./494.;
  if(rimUV.x>=0.&&rimUV.x<=1.&&rimUV.y>=0.){
   float protectedLip=texture(uRim,rimUV).a;
   // V2198 C 사용자: 손 아래 몸 테두리 없음 — 턱 위에서도 몸 옆선(가로로 찾은 윤곽)은 그림, 앞턱에 가려진 가로 경계만 지움
   return cover*(1.-smoothstep(.03,.65,protectedLip)*side);
  }
  return cover;
 }
 void main(){
  vec2 pixel=gl_FragCoord.xy;
  vec4 scene=texelFetch(uScene,ivec2(pixel),0);
  vec3 ink=vec3(.085,.053,.037);
  // V2201 C 사용자: 코덱스 방식 유지, 두더지팡 게임판은 보이는 두더지 모양 '안쪽' 가장자리에 선 —
  // 선이 항상 두더지 위에만 그려져 링·턱에 번지지 않고, 링에 가려지는 경계에도 자동으로 생김
  if(uUseRim){
   float inner=0.;
   vec2 own=texelFetch(uMask,ivec2(pixel),0).rg;
   // V2200 C 사용자: 손톱도 몸, 손가락 선과 자연스럽게 이어지게 — 같은 안쪽 선, 가는 손톱은 절반 굵기
   // V2296 C 사용자: 링 대신 두더지 외곽선 색으로 칠 두더지 알림(uLit = 자리마다 1칸)
   int seat=own.r>.01?clamp(int(own.g*31.875/own.r),0,30):0;bool bad=own.r>.01&&((uBad>>seat)&1)==1,lit=bad||own.r>.01&&((uLit>>seat)&1)==1;if(lit)ink=bad?vec3(1.,.13,.16):vec3(1.,.80,.16);
   bool claw=own.r>.01&&fract(own.g*31.875/own.r)<.3;
   float reach=claw?uRadius*(lit?.75:.5):uRadius*(lit?1.55:1.);
   if(scene.a>.01&&own.r>.01&&all(greaterThanEqual(pixel,uBounds.xy))&&all(lessThanEqual(pixel,uBounds.zw))){
    for(int i=0;i<16;i++){
     float a=float(i)*.39269908;
     vec2 p=pixel+vec2(cos(a),sin(a))*reach;
     vec2 q=p-.5,fq=fract(q);ivec2 c=ivec2(floor(q)),mx=ivec2(uSize)-1;float near=mix(mix(texelFetch(uScene,clamp(c,ivec2(0),mx),0).a,texelFetch(uScene,clamp(c+ivec2(1,0),ivec2(0),mx),0).a,fq.x),mix(texelFetch(uScene,clamp(c+ivec2(0,1),ivec2(0),mx),0).a,texelFetch(uScene,clamp(c+ivec2(1,1),ivec2(0),mx),0).a,fq.x),fq.y);
     inner=max(inner,1.-smoothstep(.2,.8,near));
     if(inner>=1.)break;
    }
   }
   color=vec4(mix(scene.rgb,ink*scene.a,inner*.94),scene.a);
   return;
  }
  float edge=0.;
  vec4 ownMask=texelFetch(uMask,ivec2(pixel),0);
  float coverage=uOpaque?ownMask.g:scene.a;
  // V2207 C 사용자(팡팡캐논): 앞뒤 순서 — 두더지가 아닌 물체 위라도, 그 물체가 두더지와 같거나 뒤에 있으면 선을 그림
  bool ordered=uOpaque&&uOrder&&ownMask.r<.5&&ownMask.g>0.;
  if((coverage<.995||ordered)&&all(greaterThanEqual(pixel,uBounds.xy))&&all(lessThanEqual(pixel,uBounds.zw))){
   // V2196 C: 8방향 → 16방향(비스듬한 곳 점선 방지)
   for(int i=0;i<16;i++){
    float a=float(i)*.39269908;
    vec2 dir=vec2(cos(a),sin(a));
    vec2 sp=pixel+dir*uRadius;
    float e=edgeSample(sp,pixel,smoothstep(.15,.4,abs(dir.y)));
    if(ordered&&e>0.){vec4 m=texelFetch(uMask,ivec2(clamp(floor(sp),vec2(0.),uSize-1.)),0);if(m.r>.5&&ownMask.b>m.b+.002)e=0.;}
    edge=max(edge,e);
    if(edge>=1.)break;
   }
   if(ordered&&edge>0.)coverage=0.;
  }
  float alpha=edge*(1.-coverage)*.94;
  color=uOpaque?vec4(mix(scene.rgb,ink,alpha),scene.a+alpha*(1.-scene.a)):
   scene+vec4(ink*alpha,alpha);
 }`);
 const program=gl.createProgram();
 gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);
 gl.deleteShader(vertex);gl.deleteShader(fragment);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
  const message=gl.getProgramInfoLog(program);gl.deleteProgram(program);throw Error(message);
 }
 const u=Object.fromEntries(['Scene','Mask','Rim','Bounds','Holes','Size','RimSize','Radius','UseRim','Opaque','Order','Lit','Bad'].map(name=>[name,gl.getUniformLocation(program,'u'+name+(name==='Holes'?'[0]':''))]));
 const framebuffer=gl.createFramebuffer(),scene=gl.createTexture(),mask=gl.createTexture(),depth=gl.createRenderbuffer();
 let width=0,height=0,failed=false;
 // V2196 C 사용자: 리듬팡 진입 두더지 가장자리 계단 현상 → 계단 방지(여러 점 샘플) 화면에 그린 뒤 합침
 let samples=msaa?Math.min(4,gl.getParameter(gl.MAX_SAMPLES)|0):0;
 const ms=samples>1?{fbo:gl.createFramebuffer(),color:gl.createRenderbuffer(),mask:gl.createRenderbuffer(),depth:gl.createRenderbuffer()}:null;
 function disposeMs(){if(!ms)return;gl.deleteFramebuffer(ms.fbo);gl.deleteRenderbuffer(ms.color);gl.deleteRenderbuffer(ms.mask);gl.deleteRenderbuffer(ms.depth);samples=0;}
 function dispose(){gl.deleteFramebuffer(framebuffer);gl.deleteTexture(scene);gl.deleteTexture(mask);gl.deleteRenderbuffer(depth);gl.deleteProgram(program);if(samples>1)disposeMs();}
 function prepare(w,h){
  if(failed)return null;
  if(width===w&&height===h)return samples>1?ms.fbo:framebuffer;
  gl.activeTexture(gl.TEXTURE0);
  for(const [texture,internal,format] of [[scene,gl.RGBA8,gl.RGBA],[mask,gl.RGBA8,gl.RGBA]]){/* V2207 C: 셋째 칸 = 팡팡캐논 앞뒤 순서 */
   gl.bindTexture(gl.TEXTURE_2D,texture);
   gl.texImage2D(gl.TEXTURE_2D,0,internal,w,h,0,format,gl.UNSIGNED_BYTE,null);
   const filter=texture===mask?gl.LINEAR:gl.NEAREST;
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  }
  gl.bindTexture(gl.TEXTURE_2D,null);
  gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH24_STENCIL8,w,h);
  gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,scene,0);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,mask,0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_STENCIL_ATTACHMENT,gl.RENDERBUFFER,depth);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
  const complete=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindRenderbuffer(gl.RENDERBUFFER,null);
  if(!complete){failed=true;dispose();return null;}
  if(samples>1){
   for(const [buffer,format] of [[ms.color,gl.RGBA8],[ms.mask,gl.RGBA8],[ms.depth,gl.DEPTH24_STENCIL8]]){
    gl.bindRenderbuffer(gl.RENDERBUFFER,buffer);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,format,w,h);
   }
   gl.bindFramebuffer(gl.FRAMEBUFFER,ms.fbo);
   gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,ms.color);
   gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.RENDERBUFFER,ms.mask);
   gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_STENCIL_ATTACHMENT,gl.RENDERBUFFER,ms.depth);
   gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
   const ready=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindRenderbuffer(gl.RENDERBUFFER,null);
   if(!ready)disposeMs();
  }
  width=w;height=h;return samples>1?ms.fbo:framebuffer;
 }
 function present(holes,bounds,rimWidth,rimHeight,radius,order=false){
  gl.invalidateFramebuffer(gl.FRAMEBUFFER,[gl.DEPTH_ATTACHMENT,gl.STENCIL_ATTACHMENT]);
  gl.disable(gl.SCISSOR_TEST);
  if(samples>1){
   // 여러 점 샘플 화면 → 보통 화면(그림·윤곽 두 장)으로 합침
   gl.bindFramebuffer(gl.READ_FRAMEBUFFER,ms.fbo);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,framebuffer);
   gl.readBuffer(gl.COLOR_ATTACHMENT0);gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.NONE]);
   gl.blitFramebuffer(0,0,width,height,0,0,width,height,gl.COLOR_BUFFER_BIT,gl.NEAREST);
   gl.readBuffer(gl.COLOR_ATTACHMENT1);gl.drawBuffers([gl.NONE,gl.COLOR_ATTACHMENT1]);
   gl.blitFramebuffer(0,0,width,height,0,0,width,height,gl.COLOR_BUFFER_BIT,gl.NEAREST);
   gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);gl.readBuffer(gl.COLOR_ATTACHMENT0);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  gl.viewport(0,0,width,height);gl.disable(gl.DEPTH_TEST);gl.disable(gl.STENCIL_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);
  gl.useProgram(program);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,scene);gl.uniform1i(u.Scene,0);
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,mask);gl.uniform1i(u.Mask,1);
  gl.uniform1i(u.UseRim,!!holes);gl.uniform1i(u.Opaque,opaque);gl.uniform1i(u.Order,order);gl.uniform1i(u.Lit,holes?litSlots:0);gl.uniform1i(u.Bad,holes?badSlots:0);gl.uniform1i(u.Rim,holes?2:0);
  if(holes)gl.uniform2fv(u.Holes,holes);
  gl.uniform4fv(u.Bounds,bounds);
  gl.uniform2f(u.Size,width,height);gl.uniform2f(u.RimSize,rimWidth,rimHeight);gl.uniform1f(u.Radius,radius);
  gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3);
  gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null);
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);
 }
 return {prepare,present,dispose:()=>{if(!failed)dispose();}};
}

async function initialize(canvas,job){
 const {gl,controller:{signal}}=job;
 const board=document.getElementById('mole-board');
 const response=await fetch(LITE+'mole-v2290.glb',{signal}) /* V1727 C: 폭탄 든 두더지 놀란 눈 부품 추가 */;if(!response.ok)throw Error('Mole model load failed');const perm=await fetch(LITE+'perm-v2290.glb',{signal}).then(r=>r.ok?r.arrayBuffer():null).then(b=>b&&R.parseGLB(b)).catch(()=>null),model=AP.permHair(await AP.prepare(R.parseGLB(await response.arrayBuffer()),AP.styles,LITE_HAIR),perm) /* V1855 C 사용자: 두더지팡 파마 두더지 = 새 파마머리 */,runtime=R.prepare(model),draws=[];let estimatedGpuBytes=0;
 signal.throwIfAborted();
 // 나쁜 두더지 모델은 관절 54개 → 셰이더 배열을 54로(54*4+14+24=254 ≤ WebGL2 최소 256)
 const joints=Math.max(54,...runtime.skins.map(s=>s.joints.length));if(joints*4+Math.ceil(joints/4)+26>gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS))throw Error('이 기기의 관절 셰이더 용량을 초과합니다.');
 const vs=`#version 300 es
precision highp float;in vec3 aPosition;in vec4 aColor;in vec3 aNormal;in vec2 aUV;in vec4 aJoints;in vec4 aWeights;uniform vec2 uOffset,uViewportY;uniform float uOutline;uniform mat4 uModel,uVP,uJoints[${joints}];uniform vec4 uRimJoint[${Math.ceil(joints/4)}];uniform bool uSkinned;uniform highp int uMaskPart;uniform highp uvec2 uFaceJoints;out vec4 vColor;out float vOverRim,vDetail;out vec3 vPosition,vNormal;out vec2 vUV;float rimFlag(float j){int i=int(j);return uRimJoint[i/4][i%4];}/* V2299 C 모자 움직임(uOutline<0 = 모자, 값은 시간 — 휴대폰 셰이더 한도 때문에 칸을 새로 안 씀) */
vec3 hatMove(vec3 q,inout vec3 n){float t=-uOutline,f=aJoints.w;vec3 c=aJoints.xyz;int k=int(aWeights.x+.5);
if(k==1){float h=max(0.,(q.y-.95)*2.),w=h*h;q+=vec3(w*(.05*sin(t*7.-q.y*8.)+.03*sin(t*13.-q.y*15.)),h*(.05*sin(t*9.+q.x*14.)+.03*sin(t*15.+q.z*17.)),w*.04*sin(t*6.-q.y*7.));}
else if(k==2){float u=min(fract(t*.75+f)/.7,1.),a=t*7.+f*20.,z=smoothstep(0.,.12,u)*(1.-smoothstep(.86,1.,u));vec3 d=q-c;d.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*d.xy;q=c+d*z+vec3(c.x*1.1*u,1.5*u*(1.-u)-.1*u,c.z*1.1*u);}
else if(k==3)q.y+=.022*max(0.,q.y-1.08)*4.*sin(t*11.+q.x*17.+q.z*13.);
else if(k==4){float a=6.2832*smoothstep(0.,.32,fract(t/2.8)),s=sin(a);vec3 d=q-c;mat2 r=mat2(cos(a),-s,s,cos(a));d.xz=r*d.xz;n.xz=r*n.xz;q=c+d+vec3(0.,0.,.08*abs(s));}
else if(k==5||k==6){float y=k==5?c.y:q.y,u=fract(t/1.4);if(k==5)q.y+=.1*max(0.,sin(u*9.))*(u<.35?1.:0.)+.05*max(0.,sin((u-.35)*14.))*(u>.35&&u<.575?1.:0.);q.x+=max(0.,y-.95)*.13*sin(t*4.5);}
else if(k==7){float b=t/1.2,i=floor(b),m=smoothstep(0.,.16,b-i);vec2 g=vec2(12.9898,78.233),e=mix(fract(sin((i-1.)*g)*43758.5),fract(sin(i*g)*43758.5),m)*2.-1.;q.xy+=e*vec2(.036,.032);}
else if(k==8){float u=fract(t/4.4),d=smoothstep(.58,.64,u)-smoothstep(.82,.87,u);q.x+=max(0.,q.y-1.42)*.3*sin(t*5.);q.y+=-.5*d+.03*abs(sin(t*5.))*(1.-d);}
else if(k==9){float a=t*1.5,z=max(0.,sin(6.2832*(t*.55+f)));vec3 d=q-c;d.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*d.xy;q=c+d*z;}
else if(k==10)q=c+(q-c)*(1.+.16*max(0.,sin(t*4.)));
return q;}
void main(){vec3 at=aPosition,an=aNormal;if(uOutline<0.)at=hatMove(at,an);mat4 s=mat4(1.0);if(uSkinned)s=aWeights.x*uJoints[int(aJoints.x)]+aWeights.y*uJoints[int(aJoints.y)]+aWeights.z*uJoints[int(aJoints.z)]+aWeights.w*uJoints[int(aJoints.w)];vOverRim=uSkinned?aWeights.x*rimFlag(aJoints.x)+aWeights.y*rimFlag(aJoints.y)+aWeights.z*rimFlag(aJoints.z)+aWeights.w*rimFlag(aJoints.w):0.0;vDetail=0.;if(uSkinned&&uMaskPart>0){for(int i=0;i<4;i++){uint j=uint(aJoints[i]);vDetail+=float((uFaceJoints[int(j>>5u)]>>(j&31u))&1u)*aWeights[i];}}vec4 p=uModel*s*vec4(at,1.0);p.xyz+=normalize(mat3(uModel)*mat3(s)*an)*max(uOutline,0.);vPosition=p.xyz;vNormal=mat3(uModel)*mat3(s)*an;vUV=aUV;vColor=aColor;gl_Position=uVP*p;gl_Position.xy+=uOffset*gl_Position.w;gl_Position.y=gl_Position.y*uViewportY.x+uViewportY.y*gl_Position.w;}`;
 const fs=`#version 300 es
precision highp float;in vec4 vColor;in float vOverRim,vDetail;in vec3 vPosition,vNormal;in vec2 vUV;uniform vec4 uHole;uniform vec4 uColor;uniform sampler2D uBase,uNormal,uRim;uniform float uRimWidth,uRimHeight;uniform bool uHasBase,uHasNormal,uJump,uCarrying,uOutlinePass,uForegroundProp,uEntering,uWithdrawing;uniform float uNormalScale,uFlash,uRoughness;uniform vec3 uHitLight;uniform vec3 uEye;layout(location=0) out vec4 color;layout(location=1) out vec4 moleMask;uniform highp int uMaskPart;uniform int uOutlineSlot;uniform bool uClaw;int clipType;void paintMole(){vec2 hd=(gl_FragCoord.xy-uHole.xy)/uHole.zw;bool overRim=(!uEntering&&!uWithdrawing&&vOverRim>.5&&vPosition.y>(uCarrying?.55:1.10))||(uJump&&vPosition.y>1.0);float visibility=1.0;float hd2=dot(hd,hd);bool rimClips=!uForegroundProp&&!overRim;bool ellipseClips=rimClips&&(uEntering||vPosition.y<1.0||gl_FragCoord.y<uHole.y);clipType=ellipseClips?2:rimClips?1:0;if(ellipseClips){float aa=max(fwidth(hd2),.001);visibility*=1.0-smoothstep(1.0-aa,1.0+aa,hd2);}vec2 rimUV=vec2(.5,278.0/494.0)+(gl_FragCoord.xy-uHole.xy)/vec2(uRimWidth,-uRimHeight);if(!uForegroundProp&&!overRim&&all(greaterThanEqual(rimUV,vec2(0.0)))&&all(lessThanEqual(rimUV,vec2(1.0))))visibility*=1.0-texture(uRim,rimUV).a;if(visibility<.001)discard;if(uOutlinePass){color=vec4(0.0,1.0,.2353,visibility);return;}vec4 tex=uHasBase?texture(uBase,vUV):vec4(1.0);if(tex.a*uColor.a<.05)discard;vec3 n=normalize(vNormal);if(!gl_FrontFacing)n=-n;if(uHasNormal){vec3 q1=dFdx(vPosition),q2=dFdy(vPosition);vec2 st1=dFdx(vUV),st2=dFdy(vUV);vec3 t=normalize(q1*st2.t-q2*st1.t);vec3 b=-normalize(cross(n,t));vec3 map=texture(uNormal,vUV).xyz*2.0-1.0;map.xy*=uNormalScale;n=normalize(mat3(t,b,n)*map);}vec3 base=uColor.rgb*vColor.rgb*(uHasBase?pow(tex.rgb,vec3(2.2)):vec3(1.0));base=mix(base,vec3(1.0),uFlash);vec3 l=normalize(vec3(-.4,.85,1.0)),v=normalize(uEye-vPosition),h=normalize(l+v);float d=max(dot(n,l),0.0),spec=pow(max(dot(n,h),0.0),mix(8.0,100.0,1.0-uRoughness))*.18;vec3 lit=base*(.4+.6*d)+vec3(spec);if(uHitLight.z>0.){vec3 hl=vec3(uHitLight.x-vPosition.x,uHitLight.y+1.2-vPosition.y,1.5);lit+=(base+.05)*vec3(1.,.68,.2)*max(dot(n,normalize(hl))*.8+.2,0.)*uHitLight.z*5./(1.5+dot(hl,hl));}color=vec4(pow(max(lit,vec3(0.0)),vec3(1.0/2.2)),tex.a*uColor.a*visibility);}
void main(){
 paintMole();
 // An ellipse-clipped pixel belongs to the hole opening, not the mole silhouette.
 bool seed=uMaskPart>0&&vDetail<.5;
 // A wide gap between codes keeps fractional coverage from changing the hole.
 float tag=seed?float(uOutlineSlot*8+(uClaw?1:4))/255.:0.; // V2298 C: 손톱도 자리 번호를 가짐(끝자리 1 = 손톱) — 외곽선 색을 몸과 같게
 moleMask=vec4(float(seed),tag,0.,color.a);
}`;
 function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
 const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
 let outlinePass=null,outlineSmooth=null,outlineSharp=null;
 const shieldFx=MG.PangCannonShield?.create(gl)||null;
 try{outlineSmooth=createOutlinePass(gl,shader,false,true);outlineSharp=createOutlinePass(gl,shader,false,false);outlinePass=outlineSmooth;job.outline={dispose(){outlineSmooth.dispose();outlineSharp.dispose();}}/* V2201 C 사용자: 턱 잡은 손 선 계단 → 게임판도 계단 방지 */;}catch(e){console.warn('Mole outline unavailable',e);}
 const loc=Object.fromEntries(['uClaw','uMaskPart','uFaceJoints','uOutlineSlot','uWithdrawing','uEntering','uForegroundProp','uCarrying','uOutlinePass','uOutline','uJump','uViewportY','uRimJoint','uRim','uRimWidth','uRimHeight','uOffset','uHole','uModel','uVP','uJoints','uSkinned','uColor','uBase','uNormal','uHasBase','uHasNormal','uNormalScale','uFlash','uHitLight','uRoughness','uEye'].map(n=>[n,gl.getUniformLocation(program,n==='uJoints'?'uJoints[0]':n==='uRimJoint'?'uRimJoint[0]':n)]));
 const attr=Object.fromEntries(['aPosition','aColor','aNormal','aUV','aJoints','aWeights'].map(n=>[n,gl.getAttribLocation(program,n)]));
 function buffer(values,target=gl.ARRAY_BUFFER){const b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,values,gl.STATIC_DRAW);estimatedGpuBytes+=values.byteLength;return b}
 function solid(pixel){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(pixel));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);return t}
 const white=solid([255,255,255,255]),normalWhite=solid([128,128,255,255]),textureCaches=new Map();
 async function texture(index,model){if(!textureCaches.has(model))textureCaches.set(model,new Map());const textureCache=textureCaches.get(model);if(textureCache.has(index))return textureCache.get(index);const promise=(async()=>{const image=model.json.images[model.json.textures[index].source];if(image.bufferView===undefined)throw Error('부하 시험에는 GLB 내장 텍스처가 필요합니다.');const view=model.json.bufferViews[image.bufferView],blob=new Blob([model.bin.subarray(view.byteOffset||0,(view.byteOffset||0)+view.byteLength)],{type:image.mimeType||'image/png'}),bitmap=await createImageBitmap(blob,{colorSpaceConversion:'none',premultiplyAlpha:'none'});const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,bitmap);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);estimatedGpuBytes+=bitmap.width*bitmap.height*4;bitmap.close();return t})();textureCache.set(index,promise);return promise}
 const zero=(n,w)=>new Float32Array(n*w);
 async function makeDraws(model,draws){const g=model.json;
 for(let node=0;node<g.nodes.length;node++)if(g.nodes[node].mesh!==undefined)for(const p of g.meshes[g.nodes[node].mesh].primitives){
  if((p.mode??4)!==4)throw Error('삼각형 메시만 부하 시험을 지원합니다.');
  const positions=R.accessor(model,p.attributes.POSITION),n=positions.length/3,indices=p.indices===undefined?null:new Uint32Array(R.accessor(model,p.indices)),material=g.materials?.[p.material]||{},pbr=material.pbrMetallicRoughness||{};
  const weights=p.attributes.WEIGHTS_0===undefined?zero(n,4):R.accessor(model,p.attributes.WEIGHTS_0);if(p.attributes.WEIGHTS_0===undefined)for(let i=0;i<n;i++)weights[i*4]=1;
  const vertexColors=p.attributes.COLOR_0===undefined?new Float32Array(n*4).fill(1):R.accessor(model,p.attributes.COLOR_0);
  const colorSize=p.attributes.COLOR_0===undefined?4:({VEC3:3,VEC4:4}[g.accessors[p.attributes.COLOR_0].type]);
  if(!colorSize||vertexColors.length!==n*colorSize)throw Error('Invalid vertex color layout');
   const nodeName=g.nodes[node].name||'',materialName=material.name||'';
   const claw=/^Ivory teeth and claws/.test(materialName),skipMoleOutline=(/^(Sack|Money|Landscape phone|Phone|Bottle (?!glass)|Open bottle|Dark open|Alcohol)/.test(nodeName)?OUTLINE_DETAIL_MATERIAL.test(materialName):skipOutline(materialName,nodeName))/* V2200 C 사용자: 자루·휴대폰·병 소품도 테두리 *//* V2200 C 사용자: 손톱이 선에 덮여 날카로워 보임 → 게임판 손톱은 선 없음 */;
  const colorVariants=material.name==='Head smooth tone'?Object.fromEntries(AP.styles.map(id=>[id,buffer(AP.vertexColors(model,p,id))])):null;
  // 색깔 두더지 머리: 원래 머리 정점색을 몸색 비율로 바꿈(AP.vertexColors 와 같은 방식)
  const animalHead=material.name==='Head smooth tone'&&p.attributes.COLOR_0!==undefined?animalVariants.concat([{color:GOLD},{color:MULTI_RED}],ORDER_TINTS.map(color=>({color}))).map(v=>{const old=g.materials.find(x=>x.name==='Clay warm caramel').pbrMetallicRoughness.baseColorFactor,r=new Float32Array(vertexColors);for(let i=0;i<r.length;i+=colorSize)for(let k=0;k<3;k++)r[i+k]=Math.min(1,Math.max(0,vertexColors[i+k]/old[k]*v.color[k]));return buffer(r)}):null;
   draws.push({node,count:n,material,materialName,skipMoleOutline,claw,colorVariants,animalHead,appearance:AP.hairStyle(g.nodes[node]),vertexColors:buffer(vertexColors),colorSize,positions:buffer(positions),normals:buffer(nodeName==='Thief mask'?roundNormals(positions):p.attributes.NORMAL===undefined?zero(n,3):R.accessor(model,p.attributes.NORMAL)),uv:buffer(p.attributes.TEXCOORD_0===undefined?zero(n,2):R.accessor(model,p.attributes.TEXCOORD_0)),joints:buffer(p.attributes.JOINTS_0===undefined?zero(n,4):R.accessor(model,p.attributes.JOINTS_0)),weights:buffer(weights),indices:indices?buffer(indices,gl.ELEMENT_ARRAY_BUFFER):null,indexCount:indices?.length||0,color:pbr.baseColorFactor||[1,1,1,1],roughness:pbr.roughnessFactor??.5,base:pbr.baseColorTexture?await texture(pbr.baseColorTexture.index,model):white,normal:material.normalTexture?await texture(material.normalTexture.index,model):normalWhite,hasBase:!!pbr.baseColorTexture,hasNormal:!!material.normalTexture,normalScale:material.normalTexture?.scale??1,double:material.doubleSided});
 }
 return draws}
 await makeDraws(model,draws);
 // 모자 맞춤: 네온 두더지 머리(가장 넓은 곳·꼭대기) → 이 두더지 머리 크기
 const hatFit=(()=>{const g=model.json,node=g.nodes.findIndex(n=>n.name==='Mole_Clay_Skin'),prim=g.meshes[g.nodes[node].mesh].primitives.find(p=>g.materials[p.material].name==='Head smooth tone'),q=R.accessor(model,prim.attributes.POSITION);let wide=0,top=0;for(let i=0;i<q.length;i+=3){if(q[i]>q[wide])wide=i;if(q[i+1]>q[top+1])top=i;}
  const sx=q[wide]/.28066,sy=(q[top+1]-q[wide+1])/.29773,skin=runtime.skins[g.nodes[node].skin],k=skin.joints.findIndex(j=>g.nodes[j].name==='Head');
  return R.multiply(skin.inverseBind.subarray(k*16,k*16+16),R.multiply(R.transform({translation:[0,q[wide+1]-.64834*sy,q[wide+2]-.00998*sx],scale:[sx,sy,sx]}),R.transform({translation:[0,HAT_SEAT*(1-HAT_SIZE)-HAT_DOWN,0],scale:[HAT_SIZE,HAT_SIZE,HAT_SIZE]})))})();
 let hatPack=null;askHat=id=>{if(hatMeshes.has(id))return;(hatPack??=fetch(HAT_PACK,{signal}).then(r=>{if(!r.ok)throw Error('Hat '+r.status);return r.arrayBuffer()}).catch(e=>{hatPack=null;throw e})).then(b=>{if(hatMeshes.has(id))return;
  const size=new DataView(b).getUint32(0,true),at=4+size,h=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,size)))[id],n=h.n/3,hatIndex=(from,to)=>buffer(Uint32Array.from(new Uint16Array(b,at+h.x,h.m).subarray(from,to)),gl.ELEMENT_ARRAY_BUFFER);
  const part=pick=>Float32Array.from({length:n*4},(_,i)=>pick(h.k[new Uint8Array(b,at+h.g,n)[i>>2]])[i&3]); // 꼭짓점마다 움직일 부품(가운데 점·시차·종류)
  const hat={node:0,count:n,material:{},materialName:'Round hat',skipMoleOutline:false,claw:false,vertexColors:buffer(Float32Array.from(new Uint8Array(b,at+h.c,h.n),v=>(v/255)**2)),colorSize:3,positions:buffer(Float32Array.from(new Int16Array(b,at+h.p,h.n),v=>v/8192)),normals:buffer(Float32Array.from(new Int8Array(b,at+h.q,h.n),v=>v/127)),uv:buffer(zero(n,2)),joints:buffer(h.k?part((v)=>v.slice(0,4)):zero(n,4)),weights:buffer(h.k?part(v=>[v[4],0,0,0]):zero(n,4)),moves:!!h.k,indices:hatIndex(0,h.s?.[0]??h.e??h.m),indexCount:h.s?.[0]??h.e??h.m,color:[1,1,1,1],roughness:.5,base:white,normal:normalWhite,hasBase:false,hasNormal:false,normalScale:1,double:true};
  if(h.e)hat.bits={...hat,indices:hatIndex(h.e,h.m),indexCount:h.m-h.e,skipMoleOutline:true}; // V2299 C 튀는 팝콘·반짝이
  if(h.s)hat.blades={...hat,indices:hatIndex(h.s[0],h.m),indexCount:h.m-h.s[0],at:h.s.slice(1,4),axis:h.s.slice(4)};hatMeshes.set(id,hat);
 }).catch(e=>{if(!signal.aborted)console.warn('Round hat',e)})};
 if(roundHat!=null)setHat(roundHat);

 gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.uniform1i(loc.uBase,0);gl.uniform1i(loc.uNormal,1);
 const rimResponse=await fetch(base+'floor-mask.webp',{signal});if(!rimResponse.ok)throw Error('Hole rim load failed');const rimBitmap=await createImageBitmap(await rimResponse.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'}),rimTexture=gl.createTexture();gl.activeTexture(gl.TEXTURE0+2);gl.bindTexture(gl.TEXTURE_2D,rimTexture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,rimBitmap);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);rimBitmap.close();gl.uniform1i(loc.uRim,2);
 const flagsFor=(runtime,model)=>runtime.skins.map(skeleton=>{const flags=new Float32Array(Math.ceil(skeleton.joints.length/4)*4);skeleton.joints.forEach((j,i)=>{flags[i]=/^(UpperArm|Forearm|Hand|Finger[123]|Thumb)\.|^BombCarry$/.test(model.json.nodes[j].name||'')?1:0});return flags});
  const baseActor={model,runtime,draws,rimFlags:flagsFor(runtime,model),faceJoints:outlineFaceJoints(runtime,model)};
 // 나쁜 두더지(술·담배·휴대폰·도둑): 기본 두더지 준비 후 뒤에서 불러옴. 못 불러오면 일반 두더지로 나옴.
 Promise.all(BEHAVIORS.map(async id=>{const r=await fetch(LITE+id+'-v2290.glb' /* smoke = 방귀 두더지(V1727 C) */,{signal}) /* V1724 C 사용자: 술 두더지 → 쥬스 두더지(주황 병·동그란 눈·연분홍 볼, 동작 그대로) */;if(!r.ok)throw Error('Behavior model '+id+' '+r.status);const raw=R.parseGLB(await r.arrayBuffer());raw.json.animations=raw.json.animations||[];const bm=AP.permHair(await AP.prepare(raw,AP.styles,LITE_HAIR),perm),brt=R.prepare(bm),clip=brt.animations.find(c=>c.name==='Behavior');if(id==='thief'&&clip)thiefLeftWrist(clip,bm);signal.throwIfAborted();const behaviorDraws=await makeDraws(bm,[]);signal.throwIfAborted();behaviorActors.set(id,{model:bm,runtime:brt,draws:behaviorDraws,rimFlags:flagsFor(brt,bm),faceJoints:outlineFaceJoints(brt,bm),clip:clip?'Behavior':null})})).catch(e=>{if(!signal.aborted)console.error('Behavior moles',e)});
 function bind(b,id,size){gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(id);gl.vertexAttribPointer(id,size,gl.FLOAT,false,0,0)}
 const angle=Math.PI/6,eye=[0,1+10*Math.sin(angle),10*Math.cos(angle)];
 const goldenEyes=['Eye.L','Eye.R'].map(name=>model.json.nodes.findIndex(node=>node.name===name));
 gl.uniform3fv(loc.uEye,eye);
 /* V2113 C 사용자: 몰아칠 때 fps 저하 — 매 화면 clientWidth 로 배치 계산을 강제하던 것 → 판 크기는 바뀔 때만(ResizeObserver) 기억 */
 signal.throwIfAborted();
 const elSize=new WeakMap(),sizeRO=root.ResizeObserver?new ResizeObserver(es=>es.forEach(e=>elSize.set(e.target,[e.target.clientWidth,e.target.clientHeight]))):null;
 job.sizeObserver=sizeRO;
 let observedFeverBoard=null;
 job.setObservedFeverBoard=lowerBoard=>{
  if(observedFeverBoard===lowerBoard)return;
  if(observedFeverBoard){
   sizeRO?.unobserve(observedFeverBoard);
   elSize.delete(observedFeverBoard);
  }
  observedFeverBoard=lowerBoard;
 };
 const cw=el=>{if(!el)return 0;let s=elSize.get(el);if(!s||!sizeRO){s=[el.clientWidth,el.clientHeight];elSize.set(el,s);sizeRO?.observe(el)}return s[0]},ch=el=>{cw(el);return elSize.get(el)[1]};
  clayFx=MG.ClayFx?.create(gl)||null;const shadows=[];
  const outlineHoles=new Float32Array(OUTLINE_HOLE_COUNT*2),outlineBounds=new Float32Array(4);
  const render=()=>{
  syncBoardShake();
  const dpr=Math.min(devicePixelRatio||1,autoRes()),size=Math.max(1,Math.round(cw(board)*dpr));
  const horizontal=feverField&&root.matchMedia('(orientation:landscape)').matches;
  /* V1726 C 사용자: 맨 아래 줄 두더지의 소품(콜라병 등)이 판 아래로 내려가면 버튼판 뒤로 숨던 것 — 캔버스를 아래로도 같은 만큼 늘려 버튼판 앞에 그림 */
  const headroom=Math.round(size*.16),footroom=headroom,viewportHeight=size+headroom+footroom;
  const lowerBoard=feverField?document.getElementById('fever-hole-board'):null;
   job.setObservedFeverBoard(lowerBoard);
  const upperShake=boardShakeOffset(board),lowerShake=lowerBoard?boardShakeOffset(lowerBoard):[0,0];
  const upperRegion=boardShakes.get(board)?.region,lowerRegion=boardShakes.get(lowerBoard)?.region;
  const width=size*(horizontal?2:1),height=size*(feverField&&!horizontal?2:1)+headroom+footroom;
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
   const pass=outlineSmooth/* V2298 C 사용자(선명도): 어두운 바탕의 밝은 외곽선은 촘촘한 화면에서도 톱니가 보임 → 늘 매끈하게 */;if(pass&&pass!==outlinePass){outlinePass.prepare(4,4);outlinePass=pass;}/* 2.5배부터는 픽셀이 작아 여러 점 샘플 없이도 매끈함 */
   litSlots=badSlots=0;const outlineTarget=active&&entries.size&&outlinePass?.prepare(width,height);
   gl.bindFramebuffer(gl.FRAMEBUFFER,outlineTarget||null);gl.useProgram(program);
   if(outlineTarget)gl.disable(gl.DITHER);
   else gl.uniform1i(loc.uMaskPart,0);
  gl.disable(gl.SCISSOR_TEST);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const span=10.2*gridSize/3;
  const projection=new Float32Array([2/span,0,0,0,0,2/span,0,0,0,0,-2/50,0,0,0,-1,1]);
  const viewProjection=R.multiply(projection,R.lookAt(eye,[0,1,0]));
  gl.uniformMatrix4fv(loc.uVP,false,viewProjection);
  gl.uniform2f(loc.uViewportY,size/viewportHeight,(footroom-headroom)/viewportHeight);
  const boardAspect=cw(board)/Math.max(1,ch(board));
   const rimWidth=size/gridSize,rimHeight=494/418*rimWidth*boardAspect;
   gl.activeTexture(gl.TEXTURE0+2);gl.bindTexture(gl.TEXTURE_2D,rimTexture);gl.uniform1f(loc.uRimWidth,rimWidth);gl.uniform1f(loc.uRimHeight,rimHeight);
  if(!active)return;
   if(outlineTarget){outlineBounds[0]=width;outlineBounds[1]=height;outlineBounds[2]=0;outlineBounds[3]=0;}
   let maskPart=-1;
  const foregroundBombs=[],guarded=[];shadows.length=0;
  entries.forEach((m,el)=>{
   if(!el.isConnected){entries.delete(el);return}if(m.shownDepth>=3.999)return;
   if(m.dying&&m.killed&&m._clayKilledAt==null)m._clayKilledAt=clockTime;
   const x=parseFloat(el.style.left)/100,y=parseFloat(el.style.top)/100;
   const lower=feverField&&m.regionId>=gridSize*gridSize;
   const ox=horizontal&&lower?size:0,oy=feverField&&!horizontal&&!lower?size:0;
   const motion=clipFor(m);
    const act=behaviorActor(m,clockTime)||baseActor,{runtime,model,rimFlags,faceJoints}=act;
   const worlds=(q=>m.dying||m.hits>0||m.guard?q:livenFace(act,q,m,x,y,!motion.appearing))(act===baseActor?poseFor(runtime,m,motion):AP.pose(runtime,act.clip,behaviorTime(m,clockTime),true,null,clockTime,m._appearance||'mohawk')),palettes=new Map(),withdraw=withdrawProgress(m),instance=R.multiply(R.multiply(R.transform({translation:motion.appearing?[0,1.1*Math.sin(Math.PI*motion.progress),0]:retreatTranslation(m)}),spinUp(m,motion)),guardShrink(m,squashOf(m)));
   const region=lower?lowerRegion:upperRegion;
   const shake=lower?lowerShake:upperShake;
   const [sx,sy]=region==null||m.regionId===region?shake:[0,0];
   const boardWidth=Math.max(1,cw(lower?lowerBoard:board)||cw(board));
   const pixelScale=size/boardWidth;
   const swayAge=m.big?clockTime-(m._kingHitAt??-9):9,offsetX=(x-.5)*2+sx/boardWidth*2+(swayAge<.4?(m._kingSide||1)*.075*Math.sin(swayAge*Math.PI*5)*(1-swayAge/.4):0); /* V2351 C 대왕: 맞으면 좌우 번갈아 휘청 */
   const big=(m.big||1)*(m._blowAt==null?1:1+.2*smooth((clockTime-m._blowAt)/.55)+.03*Math.sin(clockTime*70)); /* V2350 C 피버 대왕: 같은 3D 모형을 키워 그림(그림이 아니라서 안 흐려짐) */
   if(m.big){m._hat=MG.feverKingHat<0?null:m.hat; /* 왕관이 벗겨지면 가시머리(대머리 아님, 사용자) */const k=new Float32Array(viewProjection);for(const i of [0,1,4,5,8,9,12,13])k[i]*=big;gl.uniformMatrix4fv(loc.uVP,false,k);gl.uniform1f(loc.uRimWidth,rimWidth*big);gl.uniform1f(loc.uRimHeight,rimHeight*big);}
   const offsetY=(.5-y-Math.cos(angle)*.2*big/span)*2-sy/boardWidth*2;
    const holeX=ox+x*size+sx*pixelScale,holeY=oy+footroom+(1-y)*size-sy*pixelScale;
    const holeRadiusX=135/418*rimWidth*big,holeRadiusY=58/418*rimWidth*boardAspect*big;
    const slot=!m.big&&outlineTarget&&Number.isInteger(m.regionId)&&m.regionId>=0&&m.regionId<OUTLINE_HOLE_COUNT?m.regionId:-1;
    if(slot>=0){
     const i=slot*2;
     outlineHoles[i]=holeX;outlineHoles[i+1]=holeY;
     const scale=size/span;
     outlineBounds[0]=Math.min(outlineBounds[0],holeX-3*scale);
     outlineBounds[1]=Math.min(outlineBounds[1],holeY-2*scale);
     outlineBounds[2]=Math.max(outlineBounds[2],holeX+3*scale);
     outlineBounds[3]=Math.max(outlineBounds[3],holeY+5*scale);
    }
    shadows.push(m._fxAt=[holeX,holeY,motion.appearing?Math.min(1,motion.progress*1.6):Math.max(0,1-sinkDepth(m)/3.2)]);
    if(m.guard)guarded.push([m,holeX,holeY,holeRadiusX,holeRadiusY]);
    let outlineSkin=-1;
   if(m.golden&&goldenEyes.every(index=>worlds[index])){
    const [left,right]=goldenEyes.map(index=>worlds[index]);
    const face=[12,13,14].map(axis=>(left[axis]+right[axis])*.5);
    const [faceX,faceY]=R.point(viewProjection,R.point(instance,face));
    const rect=canvas.getBoundingClientRect();
    m.goldenFace={x:rect.left+(ox+(faceX+offsetX+1)*size/2)*rect.width/width,
      y:rect.top+(1-(oy+footroom+(faceY+offsetY+1)*size/2)/height)*rect.height,
      cellWidth:size*rect.width/(width*gridSize)};
   }
   function bindActor(){
    gl.viewport(ox,oy,size,viewportHeight);gl.enable(gl.SCISSOR_TEST);gl.scissor(ox,oy,size,viewportHeight);
    gl.uniform1i(loc.uWithdrawing,isBombCarrier(m)&&m.dying);
    gl.uniform1i(loc.uEntering,false);gl.uniform1i(loc.uForegroundProp,false);gl.uniform1i(loc.uJump,!!motion.appearing);gl.uniform1i(loc.uCarrying,!!isBombCarrier(m)||act!==baseActor);
    // The same pixel anchor is restored for the final foreground prop pass.
     gl.uniform2f(loc.uOffset,offsetX,offsetY);gl.uniform4f(loc.uHole,holeX,holeY,holeRadiusX,holeRadiusY);
     if(outlineTarget){gl.uniform1i(loc.uOutlineSlot,slot);if(!lower&&slot>=0&&slot<31){if((MG.moleLit>>slot)&1)litSlots|=1<<slot;if((MG.moleBad>>slot)&1)badSlots|=1<<slot;}}
    const glow=hitLight(x,y-(lower?-1:0),span);gl.uniform3f(loc.uHitLight,glow[0],glow[1],glow[2]);
    gl.uniform1f(loc.uFlash,Math.max(0,Math.min(1,((m._clayFlashUntil||0)-clockTime)/.09))*(m.big?.22:.8)); /* 대왕은 크고 자주 맞아 번쩍임을 약하게 */
   }
   function drawMesh(d,outline=false,matrix=null,holeOnly=false,colorOverride=null){
    const carriedObject=d.materialName.startsWith('Carry bomb ');
    // Only the bomb needs the stricter entrance mask. Keep the jumping body's
    // original above-rim visibility during takeoff and landing.
    gl.uniform1i(loc.uEntering,holeOnly||carriedObject&&!!motion.appearing);
    if(!matrix&&!palettes.has(d.node))palettes.set(d.node,R.palette(runtime,worlds,d.node));const skin=matrix?null:palettes.get(d.node);
    gl.uniformMatrix4fv(loc.uModel,false,matrix||R.multiply(instance,worlds[d.node]));gl.uniform1i(loc.uSkinned,!!skin);if(skin)gl.uniformMatrix4fv(loc.uJoints,false,skin);
     const skinIndex=skin?model.json.nodes[d.node].skin:-1;
     if(skin)gl.uniform4fv(loc.uRimJoint,rimFlags[skinIndex]);
     if(outlineTarget){
      const seed=slot>=0&&!d.skipMoleOutline&&!outline?1:0;
      const part=seed+(d.claw?2:0);if(maskPart!==part){gl.uniform1i(loc.uMaskPart,seed);gl.uniform1i(loc.uClaw,!!d.claw);maskPart=part;}
      if(seed&&skin&&outlineSkin!==skinIndex){gl.uniform2uiv(loc.uFaceJoints,faceJoints[skinIndex]);outlineSkin=skinIndex;}
     }
    const color=colorOverride?colorOverride:carriedObject&&d.materialName==='Carry bomb shell'&&m.bombKind==='strong'?[.68,.055,.04,1]:isColored(m)&&coloredMaterial(m,d.materialName)?coloredMaterial(m,d.materialName):m.kind==='mole'?AP.materialColor(d.material,'mohawk'):d.color;
    gl.uniform4fv(loc.uColor,color);gl.uniform1f(loc.uRoughness,d.roughness);gl.uniform1i(loc.uHasBase,d.hasBase);gl.uniform1i(loc.uHasNormal,d.hasNormal);gl.uniform1f(loc.uNormalScale,d.normalScale);
    d.double?gl.disable(gl.CULL_FACE):gl.enable(gl.CULL_FACE);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,d.base);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,d.normal);
    bind(d.positions,attr.aPosition,3);bind(m.kind==='mole'&&d.colorVariants&&!m.golden&&!isRed(m)&&!hasTint(m)?d.colorVariants.mohawk:isColored(m)&&d.animalHead?d.animalHead[m.golden?animalVariants.length:isRed(m)?animalVariants.length+1:hasTint(m)?animalVariants.length+2+m.tint:animalIndex(m.poseIndex)]:d.vertexColors,attr.aColor,d.colorSize);bind(d.normals,attr.aNormal,3);bind(d.uv,attr.aUV,2);bind(d.joints,attr.aJoints,4);bind(d.weights,attr.aWeights,4);
    gl.uniform1f(loc.uOutline,outline?span/Math.max(1,cw(board))*1.4:d.moves?-1-clockTime-(m.regionId||0)*1.7:0);gl.uniform1i(loc.uOutlinePass,outline);
    if(outline){gl.enable(gl.CULL_FACE);gl.cullFace(gl.FRONT)}else gl.cullFace(gl.BACK);
    if(d.indices){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,d.indices);gl.drawElements(gl.TRIANGLES,d.indexCount,gl.UNSIGNED_INT,0)}else gl.drawArrays(gl.TRIANGLES,0,d.count);
   }
   bindActor();const props=[];
   for(const d of act.draws){
    if(d.appearance&&(m._hat!=null||m.bald||m.kind!=='mole'||d.appearance!==(m._appearance||'mohawk')))continue; /* V1722 C: m.bald = 대머리(머리카락 안 그림) */
    // 도둑: 복면 눈 구멍으로 몸의 원래 갈색 눈썹이 비치지 않게
    if(m._behavior==='thief'&&d.materialName==='Eyebrow')continue;
    if(m._hat===0&&/^(Eyebrow|Angry brow)$/.test(d.materialName))continue; // V2298 C 사용자: 불꽃 모자(1라운드) 두더지는 눈썹 없음(불꽃 밑으로 비침)
    const carriedObject=d.materialName.startsWith('Carry bomb '),meshName=model.json.nodes[d.node].name;
    if(otherLangText(meshName))continue;
    if(/^Surprise /.test(meshName||'')&&!(isBombCarrier(m)&&!(m.dying&&m.killed)))continue; /* V1727 C: 놀란 눈은 폭탄 든 두더지만 */
    if(meshName==='Mole_Carrier_Skin'&&!isBombCarrier(m)||meshName==='Mole_Clay_Skin'&&isBombCarrier(m))continue;
    if(carriedObject){if(isBombCarrier(m)&&!(m.dying&&m.killed))props.push(d);continue;}
    if(act!==baseActor&&PROP_RE.test(meshName||'')){
     // 동작 중 소품은 구멍에 안 가려지게 앞에. 들어갈 때는 몸 쪽 뒤로 뺀 뒤(0.18초) 구멍에 가려지며 함께 내려감.
     const w=m.dying?smooth((clockTime-(m._clayExitAt??clockTime))/.18):0;
     gl.uniform1i(loc.uForegroundProp,!m.dying);
     const base=R.multiply(instance,propSized(model,worlds,d.node,m._behavior));
     drawMesh(d,false,w?R.multiply(R.transform({translation:[0,-.3*w,-.9*w]}),base):base);
     gl.uniform1i(loc.uForegroundProp,false);continue;
    }
    drawMesh(d);
   }
   const hat=m._hat!=null&&hatMeshes.get(m._hat);
   if(hat){
    const head=model.json.nodes.findIndex(n=>n.name==='Head');
    let seat=R.multiply(instance,R.multiply(worlds[head],hatFit));if(m._hat===0&&m._behavior==='thief')seat=R.multiply(seat,R.transform({translation:[0,.07,0]}));/* 불꽃 모자 끝이 복면 눈구멍으로 비치지 않게 */drawMesh(hat,false,seat); /* V2297 C 사용자: 맞아도 모자는 안 날아감 */if(hat.bits)drawMesh(hat.bits,false,seat);
    if(hat.blades){ // V2298 C 사용자: 프로펠러는 회전
     const p=hat.blades.at,a=(clockTime*HAT_SPIN+(m.regionId||0)*1.7)/2,k=Math.sin(a),x=hat.blades.axis;
     drawMesh(hat.blades,false,R.multiply(seat,R.multiply(R.transform({translation:p,rotation:[x[0]*k,x[1]*k,x[2]*k,Math.cos(a)]}),R.transform({translation:p.map(v=>-v)}))));
    }
   }
   const bActor=m._behavior&&behaviorActors.get(m._behavior);
   if(bActor&&act===baseActor){
    // 도둑: 맞아도 복면·눈썹을 일반 두더지 머리에 그대로 씌움
    if(m._behavior==='thief'){
     if(!bActor.maskOffsets){const rest=R.pose(bActor.runtime,null,0,false),hb=bActor.model.json.nodes.findIndex(n=>n.name==='Head'),inv=R.inverse(rest[hb]);bActor.maskOffsets=new Map(bActor.draws.filter(d=>MASK_RE.test(bActor.model.json.nodes[d.node].name||'')).map(d=>[d,R.multiply(inv,rest[d.node])]))}
     const head=worlds[model.json.nodes.findIndex(n=>n.name==='Head')];
     bActor.maskOffsets.forEach((off,d)=>drawMesh(d,false,R.multiply(instance,R.multiply(head,off))));
    }
    // 소품 날리기: 맞은 순간 자리에서 무작위 방향으로 포물선 + 회전
    const fly=m._propFly,age=fly?clockTime-fly.t0:9;
    if(fly&&age<PROP_FLY){
     gl.uniform1i(loc.uForegroundProp,true);gl.uniform1i(loc.uJump,false);
     const at=R.transform({translation:[0,-3.4*fly.depth/4,0]}),move=R.transform({translation:[fly.vel[0]*age,fly.vel[1]*age-7*age*age,fly.vel[2]*age]});
     for(const d of bActor.draws){
      if(!PROP_RE.test(bActor.model.json.nodes[d.node].name||'')||otherLangText(bActor.model.json.nodes[d.node].name))continue;
      const w=propSized(bActor.model,fly.worlds,d.node,m._behavior),c=[w[12],w[13],w[14]],ang=fly.spin*age,s=Math.sin(ang/2);
      const rot=R.multiply(R.multiply(R.transform({translation:c}),R.transform({rotation:[fly.axis[0]*s,fly.axis[1]*s,fly.axis[2]*s,Math.cos(ang/2)]})),R.transform({translation:c.map(v=>-v)}));
      drawMesh(d,false,R.multiply(R.multiply(move,at),R.multiply(rot,w)));
     }
     gl.uniform1i(loc.uForegroundProp,false);
    }
    // 시간 끝나 들어갈 때: 마지막 동작 자세의 소품을 몸 쪽 뒤·아래로 뺀 뒤 두더지와 함께 내려가며 구멍 안쪽만 보임
    if(m.dying&&!m.killed&&!fly&&m.hits===0&&m._clayRestTime!=null&&(m._clayExitAt??clockTime)>=m._clayRestTime){
     if(!m._exitWorlds)m._exitWorlds=AP.pose(bActor.runtime,bActor.clip,behaviorTime(m,m._clayExitAt??clockTime),true,null,clockTime,m._appearance||'mohawk');
     const w=smooth((clockTime-(m._clayExitAt??clockTime))/.18),pull=R.transform({translation:[0,-.4*w,-.9*w]});
     for(const d of bActor.draws){
      if(!PROP_RE.test(bActor.model.json.nodes[d.node].name||'')||otherLangText(bActor.model.json.nodes[d.node].name))continue;
      drawMesh(d,false,R.multiply(instance,R.multiply(pull,propSized(bActor.model,m._exitWorlds,d.node,m._behavior))),true);
     }
     gl.uniform1i(loc.uEntering,false);
    }
   }
   if(m.big){gl.uniformMatrix4fv(loc.uVP,false,viewProjection);gl.uniform1f(loc.uRimWidth,rimWidth);gl.uniform1f(loc.uRimHeight,rimHeight);}
   if(props.length)foregroundBombs.push(()=>{
    bindActor();gl.uniform1i(loc.uForegroundProp,!m.dying&&!motion.appearing);gl.enable(gl.STENCIL_TEST);gl.stencilMask(0xff);gl.clearStencil(0);gl.clear(gl.STENCIL_BUFFER_BIT);
    // Draw the full bomb in front of all bodies. Its union silhouette masks the
    // interior, so the depth-independent outline remains a ring rather than fill.
    gl.disable(gl.DEPTH_TEST);gl.depthMask(false);
    gl.stencilFunc(gl.ALWAYS,1,0xff);gl.stencilOp(gl.KEEP,gl.KEEP,gl.REPLACE);
    props.forEach(d=>drawMesh(d));
    gl.stencilMask(0);gl.stencilFunc(gl.NOTEQUAL,1,0xff);gl.stencilOp(gl.KEEP,gl.KEEP,gl.KEEP);
    props.forEach(d=>{if(!/^Carry bomb (fuse|tip)$/.test(d.materialName))drawMesh(d,true)}); /* V1727 C 사용자: 심지·불씨는 초록 테두리 없이(굵은 고리처럼 보임) */
    /* V1727 C 사용자: '순서대로 잡아라' 폭탄 = 심지 끝 불꽃(노랑↔주황 반짝 + 불티). 심지 길이는 그대로 */
    const tip=m.fuse&&!m.dying&&props.find(d=>d.materialName==='Carry bomb tip');
    if(tip){
     gl.disable(gl.STENCIL_TEST);gl.uniform1f(loc.uOutline,0);gl.uniform1i(loc.uOutlinePass,false);gl.cullFace(gl.BACK);
     if(!palettes.has(tip.node))palettes.set(tip.node,R.palette(runtime,worlds,tip.node));
     const skin=model.json.skins[model.json.nodes[tip.node].skin],j=skin.joints.findIndex(i=>model.json.nodes[i].name==='BombCarry');
     if(j>=0){
      const base=R.multiply(R.multiply(instance,worlds[tip.node]),palettes.get(tip.node).slice(j*16,j*16+16)),C=[.17,1.66,.9],t=clockTime;
      const F=[.17,1.66,.9] /* 불꽃 = 심지 끝(주황 불씨 부품 자리) */,at=(off,k)=>{const v=Array.isArray(k)?k:[k,k,k];return R.multiply(R.multiply(R.transform({translation:off}),base),R.multiply(R.transform({translation:F,scale:v}),R.transform({translation:C.map(x=>-x)})))};
      const f=.5+.5*Math.sin(t*31)*Math.sin(t*17+1);
      drawMesh(tip,false,at([0,.05+.02*f,0],[1.5+.3*f,2.6+.9*f,1.5+.3*f]),false,[1,.35+.45*f,.04+.1*f,1]); /* 위로 길쭉한 불꽃 */
      for(let i=0;i<4;i++){const p=((t+i*.11)%.44)/.44,a=i*1.9+Math.floor((t+i*.11)/.44)*2.4,r=.04+.16*p; /* 불티 = 불꽃에서 위로 작게 튐 */
       drawMesh(tip,false,at([Math.cos(a)*r,.1+.28*p,Math.sin(a)*r*.5],1.0*(1-p)+.25),false,[1,.9,.35,1]);}
     }
    }
    gl.stencilMask(0xff);gl.disable(gl.STENCIL_TEST);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.cullFace(gl.BACK);
    gl.uniform1f(loc.uOutline,0);gl.uniform1i(loc.uOutlinePass,false);gl.uniform1i(loc.uForegroundProp,false);gl.uniform1i(loc.uEntering,false);gl.uniform1i(loc.uWithdrawing,false);
   });
  });
  foregroundBombs.forEach(draw=>draw());
   if(outlineTarget){
    gl.enable(gl.DITHER);
    outlinePass.present(outlineHoles,outlineBounds,rimWidth,rimHeight,1.65*dpr);
   }
   clayFx?.draw(width,height,rimWidth,clockTime,shadows);
   /* V2284 C 사용자: 두더지팡 실드도 원형이 아니라 두더지 몸 윤곽(머리 모양·든 폭탄까지)을 따라 감싸고, 함께 작아지며 구멍으로 내려감 */
   if(guarded.length&&shieldFx){
    gl.disable(gl.SCISSOR_TEST);gl.disable(gl.CULL_FACE);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    for(const [m,hx,hy,rx,ry] of guarded){
     const side=1.5*rimWidth,x0=hx-side/2,y0=hy-.3*rimWidth,u=v=>v*rimWidth/side,age=clockTime-(m._guardAt??=clockTime);
     shieldFx.captureScreen(x0,y0,side,[.5-u(.56),0,.5+u(.56),u(.3+.93)]);
     gl.viewport(0,0,width,height);
     shieldFx.paint([x0/width*2-1,y0/height*2-1,(x0+side)/width*2-1,(y0+side)/height*2-1],clockTime,age/.2,age/.5,0,[.5,u(.3),rx/side,ry/side]);
    }
    gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.DEPTH_TEST);
   }
 };
 await Promise.all([base+'floor-mask.webp',...['tile','hole','cap-any','cap-mint','cap-blue','cap-violet','cap-lime','cabinet'].map(n=>'assets/arcade-v2290/'+n+'.webp')].map(src=>{const img=new Image();img.src=src;return img.decode()}));
 signal.throwIfAborted();
 if(gl.isContextLost())throw Error('Mole graphics context lost');
 paint=render;
 ready=true;
}
function prepare(){
 if(ready)return Promise.resolve();
 if(loading)return loading.promise;
 const surface=document.createElement('canvas');
 canvas=surface;
 surface.className='clay-mole-canvas clay-mole-canvas--world';
 surface.hidden=true;
 document.getElementById('game-screen').appendChild(surface);
 const controller=new AbortController();
 const gl=surface.getContext('webgl2',{antialias:false,alpha:true,premultipliedAlpha:true,stencil:true});
 const job={controller,gl};
 loading=job;
 job.promise=Promise.resolve().then(()=>{
  if(!gl)throw Error('WebGL2 unavailable for Mole Pang');
  return initialize(surface,job);
 }).catch(error=>{
  if(loading===job)dispose();
  throw error;
 });
 return job.promise;
}
function frame(){
 frameId=0;
 if(!active)return;
 if(!document.hidden)paint();
 frameId=requestAnimationFrame(frame);
}
function applyOrientation(){try{const orientation=root.screen?.orientation;if(orientation?.lock)orientation.lock('portrait').catch(()=>{});/* V2320 C 사용자: 가로모드 금지 — 모든 라운드 세로만 */}catch(e){/* Keep responsive layout when orientation locking is unavailable. */}}
function pauseRendering(){cancelAnimationFrame(frameId);frameId=0}
function setActive(value){
 active=!!value;
 MG.HUD?.setPopupMode?.(active);
 applyOrientation();
 document.getElementById('game-screen').classList.toggle('clay-round-one',active);
 if(canvas)canvas.hidden=!active;
 if(active&&!frameId)frameId=requestAnimationFrame(frame);
 if(!active){pauseRendering();stopBoardShake();entries.clear();lastClock=0}
}
function dispose(){
 setActive(false);
 loading?.controller.abort();
 loading?.sizeObserver?.disconnect();
 loading?.outline?.dispose();
 loading?.gl?.getExtension('WEBGL_lose_context')?.loseContext();
 canvas?.remove();
 loading=canvas=paint=null;
 behaviorActors.clear();
 hatMeshes.clear();askHat=null;
 ready=false;
 feverField=false;
 clockTime=0;
}
function renderPop(m){
 if(!active||!canRender(m))return false;
 if(!entries.has(m.el)){
  m._appearance=m.kind==='mole'?(m.appearance||AP.random()):null; /* V1722 C: m.appearance = 머리 모양 지정(없으면 무작위) */
  // V1703 C: 두더지는 게임 규칙이 정한 종류 그대로(일반=good 은 소품 없음, 나쁜=behavior). 색깔 두더지는 모양만 무작위.
  m._behavior=m.big||isBombCarrier(m)?null:m.kind==='mole'?(m.good||m.golden?null:(m.behavior||pickBehavior())):m.kind==='animal'?(m.behavior||pickBehavior()):null;m._behRate=null;m._hat=m.big?m.hat:!wearsHat(m)?null:roundHat==='mixed'?m.hat??Math.floor(Math.random()*8):roundHat;
  m._clayBorn=clockTime;m._clayHits=0;m._clayHit=-10;
  m._clayAppearDuration=Math.max(.18,Math.min(.45,(m.remaining??2)*.28))/(m.quick||1);entries.set(m.el,m);
 }
 if(m.dying&&m._clayExitAt==null)m._clayExitAt=clockTime;
 if(m.hits!==m._clayHits){if(m.hits>0)startPropFly(m);m._clayHits=m.hits;m._clayHit=clockTime}
 if(m.dying&&m.killed)startPropFly(m);
 m.img.style.visibility='hidden';if(m.bombEl)m.bombEl.style.display='none';return true;
}

function clock(now){if(lastClock)clockTime+=Math.min(.05,Math.max(0,(now-lastClock)/1000));lastClock=now}
/* V2347 C 사용자: 앞 판 마지막 타격 효과가 다음 판 시작에 두더지 없이 터지던 것 — 판이 바뀌면 남은 효과를 지움 */
/* V2351 C 피버 대왕 폭발: kingBlow = 부풀기 시작, captureKing = 지금 모습(타격 불꽃 빼고)을 한 장 떠서 조각내기에 넘김 */
function kingBlow(){for(const m of entries.values?entries.values():entries)if(m.big)m._blowAt=clockTime}
function captureKing(boardEl){
 if(!active||!canvas||!paint)return null;
 for(const m of entries.values?entries.values():entries)if(m.big){m._clayFlashUntil=0;m._claySquashAt=-9}
 clayFx?.clear();hits.length=0;paint();
 const C=canvas.getBoundingClientRect(),B=boardEl.getBoundingClientRect(),k=canvas.width/C.width,top=Math.max(C.top,B.top-B.height*.1),h=B.top+B.height*.93-top,shot=document.createElement('canvas');
 shot.width=Math.round(B.width*k);shot.height=Math.round(h*k);
 shot.getContext('2d').drawImage(canvas,(B.left-C.left)*k,(top-C.top)*k,shot.width,shot.height,0,0,shot.width,shot.height);
 return {canvas:shot,x:B.left,y:top,w:B.width,h};
}
function clear(){stopBoardShake();entries.clear();lastClock=0;hits.length=0;clayFx?.clear();if(paint)paint()}
function flash(m){if(active&&canRender(m)){m._clayFlashUntil=clockTime+.09;m._claySquashAt=clockTime;if(m.big){m.hits=1;m._clayHit=m._kingHitAt=clockTime;m._kingSide=-(m._kingSide||1)}const x=parseFloat(m.el.style.left)/100,y=parseFloat(m.el.style.top)/100,lower=feverField&&m.regionId>=gridSize*gridSize;hits.push([x,y+(lower?1:0),clockTime]);if(hits.length>6)hits.shift();if(m._fxAt)clayFx?.burst(m,clockTime,MG.ArcadeLights?.combo()||0,!!m.golden);MG.ArcadeLights?.hit(document.getElementById(lower?'fever-hole-board':'mole-board'),x,y,gridSize);}}
/* V2290 C 사용자: 맞힌 자리의 금빛이 둘레 두더지 몸에도 비침(0.38초) — 가장 센 빛 하나만 계산 */
const hits=[],NO_LIGHT=[0,0,0];let clayFx=null;
function hitLight(x,y,span){let best=NO_LIGHT,top=0;for(const [hx,hy,t] of hits){const k=(clockTime-t)/.38;if(k<0||k>=1)continue;const dx=(hx-x)*span,dy=(y-hy)*span,i=(1-k)*(1-k),w=i/(1+dx*dx+dy*dy);if(w>top){top=w;best=[dx,dy,i];}}return best;}
/* 사용자: 눌림 탄성 — 맞으면 납작해졌다 띠용 튀며 돌아옴(0.24초) */
/* V2284 C 사용자: 실드 막에 싸인 두더지는 막과 함께 작아지며 내려감 */
function guardShrink(m,squash){if(!m.guard||!m.dying)return squash;const k=1-.5*Math.min(1,sinkDepth(m)/4*1.6);return R.multiply(R.transform({scale:[k,k,k]}),squash)}
function squashOf(m){const k=(clockTime-(m._claySquashAt??-9))/.24;if(k<0||k>=1)return R.transform({});const s=Math.sin(k*Math.PI*2)*(1-k);return R.transform({scale:[1+.14*s,1-.2*s,1+.14*s]})}
function goldenFace(regionId){
 for(const m of entries.values())if(m.regionId===regionId&&m.golden&&!m.dying)return m.goldenFace;
}
MG.MoleOutline={createPass:createOutlinePass,skipMesh:skipOutline,faceJoints:outlineFaceJoints};
MG.ClayRoundOne={kingBlow,captureKing,prepare,dispose,setActive,pauseRendering,setGridSize,setFeverField,setHat,getGridSize:()=>gridSize,renderPop,clock,clear,flash,goldenFace,animalVariant,canRender,clipFor,poseFor,sinkDepth,retreatTranslation,boardShakeOffset,shakeBoard,withdrawProgress,isActive:()=>active};
})(window);
