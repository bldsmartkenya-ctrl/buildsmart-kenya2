import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

interface FaqItem {
  index: string;
  question: string;
  topic: string;
  answer: string;
}

const HOME_FAQ_ITEMS: ReadonlyArray<FaqItem> = [
  {
    index: '01.',
    question: 'How do you calculate material and labour costs for my county?',
    topic: '47 Counties · Delivery & Labour',
    answer:
      'We start from current 2026 Nairobi hardware prices and adjust for transport distance and local labour rates in every Kenyan county—for example, stone and ballast cost less near Nakuru quarries while remote towns include extra delivery costs.',
  },
  {
    index: '02.',
    question: 'Does the calculator adjust for Black Cotton Soil vs. Red Soil?',
    topic: 'Soil & Foundation Depth',
    answer:
      'Yes. Firm red soil uses standard 2-foot foundation trenches, while Black Cotton Clay automatically prices deeper digging down to firm ground plus hardcore stones, waterproof sheeting, and extra steel bars so your walls do not crack.',
  },
  {
    index: '03.',
    question: 'Can I use this quote for personal budgeting and bank or SACCO loans?',
    topic: 'Personal Budget & Planning',
    answer:
      'Yes. Your instant PDF gives you a clear, realistic budget before hiring a fundi or buying cement and steel. If your county office or bank later asks for stamped tender paperwork, you can request a registered Quantity Surveyor check right inside Workspace.',
  },
  {
    index: '04.',
    question: 'Can I upload a WhatsApp floor plan photo or a fundi quote to check it?',
    topic: 'Floor Plan & Quote Check',
    answer:
      'Yes. Upload any house plan PDF or clear WhatsApp picture to automatically estimate room sizes and materials, or upload a contractor quote to quickly spot overpriced cement, steel bars, or extra roofing sheets.',
  },
  {
    index: '05.',
    question: 'Is my first quote free, and how do M-Pesa downloads work?',
    topic: 'Free Trial & M-Pesa',
    answer:
      'Your first 120 sq m house quote PDF is completely free. Paid Project Passes (KES 350) and Pro plans unlock instantly via M-Pesa or Card, and you can re-download your saved quotes and Excel trackers anytime from Workspace.',
  },
];

export const HomeFaqSection: React.FC = () => {
  // Clean collapsed-by-default accordion
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const toggleIndex = (idx: number) => {
    setOpenIndex((prev) => (prev === idx ? null : idx));
  };

  return (
    <section id="faq" aria-labelledby="home-faq-heading" className="space-y-4">
      <div className="rounded-xl bg-gradient-to-r from-stone-950/75 via-stone-950/50 to-transparent px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <h2
          id="home-faq-heading"
          className="text-lg sm:text-xl font-extrabold text-[#FAF7F2] tracking-tight [text-shadow:0_1px_6px_rgba(12,10,9,0.75)]"
        >
          Frequently Asked Questions
        </h2>
        <span className="text-xs sm:text-sm font-semibold text-[#FAF7F2]/90">
          Click any question to read the answer
        </span>
      </div>

      <div className="divide-y divide-[#D6CEC0] rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/95 backdrop-blur-md shadow-md overflow-hidden">
        {HOME_FAQ_ITEMS.map((item, idx) => {
          const isOpen = openIndex === idx;
          return (
            <div key={item.question}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggleIndex(idx)}
                className="flex w-full items-center justify-between gap-4 px-4 py-3 sm:py-3.5 text-left hover:bg-[#FAF7F2]/80 transition-colors"
              >
                <span className="text-xs sm:text-sm font-bold text-[#1C1917] min-w-0">
                  <span className="font-mono-nums text-[#B45309] mr-1.5">{item.index}</span>
                  {item.question}
                </span>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="hidden md:inline text-[11px] font-medium text-[#57534E]">
                    {item.topic}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-[#57534E] transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#1C1917]' : ''
                    }`}
                  />
                </div>
              </button>
              {isOpen && (
                <div className="px-4 pb-3 pt-2 border-t border-[#E7E0D5] bg-[#FAF7F2]">
                  <p className="text-xs sm:text-sm text-[#44403C] leading-relaxed max-w-4xl">
                    {item.answer}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
