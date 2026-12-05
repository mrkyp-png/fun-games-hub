/* Dedicated loadout/records. Existing skill quantities are read, never consumed. */
(function(root){'use strict';const MG=root.MoleGame,C=MG.PangCannonConfig,RECORDS='mole.pangCannon.records.v1',LOADOUT='mole.pangCannon.loadout.v1',PENDING='mole.pangCannon.settlement.v1';
 function read(key,fallback){const raw=root.localStorage.getItem(key);return raw===null?fallback:JSON.parse(raw);}
 function skills(allowShield=false){return MG.Skills.SKILLS.filter(s=>['targeting','ai','shield'].includes(s.id)&&MG.Skills.getQuantity(s.id)>0&&(s.id==='shield'?allowShield:MG.Skills.available(s.id)));}
 function loadout(allowShield=false){const owned=new Set(skills(allowShield).map(s=>s.id)),raw=read(LOADOUT,[]);if(!Array.isArray(raw))throw Error('Invalid cannon loadout');return[...new Set(raw)].filter(id=>owned.has(id)).slice(0,3);}
 function equip(ids,allowShield=false){if(!Array.isArray(ids)||ids.length>3||new Set(ids).size!==ids.length)return false;const allowed=new Set(skills(allowShield).map(s=>s.id));if(ids.some(id=>!allowed.has(id)))return false;root.localStorage.setItem(LOADOUT,JSON.stringify(ids));return true;}
 function records(){const data=read(RECORDS,{version:1,best:null,maxRound:0,allCleared:false,runs:[]});if(data.version!==1||!Array.isArray(data.runs))throw Error('Unsupported cannon records');return data;}
 function clearEntry(entry){
  if(!entry)return null;
  const hasSnapshot=Number.isInteger(entry.clearedRound)&&entry.clearedRound>=1&&entry.clearedRound<=8
   &&Number.isSafeInteger(entry.clearedScore)&&entry.clearedScore>=0;
  if(hasSnapshot)return entry;
  if(entry.clearedRound==null&&entry.outcome==='ALL_CLEAR'&&entry.round===8&&Number.isSafeInteger(entry.score)&&entry.score>=0)
   return {...entry,clearedRound:8,clearedScore:entry.score};
  return null;
 }
 function compareClears(a,b){
  return b.clearedRound-a.clearedRound||b.clearedScore-a.clearedScore||(a.completedAt||0)-(b.completedAt||0);
 }
 function rankClears(entries){return entries.map(clearEntry).filter(Boolean).sort(compareClears);}
 function bestClear(data=records()){return rankClears([data.bestClear,data.best,...data.runs])[0]||null;}
 function keepBestClear(data,entry){
  const candidate=clearEntry(entry),old=bestClear(data);
  const best=candidate&&(!old||compareClears(candidate,old)<0)?candidate:old;
  if(!best||best===data.bestClear)return false;
  data.bestClear=best;
  return true;
 }
 function recordClear(state,id){
  if(state.phase!=='ROUND_CLEAR'||state.clearedRound!==state.round)return false;
  const data=records();
  if(keepBestClear(data,{id,clearedRound:state.clearedRound,clearedScore:state.clearedScore,completedAt:Date.now()}))
   root.localStorage.setItem(RECORDS,JSON.stringify(data));
  return true;
 }
 function commit(result){if(!result||typeof result.id!=='string'||!['GAME_OVER','ALL_CLEAR'].includes(result.outcome)||!Number.isSafeInteger(result.score)||result.score<0||!Number.isInteger(result.round)||result.round<1||result.round>8||!Number.isSafeInteger(result.coins)||result.coins<0)throw Error('Invalid cannon result');const data=records();keepBestClear(data,result);if(!MG.Economy.awardCoinsOnce(result.id,result.coins))throw Error('Cannon reward could not be saved');if(!data.runs.some(r=>r.id===result.id))data.runs.push(result);data.runs.sort((a,b)=>b.score-a.score||a.completedAt-b.completedAt);data.runs=data.runs.slice(0,C.proposals.localRankingLimit);if(!data.best||result.score>data.best.score)data.best=result;data.maxRound=Math.max(data.maxRound,result.round);data.allCleared=data.allCleared||result.outcome==='ALL_CLEAR';root.localStorage.setItem(RECORDS,JSON.stringify(data));root.localStorage.removeItem(PENDING);return{...result,newRecord:data.best.id===result.id,records:data};}
 function recover(){const pending=read(PENDING,null);return pending?commit(pending):null;}
 function newId(){recover();return'pang-cannon:'+(root.crypto?.randomUUID?root.crypto.randomUUID():Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));}
 function settle(state,id){if(typeof id!=='string'||!/^pang-cannon:[a-zA-Z0-9:_-]+$/.test(id))throw Error('Invalid cannon settlement ID');if(state.phase!=='RESULT'||!state.finalResult)throw Error('Finalize cannon result first');recover();const result={id,outcome:state.finalResult,score:state.score,round:state.round,clearedRound:state.clearedRound,clearedScore:state.clearedScore,maxCombo:state.maxCombo,kills:state.kills+(state.bossKills||0),intercepts:state.intercepts,combatSeconds:state.combatSeconds,continued:!!state.continued,coins:state.rewardCoins,completedAt:Date.now()};root.localStorage.setItem(PENDING,JSON.stringify(result));const saved=commit(result);state.settlementComplete=true;return saved;}
 MG.PangCannonStore={skills,loadout,equip,records,bestClear,rankClears,recordClear,recover,newId,settle,RECORDS,LOADOUT,PENDING};
})(window);
