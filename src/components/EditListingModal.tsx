import React, { useEffect, useState } from 'react';
import { Loader2, Save, X } from 'lucide-react';
import { CATEGORY_OPTIONS, CONDITION_OPTIONS, COUNTRY_META } from '../data/catalog';
import { fetchListingPhotos, updateListingDoc } from '../services/firestoreService';
import {
  CountryCode,
  LanguageCode,
  ListingCategory,
  ListingCondition,
  MarketplaceListing,
} from '../types/marketplace';
import { COUNTRIES_AND_CITIES, FieldErrors, validateListingInput } from '../utils/validation';
import { PhotoUploader } from './PhotoUploader';

interface EditListingModalProps {
  listing: MarketplaceListing | null;
  uid: string;
  lang: LanguageCode;
  onClose: () => void;
  onSaved: (updated: MarketplaceListing) => void;
}

const COUNTRIES: CountryCode[] = ['Syria', 'Lebanon', 'Jordan', 'Iraq'];

export function EditListingModal({
  listing,
  uid,
  lang,
  onClose,
  onSaved,
}: EditListingModalProps) {
  const isAr = lang === 'ar';

  const [title, setTitle] = useState('');
  const [priceUsd, setPriceUsd] = useState('');
  const [negotiable, setNegotiable] = useState(true);
  const [category, setCategory] = useState<ListingCategory>('electronics');
  const [condition, setCondition] = useState<ListingCondition>('like_new');
  const [country, setCountry] = useState<CountryCode>('Jordan');
  const [city, setCity] = useState('Amman');
  const [deliveryAvailable, setDeliveryAvailable] = useState(true);
  const [handToHand, setHandToHand] = useState(true);
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [photosChanged, setPhotosChanged] = useState(false);
  const [loadingPhotos, setLoadingPhotos] = useState(false);

  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!listing) return;
    setTitle(listing.title);
    setPriceUsd(String(listing.priceUsd));
    setNegotiable(listing.negotiable);
    setCategory(listing.category);
    setCondition(listing.condition);
    setCountry(listing.country);
    setCity(listing.city);
    setDeliveryAvailable(listing.deliveryAvailable);
    setHandToHand(listing.handToHand);
    setDescription(listing.description);
    setErrors({});
    setSaveError(null);
    setPhotosChanged(false);

    const initialCover =
      listing.imageUrl && listing.imageUrl.startsWith('data:image/') ? [listing.imageUrl] : [];
    setPhotos(initialCover);

    if ((listing.photoCount ?? 0) > 0 && !listing.isSeed) {
      let cancelled = false;
      setLoadingPhotos(true);
      fetchListingPhotos(listing.id)
        .then((loaded) => {
          if (!cancelled && loaded.length > 0) {
            setPhotos(loaded);
          }
        })
        .catch((err) => console.error('Could not load listing photos:', err))
        .finally(() => {
          if (!cancelled) setLoadingPhotos(false);
        });
      return () => {
        cancelled = true;
      };
    }
  }, [listing]);

  useEffect(() => {
    const cities = COUNTRIES_AND_CITIES[country];
    if (!cities.includes(city)) {
      setCity(cities[0]);
    }
  }, [country, city]);

  if (!listing) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);

    const parsedPrice = category === 'free' ? 0 : Number(priceUsd);
    const input = {
      title,
      description,
      priceUsd: Number.isNaN(parsedPrice) ? -1 : parsedPrice,
      negotiable,
      category,
      condition,
      country,
      city,
      deliveryAvailable,
      handToHand,
      imagePreset: category,
      photos,
    };

    const validation = validateListingInput(input);
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    setSaving(true);
    try {
      const updatedFields = await updateListingDoc(uid, listing.id, input, photosChanged);
      onSaved({ ...listing, ...updatedFields });
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? isAr
            ? 'تعذّر حفظ التعديلات. يرجى المحاولة مرة أخرى.'
            : 'Could not save listing changes. Please try again.'
          : 'Error saving listing.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-listing-title"
    >
      <div className="relative w-full max-w-2xl my-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2
            id="edit-listing-title"
            className="text-lg font-bold text-slate-900 dark:text-slate-100"
          >
            {isAr ? 'تعديل الإعلان' : 'Edit Listing'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق نافذة التعديل' : 'Close edit modal'}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="p-6 space-y-5 max-h-[82vh] overflow-y-auto"
        >
          {saveError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-3.5 text-sm text-red-700 dark:text-red-300"
            >
              {saveError}
            </div>
          )}

          {loadingPhotos ? (
            <div className="py-4 flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
              <span>{isAr ? 'جاري تحميل الصور...' : 'Loading photos...'}</span>
            </div>
          ) : (
            <PhotoUploader
              photos={photos}
              lang={lang}
              inputId="edit-listing-photo-input"
              onChange={(next) => {
                setPhotos(next);
                setPhotosChanged(true);
              }}
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="edit-item-title"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                {isAr ? 'عنوان الإعلان' : 'Item Title'}
              </label>
              <input
                id="edit-item-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
              {errors.title && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.title}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="edit-item-category"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                {isAr ? 'الفئة' : 'Category'}
              </label>
              <select
                id="edit-item-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ListingCategory)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {CATEGORY_OPTIONS.filter((c) => c.id !== 'all').map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {isAr ? cat.labelAr : cat.labelEn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="edit-item-condition"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                {isAr ? 'الحالة' : 'Condition'}
              </label>
              <select
                id="edit-item-condition"
                value={condition}
                onChange={(e) => setCondition(e.target.value as ListingCondition)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {CONDITION_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {isAr ? opt.labelAr : opt.labelEn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="edit-item-price"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                {isAr ? 'السعر بالدولار (USD)' : 'Price (USD)'}
              </label>
              <input
                id="edit-item-price"
                type="number"
                min={0}
                max={1000000}
                disabled={category === 'free'}
                value={category === 'free' ? '0' : priceUsd}
                onChange={(e) => setPriceUsd(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 tabular-nums"
              />
              {errors.priceUsd && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.priceUsd}</p>
              )}
            </div>

            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 cursor-pointer text-sm text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={negotiable}
                  onChange={(e) => setNegotiable(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                />
                <span>{isAr ? 'السعر قابل للتفاوض' : 'Price is negotiable'}</span>
              </label>
            </div>

            <div>
              <label
                htmlFor="edit-item-country"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                {isAr ? 'الدولة' : 'Country'}
              </label>
              <select
                id="edit-item-country"
                value={country}
                onChange={(e) => setCountry(e.target.value as CountryCode)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {isAr ? COUNTRY_META[c].labelAr : COUNTRY_META[c].labelEn}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="edit-item-city"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                {isAr ? 'المدينة' : 'City'}
              </label>
              <select
                id="edit-item-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {COUNTRIES_AND_CITIES[country].map((ct) => (
                  <option key={ct} value={ct}>
                    {ct}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 flex flex-wrap gap-6 pt-1">
              <label className="inline-flex items-center gap-2 cursor-pointer text-sm text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={handToHand}
                  onChange={(e) => setHandToHand(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                />
                <span>{isAr ? 'تسليم من إيد لإيد' : 'Hand-to-Hand Meetup'}</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer text-sm text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={deliveryAvailable}
                  onChange={(e) => setDeliveryAvailable(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                />
                <span>{isAr ? 'توصيل محلي / شحن' : 'Local Delivery Available'}</span>
              </label>
              {errors.fulfillment && (
                <p className="w-full text-xs text-red-600 dark:text-red-400">
                  {errors.fulfillment}
                </p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="edit-item-description"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                {isAr ? 'الوصف والتفاصيل' : 'Description'}
              </label>
              <textarea
                id="edit-item-description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
              {errors.description && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {errors.description}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>{isAr ? 'حفظ التعديلات' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
