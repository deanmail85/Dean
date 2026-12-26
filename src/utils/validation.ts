import {
  CountryCode,
  CurrencyCode,
  ListingCategory,
  ListingFormInput,
  MarketplaceListing,
  RegionFilter,
  SCHEMA_LIMITS,
  SignInFormInput,
  SignUpFormInput,
  SortOption,
} from '../types/marketplace';

export const CURRENCY_CONFIG: Record<
  CurrencyCode,
  { symbol: string; rateFromUsd: number; decimals: number; labelEn: string; labelAr: string }
> = {
  USD: { symbol: '$', rateFromUsd: 1, decimals: 0, labelEn: 'US Dollar ($)', labelAr: 'دولار أمريكي ($)' },
  JOD: { symbol: 'JOD', rateFromUsd: 0.71, decimals: 0, labelEn: 'Jordanian Dinar (JOD)', labelAr: 'دينار أردني (JOD)' },
  IQD: { symbol: 'IQD', rateFromUsd: 1310, decimals: 0, labelEn: 'Iraqi Dinar (IQD)', labelAr: 'دينار عراقي (IQD)' },
  SYP: { symbol: 'SYP', rateFromUsd: 13000, decimals: 0, labelEn: 'Syrian Pound (SYP)', labelAr: 'ليرة سورية (SYP)' },
  LBP: { symbol: 'LBP', rateFromUsd: 89500, decimals: 0, labelEn: 'Lebanese Pound (LBP)', labelAr: 'ليرة لبنانية (LBP)' },
};

export const COUNTRIES_AND_CITIES: Record<CountryCode, string[]> = {
  Jordan: ['Amman', 'Irbid', 'Zarqa', 'Aqaba'],
  Lebanon: ['Beirut', 'Tripoli', 'Sidon', 'Jounieh'],
  Syria: ['Damascus', 'Aleppo', 'Latakia', 'Homs'],
  Iraq: ['Baghdad', 'Erbil', 'Basra', 'Mosul'],
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function sanitizeString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function isValidFirestoreId(id: string): boolean {
  return (
    typeof id === 'string' &&
    id.length >= 1 &&
    id.length <= SCHEMA_LIMITS.ID_MAX &&
    SCHEMA_LIMITS.ID_REGEX.test(id)
  );
}

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  return (
    trimmed.length >= SCHEMA_LIMITS.EMAIL_MIN &&
    trimmed.length <= SCHEMA_LIMITS.EMAIL_MAX &&
    EMAIL_PATTERN.test(trimmed)
  );
}

export function evaluatePasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3;
  label: 'weak' | 'fair' | 'good' | 'strong';
} {
  if (password.length < SCHEMA_LIMITS.PASSWORD_MIN) {
    return { score: 0, label: 'weak' };
  }
  let checks = 0;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) checks++;
  if (/\d/.test(password)) checks++;
  if (/[^a-zA-Z0-9]/.test(password) || password.length >= 12) checks++;

  if (checks <= 1) return { score: 1, label: 'fair' };
  if (checks === 2) return { score: 2, label: 'good' };
  return { score: 3, label: 'strong' };
}

export interface FieldErrors {
  [field: string]: string;
}

export function validateSignUpInput(input: SignUpFormInput): FieldErrors {
  const errors: FieldErrors = {};
  const name = input.displayName.trim();
  const email = input.email.trim();
  const city = input.city.trim();

  if (name.length < SCHEMA_LIMITS.DISPLAY_NAME_MIN) {
    errors.displayName = 'Full name must be at least 2 characters.';
  } else if (name.length > SCHEMA_LIMITS.DISPLAY_NAME_MAX) {
    errors.displayName = `Full name must be under ${SCHEMA_LIMITS.DISPLAY_NAME_MAX} characters.`;
  }

  if (!isValidEmail(email)) {
    errors.email = 'Please enter a valid email address.';
  }

  if (input.password.length < SCHEMA_LIMITS.PASSWORD_MIN) {
    errors.password = `Password must be at least ${SCHEMA_LIMITS.PASSWORD_MIN} characters.`;
  }

  if (input.password !== input.confirmPassword) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  if (!COUNTRIES_AND_CITIES[input.country]) {
    errors.country = 'Please select a supported country.';
  }

  if (city.length < SCHEMA_LIMITS.CITY_MIN || city.length > SCHEMA_LIMITS.CITY_MAX) {
    errors.city = 'Please choose a valid city.';
  }

  if (!input.termsAccepted) {
    errors.termsAccepted = 'You must agree to the Terms & Conditions and Privacy Policy.';
  }

  return errors;
}

