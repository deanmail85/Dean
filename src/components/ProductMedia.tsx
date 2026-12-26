import { useState } from 'react';
import {
  Armchair,
  Bike,
  Camera,
  Coffee,
  Gamepad2,
  Gift,
  Guitar,
  Laptop,
  Monitor,
  ShoppingBag,
  Sparkles,
  Watch,
} from 'lucide-react';

interface ProductMediaProps {
  imageUrl?: string;
  preset: string;
  title: string;
  className?: string;
}

const PRESET_STYLE: Record<
  string,
  { bg: string; accent: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  sofa: { bg: 'from-amber-50 to-stone-100 dark:from-stone-800 dark:to-stone-900', accent: 'text-amber-700 dark:text-amber-300', Icon: Armchair },
  furniture: { bg: 'from-amber-50 to-stone-100 dark:from-stone-800 dark:to-stone-900', accent: 'text-amber-700 dark:text-amber-300', Icon: Armchair },
  table: { bg: 'from-stone-100 to-amber-50/70 dark:from-stone-800 dark:to-stone-900', accent: 'text-amber-800 dark:text-amber-300', Icon: Armchair },
  chair: { bg: 'from-slate-100 to-zinc-100 dark:from-slate-800 dark:to-slate-900', accent: 'text-slate-700 dark:text-slate-300', Icon: Armchair },
  laptop: { bg: 'from-slate-100 to-slate-200/70 dark:from-slate-800 dark:to-slate-900', accent: 'text-slate-700 dark:text-slate-200', Icon: Laptop },
  electronics: { bg: 'from-slate-100 to-emerald-50/50 dark:from-slate-800 dark:to-slate-900', accent: 'text-emerald-700 dark:text-emerald-300', Icon: Laptop },
  monitor: { bg: 'from-slate-100 to-sky-50/60 dark:from-slate-800 dark:to-slate-900', accent: 'text-slate-700 dark:text-sky-300', Icon: Monitor },
  camera: { bg: 'from-stone-100 to-neutral-200/60 dark:from-stone-800 dark:to-neutral-900', accent: 'text-stone-700 dark:text-stone-200', Icon: Camera },
  bike: { bg: 'from-emerald-50/80 to-stone-100 dark:from-slate-800 dark:to-emerald-950/60', accent: 'text-emerald-700 dark:text-emerald-300', Icon: Bike },
  sports: { bg: 'from-emerald-50/80 to-stone-100 dark:from-slate-800 dark:to-emerald-950/60', accent: 'text-emerald-700 dark:text-emerald-300', Icon: Bike },
  console: { bg: 'from-slate-100 to-indigo-50/60 dark:from-slate-800 dark:to-slate-900', accent: 'text-slate-700 dark:text-indigo-300', Icon: Gamepad2 },
  games: { bg: 'from-slate-100 to-indigo-50/60 dark:from-slate-800 dark:to-slate-900', accent: 'text-slate-700 dark:text-indigo-300', Icon: Gamepad2 },
  espresso: { bg: 'from-stone-100 to-amber-50/50 dark:from-stone-800 dark:to-stone-900', accent: 'text-stone-700 dark:text-amber-300', Icon: Coffee },
  home: { bg: 'from-stone-100 to-amber-50/50 dark:from-stone-800 dark:to-stone-900', accent: 'text-stone-700 dark:text-amber-300', Icon: Coffee },
  guitar: { bg: 'from-amber-50 to-orange-50/60 dark:from-stone-800 dark:to-stone-900', accent: 'text-amber-800 dark:text-amber-300', Icon: Guitar },
  music: { bg: 'from-amber-50 to-orange-50/60 dark:from-stone-800 dark:to-stone-900', accent: 'text-amber-800 dark:text-amber-300', Icon: Guitar },
  sneaker: { bg: 'from-rose-50/70 to-stone-100 dark:from-slate-800 dark:to-slate-900', accent: 'text-rose-700 dark:text-rose-300', Icon: ShoppingBag },
  fashion: { bg: 'from-rose-50/70 to-stone-100 dark:from-slate-800 dark:to-slate-900', accent: 'text-rose-700 dark:text-rose-300', Icon: ShoppingBag },
  watch: { bg: 'from-orange-50/70 to-slate-100 dark:from-slate-800 dark:to-slate-900', accent: 'text-orange-700 dark:text-orange-300', Icon: Watch },
  collectibles: { bg: 'from-amber-50/80 to-slate-100 dark:from-slate-800 dark:to-slate-900', accent: 'text-amber-700 dark:text-amber-300', Icon: Sparkles },
  free: { bg: 'from-emerald-50 to-teal-50/70 dark:from-emerald-950/60 dark:to-slate-900', accent: 'text-emerald-700 dark:text-emerald-300', Icon: Gift },
};

