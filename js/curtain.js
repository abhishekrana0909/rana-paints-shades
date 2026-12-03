// Falling curtain hero: a small verlet cloth simulation rendered with raw WebGL (no libraries).
// Every 3s a new curtain (printed with a brand photo) drops from the top, sways under gravity and settles.
(function () {
  let S = null;
  const VS = 'attribute vec2 p;attribute vec2 uv;attribute float sh;uniform vec2 res;varying vec2 vUv;varying float vSh;' +
    'void main(){vec2 c=p/res*2.0-1.0;gl_Position=vec4(c.x,-c.y,0.0,1.0);vUv=uv;vSh=sh;}';
  const FS = 'precision mediump float;uniform sampler2D t;varying vec2 vUv;varying float vSh;' +
    'void main(){vec4 c=texture2D(t,vUv);gl_FragColor=vec4(c.rgb*vSh,1.0);}';

  function loadImg(src) { return new Promise(r => { const im = new Image(); im.onload = () => r(im); im.onerror = () => r(null); im.src = src; }); }

  // Draw one brand "print" onto a 2D canvas; this becomes the cloth texture.
  function bake(sl, img, logo, tw, th) {
    const c = document.createElement('canvas'); c.width = tw; c.height = th; const x = c.getContext('2d');
    x.fillStyle = '#2a2f31'; x.fillRect(0, 0, tw, th);
    if (img) { const s = Math.max(tw / img.width, th / img.height), w = img.width * s, h = img.height * s; x.drawImage(img, (tw - w) / 2, (th - h) / 2, w, h); }
    let g = x.createLinearGradient(0, 0, 0, th);
    g.addColorStop(0, 'rgba(14,18,20,.55)'); g.addColorStop(.28, 'rgba(14,18,20,.05)'); g.addColorStop(.55, 'rgba(14,18,20,.05)'); g.addColorStop(1, 'rgba(14,18,20,.82)');
    x.fillStyle = g; x.fillRect(0, 0, tw, th);
    const pad = Math.round(tw * .045), base = th > tw ? th * .72 : th * .84, nameSize = Math.round(th > tw ? tw * .115 : Math.min(th * .1, tw * .07));
    x.fillStyle = '#fff'; x.font = `500 ${nameSize}px "Cormorant Garamond", Georgia, serif`; x.textBaseline = 'alphabetic';
    x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 18;
    x.fillText(sl.name, pad, base - nameSize * .55);
    x.shadowBlur = 0; x.font = `300 ${Math.round(nameSize * .3)}px Jost, system-ui, sans-serif`; x.globalAlpha = .9;
    x.fillText(sl.sub, pad, base); x.globalAlpha = 1;
    if (logo) {
      const lh = Math.round(nameSize * (sl.logoScale || .55)), lw = logo.width * lh / logo.height, px = Math.round(lh * .45), py = Math.round(lh * .28);
      const bx = pad, by = base - nameSize * 1.75 - lh - py * 2, bw = lw + px * 2, bh = lh + py * 2, r = bh / 2;
      x.fillStyle = '#fff'; x.beginPath(); x.moveTo(bx + r, by); x.arcTo(bx + bw, by, bx + bw, by + bh, r); x.arcTo(bx + bw, by + bh, bx, by + bh, r); x.arcTo(bx, by + bh, bx, by, r); x.arcTo(bx, by, bx + bw, by, r); x.fill();
      x.drawImage(logo, bx + px, by + py, lw, lh);
    }
    return c;
  }

  function Cloth(st, tex, settled) {
    const { W, H, N, M } = st, n = N * M, cw = W * 1.06, chh = H * 1.04;
    this.tex = tex; this.pos = new Float32Array(n * 3); this.prev = new Float32Array(n * 3); this.sh = new Float32Array(n);
    this.rx = cw / (N - 1); this.ry = chh / (M - 1); this.x0 = -W * .03;
    this.rodY = settled ? 0 : -chh - 30; this.rodV = 0; this.landed = !!settled; this.age = settled ? 99 : 0;
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
      const k = (j * N + i) * 3, wav = settled ? 0 : Math.sin(i * .9 + j * .4) * 14 + (Math.random() - .5) * 10;
      this.pos[k] = this.x0 + i * this.rx; this.pos[k + 1] = this.rodY + j * this.ry; this.pos[k + 2] = wav;
      this.prev[k] = this.pos[k]; this.prev[k + 1] = this.pos[k + 1]; this.prev[k + 2] = wav;
    }
  }
  Cloth.prototype.step = function (st, dt, time) {
    const { N, M } = st, P = this.pos, Q = this.prev, G = 2600, dt2 = dt * dt, damp = .988;
    if (!this.landed) { this.rodV += G * dt; this.rodY += this.rodV * dt; if (this.rodY >= 0) { this.rodY = 0; this.rodV = 0; this.landed = true; } }
    this.age += dt;
    const calm = Math.min(1, this.age / 2.5), wind = 70 * (1 - .6 * calm) + 18;
    for (let j = 1; j < M; j++) for (let i = 0; i < N; i++) {
      const k = (j * N + i) * 3, x = P[k], y = P[k + 1], z = P[k + 2];
      const vx = (x - Q[k]) * damp, vy = (y - Q[k + 1]) * damp, vz = (z - Q[k + 2]) * damp;
      Q[k] = x; Q[k + 1] = y; Q[k + 2] = z;
      const wz = Math.sin(time * 1.6 + x * .009 + y * .004) * wind, wx = Math.sin(time * .9 + y * .006) * wind * .25;
      P[k] = x + vx + wx * dt2; P[k + 1] = y + vy + G * dt2; P[k + 2] = z + vz + wz * dt2;
    }
    for (let i = 0; i < N; i++) { const k = i * 3; P[k] = this.x0 + i * this.rx; P[k + 1] = this.rodY; P[k + 2] = 0; Q[k] = P[k]; Q[k + 1] = P[k + 1]; Q[k + 2] = 0; }
    for (let it = 0; it < 4; it++) {
      for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
        const a = j * N + i;
        if (i < N - 1) this.link(a, a + 1, this.rx, j === 0);
        if (j < M - 1) this.link(a, a + N, this.ry, false, j === 0);
      }
    }
  };
  Cloth.prototype.link = function (a, b, rest, bothPinned, aPinned) {
    if (bothPinned) return;
    const P = this.pos, ka = a * 3, kb = b * 3, dx = P[kb] - P[ka], dy = P[kb + 1] - P[ka + 1], dz = P[kb + 2] - P[ka + 2];
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, f = (d - rest) / d;
    if (aPinned) { P[kb] -= dx * f; P[kb + 1] -= dy * f; P[kb + 2] -= dz * f; return; }
    const h = f * .5; P[ka] += dx * h; P[ka + 1] += dy * h; P[ka + 2] += dz * h; P[kb] -= dx * h; P[kb + 1] -= dy * h; P[kb + 2] -= dz * h;
  };
  Cloth.prototype.shade = function (st) {
    const { N, M } = st, P = this.pos, L = [-.32, -.5, .8], ll = Math.hypot(...L);
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
      const i0 = Math.max(0, i - 1), i1 = Math.min(N - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(M - 1, j + 1);
      const a = (j * N + i0) * 3, b = (j * N + i1) * 3, c = (j0 * N + i) * 3, d = (j1 * N + i) * 3;
      const tx = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], ty = [P[d] - P[c], P[d + 1] - P[c + 1], P[d + 2] - P[c + 2]];
      let nx = tx[1] * ty[2] - tx[2] * ty[1], ny = tx[2] * ty[0] - tx[0] * ty[2], nz = tx[0] * ty[1] - tx[1] * ty[0];
      const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl; if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const dif = Math.max(0, (nx * L[0] + ny * L[1] + nz * L[2]) / ll);
      this.sh[j * N + i] = Math.min(1.22, .36 + .78 * dif + .12 * Math.pow(dif, 12));
    }
  };

  function mount(root, slides, onChange) {
    unmount();
    const cv = root.querySelector('.ch-cv'), reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let gl = null; try { gl = !reduce && cv.getContext('webgl', { antialias: true, alpha: false }); } catch (e) { gl = null; }
    const st = S = { root, slides, onChange, idx: -1, cloths: [], raf: 0, timer: 0, vis: true, alive: true, gl, cv };
    if (!gl) { fallback(st); return; }
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { fallback(st); return; }
    gl.useProgram(pr); st.pr = pr; st.buf = gl.createBuffer(); st.ibuf = gl.createBuffer();
    st.aP = gl.getAttribLocation(pr, 'p'); st.aU = gl.getAttribLocation(pr, 'uv'); st.aS = gl.getAttribLocation(pr, 'sh'); st.uRes = gl.getUniformLocation(pr, 'res');
    size(st);
    const fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    Promise.all([fonts, ...slides.map(s => loadImg(s.img)), ...slides.map(s => loadImg(s.logo))]).then(r => {
      if (!st.alive) return; const imgs = r.slice(1, 1 + slides.length), logos = r.slice(1 + slides.length);
      st.prints = slides.map((s, i) => ({ s, img: imgs[i], logo: logos[i] }));
      st.texs = st.prints.map(p => texFrom(st, p));
      drop(st, 0); arm(st);
      st.io = new IntersectionObserver(es => { st.vis = es[0].isIntersecting; if (st.vis && !st.raf) loop(st); }, { threshold: .05 }); st.io.observe(root);
      st.last = performance.now(); loop(st);
    });
    st.onResize = () => { if (!st.alive) return; size(st); if (st.prints) { st.texs.forEach(t => gl.deleteTexture(t)); st.texs = st.prints.map(p => texFrom(st, p)); st.cloths = [new Cloth(st, st.texs[st.idx], true)]; } };
    addEventListener('resize', st.onResize);
  }
  function texFrom(st, p) {
    const gl = st.gl, tw = Math.min(2048, Math.round(st.W * st.dpr)), th = Math.round(tw * st.H / st.W);
    const c = bake(p.s, p.img, p.logo, tw, th), t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  }
  function size(st) {
    const r = st.root.getBoundingClientRect(), small = r.width < 700;
    st.W = Math.max(320, r.width); st.H = Math.max(320, r.height); st.dpr = Math.min(2, devicePixelRatio || 1);
    st.N = small ? 22 : 34; st.M = small ? 26 : 24;
    st.cv.width = Math.round(st.W * st.dpr); st.cv.height = Math.round(st.H * st.dpr);
    const gl = st.gl, N = st.N, M = st.M, idx = [];
    for (let j = 0; j < M - 1; j++) for (let i = 0; i < N - 1; i++) { const a = j * N + i; idx.push(a, a + 1, a + N, a + 1, a + N + 1, a + N); }
    st.nIdx = idx.length; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, st.ibuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    st.vdata = new Float32Array(N * M * 5);
  }
  function drop(st, i) {
    st.idx = (i + st.slides.length) % st.slides.length;
    const c = new Cloth(st, st.texs[st.idx], false); st.cloths.push(c); if (st.cloths.length > 2) st.cloths.shift();
    st.onChange && st.onChange(st.idx);
  }
  function arm(st) { clearInterval(st.timer); st.timer = setInterval(() => { if (st.vis && !document.hidden) drop(st, st.idx + 1); }, 3000); }
  function loop(st) {
    st.raf = 0; if (!st.alive || !st.vis) return;
    const now = performance.now(), el = Math.min(.05, (now - (st.last || now)) / 1000); st.last = now; st.time = (st.time || 0) + el;
    const sub = 2, dt = el / sub;
    for (const c of st.cloths) for (let s = 0; s < sub; s++) c.step(st, Math.max(dt, 1 / 240), st.time);
    draw(st); st.raf = requestAnimationFrame(() => loop(st));
  }
  function draw(st) {
    const gl = st.gl, { N, M } = st, V = st.vdata;
    gl.viewport(0, 0, st.cv.width, st.cv.height); gl.clearColor(.12, .14, .15, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(st.uRes, st.W, st.H); gl.bindBuffer(gl.ARRAY_BUFFER, st.buf); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, st.ibuf);
    for (const c of st.cloths) {
      c.shade(st); const P = c.pos;
      for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const p = j * N + i, k = p * 5, q = p * 3; V[k] = P[q]; V[k + 1] = P[q + 1]; V[k + 2] = i / (N - 1); V[k + 3] = j / (M - 1); V[k + 4] = c.sh[p]; }
      gl.bufferData(gl.ARRAY_BUFFER, V, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(st.aP); gl.vertexAttribPointer(st.aP, 2, gl.FLOAT, false, 20, 0);
      gl.enableVertexAttribArray(st.aU); gl.vertexAttribPointer(st.aU, 2, gl.FLOAT, false, 20, 8);
      gl.enableVertexAttribArray(st.aS); gl.vertexAttribPointer(st.aS, 1, gl.FLOAT, false, 20, 16);
      gl.bindTexture(gl.TEXTURE_2D, c.tex); gl.drawElements(gl.TRIANGLES, st.nIdx, gl.UNSIGNED_SHORT, 0);
    }
  }
  function fallback(st) {
    st.root.classList.add('ch-static'); const box = st.root.querySelector('.ch-fb');
    box.innerHTML = st.slides.map((s, i) => `<div class="ch-fbi${i ? '' : ' on'}" style="background-image:url(${s.img})"><div class="ch-fbt"><img src="${s.logo}" alt=""><b>${s.name}</b><span>${s.sub}</span></div></div>`).join('');
    const items = [...box.children]; st.idx = 0; st.onChange && st.onChange(0);
    st.goFb = i => { st.idx = (i + items.length) % items.length; items.forEach((e, k) => e.classList.toggle('on', k === st.idx)); st.onChange && st.onChange(st.idx); };
    st.timer = setInterval(() => { if (!document.hidden) st.goFb(st.idx + 1); }, 3000);
  }
  function go(i) { const st = S; if (!st) return; if (st.goFb) { st.goFb(i); clearInterval(st.timer); st.timer = setInterval(() => st.goFb(st.idx + 1), 3000); return; } if (!st.texs) return; drop(st, i); arm(st); }
  function unmount() {
    const st = S; if (!st) return; st.alive = false; clearInterval(st.timer); if (st.raf) cancelAnimationFrame(st.raf); if (st.io) st.io.disconnect();
    if (st.onResize) removeEventListener('resize', st.onResize); S = null;
  }
  window.CURTAIN = { mount, unmount, go, _s: () => S, _draw: () => S && draw(S), _step: (n, dt) => { for (let k = 0; k < n; k++) { S.time = (S.time || 0) + dt; for (const c of S.cloths) c.step(S, dt, S.time); } draw(S); } };
})();
