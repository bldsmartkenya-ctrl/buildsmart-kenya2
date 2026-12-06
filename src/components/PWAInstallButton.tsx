import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../lib/pwa';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#C8BFAF] bg-[#EAE2D3] px-2.5 py-1.5 text-xs font-semibold text-[#1C1917] hover:bg-[#DFD5C3] hover:border-[#C5BBA9] transition whitespace-nowrap"
        title="Install BuildSmart Kenya App"
      >
        <Download className="h-3.5 w-3.5 text-amber-800" />
        <span className="hidden sm:inline">Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#C8BFAF] bg-[#EAE2D3] px-2.5 py-1.5 text-xs font-semibold text-[#1C1917] hover:bg-[#DFD5C3] hover:border-[#C5BBA9] transition whitespace-nowrap"
        >
          <Share className="h-3.5 w-3.5 text-amber-800" />
          <span className="hidden sm:inline">Install App</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-label="Install BuildSmart Kenya on iPhone or iPad"
          >
            <div className="w-full max-w-sm rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6] p-5 text-[#1C1917] shadow-2xl space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#1C1917]">Install on iPhone / iPad</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="rounded-lg p-1 text-[#78716C] hover:bg-[#EAE2D3] hover:text-[#1C1917]"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="list-decimal pl-4 space-y-1.5 text-xs text-[#57534E]">
                <li>
                  Tap the <strong className="text-[#1C1917]">Share</strong> button in Safari&apos;s
                  toolbar.
                </li>
                <li>
                  Scroll down and tap <strong className="text-[#1C1917]">Add to Home Screen</strong>.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full rounded-xl bg-[#F59E0B] py-2 text-xs font-bold text-[#1C1917] hover:bg-[#D97706] transition"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
