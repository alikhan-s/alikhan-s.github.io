import {
  motion,
  useScroll,
  useTransform,
  type MotionValue,
} from 'motion/react';
import { useRef, type ElementType, type ReactNode } from 'react';

/**
 * Smoke reveal: text condenses out of a blurred, shadowed haze instead of sliding up.
 * Scroll-linked (not "once"), so it plays back smoothly when scrolling up and down,
 * and the range is short so text is readable almost as soon as it enters the viewport.
 */

type ScrollOffset = NonNullable<Parameters<typeof useScroll>[0]>['offset'];

/** Letters need a longer stretch of scroll than blocks to flow without jumps. */
const DEFAULT_OFFSET: ScrollOffset = ['start 1', 'start 0.65'];
const BLOCK_OFFSET: ScrollOffset = ['start 1', 'start 0.8'];
const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;

/**
 * Motion may run scroll-linked opacity/transform as a native scroll animation. With a partial
 * input range (say 0 → 0.4) the browser only gets keyframes up to 0.4 and animates back to the
 * element's base value after it, so a faded element reappears. Holding the end values across the
 * full 0..1 progress keeps the effect clamped on both paths.
 */
export function holdRange<T>(input: [number, number], output: [T, T]): [number[], T[]] {
  const [start, end] = input;
  const inputs: number[] = [];
  const outputs: T[] = [];
  if (start > 0) {
    inputs.push(0);
    outputs.push(output[0]);
  }
  inputs.push(start, end);
  outputs.push(output[0], output[1]);
  if (end < 1) {
    inputs.push(1);
    outputs.push(output[1]);
  }
  return [inputs, outputs];
}

/**
 * `blur(Npx)` while there is blur to see, `none` once it is gone (or while the element is fully
 * transparent), so finished and hidden text carries no filter layer for the browser to composite.
 */
export function useBlurFilter(blur: MotionValue<number>, opacity?: MotionValue<number>) {
  return useTransform(() => {
    const b = blur.get();
    if (b <= 0.05 || (opacity && opacity.get() <= 0.01)) return 'none';
    return `blur(${b.toFixed(2)}px)`;
  });
}

/** For one-shot blur-in animations: drop the filter entirely once the element is sharp. */
export const SHARP_END = { transitionEnd: { filter: 'none' } } as const;

export interface SmokeSegment {
  text: string;
  className?: string;
}

interface SmokeLetterProps {
  progress: MotionValue<number>;
  range: [number, number];
  children: ReactNode;
}

/** One letter condensing out of the haze; neighbouring letters overlap in time, so the line flows. */
function SmokeLetter({ progress, range, children }: SmokeLetterProps) {
  const opacity = useTransform(progress, ...holdRange(range, [0, 1]));
  const blur = useTransform(progress, ...holdRange(range, [10, 0]));
  const filter = useBlurFilter(blur, opacity);

  return (
    <motion.span aria-hidden="true" className="inline-block" style={{ opacity, filter, whiteSpace: 'pre' }}>
      {children}
    </motion.span>
  );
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
  /** Plays once on mount (above-the-fold copy) instead of following scroll. */
  intro?: boolean;
  introDelay?: number;
  offset?: ScrollOffset;
}

/** Share of the scroll range each letter takes to appear; the rest staggers letters left to right. */
const LETTER_WINDOW = 0.4;

/**
 * Text that appears letter by letter, left to right. Words stay unbroken (each is a nowrap box),
 * letters overlap in time so there are no jumps between words.
 */
export function SmokeText({
  text,
  as: Tag = 'span',
  className = '',
  id,
  motionEnabled,
  intro = false,
  introDelay = 0,
  offset = DEFAULT_OFFSET,
}: SmokeTextProps) {
  const ref = useRef<HTMLElement | null>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset });
  const words = toWords(text);
  const plain = words.map((w) => w.word).join(' ');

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

  const total = words.reduce((sum, w) => sum + w.word.length, 0);
  const windowLen = total > 1 ? LETTER_WINDOW : 1;
  const introStep = Math.min(0.035, 1.2 / Math.max(total, 1));
  let order = 0;

  return (
    <Tag ref={ref} id={id} className={className} aria-label={plain}>
      {words.map((w, wi) => (
        <span key={wi}>
          <span className={`inline-block whitespace-nowrap ${w.className ?? ''}`}>
            {w.word.split('').map((char, ci) => {
              const index = order++;
              if (intro) {
                return (
                  <motion.span
                    key={ci}
                    aria-hidden="true"
                    className="inline-block"
                    style={{ whiteSpace: 'pre' }}
                    initial={{ opacity: 0, filter: 'blur(12px)' }}
                    animate={{ opacity: 1, filter: 'blur(0px)', ...SHARP_END }}
                    transition={{ duration: 0.9, delay: introDelay + index * introStep, ease: EASE_OUT_EXPO }}
                  >
                    {char}
                  </motion.span>
                );
              }
              const start = total > 1 ? (index / (total - 1)) * (1 - windowLen) : 0;
              return (
                <SmokeLetter key={ci} progress={scrollYProgress} range={[start, start + windowLen]}>
                  {char}
                </SmokeLetter>
              );
            })}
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

/** Block-level smoke reveal for paragraphs, rows and media. */
export function SmokeReveal({ children, className = '', motionEnabled, offset = BLOCK_OFFSET }: SmokeRevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset });
  const opacity = useTransform(scrollYProgress, [0, 1], [0, 1]);
  const blur = useTransform(scrollYProgress, [0, 1], [12, 0]);
  const filter = useBlurFilter(blur, opacity);

  if (!motionEnabled) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div ref={ref} className={className} style={{ opacity, filter }}>
      {children}
    </motion.div>
  );
}
