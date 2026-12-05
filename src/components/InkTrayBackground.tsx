import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { InkTrayFluid } from '../utils/inkTrayFluid';

interface InkTrayBackgroundProps {
  darkMode: boolean;
  motionEnabled: boolean;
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

export function InkTrayBackground({ darkMode, motionEnabled }: InkTrayBackgroundProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const darkModeRef = useRef(darkMode);
  const motionRef = useRef(motionEnabled);

  darkModeRef.current = darkMode;
  motionRef.current = motionEnabled;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
    renderer.setSize(window.innerWidth, window.innerHeight);

    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute('data-testid', 'ink-tray-canvas');
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    // Initialize Navier-Stokes ink tray simulation and pre-develop opening shadow plumes
    const fluid = new InkTrayFluid();
    fluid.seedInitialPlumes();

    const fluidTex = new THREE.DataTexture(
      fluid.rgbaData,
      fluid.cols,
      fluid.rows,
      THREE.RGBAFormat,
      THREE.UnsignedByteType
    );
    fluidTex.minFilter = THREE.LinearFilter;
    fluidTex.magFilter = THREE.LinearFilter;
    fluidTex.wrapS = THREE.ClampToEdgeWrapping;
    fluidTex.wrapT = THREE.ClampToEdgeWrapping;
    fluidTex.needsUpdate = true;

    const uniforms = {
      uFluidTex: { value: fluidTex },
      uTexSize: { value: new THREE.Vector2(fluid.cols, fluid.rows) },
      uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
      uTime: { value: 0 },
      uDark: { value: darkModeRef.current ? 1 : 0 },
    };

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

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Pointer stirring & scroll current tracking
    let hasPointer = false;
    let lastUvX = 0.5;
    let lastUvY = 0.5;
    let lastScrollY = window.scrollY;
    let smoothDark = darkModeRef.current ? 1 : 0;

    const handlePointerMove = (event: PointerEvent) => {
      const uvX = THREE.MathUtils.clamp(event.clientX / Math.max(window.innerWidth, 1), 0, 1);
      const uvY = THREE.MathUtils.clamp(1 - event.clientY / Math.max(window.innerHeight, 1), 0, 1);

      if (!hasPointer) {
        hasPointer = true;
        lastUvX = uvX;
        lastUvY = uvY;
        return;
      }

      const dx = uvX - lastUvX;
      const dy = uvY - lastUvY;
      const moveDist = Math.hypot(dx, dy);

      if (moveDist > 0.0008 && motionRef.current && !reducedMotion) {
        const steps = Math.min(8, Math.max(1, Math.ceil(moveDist * 55)));
        for (let s = 1; s <= steps; s += 1) {
          const f = s / steps;
          fluid.stir(
            lastUvX + dx * f,
            lastUvY + dy * f,
            dx * 10.5,
            dy * 10.5,
            0.058,
            0
          );
        }
      }

      lastUvX = uvX;
      lastUvY = uvY;
    };

    const handleClick = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest('a, button, input, textarea')) {
        return;
      }
      const uvX = THREE.MathUtils.clamp(event.clientX / Math.max(window.innerWidth, 1), 0, 1);
      const uvY = THREE.MathUtils.clamp(1 - event.clientY / Math.max(window.innerHeight, 1), 0, 1);
      fluid.dropInk(uvX, uvY, 0.082, 1.05, 0.42);
    };

    const handleScroll = () => {
      const currentY = window.scrollY;
      const deltaY = currentY - lastScrollY;
      lastScrollY = currentY;
      if (motionRef.current && !reducedMotion && Math.abs(deltaY) > 1) {
        fluid.applyScrollCurrent(deltaY / Math.max(window.innerHeight, 1));
      }
    };

    const handleResize = () => {
      const w = window.innerWidth;
      const h = Math.max(window.innerHeight, 1);
      const pr = pixelRatio;
      renderer.setSize(w, h);
      renderer.setPixelRatio(pr);
      uniforms.uResolution.value.set(w, h);
    };

    let contextLost = false;
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const handleContextRestored = () => {
      contextLost = false;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('click', handleClick);
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleResize);
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    let frameId = 0;
    let disposed = false;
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

    const tick = () => {
      if (disposed) return;

      const now = performance.now();
      const elapsedSec = (now - lastTime) / 1000;
      const simDt = Math.min(Math.max(elapsedSec, 0.008), 0.042);
      const themeDt = Math.min(elapsedSec, 0.35);
      lastTime = now;

      const isAnimated = motionRef.current && !reducedMotion;
      if (isAnimated) {
        elapsed += simDt;
        fluid.step(simDt, { autoSpawn: true });
        fluid.packRgbaTexture();
        fluidTex.needsUpdate = true;
      }

      const targetDark = darkModeRef.current ? 1 : 0;
      smoothDark = THREE.MathUtils.damp(smoothDark, targetDark, 16.0, themeDt);
      if (Math.abs(targetDark - smoothDark) < 0.01) {
        smoothDark = targetDark;
      }

      uniforms.uTime.value = elapsed;
      uniforms.uDark.value = smoothDark;

      if (!contextLost) {
        renderer.render(scene, camera);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('click', handleClick);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      quadGeo.dispose();
      quadMat.dispose();
      fluidTex.dispose();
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
      className="pointer-events-none fixed inset-0 z-0 h-full w-full overflow-hidden"
    />
  );
}
