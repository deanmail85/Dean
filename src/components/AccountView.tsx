import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  LogOut,
  MailCheck,
  MapPin,
  Pencil,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { COUNTRY_META } from '../data/catalog';
import {
  deleteListingDoc,
  fetchUserListings,
  markListingSoldDoc,
  relistListingDoc,
} from '../services/firestoreService';
import {
  CountryCode,
  CurrencyCode,
  LanguageCode,
  MarketplaceListing,
} from '../types/marketplace';
import {
  COUNTRIES_AND_CITIES,
  CURRENCY_CONFIG,
  formatPrice,
  getInitials,
} from '../utils/validation';
import { ConfirmDialog } from './ConfirmDialog';
import { EditListingModal } from './EditListingModal';
import { ProductMedia } from './ProductMedia';

interface AccountViewProps {
  lang: LanguageCode;
  currency: CurrencyCode;
  onChangeCurrency: (curr: CurrencyCode) => void;
  onChangeLang: (lang: LanguageCode) => void;
  onOpenAuth: (tab: 'signup' | 'signin') => void;
  onOpenLegal: (docType: 'terms' | 'privacy') => void;
  onListingsChanged: () => void;
}

const COUNTRIES: CountryCode[] = ['Syria', 'Lebanon', 'Jordan', 'Iraq'];

