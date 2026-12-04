import { KkNumberSettings } from './KkNumberSettings';
import { getAutoAssignSettings } from '@/lib/kkSettings';
import { getReminderSettings } from '@/lib/reminderSettings';
import { ReminderSettings } from './ReminderSettings';

// Org-wide settings: monthly reminder switches and KK numbers. Admin invites + the admin list live under Team
// (/settings/admin-users); heading + tabs come from settings/layout.tsx.
export default async function SettingsPage() {
  const [autoAssign, reminders] = await Promise.all([getAutoAssignSettings(), getReminderSettings()]);
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <ReminderSettings settings={reminders} />
      <KkNumberSettings autoAssign={autoAssign} />
    </div>
  );
}
