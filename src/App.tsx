import { useEffect, useState } from 'react';
import { AboutSection, CertificatesSection } from './components/AboutSection';
import { CaseStudyModal } from './components/CaseStudyModal';
import { ConnectSection } from './components/ConnectSection';
import { EmptyPage } from './components/EmptyPage';
import { CustomCursor } from './components/CustomCursor';
import { DisciplineRibbon } from './components/DisciplineRibbon';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { InkTrayBackground } from './components/InkTrayBackground';
import { PageTransitionProvider } from './components/PageTransition';
import { ProjectsSection } from './components/ProjectsSection';
import { usePageRouter } from './router';
import { isTouchDevice } from './utils/device';
import {
  CAPABILITY_PILLARS,
  CERTIFICATES,
  EXPERIENCE_TIMELINE,
  MARQUEE_DISCIPLINES,
  PORTFOLIO_PROFILE,
  PORTFOLIO_PROJECTS,
  type CapabilityPillar,
  type ExperienceItem,
  type PortfolioProfile,
  type PortfolioProject,
} from './shared/portfolioData';

interface PortfolioPayload {
  profile: PortfolioProfile;
  projects: PortfolioProject[];
  capabilities: CapabilityPillar[];
  experience: ExperienceItem[];
  disciplines: string[];
}

export default function App() {
  const [portfolio, setPortfolio] = useState<PortfolioPayload>({
    profile: PORTFOLIO_PROFILE,
    projects: PORTFOLIO_PROJECTS,
    capabilities: CAPABILITY_PILLARS,
    experience: EXPERIENCE_TIMELINE,
    disciplines: MARQUEE_DISCIPLINES,
  });
  // Phones and tablets start with motion off (the Motion toggle in the footer can turn it on).
  const [motionEnabled, setMotionEnabled] = useState(() => !isTouchDevice());
  const [darkMode, setDarkMode] = useState(false);
  const [selectedProject, setSelectedProject] = useState<PortfolioProject | null>(null);
  const { page, navigate } = usePageRouter();

  useEffect(() => {
    // The published site is static (GitHub Pages) and ships the same data; only the dev server has the API.
    if (!import.meta.env.DEV) return;
    const controller = new AbortController();

    fetch('/api/portfolio', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.profile && Array.isArray(data.projects)) {
          setPortfolio({
            profile: data.profile,
            projects: data.projects,
            capabilities: data.capabilities ?? CAPABILITY_PILLARS,
            experience: data.experience ?? EXPERIENCE_TIMELINE,
            disciplines: data.disciplines ?? MARQUEE_DISCIPLINES,
          });
        }
      })
      .catch(() => {
        // Keep initial deterministic seed data if request is aborted or offline
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const toggleDarkMode = () => setDarkMode((prev) => !prev);
  const toggleMotion = () => setMotionEnabled((prev) => !prev);
  // Phones and tablets get an extra switch that turns the ink background off entirely.
  const [touchDevice] = useState(isTouchDevice);
  const [inkEnabled, setInkEnabled] = useState(true);
  const toggleInk = touchDevice ? () => setInkEnabled((prev) => !prev) : undefined;

  const handleDiscuss = () => {
    setSelectedProject(null);
    window.setTimeout(() => {
      document.getElementById('connect')?.scrollIntoView({ behavior: motionEnabled ? 'smooth' : 'auto' });
    }, 50);
  };

  return (
    <PageTransitionProvider darkMode={darkMode} motionEnabled={motionEnabled}>
      <div className="relative min-h-screen text-[#0A0A0A] transition-colors duration-200 dark:text-[#F5F5F5]">
        <InkTrayBackground darkMode={darkMode} motionEnabled={motionEnabled} page={page} enabled={inkEnabled} />

        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-[#0A0A0A] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-white"
        >
          Skip to content
        </a>

        <CustomCursor enabled={motionEnabled} />

        <Header
          brandName={portfolio.profile.name}
          darkMode={darkMode}
          motionEnabled={motionEnabled}
          onToggleDarkMode={toggleDarkMode}
          onToggleMotion={toggleMotion}
          inkEnabled={inkEnabled}
          onToggleInk={toggleInk}
          currentPage={page}
          onNavigate={navigate}
        />

        <main id="main-content" key={page}>
          {page === 'home' && (
            <>
          <HeroSection profile={portfolio.profile} motionEnabled={motionEnabled} />

          <ProjectsSection
            projects={portfolio.projects}
            motionEnabled={motionEnabled}
            onSelectCaseStudy={setSelectedProject}
          />

          <DisciplineRibbon disciplines={portfolio.disciplines} motionEnabled={motionEnabled} />

          <AboutSection
            capabilities={portfolio.capabilities}
            profile={portfolio.profile}
            experience={portfolio.experience}
            motionEnabled={motionEnabled}
          />

          <CertificatesSection certificates={CERTIFICATES} motionEnabled={motionEnabled} />
            </>
          )}

          {page === 'about' && <EmptyPage title="About" motionEnabled={motionEnabled} />}
          {page === 'projects' && <EmptyPage title="Projects" motionEnabled={motionEnabled} />}
          {page === 'certificates' && <EmptyPage title="Certificates" motionEnabled={motionEnabled} />}

          <ConnectSection
            profile={portfolio.profile}
            darkMode={darkMode}
            motionEnabled={motionEnabled}
            onToggleDarkMode={toggleDarkMode}
            onToggleMotion={toggleMotion}
            inkEnabled={inkEnabled}
            onToggleInk={toggleInk}
          />
        </main>

        <CaseStudyModal
          project={selectedProject}
          onClose={() => setSelectedProject(null)}
          onDiscuss={handleDiscuss}
          motionEnabled={motionEnabled}
        />
      </div>
    </PageTransitionProvider>
  );
}
