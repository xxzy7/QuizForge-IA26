import { useState } from 'react';
import { X, Check, Crown, Sparkles, CreditCard, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { getSaasT } from '../lib/saasI18n';

interface Props {
  onClose: () => void;
  onRequireAuth: () => void;
}

export function PricingModal({ onClose, onRequireAuth }: Props) {
  const { user, tier } = useAuth();
  const { lang } = useApp();
  const tr = getSaasT(lang).pricing;

  const [paymentMethod, setPaymentMethod] = useState<'dzd' | 'usd'>('dzd');
  const [notice, setNotice] = useState<string | null>(null);

  const handleUpgrade = () => {
    if (!user) {
      onClose();
      onRequireAuth();
      return;
    }
    setNotice(paymentMethod === 'dzd' ? tr.dzdNotice : tr.usdNotice);
  };

  const currencySuffix = paymentMethod === 'dzd' ? (lang === 'ar' ? 'دج' : 'DZD') : '$';

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 backdrop-blur-sm p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="card max-w-4xl w-full max-h-[92vh] overflow-y-auto animate-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 grid place-items-center">
              <Crown size={18} />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                {tr.title}
              </h2>
              <p className="text-xs text-slate-500">{tr.subtitle}</p>
            </div>
          </div>
          <button onClick={onClose} className="btn-ghost w-8 h-8 !p-0">
            <X size={18} />
          </button>
        </div>

        <div className="p-6">
          {/* Currency / Payment Region Toggle */}
          <div className="flex justify-center mb-6">
            <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold">
              <button
                onClick={() => { setPaymentMethod('dzd'); setNotice(null); }}
                className={`px-4 py-2 rounded-lg transition-all ${
                  paymentMethod === 'dzd'
                    ? 'bg-white dark:bg-slate-900 text-primary-600 shadow-soft'
                    : 'text-slate-500'
                }`}
              >
                {tr.regionDz}
              </button>
              <button
                onClick={() => { setPaymentMethod('usd'); setNotice(null); }}
                className={`px-4 py-2 rounded-lg transition-all ${
                  paymentMethod === 'usd'
                    ? 'bg-white dark:bg-slate-900 text-primary-600 shadow-soft'
                    : 'text-slate-500'
                }`}
              >
                {tr.regionIntl}
              </button>
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            {/* Guest Tier */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col">
              <div className="text-sm font-bold text-slate-500">{tr.guestTitle}</div>
              <div className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white flex items-baseline gap-1">
                <span>{paymentMethod === 'dzd' ? `0 ${currencySuffix}` : '$0'}</span>
              </div>
              <p className="text-xs text-slate-500 mt-1">{tr.guestSub}</p>
              <ul className="mt-5 space-y-2.5 text-xs text-slate-600 dark:text-slate-300 flex-1">
                {tr.guestFeatures.map((f, i) => (
                  <FeatureItem key={i} text={f} />
                ))}
              </ul>
              <button
                disabled
                className="btn-secondary w-full h-10 text-xs mt-5 opacity-60 cursor-default"
              >
                {tier === 'guest' ? tr.currentMode : tr.included}
              </button>
            </div>

            {/* Free Account Tier */}
            <div className="rounded-2xl border border-primary-200 dark:border-primary-800 bg-primary-50/30 dark:bg-primary-900/10 p-5 flex flex-col">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-primary-600 dark:text-primary-400">
                  {tr.freeTitle}
                </span>
                {tier === 'free' && <span className="chip-primary text-[10px]">{tr.current}</span>}
              </div>
              <div className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white flex items-baseline gap-1">
                <span>{paymentMethod === 'dzd' ? `0 ${currencySuffix}` : '$0'}</span>
                <span className="text-xs font-normal text-slate-400">{tr.perMonth}</span>
              </div>
              <p className="text-xs text-slate-500 mt-1">{tr.freeSub}</p>
              <ul className="mt-5 space-y-2.5 text-xs text-slate-700 dark:text-slate-200 flex-1">
                {tr.freeFeatures.map((f, i) => (
                  <FeatureItem key={i} text={f} />
                ))}
              </ul>
              {tier === 'guest' ? (
                <button
                  onClick={() => { onClose(); onRequireAuth(); }}
                  className="btn-secondary w-full h-10 text-xs mt-5 font-semibold"
                >
                  {tr.createFreeBtn}
                </button>
              ) : (
                <button
                  disabled
                  className="btn-secondary w-full h-10 text-xs mt-5 opacity-60 cursor-default"
                >
                  {tier === 'free' ? tr.currentPlan : tr.included}
                </button>
              )}
            </div>

            {/* Max Unlimited Tier */}
            <div className="rounded-2xl border-2 border-primary-600 bg-gradient-to-b from-primary-600/5 to-violet-600/5 p-5 flex flex-col relative">
              <span className="absolute -top-3 end-4 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-primary-600 to-violet-600 text-white text-[10px] font-bold flex items-center gap-1">
                <Sparkles size={10} /> {tr.unlimitedBadge}
              </span>
              <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Crown size={15} className="text-amber-500" /> {tr.proTitle}
              </div>
              <div className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white flex items-baseline gap-1">
                <span dir="ltr">
                  {paymentMethod === 'dzd' ? `3,999 ${currencySuffix}` : '$19.99'}
                </span>
                <span className="text-xs font-normal text-slate-400">{tr.perMonth}</span>
              </div>
              <p className="text-xs text-slate-500 mt-1">{tr.proSub}</p>
              <ul className="mt-5 space-y-2.5 text-xs text-slate-700 dark:text-slate-200 flex-1">
                {tr.proFeatures.map((f, i) => (
                  <FeatureItem key={i} text={f} bold={i < 2} />
                ))}
              </ul>
              <button
                onClick={handleUpgrade}
                disabled={tier === 'pro'}
                className="btn-primary w-full h-10 text-xs mt-5"
              >
                <CreditCard size={14} />{' '}
                {tier === 'pro' ? tr.youArePro : tr.upgradeBtn}
              </button>
            </div>
          </div>

          {notice && (
            <div className="mt-5 p-3.5 rounded-xl bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-800 text-xs text-primary-700 dark:text-primary-300 flex items-center gap-2">
              <ShieldCheck size={16} className="shrink-0" />
              <span>{notice}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function FeatureItem({ text, bold }: { text: string; bold?: boolean }) {
  return (
    <li className="flex items-start gap-2">
      <Check size={14} className="text-success-500 shrink-0 mt-0.5" />
      <span className={bold ? 'font-bold text-slate-900 dark:text-white' : ''}>{text}</span>
    </li>
  );
}