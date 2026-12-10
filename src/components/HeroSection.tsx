import { ArrowUpRight, FileText } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { scrollToSection } from '../router';
import type { PortfolioProfile } from '../shared/portfolioData';
import { subscribeScrollProgress } from '../utils/scrollProgress';
import { RollingText } from './RollingText';

interface HeroSectionProps {
  profile: PortfolioProfile;
  motionEnabled: boolean;
}

const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;

const roleVariants = {
  hidden: { transition: { staggerChildren: 0.018, staggerDirection: -1 } },
  shown: { transition: { staggerChildren: 0.028, delayChildren: 0.18 } },
};

const letterVariants = {
  hidden: { opacity: 0, filter: 'blur(12px)', scale: 1.25, transition: { duration: 0.45, ease: EASE_OUT_EXPO } },
  shown: {
    opacity: 1,
    filter: 'blur(0px)',
    scale: 1,
    transition: { duration: 0.7, ease: EASE_OUT_EXPO },
    transitionEnd: { filter: 'none' },
  },
};

/** Current professions dissolve into smoke letter by letter and the next one condenses in their place. */
function RoleRotator({ roles, motionEnabled, active }: { roles: string[]; motionEnabled: boolean; active: boolean }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!active || !motionEnabled || roles.length < 2) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) {
        setIndex((value) => (value + 1) % roles.length);
      }
    }, 3000);
    return () => window.clearInterval(timer);
  }, [active, motionEnabled, roles.length]);

  if (!motionEnabled || roles.length < 2) {
    return <span className="whitespace-nowrap">{roles[0]}</span>;
  }

  const role = roles[index] ?? roles[0] ?? '';

  return (
    <span className="relative inline-grid align-bottom">
      <span className="sr-only">{roles.join(', ')}</span>
      {/* Every role, split into letters exactly like the animated one, reserves its width in the same
          cell, so the slot is as wide as the widest rendering and the Future button never shifts. */}
      {roles.map((r) => (
        <span key={r} aria-hidden="true" className="invisible col-start-1 row-start-1 whitespace-nowrap">
          {r.split('').map((char, i) => (
            <span key={`${r}-${i}`} className="inline-block" style={{ whiteSpace: 'pre' }}>
              {char}
            </span>
          ))}
        </span>
      ))}
      <AnimatePresence initial={false}>
        <motion.span
          key={role}
          aria-hidden="true"
          variants={roleVariants}
          initial="hidden"
          animate="shown"
          exit="hidden"
          className="col-start-1 row-start-1 whitespace-nowrap"
        >
          {role.split('').map((char, i) => (
            <motion.span
              key={`${role}-${i}`}
              variants={letterVariants}
              className="inline-block"
              style={{ whiteSpace: 'pre' }}
            >
              {char}
            </motion.span>
          ))}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** "Future" area: hover, focus or tap reveals the direction I'm growing into. */
function FutureRole({ role, motionEnabled }: { role: string; motionEnabled: boolean }) {
  const [open, setOpen] = useState(false);

  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={`Future direction: ${role}`}
      onPointerEnter={(event) => {
        if (event.pointerType !== 'touch') setOpen(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType !== 'touch') setOpen(false);
      }}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      onClick={() => setOpen((value) => !value)}
      className="relative inline-flex min-h-[34px] items-center rounded-full border-[1.5px] border-white px-3.5 text-xs font-extrabold text-white before:absolute before:inset-x-0 before:-inset-y-[15px] before:content-['']"
    >
      <span>Future</span>
      <motion.span
        aria-hidden="true"
        initial={false}
        animate={
          open
            ? { width: 'auto', opacity: 1, filter: 'blur(0px)', transitionEnd: { filter: 'none' } }
            : { width: 0, opacity: 0, filter: motionEnabled ? 'blur(8px)' : 'none' }
        }
        transition={{ duration: motionEnabled ? 0.4 : 0, ease: EASE_OUT_EXPO }}
        className="overflow-hidden whitespace-nowrap"
      >
        <span className="pl-2">{role}</span>
      </motion.span>
    </button>
  );
}

