import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';

// Per-channel switches for the automatic monthly reminders (Settings →
// General → Monthly reminders). Stored in app_settings (service-role only) as
// one row per reminder and channel, e.g. reminder_upcoming_whatsapp = 'false'.
// A missing row means the default below.
export type ReminderKindSetting = 'upcoming' | 'due_today' | 'overdue';
export type ReminderChannel = 'whatsapp' | 'email' | 'push';
export type ReminderChannels = Record<ReminderChannel, boolean>;
export type ReminderSettings = Record<ReminderKindSetting, ReminderChannels>;

export const REMINDER_KINDS: ReminderKindSetting[] = ['upcoming', 'due_today', 'overdue'];
export const REMINDER_CHANNELS: ReminderChannel[] = ['whatsapp', 'email', 'push'];

// Upcoming and due-today go everywhere; overdue is an app notification only
// unless an admin turns the other channels on.
export const REMINDER_DEFAULTS: ReminderSettings = {
  upcoming: { whatsapp: true, email: true, push: true },
  due_today: { whatsapp: true, email: true, push: true },
  overdue: { whatsapp: false, email: false, push: true },
};

export function reminderSettingKey(kind: ReminderKindSetting, channel: ReminderChannel): string {
  return `reminder_${kind}_${channel}`;
}

export async function getReminderSettings(): Promise<ReminderSettings> {
  const supabase = createAdminClient();
  const keys = REMINDER_KINDS.flatMap((k) => REMINDER_CHANNELS.map((c) => reminderSettingKey(k, c)));
  const { data } = await supabase.from('app_settings').select('key, value').in('key', keys);
  const stored = new Map((data ?? []).map((r) => [r.key as string, r.value as string]));
  const result = {} as ReminderSettings;
  for (const kind of REMINDER_KINDS) {
    result[kind] = {} as ReminderChannels;
    for (const channel of REMINDER_CHANNELS) {
      const v = stored.get(reminderSettingKey(kind, channel));
      result[kind][channel] = v === undefined ? REMINDER_DEFAULTS[kind][channel] : v === 'true';
    }
  }
  return result;
}
