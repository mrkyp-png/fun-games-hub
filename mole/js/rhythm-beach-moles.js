/* Four real 3D actors share one WebGL canvas and the existing beach audio clock. */
(function(root){'use strict';
const MG=root.MoleGame,R=root.StudioRig,AP=MG.MoleAppearances,FX=MG.RhythmBeachStunts;let modelPromise;
function load(){if(!modelPromise)modelPromise=fetch('assets/characters-v1692/mole-clay-v47-smile.glb').then(r=>{if(!r.ok)throw Error('Beach mole model '+r.status);return r.arrayBuffer()}).then(R.parseGLB).then(m=>AP.prepare(m)).catch(e=>{modelPromise=null;throw e});return modelPromise}
// V1849 C 사용자: 2번 가시머리 = 빨강, 3번 파마머리 = 파랑(네온 진입 화면 친구들과 같은 원색)
// V1851 C 사용자: 3번(파마머리)은 도복 대신 네온 기본 코스튬(검정 조끼·형광 테두리·금목걸이·반지) — 도복 전용 팔 자세 끔
const DOJO3=false;
// V2299 C 사용자: 왼쪽 1번·오른쪽 4번 조끼 = 네온 스네이크 주인공(선장) 의상: 흰 천·금테·견장(review/beach-hats/captain-vest.cjs). 옛 주황·세이프찬스 조끼로 돌리려면 false
// V2300 C 사용자: 파마머리(3번) 위에는 장식 8개 가운데 무작위(판마다) — 오리·꽃게·파라솔·아이스크림·수박·파인애플·갈매기·문어. 만드는 도구 review/beach-hats/toppers.py
const TOPPER_PACK='assets/rhythm/afro-toppers-v2300.bin',TOPPER_COUNT=8,TOPPER_SIZE=1.7,TOPPER_AT=[0,3.27,-.05];let topperPack=null;
const CAPTAIN_VESTS=true,VEST_PACK='assets/rhythm/captain-vest-v2299.bin';let vestPack=null;
function lensBlack(c,w){const out=new Float32Array(c);for(let i=0;i<out.length;i+=w){out[i]=.012;out[i+1]=.012;out[i+2]=.018;}return out;}
function vestPink(c,w){const out=new Float32Array(c);for(let i=0;i<out.length;i+=w)if(out[i]<.03&&out[i+1]<.03&&out[i+2]<.03){out[i]=1;out[i+1]=.30;out[i+2]=.60;}return out;} /* 검정(16161D) → 밝은 분홍 */
// V2299 C 사용자: 모히칸 두 마리(1번 검정·2번 빨강)는 두더지팡 라운드 모자 — 머리 모양은 그대로 두고 그 위에. 판을 시작할 때마다 다음 짝(한 바퀴 돌 때까지 안 겹침)
const HATS=MG.RoundHats,HAT_PAIRS=[[2,6],[5,3],[4,1],[3,2],[6,4],[1,5]]/* 0번 불꽃은 사용자가 뺌, 7번 대왕은 오른쪽 끝 두더지 것 */,BOSS_HAT=7/* 사용자: 우측 = 최종 보스 모자 */,HAT_UP=[.03,.03,0,.03],HAIR_CUT=2.36;let hatPack=null;
const BEACH_HAIR={spiky:[.80,.02,.02,1],curly:[.95,.80,.30,1]}; /* V1851 C 사용자: 3번 파마머리 파랑 → 금발 */
// V1849 C 사용자: 3번 도복 흰색 → 검정 도복 + 빨간 띠(글러브·소매끝 그대로)
const DOJO_SWAP=[[[.855,.761,.558],[.028,.028,.034]],[[.687,.584,.397],[.07,.07,.08]],[[.020,.019,.026],[.80,.03,.03]],[[.242,.037,.038],[.95,.72,.2]]];
function dojoBlack(c,w){const out=new Float32Array(c);for(let i=0;i<out.length;i+=w)for(const [from,to] of DOJO_SWAP)if(Math.abs(out[i]-from[0])<.01&&Math.abs(out[i+1]-from[1])<.01&&Math.abs(out[i+2]-from[2])<.01){out[i]=to[0];out[i+1]=to[1];out[i+2]=to[2];break;}return out;}
function create(stage){
 let ink=null,holeTextures=[];const inkBounds=new Float32Array(4);
 let canvas,gl,rig,parts=[],program,U,A,ready=false,loading=null,lost=false,geometry=null,lastHandError=0,permReady=false,windBoost=0,windStartAt=-9;
 const holeBase='assets/rhythm/beach-sand-hole-v1690/';
 function prepare(){if(ready&&!lost)return Promise.resolve(true);if(!loading)loading=Promise.all([load(),fetch(holeBase+'geometry.json').then(r=>{if(!r.ok)throw Error('Hole geometry '+r.status);return r.json()}),CAPTAIN_VESTS?null:AP.arcadeRepair(),AP.wornCostume('hold-time'),AP.wornCostume('double-hit'),CAPTAIN_VESTS?null:AP.wornCostume('safe-chance'),AP.wornCostume('base-vest-v1852'),fetch('assets/characters-v1727/mole-game-smile.glb').then(r=>r.ok?r.arrayBuffer():null).then(b=>b?R.parseGLB(b):null).catch(()=>null),AP.wornCostume('perm-hair-v1855').catch(()=>null),hatPack?hatPack:HATS.load().then(b=>hatPack=b),!CAPTAIN_VESTS||vestPack?null:HATS.load(VEST_PACK).then(b=>vestPack=b),AP.wornCostume('suit-tie-v1900').catch(()=>null),topperPack?topperPack:HATS.load(TOPPER_PACK).then(b=>topperPack=b)]).then(([model,data,costume,...others])=>{others.pop();const tie=others.pop();others.length-=2;const perm=others.pop(),surprise=others.pop(),glasses=others.pop();geometry=data;return initialize(model,costume,others,surprise,glasses,perm,tie)}).catch(e=>{loading=null;canvas?.remove();canvas=null;throw e});return loading}
 async function initialize(model,costume,others=[],surprise=null,glasses=null,perm=null,tie=null){
  if(canvas)canvas.remove();parts=[];
  canvas=document.createElement('canvas');canvas.className='rp-beach-moles-3d';canvas.setAttribute('aria-hidden','true');canvas.hidden=true;
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(e.target!==canvas)return;lost=true;ready=false;stop()});canvas.addEventListener('webglcontextrestored',e=>{if(e.target!==canvas)return;lost=false;loading=null;prepare().catch(console.error)}); /* V1894 C: 정리(dispose)한 옛 화면의 이벤트는 무시 */
  gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true});if(!gl)throw Error('WebGL2 is required for beach characters');rig=R.prepare(model);fingerAxes=knuckleAxes(rig);{const nodes=rig.model.json.nodes,h=nodes.findIndex(n=>n.name==='Head'),walk=k=>{headTree.push(k);for(const c of nodes[k].children||[])walk(c);};headTree=[];if(h>=0)walk(h);eyeBones=nodes.map((n,k)=>[k,n.name]).filter(([,n])=>/^Eye\.[LR]$/.test(n||''));browBones=nodes.map((n,k)=>/^Brow\.[LR]$/.test(n.name||'')?k:-1).filter(k=>k>=0);}armRestPose=restArms(rig);
  const joints=Math.max(...rig.skins.map(s=>s.joints.length));
  const vs=`#version 300 es
precision highp float;in vec3 aPosition,aNormal;in vec4 aColor,aJoints,aWeights;in float aHand;uniform mat4 uModel,uVP,uBones[${joints}];uniform bool uSkin;uniform vec4 uWind,uCloth,uHem;uniform vec2 uBrim;uniform float uClothT;out vec3 vNormal,vRest;out vec4 vColor;out float vHand;
${HATS.move('uBrim.x')}
void main(){vec3 P=aPosition,N=aNormal;if(uBrim.y<0.)P=hatMove(P,N);/* V2299 C 두더지팡 모자 움직임(clay-round1-local.js 와 같은 식) */if(uCloth.w>0.){bool cape=uCloth.w>1.5&&uCloth.w<2.5,hem=uCloth.w>2.5;float top=hem?uHem.x:cape?1.75:1.05,bot=hem?uHem.y:cape?.35:.25,w=pow(clamp((top-P.y)/(top-bot),0.,1.),1.3);if(cape)w*=smoothstep(.35,-.05,P.z);vec2 rad=normalize(P.xz-(hem?uHem.zw:vec2(0.,-.05))+vec2(1e-4));/* V1860 C 사용자: 1·4번 짧은 조끼 = 밑단(아래 0.4)만 흔들림 */float wave=sin(uClothT*3.2+P.y*4.+P.x*2.);vec3 L=vec3(1.,0.,cape?-.35:.15)*uCloth.x*(1.+.4*wave);if(!cape){float inw=dot(L.xz,rad);if(inw<0.)L.xz-=rad*inw;}/* V1864 C: 조끼 밑단이 몸 안쪽으로 밀려 파묻히지 않게 */P+=(L+vec3(0.,uCloth.y,0.)+vec3(rad.x,0.,rad.y)*uCloth.z)*w;}/* V1860 C 사용자: 망토·긴 조끼 출렁임 — 허리(망토는 어깨) 아래로 갈수록 크게, 바람(왼→오)에 펄럭, 점프 때 늦게 따라와 들렸다 내려앉음 */if(uWind.y>0.){float r=length(P-vec3(0.,2.25,-.10)),w=clamp((r-.85)/.45,0.,1.),t=uWind.x,g=1.,wave=sin(t*2.2-P.x*1.5+P.z*.8);w*=w*uWind.y;P+=vec3(1.,0.,.25)*(.30*g+.13*wave*g)*w+vec3(0.,-.015*g,0.)*w+(vec3(0.,uWind.z,0.)+normalize(P-vec3(0.,2.25,-.10))*uWind.w)*w*(.85+.3*sin(P.x*2.+P.z*1.5));}/* V1856 C 사용자: 꿈틀거림 → 흩날림 — 한 방향 바람(가끔 센 바람)으로 머리 전체가 물결처럼 쏠림. 박자를 넓게(곱슬 한 가닥은 같이 움직임), 위아래 들썩임 없앰, 뿌리 고정·끝일수록 크게 */mat4 s=mat4(1.);if(uSkin)s=aWeights.x*uBones[int(aJoints.x)]+aWeights.y*uBones[int(aJoints.y)]+aWeights.z*uBones[int(aJoints.z)]+aWeights.w*uBones[int(aJoints.w)];vec4 p=uModel*s*vec4(P,1.);vNormal=normalize(mat3(uModel)*mat3(s)*N);vColor=aColor;vRest=aPosition;vHand=aHand;gl_Position=uVP*p;}`;
  const fs=`#version 300 es
precision highp float;in vec3 vNormal,vRest;in vec4 vColor;in float vHand;uniform float uGlint;uniform vec4 uColor,uHoleRect;uniform sampler2D uHoleMask,uHoleFront;uniform float uFlash,uHandsOnRim,uHatShade;uniform bool uInk;layout(location=0) out vec4 frag;layout(location=1) out vec4 inkMask;void main(){vec2 uv=vec2((gl_FragCoord.x-uHoleRect.x)/uHoleRect.z,(uHoleRect.y-gl_FragCoord.y)/uHoleRect.w);if(uv.y>1.||uHatShade<0.&&vRest.y>-uHatShade)discard;/* 모자 안에 눌린 머리카락은 안 그림 */float cover=uv.y<0.?0.:texture(uHoleMask,clamp(uv,vec2(0.),vec2(1.))).a;float visibility=1.-cover*(1.-uHandsOnRim*step(.5,vHand));if(visibility<.001)discard;float d=max(dot(normalize(vNormal),normalize(vec3(-.4,.85,1.))),0.);vec3 base=uColor.rgb*vColor.rgb;base=mix(base,vec3(1.),uFlash);vec3 body=pow(max(base*(.42+.58*d),vec3(0.)),vec3(1./2.2));body*=1.-.45*max(uHatShade,0.)*smoothstep(2.30-.28*max(uHatShade,0.),2.30,vRest.y);/* V1864 C: 모자 뜰수록 그림자 작아지고 옅어짐 *//* V1854 C 사용자: 밀짚모자 챙 아래 얼굴 그림자(위로 갈수록 진하게) */vec4 front=texture(uHoleFront,clamp(uv,vec2(0.),vec2(1.)));vec3 sand=front.rgb/max(front.a,.00001);float la=uColor.a*vColor.a;if(vColor.a<.99&&uGlint>=0.){float u=vRest.x*.7+(vRest.y-2.2),gb=exp(-pow((u-mix(-.9,.9,uGlint))/.07,2.));body=mix(body,vec3(1.),gb*.9);la=max(la,gb*.9);}/* V1851 C 사용자: 2·3번 선글라스 점프할 때 빛줄기 */frag=vec4(mix(body,sand,1.-visibility),la);inkMask=vec4(float(uInk)*step(.5,visibility),0.,0.,la);/* V2202 C 사용자: 광장 두더지처럼 바깥 테두리 — 모래에 가려진 몸은 테두리 씨앗 아님 */}`;
  function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
  program=gl.createProgram();const shaders=[shader(gl.VERTEX_SHADER,vs),shader(gl.FRAGMENT_SHADER,fs)];for(const s of shaders)gl.attachShader(program,s);gl.linkProgram(program);for(const s of shaders)gl.deleteShader(s);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  try{ink=MG.MoleOutline?.createPass(gl,shader,false,true);}catch(e){console.warn('Beach mole outline unavailable',e);}
  U=Object.fromEntries(['Model','VP','Bones','Skin','Color','HoleRect','HoleMask','HoleFront','Flash','HandsOnRim','Glint','HatShade','Wind','Brim','Cloth','ClothT','Hem','Ink'].map(n=>[n,gl.getUniformLocation(program,'u'+(n==='Bones'?'Bones[0]':n))]));A=Object.fromEntries(['Position','Normal','Color','Joints','Weights','Hand'].map(n=>[n,gl.getAttribLocation(program,'a'+n)]));
  // V1860 C: 짧은 조끼 밑단 범위 = 가장 낮은 점부터 위로 0.4, 흔들림 중심 = 그 밑단 점들의 가운데
  function hemOf(P){let mn=1e9;for(let i=1;i<P.length;i+=3)mn=Math.min(mn,P[i]);const top=mn+.4;let cx=0,cz=0,n=0;for(let i=0;i<P.length;i+=3)if(P[i+1]<top){cx+=P[i];cz+=P[i+2];n++;}return new Float32Array([top,mn,n?cx/n:0,n?cz/n:0]);}
  function addPart(source,p,index,style,rigid=false,positions=null,recolor=null,jointMap=null,dropTri=null){
   const vao=gl.createVertexArray();gl.bindVertexArray(vao);const n=source.json.accessors[p.attributes.POSITION].count;
   attribute('Position',positions||R.accessor(source,p.attributes.POSITION),3);
   attribute('Normal',R.accessor(source,p.attributes.NORMAL),3);
   if(!rigid){
    let joints=R.accessor(source,p.attributes.JOINTS_0);if(jointMap)joints=Float32Array.from(joints,jointMap);const _jm=0,weights=R.accessor(source,p.attributes.WEIGHTS_0);
    attribute('Joints',joints,4);attribute('Weights',weights,4);
    const skin=rig.skins[model.json.nodes[index].skin],handFlags=new Float32Array(n);
    if(source!==model&&p.attributes._HAND!==undefined)handFlags.set(R.accessor(source,p.attributes._HAND)); // 도복 소매 끝(커프)만 손처럼 턱 앞에
    if(source===model)for(let v=0;v<n;v++)for(let k=0;k<4;k++)if(/^(Hand|Finger[123]|Thumb)\./.test(model.json.nodes[skin.joints[joints[v*4+k]]].name))handFlags[v]+=weights[v*4+k]; // 옷은 손 예외 없음(모래 턱 뒤로 가려짐)
    attribute('Hand',handFlags,1);
   }
   let colors=p.attributes.COLOR_0===undefined?new Float32Array(n*4).fill(1):R.accessor(source,p.attributes.COLOR_0);const colorSize=p.attributes.COLOR_0===undefined?4:source.json.accessors[p.attributes.COLOR_0].type==='VEC3'?3:4;
   if(recolor)colors=recolor(colors,colorSize);const material=source.json.materials?.[p.material]||{},colorBuffer=attribute('Color',colors,colorSize),variants={};
   if(material.name==='Head smooth tone')for(const id of AP.styles)variants[id]=attribute('Color',AP.vertexColors(source,p,id),colorSize);
   let indices=R.accessor(source,p.indices);if(dropTri){const keep=[];for(let q=0;q<indices.length;q+=3)if(!dropTri(indices[q])&&!dropTri(indices[q+1])&&!dropTri(indices[q+2]))keep.push(indices[q],indices[q+1],indices[q+2]);indices=keep;}const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(indices),gl.STATIC_DRAW);
   parts.push({vao,node:index,count:indices.length,style,material,colorBuffer,variants,colorSize,rigid,skipInk:MG.MoleOutline?.skipMesh(material.name||'',source.json.nodes[index]?.name||'')});
  }
  model.json.nodes.forEach((node,index)=>{
   const style=AP.hairStyle(node);
   if(node.mesh===undefined||(node.name!=='Mole_Clay_Skin'&&!style))return;
   for(const p of model.json.meshes[node.mesh].primitives){addPart(model,p,index,style);if(node.name!=='Mole_Clay_Skin')parts[parts.length-1].hair=true; // 머리카락 부품(색 바꾸기용)
    // V1844 C 사용자: 1번(주황 조끼) = 곧은 일자 눈썹 — 펴진 눈썹을 따로 만들어 1번만 그것으로 그림
    if(model.json.materials?.[p.material]?.name==='Eyebrow'){parts[parts.length-1].browNormal=true;addPart(model,p,index,style,false,AP.straightBrow(model,p));parts[parts.length-1].browFlat=true;}}
  });
  if(costume)for(const {joint,primitive} of AP.costumeParts(model,costume)){if(model.json.nodes[joint].name==='Head')continue;/* V2299 C 사용자: 1번 고글 벗김 */addPart(costume,primitive,joint,'mohawk',true);parts[parts.length-1].vest=model.json.nodes[joint].name==='Body';if(parts[parts.length-1].vest)parts[parts.length-1].hem=hemOf(R.accessor(costume,primitive.attributes.POSITION));} // V1842 C: 주황 조끼(몸통 부품)만 점프 때 올림
  // V1812 C 사용자: 2번 타임 키퍼, 3번 연타 도장 사범, 4번 세이프 찬스
  // 옷 점마다 두더지 몸 뼈 가중치(소매=팔, 이마띠=머리) → 두더지 몸과 같은 스킨으로 그림
  // V1814 C 사용자: 점프 = 두더지팡 놀란 눈(흰자위+눈동자 'Surprise' 부품, 머리 뼈에 고정)
  if(surprise){const head=model.json.nodes.findIndex(n=>n.name==='Head');surprise.json.nodes.forEach(n=>{if(!/^Surprise /.test(n.name||'')||n.mesh===undefined)return;for(const p of surprise.json.meshes[n.mesh].primitives){addPart(surprise,p,head,null,true);const part=parts[parts.length-1];part.surprise=true;part.local=R.transform({translation:n.translation||[0,0,0],rotation:n.rotation||[0,0,0,1],scale:n.scale||[1,1,1]});}});}
  const skinNode=model.json.nodes.findIndex(n=>n.name==='Mole_Clay_Skin');others.forEach((worn,k)=>{const vest=k!==1;if(vest&&worn)worn=AP.rigidWorn(model,worn);if(worn&&skinNode>=0)for(const {primitive} of R.instances(worn)){if(k===1&&!DOJO3)continue;addPart(worn,primitive,skinNode,AP.styles[k+1],false,null,k===1?dojoBlack:null,null);parts[parts.length-1].vest=vest;if(k===0)parts[parts.length-1].cape=true;if(k===2)parts[parts.length-1].hem=hemOf(R.accessor(worn,primitive.attributes.POSITION));}});
  // V1849 C 사용자: 2번 = 분홍 별, 3번 = 초록 동그라미 선글라스(네온 기본 코스튬 파일의 렌즈만, 머리 뼈 따라)
  if(glasses&&skinNode>=0){const jn=model.json.skins[model.json.nodes[skinNode].skin].joints.map(n=>model.json.nodes[n].name),bodyJ=jn.indexOf('Body'),toBody=v=>v>=jn.length?bodyJ:v; /* 옷자락·목걸이 전용 뼈(네온) → 비치는 몸통 */for(const {primitive} of R.instances(glasses))if(!primitive.extras?.glass&&!DOJO3){{const J0=R.accessor(glasses,primitive.attributes.JOINTS_0),W0=R.accessor(glasses,primitive.attributes.WEIGHTS_0),finger=new Set(jn.map((n,i)=>/^(Finger[123]|Thumb)\./.test(n)?i:-1).filter(i=>i>=0)),ring=v=>{let b=0;for(let q=1;q<4;q++)if(W0[v*4+q]>W0[v*4+b])b=q;return finger.has(J0[v*4+b]);};addPart(glasses,primitive,skinNode,AP.styles[2],false,null,vestPink,toBody,ring);parts[parts.length-1].skirt=true;}/* V1851 C 사용자: 비치는 반지 숨김 + 검정 조끼 → 밝은 분홍(테두리·단추 그대로) */parts[parts.length-1].vest=true;}}
  if(glasses&&skinNode>=0)for(const {primitive} of R.instances(glasses)){const g=primitive.extras?.glass;if(!['star','round','starRim','roundRim'].includes(g))continue;addPart(glasses,primitive,skinNode,AP.styles[g==='star'||g==='starRim'?1:2],false,null,g==='star'?lensBlack:null);if(g==='star'||g==='round')parts[parts.length-1].lens=true;/* 별 테두리 노랑·동그라미 테두리 검정(비치 전용 부품) *//* V1851 C 사용자: 비치 별 선글라스 = 검정(투명도 그대로) */} // V1844 C 사용자: 타임키퍼(목걸이)도 조끼와 같은 기준, 연타 도복(k=1)만 제외 // V1842 C: others = [홀드타임 망토, 연타 도복, 세이프찬스 조끼] — 조끼(세이프찬스)만 점프 때 올림
  if(CAPTAIN_VESTS&&vestPack){for(const [style,cloth] of [[AP.styles[0],[.018,.05,.24]],[AP.styles[3],null]]){const P=packParts(vestPack,0,'Body',{style,vest:true},cloth);parts[parts.length-1].hem=hemOf(P);}/* 사용자: 좌우 옷이 같음 → 왼쪽은 남색 천(금테·견장 그대로) */}
  // 사용자: 우측(4번) = 넥타이(리듬팡 네온 양복 두더지 것). 옷자락 전용 뼈는 몸통으로
  if(tie&&skinNode>=0){const jn=model.json.skins[model.json.nodes[skinNode].skin].joints,body=jn.findIndex(n=>model.json.nodes[n].name==='Body');for(const {primitive} of R.instances(tie)){addPart(tie,primitive,skinNode,AP.styles[3],false,null,null,v=>v>=jn.length?body:v);parts[parts.length-1].vest=true;}}
  hatFit=HATS.fit(R,rig);{const sk=rig.skins[model.json.nodes[skinNode].skin],k=sk.joints.findIndex(n=>model.json.nodes[n].name==='Head');headInverse=sk.inverseBind.subarray(k*16,k*16+16);}buildHats();
  // V1855 C 사용자: 3번 파마머리 새로(review/beach-hair 블렌더) — 옛 알갱이 머리(털모자 같음)는 3번에서 숨김
  permReady=!!(perm&&skinNode>=0);if(permReady)for(const {primitive} of R.instances(perm)){addPart(perm,primitive,skinNode,AP.styles[2],false);parts[parts.length-1].perm=true;}
  for(const [slot,file] of [[0,'hole-occlusion.png'],[1,'hole-front.png']]){
   const response=await fetch(holeBase+file);if(!response.ok)throw Error('Hole layer '+response.status);
   const bitmap=await createImageBitmap(await response.blob(),{colorSpaceConversion:'none',premultiplyAlpha:slot===1?'premultiply':'none'}),texture=holeTextures[slot]=gl.createTexture();
   gl.activeTexture(gl.TEXTURE0+slot);gl.bindTexture(gl.TEXTURE_2D,texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,bitmap);bitmap.close();
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  }
  gl.useProgram(program);gl.uniform1i(U.HoleMask,0);gl.uniform1i(U.HoleFront,1);
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);stage.classList.add('rp-use-3d');ready=true;return true;
 }
 function attribute(name,data,width){const loc=A[name];if(loc<0)return null;const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,width,gl.FLOAT,false,0,0);return b}
 let topper=Math.floor(Math.random()*TOPPER_COUNT),headInverse=null,hatTurn=Math.floor(Math.random()*HAT_PAIRS.length),hatPair=HAT_PAIRS[hatTurn%HAT_PAIRS.length],hatFit=null;
 function nextHats(){topper=(topper+1+Math.floor(Math.random()*(TOPPER_COUNT-1)))%TOPPER_COUNT;/* 바로 앞 판과는 다르게 */hatPair=HAT_PAIRS[hatTurn++%HAT_PAIRS.length];if(ready)buildHats();}
 function buildHats(){
  for(const p of parts)if(p.roundHat){gl.deleteVertexArray(p.vao);p.buffers.forEach(b=>gl.deleteBuffer(b));}parts=parts.filter(p=>!p.roundHat);if(!hatPack||!hatFit)return;
  [...hatPair,null,BOSS_HAT].forEach((id,mole)=>id!==null&&packParts(hatPack,id,'Head',{style:AP.styles[mole],roundHat:true}));
  if(topperPack)packParts(topperPack,topper,'Head',{style:AP.styles[2],roundHat:true});
 }
 // 라운드 모자·선장 조끼 묶음(위치 int16/8192·색 제곱) → 머리나 몸통 뼈에 붙는 부품
 function packParts(b,id,bone,extra,cloth=null){
  const h=HATS.read(b,id);if(cloth)for(let i=0;i<h.colors.length;i+=4)if(h.colors[i+2]>.6)h.colors.set(cloth,i); // 흰 천 색 바꾸기
  const node=rig.model.json.nodes.findIndex(x=>x.name===bone);
  for(const {indices,...more} of h.runs){const vao=gl.createVertexArray();gl.bindVertexArray(vao);const buffers=[attribute('Position',h.positions,3),attribute('Normal',h.normals,3)];if(h.joints)buffers.push(attribute('Joints',h.joints,4),attribute('Weights',h.weights,4));const colorBuffer=attribute('Color',h.colors,4),ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);buffers.push(colorBuffer,ib);parts.push({vao,buffers,node,count:indices.length,material:{},colorBuffer,variants:{},colorSize:4,rigid:true,plain:true,moves:!!h.joints,...extra,...more});}
  return h.positions;
 }
 let headTree=[],eyeBones=[],browBones=[],beat={bpm:83,first:.232,beats:null};
 // V1813 C: 곡 박자(rhythm.js 가 곡 시작 때 setBeat)로 끄덕임 세기 0~1
 function setBeat(song){beat={bpm:Number(song&&song.bpm)||83,first:Number.isFinite(song&&song.firstBeat)?song.firstBeat:.232,beats:song&&Array.isArray(song.beats)?song.beats:null};}
 function beatPulse(t){let at;if(beat.beats&&beat.beats.length){let lo=0,hi=beat.beats.length-1;if(t<beat.beats[0])return 0;while(lo<hi){const m=(lo+hi+1)>>1;if(beat.beats[m]<=t)lo=m;else hi=m-1;}at=beat.beats[lo];}else{const p=60/beat.bpm;if(t<beat.first)return 0;at=beat.first+Math.floor((t-beat.first)/p)*p;}const d=t-at;return d<.09?d/.09:Math.exp(-(d-.09)/.14);}
 let BACK=1.0,SIDE_LIFT=0;
 let MIDDLE_LEN=1.3,ARM_LIFT=-.52,FINGER_DOWN=.35,fingerAxes=new Map(),armRestPose=null;
 function restArms(rig){const nodes=rig.model.json.nodes,sk=rig.skins[0],rest=n=>{const j=sk.joints.indexOf(n);return j<0?null:R.inverse(sk.inverseBind.subarray(j*16,j*16+16));},body=nodes.findIndex(n=>n.name==='Body'),bi=R.inverse(rest(body)),out=new Map();nodes.forEach((n,k)=>{if(/^(UpperArm|Forearm|Hand|Finger[123]|Thumb)\.[LR]$/.test(n.name||'')){const m=rest(k);if(m)out.set(k,R.multiply(bi,m));}});return out;}
 // 손가락 굽힘 축 = 손가락 1~3이 나란한 손마디 줄(기본 자세) → 손가락 뼈 자기 좌표로 바꿔 둠. 손 위치는 그대로.
 function knuckleAxes(rig){const nodes=rig.model.json.nodes,sk=rig.skins[0],out=new Map(),rest=name=>{const node=nodes.findIndex(n=>n.name===name),j=sk.joints.indexOf(node);return j<0?null:{node,m:R.inverse(sk.inverseBind.subarray(j*16,j*16+16))};};
  for(const side of ['L','R']){const a=rest('Finger1.'+side),c=rest('Finger3.'+side);if(!a||!c)continue;let d=[c.m[12]-a.m[12],c.m[13]-a.m[13],c.m[14]-a.m[14]];const l=Math.hypot(...d);d=d.map(v=>v/l);
   for(const k of [1,2,3]){const f=rest('Finger'+k+'.'+side);if(!f)continue;const m=f.m,sx=Math.hypot(m[0],m[1],m[2]),sy=Math.hypot(m[4],m[5],m[6]),sz=Math.hypot(m[8],m[9],m[10]),loc=[(m[0]*d[0]+m[1]*d[1]+m[2]*d[2])/sx,(m[4]*d[0]+m[5]*d[1]+m[6]*d[2])/sy,(m[8]*d[0]+m[9]*d[1]+m[10]*d[2])/sz],ll=Math.hypot(...loc);out.set(f.node,loc.map(v=>v/ll));}}
  return out;}
 // V1855 C 사용자: 파마 점프 — 오를 때 곱슬이 늦게 따라와 아래로 눌림, 꼭대기에서 붕 부풀고, 떨어질 땐 위로 날렸다가 착지 순간 털썩 내려앉아 두어 번 출렁임. [위아래 이동, 바깥 부풂]
 function permBounce(dt,D){if(!(dt>=0))return [0,0];const q=dt/D;if(q<.35)return [-.10*Math.sin(Math.PI*q/.35),0];if(q<.6){const k=Math.sin(Math.PI*(q-.35)/.25);return [.05*k,.05*k];}if(q<1)return [.10*Math.sin(Math.PI*(q-.6)/.4),.02];const u=dt-D;if(u>.5)return [0,0];return [-.09*Math.exp(-6*u)*Math.cos(17*u),0];}
 // V2338 C 사용자: 두더지 그림자 — 노멀(밤바다)은 앞쪽, 이지·하드(낮)는 뒤쪽. 방금 그린 두더지 모습을 모래에 눕혀 어둡게
 // 휴대폰 점 수에 맞춰 그리고(작게 그리면 가장자리가 계단처럼 깨짐) 네 번 살짝 어긋나게 겹쳐 가장자리만 부드럽게
 let castCanvas=null,castCtx=null,castNight=null;
 function castShadow(layout){
  const night=!!canvas.closest('.is-night'),host=canvas.parentNode;
  if(!castCanvas){castCanvas=document.createElement('canvas');castCanvas.className='rp-mole-cast';castCanvas.setAttribute('aria-hidden','true');castCtx=castCanvas.getContext('2d');}
  if(castCanvas.parentNode!==host||castNight!==night){if(night)host.append(castCanvas);else host.prepend(castCanvas);castCanvas.classList.toggle('is-back',!night);castCanvas.width=0;castNight=night;}
  castCanvas.hidden=false;
  const k=Math.min(root.devicePixelRatio||1,2),w=Math.round(layout.W*k),h=Math.round(layout.H*k),full=h+Math.round(layout.W*.22*k)/* 무대는 구멍 바로 밑에서 끝나므로 아래로 더 길게 */,c=castCtx,r=layout.holeRects[0],y0=(r.y+r.h*(night?.66:.56))*k;
  const flat=night?-.40:.27,lean=night?.16:.42/* 빛이 오른쪽 → 그림자는 왼쪽으로 */,reach=layout.W*(night?.20:.095)*k/* 낮은 짧게: 바다까지 가지 않고 모래에서 끝남(사용자) */,top=night?y0:y0-reach;
  if(castCanvas.width!==w||castCanvas.height!==full){castCanvas.width=w;castCanvas.height=full;castCanvas.style.height=full/k+'px';}
  c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='source-over';c.clearRect(0,top-2,w,reach+4);
  c.save();c.beginPath();c.rect(0,top,w,reach);c.clip();c.globalCompositeOperation='lighter';c.globalAlpha=.25;
  for(const [ox,oy] of [[-1,-.5],[1,-.5],[-1,.7],[1,.7]]){c.setTransform(1,0,lean,flat,-lean*y0+ox*k,y0*(1-flat)+oy*k);c.drawImage(canvas,0,0,canvas.width,canvas.height*y0/h,0,0,w,y0);}
  c.globalAlpha=1;c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='source-in';
  const tone=night?'20,14,52':'96,52,14',g=c.createLinearGradient(0,y0,0,night?y0+reach:y0-reach);g.addColorStop(0,'rgba('+tone+(night?',.36)':',.46)'));g.addColorStop(night?.55:.7,'rgba('+tone+(night?',.24)':',.40)'));g.addColorStop(1,'rgba('+tone+',0)');c.fillStyle=g;c.fillRect(0,top,w,reach);c.restore();
 }
 function render(time,layout,heads,moles,jumpDuration=.42){
  if(!ready||lost||document.hidden)return;
  lastHandError=0;
  const host=stage.querySelector('[data-rp-lanes]');if(canvas.parentNode!==host)host.prepend(canvas);canvas.hidden=false;stage.classList.add('rp-3d-ready');
  const w=Math.max(1,Math.round(layout.W)),h=Math.max(1,Math.round(layout.H)),dpr=Math.min(root.devicePixelRatio||1,2.2)/* V2299 C 사용자: 전체 선명도 개선 1.6→2.2배. V1850 C 사용자: 비치 두더지 흐림 → 선명도 1.25→1.6배(폰 FPS 보고 2배 검토) */,pw=Math.round(w*dpr),ph=Math.round(h*dpr);
  if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph}
  /* V2202 C 사용자: 비치 두더지 테두리 = 테두리 공용 화면에 그린 뒤 바깥 둘레 선(광장 두더지 방식). 테두리 합치기가 구멍 그림 연결을 풀어서 매번 다시 연결 */
  const inkTarget=ink?.prepare(pw,ph);gl.bindFramebuffer(gl.FRAMEBUFFER,inkTarget||null);holeTextures.forEach((t,k)=>{gl.activeTexture(gl.TEXTURE0+k);gl.bindTexture(gl.TEXTURE_2D,t);});gl.activeTexture(gl.TEXTURE0);
  gl.viewport(0,0,pw,ph);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);
  const vp=R.identity();vp[0]=2/w;vp[5]=2/h;vp[10]=-1/1000;vp[12]=-1;vp[13]=-1;gl.uniformMatrix4fv(U.VP,false,vp);
  const nodes=rig.model.json.nodes,headNode=nodes.findIndex(n=>n.name==='Head'),bodyNode=nodes.findIndex(n=>n.name==='Body'),rimWorlds=R.pose(rig,'RimIdle',Math.max(0,time),true),rimBodyInverse=R.inverse(rimWorlds[bodyNode]);
  for(let i=0;i<4;i++){
   const id=AP.styles[i],state=moles[i],dt=time-state.jumpAt,hurt=time-state.hurtAt,jumping=dt>=0&&dt<jumpDuration;
   const clip=hurt>=0&&hurt<.45?'PainHit':jumping?'Jump':'Idle',duration=rig.animations.find(a=>a.name===clip)?.duration||1,clipTime=clip==='Jump'?dt/jumpDuration*duration:clip==='PainHit'?hurt+.22:Math.max(0,time);
   // V1813 C 사용자: 대기 표정 — 웃는 눈(^^) 사이사이 뜬 눈+깜빡임, 점프는 놀란 눈(크게 뜬 눈+눈썹 올림)
   const cyc=((time+i*2.3)%9+9)%9,openEyes=clip==='PainHit'||jumping||(clip==='Idle'&&cyc>6);
   const worlds=AP.pose(rig,clip,clipTime,clip==='Idle',AP.face(rig,openEyes),Math.max(0,time),id),head=heads[i].h||heads[i],scale=head.r/.80,anchor=R.point(worlds[headNode],[0,.57,0]),rect=layout.holeRects[i],bodyDelta=R.multiply(worlds[bodyNode],rimBodyInverse);
   // V1813 C 사용자: 대기 중에도 머리카락이 바닷바람에 좌우로 흔들림(점프 흔들림에 더함, 두더지마다 박자 다르게)
   // V1856 C 사용자: 비치 바람은 전부 왼쪽 → 오른쪽(머리카락이 오른쪽으로 쏠렸다 덜 쏠렸다, 센 바람이 왼쪽 두더지부터 오른쪽으로 지나감). sway 음수 = 화면 오른쪽
   const windR=(.6+.4*Math.sin(time*.37-i*.5))*(.55+.45*Math.sin(time*2.3-i*.7)+.12*Math.sin(time*5.1-i))*(1+1.6*windBoost); /* V1857 C 사용자: 센 바람 구간(노트 많은 곳)에서 크게 */
   {const m=FX.hairMotion(time,state.jumpAt,jumpDuration,id);
    const miss=time-state.hurtAt,mess=miss>0&&miss<1.4?Math.sin(Math.PI*miss/1.4):0;m.sway=(m.sway||0)-.45*windR+.35*mess*Math.sin(time*17+i); /* V1857 C 사용자: 놓치면 머리카락 흐트러짐 */m.bend=(m.bend||0)+.08*windR; /* V1857 C 사용자: 너무 안 휘날림 → 약 2배 */const wind=windR;if(id==='curly'){m.wigLift=Math.max(m.wigLift||0,.001);m.wigRoll=(m.wigRoll||0)+.05*wind;}
    FX.hair(rig,worlds,id,m);}
   const stunt=clip==='PainHit'?{active:false}:FX.sample(state,time);
   const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)},rest=stunt.active?0:jumping?1-smooth(Math.min(dt,jumpDuration-dt)/(jumpDuration/7)):1,armRest=rest,/* V1815 C 사용자: 무기에 맞아도(PainHit) 손은 구멍 턱에 그대로 — 모래 뒤로 숨으면 화면 깨진 것 같음 */offsets={};
   for(const side of ['L','R']){const hand=R.multiply(bodyDelta,rimWorlds[nodes.findIndex(n=>n.name==='Hand.'+side)]),x=head.x+scale*(hand[12]-anchor[0]),u=Math.max(0,Math.min(geometry.width-1,(x-rect.x)/rect.w*(geometry.width-1))),lo=Math.floor(u),hi=Math.min(geometry.width-1,lo+1),f=u-lo,edge=geometry.frontCurvePixels[lo]*(1-f)+geometry.frontCurvePixels[hi]*f,target=rect.y+edge/geometry.height*rect.h-scale*.04;offsets[side]=target-(head.y+scale*(anchor[1]-hand[13]));}
   const offset=(offsets.L+offsets.R)/2;
   nodes.forEach((n,k)=>{const match=/^(UpperArm|Forearm|Hand|Finger[123]|Thumb)\.([LR])$/.exec(n.name||'');if(!match||armRest<=0)return;const rim=R.multiply(bodyDelta,rimWorlds[k]);rim[13]-=(offsets[match[2]]-offset)/scale;worlds[k]=new Float32Array(worlds[k].map((v,c)=>v+(rim[c]-v)*armRest));});
   // V1812 C 사용자: 3번(도복) 두더지는 팔 뼈만 기본 자세(몸통 기준)로 → 손이 권투 글러브 안
   const dojoPick=Math.floor(state.jumpAt*997)%2,dojoJump=clip==='Jump'?1-rest:0,dojoLift=dojoPick===0?ARM_LIFT+(SIDE_LIFT-ARM_LIFT)*dojoJump:ARM_LIFT; // V1814 C 사용자: 도장 점프 ① 팔 옆으로 올리기(인벤토리 그림) ② 글러브 뒤로 빼기
   if(DOJO3&&i===2&&armRestPose)for(const [k,m0] of armRestPose){const sd=nodes[k].name.slice(-1),sh=armRestPose.get(nodes.findIndex(n=>n.name==='UpperArm.'+sd)),p=[sh[12],sh[13],sh[14]],a=(sd==='L'?-1:1)*dojoLift,lift=R.multiply(R.multiply(R.transform({translation:p}),R.transform({rotation:[0,Math.sin(a/2),0,Math.cos(a/2)]})),R.transform({translation:p.map(v=>-v)})),m=R.multiply(lift,m0);worlds[k]=/^(Hand|Finger[123]|Thumb)\./.test(nodes[k].name)?R.multiply(R.multiply(worlds[bodyNode],m),R.transform({scale:[0,0,0]})):R.multiply(worlds[bodyNode],m);} // 사용자: 손 없어도 됨(글러브가 대신), 인벤토리 그림처럼 팔 옆으로 들어 글러브가 모래 위
   if(DOJO3&&i===2&&armRestPose&&dojoPick===1&&dojoJump>0){const back=dojoJump*BACK;for(const sd of ['L','R']){const sh=armRestPose.get(nodes.findIndex(n=>n.name==='UpperArm.'+sd)),p=R.point(worlds[bodyNode],[sh[12],sh[13],sh[14]]),m=R.multiply(R.multiply(R.transform({translation:p}),R.transform({rotation:[Math.sin(back/2),0,0,Math.cos(back/2)]})),R.transform({translation:p.map(v=>-v)}));for(const k of armRestPose.keys())if(nodes[k].name.slice(-1)===sd)worlds[k]=R.multiply(m,worlds[k]);}}
   // V1812 C 사용자: 손가락이 조금 들려 보임 → 손가락 뼈만 아래로 살짝 굽힘(턱 잡은 자세일 때)
   if(armRest>0&&(!DOJO3||i!==2))for(const [k,ax] of fingerAxes){const s=Math.sin(FINGER_DOWN*armRest/2);worlds[k]=R.multiply(worlds[k],R.transform({rotation:[ax[0]*s,ax[1]*s,ax[2]*s,Math.cos(FINGER_DOWN*armRest/2)]}));}
   // V1812 C 사용자: 가운데 손가락(Finger2)이 짧음 → 길이 방향(뼈 Y)으로 늘림
   if(!DOJO3||i!==2)nodes.forEach((n,k)=>{if(/^Finger2\.[LR]$/.test(n.name||''))worlds[k]=R.multiply(worlds[k],R.transform({scale:[1,MIDDLE_LEN,1]}));});
   // V1813 C 사용자: 대기 중 생동감 — 박자 끄덕임 + 숨쉬기 + 두리번(머리와 그 아래 뼈만, 손은 턱 그대로)
   if(clip!=='PainHit'){
    const idleW=clip==='Idle'&&!stunt.active?1:0,bp=beatPulse(time),nod=idleW*(.07*bp*(i%2?.8:1)),look=idleW*(.16*Math.sin(time*.45+i*1.9)+.08*Math.sin(time*1.1+i));
    const hp=R.point(worlds[headNode],[0,0,0]),about=r=>R.multiply(R.multiply(R.transform({translation:hp}),R.transform({rotation:r})),R.transform({translation:hp.map(v=>-v)}));
    const turn=R.multiply(about([0,Math.sin(look/2),0,Math.cos(look/2)]),about([Math.sin(nod/2),0,0,Math.cos(nod/2)]));
    if(nod||look)for(const k of headTree)worlds[k]=R.multiply(turn,worlds[k]);
    if(idleW){const br=1+.018*Math.sin(time*2.2+i*1.3);worlds[bodyNode]=R.multiply(worlds[bodyNode],R.transform({scale:[br,1+(br-1)*.5,br]}));}
   }
   if(openEyes&&clip!=='PainHit'){
    const surprise=jumping?1:0,blinkT=((time+i*1.7)%3+3)%3,blink=!jumping&&blinkT<.12?.12:1;
    if(!surprise)for(const [k,n] of eyeBones)worlds[k]=R.multiply(worlds[k],R.transform({scale:[1,blink,1]}));
    if(surprise)for(const k of browBones)worlds[k]=R.multiply(R.transform({translation:[0,.07,0]}),worlds[k]);
   }
   const baseInstance=R.transform({translation:[head.x-scale*anchor[0],h-head.y-scale*anchor[1]-offset*rest,-scale*anchor[2]],scale:[scale,scale,scale]}),instance0=FX.turn(baseInstance,R.point(worlds[bodyNode],[0,.2,0]),stunt),tilt=(()=>{const u=time-state.hurtAt-.45;if(!(u>0&&u<1.1))return 0;return .08*Math.sin(Math.PI*u/1.1)*Math.sin(u*14); /* V1859 C 사용자: 갸우뚱은 좌우로 약하게 */})(),instance=tilt?R.multiply(instance0,R.multiply(R.transform({translation:[0,1.3,0],rotation:[0,0,Math.sin(tilt/2),Math.cos(tilt/2)]}),R.transform({translation:[0,-1.3,0]}))):instance0; /* V1857 C 사용자: 놓친 뒤 고개 갸웃 */
   if(armRest>.999)for(const side of ['L','R']){const hand=worlds[nodes.findIndex(n=>n.name==='Hand.'+side)],point=R.point(instance,Array.from(hand.slice(12,15))),u=Math.max(0,Math.min(geometry.width-1,(point[0]-rect.x)/rect.w*(geometry.width-1))),lo=Math.floor(u),hi=Math.min(geometry.width-1,lo+1),f=u-lo,target=rect.y+(geometry.frontCurvePixels[lo]*(1-f)+geometry.frontCurvePixels[hi]*f)/geometry.height*rect.h-scale*.04;lastHandError=Math.max(lastHandError,Math.abs((h-point[1])-target));}
   gl.enable(gl.SCISSOR_TEST);{const pad=Math.round(pw*.03);/* 사용자: 옆 칸으로 살짝 넘어간 손이 칼로 자른 듯 잘리지 않게 네 마리 모두 */gl.scissor(Math.round(i*pw/4)-pad,0,Math.ceil(pw/4)+pad*2,ph);}gl.uniform4fv(U.HoleRect,[rect.x*pw/layout.W,(layout.H-rect.y)*ph/layout.H,rect.w*pw/layout.W,rect.h*ph/layout.H]);gl.uniform1f(U.HandsOnRim,armRest);gl.uniform1f(U.Glint,jumping&&(i===1||i===2)&&dt>=.05&&dt<=.05+jumpDuration*.75?(dt-.05)/(jumpDuration*.75):-1);gl.uniform1f(U.Flash,clip==='PainHit'?Math.max(0,1-hurt/.15)*.25:0);
   AP.browShape(rig,worlds,i===3?'angry':null); // V1844 C 사용자: 4번 세이프찬스 = 화난 눈썹(1번 일자 눈썹은 펴진 눈썹 부품)
   const worldsBase=worlds,vestWorlds=jumping?AP.vestLift(rig,worlds,clip).worlds:worlds; // V1842 C 사용자: 광장 조끼 기준 — 점프 때 팔꿈치 높이 따라 조끼만 위로
   // V1854 C 사용자: 4번 밀짚모자 — 점프하면 머리에서 붕 떠(살짝 기울며) 늦게 내려와 다시 얹힘(얹힐 때 살짝 눌림). 뜬 동안만 한 가닥 머리카락 보임
   const permJump=i===2&&permReady?permBounce(dt,jumpDuration).map(v=>v*1.8):[0,0];/* V1860 C 사용자: 파마 흔들림이 작음 → 바람 약 1.9배, 점프 1.8배, 맞았을 때 출렁임 추가 */if(i===2&&permReady){const u=time-state.hurtAt;if(u>=0&&u<.9){const e=Math.exp(-4.5*u);permJump[0]+=.16*e*Math.sin(u*32);permJump[1]+=.07*e*Math.abs(Math.sin(u*22));}}let hatLift=0;
   let roundM=null,hairCut=0;if(i===2&&headInverse){/* 머리카락 꼭대기에 얹혀 바람·점프·맞을 때 파마와 같이 흔들리고, 점프하면 톡 떠오름 */const q=jumping?Math.max(0,Math.min(1,(dt/jumpDuration-.1)/.9)):0,k=Math.sin(Math.PI*q),a=(-.10*windR+.22*k+permJump[0]*.8)/2,sy=1+permJump[1]*1.2;
    roundM=R.multiply(worlds[headNode],R.multiply(headInverse,R.transform({translation:[TOPPER_AT[0]+.10*windR,TOPPER_AT[1]+.45*k+permJump[0]*.55,TOPPER_AT[2]],rotation:[0,0,Math.sin(a),Math.cos(a)],scale:[TOPPER_SIZE,TOPPER_SIZE*sy,TOPPER_SIZE]})));}
   if(i!==2&&hatFit&&hatPack){const fly=i===3&&windBoost>.5?(time-windStartAt)/2.6:-1,flying=fly>0&&fly<1,q=jumping?Math.max(0,Math.min(1,(dt/jumpDuration-.08)/.92)):0,k=hatLift=Math.sin(Math.PI*(flying?fly:q)),a=flying?-1.2*k:(i===1?.16:-.16)*k/2-.02*windR,sy=!flying&&q>.85?1-.12*Math.sin(Math.PI*(q-.85)/.15):1,c=[0,.95,0];
    roundM=R.multiply(R.multiply(worlds[headNode],hatFit),R.multiply(R.transform({translation:[c[0]+(flying?.19*k:0),c[1]+HAT_UP[i]+(flying?.66:.42)*k,0],rotation:[0,0,Math.sin(a),Math.cos(a)],scale:[1,sy,1]}),R.transform({translation:c.map(v=>-v)})));hairCut=HAIR_CUT+k*.9;} // 점프하면 모자가 떴다 얹힘. V1857 C 사용자: 센 바람에는 4번 모자가 오른쪽으로 날아갔다 돌아옴
   for(const part of parts){if(part.style&&part.style!==id)continue;if(part.browFlat&&i!==0||part.browNormal&&i===0)continue;if(i===2&&part.hair&&permReady)continue;const worlds=part.vest?vestWorlds:worldsBase;if(part.surprise!==undefined&&part.surprise!==jumping)continue;if(jumping&&/^(Eye espresso|Clay squeezed eyes)$/.test(part.material.name||''))continue;if((!DOJO3&&i===2||CAPTAIN_VESTS&&(i===0||i===3))&&part.material.name==='Armpit cocoa fur')continue;/* 3번 네온 조끼: 겨드랑이 털 숨김(네온과 같게) */gl.uniform1i(U.Ink,!!inkTarget&&!part.skipInk&&!part.lens);gl.bindVertexArray(part.vao);const b=part.variants[id]||part.colorBuffer;gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.vertexAttribPointer(A.Color,part.colorSize,gl.FLOAT,false,0,0);
    gl.uniform4fv(U.Color,part.plain?[1,1,1,1]:part.hair&&BEACH_HAIR[id]?BEACH_HAIR[id]:AP.materialColor(part.material,id));let hatAt=roundM;if(part.blades)hatAt=R.multiply(roundM,HATS.blade(R,part.blades,time));gl.uniformMatrix4fv(U.Model,false,part.roundHat?R.multiply(instance,hatAt):part.local?R.multiply(instance,R.multiply(worlds[part.node],part.local)):R.multiply(instance,worlds[part.node]));
    {const mode=part.cape?2:part.skirt?1:part.hem?3:0;if(part.hem)gl.uniform4fv(U.Hem,part.hem);const jb=mode?permBounce(dt,jumpDuration):[0,0],hu=time-state.hurtAt,hj=mode&&hu>=0&&hu<.8?Math.exp(-4.5*hu)*Math.sin(hu*28):0;gl.uniform4f(U.Cloth,mode?(mode===2?.16:.09)*windR+.05*hj:0,jb[0]*.8,jb[1]*1.3,mode);gl.uniform1f(U.ClothT,time+i);}gl.uniform2f(U.Brim,part.moves?1+time+i*1.7:0,part.moves?-1:0);gl.uniform4f(U.Wind,part.perm?time:0,part.perm?.35+.9*windR:0,part.perm?permJump[0]:0,part.perm?permJump[1]:0);gl.uniform1f(U.HatShade,part.hair&&hairCut?-hairCut:i===3&&hairCut&&!part.rigid?1-hatLift:0);gl.uniform1i(U.Skin,!part.rigid);if(!part.rigid)gl.uniformMatrix4fv(U.Bones,false,R.palette(rig,worlds,part.node));if(part.lens){gl.enable(gl.CULL_FACE);gl.depthMask(false);}/* V1852 C 사용자: 렌즈 투명도 고르게 — 납작한 렌즈의 뒷면이 겹쳐 그려져 진해지던 것 막음 */gl.drawElements(gl.TRIANGLES,part.count,gl.UNSIGNED_INT,0);if(part.lens){gl.disable(gl.CULL_FACE);gl.depthMask(true);};
   }
  }
  gl.disable(gl.SCISSOR_TEST);
  if(inkTarget){inkBounds[2]=pw;inkBounds[3]=ph;ink.present(null,inkBounds,1,1,1.55*dpr);}
  castShadow(layout);
 }
 function stop(){if(canvas)canvas.hidden=true;if(castCanvas)castCanvas.hidden=true;stage.classList.remove('rp-3d-ready')}
 /* V1894 C 사용자: 모든 게임 = 팡팡캐논처럼(들어갈 때 로딩, 나갈 때 전부 정리) — 리듬팡 나가면 비치 두더지 3D 화면·부품 버림, 다음 판 로딩 때 prepare() 가 새로 만듦 */
 function dispose(){stop();const c=canvas,g=gl;canvas=null;gl=null;parts=[];ready=false;loading=null;lost=false;try{ink?.dispose();}catch(e){/* 이미 잃은 화면 */}ink=null;holeTextures=[];try{g&&g.getExtension('WEBGL_lose_context')?.loseContext();}catch(e){/* 이미 잃은 화면 */}if(c)c.remove();castCanvas?.remove();castCanvas=castCtx=null;}
 return {prepare,render,stop,dispose,setBeat,nextHats,setWind(k,at){windBoost=Math.max(0,k);if(Number.isFinite(at))windStartAt=at;},holeGeometry:()=>geometry,dbg:()=>({ready,lost,styles:AP.styles.slice(),contexts:canvas?1:0,maxRestingHandError:lastHandError})};
}
MG.RhythmBeachMoles={create};
})(window);
