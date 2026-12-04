import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';

// On/off switches for the automatic monthly reminders (Settings → General).
// Stored in app_settings (service-role only). A missing row counts as on, so
// reminders keep going until an admin turns one off.
export type ToggleableReminder = 'upcoming' | 'due_today';

export const REMINDER_SETTING_KEY: Record<ToggleableReminder, string> = {
  upcoming: 'reminder_upcoming_enabled',
  due_today: 'reminder_due_today_enabled',
};

export async function getReminderSettings(): Promise<Record<ToggleableReminder, boolean>> {
  const supabase = createAdminClient();
  const { data } = await supabase
    .from('app_settings')
    .select('key, value')
    .in('key', Object.values(REMINDER_SETTING_KEY));
  const value = (key: string) => data?.find((r) => r.key === key)?.value;
  return {
    upcoming: value(REMINDER_SETTING_KEY.upcoming) !== 'false',
    due_today: value(REMINDER_SETTING_KEY.due_today) !== 'false',
  };
}
