import { Platform } from 'react-native';
import * as BackgroundTask from 'expo-background-task';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { request, restore } from './api';
import { isAgreed } from './flow';
import { clock, startsAt } from './format';
import { read, write } from './storage';
import type { Alert, Appointment, Page } from './types';

/**
 * Staff phones are told right away through Firebase when both this build and the practice's server are connected to
 * it. Otherwise they look for new items about every 15 minutes. Client phones set their own reminders.
 * The wording never names a client or a matter, because it shows on the lock screen.
 */
const TASK = 'check-office-alerts';
const CHANNEL = 'consultations';
const supported = Platform.OS !== 'web';

if (supported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
  TaskManager.defineTask(TASK, async () => {
    try {
      const session = await restore();
      if (session?.mode === 'live' && session.user.role !== 'CLIENT') await checkOfficeAlerts();
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

async function checkOfficeAlerts() {
  const { items } = await request<Page<Alert>>('/notifications', { query: { limit: 20 } });
  const last = (await read<string>('lastAlert')) ?? '';
  const fresh = items.filter((item) => !item.isRead && item.createdAt > last);
  if (fresh.length === 0) return;
  await write('lastAlert', fresh[0].createdAt);
  await Notifications.scheduleNotificationAsync({
    content: {
      title: fresh.length === 1 ? 'AB & Co. Legal' : `${fresh.length} new alerts`,
      body: fresh.length === 1 ? fresh[0].title.replace(/ from .*/, '') : 'Open the app to see them',
      data: { url: '/staff/alerts' },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 1, channelId: CHANNEL },
  });
}

/** Asks the server to ring this phone. False when this build or the server has no Firebase. */
async function connectPush(): Promise<boolean> {
  // An iPhone's own address means nothing to Firebase, so iPhones keep checking by themselves.
  if (Platform.OS === 'ios') return false;
  try {
    const { data } = await Notifications.getDevicePushTokenAsync();
    if (typeof data !== 'string') return false;
    return (await request<{ pushReady: boolean }>('/push-devices', { method: 'POST', body: { token: data } })).pushReady;
  } catch {
    return false;
  }
}

/** Picks the quickest way this phone can hear about new items. Run at every start, because the way can change. */
export async function refreshStaffAlerts(): Promise<void> {
  if (!supported || !(await read<boolean>('phoneAlerts'))) return;
  const pushOn = await connectPush();
  await write('pushOn', pushOn || null);
  const checking = await TaskManager.isTaskRegisteredAsync(TASK);
  if (pushOn && checking) await BackgroundTask.unregisterTaskAsync(TASK);
  if (!pushOn && !checking) await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 15 });
}

/** Returns false when the person said no in the phone's own dialog. */
export async function turnOnAlerts(isStaff: boolean): Promise<boolean> {
  if (!supported) return false;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Consultations',
    importance: Notifications.AndroidImportance.HIGH,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
  });
  const { granted } = await Notifications.requestPermissionsAsync();
  if (!granted) return false;
  await write('phoneAlerts', true);
  // Only what arrives from now on is news.
  await write('lastAlert', new Date().toISOString());
  if (isStaff) await refreshStaffAlerts();
  return true;
}

export async function turnOffAlerts(): Promise<void> {
  const pushOn = await read<boolean>('pushOn');
  await Promise.all([write('phoneAlerts', null), write('pushOn', null)]);
  if (!supported) return;
  // Ends the phone's address with Firebase, so this works offline too and the server drops it at its next try.
  if (pushOn) await Notifications.unregisterForNotificationsAsync().catch(() => {});
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (await TaskManager.isTaskRegisteredAsync(TASK)) await BackgroundTask.unregisterTaskAsync(TASK);
}

/** Reminder times for a client's own consultations: a day before and two hours before. */
export function reminderTimes(appointments: Appointment[], now = Date.now()) {
  return appointments
    .filter((a) => isAgreed(a.status))
    .flatMap((a) => {
      const start = startsAt(a.preferredDate, a.preferredTime)?.getTime();
      if (!start) return [];
      return [
        { at: start - 24 * 3_600_000, body: `Your consultation is tomorrow at ${clock(a.preferredTime)}` },
        { at: start - 2 * 3_600_000, body: `Your consultation is today at ${clock(a.preferredTime)}` },
      ];
    })
    .filter(({ at }) => at > now);
}

export async function scheduleClientReminders(appointments: Appointment[]): Promise<void> {
  if (!supported || !(await read<boolean>('phoneAlerts'))) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const { at, body } of reminderTimes(appointments)) {
    await Notifications.scheduleNotificationAsync({
      content: { title: 'AB & Co. Legal', body, data: { url: '/client' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
    });
  }
}
