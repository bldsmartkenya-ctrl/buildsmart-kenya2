import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FileUp,
  FolderKanban,
  HelpCircle,
  Lock,
  LogOut,
  Menu,
  RotateCcw,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { BuilderChatbot } from './components/BuilderChatbot';
import { FloorPlanUploader, type FloorPlanExtraction } from './components/FloorPlanUploader';
import { FundiQuoteChecker } from './components/FundiQuoteChecker';
import { HomeFaqSection } from './components/HomeFaqSection';
import type { BuilderChatContext } from '../functions/api/_chatPrompt';
import { MpesaCheckoutModal, type VerifiedPurchaseResult } from './components/MpesaCheckoutModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OwnerPortalModal } from './components/OwnerPortalModal';
import { PricingSection } from './components/PricingSection';
import { PromoVideoShowcase } from './components/PromoVideoShowcase';
import { PWAInstallButton } from './components/PWAInstallButton';
import { QsReviewModal } from './components/QsReviewModal';
import { RealUseCasesSection } from './components/RealUseCasesSection';
import { RecoverPurchaseCard, type RecoveredPurchaseRecord } from './components/RecoverPurchaseCard';
import { ToolkitsView } from './components/ToolkitsView';
import { TradeOptionalSpecs } from './components/TradeOptionalSpecs';
import { TradeSixWsGuide } from './components/TradeSixWsGuide';
import { WhatsAppQuoteActions } from './components/WhatsAppQuoteActions';
import { DiasporaPromoFloatingCard } from './components/DiasporaPromoFloatingCard';
import { PrivacyTermsPage } from './pages/PrivacyTermsPage';
import type { PricingPlanSelection } from './types/pricing';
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
  calculateRebalancedCashflow,
  getSmartValueEngineeringSwaps,
  isFullBuildMode,
} from './data/buildUpgrades';
import {
  compareFundiQuoteToBenchmarks,
  normalizeAiAuditToSummary,
  type AiQuoteAuditResponse,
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
  SOIL_CONFIGS,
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
  getTradeEditableRateRows,
  hasCustomTradeRates,
  rateKeyFor,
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
  saveContractorBrandingProfile,
  saveWorkspaceProject,
  signInWithGoogle,
  signOutUser,
  subscribePurchaseReceipts,
  subscribeSavedProjects,
  subscribeUserProfile,
  updateWorkspaceProjectFolder,
  type PurchaseReceiptDoc,
  type SavedProjectDoc,
  type UserProfileDoc,
} from './lib/firebase';
import { BRAND_CONFIG } from './config/brand';
import {
  getLiveFinishTierRate,
  getLiveTradeBaseRate,
  postAppsScriptLead,
  useLiveSheetRates,
} from './lib/appsScriptSync';
import {
  exportEstimateToGoogleSheet,
  exportFundiAuditToGoogleSheet,
  type GoogleSheetExportResult,
} from './lib/googleSheetsExport';
import {
  downloadFundiAuditPdf,
  downloadTotalEstimatePdf,
  downloadDetailedExpensesPdf,
  downloadPreliminaryPdf,
  type ContractorBranding,
} from './lib/pdfExport';
import { useOnlineStatus } from './lib/pwa';
import {
  trackQuoteCalculated,
  trackPdfDownloaded,
  trackCheckoutInitiated,
} from './lib/analytics';
import type { QuoteWhatsAppSummary } from './lib/whatsappShare';
import type { AiScanQuotaInfo } from './types/pricing';

type ModalKind =
  | null
  | { type: 'explainer'; key: ExplainerKey }
  | { type: 'sample-pdf' }
  | { type: 'toolkit-tabs'; kit: 'tracker' | 'calculator' }
  | { type: 'confirm-sheet-update'; sheet: GoogleSheetExportResult }
  | { type: 'walkthrough' }
  | { type: 'faq' }
  | { type: 'privacy' }
  | { type: 'about' }
  | { type: 'role-picker'; sourceLabel?: string };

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

