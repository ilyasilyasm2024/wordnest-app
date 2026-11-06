import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';

/**
 * Refills the scheduled notifications while the app is closed (Android WorkManager, iOS BGTask).
 * Defined in `background.ts`, which the root layout imports.
 */
export const REMINDER_TASK = 'wordnest-refill-notifications';

/** Minutes between two refills at the soonest; the phone decides the real moment. */
export const REMINDER_TASK_INTERVAL_MINUTES = 60;

/** Registers the refill while any notification is on, and removes it otherwise. */
export async function keepRefillRegistered(on: boolean): Promise<void> {
  const registered = await TaskManager.isTaskRegisteredAsync(REMINDER_TASK);
  if (on && !registered) {
    if ((await BackgroundTask.getStatusAsync()) !== BackgroundTask.BackgroundTaskStatus.Available)
      return;
    await BackgroundTask.registerTaskAsync(REMINDER_TASK, {
      minimumInterval: REMINDER_TASK_INTERVAL_MINUTES,
    });
  } else if (!on && registered) {
    await BackgroundTask.unregisterTaskAsync(REMINDER_TASK);
  }
}
