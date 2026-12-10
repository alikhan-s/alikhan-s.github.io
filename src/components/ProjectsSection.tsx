import { ArrowUpRight } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import type { PortfolioProject } from '../shared/portfolioData';
import { subscribeScrollProgress } from '../utils/scrollProgress';
import { RepoBadges } from './RepoBadges';
import { RollingText } from './RollingText';
import { BarbaseSchematic } from './SchematicVisual';
import { SmokeReveal, SmokeText } from './SmokeReveal';

interface ProjectsSectionProps {
  projects: PortfolioProject[];
  motionEnabled: boolean;
  onSelectCaseStudy: (project: PortfolioProject) => void;
}

/** Visual cover when a project uses an architectural schematic or typographic card. */
export function ProjectCover({ project }: { project: PortfolioProject }) {
  if (project.schematicId === 'barbase-parser') {
    return <BarbaseSchematic />;
  }

  return (
    <div className="relative flex h-full w-full flex-col justify-between overflow-hidden bg-[#111111] p-6 text-[#F2F0EA] dark:bg-[#F2F0EA] dark:text-[#111111] sm:p-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(currentColor_1px,transparent_1px),linear-gradient(90deg,currentColor_1px,transparent_1px)] [background-size:32px_32px]"
      />
      <div className="relative flex items-center justify-between font-mono text-xs opacity-70">
        <span>{project.category}</span>
        <span>{project.repositoryUrl ? project.year : `${project.year}, private`}</span>
      </div>
      <div className="relative">
        <p className="font-wide-black text-4xl font-black leading-[0.95] tracking-[-0.03em] sm:text-5xl">{project.title}</p>
        <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] opacity-70">
          {project.stack.map((tech) => (
            <span key={tech}>{tech}</span>
          ))}
        </p>
      </div>
    </div>
  );
}

interface ProjectRevealProps {
  project: PortfolioProject;
  index: number;
  total: number;
  motionEnabled: boolean;
  onOpen: () => void;
}

