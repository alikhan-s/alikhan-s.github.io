import { SmokeText } from './SmokeReveal';

interface EmptyPageProps {
  title: string;
  motionEnabled: boolean;
}

/** Placeholder page: the title condenses out of the smoke over the ink tray; content comes later. */
export function EmptyPage({ title, motionEnabled }: EmptyPageProps) {
  return (
    <section
      id="top"
      aria-labelledby="page-title"
      className="relative z-10 flex min-h-[calc(100svh-6rem)] select-none flex-col justify-between text-white mix-blend-difference"
    >
      <div className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col justify-center px-6 py-16 lg:px-8">
        <SmokeText
          as="h1"
          id="page-title"
          intro
          text={title}
          motionEnabled={motionEnabled}
          className="font-wide-black text-[clamp(3.5rem,12vw,10rem)] font-black leading-[0.9] tracking-[-0.04em] text-white"
        />
        <p className="mt-8 font-mono text-xs uppercase tracking-[0.2em] text-white/80">Page in progress</p>
      </div>
    </section>
  );
}
