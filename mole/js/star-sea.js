/* V2293 C 정답 카드 뒤 밤바다 — 달빛 길이 물결 따라 부서짐. 띠만큼만 그려 가벼움 */
(function (root) {
  'use strict';
  const vertex = '#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}';
  const fragment = `#version 300 es
precision highp float;uniform vec2 size;uniform float time,moon;out vec4 color;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float wave(vec2 p){float h=0.,a=.55;mat2 turn=mat2(.8,.6,-.6,.8);vec2 drift=vec2(.5,1.3)*time;
 for(int i=0;i<5;i++){float n=noise(p+drift);h+=a*(1.-abs(2.*n-1.));p=turn*p*1.95;drift=drift.yx*1.25;a*=.5;}return h;}
void main(){
 vec2 uv=vec2(gl_FragCoord.x/size.x,1.-gl_FragCoord.y/size.y);
 float down=uv.y+.012,far=.34/down;                       // 수평선에서 내려올수록 가까움
 vec2 sea=vec2((uv.x-.5)*far*size.x/size.y*.62,far)*5.2;
 float blur=clamp(far*.05,0.,1.);
 float h=wave(sea),dx=wave(sea+vec2(.09,0.))-h,dy=wave(sea+vec2(0.,.09))-h;
 float slope=dy*(1.-blur*.75);
 vec3 deep=vec3(.015,.07,.19),lit=vec3(.10,.36,.60),haze=vec3(.17,.31,.56);
 vec3 c=mix(deep,lit,clamp(h*.78-.18+slope*2.2,0.,1.)*(.6+.4*uv.y));
 c+=vec3(.12,.46,.56)*pow(clamp(h-.52,0.,1.),1.6)*uv.y*1.7;  // 가까운 물마루의 청록빛
 c=mix(c,haze,exp(-uv.y*11.)*.85);
 float lane=(uv.x-moon)*size.x/size.y+dx*1.6,width=.10+uv.y*.24;
 float path=exp(-lane*lane/(width*width))*(1.-.45*uv.y);
 float glint=smoothstep(-.05,.15,slope+.10*noise(sea*3.+time)-.03);
 c+=vec3(1.,.80,.46)*path*(glint*1.5+.7*exp(-uv.y*9.));
 c+=vec3(.45,.70,1.)*smoothstep(.10,.30,slope)*.24*(1.-.5*uv.y);
 float lamps=exp(-pow((uv.x-.12)*7.,2.))+exp(-pow((uv.x-.88)*7.,2.));
 c+=vec3(1.,.55,.18)*lamps*uv.y*(.10+.5*smoothstep(.02,.2,slope));  // 등불이 물에 비침
 color=vec4(mix(vec3(.035,.16,.40),c,smoothstep(0.,.02,uv.y)),1.);
}`;
  /* 휴대폰이 감당할 그림 장치 수가 적어 새로 만들지 않음 — 카드가 뜬 동안 쉬는 망원경의 장치(gl)로 그려 카드 뒤 캔버스에 옮김 */
  function create(canvas, gl, { moon = .5, calm = false } = {}) {
    const view = canvas.getContext('2d');
    if (!view || !gl || gl.isContextLost()) return null;
    const program = gl.createProgram(), shaders = [];
    for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      if (!program || !shader) return null;
      gl.shaderSource(shader, text); gl.compileShader(shader); gl.attachShader(program, shader); shaders.push(shader);
    }
    gl.linkProgram(program);
    shaders.forEach(shader => gl.deleteShader(shader));
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.warn('Star sea', gl.getProgramInfoLog(program)); return null; }
    const at = name => gl.getUniformLocation(program, name), size = at('size'), time = at('time'), lane = at('moon');
    let frame = 0, last = -Infinity;
    function draw(now) {
      if (gl.isContextLost()) return;
      frame = calm ? 0 : root.requestAnimationFrame(draw);
      if (now - last < 45 || !canvas.clientWidth) return; // 느린 물결이라 초당 20번이면 충분
      last = now;
      const w = Math.min(gl.drawingBufferWidth, Math.round(canvas.clientWidth * 1.3), 760), h = Math.min(gl.drawingBufferHeight, Math.round(w * canvas.clientHeight / canvas.clientWidth));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.disable(gl.BLEND);
      gl.viewport(0, 0, w, h);
      gl.useProgram(program);
      gl.uniform2f(size, w, h); gl.uniform1f(lane, moon); gl.uniform1f(time, now / 1000 % 3600 * .38);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND);
      view.drawImage(gl.canvas, 0, gl.drawingBufferHeight - h, w, h, 0, 0, w, h);
    }
    frame = root.requestAnimationFrame(draw);
    return { dispose() { root.cancelAnimationFrame(frame); if (!gl.isContextLost()) gl.deleteProgram(program); } };
  }
  root.MoleGame = root.MoleGame || {};
  root.MoleGame.StarSea = { create };
})(window);
