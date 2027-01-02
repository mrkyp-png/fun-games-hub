/* Two stationary touch boards. Each keeps the existing fever limit of eight. */
(function(root){
  'use strict';
  const MG=root.MoleGame;
  function create({config,rng,gridSize=4,weapon='hammer',kingHp=0}) {
    const count=gridSize*gridSize;
    const upper=MG.GridPartition.partition({gridSize,checkerboard:true});
    const reserved=weapon==='hammer'?[]:weapon==='alipunch'?[count-gridSize,count-1]:[count-1];
    const upperPoints=upper.spawnPoints.filter(sp=>!reserved.includes(sp.regionId));
    const lower=upperPoints.map(sp=>({...sp,id:sp.id+count,regionId:sp.regionId+count}));
    const settings={...config,multiHit:false,fourHit:false,animalMultiHit:false,reverseTarget:false,dualTarget:false,
      maxConcurrentMoles:kingHp?6:8,maxConcurrentAnimals:0,maxConcurrentBombs:0,maxConcurrentItems:0,
      bombChance:0,strongBombChance:0,obstacles:false,shieldItems:false,cannonBurst:false,goodChance:0,relay:false,noGolden:true}; // V1720 C 사용자: 피버타임엔 일반 두더지(치면 안 됨) 없음 — 마구 터치하다 하트 잃고 실패 뜨던 것
    const schedulers=[upperPoints,lower].map(spawnPoints=>MG.SpawnScheduler.create({
      regions:spawnPoints.map(sp=>({id:sp.regionId})),spawnPoints,config:settings,rng
    }));
    // Scheduler-local IDs overlap. Prefix only the lower render IDs; region IDs are globally unique.
    const lowerPop=p=>({...p,id:'lower-'+p.id});
    const lowerResult=r=>r&&({...r,...(r.popId!=null?{popId:'lower-'+r.popId}:{})});
    /* V2350 C 사용자(피버 "더 맞추고 싶은 생각이 안 든다" → 대왕 두더지): 위판 = 대왕 한 마리, 아래판 두더지를 잡을 때마다 대왕 체력이 깎임 */
    if(kingHp){
      const king={hp:kingHp,max:kingHp,gone:0,pop:{id:'king',type:'mole',regionId:0,x:.5,y:gridSize===3?.75:.77,poseIndex:0,hitsRequired:1,hitsTaken:0,remaining:99,big:gridSize===3?2.15:2.9,hat:7,appearance:'spiky',dying:false}};
      const low=schedulers[1],scheduler={
        king,
        tick(dt){const b=low.tick(dt);if(king.pop.dying)king.gone+=dt;return {spawned:b.spawned.map(lowerPop),expired:b.expired.map(lowerPop)}},
        getActivePops(){return (king.gone<1.6?[king.pop]:[]).concat(low.getActivePops().map(lowerPop))},
        resolveRegion(id,opts){return id>=count?low.resolveRegion(id,opts).map(lowerResult):[]},
        resolveHit(id,opts){return String(id).startsWith('lower-')?lowerResult(low.resolveHit(Number(String(id).slice(6)),opts)):null},
        forceRetreatAll(){low.forceRetreatAll();king.pop.dying=true},
        lockMoleRegions(ids){low.lockMoleRegions(ids)},unlockMoleRegions(ids){low.unlockMoleRegions(ids)}
      };
      return {scheduler,king,config:settings,spawnPoints:lower,upper:[],lower,count};
    }
    const scheduler={
      tick(dt){const a=schedulers[0].tick(dt),b=schedulers[1].tick(dt);return {spawned:a.spawned.concat(b.spawned.map(lowerPop)),expired:a.expired.concat(b.expired.map(lowerPop))}},
      getActivePops(){return schedulers[0].getActivePops().concat(schedulers[1].getActivePops().map(lowerPop))},
      resolveRegion(id,opts){const results=schedulers[id>=count?1:0].resolveRegion(id,opts);return id>=count?results.map(lowerResult):results},
      resolveHit(id,opts){const lower=String(id).startsWith('lower-');const result=schedulers[lower?1:0].resolveHit(lower?Number(String(id).slice(6)):id,opts);return lower?lowerResult(result):result},
      forceRetreatAll(){schedulers.forEach(s=>s.forceRetreatAll())},
      lockMoleRegions(ids){schedulers.forEach(s=>s.lockMoleRegions(ids))},
      unlockMoleRegions(ids){schedulers.forEach(s=>s.unlockMoleRegions(ids))}
    };
    return {scheduler,config:settings,spawnPoints:upperPoints.concat(lower),upper:upperPoints,lower,count};
  }
  MG.FeverField={create};
})(window);
