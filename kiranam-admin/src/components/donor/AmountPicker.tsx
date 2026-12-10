'use client';

import { useEffect, useRef, useState } from 'react';
import { formatRupees } from '@/lib/donor/format';

export type AmountOption = { value: number; sub?: string };

/** The app's amount screen (choose-amount.tsx): a 2-column grid of #F9F8F6
 * chips that turn red with a glow when picked, and a "Custom Amount" pill
 * that opens into a red box with a big white ₹ input. Options above `max`
 * are dimmed and can't be picked. */
export function AmountPicker({
  options,
  value,
  onChange,
  max,
}: {
  options: AmountOption[];
  value: number | null;
  onChange: (amount: number | null) => void;
  max?: number;
}) {
  const presetValues = options.map((o) => o.value);
  const [customOpen, setCustomOpen] = useState(value !== null && !presetValues.includes(value));
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (customOpen) inputRef.current?.focus();
  }, [customOpen]);

  return (
    <div>
      <div role="radiogroup" aria-label="Amount" className="grid grid-cols-2 gap-3">
        {options.map((opt) => {
          const selected = !customOpen && value === opt.value;
          const disabled = max !== undefined && opt.value > max;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={disabled}
              onClick={() => {
                setCustomOpen(false);
                onChange(opt.value);
              }}
              className={`flex min-h-[64px] flex-col items-center justify-center rounded-[20px] py-[18px] transition-[background-color,box-shadow,transform] active:scale-[0.97] disabled:opacity-40 ${
                selected ? 'bg-[#EC2028] shadow-[0_8px_15px_rgba(236,32,40,0.3)]' : 'bg-[#F9F8F6]'
              }`}
            >
              <span className={`text-[17px] font-bold ${selected ? 'text-white' : disabled ? 'text-[#B0ADA8]' : 'text-[#0C0C0D]'}`}>
                {formatRupees(opt.value)}
              </span>
              {opt.sub && (
                <span className={`mt-0.5 text-[11px] ${selected ? 'text-white/80' : 'text-[#B0ADA8]'}`}>{opt.sub}</span>
              )}
            </button>
          );
        })}
      </div>

      {customOpen ? (
        <div className="mt-4 rounded-[24px] bg-[#EC2028] px-5 py-4 shadow-[0_8px_15px_rgba(236,32,40,0.3)]">
          <label htmlFor="custom-amount" className="mb-1.5 block text-[12.5px] text-white/80">
            Custom Amount
          </label>
          <div className="flex items-center">
            <span className="mr-1.5 text-[22px] font-bold text-white" aria-hidden>
              ₹
            </span>
            <input
              ref={inputRef}
              id="custom-amount"
              inputMode="numeric"
              enterKeyHint="done"
              placeholder="Enter amount"
              value={value !== null && !presetValues.includes(value) ? String(value) : ''}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '').slice(0, 7);
                onChange(digits ? Number(digits) : null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
              }}
              className="min-w-0 flex-1 bg-transparent p-0 text-[22px] font-bold text-white caret-white outline-none placeholder:text-white/60"
            />
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setCustomOpen(true);
            onChange(null);
          }}
          className="mt-4 flex w-full items-center justify-center rounded-[28px] bg-[#F9F8F6] py-[18px] text-[15px] font-semibold text-[#0C0C0D] transition-transform active:scale-[0.98]"
        >
          Custom Amount
        </button>
      )}
    </div>
  );
}
