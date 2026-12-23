(function(root){'use strict';const MG=root.MoleGame,C=MG.NeonSnakeCore,KEY='mole.neonSnake.records.v1',PENDING='mole.neonSnake.settlement.v1';
 function defaults(){return {version:1,tutorial:false,arenas:C.ARENAS.map((a,i)=>({best:0,cleared:false,unlocked:i===0}))};}
 function unlockCleared(arenas){for(let i=0;i<arenas.length-1;i++)if(arenas[i].unlocked&&arenas[i].cleared)arenas[i+1].unlocked=true;}
 function load(){const base=defaults(),raw=root.localStorage.getItem(KEY);if(!raw)return base;let saved;try{saved=JSON.parse(raw);}catch(e){throw Error('Snake save is unreadable');}if(saved.version!==1||!Array.isArray(saved.arenas))throw Error('Unsupported snake save');base.tutorial=!!saved.tutorial;base.arenas=base.arenas.map((a,i)=>{const s=saved.arenas[i]||{};const best=Number.isSafeInteger(s.best)&&s.best>=0?s.best:0;return {best,cleared:!!s.cleared,unlocked:i===0||!!s.unlocked};});unlockCleared(base.arenas);return base;}
 function tutorial(){const s=load();s.tutorial=true;root.localStorage.setItem(KEY,JSON.stringify(s));}
 function commit(result){const s=load(),a=C.ARENAS[result.arenaId];if(!a||!s.arenas[result.arenaId].unlocked||!Number.isSafeInteger(result.score)||result.score<0||!['gameOver','stageClear','perfectClear'].includes(result.result))throw Error('Invalid snake settlement');
  const loot=result.loot;
  if(loot&&(a.id!==0||!['coin','heart','ticket'].every(kind=>Number.isSafeInteger(loot[kind])&&loot[kind]>=0&&loot[kind]<=a.total)))throw Error('Invalid snake pickup reward');
  if(result.coins!==C.rewardCoins(result.score,result.result,loot))throw Error('Invalid snake reward');
  const finalScore=result.finalScore??result.score;
  if(!Number.isSafeInteger(finalScore)||finalScore<result.score)throw Error('Invalid snake final score');
  const record=s.arenas[a.id],oldBest=record.best,before=s.arenas.map(x=>x.unlocked);record.best=Math.max(record.best,finalScore);record.cleared=record.cleared||(result.result==='stageClear'||result.result==='perfectClear')&&result.clear!==false;/* V2256 C 사용자: 보스를 이겨야 다음 라운드가 열림 */
  unlockCleared(s.arenas);
  if(!MG.Economy.awardCoinsOnce(result.playId,result.coins))throw Error('Coin award could not be saved');
  if(loot&&!MG.Economy.awardNeonSnakeRewardsOnce(result.playId,loot.heart,loot.ticket))throw Error('Pickup reward could not be saved');
  root.localStorage.setItem(KEY,JSON.stringify(s));root.localStorage.removeItem(PENDING);
  return {coins:result.coins,best:record.best,newRecord:finalScore>oldBest,unlocked:s.arenas.findIndex((x,i)=>x.unlocked&&!before[i]),records:s};
 }
 function recover(){const raw=root.localStorage.getItem(PENDING);if(raw)return commit(JSON.parse(raw));return null;}
 function bossCleared(state){if(state.boss?.won===true)return true;let wins=[];try{wins=JSON.parse(root.localStorage.getItem('mole.snake.bossWins')||'[]');}catch(e){}return wins.includes(state.arenaId);}
 function settle(state){if(state.finalResult==='forfeit')return {coins:0,best:load().arenas[state.arenaId].best,newRecord:false,unlocked:-1,records:load()};
  recover();const result={playId:state.playId,arenaId:state.arenaId,score:state.score,finalScore:C.finalScore(state),result:state.finalResult,coins:C.coins(state),clear:bossCleared(state),...(state.arenaId===0?{loot:state.loot}:{})};
  root.localStorage.setItem(PENDING,JSON.stringify(result));const settled=commit(result);state.settlementComplete=true;return settled;
 }
 function start(id){recover();if(!load().arenas[id]?.unlocked)throw Error('Arena is locked');const playId='neon-snake:'+(root.crypto?.randomUUID?root.crypto.randomUUID():Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));return C.createState(id,playId);}
 MG.NeonSnakeStore={load,tutorial,recover,settle,start,KEY,PENDING};
})(window);
