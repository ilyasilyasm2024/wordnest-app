import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';

import { getDatabase } from '@/db/client';
import migrations from '@/db/migrations/migrations';
import { getSetting } from '@/features/settings/repository';
import { detectDeviceLanguage, i18n, initI18n, languageFor } from '@/i18n';

import { syncReminders } from './hooks';
import { REMINDER_TASK } from './refillTask';

/** One background refill: opens the database and plans the next notifications. */
export async function refillInBackground(): Promise<BackgroundTask.BackgroundTaskResult> {
  try {
    const db = getDatabase();
    await migrate(db, migrations);
    const language = languageFor(getSetting(db, 'language'), detectDeviceLanguage());
    initI18n(language);
    if (i18n.language !== language) await i18n.changeLanguage(language);
    await syncReminders(db, i18n.t.bind(i18n));
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
}

// Must be defined when the JS bundle loads (the phone may start the app only to run it).
TaskManager.defineTask(REMINDER_TASK, refillInBackground);
