import { useCallback, useEffect, useState } from 'react';

/** The site's pages. Section anchors stay on the home page; the navbar only links pages. */
export type Page = 'home' | 'about' | 'projects' | 'certificates';

const PATHS: Record<Page, string> = {
  home: '/',
  about: '/about',
  projects: '/projects',
  certificates: '/certificates',
};

const TITLES: Record<Page, string> = {
  home: 'Alikhan Serik — Software & Fullstack Java Engineer',
  about: 'About — Alikhan Serik',
  projects: 'Projects — Alikhan Serik',
  certificates: 'Certificates — Alikhan Serik',
};

export function pageFromPath(pathname: string): Page {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const match = (Object.keys(PATHS) as Page[]).find((page) => PATHS[page] === clean);
  return match ?? 'home';
}

/** Minimal history router: real paths on a normal host, plain in-memory state where history is locked. */
export function usePageRouter() {
  const [page, setPage] = useState<Page>(() =>
    typeof window === 'undefined' ? 'home' : pageFromPath(window.location.pathname),
  );

  useEffect(() => {
    const onPop = () => setPage(pageFromPath(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    document.title = TITLES[page];
  }, [page]);

  const navigate = useCallback((next: Page) => {
    try {
      if (window.location.pathname !== PATHS[next]) {
        window.history.pushState(null, '', PATHS[next]);
      }
    } catch {
      // Sandboxed previews may refuse history changes; the page still switches in memory.
    }
    setPage(next);
  }, []);

  return { page, navigate };
}
