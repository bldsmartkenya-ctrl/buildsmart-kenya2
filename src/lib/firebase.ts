import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  COUNTIES,
  TRADES,
  type FinishTierId,
  type HouseTypeId,
  type LivingSizeId,
  type ProductId,
  type RoofTypeId,
  type SoilCodeId,
} from '../data/kenyaCatalog';
import type { TradeSpecsMap } from '../data/tradeSpecs';

export const SCOPES = ['https://www.googleapis.com/auth/spreadsheets'] as const;
export const ADMIN_EMAIL = 'bldsmartkenya@gmail.com';

const GITHUB_PROD_FIREBASE_CONFIG = {
  projectId: 'woven-benefit-307208',
  appId: '1:576690618517:web:76e356797b626429ee1b9c',
  apiKey: 'AIzaSyDYzcK9Q8CZFCj7xlMYVdV1uS4KrGy8lK0',
  authDomain: 'buildsmart-kenya.pages.dev',
  firestoreDatabaseId: 'ai-studio-buildsmartkenya-da0f2eed-69f0-4f70-9cfe-a050b7a3c898',
  storageBucket: 'woven-benefit-307208.firebasestorage.app',
  messagingSenderId: '576690618517',
};

const env = import.meta.env as Record<string, string | undefined>;
const hasEnvFirebase = Boolean(env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_PROJECT_ID);
const isAiStudioPreviewHost =
  typeof window !== 'undefined' &&
  /(^|\.)(run\.app|ai\.studio|googleusercontent\.com|usercontent\.goog|localhost|127\.0\.0\.1)$/i.test(
    window.location.hostname
  );

const resolvedFirebaseConfig = hasEnvFirebase
  ? {
      apiKey: env.VITE_FIREBASE_API_KEY!,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || `${env.VITE_FIREBASE_PROJECT_ID}.firebaseapp.com`,
      projectId: env.VITE_FIREBASE_PROJECT_ID!,
      storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || `${env.VITE_FIREBASE_PROJECT_ID}.appspot.com`,
      messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || firebaseConfig.messagingSenderId,
      appId: env.VITE_FIREBASE_APP_ID || firebaseConfig.appId,
    }
  : isAiStudioPreviewHost
  ? firebaseConfig
  : GITHUB_PROD_FIREBASE_CONFIG;

const resolvedDatabaseId = hasEnvFirebase
  ? env.VITE_FIREBASE_DATABASE_ID ||
    (env.VITE_FIREBASE_PROJECT_ID === firebaseConfig.projectId
      ? firebaseConfig.firestoreDatabaseId
      : env.VITE_FIREBASE_PROJECT_ID === GITHUB_PROD_FIREBASE_CONFIG.projectId
      ? GITHUB_PROD_FIREBASE_CONFIG.firestoreDatabaseId
      : undefined)
  : (resolvedFirebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;

const app = initializeApp(resolvedFirebaseConfig);
export const db = resolvedDatabaseId
  ? getFirestore(app, resolvedDatabaseId)
  : getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
// In-memory cache only for Workspace API OAuth access token (never localStorage/sessionStorage)
let cachedSheetsAccessToken: string | null = null;

onAuthStateChanged(auth, (user) => {
  if (!user) {
    cachedSheetsAccessToken = null;
  }
});

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch {
    // connection test doc optional
  }
}
void testConnection();

export function getFriendlyFirestoreErrorMessage(
  error: unknown,
  fallback = "Couldn't save to Workspace right now. Please check your connection or sign in again."
): string {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  const trimmed = raw.trim();
  if (!trimmed) return fallback;

  // Never surface raw FirestoreErrorInfo JSON or authInfo PII in UI toasts
  if (trimmed.startsWith('{') || trimmed.includes('"authInfo"') || trimmed.includes('"userId"')) {
    try {
      const parsed = JSON.parse(trimmed) as { error?: string };
      const inner = (parsed.error || '').toLowerCase();
      if (inner.includes('permission') || inner.includes('insufficient')) {
        return "Couldn't save to Workspace right now. Please check your connection or sign in again.";
      }
      if (inner.includes('quota')) {
        return 'Daily Workspace sync limit reached. Please try again tomorrow.';
      }
      if (inner.includes('offline') || inner.includes('network')) {
        return 'You appear to be offline. Reconnect to sync with Workspace.';
      }
    } catch {
      // fall through to safe fallback
    }
    return fallback;
  }

  const lower = trimmed.toLowerCase();
  if (lower.includes('permission') || lower.includes('insufficient')) {
    return "Couldn't save to Workspace right now. Please check your connection or sign in again.";
  }
  if (lower.includes('offline') || lower.includes('network')) {
    return 'You appear to be offline. Reconnect to sync with Workspace.';
  }
  if (lower.includes('popup-closed') || lower.includes('cancelled')) {
    return 'Google Sign-In was cancelled. Try again when ready.';
  }
  return fallback;
}

