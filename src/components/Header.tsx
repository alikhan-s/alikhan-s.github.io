import { ArrowUpRight, Droplets, FileText, Menu, Moon, Sparkles, Sun, X } from 'lucide-react';
import { AnimatePresence, motion, useScroll, useSpring } from 'motion/react';
import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import type { SectionId } from '../router';
import { useDialogFocus } from '../utils/focusTrap';
import { RollingText } from './RollingText';

interface HeaderProps {
  brandName: string;
  resumeUrl?: string;
  darkMode: boolean;
  motionEnabled: boolean;
  onToggleDarkMode: () => void;
  onToggleMotion: () => void;
  inkEnabled: boolean;
  /** Only passed on touch devices, where the background switch is offered. */
  onToggleInk?: () => void;
  isNotFound?: boolean;
  onNavigateSection: (section?: SectionId) => void;
}

export const NAV_LINKS: { label: string; section: SectionId; href: string }[] = [
  { label: 'Projects', section: 'projects', href: '/#projects' },
  { label: 'About', section: 'about', href: '/#about' },
  { label: 'Certificates', section: 'certificates', href: '/#certificates' },
  { label: 'Contact', section: 'connect', href: '/#connect' },
];

const EASE_IN_OUT = [0.76, 0, 0.24, 1] as const;
const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;

interface MenuOrigin {
  x: number;
  y: number;
}

function menuRadius(origin: MenuOrigin) {
  if (typeof window === 'undefined') return 2000;
  return (
    Math.hypot(
      Math.max(origin.x, window.innerWidth - origin.x),
      Math.max(origin.y, window.innerHeight - origin.y),
    ) + 40
  );
}

