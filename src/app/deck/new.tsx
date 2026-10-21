import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, Card, Screen, Text, TextField } from '@/components';
import { useAiGate } from '@/features/ai/hooks';
import { DeckForm } from '@/features/decks/components/DeckForm';
import { useDeckActions } from '@/features/decks/hooks';
import { useGoBack } from '@/lib/navigation';

export default function NewDeckScreen() {
  const { t, i18n } = useTranslation();
  const goBack = useGoBack();
  const router = useRouter();
  const actions = useDeckActions();
  const { ai, ensureAi } = useAiGate();
  const [aiTopic, setAiTopic] = useState('');
  // Learn English by default, translated into the UI language (Arabic if the UI is English).
  const targetLang = i18n.language === 'en' ? 'ar' : i18n.language;

  return (
    <Screen scroll edges={['bottom']} testID="screen-deck-new">
      <DeckForm
        initial={{
          name: '',
          description: '',
          sourceLang: 'en',
          targetLang,
          color: '0',
          studyDirection: 'forward',
        }}
        submitLabel={aiTopic.trim() ? t('ai.createAndFill') : t('decks.create')}
        onSubmit={(input) => {
          const deck = actions.create(input);
          if (ai && aiTopic.trim()) {
            // Straight to the AI generator for this deck, topic filled in.
            router.replace({
              pathname: '/ai-deck',
              params: { deckId: deck.id, topic: aiTopic.trim() },
            });
          } else {
            goBack();
          }
        }}
      >
        <Card testID="new-deck-ai">
          <Text variant="subheading">{t('ai.fillTitle')}</Text>
          <Text variant="caption" color="secondary">
            {t('ai.fillHint')}
          </Text>
          {ai ? (
            <TextField
              placeholder={t('ai.topicPlaceholder')}
              value={aiTopic}
              onChangeText={setAiTopic}
              testID="new-deck-ai-topic"
            />
          ) : (
            <Button
              label={t('ai.turnOn')}
              icon="sparkles-outline"
              variant="secondary"
              size="sm"
              onPress={ensureAi}
              testID="new-deck-ai-off"
            />
          )}
        </Card>
      </DeckForm>
    </Screen>
  );
}
