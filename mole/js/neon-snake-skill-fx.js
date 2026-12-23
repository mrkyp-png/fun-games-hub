(function(root){
 'use strict';const MG=root.MoleGame;
 // V2256 C 사용자: 보스 필살기 = 움직이는 입체 효과(나타남 → 움직임 → 사라짐), 필살기마다 앞뒤 나눔 — 뒤(front=false)는 바닥 다음·두더지 전에, 앞(front=true)은 두더지·별 다음에 그림. 앞쪽 불·물·회오리는 두더지와 거리(깊이)를 비교해 위 칸 두더지는 가리고 아래 칸 두더지엔 가려짐
 // 칸 단위 좌표 q(가운데 0,0 · 한 칸 = ±.5 · 위가 +)로 칸마다 판 하나씩. 앞줄이 뒷줄을 가리게 위 → 아래 순서로 그림
 const KIND={warn:0,fire:1,water:2,ice:3,poison:4,bolt:5,gust:6,shadow:7,hit:8,charge:9,cast:10,smash:11,guard:12,whirl:13,frozen:14};
 const BOX={warn:[-.5,-.5,.5,.5],fire:[-.95,-.75,.95,1.4],water:[-.85,-.7,.85,1.5],ice:[-.55,-.52,.55,.9],poison:[-.7,-.55,.7,1],bolt:[-.9,-.75,.9,2.5],gust:[-1.25,-.95,1.25,2.1],shadow:[-1.05,-.75,1.05,1.1],hit:[-1.2,-.85,1.2,.85],charge:[-1.6,-1.15,1.6,1.5],cast:[-2.3,-1.6,2.3,2.8],smash:[-1.7,-1.25,1.7,1.7],guard:[-1.5,-1.05,1.5,1.75],whirl:[-1.65,-1.2,1.65,1.75],frozen:[-1.1,-.85,1.1,1.9]};
 // 두더지 뒤에 깔리는 쪽은 바닥 부분만 있으면 되므로 판을 낮게(그리는 넓이 줄임)
 const BACK={bolt:[-.9,-.75,.9,.85],fire:[-.95,-.75,.95,.75],water:[-.85,-.7,.85,.5]};
 const OUT={warn:.12,fire:.5,water:.5,ice:.55,poison:.5,bolt:.01,gust:.3,shadow:.4,hit:.01,charge:.15,cast:.01,smash:.01,guard:.01,whirl:.16,frozen:.55};
 const VERTEX=`#version 300 es
precision highp float;layout(location=0)in vec2 a;uniform vec4 box;uniform vec2 span,camera,center,objectScale;uniform float fieldRatio,widthRatio,stand;out vec2 q,world,edge;/* stand = 칸 가운데에서 앞으로 얼마나 나와 서 있는지, 음수 = 항상 맨 앞 */
void main(){edge=a;q=mix(box.xy,box.zw,a);world=vec2(center.x+q.x*objectScale.x,center.y-q.y*objectScale.y);
float clipY=-(world.y-camera.y)*2./span.y;gl_Position=vec4((world.x-camera.x)*2./span.x*widthRatio,(clipY+1.)*fieldRatio-1.,stand<0.?-.95:.5-(max(0.,q.y+stand)*objectScale.y*1.0375+(center.y+stand*objectScale.y)*.694)*.04,1.);}`;
 const FRAGMENT=`#version 300 es
/*KIND*/
precision highp float;precision highp int;in vec2 q,world,edge;uniform vec4 worldClip,link;/* link = 왼쪽·오른쪽·위·아래 이웃 칸이 같은 효과인지 */
uniform float t,age,gone,seed,prog,round;uniform vec2 dir,cell,lead;uniform vec3 tint;uniform bool front;layout(location=0)out vec4 frag;layout(location=1)out vec4 inkMask;/* 가려진 두더지 윤곽선이 효과 위로 비치지 않게 */
vec4 o=vec4(0.);
void over(vec3 c,float a){a=clamp(a,0.,1.);o=vec4(c*a+o.rgb*(1.-a),a+o.a*(1.-a));}
void add(vec3 c){o.rgb+=max(c,vec3(0.));}
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return noise(p)*.55+noise(p*2.1+7.3)*.3+noise(p*4.3+3.1)*.15;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float back(float x){x=clamp(x,0.,1.)-1.;return 1.+x*x*(2.7*x+1.7);}
vec3 voro(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;vec2 id=vec2(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=i+g;vec2 r=g+.15+.7*vec2(h2(c),h2(c+17.3))-f;float d=length(r);if(d<a){b=a;a=d;id=c;}else b=min(b,d);}return vec3(b-a,h2(id+3.7),a);}
/* 경고 칸: 테두리에서 안쪽으로 차오르고, 끝날수록 빨리 깜빡임. 돌풍은 바람 방향 화살이 흐름 */
void warn(){
 float d=round>.5?length(q)*1.02:max(abs(q.x),abs(q.y)),beat=.65+.35*sin(t*(9.+prog*16.)),line=smoothstep(.055,.0,abs(d-.445)),in0=smoothstep(.49,.47,d);
 over(tint*.5,in0*(.2+.1*beat));over(tint*.8,in0*smoothstep(.5-.5*prog-.04,.5-.5*prog,d)*.34);
 if(length(dir)>.1){vec2 p=vec2(dot(q,dir),dot(q,vec2(-dir.y,dir.x)));for(int i=0;i<2;i++){float f=fract(t*1.7+float(i)*.5),x=p.x-(f-.5)*.8+abs(p.y)*.75;float m=smoothstep(.085,.05,abs(x))*smoothstep(.27,.22,abs(p.y))*sin(f*3.1416);over(mix(tint,vec3(1.),.55),m*.95*in0);}}
 over(mix(tint,vec3(1.),.35),line*(.55+.45*beat));add(tint*exp(-abs(d-.445)*16.)*.4*beat);o*=1.-gone;}
vec3 heat(float h){vec3 c=mix(vec3(.45,.03,.01),vec3(.95,.2,.02),smoothstep(.0,.35,h));c=mix(c,vec3(1.,.55,.06),smoothstep(.25,.6,h));c=mix(c,vec3(1.,.87,.3),smoothstep(.5,.85,h));return mix(c,vec3(1.,.99,.86),smoothstep(.85,1.2,h));}
/* 불길: 겹친 불 혀 네 개 + 바닥 불빛 + 불티, 꺼질 때 연기 */
void fire(){
 float grow=back(age/.35)*(1.-gone*.85),e=length(vec2(q.x,(q.y+.16)*1.75)),flick=.8+.2*noise(vec2(t*9.,seed));
 over(vec3(.05,.015,.01),smoothstep(.52,.2,e)*.7*min(1.,age*5.)*(1.-gone));add(vec3(1.,.32,.05)*exp(-e*e*5.)*1.05*flick*grow);add(vec3(1.,.7,.25)*exp(-e*e*4.)*1.3*smoothstep(.22,.0,age));add(vec3(1.,.55,.12)*smoothstep(.09,0.,abs(e-age*2.6))*smoothstep(.3,.0,age));if(!front)return;o=vec4(0.);
 for(int i=0;i<4;i++){float fi=float(i),s=seed*7.+fi*3.7;vec4 g=i==0?vec4(-.2,-.04,.24,.82):i==1?vec4(.21,-.06,.23,.72):i==2?vec4(.02,-.15,.31,1.16):vec4(-.04,-.27,.29,.64);
  float H=g.w*grow*(.9+.16*noise(vec2(t*3.2,s)));vec2 p=(q-g.xy)/vec2(g.z,max(H,.01));float y=p.y;if(y<-.14||y>1.05)continue;
  float n=fbm(vec2(p.x*1.5+s,y*2.3-t*(2.6+fi*.25)));float sway=(noise(vec2(y*2.1-t*2.3,s))-.5)*1.25*y+(noise(vec2(y*5.-t*4.1,s+9.))-.5)*.4*y;
  float w=1.32*pow(max(y+.14,0.),.42)*pow(max(1.05-y,0.),.72);float x=p.x+sway,d=w-abs(x)+(n-.52)*1.05*smoothstep(.05,.8,y);
  float a=smoothstep(.0,.13,d);float hot=d*.8+(1.-y)*.38+(n-.5)*.75-.12+fi*.035+(i==3?.1:0.);vec3 c=heat(hot);c*=.84+.26*clamp(-x/max(w,.1),-1.,1.);c*=mix(i==3?.92:.68,1.,smoothstep(0.,.32,d));over(c,a*(1.-gone*gone));
  add(vec3(.9,.25,.03)*smoothstep(.5,0.,abs(d))*.06*grow);}
 for(int i=0;i<11;i++){float s=h1(float(i)+seed*13.),f=fract(t*(.55+.4*s)+s*7.);vec2 c=vec2((s-.5)*.6+sin(t*3.+s*20.)*.09*f,-.05+f*1.25);add(vec3(1.,.6,.15)*smoothstep(.03,0.,length(q-c))*(1.-f)*2.*(1.-gone)*step(.12,age));}
 if(gone>0.){float n=fbm(vec2(q.x*2.8+seed,q.y*2.4-t*1.4));over(vec3(.2,.17,.18),smoothstep(.45,.75,n)*smoothstep(.5,.1,abs(q.x))*smoothstep(1.2,.2,q.y)*smoothstep(-.4,0.,q.y)*sin(gone*3.1416)*.75);}}
/* 물 벽: 앞면과 윗면이 있는 물기둥. 솟구침 → 흐름·물마루·물방울 → 쏟아짐 */
void water(){
 float rise=(1.-exp(-6.5*age)*cos(9.*age))*(1.-gone*gone),H=.8*rise,wx=cell.x+q.x,wy=cell.y-q.y;
 float side=(link.x>.5?1.:smoothstep(-.5,-.465,q.x))*(link.y>.5?1.:smoothstep(.5,.465,q.x));
 float wave=.035*sin(wx*7.+t*5.)+.025*sin(wx*12.3-t*7.3);float yf=-.5+H+wave*rise,yb=.44+H+wave*.6*rise;
 float pud=length(vec2(q.x,(q.y+.3)*1.7))+(fbm(q*4.+seed)-.5)*.2;over(vec3(.08,.35,.85),smoothstep(.42+.42*gone,.3+.36*gone,pud)*.75*(1.-smoothstep(.55,1.,gone)));
 add(vec3(.1,.45,1.)*exp(-length(vec2(q.x*.8,(q.y+.5)*1.8))*3.2)*.55*rise*(1.-gone)*smoothstep(-.7,-.55,q.y)*smoothstep(.85,.6,abs(q.x)));if(!front)return;o=vec4(0.);
 if(q.y>yf&&q.y<yb){float v=(q.y-yf)/max(yb-yf,.01);vec2 p=vec2(wx,wy+H)*3.1;float c=abs(sin(p.x*1.3+sin(p.y*1.7+t*2.1)+t*1.2)+sin(p.y*2.+sin(p.x*1.5-t*1.7)-t*1.5));
  vec3 col=mix(vec3(.17,.66,1.),vec3(.04,.33,.86),v);col+=vec3(.75,.95,1.)*pow(max(0.,1.-c),4.)*.85;col+=vec3(.3)*smoothstep(.05,0.,abs(v-.96))*(1.-link.z);float gl=noise(vec2(wx*15.+t*1.4,wy*15.-t));col+=vec3(1.)*smoothstep(.86,.95,gl)*(.5+.5*sin(t*9.+wx*7.));over(col,side*.95);}
 if(q.y>-.5&&q.y<=yf){float v=(q.y+.5)/max(H,.05),n=fbm(vec2(wx*7.,q.y*1.6+t*2.8)),m=noise(vec2(wx*17.,q.y*3.+t*4.6));
  vec3 col=mix(vec3(.01,.07,.36),vec3(.05,.36,.92),smoothstep(0.,1.,v));col+=vec3(.2,.55,1.)*smoothstep(.5,.85,n)*.75;col+=vec3(.6,.85,1.)*smoothstep(.76,.95,m)*.5;
  float round0=(link.x>.5?0.:smoothstep(-.28,-.5,q.x))+(link.y>.5?0.:smoothstep(.28,.5,q.x));col*=1.-.5*round0;col+=vec3(.5,.85,1.)*(link.x>.5?0.:smoothstep(.03,0.,abs(q.x+.4)))*.55*v;col+=vec3(.55,.9,1.)*smoothstep(.09,0.,abs(fract(wx*.22+q.y*.12-t*.45)-.5))*.55;over(col,side*.96);}
 float foam=smoothstep(.075,.02,abs(q.y-yf+.01)+(noise(vec2(wx*11.-t*2.,t*2.2))-.4)*.07);over(vec3(.93,.99,1.),foam*side*min(1.,rise*3.)*(1.-gone));
 float base=smoothstep(.13,.0,abs(q.y+.49)+(fbm(vec2(wx*5.5+sin(t*1.7)*.4,q.y*7.-t*2.4))-.42)*.3);over(vec3(.86,.96,1.),base*side*.9*(1.-gone));
 for(int i=0;i<9;i++){float s=h1(float(i)+seed*5.),s2=h1(s*91.);float birth=step(float(i),3.5),f=birth>.5?age/.75:fract(t*(.7+.4*s)+s2);if(f>1.)continue;
  float pw=birth>.5?1.55:.75;vec2 c=vec2((s-.5)*.85+(s2-.5)*1.*f,-.5+.8*(1.-gone)+pw*f*1.35-f*f*1.9*pw);float r=(.05-.02*s)*(1.-f*.4);float d=length((q-c)*vec2(1.2,1.));over(mix(vec3(.25,.7,1.),vec3(1.),smoothstep(r*.7,0.,length(q-c-vec2(-r,r)*.35))),smoothstep(r,r*.7,d)*(1.-gone));}}
float shard(vec2 b,float h,float w,float lean,float g){vec2 p=q-b;h*=g;if(g<.12)return 0.;p.x-=lean*p.y;float y=p.y/max(h,.01);if(y<0.||y>1.)return 0.;float hw=w*min(1.,(1.-y)*2.6);float a=smoothstep(hw,hw-.014,abs(p.x));if(a>0.){float f=p.x/max(hw,.001);vec3 c=f<-.25?vec3(.93,1.,1.):f<.35?vec3(.5,.86,1.):vec3(.17,.5,.85);c=mix(c,c*1.15+.08,y);c+=.35*smoothstep(.12,0.,abs(f+.25));over(c,a*.95);}return a;}
/* 얼음 바닥: 칸을 꽉 채운 얼음판(안쪽 금이 겹쳐 깊이) + 모서리 결정, 금 가며 깨짐. V2266 C 사용자: 아래쪽 두께 띠는 틈새처럼 보여 뺌 */
void ice(){
 float r=length(q),freeze=age*18.-r+(fbm(vec2(cell*3.+q*7.))-.5)*.35,on=smoothstep(0.,.09,freeze);vec2 w=vec2(cell.x+q.x,cell.y-q.y);
 vec4 m=vec4(link.x>.5?1.:smoothstep(-.5,-.485,q.x),link.y>.5?1.:smoothstep(.5,.485,q.x),1.,1.);float side=m.x*m.y;vec3 cr=voro(w*2.6);float keep=1.-smoothstep(cr.y*.55,cr.y*.55+.4,gone);float drop=gone*gone*.12;
 float bottom=link.w>.5?-.5:-.5+.01,top=link.z>.5?.5:.5-.01;
 if(q.y>=bottom&&q.y<=top){vec2 p=w*2.6+vec2(0.,drop);vec3 deep=voro(w*1.7+vec2(.13,.21)+q.y*.05);vec3 c=mix(vec3(.1,.43,.73),vec3(.33,.77,.95),fbm(w*1.3+4.));c=mix(c,vec3(.05,.27,.56),smoothstep(.09,.0,deep.x)*.55);c+=(cr.y-.5)*.14;
  c=mix(c,vec3(.93,1.,1.),smoothstep(.055,.0,cr.x)*(.42+.58*gone));float sweep=fract((w.x+w.y*.55)*.16-t*.3);c+=vec3(.85,.97,1.)*(smoothstep(.045,0.,abs(sweep-.5))*.5+smoothstep(.012,0.,abs(sweep-.58))*.45);
  c+=.5*smoothstep(.79,.86,noise(w*13.))*(.5+.5*sin(t*4.+cr.y*40.));
  float rim=(link.x>.5?0.:smoothstep(.07,0.,q.x+.5))+(link.y>.5?0.:smoothstep(.07,0.,.5-q.x))+(link.z>.5?0.:smoothstep(.07,0.,.5-q.y))+(link.w>.5?0.:smoothstep(.07,0.,q.y+.5));c=mix(c,vec3(.95,1.,1.),clamp(rim,0.,1.)*.8);over(c,side*on*keep*.93);}
 add(vec3(.6,.9,1.)*smoothstep(.13,0.,abs(freeze))*step(age,.2)*.8*side);
 for(int i=0;i<2;i++){float k=t*.8+float(i)*.5+seed*3.,f=fract(k),s1=h1(floor(k)*3.7+seed*17.+float(i)),s3=h1(floor(k)*9.1+seed*5.+float(i));vec2 d=abs(q-vec2(s1-.5,s3-.5)*.82);float tw=sin(f*3.1416)*.16*on*(1.-gone);add(vec3(.9,1.,1.)*(smoothstep(tw,0.,d.x+d.y*9.)+smoothstep(tw,0.,d.y+d.x*9.)+smoothstep(tw*.4,0.,length(d))));}
 float mist=fbm(vec2(w.x*1.7+t*.35,w.y*2.6-t*.2));over(vec3(.86,.97,1.),smoothstep(.55,.85,mist)*.3*on*(1.-gone)*side*step(q.y,top)*step(-.5,q.y));
 float open=4.-dot(link,vec4(1.));if(open>.5){float g=back((age-.03)/.12)*(1.-gone);float sx=link.x<.5?-1.:link.y<.5?1.:(h1(seed)-.5)*1.2;float sy=link.z<.5?.2:link.w<.5?-.32:(h1(seed+2.)-.5)*.5;
  if(open>1.5||h1(seed*3.)>.35){shard(vec2(sx*.31,sy),.42,.085,-.12*sx,g);shard(vec2(sx*.19,sy-.05),.27,.07,.16*sx,g);shard(vec2(sx*.4,sy-.07),.2,.055,.3*sx,g);}}}
/* 독 웅덩이: 도톰한 독 + 부풀다 터지는 거품 + 피어오르는 독기 */
void poison(){
 float g=back(age/.4)*(1.-gone);vec2 p=vec2(q.x,(q.y+.06)*1.4);float an=atan(p.y,p.x);float R=(.43+.045*sin(an*3.+seed*9.+t*.9)+.03*sin(an*5.-t*1.3+seed))*max(g,.001);
 if(front){
 for(int i=0;i<5;i++){float s=h1(float(i)*4.7+seed*3.),f=fract(t*(.4+.25*s)+s*3.);vec2 c=vec2((s-.5)*.6+sin(t*2.5+s*12.)*.07,-.02+f*.95);float r2=.035*(1.-f*.5),l=length(q-c);over(vec3(.72,.3,1.),smoothstep(r2,r2*.6,l)*(1.-f)*g);add(vec3(.8,.4,1.)*smoothstep(r2*3.,0.,l)*(1.-f)*.5*g);}
 float v=fbm(vec2(q.x*3.2+seed+sin(q.y*4.+t)*.3,q.y*2.3-t*.85));over(vec3(.62,.25,.95),smoothstep(.46,.8,v)*smoothstep(.42,.05,abs(q.x))*smoothstep(.95,.1,q.y)*smoothstep(-.12,.12,q.y)*.55*g);return;}
 float under=length(vec2(q.x,(q.y+.13)*1.4)),r=length(p);add(vec3(.45,.08,.8)*exp(-r*r*7.)*.5*g);over(vec3(.12,.0,.26),smoothstep(R+.015,R-.01,under));
 float a=smoothstep(R,R-.022,r);vec2 sw=rot(t*.5+(R-r)*6.)*p;float n=fbm(sw*5.+seed*3.);vec3 c=mix(vec3(.28,.04,.56),vec3(.68,.2,.98),smoothstep(.3,.75,n));c=mix(c,vec3(.45,1.,.35),smoothstep(.68,.8,n)*.5);c+=vec3(.95,.7,1.)*smoothstep(.05,0.,abs(r-R+.055))*smoothstep(.2,1.,sin(an-.6))*.75;c+=vec3(.25,.05,.35)*smoothstep(.07,0.,R-r);over(c,a);
 for(int i=0;i<6;i++){float s=h1(float(i)*3.1+seed*11.),k=t*(.5+.35*s)+s*5.,f=fract(k),s2=h1(floor(k)+s*50.);vec2 b=vec2(cos(s2*6.28)*.29*sqrt(s),sin(s2*6.28)*.2*sqrt(s)-.06)*g;float br=(.045+.065*s)*smoothstep(0.,.8,f)*g;vec2 d=q-b-vec2(0.,br*.45);float l=length(d);
  if(f<.88){float nz=sqrt(max(0.,1.-l*l/max(br*br,1e-5)));vec3 bc=mix(vec3(.33,.05,.6),vec3(.85,.45,1.),nz*.55+.45*clamp(d.y/max(br,.001),0.,1.));bc+=smoothstep(br*.36,0.,length(d-vec2(-br,br)*.36))*.95;over(bc,smoothstep(br,br*.86,l));}
  else{float e=(f-.88)/.12;add(vec3(.8,.4,1.)*smoothstep(.022,0.,abs(l-br*(1.+e)))*(1.-e));}}
 add(vec3(.6,.15,1.)*smoothstep(.16,0.,abs(r-R-.03))*(.35+.2*sin(t*5.+seed*9.))*g);}
float arc(float y,float s){return (noise(vec2(y*2.6,s))-.5)*.62+(noise(vec2(y*7.5,s+5.))-.5)*.26+(noise(vec2(y*19.,s+11.))-.5)*.09;}
/* 번개: 위에서 내리꽂히는 갈라진 번개 + 바닥 충격 고리·불꽃 */
void bolt(){
 const float B=-.12;float s=seed*31.+floor(age*22.)*3.3,y=q.y-B,down=2.62-age/.075*2.62;float fl=(age<.11?1.:.55+.45*step(.4,fract(age*13.)))*smoothstep(.5,.2,age);
 if(front&&fl>.002&&y>max(0.,down)){float tip=smoothstep(0.,.35,y-down),taper=smoothstep(0.,.3,y),x=q.x-arc(y,s)*taper,w=.03+.022*sin(y*9.+s);float l=abs(x);add((tint*exp(-l*9.)*.75+mix(tint,vec3(1.),.4)*exp(-l*24.)*1.1+vec3(1.)*smoothstep(w,w*.35,l)*1.5)*fl*tip*smoothstep(2.6,2.,y));
  for(int i=0;i<3;i++){float fi=float(i),y0=.55+fi*.55+h1(s+fi)*.3,len=.55;float k=(y0-y)/len;if(k>0.&&k<1.&&l<1.05){float sg=h1(s+fi*7.)>.5?1.:-1.;float bx=q.x-arc(y0,s)-sg*k*.42-(noise(vec2(y*12.,s+fi))-.5)*.16;add((tint*exp(-abs(bx)*22.)*.7+vec3(1.)*smoothstep(.017,.004,abs(bx)))*fl*(1.-k));}}}
 float hit=age-.075;if(front&&hit>0.&&q.y<.85){
  for(int i=0;i<7;i++){float a=h1(float(i)+seed*9.),b=h1(a*77.),f=hit/(.35+.2*b);if(f>1.)continue;vec2 c=vec2((a-.5)*1.4*f,B+(.55+.8*b)*f*1.5-f*f*1.25);add(mix(tint,vec3(1.),.4)*smoothstep(.036,0.,length(q-c))*(1.-f)*2.2);}}
 if(!front&&hit>0.&&q.y<.85){vec2 p=vec2(q.x,(q.y-B)*1.8);float r=length(p);add(mix(tint,vec3(1.),.5)*exp(-r*r*7.)*2.1*exp(-hit*5.5));add(tint*exp(-r*2.6)*.6*exp(-hit*5.));for(int i=0;i<3;i++){float a0=h1(float(i)+floor(age*15.)*1.7+seed*3.)*6.28;vec2 dv=vec2(cos(a0),sin(a0));float al=dot(p,dv),ac=dot(p,vec2(-dv.y,dv.x))+(noise(vec2(al*11.,a0*9.))-.5)*.22;add(mix(tint,vec3(1.),.6)*smoothstep(.022,.0,abs(ac))*smoothstep(.0,.08,al)*smoothstep(.75,.3,al)*smoothstep(.5,.15,hit)*1.3);}add(tint*smoothstep(.07,0.,abs(r-hit*1.9))*max(0.,1.-hit*2.4)*1.1);
  over(vec3(.03,.025,.02),smoothstep(.27,.1,r+(fbm(q*9.+seed)-.5)*.2)*.6*smoothstep(.6,.3,hit)*smoothstep(.05,.2,hit));
  float an=atan(p.y,p.x),cr=abs(sin(an*2.5+noise(vec2(r*9.,seed))*3.));add(tint*smoothstep(.12,0.,cr)*smoothstep(.5,.1,r)*max(0.,1.-hit*2.2)*fract(age*17.+seed)*1.1);}}
/* 돌풍: 도는 회오리 기둥(앞·뒤 두 면) + 감아 도는 조각 + 바닥 먼지 */
void gust(){
 float g=back(age/.25)*(1.-gone),H=1.85*g;float lean=-.2*dir.x;vec2 gr=vec2(q.x,(q.y+.32)*2.);float gl=length(gr);
 if(!front){over(vec3(.03,.02,.01),smoothstep(.55,.1,gl)*.5*g);
 float dust=fbm(rot(t*5.+2.6/(gl+.35))*gr*3.1);over(vec3(.95,.66,.36),smoothstep(.36,.75,dust)*smoothstep(1.,.42,gl)*smoothstep(.05,.4,gl)*.75*g);}
 vec2 mo=vec2(.11*sin(t*6.+4.5)+lean,-.36+H*.93),me=(q-mo)/vec2(.7,.17);float ml=length(me);if(front&&g>.05){float sp=fbm(rot(t*9.+1.9/(ml+.3))*me*2.6);over(mix(vec3(.12,.05,.015),vec3(.72,.4,.15),smoothstep(.35,.75,sp)*smoothstep(.1,1.,ml)),smoothstep(1.,.93,ml)*.95);over(vec3(1.,.87,.62),smoothstep(.1,0.,abs(ml-.95))*step(0.,me.y)*(.55+.45*sp));}
 float y=(q.y+.36)/max(H,.01);if(y>0.&&y<1.){float w=(.13+.62*pow(y,1.25))*(1.+.07*sin(t*13.+y*8.)),cx=(.11*sin(t*6.+y*4.5)+lean)*y;float u=(q.x-cx)/w;if(abs(u)<1.){float an=asin(u),z=cos(an),edge=smoothstep(1.,.86,abs(u)),rim=.93-.085*z,cap=smoothstep(rim+.012,rim-.012,y)*smoothstep(0.,.05,y);
   float bk=noise(vec2((3.1416-an)*1.5-t*11.,y*9.+(3.1416-an)*1.4)),fr=fbm(vec2(an*1.6-t*11.,y*8.+an*1.5-t*.8)),ln=smoothstep(.5,.92,noise(vec2(an*1.1-t*12.,y*26.+an*3.)));
   if(!front)over(vec3(.42,.2,.07),edge*cap*(.5+.3*bk));else{over(vec3(.42,.2,.07),edge*cap*.3);over(mix(vec3(.8,.4,.12),vec3(1.,.82,.56),smoothstep(.3,.72,fr))*(.6+.5*z*(1.-.35*u)),edge*cap*smoothstep(.28,.62,fr)*.88);over(vec3(1.,.97,.88),ln*edge*cap*.75);over(vec3(1.,.9,.68),smoothstep(.03,0.,abs(y-rim+.02))*edge*.85);add(vec3(1.,.6,.2)*smoothstep(.72,1.,abs(u))*edge*cap*.4);}}}
 for(int i=0;i<9;i++){float s=h1(float(i)*2.3+3.),a=t*(8.+4.*s)+s*40.,yy=.08+.85*fract(s*7.+t*.22);float w=(.13+.62*pow(yy,1.25))*1.22;vec2 c=vec2(cos(a)*w+(.11*sin(t*6.+yy*4.5)+lean)*yy,-.36+yy*H+sin(a)*.07);float z=sin(a);if(front!=(z<0.))continue;float r=.035+.02*s;vec2 d=rot(a)*(q-c);float m=smoothstep(r,r*.55,abs(d.x)+abs(d.y)*1.5);over(z<0.?vec3(1.,.76,.34):vec3(.5,.26,.1),m*g*(z<0.?1.:.6));}
 if(front&&length(dir)>.1){vec2 p=vec2(dot(q,dir),dot(q,vec2(-dir.y,dir.x)));float n=noise(vec2(p.x*1.6+t*11.,p.y*15.));add(vec3(1.,.7,.36)*smoothstep(.76,.96,n)*smoothstep(0.,-.35,p.x)*smoothstep(-1.2,-.55,p.x)*smoothstep(.5,.25,abs(p.y))*.55*g);}}
/* 순간이동 구멍: 안쪽 벽이 보이는 깊은 소용돌이 + 빨려드는 빛 + 보라 연기 */
void portal(){
 float g=back(age/.35)*(1.-gone*gone)*(prog>0.?.55+.45*prog:1.);vec2 p=vec2(q.x,q.y*1.55)/max(g,.02);float r=length(p);if(g<.02)return;
 if(front){
 add(vec3(.55,.2,1.)*smoothstep(.62,.1,abs(q.x)/max(g,.05))*smoothstep(1.1,-.1,q.y)*smoothstep(-.12,.12,q.y)*(.22+.16*noise(vec2(q.x*9.,q.y*2.-t*3.5)))*g);
 for(int i=0;i<8;i++){float s=h1(float(i)*5.7+seed),f=fract(t*(.7+.3*s)+s),a=s*6.28+f*5.;vec2 b=vec2(cos(a),sin(a)/1.55)*mix(.92,.14,f)*g;add(mix(vec3(.8,.35,1.),vec3(1.),f*.6)*smoothstep(.036,0.,length(q-b))*sin(f*3.14)*1.8);}
 float v=fbm(vec2(q.x*2.5+sin(q.y*3.+t*1.3)*.35+seed,q.y*2.1-t*1.1));over(vec3(.36,.12,.7),smoothstep(.46,.78,v)*smoothstep(.65,.15,abs(q.x))*smoothstep(1.05,.2,q.y)*smoothstep(-.05,.2,q.y)*.6*g);return;}
 add(vec3(.5,.14,1.)*exp(-r*r*2.6)*.55*g);vec2 sw=rot(3.4/(r+.28)+t*3.6)*p;float n=fbm(sw*4.2+3.);float R=.62+.03*sin(atan(p.y,p.x)*5.+t*4.);
 float disk=smoothstep(R,R-.05,r);vec3 c=mix(vec3(.09,.0,.24),vec3(.62,.2,1.),smoothstep(.36,.72,n)*smoothstep(.05,.5,r));c=mix(c,vec3(1.,.6,1.),smoothstep(.66,.84,n)*smoothstep(.12,.45,r)*.9);over(c,disk);
 vec2 hp=vec2(q.x,(q.y-.045)*1.55)/g;float hr=length(hp);over(vec3(.012,.0,.04),smoothstep(.36,.24,hr));over(vec3(.27,.06,.55),smoothstep(.05,0.,abs(hr-.35))*smoothstep(.1,-.3,hp.y)*.0+smoothstep(.045,0.,abs(length(hp+vec2(0.,.05))-.34))*step(hp.y,0.)*.8);
 over(vec3(1.,.82,1.),smoothstep(.04,0.,abs(r-R+.02))*(.6+.4*sin(atan(p.y,p.x)*3.-t*7.)));add(vec3(.7,.25,1.)*exp(-abs(r-R)*13.)*.85*g);
 float ea=atan(p.y,p.x),er=R+(noise(vec2(ea*5.+floor(t*16.)*2.3,t))-.5)*.3;add(vec3(1.,.75,1.)*smoothstep(.035,0.,abs(r-er))*step(.55,noise(vec2(ea*1.5,floor(t*10.))))*1.2*g);}
float ring(float r,float R,float w){return smoothstep(w,0.,abs(r-R));}
float hexa(vec2 p,float R){float d=-9.;for(int i=0;i<3;i++){float a=float(i)*2.0944;d=max(d,dot(p,vec2(cos(a),sin(a))));}return abs(d-R*.5);}
/* 마법진 무늬: 0 육각 별(보스) 1 육각 방패(실드) 2 조준경(타겟팅) 3 회로(AI) */
float hexl(vec2 p,float R){float d=0.;for(int i=0;i<3;i++){float a=float(i)*1.0472;d=max(d,abs(dot(p,vec2(cos(a),sin(a)))));}return abs(d-R);}
float emblem(vec2 p,float r){
 if(round<1.5)return smoothstep(.03,0.,min(hexl(rot(t*1.1)*p,.86),hexl(rot(-t*1.1)*p,.74)))+smoothstep(.022,0.,hexl(rot(t*1.1)*p,.40))*.8;
 if(round<2.5){vec2 q0=rot(.785*floor(t*1.3+.5)+.785*smoothstep(.0,.3,fract(t*1.3+.5)))*p;float cr=min(abs(q0.x),abs(q0.y)),far=max(abs(q0.x),abs(q0.y));float hair=smoothstep(.026,0.,cr)*step(.30,far)*step(far,1.02),wedge=smoothstep(.02,0.,cr-(far-.62)*.35)*step(.66,far)*step(far,.92);return hair+wedge*.9+smoothstep(.03,0.,abs(r-.30-.05*sin(t*7.)))+smoothstep(.07,0.,r);}
 float an=atan(p.y,p.x)+t*.45,k=floor(an/1.0472+.5),a0=an-k*1.0472;vec2 l=vec2(cos(a0),sin(a0))*r;float side0=mod(k,2.)<.5?.13:-.13;float trace=l.x<.66?abs(l.y):abs(l.y-side0*smoothstep(.66,.74,l.x));
 float w=smoothstep(.022,0.,trace)*step(.30,l.x)*step(l.x,.96),node=smoothstep(.055,.035,length(l-vec2(.96,side0)))+smoothstep(.05,.03,length(l-vec2(.52,0.)));float pulse=smoothstep(.09,0.,abs(l.x-.30-fract(t*1.4+k*.37)*.66))*smoothstep(.05,0.,trace)*step(l.x,.98);
 float sweep=fract((atan(p.y,p.x)-t*3.2)/6.2832);return w*.75+node+pulse*1.8+smoothstep(.72,1.,sweep)*.38*step(r,1.05)+smoothstep(.02,0.,max(abs(p.x),abs(p.y))-.2)*.35*step(.12,max(abs(p.x),abs(p.y)))+smoothstep(.02,0.,abs(max(abs(p.x),abs(p.y))-.21));}
void charge(){
 float g=back(age/.3)*(1.-gone)*(dir.x>.1?dir.x:1.),k=.45+.55*prog;if(front){add(mix(tint,vec3(1.),.3)*smoothstep(.75,0.,abs(q.x))*smoothstep(1.4,-.2,q.y)*smoothstep(-.3,.05,q.y)*(.18+.28*noise(vec2(q.x*8.,q.y*1.6-t*4.)))*prog*g);return;}vec2 p=vec2(q.x,q.y*1.5)/max(g,.02);float r=length(p),an=atan(p.y,p.x);if(r<1.75){vec3 hot=mix(tint,vec3(1.),.45);
 add(tint*exp(-r*r*1.7)*.7*k*g);add(hot*(ring(r,1.18,.035)+ring(r,1.05,.018)*.8+ring(r,.62,.022)*.8)*k);
 vec2 a=rot(t*1.6)*p,b=rot(-t*1.6+3.1416)*p;float star=min(hexa(a,1.04),hexa(-b,1.04));if(round<.5)add(hot*smoothstep(.03,0.,star)*step(r,1.06)*k*.9);else add(hot*emblem(p,r)*step(r,1.06)*k);
 float tick=smoothstep(.42,.5,abs(fract(an*3.8197+t*1.2)-.5));add(hot*tick*smoothstep(.05,.03,abs(r-1.115))*k);
 float run0=fract(an/6.2832-t*.55);add(vec3(1.)*ring(r,1.18,.07)*smoothstep(.82,1.,run0)*k);
 for(int i=0;i<12;i++){float s=h1(float(i)*3.3),f=fract(t*(1.1+.6*s)+s*7.),d=mix(1.6,.12,f*f),aa=float(i)*.5236+s*.4+f*1.1;vec2 c=vec2(cos(aa),sin(aa))*d,v=normalize(c);vec2 e=p-c;float al=dot(e,v),ac=dot(e,vec2(-v.y,v.x));add(hot*smoothstep(.035,0.,abs(ac))*smoothstep(.26,0.,al)*step(0.,al)*f*1.6*k);}}}
void burst(){
 float f=clamp(age/.75,0.,1.),o1=1.-f;vec2 p=vec2(q.x,q.y*1.5);float r=length(p),an=atan(p.y,p.x);vec3 hot=mix(tint,vec3(1.),.5);
 if(!front){add(hot*exp(-r*r*2.2)*2.4*pow(o1,3.));for(int i=0;i<2;i++){float ff=clamp(f*1.25-float(i)*.16,0.,1.),R=2.15*(1.-pow(1.-ff,2.4));add(mix(tint,vec3(1.),.35)*smoothstep(.16*(1.-ff)+.015,0.,abs(r-R))*(1.-ff)*1.7);}
 float ray=smoothstep(.5,.9,noise(vec2(an*4.2+seed*9.,2.)))*smoothstep(2.1*sqrt(f)+.2,.3,r)*smoothstep(1.7*f,1.7*f+.4,r);add(hot*ray*o1*2.);return;}
 add(hot*smoothstep(.55*o1+.03,0.,abs(q.x))*smoothstep(2.7,.6,q.y)*smoothstep(-.35,.1,q.y)*(.7+.5*noise(vec2(q.x*10.,q.y*2.-t*9.)))*pow(o1,1.6)*.85);
 for(int i=0;i<16;i++){float s=h1(float(i)*2.9+seed),s2=h1(s*71.),a=float(i)*.3927+s*.5,d=(1.2+.9*s2)*(1.-pow(1.-f,2.2));vec2 c=vec2(cos(a)*d,sin(a)*d*.66+(.9+.7*s)*f*1.3-f*f*1.9);float l=length(q-c);add(hot*(smoothstep(.055*o1+.01,0.,l)*2.+smoothstep(.2,0.,l)*.3)*o1);}}
void hit(){float f=age/.45,r=length(vec2(q.x,q.y*1.5)),an=atan(q.y*1.5,q.x);float ray=pow(noise(vec2(an*3.5,seed)),2.);add(mix(tint,vec3(1.),.45)*exp(-r*r*8.)*1.5*pow(max(0.,1.-f),2.));add(tint*smoothstep(.1*(1.-f)+.01,0.,abs(r-.95*sqrt(f)))*(1.-f)*1.5);add(mix(tint,vec3(1.),.4)*ray*smoothstep(.95*sqrt(f)+.1,.2*f,r)*smoothstep(.75*f,.75*f+.2,r)*(1.-f)*2.2);}
/* 돌주먹 명중: 바닥에 금이 쫙 가고(뒤) 충격 고리, 돌 조각과 먼지가 튐(앞) */
void smash(){
 float f=clamp(age/1.15,0.,1.),o1=1.-f;vec2 p=vec2(q.x,(q.y+.12)*1.5);float r=length(p);vec3 hot=mix(tint,vec3(1.),.5);
 if(!front){float grow=min(1.,age/.1),keep=smoothstep(1.,.55,f);
  over(vec3(.02,.025,.05),smoothstep(.42,.05,r)*.6*keep);
  for(int i=0;i<9;i++){float fi=float(i),h=h1(fi*1.7+seed*9.),a0=fi*.698+h*.5;vec2 d=vec2(cos(a0),sin(a0));float al=dot(p,d),len=(.7+.55*h)*grow;if(al<0.||al>len)continue;float ac=abs(dot(p,vec2(-d.y,d.x))+(noise(vec2(al*4.2,fi*9.+seed*7.))-.5)*.42*smoothstep(0.,.35,al)),w=.115*(1.-al/len)+.01;
   over(vec3(.015,.02,.045),smoothstep(w,w*.55,ac)*.95*keep);add(hot*smoothstep(w*.5,0.,ac)*1.5*pow(o1,2.));add(tint*smoothstep(w+.07,w,ac)*step(w,ac)*.5*pow(o1,1.5));}
  add(hot*exp(-r*r*5.)*2.2*pow(o1,5.));
  for(int i=0;i<2;i++){float g=clamp(f*1.7-float(i)*.2,0.,1.),R=1.55*(1.-pow(1.-g,2.6));add(mix(tint,vec3(1.),.4)*smoothstep(.17*(1.-g)+.012,0.,abs(r-R))*(1.-g)*1.8*step(.001,g));}
  return;}
 for(int i=0;i<6;i++){float s=h1(float(i)*4.1+seed),a=float(i)*1.047+s,d=.75*(1.-pow(1.-f,3.));vec2 c=vec2(cos(a)*d,sin(a)*d*.5+.1+.25*f);float R=.12+.2*f;over(vec3(.62,.6,.62),smoothstep(R,R*.15,length(q-c)+(noise(q*9.+s*7.)-.5)*.09)*.5*o1*smoothstep(0.,.08,f));}
 for(int i=0;i<11;i++){float s=h1(float(i)*2.7+seed*3.),s2=h1(s*57.),a=float(i)*.571+s*.6,ff=f*(1.15+.5*s2);if(ff>1.)continue;vec2 c=vec2(cos(a)*(.6+.75*s)*ff*1.25,sin(a)*.35*ff+(1.2+1.1*s2)*ff-1.9*ff*ff),e=rot(s*6.28+age*(6.+8.*s2)*(s>.5?1.:-1.))*(q-c);float R=.085+.085*s2;float m=max(abs(e.x)*(1.+.5*s),abs(e.y)+abs(e.x)*.45);
  vec3 k=e.y>e.x*.35?vec3(.74,.78,.84):vec3(.36,.39,.46);over(vec3(.05,.06,.09),smoothstep(R+.018,R+.006,m)*smoothstep(1.,.75,ff));over(k,smoothstep(R,R-.012,m)*smoothstep(1.,.75,ff));}}
/* 얼어붙은 선두: 각진 얼음덩어리(면마다 밝기 다름·서리·반짝임) → 풀릴 때 조각나 튐 */
void frozen(){
 float grow=back(min(1.,age/.13));vec2 p=(q-vec2(0.,-.36))/max(grow,.05);float y=p.y;
 if(!front){float l=length(vec2(q.x,(q.y+.3)*1.8));over(vec3(.75,.95,1.),smoothstep(.75,.35,l+(fbm(q*7.)-.5)*.3)*.7*(1.-gone));add(vec3(.5,.9,1.)*exp(-l*l*2.5)*.5*(1.-gone));return;}
 if(gone<=0.){
  float w=.60-.10*abs(y-.75)*abs(y-.75)*1.8+.035*sin(y*9.)+.03*(noise(vec2(y*3.,2.))-.5),top=1.72-.22*abs(p.x)-.12*p.x,in0=smoothstep(w+.012,w-.012,abs(p.x))*smoothstep(-.05,-.02,y)*smoothstep(top+.012,top-.012,y);
  over(vec3(.02,.16,.42),smoothstep(w+.075,w+.03,abs(p.x))*smoothstep(-.10,-.05,y)*smoothstep(top+.075,top+.03,y)*.85*(1.-in0));
  float s=p.x/w,f=s+.35*sin(y*2.3+.6);vec3 c=f<-.42?vec3(.82,.97,1.):f<.22?vec3(.42,.80,.98):vec3(.22,.58,.90);c+=.10*(noise(p*5.)-.5);
  over(c,in0*(f<-.42?.5:f<.22?.2:.4));float edge=max(smoothstep(.075,.02,w-abs(p.x)),smoothstep(.09,.03,top-y));over(vec3(.95,1.,1.),in0*edge);
  add(vec3(.8,.97,1.)*in0*(smoothstep(.02,0.,abs(f+.42))+smoothstep(.016,0.,abs(f-.22))*.6)*.8);
  vec3 cr=voro(p*3.1+4.);over(vec3(.95,1.,1.),in0*smoothstep(.035,0.,cr.x)*.28);
  float sweep=fract(p.x*.4+y*.35-t*.55);add(vec3(1.)*in0*smoothstep(.05,0.,abs(sweep-.5))*.6);over(vec3(.96,1.,1.),in0*smoothstep(.20,.0,y+(fbm(p*8.)-.5)*.25)*.75);
  for(int i=0;i<4;i++){float k=t*1.1+float(i)*.27,fr=fract(k),h=h1(floor(k)*3.1+float(i)),h2_=h1(h*91.);vec2 d=abs(q-vec2((h-.5)*.95,-.2+h2_*1.2));float tw=sin(fr*3.1416)*.13;add(vec3(1.)*(smoothstep(tw,0.,d.x+d.y*9.)+smoothstep(tw,0.,d.y+d.x*9.)));}
  add(vec3(.8,.97,1.)*exp(-length(q-vec2(0.,.3))*2.)*2.*max(0.,1.-age/.18));return;}
 float g=gone;add(vec3(.8,.97,1.)*exp(-length(q-vec2(0.,.3))*2.6)*1.3*pow(1.-g,5.));
 for(int i=0;i<16;i++){float s=h1(float(i)*2.3+seed),s2=h1(s*57.),a=float(i)*.3927+s*.5;vec2 c=vec2(cos(a)*(.32+1.0*g*(.5+s)),.25+sin(a)*.5+(.9+.8*s2)*g-2.1*g*g),e=rot(s*6.28+g*(4.+6.*s2)*(s>.5?1.:-1.))*(q-c);float R=(.15+.11*s2)*(1.-.4*g),m=max(abs(e.x)*(1.1+s),abs(e.y)+abs(e.x)*.5);over(e.y>e.x*.3?vec3(.9,1.,1.):vec3(.45,.82,.98),smoothstep(R,R-.02,m)*.85*(1.-g*g));}}
/* 주먹 회전: 양 어깨 옆에서 앞뒤로 크게 도는 바람 줄기(혜성 꼬리) + 먼지 고리 */
void whirl(){
 /* V2267 C 사용자: 빛은 주먹 바로 바깥, 옆으로 갈 때 가까운 팔 고리는 크게(앞), 먼 팔 고리는 작게(두더지 뒤) */
 float side=1.-abs(dir.y);
 if(!front){vec2 g=vec2(q.x,(q.y+.12)*1.5);float l=length(g),a=atan(g.y,g.x);add(tint*smoothstep(.09,0.,abs(l-.95-.05*sin(t*30.)))*(.35+.65*smoothstep(.35,.9,noise(vec2(a*2.5+t*26.,3.))))*.75*(1.-gone));}
 float on=min(1.,age/.08)*(1.-gone)*mix(1.,.42,abs(dir.y));vec2 f=dir,sd=vec2(-f.y,f.x);vec3 hot=mix(tint,vec3(1.),.6);
 for(int s=0;s<2;s++){float k=s==0?-1.:1.,far=side*step(0.,k*sd.y);if(front?far>.5:far<.5)continue;float z=mix(1.,.9,far);
  for(int j=0;j<3;j++){float h0=t*34.+float(j)*2.0944+k*.4,best=9.,bu=0.,rr=(.84+.11*float(j))*z;
  vec2 prev=vec2(0.);for(int i=0;i<=9;i++){float u=float(i)/9.,ph=h0-u*2.6;vec2 c=sd*k*vec2(.82,0.)+f*cos(ph)*rr*.92+vec2(0.,mix(mix(.08,.80,far)+sin(ph)*rr*.68,max(.02,.40+sin(ph)*rr*.52),abs(dir.y)));if(i>0){vec2 e=c-prev,w=q-prev;float m=clamp(dot(w,e)/max(dot(e,e),1e-5),0.,1.),d=length(w-e*m);if(d<best){best=d;bu=u;}}prev=c;}
  /* V2268 C 사용자: 위아래로 갈 때는 빛을 부드럽게 퍼지게(가운데 선은 옅게, 번짐은 넓게) */float v=abs(dir.y),w=(.085*(1.-bu)+.01)*z*mix(1.,1.5,v);add(hot*smoothstep(w,w*mix(.2,0.,v),best)*(1.-bu*.8)*mix(1.5,.7,v)*on);float g=smoothstep(mix(.26,.42,v)*z,0.,best);add(tint*mix(g,g*g*1.7,v)*(1.-bu*.7)*mix(.5,.36,v)*on);}}}
/* 실드로 막음: 육각 방패가 번쩍(0.17초) → 금이 가며 조각으로 흩어짐 */
float hexIn(vec2 p){float d=0.;for(int i=0;i<3;i++){float a=float(i)*1.0472+.5236;d=max(d,abs(dot(p,vec2(cos(a),sin(a)))));}return d;}
void guard(){
 const float R=.74,B=.17;vec3 hot=mix(tint,vec3(1.),.55);vec2 p=q-vec2(0.,.3);float r=length(p);
 if(!front){vec2 g=vec2(q.x,(q.y+.12)*1.5);float l=length(g),f=clamp(age/.75,0.,1.),W=1.45*(1.-pow(1.-f,2.6));add(mix(tint,vec3(1.),.4)*smoothstep(.15*(1.-f)+.012,0.,abs(l-W))*(1.-f)*1.7);add(tint*exp(-l*l*2.6)*1.1*pow(1.-f,3.));return;}
 if(age<B){float s=mix(1.5,1.,smoothstep(0.,.07,age)),d=hexIn(p/s);float in0=smoothstep(R,R-.02,d),fl=1.-smoothstep(0.,B,age);
  vec2 c=p*5.2;vec2 a=mod(c,vec2(1.732,3.))-vec2(.866,1.5),b=mod(c-vec2(.866,1.5),vec2(1.732,3.))-vec2(.866,1.5);vec2 h=dot(a,a)<dot(b,b)?a:b;float cellLine=smoothstep(.72,.82,hexIn(h.yx));
  over(mix(tint,hot,smoothstep(.1,R,d)),in0*.34);add(tint*cellLine*in0*.55);add(hot*smoothstep(.07,0.,abs(d-R+.03))*1.9);add(tint*exp(-max(0.,d-R)*7.)*(1.-in0)*.7);
  add(vec3(1.)*smoothstep(.12,0.,abs(p.x*.8+p.y*.6-mix(-1.1,1.1,age/B)))*in0*.8);add(vec3(1.)*exp(-r*r*3.5)*fl*fl*.9);return;}
 float u=(age-B)/.72;if(u>1.)return;float o1=1.-u;
 for(int i=0;i<18;i++){float fi=float(i),s=h1(fi*3.1+seed*5.),s2=h1(s*61.);float a=fi*.349*2.+s*.5,rr=R*(i<9?.72:.34)*(.75+.4*s2);vec2 c0=vec2(cos(a),sin(a))*rr,v=normalize(c0)*(.75+.8*s)+vec2(0.,.55*s2);vec2 c=c0+v*(1.-pow(o1,2.))*.72-vec2(0.,1.15*u*u);
  float size=(i<9?.17:.14)*(.7+.6*s2)*mix(1.,.55,u);vec2 e=rot(s*6.28+u*(5.+7.*s2)*(s>.5?1.:-1.))*(p-c);e.x/=max(.25,abs(cos(u*9.*(.5+s)+s2*3.)));/* 뒤집히며 반짝 */
  float tri=max(e.y*.9+abs(e.x)*1.25,-e.y*1.5)-size;float m=smoothstep(.012,-.012,tri)*smoothstep(1.,.6,u);if(m<=0.&&tri>.08)continue;
  over(mix(tint*1.05,vec3(.93,1.,1.),clamp(.5+e.x/size*.6,0.,1.)),m*.78);add(hot*smoothstep(.03,0.,abs(tri))*.9*o1);}
 add(hot*exp(-r*r*4.)*1.1*pow(o1,6.));}
void main(){if(world.x<worldClip.x||world.x>worldClip.y||world.y<worldClip.z)discard;
 RUN();
 if(kind!=0&&kind!=2&&kind!=3)o*=smoothstep(0.,.16,min(edge.x,1.-edge.x))*smoothstep(0.,.12,edge.y)*(kind==5?1.:smoothstep(0.,.1,1.-edge.y));
 if(front){float see=smoothstep(.75,1.25,length((world-lead)/vec2(.52,.72)));o*=mix(kind>=12?.95:.38,1.,see)*(kind==1||kind==2?.9:1.);}
 frag=vec4(min(o.rgb,vec3(1.)),clamp(o.a,0.,1.));inkMask=vec4(0.,0.,0.,!front||kind>=12?0.:frag.a);/* 유리 방패는 비치므로 윤곽선을 안 지움 */}`;
 const UNIFORMS=['box','span','camera','center','objectScale','fieldRatio','widthRatio','worldClip','link','t','age','gone','seed','prog','round','dir','cell','tint','lead','front','stand'];
 // 앞쪽에도 그릴 것이 있는 필살기와 서 있는 깊이(-1 = 항상 맨 앞)
 const STAND={fire:.3,water:.48,poison:.3,gust:.42,shadow:.42,charge:.42,bolt:-1,cast:-1,smash:-1,guard:-1,whirl:-1,frozen:-1};
 const RUN=['warn','fire','water','ice','poison','bolt','gust','portal','hit','charge','burst','smash','guard','whirl','frozen'];
 // 셰이더 하나에 그 효과 함수만 남김(안 쓰는 함수가 많으면 준비가 오래 걸림)
 function source(kind){
  const head='#define kind '+kind+'\n#define RUN '+RUN[kind],code=FRAGMENT.replace('/*KIND*/',head);
  return code.replace(/^(?:void|float|vec[234]|mat2) (\w+)\([^)]*\)\{[\s\S]*?\}$(?=\n(?:void|float|vec|mat2|\/\*))/gm,(all,name)=>RUN.includes(name)&&name!==RUN[kind]?'':all);
 }
 function create(gl){
  const make=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);return s;};
  const vs=make(gl.VERTEX_SHADER,VERTEX),programs=new Map(),pending=new Map(),parallel=gl.getExtension('KHR_parallel_shader_compile');
  // V2267 C 사용자: 최종보스에서 버튼이 안 먹힘 → 필살기 7가지를 준비하느라 화면이 1초 넘게 멈추던 것. begin 으로 맡겨 두고 ready 가 되면 씀(결과를 바로 묻지 않아야 안 멈춤)
  function begin(name){if(programs.has(name)||pending.has(name))return;const fs=make(gl.FRAGMENT_SHADER,source(KIND[name])),program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);pending.set(name,{program,fs});gl.flush();}
  function ready(name){const p=pending.get(name);return !p||!parallel||gl.getProgramParameter(p.program,parallel.COMPLETION_STATUS_KHR);}
  function use(name){let p=programs.get(name);if(!p){begin(name);const {program,fs}=pending.get(name);pending.delete(name);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Snake skill '+name+' '+gl.getProgramInfoLog(program)+' '+gl.getShaderInfoLog(fs));gl.deleteShader(fs);p={program,u:Object.fromEntries(UNIFORMS.map(n=>[n,gl.getUniformLocation(program,n)]))};programs.set(name,p);}gl.useProgram(p.program);return p.u;}
  const vao=gl.createVertexArray(),vbo=gl.createBuffer();
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,1,1,0,0,1,1,0,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindVertexArray(null);
  let live=new Map(),run=null;
  // items: {key,kind,x,y,color,dir,prog,link,delay,round}. 목록에서 빠지면 OUT 초 동안 사라지는 동작을 이어서 그림
  function draw(s,items,time,v,front=false){
   if(run!==s){run=s;live=new Map();}
   const seen=new Set();
   for(const it of items){seen.add(it.key);const old=live.get(it.key);if(old&&old.goneAt==null)old.it=it;else live.set(it.key,{it,born:time+(it.delay||0),goneAt:null});}
   if(!live.size)return 0;
   const list=[];
   for(const [k,e] of live){if(!seen.has(k)){e.goneAt??=time;if(time-e.goneAt>=OUT[e.it.kind]||time<e.born){live.delete(k);continue;}}if(time>=e.born&&v.inView(e.it))if(!front||e.it.kind in STAND&&!e.it.low)list.push(e);}
   if(!list.length)return 0;
   const flat=k=>k==='warn'||k==='ice'||k==='hit'||k==='charge'||k==='cast'||k==='smash'||k==='guard'?0:1;list.sort((a,b)=>flat(a.it.kind)-flat(b.it.kind)||a.it.y-b.it.y);
   gl.bindVertexArray(vao);if(front)gl.enable(gl.DEPTH_TEST);else gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
   let u=null,now=null;const t=v.still?1:time%600;
   function setup(name){now=name;u=use(name);gl.uniform1i(u.front,front?1:0);gl.uniform2f(u.lead,v.lead?v.lead[0]:99,v.lead?v.lead[1]:99);gl.uniform2f(u.span,v.view.width,v.view.height);gl.uniform2f(u.camera,v.camera.x,v.camera.y);gl.uniform2fv(u.objectScale,v.objectScale);gl.uniform1f(u.fieldRatio,v.fieldRatio);gl.uniform1f(u.widthRatio,v.widthRatio);gl.uniform4fv(u.worldClip,v.worldClip);gl.uniform1f(u.t,t);}
   for(const {it,born,goneAt} of list){
    if(it.kind!==now)setup(it.kind);const c=it.color||[1,1,1],d=it.dir||[0,0],l=it.link||[0,0,0,0];
    gl.uniform1f(u.stand,front?STAND[it.kind]:0);gl.uniform4fv(u.box,!front&&BACK[it.kind]||BOX[it.kind]);gl.uniform2f(u.center,it.x-v.centerX,it.y-v.centerZ);gl.uniform2f(u.cell,it.x,it.y);
    gl.uniform1f(u.age,time-born);gl.uniform1f(u.gone,goneAt==null?0:Math.min(1,(time-goneAt)/OUT[it.kind]));gl.uniform1f(u.seed,((Math.round(it.x)*7.13+Math.round(it.y)*3.71)%10+10)%10/10+.05);
    gl.uniform1f(u.prog,it.prog||0);gl.uniform1f(u.round,+it.round||0);gl.uniform2f(u.dir,d[0],-d[1]);gl.uniform3f(u.tint,c[0],c[1],c[2]);gl.uniform4f(u.link,l[0],l[1],l[2],l[3]);
    gl.drawArrays(gl.TRIANGLES,0,6);
   }
   gl.disable(gl.BLEND);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);return list.length;
  }
  // 넓이 0 으로 한 번 그려 그래픽 장치가 미리 준비하게 함(플레이 중 처음 쓸 때 멈추지 않게)
  function warm(name){if(programs.has(name))return;const u=use(name);gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(vao);gl.uniform4f(u.box,0,0,0,0);gl.uniform2f(u.span,1,1);gl.drawArrays(gl.TRIANGLES,0,6);gl.bindVertexArray(null);gl.enable(gl.DEPTH_TEST);}
  return {draw,warm,begin,ready,dispose(){pending.forEach(p=>{gl.deleteShader(p.fs);gl.deleteProgram(p.program);});pending.clear();programs.forEach(p=>gl.deleteProgram(p.program));programs.clear();gl.deleteShader(vs);gl.deleteVertexArray(vao);gl.deleteBuffer(vbo);}};
 }
 MG.NeonSnakeSkillFx={create};
})(window);
