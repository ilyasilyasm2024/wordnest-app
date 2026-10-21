# E2E tests (Maestro)

Real user flows run on an Android emulator / phone (or iOS simulator) against the app in **Expo Go**.

## One-time setup

1. Install Maestro (needs Java 17+):
   ```bash
   curl -fsSL "https://get.maestro.mobile.dev" | bash
   ```
2. Get a device:
   - **Android emulator**: install Android Studio → Device Manager → create & start an emulator, or
   - **Android phone**: enable _Developer options → USB debugging_ and plug it in.
     Check with `adb devices`.
3. Install **Expo Go** on that device (Play Store).

## Run

```bash
# terminal 1
npx expo start
# terminal 2
adb reverse tcp:8081 tcp:8081   # lets the device reach the dev server at 127.0.0.1:8081
npm run e2e
```

## Writing flows

- One file per flow at the top of `e2e/` (`NN-name.yaml`); shared steps live in `subflows/`.
- Select elements **by `testID`** (`id: 'screen-decks'`), not by translated UI text — text changes with the language. Exceptions: text the flow typed itself (e.g. a deck name) and native system dialogs (no testIDs; matched in English — run E2E with the device in English).
- `scripts/__tests__/e2e-flows.test.js` (part of `npm test`) fails if a flow uses a testID that no longer exists in `src/`.
- When we move to a development build (Phase 5/6), only `appId` and `subflows/open-app.yaml` change.
