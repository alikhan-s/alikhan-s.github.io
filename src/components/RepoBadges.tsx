import { GitPullRequest, Lock, Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { PortfolioProject } from '../shared/portfolioData';

/** owner/name of the repository whose stars we show: the upstream for contributions, else my own repo. */
function repoSlug(project: PortfolioProject): string | null {
  if (project.upstreamRepo) return project.upstreamRepo;
  const match = project.repositoryUrl?.match(/github\.com\/([^/]+\/[^/#?]+)/);
  return match ? match[1] : null;
}

const CACHE_PREFIX = 'gh-stars:';
const LIVE_STARS = (import.meta.env?.VITE_LIVE_STARS ?? 'true') !== 'false';

function readCachedStars(slug: string | null): number | null {
  if (!slug || typeof sessionStorage === 'undefined') return null;
  try {
    const cached = sessionStorage.getItem(CACHE_PREFIX + slug);
    if (cached !== null) {
      const parsed = Number(cached);
      return Number.isFinite(parsed) ? parsed : null;
    }
  } catch {
    /* storage unavailable */
  }
  return null;
}

/**
 * Star count: starts from the session cache or build-time snapshot and refreshes from the GitHub API once per session.
 * Where the request is blocked (offline, rate limit, sandboxed preview) the snapshot stays.
 */
function useGithubStars(project: PortfolioProject): number | null {
  const slug = repoSlug(project);
  const [stars, setStars] = useState<number | null>(() => readCachedStars(slug) ?? project.stars ?? null);

  useEffect(() => {
    if (!slug || !LIVE_STARS || readCachedStars(slug) !== null) return;
    const controller = new AbortController();
    fetch(`https://api.github.com/repos/${slug}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.stargazers_count === 'number') {
          setStars(data.stargazers_count);
          try {
            sessionStorage.setItem(CACHE_PREFIX + slug, String(data.stargazers_count));
          } catch {
            /* storage unavailable */
          }
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [slug]);

  return stars;
}

const chip =
  'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-current/25 px-2.5 py-0.5 font-mono text-[11px] tabular-nums';

/** Contribution badge (someone else's repository) and GitHub stars, or "Private" for a private repository. */
export function RepoBadges({ project }: { project: PortfolioProject }) {
  const stars = useGithubStars(project);
  const isPrivate = !project.repositoryUrl;

  return (
    <>
      {project.upstreamRepo && (
        <span className={chip} title={`Contribution to ${project.upstreamRepo}`}>
          <GitPullRequest className="h-3 w-3" aria-hidden="true" />
          Contribution
        </span>
      )}
      {isPrivate ? (
        <span className={chip}>
          <Lock className="h-3 w-3" aria-hidden="true" />
          Private
        </span>
      ) : (
        stars !== null && (
          <span className={chip} aria-label={`${stars} GitHub ${stars === 1 ? 'star' : 'stars'}`}>
            <Star className="h-3 w-3" aria-hidden="true" />
            {stars}
          </span>
        )
      )}
    </>
  );
}
