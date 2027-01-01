/* 리듬팡 비치 바다: 팡팡캐논과 같은 바다 식, 노래 시계로 움직임 */
(function(root){
 'use strict';
 const VS=`#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;
 const FS=`#version 300 es
precision highp float;
uniform vec2 uSize;uniform float uTime;out vec4 frag;
uniform float uSunset,uNight;
// V2299 C 사용자: 팡팡캐논 바다(pang-cannon-beach.js swell·deepSea) 그대로 — 큰 너울·물마루 빛·가는 잔물결·물가 거품. 포탄 불빛 비침만 뺌
float seaHash(vec2 i){i=mod(i,256.);vec3 q=fract(vec3(i.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float seaNoise(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(seaHash(i),seaHash(i+vec2(1,0)),f.x),mix(seaHash(i+vec2(0,1)),seaHash(i+vec2(1,1)),f.x),f.y);}
vec3 seaNoiseD(vec2 q){vec2 i=floor(q),f=fract(q),u=f*f*(3.-2.*f),du=6.*f*(1.-f);float a=seaHash(i),b=seaHash(i+vec2(1,0)),c=seaHash(i+vec2(0,1)),d=seaHash(i+vec2(1,1)),k=a-b-c+d;return vec3(a+(b-a)*u.x+(c-a)*u.y+k*u.x*u.y,du*(vec2(b-a,c-a)+k*u.yx));}
vec3 swell(vec2 p,float t,float fine){float h=0.,a=1.,s=0.;vec2 g=vec2(0.);mat2 m=mat2(.80,.60,-.60,.80),J=mat2(.62,0.,0.,1.);vec2 q=J*p;
 for(int i=0;i<5;i++){float w=.10+min(.9,fwidth(q.y)*1.6+fwidth(q.x)*.8);/* 물마루가 계단처럼 깨지지 않게 화면 한 점 너비만큼 부드럽게 */float k=i<2?1.:smoothstep(float(i-2)*.30,float(i-2)*.30+.34,fine);if(k>0.){vec3 n=seaNoiseD(q+vec2(t*(.34+.10*float(i)),t*(.52-.06*float(i)))+float(i)*17.3);float v=2.*n.x-1.,r=1.-abs(v);g+=a*k*(3.2*r-1.8*r*r)*-clamp(v/w,-1.,1.)*2.*(n.yz*J);h+=a*r*r*(1.6-.6*r)*k;}h+=a*.36*(1.-k);s+=a;a*=.42;q=m*q*1.86;J=m*J*1.86;}return vec3(h,g)/s;}
// V2328 C 사용자 "바다색깔 조금 밝게, 전체적으로 화면이 어두워서": 물결 식은 그대로, 깊은 곳·중간·물마루 색만 맑은 열대 바다로
vec3 deepSea(vec2 p,vec2 size,float horizon,float shore){
 float y=clamp((p.y-horizon)/(shore-horizon),0.,1.),Z=1./(y+.050),t=uTime*.85,ax=p.x/size.x-.5;vec2 w=vec2(ax*Z*3.5,Z*5.4);float fine=smoothstep(.03,.62,y);
 vec3 sw=swell(w,t,fine);float h=sw.x;vec2 g=sw.yz*mix(.34,1.05,fine);
 vec3 n=normalize(vec3(-g.x,1.25,-g.y));float face=clamp(g.y*.62+.5,0.,1.),crest=smoothstep(.50,.86,h);
 vec3 deep=mix(vec3(.045,.270,.540),vec3(.025,.380,.540),smoothstep(.45,1.,y)),mid=mix(vec3(.130,.480,.790),vec3(.090,.650,.770),smoothstep(.40,.95,y)),top=mix(vec3(.480,.780,.960),vec3(.500,.940,.930),smoothstep(.45,1.,y));
 vec3 c=mix(deep,mid,smoothstep(.16,.62,h*.62+face*.42));c=mix(c,top,crest*smoothstep(.42,.80,face)*.72);
 float fr=pow(1.-clamp(n.y,0.,1.),1.6);c+=vec3(.32,.50,.66)*fr*.30;
 float spec=pow(clamp(dot(n,normalize(vec3(.30,.80,.42))),0.,1.),60.);c+=vec3(1.,.97,.88)*spec*.16*fine;
 c+=vec3(.80,.93,1.)*smoothstep(.80,.93,h)*smoothstep(.55,.85,face)*.24*fine;
 c=mix(mix(vec3(.600,.810,.950),c,.35),c,smoothstep(0.,.13,y));
 float x=p.x/size.x,d=(shore-p.y)/size.y,v=.016+.005*sin(x*21.+uTime*1.1)+.004*sin(x*47.-uTime*1.7),lace=seaNoise(vec2(x*46.,d*260.-uTime*.8));
 float foam=smoothstep(v,v-.006,d)*(.62+.38*lace)+smoothstep(.0035,.0,abs(d-v-.010-.003*sin(x*33.-uTime)))*smoothstep(.35,.6,lace)*.8;return mix(c,vec3(.95,.985,1.),clamp(foam,0.,1.)*.88);}
void main(){
 vec2 p=vec2(gl_FragCoord.x,uSize.y-gl_FragCoord.y),size=vec2(uSize.x,uSize.x*2.16); // size = 화면 전체로 본 크기(물가 거품 굵기 기준)
 float shore=uSize.y*.955+size.y*(.0035*sin(p.x/size.x*13.+uTime*.7)+.002*sin(p.x/size.x*31.-uTime*1.1)); // 모래에 닿는 물가가 물결처럼 드나듦
 vec3 c=deepSea(p,size,0.,shore);
 c=mix(c,c*vec3(1.18,.82,.72)+vec3(.10,.03,0.),uSunset*.75);/* V1857 C 사용자: 콤보 높을수록 노을빛 바다 */
 if(uNight>.5){/* V2338 C 사용자: 노멀 = 밤바다 — 초승달 달빛 길(희미하게, 사용자 "바다에 비치는 모습이 좋더라")·별빛·물가 야광 */float y=clamp(p.y/shore,0.,1.),x=p.x/size.x,l=dot(c,vec3(.3,.5,.2));c=c*vec3(.16,.24,.44)+vec3(.006,.014,.045);c+=vec3(.42,.56,.92)*smoothstep(.40,.80,l)*(.20+.10*sin(x*23.+uTime*.9)*sin(y*17.-uTime*.6));float path=exp(-pow((x-.81+.05*sin(y*9.+uTime*.7))/mix(.045,.17,y),2.));c+=vec3(.74,.83,1.)*path*smoothstep(.34,.74,l)*mix(.62,.30,y)+vec3(.09,.18,.34)*path*.18;float glow=smoothstep(.72,1.,y)*smoothstep(.42,.85,l);c+=vec3(.02,.62,.78)*glow*(.55+.25*sin(uTime*1.3+x*9.));}
 frag=vec4(c,1.-smoothstep(shore-size.y*.002,shore+size.y*.0015,p.y));
}`;
 function create(holder){
  let sunset=0,night=0,canvas=null,gl=null,program=null,vao=null,U=null,ready=false,lost=false,failed=false,lastTime=0,lastDraw=-Infinity,width=1,height=1;
  function init(){
   try{
    if(!canvas){canvas=root.document.createElement('canvas');canvas.className='rp-beach-ocean';canvas.setAttribute('aria-hidden','true');holder.appendChild(canvas);
     canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;ready=false;});
     canvas.addEventListener('webglcontextrestored',()=>{lost=false;failed=false;init();resize(width,height);render(lastTime,true);});}
    gl=canvas.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:false,depth:false,stencil:false});if(!gl)throw Error('Beach ocean WebGL2 unavailable');
    const shaders=[];
    try{for(const [type,source] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]]){const s=gl.createShader(type);shaders.push(s);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));}
     program=gl.createProgram();for(const s of shaders)gl.attachShader(program,s);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    }finally{for(const s of shaders)gl.deleteShader(s);}
    vao=gl.createVertexArray();U=Object.fromEntries(['Size','Time','Sunset','Night'].map(n=>[n,gl.getUniformLocation(program,'u'+n)]));ready=true;failed=false;canvas.hidden=false;
   }catch(e){failed=true;ready=false;if(canvas)canvas.hidden=true;console.warn('Beach ocean: static water fallback',e);}
  }
  function resize(w,h){width=Math.max(1,w);height=Math.max(1,h);if(!ready)return;
   const ratio=Math.min(root.devicePixelRatio||1,2,1200/width)/* V2339 C 사용자 "선명해 보이지 않는다": 1.5배 → 2배(번갈아 재니 속도 차이 없음) */,pw=Math.max(1,Math.round(width*ratio)),ph=Math.max(1,Math.round(height*ratio));
   if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;lastDraw=-Infinity;}
  }
  function render(time,force=false){
   lastTime=Math.max(0,time);if(!ready&&!failed&&!lost){init();resize(width,height);}if(!ready||lost||root.document.hidden)return;
   if(!force&&lastTime>=lastDraw&&lastTime-lastDraw<1/30)return;lastDraw=lastTime;
   gl.viewport(0,0,canvas.width,canvas.height);gl.disable(gl.BLEND);gl.useProgram(program);gl.bindVertexArray(vao);
   gl.uniform2f(U.Size,canvas.width,canvas.height);gl.uniform1f(U.Time,lastTime);gl.uniform1f(U.Sunset,sunset);gl.uniform1f(U.Night,night);
   gl.drawArrays(gl.TRIANGLES,0,3);
  }
  function stop(){lastDraw=-Infinity;}
  return {resize,render,stop,setSunset(s){sunset=s;},setNight(on){night=on?1:0;lastDraw=-Infinity;},dbg:()=>({ready,lost,failed,time:lastTime,width,height})};
 }
 root.MoleGame=root.MoleGame||{};root.MoleGame.RhythmBeachOcean={create,fragment:FS};
 if(typeof module!=='undefined'&&module.exports)module.exports=root.MoleGame.RhythmBeachOcean;
})(typeof window!=='undefined'?window:globalThis);
