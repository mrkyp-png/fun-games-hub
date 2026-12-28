# 연속 출현 시험판: 실제 게임 파일을 복사해 등장 방식만 바꿈(공개 게임 파일은 그대로). 이 폴더에서 실행
import re,time
M='../../mole/'; rd=lambda p:open(p,encoding='utf-8-sig',newline='').read().replace('\r\n','\n')
def out(p,s): open(p,'w',encoding='utf-8',newline='').write(s)
def ed(s,prs,n):
    for a,b in prs: assert s.count(a)==1,(n,s.count(a),a[:80]); s=s.replace(a,b)
    return s
out('spawn.js',ed(rd(M+'js/spawn-scheduler.js'),[
 ("    let relayWait = 0.6;","    let waveNo = 0, waveLeft = 0, waveWait = .3, waveGap = 0;\n    let relayWait = 0.6;"),
 ("      if (config.relay) {\n        // V1713 C","      if (config.wave) {\n"+rd('wave-rule.js')+"      } else if (config.relay) {\n        // V1713 C"),
 ("if (type === 'mole' && config.relay) return;","if (config.wave || type === 'mole' && config.relay) return;"),
],'등장'))
out('game.js',ed(rd(M+'js/game.js'),[
 ('  function homeAction(action) {',"  window.__bgStart=()=>homeAction('lightMode');window.__bgState=()=>state;window.__run=()=>run;\n  function homeAction(action) {"),
 ("  function currentChapter() {","  function currentChapter() { return window.WaveRule.round;"),
 ("    if (MG.GameGuide.shouldShow()) {\n","    if (false) {\n"),
 ("    MG.Economy.setHearts(n);\n    refreshBoardStats();","    refreshBoardStats();"),
 ("      run = { combo: MG.ComboScore.create(), lives: MG.Economy.getHearts(),","      run = { combo: MG.ComboScore.create(), lives: 5,"),
 ("    const tickResult = state.scheduler.tick(dt, allowSpawns);\n","    if (!state.feverEventActive) window.WaveRule.tune(state.config, 1 - state.timeRemaining / roundSeconds());\n    const tickResult = state.scheduler.tick(dt, allowSpawns);\n"),
 ("    finishFromRound(reason);\n","    window.WaveRule.end(run.combo.score, run.combo.kills, run.combo.maxCombo);\n"),
],'게임'))
out('loader.js',rd(M+'js/asset-loader-v1477.js').replace('location.href)','document.baseURI)'))
h=rd(M+'index.html').replace('<head>','<head>\n<base href="../../mole/">\n<meta name="robots" content="noindex">\n<script>/* 시험판 저장은 메모리에만: 실제 게임 기록 보호 */(function(){var P=Storage.prototype,g=P.getItem,m={};P.getItem=function(k){k=String(k);return k in m?m[k]:g.call(this,k)};P.setItem=function(k,v){m[String(k)]=String(v)};P.removeItem=function(k){m[String(k)]=null};P.clear=function(){}})()</script>',1); v=str(int(time.time()))
for a,b in (('spawn-scheduler','spawn'),('game','game'),('asset-loader-v1477','loader')):
    h,n=re.subn(r'js/'+a+r'\.js\?v=[^"]*','../review/wave/'+b+'.js?v='+v,h); assert n==1,(a,n)
h=h.replace("if ('serviceWorker' in navigator) {",'if (false) {')
k=h.index('<script src="../review/wave/spawn.js'); h=h[:k]+'<script src="../review/wave/ui.js?v='+v+'"></script>\n'+h[k:]
h=re.sub(r"((?:requiredArt = |required = |preparePaths\()\[)'assets/([^']*)', 'assets/",r"\1new URL('assets/\2',document.baseURI).pathname, new URL('assets/",h)
h=h.replace("home2/wide-purple.png']","home2/wide-purple.png',document.baseURI).pathname]")
out('play.html',re.sub(r'<title>.*?</title>','<title>두더지팡 연속 출현 시험판</title>',h,1))
out('index.html','<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>연속 출현 시험판</title><style>body{margin:0;min-height:100vh;background:#050d26;color:#fff;font-family:system-ui,"Malgun Gothic",sans-serif;display:grid;place-items:center;word-break:keep-all}main{width:min(90vw,380px);padding:24px 0}h1{font-size:25px;margin:0 0 16px}div{display:grid;grid-template-columns:1fr 1fr;gap:12px}a{padding:18px 8px;border-radius:16px;background:#0e2152;border:1.5px solid #57c8f2;color:#fff;text-decoration:none;text-align:center;font-size:18px}b{display:block;font-size:23px;margin-bottom:4px}</style><main><h1>몇 라운드를 해 볼까요?</h1><div>'+''.join(f'<a href="play.html?r={r}"><b>{r}라운드</b>{r}마리'+(' 연속' if r>1 else '씩')+'</a>' for r in range(1,9))+'</div></main></html>'); print('만듦',v)
