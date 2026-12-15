/**
 * arc-lightplay.js — ARC UI hero background
 *
 * Plasma and caustics as one material. Slow ridged-noise filaments are the
 * structure; the gas between them carries a fine caustic shimmer; both read
 * one domain warp, so they drift and turn over together. The red and blue
 * channels read everything a hair apart (chromatic aberration), which
 * fringes every filament like a hologram. Behind the copy the field goes
 * out of focus rather than dark: filaments open into broad dim glows and
 * the shimmer fades, so the light stays alive around the text with nothing
 * sharp to fight the letters. Film grain, one screen pixel per grain,
 * re-seeded 24 times a second. The light comes up once on load; nothing
 * follows the pointer.
 *
 * Drop-in for arcui.dev:
 *   - Colors are read LIVE from var(--accent-primary) / var(--accent-secondary)
 *     on :root, and re-read whenever html[data-theme] (or class/style) mutates —
 *     so it follows your existing theme system, including the light-theme teal
 *     deepening, with zero configuration. No other colour appears.
 *   - Theme detection: html[data-theme="light"|"dark"], falling back to
 *     prefers-color-scheme.
 *   - Performance:
 *       * Pre-baked 256×256 tileable RG value-noise texture turns every 2D
 *         value-noise lookup into a single hardware bilinear fetch (eliminating
 *         ~84 procedural hashes/pixel and mobile mediump precision drift).
 *       * Async shader compilation via KHR_parallel_shader_compile when
 *         available (and parallel compile/link before status queries otherwise),
 *         so WebGL startup never stalls page hydration or first paint.
 *       * Pass 1 draws the light field at reduced resolution (with adaptive
 *         downscaling on slow GPUs); Pass 2 composites at native device pixels
 *         with crisp film grain and no redundant clear/blend pass.
 *       * Scroll/resize DOM reads are coalesced into the rAF loop and skipped
 *         while offscreen; theme uniforms upload only while easing.
 *       * Paused when offscreen or tab-hidden; one static frame under
 *         prefers-reduced-motion.
 *   - `quiet`: up to four elements (the copy, the top bar, a panel); the
 *     field defocuses behind them, re-measured on resize and scroll.
 *
 * Usage (Astro):
 *   <canvas class="lightplay" data-lightplay></canvas>
 *   <script>
 *     import { initLightplay } from '../scripts/arc-lightplay.js';
 *     const dispose = initLightplay(document.querySelector('[data-lightplay]'), {
 *       onReady: () => hero.classList.add('hero--live'),
 *     });
 *   </script>
 */

const DEFAULTS = {
  quiet: [],           // up to four elements the field defocuses behind
  igniteDur: 2.2,      // seconds for the light to come up on load
  dprCap: 2,           // devicePixelRatio ceiling for the grain pass
  lightScale: 0.65,    // Pass 1 resolution relative to Pass 2
  minLightScale: 0.42, // adaptive floor if sustained frame times exceed budget
  maxLightWidth: 1440, // cap Pass 1 width so 4K/5K displays stay fast
  onReady: null,       // called once the first compiled frame is painted
};

// Deterministic 256×256 RGBA value-noise tile (cached across SPA navigations).
// Two independent channels (R, G) let domain-warp lookups read both axes in a
// single hardware bilinear sample.
let cachedNoiseData = null;
function getNoiseData() {
  if (cachedNoiseData) return cachedNoiseData;
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  // SplitMix32: fast, reproducible, artifact-free 8-bit uniform noise.
  let s = 0x9e3779b9;
  const next = () => {
    s = (s + 0x9e3779b9) | 0;
    let t = Math.imul(s ^ (s >>> 16), 0x85ebca6b);
    t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35);
    return ((t ^ (t >>> 16)) >>> 24) & 255;
  };
  for (let i = 0; i < data.length; i += 4) {
    data[i] = next();
    data[i + 1] = next();
    data[i + 2] = next();
    data[i + 3] = 255;
  }
  cachedNoiseData = data;
  return data;
}

