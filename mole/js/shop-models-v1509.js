/* Shop-only 3D previews. GLB decoding/shading adapted from the user's Studio portable viewer. */
(function(root){
'use strict';
const identity=()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
function multiply(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o;}
function transform(n){if(n.matrix)return new Float32Array(n.matrix);const [x,y,z,w]=n.rotation||[0,0,0,1],s=n.scale||[1,1,1],t=n.translation||[0,0,0];return new Float32Array([(1-2*y*y-2*z*z)*s[0],(2*x*y+2*w*z)*s[0],(2*x*z-2*w*y)*s[0],0,(2*x*y-2*w*z)*s[1],(1-2*x*x-2*z*z)*s[1],(2*y*z+2*w*x)*s[1],0,(2*x*z+2*w*y)*s[2],(2*y*z-2*w*x)*s[2],(1-2*x*x-2*y*y)*s[2],0,t[0],t[1],t[2],1]);}
function point(m,p){return [m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]];}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),unit=a=>{const d=Math.hypot(...a)||1;return a.map(v=>v/d);};
function normals(m){const a=[m[0],m[1],m[2]],b=[m[4],m[5],m[6]],c=[m[8],m[9],m[10]],x=cross(b,c),y=cross(c,a),z=cross(a,b),d=dot(a,x)||1;return new Float32Array([...x,...y,...z].map(v=>v/d));}
function parseGLB(buffer){const v=new DataView(buffer);if(v.getUint32(0,true)!==0x46546c67||v.getUint32(4,true)!==2)throw new Error('지원하지 않는 3D 파일입니다.');let json,bin;for(let p=12;p<buffer.byteLength;){const len=v.getUint32(p,true),type=v.getUint32(p+4,true);p+=8;if(type===0x4e4f534a)json=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,p,len)));if(type===0x004e4942)bin=new Uint8Array(buffer,p,len);p+=len;}if(!json||!bin)throw new Error('3D 메시 데이터가 없습니다.');if((json.extensionsRequired||[]).some(x=>/draco|meshopt|basisu/i.test(x)))throw new Error('압축되지 않은 GLB로 다시 저장해 주세요.');if(root.MoleFurTrim)root.MoleFurTrim(json,bin);return {json,bin};}
function decodeAccessor(model,index){const a=model.json.accessors[index],view=model.json.bufferViews[a.bufferView];if(a.sparse||view.buffer&&view.buffer!==0)throw new Error('지원하지 않는 메시 저장 형식입니다.');const sizes={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16},formats={5120:[1,'getInt8'],5121:[1,'getUint8'],5122:[2,'getInt16'],5123:[2,'getUint16'],5125:[4,'getUint32'],5126:[4,'getFloat32']},f=formats[a.componentType],width=sizes[a.type];if(!f||!width)throw new Error('잘못된 메시 형식');const out=new Float32Array(a.count*width),data=new DataView(model.bin.buffer,model.bin.byteOffset),start=(view.byteOffset||0)+(a.byteOffset||0),stride=view.byteStride||f[0]*width;for(let i=0;i<a.count;i++)for(let k=0;k<width;k++){let v=data[f[1]](start+i*stride+k*f[0],true);if(a.normalized){if(a.componentType===5121)v/=255;if(a.componentType===5123)v/=65535;if(a.componentType===5120)v=Math.max(v/127,-1);if(a.componentType===5122)v=Math.max(v/32767,-1);}out[i*width+k]=v;}return out;}
function instances(model){const list=[],g=model.json;function walk(index,parent){const node=g.nodes[index],world=multiply(parent,transform(node));if(node.mesh!==undefined)for(const primitive of g.meshes[node.mesh].primitives)list.push({primitive,world,name:node.name||'Mesh'});for(const c of node.children||[])walk(c,world);}for(const n of g.scenes[g.scene||0].nodes)walk(n,identity());return list;}
function bounds(model,list){const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity];for(const item of list){const p=accessor(model,item.primitive.attributes.POSITION);for(let i=0;i<p.length;i+=3){const v=point(item.world,[p[i],p[i+1],p[i+2]]);for(let k=0;k<3;k++){low[k]=Math.min(low[k],v[k]);high[k]=Math.max(high[k],v[k]);}}}return {low,high,center:low.map((v,i)=>(v+high[i])/2),radius:Math.hypot(...high.map((v,i)=>(v-low[i])/2))};}
function perspective(fov,aspect,near,far){const f=1/Math.tan(fov/2),o=new Float32Array(16);o[0]=f/aspect;o[5]=f;o[10]=(far+near)/(near-far);o[11]=-1;o[14]=2*far*near/(near-far);return o;}
function lookAt(eye,target){const z=unit(eye.map((v,i)=>v-target[i])),x=unit(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]);}

const accessorCaches=new WeakMap();function accessor(model,index){let cache=accessorCaches.get(model);if(!cache){cache=new Map();accessorCaches.set(model,cache);}if(!cache.has(index))cache.set(index,decodeAccessor(model,index));return cache.get(index);}