export function AccountView({
  lang,
  currency,
  onChangeCurrency,
  onChangeLang,
  onOpenAuth,
  onOpenLegal,
  onListingsChanged,
}: AccountViewProps) {
  const {
    user,
    authReady,
    profile,
    privateInfo,
    profileLoading,
    updateAccountProfile,
    resendVerificationEmail,
    refreshAccount,
    logout,
  } = useAuth();
  const isAr = lang === 'ar';

  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editCountry, setEditCountry] = useState<CountryCode>('Jordan');
  const [editCity, setEditCity] = useState('Amman');
  const [editBio, setEditBio] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);

  const [myListings, setMyListings] = useState<MarketplaceListing[]>([]);
  const [listingsTab, setListingsTab] = useState<'active' | 'sold'>('active');
  const [loadingListings, setLoadingListings] = useState(false);
  const [editingListing, setEditingListing] = useState<MarketplaceListing | null>(null);
  const [deletingListing, setDeletingListing] = useState<MarketplaceListing | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [resendingVerify, setResendingVerify] = useState(false);
  const [verifyNotice, setVerifyNotice] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setEditName(profile.displayName);
      setEditCountry(profile.country);
      setEditCity(profile.city);
      setEditBio(profile.bio);
    }
  }, [profile]);

  useEffect(() => {
    const cities = COUNTRIES_AND_CITIES[editCountry];
    if (!cities.includes(editCity)) {
      setEditCity(cities[0]);
    }
  }, [editCountry, editCity]);

  useEffect(() => {
    if (!user) {
      setMyListings([]);
      return;
    }
    let cancelled = false;
    setLoadingListings(true);
    fetchUserListings(user.uid)
      .then((rows) => {
        if (!cancelled) setMyListings(rows);
      })
      .catch((err) => console.error(err))
      .finally(() => {
        if (!cancelled) setLoadingListings(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editName.trim().length < 2) return;
    setSavingProfile(true);
    setProfileNotice(null);
    try {
      await updateAccountProfile({
        displayName: editName,
        country: editCountry,
        city: editCity,
        bio: editBio,
      });
      setEditing(false);
      setProfileNotice(isAr ? 'تم تحديث ملفك الشخصي في قاعدة البيانات.' : 'Profile saved to database.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCurrencyChange = (nextCurrency: CurrencyCode) => {
    onChangeCurrency(nextCurrency);
  };

  const handleMarkSold = async (id: string) => {
    await markListingSoldDoc(id);
    setMyListings((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: 'sold' } : item))
    );
    setProfileNotice(isAr ? 'تم نقل الإعلان إلى المباعة.' : 'Listing marked as sold.');
    onListingsChanged();
  };

  const handleRelist = async (id: string) => {
    await relistListingDoc(id);
    setMyListings((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: 'active' } : item))
    );
    setProfileNotice(isAr ? 'تمت إعادة نشر الإعلان في السوق.' : 'Listing is back live in the marketplace.');
    onListingsChanged();
  };

  const handleConfirmDelete = async () => {
    if (!deletingListing) return;
    setDeletingBusy(true);
    try {
      await deleteListingDoc(deletingListing.id);
      setMyListings((prev) => prev.filter((item) => item.id !== deletingListing.id));
      setProfileNotice(
        isAr ? `تم حذف "${deletingListing.title}".` : `"${deletingListing.title}" deleted.`
      );
      setDeletingListing(null);
      onListingsChanged();
    } finally {
      setDeletingBusy(false);
    }
  };

  const handleEditSaved = (updated: MarketplaceListing) => {
    setMyListings((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    setEditingListing(null);
    setProfileNotice(
      isAr ? `تم حفظ تعديلات "${updated.title}".` : `Saved updates to "${updated.title}".`
    );
    onListingsChanged();
  };

  const handleResendVerify = async () => {
    setResendingVerify(true);
    setVerifyNotice(null);
    try {
      await resendVerificationEmail();
      setVerifyNotice(
        isAr
          ? 'تم إرسال رسالة تحقق جديدة إلى بريدك الإلكتروني.'
          : 'Verification email sent. Check your inbox and then click Refresh status.'
      );
    } catch {
      setVerifyNotice(
        isAr
          ? 'يرجى الانتظار قليلاً قبل إعادة إرسال رابط التحقق.'
          : 'Please wait a moment before requesting another verification email.'
      );
    } finally {
      setResendingVerify(false);
    }
  };

  if (!authReady || (user && profileLoading && !profile)) {
    return (
      <div className="max-w-4xl mx-auto py-16 flex items-center justify-center gap-3 text-sm text-slate-500">
        <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
        <span>{isAr ? 'جاري تحميل بيانات الحساب...' : 'Loading account...'}</span>
      </div>
    );
  }

  // Signed-out Account screen
  if (!user) {
    return (
      <section className="max-w-4xl mx-auto space-y-8">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            {isAr ? 'حسابي' : 'Account'}
          </h1>
          <div className="flex items-center gap-4 text-xs font-medium text-slate-600 dark:text-slate-400">
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="hover:text-slate-900 dark:hover:text-slate-100 hover:underline"
            >
              {isAr ? 'الشروط والأحكام' : 'Terms'}
            </button>
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="hover:text-slate-900 dark:hover:text-slate-100 hover:underline"
            >
              {isAr ? 'الخصوصية' : 'Privacy'}
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 sm:p-10">
          <div className="max-w-xl space-y-4">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
              {isAr
                ? 'انضم إلى سوق من إيد لإيد بحساب موثق'
                : 'Create your MinEedLaEed account'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {isAr
                ? 'أنشئ حساباً جديداً عبر Google أو بريدك الإلكتروني لحفظ إعلاناتك، التواصل مع البائعين في سوريا ولبنان والأردن والعراق، وإدارة مبيعاتك من أي جهاز.'
                : 'Sign up with Google or a new email address to save listings, message buyers and sellers across Syria, Lebanon, Jordan, and Iraq, and sync your account securely with Firebase.'}
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onOpenAuth('signup')}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors inline-flex items-center gap-2 whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4" />
                {isAr ? 'إنشاء حساب جديد' : 'Create Account'}
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('signin')}
                className="px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-semibold transition-colors whitespace-nowrap"
              >
                {isAr ? 'تسجيل الدخول' : 'Sign In'}
              </button>
            </div>
          </div>
        </div>

        {/* Regional preferences */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-center justify-between gap-4">
            <div>
              <label
                htmlFor="guest-currency-select"
                className="block text-sm font-semibold text-slate-900 dark:text-slate-100"
              >
                {isAr ? 'العملة' : 'Currency'}
              </label>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isAr ? 'سوريا · لبنان · الأردن · العراق' : 'Syria · Lebanon · Jordan · Iraq'}
              </p>
            </div>
            <select
              id="guest-currency-select"
              value={currency}
              onChange={(e) => void handleCurrencyChange(e.target.value as CurrencyCode)}
              className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              {(Object.keys(CURRENCY_CONFIG) as CurrencyCode[]).map((code) => (
                <option key={code} value={code}>
                  {isAr ? CURRENCY_CONFIG[code].labelAr : CURRENCY_CONFIG[code].labelEn}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {isAr ? 'اللغة' : 'Language'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isAr ? 'واجهة ثنائية اللغة (العربية / الإنجليزية)' : 'Bilingual English & Arabic (RTL)'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onChangeLang(isAr ? 'en' : 'ar')}
              className="px-4 py-2 text-sm font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              {isAr ? 'English' : 'العربية'}
            </button>
          </div>
        </div>
      </section>
    );
  }

  const activeItems = myListings.filter((i) => i.status === 'active');
  const soldItems = myListings.filter((i) => i.status === 'sold');
  const shownItems = listingsTab === 'active' ? activeItems : soldItems;
  const displayName = profile?.displayName || user.displayName || 'Member';
  const email = privateInfo?.email || user.email || '';

  return (
    <section className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          {isAr ? 'حسابي' : 'Account'}
        </h1>
        <button
          type="button"
          onClick={() => void logout()}
          className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <LogOut className="w-4 h-4" />
          {isAr ? 'تسجيل الخروج' : 'Sign Out'}
        </button>
      </div>

      {/* Email Verification Prompt for Email/Password accounts */}
      {!user.emailVerified && profile?.authProvider === 'email' && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-amber-900 dark:text-amber-200">
            <MailCheck className="w-5 h-5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="font-semibold">
                {isAr ? 'تحقق من بريدك الإلكتروني لتوثيق حسابك' : 'Verify your email address'}
              </p>
              <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">
                {verifyNotice ||
                  (isAr
                    ? `حسابك محفوظ في قاعدة البيانات (${email}). اضغط على الرابط في بريدك لإكمال التوثيق.`
                    : `Your account is saved in Firestore (${email}). Open the link we sent to verify your email.`)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleResendVerify()}
              disabled={resendingVerify}
              className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold whitespace-nowrap"
            >
              {resendingVerify
                ? isAr
                  ? 'جاري الإرسال...'
                  : 'Sending...'
                : isAr
                  ? 'إعادة الإرسال'
                  : 'Resend Email'}
            </button>
            <button
              type="button"
              onClick={() => void refreshAccount()}
              aria-label="Refresh verification status"
              className="p-1.5 rounded-lg border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/40"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {profileNotice && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 p-3.5 text-sm text-emerald-800 dark:text-emerald-200 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{profileNotice}</span>
        </div>
      )}

      {/* Profile Header Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {profile?.photoURL ? (
              <img
                src={profile.photoURL}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-full object-cover border border-slate-200 dark:border-slate-700"
              />
            ) : (
              <div className="w-16 h-16 rounded-full bg-emerald-600 text-white text-xl font-bold flex items-center justify-center shrink-0">
                {getInitials(displayName)}
              </div>
            )}
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                {displayName}
                {user.emailVerified && (
                  <ShieldCheck className="w-5 h-5 text-emerald-600" aria-label="Verified account" />
                )}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                {profile?.city || 'Amman'},{' '}
                {profile?.country
                  ? isAr
                    ? COUNTRY_META[profile.country].labelAr
                    : profile.country
                  : 'Jordan'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {email} ·{' '}
                {profile?.authProvider === 'google'
                  ? 'Google Account'
                  : isAr
                    ? 'حساب بريد إلكتروني'
                    : 'Email Account'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setEditing((prev) => !prev)}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap self-start sm:self-center"
          >
            {editing
              ? isAr
                ? 'إلغاء'
                : 'Cancel'
              : isAr
                ? 'تعديل الملف الشخصي'
                : 'Edit Profile'}
          </button>
        </div>

        {profile?.bio && !editing && (
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {profile.bio}
          </p>
        )}

        {/* Stats row */}
        <div className="grid grid-cols-3 divide-x rtl:divide-x-reverse divide-slate-200 dark:divide-slate-800 rounded-xl bg-slate-50 dark:bg-slate-950/60 py-4 text-center">
          <div>
            <p className="text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {activeItems.length}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isAr ? 'إعلانات نشطة' : 'Active'}
            </p>
          </div>
          <div>
            <p className="text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {soldItems.length}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isAr ? 'تم بيعها' : 'Sold'}
            </p>
          </div>
          <div>
            <p className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {user.emailVerified ? (isAr ? 'موثق' : 'Verified') : isAr ? 'قيد التحقق' : 'Pending'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isAr ? 'حالة البريد' : 'Email Status'}
            </p>
          </div>
        </div>

        {/* Inline Profile Editor */}
        {editing && (
          <form
            onSubmit={handleSaveProfile}
            className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="edit-display-name"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  {isAr ? 'الاسم الكامل' : 'Full Name'}
                </label>
                <input
                  id="edit-display-name"
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-country"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  {isAr ? 'الدولة' : 'Country'}
                </label>
                <select
                  id="edit-country"
                  value={editCountry}
                  onChange={(e) => setEditCountry(e.target.value as CountryCode)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c} value={c}>
                      {isAr ? COUNTRY_META[c].labelAr : c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="edit-city"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  {isAr ? 'المدينة' : 'City'}
                </label>
                <select
                  id="edit-city"
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  {COUNTRIES_AND_CITIES[editCountry].map((ct) => (
                    <option key={ct} value={ct}>
                      {ct}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label
                htmlFor="edit-bio"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                {isAr ? 'نبذة قصيرة' : 'Bio'}
              </label>
              <textarea
                id="edit-bio"
                rows={2}
                maxLength={300}
                value={editBio}
                onChange={(e) => setEditBio(e.target.value)}
                placeholder={
                  isAr
                    ? 'أضف نبذة عنك وعن أحياء التسليم المفضلة لديك...'
                    : 'Tell buyers about your preferred meetup neighborhoods...'
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingProfile}
                className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center gap-2"
              >
                {savingProfile && <Loader2 className="w-4 h-4 animate-spin" />}
                {isAr ? 'حفظ التغييرات' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Preferences Row */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <label
            htmlFor="account-currency-select"
            className="block text-sm font-semibold text-slate-900 dark:text-slate-100"
          >
            {isAr ? 'العملة المفضلة (محفوظة في حسابك)' : 'Preferred Currency (Synced to Account)'}
          </label>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isAr ? 'سوريا · لبنان · الأردن · العراق' : 'Syria · Lebanon · Jordan · Iraq'}
          </p>
        </div>
        <select
          id="account-currency-select"
          value={currency}
          onChange={(e) => void handleCurrencyChange(e.target.value as CurrencyCode)}
          className="px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
        >
          {(Object.keys(CURRENCY_CONFIG) as CurrencyCode[]).map((code) => (
            <option key={code} value={code}>
              {isAr ? CURRENCY_CONFIG[code].labelAr : CURRENCY_CONFIG[code].labelEn}
            </option>
          ))}
        </select>
      </div>

      {/* User's Active / Sold Listings */}
      <div className="space-y-4">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 w-fit">
          <button
            type="button"
            onClick={() => setListingsTab('active')}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
              listingsTab === 'active'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {isAr ? `للبيع (${activeItems.length})` : `Selling (${activeItems.length})`}
          </button>
          <button
            type="button"
            onClick={() => setListingsTab('sold')}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
              listingsTab === 'sold'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {isAr ? `المباعة (${soldItems.length})` : `Sold (${soldItems.length})`}
          </button>
        </div>

        {loadingListings ? (
          <div className="py-10 text-center text-sm text-slate-500">
            {isAr ? 'جاري تحميل إعلاناتك...' : 'Loading your listings...'}
          </div>
        ) : shownItems.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {listingsTab === 'active'
                ? isAr
                  ? 'لا توجد لديك إعلانات نشطة بعد'
                  : 'You have no active listings yet'
                : isAr
                  ? 'لا توجد إعلانات مباعة بعد'
                  : 'No sold items yet'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {isAr
                ? 'انتقل إلى "أضف إعلان" لنشر أول منتج لك في قاعدة البيانات.'
                : 'Use Post Item in the top bar to publish your first listing to the database.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {shownItems.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col"
              >
                <ProductMedia
                  imageUrl={item.imageUrl}
                  preset={item.imagePreset}
                  title={item.title}
                  className="aspect-[4/3] w-full"
                />
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <p className="text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                      {formatPrice(item.priceUsd, currency, lang)}
                    </p>
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 mt-0.5 line-clamp-1">
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {item.city}, {item.country}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    {item.status === 'active' ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingListing(item)}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          {isAr ? 'تعديل' : 'Edit'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleMarkSold(item.id)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-xs font-semibold whitespace-nowrap"
                        >
                          {isAr ? 'تحديد كمباع' : 'Mark as Sold'}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleRelist(item.id)}
                        className="px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        {isAr ? 'إعادة النشر' : 'Relist'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeletingListing(item)}
                      aria-label={`Delete ${item.title}`}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <EditListingModal
        listing={editingListing}
        uid={user.uid}
        lang={lang}
        onClose={() => setEditingListing(null)}
        onSaved={handleEditSaved}
      />

      <ConfirmDialog
        open={deletingListing !== null}
        title={isAr ? 'حذف الإعلان نهائياً؟' : 'Delete listing permanently?'}
        description={
          deletingListing
            ? isAr
              ? `سيتم حذف "${deletingListing.title}" وصوره من السوق ولا يمكن التراجع عن هذا الإجراء.`
              : `"${deletingListing.title}" and its photos will be permanently removed from MinEedLaEed.`
            : ''
        }
        confirmLabel={isAr ? 'حذف الإعلان' : 'Delete Listing'}
        lang={lang}
        loading={deletingBusy}
        onCancel={() => setDeletingListing(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </section>
  );
}
