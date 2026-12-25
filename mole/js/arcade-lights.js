/* V2290 C 사용자: 두더지팡 오락기 불빛 — ① 테두리 전구가 차례로 켜지며 돎(콤보가 쌓이면 빨라짐) ② 맞힌 자리에서 금빛이 주변 타일로 퍼짐.
   밝기(opacity)·크기(transform)만 움직여 화면을 다시 그리지 않음 */
(function(root){
 'use strict';const MG=root.MoleGame=root.MoleGame||{};
 const SIDES=['top','right','bottom','left'],GAP=27;let box=null,rate=1,combo=0;const glows=[];
 function layout(){
  const w=box.clientWidth,h=box.clientHeight;if(!w||!h)return;
  SIDES.forEach((s,i)=>{const len=i%2?h:w,n=Math.max(3,Math.round(len/GAP/3)*3);box.children[i].style.setProperty('--step',len/n+'px');});
 }
 function mount(){
  const screen=document.getElementById('game-screen');if(!screen||box)return;
  box=document.createElement('div');box.className='arc-bulbs';box.setAttribute('aria-hidden','true');
  box.innerHTML=SIDES.map(s=>`<i class="is-${s}"><b></b><b></b><b></b></i>`).join('');
  screen.appendChild(box);
  /* 두 판의 높이 차이: 위 판은 우묵한 상자, 사이에 두꺼운 턱 */
  for(const [el,c] of [[document.getElementById('mole-board'),'arc-well'],[screen,'arc-lip']]){const d=document.createElement('div');d.className=c;d.setAttribute('aria-hidden','true');el?.appendChild(d);}
 new ResizeObserver(layout).observe(box);
 }
 function setCombo(n){
  combo=n;
  const next=n>=30?3:n>=20?2.4:n>=10?1.8:n>=5?1.35:1;if(next===rate||!box)return;rate=next;
  box.getAnimations({subtree:true}).forEach(a=>a.updatePlaybackRate(rate));
 }
 /* 맞힌 칸(board 안 비율 x·y)에서 금빛이 번짐 */
 function hit(board,x,y,grid){
  if(!board)return;let g=glows.find(e=>!e._busy);
  if(!g){if(glows.length>=6)g=glows[0];else{g=document.createElement('div');g.className='arc-hit-glow';glows.push(g);}}
  if(g.parentNode!==board)board.appendChild(g);
  g._anim?.cancel();g._busy=true;g.style.cssText=`left:${x*100}%;top:${y*100}%;width:${320/grid}%`;
  const a=g._anim=g.animate([{opacity:0,transform:'translate(-50%,-50%) scale(.45)'},{opacity:1,transform:'translate(-50%,-50%) scale(.85)',offset:.18},{opacity:.75,transform:'translate(-50%,-50%) scale(1)',offset:.5},{opacity:0,transform:'translate(-50%,-50%) scale(1.15)'}],{duration:420,easing:'ease-out'});
  a.onfinish=()=>{g._busy=false;g.style.opacity=0;};
 }
 MG.ArcadeLights={setCombo,hit,combo:()=>combo};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
})(window);