export interface UserProfileDoc {
  uid: string;
  displayName: string;
  county: string;
  bundleActive: boolean;
  bundleReceiptRef?: string;
  businessName?: string;
  companySubtitle?: string;
  companyLogoDataUrl?: string;
  contractorProExpiresAt?: string;
  contractorProReceiptRef?: string;
}

export interface SavedProjectDoc {
  id: string;
  ownerUid: string;
  userId?: string;
  title: string;
  clientFolder?: string;
  mode: string;
  countyCode: string;
  countyName: string;
  soilCode: SoilCodeId;
  roofType: RoofTypeId;
  finishTier: FinishTierId;
  houseType: HouseTypeId;
  bedrooms: number;
  bathrooms: number;
  livingSize: LivingSizeId;
  includeMep: boolean;
  singleTradeQty: number;
  areaLabel: string;
  substructureKsh: number;
  superstructureKsh: number;
  mepKsh: number;
  grandTotalKsh: number;
  tradeSpecs?: TradeSpecsMap;
  appliedSpecLabels?: string[];
  appliedSwaps?: string[];
  storageSource?: 'cloud' | 'local';
  partnerRef?: string;
  quoteNumber?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  materialsKsh?: number;
  labourKsh?: number;
  status?: string;
  receiptRef?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  updatedAtMs?: number;
}

export interface LeadOrderSnapshot {
  mode: string;
  countyCode: string;
  houseType: HouseTypeId;
  bedrooms: number;
  bathrooms: number;
  livingSize: LivingSizeId;
  soilCode: SoilCodeId;
  roofType: RoofTypeId;
  finishTier: FinishTierId;
  includeMep: boolean;
  singleTradeQty: number;
  overrideSqm?: number;
  areaLabel?: string;
}

export interface LeadOrderDoc {
  id: string;
  userId: string | null;
  quoteNumber: string;
  receiptRef?: string;
  customerName?: string;
  email: string;
  phone?: string;
  county: string;
  trade: string;
  project?: string;
  finishTier?: string;
  areaLabel?: string;
  materialsTotal: number;
  labourTotal: number;
  grandTotal: number;
  paidAmountKsh?: number;
  paymentMethod?: 'mpesa' | 'card' | 'none';
  productId?: string;
  partner?: string;
  status: string;
  snapshot?: LeadOrderSnapshot;
  createdAt?: Timestamp;
}

export interface PurchaseReceiptDoc {
  id: string;
  ownerUid: string;
  receiptRef: string;
  email: string;
  productId: ProductId;
  productTitle: string;
  amountKsh: number;
  paymentMethod: 'mpesa' | 'card';
  partnerRef?: string;
  createdAt?: Timestamp;
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (credential?.accessToken) {
    cachedSheetsAccessToken = credential.accessToken;
  }
  await ensureUserProfile(result.user, 'Nairobi');
  return result.user;
}

