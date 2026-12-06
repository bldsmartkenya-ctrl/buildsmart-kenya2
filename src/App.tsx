import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  HelpCircle,
  LogOut,
  Menu,
  RotateCcw,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { FloorPlanUploader, type FloorPlanExtraction } from './components/FloorPlanUploader';
import { FundiQuoteChecker } from './components/FundiQuoteChecker';
import { MpesaCheckoutModal, type VerifiedPurchaseResult } from './components/MpesaCheckoutModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { QsReviewModal } from './components/QsReviewModal';
import { RecoverPurchaseCard, type RecoveredPurchaseRecord } from './components/RecoverPurchaseCard';
import { ToolkitsView } from './components/ToolkitsView';
import { TradeOptionalSpecs } from './components/TradeOptionalSpecs';
import { PrivacyTermsPage } from './pages/PrivacyTermsPage';
import {
  getSelectedCountyCode,
  setSelectedCountyCode,
} from './config/countyStore.js';
import {
  BENCHMARK_RATE_LABEL,
  PDF_BOQ_DISCLAIMER,
} from './config/disclaimers';
import { SITE_CONFIG, applyRouteSeoMeta } from './config/site';
import {
  calculate4PhaseCashflow,
  getSmartValueEngineeringSwaps,
  type SmartSwapSuggestion,
} from './data/buildUpgrades';
import { FORM_LIVE_RATES } from './data/liveRatesCatalog';
import {
  compareFundiQuoteToBenchmarks,
  type FundiQuoteApiResponse,
} from './data/quoteCheckerCatalog';
import {
  COUNTIES,
  EXPLAINERS,
  FINISH_TIER_MAP,
  fmtKsh,
  getExplainersForMode,
  GUIDES,
  PRODUCTS,
  ROOF_MAP,
  SOIL_MAP,
  TRADES,
  calculateEstimate,
  type EstimateInput,
  type ExplainerKey,
  type FinishTierId,
  type HouseTypeId,
  type LivingSizeId,
  type ProductId,
  type RoofTypeId,
  type SoilCodeId,
  type ViewId,
} from './data/kenyaCatalog';
import {
  computeTradeCostWithSpecs,
  getDefaultTradeSpecs,
  stripCustomTradeRates,
  type TradeSpecValue,
} from './data/tradeSpecs';
import {
  downloadHomeBuilderTrackerXlsx,
  downloadTradeMaterialCalculatorXlsx,
} from './lib/excelExport';
import {
  auth,
  clearCachedSheetsAccessToken,
  deleteWorkspaceProject,
  ensureGoogleSheetsAccessToken,
  ensureUserProfile,
  getFriendlyFirestoreErrorMessage,
  recordVerifiedPurchase,
  saveWorkspaceProject,
  signInWithGoogle,
  signOutUser,
  subscribePurchaseReceipts,
  subscribeSavedProjects,
  subscribeUserProfile,
  type PurchaseReceiptDoc,
  type SavedProjectDoc,
  type UserProfileDoc,
} from './lib/firebase';
import { BRAND_CONFIG } from './config/brand';
import { postAppsScriptLead } from './lib/appsScriptSync';
import {
  exportEstimateToGoogleSheet,
  exportFundiAuditToGoogleSheet,
  type GoogleSheetExportResult,
} from './lib/googleSheetsExport';
import { downloadFundiAuditPdf, downloadPreliminaryPdf } from './lib/pdfExport';
import { useOnlineStatus } from './lib/pwa';

type ModalKind =
  | null
  | { type: 'explainer'; key: ExplainerKey }
  | { type: 'sample-pdf' }
  | { type: 'toolkit-tabs'; kit: 'tracker' | 'calculator' }
  | { type: 'confirm-sheet-update'; sheet: GoogleSheetExportResult }
  | { type: 'walkthrough' }
  | { type: 'faq' }
  | { type: 'privacy' };

const VIEW_TO_PATH: Record<ViewId, string> = {
  home: '/',
  quote: '/portal',
  trades: '/trades',
  toolkits: '/toolkits',
  guides: '/guides',
  partners: '/partners',
  workspace: '/workspace',
  privacy: '/privacy',
};

function pathToViewId(pathname: string): ViewId {
  const clean = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  if (clean === '/portal' || clean === '/quote') return 'quote';
  if (clean === '/trades') return 'trades';
  if (clean === '/toolkits') return 'toolkits';
  if (clean === '/guides') return 'guides';
  if (clean === '/partners') return 'partners';
  if (clean === '/workspace') return 'workspace';
  if (clean === '/privacy' || clean === '/terms') return 'privacy';
  return 'home';
}

const PARTNER_SEGMENTS = [
  {
    id: 'land' as const,
    label: 'Land Company',
    headline: 'Give plot buyers an instant cost-to-build quote alongside title deeds.',
    cta: 'Create My Land Company Link →',
  },
  {
    id: 'sacco' as const,
    label: 'SACCO',
    headline: 'Let members preview realistic 2026 Kenyan build budgets before loan appraisal.',
    cta: 'Create My SACCO Link →',
  },
  {
    id: 'chama' as const,
    label: 'Chama',
    headline: 'Share one consistent cost & county estimator link across your investment group.',
    cta: 'Create My Chama Link →',
  },
  {
    id: 'studio' as const,
    label: 'Studio',
    headline: 'Give walk-in architectural or hardware clients an instant 60-second ballpark.',
    cta: 'Create My Studio Link →',
  },
];

