import React, { useState } from 'react';
import { BRAND_CONFIG } from '../config/brand';
import { fmtKsh, PRODUCTS, type ProductId } from '../data/kenyaCatalog';

export interface RecoveredPurchaseRecord {
  receiptRef: string;
  email: string;
  productId: ProductId;
  productTitle: string;
  amountKsh: number;
  paymentMethod?: 'mpesa' | 'card';
  paidAt?: string;
}

interface RecoverPurchaseCardProps {
  localReceipts: RecoveredPurchaseRecord[];
  onReceiptsRestored: (records: RecoveredPurchaseRecord[]) => void;
  onDownloadToolkit: (productId: 'home-builder-tracker' | 'trade-material-calc') => void;
  onOpenQuoteStudio: () => void;
}

export const RecoverPurchaseCard: React.FC<RecoverPurchaseCardProps> = ({
  localReceipts,
  onReceiptsRestored,
  onDownloadToolkit,
  onOpenQuoteStudio,
}) => {
  const [query, setQuery] = useState('');
  const [records, setRecords] = useState<RecoveredPurchaseRecord[]>([]);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRecover = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;

    setLoading(true);
    setStatus('');

    const qLower = q.toLowerCase();
    const localMatches = localReceipts.filter(
      (r) => r.email.toLowerCase().includes(qLower) || r.receiptRef.toLowerCase().includes(qLower)
    );

    try {
      const res = await fetch(`/api/recover-purchase?query=${encodeURIComponent(q)}`);
      const data = (await res.json()) as {
        records?: RecoveredPurchaseRecord[];
        error?: string;
      };

      const serverRecords = Array.isArray(data.records) ? data.records : [];
      const mergedMap = new Map<string, RecoveredPurchaseRecord>();

      for (const r of [...serverRecords, ...localMatches]) {
        if (r.receiptRef && !mergedMap.has(r.receiptRef)) {
          mergedMap.set(r.receiptRef, r);
        }
      }

      const merged = Array.from(mergedMap.values());
      setRecords(merged);

      if (merged.length === 0) {
        setStatus(
          data.error ||
            'No verified purchases found for that email or Paystack reference.'
        );
      } else {
        onReceiptsRestored(merged);
      }
    } catch {
      setRecords(localMatches);
      if (localMatches.length === 0) {
        setStatus('Could not reach recovery service. Please try again.');
      } else {
        onReceiptsRestored(localMatches);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#16181D] p-5 shadow-sm space-y-4">
      <div>
        <h2 className="text-base font-bold text-[#F4F4F5]">Recover Purchase</h2>
        <p className="text-xs text-[#A1A1AA] mt-0.5">
          Enter the email you used at checkout or your Paystack reference (not your M-Pesa SMS
          code).
        </p>
      </div>

      <form onSubmit={handleRecover} className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Checkout email or Paystack reference"
          className="flex-1 rounded-xl border border-white/[0.12] bg-[#0B0C0F] px-3 py-2 text-sm text-[#F4F4F5] placeholder:text-[#A1A1AA]/60 focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded-xl bg-[#F59E0B] px-4 py-2 text-xs font-bold text-[#0E0F12] hover:bg-[#D97706] disabled:opacity-60 whitespace-nowrap shrink-0 transition"
        >
          {loading ? 'Checking...' : 'Recover'}
        </button>
      </form>

      {status && <p className="text-xs text-[#A1A1AA]">{status}</p>}

      {records.length > 0 && (
        <ul className="divide-y divide-white/[0.08] text-xs">
          {records.map((rec) => {
            const title =
              rec.productTitle || PRODUCTS[rec.productId]?.title || rec.productId;
            return (
              <li
                key={rec.receiptRef}
                className="flex flex-wrap items-center justify-between py-2.5 gap-3"
              >
                <div>
                  <div className="font-bold text-[#F4F4F5]">{title}</div>
                  <div className="text-[#A1A1AA] font-mono-nums">
                    {fmtKsh(rec.amountKsh)} · Ref: {rec.receiptRef} · {rec.email}
                  </div>
                </div>
                {rec.productId === 'home-builder-tracker' ||
                rec.productId === 'trade-material-calc' ? (
                  <button
                    type="button"
                    onClick={() =>
                      onDownloadToolkit(
                        rec.productId as 'home-builder-tracker' | 'trade-material-calc'
                      )
                    }
                    className="rounded-lg bg-[#F59E0B] px-3 py-1.5 text-xs font-bold text-[#0E0F12] hover:bg-[#D97706] whitespace-nowrap shrink-0 transition"
                  >
                    Download .xlsx ↓
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenQuoteStudio}
                    className="rounded-lg bg-[#10B981]/[0.12] px-3 py-1.5 text-xs font-bold text-[#10B981] hover:bg-[#10B981]/[0.2] whitespace-nowrap shrink-0 transition"
                  >
                    {rec.productId === 'builder-pass-30d'
                      ? 'Builder Pass Restored ✓'
                      : 'Verified Quote ✓'}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <p className="text-[11px] text-[#A1A1AA]">
        Need help with a payment? Email{' '}
        <a
          href={`mailto:${BRAND_CONFIG.supportEmail}`}
          className="underline text-[#F59E0B] hover:text-[#D97706]"
        >
          {BRAND_CONFIG.supportEmail}
        </a>
        .
      </p>
    </div>
  );
};
