import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, FileText, MapPin, ShieldCheck, X } from 'lucide-react';

interface ProjectStoryStep {
  step: string;
  who: string;
  dateLabel: string;
  note: string;
}

interface QuoteComparisonRow {
  item: string;
  quoted: string;
  fairPrice: string;
}

export interface CaseStudyPreset {
  id: string;
  title: string;
  location: string;
  houseSize: string;
  highlight: string;
  summary: string;
  specLine: string;
  comparisonRows: ReadonlyArray<QuoteComparisonRow>;
  outcomeLabel: string;
  outcomeValue: string;
  lessonTip: string;
  storySteps: ReadonlyArray<ProjectStoryStep>;
}

export const REAL_USE_CASE_PRESETS: ReadonlyArray<CaseStudyPreset> = [
  {
    id: 'kiambu-bungalow',
    title: '3-Bedroom Bungalow',
    location: 'Kiambu County',
    houseSize: '115 sq m',
    highlight: 'KES 4.20M Total Cost',
    summary: 'Complete material and labour breakdown on firm red soil without hidden extras.',
    specLine: '115 sq m · Firm Red Soil · Machine-Cut Stone · Box Profile Mabati',
    comparisonRows: [
      { item: 'Foundation & Digging', quoted: 'KES 1,080,000', fairPrice: 'KES 890,000' },
      { item: 'Walls, Concrete & Roof', quoted: 'KES 2,480,000', fairPrice: 'KES 2,140,000' },
      { item: 'Wiring, Plumbing & Tiles', quoted: 'KES 1,290,000', fairPrice: 'KES 1,170,000' },
    ],
    outcomeLabel: 'Money Saved',
    outcomeValue: 'KES 650,000',
    lessonTip:
      'Making the veranda floor thinner than the main house slab saved 84 bags of cement with zero issue.',
    storySteps: [
      {
        step: '01. Fundi First Price',
        who: 'Builder Lump Sum',
        dateLabel: '14 Mar · Morning',
        note: 'Builder asked for KES 4.85M total without listing exact stone counts or ballast lorries.',
      },
      {
        step: '02. Price Check',
        who: 'Kiambu Yard Rates',
        dateLabel: '14 Mar · Midday',
        note: 'Found KES 650,000 extra in overstated ballast and thick concrete on the veranda.',
      },
      {
        step: '03. Final Agreement',
        who: 'Agreed Budget',
        dateLabel: '14 Mar · Afternoon',
        note: 'Settled at KES 4.22M total with the owner paying the Kikuyu hardware yard directly.',
      },
    ],
  },
  {
    id: 'kajiado-black-cotton',
    title: 'Black Cotton Soil Check',
    location: 'Kajiado County',
    houseSize: '128 sq m',
    highlight: 'Foundation Check',
    summary: 'Deep foundation digging and steel mesh pricing to prevent cracked walls after rains.',
    specLine: '128 sq m · Deep Clay Soil (1.4m) · Reinforced Ground Beam',
    comparisonRows: [
      { item: 'Deep Trench Digging (1.4m)', quoted: 'KES 140,000', fairPrice: 'KES 215,000' },
      { item: 'Hardcore, Sheet & Mesh', quoted: 'KES 310,000', fairPrice: 'KES 495,000' },
      { item: 'Foundation Steel Bars', quoted: 'KES 220,000', fairPrice: 'KES 340,000' },
    ],
    outcomeLabel: 'Safe Foundation Cost',
    outcomeValue: 'KES 1,050,000',
    lessonTip:
      'Never dig shallow trenches on Kitengela clay soil—spending right on foundation now avoids KES 1.5M+ wall repairs later.',
    storySteps: [
      {
        step: '01. Initial Fundi Quote',
        who: 'Shallow Trench Plan',
        dateLabel: '02 Apr · 2:20 PM',
        note: 'First KES 670k estimate assumed shallow 2-foot digging and skipped floor steel mesh.',
      },
      {
        step: '02. Soil Cost Check',
        who: 'Kajiado Clay Adjustment',
        dateLabel: '02 Apr · 2:25 PM',
        note: 'Added deep digging to hard ground, 4 lorries of hardcore stones, damp sheet, and floor mesh.',
      },
      {
        step: '03. Site Progress',
        who: 'Foreman Update',
        dateLabel: '03 Apr · 8:45 AM',
        note: 'Reached hard rock at 1.35m and ordered 28 heavy steel bars matching the build list.',
      },
    ],
  },
  {
    id: 'ruiru-diaspora-audit',
    title: 'Overseas Owner Quote Check',
    location: 'Ruiru, Kiambu',
    houseSize: '185 sq m',
    highlight: 'Saved KES 780,000',
    summary: 'Homeowner abroad checked contractor material prices against 2026 Ruiru yard rates.',
    specLine: '185 sq m · 4-Bed Two-Storey · Stone-Coated Roof · Red Soil',
    comparisonRows: [
      { item: 'Steel Bars (D12 / D10)', quoted: 'KES 1,450 / bar', fairPrice: 'KES 1,080 / bar' },
      { item: 'Timber Props & Boards', quoted: 'KES 460,000', fairPrice: 'KES 275,000' },
      { item: 'Builder Labour Charge', quoted: '42% Markup', fairPrice: '25% Standard' },
    ],
    outcomeLabel: 'Overcharge Stopped',
    outcomeValue: 'KES 780,000',
    lessonTip:
      'Paying hardware shops directly via M-Pesa while paying fundis for labour only stops hidden material markups.',
    storySteps: [
      {
        step: '01. Quote Uploaded',
        who: 'Owner in UK',
        dateLabel: '19 May · 11:05 AM',
        note: 'Checked a KES 7.95M WhatsApp quote sent for the upper floor slab and walling.',
      },
      {
        step: '02. Price Comparison',
        who: 'Ruiru Yard Rates',
        dateLabel: '19 May · 11:08 AM',
        note: 'Spotted KES 370 extra per steel bar plus double-charged scaffolding hire.',
      },
      {
        step: '03. Updated Contract',
        who: 'Final Deal',
        dateLabel: '20 May · 10:15 AM',
        note: 'Total agreed at KES 7.17M with steel bought straight from the Eastern Bypass yard.',
      },
    ],
  },
  {
    id: 'nakuru-rental-block',
    title: '6-Unit Bedsitter Block',
    location: 'Nakuru County',
    houseSize: '168 sq m',
    highlight: 'KES 4.85M Materials',
    summary: 'Cement, ballast, stone, and steel estimate for a 6-door rental property.',
    specLine: '168 sq m · 6 Rental Units · Flat Concrete Roof · Standard Trim',
    comparisonRows: [
      { item: 'Cement & Ballast (1,140 bags)', quoted: 'KES 1,560,000', fairPrice: 'KES 1,380,000' },
      { item: 'Steel Bars & Floor Mesh', quoted: 'KES 1,040,000', fairPrice: 'KES 960,000' },
      { item: 'Walls, Doors & Plumbing', quoted: 'KES 2,710,000', fairPrice: 'KES 2,510,000' },
    ],
    outcomeLabel: 'Fair Nakuru Cost',
    outcomeValue: 'KES 4,850,000',
    lessonTip:
      'Casting a flat concrete roof costs ~KES 520k more upfront, but lets you add 6 more upstairs units next year.',
    storySteps: [
      {
        step: '01. Roof Option Check',
        who: 'Kiamunyi Investor',
        dateLabel: '08 Jun · 4:10 PM',
        note: 'Compared iron sheet roofing against a concrete slab roof for future upstairs expansion.',
      },
      {
        step: '02. Local Quarry Savings',
        who: 'Nakuru Yard Check',
        dateLabel: '08 Jun · 4:15 PM',
        note: 'Cheaper local stone and ballast delivery in Nakuru cut concrete costs by ~6% vs Nairobi.',
      },
      {
        step: '03. Final Build List',
        who: 'Ready to Build',
        dateLabel: '09 Jun · 9:30 AM',
        note: 'Locked full material schedule cleanly at KES 4.85M for all 6 units.',
      },
    ],
  },
  {
    id: 'kisumu-roofing-finishing',
    title: 'Roofing & Finishing',
    location: 'Kisumu County',
    houseSize: '155 sq m',
    highlight: 'Saved 31 Iron Sheets',
    summary: 'Timber trusses, Gauge 28 mabati, wall plastering, and floor tile quantities.',
    specLine: '155 sq m Roof · G28 Matte Box Profile · Treated Cypress Timber',
    comparisonRows: [
      { item: 'G28 Roofing Sheets (3m)', quoted: '95 Sheets', fairPrice: '64 Sheets (+18 Ridge)' },
      { item: 'Treated Roof Timber', quoted: 'KES 295,000', fairPrice: 'KES 245,000' },
      { item: 'Plaster, Ceiling & Tiles', quoted: 'KES 580,000', fairPrice: 'KES 512,000' },
    ],
    outcomeLabel: 'Over-Order Avoided',
    outcomeValue: 'KES 207,000',
    lessonTip:
      'Always check net sheet width after overlaps before paying your roofing deposit so extra sheets aren’t wasted.',
    storySteps: [
      {
        step: '01. Fundi Material List',
        who: 'Milimani Homeowner',
        dateLabel: '22 Jul · 8:40 AM',
        note: 'Fundi asked for 95 sheets of Gauge 28 mabati and untreated softwood roof timber.',
      },
      {
        step: '02. Roof Area Check',
        who: 'Kisumu Yard Rates',
        dateLabel: '22 Jul · 8:45 AM',
        note: '155 sq m roof needs only 64 sheets + 18 ridge caps—trimmed 31 excess sheets.',
      },
      {
        step: '03. Yard Delivery',
        who: 'Approved Order',
        dateLabel: '22 Jul · 10:10 AM',
        note: 'Switched to treated cypress for lake humidity and included a 10% tile cutting buffer.',
      },
    ],
  },
];

