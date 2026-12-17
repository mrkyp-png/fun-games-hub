/* Existing beach framing/ocean with a clay ice foreground and defense stripe. */
(function(root){'use strict';const node=typeof module!=='undefined'&&module.exports,Ocean=node?require('./rhythm-beach-ocean'):root.MoleGame.RhythmBeachOcean,Config=node?require('./pang-cannon-config'):root.MoleGame.PangCannonConfig;
 function frame(width,height,stageHeight){const scale=Math.max(width/1024,height/1536),offset=(height-1536*scale)/2,shore=offset+942*scale,horizon=Math.max(0,Math.min(shore-1,stageHeight*.37));return{width,height,horizon,shore};}
 function layout(aspect){const width=390,height=width/aspect,buttonWidth=(width-6-9)/4,buttons=buttonWidth*205/222+6,status=buttonWidth/1.55+5,dock=31+buttons+status+10,stageHeight=Math.max(height*.4,height-dock-56);return frame(width,height,stageHeight);}
 const ocean=Ocean.fragment.replace('#version 300 es','').replace('precision highp float;','').replace('uniform vec2 uSize;uniform float uTime;uniform vec3 uSun;out vec4 frag;','').replace(/void main\(\)\{\s*vec2 uv=vec2\(gl_FragCoord.x\/uSize.x,1.-gl_FragCoord.y\/uSize.y\);/,'vec4 beachOcean(vec2 uv,vec2 uSize,float uTime,vec3 uSun){').replace('frag=vec4(c,alpha);','return vec4(c,alpha);');
 const slamHoleSlots=2,holeSlots=Config.rules.holeMax+slamHoleSlots;
 function visibleHoles(state){
  return [...(state?.holes||[]).slice(-Config.rules.holeMax),...(state?.slamHoles||[]).slice(-slamHoleSlots)];
 }
 const fragment=ocean+`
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
float searchlight(vec2 pixel,vec2 origin,vec2 size,float angle){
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
 return sides*(alpha/255.)*smoothstep(-.006*size.y,.012*size.y,along);
}
vec3 plazaSearchlights(vec2 pixel,vec2 size){
 float wallHeight=size.x*1.02*(279./1170.);
 float towerY=beachFrame.w+.045*size.y-.22*wallHeight;
 if(pixel.y>towerY+.006*size.y)return vec3(0.);
 float angle=radians(18.+sin(sceneTime*.5)*22.);
 float left=searchlight(pixel,vec2(.07*size.x,towerY),size,angle);
 float right=searchlight(pixel,vec2(.93*size.x,towerY),size,-angle);
 float opacity=.92-clamp(nightA.y,0.,1.)*.35;
 return vec3(1.,247./255.,208./255.)*(1.-(1.-left*opacity)*(1.-right*opacity));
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
uniform vec4 holes[${holeSlots}];uniform vec4 holeShape[${holeSlots}];uniform int holeCount;float iceHole=0.;uniform sampler2D trackMap;
// V2208 C 사용자: 바퀴 자국 = 지나간 자리에 남는 흰 눌림(따라다니는 줄 금지) — 렌더러가 자국 그림에 찍어 둔 것을 읽음
float trackAt(vec2 p,vec2 size){return texture(trackMap,p/size).r;}
vec3 pressedTracks(vec3 c,vec2 p,vec2 size){float t=trackAt(p,size);if(t<.004)return c;float o=max(2.,size.x*.004);vec2 g=vec2(trackAt(p+vec2(o,0.),size)-trackAt(p-vec2(o,0.),size),trackAt(p+vec2(0.,o),size)-trackAt(p-vec2(0.,o),size));float wall=dot(g,normalize(vec2(-sunDirection.x,-.8)));c=mix(c,min(c*1.015+.004,vec3(1.)),t*.7);c*=1.-clamp(wall,0.,1.)*.04;return c;}/* V2212 C 사용자: 자국이 회색 테두리 흰 줄로 튐 → 양옆 회색 선 삭제, 가운데는 주변 눈과 거의 같은 밝기(살짝 매끈), 벽 그늘은 아주 옅게 *//* 안쪽 = 매끈한 흰 눈, 벽 한쪽만 옅은 그늘 */
// V2206 C 사용자: 바닥에 눈이 쌓인 효과(바다처럼 셰이더로) — 평평한 바닥은 그대로, 바람 결 눈 질감 + 햇빛 반짝임
/* V2213 C 사용자: 휴대폰에서만 성곽 바로 밑 흰 사선 — 원근으로 성곽 밑에서 좌표가 아주 커져 sin 해시가 휴대폰 칩에서 깨짐 → 눈 무늬만 sin 없는 해시 + 좌표 256 반복으로 작게 */
float snowHash(vec2 i){i=mod(i,256.);vec3 p3=fract(vec3(i.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float snowNoise(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(snowHash(i),snowHash(i+vec2(1,0)),f.x),mix(snowHash(i+vec2(0,1)),snowHash(i+vec2(1,1)),f.x),f.y);}
float snowDrift(vec2 g){vec2 w=vec2(g.x*1.6+g.y*.35,g.y*3.2);return snowNoise(w*.45)*.75+snowNoise(w*.9+7.1)*.25;}/* 사용자 "지저분" → 잔무늬 빼고 큰 완만한 물결만 */
vec3 snowCover(vec3 base,vec2 p,vec2 size){float dy=max(p.y-beachFrame.z,1.);vec2 g=vec2((p.x-size.x*.5)/dy*1.4,size.y/dy*.9);float e=.04,h=snowDrift(g),hx=snowDrift(g+vec2(e,0.)),hz=snowDrift(g+vec2(0.,e));vec2 grad=vec2(hx-h,hz-h)/e;float lump=snowNoise(g*vec2(5.,9.)+3.7);float shade=clamp(1.+dot(grad,normalize(vec2(-sunDirection.x,.6)))*.16+(lump-.5)*.05,.86,1.06);vec3 snow=mix(vec3(.84,.89,.97),vec3(1.,1.,1.),smoothstep(.2,.85,h))*shade/* V2208 C 사용자: "그냥 흰 바닥" → 쌓인 눈 = 우묵한 곳 푸른 그늘 + 둥근 눈 덩이 굴곡 */;snow=mix(snow,vec3(.86,.91,.98),(1.-smoothstep(0.,.35,dy/max(size.y-beachFrame.z,1.)))*.35)/* 먼 눈은 살짝 푸르게(깊이감) */;snow=vec3(.953,.969,.992)*min(dot(snow,vec3(.3,.59,.11))/.97,1.)/* V2214 C 사용자: 바닥 눈 = 성곽 위 눈 색(측정 243,247,253 푸른 흰색)으로, 밝기 굴곡은 유지 */;
 float cs=max(3.,size.x*.007)/* V2208 C: 반짝임 더 잘고 촘촘하게(눈 결정) */;vec2 sc=floor(p/cs);float sh=nHash(sc+vec2(17.3,4.1));vec2 sp=(sc+.25+.5*vec2(nHash(sc+3.3),nHash(sc+8.9)))*cs;float dot0=1.-smoothstep(0.,cs*.16,length(p-sp));float tw=step(.965,sh)*dot0*(.5+.5*sin(sceneTime*(3.+sh*5.)+sh*60.));snow+=vec3(1.,.98,.9)*tw*.7;return snow;}
vec4 cannonIce(vec2 p,vec2 size,float shore){iceHole=0.;float t=(p.y-shore)/(size.y-shore),v=${Config.scene.iceEdgeV.toFixed(6)}+(1.-${Config.scene.iceEdgeV.toFixed(6)})*t;vec4 ice=texture(image,vec2(p.x/size.x,clamp(v,0.,1.)));ice.rgb=snowCover(ice.rgb,p,size);ice.rgb=pressedTracks(ice.rgb,p,size);float a=smoothstep(0.,.97,ice.a),rim=0.,soot=0.;for(int i=0;i<holeCount;i++){vec4 h=holes[i];if(h.z<.5)continue;vec4 s=holeShape[i];vec2 q=(p-h.xy)/h.zw;q=mat2(cos(s.z),-sin(s.z),sin(s.z),cos(s.z))*q;q.x/=s.w;float an=atan(q.y,q.x),d=length(q)+s.y*sin(an*s.x+h.x)+s.y*.5*sin(an*(s.x*2.+1.)+h.y);a*=smoothstep(.92,1.,d);iceHole=max(iceHole,1.-smoothstep(.6,1.,d));rim=max(rim,(1.-smoothstep(1.,1.22,d))*smoothstep(.92,1.,d));soot=max(soot,(1.-smoothstep(1.15,2.1,d))*smoothstep(1.,1.25,d)*(.65+.35*sin(an*13.+h.y*.1)));}vec3 c=mix(ice.rgb,vec3(.97,.99,1.),rim*.85);c=mix(c,vec3(.2,.22,.27),soot*.55);return vec4(c,a);}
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
vec4 cannonBeachColor(){vec2 size=beachFrame.xy,p=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y);float horizon=beachFrame.z,shore=beachFrame.w;if(p.y<horizon){vec3 sky=mix(vec3(92.,165.,237.)/255.,vec3(166.,206.,239.)/255.,p.y/max(horizon,1.));vec2 sunScreen=vec2(size.x*(.73+.22*sunDirection.x),horizon*(.25-.34*sunDirection.y));float sun=.85*clamp(1.-length(p-sunScreen)/(size.x*.18),0.,1.);vec3 base=mix(sky,vec3(1.,253./255.,233./255.),sun);if(nightA.x>1.5)base=stormSky(base,p,size,horizon);return vec4(base,1.);}vec3 pressure=seaPressure(p,size);
vec2 waterPoint=p-pressure.xy;
vec4 water=beachOcean(vec2(clamp(waterPoint.x/size.x,0.,1.),clamp((waterPoint.y-horizon)/(shore-horizon),0.,1.)),vec2(size.x,shore-horizon),sceneTime,sunDirection);
vec3 waterColor=mix(vec3(166.,206.,239.)/255.,water.rgb*exp(pressure.z),smoothstep(0.,5.,p.y-horizon));vec4 ice=cannonIce(p,size,shore);waterColor=mix(waterColor,waterColor*vec3(.32,.5,.78)+vec3(0.,.03,.08)*(.5+.5*sin(sceneTime*2.4+p.x*.05+p.y*.08)),iceHole*step(shore,p.y));return vec4(mix(waterColor,ice.rgb,ice.a),1.);}

`;
 const api={frame,layout,fragment,holeSlots,visibleHoles,defenseV:Config.scene.impactV};if(node)module.exports=api;else root.MoleGame.PangCannonBeach=api;
})(typeof window!=='undefined'?window:globalThis);
