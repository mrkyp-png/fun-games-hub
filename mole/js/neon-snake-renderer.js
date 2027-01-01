/* The plaza rig's full-body poses are shared by instanced walkers. */
(function(root){'use strict';const MG=root.MoleGame;
 const angle={up:Math.PI,right:Math.PI/2,down:0,left:-Math.PI/2};
 const groundDepth=.72,viewHeight=Math.sqrt(1-groundDepth**2),characterScale=.74*1.5;
 const rewardIcons={coin:'assets/shop-ui-v1452/coin-option-06-bright20.png',heart:'assets/home2/ic-heart.png',ticket:'assets/ui-approved-v1476/ticket-single.webp'};
 const candyPalettes=[
  [[.66,.055,.19],[.96,.15,.34],[1,.34,.53]],
  [[.03,.25,.64],[.08,.64,.98],[.36,.87,1]],
  [[.035,.43,.12],[.16,.82,.31],[.54,1,.56]],
  [[.36,.11,.68],[.69,.36,.98],[.87,.64,1]],
  [[.56,.25,.014],[.93,.50,.038],[1,.76,.13]]
 ];
 const goldCandy=candyPalettes.length-1;
 const hairColors=[[.79,.08,.13],[.12,.34,.83],[.63,.22,.76],[.91,.48,.08],[.13,.55,.32],[.26,.14,.09]];
 const clothingColors=[[.13,.60,.46],[.78,.15,.31],[.20,.45,.83],[.68,.36,.12],[.48,.25,.73],[.46,.65,.14]];
 const stride=11;
 const stillCamera=Object.freeze({x:0,y:0});
 function viewport(arena){return {width:arena.visibleColumns,height:arena.visibleRows};}
 function cameraAxis(position,mapSize,visibleSize){
  const center=Math.floor(mapSize/2),distance=position-center;
  const target=center-Math.floor(visibleSize/2)+Math.sign(distance)*Math.round(Math.abs(distance)*.5);
  const leadingVisible=Math.min(position-1,Math.max(position-visibleSize+2,target));
  const start=Math.max(0,Math.min(mapSize-visibleSize,leadingVisible));
  return start-(mapSize-visibleSize)/2;
 }
 function cameraFor(arena,head,previous=head,progress=1){
  const blend=progress*progress*(3-2*progress);
  const fromX=cameraAxis(previous.x,arena.width,arena.visibleColumns);
  const fromY=cameraAxis(previous.y,arena.height,arena.visibleRows);
  const toX=cameraAxis(head.x,arena.width,arena.visibleColumns);
  const toY=cameraAxis(head.y,arena.height,arena.visibleRows);
  return {
   x:fromX+(toX-fromX)*blend,
   y:fromY+(toY-fromY)*blend
  };
 }
 function followAxis(position,current,mapSize,visibleSize,blend){
  const center=Math.floor(mapSize/2),limit=(mapSize-visibleSize)/2;
  const resting=center-Math.floor(visibleSize/2)-limit;
  const target=resting+(position-center)*.68;
  const next=current+(target-current)*blend;
  const headFromCenter=position-(mapSize-1)/2;
  const reach=(visibleSize-1)/2-.45;
  return Math.max(-limit,Math.min(limit,Math.min(headFromCenter+reach,Math.max(headFromCenter-reach,next))));
 }
 function followCamera(arena,head,previous,progress,camera,dt){
  if(!camera)return cameraFor(arena,head);
  if(!dt)return camera;
  const x=previous.x+(head.x-previous.x)*progress,y=previous.y+(head.y-previous.y)*progress;
  const blend=-Math.expm1(-dt*5.5);
  return {
   x:followAxis(x,camera.x,arena.width,arena.visibleColumns,blend),
   y:followAxis(y,camera.y,arena.height,arena.visibleRows,blend)
  };
 }
 function projectCell(x,y,arena,camera=stillCamera){const view=viewport(arena);return [.5+(x+.5-arena.width/2-camera.x)/view.width,.5+(y+.5-arena.height/2-camera.y)/view.height];}
 function prepareRewardIcons(signal){
  return Promise.all(Object.entries(rewardIcons).map(([kind,src])=>new Promise((resolve,reject)=>{
   signal?.throwIfAborted();
   const image=new root.Image(),abort=()=>{image.src='';complete(signal.reason);};
   function complete(error){signal?.removeEventListener('abort',abort);image.onload=image.onerror=null;if(error)reject(error);else resolve();}
   signal?.addEventListener('abort',abort,{once:true});
   image.onload=()=>complete();image.onerror=()=>complete(Error('Snake reward icon unavailable: '+kind));image.src=src;
  })));
 }
 async function stoneFists(signal){
  const options={signal,headers:{'X-Mole-Asset-Preparation':'1'}};
  const [source,poses]=await Promise.all([
   fetch('assets/shop-models-v1509/kingpunch-stone.glb',options).then(r=>{if(!r.ok)throw Error('Snake stone fists '+r.status);return r.arrayBuffer();}),
   fetch('assets/neon-snake-stone-fists-captain-v3.json',options).then(r=>{if(!r.ok)throw Error('Snake fist poses '+r.status);return r.json();})
  ]);
  const R=root.StudioRig,model=R.parseGLB(source),{primitive}=R.instances(model)[0],a=primitive.attributes;
  const material=model.json.materials[primitive.material].pbrMetallicRoughness;
  const image=model.json.images[model.json.textures[material.baseColorTexture.index].source],view=model.json.bufferViews[image.bufferView];
  const bitmap=await root.createImageBitmap(new Blob([model.bin.subarray(view.byteOffset||0,(view.byteOffset||0)+view.byteLength)],{type:image.mimeType}));
  return {poses,bitmap,mesh:{
   positions:R.accessor(model,a.POSITION),normals:R.accessor(model,a.NORMAL),uvs:R.accessor(model,a.TEXCOORD_0),
   indices:new Uint16Array(R.accessor(model,primitive.indices))
  }};
 }
 async function readGeometry(directory,signal){
  const options={signal,headers:{'X-Mole-Asset-Preparation':'1'}},base='assets/'+directory+'/',manifest=await fetch(base+'geometry.json',options).then(r=>{if(!r.ok)throw Error('Snake geometry '+r.status);return r.json();});
  let bytes;if(typeof DecompressionStream==='function'){const r=await fetch(base+'geometry.bin.gz',options);if(!r.ok)throw Error('Snake geometry '+r.status);bytes=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();}else{const r=await fetch(base+'geometry.bin',options);if(!r.ok)throw Error('Snake geometry '+r.status);bytes=await r.arrayBuffer();}
  if(bytes.byteLength!==manifest.byteLength)throw Error('Incomplete snake geometry');
  const packing={positions:[Int16Array,8192],normals:[Int8Array,127],colors:[Uint8Array,255],indices:[Uint16Array,1]};
  function readMesh(key){return Object.fromEntries(Object.entries(manifest.meshes[key]).map(([name,{offset,length}])=>{
   const [Type,scale]=packing[name],values=new Type(bytes,offset,length);
   return [name,name==='indices'?values:Float32Array.from(values,value=>value/scale)];
  }));}
  function readActor({id,walkFrames,walkDuration},looks,fistPoses){
   function pose(name){
    const key=id+'-'+name,mesh=readMesh(key),ranges=looks?.[key];
    if(ranges){
     mesh.colorRole=new Uint8Array(mesh.positions.length/3);
     for(let i=0;i<ranges.length;i+=3)mesh.colorRole.fill(ranges[i+2],ranges[i],ranges[i+1]);
    }
    return fitFists(mesh,fistPoses?.[key]);
   }
   return {walkDuration,walk:Array.from({length:walkFrames},(_,i)=>pose('walk-'+i)),idle:pose('idle'),happy:pose('happy')};
  }
  return {manifest,readActor,readMesh};
 }
 const FIST_TWIST=-Math.PI/2,FIST_BEND_AXIS='x',FIST_BEND=Math.PI/6,FIST_SIZE=1.32;/* V2261 C 사용자: 돌주먹 부피 키워 진짜 돌주먹 느낌 */
 // 4x4(열 우선) 오른쪽에 축 회전을 곱함: 주먹 자기 기준으로 돌림
 function turnLocal(m,axis,angle){
  const c=Math.cos(angle),s=Math.sin(angle),[i,j]=axis==='x'?[1,2]:axis==='y'?[2,0]:[0,1];
  for(let r=0;r<3;r++){const a=m[i*4+r],b=m[j*4+r];m[i*4+r]=c*a+s*b;m[j*4+r]=-s*a+c*b;}
  return m;
 }
 function fitFists(mesh,pose){
  if(!pose)return mesh;
  const indices=mesh.indices,kept=new Uint16Array(indices.length-pose.hands.filter((_,i)=>i%2).reduce((a,b)=>a+b,0));
  let from=0,offset=0;
  for(let i=0;i<pose.hands.length;i+=2){
   const cut=pose.hands[i];
   kept.set(indices.subarray(from,cut),offset);offset+=cut-from;from=cut+pose.hands[i+1];
  }
  kept.set(indices.subarray(from),offset);
  if(pose.arms){
   const {positions,normals}=mesh;
   mesh.armWeight=new Float32Array(positions.length/3);
   for(let i=0;i<pose.arms.length;i+=3){
    const start=pose.arms[i],end=start+pose.arms[i+1],signed=pose.arms[i+2];
    mesh.armWeight.fill(signed/15,start,end);
    if(!pose.tuck)continue;
    const [x,y,c,s]=pose.tuck[signed<0?0:1],weight=Math.abs(signed)/15;
    for(let j=start*3;j<end*3;j+=3){
     const dx=positions[j]-x,dy=positions[j+1]-y,nx=normals[j],ny=normals[j+1];
     positions[j]+=weight*(c*dx-s*dy-dx);
     positions[j+1]+=weight*(s*dx+c*dy-dy);
     normals[j]+=weight*(c*nx-s*ny-nx);
     normals[j+1]+=weight*(s*nx+c*ny-ny);
    }
   }
  }
  // V2021 C: 돌주먹을 아래팔(+Y) 축으로 비틀어 걸을 때 앞에서 엄지 쪽만 보이게(좌우 거울 대칭)
  // V2021 C: 손목에서 주먹을 몸쪽으로 꺾음(사용자: 바깥으로 꺾여 보임 → 약 30°)
  mesh.indices=kept;mesh.wrists=pose.wrists.map(matrix=>{const m=turnLocal(turnLocal(Float32Array.from(matrix),'y',FIST_TWIST),FIST_BEND_AXIS,FIST_BEND);for(let i=0;i<12;i++)m[i]*=FIST_SIZE;return m;});mesh.pivots=pose.pivots;
  return mesh;
 }
 // V2261 C 사용자: 선두 모자 = 놀이공원 캡틴 모자(review/boss-hats.py hero-captain)
 // V2260 C 사용자: 두더지 노이즈 심함 → 원본에서 다시 구운 v3(모든 동작이 같은 점·콧수염 굵게·옷 테두리 굵게·작은 장식 뺌, review/build-snake-moles-v3.cjs) + 윤곽선 판 계단 방지
 async function geometry(signal,fistsReady){
  const [ghost,followers,lead,looks,fists]=await Promise.all([readGeometry('neon-snake-ghost-v1',signal),readGeometry('neon-snake-mole-followers-v4',signal),readGeometry('neon-snake-mole-lead-captain-v3',signal),fetch('assets/neon-snake-looks-v4.json',{signal,headers:{'X-Mole-Asset-Preparation':'1'}}).then(r=>{if(!r.ok)throw Error('Snake outfits '+r.status);return r.json();}),fistsReady]);
  const poses=fists?.poses;
  // V2022 C: 선두 밀짚모자 꼭짓점 + 모자 밑 모히칸(없어도 게임은 그대로)
  const hats=await fetch('assets/neon-snake-lead-hat-captain-v3.json',{signal,headers:{'X-Mole-Asset-Preparation':'1'}}).then(r=>r.ok?r.json():null).catch(error=>{if(signal?.aborted)throw error;console.warn('Snake lead hat',error);return null;});
  const leadLooks=await fetch('assets/neon-snake-looks-captain-v3.json',{signal,headers:{'X-Mole-Asset-Preparation':'1'}}).then(r=>r.ok?r.json():null).catch(error=>{if(signal?.aborted)throw error;return null;});
  const dyed=key=>{const m=lead.readMesh(key),r=leadLooks?.[key];if(r){m.colorRole=new Uint8Array(m.positions.length/3);for(let i=0;i<r.length;i+=3)m.colorRole.fill(r[i+2],r[i],r[i+1]);}return m;};
  const leadActor=lead.readActor(lead.manifest.cast[0],leadLooks,poses),leadId=lead.manifest.cast[0].id;
  if(hats){leadActor.walk.forEach((m,i)=>withHat(m,hats[leadId+'-walk-'+i]));withHat(leadActor.idle,hats[leadId+'-idle']);withHat(leadActor.happy,hats[leadId+'-happy']);}
  const monster={};for(const key of Object.keys(ghost.manifest.meshes)){const m=monster[key]=ghost.readMesh(key),c=m.colors;for(let i=0;i<c.length;i+=3)if(c[i]>.95&&c[i+1]>.6&&c[i+2]<.1){c[i]*=1.9;c[i+1]*=1.9;}}/* 노란 눈은 빛나게 */
  return {monster,cast:[leadActor,...followers.manifest.cast.slice(1).map(actor=>followers.readActor(actor,looks))],eat:withHat(fitFists(dyed('leader-eat'),poses?.['leader-eat']),hats?.['leader-eat']),hurt:withHat(fitFists(dyed('leader-hurt'),poses?.['leader-hurt']),hats?.['leader-hurt'])};
 }
 function withHat(mesh,entry){
  if(!entry)return mesh;
  const weight=new Float32Array(mesh.positions.length/3),center=[0,0,0];let count=0;
  for(let i=0;i<entry.hat.length;i+=2){const start=entry.hat[i],end=start+entry.hat[i+1];weight.fill(1,start,end);for(let v=start;v<end;v++){for(let k=0;k<3;k++)center[k]+=mesh.positions[v*3+k];count++;}}
  mesh.hatWeight=weight;mesh.hatCenter=center.map(x=>x/Math.max(1,count));
  return mesh;
 }
 // V2325 C 사용자 "너무 조잡해" → 다리 없는 유령 괴물(시안 C)을 블렌더로 빚음(review/pixel-monster/ghost/build.py → assets/neon-snake-ghost-v1). 아래 네모는 부서질 때 튀는 조각
 const lin=hex=>[1,3,5].map(k=>Math.pow(parseInt(hex.slice(k,k+2),16)/255,2.2));
 const PIXEL={pink:lin('#ff1a9c'),purple:lin('#6a1cc8'),eye:[1.9,1.45,.05]};
 const PIXEL_SIZE=.145;
 function voxels(cells){
  const positions=[],normals=[],colors=[],U=PIXEL_SIZE,B=.16,key=(x,y,z)=>x+','+y+','+z,solid=new Set(cells.filter(c=>!c.loose).map(c=>key(c.x,c.y,c.z)));
  const faces=[[[1,0,0],[0,1,0],[0,0,1]],[[-1,0,0],[0,0,1],[0,1,0]],[[0,1,0],[0,0,1],[1,0,0]],[[0,-1,0],[1,0,0],[0,0,1]],[[0,0,1],[1,0,0],[0,1,0]],[[0,0,-1],[0,1,0],[1,0,0]]];
  const push=(ps,n,color)=>{for(const k of [0,1,2,0,2,3]){positions.push(...ps[k]);normals.push(...n);colors.push(...color);}};
  for(const c of cells){const half=.5*(c.size||1);
   for(const [n,u,v] of faces){
    if(!c.loose&&solid.has(key(c.x+n[0],c.y+n[1],c.z+n[2])))continue;
    const at=(a,b,h)=>[0,1,2].map(k=>([c.x,c.y,c.z][k]+n[k]*h+u[k]*a+v[k]*b)*U),h=half,i=half-B*half*2,e=half-B*half;
    push([at(-i,-i,h),at(i,-i,h),at(i,i,h),at(-i,i,h)],n,c.color);
    for(const [a0,b0,a1,b1,d] of [[-1,-1,1,-1,[0,-1]],[1,-1,1,1,[1,0]],[1,1,-1,1,[0,1]],[-1,1,-1,-1,[-1,0]]]){
     const w=[0,1,2].map(k=>u[k]*d[0]+v[k]*d[1]);
     if(!c.loose&&solid.has(key(c.x+n[0]+w[0],c.y+n[1]+w[1],c.z+n[2]+w[2]))){push([at(a0*i,b0*i,h),at(a0*half,b0*half,h),at(a1*half,b1*half,h),at(a1*i,b1*i,h)],n,c.color);continue;}/* 안쪽 모서리는 깎지 않음(틈 방지) */
     const m=[0,1,2].map(k=>(n[k]+u[k]*d[0]+v[k]*d[1])*Math.SQRT1_2);
     push([at(a0*i,b0*i,h),at(a0*half,b0*half,e),at(a1*half,b1*half,e),at(a1*i,b1*i,h)],m,c.color);
    }
   }
  }
  return {positions:new Float32Array(positions),normals:new Float32Array(normals),colors:new Float32Array(colors)};
 }
 function candyGlow(shade){ // 바닥에 번지는 같은 색 빛(테두리 없음)
  const positions=[],normals=[],colors=[],B=[.012,.075,.085];
  const ring=(r0,r1,k0,k1)=>{for(let k=0;k<28;k++){const a=k/28*Math.PI*2,b=(k+1)/28*Math.PI*2,q=(r,t,m)=>[[Math.sin(t)*r,.008,Math.cos(t)*r*.9],shade[1].map((x,n)=>B[n]+(x*.95-B[n])*m)];for(const [p,c] of [q(r0,a,k0),q(r1,a,k1),q(r1,b,k1),q(r0,a,k0),q(r1,b,k1),q(r0,b,k0)]){positions.push(...p);normals.push(0,1,0);colors.push(...c);}}};
  ring(0,.20,.75,.60);ring(.20,.33,.60,.28);ring(.33,.43,.28,0);
  return {positions:new Float32Array(positions),normals:new Float32Array(normals),colors:new Float32Array(colors)};
 }
 // V2338 C 사용자("별사탕이 좀 허전해 보인다"): 누워 있던 납작한 별 → 통통한 별이 비스듬히 서서 웃음(눈·볼·입), 바닥에 같은 색 빛 고리
 function starCandy(gold,shade){
  const positions=[],normals=[],colors=[],TILT=.72,ct=Math.cos(TILT),st=Math.sin(TILT),LIFT=.36;
  const put=(p,n,c)=>{positions.push(p[0],LIFT+p[1]*ct+p[2]*st,p[2]*ct-p[1]*st);normals.push(n[0],n[1]*ct+n[2]*st,n[2]*ct-n[1]*st);colors.push(...c);};
  const mix=(a,b,t)=>a.map((x,k)=>x+(b[k]-x)*t),R=a=>.315+.085*Math.cos(5*a)+.012*Math.cos(10*a);
  // 통통한 몸: 가장자리에서 가운데로 부푼 면을 앞뒤로
  const N=45,K=5,at=(u,a,side)=>{const r=R(a)*u;return [Math.sin(a)*r,Math.cos(a)*r,side*.155*Math.pow(1-u*u,.55)];};
  function surface(fn,nu,nv,color){const P=[];for(let a=0;a<=nu;a++){P.push([]);for(let b=0;b<=nv;b++)P[a].push(fn(a/nu,b/nv));}
   const normal=(a,b)=>{const A=P[Math.min(nu,a+1)][b],B=P[Math.max(0,a-1)][b],C=P[a][(b+1)%nv||(b+1===nv?nv:1)],D=P[a][(b-1+nv)%nv],u=A.map((x,k)=>x-B[k]),v=C.map((x,k)=>x-D[k]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1;return n.map(x=>x/l);};
   for(let a=0;a<nu;a++)for(let b=0;b<nv;b++)for(const [x,y] of [[a,b],[a+1,b],[a+1,b+1],[a,b],[a+1,b+1],[a,b+1]]){let n=normal(x,y%nv);const q=P[x][y];if(n[0]*q[0]+n[1]*q[1]+n[2]*(q[2]-(color.z||0))<0)n=n.map(k=>-k);put(q,n,color(x/nu,y/nv,q));}}
  const body=(u,v,q)=>{const c=mix(shade[1],shade[2],Math.pow(1-u,.8)*.9),edge=Math.max(0,(u-.8)/.2);return mix(c,shade[0],edge*.55);};
  for(const side of [1,-1])surface((u,v)=>at(.02+.98*u,v*Math.PI*2,side),K,N,body);
  // 얼굴과 반짝임: 몸 위에 살짝 얹은 둥근 점
  const dot=(x,y,rx,ry,color,h=.02)=>{const z=.155*Math.pow(Math.max(.05,1-(Math.hypot(x,y)/R(Math.atan2(x,y)))**2),.55)-.004,f=()=>color;f.z=z;surface((u,v)=>{const a=v*Math.PI*2;return [x+Math.cos(a)*rx*u,y+Math.sin(a)*ry*u,z+h*Math.sqrt(Math.max(0,1-u*u))];},3,12,f);};
  const ink=[.035,.012,.05],cheek=mix(shade[1],[1,.16,.30],gold?.55:.62);
  for(const k of [-1,1]){dot(k*.082,.018,.027,.040,ink,.026);dot(k*.082-.008,.034,.010,.012,[1.5,1.5,1.5],.040);dot(k*.142,-.040,.030,.018,cheek,.012);}
  for(let k=-3;k<=3;k++)dot(k*.0125,-.056+.0022*k*k,.0095,.0095,ink,.020);
  dot(-.115,.145,.040,.020,[1.35,1.35,1.35],.014);dot(-.045,.190,.014,.012,[1.35,1.35,1.35],.014);
  return {positions:new Float32Array(positions),normals:new Float32Array(normals),colors:new Float32Array(colors)};
 }

 // V2260 C 사용자: 게임판 색 라운드별 — [바닥, 격자선, 맵 가장자리 칸, 가장자리 선] (두더지 검은 테두리가 보이게 바닥을 밝힘, 그 라운드 보스·필살기 색과 겹치지 않게)
 const BOARD=[['#22376f','#5cc8ff','#5a2a78','#ff7ad0'],['#0f5a60','#4ff0d0','#8a4a1c','#ffb45c'],['#4a2f86','#b58cff','#1d5b7e','#5fe0ff'],['#7a3a1f','#ffb45c','#6d2146','#ff7fae'],['#6d2350','#ff8ccf','#2f3a86','#9fb0ff'],['#1f6240','#7df08a','#7a5a18','#ffdc6a'],['#2a6a94','#9fe4ff','#1f5c4c','#74f0c0'],['#3a4156','#ffd35c','#6b1f2e','#ff7f7f']].map(row=>row.map(h=>[1,3,5].map(k=>parseInt(h.slice(k,k+2),16)/255)));
 // V2261 C 사용자: 선두 캡틴 옷 색은 라운드마다 다르게(조끼 = 견장 속판 = 모자 창·띠). 1 하양 2 파랑 3 빨강은 사용자 지정, 4 청록 5 초록 6 보라 7 주황 8 하늘은 판 색·보스 옷과 안 겹치게. 0,0,0 = 흰 바탕 그대로
 const VEST=['','#1f5cf0','#e0202a','#12b5a6','#2fb344','#8a3fe0','#ff6a13','#38b8ff'].map(h=>h?[1,3,5].map(k=>Math.pow(parseInt(h.slice(k,k+2),16)/255,2.2)):[0,0,0]);
 // V2260 C 사용자: 보스 줄 = 전체 물들이기(흑백처럼 보임) 대신 머리·옷만 보스 색 — [머리, 옷]
 const BOSS_LOOK=[['#ff5a1f','#a80f12'],['#ffa02e','#6b3a14'],['#ffe23a','#1f2f8a'],['#9be83a','#6a2aa0'],['#86e6ff','#f2f8ff'],['#2f7dff','#0fa3a0'],['#a45cff','#2a2436'],['#ffc82e','#b01226']].map(row=>row.flatMap(h=>[1,3,5].map(k=>Math.pow(parseInt(h.slice(k,k+2),16)/255,2.2))));
 async function create(canvas,onLost,signal,options={}){const gl=canvas.getContext('webgl2',{alpha:true,antialias:true});if(!gl)throw Error('WebGL2 unavailable');gl.clearColor(.66,.86,.72,1);gl.clear(gl.COLOR_BUFFER_BIT);let disposed=false,stoneTexture=null;const buffers=[],vaos=[],shaders=[];
  // V2035 C: 광산 바위 그림 5장(기본 + 금 간 1~4단계, GPT 생성, 배경 지움)
  // V2037 C: 6번째 = AI 번개(공용 fx-v1) — 선두 몸 위 작은 번개를 3D 판에서(2번째 두더지 뒤)
  // V2038 C: 7번째 = 불덩이 광석, 8번째 = 불꽃 꼬리(공용 fx-v1)
  const rockReady=Promise.all(['neon-snake-rock-v1/stage-0','neon-snake-rock-v1/stage-1','neon-snake-rock-v1/stage-2','neon-snake-rock-v1/stage-3','neon-snake-rock-v1/stage-4','fx-v1/lightning-arc','neon-snake-fireball-v1/ore','fx-v1/fire-trail'].map(i=>fetch('assets/'+i+'.webp',{signal,headers:{'X-Mole-Asset-Preparation':'1'}}).then(r=>{if(!r.ok)throw Error('Snake rock '+r.status);return r.blob();}).then(b=>root.createImageBitmap(b)))).catch(error=>{if(!signal?.aborted)console.warn('Snake rock',error);return null;});
  const fistsReady=(options.fists===false?Promise.resolve(null):stoneFists(signal)).catch(error=>{if(!signal?.aborted)console.warn('Snake stone fist preparation',error);return null;});
  let data,fists;
  try{[data,fists]=await Promise.all([geometry(signal,fistsReady),fistsReady,prepareRewardIcons(signal)]);}
  catch(error){void fistsReady.then(loaded=>loaded?.bitmap.close());throw error;}
  if(!canvas.isConnected){fists?.bitmap.close();throw Error('Game closed during model load');}
  function shader(type,src){const s=gl.createShader(type);shaders.push(s);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
  let program=null,outline;try{program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,`#version 300 es
precision highp float;layout(location=0)in vec3 p;layout(location=1)in vec3 normal;layout(location=2)in vec3 color;layout(location=3)in vec4 instance;layout(location=4)in float height;layout(location=5)in vec3 hairTint;layout(location=6)in vec3 clothingTint;layout(location=7)in float colorRole;layout(location=8)in vec2 uv;layout(location=9)in float armWeight;layout(location=10)in float hatWeight;uniform mat4 hatMove;
uniform vec2 span,camera,objectScale,leftShoulder,rightShoulder;uniform vec3 leftReach,rightReach;uniform float fieldRatio,widthRatio,fistSide;uniform bool stone;uniform mat4 wrist;uniform vec4 leftAttack,rightAttack;uniform bool hull;uniform float hullWidth;out vec3 N,C,stoneLocal;out vec2 local,stoneUV,worldXZ;out float projRow;flat out float vertMove;uniform bool headingClip;uniform vec2 mapEdge;flat out vec2 cellCenter;
void main(){float a=instance.z,c=cos(a),s=sin(a);vec3 point=stone?(wrist*vec4(p,1.)).xyz:p;vec3 n=stone?mat3(wrist)*normal:normal;if(hatWeight>.5){point=(hatMove*vec4(point,1.)).xyz;n=mat3(hatMove)*n;}
float arm=stone?fistSide:armWeight;
if(abs(arm)>.001){vec4 attack=arm<0.?leftAttack:rightAttack;vec2 shoulder=arm<0.?leftShoulder:rightShoulder;vec3 reach=arm<0.?leftReach:rightReach;mat2 turn=mat2(attack.x,attack.y,-attack.y,attack.x);float blend=abs(arm)*attack.w;
point.yz=mix(point.yz,shoulder+turn*(point.yz-shoulder+reach.xy)+vec2(0.,attack.z),blend);point.x+=reach.z*(.5-.5*attack.x)*blend;n.yz=mix(n.yz,turn*n.yz,blend);}
if(hull){float L=length(point.xz);if(L>1e-4)point.xz+=point.xz/L*hullWidth;}vec3 v=point*instance.w;v=vec3(c*v.x+s*v.z,v.y,-s*v.x+c*v.z);N=vec3(c*n.x+s*n.z,n.y,-s*n.x+c*n.z);C=color;stoneUV=uv;stoneLocal=p;
if(colorRole>.5){vec3 tint=colorRole<1.5?hairTint:clothingTint;if(length(tint)>0.){float tone=sqrt(max(color.r,max(color.g,color.b)));C=tint*(.32+.68*tone);}}
local=p.xz;cellCenter=instance.xy;v*=vec3(objectScale.x,objectScale.y,objectScale.y);v+=vec3(instance.x,height,instance.y);worldXZ=v.xz;vertMove=headingClip&&cos(a)>.7&&instance.y>-mapEdge.y+.05?1.:0.;/* V2060 C 사용자: 아래에서 맨 윗칸으로 올라오는 두더지는 (모든 칸) 도착하면 머리 앞, 맨 윗칸에서 아래로 내려가기 시작하면(아래를 보고 윗칸을 벗어나면) 위 테두리 뒤 */float row=v.z-v.y*${viewHeight};projRow=row;float depth=v.y*${groundDepth}+v.z*${viewHeight};float clipY=-(row-camera.y)*2./span.y;gl_Position=vec4((v.x-camera.x)*2./span.x*widthRatio,(clipY+1.)*fieldRatio-1.,.5-depth*.04+(hull?.03:0.),1.);}`));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;in vec3 N,C,stoneLocal;in vec2 local,stoneUV,worldXZ;in float projRow;flat in float vertMove;flat in vec2 cellCenter;uniform bool clipWorld,screenTop;uniform vec4 worldClip;uniform bool shadow,neonTiles,stone;uniform sampler2D stoneBase;uniform vec2 mapEdge;uniform float stoneTime,fistSide,ghost,golden,hullAlpha;uniform vec3 ghostTint;uniform bool hull;uniform vec3 bossTint,hullColor;uniform float bossMix;uniform bool inkMole;uniform vec3 board[4];layout(location=0) out vec4 frag;layout(location=1) out vec4 inkMask;
void paintScene(){
 /* V2057 C 사용자: 따라오는 두더지는 판 바깥(바닥 기준 칸 위치)에 있는 부분만 지움 → 판 칸에 선 두더지는 머리가 위로 다 보이고, 밖에서 들어오는 두더지는 테두리 뒤에서 나옴 */
 /* 사용자: 맨 윗줄(과 그 위)은 두더지가 모서리·테두리 앞으로(안 지움), 그 아래 좌우는 테두리 뒤로 — worldClip.z = 맨 윗줄 아래 선 */
 /* V2058 C 사용자: 맨 윗줄 돌이 왼쪽 테두리보다 뒤로 가야 함 → 좌우 테두리는 맨 윗줄도 뒤(판 밖 x 는 항상 지움), 위쪽만 머리 앞(위로는 안 지움), 아래는 판 밖 지움 */
 /* 사용자: 제일 윗칸이 아닌데 위로 나옴 → 판 위쪽 경계 밖(맨 윗칸보다 위 칸)도 지움. 맨 윗칸에 선 것은 바닥이 판 안이라 머리가 위로 보임 */
 /* V2059 C 사용자: 맵 제일 윗칸이 보일 때만 윗줄이 머리 앞, 아래로 이동 중(맵 중간)에는 위 테두리 뒤 → screenTop 이면 화면 높이(머리 포함)로 위를 자름 */
 /* V2059 C 사용자: 제일 아래줄에서 위로 갈 때 노이즈 → 아래쪽을 바닥(z) 기준으로 자르면 같은 화면 점에서 몸 앞면만 지워지고 뒷면·속이 보여 얼룩짐. 아래는 화면 끝(캔버스 끝)에서 자연히 잘리므로 지우지 않음 */
 /* V2059 C 사용자: 윗줄로 올라가거나 윗줄에서 내려오는(위아래로 움직이는) 두더지는 위 테두리 뒤, 옆으로 다니는 것은 머리 앞 */
 if(clipWorld&&(worldXZ.x<worldClip.x||worldXZ.x>worldClip.y||(screenTop||vertMove>.5?projRow:worldXZ.y)<worldClip.z))discard;
 if(hull){frag=vec4(hullColor,hullAlpha);return;}
 if(shadow){float a=(1.-smoothstep(.05,.5,length(local)))*.48;frag=vec4(.035,.04,.08,a);return;}
 if(neonTiles){
  // V2266 C 사용자: 칸 선을 가늘게 + 빛 번짐(네온관) — 가운데 심은 가늘고 희게, 바깥은 선 색 빛이 부드럽게 퍼지고 만나는 점은 조금 더 밝음
  vec2 gap=.5-abs(local),px=vec2(fwidth(local.x),fwidth(local.y)),thin=max(vec2(.007),px*.55);
  vec2 lines=1.-smoothstep(thin,thin+px*1.1,gap),halo=exp(-gap*28.)*.34+exp(-gap*9.)*.11;
  float light=max(lines.x,lines.y),glow=halo.x+halo.y;
  vec3 face=board[0]*(.80+.1*local.y);
  vec3 edge=board[1];
  if(any(greaterThanEqual(abs(cellCenter),mapEdge))){
   face=board[2]*(.86+.12*local.y);
   edge=board[3];
  }
  frag=vec4(mix(face+edge*glow,mix(edge,vec3(1.),.38),light*.92),1.);return;
 }
 float l=.48+.52*max(0.,dot(normalize(N),normalize(vec3(-.3,1.,.6))));
 vec3 color=C*l;
 /* V2164 C 사용자: 보스 대결 라이벌 = 지금 두더지를 보스 색으로 물들임(밝기는 살려 눈·입 구분) */
 if(bossMix>0.){float lum=dot(C,vec3(.3,.59,.11));color=mix(color,bossTint*l*(.35+lum*1.1),bossMix);}
 if(stone){
  vec3 clay=texture(stoneBase,stoneUV).rgb;
  float tone=dot(clay,vec3(.25,.62,.13));
  float vein=smoothstep(.1,.4,clay.r-max(clay.g,clay.b)*1.45)*(1.-smoothstep(.08,.27,clay.g));
  float wave=.5+.5*sin(stoneTime*3.1-stoneLocal.y*8.5+stoneLocal.z*4.+fistSide*.55);
  float breath=.5+.5*sin(stoneTime*2.+fistSide*.4);
  /* V2261 C 사용자: 남색 장갑처럼 보임 → 진짜 바위: 밝은 회색, 깨진 면마다 다른 밝기, 갈라진 틈(푸른 빛) */
  vec3 rp=stoneLocal*4.6,ri=floor(rp);float d1=9.,d2=9.,rid=0.;for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 g=vec3(x,y,z),c0=ri+g,h=fract(sin(vec3(dot(c0,vec3(127.1,311.7,74.7)),dot(c0,vec3(269.5,183.3,246.1)),dot(c0,vec3(113.5,271.9,124.6))))*43758.5453);float dd=length(g+h-fract(rp));if(dd<d1){d2=d1;d1=dd;rid=h.x;}else d2=min(d2,dd);}
  float crack=1.-smoothstep(.02,.1,d2-d1);vec3 stoneColor=vec3(.21,.235,.28)*(.6+.85*rid)*mix(1.,.16,crack)*(.55+.75*l);
  color=stoneColor*l+stoneColor*(.09+.16*breath);
  color+=max(vein,crack*.55)*vec3(.035,.48,1.)*(.22+.33*wave+.13*breath);
  /* V2117 C 사용자: 손목 띠 은색 */
  /* V2212 C 사용자: 띠가 안 보임 — 게임 그림은 SRGB8 로 올라가 값이 어두워져(선형) 상점 기준 판정이 빗나감 → 띠 판정만 상점과 같은 sRGB 값으로 */
  vec3 clayS=pow(max(clay,vec3(0.)),vec3(1./2.2));
  float strap=smoothstep(.12,.25,clayS.g-clayS.b)*smoothstep(.55,.75,clayS.g/max(clayS.r,.001));color=mix(color,vec3(.5,.53,.58)*(l+.15),strap);
  /* V2030 C: 무적 중 돌주먹 황금빛(두더지팡 무적 글러브 황금색과 같은 연출) */
  if(golden>0.){vec3 gold=mix(vec3(.86,.48,.02),vec3(1.,.90,.30),smoothstep(.02,.34,tone))*(l*.8+.5)+vec3(.30,.20,.02)*breath;gold+=vein*vec3(1.,.95,.62)*(.8+.4*wave);color=mix(color,gold,golden);}
 }
 frag=vec4(pow(max(color,vec3(0.)),vec3(1./2.2)),1.);
 if(ghost>0.)frag=vec4(mix(frag.rgb,ghostTint,.88),ghost);
}
void main(){paintScene();bool actor=inkMole&&!hull&&ghost<=0.;inkMask=vec4(float(actor),float(actor),0.,hull||ghost>0.?0.:frag.a);}`));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));const span=gl.getUniformLocation(program,'span'),shadowUniform=gl.getUniformLocation(program,'shadow'),neonTiles=gl.getUniformLocation(program,'neonTiles');
  try{outline=MG.MoleOutline?.createPass(gl,shader,true,true);}catch(e){console.warn('Snake outline unavailable',e);}
  const boardU=gl.getUniformLocation(program,'board[0]');
  const skillFx=MG.NeonSnakeSkillFx?.create(gl);/* V2256 C 사용자: 보스 필살기 입체 효과 */
  // V2264 C: 첫 스킬 때 화면이 멈추던 것 → 내 스킬 효과는 불러오는 동안, 보스 필살기는 그 라운드에서 별을 먹는 동안 하나씩 미리 준비
  const BOSS_FX=['fire','gust','bolt','poison','ice','water','shadow'];let coldFx=[],coldAt=0;
  function warmFx(name){const target=outline?.prepare(Math.max(1,canvas.width),Math.max(1,canvas.height));gl.bindFramebuffer(gl.FRAMEBUFFER,target||null);skillFx.warm(name);gl.bindFramebuffer(gl.FRAMEBUFFER,null);}
  if(skillFx)for(const name of ['charge','cast','smash','guard','whirl','hit']){warmFx(name);gl.flush();await new Promise(r=>setTimeout(r,0));if(signal?.aborted)break;}
  const inkMole=gl.getUniformLocation(program,'inkMole'),inkBounds=new Float32Array(4),emptyInk=new Float32Array(4);
  const sharedBuffers=new WeakMap();function buffer(array,usage=gl.STATIC_DRAW){if(sharedBuffers.has(array)){const b=sharedBuffers.get(array);gl.bindBuffer(gl.ARRAY_BUFFER,b);return b;}const b=gl.createBuffer();sharedBuffers.set(array,b);buffers.push(b);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,array,usage);return b;}
  const instances=new Float32Array(Math.max(...MG.NeonSnakeCore.ARENAS.map(a=>a.total))*stride),ib=buffer(instances,gl.DYNAMIC_DRAW);
  function mesh(d){const vao=gl.createVertexArray();vaos.push(vao);gl.bindVertexArray(vao);[d.positions,d.normals,d.colors].forEach((a,i)=>{if(a){buffer(a);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,0,0);}});
   if(d.uvs){buffer(d.uvs);gl.enableVertexAttribArray(8);gl.vertexAttribPointer(8,2,gl.FLOAT,false,0,0);}
   if(d.armWeight){buffer(d.armWeight);gl.enableVertexAttribArray(9);gl.vertexAttribPointer(9,1,gl.FLOAT,false,0,0);}
   if(d.hatWeight){buffer(d.hatWeight);gl.enableVertexAttribArray(10);gl.vertexAttribPointer(10,1,gl.FLOAT,false,0,0);}
   if(d.colorRole){buffer(d.colorRole);gl.enableVertexAttribArray(7);gl.vertexAttribPointer(7,1,gl.UNSIGNED_BYTE,false,0,0);}
   gl.bindBuffer(gl.ARRAY_BUFFER,ib);
   for(const [location,width,offset] of [[3,4,0],[4,1,4],[5,3,5],[6,3,8]]){
    gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,width,gl.FLOAT,false,stride*4,offset*4);gl.vertexAttribDivisor(location,1);
   }
   let index=null;if(d.indices){if(sharedBuffers.has(d.indices))index=sharedBuffers.get(d.indices);else{index=gl.createBuffer();sharedBuffers.set(d.indices,index);buffers.push(index);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,d.indices,gl.STATIC_DRAW);}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);}return{vao,count:d.indices?d.indices.length:d.positions.length/3,index,wrists:d.wrists,pivots:d.pivots,hatCenter:d.hatCenter,spin:d.spin};}
  const [leader,...followers]=data.cast.map(actor=>({walkDuration:actor.walkDuration,walk:actor.walk.map(mesh),idle:mesh(actor.idle),happy:mesh(actor.happy)}));
  // V2261 C 사용자: 보스 선두 머리 장식 8종(놀이공원, review/boss-hats.py) — 그 라운드에 들어갈 때 그 보스 것만 받음. 못 받으면 보통 두더지 머리
  const bossHeads=[],headAsked=new Set();
  function askBossHead(id){if(headAsked.has(id))return;headAsked.add(id);if(skillFx)coldFx=['warn',...(BOSS_FX[id]?[BOSS_FX[id]]:BOSS_FX)];if(skillFx&&coldFx.includes('ice'))coldFx.push('frozen');readGeometry((id===1?'neon-snake-boss-heads-v2/boss-':'neon-snake-boss-heads-v1/boss-')+id,signal).then(b=>{if(disposed)return;const actor=b.readActor(b.manifest.cast[0],b.manifest.looks),spins=b.manifest.spins;if(spins){const who=b.manifest.cast[0].id,mark=(m,e)=>{m.hatWeight=new Float32Array(m.positions.length/3);for(let i=0;i<e.range.length;i+=2)m.hatWeight.fill(1,e.range[i],e.range[i+1]);m.spin=e;};actor.walk.forEach((m,i)=>mark(m,spins[who+'-walk-'+i]));mark(actor.idle,spins[who+'-idle']);}bossHeads[id]={walkDuration:actor.walkDuration,walk:actor.walk.map(mesh),idle:mesh(actor.idle)};gl.bindVertexArray(null);}).catch(error=>{if(!signal?.aborted&&!disposed)console.warn('Snake boss head',id,error);});}
  const stoneUniform=gl.getUniformLocation(program,'stone'),wristUniform=gl.getUniformLocation(program,'wrist');
  const fistSide=gl.getUniformLocation(program,'fistSide');
  const stoneTime=gl.getUniformLocation(program,'stoneTime'),reduceMotion=root.matchMedia?.('(prefers-reduced-motion: reduce)');
  const shoulders=['leftShoulder','rightShoulder'].map(name=>gl.getUniformLocation(program,name));
  const attacks=['leftAttack','rightAttack'].map(name=>gl.getUniformLocation(program,name));
  // V2016 C: 팔 돌리기 때 손목 방향으로 팔을 뻗음(어깨→손목 길이의 0.6배 더 = 1.6배)
  const reaches=['leftReach','rightReach'].map(name=>gl.getUniformLocation(program,name));const SPIN_REACH=.6;
  // V2017 C: 정면에서도 원이 보이도록 돌 때 주먹이 바깥 옆으로 벌어졌다 돌아옴(팔 길이의 0.5배)
  const SPIN_SIDE=.5;
  // V2265 C 사용자: 옆으로 갈 때 회전이 바닥에 파묻힘 → 주먹이 아래를 지날 때는 팔을 접어 바닥 위로 돌게
  let spinWide=1;/* 옆모습에서는 옆으로 벌어지는 만큼 화면 아래로 내려가 묻혀 보이므로 덜 벌림 */
  function setReach(arm,w,dy,dz,k,phase){const r=Math.hypot(dy,dz),down=k&&r?Math.max(0,-(dy*Math.cos(phase)-dz*Math.sin(phase))/r):0,q=k?k-1.05*down:0;gl.uniform3f(reaches[arm],dy*q,dz*q,k?Math.sign(w[12])*r*SPIN_SIDE*spinWide:0);}
  // V2017 C: 팔 돌리기 때 돌주먹 잔상(지나간 각도에 흐린 푸른 복사본)
  const ghostTintUniform=gl.getUniformLocation(program,'ghostTint');
  const ghostUniform=gl.getUniformLocation(program,'ghost'),GHOSTS=9,GHOST_STEP=.5,SPIN_SPEED=120;/* V2264 C 사용자: 회전 2배 — 한 화면에 2rad 씩 건너뛰므로 잔상을 4.5rad 까지 이어 원으로 보이게 *//* V2027 C: 3배 속도에서 한 화면당 약 1rad씩 돌아 끊겨 보이지 않게 잔상 8개·간격 .25rad(약 2rad 원호) */
  // V2027 C 사용자: 모자 벗겨지면 대머리로 보임 → 날려 보내지 않고 15~25초마다 0.6초간 위로 살짝 통 튀었다 얹힘(모히칸 안 보임)
  const goldenUniform=gl.getUniformLocation(program,'golden');
  const bossTintU=gl.getUniformLocation(program,'bossTint'),bossMixU=gl.getUniformLocation(program,'bossMix'),hullColorU=gl.getUniformLocation(program,'hullColor');
  const hullUniform=gl.getUniformLocation(program,'hull'),hullWidthUniform=gl.getUniformLocation(program,'hullWidth'),hullAlphaUniform=gl.getUniformLocation(program,'hullAlpha'),HULL_CULL=gl.FRONT;
  const hatMoveUniform=gl.getUniformLocation(program,'hatMove'),IDENTITY=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]),HAT_FLY=.6,hatGap=()=>15+Math.random()*10;
  const HAT_LIFT=.12,HAT_SIDE=0,HAT_TILT=.2;
  let hatNext=null,hatPrev=0;
  function hatFlight(time){
   if(reduceMotion?.matches)return 0;
   if(hatNext===null||time<hatPrev)hatNext=time+hatGap();
   hatPrev=time;
   if(time<hatNext)return 0;
   const f=(time-hatNext)/HAT_FLY;
   if(f>=1){hatNext+=HAT_FLY+hatGap();return 0;}
   return f;
  }
  // V2264 C 사용자: 주황 돌풍 머리 위 바람개비가 돌아감(필살기를 준비할 때는 더 빠르게)
  let vane=0,vaneAt=0;
  function spinMatrix({center:[x,y,z],axis:[a,b,c]},t){const k=Math.cos(t),s=Math.sin(t),q=1-k,m=[q*a*a+k,q*a*b+s*c,q*a*c-s*b,0,q*a*b-s*c,q*b*b+k,q*b*c+s*a,0,q*a*c+s*b,q*b*c-s*a,q*c*c+k,0];return new Float32Array([...m,x-(m[0]*x+m[4]*y+m[8]*z),y-(m[1]*x+m[5]*y+m[9]*z),z-(m[2]*x+m[6]*y+m[10]*z),1]);}
  function hatMatrix([cx,cy,cz],f){
   const k=Math.sin(Math.PI*f),a=-HAT_TILT*k,c=Math.cos(a),s=Math.sin(a),dx=HAT_SIDE*k,dy=HAT_LIFT*k;
   return new Float32Array([c,s,0,0,-s,c,0,0,0,0,1,0,cx+dx-(c*cx-s*cy),cy+dy-(s*cx+c*cy),0,1]);
  }
  const fistMesh=fists?mesh(fists.mesh):null;
  if(fists){
   stoneTexture=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,stoneTexture);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.SRGB8_ALPHA8,gl.RGBA,gl.UNSIGNED_BYTE,fists.bitmap);
   gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
   fists.bitmap.close();fists=null;
  }
  // V2059 C 사용자: 무적 스킬 때 노란(황금) 테두리 삭제 — V2032 C 의 회전 황금 테두리(ringProgram·drawRing) 지움. 돌주먹 황금빛은 그대로
  // V2035 C 사용자: 광산 바위 = 칸에 세운 그림(깊이로 두더지와 앞뒤), 금 간 단계 5장, 크리스탈은 라운드 색으로 바꿔 빛남, 맞으면 흔들림·번쩍, 부서지면 조각 4개
  const rockBitmaps=await rockReady;let rockProgram=null,rockTextures=null,rockVao=null,rockU=null;
  // V2036 C 사용자: 돌 조금 더 크게, 칸 안 위아래 가운데(전에는 바닥이 칸 가운데선이라 위로 쏠림) → 판을 칸 앞쪽(ROCK_FRONT)으로
  const ROCK_WIDTH=1,ROCK_HEIGHT=ROCK_WIDTH*.7525,ROCK_FRONT=ROCK_HEIGHT/2;
  // 라운드(arenaId)별 크리스탈 색: 2 하늘 · 3 초록 · 4 보라 · 5 분홍 · 6 주황 · 7 빨강 · 8 금색
  const ROCK_CRYSTAL=[[.2,.9,1],[.2,.9,1],[.25,1,.35],[.72,.4,1],[1,.42,.78],[1,.6,.15],[1,.22,.2],[1,.84,.25]];
  const rockShakes=new Map(),rockDebris=[];let worldClipNow=[-1e9,1e9,-1e9,1e9],screenTopNow=0;
  if(rockBitmaps&&!disposed){
   rockProgram=gl.createProgram();
   gl.attachShader(rockProgram,shader(gl.VERTEX_SHADER,`#version 300 es
precision highp float;layout(location=0)in vec2 q;uniform vec2 span,camera,objectScale,center,size,shift;uniform vec4 piece;uniform float fieldRatio,widthRatio,spin,front;uniform bool lay;out vec2 uv,worldXZ;out float projRow;
void main(){uv=mix(piece.xy,piece.zw,q);vec2 p=vec2((uv.x-.5)*size.x,(1.-uv.y)*size.y);vec2 pc=vec2(((piece.x+piece.z)*.5-.5)*size.x,(1.-(piece.y+piece.w)*.5)*size.y);
float c=cos(spin),s=sin(spin);p=pc+mat2(c,s,-s,c)*(p-pc)+shift;
vec3 v=lay?vec3(center.x+p.x*objectScale.x,.06,center.y-p.y*objectScale.y):vec3(center.x+p.x*objectScale.x,max(0.,p.y)/${viewHeight}*objectScale.y,center.y+front*objectScale.y);worldXZ=v.xz;
float row=v.z-v.y*${viewHeight};projRow=row;float depth=v.y*${groundDepth}+v.z*${viewHeight};float clipY=-(row-camera.y)*2./span.y;gl_Position=vec4((v.x-camera.x)*2./span.x*widthRatio,(clipY+1.)*fieldRatio-1.,.5-depth*.04,1.);}`));
   gl.attachShader(rockProgram,shader(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;in vec2 uv,worldXZ;in float projRow;uniform sampler2D map;uniform vec3 crystal;uniform float glow,alpha,lava;uniform bool clipWorld,screenTop,objVertical;uniform vec4 worldClip;layout(location=0) out vec4 frag;layout(location=1) out vec4 inkMask;
void main(){if(clipWorld&&(worldXZ.x<worldClip.x||worldXZ.x>worldClip.y||(screenTop||objVertical?projRow:worldXZ.y)<worldClip.z))discard;vec4 t=texture(map,uv);if(t.a<.05)discard;inkMask=vec4(0.,1.,0.,t.a*alpha);
if(lava>0.){float m=smoothstep(.3,.55,t.r-t.b)*step(.5,t.r);frag=vec4(min(t.rgb*mix(1.,lava,m)+vec3(1.,.8,.4)*max(0.,lava-1.)*m,vec3(1.)),t.a*alpha);return;}
float k=smoothstep(.25,.45,min(t.g,t.b)-t.r)*step(.55,t.b);float v=max(t.g,t.b);
vec3 cr=mix(crystal*v,vec3(1.),clamp(t.r*1.1,0.,.85))*glow+vec3(max(0.,glow-1.));frag=vec4(mix(t.rgb,min(cr,vec3(1.)),k),t.a*alpha);}`));
   gl.linkProgram(rockProgram);if(!gl.getProgramParameter(rockProgram,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(rockProgram));
   rockU=Object.fromEntries(['span','camera','objectScale','center','size','shift','piece','fieldRatio','widthRatio','spin','front','lay','map','crystal','glow','alpha','lava','clipWorld','worldClip','screenTop','objVertical'].map(n=>[n,gl.getUniformLocation(rockProgram,n)]));
   rockVao=gl.createVertexArray();vaos.push(rockVao);gl.bindVertexArray(rockVao);buffer(new Float32Array([0,0,1,0,1,1,0,0,1,1,0,1]));gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindVertexArray(null);
   gl.activeTexture(gl.TEXTURE2);
   rockTextures=rockBitmaps.map(bitmap=>{const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,bitmap);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);bitmap.close();return tex;});
   gl.activeTexture(gl.TEXTURE0);
  }else rockBitmaps?.forEach(b=>b.close());
  function rockStage(rock){const max=rock.maxHp??1,hp=rock.hp??max;return max<=1?0:Math.min(4,Math.round((max-hp)*4/(max-1)));}
  function drawRocks(s,time,view,camera,os,fr,wr,centerX,centerZ,inView){
   if(!rockProgram||(!s.rocks.length&&!rockDebris.length))return;
   const still=reduceMotion?.matches,color=ROCK_CRYSTAL[s.arenaId]||ROCK_CRYSTAL[1];
   gl.useProgram(rockProgram);gl.bindVertexArray(rockVao);gl.activeTexture(gl.TEXTURE2);gl.uniform1i(rockU.map,2);gl.uniform1i(rockU.clipWorld,1);gl.uniform4fv(rockU.worldClip,worldClipNow);gl.uniform1i(rockU.screenTop,screenTopNow);gl.uniform1i(rockU.objVertical,0);/* V2058 C 사용자: 돌·화염돌도 두더지와 같은 테두리 규칙 */
   gl.uniform2f(rockU.span,view.width,view.height);gl.uniform2f(rockU.camera,camera.x,camera.y);gl.uniform2fv(rockU.objectScale,os);
   gl.uniform1f(rockU.lava,0);gl.uniform1i(rockU.lay,0);
   gl.uniform1f(rockU.fieldRatio,fr);gl.uniform1f(rockU.widthRatio,wr);gl.uniform2f(rockU.size,ROCK_WIDTH,ROCK_HEIGHT);gl.uniform1f(rockU.front,ROCK_FRONT);gl.uniform3fv(rockU.crystal,color);
   gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
   for(const rock of s.rocks){
    if(rock.hazard||!inView(rock))continue;/* V2256 C: 보스 필살기 불길·물 벽은 화면 위 효과로 그림 */
    const hitAge=time-(rockShakes.get(rock.x+','+rock.y)??-9),hit=hitAge>=0&&hitAge<.25?1-hitAge/.25:0;
    gl.bindTexture(gl.TEXTURE_2D,rockTextures[rockStage(rock)]);
    gl.uniform2f(rockU.center,rock.x-centerX,rock.y-centerZ);gl.uniform4f(rockU.piece,0,0,1,1);gl.uniform1f(rockU.spin,0);
    gl.uniform2f(rockU.shift,still?0:Math.sin(hitAge*70)*.05*hit,0);
    // V2037 C 사용자: 크리스탈 밝아졌다 어두워지는 효과가 안 보임(밝기가 이미 최대라 잘림) → 45%~120%, 100% 넘으면 하얗게 반짝, 1.6초 주기
    gl.uniform1f(rockU.glow,(still?.95:.45+.75*(.5+.5*Math.sin(time*3.9+rock.x*1.7+rock.y)))+.8*hit);gl.uniform1f(rockU.alpha,1);
    gl.drawArrays(gl.TRIANGLES,0,6);drawCalls++;
   }
   // 부서진 조각: 4등분해서 바깥으로 튀고 떨어지며 사라짐(0.55초)
   gl.depthMask(false);
   for(let i=rockDebris.length-1;i>=0;i--){
    const d=rockDebris[i],age=time-d.start;
    if(age>.55||age<0){rockDebris.splice(i,1);continue;}
    gl.bindTexture(gl.TEXTURE_2D,rockTextures[4]);gl.uniform2f(rockU.center,d.x-centerX,d.y-centerZ);
    for(const [u0,v0,u1,v1,vx] of [[0,0,.5,.55,-1],[.5,0,1,.55,1],[0,.55,.5,1,-.7],[.5,.55,1,1,.7]]){
     gl.uniform4f(rockU.piece,u0,v0,u1,v1);gl.uniform1f(rockU.spin,vx*age*4);
     gl.uniform2f(rockU.shift,vx*age*.9,(v0<.5?.9:.5)*age-2.4*age*age);
     gl.uniform1f(rockU.glow,1.4);gl.uniform1f(rockU.alpha,1-age/.55);gl.drawArrays(gl.TRIANGLES,0,6);drawCalls++;
    }
   }
   gl.depthMask(true);gl.disable(gl.BLEND);gl.activeTexture(gl.TEXTURE0);gl.useProgram(program);
  }
  // V2038 C 사용자: 방해물② 불덩이 광석 — 직선으로 굴러옴(칸 사이 부드럽게), 데굴데굴 회전·통통 튐, 용암빛 이글이글(경고 대기 중엔 빠르게 깜빡),
  // 뒤로 바닥을 따라 끌리는 불꽃 꼬리(일렁임). 광석은 세운 판(깊이로 두더지와 앞뒤), 꼬리는 바닥에 눕힌 판(더하기 합성)
  const WEAPON_DIR={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
  function drawWeapons(s,time,progress,view,camera,os,fr,wr,centerX,centerZ,inView){
   if(!rockProgram||!rockTextures[6]||!rockTextures[7]||!s.weapons.length)return;
   const still=reduceMotion?.matches;
   gl.useProgram(rockProgram);gl.bindVertexArray(rockVao);gl.activeTexture(gl.TEXTURE2);gl.uniform1i(rockU.map,2);gl.uniform1i(rockU.clipWorld,1);gl.uniform4fv(rockU.worldClip,worldClipNow);gl.uniform1i(rockU.screenTop,screenTopNow);gl.uniform1i(rockU.objVertical,0);/* V2058 C 사용자: 돌·화염돌도 두더지와 같은 테두리 규칙 */
   gl.uniform2f(rockU.span,view.width,view.height);gl.uniform2f(rockU.camera,camera.x,camera.y);gl.uniform2fv(rockU.objectScale,os);
   gl.uniform1f(rockU.fieldRatio,fr);gl.uniform1f(rockU.widthRatio,wr);gl.uniform4f(rockU.piece,0,0,1,1);gl.uniform1f(rockU.alpha,1);gl.uniform1f(rockU.glow,1);gl.uniform3f(rockU.crystal,.2,.9,1);
   gl.enable(gl.BLEND);
   for(const w of s.weapons){
    // V2055 C 사용자: 날아오다 한 번 뚝 끊김 — 원인: 대기 끝 걸음·정면 멈춤 걸음처럼 실제로 안 움직였는데도 '움직였다'고 보고 한 칸 뒤에서 다시 미끄러지게 그림 → 실제로 움직인 걸음(w.moved)만 미끄러지게
    const [dx,dy]=WEAPON_DIR[w.direction]||[0,0];gl.uniform1i(rockU.objVertical,dy>0?1:0);/* V2060 C: 아래로 내려가는 화염돌만 위 테두리 뒤(올라오는 건 윗칸에서 앞) */
    const moving=!(w.wait>0),back=w.moved?1-progress:0,x=w.x-dx*back,y=w.y-dy*back;
    if(!inView({x,y}))continue;
    const cx=x-centerX,cz=y-centerZ;gl.uniform2f(rockU.center,cx,cz);
    if(moving){
     // 불꽃 꼬리: 바닥에 눕혀 진행 반대쪽으로, 길이·밝기 일렁임
     const len=1.7*(1+(still?0:.07*Math.sin(time*31+w.x))),angle=Math.atan2(-dy,dx);
     gl.bindTexture(gl.TEXTURE_2D,rockTextures[7]);gl.uniform1i(rockU.lay,1);gl.uniform1f(rockU.lava,0);
     gl.uniform2f(rockU.size,len,len*196/1024*1.7);gl.uniform1f(rockU.spin,angle);gl.uniform2f(rockU.shift,-dx*len*.42,dy*len*.42);
     gl.uniform1f(rockU.alpha,still?.9:.8+.2*Math.sin(time*23));gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.depthMask(false);
     gl.drawArrays(gl.TRIANGLES,0,6);drawCalls++;gl.depthMask(true);
    }
    // 광석: 세운 판, 굴러가는 회전 + 통통 튐, 용암빛(대기 중엔 빠르게 깜빡여 경고)
    const roll=still?0:-(dx||-dy)*time*9,bob=moving&&!still?.04*Math.abs(Math.sin(time*14)):0;
    const lava=still?1.3:moving?1+.45*(.5+.5*Math.sin(time*7+w.x)):1+.8*(.5+.5*Math.sin(time*22));
    gl.bindTexture(gl.TEXTURE_2D,rockTextures[6]);gl.uniform1i(rockU.lay,0);gl.uniform1f(rockU.front,.3);
    gl.uniform2f(rockU.size,.78,.78);gl.uniform1f(rockU.spin,roll);gl.uniform2f(rockU.shift,0,.05+bob);gl.uniform1f(rockU.lava,lava);gl.uniform1f(rockU.alpha,1);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.drawArrays(gl.TRIANGLES,0,6);drawCalls++;
   }
   gl.uniform1f(rockU.lava,0);gl.uniform1i(rockU.lay,0);
   gl.disable(gl.BLEND);gl.activeTexture(gl.TEXTURE0);gl.useProgram(program);
  }
  // V2033 C 사용자: 실드 = 두더지 원래 색 그대로, 바깥 테두리에만 하늘색 빛(몸을 부풀린 뒷면 3겹: 안쪽 진하고 얇게 → 바깥 넓고 흐리게) — 팔 동작도 그대로 따라감
  // V2034 C 사용자: 노이즈 심함 → 법선 대신 두더지 중심에서 바깥(수평)으로 고르게 부풀림
  // 켜질 때 0.35초 테두리가 퍼지며 나타나고, 그다음 1.6초 숨쉬기(빛 세기·두께)
  const SHIELD_GLOW=[[.04,.7],[.075,.35],[.11,.16]];
  function shieldLook(age){
   const still=reduceMotion?.matches,t=still?1:Math.min(1,age/.35),k=still?.5:age<.35?0:.5-.5*Math.cos(Math.PI*2*(age-.35)/1.6);
   return SHIELD_GLOW.map(([w,a])=>[t*w*(1+.25*k),t*a*(.75+.4*k)]);
  }
  const monsterPose={};for(const jaw of [0,1,3])for(const step of [-1,1])monsterPose[jaw+'/'+step]=mesh(data.monster[jaw+'/'+step]);
  const monsterBits=['pink','purple','eye'].map(k=>mesh(voxels([{x:0,y:0,z:0,color:PIXEL[k]}])));let monsterBreak=null,monsterTurn=null,monsterAt=0;
  const eatPose=mesh(data.eat),hurtPose=mesh(data.hurt),candies=candyPalettes.map((shade,index)=>mesh(starCandy(index===goldCandy,shade))),candyGlows=candyPalettes.map(shade=>mesh(candyGlow(shade)));
  const floor=mesh({positions:new Float32Array([-.5,0,-.5,.5,0,-.5,.5,0,.5,-.5,0,-.5,.5,0,.5,-.5,0,.5]),normals:new Float32Array(Array(6).fill([0,1,0]).flat()),colors:new Float32Array(18)});data=null;const foodStarts=new WeakMap();let drawCalls=0,triangles=0;
  const looksByRun=new WeakMap(),styleByRun=new WeakMap(),cameraUniform=gl.getUniformLocation(program,'camera');
  const clipWorldU=gl.getUniformLocation(program,'clipWorld'),worldClipU=gl.getUniformLocation(program,'worldClip'),screenTopU=gl.getUniformLocation(program,'screenTop'),headingClipU=gl.getUniformLocation(program,'headingClip');
  const fieldRatio=gl.getUniformLocation(program,'fieldRatio'),widthRatio=gl.getUniformLocation(program,'widthRatio'),objectScale=gl.getUniformLocation(program,'objectScale'),mapEdge=gl.getUniformLocation(program,'mapEdge');
  function draw(m,items){if(!items.length)return;const count=items.length*stride;instances.fill(0,0,count);for(let i=0;i<items.length;i++)instances.set(items[i],i*stride);gl.bindBuffer(gl.ARRAY_BUFFER,ib);gl.bufferSubData(gl.ARRAY_BUFFER,0,instances.subarray(0,count));gl.bindVertexArray(m.vao);if(m.index)gl.drawElementsInstanced(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0,items.length);else gl.drawArraysInstanced(gl.TRIANGLES,0,m.count,items.length);drawCalls++;triangles+=m.count/3*items.length;}
  function render(s,time,fx={}){if(disposed)return;if(coldFx.length&&(time-coldAt>.12||time<coldAt)){coldAt=time;skillFx.begin(coldFx[0]);if(skillFx.ready(coldFx[0]))warmFx(coldFx.shift());}if(s.collected>0||s.boss)askBossHead(s.arenaId);const arena=MG.NeonSnakeCore.ARENAS[s.arenaId],view=viewport(arena),r=canvas.getBoundingClientRect(),dpr=Math.min(root.devicePixelRatio||1,2);
   const canvasWidth=Math.max(1,Math.round(r.width*dpr)),canvasHeight=Math.max(1,Math.round(r.height*dpr));
   if(canvas.width!==canvasWidth||canvas.height!==canvasHeight){canvas.width=canvasWidth;canvas.height=canvasHeight;}
   const inkTarget=outline?.prepare(canvasWidth,canvasHeight);gl.bindFramebuffer(gl.FRAMEBUFFER,inkTarget||null);
   const camera=fx.camera??cameraFor(arena,s.body[0],fx.previousBody?.[0],fx.progress);
   const field=canvas.parentElement?.getBoundingClientRect();
   const fieldHeight=Math.max(1,Math.round((field?.height??r.height)*dpr));
   const fieldWidth=Math.max(1,Math.round((field?.width??r.width)*dpr));
   const hasHeadroom=fieldHeight<canvasHeight||fieldWidth<canvasWidth;
   gl.viewport(0,0,canvasWidth,canvasHeight);
   if(hasHeadroom){
    gl.disable(gl.SCISSOR_TEST);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.SCISSOR_TEST);gl.scissor(Math.round((canvasWidth-fieldWidth)/2),0,fieldWidth,fieldHeight);
   }
   gl.clearColor(29/255,32/255,60/255,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.useProgram(program);gl.uniform3f(hullColorU,.45,.92,1.);gl.uniform1f(bossMixU,0);
   if(inkTarget)gl.clearBufferfv(gl.COLOR,1,emptyInk);gl.uniform1i(inkMole,0);
   gl.uniform2f(span,view.width,view.height);gl.uniform2f(cameraUniform,camera.x,camera.y);
   gl.uniform1f(fieldRatio,Math.min(1,fieldHeight/canvasHeight));gl.uniform1f(widthRatio,Math.min(1,fieldWidth/canvasWidth));drawCalls=0;triangles=0;
   const centerX=(arena.width-1)/2,centerZ=(arena.height-1)/2,tiles=[];
   gl.uniform2f(mapEdge,centerX,centerZ);
   const column=centerX+camera.x-(view.width-1)/2,row=centerZ+camera.y-(view.height-1)/2;
   const left=Math.floor(column),top=Math.floor(row);
   const right=Math.ceil(column+view.width),bottom=Math.ceil(row+view.height);
   for(let y=top;y<bottom;y++)for(let x=left;x<right;x++)tiles.push([x-centerX,y-centerZ,0,1,0]);
   gl.uniform2f(objectScale,1,1);
   // V2034 C: 바닥은 깊이를 남기지 않음(바닥 아래엔 아무것도 없음) — 실드 테두리 빛이 발 근처에서 바닥에 가려지던 문제
   gl.uniform3fv(boardU,(BOARD[arena.id]||BOARD[0]).flat());
   gl.depthMask(false);gl.uniform1i(neonTiles,true);draw(floor,tiles);gl.uniform1i(neonTiles,false);gl.depthMask(true);
   // V2052 C 사용자: 7×10 판에서 두더지·돌·불덩이가 위아래로 찌그러짐 → 판 모양이 아니라 칸 한 개의 가로세로 비율로 보정(칸이 정사각이면 1,1)
   const cellRatio=(fieldHeight/view.height)/(fieldWidth/view.width),os=[Math.min(1,cellRatio),Math.min(1,1/cellRatio)];
   gl.uniform2f(objectScale,os[0],os[1]);
   // V2257 C 사용자: 필살기마다 앞뒤 나눔 — 여기(바닥 바로 다음)는 두더지·별 뒤에 깔리는 것(마법진·얼음·웅덩이·구멍·바닥 빛), 윤곽선 표시판에는 안 씀
   const skillView=skillFx&&fx.skills?{view,camera,objectScale:os,fieldRatio:Math.min(1,fieldHeight/canvasHeight),widthRatio:Math.min(1,fieldWidth/canvasWidth),centerX,centerZ,still:reduceMotion?.matches,worldClip:[column-.5-centerX,column+view.width-.5-centerX,row-.5-centerZ,1e9],inView:p=>p.x>=left-2&&p.x<=right+1&&p.y>=top-1&&p.y<=bottom+3}:null;
   if(skillView){
    drawCalls+=skillFx.draw(s,fx.skills,time,skillView);
gl.useProgram(program);
   }
   const warpSize=i=>{if(!fx.warp)return 1;const n=Math.min(i,14);if(fx.warp.out!=null){const k=Math.min(1,Math.max(0,(fx.warp.out*1.25-n*.055)/.45));return 1-k*k;}const k=Math.min(1,Math.max(0,(fx.warp.in-n*.035)/.28))-1;return Math.max(0,1+2.7*k*k*k+1.7*k*k);};
   const happy=s.finalResult==='perfectClear',eating=time<(fx.eatUntil||0),groups=new Map(),shadows=[];
   let frontHead;
   const looks=arena.id===0?(looksByRun.get(s)||[]):null;
   if(looks)looksByRun.set(s,looks);
   // V2042 C: 뒤 두더지가 빠지면 뒤쪽이 앞으로 붙어도 각자 모습 유지 — 칸 번호 대신 두더지마다 모양 번호를 기억
   const styleOf=styleByRun.get(s)||[];styleByRun.set(s,styleOf);
   const progress=fx.progress??1,turn=Math.min(1,progress*2.5);
   const joinProgress=fx.tailJoin?Math.min(1,Math.max(0,(time-fx.tailJoin.start)/.26)):1;
   const joinBounce=joinProgress<1?Math.sin(Math.PI*joinProgress)*.14:0;
   // V2042 C 사용자: 자기 몸에 막히면 한 칸 폴짝 — 뒤쪽 두더지와 같은 칸에 겹친 두더지(넘는 중)는 공중에. 도착 걸음엔 올라가고, 떠나는 걸음엔 내려옴,
   // 2칸 뛰는 걸음(선두가 넘는 순간)은 포물선. 몸이 다 지나가면 겹침이 없어져 그냥 걸음
   const lastIndex=list=>{const m=new Map();list?.forEach((p,j)=>m.set(p.x+','+p.y,j));return m;};
   const crossNow=lastIndex(s.body),crossBefore=lastIndex(fx.previousBody);
   // V2044 C 사용자: 진짜 두더지 위로 뛰어넘기 — 넘는 두더지 머리보다 높게(1.3), 앞 칸에서 떠서 다음 칸에 내려앉는 포물선
   // V2050 C 사용자: 돌·넘은 불덩이 위를 지나는 두더지도 공중(연속으로 폴짝)
   const hurdle=p=>s.rocks.some(r=>r.x===p.x&&r.y===p.y)||s.weapons.some(w=>w.jumped&&w.x===p.x&&w.y===p.y);
   const JUMP=1.3,aloft=(map,p,i)=>p&&((map.get(p.x+','+p.y)??-1)>i||i>0&&hurdle(p));
   for(let i=0;i<s.body.length;i++){
    const point=s.body[i],previous=fx.previousBody?.[i]||point;
    const onNow=aloft(crossNow,point,i),onBefore=fx.previousBody&&aloft(crossBefore,previous,i),leap=i===0&&Math.abs(point.x-previous.x)+Math.abs(point.y-previous.y)>1;/* V2045 C 사용자: 다 같이 뛰지 말고 선두 → 2번째 → … 차례로 — 2칸 걸음 포물선은 선두만, 뒤쪽은 넘는 칸에 닿을 때 각자 */
    const jump=JUMP*(leap&&!onNow?Math.sin(Math.PI*progress):onNow&&onBefore?1:onNow?Math.sin(Math.PI/2*progress):onBefore?Math.cos(Math.PI/2*progress):0);
    const x=previous.x+(point.x-previous.x)*progress,z=previous.y+(point.y-previous.y)*progress;
    if(x<left-1||x>right||z<top-1||z>bottom+1)continue;
    const facing=angle[s.facing[i]],oldFacing=angle[fx.previousFacing?.[i]]??facing;
    const difference=facing-oldFacing;
    const heading=i===0&&fx.punch?.direction?angle[fx.punch.direction]:oldFacing+Math.atan2(Math.sin(difference),Math.cos(difference))*turn;
    if(i>0)styleOf[i]??=i-1;
    const style=i===0?leader:followers[styleOf[i]%followers.length];
    const phase=(time/style.walkDuration+(i%4)*.25)%1;
    let pose=fx.walking?style.walk[Math.floor(phase*style.walk.length)]:style.idle;
    if(happy)pose=style.happy;
    else if(i===0&&s.finalResult==='gameOver')pose=hurtPose;
    else if(i===0&&eating&&progress>=.8)pose=eatPose;
    const bounce=happy?Math.sin(time*9+i*.4)*.035:i===fx.tailJoin?.index?joinBounce:0;
    const size=i===0?characterScale:characterScale*.91;
    const instance=[x-centerX,z-centerZ,heading,size,.004+bounce+jump];if(i===0){instance.push(0,0,0,...VEST[arena.id%VEST.length]);if(fx.recoil){instance[0]-=Math.sin(heading)*.17*fx.recoil;instance[1]-=Math.cos(heading)*.17*fx.recoil;}/* V2262 C: 돌주먹을 쏘면 뒤로 살짝 밀림 */}
    if(looks&&i>0){
     looks[i]??=[...hairColors[Math.floor(Math.random()*hairColors.length)],...clothingColors[Math.floor(Math.random()*clothingColors.length)]];
     instance.push(...looks[i]);
    }
    if(i===0)frontHead={pose,instance};else if(i===1&&frontHead)frontHead.behind=z-centerZ-frontHead.instance[1]>.3&&Math.abs(x-centerX-frontHead.instance[0])<.6;/* V2316 C 사용자: 위로 올라갈 때(2번째가 바로 아래) 선두는 2번째 뒤로 */
    if(i===0);
    else{
     // V2018 C: 보이는 칸 안의 두더지는 잘라내지 않음(머리가 상황판 위로 보이게, 미니맵만 앞)
     // V2056 C 사용자: 좌우위아래 가장자리에서 방향 바꿀 때 화면 밖에서 반쯤 걸쳐 들어오는 두더지가 테두리 앞으로 나옴 → 칸 안에 완전히 들어온 두더지만 잘라내지 않음(걸친 두더지는 판 안에서 잘려 테두리 뒤)
     const inView=x>=column-.02&&x<=column+view.width-1+.02&&z>=row-.02;
     if(!groups.has(pose))groups.set(pose,[[],[]]);
     groups.get(pose)[inView?1:0].push(instance);
    }
    shadows.push([x-centerX,z-centerZ,0,i===0?.85:.74,.002]);
   }
   // V2164 C 사용자: 보스 대결 라이벌 줄 — 지금 두더지 + 보스 색, 머리는 내 선두와 같은 크기(V2258 C 사용자), 내 몸 칸 위에 있으면 뛰어넘는 중(공중)
   const rivalItems=[];
   if(s.boss){
    const r=s.boss.rival,prevR=fx.rivalPrevious,mine=new Set(s.body.map(p=>p.x+','+p.y));
    for(let i=0;i<r.body.length;i++){
     const point=r.body[i],old=prevR?.body?.[i],previous=old&&Math.abs(point.x-old.x)+Math.abs(point.y-old.y)<=2?old:point;
     const x=previous.x+(point.x-previous.x)*progress,z=previous.y+(point.y-previous.y)*progress;
     if(x<left-1||x>right||z<top-1||z>bottom+1)continue;
     const facing=angle[r.facing[i]]??0,oldFacing=angle[prevR?.facing?.[i]]??facing,difference=facing-oldFacing;
     const heading=oldFacing+Math.atan2(Math.sin(difference),Math.cos(difference))*turn;
     const style=i===0&&bossHeads[s.boss.id]||followers[(i+3)%followers.length],phase=(time/style.walkDuration+(i%4)*.25)%1;
     const pose=fx.walking&&!(r.stun>0)?style.walk[Math.floor(phase*style.walk.length)]:style.idle;
     const size=(i===0?characterScale:characterScale*.91)*warpSize(i),up=mine.has(point.x+','+point.y)?JUMP:0;
     rivalItems.push({pose,head:i===0,instance:[x-centerX,z-centerZ,heading,size,.004+up,...BOSS_LOOK[s.boss.id]],inView:x>=column-.02&&x<=column+view.width-1+.02&&z>=row-.02});
     shadows.push([x-centerX,z-centerZ,0,i===0?.85:.74,.002]);
    }
   }
   // V2325 C 사용자: 픽셀 괴물(3D) — 가는 방향으로 몸을 돌리고 둥둥 떠서(다리 없음) 팔을 번갈아 뻗음, 다가올수록 입을 크게, 먹으면 씹고, 먹거나 화날수록 커짐
   let beast=null;const still=reduceMotion?.matches;
   if(s.monster){
    const m=s.monster,t=(m.from||0)+((m.acc||0)-(m.from||0))*progress,to=t<0&&m.old?{x:m.x*2-m.old.x,y:m.y*2-m.old.y}:m.next||m,x=m.x+(to.x-m.x)*t,z=m.y+(to.y-m.y)*t;
    const aim=m.next&&t>=0?{x:m.next.x-m.x,y:m.next.y-m.y}:m.old?{x:m.x-m.old.x,y:m.y-m.old.y}:{x:s.body[0].x-m.x,y:s.body[0].y-m.y},want=Math.atan2(aim.x,aim.y),dt=Math.min(.1,Math.max(0,time-monsterAt));monsterAt=time;
    if(monsterTurn===null||m.wait>0)monsterTurn=want;monsterTurn+=Math.atan2(Math.sin(want-monsterTurn),Math.cos(want-monsterTurn))*Math.min(1,dt*14);
    if(x>=left-1&&x<=right+1&&z>=top-1&&z<=bottom+1){
     const chew=m.rest>0&&!m.stunned,walk=!(m.wait>0)&&!(m.rest>0)&&!m.aimed,stepAt=time*(s.lastRush?10:7),hop=still?.5:.5+.5*Math.sin(time*(walk?6:3)),grow=m.wait>0?(still?1:Math.max(.25,1-m.wait/1500*.75)*(1+.06*Math.sin(time*26))):1;
     const jaw=chew?(Math.sin(time*20)>0?1:0):m.stunned?0:m.far<=4?(Math.sin(time*13)>-.35?3:1):1,size=(.92+.06*Math.min(5,m.ate+(s.monsterRage||0)))*grow;
     beast={m,pose:monsterPose[jaw+'/'+(walk&&Math.sin(stepAt)<0?-1:1)],instance:[x-centerX,z-centerZ,monsterTurn+(m.stunned&&!still?.45*Math.sin(time*12):0),size,.05+.1*hop+(chew&&!still?.03*Math.abs(Math.sin(time*20)):0)],inView:x>=column-.02&&x<=column+view.width-1+.02&&z>=row-.02};
     shadows.push([x-centerX,z-centerZ,0,.95*size*(1-.18*hop),.002]);
    }
   }else monsterTurn=null;
   gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.uniform1i(shadowUniform,true);
   draw(floor,shadows);
   gl.uniform1i(shadowUniform,false);gl.depthMask(true);gl.disable(gl.BLEND);
   // V2057 C 사용자: 따라오는 두더지 — 화면(사각형)으로 자르면 일부 구간만 앞으로 나오거나 모서리 칸 머리가 잘림 →
   // 바닥 기준 판 경계(보이는 칸 바깥 반 칸 선)로 잘라 판 칸에 선 두더지는 머리까지 다 보이고, 판 밖 부분만 좌우위아래 테두리 뒤로 숨김. 선두·주먹은 안 자름
   const fieldX=Math.round((canvasWidth-fieldWidth)/2),fieldClip=()=>{if(hasHeadroom){gl.enable(gl.SCISSOR_TEST);gl.scissor(fieldX,0,fieldWidth,fieldHeight);}};
   if(hasHeadroom)gl.disable(gl.SCISSOR_TEST);
   worldClipNow=[column-.5-centerX,column+view.width-.5-centerX,row-.5-centerZ,row+view.height-.5-centerZ];/* 판 경계(바닥 기준): 좌·우·위·아래 */
   // V2059 C 사용자: 맵 제일 윗칸(0번 줄)이 화면 맨 위에 보일 때만 윗줄 머리가 위 테두리 앞, 그 밖(아래로 이동 중)엔 화면 높이로 잘라 위 테두리 뒤
   screenTopNow=row>.01?1:0;
   gl.uniform1i(clipWorldU,1);gl.uniform4fv(worldClipU,worldClipNow);gl.uniform1i(screenTopU,screenTopNow);/* V2057 C 사용자: 위쪽 = 머리 앞, 좌우 = 테두리 앞 */
   gl.uniform1i(headingClipU,1);/* 따라오는 두더지만: 위아래를 보고(움직이고) 있으면 위 테두리 뒤 */
   gl.uniform1i(inkMole,!!inkTarget);
   for(const [pose,[clipped,free]] of groups){draw(pose,clipped);draw(pose,free);}
   if(beast){
    draw(beast.pose,[beast.instance]);const angry=s.monsterRage>0||beast.m.ate>=2,pulse=.5+.5*Math.sin(time*(beast.m.far<=3?11:5));
    gl.uniform3f(hullColorU,...(beast.m.stunned?[.62,.62,.68]:angry?[1,.12,.2]:[1,.25,.85]));gl.uniform1i(hullUniform,true);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.enable(gl.CULL_FACE);gl.cullFace(HULL_CULL);
    for(const [w,a] of [[.11,.16+.14*pulse],[.06,.35+.25*pulse]]){gl.uniform1f(hullWidthUniform,w);gl.uniform1f(hullAlphaUniform,a);draw(beast.pose,[beast.instance]);}
    gl.disable(gl.CULL_FACE);gl.depthMask(true);gl.disable(gl.BLEND);gl.uniform1i(hullUniform,false);gl.uniform3f(hullColorU,.45,.92,1.);
   }
   if(monsterBreak){/* 산산조각: 네모 조각 42개가 튀어 올랐다 바닥에 한 번 튕기고 작아짐(1초) */
    const age=time-monsterBreak.start,bits=[[],[],[]];
    if(age<0||age>1)monsterBreak=null;else{
     for(let n=0;n<42;n++){const rnd=k=>Math.abs(Math.sin(n*12.99+k*78.23)*43758.55)%1,a=rnd(1)*Math.PI*2,speed=.3+2.3*rnd(2),vy=1.6+3.2*rnd(3),ox=(rnd(4)-.5)*.7,oz=(rnd(5)-.5)*.7;let y=.1+rnd(6)*.6+vy*age-7.5*age*age;if(y<.06)y=.06+Math.abs(Math.sin(age*9+n))*.16*(1-age);
      bits[n%7===0?2:n%2].push([monsterBreak.x-centerX+ox+Math.cos(a)*speed*age,monsterBreak.y-centerZ+oz+Math.sin(a)*speed*age,a+age*9,(1.55-.8*rnd(7))*Math.min(1,(1-age)*3),y]);}
     bits.forEach((list,k)=>draw(monsterBits[k],list));
    }
   }
   if(rivalItems.length){
    const boss=MG.NeonSnakeCore.BOSSES[s.boss.id],hex=[1,3,5].map(k=>parseInt(boss.color.slice(k,k+2),16)/255),stunned=s.boss.rival.stun>0;
    gl.uniform3f(bossTintU,...hex.map(v=>Math.pow(v,2.2)));gl.uniform1f(bossMixU,stunned?.45:0);
    const vanePose=rivalItems.find(it=>it.head)?.pose;if(vanePose?.spin){const dt=Math.min(.1,Math.max(0,time-vaneAt));vaneAt=time;vane=(vane+(reduceMotion?.matches?0:dt)*(stunned?1.5:s.boss.skill?.warn?20:8))%(Math.PI*2);gl.uniformMatrix4fv(hatMoveUniform,false,spinMatrix(vanePose.spin,vane));}
    const rg=new Map();for(const it of rivalItems){if(!rg.has(it.pose))rg.set(it.pose,[[],[]]);rg.get(it.pose)[it.inView?1:0].push(it.instance);}
    for(const [pose,[clipped,free]] of rg){draw(pose,clipped);draw(pose,free);}
    gl.uniform1f(bossMixU,0);
    // 보스 색 윤곽 빛(숨 쉬듯), 기절이면 회색 깜빡
    const pulse=.5+.5*Math.sin(time*4),blink=stunned?.5+.5*Math.sin(time*18):1;
    gl.uniform3f(hullColorU,...(stunned?[.62,.62,.68]:hex));gl.uniform1i(hullUniform,true);
    gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.enable(gl.CULL_FACE);gl.cullFace(HULL_CULL);
    for(const [w,a] of [[.09,(.14+.1*pulse)*blink],[.05,(.3+.2*pulse)*blink]]){gl.uniform1f(hullWidthUniform,w);gl.uniform1f(hullAlphaUniform,a);for(const [pose,[clipped,free]] of rg){draw(pose,clipped);draw(pose,free);}}
    const chief=rivalItems.find(it=>it.head);if(chief)for(const [w,a] of [[.13,(.16+.12*pulse)*blink],[.07,(.35+.2*pulse)*blink]]){gl.uniform1f(hullWidthUniform,w);gl.uniform1f(hullAlphaUniform,a);draw(chief.pose,[chief.instance]);}/* 선두는 윤곽 빛을 더 밝게 */
    gl.disable(gl.CULL_FACE);gl.depthMask(true);gl.disable(gl.BLEND);gl.uniform1i(hullUniform,false);gl.uniform3f(hullColorU,.45,.92,1.);if(vanePose?.spin)gl.uniformMatrix4fv(hatMoveUniform,false,IDENTITY);
   }
   gl.uniform1i(headingClipU,0);gl.uniform1i(clipWorldU,0);fieldClip();
   if(frontHead){gl.depthRange(0,frontHead.behind?1:.5);/* V2266 C 사용자: 돌·별·뒤 두더지 옆을 지날 때 가려짐 → 내 선두(주먹 포함)는 늘 맨 앞 */
    // V2057 C 사용자: 위쪽 모서리에서 방향을 틀면 첫 번째 두더지 머리가 모서리 뒤로 감 → 선두는 안 자름(항상 테두리 앞)
    if(hasHeadroom)gl.disable(gl.SCISSOR_TEST);
    const {pose,instance}=frontHead;
    const activeAttack=pose.pivots&&(fx.punch||fx.spin!=null);
    if(activeAttack){spinWide=Math.abs(Math.cos(instance[2]))*1.1-.1;
     for(let arm=0;arm<2;arm++){
      // V2027 C 사용자: 팔 회전 속도 3배(20 → 60rad/s) — 한 번 누르면(0.94초) 9바퀴
      // V2028 C 사용자: 좌우 팔 같은 타이밍으로 회전(전에는 반 바퀴 어긋남)
      const punch=fx.punch,pull=punch&&arm===punch.side&&punch.pull||0,phase=punch?(arm===punch.side?pull?1.05:-1.25:0):fx.spin*SPIN_SPEED;
      const jab=punch&&arm===punch.side?Math.sin(Math.PI*Math.min(1,punch.progress)):0;
      const blend=punch?pull||jab:Math.min(1,fx.spin/.075);
      gl.uniform2fv(shoulders[arm],pose.pivots[arm]);
      const w=pose.wrists?.[arm],k=punch||!w?0:SPIN_REACH;
      const dy=w?w[13]-pose.pivots[arm][0]:0,dz=w?w[14]-pose.pivots[arm][1]:0;
      setReach(arm,w,dy,dz,k,phase);
      gl.uniform4f(attacks[arm],Math.cos(phase),Math.sin(phase),.21*jab-.1*pull,blend);
     }
    }
    const hatFly=pose.hatCenter?hatFlight(time):0;
    gl.uniformMatrix4fv(hatMoveUniform,false,hatFly>0?hatMatrix(pose.hatCenter,hatFly):IDENTITY);
    const shield=fx.shieldAge!=null?shieldLook(fx.shieldAge):null;
    if(fx.frozen){gl.uniform3f(bossTintU,.42,.86,1);gl.uniform1f(bossMixU,.62);}
    draw(pose,[instance]);
    if(shield){
     // 바깥 윤곽 빛: 몸을 부풀린 뒷면만 반투명 하늘색(앞면은 몸에 가려 윤곽만 보임), 넓은 겹부터 그려 번지는 빛
     // 몸통 위로 새지 않게: 셰이더에서 깊이를 몸보다 뒤로(+.012) 밀어 실루엣 바깥(바닥 위)에서만 보임, 일반 반투명 합성
     gl.uniform1i(hullUniform,true);
     gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.enable(gl.CULL_FACE);gl.cullFace(HULL_CULL);
     for(let i=shield.length-1;i>=0;i--){const [w,a]=shield[i];if(a<=0)continue;gl.uniform1f(hullWidthUniform,w);gl.uniform1f(hullAlphaUniform,a);draw(pose,[instance]);}
     gl.disable(gl.CULL_FACE);gl.depthMask(true);gl.disable(gl.BLEND);gl.uniform1i(hullUniform,false);
    }
    if(hasHeadroom)gl.disable(gl.SCISSOR_TEST);/* 주먹은 안 잘림 → 테두리 앞 */
    if(fistMesh&&pose.wrists){
     gl.uniform1i(stoneUniform,true);
     gl.uniform1f(stoneTime,reduceMotion?.matches?0:time);gl.uniform1f(goldenUniform,fx.golden?1:0);
     for(const [arm,wrist] of pose.wrists.entries()){gl.uniform1f(fistSide,arm===0?-1:1);gl.uniformMatrix4fv(wristUniform,false,wrist);draw(fistMesh,[instance]);}
     gl.uniform1f(bossMixU,0);/* 얼어붙음은 주먹까지 */
     // V2033 C 사용자: 주먹도 실드 테두리 빛으로 감쌈(몸과 같은 방식)
     // V2036 C: 주먹을 뻗거나 돌릴 때도 주먹에 하늘색 에너지 빛이 모임(볼트론 펀치)
     const charge=fx.punch?.pull?fx.punch.pull:fx.punch?Math.sin(Math.PI*Math.min(1,fx.punch.progress)):fx.spin!=null?Math.min(1,fx.spin/.15)*.8:0;
     // V2264 C 사용자: 주먹에 늘 빛 — 평소 하늘색으로 은은히 숨 쉬고, 무적·스킬 때는 그 색으로 크게
     const power=fx.golden||fx.ai||fx.punch?.pull?1:0,beat=reduceMotion?.matches?.5:.5+.5*Math.sin(time*(power?9:3.2)),g0=Math.max(charge,power?.8+.2*beat:.34+.16*beat);
     gl.uniform3f(hullColorU,...(fx.golden?[1,.78,.12]:fx.punch?.pull?[1,.45,.08]:fx.ai?[.1,1,.78]:[.3,.84,1]));
     const fistGlow=shield&&!power?shield:[[.03,.7*g0],[.062,.36*g0],[power?.12:.095,.17*g0],...(power?[[.175,.09*g0]]:[])];
     if(fistGlow){const shield=fistGlow;
      gl.uniform1i(hullUniform,true);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.enable(gl.CULL_FACE);gl.cullFace(HULL_CULL);
      for(let i=shield.length-1;i>=0;i--){const [w,a]=shield[i];if(a<=0)continue;gl.uniform1f(hullWidthUniform,w);gl.uniform1f(hullAlphaUniform,a);
       for(const [arm,wrist] of pose.wrists.entries()){gl.uniform1f(fistSide,arm===0?-1:1);gl.uniformMatrix4fv(wristUniform,false,wrist);draw(fistMesh,[instance]);}}
      gl.disable(gl.CULL_FACE);gl.depthMask(true);gl.disable(gl.BLEND);gl.uniform1i(hullUniform,false);
     }
     gl.uniform3f(hullColorU,.45,.92,1.);
     if(activeAttack&&!fx.punch&&!reduceMotion?.matches){
      const blend=Math.min(1,fx.spin/.075);
      gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
      for(let g=1;g<=GHOSTS;g++){
       // V2036 C: 잔상은 주먹 쪽 하늘색 → 꼬리 쪽 주황 불꽃(볼트론 펀치)
       const tg=(g-1)/(GHOSTS-1);if(fx.golden)gl.uniform3f(ghostTintUniform,1,.88-.4*tg,.32-.25*tg);else gl.uniform3f(ghostTintUniform,.3+.7*tg,.75-.2*tg,1-.85*tg);
       gl.uniform1f(ghostUniform,.3*(1-.65*g/(GHOSTS+1)));
       for(const [arm,wrist] of pose.wrists.entries()){
        const phase=fx.spin*SPIN_SPEED-g*GHOST_STEP;
        gl.uniform4f(attacks[arm],Math.cos(phase),Math.sin(phase),0,blend);setReach(arm,wrist,wrist[13]-pose.pivots[arm][0],wrist[14]-pose.pivots[arm][1],SPIN_REACH,phase);
        gl.uniform1f(fistSide,arm===0?-1:1);gl.uniformMatrix4fv(wristUniform,false,wrist);draw(fistMesh,[instance]);
       }
      }
      gl.uniform1f(ghostUniform,0);gl.depthMask(true);gl.disable(gl.BLEND);
     }
     gl.uniform1i(stoneUniform,false);
    }
    gl.uniform1f(bossMixU,0);
    if(activeAttack)for(const attack of attacks)gl.uniform4f(attack,1,0,0,0);
    fieldClip();
   }
   const onBoard=candies.map(()=>[]);
   gl.depthRange(0,1);
   for(const food of s.foods){
    if(!foodStarts.has(food))foodStarts.set(food,time);
    const age=time-foodStarts.get(food),pulse=Math.cos(age*Math.PI*2/1.25+(food.x+food.y*2)*.45);
    const color=food.kind==='golden'?goldCandy:food.color??0;
    onBoard[color].push([food.x-centerX,food.y-centerZ,Math.sin(age*2)*.30,(color===goldCandy?1.12:1)+.09*pulse,.015]);
   }
   // V2058 C 사용자: 별사탕도 두더지와 같은 테두리 규칙(맨 윗줄 = 앞, 그 아래 좌우 = 테두리 뒤)
   if(hasHeadroom)gl.disable(gl.SCISSOR_TEST);gl.uniform1i(clipWorldU,1);
   gl.uniform1i(inkMole,0);onBoard.forEach((items,i)=>draw(candyGlows[i],items));gl.uniform1i(inkMole,!!inkTarget);onBoard.forEach((items,i)=>draw(candies[i],items));gl.uniform1i(inkMole,0);
   gl.uniform1i(clipWorldU,0);
   // V2257 C 사용자: 두더지·별 앞에 오는 것 — 불·물 벽·회오리 앞면(거리 비교로 중첩), 번개·발동 빛기둥(맨 앞). 내 선두 자리는 비쳐 보임
   if(skillView){const l=frontHead?.instance;skillView.lead=l?[l[0],l[1]-.3]:null;drawCalls+=skillFx.draw(s,fx.skills,time,skillView,true);gl.useProgram(program);}
   fieldClip();
   if(hasHeadroom)gl.disable(gl.SCISSOR_TEST);/* 돌·화염돌은 셰이더에서 판 경계로 자름 */
   drawWeapons(s,time,progress,view,camera,os,Math.min(1,fieldHeight/canvasHeight),Math.min(1,fieldWidth/canvasWidth),centerX,centerZ,r=>r.x>=left-1&&r.x<=right&&r.y>=top-1&&r.y<=bottom);
   drawRocks(s,time,view,camera,os,Math.min(1,fieldHeight/canvasHeight),Math.min(1,fieldWidth/canvasWidth),centerX,centerZ,r=>r.x>=left-1&&r.x<=right&&r.y>=top-1&&r.y<=bottom);
   if(hasHeadroom)gl.disable(gl.SCISSOR_TEST);
   if(inkTarget){inkBounds[2]=canvasWidth;inkBounds[3]=canvasHeight;outline.present(null,inkBounds,1,1,1.45*dpr);gl.disable(gl.BLEND);}
  }
  function dispose(){if(disposed)return;disposed=true;outline?.dispose();skillFx?.dispose();vaos.forEach(x=>gl.deleteVertexArray(x));buffers.forEach(x=>gl.deleteBuffer(x));shaders.forEach(x=>gl.deleteShader(x));if(stoneTexture)gl.deleteTexture(stoneTexture);if(rockProgram)gl.deleteProgram(rockProgram);rockTextures?.forEach(x=>gl.deleteTexture(x));gl.deleteProgram(program);canvas.removeEventListener('webglcontextlost',lost);gl.getExtension('WEBGL_lose_context')?.loseContext();}
  function lost(e){e.preventDefault();onLost?.();}canvas.addEventListener('webglcontextlost',lost);return{render,dispose,hitRock:(x,y,time)=>rockShakes.set(x+','+y,time),breakRock:(x,y,time)=>{rockShakes.delete(x+','+y);rockDebris.push({x,y,start:time});},breakMonster:(x,y,time)=>{monsterBreak={x,y,start:time};},dropFollower:(s,index)=>{looksByRun.get(s)?.splice(index,1);styleByRun.get(s)?.splice(index,1);},stats:()=>({drawCalls,trianglesAtLastFrame:triangles,sharedHeadVariants:1+followers.length,gpuBuffers:buffers.length})};
  }catch(e){outline?.dispose();fists?.bitmap.close();vaos.forEach(x=>gl.deleteVertexArray(x));buffers.forEach(x=>gl.deleteBuffer(x));shaders.forEach(x=>gl.deleteShader(x));if(stoneTexture)gl.deleteTexture(stoneTexture);if(program)gl.deleteProgram(program);throw e;}
 }
 MG.NeonSnakeRenderer={create,projectCell,viewport,cameraFor,followCamera,rewardIcons};
})(window);
