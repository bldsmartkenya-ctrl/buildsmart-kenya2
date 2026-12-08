import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  calculateEstimate,
  COUNTIES,
  FINISH_TIER_MAP,
  fmtKsh,
  SOIL_MAP,
  TRADES,
  type EstimateInput,
  type EstimateOutput,
} from '../data/kenyaCatalog';
import { calculate4PhaseCashflow } from '../data/buildUpgrades';
import {
  ADMIN_EMAIL,
  auth,
  fetchAdminLeads,
  fetchAdminQuotes,
  getFriendlyFirestoreErrorMessage,
  signInAsOwnerGoogle,
  type LeadOrderDoc,
  type SavedProjectDoc,
} from '../lib/firebase';
import { downloadPreliminaryPdf } from '../lib/pdfExport';
import type { QuoteWhatsAppSummary } from '../lib/whatsappShare';
import { WhatsAppQuoteActions } from './WhatsAppQuoteActions';

interface OwnerPortalModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type PortalStage = 'checking' | 'setup' | 'verify' | 'google-auth' | 'dashboard';
type DashboardTab = 'leads' | 'quotes';

interface InspectedQuoteRecord {
  id: string;
  quoteNumber: string;
  receiptRef?: string;
  dateLabel: string;
  customerName: string;
  phone: string;
  email: string;
  countyName: string;
  projectOrTrade: string;
  finishTierLabel?: string;
  materialsKsh: number;
  labourKsh: number;
  grandTotalKsh: number;
  status: string;
  input: EstimateInput;
  estimate: EstimateOutput;
  isPaid: boolean;
}

