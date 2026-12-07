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
   fetch('assets/neon-snake-stone-fists.json',options).then(r=>{if(!r.ok)throw Error('Snake fist poses '+r.status);return r.json();})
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
 const FIST_TWIST=-Math.PI/2,FIST_BEND_AXIS='x',FIST_BEND=Math.PI/6;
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
  mesh.indices=kept;mesh.wrists=pose.wrists.map(matrix=>turnLocal(turnLocal(Float32Array.from(matrix),'y',FIST_TWIST),FIST_BEND_AXIS,FIST_BEND));mesh.pivots=pose.pivots;
  return mesh;
 }
 async function geometry(signal,fistsReady){
  const [followers,lead,looks,fists]=await Promise.all([readGeometry('neon-snake-plaza-v2',signal),readGeometry('neon-snake-plaza-lead-v1',signal),fetch('assets/neon-snake-looks-v1.json',{signal,headers:{'X-Mole-Asset-Preparation':'1'}}).then(r=>{if(!r.ok)throw Error('Snake outfits '+r.status);return r.json();}),fistsReady]);
  const poses=fists?.poses;
  // V2022 C: 선두 밀짚모자 꼭짓점 + 모자 밑 모히칸(없어도 게임은 그대로)
  const hats=await fetch('assets/neon-snake-lead-hat-v1.json',{signal,headers:{'X-Mole-Asset-Preparation':'1'}}).then(r=>r.ok?r.json():null).catch(error=>{if(signal?.aborted)throw error;console.warn('Snake lead hat',error);return null;});
  const leadActor=lead.readActor(lead.manifest.cast[0],null,poses),leadId=lead.manifest.cast[0].id;
  if(hats){leadActor.walk.forEach((m,i)=>withHat(m,hats[leadId+'-walk-'+i]));withHat(leadActor.idle,hats[leadId+'-idle']);withHat(leadActor.happy,hats[leadId+'-happy']);}
  return {cast:[leadActor,...followers.manifest.cast.slice(1).map(actor=>followers.readActor(actor,looks))],eat:withHat(fitFists(lead.readMesh('leader-eat'),poses?.['leader-eat']),hats?.['leader-eat']),hurt:withHat(fitFists(lead.readMesh('leader-hurt'),poses?.['leader-hurt']),hats?.['leader-hurt'])};
 }
 function withHat(mesh,entry){
  if(!entry)return mesh;
  const weight=new Float32Array(mesh.positions.length/3),center=[0,0,0];let count=0;
  for(let i=0;i<entry.hat.length;i+=2){const start=entry.hat[i],end=start+entry.hat[i+1];weight.fill(1,start,end);for(let v=start;v<end;v++){for(let k=0;k<3;k++)center[k]+=mesh.positions[v*3+k];count++;}}
  mesh.hatWeight=weight;mesh.hatCenter=center.map(x=>x/Math.max(1,count));
  return mesh;
 }
 function starCandy(gold,shade){
  const positions=[],normals=[],colors=[];
  const points=Array.from({length:10},(_,i)=>{
   const angle=i*Math.PI/5-Math.PI/2,radius=i%2?.169:.32;
   return [Math.cos(angle)*radius,Math.sin(angle)*radius];
  });
  // Soften the tips and valleys before adding the candy's beveled edge.
  const outline=points.flatMap(([x,z],i)=>[points[(i+9)%10],points[(i+1)%10]].map(([nx,nz])=>[x+(nx-x)*.12,z+(nz-z)*.12]));
  const rings=[[.84,0],[1,.055],[.84,.155]].map(([size,height])=>outline.map(([x,z])=>[x*size,height,z*size]));
  function triangle(a,b,c,color){
   const u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]);
   const normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
   const length=Math.hypot(...normal);
   positions.push(...a,...b,...c);
   for(let i=0;i<3;i++){normals.push(...normal.map(x=>x/length));colors.push(...color);}
  }
  for(let i=0;i<outline.length;i++){
   const next=(i+1)%outline.length;
   for(let band=0;band<2;band++){
    const lower=rings[band],upper=rings[band+1];
    triangle(lower[i],upper[i],upper[next],shade[band]);
    triangle(lower[i],upper[next],lower[next],shade[band]);
   }
   triangle(rings[2][next],rings[2][i],[0,.188,0],shade[2]);
   triangle(rings[0][i],rings[0][next],[0,0,0],shade[0]);
  }
  return {positions:new Float32Array(positions),normals:new Float32Array(normals),colors:new Float32Array(colors)};
 }
 async function create(canvas,onLost,signal,options={}){const gl=canvas.getContext('webgl2',{alpha:true,antialias:true});if(!gl)throw Error('WebGL2 unavailable');gl.clearColor(.66,.86,.72,1);gl.clear(gl.COLOR_BUFFER_BIT);let disposed=false,stoneTexture=null;const buffers=[],vaos=[],shaders=[];
  // V2035 C: 광산 바위 그림 5장(기본 + 금 간 1~4단계, GPT 생성, 배경 지움)
  // V2037 C: 6번째 = AI 번개(공용 fx-v1) — 선두 몸 위 작은 번개를 3D 판에서(2번째 두더지 뒤)
  // V2038 C: 7번째 = 불덩이 광석, 8번째 = 불꽃 꼬리(공용 fx-v1)
  const rockReady=Promise.all(['neon-snake-rock-v1/stage-0','neon-snake-rock-v1/stage-1','neon-snake-rock-v1/stage-2','neon-snake-rock-v1/stage-3','neon-snake-rock-v1/stage-4','fx-v1/lightning-arc','neon-snake-fireball-v1/ore','fx-v1/fire-trail','neon-snake-prank-v2/moles','neon-snake-prank-v1/bomb','neon-snake-prank-v1/hole-back','neon-snake-prank-v1/hole-front'].map(i=>fetch('assets/'+i+'.webp',{signal,headers:{'X-Mole-Asset-Preparation':'1'}}).then(r=>{if(!r.ok)throw Error('Snake rock '+r.status);return r.blob();}).then(b=>root.createImageBitmap(b)))).catch(error=>{if(!signal?.aborted)console.warn('Snake rock',error);return null;});
  const fistsReady=(options.fists===false?Promise.resolve(null):stoneFists(signal)).catch(error=>{if(!signal?.aborted)console.warn('Snake stone fist preparation',error);return null;});
  let data,fists;
  try{[data,fists]=await Promise.all([geometry(signal,fistsReady),fistsReady,prepareRewardIcons(signal)]);}
  catch(error){void fistsReady.then(loaded=>loaded?.bitmap.close());throw error;}
  if(!canvas.isConnected){fists?.bitmap.close();throw Error('Game closed during model load');}
  function shader(type,src){const s=gl.createShader(type);shaders.push(s);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
  let program=null;try{program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,`#version 300 es
precision highp float;layout(location=0)in vec3 p;layout(location=1)in vec3 normal;layout(location=2)in vec3 color;layout(location=3)in vec4 instance;layout(location=4)in float height;layout(location=5)in vec3 hairTint;layout(location=6)in vec3 clothingTint;layout(location=7)in float colorRole;layout(location=8)in vec2 uv;layout(location=9)in float armWeight;layout(location=10)in float hatWeight;uniform mat4 hatMove;
uniform vec2 span,camera,objectScale,leftShoulder,rightShoulder;uniform vec3 leftReach,rightReach;uniform float fieldRatio,widthRatio,fistSide;uniform bool stone;uniform mat4 wrist;uniform vec4 leftAttack,rightAttack;uniform bool hull;uniform float hullWidth;out vec3 N,C,stoneLocal;out vec2 local,stoneUV;flat out vec2 cellCenter;
void main(){float a=instance.z,c=cos(a),s=sin(a);vec3 point=stone?(wrist*vec4(p,1.)).xyz:p;vec3 n=stone?mat3(wrist)*normal:normal;if(hatWeight>.5){point=(hatMove*vec4(point,1.)).xyz;n=mat3(hatMove)*n;}
float arm=stone?fistSide:armWeight;
if(abs(arm)>.001){vec4 attack=arm<0.?leftAttack:rightAttack;vec2 shoulder=arm<0.?leftShoulder:rightShoulder;vec3 reach=arm<0.?leftReach:rightReach;mat2 turn=mat2(attack.x,attack.y,-attack.y,attack.x);float blend=abs(arm)*attack.w;
point.yz=mix(point.yz,shoulder+turn*(point.yz-shoulder+reach.xy)+vec2(0.,attack.z),blend);point.x+=reach.z*(.5-.5*attack.x)*blend;n.yz=mix(n.yz,turn*n.yz,blend);}
if(hull){float L=length(point.xz);if(L>1e-4)point.xz+=point.xz/L*hullWidth;}vec3 v=point*instance.w;v=vec3(c*v.x+s*v.z,v.y,-s*v.x+c*v.z);N=vec3(c*n.x+s*n.z,n.y,-s*n.x+c*n.z);C=color;stoneUV=uv;stoneLocal=p;
if(colorRole>.5){vec3 tint=colorRole<1.5?hairTint:clothingTint;if(length(tint)>0.){float tone=sqrt(max(color.r,max(color.g,color.b)));C=tint*(.32+.68*tone);}}
local=p.xz;cellCenter=instance.xy;v*=vec3(objectScale.x,objectScale.y,objectScale.y);v+=vec3(instance.x,height,instance.y);float row=v.z-v.y*${viewHeight};float depth=v.y*${groundDepth}+v.z*${viewHeight};float clipY=-(row-camera.y)*2./span.y;gl_Position=vec4((v.x-camera.x)*2./span.x*widthRatio,(clipY+1.)*fieldRatio-1.,.5-depth*.04+(hull?.03:0.),1.);}`));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;in vec3 N,C,stoneLocal;in vec2 local,stoneUV;flat in vec2 cellCenter;uniform bool shadow,neonTiles,stone;uniform sampler2D stoneBase;uniform vec2 mapEdge;uniform float stoneTime,fistSide,ghost,golden,hullAlpha;uniform vec3 ghostTint;uniform bool hull;out vec4 frag;
void main(){
 if(hull){frag=vec4(.45,.92,1.,hullAlpha);return;}
 if(shadow){float a=(1.-smoothstep(.05,.5,length(local)))*.48;frag=vec4(.035,.04,.08,a);return;}
 if(neonTiles){
  float rim=max(abs(local.x),abs(local.y));
  float feather=max(.03,max(fwidth(local.x),fwidth(local.y)));
  float light=smoothstep(.5-feather,.5,rim);
  vec3 face=vec3(29.,32.,60.)/255.;
  vec3 edge=vec3(119.,169.,239.)/255.;
  if(any(greaterThanEqual(abs(cellCenter),mapEdge))){
   face=mix(vec3(.28,.105,.29),vec3(.34,.12,.33),local.y+.5);
   edge=vec3(1.,.43,.78);
  }
  frag=vec4(mix(face,edge,light*.82),1.);return;
 }
 float l=.48+.52*max(0.,dot(normalize(N),normalize(vec3(-.3,1.,.6))));
 vec3 color=C*l;
 if(stone){
  vec3 clay=texture(stoneBase,stoneUV).rgb;
  float tone=dot(clay,vec3(.25,.62,.13));
  float vein=smoothstep(.1,.4,clay.r-max(clay.g,clay.b)*1.45)*(1.-smoothstep(.08,.27,clay.g));
  float wave=.5+.5*sin(stoneTime*3.1-stoneLocal.y*8.5+stoneLocal.z*4.+fistSide*.55);
  float breath=.5+.5*sin(stoneTime*2.+fistSide*.4);
  vec3 stoneColor=mix(vec3(.014,.03,.09),vec3(.07,.24,.46),smoothstep(.035,.48,tone));
  color=stoneColor*l+stoneColor*(.09+.16*breath);
  color+=vein*vec3(.035,.48,1.)*(.34+.33*wave+.13*breath);
  /* V2030 C: 무적 중 돌주먹 황금빛(두더지팡 무적 글러브 황금색과 같은 연출) */
  if(golden>0.){vec3 gold=mix(vec3(.30,.18,.02),vec3(1.,.80,.22),smoothstep(.035,.48,tone))*l+vec3(.18,.12,.02)*breath;gold+=vein*vec3(1.,.86,.35)*(.45+.35*wave);color=mix(color,gold,golden);}
 }
 frag=vec4(pow(max(color,vec3(0.)),vec3(1./2.2)),1.);
 if(ghost>0.)frag=vec4(mix(frag.rgb,ghostTint,.88),ghost);
}`));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));const span=gl.getUniformLocation(program,'span'),shadowUniform=gl.getUniformLocation(program,'shadow'),neonTiles=gl.getUniformLocation(program,'neonTiles');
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
   let index=null;if(d.indices){if(sharedBuffers.has(d.indices))index=sharedBuffers.get(d.indices);else{index=gl.createBuffer();sharedBuffers.set(d.indices,index);buffers.push(index);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,d.indices,gl.STATIC_DRAW);}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);}return{vao,count:d.indices?d.indices.length:d.positions.length/3,index,wrists:d.wrists,pivots:d.pivots,hatCenter:d.hatCenter};}
  const [leader,...followers]=data.cast.map(actor=>({walkDuration:actor.walkDuration,walk:actor.walk.map(mesh),idle:mesh(actor.idle),happy:mesh(actor.happy)}));
  const stoneUniform=gl.getUniformLocation(program,'stone'),wristUniform=gl.getUniformLocation(program,'wrist');
  const fistSide=gl.getUniformLocation(program,'fistSide');
  const stoneTime=gl.getUniformLocation(program,'stoneTime'),reduceMotion=root.matchMedia?.('(prefers-reduced-motion: reduce)');
  const shoulders=['leftShoulder','rightShoulder'].map(name=>gl.getUniformLocation(program,name));
  const attacks=['leftAttack','rightAttack'].map(name=>gl.getUniformLocation(program,name));
  // V2016 C: 팔 돌리기 때 손목 방향으로 팔을 뻗음(어깨→손목 길이의 0.6배 더 = 1.6배)
  const reaches=['leftReach','rightReach'].map(name=>gl.getUniformLocation(program,name));const SPIN_REACH=.6;
  // V2017 C: 정면에서도 원이 보이도록 돌 때 주먹이 바깥 옆으로 벌어졌다 돌아옴(팔 길이의 0.5배)
  const SPIN_SIDE=.5;
  // V2017 C: 팔 돌리기 때 돌주먹 잔상(지나간 각도에 흐린 푸른 복사본)
  const ghostTintUniform=gl.getUniformLocation(program,'ghostTint');
  const ghostUniform=gl.getUniformLocation(program,'ghost'),GHOSTS=8,GHOST_STEP=.25,SPIN_SPEED=60;/* V2027 C: 3배 속도에서 한 화면당 약 1rad씩 돌아 끊겨 보이지 않게 잔상 8개·간격 .25rad(약 2rad 원호) */
  // V2027 C 사용자: 모자 벗겨지면 대머리로 보임 → 날려 보내지 않고 15~25초마다 0.6초간 위로 살짝 통 튀었다 얹힘(모히칸 안 보임)
  const goldenUniform=gl.getUniformLocation(program,'golden');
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
  // V2032 C 사용자: 무적 황금 테두리는 두더지보다 뒤 → 3D 판에서 바닥 다음·두더지 전에 그림(두더지팡 mole-board--invincible 과 같은 색·6px·1.4초 회전)
  const ringProgram=gl.createProgram();
  gl.attachShader(ringProgram,shader(gl.VERTEX_SHADER,`#version 300 es
void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}`));
  gl.attachShader(ringProgram,shader(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;uniform vec4 rect;uniform float thick,turn;out vec4 frag;
void main(){vec2 f=gl_FragCoord.xy-rect.xy;float d=min(min(f.x,rect.z-f.x),min(f.y,rect.w-f.y));if(d>thick||d<0.)discard;
float a=fract(atan(f.y-rect.w*.5,f.x-rect.z*.5)/6.2831853+turn);
vec3 c0=vec3(.6,.416,.016),c1=vec3(1.,.808,.2),c2=vec3(1.,.953,.69);float k=a*4.;
vec3 c=k<1.?mix(c0,c1,k):k<2.?mix(c1,c2,k-1.):k<3.?mix(c2,c1,k-2.):mix(c1,c0,k-3.);frag=vec4(c,1.);}`));
  gl.linkProgram(ringProgram);if(!gl.getProgramParameter(ringProgram,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(ringProgram));
  const ringU={rect:gl.getUniformLocation(ringProgram,'rect'),thick:gl.getUniformLocation(ringProgram,'thick'),turn:gl.getUniformLocation(ringProgram,'turn')};
  function drawRing(x,y,w,h,dpr,time){
   gl.useProgram(ringProgram);gl.bindVertexArray(null);gl.disable(gl.DEPTH_TEST);
   gl.uniform4f(ringU.rect,x,y,w,h);gl.uniform1f(ringU.thick,6*dpr);gl.uniform1f(ringU.turn,reduceMotion?.matches?0:-(time/1.4%1));
   gl.drawArrays(gl.TRIANGLES,0,3);gl.enable(gl.DEPTH_TEST);gl.useProgram(program);drawCalls++;
  }
  // V2035 C 사용자: 광산 바위 = 칸에 세운 그림(깊이로 두더지와 앞뒤), 금 간 단계 5장, 크리스탈은 라운드 색으로 바꿔 빛남, 맞으면 흔들림·번쩍, 부서지면 조각 4개
  const rockBitmaps=await rockReady;let rockProgram=null,rockTextures=null,rockVao=null,rockU=null;
  // V2036 C 사용자: 돌 조금 더 크게, 칸 안 위아래 가운데(전에는 바닥이 칸 가운데선이라 위로 쏠림) → 판을 칸 앞쪽(ROCK_FRONT)으로
  const ROCK_WIDTH=1,ROCK_HEIGHT=ROCK_WIDTH*.7525,ROCK_FRONT=ROCK_HEIGHT/2;
  // 라운드(arenaId)별 크리스탈 색: 2 하늘 · 3 초록 · 4 보라 · 5 분홍 · 6 주황 · 7 빨강 · 8 금색
  const ROCK_CRYSTAL=[[.2,.9,1],[.2,.9,1],[.25,1,.35],[.72,.4,1],[1,.42,.78],[1,.6,.15],[1,.22,.2],[1,.84,.25]];
  const rockShakes=new Map(),rockDebris=[];
  if(rockBitmaps&&!disposed){
   rockProgram=gl.createProgram();
   gl.attachShader(rockProgram,shader(gl.VERTEX_SHADER,`#version 300 es
precision highp float;layout(location=0)in vec2 q;uniform vec2 span,camera,objectScale,center,size,shift;uniform vec4 piece;uniform float fieldRatio,widthRatio,spin,front;uniform bool lay;out vec2 uv;
void main(){uv=mix(piece.xy,piece.zw,q);vec2 p=vec2((uv.x-.5)*size.x,(1.-uv.y)*size.y);vec2 pc=vec2(((piece.x+piece.z)*.5-.5)*size.x,(1.-(piece.y+piece.w)*.5)*size.y);
float c=cos(spin),s=sin(spin);p=pc+mat2(c,s,-s,c)*(p-pc)+shift;
vec3 v=lay?vec3(center.x+p.x*objectScale.x,.06,center.y-p.y*objectScale.y):vec3(center.x+p.x*objectScale.x,max(0.,p.y)/${viewHeight}*objectScale.y,center.y+front*objectScale.y);
float row=v.z-v.y*${viewHeight};float depth=v.y*${groundDepth}+v.z*${viewHeight};float clipY=-(row-camera.y)*2./span.y;gl_Position=vec4((v.x-camera.x)*2./span.x*widthRatio,(clipY+1.)*fieldRatio-1.,.5-depth*.04,1.);}`));
   gl.attachShader(rockProgram,shader(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;in vec2 uv;uniform sampler2D map;uniform vec3 crystal;uniform float glow,alpha,lava;out vec4 frag;
void main(){vec4 t=texture(map,uv);if(t.a<.05)discard;
if(lava>0.){float m=smoothstep(.3,.55,t.r-t.b)*step(.5,t.r);frag=vec4(min(t.rgb*mix(1.,lava,m)+vec3(1.,.8,.4)*max(0.,lava-1.)*m,vec3(1.)),t.a*alpha);return;}
float k=smoothstep(.25,.45,min(t.g,t.b)-t.r)*step(.55,t.b);float v=max(t.g,t.b);
vec3 cr=mix(crystal*v,vec3(1.),clamp(t.r*1.1,0.,.85))*glow+vec3(max(0.,glow-1.));frag=vec4(mix(t.rgb,min(cr,vec3(1.)),k),t.a*alpha);}`));
   gl.linkProgram(rockProgram);if(!gl.getProgramParameter(rockProgram,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(rockProgram));
   rockU=Object.fromEntries(['span','camera','objectScale','center','size','shift','piece','fieldRatio','widthRatio','spin','front','lay','map','crystal','glow','alpha','lava'].map(n=>[n,gl.getUniformLocation(rockProgram,n)]));
   rockVao=gl.createVertexArray();vaos.push(rockVao);gl.bindVertexArray(rockVao);buffer(new Float32Array([0,0,1,0,1,1,0,0,1,1,0,1]));gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindVertexArray(null);
   gl.activeTexture(gl.TEXTURE2);
   rockTextures=rockBitmaps.map(bitmap=>{const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,bitmap);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);bitmap.close();return tex;});
   gl.activeTexture(gl.TEXTURE0);
  }else rockBitmaps?.forEach(b=>b.close());
  function rockStage(rock){const max=rock.maxHp??1,hp=rock.hp??max;return max<=1?0:Math.min(4,Math.round((max-hp)*4/(max-1)));}
  function drawRocks(s,time,view,camera,os,fr,wr,centerX,centerZ,inView){
   if(!rockProgram||(!s.rocks.length&&!rockDebris.length))return;
   const still=reduceMotion?.matches,color=ROCK_CRYSTAL[s.arenaId]||ROCK_CRYSTAL[1];
   gl.useProgram(rockProgram);gl.bindVertexArray(rockVao);gl.activeTexture(gl.TEXTURE2);gl.uniform1i(rockU.map,2);
   gl.uniform2f(rockU.span,view.width,view.height);gl.uniform2f(rockU.camera,camera.x,camera.y);gl.uniform2fv(rockU.objectScale,os);
   gl.uniform1f(rockU.lava,0);gl.uniform1i(rockU.lay,0);
   gl.uniform1f(rockU.fieldRatio,fr);gl.uniform1f(rockU.widthRatio,wr);gl.uniform2f(rockU.size,ROCK_WIDTH,ROCK_HEIGHT);gl.uniform1f(rockU.front,ROCK_FRONT);gl.uniform3fv(rockU.crystal,color);
   gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
   for(const rock of s.rocks){
    if(!inView(rock))continue;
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
   gl.useProgram(rockProgram);gl.bindVertexArray(rockVao);gl.activeTexture(gl.TEXTURE2);gl.uniform1i(rockU.map,2);
   gl.uniform2f(rockU.span,view.width,view.height);gl.uniform2f(rockU.camera,camera.x,camera.y);gl.uniform2fv(rockU.objectScale,os);
   gl.uniform1f(rockU.fieldRatio,fr);gl.uniform1f(rockU.widthRatio,wr);gl.uniform4f(rockU.piece,0,0,1,1);gl.uniform1f(rockU.alpha,1);gl.uniform1f(rockU.glow,1);gl.uniform3f(rockU.crystal,.2,.9,1);
   gl.enable(gl.BLEND);
   for(const w of s.weapons){
    const [dx,dy]=WEAPON_DIR[w.direction]||[0,0],moving=!(w.wait>0),back=moving?1-progress:0,x=w.x-dx*back,y=w.y-dy*back;
    if(!inView({x,y}))continue;
    const cx=x-centerX,cz=y-centerZ;gl.uniform2f(rockU.center,cx,cz);
    if(moving&&w.kind!=='bomb'){
     // 불꽃 꼬리: 바닥에 눕혀 진행 반대쪽으로, 길이·밝기 일렁임
     const len=1.7*(1+(still?0:.07*Math.sin(time*31+w.x))),angle=Math.atan2(-dy,dx);
     gl.bindTexture(gl.TEXTURE_2D,rockTextures[7]);gl.uniform1i(rockU.lay,1);gl.uniform1f(rockU.lava,0);
     gl.uniform2f(rockU.size,len,len*196/1024*1.7);gl.uniform1f(rockU.spin,angle);gl.uniform2f(rockU.shift,-dx*len*.42,dy*len*.42);
     gl.uniform1f(rockU.alpha,still?.9:.8+.2*Math.sin(time*23));gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.depthMask(false);
     gl.drawArrays(gl.TRIANGLES,0,6);drawCalls++;gl.depthMask(true);
    }
    // V2039 C: 구멍 두더지 폭탄(두더지팡 폭탄 Blender 렌더) — 데굴데굴 굴러가며 심지가 이글이글, 불꽃 꼬리 없음
    if(w.kind==='bomb'){
     if(!rockTextures[9]){continue;}
     gl.bindTexture(gl.TEXTURE_2D,rockTextures[9]);gl.uniform1i(rockU.lay,0);gl.uniform1f(rockU.front,.3);
     gl.uniform2f(rockU.size,.85,.85);gl.uniform1f(rockU.spin,still?0:-(dx||-dy)*time*8);gl.uniform2f(rockU.shift,0,.05+(still?0:.05*Math.abs(Math.sin(time*13))));
     gl.uniform1f(rockU.lava,still?1.4:1.2+.9*(.5+.5*Math.sin(time*30)));gl.uniform1f(rockU.alpha,1);
     gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.drawArrays(gl.TRIANGLES,0,6);drawCalls++;continue;
    }
    // 광석: 세운 판, 굴러가는 회전 + 통통 튐, 용암빛(대기 중엔 빠르게 깜빡여 경고)
    const roll=still?0:-(dx||-dy)*time*9,bob=moving&&!still?.04*Math.abs(Math.sin(time*14)):0;
    const lava=still?1.3:moving?1+.45*(.5+.5*Math.sin(time*7+w.x)):1+.8*(.5+.5*Math.sin(time*22));
    gl.bindTexture(gl.TEXTURE_2D,rockTextures[6]);gl.uniform1i(rockU.lay,0);gl.uniform1f(rockU.front,.3);
    gl.uniform2f(rockU.size,.78,.78);gl.uniform1f(rockU.spin,roll);gl.uniform2f(rockU.shift,0,.05+bob);gl.uniform1f(rockU.lava,lava);gl.uniform1f(rockU.alpha,1);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.drawArrays(gl.TRIANGLES,0,6);drawCalls++;
   }
   gl.uniform1f(rockU.lava,0);gl.uniform1i(rockU.lay,0);
   gl.disable(gl.BLEND);gl.activeTexture(gl.TEXTURE0);gl.useProgram(program);
  }
  // V2039 C 사용자: 3라운드~ 두더지 구멍 — 두더지팡 구멍 그림(뒤/앞 2장) 사이로 장난꾸러기 두더지 4종(두더지팡 GLB 를 Blender 로 렌더한 시트:
  // 줄=도둑·콜라·방귀·게임, 칸 0~7 폭탄 들고 흔들기, 8~13 두 손 번쩍 던지기)이 솟아오름. 세운 판끼리 앞뒤는 front(앞)·shift(높이) 조합으로 정함
  // V2039 C 사용자: 거대 두더지 → 두더지팡 비율대로 구멍 입구 폭에 맞춤. 동작도 두더지팡 폭탄 두더지 그대로(올라오기 0.4초 → 안착 통통 1.4초 → 들고 흔들기),
  // 던지기 직전 동서남북 중 던질 쪽으로 몸을 돌림(방향별 렌더). 시트 = 종류마다 4줄×20칸(160px): 0~7 올라오기, 8~15 안착, 16~21 맞음,
  // 22+방향×14: 들기 4·던지기 6·내려가기 4 (방향 순서 down·right·up·left). 그림은 구멍 높이(땅선 0.708)에서 잘라 아래는 구멍 속
  const PRANK_ROW={thief:0,drink:1,smoke:2,phone:3},PRANK_COLS=20,PRANK_ROWS=16,PRANK_DIRS={down:0,right:1,up:2,left:3},HOLE_SIZE=1.2,MOLE_W=1.15,MOLE_H=1.15,MOLE_UP=.708;
  const moleBonks=[];
  function drawHoles(holes,time,view,camera,os,fr,wr,centerX,centerZ,inView){
   if(!rockProgram||!rockTextures[8]||!rockTextures[11]||!holes?.length&&!moleBonks.length)return;
   const still=reduceMotion?.matches;
   gl.useProgram(rockProgram);gl.bindVertexArray(rockVao);gl.activeTexture(gl.TEXTURE2);gl.uniform1i(rockU.map,2);
   gl.uniform2f(rockU.span,view.width,view.height);gl.uniform2f(rockU.camera,camera.x,camera.y);gl.uniform2fv(rockU.objectScale,os);
   gl.uniform1f(rockU.fieldRatio,fr);gl.uniform1f(rockU.widthRatio,wr);gl.uniform1f(rockU.lava,0);gl.uniform1i(rockU.lay,0);gl.uniform1f(rockU.spin,0);gl.uniform1f(rockU.glow,1);gl.uniform3f(rockU.crystal,.2,.9,1);
   gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
   // 판 하나: 화면 높이(row)는 그대로 두고 front·shift 를 같이 올려 앞(깊이)만 바꿈
   function plate(tex,x,y,w,h,piece,lift,nearer,alpha=1,dx=0){gl.bindTexture(gl.TEXTURE_2D,rockTextures[tex]);gl.uniform2f(rockU.center,x-centerX,y-centerZ);gl.uniform2f(rockU.size,w,h);gl.uniform4f(rockU.piece,...piece);gl.uniform1f(rockU.front,lift+nearer);gl.uniform2f(rockU.shift,dx,nearer);gl.uniform1f(rockU.alpha,alpha);gl.drawArrays(gl.TRIANGLES,0,6);drawCalls++;}
   // 두더지 한 장: frame 번호(시트 안), 땅선(MOLE_UP)에서 잘라 위쪽만(아래는 구멍 속)
   function mole(h,frame,dx=0,alpha=1){
    const row=(PRANK_ROW[h.kind]??0)*4+Math.floor(frame/PRANK_COLS),col=frame%PRANK_COLS;
    const u0=col/PRANK_COLS,v0=row/PRANK_ROWS,v1=v0+MOLE_UP/PRANK_ROWS,W=MOLE_W*PRANK_COLS,H=MOLE_H*PRANK_ROWS;
    gl.bindTexture(gl.TEXTURE_2D,rockTextures[8]);gl.uniform2f(rockU.center,h.x-centerX,h.y-centerZ);
    gl.uniform2f(rockU.size,W,H);gl.uniform4f(rockU.piece,u0,v0,u0+1/PRANK_COLS,v1);
    const near=.6;gl.uniform1f(rockU.front,.05+near);gl.uniform2f(rockU.shift,-((u0+.5/PRANK_COLS)-.5)*W+dx,-(1-v1)*H+near);gl.uniform1f(rockU.alpha,alpha);
    gl.drawArrays(gl.TRIANGLES,0,6);drawCalls++;
   }
   const holeFront=HOLE_SIZE*.48,clip=(start,count,t)=>start+Math.min(count-1,Math.max(0,Math.floor(t*count)));
   for(const h of holes||[]){
    if(!inView(h))continue;
    plate(10,h.x,h.y,HOLE_SIZE,HOLE_SIZE,[0,0,1,1],holeFront,0);
    const age=h.age||0,dirBase=22+(PRANK_DIRS[h.dir]??0)*14;
    if(h.phase==='up'){
     // 두더지팡 폭탄 두더지 그대로: 올라오기(0.4초) → 안착 통통(1.4초) → 들고 흔들기. 던질 쪽이 정해지면 그쪽으로 몸을 돌림
     const frame=still?22:age<.4?clip(1,7,age/.4):age<1.8?clip(8,8,(age-.4)/1.4):(h.dir?dirBase:22)+Math.floor(age*8)%4;
     mole(h,frame);
    }else if(h.phase==='throw'){
     // 돌아선 쪽으로 두 손 번쩍 던지기(0.35초) → 내려가기(0.45초)
     mole(h,still?dirBase:age<.35?dirBase+clip(4,6,age/.35):dirBase+clip(10,4,(age-.35)/.45));
    }
    plate(11,h.x,h.y,HOLE_SIZE,HOLE_SIZE,[0,0,1,1],holeFront,.75);
   }
   // 정면 타격: 두더지팡 맞는 동작(PainHit) → 두더지·구멍이 흐려지며 사라짐(0.6초)
   for(let i=moleBonks.length-1;i>=0;i--){
    const b=moleBonks[i],age=time-b.start;
    if(age<0||age>.6){moleBonks.splice(i,1);continue;}
    if(!inView(b))continue;
    const fade=age<.3?1:1-(age-.3)/.3;
    plate(10,b.x,b.y,HOLE_SIZE,HOLE_SIZE,[0,0,1,1],holeFront,0,fade);
    mole(b,clip(16,6,age/.45),still?0:Math.sin(age*90)*.03*fade,fade);
    plate(11,b.x,b.y,HOLE_SIZE,HOLE_SIZE,[0,0,1,1],holeFront,.75,fade);
   }
   gl.uniform4f(rockU.piece,0,0,1,1);gl.disable(gl.BLEND);gl.activeTexture(gl.TEXTURE0);gl.useProgram(program);
  }
  // V2037 C 사용자: AI 스킬 중 작은 번개 여러 개가 선두 몸(팔·몸통·모자) 위에서 찌릿찌릿 — 0.12초마다 2개, 0.18초 깜빡, 선두 몸 앞(깊이)이라 2번째 두더지 뒤
  const bolts=[];let nextBolt=0;
  function drawBolts(lead,on,time,view,camera,os,fr,wr){
   if(!rockProgram||!rockTextures[5])return;
   if(on&&!reduceMotion?.matches&&time>=nextBolt){nextBolt=time+.12;/* 사용자: 모자에는 안 나오게, 주먹과 몸에만 → 1개는 몸통 가운데, 1개는 왼쪽/오른쪽 주먹 자리(아래쪽 높이만) */
   bolts.push({ox:(Math.random()-.5)*.3,oy:.1+Math.random()*.35,rot:Math.random()*Math.PI*2,start:time},{ox:(Math.random()<.5?-1:1)*(.28+Math.random()*.1),oy:.05+Math.random()*.3,rot:Math.random()*Math.PI*2,start:time});}
   if(!on||time<nextBolt-1)nextBolt=Math.min(nextBolt,time);
   for(let i=bolts.length-1;i>=0;i--)if(time-bolts[i].start>.18||time<bolts[i].start)bolts.splice(i,1);
   if(!bolts.length||!lead)return;
   gl.useProgram(rockProgram);gl.bindVertexArray(rockVao);gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,rockTextures[5]);gl.uniform1i(rockU.map,2);
   gl.uniform2f(rockU.span,view.width,view.height);gl.uniform2f(rockU.camera,camera.x,camera.y);gl.uniform2fv(rockU.objectScale,os);
   gl.uniform1f(rockU.lava,0);gl.uniform1i(rockU.lay,0);
   gl.uniform1f(rockU.fieldRatio,fr);gl.uniform1f(rockU.widthRatio,wr);gl.uniform2f(rockU.size,.55,.55*241/1024);gl.uniform1f(rockU.front,.35);
   gl.uniform3f(rockU.crystal,.2,.9,1);gl.uniform4f(rockU.piece,0,0,1,1);gl.uniform2f(rockU.center,lead[0],lead[1]);
   gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.depthMask(false);
   for(const b of bolts){const age=time-b.start;gl.uniform1f(rockU.spin,b.rot);gl.uniform2f(rockU.shift,b.ox,b.oy);gl.uniform1f(rockU.glow,1.7);gl.uniform1f(rockU.alpha,age<.09?1:age<.135?.4:1);gl.drawArrays(gl.TRIANGLES,0,6);drawCalls++;}
   gl.depthMask(true);gl.disable(gl.BLEND);gl.activeTexture(gl.TEXTURE0);gl.useProgram(program);
  }
  // V2033 C 사용자: 실드 = 두더지 원래 색 그대로, 바깥 테두리에만 하늘색 빛(몸을 부풀린 뒷면 3겹: 안쪽 진하고 얇게 → 바깥 넓고 흐리게) — 팔 동작도 그대로 따라감
  // V2034 C 사용자: 노이즈 심함 → 법선 대신 두더지 중심에서 바깥(수평)으로 고르게 부풀림
  // 켜질 때 0.35초 테두리가 퍼지며 나타나고, 그다음 1.6초 숨쉬기(빛 세기·두께)
  const SHIELD_GLOW=[[.04,.7],[.075,.35],[.11,.16]];
  function shieldLook(age){
   const still=reduceMotion?.matches,t=still?1:Math.min(1,age/.35),k=still?.5:age<.35?0:.5-.5*Math.cos(Math.PI*2*(age-.35)/1.6);
   return SHIELD_GLOW.map(([w,a])=>[t*w*(1+.25*k),t*a*(.75+.4*k)]);
  }
  const eatPose=mesh(data.eat),hurtPose=mesh(data.hurt),candies=candyPalettes.map((shade,index)=>mesh(starCandy(index===goldCandy,shade)));
  const floor=mesh({positions:new Float32Array([-.5,0,-.5,.5,0,-.5,.5,0,.5,-.5,0,-.5,.5,0,.5,-.5,0,.5]),normals:new Float32Array(Array(6).fill([0,1,0]).flat()),colors:new Float32Array(18)});data=null;const foodStarts=new WeakMap();let drawCalls=0,triangles=0;
  const looksByRun=new WeakMap(),cameraUniform=gl.getUniformLocation(program,'camera');
  const fieldRatio=gl.getUniformLocation(program,'fieldRatio'),widthRatio=gl.getUniformLocation(program,'widthRatio'),objectScale=gl.getUniformLocation(program,'objectScale'),mapEdge=gl.getUniformLocation(program,'mapEdge');
  function draw(m,items){if(!items.length)return;const count=items.length*stride;instances.fill(0,0,count);for(let i=0;i<items.length;i++)instances.set(items[i],i*stride);gl.bindBuffer(gl.ARRAY_BUFFER,ib);gl.bufferSubData(gl.ARRAY_BUFFER,0,instances.subarray(0,count));gl.bindVertexArray(m.vao);if(m.index)gl.drawElementsInstanced(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0,items.length);else gl.drawArraysInstanced(gl.TRIANGLES,0,m.count,items.length);drawCalls++;triangles+=m.count/3*items.length;}
  function render(s,time,fx={}){if(disposed)return;const arena=MG.NeonSnakeCore.ARENAS[s.arenaId],view=viewport(arena),r=canvas.getBoundingClientRect(),dpr=Math.min(root.devicePixelRatio||1,2);
   const canvasWidth=Math.max(1,Math.round(r.width*dpr)),canvasHeight=Math.max(1,Math.round(r.height*dpr));
   if(canvas.width!==canvasWidth||canvas.height!==canvasHeight){canvas.width=canvasWidth;canvas.height=canvasHeight;}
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
   gl.clearColor(29/255,32/255,60/255,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.useProgram(program);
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
   gl.depthMask(false);gl.uniform1i(neonTiles,true);draw(floor,tiles);gl.uniform1i(neonTiles,false);gl.depthMask(true);
   if(fx.golden)drawRing(Math.round((canvasWidth-fieldWidth)/2),0,fieldWidth,fieldHeight,dpr,time);
   gl.uniform2f(objectScale,Math.min(1,fieldHeight/fieldWidth),Math.min(1,fieldWidth/fieldHeight));
   const happy=s.finalResult==='perfectClear',eating=time<(fx.eatUntil||0),groups=new Map(),shadows=[];
   let frontHead;
   const looks=arena.id===0?(looksByRun.get(s)||[]):null;
   if(looks)looksByRun.set(s,looks);
   const progress=fx.progress??1,turn=Math.min(1,progress*2.5);
   const joinProgress=fx.tailJoin?Math.min(1,Math.max(0,(time-fx.tailJoin.start)/.26)):1;
   const joinBounce=joinProgress<1?Math.sin(Math.PI*joinProgress)*.14:0;
   for(let i=0;i<s.body.length;i++){
    const point=s.body[i],previous=fx.previousBody?.[i]||point;
    const x=previous.x+(point.x-previous.x)*progress,z=previous.y+(point.y-previous.y)*progress;
    if(x<left-1||x>right||z<top-1||z>bottom+1)continue;
    const facing=angle[s.facing[i]],oldFacing=angle[fx.previousFacing?.[i]]??facing;
    const difference=facing-oldFacing;
    const heading=i===0&&fx.punch?.direction?angle[fx.punch.direction]:oldFacing+Math.atan2(Math.sin(difference),Math.cos(difference))*turn;
    const style=i===0?leader:followers[(i-1)%followers.length];
    const phase=(time/style.walkDuration+(i%4)*.25)%1;
    let pose=fx.walking?style.walk[Math.floor(phase*style.walk.length)]:style.idle;
    if(happy)pose=style.happy;
    else if(i===0&&s.finalResult==='gameOver')pose=hurtPose;
    else if(i===0&&eating&&progress>=.8)pose=eatPose;
    const bounce=happy?Math.sin(time*9+i*.4)*.035:i===fx.tailJoin?.index?joinBounce:0;
    const size=i===0?characterScale:characterScale*.91;
    const instance=[x-centerX,z-centerZ,heading,size,.004+bounce];
    if(looks&&i>0){
     looks[i]??=[...hairColors[Math.floor(Math.random()*hairColors.length)],...clothingColors[Math.floor(Math.random()*clothingColors.length)]];
     instance.push(...looks[i]);
    }
    if(i===0)frontHead={pose,instance};
    else{
     // V2018 C: 보이는 칸 안의 두더지는 잘라내지 않음(머리가 상황판 위로 보이게, 미니맵만 앞)
     const inView=x>=column-.5&&x<=column+view.width-.5&&z>=row-.5;
     if(!groups.has(pose))groups.set(pose,[[],[]]);
     groups.get(pose)[inView?1:0].push(instance);
    }
    shadows.push([x-centerX,z-centerZ,0,i===0?.85:.74,.002]);
   }
   gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.uniform1i(shadowUniform,true);
   draw(floor,shadows);
   gl.uniform1i(shadowUniform,false);gl.depthMask(true);gl.disable(gl.BLEND);
   for(const [pose,[clipped]] of groups)draw(pose,clipped);
   if(hasHeadroom)gl.disable(gl.SCISSOR_TEST);
   for(const [pose,[,free]] of groups)draw(pose,free);
   if(hasHeadroom)gl.enable(gl.SCISSOR_TEST);
   if(frontHead){
    if(hasHeadroom)gl.disable(gl.SCISSOR_TEST);
    const {pose,instance}=frontHead;
    const activeAttack=pose.pivots&&(fx.punch||fx.spin!=null);
    if(activeAttack){
     for(let arm=0;arm<2;arm++){
      // V2027 C 사용자: 팔 회전 속도 3배(20 → 60rad/s) — 한 번 누르면(0.94초) 9바퀴
      // V2028 C 사용자: 좌우 팔 같은 타이밍으로 회전(전에는 반 바퀴 어긋남)
      const punch=fx.punch,phase=punch?(arm===punch.side?-1.25:0):fx.spin*SPIN_SPEED;
      const jab=punch&&arm===punch.side?Math.sin(Math.PI*Math.min(1,punch.progress)):0;
      const blend=punch?jab:Math.min(1,fx.spin/.075);
      gl.uniform2fv(shoulders[arm],pose.pivots[arm]);
      const w=pose.wrists?.[arm],k=punch||!w?0:SPIN_REACH;
      const dy=w?w[13]-pose.pivots[arm][0]:0,dz=w?w[14]-pose.pivots[arm][1]:0;
      gl.uniform3f(reaches[arm],dy*k,dz*k,k?Math.sign(w[12])*Math.hypot(dy,dz)*SPIN_SIDE:0);
      gl.uniform4f(attacks[arm],Math.cos(phase),Math.sin(phase),.21*jab,blend);
     }
    }
    const hatFly=pose.hatCenter?hatFlight(time):0;
    gl.uniformMatrix4fv(hatMoveUniform,false,hatFly>0?hatMatrix(pose.hatCenter,hatFly):IDENTITY);
    const shield=fx.shieldAge!=null?shieldLook(fx.shieldAge):null;
    draw(pose,[instance]);
    if(shield){
     // 바깥 윤곽 빛: 몸을 부풀린 뒷면만 반투명 하늘색(앞면은 몸에 가려 윤곽만 보임), 넓은 겹부터 그려 번지는 빛
     // 몸통 위로 새지 않게: 셰이더에서 깊이를 몸보다 뒤로(+.012) 밀어 실루엣 바깥(바닥 위)에서만 보임, 일반 반투명 합성
     gl.uniform1i(hullUniform,true);
     gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.enable(gl.CULL_FACE);gl.cullFace(HULL_CULL);
     for(let i=shield.length-1;i>=0;i--){const [w,a]=shield[i];if(a<=0)continue;gl.uniform1f(hullWidthUniform,w);gl.uniform1f(hullAlphaUniform,a);draw(pose,[instance]);}
     gl.disable(gl.CULL_FACE);gl.depthMask(true);gl.disable(gl.BLEND);gl.uniform1i(hullUniform,false);
    }
    if(fistMesh&&pose.wrists){
     gl.uniform1i(stoneUniform,true);
     gl.uniform1f(stoneTime,reduceMotion?.matches?0:time);gl.uniform1f(goldenUniform,fx.golden?1:0);
     for(const [arm,wrist] of pose.wrists.entries()){gl.uniform1f(fistSide,arm===0?-1:1);gl.uniformMatrix4fv(wristUniform,false,wrist);draw(fistMesh,[instance]);}
     // V2033 C 사용자: 주먹도 실드 테두리 빛으로 감쌈(몸과 같은 방식)
     // V2036 C: 주먹을 뻗거나 돌릴 때도 주먹에 하늘색 에너지 빛이 모임(볼트론 펀치)
     const charge=fx.punch?Math.sin(Math.PI*Math.min(1,fx.punch.progress)):fx.spin!=null?Math.min(1,fx.spin/.15)*.8:0;
     const fistGlow=shield||(charge>0&&!reduceMotion?.matches?[[.035,.65*charge],[.07,.3*charge],[.1,.14*charge]]:null);
     if(fistGlow){const shield=fistGlow;
      gl.uniform1i(hullUniform,true);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.enable(gl.CULL_FACE);gl.cullFace(HULL_CULL);
      for(let i=shield.length-1;i>=0;i--){const [w,a]=shield[i];if(a<=0)continue;gl.uniform1f(hullWidthUniform,w);gl.uniform1f(hullAlphaUniform,a);
       for(const [arm,wrist] of pose.wrists.entries()){gl.uniform1f(fistSide,arm===0?-1:1);gl.uniformMatrix4fv(wristUniform,false,wrist);draw(fistMesh,[instance]);}}
      gl.disable(gl.CULL_FACE);gl.depthMask(true);gl.disable(gl.BLEND);gl.uniform1i(hullUniform,false);
     }
     if(activeAttack&&!fx.punch&&!reduceMotion?.matches){
      const blend=Math.min(1,fx.spin/.075);
      gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
      for(let g=1;g<=GHOSTS;g++){
       // V2036 C: 잔상은 주먹 쪽 하늘색 → 꼬리 쪽 주황 불꽃(볼트론 펀치)
       const tg=(g-1)/(GHOSTS-1);gl.uniform3f(ghostTintUniform,.3+.7*tg,.75-.2*tg,1-.85*tg);
       gl.uniform1f(ghostUniform,.42*(1-g/(GHOSTS+1)));
       for(const [arm,wrist] of pose.wrists.entries()){
        const phase=fx.spin*SPIN_SPEED-g*GHOST_STEP;
        gl.uniform4f(attacks[arm],Math.cos(phase),Math.sin(phase),0,blend);
        gl.uniform1f(fistSide,arm===0?-1:1);gl.uniformMatrix4fv(wristUniform,false,wrist);draw(fistMesh,[instance]);
       }
      }
      gl.uniform1f(ghostUniform,0);gl.depthMask(true);gl.disable(gl.BLEND);
     }
     gl.uniform1i(stoneUniform,false);
    }
    if(activeAttack)for(const attack of attacks)gl.uniform4f(attack,1,0,0,0);
    if(hasHeadroom)gl.enable(gl.SCISSOR_TEST);
   }
   const onBoard=candies.map(()=>[]);
   for(const food of s.foods){
    if(!foodStarts.has(food))foodStarts.set(food,time);
    const age=time-foodStarts.get(food),pulse=Math.cos(age*Math.PI*2/1.25+(food.x+food.y*2)*.45);
    const color=food.kind==='golden'?goldCandy:food.color??0;
    onBoard[color].push([food.x-centerX,food.y-centerZ,Math.sin(age*2)*.28,1.04+.20*pulse,.015]);
   }
   onBoard.forEach((items,i)=>draw(candies[i],items));
   drawBolts(frontHead?.instance,!!fx.aiBolts,time,view,camera,[Math.min(1,fieldHeight/fieldWidth),Math.min(1,fieldWidth/fieldHeight)],Math.min(1,fieldHeight/canvasHeight),Math.min(1,fieldWidth/canvasWidth));
   drawHoles(fx.holes,time,view,camera,[Math.min(1,fieldHeight/fieldWidth),Math.min(1,fieldWidth/fieldHeight)],Math.min(1,fieldHeight/canvasHeight),Math.min(1,fieldWidth/canvasWidth),centerX,centerZ,r=>r.x>=left-1&&r.x<=right&&r.y>=top-1&&r.y<=bottom);
   drawWeapons(s,time,progress,view,camera,[Math.min(1,fieldHeight/fieldWidth),Math.min(1,fieldWidth/fieldHeight)],Math.min(1,fieldHeight/canvasHeight),Math.min(1,fieldWidth/canvasWidth),centerX,centerZ,r=>r.x>=left-1&&r.x<=right&&r.y>=top-1&&r.y<=bottom);
   drawRocks(s,time,view,camera,[Math.min(1,fieldHeight/fieldWidth),Math.min(1,fieldWidth/fieldHeight)],Math.min(1,fieldHeight/canvasHeight),Math.min(1,fieldWidth/canvasWidth),centerX,centerZ,r=>r.x>=left-1&&r.x<=right&&r.y>=top-1&&r.y<=bottom);
   if(hasHeadroom)gl.disable(gl.SCISSOR_TEST);  }
  function dispose(){if(disposed)return;disposed=true;vaos.forEach(x=>gl.deleteVertexArray(x));buffers.forEach(x=>gl.deleteBuffer(x));shaders.forEach(x=>gl.deleteShader(x));if(stoneTexture)gl.deleteTexture(stoneTexture);gl.deleteProgram(ringProgram);if(rockProgram)gl.deleteProgram(rockProgram);rockTextures?.forEach(x=>gl.deleteTexture(x));gl.deleteProgram(program);canvas.removeEventListener('webglcontextlost',lost);gl.getExtension('WEBGL_lose_context')?.loseContext();}
  function lost(e){e.preventDefault();onLost?.();}canvas.addEventListener('webglcontextlost',lost);return{render,dispose,hitRock:(x,y,time)=>rockShakes.set(x+','+y,time),breakRock:(x,y,time)=>{rockShakes.delete(x+','+y);rockDebris.push({x,y,start:time});},bonkMole:(x,y,kind,time)=>moleBonks.push({x,y,kind,start:time}),stats:()=>({drawCalls,trianglesAtLastFrame:triangles,sharedHeadVariants:1+followers.length,gpuBuffers:buffers.length})};
  }catch(e){fists?.bitmap.close();vaos.forEach(x=>gl.deleteVertexArray(x));buffers.forEach(x=>gl.deleteBuffer(x));shaders.forEach(x=>gl.deleteShader(x));if(stoneTexture)gl.deleteTexture(stoneTexture);if(program)gl.deleteProgram(program);throw e;}
 }
 MG.NeonSnakeRenderer={create,projectCell,viewport,cameraFor,followCamera,rewardIcons};
})(window);