export const RealUseCasesSection: React.FC = () => {
  const [activePreset, setActivePreset] = useState<CaseStudyPreset | null>(null);

  useEffect(() => {
    if (!activePreset) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActivePreset(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activePreset]);

  return (
    <section aria-labelledby="real-use-cases-heading" className="space-y-4">
      {/* Header matching "How BuildSmart Kenya Works" dark translucent strip */}
      <div className="rounded-xl bg-gradient-to-r from-stone-950/75 via-stone-950/50 to-transparent px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <h2
          id="real-use-cases-heading"
          className="text-lg sm:text-xl font-extrabold text-[#FAF7F2] tracking-tight [text-shadow:0_1px_6px_rgba(12,10,9,0.75)]"
        >
          Real Kenyan Build Stories &amp; Price Checks
        </h2>
        <span className="text-xs sm:text-sm font-semibold text-[#FAF7F2]/90">
          Click any project to see what it really cost
        </span>
      </div>

      {/* Balanced 3-Column Grid matching the 4-step card surface */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 items-stretch">
        {REAL_USE_CASE_PRESETS.map((item) => (
          <article
            key={item.id}
            className="flex flex-col justify-between rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/93 backdrop-blur-md p-4 shadow-sm transition hover:bg-[#F7F3EB] hover:border-[#C5BBA9]"
          >
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs text-[#57534E]">
                <span className="font-semibold text-[#1C1917]">{item.location}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-nums tabular-nums">{item.houseSize}</span>
              </div>

              <h3 className="text-sm sm:text-[15px] font-bold text-[#1C1917] leading-snug">
                {item.title}
              </h3>

              <div className="text-xs sm:text-sm font-extrabold text-[#B45309] font-mono-nums tabular-nums">
                {item.highlight}
              </div>

              <p className="text-xs sm:text-[13px] text-[#44403C] leading-relaxed">{item.summary}</p>
            </div>

            <div className="pt-3 mt-3 border-t border-[#D6CEC0]/70 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setActivePreset(item)}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-amber-900 hover:text-[#1C1917] transition whitespace-nowrap"
              >
                <FileText className="h-3.5 w-3.5 shrink-0" />
                <span>See Cost Breakdown</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </button>
            </div>
          </article>
        ))}

        {/* 6th Balanced Summary Card matching same warm stone card look */}
        <article className="flex flex-col justify-between rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/93 backdrop-blur-md p-4 shadow-sm">
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#B45309]">
              2026 Kenya Price Facts
            </div>
            <h3 className="text-sm sm:text-[15px] font-bold text-[#1C1917] leading-snug headline-balance">
              Why Fundi Quotes Differ Across Counties
            </h3>
            <p className="text-xs sm:text-[13px] text-[#44403C] leading-relaxed">
              Most inflated quotes come from transport markups, extra steel bars, or missing
              deep-foundation costs on clay soil plots.
            </p>
          </div>

          <div className="mt-3 pt-3 border-t border-[#D6CEC0]/70 grid grid-cols-3 gap-2 text-center font-mono-nums tabular-nums">
            <div>
              <div className="text-sm sm:text-base font-extrabold text-[#1C1917]">47</div>
              <div className="text-[11px] text-[#57534E]">Counties</div>
            </div>
            <div>
              <div className="text-sm sm:text-base font-extrabold text-[#1C1917]">12</div>
              <div className="text-[11px] text-[#57534E]">Trades</div>
            </div>
            <div>
              <div className="text-sm sm:text-base font-extrabold text-emerald-800">11–18%</div>
              <div className="text-[11px] text-[#57534E]">Saved</div>
            </div>
          </div>
        </article>
      </div>

      {/* Compact Two-Column Cost Breakdown Modal in Plain English */}
      {activePreset && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/55 p-3 sm:p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="case-study-modal-title"
          onClick={() => setActivePreset(null)}
        >
          <div
            className="w-full max-w-3xl rounded-2xl border border-[#D6CEC0] bg-[#FAF7F2] p-5 text-[#1C1917] shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Compact Header */}
            <div className="flex items-start justify-between gap-3 border-b border-[#E7E0D5] pb-3">
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[#57534E]">
                  <span className="inline-flex items-center gap-1 font-bold text-[#B45309]">
                    <MapPin className="h-3.5 w-3.5" />
                    {activePreset.location}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{activePreset.specLine}</span>
                </div>
                <h3
                  id="case-study-modal-title"
                  className="text-lg sm:text-xl font-extrabold text-[#1C1917]"
                >
                  {activePreset.title} — Price Comparison
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActivePreset(null)}
                className="shrink-0 rounded-lg p-1.5 text-[#57534E] hover:bg-[#EAE2D3] hover:text-[#1C1917] transition"
                aria-label="Close cost breakdown"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Compact Two-Column Body */}
            <div className="grid gap-4 md:grid-cols-12 items-start">
              {/* Left Column: Price Comparison Table */}
              <div className="md:col-span-6 space-y-3">
                <div className="rounded-xl border border-[#E7E0D5] bg-[#FFFFFF] overflow-hidden">
                  <div className="px-3.5 py-2 border-b border-[#E7E0D5] bg-[#F5F2EB] flex items-center justify-between text-xs font-bold text-[#57534E]">
                    <span>Work Area</span>
                    <div className="flex gap-4">
                      <span>Quoted</span>
                      <span className="text-[#1C1917]">Fair Price</span>
                    </div>
                  </div>
                  <div className="divide-y divide-[#F0EAE0] text-xs sm:text-sm">
                    {activePreset.comparisonRows.map((row) => (
                      <div
                        key={row.item}
                        className="px-3.5 py-2 flex items-center justify-between gap-2"
                      >
                        <span className="font-medium text-[#1C1917] truncate">{row.item}</span>
                        <div className="flex items-center gap-3 shrink-0 font-mono-nums tabular-nums">
                          <span className="text-[#78716C] line-through">{row.quoted}</span>
                          <span className="font-bold text-[#1C1917]">{row.fairPrice}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="px-3.5 py-2.5 border-t border-[#E7E0D5] bg-[#FAF7F2] flex items-center justify-between gap-2 text-xs sm:text-sm">
                    <span className="font-bold text-[#57534E]">{activePreset.outcomeLabel}</span>
                    <span className="text-sm sm:text-base font-extrabold text-emerald-800 font-mono-nums tabular-nums">
                      {activePreset.outcomeValue}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-2 rounded-xl border border-emerald-700/20 bg-emerald-50/75 px-3.5 py-2.5 text-xs sm:text-sm text-emerald-950 leading-relaxed">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
                  <span>
                    <strong className="font-bold">Builder Tip:</strong> {activePreset.lessonTip}
                  </span>
                </div>
              </div>

              {/* Right Column: Plain Step-by-Step Story */}
              <div className="md:col-span-6 rounded-xl border border-[#E7E0D5] bg-[#FFFFFF] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between border-b border-[#E7E0D5] pb-2">
                  <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#1C1917]">
                    <ShieldCheck className="h-4 w-4 text-[#B45309]" />
                    <span>How This Check Went</span>
                  </span>
                </div>

                <div className="divide-y divide-[#F0EAE0] space-y-2">
                  {activePreset.storySteps.map((entry, idx) => (
                    <div
                      key={entry.step}
                      className={idx > 0 ? 'pt-2 space-y-0.5' : 'space-y-0.5'}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                        <span className="font-bold text-[#1C1917]">{entry.step}</span>
                        <span className="text-xs text-[#78716C]">
                          {entry.who} · {entry.dateLabel}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-[#44403C] leading-snug">{entry.note}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer Action */}
            <div className="flex items-center justify-between gap-3 border-t border-[#E7E0D5] pt-3">
              <span className="text-xs text-[#78716C]">
                Based on real 2026 Kenyan hardware yard &amp; labour rates
              </span>
              <button
                type="button"
                onClick={() => setActivePreset(null)}
                className="shrink-0 whitespace-nowrap rounded-xl bg-[#1C1917] px-4 py-2 text-xs sm:text-sm font-bold text-[#FAF7F2] transition hover:bg-[#33302E]"
              >
                Close Window
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
