import { useEffect, useRef, useState } from 'react';
import {
  buildDropletSvgPath,
  computeDropletDeformation,
  createInitialDropletState,
  DROPLET_VIEWBOX_SIZE,
  stepDropletPhysics,
} from '../utils/dropletPhysics';

interface CustomCursorProps {
  enabled: boolean;
}

const CLICKABLE_SELECTOR =
  'a[href], button, [role="button"], input, textarea, select, label[for], summary';

const HALF_SIZE = DROPLET_VIEWBOX_SIZE / 2;
const INITIAL_PATH =
  'M 72 60.5 Q 83.5 60.5 83.5 72 Q 83.5 83.5 72 83.5 Q 60.5 83.5 60.5 72 Q 60.5 60.5 72 60.5 Z';

export function CustomCursor({ enabled }: CustomCursorProps) {
  const satWrapperRef = useRef<HTMLDivElement | null>(null);
  const satPathRef = useRef<SVGPathElement | null>(null);
  const diffWrapperRef = useRef<HTMLDivElement | null>(null);
  const diffPathRef = useRef<SVGPathElement | null>(null);

  const [isFinePointer, setIsFinePointer] = useState(false);
  const [visible, setVisible] = useState(false);
  const [isHoveringClickable, setIsHoveringClickable] = useState(false);

  useEffect(() => {
    const media = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      setIsFinePointer(media.matches && !reduced.matches && window.innerWidth >= 768);
    };
    update();
    media.addEventListener('change', update);
    reduced.addEventListener('change', update);
    window.addEventListener('resize', update);
    return () => {
      media.removeEventListener('change', update);
      reduced.removeEventListener('change', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  const active = enabled && isFinePointer;

  useEffect(() => {
    const root = document.documentElement;
    if (active && visible) {
      root.classList.add('custom-cursor-active');
    } else {
      root.classList.remove('custom-cursor-active');
    }
    return () => {
      root.classList.remove('custom-cursor-active');
    };
  }, [active, visible]);

  useEffect(() => {
    if (!active) {
      return;
    }

    const target = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    let droplet = createInitialDropletState(target.x, target.y);
    let hovering = false;
    let pressed = false;
    let lastTime = performance.now();
    let rafId = 0;
    let running = false;

    const applyTransform = (x: number, y: number) => {
      const tx = x - HALF_SIZE;
      const ty = y - HALF_SIZE;
      const transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`;
      if (satWrapperRef.current) {
        satWrapperRef.current.style.transform = transform;
      }
      if (diffWrapperRef.current) {
        diffWrapperRef.current.style.transform = transform;
      }
    };

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      droplet = stepDropletPhysics(droplet, {
        targetX: target.x,
        targetY: target.y,
        isHoveringClickable: hovering,
        isPressed: pressed,
        dt,
      });

      const deformation = computeDropletDeformation(droplet);
      const pathD = buildDropletSvgPath(deformation, droplet.wobblePhase, droplet.scale);

      // Keep both layers locked 1:1 to exact pointer pixels (zero lag, zero CSS upscaling)
      applyTransform(droplet.x, droplet.y);

      if (satPathRef.current) {
        satPathRef.current.setAttribute('d', pathD);
      }
      if (diffPathRef.current) {
        diffPathRef.current.setAttribute('d', pathD);
      }

      const speed = Math.hypot(droplet.vx, droplet.vy);
      const scaleDelta = Math.abs((hovering ? 2.45 : 1) - droplet.scale);

      if (speed > 4 || scaleDelta > 0.012 || Math.abs(droplet.scaleV) > 0.02) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        running = false;
      }
    };

    const wake = () => {
      if (!running) {
        running = true;
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') {
        setVisible(false);
        return;
      }
      target.x = event.clientX;
      target.y = event.clientY;
      // Immediate synchronous 1:1 position update on the exact pointer event — zero lag
      applyTransform(target.x, target.y);
      setVisible(true);

      const nextHover =
        event.target instanceof Element && Boolean(event.target.closest(CLICKABLE_SELECTOR));
      if (nextHover !== hovering) {
        hovering = nextHover;
        setIsHoveringClickable(nextHover);
      }

      wake();
    };

    const handleDown = () => {
      pressed = true;
      wake();
    };

    const handleUp = () => {
      pressed = false;
      wake();
    };

    const handleScroll = () => {
      if (hovering) {
        hovering = false;
        setIsHoveringClickable(false);
        wake();
      }
    };

    const handleLeave = () => setVisible(false);
    const handleEnter = () => setVisible(true);

    window.addEventListener('pointermove', handleMove, { passive: true });
    window.addEventListener('pointerdown', handleDown, { passive: true });
    window.addEventListener('pointerup', handleUp, { passive: true });
    window.addEventListener('scroll', handleScroll, { passive: true });
    document.addEventListener('mouseleave', handleLeave);
    document.addEventListener('mouseenter', handleEnter);

    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerdown', handleDown);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('scroll', handleScroll);
      document.removeEventListener('mouseleave', handleLeave);
      document.removeEventListener('mouseenter', handleEnter);
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [active]);

  if (!active) {
    return null;
  }

  return (
    <>
      {/* Pass 1: Strip any underlying chroma inside the exact droplet silhouette -> pure luminance */}
      <div
        aria-hidden="true"
        style={{
          mixBlendMode: 'saturation',
          visibility: visible ? 'visible' : 'hidden',
        }}
        className="pointer-events-none fixed inset-0 z-[100]"
      >
        <div
          ref={satWrapperRef}
          style={{
            width: `${DROPLET_VIEWBOX_SIZE}px`,
            height: `${DROPLET_VIEWBOX_SIZE}px`,
            transform: 'translate3d(-200px, -200px, 0)',
          }}
          className="fixed left-0 top-0"
        >
          <svg
            width={DROPLET_VIEWBOX_SIZE}
            height={DROPLET_VIEWBOX_SIZE}
            viewBox={`0 0 ${DROPLET_VIEWBOX_SIZE} ${DROPLET_VIEWBOX_SIZE}`}
            shapeRendering="geometricPrecision"
            className="block h-full w-full overflow-visible"
          >
            <path ref={satPathRef} d={INITIAL_PATH} fill="#808080" />
          </svg>
        </div>
      </div>

      {/* Pass 2: Invert that exact desaturated silhouette strictly from black to white */}
      <div
        aria-hidden="true"
        data-testid="custom-cursor"
        data-hover={isHoveringClickable ? 'true' : 'false'}
        style={{
          mixBlendMode: 'difference',
          visibility: visible ? 'visible' : 'hidden',
        }}
        className="pointer-events-none fixed inset-0 z-[101]"
      >
        <div
          ref={diffWrapperRef}
          style={{
            width: `${DROPLET_VIEWBOX_SIZE}px`,
            height: `${DROPLET_VIEWBOX_SIZE}px`,
            transform: 'translate3d(-200px, -200px, 0)',
          }}
          className="fixed left-0 top-0"
        >
          <svg
            width={DROPLET_VIEWBOX_SIZE}
            height={DROPLET_VIEWBOX_SIZE}
            viewBox={`0 0 ${DROPLET_VIEWBOX_SIZE} ${DROPLET_VIEWBOX_SIZE}`}
            shapeRendering="geometricPrecision"
            className="block h-full w-full overflow-visible"
          >
            <path ref={diffPathRef} d={INITIAL_PATH} fill="#FFFFFF" />
          </svg>
        </div>
      </div>
    </>
  );
}
