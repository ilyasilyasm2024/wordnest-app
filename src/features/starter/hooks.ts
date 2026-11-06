import { useEffect } from 'react';

import { notifyChanged, useDb } from '@/db';
import { getSetting, setSetting } from '@/features/settings/repository';
import { now } from '@/lib/time';

import { restoreStarterImages } from './attachImages';

/** Once per phone: gives starter decks added without pictures (1.3.0 store build) their pictures. */
export function useStarterImagesRestore() {
  const db = useDb();
  useEffect(() => {
    if (getSetting(db, 'starterImagesRestored')) return;
    restoreStarterImages(db)
      .then((attached) => {
        setSetting(db, 'starterImagesRestored', true, now());
        if (attached > 0) notifyChanged('cards');
      })
      .catch(() => undefined);
  }, [db]);
}
