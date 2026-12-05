import { ArrowUp, ArrowUpRight, Check, Copy, Droplets, Moon, Sparkles, Sun } from 'lucide-react';
import { motion, useInView, useMotionTemplate, useMotionValue, useSpring, useTransform, type MotionValue } from 'motion/react';
import { useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject } from 'react';
import type { PortfolioProfile } from '../shared/portfolioData';
import { RollingText } from './RollingText';
import { SmokeReveal } from './SmokeReveal';

interface ConnectSectionProps {
  profile: PortfolioProfile;
  darkMode: boolean;
  motionEnabled: boolean;
  onToggleDarkMode: () => void;
  onToggleMotion: () => void;
  inkEnabled: boolean;
  /** Only passed on touch devices, where the background switch is offered. */
  onToggleInk?: () => void;
}

const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;

/**
 * One letter of the finale heading. The outer span runs the intro (letters arrive left to right);
 * the inner span lifts with the pointer: the letter under the cursor rises highest and its
 * neighbours follow it down in order, like a bridge (after vandanar.design).
 */
function BridgeLetter({
  char,
  order,
  pointerX,
  shown,
}: {
  char: string;
  /** Position across the whole heading, for the left-to-right intro. */
  order: number;
  pointerX: MotionValue<number | null>;
  shown: boolean;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const target = useTransform(pointerX, (x) => {
    const el = ref.current;
    if (x === null || !el) return 0;
    const rect = el.getBoundingClientRect();
    const distance = (x - (rect.left + rect.width / 2)) / (rect.width * 1.35);
    return Math.exp(-distance * distance);
  });
  const lift = useSpring(target, { stiffness: 260, damping: 22, mass: 0.6 });
  const y = useMotionTemplate`${useTransform(lift, (v) => v * -0.2)}em`;

  return (
    <motion.span
      aria-hidden="true"
      className="inline-block"
      style={{ whiteSpace: 'pre' }}
      initial={{ opacity: 0, y: '0.35em', filter: 'blur(14px)' }}
      animate={shown ? { opacity: 1, y: '0em', filter: 'blur(0px)', transitionEnd: { filter: 'none' } } : undefined}
      transition={{ duration: 0.9, delay: order * 0.06, ease: EASE_OUT_EXPO }}
    >
      <motion.span ref={ref} className="pointer-events-none inline-block" style={{ y }}>
        {char}
      </motion.span>
    </motion.span>
  );
}

/** One line of the heading; the heading decides which line the pointer is on and feeds it `pointerX`. */
function BridgeWord({
  word,
  startOrder,
  shown,
  pointerX,
  lineRef,
  className = '',
}: {
  word: string;
  startOrder: number;
  shown: boolean;
  pointerX: MotionValue<number | null>;
  lineRef: RefObject<HTMLSpanElement | null>;
  className?: string;
}) {
  const chars = word.split('');
  return (
    <span ref={lineRef} className={`block w-fit ${className}`}>
      {chars.map((char, i) => (
        <BridgeLetter key={`${char}-${i}`} char={char} order={startOrder + i} pointerX={pointerX} shown={shown} />
      ))}
    </span>
  );
}

interface ChannelProps {
  label: string;
  value: string;
  href: string;
  external?: boolean;
  trailing?: ReactNode;
}

/**
 * A channel row: the whole ink-flooded row is the link. An extra control (Copy) sits beside the
 * link as a sibling layered on top, never nested inside it.
 */
function Channel({ label, value, href, external, trailing }: ChannelProps) {
  const ink =
    'text-[#0A0A0A] transition-colors duration-500 group-hover/channel:text-[#F4F2EC] group-focus-within/channel:text-[#F4F2EC] dark:text-[#F5F5F5] dark:group-hover/channel:text-[#09090B] dark:group-focus-within/channel:text-[#09090B]';

  return (
    <div className="group/channel relative overflow-hidden border-t border-[#111111]/10 last:border-b dark:border-[#F2F0EA]/10">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 origin-left scale-x-0 bg-[#111111] transition-transform duration-700 ease-[cubic-bezier(0.76,0,0.24,1)] group-hover/channel:scale-x-100 group-focus-within/channel:scale-x-100 dark:bg-[#F2F0EA]"
      />
      <a
        href={href}
        target={external ? '_blank' : undefined}
        rel={external ? 'noopener noreferrer' : undefined}
        className={`group relative flex flex-wrap items-center gap-x-4 gap-y-1 px-1 py-5 outline-offset-[-3px] sm:px-4 ${trailing ? 'pr-16 sm:pr-32' : ''} ${ink}`}
      >
        <span className="w-full shrink-0 font-mono text-xs opacity-60 sm:w-20">{label}</span>
        <span className="min-w-0 flex-1 truncate font-wide-black text-sm font-black tracking-[-0.02em] sm:text-2xl">
          <RollingText text={value} hoverClassName="italic" />
        </span>
        {external && <ArrowUpRight className="h-5 w-5 shrink-0" aria-hidden="true" />}
      </a>
      {trailing && (
        <div className={`absolute bottom-5 right-1 z-10 sm:bottom-auto sm:right-4 sm:top-1/2 sm:-translate-y-1/2 ${ink}`}>{trailing}</div>
      )}
    </div>
  );
}

export function ConnectSection({ profile, darkMode, motionEnabled, onToggleDarkMode, onToggleMotion, inkEnabled, onToggleInk }: ConnectSectionProps) {
  const ref = useRef<HTMLElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const headingShown = useInView(headingRef, { once: true, amount: 0.5 });
  const topLineRef = useRef<HTMLSpanElement | null>(null);
  const bottomLineRef = useRef<HTMLSpanElement | null>(null);
  const topPointerX = useMotionValue<number | null>(null);
  const bottomPointerX = useMotionValue<number | null>(null);

  /**
   * Only the line under the pointer reacts. Lines are told apart by their own untransformed
   * boxes, split at the seam between them, so hovering the lower half of "Let’s" never lifts
   * "Connect" (and lifted letters cannot steal the hover either).
   */
  const trackHeading = (event: ReactPointerEvent<HTMLHeadingElement>) => {
    const top = topLineRef.current?.getBoundingClientRect();
    const bottom = bottomLineRef.current?.getBoundingClientRect();
    if (!top || !bottom) return;
    const seam = (top.bottom + bottom.top) / 2;
    const onTop = event.clientY < seam;
    const line = onTop ? top : bottom;
    const insideX = event.clientX >= line.left && event.clientX <= line.right;
    topPointerX.set(onTop && insideX ? event.clientX : null);
    bottomPointerX.set(!onTop && insideX ? event.clientX : null);
  };
  const leaveHeading = () => {
    topPointerX.set(null);
    bottomPointerX.set(null);
  };
  const [copied, setCopied] = useState(false);

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const githubLabel = profile.githubUrl.replace(/^https?:\/\/(www\.)?/, '');
  const linkedinLabel = profile.linkedinUrl.replace(/^https?:\/\/(www\.)?/, '');

  return (
    <section
      id="connect"
      ref={ref}
      aria-labelledby="connect-heading"
      className="relative z-10 flex min-h-[100svh] flex-col bg-[#FBFBFB]/88 dark:bg-[#050505]/88"
    >
      <div className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col justify-center px-6 pt-24 pb-10 lg:px-8">
        <h2
          ref={headingRef}
          onPointerMove={motionEnabled ? trackHeading : undefined}
          onPointerLeave={motionEnabled ? leaveHeading : undefined}
          id="connect-heading"
          aria-label="Let’s Connect"
          className="font-wide-black text-[clamp(3.5rem,14vw,12.5rem)] font-black leading-[0.9] tracking-[-0.04em] text-[#0A0A0A] dark:text-[#F5F5F5]"
        >
          {motionEnabled ? (
            <>
              <BridgeWord word="Let’s" startOrder={0} shown={headingShown} pointerX={topPointerX} lineRef={topLineRef} />
              <BridgeWord word="Connect" startOrder={5} shown={headingShown} pointerX={bottomPointerX} lineRef={bottomLineRef} className="italic" />
            </>
          ) : (
            <>
              <span className="block">Let’s</span>
              <span className="block italic">Connect</span>
            </>
          )}
        </h2>

        <div className="mt-14 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
          <SmokeReveal motionEnabled={motionEnabled} className="lg:col-span-4">
            <p className="text-[15px] leading-relaxed text-[#4A4A47] dark:text-[#A9A8A3]">
              Open to Java developer roles in Astana: on-site, hybrid or remote.
            </p>
          </SmokeReveal>

          <SmokeReveal motionEnabled={motionEnabled} className="lg:col-span-8">
            <Channel
              label="Email"
              value={profile.email}
              href={`mailto:${profile.email}`}
              trailing={
                <button
                  type="button"
                  onClick={copyEmail}
                  aria-label="Copy email address"
                  className="group relative z-10 inline-flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center gap-1.5 rounded-full border border-current/30 px-2.5 py-1.5 sm:px-3.5 text-xs font-medium transition-colors hover:border-current"
                >
                  {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                  <span className="sr-only sm:not-sr-only sm:inline-block sm:min-w-[5.5ch] sm:text-center"><RollingText text={copied ? 'Copied' : 'Copy'} /></span>
                </button>
              }
            />
            <Channel label="GitHub" value={githubLabel} href={profile.githubUrl} external />
            <Channel label="LinkedIn" value={linkedinLabel} href={profile.linkedinUrl} external />
            {profile.telegramHandle && (
              <Channel
                label="Telegram"
                value={`@${profile.telegramHandle}`}
                href={`https://t.me/${profile.telegramHandle}`}
                external
              />
            )}
          </SmokeReveal>
        </div>
      </div>

      {/* Footer lives inside the finale */}
      <footer className="mx-auto flex w-full max-w-[1200px] flex-col items-start justify-between gap-4 border-t border-[#111111]/10 px-6 py-8 text-xs text-[#575754] dark:border-[#F2F0EA]/10 dark:text-[#9C9B95] sm:flex-row sm:items-center lg:px-8">
        <p>
          © {new Date().getFullYear()} {profile.name}, {profile.location}
        </p>
        <div className="flex flex-wrap items-center gap-6 font-medium text-[#111111] dark:text-[#F2F0EA]">
          <button type="button" onClick={onToggleDarkMode} aria-pressed={darkMode} className="group inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap">
            {darkMode ? <Sun className="h-3.5 w-3.5" aria-hidden="true" /> : <Moon className="h-3.5 w-3.5" aria-hidden="true" />}
            <RollingText text={darkMode ? 'Light Paper' : 'Dark Ink'} />
          </button>
          <button type="button" onClick={onToggleMotion} aria-pressed={motionEnabled} className="group inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <RollingText text={`Motion: ${motionEnabled ? 'On' : 'Off'}`} />
          </button>
          {onToggleInk && (
            <button type="button" onClick={onToggleInk} aria-pressed={inkEnabled} className="group inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap">
              <Droplets className="h-3.5 w-3.5" aria-hidden="true" />
              <RollingText text={`Background: ${inkEnabled ? 'On' : 'Off'}`} />
            </button>
          )}
          <a
            href="#top"
            onClick={(event) => {
              event.preventDefault();
              window.scrollTo({ top: 0, behavior: motionEnabled ? 'smooth' : 'auto' });
            }}
            className="group editorial-link inline-flex items-center gap-1.5"
          >
            <RollingText text="Back to top" />
            <ArrowUp className="h-3.5 w-3.5 transition-transform duration-300 ease-out group-hover:-translate-y-0.5" aria-hidden="true" />
          </a>
        </div>
      </footer>
    </section>
  );
}
