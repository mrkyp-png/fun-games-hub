/* V2291 C 사용자: 두더지팡 입체감·점토 폭발 — 두더지와 같은 캔버스에 네모 조각만 한 번에 그림(모델 추가 없음).
   뒤(두더지 뒤, 타일 위): 두더지 그림자·뾰족한 폭발·충격 고리 / 앞: 튀는 점토 조각(공처럼 빛 받음). 0.36초 안에 끝남
   V2320 C 사용자: 가시·원이 정면 도형이라 두더지와 자리·각도가 안 맞음 → 원은 구멍과 같은 기울기로 바닥에 누워 퍼지고, 가시는 몸통에서 사방으로 튀어나감(뒤쪽은 두더지 뒤, 앞쪽은 앞). 둘 다 두더지를 따라감 */
(function(root){
 'use strict';const MG=root.MoleGame=root.MoleGame||{};
 const MAX=300,LIFE=.36,TILT=.5/* 구멍 타원의 세로÷가로 = 내려다보는 각도 */,rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
 const CLAY=['#e3b684','#ff9a3c','#ffd23f'].map(rgb),PARTY=['#ffd23f','#ff5d8f','#31d0ff','#7be04a','#ff9a3c'].map(rgb),GOLD=['#ffe27a','#ffc21f','#fff3c4'].map(rgb);
 const VS=`#version 300 es
in vec2 q;in vec4 aBox,aArg,aTint;uniform vec2 uSize;out vec2 p;flat out vec4 arg,tint;
void main(){p=q;arg=aArg;tint=aTint;gl_Position=vec4((aBox.xy+q*aBox.zw)/uSize*2.-1.,0.,1.);}`;
 const FS=`#version 300 es
precision highp float;in vec2 p;flat in vec4 arg,tint;out vec4 o;
void main(){vec3 c=tint.rgb;float a=0.;
 if(arg.x<.5){ /* 그림자: 구멍에서 오른쪽 위로 눕는 몸통 */
  vec2 b=arg.yz;float k=clamp(dot(p,b)/max(dot(b,b),1e-4),0.,1.),d=length(p-b*k)-arg.w*(1.-.18*k),s=mix(.04,.10,k);a=1.-smoothstep(-s,s,d);a*=mix(1.,.8,k);
 }else if(arg.x<1.5){ /* 점토 조각 */
  float an=atan(p.y,p.x)+arg.y,R=.8+.12*sin(an*3.+arg.z)+.07*sin(an*5.-arg.z*2.),l=length(p)/R;if(l>1.)discard;
  vec3 n=normalize(vec3(p/R+.12*vec2(sin(p.y*7.+arg.z),cos(p.x*6.+arg.z)),sqrt(max(1.-l*l,0.))));
  vec3 L=normalize(vec3(-.4,.85,1.));float df=max(dot(n,L),0.),sp=pow(max(dot(n,normalize(L+vec3(0.,0.,1.))),0.),26.);
  c=c*(.42+.72*df)+.35*sp;c=mix(c,c*.16,smoothstep(.80,.93,l));a=1.-smoothstep(.94,1.,l);
 }else if(arg.x<2.5){ /* 충격 고리: z = 1 뒤 반쪽, -1 앞 반쪽 */
  if(p.y*arg.z<0.)discard;float l=length(p),w=arg.y,d=abs(l-(1.-w))/w;a=smoothstep(1.,.35,d);c=mix(c,vec3(1.),smoothstep(.5,0.,d)*.7);
 }else{ /* 가시 하나: y 방향, z 굵기, w 뜨거운 정도. 가운데 능선 양쪽 밝기가 달라 각진 뿔로 보임 */
  float cs=cos(arg.y),sn=sin(arg.y);vec2 r=vec2(p.x*cs+p.y*sn,-p.x*sn+p.y*cs);float u=r.x*.5+.5;if(u<0.||u>1.)discard;
  float hw=arg.z*min(.8+u*2.,(1.-u)/.9),e=abs(r.y)/max(hw,1e-4);if(e>1.)discard;a=1.-smoothstep(.86,1.,e);
  c*=r.y*cs>0.?1.1:.8;c=mix(c,vec3(1.,.97,.8),arg.w*(1.-smoothstep(.0,.5,u)));
 }
 a*=tint.a;o=vec4(c*a,a);}`;
 function create(gl){
  const sh=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw Error('clay fx '+gl.getShaderInfoLog(x));return x;};
  const prog=gl.createProgram();gl.attachShader(prog,sh(gl.VERTEX_SHADER,VS));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error('clay fx link');
  const uSize=gl.getUniformLocation(prog,'uSize'),vao=gl.createVertexArray(),quad=gl.createBuffer(),buf=gl.createBuffer(),data=new Float32Array(MAX*12);let n=0;
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const q=gl.getAttribLocation(prog,'q');gl.enableVertexAttribArray(q);gl.vertexAttribPointer(q,2,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
  ['aBox','aArg','aTint'].forEach((name,i)=>{const l=gl.getAttribLocation(prog,name);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,48,i*16);gl.vertexAttribDivisor(l,1);});
  gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);
  const put=(x,y,rx,ry,k,a,b,c,col,al)=>{if(n<MAX)data.set([x,y,rx,ry,k,a,b,c,col[0],col[1],col[2],al],n++*12);};
  function flush(w,h,behind){
   if(!n)return;gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND);
   if(behind)gl.blendFunc(gl.ONE_MINUS_DST_ALPHA,gl.ONE);else gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
   gl.viewport(0,0,w,h);gl.useProgram(prog);gl.uniform2f(uSize,w,h);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,n*12);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n);
   gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.DEPTH_TEST);n=0;
  }
  const bursts=[];
  function burst(m,now,combo,gold){
   const tier=gold?3:combo>=30?3:combo>=20?2:combo>=10?1:0,pal=gold?GOLD:tier?PARTY:CLAY,count=gold?22:[9,12,15,19][tier],bits=[];
   for(let i=0;i<count;i++){const a=Math.PI*(-.12+1.24*(i+Math.random())/count),v=1.7+Math.random()*1.9+tier*.3;bits.push([Math.cos(a)*v,Math.sin(a)*v+.5,.055+Math.random()*.06,Math.random()*6.28,(Math.random()-.5)*26,Math.random()*9,pal[i%pal.length]]);}
   const rays=[],many=17+tier*2;for(let i=0;i<many;i++){const a=6.283*(i+Math.random()*.25)/many,sy=Math.sin(a),e=sy>0?.62*sy:0; // 앞쪽은 바닥에 눕고, 뒤쪽은 살짝 들려 어깨 너머로 보임
    rays.push([Math.cos(a)*Math.cos(e),sy*Math.cos(e)*TILT+Math.sin(e)*.87,sy<0?1-.75*sy:1-.35*sy,sy<0,(i%2?.72:1.05)+Math.random()*.18]);} // 셋째 = 원근: 앞은 길고 크게, 뒤는 짧고 작게
   bursts.push({m,t:now,tier,bits,rays,ring:gold?GOLD[1]:tier?pal[tier]:CLAY[2],star:gold?GOLD[1]:tier?PARTY[[4,1,2][tier-1]]:CLAY[1]});if(bursts.length>12)bursts.shift();
  }
  /* shadows: [구멍 x, 구멍 y, 올라온 높이 0~1] / b.m._fxAt = 맞은 두더지의 [구멍 x, 구멍 y, 올라온 높이] / W = 칸 너비(픽셀) */
  function draw(w,h,W,now,shadows){
   for(let i=bursts.length;i--;)if(now-bursts[i].t>=LIFE||now<bursts[i].t)bursts.splice(i,1);
   const boom=(b,front)=>{const [x,y,up]=b.m._fxAt,k=(now-b.t)/LIFE,big=1+.12*b.tier,g=1-Math.pow(1-k,3);
    const r=W*big*(.44+.50*g);put(x,y,r,r*TILT,2,.08+.14*(1-k),front?-1:1,0,b.ring,(1-k)*(1-k)*.95);
    // 뿌리는 구멍 테두리(앞)·몸통 뒤(뒤)에 붙은 채(틈 없음, 얼굴 안 가림) 끝만 뻗었다가 가늘어지며 사라짐
    const grow=1-Math.pow(1-Math.min(1,k/.38),3),thin=1-.55*Math.max(0,(k-.45)/.55);
    for(const [dx,dy,far,near,len] of b.rays){if(near!==front)continue;const d=Math.hypot(dx,dy),L=W*.46*big*len*far*(.25+.75*grow),mid=W*(near?.325:.24)+L/2,h=Math.max(1,L*d/2);
     put(x+dx*mid,y+dy*mid,h,h,3,Math.atan2(dy,dx),W*.092*big*Math.sqrt(far)*thin/h,1-k,b.star,1-Math.pow(k,3));}};
   for(const b of bursts)boom(b,false);
   for(const [x,y,up] of shadows)if(up>.04)put(x+.07*W,y+.02*W,W*.95,W*.95,0,.56*up,.32*up,.33,[.01,.01,.07],.34*Math.min(1,up*2.5));
   flush(w,h,true);
   for(const b of bursts){boom(b,true);const t=now-b.t,k=t/LIFE,[x,y0]=b.m._fxAt,fade=Math.min(1,(1-k)/.3);for(const [vx,vy,r,a,spin,seed,col] of b.bits){const q=r*W*fade;put(x+vx*t*W,y0+.3*W+(vy*t-5.5*t*t)*W,q,q,1,a+spin*t,seed,0,col,1);}}
   flush(w,h,false);
  }
  return {burst,draw};
 }
 MG.ClayFx={create};
})(window);
