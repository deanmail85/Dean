import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Globe,
  Heart,
  Moon,
  Search,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import { AccountView } from './components/AccountView';
import { AuthModal, AuthModalInitialTab } from './components/AuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InboxView } from './components/InboxView';
import { LegalModal } from './components/LegalModal';
import { ListingModal } from './components/ListingModal';
import { PostItemView } from './components/PostItemView';
import { ProductMedia } from './components/ProductMedia';
import { SellerProfileModal } from './components/SellerProfileModal';
import { AuthProvider, useAuth } from './context/AuthContext';
import {
  CATEGORY_OPTIONS,
  COUNTRY_META,
  SEED_LISTINGS,
  UI_TEXT,
} from './data/catalog';
import {
  fetchActiveListings,
  fetchSavedListingIds,
  mergeGuestSavedListings,
  subscribeUserConversations,
  toggleSavedListingDoc,
} from './services/firestoreService';
import {
  AppTab,
  ConversationThread,
  CountryCode,
  CurrencyCode,
  LanguageCode,
  ListingCategory,
  MarketplaceListing,
  RegionFilter,
  SellerProfileSummary,
  SortOption,
} from './types/marketplace';
import {
  buildMarketplaceUrlSearch,
  COUNTRIES_AND_CITIES,
  countUnreadConversations,
  CURRENCY_CONFIG,
  filterAndSortListings,
  formatPrice,
  getInitials,
  parseMarketplaceUrlParams,
} from './utils/validation';

const REGIONS: RegionFilter[] = ['All', 'Syria', 'Lebanon', 'Jordan', 'Iraq'];
const DEFAULT_GUEST_SAVED = ['seed-cognac-sofa', 'seed-macbook-pro'];

function readStoredLang(): LanguageCode {
  try {
    const raw = localStorage.getItem('mele_lang');
    return raw === 'ar' || raw === 'en' ? raw : 'en';
  } catch {
    return 'en';
  }
}

function readStoredCurrency(): CurrencyCode {
  try {
    const raw = localStorage.getItem('mele_currency') as CurrencyCode | null;
    return raw && raw in CURRENCY_CONFIG ? raw : 'USD';
  } catch {
    return 'USD';
  }
}

function readStoredTheme(): boolean {
  try {
    return localStorage.getItem('mele_theme') === 'dark';
  } catch {
    return false;
  }
}

