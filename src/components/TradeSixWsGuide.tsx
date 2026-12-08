import React, { useState } from 'react';
import { BookOpen, ChevronDown, UserCheck, HelpCircle, Calendar, MapPin, DollarSign, FileText } from 'lucide-react';
import { fmtKsh, TRADES } from '../data/kenyaCatalog';
import { TRADE_SIX_WS } from '../data/tradeSixWs';
import { getLiveTradeBaseRate, type LiveRatesMap } from '../lib/appsScriptSync';

interface TradeSixWsGuideProps {
  variant?: 'trade' | 'partner';
  tradeId?: string;
  countyName?: string;
  countyMultiplier?: number;
  liveRates?: LiveRatesMap | null;
  defaultOpen?: boolean;
}

export const TradeSixWsGuide: React.FC<TradeSixWsGuideProps> = ({
  variant = 'trade',
  tradeId = 'form07',
  countyMultiplier = 1,
  liveRates = null,
  defaultOpen = false,
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  const isPartner = variant === 'partner';
  const entry = TRADE_SIX_WS[tradeId] || TRADE_SIX_WS['form07'];
  const trade = TRADES.find((t) => t.id === tradeId) || TRADES[6];
  if (!isPartner && (!entry || !trade)) return null;

  const activeBaseRate = trade
    ? getLiveTradeBaseRate(trade.id, trade.baseRate, liveRates)
    : 0;
  const countyRate = Math.round(activeBaseRate * countyMultiplier);

  const heading = isPartner
    ? '6Ws Partner Guide: Land, SACCO, Chama & Shop Links'
    : `6Ws Trade Guide: ${trade.name}`;

  const subtitle = isPartner
    ? 'Quick guide to sharing free build quotes with your buyers & members'
    : 'Quick guide to cost, timing & who to hire';

  const cards = isPartner
    ? [
        {
          index: '01',
          title: 'What',
          icon: FileText,
          body: 'A free custom referral link that lets your plot buyers, SACCO members, and hardware walk-ins calculate real material and labour costs in 60 seconds.',
          highlight: false,
          badgeText: undefined,
        },
        {
          index: '02',
          title: 'Why',
          icon: HelpCircle,
          body: 'Buyers hesitate when they cannot picture total building costs. Giving them a realistic 2026 cost breakdown turns unsure inquiries into serious plot sales, loan applications, and shop orders.',
          highlight: false,
          badgeText: undefined,
        },
        {
          index: '03',
          title: 'Who (Built For)',
          icon: UserCheck,
          body: 'Built for Kenyan Land Companies, Housing SACCOs, Chamas, Hardware Shops, and Architectural or Design Studios guiding clients from plot or plan to construction.',
          highlight: false,
          specialWho: true,
          badgeText: undefined,
        },
        {
          index: '04',
          title: 'When',
          icon: Calendar,
          body: 'Share the moment a buyer asks "how much does it cost to build here?", applies for a construction loan, or visits your counter with a house plan.',
          highlight: false,
          badgeText: undefined,
        },
        {
          index: '05',
          title: 'Where',
          icon: MapPin,
          body: 'Paste your custom link on WhatsApp, Instagram bio, counter QR flyers, SACCO member portals, and plot brochures across all 47 counties.',
          highlight: false,
          badgeText: undefined,
        },
        {
          index: '06',
          title: 'Worth (Cost)',
          icon: DollarSign,
          body: 'Creating and sharing your partner link is 100% free—clients can also download their first 120 sq m quote PDF free before buying full passes (KES 350).',
          highlight: true,
          badgeText: 'Free to Share',
        },
      ]
    : [
        {
          index: '01',
          title: 'What',
          icon: FileText,
          body: entry.what,
          highlight: false,
          badgeText: undefined,
        },
        {
          index: '02',
          title: 'Why',
          icon: HelpCircle,
          body: entry.why,
          highlight: false,
          badgeText: undefined,
        },
        {
          index: '03',
          title: 'Who (Fundi / Expert)',
          icon: UserCheck,
          body: entry.who,
          highlight: false,
          specialWho: true,
          badgeText: undefined,
        },
        {
          index: '04',
          title: 'When',
          icon: Calendar,
          body: entry.when,
          highlight: false,
          badgeText: undefined,
        },
        {
          index: '05',
          title: 'Where',
          icon: MapPin,
          body: entry.where,
          highlight: false,
          badgeText: undefined,
        },
        {
          index: '06',
          title: 'Worth (Cost)',
          icon: DollarSign,
          body: entry.worth,
          highlight: true,
          badgeText: `~${fmtKsh(countyRate)} / ${trade.unit}`,
        },
      ];

  return (
    <div className="rounded-xl border border-[#3F3F46] bg-[#27272A] p-3.5 sm:p-4 shadow-lg space-y-2.5 text-[#F4F4F5]">
      {/* Header */}
      <div className="flex items-center justify-between gap-2.5 border-b border-[#3F3F46] pb-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F59E0B]/20 text-[#FBBF24] border border-[#F59E0B]/35">
            <BookOpen className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-[#FAFAFA] truncate">
              {heading}
            </h3>
            <p className="text-xs text-[#D4D4D8] truncate">
              {subtitle}
            </p>
          </div>
        </div>
      </div>

      {/* Collapsible Card Box */}
      <div className="rounded-lg border border-[#52525B] bg-[#3F3F46] overflow-hidden">
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          className="flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left transition hover:bg-[#52525B]/80"
        >
          <div className="flex min-w-0 items-center gap-2 text-xs sm:text-sm">
            <span className="font-bold text-[#FAFAFA]">
              What · Why · <span className="underline decoration-[#FBBF24] decoration-1.5 font-bold">Who</span> · When · Where · Worth
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 shrink-0 text-xs font-bold text-[#FBBF24] whitespace-nowrap bg-[#18181B] px-2.5 py-1 rounded-md border border-[#52525B]">
            <span>{isOpen ? 'Hide Guide' : 'Expand 6Ws'}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-150 ${
                isOpen ? 'rotate-180' : ''
              }`}
            />
          </span>
        </button>

        {isOpen && (
          <div className="border-t border-[#52525B] p-3 sm:p-4 bg-[#18181B]/80">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {cards.map((card) => {
                const IconComponent = card.icon;
                return (
                  <div
                    key={card.index}
                    className={`rounded-lg border p-3 space-y-1.5 shadow-2xs ${
                      card.specialWho
                        ? 'border-[#F59E0B]/55 bg-[#332B1E]'
                        : card.highlight
                        ? 'border-emerald-500/45 bg-[#1F2D27]'
                        : 'border-[#3F3F46] bg-[#27272A]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-[#3F3F46] pb-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <div className="h-5 w-5 rounded bg-[#F59E0B]/20 flex items-center justify-center text-[#FBBF24] shrink-0">
                          <IconComponent className="h-3 w-3" />
                        </div>
                        <div className="text-xs sm:text-sm font-bold text-[#FAFAFA] truncate">
                          <span className="font-mono text-[#FBBF24] mr-1">{card.index}.</span>
                          {card.title}
                        </div>
                      </div>
                      {card.badgeText && (
                        <span className="font-mono tabular-nums text-[11px] font-bold text-emerald-300 shrink-0 whitespace-nowrap bg-emerald-500/15 px-2 py-0.5 rounded border border-emerald-500/35">
                          {card.badgeText}
                        </span>
                      )}
                    </div>
                    <p className="text-xs leading-relaxed text-[#E4E4E7]">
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
