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
        <div className="min-h-screen bg-[#E8E0D2] text-[#1C1917] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#F4EFE6] border border-[#D6CEC0] rounded-xl p-6 space-y-4 shadow-xl">
            <h2 className="text-lg font-semibold text-[#1C1917]">
              Unable to complete request
            </h2>
            <p className="text-sm text-[#57534E] leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-[#F59E0B] hover:bg-[#D97706] text-[#1C1917] text-sm font-bold rounded-lg transition-colors"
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