function MarketplaceApp() {
  const { user, authReady, profile, privateInfo, updateAccountPreferences } = useAuth();

  const initialUrl = useMemo(
    () =>
      parseMarketplaceUrlParams(
        typeof window !== 'undefined' ? window.location.search : ''
      ),
    []
  );

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [lang, setLang] = useState<LanguageCode>(readStoredLang);
  const [currency, setCurrency] = useState<CurrencyCode>(readStoredCurrency);
  const [darkMode, setDarkMode] = useState<boolean>(readStoredTheme);

  // Filters
  const [region, setRegion] = useState<RegionFilter>(initialUrl.region);
  const [city, setCity] = useState<string>(initialUrl.city);
  const [category, setCategory] = useState<'all' | ListingCategory>(initialUrl.category);
  const [searchQuery, setSearchQuery] = useState<string>(initialUrl.searchQuery);
  const [minPrice, setMinPrice] = useState<string>(initialUrl.minPrice);
  const [maxPrice, setMaxPrice] = useState<string>(initialUrl.maxPrice);
  const [priceRangeOpen, setPriceRangeOpen] = useState<boolean>(
    Boolean(initialUrl.minPrice || initialUrl.maxPrice)
  );
  const [deliveryOnly, setDeliveryOnly] = useState(false);
  const [handToHandOnly, setHandToHandOnly] = useState(false);
  const [under400, setUnder400] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [sort, setSort] = useState<SortOption>('best');

  // Data
  const [firestoreListings, setFirestoreListings] = useState<MarketplaceListing[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('mele_saved_ids');
      return raw ? (JSON.parse(raw) as string[]) : DEFAULT_GUEST_SAVED;
    } catch {
      return DEFAULT_GUEST_SAVED;
    }
  });
  const [conversations, setConversations] = useState<ConversationThread[]>([]);
  const [loadingConversations, setLoadingConversations] = useState(false);

  // Modals & Notices
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<AuthModalInitialTab>('signup');
  const [selectedListing, setSelectedListing] = useState<MarketplaceListing | null>(null);
  const [pendingUrlListingId, setPendingUrlListingId] = useState<string | null>(
    initialUrl.listingId
  );
  const [selectedSeller, setSelectedSeller] = useState<SellerProfileSummary | null>(null);
  const [legalDoc, setLegalDoc] = useState<'terms' | 'privacy' | null>(null);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const prefsHydratedUidRef = useRef<string | null>(null);

  const t = UI_TEXT[lang];
  const isAr = lang === 'ar';

  // Sync RTL & persist language
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = isAr ? 'rtl' : 'ltr';
    try {
      localStorage.setItem('mele_lang', lang);
    } catch {
      // ignore storage errors
    }
  }, [lang, isAr]);

  // Persist currency locally
  useEffect(() => {
    try {
      localStorage.setItem('mele_currency', currency);
    } catch {
      // ignore storage errors
    }
  }, [currency]);

  // Sync & persist Dark mode
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('mele_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  // Apply user's saved Firestore preferences once per sign-in
  useEffect(() => {
    if (!user) {
      prefsHydratedUidRef.current = null;
      return;
    }
    if (privateInfo && prefsHydratedUidRef.current !== user.uid) {
      prefsHydratedUidRef.current = user.uid;
      setCurrency(privateInfo.preferredCurrency);
      setLang(privateInfo.preferredLanguage);
    }
  }, [user, privateInfo]);

  const handleLangChange = useCallback(
    (nextLang: LanguageCode) => {
      setLang(nextLang);
      if (user) {
        void updateAccountPreferences({
          preferredCurrency: currency,
          preferredLanguage: nextLang,
        }).catch((err) => {
          console.error('Could not save language preference:', err);
        });
      }
    },
    [user, currency, updateAccountPreferences]
  );

  const handleCurrencyChange = useCallback(
    (nextCurrency: CurrencyCode) => {
      setCurrency(nextCurrency);
      if (user) {
        void updateAccountPreferences({
          preferredCurrency: nextCurrency,
          preferredLanguage: lang,
        }).catch((err) => {
          console.error('Could not save currency preference:', err);
        });
      }
    },
    [user, lang, updateAccountPreferences]
  );

  // Load live Firestore listings
  const loadListings = useCallback(async () => {
    try {
      const live = await fetchActiveListings();
      setFirestoreListings(live);
    } catch (err) {
      console.error('Could not fetch live listings:', err);
    }
  }, []);

  useEffect(() => {
    void loadListings();
  }, [loadListings]);

  // Load or merge guest Firestore saved bookmarks when authenticated
  useEffect(() => {
    if (!authReady) return;
    if (!user) return;
    let cancelled = false;

    const syncSaved = async () => {
      try {
        let guestDirty = false;
        let guestIds: string[] = [];
        try {
          guestDirty = localStorage.getItem('mele_guest_saved_dirty') === '1';
          if (guestDirty) {
            const raw = localStorage.getItem('mele_saved_ids');
            guestIds = raw ? (JSON.parse(raw) as string[]) : [];
          }
        } catch {
          guestDirty = false;
        }

        if (guestDirty && guestIds.length > 0) {
          const mergedIds = await mergeGuestSavedListings(user.uid, guestIds);
          if (!cancelled) {
            setSavedIds(mergedIds);
            try {
              localStorage.removeItem('mele_guest_saved_dirty');
              localStorage.removeItem('mele_saved_ids');
            } catch {
              // ignore storage errors
            }
            setToast(
              isAr
                ? 'تمت مزامنة عناصرك المحفوظة مع حسابك.'
                : 'Synced your saved items to your account.'
            );
          }
        } else {
          const ids = await fetchSavedListingIds(user.uid);
          if (!cancelled) {
            setSavedIds(ids);
            if (guestDirty) {
              try {
                localStorage.removeItem('mele_guest_saved_dirty');
              } catch {
                // ignore
              }
            }
          }
        }
      } catch (err) {
        console.error('Could not load saved items:', err);
      }
    };

    void syncSaved();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, isAr]);

  // Persist guest saves locally
  useEffect(() => {
    if (!user) {
      try {
        localStorage.setItem('mele_saved_ids', JSON.stringify(savedIds));
      } catch {
        // ignore storage errors
      }
    }
  }, [savedIds, user]);

  // Live Inbox conversations subscription
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setConversations([]);
      setLoadingConversations(false);
      return;
    }

    setLoadingConversations(true);
    const unsub = subscribeUserConversations(user.uid, (list) => {
      setConversations(list);
      setLoadingConversations(false);
    });

    return unsub;
  }, [authReady, user]);

  // Auto-dismiss status toast
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const allListings = useMemo(() => {
    const liveIds = new Set(firestoreListings.map((l) => l.id));
    return [...firestoreListings, ...SEED_LISTINGS.filter((s) => !liveIds.has(s.id))];
  }, [firestoreListings]);

  // Open listing linked via ?listing=<id>
  useEffect(() => {
    if (!pendingUrlListingId) return;
    const found = allListings.find((item) => item.id === pendingUrlListingId);
    if (found) {
      setSelectedListing(found);
      setPendingUrlListingId(null);
    }
  }, [pendingUrlListingId, allListings]);

  // Keep URL query parameters synced with active filters and opened listing
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const nextSearch = buildMarketplaceUrlSearch({
      listingId: selectedListing?.id ?? pendingUrlListingId,
      region,
      city,
      category,
      searchQuery,
      minPrice,
      maxPrice,
    });
    const nextUrl = `${window.location.pathname}${nextSearch}`;
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (nextUrl !== currentUrl) {
      window.history.replaceState(null, '', nextUrl);
    }
  }, [
    selectedListing?.id,
    pendingUrlListingId,
    region,
    city,
    category,
    searchQuery,
    minPrice,
    maxPrice,
  ]);

  const parsedMinPriceUsd = useMemo(() => {
    const trimmed = minPrice.trim();
    if (!trimmed) return null;
    const num = Number(trimmed);
    return Number.isFinite(num) && num >= 0 ? num : null;
  }, [minPrice]);

  const parsedMaxPriceUsd = useMemo(() => {
    const trimmed = maxPrice.trim();
    if (!trimmed) return null;
    const num = Number(trimmed);
    return Number.isFinite(num) && num >= 0 ? num : null;
  }, [maxPrice]);

  const visibleListings = useMemo(
    () =>
      filterAndSortListings(allListings, {
        region,
        city,
        category,
        searchQuery,
        deliveryOnly,
        handToHandOnly,
        under400,
        verifiedOnly,
        minPriceUsd: parsedMinPriceUsd,
        maxPriceUsd: parsedMaxPriceUsd,
        sort,
      }),
    [
      allListings,
      region,
      city,
      category,
      searchQuery,
      deliveryOnly,
      handToHandOnly,
      under400,
      verifiedOnly,
      parsedMinPriceUsd,
      parsedMaxPriceUsd,
      sort,
    ]
  );

  const savedListings = useMemo(
    () => allListings.filter((item) => savedIds.includes(item.id)),
    [allListings, savedIds]
  );

  const unreadCount = useMemo(
    () => countUnreadConversations(conversations, user?.uid ?? ''),
    [conversations, user?.uid]
  );

  const openAuthModal = (tab: AuthModalInitialTab = 'signup') => {
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  };

  const handleRegionChange = (nextRegion: RegionFilter) => {
    setRegion(nextRegion);
    setCity('All');
  };

  const handleToggleSave = async (listingId: string) => {
    const currentlySaved = savedIds.includes(listingId);
    setSavedIds((prev) =>
      currentlySaved ? prev.filter((id) => id !== listingId) : [...prev, listingId]
    );
    if (user) {
      try {
        await toggleSavedListingDoc(user.uid, listingId, currentlySaved);
      } catch (err) {
        console.error('Failed to sync saved state:', err);
      }
    } else {
      try {
        localStorage.setItem('mele_guest_saved_dirty', '1');
      } catch {
        // ignore storage errors
      }
    }
  };

  const handleListingCreated = (created: MarketplaceListing) => {
    setFirestoreListings((prev) => [created, ...prev]);
    setToast(
      isAr
        ? `تم نشر "${created.title}" في السوق.`
        : `"${created.title}" published to MinEedLaEed.`
    );
  };

  const handleConversationStarted = (conv: ConversationThread) => {
    setActiveConversationId(conv.id);
    setSelectedListing(null);
    setPendingUrlListingId(null);
    setActiveTab('inbox');
  };

  const handleCloseListingModal = () => {
    setSelectedListing(null);
    setPendingUrlListingId(null);
  };

  const resetFilters = () => {
    setRegion('All');
    setCity('All');
    setCategory('all');
    setSearchQuery('');
    setMinPrice('');
    setMaxPrice('');
    setPriceRangeOpen(false);
    setDeliveryOnly(false);
    setHandToHandOnly(false);
    setUnder400(false);
    setVerifiedOnly(false);
    setSort('best');
  };

  const hasCustomPriceRange = minPrice.trim() !== '' || maxPrice.trim() !== '';

  const hasActiveFilters =
    region !== 'All' ||
    city !== 'All' ||
    category !== 'all' ||
    searchQuery.trim() !== '' ||
    hasCustomPriceRange ||
    deliveryOnly ||
    handToHandOnly ||
    under400 ||
    verifiedOnly;

  const defaultModalCountry: CountryCode = region === 'All' ? 'Jordan' : region;

  const navItems: { id: AppTab; label: string }[] = [
    { id: 'home', label: t.navHome },
    { id: 'inbox', label: t.navInbox },
    { id: 'post', label: t.navPost },
    { id: 'saved', label: t.navSaved },
    { id: 'account', label: t.navAccount },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded-lg"
          >
            <span className="w-8 h-8 rounded-lg bg-slate-900 dark:bg-emerald-600 flex items-center justify-center shrink-0">
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
                <path
                  d="M4 13.5h5.5l2-2.5h4.5l4-3"
                  stroke="#34D399"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M4 16.5h6.5l3-3H20"
                  stroke="#FFFFFF"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span>{t.brand}</span>
          </button>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              const showUnread = item.id === 'inbox' && unreadCount > 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'border-emerald-600 text-slate-900 dark:text-slate-100 font-semibold'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <span>{item.label}</span>
                  {showUnread && (
                    <span className="ms-1 text-emerald-700 dark:text-emerald-400 font-bold tabular-nums">
                      ({unreadCount})
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => setActiveTab('account')}
                className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-700 text-white text-xs font-semibold transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <span className="w-5 h-5 rounded-full bg-emerald-500/30 text-[11px] font-bold flex items-center justify-center">
                  {getInitials(profile?.displayName || user.displayName || 'ME')}
                </span>
                <span className="max-w-[120px] truncate">
                  {profile?.displayName || user.displayName || t.navAccount}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('signup')}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                {t.createAccount}
              </button>
            )}
          </div>
        </div>

        {/* Mobile Compact Nav Bar */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-slate-100 dark:border-slate-800 px-3 flex items-center justify-between overflow-x-auto"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id;
            const showUnread = item.id === 'inbox' && unreadCount > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-2.5 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 border-b-2 ${
                  active
                    ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
                    : 'border-transparent text-slate-600 dark:text-slate-400'
                }`}
              >
                <span>{item.label}</span>
                {showUnread && (
                  <span className="ms-1 text-emerald-700 dark:text-emerald-400 font-bold tabular-nums">
                    ({unreadCount})
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Toast Confirmation */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 end-5 z-40 max-w-sm rounded-xl border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 shadow-lg px-4 py-3 flex items-center gap-3 text-sm text-slate-900 dark:text-slate-100"
        >
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span className="flex-1">{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === 'home' && (
          <div className="space-y-6">
            {/* Search & Regional Utility Toolbar */}
            <div className="space-y-3.5">
              <div className="flex flex-col lg:flex-row lg:items-center gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <label htmlFor="marketplace-search" className="sr-only">
                    {t.searchPlaceholder}
                  </label>
                  <input
                    id="marketplace-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.searchPlaceholder}
                    className="w-full ps-10 pe-4 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div className="flex items-center gap-2 overflow-x-auto pb-0.5 shrink-0">
                  {/* Language Toggle */}
                  <button
                    type="button"
                    onClick={() => handleLangChange(isAr ? 'en' : 'ar')}
                    className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Globe className="w-3.5 h-3.5 text-emerald-600" />
                    {isAr ? 'English' : 'عربي'}
                  </button>

                  {/* Currency Switcher */}
                  <label htmlFor="toolbar-currency" className="sr-only">
                    Currency
                  </label>
                  <select
                    id="toolbar-currency"
                    value={currency}
                    onChange={(e) => handleCurrencyChange(e.target.value as CurrencyCode)}
                    className="px-2.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-600 shrink-0"
                  >
                    {(Object.keys(CURRENCY_CONFIG) as CurrencyCode[]).map((code) => (
                      <option key={code} value={code}>
                        {code === 'USD' ? 'USD ($)' : code}
                      </option>
                    ))}
                  </select>

                  {/* Sort */}
                  <label htmlFor="toolbar-sort" className="sr-only">
                    Sort listings
                  </label>
                  <select
                    id="toolbar-sort"
                    value={sort}
                    onChange={(e) => setSort(e.target.value as SortOption)}
                    className="px-2.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-600 shrink-0"
                  >
                    <option value="best">{t.sortBest}</option>
                    <option value="newest">{t.sortNewest}</option>
                    <option value="price_asc">{t.sortAsc}</option>
                    <option value="price_desc">{t.sortDesc}</option>
                  </select>

                  {/* Theme Toggle */}
                  <button
                    type="button"
                    onClick={() => setDarkMode((prev) => !prev)}
                    aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                    className="w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 shrink-0"
                  >
                    {darkMode ? (
                      <Sun className="w-4 h-4 text-amber-400" />
                    ) : (
                      <Moon className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Region Filter Tabs + City Selector + Quick Filters */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <div
                    role="group"
                    aria-label="Filter by country"
                    className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 overflow-x-auto w-fit max-w-full"
                  >
                    {REGIONS.map((r) => {
                      const active = region === r;
                      const label =
                        r === 'All'
                          ? t.allRegion
                          : isAr
                            ? COUNTRY_META[r].labelAr
                            : COUNTRY_META[r].labelEn;
                      return (
                        <button
                          key={r}
                          type="button"
                          onClick={() => handleRegionChange(r)}
                          className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                            active
                              ? 'bg-slate-900 dark:bg-emerald-600 text-white shadow-xs'
                              : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>

                  {region !== 'All' && (
                    <div className="shrink-0">
                      <label htmlFor="toolbar-city" className="sr-only">
                        {t.allCities}
                      </label>
                      <select
                        id="toolbar-city"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      >
                        <option value="All">{t.allCities}</option>
                        {COUNTRIES_AND_CITIES[region].map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                  <button
                    type="button"
                    onClick={() => setDeliveryOnly((v) => !v)}
                    aria-pressed={deliveryOnly}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                      deliveryOnly
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-400'
                    }`}
                  >
                    {t.delivery}
                  </button>
                  <button
                    type="button"
                    onClick={() => setHandToHandOnly((v) => !v)}
                    aria-pressed={handToHandOnly}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                      handToHandOnly
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-400'
                    }`}
                  >
                    {t.handToHand}
                  </button>
                  <button
                    type="button"
                    onClick={() => setUnder400((v) => !v)}
                    aria-pressed={under400}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                      under400
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-400'
                    }`}
                  >
                    {t.under400}
                  </button>
                  <button
                    type="button"
                    onClick={() => setVerifiedOnly((v) => !v)}
                    aria-pressed={verifiedOnly}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                      verifiedOnly
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-400'
                    }`}
                  >
                    {t.verified}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPriceRangeOpen((v) => !v)}
                    aria-expanded={priceRangeOpen}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      priceRangeOpen || hasCustomPriceRange
                        ? 'bg-slate-900 dark:bg-emerald-600 text-white border-slate-900 dark:border-emerald-600'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-400'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    {t.priceRange}
                  </button>
                </div>
              </div>

              {/* Expandable Custom Min / Max Price Range */}
              {priceRangeOpen && (
                <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {t.priceRange} (USD)
                  </span>
                  <div className="flex items-center gap-2">
                    <label htmlFor="filter-min-price" className="sr-only">
                      {t.minUsd}
                    </label>
                    <input
                      id="filter-min-price"
                      type="number"
                      min="0"
                      inputMode="numeric"
                      value={minPrice}
                      onChange={(e) => setMinPrice(e.target.value.replace(/[^\d]/g, ''))}
                      placeholder={t.minUsd}
                      className="w-28 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                    <span className="text-xs text-slate-400">—</span>
                    <label htmlFor="filter-max-price" className="sr-only">
                      {t.maxUsd}
                    </label>
                    <input
                      id="filter-max-price"
                      type="number"
                      min="0"
                      inputMode="numeric"
                      value={maxPrice}
                      onChange={(e) => setMaxPrice(e.target.value.replace(/[^\d]/g, ''))}
                      placeholder={t.maxUsd}
                      className="w-28 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                  {hasCustomPriceRange && (
                    <button
                      type="button"
                      onClick={() => {
                        setMinPrice('');
                        setMaxPrice('');
                      }}
                      className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
                    >
                      {isAr ? 'مسح' : 'Clear'}
                    </button>
                  )}
                </div>
              )}

              {/* Category Filter Row */}
              <div
                role="group"
                aria-label="Filter by category"
                className="flex items-center gap-1.5 overflow-x-auto pb-1"
              >
                {CATEGORY_OPTIONS.map((cat) => {
                  const active = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {isAr ? cat.labelAr : cat.labelEn}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section Header */}
            <div className="flex items-baseline justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-3">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
                {t.todaysPicks}
              </h1>
              <div className="flex items-center gap-3 shrink-0">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
                  >
                    {t.resetFilters}
                  </button>
                )}
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                  {visibleListings.length} {t.itemsCount}
                </span>
              </div>
            </div>

            {/* Listings Grid */}
            {visibleListings.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center space-y-3">
                <SlidersHorizontal className="w-8 h-8 text-slate-400 mx-auto" />
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {t.emptySearch}
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  {t.emptySearchDesc}
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
                >
                  {t.resetFilters}
                </button>
              </div>
            ) : (
              <div
                data-testid="listings-grid"
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
              >
                {visibleListings.map((item) => {
                  const isSaved = savedIds.includes(item.id);
                  const displayTitle = isAr && item.titleAr ? item.titleAr : item.title;
                  const countryLabel = isAr ? COUNTRY_META[item.country].labelAr : item.country;

                  return (
                    <article
                      key={item.id}
                      className="group rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setSelectedListing(item)}
                          className="block w-full text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-600"
                          aria-label={`View ${displayTitle}`}
                        >
                          <ProductMedia
                            imageUrl={item.imageUrl}
                            preset={item.imagePreset}
                            title={displayTitle}
                            className="aspect-[4/3] w-full"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleSave(item.id)}
                          aria-label={
                            isSaved
                              ? `Remove ${displayTitle} from saved`
                              : `Save ${displayTitle}`
                          }
                          aria-pressed={isSaved}
                          className={`absolute top-3 end-3 w-9 h-9 rounded-full flex items-center justify-center backdrop-blur-xs transition-colors ${
                            isSaved
                              ? 'bg-white/95 dark:bg-slate-900/95 text-rose-600 shadow-xs'
                              : 'bg-slate-900/50 hover:bg-slate-900/75 text-white'
                          }`}
                        >
                          <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedListing(item)}
                        className="p-4 flex-1 flex flex-col justify-between text-start gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-600"
                      >
                        <div>
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                              {formatPrice(item.priceUsd, currency, lang)}
                            </span>
                            {!item.negotiable ? (
                              <span className="text-xs text-slate-500 dark:text-slate-400">
                                {t.firm}
                              </span>
                            ) : item.promoted ? (
                              <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                                {t.promoted}
                              </span>
                            ) : null}
                          </div>
                          <h2 className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-200 line-clamp-2 leading-snug">
                            {displayTitle}
                          </h2>
                        </div>

                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {item.city}, {countryLabel}
                          {item.deliveryAvailable ? ` · ${t.delivery}` : ` · ${t.handToHand}`}
                        </p>
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'saved' && (
          <section className="space-y-6">
            <div className="flex items-baseline justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                {t.navSaved}
              </h1>
              <span className="text-xs font-medium text-slate-500 tabular-nums">
                {savedListings.length} {t.itemsCount}
              </span>
            </div>

            {savedListings.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center space-y-2">
                <Heart className="w-8 h-8 text-slate-400 mx-auto" />
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {t.emptySaved}
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">{t.emptySavedDesc}</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {savedListings.map((item) => {
                  const displayTitle = isAr && item.titleAr ? item.titleAr : item.title;
                  return (
                    <article
                      key={item.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col"
                    >
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setSelectedListing(item)}
                          className="block w-full"
                        >
                          <ProductMedia
                            imageUrl={item.imageUrl}
                            preset={item.imagePreset}
                            title={displayTitle}
                            className="aspect-[4/3] w-full"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleSave(item.id)}
                          aria-label={`Remove ${displayTitle} from saved`}
                          className="absolute top-3 end-3 w-9 h-9 rounded-full bg-white/95 dark:bg-slate-900/95 text-rose-600 shadow-xs flex items-center justify-center"
                        >
                          <Heart className="w-4 h-4 fill-current" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedListing(item)}
                        className="p-4 text-start space-y-1"
                      >
                        <p className="text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                          {formatPrice(item.priceUsd, currency, lang)}
                        </p>
                        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-200 line-clamp-2">
                          {displayTitle}
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {item.city}, {item.country}
                        </p>
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === 'post' && (
          <PostItemView
            lang={lang}
            onRequireAuth={() => openAuthModal('signup')}
            onListingCreated={handleListingCreated}
          />
        )}

        {activeTab === 'inbox' && (
          <InboxView
            lang={lang}
            currency={currency}
            threads={conversations}
            loadingThreads={loadingConversations}
            initialConversationId={activeConversationId}
            onRequireAuth={() => openAuthModal('signup')}
          />
        )}

        {activeTab === 'account' && (
          <AccountView
            lang={lang}
            currency={currency}
            onChangeCurrency={handleCurrencyChange}
            onChangeLang={handleLangChange}
            onOpenAuth={openAuthModal}
            onOpenLegal={setLegalDoc}
            onListingsChanged={() => void loadListings()}
          />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <p>
            © {new Date().getFullYear()} {t.brand} · {t.tagline}
          </p>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setLegalDoc('terms')}
              className="hover:text-slate-900 dark:hover:text-slate-200"
            >
              {isAr ? 'الشروط والأحكام' : 'Terms & Conditions'}
            </button>
            <button
              type="button"
              onClick={() => setLegalDoc('privacy')}
              className="hover:text-slate-900 dark:hover:text-slate-200"
            >
              {isAr ? 'سياسة الخصوصية' : 'Privacy Policy'}
            </button>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <AuthModal
        open={authModalOpen}
        initialTab={authModalTab}
        lang={lang}
        currency={currency}
        defaultCountry={defaultModalCountry}
        onClose={() => setAuthModalOpen(false)}
        onOpenLegal={setLegalDoc}
        onAuthSuccess={(msg) => setToast(msg)}
      />

      <ListingModal
        listing={selectedListing}
        lang={lang}
        currency={currency}
        isSaved={selectedListing ? savedIds.includes(selectedListing.id) : false}
        onClose={handleCloseListingModal}
        onToggleSave={(id) => void handleToggleSave(id)}
        onRequireAuth={() => {
          handleCloseListingModal();
          openAuthModal('signup');
        }}
        onConversationStarted={handleConversationStarted}
        onOpenSeller={(seller) => {
          handleCloseListingModal();
          setSelectedSeller(seller);
        }}
      />

      <SellerProfileModal
        seller={selectedSeller}
        allListings={allListings}
        lang={lang}
        currency={currency}
        onClose={() => setSelectedSeller(null)}
        onSelectListing={(item) => {
          setSelectedSeller(null);
          setSelectedListing(item);
        }}
      />

      <LegalModal
        docType={legalDoc}
        lang={lang}
        onClose={() => setLegalDoc(null)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <MarketplaceApp />
      </AuthProvider>
    </ErrorBoundary>
  );
}
