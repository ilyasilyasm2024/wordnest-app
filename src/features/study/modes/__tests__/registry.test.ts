import { STUDY_MODES as SCHEMA_MODES } from '@/db/schema';

import {
  DEFAULT_MODE,
  getModeInfo,
  modeAvailability,
  resolveMode,
  STUDY_MODES,
  type ModeInfo,
} from '../registry';

describe('mode registry', () => {
  it('lists every study mode of the schema exactly once, flashcards first', () => {
    expect(STUDY_MODES.map((m) => m.mode).sort()).toEqual([...SCHEMA_MODES].sort());
    expect(STUDY_MODES[0].mode).toBe('flashcard');
    expect(DEFAULT_MODE).toBe('flashcard');
  });

  it('flashcards are always available with at least one card', () => {
    expect(modeAvailability(getModeInfo('flashcard')!, 1)).toEqual({ enabled: true });
  });

  it('explains why a mode is disabled: not built yet, or too few cards', () => {
    const notBuilt: ModeInfo = {
      mode: 'choice',
      icon: 'list-outline',
      minCards: 4,
      available: false,
    };
    const built: ModeInfo = { ...notBuilt, available: true };
    expect(modeAvailability(notBuilt, 100)).toEqual({ enabled: false, reason: 'comingSoon' });
    expect(modeAvailability(built, 3)).toEqual({
      enabled: false,
      reason: 'needsCards',
      minCards: 4,
    });
    expect(modeAvailability(built, 4)).toEqual({ enabled: true });
  });

  it('resolveMode keeps a usable mode and falls back to flashcards otherwise', () => {
    expect(resolveMode('flashcard', 10)).toBe('flashcard');
    expect(resolveMode(undefined, 10)).toBe('flashcard');
    expect(resolveMode('nonsense', 10)).toBe('flashcard');
    for (const info of STUDY_MODES.filter((m) => !m.available)) {
      expect(resolveMode(info.mode, 100)).toBe('flashcard');
    }
  });
});
