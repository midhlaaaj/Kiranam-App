'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { setReminderChannel } from './reminderActions';
import { cardClass } from '@/lib/ui';
import { cn } from '@/lib/utils';
import type {
  ReminderChannel,
  ReminderChannels,
  ReminderKindSetting,
  ReminderSettings as Settings,
} from '@/lib/reminderSettings';

const KIND_COPY: Record<ReminderKindSetting, { title: string; when: string }> = {
  upcoming: { title: 'Upcoming reminder', when: '3 days before the due date (the 3rd), around 9:00 am IST' },
  due_today: { title: 'Due today reminder', when: 'On the due date (the 3rd), around 9:00 am IST' },
  overdue: {
    title: 'Payment overdue reminder',
    when: '3 days after the due date (the 6th), around 9:00 am IST, to people who still haven’t paid',
  },
};

const CHANNEL_COPY: Record<ReminderChannel, string> = {
  whatsapp: 'WhatsApp',
  email: 'Email',
  push: 'App notification',
};

const CHANNEL_ORDER: ReminderChannel[] = ['whatsapp', 'email', 'push'];

// Overdue has no WhatsApp template, so it offers email and app notification only.
const CHANNELS_FOR: Record<ReminderKindSetting, ReminderChannel[]> = {
  upcoming: CHANNEL_ORDER,
  due_today: CHANNEL_ORDER,
  overdue: ['email', 'push'],
};

const CHANNEL_PHRASE: Record<ReminderChannel, string> = {
  whatsapp: 'on WhatsApp',
  email: 'by email',
  push: 'as an app notification',
};

/** e.g. "Sent on WhatsApp and as an app notification." / "Off: nothing is sent." */
function summary(c: ReminderChannels, available: ReminderChannel[]): string {
  const on = available.filter((ch) => c[ch]).map((ch) => CHANNEL_PHRASE[ch]);
  if (on.length === 0) return 'Off: nothing is sent.';
  const list = on.length === 1 ? on[0] : `${on.slice(0, -1).join(', ')} and ${on[on.length - 1]}`;
  return `Sent ${on.length < available.length ? 'only ' : ''}${list}.`;
}

export function ReminderSettings({ settings }: { settings: Settings }) {
  return (
    <section className={cn(cardClass, 'p-5')} aria-labelledby="reminders-heading">
      <h2 id="reminders-heading" className="text-base font-semibold text-kiranam-ink">
        Monthly reminders
      </h2>
      <p className="mt-1 text-sm text-kiranam-muted">
        Automatic reminders for contributors who haven&apos;t paid that month. People on autopay or who paused their
        giving never get them. Choose how each reminder is sent: turn off every channel to stop it completely, or keep
        just the app notification to stop WhatsApp and email.
      </p>
      <div className="mt-4 flex flex-col gap-3">
        <ReminderCard kind="upcoming" initial={settings.upcoming} />
        <ReminderCard kind="due_today" initial={settings.due_today} />
        <ReminderCard kind="overdue" initial={settings.overdue} />
      </div>
    </section>
  );
}

function ReminderCard({ kind, initial }: { kind: ReminderKindSetting; initial: ReminderChannels }) {
  const [channels, setChannels] = useState<ReminderChannels>(initial);
  const [busy, setBusy] = useState<ReminderChannel | null>(null);
  const copy = KIND_COPY[kind];

  async function toggle(channel: ReminderChannel) {
    const next = !channels[channel];
    setBusy(channel);
    const result = await setReminderChannel(kind, channel, next);
    setBusy(null);
    if (result.error) {
      toast.error(result.error);
      return;
    }
    setChannels((prev) => ({ ...prev, [channel]: next }));
    toast.success(`${copy.title}: ${CHANNEL_COPY[channel]} turned ${next ? 'on' : 'off'}.`);
  }

  const available = CHANNELS_FOR[kind];
  const allOff = available.every((ch) => !channels[ch]);

  return (
    <div className="rounded-xl border border-kiranam-border p-4" role="group" aria-labelledby={`reminder-${kind}-title`}>
      <p id={`reminder-${kind}-title`} className="text-sm font-semibold text-kiranam-ink">
        {copy.title}
      </p>
      <p className="mt-0.5 text-xs text-kiranam-muted">{copy.when}</p>
      <p className={cn('mt-1 text-xs font-medium', allOff ? 'text-kiranam-danger' : 'text-kiranam-ink')}>
        {summary(channels, available)}
      </p>
      {kind === 'overdue' && <p className="mt-1 text-xs text-kiranam-muted">Not sent on WhatsApp.</p>}
      <div className="mt-2 flex flex-col">
        {available.map((channel) => {
          const id = `reminder-${kind}-${channel}`;
          const on = channels[channel];
          return (
            <div key={channel} className="flex items-center justify-between gap-4">
              <span id={id} className="text-sm text-kiranam-ink">
                {CHANNEL_COPY[channel]}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-labelledby={`reminder-${kind}-title ${id}`}
                disabled={busy !== null}
                onClick={() => toggle(channel)}
                className="flex h-10 shrink-0 cursor-pointer items-center disabled:cursor-wait disabled:opacity-60"
              >
                <span
                  className={cn(
                    'relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200',
                    on ? 'bg-kiranam-success' : 'bg-kiranam-border-strong'
                  )}
                >
                  <span
                    className={cn(
                      'inline-block h-5 w-5 rounded-full bg-white shadow-elevation-sm transition-transform duration-200',
                      on ? 'translate-x-5.5' : 'translate-x-0.5'
                    )}
                  />
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
