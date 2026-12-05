import { Droplets, Menu, Moon, Sparkles, Sun, X } from 'lucide-react';
import { AnimatePresence, motion, useScroll, useSpring } from 'motion/react';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import type { Page } from '../router';
import { originFromEvent, usePageTransition, type TransitionOrigin } from './PageTransition';
import { RollingText } from './RollingText';

interface HeaderProps {
  brandName: string;
  darkMode: boolean;
  motionEnabled: boolean;
  onToggleDarkMode: () => void;
  onToggleMotion: () => void;
  inkEnabled: boolean;
  /** Only passed on touch devices, where the background switch is offered. */
  onToggleInk?: () => void;
  currentPage: Page;
  onNavigate: (page: Page) => void;
}

/** Page links only: the navbar never points at sections. */
export const NAV_LINKS: { label: string; page: Page; href: string }[] = [
  { label: 'About', page: 'about', href: '/about' },
  { label: 'Projects', page: 'projects', href: '/projects' },
  { label: 'Certificates', page: 'certificates', href: '/certificates' },
];

const nextFrame = () =>
  new Promise<void>((resolve) => {
    const timer = window.setTimeout(resolve, 100);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      window.clearTimeout(timer);
      resolve();
    }));
  });

const EASE_IN_OUT = [0.76, 0, 0.24, 1] as const;
const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;

function menuRadius(origin: TransitionOrigin) {
  if (typeof window === 'undefined') return 2000;
  return Math.hypot(Math.max(origin.x, window.innerWidth - origin.x), Math.max(origin.y, window.innerHeight - origin.y)) + 40;
}

