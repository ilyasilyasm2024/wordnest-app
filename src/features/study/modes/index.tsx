import type { StudyMode } from '@/db/schema';

import { ChoiceMode } from './ChoiceMode';
import { FlashcardMode } from './FlashcardMode';
import { ListenMode } from './ListenMode';
import { WriteMode } from './WriteMode';
import type { ModeProps } from './types';

/** Renders the UI of `mode`. Modes without a UI yet fall back to flashcards. */
export function ModeView({ mode, ...props }: ModeProps & { mode: StudyMode }) {
  switch (mode) {
    case 'choice':
      return <ChoiceMode {...props} />;
    case 'write':
      return <WriteMode {...props} />;
    case 'listen':
      return <ListenMode {...props} />;
    default:
      return <FlashcardMode {...props} />;
  }
}

export * from './rating';
export * from './registry';
export type { ModeProps } from './types';
