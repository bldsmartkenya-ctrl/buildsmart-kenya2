import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../lib/pwa';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      className="fixed bottom-28 left-4 md:bottom-14 z-50 flex items-center gap-2 rounded-xl border border-amber-700/35 bg-[#F4EFE6]/95 backdrop-blur-md px-3.5 py-2 text-xs font-semibold text-amber-900 shadow-lg"
      role="status"
      aria-live="polite"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>Offline Mode — Calculators &amp; cached data ready</span>
    </div>
  );
};
