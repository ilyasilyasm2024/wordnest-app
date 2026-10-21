import { featureFlags } from 'react-native-screens';

/**
 * Workaround for react-native-screens 4.19–4.26 on Android: when the window layout changes while a
 * screen is covered (keyboard shown/hidden on the screen above, rotation, split screen), the
 * "reset screen shadow state" feature leaves the covered screen with broken touch hit-testing —
 * nothing on it responds until it is remounted. Seen in Step 1.2: after adding a card, the deck
 * screen ignored all taps. Upstream: react-native-screens issue 4289, fixed by PR 4760.
 * Remove once the bundled react-native-screens contains that fix.
 *
 * Must run before the first screen renders — import this module first in the root layout.
 */
featureFlags.experiment.androidResetScreenShadowStateOnOrientationChangeEnabled = false;