export default function App() {
  const [view, setView] = useState<ViewId>(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const initial = pathToViewId(window.location.pathname);
      if (initial === 'home' && sp.get('trial') === '1') return 'quote';
      return initial;
    } catch {
      return 'home';
    }
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalKind>(null);
  const [heroVideoMuted, setHeroVideoMuted] = useState(true);
  const [copiedPartnerBtn, setCopiedPartnerBtn] = useState<'link' | 'whatsapp' | null>(null);

  // Quote Studio state
  const [quoteInput, setQuoteInput] = useState<EstimateInput>(() => ({
    mode: 'space-builder',
    countyCode: getSelectedCountyCode() || '047',
    houseType: 'bungalow',
    bedrooms: 3,
    bathrooms: 2,
    livingSize: 'standard',
    soilCode: 'red-firm',
    roofType: 'pitched-mabati',
    finishTier: 'standard',
    includeMep: true,
    singleTradeQty: 140,
  }));
  const isOnline = useOnlineStatus();
  const [studioTab, setStudioTab] = useState<'estimate' | 'check-quote'>('estimate');
  const [rawAuditResponse, setRawAuditResponse] = useState<FundiQuoteApiResponse | null>(null);
  const [aiExtracted, setAiExtracted] = useState<FloorPlanExtraction | null>(null);
  const [siteDetailsConfirmed, setSiteDetailsConfirmed] = useState(false);
  const [showCashflowPlan, setShowCashflowPlan] = useState(false);
  const [preSwapInput, setPreSwapInput] = useState<EstimateInput | null>(null);
  const [activeTradeRateId, setActiveTradeRateId] = useState<string>('form01');
  const [tradesPageQtyByTrade, setTradesPageQtyByTrade] = useState<Record<string, number>>({});
  const [partnerSegment, setPartnerSegment] = useState<'land' | 'sacco' | 'chama' | 'studio'>(
    'land'
  );

  // Free trial & local purchase state
  const [freeUsed, setFreeUsed] = useState<boolean>(() => {
    try {
      return (
        localStorage.getItem('bsk_free_quote_used') === '1' ||
        localStorage.getItem('bsk_demo_free_used') === '1'
      );
    } catch {
      return false;
    }
  });
  const [localBundleActive, setLocalBundleActive] = useState(false);
  const [unlockedLocalProducts, setUnlockedLocalProducts] = useState<Set<ProductId>>(
    () => new Set()
  );
  const [sessionReceipts, setSessionReceipts] = useState<PurchaseReceiptDoc[]>([]);

  // Partner ?partner= (with ?ref= fallback) & generator
  const [partnerRef, setPartnerRef] = useState<string>(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      return sp.get('partner')?.trim() || sp.get('ref')?.trim() || '';
    } catch {
      return '';
    }
  });
  const [partnerSlugInput, setPartnerSlugInput] = useState('kiambu-hardware');

  // Emails & inputs
  const [checkoutEmail, setCheckoutEmail] = useState('');
  const [fundiEmail, setFundiEmail] = useState('');

  // Modals for AI Floor Plan, QS Review, & M-Pesa/Card Checkout
  const [aiUploaderOpen, setAiUploaderOpen] = useState(false);
  const [qsModalOpen, setQsModalOpen] = useState(false);
  const [pendingExportMode, setPendingExportMode] = useState<'quote' | 'audit'>('quote');
  const [checkoutState, setCheckoutState] = useState<{
    open: boolean;
    productId: ProductId;
    emailDefault: string;
  }>({
    open: false,
    productId: 'single-quote',
    emailDefault: '',
  });

  // Firebase Auth + Firestore Workspace state
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [userProfile, setUserProfile] = useState<UserProfileDoc | null>(null);
  const [savedProjects, setSavedProjects] = useState<SavedProjectDoc[]>([]);
  const [firestoreReceipts, setFirestoreReceipts] = useState<PurchaseReceiptDoc[]>([]);
  const [savingProject, setSavingProject] = useState(false);
  const [excelDownloading, setExcelDownloading] = useState<string | null>(null);
  const [sheetExporting, setSheetExporting] = useState(false);
  const [lastGoogleSheet, setLastGoogleSheet] = useState<GoogleSheetExportResult | null>(null);

  const bundleActive = Boolean(userProfile?.bundleActive || localBundleActive);

  const estimate = useMemo(() => calculateEstimate(quoteInput), [quoteInput]);
  const phaseCashflow = useMemo(
    () => calculate4PhaseCashflow(quoteInput, estimate),
    [quoteInput, estimate]
  );
  const smartSwaps = useMemo(
    () => getSmartValueEngineeringSwaps(quoteInput, estimate),
    [quoteInput, estimate]
  );
  const auditSummary = useMemo(() => {
    if (!rawAuditResponse) return null;
    return compareFundiQuoteToBenchmarks(rawAuditResponse, estimate.county);
  }, [rawAuditResponse, estimate.county]);

  const allReceipts = useMemo(() => {
    const merged = new Map<string, PurchaseReceiptDoc>();
    for (const r of firestoreReceipts) {
      merged.set(r.receiptRef, r);
    }
    for (const r of sessionReceipts) {
      if (!merged.has(r.receiptRef)) merged.set(r.receiptRef, r);
    }
    return Array.from(merged.values());
  }, [firestoreReceipts, sessionReceipts]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
  };

  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => setToastMsg(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  useEffect(() => {
    applyRouteSeoMeta(view);
  }, [view]);

  // Auth listener + Firestore live subscriptions
  useEffect(() => {
    let unsubProfile: (() => void) | null = null;
    let unsubProjects: (() => void) | null = null;
    let unsubReceipts: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      setAuthLoading(false);

      if (unsubProfile) unsubProfile();
      if (unsubProjects) unsubProjects();
      if (unsubReceipts) unsubReceipts();
      unsubProfile = null;
      unsubProjects = null;
      unsubReceipts = null;

      if (!user) {
        setUserProfile(null);
        setSavedProjects([]);
        setFirestoreReceipts([]);
        return;
      }

      if (user.email) {
        setCheckoutEmail((prev) => prev || user.email || '');
        setFundiEmail((prev) => prev || user.email || '');
      }

      try {
        await ensureUserProfile(user, 'Nairobi');
      } catch (err) {
        console.error(err);
      }

      unsubProfile = subscribeUserProfile(
        user.uid,
        (profile) => setUserProfile(profile),
        (err) => console.error('Profile subscription error:', err)
      );

      unsubProjects = subscribeSavedProjects(
        user.uid,
        (projects) => setSavedProjects(projects),
        (err) => console.error('Projects subscription error:', err)
      );

      unsubReceipts = subscribePurchaseReceipts(
        user.uid,
        (receipts) => setFirestoreReceipts(receipts),
        (err) => console.error('Receipts subscription error:', err)
      );
    });

    return () => {
      unsubAuth();
      if (unsubProfile) unsubProfile();
      if (unsubProjects) unsubProjects();
      if (unsubReceipts) unsubReceipts();
    };
  }, []);

  useEffect(() => {
    setSelectedCountyCode(quoteInput.countyCode);
  }, [quoteInput.countyCode]);

  useEffect(() => {
    const onPopState = () => {
      setView(pathToViewId(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (nextView: ViewId, opts?: { trial?: boolean; ref?: string }) => {
    setView(nextView);
    setMobileMenuOpen(false);
    try {
      const basePath = VIEW_TO_PATH[nextView] || '/';
      const params = new URLSearchParams();
      const effectiveRef = opts?.ref ?? partnerRef;
      if (effectiveRef) params.set('partner', effectiveRef);
      if (opts?.trial) params.set('trial', '1');
      const query = params.toString();
      const nextUrl = query ? `${basePath}?${query}` : basePath;
      if (window.location.pathname + window.location.search !== nextUrl) {
        window.history.pushState({}, '', nextUrl);
      }
    } catch {
      // ignore history errors in sandboxed iframes
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const selectTradeMode = (mode: string, customQty?: number) => {
    const trade = TRADES.find((t) => t.id === mode);
    setQuoteInput((prev) => ({
      ...prev,
      mode,
      singleTradeQty:
        typeof customQty === 'number' && customQty > 0
          ? customQty
          : trade
          ? trade.defaultQty
          : prev.singleTradeQty,
    }));
  };

  const handleTradeSpecChange = (tradeId: string, key: string, value: TradeSpecValue) => {
    setQuoteInput((prev) => {
      const current = {
        ...getDefaultTradeSpecs(tradeId),
        ...(prev.tradeSpecs?.[tradeId] || {}),
      };
      if (key.startsWith('rate_') && value === 0) {
        delete current[key];
      } else {
        current[key] = value;
      }
      return {
        ...prev,
        tradeSpecs: {
          ...(prev.tradeSpecs || {}),
          [tradeId]: current,
        },
      };
    });
  };

  const handleTradeSpecReset = (tradeId: string) => {
    setQuoteInput((prev) => ({
      ...prev,
      tradeSpecs: {
        ...(prev.tradeSpecs || {}),
        [tradeId]: getDefaultTradeSpecs(tradeId),
      },
    }));
  };

  const handleTradeRateReset = (tradeId: string) => {
    setQuoteInput((prev) => ({
      ...prev,
      tradeSpecs: {
        ...(prev.tradeSpecs || {}),
        [tradeId]: stripCustomTradeRates(prev.tradeSpecs?.[tradeId]),
      },
    }));
    showToast('Restored 2026 county benchmark rates.');
  };

  const handleOpenTradeInStudio = (tradeId: string, customQty?: number) => {
    selectTradeMode(tradeId, customQty);
    navigate('quote');
    showToast('Calculator loaded in Quote Studio.');
  };

  const handleClaimFreeTrial = () => {
    if (freeUsed && !bundleActive) {
      showToast('Free trial already used. Upgrade via M-Pesa or Card below.');
      return;
    }
    downloadPreliminaryPdf({
      input: quoteInput,
      estimate,
      isFreeTrial: true,
    });
    if (!bundleActive) {
      setFreeUsed(true);
      try {
        localStorage.setItem('bsk_free_quote_used', '1');
        localStorage.setItem('bsk_free_form_id', quoteInput.mode);
        localStorage.setItem('bsk_demo_free_used', '1');
      } catch {
        // ignore storage errors
      }
    }
    showToast('Free preliminary PDF downloaded.');
  };

  const handleDownloadQuotePdf = (receiptRef?: string) => {
    downloadPreliminaryPdf({
      input: quoteInput,
      estimate,
      receiptRef: receiptRef || userProfile?.bundleReceiptRef || 'BSK-BUNDLE',
    });
    showToast('Preliminary Estimate PDF downloaded.');
  };

  const handleDownloadXlsx = async (kit: 'trade-material-calc' | 'home-builder-tracker') => {
    setExcelDownloading(kit);
    try {
      if (kit === 'trade-material-calc') {
        await downloadTradeMaterialCalculatorXlsx();
        showToast('6-in-1 Trade Calculator (.xlsx) downloaded.');
      } else {
        await downloadHomeBuilderTrackerXlsx(estimate.grandTotalKsh);
        showToast('2026 Home Builder & M-Pesa Tracker (.xlsx) downloaded.');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Excel export failed.');
    } finally {
      setExcelDownloading(null);
    }
  };

  const handleExportGoogleSheet = async (existingSpreadsheetId?: string) => {
    setSheetExporting(true);
    try {
      const accessToken = await ensureGoogleSheetsAccessToken();
      const exported = await exportEstimateToGoogleSheet({
        accessToken,
        input: quoteInput,
        estimate,
        existingSpreadsheetId,
      });
      setLastGoogleSheet(exported);
      showToast(
        existingSpreadsheetId
          ? `Updated Google Sheet "${exported.title}".`
          : `Exported "${exported.title}" to Google Sheets!`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sheets export failed.';
      if (msg.toLowerCase().includes('credential') || msg.toLowerCase().includes('401') || msg.toLowerCase().includes('auth')) {
        clearCachedSheetsAccessToken();
      }
      showToast(msg);
    } finally {
      setSheetExporting(false);
    }
  };

  // Auto-verify returning Paystack redirect (?paystack_ref=...)
  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const ref = sp.get('paystack_ref') || sp.get('reference');
      if (!ref) return;
      void (async () => {
        try {
          const resp = await fetch('/api/verify-payment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ reference: ref }),
          });
          const data = await resp.json();
          if (resp.ok && data.verified) {
            await handlePurchaseComplete({
              receiptRef: data.receiptRef,
              email: data.email,
              productId: data.productId as ProductId,
              productTitle: data.productTitle,
              amountKsh: data.amountKsh,
              paymentMethod: data.paymentMethod,
            });
          }
        } catch {
          // ignore silent callback check errors
        } finally {
          const cleanUrl =
            window.location.pathname +
            (partnerRef ? `?partner=${encodeURIComponent(partnerRef)}` : '');
          window.history.replaceState({}, '', cleanUrl);
        }
      })();
    } catch {
      // ignore URL parsing errors
    }
  }, []);

  const openCheckout = (
    productId: ProductId,
    emailValue: string,
    allowBlankEmail = false
  ) => {
    const cleanEmail = (emailValue || currentUser?.email || '').trim();
    if (!allowBlankEmail && !cleanEmail.includes('@')) {
      showToast('Enter your email first so M-Pesa / Card can issue your receipt.');
      return;
    }
    setCheckoutState({
      open: true,
      productId,
      emailDefault: cleanEmail,
    });
  };

  const handlePurchaseComplete = async (receipt: VerifiedPurchaseResult) => {
    setUnlockedLocalProducts((prev) => {
      const next = new Set(prev);
      next.add(receipt.productId);
      if (receipt.productId === 'builder-pass-30d') {
        next.add('single-quote');
        next.add('trade-material-calc');
        next.add('home-builder-tracker');
      }
      return next;
    });

    if (receipt.productId === 'builder-pass-30d') {
      setLocalBundleActive(true);
    }

    const sessionEntry: PurchaseReceiptDoc = {
      id: `sess_${Date.now()}`,
      ownerUid: currentUser?.uid || 'guest',
      receiptRef: receipt.receiptRef,
      email: receipt.email,
      productId: receipt.productId,
      productTitle: receipt.productTitle,
      amountKsh: receipt.amountKsh,
      paymentMethod: receipt.paymentMethod,
      partnerRef: partnerRef || undefined,
    };
    setSessionReceipts((prev) => [sessionEntry, ...prev]);

    if (currentUser) {
      try {
        await recordVerifiedPurchase(currentUser.uid, {
          receiptRef: receipt.receiptRef,
          email: receipt.email,
          productId: receipt.productId,
          productTitle: receipt.productTitle,
          amountKsh: receipt.amountKsh,
          paymentMethod: receipt.paymentMethod,
          partnerRef: partnerRef || undefined,
        });
      } catch (err) {
        console.error('Failed to sync receipt to Firestore:', err);
      }
    }

    // Forward verified order/lead to existing Google Sheet Apps Script webhook
    void postAppsScriptLead({
      quoteNumber: receipt.receiptRef,
      trade: receipt.productTitle,
      email: receipt.email,
      county: estimate.county.name,
      project: `${estimate.tradeName} · ${estimate.areaLabel}`,
      partner: partnerRef || undefined,
      materialsTotal: estimate.substructureKsh + estimate.superstructureKsh,
      labourTotal: estimate.mepKsh,
      grandTotal: receipt.amountKsh,
      status: `Paid (${receipt.paymentMethod.toUpperCase()})`,
    });

    // Immediate file release
    if (receipt.productId === 'single-quote') {
      if (pendingExportMode === 'audit' && auditSummary) {
        downloadFundiAuditPdf({
          audit: auditSummary,
          receiptRef: receipt.receiptRef,
        });
        showToast('Verified Fundi Quote Audit PDF downloaded.');
        setPendingExportMode('quote');
      } else {
        handleDownloadQuotePdf(receipt.receiptRef);
      }
    } else if (receipt.productId === 'trade-material-calc') {
      await handleDownloadXlsx('trade-material-calc');
    } else if (receipt.productId === 'home-builder-tracker') {
      await handleDownloadXlsx('home-builder-tracker');
    } else if (receipt.productId === 'builder-pass-30d') {
      showToast(
        `1-Time Builder Bundle Active (${receipt.receiptRef})! All PDFs & Excel sheets unlocked.`
      );
    }
  };

  const handleExportAuditPdf = () => {
    if (!auditSummary) return;
    if (bundleActive || unlockedLocalProducts.has('single-quote')) {
      downloadFundiAuditPdf({
        audit: auditSummary,
        receiptRef: userProfile?.bundleReceiptRef || 'BSK-BUNDLE',
      });
      showToast('Fundi Quote Audit PDF downloaded.');
      return;
    }
    if (!freeUsed) {
      downloadFundiAuditPdf({
        audit: auditSummary,
        isFreeTrial: true,
      });
      setFreeUsed(true);
      try {
        localStorage.setItem('bsk_free_quote_used', '1');
        localStorage.setItem('bsk_demo_free_used', '1');
      } catch {
        // ignore storage errors
      }
      showToast('Free Fundi Quote Audit PDF downloaded.');
      return;
    }
    setPendingExportMode('audit');
    setCheckoutState({
      open: true,
      productId: 'single-quote',
      emailDefault: checkoutEmail || currentUser?.email || '',
    });
  };

  const handleExportAuditSheets = async () => {
    if (!auditSummary) return;
    if (!bundleActive && !unlockedLocalProducts.has('single-quote') && freeUsed) {
      setPendingExportMode('audit');
      setCheckoutState({
        open: true,
        productId: 'single-quote',
        emailDefault: checkoutEmail || currentUser?.email || '',
      });
      return;
    }
    setSheetExporting(true);
    try {
      const accessToken = await ensureGoogleSheetsAccessToken();
      const exported = await exportFundiAuditToGoogleSheet({
        accessToken,
        audit: auditSummary,
      });
      setLastGoogleSheet(exported);
      if (!bundleActive && !freeUsed) {
        setFreeUsed(true);
        try {
          localStorage.setItem('bsk_free_quote_used', '1');
        } catch {
          // ignore storage errors
        }
      }
      showToast(`Exported "${exported.title}" to Google Sheets!`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sheets audit export failed.';
      if (
        msg.toLowerCase().includes('credential') ||
        msg.toLowerCase().includes('401') ||
        msg.toLowerCase().includes('auth')
      ) {
        clearCachedSheetsAccessToken();
      }
      showToast(msg);
    } finally {
      setSheetExporting(false);
    }
  };

  const handleApplySmartSwap = (swap: SmartSwapSuggestion) => {
    if (!swap.applyPatch) return;
    setPreSwapInput(quoteInput);
    setQuoteInput((prev) => ({
      ...prev,
      ...swap.applyPatch,
      overrideSqm: swap.applyPatch?.livingSize ? undefined : prev.overrideSqm,
    }));
    showToast(`${swap.title} applied (${swap.impactLabel}).`);
  };

  const handleUndoSmartSwap = () => {
    if (!preSwapInput) return;
    setQuoteInput(preSwapInput);
    setPreSwapInput(null);
    showToast('Reverted previous estimate specification.');
  };

  const handleSaveProject = async () => {
    if (!currentUser) {
      showToast('Sign in with Google in Workspace to save projects to Cloud sync.');
      navigate('workspace');
      return;
    }
    setSavingProject(true);
    try {
      const soilLabel = SOIL_MAP[quoteInput.soilCode].label;
      const title =
        quoteInput.mode === 'space-builder'
          ? `${estimate.county.name} ${quoteInput.bedrooms}-Bed ${
              quoteInput.houseType === 'maisonette'
                ? 'Maisonette'
                : quoteInput.houseType === 'bedsitter'
                ? 'Rental Block'
                : 'Bungalow'
            } (${soilLabel})`
          : `${estimate.county.name} · ${estimate.tradeName}`;

      await saveWorkspaceProject(currentUser.uid, {
        title,
        mode: quoteInput.mode,
        countyCode: estimate.county.code,
        countyName: estimate.county.name,
        soilCode: quoteInput.soilCode,
        roofType: quoteInput.roofType,
        finishTier: quoteInput.finishTier,
        houseType: quoteInput.houseType,
        bedrooms: quoteInput.bedrooms,
        bathrooms: quoteInput.bathrooms,
        livingSize: quoteInput.livingSize,
        includeMep: quoteInput.includeMep,
        singleTradeQty: quoteInput.singleTradeQty,
        areaLabel: estimate.areaLabel,
        substructureKsh: estimate.substructureKsh,
        superstructureKsh: estimate.superstructureKsh,
        mepKsh: estimate.mepKsh,
        grandTotalKsh: estimate.grandTotalKsh,
        tradeSpecs:
          quoteInput.mode !== 'space-builder' ? quoteInput.tradeSpecs?.[quoteInput.mode] : undefined,
        appliedSpecLabels:
          estimate.appliedSpecLabels.length > 0 ? estimate.appliedSpecLabels : undefined,
        partnerRef: partnerRef || undefined,
      });
      showToast('Saved to Workspace in Cloud Firestore.');
    } catch (err) {
      showToast(
        getFriendlyFirestoreErrorMessage(
          err,
          "Couldn't save to Workspace right now. Please check your connection or sign in again."
        )
      );
    } finally {
      setSavingProject(false);
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    try {
      await deleteWorkspaceProject(projectId);
      showToast('Project removed from Workspace.');
    } catch (err) {
      showToast(
        getFriendlyFirestoreErrorMessage(
          err,
          "Couldn't remove this project right now. Please check your connection or sign in again."
        )
      );
    }
  };

  const handleLoadProject = (proj: SavedProjectDoc) => {
    setQuoteInput((prev) => ({
      mode: proj.mode || 'space-builder',
      countyCode: proj.countyCode,
      houseType: proj.houseType || 'bungalow',
      bedrooms: proj.bedrooms || 3,
      bathrooms: proj.bathrooms || 2,
      livingSize: proj.livingSize || 'standard',
      soilCode: proj.soilCode || 'red-firm',
      roofType: proj.roofType || 'pitched-mabati',
      finishTier: proj.finishTier || 'standard',
      includeMep: proj.includeMep ?? true,
      singleTradeQty: proj.singleTradeQty || 120,
      tradeSpecs:
        proj.mode && proj.mode !== 'space-builder' && proj.tradeSpecs
          ? { ...(prev.tradeSpecs || {}), [proj.mode]: proj.tradeSpecs }
          : prev.tradeSpecs,
    }));
    navigate('quote');
    showToast(`Loaded "${proj.title}" in Quote Studio.`);
  };

  const handleApplyGuideSpec = (spec: (typeof GUIDES)[number]['spec'], title: string) => {
    setQuoteInput((prev) => ({
      ...prev,
      mode: 'space-builder',
      houseType: spec.houseType,
      bedrooms: spec.bedrooms,
      bathrooms: spec.bathrooms,
      livingSize: spec.livingSize,
      roofType: spec.roofType,
      finishTier: spec.finishTier,
      countyCode: spec.countyCode,
      soilCode: spec.soilCode,
    }));
    navigate('quote');
    showToast(`Loaded guide specs: ${title}`);
  };

  const handleApplyAiSpecs = (specs: FloorPlanExtraction) => {
    setAiExtracted(specs);
    setSiteDetailsConfirmed(false);
    setStudioTab('estimate');
    setQuoteInput((prev) => ({
      ...prev,
      mode: 'space-builder',
      houseType: specs.houseType,
      bedrooms: specs.bedrooms,
      bathrooms: specs.bathrooms,
      livingSize: specs.livingSize,
      roofType: specs.roofType,
      finishTier: specs.finishTier,
      overrideSqm: specs.estimatedAreaSqm,
    }));
    showToast(
      `AI Floor Plan applied (${specs.confidence} confidence): ${specs.bedrooms}-Bed ${specs.houseType} (~${specs.estimatedAreaSqm} m²). Confirm missing site details.`
    );
  };

  const cleanPartnerSlug = useMemo(() => {
    return (
      partnerSlugInput
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-|-$/g, '') || 'partner'
    );
  }, [partnerSlugInput]);

  const partnerShareUrl = useMemo(() => {
    const baseUrl = SITE_CONFIG.siteUrl.replace(/\/+$/, '');
    return `${baseUrl}/?partner=${cleanPartnerSlug}`;
  }, [cleanPartnerSlug]);

  const copyText = async (
    text: string,
    msg: string,
    copiedKey?: 'link' | 'whatsapp'
  ) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(msg);
      if (copiedKey) {
        setCopiedPartnerBtn(copiedKey);
        window.setTimeout(() => {
          setCopiedPartnerBtn((prev) => (prev === copiedKey ? null : prev));
        }, 2200);
      }
    } catch {
      showToast('Copy failed — copy directly from the field.');
    }
  };

  const handleReceiptsRestored = (records: RecoveredPurchaseRecord[]) => {
    setUnlockedLocalProducts((prev) => {
      const next = new Set(prev);
      for (const rec of records) {
        next.add(rec.productId);
        if (rec.productId === 'builder-pass-30d') {
          next.add('single-quote');
          next.add('trade-material-calc');
          next.add('home-builder-tracker');
        }
      }
      return next;
    });
    if (records.some((r) => r.productId === 'builder-pass-30d')) {
      setLocalBundleActive(true);
    }
    setSessionReceipts((prev) => {
      const map = new Map<string, PurchaseReceiptDoc>();
      for (const item of prev) map.set(item.receiptRef, item);
      for (const rec of records) {
        if (!map.has(rec.receiptRef)) {
          map.set(rec.receiptRef, {
            id: `rec_${rec.receiptRef}`,
            ownerUid: currentUser?.uid || 'guest',
            receiptRef: rec.receiptRef,
            email: rec.email,
            productId: rec.productId,
            productTitle: rec.productTitle,
            amountKsh: rec.amountKsh,
            paymentMethod: rec.paymentMethod || 'mpesa',
          });
        }
      }
      return Array.from(map.values());
    });
    showToast(`Restored ${records.length} verified purchase${records.length === 1 ? '' : 's'}.`);
  };

  const hasSingleQuoteAccess = bundleActive || unlockedLocalProducts.has('single-quote');
  const hasCalculatorAccess = bundleActive || unlockedLocalProducts.has('trade-material-calc');
  const hasTrackerAccess = bundleActive || unlockedLocalProducts.has('home-builder-tracker');

  return (
    <div className="relative isolate z-0 min-h-screen bg-[#0E0F12] text-[#F4F4F5] pb-20 md:pb-0">
      {/* Subtle Blended Twilight Crane + Warm Obsidian Architectural Layers */}
      <img
        src="/assets/aistudio/buildsmart-new-01-low-angle-crane_8185fcd1.jpg"
        alt=""
        aria-hidden="true"
        className="fixed inset-0 -z-30 h-full w-full object-cover object-center opacity-20 grayscale contrast-110 pointer-events-none select-none"
      />
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-20 bg-gradient-to-b from-[#0E0F12]/80 via-[#0E0F12]/90 to-[#0E0F12]/96 pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-10 obsidian-arch-grid pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-10 obsidian-amber-glow pointer-events-none"
      />

      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#0E0F12]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="flex items-center gap-2.5 text-left"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F59E0B] text-sm font-extrabold text-[#0E0F12]">
              BK
            </span>
            <span className="text-sm font-bold tracking-tight text-[#F4F4F5] font-display whitespace-nowrap shrink-0">
              BuildSmart Kenya
            </span>
          </button>

          <nav className="hidden items-center gap-6 md:flex">
            <button
              type="button"
              onClick={() => navigate('quote')}
              className={`whitespace-nowrap shrink-0 text-sm font-semibold transition ${
                view === 'quote'
                  ? 'text-[#F59E0B] underline underline-offset-4'
                  : 'text-[#F59E0B] hover:text-[#D97706]'
              }`}
            >
              Quote Studio
            </button>
            <button
              type="button"
              onClick={() => navigate('trades')}
              className={`whitespace-nowrap shrink-0 text-sm font-medium transition ${
                view === 'trades'
                  ? 'text-[#F4F4F5] font-semibold underline underline-offset-4'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              Trades
            </button>
            <button
              type="button"
              onClick={() => navigate('toolkits')}
              className={`whitespace-nowrap shrink-0 text-sm font-medium transition ${
                view === 'toolkits'
                  ? 'text-[#F4F4F5] font-semibold underline underline-offset-4'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              Toolkits
            </button>
            <button
              type="button"
              onClick={() => navigate('workspace')}
              className="whitespace-nowrap shrink-0 rounded-lg border border-white/[0.12] bg-[#1F222A] px-3.5 py-1.5 text-sm font-semibold text-[#F4F4F5] transition hover:bg-[#272B35]"
            >
              Workspace{currentUser ? ' ✓' : ''}
            </button>
          </nav>

          <div className="flex items-center gap-2">
            {partnerRef && (
              <span className="text-[11px] font-semibold text-[#F59E0B] bg-[#F59E0B]/[0.12] rounded-md px-2 py-0.5 whitespace-nowrap">
                Partner: {partnerRef}
              </span>
            )}
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-white/[0.12] bg-[#1F222A] px-3 py-1.5 text-xs font-semibold text-[#F4F4F5] md:hidden"
              aria-label="Toggle navigation menu"
            >
              <Menu className="h-3.5 w-3.5" />
              Menu
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-white/[0.08] bg-[#0E0F12]/95 px-4 py-3 md:hidden">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => navigate('quote')}
                className="rounded-lg bg-[#F59E0B]/[0.14] border border-white/[0.08] px-3 py-2 text-left text-sm font-semibold text-[#F59E0B]"
              >
                Quote Studio
              </button>
              <button
                type="button"
                onClick={() => navigate('trades')}
                className="rounded-lg bg-[#16181D] border border-white/[0.08] px-3 py-2 text-left text-sm font-medium text-[#F4F4F5]"
              >
                All 12 Trades
              </button>
              <button
                type="button"
                onClick={() => navigate('toolkits')}
                className="rounded-lg bg-[#16181D] border border-white/[0.08] px-3 py-2 text-left text-sm font-medium text-[#F4F4F5]"
              >
                Toolkits
              </button>
              <button
                type="button"
                onClick={() => navigate('guides')}
                className="rounded-lg bg-[#16181D] border border-white/[0.08] px-3 py-2 text-left text-sm font-medium text-[#F4F4F5]"
              >
                Builder Guides
              </button>
              <button
                type="button"
                onClick={() => navigate('partners')}
                className="rounded-lg bg-[#16181D] border border-white/[0.08] px-3 py-2 text-left text-sm font-medium text-[#F4F4F5]"
              >
                Partners
              </button>
              <button
                type="button"
                onClick={() => navigate('workspace')}
                className="rounded-lg bg-[#1F222A] border border-white/[0.12] px-3 py-2 text-left text-sm font-semibold text-[#F4F4F5]"
              >
                Workspace{currentUser ? ' (Signed In)' : ''}
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Toast Banner */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-4 right-4 sm:left-auto sm:right-4 top-16 z-50 sm:max-w-sm rounded-xl bg-[#16181D] px-4 py-3 text-sm font-medium text-[#F4F4F5] shadow-2xl border border-white/[0.12] flex items-start justify-between gap-3"
        >
          <span className="break-words leading-snug">{toastMsg}</span>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            className="shrink-0 rounded-md p-0.5 text-[#A1A1AA] hover:bg-[#1F222A] hover:text-[#F4F4F5] transition"
            aria-label="Dismiss notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* VIEW: HOME */}
      {view === 'home' && (
        <main className="mx-auto max-w-6xl px-4 py-8 space-y-6">
          <section className="rounded-2xl border border-white/[0.08] bg-[#16181D]/95 backdrop-blur-md p-6 sm:p-8 shadow-2xl">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7 space-y-4">
                <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#F4F4F5] headline-balance">
                  Price Your Kenyan Build in 60 Seconds—By Rooms, County &amp; Soil Type.
                </h1>
                <p className="text-sm sm:text-base text-[#A1A1AA] leading-relaxed">
                  Scan any architectural floor plan, check a fundi quote against 2026 county rates,
                  or launch Quote Studio across all 12 Kenyan trades—your first quote PDF is free.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setStudioTab('estimate');
                      navigate('quote');
                    }}
                    className="rounded-xl bg-[#F59E0B] px-5 py-3 text-sm font-bold text-[#0E0F12] shadow-sm transition hover:bg-[#D97706]"
                  >
                    Open Quote Studio (Free Trial) →
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStudioTab('estimate');
                      navigate('quote');
                      setAiUploaderOpen(true);
                    }}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/[0.12] bg-[#1F222A] px-4 py-3 text-sm font-bold text-[#F4F4F5] transition hover:bg-[#272B35]"
                  >
                    <Sparkles className="h-4 w-4 text-[#F59E0B]" />
                    Upload Floor Plan (PDF or WhatsApp Photo)
                  </button>
                  <button
                    type="button"
                    onClick={() => setModal({ type: 'sample-pdf' })}
                    className="rounded-xl border border-white/[0.12] bg-[#1F222A] px-4 py-3 text-sm font-semibold text-[#F4F4F5] transition hover:bg-[#272B35]"
                  >
                    View 120 m² Sample PDF
                  </button>
                </div>
                {!isOnline && (
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F59E0B]">
                    <WifiOff className="h-3.5 w-3.5" />
                    <span>Online connection required for AI scan/quote check</span>
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 space-y-3">
                <div className="rounded-xl border border-white/[0.08] bg-[#0B0C0F] p-4 text-[#F4F4F5]">
                  <div className="flex items-center justify-between text-xs text-[#A1A1AA] mb-2.5">
                    <span className="font-semibold text-[#F59E0B]">60-Sec Walkthrough</span>
                    <span>Space Builder + M-Pesa</span>
                  </div>
                  <div className="relative overflow-hidden rounded-lg border border-white/[0.08] bg-[#0B0C0F] flex items-center justify-center">
                    <div className="aspect-[9/16] max-h-[340px] w-full flex items-center justify-center bg-[#0B0C0F]">
                      <video
                        src="/assets/aistudio/demo_8b7fc79f.mp4"
                        autoPlay
                        loop
                        muted={heroVideoMuted}
                        playsInline
                        preload="metadata"
                        aria-label="BuildSmart Kenya 60-second walkthrough video"
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setHeroVideoMuted((m) => !m)}
                      className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#0E0F12]/85 backdrop-blur-md px-2.5 py-1.5 text-[11px] font-semibold text-[#F4F4F5] transition hover:bg-[#1F222A]"
                      aria-label={heroVideoMuted ? 'Turn video sound on' : 'Mute video sound'}
                    >
                      {heroVideoMuted ? (
                        <>
                          <VolumeX className="h-3.5 w-3.5 text-[#F59E0B]" />
                          <span>Sound Off</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3.5 w-3.5 text-[#10B981]" />
                          <span>Sound On</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Primary Hero Entry Card: Fundi Quote Checker */}
                <button
                  type="button"
                  onClick={() => {
                    setStudioTab('check-quote');
                    navigate('quote');
                  }}
                  className="w-full rounded-xl border border-white/[0.08] bg-[#16181D] p-3.5 text-left transition hover:bg-[#1C1F26] hover:border-white/[0.16] flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="inline-block rounded-md bg-[#10B981]/[0.12] px-2 py-0.5 text-[11px] font-bold text-[#10B981] mb-1">
                      New · Free AI Quote Audit
                    </div>
                    <div className="text-sm font-bold text-[#F4F4F5]">
                      Check a Fundi / Hardware Quote for Overcharges →
                    </div>
                  </div>
                  <ShieldCheck className="h-5 w-5 text-[#10B981] shrink-0" />
                </button>
              </div>
            </div>
          </section>

          {/* 3-Card Role Path Selector */}
          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#A1A1AA]">
              Who Are You? Choose Your Path
            </h2>
            <div className="grid gap-4 md:grid-cols-3">
              <button
                type="button"
                onClick={() => {
                  setStudioTab('estimate');
                  navigate('quote');
                }}
                className="group rounded-2xl border border-white/[0.08] bg-[#16181D] p-5 text-left shadow-sm transition hover:bg-[#1C1F26] hover:border-white/[0.16]"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="rounded-md bg-[#10B981]/[0.12] px-2.5 py-0.5 text-[11px] font-bold text-[#10B981]">
                    Homeowner &amp; Diaspora
                  </span>
                  <span className="text-xs font-semibold text-[#F59E0B] group-hover:translate-x-0.5 transition">
                    Start Free →
                  </span>
                </div>
                <div className="text-base font-bold text-[#F4F4F5]">Plan &amp; Track Your Build</div>
                <p className="mt-1 text-xs text-[#A1A1AA]">
                  Estimate rooms, county &amp; soil cost in 60 seconds, check fundi quotes, and
                  track M-Pesa site spend offline.
                </p>
              </button>

              <button
                type="button"
                onClick={() => navigate('trades')}
                className="group rounded-2xl border border-white/[0.08] bg-[#16181D] p-5 text-left shadow-sm transition hover:bg-[#1C1F26] hover:border-white/[0.16]"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="rounded-md bg-[#F59E0B]/[0.12] px-2.5 py-0.5 text-[11px] font-bold text-[#F59E0B]">
                    Fundi &amp; Contractor
                  </span>
                  <span className="text-xs font-semibold text-[#F59E0B] group-hover:translate-x-0.5 transition">
                    Open Tools →
                  </span>
                </div>
                <div className="text-base font-bold text-[#F4F4F5]">
                  Quote Clients &amp; Count Materials
                </div>
                <p className="mt-1 text-xs text-[#A1A1AA]">
                  Use all 12 trade calculators, the offline 6-in-1 Excel sheet, and your partner
                  referral link.
                </p>
              </button>

              <button
                type="button"
                onClick={() => navigate('partners')}
                className="group rounded-2xl border border-white/[0.08] bg-[#16181D] p-5 text-left shadow-sm transition hover:bg-[#1C1F26] hover:border-white/[0.16]"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="rounded-md bg-[#1F222A] px-2.5 py-0.5 text-[11px] font-bold text-[#F4F4F5]">
                    Hardware Vendor &amp; Supplier
                  </span>
                  <span className="text-xs font-semibold text-[#F59E0B] group-hover:translate-x-0.5 transition">
                    Partner Link →
                  </span>
                </div>
                <div className="text-base font-bold text-[#F4F4F5]">
                  Turn Walk-In Quotes Into Sales
                </div>
                <p className="mt-1 text-xs text-[#A1A1AA]">
                  Give builders a free 2026 cost &amp; material estimate link at your counter or on
                  WhatsApp.
                </p>
              </button>
            </div>
          </section>

          {/* 4-Step Interactive How-To Guide */}
          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#A1A1AA]">
              How BuildSmart Kenya Works (Click Any Step to Start)
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <button
                type="button"
                onClick={() => {
                  setStudioTab('estimate');
                  navigate('quote');
                }}
                className="group rounded-2xl border border-white/[0.08] bg-[#16181D] p-4 text-left shadow-sm transition hover:bg-[#1C1F26] hover:border-white/[0.16]"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="rounded-md bg-[#F59E0B]/[0.12] px-2 py-0.5 text-xs font-extrabold text-[#F59E0B]">
                    Step 01
                  </span>
                  <span className="text-xs font-semibold text-[#F59E0B] group-hover:translate-x-0.5 transition">
                    Open →
                  </span>
                </div>
                <div className="text-sm font-bold text-[#F4F4F5]">Pick Rooms or Trade</div>
                <p className="mt-1 text-xs text-[#A1A1AA]">
                  Use Space Builder (or pick 1 of 12 trades), select your County, and set Soil
                  Condition.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStudioTab('estimate');
                  navigate('quote');
                  setAiUploaderOpen(true);
                }}
                className="group rounded-2xl border border-white/[0.08] bg-[#16181D] p-4 text-left shadow-sm transition hover:bg-[#1C1F26] hover:border-white/[0.16]"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="rounded-md bg-[#F59E0B]/[0.12] px-2 py-0.5 text-xs font-extrabold text-[#F59E0B]">
                    Step 02
                  </span>
                  <span className="text-xs font-semibold text-[#F59E0B] group-hover:translate-x-0.5 transition">
                    Try AI →
                  </span>
                </div>
                <div className="text-sm font-bold text-[#F4F4F5]">AI Floor-Plan Scan</div>
                <p className="mt-1 text-xs text-[#A1A1AA]">
                  Have a drawing? Upload a PDF or WhatsApp photo and AI auto-fills bedrooms, area,
                  and roof specs.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStudioTab('check-quote');
                  navigate('quote');
                }}
                className="group rounded-2xl border border-white/[0.08] bg-[#16181D] p-4 text-left shadow-sm transition hover:bg-[#1C1F26] hover:border-white/[0.16]"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="rounded-md bg-[#F59E0B]/[0.12] px-2 py-0.5 text-xs font-extrabold text-[#F59E0B]">
                    Step 03
                  </span>
                  <span className="text-xs font-semibold text-[#F59E0B] group-hover:translate-x-0.5 transition">
                    Audit Free →
                  </span>
                </div>
                <div className="text-sm font-bold text-[#F4F4F5]">Check Fundi Quotes</div>
                <p className="mt-1 text-xs text-[#A1A1AA]">
                  Paste WhatsApp quotes or upload receipts to spot overpricing and missing site
                  essentials.
                </p>
              </button>

              <button
                type="button"
                onClick={() => navigate('workspace')}
                className="group rounded-2xl border border-white/[0.08] bg-[#16181D] p-4 text-left shadow-sm transition hover:bg-[#1C1F26] hover:border-white/[0.16]"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="rounded-md bg-[#F59E0B]/[0.12] px-2 py-0.5 text-xs font-extrabold text-[#F59E0B]">
                    Step 04
                  </span>
                  <span className="text-xs font-semibold text-[#F59E0B] group-hover:translate-x-0.5 transition">
                    Workspace →
                  </span>
                </div>
                <div className="text-sm font-bold text-[#F4F4F5]">Save &amp; Request QS Review</div>
                <p className="mt-1 text-xs text-[#A1A1AA]">
                  Save your build in Workspace, recover purchases anytime, or request a BORAQS QS
                  review.
                </p>
              </button>
            </div>
          </section>
        </main>
      )}

      {/* VIEW: QUOTE STUDIO */}
      {view === 'quote' && (
        <section className="mx-auto max-w-6xl px-4 py-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-bold uppercase tracking-wider text-[#F59E0B]">
                Homeowner, Diaspora &amp; Fundi Studio
              </div>
              <h1 className="text-2xl font-bold text-[#F4F4F5]">Quote Studio</h1>
              <p className="text-xs sm:text-sm text-[#A1A1AA]">
                Scan a floor plan, estimate by rooms or any of the 12 trades, or audit a fundi
                quote against 2026 county rates.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {bundleActive && (
                <span className="rounded-md bg-[#10B981]/[0.12] px-3 py-1 text-xs font-bold text-[#10B981]">
                  Builder Bundle Active
                </span>
              )}
              <button
                type="button"
                onClick={() => navigate('home')}
                className="rounded-xl border border-white/[0.12] bg-[#1F222A] px-3.5 py-2 text-xs font-semibold text-[#F4F4F5] transition hover:bg-[#272B35]"
              >
                ← Home
              </button>
            </div>
          </div>

          {/* Primary Quote Studio Mode Switcher + Hero AI Floor-Plan Entry */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#16181D] p-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setStudioTab('estimate')}
                className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition ${
                  studioTab === 'estimate'
                    ? 'bg-[#F59E0B] text-[#0E0F12] shadow-sm hover:bg-[#D97706]'
                    : 'border border-white/[0.12] bg-[#1F222A] text-[#A1A1AA] hover:bg-[#272B35] hover:text-[#F4F4F5]'
                }`}
              >
                Estimate a Build
              </button>
              <button
                type="button"
                onClick={() => setStudioTab('check-quote')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition ${
                  studioTab === 'check-quote'
                    ? 'bg-[#10B981] text-[#0E0F12] shadow-sm hover:bg-[#059669]'
                    : 'bg-[#10B981]/[0.12] text-[#10B981] hover:bg-[#10B981]/[0.18]'
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                Check a Fundi / Hardware Quote
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!isOnline && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#F59E0B]">
                  <WifiOff className="h-3.5 w-3.5" />
                  Online connection required for AI scan/quote check
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setStudioTab('estimate');
                  setAiUploaderOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#1F222A] px-3.5 py-2 text-xs font-bold text-[#F4F4F5] transition hover:bg-[#272B35]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#F59E0B]" />
                Upload Floor Plan (PDF or WhatsApp Photo)
              </button>
            </div>
          </div>

          {studioTab === 'check-quote' ? (
            <FundiQuoteChecker
              county={estimate.county}
              onCountyChange={(code) =>
                setQuoteInput((prev) => ({ ...prev, countyCode: code }))
              }
              auditSummary={auditSummary}
              onAuditComplete={setRawAuditResponse}
              rawAuditResponse={rawAuditResponse}
              onExportAuditPdf={handleExportAuditPdf}
              onExportAuditSheets={handleExportAuditSheets}
              sheetExporting={sheetExporting}
            />
          ) : (
            <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
              {/* Left Controls */}
              <div className="lg:col-span-7 rounded-2xl border border-white/[0.08] bg-[#16181D] p-6 shadow-xl space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Quote Studio Mode"
                      value={quoteInput.mode}
                      onChange={(e) => selectTradeMode(e.target.value)}
                      className="rounded-xl border border-white/[0.12] bg-[#0B0C0F] px-3 py-2 text-xs sm:text-sm font-semibold text-[#F4F4F5] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
                    >
                      <option value="space-builder">Mode: No-Plan Space Builder</option>
                      <optgroup label="Structural & Exterior (01–07)">
                        {TRADES.filter((t) => t.group === 'structural').map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Interior, Plumbing & Electrical (08–12)">
                        {TRADES.filter((t) => t.group === 'interior').map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                    <button
                      type="button"
                      onClick={() => setAiUploaderOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#1F222A] px-3.5 py-2 text-xs font-semibold text-[#F4F4F5] transition hover:bg-[#272B35]"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-[#F59E0B]" />
                      AI Floor Plan Scan
                    </button>
                  </div>

                  {estimate.isSpaceBuilder && (
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="text-[#A1A1AA] font-medium hidden sm:inline">Presets:</span>
                      <button
                        type="button"
                        onClick={() =>
                          setQuoteInput((prev) => ({
                            ...prev,
                            mode: 'space-builder',
                            houseType: 'bungalow',
                            bedrooms: 1,
                            bathrooms: 1,
                            livingSize: 'compact',
                            overrideSqm: undefined,
                          }))
                        }
                        className="rounded-lg border border-white/[0.12] bg-[#1F222A] px-2.5 py-1.5 font-semibold text-[#F4F4F5] transition hover:bg-[#272B35]"
                      >
                        1-Bed
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setQuoteInput((prev) => ({
                            ...prev,
                            mode: 'space-builder',
                            houseType: 'bungalow',
                            bedrooms: 3,
                            bathrooms: 2,
                            livingSize: 'standard',
                            overrideSqm: undefined,
                          }))
                        }
                        className="rounded-lg border border-white/[0.12] bg-[#1F222A] px-2.5 py-1.5 font-semibold text-[#F4F4F5] transition hover:bg-[#272B35]"
                      >
                        3-Bed
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setQuoteInput((prev) => ({
                            ...prev,
                            mode: 'space-builder',
                            houseType: 'maisonette',
                            bedrooms: 4,
                            bathrooms: 3,
                            livingSize: 'spacious',
                            overrideSqm: undefined,
                          }))
                        }
                        className="rounded-lg border border-white/[0.12] bg-[#1F222A] px-2.5 py-1.5 font-semibold text-[#F4F4F5] transition hover:bg-[#272B35]"
                      >
                        4-Bed
                      </button>
                    </div>
                  )}
                </div>

                {/* Transparent AI Detected Specs + Missing Site Details */}
                {aiExtracted && estimate.isSpaceBuilder && (
                  <div className="space-y-3">
                    <div className="rounded-xl border border-white/[0.08] bg-[#1C1F26] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-[#F59E0B] uppercase tracking-wider">
                            AI Detected Specs
                          </span>
                          <span
                            className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                              aiExtracted.confidence === 'High'
                                ? 'bg-[#10B981]/[0.12] text-[#10B981]'
                                : aiExtracted.confidence === 'Low'
                                ? 'bg-rose-500/[0.12] text-rose-300'
                                : 'bg-[#F59E0B]/[0.12] text-[#F59E0B]'
                            }`}
                          >
                            Confidence: {aiExtracted.confidence}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setAiExtracted(null);
                            setQuoteInput((prev) => ({ ...prev, overrideSqm: undefined }));
                          }}
                          className="text-[11px] font-semibold text-[#A1A1AA] hover:text-[#F4F4F5]"
                        >
                          Dismiss
                        </button>
                      </div>

                      {aiExtracted.structuralNotes && (
                        <p className="text-[11px] text-[#A1A1AA] leading-snug">
                          {aiExtracted.structuralNotes}
                        </p>
                      )}

                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                        <label className="block">
                          <span className="text-[11px] text-[#A1A1AA]">House Type</span>
                          <select
                            value={quoteInput.houseType}
                            onChange={(e) =>
                              setQuoteInput((prev) => ({
                                ...prev,
                                houseType: e.target.value as HouseTypeId,
                              }))
                            }
                            className="mt-0.5 w-full rounded-lg border border-white/[0.12] bg-[#0B0C0F] px-2 py-1.5 text-xs text-[#F4F4F5] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
                          >
                            <option value="bungalow">Bungalow</option>
                            <option value="maisonette">Maisonette</option>
                            <option value="bedsitter">Rental Block</option>
                          </select>
                        </label>

                        <label className="block">
                          <span className="text-[11px] text-[#A1A1AA]">Floor Area (m²)</span>
                          <input
                            type="number"
                            min={20}
                            max={1500}
                            value={quoteInput.overrideSqm ?? aiExtracted.estimatedAreaSqm}
                            onChange={(e) =>
                              setQuoteInput((prev) => ({
                                ...prev,
                                overrideSqm: Math.max(
                                  20,
                                  Math.min(1500, Number(e.target.value) || 20)
                                ),
                              }))
                            }
                            className="mt-0.5 w-full rounded-lg border border-white/[0.12] bg-[#0B0C0F] px-2 py-1.5 text-xs text-[#F4F4F5] font-mono-nums focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
                          />
                        </label>

                        <label className="block">
                          <span className="text-[11px] text-[#A1A1AA]">Bedrooms</span>
                          <input
                            type="number"
                            min={1}
                            max={8}
                            value={quoteInput.bedrooms}
                            onChange={(e) =>
                              setQuoteInput((prev) => ({
                                ...prev,
                                bedrooms: Math.max(1, Math.min(8, Number(e.target.value) || 1)),
                              }))
                            }
                            className="mt-0.5 w-full rounded-lg border border-white/[0.12] bg-[#0B0C0F] px-2 py-1.5 text-xs text-[#F4F4F5] font-mono-nums focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
                          />
                        </label>

                        <label className="block">
                          <span className="text-[11px] text-[#A1A1AA]">Bathrooms</span>
                          <input
                            type="number"
                            min={1}
                            max={6}
                            value={quoteInput.bathrooms}
                            onChange={(e) =>
                              setQuoteInput((prev) => ({
                                ...prev,
                                bathrooms: Math.max(1, Math.min(6, Number(e.target.value) || 1)),
                              }))
                            }
                            className="mt-0.5 w-full rounded-lg border border-white/[0.12] bg-[#0B0C0F] px-2 py-1.5 text-xs text-[#F4F4F5] font-mono-nums focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
                          />
                        </label>

                        <label className="block col-span-2 sm:col-span-1">
                          <span className="text-[11px] text-[#A1A1AA]">Roof Style</span>
                          <select
                            value={quoteInput.roofType}
                            onChange={(e) =>
                              setQuoteInput((prev) => ({
                                ...prev,
                                roofType: e.target.value as RoofTypeId,
                              }))
                            }
                            className="mt-0.5 w-full rounded-lg border border-white/[0.12] bg-[#0B0C0F] px-2 py-1.5 text-xs text-[#F4F4F5] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
                          >
                            {Object.entries(ROOF_MAP).map(([id, info]) => (
                              <option key={id} value={id}>
                                {info.label}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>

                      {quoteInput.overrideSqm !== undefined && (
                        <div className="flex items-center justify-between text-[11px] text-[#A1A1AA] pt-1">
                          <span>
                            Using custom AI/edited floor area:{' '}
                            <strong className="font-mono-nums text-[#F59E0B]">
                              {quoteInput.overrideSqm} m²
                            </strong>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setQuoteInput((prev) => ({ ...prev, overrideSqm: undefined }))
                            }
                            className="font-semibold text-[#F59E0B] underline hover:text-[#D97706]"
                          >
                            Reset to room formula
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Missing Site Details Prompt */}
                    <div
                      className={`rounded-xl border p-3.5 space-y-2.5 ${
                        siteDetailsConfirmed
                          ? 'border-white/[0.08] bg-[#10B981]/[0.10]'
                          : 'border-white/[0.08] bg-[#0B0C0F]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-[#F4F4F5]">
                            Missing Site Details — Confirm Before Locking Quote
                          </div>
                          <p className="text-[11px] text-[#A1A1AA]">
                            Drawings cannot show plot location, soil bearing type, finish level, or
                            MEP scope.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSiteDetailsConfirmed((v) => !v)}
                          className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                            siteDetailsConfirmed
                              ? 'bg-[#10B981] text-[#0E0F12]'
                              : 'bg-[#F59E0B] text-[#0E0F12] hover:bg-[#D97706]'
                          }`}
                        >
                          {siteDetailsConfirmed
                            ? 'Site Details Confirmed ✓'
                            : 'Confirm Site Details'}
                        </button>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                        <div className="rounded-lg border border-white/[0.08] bg-[#16181D] px-2.5 py-1.5">
                          <span className="block text-[#A1A1AA]">County Zone</span>
                          <strong className="text-[#F4F4F5]">{estimate.county.name}</strong>
                        </div>
                        <div className="rounded-lg border border-white/[0.08] bg-[#16181D] px-2.5 py-1.5">
                          <span className="block text-[#A1A1AA]">Soil Condition</span>
                          <strong className="text-[#F4F4F5]">
                            {SOIL_MAP[quoteInput.soilCode].label}
                          </strong>
                        </div>
                        <div className="rounded-lg border border-white/[0.08] bg-[#16181D] px-2.5 py-1.5">
                          <span className="block text-[#A1A1AA]">Finish Tier</span>
                          <strong className="text-[#F4F4F5]">
                            {FINISH_TIER_MAP[quoteInput.finishTier].label}
                          </strong>
                        </div>
                        <div className="rounded-lg border border-white/[0.08] bg-[#16181D] px-2.5 py-1.5">
                          <span className="block text-[#A1A1AA]">13% MEP</span>
                          <strong className="text-[#F4F4F5]">
                            {quoteInput.includeMep ? 'Included' : 'Excluded'}
                          </strong>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {estimate.isSpaceBuilder ? (
                  <div className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-[#A1A1AA] mb-1">
                          House Type
                        </label>
                        <select
                          value={quoteInput.houseType}
                          onChange={(e) =>
                            setQuoteInput((prev) => ({
                              ...prev,
                              houseType: e.target.value as HouseTypeId,
                              overrideSqm: undefined,
                            }))
                          }
                          className="w-full rounded-xl border border-white/[0.12] bg-[#0B0C0F] px-3 py-2 text-sm text-[#F4F4F5] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
                        >
                          <option value="bungalow">Bungalow (Single Storey)</option>
                          <option value="maisonette">Maisonette (2 Storeys)</option>
                          <option value="bedsitter">Rental / Bedsitter Block</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#A1A1AA] mb-1">
                          County / Delivery Zone (47 Counties)
                        </label>
                        <select
                          value={quoteInput.countyCode}
                          onChange={(e) =>
                            setQuoteInput((prev) => ({ ...prev, countyCode: e.target.value }))
                          }
                          className="w-full rounded-xl border border-white/[0.12] bg-[#0B0C0F] px-3 py-2 text-sm text-[#F4F4F5] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
                        >
                          {COUNTIES.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.name} ({c.multiplier.toFixed(2)}×) — {c.note}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#A1A1AA] mb-1">
                          Bedrooms
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={8}
                          value={quoteInput.bedrooms}
                          onChange={(e) =>
                            setQuoteInput((prev) => ({
                              ...prev,
                              bedrooms: Math.max(1, Math.min(8, Number(e.target.value) || 1)),
                              overrideSqm: undefined,
                            }))
                          }
                          className="w-full rounded-xl border border-white/[0.12] bg-[#0B0C0F] px-3 py-2 text-sm text-[#F4F4F5] font-mono-nums focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#A1A1AA] mb-1">
                          Bathrooms
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={6}
                          value={quoteInput.bathrooms}
                          onChange={(e) =>
                            setQuoteInput((prev) => ({
                              ...prev,
                              bathrooms: Math.max(1, Math.min(6, Number(e.target.value) || 1)),
                              overrideSqm: undefined,
                            }))
                          }
                          className="w-full rounded-xl border border-white/[0.12] bg-[#0B0C0F] px-3 py-2 text-sm text-[#F4F4F5] font-mono-nums focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#A1A1AA] mb-1">
                          Living &amp; Kitchen
                        </label>
                        <select
                          value={quoteInput.livingSize}
                          onChange={(e) =>
                            setQuoteInput((prev) => ({
                              ...prev,
                              livingSize: e.target.value as LivingSizeId,
                              overrideSqm: undefined,
                            }))
                          }
                          className="w-full rounded-xl border border-white/[0.12] bg-[#0B0C0F] px-3 py-2 text-sm text-[#F4F4F5] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
                        >
                          <option value="compact">Compact</option>
                          <option value="standard">Standard</option>
                          <option value="spacious">Spacious</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#A1A1AA] mb-1">
                          Ground / Soil Condition{' '}
                          <button
                            type="button"
                            onClick={() => setModal({ type: 'explainer', key: 'soil' })}
                            className="ml-1 text-[#F59E0B] underline"
                          >
                            Explain
                          </button>
                        </label>
                        <select
                          value={quoteInput.soilCode}
                          onChange={(e) =>
                            setQuoteInput((prev) => ({
                              ...prev,
                              soilCode: e.target.value as SoilCodeId,
                            }))
                          }
                          className="w-full rounded-xl border border-white/[0.12] bg-[#0B0C0F] px-3 py-2 text-sm text-[#F4F4F5] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
                        >
                          <option value="red-firm">Red / Firm Soil (1.00×)</option>
                          <option value="black-cotton">Black Cotton Soil (+28% Substructure)</option>
                          <option value="sloped-rocky">Sloped / Rocky (+18% Substructure)</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#A1A1AA] mb-1">
                          Roof Type{' '}
                          <button
                            type="button"
                            onClick={() => setModal({ type: 'explainer', key: 'roof' })}
                            className="ml-1 text-[#F59E0B] underline"
                          >
                            Explain
                          </button>
                        </label>
                        <select
                          value={quoteInput.roofType}
                          onChange={(e) =>
                            setQuoteInput((prev) => ({
                              ...prev,
                              roofType: e.target.value as RoofTypeId,
                            }))
                          }
                          className="w-full rounded-xl border border-white/[0.12] bg-[#0B0C0F] px-3 py-2 text-sm text-[#F4F4F5] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
                        >
                          {Object.entries(ROOF_MAP).map(([id, info]) => (
                            <option key={id} value={id}>
                              {info.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#A1A1AA] mb-1">
                          Finish Tier
                        </label>
                        <select
                          value={quoteInput.finishTier}
                          onChange={(e) =>
                            setQuoteInput((prev) => ({
                              ...prev,
                              finishTier: e.target.value as FinishTierId,
                            }))
                          }
                          className="w-full rounded-xl border border-white/[0.12] bg-[#0B0C0F] px-3 py-2 text-sm text-[#F4F4F5] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
                        >
                          {Object.entries(FINISH_TIER_MAP).map(([id, info]) => (
                            <option key={id} value={id}>
                              {info.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <label className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#0B0C0F] p-3 cursor-pointer">
                      <div>
                        <span className="block text-sm font-semibold text-[#F4F4F5]">
                          Include Plumbing &amp; Electrical (MEP)
                        </span>
                        <span className="block text-xs text-[#A1A1AA]">
                          Adds Kenya 13% allowance (7% Plumbing · 6% Electrical)
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        checked={quoteInput.includeMep}
                        onChange={(e) =>
                          setQuoteInput((prev) => ({ ...prev, includeMep: e.target.checked }))
                        }
                        className="h-4 w-4 accent-[#F59E0B]"
                      />
                    </label>
                  </div>
                ) : (
                  <div className="space-y-4 rounded-xl border border-white/[0.08] bg-[#1C1F26] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-[#F4F4F5]">{estimate.tradeName}</h3>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTradeRateId(quoteInput.mode);
                          setTradesPageQtyByTrade((prev) => ({
                            ...prev,
                            [quoteInput.mode]: quoteInput.singleTradeQty,
                          }));
                          navigate('trades');
                        }}
                        className="text-xs font-semibold text-[#F59E0B] underline"
                      >
                        Compare Live Rates &amp; All 12 Trades →
                      </button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-[#A1A1AA] mb-1">
                          Quantity / Size (
                          {TRADES.find((t) => t.id === quoteInput.mode)?.unit || 'unit'})
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={quoteInput.singleTradeQty}
                          onChange={(e) =>
                            setQuoteInput((prev) => ({
                              ...prev,
                              singleTradeQty: Math.max(1, Number(e.target.value) || 1),
                            }))
                          }
                          className="w-full rounded-xl border border-white/[0.12] bg-[#0B0C0F] px-3 py-2 text-sm text-[#F4F4F5] font-mono-nums focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#A1A1AA] mb-1">
                          County Multiplier
                        </label>
                        <select
                          value={quoteInput.countyCode}
                          onChange={(e) =>
                            setQuoteInput((prev) => ({ ...prev, countyCode: e.target.value }))
                          }
                          className="w-full rounded-xl border border-white/[0.12] bg-[#0B0C0F] px-3 py-2 text-sm text-[#F4F4F5] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
                        >
                          {COUNTIES.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.name} ({c.multiplier.toFixed(2)}×)
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <TradeOptionalSpecs
                      tradeId={quoteInput.mode}
                      countyMultiplier={estimate.county.multiplier}
                      specs={quoteInput.tradeSpecs?.[quoteInput.mode]}
                      onChange={(key, value) => handleTradeSpecChange(quoteInput.mode, key, value)}
                      onReset={() => handleTradeSpecReset(quoteInput.mode)}
                      onResetRates={() => handleTradeRateReset(quoteInput.mode)}
                    />
                  </div>
                )}

                {/* Contextual Inline Explainers Strip */}
                <div className="border-t border-white/[0.08] pt-3 flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-[#A1A1AA]">Explain This:</span>
                  {getExplainersForMode(quoteInput.mode).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setModal({ type: 'explainer', key })}
                      className="rounded-lg border border-white/[0.12] bg-[#1F222A] px-2.5 py-1 font-medium text-[#F4F4F5] transition hover:bg-[#272B35]"
                    >
                      {EXPLAINERS[key].chipLabel}
                    </button>
                  ))}
                </div>
              </div>

              {/* Right Live Output, Checkout & Smart Save-Money Swaps */}
              <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-16">
                <div
                  id="estimateOutputCard"
                  className="rounded-2xl border border-white/[0.08] bg-[#16181D] p-5 shadow-xl space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-[#F4F4F5] font-mono-nums">
                        {estimate.county.name.toUpperCase()} · {estimate.county.multiplier.toFixed(2)}×
                      </div>
                      <p className="mt-0.5 text-[11px] font-medium text-[#F59E0B]/90 leading-snug">
                        {PDF_BOQ_DISCLAIMER}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 justify-end shrink-0">
                      <button
                        type="button"
                        disabled={savingProject}
                        onClick={handleSaveProject}
                        className="rounded-lg border border-white/[0.12] bg-[#1F222A] px-2.5 py-1 text-xs font-semibold text-[#F4F4F5] transition hover:bg-[#272B35] disabled:opacity-50 whitespace-nowrap"
                      >
                        {savingProject ? 'Saving...' : 'Save to Workspace'}
                      </button>
                      <button
                        type="button"
                        disabled={sheetExporting}
                        onClick={() => handleExportGoogleSheet()}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#10B981]/[0.12] px-2.5 py-1 text-xs font-semibold text-[#10B981] transition hover:bg-[#10B981]/[0.18] disabled:opacity-50 whitespace-nowrap"
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5" />
                        {sheetExporting ? 'Exporting...' : 'Google Sheets'}
                      </button>
                    </div>
                  </div>

                  {lastGoogleSheet && (
                    <div className="rounded-xl bg-[#10B981]/[0.12] px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[#10B981] truncate max-w-[210px]">
                        Synced: {lastGoogleSheet.title}
                      </span>
                      <div className="flex items-center gap-2">
                        <a
                          href={lastGoogleSheet.spreadsheetUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-bold text-[#10B981] underline"
                        >
                          Open Sheet
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            setModal({ type: 'confirm-sheet-update', sheet: lastGoogleSheet })
                          }
                          className="rounded-md border border-white/[0.12] bg-[#1F222A] px-2 py-0.5 text-[11px] font-semibold text-[#F4F4F5] hover:bg-[#272B35]"
                        >
                          Update
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="rounded-xl border border-white/[0.08] bg-[#0B0C0F] p-3.5 text-[#F4F4F5]">
                    <div className="text-xs text-[#A1A1AA]">
                      Estimated Total ({estimate.areaLabel})
                    </div>
                    <div className="text-2xl sm:text-3xl font-extrabold text-[#F59E0B] mt-0.5 font-mono-nums tabular-nums">
                      {fmtKsh(estimate.grandTotalKsh)}
                    </div>
                    <div className="mt-2.5 space-y-1 text-xs text-[#A1A1AA] border-t border-white/[0.08] pt-2 font-mono-nums tabular-nums">
                      {estimate.isSpaceBuilder ? (
                        <>
                          <div className="flex justify-between">
                            <span className="font-sans">Substructure (Soil-adjusted)</span>
                            <span className="font-semibold text-[#F4F4F5]">
                              {fmtKsh(estimate.substructureKsh)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="font-sans">Superstructure &amp; Finishes</span>
                            <span className="font-semibold text-[#F4F4F5]">
                              {fmtKsh(estimate.superstructureKsh)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="font-sans">Plumbing &amp; Electrical (13% MEP)</span>
                            <span className="font-semibold text-[#F4F4F5]">
                              {fmtKsh(estimate.mepKsh)}
                            </span>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="flex justify-between">
                            <span className="font-sans">Estimated Materials</span>
                            <span className="font-semibold text-[#F4F4F5]">
                              {fmtKsh(estimate.materialsKsh)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="font-sans">Estimated Fundi Labour</span>
                            <span className="font-semibold text-[#F4F4F5]">
                              {fmtKsh(estimate.labourKsh)}
                            </span>
                          </div>
                        </>
                      )}
                    </div>

                    {/* Collapsed 4-Phase Build Cashflow Plan Toggle */}
                    {estimate.isSpaceBuilder && (
                      <div className="mt-2.5 border-t border-white/[0.08] pt-2">
                        <button
                          type="button"
                          onClick={() => setShowCashflowPlan((v) => !v)}
                          aria-expanded={showCashflowPlan}
                          className="flex w-full items-center justify-between text-xs font-semibold text-[#F59E0B] hover:text-[#D97706]"
                        >
                          <span>4-Phase Build Cashflow Plan</span>
                          <ChevronDown
                            className={`h-3.5 w-3.5 transition-transform ${
                              showCashflowPlan ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {showCashflowPlan && (
                          <div className="mt-2 space-y-2 text-[11px]">
                            {phaseCashflow.map((p) => (
                              <div
                                key={p.phaseNumber}
                                className="rounded-lg border border-white/[0.08] bg-[#16181D] px-2.5 py-2"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-[#F4F4F5]">{p.label}</span>
                                  <span className="font-mono-nums tabular-nums font-bold text-[#F59E0B] whitespace-nowrap">
                                    {p.sharePct}% · {fmtKsh(p.amountKsh)}
                                  </span>
                                </div>
                                <div className="text-[10px] text-[#A1A1AA] mt-0.5">
                                  {p.scopeHint}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {!estimate.isSpaceBuilder && estimate.appliedSpecLabels.length > 0 && (
                      <div className="mt-2 border-t border-white/[0.08] pt-1.5 text-[11px] text-[#F59E0B] leading-snug">
                        Specs: {estimate.appliedSpecLabels.join(' · ')}
                      </div>
                    )}
                  </div>

                  {/* Free Trial or Checkout Paywall */}
                  <div className="rounded-xl border border-white/[0.08] bg-[#0B0C0F] p-3.5 space-y-2.5">
                    {bundleActive ? (
                      <div className="space-y-2">
                        <div className="text-xs font-semibold text-[#10B981] flex items-center gap-1.5">
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                          1-Time Builder Bundle Active! Everything unlocked &amp; saved in Workspace.
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDownloadQuotePdf()}
                          className="w-full rounded-xl bg-[#10B981] px-4 py-2.5 text-xs font-bold text-[#0E0F12] transition hover:bg-[#059669]"
                        >
                          Download Preliminary Estimate PDF →
                        </button>
                      </div>
                    ) : !freeUsed ? (
                      <div className="space-y-2">
                        <div className="text-xs font-semibold text-[#10B981]">
                          1 Free Quote Trial Available (KSh 0 · No Email Gate)
                        </div>
                        <button
                          type="button"
                          onClick={handleClaimFreeTrial}
                          className="w-full rounded-xl bg-[#10B981] px-4 py-2.5 text-sm font-bold text-[#0E0F12] transition hover:bg-[#059669]"
                        >
                          Download 1 Free Quote PDF Now →
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <div className="rounded-xl border border-white/[0.08] bg-[#16181D] px-3 py-2 space-y-1">
                          <div className="text-xs font-bold text-[#F59E0B]">
                            Free PDF used — keep adjusting estimates for free, or unlock PDF &amp;
                            Excel exports below.
                          </div>
                          <p className="text-[11px] text-[#A1A1AA] leading-snug">
                            Instant M-Pesa or Card release:{' '}
                            <strong className="text-[#F4F4F5]">Single PDF (KSh 350)</strong> or{' '}
                            <strong className="text-[#F4F4F5]">
                              1-Time Builder Bundle (KSh 1,950)
                            </strong>{' '}
                            with unlimited quotes, AI scans &amp; both Excel trackers.
                          </p>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="email"
                            value={checkoutEmail}
                            onChange={(e) => setCheckoutEmail(e.target.value)}
                            placeholder="Your email (for receipt & recovery)"
                            className="flex-1 rounded-xl border border-white/[0.12] bg-[#0B0C0F] px-3 py-2 text-sm text-[#F4F4F5] placeholder-[#71717A] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => openCheckout('single-quote', checkoutEmail)}
                            className="rounded-xl bg-[#F59E0B] px-3.5 py-2 text-xs font-bold text-[#0E0F12] transition hover:bg-[#D97706] whitespace-nowrap"
                          >
                            Pay KSh 350 (1 PDF)
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => openCheckout('builder-pass-30d', checkoutEmail)}
                          className="w-full rounded-xl border border-white/[0.12] bg-[#1F222A] px-3 py-2.5 text-xs font-bold text-[#F4F4F5] transition hover:bg-[#272B35]"
                        >
                          Get 1-Time Builder Bundle — KSh 1,950 →
                        </button>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-1 border-t border-white/[0.08] text-[11px]">
                      <span className="text-[#A1A1AA]">Cap 525 / BORAQS preliminary layout</span>
                      <button
                        type="button"
                        onClick={() => setModal({ type: 'sample-pdf' })}
                        className="inline-flex items-center gap-1 font-semibold text-[#F59E0B] hover:text-[#D97706] underline"
                      >
                        <FileText className="h-3 w-3" />
                        Preview Sample Quote PDF
                      </button>
                    </div>
                  </div>
                </div>

                {/* Smart "Save Money" Swap Suggestions */}
                {smartSwaps.length > 0 && (
                  <div className="rounded-2xl border border-white/[0.08] bg-[#16181D] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#F59E0B]">
                        Smart Save-Money &amp; Risk Swaps
                      </span>
                      {preSwapInput && (
                        <button
                          type="button"
                          onClick={handleUndoSmartSwap}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/[0.12] bg-[#1F222A] px-2.5 py-1 text-[11px] font-semibold text-[#F4F4F5] transition hover:bg-[#272B35]"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Undo Swap
                        </button>
                      )}
                    </div>
                    <div className="space-y-2">
                      {smartSwaps.map((swap) => (
                        <div
                          key={swap.id}
                          className={`rounded-xl border border-white/[0.08] p-3 space-y-1.5 ${
                            swap.kind === 'risk'
                              ? 'bg-[#F59E0B]/[0.08]'
                              : 'bg-[#10B981]/[0.08]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-xs font-bold text-[#F4F4F5]">{swap.title}</div>
                            <span
                              className={`font-mono-nums text-[11px] font-bold whitespace-nowrap ${
                                swap.kind === 'risk' ? 'text-[#F59E0B]' : 'text-[#10B981]'
                              }`}
                            >
                              {swap.impactLabel}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#A1A1AA] leading-snug">
                            {swap.description}
                          </p>
                          {swap.applyPatch && (
                            <button
                              type="button"
                              onClick={() => handleApplySmartSwap(swap)}
                              className="rounded-lg border border-white/[0.12] bg-[#1F222A] px-2.5 py-1 text-[11px] font-bold text-[#F59E0B] transition hover:bg-[#272B35]"
                            >
                              Apply Swap →
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* VIEW: ALL 12 TRADES */}
      {view === 'trades' && (
        <section className="mx-auto max-w-6xl px-4 py-8 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
            <div className="space-y-1">
              <div className="text-xs font-bold uppercase tracking-wider text-[#F59E0B]">
                {BENCHMARK_RATE_LABEL}
              </div>
              <h1 className="text-2xl font-bold text-[#F4F4F5]">
                2026 Kenya Benchmark Rates · All 12 Trades
              </h1>
              <p className="text-sm text-[#A1A1AA]">
                Inspect county-adjusted material &amp; fundi labour benchmarks or load any trade in
                Quote Studio.
              </p>
            </div>
            <div className="w-full sm:w-64">
              <label className="block text-xs font-semibold text-[#A1A1AA] mb-1">
                Active County Multiplier ({estimate.county.multiplier.toFixed(2)}×)
              </label>
              <select
                value={quoteInput.countyCode}
                onChange={(e) =>
                  setQuoteInput((prev) => ({ ...prev, countyCode: e.target.value }))
                }
                className="w-full rounded-xl border border-white/[0.12] bg-[#0B0C0F] px-3 py-2 text-xs font-semibold text-[#F4F4F5] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
              >
                {COUNTIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.multiplier.toFixed(2)}×)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#A1A1AA]">
              Structural &amp; Exterior (01–07)
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {TRADES.filter((t) => t.group === 'structural').map((t) => {
                const isSelected = activeTradeRateId === t.id;
                return (
                  <div
                    key={t.id}
                    className={`rounded-2xl border p-4 shadow-sm transition ${
                      isSelected
                        ? 'border-white/[0.22] bg-[#1C1F26]'
                        : 'border-white/[0.08] bg-[#16181D] hover:bg-[#1C1F26] hover:border-white/[0.16]'
                    }`}
                  >
                    <div className="text-sm font-bold text-[#F4F4F5]">{t.name}</div>
                    <div className="mt-1 text-xs text-[#A1A1AA] font-mono-nums tabular-nums">
                      County Rate: {fmtKsh(t.baseRate * estimate.county.multiplier)} / {t.unit}
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setActiveTradeRateId(t.id)}
                        className="font-semibold text-[#F4F4F5] hover:text-[#F59E0B] underline"
                      >
                        {isSelected ? 'Showing Rates ↓' : 'View Material & Labour'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenTradeInStudio(t.id)}
                        className="font-semibold text-[#F59E0B] hover:text-[#D97706]"
                      >
                        Quote Studio →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#F59E0B]">
              Interior, Plumbing &amp; Electrical (08–12)
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {TRADES.filter((t) => t.group === 'interior').map((t) => {
                const isSelected = activeTradeRateId === t.id;
                return (
                  <div
                    key={t.id}
                    className={`rounded-2xl border p-4 shadow-sm transition ${
                      isSelected
                        ? 'border-white/[0.22] bg-[#1C1F26]'
                        : 'border-white/[0.08] bg-[#16181D] hover:bg-[#1C1F26] hover:border-white/[0.16]'
                    }`}
                  >
                    <div className="text-sm font-bold text-[#F4F4F5]">{t.name}</div>
                    <div className="mt-1 text-xs text-[#A1A1AA] font-mono-nums tabular-nums">
                      County Rate: {fmtKsh(t.baseRate * estimate.county.multiplier)} / {t.unit}
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setActiveTradeRateId(t.id)}
                        className="font-semibold text-[#F4F4F5] hover:text-[#F59E0B] underline"
                      >
                        {isSelected ? 'Showing Rates ↓' : 'View Material & Labour'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenTradeInStudio(t.id)}
                        className="font-semibold text-[#F59E0B] hover:text-[#D97706]"
                      >
                        Quote Studio →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Itemized Live Benchmark & Inline Calculator for Selected Trade */}
          {FORM_LIVE_RATES[activeTradeRateId] && (() => {
            const activeTradeMeta = TRADES.find((t) => t.id === activeTradeRateId) || TRADES[0];
            const activeTradeQty = tradesPageQtyByTrade[activeTradeRateId] ?? activeTradeMeta.defaultQty;
            const activeTradeCalc = computeTradeCostWithSpecs({
              tradeId: activeTradeMeta.id,
              qty: activeTradeQty,
              baseRate: activeTradeMeta.baseRate,
              countyMultiplier: estimate.county.multiplier,
              specs: quoteInput.tradeSpecs?.[activeTradeMeta.id],
            });
            return (
              <div className="rounded-2xl border border-white/[0.08] bg-[#16181D] p-5 shadow-xl space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
                  <div>
                    <h3 className="text-base font-bold text-[#F4F4F5]">
                      {activeTradeMeta.name} — Live Trade Calculator &amp; Benchmarks (
                      {estimate.county.name})
                    </h3>
                    <p className="text-xs text-[#A1A1AA]">
                      {BENCHMARK_RATE_LABEL} · Freight multiplier{' '}
                      <span className="font-mono-nums text-[#F59E0B]">
                        {estimate.county.multiplier.toFixed(2)}×
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenTradeInStudio(activeTradeRateId, activeTradeQty)}
                    className="rounded-xl bg-[#F59E0B] px-3.5 py-2 text-xs font-bold text-[#0E0F12] transition hover:bg-[#D97706]"
                  >
                    Open in Quote Studio →
                  </button>
                </div>

                {/* Inline Live Calculator + Optional Specs */}
                <div className="rounded-xl border border-white/[0.08] bg-[#1C1F26] p-4 space-y-3">
                  <div className="grid gap-3 md:grid-cols-12 md:items-end">
                    <div className="md:col-span-3">
                      <label className="block text-xs font-semibold text-[#A1A1AA] mb-1">
                        Quantity ({activeTradeMeta.unit})
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={activeTradeQty}
                        onChange={(e) =>
                          setTradesPageQtyByTrade((prev) => ({
                            ...prev,
                            [activeTradeRateId]: Math.max(1, Number(e.target.value) || 1),
                          }))
                        }
                        className="w-full rounded-xl border border-white/[0.12] bg-[#0B0C0F] px-3 py-2 text-sm text-[#F4F4F5] font-mono-nums focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
                      />
                    </div>
                    <div className="md:col-span-9 grid grid-cols-3 gap-2">
                      <div className="rounded-xl border border-white/[0.08] bg-[#0B0C0F] px-3 py-2">
                        <div className="text-[11px] text-[#A1A1AA]">Estimated Materials</div>
                        <div className="text-sm font-bold text-[#F4F4F5] font-mono-nums tabular-nums">
                          {fmtKsh(activeTradeCalc.materialsKsh)}
                        </div>
                      </div>
                      <div className="rounded-xl border border-white/[0.08] bg-[#0B0C0F] px-3 py-2">
                        <div className="text-[11px] text-[#A1A1AA]">Estimated Fundi Labour</div>
                        <div className="text-sm font-bold text-[#F4F4F5] font-mono-nums tabular-nums">
                          {fmtKsh(activeTradeCalc.labourKsh)}
                        </div>
                      </div>
                      <div className="rounded-xl border border-white/[0.08] bg-[#0B0C0F] px-3 py-2 text-[#F4F4F5]">
                        <div className="text-[11px] text-[#A1A1AA]">Grand Total</div>
                        <div className="text-sm font-extrabold text-[#F59E0B] font-mono-nums tabular-nums">
                          {fmtKsh(activeTradeCalc.grandTotalKsh)}
                        </div>
                      </div>
                    </div>
                  </div>

                  <TradeOptionalSpecs
                    tradeId={activeTradeMeta.id}
                    countyMultiplier={estimate.county.multiplier}
                    specs={quoteInput.tradeSpecs?.[activeTradeMeta.id]}
                    onChange={(key, value) => handleTradeSpecChange(activeTradeMeta.id, key, value)}
                    onReset={() => handleTradeSpecReset(activeTradeMeta.id)}
                    onResetRates={() => handleTradeRateReset(activeTradeMeta.id)}
                    compact
                  />
                </div>

                <div className="grid gap-5 md:grid-cols-2">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-[#A1A1AA] mb-2">
                      Materials
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs text-[#A1A1AA]">
                        <thead className="border-b border-white/[0.08] text-[#A1A1AA]">
                          <tr>
                            <th className="py-1.5 pr-2">Item</th>
                            <th className="py-1.5 pr-2">Unit</th>
                            <th className="py-1.5 text-right">Avg (KSh)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.08]">
                          {FORM_LIVE_RATES[activeTradeRateId]
                            .filter((item) => item.category === 'material')
                            .map((m) => (
                              <tr key={m.id}>
                                <td className="py-1.5 pr-2 font-medium text-[#F4F4F5]">{m.name}</td>
                                <td className="py-1.5 pr-2 text-[#A1A1AA]">{m.unit}</td>
                                <td className="py-1.5 text-right font-mono-nums tabular-nums font-semibold text-[#F4F4F5]">
                                  {fmtKsh(m.average * estimate.county.multiplier)}
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-[#F59E0B] mb-2">
                      Fundi Labour Rates
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs text-[#A1A1AA]">
                        <thead className="border-b border-white/[0.08] text-[#A1A1AA]">
                          <tr>
                            <th className="py-1.5 pr-2">Role / Activity</th>
                            <th className="py-1.5 pr-2">Unit</th>
                            <th className="py-1.5 text-right">Avg (KSh)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.08]">
                          {FORM_LIVE_RATES[activeTradeRateId]
                            .filter((item) => item.category === 'labour')
                            .map((l) => (
                              <tr key={l.id}>
                                <td className="py-1.5 pr-2 font-medium text-[#F4F4F5]">{l.name}</td>
                                <td className="py-1.5 pr-2 text-[#A1A1AA]">{l.unit}</td>
                                <td className="py-1.5 text-right font-mono-nums tabular-nums font-semibold text-[#F4F4F5]">
                                  {fmtKsh(l.average * estimate.county.multiplier)}
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Bottom Fundi Site Tools */}
          <div className="space-y-4 pt-4 border-t border-white/[0.08]">
            <div className="rounded-2xl border border-white/[0.08] bg-[#16181D] p-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="space-y-1">
                <div className="text-xs font-bold uppercase tracking-wider text-[#F59E0B]">
                  Fundi Site Tools · Instant M-Pesa Release
                </div>
                <div className="text-sm font-bold text-[#F4F4F5]">
                  Need offline material quantities on site or unlimited client PDFs?
                </div>
                <p className="text-xs text-[#A1A1AA]">
                  Enter your email, approve M-Pesa/Card, and the system confirms payment and
                  releases your file immediately.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="email"
                  value={fundiEmail}
                  onChange={(e) => setFundiEmail(e.target.value)}
                  placeholder="Receipt email"
                  className="rounded-xl border border-white/[0.12] bg-[#0B0C0F] px-3 py-2 text-xs text-[#F4F4F5] placeholder-[#71717A] w-48 focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
                />
                {hasCalculatorAccess ? (
                  <button
                    type="button"
                    disabled={excelDownloading === 'trade-material-calc'}
                    onClick={() => handleDownloadXlsx('trade-material-calc')}
                    className="rounded-xl bg-[#10B981] px-3.5 py-2 text-xs font-bold text-[#0E0F12] transition hover:bg-[#059669]"
                  >
                    Download 6-in-1 .xlsx ↓
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => openCheckout('trade-material-calc', fundiEmail)}
                    className="rounded-xl bg-[#F59E0B] px-3.5 py-2 text-xs font-bold text-[#0E0F12] transition hover:bg-[#D97706]"
                  >
                    6-in-1 Excel (KSh 950)
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    bundleActive
                      ? navigate('toolkits')
                      : openCheckout('builder-pass-30d', fundiEmail)
                  }
                  className="rounded-xl border border-white/[0.12] bg-[#1F222A] px-3.5 py-2 text-xs font-bold text-[#F4F4F5] transition hover:bg-[#272B35]"
                >
                  {bundleActive ? 'Bundle Active ✓' : '1-Time Bundle (KSh 1,950)'}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => navigate('partners')}
                className="rounded-xl border border-white/[0.12] bg-[#1F222A] px-4 py-2 text-xs font-semibold text-[#F4F4F5] transition hover:bg-[#272B35]"
              >
                Get Partner Referral Link →
              </button>
              <button
                type="button"
                onClick={() => navigate('quote')}
                className="rounded-xl bg-[#F59E0B] px-4 py-2 text-xs font-bold text-[#0E0F12] transition hover:bg-[#D97706]"
              >
                Open Quote Studio →
              </button>
            </div>
          </div>
        </section>
      )}

      {/* VIEW: TOOLKITS */}
      {view === 'toolkits' && (
        <ToolkitsView
          userEmail={currentUser?.email}
          bundleActive={bundleActive}
          hasSingleQuoteAccess={hasSingleQuoteAccess}
          hasTrackerAccess={hasTrackerAccess}
          hasCalculatorAccess={hasCalculatorAccess}
          sheetExporting={sheetExporting}
          excelDownloading={excelDownloading}
          onExportGoogleSheet={() => handleExportGoogleSheet()}
          onOpenQuoteStudio={(opts) => navigate('quote', opts)}
          onOpenWorkspace={() => navigate('workspace')}
          onSeeTabs={(kit) => setModal({ type: 'toolkit-tabs', kit })}
          onDownloadQuotePdf={() => handleDownloadQuotePdf()}
          onDownloadXlsx={(kit) => handleDownloadXlsx(kit)}
          onLaunchPaystack={(productId, email) => openCheckout(productId, email)}
        />
      )}

      {/* VIEW: GUIDES */}
      {view === 'guides' && (
        <section className="mx-auto max-w-5xl px-4 py-8 space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-[#F4F4F5]">Kenyan Builder Guides (2026)</h1>
            <p className="text-sm text-[#A1A1AA]">
              Practical cost breakdowns—load any spec directly into Quote Studio.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {GUIDES.map((g) => (
              <div
                key={g.title}
                className="rounded-2xl border border-white/[0.08] bg-[#16181D] p-5 shadow-sm flex flex-col justify-between space-y-4 transition hover:bg-[#1C1F26] hover:border-white/[0.16]"
              >
                <div className="space-y-1.5">
                  <h3 className="text-base font-bold text-[#F4F4F5]">{g.title}</h3>
                  <p className="text-xs text-[#A1A1AA] leading-relaxed">{g.summary}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleApplyGuideSpec(g.spec, g.title)}
                  className="self-start rounded-xl border border-white/[0.12] bg-[#1F222A] px-3.5 py-2 text-xs font-bold text-[#F59E0B] transition hover:bg-[#272B35]"
                >
                  Load Spec in Quote Studio →
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* VIEW: PARTNERS */}
      {view === 'partners' && (() => {
        const activeSeg =
          PARTNER_SEGMENTS.find((s) => s.id === partnerSegment) || PARTNER_SEGMENTS[0];
        return (
          <section className="mx-auto max-w-4xl px-4 py-10 space-y-6">
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-[#F59E0B]">
                WHO ARE YOU BUILDING FOR?
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#F4F4F5]">
                Partner Referral Links for Land Companies, SACCOs, Chamas &amp; Studios
              </h1>
              <p className="text-sm text-[#A1A1AA]">{activeSeg.headline}</p>
            </div>

            <div className="flex flex-wrap gap-2">
              {PARTNER_SEGMENTS.map((seg) => (
                <button
                  key={seg.id}
                  type="button"
                  onClick={() => setPartnerSegment(seg.id)}
                  className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                    partnerSegment === seg.id
                      ? 'bg-[#F59E0B] text-[#0E0F12]'
                      : 'border border-white/[0.12] bg-[#1F222A] text-[#F4F4F5] hover:bg-[#272B35]'
                  }`}
                >
                  {seg.label}
                </button>
              ))}
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#16181D] p-6 shadow-sm space-y-4">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#F4F4F5]">
                  Enter your business name below—your custom link is ready in 30 seconds.
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={partnerSlugInput}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setPartnerSlugInput(raw);
                      setPartnerRef(
                        raw
                          .trim()
                          .toLowerCase()
                          .replace(/[^a-z0-9-]+/g, '-')
                          .replace(/^-|-$/g, '')
                      );
                    }}
                    placeholder="e.g. Kiambu Hardware"
                    className="flex-1 rounded-xl border border-white/[0.12] bg-[#0B0C0F] px-3 py-2 text-sm text-[#F4F4F5] placeholder-[#71717A] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      copyText(partnerShareUrl, `${activeSeg.label} link copied!`, 'link')
                    }
                    className="rounded-xl bg-[#F59E0B] px-4 py-2 text-xs font-bold text-[#0E0F12] transition hover:bg-[#D97706] whitespace-nowrap"
                  >
                    {activeSeg.cta}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#0B0C0F] px-3 py-2.5 text-xs">
                <span className="font-mono text-[#F59E0B] truncate">{partnerShareUrl}</span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      copyText(partnerShareUrl, 'Partner link copied!', 'link')
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-white/[0.12] bg-[#1F222A] px-2.5 py-1 font-semibold text-[#F4F4F5] transition hover:bg-[#272B35]"
                  >
                    {copiedPartnerBtn === 'link' ? (
                      <>
                        <Check className="h-3 w-3 text-[#10B981]" />
                        <span>Copied ✓</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copy Link</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        `Price your 2026 Kenyan build across all 47 counties in 60 seconds (1 free quote trial): ${partnerShareUrl}`,
                        'WhatsApp message copied!',
                        'whatsapp'
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-white/[0.12] bg-[#1F222A] px-2.5 py-1 font-semibold text-[#F4F4F5] transition hover:bg-[#272B35]"
                  >
                    {copiedPartnerBtn === 'whatsapp' ? (
                      <>
                        <Check className="h-3 w-3 text-[#10B981]" />
                        <span>Copied ✓</span>
                      </>
                    ) : (
                      <>
                        <ExternalLink className="h-3 w-3" />
                        <span>Copy WhatsApp</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('quote', { ref: cleanPartnerSlug })}
                    className="font-semibold text-[#F59E0B] underline hover:text-[#D97706]"
                  >
                    See Live Client Demo →
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#16181D] p-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-[#F4F4F5]">
                  Try Before You Share — Get 1 Free Quote
                </div>
                <p className="text-xs text-[#A1A1AA]">
                  Run a real 47-county estimate PDF free before sending the link to clients or
                  members.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('quote', { trial: true, ref: cleanPartnerSlug })}
                className="rounded-xl bg-[#10B981] px-4 py-2 text-xs font-bold text-[#0E0F12] transition hover:bg-[#059669]"
              >
                Start 1 Free Quote →
              </button>
            </div>
          </section>
        );
      })()}

      {/* VIEW: WORKSPACE */}
      {view === 'workspace' && (
        <section className="mx-auto max-w-5xl px-4 py-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-[#F4F4F5]">
                Workspace · Saved Projects &amp; Receipt Recovery
              </h1>
              <p className="text-sm text-[#A1A1AA]">
                Manage saved builds in Cloud Firestore or recover M-Pesa &amp; Card purchases
                anytime.
              </p>
            </div>
            <span
              className={`rounded-md px-3 py-1 text-xs font-semibold ${
                currentUser
                  ? 'bg-[#10B981]/[0.12] text-[#10B981]'
                  : 'border border-white/[0.08] bg-[#16181D] text-[#A1A1AA]'
              }`}
            >
              {authLoading
                ? 'Checking Account...'
                : currentUser
                ? `${currentUser.email || 'Signed In'} · Cloud Sync`
                : 'Guest Session'}
            </span>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {/* Google Sign-In Card */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#16181D] p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#F4F4F5]">
                  Google Account &amp; Cloud Sync
                </h2>
                {bundleActive && (
                  <span className="rounded-md bg-[#F59E0B]/[0.12] px-2.5 py-0.5 text-[11px] font-bold text-[#F59E0B]">
                    Bundle Active
                  </span>
                )}
              </div>

              {currentUser ? (
                <div className="space-y-3">
                  <div className="rounded-xl border border-white/[0.08] bg-[#0B0C0F] p-3 text-xs space-y-1">
                    <div className="font-bold text-[#F4F4F5]">
                      {currentUser.displayName || 'BuildSmart Member'}
                    </div>
                    <div className="text-[#A1A1AA]">{currentUser.email}</div>
                    {userProfile?.bundleReceiptRef && (
                      <div className="text-[#10B981] font-mono-nums">
                        Bundle Ref: {userProfile.bundleReceiptRef}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={sheetExporting}
                      onClick={() => handleExportGoogleSheet()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#10B981] px-3.5 py-2 text-xs font-bold text-[#0E0F12] transition hover:bg-[#059669] disabled:opacity-50"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                      {sheetExporting ? 'Exporting...' : 'Export to Google Sheets'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await signOutUser();
                        showToast('Signed out of Workspace.');
                      }}
                      className="inline-flex items-center gap-2 rounded-xl border border-white/[0.12] bg-[#1F222A] px-4 py-2 text-xs font-semibold text-[#F4F4F5] transition hover:bg-[#272B35]"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign Out
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-[#A1A1AA]">
                    Sign in with Google to sync saved building quotes, export estimates to Google
                    Sheets, and recover Paystack receipts across devices.
                  </p>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await signInWithGoogle();
                        showToast('Signed in with Google. Cloud Workspace synced.');
                      } catch (err) {
                        showToast(
                          getFriendlyFirestoreErrorMessage(
                            err,
                            'Google Sign-In was cancelled or blocked. Try again when ready.'
                          )
                        );
                      }
                    }}
                    className="inline-flex items-center justify-center gap-2.5 w-full rounded-xl border border-white/[0.12] bg-[#F4F4F5] px-4 py-2.5 text-xs font-semibold text-[#0E0F12] shadow-xs hover:bg-white transition"
                  >
                    <svg className="h-4 w-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                    </svg>
                    <span>Sign in with Google</span>
                  </button>
                </div>
              )}
            </div>

            {/* Recover Purchase Card */}
            <RecoverPurchaseCard
              localReceipts={allReceipts}
              onReceiptsRestored={handleReceiptsRestored}
              onDownloadToolkit={(kit) => handleDownloadXlsx(kit)}
              onOpenQuoteStudio={() => navigate('quote')}
            />
          </div>

          {/* Saved Building Projects */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#16181D] p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FolderKanban className="h-4 w-4 text-[#F59E0B]" />
                <h2 className="text-base font-bold text-[#F4F4F5]">Saved Building Projects</h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('quote')}
                className="text-xs font-semibold text-[#F59E0B] hover:underline"
              >
                + New Quote in Studio
              </button>
            </div>

            {!currentUser ? (
              <div className="rounded-xl border border-white/[0.08] bg-[#0B0C0F] p-4 text-xs text-[#A1A1AA]">
                Sign in with Google above to view and save projects across devices.
              </div>
            ) : savedProjects.length === 0 ? (
              <div className="rounded-xl border border-white/[0.08] bg-[#0B0C0F] p-4 text-xs text-[#A1A1AA]">
                No saved builds yet. Open Quote Studio and click &ldquo;Save to Workspace&rdquo;.
              </div>
            ) : (
              <div className="space-y-2">
                {savedProjects.map((p) => {
                  const soilLabel = SOIL_MAP[p.soilCode]?.label || p.soilCode;
                  return (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#0B0C0F] p-3.5"
                    >
                      <div>
                        <div className="text-sm font-bold text-[#F4F4F5]">{p.title}</div>
                        <div className="text-xs text-[#A1A1AA]">
                          {p.countyName} · {soilLabel} · {p.areaLabel}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#F59E0B] font-mono-nums text-sm">
                          {fmtKsh(p.grandTotalKsh)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleLoadProject(p)}
                          className="rounded-lg bg-[#F59E0B] px-3 py-1.5 text-xs font-bold text-[#0E0F12] transition hover:bg-[#D97706]"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProject(p.id)}
                          className="rounded-lg border border-white/[0.12] p-1.5 text-[#A1A1AA] hover:bg-rose-500/20 hover:text-rose-300"
                          aria-label={`Delete ${p.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Non-intrusive Registered QS / Stamped BOQ Review Handoff Card */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#16181D] p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="text-xs font-bold uppercase tracking-wider text-[#F59E0B]">
                Cap 525 · Optional Human Verification
              </div>
              <h2 className="text-base font-bold text-[#F4F4F5]">
                Need a Stamped BOQ for Bank/County Approval or a Site Visit?
              </h2>
              <p className="text-xs text-[#A1A1AA] leading-relaxed max-w-2xl">
                Connect with a BORAQS-registered Quantity Surveyor to turn your preliminary BuildSmart
                estimate into a tender-ready stamped BOQ or schedule a site audit.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setQsModalOpen(true)}
              className="shrink-0 rounded-xl bg-[#F59E0B] px-4 py-2.5 text-xs font-bold text-[#0E0F12] transition hover:bg-[#D97706]"
            >
              Request a BORAQS-Registered QS Review →
            </button>
          </div>
        </section>
      )}

      {/* VIEW: PRIVACY & TERMS */}
      {view === 'privacy' && (
        <PrivacyTermsPage
          onOpenWorkspace={() => navigate('workspace')}
          onOpenQuoteStudio={() => navigate('quote')}
        />
      )}

      {/* 4-COLUMN DARK FOOTER + PARTNER LINK GENERATOR */}
      <footer className="mt-10 border-t border-white/[0.08] bg-[#0B0C0F] text-[#A1A1AA]">
        <div className="mx-auto max-w-6xl px-4 py-8 space-y-6">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded bg-[#F59E0B] text-[11px] font-extrabold text-[#0E0F12]">
                  BK
                </span>
                <span className="text-sm font-bold text-[#F4F4F5]">BuildSmart Kenya</span>
              </div>
              <p className="text-[#A1A1AA]">
                47 Counties · Instant M-Pesa &amp; Card Delivery
              </p>
              <div>
                <button
                  type="button"
                  onClick={() => navigate('quote', { trial: true })}
                  className="inline-flex items-center rounded-lg bg-[#F59E0B] px-3 py-1.5 text-xs font-bold text-[#0E0F12] transition hover:bg-[#D97706]"
                >
                  Get 1 Free Quote →
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href={`mailto:${BRAND_CONFIG.supportEmail}`}
                  className="inline-block font-semibold text-[#F59E0B] hover:underline"
                >
                  {BRAND_CONFIG.supportEmail}
                </a>
                <a
                  href={BRAND_CONFIG.whatsappBaseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block font-semibold text-[#10B981] hover:underline"
                >
                  {BRAND_CONFIG.whatsappDisplay}
                </a>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-bold uppercase tracking-wider text-[#F4F4F5]">Platform</div>
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => navigate('quote')}
                  className="text-left hover:text-[#F4F4F5]"
                >
                  Quote Studio (KSh 0 / 350)
                </button>
                <button
                  type="button"
                  onClick={() => navigate('trades')}
                  className="text-left hover:text-[#F4F4F5]"
                >
                  All 12 Trades &amp; Rates
                </button>
                <button
                  type="button"
                  onClick={() => navigate('toolkits')}
                  className="text-left hover:text-[#F4F4F5]"
                >
                  Toolkits &amp; 1-Time Bundle
                </button>
                <button
                  type="button"
                  onClick={() => navigate('partners')}
                  className="text-left hover:text-[#F4F4F5]"
                >
                  Partners &amp; SACCOs
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-bold uppercase tracking-wider text-[#F4F4F5]">
                Workspace &amp; Support
              </div>
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => navigate('workspace')}
                  className="text-left hover:text-[#F4F4F5]"
                >
                  Workspace &amp; Receipt Recovery
                </button>
                <button
                  type="button"
                  onClick={() => navigate('guides')}
                  className="text-left hover:text-[#F4F4F5]"
                >
                  Builder Guides
                </button>
                <button
                  type="button"
                  onClick={() => setModal({ type: 'faq' })}
                  className="text-left hover:text-[#F4F4F5]"
                >
                  Help &amp; FAQ
                </button>
                <button
                  type="button"
                  onClick={() => navigate('privacy')}
                  className="text-left hover:text-[#F4F4F5]"
                >
                  Privacy &amp; Terms (DPA 2019)
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-bold uppercase tracking-wider text-[#F4F4F5]">
                Hardware &amp; Fundi Partner Link
              </div>
              <p className="text-[11px] text-[#A1A1AA] leading-snug">
                Generate a co-branded 2026 estimator link for your walk-in or WhatsApp clients.
              </p>
              <input
                type="text"
                value={partnerSlugInput}
                onChange={(e) => {
                  const raw = e.target.value;
                  setPartnerSlugInput(raw);
                  setPartnerRef(
                    raw
                      .trim()
                      .toLowerCase()
                      .replace(/[^a-z0-9-]+/g, '-')
                      .replace(/^-|-$/g, '')
                  );
                }}
                placeholder="e.g. Kiambu Hardware"
                aria-label="Hardware or fundi partner name"
                className="w-full rounded-lg border border-white/[0.12] bg-[#0B0C0F] px-2.5 py-1.5 text-xs text-[#F4F4F5] placeholder-[#71717A] focus:border-[#F59E0B] focus:ring-1 focus:ring-[#F59E0B] focus:outline-none"
              />
              <div className="rounded-lg border border-white/[0.08] bg-[#16181D] px-2.5 py-1.5 font-mono text-[11px] text-[#F59E0B] truncate">
                {partnerShareUrl}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    copyText(partnerShareUrl, 'Partner referral link copied!', 'link')
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-[#F59E0B] px-2.5 py-1 text-[11px] font-bold text-[#0E0F12] transition hover:bg-[#D97706]"
                >
                  {copiedPartnerBtn === 'link' ? (
                    <>
                      <Check className="h-3 w-3" />
                      <span>Copied ✓</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Copy Link</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    copyText(
                      `Price your 2026 Kenyan build across all 47 counties in 60 seconds (1 free quote trial): ${partnerShareUrl}`,
                      'WhatsApp message copied!',
                      'whatsapp'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-white/[0.12] bg-[#1F222A] px-2.5 py-1 text-[11px] font-semibold text-[#F4F4F5] transition hover:bg-[#272B35]"
                >
                  {copiedPartnerBtn === 'whatsapp' ? (
                    <>
                      <Check className="h-3 w-3 text-[#10B981]" />
                      <span>Copied ✓</span>
                    </>
                  ) : (
                    <>
                      <ExternalLink className="h-3 w-3" />
                      <span>Copy WhatsApp</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="border-t border-white/[0.08] pt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#71717A]">
            <span>© 2026 BuildSmart Kenya · Cap 525 / BORAQS Preliminary Estimate</span>
            <span>{BENCHMARK_RATE_LABEL}</span>
          </div>
        </div>
      </footer>

      {/* Mobile Sticky Summary Bar */}
      <div className="fixed bottom-0 inset-x-0 z-40 border-t border-white/[0.08] bg-[#0E0F12]/95 backdrop-blur-md px-4 py-2.5 shadow-lg md:hidden flex items-center justify-between">
        <div>
          <div className="text-[11px] font-medium text-[#A1A1AA]">
            Est. Total ({estimate.county.name})
          </div>
          <div className="text-sm font-extrabold text-[#F59E0B] font-mono-nums">
            {fmtKsh(estimate.grandTotalKsh)}
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            if (view !== 'quote') navigate('quote');
            window.setTimeout(() => {
              document
                .getElementById('estimateOutputCard')
                ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }, 120);
          }}
          className="rounded-xl bg-[#F59E0B] px-3.5 py-2 text-xs font-bold text-[#0E0F12]"
        >
          Get PDF →
        </button>
      </div>

      {/* AI Floor Plan Uploader Modal */}
      <FloorPlanUploader
        isOpen={aiUploaderOpen}
        onClose={() => setAiUploaderOpen(false)}
        onApplySpecs={handleApplyAiSpecs}
      />

      {/* Registered QS Review Modal */}
      <QsReviewModal
        isOpen={qsModalOpen}
        onClose={() => setQsModalOpen(false)}
        defaultCountyCode={estimate.county.code}
        defaultProjectType={estimate.tradeName}
        savedProjects={savedProjects}
        onSubmittedToast={showToast}
      />

      {/* Paystack Checkout Modal (M-Pesa Mobile Money & Card) */}
      <MpesaCheckoutModal
        isOpen={checkoutState.open}
        productId={checkoutState.productId}
        emailDefault={checkoutState.emailDefault}
        partnerRef={partnerRef}
        onClose={() => setCheckoutState((prev) => ({ ...prev, open: false }))}
        onPurchaseComplete={handlePurchaseComplete}
      />

      {/* Shared Modals: Explainers, Sample PDF, Toolkit Tabs, Sheets Confirm, Walkthrough, FAQ, Privacy */}
      {modal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/[0.08] bg-[#16181D] p-6 text-[#F4F4F5] shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <h3 className="text-base font-bold text-[#F4F4F5]">
                {modal.type === 'explainer' && EXPLAINERS[modal.key].title}
                {modal.type === 'sample-pdf' && 'Sample 120 m² Nairobi Estimate PDF'}
                {modal.type === 'toolkit-tabs' &&
                  (modal.kit === 'tracker'
                    ? '2026 Home Builder Budget & M-Pesa Tracker (.xlsx)'
                    : '6-in-1 Trade Material Calculator (.xlsx)')}
                {modal.type === 'confirm-sheet-update' && 'Confirm Google Sheet Update'}
                {modal.type === 'walkthrough' && '60-Second BuildSmart Kenya Walkthrough'}
                {modal.type === 'faq' && 'Help & Frequently Asked Questions'}
                {modal.type === 'privacy' && 'Kenya Data Protection Act (DPA 2019)'}
              </h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-lg p-1.5 text-[#A1A1AA] hover:bg-[#1F222A] hover:text-[#F4F4F5]"
                aria-label="Close details modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {modal.type === 'explainer' && (
              <div className="space-y-3 text-sm text-[#A1A1AA] leading-relaxed">
                <p>{EXPLAINERS[modal.key].body}</p>
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="rounded-xl bg-[#F59E0B] px-4 py-2 text-xs font-bold text-[#0E0F12] transition hover:bg-[#D97706]"
                >
                  Back to Quote Studio
                </button>
              </div>
            )}

            {modal.type === 'sample-pdf' && (
              <div className="space-y-3 text-sm text-[#A1A1AA]">
                <div className="rounded-xl border border-white/[0.08] overflow-hidden bg-[#0B0C0F] text-xs shadow-xs">
                  <div className="bg-[#0E0F12] px-4 py-3 text-[#F4F4F5] flex items-center justify-between border-b-2 border-[#F59E0B]">
                    <div>
                      <div className="font-bold text-sm">{SITE_CONFIG.appName}</div>
                      <div className="text-[11px] text-[#F59E0B]">
                        2026 Preliminary Construction Cost Estimate
                      </div>
                    </div>
                    <div className="text-right text-[11px] text-[#A1A1AA] font-mono-nums">
                      <div>Ref: SAMPLE-120M2</div>
                      <div>Cap 525 / BORAQS</div>
                    </div>
                  </div>
                  <div className="p-4 space-y-2.5">
                    <div className="rounded-lg border border-white/[0.08] bg-[#16181D] px-3 py-1.5 text-[11px] font-medium text-[#F59E0B]">
                      {PDF_BOQ_DISCLAIMER}
                    </div>
                    <div className="text-[#A1A1AA]">
                      Nairobi (1.00×) · 3-Bed Bungalow · Red Firm Soil · Standard Finish + 13% MEP
                    </div>
                    <div className="border-t border-white/[0.08] pt-2 space-y-1 font-mono-nums tabular-nums">
                      <div className="flex justify-between">
                        <span className="font-sans text-[#A1A1AA]">Substructure (22%)</span>
                        <strong className="text-[#F4F4F5]">KSh 1,267,200</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-sans text-[#A1A1AA]">
                          Superstructure &amp; Finishes (78%)
                        </span>
                        <strong className="text-[#F4F4F5]">KSh 4,492,800</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-sans text-[#A1A1AA]">13% MEP Allowance</span>
                        <strong className="text-[#F4F4F5]">KSh 748,800</strong>
                      </div>
                      <div className="flex justify-between border-t border-white/[0.08] pt-1.5 text-sm font-extrabold text-[#F4F4F5]">
                        <span className="font-sans">ESTIMATED GRAND TOTAL</span>
                        <span className="text-[#F59E0B]">KSh 6,508,800</span>
                      </div>
                    </div>
                    <div className="text-[10px] text-[#71717A] pt-1">
                      Includes the 4-Phase Build Cashflow Split in full-house PDF exports. Single-trade
                      PDFs split Materials vs. Fundi Labour with your chosen Optional Specs.
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setModal(null);
                    navigate('quote');
                  }}
                  className="w-full rounded-xl bg-[#F59E0B] px-4 py-2.5 text-xs font-bold text-[#0E0F12] transition hover:bg-[#D97706]"
                >
                  Open Quote Studio &amp; Customize →
                </button>
              </div>
            )}

            {modal.type === 'toolkit-tabs' && (
              <div className="space-y-3 text-sm text-[#A1A1AA]">
                {modal.kit === 'tracker' ? (
                  <>
                    <p className="font-semibold text-[#F4F4F5]">
                      5 Pre-Built Live Formula Tabs (.xlsx):
                    </p>
                    <ul className="list-disc pl-5 space-y-1 text-xs">
                      <li>
                        <strong className="text-[#F4F4F5]">1. Dashboard Summary:</strong> Total Approved
                        Budget vs. Actual Spend &amp; Balance
                      </li>
                      <li>
                        <strong className="text-[#F4F4F5]">2. M-Pesa &amp; Till Ledger:</strong> Log
                        transaction codes, payee, and stage
                      </li>
                      <li>
                        <strong className="text-[#F4F4F5]">3. Stage Budgets:</strong> Substructure,
                        Walling, Roofing, MEP &amp; Finishes auto-summed via SUMIF
                      </li>
                      <li>
                        <strong className="text-[#F4F4F5]">4. Material Deliveries:</strong> Bags,
                        stones, sand &amp; rebar vs. BOQ target
                      </li>
                      <li>
                        <strong className="text-[#F4F4F5]">5. Diaspora Remittance Log:</strong>{' '}
                        USD/GBP/EUR exchange rates converted into KSh
                      </li>
                    </ul>
                    <button
                      type="button"
                      onClick={() => {
                        setModal(null);
                        if (hasTrackerAccess) {
                          void handleDownloadXlsx('home-builder-tracker');
                        } else {
                          openCheckout(
                            'home-builder-tracker',
                            currentUser?.email || '',
                            true
                          );
                        }
                      }}
                      className="w-full rounded-xl bg-[#F59E0B] px-4 py-2.5 text-xs font-bold text-[#0E0F12] transition hover:bg-[#D97706]"
                    >
                      {hasTrackerAccess
                        ? 'Download Budget & M-Pesa Tracker (.xlsx) ↓'
                        : 'Unlock Budget & M-Pesa Tracker (KSh 1,500) →'}
                    </button>
                  </>
                ) : (
                  <>
                    <p className="font-semibold text-[#F4F4F5]">6 Trade Quantity Tabs (.xlsx):</p>
                    <ul className="list-disc pl-5 space-y-1 text-xs">
                      <li>
                        <strong className="text-[#F4F4F5]">1. Roofing:</strong> Length × Pitch → Mabati
                        sheets, ridge caps &amp; cypress timber
                      </li>
                      <li>
                        <strong className="text-[#F4F4F5]">2. Foundation &amp; Walling:</strong>{' '}
                        Machine-cut stones, cement, sand, ballast &amp; rebar
                      </li>
                      <li>
                        <strong className="text-[#F4F4F5]">3. Cabro &amp; Driveways:</strong> Pavers,
                        quarry dust, hardcore &amp; kerbs
                      </li>
                      <li>
                        <strong className="text-[#F4F4F5]">4. Painting:</strong> Undercoat primer,
                        silk/weatherguard tins &amp; skim coat
                      </li>
                      <li>
                        <strong className="text-[#F4F4F5]">5. Tiling:</strong> Tile boxes (+10%
                        wastage), adhesive bags &amp; grout
                      </li>
                      <li>
                        <strong className="text-[#F4F4F5]">6. Gypsum Ceiling:</strong> Boards,
                        galvanized channels &amp; filler
                      </li>
                    </ul>
                    <button
                      type="button"
                      onClick={() => {
                        setModal(null);
                        if (hasCalculatorAccess) {
                          void handleDownloadXlsx('trade-material-calc');
                        } else {
                          openCheckout(
                            'trade-material-calc',
                            currentUser?.email || '',
                            true
                          );
                        }
                      }}
                      className="w-full rounded-xl bg-[#F59E0B] px-4 py-2.5 text-xs font-bold text-[#0E0F12] transition hover:bg-[#D97706]"
                    >
                      {hasCalculatorAccess
                        ? 'Download 6-in-1 Calculator (.xlsx) ↓'
                        : 'Unlock 6-in-1 Calculator (KSh 950) →'}
                    </button>
                  </>
                )}
              </div>
            )}

            {modal.type === 'confirm-sheet-update' && (
              <div className="space-y-4 text-sm text-[#A1A1AA]">
                <p>
                  Update the contents of existing Google Sheet{' '}
                  <strong className="text-[#F4F4F5]">&ldquo;{modal.sheet.title}&rdquo;</strong>?
                </p>
                <p className="text-xs text-[#A1A1AA]">
                  This will overwrite cells in the Quote Summary, 4-Phase Cashflow, and Material
                  Benchmarks tabs with your current Quote Studio estimate (
                  <strong className="font-mono-nums text-[#F59E0B]">
                    {fmtKsh(estimate.grandTotalKsh)}
                  </strong>
                  ).
                </p>
                <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setModal(null)}
                    className="rounded-xl border border-white/[0.12] bg-[#1F222A] px-3.5 py-2 text-xs font-semibold text-[#F4F4F5] transition hover:bg-[#272B35]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setModal(null);
                      void handleExportGoogleSheet();
                    }}
                    className="rounded-xl border border-white/[0.12] bg-[#1F222A] px-3.5 py-2 text-xs font-bold text-[#F59E0B] transition hover:bg-[#272B35]"
                  >
                    Create New Sheet Instead
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const targetId = modal.sheet.spreadsheetId;
                      setModal(null);
                      void handleExportGoogleSheet(targetId);
                    }}
                    className="rounded-xl bg-[#10B981] px-4 py-2 text-xs font-bold text-[#0E0F12] transition hover:bg-[#059669]"
                  >
                    Confirm Update
                  </button>
                </div>
              </div>
            )}

            {modal.type === 'walkthrough' && (
              <div className="space-y-4">
                <div className="aspect-[9/16] max-h-[60vh] mx-auto overflow-hidden rounded-xl border border-white/[0.08] bg-[#0B0C0F]">
                  <video
                    src="/assets/aistudio/demo_8b7fc79f.mp4"
                    controls
                    autoPlay
                    loop
                    playsInline
                    className="h-full w-full object-contain"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setModal(null);
                    navigate('quote');
                  }}
                  className="w-full rounded-xl bg-[#F59E0B] px-4 py-2.5 text-xs font-bold text-[#0E0F12] transition hover:bg-[#D97706]"
                >
                  Open Quote Studio Now →
                </button>
              </div>
            )}

            {modal.type === 'faq' && (
              <div className="space-y-3 text-xs text-[#A1A1AA] leading-relaxed">
                <div className="flex items-start gap-2">
                  <HelpCircle className="h-4 w-4 text-[#F59E0B] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-[#F4F4F5]">
                      How fast do I get my PDF or Excel file after paying?
                    </div>
                    <p>
                      Immediately. Once M-Pesa or Card payment is confirmed via Paystack, your
                      preliminary quote PDF or Excel (.xlsx) workbook unlocks and downloads right
                      in your browser.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <FileSpreadsheet className="h-4 w-4 text-[#F59E0B] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-[#F4F4F5]">
                      Do the Excel (.xlsx) toolkits work offline on my phone?
                    </div>
                    <p>
                      Yes. Both the 2026 Home Builder &amp; M-Pesa Tracker and the 6-in-1 Trade
                      Calculator open offline on Android or iOS in Excel, Google Sheets, or WPS
                      Office.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <FileText className="h-4 w-4 text-[#F59E0B] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-[#F4F4F5]">
                      How accurate are the 47-county rates?
                    </div>
                    <p>
                      Rates reflect {BENCHMARK_RATE_LABEL} adjusted for county hardware freight and
                      soil conditions. Outputs are Cap 525 / BORAQS preliminary estimates, not a
                      stamped tender BOQ.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Shield className="h-4 w-4 text-[#F59E0B] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-[#F4F4F5]">
                      What if I lose my downloaded PDF or Excel file?
                    </div>
                    <p>
                      Open Workspace → Recover Purchase and enter your checkout email or Paystack
                      reference to restore and re-download your unlocked toolkits anytime.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {modal.type === 'privacy' && (
              <div className="space-y-3 text-xs text-[#A1A1AA] leading-relaxed">
                <p>
                  BuildSmart Kenya complies with the{' '}
                  <strong className="text-[#F4F4F5]">Kenya Data Protection Act (2019)</strong>. Your
                  saved building projects, floor-plan specs, and purchase receipts are scoped
                  strictly to your signed-in account in Cloud Firestore and are never shared with
                  third parties.
                </p>
                <p>
                  Card preview details and M-Pesa phone numbers are processed solely to generate
                  verified receipts and are never stored in browser public storage. Contact{' '}
                  <span className="font-semibold text-[#F59E0B]">{SITE_CONFIG.supportEmail}</span>{' '}
                  for data export or deletion requests.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
