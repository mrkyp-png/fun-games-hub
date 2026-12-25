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
    return rotationAtPhase(phase);
  }

  function rotationAtPhase(phase) {
    const c = Math.cos(phase), s = Math.sin(phase);
    return new Float32Array([c, s, 0, 0, 0, -1, -s, c, 0]);
  }

  function pointInPlaza([x, y, z], matrix) {
    return [matrix[0] * x + matrix[6] * z, matrix[1] * x + matrix[7] * z, -y];
  }

  function rotationForPattern(pattern, current) {
    const points = pattern.rawPaths.flat().map(([lon, lat]) => skyVector(lon, lat));
    const height = (phase) => {
      const c = Math.cos(phase), s = Math.sin(phase);
      return Math.min(...points.map(point => s * point[0] + c * point[2]));
    };
    const phase = Math.atan2(current[1], current[0]);
    const clearance = .05;
    let bestPhase = phase, bestHeight = height(phase);
    if (bestHeight >= clearance) return current;
    for (let delta = 2 * RAD; delta <= Math.PI + 1e-8; delta += 2 * RAD) {
      for (const candidate of [phase + delta, phase - delta]) {
        const minHeight = height(candidate);
        if (minHeight >= clearance) return rotationAtPhase(candidate);
        if (minHeight > bestHeight) { bestHeight = minHeight; bestPhase = candidate; }
      }
    }
    return bestPhase === phase ? current : rotationAtPhase(bestPhase);
  }

  function formatCoordinates([lon, lat], korean) {
    const minutes = Math.round(((lon % 360 + 360) % 360) * 4) % 1440;
    const arc = Math.round(Math.abs(lat) * 60);
    const ra = Math.floor(minutes / 60) + 'h ' + String(minutes % 60).padStart(2, '0') + 'm';
    const dec = (lat < 0 ? '−' : '+') + Math.floor(arc / 60) + '° ' + String(arc % 60).padStart(2, '0') + '′';
    return korean ? '중심 적경 ' + ra + ' · 적위 ' + dec : 'Center RA ' + ra + ' · Dec ' + dec;
  }

  async function createPlazaStars(gl, allStars = false) {
    const catalog = await loadCatalog();
    if (gl.isContextLost()) return null;
    const positions = new Map();
    const guideStars = new Set(catalog.constellations.flatMap((pattern) =>
      pattern.paths.flat().map(([x, y]) => x + ',' + y)));
    for (const [x, y, magnitude] of catalog.stars) {
      const key = x + ',' + y;
      if (guideStars.has(key) || allStars) positions.set(key, [...skyVector(x, y), magnitude, +guideStars.has(key)]);
    }
    for (const key of guideStars) {
      if (!positions.has(key)) positions.set(key, [...skyVector(...key.split(',').map(Number)), 5.4, 1]);
    }
    const buffer = gl.createBuffer(), vao = gl.createVertexArray(), program = gl.createProgram();
    const lineBuffer = gl.createBuffer(), lineVao = gl.createVertexArray();
    const shaders = [];
    function compile(type, source) {
      const obj = gl.createShader(type);
      shaders.push(obj);
      gl.shaderSource(obj, source);
      gl.compileShader(obj);
      if (!gl.getShaderParameter(obj, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(obj));
      gl.attachShader(program, obj);
    }
    function dispose() {
      gl.deleteBuffer(buffer); gl.deleteVertexArray(vao);
      gl.deleteBuffer(lineBuffer); gl.deleteVertexArray(lineVao); gl.deleteProgram(program);
    }
    try {
      compile(gl.VERTEX_SHADER, `#version 300 es
      in vec3 aPosition;
      in float aMagnitude;
      in vec2 aMark;
      in vec3 aTint;
      in vec3 aOtherEnd;
      uniform mat3 uSkyRotation;
      uniform mat4 uProjection;
      uniform float uPixelRatio;
      uniform vec2 uViewport;
      uniform bool uLine;
      out float vHeight, vSeed, vBrightness;
      flat out float vLineHeight;
      out float vLineEdge;
      out vec2 vMark;
      out vec3 vTint;
      void main() {
        vec3 direction = uSkyRotation * aPosition;
        gl_Position = uProjection * vec4(direction, 1.0);
        vHeight = direction.y;
        vLineHeight = direction.y;
        vLineEdge = 0.0;
        if (uLine) {
          vec3 otherDirection = uSkyRotation * aOtherEnd;
          vLineHeight = min(direction.y, otherDirection.y);
          vec4 start = gl_Position, end = uProjection * vec4(otherDirection, 1.0);
          float nearStart = start.z + start.w, nearEnd = end.z + end.w;
          if (vLineHeight <= 0.0 || max(nearStart, nearEnd) <= 0.0) {
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            return;
          }
          if (nearStart < 0.0) start = mix(start, end, nearStart / (nearStart - nearEnd));
          if (nearEnd < 0.0) end = mix(end, start, nearEnd / (nearEnd - nearStart));
          vec2 tangent = (end.xy / end.w - start.xy / start.w) * uViewport;
          vec2 normal = vec2(-tangent.y, tangent.x) / max(.001, length(tangent));
          int corner = gl_VertexID;
          bool endCorner = corner == 2 || corner == 3 || corner == 5;
          float side = corner == 1 || corner == 4 || corner == 5 ? 1.0 : -1.0;
          gl_Position = endCorner ? end : start;
          gl_Position.xy += normal * side * (2.2 * uPixelRatio) / uViewport * gl_Position.w;
          vLineEdge = side;
        }
        vSeed = fract(dot(aPosition, vec3(83.7, 211.8, 59.3)));
        vBrightness = clamp((5.8 - aMagnitude) / 4.5, 0.0, 1.0);
        vMark = aMark;
        vTint = aTint;
        // Give even the dim stars along a constellation's outline a visible core.
        float markerSize=mix(3.3,4.3,vBrightness)+0.7*smoothstep(0.45,0.80,vBrightness);
        gl_PointSize=(mix(mix(1.4,3.0,vBrightness),markerSize,aMark.x)+1.05*aMark.y)*uPixelRatio;
      }`);
      compile(gl.FRAGMENT_SHADER, `#version 300 es
      precision highp float;
      in float vHeight, vSeed, vBrightness;
      flat in float vLineHeight;
      in float vLineEdge;
      in vec2 vMark;
      in vec3 vTint;
      uniform float uNight, uSeconds;
      uniform bool uLine;
      uniform vec2 uViewport;
      out vec4 color;
      void main() {
        if (vHeight <= 0.0) discard;
        float horizon = smoothstep(0.0, 0.09, vHeight);
        vec2 edge = min(gl_FragCoord.xy, uViewport - gl_FragCoord.xy);
        float frameFade = smoothstep(.5, max(10., uViewport.y * .013), min(edge.x, edge.y));
        if(uLine){
          float bothStarsVisible = smoothstep(0., .022, vLineHeight); // 별과 같은 높이에서 옅어짐
          float coverage = 1.0 - smoothstep(.25, 1.0, abs(vLineEdge));
          color = vec4(vTint, .64 * uNight * bothStarsVisible * frameFade * frameFade * coverage);
          return;
        }
        float visible = mix(horizon, smoothstep(0., .022, vHeight), vMark.y) * frameFade;
        float distanceFromCenter = length(gl_PointCoord - vec2(0.5)) * 2.0;
        float pulse = 0.5 + 0.5 * sin(uSeconds * mix(0.72, 1.08, vSeed) + 59.0 * vSeed);
        float brightStar = smoothstep(0.45, 0.80, vBrightness);
        float glint = max(brightStar, vMark.y * 0.82) * pulse * pulse;
        float radius = 0.48 + 0.07 * vBrightness + 0.24 * glint;
        float core = 1.0 - smoothstep(radius - 0.16, radius + 0.24, distanceFromCenter);
        float halo = (1.0 - smoothstep(0.20, 0.92, distanceFromCenter)) * glint * mix(0.25, 0.52, vMark.y);
        float intensity = mix(0.52, 0.85, vBrightness) * mix(0.88, 1.0, pulse) * mix(1.0, 0.64, brightStar);
        float alpha = (core * (intensity + 0.52 * glint + .38 * vMark.y) + halo) * uNight * visible;
        alpha *= mix(.68, 1., vMark.x);
        vec3 natural=mix(vec3(0.80, 0.88, 1.0), vec3(1.0, 0.95, 0.87), vSeed);
        color = vec4(mix(natural,vTint,vMark.y), alpha);
      }`);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
      for (const [geometry, storage, stride] of [[vao, buffer, 36], [lineVao, lineBuffer, 48]]) {
        gl.bindVertexArray(geometry);
        gl.bindBuffer(gl.ARRAY_BUFFER, storage);
        const attributes = [['aPosition', 3, 0], ['aMagnitude', 1, 12], ['aMark', 2, 16], ['aTint', 3, 24]];
        if (geometry === lineVao) attributes.push(['aOtherEnd', 3, 36]);
        for (const [name, count, offset] of attributes) {
          const location = gl.getAttribLocation(program, name);
          gl.enableVertexAttribArray(location);
          gl.vertexAttribPointer(location, count, gl.FLOAT, false, stride, offset);
          if (geometry === lineVao) gl.vertexAttribDivisor(location, 1);
        }
      }
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
      const uniforms = Object.fromEntries(['SkyRotation', 'Projection', 'PixelRatio', 'Night', 'Seconds', 'Line', 'Viewport']
        .map((name) => [name, gl.getUniformLocation(program, 'u' + name)]));
      let collectionSource, revision = -1, lines = 0;
      function updateCollection() {
        const game = root.MoleGame.ObservatoryGame;
        const nextRevision = game?.revision() ?? 0;
        if (game === collectionSource && nextRevision === revision) return;
        collectionSource = game;
        revision = nextRevision;
        const known = game?.collection() || new Set();
        const blue = new Map(), segments = [];
        for (const pattern of catalog.constellations) {
          if (!known.has(pattern.id)) continue;
          const tint = game.starColor(pattern.id, game.seasonFor(pattern.centers[0][0]));
          for (const path of pattern.paths) {
            const keys = path.map(([x, y]) => x + ',' + y);
            for (const key of keys) blue.set(key, tint);
            for (let i = 1; i < keys.length; i++) {
              const a = positions.get(keys[i - 1]), b = positions.get(keys[i]);
              segments.push(...a, 1, ...tint, ...b.slice(0, 3));
            }
          }
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([...positions].flatMap(([key, value]) =>
          [...value, +blue.has(key), ...(blue.get(key) || [0, 0, 0])])), gl.DYNAMIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, lineBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(segments), gl.DYNAMIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, null);
        lines = segments.length / 12;
      }
      return {
        draw(projection, epoch, night, pixelRatio, seconds, rotation = skyRotation(epoch)) {
          updateCollection();
          gl.useProgram(program);
          gl.uniformMatrix3fv(uniforms.SkyRotation, false, rotation);
          gl.uniformMatrix4fv(uniforms.Projection, false, projection);
          gl.uniform1f(uniforms.PixelRatio, pixelRatio);
          gl.uniform1f(uniforms.Night, night);
          gl.uniform1f(uniforms.Seconds, seconds);
          gl.uniform2f(uniforms.Viewport, gl.drawingBufferWidth, gl.drawingBufferHeight);
          if (lines) {
            gl.uniform1i(uniforms.Line, 1);
            gl.bindVertexArray(lineVao);
            gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, lines);
          }
          gl.uniform1i(uniforms.Line, 0);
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

  function centerOn(pattern, minimumLatitude = -1.56) {
    const points = pattern.paths.flat();
    const sum = points.reduce((result, p) => result.map((x, i) => x + p[i]), [0, 0, 0]);
    let direction = pattern.centers[0], nearestEdge = -Infinity;
    function consider(candidate) {
      const length = Math.hypot(...candidate);
      if (length < 1e-8) return;
      let axis = candidate.map((value) => value / length);
      if (axis[1] < Math.sin(minimumLatitude) || axis[1] > Math.sin(1.56)) {
        const azimuth = Math.atan2(axis[2], axis[0]);
        const latitude = clamp(Math.asin(clamp(axis[1], -1, 1)), minimumLatitude, 1.56);
        axis = orientation(azimuth, latitude).forward;
      }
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
    const lat = clamp(Math.asin(clamp(direction[1], -1, 1)), minimumLatitude, 1.56);
    const halfSpan = Math.min(MAX_FOV / 2, Math.acos(clamp(nearestEdge, -1, 1)));
    const padded = Math.atan(Math.tan(halfSpan) / .82);
    return { lon, lat, fov: clamp(2 * Math.max(padded, halfSpan + 5.5 * RAD), 35 * RAD, MAX_FOV) };
  }

  const element = (tag, className, parent, text) => {
    const node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    parent.appendChild(node);
    return node;
  };

  function open({ lang = 'ko', onClose, duckMusic = () => {} } = {}) {
    if (document.querySelector('.star-observatory')) return false;
    const game = root.MoleGame.ObservatoryGame;
    if (!game) return false;
    const t = (ko, en) => lang === 'ko' ? ko : en;
    /* V2267 C 사용자: 첨성대 효과음(review/make-game-sfx.py) */
    const sfx = root.MoleGame.GameSfx('audio/star-sfx-v2270.mp3',{open:[0.05,1.6],question:[1.73,0.8],tap:[2.61,0.24],wrong:[2.93,0.6],hint:[3.61,1],correct:[4.69,1.15],cardN:[5.92,1.05],cardR:[7.05,1.5],cardSR:[8.63,2.4],reward:[11.11,0.5],page:[11.69,0.46],zoom:[12.23,0.32],lines:[12.63,0.85],complete:[13.56,3.3],danceN:[16.94,2.45],danceR:[19.47,2.95],danceSR:[22.5,4.45],charm:[27.03,5.6]});
    let openedAt = 0, duckTimer = 0;
    const modal = document.createElement('dialog');
    modal.className = 'star-observatory';
    const title = t('첨성대 별자리 관측', 'Cheomseongdae Stargazing');
    modal.setAttribute('aria-label', title);
    const header = element('header', 'star-observatory__header', modal);
    element('h2', '', header, title);
    const heartCount = element('div', 'star-observatory__hearts', header);
    { const icon = element('img', '', heartCount); icon.src = 'assets/home2/ic-heart.png'; icon.alt = t('하트', 'Hearts'); element('b', '', heartCount); }
    const showHearts = () => { heartCount.lastChild.textContent = root.MoleGame.Economy?.getHearts?.() ?? 0; };
    showHearts();
    let returned = false;
    function returnToWindow() {
      if (returned) return;
      returned = true;
      onClose?.();
    }
    function close() {
      const wipe = root.FGH?.revealWithWipe;
      if (!wipe) { modal.close(); return; }
      modal.classList.add('star-observatory--returning');
      wipe(modal, returnToWindow, () => modal.close());
    }
    header.appendChild(game.closeButton(t('닫기', 'Close'), () => { sfx.play('tap', .7); close(); }));
    const problem = element('p', 'star-observatory__problem', header, t('별자리 문제 준비 중', 'Preparing the star quiz'));
    problem.setAttribute('aria-live', 'polite');

    const stage = element('div', 'star-observatory__stage', modal);
    /* V2270 C 사용자: 첨성대 안 관측실 — 돌벽·井자 천장(바깥 하늘), 선반 위 혼천의, 톱니바퀴, 매달린 행성. 그림만 두지 말고 전부 움직이게 */
    const scene = element('div', 'star-scene', modal);
    scene.setAttribute('aria-hidden', 'true');
    /* V2293 C 사용자 선택(방 2번): 첨성대 꼭대기 — 뒤에서부터 진짜 별하늘 · 달 · 구름 · 달빛 바다 · 돌난간과 등불 */
    scene.innerHTML = '<canvas class="star-scene__sky"></canvas>' + '<i class="star-scene__spark"></i>'.repeat(14) + '<i class="star-scene__meteor"></i><i class="star-scene__moon"></i><i class="star-scene__cloud"></i><i class="star-scene__cloud"></i><canvas class="star-scene__sea"></canvas><i class="star-scene__tower"></i>' + '<i class="star-scene__lamp"></i>'.repeat(2) + '<i class="star-scene__mote"></i>'.repeat(12);
    const scopeFrame = element('div', 'star-observatory__scope', stage);
    const lens = element('div', 'star-observatory__lens', scopeFrame);
    const gears = [1, 2, 3].map(() => { const gear = element('i', 'star-observatory__gear', scopeFrame); element('b', '', gear); return gear; });
    const ring = element('img', 'star-observatory__ring', scopeFrame);
    ring.src = 'assets/observatory-v2293/ring.webp'; ring.alt = ''; ring.draggable = false;
    element('i', 'star-observatory__shine', scopeFrame);
    const burst = element('div', 'star-observatory__burst', scopeFrame);
    for (let i = 0; i < 16; i++) element('i', '', burst).style.setProperty('--a', i * 22.5 + 'deg');
    const calm = root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const sea = root.MoleGame.StarSea?.create(scene.querySelector('.star-scene__sea'), { moon: .72, calm });
    const paint = element('canvas', 'star-observatory__paint', lens);
    paint.setAttribute('aria-hidden', 'true');
    const sky = element('canvas', 'star-observatory__sky', lens);
    const context = sky.getContext('2d');
    if (!context) return false;
    const glints = element('div', 'star-observatory__glints', lens);
    const meteor = element('i', 'star-observatory__meteor', lens);
    meteor.setAttribute('aria-hidden', 'true');
    glints.setAttribute('aria-hidden', 'true');
    const arrow = element('span', 'star-observatory__arrow', lens, '↑');
    // 사용자: 가운데 점 + 테두리 안쪽 방위(문제 힌트의 남쪽·북쪽을 찾는 기준). 올려다보는 하늘이라 북쪽을 위로 두면 동쪽이 왼쪽
    const compass = element('div', 'star-observatory__compass', lens);
    compass.setAttribute('aria-hidden', 'true');
    [t('북', 'N'), t('서', 'W'), t('남', 'S'), t('동', 'E')].forEach((name, i) => { const mark = element('i', '', compass); mark.style.setProperty('--turn', i * 90 + 'deg'); element('b', '', mark, name); });
    arrow.hidden = true;
    arrow.setAttribute('aria-hidden', 'true');
    sky.tabIndex = 0;
    sky.setAttribute('aria-label', t('망원경 하늘. 방향키로 이동하고 Enter로 가장 가까운 이름을 선택하세요.', 'Telescope sky. Use arrows to pan and Enter to select the nearest name.'));
    const message = element('p', 'star-observatory__message', lens, t('별자리를 불러오는 중…', 'Loading constellations…'));
    message.setAttribute('role', 'status');

    const controls = element('div', 'star-observatory__controls', modal);
    const journal = element('button', 'star-observatory__journal', controls, t('도감 (0/88)', 'Book (0/88)'));
    journal.type = 'button';
    /* V2153 C 사용자: 도감 오른쪽 광고 아이콘 — 광고를 끝까지 보면 오늘 1문제 더(볼 때마다 계속) */
    const adMore = element('button', 'star-observatory__ad', controls);
    adMore.type = 'button';
    adMore.setAttribute('aria-label', t('광고 보고 1문제 더 풀기', 'Watch an ad for one more question'));
    { const icon = element('img', '', adMore); icon.src = 'assets/ui-approved-v1476/ad-icon.webp'; icon.alt = ''; }
    const changeMode = element('button', 'star-observatory__mode', controls, t('자유 관측', 'Free view'));
    changeMode.type = 'button';
    const guides = element('button', 'star-observatory__guides', controls, t('별자리 선', 'Guide lines'));
    guides.type = 'button';
    guides.hidden = true;
    guides.setAttribute('aria-pressed', 'true');
    const zoomGroup = element('div', 'star-observatory__zoom', scopeFrame);
    const zoomOut = element('button', '', zoomGroup, '−');
    const zoomIn = element('button', '', zoomGroup, '+');
    zoomOut.type = zoomIn.type = 'button';
    zoomOut.setAttribute('aria-label', t('더 넓게 보기', 'Zoom out'));
    zoomIn.setAttribute('aria-label', t('확대', 'Zoom in'));
    controls.hidden = true;
    const caption = element('p', 'star-observatory__hint', modal, t('하늘을 움직여 정답 이름을 눌러보세요.', 'Drag the sky and tap the answer.'));
    caption.setAttribute('role', 'status');

    const abort = new AbortController();
    let plazaSky = skyRotation(Date.now());
    const scope = root.MoleGame.Home3DLayout?.SITES.find((site) => site.action === 'starObservatory');
    let lon = -(scope?.scopeYaw ?? 0), lat = scope?.scopePitch ?? 35 * RAD, fov = 55 * RAD, active = null;
    let catalog = [], stars = [], brightnessBands = [], allGuideStars = [], faintStars = [], showGuides = true, pointer = null;
    let lightCandidates = [], selectedStars = new Set();
    const glimmering = new Map();
    let size = 0, scale = 1, frame = 0, gliding = 0, zoomTo = 0, trace = null, found = null;
    let rawStars = [], question = null, quizMode = true, solved = false, hint = false, misses = 0;
    let hitLabels = [], skyLayer = null, skyGL = null, skyFrame = 0, skyTick = -Infinity;
    const book = game.createBook(modal, t, () => catalog, drawCardPattern, render, sfx.play);

    function drawCardPattern(pattern, canvas, color) {
      const drawing = canvas.getContext('2d');
      if (!drawing) return;
      const stars = new Map();
      const paths = pattern.rawPaths.map(path => path.map(([x, y]) => {
        const key = x + ',' + y;
        if (!stars.has(key)) stars.set(key, skyVector(x, y));
        return stars.get(key);
      }));
      const view = centerOn({ paths, centers: [skyVector(...pattern.equatorialCenter)] });
      const basis = orientation(view.lon, view.lat);
      const projected = new Map([...stars.values()].map(point => {
        const depth = Math.max(.02, dot(basis.forward, point));
        return [point, [dot(basis.right, point) / depth, -dot(basis.up, point) / depth]];
      }));
      const xy = [...projected.values()];
      const left = Math.min(...xy.map(([x]) => x)), right = Math.max(...xy.map(([x]) => x));
      const top = Math.min(...xy.map(([, y]) => y)), bottom = Math.max(...xy.map(([, y]) => y));
      const padding = Math.min(canvas.width, canvas.height) * .085;
      const fit = Math.min((canvas.width - 2 * padding) / Math.max(.01, right - left),
        (canvas.height - 2 * padding) / Math.max(.01, bottom - top));
      const locate = point => {
        const [x, y] = projected.get(point);
        return [canvas.width / 2 + (x - (left + right) / 2) * fit,
          canvas.height / 2 + (y - (top + bottom) / 2) * fit];
      };
      drawing.strokeStyle = drawing.fillStyle = color;
      drawing.lineWidth = canvas.width / 105;
      drawing.beginPath();
      for (const path of paths) {
        drawing.moveTo(...locate(path[0]));
        for (const point of path.slice(1)) drawing.lineTo(...locate(point));
      }
      drawing.stroke();
      drawing.beginPath();
      const radius = canvas.width / 67;
      const dots = [...stars.values()].map(locate);
      for (const [x, y] of dots) {
        drawing.moveTo(x + radius, y); drawing.arc(x, y, radius, 0, Math.PI * 2);
      }
      drawing.fill();
      return dots.map(([x, y]) => [x / canvas.width, y / canvas.height]);
    }

    function applySky(rotation) {
      plazaSky = rotation;
      const world = (x, y) => pointInPlaza(skyVector(x, y), rotation);
      const markers = new Map();
      for (const pattern of catalog) {
        pattern.centers = pattern.rawCenters.map(([x, y]) => world(x, y));
        pattern.paths = pattern.rawPaths.map(path => path.map(([x, y]) => {
          const key = x + ',' + y;
          if (!markers.has(key)) markers.set(key, world(x, y));
          return markers.get(key);
        }));
      }
      stars = rawStars.map(([x, y, magnitude]) => ({ point: world(x, y), magnitude }));
      brightnessBands = [[], [], [], []];
      for (const { point, magnitude } of stars) {
        if (point[1] > 0) brightnessBands[clamp(Math.floor((6.2 - magnitude) / 1.6), 0, 3)].push(point);
      }
      allGuideStars = [...markers.values()];
      faintStars = stars.filter((star, index) => star.magnitude > 4.1 && index % 12 === 0).map(star => star.point);
      selectedStars = new Set();
      lightCandidates = [...faintStars, ...allGuideStars];
      drawOutside();
    }

    // V2293 C 꼭대기에서 보이는 바깥 하늘 — 망원경과 같은 별 자료, 은하수도 진짜 은하면 자리(수평선 아래 별은 안 그림)
    function drawOutside() {
      const canvas = scene.querySelector('.star-scene__sky'), ctx = canvas.getContext('2d'), w = canvas.width = 1080, h = canvas.height = Math.round(1080 * canvas.clientHeight / Math.max(1, canvas.clientWidth)) || 1700;
      const focal = w / 2 / Math.tan(31 * RAD), pitch = Math.atan(h / 2 / focal), basis = orientation(-(scope?.scopeYaw ?? 0), pitch);
      const night = ctx.createLinearGradient(0, 0, 0, h);
      night.addColorStop(0, '#050b22'); night.addColorStop(.55, '#0d1d48'); night.addColorStop(.9, '#1d3a72'); night.addColorStop(1, '#31558c');
      ctx.fillStyle = night; ctx.fillRect(0, 0, w, h);
      const pole = pointInPlaza(skyVector(192.8595, 27.1283), plazaSky), core = pointInPlaza(skyVector(266.405, -28.936), plazaSky);
      const mw = 216, mh = Math.round(mw * h / w), small = document.createElement('canvas'); small.width = mw; small.height = mh;
      const soft = small.getContext('2d'), image = soft.createImageData(mw, mh);
      const hash = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v); };
      const noise = (x, y, z) => {
        const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = v => v * v * (3 - 2 * v), a = f(x - i), b = f(y - j), c = f(z - k), mix = (p, q, t) => p + (q - p) * t;
        const layer = n => mix(mix(hash(i, j, n), hash(i + 1, j, n), a), mix(hash(i, j + 1, n), hash(i + 1, j + 1, n), a), b);
        return mix(layer(k), layer(k + 1), c);
      };
      for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
        const u = (x / mw - .5) * w / focal, v = (.5 - y / mh) * h / focal, n = 1 / Math.hypot(1, u, v);
        const d = basis.forward.map((f, i) => (f + basis.right[i] * u + basis.up[i] * v) * n), away = dot(d, pole);
        if (Math.abs(away) > .5) continue;
        const cloud = noise(d[0] * 7, d[1] * 7, d[2] * 7) * .6 + noise(d[0] * 17, d[1] * 17, d[2] * 17) * .4;
        const near = .5 + .5 * Math.max(0, dot(d, core)), dust = clamp((noise(d[0] * 11 + 9, d[1] * 11, d[2] * 11) - .42) * 3, 0, 1) * Math.exp(-(away * away) / .006);
        const glow = Math.exp(-(away * away) / .022) * (.25 + cloud * 1.25) * near * (1 - dust * .6) * clamp((mh - y) / (mh * .22), 0, 1);
        image.data.set([150 + 70 * cloud, 160 + 30 * cloud, 235, clamp(glow * 190, 0, 215)], (y * mw + x) * 4);
      }
      soft.putImageData(image, 0, 0);
      ctx.imageSmoothingQuality = 'high'; ctx.globalAlpha = .8; ctx.drawImage(small, 0, 0, w, h); ctx.globalAlpha = 1;
      const bright = [];
      for (const { point, magnitude } of stars) {
        const depth = dot(basis.forward, point);
        if (depth < .15 || point[1] < .02) continue;
        const x = w / 2 + dot(basis.right, point) / depth * focal, y = h / 2 - dot(basis.up, point) / depth * focal;
        if (x < 0 || x > w || y < 0 || y > h) continue;
        const power = clamp((6 - magnitude) / 5.5, .08, 1), r = .8 + 2.3 * power * power;
        ctx.globalAlpha = (.3 + .7 * power) * clamp(point[1] * 6, .2, 1); ctx.fillStyle = '#eef5ff'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        if (power > .45) { ctx.globalAlpha *= .22; ctx.fillStyle = '#9cc4ff'; ctx.beginPath(); ctx.arc(x, y, r * 3, 0, Math.PI * 2); ctx.fill(); }
        bright.push([magnitude, x / w * 100, y / h * 100]);
      }
      ctx.globalAlpha = 1;
      bright.sort((a, b) => a[0] - b[0]);
      scene.querySelectorAll('.star-scene__spark').forEach((spark, i) => { spark.hidden = !bright[i]; if (bright[i]) { spark.style.left = bright[i][1] + '%'; spark.style.top = 'calc(var(--horizon) * ' + bright[i][2] / 100 + ')'; } });
    }

    function nextQuestion() {
      sfx.hush(); // 카드에서 넘어오면 춤 가락·피아노 멈춤
      clearTimeout(duckTimer); duckMusic(1);
      if (!quizMode) return;
      if (!game.remainingToday()) {
        question = null;
        solved = hint = false;
        applySky(skyRotation(Date.now()));
        problem.textContent = t('오늘의 별자리 퀴즈를 모두 풀었어요. 광고를 보면 1문제 더 풀 수 있어요.', 'You solved today’s constellation questions. Watch an ad for one more.');
        caption.textContent = t('하늘을 움직여 별자리를 계속 관측할 수 있어요.', 'Drag the sky to keep stargazing.');
        render();
        return;
      }
      question = game.chooseQuestion(catalog, question);
      if (!question) return;
      const rotation = rotationForPattern(question, plazaSky);
      if (rotation !== plazaSky) applySky(rotation);
      active = null;
      selectedStars = new Set();
      lightCandidates = [...faintStars, ...allGuideStars];
      solved = hint = false;
      misses = 0;
      problem.textContent = question.clue;
      problem.classList.remove('is-new'); void problem.offsetWidth; problem.classList.add('is-new');
      caption.textContent = t('하늘을 움직여 정답 이름을 눌러보세요.', 'Drag the sky and tap the answer.');
      sfx.play('question', .5, !openedAt ? (openedAt = 1, 1.1) : 0); // 첫 문제는 관측 시작 소리 뒤에
      // V2270 C 사용자: 화살표는 두 번 틀렸을 때만(18초 뒤 저절로 나오던 것 뺌)
      render();
    }

    function answer(pattern) {
      if (book.isOpen()) return;
      if (!quizMode || !question && !game.remainingToday()) { sfx.play('lines', .6); aim(pattern); return; }
      if (!question || solved) return;
      if (pattern !== question) {
        misses++;
        sfx.play('wrong', .7);
        if (!hint && misses >= 2) sfx.play('hint', .55, .45);
        hint ||= misses >= 2;
        // V2270 C 사용자: 틀릴 때마다 하트 하나 깎고 까마귀가 지나감(하트가 0이면 더 깎지 않음)
        const lost = root.MoleGame.Economy?.spendHeart?.();
        showHearts();
        caption.textContent = lost ? t('다른 별자리예요. 하트 1개를 잃었어요.', 'Wrong constellation. You lost 1 heart.') : t('다른 별자리예요. 다시 찾아보세요.', 'Try another constellation.');
        root.MoleGame.HitFx?.crowFly?.(lens, modal);
        root.FGH?.Settings?.vibrate?.([30, 40, 50]);
        if (lost) {
          heartCount.classList.remove('is-lost'); void heartCount.offsetWidth; heartCount.classList.add('is-lost');
          const broken = element('div', 'star-observatory__broken', scopeFrame);
          broken.innerHTML = '<i></i><i></i><b>-1</b>';
          setTimeout(() => broken.remove(), 1300);
        }
        lens.classList.remove('star-observatory__lens--wrong');
        void lens.offsetWidth;
        lens.classList.add('star-observatory__lens--wrong');
        render();
        return;
      }
      if (!game.recordSolution()) { nextQuestion(); return; }
      solved = true;
      hint = false;
      const reward = game.award(pattern);
      showHearts();
      problem.classList.remove('is-new');
      // 정답: 망원경이 그 별자리로 스르륵 → 별을 잇는 선이 하나씩 → 빛이 터지고 → 카드
      const reveal = () => {
        if (!modal.isConnected || !found) return;
        clearTimeout(found.timer); found = null; trace = null; scopeFrame.classList.remove('is-found');
        book.won(pattern, reward, nextQuestion, sky);
        // 사용자: 카드 음악이 나오는 동안 바탕 음악은 작게(춤 + 클로즈업 피아노가 끝나면 되돌림)
        duckMusic(.25);
        duckTimer = setTimeout(() => duckMusic(1), { N: 8800, R: 9600, SR: 11600 }[reward.first ? pattern.rank : 'N']);
      };
      found = { reveal, timer: 0 };
      aim(pattern, () => {
        if (!found) return;
        sfx.play('correct', .65);
        trace = { pattern, at: performance.now(), time: calm ? 1 : 700 };
        render();
        found.timer = setTimeout(() => { scopeFrame.classList.add('is-found'); if (found) found.timer = setTimeout(reveal, calm ? 0 : 620); }, calm ? 0 : 720);
      });
      journal.textContent = t('도감', 'Book') + ' (' + catalog.filter(p => game.owns(p.id)).length + '/88)';
    }

    function paintStars(basis, now) {
      if (!skyLayer || !size) return;
      const k = 1 / Math.tan(fov / 2);
      const matrix = new Float32Array([0, 1, 2].flatMap(i =>
        [basis.right[i] * k, basis.up[i] * k, 0, basis.forward[i]]).concat([0, 0, 0, 0]));
      skyGL.viewport(0, 0, paint.width, paint.height);
      skyGL.clearColor(.036, .068, .134, 1);
      skyGL.clear(skyGL.COLOR_BUFFER_BIT);
      skyLayer.draw(matrix, 0, 1, scale, now / 1000, plazaSky);
    }

    function animateStars(now) {
      if (!book.isOpen() && now - skyTick >= 82) {
        skyTick = now;
        paintStars(orientation(lon, lat), now);
      }
      skyFrame = requestAnimationFrame(animateStars);
    }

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
      if (skyLayer) {
        paintStars(basis, performance.now());
      } else {
        const glow = context.createRadialGradient(size * .44, size * .42, 0, radius, radius, radius);
        glow.addColorStop(0, '#162b54');
        glow.addColorStop(1, '#070d20');
        context.fillStyle = glow;
        context.fillRect(0, 0, size, size);
        for (let band = 0; band < 4; band++) {
          const bright = .22 + .23 * band;
          const r = .45 + 1.85 * bright * bright;
          context.fillStyle = '#eaf6ff';
          context.globalAlpha = bright;
          context.beginPath();
          for (const point of brightnessBands[band]) {
            const p = project(point);
            if (!p || Math.hypot(p[0] - radius, p[1] - radius) > radius) continue;
            context.moveTo(p[0] + r, p[1]);
            context.arc(p[0], p[1], r, 0, Math.PI * 2);
          }
          context.fill();
        }
      }
      context.globalAlpha = 1;
      const bluePoints = new Set(catalog.filter(pattern => game.owns(pattern.id)).flatMap(pattern => pattern.paths.flat()));
      const visibleLights = new Set();
      for (const point of lightCandidates) {
        if (visibleLights.size >= 64) break;
        if (point[1] <= 0 || bluePoints.has(point) || visibleLights.has(point)) continue;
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
      for (const pattern of catalog) {
        const selected = pattern === active;
        const owned = game.owns(pattern.id);
        const tint = game.starColor(pattern.id, pattern.season).map(v => Math.round(v * 255));
        if ((!skyLayer && owned) || (!quizMode && showGuides && !owned)) {
          context.strokeStyle = owned ? 'rgba(' + tint.join(',') + ',.78)' : '#759bc04d';
          context.lineWidth = owned || selected ? 1.55 : .85;
          context.beginPath();
          for (const path of pattern.paths) {
            let linked = false;
            for (const star of path) {
              const p = star[1] > 0 ? project(star) : null;
              if (!p) { linked = false; continue; }
              if (linked) context.lineTo(p[0], p[1]);
              else context.moveTo(p[0], p[1]);
              linked = true;
            }
          }
          context.stroke();
        }
        if (!skyLayer && owned) {
          context.fillStyle = 'rgb(' + tint.join(',') + ')';
          context.beginPath();
          for (const star of pattern.paths.flat()) {
            const p = star[1] > 0 ? project(star) : null;
            if (p) { context.moveTo(p[0] + 2.3, p[1]); context.arc(p[0], p[1], 2.3, 0, Math.PI * 2); }
          }
          context.fill();
        }
      }
      hitLabels = [];
      context.textAlign = 'center';
      context.font = '14px Jua, system-ui, sans-serif';
      for (const pattern of catalog) {
        const tint = game.starColor(pattern.id, pattern.season).map(v => Math.round(v * 255));
        for (const center of pattern.centers) {
          const p = center[1] > 0 ? project(center) : null;
          if (!p || Math.hypot(p[0] - radius, p[1] - radius) > radius * .92) continue;
          const width = context.measureText(pattern.name).width + 12;
          const x = clamp(p[0], width / 2 + 4, size - width / 2 - 4);
          const y = [0, -20, 20, -40, 40].map(offset => p[1] + 12 + offset).find(value =>
            Math.hypot(x - radius, value - radius) < radius * .89 &&
            !hitLabels.some(label => Math.abs(label.x - x) < (label.width + width) / 2 && Math.abs(label.y - value) < 18));
          if (y === undefined) continue;
          hitLabels.push({ pattern, x, y, width });
          context.fillStyle = '#081227be';
          context.fillRect(x - width / 2, y - 10, width, 18);
          context.fillStyle = game.owns(pattern.id) ? 'rgb(' + tint.join(',') + ')' : '#e4eaf5';
          context.fillText(pattern.name, x, y + 3);
        }
      }
      if (trace) drawTrace(project);
      // 하늘을 움직이면 테두리 눈금과 톱니가 함께 돌고, 방 안은 살짝 반대로 밀림
      ring.style.rotate = lon * .55 + 'rad';
      compass.style.setProperty('--north', Math.atan2(-basis.right[2], -basis.up[2]) + 'rad'); // 하늘의 북극 방향
      gears.forEach((gear, i) => { gear.style.rotate = (lon * 1.6 + lat * 1.1 - Math.log(fov) * 2.4) * [1, -1.35, -1.8][i] + 'rad'; });
      scene.style.translate = Math.sin(lon) * -7 + 'px ' + lat * 5 + 'px';
      arrow.hidden = !(hint && quizMode && !solved && question);
      if (!arrow.hidden) {
        const target = question.centers.reduce((best, p) => dot(p, basis.forward) > dot(best, basis.forward) ? p : best);
        const theta = Math.atan2(dot(basis.right, target), dot(basis.up, target));
        const reach = radius * .72;
        arrow.style.left = radius + Math.sin(theta) * reach + 'px';
        arrow.style.top = radius - Math.cos(theta) * reach + 'px';
        arrow.style.setProperty('--star-hint-angle', theta + 'rad');
      }
    }

    // 별을 잇는 금빛 선이 차례로 그려지고, 닿은 별이 톡 커짐
    function drawTrace(project) {
      const age = performance.now() - trace.at, done = clamp(age / trace.time, 0, 1), lines = [];
      let total = 0;
      for (const path of trace.pattern.paths) for (let i = 1; i < path.length; i++) {
        const a = path[i - 1][1] > 0 && project(path[i - 1]), b = path[i][1] > 0 && project(path[i]);
        if (!a || !b) continue;
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        lines.push([a, b, total, length]); total += length;
      }
      let left = total * done;
      context.lineCap = 'round';
      // 등급 색: N 하늘 · R 형광 연두 · SR 밝은 금(카드 테두리 빛과 같음)
      const tone = { N: '#89d6ff', R: '#5cff85', SR: '#ffd93d' }[trace.pattern.rank];
      for (const [width, color] of [[9, tone + '38'], [4.5, tone + 'a0'], [1.8, '#fffdf4']]) {
        context.lineWidth = width; context.strokeStyle = color; context.beginPath();
        for (const [a, b, from, length] of lines) {
          const k = clamp((left - from) / (length || 1), 0, 1);
          if (k > 0) { context.moveTo(a[0], a[1]); context.lineTo(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k); }
        }
        context.stroke();
      }
      for (const [a, b, from, length] of lines) for (const [p, at] of [[a, from], [b, from + length]]) {
        if (left < at - .5) continue;
        const pop = 1 + 1.5 * Math.max(0, 1 - (left - at) / Math.max(1, total * .22)), r = 3.2 * pop;
        const light = context.createRadialGradient(p[0], p[1], 0, p[0], p[1], r * 3);
        light.addColorStop(0, '#fff'); light.addColorStop(.3, tone + 'd0'); light.addColorStop(1, tone + '00');
        context.fillStyle = light; context.beginPath(); context.arc(p[0], p[1], r * 3, 0, Math.PI * 2); context.fill();
      }
      if (done < 1 || age < trace.time + 500) render();
    }

    // 시점을 부드럽게 옮김(손을 대면 바로 멈춤)
    function glide(to, time, after) {
      cancelAnimationFrame(gliding);
      const from = { lon, lat, fov }, start = performance.now();
      const turn = Math.atan2(Math.sin(to.lon - from.lon), Math.cos(to.lon - from.lon));
      if (calm || !size) { ({ lon, lat, fov } = to); render(); after?.(); return; }
      const step = now => {
        const k = clamp((now - start) / time, 0, 1), e = k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
        lon = from.lon + turn * e; lat = from.lat + (to.lat - from.lat) * e; fov = from.fov + (to.fov - from.fov) * e;
        render();
        if (k < 1) gliding = requestAnimationFrame(step); else { gliding = 0; after?.(); }
      };
      gliding = requestAnimationFrame(step);
    }

    function render() {
      if (!frame) frame = requestAnimationFrame(draw);
    }

    function resize() {
      size = lens.clientWidth;
      scale = Math.min(root.devicePixelRatio || 1, 2);
      paint.width = paint.height = sky.width = sky.height = Math.ceil(size * scale);
      render();
    }

    function aim(pattern, after) {
      const rotation = rotationForPattern(pattern, plazaSky);
      if (rotation !== plazaSky) applySky(rotation);
      active = pattern;
      selectedStars = new Set(pattern.paths.flat());
      lightCandidates = [...selectedStars, ...faintStars, ...allGuideStars];
      caption.textContent = formatCoordinates(pattern.equatorialCenter, lang === 'ko');
      glide(centerOn(pattern, .02), 620, after);
    }

    function pan(dx, dy) {
      if (!size) return;
      const step = fov / size;
      lon = (lon + dx * step / Math.max(.18, Math.cos(lat))) % (Math.PI * 2);
      lat = clamp(lat + dy * step, .02, 1.56);
      render();
    }

    function zoom(factor) {
      const next = clamp((zoomTo && gliding ? zoomTo : fov) * factor, MIN_FOV, MAX_FOV);
      zoomTo = next;
      glide({ lon, lat, fov: next }, 260);
      lens.classList.remove('is-focusing'); void lens.offsetWidth; lens.classList.add('is-focusing');
    }

    sky.addEventListener('pointerdown', (event) => {
      if (pointer || event.button !== 0) return;
      if (found) { if (trace) found.reveal(); return; } // 정답 연출은 누르면 바로 카드로
      cancelAnimationFrame(gliding); gliding = 0;
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY,
        startX: event.clientX, startY: event.clientY, moved: false };
      sky.setPointerCapture(event.pointerId);
    });
    sky.addEventListener('pointermove', (event) => {
      if (pointer?.id !== event.pointerId) return;
      if (!pointer.moved && Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) >= 10) pointer.moved = true;
      if (!pointer.moved) return;
      pan(event.clientX - pointer.x, event.clientY - pointer.y);
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    });
    sky.addEventListener('pointerup', (event) => {
      if (pointer?.id !== event.pointerId) return;
      const tap = !pointer.moved && Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) < 10;
      pointer = null;
      if (!tap) return;
      const rect = sky.getBoundingClientRect();
      const x = event.clientX - rect.left, y = event.clientY - rect.top;
      const label = hitLabels.filter(item => Math.abs(item.x - x) <= item.width / 2 + 5 && Math.abs(item.y - y) <= 12)
        .sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y))[0];
      if (label) answer(label.pattern);
    });
    for (const type of ['pointercancel', 'lostpointercapture']) {
      sky.addEventListener(type, (event) => { if (pointer?.id === event.pointerId) pointer = null; });
    }
    sky.addEventListener('keydown', (event) => {
      if ((event.key === 'Enter' || event.key === ' ') && hitLabels.length) {
        event.preventDefault();
        const nearest = hitLabels.reduce((a, b) => Math.hypot(a.x - size / 2, a.y - size / 2) <
          Math.hypot(b.x - size / 2, b.y - size / 2) ? a : b);
        answer(nearest.pattern);
        return;
      }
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
    journal.addEventListener('click', () => book.open(journal));
    adMore.addEventListener('click', () => {
      const ads = root.MoleGame.Ads;
      if (!ads?.rewarded || adMore.disabled) return;
      sfx.play('tap', .7);
      adMore.disabled = true;
      const watching = ads.rewarded();
      /* V2154 C 사용자: 광고 창이 관측창(맨 위 대화상자) 뒤에 가려 안 보이던 것 → 관측창 안으로 옮겨 보이게 */
      const overlay = document.body.lastElementChild;
      if (overlay?.classList.contains('ad-overlay')) modal.appendChild(overlay);
      watching.then(ok => {
        if (!ok) return;
        game.addBonusQuestion();
        if (!quizMode) changeMode.click();
        else if (!question) nextQuestion();
      }).finally(() => { adMore.disabled = false; });
    });
    changeMode.addEventListener('click', () => {
      quizMode = !quizMode;
      if (!quizMode) sfx.play('tap', .7);
      problem.hidden = !quizMode;
      guides.hidden = quizMode;
      changeMode.textContent = quizMode ? t('자유 관측', 'Free view') : t('별자리 퀴즈', 'Star quiz');
      if (quizMode) nextQuestion();
      else {
        applySky(skyRotation(Date.now()));
        caption.textContent = t('하늘을 움직여 별자리를 둘러보세요.', 'Drag to explore the sky.');
        render();
      }
    });
    guides.addEventListener('click', () => {
      showGuides = !showGuides;
      if (showGuides) sfx.play('lines', .6); else sfx.play('tap', .7);
      guides.setAttribute('aria-pressed', String(showGuides));
      render();
    });
    zoomIn.addEventListener('click', () => { sfx.play('zoom', .6, 0, 1.12); zoom(.8); });
    zoomOut.addEventListener('click', () => { sfx.play('zoom', .6, 0, .84); zoom(1.25); });
    modal.addEventListener('cancel', (event) => {
      event.preventDefault();
      if (book.isOpen()) book.dismiss();
      else close();
    });
    const observer = new ResizeObserver(resize);
    modal.addEventListener('close', () => {
      abort.abort();
      observer.disconnect();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(gliding);
      if (found) { clearTimeout(found.timer); found = null; }
      cancelAnimationFrame(skyFrame);
      skyLayer?.dispose();
      sea?.dispose();
      skyGL?.getExtension('WEBGL_lose_context')?.loseContext(); // 들어올 때마다 쌓이지 않게 돌려줌(한도를 넘으면 광장 화면이 꺼짐)
      book.dispose();
      clearTimeout(duckTimer); duckMusic(1);
      sfx.close();
      modal.remove();
      returnToWindow();
    }, { once: true });

    document.body.appendChild(modal);
    modal.showModal();
    sfx.play('open', .5);
    /* V2209 C 사용자: 첨성대 진입 설명 창 = 두더지팡 규칙 창과 같은 틀(앱 켜고 처음 한 번 · 다시 보지 않기). 관측창은 맨 위 층(dialog)이라 설명 창을 그 안으로 옮김 */
    const Guide = root.MoleGame.GameGuide, GUIDE_KEY = 'mole.observatory.guide.v1';
    if (Guide?.showInfo && !open.guideShown && Guide.shouldShow(GUIDE_KEY)) {
      open.guideShown = true;
      Guide.showInfo({ skipKey: GUIDE_KEY, title: t('첨성대 별자리 관측', 'Cheomseongdae Stargazing'),
        clearCondition: t('문제 힌트에 맞는 별자리를 하늘에서 찾아 이름을 누르면 정답', 'Find the constellation that matches the clue and tap its name'),
        notes: [
          t('하늘을 끌어서 움직이고 −/+ 버튼으로 넓게 보거나 확대해요.', 'Drag to move the sky and use −/+ to zoom.'),
          t('오늘의 퀴즈는 하루 2문제예요. 광고 버튼으로 광고를 보면 1문제를 더 풀 수 있어요(볼 때마다 계속).', 'You get 2 quiz questions a day. Watch an ad for one more, as many times as you like.'),
          t('문제에 나오는 동서남북은 관측 원 테두리의 글자를 보세요. 하늘을 움직이면 함께 돌아요.', 'For directions in a clue, use the N, E, S and W marks around the edge. They turn with the sky.'),
          t('틀릴 때마다 하트가 1개씩 줄어요.', 'Each wrong answer costs 1 heart.'),
          t('정답이면 별자리 카드를 받아요. 처음 받는 카드는 등급에 따라 하트·티켓을 N 1개 · R 2개 · SR 3개씩, 이미 가진 카드는 티켓 1장이에요.', 'Correct answers give constellation cards. New cards give hearts and tickets: N 1 · R 2 · SR 3 each; duplicates give 1 ticket.'),
          t('카드는 봄·여름·가을·겨울로 나뉘어요. 도감에서 카드 모음과 별자리 지도를 보고, 카드의 ⓘ로 신화·찾는 법 같은 자세한 이야기를 읽어요.', 'Cards are sorted by season. Browse them and the star map in the journal; tap ⓘ on a card for myths and viewing tips.'),
          t('88장을 모두 모으면 팡팡 캐논 1개를 우편함으로 보내 드려요(한 번만).', 'Collect all 88 cards to receive a Pang Pang Cannon in your mailbox (once).'),
          t('자유 관측 버튼으로 문제 없이 하늘을 둘러볼 수도 있어요.', 'Use Free view to look around the sky without a quiz.')
        ] });
      const overlay = document.getElementById('mole-game-rules');
      if (overlay) modal.appendChild(overlay);
    }
    observer.observe(lens);
    /* 관측창 = 화면 전체의 위아래 한가운데. 자리가 좁은 폰은 문제 상자·버튼에 닿기 직전까지만 */
    const centering = new ResizeObserver(() => {
      const box = stage.getBoundingClientRect(), view = modal.getBoundingClientRect();
      const room = Math.max(0, box.height / 2 - scopeFrame.offsetWidth * .59);
      const shift = view.top + view.height / 2 - (box.top + box.height / 2);
      scopeFrame.style.translate = '0 ' + Math.max(-room, Math.min(room, shift)).toFixed(1) + 'px';
    });
    centering.observe(stage);
    abort.signal.addEventListener('abort', () => centering.disconnect());
    resize();

    const questions = fetch('assets/home3d/observatory-questions.json').then(response => {
      if (!response.ok) throw Error('Questions HTTP ' + response.status);
      return response.json();
    }).catch(error => { console.warn('Observatory questions', error); return null; });
    Promise.all([loadCatalog(), questions]).then(([data, clues]) => {
      if (abort.signal.aborted) return;
      const names = { UMa: 'Ursa Major', UMi: 'Ursa Minor', Crt: 'Crater', Cru: 'Crux', Dor: 'Dorado' };
      catalog = data.constellations.map(pattern => {
        const en = names[pattern.id] || pattern.en.replace(/ /g, ' ');
        return { id: pattern.id, name: t(pattern.ko, en), en,
          equatorialCenter: pattern.centers[0], rawPaths: pattern.paths, rawCenters: pattern.centers,
          ...game.metadata(pattern, clues, lang === 'ko') };
      });
      rawStars = data.stars;
      // 드문 글자(뱀·큘·털 등)는 글꼴 조각이 늦게 와 다른 글꼴로 그려짐 → 이름 글꼴을 다 받은 뒤 다시 그림
      document.fonts?.load?.('14px Jua', catalog.map(p => p.name).join('')).then(() => { if (!abort.signal.aborted) render(); }).catch(() => {});
      applySky(plazaSky);
      journal.textContent = t('도감', 'Book') + ' (' + catalog.filter(p => game.owns(p.id)).length + '/88)';
      message.hidden = true;
      controls.hidden = false;
      if (clues) nextQuestion();
      else {
        quizMode = false;
        problem.textContent = t('문제를 불러오지 못했습니다.', 'Questions could not be loaded.');
        changeMode.hidden = true;
        guides.hidden = false;
        render();
      }
      skyGL = paint.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
      if (skyGL) createPlazaStars(skyGL, true).then(layer => {
        if (abort.signal.aborted) { layer?.dispose(); return; }
        if (!layer) return;
        skyLayer = layer;
        skyGL.enable(skyGL.BLEND);
        skyGL.blendFunc(skyGL.SRC_ALPHA, skyGL.ONE);
        skyFrame = requestAnimationFrame(animateStars);
        render();
      }).catch(error => console.warn('Telescope WebGL', error));
      paint.addEventListener('webglcontextlost', () => {
        if (abort.signal.aborted) return;
        cancelAnimationFrame(skyFrame);
        skyLayer = null;
        render();
      });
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
