import React, { useMemo, useRef, useState } from 'react';
import { Play } from 'lucide-react';

interface PromoChapter {
  id: string;
  shortLabel: string;
  caption: string;
  startSec: number;
}

const DEMO_CHAPTERS: PromoChapter[] = [
  {
    id: 'house-cost',
    shortLabel: '1. Quote & Cashflow',
    caption: '1/4 · Choose your path, estimate a house build & view 4-phase cashflow',
    startSec: 0,
  },
  {
    id: 'audit-scan',
    shortLabel: '2. Audit & Plan Scan',
    caption: '2/4 · Catch overpriced fundi quotes & scan PNG/PDF floor plans',
    startSec: 25,
  },
  {
    id: 'trades-swaps',
    shortLabel: '3. 12 Trades & Swaps',
    caption: '3/4 · All 12 Kenyan trades, county rates, PDF/WhatsApp & Save Swaps',
    startSec: 52.5,
  },
  {
    id: 'workspace',
    shortLabel: '4. Workspace & Branding',
    caption: '4/4 · Cloud Workspace sync, receipt recovery & company PDF branding',
    startSec: 86.5,
  },
];

export const PromoVideoShowcase: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [currentTime, setCurrentTime] = useState(0);

  const activeChapterIndex = useMemo(() => {
    let idx = 0;
    for (let i = 0; i < DEMO_CHAPTERS.length; i++) {
      if (currentTime >= DEMO_CHAPTERS[i].startSec - 0.15) {
        idx = i;
      }
    }
    return idx;
  }, [currentTime]);

  const activeChapter = DEMO_CHAPTERS[activeChapterIndex] || DEMO_CHAPTERS[0];

  const handleSelectChapter = (startSec: number) => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.currentTime = startSec;
    setCurrentTime(startSec);
    void vid.play().catch(() => {
      // ignore autoplay block if user hasn't interacted
    });
  };

  return (
    <div className="space-y-2.5">
      {/* Header bar with live synced caption */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-amber-500/20 text-amber-900">
            <Play className="h-3.5 w-3.5 fill-current" />
          </span>
          <p className="text-xs sm:text-sm font-bold text-[#1C1917] truncate">
            {activeChapter.caption}
          </p>
        </div>
        <span className="shrink-0 font-mono-nums text-[11px] font-bold text-[#57534E]">
          2:12 Walkthrough
        </span>
      </div>

      {/* Crisp video frame */}
      <div className="flex justify-center rounded-xl border border-[#E7E0D5] bg-[#1C1917] p-1.5 sm:p-2">
        <div className="w-full aspect-[1440/774] overflow-hidden rounded-lg bg-[#1C1917] shadow-md">
          <video
            ref={videoRef}
            src="/assets/buildsmart-demo-2m.mp4"
            poster="/assets/buildsmart-ad-poster.jpg"
            autoPlay
            muted
            loop
            playsInline
            controls
            preload="metadata"
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            aria-label="BuildSmart Kenya 2-minute walkthrough video"
            className="h-full w-full object-contain"
          />
        </div>
      </div>

      {/* Interactive chapter jump bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        {DEMO_CHAPTERS.map((ch, idx) => {
          const isActive = idx === activeChapterIndex;
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => handleSelectChapter(ch.startSec)}
              className={`rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-bold transition ${
                isActive
                  ? 'border-[#D97706] bg-[#F59E0B]/20 text-[#1C1917] shadow-2xs'
                  : 'border-[#E7E0D5] bg-[#F4EFE6] text-[#57534E] hover:border-[#C8BFAF] hover:bg-[#EAE2D3] hover:text-[#1C1917]'
              }`}
            >
              {ch.shortLabel}
            </button>
          );
        })}
      </div>
    </div>
  );
};
