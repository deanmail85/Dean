import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, PlusCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { CATEGORY_OPTIONS, CONDITION_OPTIONS, COUNTRY_META } from '../data/catalog';
import { createListingDoc } from '../services/firestoreService';
import {
  CountryCode,
  LanguageCode,
  ListingCategory,
  ListingCondition,
  MarketplaceListing,
} from '../types/marketplace';
import { COUNTRIES_AND_CITIES, FieldErrors, validateListingInput } from '../utils/validation';
import { PhotoUploader } from './PhotoUploader';

interface PostItemViewProps {
  lang: LanguageCode;
  onRequireAuth: () => void;
  onListingCreated: (listing: MarketplaceListing) => void;
}

const COUNTRIES: CountryCode[] = ['Syria', 'Lebanon', 'Jordan', 'Iraq'];

export function PostItemView({
  lang,
  onRequireAuth,
  onListingCreated,
}: PostItemViewProps) {
  const { user, profile } = useAuth();
  const isAr = lang === 'ar';

  const defaultCountry: CountryCode = profile?.country || 'Jordan';
  const [title, setTitle] = useState('');
  const [priceUsd, setPriceUsd] = useState('');
  const [negotiable, setNegotiable] = useState(true);
  const [category, setCategory] = useState<ListingCategory>('electronics');
  const [condition, setCondition] = useState<ListingCondition>('like_new');
  const [country, setCountry] = useState<CountryCode>(defaultCountry);
  const [city, setCity] = useState<string>(profile?.city || COUNTRIES_AND_CITIES[defaultCountry][0]);
  const [deliveryAvailable, setDeliveryAvailable] = useState(true);
  const [handToHand, setHandToHand] = useState(true);
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);

  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successTitle, setSuccessTitle] = useState<string | null>(null);

  useEffect(() => {
    const cities = COUNTRIES_AND_CITIES[country];
    if (!cities.includes(city)) {
      setCity(cities[0]);
    }
  }, [country, city]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSuccessTitle(null);

    if (!user) {
      onRequireAuth();
      return;
    }

    const parsedPrice = category === 'free' ? 0 : Number(priceUsd);
    const validation = validateListingInput({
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
    });
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    setSubmitting(true);
    try {
      const created = await createListingDoc(
        user.uid,
        profile?.displayName || user.displayName || 'Member',
        {
          title,
          description,
          priceUsd: parsedPrice,
          negotiable,
          category,
          condition,
          country,
          city,
          deliveryAvailable,
          handToHand,
          imagePreset: category,
          photos,
        }
      );
      setSuccessTitle(created.title);
      setTitle('');
      setPriceUsd('');
      setDescription('');
      setPhotos([]);
      setErrors({});
      onListingCreated(created);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? isAr
            ? 'تعذر نشر الإعلان في قاعدة البيانات. يرجى المحاولة مرة أخرى.'
            : 'Could not publish your listing to the database. Please try again.'
          : 'Error publishing listing.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          {isAr ? 'أضف إعلاناً جديداً' : 'Post a New Listing'}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {isAr
            ? 'انشر منتجك مباشرة ليظهر للمشترين في سوريا ولبنان والأردن والعراق.'
            : 'Publish your item directly to buyers across Syria, Lebanon, Jordan, and Iraq.'}
        </p>
      </div>

      {!user && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-emerald-950 dark:text-emerald-200">
              {isAr ? 'أنشئ حسابك لنشر إعلانك' : 'Create an account to publish listings'}
            </h2>
            <p className="text-xs text-emerald-800 dark:text-emerald-300 mt-0.5">
              {isAr
                ? 'سجّل عبر Google أو بريد إلكتروني جديد لحفظ إعلاناتك وتلقي رسائل المشترين.'
                : 'Sign up with Google or a new email to save listings to your account and receive buyer messages.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onRequireAuth}
            className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            {isAr ? 'إنشاء حساب / دخول' : 'Create Account'}
          </button>
        </div>
      )}

      {successTitle && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 p-4 flex items-center gap-3 text-sm text-emerald-800 dark:text-emerald-200"
        >
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
          <span>
            {isAr
              ? `تم نشر "${successTitle}" وحفظه في قاعدة البيانات بنجاح.`
              : `"${successTitle}" is now live and saved to the marketplace database.`}
          </span>
        </div>
      )}

      {submitError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-700 dark:text-red-300"
        >
          {submitError}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6"
      >
        <PhotoUploader
          photos={photos}
          lang={lang}
          onChange={setPhotos}
          disabled={submitting}
          inputId="post-photo-input"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="sm:col-span-2">
            <label
              htmlFor="post-title"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              {isAr ? 'عنوان الإعلان' : 'Item Title'}
            </label>
            <input
              id="post-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                isAr
                  ? 'مثال: آيفون 15 برو 256 جيجا حالة ممتازة'
                  : 'e.g. iPhone 15 Pro 256GB Natural Titanium'
              }
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            {errors.title && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.title}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="post-category"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              {isAr ? 'الفئة' : 'Category'}
            </label>
            <select
              id="post-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ListingCategory)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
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
              htmlFor="post-condition"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              {isAr ? 'الحالة' : 'Condition'}
            </label>
            <select
              id="post-condition"
              value={condition}
              onChange={(e) => setCondition(e.target.value as ListingCondition)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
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
              htmlFor="post-price"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              {isAr ? 'السعر بالدولار (USD)' : 'Price (USD)'}
            </label>
            <input
              id="post-price"
              type="number"
              min={0}
              max={1000000}
              disabled={category === 'free'}
              value={category === 'free' ? '0' : priceUsd}
              onChange={(e) => setPriceUsd(e.target.value)}
              placeholder="250"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-60 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            {errors.priceUsd && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.priceUsd}</p>
            )}
          </div>

          <div className="flex items-end pb-2">
            <label className="inline-flex items-center gap-2.5 cursor-pointer text-sm text-slate-700 dark:text-slate-300">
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
              htmlFor="post-country"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              {isAr ? 'الدولة' : 'Country'}
            </label>
            <select
              id="post-country"
              value={country}
              onChange={(e) => setCountry(e.target.value as CountryCode)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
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
              htmlFor="post-city"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              {isAr ? 'المدينة' : 'City'}
            </label>
            <select
              id="post-city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              {COUNTRIES_AND_CITIES[country].map((ct) => (
                <option key={ct} value={ct}>
                  {ct}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2 space-y-2">
            <span className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              {isAr ? 'خيارات التسليم' : 'Exchange Options'}
            </span>
            <div className="flex flex-wrap gap-6">
              <label className="inline-flex items-center gap-2.5 cursor-pointer text-sm text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={handToHand}
                  onChange={(e) => setHandToHand(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                />
                <span>{isAr ? 'تسليم من إيد لإيد' : 'Hand-to-Hand Meetup'}</span>
              </label>
              <label className="inline-flex items-center gap-2.5 cursor-pointer text-sm text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={deliveryAvailable}
                  onChange={(e) => setDeliveryAvailable(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                />
                <span>{isAr ? 'توصيل محلي / شحن' : 'Local Delivery Available'}</span>
              </label>
            </div>
            {errors.fulfillment && (
              <p className="text-xs text-red-600 dark:text-red-400">{errors.fulfillment}</p>
            )}
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="post-description"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              {isAr ? 'الوصف والتفاصيل' : 'Description'}
            </label>
            <textarea
              id="post-description"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                isAr
                  ? 'اذكر حالة المنتج، الملحقات، والمنطقة المفضلة للاستلام...'
                  : 'Describe condition, included accessories, and preferred pickup neighborhood...'
              }
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.description}</p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors flex items-center gap-2"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <PlusCircle className="w-4 h-4" />
            )}
            <span>
              {user
                ? isAr
                  ? 'نشر الإعلان الآن'
                  : 'Publish Listing'
                : isAr
                  ? 'سجّل لنشر الإعلان'
                  : 'Sign Up & Publish'}
            </span>
          </button>
        </div>
      </form>
    </section>
  );
}