function renderStudioIllustration(preset: string) {
  if (preset === 'chair') {
    return (
      <svg viewBox="0 0 240 180" className="w-40 h-32" aria-hidden="true">
        <rect x="78" y="28" width="84" height="62" rx="14" className="fill-slate-700 dark:fill-slate-600" />
        <rect x="88" y="36" width="64" height="46" rx="8" className="fill-slate-800 dark:fill-slate-700" />
        <rect x="70" y="96" width="100" height="16" rx="8" className="fill-slate-800 dark:fill-slate-500" />
        <rect x="64" y="72" width="12" height="32" rx="4" className="fill-slate-600 dark:fill-slate-500" />
        <rect x="164" y="72" width="12" height="32" rx="4" className="fill-slate-600 dark:fill-slate-500" />
        <rect x="114" y="112" width="12" height="34" rx="4" className="fill-slate-500 dark:fill-slate-400" />
        <path d="M84 150 L120 140 L156 150" stroke="currentColor" strokeWidth="6" strokeLinecap="round" className="text-slate-600 dark:text-slate-400" fill="none" />
        <circle cx="84" cy="154" r="5" className="fill-slate-800 dark:fill-slate-300" />
        <circle cx="120" cy="154" r="5" className="fill-slate-800 dark:fill-slate-300" />
        <circle cx="156" cy="154" r="5" className="fill-slate-800 dark:fill-slate-300" />
      </svg>
    );
  }
  if (preset === 'guitar') {
    return (
      <svg viewBox="0 0 240 180" className="w-44 h-32" aria-hidden="true">
        <rect x="148" y="84" width="58" height="58" rx="8" className="fill-amber-700/90 dark:fill-amber-800" />
        <rect x="156" y="94" width="42" height="38" rx="4" className="fill-amber-200/80 dark:fill-amber-950" />
        <path d="M74 148 C52 148 44 128 52 110 C56 100 62 96 60 86 C58 76 68 68 78 72 C88 76 92 86 96 96 C104 108 106 148 74 148 Z" className="fill-amber-800 dark:fill-amber-600" />
        <ellipse cx="76" cy="122" rx="16" ry="20" className="fill-amber-500/80 dark:fill-amber-400/70" />
        <rect x="74" y="22" width="8" height="72" rx="3" className="fill-amber-200 dark:fill-amber-300" />
        <rect x="71" y="16" width="14" height="14" rx="4" className="fill-amber-900 dark:fill-amber-700" />
      </svg>
    );
  }
  if (preset === 'sneaker') {
    return (
      <svg viewBox="0 0 240 180" className="w-44 h-32" aria-hidden="true">
        <path d="M54 118 L66 56 L98 56 L112 88 L178 104 C190 108 194 120 190 130 L52 130 C48 130 50 122 54 118 Z" className="fill-red-600 dark:fill-red-500" />
        <path d="M72 86 L108 86 L142 114 L72 114 Z" className="fill-white dark:fill-slate-100" />
        <rect x="48" y="126" width="146" height="12" rx="5" className="fill-white dark:fill-slate-200" />
        <rect x="48" y="136" width="146" height="6" rx="3" className="fill-red-700 dark:fill-red-600" />
      </svg>
    );
  }
  if (preset === 'table') {
    return (
      <svg viewBox="0 0 240 180" className="w-44 h-32" aria-hidden="true">
        <rect x="46" y="74" width="148" height="14" rx="4" className="fill-amber-900 dark:fill-amber-700" />
        <rect x="60" y="88" width="10" height="58" rx="3" className="fill-amber-800 dark:fill-amber-600" />
        <rect x="170" y="88" width="10" height="58" rx="3" className="fill-amber-800 dark:fill-amber-600" />
        <rect x="84" y="60" width="32" height="14" rx="3" className="fill-amber-700/70 dark:fill-amber-500/70" />
        <rect x="124" y="60" width="32" height="14" rx="3" className="fill-amber-700/70 dark:fill-amber-500/70" />
      </svg>
    );
  }
  if (preset === 'monitor') {
    return (
      <svg viewBox="0 0 240 180" className="w-44 h-32" aria-hidden="true">
        <rect x="34" y="42" width="172" height="78" rx="8" className="fill-slate-900 dark:fill-slate-950" />
        <rect x="40" y="48" width="160" height="66" rx="4" className="fill-emerald-950 dark:fill-slate-800" />
        <circle cx="96" cy="81" r="24" className="fill-emerald-500/40" />
        <circle cx="144" cy="81" r="20" className="fill-sky-400/35" />
        <rect x="114" y="120" width="12" height="22" rx="2" className="fill-slate-400 dark:fill-slate-500" />
        <rect x="88" y="140" width="64" height="7" rx="3.5" className="fill-slate-500 dark:fill-slate-400" />
      </svg>
    );
  }
  if (preset === 'watch') {
    return (
      <svg viewBox="0 0 240 180" className="w-40 h-32" aria-hidden="true">
        <rect x="102" y="18" width="36" height="44" rx="8" className="fill-orange-500" />
        <rect x="102" y="118" width="36" height="44" rx="8" className="fill-orange-500" />
        <rect x="88" y="52" width="64" height="76" rx="18" className="fill-stone-300 dark:fill-stone-400" />
        <rect x="94" y="58" width="52" height="64" rx="13" className="fill-slate-950" />
        <circle cx="120" cy="90" r="18" stroke="#10B981" strokeWidth="3" fill="none" />
        <path d="M120 90 L120 78 M120 90 L130 96" stroke="#F97316" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }
  return null;
}

export function ProductMedia({ imageUrl, preset, title, className = '' }: ProductMediaProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const style = PRESET_STYLE[preset] || PRESET_STYLE.electronics;
  const Icon = style.Icon;
  const customIllustration = renderStudioIllustration(preset);

  if (imageUrl && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-slate-100 dark:bg-slate-800 ${className}`}>
        <img
          src={imageUrl}
          alt={title}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${style.bg} flex items-center justify-center ${className}`}
      role="img"
      aria-label={title}
    >
      {customIllustration ?? (
        <div className="flex flex-col items-center justify-center gap-2 p-6">
          <Icon className={`w-12 h-12 ${style.accent}`} />
        </div>
      )}
    </div>
  );
}
