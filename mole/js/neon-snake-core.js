/* NEON SNAKE v1.1: deterministic grid rules; no DOM, renderer or economy. */
(function(root){'use strict';
 // V2035 C 사용자: 광산 바위 부수는 횟수(라운드 2~8 = 1,1,2,3,3,4,5)
 const WEAPONS_ON=true;
 // V2048 C 사용자: 불덩이를 직접 없애면 10점(정면 타격·부딪히는 순간 타격·타겟팅), 돌에 막히거나 실드·무적으로 막은 건 0점
 const FIREBALL_POINTS=10;
 const ARENAS=Object.freeze(Array.from({length:8},(_,id)=>{
  const width=15+id,height=width,total=width*height;
  // V2051 C 사용자: 버튼판을 납작하게 줄인 만큼 게임판을 세로로 늘림 → 보이는 칸 가로 7 × 세로 10
  return Object.freeze({id,width,height,visibleColumns:7,visibleRows:10,total,stepMs:500-id*30,candyGoal:20+id*5});
 }));
 const DIR=Object.freeze({up:{x:0,y:-1},right:{x:1,y:0},down:{x:0,y:1},left:{x:-1,y:0}}),opposite={up:'down',down:'up',left:'right',right:'left'};
 const same=(a,b)=>a.x===b.x&&a.y===b.y,copy=p=>({x:p.x,y:p.y}),valid=(p,arena)=>p.x>=0&&p.y>=0&&p.x<arena.width&&p.y<arena.height;
 function candy(cell,index,arenaId){
  if((index+1)%6===0)return {...cell,kind:'golden'};
  const food={...cell,kind:'normal'};
  if(arenaId===0)food.color=(index-Math.floor(index/6))%4;
  return food;
 }
 function createState(id=0,playId='snake-'+Date.now(),random=Math.random){
  const a=ARENAS[id];if(!a)throw Error('Unknown arena');
  const x=Math.floor(a.width/2),y=Math.floor(a.height/2);
  const s={playId,arenaId:id,state:'countdown',body:[{x,y}],facing:['right'],direction:'right',queued:null,startReserved:false,initialCountdown:true,score:0,foods:[],collected:0,loot:{coin:0,heart:0,ticket:0},pendingGrowth:0,choiceShown:false,perfectChallenge:false,finalResult:null,settlementComplete:false,tick:0,eventSerial:0,events:[]};
  s.combo=0;s.rocks=[];s.weapons=[];s.weaponTicks=0;s.targetsEnabled=false;s.shield=false;s.invincible=false;
  /* 사용자: 장착 코스튬 효과(타임 키퍼 = 속도 느리게, 세이프 찬스 = 꼬리 안 잃을 확률, 연타 도장 사범 = 먹이 점수 2배 확률) */
  s.cos=root&&root.MoleGame&&root.MoleGame.CostumeTeams?root.MoleGame.CostumeTeams.activeEffects():{};
  const cells=emptyCells(s);
  for(let i=0;i<a.candyGoal;i++){
   const [cell]=cells.splice(randomIndex(cells,random),1);
   s.foods.push(candy(cell,i,id));
  }
  return s;
 }
 function event(s,type,data={}){s.events.push({type,serial:++s.eventSerial,...data});if(s.events.length>32)s.events.shift();}
 function nextPoint(s,d=s.direction){const v=DIR[d];return{x:s.body[0].x+v.x,y:s.body[0].y+v.y};}
 function startSafe(s,d){const p=nextPoint(s,d);return valid(p,ARENAS[s.arenaId])&&!s.body.slice(0,-1).some(q=>same(p,q));}
 function reserve(s,d){if(!DIR[d]||d===opposite[s.direction])return false;
  const starting=s.state==='countdown'&&s.initialCountdown;if(s.state!=='playing'&&!starting)return false;
  if(s.queued||starting&&s.startReserved||starting&&!startSafe(s,d))return false;
  s.queued=d;if(starting)s.startReserved=true;event(s,'direction',{direction:d});return true;
 }
 function emptyCells(s){const a=ARENAS[s.arenaId],occupied=new Set([...s.body,...(s.boss?s.boss.rival.body:[])].map(p=>p.y*a.width+p.x)),out=[];for(let y=0;y<a.height;y++)for(let x=0;x<a.width;x++)if(!occupied.has(y*a.width+x))out.push({x,y});return out;}
 function roll(random){const r=random();if(!Number.isFinite(r)||r<0||r>=1)throw Error('Invalid random source');return r;}
 function randomIndex(cells,random){return Math.floor(roll(random)*cells.length);}
 function placeTargets(s,random=Math.random){
  s.targetsEnabled=true;
  const a=ARENAS[s.arenaId],head=s.body[0];
  const candidates=emptyCells(s).filter(p=>p.x>0&&p.y>0&&p.x<a.width-1&&p.y<a.height-1&&Math.abs(p.x-head.x)+Math.abs(p.y-head.y)>2&&!s.foods.some(f=>same(f,p)));
  // V2039 C 사용자: 바위 개수 2라운드 5개, 3라운드 6개 … 라운드마다 1개씩 늘림
  // V2045 C 사용자: 바위 개수 2배(2라운드 10개, 라운드마다 +2)
  const count=s.arenaId?(s.arenaId+4)*2:0;
  // V2039 C 사용자: 바위는 2라운드부터 1~5타 무작위(방해보다 타격용)
  for(let i=0;i<count&&candidates.length;i++){const hp=1+Math.floor(roll(random)*5);s.rocks.push({...candidates.splice(randomIndex(candidates,random),1)[0],hp,maxHp:hp});}
 }
 // V2035 C 사용자: 광산 바위 = 라운드별 부수는 횟수(2라운드 1번 … 8라운드 5번), 칠 때마다 1 줄고 0이면 부서짐
 function hitRock(s,rock,extra){
  rock.hp=(rock.hp??1)-1;
  if(rock.hp>0){event(s,'rockHit',{x:rock.x,y:rock.y,hp:rock.hp,maxHp:rock.maxHp??1,...extra});return false;}
  // V2048 C 사용자: 돌은 1타당 5점 — 다 부쉈을 때만 그 돌의 타수×5(못 부수면 0점, 타겟팅 포함)
  s.score+=(rock.maxHp??1)*5;
  s.rocks.splice(s.rocks.indexOf(rock),1);return true;
 }
 function punch(s){
  if(s.state!=='playing'||s.finalResult)return false;
  if(s.boss)return bossPunch(s);
  // V2042 C 사용자: 정면 한 칸 앞만 — 미리 눌러 둔 방향(queued)이 아니라 지금 바라보는 쪽
  const direction=s.direction,target=nextPoint(s,direction);
  if(s.monster&&!(s.monster.wait>0)&&!s.monster.aimed&&same(s.monster,target))return breakMonster(s,{direction});
  // V2039 C: 정면에서 다가오는 불덩이는 서로 한 칸씩 움직여 거리가 2칸씩 줄어듦 → 바로 앞 칸만 치면 엇갈려 못 맞힘. 2칸 앞에서 다가오는 것도 침
  // V2040 C 사용자: 멀리서 치면 사라지는 게 이상 → 바로 앞 칸만(마주 오다 엇갈리는 경우는 advanceWeapons 의 '막기'가 코앞에서 부숨)
  const coming=s.weapons.find(w=>same(w,target));
  if(coming){const at={x:coming.x,y:coming.y};s.weapons.splice(s.weapons.indexOf(coming),1);s.score+=FIREBALL_POINTS;event(s,'rockBreak',{...at,direction});return true;}
  const list=s.rocks,index=list.findIndex(item=>same(item,target));
  if(index<0)return false;
  if(list===s.rocks){const rock=list[index];if(!hitRock(s,rock,{direction}))return true;event(s,'rockBreak',{...target,direction,rock:true,maxHp:rock.maxHp??1});return true;}
  list.splice(index,1);event(s,'rockBreak',{...target,direction});return true;
 }
 function targetForShot(s){
  if(s.state!=='playing'||s.finalResult)return null;
  if(s.boss){const rb=s.boss.rival.body;return rb.length>1?{...copy(rb[rb.length-1]),rivalTail:true}:null;}
  const free=l=>l.filter(o=>!o.aimed),head=s.body[0],list=[free(s.monster&&!(s.monster.wait>0)?[s.monster]:[]),free(s.weapons),free(s.rocks),s.rocks].find(l=>l.length)||[];/* 이미 주먹이 날아가는 표적은 나중 순서 */
  return list.reduce((nearest,target)=>!nearest||Math.abs(target.x-head.x)+Math.abs(target.y-head.y)<Math.abs(nearest.x-head.x)+Math.abs(nearest.y-head.y)?target:nearest,null);
 }
 // V2262 C 사용자: 누르는 순간 돌이 먼저 깨지고 주먹은 나중에 도착 → 쏘기(aimFist)와 명중(launchFist)을 나눔. 겨눈 불덩이는 맞을 때까지 그 자리에 멈춤
 function aimFist(s,target){
  if(s.state!=='playing'||s.finalResult||!target)return false;
  if(!target.rivalTail)target.aimed=true;
  event(s,'fistShot',{target,x:target.x,y:target.y,direction:target.direction,origin:copy(s.body[0])});return true;
 }
 function launchFist(s,target){
  if(s.state!=='playing'||s.finalResult||!target)return false;
  if(target.rivalTail){const r=s.boss?.rival;if(!r||r.body.length<2)return false;const at=r.body.pop();r.facing.pop();event(s,'bossTailCut',{by:'me',x:at.x,y:at.y});return true;}
  if(target.monster){if(s.monster!==target)return false;return breakMonster(s,{shot:true});}
  const list=s.weapons.includes(target)?s.weapons:s.rocks,index=list.indexOf(target);
  if(index<0)return false;
  target.aimed=false;
  if(list===s.rocks){if(hitRock(s,target,{shot:true}))event(s,'rockBreak',{x:target.x,y:target.y,rock:true,shot:true,maxHp:target.maxHp??1});return true;}
  list.splice(index,1);s.score+=FIREBALL_POINTS;return true;
 }
 function advanceWeapons(s,head){
  const a=ARENAS[s.arenaId];
  // V2038 C 사용자: 주황 공격물 삭제 → 불덩이 광석으로 교체 완료 후 다시 켬(WEAPONS_ON)
  // V2045 C 사용자: 불덩이 2라운드부터, 1분에 2라운드 5개 → 8라운드 11개(라운드마다 +1). 걸음 시간을 쌓아 60초/개수마다 1개
  if(WEAPONS_ON&&s.targetsEnabled&&s.arenaId>=1&&!s.perfectChallenge&&(s.weaponTicks+=a.stepMs)>=60000/(s.arenaId+4)){
   s.weaponTicks-=60000/(s.arenaId+4);
   const direction=opposite[s.direction],v=DIR[direction];
   const x=v.x?(v.x>0?0:a.width-1):head.x,y=v.y?(v.y>0?0:a.height-1):head.y;
   // V2038 C: 불덩이 광석 — 나타나서 약 0.6초 가장자리에서 경고(wait) 후 직선으로 날아옴
   if(Math.abs(x-head.x)+Math.abs(y-head.y)>3)s.weapons.push({x,y,direction,wait:Math.max(2,Math.round(600/a.stepMs))});
  }
  const body=s.body.slice(0,-1);
  let hit=false;
  s.weapons=s.weapons.filter(weapon=>{
   const v=DIR[weapon.direction],next={x:weapon.x+v.x,y:weapon.y+v.y};
   // V2055 C 사용자: 날아오다 한 번 뚝 끊김 → 이번 걸음에 실제로 움직였는지 기록(그리기는 움직인 걸음만 미끄러지게)
   weapon.moved=false;if(weapon.aimed)return true;/* V2262 C: 돌주먹이 날아오는 중 */
   const waiting=weapon.wait>0;
   if(waiting)weapon.wait--;
   // V2039 C 사용자: 폭탄이 몸을 지나가도 안 죽고 떨어진 곳에서 죽음 → 선두뿐 아니라 몸 어느 칸이든 실제로 닿은 칸에서 맞음(그 칸에서 펑)
   // V2040 C 사용자: 맞으면 끝나는 건 앞칸(선두) 두더지만 — 뒤따르는 몸통에 닿으면 그 자리에서 터지기만 함
   // V2046 C 사용자: 정면에서 날아오는 불덩이를 쳤는데 의문사 → 마주 오면 서로 1칸씩 다가와 바로 앞 칸을 건너뛰고 부딪혔음.
   // 두더지가 걸어가는 중에 마주 오다 엇갈릴 차례면 불덩이가 이번 걸음은 멈춤 → 반드시 정면 한 칸 앞에 한 번 들어와 칠 수 있음
   // V2055 C 사용자: 그 멈춤이 '뚝 끊김'으로 보임 → 멈추지 않음. 엇갈리는 순간 타격 중이면 바로 앞 칸에서 부서지고(10점), 아니면 아래에서 맞음
   if(!waiting&&!same(head,s.body[0])&&weapon.direction===opposite[s.direction]&&same(next,head)&&!same(weapon,head)&&s.guarding){s.score+=FIREBALL_POINTS;event(s,'rockBreak',{x:weapon.x,y:weapon.y,direction:s.direction});return false;}
   const spot=same(weapon,head)?weapon:!waiting&&same(next,head)?next:null;
   // V2042 C 사용자: 뒤 두더지가 불덩이에 맞으면 그 두더지만 없어지고 뒤쪽이 앞으로 붙음(칸 자리는 꼬리 한 칸이 줄고, 모습은 그리기에서 한 칸씩 당김). 실드·무적이면 막음
   if(!spot&&!weapon.jumped){const tail=body.find(c=>same(c,weapon)||!waiting&&same(c,next));if(tail){
    const index=s.body.indexOf(tail);
    // 사용자: 실드는 선두 두더지만 지킴(뒤 두더지는 실드가 있어도 맞음). 무적은 몸 전체
    if(s.invincible)event(s,'invincibleBlock',tail);
    else if(index>0&&s.cos.safeChance&&Math.random()<s.cos.safeChance)event(s,'invincibleBlock',tail);
    else if(index>0){s.body.pop();s.facing.pop();event(s,'tailHit',{index,x:tail.x,y:tail.y});}
    return false;}}
   // V2040 C 사용자: 앞에서 마주 오는 공격물은 타격 중(s.guarding: 버튼 누름·회전·AI)이면 두더지 코앞에서 부서짐
   // V2042 C 사용자: 멀리 있는 게 맞음 → 2칸 앞에서 엇갈리는 건 못 막음, 이미 바로 앞 칸에 들어온 것만
   if(spot===weapon&&s.guarding&&weapon.direction===opposite[s.direction]&&same(spot,head)){s.score+=FIREBALL_POINTS;event(s,'rockBreak',{x:spot.x,y:spot.y,direction:s.direction});return false;}
   if(spot){
    event(s,'weaponHit',{x:spot.x,y:spot.y});
    if(s.shield){s.shield=false;event(s,'shieldBlock',head);}else if(s.invincible)event(s,'invincibleBlock',head);else hit=true;
    return false;
   }
   if(waiting)return true;
   // V2039 C 사용자: 돌 앞에 멈춰 있는데 불덩이가 돌을 뚫고 와서 죽음 → 돌·구멍에 부딪히면 막혀서 터짐
   if(s.rocks.some(r=>same(r,next))){event(s,'weaponBlocked',{x:weapon.x,y:weapon.y});return false;}
   weapon.x=next.x;weapon.y=next.y;weapon.moved=true;
   return valid(weapon,a);
  });
  return hit;
 }
 function autoDirection(s){
  const a=ARENAS[s.arenaId],head=s.body[0],key=p=>p.y*a.width+p.x;
  const blocked=new Set([...s.body,...s.rocks,...s.weapons,...(s.monster?[s.monster,...(s.monster.next?[s.monster.next]:[])]:[]),...(s.boss?s.boss.rival.body:[])].map(key));/* V2164 C: AI 스킬 중엔 라이벌 몸도 피함 */
  for(const weapon of s.weapons){const v=DIR[weapon.direction],p={x:weapon.x+v.x,y:weapon.y+v.y};if(valid(p,a))blocked.add(key(p));}
  const candyCells=new Set(s.foods.filter(f=>f.kind!=='poison').map(key)),queue=[];
  function visit(p,direction,parent=-1){
   const id=key(p);
   if(!valid(p,a)||blocked.has(id))return;
   blocked.add(id);queue.push({...p,direction,parent});
  }
  const firstBlocked=new Set(blocked),choices=[s.direction,...Object.keys(DIR).filter(d=>d!==s.direction&&d!==opposite[s.direction])];
  for(const direction of choices)visit(nextPoint(s,direction),direction);
  let candyDirection,candyAt=-1;
  for(let i=0;i<queue.length&&!candyDirection;i++){
   const p=queue[i];
   if(candyCells.has(key(p))){candyDirection=p.direction;candyAt=i;break;}
   for(const v of Object.values(DIR))visit({x:p.x+v.x,y:p.y+v.y},p.direction,i);
  }
  // 별사탕까지 실제로 따라간 뒤의 몸으로 꼬리까지 길이 남는지 확인(남지 않으면 그 별사탕은 미룸)
  if(candyDirection){
   const path=[];for(let i=candyAt;i>=0;i=queue[i].parent)path.push(queue[i]);
   const grown=s.body.length+Math.max(1,s.pendingGrowth),virtual=[...path,...s.body].slice(0,Math.min(grown,path.length+s.body.length));
   const vTail=virtual[virtual.length-1],wall=new Set([...virtual.slice(0,-1),...s.rocks].map(key)),seen=new Set([key(virtual[0])]),list=[virtual[0]];let ok=virtual.length<3;
   for(let i=0;i<list.length&&!ok;i++)for(const v of Object.values(DIR)){
    const p={x:list[i].x+v.x,y:list[i].y+v.y},id=key(p);
    if(same(p,vTail)){ok=true;break;}
    if(!valid(p,a)||seen.has(id)||wall.has(id))continue;
    seen.add(id);list.push(p);
   }
   if(!ok)candyDirection=undefined;
  }
  // V2031 C 사용자: AI가 별사탕만 쫓다 자기 몸에 갇혀 죽음(480판 중 175번) → 그 방향으로 간 뒤 꼬리까지 길이 남는지(빠져나올 수 있는지) 확인
  const tail=s.body[s.body.length-1],tailId=key(tail);
  function room(start){
   const seen=new Set(firstBlocked);seen.delete(tailId);const list=[start];seen.add(key(start));let tailReached=false;
   for(let i=0;i<list.length;i++){
    for(const v of Object.values(DIR)){
     const p={x:list[i].x+v.x,y:list[i].y+v.y},id=key(p);
     if(id===tailId&&s.body.length>1)tailReached=true;
     if(!valid(p,a)||seen.has(id))continue;
     seen.add(id);list.push(p);
    }
   }
   return {area:list.length,safe:tailReached||s.body.length<3&&list.length>3};
  }
  const options=choices.map(direction=>({direction,p:nextPoint(s,direction)})).filter(o=>valid(o.p,a)&&!firstBlocked.has(key(o.p))).map(o=>({...o,...room(o.p)}));
  const candy=options.find(o=>o.direction===candyDirection);
  if(candy?.safe)return candy.direction;
  const safe=options.filter(o=>o.safe).sort((x,y)=>y.area-x.area)[0];
  return (safe||options.sort((x,y)=>y.area-x.area)[0])?.direction;
 }
 function goldenPrize(random){const r=roll(random);return r<.70?'coin':r<.90?'heart':'ticket';}
 function spawnChallengeCandy(s,random){
  if(s.boss||!s.perfectChallenge||s.foods.length||s.body.length+s.pendingGrowth>=ARENAS[s.arenaId].total)return;
  const cells=emptyCells(s);
  const cell=cells[randomIndex(cells,random)];
  s.foods.push(candy(cell,s.collected,s.arenaId));
  event(s,'foodSpawn');
 }
 function go(s,random=Math.random){if(s.state!=='countdown'||s.finalResult)return false;if(s.initialCountdown){if(s.queued){s.direction=s.queued;s.facing[0]=s.direction;}s.queued=null;s.initialCountdown=false;}s.state='playing';spawnChallengeCandy(s,random);event(s,'go');return true;}
 function finish(s,result){if(s.finalResult||!['gameOver','stageClear','perfectClear','forfeit'].includes(result))return false;s.finalResult=result;s.queued=null;s.state=result==='gameOver'?'collisionAnimation':result;if(result==='perfectClear')s.foods=[];event(s,'finished',{result});return true;}
 // V2042 C: 다음 칸이 자기 몸이고 그 너머(착지 칸)가 맵 안·돌 아님·남는 몸 아님이면 한 칸 뛰어넘을 수 있음(d 없으면 다음 걸음 방향)
 function canJump(s,d=s.queued||s.direction){
  if(s.state!=='playing'||s.finalResult)return false;
  const a=ARENAS[s.arenaId],v=DIR[d],next=nextPoint(s,d),over={x:next.x+v.x,y:next.y+v.y};
  const food=s.foods.some(p=>same(p,next)),growing=s.body.length<a.total&&s.pendingGrowth+(food?1:0)>0,colliders=growing?s.body:s.body.slice(0,-1);
  // V2050 C 사용자: 점프 버튼 활용 — 바로 앞이 자기 몸뿐 아니라 돌·불덩이여도 넘음(착지 칸은 맵 안·돌·불덩이·남는 몸 아님)
  const rival=s.boss?s.boss.rival.body:[];/* V2164 C 사용자: 보스 대결 = 라이벌 몸(머리 빼고)도 뛰어넘음, 착지 칸은 라이벌 몸 아님 */
  if(!colliders.some(p=>same(p,next))&&!s.rocks.some(r=>same(r,next))&&!s.weapons.some(w=>same(w,next))&&!(s.monster&&same(s.monster,next))&&!rival.slice(1).some(p=>same(p,next)))return false;
  const kept=s.body.slice(0,Math.max(0,s.body.length-2));
  return valid(over,a)&&!kept.some(p=>same(p,over))&&!s.rocks.some(r=>same(r,over))&&!s.weapons.some(w=>same(w,over))&&!(s.monster&&same(s.monster,over))&&!rival.some(p=>same(p,over));
 }
 // V2048 C 사용자: 점프 성공 1점, 뒤따르는 두더지도 넘을 때마다 1점 — 뒤쪽 두더지와 같은 칸에 겹친(넘는 중인) 두더지 수
 // V2050 C 사용자: 넘은 불덩이 위를 지나는 뒤 두더지도 연속으로 넘고 마리마다 1점. 돌은 넘어도 0점(사용자: 닿아도 안 죽으니 점프만 하는 꼼수 방지)
 function jumpersOver(s){const last=new Map();s.body.forEach((p,j)=>last.set(p.x+','+p.y,j));let n=0;for(let i=1;i<s.body.length;i++){const p=s.body[i];if(last.get(p.x+','+p.y)>i||s.weapons.some(w=>w.jumped&&same(w,p)))n++;}return n;}
 // V2048 C 사용자: 벽·돌 앞에 막혀 10초 동안 못 움직이면 끝(무적 중엔 시간 멈춤). 한 칸이라도 움직이면 다시 셈. UI 는 stuckMs 로 마지막 3초 카운트다운
 const STUCK_LIMIT=10000;
 function stuck(s,a){if(s.invincible)return false;/* 사용자: 무적일 때는 유지(안 죽고 시간도 그대로 멈춤) */s.stuckMs=(s.stuckMs||0)+a.stepMs;if(s.stuckMs<STUCK_LIMIT)return false;event(s,'stuckOut',{x:s.body[0].x,y:s.body[0].y});finish(s,s.perfectChallenge?'stageClear':'gameOver');s.state='collisionAnimation';return true;}
 function jumperCell(s){const last=new Map();s.body.forEach((p,j)=>last.set(p.x+','+p.y,j));return s.body.find((p,i)=>i>0&&(last.get(p.x+','+p.y)>i||s.weapons.some(w=>w.jumped&&same(w,p))))||s.body[0];}
 function baseTick(s,random=Math.random){if(s.state!=='playing'||s.finalResult)return false;
  if(s.queued)s.direction=s.queued;s.queued=null;
  const a=ARENAS[s.arenaId],next=nextPoint(s),foodIndex=s.foods.findIndex(p=>same(p,next)),food=s.foods[foodIndex],gain=food?(food.kind==='golden'?3:food.kind==='poison'?0:1):0,growing=s.body.length<a.total&&(s.pendingGrowth+gain>0),colliders=growing?s.body:s.body.slice(0,-1);
  const beast=!!s.monster&&!(s.monster.wait>0)&&same(s.monster,next),blocked=beast||s.rocks.some(rock=>same(rock,next)),hazard=s.rocks.find(rock=>rock.hazard&&same(rock,next));
  // V2030 C: 돌주먹 무적 중 벽 = 멈춰 대기. V2039 C 사용자(C안): 무적 아니어도 벽에 닿으면 죽지 않고 벽 앞에서 멈춤 +
  // 부딪힌 순간 1번만 꼬리 1마리 잃음(무적 중엔 벌칙 없음, 다시 움직이면 초기화). 기다리는 동안 공격물은 계속 진행
  if(!valid(next,a)){
   s.facing[0]=s.direction;
   if(advanceWeapons(s,s.body[0])){finish(s,s.perfectChallenge?'stageClear':'gameOver');s.state='collisionAnimation';return false;}
   if(stuck(s,a))return false;
   if(!s.invincible&&!s.wallBumped){
    s.wallBumped=true;const safe=s.cos.safeChance&&Math.random()<s.cos.safeChance,lost=!safe&&s.body.length>1?s.body.pop():null;if(lost)s.facing.pop();
    event(s,'wallBump',{x:s.body[0].x,y:s.body[0].y,lost:!!lost,tail:lost});
   }
   return false;
  }
  // V2042 C 사용자: 자기 몸에 막혀 갈 수 없을 때 그 몸 한 칸을 폴짝 뛰어넘음(이번 걸음에 2칸: 몸 칸에 겹쳐 지나 바로 다음 칸에 착지).
  // 뒤따르는 두더지도 그 칸을 지날 때 차례로 넘음(겹친 칸 = 그리기에서 공중). 착지 칸이 맵 밖·돌·남는 몸이면 못 넘고 원래대로 끝
  // V2044 C 사용자: 광장·돌주먹 모두 넘을 수 있는 순간 '점프' 버튼을 눌러 둔 때(jumpArmed)만 넘음(AI 중엔 UI 가 알아서 누름)
  const armed=s.jumpArmed;s.jumpArmed=false;
  if(armed&&canJump(s)){
   const v=DIR[s.direction],over={x:next.x+v.x,y:next.y+v.y};
   {
    // V2050 C 사용자: 넘은 불덩이는 두더지 줄 전체 밑으로 지나감(아무도 안 맞음)
    for(const w of s.weapons)if(same(w,next))w.jumped=true;
    const overRock=s.rocks.some(r=>same(r,next));
    if(advanceWeapons(s,over)){finish(s,s.perfectChallenge?'stageClear':'gameOver');s.state='collisionAnimation';return false;}
    const landIndex=s.foods.findIndex(p=>same(p,over)),land0=s.foods[landIndex],poisonLand=land0?.kind==='poison',land=poisonLand?null:land0,landGain=land?(land.kind==='golden'?3:1):0,oldFacing=s.facing.slice();
    s.body.unshift(over,next);s.body.pop();s.body.pop();
    s.facing=[s.direction,s.direction,...oldFacing].slice(0,s.body.length);
    s.wallBumped=false;s.stuckMs=0;s.tick++;const jumpPoints=(overRock?0:1)+jumpersOver(s);s.score+=jumpPoints;event(s,'selfJump',{x:over.x,y:over.y,points:jumpPoints});
    if(poisonLand){s.foods.splice(landIndex,1);eatPoison(s,over);}
    if(land){
     const points=(land.kind==='golden'?50:10)*(s.cos.doubleHitChance&&Math.random()<s.cos.doubleHitChance?2:1),prize=s.arenaId===0&&!s.boss?(land.kind==='golden'?goldenPrize(random):'coin'):null;
     if(prize)s.loot[prize]++;
     s.combo++;s.score+=points;s.collected++;s.foods.splice(landIndex,1);event(s,'eat',{kind:land.kind,points,prize,x:over.x,y:over.y});
     s.pendingGrowth=Math.min(a.total-s.body.length,s.pendingGrowth+landGain);
    }
    if(s.collected>=a.candyGoal&&!s.choiceShown){s.choiceShown=true;s.state='clearChoice';event(s,'clearChoice');}
    if(s.state==='playing')spawnChallengeCandy(s,random);event(s,'tick');return true;
   }
  }
  if(colliders.some(p=>same(p,next))||advanceWeapons(s,blocked?s.body[0]:next)){
   finish(s,s.perfectChallenge?'stageClear':'gameOver');
   s.state='collisionAnimation';
   return false;
  }
  if(blocked){s.facing[0]=s.direction;if(beast&&!s.wallBumped){s.wallBumped=true;meetMonster(s,next);if(s.finalResult||!s.monster)return false;}/* V2256 C 사용자: 보스 필살기 불길·물 벽 = 벽처럼 멈추고 부딪힌 순간 꼬리 1마리(실드 1번·무적 막음) */if(hazard&&!s.wallBumped&&!s.invincible){s.wallBumped=true;if(s.shield){s.shield=false;event(s,'shieldBlock',s.body[0]);}else{const lost=loseMine(s);event(s,'hazardBump',{x:next.x,y:next.y,kind:hazard.hazard,lost});}}stuck(s,a);return false;}
  const prize=food&&s.arenaId===0&&!s.boss?(food.kind==='golden'?goldenPrize(random):'coin'):null;
  s.wallBumped=false;s.stuckMs=0;
  const before=s.body.map(copy);s.body.unshift(next);if(!growing)s.body.pop();
  s.facing=s.body.map((p,i)=>{const oldIndex=Math.min(i,before.length-1),old=before[oldIndex];const dx=p.x-old.x,dy=p.y-old.y;return dx>0?'right':dx<0?'left':dy>0?'down':dy<0?'up':s.facing[oldIndex]||s.direction;});
  s.tick++;{const n=jumpersOver(s);if(n){s.score+=n;const p=jumperCell(s);event(s,'jumpScore',{x:p.x,y:p.y,points:n});}}
  if(food&&food.kind==='poison'){s.foods.splice(foodIndex,1);eatPoison(s,next);}
  else if(food){
   const points=(food.kind==='golden'?50:10)*(s.cos.doubleHitChance&&Math.random()<s.cos.doubleHitChance?2:1);
   if(prize)s.loot[prize]++;
   s.combo++;
   s.score+=points;s.collected++;s.foods.splice(foodIndex,1);event(s,'eat',{kind:food.kind,points,prize,x:next.x,y:next.y});
  }
  s.pendingGrowth=Math.max(0,Math.min(a.total-s.body.length,s.pendingGrowth+gain-(growing?1:0)));
  if(s.body.length===a.total){s.pendingGrowth=0;finish(s,'perfectClear');return true;}
  if(s.collected>=a.candyGoal&&!s.choiceShown){s.choiceShown=true;s.state='clearChoice';event(s,'clearChoice');}
  if(s.state==='playing')spawnChallengeCandy(s,random);event(s,'tick');return true;
 }

 // V2325 C 사용자: 일반 라운드에도 스릴 — 픽셀 괴물(2라운드부터, 별 40%를 먹으면 판 끝에서 등장). 선두나 꼬리 끝 5칸 중 가까운 쪽을 노리고 쫓아옴. 꼬리는 한 마리씩 먹고, 선두를 먹으면 하트 1개를 잃음(하트가 없으면 끝).
 // 두더지보다 느려서 곧게 달리면 못 잡지만, 돌아설 때 질러와 물음. 실드 1번·무적이 막고 괴물은 3초 기절.
 // 돌주먹(펀치·타겟팅)으로 반격하면 산산조각, 빼앗긴 꼬리를 돌려받음. 별이 3개 남으면 빨라짐
 const MONSTER_FROM=.4,MONSTER_WAIT_MS=1500,MONSTER_CHEW_MS=2000,MONSTER_STUN_MS=3000,MONSTER_LEAVE_MS=6000,MONSTER_POINTS=50,LAST_STARS=3,MONSTER_REACH=5;
 // 사용자: 돌주먹은 반격 가능 + "할 수 있으면 기절보다 부서지게" → 한 방에 산산조각, 먹힌 꼬리를 모두 돌려받고 50점. 잠시 뒤 더 화난(빠른) 괴물이 다시 나옴
 const TUNE={base:.74,rage:.03,back:6000,angry:2};
 function breakMonster(s,extra){
  const m=s.monster,back=Math.min(m.ate,Math.max(0,ARENAS[s.arenaId].total-s.body.length-s.pendingGrowth));
  s.monster=null;s.monsterCd=TUNE.back;s.monsterRage=(s.monsterRage||0)+1;s.score+=MONSTER_POINTS;s.pendingGrowth+=back;
  event(s,'monsterBreak',{x:m.x,y:m.y,back,points:MONSTER_POINTS,...extra});return true;
 }
 function stunMonster(s,ms=MONSTER_STUN_MS){const m=s.monster;m.rest=ms;m.stunned=true;m.next=null;m.acc=m.from=0;}
 // 막았으면 true (실드 1번·무적·세이프 찬스)
 function guardTail(s,at){
  if(s.invincible){event(s,'invincibleBlock',at);return true;}
  if(s.shield){s.shield=false;event(s,'shieldBlock',s.body[0]);return true;}
  if(s.cos.safeChance&&Math.random()<s.cos.safeChance){event(s,'invincibleBlock',at);return true;}
  return false;
 }
 function meetMonster(s,at){
  const m=s.monster;if(s.guarding&&same(m,nextPoint(s))){breakMonster(s,{direction:s.direction});return;}/* 불덩이처럼, 부딪히는 순간 치고 있으면 반격 */
  if(m.rest>0)return;/* 기절했거나 씹는 중인 괴물은 막고만 있음 */
  if(guardTail(s,at)){stunMonster(s);return;}
  // 사용자: 픽셀 괴물은 선두 두더지를 먹을 수 있어 + "하트가 하나 사라져야지" → 선두가 먹히면 하트 1개를 잃고 다음 두더지가 선두가 됨(괴물은 배불러 사라졌다 6초 뒤 다시). 남은 하트가 없으면 끝
  if(s.takeHeart?.()){
   const eaten=copy(s.body[0]);s.monster=null;s.monsterCd=MONSTER_LEAVE_MS;s.queued=null;s.wallBumped=false;s.stuckMs=0;
   if(s.body.length>1){s.body.shift();s.facing.shift();s.direction=s.facing[0]||s.direction;}
   event(s,'monsterEat',{x:eaten.x,y:eaten.y,heart:true});return;
  }
  m.next=null;m.from=m.acc=0;m.rest=MONSTER_CHEW_MS;m.x=s.body[0].x;m.y=s.body[0].y;event(s,'monsterEat',{x:m.x,y:m.y});finish(s,'gameOver');
 }
 // 처음엔 선두·꼬리 중 가까운 쪽. 꼬리를 2마리 먹었거나 한 번 부서졌다 다시 온 괴물은 선두를 노리고 가는 길 앞을 막아섬(모의 시험에서 이래야 정면 승부가 생김)
 function monsterRoute(s,m){
  const a=ARENAS[s.arenaId],key=p=>p.y*a.width+p.x,from=s.body.length>1?Math.max(1,s.body.length-MONSTER_REACH):0,angry=m.ate>=TUNE.angry||s.monsterRage>0,goals=new Set((angry?[s.body[0]]:[s.body[0],...s.body.slice(from)]).map(key));
  if(angry){const v=DIR[s.direction];for(let n=1;n<=2;n++){const q={x:s.body[0].x+v.x*n,y:s.body[0].y+v.y*n};if(!valid(q,a)||s.rocks.some(r=>same(r,q))||s.body.some(b=>same(b,q)))break;if(!same(q,m))goals.add(key(q));}}
  const seen=new Set([...s.rocks,...s.body.slice(1,angry?s.body.length:from)].map(key)),queue=[{x:m.x,y:m.y,first:null,far:0}];seen.add(key(m));
  for(let i=0;i<queue.length;i++){
   const p=queue[i];
   for(const v of Object.values(DIR)){
    const q={x:p.x+v.x,y:p.y+v.y},id=key(q);if(!valid(q,a)||seen.has(id))continue;
    seen.add(id);const step={...q,first:p.first||q,far:p.far+1};if(goals.has(id))return step;queue.push(step);
   }
  }
  return null;
 }
 function monsterStep(s,random){
  const a=ARENAS[s.arenaId],dt=a.stepMs,left=a.candyGoal-s.collected;
  if(!s.lastRush&&left>0&&left<=LAST_STARS){s.lastRush=true;event(s,'lastRush');}
  let m=s.monster;
  if(!m){
   if((s.monsterCd=(s.monsterCd||0)-dt)>0||s.collected<a.candyGoal*MONSTER_FROM)return;
   const tail=s.body[s.body.length-1],head=s.body[0],edge=emptyCells(s).filter(p=>(p.x===0||p.y===0||p.x===a.width-1||p.y===a.height-1)&&!s.rocks.some(r=>same(r,p))&&dist2(p,tail)>=6&&dist2(p,head)>=5);
   if(!edge.length)return;
   edge.sort((p,q)=>dist2(p,tail)-dist2(q,tail));const at=edge[Math.floor(roll(random)*Math.min(8,edge.length))];
   s.monster={monster:true,x:at.x,y:at.y,next:null,from:0,acc:0,wait:MONSTER_WAIT_MS,rest:0,stunned:false,ate:0,far:9};event(s,'monsterWarn',copy(at));return;
  }
  const was=m.acc;m.from=was;
  if(m.aimed)return;/* 돌주먹이 날아오는 중 */
  if(m.wait>0){m.wait-=dt;return;}
  if(m.rest>0){if((m.rest-=dt)<=0)m.stunned=false;return;}
  const bitten=p=>{const i=s.body.findIndex((c,k)=>k>=Math.max(1,s.body.length-MONSTER_REACH)&&same(c,p));return i>0;};
  if(!m.next){const r=monsterRoute(s,m);m.far=r?r.far:9;if(!r)return;m.next=copy(r.first);}
  m.acc+=Math.min(.97,TUNE.base+s.arenaId*.025+(s.monsterRage||0)*TUNE.rage+(s.lastRush?.1:0));
  if(m.acc<1)return;
  const to=m.next,bite=bitten(to),over=m.acc-1,step=()=>{m.old={x:m.x,y:m.y};m.x=to.x;m.y=to.y;m.from=was-1;};m.next=null;m.from=m.acc=0;
  if(bite){
   if(guardTail(s,to)){stunMonster(s);return;}
   s.body.pop();s.facing.pop();m.ate++;step();m.rest=MONSTER_CHEW_MS;event(s,'monsterBite',{x:to.x,y:to.y,ate:m.ate});return;
  }
  if(same(to,s.body[0])){meetMonster(s,to);return;}
  if(s.body.some(p=>same(p,to))||s.rocks.some(r=>same(r,to)))return;
  step();const r=monsterRoute(s,m);m.far=r?r.far:9;if(r){m.next=copy(r.first);m.acc=over;}
 }
 // V2164 C 사용자: 보스 대결 — 목표 별을 다 먹으면(기록 도전 대신) 라이벌 두더지 줄과 대결. 판 30% 별(다시 안 생김), 끝꼬리에 닿으면 1마리 뺏음,
 // 몸 중간을 들이받으면 멈추고 1마리 잃음(벽과 같음), 머리끼리 = 둘 다 1마리씩, 별이 다 없어지거나 90초 → 꼬리가 더 긴 쪽 승리. 스테이지마다 보스 1명(8명)
 const BOSSES=Object.freeze([
  {ko:'꼬마 불꽃',en:'Little Flame',color:'#ff4a3d',speed:.95,smart:.78},
  {ko:'주황 돌풍',en:'Orange Gust',color:'#ff9a2e',speed:1,smart:.82,dash:true},
  {ko:'번개 두더지',en:'Thunder Mole',color:'#ffe03a',speed:1.05,smart:.87},
  {ko:'독초 두더지',en:'Venom Mole',color:'#4fdc6a',speed:1.1,smart:.92,bigFirst:true},
  {ko:'얼음 두더지',en:'Frost Mole',color:'#7fe0ff',speed:1.12,smart:.94,hunt:true},
  {ko:'심해 두더지',en:'Abyss Mole',color:'#3d7bff',speed:1.13,smart:.96,hunt:true,jump:true},
  {ko:'그림자 두더지',en:'Shadow Mole',color:'#a65cff',speed:1.15,smart:.98,hunt:true,jump:true},
  {ko:'황금 대왕',en:'Golden King',color:'#ffc83a',speed:.95,smart:1,hunt:true,jump:true,attack:true}
 ]);
 const BOSS_MS=90000,BOSS_FOOD=.3,STUN_MS=3000,STUN_IMMUNE_MS=2000,KING_STUN_MS=2000,KING_PUNCH_MS=4000,KING_FIST_MS=8000;
 const ticksFor=(s,ms)=>Math.max(1,Math.ceil(ms/ARENAS[s.arenaId].stepMs));
 const lengthOf=(body,pending)=>body.length+pending;
 function startBoss(s,random){
  const a=ARENAS[s.arenaId],head=s.body[0];
  const groundTailBonus=finalScore(s)-s.score;
  s.foods.length=0;s.body=[copy(head)];s.facing=[s.facing[0]||s.direction];s.pendingGrowth=0;/* V2167 C 사용자: 보스전은 나·보스 모두 한 마리부터 */
  const free=emptyCells(s),dist=p=>Math.abs(p.x-head.x)+Math.abs(p.y-head.y);
  const far=free.filter(p=>p.x>0&&p.y>0&&p.x<a.width-1&&p.y<a.height-1).sort((p,q)=>dist(q)-dist(p))[0]||free[0];
  const dx=head.x-far.x,dy=head.y-far.y,dir=Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up');
  s.boss={id:s.arenaId,ms:0,limit:BOSS_MS,won:null,groundTailBonus,stunMe:0,punchCd:0,fistMs:0,clash:false,skill:{cd:SKILL_FIRST_MS,warn:null,fireMs:0},ice:[],
   rival:{body:[copy(far)],facing:[dir],direction:dir,pending:0,stun:0,immune:0,acc:0,bumped:false}};
  const near=p=>dist(p)<=1||Math.abs(p.x-far.x)+Math.abs(p.y-far.y)<=1;
  const cells=emptyCells(s).filter(p=>!near(p)),count=Math.floor(a.total*BOSS_FOOD);
  for(let i=0;i<count&&cells.length;i++){const [cell]=cells.splice(randomIndex(cells,random),1);s.foods.push(candy(cell,i,s.arenaId));}
  event(s,'bossStart',{id:s.arenaId});
 }
 function loseMine(s){if(s.invincible||s.body.length<2)return false;s.body.pop();s.facing.pop();return true;}
 function loseRival(r){if(r.body.length<2)return false;r.body.pop();r.facing.pop();return true;}
 // 돌주먹 PUNCH: 바로 앞이 라이벌 머리면 3초 기절(깨어난 뒤 2초는 다시 기절 안 함)
 function bossPunch(s){
  const r=s.boss.rival,t=nextPoint(s,s.direction);
  if(!same(r.body[0],t)||r.immune>0)return false;
  r.stun=ticksFor(s,STUN_MS);r.immune=r.stun+ticksFor(s,STUN_IMMUNE_MS);
  event(s,'bossStun',{x:t.x,y:t.y,direction:s.direction});return true;
 }
 function rivalOptions(s,r,a){
  const head=r.body[0],own=r.pending>0?r.body:r.body.slice(0,-1),out=[];
  for(const k of Object.keys(DIR)){
   if(r.body.length>1&&k===opposite[r.direction])continue;
   const v=DIR[k],n={x:head.x+v.x,y:head.y+v.y},o={x:n.x+v.x,y:n.y+v.y};if(!valid(n,a))continue;
   const mi=s.body.findIndex(p=>same(p,n)),ownHit=own.slice(1).some(q=>same(q,n));
   if(!ownHit&&(mi<0||(mi===s.body.length-1&&mi>0)))out.push({k,jump:false});
   else if(mi!==0&&valid(o,a)&&!s.body.some(q=>same(q,o))&&!r.body.some(q=>same(q,o)))out.push({k,jump:true});
  }
  return out;
 }
 function rivalMove(s,random){
  const b=s.boss,r=b.rival,boss=BOSSES[b.id],a=ARENAS[s.arenaId],head=r.body[0],myTail=s.body[s.body.length-1];
  const hunting=boss.hunt&&s.body.length>1&&Math.abs(myTail.x-head.x)+Math.abs(myTail.y-head.y)<=8;
  let foods=hunting?[myTail]:s.foods.filter(f=>f.kind!=='poison');/* V2256 C: 보스는 독 별을 먹지 않음 */
  if(boss.bigFirst&&!hunting){const big=s.foods.filter(f=>f.kind==='golden');if(big.length)foods=big;}
  let d=autoDirection({arenaId:s.arenaId,body:r.body,rocks:hunting?s.body.slice(0,-1):s.body,weapons:[],foods,direction:r.direction,pendingGrowth:r.pending});
  if(roll(random)>boss.smart){
   const free=Object.keys(DIR).filter(k=>k!==opposite[r.direction]).filter(k=>{const v=DIR[k],p={x:head.x+v.x,y:head.y+v.y};return valid(p,a)&&!r.body.slice(0,-1).some(q=>same(q,p))&&!s.body.some(q=>same(q,p));});
   if(free.length)d=free[Math.floor(roll(random)*free.length)];
  }
  /* V2167 C 사용자: 보스가 길이 막혀 멈추던 것 개선 — 고른 길이 막히면 다른 빈 길, 없으면 내 몸·자기 몸을 뛰어넘는 길(모든 보스 점프 가능) */
  let opts=rivalOptions(s,r,a);
  /* V2256 C 사용자: 벽에 막혀 갈 길이 없으면 자기 몸을 통과해서 빠져나옴(내 몸·맵 밖은 안 됨, 넓은 쪽으로) */
  let through=false;
  if(!opts.length&&r.body.length>1){const pass=Object.keys(DIR).filter(k=>k!==opposite[r.direction]).map(k=>({k,p:{x:head.x+DIR[k].x,y:head.y+DIR[k].y}})).filter(o=>valid(o.p,a)&&!s.body.some(q=>same(q,o.p)));
   if(pass.length){const open=o=>Object.values(DIR).filter(w=>{const q={x:o.p.x+w.x,y:o.p.y+w.y};return valid(q,a)&&!r.body.some(c=>same(c,q))&&!s.body.some(c=>same(c,q));}).length;d=pass.sort((x,y)=>open(y)-open(x))[0].k;through=true;}}
  /* 그래도 못 나가면(내 몸에 둘러싸임) 몸을 뒤집어 꼬리 쪽으로 빠져나감 */
  if(!through&&!opts.length&&r.body.length>1){r.body.reverse();const t=r.body[0],n=r.body[1];r.direction=t.x>n.x?'right':t.x<n.x?'left':t.y>n.y?'down':'up';r.facing=r.body.map(()=>r.direction);event(s,'bossTurn',copy(t));opts=rivalOptions(s,r,a);d=null;}
  /* 들어가면 갇히는 길(빈 공간이 몸 길이보다 작음)은 피하고 넓은 쪽으로 */
  const room=o=>{const v=DIR[o.k],h=r.body[0];let st=o.jump?{x:h.x+2*v.x,y:h.y+2*v.y}:{x:h.x+v.x,y:h.y+v.y};const seen=new Set([st.x+','+st.y]),q=[st],busy=p=>s.body.some(c=>same(c,p))||r.body.some(c=>same(c,p));while(q.length&&seen.size<=r.body.length+4){const c=q.pop();for(const w of Object.values(DIR)){const n2={x:c.x+w.x,y:c.y+w.y},key=n2.x+','+n2.y;if(!seen.has(key)&&valid(n2,a)&&!busy(n2)){seen.add(key);q.push(n2);}}}return seen.size;};
  if(opts.length&&!through){const sized=opts.map(o=>({o,n:room(o)})),need=r.body.length+2,cur=sized.find(x=>x.o.k===d);
   if(!cur||cur.n<need){const ok=sized.filter(x=>x.n>=need),pool=ok.length?ok:[sized.reduce((m,x)=>x.n>m.n?x:m)];const plain=pool.filter(x=>!x.o.jump),pick=plain.length?plain:pool;d=pick[Math.floor(roll(random)*pick.length)].o.k;}}
  if(!d)return;
  const now=r.body[0],v=DIR[d],next={x:now.x+v.x,y:now.y+v.y};/* V2258 C: 몸을 뒤집은 뒤엔 새 머리 자리에서 계산(줄이 끊기던 것) */
  r.direction=d;r.facing[0]=d;
  if(!valid(next,a))return;
  const mi=s.body.findIndex(p=>same(p,next));
  let path=[next];
  if(mi>=0){
   if(mi===0){if(!b.clash){b.clash=true;loseMine(s);loseRival(r);event(s,'bossClash',{x:next.x,y:next.y});}return;}
   if(mi===s.body.length-1){
    if(s.shield){s.shield=false;event(s,'shieldBlock',s.body[0]);return;}
    if(s.invincible){event(s,'invincibleBlock',next);return;}
    s.body.pop();s.facing.pop();r.pending++;event(s,'bossSteal',{by:'rival',x:next.x,y:next.y});
   }else{
    const over={x:next.x+v.x,y:next.y+v.y};
    if(valid(over,a)&&!s.body.some(q=>same(q,over))&&!r.body.some(q=>same(q,over)))path=[over,next];
    else{if(!r.bumped){r.bumped=true;loseRival(r);event(s,'bossBump',{by:'rival',x:next.x,y:next.y});}return;}
   }
  }
  const colliders=r.pending>0?r.body:r.body.slice(0,-1);
  if(!through&&path.length===1&&colliders.some(q=>same(q,next))){const over={x:next.x+v.x,y:next.y+v.y};if(valid(over,a)&&!s.body.some(q=>same(q,over))&&!r.body.some(q=>same(q,over)))path=[over,next];else return;}
  if(!through&&path.some((p,i)=>i===0&&colliders.some(q=>same(q,p))))return;
  if(through)event(s,'bossPass',{x:next.x,y:next.y});
  r.bumped=false;b.clash=false;
  for(const p of path.slice().reverse()){
   const fi=s.foods.findIndex(f=>same(f,p)&&f.kind!=='poison');
   if(fi>=0){const food=s.foods[fi];r.pending+=food.kind==='golden'?3:1;s.foods.splice(fi,1);event(s,'bossEat',{x:p.x,y:p.y,kind:food.kind});}
   r.body.unshift(copy(p));r.facing.unshift(d);
   if(r.pending>0)r.pending--;else{const left=r.body.pop();r.facing.pop();dropFire(s,left);}
  }
  if(path.length>1)event(s,'bossJump',{x:path[0].x,y:path[0].y});
 }
 // 황금 대왕: 바로 앞에 내 두더지가 있으면 펀치(나 2초 기절), 8초마다 돌주먹으로 내 끝꼬리 1마리 없앰. 실드 1번·무적은 막음
 function kingAttack(s){
  const b=s.boss,r=b.rival,a=ARENAS[s.arenaId],h=r.body[0],v=DIR[r.direction],front={x:h.x+v.x,y:h.y+v.y};
  if(b.punchCd<=0&&s.body.some(p=>same(p,front))){
   b.punchCd=KING_PUNCH_MS;event(s,'bossPunch',{x:front.x,y:front.y,direction:r.direction});
   if(s.shield){s.shield=false;event(s,'shieldBlock',s.body[0]);}else if(s.invincible)event(s,'invincibleBlock',s.body[0]);else{b.stunMe=ticksFor(s,KING_STUN_MS);event(s,'meStunned',copy(s.body[0]));}
  }
  b.fistMs+=a.stepMs;
  if(b.fistMs>=KING_FIST_MS&&s.body.length>1){
   b.fistMs=0;const tail=s.body[s.body.length-1];
   event(s,'fistShot',{x:tail.x,y:tail.y,origin:copy(h),face:r.direction,boss:true});
   if(s.shield){s.shield=false;event(s,'shieldBlock',s.body[0]);}else if(s.invincible)event(s,'invincibleBlock',tail);else{s.body.pop();s.facing.pop();event(s,'bossTailCut',{by:'rival',x:tail.x,y:tail.y});}
  }
 }
 function rivalStep(s,random){
  const b=s.boss,r=b.rival,boss=BOSSES[b.id];
  if(r.immune>0)r.immune--;
  if(r.stun>0){r.stun--;return;}
  r.acc+=boss.speed+(boss.dash&&roll(random)<.08?1:0);
  while(r.acc>=1&&s.state==='playing'&&!s.finalResult){r.acc-=1;rivalMove(s,random);}
  if(boss.attack)kingAttack(s);
 }
 // V2256 C 사용자: 보스마다 필살기 — 시작 7초 뒤 첫 사용, 이후 9초마다(V2259 C 사용자: 더 어렵게, 전엔 10초·12초), 쓰기 1.5초 전 경고(보스 머리 위 ! + 위험한 칸 깜빡임). 실드 1번·무적 막음.
 // 1 불길 꼬리(3초 동안 지나간 칸에 4초 불) 2 돌풍(한 줄: 머리가 있으면 2칸 밀림, 막히면 꼬리 1마리) 3 번개 십자(가는 길 3칸 앞을 가로지르는 줄 + 옆으로 2칸 비킨 나란한 줄: 머리=1.5초 기절, 몸=줄마다 1마리) 4 독 별 3개(먹으면 꼬리 1마리, 15초 뒤 사라짐)
 // 5 얼음 바닥(3×3 두 곳 5초, 위에서는 방향 못 바꿈, 바로 앞이 내 몸이면 바꿀 수 있음) 6 물 벽(한 줄 4칸 4초, JUMP 로 넘음) 7 순간이동(내게 가장 가까운 별 옆으로) 8 황금 대왕 = 1~7 중 무작위
 const SKILLS=['fire','gust','bolt','poison','ice','water','shadow'];
 const SKILL_FIRST_MS=7000,SKILL_EVERY_MS=9000,SKILL_WARN_MS=1500,FIRE_TRAIL_MS=5000,FIRE_MS=6000,SPOT_FIRE_MS=5000,BOLT_STUN_MS=1500,POISON_MS=15000,ICE_MS=5000,FREEZE_MS=2000,FREEZE_SAFE_MS=1500,WATER_MS=4000;
 function eatPoison(s,at){
  event(s,'poisonEat',{x:at.x,y:at.y});
  if(s.invincible){event(s,'invincibleBlock',at);return;}
  if(s.shield){s.shield=false;event(s,'shieldBlock',s.body[0]);return;}
  if(loseMine(s))event(s,'bossTailCut',{by:'rival',x:at.x,y:at.y,kind:'poison'});
 }
 function dropFire(s,p){const b=s.boss;if(!b||!b.skill||b.skill.fireMs<=0||!p)return;if(s.body.some(q=>same(q,p))||s.rocks.some(q=>same(q,p))||s.foods.some(q=>same(q,p)))return;s.rocks.push({x:p.x,y:p.y,hazard:'fire',ms:FIRE_MS});}
 const dist2=(p,q)=>Math.abs(p.x-q.x)+Math.abs(p.y-q.y);
 function freeCell(s,p){const a=ARENAS[s.arenaId];return valid(p,a)&&!s.body.some(q=>same(q,p))&&!s.boss.rival.body.some(q=>same(q,p))&&!s.foods.some(q=>same(q,p))&&!s.rocks.some(q=>same(q,p));}
 function skillPlan(s,kind,random){
  const b=s.boss,a=ARENAS[s.arenaId],head=s.body[0],v=DIR[s.direction],plan={kind,cells:[]};
  const clampIn=(p,m)=>({x:Math.max(m,Math.min(a.width-1-m,p.x)),y:Math.max(m,Math.min(a.height-1-m,p.y))});
  const stars=()=>s.foods.filter(f=>f.kind!=='poison').sort((p,q)=>dist2(p,head)-dist2(q,head));
  /* V2256 C 사용자: 주황 돌풍 = 나를 공격 — 내 머리 지나는 한 줄에 돌풍, 바람 방향으로 2칸 밀어냄 */
  /* V2261 C 사용자: 스킬이 어렵지 않음 → 모든 스킬 개소 3배 */
  const size=v.x?a.height:a.width,at=v.x?head.y:head.x,addLine=l=>{const n=l.axis==='row'?a.width:a.height;for(let i=0;i<n;i++){const p=l.axis==='row'?{x:i,y:l.line}:{x:l.line,y:i};if(!plan.cells.some(q=>same(q,p)))plan.cells.push(p);}};
  if(kind==='fire'){const pool=emptyCells(s).filter(p=>freeCell(s,p)&&dist2(p,head)>=2&&dist2(p,head)<=6);while(plan.cells.length<9&&pool.length){const p=pool.splice(randomIndex(pool,random),1)[0];if(plan.cells.every(q=>dist2(p,q)>1))plan.cells.push(p);}}
  else if(kind==='gust'){plan.axis=v.x?'row':'col';plan.dir=s.direction;plan.lines=[at,at-2,at+2].filter(l=>l>=0&&l<size);if(plan.lines.length<3){const extra=at-4>=0?at-4:at+4;if(extra<size)plan.lines.push(extra);}for(const line of plan.lines)addLine({axis:plan.axis,line});}
  else if(kind==='bolt'){
   // 여섯 줄: 가는 길을 가로막는 세 줄(앞 3·6칸, 뒤 3칸) + 나란한 세 줄(옆 2·-3·5칸). 사이 칸은 안전
   const len=v.x?a.width:a.height,pos=v.x?head.x:head.y,sg=v.x||v.y,flip=roll(random)<.5?1:-1,uniq=l=>[...new Set(l)];
   const cross=uniq([pos+3*sg,pos+6*sg,pos-3*sg].filter(l=>l>=0&&l<len)),side=uniq([at+2*flip,at-3*flip,at+5*flip].filter(l=>l>=0&&l<size));
   plan.lines=[...cross.map(line=>({axis:v.x?'col':'row',line})),...side.map(line=>({axis:v.x?'row':'col',line}))];plan.lines.forEach(addLine);
  }
  else if(kind==='poison'){const pool=emptyCells(s).filter(p=>freeCell(s,p)&&dist2(p,head)>=2&&dist2(p,head)<=7);for(let i=0;i<9&&pool.length;i++)plan.cells.push(pool.splice(randomIndex(pool,random),1)[0]);}
  else if(kind==='ice'){
   const centers=[clampIn({x:head.x+v.x*3,y:head.y+v.y*3},1)],pool=emptyCells(s).filter(p=>p.x>0&&p.y>0&&p.x<a.width-1&&p.y<a.height-1&&dist2(p,head)<=11&&(Math.abs(p.x-head.x)>1||Math.abs(p.y-head.y)>1));
   while(centers.length<6&&pool.length){const p=pool.splice(randomIndex(pool,random),1)[0];if(centers.every(c=>Math.abs(c.x-p.x)>=3||Math.abs(c.y-p.y)>=3))centers.push(p);}
   for(const c of centers)for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)plan.cells.push({x:c.x+dx,y:c.y+dy});
  }
  else if(kind==='water'){
   // 세 벽: 앞 3칸을 가로막는 벽 + 양옆 3칸의 나란한 벽
   const px=-v.y,py=v.x,put=(x,y)=>{const p={x,y};if(freeCell(s,p)&&!plan.cells.some(q=>same(q,p)))plan.cells.push(p);};
   for(const k of [-2,-1,0,1])put(head.x+v.x*3+px*k,head.y+v.y*3+py*k);
   for(const sd of [-3,3])for(const k of [-1,0,1,2])put(head.x+px*sd+v.x*k,head.y+py*sd+v.y*k);
  }
  else if(kind==='shadow'){for(const f of stars()){const n=Object.values(DIR).map(d=>({x:f.x+d.x,y:f.y+d.y})).find(p=>freeCell(s,p));if(n){plan.to=n;plan.cells=[n];break;}}}
  return plan;
 }
 // 순간이동: 도착 칸에서 빈 칸을 이어 보스 몸 길이만큼 줄을 만듦(못 만들면 취소)
 function snakeAt(s,start,n){
  const a=ARENAS[s.arenaId],own=new Set(s.boss.rival.body.map(p=>p.x+','+p.y)),busy=p=>!valid(p,a)||s.body.some(q=>same(q,p))||s.rocks.some(q=>same(q,p))||(!own.has(p.x+','+p.y)&&s.boss.rival.body.some(q=>same(q,p)));
  const path=[start],used=new Set([start.x+','+start.y]);let tries=0;
  function grow(){if(path.length>=n)return true;if(++tries>3000)return false;const c=path[path.length-1];
   const next=Object.values(DIR).map(d=>({x:c.x+d.x,y:c.y+d.y})).filter(p=>!busy(p)&&!used.has(p.x+','+p.y));
   for(const p of next){used.add(p.x+','+p.y);path.push(p);if(grow())return true;path.pop();used.delete(p.x+','+p.y);}return false;}
  return grow()?path:null;
 }
 function skillFire(s,plan,random){
  const b=s.boss,r=b.rival,head=s.body[0],a=ARENAS[s.arenaId],k=plan.kind,guard=()=>{if(s.invincible){event(s,'invincibleBlock',head);return true;}if(s.shield){s.shield=false;event(s,'shieldBlock',head);return true;}return false;};
  if(k==='fire'){b.skill.fireMs=FIRE_TRAIL_MS;for(const p of plan.cells)if(freeCell(s,p))s.rocks.push({x:p.x,y:p.y,hazard:'fire',ms:SPOT_FIRE_MS});event(s,'bossSkill',{kind:k,x:r.body[0].x,y:r.body[0].y});return;}
  if(k==='gust'){
   const on=p=>plan.lines.includes(plan.axis==='row'?p.y:p.x);
   event(s,'bossSkill',{kind:k,cells:plan.cells,axis:plan.axis,dir:plan.dir,x:r.body[0].x,y:r.body[0].y});
   if(!on(head)||guard())return;
   /* 머리가 바람 방향으로 최대 2칸 날려 가고 몸이 뒤따름. 벽·바위·보스·내 몸에 막히면 멈춤 + 꼬리 1마리 */
   const w=DIR[plan.dir],blocked=p=>!valid(p,a)||s.rocks.some(q=>same(q,p))||r.body.some(q=>same(q,p))||s.body.slice(0,-1).some(q=>same(q,p));let moved=0;
   while(moved<2){const p={x:s.body[0].x+w.x,y:s.body[0].y+w.y};if(blocked(p))break;s.body.unshift(p);s.body.pop();s.facing.unshift(plan.dir);s.facing.pop();moved++;}
   event(s,'mePushed',{...copy(s.body[0]),dir:plan.dir,moved});
   if(moved<2&&loseMine(s))event(s,'bossTailCut',{by:'rival',x:s.body[0].x,y:s.body[0].y,kind:k});
   return;
  }
  if(k==='bolt'){
   const on=(l,p)=>l.axis==='row'?p.y===l.line:p.x===l.line;
   event(s,'bossSkill',{kind:k,cells:plan.cells,x:r.body[0].x,y:r.body[0].y});
   if(plan.lines.some(l=>on(l,head))){if(!guard()){b.stunMe=ticksFor(s,BOLT_STUN_MS);event(s,'meStunned',{...copy(head),kind:k});}return;}
   let cut=0;for(const l of plan.lines){const hit=s.body.slice(1).find(p=>on(l,p));if(!hit||cut++>=3)continue;/* 한 번에 최대 3마리 */if(s.invincible){event(s,'invincibleBlock',hit);break;}if(loseMine(s))event(s,'bossTailCut',{by:'rival',x:hit.x,y:hit.y,kind:k});}
   return;
  }
  if(k==='poison'){const cells=plan.cells.filter(p=>freeCell(s,p));for(const p of cells)s.foods.push({x:p.x,y:p.y,kind:'poison',ms:POISON_MS});event(s,'bossSkill',{kind:k,cells,x:r.body[0].x,y:r.body[0].y});return;}
  if(k==='ice'){b.ice=plan.cells.filter(p=>valid(p,a)).map(p=>({x:p.x,y:p.y,ms:ICE_MS}));event(s,'bossSkill',{kind:k,cells:b.ice.map(copy),x:r.body[0].x,y:r.body[0].y});return;}
  if(k==='water'){const cells=plan.cells.filter(p=>freeCell(s,p));for(const p of cells)s.rocks.push({x:p.x,y:p.y,hazard:'water',ms:WATER_MS});event(s,'bossSkill',{kind:k,cells,x:r.body[0].x,y:r.body[0].y});return;}
  if(k==='shadow'){
   const from=copy(r.body[0]),to=plan.to&&freeCell(s,plan.to)?plan.to:skillPlan(s,'shadow',random).to,path=to?snakeAt(s,to,r.body.length):null;/* 경고한 칸이 그새 막혔으면 그때 가장 가까운 별 옆 */
   if(!path){event(s,'bossSkill',{kind:k,fail:true,x:from.x,y:from.y});return;}
   r.body=path.map(copy);const h=r.body[0],n=r.body[1];r.direction=n?(h.x>n.x?'right':h.x<n.x?'left':h.y>n.y?'down':'up'):r.direction;
   r.facing=r.body.map((p,i)=>{const q=r.body[i+1];return q?(p.x>q.x?'right':p.x<q.x?'left':p.y>q.y?'down':'up'):r.direction;});
   event(s,'bossSkill',{kind:k,from,to:copy(h),x:h.x,y:h.y});
   if((plan.hop||0)<2){const next=skillPlan(s,'shadow',random);if(next.to){b.skill.warn={...next,hop:(plan.hop||0)+1,ms:800};event(s,'bossSkillWarn',{kind:k,cells:next.cells.map(copy),x:h.x,y:h.y});}}/* 3번 연속 */
  }
 }
 function bossSkills(s,random){
  const b=s.boss,a=ARENAS[s.arenaId],dt=a.stepMs,sk=b.skill;
  for(let i=s.rocks.length-1;i>=0;i--){const h=s.rocks[i];if(h.hazard&&(h.ms-=dt)<=0)s.rocks.splice(i,1);}
  for(let i=s.foods.length-1;i>=0;i--){const f=s.foods[i];if(f.kind==='poison'&&(f.ms-=dt)<=0)s.foods.splice(i,1);}
  b.ice=b.ice.filter(c=>(c.ms-=dt)>0);
  if(sk.fireMs>0)sk.fireMs-=dt;
  if(b.rival.stun>0)return;
  if(sk.warn){if((sk.warn.ms-=dt)<=0){const plan=sk.warn;sk.warn=null;sk.cd=SKILL_EVERY_MS;skillFire(s,plan,random);}return;}
  if((sk.cd-=dt)>0)return;
  const kind=b.id<7?SKILLS[b.id]:SKILLS[Math.floor(roll(random)*SKILLS.length)];
  sk.warn={...skillPlan(s,kind,random),ms:SKILL_WARN_MS};event(s,'bossSkillWarn',{kind,cells:sk.warn.cells.map(copy),x:b.rival.body[0].x,y:b.rival.body[0].y});
 }
 function bossEnd(s){
  const b=s.boss;if(s.foods.some(f=>f.kind!=='poison')&&b.ms<b.limit)return;
  const mine=lengthOf(s.body,s.pendingGrowth),theirs=lengthOf(b.rival.body,b.rival.pending);
  b.won=mine>theirs;event(s,'bossEnd',{won:b.won,mine,theirs});finish(s,'stageClear');
 }
 function tick(s,random=Math.random){
  if(!s.boss||s.state!=='playing'||s.finalResult){const went=baseTick(s,random);if(s.arenaId>0&&s.targetsEnabled&&!s.boss&&!s.perfectChallenge&&s.state==='playing'&&!s.finalResult)monsterStep(s,random);return went;}
  const b=s.boss,r=b.rival,a=ARENAS[s.arenaId];
  b.ms+=a.stepMs;if(b.punchCd>0)b.punchCd-=a.stepMs;
  let moved=false;
  bossSkills(s,random);
  // V2266 C 사용자: 얼음판이 나타날 때 선두가 그 위에 있거나 밟으면 얼어붙음(2초) + 꼬리 1마리. 풀린 뒤 1.5초는 다시 안 얾, 실드 1번·무적이 막음
  {const on=b.ice.some(c=>same(c,s.body[0]));if(b.iceSafe>0)b.iceSafe--;if(on&&!b.slip&&!(b.iceSafe>0)){if(s.invincible)event(s,'invincibleBlock',s.body[0]);else if(s.shield){s.shield=false;event(s,'shieldBlock',s.body[0]);}else{b.frozen=b.stunMe=ticksFor(s,FREEZE_MS);b.iceSafe=b.stunMe+ticksFor(s,FREEZE_SAFE_MS);event(s,'iceFreeze',{...copy(s.body[0]),lost:loseMine(s)});}}b.slip=on&&!(b.iceSafe>0&&!b.frozen);}
  if(b.stunMe>0){b.stunMe--;s.jumpArmed=false;if(!b.frozen)s.queued=null;/* 얼어 있는 동안 누른 방향은 풀리자마자 감 */else if(!b.stunMe){b.frozen=0;event(s,'iceThaw',copy(s.body[0]));}}
  else{
   const d=s.queued||s.direction,v=DIR[d],next={x:s.body[0].x+v.x,y:s.body[0].y+v.y},ri=r.body.findIndex(p=>same(p,next));
   if(ri<0)moved=baseTick(s,random);
   else if(ri===r.body.length-1&&ri>0){loseRival(r);s.pendingGrowth++;event(s,'bossSteal',{by:'me',x:next.x,y:next.y});moved=baseTick(s,random);}
   else if(ri>0&&s.jumpArmed&&canJump(s,d))moved=baseTick(s,random);
   else{
    s.direction=d;s.queued=null;s.jumpArmed=false;s.facing[0]=d;
    if(ri===0){if(!b.clash){b.clash=true;loseMine(s);loseRival(r);event(s,'bossClash',{x:next.x,y:next.y});}}
    else if(!s.wallBumped){s.wallBumped=true;const lost=loseMine(s);event(s,'bossBump',{by:'me',x:next.x,y:next.y,lost});}
    if(stuck(s,a))return false;
   }
  }
  if(s.state==='playing'&&!s.finalResult)rivalStep(s,random);
  if(s.state==='playing'&&!s.finalResult)bossEnd(s);
  return moved;
 }
 function choose(s,perfect,random=Math.random,record=false){if(s.state!=='clearChoice'||s.finalResult)return false;if(!perfect)return finish(s,'stageClear');s.perfectChallenge=true;s.rocks.length=0;s.weapons.length=0;s.monster=null;if(!record)startBoss(s,random);/* V2167 C 사용자: 보스를 이긴 스테이지는 기록 도전(보스 없이) */s.state='countdown';s.queued=null;return true;}
 function pause(s){if(!['playing','countdown','clearChoice','clearConfirm'].includes(s.state)||s.finalResult)return false;s.resumeState=s.state==='clearChoice'?'clearChoice':'playing';if(!s.initialCountdown)s.queued=null;s.state='paused';return true;}
 function resume(s){if(s.state!=='paused')return false;s.state=s.resumeState==='clearChoice'?'clearChoice':'countdown';return true;}
 function canClear(s){return s.choiceShown&&s.perfectChallenge&&!s.finalResult;}
 function confirmClear(s){if(s.state!=='paused'||!canClear(s))return false;s.state='clearConfirm';return true;}
 function clearDecision(s,yes){if(s.state!=='clearConfirm')return false;if(yes)return finish(s,'stageClear');s.state='paused';return true;}
 function rewardCoins(score,result,loot){return (loot?loot.coin:Math.floor(score/10))*({gameOver:1,stageClear:2,perfectClear:5,forfeit:0}[result]);}
 function coins(s,result=s.finalResult){return result?rewardCoins(s.score,result,s.arenaId===0?s.loot:null):0;}
 function finalScore(s){return s.score+(s.boss?.groundTailBonus??0)+Math.max(0,s.body.length-1)*10;}
 const api={TUNE,BOSSES,ARENAS,DIR,opposite,createState,placeTargets,punch,targetForShot,aimFist,launchFist,autoDirection,reserve,startSafe,emptyCells,go,tick,canJump,STUCK_LIMIT,choose,pause,resume,canClear,confirmClear,clearDecision,finish,coins,finalScore,rewardCoins};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;root.MoleGame=root.MoleGame||{};root.MoleGame.NeonSnakeCore=api;
})(typeof window!=='undefined'?window:globalThis);
