export interface DropletState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  scale: number;
  scaleV: number;
  gravityLag: number;
  wobblePhase: number;
}

export interface DropletStepInput {
  targetX: number;
  targetY: number;
  isHoveringClickable: boolean;
  isPressed: boolean;
  dt: number; // seconds, clamped for stability
}

export const DROPLET_VIEWBOX_SIZE = 144;
export const DROPLET_BASE_RADIUS = 11.5;

export function createInitialDropletState(x: number, y: number): DropletState {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    scale: 1,
    scaleV: 0,
    gravityLag: 0,
    wobblePhase: 0,
  };
}

/**
 * Advances zero-lag 1:1 cursor tracking with liquid surface deformation & hover enlargement.
 * Position locks instantaneously onto (targetX, targetY) with zero trailing delay, while
 * smoothed velocity drives organic water-drop stretch and settling wobble.
 */
export function stepDropletPhysics(
  state: DropletState,
  input: DropletStepInput
): DropletState {
  const dt = Math.min(Math.max(input.dt, 0.001), 0.05);

  // Instant 1:1 positional tracking — zero lag behind the real pointer
  const x = input.targetX;
  const y = input.targetY;

  // Measure instantaneous pointer velocity and smooth it solely for organic liquid stretch
  const instVx = (x - state.x) / dt;
  const instVy = (y - state.y) / dt;
  const velBlend = Math.min(1, dt * 16);
  const vx = state.vx + (instVx - state.vx) * velBlend;
  const vy = state.vy + (instVy - state.vy) * velBlend;

  // Target scale enlarges cleanly when hovering clickable targets, compresses slightly on press
  const baseScale = input.isHoveringClickable ? 2.45 : 1;
  const targetScale = input.isPressed ? baseScale * 0.84 : baseScale;
  const scaleA = (targetScale - state.scale) * 260 - state.scaleV * 22;
  const scaleV = state.scaleV + scaleA * dt;
  const scale = Math.max(0.5, state.scale + scaleV * dt);

  const speed = Math.hypot(vx, vy);
  const targetGravity = Math.min(1, speed / 900);
  const gravityLag = state.gravityLag + (targetGravity - state.gravityLag) * Math.min(1, dt * 12);

  return {
    x,
    y,
    vx: Math.abs(vx) < 0.25 ? 0 : vx,
    vy: Math.abs(vy) < 0.25 ? 0 : vy,
    scale,
    scaleV,
    gravityLag,
    wobblePhase: state.wobblePhase + dt * (4.2 + Math.min(speed * 0.008, 6)),
  };
}

export interface DropletDeformation {
  angleDeg: number;
  stretchX: number;
  squashY: number;
  tailPull: number;
  gravitySag: number;
}

/**
 * Computes physical liquid elongation & teardrop tail pull from current pointer motion velocity.
 */
export function computeDropletDeformation(state: DropletState): DropletDeformation {
  const speed = Math.hypot(state.vx, state.vy);
  const clampedSpeed = Math.min(speed, 1600);
  const normalized = clampedSpeed / 1600;

  // Preserve droplet area: stretch along velocity axis, squash perpendicular axis
  const stretchX = 1 + normalized * 0.52;
  const squashY = 1 / Math.sqrt(stretchX);
  const angleDeg = speed > 18 ? (Math.atan2(state.vy, state.vx) * 180) / Math.PI : 90;
  const tailPull = normalized * 0.38;
  // Subtle resting teardrop weight when slow
  const gravitySag = (1 - normalized) * 0.1;

  return {
    angleDeg,
    stretchX,
    squashY,
    tailPull,
    gravitySag,
  };
}

/**
 * Builds a high-precision, closed organic SVG path for a water droplet centered inside a
 * 144x144 native-pixel viewBox. Both scale and velocity rotation are baked directly into
 * the vector coordinates so CSS never upscales a cached raster bitmap (zero pixelation).
 */
export function buildDropletSvgPath(
  deformation: DropletDeformation,
  wobblePhase: number,
  scale = 1
): string {
  const cx = DROPLET_VIEWBOX_SIZE / 2;
  const cy = DROPLET_VIEWBOX_SIZE / 2;
  const safeScale = Math.min(Math.max(scale, 0.4), 3.0);
  const baseR = DROPLET_BASE_RADIUS * safeScale;
  const pointCount = 24;

  const angleRad = (deformation.angleDeg * Math.PI) / 180;
  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);

  const pts: Array<{ x: number; y: number }> = [];

  for (let i = 0; i < pointCount; i += 1) {
    const theta = (i / pointCount) * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    // Trailing teardrop taper on the back side (cosT < 0) + subtle organic surface tension ripple
    const backWeight = Math.max(0, -cosT);
    const tailExtension =
      Math.pow(backWeight, 1.75) * baseR * (deformation.tailPull + deformation.gravitySag);
    const shoulderPinch =
      Math.pow(backWeight, 1.2) * Math.abs(sinT) * baseR * deformation.tailPull * 0.26;
    const rippleAmp = baseR * 0.02;
    const surfaceRipple =
      (Math.sin(theta * 3 + wobblePhase) * 0.65 +
        Math.cos(theta * 2 - wobblePhase * 0.8) * 0.55) *
      rippleAmp;

    const r = baseR + tailExtension - shoulderPinch + surfaceRipple;
    const localX = cosT * r * deformation.stretchX;
    const localY = sinT * r * deformation.squashY;

    // Rotate directly in vector space to keep crisp native rasterization
    const x = cx + localX * cosA - localY * sinA;
    const y = cy + localX * sinA + localY * cosA;
    pts.push({ x, y });
  }

  const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => ({
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  });

  const firstMid = mid(pts[pointCount - 1], pts[0]);
  let d = `M ${firstMid.x.toFixed(2)} ${firstMid.y.toFixed(2)}`;

  for (let i = 0; i < pointCount; i += 1) {
    const curr = pts[i];
    const next = pts[(i + 1) % pointCount];
    const m = mid(curr, next);
    d += ` Q ${curr.x.toFixed(2)} ${curr.y.toFixed(2)} ${m.x.toFixed(2)} ${m.y.toFixed(2)}`;
  }

  return `${d} Z`;
}
