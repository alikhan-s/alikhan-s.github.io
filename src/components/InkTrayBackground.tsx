import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { InkTrayFluid } from '../utils/inkTrayFluid';
import {
  handleInkTrayRequest,
  type InkTrayOp,
  type InkTrayRequest,
  type InkTrayResponse,
} from '../utils/inkTraySim';
import InkTrayWorker from '../utils/inkTrayWorker?worker&inline';
import { isTouchDevice } from '../utils/device';

const USE_INK_WORKER = import.meta.env.VITE_INK_WORKER !== 'false';

interface InkTrayBackgroundProps {
  darkMode: boolean;
  motionEnabled: boolean;
  /** Current page: the hero / connect sections are looked up again after each page change. */
  page: string;
  /** Visitor's background switch (offered on phones). Off: the tray is hidden and fully stopped. */
  enabled?: boolean;
}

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
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// High-craft darkroom sumi-ink watercolor tray shader with smooth 5-tap filtering,
// organic paper-fiber edge modulation, and archival cotton grain.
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

  // Wide 13-tap Gaussian reconstruction kernel so fluid plumes look 100% creamy & photographic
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

    // Multi-scale analytic fluid domain warp: sweeps and distorts ink shadows dramatically
    // across the entire viewport with infinite optical smoothness (zero grid artifacts)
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

    // Pure achromatic sumi-ink optical density:
    // Inner ~40% of each cluster forms a solid pitch-black heart, while the outer ~60%
    // feathers smoothly from charcoal through translucent smoke to clean paper
    float outerHalo = smoothstep(0.025, 0.62, ink);
    float innerBlackCore = smoothstep(0.46, 0.72, ink);
    float inkOpacity = clamp(pow(outerHalo, 1.35) * 0.52 + innerBlackCore * 0.52, 0.0, 0.992);

    // Ultra-fine purely monochrome darkroom film grain (R=G=B strictly)
    float fiber = (fbm2(p * 18.0) - 0.5) * 0.008 * inkOpacity;
    float fineGrain = (hash21(vUv * uResolution * 0.55) - 0.5) * 0.012;

    // Light Paper Mode: spotless neutral white (#FBFBFB) -> pure pitch-black (#030303) cores
    float lightLum = mix(0.985, 0.012, inkOpacity) + fiber + fineGrain;
    vec3 lightCol = vec3(clamp(lightLum, 0.0, 1.0));

    // Dark Ink Mode: deep pure black (#050505) -> luminous pure white (#F7F7F7) cores
    float darkLum = mix(0.02, 0.965, inkOpacity) + fiber + fineGrain * 0.8;
    vec3 darkCol = vec3(clamp(darkLum, 0.0, 1.0));

    vec3 finalCol = mix(lightCol, darkCol, uDark);
    gl_FragColor = vec4(finalCol, 1.0);
  }
