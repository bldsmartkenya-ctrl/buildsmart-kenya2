import React, { useState } from 'react';
import { BookOpen, ChevronDown, UserCheck, HelpCircle, Calendar, MapPin, DollarSign, FileText } from 'lucide-react';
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

  const entry = TRADE_SIX_WS[tradeId] || TRADE_SIX_WS['form07'];
  const trade = TRADES.find((t) => t.id === tradeId) || TRADES[6];
  if (!entry || !trade) return null;

  const activeBaseRate = getLiveTradeBaseRate(trade.id, trade.baseRate, liveRates);
  const countyRate = Math.round(activeBaseRate * countyMultiplier);

  const cards = [
    { index: '01', title: 'What', icon: FileText, body: entry.what, highlight: false },
    { index: '02', title: 'Why', icon: HelpCircle, body: entry.why, highlight: false },
    { index: '03', title: 'Who (Fundi / Expert)', icon: UserCheck, body: entry.who, highlight: false, specialWho: true },
    { index: '04', title: 'When', icon: Calendar, body: entry.when, highlight: false },
    { index: '05', title: 'Where', icon: MapPin, body: entry.where, highlight: false },
    { index: '06', title: 'Worth (Cost)', icon: DollarSign, body: entry.worth, highlight: true },
  ];

  return (
    <div className="rounded-xl border border-[#D6CEC0] bg-[#F4EFE6] p-3.5 sm:p-4 shadow-md space-y-2.5">
      {/* Header */}
      <div className="flex items-center justify-between gap-2.5 border-b border-[#D6CEC0] pb-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-800/15 text-amber-950 border border-amber-800/30">
            <BookOpen className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-[#1C1917] truncate">
              6Ws Trade Guide: {trade.name}
            </h3>
            <p className="text-xs text-[#57534E] truncate">
              Essential breakdown for {countyName}
            </p>
          </div>
        </div>
        <span className="text-xs font-bold text-amber-950 bg-amber-800/10 px-2.5 py-1 rounded-lg border border-amber-800/25 shrink-0 whitespace-nowrap">
          {countyName} ({countyMultiplier.toFixed(2)}×)
        </span>
      </div>

      {/* Collapsible Card Box */}
      <div className="rounded-lg border border-[#D6CEC0] bg-[#EAE2D3] overflow-hidden">
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          className="flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left transition hover:bg-[#E3DAC9]"
        >
          <div className="flex min-w-0 items-center gap-2 text-xs sm:text-sm">
            <span className="font-bold text-[#1C1917]">
              What · Why · <span className="underline decoration-amber-800 decoration-1.5 font-bold">Who</span> · When · Where · Worth
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 shrink-0 text-xs font-bold text-amber-950 whitespace-nowrap bg-[#F4EFE6] px-2.5 py-1 rounded-md border border-[#D6CEC0]">
            <span>{isOpen ? 'Hide Guide' : 'Expand 6Ws'}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-150 ${
                isOpen ? 'rotate-180' : ''
              }`}
            />
          </span>
        </button>

        {isOpen && (
          <div className="border-t border-[#D6CEC0] p-3 sm:p-4 bg-[#F4EFE6]">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {cards.map((card) => {
                const IconComponent = card.icon;
                return (
                  <div
                    key={card.index}
                    className={`rounded-lg border p-3 space-y-1.5 shadow-2xs ${
                      card.specialWho
                        ? 'border-amber-700/40 bg-[#FAF3E0]'
                        : card.highlight
                        ? 'border-amber-800/30 bg-[#FAF5EB]'
                        : 'border-[#D6CEC0] bg-[#EAE2D3]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-[#D6CEC0]/50 pb-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <div className="h-5 w-5 rounded bg-amber-800/15 flex items-center justify-center text-amber-950 shrink-0">
                          <IconComponent className="h-3 w-3" />
                        </div>
                        <div className="text-xs sm:text-sm font-bold text-[#1C1917] truncate">
                          <span className="font-mono text-amber-900 mr-1">{card.index}.</span>
                          {card.title}
                        </div>
                      </div>
                      {card.highlight && (
                        <span className="font-mono tabular-nums text-[11px] font-bold text-amber-950 shrink-0 whitespace-nowrap bg-amber-800/12 px-2 py-0.5 rounded border border-amber-800/25">
                          ~{fmtKsh(countyRate)} / {trade.unit}
                        </span>
                      )}
                    </div>
                    <p className="text-xs leading-relaxed text-[#44403C]">
                      {card.body}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
