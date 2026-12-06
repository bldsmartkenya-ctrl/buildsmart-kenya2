import React from 'react';
import { getFriendlyFirestoreErrorMessage } from '../lib/firebase';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      const friendly = getFriendlyFirestoreErrorMessage(
        this.state.message,
        'Something went wrong while syncing your project data. Please try reloading.'
      );

      return (
        <div className="min-h-screen bg-[#0E0F12] text-[#F4F4F5] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#16181D] border border-white/[0.08] rounded-xl p-6 space-y-4 shadow-xl">
            <h2 className="text-lg font-semibold text-[#F4F4F5]">
              Unable to complete request
            </h2>
            <p className="text-sm text-[#A1A1AA] leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-[#F59E0B] hover:bg-[#D97706] text-[#0E0F12] text-sm font-bold rounded-lg transition-colors"
            >
              Reload BuildSmart
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
