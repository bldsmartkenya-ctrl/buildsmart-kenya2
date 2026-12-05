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
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
      <div>
        <h2 className="text-base font-bold text-slate-900">Recover Purchase</h2>
        <p className="text-xs text-slate-500 mt-0.5">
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
          className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-amber-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          {loading ? 'Checking...' : 'Recover'}
        </button>
      </form>

      {status && <p className="text-xs text-slate-600">{status}</p>}

      {records.length > 0 && (
        <ul className="divide-y divide-slate-200 text-xs">
          {records.map((rec) => {
            const title =
              rec.productTitle || PRODUCTS[rec.productId]?.title || rec.productId;
            return (
              <li
                key={rec.receiptRef}
                className="flex flex-wrap items-center justify-between py-2.5 gap-3"
              >
                <div>
                  <div className="font-bold text-slate-900">{title}</div>
                  <div className="text-slate-500 font-mono-nums">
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
                    className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700 whitespace-nowrap shrink-0"
                  >
                    Download .xlsx ↓
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenQuoteStudio}
                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 whitespace-nowrap shrink-0"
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

      <p className="text-[11px] text-slate-400">
        Need help with a payment? Email{' '}
        <a
          href={`mailto:${BRAND_CONFIG.supportEmail}`}
          className="underline text-slate-600 hover:text-slate-900"
        >
          {BRAND_CONFIG.supportEmail}
        </a>
        .
      </p>
    </div>
  );
};
