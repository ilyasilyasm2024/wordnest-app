import '../screensWorkarounds';

import { featureFlags } from 'react-native-screens';

describe('react-native-screens workarounds', () => {
  // Regression (Step 1.2, Android): the deck screen ignored taps after adding a card,
  // because the keyboard resized the window while the screen was covered (react-native-screens issue 4289).
  it('disables the Android screen shadow state reset', () => {
    expect(featureFlags.experiment.androidResetScreenShadowStateOnOrientationChangeEnabled).toBe(
      false,
    );
  });

  it('is applied by the root layout before any screen renders', () => {
    const fs = jest.requireActual<typeof import('fs')>('fs');
    const path = jest.requireActual<typeof import('path')>('path');
    const layout = fs.readFileSync(path.resolve(__dirname, '../../app/_layout.tsx'), 'utf8');
    const firstImport = layout.match(/^import .*$/m)?.[0];
    expect(firstImport).toBe("import '@/lib/screensWorkarounds';");
  });
});
