import { ArrowLeft } from 'lucide-react';

interface NotFoundPageProps {
  path: string;
  onGoHome: () => void;
}

export function NotFoundPage({ path, onGoHome }: NotFoundPageProps) {
  return (
    <section
      id="top"
      aria-labelledby="not-found-title"
      className="relative z-10 flex min-h-[calc(100svh-6rem)] flex-col justify-center bg-[#FBFBFB]/90 dark:bg-[#050505]/90"
    >
      <div className="mx-auto w-full max-w-[1200px] px-6 py-24 lg:px-8">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#575754] dark:text-[#9C9B95]">
          Error 404 · {path}
        </p>
        <h1
          id="not-found-title"
          className="mt-4 font-wide-black text-[clamp(3rem,10vw,7rem)] font-black leading-[0.95] tracking-[-0.04em] text-[#0A0A0A] dark:text-[#F5F5F5]"
        >
          Page not found.
        </h1>
        <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-[#4A4A47] dark:text-[#A9A8A3]">
          The requested route does not exist on this portfolio. Return to the main page to inspect selected projects, experience, and contact channels.
        </p>
        <div className="mt-8">
          <a
            href="/"
            onClick={(event) => {
              event.preventDefault();
              onGoHome();
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border-[1.5px] border-[#111111] bg-[#111111] px-6 py-2.5 text-sm font-medium text-[#F4F2EC] transition-colors hover:bg-transparent hover:text-[#111111] dark:border-[#F2F0EA] dark:bg-[#F2F0EA] dark:text-[#09090B] dark:hover:bg-transparent dark:hover:text-[#F2F0EA]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to portfolio
          </a>
        </div>
      </div>
    </section>
  );
}
