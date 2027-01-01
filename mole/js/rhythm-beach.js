(function(root){
 'use strict';
 function create(screen){
  const sea=screen.querySelector('.rp-a-sea'),sky=screen.querySelector('.rp-a-sky'),ocean=root.MoleGame.RhythmBeachOcean.create(sea);
  const gulls=Array.from(screen.querySelectorAll('.rp-gull')),gullMotions=new Map();
  const reduced=root.matchMedia('(prefers-reduced-motion: reduce)');
  let running=false,paused=false,lastTime=0,weaponHorizon=null,sunset=0;
  function layout(horizonY){
   if(Number.isFinite(horizonY))weaponHorizon=horizonY;
   const w=screen.clientWidth,h=screen.clientHeight,scale=Math.max(w/1024,h/1536),offset=(h-1536*scale)/2;
   const shore=offset+942*scale,horizon=Math.max(0,Math.min(shore-1,weaponHorizon??h*.37)),waterHeight=Math.max(1,shore-horizon);
   sky.style.height=Math.max(0,horizon+1)+'px';sea.style.top=horizon+'px';sea.style.height=waterHeight+'px';ocean.resize(w,waterHeight);
   screen.style.setProperty('--rp-horizon',horizon.toFixed(1)+'px'); // V1815 C 사용자: SCORE·COMBO·TIME 을 수평선 바로 위에
   if(running)ocean.render(reduced.matches?0:lastTime,true);
  }
  function stopGulls(){gullMotions.forEach(animation=>animation.cancel());gullMotions.clear();gulls.forEach(gull=>{gull.style.opacity='0';gull.style.transform='';});}
  function flyGull(gull,index,first){
   if(!running||paused)return;
   const w=screen.clientWidth||400,ltr=Math.random()<.5,x0=ltr?-50:w+50,x1=ltr?w+50:-50,dy=(Math.random()-.5)*60,duration=9000+Math.random()*9000;
   gull.style.top=(18+Math.random()*16).toFixed(1)+'%';gull.style.width=(16+Math.random()*14).toFixed(0)+'px';
   gull.firstElementChild.style.animationDuration=(.32+Math.random()*.2).toFixed(2)+'s';
   if(reduced.matches){gull.style.opacity='1';gull.style.transform=`translateX(${w*[.18,.5,.78][index%3]}px)`;return;}
   const animation=gull.animate([{transform:`translate(${x0}px,0)`,opacity:1},{transform:`translate(${x1}px,${dy}px)`,opacity:1}],{duration,delay:first?0:Math.random()*2000,easing:'linear',fill:'both'});
   gullMotions.set(gull,animation);
   // 비치 진입 즉시 세 마리를 서로 다른 화면 안 위치에서 시작한다.
   if(first)animation.currentTime=duration*[.18,.5,.78][index%3];
   animation.onfinish=()=>{if(!running)return;animation.cancel();flyGull(gull,index,false);};
  }
  function startGulls(){stopGulls();gulls.forEach((gull,index)=>flyGull(gull,index,true));}
  // V2338 C 사용자: 노멀 = 밤바다. 별은 켤 때 한 번만 그리고, 반짝임은 두 장의 투명도만 바꿈(가벼움)
  let stars=null;
  function setNight(on){
   screen.classList.toggle('is-night',!!on);ocean.setNight(on);if(!on||stars)return;
   stars=[0,1].map(k=>{const c=root.document.createElement('canvas'),g=c.getContext('2d');const q=Math.max(1,Math.min(2.2,(screen.clientWidth||390)*Math.min(root.devicePixelRatio||1,3)/780));/* 휴대폰 화면 점 수만큼 그려 별이 흐려지지 않게 */c.width=780*q;c.height=640*q;g.scale(q,q);c.className='rp-night-stars'+(k?' is-b':'');
    for(let i=0;i<(k?70:95);i++){const x=Math.random()*780,y=Math.pow(Math.random(),1.25)*630,big=Math.random()<.14,r=big?2.1+Math.random()*1.3:.7+Math.random()*1,tone=['255,255,255','190,215,255','255,236,190'][Math.floor(Math.random()*3)];
     if(big){const h=g.createRadialGradient(x,y,0,x,y,r*5);h.addColorStop(0,'rgba('+tone+',.55)');h.addColorStop(1,'rgba('+tone+',0)');g.fillStyle=h;g.fillRect(x-r*5,y-r*5,r*10,r*10);g.fillStyle='rgba('+tone+',.9)';g.fillRect(x-r*3.2,y-.5,r*6.4,1);g.fillRect(x-.5,y-r*3.2,1,r*6.4);}
     g.fillStyle='rgba('+tone+','+(.55+Math.random()*.45)+')';g.beginPath();g.arc(x,y,r,0,6.29);g.fill();}
    sky.prepend(c);return c;});
  }
  function stop(){running=false;paused=false;stopGulls();ocean.stop();lastTime=0;screen.classList.remove('rp-beach-running','rp-beach-paused');sea.hidden=true;}
  function start(){stop();running=true;screen.classList.add('rp-beach-running');sea.hidden=false;layout();startGulls();update(0);}
  function pause(on){paused=on;screen.classList.toggle('rp-beach-paused',on);gullMotions.forEach(animation=>on?animation.pause():animation.play());}
  // Preserve caller hooks until the replacement character is specified.
  function hurt(){}
  function combo(){}
  function update(time){
   if(!running||paused)return;
   lastTime=Math.max(0,time);
   // V1857 C 사용자: 콤보가 쌓이면 하늘·바다가 노을빛 (V1859 C 사용자: 박자 물결 삭제)
   ocean.setSunset(sunset);if(Math.abs(sunset-(sky._sun??-1))>.01){sky._sun=sunset;sky.style.setProperty('--rp-sunset',sunset.toFixed(2));} /* V1877 C: 값이 바뀔 때만(매 프레임 스타일 다시 계산 → fps 저하) */
   ocean.render(reduced.matches?0:lastTime);
  }
  stop();layout();return {start,stop,pause,hurt,combo,update,layout,setNight,setSunset(v){sunset=Math.max(0,Math.min(1,v));},dbg(){return {running,paused,seaHidden:sea.hidden,ocean:ocean.dbg()};}};
 }
 root.MoleGame=root.MoleGame||{};root.MoleGame.RhythmBeach={create};
})(window);
