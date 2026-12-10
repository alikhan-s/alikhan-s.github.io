import { ArrowUpRight } from 'lucide-react';
import { useState } from 'react';
import type { CapabilityPillar, Certificate, ExperienceItem, PortfolioProfile } from '../shared/portfolioData';
import { SmokeReveal, SmokeText } from './SmokeReveal';

interface AboutSectionProps {
  capabilities: CapabilityPillar[];
  profile: PortfolioProfile;
  experience: ExperienceItem[];
  motionEnabled: boolean;
}

/** Plus that turns into a cross while its row is open. */
function ToggleIcon({ open, motionEnabled }: { open: boolean; motionEnabled: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="ml-auto h-7 w-7 shrink-0 self-center"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      style={{
        transform: open ? 'rotate(45deg)' : 'rotate(0deg)',
        transition: motionEnabled ? 'transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1)' : 'none',
      }}
    >
      <path d="M12 4v16M4 12h16" />
    </svg>
  );
}

/** A discipline as one oversized line; a click floods it with ink and opens the detail. */
function CapabilityRow({
  pillar,
  open,
  motionEnabled,
  onToggle,
}: {
  pillar: CapabilityPillar;
  open: boolean;
  motionEnabled: boolean;
  onToggle: () => void;
}) {
  const panelId = `capability-${pillar.index}`;

  return (
    <article className="relative overflow-hidden border-t border-[#111111]/10 last:border-b dark:border-[#F2F0EA]/10">
      <span
        aria-hidden="true"
        className={`absolute inset-0 origin-left bg-[#111111] dark:bg-[#F2F0EA] ${
          motionEnabled ? 'transition-transform duration-500 ease-[cubic-bezier(0.76,0,0.24,1)]' : ''
        } ${open ? 'scale-x-100' : 'scale-x-0'}`}
      />
      <div
        className={`relative ${motionEnabled ? 'transition-colors duration-300' : ''} ${
          open ? 'text-[#F4F2EC] dark:text-[#09090B]' : 'text-[#0A0A0A] dark:text-[#F5F5F5]'
        }`}
      >
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
          className="flex w-full items-baseline gap-5 px-1 py-7 text-left sm:gap-8 sm:px-4 sm:py-9"
        >
          <span className="font-mono text-xs tabular-nums opacity-60">{pillar.index}</span>
          <span className={`font-wide-black text-3xl font-black tracking-[-0.03em] sm:text-5xl lg:text-6xl ${open ? 'italic' : ''}`}>
            {pillar.title}
          </span>
          {pillar.next && (
            <span className="shrink-0 self-center rounded-full border border-current/40 px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-[0.15em]">
              Next
            </span>
          )}
          <ToggleIcon open={open} motionEnabled={motionEnabled} />
        </button>

        <div
          id={panelId}
          style={{
            transition: motionEnabled
              ? 'grid-template-rows 320ms cubic-bezier(0.16, 1, 0.3, 1), opacity 360ms cubic-bezier(0.16, 1, 0.3, 1)'
              : 'none',
          }}
          className={`grid ${open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
        >
          <div className="overflow-hidden">
            <div className="grid grid-cols-1 gap-6 px-1 pb-10 sm:px-4 lg:grid-cols-12 lg:gap-10">
              <p className="text-[15px] leading-relaxed opacity-85 lg:col-span-5">{pillar.summary}</p>
              <ul className="flex flex-wrap content-start gap-2 lg:col-span-4">
                {pillar.technologies.map((tech) => (
                  <li key={tech} className="rounded-full border border-current/25 px-3 py-1 font-mono text-[11px]">
                    {tech}
                  </li>
                ))}
              </ul>
              <p className="text-xs leading-relaxed opacity-75 lg:col-span-3">{pillar.proofPoint}</p>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

export function AboutSection({ capabilities, profile, experience, motionEnabled }: AboutSectionProps) {
  const [openIndex, setOpenIndex] = useState<string | null>(null);

  return (
    <section
      aria-labelledby="about-heading"
      className="relative z-10 border-b border-[#0A0A0A]/10 bg-[#FBFBFB]/90 py-24 dark:border-[#F5F5F5]/10 dark:bg-[#050505]/90 sm:py-28 lg:py-32"
    >
      <div id="about" className="mx-auto max-w-[1200px] scroll-mt-10 px-6 sm:scroll-mt-12 lg:px-8">
        <h2
          id="about-heading"
          className="font-mono text-xs font-medium uppercase tracking-[0.2em] text-[#575754] dark:text-[#9C9B95]"
        >
          About
        </h2>
        <SmokeText
          as="p"
          motionEnabled={motionEnabled}
          offset={['start 0.96', 'start 0.65']}
          text={profile.manifesto}
          className="mt-5 max-w-5xl text-[clamp(1.75rem,3.6vw,3.15rem)] font-semibold leading-[1.16] tracking-[-0.02em] text-[#0A0A0A] dark:text-[#F5F5F5]"
        />

        {/* Proof in numbers */}
        <div className="mt-16 grid grid-cols-1 gap-x-6 gap-y-10 border-t border-[#111111]/10 pt-10 dark:border-[#F2F0EA]/10 sm:grid-cols-3">
          {profile.heroMetrics.map((metric) => (
            <SmokeReveal key={metric.label} motionEnabled={motionEnabled}>
              <p className="font-mono text-3xl font-medium tracking-tight tabular-nums text-[#111111] dark:text-[#F2F0EA] sm:text-4xl">
                {metric.value}
              </p>
              <p className="mt-2 text-xs font-semibold text-[#111111] dark:text-[#F2F0EA]">{metric.label}</p>
              <p className="mt-1 text-xs leading-relaxed text-[#575754] dark:text-[#9C9B95]">{metric.context}</p>
            </SmokeReveal>
          ))}
        </div>

        {/* Disciplines */}
        <div className="mt-24">
          <SmokeText
            as="h3"
            motionEnabled={motionEnabled}
            className="font-wide-black text-2xl font-black tracking-tight text-[#0A0A0A] dark:text-[#F5F5F5] sm:text-3xl"
            text={[{ text: 'Two disciplines today, one' }, { text: 'next.', className: 'italic' }]}
          />
          <div className="mt-8">
            {capabilities.map((pillar) => (
              <CapabilityRow
                key={pillar.index}
                pillar={pillar}
                open={openIndex === pillar.index}
                motionEnabled={motionEnabled}
                onToggle={() => setOpenIndex((current) => (current === pillar.index ? null : pillar.index))}
              />
            ))}
          </div>
        </div>

        {/* Profile and career */}
        <div className="mt-28 grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-5">
            <SmokeText
              as="h3"
              motionEnabled={motionEnabled}
              className="font-wide-black text-3xl font-black tracking-tight text-[#0A0A0A] dark:text-[#F5F5F5] sm:text-5xl"
              text={[{ text: 'Clean boundaries,' }, { text: 'tested', className: 'italic' }, { text: 'behavior.' }]}
            />
            <SmokeReveal motionEnabled={motionEnabled}>
              <p className="mt-5 font-mono text-xs text-[#575754] dark:text-[#9C9B95]">{profile.location}</p>
            </SmokeReveal>
          </div>

          <div className="space-y-5 text-[15px] leading-relaxed text-[#454542] dark:text-[#B5B4AE] lg:col-span-7">
            <SmokeReveal motionEnabled={motionEnabled}>
              <p>{profile.bioPrimary}</p>
            </SmokeReveal>
            <SmokeReveal motionEnabled={motionEnabled}>
              <p>{profile.bioSecondary}</p>
            </SmokeReveal>
          </div>
        </div>

        <div className="mt-20">
          <SmokeText
            as="h3"
            text="Experience"
            motionEnabled={motionEnabled}
            className="font-wide-black text-xl font-black text-[#0A0A0A] dark:text-[#F5F5F5]"
          />
          <ol className="mt-6 border-t border-[#111111]/10 dark:border-[#F2F0EA]/10">
            {experience.map((item) => (
              <li key={`${item.period}-${item.organization}`} className="border-b border-[#111111]/10 dark:border-[#F2F0EA]/10">
                <SmokeReveal motionEnabled={motionEnabled} className="grid grid-cols-1 gap-3 py-8 sm:grid-cols-12 sm:gap-6">
                  <span className="font-mono text-sm tabular-nums text-[#575754] dark:text-[#9C9B95] sm:col-span-3">{item.period}</span>
                  <div className="sm:col-span-4">
                    <p className="font-wide-black text-lg font-black leading-snug text-[#0A0A0A] dark:text-[#F5F5F5]">{item.role}</p>
                    <p className="mt-1 text-xs text-[#575754] dark:text-[#9C9B95]">
                      {item.organization}, {item.location}
                    </p>
                  </div>
                  <p className="text-sm leading-relaxed text-[#4A4A47] dark:text-[#A9A8A3] sm:col-span-5">{item.impact}</p>
                </SmokeReveal>
              </li>
            ))}
          </ol>
          {profile.education && (
            <SmokeReveal motionEnabled={motionEnabled} className="grid grid-cols-1 gap-3 border-b border-[#111111]/10 py-8 dark:border-[#F2F0EA]/10 sm:grid-cols-12 sm:gap-6">
              <span className="font-mono text-sm tabular-nums text-[#575754] dark:text-[#9C9B95] sm:col-span-3">Class of {profile.education.year}</span>
              <div className="sm:col-span-9">
                <p className="font-wide-black text-lg font-black leading-snug text-[#0A0A0A] dark:text-[#F5F5F5]">{profile.education.institution}</p>
                <p className="mt-1 text-xs text-[#575754] dark:text-[#9C9B95]">{profile.education.degree}</p>
              </div>
            </SmokeReveal>
          )}
        </div>
      </div>
    </section>
  );
}

export function CertificatesSection({ certificates, motionEnabled }: { certificates: Certificate[]; motionEnabled: boolean }) {
  return (
    <section
      aria-labelledby="certificates-heading"
      className="relative z-10 border-b border-[#0A0A0A]/10 bg-[#FBFBFB]/90 py-24 dark:border-[#F5F5F5]/10 dark:bg-[#050505]/90 sm:py-28"
    >
      <div id="certificates" className="mx-auto max-w-[1200px] scroll-mt-10 px-6 sm:scroll-mt-12 lg:px-8">
        <div className="flex items-baseline justify-between gap-6 border-b border-[#0A0A0A]/10 pb-6 dark:border-[#F5F5F5]/10">
          <SmokeText
            as="h2"
            id="certificates-heading"
            text="Certificates"
            motionEnabled={motionEnabled}
            offset={['start 1', 'start 0.9']}
            className="font-wide-black text-4xl font-black tracking-tight text-[#0A0A0A] dark:text-[#F5F5F5] sm:text-6xl"
          />
          <span className="font-mono text-sm tabular-nums text-[#575754] dark:text-[#9C9B95]">{String(certificates.length).padStart(2, '0')}</span>
        </div>
        <ol>
          {certificates.map((cert) => {
            const label = cert.verifyLabel ?? 'Verify';
            const row = (
              <SmokeReveal motionEnabled={motionEnabled} offset={['start 1', 'start 0.9']} className="flex flex-wrap items-baseline gap-x-6 gap-y-2 py-5 sm:gap-x-10">
                <span className="w-12 shrink-0 font-mono text-sm tabular-nums text-[#575754] dark:text-[#9C9B95]">{cert.year}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-wide-black text-xl font-black tracking-[-0.02em] text-[#0A0A0A] dark:text-[#F5F5F5] sm:text-3xl">
                    {cert.title}
                  </p>
                  <p className="mt-1 font-mono text-xs text-[#575754] dark:text-[#9C9B95]">{cert.issuer}</p>
                </div>
                {cert.verifyUrl && (
                  <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 self-center font-mono text-xs uppercase tracking-[0.15em] text-[#575754] transition-colors group-hover:text-[#0A0A0A] group-focus-visible:text-[#0A0A0A] dark:text-[#9C9B95] dark:group-hover:text-[#F5F5F5] dark:group-focus-visible:text-[#F5F5F5]">
                    <span className="hidden sm:inline">{label}</span>
                    <ArrowUpRight className="h-4 w-4 transition-transform duration-300 ease-out group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                )}
              </SmokeReveal>
            );
            return (
              <li key={cert.title} className="border-b border-[#0A0A0A]/10 dark:border-[#F5F5F5]/10">
                {cert.verifyUrl ? (
                  <a
                    href={cert.verifyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${label}: ${cert.title} (${cert.issuer}, opens in a new tab)`}
                    className="group block"
                  >
                    {row}
                  </a>
                ) : (
                  row
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