export function HeroSection({ profile, motionEnabled }: HeroSectionProps) {
  const heroRef = useRef<HTMLElement | null>(null);
  const roleRowRef = useRef<HTMLDivElement | null>(null);
  const h1Ref = useRef<HTMLHeadingElement | null>(null);
  const cueRef = useRef<HTMLDivElement | null>(null);
  const [heroVisible, setHeroVisible] = useState(true);

  useEffect(() => {
    const hero = heroRef.current;
    if (!hero || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      ([entry]) => setHeroVisible(entry.isIntersecting),
      { threshold: 0 },
    );
    io.observe(hero);
    return () => io.disconnect();
  }, []);

  useLayoutEffect(() => {
    const hero = heroRef.current;
    const roleRow = roleRowRef.current;
    const h1 = h1Ref.current;
    const cue = cueRef.current;
    if (!motionEnabled || !hero || !roleRow || !h1 || !cue) return;

    const apply = (p: number) => {
      const y = -56 * p;
      const hOpacity = p >= 0.85 ? 0.16 : 1 - (p / 0.85) * 0.84;
      const cOpacity = p >= 0.4 ? 0 : 1 - p / 0.4;
      const transform = p === 0 ? '' : `translate3d(0, ${y.toFixed(2)}px, 0)`;
      const opacity = hOpacity === 1 ? '' : hOpacity.toFixed(3);

      roleRow.style.transform = transform;
      roleRow.style.opacity = opacity;
      h1.style.transform = transform;
      h1.style.opacity = opacity;
      cue.style.opacity = cOpacity === 1 ? '' : cOpacity.toFixed(3);
    };

    const unsubscribe = subscribeScrollProgress(hero, ['start start', 'end start'], apply);
    return () => {
      unsubscribe();
      roleRow.style.transform = '';
      roleRow.style.opacity = '';
      h1.style.transform = '';
      h1.style.opacity = '';
      cue.style.opacity = '';
    };
  }, [motionEnabled]);

  const scrollBehavior: ScrollBehavior = motionEnabled ? 'smooth' : 'auto';

  return (
    <section
      id="top"
      ref={heroRef}
      className="relative flex min-h-[calc(100svh-5rem)] flex-col justify-between"
    >
      <div className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col justify-center px-6 py-14 lg:px-8">
        <div className="max-w-4xl">
          {/* Role rotator & expandable Future pill blending directly with the ink canvas */}
          <div ref={roleRowRef} className="select-none mix-blend-difference">
            <motion.div
              initial={motionEnabled ? { opacity: 0, filter: 'blur(10px)' } : false}
              animate={{ opacity: 1, filter: 'blur(0px)', transitionEnd: { filter: 'none' } }}
              transition={{ duration: 0.9, ease: EASE_OUT_EXPO }}
              className="flex flex-col items-start gap-y-2.5 text-sm font-extrabold tracking-wide text-white sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4 sm:text-base"
            >
              <RoleRotator roles={profile.roles} motionEnabled={motionEnabled} active={heroVisible} />
              {profile.futureRole && <FutureRole role={profile.futureRole} motionEnabled={motionEnabled} />}
            </motion.div>
          </div>

          {/* Display H1 blends directly with the sibling ink canvas & body (no ancestor stacking context) */}
          <h1
            ref={h1Ref}
            className="mt-6 font-wide-black text-[clamp(2.85rem,5.9vw,5.45rem)] font-black leading-[0.96] tracking-[-0.03em] text-white mix-blend-difference"
          >
            Resilient <span className="font-fraunces-accent italic tracking-[-0.035em]">Java</span> systems{' '}
            <span className="font-fraunces-accent tracking-[-0.035em]">&amp;</span> fullstack{' '}
            <span className="font-fraunces-accent italic tracking-[-0.035em]">products.</span>
          </h1>

          {/* Clear primary & secondary CTAs */}
          <div className="mt-9 flex flex-wrap items-center gap-3.5">
            <a
              href="/#connect"
              onClick={(event) => {
                event.preventDefault();
                scrollToSection('connect', scrollBehavior);
              }}
              className="group inline-flex min-h-[44px] items-center gap-2 rounded-full border-[1.5px] border-[#0A0A0A] bg-[#0A0A0A] px-6 py-2.5 text-sm font-semibold text-[#FBFBFB] transition-colors duration-200 hover:bg-[#FBFBFB] hover:text-[#0A0A0A] dark:border-[#F5F5F5] dark:bg-[#F5F5F5] dark:text-[#050505] dark:hover:bg-[#050505] dark:hover:text-[#F5F5F5]"
            >
              <RollingText text="Get in touch" />
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>

            <a
              href="/#projects"
              onClick={(event) => {
                event.preventDefault();
                scrollToSection('projects', scrollBehavior);
              }}
              className="group inline-flex min-h-[44px] items-center gap-2 rounded-full border-[1.5px] border-[#0A0A0A]/25 bg-[#FBFBFB]/88 px-6 py-2.5 text-sm font-semibold text-[#0A0A0A] backdrop-blur-md transition-colors duration-200 hover:border-[#0A0A0A] hover:bg-[#FBFBFB] dark:border-[#F5F5F5]/25 dark:bg-[#050505]/88 dark:text-[#F5F5F5] dark:hover:border-[#F5F5F5] dark:hover:bg-[#050505]"
            >
              <RollingText text="Selected work" />
            </a>

            {profile.resumeUrl ? (
              <a
                href={profile.resumeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#0A0A0A]/20 bg-[#FBFBFB]/85 px-5 py-2.5 text-sm font-medium text-[#0A0A0A] backdrop-blur-md transition-colors hover:border-[#0A0A0A] dark:border-[#F5F5F5]/20 dark:bg-[#050505]/85 dark:text-[#F5F5F5] dark:hover:border-[#F5F5F5]"
              >
                <FileText className="h-4 w-4" aria-hidden="true" />
                <span>Resume (PDF)</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            ) : (
              <a
                href={profile.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#0A0A0A]/20 bg-[#FBFBFB]/85 px-5 py-2.5 text-sm font-medium text-[#0A0A0A] backdrop-blur-md transition-colors hover:border-[#0A0A0A] dark:border-[#F5F5F5]/20 dark:bg-[#050505]/85 dark:text-[#F5F5F5] dark:hover:border-[#F5F5F5]"
              >
                <span>GitHub</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Readable scroll cue */}
      <div
        ref={cueRef}
        className="mx-auto flex w-full max-w-[1200px] items-end justify-between gap-4 px-6 pb-8 lg:px-8"
      >
        <button
          type="button"
          onClick={() => scrollToSection('projects', scrollBehavior)}
          className="group inline-flex min-h-[40px] items-center gap-3 rounded-full border border-[#0A0A0A]/10 bg-[#FBFBFB]/80 px-4 py-1.5 text-xs font-extrabold text-[#0A0A0A] backdrop-blur-md dark:border-[#F5F5F5]/15 dark:bg-[#050505]/80 dark:text-[#F5F5F5]"
        >
          <span className="relative block h-5 w-px overflow-hidden bg-[#0A0A0A]/25 dark:bg-[#F5F5F5]/30" aria-hidden="true">
            <span
              className="scroll-cue-line absolute inset-x-0 top-0 h-1/2 bg-[#0A0A0A] dark:bg-[#F5F5F5]"
              style={heroVisible && motionEnabled ? undefined : { animationPlayState: 'paused' }}
            />
          </span>
          <span className="font-mono tracking-[0.2em] uppercase">Scroll</span>
        </button>
      </div>
    </section>
  );
}
