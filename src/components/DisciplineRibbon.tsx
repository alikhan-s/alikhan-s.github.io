import { memo, useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { TECH_LOGOS } from '../shared/techIcons';

interface DisciplineRibbonProps {
  disciplines: string[];
  motionEnabled: boolean;
}

const DRIFT = 42;
const SETTLE = 1.15;
const TAP_SLOP = 6;
const MAX_FLING = 5000;
const RESUME_AFTER_MS = 3000;

/** Tool badge pairing the brand SVG mark with a readable monospace label. */
function ToolLogo({ name }: { name: string }) {
  const logo = TECH_LOGOS[name];
  if (!logo) return null;
  return (
    <span className="mx-2 inline-flex shrink-0 items-center gap-2.5 rounded-full border border-[#111111]/12 bg-[#FBFBFB]/75 px-4 py-2 text-[#1F1F1F] dark:border-[#F2F0EA]/14 dark:bg-[#141418]/75 dark:text-[#E6E6E6]">
      <svg
        viewBox={logo.vb}
        aria-hidden="true"
        focusable="false"
        className="h-5 w-5 shrink-0 sm:h-6 sm:w-6"
        dangerouslySetInnerHTML={{ __html: logo.svg }}
      />
      <span className="font-mono text-xs font-medium tracking-tight whitespace-nowrap sm:text-[13px]">{name}</span>
    </span>
  );
}

const RibbonTrack = memo(function RibbonTrack({ words }: { words: string[] }) {
  return (
    <>
      {words.map((word) => (
        <ToolLogo key={word} name={word} />
      ))}
    </>
  );
});

interface RibbonRowProps {
  words: string[];
  direction: 1 | -1;
  motionEnabled: boolean;
}

function RibbonRow({ words, direction, motionEnabled }: RibbonRowProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const copyRef = useRef<HTMLDivElement | null>(null);
  const state = useRef({
    x: 0,
    v: direction * DRIFT,
    width: 1,
    paused: false,
    dragging: false,
    pointerId: -1,
    startX: 0,
    lastX: 0,
    moved: 0,
    samples: [] as { t: number; x: number }[],
    visible: false,
    raf: 0,
    lastT: 0,
    resumeTimer: 0,
  });
  const motionRef = useRef(motionEnabled);
  const wakeRef = useRef<() => void>(() => {});

  useEffect(() => {
    motionRef.current = motionEnabled;
    wakeRef.current();
  }, [motionEnabled]);

  useEffect(() => {
    const s = state.current;
    const track = trackRef.current;
    const copy = copyRef.current;
    const viewport = viewportRef.current;
    if (!track || !copy || !viewport) return;

    const apply = () => {
      const w = s.width;
      s.x = ((s.x % w) + w) % w - w;
      track.style.transform = `translate3d(${s.x}px,0,0)`;
    };

    const frame = (t: number) => {
      s.raf = 0;
      const dt = s.lastT ? Math.min((t - s.lastT) / 1000, 0.05) : 0;
      s.lastT = t;
      const target = s.paused || !motionRef.current ? 0 : direction * DRIFT;
      if (!s.dragging) {
        s.v += (target - s.v) * (1 - Math.exp(-SETTLE * dt));
        if (Math.abs(s.v - target) < 0.5) s.v = target;
        s.x += s.v * dt;
        apply();
      }
      const idle = !s.dragging && s.v === 0 && target === 0;
      if (s.visible && !document.hidden && !idle) s.raf = requestAnimationFrame(frame);
      else s.lastT = 0;
    };

    const wake = () => {
      if (!s.raf && s.visible && !document.hidden) {
        s.lastT = 0;
        s.raf = requestAnimationFrame(frame);
      }
    };
    wakeRef.current = wake;

    const measure = () => {
      s.width = Math.max(copy.offsetWidth, 1);
      apply();
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(copy);

    const io = new IntersectionObserver(
      ([entry]) => {
        s.visible = entry.isIntersecting;
        if (s.visible) wake();
      },
      { rootMargin: '120px 0px' },
    );
    io.observe(viewport);

    const onVisibility = () => {
      if (!document.hidden) wake();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      resize.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      if (s.raf) cancelAnimationFrame(s.raf);
      s.raf = 0;
      window.clearTimeout(s.resumeTimer);
    };
  }, [direction]);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const s = state.current;
    window.clearTimeout(s.resumeTimer);
    s.dragging = true;
    s.pointerId = event.pointerId;
    s.startX = s.lastX = event.clientX;
    s.moved = 0;
    s.samples = [{ t: event.timeStamp, x: event.clientX }];
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const s = state.current;
    if (!s.dragging || event.pointerId !== s.pointerId) return;
    const dx = event.clientX - s.lastX;
    s.lastX = event.clientX;
    s.moved = Math.max(s.moved, Math.abs(event.clientX - s.startX));
    s.x += dx;
    s.samples.push({ t: event.timeStamp, x: event.clientX });
    if (s.samples.length > 8) s.samples.shift();
    const w = s.width;
    s.x = ((s.x % w) + w) % w - w;
    if (trackRef.current) trackRef.current.style.transform = `translate3d(${s.x}px,0,0)`;
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const s = state.current;
    if (!s.dragging || event.pointerId !== s.pointerId) return;
    s.dragging = false;
    if (!cancelled && s.moved < TAP_SLOP) {
      s.paused = !s.paused;
      s.v = 0;
    } else {
      const now = event.timeStamp;
      const recent = s.samples.filter((p) => now - p.t < 100);
      const first = recent[0] ?? s.samples[0];
      const last = s.samples[s.samples.length - 1];
      const span = Math.max((last.t - first.t) / 1000, 0.016);
      const v = (last.x - first.x) / span;
      s.v = Math.max(-MAX_FLING, Math.min(MAX_FLING, now - last.t > 80 ? 0 : v));
    }
    if (s.paused) {
      s.resumeTimer = window.setTimeout(() => {
        s.paused = false;
        wakeRef.current();
      }, RESUME_AFTER_MS);
    }
    wakeRef.current();
  };

  return (
    <div
      ref={viewportRef}
      aria-hidden="true"
      data-no-ink="true"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => endDrag(e, false)}
      onPointerCancel={(e) => endDrag(e, true)}
      className="touch-pan-y select-none overflow-hidden py-1.5"
    >
      <div ref={trackRef} aria-hidden="true" className="flex w-max will-change-transform">
        <div ref={copyRef} className="flex w-max items-center">
          <RibbonTrack words={words} />
        </div>
        <div className="flex w-max items-center">
          <RibbonTrack words={words} />
        </div>
      </div>
    </div>
  );
}

/** Two rows of labeled technology badges drifting in opposite directions. */
export function DisciplineRibbon({ disciplines, motionEnabled }: DisciplineRibbonProps) {
  const half = Math.floor(disciplines.length / 2);
  const rows = [disciplines.slice(0, half), disciplines.slice(half)];

  return (
    <section
      aria-label="Technologies and tools"
      className="relative z-10 flex flex-col gap-2 border-y border-[#111111]/10 bg-[#ECE9E0]/92 py-7 dark:border-[#F2F0EA]/10 dark:bg-[#0D0D11]/92 sm:py-9"
    >
      <ul className="sr-only">
        {disciplines.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      {rows.map((row, rowIndex) => (
        <RibbonRow
          key={rowIndex}
          words={row}
          direction={rowIndex === 0 ? -1 : 1}
          motionEnabled={motionEnabled}
        />
      ))}
    </section>
  );
}

export default DisciplineRibbon;
