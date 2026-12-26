import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import {
  createOrSyncUserAccount,
  fetchUserAccount,
  updateUserPreferencesDoc,
  updateUserPublicProfileDoc,
} from '../services/firestoreService';
import {
  CountryCode,
  CurrencyCode,
  LanguageCode,
  UserPrivateInfo,
  UserPublicProfile,
} from '../types/marketplace';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  profile: UserPublicProfile | null;
  privateInfo: UserPrivateInfo | null;
  profileLoading: boolean;
  signUpWithEmail: (params: {
    displayName: string;
    email: string;
    password: string;
    country: CountryCode;
    city: string;
    termsAccepted: boolean;
    preferredCurrency: CurrencyCode;
    preferredLanguage: LanguageCode;
  }) => Promise<{ verificationSent: boolean }>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signInWithGoogle: (params: {
    country: CountryCode;
    city: string;
    termsAccepted: boolean;
    preferredCurrency: CurrencyCode;
    preferredLanguage: LanguageCode;
  }) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshAccount: () => Promise<void>;
  updateAccountProfile: (updates: {
    displayName: string;
    country: CountryCode;
    city: string;
    bio: string;
  }) => Promise<void>;
  updateAccountPreferences: (updates: {
    preferredCurrency: CurrencyCode;
    preferredLanguage: LanguageCode;
  }) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserPublicProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const authActionInFlightRef = useRef(false);

  const loadAccountDocs = useCallback(async (firebaseUser: User) => {
    setProfileLoading(true);
    try {
      const { publicProfile, privateInfo: priv } = await fetchUserAccount(firebaseUser.uid);
      if (publicProfile && priv) {
        setProfile(publicProfile);
        setPrivateInfo(priv);
      } else {
        // Ensure Firestore docs exist if user authenticated before profile sync finished
        const providerId = firebaseUser.providerData[0]?.providerId;
        const synced = await createOrSyncUserAccount({
          uid: firebaseUser.uid,
          displayName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Member',
          email: firebaseUser.email || 'member@mineedlaeed.app',
          country: 'Jordan',
          city: 'Amman',
          authProvider: providerId === 'google.com' ? 'google' : 'email',
          photoURL: firebaseUser.photoURL || '',
          preferredCurrency: 'USD',
          preferredLanguage: 'en',
          termsAccepted: true,
        });
        setProfile(synced.publicProfile);
        setPrivateInfo(synced.privateInfo);
      }
    } catch (err) {
      console.error('Failed to load Firestore account profile:', err);
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        if (!authActionInFlightRef.current) {
          void loadAccountDocs(firebaseUser);
        }
      } else {
        setProfile(null);
        setPrivateInfo(null);
        setProfileLoading(false);
      }
    });
    return unsubscribe;
  }, [loadAccountDocs]);

  const signUpWithEmail = useCallback(
    async (params: {
      displayName: string;
      email: string;
      password: string;
      country: CountryCode;
      city: string;
      termsAccepted: boolean;
      preferredCurrency: CurrencyCode;
      preferredLanguage: LanguageCode;
    }) => {
      const cleanEmail = params.email.trim().toLowerCase();
      const cleanName = params.displayName.trim();

      authActionInFlightRef.current = true;
      try {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, params.password);
        await updateProfile(cred.user, { displayName: cleanName });

        const synced = await createOrSyncUserAccount({
          uid: cred.user.uid,
          displayName: cleanName,
          email: cleanEmail,
          country: params.country,
          city: params.city,
          authProvider: 'email',
          photoURL: '',
          preferredCurrency: params.preferredCurrency,
          preferredLanguage: params.preferredLanguage,
          termsAccepted: params.termsAccepted,
        });

        setProfile(synced.publicProfile);
        setPrivateInfo(synced.privateInfo);

        let verificationSent = false;
        try {
          await sendEmailVerification(cred.user);
          verificationSent = true;
        } catch (verifyErr) {
          console.warn('Email verification notice could not be sent:', verifyErr);
        }

        return { verificationSent };
      } finally {
        authActionInFlightRef.current = false;
      }
    },
    []
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const cleanEmail = email.trim().toLowerCase();
      authActionInFlightRef.current = true;
      try {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        await loadAccountDocs(cred.user);
      } finally {
        authActionInFlightRef.current = false;
      }
    },
    [loadAccountDocs]
  );

  const signInWithGoogle = useCallback(
    async (params: {
      country: CountryCode;
      city: string;
      termsAccepted: boolean;
      preferredCurrency: CurrencyCode;
      preferredLanguage: LanguageCode;
    }) => {
      authActionInFlightRef.current = true;
      try {
        const cred = await signInWithPopup(auth, googleProvider);
        const fbUser = cred.user;
        const synced = await createOrSyncUserAccount({
          uid: fbUser.uid,
          displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Member',
          email: fbUser.email || 'google-user@mineedlaeed.app',
          country: params.country,
          city: params.city,
          authProvider: 'google',
          photoURL: fbUser.photoURL || '',
          preferredCurrency: params.preferredCurrency,
          preferredLanguage: params.preferredLanguage,
          termsAccepted: params.termsAccepted,
        });
        setProfile(synced.publicProfile);
        setPrivateInfo(synced.privateInfo);
      } finally {
        authActionInFlightRef.current = false;
      }
    },
    []
  );

  const sendPasswordReset = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim().toLowerCase());
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  }, []);

  const refreshAccount = useCallback(async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    setUser(auth.currentUser);
    await loadAccountDocs(auth.currentUser);
  }, [loadAccountDocs]);

  const updateAccountProfile = useCallback(
    async (updates: {
      displayName: string;
      country: CountryCode;
      city: string;
      bio: string;
    }) => {
      if (!auth.currentUser) return;
      await updateProfile(auth.currentUser, { displayName: updates.displayName.trim() });
      await updateUserPublicProfileDoc(auth.currentUser.uid, updates);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              displayName: updates.displayName.trim(),
              country: updates.country,
              city: updates.city,
              bio: updates.bio.trim(),
            }
          : prev
      );
    },
    []
  );

  const updateAccountPreferences = useCallback(
    async (updates: {
      preferredCurrency: CurrencyCode;
      preferredLanguage: LanguageCode;
    }) => {
      if (!auth.currentUser) return;
      await updateUserPreferencesDoc(auth.currentUser.uid, updates);
      setPrivateInfo((prev) =>
        prev
          ? {
              ...prev,
              preferredCurrency: updates.preferredCurrency,
              preferredLanguage: updates.preferredLanguage,
            }
          : prev
      );
    },
    []
  );

  const logout = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
    setPrivateInfo(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        profile,
        privateInfo,
        profileLoading,
        signUpWithEmail,
        signInWithEmail,
        signInWithGoogle,
        sendPasswordReset,
        resendVerificationEmail,
        refreshAccount,
        updateAccountProfile,
        updateAccountPreferences,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
