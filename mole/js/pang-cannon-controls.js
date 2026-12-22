/* V1759 C: left joystick moves the cannon, right joystick moves the reticle (auto-fire is in the controller); skill buttons above the right stick. */
(function(root){'use strict';
 const SKILLS=[['shield','🛡️','Shield'],['targeting','🎯','Targeting'],['ai','🤖','AI']];
 function layout(width,height,insets={left:0,right:0,bottom:0}){const size=Math.round(Math.max(84,Math.min(110,width*.246))),pad=Math.max(14,height*.022),bottom=height-pad-(insets.bottom||0)-size,left={x:pad+(insets.left||0),y:bottom,w:size,h:size},right={x:width-pad-(insets.right||0)-size,y:bottom,w:size,h:size},span=right.x-(left.x+size),gap=6,skill=Math.round(Math.max(40,Math.min(52,(span-gap*4)/3))),row=3*skill+2*gap,x0=left.x+size+(span-row)/2,y=bottom+size-skill;
  // V1777 C 사용자: 스킬 3개 = 두 조이스틱 사이 맨 아래 한 줄(조이스틱 105→96px 로 줄여 겹치지 않게) — 화면 덜 차지
  return{move:left,aim:right,skills:SKILLS.map((_,i)=>({x:x0+i*(skill+gap),y,w:skill,h:skill}))};}

 function create(host,options={}){const held=new Set(),buttons=SKILLS.map(([id,icon,label])=>{const b=document.createElement('button');b.type='button';b.className='ppc-skill';b.dataset.skill=id;const src=root.MoleGame.Skills?.skillById(id)?.icon;if(src){const wrap=document.createElement('span'),im=document.createElement('img');wrap.className='ppc-skill-ic';im.alt='';im.src=src;wrap.appendChild(im);b.appendChild(wrap);}else b.textContent=icon;b.setAttribute('aria-label',label);return b;});
  function stick(name){const el=document.createElement('div'),knob=document.createElement('span');el.className='ppc-stick ppc-stick-'+name;el.appendChild(knob);return{el,knob,id:null,x:0,y:0};}
  const move=stick('move'),aimStick=stick('aim');let enabled=false,disposed=false,aim={u:.5,v:.42};host.append(move.el,aimStick.el,...buttons);
  const listeners=[];function listen(el,type,fn){el.addEventListener(type,fn);listeners.push(()=>el.removeEventListener(type,fn));}
  function paint(s){const r=s.el.getBoundingClientRect().width*.32;s.knob.style.transform='translate('+s.x*r+'px,'+s.y*r+'px)';s.el.classList.toggle('is-held',s.id!==null);/* V2164 C 사용자: 누르는 동안 알맹이 들어감 */}
  function set(s,e){const r=s.el.getBoundingClientRect(),max=r.width*.32;let x=(e.clientX-r.left-r.width/2)/max,y=(e.clientY-r.top-r.height/2)/max;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l;}s.x=x;s.y=y;paint(s);}
  function release(s){s.id=null;s.x=s.y=0;paint(s);}
  for(const s of [move,aimStick]){listen(s.el,'pointerdown',e=>{if(!enabled||s.id!==null)return;e.preventDefault();s.id=e.pointerId;s.el.setPointerCapture?.(e.pointerId);set(s,e);});listen(s.el,'pointermove',e=>{if(e.pointerId===s.id)set(s,e);});for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(s.el,type,e=>{if(e.pointerId===s.id)release(s);});}
  function reset(){held.clear();release(move);release(aimStick);}
  function single(button,fn){listen(button,'pointerdown',e=>{e.preventDefault();if(!enabled||button.disabled||held.has(e.pointerId))return;held.add(e.pointerId);button.setPointerCapture?.(e.pointerId);fn();});for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(button,type,e=>held.delete(e.pointerId));}
  for(const b of buttons)single(b,()=>options.onSkill?.(b.dataset.skill));
  function place(el,p){el.style.left=p.x+'px';el.style.top=p.y+'px';el.style.width=p.w+'px';el.style.height=p.h+'px';}
  let hostW=800,hostH=450; /* V2252 C 사용자: fps — 화면 크기는 바뀔 때만 읽음(매 프레임 읽기 없앰) */
  function resize(){const rect=host.getBoundingClientRect();hostW=Math.max(1,rect.width||800);hostH=Math.max(1,rect.height||450);const style=root.getComputedStyle?.(host),safe=side=>parseFloat(style?.getPropertyValue('--ppc-safe-'+side))||0,d=layout(rect.width||800,rect.height||450,{left:safe('left'),right:safe('right'),bottom:safe('bottom')});place(move.el,d.move);place(aimStick.el,d.aim);buttons.forEach((el,i)=>place(el,d.skills[i]));paint(move);paint(aimStick);}
  listen(root,'resize',resize);const observer=root.ResizeObserver?new root.ResizeObserver(resize):null;observer?.observe(host);resize();
  listen(root,'blur',()=>{reset();options.onBlur?.();});listen(document,'visibilitychange',()=>{if(document.hidden){reset();options.onBlur?.();}});
  function curve(x,y,dead,exponent){
   const magnitude=Math.hypot(x,y);
   if(magnitude<=dead)return 0;
   return Math.pow(Math.min(1,(magnitude-dead)/(1-dead)),exponent)/magnitude;
  }
  function update(dt){
   if(!enabled||disposed)return{...aim};
   const width=hostW,height=hostH;
   const aimGain=curve(aimStick.x,aimStick.y,.055,1.1);
   if(aimGain){
    const step=Math.min(width,height)*.85*Math.max(0,dt)*aimGain;
    aim.u=Math.max(.08,Math.min(.92,aim.u+aimStick.x*step/width));
    aim.v=Math.max(.08,Math.min(.82,aim.v+aimStick.y*step/height));
   }
   const moveGain=curve(move.x,move.y,.1,1.6);
   if(moveGain){
    const step=width*.5*Math.max(0,dt)*moveGain;
    options.onMove?.(move.x*step,move.y*step);
   }
   return{...aim};
  }
  function setEnabled(on){enabled=!!on;if(!enabled)reset();}
  function setSkills(ids){for(const b of buttons)b.disabled=!ids.includes(b.dataset.skill);}
  function dispose(){if(disposed)return;disposed=true;observer?.disconnect();setEnabled(false);listeners.forEach(f=>f());for(const el of [move.el,aimStick.el,...buttons])el.remove();}
  // V1772 C: AI skill steers the reticle (eased toward a screen point).
  function steerTo(u,v,k){aim.u=Math.max(.08,Math.min(.92,aim.u+(u-aim.u)*k));aim.v=Math.max(.08,Math.min(.82,aim.v+(v-aim.v)*k));}
  return{update,setEnabled,setSkills,reset,dispose,steerTo,buttons,aim:()=>({...aim})};
 }
 root.MoleGame.PangCannonControls={create,layout};
})(window);
