/**
 * Real-time 2D Eulerian Navier-Stokes Ink-in-Water Tray Fluid Solver.
 * Pure, zero-DOM, zero-per-frame-allocation simulation powering vandanar.design-style
 * darkroom ink shadows that appear spontaneously as already-slicing ribbons, stretch and
 * distort dramatically across the viewport, part & disperse immediately under fast cursor
 * sweeps (never turning the screen uniformly gray), and dissolve cleanly back into paper.
 */

export interface InkTrayConfig {
  cols: number;
  rows: number;
  velocityDamping: number;
  evaporationRate: number;
  shearEvaporation: number;
  vorticityStrength: number;
  pressureIterations: number;
}

export const DEFAULT_INK_TRAY_CONFIG: InkTrayConfig = {
  cols: 120,
  rows: 74,
  velocityDamping: 0.968, // long graceful inertia without endless gray fog buildup
  evaporationRate: 0.135, // smooth, calm dissolution for drifting shadows
  shearEvaporation: 0.56, // fast-stirred ink disperses and evaporates much faster
  vorticityStrength: 1.75, // lush curling tendrils while remaining CFL-stable
  pressureIterations: 8,
};

interface ActiveBloom {
  uvX: number;
  uvY: number;
  dirX: number;
  dirY: number;
  speed: number;
  curveRate: number;
  radius: number;
  peakRate: number;
  tintRatio: number;
  age: number;
  duration: number;
  phase: number;
  swirlDir: number;
}

