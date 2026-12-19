/* Separate, scissored viewports for guide actors; never touches the game renderer. */
(function(root){'use strict';const MG=root.MoleGame,R=root.StudioRig,AP=MG.MoleAppearances,cache=new Map();
 const paths={smoke:'assets/characters-v1729/behavior-smoke.glb',thief:'assets/characters-v1694/behavior-thief.glb',drink:'assets/characters-v1725/behavior-drink.glb',phone:'assets/characters-v1694/behavior-phone.glb',base:'assets/characters-v1727/mole-game-smile.glb'};
 const LOWER_HANDS=new Set(['smoke'])/* V2198 C 사용자: 도둑 두더지는 원래 동작으로 되돌림 */,ARM_BONE=/^(Shoulder|Clavicle|Armpit|UpperArm|Forearm|Hand|Finger|Thumb)/;
 const tints=['#E5483F','#4285E8','#FFCA52','#4DBB6E','#9B5FD8'].map(hex=>[1,3,5].map(i=>Math.pow(parseInt(hex.slice(i,i+2),16)/255,2.2)).concat(1));
 function load(id){if(!cache.has(id))cache.set(id,fetch(paths[id]).then(r=>{if(!r.ok)throw Error('Guide actor '+r.status);return r.arrayBuffer();}).then(b=>AP.prepare(R.parseGLB(b),['mohawk'])).catch(e=>{cache.delete(id);throw e;}));return cache.get(id);}
 /* V2202 C 사용자: 설명 팝업과 두더지 동시에 — 열 때마다 모델 숫자 자료 풀기(약 2초)를 반복하던 것, 한 번 푼 자료 기억 */
 const accCache=new WeakMap(),colorCache=new WeakMap();
 function acc(model,i){let m=accCache.get(model);if(!m)accCache.set(model,m=new Map());if(!m.has(i))m.set(i,R.accessor(model,i));return m.get(i);}
 function vertexColorsOf(model,p){if(!colorCache.has(p))colorCache.set(p,AP.vertexColors(model,p,'mohawk')||null);return colorCache.get(p);}
 async function mount(host,samples){
  const models=await Promise.all(samples.map(s=>load(s.behavior||'base')));if(!host.isConnected)return()=>{};
  /* V2197 C 사용자: 설명창 방귀·도둑 두더지도 콜라 두더지처럼 손 내림 = 일반 두더지 Idle 자세를 같은 이름 뼈에 덮음(소품은 원래 동작) */
  const lowered=samples.some(s=>LOWER_HANDS.has(s.behavior))?R.prepare(await load('base')):null;if(!host.isConnected)return()=>{};
  /* 팔·손 뼈만: 일반 두더지 Idle 값(없으면 기본 자세)으로 고정 — 몸·표정은 원래 동작 */
  const parentOf=(nodes,i)=>nodes.findIndex(n=>(n.children||[]).includes(i));
  const baseWorlds=lowered&&AP.pose(lowered,'Idle',0,true,null,0,'mohawk');
  /* 방귀·도둑 오른손은 몸통에 바로 붙어 있음(일반은 위팔) → 일반 두더지의 손 내린 실제 위치로 옮김(손가락·돈 자루 같이) */
  const handFixOf=model=>{if(!lowered)return [];const nodes=model.json.nodes,base=lowered.model.json.nodes,fixes=[];
   nodes.forEach((n,node)=>{if(!ARM_BONE.test(n.name||''))return;const src=base.findIndex(b=>b.name===n.name),parent=parentOf(nodes,node);if(src<0||parent<0)return;const baseParent=parentOf(base,src);if(baseParent>=0&&base[baseParent].name===nodes[parent].name)return;const anchor=base.findIndex(b=>b.name===nodes[parent].name);if(anchor<0)return;
    const under=[],walk=i=>{under.push(i);(nodes[i].children||[]).forEach(walk);};walk(node);const bones=under.filter(k=>ARM_BONE.test(nodes[k].name||'')),props=under.filter(k=>!bones.includes(k));fixes.push({node,parent,bones,props,propRoot:(nodes[node].children||[]).find(k=>props.includes(k))??-1,rel:R.multiply(R.inverse(baseWorlds[anchor]),baseWorlds[src])});});
   return fixes;};
  const PROP_AT=[.3,-.25,.3];
  const applyHandFix=(fixes,worlds)=>{for(const f of fixes){const hand=R.multiply(worlds[f.parent],f.rel),delta=R.multiply(hand,R.inverse(worlds[f.node]));
   for(const i of f.bones)worlds[i]=R.multiply(delta,worlds[i]);
   /* 손에 든 소품(돈 자루) = 돌리지 않고 내린 손 바로 옆·앞으로 옮김(손 따라 돌리면 몸 뒤로 숨음) */
   if(f.propRoot<0)continue;const old=worlds[f.propRoot],s=Math.hypot(old[0],old[1],old[2]);
   /* 똑바로 세워 앞($)이 보이게 */
   const move=R.multiply([0,0,s,0,0,s,0,0,-s,0,0,0,hand[12]+PROP_AT[0],hand[13]+PROP_AT[1],hand[14]+PROP_AT[2],1],R.inverse(old));
   for(const i of f.props)worlds[i]=R.multiply(move,worlds[i]);}};
  const idleOf=model=>{if(!lowered)return null;const base=lowered.model.json.nodes,clip=lowered.animations.find(a=>a.name==='Idle'),tracks=[];
   model.json.nodes.forEach((n,node)=>{if(!ARM_BONE.test(n.name||''))return;const src=base.findIndex(b=>b.name===n.name);if(src<0)return;
    for(const [path,width,rest] of [['translation',3,[0,0,0]],['rotation',4,[0,0,0,1]],['scale',3,[1,1,1]]]){const tr=clip?.tracks.find(t=>t.node===src&&t.path===path);tracks.push(tr?{...tr,node}:{node,path,width,times:new Float32Array([0]),values:new Float32Array(base[src][path]||rest),interpolation:'STEP'});}});
   return tracks;};
  const canvas=document.createElement('canvas');canvas.className='guide-actors';canvas.setAttribute('aria-hidden','true');host.appendChild(canvas);
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true});if(!gl){canvas.remove();throw Error('Guide WebGL2 unavailable');}
  let stopped=false,raf=0,last=0,time=0;const buffers=[],textures=[],shaders=[];let program,outlinePass;
  function dispose(){if(stopped)return;stopped=true;cancelAnimationFrame(raf);outlinePass?.dispose();buffers.forEach(b=>gl.deleteBuffer(b));textures.forEach(t=>gl.deleteTexture(t));shaders.forEach(s=>gl.deleteShader(s));if(program)gl.deleteProgram(program);canvas.remove();const ext=gl.getExtension('WEBGL_lose_context');if(ext)ext.loseContext();}
  try{
  const outline=MG.MoleOutline;
  /* V2217 C 사용자: 도둑 두더지 손 안 바뀜 — 게임판(V2216 C)만 고치고 설명 창은 옛 왼손 손목 그대로였음 → 같은 각도 */
  const actors=models.map((model,i)=>{const runtime=R.prepare(model);if(samples[i].behavior==='thief'){const node=model.json.nodes.findIndex(n=>n.name==='Hand.L'),track=runtime.animations.find(c=>c.name==='Behavior')?.tracks.find(t=>t.node===node&&t.path==='rotation');if(track)for(let k=0;k<track.values.length;k+=4)track.values.set([-0.21314117,0.70056063,0.03459567,0.68013883],k);}return {model,runtime,idle:LOWER_HANDS.has(samples[i].behavior)?idleOf(model):null,handFix:LOWER_HANDS.has(samples[i].behavior)?handFixOf(model):[],faceJoints:outline?.faceJoints(runtime,model),draws:[]};});const joints=Math.max(1,...actors.flatMap(a=>a.runtime.skins.map(s=>s.joints.length)));
  if(joints*4+16>gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS))throw Error('Guide joint capacity');
  const vs=`#version 300 es
precision highp float;in vec3 aPosition,aNormal;in vec4 aColor,aJoints,aWeights;in vec2 aUV;uniform mat4 uModel,uVP,uBones[${joints}];uniform bool uSkin;uniform float uOutline;uniform bool uMaskPart;uniform highp uvec2 uFaceJoints;out float vDetail;out vec3 vNormal;out vec4 vColor;out vec2 vUV;
void main(){mat4 s=mat4(1.);if(uSkin)s=aWeights.x*uBones[int(aJoints.x)]+aWeights.y*uBones[int(aJoints.y)]+aWeights.z*uBones[int(aJoints.z)]+aWeights.w*uBones[int(aJoints.w)];vDetail=0.;if(uSkin&&uMaskPart){for(int i=0;i<4;i++){uint j=uint(aJoints[i]);vDetail+=aWeights[i]*float((uFaceJoints[int(j/32u)]>>(j%32u))&1u);}}vec4 p=uModel*s*vec4(aPosition,1.);vNormal=mat3(uModel)*mat3(s)*aNormal;p.xyz+=normalize(vNormal)*uOutline;vColor=aColor;vUV=aUV;gl_Position=uVP*p;}`;
  const fs=`#version 300 es
precision highp float;in vec3 vNormal;in vec4 vColor;in vec2 vUV;uniform vec4 uColor;uniform bool uHasTexture,uOutlinePass;uniform sampler2D uTexture;uniform bool uMaskPart;in float vDetail;layout(location=0) out vec4 frag;layout(location=1) out vec4 moleMask;
void main(){if(uOutlinePass){frag=vec4(0.,1.,.2353,1.);moleMask=vec4(0.,0.,0.,1.);return;}vec4 tex=uHasTexture?texture(uTexture,vUV):vec4(1.);float alpha=tex.a*uColor.a*vColor.a;if(alpha<.03)discard;vec3 n=normalize(vNormal);if(!gl_FrontFacing)n=-n;float light=.4+.6*max(0.,dot(n,normalize(vec3(-.4,.85,1.))));vec3 color=uColor.rgb*vColor.rgb*(uHasTexture?pow(tex.rgb,vec3(2.2)):vec3(1.))*light;frag=vec4(pow(max(color,vec3(0.)),vec3(1./2.2)),alpha);moleMask=vec4(float(uMaskPart&&vDetail<.5),0.,0.,alpha);}`;
  function shader(type,text,retain=true){const s=gl.createShader(type);gl.shaderSource(s,text);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const message=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(message);}if(retain)shaders.push(s);return s;}
  program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
  try{outlinePass=outline?.createPass(gl,(type,text)=>shader(type,text,false),false,true)/* V2216 C 사용자: 설명 창 두더지 테두리 지저분 → 게임판(V2201 C)처럼 계단 방지 */;}catch(e){console.warn('Guide outline unavailable',e);}
  const U=Object.fromEntries(['uMaskPart','uFaceJoints','uModel','uVP','uBones[0]','uSkin','uColor','uHasTexture','uTexture','uOutline','uOutlinePass'].map(n=>[n,gl.getUniformLocation(program,n)])),A=Object.fromEntries(['aPosition','aNormal','aColor','aJoints','aWeights','aUV'].map(n=>[n,gl.getAttribLocation(program,n)]));
  function buffer(data,target=gl.ARRAY_BUFFER){const b=gl.createBuffer();buffers.push(b);gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);return b;}
  function bind(b,id,n){if(id<0)return;gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(id);gl.vertexAttribPointer(id,n,gl.FLOAT,false,0,0);}
  const sharedGeo=new Map();
  for(let a=0;a<actors.length;a++){const actor=actors[a],model=actor.model,g=model.json,sample=samples[a],color=sample.golden?[1,.62,.08,1]:tints[sample.tint]|| (sample.kind==='animal'?MG.ClayRoundOne.animalVariant(sample.color).color:null),body=g.materials.find(m=>m.name==='Clay warm caramel').pbrMetallicRoughness.baseColorFactor;
   for(let node=0;node<g.nodes.length;node++){const n=g.nodes[node],name=n.name||'';if(n.mesh===undefined||n.extras?.appearanceStyle&&n.extras.appearanceStyle!=='mohawk'||/^Surprise /.test(name)||name==='Mole_Carrier_Skin'&&!sample.bomb||name==='Mole_Clay_Skin'&&sample.bomb||LOWER_HANDS.has(sample.behavior)&&/^Tip smoke /.test(name)/* V2197 C 사용자: 손 내리면 손끝 연기가 코 앞에 떠 있음 → 뺌 */)continue;
    for(const p of g.meshes[n.mesh].primitives){const mat=g.materials[p.material]||{},pbr=mat.pbrMetallicRoughness||{};if((mat.name||'').startsWith('Carry bomb ')&&!sample.bomb)continue;if(/^Bottle text (ko|en)$/.test(name)&&!name.endsWith(root.FGH.I18N.lang==='ko'?'ko':'en'))continue;
     const position=acc(model,p.attributes.POSITION),count=position.length/3,width=p.attributes.COLOR_0===undefined?4:g.accessors[p.attributes.COLOR_0].type==='VEC3'?3:4;
     /* V2202 C: 같은 모델 두더지끼리 꼭짓점 자료(화면 메모리)는 한 번만 올려 같이 씀 — 머리 색만 다른 경우 색 자료만 따로 */
     const tinted=!!color&&mat.name==='Head smooth tone',shared=sharedGeo.get(p);
     let colors=null;if(!shared||tinted){colors=p.attributes.COLOR_0===undefined?new Float32Array(count*4).fill(1):new Float32Array(tinted?acc(model,p.attributes.COLOR_0):(vertexColorsOf(model,p)||acc(model,p.attributes.COLOR_0)));
     if(tinted)for(let i=0;i<colors.length;i+=width)for(let k=0;k<3;k++)colors[i+k]=sample.golden?color[k]:Math.min(1,colors[i+k]/body[k]*color[k]);}
     let factor=AP.materialColor(mat,'mohawk');if(color&&['Clay warm caramel','Feet cocoa'].includes(mat.name))factor=color;if(color&&mat.name==='Muzzle peach cream')factor=color.map((c,i)=>i<3?c+(1-c)*.4:1);
     const draw0={node,factor,skipOutline:outline?.skipMesh(mat.name||'',name),bombOutline:!!sample.bomb&&(mat.name||'').startsWith('Carry bomb ')&&!/^Carry bomb (fuse|tip)$/.test(mat.name),double:mat.doubleSided,width};
     if(shared){actor.draws.push(Object.assign(draw0,shared,tinted?{colors:buffer(colors)}:{}));continue;}
     const indices=p.indices===undefined?null:new Uint32Array(acc(model,p.indices));let texture=null;
     if(pbr.baseColorTexture){const image=g.images[g.textures[pbr.baseColorTexture.index].source],view=g.bufferViews[image.bufferView],bitmap=await createImageBitmap(new Blob([model.bin.subarray(view.byteOffset||0,(view.byteOffset||0)+view.byteLength)],{type:image.mimeType||'image/png'}),{colorSpaceConversion:'none',premultiplyAlpha:'none'});texture=gl.createTexture();textures.push(texture);gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,bitmap);bitmap.close();gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);}
     const data=(attr,size)=>p.attributes[attr]===undefined?new Float32Array(count*size):acc(model,p.attributes[attr]);
     /* 같이 쓰는 색 자료 = 머리 색 안 바꾼 원래 색 */
     const plain=tinted?(p.attributes.COLOR_0===undefined?new Float32Array(count*4).fill(1):(vertexColorsOf(model,p)||acc(model,p.attributes.COLOR_0))):colors;
     const geo={texture,position:buffer(position),normal:buffer(data('NORMAL',3)),colors:buffer(plain),joints:buffer(data('JOINTS_0',4)),weights:buffer(data('WEIGHTS_0',4)),uv:buffer(data('TEXCOORD_0',2)),indices:indices?buffer(indices,gl.ELEMENT_ARRAY_BUFFER):null,count:indices?indices.length:count};
     sharedGeo.set(p,geo);actor.draws.push(Object.assign(draw0,geo,tinted?{colors:buffer(colors)}:{}));
    }
   }
  }
  if(!host.isConnected){dispose();return()=>{};}
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.uniform1i(U.uTexture,0);
  const outlineBounds=new Float32Array(4);
  function frame(now){if(stopped)return;if(!host.isConnected){dispose();return;}raf=requestAnimationFrame(frame);if(document.hidden){last=0;return;}if(last&&now-last<32)return;time+=last?Math.min(.1,(now-last)/1000):0;last=now;
   const box=host.getBoundingClientRect(),dpr=Math.min(root.devicePixelRatio||1,1.5),w=Math.max(1,Math.round(box.width*dpr)),h=Math.max(1,Math.round(box.height*dpr));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
   const target=outlinePass?.prepare(w,h);
   gl.bindFramebuffer(gl.FRAMEBUFFER,target||null);gl.useProgram(program);
   gl.disable(gl.SCISSOR_TEST);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.SCISSOR_TEST);
   actors.forEach((actor,i)=>{const sample=samples[i],r=sample.slot.getBoundingClientRect(),x=Math.round((r.left-box.left)*dpr),y=Math.round((box.bottom-r.bottom)*dpr),sw=Math.max(1,Math.round(r.width*dpr)),sh=Math.max(1,Math.round(r.height*dpr));gl.viewport(x,y,sw,sh);gl.scissor(x,y,sw,sh);gl.clear(gl.DEPTH_BUFFER_BIT);
    const span=4.4,projection=new Float32Array([2/(span*sw/sh),0,0,0,0,2/span,0,0,0,0,-2/50,0,0,0,-1,1]);gl.uniformMatrix4fv(U.uVP,false,R.multiply(projection,R.lookAt([0,6.6,8.66],[0,1.6,0])));
    const runtime=actor.runtime,t=sample.behavior==='smoke'&&time>3?1.5+(time-1.5)%1.5:time,bombT=time%3.4/* V2198 C 사용자: 폭탄 두더지 = 게임처럼 폭탄 살짝 위로 던지기(1.4초) 뒤 들고 있기, 반복 */,clip=sample.behavior?'Behavior':sample.bomb?(bombT<1.4?'CarryBounce':'CarryIdle'):'Idle'/* V2197 C 사용자: 일반·색깔·황금 = 턱에 손 올림(RimIdle) → 손 내림 */,worlds=AP.pose(runtime,clip,clip==='CarryBounce'?bombT:clip==='CarryIdle'?Math.max(0,bombT-1.4):t,clip!=='CarryBounce',actor.idle,time,'mohawk');applyHandFix(actor.handFix,worlds);
    gl.uniform1f(U.uOutline,0);gl.uniform1i(U.uOutlinePass,0);
    for(const d of actor.draws){const palette=R.palette(runtime,worlds,d.node);
     const seed=!!target&&!d.skipOutline;gl.uniform1i(U.uMaskPart,seed);
     if(seed&&palette)gl.uniform2uiv(U.uFaceJoints,actor.faceJoints[actor.model.json.nodes[d.node].skin]);gl.uniformMatrix4fv(U.uModel,false,worlds[d.node]);gl.uniform1i(U.uSkin,!!palette);if(palette)gl.uniformMatrix4fv(U['uBones[0]'],false,palette);gl.uniform4fv(U.uColor,d.factor);gl.uniform1i(U.uHasTexture,!!d.texture);if(d.texture){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,d.texture);}d.double?gl.disable(gl.CULL_FACE):gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);bind(d.position,A.aPosition,3);bind(d.normal,A.aNormal,3);bind(d.colors,A.aColor,d.width);bind(d.joints,A.aJoints,4);bind(d.weights,A.aWeights,4);bind(d.uv,A.aUV,2);const draw=()=>{if(d.indices){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,d.indices);gl.drawElements(gl.TRIANGLES,d.count,gl.UNSIGNED_INT,0);}else gl.drawArrays(gl.TRIANGLES,0,d.count);};draw();if(d.bombOutline){gl.uniform1f(U.uOutline,span/sh*1.4);gl.uniform1i(U.uOutlinePass,1);gl.enable(gl.CULL_FACE);gl.cullFace(gl.FRONT);gl.depthMask(false);draw();gl.depthMask(true);gl.cullFace(gl.BACK);gl.uniform1f(U.uOutline,0);gl.uniform1i(U.uOutlinePass,0);}}
   });
   if(target){outlineBounds[2]=w;outlineBounds[3]=h;outlinePass.present(null,outlineBounds,1,1,1.4*dpr);}
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();dispose();});raf=requestAnimationFrame(frame);return dispose;
  }catch(e){dispose();throw e;}
 }
 /* V2202 C 사용자: 설명 팝업과 두더지가 동시에 나오게 — 모델을 미리 하나씩 쉬는 틈에 읽어 둠(게임 시작 때 규칙 창이 바로 떠서 앱 시작 후에 준비) */
 /* V2210 C 사용자 '광장 처음 들어가 걷기·날기 때 한두 번 끊김' = 여기서 숨은 화면을 만들어 6종을 한 번에 준비(약 0.9초 멈춤)한 탓.
    숨은 화면·셰이더 준비는 설명 창이 열 때마다 새로 하므로 헛일 → 뺌. 숫자 자료 풀기만 부품 하나씩, 쉬는 틈이 남을 때만 */
 function preload(){const ids=Object.keys(paths),idle=root.requestIdleCallback||(f=>setTimeout(()=>f({timeRemaining:()=>8}),200)),queue=[];
  const next=()=>{const id=ids.shift();if(id){load(id).then(model=>{for(const mesh of model.json.meshes||[])for(const p of mesh.primitives)queue.push([model,p]);},()=>{}).then(()=>idle(next,{timeout:3000}));return;}idle(warm,{timeout:3000});};
  const warm=deadline=>{do{const item=queue.shift();if(!item)return;const [model,p]=item;for(const i of Object.values(p.attributes))acc(model,i);if(p.indices!==undefined)acc(model,p.indices);if(p.attributes.COLOR_0!==undefined)vertexColorsOf(model,p);}while(deadline.timeRemaining()>6);idle(warm,{timeout:3000});};
  idle(next,{timeout:3000});}
 if(document.readyState==='complete')setTimeout(preload,3000);else root.addEventListener('load',()=>setTimeout(preload,3000),{once:true});
 MG.GuideActors={mount};
})(window);
