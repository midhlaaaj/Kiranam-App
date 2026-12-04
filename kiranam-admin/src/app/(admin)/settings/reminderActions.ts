'use server';

import { revalidatePath } from 'next/cache';
import { verifyAdmin } from '@/lib/dal';
import { createAdminClient } from '@/lib/supabase/admin';
import { logAction } from '@/lib/audit';
import { friendlyErrorMessage } from '@/lib/errors';
import { REMINDER_SETTING_KEY, type ToggleableReminder } from '@/lib/reminderSettings';

/** Turns an automatic monthly reminder on or off. */
export async function setReminderEnabled(kind: ToggleableReminder, enabled: boolean): Promise<{ error?: string }> {
  const admin = await verifyAdmin();
  if (kind !== 'upcoming' && kind !== 'due_today') return { error: 'Unknown reminder.' };
  const supabase = createAdminClient();
  const { error } = await supabase
    .from('app_settings')
    .upsert({ key: REMINDER_SETTING_KEY[kind], value: enabled ? 'true' : 'false', updated_at: new Date().toISOString() });
  if (error) return { error: friendlyErrorMessage(error.message) };
  await logAction(admin.id, 'set_reminder_enabled', 'app_settings', 'app_settings', { kind, enabled });
  revalidatePath('/settings');
  return {};
}