export async function signInAsOwnerGoogle(): Promise<User> {
  const ownerProvider = new GoogleAuthProvider();
  ownerProvider.setCustomParameters({
    prompt: 'select_account',
    login_hint: ADMIN_EMAIL,
  });
  const result = await signInWithPopup(auth, ownerProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (credential?.accessToken) {
    cachedSheetsAccessToken = credential.accessToken;
  }
  await ensureUserProfile(result.user, 'Nairobi').catch(() => {});
  return result.user;
}

export async function ensureGoogleSheetsAccessToken(): Promise<string> {
  if (cachedSheetsAccessToken) {
    return cachedSheetsAccessToken;
  }
  const result = await signInWithPopup(auth, googleProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error('Could not obtain Google Sheets authorization token.');
  }
  cachedSheetsAccessToken = credential.accessToken;
  await ensureUserProfile(result.user, 'Nairobi');
  return cachedSheetsAccessToken;
}

export function clearCachedSheetsAccessToken(): void {
  cachedSheetsAccessToken = null;
}

export async function signOutUser(): Promise<void> {
  cachedSheetsAccessToken = null;
  await signOut(auth);
}

export async function ensureUserProfile(user: User, county: string): Promise<void> {
  const userRef = doc(db, 'users', user.uid);
  const contactRef = doc(db, 'users', user.uid, 'private', 'contact');
  const path = `users/${user.uid}`;

  let existingExists = false;
  try {
    const existing = await getDoc(userRef);
    existingExists = existing.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (existingExists) {
    return;
  }

  const rawName = (user.displayName || user.email?.split('@')[0] || 'Builder').trim();
  const displayName = (rawName.length >= 2 ? rawName : 'Builder').slice(0, 100);
  const rawCounty = (county || 'Nairobi').trim();
  const safeCounty = (rawCounty.length >= 2 ? rawCounty : 'Nairobi').slice(0, 60);
  const rawEmail = (user.email || 'builder@buildsmart.co.ke').trim();
  const email = (rawEmail.length >= 3 ? rawEmail : 'builder@buildsmart.co.ke').slice(0, 160);

  try {
    const batch = writeBatch(db);
    batch.set(userRef, {
      uid: user.uid,
      displayName,
      county: safeCounty,
      bundleActive: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(contactRef, {
      uid: user.uid,
      email,
      whatsappPhone: '',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function normalizeSavedQuoteDoc(raw: Record<string, unknown>, fallbackId: string): SavedProjectDoc {
  if (typeof raw.grandTotalKsh === 'number' && typeof raw.title === 'string' && raw.title.trim()) {
    return {
      ...(raw as unknown as SavedProjectDoc),
      id: typeof raw.id === 'string' && raw.id ? raw.id : fallbackId,
    };
  }

  const regionName = typeof raw.regionName === 'string' ? raw.regionName : 'Nairobi';
  const matchedCounty =
    COUNTIES.find((c) => regionName.toLowerCase().includes(c.name.toLowerCase())) || COUNTIES[0];
  const tradeId = typeof raw.tradeId === 'string' ? raw.tradeId : '';
  const matchedTrade = TRADES.find((t) => t.id === tradeId);
  const rawFinish = typeof raw.finishTier === 'string' ? raw.finishTier.toLowerCase() : 'standard';
  const finishTier: FinishTierId =
    rawFinish === 'economy' || rawFinish === 'premium' ? rawFinish : 'standard';
  const measurement =
    typeof raw.measurement === 'number' && Number.isFinite(raw.measurement) && raw.measurement > 0
      ? raw.measurement
      : matchedTrade?.defaultQty || 120;
  const unitLabel =
    typeof raw.unitLabel === 'string' && raw.unitLabel.trim()
      ? raw.unitLabel.trim()
      : matchedTrade?.unit || 'm²';
  const grandTotalKsh = Math.max(0, Math.round(Number(raw.grandTotal ?? raw.grandTotalKsh ?? 0)));
  const substructureKsh = Math.round(grandTotalKsh * 0.35);
  const superstructureKsh = Math.max(0, grandTotalKsh - substructureKsh);

  const quoteNumber = typeof raw.quoteNumber === 'string' ? raw.quoteNumber.trim() : '';
  const tradeName =
    typeof raw.tradeName === 'string' && raw.tradeName.trim()
      ? raw.tradeName.trim()
      : matchedTrade?.name || 'Saved Build Quote';
  const title = quoteNumber ? `${quoteNumber} · ${tradeName}` : tradeName;

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : fallbackId,
    ownerUid: typeof raw.ownerUid === 'string' ? raw.ownerUid : '',
    title,
    mode: matchedTrade ? matchedTrade.id : 'space-builder',
    countyCode: matchedCounty.code,
    countyName: matchedCounty.name,
    soilCode: 'red-firm',
    roofType: 'pitched-mabati',
    finishTier,
    houseType: 'bungalow',
    bedrooms: 3,
    bathrooms: 2,
    livingSize: 'standard',
    includeMep: true,
    singleTradeQty: measurement,
    areaLabel: `${measurement} ${unitLabel}`,
    substructureKsh,
    superstructureKsh,
    mepKsh: 0,
    grandTotalKsh,
    partnerRef: typeof raw.partner === 'string' ? raw.partner : undefined,
    quoteNumber: quoteNumber || undefined,
    customerName: typeof raw.customerName === 'string' ? raw.customerName : undefined,
    customerEmail: typeof raw.customerEmail === 'string' ? raw.customerEmail : undefined,
    customerPhone: typeof raw.customerPhone === 'string' ? raw.customerPhone : undefined,
    materialsKsh: typeof raw.materialsTotal === 'number' ? raw.materialsTotal : undefined,
    labourKsh: typeof raw.labourTotal === 'number' ? raw.labourTotal : undefined,
    status: typeof raw.status === 'string' ? raw.status : undefined,
    createdAt: raw.createdAt as Timestamp | undefined,
    updatedAt: raw.updatedAt as Timestamp | undefined,
  };
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfileDoc | null) => void,
  onError: (err: Error) => void
): () => void {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      onData({
        uid: typeof data.uid === 'string' ? data.uid : uid,
        displayName: typeof data.displayName === 'string' ? data.displayName : 'Builder',
        county: typeof data.county === 'string' ? data.county : 'Nairobi',
        bundleActive: Boolean(data.bundleActive),
        bundleReceiptRef:
          typeof data.bundleReceiptRef === 'string' ? data.bundleReceiptRef : undefined,
        businessName: typeof data.businessName === 'string' ? data.businessName : undefined,
        companySubtitle:
          typeof data.companySubtitle === 'string' ? data.companySubtitle : undefined,
        companyLogoDataUrl:
          typeof data.companyLogoDataUrl === 'string' ? data.companyLogoDataUrl : undefined,
        contractorProExpiresAt:
          typeof data.contractorProExpiresAt === 'string'
            ? data.contractorProExpiresAt
            : undefined,
        contractorProReceiptRef:
          typeof data.contractorProReceiptRef === 'string'
            ? data.contractorProReceiptRef
            : undefined,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

const LOCAL_WORKSPACE_EVENT = 'bsk:workspace-local-updated';

function getLocalWorkspaceKey(ownerUid: string): string {
  const safeUid = (ownerUid || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `bsk_workspace_projects_${safeUid}`;
}

export function readLocalWorkspaceProjects(ownerUid: string): SavedProjectDoc[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(getLocalWorkspaceKey(ownerUid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is SavedProjectDoc => Boolean(item && typeof item === 'object' && typeof item.id === 'string'))
      .map((item) => ({
        ...item,
        storageSource: item.storageSource || 'local',
      }));
  } catch {
    return [];
  }
}

function writeLocalWorkspaceProjects(ownerUid: string, list: SavedProjectDoc[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getLocalWorkspaceKey(ownerUid), JSON.stringify(list.slice(0, 50)));
    window.dispatchEvent(new CustomEvent(LOCAL_WORKSPACE_EVENT, { detail: { ownerUid } }));
  } catch {
    // ignore storage quota / privacy errors
  }
}

function upsertLocalWorkspaceProject(ownerUid: string, item: SavedProjectDoc): void {
  const existing = readLocalWorkspaceProjects(ownerUid).filter((p) => p.id !== item.id);
  writeLocalWorkspaceProjects(ownerUid, [item, ...existing]);
}

function removeLocalWorkspaceProject(projectId: string, ownerUid?: string): void {
  if (typeof window === 'undefined') return;
  if (ownerUid) {
    const filtered = readLocalWorkspaceProjects(ownerUid).filter((p) => p.id !== projectId);
    writeLocalWorkspaceProjects(ownerUid, filtered);
    return;
  }
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('bsk_workspace_projects_')) {
        keys.push(k);
      }
    }
    for (const k of keys) {
      const raw = window.localStorage.getItem(k);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const next = parsed.filter((item) => item?.id !== projectId);
        window.localStorage.setItem(k, JSON.stringify(next));
      }
    }
    window.dispatchEvent(new CustomEvent(LOCAL_WORKSPACE_EVENT, { detail: { ownerUid: 'all' } }));
  } catch {
    // ignore storage errors
  }
}

function projectTimestampSec(p: SavedProjectDoc): number {
  if (typeof p.updatedAtMs === 'number' && Number.isFinite(p.updatedAtMs)) {
    return Math.round(p.updatedAtMs / 1000);
  }
  return p.updatedAt?.seconds ?? p.createdAt?.seconds ?? 0;
}

export function subscribeSavedProjects(
  ownerUid: string,
  onData: (projects: SavedProjectDoc[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = 'quotes';
  let active = true;
  let userIdDocs: SavedProjectDoc[] = [];
  let legacyOwnerDocs: SavedProjectDoc[] = [];
  let localDocs: SavedProjectDoc[] = readLocalWorkspaceProjects(ownerUid);

  const emitMerged = () => {
    if (!active) return;
    const merged = new Map<string, SavedProjectDoc>();
    for (const item of localDocs) {
      merged.set(item.id, { ...item, storageSource: 'local' });
    }
    for (const item of legacyOwnerDocs) {
      merged.set(item.id, { ...item, storageSource: 'cloud' });
    }
    for (const item of userIdDocs) {
      merged.set(item.id, { ...item, storageSource: 'cloud' });
    }
    const list = Array.from(merged.values());
    list.sort((a, b) => projectTimestampSec(b) - projectTimestampSec(a));
    onData(list);
  };

  // Immediately hydrate local fallback projects so Workspace is never empty on load
  emitMerged();

  const onLocalUpdate = () => {
    localDocs = readLocalWorkspaceProjects(ownerUid);
    emitMerged();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener(LOCAL_WORKSPACE_EVENT, onLocalUpdate);
  }

  if (!ownerUid || ownerUid === 'guest') {
    return () => {
      active = false;
      if (typeof window !== 'undefined') {
        window.removeEventListener(LOCAL_WORKSPACE_EVENT, onLocalUpdate);
      }
    };
  }

  // Query by userId (compatible with both Console rules & hardened rules)
  const qByUserId = query(collection(db, path), where('userId', '==', ownerUid), limit(50));
  const unsubUserId = onSnapshot(
    qByUserId,
    (snapshot) => {
      userIdDocs = snapshot.docs.map((d) =>
        normalizeSavedQuoteDoc(d.data() as Record<string, unknown>, d.id)
      );
      emitMerged();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );

  // Also fetch legacy ownerUid-only docs silently when rules permit
  const qByOwnerUid = query(collection(db, path), where('ownerUid', '==', ownerUid), limit(50));
  void getDocs(qByOwnerUid)
    .then((snapshot) => {
      if (!active) return;
      legacyOwnerDocs = snapshot.docs.map((d) =>
        normalizeSavedQuoteDoc(d.data() as Record<string, unknown>, d.id)
      );
      emitMerged();
    })
    .catch(() => {
      // Silently skip if external rules strictly enforce userId-only queries
    });

  return () => {
    active = false;
    unsubUserId();
    if (typeof window !== 'undefined') {
      window.removeEventListener(LOCAL_WORKSPACE_EVENT, onLocalUpdate);
    }
  };
}

export function subscribePurchaseReceipts(
  ownerUid: string,
  onData: (receipts: PurchaseReceiptDoc[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = 'purchases';
  const q = query(collection(db, path), where('ownerUid', '==', ownerUid), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as PurchaseReceiptDoc);
      items.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export interface SaveWorkspaceResult {
  id: string;
  syncedToCloud: boolean;
}

export async function saveWorkspaceProject(
  ownerUid: string,
  payload: Omit<SavedProjectDoc, 'id' | 'ownerUid' | 'userId' | 'createdAt' | 'updatedAt' | 'storageSource' | 'updatedAtMs'>
): Promise<SaveWorkspaceResult> {
  const effectiveUid = (ownerUid || 'guest').trim() || 'guest';
  const projectId = `proj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const nowMs = Date.now();

  const sanitizedAppliedSwaps = payload.appliedSwaps?.length
    ? payload.appliedSwaps.slice(0, 12).map((s) => String(s).slice(0, 80))
    : undefined;

  const sanitizedSpecLabels = payload.appliedSpecLabels?.length
    ? payload.appliedSpecLabels.slice(0, 16).map((s) => String(s).slice(0, 120))
    : undefined;

  let sanitizedSpecs: Record<string, string | boolean | number> | undefined;
  if (payload.tradeSpecs && Object.keys(payload.tradeSpecs).length > 0) {
    sanitizedSpecs = {};
    for (const [k, v] of Object.entries(payload.tradeSpecs).slice(0, 16)) {
      if (typeof v === 'boolean') {
        sanitizedSpecs[k.slice(0, 40)] = v;
      } else if (typeof v === 'string') {
        sanitizedSpecs[k.slice(0, 40)] = v.slice(0, 60);
      } else if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        sanitizedSpecs[k.slice(0, 40)] = Math.round(v);
      }
    }
  }

  const rawTitle = (payload.title || 'Saved Build Project').trim();
  const safeTitle = (rawTitle.length >= 2 ? rawTitle : 'Saved Build Project').slice(0, 140);
  const safeClientFolder = payload.clientFolder?.trim()?.slice(0, 60) || undefined;

  const localRecord: SavedProjectDoc = {
    id: projectId,
    ownerUid: effectiveUid,
    userId: effectiveUid,
    title: safeTitle,
    clientFolder: safeClientFolder,
    mode: payload.mode.slice(0, 32),
    countyCode: payload.countyCode.slice(0, 12),
    countyName: payload.countyName.slice(0, 60),
    soilCode: payload.soilCode,
    roofType: payload.roofType,
    finishTier: payload.finishTier,
    houseType: payload.houseType,
    bedrooms: Math.max(1, Math.min(20, Number(payload.bedrooms))),
    bathrooms: Math.max(1, Math.min(20, Number(payload.bathrooms))),
    livingSize: payload.livingSize,
    includeMep: Boolean(payload.includeMep),
    singleTradeQty: Math.max(1, Math.min(100000, Number(payload.singleTradeQty))),
    areaLabel: payload.areaLabel.slice(0, 40),
    substructureKsh: Math.max(0, Math.round(payload.substructureKsh)),
    superstructureKsh: Math.max(0, Math.round(payload.superstructureKsh)),
    mepKsh: Math.max(0, Math.round(payload.mepKsh)),
    grandTotalKsh: Math.max(0, Math.round(payload.grandTotalKsh)),
    tradeSpecs: sanitizedSpecs,
    appliedSpecLabels: sanitizedSpecLabels,
    appliedSwaps: sanitizedAppliedSwaps,
    partnerRef: payload.partnerRef?.trim()?.slice(0, 64) || undefined,
    quoteNumber: payload.quoteNumber?.trim()?.slice(0, 64) || undefined,
    customerName: payload.customerName?.trim()?.slice(0, 120) || undefined,
    customerEmail: payload.customerEmail?.trim()?.slice(0, 160) || undefined,
    customerPhone: payload.customerPhone?.trim()?.slice(0, 24) || undefined,
    materialsKsh:
      typeof payload.materialsKsh === 'number' && Number.isFinite(payload.materialsKsh)
        ? Math.max(0, Math.round(payload.materialsKsh))
        : undefined,
    labourKsh:
      typeof payload.labourKsh === 'number' && Number.isFinite(payload.labourKsh)
        ? Math.max(0, Math.round(payload.labourKsh))
        : undefined,
    status: payload.status?.trim()?.slice(0, 48) || undefined,
    receiptRef: payload.receiptRef?.trim()?.slice(0, 64) || undefined,
    storageSource: 'local',
    updatedAtMs: nowMs,
  };

  if (effectiveUid === 'guest' || !auth.currentUser) {
    upsertLocalWorkspaceProject(effectiveUid, localRecord);
    return { id: projectId, syncedToCloud: false };
  }

  const ref = doc(db, 'quotes', projectId);
  const docData: Record<string, unknown> = {
    id: projectId,
    ownerUid: effectiveUid,
    userId: effectiveUid,
    title: localRecord.title,
    mode: localRecord.mode,
    countyCode: localRecord.countyCode,
    countyName: localRecord.countyName,
    soilCode: localRecord.soilCode,
    roofType: localRecord.roofType,
    finishTier: localRecord.finishTier,
    houseType: localRecord.houseType,
    bedrooms: localRecord.bedrooms,
    bathrooms: localRecord.bathrooms,
    livingSize: localRecord.livingSize,
    includeMep: localRecord.includeMep,
    singleTradeQty: localRecord.singleTradeQty,
    areaLabel: localRecord.areaLabel,
    substructureKsh: localRecord.substructureKsh,
    superstructureKsh: localRecord.superstructureKsh,
    mepKsh: localRecord.mepKsh,
    grandTotalKsh: localRecord.grandTotalKsh,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (localRecord.clientFolder) docData.clientFolder = localRecord.clientFolder;
  if (localRecord.partnerRef) docData.partnerRef = localRecord.partnerRef;
  if (localRecord.quoteNumber) docData.quoteNumber = localRecord.quoteNumber;
  if (localRecord.customerName) docData.customerName = localRecord.customerName;
  if (localRecord.customerEmail) docData.customerEmail = localRecord.customerEmail;
  if (localRecord.customerPhone) docData.customerPhone = localRecord.customerPhone;
  if (typeof localRecord.materialsKsh === 'number') docData.materialsKsh = localRecord.materialsKsh;
  if (typeof localRecord.labourKsh === 'number') docData.labourKsh = localRecord.labourKsh;
  if (localRecord.status) docData.status = localRecord.status;
  if (localRecord.receiptRef) docData.receiptRef = localRecord.receiptRef;
  if (sanitizedSpecs) docData.tradeSpecs = sanitizedSpecs;
  if (sanitizedSpecLabels) docData.appliedSpecLabels = sanitizedSpecLabels;
  if (sanitizedAppliedSwaps) docData.appliedSwaps = sanitizedAppliedSwaps;

  try {
    const batch = writeBatch(db);
    batch.set(ref, docData);
    await batch.commit();
    upsertLocalWorkspaceProject(effectiveUid, { ...localRecord, storageSource: 'cloud' });
    return { id: projectId, syncedToCloud: true };
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.CREATE, `quotes/${projectId}`);
    } catch {
      // Fall back cleanly to local browser Workspace when Firestore rejects or is offline
    }
    upsertLocalWorkspaceProject(effectiveUid, localRecord);
    return { id: projectId, syncedToCloud: false };
  }
}

export async function deleteWorkspaceProject(
  projectId: string,
  ownerUid?: string
): Promise<void> {
  removeLocalWorkspaceProject(projectId, ownerUid);
  if (!auth.currentUser || ownerUid === 'guest') {
    return;
  }
  const ref = doc(db, 'quotes', projectId);
  try {
    await deleteDoc(ref);
  } catch (error) {
    // Only surface Firestore delete failure if the project wasn't purely local
    const wasLocalOnly = ownerUid
      ? readLocalWorkspaceProjects(ownerUid).every((p) => p.id !== projectId)
      : false;
    if (wasLocalOnly) {
      return;
    }
    try {
      handleFirestoreError(error, OperationType.DELETE, `quotes/${projectId}`);
    } catch {
      // Local copy already removed; avoid blocking UI deletion of local fallback entries
    }
  }
}

export async function updateWorkspaceProjectFolder(
  projectId: string,
  clientFolder: string,
  ownerUid = 'guest'
): Promise<void> {
  const safeFolder = clientFolder.trim().slice(0, 60);
  const existingLocal = readLocalWorkspaceProjects(ownerUid);
  const targetLocal = existingLocal.find((p) => p.id === projectId);
  if (targetLocal) {
    upsertLocalWorkspaceProject(ownerUid, {
      ...targetLocal,
      clientFolder: safeFolder || undefined,
      updatedAtMs: Date.now(),
    });
  }

  if (!auth.currentUser || ownerUid === 'guest') {
    return;
  }
  const ref = doc(db, 'quotes', projectId);
  try {
    const batch = writeBatch(db);
    batch.update(ref, {
      clientFolder: safeFolder,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch {
    // keep local folder assignment if cloud rules or connection reject
  }
}

export interface ContractorBrandingProfileInput {
  businessName: string;
  companySubtitle: string;
  companyLogoDataUrl: string;
}

export async function saveContractorBrandingProfile(
  uid: string,
  branding: ContractorBrandingProfileInput
): Promise<boolean> {
  const safeName = branding.businessName.trim().slice(0, 120);
  const safeSubtitle = branding.companySubtitle.trim().slice(0, 120);
  const rawLogo = branding.companyLogoDataUrl.trim();
  const safeLogo =
    rawLogo && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/i.test(rawLogo) && rawLogo.length <= 120000
      ? rawLogo
      : '';

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        `bsk_contractor_branding_${uid || 'guest'}`,
        JSON.stringify({
          businessName: safeName,
          companySubtitle: safeSubtitle,
          companyLogoDataUrl: safeLogo,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }

  if (!auth.currentUser || !uid || uid === 'guest') {
    return false;
  }

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      businessName: safeName,
      companySubtitle: safeSubtitle,
      companyLogoDataUrl: safeLogo,
      role: 'contractor',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return true;
  } catch {
    return false;
  }
}

export async function recordVerifiedPurchase(
  ownerUid: string,
  receipt: {
    receiptRef: string;
    email: string;
    productId: ProductId;
    productTitle: string;
    amountKsh: number;
    paymentMethod: 'mpesa' | 'card';
    partnerRef?: string;
  }
): Promise<string> {
  const purchaseId = `pur_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const purchaseRef = doc(db, 'purchases', purchaseId);

  const docData: Record<string, unknown> = {
    id: purchaseId,
    ownerUid,
    receiptRef: receipt.receiptRef.slice(0, 64),
    email: receipt.email.slice(0, 160),
    productId: receipt.productId,
    productTitle: receipt.productTitle.slice(0, 140),
    amountKsh: receipt.amountKsh,
    paymentMethod: receipt.paymentMethod,
    createdAt: serverTimestamp(),
  };

  if (receipt.partnerRef?.trim()) {
    docData.partnerRef = receipt.partnerRef.trim().slice(0, 64);
  }

  try {
    const batch = writeBatch(db);
    batch.set(purchaseRef, docData);
    if (
      receipt.productId === 'builder-pass-30d' ||
      receipt.productId === 'builder-pass-upgrade'
    ) {
      const userRef = doc(db, 'users', ownerUid);
      batch.update(userRef, {
        bundleActive: true,
        bundleReceiptRef: receipt.receiptRef.slice(0, 64),
        updatedAt: serverTimestamp(),
      });
    } else if (receipt.productId === 'contractor-pro-30d') {
      const userRef = doc(db, 'users', ownerUid);
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      batch.update(userRef, {
        bundleActive: true,
        bundleReceiptRef: receipt.receiptRef.slice(0, 64),
        contractorProExpiresAt: expiresAt,
        contractorProReceiptRef: receipt.receiptRef.slice(0, 64),
        role: 'contractor',
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return purchaseId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `purchases/${purchaseId}`);
  }
}

export interface QsReviewRequestPayload {
  name: string;
  whatsappPhone: string;
  countyCode: string;
  countyName: string;
  projectType: string;
  savedQuoteId?: string;
  notes?: string;
}

export async function submitQsReviewRequest(
  payload: QsReviewRequestPayload
): Promise<string> {
  const requestId = `qsr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const ref = doc(db, 'qs_requests', requestId);
  const currentUid = auth.currentUser?.uid ?? null;

  const docData: Record<string, unknown> = {
    id: requestId,
    userId: currentUid,
    name: payload.name.trim().slice(0, 100),
    whatsappPhone: payload.whatsappPhone.trim().slice(0, 24),
    countyCode: payload.countyCode.trim().slice(0, 12),
    countyName: payload.countyName.trim().slice(0, 60),
    projectType: payload.projectType.trim().slice(0, 80),
    status: 'new',
    createdAt: serverTimestamp(),
  };

  if (payload.savedQuoteId?.trim()) {
    docData.savedQuoteId = payload.savedQuoteId.trim().slice(0, 128);
  }
  if (payload.notes?.trim()) {
    docData.notes = payload.notes.trim().slice(0, 600);
  }

  try {
    const batch = writeBatch(db);
    batch.set(ref, docData);
    await batch.commit();
    return requestId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `qs_requests/${requestId}`);
  }
}

export async function fetchAdminLeads(): Promise<LeadOrderDoc[]> {
  try {
    let snap;
    try {
      snap = await getDocs(query(collection(db, 'leads'), orderBy('createdAt', 'desc'), limit(200)));
    } catch {
      snap = await getDocs(query(collection(db, 'leads'), limit(200)));
    }
    const items = snap.docs.map((d) => {
      const raw = d.data() as Record<string, unknown>;
      return {
        ...(raw as unknown as LeadOrderDoc),
        id: typeof raw.id === 'string' && raw.id ? raw.id : d.id,
      };
    });
    items.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'leads');
  }
}

export async function fetchAdminQuotes(): Promise<SavedProjectDoc[]> {
  try {
    let snap;
    try {
      snap = await getDocs(query(collection(db, 'quotes'), orderBy('createdAt', 'desc'), limit(200)));
    } catch {
      snap = await getDocs(query(collection(db, 'quotes'), limit(200)));
    }
    const items = snap.docs.map((d) =>
      normalizeSavedQuoteDoc(d.data() as Record<string, unknown>, d.id)
    );
    items.sort(
      (a, b) =>
        (b.updatedAt?.seconds ?? b.createdAt?.seconds ?? 0) -
        (a.updatedAt?.seconds ?? a.createdAt?.seconds ?? 0)
    );
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'quotes');
  }
}
