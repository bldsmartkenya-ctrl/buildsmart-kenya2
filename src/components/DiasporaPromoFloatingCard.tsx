import React from 'react';
import { Globe } from 'lucide-react';
import { ProductId } from '../data/kenyaCatalog';

interface DiasporaPromoFloatingCardProps {
  onOpenCheckout: (productId: ProductId, promoCode?: string) => void;
}

export const DiasporaPromoFloatingCard: React.FC<DiasporaPromoFloatingCardProps> = ({
  onOpenCheckout,
}) => {
  return (
    <div className="fixed bottom-0 inset-x-0 z-45 border-t border-amber-500/35 bg-[#1C1917]/95 backdrop-blur-md text-[#E8E0D2] shadow-[0_-4px_16px_rgba(0,0,0,0.2)]">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-amber-500/35 bg-amber-500/15 text-amber-400">
            <Globe className="h-3.5 w-3.5" />
          </span>
          <p className="truncate text-xs sm:text-sm font-semibold text-[#E8E0D2]">
            <span className="text-amber-400">Diaspora Special</span>
            <span className="hidden sm:inline"> — Kenya Diaspora Convention: All-Access Pass </span>
            <span className="sm:hidden"> — Pass </span>
            <span className="font-bold text-white">KSh 999</span>
            <span className="hidden md:inline text-stone-300"> with code </span>
            <span className="ml-1 rounded bg-stone-800 px-1.5 py-0.5 font-mono text-[11px] font-bold text-amber-300">
              KDHC20
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenCheckout('builder-pass-30d', 'KDHC20')}
          className="shrink-0 whitespace-nowrap rounded-lg bg-[#F59E0B] px-3.5 py-1.5 text-xs sm:text-sm font-bold text-[#1C1917] transition hover:bg-[#D97706] shadow-xs"
        >
          <span className="sm:hidden">Claim KSh 999 →</span>
          <span className="hidden sm:inline">Claim Diaspora Pass Now →</span>
        </button>
      </div>
    </div>
  );
};
