import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

import { Button, EmptyState, Screen } from '@/components';
import { DeckForm } from '@/features/decks/components/DeckForm';
import { useDeck, useDeckActions } from '@/features/decks/hooks';
import { useGoBack, useGoHome } from '@/lib/navigation';

export default function EditDeckScreen() {
  const { t } = useTranslation();
  const goBack = useGoBack();
  const goHome = useGoHome();
  const { deckId } = useLocalSearchParams<{ deckId: string }>();
  const deck = useDeck(deckId);
  const actions = useDeckActions();

  if (!deck) {
    return (
      <Screen edges={['bottom']} testID="screen-deck-edit">
        <EmptyState icon="alert-circle-outline" title={t('decks.notFound')} />
      </Screen>
    );
  }

  const confirmDelete = () =>
    Alert.alert(
      t('decks.deleteConfirmTitle'),
      t('decks.deleteConfirmMessage', { name: deck.name }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => {
            // The deck screen underneath would show "not found": return to the decks list.
            goHome();
            actions.remove(deck.id);
          },
        },
      ],
    );

  return (
    <Screen scroll edges={['bottom']} testID="screen-deck-edit">
      <DeckForm
        key={deck.id}
        initial={{
          name: deck.name,
          description: deck.description ?? '',
          sourceLang: deck.sourceLang,
          targetLang: deck.targetLang,
          color: deck.color,
          studyDirection: deck.studyDirection,
        }}
        submitLabel={t('common.save')}
        onSubmit={(input) => {
          actions.update(deck.id, input);
          goBack();
        }}
      />
      <Button
        label={t('decks.delete')}
        variant="danger"
        icon="trash-outline"
        onPress={confirmDelete}
        fullWidth
        testID="deck-delete"
      />
    </Screen>
  );
}
