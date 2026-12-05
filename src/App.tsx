import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  HelpCircle,
  LogOut,
  Menu,
  Play,
  Shield,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { FloorPlanUploader, type FloorPlanExtraction } from './components/FloorPlanUploader';
import { MpesaCheckoutModal, type VerifiedPurchaseResult } from './components/MpesaCheckoutModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import {
  RecoverPurchaseCard,
  type RecoveredPurchaseRecord,
} from './components/RecoverPurchaseCard';
import { PrivacyTermsPage } from './pages/PrivacyTermsPage';
import {
  getSelectedCountyCode,
  setSelectedCountyCode,
} from './config/countyStore.js';
import {
  BENCHMARK_RATE_LABEL,
  PDF_BOQ_DISCLAIMER,
} from './config/disclaimers';
import { FORM_LIVE_RATES } from './data/liveRatesCatalog';
import {
  BENCHMARKS,
  COUNTIES,
  EXPLAINERS,
  FINISH_TIER_MAP,
  fmtKsh,
  GUIDES,
  PRODUCTS,
  ROOF_MAP,
  SOIL_MAP,
  TRADES,
  calculateEstimate,
  type EstimateInput,
  type FinishTierId,
  type HouseTypeId,
  type LivingSizeId,
  type ProductId,
  type RoofTypeId,
  type SoilCodeId,
  type ViewId,
} from './data/kenyaCatalog';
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
import {
  getLiveBenchmarkBase,
  postAppsScriptLead,
  useLiveSheetRates,
} from './lib/appsScriptSync';
import {
  exportEstimateToGoogleSheet,
  type GoogleSheetExportResult,
} from './lib/googleSheetsExport';
import { downloadPreliminaryPdf } from './lib/pdfExport';

type ModalKind =
  | null
  | { type: 'explainer'; key: 'soil' | 'roof' | 'septic' | 'brc' }
  | { type: 'sample-pdf' }
  | { type: 'toolkit-tabs'; kit: 'tracker' | 'calculator' }
  | { type: 'confirm-sheet-update'; sheet: GoogleSheetExportResult }
  | { type: 'walkthrough' }
  | { type: 'faq' }
  | { type: 'privacy' };

