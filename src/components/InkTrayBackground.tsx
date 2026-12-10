import { useEffect, useRef } from 'react';
import { InkTrayFluid } from '../utils/inkTrayFluid';
import {
  handleInkTrayRequest,
  type InkTrayOp,
  type InkTrayRequest,
  type InkTrayResponse,
} from '../utils/inkTraySim';
import InkTrayWorker from '../utils/inkTrayWorker?worker';
import { isTouchDevice } from '../utils/device';

const USE_INK_WORKER = (import.meta.env?.VITE_INK_WORKER ?? 'true') !== 'false';
const MOBILE_GRID = { cols: 96, rows: 60 } as const;
const TOUCH_RENDER_SCALE = 0.75;
const TOUCH_FRAME_MS = 1000 / 35;

export interface InkTrayBackgroundProps {
  darkMode: boolean;
  motionEnabled: boolean;
  /** Current page key: the hero / connect sections are looked up again when view changes. */
  page: string;
  /** Visitor's background switch (offered on phones). Off: the tray is hidden and fully stopped. */
  enabled?: boolean;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const damp = (current: number, target: number, lambda: number, dt: number) =>
  current + (target - current) * (1 - Math.exp(-lambda * dt));

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

const VERTEX_SHADER = /* glsl */ `
  attribute vec2 aPos;
  varying vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

// High-craft darkroom sumi-ink watercolor tray shader with smooth 13-tap Gaussian filtering,
// organic paper-fiber edge modulation, and monochrome darkroom film grain.
const FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D uFluidTex;
  uniform vec2 uTexSize;
  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uDark;

  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm2(vec2 p) {
    float n = valueNoise(p) * 0.65;
    n += valueNoise(p * 2.13 + vec2(3.7, 1.9)) * 0.35;
    return n;
  }

  vec3 sampleFluidSmooth(vec2 uv) {
    vec2 px = 1.0 / uTexSize;
    vec3 c = texture2D(uFluidTex, uv).rgb * 0.22;
    c += texture2D(uFluidTex, uv + vec2(px.x, 0.0)).rgb * 0.10;
    c += texture2D(uFluidTex, uv - vec2(px.x, 0.0)).rgb * 0.10;
    c += texture2D(uFluidTex, uv + vec2(0.0, px.y)).rgb * 0.10;
    c += texture2D(uFluidTex, uv - vec2(0.0, px.y)).rgb * 0.10;
    c += texture2D(uFluidTex, uv + vec2(px.x, px.y)).rgb * 0.065;
    c += texture2D(uFluidTex, uv + vec2(-px.x, px.y)).rgb * 0.065;
    c += texture2D(uFluidTex, uv + vec2(px.x, -px.y)).rgb * 0.065;
    c += texture2D(uFluidTex, uv + vec2(-px.x, -px.y)).rgb * 0.065;
    c += texture2D(uFluidTex, uv + vec2(px.x * 2.0, 0.0)).rgb * 0.03;
    c += texture2D(uFluidTex, uv - vec2(px.x * 2.0, 0.0)).rgb * 0.03;
    c += texture2D(uFluidTex, uv + vec2(0.0, px.y * 2.0)).rgb * 0.03;
    c += texture2D(uFluidTex, uv - vec2(0.0, px.y * 2.0)).rgb * 0.03;
    return c;
  }

  void main() {
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 p = vUv * vec2(aspect, 1.0);

    vec2 warpSeed = vec2(
      fbm2(p * 1.85 + vec2(uTime * 0.085, -uTime * 0.055)),
      fbm2(p * 1.85 + vec2(-uTime * 0.065, uTime * 0.075) + vec2(5.2, 1.7))
    );
    vec2 macroWarp = (vec2(
      fbm2(p * 2.15 + warpSeed * 1.55 + vec2(uTime * 0.06, 0.0)) - 0.5,
      fbm2(p * 2.15 + warpSeed * 1.55 + vec2(3.4, -uTime * 0.05)) - 0.5
    )) * 0.125;

    vec2 microWarp = (vec2(
      fbm2(p * 6.2 + warpSeed * 1.2 + vec2(uTime * 0.09, -uTime * 0.06)) - 0.5,
      fbm2(p * 6.2 + warpSeed * 1.2 + vec2(-uTime * 0.07, uTime * 0.09) + 4.3) - 0.5
    )) * 0.032;

    vec2 distortedUv = clamp(vUv + macroWarp + microWarp, 0.002, 0.998);
    vec3 fluid = sampleFluidSmooth(distortedUv);
    float ink = fluid.r;

    // Keep a delicate outer watercolor wash (<= 0.16 opacity, >= 68% text contrast),
    // then snap crisply across the 0.50 inversion threshold into a dense ink body so
    // mix-blend-difference text flips sharply black <-> white instead of fading into mid-gray.
    float outerWash = pow(smoothstep(0.03, 0.38, ink), 1.3) * 0.16;
    float crispEdge = smoothstep(0.37, 0.425, ink) * 0.72;
    float deepCore = smoothstep(0.425, 0.68, ink) * 0.12;
    float inkOpacity = clamp(outerWash + crispEdge + deepCore, 0.0, 0.992);

    float fiber = (fbm2(p * 18.0) - 0.5) * 0.008 * inkOpacity;
    float fineGrain = (hash21(vUv * uResolution * 0.55) - 0.5) * 0.012;

    float lightLum = mix(0.985, 0.012, inkOpacity) + fiber + fineGrain;
    vec3 lightCol = vec3(clamp(lightLum, 0.0, 1.0));

    float darkLum = mix(0.02, 0.965, inkOpacity) + fiber + fineGrain * 0.8;
    vec3 darkCol = vec3(clamp(darkLum, 0.0, 1.0));

    vec3 finalCol = mix(lightCol, darkCol, uDark);
    gl_FragColor = vec4(finalCol, 1.0);
  }
`;

interface GlResources {
  program: WebGLProgram;
  vs: WebGLShader;
  fs: WebGLShader;
  vbo: WebGLBuffer;
  tex: WebGLTexture;
  uTexSize: WebGLUniformLocation | null;
  uResolution: WebGLUniformLocation | null;
  uTime: WebGLUniformLocation | null;
  uDark: WebGLUniformLocation | null;
}

function compileProgram(gl: WebGLRenderingContext): GlResources | null {
  const compile = (type: number, src: string) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  };

