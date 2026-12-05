/* The plaza rig's full-body poses are shared by instanced walkers. */
(function(root){'use strict';const MG=root.MoleGame,AP=MG.MoleAppearances;
 const angle={up:0,right:-Math.PI/2,down:Math.PI,left:Math.PI/2};
 async function geometry(signal){
  const options={signal,headers:{'X-Mole-Asset-Preparation':'1'}},base='assets/neon-snake-plaza-v1/',manifest=await fetch(base+'geometry.json',options).then(r=>{if(!r.ok)throw Error('Snake geometry '+r.status);return r.json();});
  let bytes;if(typeof DecompressionStream==='function'){const r=await fetch(base+'geometry.bin.gz',options);if(!r.ok)throw Error('Snake geometry '+r.status);bytes=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();}else{const r=await fetch(base+'geometry.bin',options);if(!r.ok)throw Error('Snake geometry '+r.status);bytes=await r.arrayBuffer();}
  if(bytes.byteLength!==manifest.byteLength)throw Error('Incomplete snake geometry');
  const packing={positions:[Int16Array,8192],normals:[Int8Array,127],colors:[Uint8Array,255],indices:[Uint16Array,1]};
  function readMesh(key){return Object.fromEntries(Object.entries(manifest.meshes[key]).map(([name,{offset,length}])=>{
   const [Type,scale]=packing[name],values=new Type(bytes,offset,length);
   return [name,name==='indices'?values:Float32Array.from(values,value=>value/scale)];
  }));}
  return {
   styles:AP.styles.map(id=>({walk:Array.from({length:manifest.walkFrames},(_,i)=>readMesh(id+'-walk-'+i)),idle:readMesh(id+'-idle'),happy:readMesh(id+'-happy')})),
   walkDuration:manifest.walkDuration,eat:readMesh('leader-eat'),hurt:readMesh('leader-hurt')
  };
 }
 function sphere(rx,ry,rz,color,offset=[0,0,0]){const p=[],n=[],c=[],vertex=(u,v)=>{const a=u*Math.PI*2,b=v*Math.PI,x=Math.sin(b)*Math.cos(a),y=Math.cos(b),z=Math.sin(b)*Math.sin(a);p.push(offset[0]+x*rx,offset[1]+y*ry,offset[2]+z*rz);n.push(x/rx,y/ry,z/rz);c.push(...color);};for(let y=0;y<6;y++)for(let x=0;x<10;x++)for(const [u,v]of [[x,y],[x+1,y],[x+1,y+1],[x,y],[x+1,y+1],[x,y+1]])vertex(u/10,v/6);return{positions:new Float32Array(p),normals:new Float32Array(n),colors:new Float32Array(c)};}
 function worm(gold){const p=[],n=[],c=[];for(let i=0;i<6;i++){const s=sphere(.075,.065,.075,gold?[1,.65,.08]:[.34,.14,.065],[Math.sin(i*.6)*.045,.08,(i-2.5)*.09]);p.push(...s.positions);n.push(...s.normals);c.push(...s.colors);}return{positions:new Float32Array(p),normals:new Float32Array(n),colors:new Float32Array(c)};}
 async function create(canvas,onLost,signal){const gl=canvas.getContext('webgl2',{alpha:false,antialias:true});if(!gl)throw Error('WebGL2 unavailable');gl.clearColor(.66,.86,.72,1);gl.clear(gl.COLOR_BUFFER_BIT);let disposed=false;const buffers=[],vaos=[],shaders=[];let data=await geometry(signal);if(!canvas.isConnected)throw Error('Game closed during model load');
  function shader(type,src){const s=gl.createShader(type);shaders.push(s);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
  let program=null;try{program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,`#version 300 es
precision highp float;layout(location=0)in vec3 p;layout(location=1)in vec3 normal;layout(location=2)in vec3 color;layout(location=3)in vec4 instance;layout(location=4)in float height;uniform float span;out vec3 N,C;void main(){float a=instance.z,c=cos(a),s=sin(a);vec3 v=p*instance.w;v=vec3(c*v.x+s*v.z,v.y,-s*v.x+c*v.z);N=vec3(c*normal.x+s*normal.z,normal.y,-s*normal.x+c*normal.z);C=color;v+=vec3(instance.x,height,instance.y);gl_Position=vec4(v.x*2./span,-(v.z-v.y*.50)*2./span,.5-(v.y+v.z*.50)*.04,1.);}`));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;in vec3 N,C;out vec4 frag;void main(){float l=.50+.50*max(0.,dot(normalize(N),normalize(vec3(-.3,1.,.6))));frag=vec4(pow(max(C*l,vec3(0.)),vec3(1./2.2)),1.);}`));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));const span=gl.getUniformLocation(program,'span');
  const sharedBuffers=new WeakMap();function buffer(array,usage=gl.STATIC_DRAW){if(sharedBuffers.has(array)){const b=sharedBuffers.get(array);gl.bindBuffer(gl.ARRAY_BUFFER,b);return b;}const b=gl.createBuffer();sharedBuffers.set(array,b);buffers.push(b);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,array,usage);return b;}
  const instances=new Float32Array(144*5),ib=buffer(instances,gl.DYNAMIC_DRAW);
  function mesh(d){const vao=gl.createVertexArray();vaos.push(vao);gl.bindVertexArray(vao);[d.positions,d.normals,d.colors].forEach((a,i)=>{buffer(a);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,0,0);});gl.bindBuffer(gl.ARRAY_BUFFER,ib);gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,4,gl.FLOAT,false,20,0);gl.vertexAttribDivisor(3,1);gl.enableVertexAttribArray(4);gl.vertexAttribPointer(4,1,gl.FLOAT,false,20,16);gl.vertexAttribDivisor(4,1);let index=null;if(d.indices){if(sharedBuffers.has(d.indices))index=sharedBuffers.get(d.indices);else{index=gl.createBuffer();sharedBuffers.set(d.indices,index);buffers.push(index);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,d.indices,gl.STATIC_DRAW);}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);}return{vao,count:d.indices?d.indices.length:d.positions.length/3,index};}
  const styles=data.styles.map(style=>({walk:style.walk.map(mesh),idle:mesh(style.idle),happy:mesh(style.happy)}));
  const walkDuration=data.walkDuration,eatPose=mesh(data.eat),hurtPose=mesh(data.hurt),worms=[mesh(worm(false)),mesh(worm(true))];
  const tile=[[.65,.87,.74],[.58,.78,.92],[.86,.68,.86]].map(color=>mesh({positions:new Float32Array([-.5,0,-.5,.5,0,-.5,.5,0,.5,-.5,0,-.5,.5,0,.5,-.5,0,.5]),normals:new Float32Array(Array(6).fill([0,1,0]).flat()),colors:new Float32Array(Array(6).fill(color).flat())}));data=null;let lastFood=null,foodTime=0,drawCalls=0,triangles=0;
  function draw(m,items){if(!items.length)return;for(let i=0;i<items.length;i++)instances.set(items[i],i*5);gl.bindBuffer(gl.ARRAY_BUFFER,ib);gl.bufferSubData(gl.ARRAY_BUFFER,0,instances.subarray(0,items.length*5));gl.bindVertexArray(m.vao);if(m.index)gl.drawElementsInstanced(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0,items.length);else gl.drawArraysInstanced(gl.TRIANGLES,0,m.count,items.length);drawCalls++;triangles+=m.count/3*items.length;}
  function render(s,time,fx={}){if(disposed)return;const n=MG.NeonSnakeCore.ARENAS[s.arenaId].size,r=canvas.getBoundingClientRect(),size=Math.max(1,Math.round(Math.min(r.width,r.height)*Math.min(root.devicePixelRatio||1,1.5)));if(canvas.width!==size||canvas.height!==size){canvas.width=canvas.height=size;}gl.viewport(0,0,size,size);const bg=n<=7?[.66,.86,.72]:n<=10?[.57,.77,.9]:[.83,.65,.86];gl.clearColor(...bg,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.useProgram(program);gl.uniform1f(span,n);drawCalls=0;triangles=0;const center=(n-1)/2,tiles=[];for(let y=0;y<n;y++)for(let x=0;x<n;x++)tiles.push([x-center,y-center,0,.97,-.06]);draw(tile[n<=7?0:n<=10?1:2],tiles);
   const happy=s.finalResult==='perfectClear',eating=time<(fx.eatUntil||0),groups=new Map();
   const progress=fx.progress??1,turn=Math.min(1,progress*2.5);
   for(let i=0;i<s.body.length;i++){
    const point=s.body[i],previous=fx.previousBody?.[i]||point;
    const facing=angle[s.facing[i]],oldFacing=angle[fx.previousFacing?.[i]]??facing;
    const difference=facing-oldFacing;
    const heading=oldFacing+Math.atan2(Math.sin(difference),Math.cos(difference))*turn;
    const style=styles[i===0?0:(i-1)%styles.length];
    const phase=(time/walkDuration+(i%4)*.25)%1;
    let pose=fx.walking?style.walk[Math.floor(phase*style.walk.length)]:style.idle;
    if(happy)pose=style.happy;
    else if(i===0&&s.finalResult==='gameOver')pose=hurtPose;
    else if(i===0&&eating&&progress>=.8)pose=eatPose;
    if(!groups.has(pose))groups.set(pose,[]);
    const x=previous.x+(point.x-previous.x)*progress;
    const z=previous.y+(point.y-previous.y)*progress;
    const bounce=happy?Math.sin(time*9+i*.4)*.035:0;
    groups.get(pose).push([x-center,z-center,heading,.74,.01+bounce]);
   }
   for(const [pose,items] of groups)draw(pose,items);
   if(s.food){if(lastFood!==s.food){lastFood=s.food;foodTime=time;}const emerge=Math.min(1,(time-foodTime)/.3);draw(worms[s.food.kind==='golden'?1:0],[[s.food.x-center+Math.sin(time*5)*.015,s.food.y-center,Math.sin(time*3)*.06,1,-.23+(emerge*.25)]]);}else lastFood=null;
  }
  function dispose(){if(disposed)return;disposed=true;vaos.forEach(x=>gl.deleteVertexArray(x));buffers.forEach(x=>gl.deleteBuffer(x));shaders.forEach(x=>gl.deleteShader(x));gl.deleteProgram(program);canvas.removeEventListener('webglcontextlost',lost);gl.getExtension('WEBGL_lose_context')?.loseContext();}
  function lost(e){e.preventDefault();onLost?.();}canvas.addEventListener('webglcontextlost',lost);return{render,dispose,stats:()=>({drawCalls,trianglesAtLastFrame:triangles,sharedHeadVariants:styles.length,gpuBuffers:buffers.length})};
  }catch(e){vaos.forEach(x=>gl.deleteVertexArray(x));buffers.forEach(x=>gl.deleteBuffer(x));shaders.forEach(x=>gl.deleteShader(x));if(program)gl.deleteProgram(program);throw e;}
 }
 MG.NeonSnakeRenderer={create};
})(window);
