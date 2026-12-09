import React, { useMemo, useRef, useState } from 'react';
import { Film, Play } from 'lucide-react';

interface PromoChapter {
  id: string;
  shortLabel: string;
  caption: string;
  startSec: number;
}

const HIGHLIGHT_CHAPTERS: PromoChapter[] = [
  {
    id: 'house-cost',
    shortLabel: '1. House Cost',
    caption: '1/4 · Pick County, Soil & Roof — instant KSh estimate & 4-phase cashflow',
    startSec: 0,
  },
  {
    id: 'audit-scan',
    shortLabel: '2. Audit & Scan',
    caption: '2/4 · Catch overpriced fundi quotes & scan PNG/PDF floor plans',
    startSec: 9.4,
  },
  {
    id: 'trades-swaps',
    shortLabel: '3. Trades & Swaps',
    caption: '3/4 · All 12 trade calculators, smart save-money swaps & PDF/WhatsApp export',
    startSec: 19.6,
  },
  {
    id: 'workspace',
    shortLabel: '4. Workspace',
    caption: '4/4 · Cloud Workspace sync, Google Sheets & company PDF quote branding',
    startSec: 33.9,
  },
];

const FULL_CHAPTERS: PromoChapter[] = [
  {
    id: 'house-cost',
    shortLabel: '1. House Cost',
    caption: '1/4 · Quote Studio & 6Ws Trade Guide breakdown',
    startSec: 10.8,
  },
  {
    id: 'audit-scan',
    shortLabel: '2. Audit & Scan',
    caption: '2/4 · Anti-overcharge Fundi Quote Audit & Floor Plan scanner',
    startSec: 28.5,
  },
  {
    id: 'trades-swaps',
    shortLabel: '3. Trades & Swaps',
    caption: '3/4 · 12 Kenyan trade calculators, county rates & Save-Money Swaps',
    startSec: 52.5,
  },
  {
    id: 'workspace',
    shortLabel: '4. Workspace',
    caption: '4/4 · Cloud sync, receipt recovery & company PDF branding',
    startSec: 86.5,
  },
];

export const PromoVideoShowcase: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [mode, setMode] = useState<'highlight' | 'full'>('highlight');
  const [currentTime, setCurrentTime] = useState(0);

  const chapters = mode === 'highlight' ? HIGHLIGHT_CHAPTERS : FULL_CHAPTERS;
  const videoSrc =
    mode === 'highlight'
      ? '/assets/buildsmart-ad-highlight.mp4'
      : '/assets/aistudio/Recording_9_Dec_2026___11_08_bab2933f.mp4';

  const activeChapterIndex = useMemo(() => {
    let idx = 0;
    for (let i = 0; i < chapters.length; i++) {
      if (currentTime >= chapters[i].startSec - 0.15) {
        idx = i;
      }
    }
    return idx;
  }, [chapters, currentTime]);

  const activeChapter = chapters[activeChapterIndex] || chapters[0];

  const handleSelectChapter = (startSec: number) => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.currentTime = startSec;
    setCurrentTime(startSec);
    void vid.play().catch(() => {
      // ignore autoplay block if user hasn't interacted
    });
  };

  const handleSwitchMode = (nextMode: 'highlight' | 'full') => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setCurrentTime(0);
    window.setTimeout(() => {
      const vid = videoRef.current;
      if (vid) {
        vid.currentTime = 0;
        void vid.play().catch(() => {});
      }
    }, 40);
  };

  return (
    <div className="space-y-2.5">
      {/* Header bar with live synced caption + Highlight/Full toggle */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-amber-500/20 text-amber-900">
            <Play className="h-3.5 w-3.5 fill-current" />
          </span>
          <p className="text-xs sm:text-sm font-bold text-[#1C1917] truncate">
            {activeChapter.caption}
          </p>
        </div>

        <div
          className="inline-flex shrink-0 self-start sm:self-auto rounded-lg border border-[#D6CEC0] bg-[#EAE2D3] p-0.5 text-[11px] font-bold"
          role="group"
          aria-label="Demo video version"
        >
          <button
            type="button"
            onClick={() => handleSwitchMode('highlight')}
            className={`rounded-md px-2.5 py-1 transition ${
              mode === 'highlight'
                ? 'bg-[#1C1917] text-[#FAF7F2] shadow-xs'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            40s Highlight
          </button>
          <button
            type="button"
            onClick={() => handleSwitchMode('full')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
              mode === 'full'
                ? 'bg-[#1C1917] text-[#FAF7F2] shadow-xs'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            <Film className="h-3 w-3" />
            Full 2m Tour
          </button>
        </div>
      </div>

      {/* Crisp video frame */}
      <div className="flex justify-center rounded-xl border border-[#E7E0D5] bg-[#1C1917] p-1.5 sm:p-2">
        <div
          className={`w-full overflow-hidden rounded-lg bg-[#1C1917] shadow-md ${
            mode === 'highlight' ? 'aspect-[1440/774]' : 'aspect-video'
          }`}
        >
          <video
            ref={videoRef}
            key={videoSrc}
            src={videoSrc}
            poster="/assets/buildsmart-ad-poster.jpg"
            autoPlay
            muted
            loop
            playsInline
            controls
            preload="metadata"
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            aria-label="BuildSmart Kenya promo walkthrough video"
            className="h-full w-full object-contain"
          />
        </div>
      </div>

      {/* Interactive chapter jump bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        {chapters.map((ch, idx) => {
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
