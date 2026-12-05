/**
 * The case study panel grows out of its top-left corner, and only the growing edge is wrapped in
 * smoke; on close it shrinks back into that corner the same way.
 *
 * Built to stay cheap on the GPU:
 *  - The panel itself is revealed by a CSS mask. The mask is one image made once (a ragged diagonal
 *    edge, three times the panel's size) and the animation only slides it with mask-position, so the
 *    panel's content is never repainted and what has appeared is the panel as is, fully opaque.
 *  - The smoke is a small WebGL canvas over the panel, drawn at half resolution. Its shader reads the
 *    same noise as the mask, so the smoke sits exactly on the edge: a thin strip inside it and a
 *    cloud a little ahead of it, nowhere else.
 *  - Everything (noise, mask image, shader) is prepared once while the page is idle; each frame only
 *    sets a few numbers. When the motion ends the mask comes off and the canvas is removed.
 */

export interface SmokeNodes {
  /** The element that is revealed (the mask goes here). */
  panel: HTMLElement;
  /** Positioned box around the panel; the smoke canvas is placed in it. */
  frame: HTMLElement;
  /** Dark layer behind the panel. */
  backdrop: HTMLElement;
}

export interface SmokeRun {
  /** Resolves when the motion ends (or at once when cancelled). */
  done: Promise<void>;
  cancel: () => void;
}

const APPEAR_MS = 1300;
const VANISH_MS = 850;

/** Noise and mask resolution (the mask image is stretched over three panel sizes). */
const N = 512;
/** How far the ragged edge wanders from the straight diagonal, in field units. */
const AMP = 0.055;
/** Smoke strip inside the edge and cloud ahead of it, in field units (1 unit ≈ 3 panel widths). */
const INNER = 0.018;
const LEAD = 0.075;
/** Room around the panel for the smoke cloud, in CSS px. */
const MARGIN = 120;
/** Smoke canvas resolution relative to CSS px; the smoke is soft, so half is plenty. */
const SMOKE_SCALE = 0.5;

/* Window offset of the panel inside the mask image: hidden at A_HIDDEN, whole at A_SHOWN. */
const A_HIDDEN = (1 + AMP) / 2 + 0.012;
const A_SHOWN = (1 / 3 - AMP) / 2 - 0.012;

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** Near-even pace so the edge visibly travels, slowing a little as it settles (or starting gently as it leaves). */
const easeOut = (t: number) => 1 - (1 - t) ** 1.6;
const easeIn = (t: number) => t ** 1.6;

/* ---------- one-time preparation ---------- */

interface Prepared {
  noise: Uint8Array;
  maskUrl: string;
  maskReady: Promise<void>;
}

let prepared: Prepared | null = null;

function makeNoise(): Uint8Array {
  // Smooth value-noise fbm on a lattice, computed once.
  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const octaves = [
    { cells: 7, weight: 0.45 },
    { cells: 17, weight: 0.33 },
    { cells: 41, weight: 0.22 },
  ];
  const out = new Float32Array(N * N);
  for (const { cells, weight } of octaves) {
    const g = cells + 1;
    const lattice = new Float32Array(g * g);
    for (let i = 0; i < lattice.length; i += 1) lattice[i] = rand();
    for (let y = 0; y < N; y += 1) {
      const fy = (y / N) * cells;
      const iy = Math.floor(fy);
      let ty = fy - iy;
      ty = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < N; x += 1) {
        const fx = (x / N) * cells;
        const ix = Math.floor(fx);
        let tx = fx - ix;
        tx = tx * tx * (3 - 2 * tx);
        const a = lattice[iy * g + ix];
        const b = lattice[iy * g + ix + 1];
        const c = lattice[(iy + 1) * g + ix];
        const d = lattice[(iy + 1) * g + ix + 1];
        out[y * N + x] += weight * (a + (b - a) * tx + (c - a + (a - b - c + d) * tx) * ty);
      }
    }
  }
  const bytes = new Uint8Array(N * N);
  for (let i = 0; i < out.length; i += 1) bytes[i] = Math.round(clamp01(out[i]) * 255);
  return bytes;
}

/** Signed distance to the edge in field units: negative on the side that has appeared (top-left). */
const fieldAt = (u: number, v: number, n: number) => u + v - 1 + (n / 255 - 0.5) * 2 * AMP;

