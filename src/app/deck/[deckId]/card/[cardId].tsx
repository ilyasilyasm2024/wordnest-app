import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

import { Button, EmptyState, Screen } from '@/components';
import { CardForm } from '@/features/cards/components/CardForm';
import { useCard, useCardActions } from '@/features/cards/hooks';
import { useDeck } from '@/features/decks/hooks';
import { useCardTags } from '@/features/tags/hooks';
import { useGoBack } from '@/lib/navigation';

export default function EditCardScreen() {
  const { t } = useTranslation();
  const { deckId, cardId } = useLocalSearchParams<{ deckId: string; cardId: string }>();
  const deck = useDeck(deckId);
  const goBack = useGoBack(`/deck/${deckId}`);
  const card = useCard(cardId);
  const cardTags = useCardTags(cardId);
  const actions = useCardActions();

  if (!deck || !card || card.deckId !== deck.id) {
    return (
      <Screen edges={['bottom']} testID="screen-card-edit">
        <EmptyState icon="alert-circle-outline" title={t('cards.notFound')} />
      </Screen>
    );
  }

  const confirmDelete = () =>
    Alert.alert(
      t('cards.deleteConfirmTitle'),
      t('cards.deleteConfirmMessage', { term: card.term }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => {
            goBack();
            actions.remove(card.id);
          },
        },
      ],
    );

  return (
    <Screen scroll edges={['bottom']} testID="screen-card-edit">
      <CardForm
        key={card.id}
        deckId={deck.id}
        sourceLang={deck.sourceLang}
        targetLang={deck.targetLang}
        editingCardId={card.id}
        initialTags={cardTags.map((tag) => tag.name)}
        initial={{
          term: card.term,
          translation: card.translation,
          transcription: card.transcription ?? '',
          example: card.example ?? '',
          exampleTranslation: card.exampleTranslation ?? '',
          notes: card.notes ?? '',
          imageUri: card.imageUri,
        }}
        submitLabel={t('common.save')}
        onSubmit={(input, tags) => {
          actions.update(card.id, input, tags);
          goBack();
        }}
      />
      <Button
        label={t('cards.delete')}
        variant="danger"
        icon="trash-outline"
        onPress={confirmDelete}
        fullWidth
        testID="card-delete"
      />
    </Screen>
  );
}
