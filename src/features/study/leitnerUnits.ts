/**
 * Minutes / hours box intervals only exist to try the Leitner method quickly: they are offered in
 * development builds, or in a build made with EXPO_PUBLIC_LEITNER_TEST_UNITS=true. Everyone else
 * gets days (a unit saved earlier in a test build is read as days).
 */
export function leitnerTestUnitsEnabled(): boolean {
  return __DEV__ || process.env.EXPO_PUBLIC_LEITNER_TEST_UNITS === 'true';
}
