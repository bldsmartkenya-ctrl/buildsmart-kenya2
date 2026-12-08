import React from 'react';
import type { EstimateInput } from '../data/kenyaCatalog';

export interface CaseStudyPreset {
  id: string;
  title: string;
  location: string;
  metric: string;
  description: string;
  specPatch: Partial<EstimateInput>;
}

export const REAL_USE_CASE_PRESETS: ReadonlyArray<CaseStudyPreset> = [
  {
    id: 'kiambu-bungalow',
    title: '3-Bedroom Bungalow',
    location: 'Kiambu County',
    metric: 'KES 4.2M BoQ',
    description: 'Full 12-trade bill of quantities generated with red soil parameters.',
    specPatch: {
      mode: 'space-builder',
      countyCode: '022',
      houseType: 'bungalow',
      bedrooms: 3,
      bathrooms: 2,
      livingSize: 'standard',
      soilCode: 'red-firm',
      roofType: 'pitched-mabati',
      finishTier: 'standard',
      includeMep: true,
      overrideSqm: undefined,
    },
  },
  {
    id: 'kajiado-black-cotton',
    title: 'Black Cotton Soil Check',
    location: 'Kajiado County',
    metric: 'Foundation Audit',
    description: 'Calculated deep strip foundation costs avoiding costly site structural failure.',
    specPatch: {
      mode: 'space-builder',
      countyCode: '034',
      houseType: 'bungalow',
      bedrooms: 3,
      bathrooms: 2,
      livingSize: 'standard',
      soilCode: 'deep-black-cotton',
      roofType: 'pitched-mabati',
      finishTier: 'standard',
      includeMep: true,
      overrideSqm: undefined,
    },
  },
  {
    id: 'ruiru-diaspora-audit',
    title: 'Diaspora Fundi Audit',
    location: 'Ruiru, Kiambu',
    metric: 'Saved KES 780,000',
    description: 'Diaspora homeowner benchmarked contractor quotation against 2026 county rates.',
    specPatch: {
      mode: 'space-builder',
      countyCode: '022',
      houseType: 'maisonette',
      bedrooms: 4,
      bathrooms: 3,
      livingSize: 'spacious',
      soilCode: 'red-firm',
      roofType: 'stone-coated',
      finishTier: 'standard',
      includeMep: true,
      overrideSqm: undefined,
    },
  },
  {
    id: 'nakuru-rental-block',
    title: '6-Unit Rental Block',
    location: 'Nakuru County',
    metric: 'Materials Estimate',
    description: 'Estimated structural concrete, masonry, and reinforcement steel for multi-family build.',
    specPatch: {
      mode: 'space-builder',
      countyCode: '032',
      houseType: 'bedsitter',
      bedrooms: 6,
      bathrooms: 6,
      livingSize: 'compact',
      soilCode: 'red-firm',
      roofType: 'flat-slab',
      finishTier: 'economy',
      includeMep: true,
      overrideSqm: undefined,
    },
  },
  {
    id: 'kisumu-roofing-finishing',
    title: 'Roofing & Finishing',
    location: 'Kisumu County',
    metric: 'Trade-Specific Quote',
    description: 'Priced timber truss, sheet roofing, tiling, and plastering for local bungalow.',
    specPatch: {
      mode: 'form01',
      countyCode: '042',
      soilCode: 'red-firm',
      singleTradeQty: 155,
      overrideSqm: undefined,
    },
  },
];

interface RealUseCasesSectionProps {
  onSelectCaseStudy: (preset: CaseStudyPreset) => void;
}

export const RealUseCasesSection: React.FC<RealUseCasesSectionProps> = ({
  onSelectCaseStudy,
}) => {
  return (
    <section aria-labelledby="real-use-cases-heading" className="space-y-4">
      <div className="rounded-2xl border-2 border-[#D6CEC0] bg-[#F5F2EB] px-6 py-4 shadow-md space-y-1">
        <h2
          id="real-use-cases-heading"
          className="text-xl sm:text-2xl font-black text-[#1C1917] tracking-tight"
        >
          Real Use Cases
        </h2>
        <p className="text-sm sm:text-base text-[#57534E] font-medium">
          How builders, homeowners, and diaspora clients price their projects across Kenya
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {REAL_USE_CASE_PRESETS.map((item) => (
          <article
            key={item.id}
            className="flex flex-col justify-between rounded-2xl border border-[#D6CEC0] bg-[#F5F2EB] p-5 shadow-md transition hover:bg-[#FAF7F2] hover:border-[#C5BBA9]"
          >
            <div className="space-y-2.5">
              <div>
                <h3 className="text-lg font-extrabold text-[#1C1917] leading-snug">
                  {item.title}
                </h3>
                <p className="text-xs sm:text-sm font-semibold text-[#57534E] mt-0.5">
                  {item.location}
                </p>
              </div>

              <div className="text-base font-extrabold text-[#B45309] font-mono-nums tabular-nums">
                {item.metric}
              </div>

              <p className="text-sm text-[#44403C] leading-relaxed">{item.description}</p>
            </div>

            <div className="pt-4 mt-4 border-t border-[#E7E0D5]">
              <button
                type="button"
                onClick={() => onSelectCaseStudy(item)}
                className="text-sm font-bold text-[#1C1917] hover:text-[#B45309] transition whitespace-nowrap"
              >
                View Case Study →
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};
