import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Card, Chip, Screen, Text } from '@/components';
import { notifyChanged, useDb, useDbQuery, type AppDatabase } from '@/db';
import { useAiGate } from '@/features/ai/hooks';
import { localized, STARTER_DECKS, type StarterTarget } from '@/features/starter/decks';
import { attachStarterImages } from '@/features/starter/attachImages';
import { addedStarterIds, addStarterDeck } from '@/features/starter/repository';
import { now } from '@/lib/time';
import { makeStyles } from '@/theme';

const TARGETS: StarterTarget[] = ['ar', 'fr', 'de'];
const PREVIEW_WORDS = 6;

/** Ready-made decks: pick the translation language and add one in a tap. */
export default function StarterScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const styles = useStyles();
  const db = useDb();
  const [target, setTarget] = useState<StarterTarget>(i18n.language === 'fr' ? 'fr' : 'ar');
  const query = useCallback(
    (database: AppDatabase) => addedStarterIds(database, STARTER_DECKS),
    [],
  );
  const added = useDbQuery(['decks'], query);
  const { ensureAi } = useAiGate();

  const add = (index: number) => {
    const starter = STARTER_DECKS[index];
    const { deck } = addStarterDeck(db, starter, target, i18n.language, now());
    notifyChanged('decks', 'cards', 'card_progress', 'tags', 'card_tags');
    // Pictures arrive a moment later; the deck is usable right away.
    void attachStarterImages(db, deck.id, starter)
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
      <View style={styles.targets}>
        <Text variant="label" color="secondary">
          {t('starter.translateInto')}
        </Text>
        <View style={styles.row}>
          {TARGETS.map((code) => (
            <Chip
              key={code}
              label={t(`languages.${code}`)}
              selected={target === code}
              onPress={() => setTarget(code)}
              testID={`starter-target-${code}`}
            />
          ))}
        </View>
      </View>

      {STARTER_DECKS.map((starter, index) => {
        const isAdded = added.has(starter.id);
        return (
          <Card key={starter.id} testID={`starter-${starter.id}`}>
            <Text variant="subheading">{localized(starter.title, i18n.language)}</Text>
            <Text variant="bodySmall" color="secondary">
              {localized(starter.description, i18n.language)}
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
              {starter.cards
                .slice(0, PREVIEW_WORDS)
                .map((card) => `${card.term} → ${card[target]}`)
                .join(' · ')}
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

const useStyles = makeStyles((theme) => ({
  targets: { gap: theme.spacing.xs },
  row: { flexDirection: 'row', gap: theme.spacing.sm },
}));