function formatFirestoreDate(ts?: { seconds?: number }): string {
  if (!ts?.seconds) return 'Recent';
  const d = new Date(ts.seconds * 1000);
  return d.toLocaleDateString('en-KE', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}

function reconstructFromLead(lead: LeadOrderDoc): InspectedQuoteRecord {
  const matchedCounty =
    COUNTIES.find(
      (c) =>
        c.code === lead.snapshot?.countyCode ||
        c.name.toLowerCase() === String(lead.county || '').toLowerCase()
    ) || COUNTIES[0];

  const matchedTrade = TRADES.find(
    (t) =>
      t.id === lead.snapshot?.mode ||
      t.name.toLowerCase() === String(lead.trade || '').toLowerCase()
  );

  const input: EstimateInput = lead.snapshot
    ? {
        mode: lead.snapshot.mode || 'space-builder',
        countyCode: lead.snapshot.countyCode || matchedCounty.code,
        houseType: lead.snapshot.houseType || 'bungalow',
        bedrooms: lead.snapshot.bedrooms || 3,
        bathrooms: lead.snapshot.bathrooms || 2,
        livingSize: lead.snapshot.livingSize || 'standard',
        soilCode: lead.snapshot.soilCode || 'red-firm',
        roofType: lead.snapshot.roofType || 'pitched-mabati',
        finishTier: lead.snapshot.finishTier || 'standard',
        includeMep: lead.snapshot.includeMep ?? true,
        singleTradeQty: lead.snapshot.singleTradeQty || 120,
        overrideSqm: lead.snapshot.overrideSqm,
      }
    : {
        mode: matchedTrade?.id || 'space-builder',
        countyCode: matchedCounty.code,
        houseType: 'bungalow',
        bedrooms: 3,
        bathrooms: 2,
        livingSize: 'standard',
        soilCode: 'red-firm',
        roofType: 'pitched-mabati',
        finishTier:
          lead.finishTier?.toLowerCase() === 'economy'
            ? 'economy'
            : lead.finishTier?.toLowerCase() === 'premium'
            ? 'premium'
            : 'standard',
        includeMep: true,
        singleTradeQty: matchedTrade?.defaultQty || 120,
      };

  const baseEst = calculateEstimate(input);
  const grandTotalKsh =
    lead.snapshot || lead.grandTotal <= 0
      ? lead.grandTotal > 0
        ? lead.grandTotal
        : baseEst.grandTotalKsh
      : lead.grandTotal;
  const materialsKsh =
    lead.materialsTotal > 0 ? lead.materialsTotal : baseEst.materialsKsh;
  const labourKsh = lead.labourTotal > 0 ? lead.labourTotal : baseEst.labourKsh;

  const estimate: EstimateOutput = {
    ...baseEst,
    county: matchedCounty,
    tradeName: lead.project || lead.trade || baseEst.tradeName,
    areaLabel: lead.areaLabel || lead.snapshot?.areaLabel || baseEst.areaLabel,
    materialsKsh,
    labourKsh,
    grandTotalKsh,
  };

  const isPaid = String(lead.status || '').toLowerCase().includes('paid');
  return {
    id: lead.id,
    quoteNumber: lead.quoteNumber || lead.receiptRef || lead.id,
    receiptRef: lead.receiptRef,
    dateLabel: formatFirestoreDate(lead.createdAt),
    customerName: lead.customerName || lead.email?.split('@')[0] || 'Guest Builder',
    phone: lead.phone || '—',
    email: lead.email || '—',
    countyName: matchedCounty.name,
    projectOrTrade: lead.project || lead.trade || baseEst.tradeName,
    finishTierLabel:
      lead.finishTier ||
      (input.mode === 'space-builder' ? FINISH_TIER_MAP[input.finishTier].label : undefined),
    materialsKsh,
    labourKsh,
    grandTotalKsh,
    status: lead.status || 'Estimate',
    input,
    estimate,
    isPaid,
  };
}

function reconstructFromSavedQuote(q: SavedProjectDoc): InspectedQuoteRecord {
  const matchedCounty =
    COUNTIES.find(
      (c) =>
        c.code === q.countyCode ||
        c.name.toLowerCase() === String(q.countyName || '').toLowerCase()
    ) || COUNTIES[0];

  const input: EstimateInput = {
    mode: q.mode || 'space-builder',
    countyCode: matchedCounty.code,
    houseType: q.houseType || 'bungalow',
    bedrooms: q.bedrooms || 3,
    bathrooms: q.bathrooms || 2,
    livingSize: q.livingSize || 'standard',
    soilCode: q.soilCode || 'red-firm',
    roofType: q.roofType || 'pitched-mabati',
    finishTier: q.finishTier || 'standard',
    includeMep: q.includeMep ?? true,
    singleTradeQty: q.singleTradeQty || 120,
    tradeSpecs:
      q.mode && q.mode !== 'space-builder' && q.tradeSpecs
        ? { [q.mode]: q.tradeSpecs }
        : undefined,
  };

  const baseEst = calculateEstimate(input);
  const estimate: EstimateOutput = {
    ...baseEst,
    county: matchedCounty,
    tradeName: q.title || baseEst.tradeName,
    areaLabel: q.areaLabel || baseEst.areaLabel,
    substructureKsh: q.substructureKsh ?? baseEst.substructureKsh,
    superstructureKsh: q.superstructureKsh ?? baseEst.superstructureKsh,
    mepKsh: q.mepKsh ?? baseEst.mepKsh,
    materialsKsh: q.materialsKsh ?? baseEst.materialsKsh,
    labourKsh: q.labourKsh ?? baseEst.labourKsh,
    grandTotalKsh: q.grandTotalKsh || baseEst.grandTotalKsh,
    appliedSpecLabels: q.appliedSpecLabels || baseEst.appliedSpecLabels,
  };

  const statusText = q.status || 'Saved Quote';
  const isPaid =
    statusText.toLowerCase().includes('paid') ||
    statusText.toLowerCase().includes('dispatched') ||
    Boolean(q.receiptRef);

  return {
    id: q.id,
    quoteNumber: q.quoteNumber || q.id,
    receiptRef: q.receiptRef,
    dateLabel: formatFirestoreDate(q.updatedAt || q.createdAt),
    customerName: q.customerName || q.customerEmail?.split('@')[0] || 'Workspace Builder',
    phone: q.customerPhone || '—',
    email: q.customerEmail || '—',
    countyName: matchedCounty.name,
    projectOrTrade: q.title || baseEst.tradeName,
    finishTierLabel:
      input.mode === 'space-builder' ? FINISH_TIER_MAP[input.finishTier].label : undefined,
    materialsKsh: estimate.materialsKsh,
    labourKsh: estimate.labourKsh,
    grandTotalKsh: estimate.grandTotalKsh,
    status: statusText,
    input,
    estimate,
    isPaid,
  };
}

export const OwnerPortalModal: React.FC<OwnerPortalModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [stage, setStage] = useState<PortalStage>('checking');
  const [ownerToken, setOwnerToken] = useState<string | null>(null);
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<DashboardTab>('leads');
  const [searchQuery, setSearchQuery] = useState('');
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [leads, setLeads] = useState<LeadOrderDoc[]>([]);
  const [quotes, setQuotes] = useState<SavedProjectDoc[]>([]);
  const [inspected, setInspected] = useState<InspectedQuoteRecord | null>(null);

  const loadDashboardData = useCallback(async () => {
    setDataLoading(true);
    setDataError(null);
    const errors: string[] = [];

    const [leadsRes, quotesRes] = await Promise.allSettled([
      fetchAdminLeads(),
      fetchAdminQuotes(),
    ]);

    if (leadsRes.status === 'fulfilled') {
      setLeads(leadsRes.value);
    } else {
      errors.push(
        `Leads: ${getFriendlyFirestoreErrorMessage(
          leadsRes.reason,
          'Permission denied reading /leads (publish firestore.rules in Firebase Console).'
        )}`
      );
    }

    if (quotesRes.status === 'fulfilled') {
      setQuotes(quotesRes.value);
    } else {
      errors.push(
        `Quotes: ${getFriendlyFirestoreErrorMessage(
          quotesRes.reason,
          'Permission denied reading /quotes.'
        )}`
      );
    }

    if (errors.length > 0) {
      setDataError(errors.join(' '));
    }
    setDataLoading(false);
  }, []);

  const ensureOwnerGoogleSession = useCallback(
    async (autoTriggerPopup: boolean) => {
      const user = auth.currentUser;
      if (user?.email?.toLowerCase() === ADMIN_EMAIL && user.emailVerified) {
        setStage('dashboard');
        void loadDashboardData();
        return;
      }

      setStage('google-auth');
      if (!autoTriggerPopup) return;

      setAuthBusy(true);
      setAuthError(null);
      try {
        const signedInUser = await signInAsOwnerGoogle();
        if (
          signedInUser.email?.toLowerCase() !== ADMIN_EMAIL ||
          !signedInUser.emailVerified
        ) {
          setAuthError(
            `Signed in as ${signedInUser.email || 'unknown account'}. Sign in specifically as ${ADMIN_EMAIL} to read customer orders and quotes.`
          );
          return;
        }
        setStage('dashboard');
        void loadDashboardData();
      } catch (err) {
        setAuthError(
          getFriendlyFirestoreErrorMessage(
            err,
            `Click "Verify Google Account" below and sign in as ${ADMIN_EMAIL}.`
          )
        );
      } finally {
        setAuthBusy(false);
      }
    },
    [loadDashboardData]
  );

  useEffect(() => {
    if (!isOpen) return;
    setAuthError(null);
    setPasscode('');
    setConfirmPasscode('');
    setInspected(null);

    if (ownerToken) {
      void ensureOwnerGoogleSession(false);
      return;
    }

    let active = true;
    setStage('checking');
    void (async () => {
      try {
        const resp = await fetch('/api/owner/status', { cache: 'no-store' });
        const data = (await resp.json()) as { configured?: boolean };
        if (!active) return;
        setStage(data.configured ? 'verify' : 'setup');
      } catch {
        if (!active) return;
        setStage('verify');
      }
    })();

    return () => {
      active = false;
    };
  }, [isOpen, ownerToken, ensureOwnerGoogleSession]);

  const handleSetupPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (passcode.length < 6) {
      setAuthError('Choose a passcode with at least 6 characters.');
      return;
    }
    if (passcode !== confirmPasscode) {
      setAuthError('Passcodes do not match.');
      return;
    }

    setAuthBusy(true);
    try {
      const resp = await fetch('/api/owner/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = (await resp.json()) as { verified?: boolean; token?: string; error?: string };
      if (!resp.ok || !data.verified || !data.token) {
        throw new Error(data.error || 'Could not save owner passcode.');
      }
      setOwnerToken(data.token);
      setPasscode('');
      setConfirmPasscode('');
      await ensureOwnerGoogleSession(true);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Passcode setup failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleVerifyPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!passcode) {
      setAuthError('Enter your owner passcode.');
      return;
    }

    setAuthBusy(true);
    try {
      const resp = await fetch('/api/owner/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = (await resp.json()) as { verified?: boolean; token?: string; error?: string };
      if (!resp.ok || !data.verified || !data.token) {
        throw new Error(data.error || 'Incorrect owner passcode.');
      }
      setOwnerToken(data.token);
      setPasscode('');
      await ensureOwnerGoogleSession(true);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Passcode verification failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const leadRows = useMemo(() => leads.map(reconstructFromLead), [leads]);
  const quoteRows = useMemo(() => quotes.map(reconstructFromSavedQuote), [quotes]);

  const metrics = useMemo(() => {
    const paidLeads = leads.filter((l) =>
      String(l.status || '').toLowerCase().includes('paid')
    );
    const totalRevenueKsh = paidLeads.reduce(
      (sum, l) => sum + Math.max(0, Number(l.paidAmountKsh ?? l.grandTotal) || 0),
      0
    );
    return {
      totalRevenueKsh,
      totalPaidOrders: paidLeads.length,
      totalQuotesGenerated: leads.length + quotes.length,
    };
  }, [leads, quotes]);

  const filteredRows = useMemo(() => {
    const source = activeTab === 'leads' ? leadRows : quoteRows;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return source;
    return source.filter((r) =>
      [
        r.customerName,
        r.phone,
        r.email,
        r.countyName,
        r.quoteNumber,
        r.receiptRef || '',
        r.projectOrTrade,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [activeTab, leadRows, quoteRows, searchQuery]);

  if (!isOpen) return null;

  const inspectedWhatsApp: QuoteWhatsAppSummary | null = inspected
    ? {
        quoteReference: inspected.receiptRef || inspected.quoteNumber,
        projectOrTrade: inspected.projectOrTrade,
        countyName: inspected.countyName,
        finishTierLabel: inspected.finishTierLabel,
        materialsTotalKsh: inspected.materialsKsh,
        labourTotalKsh: inspected.labourKsh,
        grandTotalKsh: inspected.grandTotalKsh,
        paymentStatus: inspected.isPaid ? `Paid (${inspected.status})` : 'Estimate',
      }
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/55 p-3 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-portal-title"
    >
      <div
        className={`max-h-[92vh] w-full overflow-y-auto rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6] text-[#1C1917] shadow-2xl ${
          stage === 'dashboard' ? 'max-w-6xl' : 'max-w-md'
        }`}
      >
        {/* Top Bar */}
        <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-[#D6CEC0] bg-[#EFE8DC] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F59E0B] text-[#1C1917] shadow-xs">
              <Lock className="h-4 w-4" />
            </span>
            <div>
              <h2 id="owner-portal-title" className="text-sm sm:text-base font-bold text-[#1C1917]">
                BuildSmart Owner Portal
              </h2>
              <p className="text-[11px] text-[#57534E]">
                {stage === 'dashboard'
                  ? `Authenticated as ${auth.currentUser?.email || ADMIN_EMAIL}`
                  : `Protected Orders & Quotes Admin (${ADMIN_EMAIL})`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {stage === 'dashboard' && (
              <>
                <button
                  type="button"
                  disabled={dataLoading}
                  onClick={() => void loadDashboardData()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#C8BFAF] bg-[#F4EFE6] px-3 py-1.5 text-xs font-semibold text-[#1C1917] hover:bg-[#EAE2D3] disabled:opacity-50 transition whitespace-nowrap"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${dataLoading ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOwnerToken(null);
                    setStage('verify');
                  }}
                  className="rounded-lg border border-[#C8BFAF] bg-[#EAE2D3] px-2.5 py-1.5 text-xs font-semibold text-[#57534E] hover:text-[#1C1917] transition whitespace-nowrap"
                >
                  Lock
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#78716C] hover:bg-[#EAE2D3] hover:text-[#1C1917]"
              aria-label="Close Owner Portal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5">
          {stage === 'checking' && (
            <div className="flex items-center justify-center gap-2 py-10 text-xs font-semibold text-[#57534E]">
              <Loader2 className="h-4 w-4 animate-spin text-amber-800" />
              <span>Checking owner portal configuration...</span>
            </div>
          )}

          {stage === 'setup' && (
            <form onSubmit={handleSetupPasscode} className="space-y-4">
              <div className="rounded-xl border border-[#D6CEC0] bg-[#EAE2D3] p-3.5 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#1C1917]">
                  <KeyRound className="h-4 w-4 text-amber-800" />
                  <span>First-Time Setup: Create Owner Passcode</span>
                </div>
                <p className="text-xs text-[#57534E]">
                  Set a custom admin passcode (stored hashed on the server). Next, you will sign in
                  with Google as <strong>{ADMIN_EMAIL}</strong>.
                </p>
              </div>

              {authError && (
                <div className="rounded-xl border border-rose-700/25 bg-rose-600/10 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                  {authError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#57534E] mb-1">
                  New Owner Passcode (min 6 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  autoFocus
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Enter custom owner passcode"
                  className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3 py-2.5 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#57534E] mb-1">
                  Confirm Owner Passcode
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPasscode}
                  onChange={(e) => setConfirmPasscode(e.target.value)}
                  placeholder="Re-enter passcode"
                  className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3 py-2.5 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={authBusy}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-4 py-2.5 text-sm font-bold text-[#1C1917] hover:bg-[#D97706] disabled:opacity-60 transition"
              >
                {authBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Passcode &amp; Continue →
              </button>
            </form>
          )}

          {stage === 'verify' && (
            <form onSubmit={handleVerifyPasscode} className="space-y-4">
              <div className="rounded-xl border border-[#D6CEC0] bg-[#EAE2D3] p-3.5 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#1C1917]">
                  <ShieldCheck className="h-4 w-4 text-amber-800" />
                  <span>Owner Password Verification</span>
                </div>
                <p className="text-xs text-[#57534E]">
                  Enter your owner password to verify Google account{' '}
                  <strong>{ADMIN_EMAIL}</strong> and unlock Orders &amp; Quotes.
                </p>
              </div>

              {authError && (
                <div className="rounded-xl border border-rose-700/25 bg-rose-600/10 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                  {authError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#57534E] mb-1">
                  Owner Password
                </label>
                <input
                  type="password"
                  required
                  autoFocus
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Enter owner password"
                  className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3 py-2.5 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={authBusy}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-4 py-2.5 text-sm font-bold text-[#1C1917] hover:bg-[#D97706] disabled:opacity-60 transition"
              >
                {authBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                Unlock Owner Portal →
              </button>
            </form>
          )}

          {stage === 'google-auth' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#D6CEC0] bg-[#EAE2D3] p-4 space-y-2 text-xs">
                <div className="font-bold text-[#1C1917]">
                  Verify Google Admin Account ({ADMIN_EMAIL})
                </div>
                <p className="text-[#57534E]">
                  Passcode verified. Firestore rules grant access to all customer orders and saved
                  quotes only when signed in with Google as <strong>{ADMIN_EMAIL}</strong>.
                </p>
                {auth.currentUser?.email && (
                  <p className="text-[#57534E]">
                    Currently signed in as:{' '}
                    <strong className="text-[#1C1917]">{auth.currentUser.email}</strong>
                  </p>
                )}
              </div>

              {authError && (
                <div className="rounded-xl border border-rose-700/25 bg-rose-600/10 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                  {authError}
                </div>
              )}

              <button
                type="button"
                disabled={authBusy}
                onClick={() => void ensureOwnerGoogleSession(true)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-4 py-2.5 text-sm font-bold text-[#1C1917] hover:bg-[#D97706] disabled:opacity-60 transition"
              >
                {authBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                Sign in with Google ({ADMIN_EMAIL}) →
              </button>
            </div>
          )}

          {stage === 'dashboard' && (
            <>
              {/* 3 KPI Summary Cards */}
              <div className="grid gap-3 sm:grid-cols-3 font-mono-nums tabular-nums">
                <div className="rounded-xl border border-[#D6CEC0] bg-[#EAE2D3] p-4">
                  <div className="text-[11px] font-sans font-semibold uppercase tracking-wider text-[#57534E]">
                    Total Revenue (KSh)
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-amber-800">
                    {fmtKsh(metrics.totalRevenueKsh)}
                  </div>
                  <div className="mt-0.5 text-[11px] font-sans text-[#78716C]">
                    Verified paid orders logged
                  </div>
                </div>

                <div className="rounded-xl border border-[#D6CEC0] bg-[#EAE2D3] p-4">
                  <div className="text-[11px] font-sans font-semibold uppercase tracking-wider text-[#57534E]">
                    Total Paid Orders
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-emerald-800">
                    {metrics.totalPaidOrders}
                  </div>
                  <div className="mt-0.5 text-[11px] font-sans text-[#78716C]">
                    M-Pesa &amp; Card Paystack checkouts
                  </div>
                </div>

                <div className="rounded-xl border border-[#D6CEC0] bg-[#EAE2D3] p-4">
                  <div className="text-[11px] font-sans font-semibold uppercase tracking-wider text-[#57534E]">
                    Total Quotes Generated
                  </div>
                  <div className="mt-1 text-2xl font-extrabold text-[#1C1917]">
                    {metrics.totalQuotesGenerated}
                  </div>
                  <div className="mt-0.5 text-[11px] font-sans text-[#78716C]">
                    {leads.length} leads · {quotes.length} saved quotes
                  </div>
                </div>
              </div>

              {/* Tabs + Search Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-xl border border-[#D6CEC0] bg-[#E3DAC9] p-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab('leads')}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                      activeTab === 'leads'
                        ? 'bg-[#F4EFE6] text-[#1C1917] shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    Paid Orders &amp; Leads ({leads.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('quotes')}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                      activeTab === 'quotes'
                        ? 'bg-[#F4EFE6] text-[#1C1917] shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    Saved Customer Quotes ({quotes.length})
                  </button>
                </div>

                <div className="relative flex-1 min-w-[240px] max-w-md">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#78716C]" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search name, phone, email, county, or quote ref..."
                    className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] pl-9 pr-3 py-2 text-xs text-[#1C1917] placeholder:text-[#78716C] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                  />
                </div>
              </div>

              {dataError && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-700/30 bg-amber-500/12 px-3.5 py-2.5 text-xs text-amber-950">
                  <AlertCircle className="h-4 w-4 shrink-0 text-amber-800 mt-0.5" />
                  <span>{dataError}</span>
                </div>
              )}

              {/* Inline Quote Inspection & PDF Download Panel */}
              {inspected && (
                <div className="rounded-xl border border-amber-700/30 bg-[#EAE2D3] p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#D6CEC0] pb-2.5">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                        BOQ / Quote Inspection · {inspected.quoteNumber}
                      </div>
                      <h3 className="text-sm font-bold text-[#1C1917] mt-0.5">
                        {inspected.customerName} — {inspected.projectOrTrade} ({inspected.countyName})
                      </h3>
                      <p className="text-xs text-[#57534E]">
                        {inspected.email} · {inspected.phone} · Area: {inspected.estimate.areaLabel}
                        {inspected.input.mode === 'space-builder'
                          ? ` · ${SOIL_MAP[inspected.input.soilCode].label}`
                          : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInspected(null)}
                      className="rounded-lg border border-[#C8BFAF] bg-[#F4EFE6] px-2.5 py-1 text-xs font-semibold text-[#57534E] hover:text-[#1C1917]"
                    >
                      Close Preview
                    </button>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-3 font-mono-nums tabular-nums text-xs">
                    <div className="rounded-lg border border-[#D6CEC0] bg-[#F4EFE6] px-3 py-2">
                      <span className="block font-sans text-[11px] text-[#57534E]">
                        Materials Total
                      </span>
                      <strong className="text-sm text-[#1C1917]">
                        {fmtKsh(inspected.materialsKsh)}
                      </strong>
                    </div>
                    <div className="rounded-lg border border-[#D6CEC0] bg-[#F4EFE6] px-3 py-2">
                      <span className="block font-sans text-[11px] text-[#57534E]">
                        Labour Total
                      </span>
                      <strong className="text-sm text-[#1C1917]">
                        {fmtKsh(inspected.labourKsh)}
                      </strong>
                    </div>
                    <div className="rounded-lg border border-[#D6CEC0] bg-[#F4EFE6] px-3 py-2">
                      <span className="block font-sans text-[11px] text-[#57534E]">
                        Grand Total
                      </span>
                      <strong className="text-sm text-amber-800">
                        {fmtKsh(inspected.grandTotalKsh)}
                      </strong>
                    </div>
                  </div>

                  {inspected.estimate.isSpaceBuilder && (
                    <div className="grid gap-2 sm:grid-cols-4 text-[11px] font-mono-nums tabular-nums">
                      {calculate4PhaseCashflow(inspected.input, inspected.estimate).map((p) => (
                        <div
                          key={p.phaseNumber}
                          className="rounded-lg border border-[#D6CEC0] bg-[#F4EFE6] px-2.5 py-1.5"
                        >
                          <div className="font-sans font-semibold text-[#57534E] truncate">
                            {p.label} ({p.sharePct}%)
                          </div>
                          <div className="font-bold text-[#1C1917]">{fmtKsh(p.amountKsh)}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        downloadPreliminaryPdf({
                          input: inspected.input,
                          estimate: inspected.estimate,
                          receiptRef: inspected.receiptRef || inspected.quoteNumber,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#F59E0B] px-4 py-2 text-xs font-bold text-[#1C1917] hover:bg-[#D97706] transition"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download Exact BOQ PDF ↓
                    </button>

                    {inspectedWhatsApp && (
                      <WhatsAppQuoteActions
                        summary={inspectedWhatsApp}
                        isPaid={inspected.isPaid}
                        clientPhone={inspected.phone !== '—' ? inspected.phone : undefined}
                        compact
                      />
                    )}
                  </div>
                </div>
              )}

              {/* Orders & Quotes Table */}
              <div className="overflow-x-auto rounded-xl border border-[#D6CEC0]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#D6CEC0] bg-[#E3DAC9] text-[#57534E]">
                    <tr>
                      <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Date</th>
                      <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Customer Name</th>
                      <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Phone</th>
                      <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Email</th>
                      <th className="px-3 py-2.5 font-semibold whitespace-nowrap">County</th>
                      <th className="px-3 py-2.5 font-semibold whitespace-nowrap">
                        Trade / Project
                      </th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">
                        Grand Total (KSh)
                      </th>
                      <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Status</th>
                      <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">
                        BOQ / Quote
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D6CEC0]">
                    {dataLoading ? (
                      Array.from({ length: 4 }).map((_, i) => (
                        <tr key={i} className="bg-[#F4EFE6]">
                          <td colSpan={9} className="px-3 py-3">
                            <div className="h-4 w-full animate-pulse rounded bg-[#E3DAC9]" />
                          </td>
                        </tr>
                      ))
                    ) : filteredRows.length === 0 ? (
                      <tr className="bg-[#F4EFE6]">
                        <td colSpan={9} className="px-4 py-8 text-center text-xs text-[#57534E]">
                          {searchQuery
                            ? 'No orders or quotes match your search filter.'
                            : activeTab === 'leads'
                            ? 'No customer leads or paid orders recorded yet.'
                            : 'No saved customer quotes found yet.'}
                        </td>
                      </tr>
                    ) : (
                      filteredRows.map((row) => (
                        <tr
                          key={row.id}
                          className="odd:bg-[#F4EFE6] even:bg-[#ECE5D8] hover:bg-[#E3DAC9]/55 transition-colors"
                        >
                          <td className="px-3 py-2.5 text-[#57534E] whitespace-nowrap font-mono-nums">
                            {row.dateLabel}
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-[#1C1917] max-w-[150px] truncate">
                            {row.customerName}
                          </td>
                          <td className="px-3 py-2.5 text-[#57534E] whitespace-nowrap font-mono-nums">
                            {row.phone}
                          </td>
                          <td className="px-3 py-2.5 text-[#57534E] max-w-[170px] truncate">
                            {row.email}
                          </td>
                          <td className="px-3 py-2.5 text-[#1C1917] whitespace-nowrap">
                            {row.countyName}
                          </td>
                          <td className="px-3 py-2.5 text-[#1C1917] max-w-[200px] truncate">
                            <div className="font-medium truncate">{row.projectOrTrade}</div>
                            <div className="text-[10px] font-mono-nums text-[#78716C] truncate">
                              {row.quoteNumber}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono-nums tabular-nums font-bold text-amber-800 whitespace-nowrap">
                            {fmtKsh(row.grandTotalKsh)}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${
                                row.isPaid
                                  ? 'border border-emerald-700/25 bg-emerald-600/12 text-emerald-800'
                                  : 'border border-[#C8BFAF] bg-[#EAE2D3] text-[#57534E]'
                              }`}
                            >
                              {row.isPaid ? (
                                <CheckCircle2 className="h-3 w-3 shrink-0" />
                              ) : (
                                <FileText className="h-3 w-3 shrink-0" />
                              )}
                              {row.status}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setInspected(row);
                                downloadPreliminaryPdf({
                                  input: row.input,
                                  estimate: row.estimate,
                                  receiptRef: row.receiptRef || row.quoteNumber,
                                });
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#C8BFAF] bg-[#F4EFE6] px-2.5 py-1 text-[11px] font-bold text-[#1C1917] hover:bg-[#F59E0B] hover:border-[#F59E0B] transition"
                            >
                              <Eye className="h-3 w-3" />
                              View / Download PDF
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
