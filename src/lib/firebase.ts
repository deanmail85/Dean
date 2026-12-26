import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_AUTH_PROVIDERS_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`;

const app = initializeApp(firebaseConfig);
// CRITICAL: Explicitly pass firestoreDatabaseId from firebase-applet-config.json
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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

// Validate Firestore connection once on app boot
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

export interface MappedAuthError {
  code: string;
  message: string;
  requiresEmailProviderEnable?: boolean;
}

export function mapFirebaseAuthError(error: unknown, lang: 'en' | 'ar' = 'en'): MappedAuthError {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : 'auth/unknown';

  const isAr = lang === 'ar';

  switch (code) {
    case 'auth/operation-not-allowed':
      return {
        code,
        requiresEmailProviderEnable: true,
        message: isAr
          ? 'تسجيل الحساب بالبريد الإلكتروني وكلمة المرور غير مفعّل بعد في لوحة تحكم Firebase لهذا المشروع.'
          : 'Email/Password sign-up is not enabled yet in Firebase Authentication for this project.',
      };
    case 'auth/email-already-in-use':
      return {
        code,
        message: isAr
          ? 'هذا البريد الإلكتروني مسجل مسبقاً. يرجى تسجيل الدخول بدلاً من ذلك.'
          : 'An account with this email already exists. Try signing in instead.',
      };
    case 'auth/invalid-email':
      return {
        code,
        message: isAr ? 'صيغة البريد الإلكتروني غير صالحة.' : 'Please enter a valid email address.',
      };
    case 'auth/weak-password':
      return {
        code,
        message: isAr
          ? 'كلمة المرور ضعيفة. يرجى استخدام 8 أحرف على الأقل.'
          : 'Password is too weak. Please use at least 8 characters.',
      };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return {
        code,
        message: isAr
          ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة.'
          : 'Incorrect email address or password.',
      };
    case 'auth/popup-closed-by-user':
      return {
        code,
        message: isAr
          ? 'تم إغلاق نافذة تسجيل الدخول بـ Google قبل إتمام العملية.'
          : 'The Google sign-in window was closed before finishing.',
      };
    case 'auth/popup-blocked':
      return {
        code,
        message: isAr
          ? 'قام المتصفح بحظر النافذة المنبثقة. يرجى السماح بالنوافذ المنبثقة والمحاولة مجدداً.'
          : 'Your browser blocked the Google sign-in popup. Please allow popups and try again.',
      };
    case 'auth/too-many-requests':
      return {
        code,
        message: isAr
          ? 'محاولات كثيرة جداً. يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.'
          : 'Too many attempts. Please wait a moment before trying again.',
      };
    case 'auth/network-request-failed':
      return {
        code,
        message: isAr
          ? 'تعذر الاتصال بالشبكة. تحقق من الإنترنت وحاول مجدداً.'
          : 'Network error. Please check your internet connection and try again.',
      };
    default:
      return {
        code,
        message:
          error instanceof Error && error.message
            ? error.message
            : isAr
              ? 'حدث خطأ غير متوقع أثناء المصادقة.'
              : 'An unexpected authentication error occurred.',
      };
  }
}
