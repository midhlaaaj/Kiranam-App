'use server';

import { revalidatePath } from 'next/cache';
import { verifyAdmin } from '@/lib/dal';
import { createAdminClient } from '@/lib/supabase/admin';
import { logAction } from '@/lib/audit';
import { friendlyErrorMessage } from '@/lib/errors';
import {
  REMINDER_CHANNELS,
  REMINDER_KINDS,
  reminderSettingKey,
  type ReminderChannel,
  type ReminderKindSetting,
} from '@/lib/reminderSettings';

/** Turns one channel (WhatsApp, email or app notification) of one monthly
 * reminder on or off. */
export async function setReminderChannel(
  kind: ReminderKindSetting,
  channel: ReminderChannel,
  enabled: boolean
): Promise<{ error?: string }> {
  const admin = await verifyAdmin();
  if (!REMINDER_KINDS.includes(kind) || !REMINDER_CHANNELS.includes(channel)) return { error: 'Unknown setting.' };
  const supabase = createAdminClient();
  const { error } = await supabase.from('app_settings').upsert({
    key: reminderSettingKey(kind, channel),
    value: enabled ? 'true' : 'false',
    updated_at: new Date().toISOString(),
  });
  if (error) return { error: friendlyErrorMessage(error.message) };
  await logAction(admin.id, 'set_reminder_channel', 'app_settings', 'app_settings', { kind, channel, enabled });
  revalidatePath('/settings');
  return {};
}