const PAGE_BACKDROP_GROUPS: ReadonlyArray<{
  id: string;
  src: string;
  views: ReadonlyArray<ViewId>;
  imgClassName: string;
}> = [
  {
    id: 'skyline',
    src: '/assets/aistudio/Building-a-Skyscraper_42260aab.jpg',
    views: ['home', 'quote'],
    imgClassName: 'object-cover object-center',
  },
  {
    id: 'twin-cranes',
    src: '/assets/aistudio/images__2__698ef966.jpg',
    views: ['trades', 'guides'],
    imgClassName: 'object-cover object-[50%_28%]',
  },
  {
    id: 'prefab-crane',
    src: '/assets/aistudio/images__1__813ad890.jpg',
    views: ['toolkits', 'partners', 'workspace', 'privacy'],
    imgClassName: 'object-cover object-[78%_68%] scale-[1.30] origin-bottom-right',
  },
];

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
  const [selectedRole, setSelectedRole] = useState<'homeowner' | 'fundi' | 'supplier' | null>(null);
  const [activeTool, setActiveTool] = useState<'estimator' | 'quote_audit'>('estimator');
  const [aiQuoteAudit, setAiQuoteAudit] = useState<AiQuoteAuditResponse | null>(null);
  const [quoteAuditLoading, setQuoteAuditLoading] = useState(false);
  const [quoteAuditError, setQuoteAuditError] = useState<string | null>(null);
  const [quoteAuditText, setQuoteAuditText] = useState('');
  const [quoteAuditFile, setQuoteAuditFile] = useState<{
    name: string;
    mimeType: string;
    base64: string;
  } | null>(null);
  const [copiedTipIndex, setCopiedTipIndex] = useState<number | null>(null);
  const [rawAuditResponse, setRawAuditResponse] = useState<FundiQuoteApiResponse | null>(null);
  const [aiExtracted, setAiExtracted] = useState<FloorPlanExtraction | null>(null);
  const [siteDetailsConfirmed, setSiteDetailsConfirmed] = useState(false);
  const [showCashflowPlan, setShowCashflowPlan] = useState(false);
  const [showStudioRates, setShowStudioRates] = useState(false);
  const [rateInputDrafts, setRateInputDrafts] = useState<Record<string, string>>({});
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
  const [localContractorProActive, setLocalContractorProActive] = useState(false);
  const [unlockedLocalProducts, setUnlockedLocalProducts] = useState<Set<ProductId>>(
    () => new Set()
  );
  const [sessionReceipts, setSessionReceipts] = useState<PurchaseReceiptDoc[]>([]);
  const [aiQuota, setAiQuota] = useState<AiScanQuotaInfo | null>(null);

  // Contractor / QS Pro branding & multi-client Workspace folders
  const [brandCompanyName, setBrandCompanyName] = useState('');
  const [brandCompanySubtitle, setBrandCompanySubtitle] = useState('');
  const [brandLogoDataUrl, setBrandLogoDataUrl] = useState('');
  const [savingBranding, setSavingBranding] = useState(false);
  const [quoteClientFolderInput, setQuoteClientFolderInput] = useState('');
  const [workspaceFolderFilter, setWorkspaceFolderFilter] = useState<string>('all');
  const [editingFolderProjectId, setEditingFolderProjectId] = useState<string | null>(null);
  const [editingFolderDraft, setEditingFolderDraft] = useState('');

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

  // Emails, phone & inputs
  const [checkoutEmail, setCheckoutEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');

  // Modals for AI Floor Plan, QS Review, Owner Portal & M-Pesa/Card Checkout
  const [aiUploaderOpen, setAiUploaderOpen] = useState(false);
  const [qsModalOpen, setQsModalOpen] = useState(false);
  const [ownerPortalOpen, setOwnerPortalOpen] = useState<boolean>(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const cleanPath = window.location.pathname.toLowerCase().replace(/\/+$/, '');
      return sp.get('owner') === '1' || cleanPath === '/owner';
    } catch {
      return false;
    }
  });
  const [promoBannerDismissed, setPromoBannerDismissed] = useState(false);
  const [pendingExportMode, setPendingExportMode] = useState<'quote' | 'audit'>('quote');
  const [checkoutState, setCheckoutState] = useState<{
    open: boolean;
    productId: ProductId;
    emailDefault: string;
    planSelection?: PricingPlanSelection | null;
    promoCodeDefault?: string;
  }>({
    open: false,
    productId: 'single-quote',
    emailDefault: '',
    planSelection: null,
    promoCodeDefault: undefined,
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

  const isOwnerAccount = Boolean(
    currentUser?.email &&
      ['bldsmartkenya@gmail.com', 'mainaterry29@gmail.com'].includes(
        currentUser.email.toLowerCase()
      )
  );
  const { liveRates } = useLiveSheetRates();

  const [appliedSwapsByTrade, setAppliedSwapsByTrade] = useState<Record<string, string[]>>({});
  const activeSwapScopeKey =
    quoteInput.mode === 'ai-floorplan-scan' || quoteInput.mode === 'space-builder'
      ? 'space-builder'
      : quoteInput.mode;
  const appliedSwaps = useMemo(
    () => appliedSwapsByTrade[activeSwapScopeKey] || [],
    [appliedSwapsByTrade, activeSwapScopeKey]
  );

  const estimate = useMemo(() => calculateEstimate(quoteInput, liveRates), [quoteInput, liveRates]);
  const fullBuildMode = isFullBuildMode(quoteInput.mode);
  const phaseCashflow = useMemo(
    () => calculate4PhaseCashflow(quoteInput, estimate),
    [quoteInput, estimate]
  );
  const rebalancedCashflow = useMemo(
    () =>
      calculateRebalancedCashflow({
        input: quoteInput,
        estimate,
        appliedSwaps,
        liveRates,
      }),
    [quoteInput, estimate, appliedSwaps, liveRates]
  );
  const smartSwaps = useMemo(
    () => getSmartValueEngineeringSwaps(quoteInput, estimate, phaseCashflow, liveRates),
    [quoteInput, estimate, phaseCashflow, liveRates]
  );
  const hasActiveSwaps = rebalancedCashflow.appliedSwapNotes.length > 0;
  const displayGrandTotalKsh = hasActiveSwaps
    ? rebalancedCashflow.rebalancedGrandTotalKsh
    : estimate.grandTotalKsh;
  const displaySubstructureKsh = hasActiveSwaps
    ? rebalancedCashflow.rebalancedSubstructureKsh
    : estimate.substructureKsh;
  const displaySuperstructureKsh = hasActiveSwaps
    ? rebalancedCashflow.rebalancedSuperstructureKsh
    : estimate.superstructureKsh;
  const displayMepKsh = !quoteInput.includeMep && estimate.isSpaceBuilder
    ? 0
    : hasActiveSwaps
    ? rebalancedCashflow.rebalancedMepKsh
    : estimate.mepKsh;
  const displayMaterialsKsh = hasActiveSwaps
    ? rebalancedCashflow.rebalancedMaterialsKsh
    : estimate.materialsKsh;
  const displayLabourKsh = hasActiveSwaps
    ? rebalancedCashflow.rebalancedLabourKsh
    : estimate.labourKsh;

  const auditSummary = useMemo(() => {
    if (aiQuoteAudit) {
      return normalizeAiAuditToSummary(aiQuoteAudit, estimate.county);
    }
    if (!rawAuditResponse) return null;
    return compareFundiQuoteToBenchmarks(rawAuditResponse, estimate.county);
  }, [aiQuoteAudit, rawAuditResponse, estimate.county]);

  const builderChatContext = useMemo<BuilderChatContext>(() => {
    const customActive =
      !estimate.isSpaceBuilder &&
      hasCustomTradeRates(
        quoteInput.mode,
        estimate.county.multiplier,
        quoteInput.tradeSpecs?.[quoteInput.mode],
        liveRates
      );
    const hasSheetRates = Boolean(liveRates && Object.keys(liveRates).length > 0);
    const rateSource: BuilderChatContext['rateSource'] = customActive
      ? 'custom-edited'
      : hasSheetRates
      ? 'sheet-synced'
      : 'calibrated-default';

    return {
      activeView: view,
      countyName: estimate.county.name,
      countyCode: estimate.county.code,
      countyMultiplier: estimate.county.multiplier,
      countyNote: estimate.county.note,
      mode: quoteInput.mode,
      tradeName: estimate.tradeName,
      areaLabel: estimate.areaLabel,
      houseType: quoteInput.houseType,
      bedrooms: quoteInput.bedrooms,
      bathrooms: quoteInput.bathrooms,
      livingSize: quoteInput.livingSize,
      finishTier: quoteInput.finishTier,
      roofType: quoteInput.roofType,
      soilCode: quoteInput.soilCode,
      includeMep: quoteInput.includeMep,
      materialsKsh: displayMaterialsKsh,
      labourKsh: displayLabourKsh,
      substructureKsh: displaySubstructureKsh,
      superstructureKsh: displaySuperstructureKsh,
      mepKsh: displayMepKsh,
      grandTotalKsh: displayGrandTotalKsh,
      appliedSpecLabels: estimate.appliedSpecLabels,
      rateSource,
    };
  }, [
    view,
    quoteInput,
    estimate,
    liveRates,
    displaySubstructureKsh,
    displaySuperstructureKsh,
    displayMepKsh,
    displayMaterialsKsh,
    displayLabourKsh,
    displayGrandTotalKsh,
  ]);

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

  const activeReceiptRef =
    userProfile?.bundleReceiptRef ||
    userProfile?.contractorProReceiptRef ||
    sessionReceipts[0]?.receiptRef ||
    allReceipts[0]?.receiptRef ||
    undefined;

  const priorSingleQuoteRef = useMemo(
    () => allReceipts.find((r) => r.productId === 'single-quote')?.receiptRef || '',
    [allReceipts]
  );

  const contractorProActive = useMemo(() => {
    if (isOwnerAccount || localContractorProActive) return true;
    if (
      userProfile?.contractorProExpiresAt &&
      new Date(userProfile.contractorProExpiresAt).getTime() > Date.now()
    ) {
      return true;
    }
    if (
      aiQuota?.planTier === 'contractor-pro' &&
      (!aiQuota.proExpiresAt || new Date(aiQuota.proExpiresAt).getTime() > Date.now())
    ) {
      return true;
    }
    return allReceipts.some((r) => r.productId === 'contractor-pro-30d');
  }, [isOwnerAccount, localContractorProActive, userProfile?.contractorProExpiresAt, aiQuota, allReceipts]);

  const bundleActive = Boolean(
    userProfile?.bundleActive ||
      localBundleActive ||
      contractorProActive ||
      isOwnerAccount ||
      allReceipts.some(
        (r) =>
          r.productId === 'builder-pass-30d' ||
          r.productId === 'builder-pass-upgrade' ||
          r.productId === 'contractor-pro-30d'
      )
  );

  const aiQuotaAccountKey = useMemo(() => {
    return (
      currentUser?.email ||
      checkoutEmail ||
      allReceipts[0]?.email ||
      activeReceiptRef ||
      ''
    )
      .trim()
      .toLowerCase();
  }, [currentUser?.email, checkoutEmail, allReceipts, activeReceiptRef]);

  const activePdfBranding = useMemo<ContractorBranding | undefined>(() => {
    if (!contractorProActive) return undefined;
    const companyName = (brandCompanyName || userProfile?.businessName || '').trim();
    if (!companyName) return undefined;
    return {
      companyName,
      companySubtitle: (brandCompanySubtitle || userProfile?.companySubtitle || '').trim() || undefined,
      logoDataUrl: (brandLogoDataUrl || userProfile?.companyLogoDataUrl || '').trim() || undefined,
    };
  }, [
    contractorProActive,
    brandCompanyName,
    brandCompanySubtitle,
    brandLogoDataUrl,
    userProfile?.businessName,
    userProfile?.companySubtitle,
    userProfile?.companyLogoDataUrl,
  ]);

  const currentQuoteRef = useMemo(() => {
    const scopeTag = estimate.isSpaceBuilder
      ? `BLD${quoteInput.bedrooms}`
      : quoteInput.mode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    const totalTail = String(Math.abs(Math.round(displayGrandTotalKsh)) % 10000).padStart(4, '0');
    return `BSK-${estimate.county.code}-${scopeTag}-${totalTail}`;
  }, [estimate.isSpaceBuilder, estimate.county.code, displayGrandTotalKsh, quoteInput.bedrooms, quoteInput.mode]);

  const quoteWhatsAppSummary = useMemo<QuoteWhatsAppSummary>(() => {
    const isPaid = Boolean(
      bundleActive || unlockedLocalProducts.has('single-quote')
    );
    const projectLabel = estimate.isSpaceBuilder
      ? `${quoteInput.bedrooms}-Bed ${
          quoteInput.houseType === 'maisonette'
            ? 'Maisonette'
            : quoteInput.houseType === 'bedsitter'
            ? 'Rental Block'
            : 'Bungalow'
        } (${estimate.areaLabel})`
      : `${estimate.tradeName} (${estimate.areaLabel})`;

    return {
      quoteReference: isPaid && activeReceiptRef ? activeReceiptRef : currentQuoteRef,
      projectOrTrade: projectLabel,
      countyName: estimate.county.name,
      finishTierLabel: estimate.isSpaceBuilder
        ? FINISH_TIER_MAP[quoteInput.finishTier].label
        : undefined,
      materialsTotalKsh: displayMaterialsKsh,
      labourTotalKsh: displayLabourKsh,
      grandTotalKsh: displayGrandTotalKsh,
      paymentStatus: isPaid ? 'Paid' : 'Estimate',
      appliedSwapsNotes: rebalancedCashflow.appliedSwapNotes,
    };
  }, [
    bundleActive,
    unlockedLocalProducts,
    activeReceiptRef,
    currentQuoteRef,
    estimate,
    quoteInput.bedrooms,
    quoteInput.houseType,
    quoteInput.finishTier,
    displayMaterialsKsh,
    displayLabourKsh,
    displayGrandTotalKsh,
    rebalancedCashflow.appliedSwapNotes,
  ]);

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
    let cancelled = false;
    let authSeq = 0;
    let unsubProfile: (() => void) | null = null;
    let unsubProjects: (() => void) | null = null;
    let unsubReceipts: (() => void) | null = null;

    const cleanupSubscriptions = () => {
      if (unsubProfile) unsubProfile();
      if (unsubProjects) unsubProjects();
      if (unsubReceipts) unsubReceipts();
      unsubProfile = null;
      unsubProjects = null;
      unsubReceipts = null;
    };

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      const seq = ++authSeq;
      setCurrentUser(user);
      setAuthLoading(false);
      cleanupSubscriptions();

      if (!user) {
        setUserProfile(null);
        setFirestoreReceipts([]);
        unsubProjects = subscribeSavedProjects(
          'guest',
          (projects) => setSavedProjects(projects),
          (err) => console.error('Guest workspace subscription error:', err)
        );
        return;
      }

      if (user.email) {
        setCheckoutEmail((prev) => prev || user.email || '');
      }

      try {
        await ensureUserProfile(user, 'Nairobi');
      } catch (err) {
        console.error(err);
      }

      if (cancelled || seq !== authSeq) {
        return;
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
      cancelled = true;
      unsubAuth();
      cleanupSubscriptions();
    };
  }, []);

  useEffect(() => {
    setSelectedCountyCode(quoteInput.countyCode);
  }, [quoteInput.countyCode]);

  // Hydrate Contractor PDF Branding from Firestore profile or localStorage
  useEffect(() => {
    const uidKey = currentUser?.uid || 'guest';
    let localBrand: { businessName?: string; companySubtitle?: string; companyLogoDataUrl?: string } = {};
    try {
      const raw = window.localStorage.getItem(`bsk_contractor_branding_${uidKey}`);
      if (raw) {
        localBrand = JSON.parse(raw);
      }
    } catch {
      // ignore storage errors
    }
    setBrandCompanyName(userProfile?.businessName || localBrand.businessName || '');
    setBrandCompanySubtitle(userProfile?.companySubtitle || localBrand.companySubtitle || '');
    setBrandLogoDataUrl(userProfile?.companyLogoDataUrl || localBrand.companyLogoDataUrl || '');
  }, [
    currentUser?.uid,
    userProfile?.businessName,
    userProfile?.companySubtitle,
    userProfile?.companyLogoDataUrl,
  ]);

  // Sync AI Floor-Plan scan quota with server/Edge KV
  useEffect(() => {
    if (!aiQuotaAccountKey && allReceipts.length === 0) {
      setAiQuota(null);
      return;
    }
    let active = true;
    const refs = allReceipts
      .map((r) => r.receiptRef)
      .filter(Boolean)
      .slice(0, 12)
      .join(',');
    const url = `/api/ai-quota?accountKey=${encodeURIComponent(aiQuotaAccountKey)}&refs=${encodeURIComponent(refs)}`;
    void fetch(url)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { quota?: AiScanQuotaInfo } | null) => {
        if (!active || !data?.quota) return;
        setAiQuota(data.quota);
      })
      .catch(() => {
        // ignore network errors when offline
      });
    return () => {
      active = false;
    };
  }, [aiQuotaAccountKey, allReceipts]);

  useEffect(() => {
    const onPopState = () => {
      setView(pathToViewId(window.location.pathname));
      try {
        const sp = new URLSearchParams(window.location.search);
        const cleanPath = window.location.pathname.toLowerCase().replace(/\/+$/, '');
        setOwnerPortalOpen(sp.get('owner') === '1' || cleanPath === '/owner');
      } catch {
        // ignore URL errors
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Track quote calculation conversion events in GTM (debounced)
  useEffect(() => {
    if (view === 'quote' || view === 'home') {
      const timer = setTimeout(() => {
        trackQuoteCalculated({
          county: estimate.county.name,
          mode: quoteInput.mode,
          grandTotalKsh: displayGrandTotalKsh,
          floorAreaSqm: estimate.sqm,
          substructureKsh: estimate.substructureKsh,
        });
      }, 750);
      return () => clearTimeout(timer);
    }
  }, [
    view,
    estimate.county.name,
    quoteInput.mode,
    displayGrandTotalKsh,
    estimate.sqm,
    estimate.substructureKsh,
  ]);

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
    setShowStudioRates(false);
    setRateInputDrafts({});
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
    setRateInputDrafts({});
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
      receiptRef: currentQuoteRef,
      isFreeTrial: true,
      customPhases: fullBuildMode ? rebalancedCashflow.phases : undefined,
      appliedSwapsSummary: rebalancedCashflow.appliedSwapNotes,
      rebalancedGrandTotalKsh: hasActiveSwaps ? displayGrandTotalKsh : undefined,
      rebalancedSubstructureKsh: hasActiveSwaps ? displaySubstructureKsh : undefined,
      rebalancedSuperstructureKsh: hasActiveSwaps ? displaySuperstructureKsh : undefined,
      rebalancedMepKsh: hasActiveSwaps ? displayMepKsh : undefined,
      rebalancedMaterialsKsh: hasActiveSwaps ? displayMaterialsKsh : undefined,
      rebalancedLabourKsh: hasActiveSwaps ? displayLabourKsh : undefined,
      branding: activePdfBranding,
    });
    void postAppsScriptLead({
      quoteNumber: currentQuoteRef,
      customerName: currentUser?.displayName || undefined,
      trade: estimate.tradeName,
      email: checkoutEmail || currentUser?.email || '',
      county: estimate.county.name,
      project: quoteWhatsAppSummary.projectOrTrade,
      finishTier: quoteWhatsAppSummary.finishTierLabel,
      areaLabel: estimate.areaLabel,
      partner: partnerRef || undefined,
      materialsTotal: displayMaterialsKsh,
      labourTotal: displayLabourKsh,
      grandTotal: displayGrandTotalKsh,
      paymentMethod: 'none',
      status: 'Estimate (Free PDF)',
      snapshot: {
        mode: quoteInput.mode,
        countyCode: quoteInput.countyCode,
        houseType: quoteInput.houseType,
        bedrooms: quoteInput.bedrooms,
        bathrooms: quoteInput.bathrooms,
        livingSize: quoteInput.livingSize,
        soilCode: quoteInput.soilCode,
        roofType: quoteInput.roofType,
        finishTier: quoteInput.finishTier,
        includeMep: quoteInput.includeMep,
        singleTradeQty: quoteInput.singleTradeQty,
        overrideSqm: quoteInput.overrideSqm,
        areaLabel: estimate.areaLabel,
      },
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
    trackPdfDownloaded({
      variant: 'total_estimate_summary',
      mode: quoteInput.mode,
      county: estimate.county.name,
      partnerRef,
    });
    showToast('Free preliminary PDF downloaded.');
  };

  const handleDownloadTotalEstimatePdf = (receiptRef?: string) => {
    downloadTotalEstimatePdf({
      input: quoteInput,
      estimate,
      receiptRef: receiptRef || userProfile?.bundleReceiptRef || 'BSK-BUNDLE',
      customPhases: fullBuildMode ? rebalancedCashflow.phases : undefined,
      appliedSwapsSummary: rebalancedCashflow.appliedSwapNotes,
      rebalancedGrandTotalKsh: hasActiveSwaps ? displayGrandTotalKsh : undefined,
      rebalancedSubstructureKsh: hasActiveSwaps ? displaySubstructureKsh : undefined,
      rebalancedSuperstructureKsh: hasActiveSwaps ? displaySuperstructureKsh : undefined,
      rebalancedMepKsh: hasActiveSwaps ? displayMepKsh : undefined,
      rebalancedMaterialsKsh: hasActiveSwaps ? displayMaterialsKsh : undefined,
      rebalancedLabourKsh: hasActiveSwaps ? displayLabourKsh : undefined,
      branding: activePdfBranding,
    });
    trackPdfDownloaded({
      variant: 'total_estimate_summary',
      mode: quoteInput.mode,
      county: estimate.county.name,
      partnerRef,
    });
    showToast('Total Estimate Summary PDF downloaded.');
  };

  const handleDownloadQuotePdf = (receiptRef?: string) => {
    handleDownloadTotalEstimatePdf(receiptRef);
  };

  const handleDownloadDetailedExpensesPdf = () => {
    downloadDetailedExpensesPdf({
      input: quoteInput,
      estimate,
      receiptRef: userProfile?.bundleReceiptRef || 'BSK-BUNDLE',
      appliedSwapsSummary: rebalancedCashflow.appliedSwapNotes,
      rebalancedGrandTotalKsh: hasActiveSwaps ? displayGrandTotalKsh : undefined,
      rebalancedSubstructureKsh: hasActiveSwaps ? displaySubstructureKsh : undefined,
      rebalancedSuperstructureKsh: hasActiveSwaps ? displaySuperstructureKsh : undefined,
      rebalancedMepKsh: hasActiveSwaps ? displayMepKsh : undefined,
      rebalancedMaterialsKsh: hasActiveSwaps ? displayMaterialsKsh : undefined,
      rebalancedLabourKsh: hasActiveSwaps ? displayLabourKsh : undefined,
      branding: activePdfBranding,
    });
    trackPdfDownloaded({
      variant: 'detailed_expenses_boq',
      mode: quoteInput.mode,
      county: estimate.county.name,
      partnerRef,
    });
    showToast('Detailed Expenses BOQ PDF downloaded.');
  };

  const handleDownloadXlsx = async (kit: 'trade-material-calc' | 'home-builder-tracker') => {
    setExcelDownloading(kit);
    try {
      if (kit === 'trade-material-calc') {
        await downloadTradeMaterialCalculatorXlsx();
        showToast('6-in-1 Trade Calculator (.xlsx) downloaded.');
      } else {
        await downloadHomeBuilderTrackerXlsx(displayGrandTotalKsh);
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
        overrides: hasActiveSwaps
          ? {
              phases: rebalancedCashflow.phases,
              substructureKsh: displaySubstructureKsh,
              superstructureKsh: displaySuperstructureKsh,
              mepKsh: displayMepKsh,
              materialsKsh: displayMaterialsKsh,
              labourKsh: displayLabourKsh,
            }
          : undefined,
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
              quota: data.quota,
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
    allowBlankEmail = false,
    planSelection: PricingPlanSelection | null = null,
    promoCode?: string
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
      planSelection,
      promoCodeDefault: promoCode,
    });
    const resolvedAmount =
      promoCode?.trim().toUpperCase() === 'KDHC20' && productId === 'builder-pass-30d'
        ? 999
        : planSelection?.amount ||
          (productId === 'single-quote'
            ? 350
            : productId === 'builder-pass-30d'
            ? 1550
            : productId === 'contractor-pro-30d'
            ? 3500
            : 500);
    trackCheckoutInitiated({
      productId,
      amount: resolvedAmount,
      currency: planSelection?.currency || 'KES',
      planLabel: planSelection?.label,
      partnerRef,
    });
  };

  const handleScrollToPricing = () => {
    setMobileMenuOpen(false);
    const scrollToPricingSection = () => {
      document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    if (view !== 'home') {
      navigate('home');
      window.setTimeout(scrollToPricingSection, 120);
    } else {
      scrollToPricingSection();
    }
  };

  const handleSelectPricingPlan = (selection: PricingPlanSelection) => {
    openCheckout(
      selection.productId || 'single-quote',
      checkoutEmail,
      true,
      selection
    );
  };

  const handleChooseRoleForTrades = (role: 'homeowner' | 'fundi' | 'supplier') => {
    setSelectedRole(role);
    setModal(null);
    navigate('trades');
    const roleLabel =
      role === 'homeowner'
        ? 'Homeowner & Diaspora'
        : role === 'fundi'
        ? 'Fundi & Contractor'
        : 'Hardware Vendor & Supplier';
    showToast(`Selected ${roleLabel} — pick any of the 12 Kenyan trades below.`);
  };

  const handlePurchaseComplete = async (receipt: VerifiedPurchaseResult) => {
    const unlocksAllTools =
      receipt.productId === 'builder-pass-30d' ||
      receipt.productId === 'builder-pass-upgrade' ||
      receipt.productId === 'contractor-pro-30d';

    setUnlockedLocalProducts((prev) => {
      const next = new Set(prev);
      next.add(receipt.productId);
      if (unlocksAllTools) {
        next.add('single-quote');
        next.add('trade-material-calc');
        next.add('home-builder-tracker');
      }
      return next;
    });

    if (unlocksAllTools) {
      setLocalBundleActive(true);
    }
    if (receipt.productId === 'contractor-pro-30d') {
      setLocalContractorProActive(true);
    }

    if (receipt.quota) {
      setAiQuota(receipt.quota);
    }

    if (receipt.phone) {
      setClientPhone(receipt.phone);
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

    // Forward verified order/lead to Firestore leads & Google Sheet webhook
    void postAppsScriptLead({
      quoteNumber: receipt.receiptRef,
      receiptRef: receipt.receiptRef,
      customerName: receipt.customerName || currentUser?.displayName || undefined,
      trade: receipt.productTitle,
      email: receipt.email,
      phone: receipt.phone,
      county: estimate.county.name,
      project: quoteWhatsAppSummary.projectOrTrade,
      finishTier: quoteWhatsAppSummary.finishTierLabel,
      areaLabel: estimate.areaLabel,
      partner: partnerRef || undefined,
      materialsTotal: displayMaterialsKsh,
      labourTotal: displayLabourKsh,
      grandTotal: displayGrandTotalKsh > 0 ? displayGrandTotalKsh : receipt.amountKsh,
      paidAmountKsh: receipt.amountKsh,
      paymentMethod: receipt.paymentMethod,
      productId: receipt.productId,
      status: `Paid (${receipt.paymentMethod.toUpperCase()})`,
      snapshot: {
        mode: quoteInput.mode,
        countyCode: quoteInput.countyCode,
        houseType: quoteInput.houseType,
        bedrooms: quoteInput.bedrooms,
        bathrooms: quoteInput.bathrooms,
        livingSize: quoteInput.livingSize,
        soilCode: quoteInput.soilCode,
        roofType: quoteInput.roofType,
        finishTier: quoteInput.finishTier,
        includeMep: quoteInput.includeMep,
        singleTradeQty: quoteInput.singleTradeQty,
        overrideSqm: quoteInput.overrideSqm,
        areaLabel: estimate.areaLabel,
      },
    });

    // Immediate file release or pass confirmation
    if (receipt.productId === 'single-quote') {
      if (pendingExportMode === 'audit' && auditSummary) {
        downloadFundiAuditPdf({
          audit: auditSummary,
          receiptRef: receipt.receiptRef,
          branding: activePdfBranding,
        });
        showToast('Verified Fundi Quote Audit PDF downloaded.');
        setPendingExportMode('quote');
      } else {
        handleDownloadTotalEstimatePdf(receipt.receiptRef);
      }
    } else if (receipt.productId === 'trade-material-calc') {
      await handleDownloadXlsx('trade-material-calc');
    } else if (receipt.productId === 'home-builder-tracker') {
      await handleDownloadXlsx('home-builder-tracker');
    } else if (
      receipt.productId === 'builder-pass-30d' ||
      receipt.productId === 'builder-pass-upgrade'
    ) {
      showToast(
        `All-Access Homeowner Pass Active (${receipt.receiptRef})! Unlimited PDFs, Excel sheets & 20 AI scans unlocked.`
      );
    } else if (receipt.productId === 'contractor-pro-30d') {
      showToast(
        `Contractor / QS Pro Active (${receipt.receiptRef})! Custom PDF branding, client folders & 100 AI scans unlocked.`
      );
    } else if (receipt.productId === 'ai-scan-topup-20') {
      showToast('+20 AI Floor-Plan Scans credited! Upload your floor plan anytime.');
    }
  };

  const handleExportAuditPdf = () => {
    if (!auditSummary) return;
    if (bundleActive || unlockedLocalProducts.has('single-quote')) {
      downloadFundiAuditPdf({
        audit: auditSummary,
        receiptRef: userProfile?.bundleReceiptRef || 'BSK-BUNDLE',
        branding: activePdfBranding,
      });
      showToast('Fundi Quote Audit PDF downloaded.');
      return;
    }
    if (!freeUsed) {
      downloadFundiAuditPdf({
        audit: auditSummary,
        isFreeTrial: true,
        branding: activePdfBranding,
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

  const handleToggleSwap = (swapId: string) => {
    const scopeKey = activeSwapScopeKey;
    const currentList = appliedSwapsByTrade[scopeKey] || [];
    const exists = currentList.includes(swapId);
    const swap = smartSwaps.find((s) => s.id === swapId);
    setAppliedSwapsByTrade((prev) => {
      const list = prev[scopeKey] || [];
      const nextList = list.includes(swapId)
        ? list.filter((id) => id !== swapId)
        : [...list, swapId];
      return {
        ...prev,
        [scopeKey]: nextList,
      };
    });
    if (exists) {
      showToast(`Removed swap: ${swap?.title || swapId}`);
    } else {
      showToast(`Applied swap: ${swap?.title || swapId} (${swap?.impactLabel || ''})`);
    }
  };

  const handleResetAllSwaps = () => {
    const scopeKey = activeSwapScopeKey;
    setAppliedSwapsByTrade((prev) => {
      if (!(scopeKey in prev) || prev[scopeKey].length === 0) return prev;
      return {
        ...prev,
        [scopeKey]: [],
      };
    });
    showToast('Reset all value-engineering swaps to baseline.');
  };

  const handleSaveProject = async () => {
    const effectiveUid = currentUser?.uid || 'guest';
    setSavingProject(true);
    try {
      const soilLabel = SOIL_MAP[quoteInput.soilCode].label;
      const title = estimate.isSpaceBuilder
        ? `${estimate.county.name} ${quoteInput.bedrooms}-Bed ${
            quoteInput.houseType === 'maisonette'
              ? 'Maisonette'
              : quoteInput.houseType === 'bedsitter'
              ? 'Rental Block'
              : 'Bungalow'
          } (${soilLabel})`
        : `${estimate.county.name} · ${estimate.tradeName}`;

      const result = await saveWorkspaceProject(effectiveUid, {
        title,
        clientFolder: quoteClientFolderInput.trim() || undefined,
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
        substructureKsh: displaySubstructureKsh,
        superstructureKsh: displaySuperstructureKsh,
        mepKsh: displayMepKsh,
        grandTotalKsh: displayGrandTotalKsh,
        tradeSpecs:
          !estimate.isSpaceBuilder ? quoteInput.tradeSpecs?.[quoteInput.mode] : undefined,
        appliedSpecLabels:
          estimate.appliedSpecLabels.length > 0 ? estimate.appliedSpecLabels : undefined,
        appliedSwaps: appliedSwaps.length > 0 ? appliedSwaps : undefined,
        partnerRef: partnerRef || undefined,
        quoteNumber: currentQuoteRef,
        customerName: currentUser?.displayName || undefined,
        customerEmail: currentUser?.email || checkoutEmail || undefined,
        materialsKsh: displayMaterialsKsh,
        labourKsh: displayLabourKsh,
        status: bundleActive
          ? 'Paid (Bundle)'
          : unlockedLocalProducts.has('single-quote')
          ? 'Paid'
          : 'Estimate',
        receiptRef: activeReceiptRef,
      });

      if (result.syncedToCloud) {
        showToast('Saved to Cloud Workspace.');
      } else if (currentUser) {
        showToast('Saved locally in Workspace (cloud rules/connection unavailable).');
      } else {
        showToast('Saved locally in Workspace. Sign in with Google anytime to sync to cloud.');
      }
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
      await deleteWorkspaceProject(projectId, currentUser?.uid || 'guest');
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
    const targetMode = proj.mode || 'space-builder';
    const targetScopeKey =
      targetMode === 'ai-floorplan-scan' || targetMode === 'space-builder'
        ? 'space-builder'
        : targetMode;

    setQuoteInput((prev) => ({
      mode: targetMode,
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
        proj.mode && proj.mode !== 'space-builder' && proj.mode !== 'ai-floorplan-scan' && proj.tradeSpecs
          ? { ...(prev.tradeSpecs || {}), [proj.mode]: proj.tradeSpecs }
          : prev.tradeSpecs,
    }));
    setAppliedSwapsByTrade((prev) => ({
      ...prev,
      [targetScopeKey]: Array.isArray(proj.appliedSwaps) ? proj.appliedSwaps : [],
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
    setActiveTool('estimator');
    setQuoteInput((prev) => ({
      ...prev,
      mode: 'ai-floorplan-scan',
      houseType: specs.houseType,
      bedrooms: specs.bedrooms,
      bathrooms: specs.bathrooms,
      livingSize: specs.livingSize,
      roofType: specs.roofType,
      finishTier: specs.finishTier,
      overrideSqm: specs.estimatedAreaSqm,
    }));
    showToast(
      `Floor Plan applied (${specs.confidence} confidence): ${specs.bedrooms}-Bed ${specs.houseType} (~${specs.estimatedAreaSqm} m²). Confirm missing site details.`
    );
  };

  const handleAuditFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setQuoteAuditError(null);
    if (file.size > 5 * 1024 * 1024) {
      setQuoteAuditError('Quotation file exceeds 5 MB limit. Upload a smaller PNG, JPG, WEBP, or PDF.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setQuoteAuditFile({
        name: file.name,
        mimeType: file.type || 'image/png',
        base64: String(reader.result || ''),
      });
    };
    reader.readAsDataURL(file);
  };

  const handleRunAiQuoteAudit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!isOnline) {
      setQuoteAuditError('Online connection required for quote check / scan.');
      return;
    }
    if (!quoteAuditText.trim() && !quoteAuditFile) {
      setQuoteAuditError('Paste a WhatsApp quote list or attach a photo/PDF of your fundi/hardware quote.');
      return;
    }

    setQuoteAuditError(null);
    setQuoteAuditLoading(true);
    try {
      const resp = await fetch('/api/check-fundi-quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quoteText: quoteAuditText.trim() || undefined,
          fileDataBase64: quoteAuditFile?.base64,
          mimeType: quoteAuditFile?.mimeType,
          fileName: quoteAuditFile?.name,
          countyName: estimate.county.name,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data?.error || 'Could not audit quote. Check network or try sample quote.');
      }
      setAiQuoteAudit(data as AiQuoteAuditResponse);
      showToast(`Quote audit complete: ${data.verdict}`);
    } catch (err) {
      setQuoteAuditError(
        err instanceof Error ? err.message : 'Unable to audit this quote right now. Try again.'
      );
    } finally {
      setQuoteAuditLoading(false);
    }
  };

  const handleCopyActionTip = (tip: string, index: number) => {
    navigator.clipboard.writeText(tip);
    setCopiedTipIndex(index);
    setTimeout(() => setCopiedTipIndex(null), 2500);
    showToast('Negotiation tip copied to clipboard!');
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
    const isAllAccessId = (pid: ProductId) =>
      pid === 'builder-pass-30d' ||
      pid === 'builder-pass-upgrade' ||
      pid === 'contractor-pro-30d';

    setUnlockedLocalProducts((prev) => {
      const next = new Set(prev);
      for (const rec of records) {
        next.add(rec.productId);
        if (isAllAccessId(rec.productId)) {
          next.add('single-quote');
          next.add('trade-material-calc');
          next.add('home-builder-tracker');
        }
      }
      return next;
    });
    if (records.some((r) => isAllAccessId(r.productId))) {
      setLocalBundleActive(true);
    }
    if (records.some((r) => r.productId === 'contractor-pro-30d')) {
      setLocalContractorProActive(true);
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

  const hasSingleQuoteAccess =
    bundleActive ||
    unlockedLocalProducts.has('single-quote') ||
    allReceipts.some((r) => r.productId === 'single-quote');
  const hasCalculatorAccess =
    bundleActive ||
    unlockedLocalProducts.has('trade-material-calc') ||
    allReceipts.some((r) => r.productId === 'trade-material-calc');
  const hasTrackerAccess =
    bundleActive ||
    unlockedLocalProducts.has('home-builder-tracker') ||
    allReceipts.some((r) => r.productId === 'home-builder-tracker');

  const showTopDiasporaBanner = !bundleActive && !contractorProActive && !promoBannerDismissed;

  return (
    <div
      className={`relative isolate z-0 min-h-screen text-[#1C1917] ${
        showTopDiasporaBanner ? 'pt-[112px] sm:pt-[104px]' : 'pt-[64px]'
      } pb-32 md:pb-16`}
    >
      {/* Multi-Page Construction Photo Backdrops + Warm Glare-Cutting Scrim */}
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-30 overflow-hidden bg-[#E8E0D2] pointer-events-none select-none"
      >
        {PAGE_BACKDROP_GROUPS.map((bg) => (
          <img
            key={bg.id}
            src={bg.src}
            alt=""
            aria-hidden="true"
            className={`absolute inset-0 h-full w-full transition-opacity duration-300 ${bg.imgClassName} ${
              bg.views.includes(view) ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ))}
      </div>
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-20 bg-gradient-to-b from-stone-950/20 via-amber-950/12 to-stone-950/30 pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-10 daylight-arch-grid pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-10 daylight-amber-glow pointer-events-none"
      />

      {/* Fixed Top Navigation Stack + Persistent Floating Pastel Bar */}
      <div className="fixed top-0 left-0 right-0 z-50">
        <header className="relative z-50 border-b border-[#D6CEC0] bg-[#F4EFE6]/95 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2.5">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="flex items-center gap-2.5 text-left"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F59E0B] text-sm font-extrabold text-[#1C1917] shadow-sm">
                BK
              </span>
              <span className="flex flex-col leading-tight">
                <span className="text-sm sm:text-base font-bold tracking-tight text-[#1C1917] font-display whitespace-nowrap">
                  BuildSmart Kenya
                </span>
                <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.12em] text-[#57534E] whitespace-nowrap">
                  CONSTRUCTION QUOTATIONS &amp; BOQs
                </span>
              </span>
            </button>

            <nav className="hidden items-center gap-6 md:flex">
              <button
                type="button"
                onClick={() => navigate('trades')}
                className={`whitespace-nowrap shrink-0 text-sm font-medium transition ${
                  view === 'trades'
                    ? 'text-[#1C1917] font-semibold underline underline-offset-4'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                Trades
              </button>
              <button
                type="button"
                onClick={() => navigate('toolkits')}
                className={`whitespace-nowrap shrink-0 text-sm font-medium transition ${
                  view === 'toolkits'
                    ? 'text-[#1C1917] font-semibold underline underline-offset-4'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                Toolkits
              </button>
              <button
                type="button"
                onClick={handleScrollToPricing}
                className="whitespace-nowrap shrink-0 text-sm font-medium text-[#57534E] transition hover:text-[#1C1917]"
              >
                Pricing
              </button>
              <button
                type="button"
                onClick={() => navigate('partners')}
                className={`whitespace-nowrap shrink-0 text-sm font-medium transition ${
                  view === 'partners'
                    ? 'text-[#1C1917] font-semibold underline underline-offset-4'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                Partners
              </button>
              <button
                type="button"
                onClick={() => navigate('workspace')}
                className="whitespace-nowrap shrink-0 rounded-lg border border-[#D6CEC0] bg-[#EAE2D3] px-3.5 py-1.5 text-sm font-semibold text-[#1C1917] transition hover:bg-[#DFD5C3]"
              >
                Workspace{currentUser ? ' ✓' : ''}
              </button>
            </nav>

            <div className="flex items-center gap-2">
              {partnerRef && (
                <span className="text-[11px] font-semibold text-amber-900 bg-amber-500/15 border border-amber-700/25 rounded-md px-2 py-0.5 whitespace-nowrap">
                  Partner: {partnerRef}
                </span>
              )}
              {(import.meta.env.DEV ||
                (typeof window !== 'undefined' &&
                  (window.location.hostname === 'localhost' ||
                    window.location.hostname === '127.0.0.1' ||
                    window.location.hostname.endsWith('.run.app')))) && (
                <a
                  href="/garismart-kenya.html"
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1.5 text-xs font-bold text-white shadow-xs whitespace-nowrap transition"
                >
                  GariSmart →
                </a>
              )}
              <PWAInstallButton />
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#D6CEC0] bg-[#EAE2D3] px-3 py-1.5 text-xs font-semibold text-[#1C1917] md:hidden"
                aria-label="Toggle navigation menu"
              >
                <Menu className="h-3.5 w-3.5" />
                Menu
              </button>
            </div>
          </div>

          {mobileMenuOpen && (
            <div className="border-t border-[#D6CEC0] bg-[#F4EFE6]/98 px-4 py-3 md:hidden">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => navigate('trades')}
                  className="rounded-lg bg-[#EAE2D3] border border-[#D6CEC0] px-3 py-2 text-left text-sm font-medium text-[#1C1917]"
                >
                  Trades
                </button>
                <button
                  type="button"
                  onClick={() => navigate('toolkits')}
                  className="rounded-lg bg-[#EAE2D3] border border-[#D6CEC0] px-3 py-2 text-left text-sm font-medium text-[#1C1917]"
                >
                  Toolkits
                </button>
                <button
                  type="button"
                  onClick={handleScrollToPricing}
                  className="rounded-lg bg-[#EAE2D3] border border-[#D6CEC0] px-3 py-2 text-left text-sm font-medium text-[#1C1917]"
                >
                  Pricing
                </button>
                <button
                  type="button"
                  onClick={() => navigate('partners')}
                  className="rounded-lg bg-[#EAE2D3] border border-[#D6CEC0] px-3 py-2 text-left text-sm font-medium text-[#1C1917]"
                >
                  Partners
                </button>
                <button
                  type="button"
                  onClick={() => navigate('guides')}
                  className="col-span-2 rounded-lg bg-[#EAE2D3] border border-[#D6CEC0] px-3 py-2 text-left text-sm font-medium text-[#1C1917]"
                >
                  Builder Guides
                </button>
                <button
                  type="button"
                  onClick={() => navigate('workspace')}
                  className="col-span-2 rounded-lg bg-[#E3DAC9] border border-[#D6CEC0] px-3 py-2 text-left text-sm font-semibold text-[#1C1917]"
                >
                  Workspace{currentUser ? ' (Signed In)' : ''}
                </button>
                {typeof window !== 'undefined' &&
                  (window.location.hostname === 'localhost' ||
                    window.location.hostname === '127.0.0.1' ||
                    window.location.hostname.endsWith('.run.app')) && (
                    <a
                      href="/garismart-kenya.html"
                      className="col-span-2 rounded-lg bg-emerald-50 border border-emerald-300 px-3 py-2 text-left text-sm font-semibold text-emerald-900 hover:bg-emerald-100"
                    >
                      Preview GariSmart Kenya →
                    </a>
                  )}
              </div>
            </div>
          )}
        </header>

        {/* Persistent Top Diaspora Promo Banner (dismissible & hidden after pass unlock) */}
        {showTopDiasporaBanner && (
          <DiasporaPromoFloatingCard
            onOpenCheckout={(productId, promo) => {
              openCheckout(
                productId,
                checkoutEmail,
                true,
                {
                  planId: 'homeowner-pass',
                  productId,
                  currency: 'KES',
                  billingCycle: 'one-time',
                  amount: 1550,
                  displayAmount: 'KSh 1,550',
                  kshSettlementAmount: 1550,
                  label: 'All-Access Builder Pass (KDHC20 Promo)',
                  subLabel: 'Diaspora Homecoming Convention Special',
                },
                promo || 'KDHC20'
              );
            }}
            onDismiss={() => setPromoBannerDismissed(true)}
          />
        )}
      </div>

      {/* Toast Banner */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-4 right-4 sm:left-auto sm:right-4 top-40 sm:top-32 z-50 sm:max-w-sm rounded-xl bg-[#F4EFE6]/96 backdrop-blur-md px-4 py-3 text-sm font-medium text-[#1C1917] shadow-xl border border-[#D6CEC0] flex items-start justify-between gap-3"
        >
          <span className="break-words leading-snug">{toastMsg}</span>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            className="shrink-0 rounded-md p-0.5 text-[#57534E] hover:bg-[#EAE2D3] hover:text-[#1C1917] transition"
            aria-label="Dismiss notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* VIEW: HOME */}
      {view === 'home' && (
        <main className="mx-auto max-w-6xl px-4 py-5 space-y-6">
          {/* Stacked Centered Hero Section */}
          <section className="rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/96 backdrop-blur-md p-5 sm:p-7 shadow-lg space-y-5">
            <div className="mx-auto max-w-2xl text-center space-y-3">
              <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.12em] text-[#B45309]">
                KENYA&apos;S INSTANT CONSTRUCTION QUOTATION ENGINE
              </p>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-[#1C1917] leading-tight headline-balance">
                Instant Construction Quotations in 60 Seconds.
              </h1>
              <p className="mx-auto max-w-xl text-xs sm:text-sm text-[#57534E] leading-relaxed">
                Scan any architectural floor plan, check a fundi quote against 2026 county rates, or
                launch Quote Studio across all 12 Kenyan trades—your first quote PDF is free.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setModal({ type: 'role-picker', sourceLabel: 'Create Quotation' })}
                  className="rounded-xl bg-[#1C1917] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#F5F2EB] shadow-md transition hover:bg-[#33302E] whitespace-nowrap"
                >
                  Create Free Quotation →
                </button>
                <button
                  type="button"
                  onClick={() => setModal({ type: 'sample-pdf' })}
                  className="rounded-xl border border-[#1C1917]/35 bg-[#FAF7F2] px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#1C1917] transition hover:bg-[#EAE2D3] whitespace-nowrap"
                >
                  View 120 m² Sample PDF
                </button>
              </div>

              {!isOnline && (
                <div className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-amber-800">
                  <WifiOff className="h-3.5 w-3.5" />
                  <span>Online connection required for floor plan scan / quote check</span>
                </div>
              )}
            </div>

            {/* Centered Preview Card Below CTA Buttons (Video Ad Top, Live BoQ Below) */}
            <div className="mx-auto max-w-3xl rounded-xl border border-[#D6CEC0] bg-[#FAF7F2] p-4 sm:p-5 shadow-sm space-y-5">
              <PromoVideoShowcase />

              <div className="border-t border-[#E7E0D5] pt-4 space-y-3">
                <div className="space-y-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#B45309]">
                    Live BoQ Preview
                  </span>
                  <h2 className="text-base sm:text-lg font-bold text-[#1C1917] tracking-tight">
                    Building in Kenya?
                  </h2>
                  <p className="text-xs text-[#57534E] leading-relaxed">
                    Sample 120 m² 3-Bedroom Bungalow breakdown calibrated to 2026 Nairobi county
                    rates and red firm soil.
                  </p>
                </div>

                <div className="space-y-2 rounded-xl border border-[#E7E0D5] bg-[#FFFFFF] p-3 sm:p-3.5">
                  <div className="space-y-0.5">
                    <div className="flex items-center justify-between gap-2 text-xs sm:text-[13px] font-bold text-[#1C1917]">
                      <span>Materials (62%)</span>
                      <span className="font-mono-nums tabular-nums">KSh 4,035,456</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EFE9DF]">
                      <div className="h-full w-[62%] rounded-full bg-[#1C1917]" />
                    </div>
                    <p className="text-[11px] text-[#57534E]">
                      Cement, rebar steel, machine-cut stone, ballast, timber &amp; mabati sheets
                    </p>
                  </div>

                  <div className="space-y-0.5">
                    <div className="flex items-center justify-between gap-2 text-xs sm:text-[13px] font-bold text-[#1C1917]">
                      <span>Fundi Labour (25%)</span>
                      <span className="font-mono-nums tabular-nums">KSh 1,627,200</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EFE9DF]">
                      <div className="h-full w-[25%] rounded-full bg-[#F59E0B]" />
                    </div>
                    <p className="text-[11px] text-[#57534E]">
                      Skilled masons, carpenters, steel fixers, roofers &amp; site supervision
                    </p>
                  </div>

                  <div className="space-y-0.5">
                    <div className="flex items-center justify-between gap-2 text-xs sm:text-[13px] font-bold text-[#1C1917]">
                      <span>Other Costs — MEP &amp; Prelims (13%)</span>
                      <span className="font-mono-nums tabular-nums">KSh 846,144</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EFE9DF]">
                      <div className="h-full w-[13%] rounded-full bg-emerald-700" />
                    </div>
                    <p className="text-[11px] text-[#57534E]">
                      Electrical wiring, plumbing rough-in, site mobilization &amp; contingencies
                    </p>
                  </div>

                  <div className="border-t border-[#E7E0D5] pt-2 flex items-center justify-between gap-2">
                    <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#57534E]">
                      Estimated Total (120 m²)
                    </span>
                    <span className="text-base sm:text-lg font-bold text-[#B45309] font-mono-nums tabular-nums">
                      KSh 6,508,800
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 3-Card Role Path Selector */}
          <section className="space-y-3">
            <div className="rounded-xl bg-gradient-to-r from-stone-950/75 via-stone-950/50 to-transparent px-4 py-2">
              <h2 className="text-base sm:text-lg font-bold text-[#FAF7F2] tracking-tight [text-shadow:0_1px_4px_rgba(12,10,9,0.75)]">
                Who Are You? Choose Your Path
              </h2>
            </div>
            <div className="grid gap-3.5 md:grid-cols-3 items-stretch">
              <button
                type="button"
                onClick={() => {
                  setActiveTool('estimator');
                  navigate('quote');
                }}
                className="group flex flex-col h-full w-full text-left rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B] focus-visible:ring-offset-2"
              >
                <div className="mb-2 flex w-full items-center justify-between rounded-lg bg-emerald-800 border border-emerald-950/30 px-3.5 py-2 shadow-xs transition group-hover:bg-emerald-900">
                  <span className="text-sm sm:text-[15px] font-bold tracking-tight text-[#FAF7F2] leading-snug">
                    Homeowner &amp; Diaspora
                  </span>
                </div>
                <div className="flex flex-1 flex-col justify-between w-full rounded-xl border border-[#D6CEC0] bg-[#F4EFE6] p-4 shadow-xs transition group-hover:bg-[#F7F3EB] group-hover:border-[#C5BBA9]">
                  <div>
                    <div className="text-sm sm:text-base font-bold text-[#1C1917] leading-snug">
                      Plan &amp; Track Your Build
                    </div>
                    <p className="mt-1.5 text-xs sm:text-[13px] text-[#57534E] font-normal leading-relaxed">
                      Estimate rooms, county &amp; soil cost in 60 seconds, check fundi quotes, and
                      track M-Pesa site spend offline.
                    </p>
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-[#D6CEC0]/70 flex items-center justify-end">
                    <span className="text-xs font-bold text-amber-900 whitespace-nowrap group-hover:translate-x-0.5 transition">
                      Start Free →
                    </span>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigate('trades')}
                className="group flex flex-col h-full w-full text-left rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B] focus-visible:ring-offset-2"
              >
                <div className="mb-2 flex w-full items-center justify-between rounded-lg bg-[#F59E0B] border border-amber-700/40 px-3.5 py-2 shadow-xs transition group-hover:bg-[#D97706]">
                  <span className="text-sm sm:text-[15px] font-bold tracking-tight text-[#1C1917] leading-snug">
                    Fundi &amp; Contractor
                  </span>
                </div>
                <div className="flex flex-1 flex-col justify-between w-full rounded-xl border border-[#D6CEC0] bg-[#F4EFE6] p-4 shadow-xs transition group-hover:bg-[#F7F3EB] group-hover:border-[#C5BBA9]">
                  <div>
                    <div className="text-sm sm:text-base font-bold text-[#1C1917] leading-snug">
                      Quote Clients &amp; Count Materials
                    </div>
                    <p className="mt-1.5 text-xs sm:text-[13px] text-[#57534E] font-normal leading-relaxed">
                      Use all 12 trade calculators, the offline 6-in-1 Excel sheet, and your partner
                      referral link.
                    </p>
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-[#D6CEC0]/70 flex items-center justify-end">
                    <span className="text-xs font-bold text-amber-900 whitespace-nowrap group-hover:translate-x-0.5 transition">
                      Open Tools →
                    </span>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigate('partners')}
                className="group flex flex-col h-full w-full text-left rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B] focus-visible:ring-offset-2"
              >
                <div className="mb-2 flex w-full items-center justify-between rounded-lg bg-[#1C1917] border border-stone-950 px-3.5 py-2 shadow-xs transition group-hover:bg-stone-800">
                  <span className="text-sm sm:text-[15px] font-bold tracking-tight text-[#F4EFE6] leading-snug">
                    Hardware Vendor &amp; Supplier
                  </span>
                </div>
                <div className="flex flex-1 flex-col justify-between w-full rounded-xl border border-[#D6CEC0] bg-[#F4EFE6] p-4 shadow-xs transition group-hover:bg-[#F7F3EB] group-hover:border-[#C5BBA9]">
                  <div>
                    <div className="text-sm sm:text-base font-bold text-[#1C1917] leading-snug">
                      Turn Walk-In Quotes Into Sales
                    </div>
                    <p className="mt-1.5 text-xs sm:text-[13px] text-[#57534E] font-normal leading-relaxed">
                      Give builders a free 2026 cost &amp; material estimate link at your counter or on
                      WhatsApp.
                    </p>
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-[#D6CEC0]/70 flex items-center justify-end">
                    <span className="text-xs font-bold text-amber-900 whitespace-nowrap group-hover:translate-x-0.5 transition">
                      Partner Link →
                    </span>
                  </div>
                </div>
              </button>
            </div>
          </section>

          {/* Real Use Cases (5 Case Studies with Info & Simulated Messages) */}
          <RealUseCasesSection />

          {/* 3-Card Monetization Pricing Section */}
          <PricingSection
            onSelectPlan={handleSelectPricingPlan}
            freeUsed={freeUsed}
            hasSingleQuoteAccess={hasSingleQuoteAccess}
            bundleActive={bundleActive}
            contractorProActive={contractorProActive}
            aiQuota={aiQuota}
            onTryFreeQuote={() => navigate('quote', { trial: true })}
            onTriggerTopUp={() => openCheckout('ai-scan-topup-20', checkoutEmail, true)}
          />

          {/* Visible FAQ Accordion Above Footer */}
          <HomeFaqSection />
        </main>
      )}

      {/* VIEW: QUOTE STUDIO */}
      {view === 'quote' && (
        <section className="mx-auto max-w-6xl px-4 py-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/93 backdrop-blur-md p-5 shadow-md">
            <div className="space-y-1">
              <div className="text-xs font-bold uppercase tracking-wider text-amber-800">
                Homeowner, Diaspora &amp; Fundi Studio
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#1C1917]">Quote Studio</h1>
              <p className="text-xs sm:text-sm text-[#57534E]">
                Scan a floor plan, estimate by rooms or any of the 12 trades, or audit a fundi
                quote against 2026 county rates.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {bundleActive && (
                <span className="rounded-md bg-emerald-600/12 border border-emerald-700/25 px-3 py-1 text-xs font-bold text-emerald-800">
                  Builder Bundle Active
                </span>
              )}
              <button
                type="button"
                onClick={() => navigate('home')}
                className="rounded-xl border border-[#D6CEC0] bg-[#EAE2D3] px-3.5 py-2 text-xs font-semibold text-[#1C1917] transition hover:bg-[#DFD5C3]"
              >
                ← Home
              </button>
            </div>
          </div>

          {/* 6Ws Trade Guide: prominent directly under Quote Studio header */}
          <TradeSixWsGuide
            key={quoteInput.mode}
            tradeId={estimate.isSpaceBuilder ? 'form07' : quoteInput.mode}
            countyName={estimate.county.name}
            countyMultiplier={estimate.county.multiplier}
            liveRates={liveRates}
            defaultOpen={false}
          />

          {/* Primary Quote Studio Mode Switcher + Floor-Plan Entry below 6Ws (Grey background for clear visibility) */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#A1A1AA] bg-[#D4D4D8] p-4 shadow-md">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setActiveTool('estimator')}
                className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
                  activeTool === 'estimator'
                    ? 'bg-[#F59E0B] text-[#1C1917] shadow-sm hover:bg-[#D97706]'
                    : 'border border-[#71717A] bg-[#FFFFFF] text-[#18181B] hover:bg-[#F4F4F5]'
                }`}
              >
                Estimate a Build
              </button>
              <button
                type="button"
                onClick={() => setActiveTool('quote_audit')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition ${
                  activeTool === 'quote_audit'
                    ? 'bg-emerald-700 text-[#FAF7F2] shadow-sm hover:bg-emerald-800'
                    : 'bg-[#ECFDF5] border border-emerald-700/45 text-emerald-900 hover:bg-[#D1FAE5]'
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                Check a Fundi / Hardware Quote
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!isOnline && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-950">
                  <WifiOff className="h-3.5 w-3.5" />
                  Online connection required for floor plan scan / quote check
                </span>
              )}
              {aiQuota && aiQuota.totalGranted > 0 && (
                <span className="rounded-lg border border-[#A1A1AA] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-bold text-[#18181B] font-mono-nums tabular-nums whitespace-nowrap">
                  {aiQuota.remaining}/{aiQuota.totalGranted} AI Scans Left
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setActiveTool('estimator');
                  setAiUploaderOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-[#52525B] bg-[#FFFFFF] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#18181B] shadow-xs transition hover:bg-[#F4F4F5]"
              >
                <Sparkles className="h-4 w-4 text-amber-700" />
                Upload Floor Plan (PDF or WhatsApp Photo)
              </button>
            </div>
          </div>

          <div className="space-y-6">
            {activeTool === 'quote_audit' ? (
              <FundiQuoteChecker
                county={estimate.county}
                onCountyChange={(code) => setQuoteInput((prev) => ({ ...prev, countyCode: code }))}
                auditSummary={auditSummary}
                onAuditComplete={(raw) => {
                  setRawAuditResponse(raw);
                  setAiQuoteAudit(null);
                }}
                rawAuditResponse={rawAuditResponse}
                onExportAuditPdf={() => {
                  if (!auditSummary) return;
                  setPendingExportMode('audit');
                  if (!hasSingleQuoteAccess && freeUsed) {
                    openCheckout('single-quote', checkoutEmail, true);
                    return;
                  }
                  downloadFundiAuditPdf({
                    audit: auditSummary,
                    receiptRef: userProfile?.bundleReceiptRef || 'BSK-AUDIT',
                    isFreeTrial: !hasSingleQuoteAccess && !freeUsed,
                    branding: activePdfBranding,
                  });
                  if (!hasSingleQuoteAccess && !freeUsed) {
                    setFreeUsed(true);
                  }
                  showToast('Quote Audit PDF downloaded.');
                }}
                onExportAuditSheets={async () => {
                  if (!auditSummary) return;
                  setSheetExporting(true);
                  try {
                    const accessToken = await ensureGoogleSheetsAccessToken();
                    const exported = await exportFundiAuditToGoogleSheet({
                      accessToken,
                      audit: auditSummary,
                    });
                    setLastGoogleSheet(exported);
                    showToast(`Exported Quote Audit to Google Sheets: "${exported.title}"`);
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'Google Sheets export failed.');
                  } finally {
                    setSheetExporting(false);
                  }
                }}
                sheetExporting={sheetExporting}
                isPaidExport={hasSingleQuoteAccess}
                clientPhone={clientPhone}
                onRequirePayment={() => {
                  setPendingExportMode('audit');
                  openCheckout('single-quote', checkoutEmail, true);
                }}
              />
            ) : (
              <div className="space-y-6">

              {/* Full-Width Input Controls */}
              <div className="rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/95 backdrop-blur-md p-6 shadow-xl space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D6CEC0] pb-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Quote Studio Mode"
                      value={quoteInput.mode}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === 'space-builder' || val === 'ai-floorplan-scan') {
                          setQuoteInput((prev) => ({ ...prev, mode: val }));
                          if (val === 'space-builder') {
                            setAiExtracted(null);
                          }
                        } else {
                          setAiExtracted(null);
                          selectTradeMode(val);
                        }
                      }}
                      className="rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3 py-2 text-xs sm:text-sm font-semibold text-[#1C1917] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                    >
                      <option value="space-builder">Mode: No-Plan Space Builder</option>
                      <option value="ai-floorplan-scan">Mode: AI Floor Plan Scan</option>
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
                  </div>

                  {estimate.isSpaceBuilder && (
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="text-[#57534E] font-medium hidden sm:inline">Presets:</span>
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
                        className="rounded-lg border border-[#D6CEC0] bg-[#EAE2D3] px-2.5 py-1.5 font-semibold text-[#1C1917] transition hover:bg-[#DFD5C3]"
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
                        className="rounded-lg border border-[#D6CEC0] bg-[#EAE2D3] px-2.5 py-1.5 font-semibold text-[#1C1917] transition hover:bg-[#DFD5C3]"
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
                        className="rounded-lg border border-[#D6CEC0] bg-[#EAE2D3] px-2.5 py-1.5 font-semibold text-[#1C1917] transition hover:bg-[#DFD5C3]"
                      >
                        4-Bed
                      </button>
                    </div>
                  )}
                </div>

                {/* Transparent Detected Specs + Missing Site Details */}
                {aiExtracted && estimate.isSpaceBuilder && (
                  <div className="space-y-3">
                    <div className="rounded-xl border border-[#D6CEC0] bg-[#EAE2D3] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-amber-800 uppercase tracking-wider">
                            Detected Specs
                          </span>
                          <span
                            className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                              aiExtracted.confidence === 'High'
                                ? 'bg-emerald-600/12 border border-emerald-700/25 text-emerald-800'
                                : aiExtracted.confidence === 'Low'
                                ? 'bg-rose-600/10 border border-rose-700/25 text-rose-800'
                                : 'bg-amber-500/15 border border-amber-700/25 text-amber-900'
                            }`}
                          >
                            Confidence: {aiExtracted.confidence}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setAiExtracted(null);
                            setQuoteInput((prev) => ({ ...prev, mode: 'space-builder', overrideSqm: undefined }));
                          }}
                          className="text-[11px] font-semibold text-[#57534E] hover:text-[#1C1917]"
                        >
                          Dismiss
                        </button>
                      </div>

                      {aiExtracted.structuralNotes && (
                        <p className="text-[11px] text-[#57534E] leading-snug">
                          {aiExtracted.structuralNotes}
                        </p>
                      )}

                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                        <label className="block">
                          <span className="text-[11px] text-[#57534E]">House Type</span>
                          <select
                            value={quoteInput.houseType}
                            onChange={(e) =>
                              setQuoteInput((prev) => ({
                                ...prev,
                                houseType: e.target.value as HouseTypeId,
                              }))
                            }
                            className="mt-0.5 w-full rounded-lg border border-[#C8BFAF] bg-[#F4EFE6] px-2 py-1.5 text-xs text-[#1C1917] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                          >
                            <option value="bungalow">Bungalow</option>
                            <option value="maisonette">Maisonette</option>
                            <option value="bedsitter">Rental Block</option>
                          </select>
                        </label>

                        <label className="block">
                          <span className="text-[11px] text-[#57534E]">Floor Area (m²)</span>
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
                            className="mt-0.5 w-full rounded-lg border border-[#C8BFAF] bg-[#F4EFE6] px-2 py-1.5 text-xs text-[#1C1917] font-mono-nums focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                          />
                        </label>

                        <label className="block">
                          <span className="text-[11px] text-[#57534E]">Bedrooms</span>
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
                            className="mt-0.5 w-full rounded-lg border border-[#C8BFAF] bg-[#F4EFE6] px-2 py-1.5 text-xs text-[#1C1917] font-mono-nums focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                          />
                        </label>

                        <label className="block">
                          <span className="text-[11px] text-[#57534E]">Bathrooms</span>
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
                            className="mt-0.5 w-full rounded-lg border border-[#C8BFAF] bg-[#F4EFE6] px-2 py-1.5 text-xs text-[#1C1917] font-mono-nums focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                          />
                        </label>

                        <label className="block col-span-2 sm:col-span-1">
                          <span className="text-[11px] text-[#57534E]">Roof Style</span>
                          <select
                            value={quoteInput.roofType}
                            onChange={(e) => {
                              const newRoof = e.target.value as RoofTypeId;
                              setQuoteInput((prev) => ({
                                ...prev,
                                roofType: newRoof,
                              }));
                              setAiExtracted((prev) => (prev ? { ...prev, roofInferred: false } : null));
                            }}
                            className="mt-0.5 w-full rounded-lg border border-[#C8BFAF] bg-[#F4EFE6] px-2 py-1.5 text-xs text-[#1C1917] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                          >
                            {Object.entries(ROOF_MAP).map(([id, info]) => (
                              <option key={id} value={id}>
                                {info.label}
                              </option>
                            ))}
                          </select>
                          {aiExtracted?.roofInferred && (
                            <p className="mt-1 text-[11px] text-amber-800/80 font-medium">
                              Inferred from 2D plan — verify roof type
                            </p>
                          )}
                        </label>
                      </div>

                      {quoteInput.overrideSqm !== undefined && (
                        <div className="flex items-center justify-between text-[11px] text-[#57534E] pt-1">
                          <span>
                            Using custom AI/edited floor area:{' '}
                            <strong className="font-mono-nums text-amber-800">
                              {quoteInput.overrideSqm} m²
                            </strong>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setQuoteInput((prev) => ({ ...prev, overrideSqm: undefined }))
                            }
                            className="font-semibold text-amber-800 underline hover:text-amber-900"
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
                          ? 'border-emerald-700/25 bg-emerald-600/10'
                          : 'border-[#D6CEC0] bg-[#EAE2D3]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-[#1C1917]">
                            Missing Site Details — Confirm Before Locking Quote
                          </div>
                          <p className="text-[11px] text-[#57534E]">
                            Drawings cannot show plot location, soil bearing type, finish level, or
                            MEP scope.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSiteDetailsConfirmed((v) => !v)}
                          className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                            siteDetailsConfirmed
                              ? 'bg-emerald-700 text-[#FAF7F2]'
                              : 'bg-[#F59E0B] text-[#1C1917] hover:bg-[#D97706]'
                          }`}
                        >
                          {siteDetailsConfirmed
                            ? 'Site Details Confirmed ✓'
                            : 'Confirm Site Details'}
                        </button>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                        <div className="rounded-lg border border-[#D6CEC0] bg-[#F4EFE6] px-2.5 py-1.5">
                          <span className="block text-[#78716C]">County Zone</span>
                          <strong className="text-[#1C1917]">{estimate.county.name}</strong>
                        </div>
                        <div className="rounded-lg border border-[#D6CEC0] bg-[#F4EFE6] px-2.5 py-1.5">
                          <span className="block text-[#78716C]">Soil Condition</span>
                          <strong className="text-[#1C1917]">
                            {SOIL_MAP[quoteInput.soilCode].label}
                          </strong>
                        </div>
                        <div className="rounded-lg border border-[#D6CEC0] bg-[#F4EFE6] px-2.5 py-1.5">
                          <span className="block text-[#78716C]">Finish Tier</span>
                          <strong className="text-[#1C1917]">
                            {FINISH_TIER_MAP[quoteInput.finishTier].label}
                          </strong>
                        </div>
                        <div className="rounded-lg border border-[#D6CEC0] bg-[#F4EFE6] px-2.5 py-1.5">
                          <span className="block text-[#78716C]">13% MEP</span>
                          <strong className="text-[#1C1917]">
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
                        <label className="block text-sm font-bold text-[#1C1917] mb-1.5">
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
                          className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                        >
                          <option value="bungalow">Bungalow (Single Storey)</option>
                          <option value="maisonette">Maisonette (2 Storeys)</option>
                          <option value="bedsitter">Rental / Bedsitter Block</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-[#1C1917] mb-1.5">
                          County / Delivery Zone
                        </label>
                        <select
                          value={quoteInput.countyCode}
                          onChange={(e) =>
                            setQuoteInput((prev) => ({ ...prev, countyCode: e.target.value }))
                          }
                          className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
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
                        <label className="block text-sm font-bold text-[#1C1917] mb-1.5">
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
                          className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3.5 py-2.5 text-sm text-[#1C1917] font-mono-nums focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-[#1C1917] mb-1.5">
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
                          className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3.5 py-2.5 text-sm text-[#1C1917] font-mono-nums focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-[#1C1917] mb-1.5">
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
                          className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3 py-2 text-sm text-[#1C1917] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                        >
                          <option value="compact">Compact</option>
                          <option value="standard">Standard</option>
                          <option value="spacious">Spacious</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label className="block text-sm font-bold text-[#1C1917] mb-1.5">
                          Ground / Soil Condition{' '}
                          <button
                            type="button"
                            onClick={() => setModal({ type: 'explainer', key: 'soil' })}
                            className="ml-1 text-xs font-bold text-amber-900 underline"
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
                          className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                        >
                          <option value="red-firm">Red / Firm Soil (1.00×)</option>
                          <option value="black-cotton">Black Cotton Soil (+28% Substructure)</option>
                          <option value="sloped-rocky">Sloped / Rocky (+18% Substructure)</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-sm font-bold text-[#1C1917] mb-1.5">
                          Roof Type{' '}
                          <button
                            type="button"
                            onClick={() => setModal({ type: 'explainer', key: 'roof' })}
                            className="ml-1 text-xs font-bold text-amber-900 underline"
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
                          className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                        >
                          {Object.entries(ROOF_MAP).map(([id, info]) => (
                            <option key={id} value={id}>
                              {info.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-sm font-bold text-[#1C1917] mb-1.5">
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
                          className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                        >
                          {Object.entries(FINISH_TIER_MAP).map(([id, info]) => {
                            const tierKey = id as FinishTierId;
                            const effectiveRate = getLiveFinishTierRate(
                              tierKey,
                              info.ratePerSqm,
                              liveRates
                            );
                            const tierTitle =
                              tierKey === 'economy'
                                ? 'Economy'
                                : tierKey === 'standard'
                                ? 'Standard'
                                : 'Premium';
                            return (
                              <option key={id} value={id}>
                                {tierTitle} (KSh {effectiveRate.toLocaleString('en-KE')}/m²)
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    </div>

                    <label className="flex items-center justify-between rounded-xl border border-[#D6CEC0] bg-[#EAE2D3] p-3.5 cursor-pointer">
                      <div>
                        <span className="block text-base font-bold text-[#1C1917]">
                          Include Plumbing &amp; Electrical (MEP)
                        </span>
                        <span className="block text-xs sm:text-sm text-[#44403C] font-medium">
                          Adds Kenya 13% allowance (7% Plumbing · 6% Electrical)
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        checked={quoteInput.includeMep}
                        onChange={(e) =>
                          setQuoteInput((prev) => ({ ...prev, includeMep: e.target.checked }))
                        }
                        className="h-5 w-5 accent-[#D97706]"
                      />
                    </label>
                  </div>
                ) : (
                  <div className="space-y-4 rounded-xl border border-[#D6CEC0] bg-[#EAE2D3] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-[#1C1917]">{estimate.tradeName}</h3>
                      <button
                        type="button"
                        onClick={() => navigate('trades')}
                        className="text-xs sm:text-sm font-bold text-amber-900 underline hover:text-amber-950"
                      >
                        ← All 12 Trades
                      </button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-sm font-bold text-[#1C1917] mb-1.5">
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
                          className="w-full rounded-xl border border-[#C8BFAF] bg-[#F4EFE6] px-3.5 py-2.5 text-sm text-[#1C1917] font-mono-nums focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-[#1C1917] mb-1.5">
                          County Multiplier
                        </label>
                        <select
                          value={quoteInput.countyCode}
                          onChange={(e) =>
                            setQuoteInput((prev) => ({ ...prev, countyCode: e.target.value }))
                          }
                          className="w-full rounded-xl border border-[#C8BFAF] bg-[#F4EFE6] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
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
                    />

                    {/* Unified Editable Material & Fundi Labour Rates Accordion */}
                    {(() => {
                      const activeTradeSpecs = quoteInput.tradeSpecs?.[quoteInput.mode];
                      const rateRows = getTradeEditableRateRows(
                        quoteInput.mode,
                        estimate.county.multiplier,
                        activeTradeSpecs,
                        liveRates
                      );
                      if (rateRows.length === 0) return null;

                      const customRateCount = rateRows.filter((r) => r.isCustom).length;
                      const customRatesActive = hasCustomTradeRates(
                        quoteInput.mode,
                        estimate.county.multiplier,
                        activeTradeSpecs,
                        liveRates
                      );
                      const materialRows = rateRows.filter((r) => r.category === 'material');
                      const labourRows = rateRows.filter((r) => r.category === 'labour');

                      const renderRateInput = (row: (typeof rateRows)[number]) => {
                        const draftKey = `${quoteInput.mode}:${row.id}`;
                        const displayVal =
                          draftKey in rateInputDrafts
                            ? rateInputDrafts[draftKey]
                            : String(row.value);
                        return (
                          <input
                            type="number"
                            min={1}
                            max={50000000}
                            aria-label={`${row.name} (${row.unit}) in KSh`}
                            value={displayVal}
                            onChange={(e) => {
                              const rawStr = e.target.value;
                              setRateInputDrafts((prev) => ({ ...prev, [draftKey]: rawStr }));
                              const parsed = Number(rawStr);
                              if (Number.isFinite(parsed) && parsed >= 1) {
                                handleTradeSpecChange(
                                  quoteInput.mode,
                                  rateKeyFor(row.id),
                                  Math.round(parsed)
                                );
                              }
                            }}
                            onBlur={() => {
                              setRateInputDrafts((prev) => {
                                if (!(draftKey in prev)) return prev;
                                const next = { ...prev };
                                delete next[draftKey];
                                return next;
                              });
                            }}
                            className={`w-24 rounded-lg border px-2 py-1 text-right text-xs font-bold text-[#1C1917] font-mono-nums tabular-nums focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none ${
                              row.isCustom
                                ? 'border-amber-600/50 bg-amber-100/70'
                                : 'border-[#C8BFAF] bg-[#EFE8DC]'
                            }`}
                          />
                        );
                      };

                      return (
                        <div className="rounded-xl border border-[#D6CEC0] bg-[#F4EFE6] overflow-hidden">
                          <button
                            type="button"
                            onClick={() => setShowStudioRates((prev) => !prev)}
                            aria-expanded={showStudioRates}
                            className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition hover:bg-[#EAE2D3]"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-semibold text-[#1C1917]">
                                  Material &amp; Labour Rates ({estimate.county.name})
                                </span>
                                {customRatesActive && (
                                  <span className="rounded bg-amber-500/15 border border-amber-700/25 px-1.5 py-0.5 text-[10px] font-bold text-amber-900 whitespace-nowrap">
                                    {customRateCount} Custom Rate{customRateCount === 1 ? '' : 's'}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[#57534E]">
                                {BENCHMARK_RATE_LABEL} ·{' '}
                                <span className="font-mono-nums font-semibold text-amber-800">
                                  {estimate.county.multiplier.toFixed(2)}×
                                </span>{' '}
                                · Edit any KSh rate to update this trade
                              </div>
                            </div>
                            <ChevronDown
                              className={`h-4 w-4 shrink-0 text-[#57534E] transition-transform duration-150 ${
                                showStudioRates ? 'rotate-180 text-amber-700' : ''
                              }`}
                            />
                          </button>

                          {showStudioRates && (
                            <div className="border-t border-[#D6CEC0] p-3.5 space-y-4">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="text-[11px] text-[#57534E]">
                                  Override any hardware or fundi unit rate below to recalculate
                                  this trade&apos;s Materials, Labour, PDF &amp; saved build.
                                </p>
                                {customRatesActive && (
                                  <button
                                    type="button"
                                    onClick={() => handleTradeRateReset(quoteInput.mode)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-[#D6CEC0] bg-[#EAE2D3] px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-[#DFD5C3] whitespace-nowrap transition"
                                  >
                                    <RotateCcw className="h-3 w-3" />
                                    Reset to 2026 Rates
                                  </button>
                                )}
                              </div>

                              <div className="grid gap-5 md:grid-cols-2">
                                <div>
                                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#57534E] mb-2">
                                    Materials (Editable KSh)
                                  </div>
                                  <div className="overflow-x-auto rounded-lg border border-[#D6CEC0]">
                                    <table className="w-full text-left text-xs text-[#57534E]">
                                      <thead className="border-b border-[#D6CEC0] bg-[#E3DAC9] text-[#57534E]">
                                        <tr>
                                          <th className="py-1.5 px-2">Item</th>
                                          <th className="py-1.5 px-2">Unit</th>
                                          <th className="py-1.5 px-2 text-right">Rate (KSh)</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-[#D6CEC0]">
                                        {materialRows.map((m) => (
                                          <tr key={m.id} className="odd:bg-[#F4EFE6] even:bg-[#ECE5D8]">
                                            <td className="py-1.5 px-2 font-medium text-[#1C1917]">
                                              <div>{m.name}</div>
                                              {m.isCustom && (
                                                <span className="text-[10px] font-semibold text-amber-800">
                                                  2026 avg: {fmtKsh(m.defaultValue)}
                                                </span>
                                              )}
                                            </td>
                                            <td className="py-1.5 px-2 text-[#57534E] whitespace-nowrap">
                                              {m.unit}
                                            </td>
                                            <td className="py-1.5 px-2 text-right">
                                              {renderRateInput(m)}
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                </div>

                                <div>
                                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800 mb-2">
                                    Fundi Labour Rates (Editable KSh)
                                  </div>
                                  <div className="overflow-x-auto rounded-lg border border-[#D6CEC0]">
                                    <table className="w-full text-left text-xs text-[#57534E]">
                                      <thead className="border-b border-[#D6CEC0] bg-[#E3DAC9] text-[#57534E]">
                                        <tr>
                                          <th className="py-1.5 px-2">Role / Activity</th>
                                          <th className="py-1.5 px-2">Unit</th>
                                          <th className="py-1.5 px-2 text-right">Rate (KSh)</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-[#D6CEC0]">
                                        {labourRows.map((l) => (
                                          <tr key={l.id} className="odd:bg-[#F4EFE6] even:bg-[#ECE5D8]">
                                            <td className="py-1.5 px-2 font-medium text-[#1C1917]">
                                              <div>{l.name}</div>
                                              {l.isCustom && (
                                                <span className="text-[10px] font-semibold text-amber-800">
                                                  2026 avg: {fmtKsh(l.defaultValue)}
                                                </span>
                                              )}
                                            </td>
                                            <td className="py-1.5 px-2 text-[#57534E] whitespace-nowrap">
                                              {l.unit}
                                            </td>
                                            <td className="py-1.5 px-2 text-right">
                                              {renderRateInput(l)}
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
                        </div>
                      );
                    })()}
                  </div>
                )}

                {/* Contextual Inline Explainers Strip */}
                <div className="border-t border-[#D6CEC0] pt-3 flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-[#57534E]">Explain This:</span>
                  {getExplainersForMode(quoteInput.mode).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setModal({ type: 'explainer', key })}
                      className="rounded-lg border border-[#D6CEC0] bg-[#EAE2D3] px-2.5 py-1 font-medium text-[#1C1917] transition hover:bg-[#DFD5C3]"
                    >
                      {EXPLAINERS[key].chipLabel}
                    </button>
                  ))}
                </div>
              </div>

              {/* Bottom Live Output, Checkout & Smart Save-Money Swaps */}
              <div className="space-y-4">
                <div
                  id="estimateOutputCard"
                  className="rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/95 backdrop-blur-md p-5 shadow-xl space-y-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-[#1C1917] font-mono-nums">
                        {estimate.county.name.toUpperCase()} · {estimate.county.multiplier.toFixed(2)}×
                      </div>
                      <p className="mt-0.5 text-[11px] font-medium text-amber-800 leading-snug">
                        {PDF_BOQ_DISCLAIMER}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 justify-end shrink-0">
                      {contractorProActive && (
                        <input
                          type="text"
                          value={quoteClientFolderInput}
                          onChange={(e) => setQuoteClientFolderInput(e.target.value)}
                          placeholder="Client / site folder"
                          aria-label="Client or site folder name"
                          className="w-36 rounded-lg border border-[#C8BFAF] bg-[#FAF7F2] px-2.5 py-1 text-xs text-[#1C1917] placeholder-[#78716C] focus:border-[#D97706] focus:outline-none"
                        />
                      )}
                      <button
                        type="button"
                        disabled={savingProject}
                        onClick={handleSaveProject}
                        className="rounded-lg border border-[#C8BFAF] bg-[#EAE2D3] px-2.5 py-1 text-xs font-semibold text-[#1C1917] transition hover:bg-[#DFD5C3] disabled:opacity-50 whitespace-nowrap"
                      >
                        {savingProject ? 'Saving...' : 'Save to Workspace'}
                      </button>
                      <button
                        type="button"
                        disabled={sheetExporting}
                        onClick={() => handleExportGoogleSheet()}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600/12 border border-emerald-700/25 px-2.5 py-1 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-600/20 disabled:opacity-50 whitespace-nowrap"
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5" />
                        {sheetExporting ? 'Exporting...' : 'Google Sheets'}
                      </button>
                    </div>
                  </div>

                  {lastGoogleSheet && (
                    <div className="rounded-xl bg-emerald-600/12 border border-emerald-700/25 px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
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
                          className="rounded-md border border-[#C8BFAF] bg-[#F4EFE6] px-2 py-0.5 text-[11px] font-semibold text-[#1C1917] hover:bg-[#EAE2D3]"
                        >
                          Update
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
                    <div className="rounded-xl border border-[#D6CEC0] bg-[#EAE2D3] p-4 text-[#1C1917]">
                    <div className="text-xs font-bold uppercase tracking-wider text-[#57534E]">
                      Estimated Total ({estimate.areaLabel})
                    </div>
                    <div className="text-2xl sm:text-3xl font-extrabold text-amber-900 mt-0.5 font-mono-nums tabular-nums">
                      {fmtKsh(displayGrandTotalKsh)}
                    </div>
                    {rebalancedCashflow.totalSavingsKsh !== 0 && (
                      <div
                        className={`mt-1 text-xs font-bold font-mono-nums ${
                          rebalancedCashflow.totalSavingsKsh > 0
                            ? 'text-emerald-800'
                            : 'text-amber-900'
                        }`}
                      >
                        Baseline: {fmtKsh(estimate.grandTotalKsh)} ·{' '}
                        {rebalancedCashflow.totalSavingsKsh > 0
                          ? `Saved ${fmtKsh(rebalancedCashflow.totalSavingsKsh)}`
                          : `+${fmtKsh(Math.abs(rebalancedCashflow.totalSavingsKsh))} Risk Protection`}
                      </div>
                    )}
                    <div className="mt-3 space-y-1.5 text-sm text-[#44403C] border-t border-[#D6CEC0] pt-2.5 font-mono-nums tabular-nums">
                      {estimate.isSpaceBuilder ? (
                        <>
                          <div className="flex justify-between">
                            <span className="font-sans font-medium">Substructure (Soil-adjusted)</span>
                            <span className="font-bold text-[#1C1917]">
                              {fmtKsh(displaySubstructureKsh)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="font-sans font-medium">Superstructure &amp; Finishes</span>
                            <span className="font-bold text-[#1C1917]">
                              {fmtKsh(displaySuperstructureKsh)}
                            </span>
                          </div>
                          <div>
                            <div className="flex justify-between">
                              <span className="font-sans font-medium">
                                {quoteInput.includeMep
                                  ? 'Plumbing & Electrical (13% MEP)'
                                  : 'Plumbing & Electrical (Excluded)'}
                              </span>
                              <span
                                className={`font-bold ${
                                  quoteInput.includeMep ? 'text-[#1C1917]' : 'text-[#78716C]'
                                }`}
                              >
                                {quoteInput.includeMep
                                  ? fmtKsh(displayMepKsh)
                                  : 'KSh 0 (Excluded)'}
                              </span>
                            </div>
                            {quoteInput.includeMep && displayMepKsh > 0 && (
                              <div className="text-[11px] font-sans text-[#57534E] text-right">
                                7% Plumbing {fmtKsh(Math.round(displayMepKsh * (7 / 13)))} · 6% Electrical{' '}
                                {fmtKsh(displayMepKsh - Math.round(displayMepKsh * (7 / 13)))}
                              </div>
                            )}
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="flex justify-between">
                            <span className="font-sans font-medium">Estimated Materials</span>
                            <span className="font-bold text-[#1C1917]">
                              {fmtKsh(displayMaterialsKsh)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="font-sans font-medium">Estimated Fundi Labour</span>
                            <span className="font-bold text-[#1C1917]">
                              {fmtKsh(displayLabourKsh)}
                            </span>
                          </div>
                        </>
                      )}
                    </div>

                    {/* Collapsed 4-Phase Build Cashflow Plan Toggle (Space Builder + 07. Full House Construction) */}
                    {fullBuildMode && (
                      <div className="mt-3 border-t border-[#D6CEC0] pt-2.5">
                        <button
                          type="button"
                          onClick={() => setShowCashflowPlan((v) => !v)}
                          aria-expanded={showCashflowPlan}
                          className="flex w-full items-center justify-between text-sm font-bold text-amber-900 hover:text-amber-950"
                        >
                          <span>
                            4-Phase Build Cashflow Plan
                            {hasActiveSwaps ? ' (Rebalanced)' : ''}
                          </span>
                          <ChevronDown
                            className={`h-4 w-4 transition-transform ${
                              showCashflowPlan ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {showCashflowPlan && (
                          <div className="mt-2.5 space-y-2 text-xs">
                            {rebalancedCashflow.phases.map((p) => (
                              <div
                                key={p.phaseNumber}
                                className="rounded-lg border border-[#D6CEC0] bg-[#F4EFE6] px-3 py-2"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-[#1C1917]">{p.label}</span>
                                  <span className="font-mono-nums tabular-nums font-bold text-amber-900 whitespace-nowrap">
                                    {p.sharePct}% · {fmtKsh(p.amountKsh)}
                                  </span>
                                </div>
                                <div className="text-xs text-[#57534E] mt-0.5">
                                  {p.scopeHint}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {!estimate.isSpaceBuilder && estimate.appliedSpecLabels.length > 0 && (
                      <div className="mt-2 border-t border-[#D6CEC0] pt-1.5 text-[11px] font-medium text-amber-800 leading-snug">
                        Specs: {estimate.appliedSpecLabels.join(' · ')}
                      </div>
                    )}
                  </div>

                    {/* Free Trial or Checkout Paywall */}
                    <div className="rounded-xl border border-[#D6CEC0] bg-[#EAE2D3] p-4 space-y-2.5">
                    {bundleActive ? (
                      <div className="space-y-2">
                        <div className="text-xs font-semibold text-emerald-800 flex flex-wrap items-center justify-between gap-1.5">
                          <span className="inline-flex items-center gap-1.5">
                            <CheckCircle2 className="h-4 w-4 shrink-0" />
                            {contractorProActive
                              ? 'Contractor / QS Pro Active! Branded PDFs & Excel unlocked.'
                              : 'All-Access Homeowner Pass Active! PDFs & Excel unlocked.'}
                          </span>
                          {aiQuota && aiQuota.totalGranted > 0 && (
                            <span className="font-mono-nums tabular-nums text-[11px] font-bold text-[#1C1917]">
                              {aiQuota.remaining}/{aiQuota.totalGranted} AI Scans Left
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => handleDownloadTotalEstimatePdf()}
                            className="w-full rounded-xl bg-emerald-700 px-3 py-2.5 text-xs font-bold text-[#FAF7F2] transition hover:bg-emerald-800 text-center"
                          >
                            Total Estimate Summary PDF →
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadDetailedExpensesPdf()}
                            className="w-full rounded-xl bg-[#1C1917] px-3 py-2.5 text-xs font-bold text-[#FAF7F2] transition hover:bg-[#33302E] text-center"
                          >
                            Detailed Expenses BOQ PDF →
                          </button>
                        </div>
                        {aiQuota && aiQuota.totalGranted > 0 && aiQuota.remaining <= 0 && (
                          <button
                            type="button"
                            onClick={() => openCheckout('ai-scan-topup-20', checkoutEmail, true)}
                            className="w-full rounded-xl bg-[#F59E0B] px-4 py-2 text-xs font-bold text-[#1C1917] transition hover:bg-[#D97706]"
                          >
                            +20 AI Floor-Plan Scans Top-Up — KSh 500
                          </button>
                        )}
                      </div>
                    ) : !freeUsed ? (
                      <div className="space-y-2">
                        <div className="text-xs font-semibold text-emerald-800">
                          1 Free Quote Trial Available (KSh 0 · No Email Gate)
                        </div>
                        <button
                          type="button"
                          onClick={handleClaimFreeTrial}
                          className="w-full rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-[#FAF7F2] transition hover:bg-emerald-800"
                        >
                          Download 1 Free Quote PDF Now →
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <div className="rounded-xl border border-[#D6CEC0] bg-[#F4EFE6] px-3.5 py-2.5 space-y-1">
                          <div className="text-sm font-bold text-amber-900">
                            Free Quote Used ✓ — keep adjusting estimates for free, or unlock PDF
                            &amp; Excel exports below.
                          </div>
                          <p className="text-xs sm:text-sm text-[#44403C] leading-snug">
                            Instant M-Pesa or Card release:{' '}
                            <strong className="text-[#1C1917]">Single PDF (KSh 350)</strong> or{' '}
                            <strong className="text-[#1C1917]">
                              All-Access Homeowner Pass (KSh 1,550)
                            </strong>{' '}
                            with unlimited manual PDFs, both Excel trackers &amp; 20 AI scans.
                          </p>
                        </div>
                        {hasSingleQuoteAccess && (
                          <button
                            type="button"
                            onClick={() => openCheckout('builder-pass-upgrade', checkoutEmail, true)}
                            className="w-full rounded-xl bg-[#F59E0B] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#1C1917] transition hover:bg-[#D97706] shadow-sm"
                          >
                            Already paid KSh 350? Upgrade to All-Access for KSh 1,200 →
                          </button>
                        )}
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="email"
                            value={checkoutEmail}
                            onChange={(e) => setCheckoutEmail(e.target.value)}
                            placeholder="Your email (for receipt & recovery)"
                            className="flex-1 rounded-xl border border-[#C8BFAF] bg-[#F4EFE6] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder-[#78716C] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => openCheckout('single-quote', checkoutEmail)}
                            className="rounded-xl bg-[#F59E0B] px-4 py-2.5 text-sm font-bold text-[#1C1917] transition hover:bg-[#D97706] whitespace-nowrap shadow-sm"
                          >
                            Pay KSh 350 (1 PDF)
                          </button>
                        </div>
                        {!hasSingleQuoteAccess && (
                          <button
                            type="button"
                            onClick={() => openCheckout('builder-pass-30d', checkoutEmail, true)}
                            className="w-full rounded-xl border border-[#C8BFAF] bg-[#F4EFE6] px-4 py-2.5 text-sm sm:text-base font-bold text-[#1C1917] transition hover:bg-[#E3DAC9] shadow-sm"
                          >
                            Get All-Access Homeowner Pass — KSh 1,550 →
                          </button>
                        )}
                      </div>
                    )}

                    <div className="border-t border-[#D6CEC0] pt-2.5 space-y-1.5">
                      <div className="text-[11px] font-semibold text-[#57534E]">
                        Send Paid Quote via WhatsApp ({quoteWhatsAppSummary.quoteReference})
                      </div>
                      <WhatsAppQuoteActions
                        summary={quoteWhatsAppSummary}
                        isPaid={hasSingleQuoteAccess}
                        clientPhone={clientPhone}
                        onRequirePayment={() => {
                          showToast(
                            'Complete Paystack checkout first to unlock WhatsApp quote sharing.'
                          );
                          setPendingExportMode('quote');
                          openCheckout('single-quote', checkoutEmail, true);
                        }}
                        compact
                      />
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#D6CEC0] text-xs">
                      <span className="text-[#57534E] font-medium">Cap 525 / BORAQS preliminary layout</span>
                      <button
                        type="button"
                        onClick={() => setModal({ type: 'sample-pdf' })}
                        className="inline-flex items-center gap-1 font-bold text-amber-900 hover:text-amber-950 underline"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Preview Sample Quote PDF
                      </button>
                    </div>
                  </div>
                </div>
              </div>

                {/* Smart "Save Money" Swap Suggestions */}
                {smartSwaps.length > 0 && (
                  <div className="rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/95 backdrop-blur-md p-5 shadow-lg space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-amber-900">
                        Smart Save-Money &amp; Risk Swaps
                      </span>
                      {appliedSwaps.length > 0 && (
                        <button
                          type="button"
                          onClick={handleResetAllSwaps}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#C8BFAF] bg-[#EAE2D3] px-3 py-1.5 text-xs font-bold text-[#1C1917] transition hover:bg-[#DFD5C3]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Undo All Swaps
                        </button>
                      )}
                    </div>
                    <div className="grid gap-3 md:grid-cols-2">
                      {smartSwaps.map((swap) => {
                        const isApplied = appliedSwaps.includes(swap.id);
                        const isRisk = swap.kind === 'risk';
                        return (
                          <div
                            key={swap.id}
                            className={`rounded-xl p-3.5 space-y-2.5 transition ${
                              isApplied
                                ? isRisk
                                  ? 'border-2 border-amber-700 bg-amber-500/20 shadow-sm'
                                  : 'border-2 border-emerald-700 bg-emerald-600/15 shadow-sm'
                                : isRisk
                                ? 'border border-amber-700/25 bg-amber-500/10'
                                : 'border border-emerald-700/25 bg-emerald-600/10'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="text-sm font-bold text-[#1C1917] leading-snug">
                                {swap.title}
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {isApplied && (
                                  <span
                                    className={`rounded-md px-2 py-0.5 text-[11px] font-bold text-[#FAF7F2] whitespace-nowrap ${
                                      isRisk ? 'bg-amber-800' : 'bg-emerald-700'
                                    }`}
                                  >
                                    Applied ✓
                                  </span>
                                )}
                                <span
                                  className={`font-mono-nums tabular-nums text-xs font-bold whitespace-nowrap ${
                                    isRisk ? 'text-amber-950' : 'text-emerald-900'
                                  }`}
                                >
                                  {swap.impactLabel}
                                </span>
                              </div>
                            </div>
                            <p className="text-[13px] text-[#44403C] font-normal leading-relaxed">
                              {swap.description}
                            </p>
                            <button
                              type="button"
                              onClick={() => handleToggleSwap(swap.id)}
                              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                                isApplied
                                  ? 'border border-[#C8BFAF] bg-[#EAE2D3] text-[#1C1917] hover:bg-[#DFD5C3]'
                                  : isRisk
                                  ? 'border border-amber-700/35 bg-[#F4EFE6] text-amber-950 hover:bg-amber-500/15'
                                  : 'border border-emerald-700/35 bg-[#F4EFE6] text-emerald-950 hover:bg-emerald-600/15'
                              }`}
                            >
                              {isApplied ? (
                                <>
                                  <RotateCcw className="h-3 w-3" />
                                  Undo Swap
                                </>
                              ) : (
                                'Apply Swap →'
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    )}

      {/* VIEW: ALL 12 TRADES */}
      {view === 'trades' && (
        <section className="mx-auto max-w-6xl px-4 py-8 space-y-6">
          {/* Prominent Large Top Path Heading (Outside the Card) */}
          <div className="rounded-xl bg-gradient-to-r from-stone-950/75 via-stone-950/50 to-transparent px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xl sm:text-2xl font-extrabold text-[#FAF7F2] tracking-tight [text-shadow:0_1px_6px_rgba(12,10,9,0.75)]">
              {selectedRole
                ? `Your Path: ${
                    selectedRole === 'homeowner'
                      ? 'Homeowner & Diaspora'
                      : selectedRole === 'fundi'
                      ? 'Fundi & Contractor'
                      : 'Hardware Vendor & Supplier'
                  }`
                : 'All 12 Kenyan Trade Calculators'}
            </div>
            <button
              type="button"
              onClick={() => setModal({ type: 'role-picker', sourceLabel: 'Switch Role' })}
              className="rounded-lg bg-[#F59E0B] px-3.5 py-1.5 text-xs sm:text-sm font-bold text-[#1C1917] transition hover:bg-[#D97706] shadow-xs whitespace-nowrap"
            >
              {selectedRole ? 'Change Path' : 'Choose Your Path'}
            </button>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/93 backdrop-blur-md p-5 shadow-md">
            <div className="space-y-1.5">
              <div className="text-xs font-bold uppercase tracking-wider text-amber-800">
                {BENCHMARK_RATE_LABEL}
              </div>
              <h1 className="text-2xl font-bold text-[#1C1917]">
                2026 Kenya Benchmark Rates · All 12 Trades
              </h1>
              <p className="text-sm text-[#57534E]">
                Inspect county-adjusted material &amp; fundi labour benchmarks or load any trade in
                Quote Studio.
              </p>
            </div>
            <div className="w-full sm:w-64">
              <label className="block text-xs font-semibold text-[#57534E] mb-1">
                Active County Multiplier ({estimate.county.multiplier.toFixed(2)}×)
              </label>
              <select
                value={quoteInput.countyCode}
                onChange={(e) =>
                  setQuoteInput((prev) => ({ ...prev, countyCode: e.target.value }))
                }
                className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3 py-2 text-xs font-semibold text-[#1C1917] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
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
            <div className="inline-flex items-center rounded-xl border border-[#D6CEC0] bg-[#F4EFE6]/93 backdrop-blur-md px-3.5 py-1.5 shadow-sm">
              <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#1C1917]">
                Structural &amp; Exterior (01–07)
              </h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {TRADES.filter((t) => t.group === 'structural').map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleOpenTradeInStudio(t.id)}
                  className="group w-full rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/93 backdrop-blur-md p-5 text-left shadow-md transition hover:bg-[#F7F3EB] hover:border-[#C5BBA9] focus:outline-none focus:border-[#D97706]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="text-sm font-bold text-[#1C1917] group-hover:text-amber-800 transition">
                      {t.name}
                    </div>
                    <span className="text-xs font-semibold text-amber-800 opacity-80 group-hover:opacity-100 group-hover:translate-x-0.5 transition shrink-0">
                      →
                    </span>
                  </div>
                  <div className="mt-2 text-xs text-[#57534E] font-mono-nums tabular-nums">
                    County Rate:{' '}
                    {fmtKsh(
                      getLiveTradeBaseRate(t.id, t.baseRate, liveRates) *
                        estimate.county.multiplier
                    )}{' '}
                    / {t.unit}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <div className="inline-flex items-center rounded-xl border border-[#D6CEC0] bg-[#F4EFE6]/93 backdrop-blur-md px-3.5 py-1.5 shadow-sm">
              <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-amber-800">
                Interior, Plumbing &amp; Electrical (08–12)
              </h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {TRADES.filter((t) => t.group === 'interior').map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleOpenTradeInStudio(t.id)}
                  className="group w-full rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/93 backdrop-blur-md p-5 text-left shadow-md transition hover:bg-[#F7F3EB] hover:border-[#C5BBA9] focus:outline-none focus:border-[#D97706]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="text-sm font-bold text-[#1C1917] group-hover:text-amber-800 transition">
                      {t.name}
                    </div>
                    <span className="text-xs font-semibold text-amber-800 opacity-80 group-hover:opacity-100 group-hover:translate-x-0.5 transition shrink-0">
                      →
                    </span>
                  </div>
                  <div className="mt-2 text-xs text-[#57534E] font-mono-nums tabular-nums">
                    County Rate:{' '}
                    {fmtKsh(
                      getLiveTradeBaseRate(t.id, t.baseRate, liveRates) *
                        estimate.county.multiplier
                    )}{' '}
                    / {t.unit}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* VIEW: TOOLKITS */}
      {view === 'toolkits' && (
        <ToolkitsView
          userEmail={currentUser?.email}
          bundleActive={bundleActive}
          contractorProActive={contractorProActive}
          freeUsed={freeUsed}
          hasSingleQuoteAccess={hasSingleQuoteAccess}
          hasTrackerAccess={hasTrackerAccess}
          hasCalculatorAccess={hasCalculatorAccess}
          aiQuota={aiQuota}
          sheetExporting={sheetExporting}
          excelDownloading={excelDownloading}
          onExportGoogleSheet={() => handleExportGoogleSheet()}
          onOpenQuoteStudio={(opts) => navigate('quote', opts)}
          onOpenWorkspace={() => navigate('workspace')}
          onSeeTabs={(kit) => setModal({ type: 'toolkit-tabs', kit })}
          onDownloadQuotePdf={() => handleDownloadQuotePdf()}
          onDownloadXlsx={(kit) => handleDownloadXlsx(kit)}
          onLaunchPaystack={(productId, email) => openCheckout(productId, email)}
          quoteSummary={quoteWhatsAppSummary}
          clientPhone={clientPhone}
        />
      )}

      {/* VIEW: GUIDES */}
      {view === 'guides' && (
        <section className="mx-auto max-w-5xl px-4 py-8 space-y-6">
          <div className="rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/93 backdrop-blur-md p-5 shadow-md space-y-1">
            <h1 className="text-2xl font-bold text-[#1C1917]">Kenyan Builder Guides (2026)</h1>
            <p className="text-sm text-[#57534E]">
              Practical cost breakdowns—load any spec directly into Quote Studio.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {GUIDES.map((g) => (
              <div
                key={g.title}
                className="rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/93 backdrop-blur-md p-5 shadow-md flex flex-col justify-between space-y-4 transition hover:bg-[#F7F3EB] hover:border-[#C5BBA9]"
              >
                <div className="space-y-1.5">
                  <h3 className="text-base font-bold text-[#1C1917]">{g.title}</h3>
                  <p className="text-xs text-[#57534E] leading-relaxed">{g.summary}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleApplyGuideSpec(g.spec, g.title)}
                  className="self-start rounded-xl border border-amber-700/30 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-900 transition hover:bg-amber-500/25"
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
            <div className="rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/93 backdrop-blur-md p-6 shadow-md space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-amber-800">
                WHO ARE YOU BUILDING FOR?
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#1C1917]">
                Partner Referral Links for Land Companies, SACCOs, Chamas &amp; Studios
              </h1>
              <p className="text-sm text-[#57534E]">{activeSeg.headline}</p>
            </div>

            <TradeSixWsGuide variant="partner" defaultOpen={false} />

            <div className="flex flex-wrap gap-2">
              {PARTNER_SEGMENTS.map((seg) => (
                <button
                  key={seg.id}
                  type="button"
                  onClick={() => setPartnerSegment(seg.id)}
                  className={`rounded-xl px-4 py-2 text-xs font-bold shadow-sm transition ${
                    partnerSegment === seg.id
                      ? 'bg-[#F59E0B] text-[#1C1917]'
                      : 'border border-[#D6CEC0] bg-[#F4EFE6]/93 backdrop-blur-md text-[#1C1917] hover:bg-[#F7F3EB]'
                  }`}
                >
                  {seg.label}
                </button>
              ))}
            </div>

            <div className="rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/93 backdrop-blur-md p-6 shadow-md space-y-4">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#1C1917]">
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
                    className="flex-1 rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3 py-2 text-sm text-[#1C1917] placeholder-[#78716C] focus:border-[#D97706] focus:ring-1 focus:ring-[#D97706] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      copyText(partnerShareUrl, `${activeSeg.label} link copied!`, 'link')
                    }
                    className="rounded-xl bg-[#F59E0B] px-4 py-2 text-xs font-bold text-[#1C1917] transition hover:bg-[#D97706] whitespace-nowrap"
                  >
                    {activeSeg.cta}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D6CEC0] bg-[#EAE2D3] px-3 py-2.5 text-xs">
                <span className="font-mono font-semibold text-amber-800 truncate">{partnerShareUrl}</span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      copyText(partnerShareUrl, 'Partner link copied!', 'link')
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#C8BFAF] bg-[#F4EFE6] px-2.5 py-1 font-semibold text-[#1C1917] transition hover:bg-[#E3DAC9]"
                  >
                    {copiedPartnerBtn === 'link' ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-700" />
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
                        `Price your 2026 Kenyan build across Kenya in 60 seconds (1 free quote trial): ${partnerShareUrl}`,
                        'WhatsApp message copied!',
                        'whatsapp'
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#C8BFAF] bg-[#F4EFE6] px-2.5 py-1 font-semibold text-[#1C1917] transition hover:bg-[#E3DAC9]"
                  >
                    {copiedPartnerBtn === 'whatsapp' ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-700" />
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
                    className="font-semibold text-amber-800 underline hover:text-amber-900"
                  >
                    See Live Client Demo →
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/93 backdrop-blur-md p-5 shadow-md flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-[#1C1917]">
                  Try Before You Share — Get 1 Free Quote
                </div>
                <p className="text-xs text-[#57534E]">
                  Run a real Kenyan county estimate PDF free before sending the link to clients or
                  members.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('quote', { trial: true, ref: cleanPartnerSlug })}
                className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-[#FAF7F2] transition hover:bg-emerald-800"
              >
                Start 1 Free Quote →
              </button>
            </div>
          </section>
        );
      })()}

      {/* VIEW: WORKSPACE */}
      {view === 'workspace' && (() => {
        const folderNames = Array.from(
          new Set(
            savedProjects
              .map((p) => (p.clientFolder || '').trim())
              .filter(Boolean)
          )
        );
        const filteredProjects =
          workspaceFolderFilter === 'all'
            ? savedProjects
            : workspaceFolderFilter === '__unfiled__'
            ? savedProjects.filter((p) => !(p.clientFolder || '').trim())
            : savedProjects.filter((p) => (p.clientFolder || '').trim() === workspaceFolderFilter);

        const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
          const file = e.target.files?.[0];
          if (!file) return;
          if (!/^image\/(png|jpeg|webp)$/i.test(file.type)) {
            showToast('Upload a PNG, JPG, or WEBP company logo.');
            return;
          }
          const img = new Image();
          const objectUrl = URL.createObjectURL(file);
          img.onload = () => {
            try {
              const maxSide = 160;
              const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
              const w = Math.max(16, Math.round(img.width * scale));
              const h = Math.max(16, Math.round(img.height * scale));
              const canvas = document.createElement('canvas');
              canvas.width = w;
              canvas.height = h;
              const ctx = canvas.getContext('2d');
              if (ctx) {
                ctx.fillStyle = '#FFFFFF';
                ctx.fillRect(0, 0, w, h);
                ctx.drawImage(img, 0, 0, w, h);
                const compressed = canvas.toDataURL('image/png', 0.9);
                if (compressed.length > 115000) {
                  setBrandLogoDataUrl(canvas.toDataURL('image/jpeg', 0.82));
                } else {
                  setBrandLogoDataUrl(compressed);
                }
              }
            } finally {
              URL.revokeObjectURL(objectUrl);
            }
          };
          img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            showToast('Could not load that image. Try another PNG or JPG.');
          };
          img.src = objectUrl;
        };

        const handleSaveBranding = async (e: React.FormEvent) => {
          e.preventDefault();
          setSavingBranding(true);
          try {
            const synced = await saveContractorBrandingProfile(currentUser?.uid || 'guest', {
              businessName: brandCompanyName,
              companySubtitle: brandCompanySubtitle,
              companyLogoDataUrl: brandLogoDataUrl,
            });
            showToast(
              synced
                ? 'Company PDF branding saved to Cloud & PDF exports.'
                : 'Company PDF branding saved in this browser for PDF exports.'
            );
          } finally {
            setSavingBranding(false);
          }
        };

        return (
          <section className="mx-auto max-w-5xl px-4 py-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/93 backdrop-blur-md p-5 shadow-md">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-[#1C1917]">
                  Workspace · Saved Projects &amp; Receipt Recovery
                </h1>
                <p className="text-sm text-[#57534E]">
                  Manage saved builds across Cloud Firestore &amp; local browser Workspace, or recover
                  M-Pesa &amp; Card purchases anytime.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {aiQuota && aiQuota.totalGranted > 0 && (
                  <div className="flex items-center gap-2 rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3 py-1.5 text-xs font-bold text-[#1C1917] font-mono-nums tabular-nums">
                    <span>{aiQuota.remaining}/{aiQuota.totalGranted} AI Scans Left</span>
                    {aiQuota.remaining <= 0 && (
                      <button
                        type="button"
                        onClick={() => openCheckout('ai-scan-topup-20', checkoutEmail, true)}
                        className="rounded-md bg-[#F59E0B] px-2 py-0.5 text-[11px] font-bold text-[#1C1917] hover:bg-[#D97706] transition whitespace-nowrap"
                      >
                        Top Up KSh 500
                      </button>
                    )}
                  </div>
                )}
                <span
                  className={`rounded-md px-3 py-1 text-xs font-semibold ${
                    currentUser
                      ? 'bg-emerald-600/12 border border-emerald-700/25 text-emerald-800'
                      : 'border border-[#D6CEC0] bg-[#EAE2D3] text-[#57534E]'
                  }`}
                >
                  {authLoading
                    ? 'Checking Account...'
                    : currentUser
                    ? `${currentUser.email || 'Signed In'} · Cloud Sync`
                    : 'Guest Session · Local Workspace'}
                </span>
              </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              {/* Google Sign-In Card */}
              <div className="rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/93 backdrop-blur-md p-5 shadow-md space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-[#1C1917]">
                    Google Account &amp; Cloud Sync
                  </h2>
                  {contractorProActive ? (
                    <span className="rounded-md bg-[#1C1917] px-2.5 py-0.5 text-[11px] font-bold text-amber-400">
                      Contractor / QS Pro
                    </span>
                  ) : bundleActive ? (
                    <span className="rounded-md bg-amber-500/15 border border-amber-700/25 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                      Homeowner Pass Active
                    </span>
                  ) : null}
                </div>

                {currentUser ? (
                  <div className="space-y-3">
                    <div className="rounded-xl border border-[#D6CEC0] bg-[#EAE2D3] p-3 text-xs space-y-1">
                      <div className="font-bold text-[#1C1917]">
                        {currentUser.displayName || 'BuildSmart Member'}
                      </div>
                      <div className="text-[#57534E]">{currentUser.email}</div>
                      {userProfile?.bundleReceiptRef && (
                        <div className="text-emerald-800 font-mono-nums">
                          Pass Ref: {userProfile.bundleReceiptRef}
                        </div>
                      )}
                      {contractorProActive && userProfile?.contractorProExpiresAt && (
                        <div className="text-amber-900 font-mono-nums">
                          Pro Valid Until: {userProfile.contractorProExpiresAt.slice(0, 10)}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={sheetExporting}
                        onClick={() => handleExportGoogleSheet()}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-[#FAF7F2] transition hover:bg-emerald-800 disabled:opacity-50"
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
                        className="inline-flex items-center gap-2 rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-4 py-2 text-xs font-semibold text-[#1C1917] transition hover:bg-[#DFD5C3]"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-xs text-[#57534E]">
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
                      className="inline-flex items-center justify-center gap-2.5 w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-4 py-2.5 text-xs font-semibold text-[#1C1917] shadow-xs hover:bg-[#DFD5C3] transition"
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

            {/* B2B Contractor / QS Pro: Custom PDF Branding */}
            {contractorProActive ? (
              <form
                onSubmit={handleSaveBranding}
                className="rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/93 backdrop-blur-md p-5 shadow-md space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-amber-800" />
                    <h2 className="text-base font-bold text-[#1C1917]">
                      Company PDF Quote Branding (Contractor / QS Pro)
                    </h2>
                  </div>
                  <span className="text-xs text-[#57534E]">
                    Replaces BuildSmart header on your client PDF exports
                  </span>
                </div>

                <div className="grid gap-4 md:grid-cols-3 items-start">
                  <label className="block space-y-1 text-xs">
                    <span className="font-bold text-[#1C1917]">Company / QS Firm Name</span>
                    <input
                      type="text"
                      maxLength={120}
                      value={brandCompanyName}
                      onChange={(e) => setBrandCompanyName(e.target.value)}
                      placeholder="e.g. Rift Valley Builders Ltd"
                      className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3 py-2 text-sm text-[#1C1917] placeholder-[#78716C] focus:border-[#D97706] focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1 text-xs">
                    <span className="font-bold text-[#1C1917]">Header Subtitle / Phone</span>
                    <input
                      type="text"
                      maxLength={120}
                      value={brandCompanySubtitle}
                      onChange={(e) => setBrandCompanySubtitle(e.target.value)}
                      placeholder="e.g. Preliminary Client Estimate · 0712 345 678"
                      className="w-full rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3 py-2 text-sm text-[#1C1917] placeholder-[#78716C] focus:border-[#D97706] focus:outline-none"
                    />
                  </label>

                  <div className="space-y-1 text-xs">
                    <span className="block font-bold text-[#1C1917]">Company Logo (PNG / JPG)</span>
                    <div className="flex items-center gap-2.5">
                      {brandLogoDataUrl ? (
                        <img
                          src={brandLogoDataUrl}
                          alt="Company logo preview"
                          className="h-10 w-10 rounded-lg border border-[#C8BFAF] bg-[#FFFFFF] object-contain p-0.5 shrink-0"
                        />
                      ) : (
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-dashed border-[#C8BFAF] bg-[#EAE2D3] text-[10px] font-bold text-[#78716C] shrink-0">
                          Logo
                        </div>
                      )}
                      <label className="cursor-pointer rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3 py-2 text-xs font-bold text-[#1C1917] hover:bg-[#DFD5C3] transition whitespace-nowrap">
                        Upload Logo
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={handleLogoUpload}
                        />
                      </label>
                      {brandLogoDataUrl && (
                        <button
                          type="button"
                          onClick={() => setBrandLogoDataUrl('')}
                          className="text-xs font-semibold text-rose-800 hover:underline"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-xs text-[#57534E]">
                    Leave Company Name empty to fall back to standard BuildSmart header.
                  </span>
                  <button
                    type="submit"
                    disabled={savingBranding}
                    className="rounded-xl bg-[#F59E0B] px-4 py-2 text-xs font-bold text-[#1C1917] hover:bg-[#D97706] disabled:opacity-50 transition"
                  >
                    {savingBranding ? 'Saving...' : 'Save PDF Branding'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="rounded-2xl border border-[#1E1E1E]/25 bg-[#1E1E1E] p-5 text-[#FAF7F2] shadow-md flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-400">
                    <Building2 className="h-3.5 w-3.5" />
                    Contractors, Foremen &amp; Quantity Surveyors
                  </div>
                  <h2 className="text-base font-bold text-[#FAF7F2]">
                    Send Branded Client PDFs &amp; Organize Multi-Client Project Folders
                  </h2>
                  <p className="text-xs text-[#D6CEC0]">
                    Put your company name and logo on every PDF export, organize builds by client/site
                    folder, and unlock 100 AI Floor-Plan Scans / 30 days.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openCheckout('contractor-pro-30d', checkoutEmail, true)}
                  className="shrink-0 rounded-xl bg-[#F59E0B] px-4 py-2.5 text-xs font-bold text-[#1C1917] hover:bg-[#D97706] transition whitespace-nowrap"
                >
                  Get Contractor / QS Pro — KSh 3,500/mo →
                </button>
              </div>
            )}

            {/* Saved Building Projects + Multi-Client Folders */}
            <div className="rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/93 backdrop-blur-md p-5 shadow-md space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FolderKanban className="h-4 w-4 text-amber-800" />
                  <h2 className="text-base font-bold text-[#1C1917]">
                    Saved Building Projects {folderNames.length > 0 ? '& Client Folders' : ''}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('quote')}
                  className="text-xs font-semibold text-amber-800 hover:underline"
                >
                  + New Quote in Studio
                </button>
              </div>

              {(contractorProActive || folderNames.length > 0) && savedProjects.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setWorkspaceFolderFilter('all')}
                    className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                      workspaceFolderFilter === 'all'
                        ? 'bg-[#1C1917] text-[#FAF7F2]'
                        : 'border border-[#C8BFAF] bg-[#EAE2D3] text-[#1C1917] hover:bg-[#DFD5C3]'
                    }`}
                  >
                    All ({savedProjects.length})
                  </button>
                  {folderNames.map((folder) => (
                    <button
                      key={folder}
                      type="button"
                      onClick={() => setWorkspaceFolderFilter(folder)}
                      className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                        workspaceFolderFilter === folder
                          ? 'bg-[#F59E0B] text-[#1C1917]'
                          : 'border border-[#C8BFAF] bg-[#EAE2D3] text-[#1C1917] hover:bg-[#DFD5C3]'
                      }`}
                    >
                      {folder}
                    </button>
                  ))}
                  {savedProjects.some((p) => !(p.clientFolder || '').trim()) && (
                    <button
                      type="button"
                      onClick={() => setWorkspaceFolderFilter('__unfiled__')}
                      className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                        workspaceFolderFilter === '__unfiled__'
                          ? 'bg-[#1C1917] text-[#FAF7F2]'
                          : 'border border-[#C8BFAF] bg-[#EAE2D3] text-[#57534E] hover:bg-[#DFD5C3]'
                      }`}
                    >
                      Unfiled
                    </button>
                  )}
                </div>
              )}

              {!currentUser && savedProjects.length > 0 && (
                <div className="rounded-xl border border-amber-700/25 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-950">
                  Showing builds saved locally in this browser. Sign in with Google above to sync
                  across devices.
                </div>
              )}

              {filteredProjects.length === 0 ? (
                <div className="rounded-xl border border-[#D6CEC0] bg-[#EAE2D3] p-4 text-xs text-[#57534E]">
                  {savedProjects.length === 0 ? (
                    <>
                      No saved builds yet. Open Quote Studio and click &ldquo;Save to Workspace&rdquo;.
                      {!currentUser &&
                        ' Projects save locally in this browser automatically, or sign in with Google for cloud sync.'}
                    </>
                  ) : (
                    'No projects inside this client folder yet.'
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredProjects.map((p) => {
                    const soilLabel = SOIL_MAP[p.soilCode]?.label || p.soilCode;
                    const swapCount = Array.isArray(p.appliedSwaps) ? p.appliedSwaps.length : 0;
                    const isEditingFolder = editingFolderProjectId === p.id;
                    return (
                      <div
                        key={p.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D6CEC0] bg-[#EAE2D3] p-3.5"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-[#1C1917]">{p.title}</span>
                            {p.clientFolder && (
                              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-950">
                                {p.clientFolder}
                              </span>
                            )}
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                p.storageSource === 'cloud'
                                  ? 'bg-emerald-600/15 text-emerald-800'
                                  : 'bg-stone-500/15 text-[#57534E]'
                              }`}
                            >
                              {p.storageSource === 'cloud' ? 'Cloud' : 'Local'}
                            </span>
                            {swapCount > 0 && (
                              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                                {swapCount} Swap{swapCount === 1 ? '' : 's'}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#57534E]">
                            {p.countyName} · {soilLabel} · {p.areaLabel}
                          </div>
                          {contractorProActive && isEditingFolder && (
                            <form
                              onSubmit={async (e) => {
                                e.preventDefault();
                                await updateWorkspaceProjectFolder(
                                  p.id,
                                  editingFolderDraft,
                                  currentUser?.uid || 'guest'
                                );
                                setEditingFolderProjectId(null);
                                showToast('Client folder updated.');
                              }}
                              className="flex flex-wrap items-center gap-1.5 pt-1"
                            >
                              <input
                                type="text"
                                maxLength={60}
                                value={editingFolderDraft}
                                onChange={(e) => setEditingFolderDraft(e.target.value)}
                                placeholder="e.g. Mr. Kamau · Ruaka"
                                className="rounded-lg border border-[#C8BFAF] bg-[#FAF7F2] px-2 py-1 text-xs text-[#1C1917] focus:border-[#D97706] focus:outline-none"
                              />
                              <button
                                type="submit"
                                className="rounded-lg bg-[#1C1917] px-2.5 py-1 text-[11px] font-bold text-[#FAF7F2]"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingFolderProjectId(null)}
                                className="text-[11px] text-[#57534E] hover:underline"
                              >
                                Cancel
                              </button>
                            </form>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-amber-800 font-mono-nums text-sm">
                            {fmtKsh(p.grandTotalKsh)}
                          </span>
                          {contractorProActive && !isEditingFolder && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingFolderProjectId(p.id);
                                setEditingFolderDraft(p.clientFolder || '');
                              }}
                              className="rounded-lg border border-[#C8BFAF] bg-[#F4EFE6] px-2.5 py-1.5 text-[11px] font-bold text-[#1C1917] hover:bg-[#DFD5C3]"
                            >
                              {p.clientFolder ? 'Move Folder' : '+ Folder'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleLoadProject(p)}
                            className="rounded-lg bg-[#F59E0B] px-3 py-1.5 text-xs font-bold text-[#1C1917] transition hover:bg-[#D97706]"
                          >
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProject(p.id)}
                            className="rounded-lg border border-[#C8BFAF] bg-[#F4EFE6] p-1.5 text-[#78716C] hover:bg-rose-600/12 hover:text-rose-800 hover:border-rose-700/25"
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
            <div className="rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/93 backdrop-blur-md p-5 shadow-md flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="text-xs font-bold uppercase tracking-wider text-amber-800">
                  Cap 525 · Optional Human Verification
                </div>
                <h2 className="text-base font-bold text-[#1C1917]">
                  Need a Stamped BOQ for Bank/County Approval or a Site Visit?
                </h2>
                <p className="text-xs text-[#57534E] leading-relaxed max-w-2xl">
                  Connect with a BORAQS-registered Quantity Surveyor to turn your preliminary BuildSmart
                  estimate into a tender-ready stamped BOQ or schedule a site audit.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQsModalOpen(true)}
                className="shrink-0 rounded-xl bg-[#F59E0B] px-4 py-2.5 text-xs font-bold text-[#1C1917] transition hover:bg-[#D97706]"
              >
                Request a BORAQS-Registered QS Review →
              </button>
            </div>
          </section>
        );
      })()}

      {/* VIEW: PRIVACY & TERMS */}
      {view === 'privacy' && (
        <PrivacyTermsPage
          onOpenWorkspace={() => navigate('workspace')}
          onOpenQuoteStudio={() => navigate('quote')}
        />
      )}

      {/* 4-COLUMN WARM STONE FOOTER */}
      <footer className="mt-10 border-t border-[#D6CEC0] bg-[#F4EFE6]/95 backdrop-blur-md text-[#57534E] pb-24 md:pb-12">
        <div className="mx-auto max-w-6xl px-4 py-10 space-y-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4 text-xs sm:text-sm">
            {/* Column 1: Brand & Contact */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#F59E0B] text-xs font-extrabold text-[#1C1917]">
                  BK
                </span>
                <span className="text-base font-bold text-[#1C1917]">BuildSmart Kenya</span>
              </div>
              <p className="text-[#57534E] text-xs sm:text-sm">
                Kenya-Wide · Instant M-Pesa &amp; Card Delivery
              </p>
              <div>
                <button
                  type="button"
                  onClick={() => setModal({ type: 'role-picker', sourceLabel: 'Free Quote' })}
                  className="inline-flex items-center rounded-lg bg-[#F59E0B] px-3.5 py-2 text-xs sm:text-sm font-bold text-[#1C1917] transition hover:bg-[#D97706]"
                >
                  Get 1 Free Quote →
                </button>
              </div>
              <div className="flex flex-col gap-1.5 pt-1 text-xs sm:text-sm">
                <a
                  href={`mailto:${BRAND_CONFIG.supportEmail}`}
                  className="inline-block font-semibold text-amber-800 hover:underline"
                >
                  {BRAND_CONFIG.supportEmail}
                </a>
                <a
                  href="tel:+254740692214"
                  className="inline-block font-semibold text-[#1C1917] hover:text-amber-800 hover:underline"
                >
                  Tel: +254 740 692 214
                </a>
                <a
                  href={BRAND_CONFIG.whatsappBaseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block font-semibold text-emerald-800 hover:underline"
                >
                  Need Help? Chat with Support
                </a>
              </div>
            </div>

            {/* Column 2: ABOUT (Clean Links Instead of Long Paragraph) */}
            <div className="space-y-2.5">
              <div className="font-bold uppercase tracking-wider text-[#1C1917]">ABOUT</div>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => setModal({ type: 'about' })}
                  className="text-left font-medium hover:text-[#1C1917]"
                >
                  About BuildSmart Kenya
                </button>
                <button
                  type="button"
                  onClick={() => navigate('guides')}
                  className="text-left hover:text-[#1C1917]"
                >
                  2026 County &amp; Soil Methodology
                </button>
                <button
                  type="button"
                  onClick={() => setModal({ type: 'about' })}
                  className="text-left hover:text-[#1C1917]"
                >
                  Cap 525 / BORAQS Standards
                </button>
              </div>
            </div>

            {/* Column 3: PLATFORM */}
            <div className="space-y-2.5">
              <div className="font-bold uppercase tracking-wider text-[#1C1917]">PLATFORM</div>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => navigate('quote')}
                  className="text-left hover:text-[#1C1917]"
                >
                  Quote Studio (KSh 0 / 350)
                </button>
                <button
                  type="button"
                  onClick={() => navigate('trades')}
                  className="text-left hover:text-[#1C1917]"
                >
                  All 12 Trades &amp; Rates
                </button>
                <button
                  type="button"
                  onClick={() => navigate('toolkits')}
                  className="text-left hover:text-[#1C1917]"
                >
                  Toolkits &amp; 1-Time Bundle
                </button>
                <button
                  type="button"
                  onClick={handleScrollToPricing}
                  className="text-left hover:text-[#1C1917]"
                >
                  Pricing
                </button>
                <button
                  type="button"
                  onClick={() => navigate('partners')}
                  className="text-left hover:text-[#1C1917]"
                >
                  Partners &amp; SACCOs
                </button>
              </div>
            </div>

            {/* Column 4: WORKSPACE & SUPPORT */}
            <div className="space-y-2.5">
              <div className="font-bold uppercase tracking-wider text-[#1C1917]">
                WORKSPACE &amp; SUPPORT
              </div>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => navigate('workspace')}
                  className="text-left hover:text-[#1C1917]"
                >
                  Workspace &amp; Receipt Recovery
                </button>
                <button
                  type="button"
                  onClick={() => navigate('guides')}
                  className="text-left hover:text-[#1C1917]"
                >
                  Builder Guides
                </button>
                <button
                  type="button"
                  onClick={() => setModal({ type: 'faq' })}
                  className="text-left hover:text-[#1C1917]"
                >
                  Help &amp; FAQ
                </button>
                <button
                  type="button"
                  onClick={() => navigate('privacy')}
                  className="text-left hover:text-[#1C1917]"
                >
                  Privacy &amp; Terms (DPA 2019)
                </button>
              </div>
            </div>
          </div>

          <div className="border-t border-[#D6CEC0] pt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#78716C]">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>© 2026 BuildSmart Kenya · Cap 525 / BORAQS Preliminary Estimate</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#57534E]">
                For agencies &amp; developers:{' '}
                <a
                  href="https://apify.com/intense_wingback/global-construction-doc-parser"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-amber-800 hover:text-amber-950 underline underline-offset-2 transition-colors"
                >
                  Bulk API available on Apify
                </a>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {typeof window !== 'undefined' &&
                (window.location.hostname === 'localhost' ||
                  window.location.hostname === '127.0.0.1' ||
                  window.location.hostname.endsWith('.run.app')) && (
                  <a
                    href="/garismart-kenya.html"
                    className="font-semibold text-emerald-800 hover:underline"
                  >
                    Preview GariSmart Kenya →
                  </a>
                )}
              <span>{BENCHMARK_RATE_LABEL}</span>
            </div>
          </div>
        </div>
      </footer>

      {/* Mobile Sticky Summary Bar */}
      <div className="fixed bottom-12 inset-x-0 z-40 border-t border-[#D6CEC0] bg-[#F4EFE6]/96 backdrop-blur-md px-4 py-2 shadow-lg md:hidden flex items-center justify-between">
        <div>
          <div className="text-[11px] font-medium text-[#57534E]">
            Est. Total ({estimate.county.name})
          </div>
          <div className="text-sm font-extrabold text-amber-800 font-mono-nums tabular-nums">
            {fmtKsh(displayGrandTotalKsh)}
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
          className="rounded-xl bg-[#F59E0B] px-3.5 py-2 text-xs font-bold text-[#1C1917]"
        >
          Get PDF →
        </button>
      </div>

      {/* AI Floor Plan Uploader Modal */}
      <FloorPlanUploader
        isOpen={aiUploaderOpen}
        accountKey={aiQuotaAccountKey}
        quota={aiQuota}
        onQuotaChange={setAiQuota}
        onTriggerTopUp={() => openCheckout('ai-scan-topup-20', checkoutEmail, true)}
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
        planSelection={checkoutState.planSelection}
        emailDefault={checkoutState.emailDefault}
        phoneDefault={clientPhone}
        customerNameDefault={currentUser?.displayName || ''}
        partnerRef={partnerRef}
        promoCodeDefault={checkoutState.promoCodeDefault}
        hasSingleQuoteAccess={hasSingleQuoteAccess}
        priorSingleQuoteRef={priorSingleQuoteRef}
        bundleActive={bundleActive}
        quoteSummary={quoteWhatsAppSummary}
        onClose={() =>
          setCheckoutState((prev) => ({
            ...prev,
            open: false,
            planSelection: null,
            promoCodeDefault: undefined,
          }))
        }
        onSwitchProduct={(nextProductId) =>
          setCheckoutState((prev) => ({
            ...prev,
            productId: nextProductId,
            planSelection: null,
            promoCodeDefault: undefined,
          }))
        }
        onPurchaseComplete={handlePurchaseComplete}
        onRedownload={(rec) => {
          if (rec.productId === 'single-quote') {
            handleDownloadTotalEstimatePdf(rec.receiptRef);
          } else if (rec.productId === 'trade-material-calc') {
            void handleDownloadXlsx('trade-material-calc');
          } else if (rec.productId === 'home-builder-tracker') {
            void handleDownloadXlsx('home-builder-tracker');
          } else {
            handleDownloadTotalEstimatePdf(rec.receiptRef);
          }
        }}
      />

      {/* Owner Portal & Admin Orders/Quotes Dashboard (private /owner or ?owner=1 only) */}
      <OwnerPortalModal
        isOpen={ownerPortalOpen}
        onClose={() => {
          setOwnerPortalOpen(false);
          try {
            const sp = new URLSearchParams(window.location.search);
            const cleanPath = window.location.pathname.toLowerCase().replace(/\/+$/, '');
            if (sp.has('owner') || cleanPath === '/owner') {
              sp.delete('owner');
              const qs = sp.toString();
              const nextPath = cleanPath === '/owner' ? '/' : window.location.pathname;
              window.history.replaceState({}, '', qs ? `${nextPath}?${qs}` : nextPath);
            }
          } catch {
            // ignore URL cleanup errors
          }
        }}
      />

      {/* Shared Modals: Explainers, Sample PDF, Toolkit Tabs, Sheets Confirm, Walkthrough, FAQ, Privacy */}
      {modal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6] p-6 text-[#1C1917] shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#D6CEC0] pb-3">
              <h3 className="text-base font-bold text-[#1C1917]">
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
                {modal.type === 'about' && 'About BuildSmart Kenya'}
                {modal.type === 'role-picker' && 'Who Are You? Choose Your Path'}
              </h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="rounded-lg p-1.5 text-[#78716C] hover:bg-[#EAE2D3] hover:text-[#1C1917]"
                aria-label="Close details modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {modal.type === 'explainer' && (
              <div className="space-y-3 text-sm text-[#57534E] leading-relaxed">
                <p>{EXPLAINERS[modal.key].body}</p>
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="rounded-xl bg-[#F59E0B] px-4 py-2 text-xs font-bold text-[#1C1917] transition hover:bg-[#D97706]"
                >
                  Back to Quote Studio
                </button>
              </div>
            )}

            {modal.type === 'sample-pdf' && (
              <div className="space-y-3 text-sm text-[#57534E]">
                <div className="rounded-xl border border-[#D6CEC0] overflow-hidden bg-[#EFE8DC] text-xs shadow-xs">
                  <div className="bg-[#E3DAC9] px-4 py-3 text-[#1C1917] flex items-center justify-between border-b-2 border-[#D97706]">
                    <div>
                      <div className="font-bold text-sm">{SITE_CONFIG.appName}</div>
                      <div className="text-[11px] font-semibold text-amber-800">
                        2026 Preliminary Construction Cost Estimate
                      </div>
                    </div>
                    <div className="text-right text-[11px] text-[#57534E] font-mono-nums">
                      <div>Ref: SAMPLE-120M2</div>
                      <div>Cap 525 / BORAQS</div>
                    </div>
                  </div>
                  <div className="p-4 space-y-2.5">
                    <div className="rounded-lg border border-amber-700/25 bg-amber-500/12 px-3 py-1.5 text-[11px] font-medium text-amber-900">
                      {PDF_BOQ_DISCLAIMER}
                    </div>
                    <div className="text-[#57534E]">
                      Nairobi (1.00×) · 3-Bed Bungalow · Red Firm Soil · Standard Finish + 13% MEP
                    </div>
                    <div className="border-t border-[#D6CEC0] pt-2 space-y-1 font-mono-nums tabular-nums">
                      <div className="flex justify-between">
                        <span className="font-sans text-[#57534E]">Substructure (22%)</span>
                        <strong className="text-[#1C1917]">KSh 1,267,200</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-sans text-[#57534E]">
                          Superstructure &amp; Finishes (78%)
                        </span>
                        <strong className="text-[#1C1917]">KSh 4,492,800</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-sans text-[#57534E]">13% MEP Allowance</span>
                        <strong className="text-[#1C1917]">KSh 748,800</strong>
                      </div>
                      <div className="flex justify-between border-t border-[#D6CEC0] pt-1.5 text-sm font-extrabold text-[#1C1917]">
                        <span className="font-sans">ESTIMATED GRAND TOTAL</span>
                        <span className="text-amber-800">KSh 6,508,800</span>
                      </div>
                    </div>
                    <div className="text-[10px] text-[#78716C] pt-1">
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
                  className="w-full rounded-xl bg-[#F59E0B] px-4 py-2.5 text-xs font-bold text-[#1C1917] transition hover:bg-[#D97706]"
                >
                  Open Quote Studio &amp; Customize →
                </button>
              </div>
            )}

            {modal.type === 'toolkit-tabs' && (
              <div className="space-y-3 text-sm text-[#57534E]">
                {modal.kit === 'tracker' ? (
                  <>
                    <p className="font-semibold text-[#1C1917]">
                      5 Pre-Built Live Formula Tabs (.xlsx):
                    </p>
                    <ul className="list-disc pl-5 space-y-1 text-xs">
                      <li>
                        <strong className="text-[#1C1917]">1. Dashboard Summary:</strong> Total Approved
                        Budget vs. Actual Spend &amp; Balance
                      </li>
                      <li>
                        <strong className="text-[#1C1917]">2. M-Pesa &amp; Till Ledger:</strong> Log
                        transaction codes, payee, and stage
                      </li>
                      <li>
                        <strong className="text-[#1C1917]">3. Stage Budgets:</strong> Substructure,
                        Walling, Roofing, MEP &amp; Finishes auto-summed via SUMIF
                      </li>
                      <li>
                        <strong className="text-[#1C1917]">4. Material Deliveries:</strong> Bags,
                        stones, sand &amp; rebar vs. BOQ target
                      </li>
                      <li>
                        <strong className="text-[#1C1917]">5. Diaspora Remittance Log:</strong>{' '}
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
                      className="w-full rounded-xl bg-[#F59E0B] px-4 py-2.5 text-xs font-bold text-[#1C1917] transition hover:bg-[#D97706]"
                    >
                      {hasTrackerAccess
                        ? 'Download Budget & M-Pesa Tracker (.xlsx) ↓'
                        : 'Unlock Budget & M-Pesa Tracker (KSh 1,500) →'}
                    </button>
                  </>
                ) : (
                  <>
                    <p className="font-semibold text-[#1C1917]">6 Trade Quantity Tabs (.xlsx):</p>
                    <ul className="list-disc pl-5 space-y-1 text-xs">
                      <li>
                        <strong className="text-[#1C1917]">1. Roofing:</strong> Length × Pitch → Mabati
                        sheets, ridge caps &amp; cypress timber
                      </li>
                      <li>
                        <strong className="text-[#1C1917]">2. Foundation &amp; Walling:</strong>{' '}
                        Machine-cut stones, cement, sand, ballast &amp; rebar
                      </li>
                      <li>
                        <strong className="text-[#1C1917]">3. Cabro &amp; Driveways:</strong> Pavers,
                        quarry dust, hardcore &amp; kerbs
                      </li>
                      <li>
                        <strong className="text-[#1C1917]">4. Painting:</strong> Undercoat primer,
                        silk/weatherguard tins &amp; skim coat
                      </li>
                      <li>
                        <strong className="text-[#1C1917]">5. Tiling:</strong> Tile boxes (+10%
                        wastage), adhesive bags &amp; grout
                      </li>
                      <li>
                        <strong className="text-[#1C1917]">6. Gypsum Ceiling:</strong> Boards,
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
                      className="w-full rounded-xl bg-[#F59E0B] px-4 py-2.5 text-xs font-bold text-[#1C1917] transition hover:bg-[#D97706]"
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
              <div className="space-y-4 text-sm text-[#57534E]">
                <p>
                  Update the contents of existing Google Sheet{' '}
                  <strong className="text-[#1C1917]">&ldquo;{modal.sheet.title}&rdquo;</strong>?
                </p>
                <p className="text-xs text-[#57534E]">
                  This will overwrite cells in the Quote Summary, 4-Phase Cashflow, and Material
                  Benchmarks tabs with your current Quote Studio estimate (
                  <strong className="font-mono-nums text-amber-800">
                    {fmtKsh(displayGrandTotalKsh)}
                  </strong>
                  ).
                </p>
                <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setModal(null)}
                    className="rounded-xl border border-[#C8BFAF] bg-[#EAE2D3] px-3.5 py-2 text-xs font-semibold text-[#1C1917] transition hover:bg-[#DFD5C3]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setModal(null);
                      void handleExportGoogleSheet();
                    }}
                    className="rounded-xl border border-amber-700/30 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-900 transition hover:bg-amber-500/25"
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
                    className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-[#FAF7F2] transition hover:bg-emerald-800"
                  >
                    Confirm Update
                  </button>
                </div>
              </div>
            )}

            {modal.type === 'walkthrough' && (
              <div className="space-y-4">
                <div className="aspect-[1440/774] w-full overflow-hidden rounded-xl border border-[#D6CEC0] bg-[#1C1917]">
                  <video
                    src="/assets/buildsmart-demo-2m.mp4"
                    poster="/assets/buildsmart-ad-poster.jpg"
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
                  className="w-full rounded-xl bg-[#F59E0B] px-4 py-2.5 text-xs font-bold text-[#1C1917] transition hover:bg-[#D97706]"
                >
                  Open Quote Studio Now →
                </button>
              </div>
            )}

            {modal.type === 'faq' && (
              <div className="space-y-3 text-xs text-[#57534E] leading-relaxed">
                <div className="flex items-start gap-2">
                  <HelpCircle className="h-4 w-4 text-amber-800 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-[#1C1917]">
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
                  <FileSpreadsheet className="h-4 w-4 text-amber-800 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-[#1C1917]">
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
                  <FileText className="h-4 w-4 text-amber-800 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-[#1C1917]">
                      How accurate are the county rates?
                    </div>
                    <p>
                      Rates reflect {BENCHMARK_RATE_LABEL} adjusted for county hardware freight and
                      soil conditions. Outputs are Cap 525 / BORAQS preliminary estimates, not a
                      stamped tender BOQ.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Shield className="h-4 w-4 text-amber-800 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-[#1C1917]">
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
              <div className="space-y-3 text-xs text-[#57534E] leading-relaxed">
                <p>
                  BuildSmart Kenya complies with the{' '}
                  <strong className="text-[#1C1917]">Kenya Data Protection Act (2019)</strong>. Your
                  saved building projects, floor-plan specs, and purchase receipts are scoped
                  strictly to your signed-in account in Cloud Firestore and are never shared with
                  third parties.
                </p>
                <p>
                  Card preview details and M-Pesa phone numbers are processed solely to generate
                  verified receipts and are never stored in browser public storage. Contact{' '}
                  <span className="font-semibold text-amber-800">{SITE_CONFIG.supportEmail}</span>{' '}
                  for data export or deletion requests.
                </p>
              </div>
            )}

            {modal.type === 'about' && (
              <div className="space-y-4 text-sm text-[#57534E] leading-relaxed">
                <p>
                  <strong className="text-[#1C1917]">BuildSmart Kenya</strong> is an instant
                  construction quotation and Bill of Quantities (BoQ) platform built for
                  homeowners, diaspora builders, fundis, and hardware suppliers across Kenya.
                </p>
                <p>
                  Calibrated to 2026 material and labour rates across all 47 counties and 12
                  construction trades—with black cotton / red soil foundation adjustments and Cap
                  525 / BORAQS preliminary estimate benchmarks—we help you price floor plans and
                  audit fundi quotes in 60 seconds.
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2 text-xs">
                  <div className="rounded-xl border border-[#D6CEC0] bg-[#FFFFFF] p-3">
                    <div className="font-bold text-[#1C1917]">47 Counties · 12 Trades</div>
                    <p className="mt-1 text-[#57534E]">
                      Freight-adjusted cement, steel, ballast, masonry, roofing &amp; finishing
                      benchmarks.
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#D6CEC0] bg-[#FFFFFF] p-3">
                    <div className="font-bold text-[#1C1917]">Cap 525 / BORAQS Aligned</div>
                    <p className="mt-1 text-[#57534E]">
                      Preliminary build cost visibility before hiring contractors or buying materials.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setModal({ type: 'role-picker', sourceLabel: 'About' })}
                    className="rounded-xl bg-[#F59E0B] px-4 py-2 text-xs font-bold text-[#1C1917] transition hover:bg-[#D97706]"
                  >
                    Explore 12 Trade Calculators →
                  </button>
                </div>
              </div>
            )}

            {modal.type === 'role-picker' && (
              <div className="space-y-4">
                <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                  Select who you are below to continue directly to all 12 Kenyan trade calculators
                  and county rate tools:
                </p>
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => handleChooseRoleForTrades('homeowner')}
                    className="w-full rounded-xl border border-emerald-900/25 bg-[#FFFFFF] p-4 text-left shadow-xs transition hover:border-emerald-700 hover:bg-emerald-50/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center rounded-md bg-emerald-800 px-2.5 py-1 text-xs font-extrabold text-[#FAF7F2]">
                        Homeowner &amp; Diaspora
                      </span>
                      <span className="text-xs font-bold text-amber-900">Go to Trades →</span>
                    </div>
                    <p className="mt-2 text-xs sm:text-sm text-[#44403C]">
                      Plan your build, check 2026 county &amp; soil rates, and open any trade
                      estimator.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleChooseRoleForTrades('fundi')}
                    className="w-full rounded-xl border border-amber-700/35 bg-[#FFFFFF] p-4 text-left shadow-xs transition hover:border-amber-700 hover:bg-amber-50/70"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center rounded-md bg-[#F59E0B] px-2.5 py-1 text-xs font-extrabold text-[#1C1917]">
                        Fundi &amp; Contractor
                      </span>
                      <span className="text-xs font-bold text-amber-900">Go to Trades →</span>
                    </div>
                    <p className="mt-2 text-xs sm:text-sm text-[#44403C]">
                      Quote clients cleanly, count materials, and generate BoQs across all 12
                      trades.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleChooseRoleForTrades('supplier')}
                    className="w-full rounded-xl border border-stone-900/25 bg-[#FFFFFF] p-4 text-left shadow-xs transition hover:border-stone-900 hover:bg-stone-100"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center rounded-md bg-[#1C1917] px-2.5 py-1 text-xs font-extrabold text-[#FAF7F2]">
                        Hardware Vendor &amp; Supplier
                      </span>
                      <span className="text-xs font-bold text-amber-900">Go to Trades →</span>
                    </div>
                    <p className="mt-2 text-xs sm:text-sm text-[#44403C]">
                      Turn walk-in material inquiries into itemized orders using 2026 county trade
                      rates.
                    </p>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <BuilderChatbot context={builderChatContext} isOnline={isOnline} />
      <OfflineIndicator />

      {/* Persistent Floating "Open Tools" Bar anchored at Bottom */}
      <div className="fixed bottom-0 inset-x-0 z-45 border-t border-[#D6CEC0]/80 bg-[linear-gradient(90deg,#F9D8E2_0%,#E8DEF8_50%,#D8E8FA_100%)] shadow-[0_-4px_12px_rgba(0,0,0,0.08)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2">
          <p className="truncate text-xs sm:text-sm font-semibold text-[#1C1917]">
            Open Tools —{' '}
            <span className="hidden sm:inline">
              Access All 12 Kenyan Trade Calculators &amp; Costing Tools
            </span>
            <span className="sm:hidden">12 Trade Calculators</span>
          </p>
          <button
            type="button"
            onClick={() => setModal({ type: 'role-picker', sourceLabel: 'Open Tools' })}
            className="shrink-0 whitespace-nowrap rounded-lg bg-[#1C1917] px-3.5 py-1.5 text-xs sm:text-sm font-bold text-[#F5F2EB] transition hover:bg-[#33302E] shadow-xs"
          >
            Open Tools Now →
          </button>
        </div>
      </div>
    </div>
  );
}
