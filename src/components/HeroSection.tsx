import { AnimatePresence, motion, useScroll, useTransform } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { PortfolioProfile } from '../shared/portfolioData';
import { scrollToSection } from './PageTransition';
import { holdRange, SmokeText } from './SmokeReveal';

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
  shown: { opacity: 1, filter: 'blur(0px)', scale: 1, transition: { duration: 0.7, ease: EASE_OUT_EXPO }, transitionEnd: { filter: 'none' } },
};

/** Current professions dissolve into smoke letter by letter and the next one condenses in their place. */
function RoleRotator({ roles, motionEnabled }: { roles: string[]; motionEnabled: boolean }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!motionEnabled || roles.length < 2) return;
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % roles.length), 3000);
    return () => window.clearInterval(timer);
  }, [motionEnabled, roles.length]);

  if (!motionEnabled) {
    return <span className="whitespace-nowrap">{roles[0]}</span>;
  }

  const role = roles[index] ?? '';

  return (
    <span className="relative inline-grid align-bottom">
      <span className="sr-only">{roles.join(', ')}</span>
      {/* Every role, split into letters exactly like the animated one, reserves its width in the same
          cell, so the slot is as wide as the widest rendering and the Future button never shifts. */}
      {roles.map((r) => (
        <span key={r} aria-hidden="true" className="invisible col-start-1 row-start-1 whitespace-nowrap">
          {r.split('').map((char, i) => (
            <span key={i} className="inline-block" style={{ whiteSpace: 'pre' }}>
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
            <motion.span key={`${char}-${i}`} variants={letterVariants} className="inline-block" style={{ whiteSpace: 'pre' }}>
              {char}
            </motion.span>
          ))}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** "Future" area: hover, focus or tap reveals the direction I'm growing into. */
function FutureRole({ role }: { role: string }) {
  const [open, setOpen] = useState(false);

  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={`Future direction: ${role}`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      onClick={() => setOpen((value) => !value)}
      className="relative inline-flex min-h-[34px] items-center rounded-full border-[1.5px] border-white px-3.5 before:absolute before:inset-x-0 before:-inset-y-[15px] before:content-[''] text-xs font-extrabold text-white"
    >
      <span>Future</span>
      <motion.span
        aria-hidden="true"
        initial={false}
        animate={open ? { width: 'auto', opacity: 1, filter: 'blur(0px)' } : { width: 0, opacity: 0, filter: 'blur(8px)' }}
        transition={{ duration: 0.5, ease: EASE_OUT_EXPO }}
        className="overflow-hidden whitespace-nowrap"
      >
        <span className="pl-2">{role}</span>
      </motion.span>
    </button>
  );
}

export function HeroSection({ profile, motionEnabled }: HeroSectionProps) {
  const heroRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ['start start', 'end start'] });
  const headlineY = useTransform(scrollYProgress, [0, 1], [0, -84]);
  const headlineOpacity = useTransform(scrollYProgress, ...holdRange([0, 0.85], [1, 0.14]));
  const cueOpacity = useTransform(scrollYProgress, ...holdRange([0, 0.4], [1, 0]));

  return (
    <section
      id="top"
      ref={heroRef}
      className="relative z-10 flex min-h-[calc(100svh-6rem)] select-none flex-col justify-between text-white mix-blend-difference"
    >
      <div className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col justify-center px-6 py-16 lg:px-8">
        <motion.div style={motionEnabled ? { y: headlineY, opacity: headlineOpacity } : undefined} className="max-w-4xl">
          <motion.div
            initial={motionEnabled ? { opacity: 0, filter: 'blur(10px)' } : false}
            animate={{ opacity: 1, filter: 'blur(0px)', transitionEnd: { filter: 'none' } }}
            transition={{ duration: 0.9, ease: EASE_OUT_EXPO }}
            className="flex flex-wrap items-center gap-x-4 gap-y-3 text-sm font-extrabold tracking-wide text-white sm:text-base"
          >
            <RoleRotator roles={profile.roles} motionEnabled={motionEnabled} />
            {profile.futureRole && <FutureRole role={profile.futureRole} />}
          </motion.div>

          <SmokeText
            as="h1"
            intro
            introDelay={0.15}
            motionEnabled={motionEnabled}
            className="mt-6 font-wide-black text-[clamp(2.85rem,5.9vw,5.45rem)] font-black leading-[0.96] tracking-[-0.03em] text-white"
            text={[
              { text: 'Resilient' },
              { text: 'Java', className: 'font-fraunces-accent italic tracking-[-0.035em]' },
              { text: 'systems' },
              { text: '&', className: 'font-fraunces-accent tracking-[-0.035em]' },
              { text: 'fullstack' },
              { text: 'products.', className: 'font-fraunces-accent italic tracking-[-0.035em]' },
            ]}
          />
        </motion.div>
      </div>

      {/* Quiet scroll cue */}
      <motion.div
        style={motionEnabled ? { opacity: cueOpacity } : undefined}
        className="mx-auto flex w-full max-w-[1200px] items-end justify-between gap-4 px-6 pb-9 lg:px-8"
      >
        <button
          type="button"
          onClick={() => scrollToSection('projects', 'smooth')}
          className="group inline-flex min-h-[40px] items-center gap-3 text-xs font-extrabold text-white"
        >
          <span className="relative block h-10 w-px overflow-hidden bg-white/30" aria-hidden="true">
            <span className="scroll-cue-line absolute inset-x-0 top-0 h-1/2 bg-white" />
          </span>
          <span className="font-mono tracking-[0.2em] uppercase">Scroll</span>
        </button>
        <span className="hidden text-xs font-bold text-white/80 sm:inline">Click anywhere to drop ink</span>
      </motion.div>
    </section>
  );
}
