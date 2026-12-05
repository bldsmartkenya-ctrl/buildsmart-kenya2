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
  getFirestore,
  limit,
  onSnapshot,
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

export const SCOPES = ['https://www.googleapis.com/auth/spreadsheets'] as const;

const GITHUB_PROD_FIREBASE_CONFIG = {
  projectId: 'woven-benefit-307208',
  appId: '1:576690618517:web:76e356797b626429ee1b9c',
  apiKey: 'AIzaSyDYzcK9Q8CZFCj7xlMYVdV1uS4KrGy8lK0',
  authDomain: 'woven-benefit-307208.firebaseapp.com',
  firestoreDatabaseId: 'ai-studio-buildsmartkenya-da0f2eed-69f0-4f70-9cfe-a050b7a3c898',
  storageBucket: 'woven-benefit-307208.firebasestorage.app',
  messagingSenderId: '576690618517',
};

const env = import.meta.env as Record<string, string | undefined>;
const hasEnvFirebase = Boolean(env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_PROJECT_ID);
const isAiStudioPreviewHost =
  typeof window !== 'undefined' &&
  /(^|\.)(run\.app|ai\.studio|localhost|127\.0\.0\.1)$/i.test(window.location.hostname);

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
  ? env.VITE_FIREBASE_DATABASE_ID || undefined
  : (resolvedFirebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;

const app = initializeApp(resolvedFirebaseConfig);
export const db = resolvedDatabaseId
  ? getFirestore(app, resolvedDatabaseId)
  : getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
for (const scope of SCOPES) {
  googleProvider.addScope(scope);
}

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
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export interface UserProfileDoc {
  uid: string;
  displayName: string;
  county: string;
  bundleActive: boolean;
  bundleReceiptRef?: string;
}

export interface SavedProjectDoc {
  id: string;
  ownerUid: string;
  title: string;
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
  partnerRef?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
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
  try {
    const existing = await getDoc(userRef);
    if (existing.exists()) {
      return;
    }
    const displayName = (user.displayName || user.email?.split('@')[0] || 'Builder').slice(0, 100);
    const email = (user.email || 'builder@buildsmart.co.ke').slice(0, 160);
    const batch = writeBatch(db);
    batch.set(userRef, {
      uid: user.uid,
      displayName,
      county: county.slice(0, 60),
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
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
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

export function subscribeSavedProjects(
  ownerUid: string,
  onData: (projects: SavedProjectDoc[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = 'quotes';
  const q = query(collection(db, path), where('ownerUid', '==', ownerUid), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) =>
        normalizeSavedQuoteDoc(d.data() as Record<string, unknown>, d.id)
      );
      items.sort((a, b) => (b.updatedAt?.seconds ?? 0) - (a.updatedAt?.seconds ?? 0));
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

export async function saveWorkspaceProject(
  ownerUid: string,
  payload: Omit<SavedProjectDoc, 'id' | 'ownerUid' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const projectId = `proj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const ref = doc(db, 'quotes', projectId);

  const docData: Record<string, unknown> = {
    id: projectId,
    ownerUid,
    title: payload.title.slice(0, 140),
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
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (payload.partnerRef?.trim()) {
    docData.partnerRef = payload.partnerRef.trim().slice(0, 64);
  }

  try {
    const batch = writeBatch(db);
    batch.set(ref, docData);
    await batch.commit();
    return projectId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `quotes/${projectId}`);
  }
}

export async function deleteWorkspaceProject(projectId: string): Promise<void> {
  const ref = doc(db, 'quotes', projectId);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `quotes/${projectId}`);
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
    if (receipt.productId === 'builder-pass-30d') {
      const userRef = doc(db, 'users', ownerUid);
      batch.update(userRef, {
        bundleActive: true,
        bundleReceiptRef: receipt.receiptRef.slice(0, 64),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return purchaseId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `purchases/${purchaseId}`);
  }
}
