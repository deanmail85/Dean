import { useEffect, useState } from 'react';
import { Loader2, MapPin, ShieldCheck, X } from 'lucide-react';
import { COUNTRY_META, SEED_SELLER_PROFILES } from '../data/catalog';
import { fetchUserPublicProfile } from '../services/firestoreService';
import {
  CurrencyCode,
  LanguageCode,
  MarketplaceListing,
  SellerProfileSummary,
} from '../types/marketplace';
import { formatPrice, getInitials } from '../utils/validation';
import { ProductMedia } from './ProductMedia';

interface SellerProfileModalProps {
  seller: SellerProfileSummary | null;
  allListings: MarketplaceListing[];
  lang: LanguageCode;
  currency: CurrencyCode;
  onClose: () => void;
  onSelectListing: (listing: MarketplaceListing) => void;
}

export function SellerProfileModal({
  seller,
  allListings,
  lang,
  currency,
  onClose,
  onSelectListing,
}: SellerProfileModalProps) {
  const isAr = lang === 'ar';
  const [resolved, setResolved] = useState<SellerProfileSummary | null>(seller);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!seller) {
      setResolved(null);
      return;
    }

    const seedProfile = SEED_SELLER_PROFILES[seller.uid];
    if (seedProfile) {
      setResolved({
        uid: seedProfile.uid,
        displayName: seedProfile.displayName,
        country: seedProfile.country,
        city: seedProfile.city,
        bio: isAr ? seedProfile.bioAr : seedProfile.bioEn,
        verifiedSeller: seedProfile.verifiedSeller,
        isSeed: true,
      });
      return;
    }

    setResolved(seller);
    let cancelled = false;
    setLoading(true);
    fetchUserPublicProfile(seller.uid)
      .then((docProfile) => {
        if (!cancelled && docProfile) {
          setResolved({
            uid: docProfile.uid,
            displayName: docProfile.displayName,
            country: docProfile.country,
            city: docProfile.city,
            bio: docProfile.bio,
            photoURL: docProfile.photoURL,
            verifiedSeller: true,
            isSeed: false,
          });
        }
      })
      .catch((err) => console.error('Could not load seller profile:', err))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [seller, isAr]);

  if (!seller || !resolved) return null;

  const sellerListings = allListings.filter(
    (item) => item.sellerId === seller.uid && item.status === 'active'
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="seller-profile-title"
    >
      <div className="relative w-full max-w-3xl my-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2
            id="seller-profile-title"
            className="text-base font-bold text-slate-900 dark:text-slate-100"
          >
            {isAr ? 'ملف البائع' : 'Seller Profile'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق ملف البائع' : 'Close seller profile'}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[82vh] overflow-y-auto">
          {/* Seller Summary Header */}
          <div className="flex items-start gap-4">
            {resolved.photoURL ? (
              <img
                src={resolved.photoURL}
                alt={resolved.displayName}
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-full bg-emerald-600 text-white text-xl font-bold flex items-center justify-center shrink-0">
                {getInitials(resolved.displayName)}
              </div>
            )}

            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex items-center gap-2">
                <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100 truncate">
                  {resolved.displayName}
                </h3>
                {resolved.verifiedSeller && (
                  <ShieldCheck
                    className="w-5 h-5 text-emerald-600 shrink-0"
                    aria-label={isAr ? 'بائع موثق' : 'Verified seller'}
                  />
                )}
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>
                  {resolved.city},{' '}
                  {isAr ? COUNTRY_META[resolved.country].labelAr : resolved.country}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {sellerListings.length}{' '}
                  {isAr ? 'إعلان نشط' : sellerListings.length === 1 ? 'active listing' : 'active listings'}
                </span>
              </p>

              {loading ? (
                <div className="flex items-center gap-2 text-xs text-slate-400 pt-1">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{isAr ? 'جاري تحميل النبذة...' : 'Loading bio...'}</span>
                </div>
              ) : resolved.bio ? (
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed pt-1">
                  {resolved.bio}
                </p>
              ) : null}
            </div>
          </div>

          {/* Seller's Active Listings */}
          <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-5">
            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {isAr
                ? `إعلانات ${resolved.displayName}`
                : `Listings by ${resolved.displayName}`}
            </h4>

            {sellerListings.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
                {isAr ? 'لا توجد إعلانات نشطة حالياً.' : 'No active listings right now.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {sellerListings.map((item) => {
                  const displayTitle = isAr && item.titleAr ? item.titleAr : item.title;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectListing(item)}
                      className="group text-start rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 overflow-hidden hover:border-emerald-500/60 transition-colors flex flex-col"
                    >
                      <ProductMedia
                        imageUrl={item.imageUrl}
                        preset={item.imagePreset}
                        title={displayTitle}
                        className="aspect-[4/3] w-full"
                      />
                      <div className="p-3 space-y-1">
                        <p className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                          {formatPrice(item.priceUsd, currency, lang)}
                        </p>
                        <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 line-clamp-2">
                          {displayTitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
