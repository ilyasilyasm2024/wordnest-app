import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';

import * as Notifications from './expoNotifications';

/**
 * HIGH importance: Android shows the notification on top of the screen (heads-up, like a chat
 * message) with sound. An app can't raise a channel's importance once it exists, so the old
 * DEFAULT one ('reminders', up to 1.3.2: only in the notification shade) is replaced.
 */
export const CHANNEL_ID = 'reminders-popup';
const OLD_CHANNEL_IDS = ['reminders'];

let configured = false;

/** Shows notifications that arrive while the app is open; creates the Android channel. */
export async function configureNotifications(channelName: string): Promise<void> {
  if (!configured) {
    configured = true;
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });
  }
  // Must exist before asking for permission on Android 13+. No-op on iOS. Expo Go on Android
  // can't create channels ("NotificationsChannelsProvider" missing): fall back to the default one.
  // Expo Go on Android can't create channels: use the default one without trying (no warning).
  // Elsewhere it's tried once per app run.
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient)
    channelUnavailable = true;
  if (channelUnavailable) return;
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: channelName,
      importance: Notifications.AndroidImportance.HIGH,
    });
    channelReady = true;
    for (const old of OLD_CHANNEL_IDS)
      await Notifications.deleteNotificationChannelAsync(old).catch(() => undefined);
  } catch (error) {
    channelReady = false;
    channelUnavailable = true;
    console.warn(
      'Notifications: no custom channel (normal in Expo Go), using the default one',
      error,
    );
  }
}

let channelReady = false;
let channelUnavailable = false;

/** For tests: forget whether the channel could be created. */
export function resetNotificationChannel() {
  channelReady = false;
  channelUnavailable = false;
}

/** The channel to post on: ours when it could be created, else the phone's default. */
const channel = () => (channelReady ? { channelId: CHANNEL_ID } : {});

/** Asks for permission if needed; true when notifications are allowed. */
export async function ensureNotificationPermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

export async function hasNotificationPermission(): Promise<boolean> {
  return (await Notifications.getPermissionsAsync()).granted;
}

/** Replaces every scheduled reminder with these. */
export async function replaceScheduledReminders(
  reminders: readonly { at: Date; title: string; body: string }[],
): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const reminder of reminders) {
    await Notifications.scheduleNotificationAsync({
      content: { title: reminder.title, body: reminder.body },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: reminder.at,
        ...channel(),
      },
    });
  }
}

export type ExactAlarmStatus = { granted: boolean; canAskAgain: boolean };

/**
 * Android: whether notifications can arrive at the exact minute ("Alarms & reminders"). Without
 * it Android delivers them late and several at once. Always granted elsewhere.
 */
export async function getExactAlarmStatus(): Promise<ExactAlarmStatus> {
  if (Platform.OS !== 'android') return { granted: true, canAskAgain: false };
  const { granted, canAskAgain } = await Notifications.getExactAlarmPermissionsAsync();
  return { granted, canAskAgain };
}

/** Opens Android's "Alarms & reminders" screen for the app; resolves when the user is back. */
export async function requestExactAlarms(): Promise<ExactAlarmStatus> {
  const { granted, canAskAgain } = await Notifications.requestExactAlarmPermissionsAsync();
  return { granted, canAskAgain };
}

export async function cancelScheduledReminders(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}

/** Shows a notification in a few seconds (Settings → "Send a test now"). Not cancelled by syncs. */
export async function sendTestNotification(content: {
  title: string;
  body: string;
}): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content,
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(Date.now() + 5000),
      ...channel(),
    },
  });
}
