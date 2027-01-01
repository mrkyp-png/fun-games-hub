// V2314 C 사용자: 섬 사이 바닷속에 큰 바다 동물 네 마리 — 등에 국기 빈칸이 있고, 모은 나라의 국기로 채워진다. 하늘로 올라갈수록 또렷하게 보인다(약 70m 에서 전부).
// 국기 = flag-icons 7.10.0(MIT, vendor/flag-icons/LICENSE.txt) 195개를 한 장에 16칸씩(flags-v2314.webp, 도구 review/flags/atlas.cjs).
// 동물 = 이미지젠 그림 네 장을 한 장으로(sea-animals-v2314.webp), 빈칸 자리는 도구 review/flags/slots-grid.py 가 계산.
(function (root) {
  'use strict';
  const KEY = 'mole.flags';
  // 유엔 회원국 193 + 참관국 2(바티칸·팔레스타인). 순서 = 그림 칸 번호 — 바꾸지 말 것
  const CODES = ('kr jp fr it de gb us ca br au es se ch nl gr pt tr in cn mx ar za eg ke ng ma sa ae il jo af al dz ad ao ag am '
    + 'at az bs bh bd bb by be bz bj bt bo ba bw bn bg bf bi cv kh cm cf td cl co km cg cd cr ci hr cu cy cz dk dj dm '
    + 'do ec sv gq er ee sz et fj fi ga gm ge gh gd gt gn gw gy ht hn hu is id ir iq ie jm kz ki kp kw kg la lv lb ls '
    + 'lr ly li lt lu mg mw my mv ml mt mh mr mu fm md mc mn me mz mm na nr np nz ni ne mk no om pk pw pa pg py pe ph '
    + 'pl qa ro ru rw kn lc vc ws sm st sn rs sc sl sg sk si sb so ss lk sd sr sy tj tz th tl tg to tt tn tm tv ug ua '
    + 'uy uz vu ve vn ye zm zw va ps').split(' ');
  // 한 마리 48~49개(사용자 "40~50개"). slots = 등 위 빈칸 [앞뒤, 좌우, …](몸길이 1 기준), 바둑판으로 반듯하게(V2316 C 사용자 "규칙적으로"). 국기는 아무 칸에나 붙음(V2323 C 사용자 "순서대로가 아니고"). x·z·round = 헤엄치는 원(섬과 안 겹치게 review/flags/route.py 로 계산), lap = 한 바퀴 초, prize = 다 채우면 주는 무기
  const ANIMALS = [
    { id: 'whale', name: ['아시아', 'Asia'], prize: ['alipunch'], x: -43, z: -43, round: 10, lap: 70, start: 0.2, length: 42, uv: [0.00586, 0.00732, 0.48828, 0.44949], aspect: 0.614, flag: 0.057,
      codes: 'jp kr cn in id th vn ph my sg mn np lk bd bt mv mm kh la bn tl kp kz kg tj tm uz af pk ir iq sy lb jo il ps sa ye om ae qa bh kw tr cy ge am az'.split(' '),
      slots: [0.4149, -0.0225, 0.4149, 0.0222, 0.3539, -0.0673, 0.3539, -0.0225, 0.3539, 0.0222, 0.3539, 0.0669, 0.2929, -0.0673, 0.2929, -0.0225,
        0.2929, 0.0222, 0.2929, 0.0669, 0.2319, -0.112, 0.2319, -0.0673, 0.2319, -0.0225, 0.2319, 0.0222, 0.2319, 0.0669, 0.2319, 0.1117,
        0.1709, -0.112, 0.1709, -0.0673, 0.1709, -0.0225, 0.1709, 0.0222, 0.1709, 0.0669, 0.1709, 0.1117, 0.1099, -0.112, 0.1099, -0.0673,
        0.1099, -0.0225, 0.1099, 0.0222, 0.1099, 0.0669, 0.1099, 0.1117, 0.0489, -0.112, 0.0489, -0.0673, 0.0489, -0.0225, 0.0489, 0.0222,
        0.0489, 0.0669, 0.0489, 0.1117, -0.0121, -0.112, -0.0121, -0.0673, -0.0121, -0.0225, -0.0121, 0.0222, -0.0121, 0.0669, -0.0121, 0.1117,
        -0.0731, -0.0673, -0.0731, -0.0225, -0.0731, 0.0222, -0.0731, 0.0669, -0.1341, -0.0673, -0.1341, -0.0225, -0.1341, 0.0222, -0.1341, 0.0669] },
    { id: 'manta', name: ['유럽·지중해', 'Europe & Mediterranean'], prize: ['goldhammer'], x: 42, z: -42, round: 8, lap: 48, start: 1.9, length: 31, uv: [0.50586, 0.00732, 0.29492, 0.48536], aspect: 1.0977, flag: 0.0745,
      codes: 'gb fr de it es pt nl be lu ie is no se fi dk ee lv lt pl cz sk hu ro bg gr al mk rs me ba hr si at ch li mc sm va ad mt by ua md ru eg ma dz tn ly'.split(' '),
      slots: [0.3131, -0.0579, 0.3131, 0.0006, 0.3131, 0.059, 0.2334, -0.1164, 0.2334, -0.0579, 0.2334, 0.0006, 0.2334, 0.059, 0.2334, 0.1175,
        0.1537, -0.2333, 0.1537, -0.1748, 0.1537, -0.1164, 0.1537, -0.0579, 0.1537, 0.0006, 0.1537, 0.059, 0.1537, 0.1175, 0.1537, 0.176,
        0.1537, 0.2345, 0.074, -0.3502, 0.074, -0.2918, 0.074, -0.2333, 0.074, -0.1748, 0.074, -0.1164, 0.074, -0.0579, 0.074, 0.0006,
        0.074, 0.059, 0.074, 0.1175, 0.074, 0.176, 0.074, 0.2345, 0.074, 0.2929, 0.074, 0.3514, -0.0057, -0.3502, -0.0057, -0.2918,
        -0.0057, -0.2333, -0.0057, -0.1748, -0.0057, -0.1164, -0.0057, -0.0579, -0.0057, 0.0006, -0.0057, 0.059, -0.0057, 0.1175, -0.0057, 0.176,
        -0.0057, 0.2345, -0.0057, 0.2929, -0.0057, 0.3514, -0.0855, -0.1164, -0.0855, -0.0579, -0.0855, 0.0006, -0.0855, 0.059, -0.0855, 0.1175,
        -0.1652, 0.0006] },
    { id: 'turtle', name: ['아프리카', 'Africa'], prize: ['cannon'], x: -40, z: 40, round: 8, lap: 72, start: 3.4, length: 34, uv: [0.00586, 0.50732, 0.41016, 0.48536], aspect: 0.7893, flag: 0.0726,
      codes: 'za ke ng sd ss et er dj so ug rw bi tz mz mg mu sc km mw zm zw bw na sz ls ao cd cg ga gq cm cf td ne ml bf mr sn gm gn gw sl lr ci gh tg bj cv st'.split(' '),
      slots: [0.1916, -0.1176, 0.1916, -0.0606, 0.1916, -0.0036, 0.1916, 0.0534, 0.1916, 0.1104, 0.1138, -0.1746, 0.1138, -0.1176, 0.1138, -0.0606,
        0.1138, -0.0036, 0.1138, 0.0534, 0.1138, 0.1104, 0.1138, 0.1674, 0.0361, -0.2316, 0.0361, -0.1746, 0.0361, -0.1176, 0.0361, -0.0606,
        0.0361, -0.0036, 0.0361, 0.0534, 0.0361, 0.1104, 0.0361, 0.1674, 0.0361, 0.2243, -0.0416, -0.2316, -0.0416, -0.1746, -0.0416, -0.1176,
        -0.0416, -0.0606, -0.0416, -0.0036, -0.0416, 0.0534, -0.0416, 0.1104, -0.0416, 0.1674, -0.0416, 0.2243, -0.1193, -0.1746, -0.1193, -0.1176,
        -0.1193, -0.0606, -0.1193, -0.0036, -0.1193, 0.0534, -0.1193, 0.1104, -0.1193, 0.1674, -0.197, -0.1746, -0.197, -0.1176, -0.197, -0.0606,
        -0.197, -0.0036, -0.197, 0.0534, -0.197, 0.1104, -0.197, 0.1674, -0.2747, -0.1176, -0.2747, -0.0606, -0.2747, -0.0036, -0.2747, 0.0534,
        -0.2747, 0.1104] },
    { id: 'dolphin', name: ['아메리카·오세아니아', 'Americas & Oceania'], prize: ['cannon', 'goldhammer', 'alipunch'], x: 39, z: 39, round: 9, lap: 42, start: 5.0, length: 38, uv: [0.50586, 0.50732, 0.48828, 0.46999], aspect: 0.642, flag: 0.057,
      codes: 'us ca au mx br nz ar cl pe fj co ve pg ec bo py sb uy gy vu sr gt bz ws hn sv to ni cr pa tv cu jm ki ht do bs nr bb tt pw gd lc vc fm dm ag mh kn'.split(' '),
      slots: [0.3112, -0.0444, 0.3112, 0.0003, 0.3112, 0.0451, 0.2502, -0.0891, 0.2502, -0.0444, 0.2502, 0.0003, 0.2502, 0.0451, 0.2502, 0.0898,
        0.1892, -0.1339, 0.1892, -0.0891, 0.1892, -0.0444, 0.1892, 0.0003, 0.1892, 0.0451, 0.1892, 0.0898, 0.1892, 0.1345, 0.1282, -0.1339,
        0.1282, -0.0891, 0.1282, -0.0444, 0.1282, 0.0003, 0.1282, 0.0451, 0.1282, 0.0898, 0.1282, 0.1345, 0.0672, -0.1339, 0.0672, -0.0891,
        0.0672, -0.0444, 0.0672, 0.0003, 0.0672, 0.0451, 0.0672, 0.0898, 0.0672, 0.1345, 0.0062, -0.1339, 0.0062, -0.0891, 0.0062, -0.0444,
        0.0062, 0.0003, 0.0062, 0.0451, 0.0062, 0.0898, 0.0062, 0.1345, -0.0548, -0.0891, -0.0548, -0.0444, -0.0548, 0.0003, -0.0548, 0.0451,
        -0.0548, 0.0898, -0.1158, -0.0891, -0.1158, -0.0444, -0.1158, 0.0003, -0.1158, 0.0451, -0.1158, 0.0898, -0.1768, -0.0444, -0.1768, 0.0003,
        -0.1768, 0.0451] }
  ];
  const TEST = parseInt(new URLSearchParams(root.location.search).get('flags'), 10); // 시험용 ?flags=50 → 50개 모은 모습(저장하지 않음)
  const sheets = []; // 광장에서 받은 그림(동물·국기 모음)을 캡슐 장면도 같이 씀
  let owned = null, version = 0, G = null, next = null;
  function load() {
    if (owned) return owned;
    let saved = [];
    try { saved = JSON.parse(root.localStorage.getItem(KEY)) || []; } catch (e) { /* 망가진 기록 = 빈 도감 */ }
    owned = new Set(saved.filter((c) => CODES.includes(c)));
    if (TEST > 0) ANIMALS.flatMap((o) => o.codes.map((c, k) => [k, c])).sort((a, b) => a[0] - b[0]).slice(0, TEST).forEach((x) => owned.add(x[1]));
    return owned;
  }
  function nearest(x, z) { return ANIMALS.reduce((a, b) => (Math.hypot(a.x - x, a.z - z) <= Math.hypot(b.x - x, b.z - z) ? a : b)); } // 구름에서 내려다볼 동물
  // 칸 번호 → 국기(빈칸은 없음). 받은 차례마다 갈 칸을 섞어 둠 — 섞는 씨앗을 저장해 한 번 붙은 자리는 안 바뀜(사람마다 다름)
  const SEED = 'mole.flags.seed', orders = new Map();
  function order(animal) {
    if (orders.has(animal)) return orders.get(animal);
    let seed = parseInt(root.localStorage.getItem(SEED), 10);
    if (!(seed > 0)) { seed = 1 + Math.floor(Math.random() * 2147483645); root.localStorage.setItem(SEED, String(seed)); }
    seed = (seed + ANIMALS.indexOf(animal) * 7919) % 2147483646 + 1;
    const list = animal.codes.map((_, i) => i);
    for (let i = list.length - 1; i > 0; i--) { seed = seed * 48271 % 2147483647; const j = seed % (i + 1); [list[i], list[j]] = [list[j], list[i]]; }
    orders.set(animal, list); return list;
  }
  function placed(animal) { const at = order(animal), out = []; [...load()].filter((c) => animal.codes.includes(c)).forEach((c, k) => { out[at[k]] = c; }); return out; }
  function collect(code) { // 새 국기면 true
    const set = load();
    if (!CODES.includes(code) || set.has(code)) return false;
    set.add(code); version++;
    const done = ANIMALS.find((o) => o.codes.includes(code) && o.codes.every((c) => set.has(c)));
    if (!(TEST > 0)) root.localStorage.setItem(KEY, JSON.stringify([...set]));
    if (done && !(TEST > 0)) done.prize.forEach((weapon) => sendPrize(done, weapon));
    return true;
  }
  // 라운드를 깼을 때: 처음 깬 라운드 = 캡슐(새 국기), 다시 깬 라운드 = 30% 확률로 캡슐(V2316 C 사용자). 나온 국기는 늘 새것. 안 나왔거나 다 모았으면 null
  // V2323 C 사용자(두근거림): 다시 깨서 세 번 연속 안 나오면 네 번째는 꼭 나옴. 캡슐 열 개 중 하나는 금색 = 국기 하나 더 또는 코인
  const AGAIN = .3, SURE = 3, GOLD = .1, GOLD_COINS = 300, CLEARED = 'mole.flags.cleared', MISSED = 'mole.flags.missed';
  function nextFlag() { // 다음 캡슐에서 나올 국기를 미리 정해 그림을 받아 둠
    if (!next || load().has(next)) { const left = CODES.filter((c) => !load().has(c)); next = left[Math.floor(Math.random() * left.length)] || null; }
    return next;
  }
  function roundCleared(round) {
    const code = nextFlag(), store = root.localStorage;
    if (!code) return null;
    let cleared = [];
    try { cleared = JSON.parse(store.getItem(CLEARED)) || []; } catch (e) { /* 망가진 기록 = 처음부터 */ }
    if (cleared.includes(round)) {
      const missed = parseInt(store.getItem(MISSED), 10) || 0;
      if (missed < SURE && Math.random() >= AGAIN) { store.setItem(MISSED, String(missed + 1)); return null; }
      store.removeItem(MISSED);
    } else store.setItem(CLEARED, JSON.stringify([...cleared, round]));
    const take = (c) => { collect(c); return { code: c, animal: ANIMALS.find((o) => o.codes.includes(c)), owned: new Set(load()) }; };
    const gift = take(code);
    if (Math.random() >= GOLD) return gift;
    gift.gold = true;
    const more = Math.random() < .5 ? nextFlag() : null;
    if (more) gift.extra = { ...take(more), gold: true, second: true };
    else { gift.coins = GOLD_COINS; root.MoleGame.Economy.addCoins(GOLD_COINS); }
    return gift;
  }
  function sendPrize(animal, id) { // 한 마리를 다 채우면 무기 1개 → 메일함
    const MG = root.MoleGame, ko = root.FGH.I18N.lang === 'ko', weapon = MG.GoldenRewards.name({ id }, ko ? 'ko' : 'en');
    MG.Mailbox.send({ id: 'flags-' + animal.id + '-' + id, title: ko ? animal.name[0] + ' 국기 완성 선물' : animal.name[1] + ' flags complete',
      description: ko ? '국기를 모두 되찾았어요! 수령하면 ' + weapon + ' 1개가 보관함에 지급됩니다.' : 'You found every flag! Claim to get ' + weapon + ' ×1.',
      mailType: 'golden', rewardType: 'item', rewardAmount: 1, rewardItem: { kind: 'weapon', id }, expireAt: 0 });
  }
  // 동물마다 다른 헤엄: 고래·돌고래 = 꼬리지느러미, 가오리 = 날개, 거북 = 네 지느러미(등딱지는 단단함). 국기도 같은 식으로 함께 움직인다
  const VS = `#version 300 es
layout(location=0) in vec4 aP;layout(location=1) in vec4 aUV;layout(location=2) in vec2 aK;uniform mat4 uVP;uniform float uT;uniform vec3 uEye;uniform vec4 uA[4];uniform float uL[4];out vec2 vUV,vQ;out vec3 vW;out float vShade;flat out vec2 vK;
float seaH(vec2 p,float t){return .06*sin(.55*p.x+1.1*t)+.04*sin(.8*p.y-.9*t+1.3)+.02*sin(.37*(p.x+p.y)+1.7*t);}
vec2 turn(vec2 p,vec2 c,float a){p-=c;return c+vec2(cos(a)*p.x-sin(a)*p.y,sin(a)*p.x+cos(a)*p.y);}
vec2 whale(vec2 p,float w,float body){float b=.5-p.x,beat=smoothstep(.5,1.,b),fin=smoothstep(body,body+.05,abs(p.y))*smoothstep(-.22,-.1,p.x),f=.5+.5*sin(w*.5);
 vShade=.20*beat*cos(w)-.10*fin*cos(w*.5);p.x+=.040*beat*sin(w)-.045*fin*f;p.y*=1.-.10*fin*f+.10*beat*cos(w);p.y+=.026*b*b*sin(w*.5-b*2.4);return p;}
vec2 manta(vec2 p,float w){float a=min(1.,abs(p.y)/.55),ph=w-a*1.7;vShade=.26*a*cos(ph);p.y*=1.-.20*a*(.5+.5*sin(ph));p.x-=.05*a*a*sin(ph-.9);
 p.y+=.09*(1.-smoothstep(-.5,-.2,p.x))*sin(w*.7);return p;}
vec2 turtle(vec2 p,float w){float s=p.y<0.?-1.:1.,out1=smoothstep(.98,1.3,length(vec2((p.x+.06)/.33,p.y/.275))),front=smoothstep(.0,.09,p.x)*smoothstep(.13,.19,abs(p.y))*out1,rear=(1.-smoothstep(-.18,-.1,p.x))*smoothstep(.1,.16,abs(p.y))*out1,head=smoothstep(.24,.32,p.x)*(1.-smoothstep(.12,.17,abs(p.y)));
 float stroke=sin(w)+.25*sin(2.*w);vShade=.16*front*cos(w)-.08*rear*cos(w);p=turn(p,vec2(.20,.19*s),-.46*s*front*stroke);p=turn(p,vec2(-.24,.18*s),.26*s*rear*stroke);return turn(p,vec2(.26,0.),.09*head*sin(w*.5));}
void main(){int k=int(aK.x);vUV=aUV.xy;vQ=aUV.zw;vK=aK;vec2 p=aP.xy;
if(k==0)p=whale(p,uT*1.25,.163);else if(k==1)p=manta(p,uT*1.5);else if(k==2)p=turtle(p,uT*1.35);else p=whale(p,uT*2.4,.185);
p.y+=(k==2?.05:.20)*p.x*p.x; // 도는 쪽으로 몸이 살짝 휨
vec2 q=p*uL[k];vec4 a=uA[k];vec2 w=a.xy+vec2(a.z*q.x-a.w*q.y,a.w*q.x+a.z*q.y);
float d=distance(vec3(w.x,0.,w.y),uEye);vW=vec3(w.x,-.62+seaH(w,uT)+.07+.0035*d,w.y);gl_Position=uVP*vec4(vW,1.);vec4 up=uVP*vec4(vW+vec3(0.,.22,0.),1.);gl_Position.z=up.z/up.w*gl_Position.w;}`; // 깊이만 살짝 위로: 굵게 나뉜 바닷물이 등을 뚫고 올라오지 않게
  const FS = `#version 300 es
precision highp float;in vec2 vUV,vQ;in vec3 vW;in float vShade;flat in vec2 vK;uniform sampler2D uBody,uFlags;uniform float uT,uNight,uShow;uniform vec3 uEye,uFoot;layout(location=0) out vec4 frag;layout(location=1) out vec4 m;
void main(){vec2 p=vW.xz;vec2 w=vec2(sin(p.y*1.7+uT*1.3)+.6*sin(p.x*2.9-uT*1.7),sin(p.x*1.6-uT*1.1)+.6*sin(p.y*3.1+uT*1.5));
float light=pow(max(0.,.5+.25*sin(p.x*1.5+sin(p.y*1.1+uT*.7)*1.7+uT*.6)+.25*sin(p.y*1.7+sin(p.x*1.3-uT*.6)*1.6)),6.);
vec3 deep=vec3(.05,.33,.62),c;float a;
if(vK.y<-1.5){vec4 b=texture(uBody,vUV+w*.0011);c=mix(b.rgb,deep,.30);a=b.a*.90;}
else{vec2 uv=vQ+w*.010,e=abs(uv-.5)*vec2(1.,.72);vec2 r=e-vec2(.5,.36)+.075;float d=length(max(r,0.))+min(max(r.x,r.y),0.)-.075;a=1.-smoothstep(-.02,.012,d);
if(vK.y<0.){float edge=smoothstep(-.075,-.03,d);c=mix(vec3(.02,.17,.36),vec3(.80,.95,1.),edge);a*=mix(.30,.62,edge);} // 빈칸 = 살짝 패인 자리 + 밝은 테두리
else{vec2 cell=vec2(mod(vK.y,16.),floor(vK.y/16.));c=texture(uFlags,(cell+clamp(uv,vec2(.012),vec2(.988)))/vec2(16.,13.)).rgb;c=mix(c,deep,.16);a*=.95;}}
c*=1.+vShade;c+=light*.20;if(uFoot.z>.01){float r=distance(p,uFoot.xy),wave=smoothstep(.55,1.,sin(r*7.-uT*4.5));c+=vec3(.55,.75,.85)*uFoot.z*(wave*.42*exp(-r*1.15)*smoothstep(.25,.5,r)+.30*exp(-pow((r-.42)/.10,2.)));} // 발 둘레로 퍼지는 납작한 물결
c*=mix(vec3(1.),vec3(.34,.40,.64),uNight);frag=vec4(c,a*uShow);m=vec4(0.);}`;
  const smooth = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  function setup(gl) {
    const compile = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return o; };
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VS)); gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    const g = { gl, program, u: {}, version: -1, textures: [] };
    for (const k of ['VP', 'T', 'Eye', 'A', 'L', 'Body', 'Flags', 'Night', 'Show', 'Foot']) g.u[k] = gl.getUniformLocation(program, 'u' + k);
    // 점 = 몸 위 자리 2, 그림 자리 2(몸) + 2(국기 칸 안), 동물 번호 + 국기(-2 몸, -1 빈칸, 0~ 그림 칸)
    const P = [], UV = [], I = [], who = [];
    const grid = (nx, ny, point) => { const s = P.length / 4; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) point(i / nx, j / ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = s + j * (nx + 1) + i; I.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); } };
    ANIMALS.forEach((o, k) => {
      grid(56, 28, (u, v) => { P.push(u - .5, (v - .5) * o.aspect, 0, 0); UV.push(o.uv[0] + u * o.uv[2], o.uv[1] + v * o.uv[3], 0, 0); who.push([k, null]); });
      o.codes.forEach((code, i) => grid(3, 2, (u, v) => { P.push(o.slots[i * 2] + (u - .5) * o.flag, o.slots[i * 2 + 1] + (v - .5) * o.flag * .72, 0, 0); UV.push(0, 0, u, v); who.push([k, i]); }));
    });
    g.who = who; g.vao = gl.createVertexArray(); gl.bindVertexArray(g.vao);
    const attribute = (loc, data, size) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); return b; };
    attribute(0, new Float32Array(P), 4); attribute(1, new Float32Array(UV), 4); g.kinds = attribute(2, new Float32Array(who.length * 2), 2);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW);
    g.count = I.length; gl.bindVertexArray(null);
    g.places = new Float32Array(ANIMALS.length * 4);
    g.lengths = new Float32Array(ANIMALS.map((o) => o.length));
    ['sea-animals-v2314.webp', 'flags-v2314.webp'].forEach((file, i) => {
      const image = new Image();
      image.onload = () => {
        if (gl.isContextLost()) return;
        const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image); gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 4);
        g.textures[i] = t; sheets[i] = image;
        if (sheets[0] && sheets[1]) root.MoleGame.FlagCapsule?.prepare();
      };
      image.src = 'assets/home3d/' + file;
    });
    return g;
  }
  const place = (o, t) => { const a = o.start + t / o.lap * Math.PI * 2; return [o.x + Math.cos(a) * o.round, o.z + Math.sin(a) * o.round, -Math.sin(a), Math.cos(a)]; }; // 화면에서 시계 방향으로 원을 그리며 헤엄 — 머리는 늘 가는 쪽
  // V2330 C 사용자: 바다 동물 등에 올라서기. 몸 위 자리(p = 그림 좌표) ↔ 바다 위 자리. 아래 식은 위 VS 의 몸통 부분(휨·고래 몸 흔들림)과 같아야 국기와 발이 안 어긋남
  function bodySway(k, x, t) { const b = .5 - x; return (k === 2 ? .05 : .20) * x * x + (k === 0 || k === 3 ? .026 * b * b * Math.sin((t % 3600) * (k ? 2.4 : 1.25) * .5 - b * 2.4) : 0); }
  function onBody(k, x, y) { const o = ANIMALS[k], s = o.slots; for (let i = 0; i < s.length; i += 2) if (Math.abs(s[i] - x) < o.flag * .72 && Math.abs(s[i + 1] - y) < o.flag * .55) return true; return false; } // 국기 칸이 있는 몸통만(꼬리·지느러미는 못 섬)
  function spot(k, x, y, t) { const o = ANIMALS[k], [px, pz, c, s] = place(o, t), q = x * o.length, r = (y + bodySway(k, x, t)) * o.length; return { x: px + c * q - s * r, z: pz + s * q + c * r, heading: Math.atan2(c, s) }; }
  function under(wx, wz, t, only) {
    for (let k = 0; k < ANIMALS.length; k++) {
      if (only !== undefined && only !== k) continue;
      const o = ANIMALS[k], [px, pz, c, s] = place(o, t), dx = wx - px, dz = wz - pz; if (Math.hypot(dx, dz) > o.length * .6) continue;
      const x = (c * dx + s * dz) / o.length, y = (-s * dx + c * dz) / o.length - bodySway(k, x, t);
      if (onBody(k, x, y)) return { k, x, y };
    }
    return null;
  }
  let ride = 0, rideAt = 0, foot = [0, 0]; // 등에 선 동안 동물과 국기를 또렷하게(0~1)
  function riding(on, x, z) { if (on) foot = [x, z]; const t = performance.now() / 1000, d = Math.min(.1, t - rideAt); rideAt = t; ride += ((on ? 1 : 0) - ride) * Math.min(1, d * 3); return ride; }
  // 광장 렌더러가 바다를 그린 바로 뒤에 부름. 끝나면 원래 프로그램(back)으로 돌려 놓는다.
  function draw(gl, back, vp, eye, now, night) {
    if (!G || G.gl !== gl) G = setup(gl);
    if (G.textures[0] && G.textures[1]) {
      const cull = gl.isEnabled(gl.CULL_FACE), blend = gl.isEnabled(gl.BLEND);
      gl.useProgram(G.program); gl.bindVertexArray(G.vao);
      if (G.version !== version) {
        G.version = version;
        const filled = ANIMALS.map(placed);
        gl.bindBuffer(gl.ARRAY_BUFFER, G.kinds);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(G.who.flatMap(([k, slot]) => [k, slot === null ? -2 : filled[k][slot] ? CODES.indexOf(filled[k][slot]) : -1])), gl.STATIC_DRAW);
      }
      gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      ANIMALS.forEach((o, k) => G.places.set(place(o, now), k * 4));
      gl.uniformMatrix4fv(G.u.VP, false, vp); gl.uniform1f(G.u.T, now % 3600); gl.uniform3fv(G.u.Eye, eye); gl.uniform4fv(G.u.A, G.places); gl.uniform1fv(G.u.L, G.lengths);
      gl.uniform1f(G.u.Night, night); gl.uniform3f(G.u.Foot, foot[0], foot[1], ride); gl.uniform1f(G.u.Show, Math.max(.30 + .62 * smooth(8, 50, eye[1]), .92 * ride)); // 땅에서는 어렴풋이, 올라갈수록 또렷하게
      gl.uniform1i(G.u.Body, 0); gl.uniform1i(G.u.Flags, 4);
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, G.textures[1]); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.textures[0]);
      gl.drawElements(gl.TRIANGLES, G.count, gl.UNSIGNED_SHORT, 0);
      gl.depthMask(true); if (!blend) gl.disable(gl.BLEND); if (cull) gl.enable(gl.CULL_FACE);
    }
    gl.bindVertexArray(null); gl.useProgram(back);
  }
  root.MoleGame = root.MoleGame || {};
  root.MoleGame.PlazaFlags = { CODES, ANIMALS, collect, collected: () => [...load()], placed, nearest, roundCleared, nextFlag, sheets, draw, under, spot, riding };
})(window);
