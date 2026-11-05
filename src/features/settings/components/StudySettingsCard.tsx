import { useTranslation } from 'react-i18next';

import { CollapsibleCard, Divider, Stepper, Text } from '@/components';
import { notifyChanged, useDb } from '@/db';
import { setNewCardsPerDayForAllDecks } from '@/features/decks/repository';
import { now } from '@/lib/time';

import { useSetting } from '../hooks';
import { DAILY_GOAL_RANGE, NEW_CARDS_RANGE } from '../repository';

/** Daily goal and how many new words each study session introduces. */
export function StudySettingsCard() {
  const { t } = useTranslation();
  const db = useDb();
  const goal = useSetting('dailyGoal');
  const newCards = useSetting('newCardsPerDay');

  const setNewCards = (limit: number) => {
    setNewCardsPerDayForAllDecks(db, limit, now());
    newCards.set(limit);
    notifyChanged('decks');
  };

  const summary = t('settings.studySummary', { goal: goal.value, newCards: newCards.value });
  return (
    <CollapsibleCard
      section="study"
      title={t('settings.studyTitle')}
      icon="school-outline"
      summary={summary}
      testID="study-settings"
    >
      <Stepper
        label={t('settings.dailyGoal')}
        value={goal.value}
        {...DAILY_GOAL_RANGE}
        onChange={goal.set}
        testID="daily-goal"
      />
      <Text variant="caption" color="secondary">
        {t('settings.dailyGoalHint')}
      </Text>
      <Divider />
      <Stepper
        label={t('settings.newCardsPerSession')}
        value={newCards.value}
        {...NEW_CARDS_RANGE}
        onChange={setNewCards}
        testID="new-cards-per-session"
      />
      <Text variant="caption" color="secondary">
        {t('settings.newCardsHint')}
      </Text>
    </CollapsibleCard>
  );
}
