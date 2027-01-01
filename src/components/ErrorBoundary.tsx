import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    if (import.meta.env.DEV) {
      console.error('Application error boundary caught:', error.name, errorInfo.componentStack);
    }
  }

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      let friendly = 'Something unexpected occurred while loading your workspace. Please try reloading.';
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed && typeof parsed.error === 'string') {
          const lower = parsed.error.toLowerCase();
          if (lower.includes('quota exceeded')) {
            friendly = 'Daily database quota has been reached. Quota resets at midnight Pacific.';
          } else if (lower.includes('insufficient permissions')) {
            friendly = 'Your session does not have permission to access this record. Try signing out and back in.';
          } else if (lower.includes('offline') || lower.includes('network')) {
            friendly = 'You appear to be offline. Reconnect to the internet and reload to sync your records.';
          }
        }
      } catch {
        // Non-JSON error message — keep safe generic message
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-[#050505] text-white p-6">
          <div className="max-w-md w-full mn-card rounded-[26px] p-8 text-center">
            <div className="w-11 h-11 rounded-2xl bg-[#1D1D1D] border border-white/10 text-white flex items-center justify-center mx-auto mb-5">
              <AlertTriangle className="w-5 h-5" strokeWidth={1.6} />
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-white mb-2">
              Unable to load The Quiet Year
            </h1>
            <p className="text-sm text-[#A0A0A0] mb-6 leading-relaxed">
              {friendly}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="mn-btn-primary inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.8} />
              Reload workspace
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
