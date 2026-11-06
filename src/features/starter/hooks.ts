import { useEffect } from 'react';

import { notifyChanged, useDb } from '@/db';
import { getSetting, setSetting } from '@/features/settings/repository';
import { now } from '@/lib/time';

import { refreshStarterArticles } from './articles';
import { restoreStarterImages } from './attachImages';

/**
 * Once per phone, for starter decks added by older versions: the words get their articles
 * ("la pomme"), and the cards their pictures (missing in the 1.3.0 store build).
 */
export function useStarterImagesRestore() {
  const db = useDb();
  useEffect(() => {
    if (!getSetting(db, 'starterArticlesRefreshed')) {
      try {
        if (refreshStarterArticles(db, now()) > 0) notifyChanged('cards');
        setSetting(db, 'starterArticlesRefreshed', true, now());
      } catch {
        // Best effort: tried again on the next start.
      }
    }
    if (getSetting(db, 'starterImagesRestored')) return;
    restoreStarterImages(db)
      .then((attached) => {
        setSetting(db, 'starterImagesRestored', true, now());
        if (attached > 0) notifyChanged('cards');
      })
      .catch(() => undefined);
  }, [db]);
}
