(function(root){
 'use strict';const MG=root.MoleGame=root.MoleGame||{};
 // V2285 C 사용자 '나만의 특별한 방식': 팡팡캐논 전용 폭발 — 유체로 계산한 불길(review/cannon-boom/fluid.cjs)에 무기별 색 연기, 살아서 반짝이는 불티, 흩어지는 파편, 충격 고리·바닥 빛, 피어오르는 수평선 연기, 숯불이 꺼지고 메워지는 바닥 구멍
 const hex=h=>[1,3,5].map(i=>(parseInt(h.slice(i,i+2),16)/255)**2.2);
 // row = 파편 그림 줄(-1 없음), light·dark = 연기 색
 const K=(light,dark,glow,row,spark=['#ffd24a','#ffe9a0','#ff9a3c','#ffffff'])=>({light,dark,glow,row,spark}),KIND={dynamite:K('#ff6f78','#8e1230','#ff7a3a',0),bomb:K('#b79aff','#2f1a78','#ff8a4a',1,['#8fe4ff','#ffd24a','#d9b8ff','#ffffff']),rocket:K('#a6e2ff','#1f5fa8','#ff8a3a',2,['#ffd24a','#ff9ad0','#8fe4ff','#ffffff']),'spiked-ball':K('#aebcd8','#33415e','#ff8a3a',3),tongdak:K('#ffc65a','#a84f0c','#ffa23a',4,['#ffe08a','#ffc23a','#fff2c0','#ffffff']),gimbap:K('#a6dc72','#1f6b2c','#ff9a3a',5,['#ffffff','#ffb04a','#ff9ad0','#ffe66a']),boat:K('#d9c4a4','#4a2f1c','#ff8a3a',-1),boss:K('#a7a4c8','#262244','#ff7a3a',-1,['#ffd24a','#ff9ad0','#8fe4ff','#ffffff']),dust:K('#e2dfe2','#6e6a78','#ffb070',-1),ink:K('#6a4d8c','#120a22','#ff4a3a',-1,['#ff6a5a','#ffd24a','#c79aff','#ffffff'])};
 // V2286 C 사용자: 폭발마다 여러 색 — [큰 불길, 작은 불길 둘]의 색
 const HUES={dynamite:['#ff5f7a','#ffb02e','#ff5fb8'],bomb:['#a884ff','#4fd0ff','#ff74cc'],rocket:['#7fd6ff','#ffd24a','#7a86ff'],'spiked-ball':['#a9c4ff','#ff9a4a','#7fe8e0'],tongdak:['#ffc040','#ff7a3a','#fff08a'],gimbap:['#8fe05a','#ffe04a','#ff8ac8'],boat:['#ffc27a','#ff6f5a','#7fd2ff'],boss:['#9a90ff','#ff6cc4','#4fdcff'],dust:['#ece6ea','#ffd08a','#bfe0ff'],ink:['#8a58ff','#ff4a90','#38dcec']};
 const NOISE='float hs(vec2 i){i=mod(i,289.);vec3 q=fract(vec3(i.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}';
 const VS='#version 300 es\nprecision highp float;layout(location=0)in vec2 a;layout(location=1)in vec4 A;layout(location=2)in vec4 B;layout(location=3)in vec4 C;layout(location=4)in vec4 D;uniform vec2 size;out vec2 q;flat out vec4 vB,vC,vD;flat out vec3 vA;void main(){q=a;vB=B;vC=C;vD=D;vA=A.xyz;vec2 e=a*vec2(A.z,A.w);float c=cos(B.x),s=sin(B.x);vec2 p=A.xy+vec2(c*e.x-s*e.y,s*e.x+c*e.y);gl_Position=vec4(p.x/size.x*2.-1.,1.-p.y/size.y*2.,0.,1.);}';
 // 연기 덩어리: B=(0,씨앗,깊이,삭음) C=(밝은색,뜨거움) D=(어두운색,바닥)
 const PUFF='#version 300 es\nprecision highp float;in vec2 q;flat in vec4 vB,vC,vD;flat in vec3 vA;uniform vec3 air,skyAt;layout(location=0)out vec4 o;layout(location=1)out vec4 ink;'+NOISE+`
void main(){vec2 p=vec2(q.x,-q.y),s=p*1.9+vB.y*17.;float r=length(p),an=atan(p.y,p.x);
 float n=ns(s)*.62+ns(s*2.3+4.)*.38,lump=ns(vec2(cos(an),sin(an))*2.1+vB.y*31.),edge=.80+.20*lump;if(r>edge)discard;
 float er=ns(s*.85+9.)*.82+ns(s*2.2+2.)*.18;er=mix(er,1.-r*.9,.30);if(er<vB.w*1.06-.03)discard;
 float k=r/edge,z=sqrt(max(0.,1.-k*k)),e=.06;vec2 g=vec2(ns(s+vec2(e,0.))-ns(s-vec2(e,0.)),ns(s+vec2(0.,e))-ns(s-vec2(0.,e)))/(2.*e);
 vec3 N=normalize(vec3(p/edge-g*.42*z,z+.12)),L=normalize(vec3(-.50,.74,.46));float key=clamp((dot(N,L)+.22)/1.22,0.,1.),up=.5+.5*N.y;
 vec3 smoke=mix(vD.rgb,vC.rgb,smoothstep(.12,.85,key*.8+up*.25+n*.18-.06));smoke*=mix(vec3(.50,.55,.78),vec3(1.22,1.12,.98),key);smoke+=vC.rgb*pow(1.-z,3.)*.18*up;smoke*=air;
 float h=vC.w+(z-.55)*.55+(n-.5)*.75;vec3 f=mix(vC.rgb*1.5+vec3(.25,.02,0.),vec3(1.,.42,.05),smoothstep(.18,.50,h));f=mix(f,vec3(1.,.80,.26),smoothstep(.45,.85,h));f=mix(f,vec3(1.,.98,.88),smoothstep(.80,1.25,h));
 vec3 c=mix(smoke+vC.rgb*smoothstep(-.35,.15,h)*.25,f,smoothstep(.06,.38,h));
 float rim=smoothstep(vB.w*1.06+.06,vB.w*1.06-.03,er)*step(.02,vB.w);c=mix(c,c*1.25,rim);
 if(vD.w<0.)c=mix(c,skyAt,clamp(-vD.w,0.,1.));gl_FragDepth=clamp(.5-(vB.z+z*vA.z)*.0002,0.,1.);o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);ink=vec4(0.);}`;
 // 빛 조각: C=(색,진하기) D.x 종류 0 불티 줄기 1 반짝 별 2 번짐 3 고리 4 섬광 살
 const LIGHT='#version 300 es\nprecision highp float;in vec2 q;flat in vec4 vB,vC,vD;layout(location=0)out vec4 o;layout(location=1)out vec4 ink;'+NOISE+`
void main(){float a=0.,w=0.;vec3 c=vC.rgb;float r=length(q);
 if(vD.x<.5){float x=q.x*.5+.5,t=pow(x,1.6);a=smoothstep(1.,.15,abs(q.y)/max(t,.04))*t*smoothstep(1.,.93,x);w=smoothstep(.55,1.,x)*smoothstep(.7,0.,abs(q.y));}
 else if(vD.x<1.5){float s=max(0.,1.-abs(q.x)*(1.+abs(q.y)*14.))*max(0.,1.-abs(q.y)*7.)+max(0.,1.-abs(q.y)*(1.+abs(q.x)*14.))*max(0.,1.-abs(q.x)*7.);a=clamp(s*1.6+exp(-r*r*14.)*1.1,0.,1.);w=smoothstep(.35,.0,r);}
 else if(vD.x<2.5){a=exp(-r*r*3.6)*smoothstep(1.,.55,r);w=a*.25;}
 else if(vD.x<3.5){float n=ns(vec2(atan(q.y,q.x)*5.,vB.y*9.)),th=vD.y*(.6+.8*n);a=smoothstep(1.,.985,r)*smoothstep(1.-th,.99,r);w=a*smoothstep(.95,.985,r);}
 else{float an=atan(q.y,q.x),n=ns(vec2(an*3.4+vB.y*7.,2.));float ray=smoothstep(.42,.80,n)*smoothstep(1.,.1,r*(1.35-.55*n));a=max(ray,exp(-r*r*16.));w=smoothstep(.75,.1,r);}
 c=mix(c,vec3(1.,.97,.88),w);a*=vC.w;o=vec4(pow(c,vec3(1./2.2))*a,a*vD.w);ink=vec4(0.);}`;
 function create(gl){
  const sh=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw Error('boom '+gl.getShaderInfoLog(x));return x;},prog=f=>{const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,VS));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,f));gl.linkProgram(p);return p;};
  const P=prog(PUFF),Q=prog(LIGHT),uP=gl.getUniformLocation(P,'size'),uQ=gl.getUniformLocation(Q,'size'),vao=gl.createVertexArray(),vb=gl.createBuffer(),ib=gl.createBuffer(),MAX=700,data=new Float32Array(MAX*16);
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ARRAY_BUFFER,ib);gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);for(let i=0;i<4;i++){gl.enableVertexAttribArray(1+i);gl.vertexAttribPointer(1+i,4,gl.FLOAT,false,64,i*16);gl.vertexAttribDivisor(1+i,1);}gl.bindVertexArray(null);
  const list=[];let seed=1;const R=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;},rr=(a,b)=>a+(b-a)*R(),out=x=>1-(1-Math.min(1,Math.max(0,x)))**3,cl=x=>Math.min(1,Math.max(0,x)),sm=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x);};
  /* x,y = 화면 위치(css 픽셀), s = 폭발 반지름(css 픽셀), ground = 바닥에서 터짐 */
  function burst({x,y,s,kind='dynamite',ground=false,at=0}){
   const K=KIND[kind]||KIND.dynamite,A=hex(K.light),D=hex(K.dark),e={x,y,s,at,ground,K,A,D,G:hex(K.glow),flow:ground?[[.06,.42,.05,.62,0,1],[.10,-.46,.03,.55,0,0],[0,0,0,1,0,R()<.5?1:0]]:[[.10,.55,-.42,.55,R()*6,0],[.17,-.58,.30,.50,R()*6,1],[0,0,0,1,rr(-.4,.4),R()<.5?1:0]],puffs:[],frags:[],sparks:[],pops:[],seed:R(),hue:(HUES[kind]||HUES.dynamite).map(hex)};e.flow.forEach((f,i)=>f.push(e.hue[(i+1)%3]));e.G=e.G.map((v,i)=>v*.55+e.hue[0][i]*.45);
   // 연달아 터지는 박자: 큰 것 하나, 작은 것 여럿
   const beats=ground?[[0,0,0,1],[.09,.34,0,.62],[.16,-.38,0,.58]]:[[0,0,0,1],[.07,.52,-.30,.58],[.13,-.50,-.12,.62],[.20,.16,-.66,.50],[.28,-.24,.36,.42]];
   for(const [t0,bx,by,bs] of beats){e.pops.push([t0,bx,by,bs]);}
   if(ground){
    for(let i=0;i<13;i++){const an=rr(0,6.283),v=rr(.5,1.5);e.puffs.push({t0:rr(0,.05),vx:Math.cos(an)*v,vz:Math.sin(an)*v,vy:rr(1.5,3.3),r:rr(.028,.068),life:rr(.8,1.25),seed:R()});}}
   if(!ground&&K.row>=0)for(let i=0;i<13;i++){const an=i/13*6.283+rr(-.2,.2),v=rr(1.5,3.0);e.frags.push({vx:Math.cos(an)*v,vy:Math.sin(an)*v+.55,c:i%5,sp:rr(-13,13),r0:R()*6,sz:rr(.13,.23),life:rr(.95,1.5),ph:R()*6});}
   const ns=ground?64:78;for(let i=0;i<ns;i++){const an=ground?rr(.12,3.02):R()*6.283,b=beats[i%beats.length],v=rr(1.7,4.3)*(ground?1.05:1);e.sparks.push({t0:b[0]+rr(0,.04),x:b[1]*.6,y:-b[2]*.6,vx:Math.cos(an)*v*(ground?.8:1),vy:Math.sin(an)*v*(ground?1.15:1)+(ground?0:.35),life:rr(.55,1.65),w:rr(.8,2.1),c:hex(K.spark[i%K.spark.length]),star:i%3===0,ph:R()*6.28});}
   if(list.length>5){e.flow=e.flow.slice(-1);e.sparks.length=Math.min(e.sparks.length,26);}if(list.length>9)list.shift();list.push(e);return e;}
  /* 보스 배: 뱃머리에서 뒤로 작은 폭발이 연달아 → 숨 고르듯 멈칫 → 선체가 갈라지며 큰 폭발 둘 → 잔폭발. hull=[왼쪽x,오른쪽x,y,높이] */
  function bossBlast({hull:[x0,x1,y,h],at}){const w=x1-x0;[.10,.34,.82,.56,.22,.70].forEach((f,i)=>burst({x:x0+w*f,y:y-h*(.25+.35*R()),s:w*(.11+.05*R()),kind:'boss',at:at+i*.17}));const T=at+1.32;burst({x:x0+w*.46,y:y-h*.45,s:w*.42,kind:'boss',at:T});burst({x:x0+w*.63,y:y-h*.7,s:w*.28,kind:'dynamite',at:T+.13});burst({x:x0+w*.28,y:y-h*.5,s:w*.24,kind:'boss',at:T+.24});[.15,.8,.5].forEach((f,i)=>burst({x:x0+w*f,y:y-h*.2,s:w*.10,kind:'boss',at:T+.62+i*.2}));return T;}
  /* 보스가 쏠 때 포구: 짧은 섬광 뒤 뭉게 연기. 같은 id 로 매 프레임 자리만 옮김(배를 따라감). up = 미사일(발사관 위로 솟는 연기) */
  const muzzles=[];function muzzle({id,x,y,s,at,up}){let m=muzzles.find(q=>q.id===id);if(!m){m={id,at,up,seed:R(),x0:x,puffs:Array.from({length:12},(_,i)=>{const an=i/12*6.283+rr(-.25,.25),v=up?rr(.25,.75):rr(.45,1.05);return{vx:Math.cos(an)*v*(up?1.25:1),vy:up?Math.abs(Math.sin(an))*.35+rr(0,.75):Math.sin(an)*v*.8,r:rr(.36,.62),t0:rr(0,.05),life:rr(.85,1.4),seed:R()};})};muzzles.push(m);}m.x=x;m.y=y;m.s=s;}
  let n=0;const put=(x,y,w,h,...r)=>{if(n>=MAX)return;data.set([x,y,w,h,...r],n*16);n++;};
  function flush(p,u,W,H){if(!n)return;gl.useProgram(p);gl.uniform2f(u,W,H);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,ib);gl.bufferSubData(gl.ARRAY_BUFFER,0,data.subarray(0,n*16));gl.drawArraysInstanced(gl.TRIANGLES,0,6,n);gl.bindVertexArray(null);n=0;}
  function draw(W,H,css,now){
   for(let i=list.length-1;i>=0;i--)if(now-list[i].at>2.6)list.splice(i,1);for(let i=muzzles.length-1;i>=0;i--)if(now-muzzles[i].at>1.45||now<muzzles[i].at-.5)muzzles.splice(i,1);if(!list.length&&!muzzles.length)return 0;const d=W/css,Y=.42;/* 바닥은 비스듬히 보이므로 세로 .42 */
   gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.disable(gl.DEPTH_TEST);
   // ① 뒤에 깔리는 빛: 바닥·물을 물들이는 빛, 충격 고리
   for(const e of list){const t=now-e.at,s=e.s*d,x=e.x*d,y=e.y*d;if(t<0)continue;const glow=sm(0,.03,t)*(1-sm(.12,.95,t));
    if(e.ground){put(x,y,s*3.1,s*3.1*Y,0,e.seed,0,0,...e.G,glow*.80,2,0,0,.45);put(x,y,s*1.3,s*1.3*Y,0,e.seed,0,0,...hex('#ffb44a'),glow*.70,2,0,0,.5);
     const q=out(t/.42);if(t<.5){put(x,y,s*2.2*q,s*2.2*q*Y,0,e.seed,0,0,...hex('#fff0cf'),(1-t/.5)*.95,3,.16*(1-q)+.03,0,.4);if(t>.05){const q2=out((t-.05)/.5);put(x,y,s*2.05*q2,s*2.05*q2*Y,0,e.seed+.4,0,0,...e.A,(1-t/.55)*.7,3,.28*(1-q2)+.05,0,.3);}}}
    else{put(x,y,s*2.7,s*2.7,0,e.seed,0,0,...e.G,glow*.62,2,0,0,.05);const q=out(t/.34);if(t<.4)put(x,y,s*2.05*q,s*2.05*q,0,e.seed,0,0,...hex('#fff0cf'),(1-t/.4)*.85,3,.12*(1-q)+.02,0,.3);}}
   flush(Q,uQ,W,H);
   for(const e of list){if(e.ground)continue;const T=now-e.at,s=e.s*d;e.sparks.forEach((p,i)=>{if(i%2)return;const t=T-p.t0;if(t<.12||t>p.life)return;const g=(1-Math.exp(-2.1*t))/2.1,X=e.x*d+(p.x+p.vx*g)*s,wy=e.y*d+s*(1.15+.55*((i*.37)%1)),k=t/p.life,f=Math.max(0,Math.sin(T*21+p.ph*3))*(1-k)*.85;put(X,wy,s*.11*p.w*.8,s*.018*p.w,0,p.ph,0,0,...hex('#ffb347'),f,2,0,0,.7);put(X+s*.03,wy+s*.045,s*.07*p.w*.8,s*.013*p.w,0,p.ph,0,0,...hex('#ff8a2a'),f*.7,2,0,0,.7);});}flush(Q,uQ,W,H);
   // ② 점토 연기(앞뒤가 서로 파고들게 깊이 비교)
   gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LESS);gl.clear(gl.DEPTH_BUFFER_BIT);gl.disable(gl.BLEND);
   for(const e of list)for(const p of e.puffs){const t=now-e.at-p.t0;if(t<0||t>p.life)continue;const k=t/p.life,s=e.s*d;
    {const g=(1-Math.exp(-.9*t))/.9,h=Math.max(0,p.vy*g-3.6*t*t),r=p.r*s*(1-sm(.8,1,k));put((e.x)*d+p.vx*g*s,e.y*d+p.vz*g*s*Y-h*s,r,r*.85,t*9+p.seed*6,p.seed,-p.vz*g*s*.5,0,...hex('#cfd3de'),-1.2,...hex('#6d7488'),0);continue;}}
   for(const m of muzzles)for(const p of m.puffs){const t=now-m.at-p.t0;if(t<0||t>p.life)continue;const k=t/p.life,g=(1-Math.exp(-4.2*t))/4.2*2.6,s=m.s*d,r=p.r*s*(.45+.75*out(t/.4)),X=m.x*d+p.vx*g*s-(m.x-m.x0)*d*.25*k,Yp=m.y*d-p.vy*g*s-t*s*.42;put(X,Yp,r,r*.94,0,p.seed,p.vy*s*.4,sm(.30,1,k),...hex('#e4e8f0'),1.15-t*7.5,...hex('#5d6478'),0);}
   flush(P,uP,W,H);
   flow(W,H,d,now);frags(W,H,d,now);
   // ③ 앞에서 반짝이는 빛: 섬광, 불티, 별
   gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
   for(const m of muzzles){const t=now-m.at,s=m.s*d;if(t<0||t>.16)continue;const k=1-t/.16;put(m.x*d,m.y*d,s*2.6,s*2.6,0,m.seed,0,0,...hex('#ffb04a'),k*.8,2,0,0,.1);put(m.x*d,m.y*d,s*1.7*(.6+.4*out(t/.06)),s*1.7*(.6+.4*out(t/.06)),0,m.seed,0,0,...hex('#ffe08a'),k,4,0,0,.35);}
   for(const e of list){const T=now-e.at,s=e.s*d,x=e.x*d,y=e.y*d;for(const [t0,bx,by,bs] of e.pops){const t=T-t0;if(t<0||t>.15)continue;const k=1-t/.15;put(x+bx*s,y+by*s-(e.ground?s*.35:0),s*1.75*bs*(.55+.45*out(t/.08)),s*1.75*bs*(e.ground?1.15:1)*(.55+.45*out(t/.08)),0,e.seed+bs,0,0,...hex('#ffe08a'),k*k,4,0,0,.35);}
    for(const p of e.sparks){const t=T-p.t0;if(t<0||t>p.life)continue;const at=q=>{const g=(1-Math.exp(-2.1*q))/2.1;return[p.x+p.vx*g,p.y+p.vy*g-1.35*q*q*.62];},a=at(t),b=at(Math.max(0,t-.055)),X=x+a[0]*s,Yp=y-a[1]*s,dx=(a[0]-b[0])*s,dy=-(a[1]-b[1])*s,l=Math.hypot(dx,dy),k=t/p.life,f=(1-sm(.55,1,k))*(.62+.38*Math.sin(T*46+p.ph));if(e.ground&&a[1]<-.35)continue;
     put(X-dx*.5,Yp-dy*.5,Math.max(l*.95,3.4*d),2.5*d*p.w*(1-.45*k),Math.atan2(dy,dx),p.ph,0,0,...p.c,f,0,0,0,.95);if(p.star&&k>.18){const z=(6.5+9*Math.abs(Math.sin(T*17+p.ph)))*d*p.w*(1-k*.4);put(X,Yp,z,z,0,p.ph,0,0,...p.c,f,1,0,0,.80);}}}
   flush(Q,uQ,W,H);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);return list.length;}
  let sky=[1,1,1];
  const FLOW='#version 300 es\nprecision highp float;in vec2 q;flat in vec4 vB,vC,vD;uniform sampler2D img;uniform vec3 air;layout(location=0)out vec4 o;layout(location=1)out vec4 ink;'+`
vec4 S(float f,vec2 u){vec2 c=vec2(mod(f,5.),floor(f/5.));return texture(img,(c+clamp(u,.004,.996))/5.);}
void main(){vec2 u=q*.5+.5;if(vB.w>.5)u.x=1.-u.x;float f=floor(vB.z),m=fract(vB.z);vec4 A=S(f,u),B=S(min(f+1.,24.),u);float a=mix(A.a,B.a,m);if(a<.004)discard;vec3 c=mix(A.rgb*A.a,B.rgb*B.a,m)/a;
 float k=smoothstep(.10,.48,c.r),k2=smoothstep(.42,.95,c.r);vec3 mid=mix(vD.rgb,vC.rgb,.42),s=mix(mix(vD.rgb*.55,mid,k),vC.rgb*1.30,k2);s=mix(s,mix(vec3(.10,.09,.10),vec3(.62,.58,.56),k),c.b*.45)*air;
 float h=c.g*(.80+.35*c.r);vec3 hue=vC.rgb/max(.2,max(vC.r,max(vC.g,vC.b))),e=mix(mix(vec3(.95,.10,.02),hue,.62),mix(vec3(1.,.30,.03),hue,.34),smoothstep(.06,.22,h));e=mix(e,vec3(1.,.62,.12),smoothstep(.18,.42,h));e=mix(e,vec3(1.,.90,.48),smoothstep(.42,.76,h));e=mix(e,vec3(1.,.99,.92),smoothstep(.74,1.,h));/* 불길: 가장자리는 무기 색, 속은 밝은 노랑~흰빛 */
 vec3 r=mix(s,e,smoothstep(.03,.20,h));if(vC.w>.5){float x=(q.x)*1.45;a*=smoothstep(0.,.035,.948-.050*x*x-u.y);}a*=vD.w;o=vec4(pow(clamp(r,0.,1.),vec3(1./2.2))*a,a);ink=vec4(0.);}`;
  const Fp=prog(FLOW),fu=Object.fromEntries(['size','img','air'].map(v=>[v,gl.getUniformLocation(Fp,v)])),load=src=>{const r={t:null},im=new Image();im.onload=()=>{const x=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,x);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);for(const w of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,w,gl.CLAMP_TO_EDGE);r.t=x;};im.src=src;return r;};
  const BASE='assets/pang-cannon/hd-v2285/',sheet={air:load(BASE+'flow-air.webp'),ground:load(BASE+'flow-ground.webp')},hole=[1,2,3].map(i=>load(BASE+'rim-'+i+'.webp')),FT=[1,2,3,4,5,6,7,8,9,10,11,12,14,16,18,20,22,24,26,28,30,32,34,36,37];
  const frameAt=t=>{const f=1+t*30;if(f>=37)return-1;let i=0;while(i<23&&FT[i+1]<=f)i++;return i+Math.min(1,(f-FT[i])/(FT[i+1]-FT[i]))*.999;};
  const FR='#version 300 es\nprecision highp float;in vec2 q;flat in vec4 vB,vC,vD;uniform sampler2D img;uniform vec3 air;layout(location=0)out vec4 o;layout(location=1)out vec4 ink;void main(){vec2 u=q*.5+.5;vec4 c=texture(img,vec2((vB.z+clamp(u.x,.01,.99))/5.,(vB.w+clamp(u.y,.01,.99))/6.));if(c.a<.02)discard;vec3 k=c.rgb*mix(vec3(1.),air,.7);k=mix(k,vec3(1.,.55,.16),vC.w*(.35+.65*smoothstep(.2,.9,1.-u.y)));float a=c.a*vD.w;o=vec4(k*a,a);ink=vec4(0.);}',Rp=prog(FR),ru=Object.fromEntries(['size','img','air'].map(v=>[v,gl.getUniformLocation(Rp,v)])),fragTex=load(BASE+'frags.webp');
  function frags(W,H,d,now){if(!fragTex.t)return;for(const e of list)for(const p of e.frags){const t=now-e.at-.02;if(t<0||t>p.life)continue;const s=e.s*d,g=(1-Math.exp(-1.7*t))/1.7,k=t/p.life,r=p.sz*s*(.5+.5*out(t/.1));put(e.x*d+p.vx*g*s,e.y*d-(p.vy*g-1.55*t*t)*s,r,r,p.r0+p.sp*t,0,p.c,e.K.row,0,0,0,Math.max(0,1-t*2.4),0,0,0,1-sm(.8,1,k));}
   gl.useProgram(Rp);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,fragTex.t);gl.uniform1i(ru.img,0);gl.uniform3fv(ru.air,sky);flush(Rp,ru.size,W,H);
   for(const e of list)for(const p of e.frags){const t=now-e.at-.02,L=Math.min(p.life,.95);if(t<.03||t>L)continue;const s=e.s*d;for(let j=1;j<=5;j++){const q=t-j*.032;if(q<0)break;const g=(1-Math.exp(-1.7*q))/1.7,z=(1-j/6)*(1-t/L)*.13*s*(.8+.3*Math.sin(now*40+j+p.ph));put(e.x*d+p.vx*g*s,e.y*d-(p.vy*g-1.55*q*q)*s,z,z,0,0,0,0,...hex(j<3?'#ffb84a':'#ff6a1e'),(1-j/6.5)*.8,2,0,0,.6);}}flush(Q,uQ,W,H);}
  function flow(W,H,d,now){gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
   for(const g of [false,true]){const tx=sheet[g?'ground':'air'].t;if(!tx)continue;for(const e of list){if(e.ground!==g)continue;for(const [t0,bx,by,sc,rot,flip,hue] of e.flow){const f=frameAt(now-e.at-t0);if(now-e.at<t0||f<0)continue;const h=e.s*d*(g?1.42:1.80)*sc,fade=(1-.9*sm(12.5,22.5,f))*.97;put(e.x*d+bx*e.s*d,e.y*d+by*e.s*d-(g?h*.80:0),h,h,rot,e.seed,f,flip,...hue,g?1:0,...hue.map((v,i)=>v*.16+e.D[i]*.35),fade);}}
    gl.useProgram(Fp);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tx);gl.uniform1i(fu.img,0);gl.uniform3fv(fu.air,sky.map(v=>.42+.58*v));/* 밤에도 색이 보이게 */flush(Fp,fu.size,W,H);}}
  /* 수평선: 밑에서 불이 타고 연기 덩어리가 하나씩 피어올라 커지며 바람에 흘러 흩어짐. cols = [{x,y(바다 선),h(높이),w,seed,wind,life 0~1}] css 픽셀 */
  function columns(cols,W,H,css,t){
   const d=W/css;gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LESS);gl.clear(gl.DEPTH_BUFFER_BIT);
   const far=[.40,.55,.74],L=hex('#a9adb8').map((v,i)=>v*.62+far[i]*.38),D=hex('#3f434f').map((v,i)=>v*.62+far[i]*.30);
   for(const c of cols){const N=34,T=12;for(let i=0;i<N;i++){const u=i/N+t/T,k=u%1,g=Math.floor(u)*7.7+i*3.3+c.seed*31,f=q=>{const v=Math.sin(g*12.9898+q*78.233)*43758.5453;return v-Math.floor(v);},up=k**.78,h=c.h*c.life;
     const x=c.x+(c.wind*up**1.7*.62+Math.sin(t*.55+k*5.5+c.seed)*.045*up+(f(1)-.5)*.13*(.25+up))*h,y=c.y-up*h,r=h*(.034+.125*up)*(.80+.50*f(2))*sm(0,.05,k)*(1-.55*sm(.72,1,k));
     put(x*d,y*d,r*d,r*d,0,f(3),(f(4)-.5)*r*d*1.5,0,...L,.62-k*9.5+f(5)*.25,...D,-.01-.99*sm(.30,.98,k)*.99);}
    for(let i=0;i<9;i++){const k=(t*(.95+.1*i%.3)+i/9)%1,h=c.h*c.life,r=h*.042*(1-k)**.7*sm(0,.12,k)*(1+.3*Math.sin(t*13+i));put((c.x+(i%3-1)*h*.030*(1-k)+Math.sin(t*8+i)*h*.008)*d,(c.y-k*h*.15)*d,r*d*.85,r*d*1.35,0,i*.13+c.seed,h*.06*d,0,...hex('#ff7a2a'),1.02-k*.75,...hex('#7a1c08'),0);}}
   flush(P,uP,W,H);
   gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);for(const c of cols){const h=c.h*c.life,b=.40+.09*Math.sin(t*11+c.seed*9)+.06*Math.sin(t*23);put(c.x*d,(c.y-h*.03)*d,h*.30*d,h*.15*d,0,0,0,0,...hex('#ff8a30'),b*.8,2,0,0,.5);put(c.x*d,(c.y+h*.035)*d,h*.20*d,h*.030*d,0,0,0,0,...hex('#ff9440'),b*.9,2,0,0,.6);}flush(Q,uQ,W,H);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);}
  // 바닥 구멍: 깨진 돌 두께는 그림, 안쪽 물은 실제로 출렁이고 빛남. h = [가운데x, 가운데y, 반지름x, 반지름y](픽셀)
  const HF='#version 300 es\nprecision highp float;in vec2 q;flat in vec4 vB,vC;uniform sampler2D img;uniform float t;uniform vec3 air;layout(location=0)out vec4 o;layout(location=1)out vec4 ink;'+NOISE+`
void main(){vec2 u=q*.5+.5;if(vB.z>.5)u.x=1.-u.x;vec2 half1=vec2(1.,.5);vec4 c=texture(img,clamp(u,.004,.996)*half1,-.6),M=texture(img,clamp(u,.004,.996)*half1+vec2(0.,.5));c.a*=vC.z<.5?1.:vC.z<1.5?M.r:M.g;/* 겹친 구멍은 돌 → 뚫린 곳 → 물 순서로 그려 하나로 이어짐 */if(c.a<.01)discard;vec3 k=c.rgb;vec2 m=(u-vec2(.49,.55))/vec2(.30,.27);
 float water=M.g;
 vec2 g=vec2(m.x*3.2,m.y*4.6)+vB.y*9.;float a=ns(g+vec2(t*.55,-t*.35)),b=ns(g*2.1+vec2(-t*.8,t*.5)+5.),w=1.-abs(a*1.2+b*.8-1.);
 vec3 sea=mix(vec3(.010,.085,.14),vec3(.05,.34,.44),smoothstep(.25,.85,a)*.8);sea=mix(sea,vec3(.02,.05,.08),smoothstep(.1,-.9,m.y)*.75);vec2 g2=vec2(m.x*2.1,m.y*6.5)+vB.y*9.;float s1=ns(g2+vec2(t*.45,-t*.5)),s2=ns(g2*1.9+vec2(-t*.6,t*.35)+3.),wv=s1*.62+s2*.38;sea=mix(vec3(.006,.050,.095),vec3(.030,.235,.330),smoothstep(.34,.70,wv));sea+=vec3(.30,.60,.70)*smoothstep(.64,.80,wv)*.55*smoothstep(-.5,.7,m.y);sea*=mix(.35,1.,smoothstep(-.95,.15,m.y));
 /* V2286 C 사용자: 구멍 사이로 바다 느낌의 야광색 — 안쪽 벽 그늘(위)은 어둡게 둬 깊이를 살림 */float deepK=smoothstep(-.80,.55,m.y),beat=.88+.12*sin(t*1.7+vB.y*20.);sea=mix(vec3(.010,.130,.230),vec3(.030,.560,.700),smoothstep(.25,.75,wv)*.75+.25*deepK)*mix(.30,1.12,deepK)*beat;sea+=vec3(.55,1.,.92)*smoothstep(.58,.76,wv)*.75*smoothstep(-.6,.5,m.y);
 k=mix(k,sea,water);
 k*=mix(vec3(1.),air,.55*(1.-water*.9));
 float lum=dot(c.rgb,vec3(.3,.5,.2)),soot=smoothstep(-.01,.05,c.r-c.b)*smoothstep(.66,.30,lum)*(1.-water),an=atan(m.y,m.x),sec=smoothstep(.46,.68,ns(vec2(cos(an),sin(an))*1.7+vB.y*23.)),cr=ns(u*vec2(26.,17.)+vB.y*5.),fl=.72+.28*ns(vec2(t*5.+an*2.,vB.y*9.));
 vec2 dr=m/max(length(m),.01);float w2=texture(img,(u-dr*vec2(.030,.045))*half1+vec2(0.,.5)).r,w3=texture(img,(u-dr*vec2(.060,.085))*half1+vec2(0.,.5)).r,band=max(w2,w3*.55)*(1.-M.r)*smoothstep(.12,.30,lum);float heat=vC.x*sec*max(band,soot*.6)*(.35+.95*smoothstep(.28,.70,cr+vC.x*.25))*fl;k=mix(k,mix(vec3(.62,.05,.01),vec3(1.,.50,.10),smoothstep(.25,.8,heat)),clamp(heat*1.5,0.,1.));k+=vec3(1.,.72,.30)*smoothstep(.62,1.,heat)*.7;k+=vec3(.03,.50,.56)*M.r*(1.-water)*.34*smoothstep(-1.3,-.2,m.y);/* 물빛이 돌 단면에 되비침 */
 float re=length(m)*.52+(ns(u*vec2(11.,8.)+vB.y*13.)-.5)*.34;if(vC.y>.001){/* 메워질 때 = 각진 돌조각이 바깥부터 하나씩 */vec2 sp=u*vec2(8.,5.5)+vB.y*7.,ic=floor(sp),best=vec2(0.);float bd=9.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 cc=ic+vec2(i,j),o2=cc+vec2(hs(cc+40.),hs(cc.yx+90.));float dd=length(o2-sp);if(dd<bd){bd=dd;best=o2;}}vec2 mu=((best-vB.y*7.)/vec2(8.,5.5)-vec2(.49,.55))/vec2(.30,.27);re=length(mu)*.52+(hs(floor(best*7.))-.5)*.30;}float open=vC.w*1.5,shut=(1.-vC.y)*1.35-.12*step(.001,vC.y),lim=min(open,vC.y>.001?shut:9.),al=c.a*smoothstep(lim,lim-.05,re);k*=mix(1.,.6,smoothstep(lim-.16,lim-.03,re)*(1.-water));/* 가운데서 터져 열리고, 바깥에서 안으로 메워짐 */o=vec4(clamp(k,0.,1.)*al,al);ink=vec4(0.);}`;
  const Hp=prog(HF),hu=Object.fromEntries(['size','img','t','air'].map(v=>[v,gl.getUniformLocation(Hp,v)]));
  function holes(hs,W,H,t){if(!hs.length)return;gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.useProgram(Hp);gl.uniform1i(hu.img,0);gl.uniform1f(hu.t,t);gl.uniform3fv(hu.air,sky);for(let pass=0;pass<(hs.length>1?3:1);pass++)hole.forEach((h,k)=>{if(!h.t)return;for(const [x,y,rx,ry,sd,age=9,left=9] of hs)if(Math.floor(sd*3)%3===k&&rx>1){put(x,y,rx,ry,(sd*7%1-.5)*.12,sd,(sd*13%1)>.5?1:0,0,1-sm(.9,2.4,age),left<.9?1-Math.max(0,left)/.9:0,pass,age<.16?out(age/.16):1,0,0,0,0);}gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,h.t);flush(Hp,hu.size,W,H);});
   // 가장자리에 붙은 작은 불씨(혀처럼 날름거리다 꺼짐)와 튀는 잔불티
   for(const [x,y,rx,ry,sd,age=9] of hs){const f=1-sm(1.0,2.3,age);if(f<=0||rx<1)continue;for(let i=0;i<7;i++){const q=n=>{const v=Math.sin(sd*91.7+i*37.1+n*12.9)*43758.5;return v-Math.floor(v);},life=f-q(1)*.35;if(life<=0)continue;const an=sd*6.28+(q(2)-.5)*2.0+(i%2)*2.6,px=x+Math.cos(an)*rx*.60,py=y+Math.sin(an)*ry*.58;
     const k=(t*.8+q(4))%1;put(px+Math.sin(t*3+i*5)*rx*.10*k,py-k*rx*.85,rx*.018*(1-k)+1,rx*.018*(1-k)+1,0,i,0,0,...hex('#ffb24a'),(1-k)*life,2,0,0,.8);}}
   flush(Q,uQ,W,H);gl.enable(gl.DEPTH_TEST);}
  /* 밤: 날아오는 무기 뒤에 무기 색 빛. ws = [x,y,반지름,종류](픽셀) */
  function halos(ws,W,H,t){if(!ws.length)return;gl.disable(gl.CULL_FACE);gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);for(const [x,y,r0,kind] of ws){const big=kind==='ship',r=big?r0*.55:r0,g=big?.45:1;const h=(HUES[kind]||HUES.boat).map(hex)[0],b=.92+.08*Math.sin(t*7+x*.01);put(x,y,r*2.5,r*2.5,0,0,0,0,...h,.62*b*g,2,0,0,.10);put(x,y,r*1.55,r*1.55,0,0,0,0,...hex('#fff1c8'),.60*b*g,2,0,0,.10);}flush(Q,uQ,W,H);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);}
  function setSky(v){gl.useProgram(P);gl.uniform3fv(gl.getUniformLocation(P,'skyAt'),v);}
  /* 바다에 비칠 불빛 목록: 지금 터지는 것과 수평선 불 */
  function lights(cols,css,H0,H1,now){const l=[],c=[];const add=(x,s,w,y,k)=>{if(l.length<24&&s>.02){l.push(x,s,w,y);c.push(...k);}};for(const e of list){const t=now-e.at;if(t<0||t>1.3||e.ground)continue;const f=sm(0,.04,t)*(1-sm(.18,1.2,t));add(e.x/css,f*(1.9+.9*(1-sky[0])),.125*e.s/60,(e.y+e.s*.25-H0)/(H1-H0),e.G);}for(const q of cols)add(q.x/css,.50+.12*Math.sin(now*11+q.seed*9)+.08*Math.sin(now*23+q.seed),.030,0,hex('#ff8a34'));while(l.length<24){l.push(0,0,1,0);c.push(0,0,0);}return[new Float32Array(l),new Float32Array(c)];}
  function setAir(v){sky=v;gl.useProgram(P);gl.uniform3fv(gl.getUniformLocation(P,'air'),v);}
  return{muzzle,wallGlow(x,y,rx,ry,k,color,W,H){gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);put(x,y,rx,ry,0,0,0,0,...color,k,2,0,0,.12);put(x,y,rx*.7,ry*.45,0,0,0,0,...color,k*.8,2,0,0,.10);flush(Q,uQ,W,H);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);},halos,burst,bossBlast,draw,columns,holes,setAir,setSky,lights,clear(){list.length=0;muzzles.length=0;},dispose(){[P,Q,Fp,Rp,Hp].forEach(p=>gl.deleteProgram(p));for(const x of [sheet.air,sheet.ground,fragTex,...hole])if(x.t)gl.deleteTexture(x.t);gl.deleteBuffer(vb);gl.deleteBuffer(ib);gl.deleteVertexArray(vao);}};}
 MG.PangCannonBoom={create};
})(window);
