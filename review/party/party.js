/* 술자리·교실 놀이 시험판: 369 와 무궁화 꽃이 피었습니다. 369 = 두더지판과 버튼판이 같은 3×3, 숫자표는 두더지 바로 밑, '짝!'은 화면 맨 아래 */
(function(){
const mode=new URLSearchParams(location.search).get('m')==='red'?'red':'369',lerp=(a,b,k)=>a+(b-a)*Math.max(0,Math.min(1,k)),pickOf=a=>a[Math.floor(Math.random()*a.length)],$=s=>document.querySelector(s);
try{localStorage.setItem('mole.chapter','1');localStorage.setItem('mole.weapon','hammer')}catch(e){}
const claps=n=>(String(n).match(/[369]/g)||[]).length;
const P=window.Party={mode,claps,n:0,game:mode,yaw:Math.PI,st:'intro',wait:1.7,q:0,left:0,ok:0,bad:0,ended:false};
let api=null,pops=[],need=0,did=0,limit=1;
/* 소리: 직접 만든 짧은 음 */
let ac;const audio=()=>{try{ac=ac||new (window.AudioContext||webkitAudioContext)();if(ac.state==='suspended')ac.resume()}catch(e){}return ac};addEventListener('pointerdown',audio,true);
function tone(f,d=.09,v=.16,type='triangle',to){const c=audio();if(!c)return;const o=c.createOscillator(),g=c.createGain(),t=c.currentTime;o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(c.destination);o.start(t);o.stop(t+d)}
function clapSound(){const c=audio();if(!c)return;for(const w of [0,.012,.026]){const n=c.createBufferSource(),b=c.createBuffer(1,c.sampleRate*.12,c.sampleRate),a=b.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=(Math.random()*2-1)*Math.exp(-i/(c.sampleRate*.018));const f=c.createBiquadFilter(),g=c.createGain();f.type='bandpass';f.frequency.value=1500;f.Q.value=.8;g.gain.value=.55;n.buffer=b;n.connect(f).connect(g).connect(c.destination);n.start(c.currentTime+w)}}
/* 화면 */
let panel,big,small,bar,clapBtn,edge;
function show(main,sub,cls){big.textContent=main;small.textContent=sub||'';panel.className='pt-panel '+(cls||'');big.style.animation='none';void big.offsetWidth;big.style.animation=''}
function layout(){const b=$('#mole-board'),k=(mode==='red'?[0,1,2]:[4]).map(i=>$('.lane-button[data-region="'+i+'"]')).filter(Boolean);if(!b||!k.length)return;const r=b.getBoundingClientRect(),a=k[0].getBoundingClientRect(),z=k[k.length-1].getBoundingClientRect();if(!a.width||!r.width)return;
 if(mode==='red'){Object.assign(panel.style,{left:a.left+'px',width:z.right-a.left+'px',top:a.top+'px',height:a.height+'px'});Object.assign(edge.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});return}
 const d=k[0].closest('.dialpad').getBoundingClientRect();Object.assign(clapBtn.style,{left:r.left+8+'px',top:d.bottom-62+'px',width:r.width-16+'px',height:'58px'});follow()}
function follow(){const b=$('#mole-board').getBoundingClientRect(),p=pops[0],w=112;Object.assign(panel.style,{left:(p?b.left+p.x*b.width:b.left+b.width/2)-w/2+'px',top:(p?Math.min(b.top+p.y*b.height+8,b.bottom-panel.offsetHeight):b.top+b.height/2-30)+'px',width:w+'px',height:'auto'})}
function skin(){document.body.classList.toggle('pt-369',P.game==='369');clapBtn.hidden=P.game!=='369'||P.st==='off';panel.hidden=P.st==='off'}
const alive=p=>p&&!p.dying&&!(p.sinkIn>0);
function leave(){pops.forEach(p=>{if(alive(p))p.remaining=0});pops=[]}
function born(region){const p=api.spawn(region);if(!p)return null;p.remaining=p.life=99;p.golden=false;p.good=false;p.bombKind=null;p.behavior=pickOf(['phone','thief']);p.wobbled=true;p.hat=api.hat();pops.push(p);return p}
const holes=()=>[0,1,2,3,4,5,6,7,8].filter(i=>api.free(i));
function gain(v){P.ok++;window.__run().combo.onJuggle(v);window.__hud()}
function lose(){P.bad++;const r=window.__run();r.combo.onObstacleHit();window.__lives(r.lives-1);window.__hud();tone(190,.35,.22,'sawtooth',70);if(r.lives<=0)setTimeout(()=>window.__fin(),500)}
/* ---- 369 ---- */
function next369(){const h=holes();if(!h.length)return;P.n++;need=claps(P.n);did=0;limit=lerp(1.75,.85,(P.n-1)/50)*(need>1?1.4:1);P.left=limit;P.st='live';born(pickOf(h));follow();
 // 10까지는 숫자를 보여 주고, 그 뒤로는 바로 앞 숫자만 보고 스스로 셈
 P.n<=10?show(P.n,'','is-count'):show('?',(P.n-1)+' 다음은?','is-count');tone(P.n%2?520:620,.07,.1)}
function done369(text){P.st='gap';P.wait=.16;show(P.n+'',text,'is-ok');tone(880,.09,.13);}
function fail369(why){P.st='gap';P.wait=1.05;leave();show(P.n+'',need?(need>1?'짝! 두 번이었어요':'짝! 이었어요'):why,'is-bad')}
function clap(e){e&&e.preventDefault();clapSound();clapBtn.classList.remove('hit');void clapBtn.offsetWidth;clapBtn.classList.add('hit');if(P.st!=='live'||P.game!=='369')return;
 if(!need){fail369('박수가 아니에요');lose();return}
 if(++did>=need){leave();gain(need>1?300:150);done369(need>1?'짝짝!':'짝!')}else show(big.textContent,'한 번 더!','is-count')}
/* ---- 무궁화 꽃이 피었습니다 ---- 술래 = 윗줄 가운데(1번 자리), 두더지 = 아래 두 줄 */
const WORDS=[...'무궁화 꽃이 피었습니다'],BEATS=WORDS.map((c,i)=>c===' '?-1:i).filter(i=>i>=0),NOTES=[392,392,440,523,440,392,440,523,587,659];
let boss=null,beat=0,plan=[],fake=-1,pot=0,held=0;
function turnTo(target,dt,speed){const d=target-P.yaw,s=speed*dt;P.yaw+=Math.abs(d)<=s?d:Math.sign(d)*s}
function drawWords(cls,sub){big.innerHTML=WORDS.map((c,i)=>c===' '?' ':'<i class="'+(BEATS.indexOf(i)<beat?'on':'')+'">'+c+'</i>').join('');small.textContent=sub;panel.className='pt-panel is-red '+(cls||'')}
function nextRed(){const q=P.q++,total=lerp(3.3,1.7,q/11),kind=q<2?0:Math.floor(Math.random()*3); /* 0 고르게 1 끝을 후다닥 2 끝에서 뜸 들임 */
 const w=BEATS.map((_,i)=>kind===1?(i<6?1.25:.4):kind===2?(i<7?.75:i===8?2.6:.9):1),sum=w.reduce((a,b)=>a+b,0);plan=w.map(v=>v/sum*total);
 beat=0;pot=0;fake=q>=4&&Math.random()<.4?4+Math.floor(Math.random()*4):-1;P.st='go';P.wait=.35;document.body.classList.remove('pt-watch');drawWords('','지금 쳐요!')}
function keepMoles(max){pops=pops.filter(alive);if(pops.length>=max)return;const h=[3,4,5,6,7,8].filter(i=>api.free(i));if(h.length)born(pickOf(h))}
function tickRed(dt){
 if(!boss||!alive(boss)){boss=api.free(1)?api.spawn(1):null;if(boss){boss.remaining=boss.life=9999;boss.golden=false;boss.good=true;boss.bombKind=null;boss.behavior=null;boss.wobbled=true;boss.hat=2}}
 if(P.st==='intro'){turnTo(Math.PI,dt,9);if((P.wait-=dt)<=0)nextRed();return}
 if(P.st==='go'){turnTo(Math.PI,dt,14);if((held-=dt)<=0){held=.1;keepMoles(P.q<4?2:3)}
  if((P.wait-=dt)>0)return;
  if(beat===fake){fake=-1;P.st='fake';P.wait=.42;return}
  if(beat>=BEATS.length){P.st='turn';P.wait=.2;drawWords('is-stop','멈춰!');document.body.classList.add('pt-watch');tone(1050,.16,.2,'square');return}
  tone(NOTES[beat],.1,.17);P.wait=plan[beat++];drawWords('',pot?'+'+pot:'지금 쳐요!');return}
 if(P.st==='fake'){turnTo(Math.PI*.55,dt,12);if((P.wait-=dt)<=0)P.st='go';return}
 if(P.st==='turn'){turnTo(0,dt,17);if((P.wait-=dt)<=0){P.st='watch';P.wait=lerp(1,1.3,P.q/10)+Math.random()*.8}return}
 if(P.st==='watch'){turnTo(0,dt,17);if((held-=dt)<=0){held=.28;keepMoles(4)}if((P.wait-=dt)<=0){if(pot){gain(pot);tone(880,.12,.15);P.bank=(P.bank||0)+pot}else P.ok++;P.st='gap';P.wait=.45;document.body.classList.remove('pt-watch');drawWords('is-ok',pot?'안 걸렸다! +'+pot:'안 걸렸다!')}return}
 if(P.st==='gap'){if(!P.caught)turnTo(Math.PI,dt,9);if((P.wait-=dt)<=0){P.caught=false;nextRed()}}}
function pressRed(region){
 if(P.st==='watch'){P.st='gap';P.wait=1.15;P.caught=true;drawWords('is-stop',pot?'걸렸다! +'+pot+' 날아감':'걸렸다!');pot=0;lose();return false}
 if(P.st!=='go'&&P.st!=='fake')return false;
 const p=pops.find(q=>q.regionId===region&&alive(q));if(!p)return false;
 pops=pops.filter(q=>q!==p);P.hits=(P.hits||0)+1;pot+=10*Math.max(1,beat);small.textContent='+'+pot;return true}
/* 두더지 버튼: false = 무시, true = 진짜 타격 */
P.press=(region)=>{if(P.st==='off')return false;if(mode==='red')return pressRed(region);const p=pops.find(q=>q.regionId===region&&alive(q));if(!p)return false;
 if(P.game==='369'){if(P.st!=='live')return false;pops=[];if(need){p.good=true;P.bad++;fail369('');tone(190,.35,.2,'sawtooth',70)}else{P.ok++;done369('')}return true}
 return false};
function finishSeg(){leave();next369()}
function intro(){skin();if(mode==='red'){show('뒤돌 때만 쳐요','돌아보면 손을 멈춰요','is-word is-red');return}show('3·6·9','3, 6, 9가 들어간 수는 짝!','is-word')}
P.tick=(dt,a)=>{api=a;if(P.st==='off'||!panel)return;if(!P.begun){P.begun=true;intro()}
 if(mode==='red'){tickRed(dt);return}
 if(P.st==='intro'){if((P.wait-=dt)<=0)next369();return}
 if(P.st==='gap'){if((P.wait-=dt)<=0){finishSeg()}return}
 if(P.st==='live'){P.left-=dt;bar.style.transform='scaleX('+Math.max(0,P.left/limit)+')';if(!pops.length&&!need){const h=holes();if(h.length)born(pickOf(h))}if(P.left<=0){fail369('늦었어요');lose()}return}
};
P.tune=c=>{c.party=true;c.multiHit=false;c.relay=false;c.noGolden=true;c.goodChance=0;c.bombChance=c.strongBombChance=0;c.maxConcurrentMoles=12;c.maxConcurrentAnimals=c.maxConcurrentBombs=0;c.obstacles=false};
P.end=(score,combo)=>{if(P.ended)return;P.ended=true;P.st='off';skin();document.body.classList.remove('pt-369','pt-watch');setTimeout(()=>{const d=document.createElement('div');d.className='wv-end';d.innerHTML='<div><h2>'+(mode==='red'?'무궁화':'369')+' 끝</h2><p>점수 <b>'+Math.round(score).toLocaleString()+'</b></p>'+(mode==='red'?'<p>잡은 두더지 <b>'+(P.hits||0)+'</b></p>':'<p>도착한 숫자 <b>'+P.n+'</b></p>')+'<p>성공 <b>'+P.ok+'</b> · 실수 <b>'+P.bad+'</b></p><a href="../review/party/play.html?m='+mode+'">다시 하기</a><a class="sub" href="../review/party/index.html">처음으로</a></div>';document.body.append(d)},500)};
addEventListener('DOMContentLoaded',()=>{MoleGame.Economy.spendHeart=()=>true;const st=document.createElement('style');st.textContent=`
.wv-end{position:fixed;inset:0;z-index:99999;display:grid;place-items:center;background:#030817e0;color:#fff;word-break:keep-all}.wv-end>div{width:min(86vw,340px);box-sizing:border-box;padding:24px 22px;border-radius:20px;background:#0b1a45;border:1.5px solid #57c8f2;text-align:center}.wv-end h2{margin:0 0 10px;font-size:27px}.wv-end p{margin:6px 0;font-size:19px}.wv-end p b{color:#ffe14d;font-size:24px}.wv-end a{display:block;margin-top:14px;padding:15px;border-radius:14px;font-size:20px;font-weight:800;color:#06122e;background:#7be0ff;text-decoration:none}.wv-end a.sub{margin-top:10px;padding:12px;background:#18306b;color:#fff;font-size:17px}
.pt-panel,.pt-clap{position:fixed;z-index:30;box-sizing:border-box;font-family:inherit;color:#fff}.pt-panel[hidden],.pt-clap[hidden]{display:none!important}
.pt-panel{pointer-events:none;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;word-break:keep-all}
.pt-big{font-weight:900;font-size:62px;line-height:1;text-shadow:0 0 18px #39b8ff;animation:ptpop .18s ease-out}.is-word .pt-big{font-size:42px}.pt-small{min-height:24px;margin-top:6px;font-size:18px;font-weight:700;color:#bfe9ff}
.pt-bar{width:70%;height:6px;margin-top:6px;border-radius:3px;background:#7be0ff;transform-origin:left;visibility:hidden}.pt-369 .is-count .pt-bar{visibility:visible}
.is-ok .pt-big{color:#7dffa8;text-shadow:0 0 18px #1fce66}.is-bad .pt-big{color:#ff8a8a;text-shadow:0 0 18px #ff2d3f}.is-bad .pt-small{color:#ffc4c4}@keyframes ptpop{from{transform:scale(1.35)}}
.pt-clap{border:1.5px solid #ffd44d;border-radius:0;clip-path:polygon(0 18px,18px 0,100% 0,100% calc(100% - 18px),calc(100% - 18px) 100%,0 100%);background:linear-gradient(#a87a12,#7a5406);font-size:44px;font-weight:900;text-shadow:0 0 14px #ffe88a;touch-action:manipulation}.pt-clap.hit{animation:pthit .16s}@keyframes pthit{0%{transform:scale(.94);filter:brightness(1.9)}}
body.pt-key-red .lane-button:is([data-region="0"],[data-region="1"],[data-region="2"]){visibility:hidden!important}
.pt-key-369 .pt-clap{font-size:32px;padding:0}
.pt-key-369 #lane-button-bar{height:calc(100% - 64px)!important;margin-bottom:64px!important;grid-template-rows:repeat(3,1fr)!important}.pt-key-369 .lane-button{height:100%!important;min-height:0!important}
.pt-key-369 .pt-panel{padding:3px 4px;border-radius:14px;background:#fff}.pt-key-369 .pt-big{font-size:36px;color:#0b1a45;text-shadow:none}.pt-key-369 .is-word .pt-big{font-size:24px}.pt-key-369 .pt-small{font-size:14px;line-height:1.25;min-height:0;margin-top:0;color:#0b1a45}.pt-key-369 .is-bad{background:#ffb3ba}.pt-key-369 .is-ok{background:#a9ffc6}.pt-key-369 .pt-bar{height:4px;margin-top:2px;background:#1b8fe0}
.is-red{border:1.5px solid #57c8f2;border-radius:14px;background:#0b1a45}.is-red .pt-big{font-size:min(7.6vw,32px);white-space:nowrap}.is-red .pt-big i{font-style:normal;color:#4d6796;text-shadow:none}.is-red .pt-big i.on{color:#ffe14d;text-shadow:0 0 14px #ffb300}.is-red .pt-small{font-size:22px;min-height:30px;color:#fff}.is-red .pt-bar{display:none}.is-red.is-stop{border-color:#ff4d5e;background:#5a0d1b}.is-red.is-stop .pt-big i.on{color:#ffb3ba;text-shadow:none}.is-red.is-stop .pt-small{font-size:28px;font-weight:900}.is-red.is-ok .pt-small{color:#7dffa8}
.pt-edge{position:fixed;z-index:29;box-sizing:border-box;pointer-events:none;border-radius:8px;opacity:0;box-shadow:inset 0 0 0 4px #ff3347,inset 0 0 46px #ff334799}.pt-watch .pt-edge{opacity:1}`;document.head.append(st);
 const t=setInterval(()=>{if(document.querySelector('#splash')||!window.__bgStart||document.body.classList.contains('has-splash'))return;clearInterval(t);setTimeout(()=>window.__bgStart(),500);
  const u=setInterval(()=>{const s=window.__bgState?.();if(!s||s.introActive||!$('.lane-button[data-region="8"]')||P.ended)return;clearInterval(u);
   panel=document.createElement('div');big=document.createElement('div');small=document.createElement('div');bar=document.createElement('div');big.className='pt-big';small.className='pt-small';bar.className='pt-bar';panel.append(big,small,bar);clapBtn=document.createElement('button');clapBtn.className='pt-clap';clapBtn.textContent='짝!';clapBtn.addEventListener('pointerdown',clap);edge=document.createElement('div');edge.className='pt-edge';document.body.classList.add('pt-key-'+mode);document.body.append(edge,panel,clapBtn);skin();layout();setInterval(layout,400)},100)},300)});
})();
