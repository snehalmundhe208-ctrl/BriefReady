import { Component } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  handleReload = () => {
    this.setState({ hasError: false, error: null });
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F5F2EB] px-4 text-[#142131]">
          <div className="w-full max-w-md rounded-2xl border border-[#E4DFD5] bg-white p-7 text-center shadow-[0_12px_36px_-18px_rgba(20,33,49,0.2)]">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="font-display text-xl font-bold tracking-tight">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-[#55606E]">
              {this.state.error?.message ||
                'An unexpected interface error occurred. Reloading usually resolves this.'}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#142131] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#087F78]"
            >
              <RotateCcw className="h-4 w-4" />
              Return to Home
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
