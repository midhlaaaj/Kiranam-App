'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { setReminderEnabled } from './reminderActions';
import { cardClass } from '@/lib/ui';
import { cn } from '@/lib/utils';
import type { ToggleableReminder } from '@/lib/reminderSettings';

const COPY: Record<ToggleableReminder, { title: string; when: string }> = {
  upcoming: {
    title: 'Upcoming reminder',
    when: 'Sent 3 days before the due date (the 3rd), around 9:00 am IST.',
  },
  due_today: {
    title: 'Due today reminder',
    when: 'Sent on the due date (the 3rd), around 9:00 am IST.',
  },
};

export function ReminderSettings({ settings }: { settings: Record<ToggleableReminder, boolean> }) {
  return (
    <section className={cn(cardClass, 'p-5')} aria-labelledby="reminders-heading">
      <h2 id="reminders-heading" className="text-base font-semibold text-kiranam-ink">
        Monthly reminders
      </h2>
      <p className="mt-1 text-sm text-kiranam-muted">
        Automatic reminders for contributors who haven&apos;t paid yet, sent on WhatsApp, by email and as an app
        notification. People on autopay or who paused their giving never get them. When a reminder is off, nothing is
        sent for it until you turn it back on. Overdue reminders (3 days after the due date) are always sent as an app
        notification only.
      </p>
      <div className="mt-4 flex flex-col divide-y divide-kiranam-border">
        <ReminderSwitch kind="upcoming" initiallyOn={settings.upcoming} />
        <ReminderSwitch kind="due_today" initiallyOn={settings.due_today} />
      </div>
    </section>
  );
}

function ReminderSwitch({ kind, initiallyOn }: { kind: ToggleableReminder; initiallyOn: boolean }) {
  const [enabled, setEnabled] = useState(initiallyOn);
  const [busy, setBusy] = useState(false);
  const copy = COPY[kind];
  const labelId = `reminder-${kind}-label`;
  const descId = `reminder-${kind}-desc`;

  async function handleToggle() {
    const next = !enabled;
    setBusy(true);
    const result = await setReminderEnabled(kind, next);
    setBusy(false);
    if (result.error) {
      toast.error(result.error);
      return;
    }
    setEnabled(next);
    toast.success(`${copy.title} turned ${next ? 'on' : 'off'}.`);
  }

  return (
    <div className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
      <div>
        <p id={labelId} className="text-sm font-medium text-kiranam-ink">
          {copy.title}
        </p>
        <p id={descId} className="mt-0.5 text-sm text-kiranam-muted">
          {copy.when} {enabled ? 'On.' : 'Off: not being sent.'}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-labelledby={labelId}
        aria-describedby={descId}
        disabled={busy}
        onClick={handleToggle}
        className="flex h-10 shrink-0 cursor-pointer items-center disabled:cursor-wait disabled:opacity-60"
      >
        <span
          className={cn(
            'relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200',
            enabled ? 'bg-kiranam-success' : 'bg-kiranam-border-strong'
          )}
        >
          <span
            className={cn(
              'inline-block h-5 w-5 rounded-full bg-white shadow-elevation-sm transition-transform duration-200',
              enabled ? 'translate-x-5.5' : 'translate-x-0.5'
            )}
          />
        </span>
      </button>
    </div>
  );
}
