import { X } from 'lucide-react';
import { LanguageCode } from '../types/marketplace';

interface LegalModalProps {
  docType: 'terms' | 'privacy' | null;
  lang: LanguageCode;
  onClose: () => void;
}

export function LegalModal({ docType, lang, onClose }: LegalModalProps) {
  if (!docType) return null;
  const isAr = lang === 'ar';

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 id="legal-modal-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
            {docType === 'terms'
              ? isAr
                ? 'الشروط والأحكام'
                : 'Terms & Conditions'
              : isAr
                ? 'سياسة الخصوصية'
                : 'Privacy Policy'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close legal dialog"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 space-y-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-h-[70vh] overflow-y-auto">
          {docType === 'terms' ? (
            <>
              <p>
                {isAr
                  ? 'تعمل منصة من إيد لإيد كسوق محلي يربط البائعين والمشترين في سوريا ولبنان والأردن والعراق. جميع الاتفاقات المالية والتسليم المباشر تقع على مسؤولية الطرفين.'
                  : 'MinEedLaEed operates as a regional marketplace venue connecting buyers and sellers across Syria, Lebanon, Jordan, and Iraq. Buyers and sellers bear sole responsibility for inspecting items and completing hand-to-hand or courier transactions safely.'}
              </p>
              <p>
                {isAr
                  ? 'يلتزم المستخدمون بنشر إعلانات دقيقة وصادقة، وعدم نشر مواد محظورة أو مضللة. نوصي دائماً بالمعاينة في أماكن عامة آمنة قبل الدفع.'
                  : 'Users must post accurate, honest descriptions and refrain from listing prohibited or counterfeit goods. We always recommend meeting in well-lit public places for hand-to-hand exchanges.'}
              </p>
            </>
          ) : (
            <>
              <p>
                {isAr
                  ? 'نحمي خصوصيتك من خلال فصل ملفك العام عن بياناتك الخاصة في قاعدة بيانات Firebase Firestore. بريدك الإلكتروني لا يظهر أبداً للمستخدمين الآخرين.'
                  : 'We isolate your private information (such as your email address and account preferences) in owner-only Firestore records. Only your public display name, city, and listings are visible to other shoppers.'}
              </p>
              <p>
                {isAr
                  ? 'يمكنك تعديل بيانات ملفك الشخصي أو تسجيل الخروج في أي وقت من صفحة الحساب.'
                  : 'You can update your public profile details, preferred currency, and language anytime from the Account tab.'}
              </p>
            </>
          )}
        </div>
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors"
          >
            {isAr ? 'حسناً' : 'Understood'}
          </button>
        </div>
      </div>
    </div>
  );
}
