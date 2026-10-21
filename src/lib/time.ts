/**
 * The app clock. Only the app layer (hooks/screens) calls this; pure logic and repositories
 * receive `now` as a parameter so tests can use fixed dates.
 */
export function now(): Date {
  return new Date();
}
