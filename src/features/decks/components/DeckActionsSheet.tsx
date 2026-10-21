import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, View } from 'react-native';

import { Button, Text } from '@/components';
import type { StudyCounts } from '@/features/study/repository';
import { ModePicker } from '@/features/study/components/ModePicker';
import { useLastStudyMode } from '@/features/study/hooks';
import { resolveMode } from '@/features/study/modes';
import { makeStyles } from '@/theme';

import type { DeckWithCount } from '../repository';

type Props = {
  deck: DeckWithCount | null;
  counts?: StudyCounts;
  onClose: () => void;
};

/** Long press on a deck: review due words, learn new ones, pick the study method. */
export function DeckActionsSheet({ deck, counts, onClose }: Props) {
  return (
    <Modal visible={deck !== null} transparent animationType="slide" onRequestClose={onClose}>
      {deck && <SheetContent deck={deck} counts={counts} onClose={onClose} />}
    </Modal>
  );
}

function SheetContent({
  deck,
  counts,
  onClose,
}: {
  deck: DeckWithCount;
  counts?: StudyCounts;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const styles = useStyles();
  const lastMode = useLastStudyMode(deck.id);
  const mode = resolveMode(lastMode.mode, deck.cardCount);
  const due = counts?.due ?? 0;
  const fresh = counts?.new ?? 0;

  const study = (only: 'due' | 'new') => {
    onClose();
    router.push({ pathname: '/study', params: { deckId: deck.id, mode, only } });
  };

  return (
    <View style={styles.backdrop}>
      <Pressable style={styles.dismiss} onPress={onClose} testID="deck-actions-dismiss" />
      <View style={styles.sheet} testID="deck-actions">
        <View style={styles.handle} />
        <Text variant="heading" numberOfLines={1}>
          {deck.name}
        </Text>
        <ModePicker value={mode} onChange={lastMode.setMode} cardCount={deck.cardCount} />
        <Button
          label={t('deckActions.review', { count: due })}
          icon="refresh-outline"
          size="lg"
          disabled={due === 0}
          onPress={() => study('due')}
          fullWidth
          testID="deck-actions-review"
        />
        <Button
          label={t('deckActions.learn', { count: fresh })}
          icon="sparkles-outline"
          variant="secondary"
          size="lg"
          disabled={fresh === 0}
          onPress={() => study('new')}
          fullWidth
          testID="deck-actions-learn"
        />
        <Button
          label={t('deckActions.practiceAll', { count: deck.cardCount })}
          icon="repeat-outline"
          variant="secondary"
          size="lg"
          disabled={deck.cardCount === 0}
          onPress={() => {
            onClose();
            router.push({
              pathname: '/study',
              params: { deckId: deck.id, mode, practice: '1', all: '1' },
            });
          }}
          fullWidth
          testID="deck-actions-practice"
        />
        <Text variant="caption" color="muted" align="center">
          {t('deckActions.practiceHint')}
        </Text>
        <Button
          label={t('deckActions.open')}
          icon="albums-outline"
          variant="ghost"
          onPress={() => {
            onClose();
            router.push(`/deck/${deck.id}`);
          }}
          fullWidth
          testID="deck-actions-open"
        />
      </View>
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: theme.colors.overlay },
  dismiss: { flex: 1 },
  sheet: {
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
    paddingBottom: theme.spacing.xxl,
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.radii.lg,
    borderTopRightRadius: theme.radii.lg,
  },
  handle: {
    alignSelf: 'center',
    width: theme.spacing.xxl,
    height: theme.spacing.xs,
    borderRadius: theme.radii.full,
    backgroundColor: theme.colors.border,
  },
}));
