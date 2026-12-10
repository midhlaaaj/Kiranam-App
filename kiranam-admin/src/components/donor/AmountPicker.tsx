'use client';

import { formatRupees } from '@/lib/donor/actions';

/** Preset amounts + a custom box. `min`/`max` are enforced by the caller's
 * validation; shown here as a hint only. */
export function AmountPicker({
  presets,
  value,
  onChange,
  min,
  max,
  recommended,
  idPrefix,
}: {
  presets: number[];
  value: number | null;
  onChange: (amount: number | null) => void;
  min?: number;
  max?: number;
  recommended?: number;
  idPrefix: string;
}) {
  const isCustom = value !== null && !presets.includes(value);
  return (
    <div>
      <div role="radiogroup" aria-label="Amount" className="grid grid-cols-3 gap-2">
        {presets.map((p) => {
          const selected = value === p;
          return (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(p)}
              className={`relative h-14 rounded-xl border text-base font-bold transition-colors ${
                selected
                  ? 'border-kiranam-primary bg-kiranam-primary-soft text-kiranam-primary-strong'
                  : 'border-kiranam-border-strong bg-white text-kiranam-ink hover:border-kiranam-primary/50'
              }`}
            >
              {formatRupees(p)}
              {recommended === p && (
                <span className="absolute -top-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-kiranam-ink px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                  Popular
                </span>
              )}
            </button>
          );
        })}
      </div>
      <label htmlFor={`${idPrefix}-custom`} className="mt-4 block text-sm font-semibold text-kiranam-ink">
        Or enter an amount
      </label>
      <div className="mt-1.5 flex h-12 items-center rounded-xl border border-kiranam-input-border bg-white px-3 focus-within:outline focus-within:outline-[1.5px] focus-within:outline-kiranam-primary">
        <span className="text-base font-semibold text-kiranam-muted" aria-hidden>
          ₹
        </span>
        <input
          id={`${idPrefix}-custom`}
          inputMode="numeric"
          value={isCustom ? String(value) : ''}
          placeholder={min ? `${min} or more` : 'Amount'}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, '').slice(0, 7);
            onChange(digits ? Number(digits) : null);
          }}
          className="ml-1 h-full min-w-0 flex-1 bg-transparent text-base text-kiranam-ink outline-none"
        />
      </div>
      {(min || max) && (
        <p className="mt-1.5 text-xs text-kiranam-muted">
          {min ? `Minimum ${formatRupees(min)}` : ''}
          {min && max ? ' · ' : ''}
          {max ? `Up to ${formatRupees(max)}` : ''}
        </p>
      )}
    </div>
  );
}
