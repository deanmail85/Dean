export type CountryCode = 'Syria' | 'Lebanon' | 'Jordan' | 'Iraq';
export type RegionFilter = 'All' | CountryCode;
export type CurrencyCode = 'USD' | 'JOD' | 'IQD' | 'SYP' | 'LBP';
export type LanguageCode = 'en' | 'ar';
export type AuthProviderType = 'google' | 'email';
export type ListingCategory =
  | 'electronics'
  | 'furniture'
  | 'home'
  | 'fashion'
  | 'sports'
  | 'games'
  | 'music'
  | 'collectibles'
  | 'free';
export type ListingCondition = 'new' | 'like_new' | 'good' | 'fair';
export type ListingStatus = 'active' | 'sold' | 'archived';
export type SortOption = 'best' | 'newest' | 'price_asc' | 'price_desc';
export type AppTab = 'home' | 'inbox' | 'post' | 'saved' | 'account';

// Synchronized verbatim with firebase-blueprint.json
export const SCHEMA_LIMITS = {
  ID_REGEX: /^[a-zA-Z0-9_-]+$/,
  ID_MAX: 128,
  DISPLAY_NAME_MIN: 2,
  DISPLAY_NAME_MAX: 80,
  CITY_MIN: 2,
  CITY_MAX: 60,
  BIO_MAX: 300,
  EMAIL_MIN: 3,
  EMAIL_MAX: 160,
  PHOTO_URL_MAX: 500,
  LISTING_TITLE_MIN: 3,
  LISTING_TITLE_MAX: 120,
  LISTING_DESC_MIN: 5,
  LISTING_DESC_MAX: 1000,
  PRICE_MIN: 0,
  PRICE_MAX: 1000000,
  MESSAGE_MIN: 1,
  MESSAGE_MAX: 600,
  LAST_MESSAGE_MAX: 500,
  IMAGE_DATA_URL_MAX: 140000,
  MAX_LISTING_PHOTOS: 4,
  PASSWORD_MIN: 8,
} as const;

export interface UserPublicProfile {
  uid: string;
  displayName: string;
  country: CountryCode;
  city: string;
  bio: string;
  authProvider: AuthProviderType;
  photoURL: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  termsAccepted: boolean;
  preferredCurrency: CurrencyCode;
  preferredLanguage: LanguageCode;
  authProvider: AuthProviderType;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SellerProfileSummary {
  uid: string;
  displayName: string;
  country: CountryCode;
  city: string;
  bio: string;
  photoURL?: string;
  verifiedSeller?: boolean;
  isSeed?: boolean;
}

export interface ListingPhotoItem {
  id: string;
  sellerId: string;
  dataUrl: string;
  order: number;
  createdAtMs: number;
}

export interface MarketplaceListing {
  id: string;
  sellerId: string;
  sellerName: string;
  title: string;
  titleAr?: string;
  description: string;
  descriptionAr?: string;
  priceUsd: number;
  negotiable: boolean;
  category: ListingCategory;
  condition: ListingCondition;
  country: CountryCode;
  city: string;
  deliveryAvailable: boolean;
  handToHand: boolean;
  status: ListingStatus;
  imagePreset: string;
  imageUrl?: string;
  photoCount?: number;
  promoted?: boolean;
  verifiedSeller?: boolean;
  createdAtMs: number;
  isSeed?: boolean;
}

export interface ConversationThread {
  id: string;
  buyerId: string;
  sellerId: string;
  buyerName: string;
  sellerName: string;
  listingId: string;
  listingTitle: string;
  listingPriceUsd: number;
  lastMessage: string;
  lastSenderId?: string;
  buyerLastReadAtMs?: number;
  sellerLastReadAtMs?: number;
  updatedAtMs: number;
  isSeed?: boolean;
}

export interface ChatMessageItem {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAtMs: number;
}

export interface SignUpFormInput {
  displayName: string;
  email: string;
  password: string;
  confirmPassword: string;
  country: CountryCode;
  city: string;
  termsAccepted: boolean;
}

export interface SignInFormInput {
  email: string;
  password: string;
}

export interface ListingFormInput {
  title: string;
  description: string;
  priceUsd: number;
  negotiable: boolean;
  category: ListingCategory;
  condition: ListingCondition;
  country: CountryCode;
  city: string;
  deliveryAvailable: boolean;
  handToHand: boolean;
  imagePreset: string;
  photos?: string[];
}