function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class InkTrayFluid {
  readonly cols: number;
  readonly rows: number;
  readonly size: number;
  private readonly cfg: InkTrayConfig;
  private readonly rng: () => number;

  // Fluid fields (ping-pong buffers, allocated once)
  u: Float32Array;
  uPrev: Float32Array;
  v: Float32Array;
  vPrev: Float32Array;
  ink: Float32Array;
  inkPrev: Float32Array;
  tint: Float32Array;
  tintPrev: Float32Array;

  // Scratch solver buffers
  private readonly div: Float32Array;
  private readonly p: Float32Array;
  private readonly curl: Float32Array;

  // Packed RGBA8 texture upload buffer (R=ink, G=tint, B=speed, A=255)
  readonly rgbaData: Uint8Array;

  private readonly blooms: ActiveBloom[] = [];
  private elapsed = 0;
  private nextDropCountdown = 0.55;

  constructor(config: Partial<InkTrayConfig> = {}, seed = 20261202) {
    this.cfg = { ...DEFAULT_INK_TRAY_CONFIG, ...config };
    this.cols = this.cfg.cols;
    this.rows = this.cfg.rows;
    this.size = this.cols * this.rows;
    this.rng = createSeededRng(seed);

    this.u = new Float32Array(this.size);
    this.uPrev = new Float32Array(this.size);
    this.v = new Float32Array(this.size);
    this.vPrev = new Float32Array(this.size);
    this.ink = new Float32Array(this.size);
    this.inkPrev = new Float32Array(this.size);
    this.tint = new Float32Array(this.size);
    this.tintPrev = new Float32Array(this.size);

    this.div = new Float32Array(this.size);
    this.p = new Float32Array(this.size);
    this.curl = new Float32Array(this.size);

    this.rgbaData = new Uint8Array(this.size * 4);
  }

  private idx(x: number, y: number): number {
    return y * this.cols + x;
  }

  /**
   * Seeds opening slicing plumes at staggered positions and pre-develops them so the very first
   * frame shows multiple organic, already-parting darkroom shadows sweeping across the tray.
   */
  seedInitialPlumes(): void {
    this.scheduleBloom(0.68, 0.54, 0.115, 2.15, 0.35, 1.8);
    this.scheduleBloom(0.24, 0.34, 0.11, 1.95, 0.3, 2.0);
    this.scheduleBloom(0.8, 0.24, 0.1, 2.05, 0.4, 2.1);
    this.scheduleBloom(0.42, 0.76, 0.105, 1.85, 0.35, 2.2);

    // Pre-develop 24 fluid steps so initial clusters have rich black cores & sliced edges
    for (let i = 0; i < 24; i += 1) {
      this.step(0.036, { autoSpawn: false });
    }
    this.packRgbaTexture();
  }

  /**
   * Queues a smooth, multi-second developing ink ribbon that emerges ALREADY sweeping,
   * slicing, and splitting apart (never popping abruptly as a static round dot).
   */
  scheduleBloom(
    uvX: number,
    uvY: number,
    radius = 0.085,
    totalStrength = 0.86,
    tintRatio = 0.34,
    duration = 2.2
  ): void {
    const safeDuration = Math.max(0.35, duration);
    const angle = this.rng() * Math.PI * 2;
    this.blooms.push({
      uvX,
      uvY,
      dirX: Math.cos(angle),
      dirY: Math.sin(angle),
      speed: 0.085 + this.rng() * 0.075,
      curveRate: (this.rng() - 0.5) * 0.95,
      radius,
      // Integral of sin(pi * u) from 0..1 is 2/pi, so peakRate normalizes total injected ink
      peakRate: (totalStrength * Math.PI) / (2 * safeDuration),
      tintRatio,
      age: 0,
      duration: safeDuration,
      phase: this.rng() * Math.PI * 2,
      swirlDir: this.rng() > 0.5 ? 1 : -1,
    });
  }

  /**
   * User-triggered click ink drop: develops smoothly over ~0.8s with an immediate slicing wake.
   */
  dropInk(
    uvX: number,
    uvY: number,
    radius = 0.082,
    strength = 0.95,
    tintRatio = 0.4
  ): void {
    this.scheduleBloom(uvX, uvY, radius, strength, tintRatio, 0.8);
  }

  private injectBloomSlice(bloom: ActiveBloom, amount: number, dt: number): void {
    const cx = bloom.uvX * (this.cols - 1);
    const cy = bloom.uvY * (this.rows - 1);
    const rx = Math.max(3, bloom.radius * this.cols);
    const aspectScale = this.rows / this.cols;
    const ry = Math.max(3, rx * aspectScale);
    const maxRx = Math.ceil(rx * 2.4);
    const maxRy = Math.ceil(ry * 2.4);

    const x0 = Math.max(1, Math.floor(cx - maxRx));
    const x1 = Math.min(this.cols - 2, Math.ceil(cx + maxRx));
    const y0 = Math.max(1, Math.floor(cy - maxRy));
    const y1 = Math.min(this.rows - 2, Math.ceil(cy + maxRy));

    const dirX = bloom.dirX;
    const dirY = bloom.dirY;
    const perpX = -dirY;
    const perpY = dirX;
    const progress = bloom.age / bloom.duration;
    // Split gap widens slightly as the ribbon matures so it visibly emerges already parting/slicing
    const splitDepth = 0.42 + 0.34 * progress;

    for (let y = y0; y <= y1; y += 1) {
      const dy = (y - cy) / ry;
      for (let x = x0; x <= x1; x += 1) {
        const dx = (x - cx) / rx;

        // Rotate into the bloom's sweeping slice axis (along, across)
        const along = dx * dirX + dy * dirY;
        const across = dx * perpX + dy * perpY;

        // Elongated ribbon metric (stretched along travel direction, sculpted across)
        const anisoDistSq = (along * along) / 2.25 + across * across * 1.15;
        if (anisoDistSq > 4.2) continue;

        const angle = Math.atan2(across, along);
        const lobe =
          1 +
          0.26 * Math.sin(angle * 3 + bloom.phase + bloom.age * 1.1) +
          0.16 * Math.cos(angle * 2 - bloom.phase);

        const baseFalloff = Math.exp(-anisoDistSq / (0.82 * lobe));

        // Central slicing furrow along the wake while preserving a dense black core in each lobe
        const wakeMask = along < 0.2 ? 1 : Math.exp(-(along - 0.2) * 2.6);
        const centerCut = Math.exp(-(across * across) * 5.8) * (splitDepth * 0.78) * wakeMask;
        const ribbonFalloff = Math.max(0, baseFalloff * (1 - centerCut));

        const i = this.idx(x, y);
        const added = amount * ribbonFalloff;
        this.ink[i] = Math.min(1.5, this.ink[i] + added);
        this.tint[i] = Math.min(1.0, this.tint[i] + added * bloom.tintRatio);

        // Embedded slicing & parting fluid momentum (mimics an invisible cursor slicing through)
        const sideSign = across >= 0 ? 1 : -1;
        const forwardJet = baseFalloff * 1.95 * dt;
        const lateralPart = baseFalloff * sideSign * (0.38 + Math.abs(across)) * 1.55 * dt;
        const shearCurl = baseFalloff * bloom.swirlDir * 0.95 * dt;

        this.u[i] += dirX * forwardJet + perpX * lateralPart - dy * shearCurl;
        this.v[i] += dirY * forwardJet + perpY * lateralPart + dx * shearCurl;
      }
    }
  }

  /**
   * Slices and parts shadows under the cursor: pushes ink forward + sideways to cleave
   * clean trails through clouds, and immediately disperses/clears ink along fast sweeps
   * so rapid cursor motion NEVER turns the whole screen into a flat gray wash.
   */
  stir(
    uvX: number,
    uvY: number,
    velX: number,
    velY: number,
    radius = 0.058,
    subtleTrailInk = 0
  ): void {
    const cx = uvX * (this.cols - 1);
    const cy = uvY * (this.rows - 1);
    const rx = Math.max(2.0, radius * this.cols);
    const ry = Math.max(1.8, radius * this.rows);
    const maxRx = Math.ceil(rx * 1.9);
    const maxRy = Math.ceil(ry * 1.9);

    const x0 = Math.max(1, Math.floor(cx - maxRx));
    const x1 = Math.min(this.cols - 2, Math.ceil(cx + maxRx));
    const y0 = Math.max(1, Math.floor(cy - maxRy));
    const y1 = Math.min(this.rows - 2, Math.ceil(cy + maxRy));

    const rawVx = velX * 7.2;
    const rawVy = velY * 7.2;
    const mag = Math.hypot(rawVx, rawVy);
    if (mag < 1e-4) return;

    const dirX = rawVx / mag;
    const dirY = rawVy / mag;
    const perpX = -dirY;
    const perpY = dirX;

    const maxImpulse = 3.2;
    const scale = mag > maxImpulse ? maxImpulse / mag : 1;
    const ivx = rawVx * scale;
    const ivy = rawVy * scale;

    // Fastness factor (0 for gentle drift, up to 1 for rapid sweeps across the screen)
    const fastness = Math.min(1, Math.max(0, (mag - 0.35) / 2.2));
    const partingStrength = Math.min(1.5, mag * 0.42);

    for (let y = y0; y <= y1; y += 1) {
      const dy = (y - cy) / ry;
      for (let x = x0; x <= x1; x += 1) {
        const dx = (x - cx) / rx;
        const d2 = dx * dx + dy * dy;
        const falloff = Math.exp(-d2 * 1.65);
        if (falloff < 0.01) continue;

        const across = dx * perpX + dy * perpY;
        const sideSign = across >= 0 ? 1 : -1;
        // Lateral parting wave: pushes ink outward perpendicular to the cursor's blade
        const lateralFactor = Math.exp(-d2 * 1.25) * sideSign * Math.min(1.15, Math.abs(across) * 1.4 + 0.25);

        const i = this.idx(x, y);
        this.u[i] += (ivx * falloff + perpX * lateralFactor * partingStrength);
        this.v[i] += (ivy * falloff + perpY * lateralFactor * partingStrength);

        // Fast cursor sweeps immediately cleave & disperse ink right along the path core
        if (fastness > 0.05) {
          const coreCut = Math.exp(-d2 * 2.3);
          const disperseMul = 1 - Math.min(0.46, fastness * 0.42 * coreCut);
          this.ink[i] *= disperseMul;
          this.tint[i] *= disperseMul;
        }

        if (subtleTrailInk > 0) {
          this.ink[i] = Math.min(1.1, this.ink[i] + subtleTrailInk * falloff);
          this.tint[i] = Math.min(0.95, this.tint[i] + subtleTrailInk * 0.4 * falloff);
        }
      }
    }
  }

  /**
   * Smooth scroll convection so shadows drift and shear as the user scrolls.
   */
  applyScrollCurrent(scrollDeltaNorm: number): void {
    const impulse = Math.max(-1.1, Math.min(1.1, scrollDeltaNorm * 4.5));
    if (Math.abs(impulse) < 0.002) return;
    for (let y = 1; y < this.rows - 1; y += 1) {
      for (let x = 1; x < this.cols - 1; x += 1) {
        const i = this.idx(x, y);
        const wave = Math.sin((x / this.cols) * Math.PI * 2 + this.elapsed * 0.35);
        this.v[i] += impulse * (0.72 + 0.28 * wave);
        this.u[i] += impulse * 0.24 * Math.cos((y / this.rows) * Math.PI * 2);
      }
    }
  }

  /**
   * Advances the fluid tray by dt seconds: frequent spontaneous slicing blooms,
   * sweeping cross-screen shear & swirl currents, CFL-clamped vorticity confinement,
   * incompressible projection, semi-Lagrangian advection, and velocity-coupled evaporation
   * so rapidly stirred ink slices cleanly and never leaves the viewport uniformly gray.
   */
  step(dtRaw: number, options: { autoSpawn?: boolean } = {}): void {
    const dt = Math.min(Math.max(dtRaw, 0.004), 0.04);
    const autoSpawn = options.autoSpawn ?? true;
    this.elapsed += dt;

    // 1. Spawn spontaneous already-slicing ambient shadows frequently across the viewport
    if (autoSpawn) {
      this.nextDropCountdown -= dt;
      if (this.nextDropCountdown <= 0) {
        const meanInk = this.getMeanInkDensity();
        if (meanInk < 0.34 && this.blooms.length < 7) {
          const dropX = 0.08 + this.rng() * 0.84;
          const dropY = 0.08 + this.rng() * 0.84;
          const dropR = 0.085 + this.rng() * 0.05;
          const dropStrength = 1.7 + this.rng() * 0.7;
          const dropTint = 0.25 + this.rng() * 0.35;
          const duration = 1.65 + this.rng() * 1.1; // smooth fade-in slicing ribbon with dense black center
          this.scheduleBloom(dropX, dropY, dropR, dropStrength, dropTint, duration);
        }
        this.nextDropCountdown = 0.55 + this.rng() * 0.5;
      }
    }

    // 2. Advance active slicing blooms along curved trajectories (smooth sin-bell envelope)
    for (let b = this.blooms.length - 1; b >= 0; b -= 1) {
      const bloom = this.blooms[b];
      bloom.age += dt;
      if (bloom.age >= bloom.duration) {
        this.blooms.splice(b, 1);
        continue;
      }
      const progress = bloom.age / bloom.duration;
      const envelope = Math.sin(progress * Math.PI);

      // Gently curve the emitter's slicing direction as it travels across the tray
      const dTheta = bloom.curveRate * dt;
      const cosT = Math.cos(dTheta);
      const sinT = Math.sin(dTheta);
      const nextDirX = bloom.dirX * cosT - bloom.dirY * sinT;
      const nextDirY = bloom.dirX * sinT + bloom.dirY * cosT;
      bloom.dirX = nextDirX;
      bloom.dirY = nextDirY;

      bloom.uvX = Math.min(0.92, Math.max(0.08, bloom.uvX + bloom.dirX * bloom.speed * dt));
      bloom.uvY = Math.min(0.92, Math.max(0.08, bloom.uvY + bloom.dirY * bloom.speed * dt));
      this.injectBloomSlice(bloom, bloom.peakRate * envelope * dt, dt);
    }

    // 3. Sweeping multi-scale cross-screen shear & eddy currents for strong organic distortion
    const t = this.elapsed * 0.3;
    for (let y = 1; y < this.rows - 1; y += 1) {
      const ny = y / this.rows;
      for (let x = 1; x < this.cols - 1; x += 1) {
        const nx = x / this.cols;
        const i = this.idx(x, y);

        // Counter-flowing shear rivers that pull shadows dramatically across the screen
        const shearU = Math.sin(ny * Math.PI * 2.3 + t * 0.95) * 0.68;
        const shearV = Math.cos(nx * Math.PI * 2.1 - t * 0.78) * 0.54;

        // Medium swirling eddies that curl ribbons into organic S-curves
        const swirlAngle =
          Math.sin(nx * 4.6 + t * 1.2) * 2.0 +
          Math.cos(ny * 4.1 - t * 0.9) * 2.0;

        this.u[i] += (shearU + Math.cos(swirlAngle) * 0.58) * dt;
        this.v[i] += (shearV + Math.sin(swirlAngle) * 0.58) * dt;
      }
    }

    // 4. Vorticity confinement + viscous velocity smoothing + CFL cap (strong stretch, zero chatter)
    this.applyVorticityConfinement(dt);
    this.softDiffuse(this.u, this.uPrev, 0.14);
    this.softDiffuse(this.v, this.vPrev, 0.14);
    this.clampVelocities(3.6);

    // 5. Semi-Lagrangian velocity advection + incompressible projection
    this.uPrev.set(this.u);
    this.vPrev.set(this.v);
    this.advect(this.u, this.uPrev, this.uPrev, this.vPrev, dt, this.cfg.velocityDamping);
    this.advect(this.v, this.vPrev, this.uPrev, this.vPrev, dt, this.cfg.velocityDamping);
    this.project();

    // 6. Dye advection + velocity-accelerated dissipation + crisp clean-paper haze cleanup
    this.inkPrev.set(this.ink);
    this.tintPrev.set(this.tint);
    this.advectDyeWithShearEvap(this.ink, this.inkPrev, this.u, this.v, dt, 1.0);
    this.advectDyeWithShearEvap(this.tint, this.tintPrev, this.u, this.v, dt, 1.08);

    // Gentle watercolor diffusion creates a generous 60% translucent feather around each black core
    this.softDiffuse(this.ink, this.inkPrev, 0.062);
    this.softDiffuse(this.tint, this.tintPrev, 0.06);
  }

  private clampVelocities(maxMag: number): void {
    const maxSq = maxMag * maxMag;
    const u = this.u;
    const v = this.v;
    for (let i = 0; i < this.size; i += 1) {
      const m2 = u[i] * u[i] + v[i] * v[i];
      if (m2 > maxSq) {
        const s = maxMag / Math.sqrt(m2);
        u[i] *= s;
        v[i] *= s;
      }
    }
  }

  private applyVorticityConfinement(dt: number): void {
    const cols = this.cols;
    const rows = this.rows;
    const u = this.u;
    const v = this.v;
    const curl = this.curl;

    for (let y = 1; y < rows - 1; y += 1) {
      const rowOff = y * cols;
      for (let x = 1; x < cols - 1; x += 1) {
        const i = rowOff + x;
        const dvdx = 0.5 * (v[i + 1] - v[i - 1]);
        const dudy = 0.5 * (u[i + cols] - u[i - cols]);
        curl[i] = dvdx - dudy;
      }
    }

    const eps = this.cfg.vorticityStrength * dt;
    for (let y = 2; y < rows - 2; y += 1) {
      const rowOff = y * cols;
      for (let x = 2; x < cols - 2; x += 1) {
        const i = rowOff + x;
        const dwDx = 0.5 * (Math.abs(curl[i + 1]) - Math.abs(curl[i - 1]));
        const dwDy = 0.5 * (Math.abs(curl[i + cols]) - Math.abs(curl[i - cols]));
        const len = Math.hypot(dwDx, dwDy) + 1e-4;
        const nx = dwDx / len;
        const ny = dwDy / len;
        const w = curl[i];
        u[i] += ny * w * eps;
        v[i] -= nx * w * eps;
      }
    }
  }

  private project(): void {
    const cols = this.cols;
    const rows = this.rows;
    const u = this.u;
    const v = this.v;
    const div = this.div;
    const p = this.p;

    for (let y = 1; y < rows - 1; y += 1) {
      const rowOff = y * cols;
      for (let x = 1; x < cols - 1; x += 1) {
        const i = rowOff + x;
        div[i] = -0.5 * (u[i + 1] - u[i - 1] + v[i + cols] - v[i - cols]);
        p[i] = 0;
      }
    }

    for (let iter = 0; iter < this.cfg.pressureIterations; iter += 1) {
      for (let y = 1; y < rows - 1; y += 1) {
        const rowOff = y * cols;
        for (let x = 1; x < cols - 1; x += 1) {
          const i = rowOff + x;
          p[i] = (div[i] + p[i - 1] + p[i + 1] + p[i - cols] + p[i + cols]) * 0.25;
        }
      }
    }

    for (let y = 1; y < rows - 1; y += 1) {
      const rowOff = y * cols;
      for (let x = 1; x < cols - 1; x += 1) {
        const i = rowOff + x;
        u[i] -= 0.5 * (p[i + 1] - p[i - 1]);
        v[i] -= 0.5 * (p[i + cols] - p[i - cols]);
      }
    }
    this.clearBoundaries(u);
    this.clearBoundaries(v);
  }

  private advect(
    dst: Float32Array,
    src: Float32Array,
    velX: Float32Array,
    velY: Float32Array,
    dt: number,
    damping: number
  ): void {
    const cols = this.cols;
    const rows = this.rows;
    const maxX = cols - 1.001;
    const maxY = rows - 1.001;
    const scaleX = dt * cols * 0.36;
    const scaleY = dt * rows * 0.36;

    for (let y = 1; y < rows - 1; y += 1) {
      const rowOff = y * cols;
      for (let x = 1; x < cols - 1; x += 1) {
        const i = rowOff + x;
        let px = x - velX[i] * scaleX;
        let py = y - velY[i] * scaleY;

        if (px < 0.5) px = 0.5;
        else if (px > maxX) px = maxX;
        if (py < 0.5) py = 0.5;
        else if (py > maxY) py = maxY;

        const x0 = px | 0;
        const y0 = py | 0;
        const x1 = x0 + 1;
        const y1 = y0 + 1;

        const s1 = px - x0;
        const s0 = 1 - s1;
        const t1 = py - y0;
        const t0 = 1 - t1;

        const row0 = y0 * cols;
        const row1 = y1 * cols;

        const val =
          s0 * (t0 * src[row0 + x0] + t1 * src[row1 + x0]) +
          s1 * (t0 * src[row0 + x1] + t1 * src[row1 + x1]);

        dst[i] = val * damping;
      }
    }
    this.clearBoundaries(dst);
  }

  /**
   * Advects ink/tint with speed-coupled evaporation: gentle ambient ribbons drift and fade
   * slowly, while vigorously stirred/sheared ink dissolves rapidly so the tray never clouds
   * into an even gray film.
   */
  private advectDyeWithShearEvap(
    dst: Float32Array,
    src: Float32Array,
    velX: Float32Array,
    velY: Float32Array,
    dt: number,
    rateScale: number
  ): void {
    const cols = this.cols;
    const rows = this.rows;
    const maxX = cols - 1.001;
    const maxY = rows - 1.001;
    const scaleX = dt * cols * 0.36;
    const scaleY = dt * rows * 0.36;
    const baseEvap = this.cfg.evaporationRate * rateScale;
    const shearEvap = this.cfg.shearEvaporation * rateScale;
    const floorDrain = 0.012 * dt;

    for (let y = 1; y < rows - 1; y += 1) {
      const rowOff = y * cols;
      for (let x = 1; x < cols - 1; x += 1) {
        const i = rowOff + x;
        const vx = velX[i];
        const vy = velY[i];
        let px = x - vx * scaleX;
        let py = y - vy * scaleY;

        if (px < 0.5) px = 0.5;
        else if (px > maxX) px = maxX;
        if (py < 0.5) py = 0.5;
        else if (py > maxY) py = maxY;

        const x0 = px | 0;
        const y0 = py | 0;
        const x1 = x0 + 1;
        const y1 = y0 + 1;

        const s1 = px - x0;
        const s0 = 1 - s1;
        const t1 = py - y0;
        const t0 = 1 - t1;

        const row0 = y0 * cols;
        const row1 = y1 * cols;

        const sampled =
          s0 * (t0 * src[row0 + x0] + t1 * src[row1 + x0]) +
          s1 * (t0 * src[row0 + x1] + t1 * src[row1 + x1]);

        const speed = Math.hypot(vx, vy);
        // Ambient slicing currents stay rich; rapid cursor agitation (> 1.45) dissolves rapidly
        const fastExcess = speed > 1.45 ? speed - 1.45 : 0;
        const localRate = baseEvap + fastExcess * shearEvap + fastExcess * fastExcess * 0.32;
        let next = sampled * Math.exp(-localRate * dt);

        // Gently evaporate faint uniform gray background haze back to crisp clean paper
        if (next < 0.09) {
          next = Math.max(0, next - floorDrain * (1 - next / 0.09));
        }

        dst[i] = next;
      }
    }
    this.clearBoundaries(dst);
  }

  private softDiffuse(field: Float32Array, scratch: Float32Array, amount: number): void {
    const cols = this.cols;
    const rows = this.rows;
    scratch.set(field);
    const inv = 1 - amount;
    const neighborWeight = amount * 0.25;

    for (let y = 1; y < rows - 1; y += 1) {
      const rowOff = y * cols;
      for (let x = 1; x < cols - 1; x += 1) {
        const i = rowOff + x;
        field[i] =
          scratch[i] * inv +
          (scratch[i - 1] + scratch[i + 1] + scratch[i - cols] + scratch[i + cols]) *
            neighborWeight;
      }
    }
  }

  private clearBoundaries(field: Float32Array): void {
    const cols = this.cols;
    const rows = this.rows;
    for (let x = 0; x < cols; x += 1) {
      field[x] = 0;
      field[(rows - 1) * cols + x] = 0;
    }
    for (let y = 0; y < rows; y += 1) {
      field[y * cols] = 0;
      field[y * cols + (cols - 1)] = 0;
    }
  }

  getMeanInkDensity(): number {
    let sum = 0;
    for (let i = 0; i < this.size; i += 1) {
      sum += this.ink[i];
    }
    return sum / this.size;
  }

  packRgbaTexture(): Uint8Array {
    const out = this.rgbaData;
    const ink = this.ink;
    const tint = this.tint;
    const u = this.u;
    const v = this.v;

    for (let i = 0; i < this.size; i += 1) {
      const o = i * 4;
      const d = ink[i] < 0 ? 0 : ink[i] > 1 ? 1 : ink[i];
      const t = tint[i] < 0 ? 0 : tint[i] > 1 ? 1 : tint[i];
      const spd = Math.min(1, Math.hypot(u[i], v[i]) * 0.35);

      out[o] = (d * 255) | 0;
      out[o + 1] = (t * 255) | 0;
      out[o + 2] = (spd * 255) | 0;
      out[o + 3] = 255;
    }

    return out;
  }
}
