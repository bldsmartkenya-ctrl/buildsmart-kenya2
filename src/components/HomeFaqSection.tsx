import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

interface FaqItem {
  question: string;
  answer: string;
}

const HOME_FAQ_ITEMS: ReadonlyArray<FaqItem> = [
  {
    question: 'How accurate are the 2026 county rates?',
    answer:
      'Rates are calibrated directly against hardware prices and official BORAQS/county labor guidelines across all 47 counties.',
  },
  {
    question: 'Is the first quotation really free?',
    answer:
      'Yes, your first comprehensive 120 m² architectural quote PDF is completely free.',
  },
  {
    question: 'Can I upload a floor plan drawing?',
    answer:
      'Yes, upload any architectural floor plan PDF or WhatsApp image to extract quantities.',
  },
  {
    question: 'What is included in the full BoQ report?',
    answer:
      'Itemized material quantities, labor costs, transport estimates, and county-specific soil adjustments across all 12 construction trades.',
  },
];

export const HomeFaqSection: React.FC = () => {
  // All top 4 questions expanded and readable by default
  const [openIndices, setOpenIndices] = useState<number[]>([0, 1, 2, 3]);

  const toggleIndex = (idx: number) => {
    setOpenIndices((prev) =>
      prev.includes(idx) ? prev.filter((item) => item !== idx) : [...prev, idx]
    );
  };

  return (
    <section
      id="faq"
      aria-labelledby="home-faq-heading"
      className="rounded-2xl border border-[#D6CEC0] bg-[#F5F2EB]/96 backdrop-blur-md p-6 sm:p-8 shadow-md space-y-5"
    >
      <div className="space-y-1">
        <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#B45309]">
          Common Questions
        </p>
        <h2
          id="home-faq-heading"
          className="text-2xl sm:text-3xl font-extrabold text-[#1C1917] tracking-tight"
        >
          Frequently Asked Questions
        </h2>
      </div>

      <div className="divide-y divide-[#E7E0D5] rounded-xl border border-[#E7E0D5] bg-[#FFFDF9]">
        {HOME_FAQ_ITEMS.map((item, idx) => {
          const isOpen = openIndices.includes(idx);
          return (
            <div key={item.question} className="px-5 py-4">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggleIndex(idx)}
                className="flex w-full items-center justify-between gap-4 text-left"
              >
                <span className="text-base sm:text-lg font-bold text-[#1C1917]">
                  {item.question}
                </span>
                <ChevronDown
                  className={`h-5 w-5 shrink-0 text-[#57534E] transition-transform duration-200 ${
                    isOpen ? 'rotate-180 text-[#1C1917]' : ''
                  }`}
                />
              </button>
              {isOpen && (
                <p className="mt-2.5 text-sm sm:text-base text-[#44403C] leading-relaxed">
                  {item.answer}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
