import React, { useEffect, useState } from 'react';
import {
  Check,
  ExternalLink,
  Heart,
  Link2,
  Loader2,
  MapPin,
  MessageSquare,
  Package,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { CONDITION_OPTIONS, COUNTRY_META } from '../data/catalog';
import { fetchListingPhotos, sendListingMessage } from '../services/firestoreService';
import {
  ConversationThread,
  CurrencyCode,
  LanguageCode,
  MarketplaceListing,
  SellerProfileSummary,
} from '../types/marketplace';
import { formatPrice, getInitials } from '../utils/validation';
import { ProductMedia } from './ProductMedia';

interface ListingModalProps {
  listing: MarketplaceListing | null;
  lang: LanguageCode;
  currency: CurrencyCode;
  isSaved: boolean;
  onClose: () => void;
  onToggleSave: (listingId: string) => void;
  onRequireAuth: () => void;
  onConversationStarted: (conv: ConversationThread) => void;
  onOpenSeller: (seller: SellerProfileSummary) => void;
}

export function ListingModal({
  listing,
  lang,
  currency,
  isSaved,
  onClose,
  onToggleSave,
  onRequireAuth,
  onConversationStarted,
  onOpenSeller,
}: ListingModalProps) {
  const { user, profile } = useAuth();
  const isAr = lang === 'ar';
  const [messageText, setMessageText] = useState('');
  const [sending, setSending] = useState(false);
  const [sentNotice, setSentNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [galleryPhotos, setGalleryPhotos] = useState<string[]>([]);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  useEffect(() => {
    setMessageText('');
    setSentNotice(false);
    setErrorMsg(null);
    setCopiedLink(false);
    setActivePhotoIndex(0);

    if (!listing) {
      setGalleryPhotos([]);
      return;
    }

    const base = listing.imageUrl ? [listing.imageUrl] : [];
    setGalleryPhotos(base);

    if ((listing.photoCount ?? 0) > 1 && !listing.isSeed) {
      let cancelled = false;
      fetchListingPhotos(listing.id)
        .then((photos) => {
          if (!cancelled && photos.length > 0) {
            setGalleryPhotos(photos);
          }
        })
        .catch((err) => console.error('Could not load listing gallery:', err));
      return () => {
        cancelled = true;
      };
    }
  }, [listing]);

  if (!listing) return null;

  const title = isAr && listing.titleAr ? listing.titleAr : listing.title;
  const description = isAr && listing.descriptionAr ? listing.descriptionAr : listing.description;
  const conditionMeta = CONDITION_OPTIONS.find((c) => c.id === listing.condition);
  const isOwnListing = user && listing.sellerId === user.uid;
  const currentImageUrl = galleryPhotos[activePhotoIndex] ?? listing.imageUrl;

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?listing=${encodeURIComponent(listing.id)}`
      : `?listing=${encodeURIComponent(listing.id)}`;

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
    `${title} — ${formatPrice(listing.priceUsd, currency, lang)}\n${shareUrl}`
  )}`;

  const handleCopyShareLink = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const input = document.createElement('input');
        input.value = shareUrl;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
      }
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    const trimmed = messageText.trim();
    if (!trimmed) return;

    setSending(true);
    setErrorMsg(null);
    try {
      const conv = await sendListingMessage({
        listing,
        buyerId: user.uid,
        buyerName: profile?.displayName || user.displayName || 'Member',
        text: trimmed,
      });
      setMessageText('');
      setSentNotice(true);
      onConversationStarted(conv);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? isAr
            ? 'تعذر إرسال الرسالة. يرجى المحاولة مجدداً.'
            : 'Could not send message. Please try again.'
          : 'Error sending message.'
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="listing-detail-title"
    >
      <div className="relative w-full max-w-4xl my-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
            {listing.city}, {isAr ? COUNTRY_META[listing.country].labelAr : listing.country}
            {' · '}
            {conditionMeta ? (isAr ? conditionMeta.labelAr : conditionMeta.labelEn) : listing.condition}
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyShareLink()}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              {copiedLink ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Link2 className="w-3.5 h-3.5" />
              )}
              <span>
                {copiedLink
                  ? isAr
                    ? 'تم النسخ'
                    : 'Link copied'
                  : isAr
                    ? 'نسخ الرابط'
                    : 'Copy link'}
              </span>
            </button>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={isAr ? 'مشاركة عبر واتساب' : 'Share on WhatsApp'}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5 text-emerald-600" />
              <span className="hidden sm:inline">{isAr ? 'واتساب' : 'WhatsApp'}</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label={isAr ? 'إغلاق تفاصيل الإعلان' : 'Close listing details'}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 max-h-[82vh] overflow-y-auto">
          {/* Media column */}
          <div className="bg-slate-50 dark:bg-slate-950 p-6 flex flex-col items-center justify-center gap-3">
            <ProductMedia
              imageUrl={currentImageUrl}
              preset={listing.imagePreset}
              title={title}
              className="w-full aspect-[4/3] rounded-xl"
            />
            {galleryPhotos.length > 1 && (
              <div className="grid grid-cols-4 gap-2 w-full">
                {galleryPhotos.map((photoUrl, idx) => (
                  <button
                    key={`${idx}-${photoUrl.slice(0, 20)}`}
                    type="button"
                    onClick={() => setActivePhotoIndex(idx)}
                    aria-label={isAr ? `عرض الصورة ${idx + 1}` : `View photo ${idx + 1}`}
                    className={`aspect-[4/3] rounded-lg overflow-hidden border-2 transition-colors ${
                      idx === activePhotoIndex
                        ? 'border-emerald-600'
                        : 'border-transparent opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={photoUrl}
                      alt={`${title} ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Contiguous Purchase & Contact Module */}
          <div className="p-6 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                    {formatPrice(listing.priceUsd, currency, lang)}
                  </span>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {listing.negotiable
                      ? isAr
                        ? 'قابل للتفاوض'
                        : 'Negotiable'
                      : isAr
                        ? 'سعر نهائي'
                        : 'Firm price'}
                  </span>
                </div>
                <h2
                  id="listing-detail-title"
                  className="mt-2 text-xl font-bold text-slate-900 dark:text-slate-100 leading-snug"
                >
                  {title}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600 dark:text-slate-400 border-y border-slate-100 dark:border-slate-800 py-3">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                  {listing.city}, {isAr ? COUNTRY_META[listing.country].labelAr : listing.country}
                </span>
                {listing.handToHand && (
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-emerald-600" />
                    {isAr ? 'تسليم من إيد لإيد' : 'Hand-to-Hand'}
                  </span>
                )}
                {listing.deliveryAvailable && (
                  <span className="inline-flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5 text-emerald-600" />
                    {isAr ? 'توصيل متاح' : 'Delivery available'}
                  </span>
                )}
              </div>

              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {description}
              </p>

              {/* Clickable Seller Profile Row */}
              <div className="flex items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    onOpenSeller({
                      uid: listing.sellerId,
                      displayName: listing.sellerName,
                      country: listing.country,
                      city: listing.city,
                      bio: '',
                      verifiedSeller: listing.verifiedSeller,
                      isSeed: listing.isSeed,
                    })
                  }
                  className="flex items-center gap-3 text-start group rounded-xl p-1 -m-1 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                >
                  <div className="w-10 h-10 rounded-full bg-emerald-600 text-white text-sm font-bold flex items-center justify-center shrink-0">
                    {getInitials(listing.sellerName)}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 flex items-center gap-1.5">
                      <span>{listing.sellerName}</span>
                      {listing.verifiedSeller && (
                        <ShieldCheck className="w-4 h-4 text-emerald-600" aria-label="Verified seller" />
                      )}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {listing.city}, {listing.country} ·{' '}
                      <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                        {isAr ? 'عرض الملف والإعلانات' : 'View profile'}
                      </span>
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleSave(listing.id)}
                  className={`px-3.5 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                    isSaved
                      ? 'border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                  {isSaved ? (isAr ? 'محفوظ' : 'Saved') : isAr ? 'حفظ' : 'Save'}
                </button>
              </div>
            </div>

            {/* Direct Message Composer */}
            {!isOwnListing && (
              <form onSubmit={handleSendMessage} className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <label
                  htmlFor="listing-message-input"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  {isAr ? `راسل ${listing.sellerName}` : `Message ${listing.sellerName}`}
                </label>
                {sentNotice && (
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                    <Check className="w-4 h-4" />
                    {isAr ? 'تم إرسال رسالتك! يمكنك المتابعة في الرسائل.' : 'Message sent! View it anytime in Inbox.'}
                  </p>
                )}
                {errorMsg && (
                  <p className="text-xs text-red-600 dark:text-red-400">{errorMsg}</p>
                )}
                <div className="flex items-center gap-2">
                  <input
                    id="listing-message-input"
                    type="text"
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    placeholder={
                      isAr
                        ? 'مرحباً، هل هذا المنتج ما زال متوفراً؟'
                        : 'Hi, is this item still available?'
                    }
                    className="flex-1 px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                  <button
                    type="submit"
                    disabled={sending}
                    className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    {sending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <MessageSquare className="w-4 h-4" />
                    )}
                    {isAr ? 'إرسال' : 'Send'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