const paths={hammer:'hammer-v5-batched-v1509.glb',cannon:'cannon-v1-batched-v1509.glb',goldhammer:'goldhammer-v18-batched-v1520.glb',alipunch:'kingpunch-stone.glb'};
const costumes=new Set(['hold-time','safe-chance','double-hit']);
const wornCostumes=new Set([...costumes].map(id=>id+'-worn'));
const assets=new Map(),views=new Set(),dormant=new Map(),waiting=new Map();let frameId=0,lastTick=0,lastAction=-Infinity,activeScreen=null,initQueue=Promise.resolve();
const contextOptions={alpha:true,antialias:true,premultipliedAlpha:false,preserveDrawingBuffer:false,powerPreference:'low-power'};
let shopSurface=null;
function useShopSurface(view){
 if(!shopSurface){
  const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl',contextOptions);
  if(!gl)throw Error('WebGL unavailable');
  const surface={canvas,gl,users:new Set()};
  canvas.addEventListener('webglcontextlost',()=>{
   if(shopSurface!==surface)return;
   shopSurface=null;
   for(const user of [...surface.users])park(user);
  });
  shopSurface=surface;
 }
 shopSurface.users.add(view);
 return shopSurface;
}
function releaseShopSurface(surface,view){
 surface.users.delete(view);
 if(surface===shopSurface&&!surface.users.size){
  shopSurface=null;
  surface.gl.getExtension('WEBGL_lose_context')?.loseContext();
 }
}
function reserveInit(){let unlock;const previous=initQueue;initQueue=new Promise(resolve=>{unlock=resolve;});return previous.then(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(unlock))));}
function load(id){
 if(!assets.has(id)){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),wornCostumes.has(id)?15000:9000);
  const url=costumes.has(id)||wornCostumes.has(id)?'assets/costume-preview/'+id.replace(/^double-hit-worn/,'double-hit-vest-v2321-worn').replace(/^hold-time-worn/,'hold-time-v2321-worn').replace(/^safe-chance-worn/,'safe-chance-v2321-worn').replace(/^double-hit$/,'double-hit-vest-v2241').replace(/^hold-time$/,'hold-time-v2242')/* V2321 C 사용자: 입은 두더지 = 광장과 같게(연타 도장 파마·타임 키퍼 토끼 모자·세이프 찬스 대머리에 문어 모자, review/costume-hair/release.py) */+'.glb':'assets/shop-models-v1509/'+paths[id]; /* V2240 C 사용자: 도복 = 광장과 같은 조끼형 도복(review/plaza-dobok-vest), 옛 도복 삭제 */
  assets.set(id,fetch(url,{signal:controller.signal}).then(r=>{if(!r.ok)throw Error('Model '+r.status);return r.arrayBuffer();}).then(buffer=>{
   const model=parseGLB(buffer);
   return model;
  }).catch(e=>{assets.delete(id);throw e;}).finally(()=>clearTimeout(timer)));
 }
 return assets.get(id);
}
function translation(x,y,z){const m=identity();m[12]=x;m[13]=y;m[14]=z;return m;}
function rotate(axis,angle){const [x,y,z]=unit(axis),c=Math.cos(angle),s=Math.sin(angle),t=1-c;return new Float32Array([t*x*x+c,t*x*y+s*z,t*x*z-s*y,0,t*x*y-s*z,t*y*y+c,t*y*z+s*x,0,t*x*z+s*y,t*y*z-s*x,t*z*z+c,0,0,0,0,1]);}
function scaleMatrix(x,y,z){const m=identity();m[0]=x;m[5]=y;m[10]=z;return m;}
function projectPoint(m,p){const q=m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15];return {x:((m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12])/q+1)/2,y:(1-(m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13])/q)/2};}
// Read the central striking pad from the actual batched vertices.
// User: its hidden +Z face center meets the egg while the resting camera stays fixed.
function workshopStrikeFace(model,list,head,sign=1){
 const vertices=[];let depth=-Infinity;
 for(const d of list){if(/handle|grip|neck|pommel/i.test(d.name))continue;const p=accessor(model,d.primitive.attributes.POSITION);
  for(let i=0;i<p.length;i+=3){const v=point(d.world,[p[i],p[i+1],p[i+2]]);
   if(Math.abs(v[0]-head.center[0])>(head.high[0]-head.low[0])*.12||Math.abs(v[1]-head.center[1])>(head.high[1]-head.low[1])*.12)continue;
   depth=Math.max(depth,v[2]*sign);vertices.push(v);
  }
 }
 const surface=vertices.filter(v=>v[2]*sign>=depth-1e-5);if(!surface.length)return null;
 // The target is the square face's center, not the lower central paw-pad centroid.
 const center=[head.center[0],head.center[1],depth*sign];
 return {point:center,normal:[0,0,sign]};
}
function orthographic(half,aspect,near,far){const m=identity();m[0]=1/(half*aspect);m[5]=1/half;m[10]=-2/(far-near);m[14]=-(far+near)/(far-near);return m;}
// Same idle cadence as lane-hammer.js: 2.5s wait, two hops in 0.5s, every 3.2s.
const HAMMER_IDLE={delay:2500,cycle:3200,duration:500};
const INVENTORY_CANNON={wait:600,recoil:200,turn:300};
function inventoryCannonPose(elapsed){const {wait,recoil,turn}=INVENTORY_CANNON,step=wait*2+recoil+turn,half=Math.floor(elapsed/step),age=elapsed-half*step,k=Math.max(0,Math.min(1,(age-wait*2-recoil)/turn));return {yaw:(half+k*k*(3-2*k))*Math.PI,step,first:wait};}
function strikeLightning(gl,keep){
 const vs=gl.createShader(gl.VERTEX_SHADER);gl.shaderSource(vs,'attribute vec3 aPosition;void main(){gl_Position=vec4(aPosition,1.0);}');gl.compileShader(vs);
 const fs=gl.createShader(gl.FRAGMENT_SHADER);gl.shaderSource(fs,'precision highp float;uniform vec4 uColor;void main(){gl_FragColor=uColor;}');gl.compileShader(fs);
 const fx=keep(gl.createProgram(),'deleteProgram');gl.attachShader(fx,vs);gl.attachShader(fx,fs);gl.linkProgram(fx);gl.deleteShader(vs);gl.deleteShader(fs);
 if(!gl.getProgramParameter(fx,gl.LINK_STATUS))throw Error('Lightning shader');
 const at=gl.getAttribLocation(fx,'aPosition'),color=gl.getUniformLocation(fx,'uColor'),buffer=keep(gl.createBuffer(),'deleteBuffer');
 function project(m,p){const w=m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15];return [(m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12])/w,(m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13])/w,(m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14])/w];}
 return function(m,box,seed,w,h,dpr,main){
  const c=box.center,r=box.high.map((v,i)=>(v-box.low[i])*.52),paths=[];
  const random=n=>{const v=Math.sin(n*12.9898+seed*17.19)*43758.5453;return(v-Math.floor(v))-.5;};
  for(let side=0;side<4;side++){const path=[];for(let i=0;i<8;i++){const t=i/7,j=random(i+side*11);let p;
   if(side<2)p=[c[0]+r[0]*(-.85+1.7*t),c[1]+r[1]*((side?-.62:.72)+j*.25),c[2]+r[2]*(side?-1.02:1.02)];
   else p=[c[0]+r[0]*(side===2?-1.02:1.02),c[1]+r[1]*(.8-1.6*t),c[2]+r[2]*(j*.6)];
   path.push(project(m,p));}paths.push(path);}
  function ribbon(thickness){const verts=[];for(const path of paths)for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],dx=(b[0]-a[0])*w,dy=(b[1]-a[1])*h,len=Math.hypot(dx,dy)||1,ox=-dy/len*thickness/w,oy=dx/len*thickness/h;const p=[a[0]+ox,a[1]+oy,a[2]],q=[a[0]-ox,a[1]-oy,a[2]],r=[b[0]+ox,b[1]+oy,b[2]],s=[b[0]-ox,b[1]-oy,b[2]];verts.push(...p,...q,...r,...r,...q,...s);}return new Float32Array(verts);}
  gl.useProgram(fx);gl.disable(gl.CULL_FACE);gl.depthMask(false);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,3,gl.FLOAT,false,0,0);
  for(const [width,rgba] of [[1.65*dpr,[.08,.56,1,.94]],[.55*dpr,[.88,.98,1,.98]]]){const positions=ribbon(width);gl.bufferData(gl.ARRAY_BUFFER,positions,gl.DYNAMIC_DRAW);gl.uniform4fv(color,rgba);gl.drawArrays(gl.TRIANGLES,0,positions.length/3);}
  gl.depthMask(true);gl.useProgram(main);
 };
}
/* 사용자: 광장 레벨 창(.mg-pop) 선물 무기도 상점처럼 움직임 */
function drawable(v){const screen=v.host.closest('#shop-screen,#inventory-screen,#workshop-screen,#game-screen,.mg-pop,.mole-effect-overlay');/* V2236 C: 게임설명서 효과 창 3D */return v.host.isConnected&&v.inView&&!v.host.closest('.shop-pane-staged')&&!document.hidden&&screen&&!screen.hidden&&(!activeScreen||screen.id===activeScreen||screen.classList.contains('mg-pop')||screen.classList.contains('mole-effect-overlay'))&&v.host.classList.contains('shop-model-ready');}
function tick(time){frameId=0;lastTick=time;for(const v of [...views]){if(!v.host.isConnected){v.dispose();continue;}if(!v.animated||!drawable(v)){v.lastSeen=time;continue;}if(time-v.lastFrame<1000/24)continue;v.elapsed+=Math.max(0,time-v.lastSeen);v.lastSeen=time;v.lastFrame=time;v.draw(time);}if([...views].some(v=>v.animated&&drawable(v)))frameId=requestAnimationFrame(tick);else lastTick=0;}
document.addEventListener('visibilitychange',()=>{const now=performance.now();for(const v of views)v.lastSeen=now;if(!document.hidden)start();});
function start(){if(!frameId&&[...views].some(v=>v.animated&&drawable(v)))frameId=requestAnimationFrame(tick);}
function measureCanvas(view,canvas){if(view.options.motion==='inventory'){const rect=canvas.getBoundingClientRect();if(rect.width>0&&rect.height>0){view.width=rect.width;view.height=rect.height;}view.aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight);return;}let factor=1;if(!view.options.external)for(let node=canvas.parentElement;node&&node!==document.body;node=node.parentElement){const value=getComputedStyle(node).transform;if(value&&value!=='none'){const m=new DOMMatrixReadOnly(value);factor*=Math.max(Math.hypot(m.a,m.b),Math.hypot(m.c,m.d));}}view.width=canvas.clientWidth*factor;view.height=canvas.clientHeight*factor;}
root.addEventListener('resize',()=>{requestAnimationFrame(()=>{for(const v of views)v.resize?.();});});
async function create(host,id,index,options={}){
 const worn=wornCostumes.has(id),costume=worn||costumes.has(id);
 const setPiece=options.setPiece, setForeground=setPiece&&id==='double-hit';
 const outfit=options.inventoryPiece;
 if(!costume&&host.closest('#shop-screen'))host.setAttribute('data-model-weapon',id);
 const canvas=document.createElement('canvas');canvas.className='shop-model-canvas';canvas.setAttribute('aria-label',id==='hammer'?'뿅망치 3D':id==='cannon'?'팡팡 캐논 3D':id==='alipunch'?'돌주먹 3D':'골드 묠니르 3D');
 if(costume)canvas.setAttribute('aria-label',host.dataset.costumeLabel||host.getAttribute('aria-label')||'3D');
 host.appendChild(canvas);let gl=null,disposed=false,observer=null,visibility=null,releaseInit=null,shared=null,paintCanvas=null;
 const resources=[];
 function keep(value,method,owner=gl){
  if(shared&&value)resources.push(()=>owner[method](value));
  return value;
 }
 const view={host,id,index,options,pose:{yaw:options.yaw??0,pitch:25,kick:0},inView:!('IntersectionObserver' in root),elapsed:0,lastSeen:performance.now(),lastFrame:0,width:0,height:0,draw(){},setPose(pose){Object.assign(this.pose,pose);this.draw(performance.now());},dispose(){
  if(disposed)return;
  disposed=true;views.delete(view);observer?.disconnect();visibility?.disconnect();host.classList.remove('shop-model-ready');canvas.remove();
  if(shared){
   if(!gl.isContextLost())for(const release of resources)release();
   resources.length=0;releaseShopSurface(shared,view);
  }else gl?.getExtension('WEBGL_lose_context')?.loseContext();
 }};
 views.add(view);
 try{
  const model=await load(id);if(disposed||!host.isConnected){view.dispose();return;}
  releaseInit=await reserveInit();if(disposed||!host.isConnected){view.dispose();return;}
  if(host.closest('#shop-screen,#inventory-screen')&&!options.external){
   paintCanvas=canvas.getContext('2d');
   if(!paintCanvas)throw Error('Canvas unavailable');
   shared=useShopSurface(view);
   gl=shared.gl;
  }else{
   gl=canvas.getContext('webgl',contextOptions);
   if(!gl)throw Error('WebGL unavailable');
   canvas.addEventListener('webglcontextlost',()=>{if(!disposed)park(view);});
  }
  const list=model._previewInstances||(model._previewInstances=instances(model)),box=model._previewBounds||(model._previewBounds=bounds(model,list)),radius=box.radius||1;
  const vertex='attribute vec3 aPosition;attribute vec3 aNormal;attribute vec2 aUV;attribute vec4 aColor;uniform mat4 uModel;uniform mat4 uVP;uniform mat3 uNormal;uniform vec2 uBlink;varying vec3 vPosition;varying vec3 vNormal;varying vec2 vUV;varying vec4 vColor;void main(){vec3 pos=aPosition;pos.y=uBlink.x+(pos.y-uBlink.x)*uBlink.y;vec3 n=aNormal;n.y/=uBlink.y;vec4 p=uModel*vec4(pos,1.0);vPosition=p.xyz;vNormal=normalize(uNormal*n);vUV=aUV;vColor=aColor;gl_Position=uVP*p;}';
  const fragment='precision highp float;varying vec3 vPosition;varying vec3 vNormal;varying vec2 vUV;varying vec4 vColor;uniform vec4 uColor;uniform sampler2D uTexture;uniform bool uTextured;uniform float uRoughness;uniform float uCutoff;uniform vec3 uEye;uniform vec3 uEmission;uniform float uLS;uniform float uLY;uniform bool uStone;vec3 ry(vec3 a){float c=cos(uLY),s=sin(uLY);return vec3(c*a.x+s*a.z,a.y,-s*a.x+c*a.z);}void main(){vec4 t=uTextured?texture2D(uTexture,vUV):vec4(1.0);float alpha=t.a*uColor.a*vColor.a;if(alpha<uCutoff)discard;vec3 base=uColor.rgb*vColor.rgb*(uTextured?pow(t.rgb,vec3(2.2)):vec3(1.0));vec3 n=normalize(vNormal);if(!gl_FrontFacing)n=-n;vec3 l=normalize(ry(vec3(-0.4,0.85,0.8))),fill=normalize(ry(vec3(0.8,0.3,-0.5))),v=normalize(uEye-vPosition),h=normalize(l+v);float diffuse=max(dot(n,l),0.0),d2=max(dot(n,fill),0.0),spec=pow(max(dot(n,h),0.0),mix(8.0,64.0,1.0-max(uRoughness,0.35)))*(uLS);vec3 c=base*(0.62+0.65*diffuse+0.25*d2)+vec3(spec)+uEmission;if(uStone&&uTextured){vec3 clay=t.rgb;float tone=dot(clay,vec3(.25,.62,.13));float vein=smoothstep(.1,.4,clay.r-max(clay.g,clay.b)*1.45)*(1.-smoothstep(.08,.27,clay.g));float strap=smoothstep(.12,.25,clay.g-clay.b)*smoothstep(.55,.75,clay.g/max(clay.r,.001));vec3 st=mix(vec3(.014,.03,.09),vec3(.07,.24,.46),smoothstep(.035,.48,tone));c=pow(clamp(st*(.75+.95*diffuse)+st*.12+vein*vec3(.25,.75,1.)*1.1,0.,1.),vec3(2.2));c=mix(c,vec3(.5,.53,.58)*(.45+.75*diffuse+.2*d2)+vec3(spec),strap)+uEmission;}/* V2119 C 사용자: 상점·보관함 3D 돌주먹도 게임과 같은 색(진한 남색·하늘색 금·은색 띠) */gl_FragColor=vec4(pow(max(c,vec3(0.0)),vec3(1.0/2.2)),alpha);}';
  function shader(type,source){const s=keep(gl.createShader(type),'deleteShader');gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s;}
  const program=keep(gl.createProgram(),'deleteProgram');gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error('3D 그래픽 초기화 실패');gl.useProgram(program);
  const loc={};for(const n of ['uModel','uVP','uNormal','uBlink','uColor','uTexture','uTextured','uRoughness','uCutoff','uEye','uEmission','uLY','uLS','uStone'])loc[n]=gl.getUniformLocation(program,n);
  const attr={};for(const n of ['aPosition','aNormal','aUV','aColor'])attr[n]=gl.getAttribLocation(program,n);
  gl.vertexAttrib4f(attr.aColor,1,1,1,1);
  const uint32=gl.getExtension('OES_element_index_uint');
  const uploadedBuffers=new WeakMap();function buffer(values,target=gl.ARRAY_BUFFER){let cache=uploadedBuffers.get(values);if(!cache){cache=new Map();uploadedBuffers.set(values,cache);}if(cache.has(target))return cache.get(target);const b=keep(gl.createBuffer(),'deleteBuffer');gl.bindBuffer(target,b);gl.bufferData(target,values,gl.STATIC_DRAW);cache.set(target,b);return b;}
  const textures=new Map();
  async function texture(index){if(textures.has(index))return textures.get(index);const request=(async()=>{const image=model.json.images[model.json.textures[index].source];let blob;if(image.bufferView!==undefined){const v=model.json.bufferViews[image.bufferView];blob=new Blob([model.bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength)],{type:image.mimeType||'image/png'});}else if(image.uri&&image.uri.startsWith('data:')){const pair=image.uri.split(',');blob=new Blob([Uint8Array.from(atob(pair[1]),c=>c.charCodeAt(0))],{type:pair[0].slice(5).split(';')[0]});}else throw new Error('이 3D 파일의 텍스처가 내장되어 있지 않습니다.');const url=URL.createObjectURL(blob),img=new Image();try{await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url;});}finally{URL.revokeObjectURL(url);}if(disposed||!host.isConnected||gl.isContextLost())throw Error('Preview no longer active');const tex=keep(gl.createTexture(),'deleteTexture');gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return tex;})();textures.set(index,request);return request;}
  const white=keep(gl.createTexture(),'deleteTexture');gl.bindTexture(gl.TEXTURE_2D,white);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  const draws=[];
  for(const item of list){const p=item.primitive,g=model.json,position=accessor(model,p.attributes.POSITION),count=position.length/3,normal=p.attributes.NORMAL===undefined?new Float32Array(count*3):accessor(model,p.attributes.NORMAL),uv=p.attributes.TEXCOORD_0===undefined?new Float32Array(count*2):accessor(model,p.attributes.TEXCOORD_0);if(p.attributes.NORMAL===undefined)for(let i=0;i<count;i++)normal[i*3+1]=1;
   const mat=g.materials?.[p.material]||{},pbr=mat.pbrMetallicRoughness||{},color=pbr.baseColorFactor||[1,1,1,1];let indices=null,indexType=gl.UNSIGNED_SHORT,indexCount=0;
   if(p.indices!==undefined){const data=accessor(model,p.indices);let max=0;for(const v of data)max=Math.max(max,v);if(max>65535&&!uint32)throw new Error('이 브라우저는 큰 메시를 표시하지 못합니다.');const typed=max>65535?new Uint32Array(data):new Uint16Array(data);indexType=max>65535?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT;indexCount=typed.length;indices=buffer(typed,gl.ELEMENT_ARRAY_BUFFER);}
   const paint=worn&&p.attributes.COLOR_0!==undefined?p.attributes.COLOR_0:null;
   const eyeBounds=worn&&mat.name==='Eye espresso'?g.accessors[p.attributes.POSITION]:null;
   const eyeCenter=eyeBounds?(eyeBounds.min[1]+eyeBounds.max[1])/2:null;
   draws.push({name:item.name,world:item.world,eyeCenter,slotGlow:item.name==='Right recessed bright yellow glowing capsule floor',normalMatrix:normals(item.world),positions:buffer(position),normals:buffer(normal),uv:buffer(uv),paint:paint===null?null:buffer(accessor(model,paint)),paintSize:paint!==null&&g.accessors[paint].type==='VEC3'?3:4,count,indices,indexType,indexCount,mode:p.mode??4,color,emission:(mat.emissiveFactor||[0,0,0]).map(v=>v*(mat.extensions?.KHR_materials_emissive_strength?.emissiveStrength??1)),roughness:pbr.roughnessFactor??.5,double:mat.doubleSided,alpha:mat.alphaMode||'OPAQUE',cutoff:mat.alphaMode==='MASK'?(mat.alphaCutoff??.5):0,texture:pbr.baseColorTexture?await texture(pbr.baseColorTexture.index):white,textured:!!pbr.baseColorTexture});
  }

  gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.uniform1i(loc.uTexture,0);
  function bind(b,id,size){gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(id);gl.vertexAttribPointer(id,size,gl.FLOAT,false,0,0);}
  function bindPart(d){bind(d.positions,attr.aPosition,3);bind(d.normals,attr.aNormal,3);bind(d.uv,attr.aUV,2);if(d.paint)bind(d.paint,attr.aColor,d.paintSize);else gl.disableVertexAttribArray(attr.aColor);if(d.indices)gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,d.indices);}

  // Keep the exact geometry/shader; cache vertex bindings on browsers that support VAOs.
  const vao=gl.getExtension('OES_vertex_array_object');
  if(vao){for(const d of draws){d.vao=keep(vao.createVertexArrayOES(),'deleteVertexArrayOES',vao);vao.bindVertexArrayOES(d.vao);bindPart(d);}vao.bindVertexArrayOES(null);}
  if(disposed||!host.isConnected){view.dispose();return;}
  const height=box.high[1]-box.low[1],pivot=[box.center[0],box.low[1]+height*.08,box.center[2]];
  // Reference video: keep the axle/chassis center fixed, not the asymmetric muzzle bounds.
  const carriage=id==='cannon'?(model._carriageBounds||(model._carriageBounds=bounds(model,list.filter(d=>d.name==='Blue rectangular chassis')))):null;
  const turnCenter=carriage?[carriage.center[0],box.center[1],carriage.center[2]]:box.center;
  let barrelPivot=null,muzzleBase=null;const barrelNames=new Set();
  if(id==='cannon'&&options.external){
   function walk(index,parent,barrel){const node=model.json.nodes[index],world=multiply(parent,transform(node)),inside=barrel||node.name==='BarrelPitchPivot';if(node.name==='BarrelPitchPivot'){barrelPivot=[world[12],world[13],world[14]];muzzleBase=point(world,[0,1.34,0]);}if(inside)barrelNames.add(node.name);for(const c of node.children||[])walk(c,world,inside);}
   for(const n of model.json.scenes[model.json.scene||0].nodes)walk(n,identity(),false);
   view.solveTarget=function(u,v){const c=view.camera;if(!c)return null;const origin=c.eye.map((n,i)=>n+c.right[i]*(u*2-1)*c.half*c.aspect+c.up[i]*(1-v*2)*c.half),t=-origin[1]/c.forward[1],target=origin.map((n,i)=>n+c.forward[i]*t),delta=target.map((n,i)=>n-barrelPivot[i]);return {bodyYaw:Math.atan2(delta[0],delta[2]),pitch:Math.atan2(delta[1],Math.hypot(delta[0],delta[2]))*180/Math.PI};};
  }
  const headBox=id==='goldhammer'?(model._headBounds||(model._headBounds=bounds(model,list.filter(d=>!/handle|grip|neck|pommel/i.test(d.name))))):null;
  const workshopFace=id==='goldhammer'&&options.manual?workshopStrikeFace(model,list,headBox,1):null;
  const workshopHandle=workshopFace?bounds(model,list.filter(d=>/handle|grip|pommel/i.test(d.name))):null;
  const lightning=id==='goldhammer'?strikeLightning(gl,keep):null;
  // Reuse the model's five raised front paw pieces; never redraw or alter the GLB.
  const pawParts=id==='goldhammer'?list.filter(d=>/^Front raised (central paw pad|toe [1-4])$/.test(d.name)):[];
  const pawBox=pawParts.length?bounds(model,pawParts):null;
  const pawDraws=pawBox?draws.filter(d=>/^Front raised (central paw pad|toe [1-4])$/.test(d.name)):[];
  const pawNormal=pawBox?unit([pawBox.center[0]-headBox.center[0],0,pawBox.center[2]-headBox.center[2]]):null;
  if(pawBox)host.dataset.modelPawParts=String(pawDraws.length);
  let nextAction=8000+index*1900+Math.random()*2200,actionStart=-Infinity,actionDirection=0,shots=0,lastQuarter=-1,lastGoldQuarter=-1;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  view.animated=!reduced&&!options.external&&!options.static;
  view.resize=function(){if(!disposed){measureCanvas(view,canvas);if(!options.external&&drawable(view))view.draw(performance.now());}};
  view.draw=function(time){
   if(disposed)return;
   const dpr=Math.min(Math.max(devicePixelRatio||1,2),options.hiDpr?3:2.5),cap=options.maxPixels||512;
   const inventory=options.motion==='inventory',pixelScale=Math.min(dpr,cap/Math.max(1,view.width,view.height));
   const w=Math.max(1,Math.min(cap,Math.round(view.width*pixelScale))),h=Math.max(1,Math.min(cap,Math.round(view.height*pixelScale)));
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
   if(shared){
    if(shared.canvas.width!==w)shared.canvas.width=w;
    if(shared.canvas.height!==h)shared.canvas.height=h;
    gl.useProgram(program);
   }
   gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   const elapsed=view.elapsed;
   const automatic=!options.manual&&!options.external;
   if(!reduced&&automatic&&id==='cannon'){
    const cadence=inventory?inventoryCannonPose(elapsed):null,step=cadence?cadence.step:5000,first=cadence?cadence.first:0,quarter=Math.floor((elapsed-first)/step);
    if(quarter>=0&&quarter>lastQuarter){lastQuarter=quarter;actionStart=first+quarter*step;lastAction=time;shots++;host.dataset.modelActions=String(shots);host.dataset.modelCardinal=String(inventory?(quarter*180)%360:(90+quarter*90)%360);}
   }else if(!reduced&&automatic&&id==='goldhammer'){
    const first=inventory?(Math.PI*2-.7)/(Math.PI*2)*20000:2500,step=inventory?20000:5000,quarter=Math.floor((elapsed-first)/step);
    if(quarter>=0&&quarter>lastGoldQuarter){lastGoldQuarter=quarter;actionStart=first+quarter*step;lastAction=time;shots++;host.dataset.modelActions=String(shots);host.dataset.modelCardinal=String(inventory?0:(45+quarter*90)%360);}
   }
   const duration=id==='cannon'?200:id==='goldhammer'?300:1100,progress=(elapsed-actionStart)/duration;
   const amount=options.external?view.pose.kick:progress>=0&&progress<1?(id!=='hammer'?(progress<.2?progress/.2:Math.pow((1-progress)/.8,2)):Math.sin(Math.PI*progress)):0;
   // Cannon reference: level side -> rear -> opposite side -> muzzle, one turn in 20s.
   let phase=reduced?0:elapsed*Math.PI*2/(costume?14000:20000);
   if((options.motion==='inventory'&&worn)||(outfit&&!options.sway))phase=0; /* V2241 C 사용자: 보관함 가운데 코스튬 3칸은 좌우 흔들림, 아래 보유 아이템 칸은 그대로 멈춤 */ /* V2158 C 사용자: 보관함 코스튬 = 큰 두더지·보유 아이템 칸 모두 돌지 않고 제자리(큰 두더지는 눈만 깜빡). V2159 C: 보유 칸은 motion 값이 없어 outfit 만으로 판단 */
   if(id==='cannon'&&!reduced&&automatic){
    const quarter=Math.floor(elapsed/5000),age=elapsed-quarter*5000;
    // Hold the exact cardinal through the 200ms recoil, then traverse the next quadrant.
    phase=(quarter+Math.max(0,age-200)/4800)*Math.PI/2;
   }
   let yaw=setPiece||outfit?(setPiece?.26:.16)*Math.sin(phase*2):(worn?0:costume?.37:id==='cannon'?Math.PI/2:.7)+phase;
   let pitch=worn||setPiece||outfit?0:costume?.13:id==='cannon'?0:.22;
   if(inventory&&id==='cannon')yaw=inventoryCannonPose(elapsed).yaw;
   if(options.manual||options.external){yaw=view.pose.yaw;pitch=view.pose.cameraPitch??(options.static?.22:options.external?0:.1);}
   // V1810 C 사용자: 상점 단독 타임 키퍼 = 회전 없이 정면, 망토가 윗부분을 축으로 좌우로 흔들림
   const keeperSway=id==='hold-time'&&costume&&!worn&&!setPiece&&!outfit;
   if(keeperSway)yaw=0;
   let motion=identity();
   const about=(p,r)=>multiply(multiply(translation(...p),r),translation(...p.map(v=>-v)));let capeM=null,watchM=null;if(keeperSway&&!reduced){/* 망토: 윗단 축으로 뒤로 펄럭 + 좌우 살짝, 시계: 고리 축 진자, 바늘: 회전 */const ct=[0,1.7,-.96];capeM=about(ct,multiply(rotate([1,0,0],-(.1+.1*Math.sin(elapsed/260))),rotate([0,0,1],.05*Math.sin(elapsed/410))));watchM=about([0,1.46,.97],rotate([0,0,1],.16*Math.sin(elapsed/520)));}
   if(id==='cannon')motion=options.external?multiply(rotate([0,1,0],view.pose.bodyYaw||0),translation(0,0,-radius*.23*amount)):translation(0,0,-radius*.23*amount);
   else if(id==='goldhammer'&&amount)motion=multiply(multiply(translation(...pivot),rotate([1,0,0],amount*.36)),translation(...pivot.map(v=>-v))); // Front (+Z) face has no rubies.
   else if(amount)motion=multiply(multiply(translation(...pivot),rotate([Math.cos(actionDirection),0,Math.sin(actionDirection)],amount*.24)),translation(...pivot.map(v=>-v)));
   if(id==='hammer'&&!options.manual&&!options.external){
    const idleAge=elapsed-(Number.isFinite(actionStart)?actionStart+duration:0),cycle=(idleAge-HAMMER_IDLE.delay)%HAMMER_IDLE.cycle;
    const k=!reduced&&!amount&&idleAge>HAMMER_IDLE.delay&&cycle<HAMMER_IDLE.duration?cycle/HAMMER_IDLE.duration:0;
    const hop=Math.abs(Math.sin(k*Math.PI*2))*.018,roll=Math.PI/12+Math.sin(k*Math.PI*2)*4*Math.PI/180;
    const axis=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];
    const tilt=multiply(multiply(translation(...box.center),rotate(axis,-roll)),translation(...box.center.map(v=>-v)));
    const squash=multiply(multiply(translation(...pivot),scaleMatrix(1+hop*1.5,1-hop*3,1)),translation(...pivot.map(v=>-v)));
    motion=multiply(translation(0,height*hop*3.4,0),multiply(tilt,multiply(squash,motion)));
    host.dataset.modelRoll=String(roll);host.dataset.modelHop=String(hop);
    host.style.setProperty('--shop-shadow-scale',String(1-hop*8));host.style.setProperty('--shop-shadow-opacity',String(.32-hop*5));
   }
   if(inventory&&id==='goldhammer'){const axis=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];motion=multiply(multiply(multiply(translation(...box.center),rotate(axis,-Math.PI/12)),translation(...box.center.map(v=>-v))),motion);}
   if(options.roll){const axis=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];motion=multiply(multiply(multiply(translation(...box.center),rotate(axis,-options.roll*Math.PI/180)),translation(...box.center.map(v=>-v))),motion);}
   let barrelMotion=null;
   if(barrelPivot){const angle=(25-view.pose.pitch)*Math.PI/180;barrelMotion=multiply(motion,multiply(multiply(translation(...barrelPivot),rotate([1,0,0],angle)),translation(...barrelPivot.map(v=>-v))));}
   if(id!=='hammer'){host.style.setProperty('--shop-shadow-scale',String(1+amount*.06));host.style.setProperty('--shop-shadow-opacity',String(.32+amount*.08));}
   const aspect=inventory?(view.aspect||120/110):view.width/Math.max(1,view.height),fov=Math.PI/5,limit=2*Math.atan(Math.tan(fov/2)*Math.min(1,aspect));
   const distance=radius/Math.sin(limit/2)*(costume?.96:.9) /* V2241 C 사용자: 상점 도복 = 세이프 찬스처럼 360도 회전(옛 글러브 도복용 흔들림·확대 삭제) */;
   const verticalFit=setPiece?(setForeground?.56:.62):.623;
   const framed=worn||setPiece||outfit;
   const half=framed?Math.max(height*verticalFit,Math.hypot(box.high[0]-box.low[0],box.high[2]-box.low[2])*.54/aspect,outfit?1.72/aspect:0):radius*.8;
   const centerY=setPiece?(setForeground?box.low[1]+half*.92:box.high[1]-half*.74):outfit?box.center[1]:box.low[1]+half*.84;
   const target=framed?[turnCenter[0],centerY,turnCenter[2]]:turnCenter;
   const eye=[target[0]+Math.sin(yaw)*Math.cos(pitch)*distance,target[1]+Math.sin(pitch)*distance,target[2]+Math.cos(yaw)*Math.cos(pitch)*distance];
   const near=Math.max(radius*.1,distance-radius*2),far=distance+radius*2;
   const projection=options.external||framed?orthographic(half,aspect,near,far):perspective(fov,aspect,near,far);
   // V1809 C 사용자: 코스튬 아이템 크게 — options.zoom 만큼 키우되, 모델 상자가 그림 칸 90%를 넘지 않게 상한(도는 상점은 한 바퀴 전체, 나머지는 지금 각도), 지금보다 작아지지는 않음
   if(options.zoom){if(view._fitAspect!==aspect){let e=0,ec=0,y0=1,y1=0; /* ec = 대각선까지(비스듬히 돌 때도 카드 안) */for(let k=0;k<(framed||keeperSway?1:8);k++){const a=yaw+k*Math.PI/4,ey=[target[0]+Math.sin(a)*Math.cos(pitch)*distance,target[1]+Math.sin(pitch)*distance,target[2]+Math.cos(a)*Math.cos(pitch)*distance],m=multiply(projection,lookAt(ey,target));const c=box.center,pts=[];for(const y of [box.low[1],box.high[1]])if(framed){for(const x of [box.low[0],box.high[0]])for(const z of [box.low[2],box.high[2]])pts.push([x,y,z]);}else pts.push([box.low[0],y,c[2]],[box.high[0],y,c[2]],[c[0],y,box.low[2]],[c[0],y,box.high[2]]);for(const pt of pts){const q=projectPoint(m,pt);e=Math.max(e,Math.abs(q.x-.5),Math.abs(q.y-.5));y0=Math.min(y0,q.y);y1=Math.max(y1,q.y);}if(!framed&&!keeperSway)for(const x of [box.low[0],box.high[0]])for(const y of [box.low[1],box.high[1]])for(const z of [box.low[2],box.high[2]]){const q=projectPoint(m,[x,y,z]);ec=Math.max(ec,Math.abs(q.x-.5),Math.abs(q.y-.5));y0=Math.min(y0,q.y);y1=Math.max(y1,q.y);}}view._fit=options.uniformFit?(keeperSway?options.uniformFit*.84*1.1*1.05/Math.max(e,.01):options.uniformFit/Math.max(e,ec,.01)):Math.min(Math.max(1,Math.min(options.zoom,.45/Math.max(e,.01)))*(options.rel||1),ec?(options.capFill||.6)/ec:Infinity);view._offY=options.uniformFit?-view._fit*(1-y0-y1):0;view._fitAspect=aspect;}projection[0]*=view._fit;projection[5]*=view._fit;if(view._offY){const o=view._offY;projection[1]+=o*projection[3];projection[5]+=o*projection[7];projection[9]+=o*projection[11];projection[13]+=o*projection[15];}}
   if(outfit)projection[5]*=1.12;
   const vp=multiply(projection,lookAt(eye,target));
   if(workshopFace){const matrix=multiply(vp,motion),p=workshopFace.point,c=workshopHandle.center;
    view.strikeContact={point:projectPoint(matrix,p),world:p,
     handleTop:projectPoint(matrix,[c[0],workshopHandle.high[1],c[2]]),handleEnd:projectPoint(matrix,[c[0],workshopHandle.low[1],c[2]])};}
   if(options.external){const forward=unit(target.map((n,i)=>n-eye[i])),right=unit(cross(forward,[0,1,0])),up=cross(right,forward);view.camera={eye,forward,right,up,half:radius*.8,aspect};}
   gl.uniformMatrix4fv(loc.uVP,false,vp);gl.uniform3fv(loc.uEye,eye);gl.uniform1f(loc.uLS,id==='alipunch'?.08:costume?0:.48);gl.uniform1i(loc.uStone,id==='alipunch');gl.uniform1f(loc.uLY,id==='alipunch'?yaw:0);
   gl.uniform2f(loc.uBlink,0,1);
   const blinkTime=(elapsed%3900-3000)/210;
   const eyeHeight=worn&&!reduced&&blinkTime>0&&blinkTime<1?1-.92*Math.sin(Math.PI*blinkTime)**2:1;
   const slotLight=.8+.2*Math.sin(elapsed*Math.PI*2/1800);
   const pawAge=elapsed-actionStart-60,pawTime=pawAge/480;
   const pawActive=!!pawBox&&!reduced&&pawTime>=0&&pawTime<1;
   const pawFlash=pawActive&&pawAge<150;
   function drawPart(d,world,color,emission,normal){if(d.double)gl.disable(gl.CULL_FACE);else gl.enable(gl.CULL_FACE);gl.uniformMatrix4fv(loc.uModel,false,world);gl.uniformMatrix3fv(loc.uNormal,false,normal||normals(world));gl.uniform4fv(loc.uColor,color);gl.uniform3fv(loc.uEmission,emission);gl.uniform1f(loc.uRoughness,d.roughness);gl.uniform1f(loc.uCutoff,d.cutoff);gl.uniform1i(loc.uTextured,d.textured);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,d.texture);if(vao)vao.bindVertexArrayOES(d.vao);else bindPart(d);if(d.indices)gl.drawElements(d.mode,d.indexCount,d.indexType,0);else gl.drawArrays(d.mode,0,d.count);}
   const staticPose=costume||id==='goldhammer'&&!inventory&&!options.roll&&!amount,staticNormals=staticPose||id==='cannon'&&!options.roll&&!options.external;
   for(const d of draws){
    const red=pawFlash&&pawDraws.includes(d),barrel=barrelMotion&&barrelNames.has(d.name);
    const blinking=d.eyeCenter!==null&&eyeHeight<1;
    if(blinking)gl.uniform2f(loc.uBlink,d.eyeCenter,eyeHeight);
    let kw=null;if(capeM&&/cape/i.test(d.name))kw=multiply(capeM,d.world);else if(watchM&&/watch|clock|dial|hand/i.test(d.name)){const hand=/second hand/i.test(d.name)?-elapsed/8000*Math.PI*2:/minute hand/i.test(d.name)?-elapsed/60000*Math.PI*2:0;kw=multiply(watchM,hand?multiply(d.world,rotate([0,0,1],hand)):d.world);}
    if(kw){drawPart(d,kw,d.color,d.emission,null);if(blinking)gl.uniform2f(loc.uBlink,0,1);continue;}
    drawPart(d,staticPose?d.world:multiply(barrel?barrelMotion:motion,d.world),red?[.9,.008,.015,1]:d.color,red?[.42,.005,.008]:id==='goldhammer'&&d.slotGlow?[.8*slotLight,.5*slotLight,.015]:d.emission,staticNormals&&!barrel?d.normalMatrix:null);
    if(blinking)gl.uniform2f(loc.uBlink,0,1);
   }
   if(muzzleBase){const matrix=multiply(vp,barrelMotion),end=muzzleBase.map((n,i)=>n+(n-barrelPivot[i])*.2),tip=projectPoint(matrix,end);view.muzzle=projectPoint(matrix,muzzleBase);view.breech=projectPoint(vp,barrelPivot);view.projectedAim=Math.atan2(tip.y-view.muzzle.y,tip.x-view.muzzle.x)*180/Math.PI;}
   if(pawActive){
    const ease=1-Math.pow(1-pawTime,3),size=1+ease*.85,travel=radius*(.018+ease*.28);
    const c=pawBox.center,offset=pawNormal.map(v=>v*travel);
    const burst=multiply(motion,multiply(translation(...c.map((v,i)=>v+offset[i])),multiply(scaleMatrix(size,size,size),translation(...c.map(v=>-v)))));
    gl.depthMask(false);
    for(const d of pawDraws)drawPart(d,multiply(burst,d.world),[.95,.008,.018,Math.pow(1-pawTime,1.5)*.9],[.38,.006,.009]);
    gl.depthMask(true);
   }
   if(vao)vao.bindVertexArrayOES(null);
   host.dataset.modelPaw=String(pawActive);host.dataset.modelPawScale=String(pawActive?1+(1-Math.pow(1-pawTime,3))*.85:1);
   host.dataset.modelYaw=String(yaw);host.dataset.modelPitch=String(pitch);host.dataset.modelTurnCenter=JSON.stringify(turnCenter);host.dataset.modelFrame=String((+host.dataset.modelFrame||0)+1);
   const effect=!!lightning&&(view.pose.zap||progress>=.12&&progress<.9);
   if(effect)lightning(multiply(vp,motion),headBox,Math.floor(progress*12)+shots*17,w,h,dpr,program);
   host.dataset.modelFx=String(effect);
   if(options.shopCaption&&id==='goldhammer'&&w>1&&h>1&&host._shopOpaqueSize!==w+':'+h){
    // 최초 표시·해상도 변경 시만 읽어 실제로 보이는 몸체 경계를 저장한다.
    const rgba=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
    let x0=w,y0=h,x1=-1,y1=-1;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(rgba[(y*w+x)*4+3]>32){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
    if(x1>=x0){host._shopOpaqueBounds={left:x0/w,right:(x1+1)/w,top:1-(y1+1)/h,bottom:1-y0/h};host._shopOpaqueSize=w+':'+h;}
   }
   if(shared){
    paintCanvas.clearRect(0,0,w,h);
    paintCanvas.drawImage(shared.canvas,0,0);
   }
   if((inventory||options.manual||options.shopCaption)&&options.onFrame){const matrix=multiply(vp,motion),points=[];for(const x of [box.low[0],box.high[0]])for(const y of [box.low[1],box.high[1]])for(const z of [box.low[2],box.high[2]])points.push(projectPoint(matrix,[x,y,z]));options.onFrame({left:Math.min(...points.map(p=>p.x)),right:Math.max(...points.map(p=>p.x)),top:Math.min(...points.map(p=>p.y)),bottom:Math.max(...points.map(p=>p.y)),hop:+host.dataset.modelHop||0,recoil:amount});}
  };
  host.classList.add('shop-model-ready');host.dataset.model=id;view.elapsed=0;view.lastSeen=performance.now();measureCanvas(view,canvas);view.draw(view.lastSeen);
  observer=new ResizeObserver(()=>{if(!disposed)view.resize();});observer.observe(host);
  if('IntersectionObserver' in root){visibility=new IntersectionObserver(entries=>{if(disposed)return;view.inView=entries.some(e=>e.isIntersecting&&e.intersectionRatio>0);view.lastSeen=performance.now();if(view.inView){view.resize();if(!reduced)start();}},{threshold:0});visibility.observe(host);}
  if(!reduced)start();
  return view;
 }catch(error){if(!disposed&&host.isConnected)host.dataset.modelError=error.message;view.dispose();}finally{if(releaseInit)releaseInit();}
}
function inventoryVisible(host,near){
 const screen=host.closest('#inventory-screen');
 if(!host.isConnected||document.hidden||!screen||screen.hidden||(activeScreen&&screen.id!==activeScreen))return false;
 const rect=host.getBoundingClientRect(),clip=host.closest('.iw-pages,.ks-case')?.getBoundingClientRect();
 const ahead=near&&clip?clip.width:0;
 return !!(clip&&rect.width>0&&rect.height>0&&clip.width>0&&clip.height>0&&rect.right>clip.left-ahead&&rect.left<clip.right+ahead&&rect.bottom>clip.top&&rect.top<clip.bottom);
}
function createVisible(host,id,options){
 host._moleModelDefinition={id,options};
 if(options.motion!=='inventory'||!host.closest('#inventory-screen')||!('IntersectionObserver' in root))return create(host,id,0,options); /* V2241 C: 강화하기 화면의 진열장 두더지는 보관함 밖이라 바로 그림 */
 return new Promise(resolve=>{
  const observer=new IntersectionObserver(()=>{if(inventoryVisible(host,true))begin();},{threshold:0,rootMargin:'0px 100%'});
  const record={observer,resolve,start:begin};
  function begin(){if(waiting.get(host)!==record)return;observer.disconnect();waiting.delete(host);if(host.isConnected)create(host,id,0,options).then(resolve);else resolve();}
  waiting.set(host,record);observer.observe(host);if(inventoryVisible(host,true))begin();
 });
}
function refreshInventory(host){
 for(const [element,record] of [...waiting])if(host.contains(element)&&inventoryVisible(element,true))record.start();
 for(const v of views)if(host.contains(v.host)&&v.options.motion==='inventory'){const wasVisible=v.inView;v.inView=inventoryVisible(v.host);if(v.inView!==wasVisible)v.lastSeen=performance.now();v.resize?.();}
 start();
}
function retryWithin(container){for(const host of container.querySelectorAll('[data-model-error]')){const record=host._moleModelDefinition;if(!record)continue;delete host.dataset.modelError;createVisible(host,record.id,record.options).catch(()=>{});}}
function snapshot(preview){
 for(const v of views){
  const setMatch=v.options.setPiece?'[data-costume-set-item]':':not([data-costume-set-item])';
  const host=preview.querySelector('.shop-model-ready[data-model="'+v.id+'"]'+setMatch),target=host?.querySelector('canvas');
  if(!target||!v.host.classList.contains('shop-model-ready'))continue;
  try{
   v.draw(performance.now());
   const img=document.createElement('img');img.className='shop-model-canvas shop-model-snapshot';img.alt='';
   img.src=v.host.querySelector('canvas').toDataURL('image/png');target.replaceWith(img);
  }catch(error){target.remove();host.classList.remove('shop-model-ready');}
 }
}
function clear(){for(const v of [...views])if(v.host.closest('#shop-screen'))v.dispose();for(const host of dormant.keys())if(host.closest('#shop-screen'))dormant.delete(host);if(!views.size){if(frameId)cancelAnimationFrame(frameId);frameId=0;lastTick=0;}}
function park(view){
 const {host,id,index,options,elapsed}=view;
 if(options.manual)delete host.dataset.gloveMounted;
 else dormant.set(host,{id,index,options,elapsed});
 view.dispose();
}
function resume(host,record){
 dormant.delete(host);
 delete host.dataset.modelError;
 create(host,record.id,record.index,record.options).then(view=>{
  if(view){view.elapsed=record.elapsed;view.draw(performance.now());}
  else if(host.isConnected&&!dormant.has(host))dormant.set(host,record);
 });
}
function activateScreen(id){
 activeScreen=id;
 const now=performance.now();
 for(const v of [...views]){
  v.lastSeen=now;
  const screen=v.host.closest('#shop-screen,#inventory-screen,#workshop-screen,#game-screen');
  if(screen&&screen.id!==id&&!v.options.external&&(!v.options.manual||screen.id==='shop-screen'||screen.id==='inventory-screen'))park(v);
 }
 for(const [host,record] of [...dormant]){
  if(!host.isConnected){dormant.delete(host);continue;}
  if(host.closest('#shop-screen,#inventory-screen,#workshop-screen,#game-screen')?.id===id&&!host.closest('.shop-pane-staged'))resume(host,record);
 }
 if(frameId){cancelAnimationFrame(frameId);frameId=0;}
 start();
}
function attach(cards,weapons,onFrame,retain){
 if(!retain)clear();
 const jobs=[], staged=cards.classList.contains('shop-pane-staged');
 cards.querySelectorAll('.shop-card--weapon-product').forEach((card,index)=>{
  const id=weapons[index]?.id;
  const host=card.querySelector('.shop-card-img-box,.shop-card-badge--default-weapon');
  if(!host||!paths[id]||id==='alipunch')return;
  const options=onFrame?{shopCaption:true,onFrame:bounds=>onFrame(host,bounds)}:{};
  if(staged){
   dormant.set(host,{id,index,options,elapsed:0});
   load(id).catch(()=>{});
  }else jobs.push(create(host,id,index,options));
 });
 if(!staged)jobs.push(...attachGloves(cards));
 return Promise.all(jobs);
}
// 원본 그림의 동작은 유지하며 상점 재질과 조명을 공유한다.
// V2262 C 사용자: 무기 → 스킬로 바꾸면 옛 사진(좌우 반대)이 먼저 보였다가 3D 로 바뀜 → 한 번 찍은 3D 주먹 그림을 바로 씀
let gloveShot=null;
function showGloveShot(host){const img=gloveShot.img.cloneNode();host.querySelectorAll('.shop-model-snapshot').forEach(e=>e.remove());host.appendChild(img);host.classList.add('shop-model-ready');return img;}
function attachGloves(container){
 const yaw = 155 * Math.PI / 180;
 const jobs=[];for(const host of container.querySelectorAll('.king-glove:not([data-glove-mounted])')){
  host.dataset.gloveMounted='true';if(gloveShot&&host.closest('#inventory-screen')){showGloveShot(host);if(gloveShot.width>=host.clientWidth*Math.min(2,root.devicePixelRatio||1)*.9){host.dispatchEvent(new Event('king-glove-ready',{bubbles:true}));continue;}}
  jobs.push(create(host,'alipunch',0,{manual:true,static:true,yaw,maxPixels:1024,hiDpr:true}) /* V1808 C 사용자: 돌주먹 고해상도(⑥) */.then(view=>{
   if(!view||!host.isConnected)return;
   view.pose.cameraPitch=0;
   // 표면은 상점 셰이더로 한 번 렌더한다. 움직임은 기존 CSS가 맡아 GPU를 계속 점유하지 않는다.
   const resize=view.resize;let captured=false;
   view.resize=function(){
    if(captured)return;resize();if(!host.clientWidth||!host.clientHeight)return;
    view.draw(performance.now());const canvas=host.querySelector('canvas');if(!canvas)return;
    const snapshot=document.createElement('img');snapshot.alt='';snapshot.className='shop-model-canvas shop-model-snapshot';
    snapshot.onload=()=>host.dispatchEvent(new Event('king-glove-ready',{bubbles:true}));
    snapshot.src=canvas.toDataURL('image/png');captured=true;const width=canvas.width;view.dispose();host.querySelectorAll('.shop-model-snapshot').forEach(e=>e.remove());host.appendChild(snapshot);host.classList.add('shop-model-ready');if(host.closest('#inventory-screen')&&(!gloveShot||width>gloveShot.width))gloveShot={img:snapshot,width};
   };view.resize();
  }));
 }return jobs;
}
function activateShop(cards){
 // Staged tabs keep their data and fallback artwork, freeing contexts for the visible tab.
 for(const v of [...views])if(v.host.closest('#shop-screen')&&!cards.contains(v.host)&&v.host.closest('.shop-pane-staged'))park(v);
 for(const [host,record] of [...dormant])if(cards.contains(host))resume(host,record);
 if(cards.querySelector('.shop-card--weapon-product'))attachGloves(cards);
 for(const host of cards.querySelectorAll('[data-shop-costume-model]:not([data-costume-mounted])')){
  host.dataset.costumeMounted='true';
  delete host.dataset.modelError;
  create(host,host.dataset.shopCostumeModel,0,{maxPixels:384,setPiece:host.hasAttribute('data-costume-set-item'),zoom:host.hasAttribute('data-costume-set-item')?0:costumeZoom(host.dataset.shopCostumeModel),uniformFit:.6}).then(view=>{
   if(!view&&host.isConnected&&!dormant.has(host))delete host.dataset.costumeMounted;
  });
 }
 for(const v of views)if(cards.contains(v.host)){v.lastSeen=performance.now();v.inView=true;v.resize?.();}
 start();
}
// V1809 C 사용자: 코스튬 아이템 크게(타임 키퍼=홀드 타임은 1.3배 더), 상한은 draw 의 칸 맞춤
function costumeZoom(id){return id==='hold-time'?3*1.3:3;}
// V1809 C 사용자: 몸통 기준으로 세이프 찬스와 크기 맞춤(캡처 보며 조정), 상점은 더 크게
function costumeRel(id,shop){return shop?1:({'hold-time':.8,'double-hit':.82,'safe-chance':.86})[id]||1;} /* V2241 C 사용자: 보관함 도복 조금 작게(칸 안 겹치게), 세이프 찬스도 조금 작게 */
function attachInventoryOutfits(container){
 for(const host of container.querySelectorAll('[data-inv-outfit]:not([data-costume-mounted])')){
  host.dataset.costumeMounted='true';
  create(host,host.dataset.invOutfit,0,{maxPixels:256,inventoryPiece:true,sway:!!host.closest('.cs-card-char'),zoom:costumeZoom(host.dataset.invOutfit),rel:costumeRel(host.dataset.invOutfit,false)}).then(view=>{
   if(!view&&host.isConnected)delete host.dataset.costumeMounted;
  });
 }
}
root.MoleGame=root.MoleGame||{};root.MoleGame.ShopModels={attach,clear,snapshot,activate:activateShop};
root.MoleGame.CostumeModels={attachOutfits:attachInventoryOutfits,create:(host,id)=>createVisible(host,id+'-worn',{motion:'inventory',maxPixels:512})};
root.MoleGame.WeaponModels={attachGloves,loadModel:load,create:(host,id,options={})=>createVisible(host,id,options),preload:()=>Promise.all(Object.keys(paths).map(load)),retryWithin,refreshWithin:refreshInventory,setActiveScreen:activateScreen,stats:()=>[...views].map(v=>({screen:v.host.closest('#shop-screen,#inventory-screen,#workshop-screen,#game-screen')?.id,animated:v.animated,drawable:!!drawable(v),frames:+v.host.dataset.modelFrame||0})),clearWithin:host=>{for(const v of [...views])if(host.contains(v.host))v.dispose();for(const element of dormant.keys())if(host.contains(element))dormant.delete(element);for(const [element,record] of waiting)if(host.contains(element)){record.observer.disconnect();record.resolve();waiting.delete(element);}}};
new MutationObserver(()=>{for(const v of [...views])if(!v.host.isConnected)v.dispose();for(const host of dormant.keys())if(!host.isConnected)dormant.delete(host);for(const [host,record] of waiting)if(!host.isConnected){record.observer.disconnect();record.resolve();waiting.delete(host);}}).observe(document.body,{childList:true,subtree:true});
})(window);
