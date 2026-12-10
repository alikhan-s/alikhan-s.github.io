import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Error boundary prevents blank white screens on unexpected client exceptions.
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-screen flex-col items-center justify-center bg-[#FBFBFB] px-6 text-center text-[#0A0A0A] dark:bg-[#050505] dark:text-[#F5F5F5]">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#575754] dark:text-[#9C9B95]">
            Unexpected Error
          </p>
          <h1 className="mt-3 font-wide-black text-3xl font-black tracking-tight sm:text-4xl">
            Something went wrong.
          </h1>
          <p className="mt-3 max-w-md text-sm text-[#4A4A47] dark:text-[#A9A8A3]">
            Reload the page to restore the portfolio.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 inline-flex min-h-[44px] items-center rounded-full border border-[#111111] bg-[#111111] px-6 py-2 text-sm font-medium text-[#F4F2EC] transition-colors hover:bg-transparent hover:text-[#111111] dark:border-[#F2F0EA] dark:bg-[#F2F0EA] dark:text-[#09090B] dark:hover:bg-transparent dark:hover:text-[#F2F0EA]"
          >
            Reload page
          </button>
        </main>
      );
    }

    return this.props.children;
  }
}