  const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
  const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }

  const vbo = gl.createBuffer();
  const tex = gl.createTexture();
  if (!vbo || !tex) {
    if (vbo) gl.deleteBuffer(vbo);
    if (tex) gl.deleteTexture(tex);
    gl.deleteProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }

  const useProg = gl['useProgram'].bind(gl);
  useProg(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(program, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  gl.uniform1i(gl.getUniformLocation(program, 'uFluidTex'), 0);

  return {
    program,
    vs,
    fs,
    vbo,
    tex,
    uTexSize: gl.getUniformLocation(program, 'uTexSize'),
    uResolution: gl.getUniformLocation(program, 'uResolution'),
    uTime: gl.getUniformLocation(program, 'uTime'),
    uDark: gl.getUniformLocation(program, 'uDark'),
  };
}

function disposeGlResources(gl: WebGLRenderingContext, res: GlResources | null) {
  if (!res) return;
  gl.deleteTexture(res.tex);
  gl.deleteBuffer(res.vbo);
  gl.deleteProgram(res.program);
  gl.deleteShader(res.vs);
  gl.deleteShader(res.fs);
}

export function InkTrayBackground({ darkMode, motionEnabled, page, enabled = true }: InkTrayBackgroundProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const darkModeRef = useRef(darkMode);
  const motionRef = useRef(motionEnabled);
  const inZoneRef = useRef(true);
  const enabledRef = useRef(enabled);
  const wakeRef = useRef<() => void>(() => {});

  useEffect(() => {
    darkModeRef.current = darkMode;
    wakeRef.current();
  }, [darkMode]);

  useEffect(() => {
    motionRef.current = motionEnabled;
    wakeRef.current();
  }, [motionEnabled]);

  useEffect(() => {
    enabledRef.current = enabled;
    if (enabled) wakeRef.current();
  }, [enabled]);

  useEffect(() => {
    inZoneRef.current = true;
    wakeRef.current();
    if (page === 'not-found' || !isTouchDevice() || typeof IntersectionObserver === 'undefined') return;
    const targets = ['top', 'connect']
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (targets.length === 0) return;
    const visible = new Set<Element>();
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      inZoneRef.current = visible.size > 0;
      if (inZoneRef.current) wakeRef.current();
    });
    targets.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [page]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const touchDevice = isTouchDevice();
    const renderScale = touchDevice ? TOUCH_RENDER_SCALE : 1;
    const isLive = () =>
      enabledRef.current && !reducedMotion && motionRef.current && (!touchDevice || inZoneRef.current);
    let needsRender = true;

    const canvas = document.createElement('canvas');
    const gl2 = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    const gl: WebGLRenderingContext | WebGL2RenderingContext | null =
      gl2 || canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return;

    let glRes = compileProgram(gl);
    if (!glRes) return;

    let viewW = Math.max(container.clientWidth || window.innerWidth, 1);
    let viewH = Math.max(container.clientHeight || window.innerHeight, 1);
    let bufW = Math.max(1, Math.round(viewW * renderScale));
    let bufH = Math.max(1, Math.round(viewH * renderScale));
    canvas.width = bufW;
    canvas.height = bufH;
    gl.viewport(0, 0, bufW, bufH);

    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.setAttribute('data-testid', 'ink-tray-canvas');

    const pendingOps: InkTrayOp[] = [];
    let worker: Worker | null = null;
    let fallbackFluid: InkTrayFluid | null = null;
    let spareBuffer: ArrayBuffer | null = null;
    let currentData: Uint8Array | null = null;
    let texCols = 0;
    let texRows = 0;
    let texDirty = false;
    let simBusy = true;
    let owedSimTime = 0;
    let disposed = false;

    let hasPointer = false;
    let lastUvX = 0.5;
    let lastUvY = 0.5;
    let lastScrollY = window.scrollY;
    let smoothDark = darkModeRef.current ? 1 : 0;

    const handlePointerMove = (event: PointerEvent) => {
      const uvX = clamp01(event.clientX / viewW);
      const uvY = clamp01(1 - event.clientY / viewH);

      if (!hasPointer) {
        hasPointer = true;
        lastUvX = uvX;
        lastUvY = uvY;
        return;
      }

      const dx = uvX - lastUvX;
      const dy = uvY - lastUvY;
      const moveDist = Math.hypot(dx, dy);

      if (moveDist > 0.0008 && isLive()) {
        const steps = Math.min(8, Math.max(1, Math.ceil(moveDist * 55)));
        for (let s = 1; s <= steps; s += 1) {
          const f = s / steps;
          pendingOps.push({
            kind: 'stir',
            x: lastUvX + dx * f,
            y: lastUvY + dy * f,
            vx: dx * 10.5,
            vy: dy * 10.5,
            radius: 0.058,
            trail: 0,
          });
        }
      }

      lastUvX = uvX;
      lastUvY = uvY;
    };

    const handleClick = (event: MouseEvent) => {
      if (!isLive()) return;
      if (event.target instanceof Element && event.target.closest('a, button, input, textarea, [data-no-ink]')) {
        return;
      }
      const uvX = clamp01(event.clientX / viewW);
      const uvY = clamp01(1 - event.clientY / viewH);
      pendingOps.push({ kind: 'drop', x: uvX, y: uvY, radius: 0.082, strength: 1.05, tint: 0.42 });
    };

    const handleScroll = () => {
      const currentY = window.scrollY;
      const deltaY = currentY - lastScrollY;
      lastScrollY = currentY;
      if (isLive() && Math.abs(deltaY) > 1) {
        pendingOps.push({ kind: 'scroll', delta: deltaY / viewH });
      }
    };

    const handleResize = () => {
      const w = Math.max(container.clientWidth || window.innerWidth, 1);
      const h = Math.max(container.clientHeight || window.innerHeight, 1);
      const nextBufW = Math.max(1, Math.round(w * renderScale));
      const nextBufH = Math.max(1, Math.round(h * renderScale));
      if (w === viewW && h === viewH && nextBufW === bufW && nextBufH === bufH) return;
      viewW = w;
      viewH = h;
      bufW = nextBufW;
      bufH = nextBufH;
      canvas.width = bufW;
      canvas.height = bufH;
      gl.viewport(0, 0, bufW, bufH);
      needsRender = true;
      wakeRef.current();
    };

    let contextLost = false;
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const handleContextRestored = () => {
      contextLost = false;
      glRes = compileProgram(gl);
      if (glRes && currentData && texCols > 0 && texRows > 0) {
        gl.bindTexture(gl.TEXTURE_2D, glRes.tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, texCols, texRows, 0, gl.RGBA, gl.UNSIGNED_BYTE, currentData);
        texDirty = false;
      }
      needsRender = true;
      wakeRef.current();
    };

    let frameId = 0;
    let started = false;
    let lastTime = performance.now();
    let elapsed = 0;

    function afterDraw(cb: () => void) {
      if (gl2 && typeof gl2.fenceSync === 'function') {
        const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl2.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl2.deleteSync(sync);
            return;
          }
          const state = sync ? gl2.getSyncParameter(sync, gl2.SYNC_STATUS) : gl2.SIGNALED;
          if (state === gl2.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl2.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 90);
      }
    }

    let sleeping = false;
    let lastDrawTime = 0;
    const tick = () => {
      if (disposed) return;
      if (!enabledRef.current || document.hidden) {
        sleeping = true;
        needsRender = true;
        if (!enabledRef.current) {
          smoothDark = darkModeRef.current ? 1 : 0;
        }
        return;
      }

      const now = performance.now();
      if (touchDevice && !needsRender && lastDrawTime > 0 && now - lastDrawTime < TOUCH_FRAME_MS) {
        frameId = window.requestAnimationFrame(tick);
        return;
      }

      const elapsedSec = (now - lastTime) / 1000;
      const simDt = Math.min(Math.max(elapsedSec, 0.008), 0.042);
      const themeDt = Math.min(elapsedSec, 0.35);
      lastTime = now;

      const isAnimated = isLive();
      if (isAnimated) {
        elapsed += simDt;
        owedSimTime += simDt;
        if (!simBusy && spareBuffer) {
          const dt = Math.min(Math.max(owedSimTime, 0.008), 0.042);
          owedSimTime = 0;
          const buffer = spareBuffer;
          spareBuffer = null;
          sendToSim({ type: 'frame', dt, step: true, ops: pendingOps.splice(0), buffer }, [buffer]);
        }
      }

      const targetDark = darkModeRef.current ? 1 : 0;
      const previousDark = smoothDark;
      smoothDark = damp(smoothDark, targetDark, 16.0, themeDt);
      if (Math.abs(targetDark - smoothDark) < 0.01) {
        smoothDark = targetDark;
      }

      if (!contextLost && glRes && (isAnimated || needsRender || smoothDark !== previousDark)) {
        const useProg = gl['useProgram'].bind(gl);
        useProg(glRes.program);
        if (texDirty && currentData) {
          gl.bindTexture(gl.TEXTURE_2D, glRes.tex);
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, texCols, texRows, gl.RGBA, gl.UNSIGNED_BYTE, currentData);
          texDirty = false;
        }
        gl.uniform2f(glRes.uTexSize, texCols || 1, texRows || 1);
        gl.uniform2f(glRes.uResolution, bufW, bufH);
        gl.uniform1f(glRes.uTime, elapsed);
        gl.uniform1f(glRes.uDark, smoothDark);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        needsRender = false;
        lastDrawTime = now;
      }

      if (!isAnimated && !needsRender && smoothDark === targetDark) {
        sleeping = true;
        return;
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    wakeRef.current = () => {
      if (!started || !sleeping || disposed || document.hidden || !enabledRef.current) return;
      sleeping = false;
      lastTime = performance.now();
      lastDrawTime = 0;
      tick();
    };

    const start = (cols: number, rows: number, data: Uint8Array) => {
      if (started) {
        currentData = data;
        texDirty = true;
        needsRender = true;
        return;
      }
      started = true;
      texCols = cols;
      texRows = rows;
      currentData = data;
      if (glRes) {
        gl.bindTexture(gl.TEXTURE_2D, glRes.tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
      }
      spareBuffer = new ArrayBuffer(data.byteLength);

      container.appendChild(canvas);
      handleResize();
      lastTime = performance.now();
      tick();
    };

    const receive = (res: InkTrayResponse) => {
      if (disposed) return;
      if (res.type === 'ready') {
        simBusy = false;
        start(res.cols, res.rows, new Uint8Array(res.buffer));
        return;
      }
      simBusy = false;
      if (!currentData) {
        spareBuffer = res.buffer;
        return;
      }
      const previous = currentData;
      currentData = new Uint8Array(res.buffer);
      texDirty = true;
      needsRender = true;
      spareBuffer = previous.buffer as ArrayBuffer;
      wakeRef.current();
    };

    let readyTimer = 0;
    const initConfig = touchDevice ? MOBILE_GRID : undefined;
    const initPayload: InkTrayRequest = initConfig
      ? { type: 'init', cols: initConfig.cols, rows: initConfig.rows }
      : { type: 'init' };

    const useMainThread = () => {
      window.clearTimeout(readyTimer);
      if (worker) {
        worker.terminate();
        worker = null;
      }
      if (fallbackFluid || disposed) return;
      fallbackFluid = new InkTrayFluid(initConfig);
      if (!spareBuffer && currentData) spareBuffer = new ArrayBuffer(currentData.byteLength);
      receive(handleInkTrayRequest(fallbackFluid, initPayload));
    };

    function sendToSim(req: InkTrayRequest, transfer: Transferable[] = []) {
      simBusy = true;
      if (worker) {
        worker.postMessage(req, transfer);
      } else if (fallbackFluid) {
        receive(handleInkTrayRequest(fallbackFluid, req));
      }
    }

    const handleVisibilityChange = () => {
      if (!document.hidden && enabledRef.current) {
        wakeRef.current();
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('click', handleClick);
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleResize);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    if (!USE_INK_WORKER) {
      useMainThread();
    } else {
      try {
        worker = new InkTrayWorker();
        worker.onmessage = (event: MessageEvent<InkTrayResponse>) => receive(event.data);
        worker.onerror = (event) => {
          event.preventDefault();
          useMainThread();
        };
        readyTimer = window.setTimeout(() => {
          if (!started) useMainThread();
        }, 8000);
        sendToSim(initPayload);
      } catch {
        useMainThread();
      }
    }

    return () => {
      disposed = true;
      window.clearTimeout(readyTimer);
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      worker?.terminate();
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('click', handleClick);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);

      disposeGlResources(gl, glRes);
      gl.getExtension('WEBGL_lose_context')?.loseContext();

      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      data-fixed-inset="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-0 h-screen overflow-hidden"
      style={enabled ? undefined : { display: 'none' }}
    />
  );
}

export default InkTrayBackground;
