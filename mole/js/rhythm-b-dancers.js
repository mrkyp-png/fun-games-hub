/* V1824 C 네온 새 방식(시험판, 주소에 ?neon2=1 일 때만): 위 판 9자리에 3D 두더지가 박자 0.5초 전 어둡게 나타나고,
   박자에 앞쪽 스포트가 비추며, 맞히면 춤추며 사라지고 놓치면 비틀거리며 사라짐. 판정·채보는 기존 그대로. */
(function (root) {
 'use strict';
 const MG = root.MoleGame = root.MoleGame || {};
 const LEAD = .6 /* V2069 C 사용자: 0.8초 전 등장은 일찍 눌러 MISS 남 → 0.6초(일찍 누른 GOOD 범위도 넓힘) */, MISS_OUT = .3, SIZE = .78 * .9 /* V1827 C 사용자: 두더지 조금 작게(발 위치는 그대로) */, STYLE = 'spiky', COSTUME = 'base-vest-v1852' /* V1852 C: 휴대폰이 옛 옷 파일을 계속 쓰던 문제(그림 캐시) → 파일 이름 바꿈. 옷을 다시 만들면 이름도 바꿀 것 */ /* V1846 C 사용자: 기본 두더지 코스튬(청남색 치마 조끼·선글라스·금목걸이·반지) */, HAIR = [.80, .02, .02, 1], HAIR_GOLD = [1, .78, .18, 1] /* V1869 C 사용자: 금색 두더지 머리 = 밝은 금색 */;
 // 춤 조각: [클립, 시작 시각] — 0.45초 동안 2배 빠르게(0.9초 분량)
 const MOVES = [['DanceFreestyle', 1.0], ['DanceFreestyle', 6.0], ['DanceArmWave', 1.0], ['DanceHop', .5], ['DanceTwist', .5], ['DanceRobot', .5], ['DanceBabyFreeze', 2.3], ['DanceAirChair', 2.3], ['DanceToprock', 2.0], ['DanceSpinLand', 2.0]]; // 시작 = 춤 박자 정수(클립 0.5초 = 1박) / V2096 C 사용자: 비보이 6종 — 2박째부터 = 모으기→휙→끝 자세(0.45초 안에 다 보임)
 const HAT_ORDER = [6, 4, 1, 3, 2, 7]; /* 5번 마술사는 토끼 귀가 그림 칸 밖이라 뺌 */ let hatTurn = Math.floor(Math.random() * HAT_ORDER.length);
 function create(board, outfit) {
  const OUTFIT = outfit || root.__neonOutfit || 'base'; // V1899 C: 노래별 차림('suit' = 중절모·양복)
  /* V1879 C 사용자: 곡별 두더지 — 'repair' = 비치 맨 왼쪽(모히칸·주황 조끼·이마 고글), 'safe' = 비치 맨 오른쪽(밀짚모자·초록 SAFE 조끼). 둘 다 네온 선글라스만 씀 */
  const REPAIR = OUTFIT === 'repair', SAFE = OUTFIT === 'safe', PERM = OUTFIT === 'perm' /* V1880 C 사용자: 5번 곡 = 비치 3번째(검은 파마·분홍 조끼) */, HS = REPAIR ? 'mohawk' : SAFE ? 'forelock' : PERM ? 'curly' : STYLE;
  /* V2064 C 사용자: 6번 곡 주인공 = 목도리 두더지(Tripo + 직접 리깅, 그림 텍스처). 춤은 같은 종류를 이 모델 뼈대로 만든 것(1박 = 0.5초) */
  const MUFF = OUTFIT === 'muffler', MUFF_S = 3.49 /* V2101 C 사용자: 목도리 두더지 10% 작게(3.88 → 3.49) */ /* V2065 C 사용자: 한참 작음 — 실제 그림 키 180 vs 기본 231 → 1.28배, 날씬하니 더 크게. 그림 칸은 그대로(사용자) → 머리가 칸 안에 들어가는 최대 1.1배(3.53 × 1.1) */, MUFF_DY = -.075 /* 발 높이를 다른 두더지와 같게(그림에서 7px 위에 떠 있었음) */;
  /* V2299 C 사용자: 모자 없는 두더지(1번 곡 repair·3번 base·5번 perm)는 두더지팡 모자(불꽃 제외), 목도리 두더지는 제외. 곡을 새로 열 때마다 다음 모자 */
  const HATS = MG.RoundHats, HAT = HATS && (REPAIR || PERM || OUTFIT === 'base') ? HAT_ORDER[hatTurn++ % HAT_ORDER.length] : null, HAIR_CUT = 2.36, HAT_ROOM = HAT == null ? 0 : .17 /* 모자만큼 그림 칸 위를 늘림 */; let hatFit = null, hatTop = 0;
  const MV = MUFF ? [['DanceFreestyle', 1.0], ['DanceSideStep', 1.0], ['DanceArmWave', 1.0], ['DanceHop', .5], ['DanceTwist', .5], ['DanceRobot', .5], ['DanceBabyFreeze', 2.3], ['DanceAirChair', 2.3], ['DanceToprock', 2.0], ['DanceSpinLand', 2.0]] : MOVES;
  const canvas = document.createElement('canvas'); canvas.className = 'rb-dancers'; canvas.setAttribute('aria-hidden', 'true'); board.appendChild(canvas);
  const spots = Array.from({ length: 9 }, (_, lane) => { const el = document.createElement('i'); el.className = 'rb-dance-spot'; el.setAttribute('aria-hidden', 'true');
   el.style.left = ((26 + (lane % 3) * 300 + 150) / 952 * 100) + '%'; el.style.top = ((26 + Math.floor(lane / 3) * 300 + 150) / 2078 * 100) + '%'; board.appendChild(el); return el; });
  // V1827 C 사용자 에셋 ①②③: 무대 바닥 자국(위 9칸)·아래 칸 옅은 선, 위쪽 무대 조명 기구, 콤보 단계별 무대(10 빛줄기·30 연기·50 쓸기)
  const LIGHTS = 'assets/rhythm/type-lights-v1791/';
  const floors = Array.from({ length: 9 }, (_, lane) => { const el = document.createElement('i'); el.className = 'rb-stage-floor'; el.setAttribute('aria-hidden', 'true');
   el.style.left = ((26 + (lane % 3) * 300 + 150) / 952 * 100) + '%'; el.style.top = ((26 + Math.floor(lane / 3) * 300 + 262) / 2078 * 100) + '%'; el.style.backgroundImage = 'url("assets/rhythm-b/circuit-rim-' + lane + ([2, 6, 8].includes(lane) ? '-v1833' : '') + '.svg")'; /* V1827 C 사용자: 발판 = 아래 기판 버튼 그림을 눕힌 것 */ board.appendChild(el); return el; });
  const grid = document.createElement('div'); grid.className = 'rb-stage-grid'; grid.setAttribute('aria-hidden', 'true'); for (let i = 0; i < 9; i++) grid.appendChild(document.createElement('i')); board.appendChild(grid);
  const haze = document.createElement('div'); haze.className = 'rb-stage-haze'; haze.setAttribute('aria-hidden', 'true'); haze.style.visibility = 'hidden'; /* V1891 C 사용자: 콤보 오르면 판마다 뿌옇게 끼던 색 안개 삭제(display 는 곡 세트 보이기 때 다시 켜져서 visibility 로 숨김) */ board.appendChild(haze);
  const FIX = [[.10, '#4fd8ff', -14], [.30, '#ff5cc8', 8], [.50, '#b48cff', -6], [.70, '#ff5cc8', 12], [.90, '#4fd8ff', -10]];
  const fixtures = FIX.map(([x, color, aim], i) => {
   const beam = document.createElement('i'); beam.className = 'rb-stage-beam'; beam.setAttribute('aria-hidden', 'true'); beam.style.left = (x * 100) + '%'; beam.style.setProperty('--beam-color', color); beam.style.setProperty('--beam-aim', aim + 'deg'); beam.style.setProperty('--beam-delay', (-i * .7) + 's'); board.appendChild(beam);
   const fix = document.createElement('i'); fix.className = 'rb-stage-fixture'; fix.setAttribute('aria-hidden', 'true'); fix.style.left = (x * 100) + '%'; fix.style.setProperty('--beam-aim', aim + 'deg'); fix.style.setProperty('--beam-delay', (-i * .7) + 's'); fix.style.setProperty('--lights', 'url("' + LIGHTS + 'mount.webp?v=1791-C")'); fix.style.setProperty('--heads', 'url("' + LIGHTS + 'heads-six-poses.webp?v=1791-C")'); board.appendChild(fix);
   beam.style.setProperty('--beams', 'url("' + LIGHTS + 'beams-four.webp?v=1791-C")'); return { beam, fix, x, aim, angle: null, op: null };
  });
  // V1827 C 사용자: 조명은 나타난 두더지를 비췄다가 두더지가 사라지면 꺼짐 — 두더지마다 가까운 빈 조명이 고개를 돌려 비춤
  function aimFixtures(t, targets) {
   if (gridObs && boardW == null) { boardW = board.clientWidth; boardH = board.clientHeight; } const bw = gridObs ? boardW : board.clientWidth, bh = gridObs ? boardH : board.clientHeight; if (!bw) { boardW = null; return; } /* V2253 C 사용자: fps — 판 크기는 바뀔 때만 읽음 */ const used = new Set(), want = new Map();
   targets.sort((a, b) => b.level - a.level);
   for (const tg of targets) { const cx = (26 + (tg.lane % 3) * 300 + 150) / 952 * bw; let best = -1, bd = 1e9; fixtures.forEach((f, i) => { if (used.has(i)) return; const d = Math.abs(f.x * bw - cx); if (d < bd) { bd = d; best = i; } }); if (best < 0) break; used.add(best); const py = (26 + Math.floor(tg.lane / 3) * 300 + 262) / 2078 * bh, ay = -.0044 * bh, dx = cx - fixtures[best].x * bw, dy = py - ay; want.set(best, { angle: -Math.atan2(dx, dy) * 180 / Math.PI, op: tg.level, len: Math.hypot(dx, dy) / .757, color: tg.color }); } /* V1827 C 사용자: 조명 렌즈 = 빛 꼭짓점, 빛 끝 = 두더지 발판(바닥 자국) */
   fixtures.forEach((f, i) => { const w = want.get(i), angle = w ? w.angle : (f.lastAngle ?? f.aim), op = w ? w.op : 0; if (w) f.lastAngle = w.angle; /* V1830 C 사용자 FPS: 쉬는 조명은 멈춤 */
    const a = angle.toFixed(1) + 'deg', o = op.toFixed(2); if (f.angle !== a) { f.angle = a; f.beam.style.rotate = a; f.fix.style.rotate = a; } if (f.op !== o) { f.op = o; f.beam.style.opacity = o; const vis = op > .005 ? 'visible' : 'hidden'; if (f.vis !== vis) { f.vis = vis; f.beam.style.visibility = vis; } } /* 꺼진 빛줄기는 그리지 않음 */ if (w) { const L = Math.round(w.len) + 'px'; if (f.len !== L) { f.len = L; f.beam.style.height = L; } if (f.color !== w.color) { f.color = w.color; f.beam.style.setProperty('--beam-color', w.color); } } }); /* 조명 색 = 비추는 칸 버튼 색 */
  }
  let shownStage = -1, gridKey = '';
  /* V2253 C 사용자: fps — 판 크기는 바뀔 때만 다시 잼(매 프레임 위치 읽기 = 강제 화면 배치 없앰) */
  let gridDirty = true, boardW = null, boardH = null; const gridObs = root.ResizeObserver ? new root.ResizeObserver(() => { gridDirty = true; boardW = null; }) : null; gridObs?.observe(board);
  function stageFor(combo) { return combo >= 50 ? 3 : combo >= 30 ? 2 : combo >= 10 ? 1 : 0; }
  function layoutGrid() {
   if (gridObs && !gridDirty) return;
   const br = board.getBoundingClientRect(), hits = board.querySelectorAll('.rb-hit'); if (!br.width || hits.length < 9) return;
   gridDirty = false; const key = br.width + 'x' + br.height; if (key === gridKey) return; gridKey = key;
   hits.forEach((h, i) => { const r = h.getBoundingClientRect(), c = grid.children[i]; c.style.left = ((r.left - br.left) / br.width * 100) + '%'; c.style.top = ((r.top - br.top) / br.height * 100) + '%'; c.style.width = (r.width / br.width * 100) + '%'; c.style.height = (r.height / br.height * 100) + '%'; });
  }  let gl = null, glc = null, ctx2 = null, inkPass = null, spriteProgram = null, ready = false, R = null, AP = null, rig = null, parts = [], U = {}, A = {}, failed = false, lastMove = -1;
  const live = new Map(); // note id -> {n, lane, move, hitAt, grade, missAt}
  async function init() {
   R = root.StudioRig; AP = MG.MoleAppearances; const TM = MG.RhythmTypeMole;
   if (!R || !AP || !TM) throw Error('3D runtime missing');
   glc = document.createElement('canvas'); gl = glc.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true }); if (!gl) throw Error('WebGL2 unavailable'); ctx2 = canvas.getContext('2d');
   const buf = await (await fetch(MUFF ? 'assets/rhythm-b/muffler-dance-v2157.glb' /* V2099 C 사용자: 6번 두더지도 비보이(베이비 프리즈·에어체어·탑록·점프 스핀 + 롱노트 헤드스핀), 같은 뼈대로 Blender 제작 */ /* V2065 C 사용자: 선명도 다른 두더지와 같게 — 텍스처 2048 */ : 'assets/characters-v1692/mole-rhythm-dance-v2.glb')).arrayBuffer();
   const SUIT = OUTFIT === 'suit', model = MUFF ? R.parseGLB(buf) : SUIT || SAFE ? AP.strawHat(await AP.prepare(R.parseGLB(buf), [HS]), await AP.wornCostume(SUIT ? 'fedora-v1897' : 'straw-hat-v1854').catch(() => null)) : PERM ? AP.permHair(await AP.prepare(R.parseGLB(buf), [HS]), await AP.wornCostume('perm-hair-v1855').catch(() => null)) : await AP.prepare(R.parseGLB(buf), [HS]), worn = MUFF ? null : await AP.wornCostume(COSTUME); /* V1870 C 사용자: 검정 중절모·양복(OUTFIT 'suit') — 노래별 캐릭 선정 때 씀 */
   rig = R.prepare(model); if (!MUFF) TM.addDanceVariations(rig, R);
   const J = rig.skins[0].joints.length + SKIRT_N + 1 /* V1884 C: 뼈 늘리면 휴대폰 그래픽 한도(256) 넘어 3D 안 켜짐(V1882 사고) — 늘리지 말 것 */, NECK_BONE = rig.skins[0].joints.length + SKIRT_N; /* V1846 C: 뼈 + 옷자락 뼈 8개 + 목걸이 뼈(몸통 그대로) */
   const vs = `#version 300 es
precision highp float;in vec3 aPosition,aNormal;in vec4 aColor,aJoints,aWeights;in float aSpin,aGoldM;in vec2 aUV;out vec2 vUV;out float vGoldM;uniform mat4 uModel,uVP,uBones[${J}];uniform mat3 uNormal;uniform bool uSkin;uniform float uSpin;uniform vec3 uSpinC[2],uSpinN[2];out vec3 vNormal,vRest;out vec4 vColor;
${HATS ? HATS.move('uSpin') : ''}
vec3 spin(vec3 v,vec3 n,float a){return v*cos(a)+cross(n,v)*sin(a)+n*dot(n,v)*(1.-cos(a));}
void main(){mat4 s=mat4(1.);if(uSkin)s=aWeights.x*uBones[int(aJoints.x)]+aWeights.y*uBones[int(aJoints.y)]+aWeights.z*uBones[int(aJoints.z)]+aWeights.w*uBones[int(aJoints.w)];vec3 P=aPosition,N=aNormal;${HATS ? 'if(!uSkin&&aWeights.x>.5)P=hatMove(P,N);' : ''}if(aSpin!=0.&&uSpin!=0.){int k=aSpin<0.?0:1;float a=uSpin*aSpin;P=uSpinC[k]+spin(P-uSpinC[k],uSpinN[k],a);N=spin(N,uSpinN[k],a);}vec4 p=uModel*s*vec4(P,1.);vNormal=normalize(uNormal*mat3(s)*N);vColor=aColor;vRest=aPosition;vGoldM=aGoldM;vUV=aUV;gl_Position=uVP*p;}`; /* V1854 C 사용자: 별 선글라스 회전 — 별(렌즈+테두리)만 각자 가운데를 축으로 좌우 거울처럼 돔(aSpin = 왼 -1 / 오른 +1, 코받침 조각은 0) */
   const fs = `#version 300 es
precision highp float;in vec3 vNormal,vRest;in vec4 vColor;in float vGoldM;in vec2 vUV;uniform sampler2D uTex;uniform bool uUseTex,uLensBox;uniform vec4 uColor;uniform float uLight,uAlpha,uGlint;uniform bool uGlowOnly,uGold;uniform vec4 uGoldKey;uniform vec3 uTint;uniform bool uInk;layout(location=0) out vec4 frag;layout(location=1) out vec4 inkMask;
void paintMole(){vec3 n=normalize(vNormal);float key=max(0.,dot(n,normalize(vec3(0.,.35,1.))));float rim=max(0.,dot(n,normalize(vec3(.6,.4,-.7))));
vec3 base=uUseTex?pow(texture(uTex,vUV).rgb,vec3(2.2)):uColor.rgb*vColor.rgb;/* 그림 색은 이미 밝기 보정됨 → 한 번 풀어서 아래 보정과 맞춤 *//* V2064 C: 목도리 두더지 = 그림 텍스처 */if(uGold&&uGoldKey.w<.5&&vColor.a>.99&&max(vColor.r,max(vColor.g,vColor.b))<.05)base=vec3(.62,.42,.07);if(uGold&&uGoldKey.w>.5&&vGoldM>.5)base=vec3(1.,.80,.16)*clamp(.8+dot(vColor.rgb,vec3(.3,.59,.11))*.5,.8,1.2);/* V1880 C 사용자: 비치 두더지(주황·초록·분홍 조끼)도 금색 두더지면 조끼 바탕이 노랑 *//* V1869 C 사용자: 금색 두더지 = 검은 조끼 바탕만 진한 금색(테두리·선글라스 그대로) */vec3 c=base*(.30+key*.80)*uLight+uTint*rim*.6;vec3 vc=vColor.rgb;float mx=max(vc.r,max(vc.g,vc.b)),mn=min(vc.r,min(vc.g,vc.b)),neon=vColor.a>.99&&mx>.55&&(mx-mn)/mx>.6&&vc.b>.3?1.:0.;/* 금색(파랑 거의 없음)은 제외 — 하늘색·분홍만 *//* V1848 C 사용자: 형광 테두리·단추 = 야광(조명과 상관없이 밝게) */c=mix(c,uColor.rgb*vc*1.25,neon);if(uGlowOnly&&neon<.5)discard;c=pow(clamp(c,0.,1.),vec3(1./2.2));float a=uAlpha*vColor.a;if(vColor.a<.99&&uGlint>=0.){float u=vRest.x*.7+(vRest.y-2.2),b=exp(-pow((u-mix(-.9,.9,uGlint))/.07,2.));c=mix(c,vec3(1.),b*.9);a=max(a,b*.9);}if(uLensBox&&uGlint>=0.){float lx=vRest.x-sign(vRest.x)*.109,ly=vRest.y-.722;/* 두 렌즈 모두 같은 방향(왼→오)으로 지나감 */if(abs(lx)<.075&&abs(ly)<.05&&vRest.z>.12&&base.r>.02&&base.r<.25&&base.r>base.b*2.)/* V2066 C 사용자: 빛줄기가 안경 위쪽 테 밖으로 넘어감 → 갈색 렌즈 색인 곳에서만(검은 테·피부 제외) */{float u=lx+ly*.6,b=exp(-pow((u-mix(-.1,.1,uGlint))/.011,2.));c=mix(c,vec3(1.),b*.9);}}/* V2065 C 사용자: 목도리 두더지 선글라스 빛줄기 — 렌즈 자리(모델 좌표) 안에서만 비스듬히 지나감 */frag=vec4(c*a,a);}
void main(){paintMole();inkMask=vec4(float(uInk&&!uGlowOnly),0.,0.,frag.a);}`; /* V1847 C 사용자: 맞혀서 춤 시작할 때 렌즈 위로 흰 빛줄기가 비스듬히 한 번 지나감(uGlint 0→1, 끄기 -1) */ /* V1847 C: 정점색 알파 = 반투명 렌즈(보라 별 선글라스) */
   const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); return x; };
   const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr); gl.useProgram(pr); spriteProgram = pr;
   try { inkPass = MG.MoleOutline?.createPass(gl,sh); } catch (e) { console.warn('Rhythm dance outline unavailable',e); }
   for (const n of ['Ink', 'Model', 'VP', 'Normal', 'Skin', 'Color', 'Light', 'Alpha', 'Tint', 'Glint', 'GlowOnly', 'Spin', 'Gold', 'GoldKey', 'Tex', 'UseTex', 'LensBox']) U[n] = gl.getUniformLocation(pr, 'u' + n); U.Bones = gl.getUniformLocation(pr, 'uBones[0]'); U.SpinC = gl.getUniformLocation(pr, 'uSpinC'); U.SpinN = gl.getUniformLocation(pr, 'uSpinN');
   for (const n of ['Position', 'Normal', 'Color', 'Joints', 'Weights', 'Spin', 'GoldM', 'UV']) A[n] = gl.getAttribLocation(pr, 'a' + n);
   if (MUFF) { await initMuffler(model); return; }
   skinNode = model.json.nodes.findIndex(n => n.name === 'Mole_Clay_Skin'); bodyNode = model.json.nodes.findIndex(n => n.name === 'Body'); headNode = model.json.nodes.findIndex(n => n.name === 'Head');
   { const sk = rig.skins[0], bj = sk.joints.indexOf(bodyNode); bodyInvBind = sk.inverseBind.subarray(bj * 16, bj * 16 + 16); }
   const jn = model.json.skins[model.json.nodes[skinNode].skin].joints.map(n => model.json.nodes[n].name);
   function add(source, p, node, style, map, color, dropBone = -1, opt = null) { /* V1880 C: opt = { recolor(c, w), dropTri(v), goldKey } */
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); let goldKey = null; const ov = opt && opt.vest ? vestAttrs(source, p, opt.vest.rigid) : null;
    for (const [name, key, w] of [['Position', 'POSITION', 3], ['Normal', 'NORMAL', 3], ['Color', 'COLOR_0', 4], ['Joints', 'JOINTS_0', 4], ['Weights', 'WEIGHTS_0', 4]]) {
     const a = p.attributes[key]; if (a === undefined || A[name] < 0) continue;
     let d = ov && ov[name] ? ov[name] : name === 'Color' && style ? (AP.vertexColors(source, p, style) || R.accessor(source, a)) : R.accessor(source, a); /* V1874 C 사용자: 몸 색칠 안 함(옷은 3D로만) */ if (name === 'Joints' && map) d = Float32Array.from(d, v => map[v] ?? v); if (name === 'Position' && SUIT && p.extras?.glass) d = p.extras.square ? d : p.extras.glass.startsWith('round') ? roundShrink(glassScale(roundCircle(bridgeJoin(source, p, d)))) : glassScale(bridgeJoin(source, p, d)); if (name === 'Color' && SUIT && p.extras?.glass) d = Float32Array.from(d, (v, i) => { const k = i % 4, b = i - k; if (k === 3) return v; if (p.extras.glass === 'round' && d[b + 1] > .5 && d[b] < .2) return [.35, .37, .40][k]; if (Math.abs(d[b] - .89) < .03 && Math.abs(d[b + 1] - .51) < .03) return [.012, .012, .015][k]; return v; }); /* V1891 C 사용자: 두 안경 금색 연결테 → 검정 */ /* V1887 C 사용자: 양복은 초록 렌즈 → 회색 */
     if (name === 'Color' && opt) { const cw = source.json.accessors[a].type === 'VEC3' ? 3 : 4; if (opt.recolor) d = opt.recolor(d, cw); if (opt.goldMask && A.GoldM >= 0) { const m = new Float32Array(d.length / cw); for (let v = 0; v < m.length; v++) m[v] = opt.goldMask(d[v * cw], d[v * cw + 1], d[v * cw + 2]) ? 1 : 0; const gb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, gb); gl.bufferData(gl.ARRAY_BUFFER, m, gl.STATIC_DRAW); gl.enableVertexAttribArray(A.GoldM); gl.vertexAttribPointer(A.GoldM, 1, gl.FLOAT, false, 0, 0); goldKey = true; } }
     const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d instanceof Float32Array ? d : new Float32Array(d), gl.STATIC_DRAW); gl.enableVertexAttribArray(A[name]); gl.vertexAttribPointer(A[name], source.json.accessors[a].type === 'VEC3' ? 3 : w, gl.FLOAT, false, 0, 0);
    }
    if (ov) for (const name of ['Joints', 'Weights']) if (p.attributes[name === 'Joints' ? 'JOINTS_0' : 'WEIGHTS_0'] === undefined && A[name] >= 0) { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, ov[name], gl.STATIC_DRAW); gl.enableVertexAttribArray(A[name]); gl.vertexAttribPointer(A[name], 4, gl.FLOAT, false, 0, 0); } /* 뼈 고정 조끼(1번)도 피부처럼 */
    let idx = R.accessor(source, p.indices);
    if (dropBone >= 0) { const Jd = R.accessor(source, p.attributes.JOINTS_0), keep = []; for (let t = 0; t < idx.length; t += 3) if (Jd[idx[t] * 4] !== dropBone && Jd[idx[t + 1] * 4] !== dropBone && Jd[idx[t + 2] * 4] !== dropBone) keep.push(idx[t], idx[t + 1], idx[t + 2]); idx = keep; } /* V1870 C 사용자: 양복은 금목걸이·음표 삭제(목걸이 뼈에 붙은 조각) */
    if (dropTail >= 0 && source === model) { const Jt = R.accessor(source, p.attributes.JOINTS_0), Wt = R.accessor(source, p.attributes.WEIGHTS_0), tail = v => { let b = 0; for (let k = 1; k < 4; k++) if (Wt[v * 4 + k] > Wt[v * 4 + b]) b = k; return Jt[v * 4 + b] === dropTail; }, keep = []; for (let t = 0; t < idx.length; t += 3) if (!tail(idx[t]) && !tail(idx[t + 1]) && !tail(idx[t + 2])) keep.push(idx[t], idx[t + 1], idx[t + 2]); idx = keep; } /* V1846 C: 기본 두더지처럼 꼬리 없음(긴 조끼가 덮음) */
    if (opt && opt.dropTri) { const keep = []; for (let t = 0; t < idx.length; t += 3) if (!opt.dropTri(idx[t]) && !opt.dropTri(idx[t + 1]) && !opt.dropTri(idx[t + 2])) keep.push(idx[t], idx[t + 1], idx[t + 2]); idx = keep; }
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW);
    const mat = source.json.materials?.[p.material]; parts.push({ vao, node, count: idx.length, goldKey, skipInk: MG.MoleOutline?.skipMesh(mat?.name || '', source.json.nodes[node]?.name || ''), color: color || (style && mat ? AP.materialColor(mat, style) : mat?.pbrMetallicRoughness?.baseColorFactor || [1, 1, 1, 1]) });
   }
   /* V1882 C 사용자: 1·2번 곡 조끼도 네온 조끼처럼 흔들림 — 조끼 밑단(아래 0.4)을 옷자락 뼈 8개 중 가까운 방향 뼈에 붙임(아래로 갈수록 많이). 1번(몸통에 고정된 부품)은 쉬는 자세 자리로 옮겨 피부처럼 그림 */
   function vestAttrs(src, p, rigid) {
    const P0 = R.accessor(src, p.attributes.POSITION), N0 = R.accessor(src, p.attributes.NORMAL), n = P0.length / 3, sk = rig.skins[0], bj = sk.joints.indexOf(bodyNode), nb = sk.joints.length;
    let P = Float32Array.from(P0), N = N0 ? Float32Array.from(N0) : null;
    if (rigid) { const M = R.inverse(bodyInvBind); for (let v = 0; v < n; v++) { const x = P0[v * 3], y = P0[v * 3 + 1], z = P0[v * 3 + 2]; for (let k = 0; k < 3; k++) P[v * 3 + k] = M[k] * x + M[4 + k] * y + M[8 + k] * z + M[12 + k]; if (N) { const a = N0[v * 3], b = N0[v * 3 + 1], c = N0[v * 3 + 2]; for (let k = 0; k < 3; k++) N[v * 3 + k] = M[k] * a + M[4 + k] * b + M[8 + k] * c; } } }
    const J = new Float32Array(n * 4), W = new Float32Array(n * 4), J0 = !rigid && p.attributes.JOINTS_0 !== undefined ? R.accessor(src, p.attributes.JOINTS_0) : null, W0 = J0 ? R.accessor(src, p.attributes.WEIGHTS_0) : null;
    let lo = 1e9; for (let v = 0; v < n; v++) lo = Math.min(lo, P[v * 3 + 1]); const top = lo + .4; VEST_PIVOT = [0, top, -.04];
    for (let v = 0; v < n; v++) {
     let j = bj; if (J0) { let b = 0; for (let q = 1; q < 4; q++) if (W0[v * 4 + q] > W0[v * 4 + b]) b = q; j = J0[v * 4 + b]; }
     const y = P[v * 3 + 1], w = j === bj && y < top ? Math.pow((top - y) / .4, 1.3) : 0, ang = Math.atan2(P[v * 3], P[v * 3 + 2] + .04), k = ((Math.round(ang / (2 * Math.PI / SKIRT_N)) % SKIRT_N) + SKIRT_N) % SKIRT_N;
     J[v * 4] = j; J[v * 4 + 1] = nb + k; W[v * 4] = 1 - w; W[v * 4 + 1] = w;
    }
    return { Position: P, Normal: N, Joints: J, Weights: W };
   }
   /* V1880 C 사용자: 5번 곡(비치 3번째) = 네온 조끼의 검정 바탕 → 분홍(야광으로 안 잡히는 차분한 분홍), 반지 숨김 */
   function permVest(src, p) { const J0 = R.accessor(src, p.attributes.JOINTS_0), W0 = R.accessor(src, p.attributes.WEIGHTS_0), finger = new Set(jn.map((n, i) => /^(Finger[123]|Thumb)\./.test(n) ? i : -1).filter(i => i >= 0)); return { goldMask: (r, g) => Math.abs(r - .95) < .02 && Math.abs(g - .42) < .02, recolor: (c, w) => { const o = new Float32Array(c); for (let i = 0; i < o.length; i += w) if (o[i] < .03 && o[i + 1] < .03 && o[i + 2] < .03) { o[i] = .95; o[i + 1] = .42; o[i + 2] = .62; } return o; }, dropTri: v => { let b = 0; for (let q = 1; q < 4; q++) if (W0[v * 4 + q] > W0[v * 4 + b]) b = q; return finger.has(J0[v * 4 + b]); } }; }
   /* V1880 C 사용자: 금색 두더지 = 조끼도 노란색 — 의상마다 조끼 바탕색 점만 표시(goldMask)해서 그 점만 금색(테두리·글자·소품 그대로) */
   if (A.Color >= 0) gl.vertexAttrib4f(A.Color, 1, 1, 1, 1);
   if (A.Spin >= 0) gl.vertexAttrib1f(A.Spin, 0); if (A.GoldM >= 0) gl.vertexAttrib1f(A.GoldM, 0);
   // V1854 C 사용자: 별 선글라스 회전 — 큰 조각(별 렌즈·테두리)만 돌고 코 쪽 작은 조각은 고정. 축 = 별 렌즈 면의 가운데·수직(면적 가중)
   const spinC = new Float32Array(6), spinN = new Float32Array(6);
   function spinAttr(src, p, pt) {
    const P = SUIT ? glassScale(R.accessor(src, p.attributes.POSITION)) : R.accessor(src, p.attributes.POSITION), I = R.accessor(src, p.indices), n = P.length / 3, par = Int32Array.from({ length: n }, (_, i) => i);
    const find = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
    for (let t = 0; t < I.length; t += 3) { const a = find(I[t]); par[find(I[t + 1])] = a; par[find(I[t + 2])] = a; }
    const box = new Map(); for (let v = 0; v < n; v++) { const r = find(v); let b = box.get(r); if (!b) box.set(r, b = [1e9, -1e9, 1e9, -1e9]); b[0] = Math.min(b[0], P[v * 3]); b[1] = Math.max(b[1], P[v * 3]); b[2] = Math.min(b[2], P[v * 3 + 1]); b[3] = Math.max(b[3], P[v * 3 + 1]); }
    const s = new Float32Array(n); for (let v = 0; v < n; v++) { const b = box.get(find(v)); if (b[1] - b[0] > .15 && b[3] - b[2] > .15) s[v] = P[v * 3] < 0 ? -1 : 1; }
    if (p.extras.glass === 'star') for (let k = 0; k < 2; k++) { const c = [0, 0, 0], nn = [0, 0, 0]; let area = 0; for (let t = 0; t < I.length; t += 3) { const [a, b, d] = [I[t], I[t + 1], I[t + 2]]; if (s[a] !== (k ? 1 : -1)) continue; const A0 = [0, 1, 2].map(j => P[a * 3 + j]), u = [0, 1, 2].map(j => P[b * 3 + j] - A0[j]), w = [0, 1, 2].map(j => P[d * 3 + j] - A0[j]), x = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...x) / 2, sg = x[2] < 0 ? -1 : 1; area += l; for (let j = 0; j < 3; j++) { c[j] += l * (P[a * 3 + j] + P[b * 3 + j] + P[d * 3 + j]) / 3; nn[j] += sg * x[j]; } } const ln = Math.hypot(...nn); for (let j = 0; j < 3; j++) { spinC[k * 3 + j] = c[j] / area; spinN[k * 3 + j] = nn[j] / ln; } }
    gl.bindVertexArray(pt.vao); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, s, gl.STATIC_DRAW); gl.enableVertexAttribArray(A.Spin); gl.vertexAttribPointer(A.Spin, 1, gl.FLOAT, false, 0, 0);
   }
   const dropTail = jn.indexOf('Tail');
   // V1871 C 사용자: 양복 차림은 선글라스 10% 작게(중절모 챙과 안 겹치게) — 두 렌즈 가운데(0, 2.2, 0.82) 기준
   // V1886 C 사용자: 금색 연결테가 가운데서 끊겨 보임 → 좌우 렌즈 사이를 한 줄로 이음(금색 점의 x 를 가운데 0 까지 늘림, 바깥 끝은 그대로)
   function bridgeJoin(src, p, P0) { const C = R.accessor(src, p.attributes.COLOR_0), o = Float32Array.from(P0), n = P0.length / 3, w = C.length / n, gold = v => Math.abs(C[v * w] - .89) < .03 && Math.abs(C[v * w + 1] - .51) < .03; let lo = 9, hi = 0; for (let v = 0; v < n; v++) if (gold(v)) { lo = Math.min(lo, Math.abs(P0[v * 3])); hi = Math.max(hi, Math.abs(P0[v * 3])); } if (hi <= lo) return P0; for (let v = 0; v < n; v++) if (gold(v)) { const x = P0[v * 3], ax = Math.abs(x); o[v * 3] = Math.sign(x) * (ax - lo) / (hi - lo) * (p.extras.glass === 'star' ? .2 : hi); } return o; } /* 별: 돌아가는 별 몸통까지 닿게 바깥 끝 0.2 */
   // V1888 C 사용자: 동그라미 안경이 모자와 겹침 → 윗부분을 눌러 정원(높이 = 폭, 아래 끝 기준)
   function roundCircle(P) { const o = Float32Array.from(P); let y0 = 9; for (let i = 1; i < P.length; i += 3) y0 = Math.min(y0, P[i]); for (let i = 1; i < P.length; i += 3) o[i] = y0 + (P[i] - y0) * .95; return o; } // 렌즈 폭 0.53 / 높이 0.558 = 0.95
   // V1871 C 사용자: 동그라미 안경이 모자 챙 위로 올라옴(모자 흔들릴 때) → 아래 끝은 그대로 두고 85%로 줄여 위쪽을 내림
   function roundShrink(P) { const o = Float32Array.from(P); let y0 = 9; for (let i = 1; i < P.length; i += 3) y0 = Math.min(y0, P[i]); for (let i = 0; i < P.length; i += 3) { o[i] = P[i] * .85; o[i + 1] = y0 + (P[i + 1] - y0) * .85; } return o; }
   const GS = .81; // V1886 C 사용자: 10% 더 작게(0.9 → 0.81)
   function glassScale(P) { const o = new Float32Array(P.length); for (let i = 0; i < P.length; i += 3) { o[i] = P[i] * GS; o[i + 1] = 2.2 + (P[i + 1] - 2.2) * GS; o[i + 2] = .82 + (P[i + 2] - .82) * GS; } return o; }
   const aboveHat = (src, p) => { const P = R.accessor(src, p.attributes.POSITION); return v => P[v * 3 + 1] > HAIR_CUT; }; /* 모자에 눌린 머리카락은 뺌, 옆머리만 남김 */
   model.json.nodes.forEach((n, i) => { if (n.mesh === undefined) return; const h = AP.hairStyle(n); if (n.name !== 'Mole_Clay_Skin' && n.name !== 'Straw_Hat' && h !== HS) return; const isHat = n.name === 'Straw_Hat'; if ((SUIT || SAFE) && h === HS) return; /* 중절모 속 머리 숨김 */ for (const p of model.json.meshes[n.mesh].primitives) { if (model.json.materials?.[p.material]?.name === 'Armpit cocoa fur') continue; if (SUIT && model.json.materials?.[p.material]?.name === 'Eyebrow') continue; /* V1887 C 사용자: 눈썹이 중절모 밖으로 튀어나와 보임 → 양복은 눈썹 숨김(모자 아래) */ /* V1846 C 사용자: 팔 아래 옷 밖으로 튀어나옴 = 겨드랑이 털 → 조끼 입으면 숨김 */ add(model, p, i, HS, null, h === HS && !REPAIR && !PERM ? HAIR : null, -1, HAT != null && (h === HS || n.name === 'Perm_Hair') ? { dropTri: aboveHat(model, p) } : null); if (h === HS) parts[parts.length - 1].hair = true; /* 비치 1번 모히칸은 원래 머리색 */ if (isHat) parts[parts.length - 1].hat = true; } });
   if (worn) for (const { primitive } of R.instances(worn)) { if (SUIT && /^star/.test(primitive.extras?.glass || '')) continue; if ((REPAIR || SAFE) && !primitive.extras?.glass) continue; /* V1879 C: 비치 두더지는 네온 옷 없이 선글라스만 */ /* V1888 C 사용자: 양복은 별 안경 대신 각진 선글라스 */ add(worn, primitive, skinNode, null, null, null, SUIT && !primitive.extras?.glass ? NECK_BONE : -1, PERM && !primitive.extras?.glass ? permVest(worn, primitive) : null); parts[parts.length - 1].cloth = true; parts[parts.length - 1].glass = primitive.extras?.glass || null; if (A.Spin >= 0 && /^star(Rim)?$/.test(primitive.extras?.glass || '')) spinAttr(worn, primitive, parts[parts.length - 1]); }
   if (SUIT) for (const id of ['suit-tie-v1900', 'suit-glasses-v1898']) /* V1882 C 사용자: 기존 재킷(네온 조끼) 그대로 + 중절모, 소매 없음 */ { const shirt = await AP.wornCostume(id).catch(() => null); if (shirt) for (const { primitive } of R.instances(shirt)) { add(shirt, primitive, skinNode, null, null); const g = primitive.extras?.glass || null; parts[parts.length - 1].cloth = !!g; parts[parts.length - 1].glass = g; } /* V1874 C: 재킷(소매 포함)·셔츠 모두 피부와 같은 뼈로 — 팔 따라 굽고 서로 어긋나지 않음 */ } /* V1870 C 사용자: 와이셔츠·깃·넥타이 새로 만든 3D(몸통 뼈, 조끼와 같이 움직임) */
   if (REPAIR) { const c = await AP.arcadeRepair(); for (const { joint, primitive } of AP.costumeParts(model, c)) { const body = model.json.nodes[joint].name === 'Body'; if (!body && HAT != null) continue; /* 모자 쓰면 이마 고글 뺌(비치와 같게) */ add(c, primitive, body ? skinNode : joint, null, null, null, -1, body ? { goldMask: (r, g, b) => r > .25 && g < .35 * r && b < .2 * r, vest: { rigid: true } } : null); if (body) parts[parts.length - 1].cloth = true; } } /* V1879 C: 비치 1번 = 광장과 같은 주황 조끼·고글(뼈 고정 부품) */
   if (SAFE) { const w = AP.rigidWorn(model, await AP.wornCostume('safe-chance').catch(() => null)), headJ = jn.indexOf('Head'); if (w) for (const { primitive } of R.instances(w)) add(w, primitive, skinNode, null, null, null, headJ, { goldMask: (r, g) => g > r + .03 && g > .08, vest: { rigid: false } }); if (w) parts[parts.length - 1].cloth = true; } /* V1879 C: 비치 4번 = 초록 SAFE 조끼, 머리 위 고글은 빼고 밀짚모자 */
   const hats = HAT != null ? await HATS.load() : null; if (hats) { hatFit = HATS.fit(R, rig); const h = HATS.read(hats, HAT); for (let i = 1; i < h.positions.length; i += 3) hatTop = Math.max(hatTop, h.positions[i]);
    for (const { indices, ...more } of h.runs) { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); for (const [name, d, w] of [['Position', h.positions, 3], ['Normal', h.normals, 3], ['Color', h.colors, 4], ['Joints', h.joints, 4], ['Weights', h.weights, 4]]) if (d && A[name] >= 0) { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(A[name]); gl.vertexAttribPointer(A[name], w, gl.FLOAT, false, 0, 0); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW); parts.push({ vao, node: headNode, count: indices.length, color: [1, 1, 1, 1], hat: true, round: true, ...more }); } }
   gl.uniform3fv(U.SpinC, spinC); gl.uniform3fv(U.SpinN, spinN); /* V1848 C: 선글라스 2벌(star 노랑 별 / round 초록 동그라미) */ /* V1846 C: 기본 코스튬은 부품마다 뼈 1개 고정(반지는 손가락 따라) — 팔 뼈를 몸통으로 바꾸지 않음 */
   gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
   partNodes = [...new Set(parts.map(p => p.node))]; ready = true;
  }
  /* V2064 C: 목도리 두더지 = 한 몸(텍스처) — 옷·선글라스·머리색 덧입히기 없이 그림 그대로 */
  async function initMuffler(model) {
   const g = model.json;
   skinNode = g.nodes.findIndex(n => n.mesh !== undefined && n.skin !== undefined); headNode = g.nodes.findIndex(n => n.name === 'Head'); bodyNode = g.nodes.findIndex(n => n.name === 'Spine01');
   { const sk = rig.skins[0], bj = sk.joints.indexOf(bodyNode); bodyInvBind = sk.inverseBind.subarray(bj * 16, bj * 16 + 16); }
   for (const p of g.meshes[g.nodes[skinNode].mesh].primitives) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    for (const [name, key, w] of [['Position', 'POSITION', 3], ['Normal', 'NORMAL', 3], ['Joints', 'JOINTS_0', 4], ['Weights', 'WEIGHTS_0', 4], ['UV', 'TEXCOORD_0', 2]]) { const a = p.attributes[key]; if (a === undefined || A[name] < 0) continue; const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, R.accessor(model, a), gl.STATIC_DRAW); gl.enableVertexAttribArray(A[name]); gl.vertexAttribPointer(A[name], w, gl.FLOAT, false, 0, 0); }
    const idx = R.accessor(model, p.indices), ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW);
    const mt = g.materials?.[p.material], ti = mt?.pbrMetallicRoughness?.baseColorTexture; let tex = null;
    if (ti) { const img = g.images[g.textures[ti.index].source], bv = g.bufferViews[img.bufferView], bytes = model.bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength), bmp = await createImageBitmap(new Blob([bytes], { type: img.mimeType || 'image/jpeg' }));
     tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bmp); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); bmp.close(); }
    parts.push({ vao, node: skinNode, count: idx.length, color: [1, 1, 1, 1], tex });
   }
   if (A.Color >= 0) gl.vertexAttrib4f(A.Color, 1, 1, 1, 1); if (A.Spin >= 0) gl.vertexAttrib1f(A.Spin, 0); if (A.GoldM >= 0) gl.vertexAttrib1f(A.GoldM, 0);
   gl.uniform3fv(U.SpinC, new Float32Array(6)); gl.uniform3fv(U.SpinN, new Float32Array(6));
   gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
   gl.uniform1i(U.LensBox, 0); /* V2066 C 사용자: 선글라스 빛줄기 없앰 */ partNodes = [skinNode]; ready = true;
  }
  // V1826 C 사용자: HARD FPS — 춤·대기 자세(뼈 48개)를 1/60초 간격으로 미리 계산해 두고 꺼내 씀(3D 화질 그대로, 매 프레임 계산 없음)
  let partNodes = []; const poseCache = new Map(); const GLASSES = ['star', 'round'], GOLD_MOVES = [0, 3]; /* 금색 두더지 춤: 프리스타일·통통 점프 */
  function cachedPose(clip, time) {
   let f = Math.round(time * 60); if (clip === 'Idle') f %= 120; const key = clip + '|' + f; let e = poseCache.get(key); if (e) return e;
   const ws = MUFF ? R.pose(rig, clip, f / 60, true) : AP.pose(rig, clip, f / 60, true, null, f / 60, HS); e = new Map(); for (const node of partNodes) e.set(node, { world: ws[node], pal: R.palette(rig, ws, node) }); e.set('body', R.multiply(ws[bodyNode], bodyInvBind)); e.set('head', ws[headNode]); poseCache.set(key, e); return e;
  }
  // V1846 C 사용자: 춤출 때 옷자락이 움직임 — 조끼 밑단 8방향 "옷자락 뼈"가 몸 움직임을 용수철처럼 한 박자 늦게 따라감(허리는 고정, 끝자락만 출렁).
  // 계산은 휴식 자세 좌표(위 = y, 앞 = z): 0.1초 전 몸 자리를 지금 몸 기준으로 본 차이 → 그 반대쪽 옷자락이 바깥으로 들림 + 돌기(꼬기)·내려올 때 퍼짐
  const SKIRT_N = 8, SKIRT_PIVOT = [0, 1.0, -.04], SKIRT_LAG = .1, SKIRT_MAX = .45; let VEST_PIVOT = null; /* V1882 C: 짧은 조끼(1·2번 곡) 밑단 뼈 축 = 밑단 윗선 — 바깥으로만 펄럭(안으로 파묻히지 않게) */
  let skinNode = -1, bodyNode = -1, headNode = -1, bodyInvBind = null;
  // V1900 C 사용자: 중절모도 움직임에 따라 흔들림 — 머리가 0.1초 전 자리에서 움직인 반대쪽으로 모자가 늦게 따라가며(옷자락과 같은 방식) 살짝 기울어짐. 미리 그리는 그림이라 시간으로만 계산
  function hatSwayOf(clip, time, pose) {
   if (headNode < 0) return R.identity(); const now = pose.get('head'), prev = cachedPose(clip, Math.max(0, time - .1)).get('head'); if (!now || !prev) return R.identity();
   const d = [0, 1, 2].map(k => prev[12 + k] - now[12 + k]), cl = (v, m) => Math.max(-m, Math.min(m, v)), off = [cl(d[0] * .45, .08), cl(d[1] * .35, .06), cl(d[2] * .3, .05)], tilt = cl(d[0] * 1.4, .22), pv = [now[12], now[13] + .95, now[14]];
   return R.multiply(R.transform({ translation: [pv[0] + off[0], pv[1] + off[1], pv[2] + off[2]], rotation: [0, 0, Math.sin(tilt / 2), Math.cos(tilt / 2)] }), R.transform({ translation: [-pv[0], -pv[1], -pv[2]] }));
  }
  function skirtPalette(clip, time, pose) {
   const base = pose.get(skinNode).pal, gain = root.__neonSkirtGain ?? 3 /* 사용자 비교표 '약 3' */, out = new Float32Array(base.length + (SKIRT_N + 1) * 16); out.set(base);
   const bodyPal = base.subarray(rig.skins[0].joints.indexOf(bodyNode) * 16, rig.skins[0].joints.indexOf(bodyNode) * 16 + 16);
   const now = pose.get('body'), prev = cachedPose(clip, time - SKIRT_LAG).get('body'), back = R.inverse(now), q = SKIRT_PIVOT;
   const was = R.point(back, R.point(prev, q)), lag = [was[0] - q[0], was[1] - q[1], was[2] - q[2]];
   const f0 = R.point(back, R.point(prev, [q[0], q[1], q[2] + 1])), yaw = Math.atan2(f0[0] - was[0], f0[2] - was[2]);
   const flare = gain * .6 * Math.max(0, lag[1]), twist = Math.max(-SKIRT_MAX, Math.min(SKIRT_MAX, yaw * gain * .5));
   const toP = R.transform({ translation: q }), fromP = R.transform({ translation: q.map(v => -v) }), turn = R.transform({ rotation: [0, Math.sin(twist / 2), 0, Math.cos(twist / 2)] });
   const o0 = R.point(now, q), sag = a => { const w = R.point(now, [q[0] + Math.sin(a), q[1], q[2] + Math.cos(a)]); return Math.min(.5, 2.2 * Math.max(0, o0[1] - w[1])); }; /* V2100 C 사용자: 조끼 아래 좀 더 처지게(1.2 → 2.2, 흔들림 한도와 따로 더함) */ /* V2099 C 사용자: 몸이 옆으로 누우면 아래쪽 옷자락이 아래로 처짐(땅 쪽을 향한 밑단만 바깥=아래로) */
   for (let k = 0; k < SKIRT_N; k++) {
    const a = k * 2 * Math.PI / SKIRT_N, nx = Math.sin(a), nz = Math.cos(a);
    const th = Math.max(-SKIRT_MAX, Math.min(SKIRT_MAX, gain * (lag[0] * nx + lag[2] * nz) + flare)) + sag(a) /* 몸이 있던 쪽(뒤처진 쪽) 밑단은 바깥, 반대쪽은 안쪽 */, s = Math.sin(th / 2);
    const tilt = R.transform({ rotation: [-nz * s, 0, nx * s, Math.cos(th / 2)] }); // 축 = 바깥 방향 × 위 → 밑단이 바깥으로
    out.set(R.multiply(bodyPal, R.multiply(toP, R.multiply(turn, R.multiply(tilt, fromP)))), (base.length / 16 + k) * 16);
   }
   out.set(bodyPal, (base.length / 16 + SKIRT_N) * 16); // 목걸이·음표 뼈 = 몸통 그대로(팔 따라 올리지 않음)
   if (VEST_PIVOT) { const vq = VEST_PIVOT, vTo = R.transform({ translation: vq }), vFrom = R.transform({ translation: vq.map(v => -v) }); for (let k = 0; k < SKIRT_N; k++) { const a = k * 2 * Math.PI / SKIRT_N, nx = Math.sin(a), nz = Math.cos(a), th = Math.max(0, Math.min(SKIRT_MAX, gain * (lag[0] * nx + lag[2] * nz) + flare)) + sag(a), s = Math.sin(th / 2), tilt = R.transform({ rotation: [-nz * s, 0, nx * s, Math.cos(th / 2)] }); out.set(R.multiply(bodyPal, R.multiply(vTo, R.multiply(tilt, vFrom))), (base.length / 16 + k) * 16); } } /* V1882 C: 짧은 조끼 밑단(1·2번 곡, 네온 치마 없음) = 옷자락 뼈를 조끼용(축 = 밑단 윗선, 바깥으로만)으로 덮어씀 */
   return out;
  }
  // V1846 C 사용자: 팔을 올리면 조끼도 같이 — 광장·진입 화면과 같은 규칙(더 높이 든 팔꿈치 기준, 통통 점프 0.6·다른 춤 0.7). 몸통·옷자락 뼈만 모양 그대로 위로(반지·손은 그대로)
  function vestPalette(clip, time, pose, pal) {
   const ws = AP.pose(rig, clip, Math.round(time * 60) / 60, true, null, 0, HS), lift = AP.vestLift(rig, ws, clip, /Headspin|BabyFreeze|AirChair|Toprock|SpinLand/.test(clip) ? 0 : /Jump|Hop/.test(clip) ? .6 : .7, true).lift; /* V2096 C: 비보이는 조끼 몸통 고정 */ if (!lift) return pal;
   const out = new Float32Array(pal), up = R.transform({ translation: [0, lift, 0] }), sk = rig.skins[0], bj = sk.joints.indexOf(bodyNode), n = sk.joints.length;
   for (const j of [bj, ...Array.from({ length: SKIRT_N }, (_, k) => n + k)]) out.set(R.multiply(up, pal.subarray(j * 16, j * 16 + 16)), j * 16);
   return out;
  }
  const loading = init().catch(e => { failed = true; console.warn('Neon dancers unavailable', e); });
  const GOLD = '#ffe07a'; // V1832 C 사용자: 동시 출현 색
  const LANE_COLORS = ['#086aff', '#ff1529', '#00ffc0', '#05e52e', '#a500ff', '#ff0099', '#eef3ff', '#00cfff', '#c3a8ff']; // V1828 C 사용자: 아래 버튼 색과 같게
  function pickMove(n) { if (n.danceMove != null) return n.danceMove; let m = Math.floor(Math.random() * MV.length); if (m === lastMove) m = (m + 1) % MV.length; lastMove = m; return m; }
  function track(n) { if (!live.has(n.id)) live.set(n.id, { n, lane: n.lane, move: -1, glass: (n.chordSize || 1) >= 2 ? 'star' : GLASSES[Math.floor(Math.random() * GLASSES.length)], gold: (n.chordSize || 1) >= 2 /* V1869 C 사용자: 두 칸 이상 동시 출현 = 금색 두더지 */ }); return live.get(n.id); } /* V1848 C 사용자: 두더지마다 선글라스 무작위 */
  // 같은 박자 동시 노트는 같은 춤(단체 춤)
  const chordMoves = new Map();
  let feverMirror = null;
  function hit(n, grade, t) { const d = track(n); d.hitAt = t; d.grade = grade; d.zapAt = grade === 'PERFECT' ? t + .12 : null; /* V2083 C: 버튼 레이저 도착 뒤 물듦 */ /* V2081 C 사용자: PERFECT 레이저가 관통할 때 두더지가 칸 색으로 잠깐 물듦 */ const key = n.targetTime.toFixed(3); if (!chordMoves.has(key)) { const mv = pickMove(n); chordMoves.set(key, d.gold && !GOLD_MOVES.includes(mv) ? GOLD_MOVES[mv % GOLD_MOVES.length] : mv); } d.move = chordMoves.get(key); } /* V1870 C 사용자: 금색 두더지는 춤 2가지만(미리 그리는 양 줄임) */
  function miss(n, t) { const d = track(n); d.missAt = t; }
  function clear() { shownStage = -1; board.dataset.danceStage = '0'; live.clear(); chordMoves.clear(); spots.forEach(s => { s.style.opacity = '0'; }); if (ctx2) ctx2.clearRect(0, 0, canvas.width, canvas.height); }
  const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  // 매 프레임: 다가오는 노트(박자 0.5초 전부터)·춤추는 노트를 그림
  // V1824 C 사용자: 춤 빠르기를 곡 박자에 맞춤 — 맞힌 뒤 1박 동안 춤 2박 분량을 재생(튕기는 순간이 박자에 떨어짐)
  let disposed = false, lastCombo = 0;
  function render(t, notes, renderCursor, bpm, combo) { if (disposed) return;
   { const st = stageFor(combo || 0); if (st !== shownStage) { shownStage = st; board.dataset.danceStage = String(st); } layoutGrid(); }
   const beat = 60 / (bpm || 120), danceLen = Math.max(.32, Math.min(.55, beat)), rate = 1 / beat;
   for (let id = renderCursor; id < notes.length; id++) { const n = notes[id]; if (n.targetTime - LEAD > t) break; if (n.state === 'pending') track(n); }
   { const c = combo || 0; if (c >= 10 && Math.floor(c / 10) > Math.floor(lastCombo / 10)) for (const d of live.values()) if (d.hitAt != null && t - d.hitAt < .15) { if (Math.floor(c / 10) % 2) d.spin = true; else d.tornado = true; } lastCombo = c; } /* V1886 C 사용자: 10·30·50… = 점프 회전, 20·40·60… = 회오리 타고 올라가며 사라짐 */ /* V1885 C 사용자: 10콤보마다 방금 맞힌 두더지가 점프 회전 + 회오리(미리 그린 그림을 돌리기만 — 새 그림 없음) */
   const spotLevel = new Float32Array(9);
   const list = [], targets = [];
   // V1832 C 사용자: 순서대로 오는 것과 동시 출현 구분 — 아직 안 누른 두더지를 박자 순으로 차례(0=지금 누를 것), 다음 차례는 흐리게. 같은 박자(동시)는 조명·발판·두더지 빛 모두 금색(연결선은 지저분해서 뺌)
   const times = []; for (const d of live.values()) if (d.hitAt == null && d.missAt == null && d.n.state === 'pending') times.push(+d.n.targetTime.toFixed(3)); const order = [...new Set(times)].sort((a, b) => a - b);
   const rankOf = n => Math.max(0, order.indexOf(+n.targetTime.toFixed(3))), RANK_ALPHA = [1, .42, .2], RANK_LIGHT = [1, .3, .12];
   const isChord = n => (n.chordSize || 1) >= 2, colorOf = d => isChord(d.n) ? GOLD : LANE_COLORS[d.lane]; const padGold = new Uint8Array(9);
   for (const [id, d] of live) {
    const n = d.n; let alpha, light, clip = 'Idle', time = 0, scale = 1, tilt = 0;
    let spin = 0, lift = 0, whirl = -1, hp = -1, yawK = -1; if (d.hitAt != null && d.holdUntil && t < d.holdUntil) { const mv = MV[d.move], hs = n.hold >= 2.5 && d.hsPick; clip = hs ? 'DanceHeadspin' : mv[0]; time = hs ? Math.min(3.95, Math.max(0, (t - n.targetTime) / n.hold) * 4) : mv[1] + ((t - d.hitAt) * rate) % 1.1; alpha = 1; /* V2098 C 사용자: 3초 롱노트 = 헤드스핀 한 줄(날아 거꾸로 → 3바퀴 → 눕기 → 일어남)을 누르는 길이에 맞춰 */ light = 1.15; scale = 1 + .05 * Math.sin((t - d.hitAt) * 6); spotLevel[d.lane] = 1; hp = Math.max(0, Math.min(1, (t - n.targetTime) / n.hold)); } /* V1885 C 사용자: 롱노트 누르는 동안 춤 계속(미리 그린 춤 반복) */ else if (d.hitAt != null) { const k = (t - d.hitAt) / (d.tornado ? Math.max(1.1, danceLen) : d.spin ? Math.max(.75, danceLen) : danceLen); if (d.tornado && k < 1) { const e = ease(k), ya = (k * k * 6 + k * 2) * Math.PI; yawK = ((Math.round(ya / (Math.PI * 2 / YAW_N)) % YAW_N) + YAW_N) % YAW_N; lift = e * 1.5; whirl = Math.min(.99, k * .9); } /* V1887 C 사용자: 회오리 = 팽이처럼 세로축으로 돌며 올라감(그림이 뒤집히지 않음) */ else if (d.spin && k < 1) { const e = ease(Math.min(1, k / .8)); spin = e * 2 * Math.PI * (d.lane % 2 ? -1 : 1); lift = Math.sin(Math.min(1, k / .8) * Math.PI) * .35; whirl = k; } if (k >= 1) { live.delete(id); continue; } const mv = MV[d.move]; clip = mv[0]; time = mv[1] + (t - d.hitAt) * rate; alpha = d.tornado ? 1 - ease((k - .5) / .5) : d.spin ? 1 - ease((k - .75) / .25) : 1 - ease((k - .2) / .8); light = 1.15; scale = d.tornado ? 1 - .65 * ease(Math.max(0, (k - .25) / .75)) /* 회오리: 빨려 올라가며 작아지고 사라짐 */ : 1 + .08 * Math.sin(Math.min(1, k * 2) * Math.PI); spotLevel[d.lane] = Math.max(spotLevel[d.lane], 1 - k); }
    else if (d.missAt != null || n.state === 'miss') { if (d.missAt == null) d.missAt = t; const k = (t - d.missAt) / MISS_OUT; if (k >= 1) { live.delete(id); continue; } alpha = .8 * (1 - k); light = .45; tilt = .35 * ease(k) * (n.lane % 2 ? 1 : -1); time = t; }
    else if (n.state === 'pending') { if (n.hold > 0) hp = -2; const u = ease((t - (n.targetTime - LEAD)) / LEAD), rk = Math.min(2, rankOf(n)); alpha = (.35 + .65 * u) * RANK_ALPHA[rk]; light = .35 + .8 * Math.max(0, 1 - Math.abs(t - n.targetTime) / .12) * .9 + .25 * u; time = t; spotLevel[d.lane] = Math.max(spotLevel[d.lane], .18 + .5 * u + (Math.abs(t - n.targetTime) < .1 ? .4 : 0)); }
    else { live.delete(id); continue; }
    if (isChord(n)) padGold[d.lane] = 1;
    list.push({ lane: d.lane, glass: d.glass, gold: d.gold, color: colorOf(d), fading: d.hitAt != null || d.missAt != null, alpha, light, clip, time, scale, tilt, spin, lift, whirl, hp, yawK, tt: n.targetTime, hl: n.hold || 0, zap: d.zapAt != null && t >= d.zapAt ? Math.max(0, 1 - (t - d.zapAt) / .45) : 0, lit: d.hitAt != null ? 1 - (t - d.hitAt) / danceLen : d.missAt != null ? 0 : Math.max(0, Math.min(1, .3 + .7 * Math.max(0, (t - (n.targetTime - LEAD)) / LEAD))) });
    targets.push({ lane: d.lane, color: colorOf(d), level: d.hitAt != null ? .55 * alpha : d.missAt != null ? .15 * alpha : (.18 + .32 * Math.max(0, (t - (n.targetTime - LEAD)) / LEAD) + (Math.abs(t - n.targetTime) < .1 ? .2 : 0)) * RANK_LIGHT[Math.min(2, rankOf(n))] });
   }
   const lift = +board.style.getPropertyValue('--combo-lift') || 0; /* V1892 C 사용자: 콤보 단계만큼 위 발판이 더 밝게(발판 밝기 값에 더함 — 매 프레임 하던 계산 그대로, 부담 없음) */ for (let i = 0; i < 9; i++) { const v = Math.min(1, spotLevel[i]); const s = spots[i]; const o = v.toFixed(2), lo = Math.min(1, v + lift).toFixed(2); if (s.style.opacity !== o) { s.style.opacity = o; s.style.setProperty('--spot-color', LANE_COLORS[i]); } if (floors[i]._lit !== lo) { floors[i]._lit = lo; floors[i].style.setProperty('--lit', lo); if (!feverMirror) feverMirror = [board.querySelectorAll('.rb-fever-sparks')]; feverMirror.forEach(list => list[i] && list[i].style.setProperty('--lit', lo)); } } /* V2084 C 사용자: 원 색·번개도 발판 밝기와 똑같이(값이 바뀔 때만) */
   for (let i = 0; i < 9; i++) { const g = padGold[i] ? 'gold' : 'lane'; if (floors[i].dataset.tone !== g) { floors[i].dataset.tone = g; floors[i].style.backgroundImage = 'url("assets/rhythm-b/' + (padGold[i] ? 'circuit-rim-2' : 'circuit-rim-' + i + ([2, 6, 8].includes(i) ? '-v1833' : '')) + '.svg")'; } } /* 동시 출현 발판 = 금색 회로판 */
   aimFixtures(t, targets);
   if (!ready || failed) return;
   const preHold = []; for (let id = renderCursor; id < notes.length; id++) { const n = notes[id]; if (n.spawnTime > t) break; if (n.hold > 0 && n.state === 'pending' && !live.has(n.id)) preHold.push(n); } /* V1886 C 사용자: HOLD 는 제일 먼저 — 노트가 출발하는 순간부터(두더지 나오기 전) 발판에 HOLD·빈 고리 */
   const EXT = 480 /* V2067 C: 그림판 위쪽 여유(판 좌표 1.6칸 = 회오리 높이) — style.css .rb-dancers 와 같은 값 */, bw = gridObs && boardW ? boardW : board.clientWidth, bh = gridObs && boardW ? boardH : board.clientHeight /* V2253 C 사용자: fps — 판 크기 바뀔 때만 읽은 값 */, dpr = Math.min(root.devicePixelRatio || 1, 2), ch = bh * (936 + EXT) / 2078; /* V1831 C 사용자: 흐림 → 휴대폰 선명도(최대 2배) */
   const w = Math.round(bw * dpr), h = Math.round(ch * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
   ctx2.clearRect(0, 0, w, h); makeBudget = 1; /* V1883 C 사용자 FPS: 한 화면에 새로 그리는 춤 그림은 1장까지 */
   const cell = 300 / 952 * w; ensureSprites(cell); /* V2112 C 사용자: 6번 곡 첫 두더지 때 느려짐 — 미리 그리기를 첫 두더지가 나올 때가 아니라 곡 시작부터 */
   if (!list.length && !preHold.length) return;
   for (const n of preHold) { const cx = (26 + (n.lane % 3) * 300 + 150) / 952 * w, cy = (EXT + 26 + Math.floor(n.lane / 3) * 300 + 150) / 952 * w, col = (n.chordSize || 1) >= 2 ? GOLD : LANE_COLORS[n.lane]; holdRing(cx, cy + FEET * cell, cell, col, -2, n.hold); holdText(cx, cy, cell, col, t); holdCount(cx, cy + FEET * cell, cell, col, n.targetTime - t, 60 / (bpm || 120)); }
   for (const m of list) {
    const sp = m.yawK >= 0 ? yawSprite(m.glass, m.gold, m.yawK) : sprite(m.clip, m.time, m.glass, m.gold); if (!sp) continue;
    const cx = (26 + (m.lane % 3) * 300 + 150) / 952 * w, cy = (EXT + 26 + Math.floor(m.lane / 3) * 300 + 150) / 952 * w, feet = FEET * cell, ox = -spriteW / 2, oy = -TOP * cell - feet;
    if (m.whirl >= 0) whirlFx(cx, cy + feet, cell, m.color, m.whirl); /* V1885 C: 발밑에서 칸 색 회오리 */
    if (m.hp !== -1) holdRing(cx, cy + feet, cell, m.color, m.hp, m.hl); /* V1885 C 사용자: 롱노트 게이지 고리(길이만큼 그려진 빈 고리 → 누르는 동안 차오름) */
    ctx2.save(); ctx2.translate(cx, cy + feet); if (m.tilt) ctx2.rotate(-m.tilt); if (m.spin || m.lift) { const pv = feet * 1.2; ctx2.translate(0, -m.lift * cell - pv); ctx2.rotate(m.spin); ctx2.translate(0, pv); } /* V1885 C: 몸 가운데를 축으로 돌며 튀어 오름 */ if (m.scale !== 1) ctx2.scale(m.scale, m.scale); { const bs = m.yawK >= 0 ? 1 : BBS(m.clip); if (bs !== 1) ctx2.scale(1 / bs, 1 / bs); }
    // V1840 C 사용자: 발판이 두더지 앞에 보임 — 나타나는 두더지·다음 차례 두더지를 반투명(뒤 발판이 비침) 대신 불투명하게 그리고 어둡게만 함. 사라질 때만 투명
    const vis = Math.max(0, Math.min(1, m.alpha * Math.min(1, m.light)));
    if (m.fading) { ctx2.globalAlpha = vis; ctx2.drawImage(sp, ox, oy); }
    else { ctx2.globalAlpha = 1; ctx2.drawImage(sp, ox, oy); if (vis < .99) { tintCtx.globalCompositeOperation = 'copy'; tintCtx.globalAlpha = 1; tintCtx.drawImage(sp, 0, 0); tintCtx.globalCompositeOperation = 'source-atop'; tintCtx.fillStyle = '#05060c'; tintCtx.fillRect(0, 0, spriteW, spriteH); ctx2.globalAlpha = (1 - vis) * .9; ctx2.drawImage(tintC, ox, oy); } }
    // V1839 C 사용자: 조명 방식만 V1830 으로 복귀 — 두더지 몸에 칸 색 물들임 없음(선명도·금색·차례·칸 색은 유지)
    if (m.zap > 0) { tintCtx.globalCompositeOperation = 'copy'; tintCtx.globalAlpha = 1; tintCtx.drawImage(sp, 0, 0); tintCtx.globalCompositeOperation = 'source-atop'; tintCtx.fillStyle = board.classList.contains('rb-fever') ? '#ffd21f' : LANE_COLORS[m.lane] /* V2085 C 피버 = 금색 */; tintCtx.fillRect(0, 0, spriteW, spriteH); ctx2.globalAlpha = m.zap * .7; ctx2.drawImage(tintC, ox, oy); } /* V2081 C: 레이저 관통 = 칸 색 물들임(0.45초 동안 옅어짐) */
    if (m.light > 1) { ctx2.globalCompositeOperation = 'lighter'; ctx2.globalAlpha = Math.min(1, m.alpha * (m.light - 1) * .6); ctx2.drawImage(sp, ox, oy); }
    ctx2.restore();
    if (m.hp === -2) { holdText(cx, cy, cell, m.color, t); holdCount(cx, cy + feet, cell, m.color, m.tt - t, 60 / (bpm || 120)); } /* V1885 C 사용자: 롱노트 = 나타날 때 HOLD 글자(누르면 사라짐) */
   }
  }
  // V1830 C 사용자 FPS: 두더지를 매 화면 3D 로 새로 그리지 않음 — 휴대폰에서 같은 3D 로 장면마다 한 번만 그려 두고(초당 20장 분량) 붙여 씀
  // V1831 C: 휴대폰 선명도로 그리되 두더지 둘레 빈 공간은 잘라냄(가로 0.9칸 × 세로 0.95칸) — 메모리 절약
  const FPS_S = 20, HS_FPS = 40, fpsOf = c => c === 'DanceHeadspin' ? HS_FPS : FPS_S /* V2102 C 사용자: 헤드스핀 거꾸로 돌 때 끊김 → 이 춤만 1초 40장(한 장에 19도) */, FEET = .344, TOP = .5 + HAT_ROOM, CW = .9, CH = .95 + HAT_ROOM, BBS = clip => /Headspin|BabyFreeze|AirChair|SpinLand/.test(clip) ? .62 : 1; /* V2101 C 사용자: 비보이 동작 때 두더지 잘림 → 그림 칸은 그대로(메모리), 큰 동작만 발 기준 0.62배로 그리고 화면에서 다시 키움 */ let spriteW = 0, spriteH = 0, spriteCell = 0; const sprites = new Map(); let warmJobs = null;
  const tintC = document.createElement('canvas'), tintCtx = tintC.getContext('2d');
  function ensureSprites(cell) {
   const W = Math.round(cell * CW), H = Math.round(cell * CH); if (W === spriteW && H === spriteH) return; spriteW = W; spriteH = H; spriteCell = cell; sprites.clear(); glc.width = W; glc.height = H; tintC.width = W; tintC.height = H;
   warmJobs = []; for (const gold of [true, false]) for (const g of gold ? ['star'] : GLASSES) for (let yk = 1; yk < YAW_N; yk++) warmJobs.push(['Idle', 0, g, gold, yk]); /* 회오리 방향 그림 */ for (const gold of [true, false]) /* V1883 C 사용자: 금색(동시 출현) 그림을 먼저 — 한꺼번에 여러 마리라 즉석 그리기가 몰림 */ for (const g of gold ? ['star'] : GLASSES) { for (let f = 0; f < 2 * FPS_S; f++) warmJobs.push(['Idle', f, g, gold]); MV.forEach(([clip, start], mi) => { if (gold && !GOLD_MOVES.includes(mi)) return; const f0 = Math.round(start * FPS_S); for (let f = f0; f <= f0 + Math.ceil(1.15 * FPS_S); f++) warmJobs.push([clip, f, g, gold]); }); for (let f = 0; f <= 4 * HS_FPS; f++) warmJobs.push(['DanceHeadspin', f, g, gold]); /* V2098 C: 롱노트 헤드스핀 4초 분량도 미리 그림 */ } /* V1870 C 사용자: FPS — 금색은 별 선글라스·춤 2가지만 */ /* V1869 C: 금색 두더지도 미리 그림(일반 먼저) */
   { const rank = j => j[4] != null ? 2 : j[0] === 'Idle' ? 0 : j[0] === 'DanceHeadspin' ? 3 : 1; warmJobs.sort((a, b) => rank(a) - rank(b)); } /* V2112 C: 처음 쓰는 대기 → 춤 → 회오리 → 헤드스핀 순(같은 단계 안에선 금색 먼저 그대로) */
   (function step() { if (!warmJobs || !warmJobs.length) return; const deadline = performance.now() + 6; while (warmJobs.length && performance.now() < deadline) { const [c, fr, g, gd, yk] = warmJobs.shift(); makeSprite(c, fr, g, gd, yk ?? -1); } if (warmJobs.length) setTimeout(step, 16); })();
  }  /* V1885 C 사용자: 10콤보 회오리 — 소용돌이 빛줄기 3개 + 반짝이(2D 선 몇 개라 부담 거의 없음) */
  function holdRing(x, y, cell, color, p, len) {
   const total = Math.min(1, len / 3) * 2 * Math.PI, a0 = -Math.PI / 2, rx = cell * .42, ry = cell * .14; ctx2.save(); ctx2.globalCompositeOperation = 'lighter'; ctx2.strokeStyle = color; ctx2.lineCap = 'round';
   ctx2.globalAlpha = .45; ctx2.lineWidth = cell * .022; ctx2.beginPath(); ctx2.ellipse(x, y, rx, ry, 0, a0, a0 + total); ctx2.stroke();
   if (p > 0) { const blink = p > 1 - .3 / Math.max(.3, len) ? .5 + .5 * Math.sin(performance.now() / 45) : 0; ctx2.globalAlpha = .95; ctx2.lineWidth = cell * .055; ctx2.strokeStyle = blink ? 'rgba(255,255,255,' + (.6 + .4 * blink).toFixed(2) + ')' : color; ctx2.beginPath(); ctx2.ellipse(x, y, rx, ry, 0, a0, a0 + total * p); ctx2.stroke(); } /* 다 차기 0.3초 전부터 하얗게 깜빡 = 곧 떼도 됨 */
   { const ae = a0 + total; ctx2.globalAlpha = 1; ctx2.fillStyle = '#fff'; ctx2.beginPath(); ctx2.arc(x + Math.cos(ae) * rx, y + Math.sin(ae) * ry, cell * .035, 0, 6.283); ctx2.fill(); } /* V1886 C 사용자: 손 떼는 지점 = 고리 끝 하얀 점(여기까지 차면 성공) */
   ctx2.restore();
  }
  function holdText(cx, cy, cell, color, t) { ctx2.save(); ctx2.font = '900 ' + Math.round(cell * .16) + 'px sans-serif'; ctx2.textAlign = 'center'; ctx2.lineJoin = 'round'; ctx2.globalAlpha = .7 + .3 * Math.sin(t * 12); ctx2.lineWidth = cell * .035; ctx2.strokeStyle = '#fff'; ctx2.strokeText('HOLD', cx, cy - cell * .5); ctx2.fillStyle = color; ctx2.fillText('HOLD', cx, cy - cell * .5); ctx2.restore(); }
  /* V1889 C 사용자: 롱노트 시작 전 3, 2, 1 — 도착 3박 전부터 1박마다, 발판 고리 가운데 큰 숫자 */
  function holdCount(x, y, cell, color, remain, beat) { const c = Math.ceil(remain / beat - 1e-3); if (c < 1 || c > 3) return; const f = 1 - (c - remain / beat); ctx2.save(); ctx2.textAlign = 'center'; ctx2.textBaseline = 'middle'; ctx2.lineJoin = 'round'; const s = cell * (.26 + .08 * Math.max(0, f)); ctx2.font = '900 ' + Math.round(s) + 'px sans-serif'; ctx2.globalAlpha = .55 + .45 * Math.max(0, Math.min(1, f * 1.5)); ctx2.lineWidth = cell * .04; ctx2.strokeStyle = '#fff'; ctx2.strokeText(String(c), x, y - cell * .05); ctx2.fillStyle = color; ctx2.fillText(String(c), x, y - cell * .05); ctx2.restore(); }
  function hold(n, until) { const d = track(n); d.holdUntil = until; if (d.hsPick == null) d.hsPick = Math.random() < .5; } /* V2099 C 사용자: 롱노트 춤은 헤드스핀·기존 춤 중 무작위 */
  function unhold(n, t, ok) { const d = live.get(n.id); if (!d) return; d.holdUntil = 0; d.hitAt = t; d.spin = !!ok; } /* 끝까지 누르면 마무리 회전 */
  function whirlFx(x, y, cell, color, k) {
   const a = Math.max(0, 1 - k) * Math.min(1, k * 4); if (a <= 0) return; ctx2.save(); ctx2.globalCompositeOperation = 'lighter'; ctx2.strokeStyle = color; ctx2.fillStyle = color; ctx2.lineCap = 'round';
   for (let i = 0; i < 3; i++) { ctx2.globalAlpha = a * .8; ctx2.lineWidth = cell * .025; ctx2.beginPath(); for (let s = 0; s <= 24; s++) { const u = s / 24, ang = k * 9 + i * 2.094 + u * 5, r = cell * (.42 - .26 * u), yy = y - u * cell * .95 - k * cell * .2; const px = x + Math.cos(ang) * r, py = yy + Math.sin(ang) * r * .32; if (s) ctx2.lineTo(px, py); else ctx2.moveTo(px, py); } ctx2.stroke(); }
   for (let i = 0; i < 10; i++) { const u = ((i * .37 + k * 1.6) % 1), ang = k * 11 + i * 1.7, r = cell * (.45 - .25 * u); ctx2.globalAlpha = a * (1 - u); ctx2.beginPath(); ctx2.arc(x + Math.cos(ang) * r, y - u * cell * 1.05 + Math.sin(ang) * r * .3, cell * .018, 0, 6.283); ctx2.fill(); }
   ctx2.restore();
  }
  function frameOf(clip, time) { let fr = Math.round(time * fpsOf(clip)); if (clip === 'Idle') fr = ((fr % (2 * FPS_S)) + 2 * FPS_S) % (2 * FPS_S); return fr; }
  let makeBudget = 1; function sprite(clip, time, glass = GLASSES[0], gold = false) { const fr = frameOf(clip, time), K = f => clip + '|' + f + '|' + glass + (gold ? '|g' : ''), have = sprites.get(K(fr)); if (have) return have; if (makeBudget > 0) { makeBudget--; return makeSprite(clip, fr, glass, gold); } for (let d = 1; d <= 6; d++) { const c = sprites.get(K(fr - d)) || sprites.get(K(fr + d)); if (c) return c; } return sprites.get(clip + '|' + fr + '|' + glass) || sprites.get('Idle|' + (fr % (2 * FPS_S)) + '|' + glass + (gold ? '|g' : '')) || sprites.get('Idle|0|' + glass + (gold ? '|g' : '')) || sprites.get('Idle|0|' + glass) || makeSprite(clip, fr, glass, gold); } /* V2112 C: 1장 넘으면 대기 그림으로 잠깐 대신(한 화면에 여러 장 그리다 멈칫하던 것) */ /* V1883 C: 1장 넘으면 바로 옆 장면(±6)·일반 색 그림으로 잠깐 대신, 다음 화면에 그림 */
  const YAW_N = 12; /* V1887 C 사용자: 회오리 = 세로축(y) 회전 — 서 있는 자세 한 장면을 12방향으로 미리 그림 */
  function yawSprite(glass, gold, yk) { const k = 'Idle|0|' + glass + (gold ? '|g' : '') + '|y' + yk; return sprites.get(k) || (makeBudget > 0 ? (makeBudget--, makeSprite('Idle', 0, glass, gold, yk)) : sprites.get('Idle|0|' + glass + (gold ? '|g' : '')) || makeSprite('Idle', 0, glass, gold, yk)); }
  const inkBounds = new Float32Array(4);
  function makeSprite(clip, fr, glass = GLASSES[0], gold = false, yk = -1) {
   const key = clip + '|' + fr + '|' + glass + (gold ? '|g' : '') + (yk >= 0 ? '|y' + yk : ''); let c = sprites.get(key); if (c) return c; const W = spriteW, H = spriteH; if (!W) return null;
   const target = inkPass?.prepare(W,H); gl.bindFramebuffer(gl.FRAMEBUFFER,target || null); gl.useProgram(spriteProgram);
   gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
   const P = R.identity(), ppu = spriteCell / 3.2; P[0] = 2 * ppu / W; P[5] = 2 * ppu / H; P[10] = -2 / 50; P[12] = 0; P[13] = 2 * (H - TOP * spriteCell) / H - 1; /* 몸 가운데 = 위에서 0.5칸 */
   const bs = yk >= 0 ? 1 : BBS(clip), M = R.identity(); M[0] = bs; M[5] = bs; M[13] = (1 - 2 * (TOP + FEET) * spriteCell / H) * (1 - bs); /* 발 줄(화면에 놓는 기준점)을 축으로 줄임 */
   gl.uniformMatrix4fv(U.VP, false, R.multiply(R.multiply(M, P), R.lookAt([0, 1.2, 8], [0, 1.1, 0])));
   const pose = cachedPose(clip, fr / fpsOf(clip)), ya = yk >= 0 ? yk * Math.PI * 2 / YAW_N : 0, S = MUFF ? SIZE * MUFF_S : SIZE; let inst = R.transform({ translation: [0, MUFF ? MUFF_DY : 0, 0], scale: [S, S, S], rotation: [0, Math.sin(ya / 2), 0, Math.cos(ya / 2)] });
   gl.uniform1f(U.Light, 1); gl.uniform1f(U.Alpha, 1); gl.uniform3fv(U.Tint, [0, 0, 0]); let lastNode = -1, spinNow = 0;
   { /* 렌즈 반짝임: 춤 조각 시작 후 0.05~0.45초(클립 시간) 동안 빛줄기가 지나감 */ const tm = fr / fpsOf(clip); let st = -1; for (const [c, s] of MV) if (c === clip && s <= tm + 1e-6 && s > st) st = s; const g = st < 0 ? -1 : (tm - st - .05) / .4; gl.uniform1f(U.Glint, g >= 0 && g <= 1 ? g : -1); gl.uniform1f(U.Spin, spinNow = glass === 'star' && OUTFIT !== 'suit' ? tm * Math.PI / 5 : 0); /* V1854 C 사용자: 별 천천히 회전 1초 36° — 대기 2초 반복 = 72°(별 한 칸)라 이음매 없음 */ }
   const skirtPal = MUFF ? pose.get(skinNode).pal : skirtPalette(clip, fr / fpsOf(clip), pose), clothPal = MUFF ? skirtPal : vestPalette(clip, fr / fpsOf(clip), pose, skirtPal), hatSway = MUFF ? R.identity() : hatSwayOf(clip, fr / fpsOf(clip), pose); /* V2064 C: 목도리 두더지는 코트·머리카락이 뼈로 움직임(옷자락·조끼·모자 흔들기 계산 없음) */
   if (hatFit) { /* 거꾸로 도는 춤: 모자가 바닥(y=0) 아래로 묻히지 않게 그만큼 올림 */ const m = R.multiply(inst, R.multiply(hatSway, R.multiply(pose.get(headNode).world, hatFit))), low = Math.min(...[[0, 0], [.28, 0], [-.28, 0], [0, .28], [0, -.28]].map(([x, z]) => R.point(m, [x, hatTop, z])[1])); if (low < 0) inst = R.multiply(R.transform({ translation: [0, -low, 0] }), inst); }
   for (const pt of parts) { if (pt.glass && pt.glass !== glass && pt.glass !== glass + 'Rim') continue; /* V1853 C 사용자: 비치처럼 테두리(별 노랑·동그라미 검정) */ gl.uniform1i(U.Ink, !!target && !pt.skipInk && !pt.glass); gl.bindVertexArray(pt.vao); const key = pt.node + (pt.cloth ? 'c' : '') + (pt.hat ? 'h' : '') + (pt.round ? 'r' + !!pt.blades : ''); if (pt.round) gl.uniform1f(U.Spin, 1 + fr / fpsOf(clip)); if (key !== lastNode) { lastNode = key; const e = pose.get(pt.node), at = pt.hat ? R.multiply(hatSway, e.world) : e.world, mm = R.multiply(inst, pt.round ? R.multiply(at, pt.blades ? R.multiply(hatFit, HATS.blade(R, pt.blades, fr / fpsOf(clip))) : hatFit) : at); gl.uniformMatrix4fv(U.Model, false, mm); gl.uniformMatrix3fv(U.Normal, false, R.normals(mm)); gl.uniform1i(U.Skin, !!e.pal); if (e.pal) gl.uniformMatrix4fv(U.Bones, false, pt.node === skinNode ? (pt.cloth ? clothPal : skirtPal) : e.pal); } gl.uniform4fv(U.Color, gold && pt.hair ? HAIR_GOLD : pt.color); gl.uniform1i(U.Gold, gold && ((pt.cloth && !pt.glass) || !!pt.goldKey)); gl.uniform4f(U.GoldKey, 0, 0, 0, pt.goldKey ? 1 : 0); if (pt.tex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, pt.tex); gl.uniform1i(U.Tex, 0); } gl.uniform1i(U.UseTex, pt.tex ? 1 : 0); if (pt.glass === glass) { gl.enable(gl.CULL_FACE); gl.depthMask(false); } gl.drawElements(gl.TRIANGLES, pt.count, gl.UNSIGNED_INT, 0); if (pt.round) gl.uniform1f(U.Spin, spinNow); if (pt.glass === glass) { gl.disable(gl.CULL_FACE); gl.depthMask(true); } } /* V1852 C: 렌즈 뒷면 겹침 막아 투명도 고르게 */ gl.uniform1i(U.UseTex, 0);
   c = document.createElement('canvas'); c.width = W; c.height = H; const cx2 = c.getContext('2d');
   /* V1848 C 사용자: 야광 번짐 — 형광 부분만 한 번 더 그려 흐리게 번진 빛을 아래에 깔고 위에 본 그림 */
   if (target) { inkBounds[2]=W; inkBounds[3]=H; inkPass.present(null,inkBounds,1,1,Math.max(1,spriteCell*.013)); gl.useProgram(spriteProgram); }
   gl.clear(gl.DEPTH_BUFFER_BIT); const body = document.createElement('canvas'); body.width = W; body.height = H; body.getContext('2d').drawImage(glc, 0, 0);
   gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniform1i(U.GlowOnly, 1); lastNode = -1;
   for (const pt of parts) { if (!pt.cloth || (pt.glass && pt.glass !== glass)) continue; gl.bindVertexArray(pt.vao); if (lastNode !== 'c') { lastNode = 'c'; const e = pose.get(pt.node), mm = R.multiply(inst, e.world); gl.uniformMatrix4fv(U.Model, false, mm); gl.uniformMatrix3fv(U.Normal, false, R.normals(mm)); gl.uniform1i(U.Skin, 1); gl.uniformMatrix4fv(U.Bones, false, clothPal); } gl.uniform4fv(U.Color, gold && pt.hair ? HAIR_GOLD : pt.color); gl.uniform1i(U.Gold, gold && ((pt.cloth && !pt.glass) || !!pt.goldKey)); gl.uniform4f(U.GoldKey, 0, 0, 0, pt.goldKey ? 1 : 0); if (pt.glass === glass) { gl.enable(gl.CULL_FACE); gl.depthMask(false); } gl.drawElements(gl.TRIANGLES, pt.count, gl.UNSIGNED_INT, 0); if (pt.glass === glass) { gl.disable(gl.CULL_FACE); gl.depthMask(true); } } /* V1852 C: 렌즈 뒷면 겹침 막아 투명도 고르게 */
   gl.uniform1i(U.GlowOnly, 0); const blur = Math.max(2, Math.round(W * .02));
   cx2.filter = 'blur(' + blur + 'px)'; cx2.globalAlpha = .9; cx2.drawImage(glc, 0, 0); cx2.drawImage(glc, 0, 0); cx2.filter = 'none'; cx2.globalAlpha = 1; cx2.drawImage(body, 0, 0); sprites.set(key, c); return c;
  }  /* V1884 C 사용자: 곡 바꾸면 앞 곡 두더지 세트(3D 화면·미리 그린 그림 수백 장)를 지움 — 쌓이면 휴대폰 메모리 넘침 */
  function dispose() { disposed = true; ready = false; gridObs?.disconnect(); warmJobs = null; sprites.clear(); poseCache.clear(); try { inkPass?.dispose(); gl && gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch (e) { /* 이미 사라진 화면 */ } }
  function zapAll(t) { live.forEach(d => { d.zapAt = t; }); } /* V2085 C 사용자: 피버 시작 = 보이는 두더지 전부 물듦 */
  return { render, hit, miss, clear, dispose, hold, unhold, loading, zapAll, ready: () => ready, debugSprite: (clip, time, cell, glass, gold) => { ensureSprites(cell); warmJobs = []; sprites.clear(); return makeSprite(clip, frameOf(clip, time), glass || GLASSES[0], !!gold); } /* 검토용: 춤 한 장면 그림 */ };
 }
 MG.RhythmBDancers = { create };
})(window);