export function Header({ brandName, darkMode, motionEnabled, onToggleDarkMode, onToggleMotion, inkEnabled, onToggleInk, currentPage, onNavigate }: HeaderProps) {
  const [pastHero, setPastHero] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuOrigin, setMenuOrigin] = useState<TransitionOrigin>({ x: 0, y: 0 });
  const floatingRef = useRef<HTMLButtonElement | null>(null);
  const transitionTo = usePageTransition();

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 180, damping: 28, restDelta: 0.001 });

  useEffect(() => {
    // The floating menu appears only once the hero has fully left the screen.
    const hero = document.getElementById('top');
    if (!hero || typeof IntersectionObserver === 'undefined') {
      setPastHero(false);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        setPastHero(!entry.isIntersecting && entry.boundingClientRect.bottom <= 0);
      },
      { threshold: 0 },
    );
    io.observe(hero);
    return () => io.disconnect();
  }, [currentPage]);

  useEffect(() => {
    if (!menuOpen) return;
    const previousOverflow = document.body.style.overflow;
    const previousPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.body.style.paddingRight = previousPaddingRight;
      window.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  const toggleMenu = (event: MouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setMenuOrigin({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
    setMenuOpen((prev) => !prev);
  };

  // The wave covers the screen, the next page renders underneath, then the wave recedes.
  const goTo = (event: MouseEvent<HTMLAnchorElement>, page: Page, fromMenu: boolean) => {
    event.preventDefault();
    const origin = originFromEvent(event);
    void transitionTo(
      origin,
      async () => {
        setMenuOpen(false);
        onNavigate(page);
        await nextFrame();
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      },
    );
  };

  const radius = menuRadius(menuOrigin);
  const circleAt = `at ${menuOrigin.x}px ${menuOrigin.y}px`;

  return (
    <>
      {/* Scroll-linked reading progress hairline (inverts over ink) */}
      <motion.div
        aria-hidden="true"
        style={{ scaleX: smoothProgress }}
        className="pointer-events-none fixed left-0 right-0 top-0 z-50 h-[2px] origin-left bg-white mix-blend-difference"
      />

      {/* Borderless hero navbar: wordmark + page links + menu, inverting over the ink */}
      <header
        data-testid="hero-navbar"
        data-past-hero={pastHero ? 'true' : 'false'}
        className={`relative z-30 select-none mix-blend-difference text-white transition-all duration-300 ease-out ${
          pastHero ? 'pointer-events-none -translate-y-3 opacity-0' : 'translate-y-0 opacity-100'
        }`}
      >
        {/* Wordmark · page links in the centre · theme then motion on the right. No burger while the hero is on screen
            (phones keep one, because the links do not fit there). */}
        <div className="mx-auto grid h-24 max-w-[1200px] grid-cols-[1fr_auto] items-center gap-8 px-6 md:grid-cols-[1fr_auto_1fr] lg:px-8">
          <a href="/" onClick={(event) => goTo(event, 'home', false)} className="group shrink-0 justify-self-start whitespace-nowrap font-wide-black text-[21px] font-black tracking-[-0.02em] text-white">
            <RollingText text={brandName} hoverClassName="italic font-wide-black text-white" />
          </a>

          <nav aria-label="Primary" className="hidden items-center gap-10 text-sm font-bold text-white md:flex">
            {NAV_LINKS.map((link) => (
              <a
                key={link.page}
                href={link.href}
                aria-current={currentPage === link.page ? 'page' : undefined}
                onClick={(event) => goTo(event, link.page, false)}
                className="group editorial-link inline-flex shrink-0 items-center whitespace-nowrap py-1 text-white"
              >
                <RollingText text={link.label} hoverClassName="italic" />
              </a>
            ))}
          </nav>

          <div className="flex items-center justify-self-end gap-6 text-xs font-extrabold text-white">
            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-pressed={darkMode}
              className="group hidden min-h-[40px] items-center gap-1.5 whitespace-nowrap md:inline-flex"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5" aria-hidden="true" /> : <Moon className="h-3.5 w-3.5" aria-hidden="true" />}
              <RollingText text={darkMode ? 'Light Paper' : 'Dark Ink'} />
            </button>
            <button
              type="button"
              onClick={onToggleMotion}
              aria-pressed={motionEnabled}
              className="group hidden min-h-[40px] items-center gap-1.5 whitespace-nowrap md:inline-flex"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <RollingText text={`Motion: ${motionEnabled ? 'On' : 'Off'}`} />
            </button>

            <button
              type="button"
              onClick={toggleMenu}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              aria-controls="expanded-nav"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-white bg-transparent text-white transition-colors duration-200 hover:bg-white hover:text-black md:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Floating menu button after the hero (and the close button while the menu is open) */}
      <AnimatePresence>
        {(pastHero || menuOpen) && (
          <motion.button
            ref={floatingRef}
            key="floating-burger"
            type="button"
            data-testid="floating-burger"
            initial={motionEnabled ? { opacity: 0, scale: 0.85, filter: 'blur(6px)' } : false}
            animate={{ opacity: 1, scale: 1, filter: 'blur(0px)', transitionEnd: { filter: 'none' } }}
            exit={motionEnabled ? { opacity: 0, scale: 0.85, filter: 'blur(6px)' } : undefined}
            transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
            onClick={toggleMenu}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            aria-controls="expanded-nav"
            className={`fixed right-5 top-5 z-50 inline-flex h-12 w-12 items-center justify-center rounded-full shadow-lg transition-[background-color,color,transform] duration-300 hover:scale-105 sm:right-7 sm:top-6 ${
              menuOpen
                ? 'bg-[#F5F5F5] text-[#0A0A0A] dark:bg-[#0A0A0A] dark:text-[#F5F5F5]'
                : 'bg-[#111111] text-[#F4F2EC] dark:bg-[#F2F0EA] dark:text-[#09090B]'
            }`}
          >
            {menuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </motion.button>
        )}
      </AnimatePresence>

      {/* Full-screen menu: an ink circle stretches out of the button, links condense out of the smoke */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            key="expanded-nav"
            id="expanded-nav"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            initial={motionEnabled ? { clipPath: `circle(0px ${circleAt})` } : false}
            animate={{ clipPath: `circle(${radius}px ${circleAt})` }}
            exit={motionEnabled ? { clipPath: `circle(0px ${circleAt})`, transition: { duration: 0.55, ease: EASE_IN_OUT, delay: 0.1 } } : undefined}
            transition={{ duration: 0.8, ease: EASE_IN_OUT }}
            className="fixed inset-0 z-40 flex flex-col bg-[#0A0A0A] text-[#F5F5F5] dark:bg-[#F5F5F5] dark:text-[#0A0A0A]"
          >
            <div className="mx-auto flex h-24 w-full max-w-[1200px] items-center px-6 lg:px-8">
              <a
                href="/"
                onClick={(event) => goTo(event, 'home', true)}
                className="group whitespace-nowrap font-wide-black text-[21px] font-black tracking-[-0.02em]"
              >
                <RollingText text={brandName} hoverClassName="italic font-wide-black" />
              </a>
            </div>

            <nav aria-label="Expanded navigation" className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col justify-center px-6 lg:px-8">
              <ul className="flex flex-col gap-2">
                {NAV_LINKS.map((link, index) => (
                  <motion.li
                    key={link.page}
                    initial={motionEnabled ? { opacity: 0, filter: 'blur(18px)', x: 48 } : false}
                    animate={{ opacity: 1, filter: 'blur(0px)', x: 0, transitionEnd: { filter: 'none' } }}
                    exit={motionEnabled ? { opacity: 0, filter: 'blur(14px)', transition: { duration: 0.25 } } : undefined}
                    transition={{ duration: 0.9, delay: 0.28 + index * 0.08, ease: EASE_OUT_EXPO }}
                  >
                    <a
                      href={link.href}
                      aria-current={currentPage === link.page ? 'page' : undefined}
                      onClick={(event) => goTo(event, link.page, true)}
                      className="group inline-flex items-baseline gap-5"
                    >
                      <span className="font-mono text-xs tabular-nums opacity-60">{String(index + 1).padStart(2, '0')}</span>
                      <span className="font-wide-black text-[clamp(3rem,9vw,7.5rem)] font-black leading-[1.05] tracking-[-0.03em]">
                        <RollingText text={link.label} hoverClassName="italic" />
                      </span>
                    </a>
                  </motion.li>
                ))}
              </ul>
            </nav>

            <motion.div
              initial={motionEnabled ? { opacity: 0, filter: 'blur(10px)' } : false}
              animate={{ opacity: 1, filter: 'blur(0px)', transitionEnd: { filter: 'none' } }}
              exit={motionEnabled ? { opacity: 0, transition: { duration: 0.2 } } : undefined}
              transition={{ duration: 0.8, delay: 0.55, ease: EASE_OUT_EXPO }}
              className="mx-auto flex w-full max-w-[1200px] flex-wrap items-center gap-6 px-6 pb-9 text-xs font-bold lg:px-8"
            >
              <button
                type="button"
                onClick={onToggleDarkMode}
                aria-pressed={darkMode}
                className="group inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap opacity-80 transition-opacity hover:opacity-100"
              >
                {darkMode ? <Sun className="h-3.5 w-3.5" aria-hidden="true" /> : <Moon className="h-3.5 w-3.5" aria-hidden="true" />}
                <RollingText text={darkMode ? 'Light Paper' : 'Dark Ink'} />
              </button>
              <button
                type="button"
                onClick={onToggleMotion}
                aria-pressed={motionEnabled}
                className="group inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap opacity-80 transition-opacity hover:opacity-100"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <RollingText text={`Motion: ${motionEnabled ? 'On' : 'Off'}`} />
              </button>
              {onToggleInk && (
                <button
                  type="button"
                  onClick={onToggleInk}
                  aria-pressed={inkEnabled}
                  className="group inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap opacity-80 transition-opacity hover:opacity-100"
                >
                  <Droplets className="h-3.5 w-3.5" aria-hidden="true" />
                  <RollingText text={`Background: ${inkEnabled ? 'On' : 'Off'}`} />
                </button>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
