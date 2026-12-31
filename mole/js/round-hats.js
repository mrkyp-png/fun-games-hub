/* V2299 C 두더지팡 라운드 모자(hats-v2299.bin)를 다른 게임 두더지에게 씌우기 — 리듬팡 비치·네온이 같이 씀.
   모자 움직임 식은 clay-round1-local.js 의 hatMove 와 같아야 함(한쪽을 고치면 같이). 번호: 0 불꽃 1 프로펠러 2 선장 3 케이크 4 문어 5 마술사 6 팝콘 7 대왕 */
(function(root){'use strict';
const PACK='assets/round-hats/hats-v2299.bin',SPIN=11,loads=new Map();
function load(url=PACK){if(!loads.has(url))loads.set(url,fetch(url).then(r=>{if(!r.ok)throw Error('Hat '+r.status);return r.arrayBuffer();}).catch(()=>{loads.delete(url);return null;}));return loads.get(url);}
// 묶음에서 하나 읽기: 위치 int16/8192, 색은 제곱근으로 저장. runs = 몸체 / 튀는 조각(외곽선 없음) / 도는 날개
function read(b,id){
 const size=new DataView(b).getUint32(0,true),at=4+size,h=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,size)))[id],n=h.n/3,rgb=new Uint8Array(b,at+h.c,h.n),index=new Uint16Array(b,at+h.x,h.m),group=h.k&&new Uint8Array(b,at+h.g,n),part=pick=>h.k?Float32Array.from({length:n*4},(_,i)=>pick(h.k[group[i>>2]])[i&3]):null,first=h.s?.[0]??h.e??h.m,cut=(from,to)=>Uint32Array.from(index.subarray(from,to));
 return {positions:Float32Array.from(new Int16Array(b,at+h.p,h.n),v=>v/8192),normals:Float32Array.from(new Int8Array(b,at+h.q,h.n),v=>v/127),colors:Float32Array.from({length:n*4},(_,i)=>(i&3)===3?1:(rgb[(i>>2)*3+(i&3)]/255)**2),joints:part(v=>v.slice(0,4)),weights:part(v=>[v[4],0,0,0]),
  runs:[{indices:cut(0,first)},...(h.e?[{indices:cut(h.e,h.m),skipInk:true}]:[]),...(h.s?[{indices:cut(h.s[0],h.m),blades:h.s}]:[])]};
}
// 모자 자리(머리 뼈 기준) = 머리에서 가장 넓은 곳과 꼭대기
function fit(R,rig){
 const model=rig.model,g=model.json,node=g.nodes.find(n=>n.name==='Mole_Clay_Skin'),prim=g.meshes[node.mesh].primitives.find(p=>g.materials[p.material].name==='Head smooth tone'),q=R.accessor(model,prim.attributes.POSITION);let wide=0,top=0;for(let i=0;i<q.length;i+=3){if(q[i]>q[wide])wide=i;if(q[i+1]>q[top+1])top=i;}
 const sx=q[wide]/.28066,sy=(q[top+1]-q[wide+1])/.29773,skin=rig.skins[node.skin],k=skin.joints.findIndex(j=>g.nodes[j].name==='Head');
 return R.multiply(skin.inverseBind.subarray(k*16,k*16+16),R.multiply(R.transform({translation:[0,q[wide+1]-.64834*sy,q[wide+2]-.00998*sx],scale:[sx,sy,sx]}),R.transform({translation:[0,.80*(1-.89)-.075,0],scale:[.89,.89,.89]})));
}
function blade(R,s,time){const p=s.slice(1,4),x=s.slice(4),a=time*SPIN/2,z=Math.sin(a);return R.multiply(R.transform({translation:p,rotation:[x[0]*z,x[1]*z,x[2]*z,Math.cos(a)]}),R.transform({translation:p.map(v=>-v)}));}
const MOVE=`vec3 hatMove(vec3 q,inout vec3 n){float t=TIME,f=aJoints.w;vec3 c=aJoints.xyz;int k=int(aWeights.x+.5);
if(k==1){float h=max(0.,(q.y-.95)*2.),w=h*h;q+=vec3(w*(.05*sin(t*7.-q.y*8.)+.03*sin(t*13.-q.y*15.)),h*(.05*sin(t*9.+q.x*14.)+.03*sin(t*15.+q.z*17.)),w*.04*sin(t*6.-q.y*7.));}
else if(k==2){float u=min(fract(t*.75+f)/.7,1.),a=t*7.+f*20.,z=smoothstep(0.,.12,u)*(1.-smoothstep(.86,1.,u));vec3 d=q-c;d.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*d.xy;q=c+d*z+vec3(c.x*1.1*u,1.5*u*(1.-u)-.1*u,c.z*1.1*u);}
else if(k==3)q.y+=.022*max(0.,q.y-1.08)*4.*sin(t*11.+q.x*17.+q.z*13.);
else if(k==4){float a=6.2832*smoothstep(0.,.32,fract(t/2.8)),s=sin(a);vec3 d=q-c;mat2 r=mat2(cos(a),-s,s,cos(a));d.xz=r*d.xz;n.xz=r*n.xz;q=c+d+vec3(0.,0.,.08*abs(s));}
else if(k==5||k==6){float y=k==5?c.y:q.y,u=fract(t/1.4);if(k==5)q.y+=.1*max(0.,sin(u*9.))*(u<.35?1.:0.)+.05*max(0.,sin((u-.35)*14.))*(u>.35&&u<.575?1.:0.);q.x+=max(0.,y-.95)*.13*sin(t*4.5);}
else if(k==7){float b=t/1.2,i=floor(b),m=smoothstep(0.,.16,b-i);vec2 g=vec2(12.9898,78.233),e=mix(fract(sin((i-1.)*g)*43758.5),fract(sin(i*g)*43758.5),m)*2.-1.;q.xy+=e*vec2(.036,.032);}
else if(k==8){float u=fract(t/4.4),d=smoothstep(.58,.64,u)-smoothstep(.82,.87,u);q.x+=max(0.,q.y-1.42)*.3*sin(t*5.);q.y+=-.5*d+.03*abs(sin(t*5.))*(1.-d);}
else if(k==9){float a=t*1.5,z=max(0.,sin(6.2832*(t*.55+f)));vec3 d=q-c;d.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*d.xy;q=c+d*z;}
else if(k==10)q=c+(q-c)*(1.+.16*max(0.,sin(t*4.)));
return q;}`;
// V2324 C 사용자: 광장 모자도 움직이게 — 광장 셰이더는 자리가 없어 여기서 계산(꼭짓점 1,700개). 위 hatMove 의 7번(문어 눈동자)·8번(토끼)과 같은 식.
// hat = read() 결과, base = 광장 두더지에 맞춰 놓은 위치, scale = 모자 좌표 → 광장 좌표 배율
const step=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x);},rand=(i,s)=>{const v=Math.sin(i*s)*43758.5;return v-Math.floor(v);};
function sway(hat,base,scale,time,out){
 const t=time%1000,b=t/1.2,i=Math.floor(b),m=step(0,.16,b-i),ex=(rand(i-1,12.9898)*(1-m)+rand(i,12.9898)*m)*2-1,ey=(rand(i-1,78.233)*(1-m)+rand(i,78.233)*m)*2-1,u=t/4.4%1,d=step(.58,.64,u)-step(.82,.87,u),s=Math.sin(t*5);
 for(let v=0;v<base.length;v+=3){const k=hat.weights[v/3*4],y=hat.positions[v+1];let dx=0,dy=0;if(k===7){dx=ex*.036;dy=ey*.032;}else if(k===8){dx=Math.max(0,y-1.42)*.3*s;dy=-.5*d+.03*Math.abs(s)*(1-d);}out[v]=base[v]+dx*scale[0];out[v+1]=base[v+1]+dy*scale[1];out[v+2]=base[v+2];}
 return out;
}
(root.MoleGame=root.MoleGame||{}).RoundHats={load,read,fit,blade,sway,move:time=>MOVE.replace('TIME',time)};
})(window);
