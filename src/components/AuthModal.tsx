import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { COUNTRY_META } from '../data/catalog';
import {
  FIREBASE_AUTH_PROVIDERS_URL,
  FIREBASE_PROJECT_ID,
  mapFirebaseAuthError,
  MappedAuthError,
} from '../lib/firebase';
import {
  CountryCode,
  CurrencyCode,
  LanguageCode,
} from '../types/marketplace';
import {
  COUNTRIES_AND_CITIES,
  evaluatePasswordStrength,
  FieldErrors,
  isValidEmail,
  validateSignInInput,
  validateSignUpInput,
} from '../utils/validation';

export type AuthModalInitialTab = 'signup' | 'signin';

interface AuthModalProps {
  open: boolean;
  initialTab: AuthModalInitialTab;
  lang: LanguageCode;
  currency: CurrencyCode;
  defaultCountry: CountryCode;
  onClose: () => void;
  onOpenLegal: (docType: 'terms' | 'privacy') => void;
  onAuthSuccess: (message: string) => void;
}

const COUNTRIES: CountryCode[] = ['Syria', 'Lebanon', 'Jordan', 'Iraq'];

export function AuthModal({
  open,
  initialTab,
  lang,
  currency,
  defaultCountry,
  onClose,
  onOpenLegal,
  onAuthSuccess,
}: AuthModalProps) {
  const { signUpWithEmail, signInWithEmail, signInWithGoogle, sendPasswordReset } = useAuth();
  const isAr = lang === 'ar';

  const [mode, setMode] = useState<'signup' | 'signin' | 'reset'>(initialTab);
  const [country, setCountry] = useState<CountryCode>(defaultCountry);
  const [city, setCity] = useState<string>(COUNTRIES_AND_CITIES[defaultCountry][0]);
  const [termsAccepted, setTermsAccepted] = useState(true);

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [authError, setAuthError] = useState<MappedAuthError | null>(null);
  const [resetSent, setResetSent] = useState(false);
  const [submitting, setSubmitting] = useState<'google' | 'email' | 'reset' | null>(null);

  useEffect(() => {
    if (open) {
      setMode(initialTab);
      setFieldErrors({});
      setAuthError(null);
      setResetSent(false);
    }
  }, [open, initialTab]);

  useEffect(() => {
    const cities = COUNTRIES_AND_CITIES[country];
    if (!cities.includes(city)) {
      setCity(cities[0]);
    }
  }, [country, city]);

  if (!open) return null;

  const strength = evaluatePasswordStrength(password);

  const handleGoogleAuth = async () => {
    setAuthError(null);
    setFieldErrors({});
    if (mode === 'signup' && !termsAccepted) {
      setFieldErrors({
        termsAccepted: isAr
          ? 'يجب الموافقة على الشروط والأحكام وسياسة الخصوصية.'
          : 'Please agree to the Terms & Conditions and Privacy Policy before continuing.',
      });
      return;
    }

    setSubmitting('google');
    try {
      await signInWithGoogle({
        country,
        city,
        termsAccepted: true,
        preferredCurrency: currency,
        preferredLanguage: lang,
      });
      onAuthSuccess(
        isAr
          ? 'تم تسجيل الدخول عبر Google وحفظ حسابك في قاعدة البيانات.'
          : 'Signed in with Google and synced your account to the database.'
      );
      onClose();
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err, lang));
    } finally {
      setSubmitting(null);
    }
  };

  const handleEmailSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const errors = validateSignUpInput({
      displayName,
      email,
      password,
      confirmPassword,
      country,
      city,
      termsAccepted,
    });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting('email');
    try {
      const { verificationSent } = await signUpWithEmail({
        displayName,
        email,
        password,
        country,
        city,
        termsAccepted,
        preferredCurrency: currency,
        preferredLanguage: lang,
      });
      onAuthSuccess(
        verificationSent
          ? isAr
            ? 'تم إنشاء حسابك وحفظه في قاعدة البيانات! أرسلنا رسالة تحقق إلى بريدك الإلكتروني.'
            : 'Account created and saved to the database! We also sent a verification link to your email.'
          : isAr
            ? 'تم إنشاء حسابك وحفظه بنجاح في قاعدة البيانات.'
            : 'Account created and saved to the database.'
      );
      onClose();
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err, lang));
    } finally {
      setSubmitting(null);
    }
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const errors = validateSignInInput({ email, password });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting('email');
    try {
      await signInWithEmail(email, password);
      onAuthSuccess(
        isAr ? 'مرحباً بعودتك إلى من إيد لإيد!' : 'Welcome back to MinEedLaEed!'
      );
      onClose();
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err, lang));
    } finally {
      setSubmitting(null);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!isValidEmail(email)) {
      setFieldErrors({
        email: isAr ? 'أدخل بريداً إلكترونياً صحيحاً.' : 'Please enter a valid email address.',
      });
      return;
    }
    setFieldErrors({});
    setSubmitting('reset');
    try {
      await sendPasswordReset(email);
      setResetSent(true);
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err, lang));
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="relative w-full max-w-lg my-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2
              id="auth-modal-title"
              className="text-lg font-bold text-slate-900 dark:text-slate-100"
            >
              {mode === 'signup'
                ? isAr
                  ? 'إنشاء حساب جديد'
                  : 'Create Account'
                : mode === 'signin'
                  ? isAr
                    ? 'تسجيل الدخول'
                    : 'Sign In'
                  : isAr
                    ? 'استعادة كلمة المرور'
                    : 'Reset Password'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isAr
                ? 'اشترِ وبِع وتواصل مباشرة في سوريا، لبنان، الأردن والعراق'
                : 'Buy, sell & chat across Syria, Lebanon, Jordan & Iraq'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق نافذة الحساب' : 'Close account modal'}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        {mode !== 'reset' && (
          <div className="px-6 pt-5">
            <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setFieldErrors({});
                  setAuthError(null);
                }}
                className={`py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  mode === 'signup'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {isAr ? 'إنشاء حساب' : 'Create Account'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setFieldErrors({});
                  setAuthError(null);
                }}
                className={`py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  mode === 'signin'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {isAr ? 'تسجيل الدخول' : 'Sign In'}
              </button>
            </div>
          </div>
        )}

        <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Auth Error Banner */}
          {authError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-3.5 text-sm text-red-800 dark:text-red-200 space-y-2"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
                <div>
                  <p className="font-semibold">{authError.message}</p>
                  {authError.requiresEmailProviderEnable && (
                    <div className="mt-2 space-y-1.5 text-xs text-red-700 dark:text-red-300">
                      <p>
                        {isAr
                          ? `لتفعيل التسجيل بالبريد الإلكتروني لمشروع (${FIREBASE_PROJECT_ID}) في Firebase:`
                          : `To enable Email/Password sign-up for Firebase project "${FIREBASE_PROJECT_ID}":`}
                      </p>
                      <ol className="list-decimal list-inside space-y-0.5">
                        <li>
                          {isAr
                            ? 'افتح لوحة تحكم Firebase ← Authentication ← Sign-in method'
                            : 'Open Firebase Console -> Authentication -> Sign-in method'}
                        </li>
                        <li>
                          {isAr
                            ? 'اختر Email/Password وقم بتفعيل خيار Enable ثم اضغط Save'
                            : 'Select "Email/Password", toggle Enable on, and click Save'}
                        </li>
                        <li>
                          {isAr
                            ? 'عُد هنا واضغط إنشاء حساب مجدداً (أو استخدم Google فوراً).'
                            : 'Return here and submit again (or continue with Google right away).'}
                        </li>
                      </ol>
                      <a
                        href={FIREBASE_AUTH_PROVIDERS_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-semibold underline hover:no-underline text-red-900 dark:text-red-100"
                      >
                        {isAr ? 'فتح إعدادات Firebase Authentication' : 'Open Firebase Sign-in Providers'}
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Reset Password Mode */}
          {mode === 'reset' ? (
            <form onSubmit={handleResetPassword} className="space-y-4">
              {resetSent ? (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 p-4 flex items-start gap-3 text-sm text-emerald-800 dark:text-emerald-200">
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                  <div>
                    <p className="font-semibold">
                      {isAr ? 'تم إرسال رابط إعادة التعيين' : 'Password reset link sent'}
                    </p>
                    <p className="mt-1 text-xs">
                      {isAr
                        ? `تحقق من بريدك الإلكتروني (${email}) لإعادة تعيين كلمة المرور.`
                        : `Check ${email} for instructions to choose a new password.`}
                    </p>
                  </div>
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="reset-email"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    {isAr ? 'البريد الإلكتروني' : 'Email Address'}
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                  {fieldErrors.email && (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setResetSent(false);
                    setAuthError(null);
                  }}
                  className="text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  {isAr ? 'العودة لتسجيل الدخول' : 'Back to Sign In'}
                </button>
                {!resetSent && (
                  <button
                    type="submit"
                    disabled={submitting !== null}
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-lg transition-colors flex items-center gap-2"
                  >
                    {submitting === 'reset' && <Loader2 className="w-4 h-4 animate-spin" />}
                    {isAr ? 'إرسال رابط الاستعادة' : 'Send Reset Link'}
                  </button>
                )}
              </div>
            </form>
          ) : (
            <>
              {/* Country & City Selection (on Sign Up) */}
              {mode === 'signup' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {isAr ? 'الدولة والمدينة' : 'Country & City'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <label htmlFor="signup-city" className="sr-only">
                        {isAr ? 'المدينة' : 'City'}
                      </label>
                      <select
                        id="signup-city"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="px-2.5 py-1 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      >
                        {COUNTRIES_AND_CITIES[country].map((ct) => (
                          <option key={ct} value={ct}>
                            {ct}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {COUNTRIES.map((c) => {
                      const active = country === c;
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setCountry(c)}
                          className={`py-1.5 px-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-slate-900 dark:bg-emerald-600 text-white border-slate-900 dark:border-emerald-600'
                              : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                          }`}
                        >
                          {isAr ? COUNTRY_META[c].labelAr : COUNTRY_META[c].labelEn}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Google Sign-Up / Sign-In Button */}
              <button
                type="button"
                onClick={handleGoogleAuth}
                disabled={submitting !== null}
                className="w-full py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm font-semibold transition-colors flex items-center justify-center gap-3 disabled:opacity-60"
              >
                {submitting === 'google' ? (
                  <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
                ) : (
                  <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.87-3c-1.07.72-2.44 1.15-4.08 1.15-3.14 0-5.8-2.12-6.75-4.97H1.25v3.1A12 12 0 0 0 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.25 14.27a7.21 7.21 0 0 1 0-4.54v-3.1H1.25a12 12 0 0 0 0 10.74l4-3.1z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.25 6.63l4 3.1c.95-2.85 3.61-4.96 6.75-4.96z"
                    />
                  </svg>
                )}
                <span>
                  {mode === 'signup'
                    ? isAr
                      ? 'المتابعة وإنشاء حساب باستخدام Google'
                      : 'Continue with Google'
                    : isAr
                      ? 'تسجيل الدخول باستخدام Google'
                      : 'Sign in with Google'}
                </span>
              </button>

              {/* Divider */}
              <div className="relative flex items-center">
                <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                <span className="mx-3 text-xs text-slate-500 dark:text-slate-400">
                  {isAr ? 'أو باستخدام البريد الإلكتروني' : 'or with email'}
                </span>
                <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
              </div>

              {/* Email Sign-Up or Sign-In Form */}
              <form
                onSubmit={mode === 'signup' ? handleEmailSignUp : handleEmailSignIn}
                className="space-y-3"
                noValidate
              >
                <div className={mode === 'signup' ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : 'space-y-3'}>
                  {mode === 'signup' && (
                    <div>
                      <label
                        htmlFor="auth-fullname"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                      >
                        {isAr ? 'الاسم الكامل' : 'Full Name'}
                      </label>
                      <input
                        id="auth-fullname"
                        type="text"
                        autoComplete="name"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder={isAr ? 'مثال: طارق منصور' : 'e.g. Tariq Mansour'}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                      {fieldErrors.displayName && (
                        <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                          {fieldErrors.displayName}
                        </p>
                      )}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="auth-email"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                    >
                      {isAr ? 'البريد الإلكتروني' : 'Email Address'}
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                    {fieldErrors.email && (
                      <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                        {fieldErrors.email}
                      </p>
                    )}
                  </div>
                </div>

                <div className={mode === 'signup' ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : ''}>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label
                        htmlFor="auth-password"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        {isAr ? 'كلمة المرور' : 'Password'}
                      </label>
                      {mode === 'signin' && (
                        <button
                          type="button"
                          onClick={() => {
                            setMode('reset');
                            setAuthError(null);
                            setFieldErrors({});
                          }}
                          className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
                        >
                          {isAr ? 'نسيت كلمة المرور؟' : 'Forgot password?'}
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={
                          mode === 'signup'
                            ? isAr
                              ? '8 أحرف على الأقل'
                              : 'Min. 8 characters'
                            : '••••••••'
                        }
                        className="w-full px-3 py-2 pe-10 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 end-0 px-2.5 flex items-center text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {fieldErrors.password && (
                      <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                        {fieldErrors.password}
                      </p>
                    )}

                    {mode === 'signup' && password.length > 0 && (
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="flex-1 grid grid-cols-3 gap-1">
                          {[1, 2, 3].map((step) => (
                            <div
                              key={step}
                              className={`h-1 rounded-full ${
                                strength.score >= step
                                  ? strength.score === 1
                                    ? 'bg-amber-500'
                                    : strength.score === 2
                                      ? 'bg-emerald-500'
                                      : 'bg-emerald-600'
                                  : 'bg-slate-200 dark:bg-slate-700'
                              }`}
                            />
                          ))}
                        </div>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 capitalize">
                          {strength.label}
                        </span>
                      </div>
                    )}
                  </div>

                  {mode === 'signup' && (
                    <div>
                      <label
                        htmlFor="auth-confirm-password"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                      >
                        {isAr ? 'تأكيد كلمة المرور' : 'Confirm Password'}
                      </label>
                      <input
                        id="auth-confirm-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                      {fieldErrors.confirmPassword && (
                        <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                          {fieldErrors.confirmPassword}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {mode === 'signup' && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3 space-y-1.5">
                    <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      <input
                        type="checkbox"
                        checked={termsAccepted}
                        onChange={(e) => setTermsAccepted(e.target.checked)}
                        className="mt-0.5 w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600 shrink-0"
                      />
                      <span>
                        {isAr
                          ? 'أوافق على الشروط والأحكام وسياسة الخصوصية. أتفهم أن من إيد لإيد منصة وسيطة وأن البائع والمشتري يتحملان المسؤولية الكاملة عن المعاملات.'
                          : 'I agree to the Terms & Conditions and Privacy Policy. I understand MinEedLaEed is a marketplace venue and buyers & sellers bear responsibility for transactions.'}
                      </span>
                    </label>
                    <div className="flex items-center gap-4 ps-6 text-xs">
                      <button
                        type="button"
                        onClick={() => onOpenLegal('terms')}
                        className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                      >
                        {isAr ? 'الشروط والأحكام' : 'Terms & Conditions'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenLegal('privacy')}
                        className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                      >
                        {isAr ? 'سياسة الخصوصية' : 'Privacy Policy'}
                      </button>
                    </div>
                    {fieldErrors.termsAccepted && (
                      <p className="ps-6 text-xs text-red-600 dark:text-red-400">
                        {fieldErrors.termsAccepted}
                      </p>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting !== null}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2"
                >
                  {submitting === 'email' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Mail className="w-4 h-4" />
                  )}
                  <span>
                    {mode === 'signup'
                      ? isAr
                        ? 'إنشاء حساب بالبريد الإلكتروني'
                        : 'Create Account with Email'
                      : isAr
                        ? 'تسجيل الدخول بالبريد الإلكتروني'
                        : 'Sign In with Email'}
                  </span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