function makeMask(noise: Uint8Array): string {
  const canvas = document.createElement('canvas');
  canvas.width = N;
  canvas.height = N;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const img = ctx.createImageData(N, N);
  // Antialias across about one texel of the field.
  const k = N / 2;
  for (let y = 0; y < N; y += 1) {
    for (let x = 0; x < N; x += 1) {
      const i = y * N + x;
      const d = fieldAt((x + 0.5) / N, (y + 0.5) / N, noise[i]);
      img.data[i * 4 + 3] = Math.round(clamp01(0.5 - d * k) * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}

function ensurePrepared(): Prepared {
  if (prepared) return prepared;
  const noise = makeNoise();
  const maskUrl = makeMask(noise);
  const image = new Image();
  image.src = maskUrl;
  const maskReady = image.decode().catch(() => undefined);
  prepared = { noise, maskUrl, maskReady };
  return prepared;
}

/* ---------- smoke renderer (WebGL, shared, created once) ---------- */

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = `
precision mediump float;
uniform sampler2D uNoise;
uniform vec2 uSize;
uniform vec4 uPanel;
uniform float uA;
uniform float uTime;
uniform float uAlpha;
uniform vec3 uColor;
varying vec2 vUv;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float s = 0.0; float w = 0.5;
  for (int i = 0; i < 4; i++) { s += vnoise(p) * w; p = p * 2.03 + vec2(1.7, 9.2); w *= 0.5; }
  return s;
}

void main() {
  vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uSize;
  vec2 pn = (px - uPanel.xy) / uPanel.zw;
  vec2 uv = uA + pn / 3.0;
  float d = uv.x + uv.y - 1.0 + (texture2D(uNoise, uv).r - 0.5) * 2.0 * ${AMP.toFixed(4)};
  float band = smoothstep(-${INNER.toFixed(4)}, 0.0, d) * (1.0 - smoothstep(0.0, ${LEAD.toFixed(4)}, d));
  if (band < 0.002) { gl_FragColor = vec4(0.0); return; }

  // Keep the cloud near the panel's footprint (rounded box, feathered outwards).
  vec2 q = abs(px - (uPanel.xy + uPanel.zw * 0.5)) - uPanel.zw * 0.5 + 16.0;
  float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 16.0;
  float foot = 1.0 - smoothstep(-6.0, 36.0, sd);

  // Curling, broken-up puffs: the noise is warped by a slower noise so the clumps swirl as they drift.
  vec2 w = vec2(fbm(px / 190.0 + vec2(uTime * 0.12, 0.0)), fbm(px / 190.0 + vec2(7.3, -uTime * 0.1)));
  vec2 pw = px + (w - 0.5) * 140.0;
  float n = fbm(pw / 105.0 + vec2(uTime * 0.22, -uTime * 0.13));
  float m = fbm(pw / 38.0 + vec2(-uTime * 0.32, uTime * 0.11));
  float puffs = smoothstep(0.36, 0.7, n * 0.6 + m * 0.4 + (band - 0.5) * 0.4);
  float a = band * foot * puffs * uAlpha * 0.95;
  gl_FragColor = vec4(uColor * a, a);
}
`;

interface SmokeRenderer {
  canvas: HTMLCanvasElement;
  draw: (a: number, time: number, alpha: number) => void;
  resize: (cssW: number, cssH: number, panelW: number, panelH: number) => void;
}

let renderer: SmokeRenderer | null | undefined;

function createRenderer(noise: Uint8Array): SmokeRenderer | null {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, {
    position: 'absolute',
    left: `${-MARGIN}px`,
    top: `${-MARGIN}px`,
    width: `calc(100% + ${MARGIN * 2}px)`,
    height: `calc(100% + ${MARGIN * 2}px)`,
    pointerEvents: 'none',
    zIndex: '1',
  });
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  if (!gl) return null;

  const shader = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const vs = shader(gl.VERTEX_SHADER, VERT);
  const fs = shader(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return null;
  const program = gl.createProgram()!;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(program, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, N, N, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, noise);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const u = (name: string) => gl.getUniformLocation(program, name);
  const uSize = u('uSize');
  const uPanel = u('uPanel');
  const uA = u('uA');
  const uTime = u('uTime');
  const uAlpha = u('uAlpha');
  const uColor = u('uColor');
  gl.uniform1i(u('uNoise'), 0);

  // Uniforms work in CSS px of the overlay; the backing store is smaller.
  let cssW = 1;
  let cssH = 1;
  let pW = 1;
  let pH = 1;

  return {
    canvas,
    resize(w, h, panelW, panelH) {
      cssW = w;
      cssH = h;
      pW = panelW;
      pH = panelH;
      canvas.width = Math.max(1, Math.round(w * SMOKE_SCALE));
      canvas.height = Math.max(1, Math.round(h * SMOKE_SCALE));
      gl.viewport(0, 0, canvas.width, canvas.height);
    },
    draw(a, time, alpha) {
      const dark = document.documentElement.classList.contains('dark');
      gl.uniform2f(uSize, cssW, cssH);
      gl.uniform4f(uPanel, MARGIN, MARGIN, pW, pH);
      gl.uniform1f(uA, a);
      gl.uniform1f(uTime, time);
      gl.uniform1f(uAlpha, alpha);
      if (dark) gl.uniform3f(uColor, 0.47, 0.465, 0.495);
      else gl.uniform3f(uColor, 0.925, 0.92, 0.9);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}

function getRenderer(noise: Uint8Array): SmokeRenderer | null {
  if (renderer === undefined) {
    try {
      renderer = createRenderer(noise);
    } catch {
      renderer = null;
    }
  }
  return renderer;
}

/** Makes the noise, the mask image and the shader ahead of time so the first open starts at once. */
export function prepareSmoke() {
  const p = ensurePrepared();
  getRenderer(p.noise);
}

/* ---------- applying a frame ---------- */

function setMask(panel: HTMLElement, url: string | null, x = 0, y = 0) {
  const s = panel.style;
  if (!url) {
    for (const prefix of ['', '-webkit-']) {
      s.removeProperty(`${prefix}mask-image`);
      s.removeProperty(`${prefix}mask-size`);
      s.removeProperty(`${prefix}mask-repeat`);
      s.removeProperty(`${prefix}mask-position`);
    }
    s.willChange = '';
    return;
  }
  const pos = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
  for (const prefix of ['', '-webkit-']) {
    if (s.getPropertyValue(`${prefix}mask-image`) === '') {
      s.setProperty(`${prefix}mask-image`, `url("${url}")`);
      s.setProperty(`${prefix}mask-size`, '300% 300%');
      s.setProperty(`${prefix}mask-repeat`, 'no-repeat');
    }
    s.setProperty(`${prefix}mask-position`, pos);
  }
  s.willChange = 'transform';
}

/** Snaps straight to the end state (reduced motion, or no motion wanted). */
export function settleSmoke(nodes: SmokeNodes, open: boolean) {
  setMask(nodes.panel, null);
  nodes.panel.style.opacity = open ? '1' : '0';
  nodes.backdrop.style.opacity = open ? '1' : '0';
  renderer?.canvas.remove();
}

/** Plays the panel growing out of its corner (direction 1) or shrinking back into it (direction -1). */
export function runSmoke(nodes: SmokeNodes, direction: 1 | -1): SmokeRun {
  const { panel, frame, backdrop } = nodes;
  const prep = ensurePrepared();
  const smoke = getRenderer(prep.noise);
  const duration = direction === 1 ? APPEAR_MS : VANISH_MS;

  const w = panel.offsetWidth;
  const h = panel.offsetHeight;
  if (smoke) {
    smoke.resize(w + MARGIN * 2, h + MARGIN * 2, w, h);
    if (smoke.canvas.parentElement !== frame) frame.appendChild(smoke.canvas);
  }

  let raf = 0;
  let start = 0;
  let finished = false;
  let resolve: () => void = () => {};
  const done = new Promise<void>((r) => {
    resolve = r;
  });

  const apply = (p: number, time: number) => {
    backdrop.style.opacity = String(clamp01(p * 2.5));
    panel.style.opacity = '1';
    const a = A_HIDDEN + (A_SHOWN - A_HIDDEN) * p;
    setMask(panel, prep.maskUrl, -a * 3 * w, -a * 3 * h);
    smoke?.draw(a, time, Math.min(1, (1 - p) * 5, p * 12 + 0.4));
  };

  const finish = () => {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(raf);
    window.clearTimeout(guard);
    settleSmoke(nodes, direction === 1);
    resolve();
  };

  const frameStep = (now: number) => {
    if (!start) start = now;
    const t = clamp01((now - start) / duration);
    const p = direction === 1 ? easeOut(t) : 1 - easeIn(t);
    apply(p, now / 1000);
    if (t < 1) raf = requestAnimationFrame(frameStep);
    else finish();
  };

  // Start from the first frame state right away; the clock starts once the mask image is decoded,
  // so a cold first open never shows the panel unmasked.
  apply(direction === 1 ? 0 : 1, performance.now() / 1000);
  if (direction === 1) panel.style.opacity = '0';
  prep.maskReady.then(() => {
    if (!finished) raf = requestAnimationFrame(frameStep);
  });
  // A hidden tab may never run frames; don't leave the panel stuck mid-way.
  const guard = window.setTimeout(finish, duration + 1200);

  return { done, cancel: finish };
}
