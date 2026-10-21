import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button, Card, Text } from '@/components';
import { notifyChanged, useDb } from '@/db';
import { now } from '@/lib/time';

import type { DeckPackage } from '../deckPackage';
import { importDeckPackage } from '../repository';

const PREVIEW = 6;

/** A received deck: what's inside, and "Import as a new deck". */
export function DeckPackagePreview({ pkg }: { pkg: DeckPackage }) {
  const { t } = useTranslation();
  const router = useRouter();
  const db = useDb();
  const language = (code: string) => t(`languages.${code}`, { defaultValue: code });

  const importIt = () => {
    const deck = importDeckPackage(db, pkg, now());
    notifyChanged('decks', 'cards', 'card_progress', 'tags', 'card_tags');
    router.replace(`/deck/${deck.id}`);
  };

  return (
    <Card testID="package-preview">
      <Text variant="subheading" testID="package-name">
        {pkg.deck.name}
      </Text>
      <Text variant="bodySmall" color="secondary">
        {t('decks.languagePair', {
          source: language(pkg.deck.sourceLang),
          target: language(pkg.deck.targetLang),
        })}
        {' · '}
        {t('decks.cardCount', { count: pkg.cards.length })}
      </Text>
      <Text variant="caption" color="muted" numberOfLines={2}>
        {pkg.cards
          .slice(0, PREVIEW)
          .map((card) => `${card.term} → ${card.translation}`)
          .join(' · ')}
      </Text>
      <Button
        label={t('share.importCopy')}
        icon="download-outline"
        onPress={importIt}
        disabled={pkg.cards.length === 0}
        fullWidth
        testID="package-import"
      />
    </Card>
  );
}
