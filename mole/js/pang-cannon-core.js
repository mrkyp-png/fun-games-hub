/* Descending weapon interception from five offshore mole boats. */
(function(root){'use strict';
 const node=typeof module!=='undefined'&&module.exports,C=node?require('./pang-cannon-config'):root.MoleGame.PangCannonConfig,P=node?require('./pang-cannon-physics'):root.MoleGame.PangCannonPhysics,F=node?require('./pang-cannon-flight'):root.MoleGame.PangCannonFlight,A=node?require('./pang-cannon-arena'):root.MoleGame.PangCannonArena,M=node?require('./pang-cannon-view-math'):root.MoleGame.PangCannonViewMath;
 const Fleet=node?require('./pang-cannon-fleet'):root.MoleGame.PangCannonFleet;
 const COMBAT=new Set(['NORMAL_COMBAT','ROUND_RESOLVING']);
 const FINAL_BOSS_SECONDS=180,FINAL_BOSS_ALERT_SECONDS=2.4;
 function create(options={}){const random=options.random||Math.random,range=(a,b)=>a+(b-a)*random();let sequence=0,shipSequence=0,countdownReturn=null,defeatPhase=null;
  const shipHits=[5,12,15,11,12];
  const heartBalance=options.heartBalance;
  /* 사용자: 코스튬 효과 — 타임 키퍼 = 적 무기가 (초×100)% 느리게 날아옴, 세이프 찬스 = 맞아도 확률로 하트 안 잃음, 연타 도장 사범 = 막으면 확률로 점수 2배 */
  const cos=options.costumeEffects||{},slowMul=1-Math.min(.5,(cos.holdTime||0));
  const state={phase:'PRE_GAME',round:1,score:0,clearedRound:0,clearedScore:0,hearts:heartBalance?.getHearts()??C.rules.initialHearts,cannonEnhancementLevel:Math.max(0,Math.min(5,Math.floor(options.cannonEnhancementLevel||0))),cannonBurstChance:Math.max(0,Math.min(1,options.cannonBurstChance??.10)),combo:0,maxCombo:0,kills:0,bossKills:0,intercepts:0,misses:0,combatSeconds:0,continued:false,roundStartScore:0,hurtRemaining:0,fireRemaining:0,countdown:0,spawnRemaining:0,spawned:0,processed:0,roundInterceptions:0,roundMisses:0,actors:[],bonusMoles:[],bonusHits:0,bonusMisses:0,bonusRemaining:4,dodges:0,cannon:[...(options.cannonStart||M.anchor())],boss:null,pendingThrow:null,throwers:Array.from({length:Fleet.count},(_,index)=>({index,appearance:['mohawk','spiky','curly','forelock','bald'][index%5],lastRelease:-Infinity})),obstacles:[],holes:[],slamHoles:[],playerShots:[],enemyShots:[],skills:[],events:[],serial:0,finalResult:null,settlementComplete:false};
  const cfg=()=>C.rounds[state.round-1],live=()=>state.enemyShots.filter(p=>p.alive);
  function event(type,extra={}){state.events.push({type,...extra,serial:++state.serial});if(state.events.length>100)state.events.shift();}
  function phase(next){if(state.phase===next)return;const before=state.phase;if(next==='GAME_OVER'&&COMBAT.has(before))defeatPhase=before;state.phase=next;event('phase',{before,phase:next});}
  function take(pool,fields){let p=pool.find(p=>!p.alive);if(!p){p={};pool.push(p);}for(const k of Object.keys(p))delete p[k];return Object.assign(p,fields,{alive:true,id:++sequence});}
  function clearShots(){for(const p of [...state.enemyShots,...state.playerShots])p.alive=false;}
  function beginRound(round){if(!C.rounds[round-1])throw Error('Invalid cannon round');/* V2205 C 사용자: 라운드 클리어 → 스킬 쿨타임 초기화 */for(const sk of state.skills||[])sk.cooldown=0;clearShots();state.pendingThrow=null;for(const t of state.throwers)t.lastRelease=-Infinity;state.round=round;state.roundStartScore=state.score;countdownReturn=defeatPhase=null;state.spawned=state.processed=state.roundInterceptions=state.roundMisses=0;state.fleetSeconds=0;state.holes=[];state.slamHoles=[];clearCannonTrap();state.slamTarget=[null,null];state.krakenWave=null;state.slamWarn=state.slamHit='';state.boatHp=Array.from({length:Fleet.count},(_,i)=>Fleet.isBoss(i)?C.bossHpFor(state.round):C.rules.boatHp);state.sunk={};state.boatsSunk=state.boatsSunk||0;Fleet.shifts.length=0;state.roundSinks=0;state.sinkTarget=C.sinkTarget(round);state.bossPhase=false;state.bossCleared=false;state.victoryCinematic=false;state.finalBossRemaining=null;state.finalBossDeadline=null;state.timeOver=false;Fleet.state.bossAt=null;Fleet.state.midAt=null;state.midDone=false;Fleet.state.tactic=null;state.tacticVolleys=[];state.nextTactic=10;state.tacticsSeen=state.tacticsSeen||{};state.spawnRemaining=.5;state.hurtRemaining=state.fireRemaining=0;state.bonusMoles.forEach(m=>m.alive=false);state.bonusRemaining=4;state.countdown=C.countdown.duration;phase('COUNTDOWN');}
  function start(skills=[],round=1,bossNow=false){/* V1785 C 임시: 라운드 선택(출시 전 삭제) */if(state.phase!=='PRE_GAME')return false;if(heartBalance)state.hearts=heartBalance.getHearts();if(!state.hearts)return false;if(!Array.isArray(skills))throw Error('Invalid loadout');state.skills=skills.filter(id=>C.proposals.skillCooldowns[id]).map(id=>({id,cooldown:0,active:0}));beginRound(Math.max(1,Math.min(8,round|0||1)));if(bossNow){state.bossPhase=true;Fleet.state.bossAt=state.fleetSeconds;for(const j of Fleet.bossSlots)state.boatHp[j]=C.bossHpFor(state.round);bossStarted();}return true;}
  function bossStarted(){
   if(state.round===C.rounds.length){
    state.finalBossRemaining=FINAL_BOSS_SECONDS;
    state.finalBossDeadline=state.combatSeconds+FINAL_BOSS_ALERT_SECONDS+FINAL_BOSS_SECONDS;
   }
   event('bossStart',{round:state.round});
  }
  function updateFinalBossTimer(){
   if(state.finalBossDeadline===null||state.bossCleared)return;
   const time=state.finalBossDeadline-state.combatSeconds;
   state.finalBossRemaining=time<=1e-8?0:Math.min(FINAL_BOSS_SECONDS,time);
  }
  function damagePlayer(source='projectile',fortressRam=false){
   if(!COMBAT.has(state.phase)||(!heartBalance&&state.hearts<=0))return false;
   if(!fortressRam){
    // An armed shield absorbs the first hit, then provides a brief protective bubble.
    if(state.hurtRemaining>0||state.shieldUntil>state.combatSeconds)return false;
    if(state.shieldArmed){
     state.shieldArmed=false;
     state.shieldUntil=state.combatSeconds+C.rules.shieldBubble;
     event('shieldBlock',{source});
     return false;
    }
   }
   if(cos.safeChance&&random()<cos.safeChance){state.hurtRemaining=C.rules.hurtImmunity;event('shieldBlock',{source,costume:'safe'});return false;}
   if(heartBalance){
    const spent=heartBalance.spendHeart();
    state.hearts=heartBalance.getHearts();
    if(!spent){phase('GAME_OVER');return false;}
   }else state.hearts--;
   state.hurtRemaining=C.rules.hurtImmunity;
   event('hurt',{source});
   if(!state.hearts)phase('GAME_OVER');
   return true;
  }
  const foregroundScale=options.foregroundScale||(p=>M.foregroundScale(M.camera(C.scene.aspect),p));
  function weaponRadius(p){return (options.radiusForWeapon?.(p)??F.radius(p))*foregroundScale(p.pos);}
  // V1765 C: more boats → more weapons in the air and shorter gaps (scaled by active boats / 5).
  const fleetFactor=()=>Math.max(1,Fleet.active(state.round)/10),cap=()=>Math.round(cfg().projectileCap*fleetFactor()*(state.bossPhase?1+bossNear(Fleet.boss):1));
  function prepareThrow(){if(state.pendingThrow||live().length>=cap())return false;const index=state.spawned;let boat=-1;for(let k=0;k<Fleet.count&&boat<0;k++){const b=(index+k)%Fleet.count;if(!state.sunk[b]&&Fleet.sample(b,state.fleetSeconds,state.round).ready)boat=b;}if(boat<0)return false;/* V1781 C: 1~2라운드 보스 = 대포배 → 폭탄만 */const bk=Fleet.bossKind(boat,state.round),kind=Fleet.isMid(boat)?'rocket':bk==='cannon'?'bomb':bk==='kraken'?'ship'/* V1785 C 사용자: 크라켄은 배를 집어 던짐 */:bk?'rocket':C.moleWeapons[Math.floor(range(0,C.moleWeapons.length))];if(kind==='ship'&&(live().filter(q=>q.kind==='ship').length>=1||state.fleetSeconds<(state.nextShipAt||0)))return false;if(kind==='ship')state.nextShipAt=state.fleetSeconds+5.5;/* V1786 C 사용자: 날아오는 배가 너무 많음 → 한 번에 1척, 5.5초 간격 *//* 천천히 오는 배는 한 번에 3척까지 */state.pendingThrow={boat,kind,age:0,variant:kind==='ship'?shipSequence++%shipHits.length:undefined};event('throwPrepare',{boat,kind});return true;}
  function advanceThrow(dt){const ex=state.extraShot;if(ex&&(ex.t-=dt)<=0){state.extraShot=null;if(!state.sunk[ex.boat]&&COMBAT.has(state.phase))spawnWeapon(ex.boat,ex.kind,ex.variant);}const pending=state.pendingThrow;if(!pending)return;pending.age+=dt;if(pending.age+1e-8<(pending.kind==='ship'?1.4/* V1786 C: 크라켄이 배를 감아쥐는 시간 */:C.rules.throwPrepare))return;spawnWeapon(pending.boat,pending.kind,pending.variant);/* V2205 C 사용자: 보스가 성곽에 가까울수록 더 빨리·더 많이 쏨 */const near=bossNear(pending.boat);if(near>0&&pending.kind!=='ship'&&random()<near)state.extraShot={boat:pending.boat,kind:pending.kind,variant:pending.variant,t:.35}/* 한 발 더(.35초 뒤, 다른 포구) */;state.pendingThrow=null;state.spawnRemaining=range(cfg().spawnMin,cfg().spawnMax)/(state.bossPhase?2.2*(1+near):fleetFactor());}
  function bossNear(i){if(!state.bossPhase||!(Fleet.isBoss(i)||Fleet.isMid(i)))return 0;const z=Fleet.sample(i,state.fleetSeconds,state.round).z;return Math.max(0,Math.min(1,(300-z)/150));}
  function spawnWeapon(boatIndex,weaponKind,variant){const pending={boat:boatIndex,kind:weaponKind},index=state.spawned,lane=Math.floor(range(0,4)),turn=state.round>=5?2:state.round>=3?1:0,route=F.route(lane,turn,random),source=options.throwOrigin?options.throwOrigin(pending.boat,state.fleetSeconds,C.rules.throwPrepare):Fleet.fallbackOrigin(pending.boat,state.fleetSeconds,state.round);if(!Array.isArray(source)||source.length!==3||!source.every(Number.isFinite))throw Error('Invalid boat throw origin');if((Fleet.isBoss(pending.boat)||Fleet.isMid(pending.boat))&&F.screenU)route[0]=[0,F.screenU(source)];/* V1782 C 사용자: 보스 포탄은 대포에서 — 포구에서 곧게 솟은 뒤 날아옴 */const p=take(state.enemyShots,{kind:pending.kind,boat:pending.boat,variant,source:[...source],target:[...state.cannon],route,age:0,previousAge:0,launchSeconds:C.rules.weaponLaunchSeconds,flightSeconds:cfg().flightSeconds,totalSeconds:C.rules.weaponLaunchSeconds+cfg().flightSeconds,progress:0});const bk=Fleet.bossKind(pending.boat,state.round);p.fromCannon=(!!bk&&bk!=='kraken')||Fleet.isMid(pending.boat);if(p.fromCannon){p.apexV=-.08;p.launchSeconds=1.1;p.totalSeconds=p.launchSeconds+p.flightSeconds;}if(bk==='cannon'&&Fleet.isBoss(pending.boat)&&pending.kind!=='ship'){/* V2205 C 사용자: 대포 보스 포탄은 전부 실제 포구에서 날아옴(하늘로 솟지 않음) */p.muzzleShot=true;p.arcH=Math.hypot(p.target[0]-p.source[0],p.target[2]-p.source[2])*.06;}/* V1782 C 사용자: 하늘로 쏘아 올렸다가 날아오게 */p.cluster=pending.kind!=='ship'&&(Fleet.isBoss(pending.boat)&&bk!=='kraken')||pending.kind!=='ship'&&(state.round>=C.rules.clusterFromRound&&random()<C.rules.clusterChance);p.pos=F.position(p,0);p.previous=[...p.pos];p.visualRadius=weaponRadius(p);p.radius=p.visualRadius;if(p.kind==='ship'){p.flightSeconds*=2.6;p.launchSeconds=1.4;p.totalSeconds=p.launchSeconds+p.flightSeconds;/* 사용자: 배는 아주 천천히 — 쏴서 터뜨리는 재미 */p.hp=shipHits[variant];p.liftR=p.visualRadius;p.pos=F.position(p,0);p.previous=[...p.pos];}p.targetableAt=p.kind==='ship'?.12:p.muzzleShot?.35:p.launchSeconds;p.previousRadius=p.radius;state.throwers[pending.boat].lastRelease=state.fleetSeconds;state.throwers[pending.boat].kind=pending.kind;state.spawned++;event('enemyFire',{id:p.id,kind:p.kind,boat:p.boat,origin:[...source],at:state.fleetSeconds});}
  // V1766 C: shooting enemy boats — 3 hits sink a boat (gone for the rest of the round); boss boats on bossRounds have 15 HP.
  function boatHit(i,pos){if(state.sunk[i]||!COMBAT.has(state.phase))return false;const b=Fleet.sample(i,state.fleetSeconds,state.round);if(!b.visible||b.dive>.3)return false;/* V1782 C: 잠긴 잠수함은 안 맞음 */state.boatHp[i]=Math.max(0,state.boatHp[i]-1);const boss=Fleet.isBoss(i);if(state.boatHp[i]>0){state.score+=C.rules.boatHitPoints;event('boatHit',{boat:i,pos:[...pos],hp:state.boatHp[i],boss,points:C.rules.boatHitPoints});return true;}const mid=Fleet.isMid(i),points=boss?C.rules.bossSinkPoints:mid?500:C.rules.boatSinkPoints;if(mid)state.midDone=true;state.score+=points;state.boatsSunk++;state.sunk[i]={at:state.fleetSeconds};if(state.pendingThrow?.boat===i)state.pendingThrow=null;event('boatSunk',{boat:i,pos:[b.x,b.waterY,b.z],impact:[...pos],boss,points});
   // V1768 C: sink target reached → every other boat leaves and the boss duel begins; sinking the boss clears the round.
   if(boss&&!Fleet.bossSlots.every(j=>!Fleet.bossKind(j,state.round)||state.sunk[j]))return true;/* V1785 C: 보스 여러 척 = 전부 격침해야 클리어 */if(boss){
    state.bossCleared=true;
    state.bossClearAt=state.fleetSeconds;
    state.victoryCinematic=state.round===C.rounds.length&&state.finalBossRemaining!==0;
    state.krakenWave=null;
    if(state.victoryCinematic)clearShots();
    return true;
   }const T=Fleet.state.tactic;if(T&&T.broken==null&&Fleet.isTactic(i)&&i-Fleet.tac0===T.flag){T.broken=state.fleetSeconds;state.score+=C.rules.formationBreakPoints;event('formationBroken',{kind:T.kind,name:T.name,en:T.en,points:C.rules.formationBreakPoints});}state.roundSinks++;/* V1782 C 사용자: 4라운드부터 격침 목표 절반에서 중간보스(짧은 잠수함, 발사대 2개) */if(state.round>=4&&!state.midDone&&Fleet.state.midAt==null&&!state.bossPhase&&state.roundSinks>=Math.floor(state.sinkTarget/2)&&state.roundSinks<state.sinkTarget){Fleet.state.midAt=state.fleetSeconds;state.boatHp[Fleet.mid]=10;event('midStart',{round:state.round});}if(!state.bossPhase&&state.roundSinks>=state.sinkTarget){state.bossPhase=true;Fleet.state.bossAt=state.fleetSeconds;if(Fleet.state.tactic&&Fleet.state.tactic.broken==null)Fleet.state.tactic.broken=state.fleetSeconds;state.tacticVolleys=[];state.boatHp[Fleet.boss]=C.bossHpFor(state.round);state.pendingThrow=null;bossStarted();}return true;}
  function fire(target,automated=false,targetId=null,boat=null){if(!COMBAT.has(state.phase)||state.victoryCinematic||(!automated&&state.fireRemaining>1e-8))return false;if(!Array.isArray(target)||target.length!==3||!target.every(Number.isFinite))return false;const origin=options.muzzleForTarget?options.muzzleForTarget(target):[0,2,1.8],seconds=typeof options.playerFlightSeconds==='function'?options.playerFlightSeconds(origin,target):options.playerFlightSeconds,velocity=P.directionFromFlight(origin,target,seconds);if(P.length(velocity)<1e-9)return false;const p=take(state.playerShots,{pos:[...origin],previous:[...origin],velocity,radius:options.playerProjectileRadius??.4,age:0,life:seconds,automated,targetId,boat,target:[...target],contactId:null});if(!automated)state.fireRemaining=C.rules.fireInterval;event('fire',{id:p.id,target:[...target],origin:[...origin],automated});return true;}
  function split(p){const r=C.rules,from=[...p.pos],aim=[...p.target],kind=p.kind,boat=p.boat,route=p.route,remaining=Math.max(.2,p.totalSeconds-p.age),n=r.clusterCount,id=p.id;p.alive=false;state.processed++;for(let i=0;i<n;i++){const c=take(state.enemyShots,{kind,boat,route,mini:true,direct:true,from:[...from],target:[aim[0]+(i-(n-1)/2)*r.clusterSpread,aim[1],aim[2]],age:0,previousAge:0,launchSeconds:.001,flightSeconds:remaining,totalSeconds:remaining,progress:0});c.pos=[...from];c.previous=[...from];c.visualRadius=weaponRadius(c)*r.clusterScale;c.radius=c.visualRadius;c.previousRadius=c.radius;}event('split',{id,pos:from});}
  /* V1785 C 사용자: 크라켄이 던진 배가 얼음판에 떨어져 터지면 엄청난 구멍(보스배·잠수함 반지름 5.5, 병사배 2.2). 늘 false 라 아래 피격/회피 처리는 그대로 */
  // The first tentacle hits the water; the second keeps its aimed strike on the ice.
  function krakenSlam(){
   if(!state.bossPhase||Fleet.bossKind(Fleet.boss,state.round)!=='kraken'||state.sunk[Fleet.boss]||Fleet.state.bossAt==null)return;
   const elapsed=state.fleetSeconds-Fleet.state.bossAt-9;
   if(elapsed<0)return;
   const cycle=Math.floor(elapsed/25),time=elapsed%25;
   for(const j of [0,1]){
    const key='|'+cycle+':'+j,warn=5+2*j,hit=6.5+2*j;
    if(time>=warn&&time<hit&&!state.slamWarn.includes(key)){
     state.slamWarn+=key;
     if(j===0){
      state.krakenWave={warnedAt:state.combatSeconds,startAt:null,resolved:false};
      event('krakenWaveWarn');
     }else{
      state.slamTarget[j]=[state.cannon[0],0,state.cannon[2]];
      event('slamWarn',{j,pos:[...state.slamTarget[j]]});
     }
    }
    if(time<hit||time>=hit+1||!state.slamWarn.includes(key)||state.slamHit.includes(key))continue;
    state.slamHit+=key;
    if(j===0){
     const wave=state.krakenWave;
     if(wave){wave.startAt=state.combatSeconds;event('krakenWaveLaunch');}
     continue;
    }
    const target=state.slamTarget[j];
    event('slam',{j,pos:[...target]});
    slamIce(target);
    if(Math.hypot(target[0]-state.cannon[0],target[2]-state.cannon[2])<2.6)damagePlayer('slam');
   }
   advanceKrakenWave();
  }
  function advanceKrakenWave(){
   const wave=state.krakenWave;
   if(wave?.startAt==null)return;
   const age=state.combatSeconds-wave.startAt;
   const {seaSeconds,landSeconds,fadeSeconds,ringInterval}=C.krakenWave;
   const landAge=age-seaSeconds;
   if(landAge<0)return;
   if(!wave.resolved){
    const travel=cannonTravel(),shelter=M.krakenShelterZ(travel);
    const front=shelter+(travel.zMin-shelter)*Math.min(1,landAge/landSeconds);
    const z=state.cannon[2];
    if(z<shelter&&z>=front-1e-6){
     wave.resolved=true;
     damagePlayer('shockwave');
    }
    if(landAge>=landSeconds)wave.resolved=true;
   }
   if(landAge>=landSeconds+fadeSeconds+2*ringInterval)state.krakenWave=null;
  }
  function krakenShelter(){
   const wave=state.krakenWave;
   if(!wave||!COMBAT.has(state.phase))return null;
   if(wave.startAt!=null&&state.combatSeconds-wave.startAt>=C.krakenWave.seaSeconds+C.krakenWave.landSeconds)return null;
   const travel=cannonTravel(),z=M.krakenShelterZ(travel);
   return {z,front:travel.zMax,safe:state.cannon[2]>=z};
  }
  function slamIce(target){
   const [x,,z]=target,now=state.combatSeconds;
   if(z>=C.rules.holeIceFrontZ)return;
   state.slamHoles.push({x,z,r:C.rules.holeRadius*1.3*foregroundScale([x,0,z]),lobes:7,amp:.13,rot:.5,stretch:1.18,born:now,until:now+2});
  }
  function shipHole(p){const r=C.rules,big=p.variant!==0,z=Math.min(p.pos[2],r.holeIceFrontZ-1);state.holes.push({x:p.pos[0],z,r:(big?5.5:2.2)*range(.9,1.15)*foregroundScale([p.pos[0],0,z]),lobes:Math.floor(range(6,12)),amp:range(.08,.18),rot:range(0,Math.PI),stretch:range(.8,1.3),born:state.combatSeconds,until:state.combatSeconds+r.holeSeconds});const hh=state.holes[state.holes.length-1];if(!state.trapped&&Math.hypot(hh.x-state.cannon[0],hh.z-state.cannon[2])<hh.r){state.trapped=true;state.trappedByLargeShip=big;state.trappedHole=hh;state.trappedAt=state.combatSeconds;event('cannonFall',{x:hh.x,z:hh.z});}/* V1786 C 사용자: 구멍 위 캐논은 구멍 아래로 빠져 못 움직임(하트는 배가 떨어진 것과 같이 1) */if(state.holes.length>r.holeMax)state.holes.shift();event('shipCrash',{id:p.id,variant:p.variant,pos:[...p.pos],big,r:p.visualRadius||p.radius});return false;}
  function finishWeapon(p,intercepted,impact){if(!p.alive)return false;p.alive=false;if(!p.mini)state.processed++;if(intercepted){state.intercepts++;state.roundInterceptions++;state.combo++;state.maxCombo=Math.max(state.maxCombo,state.combo);const bonus={3:50,5:100,10:300}[state.combo]||0,points=((p.mini?C.rules.clusterPoints:(C.proposals.interceptPoints[p.kind]||50))+bonus)*(cos.doubleHitChance&&random()<cos.doubleHitChance?2:1);state.score+=points;event('intercept',{id:p.id,kind:p.kind,variant:p.variant,points,r:p.visualRadius||p.radius,bonus,combo:state.combo,pos:[...p.pos],impact:impact?[...impact]:undefined});}else if(p.kind==='ship'&&shipHole(p)){}else if(p.kind!=='ship'/* 사용자: 막지 못한 배는 어디 떨어져도 하트 1 */&&Math.hypot(p.pos[0]-state.cannon[0],p.pos[2]-state.cannon[2])>C.rules.cannonHitRadius*foregroundScale(state.cannon)){state.dodges++;event('dodge',{id:p.id,kind:p.kind,pos:[...p.pos]});const r=C.rules;if(p.pos[2]<r.holeIceFrontZ){state.holes.push({x:p.pos[0],z:p.pos[2],r:(p.mini?r.holeMiniRadius:r.holeRadius)*range(.8,1.25)*foregroundScale([p.pos[0],0,p.pos[2]]),lobes:Math.floor(range(4,10)),amp:range(.04,.16),rot:range(0,Math.PI),stretch:range(.7,1.35),born:state.combatSeconds,until:state.combatSeconds+r.holeSeconds});if(state.holes.length>r.holeMax)state.holes.shift();}}else{state.misses++;state.roundMisses++;state.combo=0;event('miss',{id:p.id,kind:p.kind,pos:[...p.pos]});damagePlayer('projectile');}return true;}
  function weaponHit(shot,p,ratio){
   const end=P.lerp(p.previous,p.pos,ratio);
   if(p.kind==='ship'&&options.hitFlyingShip){
    return options.hitFlyingShip(p,shot.previous,shot.pos,shot.radius,p.previous,end);
   }
   return P.movingSpheres(shot.previous,shot.pos,shot.radius,p.previous,end,Math.max(p.previousRadius,p.radius));
  }
  function advanceShots(dt){for(const p of live())if(p.cluster&&!p.mini&&p.age>=p.launchSeconds&&(p.age-p.launchSeconds)/p.flightSeconds>=C.rules.clusterSplitAt)split(p);for(const p of live()){p.previous=[...p.pos];p.previousAge=p.age;p.previousRadius=p.radius;p.age=Math.min(p.totalSeconds,p.age+dt*slowMul);p.pos=F.position(p,p.age);p.visualRadius=weaponRadius(p)*(p.mini?C.rules.clusterScale:1);p.radius=p.visualRadius*(p.kind==='heart'?373/307:1);p.progress=Math.max(0,(p.age-p.launchSeconds)/p.flightSeconds);}
   for(const shot of state.playerShots){
    if(!shot.alive)continue;
    const step=Math.min(dt,Math.max(0,shot.life-shot.age));
    shot.previous=[...shot.pos];
    shot.pos=P.add(shot.pos,P.mul(shot.velocity,step));
    shot.age+=step;
    let shipImpact=null;
    if(shot.boat==null&&shot.contactId==null){
     const ratio=dt?step/dt:0;
     const candidates=live().filter(p=>p.age>=(p.targetableAt??p.launchSeconds)&&(shot.targetId==null||p.id===shot.targetId));
     const hit=P.first(candidates.map(p=>({p,t:weaponHit(shot,p,ratio)})));
     if(hit){
      shot.contactId=hit.p.id;
      if(hit.p.kind==='ship')shipImpact=P.lerp(shot.previous,shot.pos,hit.t);
     }
    }
    if(!shipImpact&&shot.age+1e-8<shot.life)continue;
    shot.alive=false;
    shot.pos=shipImpact||[...shot.target];
    const p=live().find(p=>p.id===shot.contactId);
    if(p){
     if(p.hp>1){
      p.hp--;
      p.hitAt=state.combatSeconds;
      state.score+=10;
      event('shipHit',{id:p.id,pos:[...shot.pos],hp:p.hp});
     }else finishWeapon(p,true,shot.pos);
    }else if(shot.boat==null){
     event('shotMiss',{pos:[...shot.pos]});
    }else if(boatHit(shot.boat,shot.pos)){
     if(state.boatHp[shot.boat]>0&&random()<state.cannonBurstChance&&boatHit(shot.boat,shot.pos))event('cannonBurst',{boat:shot.boat,pos:[...shot.pos],chance:state.cannonBurstChance});
    }else{
     event('shotMiss',{pos:[...shot.pos]});
    }
   }
   for(const p of live()){
    if(p.kind==='ship'&&!p.wallWarned&&p.previous[2]>C.rules.holeIceFrontZ&&p.pos[2]<=C.rules.holeIceFrontZ){
     p.wallWarned=true;
     event('shipCrossedWall',{id:p.id});
    }
    if(p.age+1e-8>=p.totalSeconds&&!state.playerShots.some(shot=>shot.alive&&shot.contactId===p.id)){
     finishWeapon(p,false);
     if(state.phase==='GAME_OVER')break;
    }
   }
  }
  // V1769 C: tactical formations — start on a timer (new tactic of the round first), fire scripted volleys, rams/fire ships hit the wall on arrival.
  function tactics(){const now=state.fleetSeconds,T=Fleet.state.tactic,t0=Fleet.tac0;
   if(!T){if(state.bossPhase||state.phase!=='NORMAL_COMBAT'||now<state.nextTactic)return;const pool=Fleet.tacticPool(state.round),fresh=pool.filter(k=>!state.tacticsSeen[k]),kind=fresh.length?fresh[fresh.length-1]:pool[Math.floor(range(0,pool.length))];state.tacticsSeen[kind]=1;const P=Fleet.tacticPlan(kind);Fleet.state.tactic={...P,at:now,broken:null};for(let j=0;j<P.n;j++){delete state.sunk[t0+j];state.boatHp[t0+j]=j===P.flag?C.rules.flagshipHp:C.rules.boatHp;state.throwers[t0+j].lastRelease=-Infinity;}state.tacticVolleys=P.volleys.map(([t,j])=>({t:now+t,j}));state.rammed={};event('tactic',{kind,name:P.name,en:P.en});return;}
   if(now>T.at+T.dur){for(let j=0;j<T.n;j++)delete state.sunk[t0+j];for(let i=0;i<t0;i++){delete state.sunk[i];state.boatHp[i]=C.rules.boatHp;Fleet.shifts[i]=now+i*.35;}Fleet.state.tactic=null;state.tacticVolleys=[];state.nextTactic=now+10;return;}
   for(const v of state.tacticVolleys){if(v.done||now<v.t)continue;v.done=true;const i=t0+v.j;if(T.broken!=null||state.sunk[i]||live().length>=cap()*4)continue;if(!Fleet.sample(i,now,state.round).visible)continue;spawnWeapon(i,C.moleWeapons[Math.floor(range(0,C.moleWeapons.length))]);}
   if(!T.ram||T.broken!=null||now<T.at+T.ram*.97)return;
   let crashed=false;
   for(let j=0;j<T.n;j++){
    const i=t0+j;
    if(state.sunk[i]||state.rammed[j])continue;
    state.rammed[j]=1;
    const b=Fleet.sample(i,T.at+T.ram*.95,state.round);
    state.sunk[i]={at:now,rammed:true};
    event('ramHit',{pos:[b.x,b.waterY,b.z],fire:T.kind==='fireship'});
    crashed=true;
   }
   const fortressRam=T.kind==='ram';
   if(crashed&&(!fortressRam||state.cannon[2]>ramShelterLimit()))damagePlayer('ram',fortressRam);
  }
  // V1771 C skills: shield = arm; targeting = instant burst (controller fires); ai = 10 s auto-fire (controller fires while active>0).
  function useSkill(id){const sk=state.skills.find(s=>s.id===id);if(!sk||sk.cooldown>1e-8||state.victoryCinematic||!COMBAT.has(state.phase)||(id==='shield'&&state.shieldArmed))return false;sk.cooldown=C.proposals.skillCooldowns[id];if(id==='shield')state.shieldArmed=true;if(id==='ai')sk.active=C.rules.aiDuration;if(id==='targeting')sk.active=C.rules.targetingBurst;event('skill',{id});return true;}
  function tickSkills(dt){for(const sk of state.skills){sk.cooldown=Math.max(0,sk.cooldown-dt);sk.active=Math.max(0,sk.active-dt);}}
  function krakenSinkSplash(){
   const sk=state.sunk[Fleet.boss];
   if(!sk||sk.splashShown||Fleet.bossKind(Fleet.boss,state.round)!=='kraken'||state.fleetSeconds-sk.at<1.08)return;
   sk.splashShown=true;
   const boat=Fleet.sample(Fleet.boss,sk.at,state.round);
   event('krakenSplash',{pos:[boat.x,boat.waterY,boat.z]});
  }
  function resolve(){if(state.phase==='GAME_OVER'||state.hearts<=0)return;if(state.bossCleared&&state.fleetSeconds>=state.bossClearAt+(state.victoryCinematic?3.65:2.4)){clearShots();state.bonusMoles.forEach(m=>m.alive=false);
    state.clearedRound=state.round;
    state.clearedScore=state.score;
    state.hearts=heartBalance?heartBalance.addHearts(1):Math.min(C.rules.maxHearts,state.hearts+1);event('roundClear',{round:state.round,score:state.score-state.roundStartScore});if(state.round===8){state.finalResult='ALL_CLEAR';phase('ALL_CLEAR');}else phase('ROUND_CLEAR');}}
  function step(dt){if(!Number.isFinite(dt)||dt<0||dt>.05)throw Error('Use bounded fixed simulation steps');if(state.phase==='COUNTDOWN'){
   if(!countdownReturn)state.fleetSeconds=(state.fleetSeconds||0)+dt;
   state.countdown=Math.max(0,state.countdown-dt);
   if(state.countdown<=1e-8){
    const combatPhase=countdownReturn||'NORMAL_COMBAT';
    countdownReturn=null;
    phase(combatPhase);
   }
   return;
  }if(!COMBAT.has(state.phase))return;state.combatSeconds+=dt;updateFinalBossTimer();
   if(state.finalBossRemaining===0){
    clearShots();
    state.timeOver=true;
    phase('GAME_OVER');
    return;
   }
   state.fleetSeconds=(state.fleetSeconds||0)+dt;if(state.victoryCinematic){krakenSinkSplash();resolve();return;}tickSkills(dt);tactics();if(state.phase==='GAME_OVER')return;for(const k in state.sunk){const i=+k;if(Fleet.isBoss(i)||Fleet.isTactic(i)||state.bossPhase||state.fleetSeconds<state.sunk[k].at+C.rules.boatRespawn)continue;delete state.sunk[k];state.boatHp[i]=C.rules.boatHp;Fleet.shifts[i]=state.fleetSeconds;}krakenSlam();if(state.phase==='GAME_OVER')return;expireIceHoles();state.hurtRemaining=Math.max(0,state.hurtRemaining-dt);state.fireRemaining=Math.max(0,state.fireRemaining-dt);state.spawnRemaining=Math.max(0,state.spawnRemaining-dt);if(state.phase==='NORMAL_COMBAT'&&!state.bossCleared&&!state.spawnRemaining&&live().length<cap())prepareThrow();advanceThrow(dt);advanceShots(dt);krakenSinkSplash();resolve();}
  /* 던진 배 조준 = 깃발·굴뚝을 뺀 선체 몸통 가운데(배 종류별, 배 크기에 대한 높이) */
  const SHIP_BODY=[-.2,-.3,-.22,-.3,-.3];
  function autoTarget(){const p=live().filter(p=>p.age>=(p.targetableAt??p.launchSeconds)&&!state.playerShots.some(s=>s.alive&&s.targetId===p.id)).sort((a,b)=>(a.totalSeconds-a.age)-(b.totalSeconds-b.age))[0];if(!p)return null;const lead=typeof options.playerFlightSeconds==='function'?options.playerFlightSeconds([0,2,1.8],p.pos):options.playerFlightSeconds;if(!(lead>0))return null;const age=Math.min(p.totalSeconds,p.age+lead),target=F.position(p,age);if(p.kind==='ship')target[1]+=SHIP_BODY[p.variant??0]*weaponRadius({...p,age,pos:target});return{target,id:p.id};}
  const cannonTravel=()=>options.cannonTravel?.(state.cannon[1])||M.cannonTravel(M.camera(C.scene.aspect),state.cannon[1]);
  function ramShelterLimit(){
   const {zMin,zMax}=cannonTravel();
   return zMin+(zMax-zMin)*.12;
  }
  function ramShelter(){
   const tactic=Fleet.state.tactic;
   if(!COMBAT.has(state.phase)||tactic?.kind!=='ram'||tactic.broken!=null)return null;
   for(let j=0;j<tactic.n;j++){
    if(state.sunk[Fleet.tac0+j]||state.rammed[j])continue;
    const z=ramShelterLimit();
    return {z,safe:state.cannon[2]<=z};
   }
   return null;
  }
  const cannonBodyRadius=(x,z)=>C.rules.cannonBodyRadius*foregroundScale([x,state.cannon[1],z]);
  function cannonTouchesHole(h,x,z,radius){return Math.hypot(h.x-x,h.z-z)<h.r+radius;}
  function cannonBlocked(x,z){
   if(!state.holes.length)return false;
   const radius=cannonBodyRadius(x,z);
   return state.holes.some(h=>cannonTouchesHole(h,x,z,radius));
  }
  function clearCannonTrap(){
   state.trapped=false;
   state.trappedByLargeShip=false;
   state.trappedHole=null;
   state.trappedAt=null;
  }
  function expireIceHoles(){
   const now=state.combatSeconds;
   while(state.slamHoles.length&&state.slamHoles[0].until<=now)state.slamHoles.shift();
   const first=state.holes[0];
   if(first&&first.until<=now)state.holes=state.holes.filter(h=>h.until>now);
   if(state.trappedHole&&!state.holes.includes(state.trappedHole))clearCannonTrap();
  }
  function rescueCannon(){
   if(!state.trapped)return;
   clearCannonTrap();
   const [x,,z]=state.cannon;
   if(!cannonBlocked(x,z))return;
   const {zMin,zMax,halfWidth}=cannonTravel();
   let best=null,distance=Infinity;
   for(let row=zMin;row<=zMax;row+=.25){
    const half=halfWidth(row);
    for(let col=-half;col<=half;col+=.25){
     const d=Math.hypot(x-col,z-row);
     if(d<distance&&!cannonBlocked(col,row)){best=[col,row];distance=d;}
    }
   }
   if(best)[state.cannon[0],state.cannon[2]]=best;
   else{
    const radius=cannonBodyRadius(x,z);
    state.holes=state.holes.filter(h=>!cannonTouchesHole(h,x,z,radius));
   }
  }
  function moveCannon(x,z){
   if(state.victoryCinematic||!Number.isFinite(x)||!Number.isFinite(z)||state.trapped)return false;
   const [fromX,,fromZ]=state.cannon,{zMin,zMax,halfWidth}=cannonTravel();
   const clampX=(value,row)=>{const half=halfWidth(row);return Math.max(-half,Math.min(half,value));};
   const targetZ=Math.max(zMin,Math.min(zMax,z)),targetX=clampX(x,targetZ);
   const destinationClear=!cannonBlocked(targetX,targetZ);
   let nextX=fromX,nextZ=fromZ;
   if(destinationClear){nextX=targetX;nextZ=targetZ;}
   else{
    const sideways=clampX(x,fromZ),forward=clampX(fromX,targetZ);
    if(!cannonBlocked(sideways,fromZ))nextX=sideways;
    else if(!cannonBlocked(forward,targetZ)){nextX=forward;nextZ=targetZ;}
   }
   state.cannon[0]=nextX;state.cannon[2]=nextZ;
   const dx=nextX-fromX,dz=nextZ-fromZ;
   if(Math.hypot(dx,dz)>1e-6)state.cannonHeading=Math.atan2(dx,dz);
   return destinationClear;
  }
  function pause(){if(!COMBAT.has(state.phase)&&state.phase!=='COUNTDOWN')return false;if(COMBAT.has(state.phase))countdownReturn=state.phase;phase('PAUSED');return true;}
  function resume(){if(state.phase!=='PAUSED')return false;state.countdown=C.countdown.duration;phase('COUNTDOWN');return true;}
  function nextRound(){if(state.phase!=='ROUND_CLEAR')return false;beginRound(state.round+1);return true;}
  function requestContinue(available){if(state.phase!=='GAME_OVER'||state.timeOver||state.hearts>0||!available)return false;phase('AD_CONTINUE');return true;}
  function completeContinue(success){
   if(state.phase!=='AD_CONTINUE')return false;
   if(!success){phase('GAME_OVER');return false;}
   state.hearts=heartBalance?heartBalance.addHearts(1):1;
   state.continued=true;
   state.hurtRemaining=Math.max(C.rules.hurtImmunity,3);
   rescueCannon();
   countdownReturn=defeatPhase||'NORMAL_COMBAT';
   state.countdown=C.countdown.duration;
   phase('COUNTDOWN');
   return true;
  }
  function finalize(){if(!['GAME_OVER','ALL_CLEAR'].includes(state.phase))return false;state.finalResult=state.phase;state.rewardCoins=C.coins(state.score);phase('RESULT');return true;}
  function dispose(){clearShots();state.pendingThrow=null;state.bonusMoles.forEach(m=>m.alive=false);phase('PLAZA');}
  return{state,start,step,fire,boatHit,moveCannon,ramShelter,krakenShelter,autoTarget,pause,resume,nextRound,damagePlayer,requestContinue,completeContinue,finalize,dispose,useSkill,visible:()=>false,hitActor:()=>false};
 }
 const api={create};if(node)module.exports=api;else root.MoleGame.PangCannonCore=api;
})(typeof window!=='undefined'?window:globalThis);
