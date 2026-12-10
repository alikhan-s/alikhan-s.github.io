import { ArrowUpRight, Check, Link2, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PortfolioProject } from '../shared/portfolioData';
import { useDialogFocus } from '../utils/focusTrap';
import { ProjectCover } from './ProjectsSection';
import { RepoBadges } from './RepoBadges';
import { RollingText } from './RollingText';
import type { SmokeNodes, SmokeRun } from './smokeEmergence';

interface CaseStudyModalProps {
  project: PortfolioProject | null;
  onClose: () => void;
  onDiscuss: () => void;
  motionEnabled?: boolean;
}

type Phase = 'closed' | 'appearing' | 'open' | 'vanishing';

export function CaseStudyModal({ project: requested, onClose, onDiscuss, motionEnabled = true }: CaseStudyModalProps) {
  const [closingProject, setClosingProject] = useState<PortfolioProject | null>(null);
  const [prevRequested, setPrevRequested] = useState<PortfolioProject | null>(requested);
  const [failedImageId, setFailedImageId] = useState<string | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  const reducedMotion =
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const animated = motionEnabled && !reducedMotion;

  if (requested !== prevRequested) {
    setPrevRequested(requested);
    if (requested) {
      setClosingProject(null);
    } else if (prevRequested && animated) {
      setClosingProject(prevRequested);
    }
  }

  const shown = requested ?? closingProject;

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const backdropRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const runRef = useRef<SmokeRun | null>(null);
  const phaseRef = useRef<Phase>('closed');

  useDialogFocus(Boolean(requested), dialogRef);

  // Preload smoke chunk while the page is idle when motion is active.
  useEffect(() => {
    if (!animated) return;
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1500));
    const cancel = window.cancelIdleCallback ?? window.clearTimeout;
    const id = idle(() => {
      void import('./smokeEmergence').then((mod) => mod.prepareSmoke());
    });
    return () => cancel(id);
  }, [animated]);

  // Condense when a project is requested, dissolve when withdrawn.
  useLayoutEffect(() => {
    const nodes: SmokeNodes | null =
      backdropRef.current && panelRef.current && frameRef.current
        ? { backdrop: backdropRef.current, panel: panelRef.current, frame: frameRef.current }
        : null;

    if (requested) {
      if (phaseRef.current === 'appearing' || phaseRef.current === 'open') return;
      runRef.current?.cancel();
      if (!nodes || !animated) {
        if (nodes) {
          nodes.panel.style.opacity = '1';
          nodes.backdrop.style.opacity = '1';
        }
        phaseRef.current = 'open';
        return;
      }
      let cancelled = false;
      phaseRef.current = 'appearing';
      void import('./smokeEmergence').then((mod) => {
        if (cancelled) return;
        const run = mod.runSmoke(nodes, 1);
        runRef.current = run;
        void run.done.then(() => {
          if (runRef.current === run) phaseRef.current = 'open';
        });
      });
      return () => {
        cancelled = true;
      };
    }

    if (closingProject) {
      if (phaseRef.current === 'vanishing') return;
      runRef.current?.cancel();
      if (!nodes || !animated) {
        phaseRef.current = 'closed';
        return;
      }
      let cancelled = false;
      phaseRef.current = 'vanishing';
      void import('./smokeEmergence').then((mod) => {
        if (cancelled) return;
        const run = mod.runSmoke(nodes, -1);
        runRef.current = run;
        void run.done.then(() => {
          if (runRef.current !== run) return;
          phaseRef.current = 'closed';
          runRef.current = null;
          setClosingProject(null);
        });
      });
      return () => {
        cancelled = true;
      };
    } else {
      phaseRef.current = 'closed';
    }
  }, [requested, closingProject, animated]);

  useEffect(() => () => runRef.current?.cancel(), []);

  useEffect(() => {
    if (!requested) return;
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
    if (!requested) return;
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
  const imageError = failedImageId === project.id;
  const linkCopied = copiedSlug === project.slug;

  const copyShareUrl = async () => {
    try {
      const url = `${window.location.origin}/projects/${project.slug}`;
      await navigator.clipboard.writeText(url);
      setCopiedSlug(project.slug);
      window.setTimeout(() => setCopiedSlug((curr) => (curr === project.slug ? null : curr)), 2000);
    } catch {
      setCopiedSlug(null);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      open
      aria-modal="true"
      aria-labelledby="case-study-modal-title"
      tabIndex={-1}
      className="fixed inset-0 z-50 m-0 flex h-full max-h-none w-full max-w-none items-center justify-center border-0 bg-transparent p-4 text-inherit sm:p-6"
      style={requested ? undefined : { pointerEvents: 'none' }}
    >
      <button
        ref={backdropRef}
        type="button"
        tabIndex={-1}
        aria-label="Close case study"
        onClick={onClose}
        className="absolute inset-0 bg-[#09090B]/78"
        style={{ opacity: animated ? 0 : 1 }}
      />

      <div ref={frameRef} className="relative z-10 w-full max-w-4xl">
        <div ref={panelRef} style={{ opacity: animated ? 0 : 1 }}>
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

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={copyShareUrl}
                  aria-label="Copy link to this case study"
                  className="inline-flex h-10 items-center gap-1.5 rounded-md border border-[#111111]/15 px-3 font-mono text-xs text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F4F2EC] dark:border-[#F2F0EA]/15 dark:text-[#F2F0EA] dark:hover:bg-[#F2F0EA] dark:hover:text-[#09090B]"
                >
                  {linkCopied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Link2 className="h-3.5 w-3.5" aria-hidden="true" />}
                  <span className="hidden sm:inline">{linkCopied ? 'Copied' : 'Copy link'}</span>
                </button>
                <button
                  type="button"
                  data-autofocus="true"
                  onClick={onClose}
                  aria-label="Close case study"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[#111111]/15 text-[#111111] transition-colors hover:bg-[#111111] hover:text-[#F4F2EC] dark:border-[#F2F0EA]/15 dark:text-[#F2F0EA] dark:hover:bg-[#F2F0EA] dark:hover:text-[#09090B]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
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
              <div className="mt-7 aspect-[16/10] overflow-hidden rounded-xl border border-[#111111]/10 bg-[#E9E6DD] dark:border-[#F2F0EA]/10 dark:bg-[#16161B]">
                {project.imageUrl && !imageError ? (
                  <img
                    src={project.imageUrl}
                    alt={project.imageAlt}
                    width={1280}
                    height={800}
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setFailedImageId(project.id)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <ProjectCover project={project} />
                )}
              </div>

              {/* Quantitative metrics */}
              {project.metrics.length > 0 && (
                <div className="mt-8 grid grid-cols-1 gap-6 border-y border-[#111111]/10 py-6 dark:border-[#F2F0EA]/10 sm:grid-cols-3">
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
              <div className="mt-8 border-t border-[#111111]/10 pt-8 dark:border-[#F2F0EA]/10">
                <h3 className="font-wide-black text-lg font-black">Architecture &amp; Engineering</h3>
                <ol className="mt-4 space-y-4">
                  {project.architecture.map((point, index) => (
                    <li
                      key={point}
                      className="grid grid-cols-[2rem_1fr] gap-3 text-sm leading-relaxed text-[#454542] dark:text-[#B5B4AE]"
                    >
                      <span className="pt-0.5 font-mono text-xs tabular-nums text-[#575754] dark:text-[#9C9B95]">
                        0{index + 1}.
                      </span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Stack & Footer Actions */}
              <div className="mt-8 flex flex-col gap-5 border-t border-[#111111]/10 pt-6 dark:border-[#F2F0EA]/10 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-mono text-xs text-[#575754] dark:text-[#9C9B95]">
                    {project.stack.join(' · ')}
                  </p>
                  <p className="mt-1 text-xs text-[#6E6E6A] dark:text-[#84837E]">{project.role}</p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-3">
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
                      className="group inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-full border border-[#111111]/20 px-4 py-2 text-xs font-medium text-[#111111] transition-colors hover:border-[#111111] dark:border-[#F2F0EA]/20 dark:text-[#F2F0EA] dark:hover:border-[#F2F0EA]"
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
    </dialog>
  );
}
