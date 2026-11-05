import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, Card, Screen, Text } from '@/components';
import { notifyChanged, useDb, useDbQuery, type AppDatabase } from '@/db';
import { useAiGate } from '@/features/ai/hooks';
import { attachStarterImages } from '@/features/starter/attachImages';
import { StarterLanguagePicker } from '@/features/starter/components/StarterLanguagePicker';
import {
  defaultTarget,
  STARTER_DECKS,
  starterPreview,
  starterTitle,
  type StarterLanguage,
} from '@/features/starter/decks';
import { addedStarterIds, addStarterDeck } from '@/features/starter/repository';
import { now } from '@/lib/time';

/** Ready-made decks: pick the language to learn and of the translations, then add one in a tap. */
export default function StarterScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const db = useDb();
  const [source, setSource] = useState<StarterLanguage>('en');
  const [target, setTarget] = useState<StarterLanguage>(defaultTarget('en', i18n.language));
  const query = useCallback(
    (database: AppDatabase) => addedStarterIds(database, STARTER_DECKS, source),
    [source],
  );
  const added = useDbQuery(['decks'], query);
  const { ensureAi } = useAiGate();

  const add = (index: number) => {
    const starter = STARTER_DECKS[index];
    const { deck } = addStarterDeck(db, starter, source, target, i18n.language, now());
    notifyChanged('decks', 'cards', 'card_progress', 'tags', 'card_tags');
    // Pictures arrive a moment later; the deck is usable right away.
    void attachStarterImages(db, deck.id, starter, source, target)
      .then((attached) => attached > 0 && notifyChanged('cards'))
      .catch(() => undefined);
    router.replace(`/deck/${deck.id}`);
  };

  return (
    <Screen scroll edges={['bottom']} testID="screen-starter">
      <Button
        label={t('ai.openDeck')}
        icon="sparkles-outline"
        variant="secondary"
        onPress={() => {
          if (ensureAi()) router.push('/ai-deck');
        }}
        fullWidth
        testID="open-ai-deck"
      />
      <Text color="secondary">{t('starter.intro')}</Text>
      <StarterLanguagePicker
        source={source}
        target={target}
        onChange={(nextSource, nextTarget) => {
          setSource(nextSource);
          setTarget(nextTarget);
        }}
        sourceTestID={(code) => `starter-source-${code}`}
        targetTestID={(code) => `starter-target-${code}`}
      />

      {STARTER_DECKS.map((starter, index) => {
        const isAdded = added.has(starter.id);
        return (
          <Card key={starter.id} testID={`starter-${starter.id}`}>
            <Text variant="subheading">{starterTitle(starter, source, i18n.language)}</Text>
            <Text variant="bodySmall" color="secondary">
              {t(source === 'en' ? 'starter.descriptionOfficial' : 'starter.descriptionWords')}
            </Text>
            <Text variant="caption" color="brand">
              {t('starter.wordCount', { count: starter.cards.length })}
            </Text>
            <Text
              variant="caption"
              color="muted"
              numberOfLines={2}
              testID={`starter-${starter.id}-preview`}
            >
              {starterPreview(starter, source, target)}
            </Text>
            {isAdded && (
              <Text variant="caption" color="success" testID={`starter-${starter.id}-added`}>
                ✓ {t('starter.added')}
              </Text>
            )}
            <Button
              label={isAdded ? t('starter.addAgain') : t('starter.add')}
              icon="add"
              variant={isAdded ? 'secondary' : 'primary'}
              onPress={() => add(index)}
              fullWidth
              testID={`starter-${starter.id}-add`}
            />
          </Card>
        );
      })}
    </Screen>
  );
}
