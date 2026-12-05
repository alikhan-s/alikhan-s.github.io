import { ArrowUpRight, X } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PortfolioProject } from '../shared/portfolioData';
import { RepoBadges } from './RepoBadges';
import { RollingText } from './RollingText';
import { ProjectCover } from './ProjectsSection';
import { prepareSmoke, runSmoke, settleSmoke, type SmokeNodes, type SmokeRun } from './smokeEmergence';

interface CaseStudyModalProps {
  project: PortfolioProject | null;
  onClose: () => void;
  onDiscuss: () => void;
  motionEnabled?: boolean;
}

type Phase = 'closed' | 'appearing' | 'open' | 'vanishing';

/**
 * Case study panel. It grows out of its corner with smoke on the growing edge (see smokeEmergence.ts)
 * and shrinks back on close, so it stays mounted until that has played.
 */
export function CaseStudyModal({ project: requested, onClose, onDiscuss, motionEnabled = true }: CaseStudyModalProps) {
  const [shown, setShown] = useState<PortfolioProject | null>(requested);
  const [imageError, setImageError] = useState(false);
  const reducedMotion = useReducedMotion();
  const animated = motionEnabled && !reducedMotion;

  const backdropRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const runRef = useRef<SmokeRun | null>(null);
  const phaseRef = useRef<Phase>('closed');

  useEffect(() => {
    setImageError(false);
  }, [shown?.id]);

  // Build the mask image and the smoke shader while the page is idle, so the first open starts at once.
  useEffect(() => {
    if (!animated) return;
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1500));
    const cancel = window.cancelIdleCallback ?? window.clearTimeout;
    const id = idle(() => prepareSmoke());
    return () => cancel(id);
  }, [animated]);

  // Condense when a project is requested, dissolve when the request is withdrawn.
  useLayoutEffect(() => {
    if (requested && shown !== requested) {
      setShown(requested);
      return;
    }
    const nodes: SmokeNodes | null =
      backdropRef.current && panelRef.current && frameRef.current
        ? { backdrop: backdropRef.current, panel: panelRef.current, frame: frameRef.current }
        : null;

    if (requested && shown === requested) {
      if (phaseRef.current === 'appearing' || phaseRef.current === 'open') return;
      runRef.current?.cancel();
      if (!nodes || !animated) {
        if (nodes) settleSmoke(nodes, true);
        phaseRef.current = 'open';
        return;
      }
      phaseRef.current = 'appearing';
      const run = runSmoke(nodes, 1);
      runRef.current = run;
      run.done.then(() => {
        if (runRef.current === run) phaseRef.current = 'open';
      });
      return;
    }

    if (!requested && shown) {
      if (phaseRef.current === 'vanishing') return;
      runRef.current?.cancel();
      if (!nodes || !animated) {
        phaseRef.current = 'closed';
        setShown(null);
        return;
      }
      phaseRef.current = 'vanishing';
      const run = runSmoke(nodes, -1);
      runRef.current = run;
      run.done.then(() => {
        if (runRef.current !== run) return;
        phaseRef.current = 'closed';
        runRef.current = null;
        setShown(null);
      });
    }
  }, [requested, shown, animated]);

  useEffect(() => () => runRef.current?.cancel(), []);

  useEffect(() => {
    if (!requested) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    const previousPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }
    return () => {
      document.body.style.overflow = previousOverflow;
      document.body.style.paddingRight = previousPaddingRight;
    };
  }, [requested]);

  useEffect(() => {
    if (!requested) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [requested, onClose]);

  if (!shown) {
    return null;
  }

  const project = shown;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="case-study-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      // While it dissolves the panel no longer takes clicks, so the page underneath is usable at once.
      style={requested ? undefined : { pointerEvents: 'none' }}
      onClick={(event) => {
        if (event.target === event.currentTarget || event.target === backdropRef.current) {
          onClose();
        }
      }}
    >
      <div ref={backdropRef} aria-hidden="true" className="absolute inset-0 bg-[#09090B]/78" style={{ opacity: 0 }} />

      <div ref={frameRef} className="relative w-full max-w-4xl">
      <div ref={panelRef} style={{ opacity: 0 }}>
      <div className="relative max-h-[90vh] w-full overflow-y-auto rounded-2xl border border-[#111111]/15 bg-[#F4F2EC] text-[#111111] shadow-2xl dark:border-[#F2F0EA]/15 dark:bg-[#101015] dark:text-[#F2F0EA]">
        {/* Sticky modal header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-[#111111]/10 bg-[#F4F2EC] px-6 py-4 dark:border-[#F2F0EA]/10 dark:bg-[#101015] sm:px-8">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#575754] dark:text-[#9C9B95]">
            <span className="font-medium text-[#111111] dark:text-[#F2F0EA]">
              {project.category}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{project.year}</span>
            <span aria-hidden="true">·</span>
            <span>{project.role}</span>
            <RepoBadges project={project} />
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close case study"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[#111111]/15 dark:border-[#F2F0EA]/15 text-[#111111] dark:text-[#F2F0EA] transition-colors hover:bg-[#111111] hover:text-[#F4F2EC] dark:hover:bg-[#F2F0EA] dark:hover:text-[#09090B]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 sm:p-8 lg:p-10">
          <h2
            id="case-study-modal-title"
            className="font-wide-black text-3xl font-black tracking-tight sm:text-4xl"
          >
            {project.title}
          </h2>
          <p className="mt-2 text-base text-[#4A4A47] dark:text-[#B5B4AE]">
            {project.subtitle}
          </p>

          {/* Visual frame */}
          <div className="mt-7 overflow-hidden rounded-xl border border-[#111111]/10 dark:border-[#F2F0EA]/10 bg-[#E9E6DD] dark:bg-[#16161B] aspect-[16/9]">
            {project.imageUrl && !imageError ? (
              <img
                src={project.imageUrl}
                alt={project.imageAlt}
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <ProjectCover project={project} />
            )}
          </div>

          {/* Quantitative metrics (only facts the project documents) */}
          {project.metrics.length > 0 && (
          <div className="mt-8 grid grid-cols-1 gap-6 border-y border-[#111111]/10 dark:border-[#F2F0EA]/10 py-6 sm:grid-cols-3">
            {project.metrics.map((metric) => (
              <div key={metric.label}>
                <p className="font-mono text-2xl font-medium tabular-nums text-[#111111] dark:text-[#F2F0EA]">
                  {metric.value}
                </p>
                <p className="mt-1 text-sm font-semibold">{metric.label}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-[#575754] dark:text-[#9C9B95]">
                  {metric.context}
                </p>
              </div>
            ))}
          </div>
          )}

          {/* Challenge & Outcome */}
          <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-2">
            <div>
              <h3 className="font-wide-black text-lg font-black">The Problem</h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#454542] dark:text-[#B5B4AE]">
                {project.challenge}
              </p>
            </div>
            <div>
              <h3 className="font-wide-black text-lg font-black">Outcome</h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#454542] dark:text-[#B5B4AE]">
                {project.outcome}
              </p>
            </div>
          </div>

          {/* Architecture Decisions */}
          <div className="mt-8 border-t border-[#111111]/10 dark:border-[#F2F0EA]/10 pt-8">
            <h3 className="font-wide-black text-lg font-black">Architecture &amp; Engineering</h3>
            <ol className="mt-4 space-y-4">
              {project.architecture.map((point, index) => (
                <li
                  key={point}
                  className="grid grid-cols-[2rem_1fr] gap-3 text-sm leading-relaxed text-[#454542] dark:text-[#B5B4AE]"
                >
                  <span className="font-mono text-xs tabular-nums text-[#575754] dark:text-[#9C9B95] pt-0.5">
                    0{index + 1}.
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ol>
          </div>

          {/* Stack & Footer Actions */}
          <div className="mt-8 flex flex-col gap-5 border-t border-[#111111]/10 dark:border-[#F2F0EA]/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-mono text-xs text-[#575754] dark:text-[#9C9B95]">
                {project.stack.join(' · ')}
              </p>
              <p className="mt-1 text-xs text-[#6E6E6A] dark:text-[#84837E]">{project.role}</p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {project.liveUrl && (
                <a
                  href={project.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-full border border-[#111111]/20 px-4 py-2 text-xs font-medium text-[#111111] transition-colors hover:border-[#111111] dark:border-[#F2F0EA]/20 dark:text-[#F2F0EA] dark:hover:border-[#F2F0EA]"
                >
                  <RollingText text="Live Demo" />
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
              {project.repositoryUrl ? (
              <a
                href={project.repositoryUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#111111]/20 dark:border-[#F2F0EA]/20 px-4 py-2 text-xs font-medium text-[#111111] dark:text-[#F2F0EA] transition-colors hover:border-[#111111] dark:hover:border-[#F2F0EA] whitespace-nowrap"
              >
                <RollingText text="View Repository" />
                <span className="rolling-icon-slot text-sm" aria-hidden="true">
                  <span className="rolling-icon-primary">
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                  <span className="rolling-icon-clone">
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </span>
              </a>
              ) : (
                <span className="inline-flex min-h-[42px] items-center px-2 font-mono text-[11px] uppercase tracking-[0.15em] text-[#575754] dark:text-[#9C9B95]">
                  Private repository
                </span>
              )}
              <button
                type="button"
                onClick={onDiscuss}
                className="group inline-flex min-h-[42px] items-center whitespace-nowrap rounded-full border-[1.5px] border-[#111111] bg-[#111111] px-5 py-2 text-xs font-medium text-[#F4F2EC] transition-colors hover:bg-transparent hover:text-[#111111] dark:border-[#F2F0EA] dark:bg-[#F2F0EA] dark:text-[#09090B] dark:hover:bg-transparent dark:hover:text-[#F2F0EA]"
              >
                <RollingText text="Let’s Talk About It" />
              </button>
            </div>
          </div>
        </div>
      </div>
      </div>
      </div>
    </div>
  );
}
