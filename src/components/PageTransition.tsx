import { createContext, useCallback, useContext, useRef, type ReactNode } from 'react';

/**
 * Ripple page transition ("loading hook").
 * Like a drop hitting water: a solid circle in the theme's own background (black on Dark Ink,
 * white on Light Paper) spreads from the pressed control while thin rings run ahead of its edge;
 * the action runs underneath (switch page, scroll to top); then the circle draws back into the
 * same point, rings still rippling around its edge, and reveals the destination.
 * One canvas, one solid colour: nothing is painted twice.
 */

export interface TransitionOrigin {
  x: number;
  y: number;
}

type Tone = 'ink' | 'paper';

type TransitionFn = (
  origin: TransitionOrigin,
  action: () => void | Promise<void>,
  options?: { tone?: Tone },
) => Promise<void>;

const PageTransitionContext = createContext<TransitionFn>(async (_origin, action) => {
  await action();
});

export const usePageTransition = () => useContext(PageTransitionContext);

export function originFromEvent(event: { clientX: number; clientY: number; currentTarget: Element }): TransitionOrigin {
  if (event.clientX || event.clientY) {
    return { x: event.clientX, y: event.clientY };
  }
  const rect = event.currentTarget.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

export function scrollToSection(id: string, behavior: ScrollBehavior = 'instant' as ScrollBehavior) {
  const el = document.getElementById(id);
  el?.scrollIntoView({ behavior, block: 'start' });
}

/** easeInOutQuart, the same curve the old clip-path wave used (cubic-bezier(0.76, 0, 0.24, 1)). */
const ease = (t: number) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);

const nextFrame = () =>
  new Promise<void>((resolve) => {
    // rAF never fires in a hidden tab; the timeout keeps navigation moving there.
    const timer = window.setTimeout(resolve, 100);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      window.clearTimeout(timer);
      resolve();
    }));
  });

/** Rings that run ahead of the edge: distance from the edge, line width, opacity, dashed. */
const RINGS = [
  { gap: 34, width: 3.5, alpha: 0.9, dash: false },
  { gap: 78, width: 2.6, alpha: 0.6, dash: false },
  { gap: 130, width: 2, alpha: 0.38, dash: true },
];

function drawFrame(
  ctx: CanvasRenderingContext2D,
  origin: TransitionOrigin,
  radius: number,
  /** 0..1 through the phase; rings swell in the middle of it and settle at both ends. */
  phase: number,
  time: number,
  color: string,
) {
  const { width, height } = ctx.canvas;
  const dpr = width / window.innerWidth;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;

  if (radius > 0) {
    ctx.beginPath();
    ctx.arc(origin.x, origin.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  const swell = Math.sin(Math.PI * Math.min(Math.max(phase, 0), 1));
  if (swell <= 0.01) return;

  RINGS.forEach((ring, index) => {
    const r = radius + ring.gap * (0.55 + 0.45 * swell);
    ctx.globalAlpha = ring.alpha * swell;
    ctx.lineWidth = ring.width;
    ctx.setLineDash(ring.dash ? [14, 12] : []);
    ctx.beginPath();
    // A gentle wobble so the rings read as water, not as drawn circles.
    const steps = 96;
    for (let i = 0; i <= steps; i += 1) {
      const a = (i / steps) * Math.PI * 2;
      const wobble = Math.sin(a * 6 + time * 0.004 + index * 1.7) * (2 + index) * swell;
      const x = origin.x + Math.cos(a) * (r + wobble);
      const y = origin.y + Math.sin(a) * (r + wobble);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  });
  ctx.globalAlpha = 1;
  ctx.setLineDash([]);
}

/**
 * Runs one phase of the ripple. rAF drives it on screen; a timeout finishes it in a hidden tab,
 * where rAF never fires.
 */
function runPhase(
  ctx: CanvasRenderingContext2D,
  origin: TransitionOrigin,
  from: number,
  to: number,
  duration: number,
  color: string,
) {
  return new Promise<void>((resolve) => {
    const start = performance.now();
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      drawFrame(ctx, origin, to, 1, performance.now(), color);
      resolve();
    };
    const tick = (now: number) => {
      if (done) return;
      const t = Math.min((now - start) / duration, 1);
      drawFrame(ctx, origin, from + (to - from) * ease(t), t, now, color);
      if (t < 1) requestAnimationFrame(tick);
      else finish();
    };
    requestAnimationFrame(tick);
    window.setTimeout(finish, duration + 400);
  });
}

interface PageTransitionProviderProps {
  children: ReactNode;
  darkMode: boolean;
  motionEnabled: boolean;
}

export function PageTransitionProvider({ children, darkMode, motionEnabled }: PageTransitionProviderProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const busyRef = useRef(false);

  const transitionTo = useCallback<TransitionFn>(
    async (origin, action, options) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!motionEnabled || reduced || !canvas || !ctx || busyRef.current) {
        await action();
        return;
      }

      busyRef.current = true;
      const ink = darkMode ? '#F5F5F5' : '#0A0A0A';
      const paper = darkMode ? '#050505' : '#FBFBFB';
      const color = (options?.tone ?? 'paper') === 'ink' ? ink : paper;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
      const radius =
        Math.hypot(
          Math.max(origin.x, window.innerWidth - origin.x),
          Math.max(origin.y, window.innerHeight - origin.y),
        ) + 8;

      drawFrame(ctx, origin, 0, 0, 0, color);
      canvas.style.visibility = 'visible';
      canvas.style.pointerEvents = 'auto';

      await runPhase(ctx, origin, 0, radius, 820, color);

      try {
        await action();
      } finally {
        await nextFrame();
        await runPhase(ctx, origin, radius, 0, 760, color);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        canvas.style.visibility = 'hidden';
        canvas.style.pointerEvents = 'none';
        busyRef.current = false;
      }
    },
    [darkMode, motionEnabled],
  );

  return (
    <PageTransitionContext.Provider value={transitionTo}>
      {children}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        data-testid="page-wave"
        className="fixed inset-0 z-[91] h-full w-full"
        style={{ visibility: 'hidden', pointerEvents: 'none' }}
      />
    </PageTransitionContext.Provider>
  );
}
