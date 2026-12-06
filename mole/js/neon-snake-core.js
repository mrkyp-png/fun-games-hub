/* NEON SNAKE v1.1: deterministic grid rules; no DOM, renderer or economy. */
(function(root){'use strict';
 const ARENAS=Object.freeze(Array.from({length:8},(_,id)=>{
  const width=15+id,height=width,total=width*height;
  return Object.freeze({id,width,height,visibleColumns:7,visibleRows:7,total,stepMs:500-id*30,candyGoal:20+id*5});
 }));
 const DIR=Object.freeze({up:{x:0,y:-1},right:{x:1,y:0},down:{x:0,y:1},left:{x:-1,y:0}}),opposite={up:'down',down:'up',left:'right',right:'left'};
 const comboWindow=5;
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
  s.combo=0;s.bestCombo=0;s.lastCandyTick=null;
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
 function emptyCells(s){const a=ARENAS[s.arenaId],occupied=new Set(s.body.map(p=>p.y*a.width+p.x)),out=[];for(let y=0;y<a.height;y++)for(let x=0;x<a.width;x++)if(!occupied.has(y*a.width+x))out.push({x,y});return out;}
 function roll(random){const r=random();if(!Number.isFinite(r)||r<0||r>=1)throw Error('Invalid random source');return r;}
 function randomIndex(cells,random){return Math.floor(roll(random)*cells.length);}
 function goldenPrize(random){const r=roll(random);return r<.70?'coin':r<.90?'heart':'ticket';}
 function spawnChallengeCandy(s,random){
  if(!s.perfectChallenge||s.foods.length||s.body.length+s.pendingGrowth>=ARENAS[s.arenaId].total)return;
  const cells=emptyCells(s);
  const cell=cells[randomIndex(cells,random)];
  s.foods.push(candy(cell,s.collected,s.arenaId));
  event(s,'foodSpawn');
 }
 function go(s,random=Math.random){if(s.state!=='countdown'||s.finalResult)return false;if(s.initialCountdown){if(s.queued){s.direction=s.queued;s.facing[0]=s.direction;}s.queued=null;s.initialCountdown=false;}s.state='playing';spawnChallengeCandy(s,random);event(s,'go');return true;}
 function finish(s,result){if(s.finalResult||!['gameOver','stageClear','perfectClear','forfeit'].includes(result))return false;s.finalResult=result;s.queued=null;s.state=result==='gameOver'?'collisionAnimation':result;if(result==='perfectClear')s.foods=[];event(s,'finished',{result});return true;}
 function tick(s,random=Math.random){if(s.state!=='playing'||s.finalResult)return false;
  if(s.queued)s.direction=s.queued;s.queued=null;
  const a=ARENAS[s.arenaId],next=nextPoint(s),foodIndex=s.foods.findIndex(p=>same(p,next)),food=s.foods[foodIndex],gain=food?(food.kind==='golden'?3:1):0,growing=s.body.length<a.total&&(s.pendingGrowth+gain>0),colliders=growing?s.body:s.body.slice(0,-1);
  if(!valid(next,a)||colliders.some(p=>same(p,next))){
   finish(s,s.perfectChallenge?'stageClear':'gameOver');
   s.state='collisionAnimation';
   return false;
  }
  const prize=food&&s.arenaId===0?(food.kind==='golden'?goldenPrize(random):'coin'):null;
  const before=s.body.map(copy);s.body.unshift(next);if(!growing)s.body.pop();
  s.facing=s.body.map((p,i)=>{const oldIndex=Math.min(i,before.length-1),old=before[oldIndex];const dx=p.x-old.x,dy=p.y-old.y;return dx>0?'right':dx<0?'left':dy>0?'down':dy<0?'up':s.facing[oldIndex]||s.direction;});
  s.tick++;
  if(food){
   const points=food.kind==='golden'?50:10;
   if(prize)s.loot[prize]++;
   s.combo++;s.bestCombo=Math.max(s.bestCombo,s.combo);s.lastCandyTick=s.tick;
   s.score+=points;s.collected++;s.foods.splice(foodIndex,1);event(s,'eat',{kind:food.kind,points,prize,x:next.x,y:next.y});
  }
  else if(s.combo&&s.tick-s.lastCandyTick>=comboWindow)s.combo=0;
  s.pendingGrowth=Math.max(0,Math.min(a.total-s.body.length,s.pendingGrowth+gain-(growing?1:0)));
  if(s.body.length===a.total){s.pendingGrowth=0;finish(s,'perfectClear');return true;}
  if(s.collected>=a.candyGoal&&!s.choiceShown){s.choiceShown=true;s.state='clearChoice';event(s,'clearChoice');}
  if(s.state==='playing')spawnChallengeCandy(s,random);event(s,'tick');return true;
 }
 function choose(s,perfect){if(s.state!=='clearChoice'||s.finalResult)return false;if(!perfect)return finish(s,'stageClear');s.perfectChallenge=true;s.state='countdown';s.queued=null;return true;}
 function pause(s){if(!['playing','countdown','clearChoice','clearConfirm'].includes(s.state)||s.finalResult)return false;s.resumeState=s.state==='clearChoice'?'clearChoice':'playing';if(!s.initialCountdown)s.queued=null;s.state='paused';return true;}
 function resume(s){if(s.state!=='paused')return false;s.state=s.resumeState==='clearChoice'?'clearChoice':'countdown';return true;}
 function canClear(s){return s.choiceShown&&s.perfectChallenge&&!s.finalResult;}
 function confirmClear(s){if(s.state!=='paused'||!canClear(s))return false;s.state='clearConfirm';return true;}
 function clearDecision(s,yes){if(s.state!=='clearConfirm')return false;if(yes)return finish(s,'stageClear');s.state='paused';return true;}
 function rewardCoins(score,result,loot){return (loot?loot.coin:Math.floor(score/10))*({gameOver:1,stageClear:2,perfectClear:5,forfeit:0}[result]);}
 function coins(s,result=s.finalResult){return result?rewardCoins(s.score,result,s.arenaId===0?s.loot:null):0;}
 function finalScore(s){return s.score+Math.max(0,s.body.length-1)*10;}
 function comboTimeFraction(s,stepProgress){
  if(!s?.combo)return 0;
  return Math.max(0,1-(s.tick-s.lastCandyTick+stepProgress)/comboWindow);
 }
 const api={ARENAS,DIR,opposite,createState,reserve,startSafe,emptyCells,go,tick,choose,pause,resume,canClear,confirmClear,clearDecision,finish,coins,finalScore,comboTimeFraction,rewardCoins};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;root.MoleGame=root.MoleGame||{};root.MoleGame.NeonSnakeCore=api;
})(typeof window!=='undefined'?window:globalThis);
