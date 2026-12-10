import { lazy, Suspense, useEffect, useState } from 'react';
import { AboutSection, CertificatesSection } from './components/AboutSection';
import { CaseStudyModal } from './components/CaseStudyModal';
import { ConnectSection } from './components/ConnectSection';
import { CustomCursor } from './components/CustomCursor';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { NotFoundPage } from './components/NotFoundPage';
import { ProjectsSection } from './components/ProjectsSection';
import { useAppRouter, type Route } from './router';
import {
  CAPABILITY_PILLARS,
  CERTIFICATES,
  EXPERIENCE_TIMELINE,
  MARQUEE_DISCIPLINES,
  PORTFOLIO_PROFILE,
  PORTFOLIO_PROJECTS,
} from './shared/portfolioData';
import { isTouchDevice } from './utils/device';

const InkTrayBackground = lazy(() => import('./components/InkTrayBackground'));
const DisciplineRibbon = lazy(() => import('./components/DisciplineRibbon'));

const THEME_KEY = 'pref-theme';
const MOTION_KEY = 'pref-motion';

function getInitialDarkMode(): boolean {
  if (typeof document === 'undefined') return false;
  return document.documentElement.classList.contains('dark');
}

function getInitialMotionEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const saved = localStorage.getItem(MOTION_KEY);
    if (saved === 'on') return true;
    if (saved === 'off') return false;
  } catch {
    // Ignore storage restriction.
  }
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  return !isTouchDevice() && !reduced;
}

function DisciplineRibbonFallback({ disciplines }: { disciplines: string[] }) {
  return (
    <section
      aria-label="Technologies and tools"
      className="relative z-10 border-y border-[#111111]/10 bg-[#ECE9E0]/92 py-7 dark:border-[#F2F0EA]/10 dark:bg-[#0D0D11]/92 sm:py-9"
    >
      <ul className="mx-auto flex max-w-[1200px] flex-wrap justify-center gap-2.5 px-6 lg:px-8">
        {disciplines.map((tech) => (
          <li
            key={tech}
            className="rounded-full border border-[#111111]/12 bg-[#FBFBFB]/75 px-4 py-2 font-mono text-xs font-medium text-[#1F1F1F] dark:border-[#F2F0EA]/14 dark:bg-[#141418]/75 dark:text-[#E6E6E6]"
          >
            {tech}
          </li>
        ))}
      </ul>
    </section>
  );
}

interface AppProps {
  initialRoute?: Route;
}

export default function App({ initialRoute }: AppProps) {
  const [darkMode, setDarkMode] = useState<boolean>(getInitialDarkMode);
  const [motionEnabled, setMotionEnabled] = useState<boolean>(getInitialMotionEnabled);
  const [touchDevice] = useState<boolean>(isTouchDevice);
  const [inkEnabled, setInkEnabled] = useState<boolean>(true);
  const [bgReady, setBgReady] = useState<boolean>(false);

  const { route, openProject, closeProject, goHome } = useAppRouter(initialRoute);

  const selectedProject =
    route.kind === 'project'
      ? PORTFOLIO_PROJECTS.find((p) => p.slug === route.slug) ?? null
      : null;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', darkMode ? '#050505' : '#FBFBFB');
    }
  }, [darkMode]);

  // Defer WebGL ink background initialization until after first paint.
  useEffect(() => {
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 250));
    const cancel = window.cancelIdleCallback ?? window.clearTimeout;
    const id = idle(() => setBgReady(true));
    return () => cancel(id);
  }, []);

  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(THEME_KEY, next ? 'dark' : 'light');
      } catch {
        // Ignore storage failure.
      }
      return next;
    });
  };

  const toggleMotion = () => {
    setMotionEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(MOTION_KEY, next ? 'on' : 'off');
      } catch {
        // Ignore storage failure.
      }
      return next;
    });
  };

  const toggleInk = touchDevice ? () => setInkEnabled((prev) => !prev) : undefined;

  const handleDiscuss = () => {
    closeProject();
    window.setTimeout(() => {
      goHome('connect', motionEnabled ? 'smooth' : 'auto');
    }, 60);
  };

  const isNotFound = route.kind === 'not-found';

  return (
    <div className="relative min-h-screen text-[#0A0A0A] transition-colors duration-200 dark:text-[#F5F5F5]">
      {bgReady && (
        <Suspense fallback={null}>
          <InkTrayBackground
            darkMode={darkMode}
            motionEnabled={motionEnabled}
            page={route.kind}
            enabled={inkEnabled}
          />
        </Suspense>
      )}

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-[#0A0A0A] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-white dark:focus:bg-[#F5F5F5] dark:focus:text-[#0A0A0A]"
      >
        Skip to content
      </a>

      <CustomCursor enabled={motionEnabled} />

      <Header
        brandName={PORTFOLIO_PROFILE.name}
        resumeUrl={PORTFOLIO_PROFILE.resumeUrl}
        darkMode={darkMode}
        motionEnabled={motionEnabled}
        onToggleDarkMode={toggleDarkMode}
        onToggleMotion={toggleMotion}
        inkEnabled={inkEnabled}
        onToggleInk={toggleInk}
        isNotFound={isNotFound}
        onNavigateSection={(section) => goHome(section, motionEnabled ? 'smooth' : 'auto')}
      />

      <main id="main-content">
        {route.kind === 'not-found' ? (
          <NotFoundPage
            path={route.path}
            onGoHome={() => goHome(undefined, motionEnabled ? 'smooth' : 'auto')}
          />
        ) : (
          <>
            <HeroSection profile={PORTFOLIO_PROFILE} motionEnabled={motionEnabled} />

            <ProjectsSection
              projects={PORTFOLIO_PROJECTS}
              motionEnabled={motionEnabled}
              onSelectCaseStudy={(project) => openProject(project.slug)}
            />

            <Suspense fallback={<DisciplineRibbonFallback disciplines={MARQUEE_DISCIPLINES} />}>
              <DisciplineRibbon disciplines={MARQUEE_DISCIPLINES} motionEnabled={motionEnabled} />
            </Suspense>

            <AboutSection
              capabilities={CAPABILITY_PILLARS}
              profile={PORTFOLIO_PROFILE}
              experience={EXPERIENCE_TIMELINE}
              motionEnabled={motionEnabled}
            />

            <CertificatesSection certificates={CERTIFICATES} motionEnabled={motionEnabled} />
          </>
        )}

        <ConnectSection
          profile={PORTFOLIO_PROFILE}
          motionEnabled={motionEnabled}
          inkEnabled={inkEnabled}
          onToggleInk={toggleInk}
        />
      </main>

      <CaseStudyModal
        project={selectedProject}
        onClose={closeProject}
        onDiscuss={handleDiscuss}
        motionEnabled={motionEnabled}
      />
    </div>
  );
}
