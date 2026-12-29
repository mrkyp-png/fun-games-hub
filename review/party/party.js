/* 술자리·교실 놀이 시험판: 369 와 아파트. 위 두 줄 구멍 = 두더지, 맨 아랫줄 = 숫자판과 '짝!' 버튼 */
(function(){
const Q=new URLSearchParams(location.search),mode=/^(369|apt|mix)$/.test(Q.get('m'))?Q.get('m'):'369',lerp=(a,b,k)=>a+(b-a)*Math.max(0,Math.min(1,k)),pickOf=a=>a[Math.floor(Math.random()*a.length)],$=s=>document.querySelector(s);
try{localStorage.setItem('mole.chapter','1');localStorage.setItem('mole.weapon','hammer')}catch(e){}
const claps=n=>(String(n).match(/[369]/g)||[]).length;
const P=window.Party={mode,claps,n:0,game:mode==='apt'?'apt':'369',st:'intro',wait:1.7,q:0,left:0,ok:0,bad:0,ended:false};
let api=null,pops=[],need=0,did=0,limit=1,apt=null,labels=[],since=0;
/* 소리: 직접 만든 짧은 음 */
let ac;const audio=()=>{try{ac=ac||new (window.AudioContext||webkitAudioContext)();if(ac.state==='suspended')ac.resume()}catch(e){}return ac};addEventListener('pointerdown',audio,true);
function tone(f,d=.09,v=.16,type='triangle',to){const c=audio();if(!c)return;const o=c.createOscillator(),g=c.createGain(),t=c.currentTime;o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(c.destination);o.start(t);o.stop(t+d)}
function clapSound(){const c=audio();if(!c)return;for(const w of [0,.012,.026]){const n=c.createBufferSource(),b=c.createBuffer(1,c.sampleRate*.12,c.sampleRate),a=b.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=(Math.random()*2-1)*Math.exp(-i/(c.sampleRate*.018));const f=c.createBiquadFilter(),g=c.createGain();f.type='bandpass';f.frequency.value=1500;f.Q.value=.8;g.gain.value=.55;n.buffer=b;n.connect(f).connect(g).connect(c.destination);n.start(c.currentTime+w)}}
/* 화면 */
let panel,big,small,bar,clapBtn,strip;
function show(main,sub,cls){big.textContent=main;small.textContent=sub||'';panel.className='pt-panel '+(cls||'');big.style.animation='none';void big.offsetWidth;big.style.animation=''}
function layout(){const b=$('#mole-board'),k=[6,7,8].map(i=>$('.lane-button[data-region="'+i+'"]')).filter(Boolean);if(!b||k.length<3)return;const r=b.getBoundingClientRect(),a=k[0].getBoundingClientRect(),z=k[2].getBoundingClientRect();if(!a.width||!r.width)return;
 Object.assign(panel.style,{left:a.left+'px',width:z.right-a.left+'px',top:r.top+r.height*.69+'px',height:r.height*.29+'px'});for(const e of [clapBtn,strip])Object.assign(e.style,{left:a.left+8+'px',width:z.right-a.left-16+'px',top:a.top+4+'px',height:a.height-8+'px'})}
function skin(){document.body.classList.toggle('pt-369',P.game==='369');clapBtn.hidden=P.game!=='369'||P.st==='off';strip.hidden=P.game!=='apt'||P.st==='off';panel.hidden=P.st==='off'}
function label(p,text,cls){const e=document.createElement('div');e.className='pt-label '+(cls||'');e.textContent=text;const b=$('#mole-board').getBoundingClientRect();e.style.left=b.left+p.x*b.width+'px';e.style.top=b.top+p.y*b.height+'px';e.dataset.r=p.regionId;document.body.append(e);labels.push(e);return e}
const wipe=()=>{labels.forEach(e=>e.remove());labels=[]};
const alive=p=>p&&!p.dying&&!(p.sinkIn>0);
function leave(){pops.forEach(p=>{if(alive(p))p.remaining=0});pops=[]}
function born(region){const p=api.spawn(region);if(!p)return null;p.remaining=p.life=99;p.golden=false;p.good=false;p.bombKind=null;p.behavior=pickOf(['phone','thief']);p.wobbled=true;p.hat=api.hat();pops.push(p);return p}
const holes=()=>[0,1,2,3,4,5].filter(i=>api.free(i));
function gain(v){P.ok++;window.__run().combo.onJuggle(v);window.__hud()}
function lose(){P.bad++;const r=window.__run();r.combo.onObstacleHit();window.__lives(r.lives-1);window.__hud();tone(190,.35,.22,'sawtooth',70);if(r.lives<=0)setTimeout(()=>window.__fin(),500)}
/* ---- 369 ---- */
function next369(){const h=holes();if(!h.length)return;P.n++;need=claps(P.n);did=0;limit=lerp(1.75,.85,(P.n-1)/50)*(need>1?1.4:1);P.left=limit;P.st='live';since=0;born(pickOf(h));
 // 10까지는 숫자를 보여 주고, 그 뒤로는 바로 앞 숫자만 보고 스스로 셈
 P.n<=10?show(P.n,'','is-count'):show('?',(P.n-1)+' 다음은?','is-count');tone(P.n%2?520:620,.07,.1)}
function done369(text){P.st='gap';P.wait=.16;show(P.n+'',text,'is-ok');tone(880,.09,.13);}
function fail369(why){P.st='gap';P.wait=1.05;leave();show(P.n+'',need?(need>1?'짝! 두 번이었어요':'짝! 이었어요'):why,'is-bad')}
function clap(e){e&&e.preventDefault();clapSound();clapBtn.classList.remove('hit');void clapBtn.offsetWidth;clapBtn.classList.add('hit');if(P.st!=='live'||P.game!=='369')return;
 if(!need){fail369('박수가 아니에요');lose();return}
 if(++did>=need){leave();gain(need>1?300:150);done369(need>1?'짝짝!':'짝!')}else show(big.textContent,'한 번 더!','is-count')}
/* ---- 아파트 ---- */
function nextApt(){const q=P.q++,k=Math.min(6,3+(q>>1)),base=k+1+Math.floor(Math.random()*k),N=q>=6?base+Math.floor(Math.random()*k):base;apt={k,N,i:0,f:0,step:lerp(.46,.25,q/10),show:lerp(.62,.4,q/9),who:[]};P.st='stack';P.wait=.1;show('아파트',k+'명이 손을 쌓아요','is-word');strip.innerHTML=''}
function call(){P.st='call';P.wait=apt.step*1.6;P.left=0;show(apt.N+'층!','몇 번째 두더지일까요?','is-count');tone(520,.12,.18);setTimeout(()=>tone(780,.18,.18),110);strip.innerHTML=Array.from({length:apt.N},(_,i)=>'<i'+(i===apt.N-1?' class="goal"':'')+'></i>').join('')}
function answer(){return apt.who[(apt.N-1)%apt.k]}
function reveal(text,cls){wipe();apt.who.forEach((p,i)=>{if(p)label(p,i+1+'',p===answer()?'is-answer':'')});show(apt.N+'층',text,cls);P.st='gap'}
/* 두더지 버튼: false = 무시, true = 진짜 타격 */
P.press=(region)=>{if(P.st==='off')return false;const p=pops.find(q=>q.regionId===region&&alive(q));if(!p)return false;
 if(P.game==='369'){if(P.st!=='live')return false;pops=[];if(need){p.good=true;P.bad++;fail369('');tone(190,.35,.2,'sawtooth',70)}else{P.ok++;done369('')}return true}
 if(P.st!=='call')return false;const a=answer();if(p===a){P.ok++;const early=Math.max(0,apt.N-apt.f);if(early)gain(early*30),P.ok--;reveal(early?'빨랐어요! +'+early*30:'맞았어요!','is-ok');tone(990,.14,.16);P.wait=.75}else{p.good=true;P.bad++;reveal((apt.N-1)%apt.k+1+'번째 두더지였어요','is-bad');P.wait=1.5}return true};
function finishSeg(){leave();wipe();strip.innerHTML='';
 if(mode==='mix'){const sw=P.game==='369'?P.n%10===0:P.q%2===0;if(sw&&since>0){since=0;P.game=P.game==='369'?'apt':'369';P.st='intro';P.wait=1.5;intro();return}}
 P.game==='369'?next369():nextApt()}
function intro(){skin();P.game==='369'?show('3·6·9','3, 6, 9가 들어간 수는 짝!','is-word'):show('아파트','쌓은 순서를 기억하세요','is-word')}
P.tick=(dt,a)=>{api=a;if(P.st==='off'||!panel)return;if(!P.begun){P.begun=true;intro()}
 if(P.st==='intro'){if((P.wait-=dt)<=0)P.game==='369'?next369():nextApt();return}
 if(P.st==='gap'){if((P.wait-=dt)<=0){since=1;finishSeg()}return}
 if(P.st==='live'){P.left-=dt;bar.style.transform='scaleX('+Math.max(0,P.left/limit)+')';if(!pops.length&&!need){const h=holes();if(h.length)born(pickOf(h))}if(P.left<=0){fail369('늦었어요');lose()}return}
 if(P.st==='stack'){if((P.wait-=dt)>0)return;if(apt.i<apt.k){const h=holes();if(!h.length)return;const p=born(pickOf(h));if(!p)return;apt.who.push(p);const e=label(p,++apt.i+'');setTimeout(()=>e.remove(),lerp(1100,620,P.q/9));tone(330+apt.i*70,.12,.15);P.wait=apt.i===apt.k?.85:apt.show}else call();return}
 if(P.st==='call'){if((P.wait-=dt)<=0){if(apt.f>=apt.N){reveal('늦었어요','is-bad');lose();P.wait=1.5;return}strip.children[apt.f]?.classList.add('on');apt.f++;tone(apt.f===apt.N?900:440,.05,.09,'square');P.wait=apt.f===apt.N?.45:apt.step}}
};
P.tune=c=>{c.party=true;c.multiHit=false;c.relay=false;c.noGolden=true;c.goodChance=0;c.bombChance=c.strongBombChance=0;c.maxConcurrentMoles=12;c.maxConcurrentAnimals=c.maxConcurrentBombs=0;c.obstacles=false};
P.end=(score,combo)=>{if(P.ended)return;P.ended=true;P.st='off';wipe();skin();document.body.classList.remove('pt-369');setTimeout(()=>{const d=document.createElement('div');d.className='wv-end';const name={369:'369',apt:'아파트',mix:'섞어서'}[mode];d.innerHTML='<div><h2>'+name+' 끝</h2><p>점수 <b>'+Math.round(score).toLocaleString()+'</b></p>'+(mode!=='apt'?'<p>도착한 숫자 <b>'+P.n+'</b></p>':'')+(mode!=='369'?'<p>아파트 <b>'+P.q+'</b>판</p>':'')+'<p>성공 <b>'+P.ok+'</b> · 실수 <b>'+P.bad+'</b></p><a href="../review/party/play.html?m='+mode+'">다시 하기</a><a class="sub" href="../review/party/index.html">놀이 고르기</a></div>';document.body.append(d)},500)};
addEventListener('DOMContentLoaded',()=>{MoleGame.Economy.spendHeart=()=>true;const st=document.createElement('style');st.textContent=`
.wv-end{position:fixed;inset:0;z-index:99999;display:grid;place-items:center;background:#030817e0;color:#fff;word-break:keep-all}.wv-end>div{width:min(86vw,340px);box-sizing:border-box;padding:24px 22px;border-radius:20px;background:#0b1a45;border:1.5px solid #57c8f2;text-align:center}.wv-end h2{margin:0 0 10px;font-size:27px}.wv-end p{margin:6px 0;font-size:19px}.wv-end p b{color:#ffe14d;font-size:24px}.wv-end a{display:block;margin-top:14px;padding:15px;border-radius:14px;font-size:20px;font-weight:800;color:#06122e;background:#7be0ff;text-decoration:none}.wv-end a.sub{margin-top:10px;padding:12px;background:#18306b;color:#fff;font-size:17px}
.pt-panel,.pt-clap,.pt-strip{position:fixed;z-index:30;box-sizing:border-box;font-family:inherit;color:#fff}.pt-panel[hidden],.pt-clap[hidden],.pt-strip[hidden]{display:none!important}
.pt-panel{pointer-events:none;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;word-break:keep-all}
.pt-big{font-weight:900;font-size:62px;line-height:1;text-shadow:0 0 18px #39b8ff;animation:ptpop .18s ease-out}.is-word .pt-big{font-size:42px}.pt-small{min-height:24px;margin-top:6px;font-size:18px;font-weight:700;color:#bfe9ff}
.pt-bar{width:70%;height:6px;margin-top:6px;border-radius:3px;background:#7be0ff;transform-origin:left;visibility:hidden}.pt-369 .is-count .pt-bar{visibility:visible}
.is-ok .pt-big{color:#7dffa8;text-shadow:0 0 18px #1fce66}.is-bad .pt-big{color:#ff8a8a;text-shadow:0 0 18px #ff2d3f}.is-bad .pt-small{color:#ffc4c4}@keyframes ptpop{from{transform:scale(1.35)}}
.pt-clap{border:1.5px solid #ffd44d;border-radius:0;clip-path:polygon(0 18px,18px 0,100% 0,100% calc(100% - 18px),calc(100% - 18px) 100%,0 100%);background:linear-gradient(#a87a12,#7a5406);font-size:44px;font-weight:900;text-shadow:0 0 14px #ffe88a;touch-action:manipulation}.pt-clap.hit{animation:pthit .16s}@keyframes pthit{0%{transform:scale(.94);filter:brightness(1.9)}}
.pt-strip{display:flex;flex-wrap:wrap;align-content:center;justify-content:center;gap:6px;pointer-events:none;background:#07102e;border:1.5px solid #234a86}.pt-strip i{width:24px;height:30px;border:1.5px solid #57c8f2;border-radius:4px;background:#0e2152}.pt-strip i.goal{border-color:#ffd44d;box-shadow:0 0 10px #ffd44d}.pt-strip i.on{background:#7be0ff}.pt-strip i.goal.on{background:#ffd44d}
.pt-label{position:fixed;z-index:31;transform:translate(-50%,10px);min-width:34px;height:34px;box-sizing:border-box;padding:0 6px;border-radius:17px;background:#fff;color:#0b1a45;font-size:22px;font-weight:900;line-height:34px;text-align:center;pointer-events:none}.pt-label.is-answer{background:#ffd44d;outline:3px solid #fff}
body:has(.pt-panel) .lane-button[data-region="6"],body:has(.pt-panel) .lane-button[data-region="7"],body:has(.pt-panel) .lane-button[data-region="8"]{visibility:hidden!important}`;document.head.append(st);
 const t=setInterval(()=>{if(document.querySelector('#splash')||!window.__bgStart||document.body.classList.contains('has-splash'))return;clearInterval(t);setTimeout(()=>window.__bgStart(),500);
  const u=setInterval(()=>{const s=window.__bgState?.();if(!s||s.introActive||!$('.lane-button[data-region="8"]')||P.ended)return;clearInterval(u);
   panel=document.createElement('div');big=document.createElement('div');small=document.createElement('div');bar=document.createElement('div');big.className='pt-big';small.className='pt-small';bar.className='pt-bar';panel.append(big,small,bar);clapBtn=document.createElement('button');clapBtn.className='pt-clap';clapBtn.textContent='짝!';clapBtn.addEventListener('pointerdown',clap);strip=document.createElement('div');strip.className='pt-strip';document.body.append(panel,clapBtn,strip);skin();layout();setInterval(layout,400)},100)},300)});
})();
