(function(root){
 'use strict';const MG=root.MoleGame;
 // V2284 C 사용자: 캐논 실드 = 원형이 아니라 대포 모양을 따라 둘러싸는 막. 대포 그림자꼴을 작은 그림(192)에 뜨고 두 번 번지게 해, 번진 정도가 같은 선을 막의 테두리로 씀
 const N=192,LIFE={in:.4,hit:.55,out:.4};
 const QUAD='#version 300 es\nprecision highp float;layout(location=0)in vec2 a;uniform vec4 box;out vec2 uv;void main(){uv=a;gl_Position=vec4(mix(box.xy,box.zw,a),0.,1.);}';
 const BLUR='#version 300 es\nprecision mediump float;in vec2 uv;uniform sampler2D image;uniform vec2 step1;uniform vec4 keep;out vec4 frag;/* keep = 화면에서 뜬 그림일 때 투명도를 읽고 이 네모 안(그 두더지 칸)만 씀 */void main(){float s=0.,k=0.;for(int i=-12;i<=12;i++){float x=float(i)/12.,w=exp(-x*x*2.6);vec2 p=uv+step1*float(i);vec4 c=texture(image,p);s+=(keep.z>0.?c.a*step(keep.x,p.x)*step(p.x,keep.z)*step(p.y,keep.w):c.r)*w;k+=w;}frag=vec4(s/k);}';
 const SHELL=`#version 300 es
precision highp float;in vec2 uv;uniform sampler2D image;uniform float t,show,hit,gone,px;/* px = 화질 배율에 맞춘 테두리 굵기 */uniform vec4 hole;/* 구멍 가운데와 안쪽 반지름 — 앞쪽 테두리와 안 겹치게 */layout(location=0)out vec4 frag;layout(location=1)out vec4 inkMask;
vec4 o=vec4(0.);void over(vec3 c,float a){a=clamp(a,0.,1.);o=vec4(c*a+o.rgb*(1.-a),a+o.a*(1.-a));}
float hexa(vec2 p){vec2 r=vec2(1.,1.732),h=r*.5,a=mod(p,r)-h,b=mod(p-h,r)-h;vec2 g=dot(a,a)<dot(b,b)?a:b;g=abs(g);return .5-max(g.x,dot(g,vec2(.5,.866)));}
void main(){float b=texture(image,uv).r;vec2 p=uv-.5;float an=atan(p.y,p.x);
 float level=mix(.62,.13,show)*(1.-.8*gone)+.012*sin(t*3.4),w=max(fwidth(b),.0012)*px;
 float d=(b-level)/w;/* 막 테두리까지의 픽셀 거리(안쪽 +) */
 float in0=smoothstep(-1.,1.,d),edge=exp(-max(d,0.)*.085),pulse=.82+.18*sin(t*3.7),k=show*(1.-gone);
 float cell=smoothstep(.075,.02,hexa(uv*13.+vec2(0.,t*.35)));
 float run0=smoothstep(.72,1.,fract(an/6.2832-t*.42))+smoothstep(.72,1.,fract(an/6.2832+.5-t*.42)),scan=smoothstep(.10,0.,abs(fract(uv.y*.9+t*.45)-.5));
 over(vec3(.10,.50,1.),exp(min(d,0.)*.16)*(1.-in0)*.55*pulse*k);/* 바깥 번짐 */
 over(vec3(.16,.62,1.),in0*(.10+.42*edge+.10*scan)*pulse*k);
 over(vec3(.62,.93,1.),in0*cell*(.10+.40*edge+.35*scan)*k);
 over(vec3(.08,.45,1.),smoothstep(5.2,3.4,abs(d))*.95*k);
 over(vec3(.80,.98,1.),smoothstep(2.6,1.,abs(d))*(.75+.25*pulse)*k);
 over(vec3(1.),smoothstep(4.5,1.5,abs(d))*run0*k);
 if(hit<1.){float o1=1.-hit;over(vec3(.86,.98,1.),in0*.42*o1*o1);float wave=(b-mix(.13,.004,hit))/w;over(vec3(.72,.95,1.),smoothstep(7.*o1+1.,0.,abs(wave))*o1*.95);}
 float rim=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));o*=smoothstep(0.,.03,rim);if(hole.z>0.&&uv.y<hole.y)o*=smoothstep(1.03,.97,length((uv-hole.xy)/hole.zw));frag=o;inkMask=vec4(0.);}`;
 // 마법진 밑 어두운 바닥: 네온 스네이크 바닥은 어둡지만 여기는 흰 눈밭이라 빛이 안 보여 깔아 줌
 const FLOOR='#version 300 es\nprecision mediump float;in vec2 uv;uniform float show;layout(location=0)out vec4 frag;layout(location=1)out vec4 inkMask;void main(){float r=length(uv*2.-1.),a=smoothstep(1.,.86,r)*.8*show;frag=vec4(vec3(.01,.09,.17)*a,a);inkMask=vec4(0.);}';
 function create(gl){
  const make=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);return s;},link=fs=>{const p=gl.createProgram(),v=make(gl.VERTEX_SHADER,QUAD),f=make(gl.FRAGMENT_SHADER,fs);gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('Cannon shield '+gl.getProgramInfoLog(p)+gl.getShaderInfoLog(f));gl.deleteShader(v);gl.deleteShader(f);return p;};
  const blur=link(BLUR),shell=link(SHELL),ground=link(FLOOR),G={box:gl.getUniformLocation(ground,'box'),show:gl.getUniformLocation(ground,'show')},B={box:gl.getUniformLocation(blur,'box'),step1:gl.getUniformLocation(blur,'step1'),keep:gl.getUniformLocation(blur,'keep')},S=Object.fromEntries(['box','t','show','hit','gone','hole','px'].map(n=>[n,gl.getUniformLocation(shell,n)]));
  const target=()=>{const tex=gl.createTexture(),fb=gl.createFramebuffer();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,N,N,0,gl.RGBA,gl.UNSIGNED_BYTE,null);for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);return{tex,fb};};
  const one=target(),two=target(),vao=gl.createVertexArray(),vbo=gl.createBuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,1,1,0,0,1,1,0,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindVertexArray(null);
  let ready=false,run=null,onAt=-9,offAt=null,hitAt=-9,until=0;
  // 상태가 바뀐 때를 기억: 켜짐 → 부풀어 오름, 막음 → 번쩍 + 퍼지는 테두리, 끝남 → 커지며 사라짐
  function track(state,time){if(run!==state){run=state;ready=false;onAt=-9;offAt=-9;hitAt=-9;until=state?.shieldUntil||0;}const on=!!state&&!state.victoryCinematic&&(state.shieldArmed||state.shieldUntil>state.combatSeconds);if(on&&offAt!=null){onAt=time;offAt=null;}else if(!on&&offAt==null)offAt=time;if(state&&state.shieldUntil>until){until=state.shieldUntil;hitAt=time;}return on||(offAt!=null&&time-offAt<LIFE.out);}
  // silhouette() 가 대포를 흰색 한 색으로 그림 → 가로·세로로 번짐
  function capture(silhouette){
   gl.bindFramebuffer(gl.FRAMEBUFFER,one.fb);gl.viewport(0,0,N,N);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null);/* V2287 C: 방금 막을 그릴 때 쓴 one 그림을 떼어 둠 — 붙은 채로 one 에 그리면 그래픽 장치가 거부해 2.5배 이상에서 실드가 사라졌음 */silhouette();spread(one,null);
  }
  function spread(first,keep){
   gl.useProgram(blur);gl.viewport(0,0,N,N);gl.uniform4fv(B.keep,keep||[0,0,0,0]);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.uniform4f(B.box,-1,-1,1,1);
   for(const [from,to,x,y] of [[first,two,1/N,0],[two,one,0,1/N]]){if(from===two)gl.uniform4f(B.keep,0,0,0,0);gl.bindFramebuffer(gl.FRAMEBUFFER,to.fb);gl.bindTexture(gl.TEXTURE_2D,from.tex);gl.uniform2f(B.step1,x,y);gl.drawArrays(gl.TRIANGLES,0,6);}
   gl.bindVertexArray(null);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);ready=true;
  }
  // 이미 그려진 화면의 네모 칸에서 투명도로 윤곽을 뜸(두더지팡)
  let copy=null;
  function captureScreen(x,y,side,keep){copy??={tex:gl.createTexture()};gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,copy.tex);gl.copyTexImage2D(gl.TEXTURE_2D,0,gl.RGBA,Math.round(x),Math.round(y),Math.round(side),Math.round(side),0);for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);spread(copy,keep);}
  function draw(box,time,px=1){if(ready)paint(box,time,(time-onAt)/LIFE.in,(time-hitAt)/LIFE.hit,offAt==null?0:(time-offAt)/LIFE.out,null,px);}
  function paint(box,time,show,hit,gone,hole,px=1){
   const ease=x=>{x=Math.max(0,Math.min(1,x))-1;return 1+x*x*(2.7*x+1.7);};
   gl.useProgram(shell);gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,one.tex);gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
   gl.uniform4fv(S.box,box);gl.uniform1f(S.t,time%600);gl.uniform1f(S.show,ease(show));gl.uniform1f(S.hit,Math.min(1,hit));gl.uniform1f(S.gone,Math.min(1,gone));gl.uniform4fv(S.hole,hole||[0,0,0,0]);gl.uniform1f(S.px,px);
   gl.drawArrays(gl.TRIANGLES,0,6);gl.bindVertexArray(null);gl.enable(gl.DEPTH_TEST);
  }
  function floor(box,show){gl.useProgram(ground);gl.bindVertexArray(vao);gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.uniform4fv(G.box,box);gl.uniform1f(G.show,show);gl.drawArrays(gl.TRIANGLES,0,6);gl.bindVertexArray(null);gl.enable(gl.DEPTH_TEST);}
  return{track,capture,captureScreen,draw,paint,floor,dispose(){if(copy)gl.deleteTexture(copy.tex);for(const x of [one,two]){gl.deleteTexture(x.tex);gl.deleteFramebuffer(x.fb);}gl.deleteProgram(blur);gl.deleteProgram(ground);gl.deleteProgram(shell);gl.deleteVertexArray(vao);gl.deleteBuffer(vbo);}};
 }
 MG.PangCannonShield={create};
})(window);
