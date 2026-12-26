import React, { useRef, useState } from 'react';
import { ImagePlus, Loader2, Star, Trash2 } from 'lucide-react';
import { LanguageCode, SCHEMA_LIMITS } from '../types/marketplace';
import { compressListingPhoto } from '../utils/imageUpload';

interface PhotoUploaderProps {
  photos: string[];
  lang: LanguageCode;
  onChange: (nextPhotos: string[]) => void;
  disabled?: boolean;
  inputId?: string;
}

export function PhotoUploader({
  photos,
  lang,
  onChange,
  disabled = false,
  inputId = 'listing-photo-input',
}: PhotoUploaderProps) {
  const isAr = lang === 'ar';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remainingSlots = Math.max(0, SCHEMA_LIMITS.MAX_LISTING_PHOTOS - photos.length);

  const processFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0 || remainingSlots <= 0) return;

    setError(null);
    setProcessing(true);
    try {
      const selected = files.slice(0, remainingSlots);
      const compressed: string[] = [];
      for (const file of selected) {
        const dataUrl = await compressListingPhoto(file);
        compressed.push(dataUrl);
      }
      if (compressed.length > 0) {
        onChange([...photos, ...compressed]);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isAr
            ? 'تعذّر معالجة الصورة. جرّب ملف JPG أو PNG.'
            : 'Could not process selected photo. Try a JPG, PNG, or WebP image.'
      );
    } finally {
      setProcessing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      void processFiles(e.target.files);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (disabled || processing) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void processFiles(e.dataTransfer.files);
    }
  };

  const handleRemove = (index: number) => {
    onChange(photos.filter((_, i) => i !== index));
  };

  const handleMakeCover = (index: number) => {
    if (index === 0 || index >= photos.length) return;
    const chosen = photos[index];
    const rest = photos.filter((_, i) => i !== index);
    onChange([chosen, ...rest]);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-2">
        <label
          htmlFor={inputId}
          className="block text-sm font-medium text-slate-700 dark:text-slate-300"
        >
          {isAr ? 'صور المنتج' : 'Item Photos'}
        </label>
        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          {photos.length}/{SCHEMA_LIMITS.MAX_LISTING_PHOTOS}
        </span>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled && remainingSlots > 0) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`rounded-xl border border-dashed p-5 text-center transition-colors ${
          dragging
            ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30'
            : 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/50'
        }`}
      >
        <input
          ref={fileInputRef}
          id={inputId}
          type="file"
          accept="image/*"
          multiple
          disabled={disabled || processing || remainingSlots === 0}
          onChange={handleFileChange}
          className="sr-only"
        />

        <div className="flex flex-col items-center gap-2">
          {processing ? (
            <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
          ) : (
            <ImagePlus className="w-6 h-6 text-slate-500 dark:text-slate-400" />
          )}
          <div className="text-xs text-slate-600 dark:text-slate-400">
            <button
              type="button"
              disabled={disabled || processing || remainingSlots === 0}
              onClick={() => fileInputRef.current?.click()}
              className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline disabled:opacity-50"
            >
              {remainingSlots === 0
                ? isAr
                  ? 'تم الوصول للحد الأقصى (4 صور)'
                  : 'Maximum 4 photos added'
                : isAr
                  ? 'اختر صوراً من جهازك'
                  : 'Choose photos'}
            </button>
            {remainingSlots > 0 && (
              <span>
                {isAr
                  ? ' أو اسحبها وأفلتها هنا (يتم ضغطها تلقائياً)'
                  : ' or drag & drop here (auto-compressed for fast loading)'}
              </span>
            )}
          </div>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      {photos.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {photos.map((src, idx) => (
            <div
              key={`${idx}-${src.slice(0, 24)}`}
              className="relative rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 aspect-[4/3] group"
            >
              <img
                src={src}
                alt={
                  idx === 0
                    ? isAr
                      ? 'صورة الغلاف للمنتج'
                      : 'Listing cover photo'
                    : isAr
                      ? `صورة المنتج ${idx + 1}`
                      : `Listing photo ${idx + 1}`
                }
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-2 flex items-center justify-between gap-1">
                {idx === 0 ? (
                  <span className="text-[11px] font-semibold text-white inline-flex items-center gap-1">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                    {isAr ? 'الغلاف' : 'Cover'}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleMakeCover(idx)}
                    className="text-[11px] font-medium text-white/90 hover:text-white hover:underline whitespace-nowrap"
                  >
                    {isAr ? 'تعيين كغلاف' : 'Set cover'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleRemove(idx)}
                  aria-label={isAr ? `حذف الصورة ${idx + 1}` : `Remove photo ${idx + 1}`}
                  className="p-1 rounded bg-black/50 hover:bg-red-600 text-white transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
