import * as Notifications from 'expo-notifications';
import { reminderDates, reminderText } from './reminderTime';

export async function ensurePermission(): Promise<boolean> {
  try {
    const cur = await Notifications.getPermissionsAsync(); if (cur.granted) return true;
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch { return false; }
}
export const cancelReminders = () => Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});

// Re-plans the next 3 reminders. Called whenever the app opens, so a day you already practised is skipped.
export async function syncReminder(hour: number | null, practicedToday: boolean, streak: number) {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (hour === null || !(await Notifications.getPermissionsAsync()).granted) return;
    const when = reminderDates(new Date(), hour, practicedToday);
    for (let i = 0; i < when.length; i++) {
      await Notifications.scheduleNotificationAsync({ content: reminderText(i, streak), trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when[i] } });
    }
  } catch {}
}
