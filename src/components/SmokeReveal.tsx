import { useLayoutEffect, useRef, useState, type ElementType, type ReactNode } from 'react';
import { subscribeScrollProgress, type ScrollOffsetTuple } from '../utils/scrollProgress';

type ScrollOffset = ScrollOffsetTuple;

const DEFAULT_OFFSET: ScrollOffset = ['start 0.98', 'start 0.78'];
const BLOCK_OFFSET: ScrollOffset = ['start 0.98', 'start 0.82'];

export interface SmokeSegment {
  text: string;
  className?: string;
}

function toWords(text: string | SmokeSegment[]) {
  const segments = typeof text === 'string' ? [{ text }] : text;
  return segments.flatMap((segment) =>
    segment.text
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => ({ word, className: segment.className })),
  );
}

interface SmokeTextProps {
  text: string | SmokeSegment[];
  as?: ElementType;
  className?: string;
  id?: string;
  motionEnabled: boolean;
  offset?: ScrollOffset;
}

const WORD_WINDOW = 0.45;

/**
 * Scroll-linked word reveal without heavy per-letter blur layers.
 * Starts at subtle visibility (0.14) so rapid skimming never hits blank gaps.
 */
export function SmokeText({
  text,
  as: Tag = 'span',
  className = '',
  id,
  motionEnabled,
  offset = DEFAULT_OFFSET,
}: SmokeTextProps) {
  const [containerEl, setContainerEl] = useState<HTMLElement | null>(null);
  const words = toWords(text);
  const [offsetStart, offsetEnd] = offset;

  useLayoutEffect(() => {
    if (!motionEnabled || !containerEl) return;

    const spans = Array.from(containerEl.querySelectorAll<HTMLSpanElement>('[data-smoke-word]'));
    const count = spans.length;
    if (count === 0) return;

    const cache = new Float32Array(count).fill(-1);
    const windowLen = count > 1 ? WORD_WINDOW : 1;

    const apply = (p: number) => {
      for (let i = 0; i < count; i += 1) {
        const span = spans[i];
        const start = count > 1 ? (i / (count - 1)) * (1 - windowLen) : 0;
        const raw = (p - start) / windowLen;
        const wp = raw <= 0 ? 0 : raw >= 1 ? 1 : raw;
        if (wp === cache[i]) continue;
        cache[i] = wp;
        const opacity = 0.14 + wp * 0.86;
        span.style.opacity = wp >= 1 ? '1' : opacity.toFixed(3);
      }
    };

    const unsubscribe = subscribeScrollProgress(containerEl, [offsetStart, offsetEnd], apply);
    return () => {
      unsubscribe();
      for (const span of spans) {
        span.style.opacity = '';
      }
    };
  }, [motionEnabled, containerEl, offsetStart, offsetEnd]);

  if (!motionEnabled) {
    return (
      <Tag id={id} className={className}>
        {words.map((w, i) => (
          <span key={i} className={w.className}>
            {w.word}
            {i < words.length - 1 ? ' ' : ''}
          </span>
        ))}
      </Tag>
    );
  }

  return (
    <Tag ref={setContainerEl} id={id} className={className}>
      {words.map((w, wi) => (
        <span key={wi}>
          <span
            data-smoke-word="true"
            className={`inline-block whitespace-nowrap ${w.className ?? ''}`}
            style={{ opacity: 0.14 }}
          >
            {w.word}
          </span>
          {wi < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </Tag>
  );
}

interface SmokeRevealProps {
  children: ReactNode;
  className?: string;
  motionEnabled: boolean;
  offset?: ScrollOffset;
}

/** Block-level scroll reveal without expensive blur filters. */
export function SmokeReveal({ children, className = '', motionEnabled, offset = BLOCK_OFFSET }: SmokeRevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [offsetStart, offsetEnd] = offset;

  useLayoutEffect(() => {
    if (!motionEnabled) return;
    const el = ref.current;
    if (!el) return;

    const apply = (p: number) => {
      const opacity = 0.12 + p * 0.88;
      el.style.opacity = p >= 1 ? '1' : opacity.toFixed(3);
    };

    const unsubscribe = subscribeScrollProgress(el, [offsetStart, offsetEnd], apply);
    return () => {
      unsubscribe();
      el.style.opacity = '';
    };
  }, [motionEnabled, offsetStart, offsetEnd]);

  if (!motionEnabled) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div ref={ref} className={className} style={{ opacity: 0.12 }}>
      {children}
    </div>
  );
}
