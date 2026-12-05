export type ScrollOffsetTuple = readonly [string, string];

interface ScrollEntry {
  el: HTMLElement;
  t0: number;
  v0: number;
  t1: number;
  v1: number;
  startY: number;
  endY: number;
  progress: number;
  onProgress: (p: number) => void;
}

const entries = new Set<ScrollEntry>();

let listenersActive = false;
let resizeObserver: ResizeObserver | null = null;
let flushRaf = 0;
let measureRaf = 0;
let measureQueued = false;

function parseEdge(token: string): number {
  if (token === 'start') return 0;
  if (token === 'center') return 0.5;
  if (token === 'end') return 1;
  const n = Number(token);
  return Number.isFinite(n) ? n : 0;
}

function parsePair(pair: string): [number, number] {
  const parts = pair.trim().split(/\s+/);
  return [parseEdge(parts[0] ?? 'start'), parseEdge(parts[1] ?? 'start')];
}

function clamp01(value: number): number {
  return value <= 0 ? 0 : value >= 1 ? 1 : value;
}

function flushWithScroll(sy: number): void {
  for (const entry of entries) {
    const span = entry.endY - entry.startY;
    const next = span === 0 ? 1 : clamp01((sy - entry.startY) / span);
    if (next !== entry.progress) {
      entry.progress = next;
      entry.onProgress(next);
    }
  }
}

function measureAndFlush(): void {
  measureQueued = false;
  if (entries.size === 0) return;

  const sy = window.scrollY;
  const vh = window.innerHeight || 1;

  // Read phase: measure all target boxes in one pass without interleaving style writes.
  for (const entry of entries) {
    if (!entry.el.isConnected) continue;
    const rect = entry.el.getBoundingClientRect();
    const docTop = rect.top + sy;
    const height = rect.height;
    entry.startY = docTop + entry.t0 * height - entry.v0 * vh;
    entry.endY = docTop + entry.t1 * height - entry.v1 * vh;
  }

  // Write phase: push updated progress only to entries whose value actually changed.
  flushWithScroll(sy);
}

function scheduleMeasureMicrotask(): void {
  if (measureQueued) return;
  measureQueued = true;
  queueMicrotask(measureAndFlush);
}

function scheduleMeasureRaf(): void {
  if (measureRaf) return;
  measureRaf = window.requestAnimationFrame(() => {
    measureRaf = 0;
    measureAndFlush();
  });
}

function scheduleFlush(): void {
  if (flushRaf) return;
  flushRaf = window.requestAnimationFrame(() => {
    flushRaf = 0;
    if (measureQueued) {
      measureAndFlush();
    } else {
      flushWithScroll(window.scrollY);
    }
  });
}

function attachGlobalListeners(): void {
  if (listenersActive) return;
  listenersActive = true;
  window.addEventListener('scroll', scheduleFlush, { passive: true });
  window.addEventListener('resize', scheduleMeasureRaf);
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(scheduleMeasureRaf);
    resizeObserver.observe(document.documentElement);
  }
  document.fonts?.ready.then(() => {
    if (entries.size > 0) scheduleMeasureRaf();
  });
}

function detachGlobalListeners(): void {
  if (!listenersActive) return;
  listenersActive = false;
  window.removeEventListener('scroll', scheduleFlush);
  window.removeEventListener('resize', scheduleMeasureRaf);
  resizeObserver?.disconnect();
  resizeObserver = null;
  if (flushRaf) {
    window.cancelAnimationFrame(flushRaf);
    flushRaf = 0;
  }
  if (measureRaf) {
    window.cancelAnimationFrame(measureRaf);
    measureRaf = 0;
  }
}

/**
 * Tracks a target element's scroll progress [0..1] across a shared passive scroll/resize pipeline.
 * Batches all DOM reads before any style writes and skips callbacks whose clamped progress did not change.
 */
export function subscribeScrollProgress(
  el: HTMLElement,
  offset: ScrollOffsetTuple,
  onProgress: (p: number) => void,
): () => void {
  const [t0, v0] = parsePair(offset[0]);
  const [t1, v1] = parsePair(offset[1]);
  const entry: ScrollEntry = {
    el,
    t0,
    v0,
    t1,
    v1,
    startY: 0,
    endY: 1,
    progress: -1,
    onProgress,
  };

  entries.add(entry);
  attachGlobalListeners();
  scheduleMeasureMicrotask();

  return () => {
    entries.delete(entry);
    if (entries.size === 0) {
      detachGlobalListeners();
    }
  };
}