function ProjectReveal({ project, index, total, motionEnabled, onOpen }: ProjectRevealProps) {
  const ref = useRef<HTMLElement | null>(null);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const mediaRef = useRef<HTMLDivElement | null>(null);
  const [imageFailed, setImageFailed] = useState(false);
  const flip = index % 2 === 1;
  const number = `${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;

  useLayoutEffect(() => {
    if (!motionEnabled) return;
    const article = ref.current;
    const btn = btnRef.current;
    const media = mediaRef.current;
    if (!article || !btn || !media) return;

    const apply = (p: number) => {
      const inset = (1 - p) * 10;
      const opacity = p >= 0.45 ? 1 : 0.25 + (p / 0.45) * 0.75;
      const scale = 1.08 - 0.08 * p;

      btn.style.willChange = p > 0 && p < 1 ? 'clip-path' : '';
      btn.style.clipPath =
        p >= 1
          ? ''
          : `inset(${inset.toFixed(2)}% ${inset.toFixed(2)}% ${inset.toFixed(2)}% ${inset.toFixed(2)}% round 12px)`;
      btn.style.opacity = opacity === 1 ? '1' : opacity.toFixed(3);
      media.style.transform = scale === 1 ? '' : `scale(${scale.toFixed(4)})`;
    };

    const unsubscribe = subscribeScrollProgress(article, ['start 0.96', 'start 0.42'], apply);
    return () => {
      unsubscribe();
      btn.style.willChange = '';
      btn.style.clipPath = '';
      btn.style.opacity = '';
      media.style.transform = '';
    };
  }, [motionEnabled]);

  return (
    <article
      ref={ref}
      className={`grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-14 ${
        index === 0 ? 'pt-10 pb-14 lg:pt-16 lg:pb-24' : 'py-14 lg:py-24'
      }`}
    >
      <button
        ref={btnRef}
        type="button"
        onClick={onOpen}
        aria-label={`Inspect ${project.title} case study`}
        style={motionEnabled ? { opacity: 0.25 } : undefined}
        className={`group relative block aspect-[16/10] w-full overflow-hidden rounded-xl border border-[#0A0A0A]/10 bg-[#E9E6DD] text-left dark:border-[#F5F5F5]/10 dark:bg-[#141418] lg:col-span-7 ${
          flip ? 'lg:order-2' : ''
        }`}
      >
        <div ref={mediaRef} className="h-full w-full">
          {project.imageUrl && !imageFailed ? (
            <img
              src={project.imageUrl}
              alt={project.imageAlt}
              width={1280}
              height={800}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
              className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
            />
          ) : (
            <ProjectCover project={project} />
          )}
        </div>
        <span className="pointer-events-none absolute bottom-4 right-4 inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-black opacity-0 shadow-md transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </span>
      </button>

      <div className={`lg:col-span-5 ${flip ? 'lg:order-1' : ''}`}>
        <SmokeReveal motionEnabled={motionEnabled} offset={['start 1', 'start 0.9']}>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 font-mono text-xs tabular-nums text-[#575754] dark:text-[#9C9B95]">
            <span>{number}</span>
            <span>{project.category}</span>
            <span>{project.year}</span>
            <RepoBadges project={project} />
          </div>
        </SmokeReveal>

        <SmokeText
          as="h3"
          text={project.title}
          motionEnabled={motionEnabled}
          offset={['start 1', 'start 0.9']}
          className="mt-4 font-wide-black text-4xl font-black tracking-[-0.03em] text-[#0A0A0A] dark:text-[#F5F5F5] sm:text-5xl"
        />

        <SmokeReveal motionEnabled={motionEnabled} offset={['start 1', 'start 0.9']}>
          <p className="mt-2 text-base font-medium text-[#3F3F3C] dark:text-[#C5C4BE]">{project.subtitle}</p>
          <p className="mt-5 text-[15px] leading-relaxed text-[#4A4A47] dark:text-[#A9A8A3]">{project.summary}</p>
        </SmokeReveal>

        {project.metrics.length > 0 && (
          <SmokeReveal motionEnabled={motionEnabled} offset={['start 1', 'start 0.9']}>
            <div className="mt-7 grid grid-cols-3 gap-4 border-t border-[#111111]/10 pt-5 dark:border-[#F2F0EA]/10">
              {project.metrics.map((metric) => (
                <div key={metric.label}>
                  <p className="font-mono text-lg font-medium tabular-nums text-[#111111] dark:text-[#F2F0EA]">{metric.value}</p>
                  <p className="mt-0.5 text-xs text-[#575754] dark:text-[#9C9B95]">{metric.label}</p>
                </div>
              ))}
            </div>
          </SmokeReveal>
        )}

        <SmokeReveal motionEnabled={motionEnabled} offset={['start 1', 'start 0.9']}>
          <button
            type="button"
            onClick={onOpen}
            className="group mt-8 inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-full border-[1.5px] border-[#111111] bg-[#111111] px-5 py-2.5 text-sm font-medium text-[#F4F2EC] transition-colors duration-300 hover:bg-transparent hover:text-[#111111] dark:border-[#F2F0EA] dark:bg-[#F2F0EA] dark:text-[#09090B] dark:hover:bg-transparent dark:hover:text-[#F2F0EA]"
          >
            <RollingText text="Inspect Case Study" />
            <span className="rolling-icon-slot text-base" aria-hidden="true">
              <span className="rolling-icon-primary">
                <ArrowUpRight className="h-4 w-4" />
              </span>
              <span className="rolling-icon-clone">
                <ArrowUpRight className="h-4 w-4" />
              </span>
            </span>
          </button>
        </SmokeReveal>
      </div>
    </article>
  );
}

export function ProjectsSection({ projects, motionEnabled, onSelectCaseStudy }: ProjectsSectionProps) {
  return (
    <section
      aria-labelledby="projects-heading"
      className="relative z-10 border-t border-[#0A0A0A]/10 bg-[#FBFBFB]/90 pt-24 pb-10 dark:border-[#F5F5F5]/10 dark:bg-[#050505]/90 sm:pt-28 lg:pt-32"
    >
      <div id="projects" className="mx-auto max-w-[1200px] scroll-mt-10 px-6 sm:scroll-mt-12 lg:px-8">
        <div className="flex items-baseline justify-between gap-6 border-b border-[#0A0A0A]/10 pb-6 dark:border-[#F5F5F5]/10">
          <SmokeText
            as="h2"
            id="projects-heading"
            motionEnabled={motionEnabled}
            className="font-wide-black text-4xl font-black tracking-tight text-[#0A0A0A] dark:text-[#F5F5F5] sm:text-6xl"
            text={[{ text: 'Selected' }, { text: 'Work', className: 'italic' }]}
          />
          <span className="font-mono text-sm tabular-nums text-[#575754] dark:text-[#9C9B95]">
            {String(projects.length).padStart(2, '0')}
          </span>
        </div>

        <div className="divide-y divide-[#0A0A0A]/10 dark:divide-[#F5F5F5]/10">
          {projects.map((project, index) => (
            <ProjectReveal
              key={project.id}
              project={project}
              index={index}
              total={projects.length}
              motionEnabled={motionEnabled}
              onOpen={() => onSelectCaseStudy(project)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