export function validateSignInInput(input: SignInFormInput): FieldErrors {
  const errors: FieldErrors = {};
  if (!isValidEmail(input.email)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (input.password.length < 1) {
    errors.password = 'Please enter your password.';
  }
  return errors;
}

export function validateListingInput(input: ListingFormInput): FieldErrors {
  const errors: FieldErrors = {};
  const title = input.title.trim();
  const desc = input.description.trim();
  const city = input.city.trim();

  if (title.length < SCHEMA_LIMITS.LISTING_TITLE_MIN) {
    errors.title = 'Title must be at least 3 characters.';
  } else if (title.length > SCHEMA_LIMITS.LISTING_TITLE_MAX) {
    errors.title = `Title cannot exceed ${SCHEMA_LIMITS.LISTING_TITLE_MAX} characters.`;
  }

  if (desc.length < SCHEMA_LIMITS.LISTING_DESC_MIN) {
    errors.description = 'Description must be at least 5 characters.';
  } else if (desc.length > SCHEMA_LIMITS.LISTING_DESC_MAX) {
    errors.description = `Description cannot exceed ${SCHEMA_LIMITS.LISTING_DESC_MAX} characters.`;
  }

  if (
    !Number.isFinite(input.priceUsd) ||
    input.priceUsd < SCHEMA_LIMITS.PRICE_MIN ||
    input.priceUsd > SCHEMA_LIMITS.PRICE_MAX
  ) {
    errors.priceUsd = 'Price must be between $0 and $1,000,000.';
  }

  if (!COUNTRIES_AND_CITIES[input.country]) {
    errors.country = 'Please select Syria, Lebanon, Jordan, or Iraq.';
  }

  if (city.length < SCHEMA_LIMITS.CITY_MIN || city.length > SCHEMA_LIMITS.CITY_MAX) {
    errors.city = 'Please choose a valid city.';
  }

  if (!input.deliveryAvailable && !input.handToHand) {
    errors.fulfillment = 'Select at least one option: Delivery or Hand-to-Hand pickup.';
  }

  return errors;
}

export function formatPrice(priceUsd: number, currency: CurrencyCode, lang: 'en' | 'ar' = 'en'): string {
  if (priceUsd === 0) {
    return lang === 'ar' ? 'مجاني' : 'Free';
  }
  const cfg = CURRENCY_CONFIG[currency];
  const converted = Math.round(priceUsd * cfg.rateFromUsd);
  const formattedNumber = converted.toLocaleString('en-US');
  if (currency === 'USD') {
    return `$${formattedNumber}`;
  }
  return `${formattedNumber} ${cfg.symbol}`;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ME';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export interface ListingFilterCriteria {
  region: RegionFilter;
  city?: string;
  category: 'all' | ListingCategory;
  searchQuery: string;
  deliveryOnly: boolean;
  handToHandOnly: boolean;
  under400: boolean;
  verifiedOnly: boolean;
  minPriceUsd?: number | null;
  maxPriceUsd?: number | null;
  sort: SortOption;
}

export function filterAndSortListings(
  listings: MarketplaceListing[],
  criteria: ListingFilterCriteria
): MarketplaceListing[] {
  const q = criteria.searchQuery.trim().toLowerCase();
  const minPrice =
    typeof criteria.minPriceUsd === 'number' && Number.isFinite(criteria.minPriceUsd)
      ? criteria.minPriceUsd
      : null;
  const maxPrice =
    typeof criteria.maxPriceUsd === 'number' && Number.isFinite(criteria.maxPriceUsd)
      ? criteria.maxPriceUsd
      : null;

  const filtered = listings.filter((item) => {
    if (item.status !== 'active') return false;
    if (criteria.region !== 'All' && item.country !== criteria.region) return false;
    if (
      criteria.region !== 'All' &&
      criteria.city &&
      criteria.city !== 'All' &&
      item.city.toLowerCase() !== criteria.city.toLowerCase()
    ) {
      return false;
    }
    if (criteria.category !== 'all') {
      if (criteria.category === 'free') {
        if (item.priceUsd !== 0 && item.category !== 'free') return false;
      } else if (item.category !== criteria.category) {
        return false;
      }
    }
    if (criteria.deliveryOnly && !item.deliveryAvailable) return false;
    if (criteria.handToHandOnly && !item.handToHand) return false;
    if (criteria.under400 && item.priceUsd > 400) return false;
    if (minPrice !== null && item.priceUsd < minPrice) return false;
    if (maxPrice !== null && item.priceUsd > maxPrice) return false;
    if (criteria.verifiedOnly && !item.verifiedSeller) return false;
    if (q) {
      const haystack = [
        item.title,
        item.titleAr ?? '',
        item.description,
        item.city,
        item.country,
        item.sellerName,
        item.category,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  const sorted = [...filtered];
  if (criteria.sort === 'price_asc') {
    sorted.sort((a, b) => a.priceUsd - b.priceUsd);
  } else if (criteria.sort === 'price_desc') {
    sorted.sort((a, b) => b.priceUsd - a.priceUsd);
  } else if (criteria.sort === 'newest') {
    sorted.sort((a, b) => b.createdAtMs - a.createdAtMs);
  } else {
    // Best match: user-posted live items + promoted first, then newest
    sorted.sort((a, b) => {
      const liveScoreA = a.isSeed ? 0 : 2;
      const liveScoreB = b.isSeed ? 0 : 2;
      const promoA = a.promoted ? 1 : 0;
      const promoB = b.promoted ? 1 : 0;
      if (liveScoreB + promoB !== liveScoreA + promoA) {
        return liveScoreB + promoB - (liveScoreA + promoA);
      }
      return b.createdAtMs - a.createdAtMs;
    });
  }

  return sorted;
}

export function buildConversationId(listingId: string, buyerId: string): string {
  const safeListing = listingId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  const safeBuyer = buyerId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  return `conv_${safeListing}_${safeBuyer}`;
}

export function isConversationUnread(
  thread: {
    buyerId: string;
    sellerId: string;
    lastSenderId?: string;
    buyerLastReadAtMs?: number;
    sellerLastReadAtMs?: number;
    updatedAtMs: number;
  },
  uid: string
): boolean {
  if (!uid || !thread.lastSenderId || thread.lastSenderId === uid) {
    return false;
  }
  const lastReadMs =
    uid === thread.buyerId
      ? (thread.buyerLastReadAtMs ?? 0)
      : uid === thread.sellerId
        ? (thread.sellerLastReadAtMs ?? 0)
        : Infinity;
  return thread.updatedAtMs > lastReadMs;
}

export function countUnreadConversations(
  threads: Array<{
    buyerId: string;
    sellerId: string;
    lastSenderId?: string;
    buyerLastReadAtMs?: number;
    sellerLastReadAtMs?: number;
    updatedAtMs: number;
  }>,
  uid: string
): number {
  if (!uid) return 0;
  let count = 0;
  for (const thread of threads) {
    if (isConversationUnread(thread, uid)) count++;
  }
  return count;
}

export function formatRelativeTime(
  timestampMs: number,
  lang: 'en' | 'ar' = 'en',
  nowMs: number = Date.now()
): string {
  if (!Number.isFinite(timestampMs) || timestampMs <= 0) return '';
  const diffSec = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (diffSec < 60) {
    return lang === 'ar' ? 'الآن' : 'Just now';
  }
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return lang === 'ar' ? `منذ ${diffMin} د` : `${diffMin}m ago`;
  }
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) {
    return lang === 'ar' ? `منذ ${diffHr} س` : `${diffHr}h ago`;
  }
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) {
    return lang === 'ar' ? 'أمس' : 'Yesterday';
  }
  if (diffDays < 7) {
    return lang === 'ar' ? `منذ ${diffDays} أ` : `${diffDays}d ago`;
  }
  return new Date(timestampMs).toLocaleDateString(lang === 'ar' ? 'ar-JO' : 'en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function formatMessageClock(timestampMs: number, lang: 'en' | 'ar' = 'en'): string {
  if (!Number.isFinite(timestampMs) || timestampMs <= 0) return '';
  return new Date(timestampMs).toLocaleTimeString(lang === 'ar' ? 'ar-JO' : 'en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

const VALID_REGIONS: RegionFilter[] = ['All', 'Syria', 'Lebanon', 'Jordan', 'Iraq'];
const VALID_CATEGORIES: Array<'all' | ListingCategory> = [
  'all',
  'electronics',
  'furniture',
  'home',
  'fashion',
  'sports',
  'games',
  'music',
  'collectibles',
  'free',
];

export interface MarketplaceUrlParams {
  listingId: string | null;
  region: RegionFilter;
  city: string;
  category: 'all' | ListingCategory;
  searchQuery: string;
  minPrice: string;
  maxPrice: string;
}

export function parseMarketplaceUrlParams(search: string): MarketplaceUrlParams {
  const params = new URLSearchParams(search);
  const rawRegion = params.get('region') as RegionFilter | null;
  const region: RegionFilter =
    rawRegion && VALID_REGIONS.includes(rawRegion) ? rawRegion : 'All';

  const rawCity = params.get('city') || 'All';
  const city =
    region !== 'All' && COUNTRIES_AND_CITIES[region].includes(rawCity) ? rawCity : 'All';

  const rawCat = params.get('cat') as 'all' | ListingCategory | null;
  const category: 'all' | ListingCategory =
    rawCat && VALID_CATEGORIES.includes(rawCat) ? rawCat : 'all';

  const rawListing = params.get('listing');
  const listingId = rawListing && isValidFirestoreId(rawListing) ? rawListing : null;

  const rawMin = params.get('min') || '';
  const rawMax = params.get('max') || '';
  const minPrice = /^\d+$/.test(rawMin) ? rawMin : '';
  const maxPrice = /^\d+$/.test(rawMax) ? rawMax : '';

  const searchQuery = (params.get('q') || '').slice(0, 80);

  return { listingId, region, city, category, searchQuery, minPrice, maxPrice };
}

export function buildMarketplaceUrlSearch(params: MarketplaceUrlParams): string {
  const sp = new URLSearchParams();
  if (params.listingId) sp.set('listing', params.listingId);
  if (params.region !== 'All') sp.set('region', params.region);
  if (params.region !== 'All' && params.city !== 'All') sp.set('city', params.city);
  if (params.category !== 'all') sp.set('cat', params.category);
  if (params.searchQuery.trim()) sp.set('q', params.searchQuery.trim());
  if (params.minPrice.trim()) sp.set('min', params.minPrice.trim());
  if (params.maxPrice.trim()) sp.set('max', params.maxPrice.trim());
  const str = sp.toString();
  return str ? `?${str}` : '';
}
