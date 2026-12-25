/* Existing beach framing/ocean with a clay ice foreground and defense stripe. */
(function(root){'use strict';const node=typeof module!=='undefined'&&module.exports,Config=node?require('./pang-cannon-config'):root.MoleGame.PangCannonConfig;
 function frame(width,height,stageHeight){const scale=Math.max(width/1024,height/1536),offset=(height-1536*scale)/2,shore=offset+942*scale,horizon=Math.max(0,Math.min(shore-1,stageHeight*.37));return{width,height,horizon,shore};}
 function layout(aspect){const width=390,height=width/aspect,buttonWidth=(width-6-9)/4,buttons=buttonWidth*205/222+6,status=buttonWidth/1.55+5,dock=31+buttons+status+10,stageHeight=Math.max(height*.4,height-dock-56);return frame(width,height,stageHeight);}
 const slamHoleSlots=2,holeSlots=Config.rules.holeMax+slamHoleSlots;
 function visibleHoles(state){
  return [...(state?.holes||[]).slice(-Config.rules.holeMax),...(state?.slamHoles||[]).slice(-slamHoleSlots)];
 }
 const fragment=`
uniform vec4 beachFrame;uniform vec3 sunDirection;uniform float nightGlow;uniform vec3 nightEye;
uniform vec3 roarView;uniform vec4 roarTiming;
// V1773 C: night battle — soft warm rim glow on boats, weapons and the cannon (cheap: one dot product per pixel).
vec3 nightRim(vec3 n){if(nightGlow<=0.)return vec3(0.);return vec3(1.,.8,.5)*pow(1.-clamp(abs(dot(n,nightEye)),0.,1.),2.4)*nightGlow;}
// V1777 C: night darkness (same as the old CSS overlay) applied per pixel, then stars added only on the sky background,
// so boats, smoke and flags drawn later cover the stars. nightA = (on, lit, cx, cy) with cx/cy as screen fractions.
uniform vec4 nightA;
float nHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec4 nightLayer(vec2 p,vec2 size,float hz){float ty=p.y/size.y,th=hz/size.y;vec4 a=vec4(3.,8.,32.,224.)/255.,b=vec4(5.,16.,58.,102.)/255.,c=vec4(12.,28.,80.,112.)/255.;vec4 lin=ty<th?mix(a,b,ty/max(th,.001)):mix(b,c,(ty-th)/max(1.-th,.001));
 vec2 cc=nightA.zw*size;float R=length(max(cc,size-cc)),d=length(p-cc)/R;vec4 r0=vec4(10.,19.,56.,0.)/255.,r1=vec4(10.,19.,56.,128.)/255.,r2=vec4(6.,12.,42.,168.)/255.;vec4 rad=d<.09?r0:d<.26?mix(r0,r1,(d-.09)/.17):d<.6?mix(r1,r2,(d-.26)/.34):r2;
 float A=rad.a+lin.a*(1.-rad.a);vec3 col=(rad.rgb*rad.a+lin.rgb*lin.a*(1.-rad.a))/max(A,.001);return vec4(col,A*(1.-nightA.y*.85));}
vec3 nightStars(vec2 p,vec2 size,float hz){float cs=size.x/14.,dpr=size.x/390.;vec3 acc=vec3(0.);vec2 g=floor(p/cs);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec2 cell=g+vec2(i,j);float h=nHash(cell);if(h>.62)continue;vec2 sp=(cell+vec2(nHash(cell+3.1),nHash(cell+7.7)))*cs;if(sp.y>hz*.96)continue;float s=mix(.5,1.4,nHash(cell+1.3))*dpr,tw=.3+.7*(.5+.5*sin(sceneTime*(2.4+nHash(cell+9.)*1.6)+h*40.)),r=length(p-sp);
  float core=smoothstep(1.6*s,.4*s,r),glow=exp(-r/(4.5*s))*.55;vec3 c=core*vec3(1.,.98,.9)+glow*vec3(1.,.95,.8);if(nHash(cell+5.5)<.2){vec2 q=abs(p-sp);float k=.5+.5*sin(sceneTime*2.9+h*30.);c+=vec3(1.,.97,.88)*k*(exp(-q.y/(.7*dpr))*smoothstep(9.*s,0.,q.x)+exp(-q.x/(.7*dpr))*smoothstep(9.*s,0.,q.y))*.9;}acc+=c*tw;}return acc;}
// V2289 C 사용자: 탐조등은 배에 막힘 — 배 뒤로는 빛줄기가 끊겨 그림자가 짐. beamBlock = (가운데 x, y, 반폭, 반높이), 화면 비율
uniform vec4 beamBlock[6];uniform int beamBlocks;
float beamShade(vec2 pixel,vec2 origin,vec2 size){
 float open=1.;
 for(int i=0;i<beamBlocks;i++){
  vec4 b=beamBlock[i];vec2 r=b.zw*size,to=(pixel-origin)/r,c=(b.xy*size-origin)/r;
  float far=length(to);vec2 d=to/max(far,.001);
  float along=dot(c,d),aside=abs(c.x*d.y-c.y*d.x);
  open*=1.-.9*(1.-smoothstep(.72,1.08,aside))*smoothstep(along-.35,along+.35,far)*step(0.,along);
 }
 return open;
}
float searchlight(vec2 pixel,vec2 origin,vec2 size,float angle,bool blocked){
 vec2 direction=vec2(sin(angle),-cos(angle));
 vec2 offset=pixel-origin;
 float along=dot(offset,direction);
 float lengthPx=.56*size.y;
 float width=mix(.009*size.x,.26*size.x,clamp(along/lengthPx,0.,1.));
 float across=abs(dot(offset,vec2(direction.y,-direction.x)));
 float sides=1.-smoothstep(width*.94,width,across);
 float t=clamp(along/lengthPx,0.,1.);
 float alpha=t<.18?mix(225.,145.,t/.18):t<.6
  ?mix(145.,62.,(t-.18)/.42):mix(62.,0.,(t-.6)/.4);
 float light=sides*(alpha/255.)*smoothstep(-.006*size.y,.012*size.y,along);
 return blocked&&light>.002?light*beamShade(pixel,origin,size):light;
}
vec3 plazaSearchlights(vec2 pixel,vec2 size){
 float wallHeight=size.x*1.02*(279./1170.);
 float towerY=beachFrame.w+.045*size.y-.22*wallHeight;
 if(pixel.y>towerY+.006*size.y)return vec3(0.);
 float angle=radians(18.+sin(sceneTime*.5)*22.);
 float left=searchlight(pixel,vec2(.07*size.x,towerY),size,angle,true);
 float right=searchlight(pixel,vec2(.93*size.x,towerY),size,-angle,true);
 float opacity=.92-clamp(nightA.y,0.,1.)*.35;
 return vec3(1.,247./255.,208./255.)*(1.-(1.-left*opacity)*(1.-right*opacity));
}
// 빛줄기에 든 물체: 탐조등을 향한 면만 환해짐. n = 물체 면 방향, plain = 어둡게 하기 전 색
vec3 beamOnObject(vec3 night,vec3 plain,vec3 n){
 vec2 size=beachFrame.xy,p=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y);
 float towerY=beachFrame.w+.045*size.y-.22*size.x*1.02*(279./1170.);
 if(p.y>towerY||beamBlocks<0)return night;
 float angle=radians(18.+sin(sceneTime*.5)*22.),lit=0.;
 for(int i=0;i<2;i++){
  float s=i==0?1.:-1.;vec2 o=vec2((.5-.43*s)*size.x,towerY),to=(o-p)/size.y;
  float beam=searchlight(p,o,size,angle*s,false);
  if(beam>.004)lit+=smoothstep(0.,.17,beam)*(.12+.88*smoothstep(-.05,.75,dot(n,normalize(vec3(-to.x*1.6,-to.y,-.30)))));
 }
 return mix(night,min(plain*vec3(1.50,1.40,1.15)+vec3(.13,.11,.05),1.),min(lit,1.)*.95);
}
vec4 nightPost(vec4 frag,bool sky){
 if(nightA.x<.5)return frag;
 vec2 size=beachFrame.xy,p=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y);
 vec4 L=nightLayer(p,size,beachFrame.z);
 frag.rgb=mix(frag.rgb,L.rgb,L.a);
 if(!sky)return frag;
 if(p.y<beachFrame.z&&nightA.x<1.5){
  frag.rgb+=nightStars(p,size,beachFrame.z)*(1.-nightA.y*.6);
 }
 if(nightA.x>1.5)frag.rgb=mix(frag.rgb,vec3(1.),plazaSearchlights(p,size));
 return frag;
}
uniform sampler2D trackMap;
// V2208 C 사용자: 바퀴 자국 = 지나간 자리에 남는 흰 눌림(따라다니는 줄 금지) — 렌더러가 자국 그림에 찍어 둔 것을 읽음
float trackAt(vec2 p,vec2 size){return texture(trackMap,p/size).r;}
vec3 pressedTracks(vec3 c,vec2 p,vec2 size){float t=trackAt(p,size);if(t<.004)return c;float o=max(2.,size.x*.004);vec2 g=vec2(trackAt(p+vec2(o,0.),size)-trackAt(p-vec2(o,0.),size),trackAt(p+vec2(0.,o),size)-trackAt(p-vec2(0.,o),size));float wall=dot(g,normalize(vec2(-sunDirection.x,-.8)));c=mix(c,min(c*1.015+.004,vec3(1.)),t*.7);c*=1.-clamp(wall,0.,1.)*.04;return c;}/* V2212 C 사용자: 자국이 회색 테두리 흰 줄로 튐 → 양옆 회색 선 삭제, 가운데는 주변 눈과 거의 같은 밝기(살짝 매끈), 벽 그늘은 아주 옅게 *//* 안쪽 = 매끈한 흰 눈, 벽 한쪽만 옅은 그늘 */
// V2285 C 사용자: 바닥 = 미리 그린 돌바닥 그림(눈은 틈새에만)
vec4 cannonIce(vec2 p,vec2 size,float shore){float t=(p.y-shore)/(size.y-shore),v=${Config.scene.iceEdgeV.toFixed(6)}+(1.-${Config.scene.iceEdgeV.toFixed(6)})*t;vec4 ice=vec4(texture(image,vec2(p.x/size.x,clamp(t,0.,1.))).rgb,smoothstep(.015,.03,t));ice.rgb=pressedTracks(ice.rgb,p,size);return ice;}/* 구멍은 pang-cannon-boom.js 가 그림 */
// Color the full sky in one pass. A continuous cloud field has no tile or layer edges.
vec3 stormSky(vec3 sky,vec2 pixel,vec2 size,float horizon){
 bool rainy=nightA.x<2.5;
 vec2 uv=vec2(pixel.x/size.x,pixel.y/max(1.,horizon));
 float wind=sceneTime*(rainy?.8:.42);
 vec2 broad=uv*vec2(10.4,5.7)+vec2(wind,-wind*.11);
 float warp=sin(broad.x*.56+broad.y*.82+wind*.17);
 float billows=.5+.18*sin(broad.x+broad.y*.92+.85*warp)
  +.15*sin(broad.x*.69-broad.y*1.43-wind*.31)
  +.105*sin(broad.x*1.73+broad.y*.48+wind*.68)
  +.065*cos(broad.x*2.47-broad.y*2.17+wind*1.26);
 float cover=smoothstep(.25,.76,billows);
 vec3 dark=rainy?vec3(.20,.245,.33):vec3(.30,.37,.49);
 vec3 bright=rainy?vec3(.38,.42,.51):vec3(.49,.57,.68);
 float dissolve=1.-smoothstep(.60,1.,uv.y);
 return mix(sky,mix(dark,bright,cover),dissolve*(rainy?.91:.73));
}
vec3 seaPressure(vec2 pixel,vec2 size){
 if(roarTiming.y<=0.)return vec3(0.);
 vec2 mouth=roarView.xy*size;
 float wall=roarView.z*size.y;
 float dpr=size.x/390.;
 float clearMouth=roarTiming.w*size.y+2.*dpr;
 float mask=smoothstep(0.,5.*dpr,pixel.y-clearMouth)*smoothstep(0.,4.*dpr,wall-pixel.y);
 if(mask<=0.)return vec3(0.);
 vec2 bend=vec2(0.);
 float curvature=0.;
 for(int i=0;i<3;i++){
  float age=roarTiming.x-float(i)*.11;
  if(age<=0.||age>=roarTiming.y+roarTiming.z)continue;
  float travel=clamp(age/roarTiming.y,0.,1.);
  vec2 radii=mix(vec2(5.,4.)*dpr,vec2(size.x*.72,size.y*.127),pow(travel,1.15));
  float crest=mix(mouth.y,wall,travel);
  vec2 center=vec2(mouth.x,crest-radii.y);
  vec2 q=(pixel-center)/radii;
  float distance=(length(q)-1.)*radii.y;
  float width=mix(2.3,7.,travel)*dpr;
  if(abs(distance)>4.*width)continue;
  float band=distance/width;
  float core=exp(-band*band);
  float tail=(band-.92)/1.55;
  float amplitude=smoothstep(0.,.065,age)*(1.-smoothstep(roarTiming.y,roarTiming.y+roarTiming.z,age));
  amplitude*=1.-float(i)*.27;
  vec2 direction=q/radii;
  direction/=max(length(direction),.0001);
  bend+=direction*(core-.52*exp(-tail*tail))*amplitude*mix(19.,50.,travel)*dpr;
  curvature+=-1.34*band*core*amplitude;
 }
 return vec3(bend,clamp(curvature,-.55,.55))*mask;
}
// V2285 C 사용자: 바다 선명하게 — 원근에 맞춘 가는 물결 빛줄기, 햇빛 반짝임, 성벽 앞 흰 물거품
float seaHash(vec2 i){i=mod(i,256.);vec3 q=fract(vec3(i.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float seaNoise(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(seaHash(i),seaHash(i+vec2(1,0)),f.x),mix(seaHash(i+vec2(0,1)),seaHash(i+vec2(1,1)),f.x),f.y);}
// 큰 너울이 있는 짙은 바다 + 불빛 비침(seaLight = 화면x, 세기, 폭, 물가까지 거리)
uniform vec4 seaLight[6];uniform vec3 seaLightColor[6];
// 높이와 기울기(yz)를 한 번에 — 예전엔 기울기를 재려고 물결을 세 번 계산
vec3 seaNoiseD(vec2 q){vec2 i=floor(q),f=fract(q),u=f*f*(3.-2.*f),du=6.*f*(1.-f);float a=seaHash(i),b=seaHash(i+vec2(1,0)),c=seaHash(i+vec2(0,1)),d=seaHash(i+vec2(1,1)),k=a-b-c+d;return vec3(a+(b-a)*u.x+(c-a)*u.y+k*u.x*u.y,du*(vec2(b-a,c-a)+k*u.yx));}
vec3 swell(vec2 p,float t,float fine){float h=0.,a=1.,s=0.;vec2 g=vec2(0.);mat2 m=mat2(.80,.60,-.60,.80),J=mat2(.62,0.,0.,1.);vec2 q=J*p;
 for(int i=0;i<5;i++){float k=i<2?1.:smoothstep(float(i-2)*.30,float(i-2)*.30+.34,fine);if(k>0.){vec3 n=seaNoiseD(q+vec2(t*(.34+.10*float(i)),t*(.52-.06*float(i)))+float(i)*17.3);float v=2.*n.x-1.,r=1.-abs(v);g+=a*k*(3.2*r-1.8*r*r)*-sign(v)*2.*(n.yz*J);h+=a*r*r*(1.6-.6*r)*k;}h+=a*.36*(1.-k);s+=a;a*=.42;q=m*q*1.86;J=m*J*1.86;}return vec3(h,g)/s;}
vec3 deepSea(vec2 p,vec2 size,float horizon,float shore){
 float y=clamp((p.y-horizon)/(shore-horizon),0.,1.),Z=1./(y+.050),t=sceneTime*.85,ax=p.x/size.x-.5;vec2 w=vec2(ax*Z*3.5,Z*5.4);float fine=smoothstep(.03,.62,y);
 vec3 sw=swell(w,t,fine);float h=sw.x;vec2 g=sw.yz*mix(.34,1.05,fine);
 vec3 n=normalize(vec3(-g.x,1.25,-g.y));float face=clamp(g.y*.62+.5,0.,1.),crest=smoothstep(.50,.86,h);
 vec3 deep=mix(vec3(.020,.105,.285),vec3(.010,.185,.330),smoothstep(.45,1.,y)),mid=mix(vec3(.075,.300,.590),vec3(.055,.470,.610),smoothstep(.40,.95,y)),top=mix(vec3(.330,.610,.850),vec3(.340,.840,.860),smoothstep(.45,1.,y));
 vec3 c=mix(deep,mid,smoothstep(.16,.62,h*.62+face*.42));c=mix(c,top,crest*smoothstep(.42,.80,face)*.72);
 float fr=pow(1.-clamp(n.y,0.,1.),1.6);c+=vec3(.32,.50,.66)*fr*.30;
 float spec=pow(clamp(dot(n,normalize(vec3(.30,.80,.42))),0.,1.),60.);c+=vec3(1.,.97,.88)*spec*.16*fine;
 c+=vec3(.80,.93,1.)*smoothstep(.80,.93,h)*smoothstep(.55,.85,face)*.24*fine;
 // 불빛 비침: 물결 기울기가 빛 쪽을 향한 면만 반짝여 길게 이어짐
 for(int i=0;i<6;i++){vec4 L=seaLight[i];if(L.y<=0.)continue;float dx=(p.x-L.x)/size.x,from=smoothstep(L.w-.02,L.w+.03,(p.y-horizon)/(shore-horizon)),wide=L.z*(.55+1.5*y),k=exp(-pow(dx/wide+g.x*.55,2.)*2.2)*from*exp(-max(0.,y-L.w)/(L.z*2.6)),glint=smoothstep(.40,.72,h*.55+face*.62);float a=clamp(L.y*k*(.20+1.25*glint*glint)*(1.-.35*y),0.,1.);vec3 gold=mix(vec3(1.,.36,.05),vec3(1.,.80,.34),smoothstep(.45,1.,a*1.2));c=mix(c,mix(gold,seaLightColor[i]*1.6,.18),a);}
 c=mix(mix(vec3(.470,.660,.820),c,.35),c,smoothstep(0.,.13,y));
 float x=p.x/size.x,d=(shore-p.y)/size.y,v=.016+.005*sin(x*21.+sceneTime*1.1)+.004*sin(x*47.-sceneTime*1.7),lace=seaNoise(vec2(x*46.,d*260.-sceneTime*.8));
 float foam=smoothstep(v,v-.006,d)*(.62+.38*lace)+smoothstep(.0035,.0,abs(d-v-.010-.003*sin(x*33.-sceneTime)))*smoothstep(.35,.6,lace)*.8;return mix(c,vec3(.95,.985,1.),clamp(foam,0.,1.)*.88);}
/* 배경은 차분하게: 채도만 낮춤 */vec3 calm(vec3 c){return mix(vec3(dot(c,vec3(.3,.59,.11))),c,.90)*vec3(1.,.99,.975);}
vec4 cannonBeachColor(){vec2 size=beachFrame.xy,p=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y);float horizon=beachFrame.z,shore=beachFrame.w;if(p.y<horizon){vec3 sky=mix(vec3(92.,165.,237.)/255.,vec3(166.,206.,239.)/255.,p.y/max(horizon,1.));vec2 sunScreen=vec2(size.x*(.73+.22*sunDirection.x),horizon*(.25-.34*sunDirection.y));float sun=.85*clamp(1.-length(p-sunScreen)/(size.x*.18),0.,1.);vec3 base=mix(sky,vec3(1.,253./255.,233./255.),sun);if(nightA.x>1.5)base=stormSky(base,p,size,horizon);return vec4(calm(base),1.);}vec4 ice=cannonIce(p,size,shore);if(ice.a>.999)return vec4(ice.rgb,1.);vec3 pressure=seaPressure(p,size);
vec2 waterPoint=p-pressure.xy;
vec3 waterColor=deepSea(waterPoint,size,horizon,shore)*exp(pressure.z);return vec4(mix(waterColor,ice.rgb,ice.a),1.);}

`;
 const api={frame,layout,fragment,holeSlots,visibleHoles,defenseV:Config.scene.impactV};if(node)module.exports=api;else root.MoleGame.PangCannonBeach=api;
})(typeof window!=='undefined'?window:globalThis);