`;

export function InkTrayBackground({ darkMode, motionEnabled, page, enabled = true }: InkTrayBackgroundProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const darkModeRef = useRef(darkMode);
  const motionRef = useRef(motionEnabled);
  // On touch devices the tray only runs while the hero (#top) or "Let's Connect" (#connect) is on
  // screen; elsewhere it holds its last frame and costs nothing.
  const inZoneRef = useRef(true);

  darkModeRef.current = darkMode;
  motionRef.current = motionEnabled;
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  /** Restarts the frame loop after the background was switched off. */
  const wakeRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (enabled) wakeRef.current();
  }, [enabled]);

  useEffect(() => {
    inZoneRef.current = true;
    if (!isTouchDevice() || typeof IntersectionObserver === 'undefined') return;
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
    // Desktop: the tray follows the Motion toggle, as before. Touch devices: only near hero / connect.
    const isLive = () =>
      enabledRef.current && !reducedMotion && (touchDevice ? inZoneRef.current : motionRef.current);
    // A still tray is drawn only when something changed (resize, theme fade, a late frame).
    let needsRender = true;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    // The tray is soft ink on paper: one pixel per CSS pixel looks the same and costs up to 4x less
    // GPU work on scaled displays than rendering at the full device pixel ratio.
    const pixelRatio = 1;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.setPixelRatio(pixelRatio);

    // The tray is sized to the container (100vh = the large viewport on phones), not to
    // window.innerHeight: mobile URL bars change innerHeight on every scroll, and resizing the
    // WebGL drawing buffer each time reallocates it and stutters.
    let viewW = Math.max(container.clientWidth || window.innerWidth, 1);
    let viewH = Math.max(container.clientHeight || window.innerHeight, 1);
    renderer.setSize(viewW, viewH);

    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute('data-testid', 'ink-tray-canvas');

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    // The Navier-Stokes ink tray simulation runs in a Web Worker (same class, seed and
    // parameters). Input is queued here and replayed in order before each step; the worker sends
    // back the packed texture in one of two buffers that travel back and forth without copying.
    const pendingOps: InkTrayOp[] = [];
    let worker: Worker | null = null;
    let fallbackFluid: InkTrayFluid | null = null;
    let spareBuffer: ArrayBuffer | null = null;
    let simBusy = true;
    let owedSimTime = 0;
    let disposed = false;

    const uniforms = {
      uFluidTex: { value: null as THREE.DataTexture | null },
      uTexSize: { value: new THREE.Vector2(1, 1) },
      uResolution: { value: new THREE.Vector2(viewW, viewH) },
      uTime: { value: 0 },
      uDark: { value: darkModeRef.current ? 1 : 0 },
    };
    let fluidTex: THREE.DataTexture | null = null;

    const quadGeo = new THREE.PlaneGeometry(2, 2);
    const quadMat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      depthTest: false,
      depthWrite: false,
    });
    const quad = new THREE.Mesh(quadGeo, quadMat);
    quad.frustumCulled = false;
    scene.add(quad);

    // Pointer stirring & scroll current tracking
    let hasPointer = false;
    let lastUvX = 0.5;
    let lastUvY = 0.5;
    let lastScrollY = window.scrollY;
    let smoothDark = darkModeRef.current ? 1 : 0;

    const handlePointerMove = (event: PointerEvent) => {
      const uvX = THREE.MathUtils.clamp(event.clientX / viewW, 0, 1);
      const uvY = THREE.MathUtils.clamp(1 - event.clientY / viewH, 0, 1);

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
      if (event.target instanceof Element && event.target.closest('a, button, input, textarea')) {
        return;
      }
      const uvX = THREE.MathUtils.clamp(event.clientX / viewW, 0, 1);
      const uvY = THREE.MathUtils.clamp(1 - event.clientY / viewH, 0, 1);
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
      if (w === viewW && h === viewH) return;
      viewW = w;
      viewH = h;
      renderer.setSize(w, h);
      uniforms.uResolution.value.set(w, h);
      needsRender = true;
    };

    let contextLost = false;
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const handleContextRestored = () => {
      contextLost = false;
      needsRender = true;
    };

    let frameId = 0;
    let started = false;
    let lastTime = performance.now();
    let elapsed = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 90);
      }
    }

    let sleeping = false;
    const tick = () => {
      if (disposed) return;
      if (!enabledRef.current) {
        // Switched off: the canvas is hidden, so stop the loop until it is switched back on.
        sleeping = true;
        needsRender = true;
        smoothDark = darkModeRef.current ? 1 : 0;
        return;
      }

      const now = performance.now();
      const elapsedSec = (now - lastTime) / 1000;
      const simDt = Math.min(Math.max(elapsedSec, 0.008), 0.042);
      const themeDt = Math.min(elapsedSec, 0.35);
      lastTime = now;

      const isAnimated = isLive();
      if (isAnimated) {
        elapsed += simDt;
        owedSimTime += simDt;
        // One step per frame while the worker keeps up; if it falls behind, the frames it missed
        // are folded into the next step (same clamp as a slow frame on the main thread had).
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
      smoothDark = THREE.MathUtils.damp(smoothDark, targetDark, 16.0, themeDt);
      if (Math.abs(targetDark - smoothDark) < 0.01) {
        smoothDark = targetDark;
      }

      uniforms.uTime.value = elapsed;
      uniforms.uDark.value = smoothDark;

      if (!contextLost && (isAnimated || needsRender || smoothDark !== previousDark)) {
        renderer.render(scene, camera);
        needsRender = false;
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    wakeRef.current = () => {
      if (!sleeping || disposed) return;
      sleeping = false;
      lastTime = performance.now();
      tick();
    };

    const start = (cols: number, rows: number, data: Uint8Array) => {
      if (started) {
        // The worker failed after it started and the main-thread copy took over: keep drawing.
        if (fluidTex) {
          fluidTex.image.data = data;
          fluidTex.needsUpdate = true;
          needsRender = true;
        }
        return;
      }
      started = true;
      fluidTex = new THREE.DataTexture(data, cols, rows, THREE.RGBAFormat, THREE.UnsignedByteType);
      fluidTex.minFilter = THREE.LinearFilter;
      fluidTex.magFilter = THREE.LinearFilter;
      fluidTex.wrapS = THREE.ClampToEdgeWrapping;
      fluidTex.wrapT = THREE.ClampToEdgeWrapping;
      fluidTex.needsUpdate = true;
      uniforms.uFluidTex.value = fluidTex;
      uniforms.uTexSize.value.set(cols, rows);
      spareBuffer = new ArrayBuffer(data.byteLength);

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }
      container.appendChild(renderer.domElement);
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
      if (!fluidTex) {
        spareBuffer = res.buffer;
        return;
      }
      // Swap: the fresh frame becomes the texture, the old texture buffer goes back to the sim.
      const previous = fluidTex.image.data as Uint8Array;
      fluidTex.image.data = new Uint8Array(res.buffer);
      fluidTex.needsUpdate = true;
      needsRender = true;
      spareBuffer = previous.buffer as ArrayBuffer;
    };

    let readyTimer = 0;
    const useMainThread = () => {
      window.clearTimeout(readyTimer);
      if (worker) {
        worker.terminate();
        worker = null;
      }
      if (fallbackFluid || disposed) return;
      fallbackFluid = new InkTrayFluid();
      if (!spareBuffer && fluidTex) spareBuffer = new ArrayBuffer((fluidTex.image.data as Uint8Array).byteLength);
      receive(handleInkTrayRequest(fallbackFluid, { type: 'init' }));
    };

    function sendToSim(req: InkTrayRequest, transfer: Transferable[] = []) {
      simBusy = true;
      if (worker) {
        worker.postMessage(req, transfer);
      } else if (fallbackFluid) {
        receive(handleInkTrayRequest(fallbackFluid, req));
      }
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('click', handleClick);
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleResize);
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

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
        // A worker blocked by a page policy may never answer: don't leave the tray blank for long.
        // (Generous, because a busy main thread on a slow phone can delay the first reply.)
        readyTimer = window.setTimeout(() => {
          if (!started) useMainThread();
        }, 8000);
        sendToSim({ type: 'init' });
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
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      quadGeo.dispose();
      quadMat.dispose();
      fluidTex?.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-0 h-screen w-full overflow-hidden"
      style={enabled ? undefined : { display: 'none' }}
    />
  );
}
