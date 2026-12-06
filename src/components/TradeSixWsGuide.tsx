import React, { useState } from 'react';
import { BookOpen, ChevronDown } from 'lucide-react';
import { fmtKsh, TRADES } from '../data/kenyaCatalog';
import { TRADE_SIX_WS } from '../data/tradeSixWs';
import { getLiveTradeBaseRate, type LiveRatesMap } from '../lib/appsScriptSync';

interface TradeSixWsGuideProps {
  tradeId: string;
  countyName: string;
  countyMultiplier: number;
  liveRates?: LiveRatesMap | null;
  defaultOpen?: boolean;
}

export const TradeSixWsGuide: React.FC<TradeSixWsGuideProps> = ({
  tradeId,
  countyName,
  countyMultiplier,
  liveRates = null,
  defaultOpen = false,
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  const entry = TRADE_SIX_WS[tradeId];
  const trade = TRADES.find((t) => t.id === tradeId);
  if (!entry || !trade) return null;

  const activeBaseRate = getLiveTradeBaseRate(trade.id, trade.baseRate, liveRates);
  const countyRate = Math.round(activeBaseRate * countyMultiplier);

  const cards = [
    { index: '01', title: 'What', body: entry.what, highlight: false },
    { index: '02', title: 'Why', body: entry.why, highlight: false },
    { index: '03', title: 'Who', body: entry.who, highlight: false },
    { index: '04', title: 'When', body: entry.when, highlight: false },
    { index: '05', title: 'Where', body: entry.where, highlight: false },
    { index: '06', title: 'Worth (Cost)', body: entry.worth, highlight: true },
  ];

  return (
    <div className="rounded-xl border border-[#D6CEC0] bg-[#F4EFE6]/93 backdrop-blur-md shadow-sm overflow-hidden">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="flex w-full items-center justify-between gap-3 px-4 py-2 text-left transition hover:bg-[#EAE2D3]"
      >
        <div className="flex min-w-0 items-center gap-2 text-xs">
          <BookOpen className="h-3.5 w-3.5 text-amber-800 shrink-0" />
          <span className="font-bold text-[#1C1917] truncate">
            6Ws Guide · {trade.name}
          </span>
          <span className="hidden md:inline text-[#57534E] truncate">
            — What · Why · Who · When · Where · Worth ({countyName})
          </span>
        </div>
        <span className="inline-flex items-center gap-1 shrink-0 text-[11px] font-semibold text-amber-800 whitespace-nowrap">
          <span>{isOpen ? 'Hide 6Ws' : 'View 6Ws'}</span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform duration-150 ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </span>
      </button>

      {isOpen && (
        <div className="border-t border-[#D6CEC0] p-4 bg-[#EAE2D3]">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {cards.map((card) => (
              <div
                key={card.index}
                className="rounded-xl border border-[#D6CEC0] bg-[#F4EFE6] p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[#1C1917]">
                    <span className="font-mono-nums text-amber-800">{card.index}.</span>{' '}
                    {card.title}
                  </div>
                  {card.highlight && (
                    <span className="font-mono-nums tabular-nums text-[11px] font-bold text-amber-800 whitespace-nowrap">
                      ~{fmtKsh(countyRate)} / {trade.unit}
                    </span>
                  )}
                </div>
                <p className="text-xs leading-relaxed text-[#57534E]">{card.body}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
