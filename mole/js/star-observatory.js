(function (root) {
  'use strict';

  const RAD = Math.PI / 180;
  const DAY_MS = 8 * 3600000;
  const MIN_FOV = 18 * RAD, MAX_FOV = 145 * RAD;
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  function skyVector(longitude, latitude) {
    const lon = longitude * RAD, lat = latitude * RAD, radius = Math.cos(lat);
    return [radius * Math.cos(lon), Math.sin(lat), radius * Math.sin(lon)];
  }

  let catalogRequest = null;
  function loadCatalog() {
    if (!catalogRequest) catalogRequest = fetch('assets/home3d/observatory-sky.json').then((response) => {
      if (!response.ok) throw new Error('Sky catalog HTTP ' + response.status);
      return response.json();
    }).catch((error) => { catalogRequest = null; throw error; });
    return catalogRequest;
  }

  function skyRotation(epoch) {
    const phase = ((epoch + 3 * 3600000) % DAY_MS) / DAY_MS * 2 * Math.PI;
    const c = Math.cos(phase), s = Math.sin(phase);
    return new Float32Array([c, s, 0, 0, 0, -1, -s, c, 0]);
  }

  function pointInPlaza([x, y, z], matrix) {
    return [matrix[0] * x + matrix[6] * z, matrix[1] * x + matrix[7] * z, -y];
  }

  function formatCoordinates([lon, lat], korean) {
    const minutes = Math.round(((lon % 360 + 360) % 360) * 4) % 1440;
    const arc = Math.round(Math.abs(lat) * 60);
    const ra = Math.floor(minutes / 60) + 'h ' + String(minutes % 60).padStart(2, '0') + 'm';
    const dec = (lat < 0 ? '−' : '+') + Math.floor(arc / 60) + '° ' + String(arc % 60).padStart(2, '0') + '′';
    return korean ? '중심 적경 ' + ra + ' · 적위 ' + dec : 'Center RA ' + ra + ' · Dec ' + dec;
  }

  async function createPlazaStars(gl) {
    const catalog = await loadCatalog();
    if (gl.isContextLost()) return null;
    const positions = new Map();
    const guideStars = new Set(catalog.constellations.flatMap((pattern) =>
      pattern.paths.flat().map(([x, y]) => x + ',' + y)));
    for (const [x, y, magnitude] of catalog.stars) {
      const key = x + ',' + y;
      if (guideStars.delete(key)) positions.set(key, [...skyVector(x, y), magnitude]);
    }
    for (const key of guideStars) positions.set(key, [...skyVector(...key.split(',').map(Number)), 5.4]);
    const buffer = gl.createBuffer(), vao = gl.createVertexArray(), program = gl.createProgram();
    const shaders = [];
    function compile(type, source) {
      const obj = gl.createShader(type);
      shaders.push(obj);
      gl.shaderSource(obj, source);
      gl.compileShader(obj);
      if (!gl.getShaderParameter(obj, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(obj));
      gl.attachShader(program, obj);
    }
    function dispose() { gl.deleteBuffer(buffer); gl.deleteVertexArray(vao); gl.deleteProgram(program); }
    try {
      compile(gl.VERTEX_SHADER, `#version 300 es
      in vec3 aPosition;
      in float aMagnitude;
      uniform mat3 uSkyRotation;
      uniform mat4 uProjection;
      uniform float uPixelRatio;
      out float vHeight, vSeed, vBrightness;
      void main() {
        vec3 direction = uSkyRotation * aPosition;
        gl_Position = uProjection * vec4(direction, 1.0);
        vHeight = direction.y;
        vSeed = fract(dot(aPosition, vec3(83.7, 211.8, 59.3)));
        vBrightness = clamp((5.8 - aMagnitude) / 4.5, 0.0, 1.0);
        // Give even the dim stars along a constellation's outline a visible core.
        gl_PointSize = (mix(3.3, 4.3, vBrightness) + 0.7 * smoothstep(0.45, 0.80, vBrightness)) * uPixelRatio;
      }`);
      compile(gl.FRAGMENT_SHADER, `#version 300 es
      precision highp float;
      in float vHeight, vSeed, vBrightness;
      uniform float uNight, uSeconds;
      out vec4 color;
      void main() {
        if (vHeight <= 0.0) discard;
        float distanceFromCenter = length(gl_PointCoord - vec2(0.5)) * 2.0;
        float pulse = 0.5 + 0.5 * sin(uSeconds * mix(0.37, 0.69, vSeed) + 59.0 * vSeed);
        float brightStar = smoothstep(0.45, 0.80, vBrightness);
        float glint = brightStar * pulse * pulse;
        float radius = 0.48 + 0.07 * vBrightness + 0.19 * glint;
        float core = 1.0 - smoothstep(radius - 0.16, radius + 0.24, distanceFromCenter);
        float halo = (1.0 - smoothstep(0.20, 0.92, distanceFromCenter)) * glint * 0.25;
        float intensity = mix(0.52, 0.85, vBrightness) * mix(0.91, 1.0, pulse) * mix(1.0, 0.64, brightStar);
        float alpha = (core * (intensity + 0.44 * glint) + halo) * uNight;
        alpha *= smoothstep(0.015, 0.14, vHeight);
        color = vec4(mix(vec3(0.80, 0.88, 1.0), vec3(1.0, 0.95, 0.87), vSeed), alpha);
      }`);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([...positions.values()].flat()), gl.STATIC_DRAW);
      const position = gl.getAttribLocation(program, 'aPosition');
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 3, gl.FLOAT, false, 16, 0);
      const magnitude = gl.getAttribLocation(program, 'aMagnitude');
      gl.enableVertexAttribArray(magnitude);
      gl.vertexAttribPointer(magnitude, 1, gl.FLOAT, false, 16, 12);
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
      const uniforms = Object.fromEntries(['SkyRotation', 'Projection', 'PixelRatio', 'Night', 'Seconds']
        .map((name) => [name, gl.getUniformLocation(program, 'u' + name)]));
      return {
        draw(projection, epoch, night, pixelRatio, seconds) {
          gl.useProgram(program);
          gl.uniformMatrix3fv(uniforms.SkyRotation, false, skyRotation(epoch));
          gl.uniformMatrix4fv(uniforms.Projection, false, projection);
          gl.uniform1f(uniforms.PixelRatio, pixelRatio);
          gl.uniform1f(uniforms.Night, night);
          gl.uniform1f(uniforms.Seconds, seconds);
          gl.bindVertexArray(vao);
          gl.drawArrays(gl.POINTS, 0, positions.size);
          gl.bindVertexArray(null);
        },
        dispose
      };
    } catch (error) {
      dispose();
      throw error;
    } finally {
      for (const shader of shaders) gl.deleteShader(shader);
    }
  }

  function orientation(lon, lat) {
    const c = Math.cos(lon), s = Math.sin(lon), up = Math.sin(lat), level = Math.cos(lat);
    return { forward: [level * c, up, level * s], right: [s, 0, -c], up: [-up * c, level, -up * s] };
  }

  function centerOn(pattern) {
    const points = pattern.paths.flat();
    const sum = points.reduce((result, p) => result.map((x, i) => x + p[i]), [0, 0, 0]);
    let direction = pattern.centers[0], nearestEdge = -Infinity;
    function consider(candidate) {
      const length = Math.hypot(...candidate);
      if (length < 1e-8) return;
      const axis = candidate.map((value) => value / length);
      const edge = Math.min(...points.map((p) => dot(axis, p)));
      if (edge > nearestEdge) { nearestEdge = edge; direction = axis; }
    }
    consider(sum);
    for (const center of pattern.centers) consider(center);
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        consider(points[i].map((x, axis) => x + points[j][axis]));
      }
    }
    const lon = Math.atan2(direction[2], direction[0]);
    const lat = clamp(Math.asin(clamp(direction[1], -1, 1)), -1.56, 1.56);
    const span = 2 * Math.acos(clamp(nearestEdge, -1, 1));
    return { lon, lat, fov: clamp(span + 11 * RAD, 35 * RAD, MAX_FOV) };
  }

  const element = (tag, className, parent, text) => {
    const node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    parent.appendChild(node);
    return node;
  };

  function open({ lang = 'ko', onClose } = {}) {
    if (document.querySelector('.star-observatory')) return false;
    const t = (ko, en) => lang === 'ko' ? ko : en;
    const modal = document.createElement('dialog');
    modal.className = 'star-observatory';
    const title = t('첨성대 별자리 관측', 'Cheomseongdae Stargazing');
    modal.setAttribute('aria-label', title);
    const header = element('header', 'star-observatory__header', modal);
    element('h2', '', header, title);
    const close = element('button', 'star-observatory__close', header, t('닫기', 'Close'));
    close.type = 'button';

    const stage = element('div', 'star-observatory__stage', modal);
    const lens = element('div', 'star-observatory__lens', stage);
    const sky = element('canvas', 'star-observatory__sky', lens);
    const context = sky.getContext('2d');
    if (!context) return false;
    const glints = element('div', 'star-observatory__glints', lens);
    glints.setAttribute('aria-hidden', 'true');
    sky.tabIndex = 0;
    sky.setAttribute('aria-label', t('망원경 하늘. 드래그하거나 방향키로 움직이세요.', 'Telescope sky. Drag or use arrow keys to move.'));
    const message = element('p', 'star-observatory__message', lens, t('별자리를 불러오는 중…', 'Loading constellations…'));
    message.setAttribute('role', 'status');

    const controls = element('div', 'star-observatory__controls', modal);
    const selector = element('select', '', controls);
    selector.setAttribute('aria-label', t('별자리 고르기', 'Choose a constellation'));
    const guides = element('button', '', controls, t('별자리 선', 'Guide lines'));
    guides.type = 'button';
    guides.setAttribute('aria-pressed', 'true');
    const zoomGroup = element('div', 'star-observatory__zoom', controls);
    const zoomOut = element('button', '', zoomGroup, '−');
    const zoomIn = element('button', '', zoomGroup, '+');
    zoomOut.type = zoomIn.type = 'button';
    zoomOut.setAttribute('aria-label', t('더 넓게 보기', 'Zoom out'));
    zoomIn.setAttribute('aria-label', t('확대', 'Zoom in'));
    controls.hidden = true;
    const caption = element('p', 'star-observatory__hint', modal, t('원을 움직여 하늘을 둘러보세요.', 'Drag the view to explore the sky.'));

    const abort = new AbortController();
    const plazaSky = skyRotation(Date.now());
    const scope = root.MoleGame.Home3DLayout?.SITES.find((site) => site.action === 'starObservatory');
    let lon = -(scope?.scopeYaw ?? 0), lat = scope?.scopePitch ?? 35 * RAD, fov = 55 * RAD, active = null;
    let catalog = [], stars = [], allGuideStars = [], faintStars = [], showGuides = true, pointer = null;
    let lightCandidates = [], selectedStars = new Set();
    const glimmering = new Map();
    let size = 0, scale = 1, frame = 0;

    function draw() {
      frame = 0;
      if (!size || !stars.length) return;
      const radius = size / 2, basis = orientation(lon, lat);
      const focal = radius / Math.tan(fov / 2);
      const project = (p) => {
        const depth = dot(basis.forward, p);
        if (depth <= 0.2) return null;
        return [radius + dot(basis.right, p) / depth * focal, radius - dot(basis.up, p) / depth * focal];
      };
      context.setTransform(scale, 0, 0, scale, 0, 0);
      context.clearRect(0, 0, size, size);
      const glow = context.createRadialGradient(size * .44, size * .42, 0, radius, radius, radius);
      glow.addColorStop(0, '#162b54');
      glow.addColorStop(1, '#070d20');
      context.fillStyle = glow;
      context.fillRect(0, 0, size, size);
      for (const { point, magnitude } of stars) {
        const p = project(point);
        if (!p || Math.hypot(p[0] - radius, p[1] - radius) > radius) continue;
        const bright = clamp((6.6 - magnitude) / 7, 0.14, 1);
        context.fillStyle = '#eaf6ff';
        context.globalAlpha = bright;
        context.beginPath();
        context.arc(p[0], p[1], .45 + 1.85 * bright * bright, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
      const visibleLights = new Set();
      for (const point of lightCandidates) {
        if (visibleLights.size >= 64) break;
        if (visibleLights.has(point)) continue;
        const p = project(point);
        if (!p || Math.hypot(p[0] - radius, p[1] - radius) > radius) continue;
        visibleLights.add(point);
        let glow = glimmering.get(point);
        if (!glow) {
          glow = element('i', 'star-observatory__glint', glints);
          const phase = Math.abs(point[0] * 91 + point[1] * 173 + point[2] * 239);
          glow.style.setProperty('--glint-delay', -(phase % 14) + 's');
          glow.style.setProperty('--glint-duration', (5 + phase % 3) + 's');
          glow.classList.toggle('star-observatory__glint--ray', phase % 5 < 1);
          glow.classList.toggle('star-observatory__glint--faint', faintStars.includes(point));
          glimmering.set(point, glow);
        }
        glow.classList.toggle('star-observatory__glint--selected', selectedStars.has(point));
        glow.style.left = p[0] + 'px';
        glow.style.top = p[1] + 'px';
      }
      for (const [point, glow] of glimmering) {
        if (visibleLights.has(point)) continue;
        glow.remove();
        glimmering.delete(point);
      }
      if (!showGuides) return;
      for (const pattern of catalog) {
        const selected = pattern === active;
        context.strokeStyle = selected ? '#a4e5ff88' : '#759bc04d';
        context.lineWidth = selected ? 1.55 : .85;
        context.beginPath();
        for (const path of pattern.paths) {
          let linked = false;
          for (const star of path) {
            const p = project(star);
            if (!p) { linked = false; continue; }
            if (linked) context.lineTo(p[0], p[1]);
            else context.moveTo(p[0], p[1]);
            linked = true;
          }
        }
        context.stroke();
        context.fillStyle = selected ? '#dffaff' : '#b9c9e4';
        context.font = selected ? '700 14px Jua, system-ui, sans-serif' : '12px Jua, system-ui, sans-serif';
        context.textAlign = 'center';
        for (const center of pattern.centers) {
          const p = project(center);
          if (p && Math.hypot(p[0] - radius, p[1] - radius) < radius * .82) {
            context.fillText(pattern.name, p[0], p[1] + 15);
          }
        }
      }
    }

    function render() {
      if (!frame) frame = requestAnimationFrame(draw);
    }

    function resize() {
      size = lens.clientWidth;
      scale = Math.min(root.devicePixelRatio || 1, 2);
      sky.width = sky.height = Math.ceil(size * scale);
      render();
    }

    function aim(pattern) {
      active = pattern;
      selectedStars = new Set(pattern.paths.flat());
      lightCandidates = [...selectedStars, ...faintStars, ...allGuideStars];
      caption.textContent = formatCoordinates(pattern.equatorialCenter, lang === 'ko');
      const view = centerOn(pattern);
      ({ lon, lat, fov } = view);
      render();
    }

    function pan(dx, dy) {
      if (!size) return;
      const step = fov / size;
      lon = (lon + dx * step / Math.max(.18, Math.cos(lat))) % (Math.PI * 2);
      lat = clamp(lat + dy * step, -1.56, 1.56);
      render();
    }

    function zoom(factor) {
      fov = clamp(fov * factor, MIN_FOV, MAX_FOV);
      render();
    }

    sky.addEventListener('pointerdown', (event) => {
      if (pointer || event.button !== 0) return;
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
      sky.setPointerCapture(event.pointerId);
    });
    sky.addEventListener('pointermove', (event) => {
      if (pointer?.id !== event.pointerId) return;
      pan(event.clientX - pointer.x, event.clientY - pointer.y);
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      sky.addEventListener(type, (event) => { if (pointer?.id === event.pointerId) pointer = null; });
    }
    sky.addEventListener('keydown', (event) => {
      const moves = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] };
      const direction = moves[event.key];
      if (!direction) return;
      event.preventDefault();
      pan(...direction);
    });
    sky.addEventListener('wheel', (event) => {
      event.preventDefault();
      zoom(event.deltaY > 0 ? 1.12 : .89);
    }, { passive: false });
    selector.addEventListener('change', () => aim(catalog.find((p) => p.id === selector.value)));
    guides.addEventListener('click', () => {
      showGuides = !showGuides;
      guides.setAttribute('aria-pressed', String(showGuides));
      render();
    });
    zoomIn.addEventListener('click', () => zoom(.8));
    zoomOut.addEventListener('click', () => zoom(1.25));
    close.addEventListener('click', () => modal.close());
    const observer = new ResizeObserver(resize);
    modal.addEventListener('close', () => {
      abort.abort();
      observer.disconnect();
      cancelAnimationFrame(frame);
      modal.remove();
      onClose?.();
    }, { once: true });

    document.body.appendChild(modal);
    modal.showModal();
    observer.observe(lens);
    resize();

    loadCatalog().then((data) => {
      if (abort.signal.aborted) return;
      const worldVector = (x, y) => pointInPlaza(skyVector(x, y), plazaSky);
      const guideStars = new Map();
      function sharedStar([x, y]) {
        const key = x + ',' + y;
        if (!guideStars.has(key)) guideStars.set(key, worldVector(x, y));
        return guideStars.get(key);
      }
      catalog = data.constellations.map((pattern) => ({
        id: pattern.id, name: t(pattern.ko, pattern.en),
        equatorialCenter: pattern.centers[0],
        centers: pattern.centers.map(([x, y]) => worldVector(x, y)),
        paths: pattern.paths.map((path) => path.map(sharedStar))
      }));
      allGuideStars = [...guideStars.values()];
      stars = data.stars.map(([x, y, magnitude]) => ({ point: worldVector(x, y), magnitude }));
      faintStars = stars.filter((star, index) => star.magnitude > 4.1 && index % 12 === 0).map((star) => star.point);
      lightCandidates = [...faintStars, ...allGuideStars];
      const choose = element('option', '', selector, t('별자리 선택', 'Choose a constellation'));
      choose.value = '';
      choose.disabled = true;
      choose.selected = true;
      for (const pattern of [...catalog].sort((a, b) => a.name.localeCompare(b.name, lang))) {
        element('option', '', selector, pattern.name).value = pattern.id;
      }
      render();
      message.hidden = true;
      controls.hidden = false;
    }).catch((error) => {
      if (abort.signal.aborted) return;
      console.error('Star observatory', error);
      message.textContent = t('별자리 자료를 불러오지 못했습니다.', 'The star catalog could not be loaded.');
    });
    return true;
  }

  root.MoleGame = root.MoleGame || {};
  root.MoleGame.StarObservatory = { open, createPlazaStars };
})(window);
