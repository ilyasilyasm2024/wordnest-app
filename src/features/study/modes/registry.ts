import type { StudyMode } from '@/db/schema';

export type ModeInfo = {
  mode: StudyMode;
  icon: 'copy-outline' | 'list-outline' | 'create-outline' | 'ear-outline' | 'git-compare-outline';
  /** Minimum number of cards in scope (e.g. distractors for multiple choice). */
  minCards: number;
  /** Implemented yet? Later steps of Phase 2 switch these on. */
  available: boolean;
};

export const STUDY_MODES: readonly ModeInfo[] = [
  { mode: 'flashcard', icon: 'copy-outline', minCards: 1, available: true },
  { mode: 'choice', icon: 'list-outline', minCards: 4, available: true },
  { mode: 'write', icon: 'create-outline', minCards: 1, available: true },
  { mode: 'listen', icon: 'ear-outline', minCards: 1, available: true },
  { mode: 'match', icon: 'git-compare-outline', minCards: 4, available: true },
];

export const DEFAULT_MODE: StudyMode = 'flashcard';

export type ModeAvailability =
  | { enabled: true }
  | { enabled: false; reason: 'comingSoon' }
  | { enabled: false; reason: 'needsCards'; minCards: number };

/** Whether a mode can be used with `cardCount` cards in scope, and why not. */
export function modeAvailability(info: ModeInfo, cardCount: number): ModeAvailability {
  if (!info.available) return { enabled: false, reason: 'comingSoon' };
  if (cardCount < info.minCards)
    return { enabled: false, reason: 'needsCards', minCards: info.minCards };
  return { enabled: true };
}

export function getModeInfo(mode: string | undefined): ModeInfo | undefined {
  return STUDY_MODES.find((info) => info.mode === mode);
}

/** A usable mode for this scope: the requested one if enabled, else flashcards. */
export function resolveMode(requested: string | undefined, cardCount: number): StudyMode {
  const info = getModeInfo(requested);
  return info && modeAvailability(info, cardCount).enabled ? info.mode : DEFAULT_MODE;
}
