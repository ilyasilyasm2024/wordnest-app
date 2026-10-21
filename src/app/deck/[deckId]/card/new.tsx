import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { EmptyState, Screen } from '@/components';
import { CardForm } from '@/features/cards/components/CardForm';
import { useCardActions } from '@/features/cards/hooks';
import { useDeck } from '@/features/decks/hooks';
import { useGoBack } from '@/lib/navigation';

export default function NewCardScreen() {
  const { t } = useTranslation();
  const { deckId } = useLocalSearchParams<{ deckId: string }>();
  const deck = useDeck(deckId);
  const goBack = useGoBack(`/deck/${deckId}`);
  const actions = useCardActions();

  if (!deck) {
    return (
      <Screen edges={['bottom']} testID="screen-card-new">
        <EmptyState icon="alert-circle-outline" title={t('decks.notFound')} />
      </Screen>
    );
  }

  return (
    <Screen scroll edges={['bottom']} testID="screen-card-new">
      <CardForm
        deckId={deck.id}
        sourceLang={deck.sourceLang}
        targetLang={deck.targetLang}
        submitLabel={t('common.save')}
        onSubmit={(input, tags) => {
          actions.create(deck.id, input, tags);
          goBack();
        }}
        onSubmitAndContinue={(input, tags) => actions.create(deck.id, input, tags)}
      />
    </Screen>
  );
}