const WALKTHROUGH_SCENES = [
  {
    step: '01 · Pick Rooms & County',
    title: 'Space Builder across 47 Kenyan Counties',
    caption:
      'Choose Bungalow or Maisonette, bedrooms, Red vs. Black Cotton soil, and county freight multiplier.',
    image: '/src/assets/images/hero_kenya_modern_build_1796415341740.jpg',
  },
  {
    step: '02 · Optional AI Floor Plan Scan',
    title: 'Auto-Fill Specs from a Drawing',
    caption:
      'Upload a PNG, JPG, or PDF floor plan so AI extracts rooms, square meters, roof style, and finish tier.',
    image: '/src/assets/images/walkthrough_architect_plan_1796415342767.jpg',
  },
  {
    step: '03 · M-Pesa Release & Offline Excel',
    title: 'Download Preliminary PDF & Track Site Spend',
    caption:
      'Download 1 Free Quote Trial, or unlock KSh 350–1,950 PDFs and formula-driven .xlsx site trackers via M-Pesa.',
    image: '/src/assets/images/walkthrough_materials_yard_1796415342667.jpg',
  },
];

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
  const [walkthroughStep, setWalkthroughStep] = useState(0);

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
  const [aiExtracted, setAiExtracted] = useState<FloorPlanExtraction | null>(null);
  const [activeTradeRateId, setActiveTradeRateId] = useState<string>('form01');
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

  // Partner ?ref= & generator
  const [partnerRef, setPartnerRef] = useState<string>(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      return sp.get('ref')?.trim() || '';
    } catch {
      return '';
    }
  });
  const [partnerSlugInput, setPartnerSlugInput] = useState('kiambu-hardware');

  // Emails & inputs
  const [checkoutEmail, setCheckoutEmail] = useState('');
  const [fundiEmail, setFundiEmail] = useState('');
  const [tkEmailSingle, setTkEmailSingle] = useState('');
  const [tkEmailCalc, setTkEmailCalc] = useState('');
  const [tkEmailTracker, setTkEmailTracker] = useState('');
  const [tkEmailPass, setTkEmailPass] = useState('');

  // Modals for AI Floor Plan & M-Pesa/Card Checkout
  const [aiUploaderOpen, setAiUploaderOpen] = useState(false);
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
  const { liveRates, isRatesSynced } = useLiveSheetRates();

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
    const timer = window.setTimeout(() => setToastMsg(null), 3400);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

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
        setTkEmailSingle((prev) => prev || user.email || '');
        setTkEmailCalc((prev) => prev || user.email || '');
        setTkEmailTracker((prev) => prev || user.email || '');
        setTkEmailPass((prev) => prev || user.email || '');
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
      if (effectiveRef) params.set('ref', effectiveRef);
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

  const selectTradeMode = (mode: string) => {
    const trade = TRADES.find((t) => t.id === mode);
    setQuoteInput((prev) => ({
      ...prev,
      mode,
      singleTradeQty: trade ? trade.defaultQty : prev.singleTradeQty,
    }));
  };

  const handleOpenTradeInStudio = (tradeId: string) => {
    selectTradeMode(tradeId);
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
          const cleanUrl = window.location.pathname + (partnerRef ? `?ref=${encodeURIComponent(partnerRef)}` : '');
          window.history.replaceState({}, '', cleanUrl);
        }
      })();
    } catch {
      // ignore URL parsing errors
    }
  }, []);

  const openCheckout = (productId: ProductId, emailValue: string) => {
    const cleanEmail = (emailValue || currentUser?.email || '').trim();
    if (!cleanEmail.includes('@')) {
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
      handleDownloadQuotePdf(receipt.receiptRef);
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
        partnerRef: partnerRef || undefined,
      });
      showToast('Saved to Workspace in Cloud Firestore.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save project.');
    } finally {
      setSavingProject(false);
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    try {
      await deleteWorkspaceProject(projectId);
      showToast('Project removed from Workspace.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete project.');
    }
  };

  const handleLoadProject = (proj: SavedProjectDoc) => {
    setQuoteInput({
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
    });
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
    setQuoteInput((prev) => ({
      ...prev,
      mode: 'space-builder',
      houseType: specs.houseType,
      bedrooms: specs.bedrooms,
      bathrooms: specs.bathrooms,
      livingSize: specs.livingSize,
      roofType: specs.roofType,
      finishTier: specs.finishTier,
    }));
    showToast(
      `AI Floor Plan applied: ${specs.bedrooms}-Bed ${specs.houseType} (~${specs.estimatedAreaSqm} m²).`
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
    const origin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://buildsmart-kenya.pages.dev';
    return `${origin}/portal?ref=${cleanPartnerSlug}`;
  }, [cleanPartnerSlug]);

  const copyText = async (text: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(msg);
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

  const hasCalculatorAccess = bundleActive || unlockedLocalProducts.has('trade-material-calc');
  const hasTrackerAccess = bundleActive || unlockedLocalProducts.has('home-builder-tracker');

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-20 md:pb-0">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="flex items-center gap-2.5 text-left"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-600 text-sm font-extrabold text-white">
              BK
            </span>
            <span>
              <span className="block text-sm font-bold tracking-tight text-slate-900 font-display">
                BuildSmart Kenya
              </span>
              <span className="block text-[11px] font-medium text-slate-500">
                47 Counties · M-Pesa Instant
              </span>
            </span>
          </button>

          <nav className="hidden items-center gap-6 md:flex">
            <button
              type="button"
              onClick={() => navigate('quote')}
              className={`whitespace-nowrap shrink-0 text-sm font-semibold transition ${
                view === 'quote'
                  ? 'text-amber-700 underline underline-offset-4'
                  : 'text-amber-700 hover:text-amber-800'
              }`}
            >
              Quote Studio
            </button>
            <button
              type="button"
              onClick={() => navigate('trades')}
              className={`whitespace-nowrap shrink-0 text-sm font-medium transition ${
                view === 'trades'
                  ? 'text-slate-900 font-semibold underline underline-offset-4'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Trades
            </button>
            <button
              type="button"
              onClick={() => navigate('toolkits')}
              className={`whitespace-nowrap shrink-0 text-sm font-medium transition ${
                view === 'toolkits'
                  ? 'text-slate-900 font-semibold underline underline-offset-4'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Toolkits
            </button>
            <button
              type="button"
              onClick={() => navigate('workspace')}
              className="whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Workspace{currentUser ? ' ✓' : ''}
            </button>
          </nav>

          <div className="flex items-center gap-2">
            {partnerRef && (
              <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2 py-0.5 whitespace-nowrap">
                Partner: {partnerRef}
              </span>
            )}
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 md:hidden"
              aria-label="Toggle navigation menu"
            >
              <Menu className="h-3.5 w-3.5" />
              Menu
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => navigate('quote')}
                className="rounded-lg bg-amber-50 px-3 py-2 text-left text-sm font-semibold text-amber-800"
              >
                Quote Studio
              </button>
              <button
                type="button"
                onClick={() => navigate('trades')}
                className="rounded-lg bg-slate-50 px-3 py-2 text-left text-sm font-medium text-slate-700"
              >
                All 12 Trades
              </button>
              <button
                type="button"
                onClick={() => navigate('toolkits')}
                className="rounded-lg bg-slate-50 px-3 py-2 text-left text-sm font-medium text-slate-700"
              >
                Toolkits
              </button>
              <button
                type="button"
                onClick={() => navigate('guides')}
                className="rounded-lg bg-slate-50 px-3 py-2 text-left text-sm font-medium text-slate-700"
              >
                Builder Guides
              </button>
              <button
                type="button"
                onClick={() => navigate('partners')}
                className="rounded-lg bg-slate-50 px-3 py-2 text-left text-sm font-medium text-slate-700"
              >
                Partners
              </button>
              <button
                type="button"
                onClick={() => navigate('workspace')}
                className="rounded-lg bg-slate-900 px-3 py-2 text-left text-sm font-semibold text-white"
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
          className="pointer-events-none fixed right-4 top-16 z-50 max-w-sm rounded-xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-lg border border-amber-500/40"
        >
          {toastMsg}
        </div>
      )}

      {/* VIEW: HOME */}
      {view === 'home' && (
        <main className="mx-auto max-w-6xl px-4 py-8 space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7 space-y-4">
                <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 headline-balance">
                  Price Your Kenyan Build in 60 Seconds—By Rooms, County &amp; Soil Type.
                </h1>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                  Skip manual rebar and cement spreadsheets. Launch the distraction-free Quote
                  Studio to price all 12 structural, interior, plumbing, and electrical trades—your
                  first quote PDF is free.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => navigate('quote')}
                    className="rounded-xl bg-amber-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-amber-700"
                  >
                    Open Quote Studio (Free Trial) →
                  </button>
                  <button
                    type="button"
                    onClick={() => setModal({ type: 'sample-pdf' })}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    View 120 m² Sample PDF
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="rounded-xl border border-slate-200 bg-slate-900 p-4 text-white">
                  <div className="flex items-center justify-between text-xs text-slate-300 mb-2">
                    <span className="font-semibold text-amber-400">60-Sec Walkthrough</span>
                    <span>Space Builder + M-Pesa</span>
                  </div>
                  <div className="relative aspect-video overflow-hidden rounded-lg border border-slate-700 bg-slate-950 flex flex-col items-center justify-center p-4 text-center">
                    <img
                      src="/src/assets/images/walkthrough_site_formwork_1796415341922.jpg"
                      alt="Kenyan residential site formwork walkthrough preview"
                      className="absolute inset-0 h-full w-full object-cover opacity-40"
                    />
                    <div className="relative z-10 flex flex-col items-center">
                      <button
                        type="button"
                        onClick={() => {
                          setWalkthroughStep(0);
                          setModal({ type: 'walkthrough' });
                        }}
                        className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500 text-slate-950 font-bold shadow-lg hover:bg-amber-400 transition"
                        aria-label="Open 60-second walkthrough preview"
                      >
                        <Play className="h-5 w-5 fill-current ml-0.5" />
                      </button>
                      <p className="text-xs text-slate-100 font-medium drop-shadow">
                        See how a diaspora buyer prices a 3-Bed Kiambu build &amp; downloads PDF via
                        M-Pesa.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 3-Card Role Path Selector */}
          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600">
              Who Are You? Choose Your Path
            </h2>
            <div className="grid gap-4 md:grid-cols-3">
              <button
                type="button"
                onClick={() => navigate('quote')}
                className="group rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-amber-400 hover:shadow"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                    Homeowner &amp; Diaspora
                  </span>
                  <span className="text-xs font-semibold text-amber-700 group-hover:translate-x-0.5 transition">
                    Start Free →
                  </span>
                </div>
                <div className="text-base font-bold text-slate-900">Plan &amp; Track Your Build</div>
                <p className="mt-1 text-xs text-slate-600">
                  Estimate your rooms, county &amp; soil cost in 60 seconds, then track M-Pesa site
                  spend offline.
                </p>
              </button>

              <button
                type="button"
                onClick={() => navigate('trades')}
                className="group rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-amber-400 hover:shadow"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                    Fundi &amp; Contractor
                  </span>
                  <span className="text-xs font-semibold text-amber-700 group-hover:translate-x-0.5 transition">
                    Open Tools →
                  </span>
                </div>
                <div className="text-base font-bold text-slate-900">
                  Quote Clients &amp; Count Materials
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Use all 12 trade calculators, the offline 6-in-1 Excel sheet, and your partner
                  referral link.
                </p>
              </button>

              <button
                type="button"
                onClick={() => navigate('partners')}
                className="group rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-amber-400 hover:shadow"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold text-white">
                    Hardware Vendor &amp; Supplier
                  </span>
                  <span className="text-xs font-semibold text-amber-700 group-hover:translate-x-0.5 transition">
                    Partner Link →
                  </span>
                </div>
                <div className="text-base font-bold text-slate-900">
                  Turn Walk-In Quotes Into Sales
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Give builders a free 2026 cost &amp; material estimate link at your counter or on
                  WhatsApp.
                </p>
              </button>
            </div>
          </section>

          {/* 4-Step Interactive How-To Guide */}
          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-600">
              How BuildSmart Kenya Works (Click Any Step to Start)
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <button
                type="button"
                onClick={() => navigate('quote')}
                className="group rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-amber-400 hover:shadow"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-xs font-extrabold text-amber-800">
                    Step 01
                  </span>
                  <span className="text-xs font-semibold text-amber-700 group-hover:translate-x-0.5 transition">
                    Open →
                  </span>
                </div>
                <div className="text-sm font-bold text-slate-900">Pick Rooms or Trade</div>
                <p className="mt-1 text-xs text-slate-600">
                  Use Space Builder (or pick 1 of 12 trades), select your County, and set Soil
                  Condition.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  navigate('quote');
                  setAiUploaderOpen(true);
                }}
                className="group rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-amber-400 hover:shadow"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-xs font-extrabold text-amber-800">
                    Step 02
                  </span>
                  <span className="text-xs font-semibold text-amber-700 group-hover:translate-x-0.5 transition">
                    Try AI →
                  </span>
                </div>
                <div className="text-sm font-bold text-slate-900">AI Floor-Plan Scan</div>
                <p className="mt-1 text-xs text-slate-600">
                  Have a drawing? Upload a PDF/image and AI auto-fills bedrooms, area, and roof
                  specs.
                </p>
              </button>

              <button
                type="button"
                onClick={() => navigate('quote')}
                className="group rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-amber-400 hover:shadow"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-xs font-extrabold text-amber-800">
                    Step 03
                  </span>
                  <span className="text-xs font-semibold text-amber-700 group-hover:translate-x-0.5 transition">
                    Checkout →
                  </span>
                </div>
                <div className="text-sm font-bold text-slate-900">Free Trial or M-Pesa</div>
                <p className="mt-1 text-xs text-slate-600">
                  Download 1 Free PDF with no sign-up, or unlock KSh 350 quotes, 1-Time Bundle &amp;
                  Toolkits.
                </p>
              </button>

              <button
                type="button"
                onClick={() => navigate('workspace')}
                className="group rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-amber-400 hover:shadow"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-xs font-extrabold text-amber-800">
                    Step 04
                  </span>
                  <span className="text-xs font-semibold text-amber-700 group-hover:translate-x-0.5 transition">
                    Workspace →
                  </span>
                </div>
                <div className="text-sm font-bold text-slate-900">Save &amp; Recover Anytime</div>
                <p className="mt-1 text-xs text-slate-600">
                  Save your build in Workspace or recover paid PDFs/Excel sheets by email or M-Pesa
                  ref.
                </p>
              </button>
            </div>
          </section>

          {/* Live Benchmark Material Strip */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                <span>
                  2026 Kenya Benchmark Rates —{' '}
                  <span className="text-amber-700">
                    {estimate.county.name} ({estimate.county.multiplier.toFixed(2)}×)
                  </span>
                </span>
                {isRatesSynced && (
                  <span className="rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-semibold normal-case tracking-normal text-emerald-700">
                    Live Sheet Synced
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3">
                <select
                  aria-label="Select County for Benchmark Rates"
                  value={quoteInput.countyCode}
                  onChange={(e) =>
                    setQuoteInput((prev) => ({ ...prev, countyCode: e.target.value }))
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700"
                >
                  {COUNTIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name} ({c.multiplier.toFixed(2)}×)
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => navigate('trades')}
                  className="text-xs font-semibold text-amber-700 hover:underline"
                >
                  All 12 Trades →
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {BENCHMARKS.map((b) => {
                const liveBase = getLiveBenchmarkBase(b.name, b.base, liveRates);
                return (
                  <div
                    key={b.name}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                  >
                    <div className="text-[11px] text-slate-500 truncate">{b.name}</div>
                    <div className="text-sm font-bold text-slate-900 font-mono-nums">
                      {fmtKsh(liveBase * estimate.county.multiplier)}{' '}
                      <span className="text-[11px] font-normal text-slate-500">{b.unit}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </main>
      )}

      {/* VIEW: QUOTE STUDIO */}
      {view === 'quote' && (
        <section className="mx-auto max-w-6xl px-4 py-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                Homeowner &amp; Diaspora Builder
              </span>
              <h1 className="text-2xl font-bold text-slate-900">Quote Studio</h1>
              <p className="text-xs sm:text-sm text-slate-500">
                Build by rooms (Space Builder), upload a floor plan, or run any of the 12
                individual trades.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {bundleActive && (
                <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                  Builder Bundle Active
                </span>
              )}
              <button
                type="button"
                onClick={() => navigate('home')}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                ← Home
              </button>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
            {/* Left Controls */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Quote Studio Mode"
                    value={quoteInput.mode}
                    onChange={(e) => selectTradeMode(e.target.value)}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm font-semibold text-slate-800"
                  >
                    <option value="space-builder">Mode: No-Plan Space Builder (Default)</option>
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
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Upload Floor Plan
                  </button>
                </div>

                {estimate.isSpaceBuilder && (
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="text-slate-400 font-medium hidden sm:inline">Presets:</span>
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
                        }))
                      }
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-100"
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
                        }))
                      }
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-100"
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
                        }))
                      }
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      4-Bed
                    </button>
                  </div>
                )}
              </div>

              {aiExtracted && estimate.isSpaceBuilder && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-amber-900">
                      Reconfirm AI-Extracted Dimensions (~{aiExtracted.estimatedAreaSqm} m²)
                    </div>
                    <button
                      type="button"
                      onClick={() => setAiExtracted(null)}
                      className="text-[11px] font-semibold text-slate-500 hover:text-slate-800"
                    >
                      Dismiss
                    </button>
                  </div>
                  {aiExtracted.structuralNotes && (
                    <p className="text-[11px] text-amber-800">{aiExtracted.structuralNotes}</p>
                  )}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <label className="block">
                      <span className="text-[11px] text-slate-600">Type</span>
                      <select
                        value={quoteInput.houseType}
                        onChange={(e) =>
                          setQuoteInput((prev) => ({
                            ...prev,
                            houseType: e.target.value as HouseTypeId,
                          }))
                        }
                        className="mt-0.5 w-full rounded-lg border border-amber-300 bg-white px-2 py-1 text-xs"
                      >
                        <option value="bungalow">Bungalow</option>
                        <option value="maisonette">Maisonette</option>
                        <option value="bedsitter">Rental Block</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-slate-600">Bedrooms</span>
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
                        className="mt-0.5 w-full rounded-lg border border-amber-300 bg-white px-2 py-1 text-xs font-mono-nums"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-slate-600">Bathrooms</span>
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
                        className="mt-0.5 w-full rounded-lg border border-amber-300 bg-white px-2 py-1 text-xs font-mono-nums"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-slate-600">Finish Tier</span>
                      <select
                        value={quoteInput.finishTier}
                        onChange={(e) =>
                          setQuoteInput((prev) => ({
                            ...prev,
                            finishTier: e.target.value as FinishTierId,
                          }))
                        }
                        className="mt-0.5 w-full rounded-lg border border-amber-300 bg-white px-2 py-1 text-xs"
                      >
                        {Object.entries(FINISH_TIER_MAP).map(([id, info]) => (
                          <option key={id} value={id}>
                            {info.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
              )}

              {estimate.isSpaceBuilder ? (
                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        House Type
                      </label>
                      <select
                        value={quoteInput.houseType}
                        onChange={(e) =>
                          setQuoteInput((prev) => ({
                            ...prev,
                            houseType: e.target.value as HouseTypeId,
                          }))
                        }
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      >
                        <option value="bungalow">Bungalow (Single Storey)</option>
                        <option value="maisonette">Maisonette (2 Storeys)</option>
                        <option value="bedsitter">Rental / Bedsitter Block</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        County / Delivery Zone (47 Counties)
                      </label>
                      <select
                        value={quoteInput.countyCode}
                        onChange={(e) =>
                          setQuoteInput((prev) => ({ ...prev, countyCode: e.target.value }))
                        }
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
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
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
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
                          }))
                        }
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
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
                          }))
                        }
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Living &amp; Kitchen
                      </label>
                      <select
                        value={quoteInput.livingSize}
                        onChange={(e) =>
                          setQuoteInput((prev) => ({
                            ...prev,
                            livingSize: e.target.value as LivingSizeId,
                          }))
                        }
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      >
                        <option value="compact">Compact</option>
                        <option value="standard">Standard</option>
                        <option value="spacious">Spacious</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Ground / Soil Condition{' '}
                        <button
                          type="button"
                          onClick={() => setModal({ type: 'explainer', key: 'soil' })}
                          className="ml-1 text-amber-700 underline"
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
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      >
                        <option value="red-firm">Red / Firm Soil (1.00×)</option>
                        <option value="black-cotton">Black Cotton Soil (+28% Substructure)</option>
                        <option value="sloped-rocky">Sloped / Rocky (+18% Substructure)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Roof Type{' '}
                        <button
                          type="button"
                          onClick={() => setModal({ type: 'explainer', key: 'roof' })}
                          className="ml-1 text-amber-700 underline"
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
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      >
                        {Object.entries(ROOF_MAP).map(([id, info]) => (
                          <option key={id} value={id}>
                            {info.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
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
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      >
                        {Object.entries(FINISH_TIER_MAP).map(([id, info]) => (
                          <option key={id} value={id}>
                            {info.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3 cursor-pointer">
                    <div>
                      <span className="block text-sm font-semibold text-slate-900">
                        Include Plumbing &amp; Electrical (MEP)
                      </span>
                      <span className="block text-xs text-slate-500">
                        Adds Kenya 13% allowance (7% Plumbing · 6% Electrical)
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={quoteInput.includeMep}
                      onChange={(e) =>
                        setQuoteInput((prev) => ({ ...prev, includeMep: e.target.checked }))
                      }
                      className="h-4 w-4 accent-amber-600"
                    />
                  </label>
                </div>
              ) : (
                <div className="space-y-4 rounded-xl border border-amber-200 bg-amber-50/40 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900">{estimate.tradeName}</h3>
                    <button
                      type="button"
                      onClick={() => navigate('trades')}
                      className="text-xs font-semibold text-amber-700 underline"
                    >
                      Advanced / Fundi Mode (All 12 Trades) →
                    </button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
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
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        County Multiplier
                      </label>
                      <select
                        value={quoteInput.countyCode}
                        onChange={(e) =>
                          setQuoteInput((prev) => ({ ...prev, countyCode: e.target.value }))
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        {COUNTIES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.name} ({c.multiplier.toFixed(2)}×)
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Inline Explainers Strip */}
              <div className="border-t border-slate-100 pt-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-slate-500">Explain This:</span>
                <button
                  type="button"
                  onClick={() => setModal({ type: 'explainer', key: 'soil' })}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100"
                >
                  Black Cotton vs Red Soil
                </button>
                <button
                  type="button"
                  onClick={() => setModal({ type: 'explainer', key: 'roof' })}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100"
                >
                  G28 vs Stone-Coated
                </button>
                <button
                  type="button"
                  onClick={() => setModal({ type: 'explainer', key: 'septic' })}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100"
                >
                  Biodigester vs Septic
                </button>
                <button
                  type="button"
                  onClick={() => setModal({ type: 'explainer', key: 'brc' })}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100"
                >
                  BRC A142 vs A98
                </button>
              </div>
            </div>

            {/* Right Live Output & Checkout */}
            <div
              id="estimateOutputCard"
              className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4 lg:sticky lg:top-20"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-slate-900 font-mono-nums">
                    {estimate.county.name.toUpperCase()} · {estimate.county.multiplier.toFixed(2)}×
                  </div>
                  <p className="mt-0.5 text-[11px] font-medium text-amber-800 leading-snug">
                    {PDF_BOQ_DISCLAIMER}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 justify-end">
                  <button
                    type="button"
                    disabled={savingProject}
                    onClick={handleSaveProject}
                    className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    {savingProject ? 'Saving...' : 'Save to Workspace'}
                  </button>
                  <button
                    type="button"
                    disabled={sheetExporting}
                    onClick={() => handleExportGoogleSheet()}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    {sheetExporting ? 'Exporting...' : 'Google Sheets'}
                  </button>
                </div>
              </div>

              {lastGoogleSheet && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-emerald-900 truncate max-w-[210px]">
                    Synced: {lastGoogleSheet.title}
                  </span>
                  <div className="flex items-center gap-2">
                    <a
                      href={lastGoogleSheet.spreadsheetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-emerald-800 underline"
                    >
                      Open Sheet
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        setModal({ type: 'confirm-sheet-update', sheet: lastGoogleSheet })
                      }
                      className="rounded-md border border-emerald-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-100"
                    >
                      Update
                    </button>
                  </div>
                </div>
              )}

              <div className="rounded-xl bg-slate-900 p-4 text-white">
                <div className="text-xs text-slate-300">
                  Estimated Total ({estimate.areaLabel})
                </div>
                <div className="text-2xl sm:text-3xl font-extrabold text-amber-400 mt-0.5 font-mono-nums">
                  {fmtKsh(estimate.grandTotalKsh)}
                </div>
                <div className="mt-3 space-y-1 text-xs text-slate-300 border-t border-slate-700 pt-2.5 font-mono-nums">
                  <div className="flex justify-between">
                    <span className="font-sans">Substructure (Soil-adjusted)</span>
                    <span className="font-semibold text-white">
                      {fmtKsh(estimate.substructureKsh)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-sans">Superstructure &amp; Finishes</span>
                    <span className="font-semibold text-white">
                      {fmtKsh(estimate.superstructureKsh)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-sans">Plumbing &amp; Electrical (13% MEP)</span>
                    <span className="font-semibold text-white">{fmtKsh(estimate.mepKsh)}</span>
                  </div>
                </div>
              </div>

              {/* Free Trial or Checkout Paywall */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                {bundleActive ? (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      1-Time Builder Bundle Active! Everything unlocked &amp; saved in Workspace.
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDownloadQuotePdf()}
                      className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      Download Preliminary Estimate PDF →
                    </button>
                  </div>
                ) : !freeUsed ? (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-emerald-700">
                      1 Free Quote Trial Available (KSh 0 · No Email Gate)
                    </div>
                    <button
                      type="button"
                      onClick={handleClaimFreeTrial}
                      className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
                    >
                      Download 1 Free Quote PDF Now →
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 space-y-1.5">
                      <div className="text-xs font-bold text-amber-900">
                        Your 1 Free Quote is used — upgrade to keep planning:
                      </div>
                      <ul className="list-disc pl-4 space-y-0.5 text-xs text-slate-700">
                        <li>
                          <strong>Single Quote PDF (KSh 350):</strong> Download this estimate as a
                          clean PDF
                        </li>
                        <li>
                          <strong>1-Time Builder Bundle (KSh 1,950) — Best Value:</strong> Pay once
                          for everything the site offers (unlimited quotes, AI scans, both Excel
                          files) and <strong>keep your saved data in Workspace</strong>
                        </li>
                        <li>Pay instantly with M-Pesa or Card—your download starts right away</li>
                      </ul>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="email"
                        value={checkoutEmail}
                        onChange={(e) => setCheckoutEmail(e.target.value)}
                        placeholder="Your email (for receipt & recovery)"
                        className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => openCheckout('single-quote', checkoutEmail)}
                        className="rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700 whitespace-nowrap"
                      >
                        Pay KSh 350 (1 PDF)
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => openCheckout('builder-pass-30d', checkoutEmail)}
                      className="w-full rounded-xl border border-slate-900 bg-slate-900 px-3 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
                    >
                      Get 1-Time Builder Bundle — KSh 1,950 →
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* VIEW: ALL 12 TRADES */}
      {view === 'trades' && (
        <section className="mx-auto max-w-6xl px-4 py-8 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
            <div className="space-y-1">
              <div className="text-xs font-bold uppercase tracking-wider text-amber-700">
                {BENCHMARK_RATE_LABEL}
              </div>
              <h1 className="text-2xl font-bold text-slate-900">
                2026 Kenya Benchmark Rates · All 12 Trades
              </h1>
              <p className="text-sm text-slate-600">
                Inspect county-adjusted material &amp; fundi labour benchmarks or load any trade in
                Quote Studio.
              </p>
            </div>
            <div className="w-full sm:w-64">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Active County Multiplier ({estimate.county.multiplier.toFixed(2)}×)
              </label>
              <select
                value={quoteInput.countyCode}
                onChange={(e) =>
                  setQuoteInput((prev) => ({ ...prev, countyCode: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800"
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
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
              Structural &amp; Exterior (01–07)
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {TRADES.filter((t) => t.group === 'structural').map((t) => {
                const isSelected = activeTradeRateId === t.id;
                return (
                  <div
                    key={t.id}
                    className={`rounded-2xl border bg-white p-4 shadow-sm transition ${
                      isSelected ? 'border-amber-500 ring-1 ring-amber-200' : 'border-slate-200'
                    }`}
                  >
                    <div className="text-sm font-bold text-slate-900">{t.name}</div>
                    <div className="mt-1 text-xs text-slate-500 font-mono-nums tabular-nums">
                      County Rate: {fmtKsh(t.baseRate * estimate.county.multiplier)} / {t.unit}
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setActiveTradeRateId(t.id)}
                        className="font-semibold text-slate-700 hover:text-slate-900 underline"
                      >
                        {isSelected ? 'Showing Rates ↓' : 'View Material & Labour'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenTradeInStudio(t.id)}
                        className="font-semibold text-amber-700 hover:text-amber-800"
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
            <h2 className="text-sm font-bold uppercase tracking-wider text-amber-700">
              Interior, Plumbing &amp; Electrical (08–12)
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {TRADES.filter((t) => t.group === 'interior').map((t) => {
                const isSelected = activeTradeRateId === t.id;
                return (
                  <div
                    key={t.id}
                    className={`rounded-2xl border bg-white p-4 shadow-sm transition ${
                      isSelected ? 'border-amber-500 ring-1 ring-amber-200' : 'border-slate-200'
                    }`}
                  >
                    <div className="text-sm font-bold text-slate-900">{t.name}</div>
                    <div className="mt-1 text-xs text-slate-500 font-mono-nums tabular-nums">
                      County Rate: {fmtKsh(t.baseRate * estimate.county.multiplier)} / {t.unit}
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setActiveTradeRateId(t.id)}
                        className="font-semibold text-slate-700 hover:text-slate-900 underline"
                      >
                        {isSelected ? 'Showing Rates ↓' : 'View Material & Labour'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenTradeInStudio(t.id)}
                        className="font-semibold text-amber-700 hover:text-amber-800"
                      >
                        Quote Studio →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Itemized Live Benchmark Breakdown for Selected Trade */}
          {FORM_LIVE_RATES[activeTradeRateId] && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {TRADES.find((t) => t.id === activeTradeRateId)?.name || activeTradeRateId} —
                    Itemized Benchmarks ({estimate.county.name})
                  </h3>
                  <p className="text-xs text-slate-500">
                    {BENCHMARK_RATE_LABEL} · Freight multiplier{' '}
                    <span className="font-mono-nums">{estimate.county.multiplier.toFixed(2)}×</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenTradeInStudio(activeTradeRateId)}
                  className="rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700"
                >
                  Open in Quote Studio →
                </button>
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Materials
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-slate-700">
                      <thead className="border-b border-slate-200 text-slate-500">
                        <tr>
                          <th className="py-1.5 pr-2">Item</th>
                          <th className="py-1.5 pr-2">Unit</th>
                          <th className="py-1.5 text-right">Avg (KSh)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {FORM_LIVE_RATES[activeTradeRateId]
                          .filter((item) => item.category === 'material')
                          .map((m) => (
                            <tr key={m.id}>
                              <td className="py-1.5 pr-2 font-medium text-slate-900">{m.name}</td>
                              <td className="py-1.5 pr-2 text-slate-500">{m.unit}</td>
                              <td className="py-1.5 text-right font-mono-nums tabular-nums font-semibold text-slate-900">
                                {fmtKsh(m.average * estimate.county.multiplier)}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-700 mb-2">
                    Fundi Labour Rates
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-slate-700">
                      <thead className="border-b border-slate-200 text-slate-500">
                        <tr>
                          <th className="py-1.5 pr-2">Role / Activity</th>
                          <th className="py-1.5 pr-2">Unit</th>
                          <th className="py-1.5 text-right">Avg (KSh)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {FORM_LIVE_RATES[activeTradeRateId]
                          .filter((item) => item.category === 'labour')
                          .map((l) => (
                            <tr key={l.id}>
                              <td className="py-1.5 pr-2 font-medium text-slate-900">{l.name}</td>
                              <td className="py-1.5 pr-2 text-slate-500">{l.unit}</td>
                              <td className="py-1.5 text-right font-mono-nums tabular-nums font-semibold text-slate-900">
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
          )}

          {/* Bottom Fundi Site Tools */}
          <div className="space-y-4 pt-4 border-t border-slate-200">
            <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="space-y-1">
                <div className="text-xs font-bold uppercase tracking-wider text-amber-800">
                  Fundi Site Tools · Instant M-Pesa Release
                </div>
                <div className="text-sm font-bold text-slate-900">
                  Need offline material quantities on site or unlimited client PDFs?
                </div>
                <p className="text-xs text-slate-600">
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
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs w-48"
                />
                {hasCalculatorAccess ? (
                  <button
                    type="button"
                    disabled={excelDownloading === 'trade-material-calc'}
                    onClick={() => handleDownloadXlsx('trade-material-calc')}
                    className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    Download 6-in-1 .xlsx ↓
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => openCheckout('trade-material-calc', fundiEmail)}
                    className="rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700"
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
                  className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
                >
                  {bundleActive ? 'Bundle Active ✓' : '1-Time Bundle (KSh 1,950)'}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => navigate('partners')}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Get Partner Referral Link →
              </button>
              <button
                type="button"
                onClick={() => navigate('quote')}
                className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700"
              >
                Open Quote Studio →
              </button>
            </div>
          </div>
        </section>
      )}

      {/* VIEW: TOOLKITS */}
      {view === 'toolkits' && (
        <section className="mx-auto max-w-5xl px-4 py-8 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Offline Excel (.xlsx) Toolkits &amp; 1-Time Builder Bundle
              </h1>
              <p className="text-sm text-slate-600">
                Buy and download offline site trackers immediately via M-Pesa or Card, or export
                estimates directly to Google Sheets.
              </p>
            </div>
            <button
              type="button"
              disabled={sheetExporting}
              onClick={() => handleExportGoogleSheet()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              {sheetExporting ? 'Exporting...' : 'Export Quote to Google Sheets →'}
            </button>
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-amber-700">
              Buy &amp; Download Now (Instant .xlsx &amp; PDF Release)
            </h2>
            <div className="grid gap-5 md:grid-cols-2">
              {/* 1. Home Builder & M-Pesa Tracker */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-800">
                    KSh 1,500 · Offline Excel (.xlsx)
                  </span>
                  <button
                    type="button"
                    onClick={() => setModal({ type: 'toolkit-tabs', kit: 'tracker' })}
                    className="text-xs font-semibold text-amber-700 underline hover:text-amber-800"
                  >
                    See Tabs Inside →
                  </button>
                </div>
                <h3 className="text-lg font-bold text-slate-900">
                  2026 Kenyan Home Builder Budget &amp; M-Pesa Tracker (.xlsx)
                </h3>
                <p className="text-xs text-slate-500">
                  Used <strong>during construction</strong> so you never lose track of site money.
                </p>
                <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                  <li>Log every M-Pesa payment sent to fundis and hardware stores</li>
                  <li>Track cement, sand, and rebar deliveries against your budget</li>
                  <li>Works offline in Excel, Google Sheets, or WPS Office</li>
                </ul>
                {hasTrackerAccess ? (
                  <button
                    type="button"
                    disabled={excelDownloading === 'home-builder-tracker'}
                    onClick={() => handleDownloadXlsx('home-builder-tracker')}
                    className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    {excelDownloading === 'home-builder-tracker'
                      ? 'Building Excel...'
                      : 'Download Budget & M-Pesa Tracker (.xlsx) ↓'}
                  </button>
                ) : (
                  <div className="flex gap-2 pt-1">
                    <input
                      type="email"
                      value={tkEmailTracker}
                      onChange={(e) => setTkEmailTracker(e.target.value)}
                      placeholder="Receipt email"
                      className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => openCheckout('home-builder-tracker', tkEmailTracker)}
                      className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700 whitespace-nowrap"
                    >
                      Pay KSh 1,500
                    </button>
                  </div>
                )}
              </div>

              {/* 2. 6-in-1 Trade Calculator */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-800">
                    KSh 950 · Offline Excel (.xlsx)
                  </span>
                  <button
                    type="button"
                    onClick={() => setModal({ type: 'toolkit-tabs', kit: 'calculator' })}
                    className="text-xs font-semibold text-amber-700 underline hover:text-amber-800"
                  >
                    See Tabs Inside →
                  </button>
                </div>
                <h3 className="text-lg font-bold text-slate-900">
                  6-in-1 Trade Material Calculator Spreadsheet (.xlsx)
                </h3>
                <p className="text-xs text-slate-500">
                  Used <strong>on site without internet</strong> by fundis and self-builders.
                </p>
                <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                  <li>Type room or roof dimensions once to auto-count material quantities</li>
                  <li>Covers Roofing, Walling, Cabro, Painting, Tiling, and Gypsum</li>
                  <li>Outputs exact bags, stones, mabati sheets, and paint tins</li>
                </ul>
                {hasCalculatorAccess ? (
                  <button
                    type="button"
                    disabled={excelDownloading === 'trade-material-calc'}
                    onClick={() => handleDownloadXlsx('trade-material-calc')}
                    className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    {excelDownloading === 'trade-material-calc'
                      ? 'Building Excel...'
                      : 'Download 6-in-1 Trade Calculator (.xlsx) ↓'}
                  </button>
                ) : (
                  <div className="flex gap-2 pt-1">
                    <input
                      type="email"
                      value={tkEmailCalc}
                      onChange={(e) => setTkEmailCalc(e.target.value)}
                      placeholder="Receipt email"
                      className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => openCheckout('trade-material-calc', tkEmailCalc)}
                      className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700 whitespace-nowrap"
                    >
                      Pay KSh 950
                    </button>
                  </div>
                )}
              </div>

              {/* 3. 1-Time All-Access Builder Bundle */}
              <div className="rounded-2xl border-2 border-slate-900 bg-slate-900 text-white p-6 shadow-md space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-400">
                    KSh 1,950 · 1-Time Bundle (Best Value)
                  </span>
                  <span className="text-xs font-semibold text-slate-300">No Subscription</span>
                </div>
                <h3 className="text-lg font-bold text-white">
                  All-Access Builder Bundle (1-Time)
                </h3>
                <p className="text-xs text-slate-300">
                  Pay once for <strong>everything the site offers</strong>—and the site keeps your
                  saved data.
                </p>
                <ul className="space-y-1.5 text-sm text-slate-200 list-disc pl-5">
                  <li>Unlimited Quote Studio estimates, AI plan scans &amp; all 12 trades</li>
                  <li>
                    Includes <strong>both offline Excel (.xlsx) files</strong> (Tracker + Calculator)
                  </li>
                  <li>Keeps your saved builds, estimates &amp; receipts in Workspace</li>
                </ul>
                {bundleActive ? (
                  <div className="rounded-xl bg-emerald-500/20 border border-emerald-400/40 px-4 py-2.5 text-xs font-bold text-emerald-300 flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    Bundle Active! Use the download buttons above anytime.
                  </div>
                ) : (
                  <div className="flex gap-2 pt-1">
                    <input
                      type="email"
                      value={tkEmailPass}
                      onChange={(e) => setTkEmailPass(e.target.value)}
                      placeholder="Receipt email"
                      className="flex-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder-slate-400"
                    />
                    <button
                      type="button"
                      onClick={() => openCheckout('builder-pass-30d', tkEmailPass)}
                      className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
                    >
                      Pay KSh 1,950
                    </button>
                  </div>
                )}
              </div>

              {/* 4. Single Quote PDF */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">
                    KSh 350 · Website PDF
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('quote', { trial: true })}
                    className="text-xs font-semibold text-amber-700 underline hover:text-amber-800"
                  >
                    Try 1 Free Quote →
                  </button>
                </div>
                <h3 className="text-lg font-bold text-slate-900">
                  Single Quote / AI PDF Download
                </h3>
                <p className="text-xs text-slate-500">
                  Used <strong>before you build</strong> for a one-off preliminary cost PDF.
                </p>
                <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                  <li>Download 1 clean preliminary estimate PDF for your county</li>
                  <li>Covers house Space Builder or any single trade (01–12)</li>
                  <li>Instant M-Pesa or Card unlock—no subscription needed</li>
                </ul>
                {bundleActive || unlockedLocalProducts.has('single-quote') ? (
                  <button
                    type="button"
                    onClick={() => handleDownloadQuotePdf()}
                    className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    Download Current Quote PDF ↓
                  </button>
                ) : (
                  <div className="flex gap-2 pt-1">
                    <input
                      type="email"
                      value={tkEmailSingle}
                      onChange={(e) => setTkEmailSingle(e.target.value)}
                      placeholder="Receipt email"
                      className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => openCheckout('single-quote', tkEmailSingle)}
                      className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700 whitespace-nowrap"
                    >
                      Pay KSh 350
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Comparison Table */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Which One Should I Buy?</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">Option</th>
                    <th className="py-2 pr-3">Price</th>
                    <th className="py-2">Best For</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-2 pr-3 font-semibold">
                      Home Builder &amp; M-Pesa Tracker (.xlsx)
                    </td>
                    <td className="py-2 pr-3 font-bold font-mono-nums">KSh 1,500</td>
                    <td className="py-2">
                      Tracking actual site spend, M-Pesa codes &amp; fundi labour
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-3 font-semibold">6-in-1 Trade Calculator (.xlsx)</td>
                    <td className="py-2 pr-3 font-bold font-mono-nums">KSh 950</td>
                    <td className="py-2">Offline material quantity formulas across 6 core trades</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-3 font-semibold text-amber-800">
                      All-Access Builder Bundle (1-Time)
                    </td>
                    <td className="py-2 pr-3 font-bold text-amber-800 font-mono-nums">KSh 1,950</td>
                    <td className="py-2">
                      Everything on the site + <strong>Both .xlsx files</strong> + Workspace keeps
                      your data
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-3 font-semibold">Single Quote / AI PDF</td>
                    <td className="py-2 pr-3 font-bold font-mono-nums">KSh 350</td>
                    <td className="py-2">One-off preliminary estimate PDF from Quote Studio</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700 flex items-center justify-between">
            <span>Just need a one-off project quote?</span>
            <button
              type="button"
              onClick={() => navigate('quote')}
              className="font-semibold text-amber-700 hover:underline"
            >
              Open Online Quote Studio →
            </button>
          </div>
        </section>
      )}

      {/* VIEW: GUIDES */}
      {view === 'guides' && (
        <section className="mx-auto max-w-5xl px-4 py-8 space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Kenyan Builder Guides (2026)</h1>
            <p className="text-sm text-slate-600">
              Practical cost breakdowns—load any spec directly into Quote Studio.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {GUIDES.map((g) => (
              <div
                key={g.title}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col justify-between space-y-4"
              >
                <div className="space-y-1.5">
                  <h3 className="text-base font-bold text-slate-900">{g.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{g.summary}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleApplyGuideSpec(g.spec, g.title)}
                  className="self-start rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100"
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
              <div className="text-xs font-bold uppercase tracking-wider text-amber-700">
                WHO ARE YOU BUILDING FOR?
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
                Partner Referral Links for Land Companies, SACCOs, Chamas &amp; Studios
              </h1>
              <p className="text-sm text-slate-600">{activeSeg.headline}</p>
            </div>

            <div className="flex flex-wrap gap-2">
              {PARTNER_SEGMENTS.map((seg) => (
                <button
                  key={seg.id}
                  type="button"
                  onClick={() => setPartnerSegment(seg.id)}
                  className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                    partnerSegment === seg.id
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {seg.label}
                </button>
              ))}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-800">
                  Enter your business name below—your custom link is ready in 30 seconds.
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={partnerSlugInput}
                    onChange={(e) => {
                      setPartnerSlugInput(e.target.value);
                      setPartnerRef(
                        e.target.value
                          .trim()
                          .toLowerCase()
                          .replace(/[^a-z0-9-]+/g, '-')
                          .replace(/^-|-$/g, '')
                      );
                    }}
                    placeholder="e.g. kiambu-hardware"
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => copyText(partnerShareUrl, `${activeSeg.label} link copied!`)}
                    className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700 whitespace-nowrap"
                  >
                    {activeSeg.cta}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs">
                <span className="font-mono text-amber-800 truncate">{partnerShareUrl}</span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => copyText(partnerShareUrl, 'Partner link copied!')}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 font-semibold text-white hover:bg-slate-800"
                  >
                    <Copy className="h-3 w-3" />
                    Copy Link
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        `Price your 2026 Kenyan build across all 47 counties in 60 seconds (1 free quote trial): ${partnerShareUrl}`,
                        'WhatsApp message copied!'
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <ExternalLink className="h-3 w-3" />
                    Copy WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('quote', { ref: cleanPartnerSlug })}
                    className="font-semibold text-amber-700 underline hover:text-amber-800"
                  >
                    See Live Client Demo →
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-emerald-950">
                  Try Before You Share — Get 1 Free Quote
                </div>
                <p className="text-xs text-emerald-800">
                  Run a real 47-county estimate PDF free before sending the link to clients or
                  members.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('quote', { trial: true, ref: cleanPartnerSlug })}
                className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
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
              <h1 className="text-2xl font-bold text-slate-900">
                Workspace · Saved Projects &amp; Receipt Recovery
              </h1>
              <p className="text-sm text-slate-600">
                Manage saved builds in Cloud Firestore or recover M-Pesa &amp; Card purchases
                anytime.
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                currentUser
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-slate-200 text-slate-700'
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
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">
                  Google Account &amp; Cloud Sync
                </h2>
                {bundleActive && (
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                    Bundle Active
                  </span>
                )}
              </div>

              {currentUser ? (
                <div className="space-y-3">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
                    <div className="font-bold text-slate-900">
                      {currentUser.displayName || 'BuildSmart Member'}
                    </div>
                    <div className="text-slate-600">{currentUser.email}</div>
                    {userProfile?.bundleReceiptRef && (
                      <div className="text-emerald-700 font-mono-nums">
                        Bundle Ref: {userProfile.bundleReceiptRef}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={sheetExporting}
                      onClick={() => handleExportGoogleSheet()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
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
                      className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign Out
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-slate-600">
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
                          err instanceof Error ? err.message : 'Google Sign-In was cancelled.'
                        );
                      }
                    }}
                    className="inline-flex items-center justify-center gap-2.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 shadow-xs hover:bg-slate-50 transition"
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
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FolderKanban className="h-4 w-4 text-amber-600" />
                <h2 className="text-base font-bold text-slate-900">Saved Building Projects</h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('quote')}
                className="text-xs font-semibold text-amber-700 hover:underline"
              >
                + New Quote in Studio
              </button>
            </div>

            {!currentUser ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
                Sign in with Google above to view and save projects across devices.
              </div>
            ) : savedProjects.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
                No saved builds yet. Open Quote Studio and click &ldquo;Save to Workspace&rdquo;.
              </div>
            ) : (
              <div className="space-y-2">
                {savedProjects.map((p) => {
                  const soilLabel = SOIL_MAP[p.soilCode]?.label || p.soilCode;
                  return (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3.5"
                    >
                      <div>
                        <div className="text-sm font-bold text-slate-900">{p.title}</div>
                        <div className="text-xs text-slate-500">
                          {p.countyName} · {soilLabel} · {p.areaLabel}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-amber-700 font-mono-nums text-sm">
                          {fmtKsh(p.grandTotalKsh)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleLoadProject(p)}
                          className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProject(p.id)}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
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
      <footer className="mt-10 border-t border-slate-800 bg-slate-950 text-slate-300">
        <div className="mx-auto max-w-6xl px-4 py-8 space-y-6">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded bg-amber-500 text-[11px] font-extrabold text-slate-950">
                  BK
                </span>
                <span className="text-sm font-bold text-white">BuildSmart Kenya</span>
              </div>
              <p className="text-slate-400">
                47 Counties · Instant M-Pesa &amp; Card Delivery
              </p>
              <div>
                <button
                  type="button"
                  onClick={() => navigate('quote', { trial: true })}
                  className="inline-flex items-center rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  Get 1 Free Quote →
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href={`mailto:${BRAND_CONFIG.supportEmail}`}
                  className="inline-block font-semibold text-amber-400 hover:underline"
                >
                  {BRAND_CONFIG.supportEmail}
                </a>
                <a
                  href={BRAND_CONFIG.whatsappBaseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block font-semibold text-emerald-400 hover:underline"
                >
                  WhatsApp {BRAND_CONFIG.whatsappDisplay}
                </a>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-bold uppercase tracking-wider text-slate-400">Platform</div>
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => navigate('quote')}
                  className="text-left hover:text-white"
                >
                  Quote Studio (KSh 0 / 350)
                </button>
                <button
                  type="button"
                  onClick={() => navigate('trades')}
                  className="text-left hover:text-white"
                >
                  All 12 Trades &amp; Rates
                </button>
                <button
                  type="button"
                  onClick={() => navigate('toolkits')}
                  className="text-left hover:text-white"
                >
                  Toolkits &amp; 1-Time Bundle
                </button>
                <button
                  type="button"
                  onClick={() => navigate('partners')}
                  className="text-left hover:text-white"
                >
                  Partners &amp; SACCOs
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-bold uppercase tracking-wider text-slate-400">
                Workspace &amp; Support
              </div>
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => navigate('workspace')}
                  className="text-left hover:text-white"
                >
                  Workspace &amp; Receipt Recovery
                </button>
                <button
                  type="button"
                  onClick={() => navigate('guides')}
                  className="text-left hover:text-white"
                >
                  Builder Guides
                </button>
                <button
                  type="button"
                  onClick={() => setModal({ type: 'faq' })}
                  className="text-left hover:text-white"
                >
                  Help &amp; FAQ
                </button>
                <button
                  type="button"
                  onClick={() => navigate('privacy')}
                  className="text-left hover:text-white"
                >
                  Privacy &amp; Terms (DPA 2019)
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-bold uppercase tracking-wider text-slate-400">
                Partner Link Generator
              </div>
              <input
                type="text"
                value={partnerSlugInput}
                onChange={(e) => {
                  setPartnerSlugInput(e.target.value);
                  setPartnerRef(
                    e.target.value
                      .trim()
                      .toLowerCase()
                      .replace(/[^a-z0-9-]+/g, '-')
                      .replace(/^-|-$/g, '')
                  );
                }}
                placeholder="shop-or-fundi-name"
                aria-label="Partner referral slug"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
              />
              <div className="font-mono text-[11px] text-amber-400 truncate">
                {partnerShareUrl}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => copyText(partnerShareUrl, 'Partner referral link copied!')}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-500"
                >
                  <Copy className="h-3 w-3" />
                  Copy Link
                </button>
                <button
                  type="button"
                  onClick={() =>
                    copyText(
                      `Price your 2026 Kenyan build across all 47 counties in 60 seconds (1 free quote trial): ${partnerShareUrl}`,
                      'WhatsApp message copied!'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-slate-800"
                >
                  <ExternalLink className="h-3 w-3" />
                  Copy WhatsApp
                </button>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-800 pt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>© 2026 BuildSmart Kenya · Cap 525 / BORAQS Preliminary Estimate</span>
            <span>{BENCHMARK_RATE_LABEL}</span>
          </div>
        </div>
      </footer>

      {/* Mobile Sticky Summary Bar */}
      <div className="fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 bg-white px-4 py-2.5 shadow-lg md:hidden flex items-center justify-between">
        <div>
          <div className="text-[11px] font-medium text-slate-500">
            Est. Total ({estimate.county.name})
          </div>
          <div className="text-sm font-extrabold text-slate-900 font-mono-nums">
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
          className="rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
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
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Close details modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {modal.type === 'explainer' && (
              <div className="space-y-3 text-sm text-slate-700 leading-relaxed">
                <p>{EXPLAINERS[modal.key].body}</p>
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white"
                >
                  Back to Quote Studio
                </button>
              </div>
            )}

            {modal.type === 'sample-pdf' && (
              <div className="space-y-3 text-sm text-slate-700">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs">
                  <div className="flex justify-between font-bold text-slate-900">
                    <span>BuildSmart Kenya — Preliminary Cost Sheet</span>
                    <span className="text-amber-700">SAMPLE-120M2</span>
                  </div>
                  <div className="text-slate-500">
                    Nairobi (1.00×) · 3-Bed Bungalow · Red Firm Soil · Standard Finish + 13% MEP
                  </div>
                  <div className="border-t border-slate-200 pt-2 space-y-1 font-mono-nums">
                    <div className="flex justify-between">
                      <span className="font-sans">Substructure (22%)</span>
                      <strong>KSh 1,267,200</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-sans">Superstructure &amp; Finishes (78%)</span>
                      <strong>KSh 4,492,800</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-sans">13% MEP Allowance</span>
                      <strong>KSh 748,800</strong>
                    </div>
                    <div className="flex justify-between border-t border-slate-200 pt-1 text-sm font-extrabold text-slate-900">
                      <span className="font-sans">Estimated Total</span>
                      <span className="text-amber-700">KSh 6,508,800</span>
                    </div>
                  </div>
                  <p className="text-[11px] text-amber-800 pt-1">
                    Notice: Preliminary Estimate (Cap 525 / BORAQS) — Not a Stamped BOQ.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setModal(null);
                    navigate('quote');
                  }}
                  className="w-full rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-700"
                >
                  Open Quote Studio &amp; Customize →
                </button>
              </div>
            )}

            {modal.type === 'toolkit-tabs' && (
              <div className="space-y-3 text-sm text-slate-700">
                {modal.kit === 'tracker' ? (
                  <>
                    <p className="font-semibold text-slate-900">
                      5 Pre-Built Live Formula Tabs (.xlsx):
                    </p>
                    <ul className="list-disc pl-5 space-y-1 text-xs">
                      <li>
                        <strong>1. Dashboard Summary:</strong> Total Approved Budget vs. Actual
                        Spend &amp; Balance
                      </li>
                      <li>
                        <strong>2. M-Pesa &amp; Till Ledger:</strong> Log transaction codes, payee,
                        and stage
                      </li>
                      <li>
                        <strong>3. Stage Budgets:</strong> Substructure, Walling, Roofing, MEP &amp;
                        Finishes auto-summed via SUMIF
                      </li>
                      <li>
                        <strong>4. Material Deliveries:</strong> Bags, stones, sand &amp; rebar vs.
                        BOQ target
                      </li>
                      <li>
                        <strong>5. Diaspora Remittance Log:</strong> USD/GBP/EUR exchange rates
                        converted into KSh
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
                            tkEmailTracker || currentUser?.email || 'builder@buildsmart.co.ke'
                          );
                        }
                      }}
                      className="w-full rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-700"
                    >
                      {hasTrackerAccess
                        ? 'Download Budget & M-Pesa Tracker (.xlsx) ↓'
                        : 'Unlock Budget & M-Pesa Tracker (KSh 1,500) →'}
                    </button>
                  </>
                ) : (
                  <>
                    <p className="font-semibold text-slate-900">6 Trade Quantity Tabs (.xlsx):</p>
                    <ul className="list-disc pl-5 space-y-1 text-xs">
                      <li>
                        <strong>1. Roofing:</strong> Length × Pitch → Mabati sheets, ridge caps &amp;
                        cypress timber
                      </li>
                      <li>
                        <strong>2. Foundation &amp; Walling:</strong> Machine-cut stones, cement,
                        sand, ballast &amp; rebar
                      </li>
                      <li>
                        <strong>3. Cabro &amp; Driveways:</strong> Pavers, quarry dust, hardcore
                        &amp; kerbs
                      </li>
                      <li>
                        <strong>4. Painting:</strong> Undercoat primer, silk/weatherguard tins &amp;
                        skim coat
                      </li>
                      <li>
                        <strong>5. Tiling:</strong> Tile boxes (+10% wastage), adhesive bags &amp;
                        grout
                      </li>
                      <li>
                        <strong>6. Gypsum Ceiling:</strong> Boards, galvanized channels &amp; filler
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
                            tkEmailCalc || currentUser?.email || 'fundi@buildsmart.co.ke'
                          );
                        }
                      }}
                      className="w-full rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-700"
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
              <div className="space-y-4 text-sm text-slate-700">
                <p>
                  Update the contents of existing Google Sheet{' '}
                  <strong>&ldquo;{modal.sheet.title}&rdquo;</strong>?
                </p>
                <p className="text-xs text-slate-600">
                  This will overwrite cells in the Quote Summary, Stage Budgets, and Material
                  Benchmarks tabs with your current Quote Studio estimate (
                  <strong className="font-mono-nums">{fmtKsh(estimate.grandTotalKsh)}</strong>).
                </p>
                <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setModal(null)}
                    className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setModal(null);
                      void handleExportGoogleSheet();
                    }}
                    className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100"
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
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    Confirm Update
                  </button>
                </div>
              </div>
            )}

            {modal.type === 'walkthrough' && (
              <div className="space-y-4">
                <div className="aspect-video overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
                  <img
                    src={WALKTHROUGH_SCENES[walkthroughStep].image}
                    alt={WALKTHROUGH_SCENES[walkthroughStep].title}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="space-y-1">
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-700">
                    {WALKTHROUGH_SCENES[walkthroughStep].step}
                  </div>
                  <div className="text-sm font-bold text-slate-900">
                    {WALKTHROUGH_SCENES[walkthroughStep].title}
                  </div>
                  <p className="text-xs text-slate-600">
                    {WALKTHROUGH_SCENES[walkthroughStep].caption}
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {WALKTHROUGH_SCENES.map((s, idx) => (
                    <button
                      key={s.step}
                      type="button"
                      onClick={() => setWalkthroughStep(idx)}
                      className={`rounded-lg px-2 py-1.5 text-[11px] font-bold transition ${
                        idx === walkthroughStep
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      Scene {idx + 1}
                    </button>
                  ))}
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                  Ready for your custom video upload later—this 16:9 preview displays your Kenyan
                  site walkthrough until replaced.
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setModal(null);
                    navigate('quote');
                  }}
                  className="w-full rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-700"
                >
                  Open Quote Studio Now →
                </button>
              </div>
            )}

            {modal.type === 'faq' && (
              <div className="space-y-3 text-xs text-slate-700 leading-relaxed">
                <div className="flex items-start gap-2">
                  <HelpCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-slate-900">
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
                  <FileSpreadsheet className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-slate-900">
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
                  <FileText className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-slate-900">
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
                  <Shield className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-slate-900">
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
              <div className="space-y-3 text-xs text-slate-700 leading-relaxed">
                <p>
                  BuildSmart Kenya complies with the <strong>Kenya Data Protection Act (2019)</strong>
                  . Your saved building projects, floor-plan specs, and purchase receipts are scoped
                  strictly to your signed-in account in Cloud Firestore and are never shared with
                  third parties.
                </p>
                <p>
                  Card preview details and M-Pesa phone numbers are processed solely to generate
                  verified receipts and are never stored in browser public storage. Contact{' '}
                  <span className="font-semibold text-amber-700">bldsmartkenya@gmail.com</span> for
                  data export or deletion requests.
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
