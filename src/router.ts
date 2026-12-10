import { useCallback, useEffect, useRef, useState } from 'react';
import { PORTFOLIO_PROJECTS } from './shared/portfolioData';

export type SectionId = 'about' | 'projects' | 'certificates' | 'connect';

export type Route =
  | { kind: 'home' }
  | { kind: 'project'; slug: string }
  | { kind: 'legacy-section'; section: 'about' | 'projects' | 'certificates' }
  | { kind: 'not-found'; path: string };

const HOME_TITLE = 'Alikhan Serik — Software & Fullstack Java Engineer';
const PROJECT_SLUGS = new Set(PORTFOLIO_PROJECTS.map((p) => p.slug));

export function parseRoute(pathname: string): Route {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/') return { kind: 'home' };
  if (clean === '/about') return { kind: 'legacy-section', section: 'about' };
  if (clean === '/projects') return { kind: 'legacy-section', section: 'projects' };
  if (clean === '/certificates') return { kind: 'legacy-section', section: 'certificates' };

  const projectMatch = clean.match(/^\/projects\/([^/]+)$/);
  if (projectMatch && PROJECT_SLUGS.has(projectMatch[1])) {
    return { kind: 'project', slug: projectMatch[1] };
  }

  return { kind: 'not-found', path: clean };
}

export function routeTitle(route: Route): string {
  if (route.kind === 'project') {
    const project = PORTFOLIO_PROJECTS.find((p) => p.slug === route.slug);
    return project ? `${project.title} — Alikhan Serik` : HOME_TITLE;
  }
  if (route.kind === 'not-found') {
    return 'Page Not Found — Alikhan Serik';
  }
  return HOME_TITLE;
}

export function scrollToSection(id: string, behavior: ScrollBehavior = 'smooth') {
  const el = document.getElementById(id);
  el?.scrollIntoView({ behavior, block: 'start' });
}

export function useAppRouter(initialRoute?: Route) {
  const initialParsed =
    initialRoute ?? (typeof window === 'undefined' ? { kind: 'home' } : parseRoute(window.location.pathname));

  const [route, setRoute] = useState<Route>(() =>
    initialParsed.kind === 'legacy-section' ? { kind: 'home' } : initialParsed,
  );
  const legacySectionRef = useRef<SectionId | null>(
    initialParsed.kind === 'legacy-section' ? initialParsed.section : null,
  );
  const pushedInSessionRef = useRef(false);

  useEffect(() => {
    const onPop = () => {
      const next = parseRoute(window.location.pathname);
      if (next.kind === 'legacy-section') {
        setRoute({ kind: 'home' });
        window.requestAnimationFrame(() => scrollToSection(next.section, 'auto'));
      } else {
        setRoute(next);
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    document.title = routeTitle(route);
  }, [route]);

  useEffect(() => {
    const section = legacySectionRef.current;
    if (!section) return;
    legacySectionRef.current = null;
    try {
      window.history.replaceState(null, '', `/#${section}`);
    } catch {
      // Ignore locked history in sandboxed previews.
    }
    window.requestAnimationFrame(() => scrollToSection(section, 'auto'));
  }, []);

  const openProject = useCallback((slug: string) => {
    if (!PROJECT_SLUGS.has(slug)) return;
    const target = `/projects/${slug}`;
    try {
      if (window.location.pathname !== target) {
        window.history.pushState(null, '', target);
        pushedInSessionRef.current = true;
      }
    } catch {
      // Ignore locked history.
    }
    setRoute({ kind: 'project', slug });
  }, []);

  const closeProject = useCallback(() => {
    if (pushedInSessionRef.current && window.history.length > 1) {
      pushedInSessionRef.current = false;
      try {
        window.history.back();
        return;
      } catch {
        // Fall through to pushState.
      }
    }
    try {
      if (window.location.pathname !== '/') {
        window.history.pushState(null, '', '/');
      }
    } catch {
      // Ignore locked history.
    }
    setRoute({ kind: 'home' });
  }, []);

  const goHome = useCallback((sectionId?: SectionId, behavior: ScrollBehavior = 'smooth') => {
    try {
      const target = sectionId ? `/#${sectionId}` : '/';
      if (window.location.pathname !== '/' || window.location.hash !== (sectionId ? `#${sectionId}` : '')) {
        window.history.pushState(null, '', target);
      }
    } catch {
      // Ignore locked history.
    }
    setRoute({ kind: 'home' });
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        if (sectionId) {
          scrollToSection(sectionId, behavior);
        } else {
          window.scrollTo({ top: 0, behavior });
        }
      });
    });
  }, []);

  return { route, openProject, closeProject, goHome };
}
