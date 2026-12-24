/* Original cannon and mole GLBs in the same perspective WebGL2 scene. */
(function(root){'use strict';const MG=root.MoleGame,R=root.StudioRig,AP=MG.MoleAppearances,M=MG.PangCannonViewMath,P=MG.PangCannonPhysics,A=MG.PangCannonArena;
 async function create(canvas,options={}){
  const FX=MG.PangCannonSceneFx,Themes=MG.PangCannonThemes,Beach=MG.PangCannonBeach,Throw=MG.PangCannonThrow,Fleet=MG.PangCannonFleet;
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,stencil:true});if(!gl)throw Error('WebGL2 unavailable');const outlineAvailable=gl.getContextAttributes()?.stencil===true;gl.clearColor(.76,.83,.96,1);gl.clear(gl.COLOR_BUFFER_BIT);const buffers=[],vaos=[],shaders=[],textures=[];let program=null,outlinePass=null,circleFx=null,shieldFx=null,disposed=false,lastAim=null,drawCalls=0;
  /* V2252 C 사용자: fps — 캔버스 화면 크기는 바뀔 때만 다시 읽음(매 프레임 getBoundingClientRect 없앰) */
  let cssRect=null;const sizeObs=root.ResizeObserver?new root.ResizeObserver(()=>{cssRect=null;}):null;sizeObs?.observe(canvas);const canvasRect=()=>sizeObs?(cssRect||(cssRect=canvas.getBoundingClientRect())):canvas.getBoundingClientRect();
  async function load(path){const response=await fetch(path,{signal:options.signal,headers:{'X-Mole-Asset-Preparation':'1'}});if(!response.ok)throw Error('Cannon scene asset '+response.status);return R.parseGLB(await response.arrayBuffer());}
  function dispose(){if(disposed)return;disposed=true;sizeObs?.disconnect();outlinePass?.dispose();circleFx?.dispose();shieldFx?.dispose();vaos.forEach(x=>gl.deleteVertexArray(x));buffers.forEach(x=>gl.deleteBuffer(x));textures.forEach(x=>gl.deleteTexture(x));shaders.forEach(x=>gl.deleteShader(x));if(program)gl.deleteProgram(program);canvas.removeEventListener('webglcontextlost',lost);gl.getExtension('WEBGL_lose_context')?.loseContext();}
  function lost(e){e.preventDefault();options.onLost?.();}
  try{
   const [cannon,boatModel,backgroundSource]=await Promise.all([load(MG.PangCannonConfig.assets.cannon),load(MG.PangCannonConfig.assets.boat),load(MG.PangCannonConfig.assets.backgroundMole)]),mole=await AP.prepare(backgroundSource,AP.styles,MG.PangCannonConfig.assets.crewHairLite);if(options.signal?.aborted||!canvas.isConnected)throw Error('Cannon scene closed during load');
   const rig=M.analyze(cannon),playerProjectileRadius=rig.boreRadius*rig.scale*.96;
   rig.scale*=MG.PangCannonConfig.visual.playerCannonScale;
   const runtime=R.prepare(mole),jointCount=Math.max(1,...runtime.skins.map(s=>s.joints.length));if(jointCount*4+16>gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS))throw Error('Cannon scene joint capacity');Throw.install(runtime);
   function shader(type,source){const s=gl.createShader(type);shaders.push(s);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
   program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,`#version 300 es
precision highp float;precision highp int;layout(location=0)in vec3 position;layout(location=1)in vec3 normal;layout(location=2)in vec4 color;layout(location=3)in vec4 joints;layout(location=4)in vec4 weights;layout(location=5)in vec2 uv;uniform mat4 model,vp,mossModel,bones[${jointCount}];uniform mat3 normalMatrix;uniform bool skinned;uniform int paletteRole;uniform float muzzleSqueeze,hurtMouth,shoutMouth,roarFaceLift,enhancementShell;uniform vec4 beachFrame;uniform vec3 cannonEdge;uniform vec2 bombEdge;out vec3 N;out vec4 C;out vec2 UV;out vec3 W,shipLocal;${FX.vertex}
void main(){mat4 skin=mat4(1.);if(skinned)skin=weights.x*bones[int(joints.x)]+weights.y*bones[int(joints.y)]+weights.z*bones[int(joints.z)]+weights.w*bones[int(joints.w)];vec3 local=scenePosition(position);
// The original asset groups nostrils with the smile and whiskers with the teeth.
bool mouthVertex=local.y<.555&&local.z<1.145;
if(mouthVertex&&hurtMouth>0.){
 float edge=abs(local.x);
 float mouthMask=(1.-smoothstep(.205,.28,edge))*(1.-smoothstep(.55,.67,local.y));
 local.y+=hurtMouth*mouthMask*(.024-.13*smoothstep(.03,.22,edge));
 local.x*=1.-.13*hurtMouth*mouthMask;
}
if(mouthVertex&&(shoutMouth>0.||roarFaceLift>0.)){
 float center=1.-smoothstep(.19,.29,abs(local.x));
 float opening=.15*shoutMouth*(1.-smoothstep(.34,.57,local.y));
 local.y+=(.19*roarFaceLift-opening)*center;
 local.z+=.34*shoutMouth*center;
 local.x*=1.+.12*shoutMouth*center;
}
if(sceneSurface==5)local.y=0.;/* V1787 C: 크라켄 다리 꿈틀·말림은 뼈대(skin)로 옮김 */if(sceneSurface==8||sceneSurface==17){float u=uv.x;/* 깃발 그림 가로 = 돛대(0)→끝(1) */local.z+=.035*u*sin(u*5.6-sceneTime*6.);local.y+=.008*u*sin(u*4.-sceneTime*5.);}vec3 normalLocal=normal;if(muzzleSqueeze>0.){float t=clamp((local.y-.92)/.42,0.,1.),weight=t*t*(3.-2.*t),slope=6.*t*(1.-t)/.42;float spread=1.+.27*muzzleSqueeze*weight;float axial=1.-.17*muzzleSqueeze*slope;normalLocal.y=(normal.y-.27*muzzleSqueeze*slope*dot(local.xz,normal.xz)/spread)/axial;normalLocal.xz/=spread;local.xz*=spread;local.y-=.17*muzzleSqueeze*weight;}vec4 world=model*skin*vec4(local,1.);W=world.xyz;shipLocal=paletteRole==11?position:paletteRole>=8?(mossModel*vec4(position,1.)).xyz:vec3(0.);gl_Position=sceneSurface==4?vec4(position,1.):vp*world;
if(cannonEdge.z>0.&&gl_Position.w>.15){
 // Remove the extra horizontal widening caused by depth, preserving the projected axis.
 float axisDepth=(vp*vec4(cannonEdge.x,world.y,cannonEdge.y,1.)).w;
 if(axisDepth>.15)gl_Position.x+=vp[0].x*cannonEdge.x*(gl_Position.w/axisDepth-1.)*cannonEdge.z;
}
if(bombEdge.y>0.)gl_Position.x=mix(gl_Position.x,bombEdge.x*gl_Position.w,bombEdge.y);
N=normalMatrix*mat3(skin)*normalLocal;
if(enhancementShell>0.){
 vec4 projectedNormal=vp*vec4(N,0.);
 vec2 pixels=(projectedNormal.xy-gl_Position.xy*projectedNormal.w/gl_Position.w)*beachFrame.xy;
 gl_Position.xy+=4.*gl_Position.w*pixels/(max(length(pixels),.0001)*beachFrame.xy);
}
C=color;UV=uv;}`));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;precision highp int;in vec3 N;in vec4 C;in vec2 UV;in vec3 W,shipLocal;uniform vec4 material,groundPlane;uniform bool textured;uniform sampler2D image;uniform vec3 eyePosition;uniform float enhancementShell;uniform vec3 enhancementColor;uniform int crewInk;uniform float inkOrder;layout(location=0) out vec4 frag;layout(location=1) out vec4 inkMask;${FX.fragment}
${Beach.fragment}
vec4 moonColor(vec2 uv){vec2 q=(uv-.5)*3.;float r=length(q),aa=fwidth(r);float t=clamp(distance(q,vec2(-.12))/.62,0.,1.);vec3 c=t<.6?mix(vec3(1.,.992,.941),vec3(.953,.906,.722),t/.6):mix(vec3(.953,.906,.722),vec3(.89,.831,.604),(t-.6)/.4);float disc=1.-smoothstep(.5-aa,.5+aa,r);float g=.33*exp(-pow(max(0.,r-.5)/.32,2.));vec4 glow=vec4(1.,.965,.784,g);return vec4(mix(glow.rgb,c,disc),max(disc,glow.a));}
vec3 submarinePaint(vec3 texel){
 float red=smoothstep(.025,.14,texel.r-max(texel.g,texel.b))*
  (1.-smoothstep(.54,.73,texel.g/max(texel.r,.001)));
 float shade=.74+.65*dot(texel,vec3(.2126,.7152,.0722));
 vec3 paint=sceneSurface==13?vec3(.060,.069,.082):vec3(.38,.40,.43);
 return mix(texel,paint*shade,red);
}
vec3 hullMoss(vec3 texel){
 float x=clamp(abs(shipLocal.x),0.,1.);
 // The small hull curves up at the ends; the boss hull has a nearly straight lower edge.
 float edge=paletteRole==9?-.62+.46*x*x:-.57+.018*x*x*x*x;
 float offset=paletteRole==10?1.73:paletteRole==9?3.41:0.;
 vec2 uv=shipLocal.xz+vec2(offset,-offset*.57);
 float patches=.66*sceneNoise(uv*4.7)+.34*sceneNoise(uv*10.3+3.8);
 float grain=sceneNoise(uv*19.+shipLocal.yy*7.);
 float height=shipLocal.y-edge+(patches-.5)*.017;
 float line=smoothstep(.010,.035,height)*(1.-smoothstep(.052,.085,height));
 float cover=line*smoothstep(.22,.69,patches)*(.32+.10*grain);
 vec3 veil=mix(vec3(.63,.66,.60),vec3(.75,.77,.71),grain);
 return mix(texel,veil,cover);
}
vec3 crewCamouflage(){
 // Sample the unposed mesh so the pattern stays attached during animation.
 vec2 p=vec2(shipLocal.x+.46*shipLocal.z,shipLocal.y+.31*shipLocal.z);
 float mask=sceneNoise(p*1.21)+.19*(sceneNoise(p*2.7+7.4)-.5);
 vec3 tint=mix(vec3(1.58,.65,.63),vec3(1.),smoothstep(.375,.402,mask));
 return mix(tint,vec3(.39,1.05,2.18),smoothstep(.59,.619,mask));
}
vec3 weaponGloss(vec3 n){
 vec3 viewDir=normalize(eyePosition-W);
 vec3 halfDir=normalize(sunDirection+viewDir);
 float lit=smoothstep(0.,.45,dot(n,sunDirection));
 float highlight=pow(max(0.,dot(n,halfDir)),20.)*.28;
 float broad=pow(max(0.,dot(n,halfDir)),5.)*.10;
 float rim=.052*pow(1.-max(0.,dot(n,viewDir)),3.);
 return vec3(1.,.96,.86)*(highlight+broad)*lit+vec3(.75,.87,1.)*rim;
}
// Filter coverage and color together, then return to the renderer's straight-alpha blend.
vec3 flagColorFromCoverage(vec4 sampleColor){
 return clamp(sampleColor.rgb/max(sampleColor.a,1./255.),0.,1.);
}
vec3 pirateCloth(vec3 original){
 float light=dot(original,vec3(.2126,.7152,.0722));
 float high=max(original.r,max(original.g,original.b));
 float low=min(original.r,min(original.g,original.b));
 float cloth=(1.-smoothstep(.38,.59,high))*(1.-smoothstep(.15,.33,high-low));
 if(sceneSurface!=17)cloth*=smoothstep(.035,.09,light)*smoothstep(.13,.22,UV.x);
 vec3 tint=sceneSurface==15?vec3(.82,.18,.22):sceneSurface==16?vec3(.18,.44,.89):vec3(.949,.341,.533);
 float shade=sceneSurface==17?.34+light*2.2:.6+light*1.72;
 return mix(original,clamp(tint*shade,0.,1.),cloth);
}
void main0(){if(sceneSurface==21){float a=texture(image,UV,1.5).a;for(float k=-2.;k<=2.;k++)a=max(a,texture(image,UV+vec2(k*.004,0.),1.5).a);/* V2211 C 사용자 '성곽 왼쪽 아래 흰 사선' = 성곽 그림 속 탑·벽 사이 가는 빈틈이 그림자에 옮겨진 것 → 옆 몇 픽셀까지 보고 메움 */frag=vec4(material.rgb,material.a*a*mix(.45,1.,UV.y));if(frag.a<.004)discard;return;}/* V2208 C 사용자: 성곽 실제 그림자 = 성곽 그림 모양 그대로(멀수록 옅게) */if(sceneSurface==19){vec2 size=beachFrame.xy;frag=vec4(plazaSearchlights(vec2(gl_FragCoord.x,size.y-gl_FragCoord.y),size),1.);return;}if(sceneSurface==11){vec2 q=UV-.5;float plume=length(vec2(q.x*2.,q.y*(2.6+3.*UV.x)));float a=1.-smoothstep(.22,1.,plume);frag=vec4(1.,1.,1.,material.a*a);return;}if(sceneSurface==7){frag=moonColor(UV);if(frag.a<.004)discard;return;}if(sceneSurface==9){frag=vec4(min(material.rgb,vec3(1.)),material.a);return;}if(sceneSurface==4||sceneSurface==5){frag=cannonBeachColor();return;}if(sceneSurface==3){frag=vec4(sceneSky(),1.);return;}if(sceneSurface==1){frag=vec4(sceneFar(),1.);return;}if(sceneSurface==2){frag=vec4(sceneTheme==2?vec3(.95,.76,.42):vec3(.95,.98,1.),material.a);return;}if(dot(vec4(W,1.),groundPlane)<-.005)discard;vec4 tex=textured?texture(image,UV):vec4(1.);
bool flagSurface=sceneSurface==8||sceneSurface==12||sceneSurface==20||(sceneSurface>=15&&sceneSurface<=18);
if(flagSurface)tex.rgb=flagColorFromCoverage(tex);
if(sceneSurface>=15&&sceneSurface<=17)tex.rgb=pirateCloth(tex.rgb);
if(sceneSurface==12){
 vec3 detail=flagColorFromCoverage(texture(image,UV,-.45));
 float luma=dot(detail,vec3(.2126,.7152,.0722));
 tex.rgb=clamp(mix(vec3(luma),detail,1.12),0.,1.);
}/* V1787 C 사용자: 야광 미사일배 = 진한 파랑(모든 라운드) */if(sceneSurface==10&&tex.g>.8&&tex.r<.7&&tex.b<.5)tex.rgb=vec3(.05,.14,.48);if(sceneSurface==13||sceneSurface==14)tex.rgb=submarinePaint(tex.rgb);if(paletteRole>=8&&paletteRole<=10)tex.rgb=hullMoss(tex.rgb);if(tex.a*material.a<.03)discard;vec3 n=normalize(N);if(!gl_FrontFacing)n=-n;if(paletteRole==6){vec3 sun=vec3(.819152,.573576,0.);float key=max(0.,(dot(n,sun)+.4)/1.4),fill=max(0.,dot(n,normalize(vec3(.8,.4,-.5))));vec3 lit=pow(tex.rgb,vec3(1.35))*(vec3(.39,.40,.43)+key*.62+fill*vec3(.08,.10,.13));frag=vec4(pow(clamp(lit,0.,1.),vec3(1./2.2)),1.);frag.rgb+=nightRim(n);return;}float light=.45+.55*max(0.,dot(n,normalize(vec3(-.4,.9,-.5))));frag=vec4(pow(max(sceneAlbedo(C.rgb)*material.rgb*(paletteRole==11?crewCamouflage():vec3(1.))*pow(tex.rgb,vec3(2.2))*light,vec3(0.)),vec3(1./2.2)),C.a*material.a*tex.a);if(paletteRole>=7&&paletteRole<=10)frag.rgb=min(vec3(1.),frag.rgb+weaponGloss(n)*(paletteRole>=8?.72:1.));frag.rgb+=nightRim(n);}
uniform float hitFlash;void paintScene(){if(enhancementShell>0.){if(dot(vec4(W,1.),groundPlane)<-.005)discard;float pulse=.82+.18*sin(sceneTime*4.2);frag=vec4(enhancementColor,enhancementShell*pulse);return;}main0();if(sceneSurface==19)return;if(sceneSurface!=7&&sceneSurface!=9&&sceneSurface!=11&&sceneSurface!=21)frag=nightPost(frag,sceneSurface==4||sceneSurface==5);if(sceneSurface==13||sceneSurface==14){float facing=abs(dot(normalize(N),normalize(eyePosition-W)));float edge=pow(1.-clamp(facing,0.,1.),1.8);frag.rgb+=vec3(.15,.22,.34)*edge*(nightA.x>.5?1.15:.7);}/* V1926: keep a cool readable submarine silhouette at night *//* V1788 C 사용자: 보스 맞으면 번쩍 */frag.rgb=mix(frag.rgb,vec3(1.,.98,.86),hitFlash);}
void main(){paintScene();inkMask=vec4(float(crewInk==1),float(crewInk>0||paletteRole==6||paletteRole==7),inkOrder,frag.a);}`));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);const U=Object.fromEntries(['crewInk','inkOrder','model','vp','mossModel','bones[0]','normalMatrix','skinned','material','textured','image','groundPlane','sceneTime','sceneSurface','sceneTheme','paletteRole','groundTint','rockTint','bankTint','capTint','skyTint','farTint','beachFrame','holes','holeShape','holeCount','trackMap','nightGlow','nightEye','sunDirection','eyePosition','nightA','hitFlash','muzzleSqueeze','hurtMouth','shoutMouth','roarFaceLift','enhancementShell','enhancementColor','cannonEdge','bombEdge','roarView','roarTiming'].map(n=>[n,gl.getUniformLocation(program,n)]));
   function buffer(a,target=gl.ARRAY_BUFFER){const b=gl.createBuffer();buffers.push(b);gl.bindBuffer(target,b);gl.bufferData(target,a,gl.STATIC_DRAW);return b;}
   function mesh(data){const vao=gl.createVertexArray();vaos.push(vao);gl.bindVertexArray(vao);const count=data.positions.length/3;for(const [location,array,width]of [[0,data.positions,3],[1,data.normals,3],[2,data.colors||new Float32Array(count*4).fill(1),data.colorWidth||4],[3,data.joints||new Float32Array(count*4),4],[4,data.weights||new Float32Array(count*4),4],[5,data.uv||new Float32Array(count*2),2]]){buffer(array);gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,width,gl.FLOAT,false,0,0);}if(data.indices)buffer(data.indices,gl.ELEMENT_ARRAY_BUFFER);return{vao,count:data.indices?data.indices.length:count,indexed:!!data.indices};}
   function primitive(model,p,style,local){const count=R.accessor(model,p.attributes.POSITION).length/3,attribute=(name,n)=>p.attributes[name]===undefined?new Float32Array(count*n):R.accessor(model,p.attributes[name]);const positions=attribute('POSITION',3),normals=attribute('NORMAL',3);
    if(local){
     const normalMatrix=R.normals(local);
     for(let i=0;i<positions.length;i+=3){
      positions.set(R.point(local,positions.subarray(i,i+3)),i);
      const x=normals[i],y=normals[i+1],z=normals[i+2];
      for(let row=0;row<3;row++)normals[i+row]=normalMatrix[row]*x+normalMatrix[row+3]*y+normalMatrix[row+6]*z;
     }
    }
    return mesh({positions,normals,joints:attribute('JOINTS_0',4),weights:attribute('WEIGHTS_0',4),colors:p.attributes.COLOR_0===undefined?null:style?AP.vertexColors(model,p,style):R.accessor(model,p.attributes.COLOR_0),uv:attribute('TEXCOORD_0',2),colorWidth:p.attributes.COLOR_0===undefined?4:model.json.accessors[p.attributes.COLOR_0].type==='VEC3'?3:4,indices:p.indices===undefined?null:new Uint32Array(R.accessor(model,p.indices))});}
   const muzzleBasisInv=R.inverse(rig.barrelBasis);
   // V2284 C 사용자: 포신 아래 파란 판을 옆으로 넓힘 — 판·가로대·바퀴 축은 늘리고, 바퀴·볼트는 모양 그대로 바깥으로 옮김(포신·포탑·조준은 그대로)
   const CHASSIS_WIDEN=.15,stretch=R.transform({scale:[1+CHASSIS_WIDEN/.65,1,1]});
   function widen(name,world){if(/^(Blue (rectangular chassis|front crossbar|rear crossbar)|Green wheel axle)/.test(name))return R.multiply(stretch,world);const out=/^Orange front bolt/.test(name)?.5:rig.wheelOf.has(name)?1:0;return out?R.multiply(R.transform({translation:[Math.sign(world[12])*CHASSIS_WIDEN*out,0,0]}),world):world;}
   const cannonParts=rig.items.map(source=>{
    const {name,primitive:part}=source,item={...source,world:widen(name,source.world)};
    const wheel=rig.wheelOf.has(name)?widen(name,rig.wheelOf.get(name)):null;
    const muzzle=name==='Yellow hollow barrel and flared muzzle';
    const local=muzzle?R.multiply(muzzleBasisInv,item.world):null;
    return {...item,mesh:primitive(cannon,part,null,local),color:cannon.json.materials[part.material].pbrMetallicRoughness.baseColorFactor,wheel,wheelInv:wheel?R.inverse(wheel):null,muzzle};
   }),moleParts=[];
   try{outlinePass=MG.MoleOutline?.createPass(gl,shader,true);}catch(e){console.warn('Cannon crew outline unavailable',e);}
   const inkBounds=new Float32Array(4),emptyInk=new Float32Array(4);
   let wheelRoll=0,rollOrigin=null;
   const cheekShrink=R.multiply(R.transform({translation:rig.pivot}),R.multiply(R.transform({scale:[1,1,.45]}),R.transform({translation:rig.pivot.map(x=>-x)})));
   for(let node=0;node<mole.json.nodes.length;node++){const n=mole.json.nodes[node];if(n.mesh===undefined||/^CarryBomb|^Surprise|Mole_Carrier/.test(n.name))continue;for(const p of mole.json.meshes[n.mesh].primitives){const mat=mole.json.materials[p.material];if((mat.name||'').startsWith('Carry bomb'))continue;moleParts.push({node,style:n.extras?.appearanceStyle||null,primitive:p,mesh:primitive(mole,p,'mohawk'),color:AP.materialColor(mat,'mohawk')});}}
   const crewColors=[
    {body:[.47,.074,.082],muzzle:[.68,.19,.18]},
    {body:[.298,.113,.17],muzzle:[.48,.23,.32]},
    {body:[.062,.16,.53],muzzle:[.18,.31,.72]}
   ];
   const bakedHeadColor=AP.materialColor(mole.json.materials.find(mat=>mat.name==='Clay warm caramel'),'mohawk');
   for(const part of moleParts){
    const name=mole.json.materials[part.primitive.material].name;
    part.crewColors=crewColors.map(({body,muzzle})=>{
     let rgb;
     switch(name){
      case 'Head smooth tone': rgb=body.map((v,k)=>v/bakedHeadColor[k]);break;
      case 'Clay warm caramel':
      case 'Feet cocoa': rgb=body;break;
      case 'Muzzle peach cream':
      case 'Smooth peach paws': rgb=muzzle;break;
      case 'Cheek rose': rgb=muzzle.map((v,k)=>v*(k===0?1.05:.87));break;
      case 'Armpit cocoa fur': rgb=body.map(v=>v*.57);break;
      default:return null;
     }
     return [...rgb,1];
    });
   }
   const crewPalettes=new WeakMap();
   function paletteForCrew(state,index){
    if(!state)return 0;
    let colors=crewPalettes.get(state);
    if(!colors){colors=[];crewPalettes.set(state,colors);}
    if(colors[index]===undefined){
     const roll=Math.random();
     colors[index]=roll<.15?3:Math.floor((roll-.15)/.85*crewColors.length);
    }
    return colors[index];
   }
   const p=[],n=[];for(const [ids,normal]of [[[0,3,2,1],[0,0,-1]],[[4,5,6,7],[0,0,1]],[[0,4,7,3],[-1,0,0]],[[1,2,6,5],[1,0,0]],[[3,7,6,2],[0,1,0]],[[0,1,5,4],[0,-1,0]]]){const vertices=[[-.5,-.5,-.5],[.5,-.5,-.5],[.5,.5,-.5],[-.5,.5,-.5],[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]];for(const i of [0,1,2,0,2,3]){p.push(...vertices[ids[i]]);n.push(...normal);}}const cube=mesh({positions:new Float32Array(p),normals:new Float32Array(n)});
   function sphereMesh(){const positions=[],normals=[];for(let y=0;y<10;y++)for(let x=0;x<16;x++)for(const [u,v]of [[x,y],[x+1,y],[x+1,y+1],[x,y],[x+1,y+1],[x,y+1]]){const a=u/16*Math.PI*2,b=v/10*Math.PI,point=[Math.sin(b)*Math.cos(a),Math.cos(b),Math.sin(b)*Math.sin(a)];positions.push(...point);normals.push(...point);}return mesh({positions:new Float32Array(positions),normals:new Float32Array(normals)});}
   const sphere=sphereMesh(),quad=mesh({positions:new Float32Array([-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,-.5,0,.5,.5,0,-.5,.5,0]),normals:new Float32Array(Array(6).fill([0,0,-1]).flat()),uv:new Float32Array([0,1,1,1,1,0,0,1,1,0,0,0])});
   async function makeTexture(bytes,type,premultiplied=false){const bitmap=await createImageBitmap(new Blob([bytes],{type}),{premultiplyAlpha:premultiplied?'premultiply':'none',colorSpaceConversion:'none'});if(options.signal?.aborted||disposed){bitmap.close();throw Error('Cannon scene closed');}const texture=gl.createTexture();textures.push(texture);gl.bindTexture(gl.TEXTURE_2D,texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,bitmap);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);const ratio=bitmap.width/bitmap.height;bitmap.close();return{texture,ratio};}
   const shipGeometry=new WeakMap();
   async function prop(model,items,normalize=true,shipCollision=false){if(!items.length)throw Error('Original projectile model missing');const bounds=R.bounds(model,items),size=Math.max(...bounds.high.map((x,i)=>x-bounds.low[i])),normalization=R.multiply(R.transform({scale:[2/size,2/size,2/size]}),R.transform({translation:bounds.center.map(x=>-x)})),parts=[];for(const item of items){const mat=model.json.materials[item.primitive.material],pbr=mat.pbrMetallicRoughness||{};let texture=null;if(pbr.baseColorTexture){const tx=model.json.textures[pbr.baseColorTexture.index],image=model.json.images[tx.source??tx.extensions?.EXT_texture_webp?.source],v=model.json.bufferViews[image.bufferView];texture=(await makeTexture(model.bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength),image.mimeType,mat.name==='boss_flag')).texture;}
    if(shipCollision&&mat.alphaMode!=='BLEND'&&!shipGeometry.has(item.primitive)){
     const {attributes,indices}=item.primitive;
     shipGeometry.set(item.primitive,{positions:R.accessor(model,attributes.POSITION),indices:indices===undefined?null:R.accessor(model,indices),collider:null});
    }
    parts.push({mesh:primitive(model,item.primitive),world:normalize?R.multiply(normalization,item.world):item.world,color:pbr.baseColorFactor||[1,1,1,1],texture,materialName:mat.name||'',node:item.name,prim:item.primitive,nodeWorld:item.world,positionBounds:model.json.accessors[item.primitive.attributes.POSITION],local:R.identity()});}return parts;}
   const boatTypes=await Promise.all(MG.PangCannonConfig.boats.map(async b=>{const m=b.model===MG.PangCannonConfig.assets.boat?boatModel:await load(b.model);return prop(m,R.instances(m),false);})),boatParts=boatTypes[0],weaponParts={},ballModel=await load(MG.PangCannonConfig.assets.cannonBall3d),ballParts=await prop(ballModel,R.instances(ballModel)),loadTex=async(src,premultiplied=false)=>{const r=await fetch(src,{signal:options.signal});if(!r.ok)throw Error('Cannon fx '+r.status+' '+src);return(await makeTexture(await r.arrayBuffer(),'image/webp',premultiplied)).texture;},loadFlag=src=>loadTex(src,true),flagTextures=await Promise.all(MG.PangCannonConfig.assets.warFlag.map(loadFlag)),columnTextures=await Promise.all(MG.PangCannonConfig.assets.smokeColumn.map(src=>loadTex(src))),wallTexture=await loadTex(MG.PangCannonConfig.assets.iceWall),wallFlagTextures=await Promise.all(MG.PangCannonConfig.assets.wallFlag.map(loadFlag)),mzTex={flash:await Promise.all([1,2,3,4].map(i=>loadTex('assets/pang-cannon/fx-v1763c/muzzle-'+i+'.webp'))),smoke:await Promise.all([1,2,3,4].map(i=>loadTex('assets/pang-cannon/fx-v1763c/msmoke-'+i+'.webp')))};await Promise.all(MG.PangCannonConfig.enemyWeapons.map(async kind=>{const model=await load(MG.PangCannonConfig.assets.projectiles[kind]);weaponParts[kind]=await prop(model,R.instances(model));}));
   // V1781 C: 1~2라운드 보스 = 사용자 Tripo 배 + 대포 5개(배 원형판 가운데에 받침 중심), 대포는 플레이어 캐논 쪽으로 돈다. 대포 모델: 포신 +x, 받침 중심 (-.071,0), 포구 (.5,.55,0).
   const bossPart=async p=>{const m=await load(p);return prop(m,R.instances(m),false,true);},bossHull=await bossPart(MG.PangCannonConfig.assets.bossCannon.hull),bossTurret=await bossPart(MG.PangCannonConfig.assets.bossCannon.turret),bossLauncher=await bossPart(MG.PangCannonConfig.assets.bossCannon.rocket),bossSub=await bossPart(MG.PangCannonConfig.assets.bossCannon.sub),bossNeon=await bossPart(MG.PangCannonConfig.assets.bossCannon.neon),bossMid=await bossPart(MG.PangCannonConfig.assets.bossCannon.mid);
   // V1785 C 사용자: 8라운드 보스 = 거대한 대머리 두더지 크라켄(블렌더 build_kraken.py). 머리(kr_head)는 가끔만 살짝 나오고, 다리 8개(leg0..7, 원점=뿌리)는 늘 꿈틀거리며 배·잠수함을 집어 던짐.
   const krModel=await load(MG.PangCannonConfig.assets.bossCannon.kraken),krParts=await prop(krModel,R.instances(krModel),false);
   const krHead=krParts.filter(p=>p.node==='kr_head'),krLegs=[0,1,2,3,4,5,6,7].map(k=>krParts.filter(p=>p.node==='leg'+k));
   // V1787 C 사용자: 다리 뼈대(review/rig-kraken-legs-v1787.py) — 다리마다 뼈 12개(뿌리→끝, extras.kr_heads = 뼈 머리 13점). 살 좌표는 크라켄 기준(=다리 노드×다리 좌표)이라 뼈 행렬 = 다리 좌표 계산 × 노드 역행렬.
   const KB=12;if(KB>jointCount)throw Error('Kraken joint capacity');const krRig=krLegs.map((ps,k)=>{const g=krModel.json,node=g.nodes.find(n=>n.name==='leg'+k),h=node.extras.kr_heads,heads=[];for(let b=0;b<=KB;b++)heads.push(h.slice(b*3,b*3+3));/* V1789 C 사용자: 쥔 다리가 화면 밖(옆)이라 안 보임 → 쥐는 동안 다리를 머리 위·앞(화면 안)으로 돌려 세움: 회전축·각 = 쉴 때 끝 방향 → 목표 방향(크라켄 기준, 자기 쪽 옆 .45·위 .6·앞 .65) */const N=ps[0].nodeWorld,tp=heads[KB],tl=Math.hypot(...tp),a=tp.map(v=>v/tl),sd=Math.sign(N[12])||1,dm=[sd*.45,.6,.65],bb=[0,1,2].map(c=>N[c*4]*dm[0]+N[c*4+1]*dm[1]+N[c*4+2]*dm[2]),bl=Math.hypot(...bb),b=bb.map(v=>v/bl),ax=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],al=Math.hypot(...ax)||1;return{heads,order:g.skins[node.skin].joints.map(j=>+g.nodes[j].name.slice(-2)),invN:R.inverse(N),aimAxis:ax.map(v=>v/al),aimAng:Math.acos(Math.max(-1,Math.min(1,a[0]*b[0]+a[1]*b[1]+a[2]*b[2])))};});
   const mouthPart=krHead.find(p=>p.materialName==='Smile interior');
   const mouthVertices=R.accessor(krModel,mouthPart.prim.attributes.POSITION);
   const mouthLow=[Infinity,Infinity,Infinity],mouthHigh=[-Infinity,-Infinity,-Infinity];
   for(let i=0;i<mouthVertices.length;i+=3){
    if(mouthVertices[i+1]>=.555||mouthVertices[i+2]>=1.145)continue;
    for(let k=0;k<3;k++){
     mouthLow[k]=Math.min(mouthLow[k],mouthVertices[i+k]);
     mouthHigh[k]=Math.max(mouthHigh[k],mouthVertices[i+k]);
    }
   }
   const mouthLocal=mouthLow.map((value,i)=>(value+mouthHigh[i])*.5);
   const posedMouth=(raise,shout)=>R.point(mouthPart.world,[mouthLocal[0],mouthLocal[1]+.19*raise-.05*shout,mouthHigh[2]+.34*shout]);
   const mouthBelow=R.point(mouthPart.world,[mouthLocal[0],mouthLow[1]-.08,mouthHigh[2]]);
   let roarSource=null;
   const krEyeY=(()=>{const e=krHead.find(p=>p.materialName==='Eye espresso');if(!e)return 0;const P=R.accessor(krModel,e.prim.attributes.POSITION);let lo=1e9,hi=-1e9;for(let j=1;j<P.length;j+=3){lo=Math.min(lo,P[j]);hi=Math.max(hi,P[j]);}return(lo+hi)/2;})();const KR_RED={'kraken_body':1,'Clay warm caramel':1,'Head smooth tone':1,'Armpit cocoa fur':1},krColor=p=>KR_RED[p.materialName]?[.67,.022,.03,1]:p.materialName==='Muzzle peach cream'?[.86,.19,.16,1]:(mole.json.materials.find(m=>m.name===p.materialName)?.pbrMetallicRoughness?.baseColorFactor||p.color);
   const shipVariants=await Promise.all([MG.PangCannonConfig.assets.boat,MG.PangCannonConfig.assets.bossCannon.hull,MG.PangCannonConfig.assets.bossCannon.sub,MG.PangCannonConfig.assets.bossCannon.mid].map(async u=>{const m=await load(u);return prop(m,R.instances(m),true,true);}));
   // V1792 C 사용자: 크라켄이 배를 틈 없이 감쌈 — 블렌더 나선(review/build-kraken-coil-v1792.py, 축 x·중심선 반지름 1)을 배마다 몸통(길이 .8, 높이 반×.55, 폭 반)에 맞춰 감음
   const krCoil=await (async()=>{const m=await load(MG.PangCannonConfig.assets.bossCannon.krakenCoil);return prop(m,R.instances(m),false);})(),
    coilFit=[[.486,.618],[.504,.587],[.186,.421],[.233,.535]]/* 배 4종(병사배·보스배·대장·중간 잠수함)의 길이 2 기준 [폭 반, 높이 반] — 블렌더로 잰 값 */.map(([bw,bh])=>{const hh=bh*.55;return R.multiply(R.transform({translation:[0,-bh+hh,0]}),R.transform({scale:[.8,hh*1.05,bw*1.05]}));});
   // V1785 C 사용자: 터진 배는 조각나서 흩어짐(review/cut-ship-pieces.py: 배마다 6조각, 원래 배와 같은 크기 맞춤)
   const shipPieces=await Promise.all([0,1,2,3].map(async k=>{const m=await load('assets/pang-cannon/boss-v1785c/pieces-'+k+'.glb'),parts=await prop(m,R.instances(m)),g={};for(const p of parts){const a=m.json.accessors[p.prim.attributes.POSITION];(g[p.node]=g[p.node]||{parts:[],c:R.point(p.world,a.min.map((x,i)=>(x+a.max[i])/2))}).parts.push(p);}return Object.values(g);}));
   const submarineSurface=variant=>variant===2?13:variant===3?14:0;
   const driftingWreckage=[],shoreWreckage=[];
   let wreckageRound=null;
   function wreckageProgress(state){
    return Math.min(1,state.roundSinks/Math.max(1,state.sinkTarget));
   }
   function addDriftingWreckage(event,state,time){
    if(Fleet.isBoss(event.boat)||Fleet.isMid(event.boat)||!state.sunk[event.boat])return;
    const pieces=shipPieces[0],impact=event.impact||event.pos;
    const shoreEdge=MG.PangCannonConfig.rules.holeIceFrontZ+4;
    if(!pieces.length||impact[2]<=shoreEdge)return;
    const boat=Fleet.sample(event.boat,state.sunk[event.boat].at,state.round);
    const count=Math.min(wreckageProgress(state)>=.28?2:1,8-driftingWreckage.length);
    for(let i=0;i<count;i++){
     const seed=event.serial*.71+i*2.3;
     const startZ=impact[2]+i*.65;
     const coast=Math.min(startZ,shoreEdge+((event.serial*7+i*3)%9)*.65);
     const coastX=Math.max(-13,Math.min(13,impact[0]*.35+Math.sin(seed)*5.4));
     driftingWreckage.push({
      piece:pieces[(event.serial+i)%pieces.length],
      x:impact[0]+i*boat.scale*.16,z:startZ,coast,coastX,
      scale:Math.min(3.3,boat.scale*.34),
      start:time+.3+i*.16,
      duration:Math.max(2.5,(startZ-coast)/(14+i*1.8)),
      seed
     });
    }
   }
   function drawWreckagePart(drift,state,time){
    const age=time-drift.start;
    if(age<0)return;
    const t=Math.min(1,age/drift.duration);
    const z=drift.z+(drift.coast-drift.z)*t;
    const x=drift.x+(drift.coastX-drift.x)*t+Math.sin(age*.82+drift.seed)*(.32+.51*(1-t));
    const distance=Math.min(1,(z-drift.coast)/110);
    const scale=drift.scale*(1.06-.28*distance);
    const y=-.18+Fleet.wave(x,z,state.fleetSeconds)+scale*(.08+.047*Math.sin(age*2.2+drift.seed));
    const yaw=drift.seed+Math.min(age,drift.duration)*.25+Math.sin(age*.93)*.15;
    const alpha=Math.min(1,age/.65)*.91;
    const world=R.multiply(R.transform({
     translation:[x,y,z],
     rotation:[0,Math.sin(yaw/2),0,Math.cos(yaw/2)],
     scale:[scale,scale,scale]
    }),R.transform({translation:drift.piece.c.map(value=>-value)}));
    for(const part of drift.piece.parts){
     draw(part.mesh,R.multiply(world,part.world),[part.color[0],part.color[1],part.color[2],alpha],null,part.texture);
    }
   }
   function drawDriftingWreckage(state,time){
    if(wreckageRound!==state?.sunk){
     wreckageRound=state?.sunk;
     driftingWreckage.length=shoreWreckage.length=0;
    }
    if(!state)return;
    const shoreLimit=2+Math.floor(wreckageProgress(state)*10);
    for(let i=driftingWreckage.length-1;i>=0;i--){
     const drift=driftingWreckage[i];
     if(time-drift.start>=drift.duration){
      driftingWreckage.splice(i,1);
      if(shoreWreckage.length>=shoreLimit)shoreWreckage.shift();
      shoreWreckage.push(drift);
     }else drawWreckagePart(drift,state,time);
    }
    for(const drift of shoreWreckage)drawWreckagePart(drift,state,time);
   }
   function debris(e,time){const age=time-e.start,set=shipPieces[e.v]||[];set.forEach((pc,j)=>{const h=Math.sin(j*91.7+e.seed)*43758.5,f=h-Math.floor(h),c=pc.c,l=Math.hypot(...c)||1,d=[c[0]/l+(f-.5)*.6,c[1]/l*.5+.4,c[2]/l+(f-.5)*.6],sp=e.r*(1.3+f),pos=[e.pos[0]+c[0]*e.r+d[0]*sp*age,e.pos[1]+c[1]*e.r+(d[1]*sp+e.r*1.4)*age-e.r*3.2*age*age,e.pos[2]+c[2]*e.r+d[2]*sp*age],a=age*(2+3*f),ax=[f-.5,.7,.3-f],al=Math.hypot(...ax),q=[ax[0]/al*Math.sin(a/2),ax[1]/al*Math.sin(a/2),ax[2]/al*Math.sin(a/2),Math.cos(a/2)],W=R.multiply(R.transform({translation:pos,rotation:q,scale:[e.r,e.r,e.r]}),R.transform({translation:c.map(x=>-x)}));for(const p of pc.parts)draw(p.mesh,R.multiply(W,p.world),p.color,null,p.texture,0,submarineSurface(e.v));});}
   const krThrow={},THROW_LEGS=[6,7]/* V1788 C 사용자: 뒷다리(머리 뒤 6·7번)로 잡아 던짐 */,SHIP_R=[.32,1.45,1.85,1.2,1.45];/* 사용자: 일반 병사배는 보스배보다 작게 */let krBase=0;/* SHIP_R = 정규화(길이 2) 모델을 실제 길이로: 작은 배 1, 보스배 2.5, 잠수함 3.2, 중간 잠수함 2 (보통 배 크기 기준) */
   const krLeg=t=>THROW_LEGS[Math.floor(((t*3.3)%THROW_LEGS.length+THROW_LEGS.length)%THROW_LEGS.length)];
   function krRoot(i,time,round=fleetRound){const raw=Fleet.sample(i,time,round);return{raw,world:R.multiply(R.transform({translation:[raw.x,raw.waterY,raw.z],rotation:[0,1,0,0],scale:[raw.scale*.4,raw.scale*.4,raw.scale*.4]}),R.identity())};}
   // V1787 C 사용자: 뼈대로 배 던지기 — ① 잡기(0~.6초: 끝부터 말아 배를 감아쥠) ② 배를 쥔 채 뒤로 젖힘(.5~1초) ③ 채찍처럼 앞으로 휘둘러(1~1.4초, 끝이 늦게 따라옴) 끝에서 놓음 ④ 따라 휘두른 뒤 풀며 제자리. 배는 놓을 때까지 끝 뼈에 붙음. 평소 = 뼈마다 꿈틀 물결.
   const KR_PREP=1.4,ez=x=>x*x*(3-2*x),cl=x=>Math.max(0,Math.min(1,x));
   function krPose(i,k,time,pend){const held=!!pend&&pend.boat===i&&krLeg(time+KR_PREP-pend.age)===k,th=krThrow[k]!=null?time-krThrow[k]:9;const curl=.25+.15*Math.sin(time*.6+k);let wrap=0,swing=0,bend=0,whip=0,calm=1,aim=0;/* V1789 C 사용자: 배를 감은 채 던짐 — wrap = 다리 끝 40%를 고리로 말아(최대 5.5라디안) 배 가운데를 감음 */
    /* V1792 C 사용자: 배를 틈 없이 완전히 감쌈 — 다리 끝 40%는 고리(6.2라디안)로 배를 쥐고, 배 몸통은 블렌더 나선(krCoil)이 두 바퀴 감음 */
    if(held){const a=pend.age,wind=ez(cl((a-.5)/.5));whip=cl((a-1)/.4);wrap=6.2*ez(cl(a/.6));swing=.55*wind-whip*whip;bend=.2*wind*(1-whip)-.2*whip;calm=.3;aim=ez(cl(a/.5));}
    else if(th>=0&&th<1.5){wrap=6.2*(1-ez(cl(th/.6)));swing=th<.3?-.45-.25*ez(th/.3):-.7*(1-ez(cl((th-.3)/1.2)));bend=-.2*(1-ez(cl(th/.8)));calm=.3+.7*ez(cl(th/1.5));aim=1-ez(cl((th-.3)/1.2));}
    const r=krRig[k],sw=.1*Math.sin(time*.7+k*1.7),ha=r.aimAng*aim/2,W=R.multiply(R.transform({rotation:[r.aimAxis[0]*Math.sin(ha),r.aimAxis[1]*Math.sin(ha),r.aimAxis[2]*Math.sin(ha),Math.cos(ha)]}),R.transform({rotation:[Math.sin((sw+swing)/2),0,Math.sin(sw*.6/2),Math.cos((sw+swing)/2)]})),C=[],pal=new Float32Array(16*KB);let M=R.identity();
    for(let b=0;b<KB;b++){const t0=b/KB,t1=(b+1)/KB,cz=-curl*(t1**2.2-t0**2.2)-wrap*(cl((t1-.6)/.4)-cl((t0-.6)/.4))+calm*.06*Math.sin(time*1.9-b*.55+k*1.3),cx=.25*(bend+(held?2.4*whip*(1-whip)*t0:0))+calm*.05*Math.sin(time*1.4-b*.5+k*2.1),h=r.heads[b];
     M=R.multiply(M,R.multiply(R.transform({translation:h}),R.multiply(R.transform({rotation:[0,0,Math.sin(cz/2),Math.cos(cz/2)]}),R.multiply(R.transform({rotation:[Math.sin(cx/2),0,0,Math.cos(cx/2)]}),R.transform({translation:h.map(v=>-v)})))));C.push(M);}
    r.order.forEach((b,j)=>pal.set(R.multiply(C[b],r.invN),j*16));return{W,C,pal};}
   function krLegWorld(root,k,P){return R.multiply(root,R.multiply(krLegs[k][0].nodeWorld,P.W));}
   const krHold=(k,P)=>{/* V1789 C 자리(화면에 잘 보임): 배 = 말린 고리(뼈 머리 7~12)의 가운데, V1792 C: 그 배를 나선이 감음 */const s=[0,0,0];for(let b=7;b<=KB;b++){const q=R.point(P.C[b-1],krRig[k].heads[b]);s[0]+=q[0];s[1]+=q[1];s[2]+=q[2];}return s.map(v=>v/(KB-6));};
   /* V1792 C 사용자: 쥔 배는 돌지 않고 긴 쪽(모델 x)이 고리 가운데를 관통 = 고리 축(다리 로컬 z)을 따라 고정 */
   function krHoldRot(lw,P){const M=R.multiply(lw,P.C[KB-1]),n=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l);},x=n([M[8],M[9],M[10]]),d=x[1],y=n([-d*x[0],1-d*x[1],-d*x[2]]),z=[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]],tr=x[0]+y[1]+z[2];
    if(tr>0){const s=Math.sqrt(tr+1)*2;return[(y[2]-z[1])/s,(z[0]-x[2])/s,(x[1]-y[0])/s,s/4];}if(x[0]>y[1]&&x[0]>z[2]){const s=Math.sqrt(1+x[0]-y[1]-z[2])*2;return[s/4,(y[0]+x[1])/s,(z[0]+x[2])/s,(y[2]-z[1])/s];}
    if(y[1]>z[2]){const s=Math.sqrt(1+y[1]-x[0]-z[2])*2;return[(y[0]+x[1])/s,s/4,(z[1]+y[2])/s,(z[0]-x[2])/s];}const s=Math.sqrt(1+z[2]-x[0]-y[1])*2;return[(z[0]+x[2])/s,(z[1]+y[2])/s,s/4,(x[1]-y[0])/s];}
   function krakenTip(i,tRel){const k=krLeg(tRel),r=krRoot(i,tRel),P=krPose(i,k,tRel,{boat:i,age:KR_PREP});return R.point(krLegWorld(r.world,k,P),krHold(k,P));}
   // V1786 C 사용자: 성벽 기어오르기 — 등장 때(그 뒤 25초마다) 다리 2개가 성벽 앞바다에서 솟아 성벽을 타고 올라 끝으로 성벽 위를 움켜쥐고 들썩이다 물속으로 빠짐
   // V1786 C 사용자: 크라켄 다리가 성벽 위로 올라옴 — 전용 다리(경로: 성벽 뒤 바다(깊이 27)에서 솟아 → 성벽 꼭대기(깊이 18, 높이 ~5.5)를 넘어 → 성벽 앞면으로 늘어짐). 자라듯 올라오고 들썩이다 빠짐. 성벽 넘은 앞부분은 성벽보다 앞에 그림.
   const KR_WALL_Z=18,CLIMB_PATH=[[0,-2.5,29],[0,1.5,25],[0,5.2,21],[0,6.4,18.4],[0,5.4,16.4],[0,3.2,15.4],[0,1.1,15.1]];
   const climbMesh=(()=>{const NS=72,NR=18,P=CLIMB_PATH,cr=(a,b,c,d,t)=>a.map((_,i)=>.5*(2*b[i]+(-a[i]+c[i])*t+(2*a[i]-5*b[i]+4*c[i]-d[i])*t*t+(-a[i]+3*b[i]-3*c[i]+d[i])*t*t*t)),pt=s=>{const f=s*(P.length-1),k=Math.min(P.length-2,Math.floor(f)),t=f-k;return cr(P[Math.max(0,k-1)],P[k],P[k+1],P[Math.min(P.length-1,k+2)],t);},pos=[],nor=[],col=[],ring=[];for(let i=0;i<=NS;i++){const s=i/NS,c=pt(s),d=pt(Math.min(1,s+.01)),e=pt(Math.max(0,s-.01)),tg=d.map((v,j)=>v-e[j]),tl=Math.hypot(...tg),T=tg.map(v=>v/tl),side=[1,0,0],up=[side[1]*T[2]-side[2]*T[1],side[2]*T[0]-side[0]*T[2],side[0]*T[1]-side[1]*T[0]],r=1.25*(1-s)**.7+.16,wig=1.1*Math.sin(Math.PI*s*1.2),rw=[];for(let k=0;k<NR;k++){const a=2*Math.PI*k/NR,n=[Math.cos(a)*side[0]+Math.sin(a)*up[0],Math.cos(a)*side[1]+Math.sin(a)*up[1],Math.cos(a)*side[2]+Math.sin(a)*up[2]],inner=Math.sin(a)<-.55,suck=inner&&Math.abs(Math.cos(a))<.35&&i%3===0&&s<.97;rw.push({p:c.map((v,j)=>v+n[j]*r+(j===0?wig:0)),n,c:suck?[1,.78,.1,1]:inner?[.95,.42,.38,1]:[.86,.08,.1,1]});}ring.push(rw);}for(let i=0;i<NS;i++)for(let k=0;k<NR;k++){const q=[ring[i][k],ring[i][(k+1)%NR],ring[i+1][(k+1)%NR],ring[i][k],ring[i+1][(k+1)%NR],ring[i+1][k]];for(const v of q){pos.push(...v.p);nor.push(...v.n);col.push(...v.c);}}return Object.assign(mesh({positions:new Float32Array(pos),normals:new Float32Array(nor),colors:new Float32Array(col)}),{perSeg:NR*6,segs:NS});})();
   // After the roar, the second tentacle strikes the location marked by the combat core.
   const climbLen=(()=>{const P=CLIMB_PATH,d=[P[6][0]-P[0][0],P[6][1]-P[0][1],P[6][2]-P[0][2]];return Math.hypot(...d);})();
   function krClimb(state,time,front){if(Fleet.state.bossAt==null||!state||state.sunk?.[Fleet.boss])return;const s=time-Fleet.state.bossAt;if(s<9)return;const c=(s-9)%25;gl.uniform4fv(U.groundPlane,front?[0,0,-1,KR_WALL_Z]:[0,0,1,-KR_WALL_Z]);glow(1);
    if(c<5){/* 1) 성벽 뒤 바다에서 자라 올라 성벽을 넘어 앞면에 걸침 → 들썩 → 걷어 올림 */const grow=ez(Math.min(1,c/2.2))*(1-ez(Math.max(0,Math.min(1,(c-4.4)/.6)))),sh=c>2.2&&c<4.4?.035*Math.sin(time*11):0,n=Math.round(climbMesh.segs*grow);if(n>0)for(const sx of [-1,1]){const W=R.multiply(R.transform({translation:[sx*5.5,0,0],scale:[-sx,1,1]}),R.multiply(R.transform({translation:[0,0,KR_WALL_Z]}),R.multiply(R.transform({rotation:[Math.sin(sh*sx/2),0,0,Math.cos(sh*sx/2)]}),R.transform({translation:[0,0,-KR_WALL_Z]}))));if(outlinePass)gl.uniform1i(U.crewInk,1);draw({vao:climbMesh.vao,count:n*climbMesh.perSeg,indexed:false},W,[1,1,1,1]);if(outlinePass)gl.uniform1i(U.crewInk,0);}}
    const T=state.slamTarget?.[1],warn=7,hit=8.5;
    if(T&&c>=warn&&c<=hit+2){const rx=7,rz=29,D=Math.hypot(T[0]-rx,T[2]-rz),S=Math.hypot(D,3)/climbLen,yaw=Math.atan2(rx-T[0],rz-T[2]);
     const up=ez(Math.min(1,(c-warn)/1)),down=c<hit-.28?0:Math.min(1,((c-(hit-.28))/.28)**2),sink=ez(Math.max(0,Math.min(1,(c-hit-1)/.9))),a=1.15*up*(1-down)/* 들어 올림(뒤로 젖힘) → 내려침 */,shake=c>hit&&c<hit+1?.03*Math.sin(time*40)*(1-(c-hit)):0;
     if(front&&c<hit+.12){
      const contact=c<hit?1:Math.max(0,1-(c-hit)/.12);
      shadow(T[0],T[2],2.6*(.52+.42*up-.14*down),(.46+.18*up+.13*down)*contact);
     }
     const W=R.multiply(R.transform({translation:[rx,-.18-sink*14+(1-up)*-6,rz],rotation:[0,Math.sin(yaw/2),0,Math.cos(yaw/2)]}),R.multiply(R.transform({rotation:[Math.sin((a+shake)/2),0,0,Math.cos((a+shake)/2)],scale:[S,S,S]}),R.transform({translation:CLIMB_PATH[0].map(v=>-v)})));
     if(outlinePass)gl.uniform1i(U.crewInk,1);draw({vao:climbMesh.vao,count:climbMesh.segs*climbMesh.perSeg,indexed:false},W,[1,1,1,1]);if(outlinePass)gl.uniform1i(U.crewInk,0);}
    glow(0);gl.uniform4fv(U.groundPlane,[0,1,0,10000]);}
   function kraken(state,i,time){const sk=state?.sunk?.[i];if(sk&&time-sk.at>3.2)return;const r=krRoot(i,sk?sk.at:time),raw=r.raw;krBase=raw.scale/MG.PangCannonConfig.rules.bossScale;const age=sk?time-sk.at:0;
    if(!raw.visible)return;
    bossWaterShadow(raw,.43*(sk?Math.max(0,1-age/2.2):1),true);
    const sinkK=sk?ez(cl((age-.18)/1.52)):0;
    const roll=sk?-.25*sinkK:0;
    const root=R.multiply(R.transform({translation:[0,-raw.scale*1.2*sinkK,0]}),R.multiply(r.world,R.transform({rotation:[0,0,Math.sin(roll/2),Math.cos(roll/2)]})));
    gl.uniform4fv(U.groundPlane,[0,1,0,-raw.waterY]);glow(1);
    const wave=sk?null:state?.krakenWave;
    const {raise,shout}=roarExpression(wave,state?.combatSeconds??time);
    const dive=raw.dive*(1-.91*raise);
    const head=R.multiply(root,R.transform({translation:[0,-2.4*Math.max(dive,sinkK),0]}));
    const hurtAge=sk?age:time-(bossHitAt[i]??-Infinity);
    const pain=hurtAge>=0?1-ez(cl((hurtAge-.07)/.32)):0;
    const bt=(time+1.3)%3.4,blink=bt<.16?1-.9*Math.sin(Math.PI*bt/.16):1;
    const eyes=Math.min(blink,1-.84*pain,1-.46*raise);
    /* V1785 C 사용자: 화난 눈 깜빡임(3.4초마다) */
    for(const p of krHead){
     const visiblePart=shout>0&&p.materialName==='kraken_body'
      ?R.multiply(R.transform({translation:[0,-.23*shout,0]}),p.world):p.world;
     let w=R.multiply(head,visiblePart);
     if(eyes<1&&/^(Eye espresso|Clay squeezed eyes)$/.test(p.materialName)){
      const cy=krEyeY;
      const squeeze=R.multiply(R.transform({translation:[0,cy*(1-eyes),0]}),R.transform({scale:[1,eyes,1]}));
      w=R.multiply(w,squeeze);
     }
     const mouth=/^(Smile interior|Tongue pink|Ivory teeth and claws)$/.test(p.materialName);
     if(mouth){
      if(raise>0)gl.uniform1f(U.roarFaceLift,raise);
      if(shout>0)gl.uniform1f(U.shoutMouth,shout);
      else if(pain>0)gl.uniform1f(U.hurtMouth,pain);
     }
     /* V2203 C 사용자: 최종 보스(크라켄)도 테두리 — 얼굴 세부는 씨앗 아님 */if(outlinePass)gl.uniform1i(U.crewInk,MG.MoleOutline.skipMesh(p.materialName||'','')?2:1);
     draw(p.mesh,w,krColor(p));
     if(mouth){
      if(raise>0)gl.uniform1f(U.roarFaceLift,0);
      if(shout>0)gl.uniform1f(U.shoutMouth,0);
      else if(pain>0)gl.uniform1f(U.hurtMouth,0);
     }
    }
    const base=state?.combatSeconds??time,pend0=state?.pendingThrow;for(let k=0;k<8;k++){const P=krPose(i,k,sk?sk.at:time,sk?null:pend0);
     const retract=sk?ez(cl((age-.1-k*.105)/.84)):0;
     const legRoot=sk?R.multiply(R.transform({translation:[0,-raw.scale*1.2*retract,0]}),r.world):root;
     const lw=krLegWorld(legRoot,k,P);if(outlinePass)gl.uniform1i(U.crewInk,1);for(const p of krLegs[k])draw(p.mesh,R.multiply(lw,p.local),krColor(p),P.pal);}if(outlinePass)gl.uniform1i(U.crewInk,0);gl.uniform1f(U.sceneTime,base);
    glow(0);gl.uniform4fv(U.groundPlane,[0,1,0,10000]);
    if(sk&&age>1.08)foam({...raw,scale:raw.scale*1.5},age-1.08);
    const pend=state?.pendingThrow;if(!sk&&pend&&pend.boat===i){const tRel=time+KR_PREP-pend.age,k=krLeg(tRel),P=krPose(i,k,time,pend),lwH=krLegWorld(root,k,P),hp=R.point(lwH,krHold(k,P)),hr=radiusForWeapon({kind:'ship',age:0,launchSeconds:1,pos:[raw.x,raw.waterY,raw.z]}),hq=krHoldRot(lwH,P),variant=pend.variant??0;projectile('ship',hp,hr,time,{variant,rot:hq});
     /* V1792 C 사용자: 나선 다리가 배를 감음 — 잡는 .6초 동안 바깥에서 조여 들어옴 */const g=ez(cl(pend.age/.6)),sq=1.8-.8*g,shipW=R.multiply(R.transform({translation:hp,rotation:hq,scale:[hr,hr,hr]}),R.multiply(coilFit[variant],R.transform({scale:[.4+.6*g,sq,sq]})));glow(1);for(const p of krCoil)draw(p.mesh,R.multiply(shipW,p.world),krColor(p));glow(0);}}
   // V1782 C 사용자: 중간보스(4라운드~) = 짧은 잠수함 + 갑판 미사일 2개.
   const MID_TIPS=[[.13,.421,0],[.25,.403,0]];/* 사용자: 중간보스도 갑판 미사일 2개(모델에 붙음), 그 끝에서 발사 */   // V1782 C: 3라운드 보스 = 블렌더 잠수함(build_sub.py) — 대포 없이 갑판 해치 3곳에서 미사일이 수직으로 솟는다.
   const SUB_HATCH=[[0,.434,0],[.12,.426,0],[.24,.414,0],[.36,.397,0]],SUB_HUB=[0,.14,0];/* 갑판 미사일 4개 머리 끝, 프로펠러 축(y .14) */
   // V1782 C 사용자: 2라운드 보스 = 같은 배 + 미사일 발사대(사용자 Tripo, 블렌더로 수평·원판 중심 맞춤: 원판 반지름 .5, 앞 = +z, 발사관 입구 3개).
   const ROCKET_S=.115,TUBES=[[-.28,.618,.073],[0,.619,.073],[.279,.617,.073]],rocketBoss=(i=curBoat)=>Fleet.bossKind(i,fleetRound)==='rocket';
   const BOSS_SPOTS=[[-.255,.215,.13],[-.085,.215,.13],[.085,.215,.13],[.255,.215,.13],[0,.215,-.165]]/* V1781 C: 블렌더 제작 보스배(build_boss1.py) 원형판 가운데·윗면 */,TURRET_S=.125,bkind=i=>Fleet.bossKind(i,fleetRound),cannonBoss=(i=curBoat)=>['cannon','rocket','bigsub'].includes(bkind(i)),subBoss=(i=curBoat)=>bkind(i)==='bigsub';/* V1785 C: 보스 모양 = 칸마다 종류(라운드별 구성) */let curBoat=-1;
   function turretWorld(bw,k,aim){const [x,y,z]=BOSS_SPOTS[k],t=R.point(R.inverse(bw),aim);if(rocketBoss()){const a=performance.now()/1000*2.4+k*1.26;/* V1782 C 사용자: 회전판이 계속 돌면서 쏨(불꽃놀이) */return R.multiply(bw,R.transform({translation:[x,y,z],rotation:[0,Math.sin(a/2),0,Math.cos(a/2)],scale:[ROCKET_S,ROCKET_S,ROCKET_S]}));}const a=k===4?Math.PI/2/* 사용자: 한쪽 1개는 쏘지 않고 반대편(바깥)을 본다 */:Math.atan2(-(t[2]-z),t[0]-x);return R.multiply(bw,R.multiply(R.transform({translation:[x,y,z],rotation:[0,Math.sin(a/2),0,Math.cos(a/2)],scale:[TURRET_S,TURRET_S,TURRET_S]}),R.transform({translation:[.071,0,0]})));}
   async function thrownBossShip(index,asset,hull,turrets,turretScale){
    const model=await load(asset),bounds=R.bounds(model,R.instances(model));
    const scale=2/Math.max(...bounds.high.map((x,i)=>x-bounds.low[i]));
    const normalize=R.multiply(R.transform({scale:[scale,scale,scale]}),R.transform({translation:bounds.center.map(x=>-x)}));
    const parts=hull.map(p=>({...p,world:R.multiply(normalize,p.world)}));
    BOSS_SPOTS.forEach(([x,y,z],k)=>{
     const angle=k===4?Math.PI/2:-Math.PI/2;
     const pivot=R.transform({translation:[x,y,z],rotation:[0,Math.sin(angle/2),0,Math.cos(angle/2)],scale:[turretScale,turretScale,turretScale]});
     const turret=R.multiply(normalize,R.multiply(pivot,R.transform({translation:[.071,0,0]})));
     for(const p of turrets)parts.push({...p,world:R.multiply(turret,p.world)});
    });
    shipVariants[index]=parts;
    return bounds.high.map((x,i)=>(x-bounds.low[i])*scale/2);
   }
   await thrownBossShip(1,MG.PangCannonConfig.assets.bossCannon.hull,bossHull,bossTurret,TURRET_S);
   const blueHalf=await thrownBossShip(4,MG.PangCannonConfig.assets.bossCannon.neon,bossNeon,bossLauncher,ROCKET_S);
   const blueBodyHeight=blueHalf[1]*.55;
   coilFit[4]=R.multiply(R.transform({translation:[0,-blueHalf[1]+blueBodyHeight,0]}),R.transform({scale:[.8,blueBodyHeight*1.05,blueHalf[2]*1.05]}));
   const shipHitParts=shipVariants.map(parts=>parts.flatMap(({world,positionBounds,prim})=>{
    const geometry=shipGeometry.get(prim);
    if(!geometry||!positionBounds.min||!positionBounds.max)return [];
    const inverse=R.inverse(world);
    const marginScale=Math.max(...[0,1,2].map(i=>Math.hypot(inverse[i],inverse[i+4],inverse[i+8])));
    return [{inverse,min:positionBounds.min,max:positionBounds.max,marginScale,geometry}];
   }));

   const iceResponse=await fetch(MG.PangCannonConfig.assets.iceForeground,{signal:options.signal});if(!iceResponse.ok)throw Error('Ice foreground '+iceResponse.status);const beachTexture=(await makeTexture(await iceResponse.arrayBuffer(),'image/webp')).texture,screenQuad=mesh({positions:new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,-1,0,1,1,0,-1,1,0]),normals:new Float32Array(Array(6).fill([0,0,1]).flat())});
   const atmosphere=Object.fromEntries(Object.entries(FX.build()).map(([id,data])=>[id,mesh(data)]));
   const terrain=Object.fromEntries(Object.entries(MG.PangCannonEnvironment.build(A)).map(([id,data])=>[id,mesh(data)])),arena=A.layout();
   let cannonOrigin=null,bodyYaw=0,fleetRound=1,kickAt=-Infinity,kickAmount=.6;
   function kick(){
    kickAt=performance.now();
    kickAmount=[.35,.6,.95][Math.floor(Math.random()*3)];
   }
   function recoil(){
    const age=(performance.now()-kickAt)/1000;
    if(age<.06)return (age/.06)**2;
    return age<.4?((.4-age)/.34)**2:0;
   }
   const cannonStart=()=>M.anchor((canvas.width||540)/(canvas.height||960));
   const foregroundScale=point=>M.foregroundScale(M.camera((canvas.width||540)/(canvas.height||960)),point);
   function cannonPose(target,k=recoil(),drop=0,camera=currentCamera()){
    const origin=cannonOrigin||cannonStart(),size=foregroundScale(origin);
    const scaledRig={...rig,scale:rig.scale*size};
    let anchor=origin;
    if(k){
     const dx=target[0]-origin[0],dz=target[2]-origin[2],length=Math.hypot(dx,dz)||1;
     const distance=kickAmount*k*MG.PangCannonConfig.visual.playerCannonScale*size;
     anchor=[origin[0]-dx/length*distance,origin[1],origin[2]-dz/length*distance];
    }
    return {...M.cannonAimPose(scaledRig,target,anchor,bodyYaw,camera,drop),scale:scaledRig.scale};
   }
   function cannonDrop(state){
    if(!state?.trapped)return 0;
    const progress=Math.max(0,Math.min(1,(state.combatSeconds-state.trappedAt)/1.2));
    const origin=cannonOrigin||cannonStart();
    const depth=state.trappedByLargeShip ? .48*rig.height*rig.scale*foregroundScale(origin) : 3.2;
    return -depth*progress*progress;
   }
   function cannonChassis(pose,camera){
    const u=M.project(camera.vp,cannonOrigin||cannonStart())[0];
    const edge=(u-.5)*2;
    const t=Math.max(0,Math.min(1,(Math.abs(edge)-.12)/.48));
    if(!t)return pose.body;
    // Keep the turret seated at its pivot while the inner wheels lean down toward screen center.
    const angle=Math.sign(edge)*(Math.PI/18)*t*t*(3-2*t),s=Math.sin(angle/2);
    const rotation=[camera.view[2]*s,camera.view[6]*s,camera.view[10]*s,Math.cos(angle/2)];
    const tilt=R.multiply(R.transform({translation:pose.pivot,rotation}),
     R.transform({translation:pose.pivot.map(v=>-v)}));
    return R.multiply(tilt,pose.body);
   }
   function muzzleForShot(target,state){
    const pose=cannonPose(target,0,cannonDrop(state));
    return P.add(pose.muzzle,pose.mountOffset);
   }
   const barrelAxis=P.unit(P.sub(rig.muzzle,rig.pivot));
   const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
   function steer(pos,heading){if(!pos){bodyYaw=0;return;}if(!Number.isFinite(heading))return;const diff=wrap(heading-bodyYaw);bodyYaw=wrap(bodyYaw+Math.max(-.2,Math.min(.2,diff)));}
   function surfaceRotation(actor,q){const n=A.normalAt(actor.pos[0],actor.pos[2]),len=Math.hypot(n[2],-n[0],1+n[1]),a=[n[2]/len,0,-n[0]/len,(1+n[1])/len];return[a[3]*q[0]+a[0]*q[3]+a[1]*q[2]-a[2]*q[1],a[3]*q[1]-a[0]*q[2]+a[1]*q[3]+a[2]*q[0],a[3]*q[2]+a[0]*q[1]-a[1]*q[0]+a[2]*q[3],a[3]*q[3]-a[0]*q[0]-a[1]*q[1]-a[2]*q[2]];}
   const shadowData={positions:[],normals:[],colors:[]};for(let i=0;i<48;i++){for(const [r,a,alpha]of [[0,0,1],[1,i*Math.PI/24,0],[1,(i+1)*Math.PI/24,0]]){shadowData.positions.push(Math.cos(a)*r,0,Math.sin(a)*r);shadowData.normals.push(0,1,0);shadowData.colors.push(1,1,1,alpha);}}const shadowMesh=mesh({positions:new Float32Array(shadowData.positions),normals:new Float32Array(shadowData.normals),colors:new Float32Array(shadowData.colors)});
   const ringData={positions:[],normals:[],colors:[]};for(let i=0;i<48;i++){const a0=i*Math.PI/24,a1=(i+1)*Math.PI/24;for(const [r0,r1,al0,al1]of [[.72,.88,0,1],[.88,1,1,0]])for(const [r,a,al]of [[r0,a0,al0],[r1,a0,al1],[r1,a1,al1],[r0,a0,al0],[r1,a1,al1],[r0,a1,al0]]){ringData.positions.push(Math.cos(a)*r,0,Math.sin(a)*r);ringData.normals.push(0,1,0);ringData.colors.push(1,1,1,al);}}const ringMesh=mesh({positions:new Float32Array(ringData.positions),normals:new Float32Array(ringData.normals),colors:new Float32Array(ringData.colors)});
   // V1759 C: gentle wake rings under each boat; stronger and trailing behind while it sails in, turns or sails out.
   function wake(b,time){gl.depthMask(false);for(let k=0;k<3;k++){const a=(time*.45+k/3+b.index*.37)%1,len=b.scale,r=len*(.55+a*1.5),alpha=(1-a)*(.25+.55*b.move);draw(ringMesh,R.transform({translation:[b.x,b.waterY+.03,b.z+b.dir*a*len*1.3],scale:[r,1,r*.55]}),[1,1,1,alpha]);}gl.depthMask(true);}
   function shadow(x,z,r,alpha=.32){gl.depthMask(false);draw(shadowMesh,R.transform({translation:[x,A.heightAt(x,z)+.04,z],rotation:surfaceRotation({pos:[x,0,z]},[0,0,0,1]),scale:[r,1,r*.65]}),[.035,.09,.18,alpha]);gl.depthMask(true);}
   /* V2208 C 사용자: 캐논 그림자 = 원 금지, 캐논 모양 그대로 해 반대쪽 바닥에 눕힌 실제 그림자(광장처럼). 해가 움직이면 방향·길이 따라감 */
   function sunFlatten(sun,g){const sy=Math.max(sun[1],.3),m=new Float32Array(16);m[0]=1;m[10]=1;m[15]=1;m[4]=-sun[0]/sy;m[5]=.001;m[6]=-sun[2]/sy;m[12]=sun[0]/sy*g;m[13]=g*.999+.012;m[14]=sun[2]/sy*g;return m;}
   function incomingShadow(p,krakenFight){
    const [x,y,z]=p.pos,edge=MG.PangCannonConfig.rules.holeIceFrontZ;
    const size=p.visualRadius||p.radius;
    if(p.kind==='ship'&&z<edge+6){
     const proximity=Math.max(0,Math.min(1,(edge+6-z)/14));
     shadow(x,Math.max(z,-1),size*(1.6-.5*proximity),.12+.38*proximity);
    }else if(krakenFight&&z<edge&&p.age>=p.launchSeconds){
     const height=Math.max(0,y);
     const proximity=Math.max(0,1-height/20);
     const edgeFade=Math.min(1,(edge-z)/3);
     const alpha=(.24+.38*proximity)*edgeFade;
     if(alpha>0)shadow(x,z,Math.max(.38,size*(.75+.35*(1-proximity))),alpha);
    }
   }
   function environment(state,time){const theme=Themes.forRound(state?.round||1),index=Themes.themes.indexOf(theme);gl.uniform1i(U.sceneTheme,index);for(const [key,value]of Object.entries({groundTint:theme.ground,rockTint:theme.rock,bankTint:theme.bank,capTint:theme.cap,skyTint:theme.sky,farTint:theme.far}))gl.uniform3fv(U[key],value);gl.uniform1f(U.sceneTime,state?.combatSeconds??time);if(index===0){gl.depthMask(false);gl.disable(gl.DEPTH_TEST);draw(screenQuad,R.identity(),[1,1,1,1],null,beachTexture,0,4);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);draw(terrain.ground,R.identity(),[1,1,1,1],null,beachTexture,0,5);}else{draw(atmosphere.sky,R.identity(),[1,1,1,1],null,null,0,3);draw(terrain.groundFlat,R.identity(),[1,1,1,1],null,null,1);draw(terrain.decor,R.identity(),[1,1,1,1],null,null,4);draw(atmosphere.far,R.identity(),[1,1,1,1],null,null,0,1);}for(const o of state?.obstacles||arena.rocks){shadow(o.pos[0]+.35,o.pos[2]+.25,o.half[0]*1.1,.22);const world=R.transform({translation:[o.pos[0],o.pos[1]+o.half[1],o.pos[2]],scale:o.half});draw(terrain.rock,world,[1,1,1,1],null,null,2);if(index===1||index===5)draw(terrain.cap,world,[1,1,1,1],null,null,3);}if(index===1||index===2||index===3||index===7)draw(atmosphere.weather,R.identity(),[1,1,1,index===7?.28:.6],null,null,0,2);

    if(index===3)for(let i=0;i<6;i++){const x=(i%2?1:-1)*23,z=18+i*12,pulse=.7+.3*Math.sin(time*.9+i);draw(cube,R.transform({translation:[x,3,z],rotation:[0,0,Math.sin(.16),Math.cos(.16)],scale:[1.1,6.5,1.1]}),[.11*pulse,.45*pulse,.65*pulse,1]);}
   }
   // V1782 C 사용자: 보스 미사일이 솟을 때 불꽃놀이 불티 꼬리(노랑·분홍·하늘·흰색이 반짝이며 흩어짐).
   const SPARK=[[1.4,1.15,.35,1],[1.4,.5,.9,1],[.5,1.1,1.4,1],[1.4,1.4,1.3,1]];
   function sparks(p,time){const d=P.sub(p.pos,p.previous),l=Math.hypot(...d)||1,r=Math.max((p.visualRadius||p.radius)*.22,.3);for(let j=1;j<=16;j++){const h=Math.sin((p.id||0)*12.9+j*78.2)*43758.5,f=h-Math.floor(h),back=j*r*1.8,spread=r*(1+j*.55),tw=.5+.5*Math.sin(time*40+j*2.1);const s=r*(1-j/18)*(.5+.7*tw);draw(sphere,R.transform({translation:[p.pos[0]-d[0]/l*back+(f-.5)*spread,p.pos[1]-d[1]/l*back+Math.sin(j*3.7+time*6)*.5*spread,p.pos[2]-d[2]/l*back+Math.cos(j*5.1)*.5*spread],scale:[s,s,s]}),SPARK[j%4],null,null,0,9);}}
   function particle(pos,r,color){draw(sphere,R.transform({translation:pos,scale:[r,r,r]}),color);}
   let eventState=null,eventSerial=0;const effects=[],siloFired={};/* V1784 C 사용자: 잠수함이 쏘면 그 갑판 미사일이 날아감 → 3초 비었다가 0.6초에 걸쳐 발사관에서 올라옴(재장전) */
   function combatEffects(state,time){if(!state)return;if(eventState!==state){eventState=state;eventSerial=0;effects.length=0;for(const k in siloFired)delete siloFired[k];for(const k in bossHitAt)delete bossHitAt[k];}for(const e of state.events||[]){if(e.serial<=eventSerial)continue;eventSerial=e.serial;if(e.type==='boatSunk')addDriftingWreckage(e,state,time);if((e.type==='intercept'&&e.kind==='ship')||e.type==='shipCrash')effects.push({kind:'debris',v:e.variant??0,pos:[...e.pos],r:e.r||1,seed:e.serial,start:time,until:time+2.6});if(e.type==='shotMiss'&&e.pos&&e.pos[1]<-.05)effects.push({kind:'waterSplash',pos:[e.pos[0],-.12,e.pos[2]],start:time,until:time+.85});if((e.type==='boatHit'||e.type==='boatSunk')&&(Fleet.isBoss(e.boat)||Fleet.isMid(e.boat)||/sub$|kraken/.test(bkind(e.boat)||'')))bossHitAt[e.boat]=state.fleetSeconds;if(e.type==='enemyFire'){curBoat=e.boat;if(bkind(e.boat)==='kraken')krThrow[krLeg(state.fleetSeconds)]=state.fleetSeconds;}if(e.type==='enemyFire'&&(Fleet.isMid(e.boat)||/sub$/.test(bkind(e.boat)||''))){/* 쏜 갑판 미사일 = 포구에서 가장 가까운 발사관 */const lo=R.point(R.inverse(Fleet.sample(e.boat,state.fleetSeconds,fleetRound).world),e.origin),tips=Fleet.isMid(e.boat)||bkind(e.boat)==='midsub'?MID_TIPS:SUB_HATCH;let k=0;tips.forEach((t,j)=>{if(Math.abs(t[0]-lo[0])<Math.abs(tips[k][0]-lo[0]))k=j;});siloFired[e.boat+':'+k]=state.fleetSeconds;}if(e.type==='enemyFire'&&((Fleet.isBoss(e.boat)&&cannonBoss())||Fleet.isMid(e.boat)))effects.push({kind:'bfire',pos:e.origin,until:time+.6,start:time,size:Fleet.sample(e.boat,state.fleetSeconds,fleetRound).scale*.055});if(e.type==='kill'||e.type==='intercept'||e.type==='bossKilled'||e.type==='shipHit'){const shot=state.enemyShots.find(p=>p.id===e.id),pos=e.pos||shot?.pos;if(pos)effects.push({kind:'hit',pos:[pos[0],pos[1],pos[2]],until:time+.3,start:time});}}for(let i=effects.length-1;i>=0;i--){const e=effects[i],age=time-e.start;if(time>e.until){effects.splice(i,1);continue;}if(e.kind==='waterSplash'){const k=Math.max(0,Math.min(1,age/.85)),fade=1-k,r=Math.max(.45,Math.min(5,8*(1-e.pos[2]/100)));gl.depthMask(false);draw(ringMesh,R.transform({translation:e.pos,scale:[r*(.55+1.1*k),1,r*(.3+.6*k)]}),[.82,.96,1,.74*fade]);for(let j=0;j<6;j++){const a=j*Math.PI/3+.17,spread=r*(.18+.34*k),rise=.3+.65*Math.sin(k*Math.PI),pos=[e.pos[0]+Math.cos(a)*spread,-.12+rise,e.pos[2]+Math.sin(a)*spread*.55];particle(pos,.12*fade,[.76,.92,1,.72*fade]);}gl.depthMask(true);continue;}if(e.kind==='debris'){
    if(age<.1){flash(1-age/.1);}
    if(e.v===4){if(age<.1)projectile('ship',e.pos,e.r,time,{variant:4});}
    else debris(e,time);
    flash(0);
    continue;
   }if(e.kind==='bfire'){/* V1782 C: 보스 대포 발사 = 포구에 기존 불꽃·연기 그림(정면 판) */gl.depthMask(false);for(const [frames,fps,col,k,asp]of [[mzTex.smoke,7,[.42,.4,.4,.7],1.3,218/512],[mzTex.flash,18,[1.43,1.43,1.43,.85],1,232/512]]){const fi=Math.floor(age*fps);if(fi>=frames.length)continue;const m=new Float32Array(flagBase);m[12]=e.pos[0];m[13]=e.pos[1];m[14]=e.pos[2];const s=e.size*k*2;/* 그림은 오른쪽을 향함 → 90° 돌려 위로(포탄이 솟는 쪽), 불꽃 뿌리가 포구에 오게 */draw(quad,R.multiply(m,R.multiply(R.transform({translation:[0,s*.48,0],rotation:[0,0,Math.SQRT1_2,Math.SQRT1_2]}),R.transform({scale:[s,s*asp,1]}))),col,null,frames[fi]);}gl.depthMask(true);continue;}for(let k=0;k<6;k++){const a=k*Math.PI/3;particle([e.pos[0]+Math.cos(a)*age*3,e.pos[1]+age*2,e.pos[2]+Math.sin(a)*age*3],.08*(1-age/.3),k%2?[.8,.9,1,1]:[1,.8,.3,1]);}}}
   function rocketHeading(p){const dx=p.pos[0]-p.previous[0],dy=p.pos[1]-p.previous[1],l=Math.hypot(dx,dy);if(l<1e-6)return null;const x=dx/l,w=1+dy/l,n=Math.hypot(x,w);return n<1e-6?[1,0,0,0]:[0,0,-x/n,w/n];}
   function shipRotation(time){
    const pitch=.06,spin=time*.8;
    return [Math.sin(pitch)*Math.cos(spin),Math.cos(pitch)*Math.sin(spin),-Math.sin(pitch)*Math.sin(spin),Math.cos(pitch)*Math.cos(spin)];
   }
   function hitFlyingShip(ship,a,b,radius,time,from=ship.pos,to=ship.pos){
    const size=ship.visualRadius||ship.radius;
    if(!(size>0))return null;
    const inverse=R.inverse(R.transform({rotation:shipRotation(time),scale:[size,size,size]}));
    const start=R.point(inverse,P.sub(a,from)),end=R.point(inverse,P.sub(b,to)),margin=radius/size;
    let first=null;
    for(const part of shipHitParts[ship.variant??0]){
     const localA=R.point(part.inverse,start),localB=R.point(part.inverse,end);
     const localRadius=margin*part.marginScale;
     const broad=P.box(localA,localB,part.min,part.max,localRadius);
     if(broad===null||(first!==null&&broad>=first))continue;
     const geometry=part.geometry;
     geometry.collider??=P.meshCollider(geometry.positions,geometry.indices);
     const t=P.hitMesh(geometry.collider,localA,localB,localRadius);
     if(t!==null&&(first===null||t<first))first=t;
    }
    return first;
   }
   function projectile(kind,pos,radius,time,flight=null,hitAge=Infinity){if(kind==='player'){const a=time*9,clearance=Math.min(1,(flight?.age??.025)/.025),launchScale=MG.PangCannonConfig.visual.playerProjectileLaunchScale,scale=radius*(launchScale+(1-launchScale)*clearance),world=R.transform({translation:pos,rotation:[Math.sin(a/2),0,0,Math.cos(a/2)],scale:[scale,scale,scale]});for(const p of ballParts)draw(p.mesh,R.multiply(world,p.world),p.color,null,p.texture);return;}const parts=kind==='ship'?shipVariants[flight?.variant??0]:weaponParts[kind];if(!parts)return;const spin=flight?time*(kind==='rocket'?.5:1.6):0,angle=kind==='rocket'&&flight?(flight.age<flight.launchSeconds?-.35:Math.PI+.2):.12,heading=kind==='rocket'&&flight&&flight.age>=flight.launchSeconds&&flight.previous?rocketHeading(flight):null,world=R.transform({translation:pos,rotation:flight?.rot/* V1792 C: 크라켄이 쥔 배 = 고리 축 방향 고정 */||heading||(kind==='ship'?shipRotation(time):[Math.sin(angle/2)*Math.cos(spin/2),Math.cos(angle/2)*Math.sin(spin/2),-Math.sin(angle/2)*Math.sin(spin/2),Math.cos(angle/2)*Math.cos(spin/2)]),scale:kind==='rocket'?[radius*1.1,radius*1.1,radius*1.1]:[radius,radius,radius]});const flashing=kind==='ship'&&hitAge>=0&&hitAge<.1;if(flashing)flash(1-hitAge/.1);
    if(kind==='bomb'){
     const camera=M.camera((canvas.width||540)/(canvas.height||960)),u=M.project(camera.vp,pos)[0];
     gl.uniform2f(U.bombEdge,2*u-1,.032*M.edgeWeight(u));
    }
    // Keep Kraken ships in front of overlapping tentacles, with depth testing within each model.
    const krakenShip=kind==='ship';
    if(krakenShip)gl.depthRange(0,.92);
    for(const p of parts){let local=p.world;if(kind==='rocket'&&/flame/i.test(p.materialName)){const pulse=.88+.18*Math.sin(time*31)+.08*Math.sin(time*47);local=R.multiply(R.transform({translation:[0,-.6,0]}),R.multiply(R.transform({scale:[1,pulse,1]}),R.multiply(R.transform({translation:[0,.6,0]}),local)));}const variant=flight?.variant??0;
    const moss=kind==='ship'&&!submarineSurface(variant)&&(variant===0||p.materialName==='boss_hull');
    const role=moss?(variant===0?9:variant===4?10:8):/flame/i.test(p.materialName)?0:7;
    const originalWeaponColor=kind==='ship'&&/(?:sub_msl|missile|rocket)/i.test(p.materialName||'');draw(p.mesh,R.multiply(world,local),p.color,null,p.texture,role,p.materialName==='boss_flag'?20:kind==='ship'&&!originalWeaponColor?submarineSurface(variant):0,moss?p.world:null);}
    if(krakenShip)gl.depthRange(0,1);
    if(kind==='bomb')gl.uniform2f(U.bombEdge,0,0);
    if(flashing)flash(0);
   }
   const handNode=mole.json.nodes.findIndex(n=>n.name==='Hand.R');
   /* V2252 C 사용자: fps — 가만히 있는 선원은 머리 모양·시각이 같으면 동작이 똑같음 → 한 번 계산해 여러 배가 나눠 씀(뼈 행렬 palette 도 같이). 던지는 선원은 따로 계산 */
   const idleShare=new Map();let idleShareTime=null;
   function throwPose(index,time,age=null,after=false){const style=['mohawk','spiky','curly','forelock','bald'][index%5],clip=age===null?'Idle':Throw.clip,t=age===null?time:after?Math.min(Throw.duration,Throw.release+age):Math.min(Throw.release,age);let worlds,shared=null;if(age===null){if(idleShareTime!==time){idleShare.clear();idleShareTime=time;}shared=idleShare.get(style);if(!shared){shared={worlds:AP.pose(runtime,clip,t,true,AP.face(runtime),time,style),palettes:new Map()};idleShare.set(style,shared);}worlds=shared.worlds;}else worlds=AP.pose(runtime,clip,t,false,AP.face(runtime),time,style);const placement=Fleet.sample(index,time,fleetRound).mole;return{style,worlds,placement,sharedPalettes:shared?.palettes,origin:R.point(R.multiply(placement,worlds[handNode]),[0,.1,0])};}
   function throwOrigin(index,time,age){curBoat=index;if(bkind(index)==='kraken')return krakenTip(index,time);if(Fleet.isMid(index)||bkind(index)==='midsub')return R.point(Fleet.sample(index,time,fleetRound).world,MID_TIPS[Math.floor((((time-age)*5.3)%2+2)%2)]);if(Fleet.isBoss(index)&&subBoss())return R.point(Fleet.sample(index,time,fleetRound).world,SUB_HATCH[Math.floor((((time-age)*7.3)%4+4)%4)]);if(Fleet.isBoss(index)&&cannonBoss()){const k=Math.floor((((time-age)*3.7)%4+4)%4);return R.point(turretWorld(Fleet.sample(index,time,fleetRound).world,k,cannonOrigin||cannonStart()),rocketBoss()?TUBES[Math.floor((((time-age)*9.1)%3+3)%3)]:[.5,.55,0]);}return throwPose(index,time,age).origin;}
   // V1763 C: war smoke columns live in the 3D scene on the horizon (behind every boat): each fades in at a random spot, rises, fades out and reappears elsewhere.
   const COL_LIFE=11,COL_N=3,colHash=n=>{const s=Math.sin(n*91.7+17.3)*43758.5453;return s-Math.floor(s);};
   function smokeColumns(time,camera){const bb=R.inverse(camera.view);gl.depthMask(false);for(let k=0;k<COL_N;k++){const t=time+k*COL_LIFE/COL_N,n=Math.floor(t/COL_LIFE),f=t/COL_LIFE-n,alpha=.35*Math.min(1,f/.15,(1-f)/.25)/* V2203 C 사용자: 투명도 30% 더(.5→.35) */,x=(colHash(k*13+n)-.5)*230,size=26+colHash(k*7+n*3)**1.3*62,flip=colHash(k*5+n*11)<.5?-1:1/* V2203 C 사용자: 연기 휘는 방향 좌우 둘 다 */,m=new Float32Array(bb),lift=size*(.5-.018)-.43;m[12]=x+bb[4]*lift;m[13]=-.18+bb[5]*lift;m[14]=355+bb[6]*lift;draw(quad,R.multiply(m,R.transform({scale:[flip*size*.573,size,size]})),[1.1,1.13,1.2,Math.max(0,alpha)],null,columnTextures[(Math.floor(time*2.5)+k*2)%columnTextures.length]);}gl.depthMask(true);} /* V1779 C 사용자: 먼 곳 = 흐리게(알파 .78→.5, 하늘색 쪽으로 밝게), 그림 바뀜 6→2.5장/초 */
   // V1765 C: fortress wall drawn in screen space inside the 3D pass, without depth, so boats, weapons and the cannon always draw in front of it.
   const IDENT=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
   function shoreSun(time){
    const angle=time*Math.PI/100;
    return P.unit([.73+.34*Math.sin(angle),.76+.22*Math.cos(angle),.18+.26*Math.sin(angle+.65)]);
   }
   function iceWall(camera,w,h,time,sun){const {height:hn,top}=M.fortressFrame(camera),px=(x,y)=>[-1.02+2.04*x/1170,1-2*top-2*hn*y/279];gl.uniformMatrix4fv(U.vp,false,IDENT);gl.disable(gl.DEPTH_TEST);gl.depthMask(false);
    /* V2208 C 사용자: 원 그림자 금지 → 성곽 그림 모양 그대로 바닥에 드리운 실제 그림자. 해가 낮을수록 길고, 해의 좌우 위치 반대쪽으로 기울어짐 */
    const ratio=Math.hypot(sun[0],sun[2])/Math.max(sun[1],.3),len=2*hn*(.1+.28*ratio),base=1-2*(top+hn),lean=-sun[0]/Math.max(sun[1],.3)*2*hn*h/w*.45;
    const wallShadow=R.transform({translation:[0,base-len/2,0],scale:[2.04+2*Math.abs(lean),-len,1]});/* V2209 C 사용자 '성곽 왼쪽 아래 흰 줄' = 기운 만큼 끝이 화면 가장자리에 못 닿던 빈틈 → 기운 만큼 넓힘 */wallShadow[4]=lean;wallShadow[12]+=lean*.5;
    /* V2212 C 시험: 그림자 끔에도 휴대폰 흰 줄 그대로(사용자) → 그림자는 원인 아님, 되살림 */draw(quad,wallShadow,[.2,.3,.48,.15],null,wallTexture,0,21);/* V2210 C 사용자: 그림자 50% 더 투명하게 */
    /* V2206 C 사용자: 성곽이 그림처럼 보임 → 해 높이에 따라 밝기·색 온도가 바뀌게(낮은 해 = 따뜻하고 어둡게) */const sunK=Math.max(0,Math.min(1,(sun[1]-.4)/.35))/* 해 높이 범위 .4~.75 → 0~1 */;draw(quad,R.transform({translation:[0,1-2*(top+hn/2),0],scale:[2.04,2*hn,1]}),[1.43*(.86+.14*sunK)*(1.04-.04*sunK),1.43*(.86+.14*sunK),1.43*(.86+.14*sunK)*(.94+.06*sunK),1],null,wallTexture);
    // V1765 C: wall flags flap in a left-to-right wind (cloth only; the baked poles stay).
    for(const [left,k]of [[79,0],[1086,3]]){const fw=72,fh=72*145/256,c=px(left+fw/2,6.5+fh/2);draw(quad,R.transform({translation:[c[0],c[1],0],scale:[2.04*fw/1170,2*hn*fh/279,1]}),[1.43,1.43,1.43,1],null,wallFlagTextures[(Math.floor(time*10)+k)%wallFlagTextures.length],0,12);}gl.depthMask(true);gl.enable(gl.DEPTH_TEST);gl.uniformMatrix4fv(U.vp,false,camera.vp);}
   /* V2271 C 사용자: 진형의 대장 두더지 = 네온 스네이크 보스 모자만 씌움(두더지·배는 그대로). [모자 번호, 배 번호] */
   const BOSS_HATS={fireship:[0,1],wolfpack:[1,7],cheomja:[2,10],snake:[3,0],ram:[4,2],fish:[5,0],flank:[6,3],crane:[7,13]};let hatMeshes=null;
   (async()=>{
    const r=await fetch('assets/pang-cannon/boss-hats-v2271.bin',{signal:options.signal,headers:{'X-Mole-Asset-Preparation':'1'}});if(!r.ok)throw Error('Boss hats '+r.status);
    const b=await r.arrayBuffer(),size=new DataView(b).getUint32(0,true),base=4+size,meta=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,size)));if(disposed)return;
    // 네온 두더지 머리(가장 넓은 곳·꼭대기) → 팡팡캐논 두더지 머리로 크기 맞춤
    const head=moleParts.find(p=>mole.json.materials[p.primitive.material].name==='Head smooth tone'),q=R.accessor(mole,head.primitive.attributes.POSITION);let wide=0,top=0;for(let i=0;i<q.length;i+=3){if(q[i]>q[wide])wide=i;if(q[i+1]>q[top+1])top=i;}
    const sx=q[wide]/.28066,sy=(q[top+1]-q[wide+1])/.29773,skin=runtime.skins[mole.json.nodes[head.node].skin],k=skin.joints.findIndex(j=>mole.json.nodes[j].name==='Head');
    const fit=R.multiply(skin.inverseBind.subarray(k*16,k*16+16),R.transform({translation:[0,q[wide+1]-(.65834-.01)*sy,q[wide+2]-(.03498-.025)*sx],scale:[sx,sy,sx]}));
    hatMeshes={joint:skin.joints[k],fit,list:meta.map(h=>mesh({positions:Float32Array.from(new Int16Array(b,base+h.p,h.n),v=>v/8192),normals:Float32Array.from(new Int8Array(b,base+h.q,h.n),v=>v/127),colors:Float32Array.from(new Uint8Array(b,base+h.c,h.n),v=>(v/255)**2),colorWidth:3,indices:Uint32Array.from(new Uint16Array(b,base+h.x,h.m))}))};
   })().catch(e=>{if(e.name!=='AbortError')console.warn('Cannon boss hats unavailable',e);});
   function bossHat(i){const T=Fleet.state.tactic,h=T&&Fleet.isTactic(i)&&BOSS_HATS[T.kind];return h&&i-Fleet.tac0===h[1]?hatMeshes?.list[h[0]]:null;}
   function drawCrew(pose,place,palettes,variant,hat=null){
    const camouflaged=variant===3;
    for(const part of moleParts){
     if(part.style&&(hat||part.style!==pose.style))continue;
     if(!palettes.has(part.node))palettes.set(part.node,R.palette(runtime,pose.worlds,part.node));
     const tint=part.crewColors[camouflaged?1:variant];
     if(outlinePass)gl.uniform1i(U.crewInk,MG.MoleOutline.skipMesh(mole.json.materials[part.primitive.material]?.name||'',mole.json.nodes[part.node].name||'')?2:1);
     draw(part.mesh,R.multiply(place,pose.worlds[part.node]),tint||part.color,
      palettes.get(part.node),null,camouflaged&&tint?11:0);
    }
    if(hat){if(outlinePass)gl.uniform1i(U.crewInk,1);draw(hat,R.multiply(place,R.multiply(pose.worlds[hatMeshes.joint],hatMeshes.fit)),[1,1,1,1]);}
    if(outlinePass)gl.uniform1i(U.crewInk,0);
   }
   function bossWaterShadow(boat,alpha,kraken=false){
    if(alpha<=0)return;
    const yaw=boat.yaw||0,scale=boat.scale;
    const world=R.transform({
     translation:[boat.x,Math.max(.04,boat.waterY+.03),boat.z],
     rotation:[0,Math.sin(yaw/2),0,Math.cos(yaw/2)],
     scale:[scale*(kraken?.84:.76),1,scale*(kraken?.53:.42)]
    });
    gl.depthMask(false);
    draw(shadowMesh,world,[.013,.04,.09,alpha]);
    gl.depthMask(true);
   }
   function foam(b,st){gl.depthMask(false);for(let k=0;k<2;k++){const a=Math.min(1,st*1.5)*(1-st/3.2),r=b.scale*(.35+st*.45+k*.25);draw(ringMesh,R.transform({translation:[b.x,b.waterY+.03,b.z],scale:[r,1,r*.55]}),[1,1,1,.6*a]);}gl.depthMask(true);}
   const poseCache=[];let frameNo=0,flagBase=null,nightG=0;const glow=on=>gl.uniform1f(U.nightGlow,on?nightG:0);/* V1788 C 사용자: 보스(라운드 보스배·잠수함·중간보스·크라켄) 맞으면 .3초 하얗게 번쩍 */const bossHitAt={},flash=v=>gl.uniform1f(U.hitFlash,v),hitFx=(i,time)=>{const d=time-(bossHitAt[i]??-9);return d>=0&&d<.3?.75*(1-d/.3):0;};
   // V1782 C 사용자: 2라운드 보름달 = 3D 화면 안(별 앞, 연기 뒤), 크기 절반(지름 23px). 자리 = 예전 CSS 달 가운데(오른쪽 14%, 수평선 높이 .35).
   function moon(camera,w,h){if(!MG.PangCannonNightFx)return;const r=w/Math.max(1,canvasRect().width),d=23*r,S=d*3,cx=.86*w-23*r,cy=camera.beach.horizon/camera.beach.height*.35*h+23*r;gl.uniformMatrix4fv(U.vp,false,IDENT);gl.disable(gl.DEPTH_TEST);gl.depthMask(false);draw(quad,new Float32Array([2/w*S,0,0,0,0,2/h*S,0,0,0,0,1,0,2/w*cx-1,1-2/h*cy,0,1]),[1,1,1,1],null,null,0,7);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);gl.uniformMatrix4fv(U.vp,false,camera.vp);}
   function wallSearchlights(camera){
    gl.uniformMatrix4fv(U.vp,false,IDENT);
    gl.disable(gl.DEPTH_TEST);gl.depthMask(false);
    // Match the background shader's per-channel screen blend over the wreckage.
    gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_COLOR,gl.ZERO,gl.ONE);
    draw(screenQuad,IDENT,[1,1,1,1],null,null,0,19);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(true);gl.enable(gl.DEPTH_TEST);
    gl.uniformMatrix4fv(U.vp,false,camera.vp);
   }
   function roarExpression(wave,time){
    if(!wave)return {raise:0,shout:0};
    const age=wave.startAt==null?0:time-wave.startAt;
    const raise=ez(cl((time-wave.warnedAt)/.55))*(1-ez(cl((age-.14)/.68)));
    const shout=wave.startAt!=null&&age>=0&&age<.35?Math.sin(Math.PI*age/.35):0;
    return {raise,shout};
   }
   function setSeaPressure(state,camera){
    const wave=state?.krakenWave;
    const {seaSeconds,fadeSeconds}=MG.PangCannonConfig.krakenWave;
    const age=wave?.startAt==null?Infinity:state.combatSeconds-wave.startAt;
    if(age>=seaSeconds+fadeSeconds+.22){
     if(roarSource)gl.uniform4f(U.roarTiming,0,0,0,0);
     roarSource=null;
     return;
    }
    if(roarSource?.wave!==wave){
     const {raw,world}=krRoot(Fleet.boss,state.fleetSeconds,state.round);
     const {raise,shout}=roarExpression(wave,state.combatSeconds);
     const dive=raw.dive*(1-.91*raise);
     const head=R.multiply(world,R.transform({translation:[0,-2.4*dive,0]}));
     roarSource={wave,point:R.point(head,posedMouth(raise,shout)),below:R.point(head,mouthBelow)};
    }
    const [u,v]=M.project(camera.vp,roarSource.point),[,below]=M.project(camera.vp,roarSource.below);
    const wall=M.fortressFrame(camera);
    gl.uniform3f(U.roarView,u,v,wall.top+.55*wall.height);
    gl.uniform4f(U.roarTiming,age,seaSeconds,fadeSeconds,below);
   }
   function muzzleFx(barrelWorld,camera,w,h,age){
    const flashDuration=.08,smokeStart=.045,smokeEnd=.17;
    if(age>=smokeEnd)return;
    const projectCannon=point=>M.project(camera.vp,R.point(barrelWorld,point));
    const mouth=projectCannon([0,1.34,0]);
    const pivot=projectCannon([0,0,0]);
    const lip=projectCannon([rig.boreRadius,1.34,0]);
    const angle=Math.atan2((mouth[1]-pivot[1])*h,(mouth[0]-pivot[0])*w);
    const dx=Math.cos(angle),dy=Math.sin(angle);
    const diameter=Math.max(3,2*Math.hypot((lip[0]-mouth[0])*w,(lip[1]-mouth[1])*h));
    function drawLayer(width,height,lead,color,texture=null,surface=0){
     const x=mouth[0]*w+dx*lead,y=mouth[1]*h+dy*lead;
     const world=new Float32Array([2*width*dx/w,-2*width*dy/h,0,0,2*height*dy/w,2*height*dx/h,0,0,0,0,1,0,2*x/w-1,1-2*y/h,0,1]);
     draw(quad,world,color,null,texture,0,surface);
    }
    gl.uniformMatrix4fv(U.vp,false,IDENT);
    gl.disable(gl.DEPTH_TEST);gl.depthMask(false);
    if(age>=smokeStart){
     const progress=(age-smokeStart)/(smokeEnd-smokeStart);
     const width=diameter*(1.6+.55*progress);
     const height=diameter*(1.05+.45*progress);
     const opacity=.32*Math.min(1,progress*5)*(1-progress);
     drawLayer(width,height,width*.47,[.8,.83,.86,opacity],mzTex.smoke[Math.floor(progress*mzTex.smoke.length)]);
    }
    if(age<flashDuration){
     const progress=age/flashDuration;
     const opacity=1-Math.max(0,age-.025)/(flashDuration-.025);
     const width=diameter*(2.1+.6*progress);
     drawLayer(width,diameter*(1.45+.4*progress),width*.37,[1,1,1,opacity],null,11);
    }
    gl.depthMask(true);gl.enable(gl.DEPTH_TEST);
    gl.uniformMatrix4fv(U.vp,false,camera.vp);
   }
   const weatherShapes=[];
   const submarineLanterns=new Map();
   // Flagpole caps on the large and small submarine hull meshes, in model coordinates.
   const bigSubFlagpole=[-.11,.606,0],midSubFlagpole=[.03,.607,0];
   function placeSubmarineLantern(index,boat,camera,flagpole){
    const tip=R.point(boat.world,flagpole);
    if(tip[1]<=boat.waterY)return;
    const [u,v]=M.project(camera.vp,tip);
    const [edge]=M.project(camera.vp,[tip[0]+boat.scale*.5,tip[1],tip[2]]);
    if(Number.isFinite(u)&&Number.isFinite(v)&&Number.isFinite(edge)){
     submarineLanterns.set(index,{u,v,width:Math.abs(edge-u)});
    }
   }
   const weatherPartBounds=new WeakMap();
   const cannonWeatherBody=R.bounds(cannon,R.instances(cannon).filter(part=>!rig.barrelNames.has(part.name)));
   const cannonWeatherBarrel=R.bounds(cannon,R.instances(cannon).filter(part=>rig.barrelNames.has(part.name)));
   function weatherBoxFor(parts){
    let box=weatherPartBounds.get(parts);
    if(box)return box;
    box={low:[Infinity,Infinity,Infinity],high:[-Infinity,-Infinity,-Infinity]};
    for(const part of parts){
     const bounds=part.positionBounds;
     if(!bounds?.min||!bounds?.max||/flag|missile|sub_msl|rocket/i.test(part.materialName))continue;
     for(let bits=0;bits<8;bits++){
      const p=R.point(part.world,bounds.min.map((v,i)=>bits&(1<<i)?bounds.max[i]:v));
      for(let k=0;k<3;k++){box.low[k]=Math.min(box.low[k],p[k]);box.high[k]=Math.max(box.high[k],p[k]);}
     }
    }
    weatherPartBounds.set(parts,box);
    return box;
   }
   function addWeatherShape(camera,world,box){
    if(!Number.isFinite(box.low[0]))return;
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    for(let bits=0;bits<8;bits++){
     const p=R.point(world,box.low.map((v,i)=>bits&(1<<i)?box.high[i]:v));
     const [u,v]=M.project(camera.vp,p);
     if(!Number.isFinite(u)||!Number.isFinite(v))return;
     left=Math.min(left,u);right=Math.max(right,u);top=Math.min(top,v);bottom=Math.max(bottom,v);
    }
    if(right<0||left>1||bottom<0||top>1)return;
    if(weatherShapes.length===28)weatherShapes.shift();
    weatherShapes.push({cx:(left+right)*.5,cy:(top+bottom)*.5,
     rx:Math.max(.003,(right-left)*.49),ry:Math.max(.003,(bottom-top)*.5)});
   }
   const crewWeatherHead={low:[-.83,1.84,-.77],high:[.83,2.79,.76]};
   const crewWeatherBody={low:[-.76,.40,-.75],high:[.76,1.92,.75]};
   function fleet(state,weatherCamera,nightCamera){const time=state?.fleetSeconds||0,pending=state?.pendingThrow;fleetRound=state?.round||1;frameNo++;flagBase=R.inverse(M.camera((canvas.width||540)/(canvas.height||960)).view);/* V1782 C 사용자 규칙: 겹침 = 성벽에 가까울수록 앞 → 먼 배부터 가까운 배 순서로 그림 */const order=[];for(let i=0;i<Fleet.count;i++)order.push([i,Fleet.sample(i,state?.sunk?.[i]?state.sunk[i].at:time,fleetRound).z]);order.sort((a,b)=>b[1]-a[1]);/* V2207 C 사용자: 배에 탄 두더지 테두리가 배에 가려짐 → 배마다 앞뒤 순서를 테두리 정보에 적어, 뒤(같거나 먼) 배 위에는 선을 그림 */let rank=0;for(const [i] of order){curBoat=i;if(outlinePass)gl.uniform1f(U.inkOrder,(++rank)/(order.length+2));if(bkind(i)==='kraken'){
     const deathAt=state?.sunk?.[i]?.at,deathAge=deathAt==null?Infinity:time-deathAt;
     const finalFlash=deathAge>=0&&deathAge<.18?1-deathAge/.18:0;
     flash(Math.max(hitFx(i,time),finalFlash));kraken(state,i,time);flash(0);continue;
    }
    // V1766 C: damaged boats list to one side; a sunk boat freezes, rolls over and slides under within 2.2 s.
    const sk=state?.sunk?.[i],st=sk?time-sk.at:0;if(sk&&st>3.2)continue;if(sk&&st>2.3){foam(Fleet.sample(i,sk.at,fleetRound),st);continue;}const raw=Fleet.sample(i,sk?sk.at:time,fleetRound);if(!raw.visible)continue;
    if(Fleet.isBoss(i)||Fleet.isMid(i))bossWaterShadow(raw,.4*(sk?Math.max(0,1-st/2.2):1)*(1-(raw.dive||0)*.55));
    const RL=MG.PangCannonConfig.rules,hpMax=Fleet.isBoss(i,fleetRound)?MG.PangCannonConfig.bossHpFor(fleetRound):Fleet.isMid(i)?10:RL.boatHp,dmg=Math.max(0,1-(state?.boatHp?.[i]??hpMax)/hpMax),sinkK=sk?Math.min(1,st/2.2):0,tilt=dmg*.16+sinkK*.6,boat={...raw,world:R.multiply(R.transform({translation:[0,-raw.scale*.75*sinkK*sinkK,0]}),R.multiply(raw.world,R.transform({rotation:[Math.sin(tilt/2),0,0,Math.cos(tilt/2)]})))};gl.uniform4fv(U.groundPlane,[0,1,0,-boat.waterY]);glow(1);const mid=Fleet.isMid(i)||bkind(i)==='midsub',boss=(Fleet.isBoss(i)&&cannonBoss())||mid;const hull=boss?(mid?bossMid:subBoss()?bossSub:rocketBoss()?bossNeon:bossHull):boatTypes[boat.type]||boatParts;if(nightCamera&&!sk&&(mid||subBoss(i)))placeSubmarineLantern(i,boat,nightCamera,mid?midSubFlagpole:bigSubFlagpole);
    if(weatherCamera&&(!sk||st<1.4)&&boat.z<185)addWeatherShape(weatherCamera,boat.world,weatherBoxFor(hull));flash(boss?hitFx(i,time):0);/* V2203 C 사용자: 스테이지 보스·중간 보스도 두더지처럼 테두리 */if(outlinePass&&boss)gl.uniform1i(U.crewInk,1);for(const p of hull){let w=R.multiply(boat.world,p.world);if(boss&&p.materialName==='boss_flag'){const clothDirection=boat.world[0]*flagBase[0]+boat.world[1]*flagBase[1]+boat.world[2]*flagBase[2];if(clothDirection*raw.flagDirection<0){const px=mid?.03:subBoss()?-.11:0;w=R.multiply(boat.world,R.multiply(R.transform({translation:[px,0,0]}),R.multiply(R.transform({scale:[-1,1,1]}),R.multiply(R.transform({translation:[-px,0,0]}),p.world))));}}const msl=boss&&/^sub_msl(\d)/.exec(p.materialName);if(msl){const at=siloFired[i+':'+msl[1]],age=at==null?99:time-at;if(age>=0&&age<3)continue;if(age>=0&&age<3.6)w=R.multiply(boat.world,R.multiply(R.transform({translation:[0,-.11*(1-(age-3)/.6),0]}),p.world));}if(boss&&p.materialName==='sub_prop'){/* 프로펠러 회전(축 = x, 허브 중심) */const a=time*9,c=Math.cos(a/2),s=Math.sin(a/2);w=R.multiply(boat.world,R.multiply(R.transform({translation:[0,SUB_HUB[1],SUB_HUB[2]]}),R.multiply(R.transform({rotation:[s,0,0,c]}),R.multiply(R.transform({translation:[0,-SUB_HUB[1],-SUB_HUB[2]]}),p.world))));}const surface = msl ? 0 : boss&&p.materialName==='boss_flag' ? (mid||subBoss()?8:17) :
     mid ? submarineSurface(3) : boss&&subBoss() ? submarineSurface(2) : boss&&rocketBoss() ? 10 : 0;
    draw(p.mesh,w,p.color,null,p.texture,6,surface);}if(boss&&!mid&&!subBoss()){const aim=cannonOrigin||cannonStart();for(let k=0;k<BOSS_SPOTS.length;k++){const tw=turretWorld(boat.world,k,aim);for(const p of rocketBoss()?bossLauncher:bossTurret)draw(p.mesh,R.multiply(tw,p.world),p.color,null,p.texture,6);}}if(outlinePass&&boss)gl.uniform1i(U.crewInk,0);flash(0);glow(0);gl.uniform4fv(U.groundPlane,[0,1,0,10000]);if(!sk)wake(boat,time);if(boss){if(sk)foam(raw,st);continue;}{/* V1779 C 사용자: 깃발 = 배 뒷머리 가운데에 기둥이 갑판까지 이어지게(그림 속 주황 기둥과 같은 굵기·색), 침몰 땐 배와 같이 기울며 물속은 잘림 */const s=boat.scale*.66,deck=R.point(boat.world,[.42,.2,0]),sx=raw.flagDirection,fp=[deck[0],deck[1]+s*.86,deck[2]],e3=[flagBase[12],flagBase[13],flagBase[14]],dv=[fp[0]-e3[0],fp[1]-e3[1],fp[2]-e3[2]],dl=Math.hypot(...dv),kk=(dl+s*.5)/dl;let bb=R.multiply(new Float32Array(flagBase),R.transform({rotation:[0,0,Math.sin(-tilt*(boat.side||1)/2),Math.cos(-tilt*(boat.side||1)/2)]}));/* V1782 C 사용자: 겹침 우선순위 — 깃발·깃봉을 시선 방향으로 조금 뒤로(화면 위치·크기는 그대로) 보내 옆 배 두더지·몸통이 앞에 오게 */bb[12]=e3[0]+dv[0]*kk;bb[13]=e3[1]+dv[1]*kk;bb[14]=e3[2]+dv[2]*kk;bb=R.multiply(bb,R.transform({scale:[kk,kk,kk]}));if(sk)gl.uniform4fv(U.groundPlane,[0,1,0,-raw.waterY]);draw(quad,R.multiply(bb,R.transform({translation:[sx*s*.92*.39,0,0],scale:[sx*s*.92,s,s]})),[1,1,1,1],null,flagTextures[Math.floor(time*10+i*2)%flagTextures.length],0,[18,15,16][raw.flagColor]);const len=s*.42;draw(quad,R.multiply(bb,R.transform({translation:[0,-s*.44-len/2,.001],scale:[s*.075,len,1]})),[.78,.4,.13,1]);gl.uniform4fv(U.groundPlane,[0,1,0,10000]);}if(sk){foam(raw,st);gl.uniform4fv(U.groundPlane,[0,1,0,-raw.waterY]);const pose=throwPose(i,sk.at);drawCrew(pose,R.multiply(R.multiply(boat.world,R.inverse(raw.world)),pose.placement),new Map(),paletteForCrew(state,i));gl.uniform4fv(U.groundPlane,[0,1,0,10000]);continue;}const released=time-(state?.throwers?.[i]?.lastRelease??-Infinity),busy=pending?.boat===i||released<.35;
     // V1769 C perf: far boats (small on screen) skip the mole; mid-distance idle moles re-pose every 2nd frame.
     if(!busy&&!Fleet.isBoss(i)&&boat.z>330)continue; /* V1778 C 사용자: 235 는 아직 큰 배도 빈 배로 보임 → 수평선 가까이(점처럼 작을 때)만 생략 */const cached=poseCache[i];let pose,palettes;if(!busy&&boat.z>170&&cached&&frameNo-cached.f<2){pose=cached.pose;palettes=cached.palettes;}else{pose=throwPose(i,time,pending?.boat===i?pending.age:released<.35?released:null,released<.35&&pending?.boat!==i);palettes=pose.sharedPalettes||new Map();poseCache[i]={f:frameNo,pose,palettes};}const place=raw.mole;if(weatherCamera&&boat.z<145){addWeatherShape(weatherCamera,place,crewWeatherHead);addWeatherShape(weatherCamera,place,crewWeatherBody);}glow(1);drawCrew(pose,place,palettes,paletteForCrew(state,i),bossHat(i));glow(0);if(pending?.boat===i){const p={kind:pending.kind,age:0,launchSeconds:MG.PangCannonConfig.rules.weaponLaunchSeconds,pos:pose.origin};projectile(p.kind,pose.origin,radiusForWeapon(p),time);}}}
   const actorShape=MG.PangCannonShapes.fromModel(mole,runtime,AP.pose(runtime,'Idle',0,true,AP.face(runtime),0,'mohawk'),moleParts.filter(p=>!p.style||p.style==='mohawk'),.8*MG.PangCannonConfig.visual.moleScale);
   const currentCamera=()=>M.camera((canvas.width||540)/(canvas.height||960));
   function aimRay(reticle,camera){
    const ray=M.ray(camera,reticle.u,reticle.v);
    return {...ray,end:P.add(ray.from,P.mul(P.sub(ray.to,ray.from),2))};
   }
   function isWaterAim(v,camera=currentCamera()){
    const {horizon,shore,height}=camera.beach;
    return v>=horizon/height&&v<shore/height;
   }
   function shotPoint(aim,depth,camera=currentCamera()){
    const {from,to}=M.ray(camera,aim.u,aim.v);
    const dir=P.sub(to,from);
    if(depth==null){
     if(!isWaterAim(aim.v,camera))return to;
     const waterDepth=dir[1]<0?from[2]+dir[2]*(-.18-from[1])/dir[1]:340;
     depth=Math.max(26,Math.min(340,waterDepth));
    }
    return P.add(from,P.mul(dir,(depth-from[2])/dir[2]));
   }
   function aimAtShip(reticle,ship,time){
    const ray=aimRay(reticle,currentCamera());
    const hit=hitFlyingShip(ship,ray.from,ray.end,0,time);
    return hit===null?null:P.lerp(ray.from,ray.end,hit);
   }
   function canAimAtShip(reticle,ship,time){
    return aimAtShip(reticle,ship,time)!==null;
   }
   function aimAt(reticle,state,time=0,camera=currentCamera()){
    const ray=aimRay(reticle,camera);
    if(!state)return ray.to;
    const hit=P.first(state.enemyShots.filter(p=>p.alive&&p.age>=(p.targetableAt??p.launchSeconds)).map(p=>({
     t:p.kind==='ship'?hitFlyingShip(p,ray.from,ray.end,0,time):P.sphere(ray.from,ray.end,p.pos,p.radius)
    })));
    return hit?P.lerp(ray.from,ray.end,hit.t):shotPoint(reticle,null,camera);
   }
   let sizingAspect=null,sizingCamera=null;function radiusForWeapon(p){const aspect=(canvas.width||540)/(canvas.height||960);if(aspect!==sizingAspect){sizingAspect=aspect;sizingCamera=M.camera(aspect);}if(p.kind==='ship'&&krBase){const full=krBase*SHIP_R[p.variant??0],hold=krBase*.6,g=p.totalSeconds?Math.max(0,Math.min(1,p.age/(p.totalSeconds*.7))):0;return hold+(full-hold)*g*g*(3-2*g);}/* V1785 C 사용자: 던지는 배 = 실제 배 크기(성벽 가까이 오면 화면을 넘을 만큼) / V1788 C 사용자: 다리에 쥐었을 때는 다리 굵기 2~3배로 작게 → 날아오며 실제 크기로 커짐(맞는 범위도 같이) */return MG.PangCannonFlight.radius(p,sizingCamera);}
   function draw(part,world,color,palette,texture=null,role=0,surface=0,mossModel=null){gl.uniform1i(U.paletteRole,role);if(mossModel)gl.uniformMatrix4fv(U.mossModel,false,mossModel);gl.uniform1i(U.sceneSurface,surface);gl.bindVertexArray(part.vao);gl.uniformMatrix4fv(U.model,false,world);gl.uniformMatrix3fv(U.normalMatrix,false,R.normals(world));gl.uniform4fv(U.material,color);gl.uniform1i(U.skinned,!!palette);gl.uniform1i(U.textured,!!texture);if(texture){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.uniform1i(U.image,0);}if(palette)gl.uniformMatrix4fv(U['bones[0]'],false,palette);if(part.indexed)gl.drawElements(gl.TRIANGLES,part.count,gl.UNSIGNED_INT,0);else gl.drawArrays(gl.TRIANGLES,0,part.count);drawCalls++;}
   function box(pos,scale,color){draw(cube,R.transform({translation:pos,scale}),[...color,1]);}
   const iceHoles=new Float32Array(Beach.holeSlots*4),iceHoleShapes=new Float32Array(Beach.holeSlots*4);
   /* V2208 C 사용자: 바퀴 자국 = 지나간 자리에 남는 흰 눌림(따라다니는 줄 금지). 화면 절반 해상도 자국 그림에 한 번씩 찍어 두고 라운드 끝까지 유지 — 지난 자국은 다시 계산 안 함 */
   const TRACK_HALF=.62/* 바퀴 사이 반폭(월드), 캡처로 맞춤 */,TRACK_RES=.5,TRACK_STEP=.12,trackCanvas=root.document.createElement('canvas'),trackCtx=trackCanvas.getContext('2d'),trackGrad=trackCtx.createRadialGradient(0,0,0,0,0,1),trackTex=gl.createTexture();textures.push(trackTex);let trackLast=null,trackT=0,trackRound=null,trackDirty=true;
   trackGrad.addColorStop(0,'#fff');trackGrad.addColorStop(.55,'#fff');trackGrad.addColorStop(1,'#000');
   gl.bindTexture(gl.TEXTURE_2D,trackTex);for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
   /* V2209 C 사용자: 자국마다 생긴 시각 기록 → 15초 지난 것부터 차례로 1초 동안 옅어지며 사라짐. 자국 그림은 0.2초마다 한 번만 다시 그림 */
   const TRACK_LIFE=15,TRACK_FADE=1,trackMarks=[];let trackNeed=false,trackPaintT=-1;
   function clearTracks(){trackMarks.length=0;trackCtx.setTransform(1,0,0,1,0,0);trackCtx.globalCompositeOperation='source-over';trackCtx.fillStyle='#000';trackCtx.fillRect(0,0,trackCanvas.width,trackCanvas.height);trackLast=null;trackNeed=false;trackPaintT=-1;trackDirty=true;}
   function stampTrack(x,y,z,camera,w,h,t){const c=Math.cos(bodyYaw),s=Math.sin(bodyYaw)/* V2208 C 사용자: 바퀴 자리 = 캐논 방향대로 돌림(앞 = sin,cos) */;for(const dz of [-.5,.5])for(const side of [-1,1]){const ox=side*TRACK_HALF*c+dz*s,oz=-side*TRACK_HALF*s+dz*c,a=M.project(camera.vp,[x+ox,y,z+oz]),b=M.project(camera.vp,[x+ox+TRACK_HALF,y,z+oz]),r=Math.abs(b[0]-a[0])*w*TRACK_RES;trackMarks.push([.3*r,.15*r,a[0]*w*TRACK_RES,a[1]*h*TRACK_RES,t]);}/* 앞·뒤 바퀴 × 좌우 */trackNeed=true;}
   function paintTracks(now){while(trackMarks.length&&now-trackMarks[0][4]>=TRACK_LIFE+TRACK_FADE){trackMarks.shift();trackNeed=true;}if(trackMarks.length&&now-trackMarks[0][4]>TRACK_LIFE)trackNeed=true;if(!trackNeed||(trackPaintT>=0&&now>=trackPaintT&&now-trackPaintT<.2))return;trackNeed=false;
    trackCtx.setTransform(1,0,0,1,0,0);trackCtx.globalCompositeOperation='source-over';trackCtx.globalAlpha=1;trackCtx.fillStyle='#000';trackCtx.fillRect(0,0,trackCanvas.width,trackCanvas.height);trackCtx.globalCompositeOperation='lighten';trackCtx.fillStyle=trackGrad;
    for(const [sx,sy,px,py,t] of trackMarks){trackCtx.globalAlpha=Math.max(0,Math.min(1,(TRACK_LIFE+TRACK_FADE-(now-t))/TRACK_FADE));trackCtx.setTransform(sx,0,0,sy,px,py);trackCtx.beginPath();trackCtx.arc(0,0,1,0,Math.PI*2);trackCtx.fill();}
    trackCtx.globalAlpha=1;trackCtx.setTransform(1,0,0,1,0,0);trackPaintT=now;trackDirty=true;}
   function setIceHoles(state,camera,w,h){
    const holes=Beach.visibleHoles(state),now=state?.combatSeconds||0;
    holes.forEach((hole,i)=>{
     const {x,z,born,until}=hole;
     const radius=hole.r*Math.max(0,Math.min(1,(now-born)*6,(until-now)/.8));
     const center=M.project(camera.vp,[x,0,z]);
     const across=M.project(camera.vp,[x+radius,0,z]),depth=M.project(camera.vp,[x,0,z+radius]);
     iceHoles.set([center[0]*w,center[1]*h,Math.abs(across[0]-center[0])*w,Math.abs(depth[1]-center[1])*h],i*4);
     iceHoleShapes.set([hole.lobes||7,hole.amp??.06,hole.rot||0,hole.stretch||1],i*4);
    });
    /* V2208 C 사용자: 캐논이 지나간 자리에 흰 눌린 자국이 남음(V2209: 15초 뒤 차례로 사라짐, 새 라운드·게임 끝에 지움) */
    const tw=Math.max(1,Math.round(w*TRACK_RES)),th=Math.max(1,Math.round(h*TRACK_RES));if(trackCanvas.width!==tw||trackCanvas.height!==th){trackCanvas.width=tw;trackCanvas.height=th;clearTracks();}
    /* V2209 C 사용자: 라운드가 바뀌면 바퀴 자국 처음부터 */if((!state||now<trackT||state.round!==trackRound)&&trackLast)clearTracks();trackT=now;trackRound=state?.round;
    const c=state?cannonOrigin:null;if(c&&!state.trapped){if(!trackLast){stampTrack(c[0],c[1],c[2],camera,w,h,now);trackLast=[c[0],c[1],c[2]];}else{const d=Math.hypot(c[0]-trackLast[0],c[2]-trackLast[2]);if(d>TRACK_STEP){const n=Math.min(40,Math.ceil(d/TRACK_STEP));for(let i=1;i<=n;i++){const f=i/n;stampTrack(trackLast[0]+(c[0]-trackLast[0])*f,trackLast[1]+(c[1]-trackLast[1])*f,trackLast[2]+(c[2]-trackLast[2])*f,camera,w,h,now);}trackLast=[c[0],c[1],c[2]];}}}/* 빨리 움직여도 끊기지 않게 사이를 채움 */paintTracks(now);
    gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,trackTex);if(trackDirty){gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,trackCanvas);trackDirty=false;}gl.uniform1i(U.trackMap,3);gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(U.holeCount,holes.length);
    if(holes.length){
     gl.uniform4fv(U.holes,iceHoles,0,holes.length*4);
     gl.uniform4fv(U.holeShape,iceHoleShapes,0,holes.length*4);
    }
   }
   // V2284 C 사용자: AI 스킬 = 네온 스네이크와 똑같은 청록 회로 마법진(같은 그림 코드) — 쓰는 동안 대포 발밑, 켤 때 빛 폭발, 끝나기 3초 전부터 깜빡임
   const AI_COLOR=[.15,1,.82],CIRCLE_CELL=.2,CIRCLE_ROWS=20;circleFx=MG.NeonSnakeSkillFx?.create(gl)||null;circleFx?.begin('charge');circleFx?.begin('cast');
   function aiCircle(state,time,camera,w,h,front){
    if(!circleFx?.ready('charge')||!circleFx.ready('cast'))return;
    const left=state&&!state.victoryCinematic&&state.skills?.find(s=>s.id==='ai')?.active||0,unit=h/CIRCLE_ROWS,g=cannonOrigin||cannonStart(),s=M.project(camera.vp,[g[0],g[1],g[2]]),at={x:s[0]*w/unit,y:s[1]*CIRCLE_ROWS},items=[];
    if(left>0){items.push({key:'ai',kind:'charge',...at,color:AI_COLOR,round:3,prog:left<3?.35+.3*(Math.sin(time*14)>0):.6,dir:[.92,0]});if(MG.PangCannonConfig.rules.aiDuration-left<.75)items.push({key:'ai-burst',kind:'cast',...at,color:AI_COLOR});}
    const cell=CIRCLE_CELL*w/unit;if(!front&&left>0&&shieldFx){const x=s[0]*2-1,y=1-s[1]*2,rx=1.24*.92*CIRCLE_CELL*2,ry=rx*w/h/1.5;shieldFx.floor([x-rx,y-ry,x+rx,y+ry],Math.min(1,(MG.PangCannonConfig.rules.aiDuration-left)/.2,left/.25));}if(front)gl.depthFunc(gl.ALWAYS);
    circleFx.draw(circleFx,items,time,{view:{width:w/unit,height:CIRCLE_ROWS},camera:{x:w/unit/2,y:CIRCLE_ROWS/2},objectScale:[cell,cell],fieldRatio:1,widthRatio:1,worldClip:[-99,99,-99,0],centerX:0,centerZ:0,inView:()=>true},front);
    gl.depthFunc(gl.LESS);gl.useProgram(program);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
   }
   // V2284 C 사용자: 캐논 실드 = 대포 모양을 따라 감싸는 막(js/pang-cannon-shield.js). 대포 그림자꼴은 화면을 다 그린 뒤 떠서 다음 장면에 씀
   shieldFx=MG.PangCannonShield?.create(gl)||null;
   function shieldBox(camera,w,h){const g=cannonOrigin||cannonStart(),s=M.project(camera.vp,[g[0],g[1]+1.1,g[2]]),hx=.46,hy=hx*w/h;return{x:s[0]*2-1,y:1-s[1]*2,hx,hy};}
   function render(reticle,time=0,state=null,shotTarget=null,shotEffect=null){if(disposed)return null;const rect=canvasRect(),dpr=Math.min(root.devicePixelRatio||1,1.5),w=Math.max(1,Math.round(rect.width*dpr)),h=Math.max(1,Math.round(rect.height*dpr));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}const inkTarget=outlinePass?.prepare(w,h);gl.bindFramebuffer(gl.FRAMEBUFFER,inkTarget||null);gl.viewport(0,0,w,h);gl.clearColor(.76,.83,.96,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);if(inkTarget)gl.clearBufferfv(gl.COLOR,1,emptyInk);gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.CULL_FACE);gl.useProgram(program);const camera=M.camera(w/h),target=aimAt(reticle,state,time,camera),k=recoil(),drop=cannonDrop(state),pose=cannonPose(shotTarget||target,k,drop,camera);gl.uniformMatrix4fv(U.vp,false,camera.vp);gl.uniform4fv(U.beachFrame,[w,h,camera.beach.horizon/camera.beach.height*h,camera.beach.shore/camera.beach.height*h]);setIceHoles(state,camera,w,h);drawCalls=0;
    const nightMode=state?.round===2?1:state?.round===4?2:state?.round===6?3:0;
    const nf=nightMode&&MG.PangCannonNightFx?.mode===nightMode?MG.PangCannonNightFx:null;
    const weatherCamera=nf?.mode>1?camera:null;
    weatherShapes.length=0;
    submarineLanterns.clear();
    nightG=nf?.mode===1?.6:nf?.mode>1?.48:0;
    gl.uniform1f(U.nightGlow,0);gl.uniform4fv(U.nightA,nf?[nightMode,nf.lit,nf.cx,nf.cy]:[0,0,.5,.8]);{const e=MG.PangCannonConfig.scene.eye,l=Math.hypot(e[0],e[1]-10,e[2]-40);gl.uniform3fv(U.nightEye,[-e[0]/l,(e[1]-10)/l,(e[2]-40)/l]);}
    const sun=shoreSun(state?.combatSeconds??0);
    gl.uniform3fv(U.sunDirection,sun);
    gl.uniform3fv(U.eyePosition,camera.eye);
    setSeaPressure(state,camera);
    gl.uniform4fv(U.groundPlane,[0,1,0,10000]);environment(state,time);
    if(nf?.mode===1)moon(camera,w,h);
    smokeColumns(time,camera);
    if(state&&Fleet.bossKind(Fleet.boss,state.round)==='kraken'&&!state.sunk?.[Fleet.boss])krClimb(state,state.fleetSeconds,false);/* 성벽 뒤(바다)에서 솟음 → 성벽이 앞(겹침 규칙) */
    drawDriftingWreckage(state,time);
    /* V2205 C 사용자: 2라운드 성곽 탐조등도 4라운드처럼 성곽 뒤 → 성곽보다 먼저 그림 */
    if(nf?.mode===1)wallSearchlights(camera);
    iceWall(camera,w,h,time,sun);
    if(state&&Fleet.bossKind(Fleet.boss,state.round)==='kraken'&&!state.sunk?.[Fleet.boss])krClimb(state,state.fleetSeconds,true);/* V1786 C 사용자: 성벽 위로 올라와 앞면에 걸친 부분은 성벽보다 앞 */
    if(outlinePass)gl.uniform1f(U.inkOrder,1);fleet(state,weatherCamera,nf?camera:null);if(outlinePass)gl.uniform1f(U.inkOrder,1)/* V2207 C: 배 밖 물체는 맨 앞 취급(기존 동작) */;
    const krakenFight=!!state?.bossPhase&&Fleet.bossKind(Fleet.boss,state.round)==='kraken';
    gl.uniform4fv(U.groundPlane,[0,1,0,10000]);if(state){glow(1);for(const p of state.playerShots)if(p.alive)projectile('player',p.pos,p.radius,time,p);for(const p of state.enemyShots)if(p.alive){incomingShadow(p,krakenFight);projectile(p.kind,p.pos,p.visualRadius||p.radius,time,p,state.combatSeconds-(p.hitAt??-Infinity));if(p.fromCannon&&p.kind==='rocket'&&p.age<p.launchSeconds+.5&&p.previous)sparks(p,time);}glow(0);}
    combatEffects(state,time);
    if(cannonOrigin&&rollOrigin)wheelRoll+=((cannonOrigin[0]-rollOrigin[0])*Math.sin(pose.yaw)+(cannonOrigin[2]-rollOrigin[2])*Math.cos(pose.yaw))/(.43*pose.scale);
    rollOrigin=cannonOrigin?[...cannonOrigin]:null;
    const spinWheel=R.transform({rotation:[0,Math.sin(wheelRoll/2),0,Math.cos(wheelRoll/2)]});
    const chassis=cannonChassis(pose,camera);
    /* V2206 C 사용자: 눈 쌓인 바닥 → 캐논이 살짝 파묻히게(몸 전체를 조금 내리고 바닥 아래는 잘라 냄) */const sink=drop?0:.035*pose.scale/* 사용자 "아주살짝" */;
    const fallW=R.transform({translation:[0,drop-sink,0]}),turretW=R.transform({translation:[pose.mountOffset[0],pose.mountOffset[1]-sink,pose.mountOffset[2]]});
    const barrel=k?R.multiply(pose.barrel,R.transform({translation:P.mul(barrelAxis,-.22*k)})):pose.barrel;
    const muzzleWorld=R.multiply(turretW,R.multiply(barrel,rig.barrelBasis));
    if(weatherCamera){
     addWeatherShape(weatherCamera,R.multiply(fallW,chassis),cannonWeatherBody);
     addWeatherShape(weatherCamera,R.multiply(turretW,barrel),cannonWeatherBarrel);
    }
    // Draw the flash first so the recoiling barrel and its lip can cover it.
    if(shotEffect?.flashAge>=0)muzzleFx(muzzleWorld,camera,w,h,shotEffect.flashAge);
    if(drop){
     // The ice and its rim stay behind the cannon, while the ground plane still hides its submerged half.
     gl.clear(gl.DEPTH_BUFFER_BIT);
     gl.uniform4fv(U.groundPlane,[0,1,0,-((cannonOrigin||cannonStart())[1]-.05)]);
    }else gl.uniform4fv(U.groundPlane,[0,1,0,-(cannonOrigin||cannonStart())[1]]);
    aiCircle(state,time,camera,w,h,false);
    const enhancement=Math.max(0,Math.min(5,state?.cannonEnhancementLevel||0));
    const outline=outlineAvailable&&enhancement>0;
    gl.uniform1f(U.nightGlow,nightG);
    function drawCannon(S=null,tint=null){
     for(const d of cannonParts){
      if(S){const onBarrel=rig.barrelNames.has(d.name),onTurret=rig.turretNames.has(d.name),world=d.wheel?R.multiply(d.wheel,R.multiply(spinWheel,R.multiply(d.wheelInv,d.world))):d.world;draw(d.mesh,R.multiply(S,d.muzzle?muzzleWorld:R.multiply(onBarrel||onTurret?turretW:fallW,R.multiply(onBarrel?barrel:onTurret?pose.turret:chassis,world))),tint,null,null,0,9);continue;}/* 그림자 = 같은 부품을 바닥에 눕혀 한 색으로 */
      if(d.muzzle){
       gl.uniform3f(U.cannonEdge,0,0,0);
       gl.uniform1f(U.muzzleSqueeze,shotEffect?.squeeze||0);
       draw(d.mesh,muzzleWorld,d.color);
       gl.uniform1f(U.muzzleSqueeze,0);
       continue;
      }
      const onBarrel=rig.barrelNames.has(d.name),onTurret=rig.turretNames.has(d.name);
      const mounted=onBarrel||onTurret;
      if(mounted)gl.uniform3f(U.cannonEdge,0,0,0);
      else gl.uniform3fv(U.cannonEdge,pose.edge);
      const mount=onBarrel?barrel:onTurret?(/^Blue side cheek/.test(d.name)?R.multiply(pose.turret,cheekShrink):pose.turret):chassis;
      const world=d.wheel?R.multiply(d.wheel,R.multiply(spinWheel,R.multiply(d.wheelInv,d.world))):d.world;
      draw(d.mesh,R.multiply(mounted?turretW:fallW,R.multiply(mount,world)),d.color);
     }
    }
    {const fade=Math.max(0,1+drop/.38);if(fade>0){/* 겹친 부품이 두 번 진해지지 않게 한 픽셀에 한 번만 */gl.clear(gl.STENCIL_BUFFER_BIT);gl.enable(gl.STENCIL_TEST);gl.stencilFunc(gl.EQUAL,0,0xff);gl.stencilOp(gl.KEEP,gl.KEEP,gl.INCR);gl.depthMask(false);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-4,-16)/* 바닥과 같은 높이라 가려지던 것 → 바닥보다 살짝 앞(진단 캡처로 확인) */;drawCannon(sunFlatten(sun,(cannonOrigin||cannonStart())[1]),[.2,.3,.48,(nightG>0?.095:.125)*fade]/* V2209 C 사용자: 그림자 40% 더 연하게, V2210 C: 50% 더 투명하게 */);gl.disable(gl.POLYGON_OFFSET_FILL);gl.depthMask(true);gl.disable(gl.STENCIL_TEST);}}
    if(outline){
     gl.clear(gl.STENCIL_BUFFER_BIT);
     gl.enable(gl.STENCIL_TEST);
     gl.stencilFunc(gl.ALWAYS,1,0xff);
     gl.stencilOp(gl.KEEP,gl.KEEP,gl.REPLACE);
    }
    drawCannon();
    if(outline){
     // The complete cannon silhouette masks the enlarged pass, including overlaps between parts.
     const rgb=parseInt(MG.Workshop.GLOW[enhancement].slice(1),16);
     gl.uniform3f(U.enhancementColor,(rgb>>16)/255,((rgb>>8)&255)/255,(rgb&255)/255);
     gl.uniform1f(U.enhancementShell,Math.min(1,.62+.08*(enhancement-1)));
     gl.stencilFunc(gl.EQUAL,0,0xff);
     gl.stencilOp(gl.KEEP,gl.KEEP,gl.INCR);
     gl.depthMask(false);
     drawCannon();
     gl.depthMask(true);
     gl.uniform1f(U.enhancementShell,0);
     gl.disable(gl.STENCIL_TEST);
    }
    gl.uniform3f(U.cannonEdge,0,0,0);
    glow(0);gl.uniform4fv(U.groundPlane,[0,1,0,10000]);
    aiCircle(state,time,camera,w,h,true);
    const shielded=!!shieldFx?.track(state,time),sb=shielded&&shieldBox(camera,w,h);if(sb)shieldFx.draw([sb.x-sb.hx,sb.y-sb.hy,sb.x+sb.hx,sb.y+sb.hy],time);
    if(inkTarget){inkBounds[2]=w;inkBounds[3]=h;outlinePass.present(null,inkBounds,1,1,1.3*dpr,true);}
    if(sb){shieldFx.capture(()=>{gl.useProgram(program);gl.uniformMatrix4fv(U.vp,false,R.multiply(new Float32Array([1/sb.hx,0,0,0,0,1/sb.hy,0,0,0,0,1,0,-sb.x/sb.hx,-sb.y/sb.hy,0,1]),camera.vp));drawCannon(IDENT,[1,1,1,1]);});}
    const muzzle=R.point(muzzleWorld,[0,1.34,0]);
    lastAim={target,muzzle,pivot:P.add(pose.pivot,pose.mountOffset),yaw:pose.yaw,pitch:pose.pitch,projectedTarget:M.project(camera.vp,target)};return lastAim;
   }
   canvas.addEventListener('webglcontextlost',lost);return{render,dispose,weatherColliders:()=>weatherShapes,submarineLantern:index=>submarineLanterns.get(index),throwOrigin,actorShape,radiusForWeapon,hitFlyingShip,canAimAtShip,aimAtShip,playerProjectileRadius,poseForTarget:cannonPose,muzzleForShot,cannonStart,foregroundScale,cannonTravel:y=>M.cannonTravel(M.camera((canvas.width||540)/(canvas.height||960)),y),kick,setCannon:(pos,heading)=>{steer(pos,heading);cannonOrigin=pos?[...pos]:null;},groundAt(u,v,y){return M.groundAt(M.camera((canvas.width||540)/(canvas.height||960)),u,v,y);},aimAt,shotPoint,isWaterAim,projectWorld:point=>M.project(M.camera((canvas.width||800)/(canvas.height||450)).vp,point),aim:()=>lastAim,stats:()=>({drawCalls,fleetCount:Fleet.count,boatParts:boatParts.length,weaponModels:Object.keys(weaponParts),roundOneHoleCount:arena.holes.length,approachingMoles:0,ascendingBonusTargets:false,coverRockCount:arena.rocks.length,environmentTechnique:"portrait 3D round scenes with animated beach ocean and seven themed effects",roundBackgrounds:8,activeEffects:effects.length,appearanceStyles:['bald',...AP.styles],cannonParts:cannonParts.length,moleParts:moleParts.length,gpuBuffers:buffers.length})};
  }catch(e){dispose();throw e;}
 }
 MG.PangCannonRenderer={create};
})(window);
