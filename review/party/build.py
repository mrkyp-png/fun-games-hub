# 369·무궁화 시험판: 실제 게임 파일을 복사해 등장 방식만 바꿈(공개 게임 파일은 그대로). 이 폴더에서 실행
import re,time
M='../../mole/'; rd=lambda p:open(p,encoding='utf-8-sig',newline='').read().replace('\r\n','\n')
def out(p,s): open(p,'w',encoding='utf-8',newline='').write(s)
def ed(s,prs,n):
    for a,b in prs: assert s.count(a)==1,(n,s.count(a),a[:80]); s=s.replace(a,b)
    return s
out('spawn.js',ed(rd(M+'js/spawn-scheduler.js'),[
 ("      if (config.relay) {\n        // V1713 C","      if (config.party) {\n        root.Party.tick(dt, { free: (r) => candidateSpawnPointsFor('mole').some((q) => q.regionId === r), hat: () => { const on = new Set(Array.from(active.values(), (q) => q.hat)); const a = [1,2,3,4,5,6,7].filter((h) => !on.has(h)); return a[Math.floor(Math.random() * a.length)] ?? 1; },\n          spawn: (r) => { partyRegion = r; const p = trySpawn('mole', true); partyRegion = null; if (p) { p.hitsRequired = 1; p.originalDurationHits = undefined; spawned.push(p); } return p; } });\n      } else if (config.relay) {\n        // V1713 C"),
 ("    let relayWait = 0.6;","    let partyRegion = null;\n    let relayWait = 0.6;"),
 ("      const candidates = candidateSpawnPointsFor(type);\n","      const candidates = candidateSpawnPointsFor(type).filter((q) => partyRegion == null || q.regionId === partyRegion);\n"),
 ("          pop.timedOut = true;","          pop.timedOut = !config.party;"),
 ("if (type === 'mole' && config.relay) return;","if (config.party || type === 'mole' && config.relay) return;"),
],'등장'))
out('game.js',ed(rd(M+'js/game.js'),[
 ('  function homeAction(action) {',"  window.__bgStart=()=>homeAction('lightMode');window.__bgState=()=>state;window.__run=()=>run;window.__lives=setRunLives;window.__hud=()=>updateHUD();window.__fin=()=>{if(state&&!state.ended)finish('lives')};\n  function homeAction(action) {"),
 ("  function currentChapter() {","  function currentChapter() { return 1;"),
 ("    if (MG.GameGuide.shouldShow()) {\n","    if (false) {\n"),
 ("    MG.Economy.setHearts(n);\n    refreshBoardStats();","    refreshBoardStats();"),
 ("      run = { combo: MG.ComboScore.create(), lives: MG.Economy.getHearts(),","      run = { combo: MG.ComboScore.create(), lives: 5,"),
 ("    const tickResult = state.scheduler.tick(dt, allowSpawns);\n","    window.Party.tune(state.config);\n    const tickResult = state.scheduler.tick(dt, allowSpawns);\n"),
 ("    finishFromRound(reason);\n","    window.Party.end(run.combo.score, run.combo.maxCombo);\n"),
 ("    const sp = state.spawnPoints.find((s) => s.regionId === regionId);\n    if (!sp) { recordInputTrace","    if (!window.Party.press(regionId)) return false;\n    const sp = state.spawnPoints.find((s) => s.regionId === regionId);\n    if (!sp) { recordInputTrace"),
 ("MG.ClayRoundOne?.setHat((currentChapter() - 1) % 8);","MG.ClayRoundOne?.setHat('mixed');"),
 ("    if (!state || state.ended || state.order || !run?.combo) return;","    return;"),
 ("    return !state.order && !state.feverEventActive && targetRimWeapons","    return false && targetRimWeapons"),
],'게임'))
out('clay.js',ed(rd(M+'js/clay-round1-local.js'),[("function spinUp(m,motion){","function spinUp(m,motion){if(root.Party?.mode==='red'&&m.regionId===1){const a=root.Party.yaw;return R.transform({rotation:[0,Math.sin(a/2),0,Math.cos(a/2)]})}")],'술래'))
out('loader.js',rd(M+'js/asset-loader-v1477.js').replace('location.href)','document.baseURI)'))
h=rd(M+'index.html').replace('<head>','<head>\n<base href="../../mole/">\n<meta name="robots" content="noindex">\n<script>/* 시험판 저장은 메모리에만: 실제 게임 기록 보호 */(function(){var P=Storage.prototype,g=P.getItem,m={};P.getItem=function(k){k=String(k);return k in m?m[k]:g.call(this,k)};P.setItem=function(k,v){m[String(k)]=String(v)};P.removeItem=function(k){m[String(k)]=null};P.clear=function(){}})()</script>',1); v=str(int(time.time()))
for a,b in (('spawn-scheduler','spawn'),('game','game'),('asset-loader-v1477','loader'),('clay-round1-local','clay')):
    h,n=re.subn(r'js/'+a+r'\.js\?v=[^"]*','../review/party/'+b+'.js?v='+v,h); assert n==1,(a,n)
h=h.replace("if ('serviceWorker' in navigator) {",'if (false) {')
k=h.index('<script src="../review/party/spawn.js'); h=h[:k]+'<script src="../review/party/party.js?v='+v+'"></script>\n'+h[k:]
h=re.sub(r"((?:requiredArt = |required = |preparePaths\()\[)'assets/([^']*)', 'assets/",r"\1new URL('assets/\2',document.baseURI).pathname, new URL('assets/",h)
h=h.replace("home2/wide-purple.png']","home2/wide-purple.png',document.baseURI).pathname]")
out('play.html',re.sub(r'<title>.*?</title>','<title>두더지팡 놀이 시험판</title>',h,1))
out('index.html','<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="robots" content="noindex"><meta name="viewport" content="width=device-width,initial-scale=1"><title>놀이 시험판</title><style>body{margin:0;min-height:100vh;background:#050d26;color:#fff;font-family:system-ui,"Malgun Gothic",sans-serif;display:grid;place-items:center;word-break:keep-all}main{width:min(90vw,380px);padding:24px 0}h1{font-size:25px;margin:0 0 16px}a{display:block;margin-top:12px;padding:18px;border-radius:16px;background:#0e2152;border:1.5px solid #57c8f2;color:#dff4ff;text-decoration:none;font-size:17px;line-height:1.5}b{display:block;font-size:25px;color:#fff;margin-bottom:4px}</style><main><h1>어떤 놀이를 해 볼까요?</h1><a href="play.html?m=red"><b>무궁화 꽃이 피었습니다</b>술래가 뒤돌았을 때만 두더지를 치고, 돌아보면 손을 멈추기</a><a href="play.html?m=369"><b>369</b>수를 세며 두더지를 잡고, 3·6·9가 들어간 수에는 짝!</a></main></html>'); print('만듦',v)
