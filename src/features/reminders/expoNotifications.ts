/**
 * The local-notification parts of expo-notifications, imported one by one.
 *
 * The package entry point also loads push-only modules (FCM topic subscription) whose native side
 * isn't in Expo Go on Android: importing `expo-notifications` there throws "Cannot find native
 * module 'ExpoTopicSubscriptionModule'" and the whole app fails to load. Local reminders don't
 * need those modules.
 */
export { cancelAllScheduledNotificationsAsync } from 'expo-notifications/build/cancelAllScheduledNotificationsAsync';
export { deleteNotificationChannelAsync } from 'expo-notifications/build/deleteNotificationChannelAsync';
export { AndroidImportance } from 'expo-notifications/build/NotificationChannelManager.types';
export {
  getExactAlarmPermissionsAsync,
  getPermissionsAsync,
  requestExactAlarmPermissionsAsync,
  requestPermissionsAsync,
} from 'expo-notifications/build/NotificationPermissions';
export { SchedulableTriggerInputTypes } from 'expo-notifications/build/Notifications.types';
export { setNotificationHandler } from 'expo-notifications/build/NotificationsHandler';
export { scheduleNotificationAsync } from 'expo-notifications/build/scheduleNotificationAsync';
export { setNotificationChannelAsync } from 'expo-notifications/build/setNotificationChannelAsync';
