import React, { useState } from 'react';
import { Globe, Sparkles, X, ArrowRight } from 'lucide-react';
import { ProductId } from '../data/kenyaCatalog';

interface DiasporaPromoFloatingCardProps {
  onOpenCheckout: (productId: ProductId, promoCode?: string) => void;
}

export const DiasporaPromoFloatingCard: React.FC<DiasporaPromoFloatingCardProps> = ({
  onOpenCheckout,
}) => {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 w-80 bg-[#1C1917] text-[#E8E0D2] rounded-2xl shadow-2xl border border-amber-500/40 overflow-hidden backdrop-blur-md animate-fade-in transition-all">
      <div className="p-4 relative">
        <button
          onClick={() => setDismissed(true)}
          className="absolute top-3 right-3 text-stone-400 hover:text-stone-200 transition-colors"
          aria-label="Dismiss promo"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-600/20 border border-amber-500/30 flex items-center justify-center shrink-0 text-amber-400">
            <Globe className="w-5 h-5" />
          </div>
          <div className="pr-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-400 mb-0.5">
              <Sparkles className="w-3.5 h-3.5" /> Diaspora Special
            </div>
            <h4 className="text-sm font-bold text-white mb-1">
              Kenya Diaspora Convention
            </h4>
            <p className="text-xs text-stone-300 leading-relaxed">
              Get the All-Access Builder Pass for <span className="text-amber-400 font-bold">KSh 999</span> with code <span className="font-mono bg-stone-800 text-amber-300 px-1 py-0.5 rounded">KDHC20</span>.
            </p>
          </div>
        </div>
      </div>

      <button
        onClick={() => onOpenCheckout('builder-pass-30d', 'KDHC20')}
        className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white text-xs font-bold py-3 px-4 border-t border-amber-500/30 shadow-inner transition-all"
      >
        <span>Claim Diaspora Pass (KSh 999)</span>
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  );
};