export function Header({
  brandName,
  resumeUrl,
  darkMode,
  motionEnabled,
  onToggleDarkMode,
  onToggleMotion,
  inkEnabled,
  onToggleInk,
  isNotFound = false,
  onNavigateSection,
}: HeaderProps) {
  const [pastHero, setPastHero] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuOrigin, setMenuOrigin] = useState<MenuOrigin>({ x: 0, y: 0 });
  const expandedNavRef = useRef<HTMLDialogElement | null>(null);

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 180, damping: 28, restDelta: 0.001 });

  useDialogFocus(menuOpen, expandedNavRef);

  useEffect(() => {
    const hero = document.getElementById('top');
    if (!hero || isNotFound || typeof IntersectionObserver === 'undefined') {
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
  }, [isNotFound]);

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

  const toggleMenu = (event: ReactMouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setMenuOrigin({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
    setMenuOpen((prev) => !prev);
  };

  const handleNavClick = (event: ReactMouseEvent<HTMLAnchorElement>, section?: SectionId) => {
    event.preventDefault();
    setMenuOpen(false);
    onNavigateSection(section);
  };

  const radius = menuRadius(menuOrigin);
  const circleAt = `at ${menuOrigin.x}px ${menuOrigin.y}px`;

  return (
    <>
      {/* Scroll-linked reading progress hairline */}
      <motion.div
        aria-hidden="true"
        style={{ scaleX: smoothProgress }}
        className="pointer-events-none fixed left-0 right-0 top-0 z-50 h-[2px] origin-left bg-[#0A0A0A] dark:bg-[#F5F5F5]"
      />

      {/* High-contrast translucent paper navbar */}
      <header
        data-testid="hero-navbar"
        data-past-hero={pastHero ? 'true' : 'false'}
        className={`relative z-30 border-b border-[#0A0A0A]/8 bg-[#FBFBFB]/80 text-[#0A0A0A] backdrop-blur-md transition-all duration-300 ease-out select-none dark:border-[#F5F5F5]/10 dark:bg-[#050505]/80 dark:text-[#F5F5F5] ${
          pastHero ? 'pointer-events-none -translate-y-3 opacity-0' : 'translate-y-0 opacity-100'
        }`}
      >
        <div className="mx-auto grid h-20 max-w-[1200px] grid-cols-[1fr_auto] items-center gap-6 px-6 md:grid-cols-[1fr_auto_1fr] lg:px-8">
          <a
            href="/"
            onClick={(event) => handleNavClick(event)}
            className="group shrink-0 justify-self-start whitespace-nowrap font-wide-black text-[20px] font-black tracking-[-0.02em]"
          >
            <RollingText text={brandName} hoverClassName="italic font-wide-black" />
          </a>

          <nav aria-label="Primary" className="hidden items-center gap-8 text-sm font-bold md:flex">
            {NAV_LINKS.map((link) => (
              <a
                key={link.section}
                href={link.href}
                onClick={(event) => handleNavClick(event, link.section)}
                className="group editorial-link inline-flex shrink-0 items-center whitespace-nowrap py-1"
              >
                <RollingText text={link.label} hoverClassName="italic" />
              </a>
            ))}
          </nav>

          <div className="flex items-center justify-self-end gap-5 text-xs font-extrabold">
            {resumeUrl && (
              <a
                href={resumeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group hidden min-h-[36px] items-center gap-1 whitespace-nowrap rounded-full border border-[#0A0A0A]/25 px-3.5 py-1.5 transition-colors hover:border-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-[#FBFBFB] dark:border-[#F5F5F5]/25 dark:hover:border-[#F5F5F5] dark:hover:bg-[#F5F5F5] dark:hover:text-[#050505] md:inline-flex"
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Resume</span>
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-pressed={darkMode}
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              className="group hidden min-h-[40px] items-center gap-1.5 whitespace-nowrap md:inline-flex"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5" aria-hidden="true" /> : <Moon className="h-3.5 w-3.5" aria-hidden="true" />}
              <RollingText text={darkMode ? 'Light' : 'Dark'} />
            </button>
            <button
              type="button"
              onClick={onToggleMotion}
              aria-pressed={motionEnabled}
              aria-label="Toggle animations"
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
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-[#0A0A0A]/30 bg-transparent transition-colors duration-200 hover:border-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-[#FBFBFB] dark:border-[#F5F5F5]/30 dark:hover:border-[#F5F5F5] dark:hover:bg-[#F5F5F5] dark:hover:text-[#050505] md:hidden"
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
            className="fixed right-5 top-5 z-50 inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#111111] text-[#F4F2EC] shadow-lg transition-[background-color,color,transform] duration-300 hover:scale-105 dark:bg-[#F2F0EA] dark:text-[#09090B] sm:right-7 sm:top-6"
          >
            {menuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </motion.button>
        )}
      </AnimatePresence>

      {/* Full-screen menu: circular clip-path expands from the button, links condense out of smoke */}
      <AnimatePresence>
        {menuOpen && (
          <motion.dialog
            ref={expandedNavRef}
            open
            key="expanded-nav"
            id="expanded-nav"
            aria-modal="true"
            aria-label="Navigation"
            tabIndex={-1}
            initial={motionEnabled ? { clipPath: `circle(0px ${circleAt})` } : false}
            animate={{ clipPath: `circle(${radius}px ${circleAt})` }}
            exit={
              motionEnabled
                ? {
                    clipPath: `circle(0px ${circleAt})`,
                    transition: { duration: 0.55, ease: EASE_IN_OUT, delay: 0.1 },
                  }
                : undefined
            }
            transition={{ duration: 0.8, ease: EASE_IN_OUT }}
            className="fixed inset-0 z-40 m-0 flex h-full max-h-none w-full max-w-none flex-col border-0 bg-[#FBFBFB] p-0 text-[#0A0A0A] dark:bg-[#050505] dark:text-[#F5F5F5]"
          >
            <div className="mx-auto flex h-20 w-full max-w-[1200px] items-center px-6 lg:px-8">
              <a
                href="/"
                data-autofocus="true"
                onClick={(event) => handleNavClick(event)}
                className="group whitespace-nowrap font-wide-black text-[20px] font-black tracking-[-0.02em]"
              >
                <RollingText text={brandName} hoverClassName="italic font-wide-black" />
              </a>
            </div>

            <nav aria-label="Expanded navigation" className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col justify-center px-6 lg:px-8">
              <ul className="flex flex-col gap-3">
                {NAV_LINKS.map((link, index) => (
                  <motion.li
                    key={link.section}
                    initial={motionEnabled ? { opacity: 0, filter: 'blur(18px)', x: 48 } : false}
                    animate={{ opacity: 1, filter: 'blur(0px)', x: 0, transitionEnd: { filter: 'none' } }}
                    exit={motionEnabled ? { opacity: 0, filter: 'blur(14px)', transition: { duration: 0.25 } } : undefined}
                    transition={{ duration: 0.9, delay: 0.28 + index * 0.08, ease: EASE_OUT_EXPO }}
                  >
                    <a
                      href={link.href}
                      onClick={(event) => handleNavClick(event, link.section)}
                      className="group inline-flex items-baseline gap-5"
                    >
                      <span className="font-mono text-xs tabular-nums opacity-60">{String(index + 1).padStart(2, '0')}</span>
                      <span className="font-wide-black text-[clamp(2.5rem,8vw,6rem)] font-black leading-[1.05] tracking-[-0.03em]">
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
              {resumeUrl && (
                <a
                  href={resumeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full border border-current/35 px-4 py-1.5 transition-opacity hover:opacity-80"
                >
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Resume (PDF)</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
              <button
                type="button"
                onClick={onToggleDarkMode}
                aria-pressed={darkMode}
                aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
                className="group inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap opacity-85 transition-opacity hover:opacity-100"
              >
                {darkMode ? <Sun className="h-3.5 w-3.5" aria-hidden="true" /> : <Moon className="h-3.5 w-3.5" aria-hidden="true" />}
                <RollingText text={darkMode ? 'Light' : 'Dark'} />
              </button>
              <button
                type="button"
                onClick={onToggleMotion}
                aria-pressed={motionEnabled}
                aria-label="Toggle animations"
                className="group inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap opacity-85 transition-opacity hover:opacity-100"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <RollingText text={`Motion: ${motionEnabled ? 'On' : 'Off'}`} />
              </button>
              {onToggleInk && (
                <button
                  type="button"
                  onClick={onToggleInk}
                  aria-pressed={inkEnabled}
                  className="group inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap opacity-85 transition-opacity hover:opacity-100"
                >
                  <Droplets className="h-3.5 w-3.5" aria-hidden="true" />
                  <RollingText text={`Background: ${inkEnabled ? 'On' : 'Off'}`} />
                </button>
              )}
            </motion.div>
          </motion.dialog>
        )}
      </AnimatePresence>
    </>
  );
}