export function initLightplay(canvas, options = {}) {
  const o = { ...DEFAULTS, ...options };
  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: true,
    preserveDrawingBuffer: false,
    powerPreference: 'default',
  });
  if (!gl) {
    o.onReady?.();
    return () => {};
  }

  const parallelExt = gl.getExtension('KHR_parallel_shader_compile');

  const VERT = `
    attribute vec2 a;
    void main(){ gl_Position = vec4(a, 0.0, 1.0); }
  `;

  // Pass 1: reduced-resolution plasma filaments + caustic shimmer + depth of field.
  // Quiet boxes arrive pre-transformed as vec4(centerX, centerY, invHalfW, invHalfH)
  // in UV space (invHalfW == 0 marks an unused slot), avoiding per-pixel divisions.
  const FRAG = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    uniform sampler2D u_noise;
    uniform vec2  u_res;
    uniform float u_time;
    uniform vec3  u_c1;
    uniform vec3  u_c2;
    uniform float u_light;
    uniform float u_ignite;
    uniform float u_scroll;
    uniform vec4  u_quiet[4];

    const float INV_256 = 1.0 / 256.0;
    const vec2  CA_DIR  = vec2(0.8574929, 0.5144958); // normalize(vec2(1.0, 0.6))

    // Hardware-accelerated smoothstepped 2D value noise via 256x256 REPEAT tile.
    // Returns two independent noise channels (.r and .g) in one bilinear fetch.
    vec2 n2rg(vec2 p){
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return texture2D(u_noise, (i + u + 0.5) * INV_256).rg;
    }
    float n2(vec2 p){
      return n2rg(p).r;
    }
    float fbm(vec2 p){
      float v = 0.5 * n2(p);
      p = p * 2.07 + vec2(13.7, 5.1);
      v += 0.25 * n2(p);
      p = p * 2.07 + vec2(13.7, 5.1);
      v += 0.125 * n2(p);
      return v;
    }

    void main(){
      vec2 uv = gl_FragCoord.xy / u_res;
      float aspect = u_res.x / u_res.y;
      vec2 q = vec2(uv.x * aspect, uv.y);
      float t = u_time;
      float igE = u_ignite * u_ignite * (3.0 - 2.0 * u_ignite);

      // ---- depth of field behind quiet boxes (superellipse p=3) ----
      // Pre-scaled inverse radii arrive in b.zw; comparing n^3 against 0.6^3
      // (0.216) and 1.3^3 (2.197) avoids pow(..., 1/3) for most of the screen.
      float blur = 0.0;
      for (int i = 0; i < 4; i++){
        vec4 b = u_quiet[i];
        if (b.z > 0.0){
          vec2 n = abs(uv - b.xy) * b.zw;
          float n3 = n.x * n.x * n.x + n.y * n.y * n.y;
          if (n3 < 2.197){
            float bval = n3 <= 0.216 ? 1.0 : 1.0 - smoothstep(0.6, 1.3, pow(n3, 0.3333333));
            blur = max(blur, bval);
          }
        }
      }

      vec2 P = q * 1.25 + vec2(-t * 0.018, t * 0.011 - u_scroll * 0.4);
      // Two independent warp axes in two fetches (different drift velocities)
      vec2 w = (vec2(n2rg(P * 0.7 + t * 0.028).r, n2rg(P * 0.7 - t * 0.023).g) - 0.5) * 2.2;
      vec2 ca = CA_DIR * (0.008 + length(uv - 0.5) * 0.012) * (1.0 + blur * 1.5);

      // ---- filaments: sharp veins open into broad dim glows behind copy ----
      float vx = mix(16.0, 2.2, blur);
      float va = mix(1.1, 0.16, blur);
      float baseAmp = 0.18 * (1.0 - blur * 0.5);
      vec2 pBase = P * 1.6 + w;
      vec2 caStep = ca * 1.6;
      vec3 vein;
      for (int k = 0; k < 3; k++){
        vec2 pp = pBase + caStep * (float(k) - 1.0);
        float n = n2(pp) * 0.6 + n2(pp * 2.2 + 7.1) * 0.4;
        float r = max(1.0 - abs(n * 2.0 - 1.0), 1e-4);
        float r2 = r * r;
        float v = pow(r, vx) * va + (r2 * r2 * r) * baseAmp;
        if (k == 0) vein.r = v; else if (k == 1) vein.g = v; else vein.b = v;
      }

      // ---- gas and caustic shimmer ----
      float gas = smoothstep(0.22, 0.9, n2(P * 0.9 + w * 0.5 + 3.0));
      float causWeight = (0.4 + gas * 0.8) * (1.0 - blur * 0.9);
      vec3 caus = vec3(0.0);
      if (causWeight > 0.01){
        vec2 pc = q * 2.4 + w * 0.45;
        float m2 = fbm(pc * 1.31 + vec2(-t * 0.041, t * 0.057) + 3.7);
        vec2 tc = vec2(t * 0.050, t * 0.033);
        vec2 caC = ca * 1.4;
        vec3 cs = vec3(fbm(pc + caC + tc), fbm(pc + tc), fbm(pc - caC + tc));
        vec3 c3 = clamp(cs * m2 * 2.9, 0.0, 1.0);
        caus = c3 * c3 * c3;
        caus = caus / (1.0 + caus * 0.6);
      }

      float region = mix(0.55, 1.0, smoothstep(0.15, 1.0, uv.x * 0.9 + uv.y * 0.3));
      vec3 cg = mix(u_c1, u_c2, gas);
      vec3 cv = mix(u_c2, u_c1, gas);
      vec3 pale = vec3(dot(cv, vec3(0.3333333)));
      vec3 em = cg * gas * 0.16;
      em += cg * caus * causWeight;
      em += (cv * 0.8 + pale * 0.45) * vein * (0.3 + gas * 1.1);
      em *= region * igE * 1.5;
      // Soft shoulder: highlights roll off instead of clipping to white
      em = em / (1.0 + em * 0.55);
      em += mix(u_c1, u_c2, uv.x) * (0.03 + blur * 0.02) * igE;

      float vigRaw = 16.0 * uv.x * uv.y * (1.0 - uv.x) * (1.0 - uv.y);
      float vig = vigRaw > 0.0 ? pow(vigRaw, 0.28) : 0.0;
      em *= mix(0.7, 1.0, vig) * (1.0 - u_scroll * 0.4);
      // Edge fades: bottom reaches zero cleanly so there is no seam against the page
      float syBot = smoothstep(0.0, 0.36, uv.y);
      float syTop = smoothstep(0.0, 0.22, 1.0 - uv.y);
      float feather = (syBot > 0.0 ? pow(syBot, 0.7) : 0.0)
                    * mix(0.4, 1.0, syTop > 0.0 ? pow(syTop, 0.7) : 0.0);

      float luma = dot(em, vec3(0.299, 0.587, 0.114));
      float a; vec3 rgb;
      if (u_light > 0.5){
        vec3 pig = em / max(luma * 2.4, 1e-3);
        pig = mix(pig, pig * pig, 0.34);
        a = clamp(luma * 2.4, 0.0, 1.0) * 0.72;
        rgb = pig * a;
      } else {
        rgb = em;
        a = clamp(luma * 1.9, 0.0, 1.0) * 0.94;
      }
      gl_FragColor = vec4(rgb, a) * feather;
    }
  `;

  // Pass 2, at native device pixels: upsample the light texture and apply
  // crisp 1px film grain (which also dithers away 8-bit gradient banding).
  const GRAIN = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    uniform sampler2D u_tex;
    uniform vec2  u_invRes;
    uniform vec2  u_seed;
    uniform float u_light;

    float hash(vec2 p){
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main(){
      vec4 c = texture2D(u_tex, gl_FragCoord.xy * u_invRes);
      float luma = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      float gr = hash(gl_FragCoord.xy + u_seed) - 0.5;
      float amt = (0.010 + luma * 0.07) * (u_light > 0.5 ? 0.5 : 1.0);
      gl_FragColor = vec4(max(c.rgb + gr * amt * c.a, 0.0), c.a);
    }
  `;

  // ---------------- GL setup (parallel compile/link) ----------------
  function startShader(type, src){
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    return sh;
  }
  function startProgram(vs, fs){
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.bindAttribLocation(p, 0, 'a');
    gl.linkProgram(p);
    return p;
  }

  // Kick off all compiles and links together without querying status yet, so
  // ANGLE / driver threads compile both programs in parallel off the main thread.
  const vs = startShader(gl.VERTEX_SHADER, VERT);
  const fsL = startShader(gl.FRAGMENT_SHADER, FRAG);
  const fsG = startShader(gl.FRAGMENT_SHADER, GRAIN);
  const pL = startProgram(vs, fsL);
  const pG = startProgram(vs, fsG);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.disable(gl.BLEND);
  gl.disable(gl.DEPTH_TEST);

  // Tileable 256×256 value-noise texture bound permanently to TEXTURE1
  const noiseTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, noiseTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, getNoiseData());

  // Reduced-resolution FBO texture bound permanently to TEXTURE0
  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const fbo = gl.createFramebuffer();

  let u_noise, u_res, u_time, u_c1, u_c2, u_light, u_ignite, u_scroll, u_quiet;
  let g_tex, g_invRes, g_seed, g_light;
  let programsReady = false;
  let failed = false;
  let readyFired = false;
  let contextLost = false;
  let lw = 1, lh = 1;
  let currentScale = o.lightScale;

  function finishPrograms(){
    if (programsReady) return true;
    if (failed) return false;
    if (parallelExt) {
      const doneL = gl.getProgramParameter(pL, parallelExt.COMPLETION_STATUS_KHR);
      const doneG = gl.getProgramParameter(pG, parallelExt.COMPLETION_STATUS_KHR);
      if (!doneL || !doneG) return false;
    }
    if (!gl.getProgramParameter(pL, gl.LINK_STATUS)) {
      console.error('arc-lightplay light program:', gl.getProgramInfoLog(pL), gl.getShaderInfoLog(fsL));
      failed = true;
      o.onReady?.();
      return false;
    }
    if (!gl.getProgramParameter(pG, gl.LINK_STATUS)) {
      console.error('arc-lightplay grain program:', gl.getProgramInfoLog(pG), gl.getShaderInfoLog(fsG));
      failed = true;
      o.onReady?.();
      return false;
    }
    // Detach and delete shaders now that programs are linked
    gl.detachShader(pL, vs); gl.detachShader(pL, fsL);
    gl.detachShader(pG, vs); gl.detachShader(pG, fsG);
    gl.deleteShader(vs); gl.deleteShader(fsL); gl.deleteShader(fsG);

    u_noise = gl.getUniformLocation(pL, 'u_noise');
    u_res = gl.getUniformLocation(pL, 'u_res');
    u_time = gl.getUniformLocation(pL, 'u_time');
    u_c1 = gl.getUniformLocation(pL, 'u_c1');
    u_c2 = gl.getUniformLocation(pL, 'u_c2');
    u_light = gl.getUniformLocation(pL, 'u_light');
    u_ignite = gl.getUniformLocation(pL, 'u_ignite');
    u_scroll = gl.getUniformLocation(pL, 'u_scroll');
    u_quiet = gl.getUniformLocation(pL, 'u_quiet[0]');

    g_tex = gl.getUniformLocation(pG, 'u_tex');
    g_invRes = gl.getUniformLocation(pG, 'u_invRes');
    g_seed = gl.getUniformLocation(pG, 'u_seed');
    g_light = gl.getUniformLocation(pG, 'u_light');

    // Bind static texture-unit assignments once
    gl.useProgram(pL);
    gl.uniform1i(u_noise, 1);
    gl.useProgram(pG);
    gl.uniform1i(g_tex, 0);

    programsReady = true;
    sizeDirty = true;
    quietDirty = true;
    themeDirty = true;
    return true;
  }

  // ---------------- theme ----------------
  function parseColor(str, out){
    str = str.trim();
    let m = str.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/);
    if (m){ out[0] = m[1] / 255; out[1] = m[2] / 255; out[2] = m[3] / 255; return; }
    m = str.match(/^#([0-9a-f]{6})$/i);
    if (m){
      const n = parseInt(m[1], 16);
      out[0] = ((n >> 16) & 255) / 255;
      out[1] = ((n >> 8) & 255) / 255;
      out[2] = (n & 255) / 255;
      return;
    }
    m = str.match(/^#([0-9a-f]{3})$/i);
    if (m){
      const h = m[1];
      out[0] = parseInt(h[0] + h[0], 16) / 255;
      out[1] = parseInt(h[1] + h[1], 16) / 255;
      out[2] = parseInt(h[2] + h[2], 16) / 255;
      return;
    }
    out[0] = 0.3; out[1] = 0.5; out[2] = 0.97;
  }

  // Pre-allocated typed buffers — zero per-frame JS array allocations.
  const curC1 = new Float32Array(3);
  const curC2 = new Float32Array(3);
  const tgtC1 = new Float32Array(3);
  const tgtC2 = new Float32Array(3);
  let curLight = 0, tgtLight = 0;
  let themeSeeded = false;
  let themeSettled = true;
  let themeDirty = true;

  function syncTheme(){
    const cs = getComputedStyle(document.documentElement);
    const attr = document.documentElement.dataset.theme;
    const light = attr === 'light' || attr === 'dark' ? attr === 'light'
                : !matchMedia('(prefers-color-scheme: dark)').matches;
    parseColor(cs.getPropertyValue('--accent-primary'), tgtC1);
    parseColor(cs.getPropertyValue('--accent-secondary'), tgtC2);
    tgtLight = light ? 1 : 0;
    if (!themeSeeded || staticMode){
      themeSeeded = true;
      curC1.set(tgtC1); curC2.set(tgtC2); curLight = tgtLight;
      themeSettled = true;
    } else {
      themeSettled = false;
    }
    themeDirty = true;
    kick();
  }

  function uploadTheme(){
    if (!programsReady) return;
    gl.useProgram(pL);
    gl.uniform3fv(u_c1, curC1);
    gl.uniform3fv(u_c2, curC2);
    gl.uniform1f(u_light, curLight);
    gl.useProgram(pG);
    gl.uniform1f(g_light, curLight);
    themeDirty = false;
  }

  // In-place exponential easing (~200ms to settle); stops uploading once settled.
  function stepTheme(dt){
    if (themeSettled) return;
    const k = 1 - Math.exp(-dt / 0.07);
    let moving = false;
    for (let i = 0; i < 3; i++){
      const v1 = curC1[i] + (tgtC1[i] - curC1[i]) * k;
      if (Math.abs(tgtC1[i] - v1) > 1e-3){ curC1[i] = v1; moving = true; } else curC1[i] = tgtC1[i];
      const v2 = curC2[i] + (tgtC2[i] - curC2[i]) * k;
      if (Math.abs(tgtC2[i] - v2) > 1e-3){ curC2[i] = v2; moving = true; } else curC2[i] = tgtC2[i];
    }
    const vl = curLight + (tgtLight - curLight) * k;
    if (Math.abs(tgtLight - vl) > 1e-3){ curLight = vl; moving = true; } else curLight = tgtLight;
    themeSettled = !moving;
    themeDirty = true;
  }

  const themeObs = new MutationObserver(() => { syncTheme(); if (staticMode) drawOnce(); });
  themeObs.observe(document.documentElement,
    { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] });
  const schemeMQ = matchMedia('(prefers-color-scheme: dark)');
  const onScheme = () => { syncTheme(); if (staticMode) drawOnce(); };
  schemeMQ.addEventListener('change', onScheme);

  // ---------------- sizing / coalesced layout reads / loop ----------------
  let sizeDirty = true;
  let quietDirty = true;
  let scrollDirty = true;
  let scroll = 0;

  function applyResize(){
    if (!programsReady) return false;
    const dpr = Math.min(devicePixelRatio || 1, o.dprCap);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    const targetLw = Math.max(1, Math.min(o.maxLightWidth, Math.round(w * currentScale)));
    const targetLh = Math.max(1, Math.round(h * (targetLw / w)));
    sizeDirty = false;
    if (canvas.width !== w || canvas.height !== h || lw !== targetLw || lh !== targetLh){
      canvas.width = w;
      canvas.height = h;
      lw = targetLw;
      lh = targetLh;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, lw, lh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.useProgram(pL);
      gl.uniform2f(u_res, lw, lh);
      gl.useProgram(pG);
      gl.uniform2f(g_invRes, 1 / w, 1 / h);
      return true;
    }
    return false;
  }

  // Quiet boxes precomputed on CPU as vec4(centerX, centerY, aspect/(hsX+0.12), 1/(hsY+0.12))
  const quietEls = [].concat(o.quiet ?? []).filter(Boolean).slice(0, 4);
  const quietBoxes = new Float32Array(16);
  function applyMeasurements(){
    if (!programsReady) return;
    if (!scrollDirty && !quietDirty) return;
    const cr = canvas.getBoundingClientRect();
    if (scrollDirty){
      scroll = Math.min(Math.max(-cr.top / Math.max(cr.height, 1), 0), 1);
      scrollDirty = false;
    }
    if (quietDirty){
      quietBoxes.fill(0);
      if (cr.width >= 1 && cr.height >= 1){
        const aspect = cr.width / cr.height;
        for (let i = 0; i < quietEls.length; i++){
          const r = quietEls[i].getBoundingClientRect();
          if (r.width < 1 || r.height < 1) continue;
          const x0 = (r.left - cr.left) / cr.width;
          const y0 = 1 - (r.bottom - cr.top) / cr.height;
          const x1 = (r.right - cr.left) / cr.width;
          const y1 = 1 - (r.top - cr.top) / cr.height;
          const hsX = Math.abs(x1 - x0) * 0.5 * aspect;
          const hsY = Math.abs(y1 - y0) * 0.5;
          if (hsX <= 0.0001) continue;
          const off = i * 4;
          quietBoxes[off] = (x0 + x1) * 0.5;
          quietBoxes[off + 1] = (y0 + y1) * 0.5;
          quietBoxes[off + 2] = aspect / (hsX + 0.12);
          quietBoxes[off + 3] = 1 / (hsY + 0.12);
        }
      }
      gl.useProgram(pL);
      gl.uniform4fv(u_quiet, quietBoxes);
      quietDirty = false;
    }
  }

  const onResize = () => {
    sizeDirty = true;
    quietDirty = true;
    scrollDirty = true;
    if (staticMode){
      drawOnce();
    } else if (visible && programsReady && !contextLost){
      // If canvas backing store reallocates, redraw immediately so resize never flashes empty
      if (applyResize()){
        applyMeasurements();
        draw(now());
      }
    }
  };
  addEventListener('resize', onResize, { passive: true });
  const ro = new ResizeObserver(onResize);
  ro.observe(canvas);
  quietEls.forEach((el) => ro.observe(el));

  const onScroll = () => {
    scrollDirty = true;
    if (quietEls.length) quietDirty = true;
    if (staticMode && visible) drawOnce();
  };
  addEventListener('scroll', onScroll, { passive: true });

  const onContextLost = (e) => {
    e.preventDefault();
    contextLost = true;
    if (raf){ cancelAnimationFrame(raf); raf = 0; }
  };
  canvas.addEventListener('webglcontextlost', onContextLost);

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let staticMode = reduced.matches;
  const onReduced = (e) => { staticMode = e.matches; kick(); };
  reduced.addEventListener('change', onReduced);

  let visible = true, raf = 0, disposed = false;
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible){ scrollDirty = true; quietDirty = true; }
    kick();
  });
  io.observe(canvas);
  const onVis = () => kick();
  document.addEventListener('visibilitychange', onVis);

  const t0 = performance.now();
  const now = () => (performance.now() - t0) / 1000;

  // Ignition starts at exact 0 on the first rendered frame (never jumping ahead
  // if shader compilation or page hydration took a moment before frame 1).
  let ignite = 0;
  let lastT = -1;
  // Adaptive resolution guard: step down Pass 1 scale if sustained frame times
  // exceed 24ms (~42fps) after load settles.
  let slowFrames = 0;
  let warmFrames = 0;

  function draw(t){
    if (!programsReady || contextLost) return;
    if (sizeDirty) applyResize();
    applyMeasurements();
    if (themeDirty) uploadTheme();

    // Pass 1: reduced-resolution light field into FBO
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, lw, lh);
    gl.useProgram(pL);
    gl.uniform1f(u_time, t);
    gl.uniform1f(u_ignite, staticMode ? 1 : ignite);
    gl.uniform1f(u_scroll, scroll);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Pass 2: native-pixel composite + crisp film grain (fullscreen overwrite,
    // no blend or clear needed)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(pG);
    const k = Math.floor(t * 24);
    gl.uniform2f(g_seed, (k * 37) % 997, (k * 61) % 991);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (!readyFired){
      readyFired = true;
      o.onReady?.();
    }
  }

  function frame(){
    raf = 0;
    if (disposed || failed || contextLost || !visible || document.hidden) return;
    if (!programsReady){
      if (!finishPrograms()){
        if (!failed) raf = requestAnimationFrame(frame);
        return;
      }
      if (staticMode){
        draw(now());
        return;
      }
    }
    if (staticMode) return;

    const t = now();
    const dt = lastT < 0 ? 0 : Math.min(t - lastT, 0.1);
    lastT = t;

    // Adaptive downscale on slow GPUs after the first 20 warm-up frames
    if (warmFrames < 20){
      warmFrames++;
    } else if (dt > 0.026 && currentScale > o.minLightScale){
      if (++slowFrames >= 12){
        currentScale = Math.max(o.minLightScale, +(currentScale - 0.12).toFixed(2));
        sizeDirty = true;
        slowFrames = 0;
      }
    } else {
      slowFrames = Math.max(0, slowFrames - 1);
    }

    ignite = Math.min(ignite + dt / o.igniteDur, 1);
    stepTheme(dt);
    draw(t);
    raf = requestAnimationFrame(frame);
  }

  function drawOnce(){
    if (disposed || failed || contextLost) return;
    if (!programsReady){
      if (!raf) raf = requestAnimationFrame(frame);
      return;
    }
    draw(now());
  }

  function kick(){
    if (disposed || failed || contextLost) return;
    if (staticMode){
      if (raf){ cancelAnimationFrame(raf); raf = 0; }
      drawOnce();
      return;
    }
    if (!raf && visible && !document.hidden){
      lastT = -1;
      raf = requestAnimationFrame(frame);
    }
  }

  syncTheme();
  kick();

  return function dispose(){
    disposed = true;
    if (raf){ cancelAnimationFrame(raf); raf = 0; }
    removeEventListener('resize', onResize);
    removeEventListener('scroll', onScroll);
    canvas.removeEventListener('webglcontextlost', onContextLost);
    reduced.removeEventListener('change', onReduced);
    schemeMQ.removeEventListener('change', onScheme);
    document.removeEventListener('visibilitychange', onVis);
    themeObs.disconnect();
    io.disconnect();
    ro.disconnect();
    if (!contextLost){
      gl.deleteTexture(tex);
      gl.deleteTexture(noiseTex);
      gl.deleteFramebuffer(fbo);
      gl.deleteBuffer(buf);
      gl.deleteProgram(pL);
      gl.deleteProgram(pG);
      const ext = gl.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
    }
  };
}
